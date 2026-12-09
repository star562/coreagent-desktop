import {
  closeSync,
  lstatSync,
  openSync,
  readSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import {
  basename,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import type {
  WorkspaceEntry,
  WorkspaceFilePreview,
  WorkspaceIndex,
} from "@coreagent/contracts";
import { isPathWithin } from "@coreagent/path-policy";

const IGNORED_NAMES = new Set([
  ".DS_Store",
  ".git",
  "desktop.ini",
  "node_modules",
  "Thumbs.db",
]);

const TEXT_EXTENSIONS = new Set([
  "",
  "bash",
  "c",
  "conf",
  "cpp",
  "css",
  "csv",
  "env",
  "go",
  "h",
  "html",
  "ini",
  "java",
  "js",
  "json",
  "jsx",
  "log",
  "md",
  "mjs",
  "py",
  "rs",
  "scss",
  "sh",
  "sql",
  "svg",
  "toml",
  "ts",
  "tsx",
  "txt",
  "xml",
  "yaml",
  "yml",
  "zsh",
]);

export interface WorkspaceIndexOptions {
  entryLimit?: number;
  maxDepth?: number;
  recentLimit?: number;
}

export interface WorkspaceFilePreviewOptions {
  maxBytes?: number;
}

function shouldIgnore(name: string): boolean {
  return name.startsWith("._") || IGNORED_NAMES.has(name);
}

function displayPath(root: string, path: string): string {
  const value = relative(root, path);
  return value.split(sep).join("/");
}

function displayParent(relativePath: string): string {
  const index = relativePath.lastIndexOf("/");
  return index === -1 ? "" : relativePath.slice(0, index);
}

export function buildWorkspaceIndex(
  workspaceRoot: string,
  options: WorkspaceIndexOptions = {},
): WorkspaceIndex {
  const entryLimit = Math.max(1, options.entryLimit ?? 600);
  const maxDepth = Math.max(0, options.maxDepth ?? 6);
  const recentLimit = Math.max(1, options.recentLimit ?? 8);
  const requestedRoot = resolve(workspaceRoot);
  const root = realpathSync(requestedRoot);
  const entries: WorkspaceEntry[] = [];
  const directories: Array<{ absolute: string; depth: number }> = [
    { absolute: root, depth: 0 },
  ];
  let skippedEntries = 0;
  let truncated = false;

  while (directories.length > 0) {
    const current = directories.shift();
    if (current === undefined) break;

    let children;
    try {
      children = readdirSync(current.absolute, { withFileTypes: true }).sort(
        (left, right) => {
          if (left.isDirectory() !== right.isDirectory()) {
            return left.isDirectory() ? -1 : 1;
          }
          return left.name.localeCompare(right.name, "zh-CN");
        },
      );
    } catch {
      skippedEntries += 1;
      continue;
    }

    for (const child of children) {
      if (shouldIgnore(child.name)) continue;
      if (child.isSymbolicLink()) {
        skippedEntries += 1;
        continue;
      }

      const absolute = join(current.absolute, child.name);
      if (!isPathWithin(absolute, root)) {
        skippedEntries += 1;
        continue;
      }

      let stat;
      try {
        stat = lstatSync(absolute);
      } catch {
        skippedEntries += 1;
        continue;
      }

      if (!stat.isFile() && !stat.isDirectory()) {
        skippedEntries += 1;
        continue;
      }

      if (entries.length >= entryLimit) {
        truncated = true;
        break;
      }

      const path = displayPath(root, absolute);
      const isDirectory = stat.isDirectory();
      entries.push({
        path,
        name: basename(absolute),
        parent: displayParent(path),
        kind: isDirectory ? "directory" : "file",
        size: isDirectory ? 0 : stat.size,
        modifiedAt: stat.mtime.toISOString(),
        extension: isDirectory ? null : extname(child.name).slice(1).toLowerCase() || null,
      });

      if (isDirectory && current.depth < maxDepth) {
        directories.push({ absolute, depth: current.depth + 1 });
      } else if (isDirectory) {
        skippedEntries += 1;
      }
    }

    if (truncated) break;
  }

  const files = entries.filter((entry) => entry.kind === "file");
  const recentFiles = [...files]
    .sort(
      (left, right) =>
        right.modifiedAt.localeCompare(left.modifiedAt) ||
        left.path.localeCompare(right.path, "zh-CN"),
    )
    .slice(0, recentLimit);

  return {
    root,
    generatedAt: new Date().toISOString(),
    entryLimit,
    truncated,
    skippedEntries,
    totalFiles: files.length,
    totalDirectories: entries.length - files.length,
    totalBytes: files.reduce((total, entry) => total + entry.size, 0),
    entries,
    recentFiles,
  };
}

export function readWorkspaceFilePreview(
  workspaceRoot: string,
  requestedPath: string,
  options: WorkspaceFilePreviewOptions = {},
): WorkspaceFilePreview {
  const maxBytes = Math.max(1, options.maxBytes ?? 256 * 1_024);
  const normalizedPath = requestedPath.trim().replaceAll("\\", "/");
  if (
    normalizedPath === "" ||
    normalizedPath.includes("\0") ||
    isAbsolute(normalizedPath) ||
    normalizedPath.split("/").some((segment) => segment === "..")
  ) {
    throw new Error("文件路径不在工作空间内");
  }

  const root = realpathSync(resolve(workspaceRoot));
  const candidate = resolve(root, normalizedPath);
  if (!isPathWithin(candidate, root)) {
    throw new Error("文件路径不在工作空间内");
  }

  const stat = lstatSync(candidate);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw new Error("仅支持预览工作空间内的普通文件");
  }

  const realPath = realpathSync(candidate);
  if (!isPathWithin(realPath, root)) {
    throw new Error("文件路径不在工作空间内");
  }

  const extension = extname(candidate).slice(1).toLowerCase() || null;
  const preview: WorkspaceFilePreview = {
    path: displayPath(root, candidate),
    name: basename(candidate),
    extension,
    size: stat.size,
    modifiedAt: stat.mtime.toISOString(),
    kind: "unsupported",
    content: null,
    truncated: false,
  };

  if (!TEXT_EXTENSIONS.has(extension ?? "")) return preview;

  const buffer = Buffer.alloc(Math.min(stat.size, maxBytes + 1));
  const descriptor = openSync(candidate, "r");
  let bytesRead = 0;
  try {
    bytesRead = readSync(descriptor, buffer, 0, buffer.length, 0);
  } finally {
    closeSync(descriptor);
  }

  const contentBuffer = buffer.subarray(0, Math.min(bytesRead, maxBytes));
  if (contentBuffer.includes(0)) return preview;
  return {
    ...preview,
    kind: "text",
    content: contentBuffer.toString("utf8").replace(/^\uFEFF/, ""),
    truncated: stat.size > maxBytes,
  };
}
