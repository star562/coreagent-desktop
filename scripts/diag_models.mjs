import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

// Cross-device model diagnostics (no secrets printed):
// - token-plan key: 1-token request -> status/error (quota vs auth vs ok)
// - local splash route: 8192-token short/long request -> finish_reason
// - profile: local model contextWindow/maxTokens/baseURL
// - recent sessions: which models ran and any finishReason length events

const home =
  process.env.CORECONA_HOME?.trim() ||
  join(homedir(), "Library", "Application Support", "CoreAgent");
const requireYaml = createRequire(join(process.cwd(), "packages", "runtime-supervisor", "package.json"));
const YAML = requireYaml("yaml");
const out = { home, platform: process.platform };
const mask = (v) => (typeof v === "string" && v.length > 6 ? `${v.slice(0, 3)}***${v.slice(-2)} (len ${v.length})` : v === undefined ? null : "(short)");

const credPath = join(home, ".credentials.yaml");
const credText = existsSync(credPath) ? readFileSync(credPath, "utf8") : "";
const refs = {};
for (const line of credText.split("\n")) {
  const m = /^  ([A-Z0-9_]+): (.+)$/.exec(line);
  if (m) {
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    refs[m[1]] = value;
  }
}

const patchPath = join(home, "profiles", "coreagent-p0", "cordis.patch.yml");
let providers = {};
if (existsSync(patchPath)) {
  try {
    const doc = YAML.parse(readFileSync(patchPath, "utf8"), { logLevel: "silent" });
    const llm = Array.isArray(doc) ? doc.find((r) => r?.id === "llm-pi-ai") : undefined;
    providers = llm?.config?.providers ?? {};
  } catch (error) {
    out.patchParseError = String(error?.message ?? error);
  }
}
const qwen = providers["qwen-token-plan-cn"] ?? {};
const splash = providers.splash ?? {};
out.profile = {
  qwenBaseURL: qwen.baseURL ?? null,
  splashBaseURL: splash.baseURL ?? null,
  splashModels: (splash.models ?? []).map((m) => ({
    id: m.id,
    contextWindow: m.contextWindow ?? null,
    maxTokens: m.maxTokens ?? null,
    reasoningEfforts: m.reasoningEfforts ?? null,
  })),
  qwenKey: mask(refs.QWEN_TOKEN_PLAN_CN_API_KEY),
  splashKey: mask(refs.SPLASH_API_KEY),
};

const post = (url, key, body) => {
  const args = [
    "-sS", "-m", "90",
    "-w", "\n%{http_code}",
    url,
    "-H", `Authorization: Bearer ${key ?? ""}`,
    "-H", "Content-Type: application/json",
    "-d", JSON.stringify(body),
  ];
  const r = spawnSync("curl", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  const text = r.stdout ?? "";
  const idx = text.lastIndexOf("\n");
  const status = Number(text.slice(idx + 1));
  const raw = text.slice(0, idx);
  let json = null;
  try { json = JSON.parse(raw); } catch {}
  const choice = json?.choices?.[0];
  return {
    status: Number.isFinite(status) ? status : null,
    errorType: json?.error?.type ?? null,
    errorMessage: json?.error?.message?.slice(0, 160) ?? null,
    finishReason: choice?.finish_reason ?? null,
    contentLen: choice?.message?.content?.length ?? null,
    reasoningLen: choice?.message?.reasoning_content?.length ?? null,
  };
};

if (qwen.baseURL && refs.QWEN_TOKEN_PLAN_CN_API_KEY) {
  out.cloudProbe = post(`${qwen.baseURL.replace(/\/$/, "")}/chat/completions`, refs.QWEN_TOKEN_PLAN_CN_API_KEY, {
    model: (qwen.models ?? [])[0]?.id ?? "deepseek-v4.1-flash-1017",
    messages: [{ role: "user", content: "hi" }],
    max_tokens: 1,
  });
}
const model = (splash.models ?? [])[0];
if (splash.baseURL && refs.SPLASH_API_KEY && model?.id) {
  out.localProbe = post(`${splash.baseURL.replace(/\/$/, "")}/chat/completions`, refs.SPLASH_API_KEY, {
    model: model.id,
    messages: [{ role: "user", content: "请输出一段约800字的文章，主题是秋天的森林。" }],
    max_tokens: Math.min(model.maxTokens ?? 8192, 8192),
  });
}

// Recent session evidence: model selections and length finishes.
out.sessions = [];
const sessionsRoot = join(home, "sessions");
if (existsSync(sessionsRoot)) {
  const files = spawnSync("find", [sessionsRoot, "-name", "session.v4.jsonl.zstd", "-mtime", "-7"], { encoding: "utf8" }).stdout?.trim().split("\n").filter(Boolean) ?? [];
  for (const f of files.slice(0, 20)) {
    const dec = spawnSync("zstd", ["-dc", f], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout ?? "";
    if (!dec) continue;
    const models = [...dec.matchAll(/"provider":"([^"]+)","model":"([^"]*)"/g)].map((m) => `${m[1]}/${m[2]}`);
    const lengths = (dec.match(/"finishReason":"length"/g) ?? []).length;
    const maxTokens = [...dec.matchAll(/"maxTokens":(\d+)/g)].map((m) => Number(m[1]));
    if (models.length > 0 || lengths > 0) {
      out.sessions.push({
        id: f.split("/").slice(-2)[0],
        models: [...new Set(models)].slice(0, 4),
        finishLength: lengths,
        maxTokens: [...new Set(maxTokens)].slice(0, 5),
      });
    }
  }
}

console.log(JSON.stringify(out, null, 2));
