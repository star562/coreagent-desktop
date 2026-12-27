import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fetchOpenAiCompatibleModel,
  upsertOpenAiCompatibleProviderConfig,
  writeCredentialRef,
} from "../packages/runtime-supervisor/src/local-model-config.js";

// Generic CLI check for the OpenAI-compatible probe + config merge path.
// Configure CORECONA_MODEL_BASE_URL and optionally CORECONA_MODEL_KEY,
// CORECONA_MODEL_ID and CORECONA_MODEL_ROUTE. The output never contains the
// raw credential.
const baseURL = process.env.CORECONA_MODEL_BASE_URL?.trim() ?? "";
if (baseURL === "") {
  console.error(
    "Usage: CORECONA_MODEL_BASE_URL=http(s)://host:port/v1 [CORECONA_MODEL_KEY=...] [CORECONA_MODEL_ID=...] [CORECONA_MODEL_ROUTE=...] node --import tsx scripts/probe_local_model_config.ts",
  );
  process.exit(1);
}

const appRoot = join(import.meta.dirname, "..");
const tempRoot = mkdtempSync(join(tmpdir(), "coreagent-localcfg-"));
const profilePatch = join(
  tempRoot,
  "profiles",
  "coreagent-p0",
  "cordis.patch.yml",
);
const credentialsPath = join(tempRoot, ".credentials.yaml");
mkdirSync(join(tempRoot, "profiles", "coreagent-p0"), { recursive: true });
writeFileSync(profilePatch, "[]\n", { mode: 0o600 });

try {
  const probe = await fetchOpenAiCompatibleModel({
    baseURL,
    key: process.env.CORECONA_MODEL_KEY,
    model: process.env.CORECONA_MODEL_ID,
    route: process.env.CORECONA_MODEL_ROUTE,
  });
  const upserted = upsertOpenAiCompatibleProviderConfig({
    patchPath: profilePatch,
    route: probe.route,
    baseURL: probe.baseURL,
    apiKeyEnv: probe.apiKeyEnv,
    model: probe.model,
  });
  writeCredentialRef(
    credentialsPath,
    probe.apiKeyEnv,
    process.env.CORECONA_MODEL_KEY ?? "",
  );
  const summary = {
    provider: probe.route,
    model: probe.model.id,
    name: probe.model.name ?? null,
    contextWindow: probe.model.contextWindow ?? null,
    maxTokens: probe.model.maxTokens ?? null,
    apiKeyEnv: probe.apiKeyEnv,
    patchChanged: upserted.changed,
    patchMode: (statSync(profilePatch).mode & 0o777).toString(8),
    credentialMode: existsSync(credentialsPath)
      ? (statSync(credentialsPath).mode & 0o777).toString(8)
      : null,
    patchText: readFileSync(profilePatch, "utf8"),
  };
  mkdirSync(join(appRoot, ".tmp"), { recursive: true });
  writeFileSync(
    join(appRoot, ".tmp", "probe-local-model-config.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  console.log(JSON.stringify(summary, null, 2));
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
