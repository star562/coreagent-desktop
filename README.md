# CoreAgent

CoreAgent 是一个**本地优先**的 DSH Harness 桌面发行版，基于上游
`@deepseek-ai/dsh`（固定 `0.2.3-alpha.2`）构建。Electron 只负责窗口、私有
Runtime、生命周期、安全边界与安装包；聊天、会话、工作区、插件、技能与模型
配置直接复用官方 DSH Harness 界面，不维护平行 UI。

采用 **DSH-first** 路线：不修改上游源码，通过 Cordis Patch、Client Slot 与
本地 Bundle 做品牌和功能适配；升级由兼容清单（`compatibility/manifest.json`）、
正常模式严格校验和官方 Bundle 安全模式共同控制。

## 功能概览

- **插件市场**：已安装 / 发现合并在一页。默认读取随包
  `dsh-plugin-catalog@2026.1214.34946`，由主进程在 `127.0.0.1` 回环服务提供，
  远程社区源、官方目录和自定义源按需回退；支持用户自定义市场源并保留已有索引。
  详情含图标、README 截图画廊与大图预览；图片按
  `unpkg -> jsDelivr -> npmmirror` 回退。安装走应用内置 pnpm
  （`--ignore-scripts --ignore-workspace`），写入隔离 Profile 后经官方
  `pluginManager.listBundles()` 复核。
- **工作区文件与网页**：右侧栏原生提供“工作区文件”和“浏览器”；Word、PPT
  经 Office Kit 转 PDF 预览，Excel 和 HTML 在应用内渲染，HTTP(S) 页面在右侧
  栏打开。左侧底部不重复放置“文件/浏览器”按钮。
- **专家 · 技能 · 连接器**：默认常驻 `dsh-armory`，统一承载专家、技能与
  连接器市场，界面风格与应用其余页面一致。
- **免费搜索**：默认常驻 `dsh-free-search`，多引擎联网搜索与自动适配，
  入口在「设置 > 搜索引擎」。
- **免费模型**：默认常驻 `@ebony-vinyl/dsh-our-free-model`，入口在
  「设置 > Our Free Model」，使用上游原生页面。
- **自动化任务 / 远程与移动**：复用 DSH 官方自动化页面；agents-anywhere
  桥接提供远程连接与移动端配对。
- **窗口体验**：Mac 隐藏式标题栏 + 侧边栏/会话头/标签条拖动区；Windows
  原生最小化/最大化/关闭按钮 + 顶部拖动条，主题随页面同步。
- **可靠性**：插件恢复页与安全模式；junction 安全删除（Windows 不再误删
  安装目录真包）；温 pnpm store 使首启完全离线。
- **Office**：DSH 官方 Word / PowerPoint / Excel 创建、读取、编辑、转换。

## 环境要求

- Node.js 24（仓库通过 `pnpm setup:node` 自动准备 vendored 24.22.3）
- pnpm 9（`pnpm setup:pnpm` 准备 vendored 9.15.0；勿用系统 pnpm 10）
- macOS arm64 / Windows x64（Linux 可开发，打包产物面向 mac/win）

## 快速开始

```bash
git clone https://github.com/star562/coreagent-desktop.git coreagent-desktop
cd coreagent-desktop
corepack enable            # 或自备 pnpm 9
pnpm install --frozen-lockfile
pnpm setup:node            # 下载 vendored Node 24.22.3
pnpm setup:pnpm            # 准备 vendored pnpm 9.15.0
pnpm build
pnpm dev                   # 构建并启动 Electron + 私有 Runtime
```

开发数据位于 `CoreAgent-Dev`，打包版使用独立 `CoreAgent` 目录，互不干扰。
一次性认证 URL 只保留在主进程，不写日志/渲染进程。

> 开发壳的 Electron 主版本低于 Runtime 兼容门时，真机冒烟可设
> `CORECONA_ALLOW_UNVERIFIED_DSH=1` 临时绕过（仅开发环境）；打包版不受影响。

## 测试与验收

```bash
pnpm test                  # 构建 + 全量 vitest
pnpm verify:office         # 真实 Office 文件与 PDF 渲染冒烟
pnpm capture:ui            # 真实 Electron 界面/安装/布局验收
pnpm capture:ui:safe       # 安全模式验收
pnpm capture:ui:packaged   # 发行包正常/安全/损坏恢复验收
node --import tsx scripts/probe_window_drag.ts   # 窗口拖动冒烟
```

## 打包

```bash
export ELECTRON_BUILDER_BINARIES_MIRROR="https://cdn.npmmirror.com/binaries/electron-builder-binaries/"
pnpm package:mac           # zip + dmg
pnpm package:win           # NSIS 安装包
cd dist-packages && shasum -a 256 -c SHA256SUMS
```

- 产物：`CoreAgent-mac-arm64.zip` / `.dmg`、`CoreAgent-win-x64-setup.exe`、
  `SHA256SUMS`（均在 `dist-packages/`，不入库）。
- 国内网络：Electron zip 可预置到 `~/Library/Caches/electron/v<ver>/`，
  electron-builder-binaries 走上面的 npmmirror 镜像；温 store 仍走
  `registry.npmjs.org`（首次数分钟静默属正常）。
- 温 store 随包分发，全新用户首启离线初始化 Profile，不再重复下载。
- **Windows 旧版用户**：新版安装器会终止旧进程并清理只读属性；如果设备上
  仍是会跟随 junction 递归删除的极旧版本，请先卸载旧版再安装。

## 仓库结构

- `apps/desktop/`：Electron 壳、启动/恢复页渲染端、preload、Runtime 控制器。
- `packages/runtime-supervisor/`：私有 Runtime、兼容检查、安全 Profile、
  junction 安全删除（`removeTreeSync`）。
- `packages/agent-session/`、`connector-gateway/`、`workspace-index/`、
  `path-policy/`、`contracts/`：底层能力与契约。
- `plugins/coreagent-runtime/`：品牌 + 插件市场 + 适配 Bundle（Patch/Slot）。
- `plugins/dsh-bridge-next/`：vendored agents-anywhere 桥（预构建 lib 入库）。
- `connectors/system-info/`：系统信息连接器。
- `compatibility/manifest.json`：DSH 升级契约（版本/SHA-256/Slot）。
- `scripts/`：构建、打包、镜像、验收与通用探针。
- `tests/`：vitest 回归。`docs/`：设计、上游、插件矩阵、整改清单。

## 安全基线

- DSH 只从应用内依赖解析；Runtime 独立 Home/Profile/日志/凭据目录。
- 启动前清除继承的 `DSH_*` 与凭据类环境变量；日志脱敏 token/Bearer/密钥。
- 默认仅监听 `127.0.0.1`；无无鉴权 LAN/公网暴露。
- 主窗口 `contextIsolation` + 渲染沙箱 + 禁 Node 集成；preload 仅向受信
  Runtime Origin 暴露白名单 IPC（esbuild 单文件 bundle）。
- 阻止 webview/弹窗/非 Runtime Origin 导航；外链交系统浏览器。
- 正常 Profile 固定 `dsh-base -> dsh-web-app -> CoreAgent Bundle`；Bundle
  入口/Patch/Client 须匹配兼容清单 SHA-256，否则拒绝正常模式。
- 安全模式固定 `dsh-base -> dsh-web-app`，用于插件/升级故障恢复。

## GitHub 提交说明

以下内容**不入库**（`.gitignore`），clone 后按「快速开始」恢复：

- `node_modules/`（`pnpm install --frozen-lockfile` 恢复）
- `vendor/`（`pnpm setup:node` / `setup:pnpm` / `setup:node:win` 再生）
- `dist/`、`dist-electron/`、`dist-renderer/`（`pnpm build` 再生）
- `dist-packages/`（`pnpm package:*` 再生）、`.tmp/`、`artifacts/`、`coverage/`

入库的是源码、`pnpm-lock.yaml`、兼容清单、图标源、vendored 桥的预构建 lib
与文档；单文件均远小于 GitHub 100MB 限制。CI（`.github/workflows/ci.yml`）
在 mac/win 矩阵上执行 `setup:node` + `pnpm test` + 连接器安全检查。

## 升级与参考

升级步骤、失败处理与插件兼容策略见 `docs/UPSTREAM.md`；社区插件常驻/冲突
矩阵见 `docs/PLUGIN_MATRIX.md`；架构取舍见 `docs/DESIGN.md`。

架构参考：`anywhere-labs/dsh-desktop`（DSH 插件化、上游原样运行）、
`dataelement/dsh-desktop`（兼容闸门、安全恢复、企业发布）、
`lencx/Minke`（本地优先、更新校验、系统凭据管理）。

第三方许可见 `plugins/dsh-bridge-next/LICENSE` 与 `NOTICE`。上游 DSH 为
alpha 固定版本，升级须先更新兼容清单并通过全量验收。
