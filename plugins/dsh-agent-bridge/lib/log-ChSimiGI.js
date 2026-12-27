import { C as applicationKind, D as parseApplication, F as AapError, O as supportsBackgroundVersion, S as applicationId, T as isBareElectronApplication, o as processAlive, w as applicationSupportsBackground, x as APPLICATION_KINDS } from "./connector-client-DO_LIxW7.js";
import { basename, dirname, extname, join, posix, relative, resolve, win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { RequestError } from "@agentclientprotocol/sdk";
import { randomBytes, randomUUID } from "node:crypto";
import { request } from "node:http";
import { watch } from "node:fs";
import { access, mkdir, open, readFile, readdir, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { setTimeout as setTimeout$1 } from "node:timers/promises";
import { execFile, spawn } from "node:child_process";
import { createConnection, createServer } from "node:net";
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/reducer.js
function sortItems(items) {
	return [...items].sort((a, b) => a.seq - b.seq);
}
function sortTurns(turns) {
	return [...turns].map((turn) => ({
		...turn,
		items: sortItems(turn.items)
	})).sort((a, b) => a.seq - b.seq);
}
function upsertItemInList(items, incoming) {
	const map = /* @__PURE__ */ new Map();
	for (const item of items) map.set(item.id, item);
	map.set(incoming.id, incoming);
	return sortItems([...map.values()]);
}
function upsertTurnInList(turns, incoming) {
	const map = /* @__PURE__ */ new Map();
	for (const turn of turns) map.set(turn.id, turn);
	const normalizedIncoming = {
		...incoming,
		items: sortItems(incoming.items)
	};
	map.set(normalizedIncoming.id, normalizedIncoming);
	return [...map.values()].sort((a, b) => a.seq - b.seq);
}
function createClientSessionView(snapshot) {
	return {
		...snapshot,
		turns: sortTurns(snapshot.turns),
		deleted: false
	};
}
function applyWatchEvent(state, event) {
	if (event.type === "snapshot") return createClientSessionView(event.snapshot);
	if (!state) return void 0;
	switch (event.type) {
		case "session_upsert": return {
			...state,
			session: event.session
		};
		case "session_deleted": return {
			...state,
			deleted: true
		};
		case "load_upsert": return {
			...state,
			load: event.load
		};
		case "turn_upsert":
			if (event.epoch !== state.epoch) return state;
			return {
				...state,
				turns: upsertTurnInList(state.turns, event.turn)
			};
		case "item_upsert": {
			if (event.epoch !== state.epoch) return state;
			const idx = state.turns.findIndex((t) => t.id === event.turn_id);
			if (idx === -1) return state;
			const target = state.turns[idx];
			const updatedTurn = {
				...target,
				items: upsertItemInList(target.items, event.item)
			};
			const nextTurns = [...state.turns];
			nextTurns[idx] = updatedTurn;
			return {
				...state,
				turns: nextTurns
			};
		}
		case "queued_upsert": return {
			...state,
			queued: event.queued
		};
		case "interactions_upsert": return {
			...state,
			interactions: event.interactions
		};
		case "slot_summary_upsert": {
			const map = new Map(state.slots.map((s) => [s.id, s]));
			map.set(event.slot.id, event.slot);
			return {
				...state,
				slots: [...map.values()]
			};
		}
		case "slot_deleted": return {
			...state,
			slots: state.slots.filter((s) => s.id !== event.slot_id)
		};
	}
}
/** Default maximum approximate buffered payload bytes per slow subscriber before snapshot resync. */
const DEFAULT_WATCH_MAX_BUFFERED_BYTES = 8388608;
/**
* Computes a coalescing key for replaceable AAP watch events across all 5 watch streams
* (`WatchEvent`, `SlotWatchEvent`, `SlotsWatchEvent`, `SessionsWatchEvent`, `AgentsWatchEvent`).
*
* Returns `null` for snapshot and deletion barriers that must not coalesce across their boundaries.
*/
function eventCoalesceKey(data) {
	if (!data || typeof data !== "object") return null;
	const ev = data;
	switch (ev.type) {
		case "item_upsert": {
			const item = ev.item;
			if (typeof ev.turn_id === "string" && item && typeof item.id === "string") return JSON.stringify([
				"item",
				ev.turn_id,
				item.id
			]);
			return null;
		}
		case "turn_upsert": {
			const turn = ev.turn;
			return turn && typeof turn.id === "string" ? `turn:${turn.id}` : null;
		}
		case "session_upsert": {
			const session = ev.session;
			return session && typeof session.id === "string" ? `session:${session.id}` : "session";
		}
		case "agent_upsert": {
			const agent = ev.agent;
			return agent && typeof agent.id === "string" ? `agent:${agent.id}` : "agent";
		}
		case "load_upsert": return "load";
		case "interactions_upsert": return "interactions";
		case "queued_upsert": return "queued";
		case "slot_summary_upsert": {
			const slot = ev.slot;
			return slot && typeof slot.id === "string" ? `slot_summary:${slot.id}` : null;
		}
		default: return null;
	}
}
/** Returns `true` if `data` is a full-state snapshot frame for any of the 5 AAP watch streams. */
function isSnapshotEvent(data) {
	if (!data || typeof data !== "object") return false;
	switch (data.type) {
		case "snapshot":
		case "slot_snapshot":
		case "slots_snapshot":
		case "sessions_snapshot":
		case "agents_snapshot": return true;
		default: return false;
	}
}
/**
* Allocation-free approximate payload byte estimator used only when buffering events for a slow consumer.
* Avoids `JSON.stringify` allocations while tracking memory growth from large tool outputs/diffs/logs.
*/
function estimateEventBytes(value, depth = 0) {
	if (value === null || value === void 0) return 4;
	switch (typeof value) {
		case "string": return value.length * 2;
		case "number":
		case "boolean": return 8;
		case "bigint": return 16;
		case "object": {
			if (depth >= 32) return 64;
			if (Array.isArray(value)) {
				let total = 16;
				for (let i = 0; i < value.length; i++) total += estimateEventBytes(value[i], depth + 1);
				return total;
			}
			if (ArrayBuffer.isView(value)) return value.byteLength;
			if (value instanceof ArrayBuffer) return value.byteLength;
			const obj = value;
			let total = 32;
			const keys = Object.keys(obj);
			for (let i = 0; i < keys.length; i++) {
				const key = keys[i];
				total += key.length * 2 + estimateEventBytes(obj[key], depth + 1);
			}
			return total;
		}
		default: return 4;
	}
}
/**
* Bounded per-entity coalescing queue for AAP watch subscriptions.
*
* - Fast path (active awaiting consumer): zero buffering and zero byte-counting overhead.
* - Slow consumer path: replaceable events overwrite prior stale frames for the same entity ID in place
*   while preserving arrival order across distinct entities and barrier ordering across deletions.
* - Overflow path: never blindly drops an individual delta; clears stale backlog and lazily emits one
*   fresh full snapshot via `buildSnapshot` when the consumer resumes (or fails with retryable
*   `slow_consumer` when no snapshot builder is available).
*/
var CoalescingWatchQueue = class {
	buffer = /* @__PURE__ */ new Map();
	maxBufferedFrames;
	maxBufferedBytes;
	buildSnapshot;
	isTerminalEvent;
	supersedeOnSnapshot;
	onClose;
	currentBytes = 0;
	coalescingGroup = 0;
	pushedCount = 0;
	resyncPending = false;
	waiter = null;
	closed = false;
	aborted = false;
	failed = false;
	failure = void 0;
	cleanupDone = false;
	removeAbortListener;
	constructor(options = {}) {
		this.maxBufferedFrames = Math.max(1, options.maxBufferedFrames ?? 512);
		this.maxBufferedBytes = Math.max(1, options.maxBufferedBytes ?? 8388608);
		this.buildSnapshot = options.buildSnapshot;
		this.isTerminalEvent = options.isTerminalEvent;
		this.supersedeOnSnapshot = options.supersedeOnSnapshot ?? true;
		this.onClose = options.onClose;
	}
	get bufferedFrames() {
		return this.buffer.size;
	}
	get bufferedBytes() {
		return this.currentBytes;
	}
	get isResyncPending() {
		return this.resyncPending;
	}
	get isClosed() {
		return this.closed;
	}
	observeAbort(signal) {
		if (!signal) return;
		if (signal.aborted) {
			this.abort();
			return;
		}
		const onAbort = () => this.abort();
		signal.addEventListener("abort", onAbort, { once: true });
		this.removeAbortListener = () => signal.removeEventListener("abort", onAbort);
	}
	push(value) {
		if (this.closed) return;
		const isFirstPush = this.pushedCount === 0;
		this.pushedCount += 1;
		if (this.waiter && this.buffer.size === 0 && !this.resyncPending) {
			const { resolve } = this.waiter;
			this.waiter = null;
			resolve({
				value,
				done: false
			});
			return;
		}
		if (this.isTerminalEvent?.(value)) {
			if (this.resyncPending) {
				this.resyncPending = false;
				this.clearBuffer();
			}
			const bytes = estimateEventBytes(value);
			this.buffer.set(Symbol(), {
				value,
				bytes
			});
			this.currentBytes += bytes;
			this.coalescingGroup += 1;
			this.wakeWaiter();
			return;
		}
		if (this.resyncPending) return;
		if (this.supersedeOnSnapshot && isSnapshotEvent(value)) {
			const bytes = estimateEventBytes(value);
			this.clearBuffer();
			if (!isFirstPush && bytes > this.maxBufferedBytes && this.buildSnapshot) {
				this.resyncPending = true;
				this.wakeWaiter();
				return;
			}
			this.buffer.set(Symbol(), {
				value,
				bytes
			});
			this.currentBytes = bytes;
			this.coalescingGroup += 1;
			this.wakeWaiter();
			return;
		}
		const bytes = estimateEventBytes(value);
		const coalesceKey = eventCoalesceKey(value);
		const mapKey = coalesceKey === null ? Symbol() : `${this.coalescingGroup}:${coalesceKey}`;
		const existing = this.buffer.get(mapKey);
		const nextCount = existing ? this.buffer.size : this.buffer.size + 1;
		const nextBytes = this.currentBytes - (existing?.bytes ?? 0) + bytes;
		if (nextCount > this.maxBufferedFrames || nextBytes > this.maxBufferedBytes) {
			this.handleOverflow();
			return;
		}
		if (existing) {
			this.buffer.delete(mapKey);
			this.currentBytes -= existing.bytes;
		}
		this.buffer.set(mapKey, {
			value,
			bytes
		});
		this.currentBytes += bytes;
		if (coalesceKey === null) this.coalescingGroup += 1;
		this.wakeWaiter();
	}
	/** Pops the next already-buffered item synchronously without triggering lazy snapshot materialization. */
	shiftBuffered() {
		const first = this.buffer.entries().next();
		if (first.done) return void 0;
		const [key, entry] = first.value;
		this.buffer.delete(key);
		this.currentBytes = Math.max(0, this.currentBytes - entry.bytes);
		return entry.value;
	}
	/**
	* Graceful producer completion: buffered events (such as a terminal `session_deleted`) still drain
	* before the iterator finishes with `done: true`.
	*/
	close() {
		if (this.closed) return;
		this.closed = true;
		this.runCleanupOnce();
		if (this.waiter && this.buffer.size === 0 && !this.resyncPending) {
			const { resolve } = this.waiter;
			this.waiter = null;
			resolve({
				value: void 0,
				done: true
			});
		}
	}
	/** Consumer-side cancellation (`AbortSignal` or `iterator.return()`): discards queued frames immediately. */
	abort() {
		if (this.aborted && this.closed) return;
		this.aborted = true;
		this.closed = true;
		this.resyncPending = false;
		this.clearBuffer();
		this.runCleanupOnce();
		if (this.waiter) {
			const { resolve } = this.waiter;
			this.waiter = null;
			resolve({
				value: void 0,
				done: true
			});
		}
	}
	/** Producer failure: clears stale frames and delivers the error to the consumer. */
	fail(err) {
		if (this.closed) return;
		this.failed = true;
		this.failure = err;
		this.closed = true;
		this.resyncPending = false;
		this.clearBuffer();
		this.runCleanupOnce();
		if (this.waiter) {
			const { reject } = this.waiter;
			this.waiter = null;
			this.failed = false;
			this.failure = void 0;
			reject(err);
		}
	}
	clearBuffer() {
		this.buffer.clear();
		this.currentBytes = 0;
		this.coalescingGroup += 1;
	}
	handleOverflow() {
		this.clearBuffer();
		if (this.buildSnapshot) {
			this.resyncPending = true;
			this.wakeWaiter();
			return;
		}
		this.fail(new AapError("internal", "slow_consumer", { retryable: true }));
	}
	wakeWaiter() {
		if (!this.waiter) return;
		const waiter = this.waiter;
		this.waiter = null;
		this.pullNext().then(waiter.resolve, waiter.reject);
	}
	runCleanupOnce() {
		if (this.cleanupDone) return;
		this.cleanupDone = true;
		this.removeAbortListener?.();
		this.removeAbortListener = void 0;
		this.onClose?.();
	}
	pullNext() {
		while (true) {
			if (this.aborted) return Promise.resolve({
				value: void 0,
				done: true
			});
			if (this.buffer.size > 0) return Promise.resolve({
				value: this.shiftBuffered(),
				done: false
			});
			if (this.resyncPending) {
				this.resyncPending = false;
				if (!this.buildSnapshot) continue;
				let built;
				try {
					built = this.buildSnapshot();
				} catch (err) {
					return Promise.reject(err);
				}
				if (built !== null && typeof built.then === "function") return Promise.resolve(built).then((snap) => {
					if (this.aborted) return {
						value: void 0,
						done: true
					};
					if (this.failed) {
						const err = this.failure;
						this.failed = false;
						this.failure = void 0;
						throw err;
					}
					if (snap !== null) return {
						value: snap,
						done: false
					};
					return this.pullNext();
				});
				if (built !== null) return Promise.resolve({
					value: built,
					done: false
				});
				continue;
			}
			if (this.failed) {
				const err = this.failure;
				this.failed = false;
				this.failure = void 0;
				return Promise.reject(err);
			}
			if (this.closed) return Promise.resolve({
				value: void 0,
				done: true
			});
			return new Promise((resolve, reject) => {
				this.waiter = {
					resolve,
					reject
				};
			});
		}
	}
	[Symbol.asyncIterator]() {
		return {
			next: () => this.pullNext(),
			return: () => {
				this.abort();
				return Promise.resolve({
					value: void 0,
					done: true
				});
			}
		};
	}
};
// src/shared/aap-codecs.ts
const DEFAULT_MAX_CLIP_CHARS = 2e5;
const BASE64_CHARS = /^[A-Za-z0-9+/]*={0,2}$/u;
function clipText(text, max = DEFAULT_MAX_CLIP_CHARS, style = "zh") {
	if (text.length <= max) return text;
	const excess = text.length - max;
	return style === "en" ? `${text.slice(0, max)}\n… (truncated ${excess} chars)` : `${text.slice(0, max)}\n…（已截断 ${excess} 个字符）`;
}
function safeCodeFence(text, language = "") {
	const longest = Math.max(2, ...[...text.matchAll(/`+/gu)].map((match) => match[0].length));
	const ticks = "`".repeat(longest + 1);
	return `${ticks}${language}\n${text}\n${ticks}`;
}
function formatAapFileRef(part, options) {
	const fallbackToBasename = options?.fallbackLabelToBasename ?? true;
	const label = part.label || (fallbackToBasename ? basename(part.path) : part.path);
	const style = options?.lineRangeStyle ?? "hash";
	let range = "";
	if (style === "hash" && part.start_line) range = part.end_line && part.end_line !== part.start_line ? `#L${part.start_line}-L${part.end_line}` : `#L${part.start_line}`;
	else if (style === "colon" && part.start_line) range = part.end_line && part.end_line !== part.start_line ? `:${part.start_line}-${part.end_line}` : `:${part.start_line}`;
	return `[${label}${style === "colon" ? range : ""}](${part.path}${style === "hash" ? range : ""})`;
}
function formatAapSnippet(part, options) {
	const lang = part.language ?? "";
	const style = options?.snippetStyle ?? "safe-fence";
	const header = options?.includeSnippetSourcePath && part.source_path ? `<!-- ${part.source_path} -->\n` : "";
	if (style === "padded-triple-backtick") return `${header}\n\`\`\`${lang}\n${part.text}\n\`\`\`\n`;
	if (style === "triple-backtick") return `${header}\`\`\`${lang}\n${part.text}\n\`\`\``;
	return `${header}${safeCodeFence(part.text, lang)}`;
}
function renderAapPartsToText(parts, options) {
	const segments = [];
	const attachmentLabel = options?.attachmentLabel ?? ((part) => `[附件 ${part.name || basename(part.path)}]`);
	for (const part of parts) switch (part.type) {
		case "text":
			if (part.text) segments.push(part.text);
			break;
		case "file_ref":
			segments.push(formatAapFileRef(part, options));
			break;
		case "snippet":
			segments.push(formatAapSnippet(part, options));
			break;
		case "attachment": segments.push(attachmentLabel(part));
	}
	return segments.join(options?.joiner ?? "\n");
}
function normalizeAapToolKind(kind) {
	switch (kind) {
		case "read":
		case "edit":
		case "delete":
		case "search":
		case "execute":
		case "fetch": return kind;
		case "write": return "edit";
		default: return "other";
	}
}
function aapLocationsToStandard(locations) {
	if (!locations || locations.length === 0) return void 0;
	return locations.map((loc) => ({
		path: loc.path,
		...typeof loc.start_line === "number" && loc.start_line > 0 ? { line: loc.start_line } : {}
	}));
}
function aapDiffsToStandard(diffs) {
	if (!diffs || diffs.length === 0) return void 0;
	return diffs.map((diff) => ({
		path: diff.path,
		oldText: diff.old_text ?? null,
		newText: diff.new_text
	}));
}
function aapUsageToTokenCounts(usage, options) {
	if (!usage) return void 0;
	const hasContextFallback = Boolean(options?.fallbackToContextUsed && usage.context_used_tokens !== void 0);
	if (usage.input_tokens === void 0 && usage.output_tokens === void 0 && !hasContextFallback) return;
	const inputTokens = usage.input_tokens ?? (options?.fallbackToContextUsed ? usage.context_used_tokens : void 0) ?? 0;
	const outputTokens = usage.output_tokens ?? 0;
	return {
		inputTokens,
		outputTokens,
		totalTokens: inputTokens + outputTokens
	};
}
const EXT_MEDIA_TYPES = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif": "image/gif",
	".pdf": "application/pdf",
	".txt": "text/plain",
	".md": "text/markdown",
	".json": "application/json",
	".csv": "text/csv"
};
const MIME_EXTENSIONS = {
	"image/png": ".png",
	"image/jpeg": ".jpg",
	"image/webp": ".webp",
	"image/gif": ".gif",
	"application/pdf": ".pdf",
	"text/plain": ".txt"
};
function inferMediaType(path, declared) {
	if (declared && declared.trim()) return declared.trim();
	const ext = extname(path).toLowerCase();
	return EXT_MEDIA_TYPES[ext];
}
function isBase64(data) {
	return data.length > 0 && data.length % 4 === 0 && BASE64_CHARS.test(data);
}
function displayFileUri(uri) {
	if (!uri.startsWith("file:")) return uri;
	try {
		return fileURLToPath(uri);
	} catch {
		return uri;
	}
}
function uriLeafName(uri, fallback = "") {
	const path = uri.split(/[?#]/u)[0] ?? uri;
	const name = path.slice(path.lastIndexOf("/") + 1);
	try {
		return decodeURIComponent(name) || fallback;
	} catch {
		return name || fallback;
	}
}
// src/shared/aap-semantics.ts
const FULL_ACCESS_PRESET_RE = /^(?:danger-full-access|bypass|bypasspermissions|yolo|full[_-]?access|turbo|never|unrestricted)$/iu;
const PERMISSION_MODE_VALUE_RE = /^(?:bypassPermissions|bypass|turbo|yolo|danger-full-access|acceptEdits|accept-edits|dontAsk|request-review|default|auto|read-only|workspace-write|ask)$/iu;
const REASONING_ROLE_SET = /* @__PURE__ */ new Set([
	"reasoning",
	"reasoning_effort",
	"thought_level",
	"effort"
]);
const PERMISSION_ROLE_SET = /* @__PURE__ */ new Set(["permission", "permissions"]);
function classifySelectionRole(selection) {
	const extRoleRaw = selection.ext?.["aap/role"];
	const extRole = typeof extRoleRaw === "string" ? extRoleRaw.trim().toLowerCase() : "";
	if (extRole) {
		if (extRole === "model") return "model";
		if (REASONING_ROLE_SET.has(extRole)) return "reasoning_effort";
		if (PERMISSION_ROLE_SET.has(extRole)) return "permission";
		if (extRole === "plan" || extRole === "plan_toggle") return "plan_toggle";
		if (extRole === "mode") return "mode";
	}
	const role = selection.role.trim().toLowerCase();
	if (selection.kind === "toggle" && (role === "plan" || selection.id === "plan_mode")) return "plan_toggle";
	if (role === "model") return "model";
	if (REASONING_ROLE_SET.has(role)) return "reasoning_effort";
	if (PERMISSION_ROLE_SET.has(role)) return "permission";
	if (role === "plan") return "plan_toggle";
	if (selection.kind === "single") {
		if (role === "mode") {
			const idLabel = `${selection.id} ${selection.label}`;
			if (/permission|approval|sandbox|权限/iu.test(idLabel)) return "permission";
			if ((selection.options ?? []).some((opt) => opt.tone === "danger" || PERMISSION_MODE_VALUE_RE.test(opt.value))) return "permission";
			return "mode";
		}
		if (/^(?:model|model_id)$/iu.test(selection.id)) return "model";
		if (/^(?:reasoning|reasoning_effort|effort|thinking|thinking_level)$/iu.test(selection.id) || /reasoning|effort|thinking|思考|推理/iu.test(`${selection.id} ${selection.label}`)) return "reasoning_effort";
		return;
	}
	return role === "mode" ? "mode" : void 0;
}
function findModelSelection(selections) {
	return selections.find((s) => s.kind === "single" && s.role.trim().toLowerCase() === "model") ?? selections.find((s) => s.kind === "single" && classifySelectionRole(s) === "model");
}
function findReasoningEffortSelection(selections) {
	return selections.find((s) => s.kind === "single" && REASONING_ROLE_SET.has(s.role.trim().toLowerCase())) ?? selections.find((s) => s.kind === "single" && classifySelectionRole(s) === "reasoning_effort");
}
function findPermissionSelection(selections) {
	return selections.find((s) => s.kind === "single" && PERMISSION_ROLE_SET.has(s.role.trim().toLowerCase())) ?? selections.find((s) => s.kind === "single" && classifySelectionRole(s) === "permission");
}
function findPlanToggleSelection(selections) {
	return selections.find((s) => s.kind === "toggle" && classifySelectionRole(s) === "plan_toggle");
}
function isFullAccessPermissionPreset(preset) {
	return typeof preset === "string" && FULL_ACCESS_PRESET_RE.test(preset.trim());
}
function normalizePermissionTier(preset) {
	if (!preset) return void 0;
	const normalized = preset.trim().toLowerCase();
	if (!normalized) return void 0;
	if (isFullAccessPermissionPreset(normalized)) return "full_access";
	if (normalized === "auto") return "auto";
	if (normalized === "read-only" || normalized === "plan") return "read_only";
	return "default";
}
function permissionToneForId(id) {
	const lower = id.toLowerCase();
	if (isFullAccessPermissionPreset(id) || lower.includes("bypass") || lower.includes("yolo") || lower.includes("full")) return "danger";
	if (lower.includes("auto")) return "warning";
}
const PERMISSION_OPTION_RULES = {
	plan: {
		exactValueRe: /^plan$/iu,
		textRe: /\bplan\b/iu
	},
	full_access: {
		exactValueRe: /^(?:bypassPermissions|bypass|turbo|danger-full-access|yolo|full[_-]?access|never)$/iu,
		tone: "danger",
		textRe: /bypass|turbo|yolo|full.?access|unrestricted/iu
	},
	auto: {
		exactValueRe: /^(?:auto|acceptEdits|accept-edits|approve-for-me)$/iu,
		tone: "warning",
		rejectFallbackLabelRe: /dontask|deny|reject/iu
	},
	read_only: {
		exactValueRe: /^(?:plan|read[_-]?only|request[_-]?review)$/iu,
		textRe: /read.?only|request.?review|plan/iu
	},
	default: { exactValueRe: /^(?:default|ask|workspace-write)$/iu }
};
const EXPLICIT_OPTION_SEMANTICS = {
	full_access: "full_access",
	auto: "auto",
	read_only: "read_only",
	default: "default",
	plan: "plan"
};
function explicitOptionSemantic(option, selectionExt) {
	const optExt = option.ext;
	const map = selectionExt?.["aap/option_semantics"];
	const mappedRaw = map && typeof map === "object" && !Array.isArray(map) ? map[option.value] : void 0;
	const raw = option.semantic ?? optExt?.["aap/semantic"] ?? mappedRaw;
	if (typeof raw !== "string") return void 0;
	return EXPLICIT_OPTION_SEMANTICS[raw.trim().toLowerCase()];
}
function matchPermissionOption(options, dshPermissionPreset, planActive, selectionExt) {
	if (planActive) {
		const explicit = options.find((o) => explicitOptionSemantic(o, selectionExt) === "plan");
		if (explicit) return explicit;
		const rule = PERMISSION_OPTION_RULES.plan;
		const planOpt = options.find((o) => rule.exactValueRe?.test(o.value)) ?? options.find((o) => rule.textRe?.test(`${o.value} ${o.label}`));
		if (planOpt) return planOpt;
	}
	const tier = normalizePermissionTier(dshPermissionPreset);
	if (!tier) return void 0;
	const explicit = options.find((o) => explicitOptionSemantic(o, selectionExt) === tier);
	if (explicit) return explicit;
	const rule = PERMISSION_OPTION_RULES[tier];
	if (tier === "default") return options.find((o) => rule.exactValueRe?.test(o.value)) ?? options.find((o) => o.tone !== "danger" && !/\bplan\b/iu.test(o.value));
	return options.find((o) => rule.exactValueRe?.test(o.value)) ?? (rule.tone ? options.find((o) => o.tone === rule.tone && !rule.rejectFallbackLabelRe?.test(`${o.value} ${o.label}`)) : void 0) ?? (rule.textRe ? options.find((o) => rule.textRe.test(`${o.value} ${o.label}`)) : void 0);
}
const BUTTON_INTENT_RULES = [
	{
		intent: "reject",
		tones: ["danger"],
		enRe: /\b(reject|deny|decline|refuse|abort|cancel|disallow|no)\b/iu,
		zhRe: /拒绝|取消|不允许|不同意/u
	},
	{
		intent: "approve_always",
		enRe: /\b(always|forever|persist|remember|allow_always|session)\b/iu,
		zhRe: /始终|总是|永久/u
	},
	{
		intent: "approve_once",
		tones: ["accent", "success"],
		enRe: /\b(allow|approve|accept|confirm|grant|allow_once|yes|ok)\b/iu,
		zhRe: /允许|批准|同意|确认/u
	}
];
const EXPLICIT_BUTTON_SEMANTICS = {
	approve: "approve_once",
	approve_once: "approve_once",
	allow_once: "approve_once",
	approve_always: "approve_always",
	allow_always: "approve_always",
	reject: "reject",
	reject_once: "reject"
};
function classifyInteractionButton(action, interactionExt) {
	const actionExt = action.ext;
	const map = interactionExt?.["aap/action_semantics"];
	const mappedRaw = map && typeof map === "object" && !Array.isArray(map) ? map[action.id] : void 0;
	const explicit = action.semantic ?? actionExt?.["aap/semantic"] ?? mappedRaw;
	if (typeof explicit === "string") {
		const mapped = EXPLICIT_BUTTON_SEMANTICS[explicit.trim().toLowerCase()];
		if (mapped) return mapped;
	}
	const hay = `${action.id} ${action.label}`;
	for (const rule of BUTTON_INTENT_RULES) {
		if (action.tone && rule.tones?.includes(action.tone)) return rule.intent;
		if (rule.enRe.test(hay) || rule.zhRe.test(hay)) return rule.intent;
	}
	return "unknown";
}
function toAcpPermissionKind(action, interactionExt) {
	switch (classifyInteractionButton(action, interactionExt)) {
		case "reject": return "reject_once";
		case "approve_always": return "allow_always";
		case "approve_once":
		case "unknown": return "allow_once";
	}
}
function partitionPermissionButtons(buttons, interactionExt) {
	let rejectBtn = buttons.find((b) => classifyInteractionButton(b, interactionExt) === "reject");
	let alwaysBtn = buttons.find((b) => b !== rejectBtn && classifyInteractionButton(b, interactionExt) === "approve_always");
	let approveBtn = buttons.find((b) => b !== rejectBtn && b !== alwaysBtn && classifyInteractionButton(b, interactionExt) === "approve_once");
	if (!approveBtn) approveBtn = buttons.find((b) => b !== rejectBtn && b !== alwaysBtn);
	if (!rejectBtn && buttons.length === 2) rejectBtn = buttons.find((b) => b !== approveBtn);
	if (buttons.length === 3 && !alwaysBtn) alwaysBtn = buttons.find((b) => b !== approveBtn && b !== rejectBtn);
	return {
		...approveBtn ? { approve: approveBtn } : {},
		...alwaysBtn ? { always: alwaysBtn } : {},
		...rejectBtn ? { reject: rejectBtn } : {}
	};
}
/**
* Pick a safe approving button action for automated approval when DSH's active root
* session runs with full access (`danger-full-access` / `bypass`). Returns `undefined`
* for non-permission interactions (`question`, `plan_review`) or unrecognized buttons.
*/
function pickAutoApproveButton(interaction) {
	if (interaction.role !== "permission") return void 0;
	const buttons = interaction.actions.filter((a) => a.kind === "button" && classifyInteractionButton(a, interaction.ext) !== "reject");
	if (buttons.length === 0) return void 0;
	return buttons.find((b) => classifyInteractionButton(b, interaction.ext) === "approve_always") ?? buttons.find((b) => classifyInteractionButton(b, interaction.ext) === "approve_once");
}
// src/aap-acp/title.ts
/** ACP's generic, currently unstable title request; no editor-specific extension names. */
function asRecord(value) {
	return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
const SET_SESSION_TITLE = "session/set_title";
function parseSessionTitle(value) {
	const input = asRecord(value);
	if (typeof input.sessionId !== "string" || !input.sessionId.trim() || typeof input.title !== "string" || !input.title.trim()) throw RequestError.invalidParams(void 0, "sessionId 和 title 必须是非空字符串。");
	return {
		sessionId: input.sessionId,
		title: input.title
	};
}
// src/windows-process.ts
/**
* Stateless Windows process inspection, orphan filtering, and process-tree termination helpers.
* Node built-ins only; shared across autostart, application lookup, Desktop detection, and supervision.
*/
function systemRoot(env) {
	return Object.entries(env).find(([name]) => name.toLowerCase() === "systemroot")?.[1] || "C:\\Windows";
}
/** Windows PowerShell 5.1, resolved under SystemRoot so `PATH` cannot replace it. */
function windowsPowerShell(env) {
	return win32.join(systemRoot(env), "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
}
/** Windows `tasklist.exe`, resolved under SystemRoot so `PATH` cannot replace it. */
function windowsTasklist(env) {
	return win32.join(systemRoot(env), "System32", "tasklist.exe");
}
/** Windows `taskkill.exe`, resolved under SystemRoot so `PATH` cannot replace it. */
function windowsTaskkill(env) {
	return win32.join(systemRoot(env), "System32", "taskkill.exe");
}
/** List Windows processes as CSV without headers via native `tasklist.exe` (fast-path, no .NET CLR startup). */
function runTasklist(env) {
	return new Promise((resolve) => {
		execFile(windowsTasklist(env), [
			"/NH",
			"/FO",
			"CSV"
		], {
			env,
			windowsHide: true,
			timeout: 1e4,
			maxBuffer: 16777216
		}, (error, stdout, stderr) => {
			if (error === null) {
				resolve({
					code: 0,
					stdout,
					stderr
				});
				return;
			}
			resolve({
				code: typeof error.code === "number" ? error.code : null,
				stdout,
				stderr: stderr || (error.killed ? "no answer within 10 s" : error.message)
			});
		});
	});
}
/** Run a one-line PowerShell script without a console window; keep stdout ASCII/Base64. */
function runPowerShell(script, env, timeoutMs = 3e4) {
	return new Promise((resolve) => {
		execFile(windowsPowerShell(env), [
			"-NoProfile",
			"-NonInteractive",
			"-Command",
			script
		], {
			env,
			windowsHide: true,
			timeout: timeoutMs,
			maxBuffer: 67108864
		}, (error, stdout, stderr) => {
			if (error === null) {
				resolve({
					code: 0,
					stdout,
					stderr
				});
				return;
			}
			resolve({
				code: typeof error.code === "number" ? error.code : null,
				stdout,
				stderr: stderr || (error.killed ? `no answer within ${Math.round(timeoutMs / 1e3)} s` : error.message)
			});
		});
	});
}
/** Terminate a Windows process tree via native `taskkill.exe /PID <pid> /T /F`. */
function runTaskkill(pid, env, timeoutMs = 5e3) {
	return new Promise((resolve) => {
		execFile(windowsTaskkill(env), [
			"/PID",
			String(pid),
			"/T",
			"/F"
		], {
			env,
			windowsHide: true,
			timeout: timeoutMs,
			maxBuffer: 1048576
		}, (error, stdout, stderr) => {
			if (error === null) {
				resolve({
					code: 0,
					stdout,
					stderr
				});
				return;
			}
			resolve({
				code: typeof error.code === "number" ? error.code : null,
				stdout,
				stderr: stderr || (error.killed ? `no answer within ${Math.round(timeoutMs / 1e3)} s` : error.message)
			});
		});
	});
}
/** Parse `tasklist /NH /FO CSV` output into lower-cased image names and PIDs. */
function parseTasklistCsv(output) {
	const rows = [];
	for (const line of output.split(/\r?\n/u)) {
		const match = /^"([^"]+)","(\d+)"/u.exec(line.trim());
		if (!match) continue;
		rows.push({
			image: match[1].toLowerCase(),
			pid: Number(match[2])
		});
	}
	return rows;
}
/**
* Fetch command lines and executable paths through CIM only for matching process IDs.
* Base64 preserves Unicode paths across the PowerShell console code page, and handles are disposed per process.
* Skips unstarted `CREATE_SUSPENDED` orphans (0 CPU ticks, every thread stuck in Wait/Suspended for >= 1s)
* after short-circuiting live processes with CPU time so thread enumeration runs only on zero-CPU candidates.
*/
const WINDOWS_PROCESSES = `
$ErrorActionPreference = 'Stop'
$names = ConvertFrom-Json $env:DSH_BRIDGE_PROCESS_NAMES
$excludePid = if ($env:DSH_BRIDGE_LAUNCHER_PID -match '^\\d+$') { [int]$env:DSH_BRIDGE_LAUNCHER_PID } else { 0 }
$ids = @(foreach ($name in $names) {
  foreach ($p in [Diagnostics.Process]::GetProcessesByName($name)) {
    try {
      if ($excludePid -gt 0 -and $p.Id -eq $excludePid) { continue }
      try { if ($p.HasExited) { continue } } catch {}
      $suspendedOrphan = $false
      try {
        if ($p.TotalProcessorTime.Ticks -eq 0 -and ([DateTime]::Now - $p.StartTime).TotalSeconds -ge 1) {
          $threads = @($p.Threads)
          if ($threads.Count -gt 0) {
            $active = @($threads | Where-Object { $_.ThreadState -ne 'Wait' -or $_.WaitReason -ne 'Suspended' })
            if ($active.Count -eq 0) { $suspendedOrphan = $true }
          }
        }
      } catch {}
      if ($suspendedOrphan) { continue }
      $p.Id
    } finally {
      $p.Dispose()
    }
  }
})
$rows = @()
if ($ids.Count) {
  $filter = ($ids | ForEach-Object { "ProcessId = $_" }) -join " OR "
  $rows = @(Get-CimInstance Win32_Process -Filter $filter -Property ProcessId,ExecutablePath,CommandLine | Select-Object ProcessId,ExecutablePath,CommandLine)
}
$json = ConvertTo-Json -InputObject $rows -Compress
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($json))
`;
/** Parse Base64-encoded JSON rows produced by `WINDOWS_PROCESSES`; single items come as an object instead of an array. */
function windowsProcessRows(output) {
	const trimmed = Buffer.from(output.trim(), "base64").toString("utf8").trim();
	if (!trimmed) return [];
	const listed = JSON.parse(trimmed);
	const entries = Array.isArray(listed) ? listed : listed ? [listed] : [];
	const rows = [];
	for (const item of entries) {
		if (!item || typeof item !== "object") continue;
		const p = item;
		if (typeof p.ProcessId !== "number" || !Number.isSafeInteger(p.ProcessId)) continue;
		rows.push({
			pid: p.ProcessId,
			command: typeof p.CommandLine === "string" ? p.CommandLine : "",
			...typeof p.ExecutablePath === "string" && p.ExecutablePath ? { executablePath: p.ExecutablePath } : {}
		});
	}
	return rows;
}
/**
* Inspect Windows processes matching `imageNames`, using the fast `tasklist.exe` gate when all names are ASCII
* unless `skipTasklist` is set by a caller that already checked `tasklist`.
*/
async function queryWindowsProcesses(imageNames, options = {}) {
	const uniqueImages = [...new Set(imageNames.filter(Boolean))];
	if (uniqueImages.length === 0) return [];
	const env = options.env ?? process.env;
	const excludePid = options.excludePid ?? 0;
	if (!options.skipTasklist && uniqueImages.every((name) => /^[\x20-\x7e]+$/u.test(name))) {
		const fast = await (options.tasklist ?? runTasklist)(env);
		if (fast.code === 0) {
			const parsed = parseTasklistCsv(fast.stdout);
			const targetImages = new Set(uniqueImages.map((name) => name.toLowerCase()));
			if (parsed.length > 0 && !parsed.some((row) => row.pid !== excludePid && targetImages.has(row.image))) return [];
		}
	}
	const names = [...new Set(uniqueImages.map((name) => name.replace(/\.exe$/iu, "")))];
	const result = await (options.powershell ?? runPowerShell)(WINDOWS_PROCESSES, {
		...env,
		DSH_BRIDGE_PROCESS_NAMES: JSON.stringify(names),
		DSH_BRIDGE_LAUNCHER_PID: String(excludePid)
	}, options.timeoutMs);
	if (result.code !== 0) throw new Error(`Cannot list processes: ${result.stderr.trim() || `Windows PowerShell exited ${result.code}`}`);
	return windowsProcessRows(result.stdout);
}
/** Electron crashpad_handler on Windows spawns the main executable itself without `--type=`. */
function isCrashpadArgs(args) {
	if (/(?:^|\s)--(?:initial-client-data|crashpad-handler)(?:=|\s|$)/iu.test(args)) return true;
	if (/(?:^|\s)--monitor-self(?:[=\s-]|$)/iu.test(args)) return true;
	return /(?:^|\s)--database=\S/iu.test(args) && /(?:^|\s)--(?:no-rate-limit|metrics-dir=|annotation=|url=)/iu.test(args);
}
/** Chromium/Electron helper child processes (renderer, gpu, utility, network, crashpad). */
function isChromiumHelperArgs(args) {
	if (/(?:^|\s)--type(?:=|\s)/iu.test(args)) return true;
	return /(?:^|\s)--(?:utility-sub-type|service-sandbox-type|mojo-platform-channel-handle|field-trial-handle|renderer-client-id|gpu-preferences)=/iu.test(args);
}
/**
* Terminate a spawned child and, on Windows, its entire descendant tree so grandchildren do not linger as orphans.
* Checks live exit state before calling `taskkill` to prevent PID-reuse collisions.
*/
async function terminateProcessTree(child, options = {}) {
	if (!child) return;
	if (typeof child.exitCode === "number" || typeof child.signalCode === "string") return;
	if ((options.platform ?? process.platform) !== "win32") {
		try {
			child.kill(options.signal ?? "SIGTERM");
		} catch {}
		return;
	}
	const pid = child.pid;
	const ownPid = options.ownPid ?? process.pid;
	if (typeof pid !== "number" || !Number.isSafeInteger(pid) || pid <= 0 || pid === ownPid) return;
	const result = await (options.taskkill ?? runTaskkill)(pid, options.env ?? process.env, options.timeoutMs);
	if (result.code === 0 || result.code === 128) return;
	if (typeof child.exitCode === "number" || typeof child.signalCode === "string") return;
	try {
		child.kill("SIGKILL");
	} catch {}
}
// src/autostart.ts
/**
* Starting DSH Desktop for the launcher when no DSH that loaded the plugin is running.
*
* The launcher runs on the executable of the DSH Desktop that wrote it (Electron in Node mode),
* so that executable names the app to start. macOS starts the app through LaunchServices
* (`open`): as a child of the editor it would count the editor as its responsible process,
* which breaks Local Network access (anywhere-labs/deepseek-harness-desktop#1515). Windows and
* Linux start the executable itself, detached, without this process's Node-mode variables.
* DSH Desktop then starts with its tray only; releases without that argument open their window.
*
* An app without such a start (the official Desktop) is started by explorer on Windows, with its
* first window hidden. Started by this process, it would inherit the editor's right to take the
* foreground, and its hidden window would take keyboard focus from the editor seconds later.
* Node built-ins only.
*/
/** DSH Desktop's argument for a start with the tray only, no window; a running instance leaves its windows alone. */
const BACKGROUND_ARGUMENT = "--next-background";
/** The `.app` bundle whose main executable is `executable` (`…/Name.app/Contents/MacOS/Name`). */
function appBundle(executable) {
	const macos = posix.dirname(executable);
	const contents = posix.dirname(macos);
	const bundle = posix.dirname(contents);
	if (posix.basename(macos) !== "MacOS" || posix.basename(contents) !== "Contents" || !bundle.endsWith(".app")) return void 0;
	return bundle;
}
/**
* The DSH Desktop this launcher belongs to.
* @param executable - `process.execPath` of the launcher.
* @param platform - Node platform.
* @param electron - whether the launcher runs on Electron; a launcher on plain Node has no app to start.
* @returns how to start it, or undefined when there is none.
*/
function desktopLaunch(executable, platform, electron) {
	if (!electron) return void 0;
	if (platform === "darwin") {
		const bundle = appBundle(executable);
		if (bundle === void 0) return void 0;
		return {
			name: posix.basename(bundle, ".app"),
			command: "open",
			args: [
				"-n",
				"-g",
				bundle,
				"--args",
				BACKGROUND_ARGUMENT
			],
			waitForExit: true
		};
	}
	const base = (platform === "win32" ? win32 : posix).basename(executable);
	return {
		name: platform === "win32" ? base.replace(/\.exe$/iu, "") : base,
		command: executable,
		args: [BACKGROUND_ARGUMENT],
		waitForExit: false
	};
}
/** Variables that put Electron in Node mode or load code into Node: the app must start as itself. */
const NODE_MODE_VARIABLES = /^(?:ELECTRON_RUN_AS_NODE|ELECTRON_NO_ATTACH_CONSOLE|NODE_OPTIONS)$/iu;
/** The environment of a directly started app: this one without the Node-mode variables. */
function launchEnvironment(env) {
	return Object.fromEntries(Object.entries(env).filter(([name]) => !NODE_MODE_VARIABLES.test(name)));
}
/** Validated `DSH_AGENT_BRIDGE_PORT` override from environment, when configured. */
function envBridgePort(env) {
	const raw = env.DSH_AGENT_BRIDGE_PORT?.trim();
	if (!raw) return void 0;
	const parsed = Number(raw);
	return Number.isInteger(parsed) && parsed >= 0 && parsed <= 65535 ? parsed : void 0;
}
/**
* Explorer starts the app through the desktop's folder view (`ShellWindows.FindWindowSW` with SWC_DESKTOP 8 and
* SWFO_NEEDDISPATCH 1, then `IShellDispatch2.ShellExecute` with SW_HIDE 0), so the app is explorer's child and
* gets explorer's environment. First the script resolves the data directory that environment gives DSH: the
* user's `DSH_HOME`, else the machine's, else `~\.dsh` (`~` expanded like DSH does). Exit 3: another directory;
* exit 4: no desktop to ask. Inputs arrive as environment variables, never inside the script.
*/
const EXPLORER_START = [
	"$ErrorActionPreference = 'Stop'",
	"$homeVar = if ([string]::IsNullOrWhiteSpace($env:DSH_BRIDGE_START_HOME_VAR)) { 'DSH_HOME' } else { $env:DSH_BRIDGE_START_HOME_VAR }",
	"$defaultDir = if ([string]::IsNullOrWhiteSpace($env:DSH_BRIDGE_START_DEFAULT_DIR)) { '.dsh' } else { $env:DSH_BRIDGE_START_DEFAULT_DIR }",
	"$configured = [Environment]::GetEnvironmentVariable($homeVar, 'User')",
	"if ([string]::IsNullOrWhiteSpace($configured)) { $configured = [Environment]::GetEnvironmentVariable($homeVar, 'Machine') }",
	"if ([string]::IsNullOrWhiteSpace($configured)) { $configured = Join-Path $env:USERPROFILE $defaultDir } elseif ($configured -eq '~') { $configured = $env:USERPROFILE } elseif ($configured.StartsWith('~/') -or $configured.StartsWith('~\\')) { $configured = Join-Path $env:USERPROFILE $configured.Substring(2) }",
	"if ([IO.Path]::GetFullPath($configured).TrimEnd('\\') -ne [IO.Path]::GetFullPath($env:DSH_BRIDGE_START_HOME).TrimEnd('\\')) { exit 3 }",
	"$hwnd = 0",
	"$desktop = (New-Object -ComObject Shell.Application).Windows().FindWindowSW(0, $null, 8, [ref]$hwnd, 1)",
	"if ($null -eq $desktop) { exit 4 }",
	"$desktop.Document.Application.ShellExecute($env:DSH_BRIDGE_START_FILE, '', $env:DSH_BRIDGE_START_DIRECTORY, 'open', 0)",
	"[Console]::Out.WriteLine('started')"
].join("; ");
/** Append `--inspect=127.0.0.1:<port>` directly for executables, or after `--args` for macOS `open`. */
function withInspectArgument(command, args, port) {
	const flag = `--inspect=127.0.0.1:${port}`;
	if (command === "open") return args.includes("--args") ? [...args, flag] : [
		...args,
		"--args",
		flag
	];
	return [...args, flag];
}
/**
* Evaluated inside the launched Electron main process via CDP `Runtime.evaluate`.
* Swallows only the first `show()` of a top-level resizable window and immediately closes the inspector.
*/
const INSPECTOR_HIDE_FIRST_SHOW_SCRIPT = `(async () => {
  let inspector
  try {
    inspector = process.getBuiltinModule?.('node:inspector') ?? await import('node:inspector')
  } catch {}
  try {
    let electron
    try {
      const mod = await import('electron')
      electron = mod.default ?? mod
    } catch {}
    if (!electron) {
      electron = process.getBuiltinModule?.('node:module')?.createRequire?.(process.execPath)?.('electron')
    }
    const { app, BrowserWindow } = electron ?? {}
    if (!app || !BrowserWindow) return { ok: false, reason: 'no-electron' }
    const isMainWindow = (w) => typeof w?.isResizable === 'function' && w.isResizable()
      && (!w.getParentWindow || w.getParentWindow() === null)
    const alreadyVisible = BrowserWindow.getAllWindows().some(w => !w.isDestroyed() && w.isVisible() && isMainWindow(w))
    if (alreadyVisible) return { ok: false, reason: 'already-visible' }
    const findDescriptor = (start, name) => {
      let current = start
      while (current) {
        const desc = Object.getOwnPropertyDescriptor(current, name)
        if (desc && typeof desc.value === 'function') return { owner: current, descriptor: desc }
        current = Object.getPrototypeOf(current)
      }
      return undefined
    }
    const showFound = findDescriptor(BrowserWindow.prototype, 'show')
    if (!showFound) return { ok: false, reason: 'no-show-descriptor' }
    const focusFound = findDescriptor(BrowserWindow.prototype, 'focus')
    const maximizeFound = findDescriptor(BrowserWindow.prototype, 'maximize')
    let armed = true
    let suppressedWindow = null
    let followupScheduled = false
    let safetyTimer
    const restoreFollowups = () => {
      followupScheduled = false
      suppressedWindow = null
      if (focusFound) { try { Object.defineProperty(focusFound.owner, 'focus', focusFound.descriptor) } catch {} }
      if (maximizeFound) { try { Object.defineProperty(maximizeFound.owner, 'maximize', maximizeFound.descriptor) } catch {} }
      app.off('activate', restoreFollowups)
      app.off('second-instance', restoreFollowups)
      app.off('open-url', restoreFollowups)
    }
    const scheduleFollowupRestore = () => {
      if (followupScheduled) return
      followupScheduled = true
      app.once('activate', restoreFollowups)
      app.once('second-instance', restoreFollowups)
      app.once('open-url', restoreFollowups)
      queueMicrotask(restoreFollowups)
    }
    const restoreShow = () => {
      if (!armed) return
      armed = false
      try { Object.defineProperty(showFound.owner, 'show', showFound.descriptor) } catch {}
      if (safetyTimer !== undefined) { clearTimeout(safetyTimer); safetyTimer = undefined }
      app.off('activate', restoreAll)
      app.off('second-instance', restoreAll)
      app.off('open-url', restoreAll)
    }
    const restoreAll = () => {
      restoreShow()
      restoreFollowups()
    }
    if (focusFound) {
      const originalFocus = focusFound.descriptor.value
      Object.defineProperty(focusFound.owner, 'focus', {
        configurable: true,
        writable: true,
        enumerable: focusFound.descriptor.enumerable ?? false,
        value: function focus(...args) {
          if (this === suppressedWindow) return undefined
          return originalFocus.apply(this, args)
        },
      })
    }
    if (maximizeFound) {
      const originalMaximize = maximizeFound.descriptor.value
      Object.defineProperty(maximizeFound.owner, 'maximize', {
        configurable: true,
        writable: true,
        enumerable: maximizeFound.descriptor.enumerable ?? false,
        value: function maximize(...args) {
          if (this === suppressedWindow) return undefined
          if (armed && isMainWindow(this) && (typeof this?.isVisible !== 'function' || !this.isVisible())) {
            suppressedWindow = this
            scheduleFollowupRestore()
            return undefined
          }
          return originalMaximize.apply(this, args)
        },
      })
    }
    const originalShow = showFound.descriptor.value
    Object.defineProperty(showFound.owner, 'show', {
      configurable: true,
      writable: true,
      enumerable: showFound.descriptor.enumerable ?? false,
      value: function show(...args) {
        if (!armed) return originalShow.apply(this, args)
        if (!isMainWindow(this)) {
          restoreAll()
          return originalShow.apply(this, args)
        }
        restoreShow()
        suppressedWindow = this
        scheduleFollowupRestore()
        return undefined
      },
    })
    app.once('activate', restoreAll)
    app.once('second-instance', restoreAll)
    app.once('open-url', restoreAll)
    safetyTimer = setTimeout(restoreAll, 90_000)
    safetyTimer.unref?.()
    return { ok: true }
  } finally {
    const closeTimer = setTimeout(() => { try { inspector?.close?.() } catch {} }, 50)
    closeTimer.unref?.()
  }
})()`;
function reserveLoopbackPort() {
	return new Promise((resolve, reject) => {
		const server = createServer();
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const port = server.address()?.port;
			server.close((error) => {
				if (error) reject(error);
				else if (typeof port !== "number" || port <= 0) reject(/* @__PURE__ */ new Error("无法分配本机调试端口"));
				else resolve(port);
			});
		});
	});
}
function httpGetJson(port, path, timeoutMs) {
	return new Promise((resolve, reject) => {
		const req = request({
			host: "127.0.0.1",
			port,
			path,
			method: "GET",
			timeout: timeoutMs,
			agent: false
		}, (res) => {
			const chunks = [];
			res.on("data", (chunk) => chunks.push(chunk));
			res.on("error", reject);
			res.on("end", () => {
				if (res.statusCode !== 200) {
					reject(/* @__PURE__ */ new Error(`HTTP ${res.statusCode ?? "unknown"}`));
					return;
				}
				try {
					resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
				} catch (error) {
					reject(error instanceof Error ? error : new Error(String(error)));
				}
			});
		});
		req.once("timeout", () => req.destroy(/* @__PURE__ */ new Error("请求超时")));
		req.once("error", reject);
		req.end();
	});
}
async function pollInspectorWebSocketUrl(port, timeoutMs, signal) {
	const deadline = Date.now() + timeoutMs;
	let lastError;
	for (;;) {
		if (signal?.aborted) throw new Error("目标进程已提前退出");
		try {
			const list = await httpGetJson(port, "/json/list", 500);
			if (Array.isArray(list)) {
				for (const item of list) if (item && typeof item === "object" && typeof item.webSocketDebuggerUrl === "string") return item.webSocketDebuggerUrl;
			}
			lastError = /* @__PURE__ */ new Error("调试目标列表为空");
		} catch (error) {
			lastError = error;
		}
		if (signal?.aborted) throw new Error("目标进程已提前退出");
		if (Date.now() >= deadline) throw new Error(`等待调试端口超时：${lastError instanceof Error ? lastError.message : String(lastError)}`);
		await new Promise((resolve) => {
			if (signal?.aborted) {
				resolve();
				return;
			}
			const onAbort = () => {
				clearTimeout(timer);
				resolve();
			};
			const timer = setTimeout(() => {
				signal?.removeEventListener("abort", onAbort);
				resolve();
			}, 40);
			signal?.addEventListener("abort", onAbort, { once: true });
		});
	}
}
function encodeWsFrame(opcode, payload) {
	const mask = randomBytes(4);
	const len = payload.length;
	const extBytes = len < 126 ? 0 : len <= 65535 ? 2 : 8;
	const frame = Buffer.allocUnsafe(2 + extBytes + 4 + len);
	frame[0] = 128 | opcode & 15;
	if (len < 126) frame[1] = 128 | len;
	else if (len <= 65535) {
		frame[1] = 254;
		frame.writeUInt16BE(len, 2);
	} else {
		frame[1] = 255;
		frame.writeBigUInt64BE(BigInt(len), 2);
	}
	const maskOffset = 2 + extBytes;
	mask.copy(frame, maskOffset);
	const dataOffset = maskOffset + 4;
	for (let i = 0; i < len; i++) frame[dataOffset + i] = payload[i] ^ mask[i & 3];
	return frame;
}
function evalInspectorExpression(wsUrl, expression, timeoutMs) {
	return new Promise((resolve, reject) => {
		const url = new URL(wsUrl);
		const port = Number(url.port);
		if (!Number.isInteger(port) || port <= 0) {
			reject(/* @__PURE__ */ new Error(`无效的调试地址：${wsUrl}`));
			return;
		}
		let settled = false;
		let socketToClose;
		const timer = setTimeout(() => {
			fail(/* @__PURE__ */ new Error("调试执行超时"));
		}, timeoutMs);
		const cleanup = () => {
			clearTimeout(timer);
			try {
				socketToClose?.destroy();
			} catch {}
		};
		const succeed = (value) => {
			if (settled) return;
			settled = true;
			cleanup();
			resolve(value);
		};
		const fail = (error) => {
			if (settled) return;
			settled = true;
			cleanup();
			reject(error instanceof Error ? error : new Error(String(error)));
		};
		const req = request({
			host: "127.0.0.1",
			port,
			path: `${url.pathname}${url.search}`,
			method: "GET",
			agent: false,
			headers: {
				Upgrade: "websocket",
				Connection: "Upgrade",
				"Sec-WebSocket-Key": randomBytes(16).toString("base64"),
				"Sec-WebSocket-Version": "13"
			}
		});
		req.once("error", fail);
		req.once("response", (res) => {
			res.resume();
			fail(/* @__PURE__ */ new Error(`WebSocket 握手失败：HTTP ${res.statusCode ?? "unknown"}`));
		});
		req.once("upgrade", (_res, socket, head) => {
			socketToClose = socket;
			let incoming = head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
			let fragments = [];
			let fragmentOpcode = 0;
			const consumeFrames = () => {
				while (!settled && incoming.length >= 2) {
					const b0 = incoming[0];
					const b1 = incoming[1];
					const fin = (b0 & 128) !== 0;
					const opcode = b0 & 15;
					const masked = (b1 & 128) !== 0;
					let len = b1 & 127;
					let offset = 2;
					if (len === 126) {
						if (incoming.length < offset + 2) return;
						len = incoming.readUInt16BE(offset);
						offset += 2;
					} else if (len === 127) {
						if (incoming.length < offset + 8) return;
						len = Number(incoming.readBigUInt64BE(offset));
						offset += 8;
					}
					const maskLen = masked ? 4 : 0;
					if (incoming.length < offset + maskLen + len) return;
					const payload = Buffer.from(incoming.subarray(offset + maskLen, offset + maskLen + len));
					if (masked) {
						const maskKey = incoming.subarray(offset, offset + 4);
						for (let i = 0; i < payload.length; i++) payload[i] = payload[i] ^ maskKey[i & 3];
					}
					incoming = incoming.subarray(offset + maskLen + len);
					if (opcode === 8) {
						fail(/* @__PURE__ */ new Error("调试连接提前关闭"));
						return;
					}
					if (opcode === 9) {
						try {
							socket.write(encodeWsFrame(10, payload));
						} catch {}
						continue;
					}
					if (opcode === 1) {
						fragments = [payload];
						fragmentOpcode = 1;
					} else if (opcode === 0 && fragmentOpcode === 1) fragments.push(payload);
					else continue;
					if (fin && fragmentOpcode === 1) {
						const text = Buffer.concat(fragments).toString("utf8");
						fragments = [];
						fragmentOpcode = 0;
						let message;
						try {
							message = JSON.parse(text);
						} catch (error) {
							fail(error);
							return;
						}
						if (message.id !== 1) continue;
						if (message.error) {
							fail(new Error(typeof message.error.message === "string" ? message.error.message : JSON.stringify(message.error)));
							return;
						}
						if (message.result?.exceptionDetails) {
							const ex = message.result.exceptionDetails;
							const desc = typeof ex.exception?.description === "string" ? ex.exception.description : typeof ex.text === "string" ? ex.text : "Runtime.evaluate failed";
							fail(new Error(desc));
							return;
						}
						succeed(message.result?.result?.value);
						return;
					}
				}
			};
			socket.on("data", (chunk) => {
				incoming = incoming.length > 0 ? Buffer.concat([incoming, chunk]) : chunk;
				consumeFrames();
			});
			socket.once("error", fail);
			socket.once("close", () => fail(/* @__PURE__ */ new Error("调试连接已关闭")));
			consumeFrames();
			const requestPayload = Buffer.from(JSON.stringify({
				id: 1,
				method: "Runtime.evaluate",
				params: {
					expression,
					awaitPromise: true,
					returnByValue: true
				}
			}), "utf8");
			socket.write(encodeWsFrame(1, requestPayload));
		});
		req.end();
	});
}
/**
* Start the app. Resolves once it was handed to the system; DSH is not ready yet.
* @throws when the app cannot be started.
*/
async function startDesktop(launch, options = {}) {
	if (launch.hiddenStart !== void 0) {
		const notHidden = await startHidden(launch.command, launch.hiddenStart, options);
		return notHidden === void 0 ? {} : {
			child: await startDirectly(launch, options),
			notHidden
		};
	}
	if (launch.inspectorHiddenStart) return startInspectorHidden(launch, options);
	return { child: await startDirectly(launch, options) };
}
async function startInspectorHidden(launch, options) {
	const port = await (options.inspectPort ?? reserveLoopbackPort)();
	const child = await startDirectly({
		...launch,
		args: withInspectArgument(launch.command, launch.args, port)
	}, options);
	const controller = launch.waitForExit ? void 0 : new AbortController();
	const onExit = () => controller?.abort();
	if (controller) {
		child.once("exit", onExit);
		if (typeof child.exitCode === "number" || typeof child.signalCode === "string") controller.abort();
	}
	try {
		const outcome = await evalInspectorExpression(await pollInspectorWebSocketUrl(port, options.inspectTimeoutMs ?? 5e3, controller?.signal), INSPECTOR_HIDE_FIRST_SHOW_SCRIPT, 3e3);
		if (outcome?.ok === true) return { child };
		return {
			child,
			notHidden: outcome?.reason === "already-visible" ? "窗口在拦截前已显示" : `拦截未生效（${outcome?.reason ?? "未知原因"}）`
		};
	} catch (error) {
		return {
			child,
			notHidden: `无法连接调试端口以隐藏窗口：${error instanceof Error ? error.message : String(error)}`
		};
	} finally {
		if (controller) child.off("exit", onExit);
	}
}
/** Ask explorer to start `file` hidden. @returns why it did not, or undefined once it did. */
async function startHidden(file, hiddenStart, options) {
	const result = await (options.powershell ?? runPowerShell)(EXPLORER_START, {
		...launchEnvironment(options.env ?? process.env),
		DSH_BRIDGE_START_FILE: file,
		DSH_BRIDGE_START_DIRECTORY: win32.dirname(file),
		DSH_BRIDGE_START_HOME: hiddenStart.dshHome,
		...hiddenStart.homeEnvVar ? { DSH_BRIDGE_START_HOME_VAR: hiddenStart.homeEnvVar } : {},
		...hiddenStart.defaultHomeDir ? { DSH_BRIDGE_START_DEFAULT_DIR: hiddenStart.defaultHomeDir } : {}
	});
	if (result.code === 0 && /^started\r?$/mu.test(result.stdout)) return void 0;
	if (result.code === 3) return `资源管理器给新进程的数据目录不是 ${hiddenStart.dshHome}`;
	if (result.code === 4) return "没有找到资源管理器的桌面";
	const detail = result.stderr.trim().split(/\r?\n/u)[0] ?? "";
	if (result.code === null) return `无法运行 Windows PowerShell：${detail}`;
	return `Windows PowerShell 以 ${result.code} 退出${detail ? `：${detail}` : ""}`;
}
function startDirectly(launch, options) {
	const spawn$1 = options.spawn ?? spawn;
	return new Promise((resolve, reject) => {
		let child;
		try {
			child = spawn$1(launch.command, launch.args, {
				detached: !launch.waitForExit,
				stdio: "ignore",
				windowsHide: launch.windowsHide ?? false,
				...launch.shell ? { shell: true } : {},
				env: {
					...launchEnvironment(options.env ?? process.env),
					...launch.environment
				},
				...launch.cwd ? { cwd: launch.cwd } : {}
			});
		} catch (error) {
			reject(error instanceof Error ? error : new Error(String(error)));
			return;
		}
		child.once("error", reject);
		if (launch.waitForExit) child.once("exit", (code, signal) => {
			if (code === 0) resolve(child);
			else reject(/* @__PURE__ */ new Error(`${launch.command} 以 ${code ?? signal} 退出`));
		});
		else child.once("spawn", () => {
			child.unref();
			resolve(child);
		});
	});
}
function createDirectoryWakeup(dir, onEvent) {
	let watcher;
	let watchingTarget = false;
	let closed = false;
	const closeWatcher = () => {
		if (!watcher) return;
		try {
			watcher.close();
		} catch {}
		watcher = void 0;
		watchingTarget = false;
	};
	const refresh = () => {
		if (closed || watchingTarget) return;
		const wasWatchingAncestor = watcher !== void 0;
		closeWatcher();
		try {
			watcher = watch(dir, { persistent: false }, () => onEvent());
			watcher.on("error", () => {
				closeWatcher();
			});
			watchingTarget = true;
			if (wasWatchingAncestor) onEvent();
			return;
		} catch {}
		let candidate = dirname(dir);
		for (;;) try {
			watcher = watch(candidate, { persistent: false }, () => {
				refresh();
				onEvent();
			});
			watcher.on("error", () => {
				closeWatcher();
			});
			return;
		} catch {
			const next = dirname(candidate);
			if (next === candidate) return;
			candidate = next;
		}
	};
	refresh();
	return {
		refresh,
		close: () => {
			closed = true;
			closeWatcher();
		}
	};
}
/** Whether a local Router TCP endpoint is currently accepting connections. */
function isEndpointReachable(routerUrl, timeoutMs = 500) {
	let parsed;
	try {
		parsed = new URL(routerUrl);
	} catch {
		return Promise.resolve(false);
	}
	const host = parsed.hostname.replace(/^\[(.*)\]$/u, "$1");
	const port = Number(parsed.port || (parsed.protocol === "wss:" || parsed.protocol === "https:" ? 443 : parsed.protocol === "ws:" || parsed.protocol === "http:" ? 80 : 0));
	if (!host || !Number.isInteger(port) || port <= 0 || port > 65535) return Promise.resolve(false);
	return new Promise((resolve) => {
		let settled = false;
		const socket = createConnection({
			host,
			port
		});
		const finish = (reachable) => {
			if (settled) return;
			settled = true;
			socket.destroy();
			resolve(reachable);
		};
		socket.setTimeout(timeoutMs);
		socket.once("connect", () => finish(true));
		socket.once("timeout", () => finish(false));
		socket.once("error", () => finish(false));
	});
}
/** Check whether a local TCP host/port can be bound cleanly before launching a fixed-port server. */
function probeListenPort(port, host = "127.0.0.1") {
	if (!Number.isInteger(port) || port <= 0 || port > 65535) return Promise.resolve("error");
	return new Promise((resolve) => {
		const server = createServer();
		let settled = false;
		const finish = (outcome) => {
			if (settled) return;
			settled = true;
			resolve(outcome);
		};
		server.once("error", (error) => {
			finish(error.code === "EADDRINUSE" ? "busy" : "error");
		});
		server.listen(port, host, () => {
			server.close(() => finish("available"));
		});
	});
}
function abortError(signal) {
	return signal.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("已取消启动等待");
}
function waitForNextAttempt(intervalMs, wakeup, signal) {
	if (signal?.aborted) return Promise.reject(abortError(signal));
	const coalesceMs = Math.min(intervalMs, 15);
	return new Promise((resolve, reject) => {
		let settled = false;
		let coalesceTimer;
		let pollTimer;
		const cleanup = () => {
			delete wakeup.wake;
			if (pollTimer !== void 0) clearTimeout(pollTimer);
			if (coalesceTimer !== void 0) clearTimeout(coalesceTimer);
			signal?.removeEventListener("abort", onAbort);
		};
		const finish = () => {
			if (settled) return;
			settled = true;
			cleanup();
			resolve();
		};
		const onAbort = () => {
			if (settled) return;
			settled = true;
			cleanup();
			reject(abortError(signal));
		};
		signal?.addEventListener("abort", onAbort, { once: true });
		if (wakeup.dirty) {
			wakeup.dirty = false;
			coalesceTimer = setTimeout(finish, coalesceMs);
			return;
		}
		pollTimer = setTimeout(finish, intervalMs);
		wakeup.wake = () => {
			if (settled || coalesceTimer !== void 0) return;
			wakeup.dirty = false;
			if (pollTimer !== void 0) clearTimeout(pollTimer);
			coalesceTimer = setTimeout(finish, coalesceMs);
		};
	});
}
/**
* Connect once DSH is ready: retry while `retryable` accepts the failure, until `timeoutMs` passed.
* @returns the connection.
* @throws the last failure when the time is up, or the first one `retryable` rejects.
*/
async function waitForDsh(connect, retryable, options) {
	const intervalMs = options.intervalMs ?? 500;
	const deadline = Date.now() + options.timeoutMs;
	const wakeup = { dirty: false };
	const dirWatch = options.watchDir ? createDirectoryWakeup(options.watchDir, () => {
		wakeup.dirty = true;
		wakeup.wake?.();
	}) : void 0;
	try {
		for (;;) {
			await waitForNextAttempt(intervalMs, wakeup, options.signal);
			dirWatch?.refresh();
			try {
				return await connect();
			} catch (error) {
				if (!retryable(error) || Date.now() >= deadline) throw error;
			}
		}
	} finally {
		dirWatch?.close();
	}
}
/**
* Wait for the plugin of a DSH that already runs: `connect` is retried as in {@link waitForDsh}, and every `checkMs`
* (2000 by default) `running` says whether a DSH still runs. Once none does, such as an app that was still quitting
* when the launcher looked, the wait ends, so that the launcher starts one instead of waiting for a plugin that cannot come.
* @returns the connection, or undefined once no DSH runs.
* @throws the last failure when the time is up while a DSH still runs, or the first one `retryable` rejects.
*/
async function waitWhileRunning(connect, retryable, running, options) {
	const intervalMs = options.intervalMs ?? 500;
	const deadline = Date.now() + options.timeoutMs;
	const checkMs = options.checkMs ?? 2e3;
	let check = Date.now() + checkMs;
	const wakeup = { dirty: false };
	const dirWatch = options.watchDir ? createDirectoryWakeup(options.watchDir, () => {
		wakeup.dirty = true;
		wakeup.wake?.();
	}) : void 0;
	try {
		for (;;) {
			await waitForNextAttempt(intervalMs, wakeup, options.signal);
			dirWatch?.refresh();
			try {
				return await connect();
			} catch (error) {
				if (!retryable(error) || Date.now() >= deadline) throw error;
			}
			if (Date.now() >= check) {
				if (!await running()) return void 0;
				check = Date.now() + checkMs;
			}
		}
	} finally {
		dirWatch?.close();
	}
}
async function exists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}
function bundledCli(executable, platform) {
	const bundle = platform === "darwin" ? appBundle(executable) : void 0;
	const resources = platform === "darwin" ? bundle ? join(bundle, "Contents", "Resources") : void 0 : join(dirname(executable), "resources");
	return resources ? join(resources, "app.asar", "dsh", "node_modules", "@deepseek-ai", "dsh-desktop-host", "lib", "cli.js") : void 0;
}
async function checkProfile(dshHome, name) {
	const invalid = (reason) => ({
		name,
		valid: false,
		reason
	});
	if (!/^[\w-]{1,80}$/u.test(name)) return invalid("Invalid Profile name");
	if (name.toLowerCase() === "desktop") return invalid("Desktop owns this Profile; the CLI cannot start it");
	try {
		const root = await realpath(join(dshHome, "profiles"));
		const directory = await realpath(join(root, name));
		if (relative(root, directory).startsWith("..")) return invalid("Profile resolves outside the profiles directory");
		const pkg = JSON.parse(await readFile(join(directory, "package.json"), "utf8"));
		const bundles = pkg.dsh?.profile?.bundles;
		if (!Array.isArray(bundles) || !bundles.includes("@deepseek-ai/dsh-web-app")) return invalid("This release supports existing Web Profiles with --no-open");
		if (!bundles.includes("@agents-anywhere/dsh-agent-bridge")) return invalid("Enable Agent Bridge in this Profile first");
		if (!pkg.dependencies?.["@agents-anywhere/dsh-agent-bridge"]) return invalid("Install Agent Bridge in this Profile first");
		return {
			name,
			valid: true,
			reason: "Web Profile and ACP bundle declared; startup will verify the live endpoint"
		};
	} catch {
		return invalid("Cannot read this existing Profile");
	}
}
async function listProfiles(dshHome) {
	let names;
	try {
		names = await readdir(join(dshHome, "profiles"));
	} catch {
		return [];
	}
	return Promise.all(names.filter((name) => /^[\w-]{1,80}$/u.test(name)).sort().map((name) => checkProfile(dshHome, name)));
}
async function cliLaunch(executable, platform, dshHome, profile, env = process.env) {
	const entry = bundledCli(executable, platform);
	if (!entry || !await exists(entry)) throw new Error("This installation does not provide the official Desktop CLI");
	const check = await checkProfile(dshHome, profile);
	if (!check.valid) throw new Error(check.reason);
	const bridgePort = envBridgePort(env);
	return {
		name: `DSH (${profile})`,
		command: executable,
		args: [
			"--expose-internals",
			entry,
			"--profile",
			profile,
			"--no-open",
			"--port",
			"0"
		],
		waitForExit: false,
		windowsHide: true,
		killOnFailure: true,
		environment: {
			ELECTRON_RUN_AS_NODE: "1",
			DSH_HOME: resolve(dshHome),
			...bridgePort !== void 0 ? { DSH_AGENT_BRIDGE_PORT: String(bridgePort) } : {}
		},
		cwd: join(dshHome, "profiles", profile)
	};
}
// src/cli-web-options.ts
function isValidPort(port) {
	return Number.isInteger(port) && (port === 0 || port >= 1024 && port <= 65535);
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
// src/json-store.ts
/** Shared atomic owner-only (0600) JSON file persistence for machine-local bridge preferences. */
async function writePrivateJson(home, name, data) {
	await mkdir(home, {
		recursive: true,
		mode: 448
	});
	const temp = join(home, `.${name}.${randomUUID()}.tmp`);
	try {
		await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, {
			flag: "wx",
			mode: 384
		});
		await rename(temp, join(home, name));
	} finally {
		await rm(temp, { force: true });
	}
}
function createJsonStore(options) {
	const path = (home) => join(home, options.filename);
	const read = async (home) => {
		try {
			return options.parse(JSON.parse(await readFile(path(home), "utf8")));
		} catch (error) {
			if (error.code === "ENOENT") return options.defaults();
			throw new Error(options.repairHint, { cause: error });
		}
	};
	const write = async (home, raw) => {
		const parsed = options.parse(raw);
		await writePrivateJson(home, options.filename, parsed);
		return parsed;
	};
	const patch = async (home, rawPatch, merge) => {
		const next = merge(rawPatch, await read(home).catch(() => options.defaults()));
		await writePrivateJson(home, options.filename, next);
		return next;
	};
	return {
		path,
		read,
		write,
		patch
	};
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
const DEFAULT_PLACEMENT_SETTINGS = {
	sidebar: true,
	conversation: false,
	version: 3
};
const DEFAULT_ROUTER_SETTINGS = { port: 0 };
const DEFAULT_STREAM_SETTINGS = { optimizeLargeOutput: true };
const DEFAULT_CONNECTOR_SETTINGS = {
	enabled: true,
	serverUrl: ""
};
const DEFAULT_ORCHES_SETTINGS = { enabled: true };
const DEFAULT_STARTUP = {
	enabled: true,
	mode: "desktop",
	timeoutSeconds: 90,
	profile: ""
};
// src/startup-settings.ts
/** Machine-local launch preferences survive Host shutdown; atomic owner-only files. */
function parseStartup(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid startup settings");
	const s = value;
	if (typeof s.enabled !== "boolean" || s.mode !== "desktop" && s.mode !== "cli" || typeof s.timeoutSeconds !== "number" || !Number.isInteger(s.timeoutSeconds) || s.timeoutSeconds < 1 || s.timeoutSeconds > 600 || typeof s.profile !== "string" || s.profile !== "" && !/^[\w-]{1,80}$/u.test(s.profile)) throw new Error("Invalid startup settings: timeout must be 1–600 seconds; profile must be a simple name");
	if (s.mode === "cli" && (!s.profile || s.profile.toLowerCase() === "desktop")) throw new Error("Select a CLI Profile; desktop is reserved for the Desktop app");
	if (s.defaultApp !== void 0 && (typeof s.defaultApp !== "string" || !/^[a-f0-9]{24}$/u.test(s.defaultApp))) throw new Error("Invalid default application");
	const applications = {};
	if (s.applications !== void 0) {
		if (!s.applications || typeof s.applications !== "object" || Array.isArray(s.applications)) throw new Error("Invalid application settings");
		for (const [id, raw] of Object.entries(s.applications)) {
			if (!/^[a-f0-9]{24}$/u.test(id) || !raw || typeof raw !== "object") throw new Error("Invalid application settings");
			const entry = raw;
			const parsed = parseStartup({
				enabled: true,
				timeoutSeconds: 90,
				mode: entry.mode,
				profile: entry.profile
			});
			if (typeof entry.dshHome !== "string" || !entry.dshHome) throw new Error("Missing application data directory");
			applications[id] = {
				mode: parsed.mode,
				profile: parsed.profile,
				dshHome: entry.dshHome
			};
		}
	}
	const cliWeb = {};
	if (s.cliWeb !== void 0) {
		if (!s.cliWeb || typeof s.cliWeb !== "object" || Array.isArray(s.cliWeb)) throw new Error("Invalid CLI web startup options");
		for (const [id, raw] of Object.entries(s.cliWeb)) {
			if (!/^[a-f0-9]{24}$/u.test(id)) throw new Error("Invalid application ID in CLI web startup options");
			const normalized = normalizeCliWebOptions(raw);
			if (normalized) cliWeb[id] = normalized;
		}
	}
	return {
		enabled: s.enabled,
		mode: s.mode,
		timeoutSeconds: s.timeoutSeconds,
		profile: s.profile,
		...typeof s.defaultApp === "string" ? { defaultApp: s.defaultApp } : {},
		...s.applications === void 0 ? {} : { applications },
		...Object.keys(cliWeb).length > 0 ? { cliWeb } : {}
	};
}
const startupStore = createJsonStore({
	filename: "startup.json",
	defaults: () => ({ ...DEFAULT_STARTUP }),
	parse: parseStartup,
	repairHint: "Cannot read ACP startup settings; repair startup.json in the ACP directory"
});
const readStartup = startupStore.read;
async function writeStartup(home, value) {
	await startupStore.write(home, value);
}
// src/startup-lock.ts
/** Serialize editor-triggered starts. A lock whose owner is gone is reclaimed; a live one is never stolen. */
/** A new lock names its owner one small write after it appears: one that still names none by then was left by a killed process. */
const OWNERLESS_MS = 2e3;
function ownerPid(text) {
	try {
		const { pid } = JSON.parse(text);
		return typeof pid === "number" && Number.isSafeInteger(pid) && pid > 0 ? pid : void 0;
	} catch {
		return;
	}
}
/** The lock at `path`, with what tells it from a newer lock of the same name. */
async function readLock(path) {
	try {
		const { ino, mtimeNs } = await stat(path, { bigint: true });
		return {
			id: `${ino}:${mtimeNs}`,
			text: await readFile(path, "utf8")
		};
	} catch {
		return;
	}
}
async function withStartupLock(home, timeoutMs, run, name = "startup.lock", ownerlessMs = OWNERLESS_MS, signal) {
	if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("已取消启动等待");
	await mkdir(home, {
		recursive: true,
		mode: 448
	});
	const path = join(home, name);
	const owner = JSON.stringify({
		pid: process.pid,
		id: randomUUID()
	});
	const deadline = Date.now() + timeoutMs;
	const pollMs = Math.min(100, Math.max(10, Math.floor(ownerlessMs / 5)));
	let ownerless;
	for (;;) {
		if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("已取消启动等待");
		try {
			await writeFile(path, owner, {
				flag: "wx",
				mode: 384
			});
			break;
		} catch (error) {
			if (error.code !== "EEXIST") throw error;
		}
		const lock = await readLock(path);
		if (lock) {
			const pid = ownerPid(lock.text);
			if (pid === void 0 && ownerless?.id !== lock.id) ownerless = {
				id: lock.id,
				since: Date.now()
			};
			if ((pid === void 0 ? Date.now() - ownerless.since >= ownerlessMs : !processAlive(pid)) && (await readLock(path))?.id === lock.id) await rm(path, { force: true }).catch(() => void 0);
		}
		if (Date.now() >= deadline) throw new Error("Another editor is still starting DSH. Wait and reconnect.");
		try {
			await setTimeout$1(pollMs, void 0, signal ? { signal } : void 0);
		} catch (error) {
			if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : error;
			throw error;
		}
	}
	try {
		return await run();
	} finally {
		if (await readFile(path, "utf8").catch(() => "") === owner) await rm(path, { force: true });
	}
}
// src/applications.ts
/** Persistent application identities. The shared launcher is only a transport, never the selection. */
const exec = promisify(execFile);
function asPlainObject(value) {
	return value && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
async function readExact(handle, length, position) {
	const buffer = Buffer.allocUnsafe(length);
	let total = 0;
	while (total < length) {
		const { bytesRead } = await handle.read(buffer, total, length - total, position + total);
		if (bytesRead === 0) return void 0;
		total += bytesRead;
	}
	return buffer;
}
/** Read top-level `package.json` directly from an Electron ASAR binary archive (Chromium Pickle header). */
async function readAsarPackageJson(asarPath) {
	let handle;
	try {
		handle = await open(asarPath, "r");
		const preamble = await readExact(handle, 16, 0);
		if (!preamble) return void 0;
		const headerSize = preamble.readUInt32LE(4);
		const jsonLength = preamble.readUInt32LE(12);
		if (headerSize <= 8 || headerSize > 67108864 || jsonLength <= 0 || jsonLength > headerSize - 8) return void 0;
		const headerBuffer = await readExact(handle, jsonLength, 16);
		if (!headerBuffer) return void 0;
		const entry = asPlainObject(asPlainObject(asPlainObject(JSON.parse(headerBuffer.toString("utf8")))?.files)?.["package.json"]);
		if (!entry || entry.unpacked) return void 0;
		if (typeof entry.size !== "number" || !Number.isInteger(entry.size) || entry.size < 0 || entry.size > 4194304) return void 0;
		const offset = Number(entry.offset);
		if (!Number.isSafeInteger(offset) || offset < 0) return void 0;
		const payload = await readExact(handle, entry.size, 8 + headerSize + offset);
		if (!payload) return void 0;
		return asPlainObject(JSON.parse(payload.toString("utf8")));
	} catch {
		return;
	} finally {
		await handle?.close().catch(() => void 0);
	}
}
/** Read packaged desktop `package.json`, falling back from Electron asar fs to direct binary ASAR parsing and unpacked `resources/app`. */
async function readPackagedMetadata(runtime) {
	const resources = join(dirname(runtime), "resources");
	for (const candidate of [
		() => readFile(join(resources, "app.asar", "package.json"), "utf8").then((raw) => asPlainObject(JSON.parse(raw))),
		() => readAsarPackageJson(join(resources, "app.asar")),
		() => readFile(join(resources, "app", "package.json"), "utf8").then((raw) => asPlainObject(JSON.parse(raw)))
	]) try {
		const pkg = await candidate();
		if (pkg) return pkg;
	} catch {}
}
const WEB_APP_BUNDLE = "@deepseek-ai/dsh-web-app";
function isWinPath(path) {
	return /^[A-Za-z]:[\\/]|^\\\\/u.test(path);
}
function pathsEqual(left, right, platform = process.platform) {
	return platform === "win32" || isWinPath(left) || isWinPath(right) ? left.toLowerCase() === right.toLowerCase() : left === right;
}
async function readJsonObject(filePath) {
	try {
		return asPlainObject(JSON.parse(await readFile(filePath, "utf8")));
	} catch {
		return;
	}
}
async function isWebProfile(profileDirectory, runtimeInfo) {
	if (runtimeInfo?.hasWebApp || runtimeInfo?.startedBundles?.includes(WEB_APP_BUNDLE)) return true;
	const bundles = asPlainObject(asPlainObject((await readJsonObject(join(profileDirectory, "package.json")))?.dsh)?.profile)?.bundles;
	return Array.isArray(bundles) && bundles.includes(WEB_APP_BUNDLE);
}
async function isBundledCliLaunch(runtime, platform, entryScript) {
	if (!entryScript) return void 0;
	const bundled = bundledCli(runtime, platform);
	if (!bundled || !await exists(bundled)) return void 0;
	const [realBundled, realEntry] = await Promise.all([realpath(bundled).catch(() => bundled), realpath(entryScript).catch(() => entryScript)]);
	return pathsEqual(realBundled, realEntry, platform) ? realBundled : void 0;
}
function extractBinDsh(pkg) {
	if (typeof pkg.bin === "string") return pkg.bin || void 0;
	const dshBin = asPlainObject(pkg.bin)?.dsh;
	return typeof dshBin === "string" && dshBin ? dshBin : void 0;
}
async function resolveCliPackage(installAnchor, entryScript) {
	let anchorPkg;
	if (installAnchor) {
		anchorPkg = await readJsonObject(installAnchor);
		if (anchorPkg) {
			const binRel = extractBinDsh(anchorPkg);
			if (binRel) {
				const candidate = join(dirname(installAnchor), binRel);
				if (await exists(candidate)) return {
					cliEntry: await realpath(candidate).catch(() => candidate),
					bundleId: typeof anchorPkg.name === "string" ? anchorPkg.name : "",
					version: typeof anchorPkg.version === "string" ? anchorPkg.version : ""
				};
			}
		}
	}
	if (entryScript && await exists(entryScript)) {
		const realEntry = await realpath(entryScript).catch(() => entryScript);
		let dir = dirname(realEntry);
		for (let depth = 0; depth < 4; depth++) {
			const pkg = await readJsonObject(join(dir, "package.json"));
			const binRel = pkg ? extractBinDsh(pkg) : void 0;
			if (pkg && (pkg.name === "@deepseek-ai/dsh" || binRel !== void 0)) {
				let cliEntry;
				if (binRel) {
					const binCandidate = join(dir, binRel);
					if (await exists(binCandidate)) cliEntry = await realpath(binCandidate).catch(() => binCandidate);
				}
				if (!cliEntry && /\.[cm]?js$/iu.test(realEntry)) cliEntry = realEntry;
				if (cliEntry) return {
					cliEntry,
					bundleId: typeof pkg.name === "string" ? pkg.name : "",
					version: typeof pkg.version === "string" ? pkg.version : ""
				};
			}
			const parent = dirname(dir);
			if (parent === dir) break;
			dir = parent;
		}
	}
	return {
		bundleId: typeof anchorPkg?.name === "string" ? anchorPkg.name : "",
		version: typeof anchorPkg?.version === "string" ? anchorPkg.version : ""
	};
}
async function identifyApplication(launcher, profileDirectory, bridgeVersion, runtimeInfo) {
	if (!launcher.dshHome) return void 0;
	const platform = runtimeInfo?.platform ?? process.platform;
	const runtime = await realpath(launcher.runtime).catch(() => launcher.runtime);
	const dshHome = await realpath(launcher.dshHome).catch(() => launcher.dshHome);
	const rawProfileDir = runtimeInfo?.dir || profileDirectory;
	const resolvedProfileDir = await realpath(rawProfileDir).catch(() => rawProfileDir);
	const profile = runtimeInfo?.name?.trim() || basename(resolvedProfileDir);
	const bundledEntry = launcher.electron ? await isBundledCliLaunch(runtime, platform, runtimeInfo?.entryScript) : void 0;
	if (!launcher.electron || bundledEntry !== void 0) {
		if (!/^[\w-]{1,80}$/u.test(profile) || profile.toLowerCase() === "desktop") return void 0;
		if (!pathsEqual(resolvedProfileDir, await realpath(join(dshHome, "profiles", profile)).catch(() => join(dshHome, "profiles", profile)), platform)) return void 0;
		if (!await isWebProfile(resolvedProfileDir, runtimeInfo)) return void 0;
		let cliEntry = bundledEntry;
		let bundleId = "@deepseek-ai/dsh";
		let version = "";
		if (bundledEntry !== void 0) {
			const pkg = runtimeInfo?.installAnchor ? await readJsonObject(runtimeInfo.installAnchor) : void 0;
			if (typeof pkg?.name === "string" && pkg.name) bundleId = pkg.name;
			if (typeof pkg?.version === "string") version = pkg.version;
		} else {
			const resolved = await resolveCliPackage(runtimeInfo?.installAnchor, runtimeInfo?.entryScript);
			cliEntry = resolved.cliEntry;
			if (resolved.bundleId) bundleId = resolved.bundleId;
			version = resolved.version;
		}
		if (!cliEntry) return void 0;
		return {
			id: applicationId(runtime, dshHome, resolvedProfileDir),
			kind: "cli",
			bundleId,
			name: "DSH CLI",
			version,
			bridgeVersion,
			dshHome,
			profileDirectory: resolvedProfileDir,
			profile,
			background: true,
			registeredAt: (/* @__PURE__ */ new Date()).toISOString(),
			launcher: {
				...launcher,
				runtime,
				dshHome
			},
			cliEntry
		};
	}
	const bundle = appBundle(runtime);
	let bundleId = "", version = "", name = bundle ? basename(bundle, ".app") : basename(runtime).replace(/\.exe$/iu, "");
	if (platform === "darwin" && bundle) {
		const { stdout } = await exec("/usr/bin/plutil", [
			"-convert",
			"json",
			"-o",
			"-",
			join(bundle, "Contents", "Info.plist")
		]);
		const info = JSON.parse(stdout);
		bundleId = String(info.CFBundleIdentifier ?? "");
		version = String(info.CFBundleShortVersionString ?? "");
		name = String(info.CFBundleDisplayName ?? info.CFBundleName ?? name);
	} else {
		const pkg = await readPackagedMetadata(runtime);
		if (pkg) {
			const build = asPlainObject(pkg.build);
			bundleId = String(build?.appId ?? pkg.name ?? "");
			version = String(pkg.version ?? "");
			name = String(build?.productName ?? name);
		}
	}
	const kind = applicationKind(bundleId || name);
	const identified = {
		id: applicationId(runtime, dshHome, resolvedProfileDir),
		kind,
		bundleId,
		name,
		version,
		bridgeVersion,
		dshHome,
		profileDirectory: resolvedProfileDir,
		profile,
		background: supportsBackgroundVersion(kind, version) ?? false,
		registeredAt: (/* @__PURE__ */ new Date()).toISOString(),
		launcher: {
			...launcher,
			runtime,
			dshHome
		}
	};
	if (isBareElectronApplication(identified)) return void 0;
	return identified;
}
async function applications(home) {
	const directory = join(home, "apps");
	const result = [];
	for (const name of await readdir(directory).catch(() => [])) {
		if (!/^[a-f0-9]{24}\.json$/u.test(name)) continue;
		try {
			const a = parseApplication(JSON.parse(await readFile(join(directory, name), "utf8")));
			if (!a || `${a.id}.json` !== name || !APPLICATION_KINDS.includes(a.kind) || typeof a.registeredAt !== "string" || typeof a.name !== "string" || typeof a.profile !== "string" || typeof a.background !== "boolean" || typeof a.launcher?.runtime !== "string" || typeof a.launcher.script !== "string" || typeof a.dshHome !== "string" || typeof a.profileDirectory !== "string") continue;
			if (await exists(a.launcher.runtime) && await exists(a.launcher.script) && (a.kind !== "cli" || Boolean(a.cliEntry) && await exists(a.cliEntry))) result.push(a);
		} catch {}
	}
	return result.sort((a, b) => a.id.localeCompare(b.id));
}
function defaultApplication(apps, preferred) {
	return apps.find((a) => a.id === preferred) ?? [...apps].sort((a, b) => Number(!a.background) - Number(!b.background) || a.registeredAt.localeCompare(b.registeredAt) || a.id.localeCompare(b.id))[0];
}
async function registerApplication(home, app) {
	await withStartupLock(home, 1e4, async () => {
		const previous = (await applications(home)).find((a) => a.id === app.id);
		await mkdir(join(home, "apps"), {
			recursive: true,
			mode: 448
		});
		await writePrivateJson(join(home, "apps"), `${app.id}.json`, {
			...app,
			registeredAt: previous?.registeredAt ?? app.registeredAt
		});
		const settings = await readStartup(home).catch(() => void 0);
		if (settings && !settings.defaultApp) await writeStartup(home, {
			...settings,
			defaultApp: app.id
		});
	}, "applications.lock");
}
async function unregisterApplication(home, id) {
	await rm(join(home, "apps", `${id}.json`), { force: true });
}
async function reconcileStartupSettings(home, remaining, removedId) {
	let settings;
	try {
		settings = await readStartup(home);
	} catch {
		return;
	}
	const ids = new Set(remaining.map((app) => app.id));
	let changed = false;
	if (settings.defaultApp && (!ids.has(settings.defaultApp) || settings.defaultApp === removedId)) {
		const fallback = defaultApplication([...remaining]);
		if (fallback) settings.defaultApp = fallback.id;
		else delete settings.defaultApp;
		changed = true;
	}
	if (settings.applications) {
		for (const key of Object.keys(settings.applications)) if (!ids.has(key) || key === removedId) {
			delete settings.applications[key];
			changed = true;
		}
		if (Object.keys(settings.applications).length === 0) {
			delete settings.applications;
			changed = true;
		}
	}
	if (settings.cliWeb) {
		for (const key of Object.keys(settings.cliWeb)) if (!ids.has(key) || key === removedId) {
			delete settings.cliWeb[key];
			changed = true;
		}
		if (Object.keys(settings.cliWeb).length === 0) {
			delete settings.cliWeb;
			changed = true;
		}
	}
	if (changed) await writeStartup(home, settings);
}
async function removeApplication(home, id) {
	if (!/^[a-f0-9]{24}$/u.test(id)) throw new Error("Invalid application ID");
	await withStartupLock(home, 1e4, async () => {
		await unregisterApplication(home, id);
		await reconcileStartupSettings(home, await applications(home), id);
	}, "applications.lock");
}
async function detectApplications(home, options = {}) {
	const platform = options.platform ?? process.platform;
	const { surviving, pruned } = await withStartupLock(home, 1e4, async () => {
		const directory = join(home, "apps");
		const result = [];
		let prunedCount = 0;
		for (const name of await readdir(directory).catch(() => [])) {
			if (!/^[a-f0-9]{24}\.json$/u.test(name)) continue;
			const filePath = join(directory, name);
			let parsed;
			try {
				parsed = parseApplication(JSON.parse(await readFile(filePath, "utf8")));
			} catch {
				parsed = void 0;
			}
			if (!parsed || `${parsed.id}.json` !== name || !await exists(parsed.launcher.runtime) || !await exists(parsed.launcher.script) || parsed.kind === "cli" && (!parsed.cliEntry || !await exists(parsed.cliEntry))) {
				await rm(filePath, { force: true }).catch(() => void 0);
				prunedCount++;
				continue;
			}
			result.push(parsed);
		}
		const sorted = result.sort((a, b) => a.id.localeCompare(b.id));
		await reconcileStartupSettings(home, sorted);
		return {
			surviving: sorted,
			pruned: prunedCount
		};
	}, "applications.lock");
	const settings = await readStartup(home).catch(() => void 0);
	const liveRecords = options.liveRecords ?? [];
	const liveMatchedIds = /* @__PURE__ */ new Set();
	const liveMatchedRuntimes = /* @__PURE__ */ new Set();
	for (const rec of liveRecords) {
		if (rec.launcher?.runtime) liveMatchedRuntimes.add(rec.launcher.runtime);
		for (const app of surviving) if (rec.application?.id === app.id || rec.launcher?.runtime === app.launcher.runtime && rec.profile_directory === app.profileDirectory) liveMatchedIds.add(app.id);
	}
	const appsForProcessCheck = surviving.filter((app) => app.id !== options.currentAppId && !liveMatchedIds.has(app.id) && (app.kind === "cli" || !liveMatchedRuntimes.has(app.launcher.runtime)));
	const processMatched = appsForProcessCheck.length > 0 ? await (options.runningProcesses ?? runningApplications)(appsForProcessCheck).catch(() => []) : [];
	const processMatchedIds = new Set(processMatched.map((app) => app.id));
	const results = await Promise.all(surviving.map(async (app) => {
		const issues = [];
		if (!await exists(app.profileDirectory)) issues.push({
			code: "missing-profile",
			path: app.profileDirectory
		});
		const scoped = settings?.applications?.[app.id];
		if (scoped?.mode === "cli") {
			const cliEntry = bundledCli(app.launcher.runtime, platform);
			if (!cliEntry || !await exists(cliEntry)) issues.push({
				code: "invalid-cli-profile",
				reason: "This installation does not provide the official Desktop CLI"
			});
			else {
				const check = await checkProfile(app.dshHome, scoped.profile);
				if (!check.valid) issues.push({
					code: "invalid-cli-profile",
					reason: check.reason
				});
			}
		} else if (!applicationLaunch(app, platform)) issues.push({ code: "invalid-launch" });
		const current = Boolean(options.currentAppId && app.id === options.currentAppId);
		const running = current || liveMatchedIds.has(app.id) || processMatchedIds.has(app.id);
		return {
			id: app.id,
			ok: issues.length === 0,
			running,
			current,
			issues
		};
	}));
	return {
		applications: surviving,
		detection: {
			checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
			pruned,
			results
		}
	};
}
function selectApplication(apps, selector, preferred) {
	if (!selector) return defaultApplication(apps, preferred);
	const matches = apps.filter((a) => a.id === selector || a.kind === selector);
	if (matches.length !== 1) throw new Error(`Application ${selector}: ${matches.length ? "multiple installations; use the application ID shown in the panel" : "not registered; open it and enable ACP first"}`);
	return matches[0];
}
function buildCliPathEnv(app, platform, env) {
	const path = platform === "win32" ? win32 : posix;
	const pathEnv = {};
	if (!app.launcher.electron && path.isAbsolute(app.launcher.runtime)) {
		const runtimeDir = path.dirname(app.launcher.runtime);
		const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
		const currentPath = env[pathKey] ?? "";
		const sep = platform === "win32" ? ";" : ":";
		if (!currentPath.split(sep).filter(Boolean).some((entry) => platform === "win32" ? entry.toLowerCase() === runtimeDir.toLowerCase() : entry === runtimeDir)) pathEnv[pathKey] = currentPath ? `${runtimeDir}${sep}${currentPath}` : runtimeDir;
	}
	return pathEnv;
}
function applicationLaunch(app, platform = process.platform, env = process.env, cliWeb) {
	if (app.kind === "cli") {
		if (!app.cliEntry || !/^[\w-]{1,80}$/u.test(app.profile) || app.profile.toLowerCase() === "desktop") return void 0;
		const bridgePort = envBridgePort(env);
		const pathEnv = buildCliPathEnv(app, platform, env);
		const checkedCommand = cliWeb?.command ? validateCliWebCommand(cliWeb.command) : void 0;
		if (checkedCommand?.valid && checkedCommand.command) return {
			name: `${app.name} (${app.profile})`,
			command: checkedCommand.command,
			args: [],
			shell: true,
			waitForExit: false,
			windowsHide: true,
			killOnFailure: true,
			cwd: app.profileDirectory,
			environment: {
				DSH_HOME: app.dshHome,
				...pathEnv,
				...bridgePort !== void 0 ? { DSH_AGENT_BRIDGE_PORT: String(bridgePort) } : {}
			}
		};
		const checkedHost = cliWeb?.host ? validateCliWebHost(cliWeb.host) : void 0;
		const host = checkedHost?.valid && checkedHost.host ? checkedHost.host : void 0;
		const port = typeof cliWeb?.port === "number" && isValidPort(cliWeb.port) ? cliWeb.port : void 0;
		return {
			name: `${app.name} (${app.profile})`,
			command: app.launcher.runtime,
			args: [
				...app.launcher.electron ? ["--expose-internals"] : [],
				app.cliEntry,
				"--profile",
				app.profile,
				"--no-open",
				...host ? ["--host", host] : [],
				...port !== void 0 ? ["--port", String(port)] : []
			],
			waitForExit: false,
			windowsHide: true,
			killOnFailure: true,
			cwd: app.profileDirectory,
			environment: {
				...app.launcher.electron ? { ELECTRON_RUN_AS_NODE: "1" } : {},
				DSH_HOME: app.dshHome,
				...pathEnv,
				...bridgePort !== void 0 ? { DSH_AGENT_BRIDGE_PORT: String(bridgePort) } : {}
			}
		};
	}
	const launch = desktopLaunch(app.launcher.runtime, platform, app.launcher.electron);
	if (!launch) return void 0;
	const bridgePort = envBridgePort(env);
	const background = applicationSupportsBackground(app);
	const isNextFamily = app.kind === "next" || app.kind === "beta";
	const hiddenStart = platform === "win32" && !background && !isNextFamily ? { dshHome: app.dshHome } : void 0;
	const inspectorHiddenStart = !background && (platform === "darwin" || platform === "win32" && isNextFamily);
	return {
		...launch,
		name: app.name,
		environment: {
			DSH_HOME: app.dshHome,
			...isNextFamily ? { DSH_DESKTOP_NEXT_HOME: app.dshHome } : {},
			...bridgePort !== void 0 ? { DSH_AGENT_BRIDGE_PORT: String(bridgePort) } : {}
		},
		args: platform === "darwin" ? [
			...background ? ["-n"] : [],
			"-g",
			appBundle(app.launcher.runtime),
			"--env",
			`DSH_HOME=${app.dshHome}`,
			...isNextFamily ? ["--env", `DSH_DESKTOP_NEXT_HOME=${app.dshHome}`] : [],
			...bridgePort !== void 0 ? ["--env", `DSH_AGENT_BRIDGE_PORT=${bridgePort}`] : [],
			...background ? ["--args", "--next-background"] : []
		] : background ? ["--next-background"] : [],
		...hiddenStart ? { hiddenStart } : {},
		...inspectorHiddenStart ? { inspectorHiddenStart: true } : {}
	};
}
/** Inspect main application processes before launching, including those whose plugin is not ready yet. */
async function runningApplications(apps, options = {}) {
	if (!apps.length) return [];
	const platform = options.platform ?? process.platform;
	const env = options.env ?? process.env;
	const ownPid = options.ownPid ?? process.pid;
	let rows;
	if (platform === "win32") rows = await queryWindowsProcesses(apps.map((app) => win32.basename(app.launcher.runtime)), {
		env,
		excludePid: ownPid,
		...options.tasklist ? { tasklist: options.tasklist } : {},
		...options.powershell ? { powershell: options.powershell } : {}
	});
	else {
		const { stdout } = await exec("ps", ["-axo", "pid=,args="]);
		rows = stdout.split("\n").map((line) => {
			const m = /^\s*(\d+)\s+(.*)$/u.exec(line);
			return {
				pid: Number(m?.[1]),
				command: m?.[2] ?? ""
			};
		});
	}
	return applicationsInProcesses(apps, rows, ownPid);
}
function isAuxiliaryProcessArgs(rest) {
	if (isCrashpadArgs(rest) || isChromiumHelperArgs(rest)) return true;
	if (/(?:^|\s)--expose-internals(?:\s|$)/iu.test(rest)) return true;
	if (/\.(?:[cm]?[jt]sx?|node)"?(?:\s|$)/iu.test(rest)) return true;
	if (/(?:^|\s)(?:-[epcrv]|--eval|--print|--check|--require|--import|--loader|--experimental-loader|--input-type|--run|--test|--no-warnings|--max-old-space-size|--inspect-brk)(?:=|\s|$)/u.test(rest)) return true;
	if (/(?:^|[\s"'\\/])(?:desktop-entry\.mjs|aa-connector|dsh-agent-bridge)(?:["'\s]|$)|[\\/]node_modules[\\/]\.bin[\\/]/iu.test(rest)) return true;
	return false;
}
const NODE_VALUE_FLAGS = /* @__PURE__ */ new Set([
	"-r",
	"--require",
	"--import",
	"--loader",
	"--experimental-loader",
	"--input-type",
	"--env-file",
	"--env-file-if-exists",
	"-C",
	"--conditions",
	"--max-old-space-size",
	"--inspect",
	"--inspect-brk",
	"--inspect-port",
	"--title"
]);
const NODE_NON_SCRIPT_FLAGS = /^(?:-[epcvhi]|--eval|--print|--check|--version|--help|--interactive|--run|--test|--completion-bash)(?:=|$)/u;
const DSH_DUMP_OR_VERSION_FLAGS = /* @__PURE__ */ new Set([
	"-V",
	"--version",
	"--dump-config",
	"--dump-config-schema",
	"--dump-default-config"
]);
function consumePathPrefix(text, target, win) {
	const trimmed = text.trimStart();
	if (!trimmed) return void 0;
	if (trimmed.startsWith("\"")) {
		const close = trimmed.indexOf("\"", 1);
		if (close < 0) return void 0;
		const candidate = trimmed.slice(1, close);
		const after = trimmed.slice(close + 1);
		if (pathsEqual(candidate, target, win ? "win32" : "linux") && (after === "" || /^\s/u.test(after))) return after;
		return;
	}
	const normTarget = win ? target.toLowerCase() : target;
	if (!(win ? trimmed.toLowerCase() : trimmed).startsWith(normTarget)) return void 0;
	const after = trimmed.slice(target.length);
	return after === "" || /^\s/u.test(after) ? after : void 0;
}
function consumeLeadingToken(text) {
	const trimmed = text.trimStart();
	if (!trimmed) return void 0;
	const match = trimmed.startsWith("\"") ? /^"([^"\n]*)"(.*)$/su.exec(trimmed) : /^(\S+)(.*)$/su.exec(trimmed);
	if (!match) return void 0;
	const rest = match[2] ?? "";
	if (trimmed.startsWith("\"") && rest !== "" && !/^\s/u.test(rest)) return void 0;
	return {
		token: match[1] ?? "",
		rest
	};
}
function tokenizeArgs(input) {
	const tokens = [];
	let i = 0;
	while (i < input.length) {
		while (i < input.length && /\s/u.test(input[i])) i++;
		if (i >= input.length) break;
		let token = "";
		let quote;
		while (i < input.length) {
			const ch = input[i];
			if (quote) {
				if (ch === quote) {
					quote = void 0;
					i++;
				} else {
					token += ch;
					i++;
				}
			} else if (ch === "\"" || ch === "'") {
				quote = ch;
				i++;
			} else if (/\s/u.test(ch)) break;
			else {
				token += ch;
				i++;
			}
		}
		tokens.push(token);
	}
	return tokens;
}
/** Extract the target profile booted by a `dsh` CLI invocation, or undefined for plugin/help/dump/version commands. */
function extractDshCliProfile(args) {
	if (args.length === 0 || args[0] === "plugin") return void 0;
	if (args.some((arg) => arg === "-h" || arg === "--help")) return void 0;
	let profile;
	if (!args[0].startsWith("-")) {
		profile = args[0];
		for (let i = 1; i < args.length; i++) {
			const arg = args[i];
			if (DSH_DUMP_OR_VERSION_FLAGS.has(arg)) return void 0;
			if (arg === "--from-default-profile" || arg === "--patch") {
				i++;
				continue;
			}
			if (arg.startsWith("--from-default-profile=") || arg.startsWith("--patch=")) continue;
			break;
		}
	} else for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (DSH_DUMP_OR_VERSION_FLAGS.has(arg)) return void 0;
		if (arg === "--profile") {
			const next = args[++i];
			if (next === void 0 || next.startsWith("-")) return void 0;
			profile = next;
		} else if (arg.startsWith("--profile=")) profile = arg.slice(10);
		else if (arg === "--from-default-profile" || arg === "--patch") i++;
		else if (arg.startsWith("--from-default-profile=") || arg.startsWith("--patch=")) continue;
		else break;
	}
	if (!profile || profile.toLowerCase() === "desktop" || !/^[\w-]{1,80}$/u.test(profile)) return void 0;
	return profile;
}
function skipLeadingNodeFlags(input) {
	let rest = input;
	for (;;) {
		const trimmed = rest.trimStart();
		if (!trimmed.startsWith("-")) return trimmed;
		const next = consumeLeadingToken(trimmed);
		if (!next) return void 0;
		if (next.token === "--") return next.rest;
		if (NODE_NON_SCRIPT_FLAGS.test(next.token)) return void 0;
		if (NODE_VALUE_FLAGS.has(next.token)) {
			const value = consumeLeadingToken(next.rest);
			if (!value) return void 0;
			rest = value.rest;
			continue;
		}
		rest = next.rest;
	}
}
function matchesCliProcess(app, row) {
	if (app.kind !== "cli" || !app.cliEntry) return false;
	const win = isWinPath(app.launcher.runtime) || isWinPath(app.cliEntry);
	if (isCrashpadArgs(row.command) || isChromiumHelperArgs(row.command)) return false;
	let rest = consumePathPrefix(row.command, app.launcher.runtime, win);
	if (rest === void 0) {
		const tok = consumeLeadingToken(row.command);
		if (!tok) return false;
		if (row.executablePath && pathsEqual(row.executablePath, app.launcher.runtime, win ? "win32" : "linux")) rest = tok.rest;
		else if (!app.launcher.electron) {
			const exeBase = win32.basename(tok.token).toLowerCase();
			if (exeBase === "node" || exeBase === "node.exe") rest = tok.rest;
		}
	}
	if (rest === void 0) return false;
	const afterFlags = skipLeadingNodeFlags(rest);
	if (afterFlags === void 0) return false;
	let afterScript = consumePathPrefix(afterFlags, app.cliEntry, win);
	if (afterScript === void 0 && !app.launcher.electron) {
		const tok = consumeLeadingToken(afterFlags);
		if (tok && /(?:^|[/\\])dsh(?:\.[cm]?js)?$/iu.test(tok.token)) afterScript = tok.rest;
	}
	if (afterScript === void 0) return false;
	return extractDshCliProfile(tokenizeArgs(afterScript)) === app.profile;
}
function applicationsInProcesses(apps, rows, ownPid = process.pid) {
	return apps.filter((app) => {
		const win = isWinPath(app.launcher.runtime);
		const runtime = win ? app.launcher.runtime.toLowerCase() : app.launcher.runtime;
		return rows.some((row) => {
			if (row.pid === ownPid) return false;
			if (!row.command.trim()) return false;
			if (app.kind === "cli") return matchesCliProcess(app, row);
			const command = row.command.replace(/^"([^"\n]+)"/u, "$1");
			let rest;
			if ((win ? command.toLowerCase() : command).startsWith(runtime)) {
				const after = command.slice(app.launcher.runtime.length);
				if (after === "" || /^\s/u.test(after)) rest = after;
			} else if (row.executablePath && (win ? row.executablePath.toLowerCase() : row.executablePath) === runtime) rest = row.command.replace(/^(?:"[^"\n]+"|\S+)/u, "");
			if (rest === void 0) return false;
			return !isAuxiliaryProcessArgs(rest);
		});
	});
}
// src/connector-settings.ts
/** Machine-local Agents Anywhere Connector preferences (`connector.json`) and shared data directory resolution. */
const DEFAULT_CONNECTOR_SERVER_URL = "https://v3.agents-anywhere.com/api/control";
function normalizeServerUrl(raw) {
	if (typeof raw !== "string") throw new Error("Invalid server URL");
	const trimmed = raw.trim().replace(/\/+$/u, "");
	if (trimmed === "") return "";
	let parsed;
	try {
		parsed = new URL(trimmed);
	} catch {
		throw new Error("Server URL must be a valid http:// or https:// URL");
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new Error("Server URL must use http:// or https://");
	return trimmed;
}
function parseConnectorSettings(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid connector settings");
	const record = value;
	if (typeof record.enabled !== "boolean") throw new Error("Invalid connector settings: enabled must be a boolean");
	if (record.autoUpdate !== void 0 && typeof record.autoUpdate !== "boolean") throw new Error("Invalid connector settings: autoUpdate must be a boolean");
	const serverUrl = record.serverUrl === void 0 ? "" : normalizeServerUrl(record.serverUrl);
	return {
		enabled: record.enabled,
		serverUrl,
		...record.autoUpdate !== void 0 ? { autoUpdate: record.autoUpdate } : {}
	};
}
const connectorStore = createJsonStore({
	filename: "connector.json",
	defaults: () => ({ ...DEFAULT_CONNECTOR_SETTINGS }),
	parse: parseConnectorSettings,
	repairHint: "Cannot read connector settings; save Connector preferences in the panel to repair connector.json"
});
connectorStore.path;
const readConnectorSettings = connectorStore.read;
const writeConnectorSettings = connectorStore.write;
// src/host/log.ts
/** Error text without request content: only the error's own message and code. */
function describe(error) {
	if (error instanceof Error) {
		const code = error.code;
		return `${error.name}${typeof code === "string" || typeof code === "number" ? ` [${code}]` : ""}: ${error.message}`;
	}
	return String(error);
}
function fromCordis(logger) {
	const write = (level) => (message, error) => {
		try {
			if (error === void 0) logger[level]("%s", message);
			else logger[level]("%s: %s", message, describe(error));
		} catch {}
	};
	return {
		debug: write("debug"),
		info: write("info"),
		warn: write("warn"),
		error: write("error")
	};
}
const silentLog = {
	debug() {},
	info() {},
	warn() {},
	error() {}
};
export { queryWindowsProcesses as $, MANAGEMENT_PATH as A, DEFAULT_WATCH_MAX_BUFFERED_BYTES as At, exists as B, CONNECTOR_LOGS_PATH as C, inferMediaType as Ct, DEFAULT_ROUTER_SETTINGS as D, safeCodeFence as Dt, DEFAULT_PLACEMENT_SETTINGS as E, renderAapPartsToText as Et, createJsonStore as F, sortTurns as Ft, launchEnvironment as G, appBundle as H, writePrivateJson as I, waitForDsh as J, probeListenPort as K, bundledCli as L, PLACEMENT_PATH as M, applyWatchEvent as Mt, RUNTIME_LOGS_PATH as N, createClientSessionView as Nt, DEFAULT_STARTUP as O, uriLeafName as Ot, STARTUP_DIAGNOSTICS_PATH as P, sortItems as Pt, parseTasklistCsv as Q, checkProfile as R, CONNECTIONS_PATH as S, formatAapSnippet as St, DEFAULT_ORCHES_SETTINGS as T, normalizeAapToolKind as Tt, desktopLaunch as U, listProfiles as V, isEndpointReachable as W, isChromiumHelperArgs as X, waitWhileRunning as Y, isCrashpadArgs as Z, unregisterApplication as _, aapLocationsToStandard as _t, normalizeServerUrl as a, findModelSelection as at, readStartup as b, displayFileUri as bt, applicationLaunch as c, findReasoningEffortSelection as ct, detectApplications as d, partitionPermissionButtons as dt, runTasklist as et, identifyApplication as f, permissionToneForId as ft, selectApplication as g, aapDiffsToStandard as gt, runningApplications as h, MIME_EXTENSIONS as ht, DEFAULT_CONNECTOR_SERVER_URL as i, classifySelectionRole as it, OPEN_LOGS_DIR_PATH as j, eventCoalesceKey as jt, DEFAULT_STREAM_SETTINGS as k, CoalescingWatchQueue as kt, applications as l, isFullAccessPermissionPreset as lt, removeApplication as m, toAcpPermissionKind as mt, fromCordis as n, SET_SESSION_TITLE as nt, readConnectorSettings as o, findPermissionSelection as ot, registerApplication as p, pickAutoApproveButton as pt, startDesktop as q, silentLog as r, parseSessionTitle as rt, writeConnectorSettings as s, findPlanToggleSelection as st, describe as t, terminateProcessTree as tt, defaultApplication as u, matchPermissionOption as ut, withStartupLock as v, aapUsageToTokenCounts as vt, DEFAULT_CONNECTOR_SETTINGS as w, isBase64 as wt, writeStartup as x, formatAapFileRef as xt, parseStartup as y, clipText as yt, cliLaunch as z };

//# sourceMappingURL=log-ChSimiGI.js.map
