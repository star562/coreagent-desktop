# DSH 上游基线与升级

CoreAgent 固定上游运行时栈。升级必须可验证、可回滚，不能让一次 DSH 更新
直接破坏用户会话、插件或桌面启动能力。

| 组件 | 当前基线 | 权威来源 |
| --- | --- | --- |
| DSH | `0.2.3-alpha.2` | `pnpm-lock.yaml`、runtime-supervisor 依赖 |
| Runtime Node | `24.22.3` | `scripts/setup_node_runtime.sh` |
| Electron | `39.x` | `apps/desktop/package.json`、`pnpm-lock.yaml` |
| pnpm | `9.15.0` | 根 `packageManager` |

## 兼容契约

`compatibility/manifest.json` 是 CoreAgent 对 DSH 的扩展契约，包含：

- `dshVersion`：精确固定的 DSH 版本。
- `cordisVersion` 与 `cordisPlugins`：同一发布代的 Cordis 运行时与插件锁定。
- `bundles`：正常模式必须按顺序加载的 Bundle。
- `extensionBundle`：本地扩展 Bundle 名称及关键文件 SHA-256。
- `patchTargets`：CoreAgent 依赖的 Cordis Patch 标识。
- `slots`：品牌 UI 依赖的 Client Slot。
- `remoteContracts`：插件市场、插件管理器、技能、模型目录和设置读取依赖的
  Remote Service 与文件标记。
- `onboarding`：跳过上游内测声明所用的受控配置字段与版本。
- `testedAt`：最近一次人工兼容复核日期。

启动前会同时检查 DSH、`dsh-web-app`、CoreAgent Bundle 的版本，Patch Target、
Client Slot、Onboarding 字段、Bundle 自身的 `engines.dsh`，以及 Bundle
入口、Patch 和客户端文件 SHA-256。Runtime Node 版本、Electron 主版本和
Bundle 加载顺序也必须与清单一致。任何一项不匹配，正常模式都会拒绝启动。

## 正常升级流程

1. 新建升级分支，只修改一个运行时层，不同时升级 Electron、Node 和 DSH。
2. 更新 DSH 精确版本、`pnpm-lock.yaml`、兼容清单和 CoreAgent Bundle
   `engines.dsh`。
3. 逐项复核 `dsh-web-app/cordis.patch.yml`、Sidebar/Conversation Client Slot
   、Settings Models 的 Onboarding 契约，以及 `remoteContracts` 中的市场、
   插件管理器、技能、模型目录与设置服务。
4. 重新构建 CoreAgent Bundle，执行 `pnpm bundle:lock` 更新
   `package.json`、`cordis.patch.yml`、`dist/index.js` 和
   `dist/client.js` 的 SHA-256。
5. 执行 `pnpm install`，确认没有把全局 `dsh` 或全局 Node 带入启动链。
6. 执行 `pnpm test`，先通过静态兼容检查和 Runtime/Profile 单元测试。
7. 执行 `pnpm capture:ui` 与 `CORECONA_TEST_AGENT_PRESET=minimal pnpm capture:ui`，
   使用真实 Electron 验证中文 Harness、品牌 Slot、Profile Patch 持久化、
   模型提醒、插件市场、技能调用策略、minimal Agent 预设、浅深主题和两种
   窗口尺寸。
8. 执行 `pnpm capture:ui:safe`，确认官方安全 Profile 仍能启动。
9. 注入一个故意失效的本地 CoreAgent Bundle，确认正常模式失败后自动进入安全
   模式，且安全模式不加载该 Bundle。
10. 执行 `pnpm package:mac`，再执行 `pnpm capture:ui:packaged` 对 ZIP 校验、
    正常模式、安全模式和自动恢复做验收。
11. 记录版本、测试结果、已知不兼容点和回滚版本后，才允许进入发布流程。

## 不兼容处理

### Patch Target 或 Client Slot 消失

正常模式停止，不加载 CoreAgent Bundle。应用自动尝试安全模式，仅启动官方
`dsh-base` 与 `dsh-web-app`，保留基础聊天、会话、工作区和设置能力。修复
Patch/Slot 后再恢复正常模式，不允许用强制覆盖掩盖客户端崩溃。

### CoreAgent Bundle 版本或引擎不匹配

正常模式停止，Bundle 不进入 Profile。安全模式使用独立 `coreagent-safe`
Profile，不创建本地 Bundle 链接，因此不会执行不兼容代码。

### CoreAgent Bundle 文件被替换

兼容清单中的 SHA-256 与任一关键 Bundle 文件不一致时，正常模式停止。安全
模式不读取该 Bundle，因此仍能保留官方界面。发布构建必须整体更新版本和哈希，
不能只替换单个文件来绕过校验。

### 上游内测声明契约改变

如果版本或字段发生变化，正常模式兼容检查失败，安全模式仍可启动官方界面。
升级负责人应重新确认跳过内测声明是否符合上游行为，再更新清单；不得盲目放宽
检查。

### 第三方插件故障

企业发行版默认只把官方白名单插件加入 Profile。插件市场只读取配置的受信任
目录，安装前展示固定版本、作者、Registry、安装来源和兼容范围。第三方插件
必须显式信任、记录来源和版本，并在独立故障域中运行。插件导致正常模式失败时，
安全模式负责恢复，修复或回滚插件后再加载。禁用、隔离、签名校验和企业白名单
仍属于正式发布前要求。

技能页当前读取 DSH 官方技能注册表，不默认安装第三方 `dsh-skills-manager`。
如果后续接入，该插件必须与市场插件一样经过版本、来源、权限和故障隔离审查。

### Profile Patch 持久化

DSH 0.2.3 起，UI 设置以 `profiles/<name>/cordis.patch.yml` 为准。CoreAgent
启动时只补齐受控的 locale 与 onboarding 条目，不重建或清空已有 Profile
Patch；升级检查必须确认模型、插件和用户配置在重启后仍然存在。

## 开发绕过

仅开发环境可通过以下变量绕过严格契约检查：

```bash
CORECONA_ALLOW_UNVERIFIED_DSH=1 pnpm dev
```

该路径会显示 `unverified-override` 状态，打包版和正式发布禁止使用。正常模式
仍不会在插件崩溃时静默继续；安全模式是独立恢复路径。

## 回滚

发布包必须与 DSH 版本、兼容清单和 CoreAgent Bundle 版本一起版本化。回滚时
回退整个组合，不单独替换某一个 Bundle。用户 CoreAgent Home 与现有 DSH Home
保持分离，回滚不得删除或覆盖用户原有 DSH 数据。
