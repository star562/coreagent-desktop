import { spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import type {
  CreateSkillRequest,
  SkillMarketEntry,
  SkillMutationResult,
  SkillVisualMetadata,
} from "@coreagent/contracts";

const MAX_ARCHIVE_BYTES = 20 * 1024 * 1024;
const MAX_SKILL_BYTES = 50 * 1024 * 1024;
const MAX_SKILL_FILES = 5_000;
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface SkillMetadata {
  name: string;
  description: string;
  icon: string | null;
  color: string | null;
}

interface StoredSkillMarketMetadata {
  version: 1;
  records: Record<string, SkillMarketEntry>;
}

interface TreeStats {
  files: number;
  bytes: number;
}

function result(
  values: Partial<SkillMutationResult> & Pick<SkillMutationResult, "ok" | "message">,
): SkillMutationResult {
  return {
    canceled: false,
    name: null,
    path: null,
    ...values,
  };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isIgnoredName(name: string): boolean {
  return name === ".DS_Store" || name.startsWith("._");
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed) as string;
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  return trimmed;
}

function readMetadata(skillFile: string): SkillMetadata {
  const stats = statSync(skillFile);
  if (!stats.isFile()) throw new Error("SKILL.md 不是普通文件");
  if (stats.size > 2 * 1024 * 1024) {
    throw new Error("SKILL.md 超过 2 MB，拒绝导入");
  }
  const content = readFileSync(skillFile, "utf8");
  const frontmatter = /^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  if (!frontmatter) throw new Error("SKILL.md 缺少 YAML Frontmatter");
  const frontmatterBody = frontmatter[1];
  if (frontmatterBody === undefined) {
    throw new Error("SKILL.md Frontmatter 为空");
  }

  const fields = new Map<string, string>();
  for (const line of frontmatterBody.split(/\r?\n/)) {
    const match = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    const key = match?.[1];
    const value = match?.[2];
    if (key !== undefined && value !== undefined) {
      fields.set(key, unquote(value));
    }
  }
  let metadataSection = false;
  for (const line of frontmatterBody.split(/\r?\n/)) {
    if (/^metadata:\s*$/.test(line)) {
      metadataSection = true;
      continue;
    }
    if (metadataSection && /^\S/.test(line)) metadataSection = false;
    if (!metadataSection) continue;
    const match = /^\s+([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    const key = match?.[1];
    const value = match?.[2];
    if (key !== undefined && value !== undefined) {
      fields.set(`metadata.${key}`, unquote(value));
    }
  }
  const name = fields.get("name") ?? "";
  const description = fields.get("description") ?? "";
  if (!SKILL_NAME.test(name)) {
    throw new Error("技能名称必须是 kebab-case，例如 daily-report");
  }
  if (description.length === 0) {
    throw new Error("SKILL.md Frontmatter 缺少 description");
  }
  if (description.length > 2_000) {
    throw new Error("技能 description 超过 2000 字符");
  }
  return {
    name,
    description,
    icon: fields.get("metadata.icon") ?? null,
    color: fields.get("metadata.color") ?? null,
  };
}

function inspectTree(root: string): TreeStats {
  let files = 0;
  let bytes = 0;
  const pending = [root];

  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) break;
    const entry = lstatSync(current);
    if (entry.isSymbolicLink()) {
      throw new Error("技能包包含符号链接，出于安全原因拒绝导入");
    }
    if (entry.isDirectory()) {
      for (const child of readdirSync(current)) {
        if (isIgnoredName(child) || child === "__MACOSX") continue;
        pending.push(join(current, child));
      }
      continue;
    }
    if (!entry.isFile()) continue;
    files += 1;
    bytes += entry.size;
    if (files > MAX_SKILL_FILES) {
      throw new Error(`技能包文件数超过 ${MAX_SKILL_FILES}`);
    }
    if (bytes > MAX_SKILL_BYTES) {
      throw new Error(`技能包展开后超过 ${MAX_SKILL_BYTES / 1024 / 1024} MB`);
    }
  }
  return { files, bytes };
}

function findSkillRoot(root: string): string {
  if (existsSync(join(root, "SKILL.md"))) return root;
  const candidates = readdirSync(root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !isIgnoredName(entry.name) &&
        entry.name !== "__MACOSX" &&
        existsSync(join(root, entry.name, "SKILL.md")),
    )
    .map((entry) => join(root, entry.name));
  const candidate = candidates[0];
  if (candidates.length === 1 && candidate !== undefined) return candidate;
  if (candidates.length === 0) {
    throw new Error("没有找到技能目录中的 SKILL.md");
  }
  throw new Error("技能包包含多个技能，请一次只导入一个技能");
}

export interface ZipCommand {
  command: string;
  args: string[];
}

// macOS ships bsdtar and Windows 10+ ships tar.exe; both read ZIP natively and
// list directory entries with a trailing "/", matching `unzip -Z1`. GNU tar on
// Linux cannot read ZIP, so other platforms keep the legacy unzip/ditto tools.
export function zipListCommand(
  platform: NodeJS.Platform,
  file: string,
): ZipCommand {
  if (platform === "darwin" || platform === "win32") {
    return { command: "tar", args: ["-tf", file] };
  }
  return { command: "unzip", args: ["-Z1", file] };
}

export function zipExtractCommand(
  platform: NodeJS.Platform,
  file: string,
  destination: string,
): ZipCommand {
  if (platform === "darwin" || platform === "win32") {
    return { command: "tar", args: ["-xf", file, "-C", destination] };
  }
  return {
    command: "ditto",
    args: ["-x", "-k", "--norsrc", "--noextattr", file, destination],
  };
}

function isMissingTool(error: Error | undefined): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
}

function spawnZip(primary: ZipCommand, fallback: ZipCommand | null) {
  const options = {
    encoding: "utf8" as const,
    maxBuffer: 8 * 1024 * 1024,
    shell: false,
    windowsHide: true,
  };
  const attempt = spawnSync(primary.command, primary.args, options);
  if (fallback !== null && isMissingTool(attempt.error)) {
    return spawnSync(fallback.command, fallback.args, options);
  }
  return attempt;
}

function validateArchive(file: string): void {
  const platform = process.platform;
  const fallback =
    platform === "darwin" ? { command: "unzip", args: ["-Z1", file] } : null;
  const list = spawnZip(zipListCommand(platform, file), fallback);
  if (list.status !== 0) {
    if (isMissingTool(list.error)) {
      throw new Error("系统缺少 tar 或 unzip，无法读取技能 ZIP");
    }
    throw new Error(list.stderr.trim() || "无法读取技能 ZIP");
  }
  const entries = list.stdout.split(/\r?\n/).filter(Boolean);
  if (entries.length > MAX_SKILL_FILES) {
    throw new Error(`技能包文件数超过 ${MAX_SKILL_FILES}`);
  }
  for (const entry of entries) {
    const normalized = entry.replace(/\\/g, "/");
    const segments = normalized.split("/");
    if (
      normalized.startsWith("/") ||
      /^[A-Za-z]:/.test(normalized) ||
      segments.includes("..") ||
      normalized.includes("\0")
    ) {
      throw new Error("技能 ZIP 包含不安全路径，拒绝导入");
    }
  }
}

function extractArchive(file: string, destination: string): void {
  mkdirSync(destination, { recursive: true, mode: 0o700 });
  const platform = process.platform;
  const fallback =
    platform === "darwin"
      ? {
          command: "ditto",
          args: ["-x", "-k", "--norsrc", "--noextattr", file, destination],
        }
      : null;
  const extracted = spawnZip(
    zipExtractCommand(platform, file, destination),
    fallback,
  );
  if (extracted.status !== 0) {
    if (isMissingTool(extracted.error)) {
      throw new Error("系统缺少 tar 或 ditto，技能 ZIP 解压失败");
    }
    throw new Error(extracted.stderr.trim() || "技能 ZIP 解压失败");
  }
}

function yamlString(value: string): string {
  return JSON.stringify(value);
}

function renderSkill(request: CreateSkillRequest): string {
  const icon = request.icon ?? "skills";
  const color = request.color ?? "blue";
  const frontmatter = [
    "---",
    `name: ${yamlString(request.name)}`,
    `description: ${yamlString(request.description)}`,
    request.whenToUse ? `whenToUse: ${yamlString(request.whenToUse)}` : null,
    "metadata:",
    `  icon: ${yamlString(icon)}`,
    `  color: ${yamlString(color)}`,
    request.modelInvocable ? null : "disable-model-invocation: true",
    request.userInvocable ? null : "user-invocable: false",
    "---",
  ].filter((line): line is string => line !== null);
  return `${frontmatter.join("\n")}\n\n${request.instructions.trim()}\n`;
}

export class SkillLibrary {
  readonly root: string;
  private readonly marketMetadataPath: string;

  constructor(home: string) {
    this.root = join(resolve(home), "skills");
    this.marketMetadataPath = join(resolve(home), "coreagent", "skill-market-metadata.json");
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    mkdirSync(dirname(this.marketMetadataPath), { recursive: true, mode: 0o700 });
    chmodSync(this.root, 0o700);
  }

  import(sourcePath: string): SkillMutationResult {
    let cleanup: string | null = null;
    try {
      const source = resolve(sourcePath);
      const sourceStats = statSync(source, { throwIfNoEntry: false });
      if (!sourceStats) throw new Error("选择的技能来源不存在");

      let skillRoot: string;
      if (sourceStats.isDirectory()) {
        skillRoot = findSkillRoot(source);
      } else if (sourceStats.isFile() && extname(source).toLowerCase() === ".md") {
        cleanup = mkdtempSync(join(tmpdir(), "coreagent-skill-file-"));
        writeFileSync(join(cleanup, "SKILL.md"), readFileSync(source), {
          mode: 0o600,
        });
        skillRoot = cleanup;
      } else if (sourceStats.isFile() && extname(source).toLowerCase() === ".zip") {
        if (sourceStats.size > MAX_ARCHIVE_BYTES) {
          throw new Error(`技能 ZIP 不能超过 ${MAX_ARCHIVE_BYTES / 1024 / 1024} MB`);
        }
        validateArchive(source);
        cleanup = mkdtempSync(join(tmpdir(), "coreagent-skill-zip-"));
        extractArchive(source, cleanup);
        skillRoot = findSkillRoot(cleanup);
      } else {
        throw new Error("仅支持技能文件夹、SKILL.md 或 ZIP 技能包");
      }

      inspectTree(skillRoot);
      const metadata = readMetadata(join(skillRoot, "SKILL.md"));
      const destination = this.installTree(skillRoot, metadata.name);
      return result({
        ok: true,
        name: metadata.name,
        path: destination,
        message: `已导入技能 ${metadata.name}`,
      });
    } catch (error) {
      return result({ ok: false, message: messageOf(error) });
    } finally {
      if (cleanup) rmSync(cleanup, { recursive: true, force: true });
    }
  }

  create(request: CreateSkillRequest): SkillMutationResult {
    let temporary: string | null = null;
    try {
      if (!SKILL_NAME.test(request.name)) {
        throw new Error("技能名称必须是 kebab-case，例如 daily-report");
      }
      if (!request.modelInvocable && !request.userInvocable) {
        throw new Error("技能至少需要允许模型或用户调用");
      }
      temporary = mkdtempSync(join(tmpdir(), "coreagent-skill-create-"));
      writeFileSync(join(temporary, "SKILL.md"), renderSkill(request), {
        mode: 0o600,
      });
      inspectTree(temporary);
      const destination = this.installTree(temporary, request.name);
      return result({
        ok: true,
        name: request.name,
        path: destination,
        message: `已创建技能 ${request.name}`,
      });
    } catch (error) {
      return result({ ok: false, message: messageOf(error) });
    } finally {
      if (temporary) rmSync(temporary, { recursive: true, force: true });
    }
  }

  listMetadata(): SkillVisualMetadata[] {
    const skills: SkillVisualMetadata[] = [];
    const market = this.marketMetadata();
    for (const entry of readdirSync(this.root, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.isSymbolicLink() || isIgnoredName(entry.name)) {
        continue;
      }
      try {
        const metadata = readMetadata(join(this.root, entry.name, "SKILL.md"));
        const marketEntry =
          market[metadata.name.toLocaleLowerCase("en")] ??
          market[entry.name.toLocaleLowerCase("en")];
        skills.push({
          name: metadata.name,
          icon: metadata.icon,
          color: metadata.color,
          market:
            marketEntry === undefined
              ? null
              : {
                  source: marketEntry.source,
                  id: marketEntry.id,
                  origin:
                    marketEntry.owner && marketEntry.slug
                      ? `${marketEntry.owner}/${marketEntry.slug}`
                      : marketEntry.repository ?? marketEntry.id,
                  iconUrl: marketEntry.iconUrl,
                  downloads: marketEntry.downloads,
                  installs: marketEntry.installs,
                  stars: marketEntry.stars,
                },
        });
      } catch {
        // Invalid or incomplete skills are ignored here and remain visible to
        // the DSH registry's own diagnostics.
      }
    }
    return skills.sort((left, right) => left.name.localeCompare(right.name));
  }

  rememberMarketEntry(
    installedName: string,
    entry: SkillMarketEntry,
  ): void {
    const current = this.readMarketMetadata();
    current.records[installedName.toLocaleLowerCase("en")] = entry;
    current.records[entry.name.toLocaleLowerCase("en")] = entry;
    if (entry.slug !== null) {
      current.records[entry.slug.toLocaleLowerCase("en")] = entry;
    }
    const temporary = `${this.marketMetadataPath}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(current, null, 2)}\n`, {
      mode: 0o600,
    });
    renameSync(temporary, this.marketMetadataPath);
    chmodSync(this.marketMetadataPath, 0o600);
  }

  /**
   * Backfills icon/source metadata for skills installed before the metadata
   * cache existed. Only names that are actually present locally are stored;
   * a market search response never invents an installed skill.
   */
  rememberMarketCatalogue(entries: SkillMarketEntry[]): void {
    const installedNames = new Set(
      this.listMetadata().map((skill) =>
        skill.name.toLocaleLowerCase("en"),
      ),
    );
    const matched = entries.filter(
      (entry) =>
        installedNames.has(entry.name.toLocaleLowerCase("en")) ||
        (entry.slug !== null &&
          installedNames.has(entry.slug.toLocaleLowerCase("en"))),
    );
    if (matched.length === 0) return;
    const current = this.readMarketMetadata();
    let changed = false;
    for (const entry of matched) {
      for (const name of [entry.name, entry.slug]) {
        if (name === null || name === "") continue;
        const key = name.toLocaleLowerCase("en");
        if (current.records[key]?.id === entry.id) continue;
        current.records[key] = entry;
        changed = true;
      }
    }
    if (!changed) return;
    const temporary = `${this.marketMetadataPath}.${process.pid}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(current, null, 2)}\n`, {
      mode: 0o600,
    });
    renameSync(temporary, this.marketMetadataPath);
    chmodSync(this.marketMetadataPath, 0o600);
  }

  private readMarketMetadata(): StoredSkillMarketMetadata {
    try {
      const parsed = JSON.parse(
        readFileSync(this.marketMetadataPath, "utf8"),
      ) as Partial<StoredSkillMarketMetadata>;
      if (
        parsed.version === 1 &&
        parsed.records !== null &&
        typeof parsed.records === "object" &&
        !Array.isArray(parsed.records)
      ) {
        return { version: 1, records: parsed.records };
      }
    } catch {
      // Missing or corrupt cache falls back to a clean local record.
    }
    return { version: 1, records: {} };
  }

  private marketMetadata(): Record<string, SkillMarketEntry> {
    return this.readMarketMetadata().records;
  }

  private installTree(source: string, name: string): string {
    const destination = join(this.root, name);
    if (existsSync(destination)) {
      throw new Error(`技能 ${name} 已存在，请先移除同名技能`);
    }
    const staging = join(
      this.root,
      `.${basename(name)}.${process.pid}.${Date.now()}.tmp`,
    );
    try {
      cpSync(source, staging, {
        recursive: true,
        dereference: false,
        filter: (path) => !isIgnoredName(basename(path)),
      });
      inspectTree(staging);
      readMetadata(join(staging, "SKILL.md"));
      chmodSync(staging, 0o700);
      renameSync(staging, destination);
      return destination;
    } catch (error) {
      rmSync(staging, { recursive: true, force: true });
      throw error;
    }
  }
}
