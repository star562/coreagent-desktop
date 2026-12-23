# CoreAgent Desktop 项目知识

## 产品与技术路线

- 产品名与平台品牌统一为 `CoreAgent`，中文优先。
- 路线为 DSH-first：聊天、会话、工作区、插件、技能和模型配置直接使用官方
  DSH Harness，不维护平行界面或第二套模型编辑器。
- Electron 只负责桌面窗口、私有 Runtime、数据隔离、品牌、兼容治理、打包与
  企业安全边界。
- 固定上游 `@deepseek-ai/dsh@0.2.3-alpha.2`，通过 Cordis Patch、Client Slot
  和本地 Bundle 扩展，不修改 DSH 源码。

## 当前界面与品牌

- 首页直接加载中文 DSH Harness，不再进入 CoreAgent 自建任务/Runtime 控制台。
- 上游“内测声明”通过受控 Onboarding 配置隐藏，正常模式和安全恢复路径均验收。
- 浅色和深色主题分别使用 `CoreAgent-Light-v2.png` 与
  `CoreAgent-Dark-v2.png`。
- 模型名称、模型 ID、API 地址和 API Key 统一在 `设置 > 模型` 配置；聊天端
  只选择已经配置的模型。
- 最新界面要求精简导航：不注册“能力中心”，侧栏通过全局样式隐藏 DSH 的重复
  “更多”菜单，`conversation.input.dock` 不再注册快捷任务。旧组件代码可以保留，
  但必须保持不可达，验收时断言这些入口在 DOM 中不可见。
- 左侧“插件市场”通过官方 `remote.pluginMarket` 搜索。桌面端固定依赖
  `dsh-plugin-catalog@2026.1214.34946`，主进程 `PluginCatalogServer` 在
  `127.0.0.1` 临时端口发布 `/coreagent/plugin-catalog/index.json`，渲染端经
  `getPluginCatalogIndexUrl()` IPC 获取当前 URL。默认“社区市场”优先本地快照，
  失败后才回退远程社区源和
  `https://unpkg.com/dsh-plugin-catalog@2026.1214.34946/index.json`，详情读取和
  安装沿用本次搜索成功的索引。`ensurePluginMarketSources()` 会清理上次启动遗留
  的回环地址、补充当前地址，并保留用户自定义索引。安装前展示包名、作者、版本、
  Registry、来源和兼容性。
  安装通过 CoreAgent 内置 `pnpm add --save-exact --ignore-scripts
  --ignore-workspace` 写入当前 Profile，不依赖系统 pnpm，也不会误识别父级源码
  workspace；随后用官方 `pluginManager.listBundles()` 复核版本、启用状态和运行
  入口，不能只凭按钮或安装器返回值宣称成功。官方
  `pluginManager.installBundle()` 仍保留为运行环境缺少桌面桥接时的后备路径。
- 插件卡和技能卡均显示“已安装”标记。插件详情提取 README Markdown 截图：
  相对路径经 `api/plugin-market/detail-file`，外部图片只允许无凭据 HTTPS 并
  设置 `no-referrer`；最多展示 8 张并支持大图预览。
- DSH 0.2.3 的 `pluginMarket.readEntryDetail()` 必须传五个参数：
  索引 URL、包名、版本、语言、`{ refresh: false }`。少传第四或第五个参数会
  使详情读取失败。
- 左侧“技能”通过当前会话的官方 `remote.skills.list({ sessionId })` 读取。
  页面提供精选/全部卡片、来源筛选、排序、搜索、上传和创建。上传支持文件夹、
  单个 `SKILL.md` 与 ZIP，保存到 `<DSH_HOME>/skills`；创建标准 `SKILL.md`
  后经官方注册表刷新。当前没有默认接入第三方 `dsh-skills-manager`，不能对外
  声称已完成该插件集成。
- 技能页工具栏提供“技能市场”弹窗。主进程 `SkillMarketService` 聚合
  `clawhub.ai/api/v1/skills|search|download` 与
  `skills.sh/api/search|download`，搜索结果按下载量或安装量降序。ClawHub ZIP
  下载到临时目录后交给 `SkillLibrary.import()`；skills.sh 的 `{files}` 清单
  先逐项校验相对路径、文件数、展开体积，再写成临时目录并复用同一个导入器。
  禁止执行第三方安装脚本，同名技能不覆盖，安装后重新读取 DSH 技能注册表。
- 自动化任务继续使用官方 `schedules` 面板，不再依赖能力中心中转。
- `@ebony-vinyl/dsh-our-free-model@2.9.2` 是正常模式默认 Bundle，首次启动直接
  写入隔离 Profile；设置中移除 CoreAgent 自定义“免费模型”入口，只保留该包
  提供的原生 `Our Free Model` 页面。默认安装必须复核依赖、Bundle 启用列表、
  包目录、精确版本和运行入口，不自动启用 LAN、读取系统凭据或切换模型。该包
  依赖较重，桌面安装上限为 10 分钟。真实 Electron 验收会打开上游原生页面，
  截图位于 `.tmp/coreagent-free-models-native.png`。
- 关闭窗口和应用退出统一经过 `ExitCoordinator`，显示中文确认框；取消时保留
  Runtime，确认后只执行一次 `controller.shutdown()` 再退出。自动化可通过
  `CORECONA_CAPTURE=1` 或 `CORECONA_SKIP_EXIT_CONFIRMATION=1` 跳过。
- 模型提醒先读取 `session.modelCatalog()`；实时目录为空时再检查
  `llm.listConfigurableProviders()` 与 `settings.describe()` 中的已保存模型。
  连续两次确认空调才弹出，存在模型或检测失败时保持静默。
- Electron 页面加载后会安装标题观察器，持续把 `document.title` 和窗口标题
  保持为 `CoreAgent`，避免被 DSH 上游页面回写。

## Runtime 与数据边界

- Runtime 进程使用项目内 `vendor/node`（asar 包内为 Electron-as-node），DSH 只从
  应用依赖图解析，不依赖 PATH 中的全局 `dsh` 或全局 Node。
- 子进程 PATH 的固定顺序是：`vendor/pnpm/bin` 最前、用户本机原 PATH
  居中、`vendor/node/bin` 最后兜底。这样真实 Node/npm 会覆盖内置 npm
  兼容 shim，而 DSH 插件管理器仍命中固定 `pnpm@9.15.0`。
- 打包脚本为 pnpm 生成专用启动封装，由它直接调用随包 Node，并仅在 pnpm
  子进程内设置私有 store/cache、registry 与 offline 参数；不要在 Runtime
  总环境注入 `npm_config_*`，否则终端里的真实 npm 会被覆盖 `.npmrc`。
- 打包版从 Finder 启动且当前 PATH 无 npm 时，会以无交互方式读取用户 login
  shell 的 PATH；只在 npm 缺失时探测，并与首屏加载并行，成功前不得创建
  Runtime。
- 开发数据目录为 `CoreAgent-Dev`，打包版为系统用户数据目录下的 `CoreAgent`。
- 默认仅监听 `127.0.0.1`，一次性认证 token 仅由 Electron 主进程持有，加载后从
  窗口 URL 清除。
- 启动前清理继承的 `DSH_*` 和常见凭据环境变量，并向 Runtime 设置
  `DSH_TELEMETRY_DISABLED=1` 与 `DSH_PERMISSION_MODE=workspace-write`。
- 现有 DSH Home 只做指纹比对，不迁移、不覆盖、不混用凭据。
- DSH 0.2.3 的持久化设置位于
  `profiles/coreagent-p0/cordis.patch.yml`；根目录 `settings.yaml` 仅作为旧版
  一次性导入格式。CoreAgent 直接维护当前 Profile Patch，并在每次启动时保留
  用户已有条目、注释和模型配置。

## Electron 安全

- `contextIsolation: true`、`sandbox: true`、`nodeIntegration: false`，并挂载
  `dist-electron/preload.cjs`。IPC 同时校验发送窗口身份与启动页/当前 Runtime
  Origin；缺失 preload 会导致技能导入和创建按钮显示“桌面服务不可用”。
- 禁止 webview、弹窗和离开 Runtime Origin 的导航；外链交给系统浏览器。
- 浏览器权限默认拒绝，只允许受信 Runtime Origin 的剪贴板写入。
- 打包版关闭 DevTools 和开发者快捷键。
- 自动化验收使用独立 `--user-data-dir` 与 `CoreAgent-Dev`，避免单实例锁冲突。

## 兼容与恢复

- `compatibility/manifest.json` 是 DSH 扩展契约，当前 `manifestVersion: 2`。
- 正常 Profile：`dsh-base -> dsh-web-app -> @coreagent/runtime-bundle`。
- 安全 Profile：`dsh-base -> dsh-web-app`，不加载任何 CoreAgent 扩展。
- 启动前校验 DSH/Web 版本、Runtime Node、Electron 主版本、Bundle 顺序、
  Patch Target、Client Slot、Remote Contract、Onboarding、Bundle
  `engines.dsh` 和扩展文件哈希。
- Slot 契约来源按上游模块拆分：`main` 检查 ui-layout，`conversation.*`
  检查 ui-conversation，其余检查 ui-sidebar。
- 扩展 Bundle 的 `package.json`、`cordis.patch.yml`、`dist/index.js`、
  `dist/client.js` 必须匹配 SHA-256；缺失、替换、符号链接或目录穿越都会阻止
  正常模式。
- `@0imzero/dsh-workspace-menu@2.1.0` 仍访问 Cordis 3 的 `ctx.root`。CoreAgent
  只对精确版本、`lib/index.js` 和固定源哈希应用
  `ctx[Symbol.for("cordis.root")]` 修补，目标哈希同样校验，并记录到
  `.coreagent/compatibility-patches.json`；源变化、未知版本和路径越界均拒绝。
- 正常模式失败时控制器自动尝试一次安全模式。只因 Bundle 损坏而恢复时，
  Onboarding 仍可在确认上游契约后安全写入，因此内测声明仍保持隐藏。
- 若 Onboarding 契约本身不可验证，安全模式不修改 Profile Patch，宁可显示
  上游通知也不盲写设置。
- `CORECONA_ALLOW_UNVERIFIED_DSH=1` 只能在开发环境绕过上游契约；
  Extension Bundle 完整性失败始终阻断正常模式。
- DSH Cordis 客户端运行时使用 `new Function` 动态加载插件，当前无法启用严格
  `script-src 'self'` CSP。不要用修改上游或移除插件机制来消除 Electron 开发
  警告；该风险作为发布前兼容项跟踪。

## 构建与验收

- `pnpm test`：构建与 42 个测试文件、285 个用例。
- `node --import tsx scripts/probe_ui_state.ts`：验证精简导航、设置分区、右侧栏
  “工作区文件”和“浏览器”入口，以及本地 HTTP 页面加载。
- `node --import tsx scripts/probe_workspace_preview.ts`：验证右侧栏打开
  DOCX、PPTX、XLSX、HTML 预览。
- `pnpm verify:office`：实测创建并重新读取 DOCX、PPTX、XLSX，再用内置
  LibreOffice Kit 渲染 PDF。当前开发机已通过；打包版仍未内置 primary Python
  runtime，不能把开发机通过等同于所有用户机器可用。
- `pnpm bundle:lock`：重新计算并写入扩展 Bundle 四个关键文件哈希。
- `pnpm capture:ui`：开发版正常模式真实 Electron 验收。
- 正常模式验收覆盖精简导航、官方自动化任务、插件市场真实目录终态、技能
  上传/创建、技能市场搜索/来源切换/真实下载、技能调用策略以及 1440/1080
  内外层横向溢出。
- `CORECONA_TEST_MARKET_INSTALL=dsh-plan-note pnpm capture:ui` 会在隔离
  Home 中真实安装并复核 `dsh-plan-note@0.1.2`，同时断言卡片“已安装”标记。
- `CORECONA_TEST_MARKET_INSTALL=dsh-theme-jing-chiyang` 已验证
  `dsh-theme-jing-chiyang@1.3.0` 在无全局 pnpm 的打包版中可以真实安装。
- `CORECONA_TEST_MARKET_DETAIL=dsh-codinput pnpm capture:ui` 会验证
  `dsh-codinput@0.6.2` 的 README 截图实际加载，并打开大图预览。
- `pnpm capture:ui` 现已覆盖默认免费模型 Profile 校验、原生页面渲染、插件
  搜索、月下载量热门排序、已安装标记、自动化会话创建、技能对话创建与图标
  元数据，以及横向溢出检查。
- 打包版已在无全局 pnpm 的隔离 PATH 中验证 jsDelivr 超时后从 unpkg 备用源
  加载目录，详情打开并加载 6 张 README 截图，随后真实安装
  `dsh-plan-note@0.1.2` 并复核 Profile、版本和运行入口。
- `CORECONA_TEST_AGENT_PRESET=minimal pnpm capture:ui`：验证新版 DSH 的 minimal
  Agent 预设路径。
- `pnpm capture:ui:safe`：开发版显式安全模式验收。
- `pnpm package:mac`：生成未签名 macOS arm64 发行 ZIP、DMG 和 SHA256SUMS。
- `pnpm package:dmg`：从已验证 ZIP 单独重建 DMG。
- `pnpm capture:ui:packaged`：校验 ZIP 后依次跑正常模式、显式安全模式、
  Bundle 损坏拒绝/恢复页。
- `CORECONA_EXPECT_SAFE_MODE=1` 可期望“未请求安全模式但自动回退”的场景。
- `v0.0.2` 最终产物（2026-12-15）：
  `dist-packages/CoreAgent-mac-arm64.zip`，572,799,141 bytes，SHA-256
  `d30813d2d869369d40770ae32e682e5df23d86cc3fe116a2761812aed0877348`；
  `dist-packages/CoreAgent-mac-arm64.dmg`，419,221,302 bytes，SHA-256
  `bf06ed2fdf815e82f636f676cc2b7253c3dc63911ab34dd04e780a6a9a22f1fe`；
  `dist-packages/CoreAgent-win-x64-setup.exe`，580,588,276 bytes，SHA-256
  `21e54afdaa7c240cf87a81534e459f1677bd4b90ff98d11260650ee333715775`。
  `dist-packages/SHA256SUMS` 同时记录三件产物。
- `v0.0.3` 最终产物（2026-12-20）：
  `dist-packages/CoreAgent-mac-arm64.zip`，573,465,561 bytes，SHA-256
  `235b00b3095fe27f438a88ffc2e803dc0a82f619b01ed3ee2ed72be950db9d94`；
  `dist-packages/CoreAgent-mac-arm64.dmg`，419,543,452 bytes，SHA-256
  `65df728bc9de387967d73064931fd310739f8c8d8f3b699f76867c481e881e`；
  `dist-packages/CoreAgent-win-x64-setup.exe`，581,297,214 bytes，SHA-256
  `24631e256bbd7dd1c5d8b985675fbc0ee68484e9d1ed2c685ac658423bb76815`。
  `dist-packages/SHA256SUMS` 同时记录三件产物。
- `v0.0.3` 修复 CoreAgent 管理的 MCP 连通器全部以 `toolLoading: "eager"`
  注入模型请求的问题，统一改为 DSH 原生 `on-demand`；每个连通器只暴露
  `mcp__<server>__load_tools`，避免 593 个工具触发 Azure OpenAI 128 工具上限。
  同步根清单、工作区包、桌面包、运行期 Bundle、连接器和设置页版本，并把
  Electron 开发依赖与 `pnpm-lock.yaml` 固定为 `44.11.5`。
  `pnpm test` 42 个测试文件、286 个用例通过；`pnpm capture:ui:packaged`
  正常模式、安全模式、损坏 Bundle 恢复页验收通过；DMG `hdiutil verify`、
  ZIP/EXE 结构与 `SHA256SUMS` 校验通过。
- 当前 ZIP 已通过 `pnpm capture:ui:packaged` 的打包版正常模式、显式安全模式、
  损坏 Bundle 拒绝/恢复页验收；打包版 DOCX/PPTX/XLSX/HTML 预览和右侧栏
  浏览器探针也通过。旧全局-store Profile 副本已真实迁移到 CoreAgent 私有 store，
  随后安装
  `@ebony-vinyl/dsh-our-free-model@2.9.2` 并通过原生设置页验收；
  在移除开发机全局 pnpm 的 PATH 后，发行 ZIP 内真实安装
  `dsh-plan-note@0.1.2` 与 `dsh-theme-jing-chiyang@1.3.0` 成功；jsDelivr
  超时后的 unpkg 目录回退、详情截图和真实安装也通过；DMG 已通过
  `hdiutil verify`。
- 2026-12-15 真机探针验证随包目录 8248 个插件、HTTP 200，插件页首屏约 1.7 秒，
  首次文本搜索因构建 MiniSearch 约 1.8-2.3 秒，第二次搜索约 0.75 秒。
- 2026-12-15 工作区预览探针通过：右侧栏原生“工作区文件”可打开 DOCX、PPTX、
  XLSX、HTML 预览；右侧栏原生“浏览器”可加载本地 HTTP 页面。左侧底部不注册
  “文件/浏览器”按钮，避免与右侧栏入口重复。

## 发布前剩余项

- macOS Developer ID 签名与公证。
- Windows x64 安装包与真实 Runtime 验证。
- 第三方插件白名单、来源/哈希/签名和信任范围。
- 社区插件常驻策略与冲突矩阵见 `docs/PLUGIN_MATRIX.md`；当前只有
  `dsh-plugin-workspace-archive` 适合直接作为默认常驻候选。
- macOS Keychain / Windows Credential Manager 长期凭据托管。
- 更新包 HTTPS 来源、发布者签名、SHA-256、版本回滚保护。
- 企业策略、持久化审计、脱敏日志策略和可关闭遥测。
- 有效真实模型 API Key 下的聊天回复验收。

## 版本、发布与升级路线

- 用户于 2026-12-13 确认版本递增规则，2026-12-15 确认发布 `v0.0.2`，
  2026-12-20 确认发布 `v0.0.3`；对外版本已统一为 `0.0.3`（根清单、
  工作区包、桌面包、运行期 Bundle、连接器、设置页快照）。
- 当前继续保留 Agents Anywhere 和 `dsh-bridge-next`，不立即升级 DSH
  `0.3.0-rc.1`。等 Agents Anywhere 明确支持该版本后，再连同 DSH、Cordis、
  插件契约、模型目录、常驻 Bundle 和双平台安装包做整体升级与完整测试。
- `v0.0.2` 已同步包清单、运行期 Bundle、连接器版本和设置页 `appVersion` 读取；
  `v0.0.3` 继续同步全部版本来源并固定 Electron `44.11.5` 与锁文件。Electron
  安装包元数据直接使用桌面包版本，后续版本继续手工递增并核对一致性。
- 后续需要接入 GitHub Releases 自动更新：启动时自动检查，支持手动检查，
  默认使用最新稳定版；下载后可提示安装，但安装或重启必须由用户确认。
  更新过程要校验平台、架构、摘要和签名，失败时保留当前版本并支持回滚，
  不得破坏会话、模型配置、凭据、插件和工作区，也不得把开发者 Key 打进包。
- 长期需求和发布门禁记录在 `docs/ROADMAP.md`。Agents Anywhere 替换、DSH 升级和
  自动更新代码仍待后续用户确认后实施。
