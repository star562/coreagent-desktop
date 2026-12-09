# CoreAgent 验收

## DSH-first 主界面

- [x] Electron 启动后直接加载官方中文 DSH Harness。
- [x] 首页不显示 CoreAgent 自建 Runtime 仪表盘。
- [x] 左侧导航移除与插件入口重复的“更多”菜单。
- [x] 窗口标题为 `CoreAgent`。
- [x] 上游“内测声明”不再显示。
- [x] 侧栏名称和首页 Hero 品牌均显示 `CoreAgent`。
- [x] 浅色和深色主题加载对应 CoreAgent Logo。
- [x] 窗口标题和页面标题持续保持 `CoreAgent`，不会被 DSH 页面回写覆盖。
- [x] 界面不显示 DeepSeek 登录、登录后获取 API Key 或等价的账号入口。
- [x] 未配置模型时显示 CoreAgent 模型提醒，已保存模型并重启后不再误弹。
- [x] `设置 > 模型 > 自定义设置` 支持 API 密钥、API 地址、模型 ID
  和显示名称。
- [x] 模型配置统一进入 DSH 设置，聊天端不维护第二套模型编辑器。
- [x] 模型 ID 与显示名称保存并重启后仍可恢复。
- [ ] 使用有效 API Key 完成真实聊天回复。

## 退出与 Office

- [x] 关闭窗口或从应用菜单退出时显示中文确认框。
- [x] 取消退出后窗口和本地 Runtime 保持运行。
- [x] 确认退出后只显示一次确认框，并在停止 Runtime 后退出。
- [x] 自动化验收可通过显式环境变量跳过退出确认。
- [x] DSH 内置 `office` 技能及 `dsh-office-kit`、`dsh-tool-office`
  依赖可解析。
- [x] `pnpm verify:office` 实际创建并重新读取 DOCX、PPTX、XLSX，再由
  LibreOffice Kit 渲染为 PDF。
- [ ] 打包版内置 Office 所需的 primary Python runtime，不依赖用户本机 Python。

## 免费模型

- [x] 正常模式首次启动默认安装
  `@ebony-vinyl/dsh-our-free-model@2.9.2`，不需要用户手动点击安装。
- [x] 默认安装写入隔离 Profile 的依赖和 Bundle 启用列表，并校验实际包目录、
  精确版本和 `dsh.bundle` 入口。
- [x] 设置中不显示 CoreAgent 自定义“免费模型”入口，只保留该 Bundle 提供的
  原生 `Our Free Model` 页面。
- [x] 固定 DSH 兼容运行版本为 `0.2.3-alpha.2`，安装失败不会阻断基础 Runtime。
- [x] 旧 Profile 绑定全局 pnpm store 时，通过影子依赖树重装、完整校验和原子
  替换迁移到 CoreAgent 私有 store；失败时保留原 `node_modules` 与锁文件。
- [x] 免费模型页面展示包名、精确版本、当前 DSH 版本、来源和本机回环策略。
- [x] 页面持续提示 DSH 兼容性、免费上游提示词留存、凭据和默认模型风险。
- [x] 免费模型不会自动启用局域网中继、读取系统凭据、替换默认模型或自动切换。

## 导航精简与自动化

- [x] 侧栏不再显示“更多”菜单。
- [x] 侧栏不再显示“能力中心”入口。
- [x] 新会话不再显示快捷任务条。
- [x] 新会话不再显示能力中心入口。
- [x] 自动化任务继续打开 DSH 官方 `schedules` 面板。
- [x] 自动化任务支持通过对话创建，并将完整提示词写入会话草稿。

## 插件市场

- [x] 左侧导航新增“插件市场”，使用 DSH 原生 keyed `main` 与
  `sidebar.panellist` Slot。
- [x] 市场通过官方 `remote.pluginMarket` 读取受信任社区索引。
- [x] 默认配置 jsDelivr 主索引和固定版本 unpkg 备用索引。
- [x] 补充主备源时保留用户已有自定义索引，不清空或覆盖目录配置。
- [x] 主索引请求超时时自动切换备用索引，并由后续详情和安装沿用成功索引。
- [x] 插件目录成功结果缓存 6 小时，详情包内文件按
  `unpkg -> jsDelivr -> npmmirror` 尝试。
- [x] 搜索、排序、分类、空状态、错误重试和加载更多可用。
- [x] 搜索在输入后异步执行，清空、分类切换、排序切换和重试都会刷新真实结果。
- [x] 默认按 npm 月下载量显示“热门下载”，插件卡和详情页显示月下载量，
  同时保留推荐和最近发布排序。
- [x] 插件卡展示名称、包名、作者、版本、说明、分类和安装状态。
- [x] 已安装插件显示绿色勾选和“已安装”标记，安装完成后卡片状态同步刷新。
- [x] 详情页展示固定安装来源、Registry、项目主页和兼容版本。
- [x] 详情页展示插件图标与 README 截图画廊，相对图片经 DSH 详情文件路由加载。
- [x] 点击截图可打开大图预览；外部图片只允许无凭据 HTTPS 地址。
- [x] 安装前显示来源、版本、兼容性与风险确认，取消不会安装。
- [x] 安装完成后复核 Profile 依赖、包目录、版本、启用状态和运行入口。
- [x] 内置 pnpm 使用 `--ignore-workspace`，开发数据或测试 Home 位于源码仓库内
  时不会误用父级 workspace 和开发机全局 store。
- [x] 在隔离 Home 中真实安装 `dsh-plan-note@0.1.2`，界面、卡片标记、Profile
  与包目录同时确认成功。
- [x] 使用 `dsh-codinput@0.6.2` 验证详情截图实际加载，并完成大图预览截图。
- [x] 使用 `dsh-status-rotator@0.38.0` 验证 README 中 HTTPS 绝对图片地址加载。
- [x] 浅色、深色与 `1080x720` 下无横向溢出。

## 技能

- [x] 左侧导航新增“技能”，使用 DSH 原生 keyed `main` 与
  `sidebar.panellist` Slot。
- [x] 技能通过当前会话的官方 `remote.skills.list({ sessionId })` 读取。
- [x] 搜索、空状态、无会话状态、错误状态和技能详情可用。
- [x] 技能卡正确区分“模型/手动”“仅模型”“仅手动”和“不可调用”。
- [x] 已安装技能显示绿色勾选和“已安装”标记，并显示已安装技能计数。
- [x] 可从用户可调用的技能详情创建 `/skill ` 对话草稿。
- [x] 提供精选技能、全部技能、来源筛选、排序和搜索。
- [x] “添加技能”提供查找、上传和创建入口。
- [x] “创建技能”进入 `/skills-create` 对话，由模型补齐需求后调用
  `skills_create`，不维护平行表单编辑器。
- [x] `skills_create` 写入 `<DSH_HOME>/skills/<name>/SKILL.md` 和标准 DSH
  配置，拒绝路径穿越、符号链接与同名覆盖。
- [x] 技能支持图标和主题元数据，卡片按元数据渲染图标、分类与已安装标记。
- [x] 上传支持文件夹、单个 `SKILL.md` 和 ZIP，并拒绝符号链接、路径穿越、
  同名覆盖和超大技能包。
- [x] 技能页提供“技能市场”按钮，并通过弹窗打开在线市场。
- [x] 技能市场支持 ClawHub 与 skills.sh 两个公开来源。
- [x] 技能市场支持在线关键词搜索、来源切换、热门排序、加载、错误和空状态。
- [x] 技能市场展示来源、作者/仓库、下载量、安装量和安装状态。
- [x] 技能市场输入关键词后只展示该查询的在线结果；早发请求不会覆盖新查询，
  `pptx` 实测返回 151 条匹配且 Anthropic Office 技能标记为“已内置”。
- [x] 技能市场与技能页使用 Apple 风格玻璃材质弹窗，浅色和深色下一次加载
  即可筛选，不会因安装状态变化重复请求热门目录。
- [x] ClawHub ZIP 与 skills.sh 文件包都经过本地路径、数量、体积和同名冲突校验。
- [x] 技能市场安装后交给 DSH 官方技能目录，刷新后可回到技能列表使用。
- [x] 创建技能写入标准 `SKILL.md`，经 DSH 文件监听刷新后出现在技能卡片中。
- [x] 真实 Electron 验收确认创建文件已落盘，且新技能由官方注册表返回。
- [x] 真实 Electron 验收确认创建技能带图标元数据，并在技能卡片中显示。
- [x] 未接入第三方 `dsh-skills-manager` 时，页面明确使用 DSH 官方技能目录。
- [x] 浅色、深色与 `1080x720` 下无横向溢出。

## 桌面与安全边界

- [x] 认证 URL 仅由 Electron 主进程持有，最终窗口 URL 不含 token。
- [x] 外部链接交给系统浏览器，离开 Runtime Origin 的导航被阻止。
- [x] 主窗口启用 `contextIsolation`、渲染进程沙箱并移除 Node 访问。
- [x] preload 校验发送窗口与当前 Runtime Origin，只暴露白名单 IPC。
- [x] 阻止 webview 和弹出窗口；浏览器权限默认拒绝。
- [x] 打包版关闭 DevTools。
- [x] DSH 只从应用内依赖解析，不使用 PATH 中的全局 `dsh`。
- [x] 开发数据使用 CoreAgent-Dev，打包版使用独立 CoreAgent 目录。
- [x] 启动前移除继承的 `DSH_*` 与常见凭据环境变量。
- [x] Runtime 日志脱敏 token、Bearer 和常见密钥字段。
- [x] 现有 DSH Home 控制文件在启动前后完成指纹比对。
- [x] 默认只监听 `127.0.0.1`，未开放 LAN 或公网访问。

## 兼容与恢复

- [x] `compatibility/manifest.json` 校验 DSH、Bundle、Patch Target、Client
  Slot 与 Onboarding 契约。
- [x] CoreAgent Bundle 入口、Patch 和 Client 文件 SHA-256 与兼容清单一致。
- [x] 正常 Profile 按 `dsh-base -> dsh-web-app -> CoreAgent Bundle` 加载。
- [x] 安全 Profile 仅加载 `dsh-base -> dsh-web-app`。
- [x] 正常模式遇到不兼容契约时停止，不执行未经验证的 CoreAgent Bundle。
- [x] 真实 `--safe-mode` 启动并确认标题为 `CoreAgent - 安全模式`。
- [x] 损坏的 CoreAgent Bundle 触发正常模式失败后自动恢复为安全模式。
- [ ] 开发环境 `CORECONA_ALLOW_UNVERIFIED_DSH=1` 仅返回显式 override 状态。
- [x] 兼容清单覆盖新增的 `settings.section` Client Slot。

## 社区插件治理

- [x] 逐项评估用户指定的 27 个社区插件，记录常驻、可选、互斥和高风险结论。
- [x] 明确记忆类五选一，Office、搜索、文件上下文和 Agent 行为能力不能重复启用。
- [x] 明确 `dsh-plugin-workspace-archive` 是当前唯一建议默认常驻的社区插件。
- [x] 明确遥测、Hooks、Rules 和 Automation 在企业环境默认关闭。
- [x] 对同名多来源插件要求先固定 Owner、包名、版本和上游来源。

## 界面与布局

- [x] `1440x940` 与 `1080x720` 无横向溢出。
- [x] 插件市场与技能页在 `1080x720` 下完成真实数据终态截图，不截取加载中状态。
- [x] 技能市场弹窗在 `1440x940` 与 `1080x720` 下无横向溢出。
- [x] 真实 Electron 截图包含浅色、深色、插件市场、技能、技能市场、
  自动化会话、模型设置和窄窗口状态。
- [x] 应用内不显示技术性 Runtime 首页或内测声明。
- [x] 关闭应用时 `/plugins/events` 的预期长连接中断不会污染错误验收。

## 分发

- [x] 生成 `dist-packages/CoreAgent-mac-arm64.zip` 与 `SHA256SUMS`。
- [x] 打包产物的 DSH Runtime、内置 Node 和本地 Bundle 路径正确。
- [x] 打包产物内置 `pnpm@9.15.0`，Runtime PATH 优先指向
  `vendor/pnpm/bin`。
- [x] 发行 ZIP 包含无扩展名、可执行的 `pnpm` 与 `pnpx` 入口。
- [x] 打包自检使用仅含内置 Node 和 pnpm 的 PATH 执行 `pnpm --version`。
- [x] 在移除开发机全局 pnpm 的 PATH 后，发行 ZIP 中真实安装
  `dsh-plan-note@0.1.2` 成功，并复核 Profile、版本和运行入口。
- [x] 发行 ZIP 中模拟 jsDelivr 超时后，市场通过固定版本 unpkg 备用源加载；
  `dsh-codinput@0.6.2` 详情打开且 6 张 README 截图加载成功。
- [x] 在相同隔离 PATH 下真实安装 `dsh-theme-jing-chiyang@1.3.0` 成功，
  并复核 Profile、版本和运行入口。
- [x] 包内关键 CoreAgent Runtime 模块可独立导入。
- [x] 发行 ZIP 的 SHA-256 校验通过。
- [x] 当前发行 ZIP 大小为 `437,046,989` bytes，SHA-256 为
  `3623bc44f4a221a82efc9b83d336e4bdf315d2037f00b5b35e038fb6c9e38c1d`。
- [x] 解压后的正常模式通过真实 Electron UI 验收。
- [x] 解压后的显式安全模式通过真实 Electron UI 验收。
- [x] Bundle 损坏时正常模式失败并自动恢复为安全模式。
- [x] 自动化验收使用独立 Electron userData，不受已运行实例影响。
- [ ] 与上游 Cordis 动态插件兼容的严格 CSP。
- [ ] Developer ID 签名与公证。
- [x] 生成 `dist-packages/CoreAgent-mac-arm64.dmg`，包含应用与
  `Applications` 拖放入口。
- [x] DMG 通过 `hdiutil verify` 完整性校验。
- [x] 当前 DMG 大小为 `746,301,728` bytes，SHA-256 为
  `17dde4a93b92b4975e503daab871cba2388ae8eeb1ca1632459121f5e6a6c078`。
- [ ] Windows x64 安装包与真实 Runtime 验证。
- [ ] 更新包来源、签名、SHA-256 和回滚校验。
- [ ] 插件白名单、第三方来源信任范围和签名校验。
- [ ] 系统 Keychain / Windows Credential Manager 凭据托管。

## 实验性底层能力

以下能力保留独立测试和调试入口，不作为默认桌面界面验收项：

- [x] MCP 连接器运行在独立 PID 与独立工作区。
- [x] 连接器工具经过显式白名单过滤。
- [x] 请求超时会终止连接器并使用新 PID 重启。
- [x] 已实现健康检查和连续三次失败熔断。
- [x] ACP 任务流支持执行、计划、问答三种模式。
- [x] 工作空间索引与文本预览拒绝越界路径和符号链接。
