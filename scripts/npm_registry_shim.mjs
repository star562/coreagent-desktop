#!/usr/bin/env node

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NPM_COMPAT_VERSION = "11.19.1";
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_REGISTRY = "https://registry.npmjs.org";
const VIEW_FIELDS = new Set([
  "name",
  "version",
  "versions",
  "time",
  "dist-tags",
  "engines",
  "peerDependencies",
  "deprecated",
  "dsh",
]);

function registryFromNpmrc(path) {
  if (!existsSync(path)) return null;
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/u)) {
    const match = /^\s*registry\s*=\s*(\S+)\s*$/u.exec(line);
    if (match !== null) return match[1];
  }
  return null;
}

function configuredRegistry(argv, env) {
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value.startsWith("--registry=")) return value.slice("--registry=".length);
    if (value === "--registry" && argv[index + 1]) return argv[index + 1];
  }
  const environment =
    env.npm_config_registry ??
    env.NPM_CONFIG_REGISTRY ??
    env.npm_config_registry_override;
  if (typeof environment === "string" && environment.trim() !== "") {
    return environment.trim();
  }
  return (
    registryFromNpmrc(join(env.HOME ?? homedir(), ".npmrc")) ??
    registryFromNpmrc(join(process.cwd(), ".npmrc")) ??
    DEFAULT_REGISTRY
  );
}

function parseSpec(value) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error("npm view requires a package name");
  }
  const spec = value.trim();
  const separator = spec.lastIndexOf("@");
  if (separator > 0) {
    return {
      name: spec.slice(0, separator),
      selector: spec.slice(separator + 1) || null,
    };
  }
  return { name: spec, selector: null };
}

function packageMetadataUrl(registry, name) {
  const base = registry.endsWith("/") ? registry : `${registry}/`;
  return new URL(encodeURIComponent(name).replaceAll("%40", "@"), base).toString();
}

function requestTimeout(env) {
  const configured = Number(
    env.npm_config_fetch_timeout ??
      env.NPM_CONFIG_FETCH_TIMEOUT ??
      "",
  );
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_TIMEOUT_MS;
}

function authenticationHeaders(registry, env) {
  const headers = {
    accept: "application/vnd.npm.install-v1+json, application/json",
    "user-agent": `coreagent-npm-compat/${NPM_COMPAT_VERSION}`,
  };
  const token =
    env.npm_config__authToken ??
    env.NPM_CONFIG__AUTHTOKEN ??
    env.NPM_TOKEN;
  if (typeof token === "string" && token.trim() !== "") {
    headers.authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function selectVersions(packument) {
  const versions = packument?.versions;
  if (versions === null || typeof versions !== "object") return [];
  return Object.keys(versions);
}

function answerForView(packument, spec, fields) {
  const versions = selectVersions(packument);
  const distTags =
    packument?.["dist-tags"] !== null &&
    typeof packument?.["dist-tags"] === "object"
      ? packument["dist-tags"]
      : {};
  let selected = spec.selector;
  if (selected === null) selected = distTags.latest ?? versions.at(-1);
  else if (distTags[selected] !== undefined) {
    selected = distTags[selected];
  }
  const manifest = selected === null ? null : packument?.versions?.[selected] ?? null;
  if (
    spec.selector !== null &&
    manifest === null &&
    !fields.some((field) => field === "versions" || field === "dist-tags")
  ) {
    throw new Error(`No matching version found for ${spec.name}@${spec.selector}`);
  }
  if (fields.some((field) => field === "versions" || field === "dist-tags")) {
    const answer = {};
    for (const field of fields) {
      if (field === "versions") answer.versions = versions;
      else if (field === "time") {
        answer.time =
          packument?.time !== null && typeof packument?.time === "object"
            ? packument.time
            : {};
      } else if (field === "dist-tags") {
        answer["dist-tags"] = distTags;
      }
    }
    return answer;
  }
  const source = manifest ?? packument;
  const answer = {};
  for (const field of fields) {
    if (Object.hasOwn(source, field)) answer[field] = source[field];
  }
  return answer;
}

export async function viewRegistryPackage({
  spec,
  fields,
  registry,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs,
}) {
  const parsed = parseSpec(spec);
  const url = packageMetadataUrl(registry, parsed.name);
  const signal = AbortSignal.timeout(
    typeof timeoutMs === "number" && timeoutMs > 0
      ? timeoutMs
      : requestTimeout(env),
  );
  let response;
  try {
    response = await fetchImpl(url, {
      headers: authenticationHeaders(registry, env),
      redirect: "follow",
      signal,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`request to ${url} failed: ${detail}`);
  }
  if (response.status === 404) {
    throw new Error(`404 Not Found - ${url}`);
  }
  if (!response.ok) {
    throw new Error(`registry returned HTTP ${response.status} for ${url}`);
  }
  let packument;
  try {
    packument = await response.json();
  } catch {
    throw new Error(`registry returned invalid JSON for ${url}`);
  }
  return answerForView(packument, parsed, fields);
}

function viewArguments(argv) {
  const commandIndex = argv.findIndex((value) =>
    ["view", "info", "show", "v"].includes(value),
  );
  if (commandIndex < 0) return null;
  const values = [];
  for (const value of argv.slice(commandIndex + 1)) {
    if (value === "--json" || value.startsWith("--registry")) continue;
    if (value.startsWith("--config.") || value.startsWith("--fetch-")) continue;
    values.push(value);
  }
  const spec = values.shift();
  if (spec === undefined) throw new Error("npm view requires a package name");
  const fields = values.length > 0
    ? values.filter((value) => VIEW_FIELDS.has(value))
    : ["version"];
  if (fields.length === 0) {
    throw new Error(
      `unsupported npm view field set: ${values.join(" ")}`,
    );
  }
  return { spec, fields };
}

export async function runNpmCompat(argv, options = {}) {
  if (argv.length === 0 || argv[0] === "--version" || argv[0] === "-v") {
    return { stdout: `${NPM_COMPAT_VERSION}\n`, stderr: "", code: 0 };
  }
  const request = viewArguments(argv);
  if (request === null) {
    return {
      stdout: "",
      stderr: [
        "未检测到本机 npm，无法执行 npm install、npm run 等完整命令。",
        "请先安装 Node.js（包含 npm），并确认 Node.js 的安装目录已经加入 PATH，然后重新打开 CoreAgent。",
        "macOS/Linux 可在系统终端执行 `which npm` 检查；Windows 可执行 `where npm` 检查。",
        "CoreAgent 内置 npm 仅用于插件市场的版本查询。",
        "",
      ].join("\n"),
      code: 1,
    };
  }
  try {
    const registry = configuredRegistry(argv, options.env ?? process.env);
    const answer = await viewRegistryPackage({
      ...request,
      registry,
      env: options.env ?? process.env,
      ...(options.timeoutMs === undefined
        ? {}
        : { timeoutMs: options.timeoutMs }),
      ...(options.fetchImpl === undefined
        ? {}
        : { fetchImpl: options.fetchImpl }),
    });
    return {
      stdout: `${JSON.stringify(answer, null, 2)}\n`,
      stderr: "",
      code: 0,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      stdout: `${JSON.stringify({
        error: { code: "EVIEW", summary: detail },
      })}\n`,
      stderr: `npm error ${detail}\n`,
      code: 1,
    };
  }
}

if (
  process.argv[1] !== undefined &&
  resolve(realpathSync(process.argv[1])) ===
    resolve(realpathSync(fileURLToPath(import.meta.url)))
) {
  const result = await runNpmCompat(process.argv.slice(2));
  if (result.stdout !== "") process.stdout.write(result.stdout);
  if (result.stderr !== "") process.stderr.write(result.stderr);
  process.exitCode = result.code;
}
