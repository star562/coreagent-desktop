# DSH 0.3.0 整体升级清单

目标：dsh `0.2.3-alpha.2` → `0.3.0-rc.4`，同步升级全部常驻扩展。
约束：应用版本保持 `0.0.2`；构建、测试、打包完成后先交用户实测，**用户确认后才推送发布**。

## 上游目标版本（已查证）

| 组件 | 当前 | 目标 | 依据 |
| --- | --- | --- | --- |
| @deepseek-ai/dsh | 0.2.3-alpha.2 | 0.3.0-rc.4 | npm，engines node ^24.22.3（vendor node 满足） |
| @deepseek-ai/cordis | 4.2.0-alpha.1 | ~4.2.1 | dsh 0.3.0-rc.4 依赖声明 |
| @deepseek-ai/schemastery | 3.20.0-alpha.1 | ~3.20.1 | 同上 |
| cordis-plugin-group/include/loader | 1.2.0-alpha.1 | ~1.2.1 | dsh 依赖 include/loader ~1.2.1 |
| cordis-plugin-timer | 1.3.0-alpha.1 | ~1.3.1 | dsh 依赖 ~1.3.1 |
| AA 桥接 | dsh-bridge-next 自建 2.2.0-desktop | @agents-anywhere/dsh-agent-bridge 1.2.1 | peer 含 >=0.3.0-0；内嵌 connector v3（AA Desktop 运行时自动让渡） |
| dsh-connect-workbuddy | 5.35.2 | 5.43.1 | 5.39.0 起支持 0.3.x；5.43.1 engines <0.4.0-0 |
| dsh-armory | 2.5.19 | 2.5.21 | 2.5.21 针对 0.3.0-rc.4 实测修复项目 MCP 回归 |
| @ebony-vinyl/dsh-our-free-model | 2.9.2 | 3.1.5 | peer 含 ^0.3.0-rc.1 |
| dsh-free-search | 0.9.88 | 1.4.5 | engines <0.4.0-0，peer 含 ^0.3.0-0 |

## 任务清单

- [x] 1. 版本锁定点升级：根 package.json overrides（含 `@deepseek-ai/dsh-*` 统一 override）、runtime-supervisor/agent-session/desktop 依赖、PEER_PINNED、CORE_AGENT_DSH_BASELINE、RESIDENT_BUNDLES、runtime-bundle engines 与依赖
- [x] 2. 桥接替换：移除 plugins/dsh-bridge-next 本地 fork，新增 scripts/vendor_dsh_agent_bridge.mjs 内置 @agents-anywhere/dsh-agent-bridge@1.2.1 预编译包；更新 profile-installer 链接/依赖、protectedPluginNames、manifest residentBundles、打包脚本与冒烟测试
- [x] 3. 核对旧桥接提供的 UI/功能面：新桥接内嵌 connector v3（AA Desktop 运行时自动让渡），注册 main 列 agent-bridge 页 + 插件详情设置段 + 会话视图 tab；旧 OnboardingManager/Python connector 测试已移除，新增内置契约测试
- [x] 4. compatibility/manifest.json：全部字段已对 0.3.0-rc.4 实物复核通过；`remote.session` 契约改钉 dsh-client-ui-model-selection，新增 `models/catalog` 契约（0.3.0 移除 session.modelCatalog，brand.js 已改调 models.catalog）
- [x] 5. runtime-bundle 与 brand.js 适配：modelCatalog→models.catalog；UI 三模式验收通过（正常/安全/minimal），runtime-bundle 连接器注册经 P0 冒烟验证
- [x] 6. CUA 默认启用影响评估：仅新增约 3 个工具（cua_run_code/cua_get_api_reference/cua_reset），不触发 128 上限；主防线仍是连通器 on-demand 工具加载，保持上游默认启用
- [x] 7. 本地模型配置核对：CoreAgent 不写入图片配置，pi-ai 图片缩图迁移只影响用户自定义字段；Profile AST 合并保留未知字段，无需改动
- [x] 8. 测试更新并全量通过：41 个文件 291 项测试全部通过（含真实兼容闸门与 Runtime 重启守卫）
- [x] 9. Mac/Windows 打包完成；修复打包版 zod 闭包缺失导致 CoreAgent bundle 不加载（品牌/自定义全回退）的关键 bug
- [x] 10. 打包版真机验收通过（正常/安全/故障恢复）；体积优化落地（Mac installed 2.2→1.3GB）；官方连通器安装修复经真实 runtime 验证补丁生效；交用户实测
- [ ] 11. 用户确认后：git 提交并推送（未确认前不得推送）

## 进展记录

- 2026-12-23：完成上游兼容性查证（见上表），建立清单。
- 2026-12-23：完成版本锁定升级与桥接替换代码改动；0.3.0 中 dsh-cua-bundle 拆分为 dsh-cua/dsh-computer-use/dsh-cua-animations；WorkBuddy 5.43.1 上游已修复 client-inject 声明，移除对应兼容补丁；免费模型升至 3.1.5、免费搜索升至 1.4.5。
- 2026-12-23：兼容闸门实测通过（patchTargets/slots/onboarding 不变）；修复 lockfile 残留旧 peer 快照（cordis-plugin-group、31 个 dsh 内部包），需删除根 lockfile 与 node_modules/.pnpm/lock.yaml 后 --force 重解析；PROFILE_PEER_OVERRIDES 补齐 7 个 0.3.0 新内部包。
- 2026-12-23：真实 Electron UI 验收适配 0.3.0 模型设置（保存通知移除→以持久化文件为准；新增 API 密钥校验→测试填占位密钥；空模型行阻断保存→清理空行；折叠模型行→展开读取；安全模式无预置提供商→跳过模型编辑段）。正常/安全/minimal 三模式全部通过，P0 冒烟 10/10。
- 2026-12-23：打包脚本适配——CUA provider 基线改用静态导入常量；meshcall 仅 ESM 导出，冒烟改 resolve package.json；warm store/target-optionals registry 默认改 npmmirror（COREAGENT_NPM_REGISTRY 可覆盖），解决 CN 网络下载卡顿。
- 2026-12-23：用户实测反馈打包版自定义全失（菜单/logo/弹窗回退上游）。定位为 materializePluginDependencyClosure 因桥接 vendored zod v4 而跳过拷贝 zod v3 到 plugins/node_modules，CoreAgent bundle import 失败。修复后打包版真机验收通过，品牌与「专家·技能·连接器」等自定义恢复。
- 2026-12-23：体积分析——installed mac ~2.2GB，主因新桥 claude-agent-sdk 原生 CLI ~395MB/平台 + 0.3.0 更大依赖图 + warm store ~671MB。Claude CLI 仅编排 Claude Code 时用，可裁剪（待用户确认）。
- 2026-12-23：体积优化落地——裁掉桥接内 Claude Code CLI 原生二进制（按需加载，DSH 共享/移动连接不用），并把桥接从 warm store 首轮安装移除（桥接内置链接，独有依赖不必进 store）。Mac DMG 616→323MB、ZIP 832→440MB、installed 2.2→1.3GB；warm store 671→141MB。打包版真机验收通过。
- 2026-12-23：官方连通器安装修复——根因是连通器目录解析到 `0.0.0-stage` 占位版本（无 dsh.bundle）被 installBundle 拒绝。宿主侧 runtime bundle 包装 pluginManager.installBundle（typert 用 Reflect.get 动态分发，自有属性包装可拦截），把官方 @deepseek-ai/dsh-* 的 staging spec 归一化到基线版本（真实版本带 bundle）；桌面桥 validateBundleManifest 放宽为允许非 bundle 包以纯依赖安装。单测确证拦截与归一化。
- 2026-12-23：新增根 vitest.config.ts，只跑 tests/ 并排除 .tmp/dist-packages/node_modules，避免捕获_home 下载的插件产物测试被误扫。
- 2026-12-24：连通器补丁关键修正——runtime bundle 必须把 pluginManager 加入 inject，否则 ctx.get 在兄弟作用域取不到服务、补丁不生效。真实 runtime 启动确认标记生效（MARKER_PRESENT: true）。最终 Mac/Windows 包重建。
- 2026-12-24：定位打包版官方连通器仍报 `declares no dsh.bundle` 的真正根因——打包版 `pnpm view` 走 `vendor/node/bin/npm` 兼容脚本，脚本原来请求 npm 缩写元数据（`application/vnd.npm.install-v1+json`），导致 `dsh` / `description` 字段被裁掉，`pluginManager.inspect()` 误判为 not-bundle。随后在 IPv6 路由不可达的网络中又暴露出 Node `fetch` 的 `ETIMEDOUT` 与 DSH 无法识别网络错误、不回退 npmmirror 的问题。修复：兼容脚本始终请求完整 packument（`Accept: application/json`）并保留 `description`；启动即 `dns.setDefaultResultOrder("ipv4first")`，异常输出 npm 风格网络错误码（`ECONNRESET`/`ETIMEDOUT`/`FETCH_ERROR`/`ERR_PNPM_FETCH_5xx`）触发 DSH 源回退；运行时与 pnpm 环境追加 `NODE_OPTIONS=--dns-result-order=ipv4first`；宿主/客户端的 `inspect` 与 `installBundle` 都归一化 `0.0.0-stage`。真实链路 `pnpm view → CoreAgent npm 脚本` 验证 npmjs/npmmirror 均返回 `dsh.bundle`。
