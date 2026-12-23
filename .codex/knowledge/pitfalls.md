# CoreAgent Desktop 踩坑记录

## exFAT 与依赖安装

- 当前开发卷是 exFAT，pnpm/npm 创建硬链接会报 `ENOTSUP`。
- Node 官方 `node` npm 包不可靠，因此 Runtime Node 使用官方 tarball 解压到 `vendor/node`。
- exFAT 会生成大量 `._*` 影子文件，Git 已忽略，打包前仍需检查。

## macOS 沙箱与验证命令

- `tsx` CLI 在受限沙箱内会因无法创建 IPC socket 报 `listen EPERM`。
- 使用 `node --import tsx <script>` 可以绕过 tsx CLI 的 IPC socket。
- DSH Runtime 本身仍需在非沙箱环境启动；Electron GUI 验收同样需要非沙箱权限。
- 不能把沙箱中的 Runtime 启动失败误判为业务代码失败。
- 根目录调试脚本不能直接 import 工作区包名；使用 `debug_*.ts` 现有的相对源码
  导入，或先为根包声明 workspace 依赖。

## macOS 临时目录真实路径

- `mkdtempSync(tmpdir())` 在 macOS 常返回 `/var/folders/...`，而 `realpathSync`
  会规范化为 `/private/var/folders/...`。工作空间索引测试应比较真实路径，
  不能直接比较原始临时目录字符串。

## DeepSeek 凭据

- `coreagent-agent` 使用 `deepseek-official/deepseek-v4-flash`。
- 仅存在 `browser-session`/`grant` 记录不代表模型 API Key 已配置。
- 无 Key 时真实 ACP 会返回 `MISSING_CREDENTIAL`；不能把它误判为 ACP 协议失败。
- 模型 Key 保存到 `CoreAgent-Dev/.credentials.yaml` 的 `refs.DEEPSEEK_API_KEY`，
  文件权限必须为 `0600`；任何日志和 IPC 返回值都不得包含 Key。

## Connector 生命周期

- 启动阶段 transport 关闭和启动异常会同时出现；只允许 catch 路径记一次失败。
- 超时必须关闭 transport 并重启，不能只向调用方返回 timeout，否则旧进程会悬挂。
- 工具白名单必须在发现和调用两层同时生效。
- Windows 下的 Profile bundle 链接使用 `junction`，不能直接复用目录 symlink。

## Electron 单实例与打包版自动化

- macOS 上直接启动 `.app/Contents/MacOS` 可把实际应用交给 LaunchServices，
  用于等待的 shell 进程可能先 `exit 0`，留下仍在运行的 CoreAgent 实例。
- 残留实例会触发 `app.requestSingleInstanceLock()`，后续 Playwright
  `_electron.launch` 可能表现为 `TargetClosedError`；这不是 Playwright 调试参数
  或运行时依赖崩溃。
- 自动化必须传独立 `--user-data-dir`，同时隔离 `CORECONA_HOME`。这样即使
  用户已打开 CoreAgent，验收也不会因单实例锁提前退出。
- 判断失败时先查
  `ps -axo pid,ppid,stat,etime,command | rg CoreAgent`，再决定是否清理测试进程。

## Safe Mode Onboarding

- 兼容性失败进入安全模式后，不能无条件跳过 Onboarding 配置：否则上游“内测
  声明”会重新出现。
- 必须单独记录 `onboardingVerified`。其他契约失败但 Onboarding 仍匹配时，安全
  模式可以安全写入该字段；Onboarding 自身不匹配时必须停止修改设置。

## Extension Bundle 哈希

- 修改 Bundle 源码或构建结果后必须执行 `pnpm bundle:lock`，否则正常模式会按
  设计拒绝启动并进入安全模式。
- 哈希不匹配属于强制失败，不应被 `CORECONA_ALLOW_UNVERIFIED_DSH=1` 绕过。
- 兼容清单同时校验 Runtime Node、Electron 主版本和 Bundle 顺序，避免清单只做
  文档记录而真实启动栈漂移。

## DSH 0.2.3 设置持久化

- DSH 0.2.3 把 UI 设置写入 `profiles/<name>/cordis.patch.yml`；根目录
  `settings.yaml` 只是旧版一次性导入入口，导入后会被改名为
  `settings.yaml.imported`。
- Profile 初始化不能每次启动重写 `cordis.patch.yml` 为 `[]`。这个错误会让模型
  卡片显示“已保存”，但重启后回到适配器默认模型。
- CoreAgent 直接合并 `locale`、`ui-settings-general` 等 Profile Patch 条目，
  必须保留未知插件条目、注释和模型配置；解析失败时 fail closed。
- UI 持久化验收要同时检查“已保存”状态、Profile Patch 内容和 Electron 重启后
  的输入值，固定延时不足以证明写入完成。

## 模型目录与提醒

- `session.modelCatalog()` 为空不等于用户没有保存模型；DSH 可能在调用页尚未
  激活适配器时返回空实时目录。
- 必须再通过 `llm.listConfigurableProviders()` 与 `settings.describe()` 检查
  `llm-deepseek.config.models`。只有实时目录和持久配置都明确为空时才提示。
- 保存模型但没有 API Key 也不应重新弹“未配置模型”提示，凭据缺失由聊天发送
  路径处理。

## DSH 页面标题

- DSH 页面加载后会自行写回 `document.title = "DeepSeek Harness"`，只在
  `loadURL()` 后设置一次会被覆盖。
- Electron 主进程需在 DOM ready 后安装 `MutationObserver` 监听 `document.head`，
  持续恢复 CoreAgent 标题；仅拦截 `page-title-updated` 只能改原生窗口标题，
  不会阻止页面自己的 `document.title`。

## 技能调用字段

- 客户端 `remote.skills.list()` 返回的调用策略可能以扁平字段
  `skill.modelInvocable` / `skill.userInvocable` 到达，而服务端类型里也可能
  对应嵌套的 `skill.invocation.*`。
- 扩展 UI 必须同时兼容两种形态，否则所有技能都会错误显示为“不可调用”。
- 用户不可调用的技能只能查看，不能创建 `/skill ` 草稿；不要把“模型可调用”
  误写成“用户可调用”。

## 技能市场双源与安装

- ClawHub 热门接口和搜索接口返回结构不同：空搜索读取 `items`，关键词搜索读取
  `results`；不能只兼容其中一种，否则市场默认页或搜索结果会静默为空。
- skills.sh 只接受非空搜索词，空搜索不应请求该源；全部来源的空搜索展示
  ClawHub 热门即可。
- skills.sh 下载返回 `{ files: [{ path, contents }] }`，不是 ZIP。必须逐项拒绝
  绝对路径、反斜杠、空路径、`.`/`..`、超过 1000 个文件和展开后超过 32 MB 的
  内容，再写入 0700 临时目录并复用 `SkillLibrary.import()`。
- ClawHub ZIP 仍要经过现有 ZIP 路径穿越、符号链接、文件数、大小和同名冲突
  防护。两个来源都不能执行第三方安装脚本。
- 技能安装完成后必须调用技能页刷新并从 DSH 官方注册表重新读取；只把按钮改成
  “已安装”不能证明技能已落盘或可被 Harness 使用。

## 插件市场异步状态

- 社区目录首次读取可能持续数秒，不能页面一可见就截图或判断空结果。
- 验收必须等待 `[data-market-plugin]`、`error` 或 `empty` 终态；技能页同样
  等待卡片、错误、空状态或无会话状态。
- 1080 宽度下页面重新挂载会再次发起目录请求，布局截图前必须再次等待终态。

## 插件目录超大索引超时

- `dsh-plugin-catalog/index.json` 约 5.9 MB；jsDelivr 在 DSH 的 15 秒超时窗口
  内可能只下载约 416 KB，错误表现为
  `Could not fetch ...: The operation was aborted due to timeout`，不是空目录。
- 不能只增加自动重试次数，重试同一条慢 CDN 请求通常仍会超时。当前保留
  jsDelivr 为主源，并补充固定版本 unpkg 备用源：
  `https://unpkg.com/dsh-plugin-catalog@2026.1129.29323/index.json`。
- 备用源必须在主源超时或失败后自动接管，后续 `readEntryDetail()` 与
  `pluginManager.installBundle()` 使用本次成功的索引，不能仍写死主源。
- 用 `listIndexes()` + `setIndexes()` 补充源时必须保留用户已有自定义索引；
  不能为了降级修复杂项把配置整体覆盖成 CoreAgent 默认值。
- 成功目录缓存 6 小时；详情包内图片 CDN 顺序使用
  `unpkg -> jsDelivr -> npmmirror`。
- 验收必须覆盖真实打包版和隔离 PATH 下的“主源超时 -> 备用源加载 -> 详情
  截图 -> 实际安装”，开发版 mock 通过不足以证明网络条件修复有效。

## Electron 打包依赖

- Electron 原生错误框可能只是生产依赖树缺包。`@agentclientprotocol/sdk` 与
  MCP SDK 都需要显式声明 `zod` 及其传递依赖。
- `electron-builder` 不能直接复用开发目录的 pnpm 软链；必须先
  `pnpm deploy --prod`，再把独立生产 `node_modules` 放入 Resources。
- 打包脚本必须在输出 ZIP 前用内置 Node 导入全部 CoreAgent Runtime 包，导入失败
  即拒绝产物。
- exFAT 会让大量小文件显著放大，macOS 分发优先输出单文件 ZIP，并同时生成
  `SHA256SUMS`。
- npm 的 pnpm 包只提供 `bin/pnpm.cjs`，不会像 `pnpm install` 那样自动创建
  `bin/pnpm` 链接。仅把 `vendor/pnpm/bin` 加到 PATH 仍会让图形应用里的
  `spawn("pnpm")` 报 ENOENT；打包时必须生成无扩展名可执行副本。
- 打包自检若保留 `process.env.PATH`，会悄悄使用开发机的全局 pnpm，即使内置
  pnpm 完全不可执行也会假通过。自检必须使用仅含 `vendor/node/bin` 与
  `vendor/pnpm/bin` 的隔离 PATH。
- CoreAgent Runtime Bundle 由 Profile 从应用包外部加载，不会继承开发 workspace
  的 hoist 依赖。Bundle 的直接服务端依赖必须同时进入桌面生产依赖图，例如
  `@deepseek-ai/dsh-tools`；否则发行版会报 `ERR_MODULE_NOT_FOUND`，DSH 只显示
  原生 `DeepSeek Harness` 页面和基础菜单。打包自检必须真实导入
  `plugins/coreagent-runtime/dist/index.js`，不能只导入 `@coreagent/*` 包。

## DSH Client Slot 与扩展 UI

- DSH 客户端脚本里 `require("react/jsx-runtime").jsx` 是底层签名
  `(type, props, key)`，第三个参数不是 children。扩展层若按 JSX 转译后的
  `(type, props, children)` 习惯调用，会得到存在但内容为空的 DOM 节点，构建
  和语法检查都不会报错。当前 Bundle 使用统一 shim，把第三参数放入
  `props.children` 后再交给 `runtimeJsx`。
- `sidebar.panellist`、keyed `main` 和 `conversation.input.dock` 属于不同上游
  包，兼容检查不能只按 `conversation.*` / 其他二分；`main` 必须检查
  ui-layout 的 client。
- 能力中心页面使用内部滚动容器。只检查 `document.documentElement.scrollWidth`
  会漏掉 `width:100%` 加 padding 造成的内层裁切，必须同时比较
  `.ca-page-scroll.scrollWidth` 与 `clientWidth`，并给扩展 UI 明确
  `box-sizing: border-box`。
- 插件分类数量会随社区目录增长，使用单行横向滚动会在宽屏也截断分类且缺少
  可发现性；当前改为可换行布局。
- CSS Grid 中多个文本节点交给自动放置时容易落到错误列，出现说明文字竖排。
  卡片图标、标题、说明、箭头和页脚应显式声明 `grid-column/grid-row`。
- 隐藏侧栏“更多”只能屏蔽重复入口，不能一并移除仍需要的官方页面；自动化任务
  必须从 `schedules` 原生面板进入，验收不要继续依赖已隐藏的能力中心。

## 设置分区与免费模型

- `settings.section` 必须注册在 DSH Settings Shell 的 Slot 上；组件通过
  `inject` 获取数据，不能在扩展模块顶层直接调用 `ctx.remote`。
- 免费模型安装不能只看 `installBundle()` 返回值。官方管理器可能返回
  `restart-required`，必须再调用 `listBundles()` 校验包版本、安装、启用和
  运行入口；加载异常要显示“加载异常”而不是“已安装”。
- `dsh-our-free-model` 的 peer 范围不覆盖 CoreAgent 固定的 DSH
  0.2.3-alpha.2，因此默认安装要写入精确兼容 override，但仍不自动切换模型。
- `@ebony-vinyl/dsh-our-free-model@2.9.2` 是正常模式默认安装项；设置中不要再
  注册 CoreAgent 自定义“免费模型”入口，只显示该 Bundle 提供的原生页面。
- 免费模型页面必须同时提示提示词留存、凭据、LAN 中继和默认模型风险；不得
  自动读取系统凭据、开放局域网或修改当前默认模型。
- `@ebony-vinyl/dsh-our-free-model@2.9.2` 会带入大量 DSH 传递依赖，180 秒在慢
  网络下可能只完成部分依赖链接。免费模型安装使用 600 秒上限；超时错误要保留
  pnpm 输出尾部，避免把网络超时误报为插件入口失败。

## 插件安装与 Cordis 4.2

- `spawn("pnpm")` 在 GUI 中可能因 PATH 不含内置 pnpm 报 `ENOENT`。插件安装必须
  直接调用 `vendor/pnpm/bin/pnpm`，并为子进程构造只含内置 Node/pnpm 的 PATH。
- 安装参数使用 `--save-exact --ignore-scripts --ignore-workspace`；不能执行
  第三方生命周期脚本。开发数据和测试 Home 可能位于 CoreAgent 源码仓库内，
  缺少 `--ignore-workspace` 时 pnpm 会误用父级 workspace 和开发机全局 store，
  报 `ERR_PNPM_UNEXPECTED_STORE`。pnpm 成功后仍要校验包清单、精确版本、
  DSH Bundle 入口、Profile 依赖和启用列表。
- `--ignore-workspace` 不能迁移已经绑定到全局 store 的 `.modules.yaml`。旧
  Profile 需要读取 `node_modules/.modules.yaml` 的 `storeDir`，在 Profile 内
  的影子目录去掉私有 `@coreagent/runtime-bundle` 文件依赖后重装、显式绑定
  `<CoreAgent Home>/pnpm-home/store/v3`，校验已有依赖和目标任务包，再原子替换
  `node_modules`/`pnpm-lock.yaml`。失败时不得改动原依赖树；成功后重新创建
  Runtime Bundle 符号链接。
- `@0imzero/dsh-workspace-menu@2.1.0` 的真实报错是
  `cannot get property "root" without inject`。只固定修补该版本已知文件的
  `ctx.root`，并在源/目标哈希变化时 fail closed；不要泛化修改所有社区插件。
- 插件安装会触发受控 Runtime 重载。未配置模型时，重载后出现的模型提醒是正确
  行为；自动化必须先关闭提醒再继续页面操作，不能为了测试而关闭产品提醒。
- DSH 重启会恢复上次打开的设置分区，自动化点击“模型”后必须等待模型页正文出现，
  不能只以导航按钮 click 成功作为切换完成。

## 退出协调器测试时序

- 退出确认是异步的。调用 `requestExit()` 后，在确认 Promise 返回前状态应为
  `confirming`，不是 `shutting-down`。
- 测试应先断言确认阶段，再放行确认 Promise，然后断言状态变为
  `shutting-down` 且 `shutdown()` 只调用一次。

## 打包版品牌与启动

- CoreAgent 客户端 Bundle 不能在顶层 `inject` 一个尚未挂载的 Remote Service。
  `remote.expertPersona` 缺失时整个客户端层会 pending，外层仍显示 CoreAgent
  标题，但内容会退回裸 DSH 界面。Remote 应单独挂载，失败只记录日志。
- 自动回退到 `coreagent-safe` 会把官方 DSH 页面当作成功启动；用户看到的平台名、
  Logo 和菜单都会错误。生产启动必须 fail closed，并显示 CoreAgent 错误页。
- `syncProfilePeerDependencies()` 不能删除整个 `node_modules` 后再尝试修复。
  失败安装会留下只剩两个本地链接的 Profile。重装前应移动整棵依赖树并快照
  manifest/lockfile，成功后清理，失败时完整恢复。
- pnpm 会把 `file:` 依赖当作普通依赖重新链接。Profile 重装前必须从临时
  dependencies 中移除 `@coreagent/runtime-bundle` 和
  `@agents-anywhere/dsh-bridge-next`，完成后显式恢复两个本地符号链接；否则
  打包版 Runtime 会找不到品牌与桥接 Bundle。
- 常驻 Bridge 的 peer 范围不覆盖 DSH 0.2.3-alpha.2。精确
  `package@version -> dshVersion` 必须写入 Profile 的 `compatibility.json`，
  否则 DSH 会静默跳过 Bridge，客户端品牌层不会加载。
- 新隔离 Home 不一定已有 `workspace`。Runtime 子进程的 `cwd` 不存在时，Node
  报的是误导性的 `spawn ENOENT`；启动前必须创建 `launch.cwd`。
- 开发版启动通过不能代表 DMG 可交付。打包前必须构建、校验 DMG，并真实启动
  DMG 内的 App，断言 CoreAgent 标题、至少两个品牌节点、完整菜单及
  `Our Free Model` 设置存在。

## 连接器 OAuth 与 composer slot（2026-12-05 补充）

- MCP 动态注册（RFC 7591）的 redirect_uri 白名单因服务方而异：135editor
  只接受 `http://localhost:<port>/callback`，拒绝 `127.0.0.1` 与
  `workbuddy://` 模板。loopback 授权默认用 localhost，被拒时互换
  localhost/127.0.0.1 重试一次，再走自定义 scheme 模板兜底。
- 服务方把路径级 `/.well-known/oauth-protected-resource/<path>` 挂 404、
  根路径元数据以 `application/octet-stream` 发布是常见组合；发现逻辑要
  回退根路径并按正文解析 JSON，不看 Content-Type。
- 等待浏览器授权期间宿主 mcp-client 必然报裸 401 startup 错误；目录状态
  为 authorization-required 时不要把它显示成 lastError，否则用户读作
  「授权失败」。
- ima（ima.qq.com/mcp）无 WWW-Authenticate、无 well-known 元数据，属纯
  令牌型；正确动作是自动打开官方网页端 + 保留令牌表单，不要伪造授权页。
- 宿主每个 slot entry 包在 SlotErrorBoundary 里，渲染抛错会 abdicate 整个
  entry（整行 chip 永久消失）。共享面板组件切换 kind 时必须 key 重挂或
  同步重置状态，避免旧列表数据走新渲染器（skill 无 id 撞 connector 渲染器
  的 `entry.id.length` 即崩）。

## 单流程 OAuth 与 composer 去重（2026-12-05 晚补充）

- 打包版 DSH Runtime 自带原生 MCP OAuth（401 自动发起、自己的 loopback 与
  client_id，consent URL 写进 `connector-status.json`）。electron armory 再
  起第二条流程会互相竞争：用户完成一个页面，另一个永远等待，表现为「授权
  成功但没连通」。契约：oauth 连接器的 OAuth 归 host；electron 仅在
  `connector-status.json` 顶层 `oauthSupported:false`（或旧 runtime 无标志
  且裸 401 failed）时回退 armory；host 支持但 URL 慢于等待窗口时交给 UI
  watcher，不得另起流程。
- 旧 build  persist 的 electron 标记（hostOAuth/authorizationSessionId/
  authorizationUrl）描述的是已死进程的 loopback。migrateInstalled 必须清除
  陈旧标记并对 oauth 行重新武装 oauthCredentialKey+authorizeOnActivate；
  runtime 的「已注册则跳过」分支要比较 oauthCredentialKey 变化，否则补 key
  后 host 仍停留在无 oauth 配置的旧注册上。
- composer 的专家/技能/连接器三 chip 已按用户要求移除（与 dsh-armory 的
  `conversation.input.right` 快捷菜单重复）。回归脚本
  `scripts/verify_composer_dedupe.ts` 断言 chips 恒 0 且输入框可用；
  `scripts/verify_single_oauth_flow.ts` 断言安装 oauth 连接器后无 electron
  会话标记且 host https consent URL 出现。新隔离 home 不装 dsh-armory，
  快捷菜单只在用户已装 armory 的 profile 出现。
- 用户可能正从旧挂载卷（/Volumes/CoreAgent Installer N）运行 App；验证新
  DMG 时只 attach 新卷（会顺延命名），不要 detach 用户正在使用的卷。
- 用户最终决策（2026-12-05 晚）：专家/技能/连接器界面统一交给常驻
  dsh-armory@2.5.19（npm 可得），原生三页注册移除；armory 侧栏入口硬编码
  「大肥鱼军械库」，无配置钩子，brand.js 用 MutationObserver 改名 overlay
  （nav 内文本节点 + aria-label/title）改为「专家·技能·连接器」。armory
  主面板 id 为 `mcp-manager`，须在主进程面板允许集内。原生页移除后
  connector-catalog 的启动迁移必须由 main.ts 主动触发一次 list()。

## 打包复验脚本的三个坑（2026-12-05 深夜补充）

- `authorizeOnActivate` 是一次性标记：runtime 发起授权后即从
  connectors.json 删除（index.ts 的 sweep）。验证脚本不能要求「标记仍在
  且 consent URL 已出现」同时成立；host consent URL 出现本身就证明标记曾
  被武装。断言改为：oauthCredentialKey 存在 + 陈旧标记清除 +（曾观察到
  标记 或 host URL 已发布）。
- consent URL 的 loopback 回调在 query 里是 percent-encoded 的
  （`redirect_uri=http%3A%2F%2F127.0.0.1%3A<port>%2Fmcp%2Foauth%2Fcallback%2F<hex>`），
  直接 `includes("/oauth/")` 永远匹配不到。用 `new URL()` 取 redirect_uri
  再解析 pathname 校验 `/mcp/oauth/callback/<hex>`。
- 冷启动复验偶发 pnpm install 卡死（网络抖动），300s 启动窗口超时但应用
  本身无 bug。`verify_single_oauth_flow.ts` 支持 `CORECONA_VERIFY_HOME`
  复用已装好的 home（种子行每次重写），warm start 几十秒内完成。
- 验证 App 退出后可能遗留孤儿孙进程（如 dsh-bridge-next 的
  `uv cache prune`，ppid=1），其可执行文件在 DMG 卷上 → hdiutil detach
  报「资源忙」。先 ps 定位并 kill 该孤儿再 eject；只处理自己验证启动的
  进程，不动用户卷。

## Agents Anywhere 启动失败：README 被噪声过滤器误删（2026-12-05 深夜）

- 症状：bridge 日志反复 `hatchling ... OSError: Readme file does not exist:
  README.md`，uv editable build 失败 → process exited(1)。根因：
  `scripts/package_desktop.mjs` 的 electron-builder files 白名单含
  `!**/README*`，把 `plugins/dsh-bridge-next/lib/bundled-connector/README.md`
  当文档噪声删掉；但它是 pyproject `readme` 字段指向的**构建原料**。
- 修复：打包后 `restoreBridgeConnectorReadme()` 显式恢复该文件（post-pack
  步骤，先于 verifyPackagedRuntime），并在 verifyPackagedRuntime 里断言
  存在。不要依赖 electron-builder files 的「再包含」语义（排除全局生效）。
- bridge 的 stateRoot 固定在真实用户 home（`~/.agents-anywhere/dsh-bridge-next`），
  与 CORECONA_HOME 无关；`materializeConnectorProject` 按源码 payload _digest
  复用已解压副本（complete() 只看 pyproject+connector）。因此给已解压目录
  补 README.md 可立即救活旧包；新包 payload 含 README → digest 变化 → 新副本。
- 用户实际运行的挂载卷会随时间变化（本次是 Installer 6，profile 内
  `node_modules/@agents-anywhere/dsh-bridge-next` 是指向该卷的 symlink）。
  判断「用户的卷」要看 profile symlink 指向，不要信旧交接里的卷号。

## Agents Anywhere「还没有配置 Runtime」与 DSH 能力空集（2026-12-06）

- 文案定位：网页端 `noConfiguredRuntimes` = 「还没有配置 Runtime。」，判定式是
  `runtimes.filter(r => r.configured)`；`runtimes` 来自云端
  `GET /api/v2/connectors/{id}/runtimes`，是**服务端持久记录**，不是 connector
  内存里的 supervisor entry。配对只建设备，不建 runtime 记录；必须在设备页
  「可添加」里点 DSH 的「快速添加 / 配置并启动」（`createConnectorRuntime` +
  `putConnectorRuntimeConfig` + `setConnectorRuntimeActive`）。插件自身从不调用
  这些接口，上游设计如此。
- 真正的设备侧缺陷：`connector/runtimes/dsh/discovery.py` 的 `discover()` 只返回
  `_static_metadata()`，不含 `runtimeCapabilities`；而 `DshProvider.discover()`
  用 `dsh_capabilities(metadata.get("runtimeCapabilities"))` 算能力 → 全 False。
  `server/client.py::_publish_runtime_capabilities` 把它发成
  `protocol.capabilitiesUpdated`，云端于是认为 DSH 不支持发消息/模型目录/中断/
  命令/附件。Codex/Claude 的 discover() 返回静态全量能力，DSH 是唯一例外。
  修复：discover() 机会性调用同模块 probe()（已有 2s DISCOVERY_BUDGET 上限），
  成功则合并 metadata；失败/异常仍返回 available=configured=True 的静态结果，
  保证 DSH 关掉时设备列表不消失。附带收益：`_remember()` 拿到 agentPresetCatalog，
  配置对话框的「新会话默认模式」下拉不再为空。
- 时序假设不成立：日志里 bridge.connected(23:42:40.712) 早于
  connector startup complete(41.347) 与云端 lastDiscoveredAt(42:44.595)。
  JS `BridgeConnection` 用 watch+1s poll，rendezvous 一出现就注册。
- `dshHome` 未显式配置不是 bug：connector 子进程 env 以 `...process.env` 开头，
  继承 DSH runtime 进程的 `DSH_HOME`（controller.ts / path-policy 设为 paths.root），
  Python `dsh_home()` 回退读同一个 env，两侧一致。
- 排查手法：`/Applications/DSH NEXT.app` 的 app.asar 是 vendored 插件的上游原件，
  用 `@electron/asar` 抽出来 diff 可判断是否被本地改过（本次逐字节一致）。
  云端只读 GET（account.json 的 accessToken）能直接看设备/runtime 记录；
  网页端 chunk 里的 locale 与判定式能反推 UI 文案对应字段。
- 回归测试 `tests/aa-runtime-dsh-capabilities.test.ts` 用 stdlib python3 +
  sys.modules 桩加载真实 discovery/provider_config/server.capabilities，
  不需要 uv/venv/meshcall，也不碰用户 bridge。

## 打包后视觉验证的两个坑（2026-12-06）

- dsh-armory 升级后首启会弹「v2.5.19 的更新」changelog 模态（按钮「知道了」），
  全屏背板挡住看板，DOM 断言仍通过但截图只剩弹窗。
  `scripts/verify_armory_surface.ts` 已在看板截图前自动点掉该弹窗；
  以后给插件页做视觉验证先考虑「一次性弹窗」这类遮挡物。
- `dist-packages/SHA256SUMS` 由 `scripts/package_desktop.mjs` 在打包时生成，
  交接里说「没算哈希」时先 cat 它再 `shasum -a 256` 复核，避免重复劳动。

## 吸顶带露条与「用户的卷」再确认（2026-12-06 第二轮）

- Chromium 把 `position:sticky; top:0` 钉在**滚动容器 content-box 顶**，即扣掉
  容器 padding-top 之后的位置。给滚动页留 padding-top 16 再让带 sticky top:0，
  滚动后 0..16px 会露出下层卡片。修法：页 padding-top 归 0，把顶部留白全部
  移进吸顶带自己的 padding-top（静止态几何不变）。fixture 里用
  `scrollTop=300` 后 `elementFromPoint(x,4).closest(吸顶带)` 断言无露条。
- 用户可能直接从「我们挂的验证卷」启动应用：本轮 profile symlink 指向
  `/Volumes/CoreAgent Installer 7`（agent 探针挂的卷），pid 31612 用默认
  profile 跑在其上。detach 前必须 readlink profile symlink + 看占用进程；
  新包验证另挂 Installer 8，只 detach 自己新挂的卷。
- `package_dmg.mjs` 先写 `.CoreAgent-<pid>.tmp.dmg` 再 rm+rename 覆盖正式名：
  已挂载卷持有旧 inode，重打包不会弄坏正在运行的旧实例。
- AA 云端 runtime 管理域 REST 只认**用户账号 token**（connector 设备 token
  无权），所以自动登记落在 JS host `lib/index.js` 的 OnboardingManager，
  而不是 Python connector；payload 与网页 quick-add 逐条对齐
  （POST `{runtimeType,name,config:{},active:true}`、PUT config `{config}`、
  PUT active `{active}`）。证据 chunk 见 .tmp/aa-web/。

## Windows 跨平台打包（2026-12-06）

- electron-builder 的平台由 **CLI 旗标**决定（--win/--mac），config 里的
  win/nsis 段不会自动触发跨平台；漏旗标会走 host mac packager，且
  electronDist 缓存目录里只有 win zip 时报「corrupted Electron dist」。
- darwin 上 rcedit 走原生 app-builder（winPackager.js 的
  `process.platform === "darwin"` 分支），**不需要系统 wine**；
  electron-builder 仍会下载自带 wine-4.0.1-mac 包备用。
- 缓存命中：`~/Library/Caches/electron/<任意子目录>/electron-v<ver>-win32-x64.zip`
  即可被 findElectronCache 命中并作为 electronDist；npmmirror 的
  electron / node / electron-builder-binaries 三个镜像在国内都够快。
- 跨编译无法在 mac 上执行 node.exe/pnpm.cmd：verifyPackagedRuntime 对
  crossWin 只做「host node 跑模块图 smoke + win 启动器存在性」静态验证；
  真实 Windows 首启冒烟留给用户机器。
- staging 的平台决策一律跟 **target** 而非 process.platform：
  npm.cmd/pnpm.cmd 别名、node.exe 落位、Path 分隔符都按 targetPlatform。

## AA 云端 runtime 记录自动登记（2026-12-06）

- 管理域 REST（`/connectors/{id}/runtimes`、`/runtime-types`、POST runtimes、
  PUT `.../config` body `{config}`、PUT `.../active` body `{active}`）只认**用户账号
  token**（account.json 的 accessToken）；connector 设备 token 只覆盖 `/connector/*`
  与 `/pairing/*` 域。所以自动登记只能放 JS host（OnboardingManager），不能放
  Python connector。
- 契约来源：web.agents-anywhere.com 公开 chunk（API client 在 3j3qg95j8j2tf.js，
  quick-add 流程 rg() 在 2oei89bs3_6oo.js，命名模块 739225 在 3s4vr6hut9cr-.js）。
  快速添加 = 一次 POST `{runtimeType, name, config:{}, active:true}`；dsh 默认名
  硬编码 "DSH"、重名追加 " 2"；已 configured+active+running/starting 时零写请求。
- 钩子：startWithAccount / connect 的 waitOnline 成功之后（设备已云端上线、用户
  token 有效）；账号过期的设备凭据路径跳过；cloudRuntimeEnsured 幂等标志，
  失败只 log `onboarding.cloud_runtime_failed`，连接流程不等待。
- 测试坑：vite SSR transform 对这个预打包 ESM 报「Cannot split a chunk ...
  import.meta」，且 `@vite-ignore` 注释会被 esbuild 剥掉。解法：
  tests/fixtures/aa-cloud-runtime-driver.mjs 用原生 node 加载真实 bundle、
  打印 JSON 调用序列，测试文件只 spawn+断言（同 python 能力测试的风格）。

## Mac DMG 压缩与安装包体积差（2026-12-06）

- 三个安装包内容相同（解压约 1.26GB / 7.9 万文件），体积差纯来自压缩：
  win NSIS = LZMA solid（约 123MB）；mac zip = 逐文件 deflate（约 446MB）；
  DMG 取决于 UDIF 格式与 chunk 布局。
- UDIF 格式名易混：**ULFO = LZFSE**（偏速度、压缩率一般）、**ULMO = LZMA**
  （压缩率最高）、UDZO = zlib（默认 level 很弱，需 `-imagekey zlib-level=9`）。
  ULFO/ULMO 均需 macOS 10.15+。
- `hdiutil create -srcfolder` 的 chunk 表留大量对齐间隙（imageinfo 的
  `CUDIFEncoding-bytes-wasted`，实测 318MB）；再跑一次
  `hdiutil convert -format ULMO` 顺序重编码即可回收（603MB → 297MB，约 32s）。
  已固化为 scripts/package_dmg.mjs 的 create → convert 二次压实步骤。
- DMG 与 NSIS 的剩余差距（约 297MB vs 123MB）来自 UDIF 逐 chunk 压缩 +
  APFS 对 7.9 万文件的元数据开销，达不到 solid 压缩的跨文件去重率。
- 重写 SHA256SUMS 必须保留其它平台校验行（旧脚本只写 zip+dmg，会丢 win exe 行）。
- ditto -x -k 解压后 staging 根留 `__MACOSX` 残目录，create 前必须删，
  否则出现在安装器窗口里。
- hdiutil create/convert/imageinfo/attach 在沙箱内均报「设备未配置」，需提权运行。

## Win NSIS 打包时序与符号链接实体化（2026-12-06）

- 旧 win 流程在 electron-builder 首次运行就产出 NSIS exe，node_modules 回填在其后
  → 交付 exe 内 node_modules 为 0 条目（6 个 @coreagent/* 全缺），main.js 首个裸导入
  即崩。修复：`--dir` 出 win-unpacked → 注入+verify → `--prepackaged` 打 NSIS。
- isolated pnpm 符号链接树被 7za/NSIS 按「链接」存储，Windows 解包无法还原；
  scripts/stage_win_node_modules.mjs 按同一份 pinned 解析重排为无符号链接的 hoisted
  真实文件树（硬链接去重，786MB，2945 条依赖边 0 错配）。全量 dereference 会爆到
  4274MB，弃用。
- pnpm hoisted deploy 在 exFAT 工作区跨设备 reflink 失败、且脱离 lockfile 重新解析，弃用。
- tmpdir() 是 /var/folders 符号链接；realpathSync 后 store 基路径也要规范化，
  否则 relative 得到 `..` 丢光依赖边。
- SHA256SUMS：package_desktop 与 package_dmg 都必须保留其它平台校验行
  （旧 mac 分支只写单行，会丢 win 行）；已统一为「保留非本产物行」。

## 安装包裁剪边界与 Windows node 解析（2026-12-06 下午）

- win 启动报「could not resolve vendor/node/bin/node」与旧 DSH 安装无关：
  resolveLocalNodeBinary 候选漏了 `vendor/node/bin/node.exe`（win 实际落位）。
  已补候选 + tests/node-binary-resolution.test.ts。
- node_modules 是 electron-builder `--dir` 之后由脚本注入的，**files 白名单过滤
  不作用于注入树**；裁剪必须在注入后做（prunePackagedTree）。
- **.d.ts 不是开发文件**：DSH client-ui-settings 运行时读
  `lib/types/client/contract/slots.d.ts`，删掉即启动 ENOENT。裁剪只允许
  map/tsbuildinfo/README/CHANGELOG + 开发目录，且目录需过 isRuntimeReferenced
  保护（@opentelemetry/api 入口是 build/src）。
- 裁剪收益：win 52,728 → 36,722 文件、331MB → 241MB；mac DMG 297MB → 约 260MB。
  异平台组件（win 包里的 darwin uv/libreoffice kit）按 target 剔除。
- 安装慢的主因是 NSIS 逐文件释放 + Defender 逐文件扫描，与旧 DSH 无关；
  裁剪文件数是最有效杠杆，asar 不适用（子进程 node 读不了 asar）。

## Windows 图标白边与 iconutil 沙箱（2026-12-06）

- 用户反馈 Win 桌面快捷方式「四周留白」根因有三层：品牌源 PNG
  （CoreAgent-Dark-v2.png）是圆角方块贴在**不透明白底+蓝灰投影+外白边**上、无 alpha；
  旧 generate_app_icons.sh 的 ffmpeg `format=rgba` 只加不透明 alpha 通道、不去白底；
  package_desktop.mjs 把该 PNG 当 win.icon，app-builder 转出的 .ico **仅单帧 256**，
  白底被原样带进桌面/开始菜单图标。
- 修复：新增 scripts/prepare_icon_source.py（PIL+numpy，本机已装），按「低饱和亮色
  候选 + 边界连通域」去掉白底与投影，tight-crop 到内容包围盒再居中补透明边成方形，
  产出 512 PNG、mac iconset 与 16/24/32/48/64/128/256 多帧 .ico（<=48 用 32bpp BMP DIB，
  以上用 PNG 帧）；win.icon 改指 CoreAgent.ico。app-builder 对 .ico 原样接受不转换。
- 去底阈值要覆盖蓝灰投影（min>=60 且 max-min<=70），纯近白阈值会留下投影灰边；
  连通域限制保证内部浅色高光不被误删。缩放用预乘 alpha LANCZOS 避免透明边黑/白 fringe。
- **iconutil -c icns 在 Codex 沙箱内报「Invalid Iconset」**，连它自己 -c iconset 提取的
  目录回导都失败；提取正常、导入被拦。build:icons 需提权（非沙箱）运行，勿误判为资产损坏。
- 验收图在 .tmp/icon-margin/（before-after-256/small、new-ico-contact、new-icns-contact）。
  回归测试 tests/icon-assets.test.ts：静态契约 + 合成白底 fixture 跑 helper 断言
  多帧/四角 alpha0/无透明白边/撑满>=0.9；PIL 缺失时 skip。
- 应用内 UI logo（apps/desktop/public/CoreAgent-*.png）保持原白底不动，只改 build/ 图标产物；
  mac .icns 由白方块变为透明圆角（观感更好），是否重打 mac 包由 root 决定。

## 异平台名裁剪误删 DSH 跨平台依赖（2026-12-06）

- 瘦身规则「目录名含异平台 token 即删」在 mac 包删掉了
  `@deepseek-ai/dsh-win32-process`：名字带 win32 但被 dsh-subprocess-local /
  dsh-sandbox-windows-acl **全平台静态 import**。后果不是启动报错，而是
  subprocess/sandbox/shell/ptcRuntime/workflowEngine 服务链全部 pending，
  选工作区建会话时才报 `agent-preset/invalid: ... waiting for ...`，极易误判为
  profile 或网络问题。
- 修复：prune 的异平台名规则跳过 `@deepseek-ai` scope（.pnpm 条目名以
  `@deepseek-ai+` 开头、或路径含 `/@deepseek-ai/`）；esbuild/rollup 等真异平台
  二进制仍按名剔除。prune 抽到 scripts/prune_packaged_tree.mjs 便于单测
  （tests/package-prune.test.ts）。
- scope 保护不能一刀切：`libreoffice-kit-darwin-arm64` 这类「平台-架构」后缀的
  可选 kit 是按宿主懒加载的，win 包带上它白白 +46MB（241→288MB）。最终边界：
  deepseek scope 内仅 `-(darwin|win32)-(arm64|x64|ia32)` 后缀仍按异平台名剔除，
  其余异平台名包（dsh-win32-process 等静态引用helper）保留。
- 打包自检 verifyPackagedRuntime 增加 subprocess/sandbox 链检查：mac 隔离树真
  import，cross-win 只 require.resolve（win 树带 win 原生 prebuild，在 mac 宿主
  执行会因平台错而误报）；win hoisted 树没有 .pnpm，两种布局都要覆盖。
- 验证脚本教训：composer 的快速调用槽（conversation.input.right）只在选中工作区
  后挂载；verify_armory_surface.ts 需先点「选择工作区」选 CoreAgent，否则
  quickMenu=[] 误报 armory 未常驻。主进程 stdout/stderr 落盘 .tmp/app-stdout.log
  才能看到服务链根因（renderer toast 只给症状）。

## 跨平台打包缺目标平台原生可选依赖（2026-12-06）

- Windows 启动即 `Runtime exited unexpectedly (code=1)`，stderr 为
  `Cannot find module .../node-addon-require-builtin/build/napi/napi-v9-win32-x64-msvc/require_builtin.node`。
  根因：原生 addon 走 **optionalDependencies 按平台分发**（node-addon-require-builtin-win32-x64-msvc、
  @dataiku/uv-win32-x64、meshcall-router-win32-x64、@img/sharp-win32-x64、@vscode/ripgrep-win32-x64、
  @koromix/koffi-win32-x64、libreoffice-kit-win32-x64）。mac 上 `pnpm deploy` 只装 host(darwin) 可选依赖，
  cross-win 树因此缺全部 win32 原生包；报错里的 build/napi/... 只是缺包时的本地构建回退路径，非真缺文件。
- `pnpm deploy --config.supportedArchitectures.os[]=win32` **无效**（deploy 仍按 host 过滤），勿再试。
- 修复：scripts/package_desktop.mjs 新增 collectMissingTargetOptionals/augmentTargetOptionals：
  扫描已 stage 树里每个 manifest 的 optionalDependencies，挑出含目标平台 token 且缺失者，
  作为**直接依赖**写入临时项目 pnpm install（直接依赖不受平台过滤），再 dereference 拷回树顶
  （hoisted 布局向上解析可命中）。app 树与 bridge vendored 树各跑一次。
- bridge vendored 树源自 mac DSH NEXT asar，自带 darwin 原生；win 打包先对其跑
  prunePackagedTree(devArtifacts=false)（只按异平台名删，保留 opentelemetry build/src），再 augment。
- crossWin 自检增加对 win32 原生包 package.json 的 resolve（app 用 smokeRequire、bridge 用 bridgeRequire），
  缺包会在打包阶段失败而非用户启动时。
- 代价：win 包因补齐 win32 原生（libreoffice-kit/sharp/ripgrep/koffi/uv/meshcall）从 242MB 增到 298MB，属必要体积。

## NSIS 升级安装弹「CoreAgent 无法关闭」（2026-12-06）

- 症状：assisted 安装进度条中途弹「CoreAgent 无法关闭。请手动关闭它，然后单击重试以继续」。
  非包内容缺陷，是旧进程占用安装目录文件。
- 根因（app-builder-lib 24.13.3 模板两处）：
  1) `_CHECK_APP_RUNNING`（include/allowOnlyOneInstallerInstance.nsh）per-user 模式
     `taskkill /im CoreAgent.exe` 不带 /T，runtime 的 node.exe 子进程不被杀；
  2) `extractUsing7za`（include/extractAppPackage.nsh）CopyFiles 因文件占用失败，
     重试 5 次后同样弹 appCannotBeClosed。进度条中途的弹窗多来自后者。
- 钩子顺序：installer.nsi .onInit 在 initMultiUser 之后插 customInit（此时 $INSTDIR
  已是旧安装目录），CHECK_APP_RUNNING 与解压都在其后；uninstaller 用 customUnInit。
- 修复：apps/desktop/build/installer.nsh 经 nsis.include 接入：customInit/customUnInit
  先 `taskkill /F /IM CoreAgent.exe /T` 杀整棵进程树，再 PowerShell
  Get-Process 按 Path 落在 $INSTDIR 下清孤儿进程（路径限定，不碰其他应用的
  node；Get-Process 比 CIM 全进程枚举快得多，缩短安装/卸载器无响应窗口），
  Sleep 1500 等句柄释放。
- 卸载报「找不到 Uninstall CoreAgent.exe」≠ 打包缺陷：卸载器内嵌于 setup（PE
  overlay 里 app-64.7z 之后的独立 PE 块），注册表 UninstallString 带引号且在
  卸载器落盘之后才写。该报错=安装后文件丢失（杀软隔离未签名卸载器/手动清理/
  卸载中途强杀）。修复式重装可重写卸载器与注册表；7za 16.02 不支持 -tNsis，
  验证内嵌块用 Node 解 PE overlay + raw deflate。
- NSIS 字符串转义：`$$`→字面 `$`、`$\"`→双引号，`$INSTDIR` 运行时展开。打包前用缓存
  makensis 做语法校验：NSISDIR=~/Library/Caches/electron-builder/nsis/nsis-3.0.4.1
  该目录/mac/makensis -V2/-V4（-V4 看 Plugin command 行确认转义）。
- 若旧应用以管理员身份运行而安装包未提权，taskkill 仍杀不掉（权限墙），需任务管理器
  手动结束，属合理行为；钩子只解决同权限下的子进程/孤儿残留。

## Windows 插件市场 404 与平台 parity 修复（2026-12-06）

- 症状：Win 插件发现页 `pluginMarket/listIndexes … HTTP 404`。根因不是路由缺失，
  而是官方市场 bundle（@deepseek-ai/dsh-experimental-plugin-market-bundle）从未
  装上：旧包 pnpmLaunchPlan 之前的 .cmd spawn bug 让首装静默失败，服务不存在即 404。
- 自愈链路：contracts.repairPluginMarket → preload invoke
  "coreagent:plugin:market-repair" → main handle → controller.repairPluginMarket
  （promise 去重）→ runPluginMarketRepair：profileBundleIsInstalled 缺则
  installProfileBundle + prepareCoreAgentProfile，再 restartRuntime。客户端
  brand.js 错误态「重试」按钮先走 repair 再 reloadKey+1；bridge 无此方法时退回纯重载。
- 教训：往类里插新方法时，apply_patch 的上下文若选在既有方法头之后，会把方法头
  悬空留下（controller.ts startConnector / main.ts popularity handle 各出现一次，
  TS1128）。插完立即跑 tsc/build，别攒到打包前。
- 改 brand.js / plugins dist 后必须 `node scripts/lock_extension_bundle.mjs`
  重锁 compatibility/manifest.json 的 sha256，否则 runtime-launcher 9 个用例
  报 extension bundle digest mismatch。package:win/mac 自带 bundle:lock 步骤。
- Win 确定性坏路径四连：路径前缀校验硬编码 `/`（expert-catalog 安装/移除、
  coreagent-runtime skills_create/restoreExperts）。win 的 resolve/realpath 返回
  `\`，startsWith(root + "/") 恒假。一律用 node:path 的 sep；expert-persona.ts
  是现成正确范本。
- ZIP 技能导入：unzip/ditto 均非 win 可用。win32/darwin 用系统 tar（-tf/-xf -C，
  Win10+ System32\tar.exe 是 bsdtar 可读 zip），linux 保留 unzip/ditto（GNU tar
  读不了 zip）；mac tar 缺失 ENOENT 时回退旧工具。目录条目尾 `/` 与 unzip -Z1 对齐。
- connector 用 process.execPath spawn 必须带 ELECTRON_RUN_AS_NODE:"1"，否则是
  第二个 Electron 实例，被单实例锁秒杀，双平台同坏。
- win 宿主打包/运行时 spawn 规则：Node>=18.20 无 shell 拒 spawn .cmd/.bat。
  包内 CLI 用 node.exe 直启 pnpm.cjs（vendor/pnpm/bin）/npm.mjs（vendor/node/bin）；
  宿主 pnpm 用 process.execPath + npm_execpath（.cjs/.mjs）；超时终止用
  taskkill /pid <pid> /T /F 杀整树；isolatedPnpmEnvironment PATH 补
  System32/Wbem/WindowsPowerShell；rename 覆盖前 win 清只读位 chmodSync 0o666。
- agent-session buildAgentLaunch 与 buildRuntimeLaunch 对齐：PATH prepend
  dirname(nodeBinary) + vendor/pnpm/bin，ACP 子进程 spawn node/npm 才有解。

## NSIS「无法关闭」真正根因：只读属性（2026-12-06 二次修复）

- 上一轮只杀进程树仍弹「CoreAgent 无法关闭」。进度条约 40% 的弹窗来自
  extractAppPackage.nsh extractUsing7za 的 `CopyFiles /SILENT`，不是进程检查。
- 根因：pnpm store 硬链接进 node_modules 的文件带只读位；CopyFiles /SILENT
  无法覆盖只读目标 → IfErrors → 重试 5 次 → MessageBox appCannotBeClosed。
  杀进程不解决只读，所以钩子加了 taskkill 仍复现。
- 修复：installer.nsh 增加 coreagentClearReadOnly，用原生
  `attrib -R "$INSTDIR\*.*" /S /D` 递归清只读（/S 子目录 /D 含目录），在
  customInit / customCheckAppRunning / customUnInit 都跑。attrib 比 PowerShell
  快且无执行策略问题。清只读后 CopyFiles 与卸载 RMDir 都能覆盖/删除。
- 模板支持 `!ifmacrodef customCheckAppRunning` 覆盖官方检查（allowOnlyOne-
  InstallerInstance.nsh CHECK_APP_RUNNING）。定义它即整体替换 _CHECK_APP_RUNNING
  的 appRunning/appCannotBeClosed 弹窗；我们在里面重跑 kill+sweep+attrib 不弹窗，
  残留锁交给 extractUsing7za 自带重试/直接解压兜底。
- 验证 NSIS 钩子语法：写最小 wrapper .nsi（!include MUI2 + installer.nsh，
  .onInit 插 customInit、Section 插 customCheckAppRunning），NSISDIR=缓存目录
  mac/makensis -V2 编译，仅 MUI 未用变量警告即通过。
- 编译产物里钩子字符串以 UTF-16LE 存储（Unicode NSIS）；裸 rg ASCII 搜不到，
  要 indexOf(Buffer.from(s,"utf16le"))。NullsoftInst+24 raw inflate 得到的是
  编译字节码（含 UTF-16 字符串），不是 .nsi 源码。

## 「无法关闭」第三层根因：升级时静默跑旧版卸载器（2026-12-06 三次修复）

- 现象：清了只读+杀进程后仍弹窗，重试无效，只有先手动卸载旧版才成功。
- 根因：assisted 安装 installSection.nsh 在 CHECK_APP_RUNNING 之后、解压之前
  调 `uninstallOldVersion`（installUtil.nsh），它从注册表读 UninstallString 并
  `ExecWait` **旧版自带的卸载器** /S。旧卸载器（老构建）删不掉只读 pnpm 文件
  返回非零 → 重试 5 次 → MessageBox appCannotBeClosed（installUtil.nsh:219）。
  新包的 attrib 钩子管不到旧卸载器内部，所以清了只读仍弹。
- 修复：installer.nsh 增加 coreagentSkipOldUninstaller，在 customCheckAppRunning
  （安装段开始、用户已确认安装）DeleteRegKey 旧版 Uninstall 键（HKCU/HKLM ×
  UNINSTALL_APP_KEY/APP_GUID）。uninstallOldVersion 读到空 UninstallString 即
  ClearErrors Return（no-op），不跑旧卸载器、不弹窗、去掉慢的失败重试循环。
  registryAddInstallInfo 随后重建注册表。注意只在 customCheckAppRunning 做，
  不放 customInit，避免用户在目录页取消时误删旧版卸载入口。
- 注册表路径直接用 NsisTarget 注入的 ${UNINSTALL_APP_KEY}/${APP_GUID} 拼
  （multiUser.nsh 的 UNINSTALL_REGISTRY_KEY 在共享头之后才定义，但宏体在
  insert 时才展开，故也可用；用 APP_GUID 更稳）。
- 安装慢的另一半：默认 compression=normal(7z) → extractUsing7za 先 Nsis7z 解压
  到 $PLUGINSDIR 再 CopyFiles /SILENT（SHFileOperation 逐文件 shell 拷贝）约 1.5 万
  小文件 + 杀毒实时扫描，固有慢。改 compression=store 会走 nsisunz 直解（快、无
  CopyFiles 覆盖问题）但包体涨到 ~1GB，权衡后不采用。建议用户把安装目录加杀软排除。

## Mac「安装包坏了」根因：bundle 无有效签名 + 包外符号链接（2026-12-07）

- 现象：DMG 本体 SHA256 与 hdiutil verify 全过，但用户打开报「已损坏」。
  真因不在镜像而在内部 .app：mac 配置 identity:null 跳过 electron-builder 签名，
  bundle 只剩 Electron 自带 linker adhoc（Sealed Resources=none），
  `codesign --verify --strict` 报 "code has no resources but signature indicates
  they must be present"。叠加微信传输的 com.apple.quarantine，Gatekeeper 直接判损坏。
- 修复：scripts/package_desktop.mjs 增加 adHocSignMacAppBundle，先签
  Contents/Frameworks 下 *.framework / *.app，再 `codesign --force --sign -
  --timestamp=none` 签主 bundle，最后 --verify --strict 失败即中断打包。
- 第二层：签名封印拒绝包外符号链接（"invalid destination for symbolic link"）。
  两类坏链接：node_modules/.pnpm/node_modules/@coreagent/desktop 指向开发机
  apps/desktop（悬空）；plugins/dsh-bridge-next/node_modules/@deepseek-ai/* 是
  绝对开发机仓库路径（本机存在但出包即悬空）。新增
  scripts/repair_packaged_symlinks.mjs：包内有效保留；能映射到包内
  node_modules/.pnpm 的改相对链接；其余悬空删除。mac 签名前调用。
- 快速重签不必全量 package:mac：ditto -x -k 现有 zip → repair → codesign →
  ditto -c -k 回 zip → 先把 SHA256SUMS 的 mac 两行删掉（package_dmg 会预检 zip
  digest）→ node scripts/package_dmg.mjs 重算 zip+dmg 并保留 win 行。
- 验收：codesign --verify --strict 输出 "valid on disk / satisfies its Designated
  Requirement"；隔离 --user-data-dir + CORECONA_HOME 冒烟启动数分钟无崩溃。
  关闭测试进程用 pkill -f <profile>，日志里 GPU exit_code=15 是 SIGTERM 非崩溃。
- 传输提醒：微信/浏览器下载会重新加 quarantine。有效 adhoc 签名下变为可绕过提示
  （隐私与安全性→仍要打开），干净路径是 `xattr -cr /Applications/CoreAgent.app`。

## Windows koffi 缺 static.js：prune 误删嵌套运行时 src（2026-12-07）

- 症状：win 执行任务报 `Cannot find module ...\node_modules\koffi\src\koffi\src\static.js`
  imported from `...\koffi\src\koffi\index.js`。路径双重 src 不是 hoist 错位，
  而是 koffi 真实布局：根 index.js → src/koffi/index.js → ./src/static.js。
- 根因：prunePackagedTree(devArtifacts=true) 的 isRuntimeReferenced 只匹配
  manifest 是否含目录自身相对路径（src/koffi/src）；koffi manifest 只写
  src/koffi（install 脚本），内层 src 被当 dev 目录删掉。mac 不炸是因为
  koffi 只在 win 分支被加载（dsh-win32-process/windows-acl/subprocess-local 等），
  mac 打包树同样缺文件但无人 import。
- 修复：isRuntimeReferenced 改为祖先感知——manifest 引用了该目录的任一祖先
  （src/koffi）即保留整棵子树；同时把 relative() 结果按 sep 归一为 "/"，
  避免 win 宿主打包时反斜杠恒不匹配。package_desktop.mjs 打包自检新增
  koffi 三个运行时文件存在性断言，回归会在打包期失败而非用户首任务。
- 教训：dev 目录名裁剪的 manifest 启发式必须覆盖「入口链相对 import 深入
  嵌套同名目录」的包；新增此类包时先对照真实布局回放 prune（cp 真实包到
  tmp 跑 prunePackagedTree 断言关键文件），别只信 fixture。

## 专家混入模式下拉 + 插件恢复页（2026-12-08）

- 新会话“模式”下拉 = DSH agent preset 名册（bridge `agentPresets()` 把全部
  preset 映射成 select 选项，无 hidden 字段）。专家曾由 `restoreExperts`
  （plugins/coreagent-runtime/src/index.ts）逐个 `ctx.agentPresets.register`
  注册成 preset，于是混进模式下拉。`PresetDefinition` 无可见性开关，不能隐藏。
- 专家召唤其实走会话人设：brand.js `summon` → `attachExpertPersonaForSession`
  → typert `expertPersona/attach` → `ExpertPersonaRuntime.attach` 读磁盘
  persona.md 加 system prompt section，与 preset 注册无关。`summon` 仅把
  `ready.presetId` 当“已验证”门槛，而 presetId 来自安装记录（expert-catalog
  写入），不是状态报告。故移除 preset 注册、改为人设校验即 ready/verified，
  客户端零改动。`connectCoreAgentWorkspace` 的 agentPreset 参数只被技能面用到
  且不传专家 presetId。
- 改 runtime 源码后必须 `pnpm bundle:lock`：完整性校验比对
  compatibility/manifest.json `extensionBundle.files` 里锁定的
  package.json/cordis.patch.yml/dist/index.js/dist/client.js 摘要；不重锁则
  runtime-launcher / runtime-restart-guard 全挂（integrity check failed）。
- 插件恢复页对齐 DataElement `plugin-recovery-detection`：CoreAgent 不输出
  结构化 `[harness-node] plugin failures:`，检测以日志为主。supervisor 日志
  格式 `[stderr] line`、尝试边界 `[supervisor] starting private DSH runtime`、
  仅留最后 160 行。新模块 apps/desktop/electron/plugin-recovery.ts 提取
  加载失败引用 / 重复 loader entry id / slot 冲突，按 profile 归属解析，
  排除常驻+官方 bundle，歧义不猜测。
- profile 禁用/移除可持久：prepareCoreAgentProfile 只重建常驻 bundle，用户
  插件留在 dsh.profile.bundles。禁用=从 bundles 移除（保留 deps，可重启用）；
  移除=删 deps+bundles+裁剪 cordis.patch.yml 用户层（bundleEntryIds 取
  insert[].id，prunePatchLayer 保留无关注释/行）+丢 pnpm-lock.yaml，重启自愈。
- boot 页（public/harness-boot.html）与主窗口共用 preload.cjs，file:// 被
  isTrustedSender 信任，故内联脚本可调 window.coreagent 恢复 IPC。ActionResult
  必含 snapshot（DashboardSnapshot），main.ts 失败分支要补 controller.snapshot()。

## 打包国内网络绕过（2026-12-08）

- 打包脚本版本门：`package_desktop.mjs` 的 `resolvePnpmPackageRoot` 先认
  `npm_execpath` 再认 `which pnpm`，必须 pnpm 9.15.0。系统 homebrew 是
  pnpm 10.x / node 25.x，直接 `node scripts/...` 会报版本不符。正确姿势：
  `export PATH="$PWD/vendor/node/bin:$PWD/vendor/pnpm/bin:$PATH"` +
  `export npm_execpath="$PWD/vendor/pnpm/bin/pnpm.cjs"`，用 vendored
  node 24.22.3 / pnpm 9.15.0 跑。
- GitHub release 在国内被 connection reset / timeout，两处必踩：
  1) Electron zip：`findElectronCache()` 只认
     `~/Library/Caches/electron/<子目录>/electron-v<ver>-<platform>.zip`，
     找不到就让 electron-builder 去 GitHub 下。从
     `https://cdn.npmmirror.com/binaries/electron/v<ver>/` 下 darwin-arm64
     与 win32-x64 两个 zip 放进该子目录（附 SHASUMS256.txt 校验），即命中
     `electronDist` 跳过下载。
  2) electron-builder-binaries（winCodeSign/wine/nsis/nsis-resources）：
     win 交叉构建必下。设
     `ELECTRON_BUILDER_BINARIES_MIRROR=https://cdn.npmmirror.com/binaries/electron-builder-binaries/`
     让 app-builder 走国内镜像（秒下）。
- 温 store 仍走 `registry.npmjs.org`（脚本 install() 里硬编码
  npm_config_registry，覆盖 ~/.npmrc 的 npmmirror），国内约 4–8min 但能成；
  首个 install 静默期长属正常，勿误判卡死。Mac store 257.7MB / Win 322MB。
- DMG 与 Win 可并行（DMG 本地 hdiutil 压缩 vs Win 联网温 store，不抢网络）；
  SHA256SUMS 是读改写，最后统一 `shasum -a 256 -c` 复验三个产物即可。

## Windows 装插件后 ENOENT app.asar.unpacked/.../package.json（2026-12-08）

- 现象：Win 装任意插件后应用打不开，报
  `ENOENT ... resources\app.asar.unpacked\plugins\coreagent-runtime\package.json`。
  安装器里该文件齐全（7za 抽检在包内），是装插件过程把安装目录真包删了。
- 根因：profile 的 `node_modules/@coreagent/runtime-bundle` 是绝对 junction，
  直指安装目录 `app.asar.unpacked/plugins/coreagent-runtime`（manifest 里的
  `file:../../../../plugins/...` 只是占位，真正生效的是 ensureLink 建的绝对
  junction）。`ensureCoreAgentRuntimeBundleLink`/`ensureBridgeBundleLink`
  每次装插件都先 `rmSync(linkPath,{recursive:true})` 再重建。Windows 上
  Node 递归 rm 会跟随目录 junction 删掉目标内容，于是真包 package.json/dist
  被删，下次启动完整性校验 open package.json 即 ENOENT。mac 用 dir 符号链接，
  rmSync 不跟随，故 mac 不复现。
- 参考 DSH NEXT `src/main/profile/remove-tree.ts` 明说两个 Windows 坑：
  递归 rm 跟随 junction 删目标；非 ASCII 路径（C:\Users\中文）递归 rm 静默
  失效却报成功。pnpm 自己的 @zkochan/rimraf 也是递归 rm，同样中招。
- 修复：在 runtime-supervisor 新增导出 `removeTreeSync`（手工遍历：lstat 后
  对文件/链接 unlink、真实目录 readdir 递归 + rmdir；junction 报 isSymbolicLink
  被 unlink 脱离而非跟随；win32 unlink 拒 junction 时回退 rmdir）。替换
  profile-installer 全部递归 rmSync（两个 ensureLink、repairPinnedBundlePeerLinks、
  回滚删 profileNodeModules/backupDir/stagingDir）与 supervisor
  prepareCoreAgentProfile 的 packageRoot 删除。单文件 lockfile 仍用非递归 rmSync。
  回归 tests/remove-tree.test.ts 3 例。用户侧需重装新包恢复被删真包。

## Mac/Windows 窗口不能拖动（2026-12-08）

- 现象：主窗口任何位置都拖不动（Mac 红绿灯正常但无拖动区；Win 无边框且
  无窗口按钮）。
- 根因：主窗口直接 loadURL harness UI，host 渲染端 styles.css 的 drag 区
  不作用于可见界面。harness 把 `-webkit-app-region: drag` 挂在
  `html[data-platform=darwin] [data-window-drag]` 下，我们没设 data-platform
  → drag 从未生效。Win 侧 harness 只读 `data-windows-titlebar` +
  `--dsh-windows-titlebar-height` 做布局让位，drag 条与窗口按钮要 shell 自供。
- 弯路（勿重走）：直接设 `html[data-platform]` 会把 harness 切到 desktop
  模式，dsh-client-shortcuts 立刻要求 `window.dshDesktop.keyboard`
  （subscribe/closeWindow，native 输入还要 revision 握手），缺失则
  "Desktop keyboard bridge unavailable" → 全部客户端服务 pending、界面空壳。
  参考壳的完整键盘桥（main before-input-event 转发 + 配置持久化）太重。
- 最终方案：保持 web 模式，自注入 drag CSS 到 harness 的 data-window-drag
  标记（logoRow / conversation header / dockkit tabStrip，web 模式无条件渲染）：
  1) titlebar.cjs `dragSurfaceCss()`：`[data-window-drag]{drag}` + 页面级
     控件 no-drag + `html[data-coreagent-modal-open]` 时释放（语义 dialog
     探测，rAF 节流 MutationObserver）；Mac/Win 都注入；
  2) Win 另加：BrowserWindow `titleBarStyle:"hidden"` + 透明 titleBarOverlay
     （height 40，symbolColor 随主题 IPC `coreagent:titlebar:set-theme`）；
     preload 设 data-windows-titlebar + 变量，注入 40px fixed drag 条
     （right 用 env(titlebar-area-*) 让位原生按钮）；
  3) Mac 保持 hiddenInset 与原 backgroundColor，不动 harness 主题。
- 沙箱 preload 两连坑：a) 相对 require 任何本地文件都 "module not found"
  （.cjs/.js 都不行）→ 必须 esbuild  bundle 成单文件
  （scripts/bundle_preload.mjs，借 vite 自带 esbuild，external:electron）；
  b) 仓库 "type":"module"，Node 把 .js 当 ESM，CJS 内容只能放 .cjs
  （main.ts 走 ESM→CJS named interop）。vitest 同理 import 编译产物 .cjs。
- dark 标记 `body[data-ds-dark-theme]`；主题变量是运行时注入不在静态 CSS。
- 未动 runtime bundle client.js，无需 bundle:lock 重锁。
  回归 tests/window-titlebar.test.ts 8 例；scripts/probe_window_drag.ts
  真机冒烟：Mac 3 个 drag 面 computed=drag、控件 no-drag、sidebar/composer
  正常挂载（web 模式捷径键不受影响）。Win 原生按钮+drag 条需用户侧实测。

## Mac 插件市场 Failed to fetch + 一直重新连接（2026-12-09）

- 现象：插件发现页报“主目录和备用目录均无法读取 / pluginMarket/search
  failed: Failed to fetch”，左下角“重新连接中”，点修复无效。
- 排查：终端 curl 四个索引源（gcore/cdn jsdelivr、unpkg、fastly）全 200 →
  不是网络源问题。Failed to fetch 是渲染端调 runtime API 失败，伴随重连 →
  runtime 本身断连/崩溃循环。
- 根因：上一会话退出（强退/崩溃）未回收子进程树。stop() 只 child.kill 直接
  子进程（node runtime），runtime 派生的 uv/python 连接器孙进程成孤儿，
  占住 mcp serverName/端口（connector-status 报 “serverName already in
  use”），新会话 runtime 崩溃循环。ps 见周一残留 node 286% CPU + 3 个 uv 92%。
  用户当时还是从挂载 DMG 跑旧包（/Volumes/CoreAgent Installer），Applications
  里也是旧包。
- 处置：kill 孤儿进程树 → 用新 zip 重装 /Applications（ditto + xattr -dr
  quarantine）→ detach 残留 DMG → 真机探针 scripts/probe_plugin_market.ts
  确认市场恢复（社区源 14315 插件、卡片/安装按钮齐全、无错误横幅）。
- 加固：runtime-supervisor 新增导出 killProcessTree（posix 进程组信号，
  无组时 ps 枚举子孙；win taskkill /T /F）；runtime spawn 加 detached
  （posix）；stop() 先杀树再补 child.kill（兼容 mock/非 detached）；
  start()  spawn 前按 runtime-heartbeat.json 回收上一会话残留树。
  回归 tests/process-tree.test.ts（孙进程一并回收）+ restart-guard 3 例。
- 坑：vitest restart-guard 用 FakeChild（只认自身 kill 发 exit），stop 若
  只走 killProcessTree 会挂 5s×3 超时；必须保留 child.kill 兜底。

## 新建会话不能删除 / 插件卸载 ERR_PNPM_UNEXPECTED_STORE（2026-12-10）

- 会话：harness workspace Rows.tsx 对 blank（新建无消息）会话
  `getTriggerProps(row.blank ? undefined : …)` 且 `!row.blank && rowActions`，
  即空白行不渲染菜单触发器与任何行动作 → 无删除/归档入口。上游会话生命周期
  只有 archive/unarchive/pin/fork（workspaces service），没有硬删除。
  修复：brand.js installBlankSessionRemoval() 给无 rowActions 的 session 行
  补行内按钮，调 ctx.workspaces.archiveSession(id)（默认 hide-archived 视图
  即移出列表）。真机探针 probe_session_delete.ts 验证 1→0。
- 卸载：harness pluginManager 在 RUNTIME 内 spawn pnpm；runtime env
  （createIsolatedRuntimeEnvironment）原先不带 pnpm store 配置 → pnpm 解析
  用户全局 store（~/Library/pnpm/store/v3），与 profile node_modules
  .modules.yaml 记录的私有 store 冲突 → ERR_PNPM_UNEXPECTED_STORE。
  安装走 electron profile-installer（带 --config.store-dir）故安装正常、
  卸载失败。修复：path-policy createIsolatedRuntimeEnvironment 镜像
  PNPM_HOME / npm_config_store_dir / cache_dir / registry / prefer_offline /
  confirm_modules_purge / COREPACK_ENABLE_DOWNLOAD_PROMPT。
  回归 tests/runtime-pnpm-store.test.ts。
- 探针教训：已安装页是 harness 官方 plugin manager（内置/实验性/已安装+开关），
  常驻 bundle 无卸载按钮；社区插件卸载在行菜单里，探针勿假设顶层“卸载”按钮。

## 模型切换/截断/额度 三连（2026-12-12）

- 本地模型“已达到输出 token 上限”：会话日志 stopReason=length、
  outputTokens=1、usage.cacheReadTokens≈255008，而请求头 maxTokens=32768。
  直连本地服务（短/长/流式/tools/reasoning_effort=medium/high）全部
  finish_reason=stop → 服务本身正常；是**会话上下文超过服务端真实 n_ctx**，
  只剩 1 token 可生成。模型配置 contextWindow 必须填服务端真实 n_ctx
  （不能填模型理论值），超长会话需新开或换更大 ctx 服务；maxTokens 对齐
  n_predict。本机 splash 配置 current: contextWindow 131072, maxTokens 32768。
- 云 API“额度用尽”：token-plan key 对 1-token 请求也 429
  insufficient_quota: "1-month quota has been exhausted, reset 12-30 16:00 UTC"。
  控制台看到的有额度通常是另一账户/套餐/通用余额，不是该 token-plan key；
  排查时先比 key 指纹与端点，别只看控制台。
- enable_thinking 400：实测定点 glm-5.3/5.4 拒绝 false（none/true 200）。
  自定义模型清单缺 reasoning 元数据时默认按 off 发送 → 400。修复：
  glm-5.3/5.4 标 reasoning: high。清单已按 /v1/models 实拉结果剔除
  glm-5/5.1、kimi-*、MiniMax-M2.5、qwen4-max-preview，补 glm-5.4；
  图片/音视频模型不进聊天清单。
- 压缩：上游 summarize 用“最后成功应答的路由”；summarizationProvider/Model
  是官方 knob。超长 checkpoint 用 modelPolicies.maxTokens 对齐模型输出容量；
  小窗口本地模型用 modelPolicies.headroomTokens 防默认 65536 挤爆预算。
  全局 threshold/retain/retries 保持上游默认，勿乱调。
- 诊断脚本 scripts/diag_models.mjs：读 profile/credentials，做云 1-token 与
  本地短请求探测，并扫最近会话的 model/finishReason/maxTokens（不打印密钥）。

## 插件市场搜索失效与索引超限（2026-12-15）

- 现象：插件发现页搜索没有结果或长时间停留在加载态。根因不是
  `remote.pluginMarket.search(url, query)` 参数错误，而是社区
  `dist/dsh-index.json` 已达 21,316,419 bytes，超过 jsDelivr 的 20 MB 单文件
  限制；gcore、cdn、fastly 都返回 49 bytes 的
  `File size exceeded the configured limit of 20 MB.`。
- 不能把这些 403 当成“没搜到”或继续增加重试次数。unpkg 固定包同样可能很慢，
  实测 60 秒只收到 266 KB，随后超时。
- 修复：固定依赖 `dsh-plugin-catalog@2026.1214.34946`（8248 个插件），由
  Electron 主进程的 `PluginCatalogServer` 在随机回环端口提供 JSON；客户端通过
  `window.coreagent.getPluginCatalogIndexUrl()` 获取 URL，默认社区源优先用它，
  再回退远程索引。
- 本地端口每次启动都会变化。`ensurePluginMarketSources()` 必须按
  `/coreagent/plugin-catalog/index.json` 清理旧回环源，不能把旧端口留在
  `plugin-market.indexes`；同时保留用户自定义源。
- 官方市场首次带文本查询会为该文档构建 MiniSearch，8248 条约 1.5 秒；后续查询
  复用索引。真机结果：首屏约 1.7 秒，首次搜索约 1.8-2.3 秒，第二次约 0.75 秒
  （含 220ms 输入防抖）。不要再通过增加全局超时或乱改压缩参数“优化”。
- 回归：`tests/plugin-catalog-server.test.ts` 验证回环服务、格式拒绝和随包版本；
  `tests/plugin-install-verification.test.ts` 验证本地源优先、旧端口清理和自定义
  源保留；`scripts/probe_plugin_market.ts` 验证真实 Electron 首屏与两次搜索。

## 右侧栏文件预览与浏览器入口（2026-12-15）

- 文件预览不需要 CoreAgent 自建 UI：DSH 自带 `ui-sidebar-files` 和
  `ui-sidebar-documentpreview`，Word/PPT 走 Office Kit，Excel/HTML 走原生渲染。
- `ui-sidebar-browser` 的上游条件默认只对名为 `desktop` 的 Profile 启用；
  CoreAgent 使用自有 Profile 名，因此必须在 `cordis.patch.yml` 显式写入
  `disabled: false`，同时把 `ui-sidebar-browser` 纳入兼容清单。
- Browser 在 `globalThis.dshDesktop.browser` 不存在时自动使用沙箱 iframe，不需要
  额外开启 Electron `webview`。
- 左侧栏底部不要重复注册“文件/浏览器”行动按钮，用户明确要求移除；入口保留在
  右侧栏引导页和快捷键中。

## 打包裁剪误删 ESM 运行时 src（2026-12-15）

- 现象：开发版 DOCX/PPTX 预览正常，发布版返回 `gateway/internal`，Excel/HTML
  正常。直接以 Electron-as-node 导入打包内 `@deepseek-ai/libreoffice-kit` 报
  `ERR_MODULE_NOT_FOUND`，缺少 `restructure/src/EncodeStream.js`。
- 根因：`prunePackagedTree()` 把所有名为 `src` 的目录当开发源码删除；但
  `restructure` 的 `index.js` 是 ESM 入口，运行时直接导入 `./src/*.js`，而它的
  `package.json` 没有把 `src/` 写进 manifest。截图里只表现为 `gateway/internal`，
  很容易误判成 LibreOffice 或网关问题。
- 修复：判断 `src` 是否运行时依赖时，除 manifest 文本外，还从 `main/module/
  browser/exports` 入口做有界的相对 import/require 追踪；`package_desktop.mjs`
  的打包自检显式断言 `restructure/src/EncodeStream.js`、Office Kit 与目标平台
  LibreOffice 引擎文件存在。`tests/package-prune.test.ts` 增加 ESM 运行时 src
  保留回归。
- 验证：打包版 UI 探针显示 DOCX、PPTX 各渲染 1 页 PDF，XLSX/HTML 正常；DMG
  `hdiutil verify` 与 SHA256SUMS 校验通过。

## MCP 工具数量超过模型上限（2026-12-20）

- 现象：安装多个 MCP 连通器后，单次模型请求传入数百个 `tools`，Azure OpenAI
  返回 `array too long` 或超过 128 个工具上限。
- 根因：CoreAgent 在 `restoreConnectors()` 中把 stdio 和 streamable-http
  连通器都注册为 `toolLoading: "eager"`。DSH 会把每个连通器的全部工具都注入
  每个模型请求；64 个连通器很容易达到 500 个以上工具。
- 修复：所有 CoreAgent 管理的连通器统一使用 DSH 原生
  `toolLoading: "on-demand"`。每个 MCP 服务只暴露一个
  `mcp__<server>__load_tools`，具体工具由模型按需加载后再进入后续请求。
  `mcpManager.list()` 的 `toolCount` 仍是服务实际提供的工具数，UI 不需要改。
- 不要改回 `eager`。`tests/runtime-bundle.test.ts` 已覆盖 stdio 和
  streamable-http 两种连通器，强制断言 `toolLoading === "on-demand"`。

## 内置终端 npm 被兼容 shim 覆盖（2026-12-22）

- 现象：在 CoreAgent 内置终端执行 `npm install && npm run build`，报
  `CoreAgent npm compatibility command supports --version and registry view queries only.`
- 根因：Runtime 把 `vendor/node/bin` 放到 PATH 最前；该目录里的 `npm` 只是
  插件市场版本查询用的 shim，且 `createIsolatedRuntimeEnvironment()` 还把
  `npm_config_registry/cache/store/prefer_offline` 注入整个 Runtime，
  会一起污染真实 npm。
- 修复：PATH 改为 `vendor/pnpm/bin -> 用户原 PATH -> vendor/node/bin`；
  `npm_config_*` 从 Runtime 总环境移除，改由 pnpm 专用启动封装只在 pnpm
  子进程内注入；真实 npm 现在按用户自己的 `.npmrc` 和镜像配置运行。
- 打包版从 Finder 启动可能只有最小 PATH，因此仅在当前 PATH 找不到 npm 时，
  以 5 秒总超时探测 `zsh/bash/sh/fish` 的 login PATH；探测与首屏加载并行。
  仍找不到时保留随包 npm shim，但对 `npm install/run` 输出明确的 Node/npm
  安装与 PATH 配置指引，不再只报兼容命令限制。
