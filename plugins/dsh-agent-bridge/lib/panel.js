window.__ModuleLoader__.load({
	id: "@agents-anywhere/dsh-agent-bridge",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react_jsx_runtime = require("react/jsx-runtime");
		// src/panel/entry-registry.ts
		const BRIDGE_PANEL_ID = "agent-bridge";
		const BRIDGE_VIEW_ID = "agent-bridge";
		const BRIDGE_PACKAGE_NAME = "@agents-anywhere/dsh-agent-bridge";
		/**
		* Keep Agent Bridge's main-column page and Plugins detail section registered and toggle
		* its sidebar entry according to placement preferences. CoreAgent only surfaces Agent
		* Bridge in the left sidebar; conversation tabs are intentionally not registered.
		*/
		function registerBridgeEntrySlots(ctx, { label, placement, components }) {
			const slots = ctx.slots;
			const face = { placement };
			slots.inject("main", () => slots.register({
				name: "main",
				key: BRIDGE_PANEL_ID,
				locale: "agent-bridge",
				inject: () => face
			}, components.Page));
			let configSection;
			let sidebar;
			const disposeDynamic = () => {
				sidebar?.();
				configSection?.();
				sidebar = void 0;
				configSection = void 0;
			};
			const sync = () => {
				const current = placement.getSnapshot();
				if (current === void 0) {
					disposeDynamic();
					return;
				}
				if (components.Section !== void 0 && configSection === void 0) {
					const Section = components.Section;
					configSection = slots.inject("plugins.bundle.config", () => slots.register({
						name: "plugins.bundle.config",
						key: BRIDGE_PACKAGE_NAME,
						locale: "agent-bridge",
						inject: () => face
					}, Section));
				}
				if (current.sidebar && components.Glyph !== void 0 && sidebar === void 0) {
					const Glyph = components.Glyph;
					sidebar = slots.inject("sidebar.panellist", () => slots.register({
						name: "sidebar.panellist",
						id: BRIDGE_PANEL_ID,
						order: 55,
						locale: "agent-bridge",
						label,
						inject: () => face
					}, Glyph));
				} else if (!current.sidebar && sidebar !== void 0) {
					sidebar();
					sidebar = void 0;
				}
			};
			ctx.effect(() => {
				const unsubscribe = placement.subscribe(sync);
				sync();
				return () => {
					unsubscribe();
					disposeDynamic();
				};
			}, "agent bridge entries");
		}
		// src/panel/icons/next.png
		var next_default = "data:image/png;base64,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";
		// src/panel/icons/beta.png
		var beta_default = "data:image/png;base64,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";
		// src/panel/icons/official.png
		var official_default = "data:image/png;base64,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";
		// src/panel/i18n.ts
		/**
		* Bilingual (`zh` / `en`) dictionary and template formatter for the Agent Bridge panel UI.
		* Pure TypeScript (no React or DSH runtime imports) so host, browser, and unit-test builds
		* share one authoritative dictionary verified at compile time and runtime.
		*/
		const PANEL_ZH = {
			"title": "Agent Bridge",
			"language": "zh",
			"common.ready": "已就绪",
			"common.notReady": "未就绪",
			"common.attention": "需注意",
			"common.retry": "重试",
			"common.loading": "正在读取…",
			"common.save": "保存",
			"common.saving": "保存中…",
			"common.copied": "已复制",
			"common.cancel": "取消",
			"common.ok": "正常",
			"common.failed": "失败",
			"common.checking": "检查中…",
			"common.checkAgain": "重新检查",
			"common.refreshStatus": "刷新状态",
			"common.reset": "重置",
			"tabs.navLabel": "功能分区",
			"tabs.connections": "连接",
			"tabs.autostart": "自动启动",
			"tabs.settings": "设置",
			"tabs.logs": "日志",
			"tabs.display": "显示",
			"tabs.orches": "Orches",
			"count.connections.one": "{count} 个连接",
			"count.connections.other": "{count} 个连接",
			"count.sessions.one": "{count} 个会话",
			"count.sessions.other": "{count} 个会话",
			"count.watchers.one": "{count} 个订阅",
			"count.watchers.other": "{count} 个订阅",
			"count.configs.one": "{count} 个配置",
			"count.configs.other": "{count} 个配置",
			"connections.aapPort": "端口 {port}",
			"connections.liveConnecting": "正在连接实时状态流…",
			"connections.liveReconnecting": "实时更新已中断，正在重连；当前显示上次状态。",
			"connections.portFallback": "配置的端口 {port} 不可用（{reason}），已自动改用当前端口。",
			"connections.localService": "本地服务",
			"connections.serviceStatus": "运行状态",
			"connections.localServiceDesc": "DSH ACP 与原生 AAP v0.1 协议网关状态",
			"connections.refresh": "刷新连接状态",
			"connections.commandLabel": "连接命令",
			"connections.copyCommand": "复制命令",
			"connections.aapEndpoints": "AAP 协议端点",
			"connections.aapEndpointsDesc": "查看实例标识、本地 MeshCall 路由与 stdio 命令",
			"connections.aapExpand": "展开 AAP 协议端点",
			"connections.aapCollapse": "收起 AAP 协议端点",
			"connections.instanceId": "实例 ID",
			"connections.meshcallServices": "MeshCall 服务",
			"connections.meshcallRouter": "MeshCall Router",
			"connections.meshcallHttp": "MeshCall HTTP",
			"connections.aapStdioCommand": "AAP stdio 命令",
			"connections.copyAap": "复制 AAP 命令",
			"connections.networkPort": "网络与端口",
			"connections.listenPort": "监听端口",
			"connections.listenPortHint": "0 或留空为自动分配，1024–65535 为固定端口；下次重启插件或 DSH 后生效，端口占用时自动回退随机端口",
			"connections.listenPortInvalid": "请输入 0 或 1024–65535 之间的整数",
			"connections.overridden": "已由环境变量或插件配置覆盖",
			"autostart.enableLabel": "自动启动 DSH",
			"autostart.enableDesc": "客户端连接时，若 DSH 未运行则自动启动。",
			"autostart.configsLabel": "启动配置",
			"autostart.checking": "检测中…",
			"autostart.check": "检测",
			"autostart.done": "完成",
			"autostart.manage": "管理",
			"autostart.currentTag": "当前",
			"autostart.unavailableTag": "不可用",
			"autostart.runningTag": "运行中",
			"autostart.availableTag": "可用",
			"autostart.issueJoiner": "；",
			"autostart.copyArgs": "复制参数",
			"autostart.appDefaultActiveLabel": "{title}（默认启动配置）",
			"autostart.appDefaultSetLabel": "将 {title} 设为默认启动配置",
			"autostart.appDefaultActiveTitle": "当前默认启动配置",
			"autostart.appDefaultSetTitle": "设为默认启动配置",
			"autostart.cannotRemoveRunning": "无法移除当前运行中的应用",
			"autostart.removeConfigTitle": "移除此启动配置",
			"autostart.removing": "移除中…",
			"autostart.remove": "移除",
			"autostart.defaultApp": "默认应用",
			"autostart.defaultAppEmpty": "暂无可用应用，请先手动启动 DSH。",
			"autostart.noConfigAvailable": "暂无可用的启动配置，请先手动启动 DSH。",
			"autostart.windowPlatformHint": "当前平台启动时可能打开窗口。",
			"autostart.timeoutLabel": "启动等待时间（秒）",
			"autostart.timeoutHint": "1–600，默认 90",
			"autostart.timeoutInvalid": "请输入 1–600 之间的整数",
			"autostart.expandDetailsTitle": "展开详情",
			"autostart.collapseDetailsTitle": "收起详情",
			"autostart.expandAppDetailsLabel": "展开 {title} 详情",
			"autostart.collapseAppDetailsLabel": "收起 {title} 详情",
			"autostart.detailAppId": "应用 ID",
			"autostart.detailVersion": "版本",
			"autostart.detailRuntime": "程序路径",
			"autostart.detailCliEntry": "CLI 入口",
			"autostart.detailDshHome": "数据目录",
			"autostart.detailProfileDir": "Profile 目录",
			"autostart.removeCurrentHint": "当前正在运行的配置无法移除。",
			"autostart.removeConfigHint": "从自动启动列表中移除此配置（不会删除本地数据目录）。",
			"autostart.cliWebCommandLabel": "启动命令",
			"autostart.cliWebCommandHint": "最高优先级；填写后将直接执行此命令启动（如自定义 profile 或参数），并覆盖下方的端口与地址设置；留空则使用默认启动方式",
			"autostart.cliWebCommandMultiline": "不支持包含换行符的多行命令，请填写单行命令",
			"autostart.cliWebCommandTooLong": "启动命令过长（最多 2048 个字符）",
			"autostart.cliWebOverriddenByCommand": "已由启动命令覆盖",
			"autostart.cliWebPortLabel": "Web 监听端口",
			"autostart.cliWebPortHint": "留空跟随 DSH 默认（通常为 3080）；可填 1024–65535 指定固定端口，填 0 由系统随机分配",
			"autostart.cliWebPortInvalid": "请输入 0 或 1024–65535 之间的整数",
			"autostart.cliWebHostLabel": "Web 监听地址",
			"autostart.cliWebHostHint": "留空跟随 DSH 默认（通常为 127.0.0.1）；仅支持具体本机 IPv4 / IPv6 地址，不支持 0.0.0.0 或 ::",
			"autostart.cliWebHostWildcard": "不支持 0.0.0.0 或 :: 等通配地址，请填写具体本机 IP 地址",
			"autostart.cliWebHostInvalid": "请输入有效的本机 IPv4 或 IPv6 字面量地址",
			"diagnostics.title": "诊断与环境",
			"diagnostics.runtimeTitle": "本地运行环境",
			"diagnostics.passedSummary": "{passed}/{total} 项通过",
			"diagnostics.allPassed": "所有本地运行环境、启动脚本与配置均正常。",
			"diagnostics.failedPrefix": "{label}：{detail}",
			"diagnostics.notReady": "ACP / AAP 服务尚未就绪。",
			"diagnostics.needsAttention": "异常",
			"diagnostics.repairing": "修复中…",
			"diagnostics.repairLauncher": "修复启动脚本",
			"diagnostics.copy": "复制诊断",
			"diagnostics.viewLogs": "查看日志",
			"diagnostics.detailsTitle": "诊断详情",
			"diagnostics.expandDetails": "展开诊断详情",
			"diagnostics.collapseDetails": "收起诊断详情",
			"diagnostics.repairSettingsHint": "请在「自动启动 → 启动等待时间」中点击「保存」。",
			"diagnostics.checkFailed": "异常",
			"diagnostics.lastStart": "最近一次启动",
			"diagnostics.lastStartSucceeded": "成功",
			"diagnostics.privacyHint": "复制诊断信息含本机路径、客户端信息和会话标题。",
			"checkLabel.Launcher": "启动脚本",
			"checkLabel.Plugin": "插件文件",
			"checkLabel.Runtime": "运行环境",
			"checkLabel.Startup settings": "启动设置",
			"checkLabel.Router settings": "监听端口设置",
			"checkLabel.Stream settings": "流式输出设置",
			"checkLabel.Connector settings": "Connector 设置",
			"display.sidebarLabel": "在左侧边栏显示",
			"display.sidebarDesc": "左侧边栏加一个 Agent Bridge 入口，点开直接进入这个页面。",
			"performance.title": "性能",
			"performance.streamOptimizeLabel": "流式输出优化",
			"performance.streamOptimizeDesc": "长文本输出时自动降低刷新频率，减少卡顿与流量消耗。",
			"logs.tab.all": "全部",
			"logs.tab.plugin": "插件",
			"logs.tab.bootstrap": "启动前诊断",
			"logs.sourceNavLabel": "日志来源",
			"logs.paused": "已暂停",
			"logs.pausedUpdates": "已暂停刷新",
			"logs.updatingInterval": "每 2 秒刷新",
			"logs.runtimeTitle": "运行日志",
			"logs.runtimeSubtitle": "插件、Bridge 与 Connector 统一运行日志 · 点击查看详情",
			"logs.copyLogs": "复制日志",
			"logs.copyOutput": "复制输出",
			"logs.copy": "复制",
			"logs.resume": "继续刷新",
			"logs.pause": "暂停刷新",
			"logs.refresh": "刷新",
			"logs.levelFilterLabel": "日志级别筛选",
			"logs.updatedAt": "更新于 {time}",
			"logs.showingEntries": "已显示 {count} 条",
			"logs.showingLines": "已显示 {count} 行",
			"logs.noneLoaded": "尚未读取到日志",
			"logs.loadingRuntime": "正在读取运行日志…",
			"logs.runtimeReadError": "运行日志读取失败。请点击“刷新”重试。",
			"logs.viewportLabel": "运行日志视图",
			"logs.connectorUnavailable": "暂未检测到 Connector 运行日志。Connector 启动或生成日志文件后，日志会在此统一展示。",
			"logs.viewBootstrap": "查看启动前诊断",
			"logs.emptyRuntime": "暂无运行记录。连接启动或收到请求后，日志会显示在这里。",
			"logs.entriesLabel": "运行日志记录",
			"logs.outcome.success": "成功",
			"logs.outcome.failure": "失败",
			"logs.outcome.pending": "进行中",
			"logs.outcome.notice": "提示",
			"logs.outcome.info": "记录",
			"logs.loadOlderEntries": "加载更早的 200 条",
			"logs.bootstrapTitle": "启动前诊断",
			"logs.bootstrapSubtitle": "当前启动失败与本地进程引导输出 · 独立于统一运行日志",
			"logs.connectorLogsReadError": "Connector 日志读取失败，请重试。",
			"logs.startupFailureReadError": "启动失败详情读取失败，请刷新重试。",
			"logs.currentFailures": "当前启动失败",
			"logs.terminalLabel": "Connector 终端输出",
			"logs.loadOlderLines": "加载更早的 200 行",
			"logs.emptyBootstrap": "暂无启动前诊断输出。Connector 进程拉起与错误输出会显示在这里。",
			"logs.openFolder": "打开日志目录",
			"logs.openFolderError": "无法打开日志目录。",
			"connector.status.starting": "正在启动…",
			"connector.status.conflict": "进程冲突",
			"connector.status.desktopStopped": "桌面端未启动",
			"connector.status.managedDesktop": "由桌面端管理",
			"connector.status.managedOtherInstance": "由其他实例管理",
			"connector.status.managedExternal": "由外部进程管理",
			"connector.status.stopped": "未运行",
			"connector.status.waitingSignIn": "等待授权登录…",
			"connector.status.chooseEnrollment": "待选择上线模式",
			"connector.status.online": "在线",
			"connector.status.connecting": "正在连接…",
			"connector.status.error": "连接异常",
			"connector.status.offline": "已离线（仅本机）",
			"connector.mode.encrypted": "端到端加密",
			"connector.mode.normal": "普通模式",
			"connector.mode.notEnrolled": "未选择",
			"connector.user.notSignedIn": "未登录",
			"connector.user.device": "已登录设备",
			"connector.user.signedIn": "已登录",
			"connector.delegated.desktopStopped": "桌面端未启动",
			"connector.delegated.desktopStoppedDesc": "检测到本机已安装 Agents Anywhere 桌面端，已停用插件内置 Connector。请启动桌面端以开启远程连接。",
			"connector.delegated.desktop": "桌面端接管",
			"connector.delegated.otherInstance": "其他实例接管",
			"connector.delegated.external": "外部进程接管",
			"connector.delegated.desktopDesc": "Agents Anywhere 桌面端正在运行，远程连接已交由桌面端管理。",
			"connector.delegated.otherInstanceDesc": "检测到其他 DSH 实例或外部 Connector 正在运行，已自动复用以避免重复启动。",
			"connector.delegated.externalDesc": "已交由外部 aa-connector 进程接管",
			"connector.openWeb": "打开 Web",
			"connector.remoteConnection": "远程连接",
			"connector.remoteStateLabel": "远程连接状态",
			"connector.modeOnline": "在线",
			"connector.modeOffline": "离线",
			"connector.launching": "正在启动…",
			"connector.launchDesktop": "启动 Agents Anywhere",
			"connector.opening": "正在打开…",
			"connector.openDesktop": "打开 Agents Anywhere",
			"connector.waitingAuthTitle": "等待浏览器授权登录",
			"connector.waitingAuthDesc": "完成授权后将自动返回，请核对下方授权码。",
			"connector.pending.title": "请在浏览器中完成登录",
			"connector.pending.descPrefix": "完成授权后将自动返回。授权码：",
			"connector.pending.openBrowser": "在浏览器中打开",
			"connector.pending.copyCode": "复制授权码",
			"connector.pending.checkNow": "立即检查",
			"connector.signInTitlePrefix": "登录 ",
			"connector.signInDesc": "在手机或 Web 端访问这台电脑上的 DSH 与其他 Agent、会话和工作空间。",
			"connector.signInCloud": "登录 Agents Anywhere Cloud",
			"connector.or": "或",
			"connector.selfHostedLabel": "连接到你自己的 Agents Anywhere 服务实例",
			"connector.selfHostedBtn": "连接自建服务器",
			"connector.selfHostedPlaceholder": "输入服务器地址，例如 https://your-server.com",
			"connector.serverPlaceholder": "例如 http://127.0.0.1:8080",
			"connector.connectServer": "连接服务器",
			"connector.useDifferentServer": "更换服务器",
			"connector.continueWithAgents": "使用 Agents Anywhere 继续",
			"connector.invalidCustomServerUrl": "请输入有效的 HTTP 或 HTTPS 服务器地址（不含账号密码或查询参数）。",
			"connector.invalidServerUrl": "请输入有效的 http:// 或 https:// 地址",
			"connector.legalPrefix": "继续即表示同意",
			"connector.termsOfService": "用户条款",
			"connector.legalAnd": "和",
			"connector.privacyPolicy": "隐私政策",
			"connector.legalSuffix": "。",
			"connector.enrollEncrypted": "加密模式上线（推荐）",
			"connector.enrollNormal": "普通模式上线",
			"connector.goOnline": "上线",
			"connector.goOffline": "离线",
			"connector.desktopVerifyError": "无法确认 Agents Anywhere 桌面端是否正在运行，请检查进程查询权限后重试。",
			"connector.disabledDesc": "开启后将在插件内运行 Agents Anywhere Connector，供手机和 Web 端远程连接。",
			"connector.conflictDesc": "检测到本机 Connector 锁文件被占用或冲突，请检查运行进程后刷新。",
			"connector.preparingDesc": "正在准备远程接入进程，可刷新状态或手动启动。",
			"connector.enableRemote": "开启远程接入",
			"connector.startingAction": "启动中…",
			"connector.startConnector": "启动 Connector",
			"connector.pairingSasPrefix": "配对码：",
			"connector.pairingAllow": "允许配对",
			"connector.pairingApprove": "确认配对",
			"connector.pairingReject": "拒绝",
			"connector.runtime.autoStartOn": "自动启动已开启",
			"connector.runtime.disabled": "已关闭",
			"connector.runtime.desktopStopped": "由桌面端管理（未启动）",
			"connector.runtime.desktopRunning": "由桌面端管理",
			"connector.runtime.otherInstance": "由其他实例管理",
			"connector.runtime.externalProcess": "由外部进程管理",
			"connector.autoStartLabel": "自动启动本机 Connector",
			"connector.autoStartDesc": "在插件内运行 Agents Anywhere Connector，使手机或 Web 端可连接 DSH 与本机其他 Agent；检测到桌面端运行时将自动交由桌面端管理。",
			"connector.autoUpdateLabel": "自动更新内置 Connector",
			"connector.autoUpdateDesc": "在兼容当前插件协议的前提下，自动拉取 Agents Anywhere 最新 Connector 修复，无需升级整个插件。",
			"connector.versionLabel": "内置 Connector 版本",
			"connector.bundledBaseline": "插件内置版本",
			"connector.tagHotUpdated": "热更新",
			"connector.tagBundled": "内置",
			"connector.checkUpdates": "检查更新",
			"connector.update.checkingTitle": "正在检查内置 Connector 更新…",
			"connector.update.checkFailed": "检查失败",
			"connector.update.updated": "已更新",
			"connector.update.updatedTitle": "已热更新至 {version}",
			"connector.update.updatedTitleWithTime": "已热更新至 {version}（{time}）",
			"connector.update.skipped": "已跳过新版",
			"connector.update.upToDate": "已是最新",
			"connector.update.upToDateTitle": "已是最新版本",
			"connector.update.upToDateTitleWithTime": "已是最新版本（{time} 检查）",
			"connector.update.available": "发现新版",
			"connector.update.incompatible": "需升级插件",
			"connector.update.incompatibleWithMessage": "需升级插件：{message}",
			"connector.update.fetchError": "无法获取更新清单",
			"connector.update.notice": "更新提示",
			"connector.runtimeTitle": "Connector 运行信息",
			"connector.runtimeDesc": "查看当前进程、设备标识与本地数据目录",
			"connector.runtimeExpand": "展开 Connector 运行信息",
			"connector.runtimeCollapse": "收起 Connector 运行信息",
			"connector.detailsExpand": "展开 Connector 详细信息",
			"connector.detailsCollapse": "收起 Connector 详细信息",
			"connector.sourceLabel": "Connector 来源",
			"connector.sourceCached": "热更新缓存",
			"connector.sourceBundled": "插件内置",
			"connector.deviceId": "设备 ID",
			"connector.serverUrl": "服务地址",
			"connector.process": "运行进程",
			"connector.dataDir": "数据目录",
			"connector.aboutTitle": "关于",
			"connector.resources": "相关链接",
			"connector.linkDownload": "下载桌面端",
			"connector.linkCommunity": "内测交流群",
			"connector.linkAapProtocol": "AAP 协议",
			"connector.linkGithub": "GitHub",
			"connector.accountTitle": "账号",
			"connector.signOut": "退出登录",
			"connector.signOutBtn": "退出",
			"connector.signOutCloseLabel": "关闭退出登录确认",
			"connector.signOutConfirmDesc": "退出登录后，本机 Agents Anywhere 远程连接将停止。确定要退出登录吗？",
			"connector.signingOut": "正在退出…",
			"connector.signOutConfirmBtn": "确认退出",
			"orches.policy.heading": "模型选择",
			"orches.policy.inspecting": "加载中…",
			"orches.policy.refreshModels": "刷新模型",
			"orches.policy.defaultModel": "默认模型",
			"orches.policy.defaultModelHint": "DSH 会话未指定模型时使用此项。",
			"orches.policy.followDefault": "跟随 Agent 默认",
			"orches.policy.followDefaultWithValue": "跟随 Agent 默认 ({value})",
			"orches.policy.defaultEffort": "默认思考程度",
			"orches.policy.defaultEffortHint": "DSH 会话未指定思考程度时使用此项。",
			"orches.policy.allowSelection": "允许 DSH 会话选择模型与思考程度",
			"orches.policy.allowSelectionHint": "开启后，DSH 会话可从下方授权模型中，为协调给此 Agent 的任务选择模型和思考程度。保存后立即对新任务生效。",
			"orches.policy.allowedModels": "DSH 会话可选择的模型",
			"orches.policy.selectAll": "全选",
			"orches.policy.clear": "清空",
			"orches.policy.discovering": "正在读取该 Agent 支持的模型列表…",
			"orches.policy.noModels": "暂未发现可选模型；点击右上角「刷新模型」获取。",
			"orches.policy.validationEmpty": "保存前请至少选择一个模型。",
			"orches.summaryActive": "本机已发现 {installedCount} 个 Agent（{readyCount} 个已启用），支持通过 DSH 协调本机 Agent 及接入 ACP 客户端。",
			"orches.summaryInactive": "Connector 未激活，请在「连接」页登录或等待 Agents Anywhere Connector 就绪。",
			"orches.rescanning": "扫描中…",
			"orches.rescan": "重新扫描",
			"orches.enableLabel": "启用 Orches 多 Agent 协调",
			"orches.readyBadge": "{readyCount} 个可用",
			"orches.disabledBadge": "已停用",
			"orches.enableDesc": "通过 DSH 统一协调本机其他 Agent，支持实时流式查看、原生工具卡片与审批联动；同时可通过下方 ACP 命令接入支持 ACP 协议的外部客户端。",
			"orches.agentsRegion": "本机 Agent 列表",
			"orches.agent.notInstalled": "未安装",
			"orches.agent.running": "运行中",
			"orches.agent.starting": "启动中",
			"orches.agent.error": "异常",
			"orches.agent.disabled": "未启用",
			"orches.agent.protocols": "AAP / ACP",
			"orches.agent.enableLabel": "启用 {name}",
			"orches.agent.collapse": "收起 {name} 详情",
			"orches.agent.expand": "展开 {name} 详情",
			"orches.agent.routeHint": "Orches 协调路由 · 可在 DSH 会话中协调此本机 Agent 执行任务",
			"orches.agent.copyRoute": "复制路由",
			"orches.agent.acpHint": "ACP 客户端命令 · 在外部 ACP 客户端中填入此命令，通过 Connector 连接此 Agent",
			"orches.agent.copyAcp": "复制 ACP 命令",
			"orches.agent.notDetectedHint": "本机暂未检测到该 Agent；安装后点击右上角「重新扫描」即可识别并启用。",
			"orches.uninstalledSummary.one": "{count} 个 Agent · 安装后点击右上角「重新扫描」即可启用",
			"orches.uninstalledSummary.other": "{count} 个 Agent · 安装后点击右上角「重新扫描」即可启用",
			"orches.collapseUninstalled": "收起未安装 Agent",
			"orches.expandUninstalled": "展开未安装 Agent",
			"orches.emptyTitle": "暂无本机 Agent",
			"orches.emptyRescanDesc": "安装外部 Agent CLI 后，点击右上角「重新扫描」即可在列表中看到它们。",
			"orches.emptySignInDesc": "完成 Connector 授权后，即可在此统一管理本机发现的所有 Agent。",
			"orches.bindingsTitle": "会话绑定（持久化上下文）",
			"orches.bindingsCount.one": "{count} 条绑定",
			"orches.bindingsCount.other": "{count} 条绑定",
			"orches.clearingBindings": "清空中…",
			"orches.clearBindings": "清空全部绑定",
			"orches.bindingsHint": "记录 DSH 协调本机 Agent 时建立的持久化会话映射，重启插件后仍可延续上下文继续多轮协作。",
			"orches.bindingsEmpty": "尚无会话绑定。通过 DSH 协调本机 Agent 后会自动记录。",
			"orches.expandBindings": "展开会话绑定",
			"orches.collapseBindings": "收起会话绑定",
			"orches.binding.fromSession": "来自会话「{title}」",
			"orches.unbind": "解除绑定",
			"app.tooltip": "ID：{id}\n程序：{runtime}\n数据目录：{dshHome}\nProfile 目录：{profileDirectory}",
			"app.tooltipWithCli": "ID：{id}\n程序：{runtime}\nCLI 入口：{cliEntry}\n数据目录：{dshHome}\nProfile 目录：{profileDirectory}",
			"app.issue.missingProfile": "Profile 目录不存在：{path}",
			"app.issue.invalidLaunch": "无法确定该应用的启动方式",
			"app.issue.invalidCliProfile": "CLI Profile 不可用：{reason}",
			"app.detect.emptyWithPruned": "已清理 {pruned} 条失效配置；当前暂无可用配置。",
			"app.detect.empty": "当前暂无可用配置。",
			"app.detect.summaryBase": "共检测 {total} 项：{okCount} 项可用",
			"app.detect.summaryIssues": "{issueCount} 项异常",
			"app.detect.summaryPruned": "已清理 {pruned} 条失效残留",
			"app.detect.joiner": "，",
			"error.unavailable": "插件管理服务尚未就绪，请确认插件已启用后重试。",
			"error.invalid": "插件管理服务返回了无效数据，请重试。",
			"error.http": "读取插件管理信息失败（HTTP {status}）。"
		};
		const PANEL_EN = {
			"title": "Agent Bridge",
			"language": "en",
			"common.ready": "Ready",
			"common.notReady": "Not ready",
			"common.attention": "Attention",
			"common.retry": "Retry",
			"common.loading": "Loading…",
			"common.save": "Save",
			"common.saving": "Saving…",
			"common.copied": "Copied",
			"common.cancel": "Cancel",
			"common.ok": "OK",
			"common.failed": "Failed",
			"common.checking": "Checking…",
			"common.checkAgain": "Check again",
			"common.refreshStatus": "Refresh status",
			"common.reset": "Reset",
			"tabs.navLabel": "Bridge sections",
			"tabs.connections": "Connections",
			"tabs.autostart": "Auto-start",
			"tabs.settings": "Settings",
			"tabs.logs": "Logs",
			"tabs.display": "Display",
			"tabs.orches": "Orches",
			"count.connections.one": "{count} connection",
			"count.connections.other": "{count} connections",
			"count.sessions.one": "{count} session",
			"count.sessions.other": "{count} sessions",
			"count.watchers.one": "{count} watcher",
			"count.watchers.other": "{count} watchers",
			"count.configs.one": "{count} config",
			"count.configs.other": "{count} configs",
			"connections.aapPort": "Port {port}",
			"connections.liveConnecting": "Connecting to live status updates…",
			"connections.liveReconnecting": "Live updates interrupted. Reconnecting; showing last snapshot.",
			"connections.portFallback": "Configured port {port} was unavailable ({reason}); fell back to the active port.",
			"connections.localService": "Local service",
			"connections.serviceStatus": "Service status",
			"connections.localServiceDesc": "Local DSH ACP & native AAP v0.1 bridge status",
			"connections.refresh": "Refresh connections",
			"connections.commandLabel": "Connection command",
			"connections.copyCommand": "Copy",
			"connections.aapEndpoints": "AAP endpoints",
			"connections.aapEndpointsDesc": "Inspect instance ID, local MeshCall endpoints, and stdio command",
			"connections.aapExpand": "Expand AAP endpoints",
			"connections.aapCollapse": "Collapse AAP endpoints",
			"connections.instanceId": "Instance ID",
			"connections.meshcallServices": "MeshCall services",
			"connections.meshcallRouter": "MeshCall Router",
			"connections.meshcallHttp": "MeshCall HTTP",
			"connections.aapStdioCommand": "AAP stdio command",
			"connections.copyAap": "Copy AAP",
			"connections.networkPort": "Network & port",
			"connections.listenPort": "Listen port",
			"connections.listenPortHint": "0 or blank for automatic, 1024–65535 for a fixed port; takes effect on restart and falls back automatically if busy",
			"connections.listenPortInvalid": "Enter 0 or a whole number from 1024 to 65535",
			"connections.overridden": "Overridden by env var or plugin config",
			"autostart.enableLabel": "Automatically start DSH",
			"autostart.enableDesc": "Start DSH when a client connects if it is not running.",
			"autostart.configsLabel": "Startup configurations",
			"autostart.checking": "Checking…",
			"autostart.check": "Check",
			"autostart.done": "Done",
			"autostart.manage": "Manage",
			"autostart.currentTag": "Current",
			"autostart.unavailableTag": "Unavailable",
			"autostart.runningTag": "Running",
			"autostart.availableTag": "Available",
			"autostart.issueJoiner": "; ",
			"autostart.copyArgs": "Copy args",
			"autostart.appDefaultActiveLabel": "{title} (default startup configuration)",
			"autostart.appDefaultSetLabel": "Set {title} as default startup configuration",
			"autostart.appDefaultActiveTitle": "Current default startup configuration",
			"autostart.appDefaultSetTitle": "Set as default startup configuration",
			"autostart.cannotRemoveRunning": "Cannot remove the currently running application",
			"autostart.removeConfigTitle": "Remove this startup configuration",
			"autostart.removing": "Removing…",
			"autostart.remove": "Remove",
			"autostart.defaultApp": "Default application",
			"autostart.defaultAppEmpty": "No application detected yet. Start DSH manually first.",
			"autostart.noConfigAvailable": "No startup configuration is available. Start DSH manually.",
			"autostart.windowPlatformHint": "Startup may open a window on this platform.",
			"autostart.timeoutLabel": "Startup timeout (seconds)",
			"autostart.timeoutHint": "1–600, 90 by default",
			"autostart.timeoutInvalid": "Enter a whole number from 1 to 600",
			"autostart.expandDetailsTitle": "Expand details",
			"autostart.collapseDetailsTitle": "Collapse details",
			"autostart.expandAppDetailsLabel": "Expand {title} details",
			"autostart.collapseAppDetailsLabel": "Collapse {title} details",
			"autostart.detailAppId": "App ID",
			"autostart.detailVersion": "Version",
			"autostart.detailRuntime": "Executable",
			"autostart.detailCliEntry": "CLI entry",
			"autostart.detailDshHome": "Data directory",
			"autostart.detailProfileDir": "Profile directory",
			"autostart.removeCurrentHint": "The currently running configuration cannot be removed.",
			"autostart.removeConfigHint": "Remove this configuration from auto-start (local data directory is kept).",
			"autostart.cliWebCommandLabel": "Launch command",
			"autostart.cliWebCommandHint": "Highest priority; when set, runs this command directly (e.g. custom profile or flags) and overrides the port and host below; leave blank to use default launch",
			"autostart.cliWebCommandMultiline": "Multi-line commands are not allowed; enter a single-line command",
			"autostart.cliWebCommandTooLong": "Launch command is too long (max 2048 characters)",
			"autostart.cliWebOverriddenByCommand": "Overridden by launch command",
			"autostart.cliWebPortLabel": "Web listen port",
			"autostart.cliWebPortHint": "Leave blank for DSH default (usually 3080); enter 1024–65535 for a fixed port, or 0 for an OS-assigned port",
			"autostart.cliWebPortInvalid": "Enter 0 or a whole number from 1024 to 65535",
			"autostart.cliWebHostLabel": "Web listen host",
			"autostart.cliWebHostHint": "Leave blank for DSH default (usually 127.0.0.1); enter a concrete local IPv4/IPv6 literal, wildcards 0.0.0.0 and :: are not allowed",
			"autostart.cliWebHostWildcard": "Wildcard addresses like 0.0.0.0 or :: are not allowed; enter a concrete local IP literal",
			"autostart.cliWebHostInvalid": "Enter a valid concrete IPv4 or IPv6 address literal",
			"diagnostics.title": "Diagnostics",
			"diagnostics.runtimeTitle": "Local runtime environment",
			"diagnostics.passedSummary": "{passed}/{total} passed",
			"diagnostics.allPassed": "All local runtime, launcher, and configuration checks passed.",
			"diagnostics.failedPrefix": "{label}: {detail}",
			"diagnostics.notReady": "Service is not ready.",
			"diagnostics.needsAttention": "Needs attention",
			"diagnostics.repairing": "Repairing…",
			"diagnostics.repairLauncher": "Repair launcher",
			"diagnostics.copy": "Copy",
			"diagnostics.viewLogs": "View logs",
			"diagnostics.detailsTitle": "Diagnostic details",
			"diagnostics.expandDetails": "Expand diagnostic details",
			"diagnostics.collapseDetails": "Collapse diagnostic details",
			"diagnostics.repairSettingsHint": "Click Save under Auto-start → Startup timeout to save the configuration again.",
			"diagnostics.checkFailed": "Failed",
			"diagnostics.lastStart": "Last start",
			"diagnostics.lastStartSucceeded": "Succeeded",
			"diagnostics.privacyHint": "Diagnostics JSON includes local paths, client information, and session titles.",
			"checkLabel.Launcher": "Launcher",
			"checkLabel.Plugin": "Plugin",
			"checkLabel.Runtime": "Runtime",
			"checkLabel.Startup settings": "Startup settings",
			"checkLabel.Router settings": "Router settings",
			"checkLabel.Stream settings": "Stream settings",
			"checkLabel.Connector settings": "Connector settings",
			"display.sidebarLabel": "Show in the left sidebar",
			"display.sidebarDesc": "Adds an Agent Bridge entry to the left sidebar that opens this page.",
			"performance.title": "Performance",
			"performance.streamOptimizeLabel": "Optimize streaming output",
			"performance.streamOptimizeDesc": "Slows refresh frequency during long responses to keep scrolling smooth and cut traffic.",
			"logs.tab.all": "All",
			"logs.tab.plugin": "Plugin",
			"logs.tab.bootstrap": "Bootstrap",
			"logs.sourceNavLabel": "Log source",
			"logs.paused": "Paused",
			"logs.pausedUpdates": "Updates paused",
			"logs.updatingInterval": "Updates every 2 seconds",
			"logs.runtimeTitle": "Runtime logs",
			"logs.runtimeSubtitle": "Unified Plugin, Bridge, and Connector runtime logs · Click for details",
			"logs.copyLogs": "Copy",
			"logs.copyOutput": "Copy",
			"logs.copy": "Copy",
			"logs.resume": "Resume updates",
			"logs.pause": "Pause updates",
			"logs.refresh": "Refresh",
			"logs.levelFilterLabel": "Log level filter",
			"logs.updatedAt": "Updated at {time}",
			"logs.showingEntries": "Showing {count} entries",
			"logs.showingLines": "Showing {count} lines",
			"logs.noneLoaded": "No logs loaded yet",
			"logs.loadingRuntime": "Loading runtime logs…",
			"logs.runtimeReadError": "Unable to read runtime logs. Click Refresh to try again.",
			"logs.viewportLabel": "Runtime log viewport",
			"logs.connectorUnavailable": "Connector runtime logs are not available yet. Logs will appear here once Connector starts or writes log files.",
			"logs.viewBootstrap": "View pre-startup diagnostics",
			"logs.emptyRuntime": "No runtime entries yet. Logs will appear when the connection starts or receives a request.",
			"logs.entriesLabel": "Runtime log entries",
			"logs.outcome.success": "Success",
			"logs.outcome.failure": "Failed",
			"logs.outcome.pending": "In progress",
			"logs.outcome.notice": "Notice",
			"logs.outcome.info": "Info",
			"logs.loadOlderEntries": "Load 200 earlier entries",
			"logs.bootstrapTitle": "Pre-startup diagnostics",
			"logs.bootstrapSubtitle": "Current startup failures and local bootstrap output · Separate from unified runtime logs",
			"logs.connectorLogsReadError": "Unable to read Connector logs. Try again.",
			"logs.startupFailureReadError": "Unable to read startup failure details. Refresh to try again.",
			"logs.currentFailures": "Current startup failures",
			"logs.terminalLabel": "Connector terminal output",
			"logs.loadOlderLines": "Load 200 earlier lines",
			"logs.emptyBootstrap": "No pre-startup diagnostic output yet. Connector launch and stderr output will appear here.",
			"logs.openFolder": "Open logs folder",
			"logs.openFolderError": "Unable to open logs folder.",
			"connector.status.starting": "Starting…",
			"connector.status.conflict": "Conflict",
			"connector.status.desktopStopped": "Desktop not running",
			"connector.status.managedDesktop": "Managed by Desktop",
			"connector.status.managedOtherInstance": "Managed by another instance",
			"connector.status.managedExternal": "Managed externally",
			"connector.status.stopped": "Stopped",
			"connector.status.waitingSignIn": "Waiting for sign-in…",
			"connector.status.chooseEnrollment": "Choose device mode",
			"connector.status.online": "Online",
			"connector.status.connecting": "Connecting…",
			"connector.status.error": "Connection error",
			"connector.status.offline": "Offline",
			"connector.mode.encrypted": "Encrypted",
			"connector.mode.normal": "Normal",
			"connector.mode.notEnrolled": "Not enrolled",
			"connector.user.notSignedIn": "Not signed in",
			"connector.user.device": "Signed-in device",
			"connector.user.signedIn": "Signed in",
			"connector.delegated.desktopStopped": "Desktop stopped",
			"connector.delegated.desktopStoppedDesc": "Agents Anywhere Desktop is installed; embedded Connector is disabled. Launch Desktop to enable remote access.",
			"connector.delegated.desktop": "Desktop managed",
			"connector.delegated.otherInstance": "Other instance",
			"connector.delegated.external": "External managed",
			"connector.delegated.desktopDesc": "Agents Anywhere Desktop is running; remote access is managed by Desktop.",
			"connector.delegated.otherInstanceDesc": "Another DSH instance or external Connector is already running; reusing it to prevent duplicates.",
			"connector.delegated.externalDesc": "Handled by external aa-connector process",
			"connector.openWeb": "Open Web",
			"connector.remoteConnection": "Remote connection",
			"connector.remoteStateLabel": "Remote connection state",
			"connector.modeOnline": "Online",
			"connector.modeOffline": "Offline",
			"connector.launching": "Launching…",
			"connector.launchDesktop": "Launch Agents Anywhere",
			"connector.opening": "Opening…",
			"connector.openDesktop": "Open Agents Anywhere",
			"connector.waitingAuthTitle": "Waiting for browser authorization",
			"connector.waitingAuthDesc": "Status updates automatically after authorization. Verify the code below.",
			"connector.pending.title": "Finish signing in in your browser",
			"connector.pending.descPrefix": "Status updates automatically after authorization. Code: ",
			"connector.pending.openBrowser": "Open in browser",
			"connector.pending.copyCode": "Copy code",
			"connector.pending.checkNow": "Check status",
			"connector.signInTitlePrefix": "Sign in to ",
			"connector.signInDesc": "Access DSH and your local agents, sessions, and workspaces from any device.",
			"connector.signInCloud": "Sign in to Agents Anywhere Cloud",
			"connector.or": "OR",
			"connector.selfHostedLabel": "Connect to your own Agents Anywhere server",
			"connector.selfHostedBtn": "Self-hosted server",
			"connector.selfHostedPlaceholder": "Server address, e.g. https://your-server.com",
			"connector.serverPlaceholder": "e.g. https://your-server.com",
			"connector.connectServer": "Connect to server",
			"connector.useDifferentServer": "Use a different server",
			"connector.continueWithAgents": "Continue with Agents Anywhere",
			"connector.invalidCustomServerUrl": "Enter a valid HTTP or HTTPS server URL without credentials or query parameters.",
			"connector.invalidServerUrl": "Enter a valid http:// or https:// URL",
			"connector.legalPrefix": "By continuing, you agree to the ",
			"connector.termsOfService": "Terms of Service",
			"connector.legalAnd": " and ",
			"connector.privacyPolicy": "Privacy Policy",
			"connector.legalSuffix": ".",
			"connector.enrollEncrypted": "Encrypted mode",
			"connector.enrollNormal": "Normal mode",
			"connector.goOnline": "Go online",
			"connector.goOffline": "Go offline",
			"connector.desktopVerifyError": "Unable to verify whether Agents Anywhere Desktop is running. Check process permissions and retry.",
			"connector.disabledDesc": "Enable to run Agents Anywhere Connector for remote access from mobile or Web.",
			"connector.conflictDesc": "Another Connector lock conflict was detected. Check running processes and refresh.",
			"connector.preparingDesc": "Preparing the remote Connector runtime.",
			"connector.enableRemote": "Enable",
			"connector.startingAction": "Starting…",
			"connector.startConnector": "Start",
			"connector.pairingSasPrefix": "SAS: ",
			"connector.pairingAllow": "Allow",
			"connector.pairingApprove": "Approve",
			"connector.pairingReject": "Reject",
			"connector.runtime.autoStartOn": "Auto-start on",
			"connector.runtime.disabled": "Disabled",
			"connector.runtime.desktopStopped": "Managed by Desktop (stopped)",
			"connector.runtime.desktopRunning": "Managed by Desktop",
			"connector.runtime.otherInstance": "Managed by another instance",
			"connector.runtime.externalProcess": "Managed externally",
			"connector.autoStartLabel": "Automatically start Connector",
			"connector.autoStartDesc": "Runs Agents Anywhere Connector to expose DSH and other local agents; automatically yields when Agents Anywhere Desktop is running.",
			"connector.autoUpdateLabel": "Auto-update bundled Connector",
			"connector.autoUpdateDesc": "Automatically fetches compatible Connector updates from Agents Anywhere without upgrading the whole plugin.",
			"connector.versionLabel": "Bundled Connector version",
			"connector.bundledBaseline": "Bundled baseline",
			"connector.tagHotUpdated": "Hot-updated",
			"connector.tagBundled": "Bundled",
			"connector.checkUpdates": "Check for updates",
			"connector.update.checkingTitle": "Checking for Connector updates…",
			"connector.update.checkFailed": "Check failed",
			"connector.update.updated": "Updated",
			"connector.update.updatedTitle": "Updated to {version}",
			"connector.update.updatedTitleWithTime": "Updated to {version} ({time})",
			"connector.update.skipped": "Update skipped",
			"connector.update.upToDate": "Up to date",
			"connector.update.upToDateTitle": "Up to date",
			"connector.update.upToDateTitleWithTime": "Up to date (checked {time})",
			"connector.update.available": "Update available",
			"connector.update.incompatible": "Plugin update required",
			"connector.update.incompatibleWithMessage": "Plugin update required: {message}",
			"connector.update.fetchError": "Could not fetch update manifest",
			"connector.update.notice": "Update notice",
			"connector.runtimeTitle": "Connector runtime",
			"connector.runtimeDesc": "Inspect active process, device identity, and local data directory",
			"connector.runtimeExpand": "Expand Connector runtime info",
			"connector.runtimeCollapse": "Collapse Connector runtime info",
			"connector.detailsExpand": "Expand Connector details",
			"connector.detailsCollapse": "Collapse Connector details",
			"connector.sourceLabel": "Connector source",
			"connector.sourceCached": "Hot-updated cache",
			"connector.sourceBundled": "Bundled",
			"connector.deviceId": "Device ID",
			"connector.serverUrl": "Server URL",
			"connector.process": "Process",
			"connector.dataDir": "Data directory",
			"connector.aboutTitle": "About",
			"connector.resources": "Resources",
			"connector.linkDownload": "Download Desktop",
			"connector.linkCommunity": "Beta Community",
			"connector.linkAapProtocol": "AAP Protocol",
			"connector.linkGithub": "GitHub",
			"connector.accountTitle": "Account",
			"connector.signOut": "Sign out",
			"connector.signOutBtn": "Sign out",
			"connector.signOutCloseLabel": "Close sign-out confirmation",
			"connector.signOutConfirmDesc": "Remote connection on this device will stop after signing out. Continue?",
			"connector.signingOut": "Signing out…",
			"connector.signOutConfirmBtn": "Confirm sign out",
			"orches.policy.heading": "Model Selection",
			"orches.policy.inspecting": "Loading…",
			"orches.policy.refreshModels": "Refresh models",
			"orches.policy.defaultModel": "Default model",
			"orches.policy.defaultModelHint": "Used when the DSH session does not specify a model.",
			"orches.policy.followDefault": "Follow agent default",
			"orches.policy.followDefaultWithValue": "Follow agent default ({value})",
			"orches.policy.defaultEffort": "Default reasoning effort",
			"orches.policy.defaultEffortHint": "Used when the DSH session does not specify a reasoning effort.",
			"orches.policy.allowSelection": "Allow DSH sessions to choose model and effort",
			"orches.policy.allowSelectionHint": "When enabled, DSH sessions can choose a model and reasoning effort from the authorized list below. Applies immediately to new tasks after saving.",
			"orches.policy.allowedModels": "Models available to DSH sessions",
			"orches.policy.selectAll": "Select all",
			"orches.policy.clear": "Clear",
			"orches.policy.discovering": "Discovering models exposed by this agent…",
			"orches.policy.noModels": "No models discovered yet; click Refresh models above.",
			"orches.policy.validationEmpty": "Select at least one model before saving.",
			"orches.summaryActive": "Detected {installedCount} local agents ({readyCount} enabled) for DSH orchestration and ACP client access.",
			"orches.summaryInactive": "Connector is inactive. Sign in on the Connections tab or wait for Connector to become ready.",
			"orches.rescanning": "Rescanning…",
			"orches.rescan": "Rescan",
			"orches.enableLabel": "Enable Orches multi-agent orchestration",
			"orches.readyBadge": "{readyCount} ready",
			"orches.disabledBadge": "Disabled",
			"orches.enableDesc": "Use DSH to orchestrate other local agents with live output, native tool cards, and approval handoff, or connect external ACP clients via the commands below.",
			"orches.agentsRegion": "Local agents list",
			"orches.agent.notInstalled": "Not installed",
			"orches.agent.running": "Running",
			"orches.agent.starting": "Starting",
			"orches.agent.error": "Error",
			"orches.agent.disabled": "Disabled",
			"orches.agent.protocols": "AAP / ACP",
			"orches.agent.enableLabel": "Enable {name}",
			"orches.agent.collapse": "Collapse {name}",
			"orches.agent.expand": "Expand {name}",
			"orches.agent.routeHint": "Orches route · Orchestrate this local agent from DSH conversations",
			"orches.agent.copyRoute": "Copy route",
			"orches.agent.acpHint": "ACP client command · Configure in external ACP clients to connect via Connector",
			"orches.agent.copyAcp": "Copy ACP",
			"orches.agent.notDetectedHint": "Not detected locally yet; install it and click Rescan above to enable.",
			"orches.uninstalledSummary.one": "{count} agent · Install and click Rescan to enable",
			"orches.uninstalledSummary.other": "{count} agents · Install and click Rescan to enable",
			"orches.collapseUninstalled": "Collapse uninstalled agents",
			"orches.expandUninstalled": "Expand uninstalled agents",
			"orches.emptyTitle": "No local agents found",
			"orches.emptyRescanDesc": "Install supported local agent CLIs and click Rescan above.",
			"orches.emptySignInDesc": "Sign in to Connector to discover and manage local agents here.",
			"orches.bindingsTitle": "Session bindings (persistent context)",
			"orches.bindingsCount.one": "{count} binding",
			"orches.bindingsCount.other": "{count} bindings",
			"orches.clearingBindings": "Clearing…",
			"orches.clearBindings": "Clear all",
			"orches.bindingsHint": "Maps each DSH-orchestrated session to its local agent session via Connector so context persists across restarts for multi-turn collaboration.",
			"orches.bindingsEmpty": "No bindings yet. Orchestrating a local agent from DSH records one automatically.",
			"orches.expandBindings": "Expand session bindings",
			"orches.collapseBindings": "Collapse session bindings",
			"orches.binding.fromSession": "From session \"{title}\"",
			"orches.unbind": "Unbind",
			"app.tooltip": "ID: {id}\nExecutable: {runtime}\nData dir: {dshHome}\nProfile dir: {profileDirectory}",
			"app.tooltipWithCli": "ID: {id}\nExecutable: {runtime}\nCLI entry: {cliEntry}\nData dir: {dshHome}\nProfile dir: {profileDirectory}",
			"app.issue.missingProfile": "Profile directory missing: {path}",
			"app.issue.invalidLaunch": "Cannot determine how to launch this application",
			"app.issue.invalidCliProfile": "CLI Profile unavailable: {reason}",
			"app.detect.emptyWithPruned": "Removed {pruned} stale configuration(s); no configurations available.",
			"app.detect.empty": "No configurations available.",
			"app.detect.summaryBase": "Checked {total}: {okCount} available",
			"app.detect.summaryIssues": "{issueCount} with issues",
			"app.detect.summaryPruned": "removed {pruned} stale",
			"app.detect.joiner": ", ",
			"error.unavailable": "The plugin management service is not ready. Enable the plugin and retry.",
			"error.invalid": "The plugin management service returned invalid data. Please retry.",
			"error.http": "Could not read plugin management information (HTTP {status})."
		};
		const PANEL_LOCALE_DICTS = {
			zh: PANEL_ZH,
			en: PANEL_EN
		};
		function formatTemplate(template, params) {
			if (!params) return template;
			return template.replace(/\{(\w+)\}/gu, (match, name) => {
				if (!Object.hasOwn(params, name)) return match;
				const value = params[name];
				return value === void 0 || value === null ? "" : String(value);
			});
		}
		function createPanelTranslator(language) {
			const dict = language.startsWith("zh") ? PANEL_ZH : PANEL_EN;
			return (key, params) => formatTemplate(dict[key], params);
		}
		function resolvePanelTranslator(languageOrT) {
			return typeof languageOrT === "function" ? languageOrT : createPanelTranslator(languageOrT);
		}
		function tCount(t, count, oneKey, otherKey) {
			return t(count === 1 ? oneKey : otherKey, { count });
		}
		const CHECK_LABEL_KEYS = {
			Launcher: "checkLabel.Launcher",
			Plugin: "checkLabel.Plugin",
			Runtime: "checkLabel.Runtime",
			"Startup settings": "checkLabel.Startup settings",
			"Router settings": "checkLabel.Router settings",
			"Stream settings": "checkLabel.Stream settings",
			"Connector settings": "checkLabel.Connector settings"
		};
		// src/panel/applications-view.ts
		function applicationInstallPath(runtime) {
			const match = /^(.*\.app)[/\\]Contents[/\\]MacOS[/\\][^/\\]+$/u.exec(runtime);
			return match ? match[1] : runtime;
		}
		function applicationDisplay(app, all) {
			const sameName = all.filter((other) => other.name === app.name);
			const profile = (sameName.length > 1 || app.kind === "cli") && app.profile ? ` · ${app.profile}` : "";
			const sameNameAndProfile = sameName.filter((other) => other.id !== app.id && other.profile === app.profile);
			const directory = sameNameAndProfile.length > 0 ? ` · ${app.dshHome}` : "";
			const title = `${app.name}${profile}${directory}`;
			const sameAll = sameNameAndProfile.filter((other) => other.dshHome === app.dshHome);
			if (sameAll.length === 0) return { title };
			const installPath = applicationInstallPath(app.launcher.runtime);
			if (!sameAll.some((other) => applicationInstallPath(other.launcher.runtime) === installPath)) return {
				title,
				disambiguator: installPath
			};
			if (!sameAll.some((other) => other.launcher.runtime === app.launcher.runtime)) return {
				title,
				disambiguator: app.launcher.runtime
			};
			return {
				title,
				disambiguator: `${app.profileDirectory} (${app.id.slice(0, 8)})`
			};
		}
		function applicationTooltip(app, languageOrT) {
			const t = resolvePanelTranslator(languageOrT);
			if (app.cliEntry) return t("app.tooltipWithCli", {
				id: app.id,
				runtime: app.launcher.runtime,
				cliEntry: app.cliEntry,
				dshHome: app.dshHome,
				profileDirectory: app.profileDirectory
			});
			return t("app.tooltip", {
				id: app.id,
				runtime: app.launcher.runtime,
				dshHome: app.dshHome,
				profileDirectory: app.profileDirectory
			});
		}
		function formatApplicationIssue(issue, languageOrT) {
			const t = resolvePanelTranslator(languageOrT);
			switch (issue.code) {
				case "missing-profile": return t("app.issue.missingProfile", { path: issue.path });
				case "invalid-launch": return t("app.issue.invalidLaunch");
				case "invalid-cli-profile": return t("app.issue.invalidCliProfile", { reason: issue.reason });
			}
		}
		function formatDetectionSummary(summary, languageOrT) {
			const t = resolvePanelTranslator(languageOrT);
			const total = summary.results.length;
			const okCount = summary.results.filter((result) => result.ok).length;
			const issueCount = total - okCount;
			const ok = issueCount === 0;
			if (total === 0) return {
				ok: true,
				text: summary.pruned > 0 ? t("app.detect.emptyWithPruned", { pruned: summary.pruned }) : t("app.detect.empty")
			};
			const parts = [t("app.detect.summaryBase", {
				total,
				okCount
			})];
			if (issueCount > 0) parts.push(t("app.detect.summaryIssues", { issueCount }));
			if (summary.pruned > 0) parts.push(t("app.detect.summaryPruned", { pruned: summary.pruned }));
			return {
				ok,
				text: parts.join(t("app.detect.joiner"))
			};
		}
		function buildAutoStartPreferenceSettings(settings, enabled, applications, fallbackDefaultAppId) {
			const next = {
				...settings,
				enabled
			};
			if (!enabled) return next;
			if (next.defaultApp && !applications.some((app) => app.id === next.defaultApp)) delete next.defaultApp;
			if (!next.defaultApp && fallbackDefaultAppId && applications.some((app) => app.id === fallbackDefaultAppId)) next.defaultApp = fallbackDefaultAppId;
			return next;
		}
		// src/management-contract.ts
		/** JSON-only contract shared by the panel and Host. No endpoint tokens or credentials. */
		const MANAGEMENT_PATH = "/api/agents-anywhere/agent-bridge";
		const CONNECTIONS_PATH = `${MANAGEMENT_PATH}/connections`;
		const PLACEMENT_PATH = `${MANAGEMENT_PATH}/placement`;
		const RUNTIME_LOGS_PATH = `${MANAGEMENT_PATH}/logs`;
		const OPEN_LOGS_DIR_PATH = `${MANAGEMENT_PATH}/logs/open`;
		const CONNECTOR_LOGS_PATH = `${MANAGEMENT_PATH}/connector-logs`;
		const STARTUP_DIAGNOSTICS_PATH = `${MANAGEMENT_PATH}/startup-diagnostics`;
		// src/panel/connections.ts
		/** Owner-only live metadata. Reconnects replace the baseline; no periodic inventory requests. */
		/** A queued push cannot rewind a newer manual snapshot; a restarted Host starts a new revision sequence. */
		function latestConnectionState(previous, next) {
			return previous?.instanceId === next.instanceId && previous.revision > next.revision ? previous : next;
		}
		function watchConnections(onState, onStatus, onUnavailable) {
			let disposed = false;
			let controller;
			let retry;
			let watchdog;
			const run = async () => {
				controller = new AbortController();
				const current = controller;
				const arm = () => {
					clearTimeout(watchdog);
					watchdog = setTimeout(() => {
						current.abort();
					}, 45e3);
				};
				let reader;
				try {
					arm();
					const response = await fetch(`${CONNECTIONS_PATH}?watch=1`, {
						cache: "no-store",
						signal: current.signal
					});
					if (!response.ok || !response.body) {
						if (response.status === 404) onUnavailable?.();
						throw new Error(`HTTP ${response.status}`);
					}
					reader = response.body.getReader();
					const decoder = new TextDecoder();
					let buffer = "";
					while (!disposed) {
						const { done, value } = await reader.read();
						if (done) break;
						arm();
						buffer += decoder.decode(value, { stream: true });
						let end;
						while ((end = buffer.indexOf("\n")) >= 0) {
							const line = buffer.slice(0, end);
							buffer = buffer.slice(end + 1);
							if (!line.trim()) continue;
							const state = JSON.parse(line);
							if (disposed) return;
							onState(state);
							onStatus("live");
						}
					}
				} catch {} finally {
					clearTimeout(watchdog);
					await reader?.cancel().catch(() => {});
					current.abort();
					if (!disposed) {
						onStatus("reconnecting");
						retry = setTimeout(() => {
							run();
						}, 2e3);
					}
				}
			};
			onStatus("connecting");
			run();
			return () => {
				disposed = true;
				clearTimeout(retry);
				clearTimeout(watchdog);
				controller?.abort();
			};
		}
		// src/panel/connector-update-view.ts
		function formatConnectorVersion(version, commit) {
			return `${version}${commit ? ` (${commit.slice(0, 8)})` : ""}`;
		}
		function formatConnectorCheckTime(iso, zh) {
			if (!iso) return "";
			const date = new Date(iso);
			if (Number.isNaN(date.getTime())) return "";
			return date.toLocaleTimeString(zh ? "zh-CN" : "en-US", {
				hour12: false,
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit"
			});
		}
		function formatConnectorUpdateFeedback(update, options) {
			const t = resolvePanelTranslator(options.t ?? options.language);
			const zh = t("language") === "zh";
			if (options.checking) return {
				dotState: "ongoing",
				label: t("common.checking"),
				title: t("connector.update.checkingTitle")
			};
			if (options.checkError) return {
				dotState: "error",
				label: t("connector.update.checkFailed"),
				title: options.checkError,
				detail: options.checkError,
				detailTone: "error"
			};
			const checkedTime = formatConnectorCheckTime(update.lastCheckedAt, zh);
			const versionText = formatConnectorVersion(update.version, update.commit);
			switch (update.lastResult) {
				case "updated": return {
					dotState: "done",
					label: t("connector.update.updated"),
					title: checkedTime ? t("connector.update.updatedTitleWithTime", {
						version: versionText,
						time: checkedTime
					}) : t("connector.update.updatedTitle", { version: versionText })
				};
				case "up-to-date":
					if (update.lastMessage) return {
						dotState: "warning",
						label: t("connector.update.skipped"),
						title: checkedTime ? `${update.lastMessage} (${checkedTime})` : update.lastMessage,
						detail: update.lastMessage,
						detailTone: "warning"
					};
					return {
						dotState: "done",
						label: t("connector.update.upToDate"),
						title: checkedTime ? t("connector.update.upToDateTitleWithTime", { time: checkedTime }) : t("connector.update.upToDateTitle")
					};
				case "incompatible": {
					const detail = update.lastMessage ? t("connector.update.incompatibleWithMessage", { message: update.lastMessage }) : t("connector.update.incompatible");
					return {
						dotState: "warning",
						label: t("connector.update.available"),
						title: checkedTime ? `${detail} (${checkedTime})` : detail,
						detail,
						detailTone: "warning"
					};
				}
				case "error": {
					const detail = update.lastMessage || t("connector.update.fetchError");
					return {
						dotState: "error",
						label: t("connector.update.checkFailed"),
						title: checkedTime ? `${detail} (${checkedTime})` : detail,
						detail,
						detailTone: "error"
					};
				}
				default:
					if (update.lastMessage) return {
						dotState: "warning",
						label: t("connector.update.notice"),
						title: update.lastMessage,
						detail: update.lastMessage,
						detailTone: "warning"
					};
					return;
			}
		}
		// \0acp-styles:PluginManagerPage.module-1.mjs
		var _acp_styles_PluginManagerPage_module_1_default = {
			"sectionHead": "xzofpq_sectionHead",
			"subjectSpec": "xzofpq_subjectSpec",
			"sectionTitle": "xzofpq_sectionTitle",
			"reason": "xzofpq_reason",
			"detailSections": "xzofpq_detailSections",
			"sectionCount": "xzofpq_sectionCount",
			"versionSpacer": "xzofpq_versionSpacer",
			"detailActions": "xzofpq_detailActions",
			"statusTag": "xzofpq_statusTag",
			"danger": "xzofpq_danger",
			"facts": "xzofpq_facts",
			"rowState": "xzofpq_rowState",
			"installedPanel": "xzofpq_installedPanel",
			"subjectMeta": "xzofpq_subjectMeta",
			"detailSection": "xzofpq_detailSection",
			"status": "xzofpq_status"
		};
		const stylesheet$2 = ".xzofpq_status,.xzofpq_empty{color:var(--dsw-alias-label-tertiary);margin:0;font-size:13px;line-height:20px}.xzofpq_statusTag{height:18px;padding:0 7px;font-size:10px;line-height:1}@keyframes xzofpq_dsh-plugin-highlight{0%,55%{box-shadow:0 0 0 2px color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, transparent)}to{box-shadow:0 0 #0000}}.xzofpq_card>.xzofpq_reason{padding:0 var(--card-head-inset) var(--card-head-inset) calc(var(--card-head-inset) + var(--card-icon-size) + var(--card-head-gap))}@keyframes xzofpq_dsh-plugin-skeleton{0%{opacity:1}40%{opacity:.6}80%,to{opacity:1}}.xzofpq_danger{color:var(--dsw-alias-state-error-primary);--dsh-button-outline-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);--dsw-alias-interactive-bg-hover:color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)}.xzofpq_detailActions{flex:none;align-items:center;gap:16px;display:flex}.xzofpq_reason{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;white-space:pre-wrap;margin:0;font-size:12px;line-height:18px}.xzofpq_subjectSpec{font-family:var(--ds-font-family-code);color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;margin:0;font-size:12px;line-height:18px}.xzofpq_subjectDesc,.xzofpq_subjectMeta{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;margin:0;font-size:13px;line-height:20px}.xzofpq_detailSections{flex-direction:column;gap:32px;margin-top:32px;display:flex}.xzofpq_detailSection{flex-direction:column;gap:12px;display:flex}.xzofpq_sectionHead{align-items:baseline;gap:10px;display:flex}.xzofpq_sectionTitle{margin:0;font-size:14px;font-weight:500;line-height:20px}.xzofpq_sectionCount{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}.xzofpq_facts{margin:0}.xzofpq_facts div{border-bottom:.5px solid var(--dsw-alias-border-l2);justify-content:space-between;align-items:center;gap:16px;min-height:44px;padding:8px 2px;display:flex}.xzofpq_facts dt{color:var(--dsw-alias-label-secondary);flex:none;font-size:13px;line-height:20px}.xzofpq_facts dd{text-align:end;overflow-wrap:anywhere;min-width:0;margin:0;font-size:13px;line-height:20px}.xzofpq_facts code{background:var(--dsw-alias-bg-module-platform);box-decoration-break:clone;font-family:var(--dsw-font-mono,ui-monospace, SFMono-Regular, Menlo, monospace);border-radius:4px;padding:2px 6px;font-size:12px}.xzofpq_detail[data-plugin-detail=\"@deepseek-ai/dsh-cua-bundle\"] .xzofpq_facts div,.xzofpq_detail[data-plugin-detail=\"@deepseek-ai/dsh-cua-bundle\"] .xzofpq_row{border-bottom-color:var(--dsw-alias-border-l3)}.xzofpq_rowState{color:var(--dsw-alias-label-secondary);white-space:nowrap;flex:none;align-items:center;gap:6px;font-size:12.5px;line-height:18px;display:inline-flex}.xzofpq_row[data-state=failed] .xzofpq_rowState{color:var(--dsw-alias-state-error-primary)}.xzofpq_installedPanel{flex-direction:column;gap:32px;display:flex}.xzofpq_versionSpacer{flex:1}@container (width<=460px){.xzofpq_versionSpacer{display:none}}@position-try --dsh-registry-window{position-area: none; top: max(12px, calc(anchor(bottom) + 6px)); bottom: 12px; left: 12px; right: 12px; margin: 0; align-self: safe start; justify-self: safe start;}@position-try --dsh-registry-opposite{top: max(12px, var(--dsh-frame-overlay-top,12px)); bottom: max(12px, calc(anchor(top) + 6px)); align-self: end;}@position-try --dsh-registry-wide-opposite{top: max(12px, var(--dsh-frame-overlay-top,12px)); bottom: max(12px, calc(anchor(top) + 6px)); left: 12px; right: 12px; align-self: end; justify-self: safe start;}@position-try --dsh-registry-tall{position-area: none; top: max(12px, var(--dsh-frame-overlay-top,12px)); bottom: 12px; left: 12px; right: max(12px, anchor(right)); margin: 0; align-self: safe start; justify-self: end;}@position-try --dsh-registry-viewport{position-area: none; inset: max(12px, var(--dsh-frame-overlay-top,12px)) 12px 12px; margin: 0; align-self: safe start; justify-self: safe start;}";
		// \0acp-styles:fields.module-0.mjs
		var _acp_styles_fields_module_0_default = {
			"field": "_hl2oa_field",
			"badges": "_hl2oa_badges",
			"labelGroup": "_hl2oa_labelGroup",
			"help": "_hl2oa_help",
			"invalid": "_hl2oa_invalid",
			"label": "_hl2oa_label",
			"hint": "_hl2oa_hint",
			"helpButton": "_hl2oa_helpButton",
			"head": "_hl2oa_head",
			"reset": "_hl2oa_reset",
			"input": "_hl2oa_input"
		};
		const stylesheet$1 = "._hl2oa_field{flex-direction:column;gap:6px;padding:12px 0;display:flex}._hl2oa_field+._hl2oa_field{border-top:.5px solid var(--dsw-alias-border-l2)}._hl2oa_head{align-items:center;gap:8px;display:flex}._hl2oa_label{min-width:0;color:var(--dsw-alias-label-primary);flex:1;font-size:13px;font-weight:500;line-height:1.5}._hl2oa_labelGroup{flex:1;align-items:center;gap:4px;min-width:0;display:flex}._hl2oa_labelGroup>._hl2oa_label{flex:0 auto}._hl2oa_helpButton{border-radius:var(--dsw-radius-sm);width:24px;height:24px;color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:0;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}._hl2oa_helpButton[aria-expanded=true]{background:var(--dsw-alias-bg-layer-4);color:var(--dsw-alias-label-secondary)}@media (hover:hover){._hl2oa_helpButton:hover{background:var(--dsw-alias-bg-layer-4);color:var(--dsw-alias-label-secondary)}}._hl2oa_helpButton:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}._hl2oa_help{color:var(--dsw-alias-label-secondary);padding:10px 0 0;font-size:12px;line-height:1.6}._hl2oa_help>p{margin:0}._hl2oa_help>p+p{margin-top:8px}._hl2oa_badges{align-items:center;gap:8px;display:inline-flex}._hl2oa_reset{font:inherit;color:var(--dsw-alias-label-secondary);cursor:pointer;background:0 0;border:none;padding:0;font-size:12px;line-height:1.5}@media (hover:hover){._hl2oa_reset:hover:not(:disabled){color:var(--dsw-alias-label-primary)}}._hl2oa_reset:disabled{cursor:default}._hl2oa_input{border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-3);height:34px;font:inherit;color:var(--dsw-alias-label-primary);padding:0 12px;font-size:13px;line-height:1.5}._hl2oa_input:focus-visible{border-color:var(--dsw-alias-state-business-primary);outline:none}._hl2oa_input:disabled{color:var(--dsw-alias-label-tertiary);cursor:default}._hl2oa_input[aria-invalid=true]{border-color:var(--dsw-alias-state-error-primary)}._hl2oa_invalid{color:var(--dsw-alias-state-error-primary);margin:0;font-size:12px;line-height:1.5}._hl2oa_hint{color:var(--dsw-alias-label-tertiary);margin:0;font-size:12px;line-height:1.5}";
		// \0acp-styles:PermissionPanel.module-2.mjs
		var _acp_styles_PermissionPanel_module_2_default = {
			"application": "oRlvaq_application",
			"iconPlaceholder": "oRlvaq_iconPlaceholder"
		};
		// src/panel/official-styles.ts
		/**
		* The panel has no styles of its own. Its layout and type are the plugin detail page's (section heads,
		* fact lists, state and status lines) and its form is the official settings fields, compiled from the
		* installed official packages at build time.
		*/
		const styles = `${stylesheet$2}\n${stylesheet$1}\n.oRlvaq_application{align-items:center;gap:10px;display:flex}.oRlvaq_application strong{overflow-wrap:anywhere;min-width:0}.oRlvaq_application img{object-fit:contain;flex-shrink:0}.oRlvaq_iconPlaceholder,.oRlvaq_iconUnavailable{flex-shrink:0;place-items:center;width:32px;height:32px;display:grid}.oRlvaq_iconPlaceholder{color:var(--dsw-alias-label-secondary)}`;
		// src/panel/controls.tsx
		/**
		* Thin row helpers built directly on official DSH primitives (`Button`, `Switch`, `Tag`)
		* and official compiled field layout classes (`official-styles.ts`).
		*/
		function ExternalLink({ href, className, children }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
				href,
				className,
				target: "_blank",
				rel: "noreferrer",
				onClick: (event) => {
					event.preventDefault();
					openExternal(href);
				},
				children
			});
		}
		function ToggleRow({ label, description, badge, checked, disabled, onChange }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgeControlRow",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeControlCopy",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "aaBridgeControlTitleRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeRowTitle",
							children: label
						}), badge !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
							tone: "neutral",
							className: "aaBridgeStatusTag",
							children: badge
						})]
					}), description !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: _acp_styles_fields_module_0_default.hint,
						children: description
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "aaBridgeControlEnd",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
						label,
						checked,
						disabled: Boolean(disabled),
						onChange
					})
				})]
			});
		}
		function ControlRow({ label, description, badge, children }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgeControlRow",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeControlCopy",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "aaBridgeControlTitleRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeRowTitle",
							children: label
						}), badge !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
							tone: "neutral",
							className: "aaBridgeStatusTag",
							children: badge
						})]
					}), description !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: _acp_styles_fields_module_0_default.hint,
						children: description
					})]
				}), children !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "aaBridgeActions aaBridgeControlEnd",
					children
				})]
			});
		}
		function SettingsGroup({ title, badge, action, dimmed, flush, bare, footer, children }) {
			const headingId = (0, react.useId)();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: dimmed ? "aaBridgeGroup aaBridgeDimmed" : "aaBridgeGroup",
				"aria-labelledby": title !== void 0 ? headingId : void 0,
				children: [
					(title !== void 0 || badge !== void 0 || action !== void 0) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeGroupHead",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeGroupHeadLeft",
							children: [title !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								id: headingId,
								className: "aaBridgeGroupTitle",
								children: title
							}), badge !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
								tone: "neutral",
								className: "aaBridgeStatusTag",
								children: badge
							})]
						}), action !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeGroupHeadActions",
							children: action
						})]
					}),
					bare ? children : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: flush ? "aaBridgeGroupCard aaBridgeGroupCardFlush" : "aaBridgeGroupCard",
						children
					}),
					footer !== void 0 && footer !== null && footer !== false && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeGroupFeedback",
						children: footer
					})
				]
			});
		}
		function ExpandableHeader({ regionId, headerClassName, label, badge, description, summary, actions, open, onToggle, expandLabel, collapseLabel }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: headerClassName,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: "aaBridgeExpandTrigger",
					"aria-expanded": open,
					"aria-controls": regionId,
					onClick: onToggle,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "aaBridgeExpandTitleRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeRowTitle",
							children: label
						}), badge !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
							tone: "neutral",
							className: "aaBridgeStatusTag",
							children: badge
						})]
					}), description !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: _acp_styles_fields_module_0_default.hint,
						children: description
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeExpandRight",
					children: [
						!open && summary !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeExpandSummary",
							children: summary
						}),
						actions !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeActions",
							children: actions
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "aaBridgeExpanderBtn",
							"aria-label": open ? collapseLabel : expandLabel,
							title: open ? collapseLabel : expandLabel,
							"aria-expanded": open,
							"aria-controls": regionId,
							onClick: onToggle,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 12 })
						})
					]
				})]
			});
		}
		function ExpandableRow({ label, badge, description, summary, actions, open, onToggle, expandLabel, collapseLabel, children }) {
			const regionId = (0, react.useId)();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgeExpandRow",
				"data-open": open ? "" : void 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExpandableHeader, {
					regionId,
					headerClassName: "aaBridgeExpandHead",
					label,
					badge,
					description,
					summary,
					actions,
					open,
					onToggle,
					expandLabel,
					collapseLabel
				}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					id: regionId,
					className: "aaBridgeExpandBody",
					children
				})]
			});
		}
		function ExpandableCard({ id, label, badge, description, summary, actions, open, onToggle, expandLabel, collapseLabel, children }) {
			const regionId = (0, react.useId)();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				id,
				className: "aaBridgeExpandCard",
				"data-open": open ? "" : void 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExpandableHeader, {
					regionId,
					headerClassName: "aaBridgeExpandCardHeader",
					label,
					badge,
					description,
					summary,
					actions,
					open,
					onToggle,
					expandLabel,
					collapseLabel
				}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					id: regionId,
					className: "aaBridgeExpandCardBody",
					children
				})]
			});
		}
		function FactRow({ label, value, stacked, children }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgeFactRow",
				"data-stacked": stacked ? "" : void 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: "aaBridgeFactLabel",
					children: label
				}), children !== void 0 ? children : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
					className: "aaBridgeFactValue",
					children: value
				})]
			});
		}
		function RefreshIconButton({ label, spinning, disabled, onClick }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
				variant: "ghost",
				size: "sm",
				className: "aaBridgeIconBtn",
				icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineRegular, { size: 16 }),
				"aria-label": label,
				title: label,
				"data-spinning": spinning ? "" : void 0,
				disabled,
				onClick
			});
		}
		function CopyActionButton({ text, label, copiedLabel, disabled }) {
			const { copied, onCopy } = (0, _deepseek_ai_dsh_client_ui_primitives.useClipboardCopy)(text);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
				variant: "outline",
				size: "sm",
				disabled: Boolean(disabled),
				icon: copied ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, { size: 13 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCopyOutlineRegular, { size: 13 }),
				onClick: onCopy,
				children: copied ? copiedLabel : label
			});
		}
		// src/panel/i18n-context.tsx
		/**
		* React context providing the active `ctx.locale`-bound translator (`t`) and resolved `language`
		* across all Agent Bridge panel components, plus the authoritative `LocaleNamespaceMap` augmentation.
		*/
		const PanelI18nContext = (0, react.createContext)({
			t: createPanelTranslator("en"),
			language: "en"
		});
		function PanelI18nProvider({ t, language, children }) {
			const value = (0, react.useMemo)(() => ({
				t,
				language
			}), [t, language]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PanelI18nContext.Provider, {
				value,
				children
			});
		}
		function usePanelI18n() {
			return (0, react.useContext)(PanelI18nContext);
		}
		// src/panel/management-client.ts
		/** Management reads may precede Host route registration during first activation. */
		var ManagementError = class extends Error {
			kind;
			status;
			constructor(kind, status) {
				super(`ACP management: ${kind} (HTTP ${status})`);
				this.kind = kind;
				this.status = status;
			}
		};
		function managementErrorText(cause, languageOrT) {
			if (!(cause instanceof ManagementError)) return cause instanceof Error ? cause.message : String(cause);
			const t = resolvePanelTranslator(languageOrT);
			if (cause.kind === "unavailable") return t("error.unavailable");
			if (cause.kind === "invalid") return t("error.invalid");
			return t("error.http", { status: cause.status });
		}
		async function callManagement(body, signal) {
			let response;
			try {
				response = await fetch(MANAGEMENT_PATH, {
					method: body ? "POST" : "GET",
					cache: "no-store",
					signal: signal ?? AbortSignal.timeout(2e4),
					...body ? {
						headers: { "content-type": "application/json" },
						body: JSON.stringify(body)
					} : {}
				});
			} catch (error) {
				const cause = error?.cause;
				if (!signal && (cause?.name === "TimeoutError" || cause?.name === "AbortError" || error?.name === "TimeoutError" || error?.name === "AbortError")) {
					throw new Error("管理请求超时，请稍后重试");
				}
				throw error;
			}
			if (response.status === 404 || response.status === 503) throw new ManagementError("unavailable", response.status);
			const value = await response.json().catch(() => void 0);
			if (!response.ok) throw value?.error ? new Error(value.error) : new ManagementError("http", response.status);
			if (value?.error) throw new Error(value.error);
			if (!value?.settings || !value.live || !Array.isArray(value.checks)) throw new ManagementError("invalid", response.status);
			return value;
		}
		/** Retry only read-only requests for a temporarily absent service; writes are never replayed. */
		async function readManagementWhenReady(signal) {
			for (let attempt = 0;; attempt++) {
				signal.throwIfAborted();
				try {
					return await callManagement(void 0, signal);
				} catch (cause) {
					if (!(cause instanceof ManagementError) || cause.kind !== "unavailable" || attempt >= 14) throw cause;
					await new Promise((resolve, reject) => {
						const abort = () => {
							clearTimeout(timer);
							reject(signal.reason);
						};
						const timer = setTimeout(() => {
							signal.removeEventListener("abort", abort);
							resolve();
						}, 1e3);
						signal.addEventListener("abort", abort, { once: true });
						if (signal.aborted) abort();
					});
				}
			}
		}
		// src/panel/connector-section.tsx
		/**
		* Agents Anywhere Connector UI built on official `@deepseek-ai/dsh-client-ui-primitives`
		* (`Button`, `Input`, `Modal`, `DisclosureRow`, `StateDot`, `Tag`) and compiled official styles.
		*/
		const LOGIN_POLL_INTERVAL_MS = 2500;
		const CONNECTOR_POLL_INTERVAL_MS = 4e3;
		const AGENTS_ANYWHERE_URL = "https://www.agents-anywhere.com";
		const HOME_LINKS = [
			{
				key: "connector.linkDownload",
				url: AGENTS_ANYWHERE_URL,
				icon: "download"
			},
			{
				key: "connector.linkCommunity",
				url: "https://github.com/anywhere-labs/Agents-Anywhere#%E4%BA%A4%E6%B5%81%E4%B8%8E%E5%8F%8D%E9%A6%88",
				icon: "link"
			},
			{
				key: "connector.linkAapProtocol",
				url: "https://github.com/anywhere-labs/anywhere-agent-protocol",
				icon: "link"
			},
			{
				key: "connector.linkGithub",
				url: "https://github.com/anywhere-labs/Agents-Anywhere",
				icon: "link"
			}
		];
		function CloudGlyph() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: 16,
				height: 16,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 1.75,
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" })
			});
		}
		function ServerGlyph() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: 16,
				height: 16,
				viewBox: "0 0 24 24",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 1.75,
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						width: "20",
						height: "8",
						x: "2",
						y: "2",
						rx: "2",
						ry: "2"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						width: "20",
						height: "8",
						x: "2",
						y: "14",
						rx: "2",
						ry: "2"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("line", {
						x1: "6",
						x2: "6.01",
						y1: "6",
						y2: "6"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("line", {
						x1: "6",
						x2: "6.01",
						y1: "18",
						y2: "18"
					})
				]
			});
		}
		function AnywhereGlyph() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: 16,
				height: 16,
				viewBox: "0 0 64 64",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M13.5 14 L28.5 28 L13.5 42",
					stroke: "currentColor",
					strokeWidth: "9.5",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "24",
					y: "47",
					width: "30",
					height: "7",
					rx: "2.5",
					fill: "currentColor"
				})]
			});
		}
		function resolveWebUrl(serverUrl, fallback) {
			const base = (serverUrl || fallback).trim();
			try {
				const parsed = new URL(base);
				if ([
					"127.0.0.1",
					"localhost",
					"[::1]"
				].includes(parsed.hostname) && parsed.port === "8080") parsed.port = "3001";
				return parsed.origin;
			} catch {
				return fallback;
			}
		}
		function normalizeCustomServerUrl(raw) {
			const trimmed = raw.trim();
			if (!trimmed) throw new Error("empty_server_url");
			if (/\s/u.test(trimmed)) throw new Error("invalid_server_url");
			const candidate = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
			let parsed;
			try {
				parsed = new URL(candidate);
			} catch {
				throw new Error("invalid_server_url");
			}
			if (parsed.protocol !== "http:" && parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error("invalid_server_url");
			const cleanPath = parsed.pathname.replace(/\/+$/u, "");
			return cleanPath ? `${parsed.origin}${cleanPath}` : parsed.origin;
		}
		function resolveLegalUrls(serverUrl, fallback) {
			const origin = resolveWebUrl(serverUrl, fallback).replace(/\/+$/u, "");
			return {
				termsUrl: `${origin}/terms`,
				privacyUrl: `${origin}/privacy`
			};
		}
		function openExternal(url) {
			if (!url) {
				console.warn("[agent-bridge] openExternal called without a URL");
				return;
			}
			const fallbackOpen = () => {
				try {
					window.open(url, "_blank");
				} catch (error) {
					console.warn("[agent-bridge] window.open failed", error);
				}
			};
			const api = window.coreagent;
			if (api && typeof api.openExternalUrl === "function") {
				Promise.resolve(api.openExternalUrl(url)).then((result) => {
					if (!result || result.ok === false) {
						console.warn("[agent-bridge] openExternalUrl rejected", result && result.message);
						fallbackOpen();
					}
				}).catch((error) => {
					console.warn("[agent-bridge] openExternalUrl failed", error);
					fallbackOpen();
				});
				return;
			}
			fallbackOpen();
		}
		function isLifecycleAction(label) {
			return label === "toggle" || label === "start" || label === "poll" || label === "cancelLogin" || label === "offline" || label === "logout" || label.startsWith("login:") || label.startsWith("online");
		}
		function useConnectorController(connector, onApplyState) {
			const { t } = usePanelI18n();
			const [busyActions, setBusyActions] = (0, react.useState)(() => /* @__PURE__ */ new Set());
			const [pendingEnabled, setPendingEnabled] = (0, react.useState)(void 0);
			const [pendingAutoUpdate, setPendingAutoUpdate] = (0, react.useState)(void 0);
			const [error, setError] = (0, react.useState)("");
			const [checkUpdateError, setCheckUpdateError] = (0, react.useState)("");
			const [serverUrl, setServerUrl] = (0, react.useState)(connector?.settings.serverUrl ?? "");
			const [loginTarget, setLoginTarget] = (0, react.useState)("cloud");
			const [loginUrl, setLoginUrl] = (0, react.useState)(null);
			const mounted = (0, react.useRef)(true);
			const inFlight = (0, react.useRef)(/* @__PURE__ */ new Set());
			const actionEpoch = (0, react.useRef)(0);
			const pollSeq = (0, react.useRef)(0);
			const lastSyncedServerUrl = (0, react.useRef)(connector?.settings.serverUrl);
			(0, react.useEffect)(() => {
				mounted.current = true;
				return () => {
					mounted.current = false;
				};
			}, []);
			(0, react.useEffect)(() => {
				const saved = connector?.settings.serverUrl;
				if (saved === lastSyncedServerUrl.current) return;
				lastSyncedServerUrl.current = saved;
				if (saved) setServerUrl(saved);
			}, [connector?.settings.serverUrl]);
			(0, react.useEffect)(() => {
				if (!connector?.pendingLogin) setLoginUrl(null);
			}, [connector?.pendingLogin]);
			const ownership = connector?.ownership;
			const pendingUserCode = connector?.pendingLogin?.userCode;
			const pendingExpiresAt = connector?.pendingLogin?.expiresAt;
			(0, react.useEffect)(() => {
				if (ownership !== "managed" || !pendingUserCode || !pendingExpiresAt) return;
				let cancelled = false;
				const poll = async () => {
					if (cancelled || Date.now() >= Date.parse(pendingExpiresAt)) return;
					if ([...inFlight.current].some(isLifecycleAction)) return;
					const epoch = actionEpoch.current;
					try {
						const next = await callManagement({ action: "connectorLoginPoll" });
						if (!cancelled && mounted.current && epoch === actionEpoch.current) onApplyState(next, "poll");
					} catch {}
				};
				const timer = setInterval(() => {
					poll();
				}, LOGIN_POLL_INTERVAL_MS);
				return () => {
					cancelled = true;
					clearInterval(timer);
				};
			}, [
				ownership,
				pendingUserCode,
				pendingExpiresAt,
				onApplyState
			]);
			const hasConnector = Boolean(connector);
			const hasPendingLogin = Boolean(connector?.pendingLogin);
			(0, react.useEffect)(() => {
				if (!hasConnector) return;
				let cancelled = false;
				const syncState = async () => {
					if (cancelled || hasPendingLogin) return;
					if (inFlight.current.has("refresh") || inFlight.current.has("openDesktop") || [...inFlight.current].some(isLifecycleAction)) return;
					if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
					const epoch = actionEpoch.current;
					const seq = ++pollSeq.current;
					try {
						const next = await callManagement();
						if (!cancelled && mounted.current && epoch === actionEpoch.current && seq === pollSeq.current) onApplyState(next, "poll");
					} catch {}
				};
				const timer = setInterval(() => {
					syncState();
				}, CONNECTOR_POLL_INTERVAL_MS);
				const onFocusOrVisible = () => {
					if (typeof document === "undefined" || document.visibilityState === "visible") syncState();
				};
				if (typeof window !== "undefined") window.addEventListener("focus", onFocusOrVisible);
				if (typeof document !== "undefined") document.addEventListener("visibilitychange", onFocusOrVisible);
				return () => {
					cancelled = true;
					clearInterval(timer);
					if (typeof window !== "undefined") window.removeEventListener("focus", onFocusOrVisible);
					if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onFocusOrVisible);
				};
			}, [
				hasConnector,
				hasPendingLogin,
				onApplyState
			]);
			if (!connector) return void 0;
			async function runAction(label, body, onSuccess) {
				if (inFlight.current.has(label)) return;
				if (isLifecycleAction(label) && [...inFlight.current].some(isLifecycleAction)) return;
				inFlight.current.add(label);
				actionEpoch.current++;
				setBusyActions(new Set(inFlight.current));
				setError("");
				if (label === "checkUpdate") setCheckUpdateError("");
				const optimisticEnabled = body && "enabled" in body && typeof body.enabled === "boolean" ? body.enabled : void 0;
				if (label === "toggle" && optimisticEnabled !== void 0) setPendingEnabled(optimisticEnabled);
				if (label === "autoUpdate" && optimisticEnabled !== void 0) setPendingAutoUpdate(optimisticEnabled);
				try {
					const next = await callManagement(body);
					if (!mounted.current) return;
					actionEpoch.current++;
					onApplyState(next, "action");
					onSuccess?.(next);
				} catch (cause) {
					if (mounted.current) {
						const msg = managementErrorText(cause, t);
						setError(msg);
						if (label === "checkUpdate") setCheckUpdateError(msg);
					}
				} finally {
					inFlight.current.delete(label);
					if (mounted.current) {
						if (label === "toggle") setPendingEnabled(void 0);
						if (label === "autoUpdate") setPendingAutoUpdate(void 0);
						setBusyActions(new Set(inFlight.current));
					}
				}
			}
			function startLogin(target, explicitServerUrl) {
				setLoginTarget(target);
				setLoginUrl(null);
				const targetUrl = target === "cloud" ? "" : (explicitServerUrl ?? serverUrl).trim();
				runAction(`login:${target}`, {
					action: "connectorLoginStart",
					serverUrl: targetUrl
				}, (next) => {
					if (target === "cloud") setServerUrl("");
					else if (targetUrl) setServerUrl(targetUrl);
					const pending = next.connector?.pendingLogin;
					const url = pending?.verificationUriComplete || pending?.verificationUri;
					if (url) {
						setLoginUrl(url);
						openExternal(url);
					} else if (pending) {
						setError(`未能获取授权链接。请在浏览器打开 ${pending.verificationUri || "https://v3.agents-anywhere.com/activate"} 并输入代码 ${pending.userCode || ""}`);
					} else {
						setError("登录请求已发送，但未返回授权信息，请重试或查看日志。");
					}
				});
			}
			const connectionBusy = [...busyActions].some(isLifecycleAction);
			const refreshing = busyActions.has("refresh");
			const openingDesktop = busyActions.has("openDesktop");
			const checkingUpdate = busyActions.has("checkUpdate") || Boolean(connector.update?.checking);
			const autoUpdateBusy = busyActions.has("autoUpdate");
			const transitioning = [...busyActions].some((action) => action === "start" || action === "offline" || action === "logout" || action === "toggle" || action.startsWith("login:") || action.startsWith("online"));
			const status = connector.status;
			const pending = connector.pendingLogin;
			const verifyUrl = pending ? pending.verificationUriComplete || pending.verificationUri : loginUrl;
			const isDesktopInstalled = connector.ownership === "delegated" && connector.delegatedKind === "desktop" && connector.desktop?.status === "installed";
			const dotState = connector.ownership === "error" || connector.ownership === "conflict" || status?.connection === "error" ? "error" : connector.ownership === "starting" || Boolean(pending) || status?.connection === "connecting" || transitioning ? "ongoing" : status?.online || connector.ownership === "delegated" && connector.delegatedKind === "desktop" && !status && !isDesktopInstalled ? "done" : "warning";
			const connectionText = !status ? connector.ownership === "starting" ? t("connector.status.starting") : connector.ownership === "conflict" ? t("connector.status.conflict") : isDesktopInstalled ? t("connector.status.desktopStopped") : connector.ownership === "delegated" && connector.delegatedKind === "desktop" ? t("connector.status.managedDesktop") : connector.ownership === "delegated" && connector.delegatedKind === "external" ? t("connector.status.managedOtherInstance") : connector.ownership === "delegated" ? t("connector.status.managedExternal") : t("connector.status.stopped") : pending ? t("connector.status.waitingSignIn") : status.needsEnrollmentChoice ? t("connector.status.chooseEnrollment") : status.connection === "online" ? t("connector.status.online") : status.connection === "connecting" ? t("connector.status.connecting") : status.connection === "error" ? t("connector.status.error") : t("connector.status.offline");
			const modeText = status?.mode === "encrypted" ? t("connector.mode.encrypted") : status?.mode === "normal" ? t("connector.mode.normal") : t("connector.mode.notEnrolled");
			const userText = !status?.loggedIn ? t("connector.user.notSignedIn") : status.user ? status.user.name || status.user.email || status.user.id : t("connector.user.device");
			const webAppUrl = resolveWebUrl(status?.serverUrl, connector.settings.serverUrl || connector.defaultServerUrl);
			const sameDefaultServer = Boolean(status?.serverUrl && status.serverUrl.trim().replace(/\/+$/u, "") === connector.defaultServerUrl.trim().replace(/\/+$/u, ""));
			return {
				connector,
				busyActions,
				connectionBusy,
				refreshing,
				openingDesktop,
				checkingUpdate,
				autoUpdateBusy,
				enabledChecked: pendingEnabled ?? connector.settings.enabled,
				autoUpdateChecked: pendingAutoUpdate ?? Boolean(connector.update?.autoUpdate),
				error,
				checkUpdateError,
				dotState,
				connectionText,
				modeText,
				userText,
				webAppUrl,
				sameDefaultServer,
				serverUrl,
				setServerUrl: (value) => {
					setServerUrl(value);
					setError("");
				},
				verifyUrl,
				loginTarget,
				clearError: () => setError(""),
				isActionBusy: (key) => busyActions.has(key),
				runAction,
				startLogin
			};
		}
		function ConnectorInlineLoginCard({ ctrl }) {
			const { t } = usePanelI18n();
			const { connector, connectionBusy, isActionBusy, error } = ctrl;
			const pending = connector.pendingLogin;
			const prefilledCustom = connector.settings.serverUrl && connector.settings.serverUrl !== connector.defaultServerUrl ? connector.settings.serverUrl : "";
			const [showSelfHosted, setShowSelfHosted] = (0, react.useState)(false);
			const [customUrl, setCustomUrl] = (0, react.useState)(prefilledCustom);
			const [selectedServer, setSelectedServer] = (0, react.useState)(null);
			const [validationError, setValidationError] = (0, react.useState)("");
			const showingChoice = !selectedServer && !pending;
			const activeServerUrl = pending?.serverUrl || selectedServer?.url || connector.defaultServerUrl;
			const { termsUrl, privacyUrl } = resolveLegalUrls(showingChoice ? connector.defaultServerUrl : activeServerUrl, connector.defaultServerUrl);
			const startingLogin = isActionBusy("login:cloud") || isActionBusy("login:server");
			const inlineError = error || connector.lastError || connector.status?.lastError;
			const agentsLink = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExternalLink, {
				className: "aaBridgeInlineLink",
				href: AGENTS_ANYWHERE_URL,
				children: "Agents Anywhere"
			});
			const legalFooter = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
				className: "aaBridgeLoginLegal",
				children: [
					t("connector.legalPrefix"),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExternalLink, {
						href: termsUrl,
						children: t("connector.termsOfService")
					}),
					t("connector.legalAnd"),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExternalLink, {
						href: privacyUrl,
						children: t("connector.privacyPolicy")
					}),
					t("connector.legalSuffix")
				]
			});
			const submitCustomServer = () => {
				if (connectionBusy) return;
				try {
					const normalized = normalizeCustomServerUrl(customUrl);
					setValidationError("");
					ctrl.clearError();
					setSelectedServer({
						target: "server",
						url: normalized
					});
				} catch {
					setValidationError(t("connector.invalidCustomServerUrl"));
				}
			};
			const handleChangeServer = () => {
				if (connectionBusy) return;
				ctrl.clearError();
				if (pending) {
					ctrl.runAction("cancelLogin", { action: "connectorLoginCancel" }, () => {
						setSelectedServer(null);
					});
					return;
				}
				setSelectedServer(null);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgeCard aaBridgeSignedOut",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeSignedOutTitle",
						children: pending ? t("connector.waitingAuthTitle") : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [t("connector.signInTitlePrefix"), agentsLink] })
					}),
					showingChoice ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeSignedOutDescription",
						children: t("connector.signInDesc")
					}) : pending && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeSignedOutDescription",
						children: t("connector.waitingAuthDesc")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeLoginInlineBody",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeLoginStack",
							children: [
								showingChoice ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "primary",
									className: "aaBridgeLoginPillBtn",
									icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CloudGlyph, {}),
									disabled: connectionBusy,
									onClick: () => {
										setValidationError("");
										ctrl.clearError();
										setSelectedServer({
											target: "cloud",
											url: connector.defaultServerUrl
										});
									},
									children: t("connector.signInCloud")
								}), showSelfHosted ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
									className: "aaBridgeLoginStack",
									onSubmit: (event) => {
										event.preventDefault();
										submitCustomServer();
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeLoginDivider",
											"aria-hidden": "true",
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("connector.or") }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {})
											]
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
												className: "aaBridgeLoginFieldLabel",
												htmlFor: "aa-bridge-selfhosted-url",
												children: t("connector.selfHostedLabel")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Input, {
												id: "aa-bridge-selfhosted-url",
												className: "aaBridgeLoginServerInput",
												icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ServerGlyph, {}),
												type: "text",
												inputMode: "url",
												autoComplete: "url",
												autoCapitalize: "none",
												autoCorrect: "off",
												spellCheck: false,
												autoFocus: true,
												disabled: connectionBusy,
												value: customUrl,
												onChange: (event) => {
													setCustomUrl(event.target.value);
													setValidationError("");
													ctrl.clearError();
												},
												placeholder: t("connector.selfHostedPlaceholder"),
												"aria-invalid": Boolean(validationError) || void 0
											}),
											validationError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: _acp_styles_PluginManagerPage_module_1_default.reason,
												role: "alert",
												children: validationError
											})
										] }),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
											type: "submit",
											variant: "outline",
											className: "aaBridgeLoginPillBtn aaBridgeLoginOutlineBtn",
											disabled: connectionBusy || !customUrl.trim(),
											children: t("connector.connectServer")
										})
									]
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "ghost",
									className: "aaBridgeLoginTextBtn",
									disabled: connectionBusy,
									onClick: () => {
										setValidationError("");
										ctrl.clearError();
										setShowSelfHosted(true);
									},
									children: t("connector.selfHostedLabel")
								})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeLoginServerBar",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "aaBridgeLoginServerInfo",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ServerGlyph, {}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "aaBridgeLoginServerUrl",
											title: activeServerUrl,
											children: activeServerUrl
										})]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "ghost",
										size: "sm",
										className: "aaBridgeLoginBackBtn",
										icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronLeftOutlineRegular, { size: 12 }),
										disabled: connectionBusy,
										onClick: handleChangeServer,
										children: t("connector.useDifferentServer")
									})]
								}), pending ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeLoginCodeBox",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "aaBridgeLoginCodeValue",
										children: pending.userCode
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
										text: pending.userCode,
										label: t("logs.copy"),
										copiedLabel: t("common.copied")
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeLoginWaitingActions",
									children: [
										ctrl.verifyUrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
											variant: "primary",
											size: "sm",
											icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconGlobeOutlineRegular, { size: 14 }),
											onClick: () => openExternal(ctrl.verifyUrl),
											children: t("connector.pending.openBrowser")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
											variant: "outline",
											size: "sm",
											disabled: connectionBusy,
											onClick: () => {
												ctrl.runAction("poll", { action: "connectorLoginPoll" });
											},
											children: isActionBusy("poll") ? t("common.checking") : t("connector.pending.checkNow")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
											variant: "ghost",
											size: "sm",
											disabled: connectionBusy,
											onClick: () => {
												ctrl.runAction("cancelLogin", { action: "connectorLoginCancel" });
											},
											children: t("common.cancel")
										})
									]
								})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "primary",
									className: "aaBridgeLoginPillBtn",
									disabled: connectionBusy,
									icon: startingLogin ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconLoadingOutlineRegular, {
										size: 16,
										className: "aaBridgeSpin"
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(AnywhereGlyph, {}),
									onClick: () => {
										const target = selectedServer?.target ?? "cloud";
										ctrl.startLogin(target, target === "server" ? selectedServer?.url : void 0);
									},
									children: startingLogin ? t("connector.status.connecting") : t("connector.continueWithAgents")
								})] }),
								inlineError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "aaBridgeError",
									role: "alert",
									children: inlineError
								}),
								legalFooter
							]
						})
					})
				]
			});
		}
		function UserAvatar({ avatarUrl }) {
			const [failedUrl, setFailedUrl] = (0, react.useState)(null);
			const src = avatarUrl && failedUrl !== avatarUrl ? avatarUrl : null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: "aaBridgeAvatar",
				children: src ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
					className: "aaBridgeAvatarImg",
					src,
					alt: "",
					"aria-hidden": "true",
					referrerPolicy: "no-referrer",
					onError: () => setFailedUrl(src)
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconUserOutlineRegular, { size: 20 })
			});
		}
		function OnlineModeSelector({ online, busy, onSelect }) {
			const { t } = usePanelI18n();
			const [open, setOpen] = (0, react.useState)(false);
			const selectorRef = (0, react.useRef)(null);
			const current = online ? "online" : "offline";
			const closeMenu = (0, react.useCallback)(() => setOpen(false), []);
			(0, react.useEffect)(() => {
				if (busy) setOpen(false);
			}, [busy]);
			const handleSelect = (0, react.useCallback)((id) => {
				selectorRef.current?.focus({ preventScroll: true });
				setOpen(false);
				if ((id === "online" || id === "offline") && id !== current) onSelect(id);
			}, [current, onSelect]);
			const anchor = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				ref: selectorRef,
				type: "button",
				className: "aaBridgeSelectTrigger",
				disabled: busy,
				"aria-busy": busy,
				"aria-label": t("connector.remoteStateLabel"),
				"aria-haspopup": "menu",
				"aria-expanded": open,
				onClick: () => setOpen((prev) => !prev),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: online ? t("connector.modeOnline") : t("connector.modeOffline") }), busy ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconLoadingOutlineRegular, {
					size: 12,
					className: "aaBridgeSpin"
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, {
					size: 12,
					className: "aaBridgeSelectChevron"
				})]
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
				open,
				onClose: closeMenu,
				items: [{
					id: "online",
					label: t("connector.modeOnline")
				}, {
					id: "offline",
					label: t("connector.modeOffline")
				}],
				selectedId: current,
				onSelect: handleSelect,
				align: "end",
				portal: true,
				anchor
			});
		}
		function ConnectorHeroCard({ ctrl }) {
			const { t } = usePanelI18n();
			const [confirmLogout, setConfirmLogout] = (0, react.useState)(false);
			const { connector, connectionBusy, refreshing, openingDesktop, isActionBusy, error, dotState, connectionText, modeText, userText, webAppUrl, sameDefaultServer } = ctrl;
			const status = connector.status;
			const pending = connector.pendingLogin;
			const failure = error || connector.lastError || status?.lastError;
			(0, react.useEffect)(() => {
				if (!status?.loggedIn || connector.ownership !== "managed") setConfirmLogout(false);
			}, [status?.loggedIn, connector.ownership]);
			if (connector.ownership === "delegated") {
				const isDesktop = connector.delegatedKind === "desktop";
				const isDesktopInstalled = isDesktop && connector.desktop?.status === "installed";
				const delegatedLabel = isDesktopInstalled ? t("connector.delegated.desktopStopped") : isDesktop ? t("connector.delegated.desktop") : connector.delegatedKind === "external" ? t("connector.delegated.otherInstance") : t("connector.delegated.external");
				const subtitle = status?.loggedIn ? [
					userText,
					status.deviceName,
					modeText
				].filter(Boolean).join(" · ") : isDesktopInstalled ? t("connector.delegated.desktopStoppedDesc") : isDesktop ? t("connector.delegated.desktopDesc") : connector.delegatedKind === "external" ? t("connector.delegated.otherInstanceDesc") : t("connector.delegated.externalDesc");
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeHeroCard",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeRow",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeIdentity",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UserAvatar, { avatarUrl: status?.loggedIn ? status.user?.avatar : void 0 }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: "aaBridgeIdentityCopy",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "aaBridgeName",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Agents Anywhere" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
											className: "aaBridgeStatusTag",
											tone: isDesktopInstalled ? "warning" : "info",
											children: delegatedLabel
										})]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "aaBridgeSecondary",
										children: subtitle
									})]
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "aaBridgeActions",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: "aaBridgeStatusInline",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: dotState }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: connectionText })]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIconButton, {
									label: t("common.refreshStatus"),
									spinning: refreshing,
									disabled: refreshing || connectionBusy,
									onClick: () => {
										ctrl.runAction("refresh", { action: "connectorRefresh" });
									}
								})]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: "aaBridgeDivider" }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeRow",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("connector.remoteConnection") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgeActions",
								children: isDesktop && connector.desktop?.canOpen ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [status?.loggedIn && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "outline",
									size: "sm",
									icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconGlobeOutlineRegular, { size: 14 }),
									onClick: () => openExternal(webAppUrl),
									children: t("connector.openWeb")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "primary",
									size: "sm",
									disabled: openingDesktop,
									onClick: () => {
										ctrl.runAction("openDesktop", { action: "connectorOpenDesktop" });
									},
									children: isDesktopInstalled ? openingDesktop ? t("connector.launching") : t("connector.launchDesktop") : openingDesktop ? t("connector.opening") : t("connector.openDesktop")
								})] }) : status?.loggedIn && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "primary",
									size: "sm",
									icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconGlobeOutlineRegular, { size: 14 }),
									onClick: () => openExternal(webAppUrl),
									children: t("connector.openWeb")
								})
							})]
						})
					]
				}), failure && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "aaBridgeError",
					role: "alert",
					children: failure
				})] });
			}
			if (connector.ownership === "managed" && (pending || status && !status.loggedIn)) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConnectorInlineLoginCard, { ctrl });
			if (connector.ownership === "managed" && status?.loggedIn) {
				const metaLine = [
					status.user?.email && status.user.name ? status.user.email : void 0,
					status.deviceName ? `${status.deviceName} · ${modeText}` : modeText,
					status.serverUrl && !sameDefaultServer ? status.serverUrl : void 0
				].filter(Boolean).join(" · ");
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeHeroCard",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeRow",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeIdentity",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(UserAvatar, { avatarUrl: status.user?.avatar }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "aaBridgeIdentityCopy",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "aaBridgeName",
											children: userText
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "aaBridgeSecondary",
											children: metaLine || t("connector.user.signedIn")
										})]
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: "aaBridgeActions",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "aaBridgeStatusInline",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: dotState }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: connectionText })]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIconButton, {
										label: t("common.refreshStatus"),
										spinning: refreshing,
										disabled: refreshing || connectionBusy,
										onClick: () => {
											ctrl.runAction("refresh", { action: "connectorRefresh" });
										}
									})]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: "aaBridgeDivider" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeRow",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("connector.remoteConnection") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "aaBridgeActions",
									children: status.needsEnrollmentChoice ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "primary",
										size: "sm",
										disabled: connectionBusy,
										onClick: () => {
											ctrl.runAction("online:encrypted", {
												action: "connectorOnline",
												mode: "encrypted"
											});
										},
										children: t("connector.enrollEncrypted")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "outline",
										size: "sm",
										disabled: connectionBusy,
										onClick: () => {
											ctrl.runAction("online:normal", {
												action: "connectorOnline",
												mode: "normal"
											});
										},
										children: t("connector.enrollNormal")
									})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(OnlineModeSelector, {
										online: status.online,
										busy: connectionBusy,
										onSelect: (next) => {
											ctrl.runAction(next, { action: next === "online" ? "connectorOnline" : "connectorOffline" });
										}
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "primary",
										size: "sm",
										icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconGlobeOutlineRegular, { size: 14 }),
										onClick: () => openExternal(webAppUrl),
										children: t("connector.openWeb")
									})] })
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: "aaBridgeDivider" }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeRow",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("connector.signOut") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "aaBridgeActions",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
										variant: "outline",
										size: "sm",
										className: _acp_styles_PluginManagerPage_module_1_default.danger,
										disabled: connectionBusy,
										"aria-haspopup": "dialog",
										onClick: () => {
											ctrl.clearError();
											setConfirmLogout(true);
										},
										children: t("connector.signOutBtn")
									})
								})]
							})
						]
					}),
					failure && !confirmLogout && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeError",
						role: "alert",
						children: failure
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Modal, {
						open: confirmLogout,
						title: t("connector.signOut"),
						closeLabel: t("connector.signOutCloseLabel"),
						description: t("connector.signOutConfirmDesc"),
						onClose: () => {
							if (!connectionBusy) setConfirmLogout(false);
						},
						footer: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							"data-modal-autofocus": true,
							disabled: connectionBusy,
							onClick: () => setConfirmLogout(false),
							children: t("common.cancel")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "primary",
							className: "aaBridgeDangerFill",
							disabled: connectionBusy,
							onClick: () => {
								ctrl.runAction("logout", {
									action: "connectorLogout",
									unbind: false
								}, () => setConfirmLogout(false));
							},
							children: isActionBusy("logout") ? t("connector.signingOut") : t("connector.signOutConfirmBtn")
						})] }),
						children: error ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: _acp_styles_PluginManagerPage_module_1_default.reason,
							role: "alert",
							children: error
						}) : null
					})
				] });
			}
			const fallbackDesc = connector.desktop?.status === "error" ? connector.desktop.message || t("connector.desktopVerifyError") : connector.ownership === "disabled" ? t("connector.disabledDesc") : connector.ownership === "conflict" ? t("connector.conflictDesc") : t("connector.preparingDesc");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "aaBridgeHeroCard",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeRow",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeIdentity",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeAvatar",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconUserOutlineRegular, { size: 20 })
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "aaBridgeIdentityCopy",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgeName",
								children: "Agents Anywhere"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgeSecondary",
								children: fallbackDesc
							})]
						})]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: "aaBridgeActions",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "aaBridgeStatusInline",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: dotState }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: connectionText })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIconButton, {
								label: t("common.refreshStatus"),
								spinning: refreshing,
								disabled: refreshing || connectionBusy,
								onClick: () => {
									ctrl.runAction("refresh");
								}
							}),
							connector.desktop?.status === "error" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								variant: "outline",
								size: "sm",
								disabled: refreshing,
								onClick: () => {
									ctrl.runAction("refresh");
								},
								children: refreshing ? t("common.checking") : t("common.checkAgain")
							}) : connector.ownership === "disabled" && !connector.settings.enabled && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								variant: "primary",
								size: "sm",
								disabled: connectionBusy,
								onClick: () => {
									ctrl.runAction("toggle", {
										action: "connectorToggle",
										enabled: true
									});
								},
								children: t("connector.enableRemote")
							}),
							connector.desktop?.status !== "error" && connector.ownership !== "conflict" && connector.settings.enabled && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								variant: "primary",
								size: "sm",
								disabled: connectionBusy,
								onClick: () => {
									ctrl.runAction("start", { action: "connectorStart" });
								},
								children: isActionBusy("start") ? t("connector.startingAction") : t("connector.startConnector")
							})
						]
					})]
				})
			}), failure && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: "aaBridgeError",
				role: "alert",
				children: failure
			})] });
		}
		function ConnectorPairingsCard({ ctrl }) {
			const { t } = usePanelI18n();
			const { connector, isActionBusy } = ctrl;
			if (connector.pairings.length === 0) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "aaBridgeHeroCard",
				children: connector.pairings.map((pairing, index) => {
					const pairingAction = `pairing:${pairing.pairingId}`;
					const pairingBusy = isActionBusy(pairingAction);
					return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [index > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: "aaBridgeDivider" }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "aaBridgeRowCopy",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", { children: [pairing.clientLabel, pairing.platform ? ` (${pairing.platform})` : ""] }), pairing.sasCode && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: "aaBridgeSecondary",
								children: [t("connector.pairingSasPrefix"), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: pairing.sasCode })]
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "aaBridgeActions",
							children: [
								pairing.status === "awaiting_allow" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "primary",
									size: "sm",
									disabled: pairingBusy,
									onClick: () => {
										ctrl.runAction(pairingAction, {
											action: "connectorResolvePairing",
											pairingId: pairing.pairingId,
											decision: "allow"
										});
									},
									children: t("connector.pairingAllow")
								}),
								pairing.status === "awaiting_approval" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "primary",
									size: "sm",
									disabled: pairingBusy,
									onClick: () => {
										ctrl.runAction(pairingAction, {
											action: "connectorResolvePairing",
											pairingId: pairing.pairingId,
											decision: "approve"
										});
									},
									children: t("connector.pairingApprove")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "outline",
									size: "sm",
									disabled: pairingBusy,
									onClick: () => {
										ctrl.runAction(pairingAction, {
											action: "connectorResolvePairing",
											pairingId: pairing.pairingId,
											decision: "reject"
										});
									},
									children: t("connector.pairingReject")
								})
							]
						})]
					})] }, pairing.pairingId);
				})
			});
		}
		function ConnectorSettingsGroup({ ctrl }) {
			const { t, language } = usePanelI18n();
			const [detailsOpen, setDetailsOpen] = (0, react.useState)(false);
			const { connector, connectionBusy, checkingUpdate, checkUpdateError, autoUpdateBusy, enabledChecked, autoUpdateChecked } = ctrl;
			const status = connector.status;
			const update = connector.update;
			const versionText = update ? formatConnectorVersion(update.version, update.commit) : "";
			const updateFeedback = update ? formatConnectorUpdateFeedback(update, {
				checking: checkingUpdate,
				checkError: checkUpdateError,
				language,
				t
			}) : void 0;
			const runtimeFacts = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				status?.deviceId && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
					label: t("connector.deviceId"),
					value: status.deviceId
				}),
				status?.serverUrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
					label: t("connector.serverUrl"),
					value: status.serverUrl
				}),
				status && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
					label: t("connector.process"),
					value: `PID ${status.pid} · v${status.connectorVersion}`
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
					label: t("connector.dataDir"),
					value: status?.dataDir || connector.dataDir
				})
			] });
			if (connector.ownership === "delegated") {
				const summary = status ? `v${status.connectorVersion} · PID ${status.pid}` : connector.delegatedKind === "desktop" && connector.desktop?.status === "installed" ? t("connector.runtime.desktopStopped") : connector.delegatedKind === "desktop" ? t("connector.runtime.desktopRunning") : connector.delegatedKind === "external" ? t("connector.runtime.otherInstance") : t("connector.runtime.externalProcess");
				return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
					title: "Connector",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExpandableRow, {
						label: t("connector.runtimeTitle"),
						description: t("connector.runtimeDesc"),
						summary,
						open: detailsOpen,
						onToggle: () => setDetailsOpen((current) => !current),
						expandLabel: t("connector.runtimeExpand"),
						collapseLabel: t("connector.runtimeCollapse"),
						children: runtimeFacts
					})
				});
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
				title: "Connector",
				children: update ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {
						label: t("connector.autoStartLabel"),
						description: t("connector.autoStartDesc"),
						checked: enabledChecked,
						disabled: connectionBusy,
						onChange: (enabled) => {
							ctrl.runAction("toggle", {
								action: "connectorToggle",
								enabled
							});
						}
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {
						label: t("connector.autoUpdateLabel"),
						description: t("connector.autoUpdateDesc"),
						checked: autoUpdateChecked,
						disabled: autoUpdateBusy,
						onChange: (enabled) => {
							ctrl.runAction("autoUpdate", {
								action: "connectorAutoUpdate",
								enabled
							});
						}
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ExpandableRow, {
						label: t("connector.versionLabel"),
						badge: update.source === "cached" ? t("connector.tagHotUpdated") : t("connector.tagBundled"),
						description: updateFeedback?.detail ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "aaBridgeUpdateDesc",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: versionText }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: `aaBridgeUpdateDetail aaBridgeUpdateDetail_${updateFeedback.detailTone ?? "warning"}`,
								role: updateFeedback.detailTone === "error" ? "alert" : "status",
								children: ["· ", updateFeedback.detail]
							})]
						}) : versionText,
						actions: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [updateFeedback && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "aaBridgeStatusInline",
							role: updateFeedback.dotState === "error" ? "alert" : "status",
							title: updateFeedback.title,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: updateFeedback.dotState }), updateFeedback.label]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							size: "sm",
							icon: checkingUpdate ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconLoadingOutlineRegular, {
								size: 13,
								className: "aaBridgeSpin"
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineRegular, { size: 13 }),
							disabled: checkingUpdate,
							onClick: () => {
								ctrl.runAction("checkUpdate", { action: "connectorCheckUpdate" });
							},
							children: t("connector.checkUpdates")
						})] }),
						open: detailsOpen,
						onToggle: () => setDetailsOpen((current) => !current),
						expandLabel: t("connector.runtimeExpand"),
						collapseLabel: t("connector.runtimeCollapse"),
						children: [update.source === "cached" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
							label: t("connector.bundledBaseline"),
							value: formatConnectorVersion(update.bundledVersion, update.bundledCommit)
						}), runtimeFacts]
					})
				] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExpandableRow, {
					label: t("connector.autoStartLabel"),
					description: t("connector.autoStartDesc"),
					actions: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
						label: t("connector.autoStartLabel"),
						checked: enabledChecked,
						disabled: connectionBusy,
						onChange: (enabled) => {
							ctrl.runAction("toggle", {
								action: "connectorToggle",
								enabled
							});
						}
					}),
					open: detailsOpen,
					onToggle: () => setDetailsOpen((current) => !current),
					expandLabel: t("connector.detailsExpand"),
					collapseLabel: t("connector.detailsCollapse"),
					children: runtimeFacts
				})
			});
		}
		function ConnectorResourcesGroup() {
			const { t } = usePanelI18n();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
				title: t("connector.aboutTitle"),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ControlRow, {
					label: t("connector.resources"),
					children: HOME_LINKS.map(({ key, url, icon }) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						size: "sm",
						icon: icon === "download" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconDownloadOutlineRegular, { size: 13 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconLinkOutlineRegular, { size: 13 }),
						onClick: () => openExternal(url),
						children: t(key)
					}, url))
				})
			});
		}
		// src/panel/logs-client.ts
		/** Browser client helpers for Agent Bridge runtime logs and pre-startup diagnostics. */
		async function fetchJson(url, signal) {
			const response = await fetch(url, {
				cache: "no-store",
				...signal ? { signal } : {}
			});
			if (response.status === 404 || response.status === 503) throw new ManagementError("unavailable", response.status);
			const value = await response.json().catch(() => void 0);
			if (!response.ok) throw value && typeof value === "object" && typeof value.error === "string" && value.error ? new Error(value.error) : new ManagementError("http", response.status);
			if (value === void 0) throw new ManagementError("invalid", response.status);
			return value;
		}
		async function readRuntimeLogs(query, signal) {
			const params = new URLSearchParams();
			if (query?.source) params.set("source", query.source);
			if (query?.minLevel) params.set("minLevel", query.minLevel);
			if (query?.beforeSeq !== void 0 && query.beforeSeq !== null) params.set("beforeSeq", String(query.beforeSeq));
			if (query?.afterSeq !== void 0 && query.afterSeq !== null) params.set("afterSeq", String(query.afterSeq));
			if (query?.limit !== void 0) params.set("limit", String(query.limit));
			const qs = params.toString();
			const page = await fetchJson(qs ? `${RUNTIME_LOGS_PATH}?${qs}` : RUNTIME_LOGS_PATH, signal);
			if (!Array.isArray(page?.items) || typeof page.available !== "boolean") throw new ManagementError("invalid", 200);
			return page;
		}
		async function readConnectorLogs(query, signal) {
			const params = new URLSearchParams();
			if (query?.before !== void 0) params.set("before", String(query.before));
			if (query?.after !== void 0) params.set("after", String(query.after));
			const qs = params.toString();
			const page = await fetchJson(qs ? `${CONNECTOR_LOGS_PATH}?${qs}` : CONNECTOR_LOGS_PATH, signal);
			if (!Array.isArray(page?.entries) || typeof page.hasMore !== "boolean") throw new ManagementError("invalid", 200);
			return page;
		}
		async function readStartupDiagnostics(signal) {
			const list = await fetchJson(STARTUP_DIAGNOSTICS_PATH, signal);
			if (!Array.isArray(list)) throw new ManagementError("invalid", 200);
			return list;
		}
		async function openLogsDirectory(target) {
			const response = await fetch(OPEN_LOGS_DIR_PATH, {
				method: "POST",
				cache: "no-store",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ target })
			});
			if (response.status === 404 || response.status === 503) throw new ManagementError("unavailable", response.status);
			const value = await response.json().catch(() => void 0);
			if (!response.ok) throw value && typeof value === "object" && typeof value.error === "string" && value.error ? new Error(value.error) : new ManagementError("http", response.status);
			if (!value || value.opened !== true || typeof value.path !== "string") throw new ManagementError("invalid", 200);
			return value;
		}
		// src/panel/logs-section.tsx
		/**
		* Unified Runtime Logs (`plugin`, `bridge`, `connector`) & Pre-startup Diagnostics panel,
		* modeled after `Agents-Anywhere/dsh-bridge-next`'s BridgeLogsPanel & ConnectorLogsPanel
		* using `@deepseek-ai/dsh-client-ui-primitives` and DSH `--dsw-*` design tokens.
		*/
		const LEVELS = [
			"debug",
			"info",
			"warn",
			"error"
		];
		const LEVEL_RANK = {
			debug: 10,
			info: 20,
			warn: 30,
			error: 40
		};
		const PAGE_LIMIT = 200;
		const POLL_INTERVAL_MS = 2e3;
		const DIAGNOSTIC_EN = {
			"本机连接被占用，无法启动。": "The local connection is in use and cannot start.",
			"本机连接启动失败：访问权限不足。": "The local connection could not start: permission denied.",
			"本机连接启动失败：无法保存连接信息。": "The local connection could not start: unable to save connection information.",
			"本机连接未能启动。": "The local connection could not start.",
			"Connector 连接失败，详情见下方错误信息和终端输出。": "The Connector failed to connect. See the error details and terminal output below."
		};
		function translateDiagnostic(message, zh) {
			if (zh || !message) return message;
			return DIAGNOSTIC_EN[message] ?? message;
		}
		function formatTime(iso, zh) {
			const date = new Date(iso);
			if (Number.isNaN(date.getTime())) return "--:--:--";
			return date.toLocaleTimeString(zh ? "zh-CN" : "en-US", {
				hour12: false,
				hour: "2-digit",
				minute: "2-digit",
				second: "2-digit"
			});
		}
		function mergeBySeq(entries) {
			const map = /* @__PURE__ */ new Map();
			for (const entry of entries) map.set(entry.seq, entry);
			return [...map.values()].sort((a, b) => a.seq - b.seq).slice(-1e4);
		}
		function formatEntriesForCopy(entries) {
			return entries.map((entry) => {
				const parts = [`${entry.time} [${entry.source.toUpperCase()}] [${entry.level.toUpperCase()}] [${entry.name}] ${entry.message}`];
				if (entry.details && entry.details !== "{}") parts.push(entry.details);
				if (entry.exception) parts.push(entry.exception);
				return parts.join("\n");
			}).join("\n");
		}
		function filterKeyOf(source, minLevel) {
			return `${source}:${minLevel}`;
		}
		/** Synchronously preview matching rows from a broader cached slice while fetching the authoritative page. */
		function previewFromCache(cache, source, minLevel) {
			const exact = cache.get(filterKeyOf(source, minLevel));
			if (exact) return exact;
			const minRank = LEVEL_RANK[minLevel];
			const candidates = [
				filterKeyOf(source, "debug"),
				filterKeyOf("all", minLevel),
				filterKeyOf("all", "debug")
			];
			for (const key of candidates) {
				const base = cache.get(key);
				if (!base) continue;
				const items = base.entries.filter((entry) => (source === "all" || entry.source === source) && LEVEL_RANK[entry.level] >= minRank);
				if (items.length === 0 && source === "connector" && !base.pageMeta.available) continue;
				return {
					entries: items,
					older: false,
					lastSeq: items.at(-1)?.seq ?? 0,
					pageMeta: { ...base.pageMeta },
					initialized: false
				};
			}
		}
		function LogSourceTabs({ view, onChange }) {
			const { t } = usePanelI18n();
			const tabsId = (0, react.useId)();
			const tabItem = (value, label) => ({
				value,
				label,
				id: `${tabsId}-${value}`,
				panelId: `${tabsId}-${value}-panel`
			});
			const items = [
				tabItem("all", t("logs.tab.all")),
				tabItem("plugin", t("logs.tab.plugin")),
				tabItem("bridge", "Bridge"),
				tabItem("connector", "Connector"),
				tabItem("bootstrap", t("logs.tab.bootstrap"))
			];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SegmentedTabs, {
				className: "aaBridgeLogTabs",
				label: t("logs.sourceNavLabel"),
				value: view,
				items,
				onChange
			});
		}
		function LogsSection({ active, view, onViewChange }) {
			const lastRuntimeSourceRef = (0, react.useRef)("all");
			if (view !== "bootstrap") lastRuntimeSourceRef.current = view;
			const runtimeSource = view === "bootstrap" ? lastRuntimeSourceRef.current : view;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgeLogsWrap",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					hidden: view === "bootstrap",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(UnifiedRuntimeLogView, {
						active: active && view !== "bootstrap",
						source: runtimeSource,
						onOpenBootstrap: () => onViewChange("bootstrap")
					})
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					hidden: view !== "bootstrap",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PreStartupDiagnosticsView, { active: active && view === "bootstrap" })
				})]
			});
		}
		function OpenLogsDirButton({ target, pathHint, onError }) {
			const { t } = usePanelI18n();
			const [opening, setOpening] = (0, react.useState)(false);
			const mountedRef = (0, react.useRef)(true);
			(0, react.useEffect)(() => {
				mountedRef.current = true;
				return () => {
					mountedRef.current = false;
				};
			}, []);
			const handleOpen = async () => {
				onError(null);
				setOpening(true);
				try {
					await openLogsDirectory(target);
				} catch (error) {
					if (mountedRef.current) onError(error instanceof Error && error.message ? error.message : t("logs.openFolderError"));
				} finally {
					if (mountedRef.current) setOpening(false);
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
				size: "sm",
				variant: "outline",
				icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconFolderOpenOutlineRegular, { size: 13 }),
				disabled: opening,
				...pathHint ? { title: pathHint } : {},
				onClick: () => {
					handleOpen();
				},
				children: t("logs.openFolder")
			});
		}
		function UnifiedRuntimeLogView({ active, source, onOpenBootstrap }) {
			const { t } = usePanelI18n();
			const zh = t("language") === "zh";
			const [minLevel, setMinLevel] = (0, react.useState)("debug");
			const [paused, setPaused] = (0, react.useState)(false);
			const [manualBusy, setManualBusy] = (0, react.useState)(false);
			const [openDirError, setOpenDirError] = (0, react.useState)(null);
			const [viewState, setViewState] = (0, react.useState)({
				entries: [],
				older: false,
				pageMeta: null,
				error: null,
				loadingInitial: false
			});
			const cacheRef = (0, react.useRef)(/* @__PURE__ */ new Map());
			const abortRef = (0, react.useRef)(void 0);
			const requestIdRef = (0, react.useRef)(0);
			const pollInFlightRef = (0, react.useRef)(false);
			const activeKeyRef = (0, react.useRef)(filterKeyOf(source, minLevel));
			activeKeyRef.current = filterKeyOf(source, minLevel);
			const runFetch = (0, react.useCallback)(async (mode, targetSource, targetLevel) => {
				const key = filterKeyOf(targetSource, targetLevel);
				if (mode === "poll" && pollInFlightRef.current) return;
				const cached = cacheRef.current.get(key);
				if (mode === "older" && (!cached?.initialized || cached.entries.length === 0 || !cached.older)) return;
				const isPoll = mode === "poll";
				if (isPoll) pollInFlightRef.current = true;
				else abortRef.current?.abort();
				const controller = isPoll ? void 0 : new AbortController();
				if (controller) abortRef.current = controller;
				const reqId = isPoll ? requestIdRef.current : ++requestIdRef.current;
				if (mode === "manual" || mode === "older") setManualBusy(true);
				const filterSource = targetSource === "all" ? null : targetSource;
				const filterMinLevel = targetLevel === "debug" ? null : targetLevel;
				const previous = cached?.entries ?? [];
				const canIncremental = Boolean(cached?.initialized && previous.length > 0 && (mode === "poll" || mode === "manual"));
				const query = mode === "older" && previous.length > 0 ? {
					source: filterSource,
					minLevel: filterMinLevel,
					beforeSeq: previous[0].seq,
					limit: PAGE_LIMIT
				} : canIncremental ? {
					source: filterSource,
					minLevel: filterMinLevel,
					afterSeq: previous.at(-1).seq,
					limit: PAGE_LIMIT
				} : {
					source: filterSource,
					minLevel: filterMinLevel,
					limit: PAGE_LIMIT
				};
				try {
					let page = await readRuntimeLogs(query, controller?.signal);
					if (controller?.signal.aborted || reqId !== requestIdRef.current || activeKeyRef.current !== key) return;
					if (!page.available) {
						const nextCache = {
							entries: [],
							older: false,
							lastSeq: 0,
							pageMeta: {
								available: false,
								updatedAt: page.updatedAt,
								logsPath: page.logsPath
							},
							initialized: false
						};
						cacheRef.current.set(key, nextCache);
						setViewState({
							entries: [],
							older: false,
							pageMeta: nextCache.pageMeta,
							error: null,
							loadingInitial: false
						});
						return;
					}
					if (canIncremental && page.items.length === 0 && page.total > 0 && cached) {
						const nextMeta = {
							available: true,
							updatedAt: page.updatedAt,
							logsPath: page.logsPath
						};
						cacheRef.current.set(key, {
							...cached,
							pageMeta: nextMeta
						});
						setViewState((prev) => ({
							...prev,
							pageMeta: nextMeta,
							error: null,
							loadingInitial: false
						}));
						return;
					}
					const seqRegressed = Boolean(cached?.initialized) && (page.total === 0 && previous.length > 0 || page.items.length > 0 && page.lastSeq !== null && page.lastSeq < (cached?.lastSeq ?? 0) || page.items.length > 0 && page.lastSeq !== null && previous.length > 0 && !mode.startsWith("old") && page.lastSeq < previous.at(-1).seq);
					if (seqRegressed) {
						page = await readRuntimeLogs({
							source: filterSource,
							minLevel: filterMinLevel,
							limit: PAGE_LIMIT
						}, controller?.signal);
						if (controller?.signal.aborted || reqId !== requestIdRef.current || activeKeyRef.current !== key) return;
					}
					const isInitialOrReset = !cached?.initialized || mode === "initial" || seqRegressed || previous.length === 0;
					const merged = isInitialOrReset ? mergeBySeq(page.items) : mode === "older" ? mergeBySeq([...page.items, ...previous]) : mergeBySeq([...previous, ...page.items]);
					const nextOlder = isInitialOrReset || mode === "older" ? page.hasMoreBefore : Boolean(cached?.older) || merged.length > 0 && previous.length > 0 && merged[0].seq > previous[0].seq;
					const nextMeta = {
						available: true,
						updatedAt: page.updatedAt,
						logsPath: page.logsPath
					};
					const nextLastSeq = page.lastSeq ?? (isInitialOrReset ? 0 : cached?.lastSeq ?? 0);
					cacheRef.current.set(key, {
						entries: merged,
						older: nextOlder,
						lastSeq: nextLastSeq,
						pageMeta: nextMeta,
						initialized: true
					});
					setViewState({
						entries: merged,
						older: nextOlder,
						pageMeta: nextMeta,
						error: null,
						loadingInitial: false
					});
				} catch (cause) {
					if (cause instanceof Error && cause.name === "AbortError") return;
					if (reqId === requestIdRef.current && activeKeyRef.current === key) setViewState((prev) => ({
						...prev,
						error: t("logs.runtimeReadError"),
						loadingInitial: false
					}));
				} finally {
					if (isPoll) pollInFlightRef.current = false;
					else if (reqId === requestIdRef.current) setManualBusy(false);
				}
			}, [t]);
			(0, react.useEffect)(() => {
				const preview = previewFromCache(cacheRef.current, source, minLevel);
				if (preview) setViewState({
					entries: preview.entries,
					older: preview.older,
					pageMeta: preview.pageMeta,
					error: null,
					loadingInitial: false
				});
				else setViewState((prev) => ({
					...prev,
					error: null,
					loadingInitial: prev.pageMeta === null && prev.entries.length === 0
				}));
				if (!active) {
					abortRef.current?.abort();
					return;
				}
				const mode = cacheRef.current.get(filterKeyOf(source, minLevel))?.initialized ? "poll" : "initial";
				runFetch(mode, source, minLevel);
				return () => {
					abortRef.current?.abort();
				};
			}, [
				active,
				source,
				minLevel,
				runFetch
			]);
			(0, react.useEffect)(() => {
				if (!active || paused) return;
				const timer = setInterval(() => {
					if (document.visibilityState !== "hidden") runFetch("poll", source, minLevel);
				}, POLL_INTERVAL_MS);
				return () => clearInterval(timer);
			}, [
				active,
				paused,
				source,
				minLevel,
				runFetch
			]);
			(0, react.useEffect)(() => {
				setOpenDirError(null);
			}, [source]);
			const sourceLabel = (entrySource) => entrySource === "plugin" ? t("logs.tab.plugin") : entrySource === "bridge" ? "Bridge" : "Connector";
			const levelButtonLabel = (lvl) => lvl === "debug" ? "ALL" : lvl === "error" ? "ERROR" : `${lvl.toUpperCase()}+`;
			const copyText = (0, react.useMemo)(() => formatEntriesForCopy(viewState.entries), [viewState.entries]);
			const scopeText = source === "all" ? t("logs.tab.all") : sourceLabel(source);
			const refreshText = paused ? t("logs.paused") : t("logs.updatingInterval");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "aaBridgeLogPanel",
				"aria-label": t("logs.runtimeTitle"),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeLogToolbar",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeLogHeading",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("logs.runtimeTitle") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("logs.runtimeSubtitle") })]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "aaBridgeLogStatus",
							role: "status",
							children: viewState.pageMeta ? `${refreshText} · ${t("logs.updatedAt", { time: formatTime(viewState.pageMeta.updatedAt, zh) })} · ${scopeText} · ${t("logs.showingEntries", { count: viewState.entries.length })}` : viewState.error ? t("logs.noneLoaded") : t("logs.loadingRuntime")
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeLogFilters",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeLogLevels",
							role: "group",
							"aria-label": t("logs.levelFilterLabel"),
							children: LEVELS.map((level) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								size: "sm",
								variant: minLevel === level ? "primary" : "ghost",
								"aria-pressed": minLevel === level,
								onClick: () => setMinLevel(level),
								children: levelButtonLabel(level)
							}, level))
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeActions",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(OpenLogsDirButton, {
									target: source === "connector" ? "connector" : "bridge",
									pathHint: viewState.pageMeta?.logsPath ?? void 0,
									onError: setOpenDirError
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
									text: copyText,
									disabled: viewState.entries.length === 0,
									label: t("logs.copyLogs"),
									copiedLabel: t("common.copied")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									size: "sm",
									variant: "outline",
									"aria-pressed": paused,
									onClick: () => setPaused((value) => !value),
									children: paused ? t("logs.resume") : t("logs.pause")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									size: "sm",
									variant: "outline",
									disabled: manualBusy,
									onClick: () => void runFetch("manual", source, minLevel),
									children: t("logs.refresh")
								})
							]
						})]
					}),
					openDirError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeError",
						role: "alert",
						children: openDirError
					}),
					viewState.error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeError",
						role: "alert",
						children: viewState.error
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeLogBox",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeLogViewport",
							tabIndex: 0,
							"aria-label": t("logs.viewportLabel"),
							children: viewState.loadingInitial && viewState.entries.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "aaBridgeLogEmpty",
								role: "status",
								children: t("logs.loadingRuntime")
							}) : viewState.pageMeta && !viewState.pageMeta.available ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeLogUnavailable",
								role: "status",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("logs.connectorUnavailable") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									size: "sm",
									variant: "outline",
									onClick: onOpenBootstrap,
									children: t("logs.viewBootstrap")
								})]
							}) : viewState.entries.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "aaBridgeLogEmpty",
								children: t("logs.emptyRuntime")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
								className: "aaBridgeLogEntries",
								"aria-label": t("logs.entriesLabel"),
								children: [...viewState.entries].reverse().map((entry) => {
									const outcome = entry.outcome ?? (entry.level === "error" ? "failure" : "info");
									const outcomeLabel = {
										success: t("logs.outcome.success"),
										failure: t("logs.outcome.failure"),
										pending: t("logs.outcome.pending"),
										info: entry.level === "warn" ? t("logs.outcome.notice") : t("logs.outcome.info")
									}[outcome];
									const srcLabel = sourceLabel(entry.source);
									const headline = entry.method ? entry.message && entry.message !== entry.method ? `${entry.method} · ${entry.message}` : entry.method : entry.message;
									const detailText = Boolean(entry.details && entry.details !== "{}") ? entry.message ? `${entry.message}\n${entry.details}` : entry.details : entry.message;
									return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", {
										className: "aaBridgeLogEntry",
										"data-outcome": outcome,
										"data-source": entry.source,
										"data-level": entry.level,
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", {
											className: "aaBridgeLogSummary",
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("time", {
													dateTime: entry.time,
													children: formatTime(entry.time, zh)
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: "aaBridgeLogSourceBadge",
													"data-source": entry.source,
													children: srcLabel
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: "aaBridgeLogLevelBadge",
													"data-level": entry.level,
													children: entry.level.toUpperCase()
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
													title: headline,
													children: headline
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: "aaBridgeLogOutcome",
													children: outcomeLabel
												})
											]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeLogDetail",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "aaBridgeLogDetailHead",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", { children: [
													"#",
													entry.seq,
													" · ",
													srcLabel,
													" · ",
													entry.name,
													" · ",
													entry.level.toUpperCase()
												] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
													text: formatEntriesForCopy([entry]),
													label: t("logs.copy"),
													copiedLabel: t("common.copied")
												})]
											}), (detailText || entry.exception) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "aaBridgeLogDetailBox",
												children: [detailText && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", { children: detailText }), entry.exception && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
													className: "aaBridgeLogException",
													children: entry.exception
												})]
											})]
										})] })
									}, entry.seq);
								})
							})
						}), viewState.pageMeta?.available && viewState.older && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeLogLoadOlder",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								size: "sm",
								variant: "ghost",
								disabled: manualBusy,
								onClick: () => void runFetch("older", source, minLevel),
								children: t("logs.loadOlderEntries")
							})
						})]
					})
				]
			});
		}
		function PreStartupDiagnosticsView({ active }) {
			const { t } = usePanelI18n();
			const zh = t("language") === "zh";
			const [entries, setEntries] = (0, react.useState)([]);
			const [older, setOlder] = (0, react.useState)(false);
			const [paused, setPaused] = (0, react.useState)(false);
			const [manualBusy, setManualBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const [failures, setFailures] = (0, react.useState)([]);
			const [diagnosticError, setDiagnosticError] = (0, react.useState)(false);
			const [openDirError, setOpenDirError] = (0, react.useState)(null);
			const viewport = (0, react.useRef)(null);
			const current = (0, react.useRef)([]);
			const inFlight = (0, react.useRef)(false);
			const abortRef = (0, react.useRef)(void 0);
			const generation = (0, react.useRef)(0);
			const initialized = (0, react.useRef)(false);
			const scroll = (0, react.useRef)(null);
			const refresh = (0, react.useCallback)(async (mode = "latest") => {
				if (inFlight.current) return;
				inFlight.current = true;
				if (mode === "manual" || mode === "older") setManualBusy(true);
				const version = generation.current;
				const controller = new AbortController();
				abortRef.current = controller;
				const diagnosticTask = readStartupDiagnostics(controller.signal).then((value) => {
					if (version === generation.current) {
						setFailures(value);
						setDiagnosticError(false);
					}
				}, (cause) => {
					if (cause instanceof Error && cause.name === "AbortError") return;
					if (version === generation.current) setDiagnosticError(true);
				});
				const previous = current.current;
				const query = mode === "older" && previous.length ? { before: previous[0].id } : initialized.current && previous.length ? { after: previous.at(-1).id } : {};
				try {
					let page = await readConnectorLogs(query, controller.signal);
					if (controller.signal.aborted || version !== generation.current) return;
					const reset = initialized.current && (page.newestId === null || previous.length > 0 && page.newestId < previous.at(-1).id);
					if (reset && page.newestId !== null) page = await readConnectorLogs(void 0, controller.signal);
					if (controller.signal.aborted || version !== generation.current) return;
					const element = viewport.current;
					if (mode === "older" && element && !reset) scroll.current = {
						height: element.scrollHeight,
						top: element.scrollTop
					};
					else if (!initialized.current || reset || element && element.scrollHeight - element.clientHeight - element.scrollTop < 48) scroll.current = "bottom";
					const merged = reset || !initialized.current ? page.entries : mode === "older" ? [...page.entries, ...previous] : [...previous, ...page.entries];
					const next = [...new Map(merged.map((entry) => [entry.id, entry])).values()].filter((entry) => page.oldestId !== null && entry.id >= page.oldestId).slice(-1e4);
					current.current = next;
					initialized.current = true;
					if (page.entries.length > 0 || next.length !== previous.length || reset || mode === "older") setEntries(next);
					setOlder(page.oldestId !== null && next.length > 0 && next[0].id > page.oldestId);
					setError(null);
				} catch (cause) {
					if (!(cause instanceof Error && cause.name === "AbortError") && version === generation.current) setError(t("logs.connectorLogsReadError"));
				} finally {
					await diagnosticTask;
					if (version === generation.current) {
						inFlight.current = false;
						setManualBusy(false);
					}
				}
			}, [t]);
			(0, react.useLayoutEffect)(() => {
				const element = viewport.current;
				if (element && scroll.current) element.scrollTop = scroll.current === "bottom" ? element.scrollHeight : scroll.current.top + element.scrollHeight - scroll.current.height;
				scroll.current = null;
			}, [entries]);
			(0, react.useEffect)(() => {
				if (!active) {
					abortRef.current?.abort();
					return;
				}
				inFlight.current = false;
				refresh("latest");
				return () => {
					generation.current += 1;
					abortRef.current?.abort();
				};
			}, [refresh, active]);
			(0, react.useEffect)(() => {
				if (!active || paused) return;
				const timer = setInterval(() => {
					if (document.visibilityState !== "hidden") refresh("latest");
				}, POLL_INTERVAL_MS);
				return () => clearInterval(timer);
			}, [
				active,
				paused,
				refresh
			]);
			const copyTerminalText = (0, react.useMemo)(() => entries.map((entry) => `${entry.time} ${entry.text}`).join("\n"), [entries]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "aaBridgeLogPanel",
				"aria-label": t("logs.bootstrapTitle"),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeLogToolbar",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeLogHeading",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("logs.bootstrapTitle") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("logs.bootstrapSubtitle") })]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "aaBridgeLogStatus",
							role: "status",
							children: manualBusy ? t("common.loading") : `${paused ? t("logs.pausedUpdates") : t("logs.updatingInterval")} · ${t("logs.showingLines", { count: entries.length })}`
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeLogFilters aaBridgeLogFiltersEnd",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeActions",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(OpenLogsDirButton, {
									target: "bootstrap",
									onError: setOpenDirError
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
									text: copyTerminalText,
									disabled: entries.length === 0,
									label: t("logs.copyOutput"),
									copiedLabel: t("common.copied")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									size: "sm",
									variant: "outline",
									"aria-pressed": paused,
									onClick: () => setPaused((value) => !value),
									children: paused ? t("logs.resume") : t("logs.pause")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									size: "sm",
									variant: "outline",
									disabled: manualBusy,
									onClick: () => void refresh("manual"),
									children: t("logs.refresh")
								})
							]
						})
					}),
					openDirError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeError",
						role: "alert",
						children: openDirError
					}),
					diagnosticError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeError",
						role: "alert",
						children: t("logs.startupFailureReadError")
					}),
					failures.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeStartupSection",
						"aria-label": t("logs.currentFailures"),
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("logs.currentFailures") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeLogBox",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
								className: "aaBridgeStartupFailures",
								children: failures.map((failure) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", {
									className: "aaBridgeLogEntry",
									"data-outcome": "failure",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("summary", {
										className: "aaBridgeLogSummary",
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("time", {
												dateTime: failure.time,
												children: formatTime(failure.time, zh)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "aaBridgeLogSourceBadge",
												children: failure.source === "plugin" ? t("logs.tab.plugin") : "Bridge"
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "aaBridgeLogLevelBadge",
												"data-level": "error",
												children: "ERROR"
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: failure.event }),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "aaBridgeLogOutcome",
												children: t("logs.outcome.failure")
											})
										]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "aaBridgeLogDetail",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeLogDetailHead",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: translateDiagnostic(failure.message, zh) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
												text: `${failure.time} [${failure.source.toUpperCase()}] [ERROR] ${failure.event}\n${failure.message}\n${failure.details}`,
												label: t("logs.copy"),
												copiedLabel: t("common.copied")
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
											className: "aaBridgeLogDetailBox",
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", { children: failure.details })
										})]
									})] })
								}, `${failure.source}:${failure.time}`))
							})
						})]
					}),
					error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeError",
						role: "alert",
						children: error
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						ref: viewport,
						className: "aaBridgeLogTerminal",
						tabIndex: 0,
						"aria-label": t("logs.terminalLabel"),
						onScroll: (event) => {
							if (event.currentTarget.scrollTop <= 24 && older) refresh("older");
						},
						children: [
							older && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								size: "sm",
								variant: "ghost",
								disabled: manualBusy,
								onClick: () => void refresh("older"),
								children: t("logs.loadOlderLines")
							}),
							!entries.length && !manualBusy && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: "aaBridgeLogEmpty",
								children: t("logs.emptyBootstrap")
							}),
							entries.map((entry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeLogTerminalLine",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("time", {
										dateTime: entry.time,
										children: formatTime(entry.time, zh)
									}),
									" ",
									entry.text
								]
							}, entry.id))
						]
					})
				]
			});
		}
		// src/panel/orches-tab.tsx
		/**
		* Orches (Multi-Agent Connector Proxy & ACP Host) management tab inside Agent Bridge panel.
		* Houses all Connector-discovered local agents (Orches orchestration routes + external ACP commands),
		* Orches proxy toggle, and persistent session bindings.
		*/
		/** Prefix `v` only when the version starts with a digit so `codex-cli 0.172.0` doesn't become `vcodex-cli 0.172.0`. */
		function formatVersion(version) {
			const trimmed = version?.trim() ?? "";
			if (!trimmed) return "";
			return /^\d/u.test(trimmed) ? `v${trimmed}` : trimmed;
		}
		function agentDotState(agent) {
			if (!agent.installed && agent.kind === "builtin") return "warning";
			switch (agent.status) {
				case "running": return "done";
				case "starting": return "ongoing";
				case "error": return "error";
				default: return "warning";
			}
		}
		function formatBindingTimestamp(iso, language) {
			const ms = Date.parse(iso);
			if (Number.isNaN(ms)) return iso;
			const date = new Date(ms);
			const sameYear = date.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear();
			return date.toLocaleString(language, {
				...sameYear ? {} : { year: "numeric" },
				month: "2-digit",
				day: "2-digit",
				hour: "2-digit",
				minute: "2-digit",
				hour12: false
			});
		}
		function formatBindingCwd(cwd) {
			const trimmed = cwd.trim().replace(/[/\\]+$/u, "");
			if (!trimmed) return "";
			const parts = trimmed.split(/[/\\]+/u).filter(Boolean);
			return parts.length > 2 ? parts.slice(-2).join("/") : trimmed;
		}
		function shortenSessionId(id) {
			const colonIdx = id.indexOf(":");
			if (colonIdx !== -1) {
				const prefix = id.slice(0, colonIdx);
				const rest = id.slice(colonIdx + 1);
				return rest.length > 12 ? `${prefix}:${rest.slice(0, 8)}` : id;
			}
			return id.length > 12 ? id.slice(0, 8) : id;
		}
		function normalizePolicy(policy) {
			return {
				...policy?.defaultModel ? { defaultModel: policy.defaultModel } : {},
				...policy?.defaultReasoningEffort ? { defaultReasoningEffort: policy.defaultReasoningEffort } : {},
				allowModelSelection: policy?.allowModelSelection ?? false,
				allowedModels: [...policy?.allowedModels ?? []]
			};
		}
		function policiesEqual(a, b) {
			return (a.defaultModel ?? "") === (b.defaultModel ?? "") && (a.defaultReasoningEffort ?? "") === (b.defaultReasoningEffort ?? "") && a.allowModelSelection === b.allowModelSelection && a.allowedModels.length === b.allowedModels.length && a.allowedModels.every((id, idx) => id === b.allowedModels[idx]);
		}
		function AgentModelPolicySection({ agent, savedPolicy, catalog, busyAction, disabled, onAction }) {
			const { t } = usePanelI18n();
			const baseline = normalizePolicy(savedPolicy);
			const [draft, setDraft] = (0, react.useState)(() => baseline);
			const savedKey = JSON.stringify(baseline);
			(0, react.useEffect)(() => {
				setDraft(normalizePolicy(savedPolicy));
			}, [savedKey]);
			const inspectKey = `inspect:${agent.agentId}`;
			const saveKey = `savePolicy:${agent.agentId}`;
			const isInspecting = busyAction === inspectKey;
			const isSaving = busyAction === saveKey;
			const isDirty = !policiesEqual(draft, baseline);
			const missingAllowedModels = draft.allowModelSelection && draft.allowedModels.length === 0;
			const modelMap = /* @__PURE__ */ new Map();
			for (const m of catalog?.models ?? []) modelMap.set(m.id, {
				id: m.id,
				label: m.label || m.id
			});
			for (const id of [
				...draft.defaultModel ? [draft.defaultModel] : [],
				...draft.allowedModels,
				...catalog?.currentModel ? [catalog.currentModel] : []
			]) if (id && !modelMap.has(id)) modelMap.set(id, {
				id,
				label: id
			});
			const modelOptions = [...modelMap.values()];
			const effortMap = /* @__PURE__ */ new Map();
			for (const e of catalog?.efforts ?? []) effortMap.set(e.value, {
				value: e.value,
				label: e.label || e.value
			});
			if (draft.defaultReasoningEffort && !effortMap.has(draft.defaultReasoningEffort)) effortMap.set(draft.defaultReasoningEffort, {
				value: draft.defaultReasoningEffort,
				label: draft.defaultReasoningEffort
			});
			const effortOptions = [...effortMap.values()];
			const toggleAllowedModel = (modelId, checked) => {
				setDraft((prev) => {
					const next = checked ? prev.allowedModels.includes(modelId) ? prev.allowedModels : [...prev.allowedModels, modelId] : prev.allowedModels.filter((id) => id !== modelId);
					return {
						...prev,
						allowedModels: next
					};
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgePolicySection",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgePolicyHeader",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgePolicyHeading",
							children: t("orches.policy.heading")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							size: "sm",
							icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineRegular, { size: 13 }),
							disabled: disabled || busyAction !== null,
							onClick: () => {
								onAction(inspectKey, {
									action: "orchesInspectAgentCatalog",
									agentId: agent.agentId,
									refresh: true
								});
							},
							children: isInspecting ? t("orches.policy.inspecting") : t("orches.policy.refreshModels")
						})]
					}),
					catalog?.error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: _acp_styles_PluginManagerPage_module_1_default.reason,
						children: catalog.error
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgePolicyRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgePolicyCopy",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyTitle",
								children: t("orches.policy.defaultModel")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyHint",
								children: t("orches.policy.defaultModelHint")
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: "aaBridgeSelect",
							"aria-label": t("orches.policy.defaultModel"),
							value: draft.defaultModel ?? "",
							disabled: disabled || isSaving,
							onChange: (e) => {
								const val = e.target.value;
								setDraft((prev) => {
									const { defaultModel: _, ...rest } = prev;
									return val ? {
										...rest,
										defaultModel: val
									} : rest;
								});
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: "",
								children: catalog?.currentModel ? t("orches.policy.followDefaultWithValue", { value: catalog.currentModel }) : t("orches.policy.followDefault")
							}), modelOptions.map((opt) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: opt.id,
								children: opt.label
							}, opt.id))]
						})]
					}),
					effortOptions.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgePolicyRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgePolicyCopy",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyTitle",
								children: t("orches.policy.defaultEffort")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyHint",
								children: t("orches.policy.defaultEffortHint")
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: "aaBridgeSelect",
							"aria-label": t("orches.policy.defaultEffort"),
							value: draft.defaultReasoningEffort ?? "",
							disabled: disabled || isSaving,
							onChange: (e) => {
								const val = e.target.value;
								setDraft((prev) => {
									const { defaultReasoningEffort: _, ...rest } = prev;
									return val ? {
										...rest,
										defaultReasoningEffort: val
									} : rest;
								});
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: "",
								children: catalog?.currentEffort ? t("orches.policy.followDefaultWithValue", { value: catalog.currentEffort }) : t("orches.policy.followDefault")
							}), effortOptions.map((opt) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: opt.value,
								children: opt.label
							}, opt.value))]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgePolicyRow",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgePolicyCopy",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyTitle",
								children: t("orches.policy.allowSelection")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyHint",
								children: t("orches.policy.allowSelectionHint")
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
							label: t("orches.policy.allowSelection"),
							checked: draft.allowModelSelection,
							disabled: disabled || isSaving,
							onChange: (checked) => {
								setDraft((prev) => ({
									...prev,
									allowModelSelection: checked
								}));
							}
						})]
					}),
					draft.allowModelSelection && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeChecklistWrap",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeChecklistTop",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgeChecklistLabel",
								children: t("orches.policy.allowedModels")
							}), modelOptions.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeChecklistShortcuts",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "aaBridgeTextLinkBtn",
									disabled: disabled || isSaving,
									onClick: () => setDraft((prev) => ({
										...prev,
										allowedModels: modelOptions.map((m) => m.id)
									})),
									children: t("orches.policy.selectAll")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "aaBridgeTextLinkBtn",
									disabled: disabled || isSaving,
									onClick: () => setDraft((prev) => ({
										...prev,
										allowedModels: []
									})),
									children: t("orches.policy.clear")
								})]
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeChecklistScroll",
							children: modelOptions.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "aaBridgePolicyHint",
								children: isInspecting ? t("orches.policy.discovering") : t("orches.policy.noModels")
							}) : modelOptions.map((opt) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeChecklistItem",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Checkbox, {
									checked: draft.allowedModels.includes(opt.id),
									disabled: disabled || isSaving,
									label: opt.label,
									onChange: (checked) => toggleAllowedModel(opt.id, checked)
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "aaBridgeChecklistItemId",
									children: opt.id
								})]
							}, opt.id))
						})]
					}),
					missingAllowedModels && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgePolicyValidation",
						children: t("orches.policy.validationEmpty")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgePolicyFooter",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "primary",
							size: "sm",
							disabled: disabled || busyAction !== null || !isDirty || missingAllowedModels,
							onClick: () => {
								onAction(saveKey, {
									action: "orchesSaveAgentPolicy",
									agentId: agent.agentId,
									policy: draft
								});
							},
							children: isSaving ? t("common.saving") : t("common.save")
						}), isDirty && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
							variant: "outline",
							size: "sm",
							disabled: disabled || isSaving,
							onClick: () => setDraft(normalizePolicy(savedPolicy)),
							children: t("common.reset")
						})]
					})
				]
			});
		}
		function OrchesTab({ orches, connector, connectorCtrl, launcher, disabled, onState }) {
			const { t, language } = usePanelI18n();
			const [busyAction, setBusyAction] = (0, react.useState)(null);
			const [error, setError] = (0, react.useState)("");
			const [expandedAgents, setExpandedAgents] = (0, react.useState)({});
			const [uninstalledOpen, setUninstalledOpen] = (0, react.useState)(false);
			const [bindingsOpen, setBindingsOpen] = (0, react.useState)(false);
			const runOrchesAction = async (key, body) => {
				setBusyAction(key);
				setError("");
				try {
					onState(await callManagement(body));
				} catch (caught) {
					setError(managementErrorText(caught, t));
				} finally {
					setBusyAction(null);
				}
			};
			const toggleExpand = (agent) => {
				const nextOpen = !expandedAgents[agent.agentId];
				setExpandedAgents((prev) => ({
					...prev,
					[agent.agentId]: nextOpen
				}));
				if (nextOpen && agent.installed && agent.enabled && !orches?.agentCatalogs?.[agent.agentId] && busyAction === null) runOrchesAction(`inspect:${agent.agentId}`, {
					action: "orchesInspectAgentCatalog",
					agentId: agent.agentId,
					refresh: false
				});
			};
			const orchesEnabled = orches?.enabled ?? true;
			const bindings = orches?.bindings ?? [];
			const ownership = connector?.ownership ?? "none";
			const connectorActive = ownership === "managed" || ownership === "delegated" && connector?.desktop?.status !== "installed";
			const otherAgents = [...connector?.agents ?? []].filter((agent) => agent.agentId !== "dsh");
			const installedAgents = otherAgents.filter((agent) => agent.installed || agent.enabled || agent.kind === "custom").sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.agentId.localeCompare(b.agentId));
			const uninstalledAgents = otherAgents.filter((agent) => !agent.installed && !agent.enabled && agent.kind !== "custom").sort((a, b) => a.agentId.localeCompare(b.agentId));
			const agentNameById = new Map((connector?.agents ?? []).map((agent) => [agent.agentId, agent.name]));
			const installedCount = otherAgents.filter((agent) => agent.installed).length;
			const readyCount = otherAgents.filter((agent) => agent.installed && agent.enabled).length;
			const connectorBusy = connectorCtrl ? connectorCtrl.busyActions.size > 0 : false;
			const isRescanning = connectorCtrl?.isActionBusy("refreshAgents") ?? false;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeOrchesToolbar",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: "aaBridgeOrchesSummary",
						children: connectorActive ? t("orches.summaryActive", {
							installedCount,
							readyCount
						}) : t("orches.summaryInactive")
					}), connectorCtrl && connectorActive && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						size: "sm",
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineRegular, { size: 13 }),
						disabled: disabled || connectorBusy,
						onClick: () => {
							connectorCtrl.runAction("refreshAgents", { action: "connectorRefreshAgents" });
						},
						children: isRescanning ? t("orches.rescanning") : t("orches.rescan")
					})]
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {
					label: t("orches.enableLabel"),
					badge: orchesEnabled ? t("orches.readyBadge", { readyCount }) : t("orches.disabledBadge"),
					description: t("orches.enableDesc"),
					checked: orchesEnabled,
					disabled: disabled || busyAction !== null,
					onChange: (checked) => {
						runOrchesAction("toggle", {
							action: "orchesToggle",
							enabled: checked
						});
					}
				}) }),
				error && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: _acp_styles_PluginManagerPage_module_1_default.reason,
					children: error
				}),
				connectorActive && otherAgents.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeAccordionList",
					role: "region",
					"aria-label": t("orches.agentsRegion"),
					children: [installedAgents.map((agent) => {
						const expanded = Boolean(expandedAgents[agent.agentId]);
						const dot = agentDotState(agent);
						const statusLabel = !agent.installed && agent.kind === "builtin" ? t("orches.agent.notInstalled") : agent.status === "running" ? t("orches.agent.running") : agent.status === "starting" ? t("orches.agent.starting") : agent.status === "error" ? t("orches.agent.error") : t("orches.agent.disabled");
						const versionText = formatVersion(agent.version);
						const canToggle = ownership === "managed" && (agent.installed || agent.kind === "custom" || agent.enabled);
						const hasEndpoints = agent.installed || agent.enabled;
						const route = `connector/${agent.agentId}`;
						const acpCommand = `${launcher} --agent ${agent.agentId}`;
						return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeAccordionGroup",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeAccordionHeader",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "aaBridgeAccordionTrigger",
									"aria-expanded": expanded,
									onClick: () => toggleExpand(agent),
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "aaBridgeAccordionCopy",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
											className: "aaBridgeAccordionTitle",
											children: agent.name
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeAccordionMeta",
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: dot }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: statusLabel }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
													className: "aaBridgeAccordionAgentId",
													children: agent.agentId
												}),
												versionText && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "·" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: versionText })] }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("orches.agent.protocols") })
											]
										})]
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeAccordionRight",
									children: [canToggle && connectorCtrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
										label: t("orches.agent.enableLabel", { name: agent.name }),
										checked: agent.enabled,
										disabled: disabled || connectorBusy,
										onChange: (checked) => {
											connectorCtrl.runAction(`toggleAgent:${agent.agentId}`, {
												action: "connectorToggleAgent",
												agentId: agent.agentId,
												enabled: checked
											});
										}
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: "aaBridgeAccordionChevronBtn",
										"aria-label": expanded ? t("orches.agent.collapse", { name: agent.name }) : t("orches.agent.expand", { name: agent.name }),
										"aria-expanded": expanded,
										"data-open": expanded ? "" : void 0,
										onClick: () => toggleExpand(agent),
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 14 })
									})]
								})]
							}), expanded && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeAccordionBody",
								children: [hasEndpoints ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "aaBridgeAccordionSubRow",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeAccordionSubCopy",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
												className: "aaBridgeAccordionSubCode",
												children: route
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "aaBridgeAccordionSubHint",
												children: t("orches.agent.routeHint")
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
											text: route,
											label: t("orches.agent.copyRoute"),
											copiedLabel: t("common.copied")
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "aaBridgeAccordionSubRow",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeAccordionSubCopy",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
												className: "aaBridgeAccordionSubCode",
												children: acpCommand
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "aaBridgeAccordionSubHint",
												children: t("orches.agent.acpHint")
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
											text: acpCommand,
											label: t("orches.agent.copyAcp"),
											copiedLabel: t("common.copied")
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(AgentModelPolicySection, {
										agent,
										savedPolicy: orches?.agentPolicies?.[agent.agentId],
										catalog: orches?.agentCatalogs?.[agent.agentId],
										busyAction,
										disabled,
										onAction: runOrchesAction
									})
								] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "aaBridgeAccordionSubRow",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "aaBridgeAccordionSubHint",
										children: t("orches.agent.notDetectedHint")
									})
								}), agent.lastError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "aaBridgeAccordionSubRow",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: _acp_styles_PluginManagerPage_module_1_default.reason,
										children: agent.lastError
									})
								})]
							})]
						}, agent.agentId);
					}), uninstalledAgents.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeAccordionGroup",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeAccordionHeader",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "aaBridgeAccordionTrigger",
								"aria-expanded": uninstalledOpen,
								onClick: () => setUninstalledOpen((current) => !current),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeAccordionCopy",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "aaBridgeAccordionTitle",
										children: t("orches.agent.notInstalled")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "aaBridgeAccordionMeta",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tCount(t, uninstalledAgents.length, "orches.uninstalledSummary.one", "orches.uninstalledSummary.other") })
									})]
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "aaBridgeAccordionRight",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "aaBridgeAccordionChevronBtn",
									"aria-label": uninstalledOpen ? t("orches.collapseUninstalled") : t("orches.expandUninstalled"),
									"aria-expanded": uninstalledOpen,
									"data-open": uninstalledOpen ? "" : void 0,
									onClick: () => setUninstalledOpen((current) => !current),
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 14 })
								})
							})]
						}), uninstalledOpen && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeAccordionBody",
							children: uninstalledAgents.map((agent) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "aaBridgeAccordionSubRow",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeAccordionSubCopy",
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "aaBridgeAccordionSubTitle",
											children: agent.name
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "aaBridgeAccordionMeta",
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: "warning" }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("orches.agent.notInstalled") }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
													className: "aaBridgeAccordionAgentId",
													children: agent.agentId
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "·" }),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("orches.agent.protocols") })
											]
										}),
										agent.lastError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
											className: _acp_styles_PluginManagerPage_module_1_default.reason,
											children: agent.lastError
										})
									]
								})
							}, agent.agentId))
						})]
					})]
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "aaBridgeCard",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "aaBridgeRowCopy",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeName",
							children: t("orches.emptyTitle")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "aaBridgeSecondary",
							children: connectorActive ? t("orches.emptyRescanDesc") : t("orches.emptySignInDesc")
						})]
					})
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExpandableCard, {
					label: t("orches.bindingsTitle"),
					badge: tCount(t, bindings.length, "orches.bindingsCount.one", "orches.bindingsCount.other"),
					description: t("orches.bindingsHint"),
					actions: bindings.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						size: "sm",
						className: _acp_styles_PluginManagerPage_module_1_default.danger,
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 13 }),
						disabled: disabled || busyAction !== null,
						onClick: () => {
							runOrchesAction("clear", { action: "orchesClearBindings" });
						},
						children: busyAction === "clear" ? t("orches.clearingBindings") : t("orches.clearBindings")
					}) : void 0,
					open: bindingsOpen,
					onToggle: () => setBindingsOpen((current) => !current),
					expandLabel: t("orches.expandBindings"),
					collapseLabel: t("orches.collapseBindings"),
					children: bindings.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeExpandCardRow",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeExpandCardRowCopy",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: _acp_styles_fields_module_0_default.hint,
								children: t("orches.bindingsEmpty")
							})
						})
					}) : bindings.map((binding) => {
						const agentLabel = agentNameById.get(binding.agentId) ?? binding.agentId;
						const primaryTitle = binding.title || binding.parentTitle || agentLabel;
						const shortCwd = formatBindingCwd(binding.cwd);
						const formattedTime = formatBindingTimestamp(binding.updatedAt, language);
						const parsedTime = Date.parse(binding.updatedAt);
						const fullTime = Number.isNaN(parsedTime) ? binding.updatedAt : new Date(parsedTime).toLocaleString(language);
						const fromSessionText = binding.parentTitle && binding.parentTitle !== primaryTitle ? t("orches.binding.fromSession", { title: binding.parentTitle }) : "";
						const metaTooltip = [
							binding.parentTitle,
							binding.cwd,
							fullTime
						].filter(Boolean).join(" · ");
						const metaText = [
							fromSessionText,
							shortCwd,
							formattedTime
						].filter(Boolean).join(" · ");
						return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeExpandCardRow",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "aaBridgeExpandCardRowCopy",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: "aaBridgeControlTitleRow",
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: _acp_styles_fields_module_0_default.label,
												children: primaryTitle
											}),
											primaryTitle !== agentLabel && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
												tone: "neutral",
												className: "aaBridgeStatusTag",
												children: agentLabel
											}),
											binding.name && binding.name !== primaryTitle && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
												tone: "neutral",
												className: "aaBridgeStatusTag",
												children: binding.name
											}),
											binding.modelId && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
												tone: "neutral",
												className: "aaBridgeStatusTag",
												children: binding.modelId
											}),
											binding.reasoningEffort && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
												tone: "neutral",
												className: "aaBridgeStatusTag",
												children: binding.reasoningEffort
											})
										]
									}),
									metaText && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: _acp_styles_fields_module_0_default.hint,
										title: metaTooltip || void 0,
										children: metaText
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: _acp_styles_PluginManagerPage_module_1_default.subjectSpec,
										title: `DSH: ${binding.dshSessionId} → Connector: ${binding.connectorSessionId}`,
										children: `DSH ${shortenSessionId(binding.dshSessionId)} → ${shortenSessionId(binding.connectorSessionId)}`
									})
								]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "aaBridgeControlEnd",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
									variant: "outline",
									size: "sm",
									disabled: disabled || busyAction !== null,
									onClick: () => {
										runOrchesAction(`remove:${binding.dshSessionId}`, {
											action: "orchesRemoveBinding",
											dshSessionId: binding.dshSessionId
										});
									},
									children: t("orches.unbind")
								})
							})]
						}, binding.dshSessionId);
					})
				})
			] });
		}
		// src/cli-web-options.ts
		function isValidPort(port) {
			return Number.isInteger(port) && (port === 0 || port >= 1024 && port <= 65535);
		}
		function parsePortInput(text) {
			const trimmed = text.trim();
			if (trimmed === "") return {
				valid: true,
				port: void 0
			};
			if (!/^\d+$/u.test(trimmed)) return {
				valid: false,
				port: void 0
			};
			const port = Number(trimmed);
			return {
				valid: isValidPort(port),
				port
			};
		}
		function parseIpv4(input) {
			const parts = input.split(".");
			if (parts.length !== 4) return void 0;
			const octets = [];
			for (const part of parts) {
				if (!/^(?:0|[1-9]\d{0,2})$/u.test(part)) return void 0;
				const n = Number(part);
				if (n < 0 || n > 255) return void 0;
				octets.push(n);
			}
			return [
				octets[0],
				octets[1],
				octets[2],
				octets[3]
			];
		}
		function parseIpv6Side(segment, allowIpv4Tail) {
			if (segment === "") return [];
			const parts = segment.split(":");
			const groups = [];
			for (let i = 0; i < parts.length; i++) {
				const part = parts[i];
				if (part.includes(".")) {
					if (!allowIpv4Tail || i !== parts.length - 1) return void 0;
					const ipv4 = parseIpv4(part);
					if (!ipv4) return void 0;
					groups.push(ipv4[0] << 8 | ipv4[1], ipv4[2] << 8 | ipv4[3]);
					continue;
				}
				if (!/^[0-9a-fA-F]{1,4}$/u.test(part)) return void 0;
				groups.push(Number.parseInt(part, 16));
			}
			return groups;
		}
		function parseIpv6(input) {
			if (!input || input.includes("[") || input.includes("]") || /\s/u.test(input)) return void 0;
			const firstCompress = input.indexOf("::");
			if (firstCompress === -1) {
				const groups = parseIpv6Side(input, true);
				return groups && groups.length === 8 ? groups : void 0;
			}
			if (input.includes("::", firstCompress + 2)) return void 0;
			const left = parseIpv6Side(input.slice(0, firstCompress), false);
			const right = parseIpv6Side(input.slice(firstCompress + 2), true);
			if (!left || !right) return void 0;
			const missing = 8 - left.length - right.length;
			if (missing < 1) return void 0;
			return [
				...left,
				...Array(missing).fill(0),
				...right
			];
		}
		function isWildcardIpv6(groups) {
			if (groups.every((g) => g === 0)) return true;
			return groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 65535 && groups[6] === 0 && groups[7] === 0;
		}
		function validateCliWebHost(raw) {
			const trimmed = raw.trim();
			if (trimmed === "") return {
				valid: true,
				host: ""
			};
			if (/\s/u.test(trimmed)) return {
				valid: false,
				reason: "invalid"
			};
			const zoneIdx = trimmed.indexOf("%");
			if (zoneIdx !== -1) {
				if (!trimmed.slice(zoneIdx + 1)) return {
					valid: false,
					reason: "invalid"
				};
				const ipv6 = parseIpv6(trimmed.slice(0, zoneIdx));
				if (!ipv6) return {
					valid: false,
					reason: "invalid"
				};
				if (isWildcardIpv6(ipv6)) return {
					valid: false,
					reason: "wildcard"
				};
				return {
					valid: true,
					host: trimmed
				};
			}
			const ipv4 = parseIpv4(trimmed);
			if (ipv4) return ipv4.every((octet) => octet === 0) ? {
				valid: false,
				reason: "wildcard"
			} : {
				valid: true,
				host: trimmed
			};
			const ipv6 = parseIpv6(trimmed);
			if (ipv6) return isWildcardIpv6(ipv6) ? {
				valid: false,
				reason: "wildcard"
			} : {
				valid: true,
				host: trimmed
			};
			return {
				valid: false,
				reason: "invalid"
			};
		}
		const MAX_CLI_WEB_COMMAND_LENGTH = 2048;
		function validateCliWebCommand(raw) {
			if (/[\r\n\0]/u.test(raw)) return {
				valid: false,
				reason: "multiline"
			};
			const trimmed = raw.trim();
			if (trimmed === "") return {
				valid: true,
				command: ""
			};
			if (trimmed.length > MAX_CLI_WEB_COMMAND_LENGTH) return {
				valid: false,
				reason: "too-long"
			};
			return {
				valid: true,
				command: trimmed
			};
		}
		function normalizeCliWebOptions(raw) {
			if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid CLI web startup options");
			const entry = raw;
			let host = "";
			if (entry.host !== void 0) {
				if (typeof entry.host !== "string") throw new Error("Invalid CLI web listen host");
				const checked = validateCliWebHost(entry.host);
				if (!checked.valid) throw new Error(checked.reason === "wildcard" ? "Invalid CLI web listen host: wildcard address is not allowed" : "Invalid CLI web listen host");
				host = checked.host;
			}
			let port;
			if (entry.port !== void 0) {
				if (typeof entry.port !== "number" || !isValidPort(entry.port)) throw new Error("Invalid CLI web listen port: must be 0 or 1024–65535");
				port = entry.port;
			}
			let command = "";
			if (entry.command !== void 0) {
				if (typeof entry.command !== "string") throw new Error("Invalid CLI launch command");
				const checked = validateCliWebCommand(entry.command);
				if (!checked.valid) throw new Error(checked.reason === "multiline" ? "Invalid CLI launch command: multi-line commands are not allowed" : "Invalid CLI launch command: exceeds maximum length");
				command = checked.command;
			}
			if (!host && port === void 0 && !command) return void 0;
			return {
				...host ? { host } : {},
				...port !== void 0 ? { port } : {},
				...command ? { command } : {}
			};
		}
		function applyCliWebDraft(settings, appId, hostText, portText, commandText = "") {
			const checkedHost = validateCliWebHost(hostText);
			const parsedPort = parsePortInput(portText);
			const checkedCommand = validateCliWebCommand(commandText);
			const normalized = normalizeCliWebOptions({
				...checkedHost.valid && checkedHost.host ? { host: checkedHost.host } : {},
				...parsedPort.valid && parsedPort.port !== void 0 ? { port: parsedPort.port } : {},
				...checkedCommand.valid && checkedCommand.command ? { command: checkedCommand.command } : {}
			});
			const nextMap = { ...settings.cliWeb ?? {} };
			if (normalized) nextMap[appId] = normalized;
			else delete nextMap[appId];
			const { cliWeb: _prev, ...rest } = settings;
			return Object.keys(nextMap).length > 0 ? {
				...rest,
				cliWeb: nextMap
			} : rest;
		}
		// src/panel/panel.tsx
		/**
		* Agent Bridge management UI styled after Tokens Anywhere with official `@deepseek-ai/dsh-client-ui-primitives`
		* components: Hero card at the top, followed by `SegmentedTabs` switching official `field.*`, `DisclosureRow`,
		* `SettingsForm` / `SettingsValueField`, `Switch`, `Tag`, and `detail.*` blocks.
		*/
		const applicationIcons = {
			next: next_default,
			beta: beta_default,
			official: official_default,
			cli: void 0,
			other: void 0
		};
		function CliAppIcon() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: 32,
				height: 32,
				viewBox: "0 0 32 32",
				fill: "none",
				"aria-hidden": true,
				style: { flexShrink: 0 },
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						width: 32,
						height: 32,
						rx: 7,
						fill: "#1e2430"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: .5,
						y: .5,
						width: 31,
						height: 31,
						rx: 6.5,
						stroke: "currentColor",
						strokeOpacity: .14
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M9.5 11.5L14.5 16L9.5 20.5",
						stroke: "#e2e8f0",
						strokeWidth: 2,
						strokeLinecap: "round",
						strokeLinejoin: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M16 20.5H22.5",
						stroke: "#38bdf8",
						strokeWidth: 2,
						strokeLinecap: "round"
					})
				]
			});
		}
		function extractUrlPort(url) {
			if (!url) return void 0;
			try {
				return new URL(url).port || void 0;
			} catch {
				return;
			}
		}
		const SETTINGS_SYNC_ACTIONS = /* @__PURE__ */ new Set([
			"preference",
			"application",
			"save",
			"saveCliWeb",
			"removeApplication",
			"check"
		]);
		function actionLocks(action) {
			switch (action) {
				case "preference":
				case "application":
				case "save":
				case "saveCliWeb": return ["autostart-settings"];
				case "detectApplications": return ["autostart-apps"];
				case "removeApplication": return ["autostart-apps", "autostart-settings"];
				case "saveRouter": return ["router"];
				case "saveStream": return ["stream"];
				case "check":
				case "repair": return ["diagnostics"];
			}
		}
		function mergeManagementActionState(action, previous, value) {
			if (!previous) return value;
			switch (action) {
				case "saveRouter": {
					const { routerPortOverridden: _ro, aap: _aap, ...rest } = previous;
					return {
						...rest,
						routerSettings: value.routerSettings,
						checks: value.checks,
						...value.routerPortOverridden !== void 0 ? { routerPortOverridden: value.routerPortOverridden } : {},
						...value.aap !== void 0 ? { aap: value.aap } : {}
					};
				}
				case "saveStream": return {
					...previous,
					...value.streamSettings !== void 0 ? { streamSettings: value.streamSettings } : {},
					checks: value.checks
				};
				case "preference":
				case "application":
				case "save":
				case "saveCliWeb": {
					const { defaultApp: _da, applications: _apps, currentApp: _ca, ...rest } = previous;
					return {
						...rest,
						settings: value.settings,
						checks: value.checks,
						desktopAvailable: value.desktopAvailable,
						cliAvailable: value.cliAvailable,
						...value.applications !== void 0 ? { applications: value.applications } : {},
						...value.defaultApp !== void 0 ? { defaultApp: value.defaultApp } : {},
						...value.currentApp !== void 0 ? { currentApp: value.currentApp } : {}
					};
				}
				case "detectApplications":
				case "removeApplication": {
					const { defaultApp: _da, applications: _apps, currentApp: _ca, applicationDetection: _ad, ...rest } = previous;
					return {
						...rest,
						settings: value.settings,
						checks: value.checks,
						...value.applications !== void 0 ? { applications: value.applications } : {},
						...value.defaultApp !== void 0 ? { defaultApp: value.defaultApp } : {},
						...value.currentApp !== void 0 ? { currentApp: value.currentApp } : {},
						...value.applicationDetection !== void 0 ? { applicationDetection: value.applicationDetection } : {}
					};
				}
				case "check":
				case "repair": return {
					...value,
					live: latestConnectionState(previous.live, value.live)
				};
			}
		}
		function Panel({ t, language, frame = "section", placement }) {
			const translate = t ?? createPanelTranslator(language);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PanelI18nProvider, {
				t: translate,
				language,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PanelContent, {
					frame,
					placement
				})
			});
		}
		function PanelContent({ frame, placement }) {
			const { t, language } = usePanelI18n();
			const navId = (0, react.useId)();
			const [state, setState] = (0, react.useState)();
			const [draft, setDraft] = (0, react.useState)();
			const [routerPortText, setRouterPortText] = (0, react.useState)("");
			const [busy, setBusy] = (0, react.useState)(/* @__PURE__ */ new Set());
			const [error, setError] = (0, react.useState)("");
			const [saveError, setSaveError] = (0, react.useState)("");
			const [cliWebSaveError, setCliWebSaveError] = (0, react.useState)("");
			const [routerSaveError, setRouterSaveError] = (0, react.useState)("");
			const [streamSaveError, setStreamSaveError] = (0, react.useState)("");
			const [preferenceError, setPreferenceError] = (0, react.useState)("");
			const [applicationError, setApplicationError] = (0, react.useState)("");
			const [detection, setDetection] = (0, react.useState)();
			const [removingId, setRemovingId] = (0, react.useState)();
			const [expandedAppId, setExpandedAppId] = (0, react.useState)();
			const [pendingEnabled, setPendingEnabled] = (0, react.useState)();
			const [pendingStreamOptimize, setPendingStreamOptimize] = (0, react.useState)();
			const [pendingDefaultApp, setPendingDefaultApp] = (0, react.useState)();
			const [selectedTab, setSelectedTab] = (0, react.useState)("connections");
			const [logView, setLogView] = (0, react.useState)("all");
			const [aapDetailsOpen, setAapDetailsOpen] = (0, react.useState)(false);
			const [diagnosticsOpen, setDiagnosticsOpen] = (0, react.useState)(void 0);
			const [live, setLive] = (0, react.useState)();
			const [liveStatus, setLiveStatus] = (0, react.useState)("connecting");
			const [refreshError, setRefreshError] = (0, react.useState)("");
			const [refreshing, setRefreshing] = (0, react.useState)(false);
			const liveSequence = (0, react.useRef)(0);
			const refreshRequest = (0, react.useRef)(void 0);
			const running = (0, react.useRef)(/* @__PURE__ */ new Set());
			const runningLocks = (0, react.useRef)(/* @__PURE__ */ new Set());
			const latestStateRef = (0, react.useRef)(void 0);
			latestStateRef.current = state;
			const mounted = (0, react.useRef)(true);
			const managementLoaded = (0, react.useRef)(false);
			(0, react.useEffect)(() => {
				mounted.current = true;
				const controller = new AbortController();
				managementLoaded.current = false;
				let loading = false;
				let retryOnConnection = true;
				async function load() {
					if (managementLoaded.current || loading || controller.signal.aborted) return;
					loading = true;
					setError("");
					try {
						const value = await readManagementWhenReady(controller.signal);
						if (!controller.signal.aborted) {
							managementLoaded.current = true;
							setState(value);
							setDraft(value.settings);
							setRouterPortText(value.routerSettings.port === 0 ? "" : String(value.routerSettings.port));
						}
					} catch (cause) {
						retryOnConnection = cause instanceof ManagementError && cause.kind === "unavailable";
						if (cause instanceof ManagementError && cause.kind === "unavailable" && cause.status === 404) placement?.clear();
						if (!controller.signal.aborted) setError(cause);
					} finally {
						loading = false;
					}
				}
				const unwatch = watchConnections((value) => {
					liveSequence.current++;
					setLive((previous) => latestConnectionState(previous, value));
					setRefreshError("");
					if (retryOnConnection) load();
				}, setLiveStatus, () => {
					placement?.clear();
				});
				load();
				return () => {
					mounted.current = false;
					controller.abort();
					unwatch();
					refreshRequest.current?.abort();
				};
			}, []);
			const applyConnectorState = (0, react.useCallback)((next, mode) => {
				setState((previous) => {
					if (!previous) return next;
					const aapChanged = next.aap?.instanceId !== previous.aap?.instanceId || next.aap?.routerUrl !== previous.aap?.routerUrl;
					if (mode === "poll") {
						if (!aapChanged && JSON.stringify(previous.connector) === JSON.stringify(next.connector)) return previous;
						const { connector: _prev, aap: _prevAap, ...rest } = previous;
						return {
							...rest,
							...next.connector ? { connector: next.connector } : {},
							...next.aap ? { aap: next.aap } : {},
							...aapChanged ? { live: latestConnectionState(previous.live, next.live) } : {}
						};
					}
					const { connector: _prev, aap: _prevAap, ...rest } = previous;
					return {
						...rest,
						...next.connector ? { connector: next.connector } : {},
						...next.aap ? { aap: next.aap } : {},
						checks: next.checks,
						live: latestConnectionState(previous.live, next.live)
					};
				});
			}, []);
			const connectorCtrl = useConnectorController(state?.connector, applyConnectorState);
			const autoStartActive = pendingEnabled ?? state?.settings.enabled ?? false;
			const applications = state?.applications ?? [];
			const selectedApp = applications.find((app) => app.id === state?.settings.defaultApp) ?? applications.find((app) => app.id === state?.defaultApp);
			(0, react.useEffect)(() => {
				if (expandedAppId && (!autoStartActive || !applications.some((app) => app.id === expandedAppId))) setExpandedAppId(void 0);
			}, [
				autoStartActive,
				expandedAppId,
				applications
			]);
			(0, react.useEffect)(() => {
				setCliWebSaveError("");
			}, [expandedAppId]);
			async function refreshConnections() {
				if (refreshRequest.current) return;
				const controller = new AbortController();
				refreshRequest.current = controller;
				const sequence = liveSequence.current;
				setRefreshing(true);
				setRefreshError("");
				try {
					const response = await fetch(CONNECTIONS_PATH, {
						cache: "no-store",
						signal: controller.signal
					});
					if (!response.ok) throw new Error(`HTTP ${response.status}`);
					const value = await response.json();
					if (mounted.current && sequence === liveSequence.current) setLive((previous) => latestConnectionState(previous, value));
				} catch (cause) {
					if (!controller.signal.aborted) setRefreshError(cause instanceof Error ? cause.message : String(cause));
				} finally {
					refreshRequest.current = void 0;
					if (mounted.current) setRefreshing(false);
				}
			}
			async function act(action, settings, applicationId, streamSettings) {
				const locks = actionLocks(action);
				if (locks.some((lock) => runningLocks.current.has(lock))) return;
				running.current.add(action);
				for (const lock of locks) runningLocks.current.add(lock);
				setBusy(new Set(running.current));
				const setActionError = action === "preference" ? setPreferenceError : action === "application" || action === "detectApplications" || action === "removeApplication" ? setApplicationError : action === "saveCliWeb" ? setCliWebSaveError : action === "save" ? setSaveError : action === "saveRouter" ? setRouterSaveError : action === "saveStream" ? setStreamSaveError : setError;
				setActionError("");
				if (action === "preference") setPendingEnabled(settings?.enabled);
				if (action === "saveStream") setPendingStreamOptimize(streamSettings?.optimizeLargeOutput);
				if (action === "application") setPendingDefaultApp(settings?.defaultApp);
				if (action === "removeApplication") setRemovingId(applicationId);
				const autosave = action === "preference" || action === "application";
				try {
					const value = await callManagement(action === "check" ? void 0 : action === "detectApplications" ? { action: "detectApplications" } : action === "removeApplication" ? {
						action: "removeApplication",
						applicationId
					} : action === "saveRouter" ? {
						action: "saveRouter",
						routerSettings: { port: parsePortInput(routerPortText).port ?? 0 }
					} : action === "saveStream" ? {
						action: "saveStream",
						streamSettings
					} : action === "save" || action === "saveCliWeb" || autosave ? {
						action: "save",
						settings: settings ?? draft
					} : { action });
					if (!mounted.current) return;
					managementLoaded.current = true;
					const prevSavedTimeout = latestStateRef.current?.settings.timeoutSeconds;
					setState((previous) => mergeManagementActionState(action, previous, value));
					if (action === "detectApplications") setDetection(value.applicationDetection);
					else if (action === "removeApplication" && applicationId) setDetection((previous) => previous ? {
						...previous,
						results: previous.results.filter((result) => result.id !== applicationId)
					} : void 0);
					else if (action === "check") {
						const present = new Set((value.applications ?? []).map((app) => app.id));
						setDetection((previous) => previous ? {
							...previous,
							results: previous.results.filter((result) => present.has(result.id))
						} : void 0);
					}
					if (action === "saveRouter") setRouterPortText(value.routerSettings.port === 0 ? "" : String(value.routerSettings.port));
					if (SETTINGS_SYNC_ACTIONS.has(action)) setDraft((previous) => {
						if (!previous || action === "save") return value.settings;
						const timeoutSeconds = previous.timeoutSeconds === prevSavedTimeout ? value.settings.timeoutSeconds : previous.timeoutSeconds;
						return {
							...value.settings,
							timeoutSeconds
						};
					});
				} catch (cause) {
					if (!mounted.current) return;
					setActionError(managementErrorText(cause, t));
				} finally {
					running.current.delete(action);
					for (const lock of locks) runningLocks.current.delete(lock);
					if (mounted.current) {
						if (action === "preference") setPendingEnabled(void 0);
						if (action === "saveStream") setPendingStreamOptimize(void 0);
						if (action === "application") setPendingDefaultApp(void 0);
						if (action === "removeApplication") setRemovingId(void 0);
						setBusy(new Set(running.current));
					}
				}
			}
			const connections = state ? live ? latestConnectionState(state.live, live) : state.live : void 0;
			const headerTag = !connections ? void 0 : connections.ready && state?.checks.every((check) => check.ok) ? {
				tone: "success",
				label: t("common.ready")
			} : {
				tone: "warning",
				label: t("common.attention")
			};
			const header = frame !== "view" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
				className: "aaBridgeHeader",
				"data-window-drag": frame === "page" ? "" : void 0,
				children: [
					frame === "page" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("h1", { children: t("title") }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", { children: t("title") }),
					state && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
						className: "aaBridgeStatusTag",
						tone: "neutral",
						children: `v${state.bridgeVersion}`
					}),
					headerTag && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
						className: "aaBridgeStatusTag",
						tone: headerTag.tone,
						children: headerTag.label
					})
				]
			});
			if (!state || !draft || !connections) {
				if (frame === "section" && error instanceof ManagementError && error.kind === "unavailable") return null;
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgePage",
					"data-agent-bridge": "",
					"data-frame": frame,
					children: [header, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "aaBridgeSection",
						children: Boolean(error) ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "aaBridgeError",
							role: "alert",
							children: managementErrorText(error, t)
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeActions",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
								variant: "primary",
								size: "sm",
								disabled: busy.has("check"),
								onClick: () => {
									act("check");
								},
								children: t("common.retry")
							})
						})] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "aaBridgeSecondary",
							role: "status",
							children: t("common.loading")
						})
					})]
				});
			}
			const checkLabel = (label) => {
				const key = CHECK_LABEL_KEYS[label];
				return key ? t(key) : label;
			};
			const timeoutValid = Number.isInteger(draft.timeoutSeconds) && draft.timeoutSeconds >= 1 && draft.timeoutSeconds <= 600;
			const parsedRouterPort = parsePortInput(routerPortText);
			const routerDirty = state.checks.some((check) => check.label === "Router settings" && !check.ok) || (parsedRouterPort.port ?? 0) !== state.routerSettings.port;
			const savingPreference = busy.has("preference");
			const savingApplication = busy.has("application");
			const detectingApplications = busy.has("detectApplications");
			const removingApplication = busy.has("removeApplication");
			const saving = busy.has("save");
			const savingRouter = busy.has("saveRouter");
			const savingStream = busy.has("saveStream");
			const checkingDiagnostics = busy.has("check");
			const repairingLauncher = busy.has("repair");
			const selected = state.profiles.find((profile) => profile.name === draft.profile);
			const activeDefaultAppId = pendingDefaultApp ?? selectedApp?.id;
			const detectionById = new Map(detection?.results.map((result) => [result.id, result]) ?? []);
			const detectionSummary = detection ? formatDetectionSummary(detection, t) : void 0;
			const launchable = Boolean(selectedApp) || (draft.mode === "desktop" ? state.desktopAvailable : state.cliAvailable && selected?.valid === true);
			const dirty = state.checks.some((check) => check.label === "Startup settings" && !check.ok) || JSON.stringify(state.settings) !== JSON.stringify(draft);
			const failedChecks = state.checks.filter((check) => !check.ok);
			const settingsDamaged = failedChecks.some((check) => check.label === "Startup settings");
			const healthy = connections.ready && failedChecks.length === 0;
			const autoStartEnabled = pendingEnabled ?? state.settings.enabled;
			const streamOptimizeEnabled = pendingStreamOptimize ?? state.streamSettings?.optimizeLargeOutput ?? true;
			const passedChecks = state.checks.filter((check) => check.ok).length;
			const aapPort = extractUrlPort(state.aap?.routerUrl);
			const showDiagnostics = diagnosticsOpen ?? (!healthy || Boolean(error));
			const aapSummary = state.aap ? [
				`v${state.aap.protocolVersion}`,
				aapPort ? t("connections.aapPort", { port: aapPort }) : null,
				connections.aap ? `${tCount(t, connections.aap.activeWatchers, "count.watchers.one", "count.watchers.other")} · ${tCount(t, connections.aap.trackedSessions, "count.sessions.one", "count.sessions.other")}` : null
			].filter(Boolean).join(" · ") : "";
			const showPlatformWindowHint = Boolean(selectedApp && !selectedApp.background && state.platform !== "win32" && state.platform !== "darwin" && autoStartEnabled);
			const hasAutoStartAppFeedback = Boolean(detectionSummary || applicationError || autoStartEnabled && !launchable || showPlatformWindowHint);
			const tabItem = (value, label) => ({
				value,
				label,
				id: `${navId}-${value}`,
				panelId: `${navId}-${value}-panel`
			});
			const tabs = [
				tabItem("connections", t("tabs.connections")),
				tabItem("autostart", t("tabs.autostart")),
				tabItem("settings", t("tabs.settings")),
				tabItem("orches", t("tabs.orches")),
				tabItem("logs", t("tabs.logs"))
			];
			const tab = tabs.some((item) => item.value === selectedTab) ? selectedTab : "connections";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "aaBridgePage",
				"data-agent-bridge": "",
				"data-frame": frame,
				children: [header, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "aaBridgeSection",
					children: [
						connectorCtrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConnectorHeroCard, { ctrl: connectorCtrl }),
						connectorCtrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConnectorPairingsCard, { ctrl: connectorCtrl }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeTabsBar",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SegmentedTabs, {
								className: "aaBridgeTabs",
								label: t("tabs.navLabel"),
								value: tab,
								items: tabs,
								onChange: setSelectedTab
							}), tab === "logs" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LogSourceTabs, {
								view: logView,
								onChange: setLogView
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeTabPanel",
							role: "tabpanel",
							id: `${navId}-connections-panel`,
							"aria-labelledby": `${navId}-connections`,
							hidden: tab !== "connections",
							children: [
								liveStatus !== "live" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "aaBridgeNotice",
									role: "status",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: liveStatus === "connecting" ? t("connections.liveConnecting") : t("connections.liveReconnecting") })
								}),
								refreshError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "aaBridgeError",
									role: "alert",
									children: refreshError
								}),
								state.aap?.portFallbackReason && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "aaBridgeNotice",
									role: "status",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("connections.portFallback", {
										port: state.aap.requestedPort ?? "",
										reason: state.aap.portFallbackReason
									}) })
								}),
								connectorCtrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConnectorSettingsGroup, { ctrl: connectorCtrl }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(SettingsGroup, {
									title: t("connections.localService"),
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ControlRow, {
											label: t("connections.serviceStatus"),
											badge: `${tCount(t, connections.connections, "count.connections.one", "count.connections.other")} · ${tCount(t, connections.sessions, "count.sessions.one", "count.sessions.other")}`,
											description: t("connections.localServiceDesc"),
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
												className: "aaBridgeStatusInline",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: connections.ready ? "done" : "error" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: connections.ready ? t("common.ready") : t("common.notReady") })]
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIconButton, {
												label: t("connections.refresh"),
												spinning: refreshing,
												disabled: refreshing,
												onClick: () => {
													refreshConnections();
												}
											})]
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ControlRow, {
											label: t("connections.commandLabel"),
											description: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
												className: "aaBridgeCode aaBridgeCommandCode",
												children: state.launcher
											}),
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
												text: state.launcher,
												label: t("connections.copyCommand"),
												copiedLabel: t("common.copied")
											})
										}),
										state.aap && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ExpandableRow, {
											label: t("connections.aapEndpoints"),
											description: t("connections.aapEndpointsDesc"),
											summary: aapSummary,
											open: aapDetailsOpen,
											onToggle: () => setAapDetailsOpen((current) => !current),
											expandLabel: t("connections.aapExpand"),
											collapseLabel: t("connections.aapCollapse"),
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
													label: t("connections.instanceId"),
													value: state.aap.instanceId
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
													label: t("connections.meshcallServices"),
													value: state.aap.services.join(", ")
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
													label: t("connections.meshcallRouter"),
													value: state.aap.routerUrl
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
													label: t("connections.meshcallHttp"),
													value: state.aap.httpUrl
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
													className: "aaBridgeFactRow aaBridgeFactCommandRow",
													children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "aaBridgeFactCommandCopy",
														children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
															className: "aaBridgeFactLabel",
															children: t("connections.aapStdioCommand")
														}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
															className: "aaBridgeCode aaBridgeCommandCode",
															children: state.aap.stdioCommand
														})]
													}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
														className: "aaBridgeControlEnd",
														children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
															text: state.aap.stdioCommand,
															label: t("connections.copyAap"),
															copiedLabel: t("common.copied")
														})
													})]
												})
											]
										})
									]
								}),
								state.aap && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
									title: t("connections.networkPort"),
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "aaBridgeFormCardBody",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsForm, {
											state: {
												available: true,
												writable: true,
												dirty: routerDirty,
												invalid: savingRouter || !parsedRouterPort.valid,
												saving: savingRouter,
												failed: routerSaveError !== ""
											},
											labels: {
												unavailable: "",
												readOnly: "",
												saveFailed: routerSaveError,
												save: t("common.save"),
												saving: t("common.saving")
											},
											onSave: () => {
												act("saveRouter");
											},
											onDiscard: () => {},
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsValueField, {
												id: "agent-bridge-router-port",
												label: t("connections.listenPort"),
												numeric: true,
												hint: t("connections.listenPortHint"),
												text: routerPortText,
												invalid: !parsedRouterPort.valid,
												invalidLabel: t("connections.listenPortInvalid"),
												overridden: Boolean(state.routerPortOverridden),
												overriddenLabel: t("connections.overridden"),
												resetLabel: "",
												onReset: () => {},
												disabled: savingRouter,
												onEdit: setRouterPortText
											})
										})
									})
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeTabPanel",
							role: "tabpanel",
							id: `${navId}-autostart-panel`,
							"aria-labelledby": `${navId}-autostart`,
							hidden: tab !== "autostart",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
								title: t("tabs.autostart"),
								bare: true,
								footer: preferenceError ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: _acp_styles_PluginManagerPage_module_1_default.reason,
									role: "alert",
									children: preferenceError
								}) : void 0,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "aaBridgeExpandCard",
									"data-open": autoStartEnabled || settingsDamaged ? "" : void 0,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "aaBridgeSubsetHead",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {
											label: t("autostart.enableLabel"),
											description: t("autostart.enableDesc"),
											checked: autoStartEnabled,
											disabled: savingPreference || removingApplication,
											onChange: (enabled) => {
												act("preference", buildAutoStartPreferenceSettings(state.settings, enabled, applications, selectedApp?.id));
											}
										})
									}), (autoStartEnabled || settingsDamaged) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "aaBridgeExpandCardBody",
										children: [autoStartEnabled && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "aaBridgeAppGrid aaBridgeSubsetAppGrid",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
													className: "aaBridgeSubsetSubHead",
													children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
														className: _acp_styles_fields_module_0_default.labelGroup,
														children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
															className: _acp_styles_fields_module_0_default.label,
															children: t("autostart.configsLabel")
														}), applications.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
															tone: "neutral",
															className: "aaBridgeStatusTag",
															children: tCount(t, applications.length, "count.configs.one", "count.configs.other")
														})]
													}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
														variant: "outline",
														size: "sm",
														icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconRefreshOutlineRegular, { size: 13 }),
														disabled: detectingApplications || removingApplication,
														onClick: () => {
															act("detectApplications");
														},
														children: detectingApplications ? t("autostart.checking") : t("autostart.check")
													})]
												}), applications.map((app) => {
													const display = applicationDisplay(app, applications);
													const icon = applicationIcons[app.kind];
													const isDefault = activeDefaultAppId === app.id;
													const isCurrent = state.currentApp === app.id;
													const isExpanded = expandedAppId === app.id;
													const detailId = `${navId}-app-detail-${app.id}`;
													const check = detectionById.get(app.id);
													return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														className: "aaBridgeAppRow",
														children: [
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
																className: _acp_styles_PermissionPanel_module_2_default.application,
																style: { minWidth: 0 },
																title: applicationTooltip(app, t),
																children: [app.kind === "cli" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CliAppIcon, {}) : icon ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
																	src: icon,
																	width: 32,
																	height: 32,
																	alt: "",
																	draggable: false
																}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
																	className: _acp_styles_PermissionPanel_module_2_default.iconPlaceholder,
																	"aria-hidden": true
																}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
																	className: "aaBridgeAppCopy",
																	children: [
																		/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
																			className: "aaBridgeAppTitleRow",
																			children: [
																				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
																					className: _acp_styles_fields_module_0_default.label,
																					children: display.title
																				}),
																				isCurrent && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
																					tone: "info",
																					className: _acp_styles_PluginManagerPage_module_1_default.statusTag,
																					children: t("autostart.currentTag")
																				}),
																				check && (!check.ok ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
																					tone: "danger",
																					className: _acp_styles_PluginManagerPage_module_1_default.statusTag,
																					children: t("autostart.unavailableTag")
																				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Tag, {
																					tone: "success",
																					className: _acp_styles_PluginManagerPage_module_1_default.statusTag,
																					children: check.running ? t("autostart.runningTag") : t("autostart.availableTag")
																				}))
																			]
																		}),
																		display.disambiguator && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
																			className: _acp_styles_PluginManagerPage_module_1_default.subjectSpec,
																			children: display.disambiguator
																		}),
																		check && !check.ok && check.issues.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
																			className: _acp_styles_PluginManagerPage_module_1_default.reason,
																			children: check.issues.map((issue) => formatApplicationIssue(issue, t)).join(t("autostart.issueJoiner"))
																		})
																	]
																})]
															}),
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
																text: `--app ${app.id}`,
																label: t("autostart.copyArgs"),
																copiedLabel: t("common.copied")
															}),
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
																className: "aaBridgeAppControls",
																children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
																	className: "aaBridgeAppDefault",
																	label: isDefault ? t("autostart.appDefaultActiveLabel", { title: display.title }) : t("autostart.appDefaultSetLabel", { title: display.title }),
																	title: isDefault ? t("autostart.appDefaultActiveTitle") : t("autostart.appDefaultSetTitle"),
																	checked: isDefault,
																	disabled: savingApplication || removingApplication,
																	onChange: (next) => {
																		if (next && !isDefault) act("application", {
																			...state.settings,
																			defaultApp: app.id,
																			mode: "desktop",
																			profile: ""
																		});
																	}
																}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
																	type: "button",
																	className: "aaBridgeExpanderBtn",
																	"aria-expanded": isExpanded,
																	"aria-controls": detailId,
																	"aria-label": isExpanded ? t("autostart.collapseAppDetailsLabel", { title: display.title }) : t("autostart.expandAppDetailsLabel", { title: display.title }),
																	title: isExpanded ? t("autostart.collapseDetailsTitle") : t("autostart.expandDetailsTitle"),
																	onClick: () => setExpandedAppId((current) => current === app.id ? void 0 : app.id),
																	children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 12 })
																})]
															})
														]
													}), isExpanded && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
														id: detailId,
														className: "aaBridgeAppDetail",
														children: [
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
																label: t("autostart.detailAppId"),
																value: app.id
															}),
															app.version && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
																label: t("autostart.detailVersion"),
																value: app.version
															}),
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
																label: t("autostart.detailRuntime"),
																value: app.launcher.runtime
															}),
															app.cliEntry && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
																label: t("autostart.detailCliEntry"),
																value: app.cliEntry
															}),
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
																label: t("autostart.detailDshHome"),
																value: app.dshHome
															}),
															/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FactRow, {
																label: t("autostart.detailProfileDir"),
																value: app.profileDirectory
															}),
															app.kind === "cli" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CliAppWebForm, {
																appId: app.id,
																profile: app.profile,
																saved: state.settings.cliWeb?.[app.id],
																saving: busy.has("saveCliWeb"),
																saveError: cliWebSaveError,
																t,
																onSave: (hostText, portText, commandText) => {
																	act("saveCliWeb", applyCliWebDraft(state.settings, app.id, hostText, portText, commandText));
																}
															}, app.id),
															/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
																className: "aaBridgeAppDetailActions",
																children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
																	className: _acp_styles_fields_module_0_default.hint,
																	children: isCurrent ? t("autostart.removeCurrentHint") : t("autostart.removeConfigHint")
																}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
																	variant: "outline",
																	size: "sm",
																	className: _acp_styles_PluginManagerPage_module_1_default.danger,
																	icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconTrashOutlineRegular, { size: 13 }),
																	disabled: removingApplication || detectingApplications || isCurrent,
																	onClick: () => {
																		act("removeApplication", void 0, app.id);
																	},
																	children: removingId === app.id ? t("autostart.removing") : t("autostart.remove")
																})]
															})
														]
													})] }, app.id);
												})]
											}),
											applications.length === 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
												className: "aaBridgeExpandCardRow",
												children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
													className: "aaBridgeExpandCardRowCopy",
													children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
														className: _acp_styles_fields_module_0_default.label,
														children: t("autostart.defaultApp")
													}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
														className: _acp_styles_fields_module_0_default.hint,
														children: t("autostart.defaultAppEmpty")
													})]
												})
											}),
											hasAutoStartAppFeedback && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "aaBridgeExpandCardFooter",
												children: [
													detectionSummary && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: detectionSummary.ok ? _acp_styles_PluginManagerPage_module_1_default.status : _acp_styles_PluginManagerPage_module_1_default.reason,
														role: "status",
														children: detectionSummary.text
													}),
													applicationError && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: _acp_styles_PluginManagerPage_module_1_default.reason,
														role: "alert",
														children: applicationError
													}),
													!launchable && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: _acp_styles_PluginManagerPage_module_1_default.reason,
														role: "status",
														children: t("autostart.noConfigAvailable")
													}),
													showPlatformWindowHint && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: _acp_styles_fields_module_0_default.hint,
														children: t("autostart.windowPlatformHint")
													})
												]
											})
										] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
											className: "aaBridgeSubsetFormRow",
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsForm, {
												state: {
													available: true,
													writable: true,
													dirty,
													invalid: saving || !timeoutValid,
													saving,
													failed: saveError !== ""
												},
												labels: {
													unavailable: "",
													readOnly: "",
													saveFailed: saveError,
													save: t("common.save"),
													saving: t("common.saving")
												},
												onSave: () => {
													act("save");
												},
												onDiscard: () => {},
												children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsValueField, {
													id: "agent-bridge-start-timeout",
													label: t("autostart.timeoutLabel"),
													numeric: true,
													hint: t("autostart.timeoutHint"),
													text: Number.isNaN(draft.timeoutSeconds) ? "" : String(draft.timeoutSeconds),
													invalid: !timeoutValid,
													invalidLabel: t("autostart.timeoutInvalid"),
													overridden: false,
													overriddenLabel: "",
													resetLabel: "",
													onReset: () => {},
													disabled: saving,
													onEdit: (text) => {
														setDraft({
															...draft,
															timeoutSeconds: text.trim() === "" ? NaN : Number(text)
														});
													}
												})
											})
										})]
									})]
								})
							})
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "aaBridgeTabPanel",
							role: "tabpanel",
							id: `${navId}-settings-panel`,
							"aria-labelledby": `${navId}-settings`,
							hidden: tab !== "settings",
							children: [
								Boolean(error) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "aaBridgeError",
									role: "alert",
									children: managementErrorText(error, t)
								}),
								placement !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlacementSection, { placement }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
									title: t("performance.title"),
									footer: streamSaveError ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: _acp_styles_PluginManagerPage_module_1_default.reason,
										role: "alert",
										children: streamSaveError
									}) : void 0,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {
										label: t("performance.streamOptimizeLabel"),
										description: t("performance.streamOptimizeDesc"),
										checked: streamOptimizeEnabled,
										disabled: savingStream,
										onChange: (next) => {
											act("saveStream", void 0, void 0, { optimizeLargeOutput: next });
										}
									})
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
									title: t("diagnostics.title"),
									badge: t("diagnostics.passedSummary", {
										passed: passedChecks,
										total: state.checks.length
									}),
									bare: true,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ExpandableCard, {
										label: t("diagnostics.runtimeTitle"),
										description: healthy ? t("diagnostics.allPassed") : failedChecks[0] ? t("diagnostics.failedPrefix", {
											label: checkLabel(failedChecks[0].label),
											detail: failedChecks[0].detail
										}) : t("diagnostics.notReady"),
										actions: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
												className: "aaBridgeStatusInline",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: healthy ? "done" : "error" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: healthy ? t("common.ok") : t("diagnostics.needsAttention") })]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIconButton, {
												label: t("common.checkAgain"),
												spinning: checkingDiagnostics,
												disabled: checkingDiagnostics || repairingLauncher,
												onClick: () => {
													act("check");
												}
											}),
											failedChecks.some((check) => check.label === "Launcher") && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "primary",
												size: "sm",
												disabled: repairingLauncher || checkingDiagnostics || !connections.ready,
												onClick: () => {
													act("repair");
												},
												children: repairingLauncher ? t("diagnostics.repairing") : t("diagnostics.repairLauncher")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyActionButton, {
												text: JSON.stringify({
													...state,
													live: connections,
													ready: connections.ready,
													connections: connections.connections,
													sessions: connections.sessions
												}, null, 2),
												label: t("diagnostics.copy"),
												copiedLabel: t("common.copied")
											}),
											!healthy && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "outline",
												size: "sm",
												onClick: () => setSelectedTab("logs"),
												children: t("diagnostics.viewLogs")
											})
										] }),
										open: showDiagnostics,
										onToggle: () => setDiagnosticsOpen(!showDiagnostics),
										expandLabel: t("diagnostics.expandDetails"),
										collapseLabel: t("diagnostics.collapseDetails"),
										children: [
											settingsDamaged && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
												className: "aaBridgeExpandCardRow",
												children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: _acp_styles_PluginManagerPage_module_1_default.reason,
													children: t("diagnostics.repairSettingsHint")
												})
											}),
											state.checks.map((check) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "aaBridgeExpandCardRow",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
													className: "aaBridgeExpandCardRowCopy",
													children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
														className: _acp_styles_fields_module_0_default.label,
														children: checkLabel(check.label)
													}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
														className: _acp_styles_PluginManagerPage_module_1_default.subjectSpec,
														children: check.detail
													})]
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
													className: _acp_styles_PluginManagerPage_module_1_default.rowState,
													children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: check.ok ? "done" : "error" }), check.ok ? t("common.ok") : t("diagnostics.checkFailed")]
												})]
											}, check.label)),
											state.lastStart && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: "aaBridgeExpandCardRow",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
													className: "aaBridgeExpandCardRowCopy",
													children: [
														/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
															className: _acp_styles_fields_module_0_default.label,
															children: t("diagnostics.lastStart")
														}),
														/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
															className: _acp_styles_fields_module_0_default.hint,
															children: new Date(state.lastStart.at).toLocaleString(language)
														}),
														/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
															className: _acp_styles_PluginManagerPage_module_1_default.subjectMeta,
															children: state.lastStart.message
														})
													]
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
													className: _acp_styles_PluginManagerPage_module_1_default.rowState,
													children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.StateDot, { state: state.lastStart.ok ? "done" : "error" }), state.lastStart.ok ? t("diagnostics.lastStartSucceeded") : t("common.failed")]
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
												className: "aaBridgeExpandCardFooter",
												children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: _acp_styles_fields_module_0_default.hint,
													children: t("diagnostics.privacyHint")
												})
											})
										]
									})
								}),
								connectorCtrl && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConnectorResourcesGroup, {})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeTabPanel",
							role: "tabpanel",
							id: `${navId}-orches-panel`,
							"aria-labelledby": `${navId}-orches`,
							hidden: tab !== "orches",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OrchesTab, {
								orches: state.orches,
								connector: state.connector,
								connectorCtrl,
								launcher: state.launcher,
								disabled: busy.size > 0,
								onState: (next) => {
									setState(next);
								}
							})
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "aaBridgeTabPanel",
							role: "tabpanel",
							id: `${navId}-logs-panel`,
							"aria-labelledby": `${navId}-logs`,
							hidden: tab !== "logs",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LogsSection, {
								active: tab === "logs",
								view: logView,
								onViewChange: setLogView
							})
						})
					]
				})]
			});
		}
		function PlacementSection({ placement }) {
			const { t } = usePanelI18n();
			const value = (0, react.useSyncExternalStore)(placement.subscribe, placement.getSnapshot, placement.getSnapshot);
			const [pending, setPending] = (0, react.useState)({});
			const [saveError, setSaveError] = (0, react.useState)("");
			const mounted = (0, react.useRef)(true);
			(0, react.useEffect)(() => {
				mounted.current = true;
				return () => {
					mounted.current = false;
				};
			}, []);
			const update = async (key, next) => {
				setPending((current) => ({
					...current,
					[key]: next
				}));
				setSaveError("");
				try {
					await placement.set({ [key]: next });
				} catch (cause) {
					if (mounted.current) setSaveError(cause instanceof Error ? cause.message : String(cause));
				} finally {
					if (mounted.current) setPending((current) => {
						const copy = { ...current };
						delete copy[key];
						return copy;
					});
				}
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsGroup, {
				title: t("tabs.display"),
				footer: saveError ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: _acp_styles_PluginManagerPage_module_1_default.reason,
					role: "alert",
					children: saveError
				}) : void 0,
				children: !value ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "aaBridgeCardEmpty",
					role: "status",
					children: t("common.loading")
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, {
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToggleRow, {
						label: t("display.sidebarLabel"),
						description: t("display.sidebarDesc"),
						checked: pending.sidebar ?? value.sidebar,
						disabled: pending.sidebar !== void 0,
						onChange: (next) => {
							update("sidebar", next);
						}
					})]
				})
			});
		}
		function CliAppWebForm({ appId, profile, saved, saving, saveError, t, onSave }) {
			const [commandText, setCommandText] = (0, react.useState)(saved?.command ?? "");
			const [portText, setPortText] = (0, react.useState)(saved?.port !== void 0 ? String(saved.port) : "");
			const [hostText, setHostText] = (0, react.useState)(saved?.host ?? "");
			const savedKey = JSON.stringify(saved ?? null);
			(0, react.useEffect)(() => {
				setCommandText(saved?.command ?? "");
				setPortText(saved?.port !== void 0 ? String(saved.port) : "");
				setHostText(saved?.host ?? "");
			}, [savedKey]);
			const parsedCommand = validateCliWebCommand(commandText);
			const parsedPort = parsePortInput(portText);
			const parsedHost = validateCliWebHost(hostText);
			const hasCustomCommand = parsedCommand.valid && parsedCommand.command !== "";
			const dirty = !parsedCommand.valid || parsedCommand.command !== (saved?.command ?? "") || !parsedPort.valid || parsedPort.port !== saved?.port || !parsedHost.valid || parsedHost.host !== (saved?.host ?? "");
			const invalid = saving || !parsedCommand.valid || !parsedPort.valid || !parsedHost.valid;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "aaBridgeAppDetailForm",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.SettingsForm, {
					state: {
						available: true,
						writable: true,
						dirty,
						invalid,
						saving,
						failed: saveError !== ""
					},
					labels: {
						unavailable: "",
						readOnly: "",
						saveFailed: saveError,
						save: t("common.save"),
						saving: t("common.saving")
					},
					onSave: () => {
						onSave(hostText, portText, commandText);
					},
					onDiscard: () => {},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsValueField, {
							id: `agent-bridge-cli-web-command-${appId}`,
							label: t("autostart.cliWebCommandLabel"),
							placeholder: `dsh --profile ${profile} --no-open`,
							hint: t("autostart.cliWebCommandHint"),
							text: commandText,
							invalid: !parsedCommand.valid,
							invalidLabel: !parsedCommand.valid && parsedCommand.reason === "too-long" ? t("autostart.cliWebCommandTooLong") : t("autostart.cliWebCommandMultiline"),
							overridden: false,
							overriddenLabel: "",
							resetLabel: "",
							onReset: () => {},
							disabled: saving,
							onEdit: setCommandText
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsValueField, {
							id: `agent-bridge-cli-web-port-${appId}`,
							label: t("autostart.cliWebPortLabel"),
							numeric: true,
							placeholder: "3080",
							hint: t("autostart.cliWebPortHint"),
							text: portText,
							invalid: !parsedPort.valid,
							invalidLabel: t("autostart.cliWebPortInvalid"),
							overridden: hasCustomCommand,
							overriddenLabel: t("autostart.cliWebOverriddenByCommand"),
							resetLabel: "",
							onReset: () => {},
							disabled: saving,
							onEdit: setPortText
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.SettingsValueField, {
							id: `agent-bridge-cli-web-host-${appId}`,
							label: t("autostart.cliWebHostLabel"),
							placeholder: "127.0.0.1",
							hint: t("autostart.cliWebHostHint"),
							text: hostText,
							invalid: !parsedHost.valid,
							invalidLabel: !parsedHost.valid && parsedHost.reason === "wildcard" ? t("autostart.cliWebHostWildcard") : t("autostart.cliWebHostInvalid"),
							overridden: hasCustomCommand,
							overriddenLabel: t("autostart.cliWebOverriddenByCommand"),
							resetLabel: "",
							onReset: () => {},
							disabled: saving,
							onEdit: setHostText
						})
					]
				})
			});
		}
		// src/panel/entries.tsx
		/** Monochrome `currentColor` bridge silhouette matching DSH's left-sidebar icon rail sizing. */
		function AgentBridgeGlyph({ size }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2",
						y: "3.5",
						width: "4.8",
						height: "9",
						rx: "1.8",
						stroke: "currentColor",
						strokeWidth: "1.45"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "9.2",
						y: "3.5",
						width: "4.8",
						height: "9",
						rx: "1.8",
						stroke: "currentColor",
						strokeWidth: "1.45"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M6.8 6.3H9.2M6.8 9.7H9.2",
						stroke: "currentColor",
						strokeWidth: "1.45",
						strokeLinecap: "round"
					})
				]
			});
		}
		function AgentBridgePage({ t, placement }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "aaBridgeStandalone",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "aaBridgeStandaloneScroll",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Panel, {
						t,
						language: t("language"),
						frame: "page",
						placement
					})
				})
			});
		}
		function AgentBridgeView({ t, placement }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "aaBridgeStandalone",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "aaBridgeStandaloneScroll",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Panel, {
						t,
						language: t("language"),
						frame: "view",
						placement
					})
				})
			});
		}
		function AgentBridgeSection({ t, placement }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Panel, {
				t,
				language: t("language"),
				frame: "section",
				placement
			});
		}
		function registerBridgeEntries(ctx, { label, placement }) {
			registerBridgeEntrySlots(ctx, {
				label,
				placement,
				components: {
					Glyph: AgentBridgeGlyph,
					Page: AgentBridgePage,
					View: AgentBridgeView,
					Section: AgentBridgeSection
				}
			});
		}
		// src/panel/placement.ts
		/** Browser store for toggling where Agent Bridge appears outside the Plugins page (left sidebar only). */
		function isPlacementSettings(value) {
			if (!value || typeof value !== "object" || Array.isArray(value)) return false;
			const record = value;
			return typeof record.sidebar === "boolean" && record.conversation === false && record.version === 3;
		}
		function createBridgePlacement() {
			let snapshot;
			let loading;
			const listeners = /* @__PURE__ */ new Set();
			const notify = () => {
				for (const listener of [...listeners]) listener();
			};
			const clear = () => {
				if (snapshot === void 0) return;
				snapshot = void 0;
				notify();
			};
			const publish = (next) => {
				if (snapshot?.sidebar === next.sidebar && snapshot?.conversation === next.conversation) return;
				snapshot = next;
				notify();
			};
			const load = () => {
				loading ??= (async () => {
					const response = await fetch(PLACEMENT_PATH, { cache: "no-store" });
					if (!response.ok) {
						if (response.status === 404) clear();
						throw new Error("placement-unavailable");
					}
					const body = await response.json();
					if (!isPlacementSettings(body)) throw new Error("placement-unavailable");
					publish(body);
				})().finally(() => {
					loading = void 0;
				});
				return loading;
			};
			const set = async (change) => {
				const response = await fetch(PLACEMENT_PATH, {
					method: "POST",
					cache: "no-store",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(change)
				});
				const body = await response.json().catch(() => void 0);
				if (!response.ok) {
					const message = body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : `HTTP ${response.status}`;
					throw new Error(message);
				}
				if (!isPlacementSettings(body)) throw new Error("placement-unavailable");
				publish(body);
			};
			return {
				getSnapshot: () => snapshot,
				subscribe: (listener) => {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				load,
				clear,
				set
			};
		}
		// src/panel/styles.ts
		/**
		* Thin layout & official AccountSection-style card stylesheet layered on top of DSH's compiled CSS modules
		* (`official-styles.ts`). All interactive controls reuse `@deepseek-ai/dsh-client-ui-primitives`.
		*/
		const STYLE_ID = "agent-bridge-styles";
		const CSS = `
.aaBridgeStandalone {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  isolation: isolate;
}

.aaBridgeStandaloneScroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
  --dsh-scrollbar-width: 9px;
  --dsh-scrollbar-thumb-border: 2px;
}

.aaBridgePage {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: min(100%, 880px);
  padding: 2px 0 36px;
  color: var(--dsw-alias-label-primary);
}

.aaBridgePage[data-frame="page"],
.aaBridgePage[data-frame="view"] {
  box-sizing: content-box;
  width: auto;
  max-width: 960px;
  margin: 0 auto;
  padding: 0 clamp(24px, 4vw, 48px) 48px;
}

.aaBridgePage[data-frame="view"] {
  padding-top: 20px;
}

.aaBridgePage[data-frame="page"] > .aaBridgeHeader {
  padding-top: 28px;
}

[data-platform='darwin'] .aaBridgePage[data-frame="page"] > .aaBridgeHeader {
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
}

.aaBridgeHeader {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.aaBridgePage[data-frame="page"] h1 {
  min-width: 0;
  max-width: 100%;
  margin: 0;
  font-size: 20px;
  font-weight: 500;
  line-height: 28px;
}

.aaBridgeHeader h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 1.35;
}

.aaBridgeStatusTag {
  height: 18px;
  padding: 0 7px;
  font-size: 10px;
  line-height: 1;
}

.aaBridgeSection {
  display: flex;
  flex-direction: column;
  gap: 16px;
  font-size: 13px;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}

.aaBridgeSection p {
  margin: 0;
}

.aaBridgeCard,
.aaBridgeHeroCard {
  border: .5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  padding: 12px 16px;
}

.aaBridgeCard {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.aaBridgeHeroCard {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.aaBridgeRow {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 40px;
  padding: 6px 0;
}

.aaBridgeDivider {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeIdentity {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 44px;
}

.aaBridgeAvatar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  corner-shape: round;
  overflow: hidden;
  color: var(--dsw-alias-label-tertiary);
  background: var(--dsw-alias-bg-skeleton);
}

.aaBridgeAvatarImg {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  corner-shape: round;
  object-fit: cover;
}

.aaBridgeIdentityCopy,
.aaBridgeRowCopy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.aaBridgeName {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.aaBridgeSecondary {
  color: var(--dsw-alias-label-tertiary);
  overflow-wrap: anywhere;
}

.aaBridgeSelectTrigger {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 28px;
  padding: 0 10px 0 12px;
  border: none;
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-module-platform);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  cursor: pointer;
  white-space: nowrap;
}

.aaBridgeSelectTrigger:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

@media (hover: hover) {
  .aaBridgeSelectTrigger:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.aaBridgeSelectTrigger:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

.aaBridgeSelectChevron {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
}

.aaBridgeInlineLink {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  text-decoration-color: color-mix(in srgb, currentColor 45%, transparent);
}

.aaBridgeInlineLink:hover {
  color: var(--dsw-alias-label-primary);
  text-decoration-color: currentColor;
}

.aaBridgeActions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.aaBridgeSignedOut {
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding: 24px 16px;
  text-align: center;
}

.aaBridgeSignedOutTitle {
  font-size: 14px;
  font-weight: 500;
}

.aaBridgeSignedOutDescription {
  max-width: 520px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.aaBridgeLoginInlineBody {
  width: min(100%, 380px);
  margin-top: 10px;
  text-align: left;
}

.aaBridgeError {
  margin: 0;
  padding: 10px 12px;
  border: .5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent);
  border-radius: var(--dsw-radius-md, 12px);
  font-size: 12px;
  line-height: 1.55;
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  overflow-wrap: anywhere;
}

.aaBridgeNotice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--dsw-radius-lg, 16px);
  border: .5px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 20px;
}

.aaBridgeNotice > span {
  min-width: 0;
  flex: 1;
}

.aaBridgeTabsBar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  margin-top: 8px;
}

.aaBridgeTabs {
  width: fit-content;
  min-width: 240px;
}

.aaBridgeTabPanel {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.aaBridgeTabPanel[hidden] {
  display: none;
}

.aaBridgeGroup {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.aaBridgeGroupHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.aaBridgeGroupHeadLeft {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.aaBridgeGroupTitle {
  margin: 0;
  font-size: 13px;
  line-height: 22px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.aaBridgeGroupHeadActions {
  display: inline-flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.aaBridgeGroupCard {
  min-width: 0;
  padding: 0 16px;
  border: .5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
}

.aaBridgeGroupCardFlush {
  padding: 0;
  overflow: hidden;
}

.aaBridgeGroupCard > * + * {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeGroupCard > :first-child {
  border-top: none;
}

.aaBridgeGroupCardFlush > * + * {
  border-top: none;
}

.aaBridgeControlRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  padding: 16px 0;
  min-width: 0;
}

.aaBridgeRowTitle {
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}

.aaBridgeControlCopy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.aaBridgeControlTitleRow {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.aaBridgeControlTitleRow > * {
  flex: 0 1 auto;
}

.aaBridgeControlEnd {
  flex: none;
  display: inline-flex;
  align-items: center;
}

.aaBridgeCommandCode {
  color: var(--dsw-alias-label-primary);
}

.aaBridgeFormCardBody {
  padding: 2px 0 14px;
}

.aaBridgeCardEmpty {
  padding: 14px 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 13px;
  line-height: 20px;
}

.aaBridgeGroupFeedback {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.aaBridgeIconBtn {
  width: 28px;
  min-width: 28px;
  padding: 0;
}

@keyframes aaBridgeSpin {
  to { transform: rotate(360deg); }
}

.aaBridgeIconBtn[data-spinning] svg {
  animation: aaBridgeSpin .9s linear infinite;
}

.aaBridgeStatusInline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  white-space: nowrap;
}

.aaBridgeUpdateDesc {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
}

.aaBridgeUpdateDetail {
  overflow-wrap: anywhere;
}

.aaBridgeUpdateDetail_warning {
  color: var(--dsw-alias-state-warning-primary, #d97706);
}

.aaBridgeUpdateDetail_error {
  color: var(--dsw-alias-state-error-primary);
}

.aaBridgeExpandRow {
  min-width: 0;
}

.aaBridgeExpandHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 0;
}

.aaBridgeExpandTrigger {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  background: none;
  border: 0;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.aaBridgeExpandTrigger:focus-visible,
.aaBridgeExpanderBtn:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
  border-radius: var(--dsw-radius-xs, 4px);
}

.aaBridgeExpandTitleRow {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.aaBridgeExpandTitleRow > * {
  flex: 0 1 auto;
}

.aaBridgeExpandRight {
  display: inline-flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.aaBridgeExpandSummary {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
}

.aaBridgeExpanderBtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-xs, 4px);
  background: transparent;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
}

@media (hover: hover) {
  .aaBridgeExpanderBtn:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary);
  }
}

.aaBridgeExpanderBtn svg {
  transition: transform var(--ds-transition-duration-fast, .14s) var(--ds-ease-in-out, ease);
}

.aaBridgeExpanderBtn[aria-expanded='true'] svg {
  transform: rotate(180deg);
}

.aaBridgeExpandBody {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeExpandBody > * + * {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeFactRow {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 0;
}

.aaBridgeFactRow + .aaBridgeFactRow {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeFactRow[data-stacked] {
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
}

.aaBridgeFactLabel {
  flex: none;
  font-size: 13px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeFactValue {
  min-width: 0;
  text-align: right;
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.aaBridgeFactCommandRow {
  align-items: center;
}

.aaBridgeFactCommandCopy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

@media (max-width: 560px) {
  .aaBridgeControlRow {
    flex-wrap: wrap;
  }

  .aaBridgeControlCopy {
    flex: 1 1 220px;
  }

  .aaBridgeFactRow {
    flex-direction: column;
    align-items: stretch;
    gap: 4px;
  }

  .aaBridgeFactValue {
    text-align: left;
  }
}

.aaBridgeExpandCard {
  min-width: 0;
  border: .5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  overflow: hidden;
}

.aaBridgeExpandCardHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  transition: background-color var(--ds-transition-duration-fast, .14s) ease;
}

@media (hover: hover) {
  .aaBridgeExpandCardHeader:hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.aaBridgeExpandCardBody {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeExpandCardRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 16px 12px 24px;
}

.aaBridgeExpandCardRow + .aaBridgeExpandCardRow {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeExpandCardRowCopy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.aaBridgeExpandCardFooter {
  padding: 10px 16px 12px 24px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeSubsetHead {
  padding: 16px;
}

.aaBridgeSubsetHead > .aaBridgeControlRow {
  padding: 0;
}

.aaBridgeSubsetSubHead {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px 12px 24px;
}

.aaBridgeSubsetAppGrid .aaBridgeAppRow {
  padding: 12px 16px 12px 24px;
}

.aaBridgeSubsetFormRow {
  padding: 4px 16px 14px 24px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeSubsetFormRow:first-child {
  border-top: none;
}

.aaBridgeDimmed {
  opacity: .55;
  filter: grayscale(1);
}

.aaBridgeCode {
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.aaBridgeAppGrid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(100px, max-content) max-content;
  column-gap: 8px;
  align-items: center;
}

.aaBridgeAppRow {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  padding: 12px 0;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeAppRow > button:not([role="switch"]) {
  width: 100%;
}

.aaBridgeAppDefault {
  justify-self: end;
}

.aaBridgeAppControls {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  justify-self: end;
}

.aaBridgeAppDetail {
  grid-column: 1 / -1;
  padding: 4px 16px 14px 36px;
  border-top: .5px solid var(--dsw-alias-border-l2);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 2.5%, transparent);
}

.aaBridgeAppDetail .aaBridgeFactRow {
  padding: 8px 0;
}

.aaBridgeAppDetailForm {
  margin-top: 4px;
  padding-top: 8px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeAppDetailActions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  padding-top: 10px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeAppDefault[aria-checked="true"] {
  cursor: default;
}

.aaBridgeAppCopy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.aaBridgeAppTitleRow {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.aaBridgeDangerFill {
  --dsw-alias-button-primary-fill: var(--dsw-alias-state-error-primary);
  --dsw-alias-button-primary-hover: color-mix(in srgb, var(--dsw-alias-state-error-primary) 88%, #000);
  background: var(--dsw-alias-state-error-primary);
  color: #fff;
}

.aaBridgeDangerFill:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 88%, #000);
}

.aaBridgeLogsWrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.aaBridgeLogTabs {
  width: fit-content;
  max-width: 100%;
  margin-left: auto;
}

.aaBridgePage [role="tablist"] [role="tab"],
.aaBridgePage [role="tablist"] [role="tab"][aria-selected='true'],
.aaBridgeLogLevels button {
  font-weight: 500;
  white-space: nowrap;
}

.aaBridgeLogPanel {
  min-width: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
}

.aaBridgeLogToolbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.aaBridgeLogHeading h3 {
  margin: 0 0 2px;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.aaBridgeLogHeading p,
.aaBridgeLogPanel .aaBridgeLogStatus {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeLogFilters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin: 10px 0;
}

.aaBridgeLogFiltersEnd {
  justify-content: flex-end;
}

.aaBridgeLogLevels {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-2);
}

.aaBridgeLogBox {
  border: .5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  overflow: hidden;
}

.aaBridgeLogViewport {
  height: clamp(260px, 48dvh, 520px);
  overflow: auto;
  overscroll-behavior: contain;
}

.aaBridgeLogEntries {
  padding: 0 12px;
  margin: 0;
  list-style: none;
  user-select: text;
}

.aaBridgeLogViewport:focus-visible,
.aaBridgeLogTerminal:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
}

.aaBridgeLogEntry {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeLogEntry:first-child {
  border-top: none;
}

.aaBridgeLogSummary {
  display: grid;
  grid-template-columns: 12px 68px 74px 44px minmax(0, 1fr) 48px;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  cursor: pointer;
  list-style: none;
  white-space: nowrap;
}

.aaBridgeLogSummary::-webkit-details-marker {
  display: none;
}

.aaBridgeLogSummary::before {
  content: '›';
  color: var(--dsw-alias-label-secondary);
  text-align: center;
  transition: transform .15s ease;
}

.aaBridgeLogEntry details[open] > .aaBridgeLogSummary::before {
  transform: rotate(90deg);
}

.aaBridgeLogSummary:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: -2px;
  border-radius: 4px;
}

.aaBridgeLogSummary time {
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
}

.aaBridgeLogSourceBadge {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 4px;
  border: .5px solid var(--dsw-alias-border-l2);
  font-size: 11px;
  line-height: 16px;
  text-align: center;
  color: var(--dsw-alias-label-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
}

.aaBridgeLogLevelBadge {
  font: 11px var(--dsw-font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
  color: var(--dsw-alias-label-secondary);
  text-align: center;
}

.aaBridgeLogLevelBadge[data-level='warn'] {
  color: var(--dsw-alias-state-warning-primary, #d97706);
  font-weight: 500;
}

.aaBridgeLogLevelBadge[data-level='error'] {
  color: var(--dsw-alias-state-error-primary);
  font-weight: 600;
}

.aaBridgeLogSummary code {
  overflow: hidden;
  text-overflow: ellipsis;
  font: 12px var(--dsw-font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
}

.aaBridgeLogOutcome {
  text-align: right;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeLogEntry[data-outcome='failure'] .aaBridgeLogOutcome {
  color: var(--dsw-alias-state-error-primary);
}

.aaBridgeLogEntry[data-outcome='success'] .aaBridgeLogOutcome {
  color: var(--dsw-alias-label-primary);
}

.aaBridgeLogDetail {
  padding: 0 10px 12px 20px;
}

.aaBridgeLogDetailHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.aaBridgeLogDetail p {
  margin: 0;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}

.aaBridgeLogDetailBox {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  border: .5px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
}

.aaBridgeLogEntry pre {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-secondary);
  font: 11px/1.6 var(--dsw-font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
}

.aaBridgeLogDetailBox > pre + pre {
  margin-top: 8px;
  padding-top: 8px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeLogException {
  color: var(--dsw-alias-state-error-primary) !important;
}

.aaBridgeLogPanel .aaBridgeLogEmpty {
  padding: 20px 16px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.aaBridgeLogUnavailable {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 20px 16px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.aaBridgeLogLoadOlder {
  display: flex;
  justify-content: center;
  padding: 8px 12px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeStartupSection {
  margin-bottom: 14px;
}

.aaBridgeStartupSection h4 {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}

.aaBridgeStartupFailures {
  padding: 0 12px;
  margin: 0;
  list-style: none;
  user-select: text;
}

.aaBridgeLogTerminal {
  height: clamp(260px, 48dvh, 520px);
  margin-top: 8px;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 12px 14px;
  border: .5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  user-select: text;
}

.aaBridgeLogTerminalLine {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 12px/1.65 var(--dsw-font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
}

.aaBridgeLogTerminalLine time {
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}

.aaBridgeSpin {
  flex: none;
  animation: aaBridgeSpin .9s linear infinite;
}

.aaBridgeLoginStack {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

button.aaBridgeLoginPillBtn {
  width: 100%;
  height: 40px;
  padding: 0 16px;
  border-radius: 9999px;
  font-size: 14px;
  font-weight: 500;
  gap: 8px;
}

button.aaBridgeLoginOutlineBtn {
  --dsh-button-outline-color: var(--dsw-alias-border-l2);
}

button.aaBridgeLoginTextBtn {
  width: 100%;
  height: 34px;
  border-radius: 9999px;
  font-size: 13px;
  color: var(--dsw-alias-label-secondary);
}

@media (hover: hover) {
  button.aaBridgeLoginTextBtn:hover:not(:disabled) {
    color: var(--dsw-alias-label-primary);
  }
}

.aaBridgeLoginDivider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 2px 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
}

.aaBridgeLoginDivider span:first-child,
.aaBridgeLoginDivider span:last-child {
  flex: 1;
  height: 0.5px;
  background: var(--dsw-alias-border-l2);
}

.aaBridgeLoginFieldLabel {
  display: block;
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
}

span.aaBridgeLoginServerInput {
  width: 100%;
  box-sizing: border-box;
  height: 40px;
  padding: 0 14px;
  border-radius: 9999px;
  gap: 8px;
}

span.aaBridgeLoginServerInput input {
  font-size: 13px;
}

.aaBridgeLoginServerBar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeLoginServerInfo {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.aaBridgeLoginServerInfo svg {
  flex: none;
}

.aaBridgeLoginServerUrl {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
}

button.aaBridgeLoginBackBtn {
  flex: none;
  white-space: nowrap;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeLoginCodeBox {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--dsw-radius-lg, 14px);
  border: 0.5px solid var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-layer-1);
}

.aaBridgeLoginCodeValue {
  font-family: var(--dsw-font-mono, ui-monospace, monospace);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.1em;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
}

.aaBridgeLoginWaitingActions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.aaBridgeLoginLegal {
  margin: 4px 0 0;
  text-align: center;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.aaBridgeLoginLegal a {
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
  text-decoration: none;
}

.aaBridgeLoginLegal a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.aaBridgeOrchesToolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.aaBridgeOrchesSummary {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}

.aaBridgeAccordionList {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.aaBridgeAccordionGroup {
  border: .5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  overflow: hidden;
}

.aaBridgeAccordionHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
}

.aaBridgeAccordionHeader:hover {
  background: color-mix(in srgb, var(--dsw-alias-bg-hover, #ffffff) 4%, transparent);
}

.aaBridgeAccordionTrigger {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  text-align: left;
  background: none;
  border: 0;
  padding: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.aaBridgeAccordionTrigger:focus-visible,
.aaBridgeAccordionChevronBtn:focus-visible {
  outline: 2px solid var(--dsw-alias-border-focus, var(--dsw-alias-brand-primary));
  outline-offset: 2px;
  border-radius: var(--dsw-radius-s, 6px);
}

.aaBridgeAccordionCopy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.aaBridgeAccordionTitle {
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.aaBridgeAccordionMeta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.aaBridgeAccordionAgentId {
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeAccordionRight {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.aaBridgeAccordionChevronBtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: var(--dsw-radius-s, 6px);
  background: none;
  color: var(--dsw-alias-label-tertiary);
  cursor: pointer;
  transition: transform 0.16s ease, color 0.16s ease;
}

.aaBridgeAccordionChevronBtn:hover {
  color: var(--dsw-alias-label-primary);
}

.aaBridgeAccordionChevronBtn[data-open] {
  transform: rotate(180deg);
}

.aaBridgeAccordionBody {
  border-top: .5px solid var(--dsw-alias-border-l2);
  background: color-mix(in srgb, var(--dsw-alias-border-l2) 18%, transparent);
}

.aaBridgeAccordionSubRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px 12px 24px;
}

.aaBridgeAccordionSubRow + .aaBridgeAccordionSubRow {
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgeAccordionSubCopy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.aaBridgeAccordionSubTitle {
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.aaBridgeAccordionSubCode {
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 13px;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}

.aaBridgeAccordionSubHint {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.aaBridgePolicySection {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px 14px 24px;
  border-top: .5px solid var(--dsw-alias-border-l2);
}

.aaBridgePolicyHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.aaBridgePolicyHeading {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}

.aaBridgePolicyRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.aaBridgePolicyCopy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.aaBridgePolicyTitle {
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
  color: var(--dsw-alias-label-primary);
}

.aaBridgePolicyHint {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
}

.aaBridgeSelect {
  min-width: 196px;
  max-width: 280px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-s, 8px);
  background: var(--dsw-alias-surface-primary, transparent);
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 20px;
  outline: none;
}

.aaBridgeSelect:focus {
  border-color: var(--dsw-alias-border-focus, var(--dsw-alias-label-secondary));
}

.aaBridgeSelect:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.aaBridgeChecklistWrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-m, 10px);
  background: color-mix(in srgb, var(--dsw-alias-surface-primary, transparent) 70%, transparent);
}

.aaBridgeChecklistTop {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.aaBridgeChecklistLabel {
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
}

.aaBridgeChecklistShortcuts {
  display: flex;
  align-items: center;
  gap: 8px;
}

.aaBridgeTextLinkBtn {
  padding: 0;
  border: 0;
  background: none;
  font-size: 12px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}

.aaBridgeTextLinkBtn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  text-decoration: underline;
}

.aaBridgeTextLinkBtn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.aaBridgeChecklistScroll {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
  padding-right: 4px;
}

.aaBridgeChecklistItem {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.aaBridgeChecklistItemId {
  padding-left: 24px;
  font-family: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-tertiary);
  overflow-wrap: anywhere;
}

.aaBridgePolicyValidation {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-text-danger, #e5484d);
}

.aaBridgePolicyFooter {
  display: flex;
  align-items: center;
  gap: 8px;
}
`;
		/** Install official compiled styles + thin Agent Bridge card/frame layout once; safe in headless tests. */
		function installBridgePanelStyles() {
			if (typeof document === "undefined") return () => {};
			const content = `${styles}\n${CSS}`;
			const existing = document.getElementById(STYLE_ID);
			if (existing !== null) {
				existing.textContent = content;
				return () => {};
			}
			const style = document.createElement("style");
			style.id = STYLE_ID;
			style.dataset.plugin = "@agents-anywhere/dsh-agent-bridge";
			style.dataset.pluginCss = "@agents-anywhere/dsh-agent-bridge/panel";
			style.textContent = content;
			document.head.append(style);
			return () => {
				style.remove();
			};
		}
		// src/panel/index.tsx
		const PLACEMENT_RETRY_MS = [
			300,
			600,
			1200,
			2e3,
			5e3
		];
		const inject = ["slots", "locale"];
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register("agent-bridge", PANEL_LOCALE_DICTS), "agent bridge labels");
			ctx.effect(installBridgePanelStyles, "agent bridge panel styles");
			const t = ctx.locale.bind("agent-bridge");
			const placement = createBridgePlacement();
			registerBridgeEntries(ctx, {
				label: () => t("title"),
				placement
			});
			ctx.effect(() => {
				let stopped = false;
				let timer;
				let attempt = 0;
				const isHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
				const scheduleRetry = () => {
					if (stopped || timer !== void 0 || isHidden() || placement.getSnapshot() !== void 0) return;
					const delay = PLACEMENT_RETRY_MS[Math.min(attempt, PLACEMENT_RETRY_MS.length - 1)];
					attempt += 1;
					timer = setTimeout(refresh, delay);
				};
				const refresh = () => {
					clearTimeout(timer);
					timer = void 0;
					placement.load().then(() => {
						attempt = 0;
					}, () => {
						scheduleRetry();
					});
				};
				const offPlacement = placement.subscribe(() => {
					if (!stopped && placement.getSnapshot() === void 0) scheduleRetry();
				});
				refresh();
				const onVisibilityChange = () => {
					if (stopped) return;
					if (isHidden()) {
						clearTimeout(timer);
						timer = void 0;
						return;
					}
					if (placement.getSnapshot() === void 0) {
						attempt = 0;
						refresh();
					}
				};
				if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibilityChange);
				const offReset = ctx.on("connection/reset", () => {
					attempt = 0;
					refresh();
				});
				const pluginChangesFork = ctx.inject(["pluginChanges"], (scope) => {
					const bundleChanges = scope.pluginChanges.bundle(BRIDGE_PACKAGE_NAME);
					let wasChanging = bundleChanges.getSnapshot();
					scope.effect(() => bundleChanges.subscribe(() => {
						const changing = bundleChanges.getSnapshot();
						const settled = wasChanging && !changing;
						wasChanging = changing;
						if (!settled || stopped) return;
						attempt = 0;
						refresh();
					}), "agent bridge plugin changes");
				});
				return () => {
					stopped = true;
					clearTimeout(timer);
					offPlacement();
					if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibilityChange);
					offReset();
					pluginChangesFork.dispose();
				};
			}, "agent bridge load placement");
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=panel.js.map
