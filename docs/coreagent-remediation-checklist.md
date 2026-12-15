# CoreAgent 问题修复清单

更新时间：2026-12-15

## 2026-12-15：插件市场搜索与加载

| 问题 | 状态 | 处理方式 |
| --- | --- | --- |
| 插件发现页搜索无结果、首次加载很慢 | 已修复 | 社区 `dist` 索引已超过 jsDelivr 20 MB 限制，远程源返回 `403 File size exceeded`；改为随包固定 `dsh-plugin-catalog@2026.1214.34946`，主进程通过回环 HTTP 服务提供本地索引，远程源仅作回退 |
| 本地索引端口每次启动都会变化 | 已处理 | `ensurePluginMarketSources()` 清理上一次的回环索引地址并补充当前 URL，同时保留用户自定义源 |
| 搜索期间仍显示旧目录，看起来像搜索没生效 | 已修复 | 非空关键词立即进入“正在搜索”状态；默认社区源优先本地快照，并在后台预热 MiniSearch |

验证：全量 42 个测试文件、285 个用例通过；真实 Electron 探针确认随包目录 8248 个插件，
首屏约 1.7 秒，首次搜索约 1.8-2.3 秒，第二次搜索约 0.75 秒。

## 2026-12-15：工作区文件、浏览器与侧栏入口

| 问题 | 状态 | 处理方式 |
| --- | --- | --- |
| 侧边栏无法打开 PPT、Word 等文件 | 已修复 | 保留 DSH 官方右侧栏 `ui-sidebar-files` 与 `ui-sidebar-documentpreview`；Word/PPT 经 Office Kit 转 PDF，Excel/HTML 在应用内渲染 |
| 无法打开 Web 界面 | 已修复 | 上游 Browser 默认只在 Profile 名为 `desktop` 时启用；通过 CoreAgent Patch 开启 `ui-sidebar-browser`，无桌面桥时使用沙箱 iframe |
| 左侧底部“文件/浏览器”按钮重复 | 已移除 | 按用户要求删除左侧底部操作按钮；右侧栏引导页和快捷键保留原生命名，不额外增加入口 |

验证：`pnpm test` 通过 42 个测试文件、285 个用例；`probe_ui_state.ts` 验证右侧栏
浏览器加载本地 HTTP 页面，`probe_workspace_preview.ts` 验证 DOCX、PPTX、XLSX、
HTML 四种文件预览均无失败标记。

## 本轮：专家移出模式下拉 + 插件恢复页（2026-12-08）

| # | 问题 | 状态 | 处理方式 |
| - | ---- | ---- | -------- |
| 1 | 新会话“模式”下拉混入大量专家（ClearAI / WorkBuddy 专家 / 阿联酋战略顾问等） | 已修复 | 根因：`restoreExperts` 把每个专家注册成 DSH agent preset，而模式下拉列出全部 preset。改为不再注册 preset，仅校验人设文件（`safePersona`）后标记 `ready/verified`。专家召唤仍走会话 `expertPersona/attach`（读磁盘人设），与 preset 无关；`presetId` 保留为稳定标识供召唤门槛使用。客户端无需改动 |
| 2 | 缺少“自动定位坏插件 + 恢复页”，只能手动 `--safe-mode` | 已实现 | 新增 `apps/desktop/electron/plugin-recovery.ts`（对齐 DataElement `plugin-recovery-detection`）：从启动日志提取加载失败引用 / 重复 loader entry / slot 冲突，按 profile 归属解析坏插件，排除常驻与官方 bundle；提供禁用 / 移除 / 重启用动作（移除会裁剪用户补丁层并丢锁文件）。启动失败时控制器生成恢复报告，boot 页升级为恢复页（禁用 / 移除 / 重试 / 安全模式），经 IPC + preload 暴露 |

### 验证记录（2026-12-08）

- `pnpm build` 通过；`pnpm bundle:lock` 通过（`dist/index.js` 摘要 `704962e8…`）。
- `pnpm exec vitest run`：32 个测试文件、**254 通过 / 1 跳过**。
- 新增回归：`tests/runtime-bundle.test.ts` 断言专家人设有效即 `ready/verified` 且**绝不注册 mode preset**、人设非法则 `failed`；`tests/plugin-recovery.test.ts` 16 例覆盖日志提取、归属解析（直接 / 子包 / 重复 entry / slot / 受保护排除 / 歧义不猜测）、轮询与超时回退、禁用 / 重启用 / 移除 + 补丁裁剪 + 丢锁文件。
- boot 页内联脚本 `node --check` 通过，`<section>` 标签闭合；产物 `dist-renderer/harness-boot.html` 与 `dist-electron/preload.cjs` 均含恢复逻辑。
- 沙箱内无法启动 Electron（EPERM），恢复页交互截图需在本机实测；检测 / 动作逻辑已由单测覆盖。

### 后续路线

- 更新版本兼容筛选（接受当前 DSH 的最新非 prerelease）；评估合并首启安装；市场打开慢其余优化。
- 恢复页 / 专家改动的 Mac / Win / DMG 重打包与 SHA256 校验（待触发）。

## 本轮：新会话资产入口与连接器授权

| # | 问题 | 状态 | 处理方式 |
| - | ---- | ---- | -------- |
| 1 | 新会话仍出现“专家 / 技能 / 连接器”浮动菜单，图标破损并遮挡标题 | 已修复 | 删除 `ComposerAssetMenu` 组件、`conversation.input.right` 插槽注册和对应 CSS；专家、技能、连接器统一走输入框原生 `+` 菜单。UI 自动化改为断言浮动入口和菜单都不存在 |
| 2 | 选择技能报 `wire field "request" failed boundary validation` | 已修复 | 按 Typert wire 契约把 `remote.list({ sessionId })` 改为 `remote.list({ request: { sessionId } })`；空白会话仍由原生菜单给出“请先进入会话”的友好提示，不再发非法请求 |
| 3 | 连接器点击授权却打开普通登录页 / MCP 端点 | 已修复 | 删除把 MCP 端点 origin 当作登录页的 `platformEntryUrl` 回退，删除安装、重试、详情页和轮询中的 homepage/login 回退；只有 dsh-armory 返回的真实 OAuth `authorizeUrl` 才会打开。启动迁移同时清理旧版本把官网 URL 持久化成 `authorizationUrl` 的脏数据 |
| 4 | ima 显示配置令牌而不是授权页 | 按服务方能力处理 | ima 没有提供标准 MCP OAuth 授权页，只支持 Bearer 访问令牌；现在明确显示“需令牌”，打开 ima 控制台复制令牌，不再用普通登录页伪装成授权页 |

## 本轮：插件卡片、源下拉与首页入口回退

| # | 问题 | 状态 | 处理方式 |
| - | ---- | ---- | -------- |
| 1 | 插件卡片边界不明显、安装按钮文字看不见 | 已修复 | 根因是嵌入页（`.ca-plugin-tab-embedded`）没有继承 `--ca-*` 变量，导致边框和按钮背景落到透明；现在嵌入页也承载完整变量集，并为卡片、边框、按钮增加硬回退颜色。安装按钮改为实色主按钮，白字不再依赖父级变量 |
| 2 | 插件源下拉透明、被下方排序按钮穿透 | 已修复 | 下拉改为固定不透明白色、显式描边与 `z-index: 600`；同时读源选项与“管理索引源”文字使用显式前景色 |
| 3 | 首页专家 / 技能 / 连通器入口报错且不需要 | 已移除 | `skills/list` 的 wire 参数是 `request: { sessionId }`，空白会话没有会话 ID；按照用户要求撤掉首页三入口，同时清理组件、样式和兼容清单声明。输入框“技能”在无会话时也不再发非法请求 |

## 本轮：插件列表 / 详情 / 首页快捷入口

| # | 问题 | 状态 | 处理方式 |
| - | ---- | ---- | -------- |
| 1 | 插件列表边界透明、安装按钮不显眼 | 已修复 | 卡片改为实色背景与更明显的描边、悬停高亮；卡片底部改为带文字的“安装”主按钮，详情按钮保留为次要操作；`data-market-install-corner` 兼容标记仍保留 |
| 2 | 插件详情页过宽且需要横向滚动 | 已修复 | 嵌入详情去掉嵌套 `ca-shell` 滚动画布，全部详情区块加 `min-width: 0` / `max-width: 100%`；安装主按钮加宽加高，操作区独占一整行 |
| 3 | 插件源下拉透明、被下方内容干扰 | 已修复 | 下拉与输入区菜单统一使用不透明 `--ca-popover-bg`，加粗边框、提升层级和阴影；移除造成玻璃泛灰的 `backdrop-filter` 菜单 |
| 4 | “模板”页签多余 | 已移除 | 去掉 `coreagent-templates` 注册和模板页组件，发现页是唯一社区入口 |
| 5 | 首页专家 / 技能 / 连接器入口缺失 | 已修复 | 注册原生 `conversation.hero.options`：模式选择器右侧三个下拉，专家会真实召唤，技能写入 `/name` 草稿，连接器触发授权页 |
| 6 | 运行时兼容清单未声明新插槽 | 已修复 | `compatibility/manifest.json` 增加 `conversation.hero.options`，防止升级后被拒绝加载 |

## 本轮用户提出的 6 项

| # | 问题 | 状态 | 处理方式 |
| - | ---- | ---- | -------- |
| 1 | 设置里的“插件管理”要移除 | 代码完成 | 设置弹窗内按标签隐藏“插件管理”（`[data-shortcut-modal="settings"] nav button`，中英文文案匹配），插件统一从主页面进入 |
| 2 | `dsh-connect-workbuddy` 在设置页缺失 | 根因已定位并修复 | Profile 的 `cordis.patch.yml` 多写了一条 Loader 行；插件包自身 patch 已插入同名条目，第二条同 id 让 DSH 报 `entry did not activate`。启动时清理该自动生成形状，并把包名补回 `dsh.profile.bundles`。已加回归测试 |
| 3 | 插件“发现”页没有安装按钮 | 代码完成 | 根因：内置插件卡片的角标按钮被条件跳过。现在每张卡片右上角都渲染动作按钮，安装 / 更新 / 已安装 / 内置 四种状态 |
| 4 | 连通器很多不能自动打开授权页 | 代码完成 | 改用 `dsh-armory` 的 MCP OAuth（RFC 9728/8414 + DCR + PKCE + 回环回调）；修掉“授权失败直接 return 而不打开官方页面”的分支；新增超时提示与粘贴回调地址入口 |
| 5 | 新会话缺“技能/连接器/专家”入口 | 代码完成 | 输入区 `conversation.input.right` 插槽新增带文字的胶囊按钮“专家 / 技能 / 连接器”，二级菜单 Apple 玻璃质感；原生 `+` 菜单同样提供三项 |
| 6 | 插件截图混入 DSH 版本号等非产品图 | 代码完成 | 只保留 alt 或 URL 明确描述为截图 / 界面 / 预览的图片；过滤 `DSH`、`verify`、`Protocol`、`loads`、徽章、wordmark、版本号 |

## 验证记录

### 2026-12-04（新会话资产入口与连接器授权）

- `pnpm build` 通过。
- `pnpm bundle:lock` 通过（`dist/client.js` 摘要 `c5d8a2bf…`）。
- `npx vitest run`：18 个测试文件、133 个用例全部通过。
- 新增回归测试：OAuth 连接器不再把 MCP 端点 origin 当作登录页；旧版本持久化的伪 `authorizationUrl` 会被迁移清理。
- 打包产物检查：浮动资产菜单标记为 0，技能请求 `request: { sessionId }` 出现 2 处，伪造登录页按钮文案为 0。
- `hdiutil verify` 通过，DMG 校验和有效。

### 2026-12-04（插件列表 / 详情 / 首页入口）

- `node --check plugins/coreagent-runtime/client/brand.js` 通过（源码与打包产物）。
- `pnpm build` 通过。
- `npx vitest run`：18 个测试文件、131 个用例全部通过。
- UI 自动化新增断言：新会话三个 `[data-hero-asset-trigger]` 可见且都能打开搜索面板；插件页不再存在“模板”页签；发现页卡片仍带 `[data-market-install-corner]`。
- 沙箱内 Electron / Playwright 启动仍受 `EPERM` 限制，交互截图需在本机执行 `pnpm capture:ui`。

### 2026-12-04（本轮）

- `pnpm build` 通过。
- `pnpm bundle:lock` 通过（`dist/client.js` 摘要 `bf91df30…`）。
- `npx vitest run`：18 个测试文件、130 个用例全部通过。
- 新增回归测试：启动时清理 WorkBuddy 重复 Loader 行并保留用户配置。
- 截图过滤用 9 组样例验证：版本号 / wordmark / verify / Protocol 被过滤，界面截图保留。
- `node --check` 通过（源码与构建产物）。
- UI 自动化脚本新增断言：发现页每张卡片必须有 `[data-market-install-corner]`；新会话必须有 `[data-asset-menu-trigger="true"]` 且菜单含专家 / 技能 / 连接器。沙箱内无法启动 Electron（EPERM），需在本机运行 `pnpm capture:ui`。

## 产物

- ZIP：`dist-packages/CoreAgent-mac-arm64.zip`（422 MB，23:07）
- DMG：`dist-packages/CoreAgent-mac-arm64.dmg`（429 MB，23:08）
- SHA256（ZIP）：`c2d1a0d0652c1098f82f00aa9f6864bc795d8238ef0ed7a68b5fe4f75999f0b2`
- SHA256（DMG）：`63b51cfbfba7b0f9df727b710612a607de4b16087387f8377487e867935d4cc9`
- 包身份：`CoreAgent` / `ai.coreagent.desktop`
- DMG 使用 `hdiutil makehybrid` + UDZO 压缩生成；沙箱无法申请块设备，但已通过镜像内容、应用身份和 `SHA256SUMS` 校验（`shasum -a 256 -c`）。

## 重要说明

`/Volumes/CoreAgent` 是 2026-12-03 的只读 DMG 挂载盘，里面仍是旧构建。改动不会自动生效，必须退出旧应用、推出该卷、安装新包。

## 2026-12-08（性能与打包重构核对）

本节回答“再次确认 + 市场打开慢 + 插件冲突管理”的梳理请求。两套参考源码均已实际翻阅：

- DSH NEXT 官方 monorepo：`/Volumes/SD/AI/Demo/dsh-desktop-master/dsh-desktop-master`
- DataElement 版：`/Volumes/SD/AI/Demo/dsh-desktop/dsh-desktop-main`

### 一、两套参考的核心优势（源码确认）

| 维度 | DSH NEXT 官方 | DataElement 版 | CoreAgent 现状 |
| ---- | ------------- | -------------- | -------------- |
| 打包 | `asar:true` + `electronFuses.runAsNode:true`；payload 预 staged；`beforePack/afterPack/afterAllArtifactBuild` 全校验 | `asar:true` + `compression:maximum`；激进排除 `.map/.d.ts/tests/docs/lodash/typescript` 等 | `asar:false`，约 3.7 万散文件 |
| Runtime 启动 | Host 以 Electron 子进程跑 Node（`ELECTRON_RUN_AS_NODE=1`），不随包带独立 Node | 同上，macOS 用 Helper；注释明确“不再随包带独立 Node” | `vendor/node/bin/node` 独立 spawn，读不到 asar |
| 运行时树 | `Resources/runtime` 预构建（node/pnpm/python），首启不 pnpm | 类似，extraResources 放 pnpm invocation/patch | 首启串行 pnpm 安装多个 bundle |
| 市场 | `dshmarket` 构建期打进 payload（`market:prepare` 锁 npm latest）；host 侧 `createCachedCatalogHttpClient` 5 分钟内存缓存 | 市场基线 + profile 预检 | 市场 bundle 首启经 pnpm 装入 profile；host 侧仅内存 TTL 缓存 |
| 插件冲突/恢复 | install service 选“接受当前 DSH、非 deprecated/prerelease”的最新版本；失败由官方 manager 校验并回滚 profile | `plugin-recovery-detection` 从启动失败 owner（权威）或日志（重复 loader entry/slot conflict）定位坏插件，恢复页可禁用/移除；safe-mode-manager | 安装前 `engines.dsh` semver 预检 + 404 快失败 + 字节级回滚；重启前 `alignProfileForRestart` 自愈；安全模式仅 `--safe-mode` 启动参数 + 文案提示，无自动定位坏插件的恢复页 |

### 二、市场打开慢：根因分层

1. 冷启动/首次安装：`controller.startRuntime()` 在 `runtime.start()` 之前串行 `await` 市场 bundle、Free Model、Free Search、RESIDENT_BUNDLES（dsh-armory/bridge）的 pnpm 安装与依赖对齐。任一网络安装都会把“可用时间”往后推。这是与 DSH NEXT 差距最大的一项。
2. 市场服务挂载：市场 bundle 装入 profile 后，Host 还要挂载 `@deepseek-ai/dsh-plugin-market` 服务，`remote.search` 才可用。
3. 索引网络读取：索引走 `gcore.jsdelivr.net` 镜像（已避开常被重置的 `cdn.jsdelivr.net`），经 runtime 进程发起；host 侧缓存是内存 TTL，runtime 重启即冷。
4. 已缓解：客户端 `brand.js` 24h localStorage 缓存（二次打开秒绘）、首屏 `market.ensure()` 改后台预热、stars/popularity 富化与首绘解耦、图标并发队列。

待办：把市场与常驻 bundle 改为构建期预置（对齐 DSH NEXT），首启不再 pnpm；评估 host 侧索引磁盘缓存或启动预热。

### 三、插件冲突管理：现状与差距

已落地：
- 安装前 `preflightRegistryPackage`（404 快失败）+ `assessBundleCompatibility`（`engines.dsh` 对固定基线 semver 判定），硬冲突抛 `compatibility-conflict`，前端显示“版本冲突，已阻止安装”。
- 任何失败字节级回滚 manifest + lockfile，Profile/Runtime 不受影响。
- 更新后 `alignProfileForRestart`（peer 同步 + 链接校准 + 兼容修复）再受控重启；supervisor 对迟到 SIGKILL 退出有 identity guard。

差距（对照两套参考）：
- 无“自动定位坏插件 + 恢复页”。DataElement 能从启动失败 owner/日志提取重复 loader entry、slot conflict，直接给出禁用/移除入口；CoreAgent 目前只能靠用户手动 `--safe-mode`。
- 更新版本选择未做“接受当前 DSH 的最新非 prerelease”筛选（DSH install service 有）。
- 用户反馈“更新插件后 Runtime SIGKILL/重载失败”仍需复现确认：identity guard 已在，但 peer 漂移或重启时序是否完全覆盖待验证。

### 四、重构路线（保留 CoreAgent 页面功能）

1. asar 试点：`package_desktop.mjs` `asar:false→true` + `asarUnpack`（native/pnpm/bundled-connector/assets）+ 文件排除对齐 DataElement。
2. Runtime 启动改 Electron-as-node：`buildRuntimeLaunch()` 用 Helper（mac）/主程序（win）+ `ELECTRON_RUN_AS_NODE=1`，去掉随包 `vendor/node`；先验证 asar 内模块可 import（此前已实测 Electron 39 可行）。
3. 市场/常驻 bundle 构建期预置，首启不 pnpm；`vendor/pnpm`、`plugins/` 真实可执行部分放 extraResources 或 unpacked。
4. 核对 `ensureCoreAgentRuntimeBundleLink()` 对 `app.asar/plugins/*` 的链接可行性；profile-installer 的 `appRoot` 路径适配 asar/unpacked。
5. 补插件恢复页（对齐 DataElement detection）与更新版本兼容筛选。
6. 验证：vitest + `pnpm build && pnpm bundle:lock` + 双端打包 + 打包后验收脚本 + 文件数/体积/拷贝速度对比。

### 五、遗留问题状态

| 问题 | 状态 |
| ---- | ---- |
| Windows 安装进度条过半卡住 | 已修（NSIS `useZip:true` + nsisunz 直解 `$INSTDIR`，免 7z+CopyFiles 双写） |
| Windows 包缺 native/混入 mac 二进制 | 已修（prune darwin、补 dsh-cua-windows） |
| 插件安装 180s 超时 | 已改 300s 并实际传入安装器；`prefer_offline:true` |
| 市场二次打开慢 | 已缓解（24h 客户端缓存 + 后台预热）；首启冷读取待重构 |
| Mac 首启约 12s（用户反馈） | 待重构（asar + 预置 bundle + Electron-as-node） |
| 更新插件后 Runtime SIGKILL/重载失败 | 部分缓解（alignProfileForRestart + identity guard）；待复现确认 |
| 插件冲突弹窗制止 | 已有安装前硬冲突阻止；缺自动定位坏插件的恢复页 |
| asar/Electron-as-node 重构 | 未落地，本节为路线 |

### 产物（2026-12-08 上午）

- `dist-packages/CoreAgent-win-x64-setup.exe`（约 418MB）
- `dist-packages/CoreAgent-mac-arm64.zip`（约 426MB）
- `dist-packages/CoreAgent-mac-arm64.dmg`（约 288MB）
- `SHA256SUMS` 校验通过

## 2026-12-08（asar + Electron-as-node 重构落地，下午）

关键前提（实测）：`@deepseek-ai/dsh` 的 `engines.node` 为 `^24.22.3 || >=26.13.1`；Electron 39 内置 Node 22，不满足。DSH NEXT 用 Electron 44.11.5（内置 Node 24.22.3，已下载实测确认），故 CoreAgent 同步升级到 Electron 44.11.5。

已落地并验证：
- `runtime-supervisor`：新增 `resolveElectronNodeBinary`/`resolveRuntimeNode`/`unpackedAppRoot`，按 `appRoot.endsWith(".asar")` 门控；asar 模式 Host 以 Electron Helper + `ELECTRON_RUN_AS_NODE=1` 启动，dev/散树模式仍走 vendor/node，启动契约不变。完整性校验的 Node 版本检查跟随实际运行时 Node。
- `profile-installer` 与 `prepareCoreAgentProfile`：常驻 bundle 符号链接指向 `app.asar.unpacked/plugins/*` 真实目录（pnpm 独立进程可读）。
- `package_desktop.mjs`：Electron 44.11.5；`COREAGENT_ASAR=1` 开关（默认关闭，散树包不变）；asar 模式 Mac 复用 `stageWindowsNodeModules` hoisted 无链接树；末尾用 `@electron/asar` 整体打包 `app.asar`，`plugins/`、`vendor/`、native 二进制 unpack；签名置于 asar 之后。
- deploy 挂起修复：`pnpm deploy` 加 `--ignore-scripts`（原生模块用包内 prebuilds，postinstall 会派生 lingering 子进程占住 stdout 导致 spawnSync 永不返回）。
- 验证：`pnpm build` 通过；`vitest` 31 文件 229 用例通过；`COREAGENT_ASAR=1 pnpm exec node scripts/package_desktop.mjs mac` 成功，产物 `app.asar`（单文件）+ `app.asar.unpacked`，散 `Resources/app/` 消失，codesign 校验通过，zip 约 406MB。

待办：
- asar 包内 DSH Host 无头启动冒烟（native 重定向 + plugins 链接到 unpacked 的端到端确认）。
- Windows asar 模式打包验证。
- 冒烟通过后将 asar 设为默认；评估去掉随包 vendor/node（npm shim 迁移到 Electron-as-node）。
- 市场/常驻 bundle 构建期预置（首启不 pnpm）；插件恢复页与更新版本兼容筛选。

### asar 冒烟排障记录（下午续）

首轮 asar 包结构检查发现三个真问题，均已修复：

1. **unpack glob 失效**：`@electron/asar` 3.4.1 的 `unpack` 用 minimatch 匹配**绝对路径**，`plugins/**/*` 这类目录模式永远不命中（只有 `**/*.node` 类通配生效）。改用 `unpackDir`（按相对目录匹配）：`{plugins,vendor,...}`。修复后 3694 个插件条目、23 个 vendor 条目全部 unpacked，asar 内 0 链接。
2. **bridge 死链**：Node 25 `cpSync(dereference:false)` 会把相对符号链接改写成**绝对仓库路径**，打进 asar 后成死链。且 hoisted 树没有 `.pnpm`，原 `repairPackagedSymlinks` 的候选路径不存在。
3. **unpacked 插件的 JS 依赖解析断链**：bundle 在 `app.asar.unpacked/plugins/*`，向上解析到不了 asar 内的 hoisted `node_modules`。曾尝试 `plugins/node_modules → app.asar/node_modules` 回退链接，但 **codesign 会跟随目录符号链接**，目标在 asar 文件内部时报 "Not a directory" 拒绝签名。最终方案：`materializePluginDependencyClosure()` 把两个常驻 bundle 的依赖闭包（deps+peers+optionals BFS，从 hoisted 树实体化拷贝）放进真实的 `plugins/node_modules` 目录——50 个包、11.5MB，无链接、签名通过、Host 与独立子进程都可读。

其他修复：
- **无扩展名可执行载荷**：`dsh-cua-macos` 的签名 helper `.app`、`libreoffice-kit-*` 的 LibreOfficeDev.app/dsoffice、`sherpa-onnx-*` 数据文件不会被 `*.node/*.exe` 通配 unpack，首轮冒烟报 "Computer use helper application is missing"。对齐 DSH NEXT asarUnpack 策略，整包 unpack 这些目录（另含 dsh-agent-preset/dsh-skill-badge/dsh-skill-office）。
- **运行时路径**：`buildRuntimeLaunch` 的 PATH、`profile-installer` 的 pnpmBin（两处）、`isolatedPnpmEnvironment` PATH 全部改走 `unpackedAppRoot(appRoot)`（shell 的 `env node` shebang 进不了 asar）；`resolveProfilePeerBaseline` 增加 hoisted 平铺候选。
- **supervisor 健壮性**：`resolveLocalDshEntry`  containment 检查先 realpath（/tmp→/private/tmp 符号链接场景）；`resolveElectronNodeBinary` 对已是 Helper 的 execPath 幂等（避免派生 "Helper Helper.app"）。

冒烟进展：Host 以 Electron-as-node 从 asar 启动，cordis-plugin-loader 成功加载全部插件（**无 Cannot find module**），证明闭包方案有效；剩余失败为沙箱 `listen EPERM`（需 escalation 重跑）与 cua helper 缺失（已修）。

### asar 冒烟通过，设为默认（下午续 2）

修复 cua-macos/libreoffice/sherpa 整包 unpack 后重打 Mac 包，无头冒烟**端到端通过**：
- supervisor 从 `app.asar` 内加载；`prepareCoreAgentProfile` 重链常驻 bundle 到 unpacked。
- Host（Helper + ELECTRON_RUN_AS_NODE）约 5 秒 ready，全部必需插件激活，无启动失败。
- token 落地 303 → cookie → index **HTTP 200**（约 65KB SPA）；undici fetch 需手动带 cookie（无 cookie jar）。
- bridge connector-runtime 在跑（scan 日志）、runtime-heartbeat.json、armory experts-status.json 均生成。
- codesign `valid on disk` + `satisfies its Designated Requirement`；zip 约 394MB。

`asarMode` 已改为默认开启（`COREAGENT_ASAR=0` 退回散树）。Windows asar 包构建中（Electron 44 win32-x64 首次下载损坏后自动重试成功）。

### 最终产物（2026-12-08 15:59，全部 asar 版，SHA256 校验通过）

| 产物 | 体积 | 说明 |
| ---- | ---- | ---- |
| `CoreAgent-mac-arm64.zip` | 394MB | asar 版，无头冒烟端到端通过 |
| `CoreAgent-mac-arm64.dmg` | 288MB | 从上述 zip 重建 |
| `CoreAgent-win-x64-setup.exe` | 401MB | asar 版，crossWin 结构验证通过（NSIS useZip 直解） |

Mac app  bundle 文件数 **5198**（散树时代约 3.7 万）：Finder 拷贝、Defender/Gatekeeper 扫描、安装解压的文件系统压力降约 86%。Windows 侧 win32 可选依赖（libreoffice-kit/ripgrep/koffi/require-builtin/sharp/cua-windows/uv/meshcall-router）已补齐，闭包 51 包 11.8MB。

冷装路径补验：用 asar 包内 unpacked 的 vendor/pnpm + vendor/node，对全新 profile（12 个 registry 依赖 + 两个指向 unpacked 的 bundle 链接）跑 `pnpm install --offline`（温 store）——**2.3 秒完成**，213 个包入 .pnpm，autoInstallPeers 正常读取 unpacked bundle manifest，bundle 链接未被改写。证明 asar 布局下 pnpm 安装链路完整，且温 store 离线首装正是下一步预置方案的可行性依据。

### 下一步：首启免 pnpm（构建期预置）设计备忘

现状冷启动慢主因：`controller.startRuntime` 串行 await 市场/FreeModel/FreeSearch/workbuddy/armory 的 `pnpm add`，每次都全图解析 + 可能走网络。

候选方案（按风险从低到高）：
1. **温 store + 离线首装**：打包期用私有 store 预下载全部常驻/市场包，随包携带（unpacked）；首启 `pnpm install --offline` 从随包 store 硬链接，无网络。保留现有 pnpm 语义，改动最小。跨卷（DMG 直跑）EXDEV 时 pnpm 自动退化为拷贝。
2. **合并首装**：把串行 5 次 `pnpm add` 改为一次 manifest 批量 install，减少重复解析。
3. **DSH NEXT 式 payload 直链**：base/web/常驻全部从 app 链接，profile 只装用户插件。首启零 pnpm，但需改 syncProfilePeerDependencies 的剥离清单与 autoInstallPeers 的 manifest 可读性（asar 内包独立 pnpm 读不到），风险最高，放最后评估。

恢复页（对齐 DataElement plugin-recovery-detection）与更新版本兼容筛选仍待做。

### 首启免 pnpm 网络等待：温 store + 元数据缓存预置（2026-12-08 下午续 3，已实现并验证）

采用候选方案 1（温 store + 离线首装），保留现有 pnpm 语义，改动最小。

**实现**
- `scripts/package_desktop.mjs` 新增 `stageWarmPnpmStore(resourcesApp, targetPlatform)`：在依赖注入后、`removeShadowFiles` 前，用 scratch 项目装默认 profile 全图（market@0.2.3-alpha.2 + RESIDENT_BUNDLES + 两个指向 staged plugins 的 `file:` 链接以覆盖 autoInstallPeers 的 react/cordis 等 + PROFILE_PEER_OVERRIDES），`pnpm install --ignore-scripts --ignore-workspace --config.store-dir=<resourcesApp>/vendor/pnpm-store/v3`，并把元数据缓存钉到 `vendor/pnpm-cache`。跨编译时第二遍把目标平台 optionals 作为直接依赖补装。
- `apps/desktop/electron/profile-installer.ts` 新增 `seedBundledPnpmStore(appRoot, coreAgentHome)`：首启把随包 store 与 `metadata-v1.3` 播种到用户私有 `pnpm-home/store/v3` 与 `pnpm-home/cache/metadata-v1.3`；硬链接优先（同卷瞬时），EXDEV/EPERM/EACCES 回退拷贝；目标已有内容则跳过（不碰用户插件）。`isolatedPnpmEnvironment` 增加 `npm_config_cache_dir` 使元数据缓存位置跨平台确定。
- `controller.startRuntime` 在 `prepareCoreAgentProfile` 后、市场安装前调用播种，try/catch 包裹，失败仅告警不阻塞启动。
- **播种非阻塞**：`seedBundledPnpmStore` 为异步，首启触 ~20k 文件时每 250 个 `setImmediate` 让出事件循环，避免 boot 页在主进程硬链接期间冻结（窗口先于 `startRuntime` 显示）。

**踩坑与修复**
- **pnpm 版本漂移**：scratch 在 tmpdir，`--dir` 让 pnpm 从项目 manifest 读 `packageManager`，裸 tmpdir 会落到 PATH 上的 pnpm 10，写出**不兼容的 v10 store 布局**。修复：scratch manifest 显式写入仓库 `packageManager`（pnpm@9.15.0），并从仓库 cwd 运行。
- **元数据缓存不全**：复用 lockfile 时 pnpm 跳过元数据抓取。修复：staging 用全新 scratch 强制完整解析，缓存才覆盖默认图全部包。
- **`--force` 跨平台 native**：runtime 的 peer sync 用 `pnpm install --force`，会抓取所有 optional tarball（含链接时才按平台跳过的 node-addon-require-builtin 其它平台变体）。staging 补一个与真实 sync 一致（**先剥离两个本地 file: bundle**）的 `--force` pass。若不剥离 bridge，会误抓 uv/meshcall-router 全平台二进制把 store 撑到 **703MB**；剥离后仅补 8 个 node-addon 小变体，store 稳定在 **257.7MB / 20503 文件**。

**验证（全部断网沙箱，零联网）**
- 离线端到端：播种 20763 文件约 7s；market/free-model/free-search/workbuddy/armory 5 次 `pnpm add` + peer sync 共约 10–14s，`reused 216, downloaded 0`，5 个 bundle 版本逐一校验通过。
- **真实打包产物冒烟**：用新 Mac asar 包的 `app.asar.unpacked/vendor` store + 元数据，`seedBundledPnpmStore(appRoot=…app.asar)` 播种后离线安装，同样零下载通过。
- 全量测试 **237 通过**（含新增播种硬链接/回退/幂等/跳过非空/元数据独立播种 6 例）。

**体积代价**：Mac zip 394MB → **523MB**（store 257.7MB + 元数据 22MB，压缩后约 +129MB），换取首启完全离线、免 ~250MB 下载与全部 registry 往返。store 在 asar 模式随 `vendor` 整目录 unpack，codesign 通过。

**最终产物（2026-12-08 17:25，全部含温 store + 元数据缓存 + 异步播种，SHA256 校验通过）**

| 产物 | 体积 | 说明 |
| ---- | ---- | ---- |
| `CoreAgent-mac-arm64.zip` | 523MB | asar + 温 store；真实打包产物断网首启冒烟通过 |
| `CoreAgent-mac-arm64.dmg` | 394MB | 从上述 zip 重建（ULMO + convert 收紧） |
| `CoreAgent-win-x64-setup.exe` | 546MB | asar + 温 store（322MB，含 host+win32 双平台 native）；7za 结构抽检确认 21365 个 store 文件 + 291 个元数据条目在包内 |

Win 侧跨编译第二遍补齐 win32-x64 optionals（libreoffice/ripgrep/koffi/node-addon/sharp/cua-windows + bridge 的 uv/meshcall），force pass 抓全平台 node-addon 变体。Win 离线首装无法在 mac 上跑 win32 pnpm 实测，需用户侧验证；结构与 store 完整性已确认。

异步播种版复验：真实 Mac 打包产物断网首启冒烟仍通过（播种 20763 文件约 7.3s、5 安装 + peer sync 约 13.9s、`downloaded 0`）；全量测试 237 通过。

体积代价说明：Mac zip +129MB、Win +145MB，换取首启完全离线（免 ~250MB 下载 + 全部 registry 往返）。后续可评估剔除非目标平台 native 以瘦身（store 内容寻址，按平台裁剪需借元数据映射，复杂度较高，暂不做）。

## 重打包（2026-12-08 20:34，含专家移出新会话模式 + 插件恢复页）

本轮两项改动已进编译产物并重新锁定（manifest `dist/index.js` 704962e8… /
`dist/client.js` a529d474…，与 dist 实测一致）。打包用 vendored
node 24.22.3 / pnpm 9.15.0；Electron 与 electron-builder-binaries 走
npmmirror 镜像绕过被重置的 GitHub（详见 .codex/knowledge/pitfalls.md）。

**最终产物（SHA256 全部 `shasum -a 256 -c` 通过）**

| 产物 | 体积 | SHA256 |
| ---- | ---- | ---- |
| `CoreAgent-mac-arm64.zip` | 547.9MB | `cb9cbae637be70d35f427fc59c7ad27bc1c5f4184ec3548de8f6f0abafe2db70` |
| `CoreAgent-mac-arm64.dmg` | 412.6MB | `5080111ecf28140fb6d64286aed88a790830e1c23902526899a60fa24a176234` |
| `CoreAgent-win-x64-setup.exe` | 573.1MB | `d4e7f4e393d2b381182c559770bc38ad5b26b45eddc5a505d0e19d460652f809` |

校验：Mac ad-hoc codesign valid on disk / satisfies Designated Requirement；
运行时导入冒烟 + packaged-pnpm-ok 9.15.0 + packaged-npm-ok 11.19.1 通过；
Win packaged-win-static-ok 通过，NSIS 内含 21370 个温 store 文件，
win32 native（require_builtin prebuilt napi-v9 / koffi / sharp / ripgrep /
uv / meshcall / cua-windows）7za 抽检齐全。Win 离线首装仍需用户侧实测。

## 重打包（2026-12-08 23:30，含 junction 安全删除 + Mac/Win 窗口拖动）

本轮两项修复：

1. **Windows 装插件删真包**：profile 的 runtime-bundle 链接是绝对 junction，
   递归 rmSync 跟随 junction 删掉安装目录真包（ENOENT package.json）。
   新增 `removeTreeSync`（lstat 遍历、链接 unlink 不跟随）替换全部递归删除点。
   回归 tests/remove-tree.test.ts。用户侧需重装新 Win 包恢复被删真包。
2. **窗口不能拖动**：harness 的 drag CSS 挂在 html[data-platform] 下而我们
   未设；但设了会切 desktop 模式、shortcuts 要求原生键盘桥导致客户端空壳。
   最终保持 web 模式，preload 自注入 drag CSS 到 harness 的 data-window-drag
   标记（Mac：侧边栏 logo 行 / 会话头 / 标签条；Win 同 + 40px 顶部 drag 条 +
   titleBarOverlay 原生窗口按钮，主题随 IPC 同步）。顺带修复沙箱 preload
   无法相对 require 的问题：scripts/bundle_preload.mjs 用 vite 自带 esbuild
   把 preload  bundle 成单文件。未动 runtime bundle，无需重锁。

验证：全量 34 文件 266 用例通过；Mac 真机探针（scripts/probe_window_drag.ts）
确认 3 个 drag 面 computed=drag、控件 no-drag、sidebar/composer 正常挂载；
Mac zip asar 抽检含 drag 区代码与 removeTreeSync；Mac ad-hoc 签名
valid on disk / satisfies Designated Requirement；Win NSIS 温 store 21365 文件。

**最终产物（SHA256 全部 `shasum -a 256 -c` 通过）**

| 产物 | 体积 | SHA256 |
| ---- | ---- | ---- |
| `CoreAgent-mac-arm64.zip` | 523MB | `f93251d23554c2c5ea156ac7e43a29c078c9408c1f613b6a6b71536472d906d3` |
| `CoreAgent-mac-arm64.dmg` | 394MB | `ad114af964f25aa0af539ab9eedb2ed6ae36e983c9764b6f750946bbb863f0ae` |
| `CoreAgent-win-x64-setup.exe` | 546MB | `59faca4aa9508cb5c05f8e1691fa5d2eb76ab0f084f272be2e74950b1ab23438` |

Win 侧拖动条与原生窗口按钮、离线首装仍需用户侧实测（mac 上无法跑 win32）。

## 仓库完整性审计与瘦身（2026-12-09）

完整性：构建/打包/运行所需代码均在仓库内，无对参考目录
（dsh-desktop-main / dsh-desktop-master）的代码引用；host 渲染端
（apps/desktop/src）服务于 harness-boot.html 启动/恢复页，属活代码；
compatibility/manifest.json 为 lock_extension_bundle 与打包必需；
plugins/dsh-bridge-next 已 vendored；vendor/node 与 vendor/pnpm 在盘；
CI 仅引用 pnpm scripts。清理后 `pnpm build` + 全量 34 文件 266 用例通过。

清理（仓库约 84G → 53G）：
- `.tmp/` 31G 探针/解包残留（nsis-x 30G 等），可再生，已删。
- 19 个已落地修复的一次性 probe/verify 脚本（零引用），删除前备份到
  `/tmp/coreagent-pruned-scripts-20261209.tar.gz`（仓库全 untracked，删不可逆）。
- 根目录 `connector-harness-marketplace.js`（762K 坏死 CJS dump，
  require 的 ./rolldown-runtime.js 等不存在，零引用）。
- AppleDouble `._*` 垃圾与空 `artifacts/` 目录。

保留：generate_connector_catalog / vendor_dsh_bridge / sync_expert_avatars
（维护/生成工具）、probe_ui_state / probe_window_drag（通用探针）、
node_modules / vendor / plugins / dist-packages（依赖、运行时、交付包）。
