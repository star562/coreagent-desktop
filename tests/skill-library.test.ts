import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SkillLibrary,
  zipExtractCommand,
  zipListCommand,
} from "../apps/desktop/electron/skill-library.js";

function temporaryHome(): string {
  return mkdtempSync(join(tmpdir(), "coreagent-skill-library-"));
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Builds a minimal stored (uncompressed) ZIP so tests do not depend on a
// platform archiver. Directory entries carry a trailing "/" just like the
// listings produced by `tar -tf` and `unzip -Z1`.
function buildStoredZip(entries: Array<{ name: string; data?: Buffer }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const data = entry.data ?? Buffer.alloc(0);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x0021, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x0021, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const centralDirectory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDirectory, end]);
}

function zipSkillMarkdown(name: string, description: string): Buffer {
  return Buffer.from(
    ["---", `name: "${name}"`, `description: "${description}"`, "---", "", "指令正文。"].join(
      "\n",
    ),
    "utf8",
  );
}

describe("skill library", () => {
  it("creates a valid DSH skill without overwriting an existing name", () => {
    const home = temporaryHome();
    const library = new SkillLibrary(home);

    const created = library.create({
      name: "weekly-report",
      description: "整理每周业务进展",
      whenToUse: "用户要求生成周报时",
      instructions: "汇总目标、进展、风险与下周动作。",
      modelInvocable: true,
      userInvocable: false,
      icon: "document",
      color: "green",
    });

    expect(created.ok).toBe(true);
    expect(created.name).toBe("weekly-report");
    expect(created.path).toBe(join(library.root, "weekly-report"));
    const content = readFileSync(join(library.root, "weekly-report", "SKILL.md"), "utf8");
    expect(content).toContain('name: "weekly-report"');
    expect(content).toContain('description: "整理每周业务进展"');
    expect(content).toContain('  icon: "document"');
    expect(content).toContain('  color: "green"');
    expect(content).toContain("user-invocable: false");
    expect(content).toContain("汇总目标、进展、风险与下周动作。");
    expect(library.listMetadata()).toEqual([
      {
        name: "weekly-report",
        icon: "document",
        color: "green",
        market: null,
      },
    ]);

    const duplicate = library.create({
      name: "weekly-report",
      description: "重复技能",
      whenToUse: null,
      instructions: "不会覆盖原技能。",
      modelInvocable: true,
      userInvocable: true,
    });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.message).toContain("已存在");
  });

  it("rejects unsafe skill names before writing to the managed directory", () => {
    const home = temporaryHome();
    const library = new SkillLibrary(home);

    for (const name of ["../escape", "bad/name", "Uppercase", ".hidden"]) {
      const result = library.create({
        name,
        description: "不应写入",
        whenToUse: null,
        instructions: "不应写入",
        modelInvocable: true,
        userInvocable: true,
      });
      expect(result.ok).toBe(false);
      expect(result.message).toContain("kebab-case");
    }
    expect(readdirSync(library.root)).toEqual([]);
  });

  it("imports a skill directory and keeps its resources", () => {
    const home = temporaryHome();
    const source = mkdtempSync(join(tmpdir(), "coreagent-skill-source-"));
    mkdirSync(join(source, "references"));
    writeFileSync(
      join(source, "SKILL.md"),
      [
        "---",
        'name: "meeting-notes"',
        'description: "整理会议纪要"',
        "---",
        "",
        "输出结论、待办和负责人。",
      ].join("\n"),
    );
    writeFileSync(join(source, "references", "format.md"), "# Format\n");

    const result = new SkillLibrary(home).import(source);

    expect(result.ok).toBe(true);
    expect(result.name).toBe("meeting-notes");
    expect(
      existsSync(join(home, "skills", "meeting-notes", "references", "format.md")),
    ).toBe(true);
  });

  it("imports a single markdown skill file", () => {
    const home = temporaryHome();
    const source = mkdtempSync(join(tmpdir(), "coreagent-skill-markdown-"));
    const skillFile = join(source, "SKILL.md");
    writeFileSync(
      skillFile,
      [
        "---",
        'name: "single-file"',
        'description: "单文件技能"',
        "---",
        "",
        "只包含一份指令。",
      ].join("\n"),
    );

    const result = new SkillLibrary(home).import(skillFile);

    expect(result.ok).toBe(true);
    expect(result.path).toBe(join(home, "skills", "single-file"));
  });

  it("rejects symbolic links inside an imported skill", () => {
    const home = temporaryHome();
    const source = mkdtempSync(join(tmpdir(), "coreagent-skill-symlink-"));
    const outside = mkdtempSync(join(tmpdir(), "coreagent-skill-outside-"));
    writeFileSync(join(outside, "secret.txt"), "secret");
    writeFileSync(
      join(source, "SKILL.md"),
      [
        "---",
        'name: "unsafe-skill"',
        'description: "包含符号链接"',
        "---",
        "",
        "不应导入。",
      ].join("\n"),
    );
    symlinkSync(join(outside, "secret.txt"), join(source, "secret.txt"));

    const result = new SkillLibrary(home).import(source);

    expect(result.ok).toBe(false);
    expect(result.message).toContain("符号链接");
    expect(existsSync(join(home, "skills", "unsafe-skill"))).toBe(false);
  });

  it("persists the real market logo metadata after installation", () => {
    const home = mkdtempSync(join(tmpdir(), "coreagent-skill-library-"));
    const library = new SkillLibrary(home);
    const created = library.create({
      name: "market-logo",
      description: "A skill installed from the market",
      instructions: "Use the provided instructions.",
      icon: "skills",
      color: "blue",
      modelInvocable: true,
      userInvocable: true,
    });
    expect(created.ok).toBe(true);

    library.rememberMarketEntry("market-logo", {
      id: "@owner/market-logo",
      source: "skillhub",
      name: "Market Logo",
      summary: "market skill",
      owner: "owner",
      slug: "market-logo",
      repository: null,
      skillId: "market-logo",
      iconUrl: "https://cdn.example.com/market-logo.png",
      downloads: 100,
      installs: 20,
      stars: 5,
    });

    expect(library.listMetadata()[0]).toMatchObject({
      name: "market-logo",
      market: {
        source: "skillhub",
        origin: "owner/market-logo",
        iconUrl: "https://cdn.example.com/market-logo.png",
      },
    });
  });

  it("imports a ZIP skill whose listing includes directory entries", () => {
    const home = temporaryHome();
    const source = mkdtempSync(join(tmpdir(), "coreagent-skill-zip-source-"));
    const archive = join(source, "skill.zip");
    writeFileSync(
      archive,
      buildStoredZip([
        { name: "zip-skill/" },
        { name: "zip-skill/SKILL.md", data: zipSkillMarkdown("zip-skill", "ZIP 导入技能") },
        { name: "zip-skill/references/" },
        {
          name: "zip-skill/references/format.md",
          data: Buffer.from("# Format\n", "utf8"),
        },
      ]),
    );

    const result = new SkillLibrary(home).import(archive);

    expect(result.ok).toBe(true);
    expect(result.name).toBe("zip-skill");
    expect(
      existsSync(join(home, "skills", "zip-skill", "references", "format.md")),
    ).toBe(true);
    expect(
      readFileSync(join(home, "skills", "zip-skill", "SKILL.md"), "utf8"),
    ).toContain("指令正文。");
  });

  it("rejects unsafe paths inside a ZIP before extracting", () => {
    const home = temporaryHome();
    const source = mkdtempSync(join(tmpdir(), "coreagent-skill-zip-unsafe-"));
    const archive = join(source, "unsafe.zip");
    writeFileSync(
      archive,
      buildStoredZip([
        { name: "zip-skill/SKILL.md", data: zipSkillMarkdown("zip-skill", "不安全") },
        { name: "../escape.txt", data: Buffer.from("escape", "utf8") },
      ]),
    );

    const result = new SkillLibrary(home).import(archive);

    expect(result.ok).toBe(false);
    expect(result.message).toContain("不安全路径");
    expect(readdirSync(join(home, "skills"))).toEqual([]);
  });
});

describe("zip command selection", () => {
  it("uses the system tar on Windows", () => {
    const file = "C:\\Users\\demo\\skill.zip";
    const destination = "C:\\Users\\demo\\extract";
    expect(zipListCommand("win32", file)).toEqual({
      command: "tar",
      args: ["-tf", file],
    });
    expect(zipExtractCommand("win32", file, destination)).toEqual({
      command: "tar",
      args: ["-xf", file, "-C", destination],
    });
  });

  it("uses the system tar on macOS", () => {
    expect(zipListCommand("darwin", "/tmp/skill.zip")).toEqual({
      command: "tar",
      args: ["-tf", "/tmp/skill.zip"],
    });
    expect(zipExtractCommand("darwin", "/tmp/skill.zip", "/tmp/out")).toEqual({
      command: "tar",
      args: ["-xf", "/tmp/skill.zip", "-C", "/tmp/out"],
    });
  });

  it("keeps unzip/ditto on platforms whose tar cannot read ZIP", () => {
    expect(zipListCommand("linux", "/tmp/skill.zip")).toEqual({
      command: "unzip",
      args: ["-Z1", "/tmp/skill.zip"],
    });
    expect(zipExtractCommand("linux", "/tmp/skill.zip", "/tmp/out")).toEqual({
      command: "ditto",
      args: ["-x", "-k", "--norsrc", "--noextattr", "/tmp/skill.zip", "/tmp/out"],
    });
  });
});
