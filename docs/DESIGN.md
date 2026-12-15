# CoreAgent 设计

## 产品方向

CoreAgent 是 DSH Harness 的企业级桌面发行层。官方 Harness 是主产品界面，
CoreAgent 负责窗口、私有 Runtime、本地持久化、安全边界、兼容治理与发布。
聊天、会话、工作区、插件、技能和模型选择继续由 DSH 提供，避免维护两套行为。

CoreAgent 提供：

- 统一中文界面和 CoreAgent 品牌。
- 默认只在本机回环地址运行的私有 Agent Runtime。
- 基于官方 DSH 市场服务的插件市场，以及基于官方技能注册表的技能浏览入口。
- DSH 固定版本、扩展契约检查、安全模式和可回滚升级基础。
- 打包、签名、更新、企业策略和插件信任的桌面承载层。

CoreAgent 不提供：

- 无鉴权的 LAN 或公网访问。
- 与 DSH 平行的聊天、模型或工作区数据模型。
- 绕过上游兼容检查的正式发行路径。
- 未经企业策略允许的第三方插件自动执行。

## 启动流程

1. Electron 打开本地中文启动页。
2. 主进程准备独立 CoreAgent Home 和 Profile。
3. Runtime Supervisor 校验 DSH 兼容清单。
4. 正常模式按 `dsh-base -> dsh-web-app -> CoreAgent Bundle` 启动本地 DSH。
5. 主进程解析一次性回环认证 URL，并加载到主窗口。
6. 页面加载后立即从窗口地址清除 token，只在主进程保留认证信息。
7. 应用退出时由 Electron 主进程统一停止 Runtime。

正常模式启动失败时，控制器自动尝试一次安全模式。安全模式使用独立 Profile，
只加载官方 `dsh-base` 与 `dsh-web-app`，不执行本地或第三方扩展 Bundle。

## 运行时边界

- 从应用依赖图解析 `@deepseek-ai/dsh/lib/bin.js`。
- 使用应用内 Node，不调用 shell、全局 Node 或全局 `dsh`。
- `DSH_HOME` 指向 CoreAgent 私有目录。
- 清理继承的 `DSH_*`、API Key、Token、Password 和 Secret 环境变量。
- 开发数据写到 `CoreAgent-Dev`，打包版写到系统用户数据目录下的 `CoreAgent`。
- 现有 DSH Home 只做只读指纹比对，不迁移、不混用、不覆盖。
- Runtime 默认只监听 `127.0.0.1`，端口由系统动态分配。

## 兼容治理

`compatibility/manifest.json` 把 CoreAgent 依赖的上游表面变成显式契约。正常
模式必须全部通过，安全模式只要求官方 base/web 能启动。

- DSH 版本不一致：正常模式停止。
- Patch Target 消失：正常模式停止。
- Client Slot 消失：正常模式停止。
- Onboarding 字段变化：正常模式停止，避免错误修改设置。
- CoreAgent Bundle 引擎不匹配：Bundle 不进入正常 Profile。
- CoreAgent Bundle 文件哈希不匹配：正常模式停止，不执行被替换的扩展代码。
- 开发 override：仅非打包环境有效，并在状态中显式标记。

升级 SOP 与插件不兼容处理见 `docs/UPSTREAM.md`。

兼容清单同时固定本地扩展 Bundle 中的 `package.json`、`cordis.patch.yml`、
服务入口和客户端入口 SHA-256。Profile 每次正常启动前都会重新校验，且拒绝
符号链接、目录穿越和缺失文件。

## 参考项目取舍

| 项目 | 借鉴内容 | CoreAgent 采用方式 |
| --- | --- | --- |
| `anywhere-labs/dsh-desktop` | DSH 插件化、上游固定版本、原样运行 | 继续使用 Patch、Slot 和本地 Bundle，不修改上游源码 |
| `dataelement/dsh-desktop` | 企业安全模式、兼容闸门、故障恢复、发布体系 | 采用兼容清单、官方 Bundle 安全模式、打包与 CI 验证 |
| `lencx/Minke` | 本地优先、系统凭据、更新包校验 | 采用回环网络、凭据隔离、更新签名和 SHA-256 要求 |

不采纳 Minke 式无鉴权远程开放访问。远程访问必须作为后续显式企业功能，具备
身份认证、设备授权、审计和网络策略，不能靠修改监听地址直接开放。

## 扩展界面

插件市场不维护第二套安装器。页面通过官方 `remote.pluginMarket` 读取受信任
目录，通过 `remote.pluginManager` 安装市场给出的固定版本，并在安装前展示
包名、作者、版本、Registry、安装来源和 DSH 兼容性。

社区 `dist/dsh-index.json` 已增长到约 21 MB，超过 jsDelivr 的 20 MB 单文件
限制，国内镜像会直接返回 `403 File size exceeded`；unpkg 在慢网络下也可能
长时间只传完部分内容。因此桌面端固定依赖
`dsh-plugin-catalog@2026.1214.34946`，主进程通过只监听 `127.0.0.1` 的临时
HTTP 服务发布随包索引，渲染端经安全 IPC 获取本次端口地址。默认“社区市场”
优先搜索本地快照，失败后才依次回退到远程社区源、固定版本 unpkg 源和用户
选择的源。

索引 URL 每次启动都会变化。统一的 `ensurePluginMarketSources()` 会移除旧的
CoreAgent 回环地址、补充当前地址，并保留用户已有自定义索引，不使用
`setIndexes()` 清空或覆盖配置。详情读取和安装沿用本次搜索成功的索引，避免
目录与详情来源不一致。首次文本查询需要由官方 `dsh-plugin-market` 构建
MiniSearch 索引，后续查询复用同一文档的内存索引。

成功读取的远程目录缓存 6 小时（`cacheTtlMs: 21600000`），降低冷启动时重复
下载大索引的概率；随包快照不依赖网络。插件详情中的 npm 包内文件按
`unpkg -> jsDelivr -> npmmirror` 顺序尝试。备用源解决可用性问题，但不改变
安装前展示来源、固定版本和兼容性的信任流程。

安装成功不能只依据按钮或安装器返回值。UI 必须要求 `application` 为
`applied` 或 `restart-required`，再调用 `listBundles()` 复核包已进入当前
Profile、版本一致、`enabled === true`、无 Bundle 加载错误；`applied` 状态还要
确认至少一个插件行具有运行入口。失败、取消、被覆盖、版本不符或无运行入口都
显示为安装未完成。

已安装插件和技能必须显示独立、可辨识的状态标记。插件详情从 DSH 详情文档
提取截图：包内相对路径经 `api/plugin-market/detail-file` 加载，外部截图只允许
无凭据的 HTTPS 地址，并设置 `no-referrer`。HTTP、协议相对地址、带账号密码的
URL 和目录穿越路径被拒绝。截图画廊最多展示 8 张，并支持点击查看大图。

DSH 0.2.3 的 `readEntryDetail` 当前需要五个参数：索引 URL、包名、版本、语言
和读取选项。插件安装依赖官方 `pluginManager` 调用 `pnpm`，因此打包版必须内置
固定版本 pnpm，并在隔离 Runtime 的 PATH 中优先暴露该目录；不能假定用户机器
或图形应用继承了 shell PATH。原始 npm 包只有 `pnpm.cjs`，POSIX 进程不会自动
解析 `.cjs` 扩展名，所以打包阶段还必须生成无扩展名的 `pnpm`/`pnpx` 可执行
入口。自检只能使用内置 Node 与 pnpm 目录，不能把开发机全局 pnpm 留在 PATH
中形成假通过。

技能页通过当前会话的官方 `remote.skills.list({ sessionId })` 读取技能注册表，
按 DSH 返回的模型调用和用户调用策略展示状态。用户可调用时才允许写入
`/skill ` 草稿。页面提供精选卡片、来源筛选、排序和搜索，并可通过桌面 preload
导入文件夹、单个 `SKILL.md`、ZIP 或创建标准技能。写入目标是 DSH 用户技能
目录；创建完成后通过官方注册表复核，不维护第二套技能索引。导入会拒绝符号
链接、路径穿越、同名覆盖和超大技能包。当前没有默认启用第三方
`dsh-skills-manager`；如后续接入，必须先验证其版本兼容、安装边界、信任模型
和故障隔离，不能让第三方管理插件进入安全模式。

## 工作区文件与网页侧栏

文件与网页能力直接复用 DSH 官方右侧栏：`ui-sidebar-files` 打开会话工作区，
`ui-sidebar-documentpreview` 负责 Word、PowerPoint、Excel、HTML 和纯文本预览，
`ui-sidebar-browser` 负责 HTTP(S) 页面。Browser 上游默认只对名为 `desktop` 的
Profile 启用，CoreAgent 通过 `cordis.patch.yml` 显式开启，并把
`ui-sidebar-browser` 纳入兼容清单校验。左侧栏底部不再重复注册“文件/浏览器”
按钮，入口保持在右侧栏引导页和快捷键中。

## 渲染与浏览器安全

- `contextIsolation: true`、`nodeIntegration: false`、`sandbox: true`。
- preload 只暴露 CoreAgent 白名单 IPC，并同时校验发送窗口身份与当前 Runtime
  Origin；启动页、开发页和已加载的 DSH Runtime 是唯一允许来源。
- 默认拒绝所有浏览器权限，只允许受信任 Runtime Origin 的剪贴板写入。
- 阻止 `webview`、弹出窗口和离开 Runtime Origin 的导航。
- HTTP(S) 外链交给系统浏览器。
- 打包版禁用 DevTools 与开发者快捷键。
- Runtime 页面不注入 Node；桌面临时能力仅通过 preload 合同暴露。

DSH 的 Cordis 客户端运行时使用 `new Function` 动态装载插件客户端，当前上游
版本无法在严格 `script-src 'self'` CSP 下运行。CoreAgent 不通过修改 DSH 或
移除插件机制来伪造安全结论；在保持本地回环、渲染进程沙箱和 Node 隔离的前提
下继续跟进上游 CSP 兼容性。

## 凭据与数据

当前 P0 由 DSH 私有 Home 的 Profile Patch 管理模型配置，文件和目录权限限制为
当前用户。CoreAgent 启动时保留已有 Profile Patch，不覆盖模型、插件或用户配置。
打包版与开发环境目录隔离，任何日志或 IPC 返回值都不能包含 API Key。

正式企业版要求把长期凭据迁移到 macOS Keychain、Windows Credential Manager
或企业密钥服务；本地配置文件只保存引用。插件和 Connector 凭据必须按来源、
环境和工作区隔离。

## 插件信任

- 默认只加载 CoreAgent 自带 Bundle 和官方白名单插件。
- 第三方插件必须显式启用，记录来源、版本、哈希和信任范围。
- 市场安装必须确认固定版本和安装来源，不使用未声明的浮动版本。
- 市场安装必须使用应用内置 pnpm，并对安装结果调用官方 Profile 列表复核。
- 市场目录允许有限主备源切换，但必须保留用户自定义索引，且详情和安装继续
  使用成功读取的索引。
- 插件失败不得阻断安全模式；修复或回滚后再恢复普通模式。
- 发布包应展示插件兼容范围，升级 DSH 前自动检查。
- 后续插件中心需要禁用、隔离、签名校验和审计日志。

## 更新与发布

正式发布前必须具备：

- macOS Developer ID 签名和公证。
- Windows x64 安装包与真实 Runtime 验证。
- 更新包 HTTPS 来源、发布者签名、SHA-256 和版本回滚保护。
- DSH、CoreAgent Bundle 与兼容清单的组合版本号。
- 崩溃报告与运行日志的脱敏、默认关闭遥测和企业策略控制。
- 发布前自动化执行单元测试、正常模式 UI 验收和安全模式验收。

当前 macOS ZIP 是未签名本地验证产物，不能作为正式企业安装包。
