window.__ModuleLoader__.load({
  id: "@coreagent/runtime-bundle",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
    const { jsx: runtimeJsx } = require("react/jsx-runtime");
    const { useEffect, useMemo, useRef, useState } = require("react");
    const { createRoot } = require("react-dom/client");

    function jsx(type, props, children) {
      const nextProps = { ...props };
      const key = nextProps.key;
      delete nextProps.key;
      if (arguments.length >= 3) nextProps.children = children;
      return runtimeJsx(type, nextProps, key);
    }

    function openExternalUrl(url) {
      if (typeof url !== "string" || !url.startsWith("https://")) return;
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.openExternalUrl === "function") {
        void bridge.openExternalUrl(url).catch(() => undefined);
        return;
      }
      try {
        const original = new URL(url);
        const proxy = new URL(
          "/coreagent/open-external",
          window.location.origin,
        );
        proxy.searchParams.set("url", original.toString());
        window.open(proxy.toString(), "_blank", "noopener");
      } catch {
        // Invalid destinations never leave the app.
      }
    }

    const LIGHT_LOGO = __COREAGENT_LIGHT_LOGO__;
    const DARK_LOGO = __COREAGENT_DARK_LOGO__;
    const DARK_THEME_ATTRIBUTE = "data-ds-dark-theme";
    const PANEL_ID = "coreagent-capabilities";
    const PANEL_ID_MARKET = "coreagent-plugin-market";
    const PANEL_ID_SKILLS = "coreagent-skills";
    const PANEL_ID_EXPERTS = "coreagent-experts";
    const PANEL_ID_CONNECTORS = "coreagent-connectors";
    // The community dist index is larger than jsDelivr's 20 MB file limit.
    // These remote URLs remain selectable fallbacks; the desktop bridge serves
    // the packaged dsh-plugin-catalog snapshot from loopback for the default.
    const MARKET_INDEX =
      "https://gcore.jsdelivr.net/gh/realguan/dsh-plugin-market@dist/dsh-index.json";
    const MARKET_FALLBACK_INDEX =
      "https://unpkg.com/dsh-plugin-catalog@2026.1214.34946/index.json";
    const MARKET_OFFICIAL_INDEX =
      "https://fastly.jsdelivr.net/npm/dsh-plugin-catalog/index.json";
    const MARKET_INDEXES = [MARKET_INDEX, MARKET_FALLBACK_INDEX];
    const BUNDLED_MARKET_INDEX_PATH =
      "/coreagent/plugin-catalog/index.json";
    const MARKET_SOURCE_OPTIONS = [
      {
        id: "community",
        url: MARKET_INDEX,
        title: "社区市场 · 国内加速",
        detail: "内置插件快照 · 远程源自动回退",
      },
      {
        id: "official",
        url: MARKET_OFFICIAL_INDEX,
        title: "DSH 官方目录",
        detail: "官方固定目录 · fastly 加速",
      },
      {
        id: "jsdelivr",
        url: "https://cdn.jsdelivr.net/gh/realguan/dsh-plugin-market@dist/dsh-index.json",
        title: "社区市场 · jsDelivr",
        detail: "原始公共节点 · 网络较慢时自动回退",
      },
    ];
    const MARKET_SOURCE_STORAGE_KEY = "coreagent:plugin-market:source:v3";
    const MARKET_CUSTOM_SOURCES_KEY = "coreagent:plugin-market:custom-sources";
    const FREE_MODEL_PACKAGE = "@ebony-vinyl/dsh-our-free-model";
    const FREE_MODEL_VERSION = "2.9.2";
    const FREE_MODEL_RUNTIME_VERSION = "0.2.3-alpha.2";
    const FREE_MODEL_SPEC = `${FREE_MODEL_PACKAGE}@${FREE_MODEL_VERSION}`;
    const FREE_MODEL_REPOSITORY =
      "https://github.com/Ebony-Vinyl/dsh-our-free-model";
    const POPULARITY_CACHE_KEY = "coreagent:npm-popularity:v1";
    const STARS_CACHE_KEY = "coreagent:github-stars:v1";
    const PLUGIN_MARKET_CACHE_KEY = "coreagent:plugin-market:v1";
    // Set by apply(); lets DOM-level helpers reach the harness workspaces
    // service (archiveSession) without threading ctx through every installer.
    let coreagentWorkspaces = null;
    // Set by apply(); lets the model pane persist the user's pick as the
    // default for future sessions (upstream agentDefaultModel.saveSelection,
    // which writes the profile patch). Without this, a stale saved default
    // (e.g. a model whose quota ran out) keeps winning over the user's pick.
    let coreagentDefaultModel = null;
    // The market index republishes every few hours; a day-long local cache
    // keeps reopening the plugin page instant (offline-first first paint)
    // while a background refresh still lands the newest catalogue.
    const PLUGIN_MARKET_CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
    const STARS_CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
    const POPULARITY_CACHE_TTL_MS = 6 * 60 * 60 * 1_000;
    const COMPOSER_SELECTOR =
      '[data-composer-input][role="textbox"][contenteditable="true"]';
    const GLOBAL_CHROME_STYLE_ID = "coreagent-global-chrome";
    const ARMORY_SURFACE_STYLE_ID = "coreagent-armory-surface";

    const CATEGORIES = [
      { id: "all", label: "全部" },
      { id: "document", label: "文档处理" },
      { id: "data", label: "数据洞察" },
      { id: "presentation", label: "演示汇报" },
      { id: "research", label: "深入调研" },
      { id: "engineering", label: "代码工程" },
    ];

    const TASKS = [
      {
        id: "meeting-summary",
        category: "document",
        categoryLabel: "文档处理",
        title: "会议纪要",
        description: "提炼结论、待办、负责人和风险，形成可执行纪要。",
        kind: "document",
        prompt:
          "请把下面的会议记录整理成可执行纪要：按“结论、待办、负责人、截止时间、风险”输出；信息缺失处明确标注，不要猜测。\n\n",
      },
      {
        id: "document-review",
        category: "document",
        categoryLabel: "文档处理",
        title: "文档审阅",
        description: "检查事实、逻辑、合规风险和不清晰表述，并给出修改建议。",
        kind: "document",
        prompt:
          "请审阅我随后提供的文档，优先检查事实错误、前后矛盾、合规风险和不清晰表述，并按“位置、问题、影响、建议”输出。\n\n",
      },
      {
        id: "spreadsheet-insight",
        category: "data",
        categoryLabel: "数据洞察",
        title: "表格洞察",
        description: "识别数据口径、关键变化和异常点，沉淀可执行分析。",
        kind: "data",
        prompt:
          "请分析我随后提供的表格数据：先说明数据口径与缺失项，再提炼关键变化、异常点和可执行建议，并给出适合管理层阅读的摘要。\n\n",
      },
      {
        id: "business-weekly",
        category: "data",
        categoryLabel: "数据洞察",
        title: "经营周报",
        description: "汇总目标进展、关键指标、风险阻塞和下周动作。",
        kind: "data",
        prompt:
          "请根据我提供的本周业务信息，生成一份简洁经营周报，包含目标进展、关键数据、风险与阻塞、下周动作。\n\n",
      },
      {
        id: "briefing-outline",
        category: "presentation",
        categoryLabel: "演示汇报",
        title: "汇报提纲",
        description: "按受众和核心结论组织叙事，明确每一页的论证重点。",
        kind: "presentation",
        prompt:
          "请把我提供的主题整理成汇报提纲：明确受众、核心结论、论证顺序和每页要点，避免使用空洞表述。\n\n",
      },
      {
        id: "deck-first-draft",
        category: "presentation",
        categoryLabel: "演示汇报",
        title: "演示初稿",
        description: "生成逐页结构、标题和要点，并列出需要的数据与素材。",
        kind: "presentation",
        prompt:
          "请基于以下主题制作演示文稿初稿结构：给出叙事主线、逐页标题和页面要点，并标注需要的数据、图表和素材。\n\n",
      },
      {
        id: "market-research",
        category: "research",
        categoryLabel: "深入调研",
        title: "市场调研",
        description: "梳理市场格局、关键玩家、趋势、机会与风险。",
        kind: "research",
        prompt:
          "请围绕我给出的市场问题进行调研，区分事实、推断和不确定性；输出市场格局、关键玩家、趋势、机会、风险与来源。\n\n",
      },
      {
        id: "repository-debug",
        category: "engineering",
        categoryLabel: "代码工程",
        title: "仓库排障",
        description: "复现问题、定位根因，给出最小修复和回归验证。",
        kind: "engineering",
        prompt:
          "请排查我提供的代码仓库问题：先复现并定位根因，再给出最小修复、回归测试和风险说明；不要先做无关重构。\n\n",
      },
      {
        id: "architecture-review",
        category: "engineering",
        categoryLabel: "代码工程",
        title: "架构评审",
        description: "从安全、可靠、维护、成本和扩展性审视系统设计。",
        kind: "engineering",
        prompt:
          "请评审我提供的系统架构，按安全性、可靠性、可维护性、成本和扩展性输出问题清单，并给出优先级与落地建议。\n\n",
      },
      {
        id: "release-readiness",
        category: "engineering",
        categoryLabel: "代码工程",
        title: "发布检查",
        description: "检查构建、测试、配置、安全、迁移、回滚和监控。",
        kind: "engineering",
        prompt:
          "请对我提供的版本做发布前检查，覆盖构建、测试、配置、安全、数据迁移、回滚和监控，输出阻断项与放行结论。\n\n",
      },
    ];

    const QUICK_TASKS = [
      TASKS[0],
      TASKS[2],
      TASKS[4],
      TASKS[7],
    ];

    const STYLES = `
      .ca-page,
      .ca-plugin-tab-embedded,
      .ca-free-models,
      .ca-dock,
      .ca-overlay-root {
        --ca-text: var(--dsw-alias-label-primary, #1d2129);
        --ca-muted: var(--dsw-alias-label-secondary, #69707d);
        --ca-subtle: var(--dsw-alias-label-tertiary, #8b929e);
        --ca-bg: var(--dsw-alias-bg-base, #ffffff);
        --ca-surface: var(--dsw-alias-card-fill, #f7f8fa);
        --ca-surface-hover: var(--dsw-alias-fill-hover, #f1f3f6);
        --ca-line: var(--dsw-alias-border-l3, rgba(23, 29, 38, 0.1));
        --ca-line-strong: var(--dsw-alias-border-l2, rgba(23, 29, 38, 0.16));
        /* Cards and popovers sit on top of gradient page chrome, so they need
           an explicitly opaque fill; a translucent alias made list borders
           and the source menu read as "washed out" over the content below. */
        --ca-card-bg: #ffffff;
        --ca-popover-bg: #ffffff;
        --ca-accent: var(--dsw-alias-state-business-primary, #246bfd);
        --ca-accent-soft: color-mix(in srgb, var(--ca-accent) 10%, transparent);
        --ca-shadow: 0 8px 28px rgba(24, 33, 47, 0.06);
        color: var(--ca-text);
        font-family: inherit;
      }

      .ca-page,
      .ca-page *,
      .ca-plugin-tab-embedded,
      .ca-plugin-tab-embedded *,
      .ca-free-models,
      .ca-free-models *,
      .ca-dock,
      .ca-dock *,
      .ca-overlay-root,
      .ca-overlay-root * {
        box-sizing: border-box;
      }

      body[data-ds-dark-theme] .ca-page,
      body[data-ds-dark-theme] .ca-plugin-tab-embedded,
      body[data-ds-dark-theme] .ca-free-models,
      body[data-ds-dark-theme] .ca-dock,
      body[data-ds-dark-theme] .ca-overlay-root {
        --ca-text: var(--dsw-alias-label-primary, #f2f4f7);
        --ca-muted: var(--dsw-alias-label-secondary, #a7acb6);
        --ca-subtle: var(--dsw-alias-label-tertiary, #7e8490);
        --ca-bg: var(--dsw-alias-bg-base, #17191d);
        --ca-surface: var(--dsw-alias-card-fill, #22252a);
        --ca-surface-hover: var(--dsw-alias-fill-hover, #2a2e34);
        --ca-line: var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.1));
        --ca-line-strong: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.16));
        --ca-card-bg: #1d2026;
        --ca-popover-bg: #202329;
        --ca-accent-soft: color-mix(in srgb, var(--ca-accent) 17%, transparent);
        --ca-shadow: 0 12px 36px rgba(0, 0, 0, 0.2);
      }

      .ca-page {
        position: relative;
        height: 100%;
        min-height: 0;
        overflow: hidden;
        background: var(--ca-bg);
      }

      .ca-page::before {
        position: absolute;
        inset: 0 0 auto;
        height: 1px;
        content: "";
        background: var(--ca-line);
        pointer-events: none;
      }

      .ca-page-scroll {
        height: 100%;
        overflow: auto;
        overscroll-behavior: contain;
        background:
          linear-gradient(
            180deg,
            color-mix(in srgb, var(--ca-surface) 30%, transparent),
            transparent 280px
          );
      }

      .ca-shell {
        width: min(1080px, 100%);
        min-height: 100%;
        margin: 0 auto;
        padding: 38px clamp(24px, 4vw, 54px) 48px;
      }

      .ca-page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 28px;
      }

      .ca-title-block {
        display: grid;
        gap: 8px;
      }

      .ca-kicker {
        display: flex;
        align-items: center;
        gap: 9px;
        color: var(--ca-muted);
        font-size: 11px;
        font-weight: 650;
        line-height: 1;
      }

      .ca-kicker::before {
        width: 18px;
        height: 2px;
        content: "";
        border-radius: 2px;
        background: var(--ca-accent);
      }

      .ca-title {
        margin: 0;
        color: var(--ca-text);
        font-size: clamp(27px, 2.4vw, 34px);
        font-weight: 680;
        line-height: 1.15;
        letter-spacing: 0;
      }

      .ca-subtitle {
        margin: 0;
        color: var(--ca-muted);
        font-size: 13px;
        line-height: 1.65;
      }

      .ca-header-meta {
        display: flex;
        align-items: center;
        gap: 7px;
        min-height: 30px;
        padding: 0 10px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }

      .ca-header-meta strong {
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 700;
      }

      .ca-route-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin-top: 26px;
      }

      .ca-route {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        min-height: 68px;
        padding: 12px 14px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-text);
        background: var(--ca-bg);
        text-align: left;
        cursor: pointer;
        transition:
          border-color 160ms ease,
          background 160ms ease,
          transform 160ms ease;
      }

      .ca-route:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
        transform: translateY(-1px);
      }

      .ca-route:focus-visible,
      .ca-filter:focus-visible,
      .ca-task-card:focus-visible,
      .ca-chip:focus-visible,
      .ca-dock-button:focus-visible,
      .ca-empty button:focus-visible {
        outline: 2px solid var(--ca-accent);
        outline-offset: 2px;
      }

      .ca-route-icon {
        display: grid;
        flex: none;
        width: 38px;
        height: 38px;
        place-items: center;
        border-radius: 8px;
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
      }

      .ca-route-copy {
        display: grid;
        min-width: 0;
        gap: 3px;
      }

      .ca-route-copy strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 650;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-route-copy span {
        overflow: hidden;
        color: var(--ca-muted);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-route-arrow {
        flex: none;
        margin-left: auto;
        color: var(--ca-subtle);
      }

      .ca-workbench {
        margin-top: 30px;
      }

      .ca-toolbar {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .ca-search {
        display: flex;
        align-items: center;
        flex: 1 1 310px;
        min-width: 220px;
        height: 42px;
        gap: 9px;
        padding: 0 12px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-subtle);
        background: var(--ca-bg);
        transition:
          border-color 160ms ease,
          box-shadow 160ms ease;
      }

      .ca-search:focus-within {
        border-color: color-mix(in srgb, var(--ca-accent) 65%, var(--ca-line));
        box-shadow: 0 0 0 3px var(--ca-accent-soft);
      }

      .ca-search input {
        width: 100%;
        min-width: 0;
        padding: 0;
        border: 0;
        outline: 0;
        color: var(--ca-text);
        background: transparent;
        font: inherit;
        font-size: 13px;
      }

      .ca-search input::placeholder {
        color: var(--ca-subtle);
      }

      .ca-search input::-webkit-search-cancel-button {
        display: none;
      }

      .ca-clear {
        display: grid;
        flex: none;
        width: 22px;
        height: 22px;
        padding: 0;
        place-items: center;
        border: 0;
        border-radius: 4px;
        color: var(--ca-muted);
        background: transparent;
        cursor: pointer;
      }

      .ca-clear:hover {
        color: var(--ca-text);
        background: var(--ca-surface-hover);
      }

      .ca-filter {
        display: inline-flex;
        align-items: center;
        height: 42px;
        gap: 7px;
        padding: 0 13px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-muted);
        background: var(--ca-bg);
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
      }

      .ca-filter:hover {
        color: var(--ca-text);
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
      }

      .ca-filter[aria-expanded="true"] {
        color: var(--ca-text);
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
      }

      .ca-filter-icon {
        transform: rotate(90deg);
      }

      .ca-category-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 12px;
        overflow: visible;
      }

      .ca-chip {
        flex: none;
        height: 30px;
        padding: 0 11px;
        border: 1px solid transparent;
        border-radius: 6px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      .ca-chip:hover {
        color: var(--ca-text);
        background: var(--ca-surface);
      }

      .ca-chip[aria-pressed="true"] {
        color: var(--ca-text);
        border-color: var(--ca-line);
        background: var(--ca-surface);
      }

      .ca-chip-count {
        margin-left: 5px;
        color: var(--ca-subtle);
        font-size: 10px;
      }

      .ca-section-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 20px;
        margin: 22px 0 12px;
      }

      .ca-section-head h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 680;
        letter-spacing: 0;
      }

      .ca-section-head span {
        color: var(--ca-subtle);
        font-size: 11px;
        white-space: nowrap;
      }

      .ca-task-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .ca-task-card {
        position: relative;
        display: grid;
        min-width: 0;
        min-height: 132px;
        grid-template-columns: 42px minmax(0, 1fr) 22px;
        grid-template-rows: auto 1fr auto;
        gap: 0 13px;
        padding: 16px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-text);
        background: var(--ca-bg);
        text-align: left;
        cursor: pointer;
        transition:
          border-color 160ms ease,
          background 160ms ease,
          box-shadow 160ms ease,
          transform 160ms ease;
      }

      .ca-task-card::before {
        position: absolute;
        top: 15px;
        bottom: 15px;
        left: -1px;
        width: 2px;
        content: "";
        border-radius: 0 2px 2px 0;
        background: var(--ca-card-accent, var(--ca-accent));
        opacity: 0;
        transform: scaleY(0.55);
        transition:
          opacity 160ms ease,
          transform 160ms ease;
      }

      .ca-task-card:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
        box-shadow: var(--ca-shadow);
        transform: translateY(-1px);
      }

      .ca-task-card:hover::before {
        opacity: 1;
        transform: scaleY(1);
      }

      .ca-task-card[data-tone="document"] {
        --ca-card-accent: #3977e9;
        --ca-card-soft: rgba(57, 119, 233, 0.11);
      }

      .ca-task-card[data-tone="data"] {
        --ca-card-accent: #238a67;
        --ca-card-soft: rgba(35, 138, 103, 0.11);
      }

      .ca-task-card[data-tone="presentation"] {
        --ca-card-accent: #ca6c2a;
        --ca-card-soft: rgba(202, 108, 42, 0.11);
      }

      .ca-task-card[data-tone="research"] {
        --ca-card-accent: #6f62c8;
        --ca-card-soft: rgba(111, 98, 200, 0.12);
      }

      .ca-task-card[data-tone="engineering"] {
        --ca-card-accent: #526b78;
        --ca-card-soft: rgba(82, 107, 120, 0.12);
      }

      body[data-ds-dark-theme] .ca-task-card[data-tone="document"] {
        --ca-card-accent: #77a3ff;
        --ca-card-soft: rgba(119, 163, 255, 0.14);
      }

      body[data-ds-dark-theme] .ca-task-card[data-tone="data"] {
        --ca-card-accent: #55c39d;
        --ca-card-soft: rgba(85, 195, 157, 0.14);
      }

      body[data-ds-dark-theme] .ca-task-card[data-tone="presentation"] {
        --ca-card-accent: #e7a066;
        --ca-card-soft: rgba(231, 160, 102, 0.14);
      }

      body[data-ds-dark-theme] .ca-task-card[data-tone="research"] {
        --ca-card-accent: #a89cf0;
        --ca-card-soft: rgba(168, 156, 240, 0.15);
      }

      body[data-ds-dark-theme] .ca-task-card[data-tone="engineering"] {
        --ca-card-accent: #91aab7;
        --ca-card-soft: rgba(145, 170, 183, 0.15);
      }

      .ca-task-icon {
        display: grid;
        width: 42px;
        height: 42px;
        grid-column: 1;
        grid-row: 1 / span 2;
        place-items: center;
        border-radius: 8px;
        color: var(--ca-card-accent);
        background: var(--ca-card-soft);
      }

      .ca-task-title {
        grid-column: 2;
        grid-row: 1;
        align-self: start;
        margin-top: 1px;
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 680;
        line-height: 1.4;
      }

      .ca-task-copy {
        display: -webkit-box;
        overflow: hidden;
        grid-column: 2;
        grid-row: 2;
        margin-top: 5px;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.55;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .ca-task-arrow {
        grid-column: 3;
        grid-row: 1;
        align-self: start;
        margin-top: 2px;
        color: var(--ca-subtle);
        transition:
          color 160ms ease,
          transform 160ms ease;
      }

      .ca-task-card:hover .ca-task-arrow {
        color: var(--ca-card-accent);
        transform: translateX(2px);
      }

      .ca-task-footer {
        display: flex;
        grid-column: 2 / 4;
        grid-row: 3;
        align-items: center;
        gap: 7px;
        margin-top: 14px;
        color: var(--ca-subtle);
        font-size: 10px;
        font-weight: 600;
      }

      .ca-task-footer::before {
        width: 4px;
        height: 4px;
        content: "";
        border-radius: 50%;
        background: var(--ca-card-accent);
      }

      .ca-empty {
        display: grid;
        min-height: 260px;
        place-items: center;
        padding: 36px;
        border: 1px dashed var(--ca-line-strong);
        border-radius: 8px;
        text-align: center;
      }

      .ca-empty-inner {
        display: grid;
        max-width: 320px;
        justify-items: center;
        gap: 9px;
      }

      .ca-empty-icon {
        display: grid;
        width: 42px;
        height: 42px;
        margin-bottom: 3px;
        place-items: center;
        border-radius: 8px;
        color: var(--ca-muted);
        background: var(--ca-surface);
      }

      .ca-empty strong {
        color: var(--ca-text);
        font-size: 14px;
      }

      .ca-empty p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.6;
      }

      .ca-empty button {
        height: 32px;
        margin-top: 4px;
        padding: 0 12px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      .ca-empty button:hover {
        background: var(--ca-surface);
      }

      .ca-dock {
        display: flex;
        width: min(820px, 100%);
        min-width: 0;
        align-items: center;
        gap: 8px;
        margin: 0 auto 9px;
        padding: 0 2px;
        color: var(--ca-text);
      }

      .ca-dock-label {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 6px;
        color: var(--ca-muted);
        font-size: 11px;
        font-weight: 650;
      }

      .ca-dock-items {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        scrollbar-width: none;
      }

      .ca-dock-items::-webkit-scrollbar {
        display: none;
      }

      .ca-dock-button {
        display: inline-flex;
        flex: none;
        height: 30px;
        align-items: center;
        gap: 6px;
        padding: 0 9px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: color-mix(in srgb, var(--ca-bg) 88%, transparent);
        font: inherit;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
        transition:
          border-color 150ms ease,
          color 150ms ease,
          background 150ms ease;
      }

      .ca-dock-button:hover {
        color: var(--ca-text);
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
      }

      .ca-dock-button[data-role="open"] {
        margin-left: auto;
        color: var(--ca-text);
      }

      .ca-dock-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: var(--ca-accent);
      }

      @media (max-width: 860px) {
        .ca-route-grid,
        .ca-task-grid {
          grid-template-columns: 1fr;
        }

        .ca-route {
          min-height: 58px;
        }

        .ca-page-header {
          gap: 16px;
        }
      }

      @media (max-width: 620px) {
        .ca-shell {
          padding: 24px 18px 34px;
        }

        .ca-header-meta {
          display: none;
        }

        .ca-toolbar {
          align-items: stretch;
        }

        .ca-filter {
          width: 42px;
          justify-content: center;
          padding: 0;
        }

        .ca-filter span {
          display: none;
        }

        .ca-dock-label {
          display: none;
        }
      }
    `;

    const COLLECTION_STYLES = `
      /* The DSH sidebar's panel-unpin control targets upstream panels. CoreAgent
         owns its navigation, so this stray action is hidden rather than shown
         beside the product's own permanent panels. */
      button[aria-label="从左侧栏取消固定"],
      button[title="从左侧栏取消固定"],
      .hHd-Xa_panelUnpin {
        display: none !important;
      }

      .ca-extension-page {
        --ca-ok: #22775c;
        --ca-ok-soft: rgba(34, 119, 92, 0.11);
        --ca-warn: #9a641f;
        --ca-warn-soft: rgba(154, 100, 31, 0.12);
        --ca-danger: #b23e3e;
        --ca-danger-soft: rgba(178, 62, 62, 0.11);
      }

      body[data-ds-dark-theme] .ca-extension-page {
        --ca-ok: #67c5a0;
        --ca-ok-soft: rgba(103, 197, 160, 0.14);
        --ca-warn: #e0ad68;
        --ca-warn-soft: rgba(224, 173, 104, 0.14);
        --ca-danger: #ed8989;
        --ca-danger-soft: rgba(237, 137, 137, 0.14);
      }

      .ca-extension-header {
        align-items: center;
      }

      .ca-settings-search {
        display: flex;
        max-width: 760px;
        flex-direction: column;
        gap: 18px;
      }

      .ca-settings-search-head {
        display: flex;
        align-items: flex-start;
        gap: 16px;
        justify-content: space-between;
      }

      .ca-settings-search-head h2 {
        margin: 0 0 6px;
        color: var(--ca-text);
        font-size: 18px;
        font-weight: 650;
        letter-spacing: 0;
      }

      .ca-settings-search-head p {
        max-width: 560px;
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.65;
      }

      .ca-settings-search-badges {
        display: flex;
        flex: none;
        gap: 6px;
      }

      .ca-settings-search-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .ca-settings-engine {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 7px;
        padding: 13px 14px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-text);
        background: var(--ca-surface);
        text-align: left;
        cursor: pointer;
      }

      .ca-settings-engine[data-active="true"] {
        border-color: var(--ca-accent);
        box-shadow: 0 0 0 1px var(--ca-accent);
      }

      .ca-settings-engine-head {
        display: flex;
        align-items: center;
        gap: 8px;
        justify-content: space-between;
      }

      .ca-settings-engine-head strong {
        font-size: 13px;
        font-weight: 650;
      }

      .ca-settings-engine-note {
        color: var(--ca-muted);
        font-size: 11px;
        line-height: 1.55;
      }

      .ca-settings-search-actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .ca-settings-search-hint {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 11px 13px;
        border-radius: 8px;
        color: var(--ca-muted);
        background: var(--ca-soft);
        font-size: 11px;
        line-height: 1.6;
      }

      @media (max-width: 720px) {
        .ca-settings-search-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }

      .ca-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .ca-source-pill,
      .ca-status-pill {
        display: inline-flex;
        min-height: 26px;
        align-items: center;
        gap: 6px;
        padding: 0 9px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 10px;
        font-weight: 650;
        line-height: 1.25;
        white-space: nowrap;
      }

      .ca-source-pill::before {
        width: 5px;
        height: 5px;
        content: "";
        border-radius: 50%;
        background: var(--ca-ok);
      }

      .ca-status-pill[data-installed="true"] {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 32%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-security-line {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 14px;
        padding: 0;
        border: 0;
        color: var(--ca-muted);
        background: transparent;
        font-size: 10px;
        line-height: 1.5;
      }

      .ca-security-line svg {
        flex: none;
        color: var(--ca-ok);
      }

      .ca-collection-toolbar {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 22px;
      }

      .ca-segmented {
        display: inline-flex;
        flex: none;
        height: 36px;
        align-items: center;
        gap: 2px;
        padding: 3px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        background: var(--ca-surface);
      }

      .ca-segmented button {
        height: 28px;
        padding: 0 10px;
        border: 0;
        border-radius: 5px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }

      .ca-segmented button[aria-pressed="true"] {
        color: var(--ca-text);
        background: var(--ca-bg);
        box-shadow: 0 1px 3px rgba(20, 27, 38, 0.08);
      }

      .ca-collection-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .ca-market-head {
        display: flex;
        align-items: flex-start;
        gap: 16px;
        justify-content: space-between;
      }

      .ca-market-head-copy {
        display: grid;
        min-width: 0;
        gap: 3px;
      }

      .ca-market-head-tools {
        display: flex;
        flex: none;
        align-items: center;
        gap: 8px;
        padding-top: 4px;
      }

      .ca-source-menu {
        position: relative;
      }

      .ca-source-trigger {
        display: inline-flex;
        height: 34px;
        align-items: center;
        gap: 7px;
        padding: 0 11px;
        border: 1px solid var(--ca-line, rgba(23, 29, 38, 0.14));
        border-radius: 7px;
        color: var(--ca-text, #1d2129);
        background: var(--ca-bg, #ffffff);
        font: inherit;
        font-size: 11px;
        font-weight: 620;
        cursor: pointer;
      }

      .ca-source-trigger:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
      }

      .ca-source-trigger svg:last-child {
        color: var(--ca-subtle);
        transform: rotate(90deg);
      }

      .ca-source-popover {
        position: absolute;
        z-index: 600;
        top: calc(100% + 6px);
        right: 0;
        display: grid;
        width: min(360px, calc(100vw - 32px));
        gap: 2px;
        padding: 9px;
        border: 1px solid rgba(23, 29, 38, 0.18);
        border-radius: 11px;
        /* Fully opaque and isolated: the marketplace list scrolls underneath
           this menu and a translucent fill let its rows bleed through. */
        background: #ffffff;
        isolation: isolate;
        box-shadow:
          0 0 0 1px rgba(0, 0, 0, 0.04),
          0 18px 48px rgba(12, 18, 28, 0.26);
      }

      .ca-source-option {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        align-items: center;
        gap: 8px;
        padding: 8px 9px;
        border: 0;
        border-radius: 6px;
        color: var(--ca-text, #1d2129);
        background: transparent;
        text-align: left;
        cursor: pointer;
      }

      .ca-source-option:hover,
      .ca-source-option[data-active="true"] {
        background: #f3f5f8;
      }

      .ca-source-option > span:first-child {
        display: grid;
        min-width: 0;
        gap: 2px;
      }

      .ca-source-option strong {
        overflow: hidden;
        color: inherit;
        font-size: 12px;
        font-weight: 620;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-source-option small,
      .ca-source-option > span:nth-child(2) {
        overflow: hidden;
        color: var(--ca-muted, #69707d);
        font-size: 9.5px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-source-remove {
        display: inline-grid;
        width: 20px;
        height: 20px;
        place-items: center;
        border-radius: 4px;
        color: var(--ca-subtle);
      }

      .ca-source-remove:hover {
        color: var(--ca-danger);
        background: var(--ca-danger-soft);
      }

      .ca-source-manage {
        display: flex;
        height: 32px;
        align-items: center;
        gap: 7px;
        margin-top: 4px;
        padding: 0 10px;
        border: 0;
        border-top: 1px solid var(--ca-line);
        border-radius: 0 0 6px 6px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 11px;
        font-weight: 600;
        text-align: left;
        cursor: pointer;
      }

      .ca-source-manage:hover {
        color: var(--ca-text);
        background: var(--ca-surface);
      }

      .ca-source-add {
        display: grid;
        gap: 6px;
        padding: 8px;
        border-top: 1px solid var(--ca-line);
      }

      .ca-source-add input {
        height: 30px;
        padding: 0 9px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-surface);
        font: inherit;
        font-size: 11px;
      }

      .ca-source-add-actions {
        display: flex;
        justify-content: flex-end;
        gap: 6px;
      }

      .ca-source-error {
        padding: 6px 8px;
        color: var(--ca-danger);
        font-size: 10px;
        line-height: 1.5;
      }

      .ca-tabs {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        margin-top: 18px;
        padding: 3px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        background: var(--ca-surface);
      }

      .ca-tabs button {
        height: 30px;
        padding: 0 16px;
        border: 0;
        border-radius: 6px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 12px;
        font-weight: 620;
        cursor: pointer;
      }

      .ca-tabs button[aria-selected="true"] {
        color: var(--ca-text);
        background: var(--ca-bg);
        box-shadow: 0 1px 3px rgba(20, 27, 38, 0.1);
      }

      /* Discover and templates are contributed to the native DSH Plugins
         page. They sit inside its tab panel, so they must not draw a second
         page header or own the full-height scroll region. */
      .ca-plugin-tab-embedded {
        position: static;
        height: auto;
        min-height: 0;
        overflow: visible;
        background: transparent;
      }

      .ca-plugin-tab-embedded::before {
        display: none;
      }

      /* The native Plugins page already owns the viewport scroll. A nested
         full-height scrollport here created the "detail needs to be dragged
         sideways" feeling because the inner scroller clipped its own width. */
      .ca-plugin-tab-embedded .ca-page-scroll {
        height: auto;
        overflow: visible;
        background: transparent;
      }

      .ca-plugin-tab-embedded .ca-plugin-tab-body {
        display: flex;
        width: 100%;
        min-height: 0;
        flex-direction: column;
        gap: 18px;
        padding: 0;
      }

      .ca-embedded-market-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 18px;
      }

      .ca-embedded-market-copy {
        display: grid;
        min-width: 0;
        gap: 4px;
      }

      .ca-embedded-market-copy h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 18px;
        font-weight: 650;
        letter-spacing: 0;
        line-height: 26px;
      }

      .ca-embedded-market-copy p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12.5px;
        line-height: 20px;
      }

      .ca-plugin-tab-embedded .ca-collection-toolbar {
        margin: 0;
      }

      .ca-plugin-tab-embedded .ca-template-market {
        margin-top: 0;
      }

      @media (max-width: 760px) {
        .ca-embedded-market-head {
          flex-direction: column;
        }
      }

      .ca-template-market {
        display: grid;
        gap: 18px;
        margin-top: 20px;
      }

      .ca-template-spotlight {
        display: grid;
        gap: 11px;
        margin-top: 18px;
      }

      .ca-template-spotlight-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .ca-template-spotlight-head h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 680;
        letter-spacing: 0;
      }

      .ca-template-spotlight-head button {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 7px;
        border: 0;
        border-radius: 5px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 10.5px;
        font-weight: 600;
        cursor: pointer;
      }

      .ca-template-spotlight-head button:hover {
        color: var(--ca-text);
        background: var(--ca-surface);
      }

      .ca-template-spotlight-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(205px, 1fr));
        gap: 9px;
      }

      .ca-template-market-head {
        display: flex;
        align-items: end;
        justify-content: space-between;
        gap: 16px;
      }

      .ca-template-market-head h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 15px;
        font-weight: 680;
        letter-spacing: 0;
      }

      .ca-template-market-head p {
        margin: 5px 0 0;
        color: var(--ca-muted);
        font-size: 11.5px;
      }

      .ca-template-count {
        flex: none;
        padding: 3px 8px;
        border: 1px solid var(--ca-line);
        border-radius: 999px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 10px;
      }

      .ca-template-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 10px;
      }

      .ca-template-card {
        position: relative;
        display: grid;
        min-width: 0;
        grid-template-columns: 38px minmax(0, 1fr) auto;
        grid-template-rows: auto 1fr auto;
        gap: 10px 11px;
        padding: 14px;
        overflow: hidden;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-text);
        background:
          linear-gradient(
            150deg,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 6%, transparent),
            transparent 55%
          ),
          var(--ca-bg);
        text-align: left;
        cursor: pointer;
        transition: border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease;
      }

      .ca-template-card:hover {
        border-color: color-mix(in srgb, var(--ca-accent) 26%, var(--ca-line));
        box-shadow: 0 10px 26px rgba(24, 33, 47, 0.08);
        transform: translateY(-1px);
      }

      .ca-template-card[data-tone="document"] {
        --ca-card-accent: #3977e9;
      }

      .ca-template-card[data-tone="data"] {
        --ca-card-accent: #238a67;
      }

      .ca-template-card[data-tone="presentation"] {
        --ca-card-accent: #ca6c2a;
      }

      .ca-template-card[data-tone="research"] {
        --ca-card-accent: #6f62c8;
      }

      .ca-template-card[data-tone="engineering"] {
        --ca-card-accent: #526b78;
      }

      .ca-template-icon {
        display: grid;
        width: 38px;
        height: 38px;
        place-items: center;
        border: 1px solid color-mix(in srgb, var(--ca-card-accent) 18%, var(--ca-line));
        border-radius: 8px;
        color: var(--ca-card-accent);
        background: color-mix(in srgb, var(--ca-card-accent) 10%, var(--ca-bg));
      }

      .ca-template-copy {
        display: grid;
        min-width: 0;
        gap: 4px;
      }

      .ca-template-copy strong {
        overflow: hidden;
        font-size: 12.5px;
        font-weight: 660;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-template-copy > span {
        display: -webkit-box;
        overflow: hidden;
        color: var(--ca-muted);
        font-size: 10.5px;
        line-height: 1.55;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .ca-template-tag {
        grid-column: 2;
        width: fit-content;
        height: 20px;
        padding: 0 7px;
        border: 1px solid var(--ca-line);
        border-radius: 5px;
        color: var(--ca-subtle);
        background: var(--ca-surface);
        font-size: 9px;
        line-height: 18px;
      }

      .ca-template-arrow {
        display: grid;
        width: 24px;
        height: 24px;
        grid-column: 3;
        grid-row: 3;
        place-items: center;
        border-radius: 6px;
        color: var(--ca-subtle);
        background: var(--ca-surface);
      }

      .ca-template-card:hover .ca-template-arrow {
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
      }

      .ca-installed-list {
        display: grid;
        gap: 10px;
        margin-top: 16px;
      }

      .ca-installed-group {
        display: grid;
        gap: 8px;
        margin-top: 20px;
      }

      .ca-installed-group-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .ca-installed-group-head h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 680;
        letter-spacing: 0;
      }

      .ca-installed-group-head span {
        color: var(--ca-subtle);
        font-size: 9.5px;
      }

      .ca-installed-market-card {
        display: grid;
        gap: 9px;
        padding: 13px 14px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        background: var(--ca-surface);
      }

      .ca-installed-market-card strong {
        color: var(--ca-text);
        font-size: 12px;
        font-weight: 650;
      }

      .ca-installed-market-card p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 10.5px;
        line-height: 1.6;
      }

      .ca-installed-market-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .ca-installed-row {
        display: grid;
        grid-template-columns: 42px minmax(0, 1fr) auto;
        align-items: center;
        gap: 13px;
        padding: 14px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        background:
          linear-gradient(
            135deg,
            color-mix(in srgb, var(--ca-accent) 4%, transparent),
            transparent 48%
          ),
          var(--ca-bg);
      }

      .ca-installed-row[data-disabled="true"] {
        opacity: 0.68;
      }

      .ca-installed-icon {
        display: grid;
        width: 42px;
        height: 42px;
        place-items: center;
        overflow: hidden;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
      }

      .ca-installed-icon img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .ca-installed-copy {
        display: grid;
        min-width: 0;
        gap: 4px;
      }

      .ca-installed-copy strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 650;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-installed-copy span {
        overflow: hidden;
        color: var(--ca-muted);
        font-size: 10.5px;
        line-height: 1.5;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-installed-copy code {
        color: var(--ca-subtle);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 9.5px;
      }

      .ca-installed-state {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 9.5px;
        font-weight: 620;
        white-space: nowrap;
      }

      .ca-installed-state::before {
        width: 5px;
        height: 5px;
        content: "";
        border-radius: 50%;
        background: currentColor;
      }

      .ca-installed-state[data-tone="ok"] {
        color: var(--ca-ok);
        background: var(--ca-ok-soft);
      }

      .ca-installed-state[data-tone="error"] {
        color: var(--ca-danger);
        background: var(--ca-danger-soft);
      }

      .ca-installed-state[data-tone="muted"] {
        color: var(--ca-muted);
        background: var(--ca-soft);
      }

      .ca-installed-actions {
        display: flex;
        flex: none;
        grid-column: 2 / 4;
        justify-content: flex-end;
        gap: 6px;
      }

      .ca-ghost-button {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 10.5px;
        font-weight: 600;
        cursor: pointer;
      }

      .ca-ghost-button:hover:not(:disabled) {
        color: var(--ca-text);
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
      }

      .ca-ghost-button:disabled {
        opacity: 0.5;
        cursor: default;
      }

      .ca-ghost-button[data-tone="danger"]:hover:not(:disabled) {
        color: var(--ca-danger);
        border-color: color-mix(in srgb, var(--ca-danger) 40%, var(--ca-line));
        background: var(--ca-danger-soft);
      }

      .ca-ghost-button[data-tone="primary"] {
        color: #fff;
        border-color: var(--ca-accent);
        background: var(--ca-accent);
      }

      .ca-inline-banner {
        padding: 8px 12px;
        border-radius: 7px;
        font-size: 10.5px;
        line-height: 1.55;
      }

      .ca-inline-banner[data-tone="error"] {
        color: var(--ca-danger);
        background: var(--ca-danger-soft);
      }

      @media (max-width: 860px) {
        .ca-template-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .ca-installed-row {
          grid-template-columns: 38px minmax(0, 1fr);
        }

        .ca-installed-actions,
        .ca-installed-state {
          grid-column: 2;
        }
      }

      .ca-directory-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .ca-directory-toolbar {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 22px 0 16px;
      }

      .ca-directory-toolbar .ca-search {
        flex: 1;
        min-width: 220px;
      }

      .ca-directory-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 14px;
      }

      .ca-directory-card {
        position: relative;
        display: flex;
        min-width: 0;
        min-height: 214px;
        flex-direction: column;
        overflow: hidden;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        background:
          linear-gradient(145deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.3)),
          var(--ca-bg);
        box-shadow: 0 10px 34px rgba(28, 36, 52, 0.06);
        transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
      }

      .ca-directory-card::before {
        position: absolute;
        z-index: 1;
        top: 0;
        right: 0;
        left: 0;
        height: 2px;
        background: linear-gradient(
          90deg,
          transparent,
          color-mix(in srgb, var(--ca-accent, #2a67d5) 54%, transparent) 38%,
          color-mix(in srgb, var(--ca-accent, #2a67d5) 18%, transparent) 70%,
          transparent
        );
        opacity: 0.7;
        content: "";
        pointer-events: none;
      }

      .ca-directory-card:hover {
        border-color: color-mix(in srgb, var(--ca-accent, #2a67d5) 26%, var(--ca-line));
        box-shadow: 0 18px 42px rgba(28, 36, 52, 0.11);
        transform: translateY(-2px);
      }

      .ca-directory-card-main {
        display: flex;
        min-width: 0;
        flex: 1;
        align-items: flex-start;
        gap: 13px;
        padding: 16px 16px 10px;
        border: 0;
        color: inherit;
        background: transparent;
        text-align: left;
        cursor: pointer;
      }

      .ca-directory-logo {
        display: inline-grid;
        flex: none;
        place-items: center;
        overflow: hidden;
        border-radius: 11px;
        color: #2d63be;
        background:
          linear-gradient(145deg, #f3f7ff, #e5eeff);
        box-shadow:
          inset 0 0 0 1px rgba(37, 78, 156, 0.08),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
      }

      .ca-directory-logo[data-tone="green"] {
        color: #167a53;
        background: #e5f7ee;
      }

      .ca-directory-logo[data-tone="amber"] {
        color: #a46612;
        background: #fff4dd;
      }

      .ca-directory-logo[data-tone="slate"] {
        color: #4b5b70;
        background: #eef2f7;
      }

      .ca-directory-logo[data-tone="rose"] {
        color: #a34167;
        background: #fff0f5;
      }

      .ca-directory-logo img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .ca-directory-logo-image {
        background:
          linear-gradient(145deg, rgba(255, 255, 255, 0.88), transparent 52%),
          #f5f8fc;
        box-shadow:
          inset 0 0 0 1px rgba(22, 36, 56, 0.08),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
      }

      body[data-ds-dark-theme] .ca-directory-logo-image {
        background:
          linear-gradient(145deg, rgba(255, 255, 255, 0.12), transparent 52%),
          #18202b;
        box-shadow:
          inset 0 0 0 1px rgba(255, 255, 255, 0.08),
          inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }

      .ca-directory-logo[data-contain="true"] img {
        object-fit: contain;
      }

      .ca-directory-filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin: -4px 0 16px;
      }

      .ca-directory-filter {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--ca-line);
        border-radius: 999px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font: inherit;
        font-size: 11px;
        cursor: pointer;
      }

      .ca-directory-filter[aria-pressed="true"] {
        color: var(--ca-text);
        border-color: color-mix(in srgb, var(--ca-accent, #2a67d5) 30%, var(--ca-line));
        background: color-mix(in srgb, var(--ca-accent, #2a67d5) 10%, var(--ca-bg));
      }

      .ca-directory-card-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 7px;
      }

      .ca-directory-card-tags span {
        padding: 1px 6px;
        border-radius: 999px;
        color: var(--ca-subtle, var(--ca-muted));
        background: color-mix(in srgb, var(--ca-muted) 9%, transparent);
        font-size: 9px;
        line-height: 16px;
      }

      .ca-directory-more {
        display: flex;
        justify-content: center;
        padding: 20px 0 4px;
      }

      .ca-directory-card-copy {
        display: flex;
        min-width: 0;
        flex: 1;
        flex-direction: column;
        gap: 4px;
      }

      .ca-directory-card-title {
        display: flex;
        min-width: 0;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .ca-directory-card-title strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 650;
        line-height: 1.4;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-directory-card-sub {
        overflow: hidden;
        color: var(--ca-muted);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-directory-card-copy p {
        display: -webkit-box;
        overflow: hidden;
        margin: 5px 0 0;
        color: var(--ca-muted);
        font-size: 11px;
        line-height: 1.6;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
      }

      .ca-directory-installed {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 4px;
        padding: 2px 6px;
        border-radius: 999px;
        color: #15744b;
        background: #e7f8ee;
        font-size: 10px;
        font-weight: 600;
      }

      .ca-directory-installed[data-state="failed"] {
        color: var(--ca-danger);
        background: var(--ca-danger-soft);
      }

      .ca-directory-installed[data-state="connecting"] {
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
      }

      body[data-ds-dark-theme] .ca-directory-installed {
        color: var(--ca-ok);
        background: var(--ca-ok-soft);
      }

      .ca-directory-card-foot {
        display: flex;
        min-height: 42px;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 12px 8px 16px;
        border-top: 1px solid color-mix(in srgb, var(--ca-line) 65%, transparent);
      }

      .ca-directory-card-meta {
        overflow: hidden;
        color: var(--ca-subtle, var(--ca-muted));
        font-size: 10px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-directory-card-actions {
        display: flex;
        flex: none;
        align-items: center;
        gap: 6px;
      }

      .ca-directory-card-actions .ca-directory-working {
        display: inline-flex;
        height: 27px;
        align-items: center;
        gap: 5px;
        padding: 0 9px;
        border: 1px solid color-mix(in srgb, var(--ca-accent) 22%, var(--ca-line));
        border-radius: 6px;
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
        font: inherit;
        font-size: 10px;
        font-weight: 600;
        cursor: progress;
      }

      .ca-directory-card-actions .ca-directory-working svg {
        animation: ca-directory-spin 1s linear infinite;
      }

      @keyframes ca-directory-spin {
        to {
          transform: rotate(360deg);
        }
      }

      .ca-directory-add,
      .ca-directory-mini {
        display: inline-grid;
        height: 27px;
        place-items: center;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-bg);
        cursor: pointer;
      }

      .ca-directory-add {
        width: 27px;
        padding: 0;
      }

      .ca-directory-add[data-state="installed"] {
        color: #167a53;
        border-color: #bfe6d1;
        background: #ecfaf3;
      }

      .ca-directory-mini {
        padding: 0 10px;
        color: #fff;
        border-color: #1f62d3;
        background: #1f62d3;
        font: inherit;
        font-size: 10px;
        font-weight: 600;
      }

      .ca-directory-feedback {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 14px;
        padding: 10px 12px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-muted);
        background: color-mix(in srgb, var(--ca-bg) 82%, transparent);
        font-size: 11px;
      }

      .ca-directory-feedback[data-busy="true"] {
        border-color: color-mix(in srgb, var(--ca-accent) 30%, var(--ca-line));
        color: var(--ca-text);
        background: color-mix(in srgb, var(--ca-accent) 6%, var(--ca-bg));
      }

      .ca-directory-feedback-spinner {
        width: 12px;
        height: 12px;
        flex: none;
        border: 1.5px solid color-mix(in srgb, var(--ca-accent) 26%, transparent);
        border-top-color: var(--ca-accent);
        border-radius: 50%;
        animation: ca-spin 760ms linear infinite;
      }

      @keyframes ca-spin {
        to {
          transform: rotate(360deg);
        }
      }

      .ca-directory-empty {
        display: flex;
        min-height: 260px;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 8px;
        padding: 32px;
        border: 1px dashed var(--ca-line);
        border-radius: 8px;
        color: var(--ca-muted);
        text-align: center;
      }

      .ca-directory-empty strong {
        color: var(--ca-text);
        font-size: 14px;
      }

      .ca-directory-skeleton-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }

      .ca-directory-skeleton {
        height: 214px;
        border-radius: 8px;
        background:
          linear-gradient(100deg, transparent 20%, rgba(255,255,255,.55) 40%, transparent 60%)
            0 0 / 200% 100%,
          var(--ca-surface);
        animation: ca-directory-shimmer 1.6s ease-in-out infinite;
      }

      @keyframes ca-directory-shimmer {
        to { background-position: -200% 0; }
      }

      .ca-directory-detail {
        padding: 24px;
        border: 1px solid var(--ca-line);
        border-radius: 10px;
        background: var(--ca-bg);
      }

      .ca-directory-detail-head {
        display: flex;
        align-items: flex-start;
        gap: 18px;
      }

      .ca-directory-detail-title {
        min-width: 0;
        flex: 1;
      }

      .ca-directory-detail-title h1 {
        margin: 5px 0 3px;
        color: var(--ca-text);
        font-size: 24px;
        line-height: 1.25;
      }

      .ca-directory-detail-title p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
      }

      .ca-directory-actions {
        display: flex;
        flex: none;
        align-items: center;
        gap: 8px;
      }

      .ca-directory-facts {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
        margin-top: 22px;
      }

      .ca-directory-fact {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 4px;
        padding: 11px 13px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        background: var(--ca-surface);
      }

      .ca-directory-fact span {
        color: var(--ca-muted);
        font-size: 10px;
      }

      .ca-directory-fact strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 12px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-directory-section {
        margin-top: 22px;
      }

      .ca-directory-section h2 {
        margin: 0 0 8px;
        color: var(--ca-text);
        font-size: 13px;
      }

      .ca-directory-section > p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.7;
      }

      .ca-directory-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }

      .ca-directory-tags span {
        padding: 3px 7px;
        border: 1px solid var(--ca-line);
        border-radius: 999px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 10px;
      }

      .ca-directory-examples {
        display: grid;
        gap: 6px;
      }

      .ca-directory-example {
        padding: 10px 12px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-text);
        background: var(--ca-surface);
        text-align: left;
        font: inherit;
        font-size: 11px;
        line-height: 1.55;
        cursor: pointer;
      }

      .ca-directory-example:hover {
        border-color: #a9c7f4;
        background: #f3f8ff;
      }

      .ca-directory-note {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-top: 22px;
        padding: 10px 12px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 10px;
        line-height: 1.6;
      }

      @media (max-width: 1180px) {
        .ca-directory-grid,
        .ca-directory-skeleton-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 760px) {
        .ca-directory-grid,
        .ca-directory-skeleton-grid {
          grid-template-columns: 1fr;
        }
        .ca-directory-toolbar,
        .ca-directory-detail-head {
          align-items: stretch;
          flex-direction: column;
        }
        .ca-directory-facts {
          grid-template-columns: 1fr;
        }
      }

      .ca-collection-card {
        position: relative;
        display: grid;
        min-width: 0;
        min-height: 184px;
        grid-template-columns: 48px minmax(0, 1fr);
        grid-template-rows: auto auto 1fr auto auto;
        gap: 0 13px;
        padding: 18px;
        border: 1px solid var(--ca-line-strong, rgba(23, 29, 38, 0.2));
        border-radius: 8px;
        color: var(--ca-text, #1d2129);
        background: var(--ca-card-bg, #ffffff);
        box-shadow:
          0 0 0 1px rgba(16, 24, 40, 0.025),
          0 2px 8px rgba(16, 24, 40, 0.07);
        text-align: left;
        transition:
          border-color 160ms ease,
          background 160ms ease,
          box-shadow 160ms ease,
          transform 160ms ease;
      }

      [data-tone="blue"] .ca-collection-icon,
      .ca-collection-card[data-tone="blue"],
      .ca-skill-market-card[data-tone="blue"] {
        --ca-card-accent: #3977e9;
        --ca-card-soft: rgba(57, 119, 233, 0.11);
      }

      [data-tone="green"] .ca-collection-icon,
      .ca-collection-card[data-tone="green"],
      .ca-skill-market-card[data-tone="green"] {
        --ca-card-accent: #238a67;
        --ca-card-soft: rgba(35, 138, 103, 0.11);
      }

      [data-tone="amber"] .ca-collection-icon,
      .ca-collection-card[data-tone="amber"],
      .ca-skill-market-card[data-tone="amber"] {
        --ca-card-accent: #c36a27;
        --ca-card-soft: rgba(195, 106, 39, 0.12);
      }

      [data-tone="violet"] .ca-collection-icon,
      .ca-collection-card[data-tone="violet"],
      .ca-skill-market-card[data-tone="violet"] {
        --ca-card-accent: #6f62c8;
        --ca-card-soft: rgba(111, 98, 200, 0.12);
      }

      [data-tone="slate"] .ca-collection-icon,
      .ca-collection-card[data-tone="slate"],
      .ca-skill-market-card[data-tone="slate"] {
        --ca-card-accent: #526b78;
        --ca-card-soft: rgba(82, 107, 120, 0.12);
      }

      [data-tone="cyan"] .ca-collection-icon,
      .ca-collection-card[data-tone="cyan"],
      .ca-skill-market-card[data-tone="cyan"] {
        --ca-card-accent: #187b8d;
        --ca-card-soft: rgba(24, 123, 141, 0.12);
      }

      [data-tone="rose"] .ca-collection-icon,
      .ca-collection-card[data-tone="rose"],
      .ca-skill-market-card[data-tone="rose"] {
        --ca-card-accent: #b84d6a;
        --ca-card-soft: rgba(184, 77, 106, 0.12);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="blue"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="blue"] {
        --ca-card-accent: #77a3ff;
        --ca-card-soft: rgba(119, 163, 255, 0.14);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="green"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="green"] {
        --ca-card-accent: #55c39d;
        --ca-card-soft: rgba(85, 195, 157, 0.14);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="amber"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="amber"] {
        --ca-card-accent: #e7a066;
        --ca-card-soft: rgba(231, 160, 102, 0.14);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="violet"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="violet"] {
        --ca-card-accent: #a89cf0;
        --ca-card-soft: rgba(168, 156, 240, 0.15);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="slate"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="slate"] {
        --ca-card-accent: #91aab7;
        --ca-card-soft: rgba(145, 170, 183, 0.15);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="cyan"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="cyan"] {
        --ca-card-accent: #6bc7d7;
        --ca-card-soft: rgba(107, 199, 215, 0.15);
      }

      body[data-ds-dark-theme] .ca-collection-card[data-tone="rose"],
      body[data-ds-dark-theme] .ca-skill-market-card[data-tone="rose"] {
        --ca-card-accent: #ea91a8;
        --ca-card-soft: rgba(234, 145, 168, 0.15);
      }

      .ca-collection-card:hover {
        border-color: color-mix(
          in srgb,
          var(--ca-accent, #246bfd) 52%,
          var(--ca-line-strong, rgba(23, 29, 38, 0.2))
        );
        background: var(--ca-card-bg, #ffffff);
        box-shadow: 0 12px 30px rgba(24, 33, 47, 0.13);
      }

      .ca-collection-card[data-built-in="true"] {
        border-color: color-mix(in srgb, var(--ca-accent) 24%, var(--ca-line));
        background:
          linear-gradient(
            180deg,
            color-mix(in srgb, var(--ca-accent) 4%, var(--ca-bg)),
            var(--ca-bg)
          );
      }

      body[data-ds-dark-theme] .ca-collection-card[data-built-in="true"] {
        border-color: color-mix(in srgb, var(--ca-accent) 30%, var(--ca-line));
      }

      .ca-collection-card:focus-visible,
      .ca-segmented button:focus-visible,
      .ca-back-button:focus-visible,
      .ca-load-more:focus-visible,
      .ca-action-button:focus-visible,
      .ca-version-chip:focus-visible,
      .ca-dialog-button:focus-visible,
      .ca-icon-button:focus-visible {
        outline: 2px solid var(--ca-accent);
        outline-offset: 2px;
      }

      .ca-collection-icon {
        display: grid;
        width: 48px;
        height: 48px;
        grid-column: 1;
        grid-row: 1 / span 2;
        place-items: center;
        border: 1px solid color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 15%, var(--ca-line));
        border-radius: 10px;
        color: var(--ca-card-accent, var(--ca-accent));
        background:
          linear-gradient(145deg, rgba(255, 255, 255, 0.82), transparent 72%),
          var(--ca-card-soft, var(--ca-accent-soft));
        font-size: 17px;
        font-weight: 720;
        line-height: 1;
        overflow: hidden;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
      }

      .ca-collection-icon img {
        width: 100%;
        height: 100%;
        border-radius: inherit;
        object-fit: cover;
      }

      .ca-plugin-image-frame {
        position: relative;
        display: block;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border-radius: inherit;
        background:
          linear-gradient(150deg, rgba(255, 255, 255, 0.82), transparent 45%),
          var(--ca-card-soft, var(--ca-accent-soft));
        box-shadow:
          inset 0 0 0 1px rgba(255, 255, 255, 0.36),
          inset 0 -18px 24px rgba(17, 27, 42, 0.06);
      }

      .ca-plugin-image-frame img {
        position: relative;
        z-index: 1;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      body[data-ds-dark-theme] .ca-plugin-image-frame {
        background:
          linear-gradient(150deg, rgba(255, 255, 255, 0.12), transparent 48%),
          var(--ca-card-soft, var(--ca-accent-soft));
        box-shadow:
          inset 0 0 0 1px rgba(255, 255, 255, 0.08),
          inset 0 -18px 24px rgba(0, 0, 0, 0.16);
      }

      body[data-ds-dark-theme] .ca-collection-icon {
        background:
          linear-gradient(145deg, rgba(255, 255, 255, 0.08), transparent 72%),
          var(--ca-card-soft, var(--ca-accent-soft));
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
      }

      .ca-plugin-glyph {
        position: relative;
        display: block;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border-radius: inherit;
        color: var(--ca-card-accent, var(--ca-accent));
        background:
          linear-gradient(150deg, rgba(255, 255, 255, 0.9), transparent 46%),
          linear-gradient(
            145deg,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 34%, white),
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 12%, white) 54%,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 22%, white)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.72),
          inset 0 0 0 1px color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 13%, transparent);
      }

      .ca-plugin-glyph-halo {
        position: absolute;
        top: 11%;
        left: 12%;
        width: 72%;
        aspect-ratio: 1;
        border: 1px solid color-mix(
          in srgb,
          var(--ca-card-accent, var(--ca-accent)) 38%,
          transparent
        );
        border-radius: 50%;
        opacity: 0.32;
      }

      .ca-plugin-glyph-grid {
        position: absolute;
        inset: 0;
        background:
          linear-gradient(90deg, rgba(255, 255, 255, 0.2) 1px, transparent 1px) 0 0 / 8px 8px,
          linear-gradient(rgba(255, 255, 255, 0.18) 1px, transparent 1px) 0 0 / 8px 8px;
        mask-image: linear-gradient(135deg, rgba(0, 0, 0, 0.7), transparent 68%);
        opacity: 0.48;
      }

      .ca-plugin-glyph-letter {
        position: absolute;
        top: 50%;
        left: 50%;
        font-family: var(--ca-mono, ui-monospace, monospace);
        font-size: 17px;
        font-weight: 760;
        line-height: 1;
        letter-spacing: 0;
        transform: translate(-50%, -50%);
        opacity: 1;
        text-shadow:
          0 1px 0 rgba(255, 255, 255, 0.3),
          0 5px 16px rgba(18, 30, 50, 0.14);
      }

      .ca-plugin-glyph-owner {
        position: absolute;
        top: 6px;
        left: 6px;
        display: grid;
        width: 13px;
        height: 13px;
        place-items: center;
        border-radius: 4px;
        color: color-mix(
          in srgb,
          var(--ca-card-accent, var(--ca-accent)) 62%,
          #192335
        );
        background: rgba(255, 255, 255, 0.64);
        font-family: var(--ca-mono, ui-monospace, monospace);
        font-size: 7px;
        font-weight: 720;
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.72);
      }

      .ca-plugin-glyph-owner:empty {
        display: none;
      }

      .ca-plugin-glyph-node {
        position: absolute;
        right: 8px;
        bottom: 8px;
        width: 6px;
        height: 6px;
        border: 1.5px solid rgba(255, 255, 255, 0.88);
        border-radius: 2px;
        background: currentColor;
        box-shadow: 0 0 0 1px color-mix(in srgb, currentColor 56%, transparent);
      }

      .ca-plugin-glyph[data-shape="1"] {
        background:
          radial-gradient(circle at 28% 24%, rgba(255, 255, 255, 0.8), transparent 34%),
          linear-gradient(
            145deg,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 38%, white),
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 10%, white)
          );
      }

      .ca-plugin-glyph[data-shape="2"] {
        background:
          linear-gradient(35deg, transparent 42%, rgba(255, 255, 255, 0.3) 42% 58%, transparent 58%),
          linear-gradient(
            155deg,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 12%, white),
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 34%, white)
          );
      }

      .ca-plugin-glyph[data-shape="3"] .ca-plugin-glyph-node {
        right: auto;
        left: 7px;
        bottom: auto;
        top: 7px;
      }

      .ca-plugin-glyph[data-loading="true"] .ca-plugin-glyph-letter {
        opacity: 0;
      }

      .ca-plugin-glyph[data-loading="true"] .ca-plugin-glyph-grid {
        animation: ca-icon-sheen 1.45s ease-in-out infinite;
      }

      @keyframes ca-icon-sheen {
        0% {
          opacity: 0.2;
          transform: translateX(-18%);
        }
        50% {
          opacity: 0.52;
          transform: translateX(0);
        }
        100% {
          opacity: 0.2;
          transform: translateX(18%);
        }
      }

      body[data-ds-dark-theme] .ca-plugin-glyph {
        background:
          radial-gradient(circle at 82% 16%, rgba(255, 255, 255, 0.16) 0 3%, transparent 30%),
          linear-gradient(
            145deg,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 34%, #141920),
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 12%, #11151b)
          );
      }

      body[data-ds-dark-theme] .ca-plugin-glyph-owner {
        color: #f4f7fb;
        background: rgba(255, 255, 255, 0.12);
        box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
      }

      .ca-card-heading {
        display: flex;
        min-width: 0;
        grid-column: 2;
        grid-row: 1;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
      }

      .ca-card-title {
        overflow: hidden;
        min-width: 0;
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 680;
        line-height: 1.4;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-card-version {
        flex: none;
        color: var(--ca-subtle);
        font-size: 9px;
        font-variant-numeric: tabular-nums;
      }

      .ca-card-package {
        overflow: hidden;
        grid-column: 2;
        grid-row: 2;
        margin-top: 2px;
        color: var(--ca-muted);
        font-size: 10px;
        line-height: 1.45;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-card-copy {
        display: -webkit-box;
        overflow: hidden;
        grid-column: 1 / 3;
        grid-row: 3;
        margin-top: 13px;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.55;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .ca-card-footer {
        display: flex;
        min-width: 0;
        grid-column: 1 / 3;
        grid-row: 4;
        align-items: center;
        gap: 6px;
        margin-top: 13px;
      }

      .ca-card-tag {
        overflow: hidden;
        max-width: 48%;
        height: 22px;
        padding: 0 7px;
        border: 1px solid var(--ca-line);
        border-radius: 5px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 9px;
        font-weight: 600;
        line-height: 20px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-card-meta {
        display: inline-flex;
        min-width: 0;
        align-items: center;
        gap: 7px;
        overflow: hidden;
        color: var(--ca-subtle);
        font-size: 9px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-card-meta > span {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .ca-card-stars {
        flex: none;
        color: var(--ca-text);
        font-weight: 650;
      }

      .ca-collection-actions {
        display: flex;
        grid-column: 1 / 3;
        grid-row: 5;
        align-items: center;
        gap: 7px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid var(--ca-line);
      }

      .ca-card-detail-action,
      .ca-card-install-action {
        display: inline-flex;
        height: 32px;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 0 12px;
        border: 1px solid var(--ca-line, rgba(23, 29, 38, 0.14));
        border-radius: 6px;
        color: var(--ca-text, #1d2129);
        background: var(--ca-card-bg, #ffffff);
        font: inherit;
        font-size: 12px;
        font-weight: 640;
        cursor: pointer;
      }

      .ca-card-detail-action {
        flex: none;
        color: var(--ca-muted, #5f6673);
      }

      .ca-card-detail-action:hover {
        color: var(--ca-text);
      }

      .ca-card-detail-action:hover,
      .ca-card-install-action:hover:not(:disabled) {
        border-color: var(--ca-line-strong);
        color: var(--ca-text);
      }

      .ca-card-detail-action:hover {
        color: var(--ca-text);
      }

      .ca-card-install-action {
        flex: 1 1 auto;
        min-width: 104px;
        margin-left: auto;
        border-color: color-mix(
          in srgb,
          var(--ca-accent, #246bfd) 46%,
          var(--ca-line, rgba(23, 29, 38, 0.12))
        );
        color: var(--ca-accent, #246bfd);
        background: color-mix(
          in srgb,
          var(--ca-accent, #246bfd) 10%,
          var(--ca-surface, #f7f8fa)
        );
      }

      .ca-card-install-action[data-state="idle"],
      .ca-card-install-action[data-state="update"] {
        color: #ffffff !important;
        border-color: var(--ca-accent, #246bfd);
        background: var(--ca-accent, #246bfd) !important;
        box-shadow: 0 2px 6px rgba(36, 107, 253, 0.28);
      }

      .ca-card-install-action[data-state="idle"]:hover,
      .ca-card-install-action[data-state="update"]:hover {
        color: #ffffff !important;
        border-color: var(--ca-accent, #246bfd);
        background: color-mix(
          in srgb,
          var(--ca-accent, #246bfd) 88%,
          #000
        ) !important;
      }

      .ca-card-install-action[data-state="installed"] {
        border-color: color-mix(
          in srgb,
          var(--ca-ok, #22775c) 38%,
          var(--ca-line, rgba(23, 29, 38, 0.12))
        );
        color: var(--ca-ok, #22775c) !important;
        background: var(--ca-ok-soft, rgba(34, 119, 92, 0.11)) !important;
        cursor: default;
      }

      .ca-card-install-action[data-state="provided"] {
        border-color: var(--ca-line, rgba(23, 29, 38, 0.12));
        color: var(--ca-muted, #69707d) !important;
        background: var(--ca-bg, #ffffff) !important;
        cursor: default;
      }

      .ca-card-install-action[data-state="installing"] {
        cursor: progress;
      }

      /* Legacy hook: older packaged shells looked for a corner-pinned install
         action. The primary button now lives in the footer with its label;
         keep the selector harmless so those shells do not reserve dead space. */
      .ca-card-install-action.ca-card-install-corner {
        position: static;
        width: auto;
        height: 34px;
        padding: 0 16px;
        border-radius: 7px;
      }

      .ca-collection-card:has(.ca-card-install-corner) .ca-card-heading {
        padding-right: 0;
      }

      .ca-card-install-action:disabled {
        opacity: 0.76;
      }

      .ca-market-install-notice {
        position: sticky;
        z-index: 4;
        bottom: 12px;
        width: fit-content;
        max-width: min(720px, 100%);
        margin: 14px auto 0;
        padding: 9px 13px;
        border: 1px solid color-mix(in srgb, var(--ca-ok) 30%, var(--ca-line));
        border-radius: 7px;
        color: var(--ca-text);
        background: color-mix(in srgb, var(--ca-bg) 92%, transparent);
        box-shadow: var(--ca-shadow);
        font-size: 10.5px;
        line-height: 1.5;
        backdrop-filter: blur(14px);
      }

      .ca-market-install-notice[data-tone="error"] {
        border-color: color-mix(in srgb, var(--ca-danger) 36%, var(--ca-line));
        color: var(--ca-danger);
      }

      .ca-card-status {
        display: inline-flex;
        min-height: 22px;
        margin-left: auto;
        align-items: center;
        gap: 4px;
        padding: 0 7px;
        border: 1px solid transparent;
        border-radius: 5px;
        color: var(--ca-ok);
        background: transparent;
        font-size: 9px;
        font-weight: 650;
        line-height: 20px;
        white-space: nowrap;
      }

      .ca-card-status[data-installed="true"] {
        border-color: color-mix(in srgb, var(--ca-ok) 32%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-card-status svg {
        flex: none;
      }

      .ca-card-status[data-state="update"] {
        color: var(--ca-accent);
      }

      .ca-card-status[data-state="provided"],
      .ca-card-status[data-state="different"] {
        color: var(--ca-warn);
      }

      .ca-card-status[data-state="incompatible"] {
        color: var(--ca-danger);
      }

      .ca-load-more {
        display: flex;
        height: 36px;
        margin: 14px auto 0;
        align-items: center;
        justify-content: center;
        padding: 0 14px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font: inherit;
        font-size: 11px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-load-more:hover {
        background: var(--ca-surface);
      }

      .ca-inline-state {
        display: flex;
        min-height: 92px;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-top: 12px;
        padding: 18px;
        border: 1px dashed var(--ca-line-strong);
        border-radius: 8px;
        color: var(--ca-muted);
        text-align: center;
        font-size: 12px;
        line-height: 1.6;
      }

      .ca-inline-state[data-tone="error"] {
        color: var(--ca-danger);
        border-color: color-mix(in srgb, var(--ca-danger) 42%, var(--ca-line));
        background: var(--ca-danger-soft);
      }

      .ca-detail {
        display: grid;
        gap: 20px;
        margin-top: 22px;
      }

      .ca-detail-v2 {
        gap: 22px;
        margin-top: 10px;
      }

      .ca-detail-hero {
        display: grid;
        grid-template-columns: 64px minmax(0, 1fr);
        gap: 16px;
        align-items: start;
        padding: 20px;
        border: 1px solid var(--ca-line-strong);
        border-radius: 12px;
        background: var(--ca-card-bg);
      }

      .ca-detail-hero-icon {
        display: grid;
        width: 64px;
        height: 64px;
        place-items: center;
        overflow: hidden;
        border: 1px solid var(--ca-line);
        border-radius: 14px;
        color: var(--ca-accent);
        background: var(--ca-bg);
        font-size: 24px;
        font-weight: 700;
      }

      .ca-detail-hero-icon img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .ca-detail-badges {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 7px;
      }

      .ca-detail-badges > * {
        padding: 2px 8px;
        border: 1px solid var(--ca-line);
        border-radius: 5px;
        color: var(--ca-muted);
        background: var(--ca-bg);
        font-size: 10px;
        line-height: 1.6;
      }

      .ca-detail-badges code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 9.5px;
      }

      .ca-detail-state-pill[data-tone="installed"] {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 40%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-detail-state-pill[data-tone="update"] {
        color: var(--ca-warn);
        border-color: color-mix(in srgb, var(--ca-warn) 40%, var(--ca-line));
        background: var(--ca-warn-soft);
      }

      .ca-detail-state-pill[data-tone="provided"] {
        color: var(--ca-accent);
        border-color: color-mix(in srgb, var(--ca-accent) 40%, var(--ca-line));
        background: var(--ca-accent-soft);
      }

      .ca-detail-stats {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
      }

      .ca-detail-layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(240px, 300px);
        align-items: start;
        gap: 18px;
      }

      .ca-detail-main,
      .ca-detail-aside {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        min-width: 0;
        gap: 18px;
      }

      .ca-detail-aside {
        position: sticky;
        top: 16px;
      }

      /* Long package specs, registry URLs and README tables used to widen the
         detail grid and force a horizontal scroll inside the page. Every
         detail surface now clips to its own column instead. */
      .ca-detail-main > *,
      .ca-detail-aside > * {
        min-width: 0;
        max-width: 100%;
      }

      .ca-detail-v2,
      .ca-detail-layout,
      .ca-detail-hero,
      .ca-detail-stats,
      .ca-detail-panel,
      .ca-detail-section {
        min-width: 0;
        max-width: 100%;
      }

      .ca-detail-panel {
        display: grid;
        gap: 12px;
        padding: 16px;
        border: 1px solid var(--ca-line);
        border-radius: 9px;
        background: var(--ca-bg);
      }

      .ca-detail-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .ca-detail-panel-head h2 {
        margin: 0;
        font-size: 13px;
        font-weight: 680;
        letter-spacing: 0;
      }

      .ca-detail-panel-head span {
        color: var(--ca-subtle);
        font-size: 9.5px;
      }

      .ca-detail-copy {
        color: var(--ca-muted);
        font-size: 11.5px;
        line-height: 1.72;
      }

      .ca-detail-facts {
        display: grid;
        gap: 0;
      }

      .ca-detail-fact {
        display: grid;
        min-width: 0;
        grid-template-columns: 78px minmax(0, 1fr);
        gap: 10px;
        padding: 9px 0;
        border-top: 1px solid var(--ca-line);
        font-size: 10.5px;
        line-height: 1.5;
      }

      .ca-detail-fact:first-child {
        border-top: 0;
      }

      .ca-detail-fact > span {
        color: var(--ca-subtle);
      }

      .ca-detail-fact > strong,
      .ca-detail-fact > code {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 10.5px;
        font-weight: 560;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-detail-fact code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }

      .ca-detail-gallery-card {
        display: grid;
        gap: 12px;
      }

      .ca-detail-doc-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .ca-detail-doc-head h2 {
        margin: 0;
        font-size: 13px;
        font-weight: 680;
      }

      .ca-detail-doc-head span {
        color: var(--ca-subtle);
        font-size: 9.5px;
      }

      .ca-detail-source {
        padding: 12px 14px;
        border: 1px solid var(--ca-line);
        border-radius: 9px;
        background: var(--ca-surface);
      }

      .ca-detail-source summary {
        color: var(--ca-muted);
        font-size: 11.5px;
        font-weight: 620;
        cursor: pointer;
      }

      .ca-detail-source .ca-dialog-list {
        margin-top: 10px;
      }

      .ca-detail-hero .ca-detail-actions {
        grid-column: 1 / -1;
        justify-content: flex-start;
        padding-top: 14px;
        border-top: 1px solid var(--ca-line);
      }

      .ca-detail-hero .ca-detail-actions .ca-action-button[data-variant="primary"] {
        min-width: 168px;
      }

      @media (max-width: 860px) {
        .ca-detail-layout {
          grid-template-columns: minmax(0, 1fr);
        }

        .ca-detail-aside {
          position: static;
        }

        .ca-detail-hero {
          grid-template-columns: 56px minmax(0, 1fr);
        }

        .ca-detail-hero-icon {
          width: 56px;
          height: 56px;
        }

        .ca-detail-hero .ca-detail-actions {
          grid-column: 1 / -1;
          justify-content: flex-start;
        }

        .ca-detail-stats {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      .ca-detail-head {
        display: grid;
        grid-template-columns: 52px minmax(0, 1fr) auto;
        gap: 14px;
        align-items: start;
        padding-bottom: 18px;
        border-bottom: 1px solid var(--ca-line);
      }

      .ca-detail-icon {
        display: grid;
        width: 52px;
        height: 52px;
        place-items: center;
        border-radius: 8px;
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
        font-size: 20px;
        font-weight: 720;
      }

      .ca-detail-title-block {
        display: grid;
        min-width: 0;
        gap: 4px;
      }

      .ca-detail-title {
        margin: 0;
        color: var(--ca-text);
        font-size: 21px;
        font-weight: 700;
        line-height: 1.3;
        letter-spacing: 0;
      }

      .ca-detail-package {
        overflow: hidden;
        color: var(--ca-muted);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-detail-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 7px;
      }

      .ca-back-button,
      .ca-action-button,
      .ca-icon-button {
        display: inline-flex;
        height: 34px;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 0 11px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font: inherit;
        font-size: 11px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-back-button:hover,
      .ca-action-button:hover,
      .ca-icon-button:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface);
      }

      .ca-action-button[data-variant="primary"] {
        color: #fff;
        border-color: var(--ca-accent);
        background: var(--ca-accent);
        box-shadow: 0 2px 8px rgba(36, 107, 253, 0.3);
      }

      /* The install action is the page's primary job; give it more weight than
         the secondary "project home" link sitting beside it. */
      .ca-detail-actions .ca-action-button[data-variant="primary"] {
        height: 38px;
        padding: 0 18px;
        border-radius: 8px;
        font-size: 12.5px;
        font-weight: 680;
      }

      .ca-action-button[data-variant="primary"]:hover {
        filter: brightness(0.96);
      }

      .ca-action-button:disabled {
        color: var(--ca-subtle);
        border-color: var(--ca-line);
        background: var(--ca-surface);
        cursor: default;
        filter: none;
      }

      .ca-action-button[data-state="installed"]:disabled {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 32%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-action-button[data-state="built-in"]:disabled {
        color: var(--ca-accent);
        border-color: color-mix(in srgb, var(--ca-accent) 30%, var(--ca-line));
        background: var(--ca-accent-soft);
      }

      .ca-icon-button {
        width: 34px;
        padding: 0;
      }

      .ca-detail-summary {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }

      .ca-detail-stat {
        display: grid;
        min-width: 0;
        gap: 4px;
        padding: 12px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        background: var(--ca-surface);
      }

      .ca-detail-stat span {
        color: var(--ca-subtle);
        font-size: 9px;
        font-weight: 650;
      }

      .ca-detail-stat strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 11px;
        font-weight: 650;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-detail-section {
        display: grid;
        gap: 9px;
      }

      .ca-detail-section h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 680;
        letter-spacing: 0;
      }

      .ca-detail-description {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.7;
        white-space: pre-wrap;
      }

      .ca-version-list {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .ca-version-chip {
        min-height: 30px;
        padding: 0 10px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-bg);
        font: inherit;
        font-size: 10px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-version-chip[aria-pressed="true"] {
        color: var(--ca-text);
        border-color: color-mix(in srgb, var(--ca-accent) 52%, var(--ca-line));
        background: var(--ca-accent-soft);
      }

      .ca-version-chip:disabled {
        color: var(--ca-subtle);
        background: var(--ca-surface);
        cursor: default;
      }

      .ca-markdown {
        display: grid;
        gap: 7px;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        max-height: 430px;
        overflow: auto;
        padding: 14px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 12px;
        line-height: 1.68;
        overscroll-behavior: contain;
      }

      .ca-markdown h2,
      .ca-markdown h3,
      .ca-markdown h4 {
        margin: 8px 0 1px;
        color: var(--ca-text);
        font-weight: 680;
        line-height: 1.4;
      }

      .ca-markdown h2 {
        font-size: 15px;
      }

      .ca-markdown h3 {
        font-size: 13px;
      }

      .ca-markdown h4 {
        font-size: 12px;
      }

      .ca-markdown p,
      .ca-markdown ul {
        margin: 0;
      }

      .ca-markdown ul {
        padding-left: 18px;
      }

      .ca-markdown code {
        padding: 1px 4px;
        border-radius: 4px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10px;
      }

      .ca-markdown pre {
        max-width: 100%;
        overflow: auto;
        margin: 3px 0;
        padding: 11px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10px;
        line-height: 1.55;
        white-space: pre;
      }

      .ca-plugin-gallery {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 2px;
      }

      .ca-plugin-preview {
        position: relative;
        display: block;
        overflow: hidden;
        aspect-ratio: 16 / 10;
        height: auto;
        max-height: 220px;
        padding: 0;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        background:
          linear-gradient(135deg, var(--ca-surface), var(--ca-bg));
        box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
        cursor: zoom-in;
      }

      .ca-plugin-preview:first-child:nth-last-child(odd) {
        grid-column: 1 / 3;
        aspect-ratio: 16 / 8;
        max-height: 260px;
      }

      .ca-plugin-preview img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: top center;
        padding: 6px;
        background: var(--ca-surface);
        transition: transform 220ms ease;
      }

      .ca-plugin-preview:hover img {
        transform: scale(1.015);
      }

      .ca-plugin-preview span {
        position: absolute;
        right: 8px;
        bottom: 8px;
        padding: 4px 7px;
        border-radius: 5px;
        color: #fff;
        background: rgba(10, 14, 20, 0.72);
        font-size: 9px;
        font-weight: 650;
        backdrop-filter: blur(8px);
      }

      .ca-image-lightbox {
        position: fixed;
        z-index: 1200;
        inset: 0;
        display: grid;
        padding: 40px;
        place-items: center;
        background: rgba(8, 11, 16, 0.82);
        backdrop-filter: blur(10px);
        cursor: zoom-out;
      }

      .ca-image-lightbox img {
        display: block;
        max-width: min(1200px, 94vw);
        max-height: 88vh;
        border-radius: 8px;
        background: var(--ca-bg);
        box-shadow: 0 28px 90px rgba(0, 0, 0, 0.42);
      }

      .ca-skill-path {
        overflow: hidden;
        max-width: 100%;
        color: var(--ca-subtle);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 9px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-detail-copy {
        display: grid;
        gap: 8px;
        padding: 14px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        background: var(--ca-surface);
      }

      .ca-skill-detail-copy strong {
        color: var(--ca-text);
        font-size: 11px;
      }

      .ca-skill-detail-copy p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.7;
        white-space: pre-wrap;
      }

      .ca-skill-featured-grid,
      .ca-skill-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
      }

      .ca-skill-page {
        position: relative;
        isolation: isolate;
      }

      .ca-skill-page::after {
        position: absolute;
        z-index: -1;
        top: 0;
        right: 0;
        width: min(520px, 48%);
        height: 320px;
        content: "";
        background:
          radial-gradient(
            ellipse at top right,
            color-mix(in srgb, var(--ca-accent) 12%, transparent),
            transparent 66%
          );
        pointer-events: none;
      }

      .ca-skill-page .ca-shell {
        width: min(1160px, 100%);
        container-type: inline-size;
      }

      .ca-skill-page .ca-page-header {
        align-items: center;
      }

      .ca-skill-page .ca-title {
        font-size: clamp(30px, 2.55vw, 38px);
        font-weight: 660;
      }

      .ca-skill-page .ca-subtitle {
        max-width: 480px;
      }

      .ca-skill-search-ribbon {
        display: grid;
        grid-template-columns: minmax(260px, 1fr) auto;
        align-items: center;
        gap: 12px;
        margin-top: 24px;
        padding: 12px 14px;
        border: 1px solid rgba(255, 255, 255, 0.72);
        border-radius: 16px;
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.72),
            rgba(255, 255, 255, 0.38)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.92),
          0 10px 32px rgba(31, 44, 64, 0.06);
        backdrop-filter: blur(22px) saturate(1.25);
      }

      body[data-ds-dark-theme] .ca-skill-search-ribbon {
        border-color: rgba(255, 255, 255, 0.12);
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.075),
            rgba(255, 255, 255, 0.025)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.08),
          0 14px 38px rgba(0, 0, 0, 0.16);
      }

      .ca-skill-search-ribbon .ca-search {
        width: 100%;
        max-width: none;
      }

      .ca-skill-search-ribbon .ca-chip {
        border-radius: 999px;
      }

      .ca-skill-search-count {
        display: inline-flex;
        height: 34px;
        align-items: center;
        gap: 7px;
        padding: 0 12px;
        border: 1px solid var(--ca-line);
        border-radius: 999px;
        color: var(--ca-muted);
        background: color-mix(in srgb, var(--ca-bg) 64%, transparent);
        font-size: 11px;
        white-space: nowrap;
      }

      .ca-skill-search-count strong {
        color: var(--ca-text);
        font-size: 13px;
        font-variant-numeric: tabular-nums;
      }

      @container (max-width: 760px) {
        .ca-skill-search-ribbon {
          grid-template-columns: minmax(0, 1fr);
        }

        .ca-skill-search-count {
          justify-self: start;
        }

        .ca-skill-recommend-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }

      .ca-skill-online-featured {
        margin-top: 22px;
        padding: 18px;
        border: 1px solid rgba(255, 255, 255, 0.7);
        border-radius: 18px;
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.62),
            rgba(255, 255, 255, 0.28)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.88),
          0 12px 34px rgba(28, 44, 66, 0.055);
        backdrop-filter: blur(24px) saturate(1.2);
      }

      body[data-ds-dark-theme] .ca-skill-online-featured {
        border-color: rgba(255, 255, 255, 0.1);
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.066),
            rgba(255, 255, 255, 0.022)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.07),
          0 16px 38px rgba(0, 0, 0, 0.15);
      }

      .ca-skill-online-featured .ca-section-head {
        margin: 0 0 12px;
      }

      .ca-section-heading {
        display: grid;
        min-width: 0;
        gap: 3px;
      }

      .ca-section-heading .ca-section-eyebrow {
        color: var(--ca-card-accent, var(--ca-accent));
        font-size: 8px;
        font-weight: 720;
        letter-spacing: 0.08em;
      }

      .ca-skill-page .ca-section-heading h2 {
        font-size: 15px;
        font-weight: 680;
      }

      .ca-section-link {
        display: inline-flex;
        height: 30px;
        align-items: center;
        gap: 6px;
        padding: 0 10px;
        border: 1px solid var(--ca-line);
        border-radius: 999px;
        color: var(--ca-accent);
        background: color-mix(in srgb, var(--ca-bg) 52%, transparent);
        font: inherit;
        font-size: 11px;
        cursor: pointer;
        backdrop-filter: blur(12px);
      }

      .ca-section-link:hover {
        border-color: color-mix(
          in srgb,
          var(--ca-accent) 30%,
          var(--ca-line)
        );
        background: var(--ca-accent-soft);
      }

      .ca-section-link svg {
        flex: none;
      }

      .ca-skill-recommend-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }

      .ca-skill-recommend-card {
        display: grid;
        min-height: 62px;
        grid-template-columns: 38px minmax(0, 1fr) 26px;
        min-width: 0;
        align-items: center;
        gap: 10px;
        padding: 10px 11px;
        border: 1px solid rgba(255, 255, 255, 0.68);
        border-radius: 12px;
        color: inherit;
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.64),
            rgba(255, 255, 255, 0.28)
          );
        text-align: left;
        cursor: pointer;
        transition:
          border-color 150ms ease,
          background 150ms ease,
          transform 150ms ease,
          box-shadow 150ms ease;
      }

      .ca-skill-recommend-card:hover {
        border-color: color-mix(
          in srgb,
          var(--ca-card-accent, var(--ca-accent)) 28%,
          rgba(255, 255, 255, 0.68)
        );
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.8),
            rgba(255, 255, 255, 0.38)
          );
        box-shadow: 0 8px 20px rgba(28, 44, 66, 0.07);
        transform: translateY(-1px);
      }

      body[data-ds-dark-theme] .ca-skill-recommend-card {
        border-color: rgba(255, 255, 255, 0.1);
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.065),
            rgba(255, 255, 255, 0.02)
          );
      }

      body[data-ds-dark-theme] .ca-skill-recommend-card:hover {
        border-color: color-mix(
          in srgb,
          var(--ca-card-accent, var(--ca-accent)) 36%,
          rgba(255, 255, 255, 0.1)
        );
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.09),
            rgba(255, 255, 255, 0.035)
          );
      }

      .ca-skill-recommend-icon {
        display: grid;
        width: 38px;
        height: 38px;
        place-items: center;
        overflow: hidden;
        border: 1px solid color-mix(
          in srgb,
          var(--ca-card-accent, var(--ca-accent)) 18%,
          rgba(255, 255, 255, 0.44)
        );
        border-radius: 10px;
        background:
          linear-gradient(
            145deg,
            color-mix(
              in srgb,
              var(--ca-card-accent, var(--ca-accent)) 16%,
              rgba(255, 255, 255, 0.9)
            ),
            rgba(255, 255, 255, 0.5)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.86),
          0 3px 10px rgba(28, 44, 66, 0.06);
      }

      .ca-skill-recommend-icon img {
        width: 24px;
        height: 24px;
        object-fit: contain;
      }

      .ca-skill-recommend-icon .ca-skill-glyph {
        width: 38px;
        height: 38px;
      }

      .ca-skill-recommend-copy {
        display: flex;
        min-width: 0;
        flex: 1;
        flex-direction: column;
        gap: 2px;
      }

      .ca-skill-recommend-copy strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 11px;
        font-weight: 640;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-recommend-copy span {
        overflow: hidden;
        color: var(--ca-subtle);
        font-size: 9px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-recommend-add {
        display: grid;
        width: 22px;
        height: 22px;
        justify-self: end;
        place-items: center;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
      }

      .ca-skill-online-card {
        min-height: 176px;
        border-color: color-mix(in srgb, var(--ca-line) 86%, transparent);
        background: color-mix(in srgb, var(--ca-bg) 86%, transparent);
      }

      .ca-skill-online-card:hover {
        border-color: color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 40%, var(--ca-line));
        background: var(--ca-surface);
      }

      .ca-skill-online-card .ca-collection-icon {
        width: 46px;
        height: 46px;
        overflow: hidden;
        border: 1px solid var(--ca-line);
        border-radius: 11px;
        background: color-mix(in srgb, var(--ca-surface) 94%, white);
      }

      .ca-skill-online-card .ca-collection-icon img {
        width: 34px;
        height: 34px;
        object-fit: contain;
      }

      .ca-skill-online-card .ca-skill-glyph {
        width: 46px;
        height: 46px;
      }

      .ca-skill-glyph {
        position: relative;
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border-radius: inherit;
        color: var(--ca-card-accent, var(--ca-accent));
        background:
          linear-gradient(
            145deg,
            color-mix(in srgb, currentColor 13%, white),
            color-mix(in srgb, currentColor 4%, white)
          );
      }

      body[data-ds-dark-theme] .ca-skill-glyph {
        background:
          linear-gradient(
            145deg,
            color-mix(in srgb, currentColor 26%, #151a24),
            color-mix(in srgb, currentColor 10%, #151a24)
          );
      }

      .ca-skill-tile {
        display: grid;
        width: 100%;
        height: 100%;
        place-items: center;
        color: var(--ca-card-accent, var(--ca-accent));
        background: color-mix(in srgb, currentColor 10%, transparent);
      }

      .ca-skill-toolbar .ca-search {
        max-width: 560px;
      }

      .ca-skill-header-actions .ca-action-button {
        height: 34px;
      }

      .ca-skill-header-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 7px;
      }

      .ca-skill-card {
        min-height: 178px;
        border-radius: 14px;
        background:
          linear-gradient(
            180deg,
            color-mix(in srgb, var(--ca-bg) 68%, transparent),
            color-mix(in srgb, var(--ca-surface) 42%, transparent)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.62),
          0 1px 2px rgba(15, 22, 32, 0.025);
        backdrop-filter: blur(18px) saturate(1.12);
      }

      .ca-skill-card[data-featured="true"] {
        min-height: 154px;
        background: color-mix(in srgb, var(--ca-surface) 44%, var(--ca-bg));
      }

      body[data-ds-dark-theme] .ca-skill-card {
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.052),
            rgba(255, 255, 255, 0.018)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.06),
          0 1px 2px rgba(0, 0, 0, 0.08);
      }

      .ca-skill-card .ca-collection-icon {
        color: var(--ca-card-accent, var(--ca-accent));
        background: var(--ca-card-soft, var(--ca-accent-soft));
      }

      .ca-skill-card-plus {
        display: grid;
        width: 24px;
        height: 24px;
        flex: none;
        place-items: center;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-surface);
      }

      .ca-skill-card-plus[data-installed="true"] {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 32%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-skill-scope-line {
        display: flex;
        min-width: 0;
        grid-column: 2;
        grid-row: 2;
        align-items: center;
        gap: 6px;
        margin-top: 3px;
        color: var(--ca-subtle);
        font-size: 9px;
        line-height: 1.4;
      }

      .ca-skill-scope-line span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-scope-line span + span::before {
        margin-right: 6px;
        color: var(--ca-line-strong);
        content: "·";
      }

      .ca-skill-card .ca-card-copy {
        margin-top: 12px;
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        line-height: 1.6;
      }

      .ca-skill-toolbar {
        align-items: stretch;
      }

      .ca-skill-toolbar .ca-search {
        flex: 1;
      }

      .ca-skill-toolbar-actions {
        display: flex;
        flex: none;
        align-items: center;
        gap: 7px;
      }

      .ca-skill-market-trigger {
        display: inline-flex;
        height: 36px;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 0 12px;
        border: 1px solid var(--ca-line-strong);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-surface);
        font: inherit;
        font-size: 11px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-skill-market-trigger:hover {
        border-color: color-mix(in srgb, var(--ca-accent) 32%, var(--ca-line));
        background: var(--ca-surface-hover);
      }

      .ca-add-menu {
        position: relative;
        flex: none;
      }

      .ca-add-menu-trigger {
        display: inline-flex;
        height: 36px;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 0 12px;
        border: 1px solid var(--ca-text);
        border-radius: 6px;
        color: var(--ca-bg);
        background: var(--ca-text);
        font: inherit;
        font-size: 11px;
        font-weight: 680;
        cursor: pointer;
      }

      .ca-add-menu-trigger:hover {
        opacity: 0.9;
      }

      .ca-add-menu-trigger svg:last-child {
        transform: rotate(90deg);
      }

      .ca-add-menu-popover {
        position: absolute;
        z-index: 8;
        top: calc(100% + 6px);
        right: 0;
        display: grid;
        width: 188px;
        gap: 2px;
        padding: 5px;
        border: 1px solid var(--ca-line-strong);
        border-radius: 8px;
        background: var(--ca-bg);
        box-shadow: 0 16px 40px rgba(16, 22, 31, 0.16);
      }

      .ca-add-menu-item {
        display: grid;
        grid-template-columns: 28px minmax(0, 1fr);
        min-height: 42px;
        align-items: center;
        gap: 8px;
        padding: 5px 8px;
        border: 0;
        border-radius: 6px;
        color: var(--ca-text);
        background: transparent;
        text-align: left;
        font: inherit;
        cursor: pointer;
      }

      .ca-add-menu-item:hover {
        background: var(--ca-surface);
      }

      .ca-add-menu-icon {
        display: grid;
        width: 28px;
        height: 28px;
        place-items: center;
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-surface);
      }

      .ca-add-menu-copy {
        display: grid;
        min-width: 0;
        gap: 1px;
      }

      .ca-add-menu-copy strong {
        font-size: 11px;
        font-weight: 650;
      }

      .ca-add-menu-copy small {
        color: var(--ca-subtle);
        font-size: 9px;
      }

      .ca-skill-filter-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 18px;
      }

      .ca-skill-filter-bar .ca-category-row {
        margin: 0;
      }

      .ca-skill-total {
        color: var(--ca-muted);
        font-size: 11px;
        font-weight: 650;
      }

      .ca-skill-section {
        margin-top: 18px;
      }

      .ca-skill-featured {
        display: grid;
        gap: 9px;
        margin-top: 22px;
      }

      .ca-skill-section {
        display: grid;
        gap: 10px;
        margin-top: 26px;
      }

      .ca-skill-dialog {
        width: min(620px, 100%);
      }

      .ca-dialog.ca-skill-market-dialog {
        --ca-text: #171b22;
        --ca-muted: #535c69;
        --ca-subtle: #6f7886;
        --ca-line: rgba(24, 36, 52, 0.12);
        width: min(1040px, 100%);
        height: min(760px, calc(100vh - 40px));
        overflow: hidden;
        grid-template-rows: auto auto minmax(0, 1fr);
        gap: 0;
        padding: 0;
        border: 1px solid rgba(255, 255, 255, 0.64);
        border-radius: 18px;
        background:
          linear-gradient(
            180deg,
            rgba(250, 252, 255, 0.76),
            rgba(238, 244, 250, 0.82)
          );
        box-shadow:
          0 40px 110px rgba(8, 18, 32, 0.3),
          0 8px 28px rgba(8, 18, 32, 0.12),
          inset 0 1px 0 rgba(255, 255, 255, 0.92),
          inset 0 -1px 0 rgba(255, 255, 255, 0.3);
        backdrop-filter: blur(52px) saturate(190%);
        -webkit-backdrop-filter: blur(52px) saturate(190%);
      }

      .ca-skill-market-dialog .ca-dialog-header {
        padding: 24px 28px 18px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.48);
        background: rgba(255, 255, 255, 0.28);
      }

      .ca-skill-market-dialog .ca-dialog-title {
        max-width: 740px;
      }

      .ca-skill-market-dialog .ca-dialog-title h2 {
        font-size: 22px;
        font-weight: 680;
      }

      .ca-skill-market-dialog .ca-dialog-title p {
        max-width: 690px;
        font-size: 12px;
        line-height: 1.65;
      }

      .ca-skill-market-top {
        display: grid;
        gap: 14px;
        padding: 0 28px 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.42);
        background: rgba(255, 255, 255, 0.13);
      }

      .ca-skill-market-hero {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-top: 18px;
        padding: 15px 17px;
        border: 1px solid rgba(255, 255, 255, 0.66);
        border-radius: 14px;
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.55),
            rgba(255, 255, 255, 0.24)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.8),
          0 5px 20px rgba(34, 54, 78, 0.05);
      }

      .ca-skill-market-hero-mark {
        display: grid;
        width: 46px;
        height: 46px;
        flex: none;
        place-items: center;
        border: 1px solid rgba(36, 99, 235, 0.2);
        border-radius: 12px;
        color: var(--ca-accent);
        background:
          linear-gradient(
            145deg,
            rgba(59, 130, 246, 0.2),
            rgba(59, 130, 246, 0.08)
          );
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.68);
      }

      .ca-skill-market-hero-copy {
        display: grid;
        min-width: 0;
        gap: 2px;
      }

      .ca-skill-market-hero-copy strong {
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 680;
      }

      .ca-skill-market-hero-copy span {
        color: var(--ca-muted);
        font-size: 11px;
        line-height: 1.5;
      }

      .ca-skill-market-hero-count {
        margin-left: auto;
        flex: none;
        padding: 4px 9px;
        border: 1px solid rgba(255, 255, 255, 0.56);
        border-radius: 999px;
        color: var(--ca-subtle);
        background: rgba(255, 255, 255, 0.32);
        font-size: 10px;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }

      .ca-skill-market-search-row {
        display: flex;
        align-items: center;
        gap: 9px;
      }

      .ca-skill-market-search-row .ca-search {
        flex: 1;
        min-width: 0;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.5);
      }

      .ca-skill-market-refresh {
        display: grid;
        width: 38px;
        height: 38px;
        flex: none;
        place-items: center;
        border: 1px solid rgba(255, 255, 255, 0.6);
        border-radius: 9px;
        color: var(--ca-muted);
        background: rgba(255, 255, 255, 0.32);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.58);
        cursor: pointer;
      }

      .ca-skill-market-refresh:hover {
        color: var(--ca-text);
        border-color: var(--ca-line-strong);
        background: var(--ca-surface-hover);
      }

      .ca-skill-market-meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }

      .ca-skill-market-meta-copy {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 8px;
        color: var(--ca-subtle);
        font-size: 9px;
        line-height: 1.5;
      }

      .ca-skill-market-meta-copy strong {
        color: var(--ca-muted);
        font-weight: 650;
      }

      .ca-skill-market-source-pill {
        display: inline-flex;
        height: 23px;
        align-items: center;
        padding: 0 8px;
        border: 1px solid rgba(255, 255, 255, 0.64);
        border-radius: 999px;
        color: var(--ca-muted);
        background: rgba(255, 255, 255, 0.4);
        font-size: 9px;
        font-weight: 680;
        letter-spacing: 0.02em;
      }

      .ca-skill-market-source-tabs {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 3px;
        padding: 3px;
        border: 1px solid rgba(255, 255, 255, 0.54);
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.26);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.46);
      }

      .ca-skill-market-source-tabs button {
        min-width: 62px;
        height: 27px;
        padding: 0 9px;
        border: 0;
        border-radius: 5px;
        color: var(--ca-muted);
        background: transparent;
        font: inherit;
        font-size: 9px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-skill-market-source-tabs button[aria-pressed="true"] {
        color: var(--ca-text);
        background: rgba(255, 255, 255, 0.8);
        box-shadow:
          0 1px 4px rgba(18, 25, 36, 0.09),
          inset 0 1px 0 rgba(255, 255, 255, 0.9);
      }

      .ca-skill-market-sort {
        display: inline-flex;
        flex: none;
        gap: 2px;
        margin-left: auto;
        padding-left: 6px;
        border-left: 1px solid var(--ca-line);
      }

      .ca-skill-market-sort button {
        height: 27px;
        padding: 0 9px;
        border: 0;
        border-radius: 5px;
        color: var(--ca-subtle);
        background: transparent;
        font: inherit;
        font-size: 9px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-skill-market-sort button[aria-pressed="true"] {
        color: var(--ca-text);
        background: color-mix(in srgb, var(--ca-text) 7%, transparent);
      }

      .ca-skill-market-results {
        min-height: 0;
        overflow: auto;
        overscroll-behavior: contain;
        padding: 18px 28px 28px;
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.11),
            transparent 190px
          );
      }

      .ca-skill-market-result-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 13px;
      }

      .ca-skill-market-result-copy {
        display: grid;
        min-width: 0;
        gap: 2px;
      }

      .ca-skill-market-result-copy strong {
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 680;
        line-height: 1.35;
      }

      .ca-skill-market-result-copy span {
        color: var(--ca-subtle);
        font-size: 9px;
        line-height: 1.4;
      }

      .ca-skill-market-result-count {
        flex: none;
        color: var(--ca-subtle);
        font-size: 9px;
        font-variant-numeric: tabular-nums;
      }

      .ca-skill-market-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(252px, 1fr));
        gap: 12px;
      }

      .ca-skill-market-card {
        position: relative;
        display: grid;
        min-width: 0;
        min-height: 196px;
        grid-template-columns: 50px minmax(0, 1fr) 32px;
        grid-template-rows: auto auto minmax(46px, 1fr) auto;
        gap: 7px 11px;
        padding: 16px;
        border: 1px solid rgba(255, 255, 255, 0.66);
        border-radius: 13px;
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.54),
            rgba(255, 255, 255, 0.28)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.82),
          0 1px 2px rgba(15, 22, 32, 0.035),
          0 7px 18px rgba(30, 48, 70, 0.035);
        transition:
          border-color 160ms ease,
          background 160ms ease,
          box-shadow 160ms ease,
          transform 160ms ease;
      }

      .ca-skill-market-card:hover {
        border-color: rgba(255, 255, 255, 0.9);
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.7),
            rgba(255, 255, 255, 0.42)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.92),
          0 14px 32px rgba(15, 22, 32, 0.1);
        transform: translateY(-2px);
      }

      .ca-skill-market-card[data-installed="true"] {
        border-color: color-mix(in srgb, var(--ca-ok) 28%, var(--ca-line));
      }

      .ca-skill-market-card[data-built-in="true"] {
        border-color: color-mix(in srgb, var(--ca-accent) 22%, var(--ca-line));
        background:
          linear-gradient(
            180deg,
            color-mix(in srgb, var(--ca-accent) 5%, rgba(255, 255, 255, 0.54)),
            rgba(255, 255, 255, 0.28)
          );
      }

      body[data-ds-dark-theme] .ca-skill-market-card[data-built-in="true"] {
        border-color: color-mix(in srgb, var(--ca-accent) 26%, var(--ca-line));
        background:
          linear-gradient(
            180deg,
            color-mix(in srgb, var(--ca-accent) 9%, rgba(255, 255, 255, 0.07)),
            rgba(255, 255, 255, 0.032)
          );
      }

      .ca-skill-market-installed-badge {
        display: inline-flex;
        height: 18px;
        flex: none;
        align-items: center;
        gap: 3px;
        padding: 0 6px;
        border: 1px solid color-mix(in srgb, var(--ca-ok) 32%, var(--ca-line));
        border-radius: 999px;
        color: var(--ca-ok);
        background: color-mix(in srgb, var(--ca-ok) 12%, var(--ca-bg));
        font-size: 7px;
        font-weight: 680;
        white-space: nowrap;
      }

      .ca-skill-market-installed-badge[data-built-in="true"] {
        color: var(--ca-accent);
        border-color: color-mix(in srgb, var(--ca-accent) 32%, var(--ca-line));
        background: var(--ca-accent-soft);
      }

      .ca-skill-market-card[data-installed="true"] .ca-skill-market-action {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 30%, var(--ca-line));
        background: color-mix(in srgb, var(--ca-ok) 12%, var(--ca-bg));
      }

      .ca-skill-market-icon {
        display: grid;
        width: 50px;
        height: 50px;
        grid-column: 1;
        grid-row: 1 / 3;
        place-items: center;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.54);
        border-radius: 12px;
        color: var(--ca-card-accent, var(--ca-accent));
        background:
          linear-gradient(
            150deg,
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 22%, transparent),
            color-mix(in srgb, var(--ca-card-accent, var(--ca-accent)) 8%, transparent)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.64),
          0 4px 12px rgba(28, 44, 66, 0.05);
      }

      .ca-skill-market-icon img {
        width: 34px;
        height: 34px;
        object-fit: contain;
      }

      .ca-skill-market-icon .ca-skill-glyph {
        width: 50px;
        height: 50px;
      }

      .ca-skill-market-card-head {
        display: grid;
        min-width: 0;
        grid-column: 2;
        grid-row: 1;
        gap: 2px;
      }

      .ca-skill-market-title-row {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 5px;
      }

      .ca-skill-market-card-title {
        min-width: 0;
        margin: 0;
        color: var(--ca-text);
        font-size: 13px;
        font-weight: 680;
        line-height: 1.4;
        overflow-wrap: anywhere;
        display: -webkit-box;
        overflow: hidden;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }

      .ca-skill-market-origin {
        overflow: hidden;
        color: var(--ca-subtle);
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 8px;
        line-height: 1.35;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-market-action {
        display: grid;
        width: 32px;
        height: 32px;
        grid-column: 3;
        grid-row: 1;
        place-items: center;
        padding: 0;
        border: 1px solid rgba(19, 31, 48, 0.86);
        border-radius: 9px;
        color: var(--ca-bg);
        background: rgba(24, 35, 51, 0.94);
        box-shadow: 0 4px 10px rgba(15, 24, 38, 0.13);
        font: inherit;
        font-size: 9px;
        font-weight: 680;
        cursor: pointer;
      }

      .ca-skill-market-action span {
        display: none;
      }

      .ca-skill-market-action[data-state="installed"] {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 30%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-skill-market-action[data-state="built-in"] {
        color: var(--ca-accent);
        border-color: color-mix(in srgb, var(--ca-accent) 28%, var(--ca-line));
        background: var(--ca-accent-soft);
      }

      .ca-skill-market-action[data-state="installing"] {
        color: var(--ca-muted);
        border-color: var(--ca-line);
        background: var(--ca-surface);
      }

      .ca-skill-market-action:disabled {
        cursor: default;
      }

      .ca-skill-market-source {
        display: inline-flex;
        width: fit-content;
        grid-column: 2;
        grid-row: 2;
        align-items: center;
        gap: 5px;
        color: var(--ca-subtle);
        font-size: 8px;
        font-weight: 620;
      }

      .ca-skill-market-source span + span {
        padding-left: 5px;
        border-left: 1px solid var(--ca-line);
      }

      .ca-skill-market-source::before {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: var(--ca-card-accent, var(--ca-accent));
        content: "";
      }

      .ca-skill-market-copy {
        display: -webkit-box;
        overflow: hidden;
        grid-column: 1 / 4;
        grid-row: 3;
        margin-top: 6px;
        color: var(--ca-muted);
        font-size: 11px;
        line-height: 1.58;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
      }

      .ca-skill-market-footer {
        display: flex;
        min-width: 0;
        grid-column: 1 / 4;
        grid-row: 4;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-top: 8px;
        border-top: 1px solid var(--ca-line);
        color: var(--ca-subtle);
        font-size: 8px;
      }

      .ca-skill-market-stats {
        display: flex;
        min-width: 0;
        flex-wrap: wrap;
        gap: 10px;
      }

      .ca-skill-market-trailing {
        display: flex;
        min-width: 0;
        align-items: center;
        gap: 8px;
      }

      .ca-skill-market-stats span {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }

      .ca-skill-market-feedback {
        overflow: hidden;
        max-width: 58%;
        color: var(--ca-muted);
        text-align: right;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-market-feedback[data-tone="success"] {
        color: var(--ca-ok);
      }

      .ca-skill-market-feedback[data-tone="error"] {
        color: var(--ca-danger);
      }

      .ca-skill-market-meta-copy [data-skill-market-notice="true"] {
        color: var(--ca-warn);
      }

      body[data-ds-dark-theme] .ca-dialog.ca-skill-market-dialog {
        --ca-text: #f4f6f9;
        --ca-muted: #b8bec8;
        --ca-subtle: #969daa;
        --ca-line: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.12);
        background:
          linear-gradient(
            180deg,
            rgba(31, 36, 45, 0.8),
            rgba(22, 27, 35, 0.9)
          );
        box-shadow:
          0 34px 90px rgba(0, 0, 0, 0.5),
          inset 0 1px 0 rgba(255, 255, 255, 0.14);
      }

      body[data-ds-dark-theme] .ca-skill-market-dialog .ca-dialog-header,
      body[data-ds-dark-theme] .ca-skill-market-top {
        border-color: rgba(255, 255, 255, 0.07);
        background: rgba(255, 255, 255, 0.018);
      }

      body[data-ds-dark-theme] .ca-skill-market-hero {
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.075),
            rgba(255, 255, 255, 0.035)
          );
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09);
      }

      body[data-ds-dark-theme] .ca-skill-market-card {
        border-color: rgba(255, 255, 255, 0.11);
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.07),
            rgba(255, 255, 255, 0.032)
          );
        box-shadow:
          inset 0 1px 0 rgba(255, 255, 255, 0.075),
          0 1px 2px rgba(0, 0, 0, 0.16);
      }

      body[data-ds-dark-theme] .ca-skill-market-card:hover {
        border-color: rgba(255, 255, 255, 0.19);
        background:
          linear-gradient(
            180deg,
            rgba(255, 255, 255, 0.095),
            rgba(255, 255, 255, 0.045)
          );
      }

      body[data-ds-dark-theme] .ca-skill-market-source-tabs,
      body[data-ds-dark-theme] .ca-skill-market-refresh,
      body[data-ds-dark-theme] .ca-skill-market-search-row .ca-search {
        border-color: rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.045);
      }

      body[data-ds-dark-theme] .ca-skill-market-source-tabs button[aria-pressed="true"] {
        background: rgba(255, 255, 255, 0.13);
      }

      .ca-skill-market-state {
        display: grid;
        min-height: 270px;
        place-items: center;
        padding: 30px;
        border: 1px dashed var(--ca-line-strong);
        border-radius: 8px;
        color: var(--ca-muted);
        background: color-mix(in srgb, var(--ca-surface) 50%, transparent);
        text-align: center;
      }

      .ca-skill-market-state > div {
        display: grid;
        max-width: 380px;
        justify-items: center;
        gap: 8px;
      }

      .ca-skill-market-state svg {
        color: var(--ca-subtle);
      }

      .ca-skill-market-state strong {
        color: var(--ca-text);
        font-size: 12px;
      }

      .ca-skill-market-state span {
        font-size: 10px;
        line-height: 1.6;
      }

      .ca-skill-choice-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 9px;
      }

      .ca-skill-choice {
        display: grid;
        min-height: 118px;
        align-content: start;
        gap: 7px;
        padding: 13px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-text);
        background: var(--ca-surface);
        text-align: left;
        font: inherit;
        cursor: pointer;
      }

      .ca-skill-choice:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface-hover);
      }

      .ca-skill-add-dialog {
        width: min(680px, 100%);
      }

      .ca-skill-add-dialog .ca-skill-choice {
        min-height: 142px;
        padding: 17px;
        border-color: color-mix(in srgb, var(--ca-line) 78%, transparent);
        border-radius: 12px;
        background:
          linear-gradient(
            180deg,
            color-mix(in srgb, var(--ca-surface) 70%, transparent),
            color-mix(in srgb, var(--ca-bg) 92%, transparent)
          );
      }

      .ca-skill-add-dialog .ca-skill-choice > strong {
        font-size: 13px;
        font-weight: 680;
      }

      .ca-skill-add-dialog .ca-skill-choice > span:last-child {
        color: var(--ca-muted);
        font-size: 11px;
        line-height: 1.6;
      }

      .ca-skill-add-dialog .ca-skill-choice-icon {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        color: var(--ca-accent);
        background: color-mix(in srgb, var(--ca-accent) 11%, transparent);
      }

      .ca-skill-choice-icon {
        display: grid;
        width: 32px;
        height: 32px;
        place-items: center;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        background: var(--ca-bg);
      }

      .ca-skill-choice strong {
        font-size: 12px;
      }

      .ca-skill-choice span:last-child {
        color: var(--ca-muted);
        font-size: 10px;
        line-height: 1.55;
      }

      .ca-skill-form {
        display: grid;
        gap: 12px;
      }

      .ca-skill-form-row {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .ca-skill-theme-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 14px;
      }

      .ca-skill-toolbar-v2 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin-top: 18px;
      }

      .ca-skill-search-row {
        display: flex;
        min-width: 240px;
        flex: 1 1 360px;
        align-items: center;
      }

      .ca-skill-search-row .ca-search {
        width: 100%;
        max-width: 420px;
      }

      .ca-skill-toolbar-v2 .ca-skill-theme-row {
        max-width: 720px;
        justify-content: flex-end;
        margin-top: 0;
      }

      .ca-skill-toolbar-v2 .ca-chip {
        height: 28px;
        padding: 0 10px;
        border-color: transparent;
        border-radius: 7px;
        background: color-mix(in srgb, var(--ca-surface) 80%, transparent);
      }

      .ca-skill-toolbar-v2 .ca-chip[aria-pressed="true"] {
        border-color: color-mix(in srgb, var(--ca-accent) 22%, var(--ca-line));
        background: var(--ca-accent-soft);
      }

      .ca-skill-field {
        display: grid;
        gap: 6px;
      }

      .ca-skill-field > span {
        color: var(--ca-text);
        font-size: 10px;
        font-weight: 650;
      }

      .ca-skill-field small {
        color: var(--ca-subtle);
        font-size: 9px;
        line-height: 1.45;
      }

      .ca-skill-field input[type="text"],
      .ca-skill-field textarea {
        width: 100%;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        outline: 0;
        color: var(--ca-text);
        background: var(--ca-bg);
        font: inherit;
        font-size: 11px;
      }

      .ca-skill-field input[type="text"] {
        height: 34px;
        padding: 0 10px;
      }

      .ca-skill-field textarea {
        min-height: 82px;
        resize: vertical;
        padding: 9px 10px;
        line-height: 1.58;
      }

      .ca-skill-field textarea[data-size="large"] {
        min-height: 148px;
      }

      .ca-skill-field input:focus,
      .ca-skill-field textarea:focus {
        border-color: color-mix(in srgb, var(--ca-accent) 55%, var(--ca-line));
        box-shadow: 0 0 0 3px var(--ca-accent-soft);
      }

      .ca-skill-toggles {
        display: flex;
        flex-wrap: wrap;
        gap: 9px;
      }

      .ca-skill-toggle {
        display: inline-flex;
        min-height: 34px;
        align-items: center;
        gap: 8px;
        padding: 0 10px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 10px;
        font-weight: 600;
        cursor: pointer;
      }

      .ca-skill-toggle input {
        width: 14px;
        height: 14px;
        margin: 0;
        accent-color: var(--ca-accent);
      }

      .ca-skill-dialog-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
      }

      .ca-overlay-root {
        position: fixed;
        z-index: 80;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 24px;
        pointer-events: none;
      }

      .ca-dialog-backdrop {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 24px;
        background: rgba(13, 18, 26, 0.36);
        backdrop-filter: blur(2px);
        pointer-events: auto;
      }

      .ca-dialog {
        display: grid;
        width: min(460px, 100%);
        max-height: min(720px, calc(100vh - 48px));
        overflow: auto;
        gap: 16px;
        padding: 20px;
        border: 1px solid var(--ca-line-strong);
        border-radius: 8px;
        color: var(--ca-text);
        background: var(--ca-bg);
        box-shadow: 0 24px 70px rgba(10, 15, 24, 0.24);
        pointer-events: auto;
      }

      .ca-dialog-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }

      .ca-dialog-title {
        display: grid;
        gap: 5px;
      }

      .ca-dialog-title h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 18px;
        font-weight: 700;
        line-height: 1.35;
        letter-spacing: 0;
      }

      .ca-dialog-title p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.6;
      }

      .ca-dialog-list {
        display: grid;
        gap: 0;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
      }

      .ca-dialog-row {
        display: grid;
        grid-template-columns: 94px minmax(0, 1fr);
        gap: 12px;
        padding: 10px 12px;
        border-bottom: 1px solid var(--ca-line);
        font-size: 11px;
        line-height: 1.55;
      }

      .ca-dialog-row:last-child {
        border-bottom: 0;
      }

      .ca-dialog-row span {
        color: var(--ca-subtle);
      }

      .ca-dialog-row strong,
      .ca-dialog-row code {
        overflow-wrap: anywhere;
        color: var(--ca-text);
        font-weight: 600;
      }

      .ca-dialog-row code {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 10px;
      }

      .ca-dialog-note {
        margin: 0;
        padding: 10px 12px;
        border: 1px solid color-mix(in srgb, var(--ca-warn) 34%, var(--ca-line));
        border-radius: 6px;
        color: var(--ca-warn);
        background: var(--ca-warn-soft);
        font-size: 10px;
        line-height: 1.55;
      }

      .ca-dialog-footer {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }

      .ca-dialog-button {
        display: inline-flex;
        height: 34px;
        align-items: center;
        justify-content: center;
        padding: 0 13px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font: inherit;
        font-size: 11px;
        font-weight: 650;
        cursor: pointer;
      }

      .ca-dialog-button:hover {
        background: var(--ca-surface);
      }

      .ca-dialog-button[data-variant="primary"] {
        color: #fff;
        border-color: var(--ca-accent);
        background: var(--ca-accent);
      }

      .ca-dialog-button:disabled {
        color: var(--ca-subtle);
        border-color: var(--ca-line);
        background: var(--ca-surface);
        cursor: default;
      }

      .ca-dialog-result {
        display: grid;
        gap: 7px;
        padding: 12px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-muted);
        background: var(--ca-surface);
        font-size: 11px;
        line-height: 1.6;
      }

      .ca-dialog-result strong {
        color: var(--ca-text);
      }

      .ca-dialog-result span {
        overflow-wrap: anywhere;
        white-space: pre-wrap;
      }

      .ca-dialog-result[data-tone="success"] {
        border-color: color-mix(in srgb, var(--ca-ok) 36%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-dialog-result[data-tone="error"] {
        border-color: color-mix(in srgb, var(--ca-danger) 36%, var(--ca-line));
        background: var(--ca-danger-soft);
      }

      /* The model menu's native detail pane is 240px wide. CoreAgent expands
         only its own provider pane so the provider rail and model list read
         as one deliberate two-column selector. */
      [data-model-menu]:has(.ca-provider-models) {
        width: min(560px, calc(100vw - 24px));
        max-width: min(560px, calc(100vw - 24px));
        max-height: min(470px, calc(100dvh - 96px));
      }

      .ca-provider-models {
        display: grid;
        min-height: 330px;
        grid-template-columns: 176px minmax(0, 1fr);
        gap: 1px;
        overflow: hidden;
        border: 1px solid var(--ca-line);
        border-radius: 9px;
        background: var(--ca-line);
      }

      .ca-provider-models-nav {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 3px;
        padding: 10px 8px;
        background: var(--ca-surface);
        overflow-y: auto;
      }

      .ca-provider-models-label {
        padding: 2px 8px 7px;
        color: var(--ca-subtle);
        font-size: 10px;
        font-weight: 650;
        letter-spacing: 0;
      }

      .ca-provider-models-provider {
        display: flex;
        min-height: 34px;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 8px;
        border: 0;
        border-radius: 6px;
        color: var(--ca-muted);
        background: transparent;
        text-align: left;
        font: inherit;
        font-size: 11px;
        cursor: pointer;
      }

      .ca-provider-models-provider:hover {
        color: var(--ca-text);
        background: var(--ca-surface-hover);
      }

      .ca-provider-models-provider[data-active="true"] {
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
        font-weight: 650;
      }

      .ca-provider-models-provider span:first-child {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-provider-models-provider span:last-child {
        display: inline-grid;
        min-width: 18px;
        height: 18px;
        place-items: center;
        border-radius: 999px;
        background: color-mix(in srgb, currentColor 9%, transparent);
        font-size: 9px;
      }

      .ca-provider-models-main {
        display: flex;
        min-width: 0;
        flex-direction: column;
        padding: 9px 8px 8px;
        background: var(--ca-bg);
      }

      .ca-provider-models-search {
        display: flex;
        height: 31px;
        align-items: center;
        gap: 7px;
        padding: 0 9px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-subtle);
        background: var(--ca-surface);
      }

      .ca-provider-models-search input {
        width: 100%;
        min-width: 0;
        border: 0;
        outline: 0;
        color: var(--ca-text);
        background: transparent;
        font: inherit;
        font-size: 11px;
      }

      .ca-provider-models-list {
        display: flex;
        min-height: 0;
        flex: 1;
        flex-direction: column;
        gap: 2px;
        margin-top: 7px;
        overflow-y: auto;
      }

      .ca-provider-models-model {
        display: flex;
        min-height: 41px;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 7px 9px;
        border: 0;
        border-radius: 6px;
        color: var(--ca-text);
        background: transparent;
        text-align: left;
        font: inherit;
        cursor: pointer;
      }

      .ca-provider-models-model:hover {
        background: var(--ca-surface-hover);
      }

      .ca-provider-models-model[data-selected="true"] {
        background: var(--ca-accent-soft);
      }

      .ca-provider-models-model:disabled {
        opacity: 0.55;
        cursor: default;
      }

      .ca-provider-models-copy {
        display: grid;
        min-width: 0;
        gap: 2px;
      }

      .ca-provider-models-copy strong,
      .ca-provider-models-copy small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-provider-models-copy strong {
        font-size: 12px;
        font-weight: 600;
      }

      .ca-provider-models-copy small {
        color: var(--ca-muted);
        font-size: 10px;
      }

      .ca-provider-models-empty {
        padding: 12px 8px;
        color: var(--ca-subtle);
        font-size: 11px;
      }

      .ca-model-provider-entry {
        display: flex;
        width: 100%;
        min-height: 34px;
        align-items: center;
        gap: 7px;
        padding: 5px 8px;
        border: 0;
        border-radius: 6px;
        color: var(--ca-text);
        background: transparent;
        text-align: left;
        font: inherit;
        font-size: 11px;
        cursor: pointer;
      }

      .ca-model-provider-entry:hover {
        background: var(--ca-surface-hover);
      }


      .ca-skill-picker {
        width: min(620px, calc(100vw - 32px));
        max-height: min(680px, calc(100vh - 40px));
      }

      .ca-skill-picker-list {
        display: grid;
        max-height: 430px;
        gap: 5px;
        overflow-y: auto;
      }

      .ca-skill-picker-row {
        display: grid;
        grid-template-columns: 36px minmax(0, 1fr) auto;
        align-items: center;
        gap: 11px;
        padding: 9px;
        border: 1px solid var(--ca-line);
        border-radius: 7px;
        color: var(--ca-text);
        background: var(--ca-surface);
        text-align: left;
        font: inherit;
        cursor: pointer;
      }

      .ca-skill-picker-row:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface-hover);
      }

      .ca-skill-picker-icon {
        display: grid;
        width: 36px;
        height: 36px;
        place-items: center;
        border-radius: 8px;
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
      }

      .ca-skill-picker-copy {
        display: grid;
        min-width: 0;
        gap: 2px;
      }

      .ca-skill-picker-copy strong,
      .ca-skill-picker-copy span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-skill-picker-copy strong {
        font-size: 12px;
      }

      .ca-skill-picker-copy span {
        color: var(--ca-muted);
        font-size: 10px;
      }

      .ca-skill-picker-row code {
        padding: 3px 6px;
        border-radius: 5px;
        color: var(--ca-muted);
        background: var(--ca-bg);
        font-size: 10px;
      }


      @media (max-width: 620px) {
        [data-model-menu]:has(.ca-provider-models) {
          width: calc(100vw - 24px);
        }
        .ca-provider-models {
          grid-template-columns: 126px minmax(0, 1fr);
        }
      }

      .ca-free-models {
        display: grid;
        width: 100%;
        max-width: 720px;
        gap: 18px;
        color: var(--ca-text);
      }

      .ca-free-models-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 20px;
      }

      .ca-free-models-title {
        display: grid;
        gap: 6px;
      }

      .ca-free-models-title h2 {
        margin: 0;
        color: var(--ca-text);
        font-size: 16px;
        font-weight: 680;
        line-height: 1.4;
      }

      .ca-free-models-title p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 12px;
        line-height: 1.6;
      }

      .ca-free-model-card {
        display: grid;
        gap: 16px;
        padding: 16px;
        border: 1px solid var(--ca-line);
        border-radius: 8px;
        background: var(--ca-surface);
      }

      .ca-free-model-identity {
        display: grid;
        grid-template-columns: 46px minmax(0, 1fr) auto;
        align-items: center;
        gap: 12px;
      }

      .ca-free-model-icon {
        display: grid;
        width: 46px;
        height: 46px;
        place-items: center;
        border-radius: 8px;
        color: var(--ca-accent);
        background: var(--ca-accent-soft);
      }

      .ca-free-model-name {
        display: grid;
        min-width: 0;
        gap: 3px;
      }

      .ca-free-model-name strong {
        color: var(--ca-text);
        font-size: 14px;
        font-weight: 680;
        line-height: 1.4;
      }

      .ca-free-model-name code {
        overflow: hidden;
        color: var(--ca-muted);
        font-family: var(--ds-font-family-code, ui-monospace, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-free-model-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }

      .ca-free-model-fact {
        display: grid;
        min-width: 0;
        gap: 4px;
        padding: 10px 11px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        background: var(--ca-bg);
      }

      .ca-free-model-fact span {
        color: var(--ca-subtle);
        font-size: 10px;
        font-weight: 620;
      }

      .ca-free-model-fact strong {
        overflow: hidden;
        color: var(--ca-text);
        font-size: 12px;
        font-weight: 640;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ca-free-model-warning {
        display: grid;
        gap: 7px;
        padding: 12px 13px;
        border: 1px solid color-mix(in srgb, var(--ca-warn) 34%, var(--ca-line));
        border-radius: 7px;
        color: var(--ca-muted);
        background: var(--ca-warn-soft);
        font-size: 11px;
        line-height: 1.6;
      }

      .ca-free-model-warning strong {
        color: var(--ca-warn);
        font-size: 12px;
      }

      .ca-free-model-warning ul {
        display: grid;
        gap: 4px;
        margin: 0;
        padding-left: 17px;
      }

      .ca-free-model-confirm {
        display: grid;
        gap: 10px;
        padding: 12px 13px;
        border: 1px solid color-mix(in srgb, var(--ca-danger) 38%, var(--ca-line));
        border-radius: 7px;
        background: var(--ca-danger-soft);
      }

      .ca-free-model-confirm strong {
        color: var(--ca-danger);
        font-size: 12px;
      }

      .ca-free-model-confirm p {
        margin: 0;
        color: var(--ca-muted);
        font-size: 11px;
        line-height: 1.6;
      }

      .ca-free-model-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        flex-wrap: wrap;
      }

      .ca-free-model-link,
      .ca-free-model-button {
        display: inline-flex;
        min-height: 34px;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 0 12px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-text);
        background: var(--ca-bg);
        font: inherit;
        font-size: 12px;
        font-weight: 630;
        line-height: 1.25;
        text-decoration: none;
        cursor: pointer;
      }

      .ca-free-model-link:hover,
      .ca-free-model-button:hover {
        border-color: var(--ca-line-strong);
        background: var(--ca-surface-hover);
      }

      .ca-free-model-button[data-variant="primary"] {
        color: #fff;
        border-color: var(--ca-accent);
        background: var(--ca-accent);
      }

      .ca-free-model-button[data-variant="danger"] {
        color: #fff;
        border-color: var(--ca-danger);
        background: var(--ca-danger);
      }

      .ca-free-model-button:disabled {
        opacity: 0.55;
        cursor: default;
      }

      .ca-free-model-result {
        margin: 0;
        padding: 10px 12px;
        border: 1px solid var(--ca-line);
        border-radius: 6px;
        color: var(--ca-muted);
        background: var(--ca-bg);
        font-size: 11px;
        line-height: 1.6;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
      }

      .ca-free-model-result[data-tone="success"] {
        color: var(--ca-ok);
        border-color: color-mix(in srgb, var(--ca-ok) 35%, var(--ca-line));
        background: var(--ca-ok-soft);
      }

      .ca-free-model-result[data-tone="error"] {
        color: var(--ca-danger);
        border-color: color-mix(in srgb, var(--ca-danger) 35%, var(--ca-line));
        background: var(--ca-danger-soft);
      }

      @media (max-width: 860px) {
        .ca-collection-grid,
        .ca-skill-recommend-grid,
        .ca-skill-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .ca-detail-head {
          grid-template-columns: 48px minmax(0, 1fr);
        }

        .ca-detail-actions {
          grid-column: 1 / 3;
          justify-content: flex-start;
        }
      }

      @media (max-width: 620px) {
        .ca-template-grid {
          grid-template-columns: 1fr;
        }

        .ca-collection-grid,
        .ca-skill-recommend-grid,
        .ca-skill-grid {
          grid-template-columns: 1fr;
        }

        .ca-extension-header,
        .ca-collection-toolbar {
          align-items: stretch;
          flex-direction: column;
        }

        .ca-header-actions {
          align-items: flex-start;
          flex-wrap: wrap;
        }

        .ca-collection-toolbar .ca-search {
          min-width: 0;
        }

        .ca-skill-toolbar,
        .ca-skill-toolbar-v2,
        .ca-skill-filter-bar {
          align-items: stretch;
          flex-direction: column;
        }

        .ca-skill-toolbar-v2 .ca-skill-theme-row {
          justify-content: flex-start;
        }

        .ca-skill-toolbar-actions {
          width: 100%;
        }

        .ca-skill-market-trigger,
        .ca-skill-toolbar-actions .ca-add-menu {
          flex: 1;
        }

        .ca-add-menu,
        .ca-add-menu-trigger {
          width: 100%;
        }

        .ca-add-menu-popover {
          right: auto;
          left: 0;
          width: 100%;
        }

        .ca-skill-choice-grid,
        .ca-skill-form-row {
          grid-template-columns: 1fr;
        }

        .ca-skill-market-dialog {
          height: calc(100vh - 24px);
        }

        .ca-skill-market-dialog .ca-dialog-header,
        .ca-skill-market-top {
          padding-right: 16px;
          padding-left: 16px;
        }

        .ca-skill-market-results {
          padding-right: 16px;
          padding-left: 16px;
        }

        .ca-skill-market-grid {
          grid-template-columns: 1fr;
        }

        .ca-skill-market-hero {
          align-items: flex-start;
        }

        .ca-skill-market-hero-count {
          display: none;
        }

        .ca-skill-market-meta {
          align-items: stretch;
        }

        .ca-skill-market-sort {
          margin-left: 0;
          padding-left: 0;
          border-left: 0;
        }

        .ca-plugin-gallery {
          grid-template-columns: 1fr;
        }

        .ca-plugin-preview:first-child:nth-last-child(odd) {
          grid-column: auto;
        }

        .ca-free-model-grid {
          grid-template-columns: 1fr;
        }

        .ca-detail-summary {
          grid-template-columns: 1fr;
        }

        .ca-dialog-row {
          grid-template-columns: 76px minmax(0, 1fr);
        }
      }
    `;

    function useDarkTheme() {
      const read = () =>
        typeof document !== "undefined" &&
        document.body.hasAttribute(DARK_THEME_ATTRIBUTE);
      const [dark, setDark] = useState(read);

      useEffect(() => {
        if (typeof document === "undefined") return undefined;
        const root = document.documentElement;
        const body = document.body;
        const sync = () => setDark(read());
        const observer = new MutationObserver(sync);
        observer.observe(root, {
          attributes: true,
          attributeFilter: ["class", "style", DARK_THEME_ATTRIBUTE],
        });
        observer.observe(body, {
          attributes: true,
          attributeFilter: ["class", "style", DARK_THEME_ATTRIBUTE],
        });
        sync();
        return () => observer.disconnect();
      }, []);

      return dark;
    }

    function CoreAgentMark({ size = 24, className, surface = "sidebar" }) {
      const dark = useDarkTheme();
      const logoSize = Number.isFinite(size) ? size : 24;
      return jsx("img", {
        src: dark ? DARK_LOGO : LIGHT_LOGO,
        width: logoSize,
        height: logoSize,
        className,
        alt: surface === "hero" ? "CoreAgent" : "",
        draggable: false,
        "data-coreagent-brand": `${surface}-mark`,
        style: {
          width: `${logoSize}px`,
          height: `${logoSize}px`,
          objectFit: "contain",
          borderRadius: `${Math.max(6, Math.round(logoSize * 0.24))}px`,
          display: "block",
          flex: "none",
        },
      });
    }

    function CoreAgentName() {
      return jsx(
        "span",
        {
          "data-coreagent-brand": "sidebar-name",
          children: "CoreAgent",
          style: {
            letterSpacing: "0",
            whiteSpace: "nowrap",
            fontWeight: 650,
          },
        },
      );
    }

    function iconChildren(kind) {
      switch (kind) {
        case "document":
          return [
            jsx("path", {
              key: "a",
              d: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z",
            }),
            jsx("path", { key: "b", d: "M14 3v5h5" }),
            jsx("path", { key: "c", d: "M9 13h6M9 17h5" }),
          ];
        case "data":
          return [
            jsx("rect", { key: "a", x: "3", y: "4", width: "18", height: "16", rx: "2" }),
            jsx("path", { key: "b", d: "M3 10h18M9 10v10M15 10v10" }),
            jsx("path", { key: "c", d: "M6.5 7h.01M11.5 7h.01" }),
          ];
        case "presentation":
          return [
            jsx("rect", { key: "a", x: "3", y: "4", width: "18", height: "13", rx: "2" }),
            jsx("path", { key: "b", d: "M8 21l4-4 4 4" }),
            jsx("path", { key: "c", d: "M8 9h8M8 13h5" }),
          ];
        case "research":
          return [
            jsx("circle", { key: "a", cx: "11", cy: "11", r: "7" }),
            jsx("path", { key: "b", d: "m20 20-4-4" }),
            jsx("path", { key: "c", d: "M8 11h6M11 8v6" }),
          ];
        case "engineering":
          return [
            jsx("path", { key: "a", d: "m8 9-3 3 3 3M16 9l3 3-3 3" }),
            jsx("path", { key: "b", d: "m14 5-4 14" }),
          ];
        case "plugins":
          return [
            jsx("path", { key: "a", d: "M9 7V4M15 7V4M7 7h10v4a5 5 0 0 1-10 0Z" }),
            jsx("path", { key: "b", d: "M12 16v4M9 20h6" }),
          ];
        case "clock":
          return [
            jsx("circle", { key: "a", cx: "12", cy: "12", r: "8" }),
            jsx("path", { key: "b", d: "M12 8v4l3 2" }),
          ];
        case "message":
          return [
            jsx("path", {
              key: "a",
              d: "M20 15a3 3 0 0 1-3 3H9l-5 3v-6a3 3 0 0 1-1-2.2V7a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3Z",
            }),
            jsx("path", { key: "b", d: "M8 10h8M8 14h5" }),
          ];
        case "search":
          return [
            jsx("circle", { key: "a", cx: "11", cy: "11", r: "6.5" }),
            jsx("path", { key: "b", d: "m16 16 4 4" }),
          ];
        case "arrow":
          return [
            jsx("path", { key: "a", d: "M5 12h14" }),
            jsx("path", { key: "b", d: "m14 7 5 5-5 5" }),
          ];
        case "chevron":
          return [jsx("path", { key: "a", d: "m9 18 6-6-6-6" })];
        case "close":
          return [
            jsx("path", { key: "a", d: "m7 7 10 10M17 7 7 17" }),
          ];
        case "sparkles":
          return [
            jsx("path", {
              key: "a",
              d: "m12 3 1.15 3.35L16.5 7.5l-3.35 1.15L12 12l-1.15-3.35L7.5 7.5l3.35-1.15Z",
            }),
            jsx("path", {
              key: "b",
              d: "m18.5 13 .75 2.25 2.25.75-2.25.75L18.5 19l-.75-2.25L15.5 16l2.25-.75Z",
            }),
            jsx("path", {
              key: "c",
              d: "m5 14 .7 2.3L8 17l-2.3.7L5 20l-.7-2.3L2 17l2.3-.7Z",
            }),
          ];
        case "market":
          return [
            jsx("path", {
              key: "a",
              d: "M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9",
            }),
            jsx("path", {
              key: "b",
              d: "M3 5h18l-1 5a3 3 0 0 1-5 1 3 3 0 0 1-6 0 3 3 0 0 1-5-1Z",
            }),
            jsx("path", { key: "c", d: "M9 20v-5h6v5" }),
          ];
        case "skills":
          return [
            jsx("path", {
              key: "a",
              d: "M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5Z",
            }),
            jsx("path", { key: "b", d: "M5 4.5v14" }),
            jsx("path", { key: "c", d: "M9 7h6M9 11h6M9 15h4" }),
          ];
        case "experts":
          return [
            jsx("circle", { key: "a", cx: "12", cy: "7", r: "3.2" }),
            jsx("path", { key: "b", d: "M5 20a7 7 0 0 1 14 0" }),
            jsx("path", { key: "c", d: "m18 4 .55 1.45L20 6l-1.45.55L18 8l-.55-1.45L16 6l1.45-.55Z" }),
          ];
        case "connectors":
          return [
            jsx("path", { key: "a", d: "M9 7V4M15 7V4" }),
            jsx("path", { key: "b", d: "M7 7h10v3.5a5 5 0 0 1-10 0Z" }),
            jsx("path", { key: "c", d: "M12 15.5V20M9 20h6" }),
          ];
        case "copy":
          return [
            jsx("rect", { key: "a", x: "8", y: "8", width: "12", height: "12", rx: "2" }),
            jsx("path", { key: "b", d: "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" }),
          ];
        case "star":
          return [
            jsx("path", {
              key: "a",
              d: "m12 3 2.7 5.5 6 .9-4.35 4.25 1.03 6L12 16.8l-5.38 2.85 1.03-6L3.3 9.4l6-.9Z",
            }),
          ];
        case "trash":
          return [
            jsx("path", { key: "a", d: "M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14" }),
            jsx("path", { key: "b", d: "M10 11v6M14 11v6" }),
          ];
        case "shield":
          return [
            jsx("path", {
              key: "a",
              d: "M12 3 5 6v5c0 4.5 2.8 8 7 10 4.2-2 7-5.5 7-10V6Z",
            }),
            jsx("path", { key: "b", d: "m9 12 2 2 4-4" }),
          ];
        case "key":
          return [
            jsx("circle", { key: "a", cx: "8", cy: "15", r: "4" }),
            jsx("path", { key: "b", d: "m11 12 9-9" }),
            jsx("path", { key: "c", d: "m16 7 3 3M18 5l3 3" }),
          ];
        case "download":
          return [
            jsx("path", { key: "a", d: "M12 3v12" }),
            jsx("path", { key: "b", d: "m7 10 5 5 5-5" }),
            jsx("path", { key: "c", d: "M5 21h14" }),
          ];
        case "upload":
          return [
            jsx("path", { key: "a", d: "M12 17V5" }),
            jsx("path", { key: "b", d: "m7 10 5-5 5 5" }),
            jsx("path", { key: "c", d: "M5 21h14" }),
          ];
        case "plus":
          return [
            jsx("path", { key: "a", d: "M12 5v14M5 12h14" }),
          ];
        case "folder":
          return [
            jsx("path", {
              key: "a",
              d: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
            }),
          ];
        case "edit":
          return [
            jsx("path", {
              key: "a",
              d: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z",
            }),
          ];
        case "refresh":
          return [
            jsx("path", { key: "a", d: "M20 7v5h-5" }),
            jsx("path", { key: "b", d: "M4 17v-5h5" }),
            jsx("path", {
              key: "c",
              d: "M6.1 8.2A7 7 0 0 1 18.5 7M17.9 15.8A7 7 0 0 1 5.5 17",
            }),
          ];
        case "back":
          return [
            jsx("path", { key: "a", d: "M19 12H5" }),
            jsx("path", { key: "b", d: "m10 7-5 5 5 5" }),
          ];
        case "check":
          return [jsx("path", { key: "a", d: "m5 12 4 4L19 6" })];
        case "info":
          return [
            jsx("circle", { key: "a", cx: "12", cy: "12", r: "9" }),
            jsx("path", { key: "b", d: "M12 11v5M12 8h.01" }),
          ];
        case "attach":
          return [
            jsx("path", {
              key: "a",
              d: "m20.5 11.5-8.4 8.4a6 6 0 0 1-8.5-8.5l8.7-8.7a4 4 0 0 1 5.7 5.7l-8.6 8.6a2 2 0 0 1-2.8-2.8l7.9-7.9",
            }),
          ];
        case "sliders":
          return [
            jsx("path", { key: "a", d: "M4 7h10M18 7h2M4 17h4M12 17h8" }),
            jsx("circle", { key: "b", cx: "16", cy: "7", r: "2" }),
            jsx("circle", { key: "c", cx: "10", cy: "17", r: "2" }),
          ];
        default:
          return [];
      }
    }

    function Icon({ kind, size = 18, className, strokeWidth = 1.8 }) {
      return jsx(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          className,
          "aria-hidden": "true",
          focusable: "false",
        },
        iconChildren(kind),
      );
    }

    const directoryImageCache = new Map();

    function useDirectoryImage(value) {
      const [source, setSource] = useState(
        typeof value === "string" && /^data:/.test(value) ? value : null,
      );
      const [failed, setFailed] = useState(false);
      useEffect(() => {
        setFailed(false);
        if (typeof value !== "string" || value === "") {
          setSource(null);
          return;
        }
        if (/^data:/.test(value)) {
          setSource(value);
          return;
        }
        const cached = directoryImageCache.get(value);
        if (cached !== undefined) {
          setSource(cached);
          return;
        }
        setSource(null);
        let cancelled = false;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        const request = /^asset:connector\//.test(value)
          ? bridge?.readConnectorAsset?.(value)
          : /^asset:expert\//.test(value)
            ? bridge?.readExpertAvatar?.(value)
            : /^https:\/\//.test(value)
              ? bridge?.cacheRemoteImage?.(value)
              : null;
        if (request === null || request === undefined) {
          setFailed(true);
          return;
        }
        request
          .then((result) => {
            if (cancelled) return;
            if (result?.ok && typeof result.dataUrl === "string") {
              directoryImageCache.set(value, result.dataUrl);
              setSource(result.dataUrl);
            } else {
              setFailed(true);
            }
          })
          .catch(() => {
            if (!cancelled) setFailed(true);
          });
        return () => {
          cancelled = true;
        };
      }, [value]);
      return { source, failed };
    }

    function DirectoryIcon({
      kind,
      color = "blue",
      avatar,
      size = 42,
      contain = false,
    }) {
      const { source, failed } = useDirectoryImage(avatar);
      if (source !== null && !failed) {
        return jsx("span", {
          className: "ca-directory-logo ca-directory-logo-image",
          "data-tone": color,
          "data-contain": contain ? "true" : "false",
          style: { width: `${size}px`, height: `${size}px` },
          children: jsx("img", {
            src: source,
            alt: "",
            decoding: "async",
            referrerPolicy: "no-referrer",
          }),
        });
      }
      return jsx("span", {
        className: "ca-directory-logo",
        "data-tone": color,
        style: { width: `${size}px`, height: `${size}px` },
        children: jsx(Icon, { kind, size: Math.round(size * 0.46) }),
      });
    }

    function CapabilitiesIcon({ size = 20, active = false }) {
      return jsx(
        "span",
        {
          "data-coreagent-panel-icon": PANEL_ID,
          "data-active": active ? "true" : "false",
          style: {
            display: "grid",
            width: `${size}px`,
            height: `${size}px`,
            placeItems: "center",
            color: "currentColor",
          },
        },
        jsx(Icon, { kind: "sparkles", size, strokeWidth: 1.75 }),
      );
    }

    function CollectionPanelIcon({ id, kind, size = 20, active = false }) {
      return jsx(
        "span",
        {
          "data-coreagent-panel-icon": id,
          "data-active": active ? "true" : "false",
          style: {
            display: "grid",
            width: `${size}px`,
            height: `${size}px`,
            placeItems: "center",
            color: "currentColor",
          },
        },
        jsx(Icon, { kind, size, strokeWidth: 1.75 }),
      );
    }

    function MarketIcon(props) {
      return jsx(CollectionPanelIcon, { ...props, id: PANEL_ID_MARKET, kind: "market" });
    }

    function CoreAgentStyles() {
      return [
        jsx("style", {
          key: "capabilities",
          "data-coreagent-styles": "capabilities",
          children: STYLES,
        }),
        jsx("style", {
          key: "collections",
          "data-coreagent-styles": "collections",
          children: COLLECTION_STYLES,
        }),
      ];
    }

    function RouteButton({ kind, title, detail, onClick }) {
      return jsx(
        "button",
        {
          type: "button",
          className: "ca-route",
          onClick,
        },
        [
          jsx("span", { key: "icon", className: "ca-route-icon" }, jsx(Icon, { kind, size: 19 })),
          jsx("span", { key: "copy", className: "ca-route-copy" }, [
            jsx("strong", { key: "title", children: title }),
            jsx("span", { key: "detail", children: detail }),
          ]),
          jsx("span", { key: "arrow", className: "ca-route-arrow" }, jsx(Icon, { kind: "chevron", size: 15 })),
        ],
      );
    }

    function TaskCard({ task, index, onUse }) {
      return jsx(
        "button",
        {
          type: "button",
          className: "ca-task-card",
          "data-tone": task.kind,
          "data-task-id": task.id,
          onClick: () => onUse(task.prompt),
          "aria-label": `使用${task.title}模板`,
        },
        [
          jsx("span", { key: "icon", className: "ca-task-icon" }, jsx(Icon, { kind: task.kind, size: 20 })),
          jsx("span", { key: "title", className: "ca-task-title", children: task.title }),
          jsx("span", { key: "copy", className: "ca-task-copy", children: task.description }),
          jsx("span", { key: "arrow", className: "ca-task-arrow" }, jsx(Icon, { kind: "arrow", size: 16 })),
          jsx("span", { key: "footer", className: "ca-task-footer", children: task.categoryLabel }),
          jsx("span", {
            key: "index",
            style: {
              position: "absolute",
              right: "16px",
              bottom: "14px",
              color: "var(--ca-subtle)",
              fontSize: "9px",
              fontVariantNumeric: "tabular-nums",
            },
            children: String(index + 1).padStart(2, "0"),
          }),
        ],
      );
    }

    function CapabilitiesPage({ startTask, openPanel }) {
      const [query, setQuery] = useState("");
      const [category, setCategory] = useState("all");
      const normalizedQuery = query.trim().toLocaleLowerCase("zh-CN");

      const categoryCounts = useMemo(() => {
        const counts = { all: TASKS.length };
        for (const item of CATEGORIES) {
          if (item.id !== "all") {
            counts[item.id] = TASKS.filter((task) => task.category === item.id).length;
          }
        }
        return counts;
      }, []);

      const filteredTasks = useMemo(() => {
        return TASKS.filter((task) => {
          const inCategory = category === "all" || task.category === category;
          const searchable =
            `${task.title} ${task.description} ${task.categoryLabel}`.toLocaleLowerCase("zh-CN");
          return inCategory && (normalizedQuery === "" || searchable.includes(normalizedQuery));
        });
      }, [category, normalizedQuery]);

      const clearFilters = () => {
        setQuery("");
        setCategory("all");
      };

      return jsx(
        "main",
        {
          className: "ca-page",
          "data-coreagent-capabilities": PANEL_ID,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            { key: "scroll", className: "ca-page-scroll" },
            jsx(
              "div",
              { className: "ca-shell" },
              [
                jsx(
                  "header",
                  { key: "header", className: "ca-page-header" },
                  [
                    jsx(
                      "div",
                      { key: "title", className: "ca-title-block" },
                      [
                        jsx("span", { key: "kicker", className: "ca-kicker", children: "COREAGENT WORKBENCH" }),
                        jsx("h1", { key: "heading", className: "ca-title", children: "能力中心" }),
                        jsx("p", {
                          key: "subtitle",
                          className: "ca-subtitle",
                          children: "文档、数据、汇报、调研与代码工程任务模板",
                        }),
                      ],
                    ),
                    jsx(
                      "div",
                      { key: "meta", className: "ca-header-meta" },
                      [
                        jsx(Icon, { key: "icon", kind: "sparkles", size: 13 }),
                        jsx("strong", { key: "count", children: TASKS.length }),
                        jsx("span", { key: "label", children: "个任务模板" }),
                      ],
                    ),
                  ],
                ),
                jsx(
                  "section",
                  {
                    key: "routes",
                    className: "ca-route-grid",
                    "aria-label": "CoreAgent 功能入口",
                  },
                  [
                    jsx(RouteButton, {
                      key: "plugins",
                      kind: "plugins",
                      title: "插件与连接器",
                      detail: "扩展工具与服务",
                      onClick: () => openPanel("plugins"),
                    }),
                    jsx(RouteButton, {
                      key: "schedules",
                      kind: "clock",
                      title: "自动化任务",
                      detail: "定时执行与提醒",
                      onClick: () => openPanel("schedules"),
                    }),
                    jsx(RouteButton, {
                      key: "conversation",
                      kind: "message",
                      title: "对话工作台",
                      detail: "返回当前会话",
                      onClick: () => openPanel("conversation"),
                    }),
                  ],
                ),
                jsx(
                  "section",
                  { key: "workbench", className: "ca-workbench" },
                  [
                    jsx(
                      "div",
                      { key: "toolbar", className: "ca-toolbar" },
                      [
                        jsx(
                          "label",
                          { key: "search", className: "ca-search" },
                          [
                            jsx(Icon, { key: "icon", kind: "search", size: 17 }),
                            jsx("input", {
                              key: "input",
                              type: "search",
                              value: query,
                              placeholder: "搜索任务模板",
                              "aria-label": "搜索任务模板",
                              onChange: (event) => setQuery(event.currentTarget.value),
                            }),
                            query
                              ? jsx(
                                  "button",
                                  {
                                    key: "clear",
                                    type: "button",
                                    className: "ca-clear",
                                    "aria-label": "清除搜索",
                                    onClick: () => setQuery(""),
                                  },
                                  jsx(Icon, { kind: "close", size: 14 }),
                                )
                              : null,
                          ],
                        ),
                        jsx(
                          "button",
                          {
                            key: "filter",
                            type: "button",
                            className: "ca-filter",
                            "aria-expanded": category !== "all",
                            onClick: () => setCategory("all"),
                          },
                          [
                            jsx(Icon, {
                              key: "icon",
                              kind: "chevron",
                              size: 14,
                              className: "ca-filter-icon",
                            }),
                            jsx("span", {
                              key: "label",
                              children:
                                CATEGORIES.find((item) => item.id === category)?.label ?? "全部",
                            }),
                          ],
                        ),
                      ],
                    ),
                    jsx(
                      "div",
                      {
                        key: "categories",
                        className: "ca-category-row",
                        role: "toolbar",
                        "aria-label": "任务分类",
                      },
                      CATEGORIES.map((item) =>
                        jsx(
                          "button",
                          {
                            key: item.id,
                            type: "button",
                            className: "ca-chip",
                            "aria-pressed": category === item.id ? "true" : "false",
                            onClick: () => setCategory(item.id),
                          },
                          [
                            jsx("span", { key: "label", children: item.label }),
                            jsx("span", {
                              key: "count",
                              className: "ca-chip-count",
                              children: categoryCounts[item.id] ?? 0,
                            }),
                          ],
                        ),
                      ),
                    ),
                    jsx(
                      "div",
                      { key: "section-head", className: "ca-section-head" },
                      [
                        jsx("h2", { key: "title", children: "任务模板" }),
                        jsx("span", {
                          key: "result",
                          children: `${filteredTasks.length} / ${TASKS.length}`,
                        }),
                      ],
                    ),
                    filteredTasks.length > 0
                      ? jsx(
                          "div",
                          { key: "grid", className: "ca-task-grid" },
                          filteredTasks.map((task) =>
                            jsx(TaskCard, {
                              key: task.id,
                              task,
                              index: TASKS.findIndex((item) => item.id === task.id),
                              onUse: startTask,
                            }),
                          ),
                        )
                      : jsx(
                          "div",
                          { key: "empty", className: "ca-empty" },
                          jsx("div", { className: "ca-empty-inner" }, [
                            jsx("span", { key: "icon", className: "ca-empty-icon" }, jsx(Icon, {
                              kind: "search",
                              size: 20,
                            })),
                            jsx("strong", { key: "title", children: "没有匹配的任务模板" }),
                            jsx("p", {
                              key: "copy",
                              children: "调整关键词或分类后重试。",
                            }),
                            jsx("button", {
                              key: "clear",
                              type: "button",
                              onClick: clearFilters,
                              children: "清除筛选",
                            }),
                          ]),
                        ),
                  ],
                ),
              ],
            ),
          ),
        ],
      );
    }

    function localizedText(value, fallback = "") {
      if (typeof value === "string") return value;
      if (!value || typeof value !== "object") return fallback;
      return (
        value.zh ??
        value["zh-cn"] ??
        value["zh-hans"] ??
        value.en ??
        Object.values(value).find((item) => typeof item === "string") ??
        fallback
      );
    }

    function pluginVersion(entry) {
      return entry.defaultVersion ?? entry.versions[0]?.version ?? "";
    }

    function formatDownloadCount(value) {
      const count = Number(value);
      if (!Number.isFinite(count) || count <= 0) return "";
      if (count >= 1_000_000) {
        return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1)}m`;
      }
      if (count >= 1_000) {
        return `${(count / 1_000).toFixed(count >= 100_000 ? 0 : 1)}k`;
      }
      return String(Math.floor(count));
    }

    function readPopularityCache() {
      try {
        const raw = window.localStorage.getItem(POPULARITY_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          Date.now() - Number(parsed.updatedAt) > POPULARITY_CACHE_TTL_MS
        ) {
          window.localStorage.removeItem(POPULARITY_CACHE_KEY);
          return {};
        }
        return parsed.values && typeof parsed.values === "object"
          ? parsed.values
          : {};
      } catch {
        return {};
      }
    }

    function writePopularityCache(values) {
      try {
        window.localStorage.setItem(
          POPULARITY_CACHE_KEY,
          JSON.stringify({ updatedAt: Date.now(), values }),
        );
      } catch {
        // A blocked storage backend should not break the plugin market.
      }
    }

    async function loadPluginPopularity(entries, current) {
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.getPluginPopularity !== "function") return current;
      const names = [
        ...new Set(
          (entries ?? [])
            .map((entry) => entry?.name)
            .filter(
              (name) =>
                typeof name === "string" &&
                !(current[name] && Number(current[name].monthlyDownloads) > 0),
            ),
        ),
      ];
      if (names.length === 0) return current;
      try {
        const values = await bridge.getPluginPopularity(names);
        const next = { ...current };
        for (const value of values ?? []) {
          if (
            value &&
            typeof value.packageName === "string" &&
            Number.isFinite(Number(value.monthlyDownloads))
          ) {
            next[value.packageName] = value;
          }
        }
        writePopularityCache(next);
        return next;
      } catch {
        return current;
      }
    }

    function readStarsCache() {
      try {
        const raw = window.localStorage.getItem(STARS_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          Date.now() - Number(parsed.updatedAt) > STARS_CACHE_TTL_MS
        ) {
          window.localStorage.removeItem(STARS_CACHE_KEY);
          return {};
        }
        return parsed.values && typeof parsed.values === "object"
          ? parsed.values
          : {};
      } catch {
        return {};
      }
    }

    function writeStarsCache(values) {
      try {
        window.localStorage.setItem(
          STARS_CACHE_KEY,
          JSON.stringify({ updatedAt: Date.now(), values }),
        );
      } catch {
        // A blocked storage backend should not break the plugin market.
      }
    }

    function readPluginMarketCache() {
      try {
        const raw = window.localStorage.getItem(PLUGIN_MARKET_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          !Array.isArray(parsed.result?.entries) ||
          Date.now() - Number(parsed.updatedAt) > PLUGIN_MARKET_CACHE_TTL_MS
        ) {
          window.localStorage.removeItem(PLUGIN_MARKET_CACHE_KEY);
          return null;
        }
        return parsed.result;
      } catch {
        return null;
      }
    }

    function writePluginMarketCache(result) {
      try {
        window.localStorage.setItem(
          PLUGIN_MARKET_CACHE_KEY,
          JSON.stringify({
            updatedAt: Date.now(),
            result: {
              entries: result.entries.slice(0, 100),
              total: result.total,
              nextOffset: result.nextOffset,
              fetchedAt: result.fetchedAt,
              metadata: result.metadata,
            },
          }),
        );
      } catch {
        // A blocked storage backend should not break the plugin market.
      }
    }

    function pluginRepositoryUrl(entry) {
      const value = entry?.repository?.url ?? entry?.homepage ?? "";
      try {
        const parsed = new URL(String(value));
        if (parsed.hostname.toLowerCase() !== "github.com") return "";
        const [owner, repository] = parsed.pathname
          .replace(/^\/+/, "")
          .replace(/\.git$/i, "")
          .split("/");
        return owner && repository
          ? `${owner}/${repository}`.toLowerCase()
          : "";
      } catch {
        return "";
      }
    }

    async function loadPluginStars(entries, current) {
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.getPluginStars !== "function") return current;
      const repositories = [
        ...new Set(
          (entries ?? [])
            .map(pluginRepositoryUrl)
            .filter((value) => typeof value === "string" && value !== ""),
        ),
      ];
      if (repositories.length === 0) return current;
      try {
        const values = await bridge.getPluginStars(repositories);
        const next = { ...current };
        for (const value of values ?? []) {
          if (
            value &&
            typeof value.repository === "string" &&
            Number.isFinite(Number(value.stars))
          ) {
            next[value.repository.toLowerCase()] = Number(value.stars);
          }
        }
        writeStarsCache(next);
        return next;
      } catch {
        return current;
      }
    }

    function marketEntryStars(entry, stars) {
      const repository = pluginRepositoryUrl(entry);
      const value = repository ? Number(stars[repository]) : 0;
      return Number.isFinite(value) ? value : 0;
    }

    function sortMarketEntries(entries, mode, popularity, stars = {}) {
      if (mode === "stars") {
        const byRepository = new Map(
          entries.map((entry) => [
            entry,
            marketEntryStars(entry, stars),
          ]),
        );
        const byName = new Map(
          entries.map((entry) => [
            entry,
            Number(popularity[entry.name]?.monthlyDownloads ?? 0),
          ]),
        );
        return [...entries].sort(
          (left, right) =>
            byRepository.get(right) - byRepository.get(left) ||
            byName.get(right) - byName.get(left) ||
            localizedText(left.title, left.name).localeCompare(
              localizedText(right.title, right.name),
              "zh-CN",
            ),
        );
      }
      if (mode !== "downloads") return entries;
      return [...entries].sort((left, right) => {
        const leftDownloads = Number(popularity[left.name]?.monthlyDownloads ?? 0);
        const rightDownloads = Number(popularity[right.name]?.monthlyDownloads ?? 0);
        return (
          rightDownloads - leftDownloads ||
          localizedText(left.title, left.name).localeCompare(
            localizedText(right.title, right.name),
            "zh-CN",
          )
        );
      });
    }

    const SKILL_THEME_OPTIONS = [
      { id: "all", label: "全部" },
      { id: "office", label: "办公文档" },
      { id: "data", label: "数据洞察" },
      { id: "presentation", label: "演示汇报" },
      { id: "research", label: "调研检索" },
      { id: "engineering", label: "代码工程" },
      { id: "automation", label: "自动化" },
      { id: "memory", label: "上下文记忆" },
    ];

    function inferSkillVisual(skill) {
      const metadata =
        skill?.metadata && typeof skill.metadata === "object"
          ? skill.metadata
          : {};
      const name = String(skill?.name ?? "").toLocaleLowerCase("en");
      const description = String(
        `${skill?.description ?? ""} ${skill?.whenToUse ?? ""}`,
      ).toLocaleLowerCase("zh-CN");
      const haystack = `${name} ${description}`;
      const icon =
        typeof metadata.icon === "string" && metadata.icon !== ""
          ? metadata.icon
          : /ppt|slide|deck|presentation|汇报|演示/.test(haystack)
            ? "presentation"
            : /excel|sheet|table|csv|data|analytics|数据|表格|分析/.test(haystack)
              ? "data"
              : /word|doc|pdf|document|文档|报告/.test(haystack)
                ? "document"
                : /search|research|browser|web|调研|检索|搜索/.test(haystack)
                  ? "research"
                  : /code|git|dev|test|工程|代码/.test(haystack)
                    ? "engineering"
                    : /schedule|cron|remind|auto|自动化|定时|提醒/.test(haystack)
                      ? "clock"
                      : /memory|context|chat|记忆|上下文|对话/.test(haystack)
                        ? "message"
                        : /plugin|market|install|插件|市场/.test(haystack)
                          ? "plugins"
                          : name === "skills-create"
                            ? "sparkles"
                            : "skills";
      const color =
        typeof metadata.color === "string" && metadata.color !== ""
          ? metadata.color
          : collectionTone(skill?.name);
      const theme =
        /ppt|slide|deck|presentation|汇报|演示/.test(haystack)
          ? "presentation"
          : /excel|sheet|table|csv|data|analytics|数据|表格|分析/.test(haystack)
            ? "data"
            : /word|doc|pdf|document|文档|报告/.test(haystack)
              ? "office"
              : /search|research|browser|web|调研|检索|搜索/.test(haystack)
                ? "research"
                : /code|git|dev|test|工程|代码/.test(haystack)
                  ? "engineering"
                  : /schedule|cron|remind|auto|自动化|定时|提醒/.test(haystack)
                    ? "automation"
                    : /memory|context|chat|记忆|上下文|对话/.test(haystack)
                      ? "memory"
                      : "office";
      return { icon, color, theme };
    }

    function pluginState(entry) {
      if (!pluginVersion(entry)) {
        return { label: "当前版本不兼容", tone: "incompatible" };
      }
      switch (entry.installation?.status) {
        case "installed":
          return { label: "已安装", tone: "installed" };
        case "update-available":
          return { label: "有更新", tone: "update" };
        case "provided":
          return { label: "DSH 内置", tone: "provided" };
        case "different-version":
          return {
            label: entry.installation.installedVersion
              ? `已装 ${entry.installation.installedVersion}`
              : "已装其他版本",
            tone: "different",
          };
        default:
          return { label: "可安装", tone: "available" };
      }
    }

    const BUILT_IN_PLUGIN_PACKAGES = new Set([
      "dsh-free-search",
      "@ebony-vinyl/dsh-our-free-model",
      "@deepseek-ai/dsh-plugin-market",
      "@deepseek-ai/dsh-experimental-plugin-market-bundle",
    ]);

    function pluginBuiltIn(entry) {
      const name = String(entry?.name ?? "");
      return (
        entry?.installation?.status === "provided" ||
        BUILT_IN_PLUGIN_PACKAGES.has(name)
      );
    }

    function pluginBuiltInLabel(entry) {
      const name = String(entry?.name ?? "");
      if (name === "dsh-free-search") return "已内置搜索";
      if (name === FREE_MODEL_PACKAGE) return "已内置免费模型";
      if (name.includes("plugin-market")) return "已内置插件市场";
      return "已内置";
    }

    function readMarketSourcePreferences() {
      const fallback = {
        activeUrl: MARKET_INDEX,
        custom: [],
      };
      try {
        const active = window.localStorage.getItem(MARKET_SOURCE_STORAGE_KEY);
        const custom = JSON.parse(
          window.localStorage.getItem(MARKET_CUSTOM_SOURCES_KEY) ?? "[]",
        );
        return {
          activeUrl:
            typeof active === "string" && /^https?:\/\/\S+$/u.test(active)
              ? active
              : MARKET_INDEX,
          custom: Array.isArray(custom)
            ? custom
                .filter(
                  (item) =>
                    item &&
                    typeof item.url === "string" &&
                    /^https?:\/\/\S+$/u.test(item.url),
                )
                .map((item) => ({
                  id: String(item.id ?? item.url),
                  url: String(item.url),
                  title: String(item.title ?? item.url),
                  detail: String(item.detail ?? "自定义索引源"),
                }))
            : [],
        };
      } catch {
        return fallback;
      }
    }

    function writeMarketSourcePreferences(value) {
      try {
        window.localStorage.setItem(
          MARKET_SOURCE_STORAGE_KEY,
          value.activeUrl,
        );
        window.localStorage.setItem(
          MARKET_CUSTOM_SOURCES_KEY,
          JSON.stringify(value.custom ?? []),
        );
      } catch {
        // Storage can be blocked; the in-memory selection still works.
      }
    }

    function isBundledMarketIndex(value) {
      if (typeof value !== "string") return false;
      try {
        const parsed = new URL(value);
        return (
          parsed.protocol === "http:" &&
          (parsed.hostname === "127.0.0.1" ||
            parsed.hostname === "localhost") &&
          parsed.pathname === BUNDLED_MARKET_INDEX_PATH
        );
      } catch {
        return false;
      }
    }

    function marketSourceList(preferences) {
      const seen = new Set();
      const rows = [...MARKET_SOURCE_OPTIONS, ...(preferences?.custom ?? [])];
      return rows.filter((item) => {
        // Keep the built-in source order stable: the newer catalogue first,
        // then the official fallback, then any user-added indexes.
        if (seen.has(item.url)) return false;
        seen.add(item.url);
        return true;
      });
    }

    async function ensurePluginMarketSources(
      remote,
      preferences,
      extraIndexes = [],
    ) {
      // Only the active source and the built-in fallback are written into the
      // DSH settings. Extra catalogue sources stay selectable in the UI without
      // making every future search read a 13k-entry document.
      const active =
        typeof preferences?.activeUrl === "string" &&
        /^https?:\/\/\S+$/u.test(preferences.activeUrl)
          ? preferences.activeUrl
          : MARKET_INDEX;
      const wanted = [
        ...new Set(
          [
            ...extraIndexes.filter(
              (index) =>
                typeof index === "string" &&
                /^https?:\/\/\S+$/u.test(index),
            ),
            active,
            MARKET_FALLBACK_INDEX,
          ],
        ),
      ];
      const listed = await remote.listIndexes();
      if (!listed.ok) {
        throw new Error(listed.error?.message ?? "无法读取插件目录配置");
      }
      const configured = (listed.value ?? []).map((item) => item.url);
      const preserved = configured.filter(
        (index) =>
          !isBundledMarketIndex(index) &&
          !wanted.includes(index),
      );
      const next = [...preserved, ...wanted];
      const unchanged =
        next.length === configured.length &&
        next.every((index, position) => index === configured[position]);
      if (unchanged) return configured;
      if (typeof remote.setIndexes !== "function") {
        throw new Error("当前 DSH 版本不支持插件目录备用源");
      }
      const updated = await remote.setIndexes(next);
      if (!updated.ok) {
        throw new Error(updated.error?.message ?? "无法保存插件目录配置");
      }
      return next;
    }

    async function searchPluginMarket(
      remote,
      query,
      preferredIndex = MARKET_INDEX,
      sources = MARKET_INDEXES,
      bundledIndex = null,
    ) {
      const seen = new Set();
      const ordered = [
        bundledIndex,
        preferredIndex,
        ...MARKET_INDEXES,
        ...sources,
      ].filter((index) => {
        if (typeof index !== "string" || seen.has(index)) return false;
        seen.add(index);
        return true;
      });
      let lastError = "未知错误";
      for (const index of ordered) {
        try {
          const answer = await remote.search(index, query);
          if (answer.ok) return { index, value: answer.value };
          lastError = answer.error?.message ?? lastError;
        } catch (reason) {
          lastError = reason instanceof Error ? reason.message : String(reason);
        }
      }
      throw new Error(
        `插件目录暂时不可用，主目录和备用目录均无法读取。${lastError}`,
      );
    }

    async function readPluginDetail(
      remote,
      entry,
      version,
      index = MARKET_INDEX,
      locale = "zh",
    ) {
      return remote.readEntryDetail(
        index,
        entry.name,
        version,
        locale,
        { refresh: false },
      );
    }

    function pluginIconUrl(entry) {
      const value = String(entry?.icon ?? "").trim();
      return /^(?:data:image\/(?:svg\+xml|png|jpeg|webp);base64,|https?:\/\/)/i.test(
        value,
      )
        ? value
        : "";
    }

    function pluginFallbackImageUrl(entry) {
      const repository = pluginRepositoryUrl(entry);
      const owner = repository.split("/")[0] ?? "";
      if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(owner)) {
        return "";
      }
      return `https://avatars.githubusercontent.com/${owner}?size=96`;
    }

    const pluginIconCache = new Map();
    const pluginIconQueue = [];
    let pluginIconActive = 0;
    const PLUGIN_ICON_CONCURRENCY = 6;

    function schedulePluginIcon(icon, settle) {
      pluginIconQueue.push({ icon, settle });
      const run = () => {
        const next = pluginIconQueue.shift();
        if (next === undefined) return;
        pluginIconActive += 1;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        Promise.resolve(bridge?.cacheRemoteImage?.(next.icon))
          .then((result) => {
            const dataUrl =
              result?.ok && typeof result.dataUrl === "string"
                ? result.dataUrl
                : null;
            pluginIconCache.set(next.icon, dataUrl);
            next.settle(dataUrl);
          })
          .catch(() => {
            pluginIconCache.set(next.icon, null);
            next.settle(null);
          })
          .finally(() => {
            pluginIconActive -= 1;
            if (pluginIconQueue.length > 0) run();
          });
      };
      if (pluginIconActive < PLUGIN_ICON_CONCURRENCY) run();
    }

    function PluginMark({ entry }) {
      const icon = pluginIconUrl(entry) || pluginFallbackImageUrl(entry);
      const [requested, setRequested] = useState(false);
      const [source, setSource] = useState(() =>
        icon !== "" && pluginIconCache.has(icon)
          ? pluginIconCache.get(icon)
          : null,
      );
      const [loaded, setLoaded] = useState(false);
      const frameRef = useRef(null);
      useEffect(() => {
        const element = frameRef.current;
        if (icon === "" || element === null) return undefined;
        if (typeof IntersectionObserver !== "function") {
          setRequested(true);
          return undefined;
        }
        const observer = new IntersectionObserver(
          (records) => {
            if (records.some((record) => record.isIntersecting)) {
              setRequested(true);
              observer.disconnect();
            }
          },
          { rootMargin: "160px" },
        );
        observer.observe(element);
        return () => observer.disconnect();
      }, [icon]);
      useEffect(() => {
        if (icon === "" || !requested) {
          setSource(null);
          setLoaded(false);
          return undefined;
        }
        if (pluginIconCache.has(icon)) {
          setSource(pluginIconCache.get(icon) ?? null);
          setLoaded(true);
          return undefined;
        }
        let cancelled = false;
        schedulePluginIcon(icon, (source) => {
          if (cancelled) return;
          setSource(source);
          setLoaded(true);
        });
        return () => {
          cancelled = true;
        };
      }, [icon, requested]);
      if (source !== null) {
        return jsx("span", {
          className: "ca-plugin-image-frame",
          ref: frameRef,
          "data-shape": "0",
          children: jsx("img", {
            src: source,
            alt: "",
            loading: "lazy",
            decoding: "async",
            draggable: false,
          }),
        });
      }
      const name = localizedText(entry.title, entry.name);
      const seed = String(entry.name ?? "");
      const index = [...seed].reduce(
        (total, character) => total + character.charCodeAt(0),
        0,
      );
      const symbol = `${name}`.trim().slice(0, 1).toUpperCase() || "C";
      return jsx("span", {
        className: "ca-plugin-glyph",
        ref: frameRef,
        "data-shape": String(index % 4),
        "data-loading":
          icon !== "" && requested && !loaded ? "true" : "false",
        "aria-hidden": "true",
        children: [
          jsx("span", { key: "grid", className: "ca-plugin-glyph-grid" }),
          jsx("span", { key: "halo", className: "ca-plugin-glyph-halo" }),
          jsx("span", {
            key: "letter",
            className: "ca-plugin-glyph-letter",
            children: symbol,
          }),
          jsx("span", {
            key: "owner",
            className: "ca-plugin-glyph-owner",
            children:
              pluginRepositoryUrl(entry).split("/")[0]?.slice(0, 1).toUpperCase() ??
              "",
          }),
          jsx("span", { key: "node", className: "ca-plugin-glyph-node" }),
        ],
      });
    }

    function PluginStatus({ state }) {
      const installed = state.tone === "installed";
      return jsx("span", {
        className: "ca-card-status",
        "data-state": state.tone,
        "data-installed": installed ? "true" : "false",
        children: [
          installed
            ? jsx(Icon, { key: "icon", kind: "check", size: 11 })
            : null,
          jsx("span", { key: "label", children: state.label }),
        ],
      });
    }

    const PLUGIN_FAILURE_LABELS = {
      "pnpm-missing": "运行环境缺少 pnpm",
      timeout: "包管理器执行超时",
      "not-found": "Registry 中找不到该包",
      "no-matching-version": "Registry 中没有匹配版本",
      network: "无法连接 Registry 或来源地址",
      "disk-full": "磁盘空间不足",
      permission: "没有写入 Profile 的权限",
      "build-blocked": "安装脚本等待安全批准",
      integrity: "包完整性校验失败",
      unknown: "包管理器执行失败",
    };

    const PLUGIN_ERROR_LABELS = {
      "management-required": "该插件由 DSH 自身管理，不能通过应用安装",
      unaddressable: "当前 Profile 找不到可写的插件入口",
      "unknown-plugin": "插件管理器找不到目标插件",
      "invalid-spec": "插件来源格式无效",
      "already-installed": "该插件版本已经安装",
      "ambiguous-install": "安装结果包含多个包，无法确认目标插件",
      "not-bundle": "该包没有声明 DSH 插件清单",
      "not-removable": "该插件不可通过当前 Profile 移除",
      "stop-profile": "当前 Profile 不支持热加载，需要先停止 Runtime",
      "bundle-in-use": "该插件仍被其他 Profile 层使用",
      "stale-approval": "安装脚本批准信息已失效，请重新检查",
      "incompatible-version": "该插件与当前 DSH 版本不兼容",
      "unsupported-platform": "该插件不支持当前平台",
      "unexpected-package": "来源安装的包或版本与市场记录不一致，已回滚",
      "operation-error": "DSH 插件管理器执行失败",
    };

    function pluginRestartReason(reason) {
      switch (reason) {
        case "no-hmr":
          return "当前 Profile 只在启动时应用插件变更";
        case "package-moved":
          return "插件目录已改变，需要重新加载模块";
        case "host-module":
          return "插件涉及 DSH 主进程已加载的模块";
        case "unmanaged-plugin":
          return "插件变更涉及非托管插件";
        case "module-comparison":
          return "DSH 无法比较当前模块与磁盘文件";
        default:
          return "插件需要重启 Runtime 后生效";
      }
    }

    function pluginInstallFailure(result) {
      const lines = [];
      const code = result?.error?.code;
      if (code && PLUGIN_ERROR_LABELS[code]) {
        lines.push(PLUGIN_ERROR_LABELS[code]);
      }
      const kind = result?.packageResult?.kind;
      if (kind && PLUGIN_FAILURE_LABELS[kind]) {
        lines.push(PLUGIN_FAILURE_LABELS[kind]);
      }
      if (Array.isArray(result?.pendingBuilds) && result.pendingBuilds.length > 0) {
        lines.push(`待授权安装脚本：${result.pendingBuilds.join("、")}`);
      }
      const diagnostic =
        result?.error?.diagnostic ||
        result?.packageResult?.output ||
        "";
      if (diagnostic.trim() !== "") {
        lines.push(
          diagnostic.trim().length > 1_200
            ? `${diagnostic.trim().slice(-1_200)}`
            : diagnostic.trim(),
        );
      }
      if (lines.length === 0) {
        lines.push(
          result?.application
            ? `安装器返回状态：${result.application}`
            : "安装器未返回可识别结果。",
        );
      }
      return lines.join("\n");
    }

    function assertPluginInstallOutcome(result) {
      if (result?.application === "failed") {
        throw new Error(pluginInstallFailure(result));
      }
      if (result?.application === "cancelled") {
        throw new Error("安装已取消，Profile 文件已恢复。");
      }
      if (result?.application === "overridden") {
        throw new Error(
          "插件已保存，但被更高优先级的 Profile 层覆盖，当前没有生效。",
        );
      }
      if (
        result?.application !== "applied" &&
        result?.application !== "restart-required"
      ) {
        throw new Error(
          `安装器返回了未知状态：${String(result?.application ?? "empty")}`,
        );
      }
    }

    function verifyPluginBundleResult(entry, version, result, bundles) {
      assertPluginInstallOutcome(result);
      if (!Array.isArray(bundles)) {
        throw new Error(
          `安装器返回 ${result.application}，但 Profile 复核结果无效。`,
        );
      }
      const bundle = bundles.find((candidate) => candidate.name === entry.name);
      if (!bundle || bundle.installed !== true) {
        throw new Error(
          `安装器返回 ${result.application}，但插件 ${entry.name} 没有进入当前 Profile。`,
        );
      }
      if (bundle.error) {
        throw new Error(
          `插件已写入 Profile，但加载检查失败：${bundle.error.diagnostic ?? bundle.error.code}`,
        );
      }
      if (bundle.version !== undefined && bundle.version !== version.version) {
        throw new Error(
          `安装版本不一致：期望 ${version.version}，实际 ${bundle.version}。`,
        );
      }
      if (bundle.enabled !== true) {
        throw new Error(
          `插件 ${entry.name} 已写入 Profile，但未启用；当前不会提供任何能力。`,
        );
      }
      if (
        result.application === "applied" &&
        (!Array.isArray(bundle.rows) ||
          bundle.rows.length === 0 ||
          !bundle.rows.some((row) => row.entryId !== undefined))
      ) {
        throw new Error(
          `插件 ${entry.name} 已启用，但 DSH 没有启动任何插件入口。`,
        );
      }
      return {
        installed: true,
        enabled: bundle.enabled,
        version: bundle.version ?? version.version,
      };
    }

    function freeModelBundleStatus(bundles) {
      const bundle = Array.isArray(bundles)
        ? bundles.find((candidate) => candidate.name === FREE_MODEL_PACKAGE)
        : undefined;
      if (!bundle || bundle.installed !== true) {
        return {
          installed: false,
          enabled: false,
          version: "",
          label: "未安装",
          tone: "available",
        };
      }
      if (bundle.error) {
        return {
          installed: true,
          enabled: false,
          version: bundle.version ?? "",
          label: "加载异常",
          tone: "incompatible",
        };
      }
      if (bundle.enabled !== true) {
        return {
          installed: true,
          enabled: false,
          version: bundle.version ?? "",
          label: "已安装，未启用",
          tone: "different",
        };
      }
      return {
        installed: true,
        enabled: true,
        version: bundle.version ?? "",
        label: "已安装",
        tone: "installed",
      };
    }

    function delay(ms) {
      return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
    }

    function isPersistedBundle(bundles, entry, version) {
      const bundle = Array.isArray(bundles)
        ? bundles.find((candidate) => candidate.name === entry.name)
        : undefined;
      return (
        bundle?.installed === true &&
        bundle.enabled === true &&
        bundle.error === undefined &&
        bundle.version === version.version
      );
    }

    async function verifyInstallAnswer(manager, entry, version, answer) {
      if (!answer.ok) throw new Error(answer.error.message);
      const result = answer.value;
      assertPluginInstallOutcome(result);
      const bundlesAnswer = await manager.listBundles();
      if (!bundlesAnswer.ok) {
        throw new Error(
          `安装器返回 ${result.application}，但无法复核 Profile：${bundlesAnswer.error.message}`,
        );
      }
      return {
        result,
        bundles: bundlesAnswer.value,
        verification: verifyPluginBundleResult(
          entry,
          version,
          result,
          bundlesAnswer.value,
        ),
      };
    }

    async function installBundleWithRecovery({
      manager,
      spec,
      options,
      entry,
      version,
      reload,
      waitForPersistence,
      panelId = null,
      settingsSection = null,
      pollIntervalMs = 750,
      graceMs = 2_000,
      // Windows installs are dominated by pnpm resolution + Defender scanning
      // the freshly written node_modules tree; 180s is tight for a cold
      // install. 300s keeps the user-invisible work bounded without failing
      // machines that are merely slow (antivirus, HDD, cold registry).
      timeoutMs = 300_000,
    }) {
      const attempt = Promise.resolve()
        .then(() => manager.installBundle(spec, options))
        .then(
          (answer) => ({ kind: "answer", answer }),
          (error) => ({ kind: "error", error }),
        );
      const persistence =
        typeof waitForPersistence === "function"
          ? Promise.resolve()
              .then(waitForPersistence)
              .then(
                (readiness) => ({ kind: "persisted", readiness }),
                (error) => ({ kind: "persistence-error", error }),
              )
          : null;
      const deadline = Date.now() + timeoutMs;

      while (Date.now() < deadline) {
        const settled = await Promise.race([
          attempt,
          ...(persistence === null ? [] : [persistence]),
          delay(pollIntervalMs).then(() => null),
        ]);
        if (settled !== null) {
          if (settled.kind === "error") throw settled.error;
          if (settled.kind === "persistence-error") throw settled.error;
          if (settled.kind === "persisted") {
            if (!settled.readiness?.ok) {
              throw new Error(
                settled.readiness?.message ??
                  `插件 ${entry.name}@${version.version} 未完成 Profile 写入。`,
              );
            }
            const afterPersistence = await Promise.race([
              attempt,
              delay(graceMs).then(() => null),
            ]);
            if (afterPersistence !== null) {
              if (afterPersistence.kind === "error") {
                throw afterPersistence.error;
              }
              const verified = await verifyInstallAnswer(
                manager,
                entry,
                version,
                afterPersistence.answer,
              );
              if (
                verified.result.application === "restart-required" &&
                typeof reload === "function"
              ) {
                const requested = await reload({ panelId, settingsSection });
                if (!requested?.ok) {
                  throw new Error(
                    requested?.message ??
                      "插件已写入 Profile，但无法启动受控 Runtime 重载。",
                  );
                }
                return { ...verified, reloadScheduled: true };
              }
              return { ...verified, reloadScheduled: false };
            }
            if (typeof reload !== "function") {
              throw new Error(
                `插件 ${entry.name}@${version.version} 已写入 Profile，但当前运行环境无法执行受控重载。`,
              );
            }
            const requested = await reload({ panelId, settingsSection });
            if (!requested?.ok) {
              throw new Error(
                requested?.message ??
                  "插件已写入 Profile，但无法启动受控 Runtime 重载。",
              );
            }
            return {
              result: {
                application: "restart-required",
                changed: true,
                stage: "enable",
                target: entry.name,
                version: version.version,
              },
              bundles: [],
              verification: {
                installed: true,
                enabled: true,
                version: version.version,
              },
              reloadScheduled: true,
            };
          }
          const verified = await verifyInstallAnswer(
            manager,
            entry,
            version,
            settled.answer,
          );
          if (verified.result.application !== "restart-required") {
            return { ...verified, reloadScheduled: false };
          }
          if (typeof reload !== "function") {
            return { ...verified, reloadScheduled: false, restartRequired: true };
          }
          const requested = await reload({ panelId, settingsSection });
          if (!requested?.ok) {
            throw new Error(
              requested?.message ??
                "插件已写入 Profile，但无法启动受控 Runtime 重载。",
            );
          }
          return { ...verified, reloadScheduled: true };
        }

        if (persistence !== null) continue;

        let bundlesAnswer;
        try {
          bundlesAnswer = await manager.listBundles();
        } catch {
          continue;
        }
        if (
          !bundlesAnswer.ok ||
          !isPersistedBundle(bundlesAnswer.value, entry, version)
        ) {
          continue;
        }

        const afterPersistence = await Promise.race([
          attempt,
          delay(graceMs).then(() => null),
        ]);
        if (afterPersistence !== null) {
          if (afterPersistence.kind === "error") throw afterPersistence.error;
          const verified = await verifyInstallAnswer(
            manager,
            entry,
            version,
            afterPersistence.answer,
          );
          if (
            verified.result.application === "restart-required" &&
            typeof reload === "function"
          ) {
            const requested = await reload({ panelId, settingsSection });
            if (!requested?.ok) {
              throw new Error(
                requested?.message ??
                  "插件已写入 Profile，但无法启动受控 Runtime 重载。",
              );
            }
            return { ...verified, reloadScheduled: true };
          }
          return { ...verified, reloadScheduled: false };
        }

        if (typeof reload !== "function") {
          throw new Error(
            `插件 ${entry.name}@${version.version} 已写入 Profile，但当前运行环境无法执行受控重载。`,
          );
        }
        const requested = await reload({ panelId, settingsSection });
        if (!requested?.ok) {
          throw new Error(
            requested?.message ??
              "插件已写入 Profile，但无法启动受控 Runtime 重载。",
          );
        }
        return {
          result: {
            application: "restart-required",
            changed: true,
            stage: "enable",
            target: entry.name,
            version: version.version,
          },
          bundles: bundlesAnswer.value,
          verification: {
            installed: true,
            enabled: true,
            version: version.version,
          },
          reloadScheduled: true,
        };
      }

      throw new Error(
        `安装 ${entry.name}@${version.version} 超过 ${Math.round(
          timeoutMs / 1_000,
        )} 秒仍未写入 Profile，请检查网络、Registry 或插件管理器日志。`,
      );
    }

    async function requestDesktopHarnessReload(intent) {
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.requestHarnessReload !== "function") {
        return { ok: false, message: "桌面 Runtime 重载服务不可用" };
      }
      try {
        return await bridge.requestHarnessReload(intent);
      } catch (reason) {
        return {
          ok: false,
          message:
            reason instanceof Error
              ? reason.message
              : String(reason),
        };
      }
    }

    async function refreshHarnessAfterSkillChange(panelId) {
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.refreshHarnessPage !== "function") return false;
      try {
        const result = await bridge.refreshHarnessPage({ panelId });
        return result?.ok === true;
      } catch {
        return false;
      }
    }

    async function installBundleThroughDesktop(
      entry,
      version,
      intent,
      compatibilityOverride,
      timeoutMs,
    ) {
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.installHarnessBundle !== "function") return null;
      const registry =
        typeof version.install?.registry === "string" &&
        version.install.registry.startsWith("https://")
          ? version.install.registry
          : undefined;
      // Carry the market's install spec verbatim. Git/tarball entries are not
      // published to the public npm registry; forcing name@version there 404s.
      const spec =
        typeof version.install?.spec === "string" &&
        version.install.spec.trim() !== ""
          ? version.install.spec
          : undefined;
      const repository =
        typeof entry.repository?.url === "string" &&
        entry.repository.url.startsWith("https://")
          ? entry.repository.url
          : undefined;
      const result = await bridge.installHarnessBundle({
        name: entry.name,
        version: version.version,
        ...(registry === undefined ? {} : { registry }),
        ...(spec === undefined ? {} : { spec }),
        ...(repository === undefined ? {} : { repository }),
        ...(typeof compatibilityOverride === "string"
          ? { compatibilityOverride }
          : {}),
        ...(typeof timeoutMs === "number"
          ? { timeoutMs }
          : {}),
        ...(typeof intent?.panelId === "string"
          ? { panelId: intent.panelId }
          : {}),
        ...(typeof intent?.settingsSection === "string"
          ? { settingsSection: intent.settingsSection }
          : {}),
      });
      if (!result?.ok) {
        const failure = new Error(
          result?.message ?? "CoreAgent 插件安装器未返回成功结果。",
        );
        if (typeof result?.errorCode === "string") {
          failure.errorCode = result.errorCode;
        }
        throw failure;
      }
      return {
        result: {
          application: "restart-required",
          changed: true,
          stage: "enable",
          target: entry.name,
          version: version.version,
        },
        bundles: [
          {
            name: entry.name,
            installed: true,
            enabled: true,
            version: version.version,
          },
        ],
        verification: {
          installed: true,
          enabled: true,
          version: version.version,
        },
        reloadScheduled: result.reloadScheduled === true,
        installerMessage: result.message,
      };
    }

    async function waitForDesktopBundlePersistence(name, version) {
      const bridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      if (typeof bridge?.waitForBundleInstall !== "function") return undefined;
      try {
        return await bridge.waitForBundleInstall({
          name,
          version,
          timeoutMs: 300_000,
        });
      } catch (reason) {
        return {
          ok: false,
          message:
            reason instanceof Error
              ? reason.message
              : String(reason),
        };
      }
    }

    function collectionTone(value) {
      const text = String(value ?? "");
      let hash = 0;
      for (let index = 0; index < text.length; index += 1) {
        hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
      }
      return ["blue", "green", "amber", "slate"][hash % 4];
    }

    function CollectionPageHeader({
      kicker,
      title,
      subtitle,
      meta,
      actions,
    }) {
      return jsx(
        "header",
        { className: "ca-page-header ca-extension-header" },
        [
          jsx(
            "div",
            { key: "title", className: "ca-title-block" },
            [
              jsx("span", { key: "kicker", className: "ca-kicker", children: kicker }),
              jsx("h1", { key: "heading", className: "ca-title", children: title }),
              jsx("p", { key: "subtitle", className: "ca-subtitle", children: subtitle }),
            ],
          ),
          jsx("div", { key: "actions", className: "ca-header-actions" }, [
            ...(actions ? [actions] : []),
            ...(Array.isArray(meta) ? meta : meta ? [meta] : []),
          ]),
        ],
      );
    }

    function SearchField({ value, onChange, placeholder, label }) {
      return jsx(
        "label",
        { className: "ca-search" },
        [
          jsx(Icon, { key: "icon", kind: "search", size: 17 }),
          jsx("input", {
            key: "input",
            type: "search",
            value,
            placeholder,
            "aria-label": label,
            onChange: (event) => onChange(event.currentTarget.value),
          }),
          value
            ? jsx(
                "button",
                {
                  key: "clear",
                  type: "button",
                  className: "ca-clear",
                  "aria-label": "清除搜索",
                  onClick: () => onChange(""),
                },
                jsx(Icon, { kind: "close", size: 14 }),
              )
            : null,
        ],
      );
    }

    function MarketCard({
      entry,
      categoryLabel,
      monthlyDownloads,
      stars = 0,
      onOpen,
      installState,
      onInstall,
    }) {
      const state = pluginBuiltIn(entry)
        ? { label: pluginBuiltInLabel(entry), tone: "provided" }
        : pluginState(entry);
      const downloads = formatDownloadCount(monthlyDownloads);
      const installed = entry.installation?.status === "installed";
      const updateAvailable =
        entry.installation?.status === "update-available";
      const installing = installState?.phase === "installing";
      const builtIn = pluginBuiltIn(entry);
      const actionLabel = builtIn
        ? pluginBuiltInLabel(entry)
        : installed
          ? "已安装"
          : updateAvailable
            ? "更新"
            : "安装";
      return jsx(
        "article",
        {
          className: "ca-collection-card",
          "data-market-plugin": entry.name,
          "data-tone": collectionTone(entry.name),
          "data-built-in":
            state.tone === "provided" ? "true" : undefined,
          "aria-label": `${localizedText(entry.title, entry.name)}，${state.label}`,
        },
        [
          jsx("span", {
            key: "icon",
            className: "ca-collection-icon",
            children: jsx(PluginMark, { entry }),
          }),
          jsx("span", { key: "heading", className: "ca-card-heading" }, [
            jsx("span", {
              key: "title",
              className: "ca-card-title",
              children: localizedText(entry.title, entry.name),
            }),
            jsx("span", {
              key: "version",
              className: "ca-card-version",
              children: pluginVersion(entry) ? `v${pluginVersion(entry)}` : "—",
            }),
          ]),
          jsx("span", {
            key: "package",
            className: "ca-card-package",
            children: entry.author ? `${entry.name} · ${entry.author}` : entry.name,
          }),
          jsx("span", {
            key: "copy",
            className: "ca-card-copy",
            children: localizedText(entry.description, "暂无插件说明。"),
          }),
          jsx("span", { key: "footer", className: "ca-card-footer" }, [
            categoryLabel
              ? jsx("span", {
                  key: "category",
                  className: "ca-card-tag",
                  children: categoryLabel,
                })
              : null,
            jsx("span", {
              key: "meta",
              className: "ca-card-meta",
              children: [
                stars > 0
                  ? jsx("span", {
                      key: "stars",
                      className: "ca-card-stars",
                      title: `GitHub 星标 ${stars}`,
                      children: `★ ${formatMarketCount(stars)}`,
                    })
                  : null,
                jsx("span", {
                  key: "downloads",
                  children: downloads
                    ? `↓ ${downloads}/月 · ${entry.versions.length} 个版本`
                    : `${entry.versions.length} 个版本`,
                }),
              ],
            }),
            jsx(PluginStatus, { key: "status", state }),
          ]),
          jsx("span", {
            key: "actions",
            className: "ca-collection-actions",
          }, [
            jsx("button", {
              key: "open",
              type: "button",
              className: "ca-card-detail-action",
              "data-market-open": entry.name,
              onClick: () => onOpen(entry),
              children: "详情",
            }),
            // The card footer is where users scan, so the primary action is a
            // labelled button here rather than a tiny corner icon. The
            // `data-market-install-corner` hook is kept for the packaged UI
            // contract and the accessibility label still names the package.
            jsx("button", {
              key: "install",
              type: "button",
              className: "ca-card-install-action",
              "data-market-install": entry.name,
              "data-market-install-corner": entry.name,
              "data-state": builtIn
                ? "provided"
                : installing
                  ? "installing"
                  : installed
                    ? "installed"
                    : updateAvailable
                      ? "update"
                      : "idle",
              disabled: installing || installed || builtIn,
              title: builtIn
                ? pluginBuiltInLabel(entry)
                : installed
                  ? "已安装"
                  : "安装此插件",
              "aria-label": `${builtIn ? pluginBuiltInLabel(entry) : installed ? "已安装" : "安装"} ${entry.name}`,
              onClick: (event) => {
                event.stopPropagation();
                if (installing || installed || builtIn) return;
                onInstall(entry);
              },
            }, [
              jsx(Icon, {
                key: "icon",
                kind: builtIn || installed ? "check" : "download",
                size: 13,
              }),
              jsx("span", {
                key: "label",
                children: installing ? "安装中" : actionLabel,
              }),
            ]),
          ]),
        ],
      );
    }

    function TemplateMarketCard({ task, onUse }) {
      return jsx(
        "button",
        {
          type: "button",
          className: "ca-template-card",
          "data-template-market-card": task.id,
          "data-tone": task.kind,
          onClick: () => onUse(task.prompt),
          "aria-label": `使用${task.title}模板`,
        },
        [
          jsx("span", {
            key: "icon",
            className: "ca-template-icon",
            children: jsx(Icon, { kind: task.kind, size: 19 }),
          }),
          jsx("span", { key: "copy", className: "ca-template-copy" }, [
            jsx("strong", { key: "title", children: task.title }),
            jsx("span", { key: "detail", children: task.description }),
          ]),
          jsx("span", {
            key: "tag",
            className: "ca-template-tag",
            children: task.categoryLabel,
          }),
          jsx("span", { key: "arrow", className: "ca-template-arrow" },
            jsx(Icon, { kind: "arrow", size: 14 })),
        ],
      );
    }

    function normalizeMarkdownLine(line) {
      return String(line)
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "")
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1（$2）")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1");
    }

    function pluginDetailImageUrl(documentId, destination) {
      const id = String(documentId ?? "");
      const authored = String(destination ?? "")
        .trim()
        .replace(/^<|>$/g, "");
      if (
        id === "" ||
        authored === "" ||
        typeof document === "undefined"
      ) {
        return "";
      }
      if (/^https:\/\//iu.test(authored)) {
        try {
          const external = new URL(authored);
          return external.protocol === "https:" &&
            external.username === "" &&
            external.password === ""
            ? external.href
            : "";
        } catch {
          return "";
        }
      }
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/iu.test(authored)) return "";
      const url = new URL("api/plugin-market/detail-file", document.baseURI);
      url.searchParams.set("document", id);
      url.searchParams.set("path", authored);
      return url.href;
    }

    function markdownPluginImages(markdown, documentId) {
      const images = [];
      const seen = new Set();
      const source = String(markdown ?? "");
      const pattern =
        /!\[([^\]]*)\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+["'][^"']*["'])?\s*\)/gu;
      let match;
      while ((match = pattern.exec(source)) !== null) {
        const url = pluginDetailImageUrl(documentId, match[2]);
        if (url === "" || seen.has(url)) continue;
        seen.add(url);
        images.push({
          url,
          // Keep the authored alt verbatim. A generated placeholder would
          // defeat the preview filter, which treats an empty alt plus a
          // non-screenshot file name as README branding.
          alt: match[1].trim(),
          ...(match[1].trim() === ""
            ? { label: `插件预览 ${images.length + 1}` }
            : {}),
        });
        if (images.length >= 12) break;
      }
      return images.filter(isMeaningfulPluginPreview).slice(0, 4);
    }

    function PluginScreenshotGallery({ images }) {
      const [preview, setPreview] = useState(null);
      if (images.length === 0) return null;
      return jsx("div", {
        className: "ca-plugin-gallery",
        "data-shots": Math.min(images.length, 4),
      }, [
        images.map((image, index) =>
          jsx(
            "button",
            {
              key: `${image.url}-${index}`,
              type: "button",
              className: "ca-plugin-preview",
              "aria-label": `查看截图：${image.label || image.alt || "插件预览"}`,
              onClick: () => setPreview(image),
            },
            [
              jsx("img", {
                key: "image",
                src: image.url,
                alt: image.alt || image.label,
                loading: "eager",
                decoding: "async",
                referrerPolicy: "no-referrer",
              }),
              jsx("span", { key: "label", children: "查看大图" }),
            ],
          ),
        ),
        preview === null
          ? null
          : jsx(
              "div",
              {
                key: "lightbox",
                className: "ca-image-lightbox",
                role: "button",
                tabIndex: 0,
                "aria-label": "关闭截图预览",
                onClick: () => setPreview(null),
                onKeyDown: (event) => {
                  if (event.key === "Escape" || event.key === "Enter") {
                    setPreview(null);
                  }
                },
              },
              jsx("img", {
                src: preview.url,
                alt: preview.alt,
                onClick: (event) => event.stopPropagation(),
              }),
            ),
      ]);
    }

    function MarkdownDocument({ markdown }) {
      const lines = String(markdown ?? "").split(/\r?\n/).slice(0, 700);
      const content = [];
      let code = [];
      let inCode = false;
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index];
        if (/^\s*```/.test(line)) {
          if (inCode) {
            content.push(
              jsx("pre", {
                key: `code-${index}`,
                children: code.join("\n"),
              }),
            );
            code = [];
          }
          inCode = !inCode;
          continue;
        }
        if (inCode) {
          code.push(line);
          continue;
        }
        if (/^\s*!\[[^\]]*\]\([^)]*\)\s*$/.test(line)) continue;
        const heading = line.match(/^(#{1,4})\s+(.+)$/);
        if (heading) {
          const level = Math.min(4, Math.max(2, heading[1].length + 1));
          content.push(
            jsx(`h${level}`, {
              key: `heading-${index}`,
              children: normalizeMarkdownLine(heading[2]),
            }),
          );
          continue;
        }
        if (/^\s*[-*+]\s+/.test(line)) {
          content.push(
            jsx("div", {
              key: `item-${index}`,
              style: {
                display: "grid",
                gridTemplateColumns: "8px minmax(0, 1fr)",
                gap: "6px",
              },
            }, [
              jsx("span", {
                key: "dot",
                style: {
                  width: "3px",
                  height: "3px",
                  marginTop: "8px",
                  borderRadius: "50%",
                  background: "var(--ca-subtle)",
                },
              }),
              jsx("span", {
                key: "text",
                children: normalizeMarkdownLine(line.replace(/^\s*[-*+]\s+/, "")),
              }),
            ]),
          );
          continue;
        }
        if (line.trim() === "") continue;
        content.push(
          jsx("p", {
            key: `paragraph-${index}`,
            children: normalizeMarkdownLine(line.replace(/^>\s?/, "")),
          }),
        );
      }
      if (inCode && code.length > 0) {
        content.push(jsx("pre", { key: "code-tail", children: code.join("\n") }));
      }
      if (content.length === 0) {
        return jsx("div", {
          className: "ca-inline-state",
          children: "该版本没有提供更详细的说明。",
        });
      }
      return jsx("div", { className: "ca-markdown" }, content);
    }

    function InstallConfirmation({
      entry,
      version,
      install,
      onClose,
    }) {
      const [phase, setPhase] = useState("confirm");
      const [result, setResult] = useState(null);
      const compatible = version.compatibility?.compatible === true;
      const source = version.install?.spec ?? "";
      const registry = version.install?.registry ?? "默认 Registry";

      const runInstall = async () => {
        if (!compatible || phase === "installing") return;
        setPhase("installing");
        try {
          const value = await install(entry, version);
          setResult({ ok: true, value });
          setPhase("done");
        } catch (error) {
          setResult({
            ok: false,
            message: error instanceof Error ? error.message : String(error),
            errorCode:
              error instanceof Error && typeof error.errorCode === "string"
                ? error.errorCode
                : undefined,
          });
          setPhase("error");
        }
      };

      const close = () => onClose(phase === "done");
      return jsx(
        "div",
        {
          className: "ca-overlay-root ca-extension-page",
          "data-coreagent-install-dialog": entry.name,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            {
              key: "backdrop",
              className: "ca-dialog-backdrop",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget && phase !== "installing") close();
              },
            },
            jsx(
              "section",
              {
                className: "ca-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-labelledby": "ca-install-title",
              },
              [
                jsx("div", { key: "header", className: "ca-dialog-header" }, [
                  jsx("div", { key: "title", className: "ca-dialog-title" }, [
                    jsx("h2", {
                      key: "heading",
                      id: "ca-install-title",
                      children: "确认安装插件",
                    }),
                    jsx("p", {
                      key: "copy",
                      children: "将安装市场目录中固定版本，并使用包管理器执行。",
                    }),
                  ]),
                  jsx(
                    "button",
                    {
                      key: "close",
                      type: "button",
                      className: "ca-icon-button",
                      "aria-label": "关闭",
                      disabled: phase === "installing",
                      onClick: close,
                    },
                    jsx(Icon, { kind: "close", size: 15 }),
                  ),
                ]),
                jsx("div", { key: "facts", className: "ca-dialog-list" }, [
                  jsx("div", { key: "name", className: "ca-dialog-row" }, [
                    jsx("span", { children: "插件" }),
                    jsx("strong", {
                      children: localizedText(entry.title, entry.name),
                    }),
                  ]),
                  jsx("div", { key: "package", className: "ca-dialog-row" }, [
                    jsx("span", { children: "包名" }),
                    jsx("code", { children: entry.name }),
                  ]),
                  jsx("div", { key: "version", className: "ca-dialog-row" }, [
                    jsx("span", { children: "版本" }),
                    jsx("code", { children: version.version }),
                  ]),
                  jsx("div", { key: "author", className: "ca-dialog-row" }, [
                    jsx("span", { children: "作者" }),
                    jsx("strong", { children: entry.author ?? "未声明" }),
                  ]),
                  jsx("div", { key: "spec", className: "ca-dialog-row" }, [
                    jsx("span", { children: "安装来源" }),
                    jsx("code", { children: source || "市场未提供" }),
                  ]),
                  jsx("div", { key: "registry", className: "ca-dialog-row" }, [
                    jsx("span", { children: "Registry" }),
                    jsx("code", { children: registry }),
                  ]),
                  jsx("div", { key: "compat", className: "ca-dialog-row" }, [
                    jsx("span", { children: "兼容性" }),
                    jsx("strong", {
                      children: compatible
                        ? "兼容当前 DSH 版本"
                        : "与当前 DSH 版本不兼容",
                    }),
                  ]),
                ]),
                jsx("p", {
                  key: "note",
                  className: "ca-dialog-note",
                  children:
                    "来源与版本来自 awesome-dsh-plugin 社区目录。插件代码会在本机 DSH Runtime 中运行，请确认来源可信后再安装。",
                }),
                phase === "done"
                  ? jsx("div", {
                      key: "done",
                      className: "ca-dialog-result",
                      "data-tone": "success",
                    }, [
                      jsx("strong", {
                        key: "title",
                        children: result?.value?.application === "restart-required"
                          ? "安装完成，需重启生效"
                          : "安装完成",
                      }),
                      jsx("span", {
                        key: "copy",
                        children: result?.value?.restartReason
                          ? `已复核 Profile 与插件目录。重启原因：${pluginRestartReason(result.value.restartReason)}`
                          : "已复核 Profile、插件版本和运行入口，插件当前生效。",
                      }),
                    ])
                  : null,
                phase === "error"
                  ? jsx("div", {
                      key: "error",
                      className: "ca-dialog-result",
                      "data-tone": "error",
                      "data-coreagent-install-blocked":
                        result?.errorCode === "compatibility-conflict" ||
                        result?.errorCode === "not-published"
                          ? result.errorCode
                          : undefined,
                    }, [
                      jsx("strong", {
                        key: "title",
                        children:
                          result?.errorCode === "compatibility-conflict"
                            ? "版本冲突，已阻止安装"
                            : result?.errorCode === "not-published"
                            ? "插件未发布到公共 npm，已阻止安装"
                            : "安装未完成",
                      }),
                      jsx("span", {
                        key: "copy",
                        children: result?.message ?? "安装器未返回可识别结果。",
                      }),
                    ])
                  : null,
                jsx("div", { key: "footer", className: "ca-dialog-footer" }, [
                  jsx("button", {
                    key: "cancel",
                    type: "button",
                    className: "ca-dialog-button",
                    disabled: phase === "installing",
                    onClick: close,
                    children:
                      phase === "done"
                        ? "完成"
                        : phase === "error" &&
                          (result?.errorCode === "compatibility-conflict" ||
                            result?.errorCode === "not-published")
                        ? "关闭"
                        : "取消",
                  }),
                  phase === "done" ||
                  (phase === "error" &&
                    (result?.errorCode === "compatibility-conflict" ||
                      result?.errorCode === "not-published"))
                    ? null
                    : jsx("button", {
                        key: "install",
                        type: "button",
                        className: "ca-dialog-button",
                        "data-variant": "primary",
                        disabled: !compatible || phase === "installing",
                        onClick: runInstall,
                        children: phase === "installing" ? "正在安装…" : "确认安装",
                      }),
                ]),
              ],
            ),
          ),
        ],
      );
    }

    function PluginInstalledList({ market, reloadKey, onOpen }) {
      const [rows, setRows] = useState(null);
      const [status, setStatus] = useState("loading");
      const [error, setError] = useState("");
      const [busy, setBusy] = useState("");
      const [localKey, setLocalKey] = useState(0);

      useEffect(() => {
        let cancelled = false;
        setStatus(rows === null ? "loading" : "refreshing");
        const timeout = new Promise((resolve) => {
          window.setTimeout(() => resolve("timeout"), 8_000);
        });
        Promise.race([market.installed(), timeout])
          .then((value) => {
            if (cancelled) return;
            if (value === "timeout") {
              setRows((current) => current ?? []);
              setStatus("ready");
              return;
            }
            setRows(value);
            setStatus("ready");
          })
          .catch((reason) => {
            if (cancelled) return;
            setError(reason instanceof Error ? reason.message : String(reason));
            setRows([]);
            setStatus("ready");
          });
        return () => {
          cancelled = true;
        };
      }, [market, reloadKey, localKey]);

      const toggle = async (row, enabled) => {
        setBusy(row.name);
        try {
          await market.setEnabled(row.name, enabled);
          setLocalKey((value) => value + 1);
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setBusy("");
        }
      };

      const remove = async (row) => {
        setBusy(row.name);
        try {
          await market.remove(row.name);
          setLocalKey((value) => value + 1);
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setBusy("");
        }
      };

      if (status === "loading") {
        return jsx("div", {
          className: "ca-inline-state",
          "data-market-state": "installed-loading",
          children: "正在读取已安装插件…",
        });
      }
      if (!rows || rows.length === 0) {
        return jsx("div", { className: "ca-installed-empty-wrap" }, [
          jsx("div", {
            key: "state",
            className: "ca-inline-state",
            "data-market-state": "installed-empty",
            "data-tone": error !== "" ? "error" : undefined,
            children:
              error !== ""
                ? `无法读取已安装插件：${error}`
                : "还没有安装社区插件，切换到“发现”挑选一个。",
          }),
        ]);
      }

      return jsx("div", { className: "ca-installed-list" }, [
        error !== ""
          ? jsx("div", {
              key: "error",
              className: "ca-inline-banner",
              "data-tone": "error",
              children: error,
            })
          : null,
        ...rows.map((row) =>
          jsx("div", {
            key: row.name,
            className: "ca-installed-row",
            "data-installed-plugin": row.name,
            "data-disabled": row.enabled === false ? "true" : "false",
          }, [
            jsx("span", { key: "icon", className: "ca-installed-icon" },
              row.meta?.icon
                ? jsx("img", { src: row.meta.icon, alt: "" })
                : jsx(Icon, { kind: "plugins", size: 17 })),
            jsx("span", { key: "copy", className: "ca-installed-copy" }, [
              jsx("strong", {
                key: "title",
                children: localizedText(row.meta?.title, row.name),
              }),
              jsx("span", {
                key: "detail",
                children:
                  row.error?.diagnostic ??
                  localizedText(
                    row.meta?.description,
                    typeof row.description === "string" && row.description !== ""
                      ? row.description
                      : "社区插件",
                  ),
              }),
              jsx("code", { key: "version", children: row.version ? `v${row.version}` : row.name }),
            ]),
            jsx("span", { key: "state", className: "ca-installed-state", "data-tone":
              row.error ? "error" : row.enabled === false ? "muted" : "ok" },
              row.error ? "加载异常" : row.enabled === false ? "已停用" : "运行中"),
            jsx("span", { key: "actions", className: "ca-installed-actions" }, [
              onOpen
                ? jsx("button", {
                    key: "market",
                    type: "button",
                    className: "ca-ghost-button",
                    onClick: () => onOpen(row.name),
                    children: "在市场查看",
                  })
                : null,
              jsx("button", {
                key: "toggle",
                type: "button",
                className: "ca-ghost-button",
                disabled: busy === row.name || row.removable === false,
                onClick: () => toggle(row, row.enabled === false),
                children: row.enabled === false ? "启用" : "停用",
              }),
              jsx("button", {
                key: "remove",
                type: "button",
                className: "ca-ghost-button",
                "data-tone": "danger",
                disabled: busy === row.name || row.removable === false,
                onClick: () => remove(row),
                children: "移除",
              }),
            ]),
          ]),
        ),
      ]);
    }

    function MarketSourceMenu({ market, onChange }) {
      const [open, setOpen] = useState(false);
      const [adding, setAdding] = useState(false);
      const [title, setTitle] = useState("");
      const [url, setUrl] = useState("");
      const [error, setError] = useState("");
      const [sources, setSources] = useState(() => market.sources());
      const active = market.activeSource();
      const refresh = () => setSources(market.sources());
      const select = async (item) => {
        setError("");
        try {
          await market.selectSource(item.url);
          setOpen(false);
          refresh();
          onChange?.();
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      };
      const add = async () => {
        setError("");
        try {
          await market.addSource(title, url);
          setTitle("");
          setUrl("");
          setAdding(false);
          setOpen(false);
          refresh();
          onChange?.();
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      };
      const remove = async (item) => {
        setError("");
        try {
          await market.removeSource(item.url);
          refresh();
          onChange?.();
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
        }
      };
      return jsx("div", { className: "ca-source-menu" }, [
        jsx("button", {
          key: "trigger",
          type: "button",
          className: "ca-source-trigger",
          "aria-expanded": open ? "true" : "false",
          onClick: () => setOpen((value) => !value),
        }, [
          jsx(Icon, { key: "icon", kind: "market", size: 14 }),
          jsx("span", { key: "label", children: active?.title ?? "插件市场" }),
          jsx(Icon, { key: "chevron", kind: "chevron", size: 12 }),
        ]),
        open
          ? jsx("div", { key: "popover", className: "ca-source-popover" }, [
              ...sources.map((item) =>
                jsx("button", {
                  key: item.url,
                  type: "button",
                  className: "ca-source-option",
                  "data-active": item.url === active?.url ? "true" : "false",
                  onClick: () => select(item),
                }, [
                  jsx("span", { key: "copy" }, [
                    jsx("strong", { key: "title", children: item.title }),
                    jsx("small", { key: "detail", children: item.detail }),
                  ]),
                  item.id === "official" || item.id === "community"
                    ? null
                    : jsx("span", {
                        key: "remove",
                        role: "button",
                        tabIndex: 0,
                        className: "ca-source-remove",
                        onClick: (event) => {
                          event.stopPropagation();
                          void remove(item);
                        },
                        children: jsx(Icon, { kind: "close", size: 12 }),
                      }),
                  item.url === active?.url
                    ? jsx(Icon, { key: "check", kind: "check", size: 13 })
                    : null,
                ]),
              ),
              adding
                ? jsx("div", { key: "add", className: "ca-source-add" }, [
                    jsx("input", {
                      key: "title",
                      type: "text",
                      placeholder: "名称（可选）",
                      value: title,
                      onChange: (event) => setTitle(event.currentTarget.value),
                    }),
                    jsx("input", {
                      key: "url",
                      type: "url",
                      placeholder: "https://…/index.json",
                      value: url,
                      onChange: (event) => setUrl(event.currentTarget.value),
                    }),
                    jsx("div", { key: "actions", className: "ca-source-add-actions" }, [
                      jsx("button", {
                        key: "cancel",
                        type: "button",
                        className: "ca-ghost-button",
                        onClick: () => setAdding(false),
                        children: "取消",
                      }),
                      jsx("button", {
                        key: "save",
                        type: "button",
                        className: "ca-ghost-button",
                        "data-tone": "primary",
                        onClick: add,
                        children: "添加",
                      }),
                    ]),
                  ])
                : jsx("button", {
                    key: "manage",
                    type: "button",
                    className: "ca-source-manage",
                    onClick: () => setAdding(true),
                  }, [
                    jsx(Icon, { key: "icon", kind: "sliders", size: 13 }),
                    jsx("span", { key: "label", children: "管理索引源…" }),
                  ]),
              error !== ""
                ? jsx("div", {
                    key: "error",
                    className: "ca-source-error",
                    children: error,
                  })
                : null,
            ])
          : null,
      ]);
    }

    function PluginMarketPage({
      market,
      openPanel,
      startTask = () => {},
      embedded = false,
      initialTab = "discover",
    }) {
      const [tab, setTab] = useState(initialTab);
      const [query, setQuery] = useState("");
      const [category, setCategory] = useState("all");
      const [sort, setSort] = useState("stars");
      const initialMarket = useMemo(() => readPluginMarketCache(), []);
      const [result, setResult] = useState(initialMarket);
      const [status, setStatus] = useState(
        initialMarket === null ? "loading" : "ready",
      );
      const [error, setError] = useState("");
      const [popularity, setPopularity] = useState(() => readPopularityCache());
      const popularityRef = useRef(popularity);
      useEffect(() => {
        popularityRef.current = popularity;
      }, [popularity]);
      const [stars, setStars] = useState(() => readStarsCache());
      const starsRef = useRef(stars);
      useEffect(() => {
        starsRef.current = stars;
      }, [stars]);
      const [moreStatus, setMoreStatus] = useState("idle");
      const [reloadKey, setReloadKey] = useState(0);
      const [repairing, setRepairing] = useState(false);
      const warmedMarketIndexes = useRef(new Set());
      const [selected, setSelected] = useState(null);
      const [selectedVersion, setSelectedVersion] = useState("");
      const [detail, setDetail] = useState({ status: "idle" });
      const [confirming, setConfirming] = useState(false);
      const [cardInstallStates, setCardInstallStates] = useState({});
      const [cardInstallNotice, setCardInstallNotice] = useState("");

      useEffect(() => {
        if (tab !== "discover") return undefined;
        let cancelled = false;
        const text = query.trim();
        const cachedView = result !== null;
        if (text !== "") setStatus("searching");
        else if (!cachedView) setStatus("loading");
        setError("");
        const timer = window.setTimeout(async () => {
          // Index configuration is a one-time IPC+network write. Kick it off
          // in the background so the first search (and first paint) is not
          // blocked behind it; .search() runs the same ensure under the hood.
          void market.ensure().catch(() => undefined);
          try {
            const requestSort =
              sort === "published"
                ? { kind: "published", direction: "desc" }
                : text === ""
                  ? { kind: "index" }
                  : { kind: "relevance" };
            const answer = await market.search({
              text,
              ...(category === "all" ? {} : { category }),
              sort: requestSort,
              offset: 0,
              limit: 100,
            });
            if (cancelled) return;
            // Paint the catalogue from the index immediately. Registry and
            // GitHub metadata are enrichments and must not hold the first view.
            setResult({
              ...answer,
              entries: sortMarketEntries(
                answer.entries,
                sort,
                popularity,
                stars,
              ),
            });
            writePluginMarketCache({
              ...answer,
              entries: sortMarketEntries(
                answer.entries,
                sort,
                popularityRef.current,
                starsRef.current,
              ),
            });
            setStatus("ready");
            const answerIndex =
              typeof answer.url === "string" ? answer.url : "";
            if (
              answerIndex !== "" &&
              !warmedMarketIndexes.current.has(answerIndex)
            ) {
              warmedMarketIndexes.current.add(answerIndex);
              window.setTimeout(() => {
                void market
                  .search({
                    text: "coreagent-search-warmup",
                    sort: { kind: "relevance" },
                    offset: 0,
                    limit: 1,
                    fetchedAt: answer.fetchedAt,
                  })
                  .catch(() => {
                    warmedMarketIndexes.current.delete(answerIndex);
                  });
              }, 300);
            }
            loadPluginPopularity(answer.entries.slice(0, 40), popularity)
              .then((nextPopularity) => {
                if (cancelled) return;
                popularityRef.current = nextPopularity;
                setPopularity(nextPopularity);
                setResult((current) =>
                  current === null
                    ? current
                    : {
                        ...current,
                        entries: sortMarketEntries(
                          current.entries,
                          sort,
                          nextPopularity,
                          starsRef.current,
                        ),
                      },
                );
              })
              .catch(() => undefined);
            // Stars arrive after the first paint so the index stays snappy.
            loadPluginStars(answer.entries.slice(0, 100), stars)
              .then((nextStars) => {
                if (cancelled) return;
                starsRef.current = nextStars;
                setStars(nextStars);
                setResult((current) => {
                  if (current === null) return current;
                  return {
                    ...current,
                    entries: sortMarketEntries(
                      current.entries,
                      sort,
                      popularityRef.current,
                      nextStars,
                    ),
                  };
                });
              })
              .catch(() => undefined);
          } catch (reason) {
            if (cancelled) return;
            setError(reason instanceof Error ? reason.message : String(reason));
            setStatus("error");
          }
        }, text === "" ? 0 : 220);
        return () => {
          cancelled = true;
          window.clearTimeout(timer);
        };
      }, [market, query, category, sort, reloadKey, tab]);

      const categories = useMemo(() => {
        const metadata = result?.metadata?.categories ?? {};
        return [
          { id: "all", label: "全部" },
          ...Object.entries(metadata).map(([id, value]) => ({
            id,
            label: localizedText(value?.title, id),
          })),
        ];
      }, [result]);

      const categoryLabels = useMemo(
        () =>
          Object.fromEntries(
            categories.map((item) => [item.id, item.label]),
          ),
        [categories],
      );

      const installedCount = useMemo(
        () =>
          (result?.entries ?? []).filter(
            (entry) => entry.installation?.status === "installed",
          ).length,
        [result],
      );

      useEffect(() => {
        if (selected === null || selectedVersion === "") {
          setDetail({ status: "idle" });
          return undefined;
        }
        let cancelled = false;
        setDetail({ status: "loading" });
        market
          .detail(selected, selectedVersion)
          .then((value) => {
            if (cancelled) return;
            setDetail({ status: "ready", value });
          })
          .catch((reason) => {
            if (cancelled) return;
            setDetail({
              status: "error",
              error: reason instanceof Error ? reason.message : String(reason),
            });
          });
        return () => {
          cancelled = true;
        };
      }, [market, selected?.name, selectedVersion]);

      const openEntry = (entry) => {
        setSelected(entry);
        setSelectedVersion(pluginVersion(entry));
      };

      const installFromCard = async (entry) => {
        const version =
          entry.versions.find(
            (item) => item.version === pluginVersion(entry),
          ) ??
          entry.versions.find(
            (item) => item.compatibility?.compatible === true,
          );
        if (version === undefined) {
          setCardInstallNotice(`${entry.name} 没有可安装的兼容版本`);
          return;
        }
        setCardInstallStates((current) => ({
          ...current,
          [entry.name]: { phase: "installing", message: "正在安装…" },
        }));
        setCardInstallNotice(`正在安装 ${entry.name}@${version.version}`);
        try {
          const result = await market.install(entry, version);
          setCardInstallStates((current) => ({
            ...current,
            [entry.name]: {
              phase: "installed",
              message: result?.message ?? "已安装",
            },
          }));
          setCardInstallNotice(
            result?.message ??
              `${entry.name}@${version.version} 已安装`,
          );
          setReloadKey((value) => value + 1);
        } catch (reason) {
          const message =
            reason instanceof Error ? reason.message : String(reason);
          setCardInstallStates((current) => ({
            ...current,
            [entry.name]: { phase: "error", message },
          }));
          setCardInstallNotice(`${entry.name} 安装失败：${message}`);
        }
      };

      const closeDetail = () => {
        setSelected(null);
        setSelectedVersion("");
        setDetail({ status: "idle" });
      };

      const loadMore = async () => {
        if (!result || result.nextOffset === null || moreStatus === "loading") return;
        setMoreStatus("loading");
        try {
          const text = query.trim();
          const next = await market.search({
            text,
            ...(category === "all" ? {} : { category }),
            sort:
              sort === "published"
                ? { kind: "published", direction: "desc" }
                : text === ""
                  ? { kind: "index" }
                  : { kind: "relevance" },
            offset: result.nextOffset,
            limit: 100,
            fetchedAt: result.fetchedAt,
          });
          const nextPopularity = await loadPluginPopularity(
            next.entries,
            popularity,
          );
          setPopularity(nextPopularity);
          const nextStars = await loadPluginStars(next.entries, stars);
          setStars(nextStars);
          setResult((current) => {
            const merged = {
              ...next,
              entries: sortMarketEntries(
                [...(current?.entries ?? []), ...next.entries],
                sort,
                nextPopularity,
                nextStars,
              ),
            };
            writePluginMarketCache(merged);
            return merged;
          });
          setMoreStatus("idle");
        } catch {
          setMoreStatus("error");
        }
      };

      const closeInstall = (succeeded) => {
        setConfirming(false);
        if (succeeded) {
          closeDetail();
          setReloadKey((value) => value + 1);
        }
      };

      const selectedVersionRecord =
        selected?.versions.find((item) => item.version === selectedVersion) ??
        null;
      const detailImages = useMemo(
        () =>
          detail.status === "ready" &&
          detail.value?.status === "found"
            ? markdownPluginImages(
                detail.value.markdown,
                detail.value.document,
              )
            : [],
        [detail],
      );

      if (selected !== null && selectedVersionRecord !== null) {
        const state = pluginBuiltIn(selected)
          ? { label: pluginBuiltInLabel(selected), tone: "provided" }
          : pluginState(selected);
        const compatible = selectedVersionRecord.compatibility?.compatible === true;
        const installAllowed =
          compatible &&
          !pluginBuiltIn(selected) &&
          selected.installation?.status !== "installed" &&
          selected.installation?.status !== "provided";
        const source = selectedVersionRecord.install?.spec ?? "";
        return jsx(
          "main",
          {
            className: embedded
              ? "ca-plugin-tab-embedded ca-extension-page"
              : "ca-page ca-extension-page",
            "data-coreagent-page": PANEL_ID_MARKET,
            "data-coreagent-market-detail": selected.name,
            "data-embedded": embedded ? "true" : "false",
          },
          [
            jsx(CoreAgentStyles, { key: "styles" }),
            jsx(
              "div",
              { key: "scroll", className: "ca-page-scroll" },
              jsx("div", { className: embedded ? "ca-plugin-tab-body" : "ca-shell" }, [
                jsx("div", { key: "back", style: { marginBottom: "18px" } },
                  jsx("button", {
                    type: "button",
                    className: "ca-back-button",
                    onClick: closeDetail,
                  }, [
                    jsx(Icon, { key: "icon", kind: "back", size: 14 }),
                    jsx("span", { key: "label", children: "返回插件市场" }),
                  ]),
                ),
                jsx("section", { key: "detail", className: "ca-detail ca-detail-v2" }, [
                  jsx("header", { key: "head", className: "ca-detail-hero" }, [
                    jsx("span", {
                      key: "icon",
                      className: "ca-detail-hero-icon",
                      children: jsx(PluginMark, { entry: selected }),
                    }),
                    jsx("div", { key: "title", className: "ca-detail-title-block" }, [
                      jsx("span", { key: "kicker", className: "ca-kicker", children:
                        (categoryLabels[selected.metadata?.category] ??
                          selected.metadata?.category ??
                          "社区插件").toUpperCase() }),
                      jsx("h1", {
                        key: "heading",
                        className: "ca-detail-title",
                        children: localizedText(selected.title, selected.name),
                      }),
                      jsx("div", { key: "badges", className: "ca-detail-badges" }, [
                        jsx("code", { key: "package", children: selected.name }),
                        selected.author
                          ? jsx("span", { key: "author", children: selected.author })
                          : null,
                        jsx("span", { key: "version", children: `v${selectedVersionRecord.version}` }),
                        marketEntryStars(selected, stars) > 0
                          ? jsx("span", { key: "stars", title: "GitHub 星标", children:
                              `★ ${formatMarketCount(marketEntryStars(selected, stars))}` })
                          : null,
                        jsx("span", {
                          key: "state",
                          className: "ca-detail-state-pill",
                          "data-tone": state.tone,
                          children: state.label,
                        }),
                      ]),
                    ]),
                    jsx("div", { key: "actions", className: "ca-detail-actions" }, [
                      selected.repository?.url || selected.homepage
                        ? jsx("button", {
                            key: "home",
                            type: "button",
                            className: "ca-action-button",
                            onClick: () =>
                              openExternalUrl(
                                selected.repository?.url ?? selected.homepage,
                              ),
                          }, [
                            jsx(Icon, { key: "icon", kind: "arrow", size: 13 }),
                            jsx("span", { key: "label", children: "项目主页" }),
                          ])
                        : null,
                      installAllowed
                        ? jsx("button", {
                            key: "install",
                            type: "button",
                            className: "ca-action-button",
                            "data-variant": "primary",
                            onClick: () => setConfirming(true),
                          }, [
                            jsx(Icon, { key: "icon", kind: "download", size: 14 }),
                            jsx("span", {
                              key: "label",
                              children:
                                selected.installation?.status === "update-available"
                                  ? "更新到此版本"
                                  : "安装",
                            }),
                          ])
                        : jsx("button", {
                            key: "disabled",
                            type: "button",
                            className: "ca-action-button",
                            "data-state":
                              pluginBuiltIn(selected)
                                ? "built-in"
                                : selected.installation?.status === "installed"
                                ? "installed"
                                : undefined,
                            disabled: true,
                            children: [
                              pluginBuiltIn(selected) ||
                              selected.installation?.status === "installed"
                                ? jsx(Icon, {
                                    key: "icon",
                                    kind: "check",
                                    size: 14,
                                  })
                                : null,
                              jsx("span", {
                                key: "label",
                                children:
                                  pluginBuiltIn(selected)
                                    ? pluginBuiltInLabel(selected)
                                    : selected.installation?.status === "installed"
                                      ? "已安装"
                                      : "当前版本不兼容",
                              }),
                            ],
                          }),
                    ]),
                  ]),
                  jsx("div", { key: "stats", className: "ca-detail-stats" }, [
                    jsx("div", { key: "version", className: "ca-detail-stat" }, [
                      jsx("span", { children: "当前选择" }),
                      jsx("strong", { children: selectedVersionRecord.version }),
                    ]),
                    jsx("div", { key: "downloads", className: "ca-detail-stat" }, [
                      jsx("span", { children: "npm 月下载" }),
                      jsx("strong", {
                        children:
                          formatDownloadCount(
                            popularity[selected.name]?.monthlyDownloads,
                          ) || "暂无数据",
                      }),
                    ]),
                    jsx("div", { key: "compat", className: "ca-detail-stat" }, [
                      jsx("span", { children: "DSH 兼容性" }),
                      jsx("strong", { children: compatible ? "兼容" : "不兼容" }),
                    ]),
                    jsx("div", { key: "kind", className: "ca-detail-stat" }, [
                      jsx("span", { children: "安装来源" }),
                      jsx("strong", { children:
                        selectedVersionRecord.install?.registry
                          ? "自定义 Registry"
                          : "Registry / npm" }),
                    ]),
                  ]),
                  jsx("div", { key: "detail-layout", className: "ca-detail-layout" }, [
                    jsx("div", { key: "main", className: "ca-detail-main" }, [
                      jsx("section", {
                        key: "about",
                        className: "ca-detail-panel ca-detail-section",
                      }, [
                        jsx("div", { key: "head", className: "ca-detail-panel-head" }, [
                          jsx("h2", { key: "title", children: "插件说明" }),
                          jsx("span", { key: "source", children: "来自市场目录" }),
                        ]),
                        jsx("p", {
                          key: "copy",
                          className: "ca-detail-copy",
                          children: localizedText(
                            selected.description,
                            "该插件未提供目录说明。",
                          ),
                        }),
                      ]),
                      detailImages.length > 0
                        ? jsx("section", {
                            key: "gallery",
                            className: "ca-detail-section ca-detail-panel",
                          }, [
                            jsx("div", { key: "head", className: "ca-detail-doc-head" }, [
                              jsx("h2", { key: "title", children: "界面预览" }),
                              jsx("span", {
                                key: "count",
                                children: `${detailImages.length} 张截图`,
                              }),
                            ]),
                            jsx(PluginScreenshotGallery, {
                              key: "images",
                              images: detailImages,
                            }),
                          ])
                        : null,
                      jsx("section", {
                        key: "readme",
                        className: "ca-detail-panel ca-detail-section",
                      }, [
                        jsx("div", { key: "head", className: "ca-detail-doc-head" }, [
                          jsx("h2", { key: "title", children: "详细说明" }),
                          detail.status === "ready" &&
                          detail.value?.status === "found"
                            ? jsx("span", {
                                key: "state",
                                children: "市场 README",
                              })
                            : null,
                        ]),
                        detail.status === "loading"
                          ? jsx("div", {
                              key: "loading",
                              className: "ca-inline-state",
                              children: "正在读取市场详情…",
                            })
                          : detail.status === "error"
                            ? jsx("div", {
                                key: "error",
                                className: "ca-inline-state",
                                "data-tone": "error",
                                children: `详情读取失败：${detail.error}`,
                              })
                            : detail.status === "ready" &&
                                detail.value?.status === "found"
                              ? jsx(MarkdownDocument, {
                                  key: "markdown",
                                  markdown: detail.value.markdown,
                                })
                              : jsx("div", {
                                  key: "empty",
                                  className: "ca-inline-state",
                                  children: "该版本没有提供更详细的说明。",
                                }),
                      ]),
                    ]),
                    jsx("aside", { key: "aside", className: "ca-detail-aside" }, [
                      jsx("section", { key: "install", className: "ca-detail-panel" }, [
                        jsx("div", { key: "head", className: "ca-detail-panel-head" }, [
                          jsx("h2", { key: "title", children: "安装信息" }),
                          jsx("span", {
                            key: "compat",
                            children: compatible ? "兼容当前版本" : "版本不兼容",
                          }),
                        ]),
                        jsx("div", { key: "facts", className: "ca-detail-facts" }, [
                          jsx("div", { key: "package", className: "ca-detail-fact" }, [
                            jsx("span", { children: "包名" }),
                            jsx("code", { title: selected.name, children: selected.name }),
                          ]),
                          jsx("div", { key: "version", className: "ca-detail-fact" }, [
                            jsx("span", { children: "版本" }),
                            jsx("strong", {
                              children: selectedVersionRecord.version,
                            }),
                          ]),
                          jsx("div", { key: "author", className: "ca-detail-fact" }, [
                            jsx("span", { children: "作者" }),
                            jsx("strong", {
                              children: selected.author || "未声明",
                            }),
                          ]),
                          jsx("div", { key: "registry", className: "ca-detail-fact" }, [
                            jsx("span", { children: "Registry" }),
                            jsx("code", {
                              title:
                                selectedVersionRecord.install?.registry ??
                                "默认 Registry",
                              children:
                                selectedVersionRecord.install?.registry
                                  ? "自定义"
                                  : "默认 Registry",
                            }),
                          ]),
                          jsx("div", { key: "spec", className: "ca-detail-fact" }, [
                            jsx("span", { children: "安装来源" }),
                            jsx("code", {
                              title: source || "市场未提供",
                              children: source || "市场未提供",
                            }),
                          ]),
                        ]),
                      ]),
                      jsx("section", { key: "versions", className: "ca-detail-panel" }, [
                        jsx("div", { key: "head", className: "ca-detail-panel-head" }, [
                          jsx("h2", { key: "title", children: "可安装版本" }),
                          jsx("span", {
                            key: "count",
                            children: `${selected.versions.length} 个`,
                          }),
                        ]),
                        jsx(
                          "div",
                          { key: "list", className: "ca-version-list" },
                          selected.versions.map((item) =>
                            jsx(
                              "button",
                              {
                                key: item.version,
                                type: "button",
                                className: "ca-version-chip",
                                "aria-pressed":
                                  item.version === selectedVersion ? "true" : "false",
                                disabled: item.compatibility?.compatible !== true,
                                onClick: () => setSelectedVersion(item.version),
                                title:
                                  item.compatibility?.compatible === true
                                    ? `选择 ${item.version}`
                                    : "与当前 DSH 版本不兼容",
                              },
                              [
                                jsx("span", {
                                  key: "version",
                                  children: item.version,
                                }),
                                item.version === pluginVersion(selected)
                                  ? jsx("span", {
                                      key: "default",
                                      style: { marginLeft: "5px", opacity: 0.68 },
                                      children: "推荐",
                                    })
                                  : null,
                              ],
                            ),
                          ),
                        ),
                      ]),
                      jsx("details", {
                        key: "source",
                        className: "ca-detail-source",
                      }, [
                        jsx("summary", { children: "安装详情与来源" }),
                        jsx("div", { className: "ca-dialog-list" }, [
                          jsx("div", { key: "spec", className: "ca-dialog-row" }, [
                            jsx("span", { children: "固定来源" }),
                            jsx("code", { children: source || "市场未提供" }),
                          ]),
                          jsx("div", { key: "registry", className: "ca-dialog-row" }, [
                            jsx("span", { children: "Registry" }),
                            jsx("code", {
                              children:
                                selectedVersionRecord.install?.registry ??
                                "默认 Registry",
                            }),
                          ]),
                          jsx("div", { key: "repository", className: "ca-dialog-row" }, [
                            jsx("span", { children: "项目主页" }),
                            jsx("code", {
                              children:
                                selected.repository?.url ??
                                selected.homepage ??
                                "未声明",
                            }),
                          ]),
                        ]),
                      ]),
                    ]),
                  ]),
                ]),
              ]),
            ),
            confirming
              ? jsx(InstallConfirmation, {
                  key: "install-dialog",
                  entry: selected,
                  version: selectedVersionRecord,
                  install: market.install,
                  onClose: closeInstall,
                })
              : null,
          ],
        );
      }

      return jsx(
        "main",
        {
          className: embedded
            ? "ca-plugin-tab-embedded ca-extension-page"
            : "ca-page ca-extension-page",
          "data-coreagent-page": PANEL_ID_MARKET,
          "data-plugin-tab": embedded ? tab : undefined,
          "data-embedded": embedded ? "true" : "false",
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            { key: "scroll", className: "ca-page-scroll" },
            jsx("div", {
              className: embedded ? "ca-plugin-tab-body" : "ca-shell",
            }, [
              embedded
                ? jsx("header", {
                    key: "embedded-header",
                    className: "ca-embedded-market-head",
                  }, [
                    jsx("div", { key: "copy", className: "ca-embedded-market-copy" }, [
                      jsx("h2", { key: "title", children: "插件市场" }),
                      jsx("p", {
                        key: "detail",
                        children:
                          "搜索社区扩展，查看来源、兼容性与星标，再交给 DSH 安装。",
                      }),
                    ]),
                    jsx("div", { key: "tools", className: "ca-market-head-tools" }, [
                      jsx(MarketSourceMenu, {
                        key: "embedded-source",
                        market,
                        onChange: () => {
                          setResult(null);
                          setStatus("loading");
                          market.resetSourceConfiguration?.();
                          setReloadKey((value) => value + 1);
                        },
                      }),
                      jsx("button", {
                        key: "embedded-refresh",
                        type: "button",
                        className: "ca-icon-button",
                        title: "刷新",
                        "aria-label": "刷新插件目录",
                        onClick: () => {
                          setResult(null);
                          setReloadKey((value) => value + 1);
                        },
                      }, jsx(Icon, { kind: "refresh", size: 15 })),
                    ]),
                  ])
                : null,
              embedded
                ? null
                : jsx("header", { key: "header", className: "ca-market-head" }, [
                jsx("div", { key: "copy", className: "ca-market-head-copy" }, [
                  jsx("span", { key: "kicker", className: "ca-kicker", children: "COREAGENT EXTENSIONS" }),
                  jsx("h1", { key: "title", className: "ca-title", children: "插件" }),
                  jsx("p", { key: "subtitle", className: "ca-subtitle", children: "浏览插件市场，同时管理当前已安装的扩展" }),
                ]),
                jsx("div", { key: "tools", className: "ca-market-head-tools" }, [
                  jsx(MarketSourceMenu, {
                    key: "source",
                    market,
                    onChange: () => {
                      setResult(null);
                      setStatus("loading");
                      market.resetSourceConfiguration?.();
                      setReloadKey((value) => value + 1);
                    },
                  }),
                  jsx("button", {
                    key: "refresh",
                    type: "button",
                    className: "ca-icon-button",
                    title: "刷新",
                    "aria-label": "刷新插件目录",
                    onClick: () => {
                      setResult(null);
                      setReloadKey((value) => value + 1);
                    },
                  }, jsx(Icon, { kind: "refresh", size: 15 })),
                ]),
              ]),
              embedded
                ? null
                : jsx("div", { key: "tabs", className: "ca-tabs", role: "tablist" }, [
                jsx("button", {
                  key: "installed",
                  type: "button",
                  role: "tab",
                  "aria-selected": tab === "installed" ? "true" : "false",
                  onClick: () => setTab("installed"),
                  children: "已安装",
                }),
                jsx("button", {
                  key: "discover",
                  type: "button",
                  role: "tab",
                  "aria-selected": tab === "discover" ? "true" : "false",
                  onClick: () => setTab("discover"),
                  children: "发现",
                }),
              ]),
              tab === "installed"
                ? jsx(PluginInstalledList, {
                    key: "installed-list",
                    market,
                    reloadKey,
                    onOpen: async (name) => {
                      setTab("discover");
                      setQuery(name);
                    },
                  })
                : [
              jsx("div", { key: "security", className: "ca-security-line" }, [
                jsx(Icon, { key: "icon", kind: "shield", size: 15 }),
                jsx("span", {
                  key: "copy",
                  children:
                    "扩展按需安装。来源、版本、兼容性和星标会在安装前展示。",
                }),
              ]),
              jsx("div", { key: "toolbar", className: "ca-collection-toolbar" }, [
                jsx(SearchField, {
                  key: "search",
                  value: query,
                  onChange: setQuery,
                  placeholder: "搜索插件、作者或关键词",
                  label: "搜索插件市场",
                }),
                jsx("div", { key: "sort", className: "ca-segmented", role: "group", "aria-label": "排序" }, [
                  jsx("button", {
                    key: "stars",
                    type: "button",
                    "aria-pressed": sort === "stars" ? "true" : "false",
                    onClick: () => setSort("stars"),
                    children: "星标最多",
                  }),
                  jsx("button", {
                    key: "downloads",
                    type: "button",
                    "aria-pressed": sort === "downloads" ? "true" : "false",
                    onClick: () => setSort("downloads"),
                    children: "热门下载",
                  }),
                  jsx("button", {
                    key: "index",
                    type: "button",
                    "aria-pressed": sort === "index" ? "true" : "false",
                    onClick: () => setSort("index"),
                    children: "推荐",
                  }),
                  jsx("button", {
                    key: "published",
                    type: "button",
                    "aria-pressed": sort === "published" ? "true" : "false",
                    onClick: () => setSort("published"),
                    children: "最近发布",
                  }),
                ]),
              ]),
              jsx(
                "div",
                {
                  key: "categories",
                  className: "ca-category-row",
                  role: "toolbar",
                  "aria-label": "插件分类",
                },
                categories.map((item) =>
                  jsx(
                    "button",
                    {
                      key: item.id,
                      type: "button",
                      className: "ca-chip",
                      "aria-pressed": category === item.id ? "true" : "false",
                      onClick: () => setCategory(item.id),
                    },
                    jsx("span", { children: item.label }),
                  ),
                ),
              ),
              status === "loading"
                ? jsx("div", {
                    key: "loading",
                    className: "ca-inline-state",
                    "data-market-state": "loading",
                    children: "正在读取插件目录…",
                  })
                : status === "searching"
                  ? jsx("div", {
                      key: "searching",
                      className: "ca-inline-state",
                      "data-market-state": "searching",
                      children: `正在搜索“${query.trim()}”…`,
                    })
                : status === "error"
                  ? jsx("div", {
                      key: "error",
                      className: "ca-inline-state",
                      "data-market-state": "error",
                      "data-tone": "error",
                    }, [
                      jsx("span", { key: "copy", children: `插件目录不可用：${error}` }),
                      jsx("button", {
                        key: "retry",
                        type: "button",
                        className: "ca-load-more",
                        disabled: repairing,
                        onClick: () => {
                          if (repairing) return;
                          const bridge =
                            typeof window === "undefined"
                              ? undefined
                              : window.coreagent;
                          if (
                            typeof bridge?.repairPluginMarket !== "function"
                          ) {
                            setReloadKey((value) => value + 1);
                            return;
                          }
                          setRepairing(true);
                          void bridge
                            .repairPluginMarket()
                            .catch(() => null)
                            .then(() => {
                              setRepairing(false);
                              setReloadKey((value) => value + 1);
                            });
                        },
                        children: repairing ? "修复中" : "重试",
                      }),
                    ])
                  : result && result.entries.length > 0
                    ? jsx("div", { key: "results" }, [
                        jsx("div", { key: "head", className: "ca-section-head" }, [
                          jsx("h2", { key: "title", children: "社区插件" }),
                          jsx("span", {
                            key: "result",
                            children: `已显示 ${result.entries.length} / ${result.total}`,
                          }),
                        ]),
                        jsx(
                          "div",
                          { key: "grid", className: "ca-collection-grid" },
                          result.entries.map((entry) =>
                            jsx(MarketCard, {
                              key: entry.name,
                              entry,
                              categoryLabel:
                                categoryLabels[entry.metadata?.category] ??
                                entry.metadata?.category ??
                                "",
                              monthlyDownloads:
                                popularity[entry.name]?.monthlyDownloads,
                              stars: marketEntryStars(entry, stars),
                              onOpen: openEntry,
                              installState: cardInstallStates[entry.name],
                              onInstall: installFromCard,
                            }),
                          ),
                        ),
                        result.nextOffset !== null
                          ? jsx("button", {
                              key: "more",
                              type: "button",
                              className: "ca-load-more",
                              disabled: moreStatus === "loading",
                              onClick: loadMore,
                              children:
                                moreStatus === "loading"
                                  ? "正在加载…"
                                  : moreStatus === "error"
                                    ? "加载失败，点击重试"
                                    : "加载更多",
                            })
                          : null,
                      ])
                    : jsx("div", {
                        key: "empty",
                        className: "ca-inline-state",
                        "data-market-state": "empty",
                        children: "没有匹配的插件，请调整关键词或分类。",
                      }),
              cardInstallNotice !== ""
                ? jsx("div", {
                    key: "install-notice",
                    className: "ca-market-install-notice",
                    "data-tone": Object.values(cardInstallStates).some(
                      (item) => item?.phase === "error",
                    )
                      ? "error"
                      : "success",
                    role: "status",
                    children: cardInstallNotice,
                  })
                : null,
              ],
            ]),
          ),
        ],
      );
    }

    function CoreAgentDiscoverTab({
      market,
      openPanel = () => {},
    }) {
      return jsx(PluginMarketPage, {
        market,
        openPanel,
        embedded: true,
        initialTab: "discover",
      });
    }

    function skillScope(skill) {
      const source = String(skill.source ?? "");
      if (source.includes("project")) {
        return { id: "workspace", label: "工作区" };
      }
      if (source === "bundled" || source === "runtime") {
        return { id: "builtin", label: "内置" };
      }
      if (source === "custom" || source.includes("user")) {
        return { id: "personal", label: "个人" };
      }
      if (
        source === "market" ||
        source === "skillhub" ||
        source.includes("clawhub") ||
        source === "skillsh"
      ) {
        return { id: "market", label: "市场" };
      }
      return { id: "personal", label: "技能目录" };
    }

    function skillInvocationLabel(skill) {
      return skill.modelInvocable && skill.userInvocable
        ? "模型 / 手动"
        : skill.modelInvocable
          ? "仅模型"
          : skill.userInvocable
            ? "仅手动"
            : "不可调用";
    }

    function SkillCard({ skill, marketEntry, onOpen, featured = false }) {
      const scope = skillScope(skill);
      const visual = inferSkillVisual(skill);
      const market =
        skill?.metadata?.market && typeof skill.metadata.market === "object"
          ? skill.metadata.market
          : null;
      const sourceEntry =
        marketEntry ??
        (market
          ? {
              name: skill.name,
              iconUrl: market.iconUrl,
            }
          : null);
      return jsx(
        "button",
        {
          type: "button",
          className: "ca-collection-card ca-skill-card",
          "data-dsh-skill": skill.name,
          "data-featured": featured ? "true" : "false",
          "data-installed": "true",
          "data-tone": visual.color,
          onClick: () => onOpen(skill),
          "aria-label": `查看已安装技能 ${skill.name}`,
        },
        [
          jsx("span", {
            key: "icon",
            className: "ca-collection-icon",
            children: sourceEntry?.iconUrl
              ? jsx(MarketSkillIcon, {
                  entry: sourceEntry,
                  fallback: visual.icon,
                })
              : jsx("span", {
                  className: "ca-skill-tile",
                  "data-tone": visual.color,
                  children: jsx(Icon, { kind: visual.icon, size: 21 }),
                }),
          }),
          jsx("span", { key: "heading", className: "ca-card-heading" }, [
            jsx("span", {
              key: "title",
              className: "ca-card-title",
              children: skill.name,
            }),
            jsx("span", {
              key: "add",
              className: "ca-skill-card-plus",
              "data-installed": "true",
              "aria-label": "已安装",
              children: jsx(Icon, { kind: "check", size: 14 }),
            }),
          ]),
          jsx("span", {
            key: "scope",
            className: "ca-skill-scope-line",
          }, [
            jsx("span", { key: "source", children: scope.label }),
            jsx("span", {
              key: "mode",
              children: skillInvocationLabel(skill),
            }),
            market?.origin
              ? jsx("span", {
                  key: "origin",
                  className: "ca-skill-origin",
                  title: market.origin,
                  children: market.origin,
                })
              : null,
          ]),
          jsx("span", {
            key: "copy",
            className: "ca-card-copy",
            children: skill.description || "暂无技能说明。",
          }),
          jsx("span", { key: "footer", className: "ca-card-footer" }, [
            jsx("span", {
              key: "kind",
              className: "ca-card-tag",
              children: scope.label,
            }),
            jsx("span", {
              key: "command",
              className: "ca-card-meta",
              children: `/${skill.name}`,
            }),
            market?.downloads
              ? jsx("span", {
                  key: "downloads",
                  className: "ca-card-meta",
                  children: `↓ ${formatMarketCount(market.downloads)}`,
                })
              : null,
            jsx(PluginStatus, {
              key: "status",
              state: { label: "已安装", tone: "installed" },
            }),
          ]),
        ],
      );
    }

    function AddSkillMenu({ onMarket, onUpload, onCreate }) {
      const [open, setOpen] = useState(false);
      const rootRef = useRef(null);
        const triggerRef = useRef(null);

      useEffect(() => {
        if (!open) return undefined;
        const closeOutside = (event) => {
          if (
            rootRef.current !== null &&
            !rootRef.current.contains(event.target)
          ) {
            setOpen(false);
          }
        };
        const closeEscape = (event) => {
          if (event.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", closeOutside);
        document.addEventListener("keydown", closeEscape);
        return () => {
          document.removeEventListener("mousedown", closeOutside);
          document.removeEventListener("keydown", closeEscape);
        };
      }, [open]);

      const choose = (action) => {
        setOpen(false);
        action();
      };

      return jsx(
        "div",
        { className: "ca-add-menu", ref: rootRef },
        [
          jsx(
            "button",
            {
              key: "trigger",
              type: "button",
              className: "ca-add-menu-trigger",
              ref: triggerRef,
              "data-skill-add-trigger": "true",
              "aria-haspopup": "menu",
              "aria-expanded": open ? "true" : "false",
              onClick: () => setOpen((value) => !value),
            },
            [
              jsx(Icon, { key: "plus", kind: "plus", size: 15 }),
              jsx("span", { key: "label", children: "添加技能" }),
              jsx(Icon, { key: "chevron", kind: "chevron", size: 13 }),
            ],
          ),
          open
            ? jsx(
                "div",
                {
                  key: "menu",
                  className: "ca-add-menu-popover",
                  role: "menu",
                  "data-anchored-to": "skill-add-trigger",
                  "data-skill-add-menu": "open",
                },
                [
                  jsx(
                    "button",
                    {
                      key: "browse",
                      type: "button",
                      className: "ca-add-menu-item",
                      role: "menuitem",
                      onClick: () => choose(onMarket),
                    },
                    [
                      jsx("span", {
                        key: "icon",
                        className: "ca-add-menu-icon",
                        children: jsx(Icon, { kind: "search", size: 15 }),
                      }),
                      jsx("span", { key: "copy", className: "ca-add-menu-copy" }, [
                        jsx("strong", { key: "title", children: "从 SkillHub 查找" }),
                        jsx("small", { key: "detail", children: "在线搜索并安装" }),
                      ]),
                    ],
                  ),
                  jsx(
                    "button",
                    {
                      key: "upload",
                      type: "button",
                      className: "ca-add-menu-item",
                      role: "menuitem",
                      onClick: () => choose(onUpload),
                    },
                    [
                      jsx("span", {
                        key: "icon",
                        className: "ca-add-menu-icon",
                        children: jsx(Icon, { kind: "upload", size: 15 }),
                      }),
                      jsx("span", { key: "copy", className: "ca-add-menu-copy" }, [
                        jsx("strong", { key: "title", children: "上传技能" }),
                        jsx("small", { key: "detail", children: "SKILL.md、ZIP 或文件夹" }),
                      ]),
                    ],
                  ),
                  jsx(
                    "button",
                    {
                      key: "create",
                      type: "button",
                      className: "ca-add-menu-item",
                      role: "menuitem",
                      onClick: () => choose(onCreate),
                    },
                    [
                      jsx("span", {
                        key: "icon",
                        className: "ca-add-menu-icon",
                        children: jsx(Icon, { kind: "edit", size: 15 }),
                      }),
                      jsx("span", { key: "copy", className: "ca-add-menu-copy" }, [
                        jsx("strong", {
                          key: "title",
                          children: "通过对话创建",
                        }),
                        jsx("small", {
                          key: "detail",
                          children: "调用 skills-create 写入系统技能目录",
                        }),
                      ]),
                    ],
                  ),
                ],
              )
            : null,
        ],
      );
    }

    function formatMarketCount(value) {
      const count = Number(value);
      if (!Number.isFinite(count) || count <= 0) return "";
      if (count >= 1_000_000) {
        return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1)}m`;
      }
      if (count >= 1_000) {
        return `${(count / 1_000).toFixed(count >= 100_000 ? 0 : 1)}k`;
      }
      return String(Math.floor(count));
    }

    function marketEntryOrigin(entry) {
      if (entry.source === "skillsh") {
        return `${entry.repository ?? "skills.sh"}/${entry.skillId ?? ""}`;
      }
      if (entry.source === "skillhub") {
        return `@${entry.owner ?? "skillhub"}/${entry.slug ?? entry.name}`;
      }
      return `${entry.owner ?? "ClawHub"}/${entry.slug ?? entry.name}`;
    }

    function marketEntryInstalled(entry, installedNames) {
      const candidates = [
        entry.name,
        entry.slug,
        entry.skillId,
      ]
        .filter((value) => typeof value === "string" && value !== "")
        .map((value) => value.toLocaleLowerCase("en"));
      return candidates.some((value) => installedNames.has(value));
    }

    function skillBuiltInLabel(entry) {
      const id = String(entry.id ?? "").toLocaleLowerCase("en");
      return /^anthropics\/skills\/(?:pptx|docx|xlsx|pdf)$/.test(id)
        ? "已内置文档能力"
        : "已内置";
    }

    function skillMarketBuiltIn(entry) {
      const id = String(entry.id ?? "").toLocaleLowerCase("en");
      return /^anthropics\/skills\/(?:pptx|docx|xlsx|pdf)$/.test(id);
    }

    function skillMarketEntryVisual(entry) {
      const text = `${entry.name} ${entry.summary}`.toLocaleLowerCase("zh-CN");
      if (/ppt|slide|deck|presentation|演示|汇报/.test(text)) {
        return { icon: "presentation", color: "amber", label: "演示" };
      }
      if (/excel|sheet|table|csv|spreadsheet|表格|数据/.test(text)) {
        return { icon: "data", color: "green", label: "数据" };
      }
      if (/pdf|docx?|word|document|文档|报告/.test(text)) {
        return { icon: "document", color: "blue", label: "文档" };
      }
      if (/search|research|browser|web|调研|检索|搜索/.test(text)) {
        return { icon: "research", color: "cyan", label: "调研" };
      }
      if (/code|git|test|dev|工程|代码/.test(text)) {
        return { icon: "engineering", color: "violet", label: "工程" };
      }
      if (/memory|context|记忆|上下文/.test(text)) {
        return { icon: "message", color: "rose", label: "记忆" };
      }
      return { icon: "skills", color: "slate", label: "通用" };
    }

    /**
     * Community plugin READMEs sometimes use branding artwork or version
     * badges as their only images. Those are not useful UI previews, and a
     * single giant wordmark makes the plugin detail page look broken. Keep
     * real application screenshots and drop obvious non-product images.
     */
    function isMeaningfulPluginPreview(image) {
      const alt = String(image?.alt ?? "").trim();
      const url = String(image?.url ?? "");
      const haystack = `${alt} ${url}`.toLocaleLowerCase("en");
      const urlLooksLikeScreenshot =
        /(?:screenshot|screen[-_]?shot|preview|demo|example|usage|界面|截图|预览)/iu.test(
          url,
        );
      // Only a caption that explicitly describes a product view qualifies.
      // README wordmarks ("DSH", "verify", "Protocol") reach us as alt text and
      // used to be rendered as giant hero art on the detail page.
      const altLooksLikeScreenshot =
        /(?:截图|界面|预览|示例|效果|screenshot|screen\s?shot|preview|demo|interface|ui\b)/iu.test(
          alt,
        );
      const altWords = alt.split(/\s+/u).filter((word) => word !== "");
      // Images without a descriptive alt are usually README wordmarks,
      // shields.io badges or decorative branding. Keep them only when the
      // file name itself says it is a product screenshot.
      if (alt === "" && !urlLooksLikeScreenshot) return false;
      if (!urlLooksLikeScreenshot && !altLooksLikeScreenshot) return false;
      if (
        altWords.length <= 2 &&
        /^(?:dsh|deepseek|harness|verified?|verify|loads?|protocol|downloads?|node|license|badge|logo|banner|cover|preview)$/iu.test(
          altWords.join(" "),
        )
      ) {
        return false;
      }
      if (
        /(?:shields\.io|badge\.fury|badgen\.net|img\.shields|travis-ci|codecov\.io|snyk\.io)/iu.test(
          url,
        ) ||
        /(?:^|\b)(?:dsh|deepseek|harness)\s*(?:v?\d+(?:\.\d+){1,3}|版本|version|verify|logo)(?:\b|$)/iu.test(
          haystack,
        ) ||
        /(?:版本号|version badge|wordmark|logo|banner|cover|封面|标题图|social preview)/iu.test(
          haystack,
        ) ||
        /(?:^|[\/_.-])(?:dsh[-_]?(?:logo|badge|banner|cover)|verified?|version|wordmark)(?:[\/_.-]|$)/iu.test(
          url,
        ) ||
        /\b(?:awesome dsh plugin|downloads|protocol|node|license|mit|wordmark)\b/iu.test(
          alt,
        )
      ) {
        return false;
      }
      return true;
    }

    const marketIconCache = new Map();

    function MarketSkillIcon({ entry, fallback }) {
      const [source, setSource] = useState(null);
      useEffect(() => {
        const value = entry.iconUrl;
        if (typeof value !== "string" || !value.startsWith("https://")) {
          setSource(null);
          return undefined;
        }
        if (marketIconCache.has(value)) {
          setSource(marketIconCache.get(value) ?? null);
          return undefined;
        }
        let cancelled = false;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        bridge
          ?.cacheRemoteImage?.(value)
          .then((result) => {
            if (cancelled) return;
            const dataUrl =
              result?.ok && typeof result.dataUrl === "string"
                ? result.dataUrl
                : null;
            marketIconCache.set(value, dataUrl);
            setSource(dataUrl);
          })
          .catch(() => {
            if (!cancelled) setSource(null);
          });
        return () => {
          cancelled = true;
        };
      }, [entry.iconUrl]);
      return source
        ? jsx("img", {
            src: source,
            alt: "",
            loading: "lazy",
            draggable: false,
          })
        : jsx(SkillGlyph, { entry, fallback });
    }

    function SkillGlyph({ entry, fallback }) {
      return jsx("span", {
        className: "ca-skill-glyph",
        "aria-hidden": "true",
        children: jsx(Icon, { kind: fallback, size: 18 }),
      });
    }

    function SkillMarketCard({
      entry,
      installed,
      builtIn,
      builtInLabel,
      installState,
      onInstall,
    }) {
      const visual = skillMarketEntryVisual(entry);
      const state =
        installState?.phase ??
        (builtIn ? "built-in" : installed ? "installed" : "idle");
      const installing = state === "installing";
      const complete = state === "installed";
      const failed = state === "error";
      const feedback =
        installState?.message ??
        (builtIn
          ? "该能力已随 CoreAgent 提供，无需安装"
          : complete || installed
            ? "已加入当前技能目录"
            : "");
      return jsx(
        "article",
        {
          className: "ca-skill-market-card",
          "data-skill-market-entry": `${entry.source}:${entry.id}`,
          "data-source": entry.source,
          "data-installed": complete || installed ? "true" : "false",
          "data-built-in": builtIn ? "true" : "false",
          "data-tone": visual.color,
        },
        [
          jsx("span", {
            key: "icon",
            className: "ca-skill-market-icon",
            children: jsx(MarketSkillIcon, {
              entry,
              fallback: visual.icon,
            }),
          }),
          jsx("span", { key: "head", className: "ca-skill-market-card-head" }, [
            jsx("span", {
              key: "row",
              className: "ca-skill-market-title-row",
            }, [
              jsx("h3", {
                key: "title",
                className: "ca-skill-market-card-title",
                title: entry.name,
                children: entry.name,
              }),
            ]),
            jsx("span", {
              key: "origin",
              className: "ca-skill-market-origin",
              title: marketEntryOrigin(entry),
              children: marketEntryOrigin(entry),
            }),
          ]),
          jsx(
            "button",
            {
              key: "action",
              type: "button",
              className: "ca-skill-market-action",
              "data-state":
                builtIn
                  ? "built-in"
                  : complete || installed
                    ? "installed"
                    : state,
              disabled: complete || installed || installing || builtIn,
              title:
                builtIn
                  ? `${entry.name} 已由 CoreAgent 内置`
                  : complete || installed
                  ? `${entry.name} 已安装`
                  : `下载安装 ${entry.name}`,
              "aria-label": builtIn
                ? `${entry.name} 已内置`
                : complete || installed
                ? `${entry.name} 已安装`
                : `下载安装 ${entry.name}`,
              onClick: () => onInstall(entry),
            },
            [
              jsx(Icon, {
                key: "icon",
                kind: builtIn
                  ? "check"
                  : complete || installed
                  ? "check"
                  : installing
                    ? "refresh"
                    : "download",
                size: 12,
              }),
              jsx("span", {
                key: "label",
                children: builtIn
                  ? builtInLabel
                  : complete || installed
                  ? "已安装"
                  : installing
                    ? "下载中"
                    : failed
                      ? "重试"
                      : "下载",
              }),
            ],
          ),
          jsx("span", {
            key: "source",
            className: "ca-skill-market-source",
            children: [
              jsx("span", {
                key: "label",
                children: visual.label,
              }),
            ],
          }),
          jsx("p", {
            key: "copy",
            className: "ca-skill-market-copy",
            children:
              entry.summary ||
              "来自 SkillHub 的社区技能。",
          }),
          jsx("div", { key: "footer", className: "ca-skill-market-footer" }, [
            jsx("div", { key: "trailing", className: "ca-skill-market-trailing" }, [
              jsx("div", { key: "stats", className: "ca-skill-market-stats" }, [
                entry.downloads
                  ? jsx("span", {
                      key: "downloads",
                      children: `↓ ${formatMarketCount(entry.downloads)}`,
                    })
                  : null,
                entry.installs
                  ? jsx("span", {
                      key: "installs",
                      children: `+ ${formatMarketCount(entry.installs)} 安装`,
                    })
                  : null,
                entry.stars
                  ? jsx("span", {
                      key: "stars",
                      children: `★ ${formatMarketCount(entry.stars)}`,
                    })
                  : null,
              ]),
              builtIn || complete || installed
                ? jsx("span", {
                    key: "installed-badge",
                    className: "ca-skill-market-installed-badge",
                    "data-built-in": builtIn ? "true" : "false",
                    children: [
                      jsx(Icon, {
                        key: "icon",
                        kind: "check",
                        size: 10,
                      }),
                      jsx("span", {
                        key: "label",
                        children: builtIn ? builtInLabel : "已安装",
                      }),
                    ],
                  })
                : null,
            ]),
            feedback
              ? jsx("span", {
                  key: "feedback",
                  className: "ca-skill-market-feedback",
                  "data-tone": failed ? "error" : builtIn || complete || installed ? "success" : "neutral",
                  title: feedback,
                  children: feedback,
                })
              : null,
          ]),
        ],
      );
    }

    function SkillMarketDialog({ installedSkills, onClose, onInstalled }) {
      const [query, setQuery] = useState("");
      const [phase, setPhase] = useState("loading");
      const [catalogue, setCatalogue] = useState([]);
      const catalogueRef = useRef([]);
      const [error, setError] = useState("");
      const loadedRef = useRef(false);
      const [notice, setNotice] = useState("");
      const [reloadKey, setReloadKey] = useState(0);
      const [installStates, setInstallStates] = useState({});
      const [sort, setSort] = useState("popular");
      const requestSequence = useRef(0);

      const installedNames = useMemo(() => {
        const names = new Set();
        for (const skill of installedSkills ?? []) {
          if (typeof skill?.name === "string" && skill.name !== "") {
            names.add(skill.name.toLocaleLowerCase("en"));
          }
        }
        return names;
      }, [installedSkills]);

      useEffect(() => {
        const closeEscape = (event) => {
          if (event.key === "Escape") onClose();
        };
        document.addEventListener("keydown", closeEscape);
        return () => document.removeEventListener("keydown", closeEscape);
      }, [onClose]);

      useEffect(() => {
        let cancelled = false;
        const sequence = ++requestSequence.current;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        if (typeof bridge?.searchSkillMarket !== "function") {
          setCatalogue([]);
          catalogueRef.current = [];
          setError("桌面技能市场服务不可用。");
          setPhase("error");
          return undefined;
        }
        if (!loadedRef.current) setPhase("loading");
        setError("");
        setNotice("");
        const timer = window.setTimeout(
          () => {
            bridge
              .searchSkillMarket({ query, source: "skillhub" })
              .then((value) => {
                // Ignore responses for earlier keystrokes. Without this guard
                // a slow featured-list request can replace a newer search.
                if (cancelled || sequence !== requestSequence.current) return;
                const next = Array.isArray(value) ? value : [];
                catalogueRef.current = next;
                setCatalogue(next);
                loadedRef.current = true;
                setPhase(next.length === 0 ? "empty" : "ready");
              })
              .catch((reason) => {
                if (cancelled || sequence !== requestSequence.current) return;
                setError(
                  reason instanceof Error ? reason.message : String(reason),
                );
                if (catalogueRef.current.length > 0) {
                  setNotice("刷新失败，当前显示上次加载的技能。");
                  setPhase("ready");
                } else {
                  setPhase("error");
                }
              });
          },
          query.trim() === "" ? 0 : 280,
        );
        return () => {
          cancelled = true;
          window.clearTimeout(timer);
        };
      }, [query, reloadKey]);

      const entries = useMemo(() => {
        return [...catalogue].sort((left, right) => {
          if (sort === "name") {
            return left.name.localeCompare(right.name, "zh-CN");
          }
          const leftScore =
            left.installs ?? left.downloads ?? left.stars ?? 0;
          const rightScore =
            right.installs ?? right.downloads ?? right.stars ?? 0;
          return (
            rightScore - leftScore ||
            left.name.localeCompare(right.name, "zh-CN")
          );
        });
      }, [catalogue, sort]);

      const install = async (entry) => {
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        const key = `${entry.source}:${entry.id}`;
        if (typeof bridge?.installSkillFromMarket !== "function") {
          setInstallStates((current) => ({
            ...current,
            [key]: {
              phase: "error",
              message: "桌面技能市场服务不可用。",
            },
          }));
          return;
        }
        setInstallStates((current) => ({
          ...current,
          [key]: { phase: "installing", message: "正在下载并校验" },
        }));
        try {
          const request =
            entry.source === "skillhub"
              ? {
                  source: "skillhub",
                  owner: entry.owner,
                  slug: entry.slug,
                  name: entry.name,
                }
              : entry.source === "clawhub"
              ? {
                  source: "clawhub",
                  owner: entry.owner,
                  slug: entry.slug,
                  name: entry.name,
                }
              : {
                  source: "skillsh",
                  repository: entry.repository,
                  skillId: entry.skillId,
                  name: entry.name,
                };
          const result = await bridge.installSkillFromMarket(request);
          if (!result.ok) {
            setInstallStates((current) => ({
              ...current,
              [key]: { phase: "error", message: result.message },
            }));
            return;
          }
          setInstallStates((current) => ({
            ...current,
            [key]: {
              phase: "installed",
              message: result.name ? `${result.name} 已安装` : "安装完成",
            },
          }));
          onInstalled(result);
          window.setTimeout(() => {
            void refreshHarnessAfterSkillChange(PANEL_ID_SKILLS);
          }, 500);
        } catch (reason) {
          setInstallStates((current) => ({
            ...current,
            [key]: {
              phase: "error",
              message: reason instanceof Error ? reason.message : String(reason),
            },
          }));
        }
      };

      return jsx(
        "div",
        {
          className: "ca-overlay-root ca-extension-page",
          "data-coreagent-skill-market": phase,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            {
              key: "backdrop",
              className: "ca-dialog-backdrop",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget) onClose();
              },
            },
            jsx(
              "section",
              {
                className: "ca-dialog ca-skill-market-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-labelledby": "ca-skill-market-title",
              },
              [
                jsx("div", { key: "header", className: "ca-dialog-header" }, [
                  jsx("div", { key: "title", className: "ca-dialog-title" }, [
                    jsx("h2", {
                      key: "heading",
                      id: "ca-skill-market-title",
                      children: "技能市场",
                    }),
                    jsx("p", {
                      key: "copy",
                      children:
                        "发现 SkillHub 社区技能，下载后由 CoreAgent 在本地校验并安装。",
                    }),
                  ]),
                  jsx(
                    "button",
                    {
                      key: "close",
                      type: "button",
                      className: "ca-icon-button",
                      "aria-label": "关闭",
                      onClick: onClose,
                    },
                    jsx(Icon, { kind: "close", size: 15 }),
                  ),
                ]),
                jsx("div", { key: "top", className: "ca-skill-market-top" }, [
                  jsx("div", {
                    key: "hero",
                    className: "ca-skill-market-hero",
                  }, [
                    jsx("span", {
                      key: "mark",
                      className: "ca-skill-market-hero-mark",
                      children: jsx(Icon, {
                        kind: "market",
                        size: 24,
                      }),
                    }),
                    jsx("div", {
                      key: "copy",
                      className: "ca-skill-market-hero-copy",
                    }, [
                      jsx("strong", {
                        key: "title",
                        children: "扩展你的 Agent",
                      }),
                      jsx("span", {
                        key: "detail",
                        children:
                          "从社区发现经过整理的工作技能，安装后立即可用。",
                      }),
                    ]),
                    jsx("span", {
                      key: "count",
                      className: "ca-skill-market-hero-count",
                      "data-skill-market-count": entries.length,
                      children:
                        entries.length > 0
                          ? `${entries.length} 项`
                          : phase === "loading"
                            ? "读取中"
                            : "0 项",
                    }),
                  ]),
                  jsx(
                    "div",
                    {
                      key: "search",
                      className: "ca-skill-market-search-row",
                    },
                    [
                      jsx(SearchField, {
                        key: "field",
                        value: query,
                        onChange: setQuery,
                        placeholder: "搜索技能，例如 PPT、PDF、数据分析",
                        label: "搜索技能市场",
                      }),
                      jsx(
                        "button",
                        {
                          key: "refresh",
                          type: "button",
                          className: "ca-skill-market-refresh",
                          "aria-label": "刷新技能市场",
                          onClick: () => setReloadKey((value) => value + 1),
                        },
                        jsx(Icon, { kind: "refresh", size: 15 }),
                      ),
                    ],
                  ),
                  jsx("div", { key: "meta", className: "ca-skill-market-meta" }, [
                    jsx("div", {
                      key: "copy",
                      className: "ca-skill-market-meta-copy",
                    }, [
                      jsx(Icon, {
                        key: "icon",
                        kind: notice ? "info" : "shield",
                        size: 13,
                      }),
                      jsx("span", {
                        key: "text",
                        "data-skill-market-notice": notice ? "true" : "false",
                        children:
                          notice ||
                          "SkillHub 社区技能，本地校验后安装，不上传工作区内容。",
                      }),
                    ]),
                    jsx("span", {
                      key: "source-pill",
                      className: "ca-skill-market-source-pill",
                      children: "SkillHub",
                    }),
                    jsx(
                      "div",
                      {
                        key: "sort",
                        className: "ca-skill-market-sort",
                        role: "group",
                        "aria-label": "排序",
                      },
                      [
                        ["popular", "热门"],
                        ["name", "名称"],
                      ].map(([value, label]) =>
                        jsx("button", {
                          key: value,
                          type: "button",
                          "aria-pressed": sort === value ? "true" : "false",
                          onClick: () => setSort(value),
                          children: label,
                        }),
                      ),
                    ),
                  ]),
                ]),
                jsx("div", {
                  key: "results",
                  className: "ca-skill-market-results",
                  "data-skill-market-state": phase,
                }, [
                  phase === "ready"
                    ? jsx("div", {
                        key: "result-head",
                        className: "ca-skill-market-result-head",
                      }, [
                        jsx("div", {
                          key: "copy",
                          className: "ca-skill-market-result-copy",
                        }, [
                          jsx("strong", {
                            key: "title",
                            children: query.trim() === "" ? "热门技能" : "搜索结果",
                          }),
                          jsx("span", {
                            key: "detail",
                            children:
                              query.trim() === ""
                                ? "按下载热度排序，点击即可安装"
                                : `与“${query.trim()}”相关`,
                          }),
                        ]),
                        jsx("span", {
                          key: "count",
                          className: "ca-skill-market-result-count",
                          children: `${entries.length} 项`,
                        }),
                      ])
                    : null,
                  phase === "loading"
                    ? jsx("div", {
                        key: "loading",
                        className: "ca-skill-market-state",
                      }, jsx("div", {}, [
                        jsx(Icon, { key: "icon", kind: "search", size: 22 }),
                        jsx("strong", {
                          key: "title",
                          children: query.trim() === "" ? "正在读取热门技能" : "正在搜索技能",
                        }),
                        jsx("span", {
                          key: "copy",
                          children:
                            "首次读取可能需要几秒，也可以继续输入更精确的关键词。",
                        }),
                      ]))
                    : phase === "error"
                      ? jsx("div", {
                          key: "error",
                          className: "ca-skill-market-state",
                        }, jsx("div", {}, [
                          jsx(Icon, { key: "icon", kind: "info", size: 22 }),
                          jsx("strong", {
                            key: "title",
                            children: "技能市场暂时不可用",
                          }),
                          jsx("span", { key: "copy", children: error }),
                          jsx("button", {
                            key: "retry",
                            type: "button",
                            className: "ca-dialog-button",
                            onClick: () => setReloadKey((value) => value + 1),
                            children: "重新加载",
                          }),
                        ]))
                      : phase === "empty"
                        ? jsx("div", {
                            key: "empty",
                            className: "ca-skill-market-state",
                          }, jsx("div", {}, [
                            jsx(Icon, { key: "icon", kind: "search", size: 22 }),
                            jsx("strong", {
                              key: "title",
                              children: "没有匹配的在线技能",
                            }),
                            jsx("span", {
                              key: "copy",
                              children:
                                "尝试使用英文名称、产品名或更短的关键词，例如 pdf、ppt、research。",
                            }),
                          ]))
                        : jsx("div", {
                            key: "grid",
                            className: "ca-skill-market-grid",
                          }, entries.map((entry) =>
                            jsx(SkillMarketCard, {
                              key: `${entry.source}:${entry.id}`,
                              entry,
                              installed: marketEntryInstalled(
                                entry,
                                installedNames,
                              ),
                              installState:
                                installStates[`${entry.source}:${entry.id}`],
                              builtIn: skillMarketBuiltIn(entry),
                              builtInLabel: skillBuiltInLabel(entry),
                              onInstall: install,
                            }),
                          )),
                ]),
              ],
            ),
          ),
        ],
      );
    }

    function SkillImportDialog({ onClose, onChanged }) {
      const [phase, setPhase] = useState("idle");
      const [result, setResult] = useState(null);

      const choose = async (source) => {
        const bridge = typeof window === "undefined" ? undefined : window.coreagent;
        if (!bridge?.importSkill) {
          setResult({ ok: false, message: "桌面文件选择服务不可用。" });
          setPhase("error");
          return;
        }
        setPhase("importing");
        try {
          const value = await bridge.importSkill(source);
          if (value.canceled) {
            setPhase("idle");
            return;
          }
          setResult(value);
          if (!value.ok) {
            setPhase("error");
            return;
          }
          setPhase("done");
          onChanged(value);
          window.setTimeout(() => {
            void refreshHarnessAfterSkillChange(PANEL_ID_SKILLS);
          }, 700);
        } catch (error) {
          setResult({
            ok: false,
            message: error instanceof Error ? error.message : String(error),
          });
          setPhase("error");
        }
      };

      const close = () => {
        if (phase !== "importing") onClose();
      };

      return jsx(
        "div",
        {
          className: "ca-overlay-root ca-extension-page",
          "data-coreagent-skill-import-dialog": phase,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            {
              key: "backdrop",
              className: "ca-dialog-backdrop",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget) close();
              },
            },
            jsx(
              "section",
              {
                className: "ca-dialog ca-skill-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-labelledby": "ca-skill-import-title",
              },
              [
                jsx("div", { key: "header", className: "ca-dialog-header" }, [
                  jsx("div", { key: "title", className: "ca-dialog-title" }, [
                    jsx("h2", {
                      key: "heading",
                      id: "ca-skill-import-title",
                      children: "上传技能",
                    }),
                    jsx("p", {
                      key: "copy",
                      children:
                        "导入后保存到 CoreAgent 的 DSH 用户技能目录，并在当前技能目录中刷新。",
                    }),
                  ]),
                  jsx(
                    "button",
                    {
                      key: "close",
                      type: "button",
                      className: "ca-icon-button",
                      "aria-label": "关闭",
                      disabled: phase === "importing",
                      onClick: close,
                    },
                    jsx(Icon, { kind: "close", size: 15 }),
                  ),
                ]),
                phase === "done"
                  ? jsx("div", {
                      key: "done",
                      className: "ca-dialog-result",
                      "data-tone": "success",
                    }, [
                      jsx("strong", { key: "title", children: "技能已导入" }),
                      jsx("span", {
                        key: "copy",
                        children: `${result?.name ?? "技能"} 已写入本地技能目录，可由 DSH 技能注册表发现。`,
                      }),
                    ])
                  : jsx("div", {
                      key: "choices",
                      className: "ca-skill-choice-grid",
                    }, [
                      jsx("button", {
                        key: "folder",
                        type: "button",
                        className: "ca-skill-choice",
                        disabled: phase === "importing",
                        onClick: () => choose("folder"),
                      }, [
                        jsx("span", {
                          key: "icon",
                          className: "ca-skill-choice-icon",
                          children: jsx(Icon, { kind: "folder", size: 17 }),
                        }),
                        jsx("strong", { key: "title", children: "选择技能文件夹" }),
                        jsx("span", {
                          key: "copy",
                          children: "文件夹根目录或一级子目录中需要包含 SKILL.md。",
                        }),
                      ]),
                      jsx("button", {
                        key: "file",
                        type: "button",
                        className: "ca-skill-choice",
                        disabled: phase === "importing",
                        onClick: () => choose("file"),
                      }, [
                        jsx("span", {
                          key: "icon",
                          className: "ca-skill-choice-icon",
                          children: jsx(Icon, { kind: "upload", size: 17 }),
                        }),
                        jsx("strong", { key: "title", children: "选择技能文件" }),
                        jsx("span", {
                          key: "copy",
                          children: "支持单个 SKILL.md 或不超过 20 MB 的 ZIP 技能包。",
                        }),
                      ]),
                    ]),
                phase === "error"
                  ? jsx("div", {
                      key: "error",
                      className: "ca-dialog-result",
                      "data-tone": "error",
                    }, [
                      jsx("strong", { key: "title", children: "导入未完成" }),
                      jsx("span", {
                        key: "copy",
                        children: result?.message ?? "无法导入该技能。",
                      }),
                    ])
                  : null,
                jsx("p", {
                  key: "note",
                  className: "ca-dialog-note",
                  children:
                    "出于安全考虑会拒绝符号链接、路径穿越、同名覆盖和超大技能包。导入不会自动执行技能中的代码。",
                }),
                jsx("div", { key: "footer", className: "ca-dialog-footer" }, [
                  phase === "done" || phase === "error"
                    ? jsx("button", {
                        key: "another",
                        type: "button",
                        className: "ca-dialog-button",
                        onClick: () => {
                          setResult(null);
                          setPhase("idle");
                        },
                        children: "重新选择",
                      })
                    : null,
                  jsx("button", {
                    key: "cancel",
                    type: "button",
                    className: "ca-dialog-button",
                    disabled: phase === "importing",
                    onClick: close,
                    children: phase === "done" ? "完成" : "取消",
                  }),
                  phase === "importing"
                    ? jsx("span", {
                        key: "status",
                        className: "ca-dialog-button",
                        "aria-live": "polite",
                        children: "正在导入…",
                      })
                    : null,
                ]),
              ],
            ),
          ),
        ],
      );
    }

    function SkillCreateDialog({ onClose, onChanged }) {
      const [name, setName] = useState("");
      const [description, setDescription] = useState("");
      const [whenToUse, setWhenToUse] = useState("");
      const [instructions, setInstructions] = useState("");
      const [modelInvocable, setModelInvocable] = useState(true);
      const [userInvocable, setUserInvocable] = useState(true);
      const [phase, setPhase] = useState("idle");
      const [result, setResult] = useState(null);

      const validName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name.trim());
      const canCreate =
        validName &&
        description.trim() !== "" &&
        instructions.trim() !== "" &&
        (modelInvocable || userInvocable) &&
        phase !== "creating";

      const submit = async () => {
        if (!canCreate) return;
        const bridge = typeof window === "undefined" ? undefined : window.coreagent;
        if (!bridge?.createSkill) {
          setResult({ ok: false, message: "桌面技能服务不可用。" });
          setPhase("error");
          return;
        }
        setPhase("creating");
        try {
          const value = await bridge.createSkill({
            name: name.trim(),
            description: description.trim(),
            whenToUse: whenToUse.trim() === "" ? null : whenToUse.trim(),
            instructions: instructions.trim(),
            modelInvocable,
            userInvocable,
          });
          setResult(value);
          if (!value.ok) {
            setPhase("error");
            return;
          }
          setPhase("done");
          onChanged(value);
        } catch (error) {
          setResult({
            ok: false,
            message: error instanceof Error ? error.message : String(error),
          });
          setPhase("error");
        }
      };

      const close = () => {
        if (phase !== "creating") onClose();
      };

      return jsx(
        "div",
        {
          className: "ca-overlay-root ca-extension-page",
          "data-coreagent-skill-create-dialog": phase,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            {
              key: "backdrop",
              className: "ca-dialog-backdrop",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget) close();
              },
            },
            jsx(
              "section",
              {
                className: "ca-dialog ca-skill-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-labelledby": "ca-skill-create-title",
              },
              [
                jsx("div", { key: "header", className: "ca-dialog-header" }, [
                  jsx("div", { key: "title", className: "ca-dialog-title" }, [
                    jsx("h2", {
                      key: "heading",
                      id: "ca-skill-create-title",
                      children: "创建技能",
                    }),
                    jsx("p", {
                      key: "copy",
                      children:
                        "生成标准 SKILL.md，并保存到 CoreAgent 的 DSH 用户技能目录。",
                    }),
                  ]),
                  jsx(
                    "button",
                    {
                      key: "close",
                      type: "button",
                      className: "ca-icon-button",
                      "aria-label": "关闭",
                      disabled: phase === "creating",
                      onClick: close,
                    },
                    jsx(Icon, { kind: "close", size: 15 }),
                  ),
                ]),
                phase === "done"
                  ? jsx("div", {
                      key: "done",
                      className: "ca-dialog-result",
                      "data-tone": "success",
                    }, [
                      jsx("strong", { key: "title", children: "技能已创建" }),
                      jsx("span", {
                        key: "copy",
                        children: `${result?.name ?? name} 已写入本地技能目录。新任务和刷新后的技能目录可以使用它。`,
                      }),
                    ])
                  : jsx("div", { key: "form", className: "ca-skill-form" }, [
                      jsx("label", { key: "name", className: "ca-skill-field" }, [
                        jsx("span", { children: "技能标识" }),
                        jsx("input", {
                          type: "text",
                          value: name,
                          maxLength: 64,
                          placeholder: "例如 weekly-report",
                          "aria-label": "技能标识",
                          "aria-invalid":
                            name.trim() === "" || validName ? "false" : "true",
                          onChange: (event) =>
                            setName(event.currentTarget.value.toLowerCase()),
                        }),
                        jsx("small", {
                          children: validName || name.trim() === ""
                            ? "使用小写英文、数字和连字符，创建后作为 /命令名。"
                            : "格式无效，请使用 kebab-case，例如 weekly-report。",
                        }),
                      ]),
                      jsx("label", {
                        key: "description",
                        className: "ca-skill-field",
                      }, [
                        jsx("span", { children: "用途说明" }),
                        jsx("textarea", {
                          value: description,
                          maxLength: 2000,
                          placeholder: "说明这个技能解决什么问题，以及何时应使用。",
                          "aria-label": "用途说明",
                          onChange: (event) =>
                            setDescription(event.currentTarget.value),
                        }),
                      ]),
                      jsx("label", {
                        key: "when",
                        className: "ca-skill-field",
                      }, [
                        jsx("span", { children: "适用场景（可选）" }),
                        jsx("textarea", {
                          value: whenToUse,
                          maxLength: 4000,
                          placeholder: "补充路由条件，帮助模型判断何时调用。",
                          "aria-label": "适用场景",
                          onChange: (event) =>
                            setWhenToUse(event.currentTarget.value),
                        }),
                      ]),
                      jsx("label", {
                        key: "instructions",
                        className: "ca-skill-field",
                      }, [
                        jsx("span", { children: "技能指令" }),
                        jsx("textarea", {
                          value: instructions,
                          maxLength: 50000,
                          "data-size": "large",
                          placeholder:
                            "写清输入、执行步骤、输出结构与质量要求。技能只会在需要时加载。",
                          "aria-label": "技能指令",
                          onChange: (event) =>
                            setInstructions(event.currentTarget.value),
                        }),
                        jsx("small", {
                          children:
                            "指令应可执行、可验证，并明确缺失信息时如何处理。",
                        }),
                      ]),
                      jsx("div", {
                        key: "toggles",
                        className: "ca-skill-toggles",
                      }, [
                        jsx("label", {
                          key: "model",
                          className: "ca-skill-toggle",
                        }, [
                          jsx("input", {
                            type: "checkbox",
                            checked: modelInvocable,
                            onChange: (event) =>
                              setModelInvocable(event.currentTarget.checked),
                          }),
                          jsx("span", { children: "允许模型自动调用" }),
                        ]),
                        jsx("label", {
                          key: "user",
                          className: "ca-skill-toggle",
                        }, [
                          jsx("input", {
                            type: "checkbox",
                            checked: userInvocable,
                            onChange: (event) =>
                              setUserInvocable(event.currentTarget.checked),
                          }),
                          jsx("span", { children: "允许用户手动调用" }),
                        ]),
                      ]),
                    ]),
                phase === "error"
                  ? jsx("div", {
                      key: "error",
                      className: "ca-dialog-result",
                      "data-tone": "error",
                    }, [
                      jsx("strong", { key: "title", children: "创建未完成" }),
                      jsx("span", {
                        key: "copy",
                        children: result?.message ?? "无法创建该技能。",
                      }),
                    ])
                  : null,
                jsx("p", {
                  key: "note",
                  className: "ca-dialog-note",
                  children:
                    "同名技能不会被覆盖。技能文件保存在本地，发布或共享前请检查指令中是否包含敏感信息。",
                }),
                jsx("div", {
                  key: "footer",
                  className: "ca-dialog-footer ca-skill-dialog-actions",
                }, [
                  jsx("button", {
                    key: "cancel",
                    type: "button",
                    className: "ca-dialog-button",
                    disabled: phase === "creating",
                    onClick: close,
                    children: phase === "done" ? "完成" : "取消",
                  }),
                  phase === "done"
                    ? null
                    : jsx("button", {
                        key: "create",
                        type: "button",
                        className: "ca-dialog-button",
                        "data-variant": "primary",
                        disabled: !canCreate,
                        onClick: submit,
                        children:
                          phase === "creating" ? "正在创建…" : "创建技能",
                      }),
                ]),
              ],
            ),
          ),
        ],
      );
    }

    function CustomConnectorDialog({ onClose, onCreated }) {
      const [name, setName] = useState("");
      const [serverName, setServerName] = useState("");
      const [url, setUrl] = useState("");
      const [description, setDescription] = useState("");
      const [phase, setPhase] = useState("idle");
      const [message, setMessage] = useState("");
      const validName = /^[A-Za-z0-9_-]{1,32}$/.test(serverName.trim());
      let urlValid = false;
      try {
        urlValid = new URL(url.trim()).protocol === "https:";
      } catch {
        urlValid = false;
      }
      const canSubmit =
        name.trim() !== "" &&
        validName &&
        urlValid &&
        phase !== "saving";

      const submit = async () => {
        if (!canSubmit) return;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        if (typeof bridge?.addCustomConnector !== "function") {
          setPhase("error");
          setMessage("桌面连接器服务不可用。");
          return;
        }
        setPhase("saving");
        setMessage("");
        try {
          const result = await bridge.addCustomConnector({
            name: name.trim(),
            description: description.trim(),
            serverName: serverName.trim(),
            url: url.trim(),
          });
          if (!result?.ok) {
            setPhase("error");
            setMessage(result?.message ?? "添加未完成");
            return;
          }
          setPhase("done");
          setMessage(result.message ?? "已添加");
          onCreated?.(result);
        } catch (reason) {
          setPhase("error");
          setMessage(reason instanceof Error ? reason.message : String(reason));
        }
      };

      return jsx(
        "div",
        { className: "ca-overlay-root" },
        jsx(
          "div",
          {
            className: "ca-dialog-backdrop",
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) onClose();
            },
          },
          jsx(
            "section",
            {
              className: "ca-dialog ca-skill-dialog",
              role: "dialog",
              "aria-modal": "true",
              "aria-labelledby": "ca-custom-mcp-title",
            },
            [
              jsx("div", { key: "header", className: "ca-dialog-header" }, [
                jsx("div", { key: "title", className: "ca-dialog-title" }, [
                  jsx("h2", { key: "h", id: "ca-custom-mcp-title", children: "添加自定义 MCP" }),
                  jsx("p", {
                    key: "p",
                    children: "连接自建或企业内网的 Streamable HTTP MCP 服务。",
                  }),
                ]),
                jsx("button", {
                  key: "close",
                  type: "button",
                  className: "ca-icon-button",
                  "aria-label": "关闭",
                  onClick: onClose,
                }, jsx(Icon, { kind: "close", size: 15 })),
              ]),
              phase === "done"
                ? jsx("div", {
                    key: "done",
                    className: "ca-dialog-result",
                    "data-tone": "success",
                  }, [
                    jsx("strong", { key: "title", children: "已添加" }),
                    jsx("span", { key: "copy", children: message }),
                  ])
                : jsx("div", { key: "form", className: "ca-skill-form" }, [
                    jsx("label", { key: "name", className: "ca-skill-field" }, [
                      jsx("span", { children: "显示名称" }),
                      jsx("input", {
                        type: "text",
                        value: name,
                        maxLength: 80,
                        placeholder: "例如：内部知识库",
                        onChange: (event) => setName(event.currentTarget.value),
                      }),
                    ]),
                    jsx("label", { key: "server", className: "ca-skill-field" }, [
                      jsx("span", { children: "服务标识" }),
                      jsx("input", {
                        type: "text",
                        value: serverName,
                        maxLength: 32,
                        placeholder: "knowledge-base",
                        onChange: (event) =>
                          setServerName(event.currentTarget.value),
                      }),
                      jsx("small", {
                        children: validName
                          ? "会用作工具命名空间，添加后不可修改。"
                          : "只能使用字母、数字、下划线和连字符。",
                      }),
                    ]),
                    jsx("label", { key: "url", className: "ca-skill-field" }, [
                      jsx("span", { children: "HTTPS 地址" }),
                      jsx("input", {
                        type: "text",
                        value: url,
                        maxLength: 2000,
                        placeholder: "https://mcp.example.com/mcp",
                        onChange: (event) => setUrl(event.currentTarget.value),
                      }),
                      jsx("small", {
                        children: urlValid
                          ? "仅接受 HTTPS 地址。"
                          : "请输入以 https:// 开头的 MCP 端点。",
                      }),
                    ]),
                    jsx("label", { key: "desc", className: "ca-skill-field" }, [
                      jsx("span", { children: "用途说明（可选）" }),
                      jsx("textarea", {
                        value: description,
                        maxLength: 240,
                        placeholder: "说明这个服务提供哪些工具和数据。",
                        onChange: (event) =>
                          setDescription(event.currentTarget.value),
                      }),
                    ]),
                  ]),
              phase === "error"
                ? jsx("div", {
                    key: "error",
                    className: "ca-dialog-result",
                    "data-tone": "error",
                  }, [
                    jsx("strong", { key: "title", children: "添加未完成" }),
                    jsx("span", { key: "copy", children: message }),
                  ])
                : null,
              jsx("div", {
                key: "footer",
                className: "ca-dialog-footer ca-skill-dialog-actions",
              }, [
                jsx("button", {
                  key: "cancel",
                  type: "button",
                  className: "ca-dialog-button",
                  onClick: onClose,
                  children: phase === "done" ? "完成" : "取消",
                }),
                phase === "done"
                  ? null
                  : jsx("button", {
                      key: "save",
                      type: "button",
                      className: "ca-dialog-button",
                      "data-variant": "primary",
                      disabled: !canSubmit,
                      onClick: submit,
                      children: phase === "saving" ? "正在添加…" : "添加连接器",
                    }),
              ]),
            ],
          ),
        ),
      );
    }

    function ConnectorCredentialDialog({
      entry,
      onClose,
      onSaved,
      save,
    }) {
      const [value, setValue] = useState("");
      const [visible, setVisible] = useState(false);
      const [phase, setPhase] = useState("idle");
      const [message, setMessage] = useState("");
      const credential = entry?.credential ?? null;
      const canSubmit =
        credential !== null &&
        value.trim() !== "" &&
        phase !== "saving" &&
        phase !== "done";

      const submit = async () => {
        if (!canSubmit) return;
        setPhase("saving");
        setMessage("");
        try {
          const result = await save(entry, value.trim());
          if (!result?.ok) {
            setPhase("error");
            setMessage(result?.message ?? "令牌保存未完成");
            return;
          }
          setValue("");
          setPhase("done");
          setMessage(
            result.message ?? "凭据已保存，正在等待 Runtime 确认连接",
          );
          onSaved?.(result);
        } catch (reason) {
          setPhase("error");
          setMessage(reason instanceof Error ? reason.message : String(reason));
        }
      };

      return jsx(
        "div",
        { className: "ca-overlay-root" },
        jsx(
          "div",
          {
            className: "ca-dialog-backdrop",
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) onClose();
            },
          },
          jsx(
            "section",
            {
              className: "ca-dialog ca-skill-dialog",
              role: "dialog",
              "aria-modal": "true",
              "aria-labelledby": "ca-connector-credential-title",
            },
            [
              jsx("div", { key: "header", className: "ca-dialog-header" }, [
                jsx("div", { key: "title", className: "ca-dialog-title" }, [
                  jsx("h2", {
                    key: "h",
                    id: "ca-connector-credential-title",
                    children:
                      entry.id === "ima-mcp" ? "连接 ima" : "配置访问令牌",
                  }),
                  jsx("p", {
                    key: "p",
                    children:
                      entry.id === "ima-mcp"
                        ? "ima 使用访问令牌连接。请先在 ima 网页端登录并复制令牌；ima 目前没有标准 MCP OAuth 授权页。"
                        : `${entry.name} 需要服务方令牌才能建立连接。`,
                  }),
                ]),
                jsx("button", {
                  key: "close",
                  type: "button",
                  className: "ca-icon-button",
                  "aria-label": "关闭",
                  onClick: onClose,
                }, jsx(Icon, { kind: "close", size: 15 })),
              ]),
              phase === "done"
                ? jsx("div", {
                    key: "done",
                    className: "ca-dialog-result",
                    "data-tone": "success",
                  }, [
                    jsx("strong", { key: "title", children: "凭据已保存" }),
                    jsx("span", { key: "copy", children: message }),
                  ])
                : jsx("div", { key: "form", className: "ca-skill-form" }, [
                    jsx("label", {
                      key: "credential",
                      className: "ca-skill-field",
                    }, [
                      jsx("span", { children: credential?.label ?? "访问令牌" }),
                      jsx("div", {
                        key: "input-row",
                        style: {
                          display: "grid",
                          gridTemplateColumns: "minmax(0, 1fr) auto",
                          gap: "7px",
                        },
                      }, [
                        jsx("input", {
                          key: "input",
                          type: visible ? "text" : "password",
                          value,
                          maxLength: 16384,
                          autoFocus: true,
                          autoComplete: "off",
                          spellCheck: false,
                          "data-coreagent-connector-credential": "true",
                          placeholder:
                            credential?.placeholder ?? "粘贴服务方访问令牌",
                          onChange: (event) =>
                            setValue(event.currentTarget.value),
                          onKeyDown: (event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void submit();
                            }
                          },
                        }),
                        jsx("button", {
                          key: "toggle",
                          type: "button",
                          className: "ca-action-button",
                          onClick: () => setVisible((current) => !current),
                          children: visible ? "隐藏" : "显示",
                        }),
                      ]),
                      jsx("small", {
                        key: "help",
                        children:
                          credential?.help ??
                          "令牌只保存在本机 DSH 凭据库中，不会上传到 CoreAgent。",
                      }),
                    ]),
                    credential?.headerName
                      ? jsx("div", {
                          key: "header",
                          className: "ca-dialog-list",
                        }, [
                          jsx("div", {
                            key: "header-name",
                            className: "ca-dialog-row",
                          }, [
                            jsx("span", { children: "注入位置" }),
                            jsx("code", {
                              children: `${credential.headerName}: ${
                                credential.headerPrefix ?? ""
                              }••••••`,
                            }),
                          ]),
                          jsx("div", {
                            key: "reference",
                            className: "ca-dialog-row",
                          }, [
                            jsx("span", { children: "凭据引用" }),
                            jsx("code", { children: credential.ref }),
                          ]),
                        ])
                      : null,
                    credential?.documentationUrl
                      ? jsx("button", {
                          key: "docs",
                          type: "button",
                          className: "ca-action-button",
                          style: { justifySelf: "start" },
                          onClick: () =>
                            openExternalUrl(credential.documentationUrl),
                        }, [
                          jsx(Icon, {
                            key: "icon",
                            kind: "connectors",
                            size: 14,
                          }),
                          jsx("span", {
                            key: "label",
                            children: "打开服务方控制台",
                          }),
                        ])
                      : null,
                  ]),
              phase === "error"
                ? jsx("div", {
                    key: "error",
                    className: "ca-dialog-result",
                    "data-tone": "error",
                  }, [
                    jsx("strong", { key: "title", children: "保存未完成" }),
                    jsx("span", { key: "copy", children: message }),
                  ])
                : null,
              jsx("div", {
                key: "footer",
                className: "ca-dialog-footer ca-skill-dialog-actions",
              }, [
                jsx("button", {
                  key: "cancel",
                  type: "button",
                  className: "ca-dialog-button",
                  onClick: onClose,
                  children: phase === "done" ? "完成" : "稍后配置",
                }),
                phase === "done"
                  ? null
                  : jsx("button", {
                      key: "save",
                      type: "button",
                      className: "ca-dialog-button",
                      "data-variant": "primary",
                      disabled: !canSubmit,
                      onClick: submit,
                      children:
                        phase === "saving" ? "正在安全保存…" : "保存并连接",
                    }),
              ]),
            ],
          ),
        ),
      );
    }

    /**
     * Fallback for providers whose dynamic registration only accepts a custom
     * redirect scheme (the browser opens a URL this machine cannot handle).
     * The user pastes that redirect URL and the Host exchanges the code.
     */
    function ConnectorOAuthCallbackDialog({ entry, onClose, onComplete }) {
      const [value, setValue] = useState("");
      const [phase, setPhase] = useState("idle");
      const [message, setMessage] = useState("");
      const submit = async () => {
        const text = value.trim();
        if (text === "" || phase === "saving") return;
        setPhase("saving");
        setMessage("");
        try {
          const result = await onComplete(entry, text);
          if (!result?.ok) {
            setPhase("error");
            setMessage(result?.message ?? "回调校验未通过");
            return;
          }
          setPhase("done");
          setMessage(result.message ?? "授权完成，正在重连");
        } catch (reason) {
          setPhase("error");
          setMessage(reason instanceof Error ? reason.message : String(reason));
        }
      };
      return jsx("div", { className: "ca-overlay-root" },
        jsx("div", {
          className: "ca-dialog-backdrop",
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) onClose();
          },
        },
        jsx("section", {
          className: "ca-dialog ca-skill-dialog",
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": "ca-connector-oauth-title",
        }, [
          jsx("div", { key: "header", className: "ca-dialog-header" }, [
            jsx("div", { key: "title", className: "ca-dialog-title" }, [
              jsx("h2", {
                key: "h",
                id: "ca-connector-oauth-title",
                children: "完成授权",
              }),
              jsx("p", {
                key: "p",
                children: `${entry.name} 使用自定义回调地址。完成登录后，把浏览器地址栏里的整条地址粘贴到这里。`,
              }),
            ]),
            jsx("button", {
              key: "close",
              type: "button",
              className: "ca-icon-button",
              "aria-label": "关闭",
              onClick: onClose,
            }, jsx(Icon, { kind: "close", size: 15 })),
          ]),
          phase === "done"
            ? jsx("div", {
                key: "done",
                className: "ca-dialog-result",
                "data-tone": "success",
              }, [
                jsx("strong", { key: "title", children: "授权完成" }),
                jsx("span", { key: "copy", children: message }),
              ])
            : jsx("div", { key: "form", className: "ca-skill-form" }, [
                jsx("label", { key: "callback", className: "ca-skill-field" }, [
                  jsx("span", { children: "回调地址" }),
                  jsx("input", {
                    type: "text",
                    value,
                    autoFocus: true,
                    autoComplete: "off",
                    spellCheck: false,
                    maxLength: 8192,
                    "data-coreagent-connector-oauth": "true",
                    placeholder: "粘贴浏览器跳转后的完整 URL",
                    onChange: (event) => setValue(event.currentTarget.value),
                    onKeyDown: (event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void submit();
                      }
                    },
                  }),
                  jsx("small", {
                    children: "只在本机解析授权码，不会把地址或令牌上传到 CoreAgent。",
                  }),
                ]),
                message !== ""
                  ? jsx("div", {
                      key: "message",
                      className: "ca-dialog-result",
                      "data-tone": phase === "error" ? "error" : "neutral",
                      children: message,
                    })
                  : null,
                jsx("div", { key: "actions", className: "ca-dialog-actions" }, [
                  jsx("button", {
                    key: "cancel",
                    type: "button",
                    className: "ca-action-button",
                    onClick: onClose,
                    children: "取消",
                  }),
                  jsx("button", {
                    key: "submit",
                    type: "button",
                    className: "ca-action-button",
                    "data-variant": "primary",
                    disabled: value.trim() === "" || phase === "saving",
                    onClick: () => void submit(),
                    children: phase === "saving" ? "正在校验…" : "完成授权",
                  }),
                ]),
              ]),
        ])),
      );
    }

    async function resolveCoreAgentWorkspace(context) {
      const workspaces = context.get("workspaces");
      const sessions = context.get("sessions");
      if (!workspaces || !sessions) {
        throw new Error("会话服务尚未就绪，请稍后重试");
      }
      const deadline = Date.now() + 8_000;
      while (Date.now() < deadline) {
        const snapshot = workspaces.list.getSnapshot();
        const currentSession = Object.values(
          sessions.list.getSnapshot().byId ?? {},
        ).find(
          (session) =>
            (session.retainedBy?.mainView ?? 0) > 0,
        );
        const workspace =
          snapshot.items.find(
            (item) =>
              currentSession !== undefined &&
              item.sessionIds?.includes(currentSession.id),
          ) ??
          snapshot.items[0] ??
          null;
        if (workspace) return workspace;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      throw new Error("请先打开一个工作区");
    }

    function isTransientCoreAgentSessionError(reason) {
      return /Failed to fetch|session\/create|network|fetch failed|ECONN|timed? ?out/i.test(
        reason instanceof Error ? reason.message : String(reason),
      );
    }

    async function connectCoreAgentWorkspace(
      context,
      workspaceId,
      presetId,
    ) {
      let lastError = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          return await context.uiWorkspace.connectWorkspace(
            workspaceId,
            presetId ? { agentPreset: presetId } : {},
          );
        } catch (reason) {
          lastError = reason;
          if (
            attempt === 4 ||
            !isTransientCoreAgentSessionError(reason)
          ) {
            break;
          }
          await new Promise((resolve) =>
            setTimeout(resolve, 400 + attempt * 450),
          );
        }
      }
      throw lastError instanceof Error
        ? lastError
        : new Error(
            lastError === null
              ? "无法建立专家会话"
              : String(lastError),
          );
    }

    function DirectoryPage({
      kind,
      load,
      install,
      authorize,
      remove,
      saveCredential,
      completeOAuth,
      onUse,
      onAddCustom,
      emptyLabel,
    }) {
      const [entries, setEntries] = useState([]);
      const [categories, setCategories] = useState([]);
      const [query, setQuery] = useState("");
      const [status, setStatus] = useState("loading");
      const [error, setError] = useState("");
      const [scope, setScope] = useState("all");
      const [category, setCategory] = useState("all");
      const [tag, setTag] = useState("all");
      const [visibleLimit, setVisibleLimit] = useState(36);
      const [notice, setNotice] = useState("");
      const [busy, setBusy] = useState("");
      const [selected, setSelected] = useState(null);
      const [reloadKey, setReloadKey] = useState(0);
      const [customOpen, setCustomOpen] = useState(false);
      const [credentialEntry, setCredentialEntry] = useState(null);
      const [oauthCallbackEntry, setOauthCallbackEntry] = useState(null);
      const isExpert = kind === "expert";

      useEffect(() => {
        let cancelled = false;
        setStatus("loading");
        setError("");
        load()
          .then((catalog) => {
            if (cancelled) return;
            setEntries(Array.isArray(catalog?.entries) ? catalog.entries : []);
            setCategories(
              Array.isArray(catalog?.categories) ? catalog.categories : [],
            );
            setStatus("ready");
          })
          .catch((reason) => {
            if (cancelled) return;
            setError(reason instanceof Error ? reason.message : String(reason));
            setStatus("error");
          });
        return () => {
          cancelled = true;
        };
      }, [load, reloadKey]);

      const normalized = query.trim().toLocaleLowerCase("zh-CN");
      const availableTags = useMemo(() => {
        const counts = new Map();
        for (const entry of entries) {
          if (category !== "all" && entry.category !== category) continue;
          for (const value of entry.tags ?? []) {
            counts.set(value, (counts.get(value) ?? 0) + 1);
          }
        }
        return [...counts.entries()]
          .sort((left, right) => right[1] - left[1])
          .slice(0, 12)
          .map(([value]) => value);
      }, [entries, category]);
      const filtered = useMemo(() => {
        const matched = entries.filter((entry) => {
          if (scope === "installed" && !entry.installed) return false;
          if (scope === "available" && entry.installed) return false;
          if (category !== "all" && entry.category !== category) return false;
          if (tag !== "all" && !(entry.tags ?? []).includes(tag)) return false;
          if (normalized === "") return true;
          return [
            entry.name,
            entry.profession,
            entry.description,
            entry.category,
            entry.serverName,
            ...(entry.tags ?? []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase("zh-CN")
            .includes(normalized);
        });
        return [...matched].sort((left, right) =>
          String(left.name).localeCompare(String(right.name), "zh-CN"),
        );
      }, [entries, normalized, scope, category, tag]);

      useEffect(() => {
        setVisibleLimit(36);
        setTag("all");
      }, [scope, category, normalized, isExpert]);

      // Keep recently added connectors moving from "connecting" to their
      // actual state without restarting the Runtime or dropping the detail
      // view the user is currently reading.
      useEffect(() => {
        if (
          !entries.some(
            (entry) =>
              entry.installed &&
              entry.state !== "ready" &&
              entry.state !== "authorization-required" &&
              entry.state !== "failed",
          )
        ) {
          return undefined;
        }
        let inFlight = false;
        const timer = setInterval(async () => {
          if (inFlight) return;
          inFlight = true;
          try {
            const catalog = await load();
            const next = Array.isArray(catalog?.entries) ? catalog.entries : [];
            setEntries((current) =>
              current.map((entry) => {
                const row = next.find((item) => item.id === entry.id);
                if (!row) return entry;
                return {
                  ...entry,
                  installed: row.installed,
                  state: row.state,
                  authorizationPhase: row.authorizationPhase,
                  authorizationUrl: row.authorizationUrl,
                  authorizationSupported: row.authorizationSupported,
                  authorizationMode: row.authorizationMode,
                  providerActionUrl: row.providerActionUrl,
                  loginUrl: row.loginUrl ?? entry.loginUrl ?? null,
                  authorizationError: row.authorizationError,
                  lastError: row.lastError,
                  transport: row.transport ?? entry.transport,
                  credential: row.credential ?? entry.credential,
                  requiresAuthorization:
                    row.requiresAuthorization ?? entry.requiresAuthorization,
                };
              }),
            );
            setSelected((current) => {
              if (current === null) return current;
              const row = next.find((item) => item.id === current.id);
              if (!row) return current;
              return {
                ...current,
                installed: row.installed,
                state: row.state,
                authorizationPhase: row.authorizationPhase,
                authorizationUrl: row.authorizationUrl,
                authorizationSupported: row.authorizationSupported,
                authorizationMode: row.authorizationMode,
                providerActionUrl: row.providerActionUrl,
                loginUrl: row.loginUrl ?? current.loginUrl ?? null,
                authorizationError: row.authorizationError,
                lastError: row.lastError,
                transport: row.transport ?? current.transport,
                credential: row.credential ?? current.credential,
                requiresAuthorization:
                  row.requiresAuthorization ?? current.requiresAuthorization,
              };
            });
          } catch {
            // A transient status read failure keeps the last known state.
          } finally {
            inFlight = false;
          }
        }, isExpert ? 700 : 2_000);
        return () => clearInterval(timer);
      }, [entries, isExpert, load]);

      const installedCount = entries.filter((entry) => entry.installed).length;
      const authorizationInProgress =
        !isExpert &&
        selected !== null &&
        (selected.authMode === "oauth" || selected.authMode === "unknown") &&
        selected.installed &&
        selected.state !== "ready" &&
        selected.authorizationPhase !== "authorized";
      const runInstall = async (entry) => {
        const key = `${kind}:${entry.id}`;
        setBusy(key);
        setNotice(
          isExpert
            ? "正在启用专家并等待 Runtime 名册确认…"
            : entry.authMode === "oauth"
              ? "正在写入连接配置并等待官方授权入口…"
              : "正在写入连接配置并等待 Runtime 连接…",
        );
        try {
          const result = await install(entry);
          if (!result?.ok) {
            setNotice(result?.message ?? "安装未完成");
            return;
          }
          const catalog = await load();
          const confirmedEntries = Array.isArray(catalog?.entries)
            ? catalog.entries
            : [];
          const confirmed = confirmedEntries.find(
            (row) => row.id === entry.id,
          );
          if (confirmed === undefined) {
            throw new Error("安装已完成，但无法读取最新连接状态");
          }
          setEntries(confirmedEntries);
          if (selected?.id === entry.id) {
            setSelected(confirmed);
          }
          if (
            !isExpert &&
            entry.authMode === "token" &&
            confirmed.credential &&
            !confirmed.credential.configured
          ) {
            const documentationUrl =
              typeof confirmed.credential.documentationUrl === "string" &&
              confirmed.credential.documentationUrl.startsWith("https://")
                ? confirmed.credential.documentationUrl
                : null;
            if (documentationUrl !== null) {
              openExternalUrl(documentationUrl);
            }
            setCredentialEntry(confirmed);
            setNotice(
              documentationUrl !== null
                ? `${entry.name} 已添加，已打开官方网页端；登录后复制访问令牌粘贴到下方即可连接`
                : `${entry.name} 已添加；请配置服务方令牌后才会真正连接`,
            );
            return;
          }
          const installedButNotAuthorized =
            !isExpert &&
            entry.authMode === "oauth" &&
            confirmed.state !== "ready" &&
            confirmed.authorizationPhase !== "authorized";
          const authorizationUrl =
            typeof result.authorizationUrl === "string" &&
            result.authorizationUrl.startsWith("https://")
              ? result.authorizationUrl
              : typeof confirmed.authorizationUrl === "string" &&
                  confirmed.authorizationUrl.startsWith("https://")
                ? confirmed.authorizationUrl
                : null;
          setNotice(
            authorizationUrl !== null
              ? `${entry.name} 已添加，正在打开服务方官方授权页`
              : installedButNotAuthorized
                ? confirmed.state === "failed" ||
                  confirmed.authorizationPhase === "failed"
                  ? `${entry.name} 已添加，但授权未完成：${
                      confirmed.authorizationError ??
                      confirmed.lastError ??
                      "服务方未返回可用的授权页"
                    }`
              : `${entry.name} 已添加，授权未完成；完成服务方 OAuth 授权后才会真正连通`
                : (result.message ?? "已添加"),
          );
          if (
            !isExpert &&
            entry.authMode === "token" &&
            confirmed.state === "failed"
          ) {
            setNotice(
              confirmed.lastError ??
                `${entry.name} 需要服务方令牌或登录凭据，请先在服务方控制台完成授权`,
            );
          }
          if (
            !isExpert &&
            authorizationUrl !== null
          ) {
            openExternalUrl(authorizationUrl);
            setNotice(
              `${entry.name} 需要登录授权，已在浏览器打开 OAuth 授权页；完成后会自动刷新连接状态`,
            );
          }
          if (!isExpert && typeof result.serverName === "string") {
            watchConnectorAuthorization(
              entry.id,
              authorizationUrl !== null
                ? new Set([authorizationUrl])
                : undefined,
            );
          }
        } catch (reason) {
          setNotice(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setBusy("");
        }
      };

      const summonExpert = async (entry, prompt) => {
        const key = `${kind}:${entry.id}`;
        setBusy(key);
        setNotice("");
        try {
          await onUse(entry, prompt);
        } catch (reason) {
          setNotice(
            reason instanceof Error
              ? `无法召唤：${reason.message}`
              : `无法召唤：${String(reason)}`,
          );
        } finally {
          setBusy("");
        }
      };

      const runAuthorize = async (entry) => {
        if (typeof authorize !== "function") return;
        const key = `${kind}:${entry.id}`;
        setBusy(key);
        setNotice("正在向服务方申请标准 OAuth 授权…");
        try {
          const result = await authorize(entry);
          if (!result?.ok) {
            setNotice(result?.message ?? "重新授权未开始");
            return;
          }
          const authorizationUrl =
            typeof result.authorizationUrl === "string" &&
            result.authorizationUrl.startsWith("https://")
              ? result.authorizationUrl
              : null;
          if (authorizationUrl !== null) {
            openExternalUrl(authorizationUrl);
            setNotice(
              `${entry.name} 需要登录授权，已在浏览器打开官方页面；完成后会自动刷新连接状态`,
            );
          } else {
            setNotice(result.message ?? "正在重新发起官方授权");
          }
          watchConnectorAuthorization(
            entry.id,
            authorizationUrl === null ? undefined : new Set([authorizationUrl]),
          );
        } catch (reason) {
          setNotice(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setBusy("");
        }
      };

      const authorizationWatches = useRef(new Map());
      function watchConnectorAuthorization(id, initiallyWatched) {
        if (authorizationWatches.current.has(id)) return;
        const deadline = Date.now() + 10 * 60_000;
        const watched = new Set(initiallyWatched ?? []);
        const timer = setInterval(async () => {
          if (Date.now() > deadline) {
            clearInterval(timer);
            authorizationWatches.current.delete(id);
            setNotice(
              "授权等待已超时。请重新点击“开始授权”；如服务方仍没有返回授权页，请配置访问令牌或粘贴回调地址完成连接。",
            );
            return;
          }
          let catalog;
          try {
            catalog = await load();
          } catch {
            return;
          }
          const row = (catalog?.entries ?? []).find((item) => item.id === id);
          if (!row) return;
          setEntries((current) =>
            current.map((item) =>
              item.id === id
                ? {
                    ...item,
                    state: row.state,
                    installed: row.installed,
                    authorizationPhase: row.authorizationPhase,
                    authorizationUrl: row.authorizationUrl,
                    authorizationSupported: row.authorizationSupported,
                    authorizationMode: row.authorizationMode,
                    providerActionUrl: row.providerActionUrl,
                    loginUrl: row.loginUrl ?? item.loginUrl ?? null,
                    authorizationError: row.authorizationError,
                    lastError: row.lastError,
                    transport: row.transport ?? item.transport,
                    credential: row.credential ?? item.credential,
                    requiresAuthorization:
                      row.requiresAuthorization ?? item.requiresAuthorization,
                  }
                : item,
            ),
          );
          setSelected((current) =>
            current?.id === id
              ? {
                  ...current,
                  state: row.state,
                  installed: row.installed,
                  authorizationPhase: row.authorizationPhase,
                  authorizationUrl: row.authorizationUrl,
                  authorizationSupported: row.authorizationSupported,
                  authorizationMode: row.authorizationMode,
                  providerActionUrl: row.providerActionUrl,
                  loginUrl: row.loginUrl ?? current.loginUrl ?? null,
                  authorizationError: row.authorizationError,
                  lastError: row.lastError,
                  transport: row.transport ?? current.transport,
                  credential: row.credential ?? current.credential,
                  requiresAuthorization:
                    row.requiresAuthorization ?? current.requiresAuthorization,
                }
              : current,
          );
          if (
            typeof row.authorizationUrl === "string" &&
            row.authorizationUrl.startsWith("https://") &&
            !watched.has(row.authorizationUrl)
          ) {
            watched.add(row.authorizationUrl);
            openExternalUrl(row.authorizationUrl);
            setNotice(`${row.name} 需要登录授权，已在浏览器打开 OAuth 授权页`);
          }
          if (
            row.state === "ready" ||
            row.authorizationPhase === "failed" ||
            row.state === "failed"
          ) {
            clearInterval(timer);
            authorizationWatches.current.delete(id);
            if (row.state === "ready") {
              setNotice(`${row.name} 已连接`);
            } else if (
              row.authorizationError ||
              row.lastError
            ) {
              setNotice(
                `${row.name} 连接未完成：${
                  row.authorizationError ?? row.lastError ?? "服务方未完成授权"
                }。服务方没有返回标准 OAuth 授权页，请配置访问令牌或检查服务方授权配置`,
              );
            }
          } else if (
            row.state === "authorization-required" ||
            row.authorizationPhase === "waiting-browser"
          ) {
            setNotice(
              `${row.name} 等待登录授权；如浏览器未打开，可点击“打开授权页”`,
            );
          }
        }, 1_500);
        authorizationWatches.current.set(id, timer);
      }

      useEffect(
        () => () => {
          for (const timer of authorizationWatches.current.values()) {
            clearInterval(timer);
          }
          authorizationWatches.current.clear();
        },
        [],
      );
      const runRemove = async (entry) => {
        const key = `${kind}:${entry.id}`;
        setBusy(key);
        setNotice("");
        try {
          const result = await remove(entry);
          if (!result?.ok) {
            setNotice(result?.message ?? "移除未完成");
            return;
          }
          setEntries((current) =>
            current.map((row) =>
              row.id === entry.id
                ? {
                    ...row,
                    installed: false,
                    presetId: null,
                    state: isExpert ? row.state : "not-installed",
                  }
                : row,
            ),
          );
          setSelected(null);
          setNotice(result.message ?? "已移除");
        } catch (reason) {
          setNotice(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setBusy("");
        }
      };

      const persistCredential = async (entry, value) => {
        if (typeof saveCredential !== "function") {
          throw new Error("连接器凭据服务不可用");
        }
        const key = `${kind}:${entry.id}`;
        setBusy(key);
        try {
          const result = await saveCredential(entry, value);
          const catalog = await load();
          const next = Array.isArray(catalog?.entries) ? catalog.entries : [];
          setEntries(next);
          setSelected((current) =>
            current?.id === entry.id
              ? (next.find((row) => row.id === entry.id) ?? current)
              : current,
          );
          setNotice(result.message);
          if (result.ok) watchConnectorAuthorization(entry.id);
          return result;
        } finally {
          setBusy("");
        }
      };

      const persistOAuthCallback = async (entry, callbackUrl) => {
        if (typeof completeOAuth !== "function") {
          throw new Error("连接器授权服务不可用");
        }
        const key = `${kind}:${entry.id}`;
        setBusy(key);
        try {
          const result = await completeOAuth(entry, callbackUrl);
          const catalog = await load();
          const next = Array.isArray(catalog?.entries) ? catalog.entries : [];
          setEntries(next);
          setSelected((current) =>
            current?.id === entry.id
              ? (next.find((row) => row.id === entry.id) ?? current)
              : current,
          );
          if (result.ok) {
            setOauthCallbackEntry(null);
            watchConnectorAuthorization(entry.id);
          }
          return result;
        } finally {
          setBusy("");
        }
      };

      if (selected !== null) {
        const tone = isExpert
          ? collectionTone(selected.id)
          : ["blue", "green", "rose"][selected.id.length % 3];
        return jsx(
          "main",
          {
            className: "ca-page ca-extension-page",
            "data-coreagent-directory-detail": kind,
          },
          [
            jsx(CoreAgentStyles, { key: "styles" }),
            credentialEntry?.id === selected.id
              ? jsx(ConnectorCredentialDialog, {
                  key: "credential-dialog",
                  entry: credentialEntry,
                  save: persistCredential,
                  onClose: () => setCredentialEntry(null),
                  onSaved: (result) => {
                    setNotice(result.message);
                  },
                })
              : null,
            oauthCallbackEntry?.id === selected.id
              ? jsx(ConnectorOAuthCallbackDialog, {
                  key: "oauth-callback-dialog",
                  entry: oauthCallbackEntry,
                  onClose: () => setOauthCallbackEntry(null),
                  onComplete: persistOAuthCallback,
                })
              : null,
            jsx(
              "div",
              { key: "scroll", className: "ca-page-scroll" },
              jsx("div", { className: "ca-shell" }, [
                jsx("div", { key: "back", style: { marginBottom: "18px" } },
                  jsx("button", {
                    type: "button",
                    className: "ca-back-button",
                    onClick: () => setSelected(null),
                  }, [
                    jsx(Icon, { key: "icon", kind: "back", size: 14 }),
                    jsx("span", {
                      key: "label",
                      children: isExpert ? "返回专家" : "返回连接器",
                    }),
                  ]),
                ),
                jsx("section", { key: "detail", className: "ca-directory-detail" }, [
                  jsx("header", { key: "head", className: "ca-directory-detail-head" }, [
                    jsx(DirectoryIcon, {
                      key: "icon",
                      kind: isExpert ? "experts" : "connectors",
                      color: tone,
                      avatar: isExpert ? selected.avatar : selected.logo,
                      size: 64,
                      contain: !isExpert,
                    }),
                    jsx("div", { key: "title", className: "ca-directory-detail-title" }, [
                      jsx("span", { key: "eyebrow", className: "ca-kicker",
                        children: isExpert ? "COREAGENT EXPERT" : "MCP CONNECTOR" }),
                      jsx("h1", { key: "name", children: selected.name }),
                      jsx("p", {
                        key: "copy",
                        children: isExpert
                          ? selected.profession
                          : `${selected.transport === "stdio" ? "本地进程" : "Streamable HTTP"} · ${selected.serverName}`,
                      }),
                    ]),
                    jsx("div", { key: "actions", className: "ca-directory-actions" }, [
                      authorizationInProgress
                        ? jsx("button", {
                            key: "authorize",
                            type: "button",
                            className: "ca-action-button",
                            "data-variant": "primary",
                            disabled:
                              busy === `${kind}:${selected.id}` ||
                              selected.state === "connecting" ||
                              selected.authorizationPhase === "starting",
                            onClick: () =>
                              typeof selected.authorizationUrl === "string" &&
                              selected.authorizationUrl.startsWith("https://")
                                ? openExternalUrl(selected.authorizationUrl)
                                : runAuthorize(selected),
                          }, [
                            jsx(Icon, {
                              key: "icon",
                              kind:
                                selected.state === "connecting" ||
                                selected.authorizationPhase === "starting"
                                  ? "refresh"
                                  : "connectors",
                              size: 14,
                            }),
                            jsx("span", {
                              key: "label",
                              children:
                                typeof selected.authorizationUrl === "string" &&
                                selected.authorizationUrl.startsWith("https://")
                                  ? "打开授权页"
                                  : busy === `${kind}:${selected.id}`
                                    ? "正在发起…"
                                    : selected.state === "connecting" ||
                                        selected.authorizationPhase === "starting"
                                      ? "正在连接…"
                                    : selected.authorizationError
                                      ? "重试授权"
                                      : "开始授权",
                            }),
                          ])
                        : null,
                      !isExpert &&
                      selected.installed &&
                      selected.authMode === "token"
                        ? jsx("button", {
                            key: "credential",
                            type: "button",
                            className: "ca-action-button",
                            "data-variant":
                              selected.credential?.configured &&
                              selected.state === "ready"
                                ? undefined
                                : "primary",
                            onClick: () => setCredentialEntry(selected),
                          }, [
                            jsx(Icon, { key: "icon", kind: "shield", size: 14 }),
                            jsx("span", {
                              key: "label",
                              children: selected.credential?.configured
                                ? selected.id === "ima-mcp"
                                  ? "更新 ima 令牌"
                                  : "更新令牌"
                                : selected.id === "ima-mcp"
                                  ? "连接 ima"
                                  : "配置令牌",
                            }),
                          ])
                        : null,
                      !isExpert &&
                      selected.installed &&
                      selected.authMode === "oauth" &&
                      selected.state !== "ready"
                        ? jsx("button", {
                            key: "paste-callback",
                            type: "button",
                            className: "ca-action-button",
                            onClick: () => setOauthCallbackEntry(selected),
                          }, [
                            jsx(Icon, { key: "icon", kind: "key", size: 14 }),
                            jsx("span", {
                              key: "label",
                              children: "粘贴回调地址",
                            }),
                          ])
                        : null,
                      selected.installed
                        ? jsx("button", {
                            key: "remove",
                            type: "button",
                            className: "ca-action-button",
                            disabled: busy !== "",
                            onClick: () => runRemove(selected),
                          }, [
                            jsx(Icon, { key: "icon", kind: "trash", size: 14 }),
                            jsx("span", { key: "label", children: "移除" }),
                          ])
                        : jsx("button", {
                            key: "install",
                            type: "button",
                            className: "ca-action-button",
                            "data-variant": "primary",
                            disabled: busy !== "",
                            onClick: () => runInstall(selected),
                          }, [
                            jsx(Icon, { key: "icon", kind: "plus", size: 14 }),
                            jsx("span", {
                              key: "label",
                              children: busy === `${kind}:${selected.id}` ? "正在添加…" : isExpert ? "添加专家" : "添加连接器",
                            }),
                          ]),
                      selected.installed && isExpert
                        ? jsx("button", {
                            key: "summon",
                            type: "button",
                            className: "ca-action-button",
                            "data-variant": "primary",
                            disabled:
                              selected.state !== "ready" ||
                              busy === `${kind}:${selected.id}`,
                            onClick: () => summonExpert(selected),
                          }, [
                            jsx(Icon, { key: "icon", kind: "sparkles", size: 14 }),
                            jsx("span", {
                              key: "label",
                              children:
                                selected.state === "ready"
                                  ? busy === `${kind}:${selected.id}`
                                    ? "正在创建会话…"
                                    : "召唤专家"
                                  : "正在启用",
                            }),
                          ])
                        : null,
                    ]),
                  ]),
                  jsx("div", { key: "meta", className: "ca-directory-facts" }, [
                    jsx("div", { key: "state", className: "ca-directory-fact" }, [
                      jsx("span", { children: "状态" }),
                      jsx("strong", {
                        children: selected.installed
                          ? isExpert
                            ? selected.state === "failed"
                              ? "加载失败"
                              : selected.state === "ready"
                                ? "已生效"
                                : "待生效"
                            : selected.state === "ready"
                              ? "已连接"
                            : selected.state === "authorization-required"
                                ? selected.authMode === "token"
                                  ? selected.credential?.configured
                                    ? "正在连接"
                                    : "需配置令牌"
                                  : "等待授权"
                              : selected.state === "failed"
                                ? selected.authMode === "oauth"
                                  ? "授权未完成"
                                  : selected.authMode === "token"
                                    ? "需配置令牌"
                                    : "待确认接入"
                                : selected.authorizationPhase === "starting"
                                  ? "准备授权"
                                  : "正在连接"
                          : "未添加",
                      }),
                    ]),
                    jsx("div", { key: "source", className: "ca-directory-fact" }, [
                      jsx("span", { children: isExpert ? "分类" : "协议" }),
                      jsx("strong", {
                        children: isExpert
                          ? selected.category
                          : selected.transport === "streamable-http" ? "Streamable HTTP" : "stdio",
                      }),
                    ]),
                    jsx("div", { key: "safety", className: "ca-directory-fact" }, [
                      jsx("span", { children: isExpert ? "运行方式" : "授权" }),
                      jsx("strong", {
                        children: isExpert
                          ? "Agent 预设"
                          : selected.requiresAuthorization
                            ? selected.authMode === "oauth"
                              ? "标准 MCP OAuth"
                              : selected.authMode === "token"
                                ? "服务方令牌"
                                : "待服务方确认"
                            : "公开服务",
                      }),
                    ]),
                  ]),
                  jsx("section", { key: "about", className: "ca-directory-section" }, [
                    jsx("h2", { children: isExpert ? "专家说明" : "连接器说明" }),
                    jsx("p", { children: selected.description || "暂无说明。" }),
                    selected.tags?.length
                      ? jsx("div", { className: "ca-directory-tags" },
                          selected.tags.map((tag) =>
                            jsx("span", { key: tag, children: tag }),
                          ),
                        )
                      : null,
                    !isExpert &&
                    (selected.authorizationError || selected.lastError)
                      ? jsx("div", {
                          className: "ca-directory-feedback",
                          style: { marginTop: "14px" },
                          children:
                            selected.authorizationError ??
                            selected.lastError ??
                            "授权未完成",
                        })
                      : null,
                  ]),
                  (selected.examples ?? selected.quickPrompts ?? []).length > 0
                    ? jsx("section", { key: "examples", className: "ca-directory-section" }, [
                        jsx("h2", { children: "可以这样使用" }),
                        jsx("div", { className: "ca-directory-examples" },
                          (selected.examples ?? selected.quickPrompts).slice(0, 5).map((text, index) =>
                            jsx("button", {
                              key: `${text}:${index}`,
                              type: "button",
                              className: "ca-directory-example",
                              onClick: () => {
                                if (isExpert && selected.installed) {
                                  void summonExpert(selected, text);
                                } else {
                                  setSelected(null);
                                }
                              },
                            }, text),
                          ),
                        ),
                      ])
                    : null,
                  jsx("div", { key: "notice", className: "ca-directory-note" }, [
                    jsx(Icon, { key: "icon", kind: "shield", size: 15 }),
                    jsx("span", {
                      key: "copy",
                      children: isExpert
                        ? "仅添加后才会注册为 Agent 预设；专家指令保存在本地，可随时移除。"
                        : selected.authMode === "oauth"
                          ? "连接器使用服务方标准 MCP OAuth。点击授权会在系统浏览器打开服务方 OAuth 授权页；令牌只保存在本机。"
                          : selected.authMode === "token"
                            ? "该连接器要求服务方令牌，不支持用 OAuth 冒充登录。请在服务方控制台创建令牌后再接入。"
                            : "连接器由 DSH 官方 MCP 管理器建立连接；连接失败时页面会保留真实状态和诊断。",
                    }),
                  ]),
                ]),
              ]),
            ),
          ],
        );
      }

      return jsx(
        "main",
        {
          className: "ca-page ca-extension-page",
          "data-coreagent-directory": kind,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          customOpen
            ? jsx(CustomConnectorDialog, {
                key: "custom-dialog",
                onClose: () => setCustomOpen(false),
                onCreated: async () => {
                  setCustomOpen(false);
                  setReloadKey((value) => value + 1);
                },
              })
            : null,
          credentialEntry !== null
            ? jsx(ConnectorCredentialDialog, {
                key: "credential-dialog",
                entry: credentialEntry,
                save: persistCredential,
                onClose: () => setCredentialEntry(null),
                onSaved: (result) => {
                  setNotice(result.message);
                },
              })
            : null,
          jsx(
            "div",
            { key: "scroll", className: "ca-page-scroll" },
            jsx("div", { className: "ca-shell" }, [
              jsx(CollectionPageHeader, {
                key: "header",
                kicker: isExpert ? "COREAGENT EXPERTS" : "COREAGENT CONNECTORS",
                title: isExpert ? "专家" : "连接器",
                subtitle: isExpert
                  ? "按专业角色组建你的 AI 团队"
                  : "把企业工具和数据安全接入工作流",
                meta: [
                  jsx("span", { key: "count", className: "ca-header-meta" }, [
                    jsx("strong", {
                      key: "value",
                      children: entries.length,
                    }),
                    jsx("span", {
                      key: "label",
                      children: isExpert ? "位专家" : "个服务",
                    }),
                  ]),
                  installedCount > 0
                    ? jsx("span", {
                        key: "installed",
                        className: "ca-source-pill",
                        children: `已添加 ${installedCount}`,
                      })
                    : null,
                ],
                actions: jsx("div", {
                  key: "actions",
                  className: "ca-directory-header-actions",
                }, [
                  !isExpert && typeof onAddCustom === "function"
                    ? jsx("button", {
                        key: "custom",
                        type: "button",
                        className: "ca-action-button",
                        onClick: () => setCustomOpen(true),
                      }, [
                        jsx(Icon, { key: "icon", kind: "plus", size: 14 }),
                        jsx("span", { key: "label", children: "自定义 MCP" }),
                      ])
                    : null,
                  jsx("button", {
                    key: "refresh",
                    type: "button",
                    className: "ca-icon-button",
                    "aria-label": "刷新目录",
                    title: "刷新目录",
                    onClick: () => setReloadKey((value) => value + 1),
                  }, jsx(Icon, { kind: "refresh", size: 15 })),
                ]),
              }),
              jsx("div", {
                key: "toolbar",
                className: "ca-directory-toolbar",
              }, [
                jsx(SearchField, {
                  key: "search",
                  value: query,
                  onChange: setQuery,
                  placeholder: isExpert ? "搜索专家、专业或场景" : "搜索连接器或能力",
                  label: isExpert ? "搜索专家" : "搜索连接器",
                }),
                jsx("div", {
                  key: "scope",
                  className: "ca-segmented",
                  role: "group",
                  "aria-label": "筛选",
                }, [
                  ["all", "全部"],
                  ["installed", "已添加"],
                  ["available", "可添加"],
                ].map(([id, label]) =>
                  jsx("button", {
                    key: id,
                    type: "button",
                    "aria-pressed": scope === id ? "true" : "false",
                    onClick: () => setScope(id),
                    children: label,
                  }),
                )),
              ]),
              categories.length > 0
                ? jsx("div", {
                    key: "categories",
                    className: "ca-directory-filters",
                    role: "group",
                    "aria-label": isExpert ? "专家分类" : "连接器分类",
                  }, [
                    jsx("button", {
                      key: "all",
                      type: "button",
                      className: "ca-directory-filter",
                      "aria-pressed": category === "all" ? "true" : "false",
                      onClick: () => setCategory("all"),
                      children: "全部分类",
                    }),
                    ...categories.map((item) =>
                      jsx("button", {
                        key: item.id,
                        type: "button",
                        className: "ca-directory-filter",
                        "aria-pressed": category === item.name ? "true" : "false",
                        onClick: () => setCategory(item.name),
                        children: item.name,
                      }),
                    ),
                  ])
                : null,
              availableTags.length > 0
                ? jsx("div", {
                    key: "tags",
                    className: "ca-directory-filters",
                    role: "group",
                    "aria-label": isExpert ? "专家标签" : "连接器标签",
                  }, [
                    jsx("button", {
                      key: "all-tags",
                      type: "button",
                      className: "ca-directory-filter",
                      "aria-pressed": tag === "all" ? "true" : "false",
                      onClick: () => setTag("all"),
                      children: "全部标签",
                    }),
                    ...availableTags.map((value) =>
                      jsx("button", {
                        key: value,
                        type: "button",
                        className: "ca-directory-filter",
                        "aria-pressed": tag === value ? "true" : "false",
                        onClick: () => setTag(value),
                        children: value,
                      }),
                    ),
                  ])
                : null,
              notice
                ? jsx("div", {
                    key: "notice",
                    className: "ca-directory-feedback",
                    role: "status",
                    "data-busy": busy !== "" ? "true" : "false",
                  }, [
                    busy !== ""
                      ? jsx("span", {
                          key: "spinner",
                          className: "ca-directory-feedback-spinner",
                          "aria-hidden": "true",
                        })
                      : jsx(Icon, {
                          key: "icon",
                          kind: /授权|登录|浏览器/u.test(notice)
                            ? "connectors"
                            : "info",
                          size: 14,
                        }),
                    jsx("span", { key: "copy", children: notice }),
                  ])
                : null,
              status === "loading"
                ? jsx("div", { key: "loading", className: "ca-directory-skeleton-grid" },
                    Array.from({ length: 6 }, (_, index) =>
                      jsx("span", { key: index, className: "ca-directory-skeleton" }),
                    ),
                  )
                : status === "error"
                  ? jsx("div", { key: "error", className: "ca-directory-empty" }, [
                      jsx("strong", { children: "目录暂时不可用" }),
                      jsx("span", { children: error }),
                      jsx("button", {
                        type: "button",
                        className: "ca-action-button",
                        onClick: () => setReloadKey((value) => value + 1),
                        children: "重试",
                      }),
                    ])
                  : filtered.length === 0
                    ? jsx("div", { key: "empty", className: "ca-directory-empty" }, [
                        jsx("strong", {
                          children: normalized
                            ? `没有匹配的${isExpert ? "专家" : "连接器"}`
                            : emptyLabel,
                        }),
                        jsx("span", {
                          children: normalized
                            ? "换个关键词，或清除筛选后再试。"
                            : isExpert
                              ? "刷新目录，或从其他分类中查找。"
                              : "可以添加自定义 MCP 服务。",
                        }),
                      ])
                    : jsx("div", { key: "results" }, [
                        jsx("div", { key: "grid", className: "ca-directory-grid" },
                        filtered.slice(0, visibleLimit).map((entry) => {
                          const tone = isExpert
                            ? collectionTone(entry.id)
                            : ["blue", "green", "rose"][entry.id.length % 3];
                          const key = `${kind}:${entry.id}`;
                          return jsx("article", {
                            key: entry.id,
                            className: "ca-directory-card",
                            "data-tone": tone,
                            "data-installed": entry.installed ? "true" : "false",
                            "data-directory-entry": `${kind}:${entry.id}`,
                          }, [
                            jsx("button", {
                              key: "open",
                              type: "button",
                              className: "ca-directory-card-main",
                              onClick: () => setSelected(entry),
                            }, [
                              jsx(DirectoryIcon, {
                                key: "logo",
                                kind: isExpert ? "experts" : "connectors",
                                color: tone,
                                avatar: isExpert ? entry.avatar : entry.logo,
                                contain: !isExpert,
                              }),
                              jsx("span", { key: "copy", className: "ca-directory-card-copy" }, [
                                jsx("span", { key: "title", className: "ca-directory-card-title" }, [
                                  jsx("strong", { children: entry.name }),
                                  entry.installed
                                    ? jsx("span", {
                                        key: "installed",
                                        className: "ca-directory-installed",
                                        "data-state": entry.state ?? "installed",
                                        title: entry.lastError ?? undefined,
                                        children: [
                                          jsx(Icon, {
                                            key: "icon",
                                            kind: entry.state === "failed" ? "info" : "check",
                                            size: 10,
                                          }),
                                          jsx("span", {
                                            key: "label",
                                            children: isExpert
                                              ? entry.state === "ready"
                                                ? "已生效"
                                                : entry.state === "failed"
                                                  ? "需处理"
                                                  : "启用中"
                                              : entry.state === "ready"
                                                ? "已连接"
                                                : entry.state === "authorization-required"
                                                  ? entry.authMode === "token" &&
                                                    entry.credential &&
                                                    !entry.credential.configured
                                                    ? "需令牌"
                                                    : "待授权"
                                                : entry.state === "failed"
                                                  ? entry.authorizationPhase ===
                                                    "waiting-browser"
                                                    ? "待授权"
                                                  : entry.authorizationPhase ===
                                                      "failed"
                                                    ? "待重授权"
                                                    : "需处理"
                                                  : entry.authorizationPhase ===
                                                      "waiting-browser"
                                                    ? "待授权"
                                                    : "连接中",
                                          }),
                                        ],
                                      })
                                    : null,
                                ]),
                                jsx("span", {
                                  key: "sub",
                                  className: "ca-directory-card-sub",
                                  children: isExpert ? entry.profession : entry.serverName,
                                }),
                                jsx("p", {
                                  key: "desc",
                                  children: entry.description,
                                }),
                                entry.tags?.length
                                  ? jsx("span", {
                                      key: "tags",
                                      className: "ca-directory-card-tags",
                                      children: entry.tags
                                        .slice(0, 3)
                                        .map((value) =>
                                          jsx("span", {
                                            key: value,
                                            children: value,
                                          }),
                                        ),
                                    })
                                  : null,
                              ]),
                            ]),
                            jsx("footer", { key: "foot", className: "ca-directory-card-foot" }, [
                              jsx("span", {
                                key: "meta",
                                className: "ca-directory-card-meta",
                                children: isExpert
                                  ? entry.category
                                  : entry.requiresAuthorization
                                    ? entry.authMode === "oauth"
                                      ? "官方 OAuth"
                                      : entry.authMode === "token"
                                        ? "需服务方令牌"
                                        : "待确认接入"
                                    : "公开服务",
                              }),
                              jsx("div", { key: "actions", className: "ca-directory-card-actions" }, [
                                entry.installed && isExpert
                                  ? jsx("button", {
                                      key: "summon",
                                      type: "button",
                                      className: "ca-directory-mini",
                                      disabled:
                                        entry.state !== "ready" ||
                                        busy === key,
                                      onClick: () => void summonExpert(entry),
                                      children:
                                        entry.state === "ready"
                                          ? busy === key
                                            ? "创建中"
                                            : "召唤"
                                          : "启用中",
                                    })
                                  : null,
                                entry.installed &&
                                !isExpert &&
                                entry.authMode === "token" &&
                                entry.credential &&
                                !entry.credential.configured
                                  ? jsx("button", {
                                      key: "credential",
                                      type: "button",
                                      className: "ca-directory-mini",
                                      disabled: busy === key,
                                      onClick: () => setCredentialEntry(entry),
                                      children: "配置令牌",
                                    })
                                  : null,
                                entry.installed &&
                                !isExpert &&
                                entry.authMode === "oauth" &&
                                entry.state !== "ready"
                                  ? busy === key ||
                                    entry.state === "connecting" ||
                                    entry.authorizationPhase === "starting"
                                    ? jsx("span", {
                                        key: "authorize",
                                        className: "ca-directory-working",
                                        role: "status",
                                      }, [
                                        jsx(Icon, { key: "icon", kind: "refresh", size: 12 }),
                                        jsx("span", { key: "label", children: "连接中" }),
                                      ])
                                    : jsx("button", {
                                        key: "authorize",
                                        type: "button",
                                        className: "ca-directory-mini",
                                        onClick: () =>
                                          typeof entry.authorizationUrl === "string" &&
                                          entry.authorizationUrl.startsWith("https://")
                                            ? openExternalUrl(entry.authorizationUrl)
                                            : runAuthorize(entry),
                                        children:
                                          typeof entry.authorizationUrl === "string" &&
                                          entry.authorizationUrl.startsWith("https://")
                                            ? "授权"
                                            : "重试",
                                      })
                                  : null,
                                entry.installed
                                  ? jsx("button", {
                                      key: "remove",
                                      type: "button",
                                      className: "ca-directory-add",
                                      "data-state": "installed",
                                      "aria-label": `移除 ${entry.name}`,
                                      disabled: busy === key,
                                      onClick: () => runRemove(entry),
                                    }, jsx(Icon, { kind: "check", size: 14 }))
                                  : jsx("button", {
                                      key: "add",
                                      type: "button",
                                      className: "ca-directory-add",
                                      "aria-label": `添加 ${entry.name}`,
                                      disabled: busy === key,
                                      onClick: () => runInstall(entry),
                                    }, jsx(Icon, {
                                      kind: busy === key ? "refresh" : "plus",
                                      size: 14,
                                    })),
                              ]),
                            ]),
                          ]);
                        }),
                        ),
                        filtered.length > visibleLimit
                          ? jsx("div", { key: "more", className: "ca-directory-more" },
                              jsx("button", {
                                type: "button",
                                className: "ca-action-button",
                                onClick: () =>
                                  setVisibleLimit((value) => value + 36),
                                children: `加载更多（还有 ${filtered.length - visibleLimit} 个）`,
                              }),
                            )
                          : null,
                      ]),
            ]),
          ),
        ],
      );
    }

    function SkillsPage({ skills: face, useSessions }) {
      const sessionId = useSessions((state) => {
        const sessions = state.byId ?? {};
        const current = Object.values(sessions).find(
          (session) => (session.retainedBy?.mainView ?? 0) > 0,
        );
        return current?.id;
      });
      const [query, setQuery] = useState("");
      const [theme, setTheme] = useState("all");
      const [sort, setSort] = useState("recommended");
      const [skills, setSkills] = useState([]);
      const [status, setStatus] = useState("idle");
      const [error, setError] = useState("");
      const [selected, setSelected] = useState(null);
      const [used, setUsed] = useState("");
      const [reloadKey, setReloadKey] = useState(0);
      const [dialog, setDialog] = useState(null);
      const [featuredOnline, setFeaturedOnline] = useState([]);
      const [onlineStatus, setOnlineStatus] = useState("idle");
      const [marketSkills, setMarketSkills] = useState({});

      useEffect(() => {
        if (!sessionId) {
          setSkills([]);
          setStatus("no-session");
          return undefined;
        }
        let cancelled = false;
        setStatus("loading");
        setError("");
        face
          .list(sessionId)
          .then((value) => {
            if (cancelled) return;
            setSkills(Array.isArray(value.skills) ? value.skills : []);
            setStatus("ready");
          })
          .catch((reason) => {
            if (cancelled) return;
            setError(reason instanceof Error ? reason.message : String(reason));
            setStatus("error");
          });
        return () => {
          cancelled = true;
        };
      }, [face, sessionId, reloadKey]);

      useEffect(() => {
        let cancelled = false;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        if (typeof bridge?.searchSkillMarket !== "function") return undefined;
        setOnlineStatus("loading");
        bridge
          .searchSkillMarket({ query: "", source: "skillhub" })
          .then((value) => {
            if (cancelled) return;
            const rows = Array.isArray(value) ? value : [];
            setFeaturedOnline(rows.slice(0, 6));
            setMarketSkills(
              Object.fromEntries(
                rows
                  .filter((entry) => typeof entry?.name === "string")
                  .map((entry) => [
                    entry.name.toLocaleLowerCase("en"),
                    entry,
                  ]),
              ),
            );
            setOnlineStatus("ready");
          })
          .catch(() => {
            if (cancelled) return;
            setFeaturedOnline([]);
            setOnlineStatus("error");
          });
        return () => {
          cancelled = true;
        };
      }, []);

      const themeCounts = useMemo(() => {
        const counts = Object.fromEntries(
          SKILL_THEME_OPTIONS.map((option) => [option.id, 0]),
        );
        for (const skill of skills) {
          const id = inferSkillVisual(skill).theme;
          if (counts[id] !== undefined) counts[id] += 1;
        }
        return counts;
      }, [skills]);

      const normalizedQuery = query.trim().toLocaleLowerCase("zh-CN");
      const filtered = useMemo(() => {
        const rows = skills.filter((skill) => {
          const inTheme =
            theme === "all" || inferSkillVisual(skill).theme === theme;
          if (!inTheme) return false;
          if (normalizedQuery === "") return true;
          return `${skill.name} ${skill.description} ${skill.whenToUse ?? ""}`
            .toLocaleLowerCase("zh-CN")
            .includes(normalizedQuery);
        });
        if (sort === "name") {
          return [...rows].sort((left, right) =>
            left.name.localeCompare(right.name, "zh-CN"),
          );
        }
        return rows;
      }, [skills, theme, normalizedQuery, sort]);

      const useSkill = async (skill) => {
        try {
          await face.use(skill.name);
          setUsed(skill.name);
        } catch (reason) {
          setError(
            reason instanceof Error ? reason.message : String(reason),
          );
        }
      };

      const [createState, setCreateState] = useState("idle");
      const createConversation = async () => {
        if (createState === "creating") return;
        setCreateState("creating");
        try {
          await face.create();
        } catch (reason) {
          setCreateState("error");
          setError(
            reason instanceof Error
              ? reason.message
              : String(reason),
          );
          return;
        }
        setCreateState("idle");
      };

      const refresh = () => {
        setReloadKey((value) => value + 1);
        window.setTimeout(
          () => setReloadKey((value) => value + 1),
          800,
        );
      };

      const clearFilters = () => {
        setQuery("");
        setTheme("all");
        setSort("recommended");
      };

      if (selected !== null) {
        const scope = skillScope(selected);
        const visual = inferSkillVisual(selected);
        return jsx(
          "main",
          {
            className: "ca-page ca-extension-page",
            "data-coreagent-page": PANEL_ID_SKILLS,
            "data-coreagent-skill-detail": selected.name,
          },
          [
            jsx(CoreAgentStyles, { key: "styles" }),
            jsx(
              "div",
              { key: "scroll", className: "ca-page-scroll" },
              jsx("div", { className: "ca-shell" }, [
                jsx("div", { key: "back", style: { marginBottom: "18px" } },
                  jsx("button", {
                    type: "button",
                    className: "ca-back-button",
                    onClick: () => setSelected(null),
                  }, [
                    jsx(Icon, { key: "icon", kind: "back", size: 14 }),
                    jsx("span", { key: "label", children: "返回技能列表" }),
                  ]),
                ),
                jsx("section", { key: "detail", className: "ca-detail" }, [
                  jsx("header", { key: "head", className: "ca-detail-head" }, [
                    jsx("span", {
                      key: "icon",
                      className: "ca-detail-icon",
                      children: jsx(Icon, { kind: visual.icon, size: 23 }),
                    }),
                    jsx("div", { key: "title", className: "ca-detail-title-block" }, [
                      jsx("h1", {
                        key: "heading",
                        className: "ca-detail-title",
                        children: selected.name,
                      }),
                      jsx("span", {
                        key: "package",
                        className: "ca-detail-package",
                        children: selected.path ?? "DSH Skill Registry",
                      }),
                    ]),
                    jsx("div", { key: "actions", className: "ca-detail-actions" }, [
                      jsx("button", {
                        key: "use",
                        type: "button",
                        className: "ca-action-button",
                        "data-variant": "primary",
                        disabled: !selected.userInvocable,
                        onClick: () => void useSkill(selected),
                      }, [
                        jsx(Icon, { key: "icon", kind: "arrow", size: 14 }),
                        jsx("span", {
                          key: "label",
                          children: selected.userInvocable
                            ? "在新对话中使用"
                            : "仅供模型调用",
                        }),
                      ]),
                    ]),
                  ]),
                  used === selected.name
                    ? jsx("div", {
                        key: "used",
                        className: "ca-dialog-result",
                        "data-tone": "success",
                      }, [
                        jsx("strong", { key: "title", children: "已创建技能草稿" }),
                        jsx("span", {
                          key: "copy",
                          children: "技能命令已写入对话输入框，可继续补充任务内容。",
                        }),
                      ])
                    : null,
                  jsx("div", { key: "summary", className: "ca-detail-summary" }, [
                    jsx("div", { key: "command", className: "ca-detail-stat" }, [
                      jsx("span", { children: "调用命令" }),
                      jsx("strong", { children: `/${selected.name}` }),
                    ]),
                    jsx("div", { key: "mode", className: "ca-detail-stat" }, [
                      jsx("span", { children: "调用方式" }),
                      jsx("strong", {
                        children: skillInvocationLabel(selected).replace(
                          " / ",
                          "与",
                        ),
                      }),
                    ]),
                    jsx("div", { key: "session", className: "ca-detail-stat" }, [
                      jsx("span", { children: "技能范围" }),
                      jsx("strong", { children: scope.label }),
                    ]),
                  ]),
                  jsx("section", { key: "about", className: "ca-detail-section" }, [
                    jsx("h2", { children: "技能说明" }),
                    jsx("div", { className: "ca-skill-detail-copy" }, [
                      jsx("strong", { key: "label", children: "用途" }),
                      jsx("p", {
                        key: "copy",
                        children: selected.description || "暂无技能说明。",
                      }),
                      selected.whenToUse
                        ? jsx("strong", {
                            key: "when-label",
                            children: "适用场景",
                          })
                        : null,
                      selected.whenToUse
                        ? jsx("p", {
                            key: "when",
                            children: selected.whenToUse,
                          })
                        : null,
                    ]),
                  ]),
                ]),
              ]),
            ),
          ],
        );
      }

      return jsx(
        "main",
        {
          className: "ca-page ca-extension-page ca-skill-page",
          "data-coreagent-page": PANEL_ID_SKILLS,
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            { key: "scroll", className: "ca-page-scroll" },
            jsx("div", { className: "ca-shell" }, [
              jsx(CollectionPageHeader, {
                key: "header",
                kicker: "COREAGENT SKILLS",
                title: "技能",
                subtitle: "发现、创建并复用可组合的工作能力",
                meta: [
                  jsx(
                    "span",
                    { key: "source", className: "ca-source-pill" },
                    "SKILLHUB",
                  ),
                  status === "ready"
                    ? jsx("span", {
                        key: "count",
                        className: "ca-header-meta",
                      }, [
                        jsx("strong", {
                          key: "value",
                          children: skills.length,
                        }),
                        jsx("span", {
                          key: "label",
                          children: "个已安装技能",
                        }),
                      ])
                    : null,
                ],
                actions: jsx("div", {
                  key: "actions",
                  className: "ca-skill-header-actions",
                }, [
                  jsx(AddSkillMenu, {
                    key: "add",
                    onMarket: () => setDialog("market"),
                    onUpload: () => setDialog("import"),
                    onCreate: createConversation,
                  }),
                ]),
              }),
              createState === "error"
                ? jsx("div", {
                    key: "create-error",
                    className: "ca-inline-state",
                    "data-tone": "error",
                    children: `无法打开技能创建对话：${error}`,
                  })
                : null,
              jsx("div", {
                key: "toolbar",
                className: "ca-skill-search-ribbon",
              }, [
                jsx(SearchField, {
                  key: "search",
                  value: query,
                  onChange: setQuery,
                  placeholder: "搜索已安装技能",
                  label: "搜索技能",
                }),
                status === "ready"
                  ? jsx("span", {
                      key: "count",
                      className: "ca-skill-search-count",
                      children: [
                        jsx("strong", {
                          key: "value",
                          children: skills.length,
                        }),
                        jsx("span", {
                          key: "label",
                          children: "已安装",
                        }),
                      ],
                    })
                  : null,
              ]),
              status === "ready"
                ? jsx("div", {
                    key: "themes",
                    className: "ca-skill-theme-row",
                    role: "toolbar",
                    "aria-label": "技能主题",
                  }, SKILL_THEME_OPTIONS.map((item) =>
                    jsx(
                      "button",
                      {
                        key: item.id,
                        type: "button",
                        className: "ca-chip",
                        "aria-pressed": theme === item.id ? "true" : "false",
                        onClick: () => setTheme(item.id),
                      },
                      [
                        jsx("span", {
                          key: "label",
                          children: item.label,
                        }),
                        jsx("span", {
                          key: "count",
                          className: "ca-chip-count",
                          children:
                            item.id === "all"
                              ? skills.length
                              : themeCounts[item.id] ?? 0,
                        }),
                      ],
                    ),
                  ))
                : null,
              onlineStatus === "ready" && featuredOnline.length > 0
                ? jsx("section", {
                    key: "online-featured",
                    className: "ca-skill-featured ca-skill-online-featured",
                    "data-skill-online-featured": "true",
                  }, [
                    jsx("div", {
                      key: "head",
                      className: "ca-section-head",
                    }, [
                      jsx("div", {
                        key: "copy",
                        className: "ca-section-heading",
                      }, [
                        jsx("span", {
                          key: "eyebrow",
                          className: "ca-section-eyebrow",
                          children: "SKILLHUB PICKS",
                        }),
                        jsx("h2", {
                          key: "title",
                          children: "精选技能",
                        }),
                      ]),
                      jsx("button", {
                        key: "browse",
                        type: "button",
                        className: "ca-section-link",
                        onClick: () => setDialog("market"),
                        children: [
                          jsx("span", {
                            key: "label",
                            children: "查看技能市场",
                          }),
                          jsx(Icon, {
                            key: "arrow",
                            kind: "arrow",
                            size: 13,
                          }),
                        ],
                      }),
                    ]),
                    jsx(
                      "div",
                      {
                        key: "grid",
                        className: "ca-skill-featured-grid ca-skill-recommend-grid",
                      },
                      featuredOnline.map((entry) =>
                        jsx(
                          "button",
                          {
                            key: `${entry.source}:${entry.id}`,
                            type: "button",
                            className: "ca-skill-recommend-card",
                            "data-skill-online-entry": `${entry.source}:${entry.id}`,
                            "data-tone": skillMarketEntryVisual(entry).color,
                            onClick: () => setDialog("market"),
                          },
                          [
                            jsx("span", {
                              key: "icon",
                              className: "ca-skill-recommend-icon",
                              children: jsx(MarketSkillIcon, {
                                entry,
                                fallback: skillMarketEntryVisual(entry).icon,
                              }),
                            }),
                            jsx("span", {
                              key: "copy",
                              className: "ca-skill-recommend-copy",
                            }, [
                              jsx("strong", {
                                key: "title",
                                children: entry.name,
                              }),
                              jsx("span", {
                                key: "meta",
                                children: entry.installs
                                  ? `${formatMarketCount(entry.installs)} 次安装`
                                  : entry.downloads
                                    ? `${formatMarketCount(entry.downloads)} 次下载`
                                    : "SkillHub",
                              }),
                            ]),
                            jsx("span", {
                              key: "add",
                              className: "ca-skill-recommend-add",
                              "aria-hidden": "true",
                              children: jsx(Icon, { kind: "plus", size: 13 }),
                            }),
                          ],
                        ),
                      ),
                    ),
                  ])
                : null,
              status === "no-session"
                ? jsx("div", {
                    key: "no-session",
                    className: "ca-inline-state",
                    "data-skills-state": "no-session",
                  }, [
                    jsx("span", {
                      key: "copy",
                      children:
                        "创建对话后可读取技能；上传会保存到本地，创建会通过 skills-create 写入系统技能目录。",
                    }),
                    jsx("button", {
                      key: "upload",
                      type: "button",
                      className: "ca-load-more",
                      onClick: () => setDialog("import"),
                      children: "上传技能",
                    }),
                    jsx("button", {
                      key: "create",
                      type: "button",
                      className: "ca-load-more",
                      disabled: createState === "creating",
                      onClick: createConversation,
                      children:
                        createState === "creating"
                          ? "正在打开…"
                          : "通过对话创建",
                    }),
                    jsx("button", {
                      key: "conversation",
                      type: "button",
                      className: "ca-load-more",
                      onClick: face.openConversation,
                      children: "创建对话",
                    }),
                  ])
                : status === "loading"
                  ? jsx("div", {
                      key: "loading",
                      className: "ca-inline-state",
                      "data-skills-state": "loading",
                      children: "正在读取当前会话技能…",
                    })
                  : status === "error"
                    ? jsx("div", {
                        key: "error",
                        className: "ca-inline-state",
                        "data-skills-state": "error",
                        "data-tone": "error",
                      }, [
                        jsx("span", {
                          key: "copy",
                          children: `技能目录不可用：${error}`,
                        }),
                        jsx("button", {
                          key: "retry",
                          type: "button",
                          className: "ca-load-more",
                          onClick: refresh,
                          children: "重试",
                        }),
                      ])
                    : jsx("div", { key: "ready" }, [
                        jsx("section", {
                          key: "all",
                          className: "ca-skill-section",
                        }, [
                        jsx("div", {
                          key: "filters",
                          className: "ca-skill-filter-bar",
                        }, [
                            jsx("span", {
                              key: "count",
                              className: "ca-skill-total",
                              children:
                                normalizedQuery === "" && theme === "all"
                                  ? `${filtered.length} 个已安装技能`
                                  : `${filtered.length} 个匹配技能`,
                            }),
                          ]),
                          filtered.length > 0
                            ? jsx(
                                "div",
                                {
                                  key: "grid",
                                  className: "ca-skill-grid",
                                },
                                filtered.map((skill) =>
                                  jsx(SkillCard, {
                                    key: skill.name,
                                    skill,
                                    marketEntry:
                                      marketSkills[
                                        String(skill.name).toLocaleLowerCase("en")
                                      ],
                                    onOpen: (value) => {
                                      setUsed("");
                                      setSelected(value);
                                    },
                                  }),
                                ),
                              )
                            : jsx("div", {
                                key: "empty",
                                className: "ca-inline-state",
                                "data-skills-state": "empty",
                              }, [
                                jsx("span", {
                                  key: "copy",
                                  children:
                                    skills.length === 0
                                      ? "当前会话没有可用技能，可以从上传或创建开始。"
                                      : "没有匹配的技能，请调整关键词或来源。",
                                }),
                                skills.length > 0
                                  ? jsx("button", {
                                      key: "clear",
                                      type: "button",
                                      className: "ca-load-more",
                                      onClick: clearFilters,
                                      children: "清除筛选",
                                    })
                                  : null,
                              ]),
                        ]),
                      ]),
            ]),
          ),
          dialog === "import"
            ? jsx(SkillImportDialog, {
                key: "import-dialog",
                onClose: () => setDialog(null),
                onChanged: refresh,
              })
            : null,
          dialog === "create"
            ? jsx(SkillCreateDialog, {
                key: "create-dialog",
                onClose: () => setDialog(null),
                onChanged: refresh,
              })
            : null,
          dialog === "market"
            ? jsx(SkillMarketDialog, {
                key: "market-dialog",
                installedSkills: skills,
                onClose: () => setDialog(null),
                onInstalled: refresh,
              })
            : null,
        ],
      );
    }

    let openSettingsFromShell = () => {};
    let modelReminderPresented = false;

    function FreeModelsSection({ freeModels, openModels, openNative }) {
      const [status, setStatus] = useState(null);
      const [phase, setPhase] = useState("checking");
      const [confirming, setConfirming] = useState(false);
      const [notice, setNotice] = useState(null);
      const nativeOpened = useRef(false);

      const refresh = async () => {
        setPhase("checking");
        try {
          const next = await freeModels.inspect();
          setStatus(next);
          setPhase("ready");
        } catch (reason) {
          setPhase("error");
          setNotice({
            tone: "error",
            text:
              reason instanceof Error
                ? reason.message
                : String(reason),
          });
        }
      };

      useEffect(() => {
        let disposed = false;
        freeModels
          .inspect()
          .then((next) => {
            if (disposed) return;
            setStatus(next);
            setPhase("ready");
          })
          .catch((reason) => {
            if (disposed) return;
            setPhase("error");
            setNotice({
              tone: "error",
              text:
                reason instanceof Error
                  ? reason.message
                  : String(reason),
            });
          });
        return () => {
          disposed = true;
        };
      }, [freeModels]);

      const install = async () => {
        if (!confirming) {
          setConfirming(true);
          setNotice(null);
          return;
        }
        setPhase("installing");
        setNotice(null);
        try {
          const result = await freeModels.install();
          setStatus(result.status);
          if (result.reloadScheduled === true) {
            setPhase("restarting");
            setConfirming(false);
            setNotice({
              tone: "success",
              text: `免费模型插件 ${FREE_MODEL_VERSION} 已写入并复核，CoreAgent 正在重启 Runtime，完成后会自动打开 Our Free Model。`,
            });
            return;
          }
          setPhase("ready");
          setConfirming(false);
          setNotice({
            tone: "success",
            text:
              result.application === "restart-required"
                ? `免费模型插件 ${FREE_MODEL_VERSION} 已写入并复核，需要重启 Runtime 后生效。模型不会自动切换。`
                : `免费模型插件 ${FREE_MODEL_VERSION} 已安装并复核。请在模型设置中手动选择，模型不会自动切换。`,
          });
        } catch (reason) {
          setPhase("ready");
          setConfirming(false);
          setNotice({
            tone: "error",
            text:
              reason instanceof Error
                ? reason.message
                : String(reason),
          });
        }
      };

      const installed = status?.installed === true && status.enabled === true;
      const busy =
        phase === "checking" ||
        phase === "installing" ||
        phase === "restarting";

      useEffect(() => {
        if (!installed || nativeOpened.current) return undefined;
        nativeOpened.current = true;
        const timer = window.setTimeout(() => openNative(), 80);
        return () => window.clearTimeout(timer);
      }, [installed, openNative]);

      return jsx(
        "section",
        {
          className: "ca-free-models ca-extension-page",
          "data-coreagent-free-models": "true",
          "data-free-model-status": status?.tone ?? "checking",
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx("div", { key: "head", className: "ca-free-models-head" }, [
            jsx("div", { key: "title", className: "ca-free-models-title" }, [
              jsx("h2", { key: "heading", children: "免费模型" }),
              jsx("p", {
                key: "copy",
                children:
                  "接入社区免费模型来源。安装后仍需在“模型”页手动选择，不覆盖现有 API 或默认模型。",
              }),
            ]),
            jsx("span", {
              key: "state",
              className: "ca-status-pill",
              "data-installed": installed ? "true" : "false",
              children:
                phase === "checking"
                  ? "正在检查"
                  : status?.label ?? "状态未知",
            }),
          ]),
          jsx("div", { key: "card", className: "ca-free-model-card" }, [
            jsx("div", { key: "identity", className: "ca-free-model-identity" }, [
              jsx("span", { key: "icon", className: "ca-free-model-icon" },
                jsx(Icon, { kind: "sparkles", size: 22 }),
              ),
              jsx("span", { key: "name", className: "ca-free-model-name" }, [
                jsx("strong", { key: "title", children: "DSH Our Free Model" }),
                jsx("code", { key: "package", children: FREE_MODEL_SPEC }),
              ]),
              jsx("span", {
                key: "compatibility",
                className: "ca-source-pill",
                children: "兼容性待验证",
              }),
            ]),
            jsx("div", { key: "facts", className: "ca-free-model-grid" }, [
              jsx("span", { key: "version", className: "ca-free-model-fact" }, [
                jsx("span", { key: "label", children: "固定版本" }),
                jsx("strong", { key: "value", children: FREE_MODEL_VERSION }),
              ]),
              jsx("span", { key: "host", className: "ca-free-model-fact" }, [
                jsx("span", { key: "label", children: "当前 DSH" }),
                jsx("strong", { key: "value", children: "0.2.3-alpha.2" }),
              ]),
              jsx("span", { key: "network", className: "ca-free-model-fact" }, [
                jsx("span", { key: "label", children: "默认网络" }),
                jsx("strong", { key: "value", children: "仅本机回环" }),
              ]),
            ]),
            jsx("div", { key: "warning", className: "ca-free-model-warning" }, [
              jsx("strong", {
                key: "title",
                children: "安装前请确认数据边界",
              }),
              jsx("ul", { key: "list" }, [
                jsx("li", {
                  key: "compat",
                  children:
                    "上游声明面向 DSH 0.1.5–0.2.2；CoreAgent 当前使用 0.2.3-alpha.2，安装可能触发兼容错误或需要安全模式恢复。",
                }),
                jsx("li", {
                  key: "privacy",
                  children:
                    "免费上游可能记录提示词；不要把企业机密、个人凭据或未脱敏客户数据发送到免费渠道。",
                }),
                jsx("li", {
                  key: "credentials",
                  children:
                    "CoreAgent 不会自动读取系统凭据、开放局域网中继或替换默认模型。",
                }),
                jsx("li", {
                  key: "verify",
                  children:
                    "安装结果会通过官方 Profile 列表复核；仅“已安装”不代表模型请求一定成功。",
                }),
              ]),
            ]),
            confirming && !installed
              ? jsx("div", {
                  key: "confirm",
                  className: "ca-free-model-confirm",
                }, [
                  jsx("strong", {
                    key: "title",
                    children: "确认安装未验证插件",
                  }),
                  jsx("p", {
                    key: "copy",
                    children:
                      "该操作会把第三方代码写入当前 DSH Profile。若启动异常，请使用 CoreAgent 安全模式并移除插件。",
                  }),
                ])
              : null,
            notice
              ? jsx("p", {
                  key: "notice",
                  className: "ca-free-model-result",
                  "data-tone": notice.tone,
                  children: notice.text,
                })
              : null,
            jsx("div", { key: "actions", className: "ca-free-model-actions" }, [
              jsx("a", {
                key: "repository",
                className: "ca-free-model-link",
                href: FREE_MODEL_REPOSITORY,
                target: "_blank",
                rel: "noreferrer",
                children: "查看来源与说明",
              }),
              jsx("button", {
                key: "refresh",
                type: "button",
                className: "ca-free-model-button",
                disabled: busy,
                onClick: refresh,
                children: phase === "checking" ? "检查中…" : "重新检查",
              }),
              installed
                ? jsx("button", {
                    key: "models",
                    type: "button",
                    className: "ca-free-model-button",
                    "data-variant": "primary",
                    onClick: openModels,
                    children: "配置模型",
                  })
                : jsx("button", {
                    key: "install",
                    type: "button",
                    className: "ca-free-model-button",
                    "data-variant": confirming ? "danger" : "primary",
                    disabled: busy || phase === "error",
                    onClick: install,
                    children:
                      phase === "installing"
                        ? "正在安装并复核…"
                        : phase === "restarting"
                          ? "正在重启并打开…"
                        : confirming
                          ? "仍然安装"
                          : "安装并验证",
                  }),
            ]),
          ]),
        ],
      );
    }

    const FREE_SEARCH_ENGINE_SUMMARY = [
      {
        id: "auto",
        label: "自动",
        note: "按查询语言与时区优选单个引擎，失败自动回退。",
        badge: "推荐",
      },
      {
        id: "bing",
        label: "Bing",
        note: "免 Key，国内出口更稳定，配置了 zh-CN 市场。",
        badge: "免 Key",
      },
      {
        id: "ddg",
        label: "DuckDuckGo",
        note: "免 Key，适合英文与隐私敏感查询。",
        badge: "免 Key",
      },
      {
        id: "multi",
        label: "Multi Search",
        note: "按语言池并发多引擎并合并去重，耗时更高。",
        badge: "多源",
      },
    ];

    function LocalModelAutoConfig() {
      const [baseURL, setBaseURL] = useState("http://192.168.31.223:8000/v1");
      const [key, setKey] = useState("");
      const [route, setRoute] = useState("splash");
      const [model, setModel] = useState("");
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState("");
      const save = async () => {
        setBusy(true);
        setMessage("");
        try {
          const bridge = window.coreagent;
          if (typeof bridge?.configureLocalModel !== "function") {
            throw new Error("桌面桥未就绪，请重启应用");
          }
          const result = await bridge.configureLocalModel({
            baseURL,
            key,
            route,
            ...(model.trim() === "" ? {} : { model: model.trim() }),
          });
          setMessage(
            `已自动配置 ${result.provider}/${result.model}：上下文 ${result.contextWindow}，输出上限 ${result.maxTokens}` +
              (result.reasoning ? `，推理 ${result.reasoning}` : "") +
              "。正在重载运行时…",
          );
          await requestDesktopHarnessReload({});
          setMessage((current) => `${current}\n配置已生效。`);
        } catch (error) {
          setMessage(`配置失败：${error instanceof Error ? error.message : String(error)}`);
        } finally {
          setBusy(false);
        }
      };
      const inputStyle = {
        width: "100%",
        padding: "6px 9px",
        border: "1px solid var(--dsw-alias-border, #e5e7eb)",
        borderRadius: 6,
        background: "transparent",
        color: "var(--dsw-alias-label-primary, #111827)",
        fontSize: 13,
      };
      return jsx("div", { style: { display: "grid", gap: 10, maxWidth: 640 } }, [
        jsx("div", {
          key: "hint",
          style: { fontSize: 12, color: "var(--dsw-alias-label-secondary, #6b7280)" },
          children:
            "自动读取本地服务 /v1/models，按真实上下文/推理能力写入模型配置。更换云 API Key：在 设置 > 模型 的密钥框直接输入新 key 并保存即可覆盖；按 Backspace 清除旧 key（已保存的 key 不会回填显示）。",
        }),
        jsx("label", { key: "u", style: { display: "grid", gap: 4, fontSize: 12 } }, [
          jsx("span", { key: "l", children: "本地服务地址" }),
          jsx("input", {
            key: "i",
            style: inputStyle,
            value: baseURL,
            onChange: (event) => setBaseURL(event.target.value),
            placeholder: "http://192.168.31.223:8000/v1",
          }),
        ]),
        jsx("label", { key: "k", style: { display: "grid", gap: 4, fontSize: 12 } }, [
          jsx("span", { key: "l", children: "API Key（本地可为 1234）" }),
          jsx("input", {
            key: "i",
            style: inputStyle,
            value: key,
            type: "password",
            onChange: (event) => setKey(event.target.value),
          }),
        ]),
        jsx("div", { key: "row", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } }, [
          jsx("label", { key: "r", style: { display: "grid", gap: 4, fontSize: 12 } }, [
            jsx("span", { key: "l", children: "供应商名称" }),
            jsx("input", {
              key: "i",
              style: inputStyle,
              value: route,
              onChange: (event) => setRoute(event.target.value),
            }),
          ]),
          jsx("label", { key: "m", style: { display: "grid", gap: 4, fontSize: 12 } }, [
            jsx("span", { key: "l", children: "模型 ID（留空取第一个）" }),
            jsx("input", {
              key: "i",
              style: inputStyle,
              value: model,
              onChange: (event) => setModel(event.target.value),
            }),
          ]),
        ]),
        jsx("button", {
          key: "save",
          type: "button",
          disabled: busy,
          onClick: () => void save(),
          style: {
            justifySelf: "start",
            padding: "7px 14px",
            border: 0,
            borderRadius: 6,
            background: "var(--dsw-alias-button-primary, #2563eb)",
            color: "#fff",
            cursor: busy ? "default" : "pointer",
          },
          children: busy ? "正在探测…" : "自动探测并保存",
        }),
        message === ""
          ? null
          : jsx("pre", {
              key: "msg",
              style: {
                margin: 0,
                whiteSpace: "pre-wrap",
                fontSize: 12,
                color: "var(--dsw-alias-label-secondary, #6b7280)",
              },
              children: message,
            }),
      ]);
    }

    function FreeSearchSettings({ openPanel = () => {} }) {
      const [engine, setEngine] = useState("auto");
      return jsx("div", { className: "ca-page ca-settings-search" }, [
        jsx(CoreAgentStyles, { key: "styles" }),
        jsx("section", { key: "intro", className: "ca-settings-search-head" }, [
          jsx("div", { key: "copy" }, [
            jsx("h2", { key: "title", children: "搜索引擎" }),
            jsx("p", {
              key: "note",
              children:
                "内置免费搜索已随 CoreAgent 安装，模型可直接调用联网检索；引擎、API Key、回退顺序与语言池在完整设置页中调整。",
            }),
          ]),
          jsx("div", { key: "badges", className: "ca-settings-search-badges" }, [
            jsx("span", { key: "installed", className: "ca-status-pill", children: "已内置" }),
            jsx("span", { key: "free", className: "ca-status-pill", children: "无需 API Key" }),
          ]),
        ]),
        jsx("div", { key: "engines", className: "ca-settings-search-grid" }, [
          ...FREE_SEARCH_ENGINE_SUMMARY.map((item) =>
            jsx(
              "button",
              {
                key: item.id,
                type: "button",
                className: "ca-settings-engine",
                "data-active": engine === item.id ? "true" : "false",
                "aria-pressed": engine === item.id ? "true" : "false",
                onClick: () => setEngine(item.id),
              },
              [
                jsx("span", { key: "head", className: "ca-settings-engine-head" }, [
                  jsx("strong", { key: "label", children: item.label }),
                  jsx("span", { key: "badge", className: "ca-card-tag", children: item.badge }),
                ]),
                jsx("span", { key: "note", className: "ca-settings-engine-note", children: item.note }),
              ],
            ),
          ),
        ]),
        jsx("div", { key: "actions", className: "ca-settings-search-actions" }, [
          jsx("button", {
            key: "panel",
            type: "button",
            className: "ca-action-button",
            "data-variant": "primary",
            onClick: () => openPanel("dsh-free-search"),
          }, [
            jsx(Icon, { key: "icon", kind: "settings", size: 14 }),
            jsx("span", { key: "label", children: "打开完整搜索设置" }),
          ]),
          jsx("a", {
            key: "source",
            className: "ca-free-model-link",
            href: "https://github.com/DDDMUC/dsh-free-search",
            target: "_blank",
            rel: "noreferrer",
            children: "查看插件说明",
          }),
        ]),
        jsx("div", { key: "hint", className: "ca-settings-search-hint" }, [
          jsx(Icon, { key: "icon", kind: "shield", size: 15 }),
          jsx("span", {
            key: "copy",
            children:
              "所有 Key 只写入本机 DSH Profile；页面不会上传到 CoreAgent 服务，也未接入 DeepSeek 登录。",
          }),
        ]),
      ]);
    }

    function SettingsBridge({ openSettings, openPanel = () => {} }) {
      const launchStateRef = useRef({
        requested: false,
        intent: null,
        applied: false,
        settingsTimer: null,
      });
      useEffect(() => {
        openSettingsFromShell = openSettings;
        const bridge =
          typeof window === "undefined" ? undefined : window.coreagent;
        const openSettingsWhenReady = (sectionId) => {
          const state = launchStateRef.current;
          if (state.settingsTimer !== null) return;
          let attempts = 0;
          const attempt = () => {
            if (state.applied) return;
            attempts += 1;
            openSettings(sectionId);
            state.settingsTimer = window.setTimeout(() => {
              state.settingsTimer = null;
              if (
                document.querySelector(".ofm_root") !== null ||
                attempts >= 20
              ) {
                state.applied = true;
                return;
              }
              attempt();
            }, 500);
          };
          attempt();
        };
        const applyIntent = (intent) => {
          const state = launchStateRef.current;
          if (state.applied || intent === null) return;
          if (typeof intent.panelId === "string" && intent.panelId !== "") {
            state.applied = true;
            openPanel(intent.panelId);
            return;
          }
          if (
            typeof intent.settingsSection === "string" &&
            intent.settingsSection !== ""
          ) {
            openSettingsWhenReady(intent.settingsSection);
          }
        };
        applyIntent(launchStateRef.current.intent);
        if (
          !launchStateRef.current.requested &&
          !launchStateRef.current.applied &&
          typeof bridge?.consumeHarnessLaunchIntent === "function"
        ) {
          launchStateRef.current.requested = true;
          Promise.resolve(bridge.consumeHarnessLaunchIntent())
            .then((intent) => {
              launchStateRef.current.intent = intent;
              applyIntent(intent);
            })
            .catch(() => {
              launchStateRef.current.requested = false;
            });
        }
        return () => {
          if (openSettingsFromShell === openSettings) {
            openSettingsFromShell = () => {};
          }
        };
      }, [openPanel, openSettings]);
      return null;
    }

    function ModelReminder({ check, subscribe, openSettings }) {
      const [visible, setVisible] = useState(false);
      const [checking, setChecking] = useState(true);

      useEffect(() => {
        let disposed = false;
        let timer = null;
        let running = false;
        let queued = false;
        let emptyChecks = 0;

        const evaluate = async () => {
          if (disposed || running) {
            queued = true;
            return;
          }
          running = true;
          setChecking(true);
          try {
            const result = await check();
            if (disposed) return;
            setChecking(false);
            if (result?.state === "available") {
              emptyChecks = 0;
              modelReminderPresented = false;
              setVisible(false);
            } else if (result?.state === "empty") {
              emptyChecks += 1;
              if (emptyChecks >= 2 && !modelReminderPresented) {
                modelReminderPresented = true;
                setVisible(true);
              } else if (emptyChecks < 2) {
                schedule(900);
              }
            } else {
              emptyChecks = 0;
            }
          } catch {
            if (!disposed) setChecking(false);
          } finally {
            running = false;
            if (queued && !disposed) {
              queued = false;
              schedule(250);
            }
          }
        };

        const schedule = (delay = 350) => {
          if (disposed) return;
          if (timer !== null) window.clearTimeout(timer);
          timer = window.setTimeout(evaluate, delay);
        };

        schedule();
        const unsubscribe = subscribe(() => schedule());
        return () => {
          disposed = true;
          if (timer !== null) window.clearTimeout(timer);
          unsubscribe();
        };
      }, [check, subscribe]);

      if (!visible) return null;
      return jsx(
        "div",
        {
          className: "ca-overlay-root ca-extension-page",
          "data-coreagent-model-reminder": "true",
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "div",
            {
              key: "backdrop",
              className: "ca-dialog-backdrop",
              onMouseDown: (event) => {
                if (event.target === event.currentTarget) setVisible(false);
              },
            },
            jsx(
              "section",
              {
                className: "ca-dialog",
                role: "dialog",
                "aria-modal": "true",
                "aria-labelledby": "ca-model-reminder-title",
              },
              [
                jsx("div", { key: "header", className: "ca-dialog-header" }, [
                  jsx("div", { key: "title", className: "ca-dialog-title" }, [
                    jsx("h2", {
                      key: "heading",
                      id: "ca-model-reminder-title",
                      children: checking ? "正在检查模型配置" : "尚未配置可用模型",
                    }),
                    jsx("p", {
                      key: "copy",
                      children:
                        "模型名称、接口地址和 API Key 统一在“设置 > 模型”中配置。",
                    }),
                  ]),
                  jsx(
                    "button",
                    {
                      key: "close",
                      type: "button",
                      className: "ca-icon-button",
                      "aria-label": "关闭",
                      onClick: () => setVisible(false),
                    },
                    jsx(Icon, { kind: "close", size: 15 }),
                  ),
                ]),
                jsx("p", {
                  key: "note",
                  className: "ca-dialog-note",
                  children:
                    "该提示仅在模型目录明确为空时出现；检测失败或仍有可用模型时不会打扰。",
                }),
                jsx("div", { key: "footer", className: "ca-dialog-footer" }, [
                  jsx("button", {
                    key: "later",
                    type: "button",
                    className: "ca-dialog-button",
                    onClick: () => setVisible(false),
                    children: "稍后配置",
                  }),
                  jsx("button", {
                    key: "settings",
                    type: "button",
                    className: "ca-dialog-button",
                    "data-variant": "primary",
                    onClick: () => {
                      setVisible(false);
                      openSettings("models");
                    },
                    children: "前往设置",
                  }),
                ]),
              ],
            ),
          ),
        ],
      );
    }

    function QuickTaskDock({
      session,
      input,
      inputActions,
      openCapabilities,
    }) {
      const ready =
        input.draft.trim() === "" &&
        input.attachmentIds.length === 0 &&
        input.phase === "plain" &&
        !session.running;

      if (!ready) return null;

      const fillDraft = (prompt) => {
        inputActions.setDraft(prompt);
        requestAnimationFrame(() => {
          document.querySelector(COMPOSER_SELECTOR)?.focus();
        });
      };

      return jsx(
        "div",
        {
          className: "ca-dock",
          "data-coreagent-quick-tasks": "true",
        },
        [
          jsx(CoreAgentStyles, { key: "styles" }),
          jsx(
            "span",
            { key: "label", className: "ca-dock-label" },
            [
              jsx("span", { key: "dot", className: "ca-dock-dot" }),
              "快捷任务",
            ],
          ),
          jsx(
            "div",
            { key: "items", className: "ca-dock-items" },
            QUICK_TASKS.map((task) =>
              jsx(
                "button",
                {
                  key: task.id,
                  type: "button",
                  className: "ca-dock-button",
                  "data-quick-task": task.id,
                  onClick: () => fillDraft(task.prompt),
                },
                [
                  jsx(Icon, { key: "icon", kind: task.kind, size: 13 }),
                  jsx("span", { key: "label", children: task.title }),
                ],
              ),
            ),
          ),
          jsx(
            "button",
            {
              key: "open",
              type: "button",
              className: "ca-dock-button",
              "data-role": "open",
              onClick: openCapabilities,
            },
            [
              jsx(Icon, { key: "icon", kind: "sparkles", size: 13 }),
              jsx("span", { key: "label", children: "能力中心" }),
            ],
          ),
        ],
      );
    }

    function ProviderModelPane({ directory, select, locked, reportFailure }) {
      const state = useModelDirectory(directory);
      const groups = Array.isArray(state?.groups) ? state.groups : [];
      const current = state?.current ?? null;
      useEffect(() => {
        directory?.load?.();
      }, [directory]);
      const [providerId, setProviderId] = useState(
        current?.provider ?? groups[0]?.id ?? "",
      );
      const [query, setQuery] = useState("");
      const [pending, setPending] = useState("");
      const active =
        groups.find((group) => group.id === providerId) ?? groups[0] ?? null;
      useEffect(() => {
        if (active === null && groups.length > 0) {
          setProviderId(groups[0].id);
        }
      }, [active, groups]);
      const normalized = query.trim().toLocaleLowerCase("zh-CN");
      const models = useMemo(() => {
        const rows = Array.isArray(active?.models) ? active.models : [];
        return normalized === ""
          ? rows
          : rows.filter((model) =>
              `${model.name} ${model.id}`
                .toLocaleLowerCase("zh-CN")
                .includes(normalized),
            );
      }, [active, normalized]);
      const choose = async (model) => {
        if (locked || active === null) return;
        const key = `${active.id}:${model.id}`;
        setPending(key);
        try {
          const answer = await select({
            provider: active.id,
            model: model.id,
            ...(model.reasoning?.defaultEffort
              ? { reasoningEffort: model.reasoning.defaultEffort }
              : {}),
          });
          // Remember the pick as the default so new sessions/subagents do not
          // keep falling back to a stale saved model with exhausted quota.
          if (answer === undefined || answer.ok !== false) {
            const saved = coreagentDefaultModel?.saveSelection?.({
              provider: active.id,
              model: model.id,
              ...(model.reasoning?.defaultEffort
                ? { reasoningEffort: model.reasoning.defaultEffort }
                : {}),
            });
            void saved?.catch?.((error) => {
              console.error("[coreagent] default model save failed:", error);
            });
          }
          if (answer !== undefined && answer.ok === false) {
            reportFailure(answer.error?.message ?? "模型切换失败");
          }
        } catch (reason) {
          reportFailure(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setPending("");
        }
      };
      return jsx("div", {
        className: "ca-provider-models",
        "data-coreagent-provider-models": state?.status ?? "loading",
      }, [
        jsx("div", { key: "providers", className: "ca-provider-models-nav" }, [
          jsx("span", { key: "label", className: "ca-provider-models-label", children: "模型供应商" }),
          ...(groups.length > 0
            ? groups.map((group) =>
                jsx("button", {
                  key: group.id,
                  type: "button",
                  className: "ca-provider-models-provider",
                  "data-active": group.id === active?.id ? "true" : "false",
                  "aria-pressed": group.id === active?.id ? "true" : "false",
                  onClick: () => setProviderId(group.id),
                }, [
                  jsx("span", { key: "name", children: group.name }),
                  jsx("span", { key: "count", children: `${group.models.length}` }),
                ]),
              )
            : jsx("span", { key: "empty", className: "ca-provider-models-empty", children: "暂无供应商" })),
        ]),
        jsx("div", { key: "models", className: "ca-provider-models-main" }, [
          jsx("label", { key: "search", className: "ca-provider-models-search" }, [
            jsx(Icon, { key: "icon", kind: "search", size: 13 }),
            jsx("input", {
              type: "search",
              value: query,
              placeholder: "搜索模型",
              onChange: (event) => setQuery(event.currentTarget.value),
              autoFocus: true,
            }),
          ]),
          jsx("div", { key: "list", className: "ca-provider-models-list" },
            models.length > 0
              ? models.map((model) =>
                  jsx("button", {
                    key: model.id,
                    type: "button",
                    className: "ca-provider-models-model",
                    "data-selected":
                      current?.provider === active?.id && current?.model === model.id
                        ? "true"
                        : "false",
                    disabled: locked || pending !== "",
                    onClick: () => choose(model),
                  }, [
                    jsx("span", { key: "copy", className: "ca-provider-models-copy" }, [
                      jsx("strong", { key: "name", children: model.name }),
                      model.description
                        ? jsx("small", { key: "detail", children: model.description })
                        : null,
                    ]),
                    pending === `${active.id}:${model.id}`
                      ? jsx(Icon, { key: "busy", kind: "refresh", size: 13 })
                      : current?.provider === active?.id && current?.model === model.id
                        ? jsx(Icon, { key: "check", kind: "check", size: 13 })
                        : null,
                  ]),
                )
              : jsx("div", { key: "empty", className: "ca-provider-models-empty", children: "当前供应商没有匹配模型" })),
        ]),
      ]);
    }

    function useModelDirectory(directory) {
      const [, force] = useState(0);
      useEffect(() => {
        if (!directory) return undefined;
        const unsubscribe = directory.subscribe(() => force((value) => value + 1));
        return unsubscribe;
      }, [directory]);
      return directory?.getSnapshot ? directory.getSnapshot() : null;
    }

    // The composer model trigger label reflects the active selection (upstream
    // menu or CoreAgent pane). Persist whichever model the user lands on as
    // the default so new sessions/subagents stop inheriting a stale saved
    // default whose quota may be exhausted.
    function installDefaultModelFollow(ctx) {
      const service = ctx.get("agentDefaultModel");
      if (!service?.saveSelection) return;
      let catalog = null;
      let catalogAt = 0;
      let lastLabel = null;
      let savedKey = null;
      const loadCatalog = async () => {
        if (catalog && Date.now() - catalogAt < 60_000) return catalog;
        const answer = await ctx.remote.session.modelCatalog();
        if (answer?.ok) {
          catalog = answer.value.groups ?? [];
          catalogAt = Date.now();
        }
        return catalog ?? [];
      };
      const tick = async () => {
        const triggers = document.querySelectorAll(
          '[data-composer-card] button[aria-haspopup="menu"]',
        );
        const trigger = triggers[triggers.length - 1];
        if (!trigger) return;
        const label = (trigger.textContent ?? "").trim();
        if (!label || label === lastLabel || label === "请选择模型") return;
        lastLabel = label;
        const groups = await loadCatalog();
        for (const group of groups) {
          for (const model of group.models ?? []) {
            if (label === model.name || label.startsWith(model.name)) {
              const key = `${group.id}/${model.id}`;
              if (key === savedKey) return;
              savedKey = key;
              void service
                .saveSelection({ provider: group.id, model: model.id })
                .catch((error) => {
                  console.error("[coreagent] default model save failed:", error);
                });
              return;
            }
          }
        }
      };
      const timer = setInterval(() => {
        void tick();
      }, 1_500);
      ctx.effect(() => () => clearInterval(timer), "coreagent default model follow");
    }

    function installSessionRemoval() {
      if (typeof document === "undefined") return;
      const STYLE_ID = "coreagent-blank-session-removal";
      if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement("style");
        style.id = STYLE_ID;
        style.textContent = `
          [data-row-key^="session:"] { position: relative; }
          .ca-session-menu {
            position: fixed;
            z-index: 1200;
            min-width: 190px;
            padding: 4px;
            border: 1px solid var(--dsw-alias-border, #e5e7eb);
            border-radius: 8px;
            background: var(--dsw-alias-bg-elevated, #ffffff);
            box-shadow: 0 8px 24px rgba(0, 0, 0, .12);
            -webkit-app-region: no-drag;
          }
          .ca-session-menu button {
            display: block;
            width: 100%;
            padding: 6px 10px;
            border: 0;
            border-radius: 6px;
            background: transparent;
            text-align: left;
            font-size: 13px;
            color: var(--dsw-alias-label-primary, #111827);
            cursor: pointer;
            -webkit-app-region: no-drag;
          }
          .ca-session-menu button:hover {
            background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, .06));
          }
          .ca-session-remove {
            position: absolute;
            right: 6px;
            top: 50%;
            transform: translateY(-50%);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 22px;
            height: 22px;
            padding: 0;
            border: 0;
            border-radius: 6px;
            background: transparent;
            color: var(--dsw-alias-label-secondary, #6b7280);
            cursor: pointer;
            opacity: 0;
            -webkit-app-region: no-drag;
          }
          [data-row-key^="session:"]:hover .ca-session-remove,
          .ca-session-remove:focus-visible { opacity: 1; }
          .ca-session-remove:hover {
            background: var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.06));
            color: var(--dsw-alias-label-primary, #111827);
          }
        `;
        document.head.appendChild(style);
      }
      // Upstream offers no session delete (only archive) and hides every row
      // action for blank sessions. Mirror the workspace-delete semantics
      // ("remove from list, keep records") with a right-click menu on every
      // session row plus a hover button on action-less blank rows.
      const menu = document.createElement("div");
      menu.className = "ca-session-menu";
      menu.setAttribute("role", "menu");
      menu.hidden = true;
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "menuitem");
      item.textContent = "删除会话（移出列表）";
      menu.appendChild(item);
      document.body.appendChild(menu);
      let menuTarget = null;
      const closeMenu = () => {
        menu.hidden = true;
        menuTarget = null;
      };
      document.addEventListener("click", closeMenu, true);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeMenu();
      }, true);
      window.addEventListener("blur", closeMenu);
      item.addEventListener("click", (event) => {
        event.stopPropagation();
        const id = menuTarget;
        closeMenu();
        const workspaces = coreagentWorkspaces;
        if (!id || !workspaces?.archiveSession) return;
        void workspaces.archiveSession(id).catch((error) => {
          console.error("[coreagent] session removal failed:", error);
        });
      });
      const scan = () => {
        for (const row of document.querySelectorAll('[data-row-key^="session:"]')) {
          const id = (row.dataset.rowKey ?? "").slice("session:".length);
          if (row.dataset.caMenu !== "1") {
            row.dataset.caMenu = "1";
            // Non-blank rows carry the upstream ellipsis/right-click menu,
            // which now includes our registered 删除会话 contribution; only
            // action-less blank rows need the private fallback menu.
            if (!row.querySelector('[class*="rowActions"]')) {
              row.addEventListener("contextmenu", (event) => {
                event.preventDefault();
                event.stopPropagation();
                menuTarget = id;
                menu.hidden = false;
                const rect = menu.getBoundingClientRect();
                const x = Math.min(event.clientX, window.innerWidth - rect.width - 8);
                const y = Math.min(event.clientY, window.innerHeight - rect.height - 8);
                menu.style.left = `${Math.max(8, x)}px`;
                menu.style.top = `${Math.max(8, y)}px`;
              });
            }
          }
          if (row.dataset.caRemove === "1") continue;
          // Upstream renders rowActions only for non-blank sessions; those
          // already carry the official menu (archive/pin/fork).
          if (row.querySelector('[class*="rowActions"]')) continue;
          row.dataset.caRemove = "1";
          const button = document.createElement("button");
          button.type = "button";
          button.className = "ca-session-remove";
          button.title = "删除会话（移出列表）";
          button.setAttribute("aria-label", "删除会话（移出列表）");
          button.innerHTML =
            '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
            '<path d="M2 4h12M3 4l1 9h8l1-9M6 7v4M10 7v4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            event.preventDefault();
            const workspaces = coreagentWorkspaces;
            if (!id || !workspaces?.archiveSession) return;
            void workspaces.archiveSession(id).catch((error) => {
              console.error("[coreagent] session removal failed:", error);
            });
          });
          row.appendChild(button);
        }
      };
      let scheduled = false;
      const schedule = () => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          scan();
        });
      };
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
      });
      scan();
    }

    function installGlobalChrome() {
      // Upstream hides every row action (menu trigger included) for blank
      // sessions, so a freshly created empty session cannot be removed from
      // the sidebar at all. Offer the upstream-sanctioned removal (archive,
      // which the default hide-archived view drops from the list) as a row
      // button on exactly those action-less rows.
      installSessionRemoval();
      if (typeof document === "undefined") return () => {};
      document.getElementById(GLOBAL_CHROME_STYLE_ID)?.remove();
      const style = document.createElement("style");
      style.id = GLOBAL_CHROME_STYLE_ID;
      style.textContent = `
        nav button[aria-haspopup="menu"][aria-label="更多"],
        nav button[aria-haspopup="menu"][aria-label="More"],
        nav button[aria-haspopup="menu"][aria-label="その他"],
        nav button[aria-haspopup="menu"][aria-label="Más"],
        nav button[aria-haspopup="menu"][aria-label="Plus"],
        nav button[aria-haspopup="menu"][aria-label="Mehr"],
        nav button[aria-haspopup="menu"][aria-label="Ещё"],
        nav button[aria-haspopup="menu"][aria-label="Mais"] {
          display: none !important;
        }

        /* The upstream Forge bundle injects a second review workspace. The
           CoreAgent shell owns navigation, so keep it out even when the bundle
           mounts after this style is applied. */
        nav [data-panel-id="forge-review"],
        nav [data-coreagent-panel="forge-review"],
        nav button[aria-controls*="forge-review"] {
          display: none !important;
        }

        /* The native traffic lights occupy the upper-left titlebar. Keep the
           sidebar identity below that control zone without shifting the whole
           sidebar or affecting the collapsed rail. */
        html[data-coreagent-platform="darwin"]:not([data-fullscreen])
          [data-window-drag="true"]:has([data-coreagent-brand="sidebar-mark"]) {
          margin-top: 26px;
          padding-top: 8px;
          height: auto;
          min-height: 60px;
        }

        html[data-coreagent-platform="darwin"]:not([data-fullscreen])
          [data-window-drag="true"]:has([data-coreagent-brand="sidebar-mark"])
          [data-coreagent-brand="sidebar-mark"] {
          margin-top: 2px;
        }
      `;
      document.head.appendChild(style);
      const hidden = new Set();
      const hideReviewEntries = () => {
        for (const node of document.querySelectorAll(
          'nav button, nav a, nav [role="button"]',
        )) {
          if (hidden.has(node)) continue;
          const label = (
            node.getAttribute("aria-label") ??
            node.textContent ??
            ""
          ).trim();
          const settingsPluginEntry =
            (label === "插件管理" ||
              label === "Plugin management" ||
              label === "Plugins") &&
            node.closest('[data-shortcut-modal="settings"]') !== null;
          if (
            label === "代码评审" ||
            label === "代码审查" ||
            label === "Code Review" ||
            label === "Code review" ||
            settingsPluginEntry ||
            node.getAttribute("data-panel-id") === "forge-review" ||
            node.getAttribute("data-coreagent-panel") === "forge-review" ||
            (node.getAttribute("aria-controls") ?? "").includes("forge-review")
          ) {
            node.setAttribute(
              settingsPluginEntry
                ? "data-coreagent-hidden-settings-plugin"
                : "data-coreagent-hidden-review",
              "true",
            );
            node.style.setProperty("display", "none", "important");
            hidden.add(node);
          }
        }
      };
      hideReviewEntries();
      const observer = new MutationObserver(() => {
        hideReviewEntries();
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          "aria-label",
          "aria-haspopup",
          "data-panel-id",
          "aria-controls",
        ],
      });
      return () => {
        observer.disconnect();
        style.remove();
        for (const node of hidden) {
          node.style.removeProperty("display");
          node.removeAttribute("data-coreagent-hidden-review");
          node.removeAttribute("data-coreagent-hidden-settings-plugin");
        }
        hidden.clear();
      };
    }

    // The resident armory bundle owns the experts/skills/connectors surface.
    // Its sidebar entry ships as "大肥鱼军械库"; present it under the product
    // name instead, covering the visible text, accessibility label and the
    // collapsed-rail tooltip. Armory re-registers the entry on locale and
    // entry-mode changes, so keep watching instead of rewriting once.
    function installArmoryEntryRename() {
      if (typeof document === "undefined") return () => {};
      const FROM = "大肥鱼军械库";
      const TO = "专家·技能·连接器";
      const apply = () => {
        for (const nav of document.querySelectorAll("nav")) {
          const walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT);
          const texts = [];
          while (walker.nextNode()) texts.push(walker.currentNode);
          for (const node of texts) {
            if (node.nodeValue && node.nodeValue.includes(FROM)) {
              node.nodeValue = node.nodeValue.split(FROM).join(TO);
            }
          }
          for (const element of nav.querySelectorAll("[aria-label],[title]")) {
            for (const attr of ["aria-label", "title"]) {
              const value = element.getAttribute(attr);
              if (value && value.includes(FROM)) {
                element.setAttribute(attr, value.split(FROM).join(TO));
              }
            }
          }
        }
      };
      apply();
      let scheduled = false;
      const schedule = () => {
        if (scheduled) return;
        scheduled = true;
        const run = () => {
          scheduled = false;
          apply();
        };
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
        else setTimeout(run, 0);
      };
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["aria-label", "title"],
      });
      return () => observer.disconnect();
    }

    // The resident dsh-free-search bundle registers its own sidebar entry
    // (sidebar.panellist id "dsh-free-search", label "免费搜索" / "Free Search"
    // per locale; see dsh-free-search lib/client.js PANEL_LABELS). CoreAgent
    // surfaces search through the settings "搜索引擎" page instead, so hide the
    // redundant rail entry. Match the nav button by its accessible label and
    // hide the whole panel-entry wrapper (the direct nav child that also holds
    // the unpin button). The settings modal is excluded explicitly so the
    // "搜索引擎" section is never touched, and the observer re-applies after
    // locale / entry-mode re-registration, mirroring installArmoryEntryRename.
    function installFreeSearchEntryHide() {
      if (typeof document === "undefined") return () => {};
      const LABELS = new Set([
        "免费搜索",
        "Free Search",
        "無料検索",
        "Búsqueda gratis",
        "Recherche gratuite",
        "Kostenlose Suche",
        "Бесплатный поиск",
        "Pesquisa grátis",
      ]);
      const hidden = new Set();
      const apply = () => {
        for (const node of document.querySelectorAll(
          'nav button, nav a, nav [role="button"]',
        )) {
          if (node.closest('[data-shortcut-modal="settings"]') !== null) continue;
          const label = (
            node.getAttribute("aria-label") ??
            node.textContent ??
            ""
          ).trim();
          if (!LABELS.has(label)) continue;
          const entry = node.closest("nav > *") ?? node;
          if (hidden.has(entry)) continue;
          entry.setAttribute("data-coreagent-hidden-free-search", "true");
          entry.style.setProperty("display", "none", "important");
          hidden.add(entry);
        }
      };
      apply();
      let scheduled = false;
      const schedule = () => {
        if (scheduled) return;
        scheduled = true;
        const run = () => {
          scheduled = false;
          apply();
        };
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
        else setTimeout(run, 0);
      };
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["aria-label", "title"],
      });
      return () => {
        observer.disconnect();
        for (const entry of hidden) {
          entry.style.removeProperty("display");
          entry.removeAttribute("data-coreagent-hidden-free-search");
        }
        hidden.clear();
      };
    }

    // The resident dsh-armory board (panel id "mcp-manager") renders under
    // .dsh-mcp-page with the upstream DSH radius scale and a GitHub "点 Star"
    // chip in the header (.dsh-mcp-cats-row > a.dsh-mcp-star; see dsh-armory
    // lib/client.js RepoStarChip). Re-skin only that subtree to the product's
    // quiet, utilitarian language: 8px cards / 6px controls like the .ca-*
    // pages, the shell's centered content width, and no upstream star CTA.
    // The sidebar, other panels, the Our Free Model card (ofm_* classes) and
    // armory's own fixed overlay/toast slots live outside .dsh-mcp-page and
    // are deliberately left untouched. Class selectors persist across React
    // re-renders, so a one-shot style injection is enough; no observer needed.
    function installArmorySurface() {
      if (typeof document === "undefined") return () => {};
      document.getElementById(ARMORY_SURFACE_STYLE_ID)?.remove();
      const style = document.createElement("style");
      style.id = ARMORY_SURFACE_STYLE_ID;
      style.textContent = `
        /* CoreAgent radius scale (8px cards/panels, 6px controls, 4px micro)
           overrides armory's body-level --mcp-r-* for the board subtree only.
           Inheritance makes this win over the upstream body rule regardless
           of stylesheet injection order. Round pills/badges keep 999px. */
        .dsh-mcp-page {
          --mcp-r-xs: 4px;
          --mcp-r-sm: 6px;
          --mcp-r-md: 6px;
          --mcp-r-lg: 8px;
          --mcp-r-xl: 8px;
          --mcp-r-panel: 8px;
        }

        /* Match the centered content width of the CoreAgent shell (.ca-shell).
           !important keeps this ahead of armory's equal-specificity rule. */
        .dsh-mcp-page > .dsh-mcp-wrap {
          max-width: 1080px !important;
        }

        /* Align the one hardcoded 14px empty-state icon tile to the 8px scale. */
        .dsh-mcp-page .member-empty .big {
          border-radius: 8px;
        }

        /* Drop the upstream "点 Star" GitHub chip. It is a flex:none sibling of
           the tablist inside .dsh-mcp-cats-row, so hiding it leaves no gap and
           the tabs keep the full row width. The href fallback scoped to the
           cats row keeps the hide working if the class changes upstream. */
        .dsh-mcp-page .dsh-mcp-star,
        .dsh-mcp-page .dsh-mcp-cats-row > a[href*="github.com/2026heshao/dsh-armory"] {
          display: none !important;
        }

        /* Header tab band: sticky under the window clearance so the board
           keeps its navigation while the catalog scrolls. Solid base bg
           (same token as .dsh-mcp-page) hides content passing beneath. */
        .dsh-mcp-page .dsh-mcp-cats-row {
          position: sticky;
          top: 0;
          z-index: 6;
          align-items: center;
          margin: 0 -6px;
          padding: calc(var(--dsh-frame-top-clearance, 0px) + 24px) 6px 9px;
          background: var(--dsw-alias-bg-base);
          border-bottom: 1px solid var(--mcp-line);
        }
        /* The sticky band carries the top clearance inside its own padding.
           The page itself must stay at padding-top 0: Chromium pins sticky
           top:0 to the scroll container's content-box top, so any page
           padding would leave a strip of scrolled cards above the band. */
        .dsh-mcp-page.dsh-mcp-page.dsh-mcp-page { padding-top: 0 !important; }
        .dsh-mcp-page .dsh-mcp-cats { gap: 4px; }
        .dsh-mcp-page .dsh-mcp-cat {
          padding: 6px 10px;
          border-radius: 6px;
          font-size: 12.5px;
        }
        .dsh-mcp-page .dsh-mcp-cat[aria-pressed="true"] { font-weight: 600; }
        .dsh-mcp-page .dsh-mcp-cat-count {
          padding: 0 6px;
          border-radius: 999px;
          background: var(--mcp-bg-3);
          color: var(--dsw-alias-label-tertiary);
          font-size: 10.5px;
          line-height: 16px;
        }
        .dsh-mcp-page .dsh-mcp-cat[aria-pressed="true"] .dsh-mcp-cat-count {
          background: var(--dsw-alias-interactive-bg-hover-accent);
          color: var(--dsw-alias-brand-text, var(--mcp-accent));
        }

        /* Market subtabs: underline navigation with quiet count pills. */
        .dsh-mcp-page .dsh-mcp-mk-subtabs { margin-bottom: 0; }
        .dsh-mcp-page .dsh-mcp-mk-subtab { padding: 8px 12px 9px; font-size: 12.5px; }
        .dsh-mcp-page .dsh-mcp-mk-subtab[aria-selected="true"] {
          border-bottom-color: var(--dsw-alias-label-primary);
        }
        .dsh-mcp-page .dsh-mcp-mk-subtab > i {
          padding: 0 6px;
          background: var(--mcp-bg-3);
          color: var(--dsw-alias-label-tertiary);
          font-size: 10px;
          line-height: 15px;
        }
        .dsh-mcp-page .dsh-mcp-mk-subtab[aria-selected="true"] > i {
          background: var(--mcp-bg-3);
          color: var(--dsw-alias-label-primary);
        }
        .dsh-mcp-page .dsh-mcp-mk-note { color: var(--dsw-alias-label-tertiary); }
        .dsh-mcp-page .dsh-mcp-loadout-open {
          border-radius: 6px;
          color: var(--dsw-alias-label-secondary);
        }
        .dsh-mcp-page .dsh-mcp-loadout-open:hover {
          border-color: var(--dsw-alias-border-l3);
          color: var(--dsw-alias-label-primary);
        }

        /* Activity banner: solid quiet band instead of dashed outline. */
        .dsh-mcp-page .dsh-mcp-pulse { border-radius: 8px; padding: 8px 12px; }
        .dsh-mcp-page .dsh-mcp-pulse.quiet {
          border-style: solid;
          background: var(--mcp-bg-2);
          padding: 7px 12px;
        }
        .dsh-mcp-page .dsh-mcp-pulse-title { font-weight: 600; }
        .dsh-mcp-page .dsh-mcp-pulse-quiet {
          font-size: 11px;
          color: var(--dsw-alias-label-tertiary);
        }

        /* Source segmented control: 8px shell / 6px items, count pill goes
           primary-on-inverted when selected, matching the shell buttons. */
        .dsh-mcp-page .dsh-mcp-seg { padding: 2px; border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-seg-item { padding: 4px 12px; border-radius: 6px; }
        .dsh-mcp-page .dsh-mcp-seg-item[aria-selected="true"] {
          box-shadow: 0 1px 2px rgba(16, 24, 40, .08);
        }
        .dsh-mcp-page .dsh-mcp-seg-count {
          padding: 0 6px;
          border-radius: 999px;
          background: var(--mcp-bg-3);
          font-size: 10px;
          line-height: 15px;
        }
        .dsh-mcp-page .dsh-mcp-seg-item[aria-selected="true"] .dsh-mcp-seg-count {
          background: var(--dsw-alias-button-primary-fill);
          color: var(--dsw-alias-label-primary-inverted);
        }

        /* Filter toolbar: 8px search field, black checkboxes, 6px selects
           and filter chips; selected chip = ink border like the shell's
           category filters. */
        .dsh-mcp-page .dsh-mcp-wb-search-input { border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-wb-search-input:focus {
          border-color: var(--dsw-alias-label-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);
        }
        .dsh-mcp-page .dsh-mcp-wb-search:focus-within .dsh-mcp-wb-search-ico {
          color: var(--dsw-alias-label-primary);
        }
        .dsh-mcp-page .dsh-mcp-check {
          gap: 6px;
          color: var(--dsw-alias-label-secondary) !important;
        }
        .dsh-mcp-page .dsh-mcp-check input { accent-color: var(--dsw-alias-label-primary); }
        .dsh-mcp-page .dsh-mcp-wb-sort { border-radius: 6px; font-size: 12px; }
        .dsh-mcp-page .dsh-mcp-builtin-count {
          font-size: 11px;
          color: var(--dsw-alias-label-tertiary);
        }
        .dsh-mcp-page .dsh-mcp-wb-tagbar { gap: 6px; }
        .dsh-mcp-page .dsh-mcp-wb-tagbar-label {
          font-size: 11.5px;
          color: var(--dsw-alias-label-tertiary);
        }
        .dsh-mcp-page .dsh-mcp-tag-chip { border-radius: 6px; }
        .dsh-mcp-page .dsh-mcp-tag-chip.on {
          border-color: var(--dsw-alias-label-primary);
          color: var(--dsw-alias-label-primary);
          background: var(--mcp-bg-1);
        }

        /* Catalog cards: equal-height flex columns, square logo tiles,
           3-line clamped summary with a fixed floor, hairline-separated
           action row pinned to the bottom, primary action fills the row. */
        .dsh-mcp-page .dsh-mcp-wb-grid {
          gap: 12px;
          grid-template-columns: repeat(auto-fill, minmax(252px, 1fr));
        }
        .dsh-mcp-page .dsh-mcp-card.wb {
          gap: 9px;
          padding: 14px;
          border-radius: 8px;
          transition: border-color .15s, box-shadow .15s;
        }
        .dsh-mcp-page .dsh-mcp-card.wb:hover {
          border-color: var(--dsw-alias-border-l3);
          box-shadow: 0 1px 3px rgba(16, 24, 40, .07);
        }
        .dsh-mcp-page .dsh-mcp-card.wb.clickable:hover {
          border-color: var(--dsw-alias-border-l3);
          background: var(--mcp-bg-1);
        }
        .dsh-mcp-page .dsh-mcp-card-top { align-items: center; gap: 10px; }
        .dsh-mcp-page .dsh-mcp-card-person { align-items: center; gap: 9px; }
        .dsh-mcp-page .dsh-mcp-card-avatar,
        .dsh-mcp-page .dsh-mcp-card-avatar.fallback {
          width: 32px;
          height: 32px;
          border-radius: 8px;
        }
        .dsh-mcp-page .dsh-mcp-card-name {
          font-size: 13px;
          font-weight: 600;
          color: var(--dsw-alias-label-primary);
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .dsh-mcp-page .dsh-mcp-card-top > .dsh-mcp-badge { margin-left: auto; flex: none; }
        .dsh-mcp-page .dsh-mcp-badge { padding: 2px 8px; line-height: 15px; }
        .dsh-mcp-page .dsh-mcp-card.wb .dsh-mcp-card-summary {
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 3;
          min-height: 4.5em;
          max-height: 4.5em;
          overflow: hidden;
          color: var(--dsw-alias-label-secondary);
        }
        .dsh-mcp-page .dsh-mcp-card-tags { gap: 6px; min-width: 0; }
        .dsh-mcp-page .dsh-mcp-card-tags .dsh-mcp-badge {
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .dsh-mcp-page .dsh-mcp-wb-card-actions {
          margin-top: auto;
          padding-top: 10px;
          border-top: 1px solid var(--mcp-line);
          flex-wrap: nowrap;
        }
        .dsh-mcp-page .dsh-mcp-wb-card-actions .dsh-mcp-btn {
          padding: 6px 12px;
          border-radius: 6px;
        }
        .dsh-mcp-page .dsh-mcp-wb-card-actions .dsh-mcp-btn.primary { flex: 1 1 auto; }

        /* MCP list pane / detail and skill cards share the same 8px panel
           language; skill avatars become square tiles like the catalog. */
        .dsh-mcp-page .dsh-mcp-side { border-radius: 8px; padding: 8px; }
        .dsh-mcp-page .dsh-mcp-item { border-radius: 6px; }
        .dsh-mcp-page .dsh-mcp-detail { border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-skill-card-inner {
          border: 1px solid var(--mcp-line);
          border-radius: 8px;
          transition: border-color .12s, box-shadow .12s, background .12s;
        }
        .dsh-mcp-page .dsh-mcp-skill-card:hover .dsh-mcp-skill-card-inner {
          background: var(--mcp-bg-1);
          border-color: var(--dsw-alias-border-l3);
          box-shadow: 0 1px 3px rgba(16, 24, 40, .07);
        }
        .dsh-mcp-page .dsh-mcp-skill-card.on .dsh-mcp-skill-card-inner {
          border-color: var(--dsw-alias-label-primary);
        }
        .dsh-mcp-page .dsh-mcp-skill-avatar,
        .dsh-mcp-page .dsh-mcp-skill-avatar-img {
          width: 28px;
          height: 28px;
          border-radius: 8px;
        }
        .dsh-mcp-page .dsh-mcp-skill-avatar { font-size: 12px; text-shadow: none; }
        .dsh-mcp-page .dsh-mcp-skill-avatar.sm,
        .dsh-mcp-page .dsh-mcp-skill-avatar-img.sm {
          width: 22px;
          height: 22px;
          border-radius: 6px;
        }
        .dsh-mcp-page .dsh-mcp-skill-avatar.lg,
        .dsh-mcp-page .dsh-mcp-skill-avatar-img.lg { border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-skill-card-name { font-weight: 600; }
        .dsh-mcp-page .dsh-mcp-skill-desc {
          min-height: 3em;
          font-size: 11.5px;
          line-height: 1.5;
        }
        .dsh-mcp-page .dsh-mcp-skill-card-foot { gap: 6px; }
        .dsh-mcp-page .dsh-mcp-skill-cat-tag {
          padding: 0 6px;
          border-radius: 999px;
          background: var(--mcp-bg-3);
          font-size: 10px;
          line-height: 16px;
        }
        .dsh-mcp-page .dsh-mcp-skill-detail { border: 1px solid var(--mcp-line); border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-skill-row { border-radius: 6px; }
        .dsh-mcp-page .dsh-mcp-toggle[aria-checked='true'] {
          background: var(--dsw-alias-label-primary);
        }

        /* Expert cards, tailor KPI cards/table and onsite avatars share the
           same quiet card language: 8px panels, hairline borders, ink hover
           instead of the upstream accent glow, square avatar tiles. */
        .dsh-mcp-page .dsh-mcp-pcard { border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-pcard:hover {
          border-color: var(--dsw-alias-border-l3);
          background: var(--mcp-bg-1);
          box-shadow: 0 1px 3px rgba(16, 24, 40, .07);
        }
        .dsh-mcp-page .dsh-mcp-pcard:focus-visible {
          outline: 2px solid var(--dsw-alias-label-primary);
          outline-offset: 1px;
        }
        .dsh-mcp-page .dsh-mcp-pavatar { border-radius: 8px; }
        .dsh-mcp-page .dsh-mcp-onsite-avatar { border-radius: 6px; }
        .dsh-mcp-page .dsh-mcp-tailor-card,
        .dsh-mcp-page .dsh-mcp-tailor-table {
          border-width: 1px;
          border-radius: 8px;
        }
        .dsh-mcp-page .dsh-mcp-tailor-op:focus-visible {
          outline: 2px solid var(--dsw-alias-label-primary);
          outline-offset: -1px;
        }

        /* Focus rings follow the shell ink color instead of upstream blue. */
        .dsh-mcp-page .dsh-mcp-cat:focus-visible,
        .dsh-mcp-page .dsh-mcp-btn:focus-visible,
        .dsh-mcp-page .dsh-mcp-seg-item:focus-visible,
        .dsh-mcp-page .dsh-mcp-mk-subtab:focus-visible,
        .dsh-mcp-page .dsh-mcp-tag-chip:focus-visible {
          outline: 2px solid var(--dsw-alias-label-primary);
          outline-offset: 1px;
        }

        /* The armory "what's new" upgrade announcement (WhatsNewModal) mounts a
           viewport-covering .dsh-mcp-overlay > .dsh-mcp-whatsnew[role="dialog"]
           the first time the board opens after an upgrade. CoreAgent ships its
           own release notes, so suppress that dialog and its mask. :has() scopes
           the hide to the whats-new overlay only, leaving the shared
           .dsh-mcp-overlay class used by detail/auth/install dialogs and toasts
           untouched. installArmoryWhatsNewDismiss() also auto-confirms it so the
           modal's focus/Esc guards never linger. This is a deliberate body-level
           exception to the board-subtree-only re-skin above. */
        .dsh-mcp-whatsnew[role="dialog"],
        .dsh-mcp-overlay:has(> .dsh-mcp-whatsnew) {
          display: none !important;
        }
      `;
      document.head.appendChild(style);
      return () => style.remove();
    }

    // WhatsNewModal (dsh-armory lib/client.js) keeps a focus guard + Esc handler
    // alive while its notice state is set, even if the dialog is CSS-hidden. The
    // surface CSS already hides it; this observer also clicks its "知道了" confirm
    // so the notice state is cleared (no lingering Esc/focus side effects) and the
    // seen version is persisted, exactly as a user dismissal would. Scoped to the
    // whats-new foot button so the shared .dsh-mcp-overlay dialogs and toasts are
    // never touched.
    function installArmoryWhatsNewDismiss() {
      if (typeof document === "undefined") return () => {};
      const dismiss = () => {
        for (const box of document.querySelectorAll(
          '.dsh-mcp-whatsnew[role="dialog"]',
        )) {
          const confirm = box.querySelector(".dsh-mcp-whatsnew-foot button");
          if (confirm) confirm.click();
        }
      };
      dismiss();
      let scheduled = false;
      const schedule = () => {
        if (scheduled) return;
        scheduled = true;
        const run = () => {
          scheduled = false;
          dismiss();
        };
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
        else setTimeout(run, 0);
      };
      const observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      return () => observer.disconnect();
    }

    function skillsListRequest(sessionId) {
      // skills/list takes one `request` wire field whose value is
      // { sessionId }; the generated namespace maps this positional value to
      // that field. A blank/undefined sessionId is what fails the gateway's
      // boundary validation, so refuse it here with actionable copy.
      if (typeof sessionId !== "string" || sessionId.trim() === "") {
        throw new Error("请先进入会话，再选择技能");
      }
      return { sessionId };
    }

    function sessionIdentifier(session) {
      if (typeof session === "string") {
        return session.trim() === "" ? null : session;
      }
      if (session === null || typeof session !== "object") return null;
      for (const candidate of [
        session.sessionId,
        session.id,
        session.binding?.session?.id,
        session.session?.id,
        session.summary?.id,
      ]) {
        if (typeof candidate === "string" && candidate.trim() !== "") {
          return candidate;
        }
      }
      return null;
    }

    function activeSessionIdentifier(ctx) {
      const sessions = ctx.get("sessions");
      const rows = Object.values(
        sessions?.list?.getSnapshot?.()?.byId ?? {},
      );
      const active =
        rows.find((row) => (row.retainedBy?.mainView ?? 0) > 0) ??
        rows[0];
      return sessionIdentifier(active);
    }

    function expertPersonaAttachRequest(session, entry) {
      const sessionId = sessionIdentifier(session);
      if (sessionId === null) {
        throw new Error("请先打开会话，再选择专家");
      }
      if (typeof entry?.id !== "string" || entry.id.trim() === "") {
        throw new Error("专家标识无效");
      }
      return {
        sessionId,
        expertId: entry.id,
        name:
          typeof entry.name === "string" && entry.name.trim() !== ""
            ? entry.name
            : entry.id,
      };
    }

    async function attachExpertPersonaForSession(
      remote,
      session,
      entry,
      options = {},
    ) {
      if (!remote || typeof remote.attach !== "function") {
        throw new Error("专家会话服务未加载");
      }
      const request = expertPersonaAttachRequest(session, entry);
      const attempts = options.attempts ?? 12;
      const delayMs = options.delayMs ?? 250;
      let lastError = null;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          const answer = await remote.attach(request);
          if (answer?.ok === false) {
            throw new Error(
              `${answer.error?.code ?? "expertPersona/attach"}: ${
                answer.error?.message ?? "专家绑定失败"
              }`,
            );
          }
          return;
        } catch (reason) {
          lastError = reason;
          const message =
            reason instanceof Error ? reason.message : String(reason);
          if (
            attempt === attempts - 1 ||
            !/尚未激活|not active|not ready|尚未就绪|请稍后/i.test(message)
          ) {
            throw reason;
          }
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
      throw lastError ?? new Error("专家绑定失败");
    }

    function expertPersonaRemoteContribution() {
      const z = require("zod");
      const request = z
        .object({
          sessionId: z.string().min(1).max(256),
          expertId: z.string().min(1).max(128),
          name: z.string().min(1).max(256),
        })
        .strict();
      const detachRequest = z
        .object({ sessionId: z.string().min(1).max(256) })
        .strict();
      const attachResult = z.object({
        ok: z.literal(true),
        sessionId: z.string(),
        expertId: z.string(),
        name: z.string(),
        replaced: z.boolean(),
      });
      const detachResult = z.object({
        ok: z.literal(true),
        removed: z.boolean(),
      });
      const activeResult = z
        .object({ expertId: z.string(), name: z.string() })
        .nullable();
      const strictCodec = (typeSymbol, create) => ({
        mode: "strict",
        typeSymbol,
        create,
      });
      const jsonParameter = (name, typeSymbol, create) => ({
        name,
        wire: name,
        source: "json",
        codec: strictCodec(typeSymbol, create),
        strictCodec: strictCodec(typeSymbol, create),
      });
      const descriptor = (method, parameter, result) => ({
        id: `@coreagent/runtime-bundle#expertPersona/${method}`,
        service: "expertPersona",
        namespace: "expertPersona",
        method,
        invocation: { kind: "direct" },
        parameters: parameter === null ? [] : [parameter],
        result: strictCodec(result[0], result[1]),
      });
      return {
        package: "@coreagent/runtime-bundle",
        descriptors: [
          descriptor(
            "attach",
            jsonParameter(
              "request",
              "@coreagent/runtime-bundle#ExpertPersonaAttachRequest",
              () => request,
            ),
            [
              "@coreagent/runtime-bundle#ExpertPersonaAttachResult",
              () => attachResult,
            ],
          ),
          descriptor(
            "detach",
            jsonParameter(
              "request",
              "@coreagent/runtime-bundle#ExpertPersonaDetachRequest",
              () => detachRequest,
            ),
            [
              "@coreagent/runtime-bundle#ExpertPersonaDetachResult",
              () => detachResult,
            ],
          ),
          descriptor(
            "active",
            jsonParameter(
              "request",
              "@coreagent/runtime-bundle#ExpertPersonaActiveRequest",
              () => detachRequest,
            ),
            [
              "@coreagent/runtime-bundle#ExpertPersonaActiveResult",
              () => activeResult,
            ],
          ),
        ],
      };
    }

    async function mountExpertPersonaRemote(ctx) {
      if (ctx.remote?.expertPersona) return;
      if (typeof ctx.remote?.$mount !== "function") {
        throw new Error("Remote 挂载服务不可用");
      }
      await ctx.remote.$mount(expertPersonaRemoteContribution());
    }

    function connectorSelectionAction(entry) {
      if (entry?.state === "ready") return "ready";
      return entry?.installed === true ? "authorize" : "install";
    }

    const inject = [
      "slots",
      "layout",
      "uiWorkspace",
      "sessions",
      "workspaces",
      "conversation",
      "commandUi",
      "modelDirectories",
      "remote",
      "remote.session",
      "remote.pluginMarket",
      "remote.pluginManager",
      "remote.skills",
      "remote.llm",
      "remote.settings",
    ];

    async function apply(ctx) {
      coreagentWorkspaces = ctx.get("workspaces");
      coreagentDefaultModel = ctx.get("agentDefaultModel");
      installDefaultModelFollow(ctx);
      // Contribute 删除会话 into the upstream session context menu so it shows
      // in the row's ellipsis ("…") trigger and right-click, matching how
      // workspace delete is discovered. Upstream has no hard session delete;
      // archive removes it from the default list (records kept), the same
      // semantics as workspace delete.
      const contextMenus = ctx.get("contextMenus");
      if (contextMenus?.register) {
        ctx.effect(
          () =>
            contextMenus.register({
              id: "coreagent-session-remove",
              target: "session",
              order: 90,
              resolve: (target) => [
                {
                  id: "coreagent-session-remove",
                  label: "删除会话（移出列表）",
                  danger: true,
                  separatorBefore: true,
                  failureLabel: "删除会话失败",
                  run: async () => {
                    const workspaces = ctx.get("workspaces");
                    if (!workspaces?.archiveSession) {
                      throw new Error("会话服务尚未就绪，请稍后重试");
                    }
                    await workspaces.archiveSession(target.sessionId);
                  },
                },
              ],
            }),
          "coreagent session removal menu",
        );
      }
      try {
        await mountExpertPersonaRemote(ctx);
      } catch (error) {
        console.error("[coreagent] expert persona Remote mount failed:", error);
      }
      const openPanel = (id) => ctx.layout.selectPanel(id);
      const desktopBridge =
        typeof window === "undefined" ? undefined : window.coreagent;
      const listSkillsForSession = async (sessionId, signal) => {
        const remote = ctx.remote.skills;
        const sessions = ctx.get("sessions");
        if (!remote) throw new Error("技能目录服务未加载");
        if (!sessions) throw new Error("会话服务尚未就绪，请稍后重试");
        const resolvedSessionId =
          sessionIdentifier(sessionId) ?? activeSessionIdentifier(ctx);
        if (resolvedSessionId === null) {
          throw new Error("请先进入会话，再选择技能");
        }
        if (sessions.binding(resolvedSessionId) === undefined) {
          throw new Error("技能目录正在准备会话，请稍后重试");
        }
        return sessions.using(
          resolvedSessionId,
          { source: "skillCatalog", ...(signal ? { signal } : {}) },
          async (reference) => {
            signal?.throwIfAborted?.();
            const state = reference.binding.session.getSnapshot();
            if (state.openState !== "open") {
              throw (
                state.openError ??
                new Error(`会话 "${sessionId}" 尚未完成打开`)
              );
            }
            const answer = await remote.list(
              skillsListRequest(resolvedSessionId),
              signal,
            );
            signal?.throwIfAborted?.();
            if (!answer.ok) {
              throw new Error(
                `skills/list failed: ${answer.error.code}: ${answer.error.message}`,
              );
            }
            return answer.value;
          },
        );
      };
      if (typeof desktopBridge?.openExternalUrl === "function") {
        window.__coreagentOpenExternal = (url) =>
          desktopBridge.openExternalUrl(url);
      }
      ctx.effect(
        () => installGlobalChrome(),
        "coreagent: hide redundant sidebar actions",
      );
      ctx.effect(() => {
        const mark = () => {
          const main = document.querySelector(
            '[data-global-panel="true"]',
          );
          const page = main?.querySelector(
            '[data-plugin-scope="global"], [data-plugin-group="more"]',
          );
          if (
            main instanceof HTMLElement &&
            page !== undefined &&
            page !== null &&
            main.getAttribute("data-coreagent-plugin-page") !== "true"
          ) {
            main.setAttribute("data-coreagent-plugin-page", "true");
          }
        };
        mark();
        const observer = new MutationObserver(mark);
        observer.observe(document.documentElement, {
          childList: true,
          subtree: true,
        });
        return () => observer.disconnect();
      }, "coreagent: mark merged plugins page");
      ctx.effect(
        () => installArmoryEntryRename(),
        "coreagent: rename armory sidebar entry",
      );
      ctx.effect(
        () => installArmorySurface(),
        "coreagent: align armory board surface",
      );
      ctx.effect(
        () => installFreeSearchEntryHide(),
        "coreagent: hide free-search sidebar entry",
      );
      ctx.effect(
        () => installArmoryWhatsNewDismiss(),
        "coreagent: dismiss armory whats-new announcement",
      );

      const initialMarketPreferences = readMarketSourcePreferences();
      let bundledMarketIndexPromise;
      const bundledMarketIndex = () => {
        if (bundledMarketIndexPromise !== undefined) {
          return bundledMarketIndexPromise;
        }
        const getIndex =
          typeof desktopBridge?.getPluginCatalogIndexUrl === "function"
            ? desktopBridge.getPluginCatalogIndexUrl
            : null;
        bundledMarketIndexPromise = getIndex
          ? Promise.resolve(getIndex())
              .then((value) =>
                isBundledMarketIndex(value) ? value : null,
              )
              .catch(() => null)
          : Promise.resolve(null);
        return bundledMarketIndexPromise;
      };
      const marketFace = {
        activeIndex: initialMarketPreferences.activeUrl,
        resolvedIndex: initialMarketPreferences.activeUrl,
        preferences: initialMarketPreferences,
        sourceConfiguration: null,
        sources: () => marketSourceList(marketFace.preferences),
        activeSource: () =>
          marketSourceList(marketFace.preferences).find(
            (item) => item.url === marketFace.activeIndex,
          ) ?? MARKET_SOURCE_OPTIONS[0],
        selectSource: async (url) => {
          const exists = marketSourceList(marketFace.preferences).some(
            (item) => item.url === url,
          );
          if (!exists) throw new Error("该索引源尚未加入列表");
          marketFace.preferences = {
            ...marketFace.preferences,
            activeUrl: url,
          };
          marketFace.activeIndex = url;
          marketFace.resolvedIndex = url;
          writeMarketSourcePreferences(marketFace.preferences);
          const remote = ctx.remote.pluginMarket;
          if (remote) {
            const localIndex = await bundledMarketIndex();
            await ensurePluginMarketSources(
              remote,
              marketFace.preferences,
              localIndex === null ? [] : [localIndex],
            ).catch(() => undefined);
          }
        },
        addSource: async (title, url) => {
          const trimmed = String(url ?? "").trim();
          if (!/^https?:\/\/\S+$/u.test(trimmed)) {
            throw new Error("索引地址需要以 http:// 或 https:// 开头");
          }
          if (
            marketSourceList(marketFace.preferences).some(
              (item) => item.url === trimmed,
            )
          ) {
            throw new Error("该索引源已在列表中");
          }
          const label = String(title ?? "").trim();
          const nextCustom = [
            ...(marketFace.preferences.custom ?? []),
            {
              id: trimmed,
              url: trimmed,
              title: label === "" ? trimmed : label,
              detail: "自定义索引源",
            },
          ];
          marketFace.preferences = {
            ...marketFace.preferences,
            custom: nextCustom,
            activeUrl: trimmed,
          };
          marketFace.activeIndex = trimmed;
          marketFace.resolvedIndex = trimmed;
          writeMarketSourcePreferences(marketFace.preferences);
          marketFace.sourceConfiguration = null;
          await marketFace.ensure();
          return marketSourceList(marketFace.preferences);
        },
        removeSource: async (url) => {
          const nextCustom = (marketFace.preferences.custom ?? []).filter(
            (item) => item.url !== url,
          );
          const nextActive =
            marketFace.preferences.activeUrl === url
              ? MARKET_INDEX
              : marketFace.preferences.activeUrl;
          marketFace.preferences = {
            ...marketFace.preferences,
            custom: nextCustom,
            activeUrl: nextActive,
          };
          marketFace.activeIndex = nextActive;
          marketFace.resolvedIndex = nextActive;
          writeMarketSourcePreferences(marketFace.preferences);
          const remote = ctx.remote.pluginMarket;
          if (remote && typeof remote.setIndexes === "function") {
            const listed = await remote.listIndexes();
            if (listed.ok) {
              const remaining = (listed.value ?? [])
                .map((item) => item.url)
                .filter((item) => item !== url);
              await remote.setIndexes(remaining).catch(() => undefined);
            }
          }
          return marketSourceList(marketFace.preferences);
        },
        ensure: async () => {
          const remote = ctx.remote.pluginMarket;
          if (!remote) throw new Error("插件市场服务未加载");
          if (marketFace.sourceConfiguration === null) {
            marketFace.sourceConfiguration = bundledMarketIndex()
              .then((localIndex) =>
                ensurePluginMarketSources(
                  remote,
                  marketFace.preferences,
                  localIndex === null ? [] : [localIndex],
                ),
              )
              .catch((reason) => {
                marketFace.sourceConfiguration = null;
                throw reason;
              });
          }
          await marketFace.sourceConfiguration;
          return marketFace.activeIndex;
        },
        resetSourceConfiguration: () => {
          marketFace.sourceConfiguration = null;
        },
        installed: async () => {
          const manager = ctx.remote.pluginManager;
          if (!manager) throw new Error("插件管理器未加载");
          const answer = await manager.listBundles();
          if (!answer.ok) {
            throw new Error(`无法读取当前 Profile：${answer.error.message}`);
          }
          return (answer.value ?? []).filter(
            (bundle) =>
              bundle?.installed === true &&
              bundle.official !== true &&
              !String(bundle.name ?? "").startsWith("@deepseek-ai/") &&
              !String(bundle.name ?? "").startsWith("@coreagent/"),
          );
        },
        setEnabled: async (name, enabled) => {
          const manager = ctx.remote.pluginManager;
          if (!manager) throw new Error("插件管理器未加载");
          const answer = await manager.setBundleEnabled(name, enabled);
          if (!answer.ok) throw new Error(answer.error.message);
          return answer.value;
        },
        remove: async (name) => {
          const manager = ctx.remote.pluginManager;
          if (!manager) throw new Error("插件管理器未加载");
          const answer = await manager.removeBundle(name);
          if (!answer.ok) throw new Error(answer.error.message);
          return answer.value;
        },
        search: async (query) => {
          const remote = ctx.remote.pluginMarket;
          if (!remote) throw new Error("插件市场服务未加载");
          // The bundled catalogue must be configured before DSH will accept
          // its loopback URL. This is a fast in-process settings read/write;
          // a failure still falls back to the remote sources below.
          await marketFace.ensure().catch(() => undefined);
          const localIndex =
            marketFace.activeIndex === MARKET_INDEX
              ? await bundledMarketIndex()
              : null;
          const answer = await searchPluginMarket(
            remote,
            query,
            marketFace.activeIndex,
            marketFace.sources().map((item) => item.url),
            localIndex,
          );
          marketFace.resolvedIndex = answer.index;
          return answer.value;
        },
        detail: async (entry, version) => {
          const remote = ctx.remote.pluginMarket;
          if (!remote) throw new Error("插件市场服务未加载");
          await marketFace.ensure();
          const answers = await Promise.all(
            ["zh", "en"].map(async (locale) => ({
              locale,
              answer: await readPluginDetail(
                remote,
                entry,
                version,
                marketFace.resolvedIndex,
                locale,
              ),
            })),
          );
          const found = answers.find(
            ({ answer }) =>
              answer.ok && answer.value?.status === "found",
          );
          if (!found) {
            const failure = answers.find(({ answer }) => !answer.ok);
            throw new Error(
              failure?.answer.error.message ?? "插件详情不可用",
            );
          }
          return found.answer.value;
        },
        install: async (entry, version) => {
          const desktopInstall = await installBundleThroughDesktop(
            entry,
            version,
            { panelId: "plugins" },
            undefined,
            300_000,
          );
          if (desktopInstall !== null) return desktopInstall;
          const manager = ctx.remote.pluginManager;
          if (!manager) throw new Error("插件管理器未加载");
          return await installBundleWithRecovery({
            manager,
            spec: version.install.spec,
            options: {
              enabled: true,
              saveExact: true,
              ...(version.install.registry === undefined
                ? {}
                : { registry: version.install.registry }),
              expected: {
                name: entry.name,
                version: version.version,
              },
            },
            entry,
            version,
            reload: requestDesktopHarnessReload,
            waitForPersistence: () =>
              waitForDesktopBundlePersistence(entry.name, version.version),
            panelId: "plugins",
          });
        },
      };

      const expertsFace = {
        list: async () => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.listExperts !== "function") {
            throw new Error("专家目录服务不可用");
          }
          const catalog = await bridge.listExperts();
          return {
            ...catalog,
            entries: (catalog?.entries ?? []).map((entry) => ({
              ...entry,
              presetId: entry.presetId ?? null,
            })),
          };
        },
        install: async (entry) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.installExpert !== "function") {
            throw new Error("专家安装服务不可用");
          }
          const result = await bridge.installExpert(entry.id);
          return result;
        },
        remove: async (entry) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.removeExpert !== "function") {
            throw new Error("专家移除服务不可用");
          }
          const result = await bridge.removeExpert(entry.id);
          return result;
        },
        summon: async (entry, prompt, session) => {
          const latest = await expertsFace.list();
          let ready = latest.entries.find(
            (row) =>
              row.id === entry.id &&
              row.state === "ready" &&
              row.verified === true,
          );
          if (!ready?.presetId) {
            const deadline = Date.now() + 6_000;
            while (Date.now() < deadline && !ready?.presetId) {
              await new Promise((resolve) => setTimeout(resolve, 200));
              const catalog = await expertsFace.list();
              ready = catalog.entries.find(
                (row) =>
                  row.id === entry.id &&
                  row.state === "ready" &&
                  row.verified === true,
              );
            }
          }
          if (!ready?.presetId) {
            throw new Error("专家尚未完成可用性验证，请稍后重试");
          }
          const sessions = ctx.get("sessions");
          const conversation = ctx.get("conversation");
          if (!sessions || !conversation) {
            throw new Error("会话服务尚未就绪，请稍后重试");
          }
          const current =
            session ??
            Object.values(
              sessions?.list?.getSnapshot?.()?.byId ?? {},
            ).find((row) => (row.retainedBy?.mainView ?? 0) > 0);
          const currentSessionId =
            sessionIdentifier(current) ?? activeSessionIdentifier(ctx);
          if (currentSessionId === null) {
            throw new Error("请先打开会话，再选择专家");
          }
          await attachExpertPersonaForSession(
            ctx.remote?.expertPersona,
            { sessionId: currentSessionId },
            ready,
          );
          const text = prompt ?? entry.defaultPrompt;
          if (typeof text === "string" && text.trim() !== "") {
            const binding = sessions.binding(currentSessionId);
            if (!binding) {
              throw new Error("输入区尚未就绪，请稍后重试");
            }
            const result = conversation.input.requestDraftInitialization(
              binding,
              { prompt: text, whenDraftExists: "append" },
            );
            if (result === "blocked") {
              throw new Error("输入区忙，请稍后重试");
            }
          }
        },
      };

      const connectorsFace = {
        authorizationUrl: (entry) =>
          typeof entry?.authorizationUrl === "string" &&
          entry.authorizationUrl.startsWith("https://")
            ? entry.authorizationUrl
            : null,
        list: async () => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.listConnectorCatalog !== "function") {
            throw new Error("连接器目录服务不可用");
          }
          return bridge.listConnectorCatalog();
        },
        install: async (entry) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.installConnector !== "function") {
            throw new Error("连接器安装服务不可用");
          }
          const result = await bridge.installConnector(entry.id);
          const directAuthorizationUrl =
            result?.ok &&
            typeof result.authorizationUrl === "string" &&
            result.authorizationUrl.startsWith("https://")
              ? result.authorizationUrl
              : null;
          if (directAuthorizationUrl !== null) {
            openExternalUrl(directAuthorizationUrl);
          }
          return result;
        },
        authorize: async (entry) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.authorizeConnector !== "function") {
            throw new Error("连接器授权服务不可用");
          }
          const result = await bridge.authorizeConnector(entry.id);
          if (
            result?.ok &&
            typeof result.authorizationUrl === "string" &&
            result.authorizationUrl.startsWith("https://")
          ) {
            openExternalUrl(result.authorizationUrl);
          }
          return result;
        },
        saveCredential: async (entry, value) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.saveConnectorCredential !== "function") {
            throw new Error("连接器凭据服务不可用");
          }
          return bridge.saveConnectorCredential({
            id: entry.id,
            value,
          });
        },
        completeOAuth: async (entry, callbackUrl) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.completeConnectorOAuth !== "function") {
            throw new Error("连接器授权服务不可用");
          }
          return bridge.completeConnectorOAuth({
            id: entry.id,
            callbackUrl,
          });
        },
        remove: async (entry) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          if (typeof bridge?.removeConnector !== "function") {
            throw new Error("连接器移除服务不可用");
          }
          const result = await bridge.removeConnector(entry.id);
          return result;
        },
      };

      const skillsFace = {
        list: async (sessionId, signal) => {
          const bridge =
            typeof window === "undefined" ? undefined : window.coreagent;
          const [answer, visualMetadata] = await Promise.all([
            listSkillsForSession(sessionId, signal),
            typeof bridge?.listSkillMetadata === "function"
              ? bridge.listSkillMetadata().catch(() => [])
              : Promise.resolve([]),
          ]);
          if (signal?.aborted) return { skills: [] };
          const visuals = new Map(
            (Array.isArray(visualMetadata) ? visualMetadata : []).map(
              (value) => [value.name, value],
            ),
          );
          return {
            ...answer,
            skills: (answer.skills ?? []).map((skill) => {
              const visual = visuals.get(skill.name);
              return {
                ...skill,
                modelInvocable:
                  skill.modelInvocable ?? skill.invocation?.modelInvocable ?? false,
                userInvocable:
                  skill.userInvocable ?? skill.invocation?.userInvocable ?? false,
                metadata: {
                  ...(skill.metadata ?? {}),
                  ...(visual?.icon ? { icon: visual.icon } : {}),
                  ...(visual?.color ? { color: visual.color } : {}),
                  ...(visual?.market ? { market: visual.market } : {}),
                },
              };
            }),
          };
        },
        use: async (name) => {
          const workspace = await resolveCoreAgentWorkspace(ctx);
          const sessions = ctx.get("sessions");
          const conversation = ctx.get("conversation");
          if (!sessions || !conversation) {
            throw new Error("会话服务尚未就绪，请稍后重试");
          }
          let drafted = false;
          const beforeOpen = (sessionId) => {
            if (drafted) return;
            const binding = sessions.binding(sessionId);
            if (!binding) {
              throw new Error("输入区尚未就绪，请稍后重试");
            }
            const result = conversation.input.requestDraftInitialization(
              binding,
              { prompt: `/${name} `, whenDraftExists: "append" },
            );
            if (result === "blocked") {
              throw new Error("输入区忙，请稍后重试");
            }
            drafted = true;
          };
          await connectCoreAgentWorkspace(ctx, workspace.workspaceId);
          await ctx.uiWorkspace.openWorkspace(
            workspace.workspaceId,
            beforeOpen,
          );
        },
        openConversation: () => {
          ctx.uiWorkspace.startSession();
        },
        create: async () => {
          const workspace = await resolveCoreAgentWorkspace(ctx);
          const sessions = ctx.get("sessions");
          const conversation = ctx.get("conversation");
          if (!sessions || !conversation) {
            throw new Error("会话服务尚未就绪，请稍后重试");
          }
          let drafted = false;
          const beforeOpen = (sessionId) => {
            if (drafted) return;
            const binding = sessions.binding(sessionId);
            if (!binding) {
              throw new Error("输入区尚未就绪，请稍后重试");
            }
            const result = conversation.input.requestDraftInitialization(
              binding,
              {
                prompt:
                  "/skills-create 请帮我创建一个技能。先询问名称、用途、适用场景、执行步骤、输出要求和图标主题，再创建并写入系统技能目录。",
                whenDraftExists: "append",
              },
            );
            if (result === "blocked") {
              throw new Error("输入区忙，请稍后重试");
            }
            drafted = true;
          };
          let lastError = null;
          for (let attempt = 0; attempt < 4; attempt += 1) {
            try {
              await connectCoreAgentWorkspace(
                ctx,
                workspace.workspaceId,
              );
              await ctx.uiWorkspace.openWorkspace(
                workspace.workspaceId,
                beforeOpen,
              );
              return;
            } catch (reason) {
              lastError = reason;
              if (
                attempt === 3 ||
                !isTransientCoreAgentSessionError(reason)
              ) {
                break;
              }
              await new Promise((resolve) =>
                setTimeout(resolve, 450 + attempt * 450),
              );
            }
          }
          throw lastError instanceof Error
            ? lastError
            : new Error(
                lastError === null
                  ? "无法打开技能创建对话"
                  : String(lastError),
              );
        },
      };

      const freeModelsFace = {
        inspect: async () => {
          const manager = ctx.remote.pluginManager;
          if (!manager) throw new Error("插件管理器未加载");
          const answer = await manager.listBundles();
          if (!answer.ok) {
            throw new Error(`无法读取当前 Profile：${answer.error.message}`);
          }
          return freeModelBundleStatus(answer.value);
        },
        install: async () => {
          const desktopInstall = await installBundleThroughDesktop(
            {
              name: FREE_MODEL_PACKAGE,
            },
            {
              version: FREE_MODEL_VERSION,
            },
            { settingsSection: "our-free-model" },
            FREE_MODEL_RUNTIME_VERSION,
            600_000,
          );
          if (desktopInstall !== null) {
            return {
              ...desktopInstall.result,
              status: freeModelBundleStatus(desktopInstall.bundles),
              verification: desktopInstall.verification,
              reloadScheduled: desktopInstall.reloadScheduled,
            };
          }
          const manager = ctx.remote.pluginManager;
          if (!manager) throw new Error("插件管理器未加载");
          const exemption = await manager.setVersionExemption(
            FREE_MODEL_SPEC,
            FREE_MODEL_RUNTIME_VERSION,
            true,
            true,
          );
          if (!exemption.ok) {
            throw new Error(
              `无法为固定的免费模型版本写入兼容豁免：${exemption.error.message}`,
            );
          }
          const installed = await installBundleWithRecovery({
            manager,
            spec: FREE_MODEL_SPEC,
            options: {
              enabled: true,
              saveExact: true,
              expected: {
                name: FREE_MODEL_PACKAGE,
                version: FREE_MODEL_VERSION,
              },
            },
            entry: { name: FREE_MODEL_PACKAGE },
            version: { version: FREE_MODEL_VERSION },
            reload: requestDesktopHarnessReload,
            waitForPersistence: () =>
              waitForDesktopBundlePersistence(
                FREE_MODEL_PACKAGE,
                FREE_MODEL_VERSION,
              ),
            settingsSection: "our-free-model",
          });
          return {
            ...installed.result,
            status: freeModelBundleStatus(installed.bundles),
            verification: installed.verification,
            reloadScheduled: installed.reloadScheduled,
          };
        },
      };

      const checkModelAvailability = async () => {
        const catalogAnswer = await ctx.remote.session.modelCatalog();
        if (!catalogAnswer.ok) return { state: "unknown" };
        const count = catalogAnswer.value.groups.reduce(
          (total, group) => total + group.models.length,
          0,
        );
        if (count > 0) {
          return { state: "available", count };
        }

        const [providersAnswer, settingsAnswer] = await Promise.all([
          ctx.remote.llm.listConfigurableProviders(),
          ctx.remote.settings.describe(),
        ]);
        if (!providersAnswer.ok || !settingsAnswer.ok) {
          return { state: "unknown" };
        }
        const readPath = (value, path) => {
          let current = value;
          for (const segment of path ?? []) {
            if (
              current === null ||
              typeof current !== "object" ||
              Array.isArray(current)
            ) {
              return undefined;
            }
            current = current[segment];
          }
          return current;
        };
        const configuredCount = providersAnswer.value.reduce((total, provider) => {
          const namespace = settingsAnswer.value.namespaces.find(
            (item) => item.ns === provider.settingsNs,
          );
          const profile = readPath(namespace?.user, provider.settingsPath);
          return total + (Array.isArray(profile?.models) ? profile.models.length : 0);
        }, 0);
        if (configuredCount > 0) {
          return { state: "available", count: configuredCount };
        }
        if (catalogAnswer.value.failures.length === 0) {
          return { state: "empty" };
        }
        return { state: "unknown" };
      };

      const subscribeModelChanges = (listener) => {
        const disposers = [
          ctx.remote.$on("settings/document-updated", listener),
          ctx.remote.$on("credentials/record-updated", listener),
          ctx.remote.$on("credentials/reference-updated", listener),
          ctx.remote.$on("llm/adapters-updated", listener),
          ctx.on("connection/reset", listener),
        ];
        return () => {
          for (const dispose of disposers) dispose();
        };
      };

        ctx.slots.inject("main", () =>
          ctx.slots.inject("sidebar.panellist", function* () {
            yield ctx.slots.register(
              {
                name: "main",
                key: PANEL_ID_MARKET,
                inject: () => ({
                  market: marketFace,
                  openPanel: (id) => ctx.layout.selectPanel(id),
                  startTask: (prompt) => {
                    const sessions = ctx.get("sessions");
                    const conversation = ctx.get("conversation");
                    const current = Object.values(
                      sessions?.list?.getSnapshot()?.byId ?? {},
                    ).find((row) => (row.retainedBy?.mainView ?? 0) > 0);
                    const binding =
                      current?.id && typeof sessions?.binding === "function"
                        ? sessions.binding(current.id)
                        : undefined;
                    if (!binding || !conversation?.input) {
                      throw new Error("输入区尚未就绪，请稍后重试");
                    }
                    const result = conversation.input.requestDraftInitialization(
                      binding,
                      { prompt, whenDraftExists: "append" },
                    );
                    if (result === "blocked") {
                      throw new Error("输入区忙，请稍后重试");
                    }
                  },
                }),
              },
              function CoreAgentPluginFallbackPage({ market, openPanel, startTask }) {
                useEffect(() => {
                  openPanel("plugins");
                }, [openPanel]);
                return jsx(PluginMarketPage, {
                  market,
                  openPanel,
                  startTask,
                });
              },
            );
        }),
      );

      // The merged Plugins page is the native DSH manager, which owns the
      // installed bundles and every built-in configuration page. CoreAgent
      // contributes its community catalogue as additional tabs instead of
      // replacing that page with a second, thinner list.
      ctx.slots.inject("plugins.tab", function* () {
        yield ctx.slots.register(
          {
            name: "plugins.tab",
            id: "coreagent-discover",
            order: 20,
            label: () => "发现",
            inject: () => ({ market: marketFace, openPanel }),
          },
          CoreAgentDiscoverTab,
        );
      });

      ctx.slots.inject("settings.notice", () =>
        ctx.slots.inject("shell.overlay", function* () {
          yield ctx.slots.register(
            {
              name: "settings.section",
              id: "free-search",
              order: 22,
              label: () => "搜索引擎",
              inject: () => ({ openPanel }),
            },
            FreeSearchSettings,
          );
          yield ctx.slots.register(
            {
              name: "settings.section",
              id: "local-model",
              order: 23,
              label: () => "本地模型",
            },
            LocalModelAutoConfig,
          );
          yield ctx.slots.register(
            {
              name: "settings.notice",
              inject: () => ({
                openPanel: (id) => openPanel(id),
              }),
            },
            SettingsBridge,
          );
          yield ctx.slots.register(
            {
              name: "shell.overlay",
              id: "coreagent-model-reminder",
              order: 30,
              inject: () => ({
                check: checkModelAvailability,
                subscribe: subscribeModelChanges,
                openSettings: (sectionId) =>
                  openSettingsFromShell(sectionId),
              }),
            },
            ModelReminder,
          );
          yield ctx.slots.register(
            {
              name: "shell.overlay",
              id: "coreagent-global-styles",
              order: 1,
            },
            function CoreAgentGlobalStyles() {
              return jsx(CoreAgentStyles, {});
            },
          );
          yield ctx.slots.register(
            {
              name: "shell.overlay",
              id: "coreagent-provider-model-pane-host",
              order: 31,
            },
            function ProviderModelPaneHost() {
              return null;
            },
          );
        }),
      );

      ctx.slots.inject("conversation.input.model.options", () =>
        ctx.slots.register(
          {
            name: "conversation.input.model.options",
            id: "coreagent-provider-models-option",
            order: 80,
          },
          function ProviderModelsOption({ openPane }) {
            return jsx("button", {
              type: "button",
              role: "menuitem",
              className: "ca-model-provider-entry",
              "data-model-menu-pane": "coreagent-provider-models",
              onClick: () =>
                openPane({
                  key: "coreagent-provider-models",
                  title: "按供应商选择模型",
                }),
            }, [
              jsx(Icon, { key: "icon", kind: "sliders", size: 14 }),
              jsx("span", { key: "label", children: "按供应商选择模型" }),
            ]);
          },
        ),
      );

      ctx.slots.inject("conversation.input.model.pane", () =>
        ctx.slots.register(
          {
            name: "conversation.input.model.pane",
            key: "coreagent-provider-models",
            inject: (sessionId) => {
              const resolver = ctx.get("modelDirectories");
              if (!resolver) throw new Error("模型目录服务尚未就绪");
              const directory = resolver.directoryFor(sessionId);
              return {
                directory: directory.store,
                select: (selection) => directory.select(selection),
              };
            },
          },
          ProviderModelPane,
        ),
      );

      ctx.slots.inject("sidebar.brand.mark", () =>
        ctx.slots.inject("sidebar.brand.name", () =>
          ctx.slots.inject("conversation.hero.brand.mark", function* () {
            yield ctx.slots.register(
              { name: "sidebar.brand.mark" },
              () => jsx(CoreAgentMark, { size: 24, surface: "sidebar" }),
            );
            yield ctx.slots.register(
              { name: "sidebar.brand.name" },
              CoreAgentName,
            );
            yield ctx.slots.register(
              { name: "conversation.hero.brand.mark" },
              ({ size, className }) =>
                jsx(CoreAgentMark, { size, className, surface: "hero" }),
            );
          }),
        ),
      );
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.__testing = {
      marketIndexes: MARKET_INDEXES,
      ensurePluginMarketSources,
      searchPluginMarket,
      assertPluginInstallOutcome,
      verifyPluginBundleResult,
      pluginState,
      readPluginDetail,
      markdownPluginImages,
      pluginDetailImageUrl,
      marketEntryOrigin,
      marketEntryInstalled,
      freeModelBundleStatus,
      installBundleWithRecovery,
      isPersistedBundle,
      skillsListRequest,
      attachExpertPersonaForSession,
      connectorSelectionAction,
    };
    return module.exports;
  },
});
