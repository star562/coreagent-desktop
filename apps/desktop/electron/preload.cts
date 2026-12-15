import { contextBridge, ipcRenderer } from "electron";
import {
  installMacosDragRegion,
  installWindowsTitlebar,
} from "./titlebar.cjs";
import type {
  AddCustomConnectorRequest,
  AgentTaskEvent,
  CompleteConnectorOAuthRequest,
  CoreAgentBridge,
  CreateSkillRequest,
  HarnessBundleInstallRequest,
  SaveConnectorCredentialRequest,
  SaveAgentModelSettings,
  SkillMarketInstallRequest,
  SkillMarketSearchRequest,
  StartAgentTask,
} from "@coreagent/contracts";

// Drag chrome is painted from preload so it exists before the harness
// mounts. html[data-platform] is deliberately NOT set: it would flip the
// harness into desktop mode and stall the client boot on the missing
// native keyboard bridge.
if (process.platform === "win32") {
  installWindowsTitlebar(document, {
    invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  });
} else if (process.platform === "darwin") {
  installMacosDragRegion(document);
}

const invoke = <T,>(channel: string, ...args: unknown[]): Promise<T> =>
  ipcRenderer.invoke(channel, ...args) as Promise<T>;

const bridge: CoreAgentBridge = {
  getSnapshot: () => invoke("coreagent:snapshot"),
  startRuntime: () => invoke("coreagent:runtime:start"),
  stopRuntime: () => invoke("coreagent:runtime:stop"),
  restartRuntime: () => invoke("coreagent:runtime:restart"),
  repairPluginMarket: () => invoke("coreagent:plugin:market-repair"),
  getPluginCatalogIndexUrl: () => invoke("coreagent:plugin:catalog-index"),
  startConnector: (id: string) => invoke("coreagent:connector:start", id),
  crashConnector: (id: string) => invoke("coreagent:connector:crash", id),
  restartConnector: (id: string) => invoke("coreagent:connector:restart", id),
  stopConnector: (id: string) => invoke("coreagent:connector:stop", id),
  refreshIsolation: () => invoke("coreagent:isolation:refresh"),
  getAgentTasks: () => invoke("coreagent:agent:list"),
  getAgentModelSettings: () => invoke("coreagent:agent:model:get"),
  saveAgentModelSettings: (settings: SaveAgentModelSettings) =>
    invoke("coreagent:agent:model:save", settings),
  configureLocalModel: (request) =>
    invoke("coreagent:model:configure-local", request),
  startAgentTask: (request: StartAgentTask) =>
    invoke("coreagent:agent:start", request),
  cancelAgentTask: (taskId: string) => invoke("coreagent:agent:cancel", taskId),
  respondAgentPermission: (
    taskId: string,
    permissionId: string,
    optionId: string,
  ) => invoke("coreagent:agent:permission", taskId, permissionId, optionId),
  getWorkspaceIndex: () => invoke("coreagent:workspace:index"),
  getWorkspaceFilePreview: (path: string) =>
    invoke("coreagent:workspace:preview", path),
  importSkill: (source: "file" | "folder") =>
    invoke("coreagent:skill:import", source),
  createSkill: (request: CreateSkillRequest) =>
    invoke("coreagent:skill:create", request),
  listSkillMetadata: () => invoke("coreagent:skill:metadata"),
  searchSkillMarket: (request: SkillMarketSearchRequest) =>
    invoke("coreagent:skill:market:search", request),
  installSkillFromMarket: (request: SkillMarketInstallRequest) =>
    invoke("coreagent:skill:market:install", request),
  getPluginPopularity: (packageNames: string[]) =>
    invoke("coreagent:plugin:popularity", packageNames),
  getPluginStars: (repositories: string[]) =>
    invoke("coreagent:plugin:stars", repositories),
  listExperts: () => invoke("coreagent:expert:list"),
  installExpert: (id: string) => invoke("coreagent:expert:install", id),
  removeExpert: (id: string) => invoke("coreagent:expert:remove", id),
  listConnectorCatalog: () =>
    invoke("coreagent:connector-catalog:list"),
  installConnector: (id: string) =>
    invoke("coreagent:connector-catalog:install", id),
  authorizeConnector: (id: string) =>
    invoke("coreagent:connector-catalog:authorize", id),
  removeConnector: (id: string) =>
    invoke("coreagent:connector-catalog:remove", id),
  addCustomConnector: (request: AddCustomConnectorRequest) =>
    invoke("coreagent:connector-catalog:custom", request),
  saveConnectorCredential: (request: SaveConnectorCredentialRequest) =>
    invoke("coreagent:connector-catalog:credential", request),
  completeConnectorOAuth: (request: CompleteConnectorOAuthRequest) =>
    invoke("coreagent:connector-catalog:oauth-complete", request),
  cacheRemoteImage: (url: string) =>
    invoke("coreagent:assets:remote-image", url),
  readConnectorAsset: (path: string) =>
    invoke("coreagent:assets:connector-icon", path),
  readExpertAvatar: (path: string) =>
    invoke("coreagent:assets:expert-avatar", path),
  requestHarnessReload: (request) =>
    invoke("coreagent:harness:reload", request),
  refreshHarnessPage: (request) =>
    invoke("coreagent:harness:refresh", request),
  consumeHarnessLaunchIntent: () =>
    invoke("coreagent:harness:launch-intent"),
  waitForBundleInstall: (request) =>
    invoke("coreagent:harness:wait-bundle", request),
  installHarnessBundle: (request: HarnessBundleInstallRequest) =>
    invoke("coreagent:harness:install-bundle", request),
  openExternalUrl: (url: string) =>
    invoke("coreagent:external:open", url),
  getPluginRecovery: () => invoke("coreagent:recovery:report"),
  disableRecoveryPlugin: (name: string) =>
    invoke("coreagent:recovery:disable", name),
  removeRecoveryPlugin: (name: string) =>
    invoke("coreagent:recovery:remove", name),
  retryPluginRecovery: () => invoke("coreagent:recovery:retry"),
  enterSafeMode: () => invoke("coreagent:recovery:safe-mode"),
  onAgentEvent: (listener: (event: AgentTaskEvent) => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, event: AgentTaskEvent) =>
      listener(event);
    ipcRenderer.on("coreagent:agent:event", wrapped);
    return () => ipcRenderer.removeListener("coreagent:agent:event", wrapped);
  },
};

contextBridge.exposeInMainWorld("coreagent", bridge);
