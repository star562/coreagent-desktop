#!/usr/bin/env node
import { Et as renderAapPartsToText, I as writePrivateJson, J as waitForDsh, K as probeListenPort, Mt as applyWatchEvent, Nt as createClientSessionView, Ot as uriLeafName, Tt as normalizeAapToolKind, U as desktopLaunch, W as isEndpointReachable, Y as waitWhileRunning, _t as aapLocationsToStandard, b as readStartup, bt as displayFileUri, c as applicationLaunch, g as selectApplication, gt as aapDiffsToStandard, h as runningApplications, ht as MIME_EXTENSIONS, it as classifySelectionRole, jt as eventCoalesceKey, l as applications, mt as toAcpPermissionKind, nt as SET_SESSION_TITLE, q as startDesktop, r as silentLog, rt as parseSessionTitle, t as describe, tt as terminateProcessTree, v as withStartupLock, vt as aapUsageToTokenCounts, wt as isBase64, yt as clipText, z as cliLaunch } from "./log-ChSimiGI.js";
import { F as AapError, L as isCapabilityAvailable, N as dispatchStream, P as dispatchUnary, S as applicationId, d as endpointsDirectory, i as ensureAgentReady, l as defaultConnectorDataDir, r as connectConnector, t as ConnectorConnectionError, u as defaultHome, w as applicationSupportsBackground } from "./connector-client-DO_LIxW7.js";
import { DshBridgeError, connectDsh, listInstances } from "./client.js";
import { createRequire } from "node:module";
import { basename, isAbsolute, join, resolve } from "node:path";
import { PROTOCOL_VERSION, RequestError, agent, methods } from "@agentclientprotocol/sdk";
import { randomUUID } from "node:crypto";
import * as readline from "node:readline";
import { createInterface } from "node:readline";
import { chmod, mkdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { PassThrough } from "node:stream";
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/transports/frames.js
var SubscriptionCoalescingOutbox = class {
	maxBufferedFrames;
	queue = /* @__PURE__ */ new Map();
	coalescingGroup = 0;
	ending = false;
	constructor(maxBufferedFrames = 1024) {
		this.maxBufferedFrames = maxBufferedFrames;
	}
	get hasEvents() {
		return this.queue.size > 0;
	}
	get finished() {
		return this.ending && this.queue.size === 0;
	}
	enqueueEvent(subId, data) {
		const coalesceKey = eventCoalesceKey(data);
		const key = coalesceKey === null ? Symbol() : `${this.coalescingGroup}:${coalesceKey}`;
		this.queue.delete(key);
		if (this.queue.size >= this.maxBufferedFrames) return false;
		this.queue.set(key, {
			t: "ev",
			id: subId,
			data
		});
		if (coalesceKey === null) this.coalescingGroup++;
		return true;
	}
	enqueueEnd(id, error) {
		this.ending = true;
		this.queue.set(Symbol(), {
			t: "end",
			id,
			...error ? { error } : {}
		});
	}
	drain(send) {
		for (const [key, frame] of this.queue) {
			this.queue.delete(key);
			if (!send(frame)) return false;
		}
		return true;
	}
};
var MultiplexedFrameServer = class {
	peer;
	handler;
	options;
	inFlight = /* @__PURE__ */ new Map();
	subOutboxes = /* @__PURE__ */ new Map();
	backpressured = false;
	closed = false;
	constructor(peer, handler, options) {
		this.peer = peer;
		this.handler = handler;
		this.options = options;
		this.peer.onFrame((raw) => {
			if (!raw || typeof raw !== "object" || !("t" in raw)) return;
			const frame = raw;
			if (frame.t === "req") this.handleReq(frame);
			else if (frame.t === "sub") this.handleSub(frame);
			else if (frame.t === "cancel") this.handleCancel(frame.id);
		});
		this.peer.onDrain?.(() => {
			this.backpressured = false;
			this.flushSubOutboxes();
		});
		this.peer.onClose(() => {
			this.cancelAll();
		});
	}
	sendAgentFrame(frame) {
		if (this.closed) return true;
		const ok = this.peer.send(frame);
		if (!ok) this.backpressured = true;
		return ok;
	}
	flushSubOutboxes() {
		for (const [id, outbox] of this.subOutboxes) {
			const writable = outbox.drain((frame) => this.sendAgentFrame(frame));
			if (outbox.finished) {
				this.inFlight.delete(id);
				this.subOutboxes.delete(id);
			}
			if (!writable) return;
		}
	}
	async handleReq(frame) {
		const ac = new AbortController();
		this.inFlight.set(frame.id, ac);
		try {
			const result = await dispatchUnary(this.handler, frame.method, frame.params ?? {}, { signal: ac.signal });
			if (!ac.signal.aborted && !this.closed) this.sendAgentFrame({
				t: "res",
				id: frame.id,
				ok: true,
				result
			});
		} catch (err) {
			if (!ac.signal.aborted && !this.closed) {
				const aapErr = AapError.fromUnknown(err);
				this.sendAgentFrame({
					t: "res",
					id: frame.id,
					ok: false,
					error: aapErr.toJSON()
				});
			}
		} finally {
			this.inFlight.delete(frame.id);
		}
	}
	async handleSub(frame) {
		const ac = new AbortController();
		const outbox = new SubscriptionCoalescingOutbox(this.options?.maxCoalescedFramesPerSub ?? 1024);
		this.inFlight.set(frame.id, ac);
		this.subOutboxes.set(frame.id, outbox);
		let error;
		try {
			const iterable = dispatchStream(this.handler, frame.method, frame.params ?? {}, { signal: ac.signal });
			for await (const item of iterable) {
				if (ac.signal.aborted || this.closed) return;
				if (this.backpressured || outbox.hasEvents) {
					if (!outbox.enqueueEvent(frame.id, item)) {
						this.handleCancel(frame.id);
						this.sendAgentFrame({
							t: "end",
							id: frame.id,
							error: new AapError("internal", "slow_consumer", { retryable: true }).toJSON()
						});
						return;
					}
				} else this.sendAgentFrame({
					t: "ev",
					id: frame.id,
					data: item
				});
			}
		} catch (err) {
			error = AapError.fromUnknown(err).toJSON();
		}
		if (ac.signal.aborted || this.closed) return;
		outbox.enqueueEnd(frame.id, error);
		if (!this.backpressured) this.flushSubOutboxes();
	}
	handleCancel(id) {
		const ac = this.inFlight.get(id);
		if (!ac) return;
		this.inFlight.delete(id);
		this.subOutboxes.delete(id);
		ac.abort();
	}
	cancelAll() {
		this.closed = true;
		for (const ac of this.inFlight.values()) ac.abort();
		this.inFlight.clear();
		this.subOutboxes.clear();
	}
	async close() {
		this.cancelAll();
		await this.peer.close();
	}
};
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/transports/stdio.js
function createNdjsonFramePeer(input, output) {
	const frameListeners = [];
	const drainListeners = [];
	const closeListeners = [];
	let closed = false;
	const rl = readline.createInterface({
		input,
		crlfDelay: Infinity
	});
	rl.on("line", (line) => {
		const trimmed = line.trim();
		if (!trimmed) return;
		try {
			const parsed = JSON.parse(trimmed);
			for (const fn of frameListeners) fn(parsed);
		} catch {}
	});
	const emitClose = () => {
		if (closed) return;
		closed = true;
		for (const fn of closeListeners) fn();
	};
	rl.on("close", emitClose);
	input.on("error", emitClose);
	output.on("close", emitClose);
	output.on("error", emitClose);
	output.on("drain", () => {
		for (const fn of drainListeners) fn();
	});
	return {
		send(frame) {
			if (closed) return true;
			return output.write(`${JSON.stringify(frame)}\n`);
		},
		onFrame(listener) {
			frameListeners.push(listener);
		},
		onDrain(listener) {
			drainListeners.push(listener);
		},
		onClose(listener) {
			closeListeners.push(listener);
		},
		async close() {
			emitClose();
			rl.close();
			if ("end" in output && typeof output.end === "function" && output !== process.stdout) output.end();
		}
	};
}
// src/aap-acp/convert.ts
/**
* Pure conversions between ACP v1 and AAP v0.1 (`@anywhere-labs/aap`).
* Used by the reverse adapter (`AapAcpConnection` / `AapAcpSession`) so any
* Connector-hosted AAP agent can be driven by external ACP clients.
*/
const MAX_TEXT = 2e5;
function clip(text, max = MAX_TEXT) {
	return clipText(text, max, "zh");
}
function sanitizeLeaf(name) {
	const leaf = basename(name).replace(/[^A-Za-z0-9._-]/gu, "_");
	return leaf && leaf !== "." && leaf !== ".." ? leaf : "attachment";
}
function aapErrorToRequestError(error) {
	if (error instanceof RequestError) return error;
	if (error instanceof AapError) switch (error.code) {
		case "invalid_argument": return RequestError.invalidParams(void 0, error.message);
		case "not_found": return RequestError.resourceNotFound(error.message);
		case "unsupported_capability": return RequestError.methodNotFound(error.message);
		default: return RequestError.internalError(void 0, error.message);
	}
	return RequestError.internalError(void 0, error instanceof Error ? error.message : String(error));
}
async function writeTempAttachment(ensureTempDir, base64, mimeType, hintName) {
	if (!isBase64(base64)) throw RequestError.invalidParams(void 0, "附件数据必须是标准 base64。");
	const dir = await ensureTempDir();
	await mkdir(dir, {
		recursive: true,
		mode: 448
	});
	const ext = mimeType && MIME_EXTENSIONS[mimeType.toLowerCase()] || "";
	const rawName = hintName ? sanitizeLeaf(hintName) : `attachment${ext}`;
	const fileName = `${randomUUID().slice(0, 8)}-${rawName.includes(".") || !ext ? rawName : `${rawName}${ext}`}`;
	const path = join(dir, fileName);
	const buf = Buffer.from(base64, "base64");
	await writeFile(path, buf, { mode: 384 });
	if (process.platform !== "win32") await chmod(path, 384).catch(() => void 0);
	return {
		path,
		sizeBytes: buf.byteLength
	};
}
/** Convert ACP `ContentBlock[]` into AAP `ContentPart[]`, materializing base64 images/blobs to private files. */
async function materializeAcpPrompt(blocks, options) {
	const parts = [];
	let textBuf = "";
	const flushText = () => {
		if (textBuf) {
			parts.push({
				type: "text",
				text: textBuf
			});
			textBuf = "";
		}
	};
	for (const block of blocks) switch (block.type) {
		case "text":
			textBuf += block.text;
			break;
		case "resource_link":
			if (block.uri.startsWith("file:")) {
				flushText();
				const path = displayFileUri(block.uri);
				const label = block.title || block.name;
				parts.push({
					type: "file_ref",
					path,
					...label ? { label } : {}
				});
			} else textBuf += `[${block.title || block.name}](${block.uri})`;
			break;
		case "resource": {
			const resource = block.resource;
			if ("text" in resource && typeof resource.text === "string") {
				flushText();
				const sourcePath = resource.uri.startsWith("file:") ? displayFileUri(resource.uri) : void 0;
				parts.push({
					type: "snippet",
					text: resource.text,
					...sourcePath ? { source_path: sourcePath } : {}
				});
			} else if ("blob" in resource && typeof resource.blob === "string") {
				flushText();
				const mimeType = typeof resource.mimeType === "string" && resource.mimeType ? resource.mimeType : void 0;
				const name = resource.uri ? uriLeafName(resource.uri) : void 0;
				const { path, sizeBytes } = await writeTempAttachment(options.ensureTempDir, resource.blob, mimeType, name || void 0);
				parts.push({
					type: "attachment",
					path,
					...mimeType ? { media_type: mimeType } : {},
					...name ? { name } : {},
					size_bytes: sizeBytes
				});
			} else throw RequestError.invalidParams(void 0, "不支持这种嵌入资源，请改为文件链接。");
			break;
		}
		case "image": {
			flushText();
			const mimeType = typeof block.mimeType === "string" && block.mimeType ? block.mimeType : void 0;
			const name = block.uri ? uriLeafName(block.uri) : void 0;
			const { path, sizeBytes } = await writeTempAttachment(options.ensureTempDir, block.data, mimeType, name || void 0);
			parts.push({
				type: "attachment",
				path,
				...mimeType ? { media_type: mimeType } : {},
				...name ? { name } : {},
				size_bytes: sizeBytes
			});
			break;
		}
		case "audio": throw RequestError.invalidParams(void 0, "当前 Agent 不支持音频输入。");
		default: throw RequestError.invalidParams(void 0, `不支持的输入内容：${String(block.type)}`);
	}
	flushText();
	if (!parts.some((part) => part.type !== "text" || part.text.trim().length > 0)) throw RequestError.invalidParams(void 0, "消息不能为空。");
	return parts;
}
/** Render AAP `ContentPart[]` into readable text for ACP message/thought/user chunks. */
function aapPartsToText(parts) {
	return renderAapPartsToText(parts, {
		joiner: "\n",
		lineRangeStyle: "hash",
		fallbackLabelToBasename: true,
		snippetStyle: "safe-fence"
	});
}
function selectionCategory(selection) {
	switch (classifySelectionRole(selection)) {
		case "model": return "model";
		case "reasoning_effort": return "thought_level";
		case "permission":
		case "plan_toggle":
		case "mode": return "mode";
		default: return;
	}
}
function aapSelectionsToAcpConfig(selections, booleanOptions) {
	const result = [];
	for (const sel of selections) {
		const category = selectionCategory(sel);
		if (sel.kind === "toggle") {
			const active = Boolean(sel.value);
			if (booleanOptions) result.push({
				id: sel.id,
				name: sel.label,
				...category ? { category } : {},
				type: "boolean",
				currentValue: active
			});
			else result.push({
				id: sel.id,
				name: sel.label,
				...category ? { category } : {},
				type: "select",
				currentValue: active ? "on" : "off",
				options: [{
					value: "off",
					name: "关闭"
				}, {
					value: "on",
					name: "开启"
				}]
			});
			continue;
		}
		if (sel.kind !== "single") continue;
		const rawOptions = sel.options ?? [];
		const currentValue = typeof sel.value === "string" ? sel.value : rawOptions[0]?.value ?? "";
		if (!rawOptions.length && !currentValue) continue;
		const entries = [...rawOptions];
		if (currentValue && !entries.some((opt) => opt.value === currentValue)) entries.push({
			value: currentValue,
			label: currentValue
		});
		const hasGroups = entries.some((opt) => typeof opt.group === "string" && opt.group.length > 0);
		let options;
		if (!hasGroups) options = entries.map((opt) => ({
			value: opt.value,
			name: opt.label,
			...opt.description ? { description: opt.description } : {}
		}));
		else {
			const groups = /* @__PURE__ */ new Map();
			for (const opt of entries) {
				const groupName = opt.group && opt.group.length > 0 ? opt.group : "其他";
				let list = groups.get(groupName);
				if (!list) {
					list = [];
					groups.set(groupName, list);
				}
				list.push({
					value: opt.value,
					name: opt.label,
					...opt.description ? { description: opt.description } : {}
				});
			}
			options = [...groups.entries()].map(([group, opts]) => ({
				group,
				name: group,
				options: opts
			}));
		}
		result.push({
			id: sel.id,
			name: sel.label,
			...category ? { category } : {},
			type: "select",
			currentValue,
			options
		});
	}
	return result;
}
function acpValueToAapSelectionValue(selection, rawValue) {
	if (selection.kind === "toggle") {
		if (typeof rawValue === "boolean") return rawValue;
		if (rawValue === "on" || rawValue === "true") return true;
		if (rawValue === "off" || rawValue === "false") return false;
		throw RequestError.invalidParams(void 0, `配置项 ${selection.id} 需要布尔值或 on/off。`);
	}
	if (selection.kind === "single") {
		if (typeof rawValue !== "string") throw RequestError.invalidParams(void 0, `配置项 ${selection.id} 需要字符串值。`);
		return rawValue;
	}
	throw RequestError.invalidParams(void 0, `不支持通过 ACP 修改配置项 ${selection.id}。`);
}
function aapCommandsToAcp(commands) {
	const result = [];
	for (const cmd of commands) {
		if (cmd.disabled) continue;
		const name = cmd.name.replace(/^\/+/u, "");
		if (!name) continue;
		const description = cmd.description || cmd.title || `/${name}`;
		result.push({
			name,
			description,
			...cmd.args && cmd.args.mode !== "none" ? { input: { hint: cmd.args.placeholder || "参数" } } : {}
		});
	}
	return result;
}
function aapToolKindToAcp(kind) {
	return normalizeAapToolKind(kind);
}
function toolContent(item) {
	const content = [];
	const diffs = aapDiffsToStandard(item.diffs);
	if (diffs) for (const diff of diffs) content.push({
		type: "diff",
		path: diff.path,
		oldText: diff.oldText,
		newText: diff.newText
	});
	if (item.output !== void 0) {
		const text = typeof item.output === "string" ? item.output : JSON.stringify(item.output, null, 2);
		if (text) content.push({
			type: "content",
			content: {
				type: "text",
				text: clip(text)
			}
		});
	}
	return content.length > 0 ? content : void 0;
}
function toolLocations(item) {
	return aapLocationsToStandard(item.locations);
}
function aapToolFingerprint(item) {
	return JSON.stringify({
		title: item.title,
		kind: item.kind,
		status: item.status,
		locations: item.locations ?? null,
		diffs: item.diffs ?? null,
		input: item.input ?? null,
		output: item.output ?? null
	});
}
function aapToolCallUpdate(item, initial) {
	const kind = aapToolKindToAcp(item.kind);
	const content = toolContent(item);
	const locations = toolLocations(item);
	if (initial) return {
		sessionUpdate: "tool_call",
		toolCallId: item.id,
		title: item.title,
		kind,
		status: item.status,
		...content ? { content } : {},
		...locations ? { locations } : {},
		...item.input !== void 0 ? { rawInput: item.input } : {},
		...item.output !== void 0 ? { rawOutput: item.output } : {}
	};
	return {
		sessionUpdate: "tool_call_update",
		toolCallId: item.id,
		title: item.title,
		kind,
		status: item.status,
		...content ? { content } : {},
		...locations ? { locations } : {},
		...item.input !== void 0 ? { rawInput: item.input } : {},
		...item.output !== void 0 ? { rawOutput: item.output } : {}
	};
}
function aapChecklistToAcpPlan(entries) {
	return entries.map((entry) => ({
		content: entry.text,
		priority: "medium",
		status: entry.status === "skipped" || entry.status === "failed" ? "completed" : entry.status
	}));
}
function inferPermissionKind(action, interactionExt) {
	return toAcpPermissionKind(action, interactionExt);
}
function interactionToPermissionParams(sessionId, interaction) {
	const buttons = interaction.actions.filter((action) => action.kind === "button");
	if (buttons.length === 0) return void 0;
	if (interaction.role !== "permission" && buttons.length !== interaction.actions.length) return void 0;
	const extToolCall = interaction.ext?.["acp/tool_call"];
	return {
		sessionId,
		toolCall: extToolCall && typeof extToolCall === "object" && !Array.isArray(extToolCall) ? {
			...extToolCall,
			toolCallId: typeof extToolCall.toolCallId === "string" && extToolCall.toolCallId ? extToolCall.toolCallId : interaction.item_id ?? interaction.id
		} : {
			toolCallId: interaction.item_id ?? interaction.id,
			title: interaction.title,
			...interaction.summary ? { content: [{
				type: "content",
				content: {
					type: "text",
					text: interaction.summary
				}
			}] } : {}
		},
		options: buttons.map((action) => ({
			optionId: action.id,
			name: action.label,
			kind: inferPermissionKind(action, interaction.ext)
		}))
	};
}
function formFieldSchema(field) {
	const base = {
		title: field.label,
		...field.description ? { description: field.description } : {}
	};
	switch (field.input.type) {
		case "text": return {
			...base,
			type: "string",
			...field.input.default_value !== void 0 ? { default: field.input.default_value } : {}
		};
		case "single_select": return {
			...base,
			type: "string",
			oneOf: field.input.options.map((opt) => ({
				const: opt.value,
				title: opt.description ? `${opt.label}（${opt.description}）` : opt.label
			}))
		};
		case "multi_select": return {
			...base,
			type: "array",
			items: { anyOf: field.input.options.map((opt) => ({
				const: opt.value,
				title: opt.description ? `${opt.label}（${opt.description}）` : opt.label
			})) }
		};
	}
}
function interactionToElicitation(sessionId, interaction) {
	const message = [interaction.title, interaction.summary].filter(Boolean).join("\n\n");
	const formAction = interaction.actions.find((action) => action.kind === "form");
	if (formAction) {
		const properties = {};
		const required = [];
		for (const field of formAction.fields) {
			properties[field.id] = formFieldSchema(field);
			if (field.required) required.push(field.id);
		}
		return {
			actionId: formAction.id,
			params: {
				sessionId,
				mode: "form",
				message,
				requestedSchema: {
					type: "object",
					properties,
					required
				}
			},
			extractInput: (content) => content
		};
	}
	const textAction = interaction.actions.find((action) => action.kind === "text_input");
	if (textAction) return {
		actionId: textAction.id,
		params: {
			sessionId,
			mode: "form",
			message,
			requestedSchema: {
				type: "object",
				properties: { text: {
					type: "string",
					title: textAction.label,
					...textAction.placeholder ? { description: textAction.placeholder } : {},
					...textAction.initial_value !== void 0 ? { default: textAction.initial_value } : {}
				} },
				required: ["text"]
			}
		},
		extractInput: (content) => typeof content.text === "string" ? content.text : ""
	};
}
function usageSummaryToAcp(usage) {
	return aapUsageToTokenCounts(usage);
}
function turnStopResult(turn, cancelRequested, usage) {
	const withUsage = usage ? { usage } : {};
	switch (turn.status) {
		case "completed": return { response: {
			stopReason: cancelRequested ? "cancelled" : "end_turn",
			...withUsage
		} };
		case "interrupted": return { response: {
			stopReason: "cancelled",
			...withUsage
		} };
		case "error":
			if (cancelRequested) return { response: {
				stopReason: "cancelled",
				...withUsage
			} };
			return { error: RequestError.internalError(void 0, turn.error?.message || "Agent 执行失败。") };
		default: return { response: {
			stopReason: cancelRequested ? "cancelled" : "end_turn",
			...withUsage
		} };
	}
}
// src/aap-acp/session.ts
/**
* One ACP session backed by an AAP v0.1 session (`AapClient`).
* Subscribes to `sessions.watch`, converts whole-item upserts into incremental
* ACP chunks/tool updates, bridges interactions to `session/request_permission`
* and `elicitation/create`, and keeps Connector-side turns alive on disconnect.
*/
const MAX_OWN_MSG_IDS = 128;
var AapAcpSession = class {
	id;
	workingDirectory;
	aap;
	client;
	log;
	view;
	watchAbort;
	closedFlag = false;
	tempDirPromise;
	tempDirPath;
	outputQueue = Promise.resolve();
	emittedItems = /* @__PURE__ */ new Map();
	ownClientMsgIds = /* @__PURE__ */ new Set();
	inflights = [];
	activeInteractions = /* @__PURE__ */ new Map();
	slotVersions = /* @__PURE__ */ new Map();
	lastConfigJson = "";
	lastCommandsJson = "";
	lastTitle;
	lastPlanJson = "[]";
	lastUsageUpdateJson = "";
	constructor(id, workingDirectory, aap, client, log) {
		this.id = id;
		this.workingDirectory = workingDirectory;
		this.aap = aap;
		this.client = client;
		this.log = log;
	}
	get closed() {
		return this.closedFlag;
	}
	get title() {
		return this.view?.session.title;
	}
	configOptions() {
		return aapSelectionsToAcpConfig(this.view?.session.selections ?? [], this.client.booleanOptions);
	}
	/**
	* Subscribe to `sessions.watch`, receive the initial `Snapshot`, replay history when requested,
	* and start forwarding live updates.
	*/
	async open(replay) {
		if (this.closedFlag) throw RequestError.invalidParams(void 0, "会话已关闭。");
		const abort = new AbortController();
		this.watchAbort = abort;
		const iterator = this.aap.watchSession({ session_id: this.id }, { signal: abort.signal })[Symbol.asyncIterator]();
		let first;
		try {
			first = await iterator.next();
		} catch (error) {
			abort.abort();
			throw aapErrorToRequestError(error);
		}
		if (this.closedFlag) {
			abort.abort();
			throw RequestError.invalidParams(void 0, "会话已关闭。");
		}
		if (first.done || first.value.type !== "snapshot") {
			abort.abort();
			throw RequestError.internalError(void 0, "Agent 未返回会话快照。");
		}
		const snapshot = first.value.snapshot;
		this.view = createClientSessionView(snapshot);
		this.lastConfigJson = JSON.stringify(this.configOptions());
		this.lastTitle = snapshot.session.title;
		this.lastCommandsJson = JSON.stringify(aapCommandsToAcp(snapshot.session.commands));
		for (const turn of this.view.turns) this.emitTurnItems(turn, replay ? "replay" : "seed");
		if (replay) await this.flushOutput();
		this.pump(iterator, abort.signal);
		return this.configOptions();
	}
	/**
	* Emit post-open initial notifications (commands, checklist plan, pending interactions)
	* after the ACP `session/new` / `session/load` / `session/resume` response has been sent.
	*/
	scheduleInitialSync() {
		setImmediate(() => {
			if (this.closedFlag || !this.view) return;
			const commands = aapCommandsToAcp(this.view.session.commands);
			if (commands.length > 0) this.enqueueUpdate({
				sessionUpdate: "available_commands_update",
				availableCommands: commands
			});
			this.emitUsageUpdate(this.view.session);
			for (const slot of this.view.slots) if (slot.kind === "checklist") this.refreshChecklistSlot(slot);
			this.reconcileInteractions();
		});
	}
	async ensureTempDir() {
		if (!this.tempDirPromise) {
			const dir = join(tmpdir(), `dsh-aap-acp-${randomUUID()}`);
			this.tempDirPath = dir;
			this.tempDirPromise = Promise.resolve(dir);
		}
		return this.tempDirPromise;
	}
	enqueueUpdate(update) {
		if (this.closedFlag) return;
		this.outputQueue = this.outputQueue.then(async () => {
			if (this.closedFlag) return;
			await this.client.update(this.id, update);
		}).catch((error) => {
			this.log.debug("aap-acp: failed to send session/update", error);
		});
	}
	async flushOutput() {
		await this.outputQueue;
	}
	rememberOwnMsgId(clientMsgId) {
		this.ownClientMsgIds.add(clientMsgId);
		if (this.ownClientMsgIds.size > MAX_OWN_MSG_IDS) {
			const oldest = this.ownClientMsgIds.values().next().value;
			if (oldest !== void 0) this.ownClientMsgIds.delete(oldest);
		}
	}
	emitTurnItems(turn, mode) {
		for (const item of turn.items) this.emitItemDelta(item, mode);
	}
	emitItemDelta(item, mode) {
		const prev = this.emittedItems.get(item.id);
		switch (item.type) {
			case "user": {
				const text = aapPartsToText(item.parts);
				if (mode === "seed" || mode === "live" && item.client_msg_id && this.ownClientMsgIds.has(item.client_msg_id)) {
					this.emittedItems.set(item.id, {
						type: "user",
						text
					});
					return;
				}
				const prevText = prev?.type === "user" ? prev.text ?? "" : "";
				if (text === prevText) return;
				const delta = text.startsWith(prevText) ? text.slice(prevText.length) : text;
				this.emittedItems.set(item.id, {
					type: "user",
					text
				});
				if (delta) this.enqueueUpdate({
					sessionUpdate: "user_message_chunk",
					content: {
						type: "text",
						text: delta
					}
				});
				return;
			}
			case "message":
			case "thinking": {
				const text = item.type === "message" ? aapPartsToText(item.parts) : item.text;
				if (mode === "seed") {
					this.emittedItems.set(item.id, {
						type: item.type,
						text
					});
					return;
				}
				const prevText = prev?.type === item.type ? prev.text ?? "" : "";
				if (text === prevText) return;
				const delta = text.startsWith(prevText) ? text.slice(prevText.length) : text;
				this.emittedItems.set(item.id, {
					type: item.type,
					text
				});
				if (delta) this.enqueueUpdate({
					sessionUpdate: item.type === "message" ? "agent_message_chunk" : "agent_thought_chunk",
					content: {
						type: "text",
						text: delta
					}
				});
				return;
			}
			case "tool": {
				const fp = aapToolFingerprint(item);
				if (mode === "seed") {
					this.emittedItems.set(item.id, {
						type: "tool",
						toolFingerprint: fp
					});
					return;
				}
				if (!prev) {
					this.emittedItems.set(item.id, {
						type: "tool",
						toolFingerprint: fp
					});
					this.enqueueUpdate(aapToolCallUpdate(item, true));
					return;
				}
				if (prev.toolFingerprint !== fp) {
					prev.toolFingerprint = fp;
					this.enqueueUpdate(aapToolCallUpdate(item, false));
				}
				return;
			}
			case "notice": {
				const text = item.detail ? `${item.title}\n${item.detail}` : item.title;
				if (mode === "seed") {
					this.emittedItems.set(item.id, {
						type: "notice",
						text
					});
					return;
				}
				if (!prev && text) {
					this.emittedItems.set(item.id, {
						type: "notice",
						text
					});
					this.enqueueUpdate({
						sessionUpdate: "agent_message_chunk",
						content: {
							type: "text",
							text
						}
					});
				}
				return;
			}
			default: return;
		}
	}
	emitSessionMetadataUpdates(session) {
		const nextConfig = this.configOptions();
		const nextConfigJson = JSON.stringify(nextConfig);
		if (nextConfigJson !== this.lastConfigJson) {
			this.lastConfigJson = nextConfigJson;
			this.enqueueUpdate({
				sessionUpdate: "config_option_update",
				configOptions: nextConfig
			});
		}
		const nextCommands = aapCommandsToAcp(session.commands);
		const nextCommandsJson = JSON.stringify(nextCommands);
		if (nextCommandsJson !== this.lastCommandsJson) {
			this.lastCommandsJson = nextCommandsJson;
			this.enqueueUpdate({
				sessionUpdate: "available_commands_update",
				availableCommands: nextCommands
			});
		}
		if (session.title && session.title !== this.lastTitle) {
			this.lastTitle = session.title;
			this.enqueueUpdate({
				sessionUpdate: "session_info_update",
				title: session.title,
				updatedAt: session.updated_at
			});
		}
		this.emitUsageUpdate(session);
	}
	emitUsageUpdate(session) {
		const usage = session.usage;
		if (!usage || usage.context_used_tokens === void 0 || usage.context_limit_tokens === void 0) return;
		const update = {
			sessionUpdate: "usage_update",
			used: usage.context_used_tokens,
			size: usage.context_limit_tokens,
			...usage.cost_usd !== void 0 ? { cost: {
				amount: usage.cost_usd,
				currency: "USD"
			} } : {}
		};
		const json = JSON.stringify(update);
		if (json !== this.lastUsageUpdateJson) {
			this.lastUsageUpdateJson = json;
			this.enqueueUpdate(update);
		}
	}
	refreshChecklistSlot(slot) {
		if (this.slotVersions.get(slot.id) === slot.updated_at) return;
		this.slotVersions.set(slot.id, slot.updated_at);
		const signal = this.watchAbort?.signal;
		this.aap.getSlot({
			session_id: this.id,
			slot_id: slot.id
		}, signal ? { signal } : void 0).then((snap) => {
			if (this.closedFlag || snap.kind !== "checklist") return;
			const entries = aapChecklistToAcpPlan(snap.entries);
			const json = JSON.stringify(entries);
			if (json !== this.lastPlanJson) {
				this.lastPlanJson = json;
				this.enqueueUpdate({
					sessionUpdate: "plan",
					entries
				});
			}
		}).catch((error) => {
			this.log.debug("aap-acp: failed to read checklist slot", error);
		});
	}
	reconcileInteractions() {
		const interactions = this.view?.interactions ?? [];
		const currentIds = new Set(interactions.map((item) => item.id));
		for (const [id, controller] of this.activeInteractions) if (!currentIds.has(id)) {
			controller.abort();
			this.activeInteractions.delete(id);
		}
		for (const interaction of interactions) {
			if (!interaction.blocking || this.activeInteractions.has(interaction.id)) continue;
			const controller = new AbortController();
			this.activeInteractions.set(interaction.id, controller);
			this.handleInteraction(interaction, controller.signal).finally(() => {
				if (this.activeInteractions.get(interaction.id) === controller) this.activeInteractions.delete(interaction.id);
			});
		}
	}
	async handleInteraction(interaction, signal) {
		try {
			const permissionParams = interactionToPermissionParams(this.id, interaction);
			if (permissionParams) {
				const res = await this.client.requestPermission(permissionParams, signal);
				if (signal.aborted || this.closedFlag) return;
				const outcome = res.outcome;
				if (outcome?.outcome === "selected" && typeof outcome.optionId === "string") await this.aap.interact({
					session_id: this.id,
					interaction_id: interaction.id,
					action_id: outcome.optionId
				}).catch((error) => {
					if (error instanceof AapError && error.code === "interaction_closed") return;
					throw error;
				});
				return;
			}
			if (this.client.elicitation) {
				const elicitation = interactionToElicitation(this.id, interaction);
				if (elicitation) {
					const res = await this.client.elicit(elicitation.params, signal);
					if (signal.aborted || this.closedFlag) return;
					if (res.action === "accept" && res.content && typeof res.content === "object" && !Array.isArray(res.content)) await this.aap.interact({
						session_id: this.id,
						interaction_id: interaction.id,
						action_id: elicitation.actionId,
						input: elicitation.extractInput(res.content)
					}).catch((error) => {
						if (error instanceof AapError && error.code === "interaction_closed") return;
						throw error;
					});
				}
			}
		} catch (error) {
			if (!signal.aborted && !this.closedFlag) this.log.debug("aap-acp: interaction handling failed", error);
		}
	}
	bindAndCheckTurn(turn) {
		for (const inflight of this.inflights) {
			if (inflight.settled) continue;
			if (!inflight.turnId && turn.items.some((item) => item.type === "user" && item.client_msg_id === inflight.clientMsgId)) inflight.turnId = turn.id;
			if (inflight.turnId === turn.id && turn.status !== "running") this.settleInflightAfterFlush(inflight, turn);
		}
	}
	tryResolveExistingTurn(inflight) {
		if (inflight.settled || !this.view) return;
		for (const turn of this.view.turns) {
			if (!inflight.turnId && turn.items.some((item) => item.type === "user" && item.client_msg_id === inflight.clientMsgId)) inflight.turnId = turn.id;
			if (inflight.turnId === turn.id && turn.status !== "running") {
				this.settleInflightAfterFlush(inflight, turn);
				return;
			}
		}
	}
	settleInflightAfterFlush(inflight, turn) {
		if (inflight.settled) return;
		inflight.settled = true;
		const usage = usageSummaryToAcp(this.view?.session.usage);
		const result = turnStopResult(turn, inflight.cancelRequested, usage);
		this.outputQueue.then(() => {
			inflight.settle(result);
		});
	}
	async pump(iterator, signal) {
		try {
			while (!signal.aborted && !this.closedFlag) {
				const next = await iterator.next();
				if (next.done || signal.aborted || this.closedFlag) break;
				const event = next.value;
				this.view = applyWatchEvent(this.view, event);
				switch (event.type) {
					case "snapshot":
						if (this.view) {
							this.emitSessionMetadataUpdates(this.view.session);
							for (const turn of this.view.turns) {
								this.emitTurnItems(turn, "live");
								this.bindAndCheckTurn(turn);
							}
							for (const slot of this.view.slots) if (slot.kind === "checklist") this.refreshChecklistSlot(slot);
							this.reconcileInteractions();
						}
						break;
					case "session_upsert":
						this.emitSessionMetadataUpdates(event.session);
						break;
					case "turn_upsert":
						this.emitTurnItems(event.turn, "live");
						this.bindAndCheckTurn(event.turn);
						break;
					case "item_upsert":
						if (event.item.type === "user" && event.item.client_msg_id) {
							const clientMsgId = event.item.client_msg_id;
							const match = this.inflights.find((item) => !item.settled && !item.turnId && item.clientMsgId === clientMsgId);
							if (match) match.turnId = event.turn_id;
						}
						this.emitItemDelta(event.item, "live");
						break;
					case "interactions_upsert":
						this.reconcileInteractions();
						break;
					case "slot_summary_upsert":
						if (event.slot.kind === "checklist") this.refreshChecklistSlot(event.slot);
						break;
					case "slot_deleted":
						if (this.slotVersions.delete(event.slot_id) && this.lastPlanJson !== "[]") {
							this.lastPlanJson = "[]";
							this.enqueueUpdate({
								sessionUpdate: "plan",
								entries: []
							});
						}
						break;
					case "session_deleted":
						this.failAllInflights(RequestError.resourceNotFound("会话已被删除。"));
						await this.close();
						return;
				}
			}
		} catch (error) {
			if (!signal.aborted && !this.closedFlag) {
				this.log.debug("aap-acp: watchSession ended with error", error);
				this.failAllInflights(aapErrorToRequestError(error));
			}
		}
	}
	failAllInflights(error) {
		for (const inflight of this.inflights) {
			if (inflight.settled) continue;
			inflight.settled = true;
			inflight.settle({ error });
		}
	}
	async cancelPrompt(inflight) {
		inflight.cancelRequested = true;
		if (inflight.queueId && !inflight.turnId) {
			await this.aap.cancelQueued(this.id, inflight.queueId).catch(() => void 0);
			if (!inflight.settled) {
				inflight.settled = true;
				inflight.settle({ response: { stopReason: "cancelled" } });
			}
			return;
		}
		await this.aap.interrupt(this.id).catch(() => void 0);
	}
	async prompt(blocks, signal) {
		if (this.closedFlag) throw RequestError.invalidParams(void 0, "会话已关闭。");
		const typedBlocks = blocks;
		if (typedBlocks[0]?.type === "text") {
			const fullText = typedBlocks.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
			const match = /^\/([A-Za-z0-9][\w:.-]*)(?:\s+([\s\S]*))?$/u.exec(fullText);
			if (match) {
				const name = match[1];
				const args = match[2]?.trim();
				const cmd = this.view?.session.commands.find((item) => !item.disabled && item.execution === "action" && (item.id === name || item.name.replace(/^\/+/u, "") === name));
				if (cmd) try {
					const res = await this.aap.runCommand({
						session_id: this.id,
						command_id: cmd.id,
						...args ? { args } : {}
					}, { signal });
					if (res.notice) {
						this.enqueueUpdate({
							sessionUpdate: "agent_message_chunk",
							content: {
								type: "text",
								text: res.notice
							}
						});
						await this.flushOutput();
					}
					return { stopReason: "end_turn" };
				} catch (error) {
					throw aapErrorToRequestError(error);
				}
			}
		}
		const parts = await materializeAcpPrompt(typedBlocks, { ensureTempDir: () => this.ensureTempDir() });
		const clientMsgId = randomUUID();
		this.rememberOwnMsgId(clientMsgId);
		let resolvePrompt;
		let rejectPrompt;
		const promise = new Promise((resolve, reject) => {
			resolvePrompt = resolve;
			rejectPrompt = reject;
		});
		const inflight = {
			clientMsgId,
			cancelRequested: signal.aborted,
			settled: false,
			promise,
			settle: (result) => {
				const index = this.inflights.indexOf(inflight);
				if (index !== -1) this.inflights.splice(index, 1);
				signal.removeEventListener("abort", onAbort);
				if ("response" in result) resolvePrompt(result.response);
				else rejectPrompt(result.error);
			}
		};
		const onAbort = () => {
			this.cancelPrompt(inflight);
		};
		this.inflights.push(inflight);
		signal.addEventListener("abort", onAbort, { once: true });
		try {
			const sendRes = await this.aap.send({
				session_id: this.id,
				client_msg_id: clientMsgId,
				parts,
				delivery: "auto"
			});
			if (sendRes.outcome === "started" || sendRes.outcome === "steered") inflight.turnId = sendRes.turn_id;
			else inflight.queueId = sendRes.queue_id;
			this.tryResolveExistingTurn(inflight);
		} catch (error) {
			if (!inflight.settled) {
				inflight.settled = true;
				inflight.settle({ error: aapErrorToRequestError(error) });
			}
		}
		return inflight.promise;
	}
	async steer(blocks) {
		if (this.closedFlag) throw RequestError.invalidParams(void 0, "会话已关闭。");
		if (this.view?.session.status !== "running") return { outcome: "promptRequired" };
		const parts = await materializeAcpPrompt(blocks, { ensureTempDir: () => this.ensureTempDir() });
		const clientMsgId = randomUUID();
		this.rememberOwnMsgId(clientMsgId);
		try {
			await this.aap.send({
				session_id: this.id,
				client_msg_id: clientMsgId,
				parts,
				delivery: "steer"
			});
			return { outcome: "injected" };
		} catch (error) {
			if (error instanceof AapError && error.code === "invalid_argument" && /idle|not running/iu.test(error.message)) return { outcome: "promptRequired" };
			throw aapErrorToRequestError(error);
		}
	}
	async cancel() {
		if (this.closedFlag) return;
		const pending = [...this.inflights];
		for (const inflight of pending) await this.cancelPrompt(inflight);
		if (pending.length === 0) await this.aap.interrupt(this.id).catch(() => void 0);
	}
	async setConfig(configId, rawValue) {
		if (this.closedFlag || !this.view) throw RequestError.invalidParams(void 0, "会话已关闭。");
		const selection = this.view.session.selections.find((item) => item.id === configId);
		if (!selection) throw RequestError.invalidParams(void 0, `未知的配置项：${configId}`);
		const value = acpValueToAapSelectionValue(selection, rawValue);
		try {
			const { selections } = await this.aap.setSelections(this.id, { [configId]: value });
			this.view = {
				...this.view,
				session: {
					...this.view.session,
					selections
				}
			};
			const next = this.configOptions();
			this.lastConfigJson = JSON.stringify(next);
			return next;
		} catch (error) {
			throw aapErrorToRequestError(error);
		}
	}
	/**
	* Release the local ACP view without calling `aap.interrupt`:
	* per AAP Invariant #7, detaching/closing a watcher never aborts background Connector turns.
	*/
	async close() {
		if (this.closedFlag) return;
		this.closedFlag = true;
		this.watchAbort?.abort();
		this.watchAbort = void 0;
		for (const controller of this.activeInteractions.values()) controller.abort();
		this.activeInteractions.clear();
		for (const inflight of [...this.inflights]) if (!inflight.settled) {
			inflight.settled = true;
			inflight.settle({ response: { stopReason: "cancelled" } });
		}
		if (this.tempDirPath) {
			const dir = this.tempDirPath;
			this.tempDirPath = void 0;
			await rm(dir, {
				recursive: true,
				force: true
			}).catch(() => void 0);
		}
	}
};
// src/aap-acp/connection.ts
/**
* One ACP v1 server connection backed by an AAP v0.1 `AapClient`.
* Adapts a Connector-hosted agent (`pi`, `claude`, `codex`, etc.) so any
* ACP client can create, list, load, prompt, steer, fork,
* rename, and delete sessions over stdio.
*/
const LIST_PAGE = 100;
const PARSE_ERROR$1 = {
	jsonrpc: "2.0",
	id: null,
	error: {
		code: -32700,
		message: "Parse error"
	}
};
const INVALID_REQUEST = {
	jsonrpc: "2.0",
	id: null,
	error: {
		code: -32600,
		message: "Invalid Request"
	}
};
function record(value) {
	return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
async function directory(cwd) {
	if (typeof cwd !== "string" || !isAbsolute(cwd)) throw RequestError.invalidParams(void 0, "cwd 必须是绝对路径。");
	try {
		const path = await realpath(cwd);
		if ((await stat(path)).isDirectory()) return path;
	} catch {}
	throw RequestError.invalidParams(void 0, `工作目录不存在或不是目录：${cwd}`);
}
async function canonical(path) {
	const real = await realpath(path).catch(() => resolve(path));
	return process.platform === "win32" ? real.toLowerCase() : real;
}
function steeringParams(raw) {
	const params = record(raw);
	if (typeof params.sessionId !== "string" || !Array.isArray(params.prompt)) throw RequestError.invalidParams(void 0, "插话需要 sessionId 和 prompt。");
	return {
		sessionId: params.sessionId,
		prompt: params.prompt
	};
}
/**
* Create a line-delimited JSON-RPC ACP `Stream` over Node `Readable` / `Writable` streams.
* Handles backpressure and emits JSON-RPC parse/invalid-request errors on malformed lines.
*/
function createStdioAcpStream(input, output) {
	const writeLine = async (line) => {
		if (!output.write(line)) await once(output, "drain");
	};
	const lines = createInterface({
		input,
		crlfDelay: Infinity
	});
	const iterator = lines[Symbol.asyncIterator]();
	return {
		readable: new ReadableStream({
			async pull(controller) {
				for (;;) {
					const next = await iterator.next();
					if (next.done) {
						controller.close();
						return;
					}
					const line = next.value;
					if (!line.trim()) continue;
					let message;
					try {
						message = JSON.parse(line);
					} catch {
						await writeLine(`${JSON.stringify(PARSE_ERROR$1)}\n`).catch(() => void 0);
						continue;
					}
					if (message === null || typeof message !== "object" || Array.isArray(message)) {
						await writeLine(`${JSON.stringify(INVALID_REQUEST)}\n`).catch(() => void 0);
						continue;
					}
					controller.enqueue(message);
					return;
				}
			},
			cancel() {
				lines.close();
			}
		}),
		writable: new WritableStream({
			async write(message) {
				await writeLine(`${JSON.stringify(message)}\n`);
			},
			close() {
				lines.close();
			},
			abort() {
				lines.close();
			}
		})
	};
}
var AapAcpConnection = class {
	aap;
	options;
	sessions = /* @__PURE__ */ new Map();
	log;
	capabilities = {};
	connection;
	closing;
	constructor(aap, options) {
		this.aap = aap;
		this.options = options;
		this.log = options.log ?? silentLog;
	}
	get elicitation() {
		return Boolean(this.capabilities.elicitation?.form);
	}
	get booleanOptions() {
		return Boolean(record(record(record(this.capabilities).session).configOptions).boolean);
	}
	async serve(stream) {
		const guard = (op) => op().catch((error) => {
			throw aapErrorToRequestError(error);
		});
		const connection = agent({ name: `agents-anywhere-${this.options.agentId}` }).onRequest(methods.agent.initialize, ({ params }) => guard(() => this.initialize(params.clientCapabilities, params.clientInfo))).onRequest(methods.agent.authenticate, async () => ({})).onRequest(methods.agent.session.new, ({ params }) => guard(() => this.newSession(params.cwd, params.mcpServers))).onRequest(methods.agent.session.load, ({ params }) => guard(async () => ({ configOptions: await this.open(params.sessionId, params.cwd, params.mcpServers, true) }))).onRequest(methods.agent.session.resume, ({ params }) => guard(async () => ({ configOptions: await this.open(params.sessionId, params.cwd, params.mcpServers, false) }))).onRequest(methods.agent.session.list, ({ params, signal }) => guard(() => this.list(params.cwd, params.cursor, signal))).onRequest(SET_SESSION_TITLE, parseSessionTitle, ({ params }) => guard(() => this.setTitle(params.sessionId, params.title))).onRequest(methods.agent.session.close, ({ params }) => guard(async () => {
			await this.closeSession(params.sessionId);
			return {};
		})).onRequest(methods.agent.session.delete, ({ params }) => guard(async () => {
			await this.deleteSession(params.sessionId);
			return {};
		})).onRequest(methods.agent.session.fork, ({ params }) => guard(() => this.fork(params.sessionId, params.cwd, params.mcpServers))).onRequest(methods.agent.session.setConfigOption, ({ params }) => guard(async () => ({ configOptions: await this.session(params.sessionId).setConfig(params.configId, params.value) }))).onRequest(methods.agent.session.prompt, ({ params, signal }) => guard(() => this.session(params.sessionId).prompt(params.prompt, signal))).onRequest("_session/steering", steeringParams, ({ params }) => guard(() => this.session(params.sessionId).steer(params.prompt))).onNotification(methods.agent.session.cancel, ({ params }) => {
			this.sessions.get(params.sessionId)?.cancel().catch((error) => this.log.debug("aap-acp: cancel failed", error));
		}).connect(stream);
		this.connection = connection;
		try {
			await connection.closed;
		} catch (error) {
			this.log.debug("aap-acp: ACP connection closed with an error", error);
		}
		await this.close();
	}
	ensureOpen() {
		if (this.closing) throw RequestError.internalError(void 0, "ACP 连接已关闭。");
	}
	async initialize(capabilities, _clientInfo) {
		this.capabilities = capabilities ?? {};
		const [{ agents }, inspected] = await Promise.all([this.aap.getAgents().catch(() => ({ agents: [] })), this.aap.inspectContext({ agent: this.options.agentId }).catch(() => void 0)]);
		const descriptor = agents.find((item) => item.id === this.options.agentId);
		const image = inspected ? isCapabilityAvailable(inspected.capabilities.input_image) : true;
		const audio = inspected ? isCapabilityAvailable(inspected.capabilities.input_audio) : false;
		const promptQueueing = inspected ? isCapabilityAvailable(inspected.capabilities.queue) : true;
		const steering = inspected ? isCapabilityAvailable(inspected.capabilities.steer) : true;
		return {
			protocolVersion: PROTOCOL_VERSION,
			agentInfo: {
				name: `agents-anywhere-${this.options.agentId}`,
				title: descriptor?.title ?? this.options.agentId,
				version: descriptor?.version ?? this.options.version
			},
			agentCapabilities: {
				loadSession: true,
				promptCapabilities: {
					image,
					audio,
					embeddedContext: true
				},
				mcpCapabilities: {
					http: false,
					sse: false
				},
				sessionCapabilities: {
					list: {},
					resume: {},
					close: {},
					delete: {},
					fork: {},
					title: {}
				},
				...promptQueueing ? { _meta: { claudeCode: { promptQueueing: true } } } : {}
			},
			authMethods: [],
			...steering ? { _meta: { steering: { supported: true } } } : {}
		};
	}
	noteIgnoredMcp(mcpServers) {
		if (Array.isArray(mcpServers) && mcpServers.length > 0) this.log.debug(`aap-acp: ignoring ${mcpServers.length} client MCP server declaration(s) over AAP`);
	}
	async newSession(cwd, mcpServers) {
		const path = await directory(cwd);
		this.noteIgnoredMcp(mcpServers);
		this.ensureOpen();
		const session = new AapAcpSession((await this.aap.createSession({
			agent: this.options.agentId,
			cwd: path
		})).session.id, path, this.aap, this, this.log);
		this.sessions.set(session.id, session);
		try {
			const configOptions = await session.open(false);
			session.scheduleInitialSync();
			return {
				sessionId: session.id,
				configOptions
			};
		} catch (error) {
			if (this.sessions.get(session.id) === session) this.sessions.delete(session.id);
			await session.close();
			throw error;
		}
	}
	async open(sessionId, cwd, mcpServers, replay) {
		const path = await directory(cwd);
		this.noteIgnoredMcp(mcpServers);
		await this.closeSession(sessionId);
		this.ensureOpen();
		const session = new AapAcpSession(sessionId, path, this.aap, this, this.log);
		this.sessions.set(sessionId, session);
		try {
			const configOptions = await session.open(replay);
			session.scheduleInitialSync();
			return configOptions;
		} catch (error) {
			if (this.sessions.get(sessionId) === session) this.sessions.delete(sessionId);
			await session.close();
			throw error;
		}
	}
	session(id) {
		const session = this.sessions.get(id);
		if (!session || session.closed) throw RequestError.invalidParams(void 0, `未知的会话：${id}`);
		return session;
	}
	async list(cwd, cursor, signal) {
		let filter;
		if (cwd !== void 0 && cwd !== null) {
			if (typeof cwd !== "string" || !isAbsolute(cwd)) throw RequestError.invalidParams(void 0, "cwd 必须是绝对路径。");
			filter = await canonical(cwd);
		}
		const res = await this.aap.getSessions({
			agent: this.options.agentId,
			...filter ? { cwd: filter } : {},
			...typeof cursor === "string" && cursor ? { cursor } : {},
			limit: LIST_PAGE
		}, { signal });
		return {
			sessions: res.sessions.map((item) => ({
				sessionId: item.id,
				cwd: item.cwd ?? filter ?? process.cwd(),
				updatedAt: item.updated_at,
				...item.title ? { title: item.title } : {}
			})),
			...res.next_cursor ? { nextCursor: res.next_cursor } : {}
		};
	}
	async setTitle(sessionId, title) {
		this.ensureOpen();
		const { session } = await this.aap.renameSession(sessionId, title);
		return { title: session.title };
	}
	async closeSession(sessionId) {
		const session = this.sessions.get(sessionId);
		this.sessions.delete(sessionId);
		await session?.close();
	}
	async deleteSession(sessionId) {
		await this.closeSession(sessionId);
		await this.aap.deleteSession(sessionId);
	}
	async fork(sessionId, cwd, mcpServers) {
		const path = await directory(cwd);
		this.noteIgnoredMcp(mcpServers);
		this.ensureOpen();
		const { session: forked } = await this.aap.forkSession({ session_id: sessionId });
		const configOptions = await this.open(forked.id, path, void 0, false);
		return {
			sessionId: forked.id,
			configOptions
		};
	}
	async update(sessionId, update) {
		if (!this.connection) return;
		await this.connection.client.notify(methods.client.session.update, {
			sessionId,
			update
		});
	}
	async requestPermission(params, signal) {
		if (!this.connection) throw new Error("ACP connection is closed");
		return record(await this.connection.client.request(methods.client.session.requestPermission, params, { cancellationSignal: signal }));
	}
	async elicit(params, signal) {
		if (!this.connection) throw new Error("ACP connection is closed");
		return record(await this.connection.client.request(methods.client.elicitation.create, params, { cancellationSignal: signal }));
	}
	close() {
		return this.closing ??= (async () => {
			const sessions = [...this.sessions.values()];
			this.sessions.clear();
			await Promise.allSettled(sessions.map((session) => session.close()));
			this.connection?.close();
		})();
	}
};
// src/stdio-protocol.ts
/**
* Protocol selection and first-frame detection for the stdio launcher.
*
* Both ACP (JSON-RPC 2.0) and AAP v0.1 (6-frame NDJSON) are client-speaks-first
* newline-delimited JSON protocols with disjoint client frame shapes:
* - AAP client frames carry `t: "req" | "sub" | "cancel"` (no `jsonrpc` field).
* - ACP client frames carry `jsonrpc: "2.0"`.
*
* In `auto` mode the launcher peeks at the first non-empty line, selects the
* matching protocol, and replays all buffered bytes losslessly into a
* PassThrough stream piped from the original input.
*/
const AAP_CLIENT_FRAME_TYPES = /* @__PURE__ */ new Set([
	"req",
	"sub",
	"cancel"
]);
/**
* Identify whether the first non-empty NDJSON line belongs to AAP v0.1 or ACP.
* Unparseable or unrecognized lines fall back to ACP so JSON-RPC error replies
* stay consistent with existing ACP clients.
*/
function detectStdioProtocol(firstLine) {
	let parsed;
	try {
		parsed = JSON.parse(firstLine);
	} catch {
		return "acp";
	}
	if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return "acp";
	const frame = parsed;
	if (frame.jsonrpc === "2.0") return "acp";
	if (typeof frame.t === "string" && AAP_CLIENT_FRAME_TYPES.has(frame.t)) return "aap";
	return "acp";
}
/**
* Read from `input` until the first non-empty line arrives (or EOF / abort),
* detect whether it is AAP or ACP, and return a lossless replay stream starting
* at that line followed by all remaining bytes from `input`.
*
* Returns `undefined` when `input` reaches EOF with no non-empty line or when
* `signal` aborts before a line arrives.
*/
function peekStdioProtocol(input, signal) {
	if (signal?.aborted) return Promise.resolve(void 0);
	return new Promise((resolve, reject) => {
		let settled = false;
		let pending = Buffer.alloc(0);
		const detach = () => {
			input.off("data", onData);
			input.off("end", onEnd);
			input.off("error", onError);
			signal?.removeEventListener("abort", onAbort);
		};
		const finish = (result) => {
			if (settled) return;
			settled = true;
			detach();
			resolve(result);
		};
		const onAbort = () => {
			input.pause();
			finish(void 0);
		};
		const onError = (error) => {
			if (settled) return;
			settled = true;
			detach();
			reject(error);
		};
		const onData = (chunk) => {
			if (settled) return;
			const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
			pending = pending.length === 0 ? bytes : Buffer.concat([pending, bytes]);
			for (;;) {
				const nl = pending.indexOf(10);
				if (nl === -1) return;
				const line = pending.subarray(0, nl).toString("utf8").replace(/\r$/u, "");
				if (line.trim().length === 0) {
					pending = pending.subarray(nl + 1);
					continue;
				}
				const protocol = detectStdioProtocol(line);
				detach();
				input.pause();
				const replay = new PassThrough();
				const onInputError = (error) => {
					replay.destroy(error instanceof Error ? error : new Error(String(error)));
				};
				replay.write(pending);
				input.on("error", onInputError);
				input.pipe(replay);
				settled = true;
				resolve({
					protocol,
					stream: replay,
					stop() {
						input.off("error", onInputError);
						input.unpipe(replay);
						input.pause();
						if (!replay.destroyed) replay.destroy();
					}
				});
				return;
			}
		};
		const onEnd = () => {
			if (settled) return;
			const line = pending.toString("utf8").replace(/\r$/u, "");
			if (line.trim().length === 0) {
				finish(void 0);
				return;
			}
			const protocol = detectStdioProtocol(line);
			const replay = new PassThrough();
			replay.end(Buffer.concat([pending, Buffer.from("\n")]));
			finish({
				protocol,
				stream: replay,
				stop() {
					if (!replay.destroyed) replay.destroy();
				}
			});
		};
		signal?.addEventListener("abort", onAbort, { once: true });
		input.on("data", onData);
		input.on("end", onEnd);
		input.on("error", onError);
	});
}
// src/stdio.ts
/**
* stdio ⇄ MeshCall Router bridge for ACP and AAP v0.1 applications, scripts and automation tools.
*
* A client starts this script and speaks either ACP JSON-RPC or AAP v0.1 NDJSON on
* its stdin/stdout. The script reaches a running DSH that loaded the plugin through
* its local MeshCall Router (`client.ts`) and forwards messages in both directions.
* Stdout carries protocol messages only; diagnostics go to stderr.
*/
const PLUGIN = "@agents-anywhere/dsh-agent-bridge";
const DEFAULT_START_TIMEOUT = 90;
const USAGE = `用法：dsh-agent-bridge [选项]

通过 stdio 将 ACP 或 AAP v0.1 应用、脚本和自动化工具连接到 DeepSeek Harness，
或通过内置 Agents Anywhere Connector 连接本机其他 Agent（如 pi、claude、codex）。
DSH 需要已启用插件 ${PLUGIN}。DSH 未运行时，
根据面板的默认启动配置自动启动（桌面端或 CLI Web UI）；官方应用在 Windows 与 macOS 上
默认隐藏窗口启动。

选项：
  --protocol <auto|acp|aap>  选择 stdio 协议：auto（默认，按首帧自动识别 ACP / AAP）、acp 或 aap
  --agent <id>               通过 Connector 连接指定的本机 Agent（如 pi、claude、codex）
  --list-agents              列出 Connector 发现的本机 Agent
  --connector-data-dir <目录> 指定 Connector 数据目录（默认 ~/.agents-anywhere/connector-v3）
  --no-enable                连接 --agent 时不自动启用已禁用的 Agent
  --app <应用>               固定应用：next、beta、official、cli 或面板中的应用 ID
  --instance <id>        连接指定的 DSH 实例（实例 ID 或其前缀）
  --list                 列出可以连接的 DSH 实例
  --check                只检查连接，打印实例信息后退出
  --ensure-started       确保 DSH 已启动并就绪（按面板配置自动启动），打印实例信息后退出
  --no-start             DSH 没有运行时直接报错，不启动它
  --start-timeout <秒>   启动 DSH 后最多等待多少秒（默认 ${DEFAULT_START_TIMEOUT}）
  --home <目录>          读取其他位置的实例记录（默认 ~/.agents-anywhere/dsh-agent-bridge）
  --version              显示插件版本
  -h, --help             显示帮助
`;
/** The plugin version, as `--version` prints it; the package resolves itself. */
function version() {
	try {
		return String(createRequire(import.meta.url)(`${PLUGIN}/package.json`).version);
	} catch {
		return "0.0.0";
	}
}
function fail(message) {
	process.stderr.write(`dsh-agent-bridge: ${message}\n`);
	process.exit(1);
}
function parseArgs(argv) {
	const options = {
		home: defaultHome(),
		listAgents: false,
		connectorDataDir: defaultConnectorDataDir(),
		autoEnable: true,
		protocol: "auto",
		check: false,
		ensureStarted: false,
		list: false,
		start: true,
		startTimeout: DEFAULT_START_TIMEOUT
	};
	for (let index = 0; index < argv.length; index++) {
		const argument = argv[index];
		const value = () => {
			const next = argv[++index];
			if (next === void 0 || next.startsWith("--")) fail(`${argument} 需要一个参数`);
			return next;
		};
		if (argument === "-h" || argument === "--help") {
			process.stdout.write(USAGE);
			process.exit(0);
		} else if (argument === "--version") {
			process.stdout.write(`${version()}\n`);
			process.exit(0);
		} else if (argument === "--protocol") {
			const mode = value().toLowerCase();
			if (mode !== "auto" && mode !== "acp" && mode !== "aap") fail(`未知协议 ${mode}，仅支持 auto、acp 或 aap`);
			options.protocol = mode;
		} else if (argument === "--agent") options.agent = value();
		else if (argument === "--list-agents") options.listAgents = true;
		else if (argument === "--connector-data-dir") options.connectorDataDir = value();
		else if (argument === "--no-enable") options.autoEnable = false;
		else if (argument === "--check") options.check = true;
		else if (argument === "--ensure-started") options.ensureStarted = true;
		else if (argument === "--list") options.list = true;
		else if (argument === "--no-start") options.start = false;
		else if (argument === "--start-timeout") {
			const seconds = Number(value());
			if (!Number.isFinite(seconds) || seconds <= 0) fail("--start-timeout 需要一个正数（秒）");
			options.startTimeout = seconds;
		} else if (argument === "--app") options.app = value();
		else if (argument === "--instance") options.instance = value();
		else if (argument === "--home") options.home = value();
		else fail(`未知选项 ${argument}，运行 --help 查看用法`);
	}
	return options;
}
const logger = new class StderrLogger {
	verbose;
	context;
	constructor(verbose, context = {}) {
		this.verbose = verbose;
		this.context = context;
	}
	bind(context) {
		return new StderrLogger(this.verbose, {
			...this.context,
			...context
		});
	}
	log(level, message, ...args) {
		if (!this.verbose && level !== "error") return;
		process.stderr.write(`dsh-agent-bridge [${level}] ${message} ${args.map((arg) => arg instanceof Error ? arg.message : JSON.stringify(arg)).join(" ")}\n`);
	}
	debug(message, ...args) {
		this.log("debug", message, ...args);
	}
	info(message, ...args) {
		this.log("info", message, ...args);
	}
	warning(message, ...args) {
		this.log("warning", message, ...args);
	}
	error(message, ...args) {
		this.log("error", message, ...args);
	}
}(Boolean(process.env.DSH_AGENT_BRIDGE_DEBUG));
const debugEnabled = Boolean(process.env.DSH_AGENT_BRIDGE_DEBUG);
const bridgeLog = {
	debug(message, error) {
		if (debugEnabled) process.stderr.write(`dsh-agent-bridge [debug] ${message}${error === void 0 ? "" : `: ${describe(error)}`}\n`);
	},
	info(message, error) {
		if (debugEnabled) process.stderr.write(`dsh-agent-bridge [info] ${message}${error === void 0 ? "" : `: ${describe(error)}`}\n`);
	},
	warn(message, error) {
		process.stderr.write(`dsh-agent-bridge [warn] ${message}${error === void 0 ? "" : `: ${describe(error)}`}\n`);
	},
	error(message, error) {
		process.stderr.write(`dsh-agent-bridge [error] ${message}${error === void 0 ? "" : `: ${describe(error)}`}\n`);
	}
};
process.on("unhandledRejection", (reason) => {
	process.stderr.write(`dsh-agent-bridge: 忽略了一个未处理的异步错误：${reason instanceof Error ? reason.message : String(reason)}\n`);
});
function errorText(error) {
	return error instanceof Error ? error.message : String(error);
}
async function reachableInstances(home) {
	const records = await listInstances({ home });
	if (records.length === 0) return [];
	const checks = await Promise.all(records.map((record) => isEndpointReachable(record.router_url)));
	return records.filter((_, index) => checks[index]);
}
async function isStartableConnectError(error, home) {
	if (!(error instanceof DshBridgeError)) return false;
	if (error.code === "no-instance") return true;
	if (error.code === "unreachable") return (await reachableInstances(home)).length === 0;
	return false;
}
/** The newest live instance that answers and matches; the reason in Chinese when there is none. */
async function connect(options, signal) {
	const [settings, apps] = await Promise.all([readStartup(options.home), applications(options.home)]);
	const target = selectApplication(apps, options.app, settings.defaultApp);
	const scoped = target ? settings.applications?.[target.id] : void 0;
	if (!process.argv.includes("--start-timeout")) options.startTimeout = settings.timeoutSeconds;
	const route = target && scoped?.mode === "cli" ? {
		...target,
		dshHome: scoped.dshHome,
		profileDirectory: await realpath(join(scoped.dshHome, "profiles", scoped.profile)),
		id: applicationId(target.launcher.runtime, scoped.dshHome, await realpath(join(scoped.dshHome, "profiles", scoped.profile)))
	} : target;
	let strict = Boolean(options.app);
	let profileDirectory;
	const attempt = () => connectDsh({
		home: options.home,
		peerId: `dsh-agent-bridge-stdio-${process.pid}`,
		logger,
		...route && !profileDirectory ? {
			application: route,
			strictApplication: strict
		} : {},
		...options.instance === void 0 ? {} : { instance: options.instance },
		...profileDirectory ? { profileDirectory } : {}
	});
	try {
		return await attempt();
	} catch (error) {
		if (!options.start || options.check || options.instance !== void 0 || !settings.enabled || !await isStartableConnectError(error, options.home)) failConnect(error, options);
	}
	return withStartupLock(options.home, options.startTimeout * 1e3, async () => {
		try {
			return await attempt();
		} catch (error) {
			if (!await isStartableConnectError(error, options.home)) throw error;
		}
		const live = await reachableInstances(options.home);
		const runningApps = live.length > 0 ? [] : await runningApplications(apps);
		if (live.length || runningApps.length) {
			const names = [...new Set((runningApps.length ? runningApps.map((a) => a.name) : live.map((r) => r.application?.name)).filter((name) => Boolean(name)))];
			process.stderr.write(names.length ? `dsh-agent-bridge: DSH（${names.join("、")}）已运行，等待目标插件就绪；不会启动第二个应用。\n` : "dsh-agent-bridge: DSH 已运行，等待目标插件就绪；不会启动第二个应用。\n");
			let queryFailures = 0;
			const stillRunning = async () => {
				if ((await reachableInstances(options.home)).length) return true;
				try {
					const matches = await runningApplications(apps);
					queryFailures = 0;
					return matches.length > 0;
				} catch {
					return ++queryFailures < 3;
				}
			};
			const connection = await waitWhileRunning(attempt, (error) => error instanceof DshBridgeError, stillRunning, {
				timeoutMs: options.startTimeout * 1e3,
				watchDir: endpointsDirectory(options.home),
				...signal ? { signal } : {}
			});
			if (connection) return connection;
			process.stderr.write("dsh-agent-bridge: 运行中的 DSH 已退出，改为启动。\n");
		}
		if (settings.mode === "cli" && !scoped) throw new Error("Please select and save the startup application in the Bridge panel again");
		if (!target && settings.defaultApp) throw new Error("默认应用已不可用，请打开另一个 DSH 并在插件面板选择默认应用。");
		let cliWeb = target?.kind === "cli" ? settings.cliWeb?.[target.id] : void 0;
		const hasCustomCliCommand = Boolean(cliWeb?.command);
		if (!hasCustomCliCommand && cliWeb?.port && cliWeb.port > 0) {
			if (await probeListenPort(cliWeb.port, cliWeb.host || "127.0.0.1") === "busy") {
				process.stderr.write(`dsh-agent-bridge: 配置的 Web 端口 ${cliWeb.port} 已被占用，已自动改用随机端口。\n`);
				cliWeb = {
					...cliWeb,
					port: 0
				};
			}
		}
		const launch = target ? scoped?.mode === "cli" ? await cliLaunch(target.launcher.runtime, process.platform, scoped.dshHome, scoped.profile) : applicationLaunch(target, process.platform, process.env, cliWeb) : desktopLaunch(process.execPath, process.platform, Boolean(process.versions.electron));
		if (!launch) throw new Error("没有找到正在运行的 DSH。请打开 DSH 并启用 Agent Bridge 插件。");
		strict = Boolean(target) && !hasCustomCliCommand;
		if (target && scoped?.mode === "cli") profileDirectory = await realpath(join(scoped.dshHome, "profiles", scoped.profile));
		if (target && !applicationSupportsBackground(target) && scoped?.mode !== "cli" && !launch.hiddenStart && !launch.inspectorHiddenStart) process.stderr.write(`dsh-agent-bridge: ${launch.name} 启动时可能显示窗口。\n`);
		return startAndConnect(options, launch, apps, attempt, signal);
	}, "startup.lock", void 0, signal);
}
/** Start DSH Desktop in the background and connect once the plugin in it is ready. */
async function startAndConnect(options, launch, apps, attempt, signal) {
	const record = (ok, message) => writePrivateJson(options.home, "last-start.json", {
		at: (/* @__PURE__ */ new Date()).toISOString(),
		ok,
		message
	}).catch(() => {});
	process.stderr.write(`dsh-agent-bridge: 没有正在运行的 DSH，正在后台启动 ${launch.name}，最多等待 ${options.startTimeout} 秒…\n`);
	let started;
	try {
		started = await startDesktop(launch);
	} catch (error) {
		await record(false, `Cannot start ${launch.name}: ${errorText(error)}`);
		throw new Error(`无法启动 ${launch.name}：${errorText(error)}。请手动打开 DSH，并在 DSH 中启用插件 ${PLUGIN}。`);
	}
	if (started.notHidden !== void 0) process.stderr.write(`dsh-agent-bridge: 无法隐藏启动 ${launch.name}（${started.notHidden}），应用可能显示窗口。\n`);
	let exited;
	let onExit;
	const child = !launch.waitForExit ? started.child : void 0;
	if (child) {
		if (typeof child.exitCode === "number" || typeof child.signalCode === "string") exited = {
			at: Date.now(),
			code: child.exitCode,
			signal: child.signalCode
		};
		else {
			onExit = (code, exitSignal) => {
				exited = {
					at: Date.now(),
					code,
					signal: exitSignal
				};
			};
			child.once("exit", onExit);
		}
	}
	try {
		const connection = child ? await waitWhileRunning(attempt, (error) => error instanceof DshBridgeError, async () => {
			if (!exited) return true;
			if (exited.code === 0 && exited.signal === null && Date.now() - exited.at < 1e3) return true;
			return (await reachableInstances(options.home)).length > 0 || (await runningApplications(apps).catch(() => [])).length > 0;
		}, {
			timeoutMs: options.startTimeout * 1e3,
			checkMs: 500,
			watchDir: endpointsDirectory(options.home),
			...signal ? { signal } : {}
		}) : await waitForDsh(attempt, (error) => error instanceof DshBridgeError, {
			timeoutMs: options.startTimeout * 1e3,
			watchDir: endpointsDirectory(options.home),
			...signal ? { signal } : {}
		});
		if (!connection) {
			const reason = exited?.signal ? `信号 ${exited.signal}` : `退出码 ${exited?.code ?? "未知"}`;
			await record(false, `${launch.name}: Exited early (${reason})`);
			throw new Error(`${launch.name} 启动后提前退出（${reason}），未能就绪。请手动打开 ${launch.name} 查看并确认已启用插件 ${PLUGIN}。`);
		}
		await record(true, `${launch.name}: Bridge connected`);
		return connection;
	} catch (error) {
		if ((launch.killOnFailure || launch.environment?.ELECTRON_RUN_AS_NODE === "1") && started.child) await terminateProcessTree(started.child);
		if (signal?.aborted) throw error;
		if (error instanceof Error && /提前退出/u.test(error.message)) throw error;
		await record(false, `${launch.name}: Bridge did not become ready within ${options.startTimeout}s`);
		if (error instanceof DshBridgeError && error.code === "no-instance") throw new Error(`已启动 ${launch.name}，但 ${options.startTimeout} 秒内没有等到插件就绪。请打开 ${launch.name} 查看：当前 Profile 需要启用插件 ${PLUGIN}；DSH 正在首次设置、恢复或升级时，请先完成。`);
		throw new Error(`无法连接 ${launch.name}：${errorText(error)}`);
	} finally {
		if (child && onExit) child.off("exit", onExit);
	}
}
function failConnect(error, options) {
	if (!(error instanceof DshBridgeError)) fail(`无法连接 DSH：${errorText(error)}`);
	if (error.code === "no-instance") fail(options.instance === void 0 ? `没有找到正在运行的 DSH。请启动 DSH，并在 DSH 中启用插件 ${PLUGIN}。` : `没有找到实例 ${options.instance}，运行 --list 查看可以连接的实例。`);
	const last = error.failures.at(-1);
	fail(`无法连接 DSH：${last?.reason === "mismatched" ? `实例 ${last.instanceId} 身份不匹配，已跳过` : errorText(last?.error ?? error)}`);
}
async function list(options) {
	const records = await listInstances({ home: options.home });
	if (!records.length) {
		process.stdout.write("没有正在运行的 DSH 实例。\n");
		return;
	}
	for (const record of records) process.stdout.write(`${record.instance_id}  pid ${record.pid}  启动于 ${record.started_at}  DSH ${record.runtime_version ?? "未知"}  插件 ${record.bridge_version}  ${record.router_url}\n`);
}
async function write(line) {
	if (!process.stdout.write(line)) await once(process.stdout, "drain");
}
const PARSE_ERROR = {
	jsonrpc: "2.0",
	id: null,
	error: {
		code: -32700,
		message: "Parse error"
	}
};
/** Forward messages until either side ends. Resolves with the process exit code. */
async function forward(connection, input) {
	const call = connection.openAcpCall();
	let serverEnded = false;
	const output = (async () => {
		for await (const message of call) await write(`${JSON.stringify(message)}\n`);
	})().then(() => {
		serverEnded = true;
	}, (error) => {
		serverEnded = true;
		process.stderr.write(`dsh-agent-bridge: DSH 连接中断：${errorText(error)}\n`);
		throw error;
	});
	const lines = createInterface({
		input,
		crlfDelay: Infinity
	});
	output.finally(() => lines.close()).catch(() => void 0);
	try {
		for await (const line of lines) {
			if (serverEnded) break;
			if (!line.trim()) continue;
			let message;
			try {
				message = JSON.parse(line);
			} catch {
				await write(`${JSON.stringify(PARSE_ERROR)}\n`);
				continue;
			}
			if (message === null || typeof message !== "object" || Array.isArray(message)) {
				await write(`${JSON.stringify({
					jsonrpc: "2.0",
					id: null,
					error: {
						code: -32600,
						message: "Invalid Request"
					}
				})}\n`);
				continue;
			}
			await call.send(message);
		}
		if (!serverEnded) await call.closeSend();
	} catch (error) {
		if (!serverEnded) process.stderr.write(`dsh-agent-bridge: 发送失败：${errorText(error)}\n`);
	}
	try {
		await output;
		return 0;
	} catch {
		return 1;
	}
}
/** Adapt an `AapClient` into an `AapHandler` so stdio NDJSON frames proxy cleanly to DSH over MeshCall. */
function clientAsAapHandler(client) {
	return {
		getAgents: (_params, ctx) => client.getAgents(ctx),
		watchAgents: (_params, ctx) => client.watchAgents(ctx),
		authenticate: (params, ctx) => client.authenticate(params, ctx),
		inspectContext: (params, ctx) => client.inspectContext(params, ctx),
		getSessions: (params, ctx) => client.getSessions(params, ctx),
		watchSessions: (params, ctx) => client.watchSessions(params, ctx),
		getSession: (params, ctx) => client.getSession(params.session_id, ctx),
		createSession: (params, ctx) => client.createSession(params, ctx),
		renameSession: (params, ctx) => client.renameSession(params.session_id, params.title, ctx),
		deleteSession: (params, ctx) => client.deleteSession(params.session_id, ctx),
		forkSession: (params, ctx) => client.forkSession(params, ctx),
		rewindSession: (params, ctx) => client.rewindSession(params, ctx),
		runSessionAction: (params, ctx) => client.runSessionAction(params, ctx),
		getSnapshot: (params, ctx) => client.getSnapshot(params, ctx),
		getTimeline: (params, ctx) => client.getTimeline(params, ctx),
		watchSession: (params, ctx) => client.watchSession(params, ctx),
		send: (params, ctx) => client.send(params, ctx),
		cancelQueued: (params, ctx) => client.cancelQueued(params.session_id, params.queue_id, ctx),
		promoteQueued: (params, ctx) => client.promoteQueued(params, ctx),
		interrupt: (params, ctx) => client.interrupt(params.session_id, params.slot_id, ctx),
		setSelections: (params, ctx) => client.setSelections(params.session_id, params.values, ctx),
		runCommand: (params, ctx) => client.runCommand(params, ctx),
		interact: (params, ctx) => client.interact(params, ctx),
		getCommands: (params, ctx) => client.getCommands(params.session_id, ctx),
		getSlots: (params, ctx) => client.getSlots(params, ctx),
		watchSlots: (params, ctx) => client.watchSlots(params, ctx),
		getSlot: (params, ctx) => client.getSlot(params, ctx),
		watchSlot: (params, ctx) => client.watchSlot(params, ctx)
	};
}
async function serveAapClient(aapClient, input, onCleanup) {
	const peer = createNdjsonFramePeer(input, process.stdout);
	let resolveClosed;
	const closed = new Promise((resolve) => {
		resolveClosed = resolve;
	});
	peer.onClose(resolveClosed);
	const server = new MultiplexedFrameServer(peer, clientAsAapHandler(aapClient));
	onCleanup(async () => {
		await server.close().catch(() => void 0);
		await aapClient.close().catch(() => void 0);
	});
	await closed;
	await server.close().catch(() => void 0);
	await aapClient.close().catch(() => void 0);
	return 0;
}
/**
* Forward AAP v0.1 NDJSON frames on stdin/stdout to the running DSH over MeshCall.
* Closing stdin or cancelling a stream only detaches local watchers and never interrupts running DSH turns.
*/
async function forwardAap(connection, input, onCleanup) {
	if (!connection.info.aap) {
		process.stderr.write(`dsh-agent-bridge: 当前连接的 DSH 插件（${connection.info.bridgeVersion}）不支持 AAP 协议。\n`);
		return 1;
	}
	return serveAapClient(connection.openAapClient(), input, onCleanup);
}
async function connectToConnector(options) {
	const attempt = () => connectConnector({
		dataDir: options.connectorDataDir,
		peerId: `dsh-agent-bridge-connector-${process.pid}`,
		logger
	});
	try {
		return await attempt();
	} catch (error) {
		if (!options.start || options.check || !(error instanceof ConnectorConnectionError) || error.code !== "not-running") {
			if (error instanceof ConnectorConnectionError && error.code === "not-running") fail(`未检测到正在运行的 Agents Anywhere Connector（${options.connectorDataDir}）。请先启动 DSH（并在插件面板开启 Connector），或打开 Agents Anywhere Desktop。`);
			fail(`无法连接本机 Connector：${errorText(error)}`);
		}
	}
	await (await connect(options)).close().catch(() => void 0);
	const deadline = Date.now() + options.startTimeout * 1e3;
	for (;;) try {
		return await attempt();
	} catch {
		if (Date.now() >= deadline) fail(`已启动 DSH，但 ${options.startTimeout} 秒内未能连接本机 Connector（${options.connectorDataDir}）。请检查 DSH 插件面板中的 Connector 开关是否开启。`);
		await setTimeout(500);
	}
}
async function runListAgents(options) {
	const conn = await connectToConnector(options);
	try {
		const agents = await conn.listAgents();
		if (agents.length === 0) {
			process.stdout.write("Connector 未报告任何 Agent。\n");
			return;
		}
		for (const agent of agents) {
			const installLabel = agent.installed ? "已安装" : "未安装";
			const ver = agent.version ? ` v${agent.version}` : "";
			process.stdout.write(`${agent.agentId}\t${agent.name}\t${installLabel}\t${agent.status}\t${agent.protocol}${ver}\n`);
		}
	} finally {
		await conn.close().catch(() => void 0);
	}
}
async function serveConnectorAcp(conn, agentId, input, onCleanup) {
	const aapClient = conn.openAapClient();
	const acp = new AapAcpConnection(aapClient, {
		agentId,
		version: version(),
		log: bridgeLog
	});
	onCleanup(async () => {
		await acp.close().catch(() => void 0);
		await aapClient.close().catch(() => void 0);
	});
	await acp.serve(createStdioAcpStream(input, process.stdout));
	await aapClient.close().catch(() => void 0);
	return 0;
}
async function runConnectorAgent(options) {
	const agentId = options.agent;
	const conn = await connectToConnector(options);
	const closeConn = () => conn.close().catch(() => void 0);
	if (options.check) {
		try {
			const agent = (await conn.listAgents()).find((item) => item.agentId === agentId);
			if (!agent) fail(`Connector 中未找到 Agent "${agentId}"。运行 --list-agents 查看可用 Agent。`);
			process.stdout.write(`${JSON.stringify({
				connectorVersion: conn.connectorVersion,
				instanceId: conn.instanceId,
				routerUrl: conn.routerUrl,
				dataDir: conn.dataDir,
				agent
			}, null, 2)}\n`);
		} finally {
			await closeConn();
		}
		return;
	}
	try {
		await ensureAgentReady(conn, agentId, { autoEnable: options.autoEnable });
	} catch (error) {
		await closeConn();
		fail(errorText(error));
	}
	let cleanup;
	let stopReplay;
	const peekAbort = new AbortController();
	const stop = () => {
		peekAbort.abort();
		stopReplay?.();
		(async () => {
			await cleanup?.().catch(() => void 0);
			await closeConn();
		})().finally(() => process.exit(0));
	};
	process.once("SIGINT", stop);
	process.once("SIGTERM", stop);
	let code = 0;
	if (options.protocol === "aap") code = await serveAapClient(conn.openAapClient(), process.stdin, (fn) => {
		cleanup = fn;
	});
	else if (options.protocol === "acp") code = await serveConnectorAcp(conn, agentId, process.stdin, (fn) => {
		cleanup = fn;
	});
	else {
		const detected = await peekStdioProtocol(process.stdin, peekAbort.signal);
		if (detected) {
			stopReplay = detected.stop;
			try {
				code = detected.protocol === "aap" ? await serveAapClient(conn.openAapClient(), detected.stream, (fn) => {
					cleanup = fn;
				}) : await serveConnectorAcp(conn, agentId, detected.stream, (fn) => {
					cleanup = fn;
				});
			} finally {
				detected.stop();
			}
		}
	}
	await closeConn();
	process.exit(code);
}
async function main() {
	const options = parseArgs(process.argv.slice(2));
	if (options.listAgents) {
		await runListAgents(options);
		return;
	}
	if (options.agent) {
		await runConnectorAgent(options);
		return;
	}
	if (options.list) {
		await list(options);
		return;
	}
	const connectAbort = new AbortController();
	const onConnectSignal = () => connectAbort.abort(/* @__PURE__ */ new Error("启动已取消"));
	process.once("SIGINT", onConnectSignal);
	process.once("SIGTERM", onConnectSignal);
	let connection;
	try {
		connection = await connect(options, connectAbort.signal);
	} finally {
		process.off("SIGINT", onConnectSignal);
		process.off("SIGTERM", onConnectSignal);
	}
	if (connectAbort.signal.aborted) {
		await connection.close().catch(() => void 0);
		process.exit(0);
	}
	if (options.check || options.ensureStarted) {
		process.stdout.write(`${JSON.stringify({
			instanceId: connection.record.instance_id,
			...connection.info
		}, null, 2)}\n`);
		await connection.close();
		return;
	}
	let cleanup;
	let stopReplay;
	const peekAbort = new AbortController();
	const stop = () => {
		peekAbort.abort();
		stopReplay?.();
		(async () => {
			await cleanup?.().catch(() => void 0);
			await connection.close().catch(() => void 0);
		})().finally(() => process.exit(0));
	};
	process.once("SIGINT", stop);
	process.once("SIGTERM", stop);
	let code = 0;
	if (options.protocol === "aap") code = await forwardAap(connection, process.stdin, (fn) => {
		cleanup = fn;
	});
	else if (options.protocol === "acp") code = await forward(connection, process.stdin);
	else {
		const detected = await peekStdioProtocol(process.stdin, peekAbort.signal);
		if (detected) {
			stopReplay = detected.stop;
			try {
				code = detected.protocol === "aap" ? await forwardAap(connection, detected.stream, (fn) => {
					cleanup = fn;
				}) : await forward(connection, detected.stream);
			} finally {
				detected.stop();
			}
		}
	}
	await connection.close().catch(() => void 0);
	process.exit(code);
}
main().catch((error) => fail(errorText(error)));
export {};

//# sourceMappingURL=stdio.js.map