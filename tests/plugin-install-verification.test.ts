import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

type InstallResult = {
  application: string;
  packageResult?: { output?: string };
};

type Bundle = {
  name: string;
  installed: boolean;
  enabled: boolean;
  version?: string;
  rows?: Array<{ entryId?: string }>;
  error?: { code: string; diagnostic?: string };
};

type PluginTesting = {
  marketIndexes: string[];
  ensurePluginMarketSources(remote: {
    listIndexes(): Promise<{
      ok: boolean;
      value?: Array<{ url: string }>;
    }>;
    setIndexes?(urls: string[]): Promise<{ ok: boolean }>;
  }, preferences?: { activeUrl?: string; custom?: Array<{ url: string }> }, extraIndexes?: string[]): Promise<string[]>;
  searchPluginMarket(
    remote: {
      search(
        url: string,
        query: unknown,
      ): Promise<{ ok: boolean; value?: unknown; error?: { message: string } }>;
    },
    query: unknown,
    preferredIndex?: string,
    sources?: string[],
    bundledIndex?: string,
  ): Promise<{ index: string; value: unknown }>;
  verifyPluginBundleResult(
    entry: { name: string },
    version: { version: string },
    result: InstallResult,
    bundles: Bundle[],
  ): { installed: true; enabled: true; version: string };
  pluginState(entry: {
    defaultVersion?: string;
    versions: Array<{ version: string }>;
    installation?: { status: string; installedVersion?: string };
  }): { label: string; tone: string };
  readPluginDetail(
    remote: {
      readEntryDetail(...args: unknown[]): Promise<{ ok: boolean; value?: unknown; error?: { message: string } }>;
    },
    entry: { name: string },
    version: string,
  ): Promise<{ ok: boolean }>;
  markdownPluginImages(
    markdown: string,
    documentId: string,
  ): Array<{ url: string; alt: string }>;
  pluginDetailImageUrl(documentId: string, destination: string): string;
  freeModelBundleStatus(bundles: Bundle[]): {
    installed: boolean;
    enabled: boolean;
    version: string;
    label: string;
    tone: string;
  };
  installBundleWithRecovery(input: {
    manager: {
      installBundle(
        spec: string,
        options?: unknown,
      ): Promise<{ ok: boolean; value?: InstallResult; error?: { message: string } }>;
      listBundles(): Promise<{ ok: boolean; value?: Bundle[]; error?: { message: string } }>;
    };
    spec: string;
    options?: unknown;
    entry: { name: string };
    version: { version: string };
    reload?: (intent: {
      panelId: string | null;
      settingsSection: string | null;
    }) => Promise<{ ok: boolean; message?: string }>;
    waitForPersistence?: () => Promise<{ ok: boolean; message?: string }>;
    panelId?: string | null;
    settingsSection?: string | null;
    pollIntervalMs?: number;
    graceMs?: number;
    timeoutMs?: number;
  }): Promise<{
    result: InstallResult;
    bundles: Bundle[];
    verification: { installed: true; enabled: true; version: string };
    reloadScheduled: boolean;
    restartRequired?: boolean;
  }>;
  isPersistedBundle(
    bundles: Bundle[],
    entry: { name: string },
    version: { version: string },
  ): boolean;
  skillsListRequest(sessionId: string): {
    sessionId: string;
  };
  attachExpertPersonaForSession(
    remote: {
      attach(request: {
        sessionId: string;
        expertId: string;
        name: string;
      }): Promise<{ ok: boolean; error?: { message: string } }>;
    },
    session: { sessionId?: string; id?: string },
    entry: { id: string; name?: string },
  ): Promise<void>;
  connectorSelectionAction(entry: {
    installed?: boolean;
    state?: string;
  }): "ready" | "authorize" | "install";
};

function loadPluginTesting(): PluginTesting {
  const bundlePath = fileURLToPath(
    new URL("../plugins/coreagent-runtime/client/brand.js", import.meta.url),
  );
  const source = readFileSync(bundlePath, "utf8")
    .replace("__COREAGENT_LIGHT_LOGO__", JSON.stringify(""))
    .replace("__COREAGENT_DARK_LOGO__", JSON.stringify(""));
  let registration:
    | {
        factory(require: (id: string) => unknown): {
          __testing: PluginTesting;
        };
      }
    | undefined;
  const windowStub = {
    __ModuleLoader__: {
      load(definition: typeof registration) {
        registration = definition;
      },
    },
  };
  new Function("window", source)(windowStub);
  if (!registration) throw new Error("Runtime client module did not register");
  return registration.factory((id) => {
    if (id === "react/jsx-runtime") {
      return { jsx: () => null };
    }
    if (id === "react") {
      return {
        useEffect: () => undefined,
        useMemo: () => undefined,
        useRef: () => undefined,
        useState: () => undefined,
      };
    }
    if (id === "react-dom/client") {
      return {
        createPortal: (children: unknown) => children,
        createRoot: () => ({
          render: () => undefined,
          unmount: () => undefined,
        }),
      };
    }
    throw new Error(`Unexpected client dependency: ${id}`);
  }).__testing;
}

const testing = loadPluginTesting();
const entry = { name: "dsh-demo-plugin" };
const version = { version: "1.2.3" };

function bundle(overrides: Partial<Bundle> = {}): Bundle {
  return {
    name: entry.name,
    installed: true,
    enabled: true,
    version: version.version,
    rows: [{ entryId: "plugin-entry" }],
    ...overrides,
  };
}

describe("plugin market install verification", () => {
  it("uses the upstream skills request payload directly", () => {
    expect(testing.skillsListRequest("session-1")).toEqual({
      sessionId: "session-1",
    });
  });

  it("attaches the selected expert to the current session", async () => {
    const calls: Array<{
      sessionId: string;
      expertId: string;
      name: string;
    }> = [];

    await testing.attachExpertPersonaForSession(
      {
        async attach(request) {
          calls.push(request);
          return { ok: true };
        },
      },
      { sessionId: "session-1" },
      { id: "UaeStrategicAdvisor", name: "阿联酋战略顾问" },
    );

    expect(calls).toEqual([
      {
        sessionId: "session-1",
        expertId: "UaeStrategicAdvisor",
        name: "阿联酋战略顾问",
      },
    ]);
  });

  it("accepts the session summary id used by the DSH command menu", async () => {
    const calls: Array<{
      sessionId: string;
      expertId: string;
      name: string;
    }> = [];

    await testing.attachExpertPersonaForSession(
      {
        async attach(request) {
          calls.push(request);
          return { ok: true };
        },
      },
      { id: "session-from-summary" },
      { id: "UaeStrategicAdvisor", name: "阿联酋战略顾问" },
    );

    expect(calls[0]?.sessionId).toBe("session-from-summary");
  });

  it("authorizes an installed connector instead of opening a generic panel", () => {
    expect(
      testing.connectorSelectionAction({
        installed: true,
        state: "authorization-required",
      }),
    ).toBe("authorize");
    expect(
      testing.connectorSelectionAction({
        installed: false,
        state: "not-installed",
      }),
    ).toBe("install");
    expect(
      testing.connectorSelectionAction({
        installed: true,
        state: "ready",
      }),
    ).toBe("ready");
  });

  it("adds the pinned fallback index without removing configured sources", async () => {
    const customSource = "https://plugins.example.com/index.json";
    let configured: string[] = [];
    const sources = await testing.ensurePluginMarketSources({
      async listIndexes() {
        return {
          ok: true,
          value: [
            { url: customSource },
            { url: testing.marketIndexes[0] as string },
          ],
        };
      },
      async setIndexes(urls) {
        configured = urls;
        return { ok: true };
      },
    });
    expect(testing.marketIndexes).toHaveLength(2);
    expect(sources).toEqual([customSource, ...testing.marketIndexes]);
    expect(configured).toEqual([customSource, ...testing.marketIndexes]);
  });

  it("uses the domestic accelerated community index and a pinned fallback", () => {
    expect(testing.marketIndexes).toEqual([
      "https://gcore.jsdelivr.net/gh/realguan/dsh-plugin-market@dist/dsh-index.json",
      "https://unpkg.com/dsh-plugin-catalog@2026.1214.34946/index.json",
    ]);
  });

  it("tries the bundled local catalogue before remote indexes", async () => {
    const calls: string[] = [];
    const bundledIndex =
      "http://127.0.0.1:43123/coreagent/plugin-catalog/index.json";
    const result = await testing.searchPluginMarket(
      {
        async search(url) {
          calls.push(url);
          return { ok: true, value: { entries: [] } };
        },
      },
      { text: "memory", offset: 0, limit: 50, sort: { kind: "relevance" } },
      testing.marketIndexes[0],
      testing.marketIndexes,
      bundledIndex,
    );
    expect(calls).toEqual([bundledIndex]);
    expect(result.index).toBe(bundledIndex);
  });

  it("registers the current bundled index without dropping custom sources", async () => {
    const customSource = "https://plugins.example.com/index.json";
    const staleBundledIndex =
      "http://127.0.0.1:41000/coreagent/plugin-catalog/index.json";
    const bundledIndex =
      "http://127.0.0.1:43123/coreagent/plugin-catalog/index.json";
    let configured: string[] = [];
    const sources = await testing.ensurePluginMarketSources(
      {
        async listIndexes() {
          return {
            ok: true,
            value: [
              { url: customSource },
              { url: staleBundledIndex },
              { url: testing.marketIndexes[0] as string },
            ],
          };
        },
        async setIndexes(urls) {
          configured = urls;
          return { ok: true };
        },
      },
      {
        activeUrl: testing.marketIndexes[0],
        custom: [{ url: customSource }],
      },
      [bundledIndex],
    );
    expect(sources).toEqual([
      customSource,
      bundledIndex,
      ...testing.marketIndexes,
    ]);
    expect(configured).toEqual(sources);
  });

  it("falls back to the pinned index when the primary source times out", async () => {
    const calls: string[] = [];
    const fallback = testing.marketIndexes[1] as string;
    const result = await testing.searchPluginMarket(
      {
        async search(url) {
          calls.push(url);
          return url === fallback
            ? { ok: true, value: { entries: [] } }
            : { ok: false, error: { message: "The operation was aborted due to timeout" } };
        },
      },
      { text: "", offset: 0, limit: 50 },
      testing.marketIndexes[0],
    );
    expect(calls).toEqual(testing.marketIndexes.slice(0, 2));
    expect(result.index).toBe(fallback);
    expect(result.value).toEqual({ entries: [] });
  });

  it("marks installed plugins before and after version changes", () => {
    expect(
      testing.pluginState({
        defaultVersion: "1.2.3",
        versions: [{ version: "1.2.3" }],
        installation: { status: "installed", installedVersion: "1.2.3" },
      }),
    ).toEqual({ label: "已安装", tone: "installed" });
    expect(
      testing.pluginState({
        defaultVersion: "1.3.0",
        versions: [{ version: "1.3.0" }],
        installation: { status: "update-available", installedVersion: "1.2.3" },
      }),
    ).toEqual({ label: "有更新", tone: "update" });
  });

  it("calls the current DSH detail contract with all five arguments", async () => {
    const calls: unknown[][] = [];
    const answer = await testing.readPluginDetail(
      {
        async readEntryDetail(...args) {
          calls.push(args);
          return { ok: true };
        },
      },
      { name: "dsh-demo-plugin" },
      "1.2.3",
    );
    expect(answer.ok).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toHaveLength(5);
    expect(calls[0]?.slice(0, 4)).toEqual([
      testing.marketIndexes[0],
      "dsh-demo-plugin",
      "1.2.3",
      "zh",
    ]);
    expect(calls[0]?.[4]).toEqual({ refresh: false });
  });

  it("resolves relative detail screenshots through the DSH host route", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { baseURI: "http://127.0.0.1:43123/" },
    });
    try {
      expect(testing.pluginDetailImageUrl("doc-1", "docs/shot 1.png")).toBe(
        "http://127.0.0.1:43123/api/plugin-market/detail-file?document=doc-1&path=docs%2Fshot+1.png",
      );
      expect(
        testing.pluginDetailImageUrl(
          "doc-1",
          "https://raw.githubusercontent.com/example/project/main/a.png",
        ),
      ).toBe("https://raw.githubusercontent.com/example/project/main/a.png");
      expect(testing.pluginDetailImageUrl("doc-1", "http://example.com/a.png")).toBe("");
      expect(
        testing.pluginDetailImageUrl(
          "doc-1",
          "https://user:secret@example.com/a.png",
        ),
      ).toBe("");
      expect(
        testing.markdownPluginImages(
          "![主界面](docs/main.png)\n![外部界面](https://example.com/external.png)\n![主界面重复](docs/main.png)",
          "doc-1",
        ),
      ).toEqual([
        {
          url: "http://127.0.0.1:43123/api/plugin-market/detail-file?document=doc-1&path=docs%2Fmain.png",
          alt: "主界面",
        },
        {
          url: "https://example.com/external.png",
          alt: "外部界面",
        },
      ]);
    } finally {
      if (descriptor === undefined) {
        Reflect.deleteProperty(globalThis, "document");
      } else {
        Object.defineProperty(globalThis, "document", descriptor);
      }
    }
  });

  it("accepts only an applied, enabled bundle with a live entry", () => {
    expect(
      testing.verifyPluginBundleResult(
        entry,
        version,
        { application: "applied" },
        [bundle()],
      ),
    ).toEqual({
      installed: true,
      enabled: true,
      version: "1.2.3",
    });
  });

  it("accepts a restart-required install that is present and enabled", () => {
    expect(
      testing.verifyPluginBundleResult(
        entry,
        version,
        { application: "restart-required" },
        [bundle({ rows: [] })],
      ),
    ).toEqual({
      installed: true,
      enabled: true,
      version: "1.2.3",
    });
  });

  it("rejects installer failures instead of reporting success", () => {
    expect(() =>
      testing.verifyPluginBundleResult(
        entry,
        version,
        {
          application: "failed",
          packageResult: { output: "ERR_PNPM_FETCH_404" },
        },
        [],
      ),
    ).toThrow(/ERR_PNPM_FETCH_404/);
  });

  it.each([
    ["cancelled", [], /已取消/],
    ["overridden", [bundle()], /覆盖/],
    ["unknown", [bundle()], /未知状态/],
  ])("rejects %s application state", (application, bundles, expected) => {
    expect(() =>
      testing.verifyPluginBundleResult(
        entry,
        version,
        { application },
        bundles,
      ),
    ).toThrow(expected);
  });

  it.each([
    ["missing bundle", [], /没有进入当前 Profile/],
    ["not installed", [bundle({ installed: false })], /没有进入当前 Profile/],
    ["profile error", [bundle({ error: { code: "load-failed" } })], /加载检查失败/],
    ["version mismatch", [bundle({ version: "0.9.0" })], /安装版本不一致/],
    ["disabled bundle", [bundle({ enabled: false })], /未启用/],
    ["no declared rows", [bundle({ rows: [] })], /没有启动任何插件入口/],
    ["no live entry", [bundle({ rows: [{ entryId: undefined }] })], /没有启动任何插件入口/],
  ])("rejects %s after the installer returns applied", (_label, bundles, expected) => {
    expect(() =>
      testing.verifyPluginBundleResult(
        entry,
        version,
        { application: "applied" },
        bundles,
      ),
    ).toThrow(expected);
  });

  describe("controlled install recovery", () => {
    it("uses the normal verified result when the installer settles", async () => {
      let reloadCalls = 0;
      const outcome = await testing.installBundleWithRecovery({
        manager: {
          async installBundle() {
            return {
              ok: true,
              value: { application: "applied", changed: true },
            };
          },
          async listBundles() {
            return { ok: true, value: [bundle()] };
          },
        },
        spec: "dsh-demo-plugin@1.2.3",
        entry,
        version,
        pollIntervalMs: 1,
        graceMs: 1,
        timeoutMs: 100,
        reload: async () => {
          reloadCalls += 1;
          return { ok: true };
        },
      });
      expect(outcome.reloadScheduled).toBe(false);
      expect(outcome.verification).toEqual({
        installed: true,
        enabled: true,
        version: "1.2.3",
      });
      expect(reloadCalls).toBe(0);
    });

    it("schedules a controlled reload when HMR hangs after Profile persistence", async () => {
      const reloadIntents: unknown[] = [];
      const outcome = await testing.installBundleWithRecovery({
        manager: {
          installBundle() {
            return new Promise(() => undefined);
          },
          async listBundles() {
            return { ok: true, value: [bundle({ rows: [] })] };
          },
        },
        spec: "dsh-demo-plugin@1.2.3",
        entry,
        version,
        panelId: "coreagent-plugin-market",
        pollIntervalMs: 2,
        graceMs: 2,
        timeoutMs: 200,
        reload: async (intent) => {
          reloadIntents.push(intent);
          return { ok: true, message: "reloading" };
        },
      });
      expect(outcome.reloadScheduled).toBe(true);
      expect(outcome.result.application).toBe("restart-required");
      expect(reloadIntents).toEqual([
        {
          panelId: "coreagent-plugin-market",
          settingsSection: null,
        },
      ]);
    });

    it("uses filesystem readiness without calling the HMR-blocked bundle list", async () => {
      let listCalls = 0;
      let reloadCalls = 0;
      const outcome = await testing.installBundleWithRecovery({
        manager: {
          installBundle() {
            return new Promise(() => undefined);
          },
          async listBundles() {
            listCalls += 1;
            return new Promise(() => undefined);
          },
        },
        spec: "dsh-demo-plugin@1.2.3",
        entry,
        version,
        pollIntervalMs: 2,
        graceMs: 2,
        timeoutMs: 200,
        waitForPersistence: async () => {
          await new Promise((resolve) => setTimeout(resolve, 4));
          return { ok: true, message: "profile ready" };
        },
        reload: async () => {
          reloadCalls += 1;
          return { ok: true, message: "reloading" };
        },
      });
      expect(outcome.reloadScheduled).toBe(true);
      expect(outcome.result.application).toBe("restart-required");
      expect(listCalls).toBe(0);
      expect(reloadCalls).toBe(1);
    });

    it("does not claim success when the install never reaches Profile persistence", async () => {
      await expect(
        testing.installBundleWithRecovery({
          manager: {
            installBundle() {
              return new Promise(() => undefined);
            },
            async listBundles() {
              return { ok: true, value: [] };
            },
          },
          spec: "dsh-demo-plugin@1.2.3",
          entry,
          version,
          pollIntervalMs: 2,
          graceMs: 2,
          timeoutMs: 20,
          reload: async () => ({ ok: true }),
        }),
      ).rejects.toThrow(/超过 0 秒仍未写入 Profile/);
    });
  });

  describe("free model plugin status", () => {
    const freeModelBundle = {
      name: "@ebony-vinyl/dsh-our-free-model",
      installed: true,
      enabled: true,
      version: "2.9.2",
      rows: [{ entryId: "free-model-entry" }],
    };

    it("reports an absent optional bundle as available", () => {
      expect(testing.freeModelBundleStatus([])).toEqual({
        installed: false,
        enabled: false,
        version: "",
        label: "未安装",
        tone: "available",
      });
    });

    it("reports a bundle that is present but disabled", () => {
      expect(
        testing.freeModelBundleStatus([
          { ...freeModelBundle, enabled: false },
        ]),
      ).toEqual({
        installed: true,
        enabled: false,
        version: "2.9.2",
        label: "已安装，未启用",
        tone: "different",
      });
    });

    it("reports a bundle load failure instead of claiming success", () => {
      expect(
        testing.freeModelBundleStatus([
          {
            ...freeModelBundle,
            enabled: false,
            error: { code: "load-failed", diagnostic: "bad bundle patch" },
          },
        ]),
      ).toEqual({
        installed: true,
        enabled: false,
        version: "2.9.2",
        label: "加载异常",
        tone: "incompatible",
      });
    });

    it("reports an enabled installed bundle", () => {
      expect(testing.freeModelBundleStatus([freeModelBundle])).toEqual({
        installed: true,
        enabled: true,
        version: "2.9.2",
        label: "已安装",
        tone: "installed",
      });
    });
  });
});
