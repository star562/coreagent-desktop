import { A as AAP_MESHCALL_SESSIONS_SERVICE, F as AapError, I as cap, M as createAapMeshServices, a as mapAgentInfo, c as writeRecord, d as endpointsDirectory, f as launchInfoPath, g as routerAuthPath, h as routerAuthDirectory, i as ensureAgentReady, k as AAP_MESHCALL_AGENTS_SERVICE, l as defaultConnectorDataDir, m as logsDirectory, o as processAlive, p as launcherPath, r as connectConnector, s as readRecords, u as defaultHome, v as PROTOCOL, y as RPC_SERVICE } from "./connector-client-DO_LIxW7.js";
import { $ as queryWindowsProcesses, A as MANAGEMENT_PATH, B as exists, C as CONNECTOR_LOGS_PATH, Ct as inferMediaType, D as DEFAULT_ROUTER_SETTINGS, Dt as safeCodeFence, E as DEFAULT_PLACEMENT_SETTINGS, Et as renderAapPartsToText, F as createJsonStore, Ft as sortTurns, G as launchEnvironment, H as appBundle, I as writePrivateJson, L as bundledCli, M as PLACEMENT_PATH, Mt as applyWatchEvent, N as RUNTIME_LOGS_PATH, Nt as createClientSessionView, O as DEFAULT_STARTUP, Ot as uriLeafName, P as STARTUP_DIAGNOSTICS_PATH, Pt as sortItems, Q as parseTasklistCsv, R as checkProfile, S as CONNECTIONS_PATH, St as formatAapSnippet, T as DEFAULT_ORCHES_SETTINGS, Tt as normalizeAapToolKind, U as desktopLaunch, V as listProfiles, X as isChromiumHelperArgs, Z as isCrashpadArgs, _ as unregisterApplication, _t as aapLocationsToStandard, a as normalizeServerUrl, at as findModelSelection, b as readStartup, bt as displayFileUri, ct as findReasoningEffortSelection, d as detectApplications, dt as partitionPermissionButtons, et as runTasklist, f as identifyApplication, ft as permissionToneForId, gt as aapDiffsToStandard, j as OPEN_LOGS_DIR_PATH, k as DEFAULT_STREAM_SETTINGS, kt as CoalescingWatchQueue, l as applications, lt as isFullAccessPermissionPreset, m as removeApplication, n as fromCordis, nt as SET_SESSION_TITLE, o as readConnectorSettings, ot as findPermissionSelection, p as registerApplication, pt as pickAutoApproveButton, r as silentLog, rt as parseSessionTitle, s as writeConnectorSettings, st as findPlanToggleSelection, tt as terminateProcessTree, u as defaultApplication, ut as matchPermissionOption, vt as aapUsageToTokenCounts, w as DEFAULT_CONNECTOR_SETTINGS, wt as isBase64, x as writeStartup, xt as formatAapFileRef, y as parseStartup, yt as clipText$1 } from "./log-ChSimiGI.js";
import { createRequire } from "node:module";
import z from "@deepseek-ai/schemastery";
import path, { basename, dirname, extname, isAbsolute, join, posix, resolve, win32 } from "node:path";
import { fileURLToPath } from "node:url";
import { PROTOCOL_VERSION, RequestError, agent, methods } from "@agentclientprotocol/sdk";
import { createHash, randomBytes, randomUUID, verify } from "node:crypto";
import { validateHeaderName, validateHeaderValue } from "node:http";
import fs, { constants, existsSync, readFileSync } from "node:fs";
import { LocalRouter, Mesh, Router, findRouterBinary, method, query, service, z as z$1 } from "meshcall";
import { resolveDshHome } from "@deepseek-ai/dsh-home-paths";
import { access, appendFile, chmod, lstat, mkdir, open, readFile, readdir, readlink, realpath, rename, rm, rmdir, stat, unlink, writeFile } from "node:fs/promises";
import { format, promisify, stripVTControlCharacters } from "node:util";
import { performance } from "node:perf_hooks";
import { setTimeout as setTimeout$1 } from "node:timers/promises";
import { execFile, spawn } from "node:child_process";
import { userInfo } from "node:os";
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/engine.js
const DEFAULT_SNAPSHOT_MAX_TURNS = 50;
/** Slim session header projection for sidebar / index listings (strips heavy per-session catalogs). */
function projectSessionSummary(session) {
	const cloned = structuredClone(session);
	cloned.selections = [];
	cloned.commands = [];
	cloned.actions = [];
	return cloned;
}
/**
* Projects a session header for snapshot / live watch streams.
* When `includeCommands === false`, strips `session.commands` while preserving `compact` capability flags
* on `session.capabilities` so clients can render compact actions without fetching the full command catalog.
*/
function projectSessionForWatch(session, includeCommands = true) {
	const cloned = structuredClone(session);
	if (includeCommands) return cloned;
	const compactCmd = cloned.commands.find((c) => c.name === "compact" || c.id === "compact");
	const capabilities = { ...cloned.capabilities };
	if (capabilities.compact === void 0) capabilities.compact = compactCmd ? cap(true, !compactCmd.disabled) : cap(false, false);
	if (capabilities.compact_instructions === void 0) capabilities.compact_instructions = Boolean(compactCmd && compactCmd.args?.mode !== "none") ? cap(true, !compactCmd?.disabled) : cap(false, false);
	cloned.capabilities = capabilities;
	cloned.commands = [];
	return cloned;
}
function sliceTurnsTail(turns, maxTurns) {
	const sorted = sortTurns([...turns.values()]);
	if (maxTurns <= 0) return {
		turns: [],
		has_more: sorted.length > 0
	};
	if (sorted.length <= maxTurns) return {
		turns: sorted,
		has_more: false
	};
	return {
		turns: sorted.slice(sorted.length - maxTurns),
		has_more: true
	};
}
function sliceTimelineBefore(turns, maxTurns, beforeTurnSeq) {
	if (!Number.isInteger(maxTurns) || maxTurns <= 0) throw new AapError("invalid_argument", `max_turns must be a positive integer, got ${maxTurns}`);
	const sorted = sortTurns([...turns.values()]).filter((t) => beforeTurnSeq === void 0 ? true : t.seq < beforeTurnSeq);
	if (sorted.length <= maxTurns) return {
		turns: sorted,
		has_more: false
	};
	return {
		turns: sorted.slice(sorted.length - maxTurns),
		has_more: true
	};
}
/**
* Reusable in-memory state projection & pub/sub engine for Native AAP Agents and Adapters.
* Enforces all AAP v0.1 invariants out of the box (strictly monotonic seq, immutable IDs per epoch,
* non-blocking send dedup, Slot interaction bubbling, first-responder interaction closure, and max_turns bounds).
*/
var AapSessionEngine = class {
	maxWatchBufferedFrames;
	maxWatchBufferedBytes;
	agents = /* @__PURE__ */ new Map();
	agentWatchers = /* @__PURE__ */ new Set();
	sessions = /* @__PURE__ */ new Map();
	sessionsWatchers = /* @__PURE__ */ new Set();
	constructor(options = {}) {
		this.maxWatchBufferedFrames = Math.max(1, options.maxWatchBufferedFrames ?? 512);
		this.maxWatchBufferedBytes = Math.max(1, options.maxWatchBufferedBytes ?? 8388608);
	}
	upsertAgent(agent) {
		this.agents.set(agent.id, structuredClone(agent));
		for (const watcher of this.agentWatchers) {
			if (watcher.isResyncPending) continue;
			watcher.push({
				type: "agent_upsert",
				agent: structuredClone(agent)
			});
		}
	}
	removeAgent(agentId) {
		if (!this.agents.delete(agentId)) return;
		for (const watcher of this.agentWatchers) {
			if (watcher.isResyncPending) continue;
			watcher.push({
				type: "agent_deleted",
				agent_id: agentId
			});
		}
	}
	getAgents() {
		return [...this.agents.values()].map((a) => structuredClone(a));
	}
	watchAgents(signal) {
		const queue = new CoalescingWatchQueue({
			maxBufferedFrames: this.maxWatchBufferedFrames,
			maxBufferedBytes: this.maxWatchBufferedBytes,
			buildSnapshot: () => ({
				type: "agents_snapshot",
				agents: this.getAgents()
			}),
			onClose: () => {
				this.agentWatchers.delete(queue);
			}
		});
		this.agentWatchers.add(queue);
		queue.observeAbort(signal);
		queue.push({
			type: "agents_snapshot",
			agents: this.getAgents()
		});
		return queue;
	}
	hasSession(sessionId) {
		return this.sessions.has(sessionId);
	}
	registerSession(session, options) {
		const record = {
			session: structuredClone(session),
			baseStatus: session.status,
			load: options?.load ? structuredClone(options.load) : { state: "ready" },
			epoch: options?.epoch ?? `ep_${randomUUID()}`,
			turns: /* @__PURE__ */ new Map(),
			nextTurnSeq: 1,
			nextItemSeqByTurn: /* @__PURE__ */ new Map(),
			queued: [],
			interactions: /* @__PURE__ */ new Map(),
			closedInteractionIds: /* @__PURE__ */ new Set(),
			slots: /* @__PURE__ */ new Map(),
			slotBaseStatus: /* @__PURE__ */ new Map(),
			clientMsgCache: /* @__PURE__ */ new Map(),
			pendingSends: /* @__PURE__ */ new Map(),
			watchers: /* @__PURE__ */ new Set(),
			slotsWatchers: /* @__PURE__ */ new Set(),
			slotWatchers: /* @__PURE__ */ new Map()
		};
		this.recomputeDerivedSessionFields(record);
		this.sessions.set(session.id, record);
		this.broadcastSessionHeader(record);
		return structuredClone(record.session);
	}
	requireRecord(sessionId) {
		const rec = this.sessions.get(sessionId);
		if (!rec) throw new AapError("not_found", `Session not found: ${sessionId}`);
		return rec;
	}
	recomputeDerivedSessionFields(rec) {
		const blockingInteractions = [...rec.interactions.values()].filter((i) => i.blocking);
		rec.session.pending_interaction_count = blockingInteractions.length;
		rec.session.turn_count = rec.turns.size;
		if (blockingInteractions.length > 0 && rec.baseStatus !== "error") rec.session.status = "waiting_interaction";
		else rec.session.status = rec.baseStatus;
		for (const [slotId, slotRec] of rec.slots.entries()) {
			const base = rec.slotBaseStatus.get(slotId) ?? slotRec.summary.status;
			const nextStatus = blockingInteractions.some((i) => i.slot_id === slotId) && base !== "failed" && base !== "cancelled" && base !== "completed" ? "waiting_interaction" : base;
			if (slotRec.summary.status !== nextStatus) slotRec.summary = {
				...slotRec.summary,
				status: nextStatus
			};
		}
	}
	matchesSessionFilter(session, filter) {
		if (filter.agent && session.agent.id !== filter.agent) return false;
		if (filter.cwd && session.cwd !== filter.cwd) return false;
		return true;
	}
	broadcastSessionHeader(rec) {
		for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "session_upsert",
				session: projectSessionForWatch(rec.session, w.includeCommands)
			});
		}
		for (const sw of this.sessionsWatchers) {
			if (sw.queue.isResyncPending) continue;
			if (this.matchesSessionFilter(rec.session, sw)) sw.queue.push({
				type: "session_upsert",
				session: sw.summaryOnly ? projectSessionSummary(rec.session) : structuredClone(rec.session)
			});
		}
	}
	getSession(sessionId) {
		return structuredClone(this.requireRecord(sessionId).session);
	}
	listSessions(filter = {}) {
		const matched = [...this.sessions.values()].map((r) => filter.summaryOnly ? projectSessionSummary(r.session) : structuredClone(r.session)).filter((s) => this.matchesSessionFilter(s, filter)).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
		return filter.limit !== void 0 ? matched.slice(0, filter.limit) : matched;
	}
	watchSessions(filter = {}, signal) {
		const entry = {
			queue: new CoalescingWatchQueue({
				maxBufferedFrames: this.maxWatchBufferedFrames,
				maxBufferedBytes: this.maxWatchBufferedBytes,
				buildSnapshot: () => ({
					type: "sessions_snapshot",
					sessions: this.listSessions(filter)
				}),
				onClose: () => {
					this.sessionsWatchers.delete(entry);
				}
			}),
			agent: filter.agent,
			cwd: filter.cwd,
			summaryOnly: Boolean(filter.summaryOnly)
		};
		this.sessionsWatchers.add(entry);
		entry.queue.observeAbort(signal);
		entry.queue.push({
			type: "sessions_snapshot",
			sessions: this.listSessions(filter)
		});
		return entry.queue;
	}
	updateSession(sessionId, updater) {
		const rec = this.requireRecord(sessionId);
		const updated = updater(structuredClone(rec.session));
		rec.session = updated;
		rec.baseStatus = updated.status === "waiting_interaction" ? rec.baseStatus : updated.status;
		this.recomputeDerivedSessionFields(rec);
		this.broadcastSessionHeader(rec);
		return structuredClone(rec.session);
	}
	setSessionStatus(sessionId, status, updatedAt = (/* @__PURE__ */ new Date()).toISOString()) {
		const rec = this.requireRecord(sessionId);
		rec.baseStatus = status;
		rec.session.updated_at = updatedAt;
		this.recomputeDerivedSessionFields(rec);
		this.broadcastSessionHeader(rec);
		return structuredClone(rec.session);
	}
	setLoadState(sessionId, load) {
		const rec = this.requireRecord(sessionId);
		rec.load = structuredClone(load);
		for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "load_upsert",
				load: structuredClone(load)
			});
		}
	}
	deleteSession(sessionId) {
		const rec = this.requireRecord(sessionId);
		this.sessions.delete(sessionId);
		for (const w of rec.watchers) {
			w.queue.push({
				type: "session_deleted",
				session_id: sessionId
			});
			w.queue.close();
		}
		for (const sw of rec.slotsWatchers) sw.queue.close();
		for (const set of rec.slotWatchers.values()) for (const sw of set) sw.queue.close();
		for (const sw of this.sessionsWatchers) {
			if (sw.queue.isResyncPending) continue;
			sw.queue.push({
				type: "session_deleted",
				session_id: sessionId
			});
		}
	}
	getEpoch(sessionId) {
		return this.requireRecord(sessionId).epoch;
	}
	getCommands(sessionId) {
		return structuredClone(this.requireRecord(sessionId).session.commands);
	}
	getSlots(sessionId, kinds) {
		const rec = this.requireRecord(sessionId);
		const kindSet = kinds ? new Set(kinds) : null;
		const out = [];
		for (const slotRec of rec.slots.values()) {
			if (kindSet && !kindSet.has(slotRec.kind)) continue;
			out.push(structuredClone(slotRec.summary));
		}
		return out;
	}
	watchSlots(sessionId, kinds, signal) {
		const rec = this.requireRecord(sessionId);
		const watcher = {
			kinds: kinds ? new Set(kinds) : null,
			queue: new CoalescingWatchQueue({
				maxBufferedFrames: this.maxWatchBufferedFrames,
				maxBufferedBytes: this.maxWatchBufferedBytes,
				buildSnapshot: () => this.sessions.has(sessionId) ? {
					type: "slots_snapshot",
					slots: this.getSlots(sessionId, kinds)
				} : null,
				onClose: () => {
					rec.slotsWatchers.delete(watcher);
				}
			})
		};
		rec.slotsWatchers.add(watcher);
		watcher.queue.observeAbort(signal);
		watcher.queue.push({
			type: "slots_snapshot",
			slots: this.getSlots(sessionId, kinds)
		});
		return watcher.queue;
	}
	getSnapshot(sessionId, maxTurns = DEFAULT_SNAPSHOT_MAX_TURNS, options) {
		const rec = this.requireRecord(sessionId);
		const { turns, has_more } = sliceTurnsTail(rec.turns, maxTurns);
		const includeCommands = options?.includeCommands !== false;
		const kindSet = options?.slotKinds ? new Set(options.slotKinds) : null;
		const slots = [];
		for (const s of rec.slots.values()) {
			if (kindSet && !kindSet.has(s.kind)) continue;
			slots.push(structuredClone(s.summary));
		}
		return {
			session: projectSessionForWatch(rec.session, includeCommands),
			load: structuredClone(rec.load),
			epoch: rec.epoch,
			turns: structuredClone(turns),
			has_more,
			queued: structuredClone(rec.queued),
			interactions: [...rec.interactions.values()].map((i) => structuredClone(i)),
			slots
		};
	}
	getTimeline(params) {
		const rec = this.requireRecord(params.session_id);
		if (params.slot_id !== void 0) {
			const slotRec = rec.slots.get(params.slot_id);
			if (!slotRec) throw new AapError("not_found", `Slot not found: ${params.slot_id}`);
			if (slotRec.kind !== "timeline") throw new AapError("invalid_argument", `Slot "${params.slot_id}" is of kind "${slotRec.kind}", not "timeline"`);
			if (params.epoch !== void 0 && params.epoch !== slotRec.epoch) throw new AapError("epoch_mismatch", `Slot epoch mismatch: expected ${slotRec.epoch}, got ${params.epoch}`);
			const { turns, has_more } = sliceTimelineBefore(slotRec.turns, params.max_turns, params.before_turn_seq);
			return {
				epoch: slotRec.epoch,
				turns: structuredClone(turns),
				has_more
			};
		}
		if (params.epoch !== void 0 && params.epoch !== rec.epoch) throw new AapError("epoch_mismatch", `Session epoch mismatch: expected ${rec.epoch}, got ${params.epoch}`);
		const { turns, has_more } = sliceTimelineBefore(rec.turns, params.max_turns, params.before_turn_seq);
		return {
			epoch: rec.epoch,
			turns: structuredClone(turns),
			has_more
		};
	}
	watchSession(sessionId, maxTurns = DEFAULT_SNAPSHOT_MAX_TURNS, signal, options) {
		const rec = this.requireRecord(sessionId);
		const watcher = {
			maxTurns,
			includeCommands: options?.includeCommands !== false,
			slotKinds: options?.slotKinds ? new Set(options.slotKinds) : null,
			queue: new CoalescingWatchQueue({
				maxBufferedFrames: this.maxWatchBufferedFrames,
				maxBufferedBytes: this.maxWatchBufferedBytes,
				isTerminalEvent: (ev) => ev.type === "session_deleted",
				buildSnapshot: () => this.sessions.has(sessionId) ? {
					type: "snapshot",
					snapshot: this.getSnapshot(sessionId, maxTurns, options)
				} : null,
				onClose: () => {
					rec.watchers.delete(watcher);
				}
			})
		};
		rec.watchers.add(watcher);
		watcher.queue.observeAbort(signal);
		watcher.queue.push({
			type: "snapshot",
			snapshot: this.getSnapshot(sessionId, maxTurns, options)
		});
		return watcher.queue;
	}
	/**
	* Rotates `epoch` (for `rewind` or re-hydration of an underlying runtime without stable persistent IDs),
	* optionally replacing turns, and immediately pushes a fresh `snapshot` frame to all active watchers.
	*/
	resetTimelineEpoch(sessionId, newTurns = [], newEpoch = `ep_${randomUUID()}`) {
		const rec = this.requireRecord(sessionId);
		rec.epoch = newEpoch;
		rec.turns.clear();
		rec.nextItemSeqByTurn.clear();
		let maxSeq = 0;
		for (const turn of sortTurns(newTurns)) {
			rec.turns.set(turn.id, structuredClone(turn));
			if (turn.seq > maxSeq) maxSeq = turn.seq;
			const maxItemSeq = turn.items.reduce((acc, it) => it.seq > acc ? it.seq : acc, -1);
			rec.nextItemSeqByTurn.set(turn.id, maxItemSeq + 1);
		}
		rec.nextTurnSeq = maxSeq + 1;
		this.recomputeDerivedSessionFields(rec);
		this.broadcastSessionHeader(rec);
		for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "snapshot",
				snapshot: this.getSnapshot(sessionId, w.maxTurns, {
					includeCommands: w.includeCommands,
					...w.slotKinds ? { slotKinds: [...w.slotKinds] } : {}
				})
			});
		}
		return rec.epoch;
	}
	/** Pushes the current snapshot to any active session watchers without rotating the epoch. */
	pushSnapshotToWatchers(sessionId) {
		const rec = this.requireRecord(sessionId);
		if (rec.watchers.size === 0) return;
		for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "snapshot",
				snapshot: this.getSnapshot(sessionId, w.maxTurns, {
					includeCommands: w.includeCommands,
					...w.slotKinds ? { slotKinds: [...w.slotKinds] } : {}
				})
			});
		}
	}
	allocateTurnSeq(sessionId, slotId) {
		const rec = this.requireRecord(sessionId);
		if (slotId !== void 0) {
			const slotRec = rec.slots.get(slotId);
			if (!slotRec || slotRec.kind !== "timeline") throw new AapError("not_found", `Timeline slot not found: ${slotId}`);
			const seq = slotRec.nextTurnSeq;
			slotRec.nextTurnSeq += 1;
			return seq;
		}
		const seq = rec.nextTurnSeq;
		rec.nextTurnSeq += 1;
		return seq;
	}
	allocateItemSeq(sessionId, turnId, slotId) {
		const rec = this.requireRecord(sessionId);
		const map = slotId !== void 0 ? (() => {
			const slotRec = rec.slots.get(slotId);
			if (!slotRec || slotRec.kind !== "timeline") throw new AapError("not_found", `Timeline slot not found: ${slotId}`);
			return slotRec.nextItemSeqByTurn;
		})() : rec.nextItemSeqByTurn;
		const next = map.get(turnId) ?? 0;
		map.set(turnId, next + 1);
		return next;
	}
	getTurns(sessionId, slotId) {
		const rec = this.requireRecord(sessionId);
		if (slotId !== void 0) {
			const slotRec = rec.slots.get(slotId);
			if (!slotRec || slotRec.kind !== "timeline") throw new AapError("not_found", `Timeline slot not found: ${slotId}`);
			return sortTurns([...slotRec.turns.values()]).map((t) => structuredClone(t));
		}
		return sortTurns([...rec.turns.values()]).map((t) => structuredClone(t));
	}
	getTurn(sessionId, turnId, slotId) {
		const rec = this.requireRecord(sessionId);
		const turn = slotId !== void 0 ? (() => {
			const slotRec = rec.slots.get(slotId);
			return slotRec?.kind === "timeline" ? slotRec.turns.get(turnId) : void 0;
		})() : rec.turns.get(turnId);
		return turn ? structuredClone(turn) : void 0;
	}
	/** Looks up a single item inside a turn without cloning the entire turn. */
	getItem(sessionId, turnId, itemId, slotId) {
		const rec = this.requireRecord(sessionId);
		const turn = slotId !== void 0 ? (() => {
			const slotRec = rec.slots.get(slotId);
			return slotRec?.kind === "timeline" ? slotRec.turns.get(turnId) : void 0;
		})() : rec.turns.get(turnId);
		if (!turn) return void 0;
		const found = turn.items.find((it) => it.id === itemId);
		return found ? structuredClone(found) : void 0;
	}
	/** Checks whether an item id already exists in a turn without cloning. */
	hasItem(sessionId, turnId, itemId, slotId) {
		const rec = this.requireRecord(sessionId);
		const turn = slotId !== void 0 ? (() => {
			const slotRec = rec.slots.get(slotId);
			return slotRec?.kind === "timeline" ? slotRec.turns.get(turnId) : void 0;
		})() : rec.turns.get(turnId);
		if (!turn) return false;
		return turn.items.some((it) => it.id === itemId);
	}
	upsertTurn(sessionId, turn, options) {
		const rec = this.requireRecord(sessionId);
		const slotId = options?.slotId;
		if (slotId !== void 0) {
			const slotRec = rec.slots.get(slotId);
			if (!slotRec || slotRec.kind !== "timeline") throw new AapError("not_found", `Timeline slot not found: ${slotId}`);
			const existing = slotRec.turns.get(turn.id);
			if (existing && existing.seq !== turn.seq) throw new AapError("internal", `Immutable turn.seq violated for ${turn.id}: ${existing.seq} -> ${turn.seq}`);
			if (turn.seq >= slotRec.nextTurnSeq) slotRec.nextTurnSeq = turn.seq + 1;
			const normalized = {
				...structuredClone(turn),
				items: sortItems(turn.items)
			};
			const maxItemSeq = normalized.items.reduce((acc, it) => it.seq > acc ? it.seq : acc, -1);
			const prevNext = slotRec.nextItemSeqByTurn.get(turn.id) ?? 0;
			if (maxItemSeq + 1 > prevNext) slotRec.nextItemSeqByTurn.set(turn.id, maxItemSeq + 1);
			slotRec.turns.set(turn.id, normalized);
			if (!options?.silent) {
				const watchers = rec.slotWatchers.get(slotId);
				if (watchers) for (const sw of watchers) {
					if (sw.queue.isResyncPending) continue;
					sw.queue.push({
						type: "turn_upsert",
						epoch: slotRec.epoch,
						turn: structuredClone(normalized)
					});
				}
			}
			return structuredClone(normalized);
		}
		const existing = rec.turns.get(turn.id);
		if (existing && existing.seq !== turn.seq) throw new AapError("internal", `Immutable turn.seq violated for ${turn.id}: ${existing.seq} -> ${turn.seq}`);
		if (turn.seq >= rec.nextTurnSeq) rec.nextTurnSeq = turn.seq + 1;
		const normalized = {
			...structuredClone(turn),
			items: sortItems(turn.items)
		};
		const maxItemSeq = normalized.items.reduce((acc, it) => it.seq > acc ? it.seq : acc, -1);
		const prevNext = rec.nextItemSeqByTurn.get(turn.id) ?? 0;
		if (maxItemSeq + 1 > prevNext) rec.nextItemSeqByTurn.set(turn.id, maxItemSeq + 1);
		const isNewTurn = !existing;
		rec.turns.set(turn.id, normalized);
		if (!options?.preserveUpdatedAt) rec.session.updated_at = normalized.ended_at ?? normalized.started_at;
		if (isNewTurn) {
			this.recomputeDerivedSessionFields(rec);
			this.broadcastSessionHeader(rec);
		}
		if (!options?.silent) for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "turn_upsert",
				epoch: rec.epoch,
				turn: structuredClone(normalized)
			});
		}
		return structuredClone(normalized);
	}
	upsertItem(sessionId, turnId, item, options) {
		const rec = this.requireRecord(sessionId);
		const slotId = options?.slotId;
		if (slotId !== void 0) {
			const slotRec = rec.slots.get(slotId);
			if (!slotRec || slotRec.kind !== "timeline") throw new AapError("not_found", `Timeline slot not found: ${slotId}`);
			const turn = slotRec.turns.get(turnId);
			if (!turn) throw new AapError("not_found", `Turn ${turnId} not found in slot ${slotId}`);
			const existingIdx = turn.items.findIndex((it) => it.id === item.id);
			const existing = existingIdx >= 0 ? turn.items[existingIdx] : void 0;
			if (existing && existing.seq !== item.seq) throw new AapError("internal", `Immutable item.seq violated for ${item.id}: ${existing.seq} -> ${item.seq}`);
			const prevNext = slotRec.nextItemSeqByTurn.get(turnId) ?? 0;
			if (item.seq >= prevNext) slotRec.nextItemSeqByTurn.set(turnId, item.seq + 1);
			const cloned = structuredClone(item);
			if (existingIdx >= 0) turn.items[existingIdx] = cloned;
			else if (turn.items.length === 0 || cloned.seq >= turn.items[turn.items.length - 1].seq) turn.items.push(cloned);
			else turn.items = sortItems([...turn.items, cloned]);
			if (!options?.silent) {
				const watchers = rec.slotWatchers.get(slotId);
				if (watchers) for (const sw of watchers) {
					if (sw.queue.isResyncPending) continue;
					sw.queue.push({
						type: "item_upsert",
						epoch: slotRec.epoch,
						turn_id: turnId,
						item: structuredClone(cloned)
					});
				}
			}
			return structuredClone(cloned);
		}
		const turn = rec.turns.get(turnId);
		if (!turn) throw new AapError("not_found", `Turn ${turnId} not found in session ${sessionId}`);
		const existingIdx = turn.items.findIndex((it) => it.id === item.id);
		const existing = existingIdx >= 0 ? turn.items[existingIdx] : void 0;
		if (existing && existing.seq !== item.seq) throw new AapError("internal", `Immutable item.seq violated for ${item.id}: ${existing.seq} -> ${item.seq}`);
		const prevNext = rec.nextItemSeqByTurn.get(turnId) ?? 0;
		if (item.seq >= prevNext) rec.nextItemSeqByTurn.set(turnId, item.seq + 1);
		const cloned = structuredClone(item);
		if (existingIdx >= 0) turn.items[existingIdx] = cloned;
		else if (turn.items.length === 0 || cloned.seq >= turn.items[turn.items.length - 1].seq) turn.items.push(cloned);
		else turn.items = sortItems([...turn.items, cloned]);
		if (!options?.silent) for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "item_upsert",
				epoch: rec.epoch,
				turn_id: turnId,
				item: structuredClone(cloned)
			});
		}
		return structuredClone(cloned);
	}
	async deduplicateSend(sessionId, clientMsgId, execute) {
		const rec = this.requireRecord(sessionId);
		const cached = rec.clientMsgCache.get(clientMsgId);
		if (cached) return structuredClone(cached);
		const inFlight = rec.pendingSends.get(clientMsgId);
		if (inFlight) return structuredClone(await inFlight);
		const pending = Promise.resolve().then(execute);
		rec.pendingSends.set(clientMsgId, pending);
		try {
			const result = await pending;
			rec.clientMsgCache.set(clientMsgId, structuredClone(result));
			if (rec.clientMsgCache.size > 256) {
				const oldestKey = rec.clientMsgCache.keys().next().value;
				if (oldestKey !== void 0) rec.clientMsgCache.delete(oldestKey);
			}
			return result;
		} finally {
			rec.pendingSends.delete(clientMsgId);
		}
	}
	getQueued(sessionId) {
		return structuredClone(this.requireRecord(sessionId).queued);
	}
	setQueued(sessionId, queued) {
		const rec = this.requireRecord(sessionId);
		rec.queued = structuredClone(queued);
		for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "queued_upsert",
				queued: structuredClone(rec.queued)
			});
		}
	}
	getInteractions(sessionId) {
		return [...this.requireRecord(sessionId).interactions.values()].map((i) => structuredClone(i));
	}
	getInteraction(sessionId, interactionId) {
		const found = this.requireRecord(sessionId).interactions.get(interactionId);
		return found ? structuredClone(found) : void 0;
	}
	putInteraction(sessionId, interaction) {
		const rec = this.requireRecord(sessionId);
		if (rec.closedInteractionIds.has(interaction.id)) throw new AapError("invalid_argument", `Interaction ID "${interaction.id}" was already closed; allocate a new ID`);
		rec.interactions.set(interaction.id, structuredClone(interaction));
		this.recomputeDerivedSessionFields(rec);
		this.broadcastSessionHeader(rec);
		this.broadcastInteractions(rec);
		if (interaction.slot_id) {
			const slotRec = rec.slots.get(interaction.slot_id);
			if (slotRec) this.broadcastSlotSummary(rec, slotRec.summary);
		}
	}
	/**
	* Atomically closes a one-shot gate interaction. First caller wins; concurrent callers receive `interaction_closed`.
	*/
	closeInteraction(sessionId, interactionId) {
		const rec = this.requireRecord(sessionId);
		const existing = rec.interactions.get(interactionId);
		if (!existing) {
			if (rec.closedInteractionIds.has(interactionId)) throw new AapError("interaction_closed", `Interaction "${interactionId}" has already been resolved or closed`);
			throw new AapError("not_found", `Interaction "${interactionId}" not found`);
		}
		rec.interactions.delete(interactionId);
		rec.closedInteractionIds.add(interactionId);
		if (rec.closedInteractionIds.size > 512) {
			const first = rec.closedInteractionIds.values().next().value;
			if (first !== void 0) rec.closedInteractionIds.delete(first);
		}
		this.recomputeDerivedSessionFields(rec);
		this.broadcastSessionHeader(rec);
		this.broadcastInteractions(rec);
		if (existing.slot_id) {
			const slotRec = rec.slots.get(existing.slot_id);
			if (slotRec) this.broadcastSlotSummary(rec, slotRec.summary);
		}
		return existing;
	}
	broadcastInteractions(rec) {
		if (rec.watchers.size === 0) return;
		const list = [...rec.interactions.values()].map((i) => structuredClone(i));
		for (const w of rec.watchers) {
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "interactions_upsert",
				interactions: structuredClone(list)
			});
		}
	}
	upsertTimelineSlot(sessionId, summary, options) {
		const rec = this.requireRecord(sessionId);
		rec.slotBaseStatus.set(summary.id, summary.status);
		const existing = rec.slots.get(summary.id);
		if (existing && existing.kind === "timeline") {
			existing.summary = structuredClone(summary);
			if (options?.epoch && options.epoch !== existing.epoch) {
				existing.epoch = options.epoch;
				existing.turns.clear();
				existing.nextItemSeqByTurn.clear();
				existing.nextTurnSeq = 1;
			}
		} else rec.slots.set(summary.id, {
			kind: "timeline",
			summary: structuredClone(summary),
			epoch: options?.epoch ?? `slep_${randomUUID()}`,
			turns: /* @__PURE__ */ new Map(),
			nextTurnSeq: 1,
			nextItemSeqByTurn: /* @__PURE__ */ new Map()
		});
		this.recomputeDerivedSessionFields(rec);
		const current = rec.slots.get(summary.id);
		this.broadcastSlotSummary(rec, current.summary);
	}
	upsertDocumentSlot(sessionId, summary, mimeType, content) {
		const rec = this.requireRecord(sessionId);
		rec.slotBaseStatus.set(summary.id, summary.status);
		rec.slots.set(summary.id, {
			kind: "document",
			summary: structuredClone(summary),
			mime_type: mimeType,
			content
		});
		this.recomputeDerivedSessionFields(rec);
		const slotRec = rec.slots.get(summary.id);
		this.broadcastSlotSummary(rec, slotRec.summary);
		this.broadcastSlotFullSnapshot(rec, summary.id);
	}
	upsertChecklistSlot(sessionId, summary, entries, options) {
		const rec = this.requireRecord(sessionId);
		const clonedEntries = structuredClone(entries);
		const total = clonedEntries.length;
		const done = clonedEntries.filter((e) => e.status === "completed").length;
		const active = clonedEntries.find((e) => e.status === "in_progress")?.text;
		const hasFailed = clonedEntries.some((e) => e.status === "failed");
		const clonedSummary = structuredClone(summary);
		if (clonedSummary.summary === void 0 && total > 0) clonedSummary.summary = `${done}/${total}`;
		const nextExt = { ...clonedSummary.ext ?? {} };
		nextExt["aap/checklist_done"] = done;
		nextExt["aap/checklist_total"] = total;
		if (active) nextExt["aap/checklist_active"] = active;
		else delete nextExt["aap/checklist_active"];
		if (hasFailed) nextExt["aap/checklist_failed"] = true;
		else delete nextExt["aap/checklist_failed"];
		clonedSummary.ext = nextExt;
		rec.slotBaseStatus.set(clonedSummary.id, clonedSummary.status);
		rec.slots.set(clonedSummary.id, {
			kind: "checklist",
			summary: clonedSummary,
			entries: clonedEntries
		});
		this.recomputeDerivedSessionFields(rec);
		if (!options?.silent) {
			const slotRec = rec.slots.get(clonedSummary.id);
			this.broadcastSlotSummary(rec, slotRec.summary);
			this.broadcastSlotFullSnapshot(rec, clonedSummary.id);
		}
	}
	upsertLogSlot(sessionId, summary, text, extra) {
		const rec = this.requireRecord(sessionId);
		rec.slotBaseStatus.set(summary.id, summary.status);
		rec.slots.set(summary.id, {
			kind: "log",
			summary: structuredClone(summary),
			text,
			truncated: extra?.truncated,
			exit_code: extra?.exit_code
		});
		this.recomputeDerivedSessionFields(rec);
		const slotRec = rec.slots.get(summary.id);
		this.broadcastSlotSummary(rec, slotRec.summary);
		this.broadcastSlotFullSnapshot(rec, summary.id);
	}
	deleteSlot(sessionId, slotId) {
		const rec = this.requireRecord(sessionId);
		const existing = rec.slots.get(slotId);
		if (!existing) return;
		rec.slots.delete(slotId);
		rec.slotBaseStatus.delete(slotId);
		let removedInteractions = false;
		for (const [intId, interaction] of rec.interactions.entries()) if (interaction.slot_id === slotId) {
			rec.interactions.delete(intId);
			rec.closedInteractionIds.add(intId);
			removedInteractions = true;
		}
		if (removedInteractions) {
			this.recomputeDerivedSessionFields(rec);
			this.broadcastSessionHeader(rec);
			this.broadcastInteractions(rec);
		}
		for (const w of rec.watchers) {
			if (w.slotKinds && !w.slotKinds.has(existing.kind)) continue;
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "slot_deleted",
				slot_id: slotId
			});
		}
		for (const sw of rec.slotsWatchers) {
			if (sw.kinds && !sw.kinds.has(existing.kind)) continue;
			if (sw.queue.isResyncPending) continue;
			sw.queue.push({
				type: "slot_deleted",
				slot_id: slotId
			});
		}
		const swSet = rec.slotWatchers.get(slotId);
		if (swSet) {
			for (const sw of swSet) {
				sw.queue.push({
					type: "slot_deleted",
					slot_id: slotId
				});
				sw.queue.close();
			}
			rec.slotWatchers.delete(slotId);
		}
	}
	getSlotSnapshot(sessionId, slotId, maxTurns = DEFAULT_SNAPSHOT_MAX_TURNS) {
		const slotRec = this.requireRecord(sessionId).slots.get(slotId);
		if (!slotRec) throw new AapError("not_found", `Slot not found: ${slotId}`);
		return this.buildSlotSnapshot(slotRec, maxTurns);
	}
	watchSlot(sessionId, slotId, maxTurns = DEFAULT_SNAPSHOT_MAX_TURNS, signal) {
		const rec = this.requireRecord(sessionId);
		const slotRec = rec.slots.get(slotId);
		if (!slotRec) throw new AapError("not_found", `Slot not found: ${slotId}`);
		let set = rec.slotWatchers.get(slotId);
		if (!set) {
			set = /* @__PURE__ */ new Set();
			rec.slotWatchers.set(slotId, set);
		}
		const watcher = {
			maxTurns,
			queue: new CoalescingWatchQueue({
				maxBufferedFrames: this.maxWatchBufferedFrames,
				maxBufferedBytes: this.maxWatchBufferedBytes,
				isTerminalEvent: (ev) => ev.type === "slot_deleted",
				buildSnapshot: () => {
					const curSlot = this.sessions.get(sessionId)?.slots.get(slotId);
					return curSlot ? {
						type: "slot_snapshot",
						snapshot: this.buildSlotSnapshot(curSlot, maxTurns)
					} : null;
				},
				onClose: () => {
					set?.delete(watcher);
				}
			})
		};
		set.add(watcher);
		watcher.queue.observeAbort(signal);
		watcher.queue.push({
			type: "slot_snapshot",
			snapshot: this.buildSlotSnapshot(slotRec, maxTurns)
		});
		return watcher.queue;
	}
	buildSlotSnapshot(slotRec, maxTurns) {
		switch (slotRec.kind) {
			case "timeline": {
				const { turns, has_more } = sliceTurnsTail(slotRec.turns, maxTurns);
				return {
					kind: "timeline",
					slot: structuredClone(slotRec.summary),
					epoch: slotRec.epoch,
					turns: structuredClone(turns),
					has_more
				};
			}
			case "document": return {
				kind: "document",
				slot: structuredClone(slotRec.summary),
				mime_type: slotRec.mime_type,
				content: slotRec.content
			};
			case "checklist": return {
				kind: "checklist",
				slot: structuredClone(slotRec.summary),
				entries: structuredClone(slotRec.entries)
			};
			case "log": return {
				kind: "log",
				slot: structuredClone(slotRec.summary),
				text: slotRec.text,
				...slotRec.truncated !== void 0 ? { truncated: slotRec.truncated } : {},
				...slotRec.exit_code !== void 0 ? { exit_code: slotRec.exit_code } : {}
			};
		}
	}
	broadcastSlotSummary(rec, summary) {
		for (const w of rec.watchers) {
			if (w.slotKinds && !w.slotKinds.has(summary.kind)) continue;
			if (w.queue.isResyncPending) continue;
			w.queue.push({
				type: "slot_summary_upsert",
				slot: structuredClone(summary)
			});
		}
		for (const sw of rec.slotsWatchers) {
			if (sw.kinds && !sw.kinds.has(summary.kind)) continue;
			if (sw.queue.isResyncPending) continue;
			sw.queue.push({
				type: "slot_summary_upsert",
				slot: structuredClone(summary)
			});
		}
		const swSet = rec.slotWatchers.get(summary.id);
		if (swSet) for (const sw of swSet) {
			if (sw.queue.isResyncPending) continue;
			sw.queue.push({
				type: "slot_summary_upsert",
				slot: structuredClone(summary)
			});
		}
	}
	broadcastSlotFullSnapshot(rec, slotId) {
		const slotRec = rec.slots.get(slotId);
		const swSet = rec.slotWatchers.get(slotId);
		if (!slotRec || !swSet) return;
		for (const sw of swSet) {
			if (sw.queue.isResyncPending) continue;
			sw.queue.push({
				type: "slot_snapshot",
				snapshot: this.buildSlotSnapshot(slotRec, sw.maxTurns)
			});
		}
	}
};
// src/host/types.ts
function record(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
const IMAGE_TYPES = /* @__PURE__ */ new Map([
	["image/png", "image/png"],
	["image/jpeg", "image/jpeg"],
	["image/jpg", "image/jpeg"],
	["image/webp", "image/webp"],
	["image/gif", "image/gif"]
]);
function imageMediaType(mimeType) {
	return IMAGE_TYPES.get((mimeType ?? "").toLowerCase());
}
const DSH_LOCALE_SET = /* @__PURE__ */ new Set([
	"zh",
	"en",
	"ja",
	"es",
	"fr",
	"de",
	"ru",
	"pt"
]);
/** Normalize a BCP-47 / POSIX locale tag (e.g. `zh-CN`, `en_US`) to one of DSH's 8 built-in locales. */
function normalizeDshLocale(raw) {
	if (!raw) return void 0;
	const primary = raw.trim().toLowerCase().split(/[-_]/u)[0];
	return primary && DSH_LOCALE_SET.has(primary) ? primary : void 0;
}
function systemLocale() {
	try {
		return Intl.DateTimeFormat().resolvedOptions().locale;
	} catch {
		return;
	}
}
/**
* Read DSH's configured locale preference (`settings` namespace `locale`, field `preference`),
* falling back to the host OS locale when set to follow system/browser.
*/
function resolveHostLocale(ctx, fallbackRaw) {
	try {
		const entries = ctx.get("settings")?.describe?.({ redactSecrets: true });
		if (Array.isArray(entries)) {
			const pref = record(record(entries.find((entry) => record(entry).ns === "locale")).value).preference;
			if (typeof pref === "string") {
				const matched = normalizeDshLocale(pref);
				if (matched) return matched;
			}
		}
	} catch {}
	return normalizeDshLocale(fallbackRaw ?? systemLocale()) ?? "en";
}
const PERMISSION_LABELS = {
	zh: {
		"read-only": {
			label: "仅可查看",
			description: "仅允许读取工作区文件，不修改文件也不执行修改类操作。"
		},
		"workspace-write": {
			label: "工作区内修改",
			description: "可在工作区和允许的临时目录内写入；超出范围的重试需要审批。"
		},
		"danger-full-access": {
			label: "完全权限",
			description: "拥有完整文件与命令访问权限，无需审批提示。"
		},
		auto: {
			label: "自动审查",
			description: "无沙箱运行；每次原生工具调用和 PTC 内层调用前由同一模型进行实验性审查。"
		}
	},
	en: {
		"read-only": {
			label: "Read Only",
			description: "Read files without editing or executing modifying operations."
		},
		"workspace-write": {
			label: "Workspace Write",
			description: "Write inside the workspace and permitted temporary directories; wider retries require approval."
		},
		"danger-full-access": {
			label: "Full access",
			description: "Full file access without approval prompts."
		},
		auto: {
			label: "Auto review",
			description: "Run without a sandbox after an experimental same-model review of every native tool call and PTC inner call."
		}
	},
	ja: {
		"read-only": { label: "読み取り専用" },
		"workspace-write": { label: "ワークスペース書き込み" },
		"danger-full-access": { label: "フルアクセス" },
		auto: {
			label: "自動認可レビュー",
			description: "すべてのネイティブツール呼び出しと PTC 内部呼び出しを実験的な同一モデルでレビューしたうえで、サンドボックスなしで実行します。"
		}
	},
	es: {
		"read-only": { label: "Sólo lectura" },
		"workspace-write": { label: "Escritura en el espacio de trabajo" },
		"danger-full-access": { label: "Acceso completo" },
		auto: {
			label: "Auto review",
			description: "Ejecute sin una zona de pruebas después de una revisión experimental del mismo modelo de cada llamada de herramienta nativa y llamada interna PTC."
		}
	},
	fr: {
		"read-only": { label: "Lecture seule" },
		"workspace-write": { label: "Écriture dans l'espace de travail" },
		"danger-full-access": { label: "Accès complet" },
		auto: {
			label: "Auto review",
			description: "Exécutez sans bac à sable après un examen expérimental sur le même modèle de chaque appel d'outil natif et appel interne PTC."
		}
	},
	de: {
		"read-only": { label: "Nur lesen" },
		"workspace-write": { label: "Arbeitsbereich schreiben" },
		"danger-full-access": { label: "Voller Zugriff" },
		auto: {
			label: "Auto review",
			description: "Ausführung ohne Sandbox nach einer experimentellen, modellgleichen Überprüfung jedes nativen Toolaufrufs und PTC-Innenaufrufs."
		}
	},
	ru: {
		"read-only": { label: "Только чтение" },
		"workspace-write": { label: "Запись в рабочей области" },
		"danger-full-access": { label: "Полный доступ" },
		auto: {
			label: "Auto review",
			description: "Запуск без песочницы после экспериментальной проверки одной и той же модели каждого вызова встроенного инструмента и внутреннего вызова PTC."
		}
	},
	pt: {
		"read-only": { label: "Somente leitura" },
		"workspace-write": { label: "Gravação no espaço de trabalho" },
		"danger-full-access": { label: "Acesso total" },
		auto: {
			label: "Auto review",
			description: "Execute sem um sandbox após uma revisão experimental do mesmo modelo de cada chamada de ferramenta nativa e PTC chamada interna."
		}
	}
};
/** Host-side default English descriptions shipped by `@deepseek-ai/dsh-permission-presets`. */
const BUILTIN_PERMISSION_HOST_DESCS = {
	"workspace-write": /* @__PURE__ */ new Set(["Write inside the workspace and permitted temporary directories; wider retries require approval."]),
	"danger-full-access": /* @__PURE__ */ new Set(["Full file access without approval prompts."]),
	auto: /* @__PURE__ */ new Set(["Run without a sandbox after an experimental same-model review of every native tool call and PTC inner call."])
};
function isBuiltInPermissionId(id) {
	return id === "read-only" || id === "workspace-write" || id === "danger-full-access" || id === "auto";
}
/** Match DSH's `displayPresetName`: title-case conventional kebab-case ids, leave custom text intact. */
function displayPresetName(name) {
	if (!/^[a-z0-9]+(-[a-z0-9]+)*$/u.test(name)) return name;
	return name.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
/**
* Localize a DSH permission preset while preserving custom deployment/user labels and descriptions.
*/
function localizePermissionPreset(id, rawName, rawDescription, locale) {
	const effectiveName = rawName?.trim() ? rawName : id;
	if (isBuiltInPermissionId(id)) {
		const enLabel = PERMISSION_LABELS.en[id].label;
		const copy = PERMISSION_LABELS[locale][id];
		const name = effectiveName === id || effectiveName === enLabel ? copy.label : displayPresetName(effectiveName);
		const description = !rawDescription || BUILTIN_PERMISSION_HOST_DESCS[id]?.has(rawDescription) === true ? copy.description ?? rawDescription : rawDescription;
		return {
			id,
			name,
			...description ? { description } : {}
		};
	}
	return {
		id,
		name: displayPresetName(effectiveName),
		...rawDescription ? { description: rawDescription } : {}
	};
}
const AGENT_PRESET_LABELS = {
	zh: {
		standard: {
			name: "标准模式",
			description: "处理代码、文件和资料，适合大多数任务。Agent 会按需使用检索、编辑和终端等工具。"
		},
		chat: {
			name: "聊天模式",
			description: "接近 DeepSeek 网页端的对话体验：按需联网搜索、阅读链接后作答。不读写文件，也不运行命令。"
		},
		ptc: {
			name: "PTC 模式",
			description: "包含标准模式的所有能力，更适合批量调用工具，并对结果进行筛选、整理、去重、统计或汇总的任务。"
		},
		minimal: {
			name: "极简模式",
			description: "Agent 使用终端和图片读取工具，并支持上下文压缩，适合测试和对比其基础表现。"
		},
		cordis: {
			name: "创造模式",
			description: "用对话定制 DSH：让 Agent 编写插件，添加新功能或界面；也能组合工具和提示词，创建自己的模式。"
		}
	},
	en: {
		standard: {
			name: "Standard mode",
			description: "Work with code, files, and information. Suitable for most tasks, with search, editing, terminal commands, and other tools available as needed."
		},
		chat: {
			name: "Chat mode",
			description: "A conversation close to DeepSeek Chat on the web. It searches the web and reads links as needed, and does not read or change files or run commands."
		},
		ptc: {
			name: "PTC mode",
			description: "Includes all Standard mode capabilities. Better suited to tasks that call tools in batches and then filter, organize, deduplicate, count, or summarize the results."
		},
		minimal: {
			name: "Minimal mode",
			description: "The agent uses a terminal and image reading, with context compaction. Useful for testing and comparing its basic performance."
		},
		cordis: {
			name: "Creator mode",
			description: "Customize DSH through conversation. Let the agent write plugins that add features or UI, or combine tools and prompts to create your own mode."
		}
	},
	ja: {
		standard: {
			name: "標準モード",
			description: "コード、ファイル、情報を扱います。検索、編集、ターミナルコマンドなどのツールを必要に応じて利用でき、ほとんどのタスクに適しています。"
		},
		chat: {
			name: "チャットモード",
			description: "DeepSeek ウェブ版に近い会話体験です。必要に応じてウェブ検索やリンクの読み取りを行って回答します。ファイルの読み書きやコマンドの実行は行いません。"
		},
		ptc: {
			name: "PTC モード",
			description: "標準モードのすべての機能を含みます。ツールを一括で呼び出し、その結果を絞り込み、整理、重複排除、集計、要約するタスクに適しています。"
		},
		minimal: {
			name: "最小モード",
			description: "エージェントはターミナルと画像読み取りを使用し、コンテキスト圧縮にも対応します。基本的な性能のテストや比較に役立ちます。"
		},
		cordis: {
			name: "クリエイターモード",
			description: "会話を通じて DSH をカスタマイズします。機能や UI を追加するプラグインをエージェントに書かせたり、ツールとプロンプトを組み合わせて独自のモードを作成したりできます。"
		}
	},
	es: {
		standard: {
			name: "Modo estándar",
			description: "Trabaje con código, archivos e información. Adecuado para la mayoría de las tareas, con búsqueda, edición, comandos de terminal y otras herramientas disponibles según sea necesario."
		},
		chat: {
			name: "Modo chat",
			description: "Una conversación parecida a la de DeepSeek en la web. El agente busca en la web y lee enlaces cuando hace falta; no lee ni modifica archivos ni ejecuta comandos."
		},
		ptc: {
			name: "Modo PTC",
			description: "Incluye todas las capacidades del modo Estándar. Más adecuado para tareas que llaman a herramientas en lotes y luego filtran, organizan, deduplican, cuentan o resumen los resultados."
		},
		minimal: {
			name: "Modo mínimo",
			description: "El agente utiliza un terminal y lectura de imágenes, con compactación de contexto. Útil para probar y comparar su rendimiento básico."
		},
		cordis: {
			name: "Modo creador",
			description: "Personaliza DSH a través de la conversación. Deje que el agente escriba complementos que agreguen funciones o interfaz de usuario, o combine herramientas e indicaciones para crear su propio modo."
		}
	},
	fr: {
		standard: {
			name: "Mode standard",
			description: "Travaillez avec du code, des fichiers et des informations. Convient à la plupart des tâches, avec recherche, édition, commandes de terminal et autres outils disponibles selon les besoins."
		},
		chat: {
			name: "Mode discussion",
			description: "Une conversation proche de celle de DeepSeek sur le web. L'agent recherche sur le web et lit des liens au besoin ; il ne lit ni ne modifie de fichiers et n'exécute aucune commande."
		},
		ptc: {
			name: "Mode PTC",
			description: "Inclut toutes les fonctionnalités du mode Standard. Mieux adapté aux tâches qui appellent des outils par lots, puis filtrent, organisent, dédupliquent, comptent ou résument les résultats."
		},
		minimal: {
			name: "Mode minimal",
			description: "L'agent utilise un terminal et une lecture d'image, avec compactage du contexte. Utile pour tester et comparer ses performances de base."
		},
		cordis: {
			name: "Mode Créateur",
			description: "Personnalisez DSH via la conversation. Laissez l'agent écrire des plugins qui ajoutent des fonctionnalités ou une interface utilisateur, ou combinez des outils et des invites pour créer votre propre mode."
		}
	},
	de: {
		standard: {
			name: "Standardmodus",
			description: "Arbeiten Sie mit Code, Dateien und Informationen. Geeignet für die meisten Aufgaben, da bei Bedarf Suche, Bearbeitung, Terminalbefehle und andere Tools verfügbar sind."
		},
		chat: {
			name: "Chatmodus",
			description: "Eine Unterhaltung ähnlich wie mit DeepSeek im Web. Der Agent sucht bei Bedarf im Web und liest Links; er liest und ändert keine Dateien und führt keine Befehle aus."
		},
		ptc: {
			name: "PTC-Modus",
			description: "Beinhaltet alle Funktionen des Standardmodus. Besser geeignet für Aufgaben, bei denen Tools stapelweise aufgerufen und die Ergebnisse dann gefiltert, organisiert, dedupliziert, gezählt oder zusammengefasst werden."
		},
		minimal: {
			name: "Minimalmodus",
			description: "Der Agent verwendet ein Terminal und das Lesen von Bildern mit Kontextkomprimierung. Nützlich zum Testen und Vergleichen der Grundleistung."
		},
		cordis: {
			name: "Erstellermodus",
			description: "Passen Sie DSH durch Gespräche an. Lassen Sie den Agenten Plugins schreiben, die Funktionen oder Benutzeroberflächen hinzufügen, oder kombinieren Sie Tools und Eingabeaufforderungen, um Ihren eigenen Modus zu erstellen."
		}
	},
	ru: {
		standard: {
			name: "Стандартный режим",
			description: "Работайте с кодом, файлами и информацией. Подходит для большинства задач, с поиском, редактированием, командами терминала и другими инструментами, доступными по мере необходимости."
		},
		chat: {
			name: "Режим чата",
			description: "Диалог, близкий к DeepSeek в веб-версии. Агент при необходимости ищет в интернете и читает ссылки; он не читает и не изменяет файлы и не выполняет команды."
		},
		ptc: {
			name: "Режим PTC",
			description: "Включает все возможности стандартного режима. Лучше подходит для задач, которые вызывают инструменты в пакетном режиме, а затем фильтруют, организуют, дедуплицируют, подсчитывают или суммируют результаты."
		},
		minimal: {
			name: "Минимальный режим",
			description: "Агент использует терминал и чтение изображений со сжатием контекста. Полезно для тестирования и сравнения его базовой производительности."
		},
		cordis: {
			name: "Режим автора",
			description: "Настройте DSH через разговор. Позвольте агенту писать плагины, которые добавляют функции или пользовательский интерфейс, или комбинируйте инструменты и подсказки для создания собственного режима."
		}
	},
	pt: {
		standard: {
			name: "Modo padrão",
			description: "Trabalhe com código, arquivos e informações. Adequado para a maioria das tarefas, com pesquisa, edição, comandos de terminal e outras ferramentas disponíveis conforme necessário."
		},
		chat: {
			name: "Modo de conversa",
			description: "Uma conversa parecida com a do DeepSeek na web. O agente pesquisa na web e lê links quando necessário; ele não lê nem altera arquivos e não executa comandos."
		},
		ptc: {
			name: "Modo PTC",
			description: "Inclui todos os recursos do modo Padrão. Mais adequado para tarefas que chamam ferramentas em lotes e depois filtram, organizam, desduplicam, contam ou resumem os resultados."
		},
		minimal: {
			name: "Modo mínimo",
			description: "O agente utiliza terminal e leitura de imagens, com compactação de contexto. Útil para testar e comparar seu desempenho básico."
		},
		cordis: {
			name: "Modo criador",
			description: "Personalize DSH por meio de conversa. Deixe o agente escrever plug-ins que adicionem recursos ou UI, ou combine ferramentas e prompts para criar seu próprio modo."
		}
	}
};
function isBuiltInAgentPresetId(id) {
	return id === "standard" || id === "chat" || id === "ptc" || id === "minimal" || id === "cordis";
}
/**
* Localize a shipped DSH agent preset (`name === undefined` or matching its raw id),
* while never translating user-authored preset names or descriptions.
*/
function localizeAgentPreset(preset, locale) {
	if (isBuiltInAgentPresetId(preset.id) && (preset.name === void 0 || preset.name === preset.id)) {
		const copy = AGENT_PRESET_LABELS[locale][preset.id];
		return {
			id: preset.id,
			name: copy.name,
			description: preset.description ?? copy.description
		};
	}
	return {
		id: preset.id,
		name: preset.name ?? preset.id,
		...preset.description ? { description: preset.description } : {}
	};
}
const SELECTION_LABELS = {
	zh: {
		model: "模型",
		effort: "推理强度",
		effortDefault: "默认",
		permission: "权限",
		preset: "Agent 模式",
		presetLockedReason: "只能在发送第一条消息前选择。",
		plan: "计划模式",
		team: "智能体团队协作",
		teamDescription: "开启后 Agent 可以组建子 Agent 团队，用共享任务板分工协作；会话开始后关闭可能影响缓存复用，增加后续 token 用量。",
		on: "开启",
		off: "关闭",
		subagentFallback: "子代理",
		backgroundTaskFallback: "后台任务",
		stopping: "正在停止"
	},
	en: {
		model: "Model",
		effort: "Reasoning effort",
		effortDefault: "Default",
		permission: "Permission",
		preset: "Agent preset",
		presetLockedReason: "Can only be selected before the first message.",
		plan: "Plan mode",
		team: "Agent teams",
		teamDescription: "Allow the agent to coordinate a team of subagents with a shared task board; turning it off mid-session may reduce prompt-cache reuse and increase token usage.",
		on: "On",
		off: "Off",
		subagentFallback: "Subagent",
		backgroundTaskFallback: "Background task",
		stopping: "Stopping"
	},
	ja: {
		model: "モデル",
		effort: "推論レベル",
		effortDefault: "既定",
		permission: "権限",
		preset: "エージェントプリセット",
		presetLockedReason: "最初のメッセージを送信する前にのみ選択できます。",
		plan: "プランモード",
		team: "エージェントチーム",
		teamDescription: "有効にすると、エージェントは共有タスクボードを使ってサブエージェントチームと連携できます。途中で無効にするとキャッシュ再利用が低下し、トークン消費が増える場合があります。",
		on: "オン",
		off: "オフ",
		subagentFallback: "サブエージェント",
		backgroundTaskFallback: "バックグラウンドタスク",
		stopping: "停止中"
	},
	es: {
		model: "Modelo",
		effort: "Esfuerzo de razonamiento",
		effortDefault: "Predeterminado",
		permission: "Permiso",
		preset: "Ajustes preestablecidos del agente",
		presetLockedReason: "Solo se puede seleccionar antes del primer mensaje.",
		plan: "Modo de plan",
		team: "Equipos de agentes",
		teamDescription: "Permite que el agente coordine un equipo de subagentes con un tablero de tareas compartido; desactivarlo a mitad de la sesión puede reducir la reutilización de caché y aumentar el consumo de tokens.",
		on: "Activado",
		off: "Desactivado",
		subagentFallback: "Subagente",
		backgroundTaskFallback: "Tarea en segundo plano",
		stopping: "Deteniendo"
	},
	fr: {
		model: "Modèle",
		effort: "Effort de raisonnement",
		effortDefault: "Par défaut",
		permission: "Autorisation",
		preset: "Préréglage d'agent",
		presetLockedReason: "Ne peut être sélectionné qu’avant le premier message.",
		plan: "Mode plan",
		team: "Équipes d'agents",
		teamDescription: "Permet à l'agent de coordonner une équipe de sous-agents avec un tableau de tâches partagé ; le désactiver en cours de session peut réduire la réutilisation du cache et augmenter la consommation de jetons.",
		on: "Activé",
		off: "Désactivé",
		subagentFallback: "Sous-agent",
		backgroundTaskFallback: "Tâche en arrière-plan",
		stopping: "Arrêt en cours"
	},
	de: {
		model: "Modell",
		effort: "Denkaufwand",
		effortDefault: "Standard",
		permission: "Berechtigung",
		preset: "Agentenvoreinstellung",
		presetLockedReason: "Kann nur vor der ersten Nachricht ausgewählt werden.",
		plan: "Planmodus",
		team: "Agententeams",
		teamDescription: "Ermöglicht dem Agenten, ein Team aus Unteragenten über ein gemeinsames Aufgabenboard zu koordinieren; das Deaktivieren während einer Sitzung kann die Cache-Wiederverwendung verringern und den Token-Verbrauch erhöhen.",
		on: "Ein",
		off: "Aus",
		subagentFallback: "Unteragent",
		backgroundTaskFallback: "Hintergrundaufgabe",
		stopping: "Wird gestoppt"
	},
	ru: {
		model: "Модель",
		effort: "Уровень рассуждения",
		effortDefault: "По умолчанию",
		permission: "Разрешения",
		preset: "Настройка агента",
		presetLockedReason: "Можно выбрать только до первого сообщения.",
		plan: "Режим плана",
		team: "Команды агентов",
		teamDescription: "Позволяет агенту координировать команду подагентов через общую доску задач; отключение в середине сеанса может снизить повторное использование кэша и увеличить расход токенов.",
		on: "Вкл",
		off: "Выкл",
		subagentFallback: "Подагент",
		backgroundTaskFallback: "Фоновая задача",
		stopping: "Остановка"
	},
	pt: {
		model: "Modelo",
		effort: "Esforço de raciocínio",
		effortDefault: "Padrão",
		permission: "Permissão",
		preset: "Predefinição de agente",
		presetLockedReason: "Só pode ser selecionado antes da primeira mensagem.",
		plan: "Modo de plano",
		team: "Equipes de agentes",
		teamDescription: "Permite que o agente coordene uma equipe de subagentes com um quadro de tarefas compartilhado; desativá-lo no meio da sessão pode reduzir a reutilização de cache e aumentar o uso de tokens.",
		on: "Ativado",
		off: "Desativado",
		subagentFallback: "Subagente",
		backgroundTaskFallback: "Tarefa em segundo plano",
		stopping: "Parando"
	}
};
function selectionLabels(locale = "zh") {
	return SELECTION_LABELS[locale];
}
// src/host/mcp.ts
let modules;
/** DSH's MCP client and scope packages; undefined where they are not installed, and client MCP servers are then not supported. */
function mcpModules() {
	return modules ??= Promise.all([import("@deepseek-ai/dsh-mcp-client"), import("@deepseek-ai/dsh-scope")]).then(([client, scope]) => ({
		client,
		scope
	}), () => void 0);
}
/** A declaration the client can correct; answered as invalid params. */
var McpConfigError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "McpConfigError";
	}
};
/** A declared server that did not start; the message names it. */
var McpStartError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "McpStartError";
	}
};
/** DSH tool namespaces; other names are mapped the way the official dsh-acp maps them. */
const VALID_NAME = /^[A-Za-z0-9_-]{1,32}$/u;
function serverName(value, index) {
	if (typeof value !== "string" || !value.trim() || /[\u0000-\u001f\u007f]/u.test(value)) throw new McpConfigError(`mcpServers[${index}] 的名称无效。`);
	if (VALID_NAME.test(value)) return value;
	return `${value.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/gu, "_").replace(/^_+|_+$/gu, "").slice(0, 20) || "server"}_${createHash("sha256").update(value).digest("hex").slice(0, 8)}`.slice(0, 32);
}
function entries(value, field) {
	if (value === void 0 || value === null) return [];
	if (!Array.isArray(value)) throw new McpConfigError(`${field} 必须是列表。`);
	return value.map((item, index) => {
		const entry = item;
		if (!entry || typeof entry.name !== "string" || typeof entry.value !== "string") throw new McpConfigError(`${field}[${index}] 必须有 name 和 value。`);
		return {
			name: entry.name,
			value: entry.value
		};
	});
}
/**
* Ordered name/value entries as a record. A null prototype keeps a legal `__proto__` entry as
* data; duplicates are refused rather than one silently winning (header names case-insensitively).
*/
function toRecord(list, field, kind) {
	const label = kind === "header" ? "请求头" : "环境变量";
	const result = Object.create(null);
	const seen = /* @__PURE__ */ new Set();
	for (const entry of list) {
		if (kind === "header") try {
			validateHeaderName(entry.name);
			validateHeaderValue(entry.name, entry.value);
		} catch {
			throw new McpConfigError(`${field} 里有无效的${label}：${entry.name}`);
		}
		else if (!entry.name || entry.name.includes("=") || entry.name.includes("\0") || entry.value.includes("\0")) throw new McpConfigError(`${field} 里有无效的${label}：${entry.name}`);
		const identity = kind === "header" ? entry.name.toLowerCase() : entry.name;
		if (seen.has(identity)) throw new McpConfigError(`${field} 里有重复的${label}：${entry.name}`);
		seen.add(identity);
		result[entry.name] = entry.value;
	}
	return result;
}
function httpUrl(value, index) {
	try {
		const url = new URL(String(value));
		if (url.protocol === "http:" || url.protocol === "https:") return String(value);
	} catch {}
	throw new McpConfigError(`mcpServers[${index}].url 必须是完整的 HTTP(S) 地址。`);
}
function sorted(list, fold = false) {
	return list.map((entry) => [fold ? entry.name.toLowerCase() : entry.name, entry.value]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}
/**
* Check and convert the client's declarations before anything starts, by the official dsh-acp's
* rules: the stable stdio and HTTP transports, absolute commands, unique normalized names, valid
* environment variables and headers. Stdio servers run in the session's directory, and every
* server has to start: one that does not fails the request that mounts it.
*/
function resolveDeclarations(client, servers, cwd) {
	const names = /* @__PURE__ */ new Set();
	return servers.map((value, index) => {
		if (!value || typeof value !== "object") throw new McpConfigError(`mcpServers[${index}] 不是 MCP 服务器声明。`);
		const server = value;
		const name = serverName(server.name, index);
		if (names.has(name)) throw new McpConfigError(`mcpServers 里有重名的服务器：${name}`);
		names.add(name);
		let input;
		let identity;
		let records;
		if (server.type === void 0 || server.type === "stdio") {
			if (typeof server.command !== "string" || !isAbsolute(server.command)) throw new McpConfigError(`mcpServers[${index}].command 必须是绝对路径。`);
			const args = server.args ?? [];
			if (!Array.isArray(args) || args.some((arg) => typeof arg !== "string")) throw new McpConfigError(`mcpServers[${index}].args 必须是字符串列表。`);
			const list = entries(server.env, `mcpServers[${index}].env`);
			records = { env: toRecord(list, `mcpServers[${index}].env`, "env") };
			input = {
				transport: "stdio",
				serverName: name,
				command: server.command,
				args,
				...records,
				cwd,
				failOnStartupError: true
			};
			identity = [
				"stdio",
				server.command,
				args,
				sorted(list),
				cwd
			];
		} else if (server.type === "http") {
			const url = httpUrl(server.url, index);
			const list = entries(server.headers, `mcpServers[${index}].headers`);
			records = { headers: toRecord(list, `mcpServers[${index}].headers`, "header") };
			input = {
				transport: "streamable-http",
				serverName: name,
				url,
				...records,
				failOnStartupError: true
			};
			identity = [
				"http",
				url,
				sorted(list, true)
			];
		} else throw new McpConfigError(`mcpServers[${index}] 用的 ${String(server.type)} 传输不受支持，请改用 stdio 或 http。`);
		let config;
		try {
			config = client.Config(input);
		} catch (error) {
			throw new McpConfigError(`mcpServers[${index}] 无效：${error instanceof Error ? error.message : String(error)}`);
		}
		return {
			name,
			config: {
				...config,
				...records
			},
			fingerprint: JSON.stringify([name, identity])
		};
	});
}
/** An error and the causes it carries, as one line. */
function reason(error) {
	const parts = [];
	let current = error;
	for (let depth = 0; current !== void 0 && current !== null && depth < 4; depth++) {
		const message = current instanceof Error ? current.message : String(current);
		if (message && !parts.includes(message)) parts.push(message);
		current = current.cause;
	}
	return parts.join("：") || "未知错误";
}
/** A server whose tools every session would see is not one client's to add. */
function assertAgentOnly(ctx, agent, name) {
	const tools = ctx.get("tools");
	if (!tools) return;
	const prefix = `mcp__${name}__`;
	const definitions = tools.definitions?.(agent) ?? tools.getAll();
	for (const definition of definitions) if (definition.name.startsWith(prefix) && tools.get(definition.name) === definition) throw new McpStartError(`MCP 服务器「${name}」的工具会出现在所有会话里，已经卸下：这个 DSH 不能只给一个会话添加 MCP 服务器。`);
}
/**
* The servers ACP clients mounted, per Agent. A holder is one client's view of one session; the
* last holder's release unmounts a server. An Agent's disposal unmounts its servers by itself.
*/
var McpMounts = class {
	agents = /* @__PURE__ */ new WeakMap();
	/**
	* Mount `declarations` in the Agent's scope for `holder`. A server another holder declared the
	* same way is shared; a different server under a name already mounted is refused, since one
	* Agent has one tool namespace per name. Resolves once every server is connected and its tools
	* are listed; on failure nothing stays mounted for this holder.
	* @returns the release of this holder's servers.
	*/
	async acquire(modules, agent, declarations, holder) {
		let mounts = this.agents.get(agent);
		if (!mounts) this.agents.set(agent, mounts = /* @__PURE__ */ new Map());
		const held = [];
		const release = async () => {
			await Promise.allSettled(held.splice(0).map((mount) => this.drop(agent, mount, holder)));
		};
		try {
			for (const declaration of declarations) {
				const existing = mounts.get(declaration.name);
				if (existing && existing.fingerprint !== declaration.fingerprint) throw new McpConfigError(`这个会话里已经有另一个客户端声明的同名 MCP 服务器「${declaration.name}」，配置不同，请换一个名字。`);
				const mount = existing ?? this.start(modules, agent, declaration, mounts);
				mount.holders.add(holder);
				held.push(mount);
				await mount.ready;
			}
			return release;
		} catch (error) {
			await release();
			throw error;
		}
	}
	start(modules, agent, declaration, mounts) {
		const scope = modules.scope.createScope(agent.ctx, agent);
		let disposing;
		const mount = {
			name: declaration.name,
			fingerprint: declaration.fingerprint,
			holders: /* @__PURE__ */ new Set(),
			ready: Promise.resolve(),
			dispose: () => disposing ??= scope.dispose()
		};
		mounts.set(declaration.name, mount);
		mount.ready = (async () => {
			try {
				await scope.ctx.plugin(modules.client, declaration.config);
				assertAgentOnly(scope.ctx, agent, declaration.name);
			} catch (error) {
				if (mounts.get(declaration.name) === mount) mounts.delete(declaration.name);
				await mount.dispose().catch(() => void 0);
				throw error instanceof McpStartError ? error : new McpStartError(`MCP 服务器「${declaration.name}」没有启动：${reason(error)}`);
			}
		})();
		mount.ready.catch(() => void 0);
		return mount;
	}
	async drop(agent, mount, holder) {
		if (!mount.holders.delete(holder) || mount.holders.size) return;
		const mounts = this.agents.get(agent);
		if (mounts?.get(mount.name) === mount) mounts.delete(mount.name);
		await mount.dispose();
	}
};
// src/host/dsh-host.ts
/** Connection setup gives up on a model lookup after this, so a slow provider does not hold up the connection. */
const MODEL_INFO_MS = 5e3;
/** A DSH failure the protocol client should see with its message. */
var HostError = class extends Error {
	invalid;
	constructor(message, invalid = false) {
		super(message);
		this.invalid = invalid;
		this.name = "HostError";
	}
};
/** DSH Remote errors carry a stable code and a human message. */
function hostMessage(error) {
	const value = record(error);
	if (typeof value.message === "string" && value.message) return value.message;
	return String(error);
}
var DshHost = class {
	ctx;
	log;
	catalogTask;
	catalogAt = 0;
	/** MCP servers clients declared, mounted per Agent and shared by every connection. */
	mcp = new McpMounts();
	constructor(ctx, log) {
		this.ctx = ctx;
		this.log = log;
		ctx.on("llm/adapters-updated", () => {
			this.catalogTask = void 0;
		}, { global: true });
	}
	get controller() {
		return this.ctx.sessionController;
	}
	get workspaces() {
		return this.ctx.workspaceRegistry;
	}
	get canRename() {
		return this.ctx.get("sessionTitle") !== void 0;
	}
	/** Official rename pins a user title; acknowledge only after its durable event has been flushed. */
	async rename(id, title) {
		const sessions = this.ctx.get("sessions");
		if (!sessions) throw new HostError("DSH session storage is unavailable");
		const accepted = await this.controller.rename({
			sessionId: id,
			title
		});
		const agent = await this.agent(id);
		await sessions.flush(agent.session);
		return accepted.title;
	}
	/** The model DSH gives a session that has not chosen one. */
	defaultModel() {
		try {
			return this.ctx.get("agentDefaultModel")?.currentSelection();
		} catch {
			return;
		}
	}
	/**
	* What the model declares about image input, which DSH checks when a message
	* with images arrives; undefined when it declares nothing or the lookup fails.
	*/
	async imageInput(route, signal) {
		const llm = this.ctx.get("llm");
		if (!llm) return void 0;
		try {
			const info = await llm.resolveModelInfo(route.provider, route.model, signal);
			return info.inputModalities ? {
				name: info.name,
				accepted: info.inputModalities.includes("image")
			} : void 0;
		} catch (error) {
			this.log.debug("agent-bridge: model information unavailable", error);
			return;
		}
	}
	/** The model's context window in tokens, when declared by the LLM adapter. */
	async modelContextWindow(route, signal) {
		const llm = this.ctx.get("llm");
		if (!llm) return void 0;
		try {
			const info = await llm.resolveModelInfo(route.provider, route.model, signal ?? AbortSignal.timeout(MODEL_INFO_MS));
			const raw = info.context?.contextWindow ?? info.contextWindow;
			return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.round(raw) : void 0;
		} catch (error) {
			this.log.debug("agent-bridge: model context window unavailable", error);
			return;
		}
	}
	/**
	* Whether clients are told they may send images, decided as the official
	* dsh-acp does: DSH stores images, and the model new sessions start with
	* declares image input. Whatever DSH cannot tell counts as no.
	*/
	async imagesAdvertised() {
		if (!(this.ctx.get("attachments")?.imageLimits?.mediaTypes ?? []).some((type) => imageMediaType(type))) return false;
		const route = this.defaultModel();
		return route !== void 0 && (await this.imageInput(route, AbortSignal.timeout(MODEL_INFO_MS)))?.accepted === true;
	}
	live(id) {
		return this.ctx.get("agents")?.get(id);
	}
	/** Whether the session's Agent finished its turn within `timeoutMs`. */
	async idle(id, timeoutMs) {
		const deadline = Date.now() + timeoutMs;
		while (this.live(id)?.status === "running") {
			if (Date.now() > deadline) return false;
			await new Promise((resolve) => setTimeout(resolve, 20));
		}
		return true;
	}
	/**
	* Wait for work in the Agent's subagent tree, read structurally like the official dsh-acp
	* does, so compositions without subagents work unchanged.
	* @returns whether work was joined; the caller then checks the Agent again.
	*/
	async treeWork(agent) {
		const subagents = this.ctx.get("subagents");
		return typeof subagents?.waitForTreeWork === "function" ? await subagents.waitForTreeWork(agent) : false;
	}
	/** The session's Agent, resuming it when DSH has not loaded it yet. */
	async agent(id) {
		const found = await this.controller.resolveAgent(id);
		if ("error" in found) throw new HostError("DSH 暂时无法打开这个会话，请稍后重试。");
		return found.agent;
	}
	/** The model catalog, cached for a minute and refreshed when DSH's providers change. */
	async catalog() {
		if (!this.catalogTask || Date.now() - this.catalogAt > 6e4) {
			const models = this.ctx.get("modelController");
			const legacy = this.controller;
			const task = typeof models?.catalog === "function" ? models.catalog() : typeof legacy.modelCatalog === "function" ? legacy.modelCatalog() : void 0;
			if (!task) return void 0;
			this.catalogAt = Date.now();
			this.catalogTask = task;
			task.then((value) => {
				if (value === void 0 && this.catalogTask === task) this.catalogTask = void 0;
			}, () => {
				if (this.catalogTask === task) this.catalogTask = void 0;
			});
		}
		try {
			return await this.catalogTask;
		} catch (error) {
			this.log.warn("agent-bridge: model catalog unavailable", error);
			return;
		}
	}
	/** Active DSH locale from Host user settings (`locale.preference`), falling back to OS locale. */
	locale() {
		return resolveHostLocale(this.ctx);
	}
	permissionChoices(locale = this.locale()) {
		const presets = this.ctx.get("permissionPresets");
		if (!presets) return [];
		return presets.names.map((name) => {
			const option = presets.optionOf(name);
			return localizePermissionPreset(name, option.name, option.description, locale);
		});
	}
	defaultPermission() {
		return this.ctx.get("permissionPresets")?.defaultPreset;
	}
	currentPermission(agent) {
		return agent ? this.ctx.get("permissionPresets")?.current(agent.session) : void 0;
	}
	async presetChoices(locale = this.locale()) {
		const presets = this.ctx.get("agentPresets");
		if (!presets) return [];
		return (await presets.list()).filter((preset) => !preset.broken).map((preset) => localizeAgentPreset(preset, locale));
	}
	defaultPreset() {
		return this.ctx.get("agentPresets")?.defaultId;
	}
	/** The preset a new session starts with: DSH's default, else the first usable preset when none is configured. */
	async initialPreset() {
		return this.defaultPreset() ?? (await this.presetChoices().catch(() => []))[0]?.id;
	}
	/** Plan mode as the Agent sees it: preset-isolated services come first. */
	planMode(agent) {
		const presets = this.ctx.get("agentPresets");
		let value;
		try {
			value = presets?.serviceFor?.(agent, "planMode");
		} catch {
			value = void 0;
		}
		value ??= this.ctx.get("planMode");
		const service = record(value);
		return typeof service.get === "function" && typeof service.set === "function" ? value : void 0;
	}
	/** The service behind DSH's 「启用智能体团队协作」 switch, when DSH composes agent teams. */
	agentTeams() {
		const value = this.ctx.get("agentTeams");
		const service = record(value);
		return typeof service.isEnabled === "function" && typeof service.setEnabled === "function" ? value : void 0;
	}
	/** DSH's background job registry (`@deepseek-ai/dsh-jobs`), when composed into the Host. */
	jobs() {
		const value = this.ctx.get("jobs");
		const service = record(value);
		const events = record(service.events);
		return typeof service.list === "function" && typeof service.get === "function" && typeof service.readAt === "function" && typeof service.kill === "function" && typeof events.subscribe === "function" ? value : void 0;
	}
	/** Recursively list catalog descendants for a root session, when DSH exposes `subagents.listDescendants`. */
	async listSubagentDescendants(rootSessionId, signal) {
		const subagents = this.ctx.get("subagents");
		if (typeof subagents?.listDescendants !== "function") return [];
		try {
			const rows = await subagents.listDescendants(rootSessionId, signal);
			const result = [];
			for (const raw of rows) {
				const row = record(raw);
				if (row.kind !== "child") continue;
				const id = typeof row.id === "string" && row.id ? row.id : void 0;
				const parentId = typeof row.parentId === "string" && row.parentId ? row.parentId : void 0;
				if (!id || !parentId) continue;
				const mode = row.mode === "one-shot" || row.mode === "continuable" || row.mode === "external" ? row.mode : "unknown";
				result.push({
					id,
					parentId,
					depth: typeof row.depth === "number" && Number.isInteger(row.depth) && row.depth >= 1 ? row.depth : 1,
					mode,
					activity: row.activity === "running" ? "running" : "inactive",
					...typeof row.label === "string" && row.label ? { label: row.label } : {},
					...typeof row.name === "string" && row.name ? { name: row.name } : {},
					...typeof row.path === "string" && row.path ? { path: row.path } : {}
				});
			}
			return result;
		} catch (error) {
			this.log.debug("agent-bridge: subagent descendant listing unavailable", error);
			return [];
		}
	}
	presentCall(agent, name, args) {
		try {
			return this.ctx.get("tools")?.get(name, agent)?.presentCall?.(args);
		} catch {
			return;
		}
	}
	presentResult(agent, name, args, result) {
		try {
			return this.ctx.get("tools")?.get(name, agent)?.presentResult?.(args, result);
		} catch {
			return;
		}
	}
	/** Registered commands, then user-invocable skills, for slash menus across protocols. */
	async commands(agent, cwd) {
		const list = [];
		const seen = /* @__PURE__ */ new Set();
		try {
			for (const command of (agent ? this.ctx.get("commands")?.list(agent) : void 0) ?? []) {
				if (seen.has(command.name)) continue;
				seen.add(command.name);
				list.push({
					name: command.name,
					description: command.description,
					source: "command",
					...command.input?.hint ? { inputHint: command.input.hint } : {}
				});
			}
		} catch (error) {
			this.log.warn("agent-bridge: command catalog unavailable", error);
		}
		try {
			for (const skill of await this.ctx.get("skills")?.list({
				...agent ? { scope: agent } : {},
				cwd
			}) ?? []) {
				if (!skill.invocation.userInvocable || seen.has(skill.name)) continue;
				seen.add(skill.name);
				list.push({
					name: skill.name,
					description: skill.description || `使用技能 ${skill.name}`,
					source: "skill"
				});
			}
		} catch (error) {
			this.log.warn("agent-bridge: skill catalog unavailable", error);
		}
		return list;
	}
	/** One stored image loaded from DSH attachments; undefined when missing or unreadable. */
	async imageData(sessionId, block) {
		const attachment = record(record(block).attachment);
		if (typeof attachment.attachmentId === "string" && typeof attachment.mediaType === "string") try {
			return {
				data: (await this.controller.attachment({
					sessionId,
					attachment
				})).data,
				mediaType: attachment.mediaType
			};
		} catch (error) {
			this.log.debug("agent-bridge: image unavailable", error);
		}
	}
	/** Locate a stored DSH image or file attachment on the host filesystem, when file-backed. */
	resolveAttachmentPath(kind, attachment) {
		const store = this.ctx.get("attachments");
		if (!store) return void 0;
		try {
			return kind === "image" ? store.imageHostPath(attachment) : store.fileHostPath(attachment);
		} catch {
			return;
		}
	}
	/** Context occupancy for usage updates: DSH's token meter when composed, else the step's own usage. */
	usage(sessionId, usage) {
		const session = this.ctx.get("sessions")?.get(sessionId);
		if (!session) return void 0;
		const meter = this.ctx.get("tokenMeter");
		let pressure;
		try {
			pressure = meter?.contextPressure?.(session);
		} catch {
			pressure = void 0;
		}
		const size = session.requestContext()?.contextWindow ?? pressure?.contextWindow;
		if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) return void 0;
		let used;
		try {
			used = meter?.measure?.(session)?.totalTokens;
		} catch {
			used = void 0;
		}
		used ??= pressure?.projectedTokens ?? pressure?.pressureTokens;
		if (used === void 0) {
			const value = record(usage);
			if (typeof value.inputTokens !== "number" || !Number.isFinite(value.inputTokens)) return void 0;
			const cacheRead = typeof value.cacheReadTokens === "number" && Number.isFinite(value.cacheReadTokens) ? value.cacheReadTokens : 0;
			const cacheWrite = typeof value.cacheWriteTokens === "number" && Number.isFinite(value.cacheWriteTokens) ? value.cacheWriteTokens : 0;
			if (value.cacheReadTokens !== void 0 || value.cacheWriteTokens !== void 0) used = value.inputTokens + cacheRead + cacheWrite;
			else used = typeof value.outputTokens === "number" && Number.isFinite(value.outputTokens) ? value.inputTokens + value.outputTokens : value.inputTokens;
		}
		if (typeof used !== "number" || !Number.isFinite(used) || used < 0) return void 0;
		return {
			used: Math.round(used),
			size: Math.round(size)
		};
	}
};
// src/host/options.ts
const OFF_HIDDEN_PROVIDERS = /* @__PURE__ */ new Set(["deepseek-account", "deepseek-official"]);
const OPTION = {
	model: "model",
	effort: "reasoning_effort",
	permission: "permission",
	preset: "agent_preset",
	plan: "plan_mode",
	team: "agent_team"
};
/** The effort value that means "the model's own default". */
const DEFAULT_EFFORT = "default";
/**
* `JSON.stringify([provider, model])`, the value the official dsh-acp sends: model IDs may contain
* slashes, and clients that know DSH read the same value from either agent.
*/
function modelValue(selection) {
	return JSON.stringify([selection.provider, selection.model]);
}
/** A model value, or the `provider/model` form earlier releases sent (the provider ends at the first slash). */
function parseModelValue(value) {
	if (value.startsWith("[")) {
		try {
			const pair = JSON.parse(value);
			if (Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && pair[0] && typeof pair[1] === "string" && pair[1]) return {
				provider: pair[0],
				model: pair[1]
			};
		} catch {}
		return;
	}
	const slash = value.indexOf("/");
	if (slash <= 0 || slash === value.length - 1) return void 0;
	return {
		provider: value.slice(0, slash),
		model: value.slice(slash + 1)
	};
}
function findModel(catalog, value) {
	const parsed = parseModelValue(value);
	if (!parsed) return void 0;
	const entry = catalog?.groups.find((group) => group.id === parsed.provider)?.models.find((item) => item.id === parsed.model);
	return entry ? {
		provider: parsed.provider,
		entry
	} : void 0;
}
function catalogEntry(catalog, selection) {
	if (!selection) return void 0;
	return catalog?.groups.find((group) => group.id === selection.provider)?.models.find((item) => item.id === selection.model);
}
/** Reasoning effort choices offered in pickers for one provider/model route. */
function visibleReasoningEfforts(provider, entry) {
	const reasoning = entry?.reasoning;
	if (!reasoning?.efforts.length) return [];
	if (!provider || !OFF_HIDDEN_PROVIDERS.has(provider)) return reasoning.efforts;
	return reasoning.efforts.filter((effort) => effort.id !== "off" || effort.id === reasoning.defaultEffort);
}
/** The effort to keep when switching to `entry`: the current one if offered, else the model's default. */
function carriedEffort(entry, current, provider) {
	const efforts = visibleReasoningEfforts(provider, entry);
	if (current && efforts.some((effort) => effort.id === current)) return current;
	return entry.reasoning?.defaultEffort;
}
/** An on/off value from either the boolean or the select form. */
function switchValue(value) {
	if (typeof value === "boolean") return value;
	if (value === "on" || value === "true") return true;
	if (value === "off" || value === "false") return false;
}
// src/aap/attachments.ts
/**
* Converts AAP v0.1 host-path ContentParts into DSH PromptContentParts (Invariant #8).
* AAP frames carry only host filesystem paths and lightweight metadata — never Base64.
* Bytes are read locally on the DSH host right before submitting to DSH's attachment
* or fileUpload services.
*/
const MAX_ATTACHMENT_BYTES = 52428800;
/**
* Convert AAP ContentParts (+ optional turn-execution command) into DSH PromptContentParts.
* Text, file_ref and snippet blocks coalesce into text blocks; local attachment paths are
* read on-host and mapped either to DSH image parts (when PNG/JPEG/WebP/GIF) or uploaded
* via `ctx.fileUploads` to obtain durable file receipts.
*/
async function convertPartsToDsh(parts, command, options) {
	const out = [];
	const textChunks = [];
	let checkedVision = false;
	const flushText = () => {
		const joined = textChunks.join("\n");
		textChunks.length = 0;
		if (joined.trim()) out.push({
			type: "text",
			text: joined
		});
	};
	if (command) textChunks.push(command.args?.trim() ? `/${command.name} ${command.args.trim()}` : `/${command.name}`);
	for (const part of parts) switch (part.type) {
		case "text":
			if (part.text) textChunks.push(part.text);
			break;
		case "file_ref":
			textChunks.push(formatAapFileRef(part, {
				lineRangeStyle: "colon",
				fallbackLabelToBasename: false
			}));
			break;
		case "snippet":
			textChunks.push(formatAapSnippet(part, {
				snippetStyle: "triple-backtick",
				includeSnippetSourcePath: true
			}));
			break;
		case "attachment": {
			flushText();
			if (!isAbsolute(part.path)) throw new AapError("invalid_argument", `Attachment path must be an absolute host path: ${part.path}`);
			let info;
			try {
				info = await stat(part.path);
			} catch (error) {
				throw new AapError("invalid_argument", `Attachment path is not readable: ${part.path} (${hostMessage(error)})`);
			}
			if (!info.isFile()) throw new AapError("invalid_argument", `Attachment path is not a regular file: ${part.path}`);
			if (info.size > MAX_ATTACHMENT_BYTES) throw new AapError("payload_too_large", `Attachment exceeds ${MAX_ATTACHMENT_BYTES} bytes: ${part.path}`);
			const imgType = imageMediaType(inferMediaType(part.path, part.media_type));
			const name = part.name?.trim() || basename(part.path);
			if (imgType) {
				const store = options.host.ctx.get("attachments");
				if (!store) throw new AapError("unsupported_capability", "DSH attachments service is unavailable");
				if (store.imageLimits?.maxImageBytes && info.size > store.imageLimits.maxImageBytes) throw new AapError("payload_too_large", `Image attachment exceeds DSH limit (${store.imageLimits.maxImageBytes} bytes)`);
				if (!checkedVision) {
					checkedVision = true;
					const route = options.model ?? options.host.defaultModel();
					const input = route ? await options.host.imageInput(route, options.signal) : void 0;
					if (input?.accepted === false) throw new AapError("unsupported_capability", `当前模型「${input.name}」不支持图片输入，请先切换到支持图片输入的模型。`);
				}
				const bytes = await readFile(part.path, { signal: options.signal });
				out.push({
					type: "image",
					mediaType: imgType,
					data: bytes.toString("base64"),
					name
				});
			} else {
				const uploads = options.host.ctx.get("fileUploads");
				if (!uploads) throw new AapError("unsupported_capability", "DSH file upload service is unavailable");
				const bytes = await readFile(part.path, { signal: options.signal });
				const agent = await options.host.agent(options.sessionId);
				try {
					const uploaded = await uploads.upload(agent, {
						data: bytes.toString("base64"),
						name
					}, options.signal);
					out.push({
						type: "file",
						receiptId: uploaded.receiptId
					});
				} catch (error) {
					if (options.signal.aborted) throw new AapError("cancelled", "Attachment upload cancelled");
					throw new AapError("invalid_argument", `DSH failed to accept file attachment '${name}': ${hostMessage(error)}`);
				}
			}
			break;
		}
	}
	flushText();
	if (out.length === 0) throw new AapError("invalid_argument", "Message content must not be empty");
	return out;
}
// src/aap/capabilities.ts
/** Dynamic capability calculation for DSH under AAP v0.1. Pure. */
const DSH_AGENT_TITLE = "DeepSeek Harness";
function buildAgentCapabilities(ready) {
	return {
		create_session: cap(true, ready, ready ? void 0 : "host_not_ready"),
		get_sessions: cap(true, true),
		watch_sessions: cap(true, true),
		inspect_context: cap(true, true)
	};
}
function buildSessionCapabilities(input) {
	const busy = input.status === "running" || input.status === "waiting_interaction";
	const imageReason = !input.hasAttachments ? "attachments_unavailable" : !input.modelAcceptsImage ? "model_no_vision" : void 0;
	return {
		send: busy ? cap(true, false, "turn_running") : cap(true, true),
		steer: busy ? cap(true, true) : cap(true, false, "no_active_turn"),
		queue: busy ? cap(true, true) : cap(true, false, "session_idle"),
		interrupt: busy ? cap(true, true) : cap(true, false, "no_active_turn"),
		rename: cap(input.canRename, input.canRename, input.canRename ? void 0 : "session_title_unavailable"),
		delete: busy ? cap(true, false, "turn_running") : cap(true, true),
		fork: busy ? cap(true, false, "turn_running") : cap(true, true),
		rewind: cap(false),
		set_selections: cap(true, true),
		run_command: cap(true, true),
		input_image: cap(input.hasAttachments, input.hasAttachments && input.modelAcceptsImage, imageReason),
		input_audio: cap(false),
		input_file: cap(input.hasFileUpload, input.hasFileUpload, input.hasFileUpload ? void 0 : "file_upload_unavailable")
	};
}
// src/host/dsh-codecs.ts
const PLAN_STATUSES = /* @__PURE__ */ new Set([
	"pending",
	"in_progress",
	"completed"
]);
/**
* Expand compacted active-attempt stream records (`text-chunks`, `reasoning-chunks`, `chunk`)
* into normalized stream delta chunks; returns `undefined` if any entry has an unknown shape.
*/
function expandStreamRecords(records) {
	const chunks = [];
	for (const raw of records) {
		const item = record(raw);
		switch (item.type) {
			case "text-chunks":
			case "reasoning-chunks": {
				if (typeof item.index !== "number" || !Array.isArray(item.texts)) return void 0;
				const type = item.type === "text-chunks" ? "text-delta" : "reasoning-delta";
				for (const text of item.texts) {
					if (typeof text !== "string") return void 0;
					chunks.push({
						type,
						index: item.index,
						text
					});
				}
				break;
			}
			case "tool-call-chunks": break;
			case "chunk":
				if (record(item.chunk).type === void 0) return void 0;
				chunks.push(record(item.chunk));
				break;
			default: return;
		}
	}
	return chunks;
}
function parseArguments(text) {
	if (typeof text !== "string") return text;
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}
function blockText(blocks) {
	if (!Array.isArray(blocks)) return "";
	return blocks.map((block) => {
		const value = record(block);
		if (value.type === "text" && typeof value.text === "string") return value.text;
		if (value.type === "image") return "[图片]";
		if (value.type === "file") return `[文件 ${typeof record(value.attachment).name === "string" ? record(value.attachment).name : ""}]`;
		return "";
	}).filter(Boolean).join("\n");
}
/** DSH `todos` list -> ACP `PlanEntry[]`. */
function planEntries(todos) {
	if (!Array.isArray(todos)) return [];
	const entries = [];
	for (const raw of todos) {
		const item = record(raw);
		if (typeof item.content !== "string" || typeof item.status !== "string" || !PLAN_STATUSES.has(item.status)) continue;
		entries.push({
			content: item.content,
			priority: "medium",
			status: item.status
		});
	}
	return entries;
}
function mapDshToolKindToAap(name, view) {
	const lower = name.toLowerCase();
	if (lower.startsWith("mcp__")) return "mcp";
	if (view) {
		if (view.card === "diff") return "edit";
		if (view.card === "terminal") return "execute";
		switch (record(view).kind) {
			case "read": return "read";
			case "edit": return "edit";
			case "delete": return "delete";
			case "execute": return "execute";
			case "search": return "search";
			case "fetch": return "fetch";
		}
	}
	if (/read|view|cat|list|ls/u.test(lower)) return "read";
	if (/write|create/u.test(lower)) return "write";
	if (/edit|patch|replace/u.test(lower)) return "edit";
	if (/delete|remove|rm/u.test(lower)) return "delete";
	if (/bash|shell|exec|run|terminal/u.test(lower)) return "execute";
	if (/search|grep|find|glob/u.test(lower)) return "search";
	if (/fetch|http|web/u.test(lower)) return "fetch";
	return "other";
}
function dshToolLocationsToAap(view) {
	const raw = record(view).locations;
	if (!Array.isArray(raw)) return void 0;
	const locations = [];
	for (const entry of raw) {
		const item = record(entry);
		if (typeof item.path !== "string" || !item.path) continue;
		const line = typeof item.line === "number" && Number.isInteger(item.line) && item.line > 0 ? item.line : void 0;
		locations.push({
			path: item.path,
			...line ? { start_line: line } : {}
		});
	}
	return locations.length > 0 ? locations : void 0;
}
function dshToolDiffsToAap(view) {
	const raw = record(view).diffs;
	if (!Array.isArray(raw)) return void 0;
	const diffs = [];
	for (const entry of raw) {
		const item = record(entry);
		if (typeof item.path !== "string" || !item.path || typeof item.newText !== "string") continue;
		diffs.push({
			path: item.path,
			...typeof item.oldText === "string" ? { old_text: item.oldText } : {},
			new_text: item.newText
		});
	}
	return diffs.length > 0 ? diffs : void 0;
}
function dshBlocksToAapParts$1(blocks, options) {
	const parts = [];
	const coalesceText = options?.coalesceText ?? true;
	let text = "";
	const flush = () => {
		if (text) {
			parts.push({
				type: "text",
				text
			});
			text = "";
		}
	};
	for (const raw of blocks) {
		const block = record(raw);
		if (block.type === "text" && typeof block.text === "string") {
			if (coalesceText) text += block.text;
			else if (block.text) parts.push({
				type: "text",
				text: block.text
			});
		} else if (block.type === "image" || block.type === "file") {
			if (coalesceText) flush();
			const attachment = record(block.attachment);
			const directPath = typeof attachment.path === "string" && attachment.path ? attachment.path : typeof attachment.filePath === "string" && attachment.filePath ? attachment.filePath : void 0;
			const resolvedPath = options?.resolveAttachmentPath?.(block.type, attachment) ?? directPath ?? options?.fallbackAttachmentPath?.(block.type, attachment);
			if (!resolvedPath) {
				const missingPart = options?.onMissingPath?.(block.type, attachment);
				if (missingPart) parts.push(missingPart);
				continue;
			}
			const mediaType = typeof attachment.mediaType === "string" && attachment.mediaType ? attachment.mediaType : typeof attachment.mimeType === "string" && attachment.mimeType ? attachment.mimeType : void 0;
			const name = typeof attachment.name === "string" && attachment.name ? attachment.name : void 0;
			const sizeBytes = typeof attachment.bytes === "number" && Number.isInteger(attachment.bytes) && attachment.bytes >= 0 ? attachment.bytes : typeof attachment.size === "number" && Number.isInteger(attachment.size) && attachment.size >= 0 ? attachment.size : typeof attachment.byteLength === "number" && Number.isInteger(attachment.byteLength) && attachment.byteLength >= 0 ? attachment.byteLength : void 0;
			parts.push({
				type: "attachment",
				path: resolvedPath,
				...mediaType ? { media_type: mediaType } : {},
				...name ? { name } : {},
				...sizeBytes !== void 0 ? { size_bytes: sizeBytes } : {}
			});
		}
	}
	if (coalesceText) flush();
	return parts;
}
const PLAN_REVIEW_TITLE = "批准这个计划并退出计划模式？";
function localizedText(text) {
	const value = record(text);
	for (const key of [
		"zh-CN",
		"zh",
		"en"
	]) if (typeof value[key] === "string" && value[key]) return value[key];
}
function formatSearchResultView(view) {
	return `${(view.shape === "paths" ? view.paths : view.files.flatMap((file) => file.matches.map((match) => `${file.path}:${match.lineNumber}: ${match.line}`))).join("\n")}${view.truncated ? `\n…（共 ${view.total} 项，只列出一部分）` : ""}`;
}
// src/host/interaction-stream.ts
/** Connection renamed its local owner from operator to browserPeer in 0.2.1. */
function interactionPeer(connection) {
	const peer = connection.browserPeer ?? connection.operator;
	if (!peer) throw new Error("DSH Connection does not provide a local owner Peer.");
	return peer;
}
/** Older Gateways omit uplink and peer; current ones require an explicit owner. */
function openInteractionEvents(wireStream, signal, peer) {
	const open = wireStream.open;
	const args = ["$events", { args: {} }];
	if (open.length === 5) args.push((async function* () {})(), peer, signal);
	else if (open.length === 3) args.push(signal);
	else throw new Error("Unsupported DSH interaction stream signature.");
	return Reflect.apply(open, wireStream, args);
}
var InteractionStream = class {
	clientId;
	activeContext;
	gateway;
	/** Ends the current stream only; the run loop then opens the next one at once. */
	connection;
	readyWaiters = /* @__PURE__ */ new Set();
	closed = false;
	dispose;
	get available() {
		return this.clientId !== void 0;
	}
	constructor(ctx, receive, log) {
		const scope = ctx.inject(["typertGateway", "connection"], (ready) => {
			const abort = new AbortController();
			this.gateway = ready.typertGateway;
			const run = async () => {
				let failed = false;
				while (!abort.signal.aborted) {
					const connection = new AbortController();
					this.connection = connection;
					const signal = AbortSignal.any([abort.signal, connection.signal]);
					try {
						const stream = await openInteractionEvents(ready.typertGateway.wireStream, signal, interactionPeer(ready.connection));
						for await (const value of stream) {
							if (signal.aborted) break;
							const frame = record(value);
							if (frame.type === "ready" && typeof frame.clientId === "string") {
								if (failed) log.info("agent-bridge: interaction stream recovered");
								failed = false;
								this.clientId = frame.clientId;
								this.activeContext = ready;
								for (const wake of [...this.readyWaiters]) wake();
							} else await receive(frame);
						}
					} catch (error) {
						if (!signal.aborted && !failed) log.warn("agent-bridge: interaction stream failed", error);
						if (!signal.aborted) failed = true;
					} finally {
						this.clientId = void 0;
						this.activeContext = void 0;
						if (this.connection === connection) this.connection = void 0;
					}
					if (connection.signal.aborted && !abort.signal.aborted) continue;
					try {
						await setTimeout$1(500, void 0, { signal: abort.signal });
					} catch {
						break;
					}
				}
			};
			ready.effect(() => {
				const task = run();
				return async () => {
					abort.abort();
					this.gateway = void 0;
					await task;
				};
			}, "agents-anywhere-agent-bridge: interaction stream");
		});
		this.dispose = async () => {
			await scope.dispose();
		};
	}
	/** Whether DSH still waits for an answer to one of `events` from this Agent. */
	waiting(agentId, events) {
		let pending;
		try {
			pending = this.gateway?.getPendingRemoteEvents?.();
		} catch {
			pending = void 0;
		}
		return Boolean(pending?.some((item) => item.agentId === agentId && events.includes(item.event)));
	}
	/** Reopen the stream, so DSH delivers the requests that are still waiting again. */
	reconnect() {
		this.connection?.abort();
	}
	/** Resolves once a stream is connected, after `timeoutMs`, or when the plugin unloads. */
	connected(timeoutMs) {
		if (this.clientId || this.closed) return Promise.resolve();
		return new Promise((resolve) => {
			const done = () => {
				clearTimeout(timer);
				this.readyWaiters.delete(done);
				resolve();
			};
			const timer = setTimeout(done, timeoutMs);
			timer.unref?.();
			this.readyWaiters.add(done);
		});
	}
	async reply(eventId, outcome) {
		await this.connected(5e3);
		const ctx = this.activeContext, clientId = this.clientId;
		if (!ctx || !clientId) throw new Error("DSH interaction stream is not connected.");
		const rpcId = randomUUID();
		const handler = ctx.connection.createSharedFetchHandler("/api");
		const request = new Request("http://127.0.0.1/api/$events/result", {
			method: "POST",
			headers: { "content-type": "application/json" },
			signal: AbortSignal.timeout(15e3),
			body: JSON.stringify({
				type: "client-request",
				rpcId,
				method: "$events/result",
				payload: { args: {
					clientId,
					eventId,
					outcome
				} }
			})
		});
		const response = await Reflect.apply(handler.fetch, handler, [request, interactionPeer(ctx.connection)]);
		const envelope = record(await response.json());
		if (!response.ok || envelope.type !== "server-response" || envelope.rpcId !== rpcId || record(envelope.result).ok !== true) throw new Error("DSH did not accept the interaction result.");
	}
	async close() {
		this.closed = true;
		for (const wake of [...this.readyWaiters]) wake();
		await this.dispose();
	}
};
// src/host/interactions.ts
const QUESTION_DECLINED = {
	kind: "rejected",
	error: {
		name: "UserQuestionError",
		code: "ASK_CANCELLED",
		message: "用户取消了问答。"
	}
};
/** The first defined answer, or undefined when every target passes. */
async function first(answers) {
	return new Promise((resolve) => {
		let pending = answers.length;
		if (!pending) {
			resolve(void 0);
			return;
		}
		for (const answer of answers) answer.then((value) => {
			if (value !== void 0) resolve(value);
			else if (--pending === 0) resolve(void 0);
		}, () => {
			if (--pending === 0) resolve(void 0);
		});
	});
}
const KINDS$1 = {
	"approval/request": "approval",
	"user-questions/request": "question"
};
var InteractionHub = class {
	ctx;
	log;
	targets = /* @__PURE__ */ new Set();
	observers = /* @__PURE__ */ new Set();
	pending = /* @__PURE__ */ new Map();
	/** Waiting events this hub already replied `next` to, so only those need stream reconnect on redelivery. */
	passed = /* @__PURE__ */ new Map();
	reconnecting = false;
	/** One stream for both kinds: DSH delivers every waterfall to every stream, and each delivery needs exactly one reply. */
	stream;
	constructor(ctx, log) {
		this.ctx = ctx;
		this.log = log;
		this.stream = new InteractionStream(ctx, (frame) => this.receive(frame), log);
	}
	/** Whether DSH is delivering approvals and questions to this bridge yet. */
	get available() {
		const connected = this.stream.available;
		return {
			approvals: connected && Boolean(this.ctx.get("approval")),
			questions: connected && Boolean(this.ctx.get("userQuestions"))
		};
	}
	/** Sessions currently following, across every connection. */
	get size() {
		return this.targets.size;
	}
	/**
	* A session a client opens may have requests DSH sent while nobody here
	* could answer them; this bridge passed those on, and they now wait in DSH
	* Desktop. A new stream receives every waiting request again, so the client
	* that just opened the session is asked too.
	*/
	add(target) {
		this.targets.add(target);
		this.redeliverIfWaiting(target.dshId);
	}
	remove(target) {
		this.targets.delete(target);
	}
	addObserver(observer) {
		this.observers.add(observer);
	}
	removeObserver(observer) {
		this.observers.delete(observer);
	}
	/**
	* Deliver any already-tracked pending interaction for `agentId` to matching observers,
	* and request stream redelivery if DSH is holding interactions not yet tracked locally.
	*/
	redeliverIfWaiting(agentId) {
		let deliveredLocally = false;
		for (const entry of this.pending.values()) {
			if (entry.settled || entry.agentId !== agentId) continue;
			for (const observer of this.observers) {
				if (entry.observers.has(observer) || !observer.accepts(agentId)) continue;
				entry.observers.add(observer);
				deliveredLocally = true;
				try {
					observer.onOpened(entry.event);
				} catch (error) {
					this.log.warn("agent-bridge: interaction observer open failed", error);
				}
			}
		}
		if ([...this.pending.values()].some((entry) => !entry.settled && entry.agentId === agentId)) return true;
		if (!this.stream.waiting(agentId, Object.keys(KINDS$1))) return deliveredLocally;
		const hasPassed = [...this.passed.values()].includes(agentId);
		if (!this.reconnecting && hasPassed) {
			this.reconnecting = true;
			queueMicrotask(() => {
				this.reconnecting = false;
				this.passed.clear();
				this.stream.reconnect();
			});
		}
		return true;
	}
	/** Whether DSH's gateway currently reports any pending approval/question for `agentId`. */
	hasWaiting(agentId) {
		if ([...this.pending.values()].some((entry) => !entry.settled && entry.agentId === agentId)) return true;
		return this.stream.waiting(agentId, Object.keys(KINDS$1));
	}
	async receive(frame) {
		const eventId = frame.eventId;
		if (typeof eventId !== "string") return;
		if (frame.type === "cancel") {
			this.passed.delete(eventId);
			const entry = this.pending.get(eventId);
			if (entry && !entry.settled) {
				entry.settled = true;
				entry.settledElsewhere = true;
				entry.abort.abort();
				this.pending.delete(eventId);
				for (const observer of entry.observers) try {
					observer.onClosed(eventId, "settled_elsewhere");
				} catch (error) {
					this.log.debug("agent-bridge: interaction observer close failed", error);
				}
			}
			return;
		}
		if (frame.type !== "waterfall") return;
		const existing = this.pending.get(eventId);
		if (existing) {
			if (!existing.settled) for (const observer of this.observers) {
				if (existing.observers.has(observer) || !observer.accepts(existing.agentId)) continue;
				existing.observers.add(observer);
				try {
					observer.onOpened(existing.event);
				} catch (error) {
					this.log.warn("agent-bridge: interaction observer open failed", error);
				}
			}
			return;
		}
		const kind = typeof frame.event === "string" ? KINDS$1[frame.event] : void 0;
		const agentId = typeof frame.agentId === "string" ? frame.agentId : void 0;
		const targets = kind && agentId ? [...this.targets].filter((target) => target.dshId === agentId) : [];
		const observers = kind && agentId ? [...this.observers].filter((observer) => observer.accepts(agentId)) : [];
		if (!kind || !agentId || !targets.length && !observers.length) {
			if (kind && agentId) this.passed.set(eventId, agentId);
			await this.reply(eventId, { kind: "next" });
			return;
		}
		const request = record(frame.request);
		const approval = kind === "approval" ? {
			eventId,
			toolName: typeof request.toolName === "string" ? request.toolName : "工具",
			...typeof request.reason === "string" ? { reason: request.reason } : {},
			...typeof request.callId === "string" ? { callId: request.callId } : {}
		} : void 0;
		const question = kind === "question" ? {
			eventId,
			questions: request.questions
		} : void 0;
		const entry = {
			eventId,
			agentId,
			event: void 0,
			abort: new AbortController(),
			observers: new Set(observers),
			settled: false,
			settledElsewhere: false
		};
		const settleFromObserver = async (outcome) => {
			if (entry.settled) return false;
			entry.settled = true;
			this.pending.delete(eventId);
			entry.abort.abort();
			for (const observer of entry.observers) try {
				observer.onClosed(eventId, "settled_here");
			} catch (error) {
				this.log.debug("agent-bridge: interaction observer close failed", error);
			}
			await this.reply(eventId, outcome);
			return true;
		};
		const eventPayload = {
			eventId,
			agentId,
			kind,
			...approval ? { approval } : {},
			...question ? { question } : {},
			settle: settleFromObserver
		};
		entry.event = eventPayload;
		this.pending.set(eventId, entry);
		for (const observer of observers) try {
			observer.onOpened(eventPayload);
		} catch (error) {
			this.log.warn("agent-bridge: interaction observer open failed", error);
		}
		if (targets.length > 0) this.decideTargets(kind, entry, approval, question, targets).catch((error) => this.log.warn("agent-bridge: interaction failed", error));
	}
	async decideTargets(kind, entry, approval, question, targets) {
		let outcome;
		if (kind === "approval" && approval) {
			const decision = await first(targets.map((target) => target.approve(approval, entry.abort.signal)));
			outcome = decision === void 0 ? void 0 : {
				kind: "result",
				value: decision
			};
		} else if (kind === "question" && question) {
			const decision = await first(targets.map((target) => target.answer(question, entry.abort.signal)));
			outcome = decision === void 0 ? void 0 : decision.kind === "answered" ? {
				kind: "result",
				value: decision.value
			} : QUESTION_DECLINED;
		}
		if (entry.settled || entry.settledElsewhere) return;
		if (outcome === void 0) {
			if (entry.observers.size > 0) return;
			entry.settled = true;
			this.pending.delete(entry.eventId);
			this.passed.set(entry.eventId, entry.agentId);
			await this.reply(entry.eventId, { kind: "next" });
			return;
		}
		entry.settled = true;
		this.pending.delete(entry.eventId);
		entry.abort.abort();
		for (const observer of entry.observers) try {
			observer.onClosed(entry.eventId, "settled_elsewhere");
		} catch (error) {
			this.log.debug("agent-bridge: interaction observer close failed", error);
		}
		await this.reply(entry.eventId, outcome);
	}
	async reply(eventId, outcome) {
		try {
			await this.stream.reply(eventId, outcome);
		} catch (error) {
			this.log.debug("agent-bridge: interaction reply not accepted", error);
		}
	}
	async close() {
		for (const entry of this.pending.values()) {
			entry.settled = true;
			entry.abort.abort();
			for (const observer of entry.observers) try {
				observer.onClosed(entry.eventId, "settled_elsewhere");
			} catch {}
		}
		this.pending.clear();
		this.passed.clear();
		await this.stream.close();
	}
};
// src/aap/interactions.ts
/**
* Pure conversion between DSH pending interactions (`approval/request` and
* `user-questions/request`) and stateful AAP v0.1 `Interaction` cards + response
* validation (Invariants #1 and #3).
*/
/** Map a DSH `approval/request` into a blocking AAP `permission` Interaction. */
function approvalToInteraction(req, meta = {}) {
	return {
		interaction: {
			id: req.eventId,
			role: "permission",
			blocking: true,
			title: `允许执行工具「${req.toolName}」？`,
			...req.reason ? { summary: req.reason } : {},
			badge: {
				label: "需要审批",
				tone: "warning"
			},
			...meta.slotId ? { slot_id: meta.slotId } : {},
			...meta.turnId ? { turn_id: meta.turnId } : {},
			...req.callId ? { item_id: `tool:${req.callId}` } : {},
			actions: [{
				id: "allow_once",
				kind: "button",
				label: "允许一次",
				tone: "accent"
			}, {
				id: "reject",
				kind: "button",
				label: "拒绝",
				tone: "danger"
			}],
			created_at: meta.createdAt ?? (/* @__PURE__ */ new Date()).toISOString(),
			ext: {
				"dsh/kind": "approval",
				"dsh/tool_name": req.toolName,
				...req.callId ? { "dsh/call_id": req.callId } : {}
			}
		},
		resolve(actionId) {
			if (actionId === "allow_once") return {
				kind: "result",
				value: "allowed-once"
			};
			if (actionId === "reject") return {
				kind: "result",
				value: "rejected"
			};
			throw new AapError("invalid_argument", `Unknown approval action '${actionId}'`);
		}
	};
}
function parseQuestions(raw) {
	if (!Array.isArray(raw)) return [];
	const list = [];
	const seen = /* @__PURE__ */ new Set();
	for (const item of raw) {
		const value = record(item);
		if (typeof value.id !== "string" || !value.id || seen.has(value.id) || typeof value.question !== "string") continue;
		seen.add(value.id);
		const options = [];
		for (const opt of Array.isArray(value.options) ? value.options : []) {
			const entry = record(opt);
			if (typeof entry.label !== "string" || !entry.label) continue;
			options.push({
				label: entry.label,
				...typeof entry.description === "string" && entry.description ? { description: entry.description } : {}
			});
		}
		const intent = record(value.intent);
		const intentKind = typeof intent.kind === "string" ? intent.kind : void 0;
		list.push({
			id: value.id,
			question: value.question,
			...typeof value.header === "string" && value.header ? { header: value.header } : {},
			...typeof value.detail === "string" && value.detail ? { detail: value.detail } : {},
			options,
			multiSelect: value.multiSelect === true,
			...intentKind ? { intentKind } : {},
			intent
		});
	}
	return list;
}
function parseQuestionFieldAnswer(q, rawValue) {
	const fixed = q.intentKind === "approval";
	if (q.options.length === 0) {
		const text = typeof rawValue === "string" ? rawValue.trim() : "";
		if (!text) throw new AapError("invalid_argument", `Question '${q.id}' requires a non-empty text answer`);
		return {
			id: q.id,
			selected: [],
			custom: text
		};
	}
	const labels = new Set(q.options.map((o) => o.label));
	if (rawValue && typeof rawValue === "object" && !Array.isArray(rawValue)) {
		const obj = record(rawValue);
		const rawSelected = Array.isArray(obj.selected) ? obj.selected : typeof obj.selected === "string" && obj.selected ? [obj.selected] : [];
		const selected = [];
		for (const s of rawSelected) {
			if (typeof s !== "string" || !labels.has(s)) throw new AapError("invalid_argument", `Invalid option '${String(s)}' for question '${q.id}'`);
			if (!selected.includes(s)) selected.push(s);
		}
		const custom = typeof obj.custom === "string" ? obj.custom.trim() : "";
		if (custom && fixed) throw new AapError("invalid_argument", `Question '${q.id}' does not accept custom answers`);
		if (!selected.length && !custom) throw new AapError("invalid_argument", `Question '${q.id}' requires a selection or answer`);
		if (!q.multiSelect) {
			if (custom) return {
				id: q.id,
				selected: [],
				custom
			};
			return {
				id: q.id,
				selected: selected.slice(0, 1)
			};
		}
		return {
			id: q.id,
			selected,
			...custom ? { custom } : {}
		};
	}
	if (!q.multiSelect) {
		if (typeof rawValue !== "string" || !rawValue.trim()) throw new AapError("invalid_argument", `Question '${q.id}' requires a string value`);
		const trimmed = rawValue.trim();
		if (labels.has(rawValue)) return {
			id: q.id,
			selected: [rawValue]
		};
		if (labels.has(trimmed)) return {
			id: q.id,
			selected: [trimmed]
		};
		if (fixed) throw new AapError("invalid_argument", `Invalid option '${rawValue}' for question '${q.id}'`);
		return {
			id: q.id,
			selected: [],
			custom: trimmed
		};
	}
	const items = Array.isArray(rawValue) ? rawValue : typeof rawValue === "string" && rawValue.trim() ? [rawValue] : void 0;
	if (!items || items.length === 0) throw new AapError("invalid_argument", `Question '${q.id}' requires at least one selection`);
	const selected = [];
	const customParts = [];
	for (const item of items) {
		if (typeof item !== "string" || !item.trim()) throw new AapError("invalid_argument", `Question '${q.id}' received an invalid option`);
		if (labels.has(item)) {
			if (!selected.includes(item)) selected.push(item);
		} else if (!fixed) customParts.push(item.trim());
		else throw new AapError("invalid_argument", `Invalid option '${item}' for question '${q.id}'`);
	}
	const custom = customParts.join(", ");
	if (!selected.length && !custom) throw new AapError("invalid_argument", `Question '${q.id}' requires at least one selection`);
	return {
		id: q.id,
		selected,
		...custom ? { custom } : {}
	};
}
/** Map a DSH `user-questions/request` into a blocking AAP `question` / `plan_review` / `permission` Interaction. */
function questionToInteraction(req, meta = {}) {
	const questions = parseQuestions(req.questions);
	const createdAt = meta.createdAt ?? (/* @__PURE__ */ new Date()).toISOString();
	if (questions.length === 1) {
		const q = questions[0];
		if ((q.intentKind === "plan-review" || q.intentKind === "approval") && !q.multiSelect && q.options.length > 0) {
			const isReview = q.intentKind === "plan-review";
			const title = isReview ? PLAN_REVIEW_TITLE : localizedText(record(q.intent.display).question) ?? (q.header ? `${q.header}：${q.question}` : q.question);
			const summaryParts = [isReview ? q.question : void 0, q.detail].filter((s) => Boolean(s));
			const summary = summaryParts.length > 0 ? summaryParts.join("\n\n") : void 0;
			const optionByAction = /* @__PURE__ */ new Map();
			const actions = q.options.map((opt, index) => {
				const actionId = `option:${index}`;
				optionByAction.set(actionId, opt.label);
				let tone;
				if (isReview) tone = opt.label === q.intent.approve ? "accent" : "default";
				else if (opt.label === q.intent.reject) tone = "danger";
				else if (opt.label === q.intent.always || opt.label === q.intent.once || index === 0) tone = "accent";
				return {
					id: actionId,
					kind: "button",
					label: isReview ? opt.label === q.intent.approve ? "批准计划" : opt.label === "Keep planning" ? "继续规划" : opt.label : opt.description ? `${opt.label}（${opt.description}）` : opt.label,
					...tone ? { tone } : {}
				};
			});
			actions.push({
				id: "decline",
				kind: "button",
				label: "取消",
				tone: "default"
			});
			return {
				interaction: {
					id: req.eventId,
					role: isReview ? "plan_review" : "permission",
					blocking: true,
					title,
					...summary ? { summary } : {},
					badge: {
						label: isReview ? "计划审阅" : "需要确认",
						tone: "warning"
					},
					...meta.slotId ? { slot_id: meta.slotId } : {},
					...meta.turnId ? { turn_id: meta.turnId } : {},
					actions,
					created_at: createdAt,
					ext: {
						"dsh/kind": "question",
						"dsh/intent": q.intentKind,
						"dsh/question_id": q.id
					}
				},
				resolve(actionId) {
					if (actionId === "decline") return QUESTION_DECLINED;
					const label = optionByAction.get(actionId);
					if (label !== void 0) return {
						kind: "result",
						value: { answers: [{
							id: q.id,
							selected: [label]
						}] }
					};
					throw new AapError("invalid_argument", `Unknown interaction action '${actionId}'`);
				}
			};
		}
	}
	if (questions.length === 0) return {
		interaction: {
			id: req.eventId,
			role: "question",
			blocking: true,
			title: "需要用户输入",
			...meta.slotId ? { slot_id: meta.slotId } : {},
			...meta.turnId ? { turn_id: meta.turnId } : {},
			actions: [{
				id: "decline",
				kind: "button",
				label: "取消"
			}],
			created_at: createdAt,
			ext: { "dsh/kind": "question" }
		},
		resolve(actionId) {
			if (actionId === "decline") return QUESTION_DECLINED;
			throw new AapError("invalid_argument", `Unknown interaction action '${actionId}'`);
		}
	};
	const fields = questions.map((q) => {
		const label = q.header ? `${q.header}：${q.question}` : q.question;
		if (q.options.length === 0) return {
			id: q.id,
			label,
			...q.detail ? { description: q.detail } : {},
			required: true,
			input: {
				type: "text",
				placeholder: "请输入回答"
			}
		};
		const options = q.options.map((o) => ({
			value: o.label,
			label: o.label,
			...o.description ? { description: o.description } : {}
		}));
		const allowCustom = q.intentKind !== "approval";
		return {
			id: q.id,
			label,
			...q.detail ? { description: q.detail } : {},
			required: true,
			input: q.multiSelect ? {
				type: "multi_select",
				options,
				allow_custom: allowCustom
			} : {
				type: "single_select",
				options,
				allow_custom: allowCustom
			}
		};
	});
	const first = questions[0];
	const title = questions.length === 1 ? first.header ? `${first.header}：${first.question}` : first.question : `请回答以下 ${questions.length} 个问题`;
	const summary = questions.map((q) => [
		q.header,
		q.question,
		q.detail
	].filter(Boolean).join("：")).join("\n");
	return {
		interaction: {
			id: req.eventId,
			role: "question",
			blocking: true,
			title,
			...summary ? { summary } : {},
			badge: {
				label: "需要回答",
				tone: "accent"
			},
			...meta.slotId ? { slot_id: meta.slotId } : {},
			...meta.turnId ? { turn_id: meta.turnId } : {},
			actions: [{
				id: "submit",
				kind: "form",
				label: "提交回答",
				submit_label: "提交",
				fields
			}, {
				id: "decline",
				kind: "button",
				label: "取消",
				tone: "default"
			}],
			created_at: createdAt,
			ext: {
				"dsh/kind": "question",
				"dsh/question_count": questions.length
			}
		},
		resolve(actionId, input) {
			if (actionId === "decline") return QUESTION_DECLINED;
			if (actionId !== "submit") throw new AapError("invalid_argument", `Unknown interaction action '${actionId}'`);
			if (!input || typeof input !== "object" || Array.isArray(input)) throw new AapError("invalid_argument", "Form interaction requires an object input map keyed by field id");
			const values = record(input);
			return {
				kind: "result",
				value: { answers: questions.map((q) => parseQuestionFieldAnswer(q, values[q.id])) }
			};
		}
	};
}
// src/aap/selections.ts
function modelSelectionOptions(catalog, current) {
	const routable = new Set(catalog?.routableProviders ?? []);
	const options = [];
	for (const group of catalog?.groups ?? []) {
		if (routable.size > 0 && !routable.has(group.id)) continue;
		for (const model of group.models) {
			const value = modelValue({
				provider: group.id,
				model: model.id
			});
			const badgeObj = record(model.badge);
			const badgeLabel = typeof model.badge === "string" ? model.badge : typeof badgeObj.text === "string" ? badgeObj.text : typeof badgeObj.label === "string" ? badgeObj.label : void 0;
			options.push({
				value,
				label: model.name,
				short_label: model.name,
				group: group.name,
				...model.description ? { description: model.description } : {},
				...badgeLabel ? { badges: [badgeLabel] } : {}
			});
		}
	}
	if (current) {
		const currentVal = modelValue(current);
		if (!options.some((option) => option.value === currentVal)) options.push({
			value: currentVal,
			label: current.model,
			short_label: current.model,
			group: current.provider
		});
	}
	return options;
}
/** Build declarative AAP Selections matching DSH's model, effort, permission, preset, plan and team controls. */
function buildSelections(state) {
	const locale = state.locale ?? "zh";
	const labels = selectionLabels(locale);
	const selections = [];
	const model = state.model ?? state.catalog?.default;
	if (model) {
		const currentModelVal = modelValue(model);
		selections.push({
			id: OPTION.model,
			kind: "single",
			role: "model",
			label: labels.model,
			placement: "primary",
			value: currentModelVal,
			options: modelSelectionOptions(state.catalog, model)
		});
		const entry = catalogEntry(state.catalog, model);
		const reasoning = entry?.reasoning;
		const visibleEfforts = visibleReasoningEfforts(model.provider, entry);
		if (visibleEfforts.length) {
			const current = model.reasoningEffort ?? reasoning?.defaultEffort ?? "default";
			const options = reasoning?.defaultEffort ? [] : [{
				value: DEFAULT_EFFORT,
				label: labels.effortDefault,
				short_label: labels.effortDefault
			}];
			for (const effort of visibleEfforts) options.push({
				value: effort.id,
				label: effort.name,
				short_label: effort.name,
				...effort.description ? { description: effort.description } : {}
			});
			if (!options.some((option) => option.value === current)) {
				const raw = reasoning?.efforts.find((effort) => effort.id === current);
				options.push(raw ? {
					value: raw.id,
					label: raw.name,
					short_label: raw.name,
					...raw.description ? { description: raw.description } : {}
				} : {
					value: current,
					label: current,
					short_label: current
				});
			}
			selections.push({
				id: OPTION.effort,
				kind: "single",
				role: "effort",
				label: labels.effort,
				placement: "primary",
				value: current,
				options
			});
		}
	}
	if (state.permission?.choices.length) {
		const current = state.permission.current;
		const options = state.permission.choices.map((item) => ({
			value: item.id,
			label: item.name,
			short_label: item.name,
			...item.description ? { description: item.description } : {},
			...permissionToneForId(item.id) ? { tone: permissionToneForId(item.id) } : {}
		}));
		if (!options.some((option) => option.value === current)) {
			const fallback = localizePermissionPreset(current, void 0, void 0, locale);
			options.push({
				value: current,
				label: fallback.name,
				short_label: fallback.name,
				...fallback.description ? { description: fallback.description } : {},
				...permissionToneForId(current) ? { tone: permissionToneForId(current) } : {}
			});
		}
		const tone = permissionToneForId(current);
		selections.push({
			id: OPTION.permission,
			kind: "single",
			role: "permission",
			label: labels.permission,
			placement: "primary",
			...tone ? { tone } : {},
			value: current,
			options
		});
	}
	if (state.preset?.choices.length) {
		const current = state.preset.current;
		const locked = Boolean(state.preset.locked);
		const options = (locked ? state.preset.choices.filter((item) => item.id === current) : state.preset.choices).map((item) => ({
			value: item.id,
			label: item.name,
			short_label: item.name,
			...item.description ? { description: item.description } : {}
		}));
		if (!options.some((option) => option.value === current)) {
			const fallback = localizeAgentPreset({ id: current }, locale);
			options.push({
				value: current,
				label: fallback.name,
				short_label: fallback.name,
				...fallback.description ? { description: fallback.description } : {}
			});
		}
		selections.push({
			id: OPTION.preset,
			kind: "single",
			role: "mode",
			label: labels.preset,
			placement: "overflow",
			...locked ? {
				disabled: true,
				disabled_reason: labels.presetLockedReason
			} : {},
			value: current,
			options
		});
	}
	if (state.plan !== void 0) selections.push({
		id: OPTION.plan,
		kind: "toggle",
		role: "mode",
		label: labels.plan,
		placement: "primary",
		value: state.plan.active
	});
	if (state.team !== void 0) selections.push({
		id: OPTION.team,
		kind: "toggle",
		role: "toolset",
		label: labels.team,
		placement: "overflow",
		value: state.team.active
	});
	return selections;
}
/**
* Apply draft selection overrides (used by `agents.inspect_context` and `sessions.create`)
* and cascade-resolve model -> reasoning effort so the returned model & options stay consistent.
*/
function resolveDraftState(base, draft) {
	if (!draft) return base;
	let model = base.model ?? base.catalog?.default;
	const modelDraft = draft[OPTION.model];
	if (typeof modelDraft === "string") {
		const found = findModel(base.catalog, modelDraft);
		if (found) {
			const effort = carriedEffort(found.entry, model?.reasoningEffort, found.provider);
			model = {
				provider: found.provider,
				model: found.entry.id,
				...effort ? { reasoningEffort: effort } : {}
			};
		}
	}
	const effortDraft = draft[OPTION.effort];
	if (typeof effortDraft === "string" && model) {
		const entry = catalogEntry(base.catalog, model);
		if (effortDraft === "default") model = {
			provider: model.provider,
			model: model.model
		};
		else if (!entry?.reasoning?.efforts.length || entry.reasoning.efforts.some((e) => e.id === effortDraft)) model = {
			provider: model.provider,
			model: model.model,
			reasoningEffort: effortDraft
		};
	}
	let permission = base.permission;
	const permissionDraft = draft[OPTION.permission];
	if (typeof permissionDraft === "string" && permission?.choices.some((c) => c.id === permissionDraft)) permission = {
		...permission,
		current: permissionDraft
	};
	let preset = base.preset;
	const presetDraft = draft[OPTION.preset];
	if (typeof presetDraft === "string" && preset && !preset.locked && preset.choices.some((c) => c.id === presetDraft)) preset = {
		...preset,
		current: presetDraft
	};
	let plan = base.plan;
	const planDraft = switchValue(draft[OPTION.plan]);
	if (planDraft !== void 0 && plan !== void 0) plan = { active: planDraft };
	let team = base.team;
	const teamDraft = switchValue(draft[OPTION.team]);
	if (teamDraft !== void 0 && team !== void 0) team = { active: teamDraft };
	return {
		...base,
		model,
		permission,
		preset,
		plan,
		team
	};
}
/** Convert DSH commands and user-invocable skills into AAP Commands. */
function buildCommands(commands) {
	return commands.map((command) => ({
		id: command.name,
		name: command.name,
		title: command.name,
		...command.description ? { description: command.description } : {},
		source: command.source === "skill" ? "project" : "builtin",
		execution: command.source === "skill" ? "turn" : "action",
		args: command.inputHint ? {
			mode: "optional",
			placeholder: command.inputHint
		} : { mode: "optional" }
	}));
}
const TURN_SCOPED_EVENTS = /* @__PURE__ */ new Set([
	"turn/start",
	"user/message",
	"assistant/message",
	"tool/call",
	"tool/result",
	"turn/end"
]);
function oldestSeqOf(records) {
	let min;
	for (const entry of records) {
		if (entry.type !== "event") continue;
		const seq = Number(entry.event.seq);
		if (min === void 0 || seq < min) min = seq;
	}
	return min;
}
/**
* True if the page contains no turn-scoped events or its earliest turn-scoped event is `turn/start`.
* Non-turn events (e.g. `session/title`, `model/selection`) before `turn/start` are ignored here.
*/
function startsWithTurnBoundary(records) {
	for (const entry of records) {
		if (entry.type !== "event") continue;
		const type = entry.event.type;
		if (!TURN_SCOPED_EVENTS.has(type)) continue;
		return type === "turn/start";
	}
	return true;
}
/**
* Ensures the earliest turn inside `initialRecords` reaches its `turn/start` (within a bounded page cap)
* when `hasMore` is true. Fast path returns zero extra RPCs and zero copies when already aligned.
*/
async function completeLeadingTurnWindow(options) {
	const { initialRecords, fetchPage, signal } = options;
	let hasMore = options.hasMore;
	let oldestSeq = options.oldestSeq;
	if (!hasMore || oldestSeq === void 0 || oldestSeq <= 0 || startsWithTurnBoundary(initialRecords)) return {
		chunks: [initialRecords],
		hasMore,
		oldestSeq
	};
	const maxAlignPages = options.maxAlignPages ?? 16;
	const alignPageMaxMessages = options.alignPageMaxMessages ?? 256;
	const chunks = [initialRecords];
	for (let i = 0; i < maxAlignPages; i++) {
		if (!hasMore || oldestSeq === void 0 || oldestSeq <= 0 || signal.aborted) break;
		if (startsWithTurnBoundary(chunks[chunks.length - 1])) break;
		const page = await fetchPage(oldestSeq, alignPageMaxMessages);
		const nextOldest = oldestSeqOf(page.records);
		if (page.records.length === 0 || nextOldest === void 0 || nextOldest >= oldestSeq) {
			hasMore = false;
			break;
		}
		chunks.push(page.records);
		oldestSeq = nextOldest;
		hasMore = page.hasMore;
	}
	return {
		chunks,
		hasMore,
		oldestSeq
	};
}
/** Slowest flush interval (0.5 Hz floor) when streaming optimization is enabled. */
const OPTIMIZED_STREAM_MAX_FLUSH_MS = 2e3;
/** Character threshold at which optimized streaming reaches the 0.5 Hz floor. */
const OPTIMIZED_STREAM_MAX_CHARS = 3e3;
/**
* Computes the next cooldown interval (ms) for a whole-snapshot streaming update
* given the character length of the emitted payload.
*/
function adaptiveStreamFlushMs(payloadChars, options) {
	if (!(options?.optimized ?? true)) return Math.max(1, Math.round(options?.unoptimizedIntervalMs ?? 40));
	if (!Number.isFinite(payloadChars) || payloadChars <= 0) return 200;
	if (payloadChars >= 3e3) return OPTIMIZED_STREAM_MAX_FLUSH_MS;
	const scaled = Math.round(payloadChars * OPTIMIZED_STREAM_MAX_FLUSH_MS / OPTIMIZED_STREAM_MAX_CHARS);
	return Math.min(OPTIMIZED_STREAM_MAX_FLUSH_MS, Math.max(200, scaled));
}
/** Estimates character count of the primary streaming text fields in one AAP TimelineItem. */
function estimateTimelineItemChars(item) {
	switch (item.type) {
		case "thinking": return item.text.length;
		case "message":
		case "user": {
			let total = 0;
			for (const part of item.parts) if (part.type === "text" || part.type === "snippet") total += part.text.length;
			return total;
		}
		case "tool": {
			let total = item.title.length;
			if (typeof item.output === "string") total += item.output.length;
			else if (item.output !== void 0) try {
				total += JSON.stringify(item.output).length;
			} catch {}
			if (item.diffs) for (const diff of item.diffs) {
				if (diff.old_text) total += diff.old_text.length;
				total += diff.new_text.length;
			}
			return total;
		}
		case "notice": {
			let total = item.title.length;
			if (item.detail) total += item.detail.length;
			return total;
		}
		default: return 0;
	}
}
/** Sums character lengths across a batch of streaming TimelineItem updates. */
function estimateTimelineBatchChars(batch) {
	let total = 0;
	for (const entry of batch) total += estimateTimelineItemChars(entry.item);
	return total;
}
// src/aap/timeline.ts
const clip$1 = clipText$1;
function userItemIdOf(clientMsgId) {
	return `user:cmsg:${clientMsgId}`;
}
function isoInstant(ms, fallback = (/* @__PURE__ */ new Date()).toISOString()) {
	if (typeof ms === "number" && Number.isFinite(ms)) return new Date(ms).toISOString();
	if (typeof ms === "string" && ms && !Number.isNaN(Date.parse(ms))) return new Date(ms).toISOString();
	return fallback;
}
function turnIdOf(turnNumber) {
	return `turn:${turnNumber}`;
}
/** Parses DSH `contextPressure` projection `{ pressureTokens?, projectedTokens?, contextWindow? }`. */
function parseContextPressureProjection(raw) {
	const obj = record(raw);
	const rawUsed = typeof obj.projectedTokens === "number" && Number.isFinite(obj.projectedTokens) && obj.projectedTokens >= 0 ? obj.projectedTokens : typeof obj.pressureTokens === "number" && Number.isFinite(obj.pressureTokens) && obj.pressureTokens >= 0 ? obj.pressureTokens : void 0;
	const rawSize = typeof obj.contextWindow === "number" && Number.isFinite(obj.contextWindow) && obj.contextWindow > 0 ? obj.contextWindow : void 0;
	if (rawUsed === void 0 && rawSize === void 0) return void 0;
	return {
		...rawUsed !== void 0 ? { used: Math.round(rawUsed) } : {},
		...rawSize !== void 0 ? { size: Math.round(rawSize) } : {}
	};
}
/** Computes prompt-side token count from a provider step usage payload (`input + cacheRead + cacheWrite`). */
function promptTokensFromUsage(raw) {
	const value = record(raw);
	const input = typeof value.inputTokens === "number" && Number.isFinite(value.inputTokens) ? value.inputTokens : void 0;
	const cacheRead = typeof value.cacheReadTokens === "number" && Number.isFinite(value.cacheReadTokens) ? value.cacheReadTokens : 0;
	const cacheWrite = typeof value.cacheWriteTokens === "number" && Number.isFinite(value.cacheWriteTokens) ? value.cacheWriteTokens : 0;
	if (input === void 0 && cacheRead === 0 && cacheWrite === 0) return void 0;
	return Math.max(0, Math.round((input ?? 0) + cacheRead + cacheWrite));
}
/** Merges turn usage totals and context occupancy into an AAP `UsageSummary`. */
function mergeUsageSummary(current, patch) {
	const next = {
		...current ?? {},
		...patch.totals ?? {},
		...typeof patch.used === "number" && Number.isFinite(patch.used) && patch.used >= 0 ? { context_used_tokens: Math.round(patch.used) } : {},
		...typeof patch.size === "number" && Number.isFinite(patch.size) && patch.size > 0 ? { context_limit_tokens: Math.round(patch.size) } : {}
	};
	return Object.keys(next).length > 0 ? next : void 0;
}
function parseTurnId(turnId) {
	const match = /^turn:(\d+)$/u.exec(turnId);
	if (!match) return void 0;
	const num = Number(match[1]);
	return Number.isSafeInteger(num) && num >= 0 ? num : void 0;
}
function replaced$1(event) {
	return record(event.surfaceOp).op === "replace";
}
function mapToolKind(name, view) {
	return mapDshToolKindToAap(name, view);
}
const toolLocations = dshToolLocationsToAap;
const toolDiffs = dshToolDiffsToAap;
function formatToolResultView(view) {
	if (!view) return void 0;
	switch (view.card) {
		case "terminal": return typeof view.output === "string" && view.output ? view.output : void 0;
		case "search": return formatSearchResultView(view) || void 0;
		case "generic":
		case "read":
			if (Array.isArray(view.content)) {
				const text = blockText(view.content);
				if (text) return text;
			}
			return;
		default: return;
	}
}
function dshDomainError(reason) {
	const value = record(reason);
	const kind = typeof value.kind === "string" ? value.kind : void 0;
	if (!kind || kind === "completed" || kind === "max-tokens" || kind === "aborted") return void 0;
	const message = typeof value.message === "string" && value.message ? value.message : `Turn ended with ${kind}`;
	const lower = `${kind} ${message}`.toLowerCase();
	let code = "provider_error";
	let retryable = false;
	if (lower.includes("rate") || lower.includes("429")) {
		code = "rate_limited";
		retryable = true;
	} else if (lower.includes("quota") || lower.includes("insufficient")) {
		code = "quota_exceeded";
		retryable = false;
	} else if (lower.includes("context") || lower.includes("too long")) {
		code = "context_overflow";
		retryable = false;
	} else if (lower.includes("auth") || lower.includes("401") || lower.includes("credential")) {
		code = "auth_required";
		retryable = false;
	} else if (lower.includes("model")) {
		code = "model_unavailable";
		retryable = false;
	}
	return {
		code,
		message,
		retryable
	};
}
function dshBlocksToAapParts(sessionId, blocks, resolveAttachmentPath) {
	return dshBlocksToAapParts$1(blocks, {
		resolveAttachmentPath,
		coalesceText: true,
		fallbackAttachmentPath: (_kind, attachment) => {
			return `dsh://attachments/${sessionId}/${typeof attachment.attachmentId === "string" && attachment.attachmentId ? attachment.attachmentId : typeof attachment.id === "string" && attachment.id ? attachment.id : "unknown"}`;
		}
	});
}
function dshInboxToQueued(sessionId, inbox, resolveAttachmentPath) {
	const value = record(inbox);
	const list = Array.isArray(value["next-turn"]) ? value["next-turn"] : [];
	const queued = [];
	for (const raw of list) {
		const entry = record(raw);
		const id = typeof entry.id === "string" && entry.id ? entry.id : void 0;
		if (!id) continue;
		const source = record(entry.source);
		if (source.kind !== "user") continue;
		const clientMsgId = typeof source.rpcId === "string" && source.rpcId ? source.rpcId : void 0;
		const blocks = Array.isArray(entry.content) ? entry.content : [];
		queued.push({
			id,
			...clientMsgId ? { client_msg_id: clientMsgId } : {},
			parts: dshBlocksToAapParts(sessionId, blocks, resolveAttachmentPath),
			created_at: isoInstant(entry.time ?? entry.createdAt)
		});
	}
	return queued;
}
function dshTodosToChecklist(todos) {
	return planEntries(todos).map((entry, index) => ({
		id: `todo:${index + 1}`,
		text: entry.content,
		status: entry.status === "completed" ? "completed" : entry.status === "in_progress" ? "in_progress" : "pending"
	}));
}
function firstMarkdownHeading(markdown) {
	for (const line of markdown.split("\n")) {
		const match = /^#{1,6}\s+(.+?)\s*$/u.exec(line);
		if (match?.[1]) return match[1];
	}
}
function normalizeSubagentMode(raw) {
	if (raw === "one-shot" || raw === "continuable" || raw === "external" || raw === "unknown") return raw;
	return "unknown";
}
function parseSubagentCatalogProjection(raw) {
	if (!Array.isArray(raw)) return [];
	const items = [];
	for (const entry of raw) {
		const obj = record(entry);
		const id = typeof obj.id === "string" && obj.id ? obj.id : void 0;
		if (!id) continue;
		items.push({
			id,
			mode: normalizeSubagentMode(obj.mode),
			...typeof obj.label === "string" && obj.label ? { label: obj.label } : {},
			...typeof obj.name === "string" && obj.name ? { name: obj.name } : {},
			createdAt: isoInstant(obj.createdAt)
		});
	}
	return items;
}
const CONFIG_EVENT_RE = /^(?:model\/selection|permission\/preset|agent-preset\/selected|plan\/|team\/mode)/u;
/**
* Stateful incremental projector for one DSH session (or direct subagent) timeline.
* Accepts historical pages (for backwards pagination) and live follow frames while
* keeping `turn.id`, `turn.seq`, `item.id`, and `item.seq` stable within the epoch.
*/
var DshTimelineProjector = class {
	sessionId;
	hooks;
	turns = /* @__PURE__ */ new Map();
	turnSeqRange = /* @__PURE__ */ new Map();
	itemsByTurn = /* @__PURE__ */ new Map();
	nextItemSeq = /* @__PURE__ */ new Map();
	toolCalls = /* @__PURE__ */ new Map();
	subagentToolLinks = /* @__PURE__ */ new Map();
	jobRecords = /* @__PURE__ */ new Map();
	compactions = /* @__PURE__ */ new Map();
	userItemsByClientMsgId = /* @__PURE__ */ new Map();
	pendingCommands = /* @__PURE__ */ new Map();
	activeTurnNumber;
	activeAttempt;
	latestPlan;
	touchedTurns;
	lastEventSeq = 0;
	totalInputTokens = 0;
	totalOutputTokens = 0;
	lastContextWindow;
	lastPromptTokens;
	constructor(sessionId, hooks = {}) {
		this.sessionId = sessionId;
		this.hooks = hooks;
	}
	getTurnCount() {
		return this.turns.size;
	}
	getLatestPlan() {
		return this.latestPlan;
	}
	getLastTurnNumber() {
		let max = 0;
		for (const num of this.turns.keys()) if (num > max) max = num;
		return max;
	}
	getActiveTurnNumber() {
		return this.activeTurnNumber;
	}
	findUserItemByClientMsgId(clientMsgId) {
		const found = this.userItemsByClientMsgId.get(clientMsgId);
		if (!found) return void 0;
		return {
			turnId: turnIdOf(found.turnNum),
			itemId: found.item.id
		};
	}
	/** Match a subagent slot to the parent timeline tool call that spawned it. */
	resolveSubagentToolLink(target, claimedItemIds) {
		const links = [...this.subagentToolLinks.values()].sort((a, b) => a.seq - b.seq);
		const available = (link) => !claimedItemIds?.has(link.itemId);
		const byChild = links.find((link) => link.childId === target.id);
		if (byChild) return {
			turnId: byChild.turnId,
			itemId: byChild.itemId
		};
		if (target.name) {
			const byName = links.find((link) => link.name === target.name);
			if (byName) return {
				turnId: byName.turnId,
				itemId: byName.itemId
			};
			const byRequested = links.find((link) => available(link) && link.requestedName === target.name);
			if (byRequested) return {
				turnId: byRequested.turnId,
				itemId: byRequested.itemId
			};
		}
		if (target.label) {
			const byLabel = links.find((link) => available(link) && !link.name && !link.childId && link.label === target.label);
			if (byLabel) return {
				turnId: byLabel.turnId,
				itemId: byLabel.itemId
			};
		}
	}
	/** Resolve the spawning tool call for a DSH background job, when recorded in this timeline window. */
	findJobToolCall(jobId) {
		const rec = this.jobRecords.get(jobId);
		if (rec?.turnId && rec.itemId) return {
			turnId: rec.turnId,
			itemId: rec.itemId
		};
		if (rec?.toolCallId) {
			const itemId = `tool:${rec.toolCallId}`;
			for (const [turnNum, items] of this.itemsByTurn.entries()) if (items.has(itemId)) return {
				turnId: turnIdOf(turnNum),
				itemId
			};
		}
	}
	/** Historical background/promoted jobs discovered in durable session events. */
	getHistoricalBackgroundJobs() {
		const out = [];
		for (const rec of this.jobRecords.values()) {
			if (!rec.exposed) continue;
			const link = this.findJobToolCall(rec.jobId);
			out.push({
				jobId: rec.jobId,
				kind: rec.kind,
				label: rec.label,
				status: rec.status,
				startedAt: rec.startedAt,
				...rec.finishedAt !== void 0 ? { finishedAt: rec.finishedAt } : {},
				...rec.detail !== void 0 ? { detail: rec.detail } : {},
				...rec.exitCode !== void 0 ? { exitCode: rec.exitCode } : {},
				...link ? {
					turnId: link.turnId,
					itemId: link.itemId
				} : {}
			});
		}
		return out;
	}
	/** Remember a command invocation for a queued message so it survives until DSH dequeues it. */
	rememberPendingCommand(clientMsgId, command) {
		this.pendingCommands.set(clientMsgId, command);
	}
	seqForItem(turnNum, itemId) {
		const existing = this.itemsByTurn.get(turnNum)?.get(itemId);
		if (existing) return existing.seq;
		const seq = this.nextItemSeq.get(turnNum) ?? 0;
		this.nextItemSeq.set(turnNum, seq + 1);
		return seq;
	}
	/**
	* Optimistically project a user message entering execution (Invariant #5).
	* Preserves deterministic `user:cmsg:${clientMsgId}` id and stable per-turn `seq` so DSH's
	* subsequent `user/message` echo merges into the exact same item without duplicating
	* or violating monotonic `item.seq`.
	*/
	registerOptimisticUserItem(turnNum, clientMsgId, parts, command, time, _isSteer) {
		const existing = this.userItemsByClientMsgId.get(clientMsgId);
		if (existing) return {
			turnId: turnIdOf(existing.turnNum),
			itemId: existing.item.id,
			mutation: this.emptyMutation()
		};
		const mutation = this.emptyMutation();
		this.activeTurnNumber = turnNum;
		this.ensureTurn(turnNum, this.lastEventSeq + 1, time, mutation, true);
		const itemId = userItemIdOf(clientMsgId);
		const item = {
			id: itemId,
			seq: this.seqForItem(turnNum, itemId),
			type: "user",
			client_msg_id: clientMsgId,
			...command ? { command } : {},
			parts
		};
		this.userItemsByClientMsgId.set(clientMsgId, {
			turnNum,
			item
		});
		this.putItem(turnNum, item, mutation, true);
		return {
			turnId: turnIdOf(turnNum),
			itemId: item.id,
			mutation
		};
	}
	getTurnsSorted() {
		return [...this.turns.entries()].sort((a, b) => a[0] - b[0]).map(([turnNum, turn]) => this.materializeTurn(turnNum, turn));
	}
	/** Materialize only the turns matching `turnNums` in ascending turn order (for O(page) pagination upserts). */
	getTurnsByNumbers(turnNums) {
		return [...new Set(turnNums)].filter((num) => this.turns.has(num)).sort((a, b) => a - b).map((turnNum) => this.materializeTurn(turnNum, this.turns.get(turnNum)));
	}
	getTurnEndSeq(turnId) {
		const num = parseTurnId(turnId);
		if (num === void 0) return void 0;
		return this.turnSeqRange.get(num)?.endSeq;
	}
	hasTurn(turnId) {
		const num = parseTurnId(turnId);
		return num !== void 0 && this.turns.has(num);
	}
	getUsageTotals() {
		if (this.totalInputTokens === 0 && this.totalOutputTokens === 0) return void 0;
		return {
			input_tokens: this.totalInputTokens,
			output_tokens: this.totalOutputTokens
		};
	}
	getContextUsage() {
		return {
			...this.lastPromptTokens !== void 0 ? { used: this.lastPromptTokens } : {},
			...this.lastContextWindow !== void 0 ? { size: this.lastContextWindow } : {}
		};
	}
	/** Apply a historical page (either initial snapshot records or an older `controller.events` slice). */
	applyRecords(records) {
		const touched = /* @__PURE__ */ new Set();
		const prev = this.touchedTurns;
		this.touchedTurns = touched;
		try {
			for (const entry of records) if (entry.type === "event") this.applyEvent(entry.event, false);
		} finally {
			this.touchedTurns = prev;
		}
		return touched;
	}
	/** Apply compact detached stream from `snapshot.assistantStream.activeAttempt`. */
	applyActiveAttemptSnapshot(active) {
		const mutation = this.emptyMutation();
		const chunks = expandStreamRecords(active.stream);
		if (!chunks) return mutation;
		this.activeAttempt = {
			attemptId: active.attemptId,
			turnNumber: active.turn,
			step: active.step,
			blocks: /* @__PURE__ */ new Map(),
			dirtyThoughts: /* @__PURE__ */ new Set(),
			dirtyText: false
		};
		this.ensureTurn(active.turn, Number(active.startedAfterSeq), void 0, mutation);
		for (const chunk of chunks) this.applyStreamChunk(this.activeAttempt, chunk, mutation, true);
		this.materializeDirtyStreamItems(this.activeAttempt, mutation);
		return mutation;
	}
	/** Apply one live assistant stream frame. Pass `deferItems: true` to coalesce O(N) item materialization until flush. */
	applyAssistantStream(frame, options) {
		const mutation = this.emptyMutation();
		if (frame.type === "start") {
			this.activeAttempt = {
				attemptId: frame.attemptId,
				turnNumber: frame.turn,
				step: frame.step,
				blocks: /* @__PURE__ */ new Map(),
				dirtyThoughts: /* @__PURE__ */ new Set(),
				dirtyText: false
			};
			this.ensureTurn(frame.turn, Number(frame.startedAfterSeq), void 0, mutation);
			return mutation;
		}
		const attempt = this.activeAttempt;
		if (!attempt || attempt.attemptId !== frame.attemptId) return mutation;
		if (frame.type === "chunk") {
			this.applyStreamChunk(attempt, record(frame.chunk), mutation, options?.deferItems === true);
			return mutation;
		}
		this.materializeDirtyStreamItems(attempt, mutation);
		this.activeAttempt = void 0;
		return mutation;
	}
	/** Materializes any deferred streaming delta blocks accumulated since the previous flush. */
	flushPendingStreamItems() {
		const attempt = this.activeAttempt;
		if (!attempt || attempt.dirtyThoughts.size === 0 && !attempt.dirtyText) return [];
		const mutation = this.emptyMutation();
		this.materializeDirtyStreamItems(attempt, mutation);
		return mutation.itemsUpserted;
	}
	/** True when deferred streaming deltas are waiting to be materialized into TimelineItems. */
	hasPendingStreamItems() {
		const attempt = this.activeAttempt;
		return Boolean(attempt && (attempt.dirtyThoughts.size > 0 || attempt.dirtyText));
	}
	/** Apply one committed DSH wire event. */
	applyEvent(event, trackMutations = true) {
		const mutation = this.emptyMutation();
		const data = record(event.data);
		const seq = Number(event.seq);
		if (Number.isFinite(seq) && seq > this.lastEventSeq) this.lastEventSeq = seq;
		const time = isoInstant(event.time);
		switch (event.type) {
			case "turn/start": {
				const turnNum = typeof data.turn === "number" && Number.isInteger(data.turn) ? data.turn : (this.activeTurnNumber ?? 0) + 1;
				this.activeTurnNumber = turnNum;
				const turn = this.ensureTurn(turnNum, seq, time, mutation, trackMutations);
				if (turn.status !== "running" && !turn.ended_at) {
					turn.status = "running";
					if (trackMutations) mutation.turnsUpserted.push(this.materializeTurn(turnNum, turn));
				}
				mutation.todosChanged = [];
				break;
			}
			case "turn/end": {
				const turnNum = typeof data.turn === "number" && Number.isInteger(data.turn) ? data.turn : this.activeTurnNumber;
				if (turnNum !== void 0) {
					const turn = this.ensureTurn(turnNum, seq, time, mutation, trackMutations);
					const range = this.turnSeqRange.get(turnNum);
					if (range) range.endSeq = seq;
					const reason = record(data.reason);
					const kind = typeof reason.kind === "string" ? reason.kind : "completed";
					turn.status = kind === "completed" || kind === "max-tokens" ? "completed" : kind === "aborted" ? "interrupted" : "error";
					turn.ended_at = time;
					const err = dshDomainError(reason);
					if (err) turn.error = err;
					else delete turn.error;
					if (trackMutations) mutation.turnsUpserted.push(this.materializeTurn(turnNum, turn));
				}
				break;
			}
			case "user/message": {
				const source = record(data.source);
				if (!(source.kind === "user" || this.hooks.includeAgentMessages === true && source.kind === "agent-message") || replaced$1(event)) break;
				const turnNum = this.resolveTurnNumber(data.turn, seq, time, mutation, trackMutations);
				const blocks = Array.isArray(data.content) ? data.content : [];
				const clientMsgId = typeof source.rpcId === "string" && source.rpcId ? source.rpcId : void 0;
				const stableId = typeof data.id === "string" && data.id ? data.id : void 0;
				const projectedParts = dshBlocksToAapParts(this.sessionId, blocks, this.hooks.resolveAttachmentPath);
				const prior = clientMsgId ? this.userItemsByClientMsgId.get(clientMsgId) : void 0;
				const rememberedCommand = clientMsgId ? this.pendingCommands.get(clientMsgId) : void 0;
				if (clientMsgId) this.pendingCommands.delete(clientMsgId);
				if (prior && prior.turnNum === turnNum) {
					const merged = {
						...prior.item,
						...stableId ? { stable_id: stableId } : {},
						...rememberedCommand && !prior.item.command ? { command: rememberedCommand } : {},
						parts: projectedParts.length > 0 ? projectedParts : prior.item.parts
					};
					this.userItemsByClientMsgId.set(clientMsgId, {
						turnNum,
						item: merged
					});
					this.putItem(turnNum, merged, mutation, trackMutations);
					break;
				}
				const itemId = clientMsgId && !prior ? userItemIdOf(clientMsgId) : `user:${seq}`;
				const item = {
					id: itemId,
					...stableId ? { stable_id: stableId } : {},
					seq: this.seqForItem(turnNum, itemId),
					type: "user",
					...clientMsgId ? { client_msg_id: clientMsgId } : {},
					...rememberedCommand ? { command: rememberedCommand } : {},
					parts: projectedParts
				};
				if (clientMsgId && !prior) this.userItemsByClientMsgId.set(clientMsgId, {
					turnNum,
					item
				});
				this.putItem(turnNum, item, mutation, trackMutations);
				break;
			}
			case "assistant/message": {
				if (replaced$1(event)) break;
				const turnNum = this.resolveTurnNumber(data.turn, seq, time, mutation, trackMutations);
				const step = typeof data.step === "number" && Number.isInteger(data.step) ? data.step : seq;
				const message = record(data.message);
				const stableId = typeof message.id === "string" && message.id ? message.id : `dsh-msg:${seq}`;
				const blocks = Array.isArray(message.content) ? message.content : [];
				const usage = record(data.usage);
				if (typeof usage.inputTokens === "number") this.totalInputTokens += usage.inputTokens;
				if (typeof usage.outputTokens === "number") this.totalOutputTokens += usage.outputTokens;
				if (typeof usage.inputTokens === "number" || typeof usage.outputTokens === "number") mutation.usageDelta = {
					input_tokens: this.totalInputTokens,
					output_tokens: this.totalOutputTokens
				};
				const promptTokens = promptTokensFromUsage(data.usage);
				if (promptTokens !== void 0) this.lastPromptTokens = promptTokens;
				const messageBlocks = [];
				let thoughtIndex = 0;
				for (let i = 0; i < blocks.length; i++) {
					const block = record(blocks[i]);
					if (block.type === "reasoning" && typeof block.text === "string" && block.text) {
						const thoughtId = `asst:${turnNum}:${step}:thought:${thoughtIndex}`;
						const item = {
							id: thoughtId,
							stable_id: `${stableId}:thought:${thoughtIndex}`,
							seq: this.seqForItem(turnNum, thoughtId),
							type: "thinking",
							text: clip$1(block.text)
						};
						thoughtIndex++;
						this.putItem(turnNum, item, mutation, trackMutations);
					} else if (block.type === "text" || block.type === "image" || block.type === "file") messageBlocks.push(block);
				}
				const parts = dshBlocksToAapParts(this.sessionId, messageBlocks, this.hooks.resolveAttachmentPath);
				if (parts.length > 0) {
					const messageId = `asst:${turnNum}:${step}:message`;
					const item = {
						id: messageId,
						stable_id: stableId,
						seq: this.seqForItem(turnNum, messageId),
						type: "message",
						parts
					};
					this.putItem(turnNum, item, mutation, trackMutations);
				}
				break;
			}
			case "tool/call": {
				if (typeof data.callId !== "string" || !data.callId) break;
				const turnNum = this.resolveTurnNumber(data.turn, seq, time, mutation, trackMutations);
				const name = typeof data.name === "string" && data.name ? data.name : "tool";
				const args = parseArguments(data.arguments);
				const view = this.hooks.presentCall?.(name, args);
				const locations = toolLocations(view);
				const diffs = toolDiffs(view);
				const toolId = `tool:${data.callId}`;
				const item = {
					id: toolId,
					stable_id: data.callId,
					seq: this.seqForItem(turnNum, toolId),
					type: "tool",
					title: view?.title || name,
					kind: mapToolKind(name, view),
					status: "in_progress",
					input: args,
					...locations ? { locations } : {},
					...diffs ? { diffs } : {}
				};
				this.toolCalls.set(data.callId, {
					turnNumber: turnNum,
					name,
					args,
					item
				});
				this.putItem(turnNum, item, mutation, trackMutations);
				const argsObj = record(args);
				if (name.toLowerCase().includes("subagent") || typeof argsObj.prompt === "string" && typeof argsObj.description === "string") this.subagentToolLinks.set(data.callId, {
					callId: data.callId,
					turnId: turnIdOf(turnNum),
					itemId: toolId,
					seq,
					...typeof argsObj.description === "string" && argsObj.description ? { label: argsObj.description } : {},
					...typeof argsObj.name === "string" && argsObj.name ? { requestedName: argsObj.name } : {}
				});
				if (name === "exit_plan_mode") {
					const planText = record(args).plan;
					if (typeof planText === "string" && planText.trim()) {
						const planUpdate = {
							title: firstMarkdownHeading(planText) ?? "执行计划",
							content: planText,
							status: "ready",
							turnId: turnIdOf(turnNum),
							itemId: item.id
						};
						this.latestPlan = planUpdate;
						if (trackMutations) mutation.planChanged = planUpdate;
					}
				}
				break;
			}
			case "tool/result": {
				const message = record(data.message);
				const callId = typeof message.toolCallId === "string" && message.toolCallId ? message.toolCallId : void 0;
				if (!callId) break;
				const memo = this.toolCalls.get(callId);
				const turnNum = memo?.turnNumber ?? this.resolveTurnNumber(data.turn, seq, time, mutation, trackMutations);
				const failed = message.isError === true || data.error !== void 0;
				const content = Array.isArray(message.content) ? message.content : [];
				const view = memo && !failed ? this.hooks.presentResult?.(memo.name, memo.args, {
					content,
					isError: false,
					...data.meta !== void 0 ? { meta: data.meta } : {}
				}) : void 0;
				const rawText = blockText(content);
				const viewOutput = formatToolResultView(view);
				const output = viewOutput ? clip$1(viewOutput) : rawText ? clip$1(rawText) : void 0;
				const diffs = toolDiffs(view);
				const prev = memo?.item;
				const nextDiffs = diffs ?? prev?.diffs;
				const nextTitle = view && typeof view.title === "string" && view.title ? view.title : prev?.title ?? "工具调用";
				const toolId = prev?.id ?? `tool:${callId}`;
				const item = {
					id: toolId,
					stable_id: callId,
					seq: prev?.seq ?? this.seqForItem(turnNum, toolId),
					type: "tool",
					title: nextTitle,
					kind: prev?.kind ?? "other",
					status: failed ? "failed" : "completed",
					...prev?.input !== void 0 ? { input: prev.input } : {},
					...output !== void 0 ? { output } : {},
					...prev?.locations ? { locations: prev.locations } : {},
					...nextDiffs ? { diffs: nextDiffs } : {}
				};
				this.toolCalls.delete(callId);
				this.putItem(turnNum, item, mutation, trackMutations);
				const resultMeta = record(data.meta);
				if (!failed) {
					const existingLink = this.subagentToolLinks.get(callId);
					const metaChildId = typeof resultMeta.childId === "string" && resultMeta.childId ? resultMeta.childId : resultMeta.kind === "activation" && typeof resultMeta.sessionId === "string" && resultMeta.sessionId ? resultMeta.sessionId : void 0;
					const metaName = resultMeta.kind === "activation" && typeof resultMeta.name === "string" && resultMeta.name ? resultMeta.name : void 0;
					const textName = !metaName && (existingLink || memo?.name.toLowerCase().includes("subagent")) ? /^started (?:connector )?subagent ([a-z][a-z0-9-]*)/iu.exec(rawText.trim())?.[1] : void 0;
					const resolvedName = metaName ?? textName;
					if (resolvedName || metaChildId) {
						const memoArgs = record(memo?.args);
						const link = existingLink ?? {
							callId,
							turnId: turnIdOf(turnNum),
							itemId: toolId,
							seq,
							...typeof memoArgs.description === "string" && memoArgs.description ? { label: memoArgs.description } : {},
							...typeof memoArgs.name === "string" && memoArgs.name ? { requestedName: memoArgs.name } : {}
						};
						if (resolvedName) link.name = resolvedName;
						if (metaChildId) link.childId = metaChildId;
						this.subagentToolLinks.set(callId, link);
						if (trackMutations) mutation.subagentToolLinked = link;
					}
					const resultJobId = typeof resultMeta.jobId === "string" && resultMeta.jobId ? resultMeta.jobId : void 0;
					if (resultJobId) {
						const jobRec = this.jobRecords.get(resultJobId) ?? {
							jobId: resultJobId,
							kind: typeof resultMeta.jobKind === "string" && resultMeta.jobKind ? resultMeta.jobKind : memo?.name ?? "job",
							label: typeof record(memo?.args).description === "string" && record(memo?.args).description ? String(record(memo?.args).description) : typeof record(memo?.args).command === "string" && record(memo?.args).command ? String(record(memo?.args).command) : resultJobId,
							status: "completed",
							startedAt: typeof time === "number" && Number.isFinite(time) ? time : Date.now(),
							exposed: true
						};
						jobRec.exposed = true;
						jobRec.toolCallId = callId;
						jobRec.turnId = turnIdOf(turnNum);
						jobRec.itemId = toolId;
						this.jobRecords.set(resultJobId, jobRec);
						if (trackMutations) mutation.historicalJobExposed = {
							jobId: jobRec.jobId,
							kind: jobRec.kind,
							label: jobRec.label,
							status: jobRec.status,
							startedAt: jobRec.startedAt,
							...jobRec.finishedAt !== void 0 ? { finishedAt: jobRec.finishedAt } : {},
							...jobRec.detail !== void 0 ? { detail: jobRec.detail } : {},
							...jobRec.exitCode !== void 0 ? { exitCode: jobRec.exitCode } : {},
							turnId: jobRec.turnId,
							itemId: jobRec.itemId
						};
					}
				}
				if (memo?.name === "exit_plan_mode" && this.latestPlan) {
					const approved = !failed && (record(data.meta).approved === true || rawText.includes("Plan approved"));
					const planUpdate = {
						...this.latestPlan,
						status: approved ? "completed" : "ready"
					};
					this.latestPlan = planUpdate;
					if (trackMutations) mutation.planChanged = planUpdate;
				}
				break;
			}
			case "subagent/catalog": {
				const childId = typeof data.childId === "string" && data.childId ? data.childId : void 0;
				if (childId && trackMutations) mutation.subagentCatalogAdded = {
					id: childId,
					mode: normalizeSubagentMode(data.mode),
					...typeof data.label === "string" && data.label ? { label: data.label } : {},
					...typeof data.name === "string" && data.name ? { name: data.name } : {},
					createdAt: isoInstant(data.childCreatedAt, time)
				};
				break;
			}
			case "job/registered": {
				const jobId = typeof data.jobId === "string" && data.jobId ? data.jobId : void 0;
				if (!jobId) break;
				const toolCall = record(data.toolCall);
				const toolCallId = typeof toolCall.rootCallId === "string" && toolCall.rootCallId ? toolCall.rootCallId : typeof toolCall.callId === "string" && toolCall.callId ? toolCall.callId : void 0;
				const nextRec = this.jobRecords.get(jobId) ?? {
					jobId,
					kind: typeof data.kind === "string" && data.kind ? data.kind : "job",
					label: typeof data.label === "string" && data.label ? data.label : jobId,
					status: "running",
					startedAt: typeof data.startedAt === "number" && Number.isFinite(data.startedAt) ? data.startedAt : typeof time === "number" && Number.isFinite(time) ? time : Date.now(),
					exposed: false
				};
				if (typeof data.kind === "string" && data.kind) nextRec.kind = data.kind;
				if (typeof data.label === "string" && data.label) nextRec.label = data.label;
				if (toolCallId) nextRec.toolCallId = toolCallId;
				this.jobRecords.set(jobId, nextRec);
				break;
			}
			case "job/settled": {
				const jobId = typeof data.jobId === "string" && data.jobId ? data.jobId : void 0;
				if (!jobId) break;
				const toolCall = record(data.toolCall);
				const toolCallId = typeof toolCall.rootCallId === "string" && toolCall.rootCallId ? toolCall.rootCallId : typeof toolCall.callId === "string" && toolCall.callId ? toolCall.callId : void 0;
				const rawStatus = data.status;
				const status = rawStatus === "completed" || rawStatus === "killed" || rawStatus === "failed" ? rawStatus : "completed";
				const detail = typeof data.detail === "string" && data.detail ? data.detail : void 0;
				const exitMatch = detail ? /\bexit code:\s*(-?\d+)/iu.exec(detail) : void 0;
				const exitCode = typeof data.exitCode === "number" && Number.isInteger(data.exitCode) ? data.exitCode : exitMatch ? Number.parseInt(exitMatch[1], 10) : void 0;
				const nextRec = this.jobRecords.get(jobId) ?? {
					jobId,
					kind: typeof data.kind === "string" && data.kind ? data.kind : "job",
					label: typeof data.label === "string" && data.label ? data.label : jobId,
					status,
					startedAt: typeof data.startedAt === "number" && Number.isFinite(data.startedAt) ? data.startedAt : typeof time === "number" && Number.isFinite(time) ? time : Date.now(),
					exposed: false
				};
				nextRec.status = status;
				if (typeof data.kind === "string" && data.kind) nextRec.kind = data.kind;
				if (typeof data.label === "string" && data.label) nextRec.label = data.label;
				if (typeof data.finishedAt === "number" && Number.isFinite(data.finishedAt)) nextRec.finishedAt = data.finishedAt;
				if (detail !== void 0) nextRec.detail = detail;
				if (exitCode !== void 0 && Number.isFinite(exitCode)) nextRec.exitCode = exitCode;
				if (toolCallId) nextRec.toolCallId = toolCallId;
				this.jobRecords.set(jobId, nextRec);
				break;
			}
			case "todo/write":
				mutation.todosChanged = dshTodosToChecklist(data.todos);
				break;
			case "session/title":
				if (typeof data.title === "string" && data.title) mutation.titleChanged = data.title;
				break;
			case "agent/inbox/spliced":
				mutation.inboxChanged = true;
				break;
			case "compaction/start": {
				const compactionId = typeof data.compactionId === "string" && data.compactionId ? data.compactionId : `seq-${seq}`;
				const trigger = typeof data.turn === "number" && Number.isInteger(data.turn) ? "auto" : "manual";
				let turnNum;
				if (typeof data.turn === "number" && Number.isInteger(data.turn)) {
					turnNum = data.turn;
					this.ensureTurn(turnNum, seq, time, mutation, trackMutations);
				} else {
					const lastNum = this.getLastTurnNumber();
					if (lastNum > 0 && this.turns.has(lastNum)) turnNum = lastNum;
					else {
						turnNum = 0;
						this.ensureTurn(0, seq, time, mutation, trackMutations);
					}
				}
				const itemId = `compaction:${compactionId}`;
				const memo = {
					turnNum,
					itemId,
					trigger,
					status: "running",
					title: "正在压缩上下文"
				};
				this.compactions.set(compactionId, memo);
				this.putCompactionItem(compactionId, memo, mutation, trackMutations);
				break;
			}
			case "compaction/summary": {
				const compactionId = typeof data.compactionId === "string" && data.compactionId ? data.compactionId : `seq-${seq}`;
				let memo = this.compactions.get(compactionId);
				if (!memo) {
					const trigger = typeof data.turn === "number" && Number.isInteger(data.turn) ? "auto" : "manual";
					const turnNum = typeof data.turn === "number" && Number.isInteger(data.turn) ? data.turn : this.getLastTurnNumber();
					if (!this.turns.has(turnNum)) this.ensureTurn(turnNum, seq, time, mutation, trackMutations);
					memo = {
						turnNum,
						itemId: `compaction:${compactionId}`,
						trigger,
						status: "completed",
						title: "已压缩上下文"
					};
					this.compactions.set(compactionId, memo);
				}
				const summaryText = blockText(Array.isArray(data.summary) ? data.summary : []);
				const shadowedCount = Array.isArray(data.shadowedSeqs) ? data.shadowedSeqs.length : void 0;
				const shadowedTokens = typeof data.shadowedTokenCount === "number" && Number.isFinite(data.shadowedTokenCount) ? data.shadowedTokenCount : void 0;
				memo.status = "completed";
				memo.title = shadowedCount !== void 0 && shadowedTokens !== void 0 ? `已压缩 ${shadowedCount} 条历史记录（约 ${shadowedTokens} tokens）` : shadowedCount !== void 0 ? `已压缩 ${shadowedCount} 条历史记录` : "已压缩上下文";
				if (summaryText) memo.detail = clip$1(summaryText);
				else delete memo.detail;
				if (shadowedCount !== void 0) memo.shadowedCount = shadowedCount;
				else delete memo.shadowedCount;
				if (shadowedTokens !== void 0) memo.shadowedTokens = shadowedTokens;
				else delete memo.shadowedTokens;
				this.putCompactionItem(compactionId, memo, mutation, trackMutations);
				break;
			}
			case "compaction/end": {
				const compactionId = typeof data.compactionId === "string" && data.compactionId ? data.compactionId : `seq-${seq}`;
				const memo = this.compactions.get(compactionId);
				const errorText = typeof data.error === "string" && data.error.trim() ? data.error.trim() : void 0;
				if (memo) {
					if (errorText) {
						memo.status = "failed";
						memo.title = "压缩上下文失败";
						memo.detail = clip$1(errorText);
						this.putCompactionItem(compactionId, memo, mutation, trackMutations);
					} else if (memo.status === "running") {
						memo.status = "completed";
						memo.title = "已压缩上下文";
						this.putCompactionItem(compactionId, memo, mutation, trackMutations);
					}
					if (memo.turnNum === 0) {
						const turn0 = this.turns.get(0);
						if (turn0) {
							turn0.status = errorText ? "error" : "completed";
							turn0.ended_at = time;
							if (trackMutations) mutation.turnsUpserted.push(this.materializeTurn(0, turn0));
						}
					}
				}
				mutation.compactionEnded = true;
				break;
			}
			case "session/end-seed":
				for (const [compactionId, memo] of this.compactions.entries()) {
					if (memo.status !== "running") continue;
					memo.status = "failed";
					memo.title = "压缩上下文已中断";
					this.putCompactionItem(compactionId, memo, mutation, trackMutations);
				}
				break;
			case "request/context": if (typeof data.contextWindow === "number" && Number.isFinite(data.contextWindow) && data.contextWindow > 0) {
				this.lastContextWindow = Math.round(data.contextWindow);
				mutation.contextChanged = true;
			}
		}
		if (CONFIG_EVENT_RE.test(event.type)) mutation.configChanged = true;
		return mutation;
	}
	applyStreamChunk(attempt, chunk, mutation, deferItems = false) {
		const index = typeof chunk.index === "number" ? chunk.index : 0;
		if (chunk.type === "block-start") {
			const kind = chunk.blockType === "reasoning" ? "thought" : chunk.blockType === "text" ? "text" : "other";
			attempt.blocks.set(index, {
				kind,
				text: ""
			});
			return;
		}
		if (chunk.type !== "text-delta" && chunk.type !== "reasoning-delta" || typeof chunk.text !== "string" || !chunk.text) return;
		const existing = attempt.blocks.get(index);
		const kind = existing?.kind ?? (chunk.type === "reasoning-delta" ? "thought" : "text");
		if (kind === "other") return;
		const entry = existing ?? {
			kind,
			text: ""
		};
		entry.text += chunk.text;
		attempt.blocks.set(index, entry);
		if (kind === "thought") attempt.dirtyThoughts.add(index);
		else attempt.dirtyText = true;
		if (!deferItems) this.materializeDirtyStreamItems(attempt, mutation);
	}
	materializeDirtyStreamItems(attempt, mutation) {
		if (attempt.dirtyThoughts.size > 0) {
			const sortedDirty = [...attempt.dirtyThoughts].sort((a, b) => a - b);
			attempt.dirtyThoughts.clear();
			for (const index of sortedDirty) {
				const entry = attempt.blocks.get(index);
				if (!entry || entry.kind !== "thought" || !entry.text) continue;
				let thoughtIndex = 0;
				for (const [k, v] of attempt.blocks.entries()) if (k < index && v.kind === "thought") thoughtIndex++;
				const thoughtId = `asst:${attempt.turnNumber}:${attempt.step}:thought:${thoughtIndex}`;
				const item = {
					id: thoughtId,
					seq: this.seqForItem(attempt.turnNumber, thoughtId),
					type: "thinking",
					text: clip$1(entry.text)
				};
				this.putItem(attempt.turnNumber, item, mutation, true);
			}
		}
		if (attempt.dirtyText) {
			attempt.dirtyText = false;
			const combined = [...attempt.blocks.entries()].filter(([, v]) => v.kind === "text" && v.text.length > 0).sort((a, b) => a[0] - b[0]).map(([, v]) => v.text).join("");
			if (combined) {
				const messageId = `asst:${attempt.turnNumber}:${attempt.step}:message`;
				const item = {
					id: messageId,
					seq: this.seqForItem(attempt.turnNumber, messageId),
					type: "message",
					parts: [{
						type: "text",
						text: clip$1(combined)
					}]
				};
				this.putItem(attempt.turnNumber, item, mutation, true);
			}
		}
	}
	resolveTurnNumber(rawTurn, eventSeq, time, mutation, trackMutations) {
		const turnNum = typeof rawTurn === "number" && Number.isInteger(rawTurn) ? rawTurn : this.activeTurnNumber ?? 0;
		this.activeTurnNumber = turnNum;
		this.ensureTurn(turnNum, eventSeq, time, mutation, trackMutations);
		return turnNum;
	}
	ensureTurn(turnNum, eventSeq, time, mutation, trackMutations = true) {
		this.touchedTurns?.add(turnNum);
		const existing = this.turns.get(turnNum);
		if (existing) {
			const range = this.turnSeqRange.get(turnNum);
			if (range && eventSeq < range.startSeq) range.startSeq = eventSeq;
			return existing;
		}
		const turn = {
			id: turnIdOf(turnNum),
			stable_id: `dsh-turn:${turnNum}`,
			seq: turnNum,
			status: "running",
			started_at: time ?? (/* @__PURE__ */ new Date()).toISOString(),
			items: []
		};
		this.turns.set(turnNum, turn);
		this.turnSeqRange.set(turnNum, { startSeq: eventSeq });
		if (!this.itemsByTurn.has(turnNum)) this.itemsByTurn.set(turnNum, /* @__PURE__ */ new Map());
		if (trackMutations) mutation.turnsUpserted.push(this.materializeTurn(turnNum, turn));
		return turn;
	}
	putCompactionItem(compactionId, memo, mutation, trackMutations) {
		const item = {
			id: memo.itemId,
			stable_id: compactionId,
			seq: this.seqForItem(memo.turnNum, memo.itemId),
			type: "notice",
			kind: "compaction",
			title: memo.title,
			...memo.detail !== void 0 ? { detail: memo.detail } : {},
			ext: {
				"aap/status": memo.status,
				"dsh/compaction_trigger": memo.trigger,
				...memo.shadowedCount !== void 0 ? { "dsh/shadowed_count": memo.shadowedCount } : {},
				...memo.shadowedTokens !== void 0 ? { "dsh/shadowed_tokens": memo.shadowedTokens } : {}
			}
		};
		this.putItem(memo.turnNum, item, mutation, trackMutations);
	}
	putItem(turnNum, item, mutation, trackMutations) {
		this.touchedTurns?.add(turnNum);
		let map = this.itemsByTurn.get(turnNum);
		if (!map) {
			map = /* @__PURE__ */ new Map();
			this.itemsByTurn.set(turnNum, map);
		}
		map.set(item.id, item);
		if (trackMutations) mutation.itemsUpserted.push({
			turnId: turnIdOf(turnNum),
			item
		});
	}
	materializeTurn(turnNum, turn) {
		const items = [...this.itemsByTurn.get(turnNum)?.values() ?? []].sort((a, b) => a.seq - b.seq);
		return {
			...turn,
			items
		};
	}
	emptyMutation() {
		return {
			turnsUpserted: [],
			itemsUpserted: []
		};
	}
};
// src/aap/session-track.ts
/**
* Manages one attached DSH session's live follow stream, lazy backwards pagination,
* stream throttling, queue mirror and synchronization into AapSessionEngine.
*/
const INITIAL_TURNS_MIN$1 = 50;
function parseInbox(value) {
	const obj = record(value);
	return {
		"next-turn": Array.isArray(obj["next-turn"]) ? obj["next-turn"].map(record) : [],
		"next-step": Array.isArray(obj["next-step"]) ? obj["next-step"].map(record) : []
	};
}
var DshSessionTrack = class {
	sessionId;
	host;
	engine;
	log;
	callbacks;
	projector;
	epoch;
	hasMoreHistory = false;
	oldestEventSeq;
	followAbort;
	readyPromise;
	inbox = {
		"next-turn": [],
		"next-step": []
	};
	pendingStreamItems = /* @__PURE__ */ new Map();
	streamFlushTimer;
	streamCooldownUntil = 0;
	closed = false;
	paging = Promise.resolve();
	constructor(sessionId, host, engine, log, callbacks, initialEpoch = "epoch_1") {
		this.sessionId = sessionId;
		this.host = host;
		this.engine = engine;
		this.log = log;
		this.callbacks = callbacks;
		this.epoch = initialEpoch;
		this.projector = new DshTimelineProjector(sessionId, {
			presentCall: (name, args) => this.host.presentCall(this.host.live(this.sessionId), name, args),
			presentResult: (name, args, result) => this.host.presentResult(this.host.live(this.sessionId), name, args, result),
			resolveAttachmentPath: (kind, att) => this.host.resolveAttachmentPath(kind, att)
		});
	}
	/** Ensure the follow stream is open and the initial tail snapshot is hydrated in the engine. */
	ensureReady(minTurns = INITIAL_TURNS_MIN$1) {
		if (this.readyPromise) return this.readyPromise;
		const task = this.attach(Math.max(minTurns, INITIAL_TURNS_MIN$1));
		this.readyPromise = task;
		task.catch(() => {
			if (this.readyPromise === task) this.readyPromise = void 0;
		});
		return task;
	}
	getTurnEndSeq(turnId) {
		return this.projector.getTurnEndSeq(turnId);
	}
	hasTurn(turnId) {
		return this.projector.hasTurn(turnId);
	}
	activeTurnId() {
		const active = this.projector.getActiveTurnNumber();
		if (active !== void 0) return turnIdOf(active);
		const last = this.projector.getLastTurnNumber();
		return last > 0 ? turnIdOf(last) : void 0;
	}
	/** Project a user message entering execution immediately so SendResult and UserItem share one identity. */
	recordOptimisticUserMessage(clientMsgId, parts, command, isSteer) {
		const found = this.projector.findUserItemByClientMsgId(clientMsgId);
		if (found) return found;
		const turnNum = isSteer ? this.projector.getActiveTurnNumber() ?? Math.max(this.projector.getLastTurnNumber(), 1) : this.projector.getLastTurnNumber() + 1;
		const res = this.projector.registerOptimisticUserItem(turnNum, clientMsgId, parts, command, (/* @__PURE__ */ new Date()).toISOString(), isSteer);
		for (const turn of res.mutation.turnsUpserted) this.engine.upsertTurn(this.sessionId, turn);
		for (const entry of res.mutation.itemsUpserted) this.engine.upsertItem(this.sessionId, entry.turnId, entry.item);
		return {
			turnId: res.turnId,
			itemId: res.itemId
		};
	}
	/** Lazily paginate backwards through DSH's durable log until we have enough older turns or history ends. */
	async ensureHistoryBefore(beforeTurnSeq, maxTurns) {
		await this.ensureReady();
		const task = this.paging.then(async () => {
			while (this.hasMoreHistory && this.oldestEventSeq !== void 0 && this.oldestEventSeq > 0) {
				const turns = this.engine.getTurns(this.sessionId);
				const matching = beforeTurnSeq === void 0 ? turns.length : turns.filter((t) => t.seq < beforeTurnSeq).length;
				if (matching >= maxTurns) break;
				const need = Math.max(maxTurns - matching, 1);
				const signal = this.followAbort?.signal ?? new AbortController().signal;
				const page = await this.host.controller.events({
					address: {
						kind: "session",
						sessionId: this.sessionId
					},
					beforeSeq: this.oldestEventSeq,
					maxMessages: Math.max(need * 16, 64),
					turnWindow: {
						minMessages: Math.max(need * 2, 8),
						minTurns: need + 1
					}
				}, signal);
				const prevOldest = this.oldestEventSeq;
				const nextOldest = oldestSeqOf(page.records);
				if (page.records.length === 0 || nextOldest === void 0 || nextOldest >= prevOldest) {
					this.hasMoreHistory = false;
					break;
				}
				const aligned = await completeLeadingTurnWindow({
					initialRecords: page.records,
					hasMore: page.hasMore,
					oldestSeq: nextOldest,
					signal,
					fetchPage: (beforeSeq, maxMessages) => this.host.controller.events({
						address: {
							kind: "session",
							sessionId: this.sessionId
						},
						beforeSeq,
						maxMessages,
						turnWindow: {
							minMessages: 1,
							minTurns: 1
						}
					}, signal)
				});
				this.hasMoreHistory = aligned.hasMore;
				this.oldestEventSeq = aligned.oldestSeq;
				const touched = /* @__PURE__ */ new Set();
				for (let i = aligned.chunks.length - 1; i >= 0; i--) for (const turnNum of this.projector.applyRecords(aligned.chunks[i])) touched.add(turnNum);
				for (const turn of this.projector.getTurnsByNumbers(touched)) this.engine.upsertTurn(this.sessionId, turn, {
					silent: true,
					preserveUpdatedAt: true
				});
				if (!this.hasMoreHistory) break;
			}
		});
		this.paging = task.catch(() => void 0);
		await task;
	}
	/** Apply an optimistic/immediate session status transition when local state changes. */
	syncTurnCount() {
		if (!this.engine.hasSession(this.sessionId)) return;
		const count = this.projector.getTurnCount();
		const usageTotals = this.projector.getUsageTotals();
		this.engine.updateSession(this.sessionId, (current) => ({
			...current,
			turn_count: count,
			...usageTotals ? { usage: {
				...current.usage,
				...usageTotals
			} } : {}
		}));
	}
	close() {
		if (this.closed) return;
		this.closed = true;
		if (this.streamFlushTimer) {
			clearTimeout(this.streamFlushTimer);
			this.streamFlushTimer = void 0;
		}
		this.pendingStreamItems.clear();
		this.streamCooldownUntil = 0;
		this.followAbort?.abort();
		this.followAbort = void 0;
	}
	async attach(minTurns) {
		if (this.closed) throw new AapError("cancelled", "Session track closed");
		const abort = new AbortController();
		this.followAbort = abort;
		const iterator = this.host.controller.follow({
			address: {
				kind: "session",
				sessionId: this.sessionId
			},
			activate: false,
			assistantStream: true,
			maxMessages: Math.max(minTurns * 16, 120),
			turnWindow: {
				minMessages: Math.max(minTurns * 2, 20),
				minTurns: minTurns + 1
			}
		}, abort.signal)[Symbol.asyncIterator]();
		let first;
		try {
			first = await iterator.next();
		} catch (error) {
			abort.abort();
			const code = record(error).code;
			if (code === "session/not-found" || code === "gateway/not-found") throw new AapError("not_found", `Session '${this.sessionId}' not found`);
			throw new AapError("internal", `Failed to open DSH session '${this.sessionId}': ${String(record(error).message ?? error)}`);
		}
		if (first.done || first.value.type !== "snapshot") {
			abort.abort();
			throw new AapError("not_found", `Session '${this.sessionId}' did not return a snapshot`);
		}
		const snapshot = first.value;
		if (snapshot.header.origin === "subagent") {
			abort.abort();
			throw new AapError("invalid_argument", "Subagent sessions must be accessed via parent session slots");
		}
		const aligned = await completeLeadingTurnWindow({
			initialRecords: snapshot.records,
			hasMore: snapshot.hasMore,
			oldestSeq: oldestSeqOf(snapshot.records),
			signal: abort.signal,
			fetchPage: (beforeSeq, maxMessages) => this.host.controller.events({
				address: {
					kind: "session",
					sessionId: this.sessionId
				},
				beforeSeq,
				maxMessages,
				turnWindow: {
					minMessages: 1,
					minTurns: 1
				}
			}, abort.signal)
		});
		this.hasMoreHistory = aligned.hasMore;
		this.oldestEventSeq = aligned.oldestSeq;
		for (let i = aligned.chunks.length - 1; i >= 0; i--) this.projector.applyRecords(aligned.chunks[i]);
		if (snapshot.assistantStream?.activeAttempt) this.projector.applyActiveAttemptSnapshot(snapshot.assistantStream.activeAttempt);
		const preservedUpdatedAt = this.engine.getSession(this.sessionId).updated_at;
		const projectedTurns = this.projector.getTurnsSorted();
		for (const turn of projectedTurns) this.engine.upsertTurn(this.sessionId, turn, {
			silent: true,
			preserveUpdatedAt: true
		});
		this.inbox = parseInbox(record(snapshot.projections.values).inbox);
		this.engine.setQueued(this.sessionId, dshInboxToQueued(this.sessionId, this.inbox, (kind, att) => this.host.resolveAttachmentPath(kind, att)));
		const todos = dshTodosToChecklist(snapshot.projections.values.todos);
		if (todos.length > 0) this.callbacks.onTodosUpdated?.(this.sessionId, todos);
		const latestPlan = this.projector.getLatestPlan();
		if (latestPlan) this.callbacks.onPlanUpdated?.(this.sessionId, latestPlan);
		const catalogSubagents = parseSubagentCatalogProjection(record(snapshot.projections.values).subagentCatalog);
		if (catalogSubagents.length > 0) this.callbacks.onSubagentsDiscovered?.(this.sessionId, catalogSubagents);
		const historicalJobs = this.projector.getHistoricalBackgroundJobs();
		if (historicalJobs.length > 0) this.callbacks.onHistoricalJobsDiscovered?.(this.sessionId, historicalJobs);
		const title = typeof snapshot.projections.values.title === "string" && snapshot.projections.values.title ? snapshot.projections.values.title : void 0;
		const liveAgent = this.host.live(this.sessionId);
		const lastTurn = projectedTurns.at(-1);
		const status = liveAgent?.status === "running" || lastTurn?.status === "running" ? "running" : lastTurn?.status === "error" ? "error" : "idle";
		const createdAt = isoInstant(snapshot.header.createdAt);
		const projPressure = parseContextPressureProjection(record(snapshot.projections.values).contextPressure);
		const liveUsage = this.host.usage?.(this.sessionId, void 0);
		const fallbackUsage = this.projector.getContextUsage();
		const usageTotals = this.projector.getUsageTotals();
		const mergedUsage = mergeUsageSummary(this.engine.getSession(this.sessionId).usage, {
			totals: usageTotals,
			used: liveUsage?.used ?? projPressure?.used ?? fallbackUsage.used,
			size: liveUsage?.size ?? projPressure?.size ?? fallbackUsage.size
		});
		this.engine.updateSession(this.sessionId, (current) => ({
			...current,
			...title ? { title } : {},
			...snapshot.header.cwd ? { cwd: snapshot.header.cwd } : {},
			created_at: createdAt,
			turn_count: projectedTurns.length,
			...mergedUsage ? { usage: mergedUsage } : {}
		}));
		this.engine.setSessionStatus(this.sessionId, status, preservedUpdatedAt);
		this.engine.setLoadState(this.sessionId, { state: "ready" });
		this.runLoop(iterator, abort);
	}
	async runLoop(iterator, abort) {
		try {
			for (;;) {
				const next = await iterator.next();
				if (next.done || abort.signal.aborted) break;
				this.handleLiveFrame(next.value);
			}
		} catch (error) {
			if (!abort.signal.aborted) this.log.debug(`agent-bridge/aap: follow stream ended for session ${this.sessionId}`, error);
		} finally {
			this.flushStreamItems();
			if (!this.closed && !abort.signal.aborted) {
				if (this.host.workspaces.archivedSessionIds.includes(this.sessionId)) this.callbacks.onSessionDeleted?.(this.sessionId);
				else this.readyPromise = void 0;
			}
		}
	}
	handleLiveFrame(frame) {
		if (frame.type === "assistant-stream") {
			const mutation = this.projector.applyAssistantStream(frame.frame, { deferItems: true });
			for (const turn of mutation.turnsUpserted) this.engine.upsertTurn(this.sessionId, turn);
			for (const entry of mutation.itemsUpserted) this.pendingStreamItems.set(`${entry.turnId}:${entry.item.id}`, entry);
			if (frame.frame.type === "end") this.flushStreamItems();
			else if (this.projector.hasPendingStreamItems() || this.pendingStreamItems.size > 0) this.scheduleStreamFlush();
			return;
		}
		if (frame.type !== "event") return;
		this.flushStreamItems();
		this.handleLiveEvent(frame.event);
	}
	handleLiveEvent(event) {
		const mutation = this.projector.applyEvent(event, true);
		this.applyMutation(event, mutation);
	}
	applyMutation(event, mutation) {
		for (const turn of mutation.turnsUpserted) this.engine.upsertTurn(this.sessionId, turn);
		for (const entry of mutation.itemsUpserted) this.engine.upsertItem(this.sessionId, entry.turnId, entry.item);
		if (event.type === "turn/start") {
			this.engine.setSessionStatus(this.sessionId, "running", isoInstant(event.time));
			this.callbacks.refreshSessionMeta(this.sessionId);
		} else if (event.type === "turn/end") {
			const liveRunning = this.host.live(this.sessionId)?.status === "running";
			const lastTurn = this.projector.getTurnsSorted().at(-1);
			const nextStatus = liveRunning ? "running" : lastTurn?.status === "error" ? "error" : "idle";
			this.engine.setSessionStatus(this.sessionId, nextStatus, isoInstant(event.time));
			this.syncTurnCount();
			this.callbacks.refreshSessionMeta(this.sessionId);
		}
		if (mutation.titleChanged) {
			const title = mutation.titleChanged;
			this.engine.updateSession(this.sessionId, (current) => ({
				...current,
				title,
				updated_at: isoInstant(event.time)
			}));
		}
		if (mutation.todosChanged !== void 0) this.callbacks.onTodosUpdated?.(this.sessionId, mutation.todosChanged);
		if (mutation.planChanged !== void 0) this.callbacks.onPlanUpdated?.(this.sessionId, mutation.planChanged);
		if (mutation.subagentCatalogAdded !== void 0) this.callbacks.onSubagentsDiscovered?.(this.sessionId, [mutation.subagentCatalogAdded]);
		if (mutation.subagentToolLinked !== void 0) this.callbacks.onSubagentToolLinked?.(this.sessionId, mutation.subagentToolLinked);
		if (mutation.historicalJobExposed !== void 0) this.callbacks.onHistoricalJobsDiscovered?.(this.sessionId, [mutation.historicalJobExposed]);
		if (mutation.inboxChanged) this.applyInboxSplice(record(event.data));
		if (mutation.usageDelta || mutation.compactionEnded || mutation.contextChanged) {
			const liveUsage = this.host.usage?.(this.sessionId, mutation.usageDelta ? record(event.data).usage : void 0);
			const fallbackUsage = this.projector.getContextUsage();
			this.engine.updateSession(this.sessionId, (current) => {
				const usage = mergeUsageSummary(current.usage, {
					totals: mutation.usageDelta,
					used: liveUsage?.used ?? fallbackUsage.used,
					size: liveUsage?.size ?? fallbackUsage.size
				});
				return usage ? {
					...current,
					usage
				} : current;
			});
		}
		if (mutation.configChanged) this.callbacks.refreshSessionMeta(this.sessionId);
	}
	applyInboxSplice(data) {
		const target = data.target === "next-step" ? "next-step" : "next-turn";
		const inserted = Array.isArray(data.inserted) ? data.inserted.map(record) : [];
		const start = typeof data.start === "number" ? data.start : 0;
		const count = typeof data.removedCount === "number" ? data.removedCount : 0;
		this.inbox[target].splice(start, count, ...inserted);
		this.engine.setQueued(this.sessionId, dshInboxToQueued(this.sessionId, this.inbox, (kind, att) => this.host.resolveAttachmentPath(kind, att)));
	}
	scheduleStreamFlush() {
		const now = performance.now();
		if (!this.streamFlushTimer && now >= this.streamCooldownUntil) {
			this.flushStreamItems(true);
			return;
		}
		if (this.streamFlushTimer) return;
		this.armStreamFlushTimer(Math.max(1, Math.ceil(this.streamCooldownUntil - now)));
	}
	armStreamFlushTimer(delayMs) {
		this.streamFlushTimer = setTimeout(() => {
			this.streamFlushTimer = void 0;
			const remaining = this.streamCooldownUntil - performance.now();
			if (remaining > 1) {
				this.armStreamFlushTimer(Math.ceil(remaining));
				return;
			}
			this.flushStreamItems(true);
		}, delayMs);
		this.streamFlushTimer.unref?.();
	}
	flushStreamItems(openCooldown = false) {
		if (this.streamFlushTimer) {
			clearTimeout(this.streamFlushTimer);
			this.streamFlushTimer = void 0;
		}
		for (const entry of this.projector.flushPendingStreamItems()) this.pendingStreamItems.set(`${entry.turnId}:${entry.item.id}`, entry);
		if (this.pendingStreamItems.size === 0) {
			if (!openCooldown) this.streamCooldownUntil = 0;
			return;
		}
		const batch = [...this.pendingStreamItems.values()];
		this.pendingStreamItems.clear();
		this.streamCooldownUntil = openCooldown ? performance.now() + adaptiveStreamFlushMs(estimateTimelineBatchChars(batch), {
			optimized: this.callbacks.isStreamOptimizationEnabled?.() ?? true,
			unoptimizedIntervalMs: 40
		}) : 0;
		for (const { turnId, item } of batch) if (this.engine.hasSession(this.sessionId)) this.engine.upsertItem(this.sessionId, turnId, item);
	}
};
// src/aap/subagent-track.ts
/**
* Lazily-hydrated live follow stream and native backwards pagination for one
* DSH direct-subagent Slot (`kind: 'timeline'`). Only attaches to DSH's
* Session Controller when a client calls `get_slot`, `watch_slot`, or
* `get_timeline({ slot_id })`, keeping parent session snapshots lightweight.
*/
const INITIAL_TURNS_MIN = 30;
var DshSubagentTrack = class {
	rootSessionId;
	directParentSessionId;
	childSessionId;
	mode;
	host;
	engine;
	log;
	callbacks;
	projector;
	hasMoreHistory = false;
	oldestEventSeq;
	followAbort;
	readyPromise;
	pendingStreamItems = /* @__PURE__ */ new Map();
	streamFlushTimer;
	streamCooldownUntil = 0;
	closed = false;
	paging = Promise.resolve();
	constructor(rootSessionId, directParentSessionId, childSessionId, mode, host, engine, log, callbacks) {
		this.rootSessionId = rootSessionId;
		this.directParentSessionId = directParentSessionId;
		this.childSessionId = childSessionId;
		this.mode = mode;
		this.host = host;
		this.engine = engine;
		this.log = log;
		this.callbacks = callbacks;
		this.projector = new DshTimelineProjector(childSessionId, {
			presentCall: (name, args) => this.host.presentCall(this.host.live(this.childSessionId), name, args),
			presentResult: (name, args, result) => this.host.presentResult(this.host.live(this.childSessionId), name, args, result),
			resolveAttachmentPath: (kind, att) => this.host.resolveAttachmentPath(kind, att),
			includeAgentMessages: true
		});
	}
	address() {
		return {
			kind: "subagent",
			parentSessionId: this.directParentSessionId,
			childSessionId: this.childSessionId,
			mode: this.mode
		};
	}
	/** Lazily open DSH's subagent follow stream and hydrate initial tail turns into the engine slot. */
	ensureReady(minTurns = INITIAL_TURNS_MIN) {
		if (this.readyPromise) return this.readyPromise;
		const task = this.attach(Math.max(minTurns, INITIAL_TURNS_MIN));
		this.readyPromise = task;
		task.catch(() => {
			if (this.readyPromise === task) this.readyPromise = void 0;
		});
		return task;
	}
	activeTurnId() {
		const active = this.projector.getActiveTurnNumber();
		if (active !== void 0) return turnIdOf(active);
		const last = this.projector.getLastTurnNumber();
		return last > 0 ? turnIdOf(last) : void 0;
	}
	/** Optimistically project a direct user message sent to a continuable subagent slot. */
	recordOptimisticUserMessage(clientMsgId, parts, command, isSteer) {
		const found = this.projector.findUserItemByClientMsgId(clientMsgId);
		if (found) return found;
		const turnNum = isSteer ? this.projector.getActiveTurnNumber() ?? Math.max(this.projector.getLastTurnNumber(), 1) : this.projector.getLastTurnNumber() + 1;
		const res = this.projector.registerOptimisticUserItem(turnNum, clientMsgId, parts, command, (/* @__PURE__ */ new Date()).toISOString(), isSteer);
		for (const turn of res.mutation.turnsUpserted) this.engine.upsertTurn(this.rootSessionId, turn, { slotId: this.childSessionId });
		for (const entry of res.mutation.itemsUpserted) this.engine.upsertItem(this.rootSessionId, entry.turnId, entry.item, { slotId: this.childSessionId });
		return {
			turnId: res.turnId,
			itemId: res.itemId
		};
	}
	/** Lazily paginate backwards through the subagent's durable log. */
	async ensureHistoryBefore(beforeTurnSeq, maxTurns) {
		await this.ensureReady();
		const task = this.paging.then(async () => {
			while (this.hasMoreHistory && this.oldestEventSeq !== void 0 && this.oldestEventSeq > 0) {
				const turns = this.engine.getTurns(this.rootSessionId, this.childSessionId);
				const matching = beforeTurnSeq === void 0 ? turns.length : turns.filter((t) => t.seq < beforeTurnSeq).length;
				if (matching >= maxTurns) break;
				const need = Math.max(maxTurns - matching, 1);
				const signal = this.followAbort?.signal ?? new AbortController().signal;
				const page = await this.host.controller.events({
					address: this.address(),
					beforeSeq: this.oldestEventSeq,
					maxMessages: Math.max(need * 16, 64),
					turnWindow: {
						minMessages: Math.max(need * 2, 8),
						minTurns: need + 1
					}
				}, signal);
				const prevOldest = this.oldestEventSeq;
				const nextOldest = oldestSeqOf(page.records);
				if (page.records.length === 0 || nextOldest === void 0 || nextOldest >= prevOldest) {
					this.hasMoreHistory = false;
					break;
				}
				const aligned = await completeLeadingTurnWindow({
					initialRecords: page.records,
					hasMore: page.hasMore,
					oldestSeq: nextOldest,
					signal,
					fetchPage: (beforeSeq, maxMessages) => this.host.controller.events({
						address: this.address(),
						beforeSeq,
						maxMessages,
						turnWindow: {
							minMessages: 1,
							minTurns: 1
						}
					}, signal)
				});
				this.hasMoreHistory = aligned.hasMore;
				this.oldestEventSeq = aligned.oldestSeq;
				const touched = /* @__PURE__ */ new Set();
				for (let i = aligned.chunks.length - 1; i >= 0; i--) for (const turnNum of this.projector.applyRecords(aligned.chunks[i])) touched.add(turnNum);
				for (const turn of this.projector.getTurnsByNumbers(touched)) this.engine.upsertTurn(this.rootSessionId, turn, {
					slotId: this.childSessionId,
					silent: true
				});
				if (!this.hasMoreHistory) break;
			}
		});
		this.paging = task.catch(() => void 0);
		await task;
	}
	close() {
		if (this.closed) return;
		this.closed = true;
		if (this.streamFlushTimer) {
			clearTimeout(this.streamFlushTimer);
			this.streamFlushTimer = void 0;
		}
		this.pendingStreamItems.clear();
		this.streamCooldownUntil = 0;
		this.followAbort?.abort();
		this.followAbort = void 0;
	}
	async attach(minTurns) {
		if (this.closed) throw new AapError("cancelled", "Subagent track closed");
		const abort = new AbortController();
		this.followAbort = abort;
		const iterator = this.host.controller.follow({
			address: this.address(),
			activate: false,
			assistantStream: true,
			maxMessages: Math.max(minTurns * 16, 120),
			turnWindow: {
				minMessages: Math.max(minTurns * 2, 20),
				minTurns: minTurns + 1
			}
		}, abort.signal)[Symbol.asyncIterator]();
		let first;
		try {
			first = await iterator.next();
		} catch (error) {
			abort.abort();
			const code = record(error).code;
			if (code === "subagent/not-found" || code === "session/not-found" || code === "gateway/not-found") throw new AapError("not_found", `Subagent slot '${this.childSessionId}' not found`);
			throw new AapError("internal", `Failed to open DSH subagent slot '${this.childSessionId}': ${String(record(error).message ?? error)}`);
		}
		if (first.done || first.value.type !== "snapshot") {
			abort.abort();
			throw new AapError("not_found", `Subagent slot '${this.childSessionId}' did not return a snapshot`);
		}
		const snapshot = first.value;
		const aligned = await completeLeadingTurnWindow({
			initialRecords: snapshot.records,
			hasMore: snapshot.hasMore,
			oldestSeq: oldestSeqOf(snapshot.records),
			signal: abort.signal,
			fetchPage: (beforeSeq, maxMessages) => this.host.controller.events({
				address: this.address(),
				beforeSeq,
				maxMessages,
				turnWindow: {
					minMessages: 1,
					minTurns: 1
				}
			}, abort.signal)
		});
		this.hasMoreHistory = aligned.hasMore;
		this.oldestEventSeq = aligned.oldestSeq;
		for (let i = aligned.chunks.length - 1; i >= 0; i--) this.projector.applyRecords(aligned.chunks[i]);
		if (snapshot.assistantStream?.activeAttempt) this.projector.applyActiveAttemptSnapshot(snapshot.assistantStream.activeAttempt);
		const projectedTurns = this.projector.getTurnsSorted();
		for (const turn of projectedTurns) this.engine.upsertTurn(this.rootSessionId, turn, {
			slotId: this.childSessionId,
			silent: true
		});
		const nestedCatalog = parseSubagentCatalogProjection(record(snapshot.projections.values).subagentCatalog);
		if (nestedCatalog.length > 0) this.callbacks.onSubagentsDiscovered?.(this.childSessionId, nestedCatalog);
		const liveAgent = this.host.live(this.childSessionId);
		const lastTurn = projectedTurns.at(-1);
		if (liveAgent?.status === "running" || lastTurn?.status === "running") this.callbacks.onStatusChanged(this.childSessionId, "running");
		else if (lastTurn?.status === "completed") this.callbacks.onStatusChanged(this.childSessionId, "completed");
		else if (lastTurn?.status === "interrupted") this.callbacks.onStatusChanged(this.childSessionId, "cancelled");
		else if (lastTurn?.status === "error") this.callbacks.onStatusChanged(this.childSessionId, "failed");
		this.runLoop(iterator, abort);
	}
	async runLoop(iterator, abort) {
		try {
			for (;;) {
				const next = await iterator.next();
				if (next.done || abort.signal.aborted) break;
				this.handleLiveFrame(next.value);
			}
		} catch (error) {
			if (!abort.signal.aborted) this.log.debug(`agent-bridge/aap: subagent follow stream ended for ${this.childSessionId}`, error);
		} finally {
			this.flushStreamItems();
			if (!this.closed && !abort.signal.aborted) this.readyPromise = void 0;
		}
	}
	handleLiveFrame(frame) {
		if (frame.type === "assistant-stream") {
			const mutation = this.projector.applyAssistantStream(frame.frame, { deferItems: true });
			for (const turn of mutation.turnsUpserted) this.engine.upsertTurn(this.rootSessionId, turn, { slotId: this.childSessionId });
			for (const entry of mutation.itemsUpserted) this.pendingStreamItems.set(`${entry.turnId}:${entry.item.id}`, entry);
			if (frame.frame.type === "end") this.flushStreamItems();
			else if (this.projector.hasPendingStreamItems() || this.pendingStreamItems.size > 0) this.scheduleStreamFlush();
			return;
		}
		if (frame.type !== "event") return;
		this.flushStreamItems();
		this.handleLiveEvent(frame.event);
	}
	handleLiveEvent(event) {
		const mutation = this.projector.applyEvent(event, true);
		for (const turn of mutation.turnsUpserted) this.engine.upsertTurn(this.rootSessionId, turn, { slotId: this.childSessionId });
		for (const entry of mutation.itemsUpserted) this.engine.upsertItem(this.rootSessionId, entry.turnId, entry.item, { slotId: this.childSessionId });
		if (mutation.subagentCatalogAdded !== void 0) this.callbacks.onSubagentsDiscovered?.(this.childSessionId, [mutation.subagentCatalogAdded]);
		if (event.type === "turn/start") this.callbacks.onStatusChanged(this.childSessionId, "running");
		else if (event.type === "turn/end") {
			const lastTurn = this.projector.getTurnsSorted().at(-1);
			const nextStatus = this.host.live(this.childSessionId)?.status === "running" ? "running" : lastTurn?.status === "interrupted" ? "cancelled" : lastTurn?.status === "error" ? "failed" : "completed";
			this.callbacks.onStatusChanged(this.childSessionId, nextStatus);
		}
	}
	scheduleStreamFlush() {
		const now = performance.now();
		if (!this.streamFlushTimer && now >= this.streamCooldownUntil) {
			this.flushStreamItems(true);
			return;
		}
		if (this.streamFlushTimer) return;
		this.armStreamFlushTimer(Math.max(1, Math.ceil(this.streamCooldownUntil - now)));
	}
	armStreamFlushTimer(delayMs) {
		this.streamFlushTimer = setTimeout(() => {
			this.streamFlushTimer = void 0;
			const remaining = this.streamCooldownUntil - performance.now();
			if (remaining > 1) {
				this.armStreamFlushTimer(Math.ceil(remaining));
				return;
			}
			this.flushStreamItems(true);
		}, delayMs);
		this.streamFlushTimer.unref?.();
	}
	flushStreamItems(openCooldown = false) {
		if (this.streamFlushTimer) {
			clearTimeout(this.streamFlushTimer);
			this.streamFlushTimer = void 0;
		}
		for (const entry of this.projector.flushPendingStreamItems()) this.pendingStreamItems.set(`${entry.turnId}:${entry.item.id}`, entry);
		if (this.pendingStreamItems.size === 0) {
			if (!openCooldown) this.streamCooldownUntil = 0;
			return;
		}
		const batch = [...this.pendingStreamItems.values()];
		this.pendingStreamItems.clear();
		this.streamCooldownUntil = openCooldown ? performance.now() + adaptiveStreamFlushMs(estimateTimelineBatchChars(batch), {
			optimized: this.callbacks.isStreamOptimizationEnabled?.() ?? true,
			unoptimizedIntervalMs: 40
		}) : 0;
		for (const { turnId, item } of batch) if (this.engine.hasSession(this.rootSessionId)) this.engine.upsertItem(this.rootSessionId, turnId, item, { slotId: this.childSessionId });
	}
};
// src/aap/handler.ts
/**
* Native Anywhere Agent Protocol (AAP v0.1) handler backed directly by DSH's
* Session Controller, projection streams, catalogs and registries.
*/
const DEFAULT_MAX_TURNS = 50;
const MAX_LOG_SLOT_BYTES = 262144;
const NEVER_ABORTED = new AbortController().signal;
function callSignal(signal) {
	return signal ?? NEVER_ABORTED;
}
async function canonicalPath(path) {
	try {
		return await realpath(path);
	} catch {
		return resolve(path);
	}
}
function workspaceSessionIds(workspaces) {
	const ids = /* @__PURE__ */ new Set();
	for (const workspace of workspaces.list()) for (const sessionId of workspace.sessionIds) ids.add(sessionId);
	return ids;
}
function listableSession(summary, archived, workspaceSessions) {
	return summary.origin !== "subagent" && summary.origin !== "side" && summary.parentSessionId === void 0 && !summary.blank && typeof summary.cwd === "string" && !archived.includes(summary.sessionId) && workspaceSessions.has(summary.sessionId);
}
const TODO_SLOT_ID = "todos";
const PLAN_SLOT_ID = "plan";
const JOB_SLOT_PREFIX = "job:";
function jobSlotId(jobId) {
	return `${JOB_SLOT_PREFIX}${jobId}`;
}
function jobSlotKey(sessionId, slotId) {
	return `${sessionId}\0${slotId}`;
}
function jobStatusToSlotStatus(status) {
	if (status === "running" || status === "stopping") return "running";
	if (status === "completed") return "completed";
	if (status === "killed") return "cancelled";
	return "failed";
}
function jobKindToSlotRole(kind) {
	return kind === "bash" || kind === "pwsh" || kind === "terminal" ? "terminal" : "background_task";
}
function appendBoundedLogChunks(prevText, prevChannel, prevTruncated, chunks, lossy) {
	let text = prevText;
	let lastChannel = prevChannel;
	let truncated = prevTruncated || lossy;
	for (const chunk of chunks) {
		if (!chunk.text) continue;
		if (chunk.gapBefore) truncated = true;
		const ch = chunk.channel ?? lastChannel;
		if (text.length > 0 && lastChannel && ch && ch !== lastChannel && !text.endsWith("\n")) text += "\n";
		text += chunk.text;
		if (ch) lastChannel = ch;
	}
	if (Buffer.byteLength(text, "utf8") > MAX_LOG_SLOT_BYTES) {
		const buf = Buffer.from(text, "utf8");
		let start = buf.length - MAX_LOG_SLOT_BYTES;
		while (start < buf.length && (buf[start] & 192) === 128) start++;
		text = buf.subarray(start).toString("utf8");
		truncated = true;
	}
	return {
		text,
		lastChannel,
		truncated
	};
}
function subagentStopReasonToStatus(stopReason) {
	if (stopReason === "completed" || stopReason === "max-tokens") return "completed";
	if (stopReason === "aborted") return "cancelled";
	return "failed";
}
const KNOWN_SELECTION_IDS = new Set(Object.values(OPTION));
function mapDshPromptError(error) {
	if (error instanceof AapError) return error;
	const code = record(error).code;
	const msg = hostMessage(error);
	if (code === "gateway/bad-request" || code === "session/attachment-invalid") {
		if (record(error).reason === "MODEL_DOES_NOT_SUPPORT_IMAGES") return new AapError("unsupported_capability", msg);
		return new AapError("invalid_argument", msg);
	}
	if (code === "session/model-unavailable") return new AapError("unsupported_capability", msg);
	if (code === "session/not-found" || code === "gateway/not-found") return new AapError("not_found", msg);
	if (code === "session/agent-busy") return new AapError("busy", msg, { retryable: true });
	return new AapError("internal", msg);
}
function mapDshQueueError(error, queueId) {
	if (error instanceof AapError) return error;
	const code = record(error).code;
	const msg = hostMessage(error);
	if (code === "session/queue-item-not-found") return new AapError("not_found", `Queued message '${queueId}' not found`);
	if (code === "session/steer-unavailable") return new AapError("unsupported_capability", msg);
	if (code === "gateway/bad-request") return new AapError("invalid_argument", msg);
	return new AapError("internal", msg);
}
var DshAapHandler = class {
	host;
	hub;
	log;
	options;
	engine = new AapSessionEngine();
	tracks = /* @__PURE__ */ new Map();
	subagentSlots = /* @__PURE__ */ new Map();
	sessionSubagentIds = /* @__PURE__ */ new Map();
	jobSlots = /* @__PURE__ */ new Map();
	sessionJobSlotIds = /* @__PURE__ */ new Map();
	subscribedJobs;
	jobsUnsubscribe;
	createDedup = /* @__PURE__ */ new Map();
	sendInFlight = /* @__PURE__ */ new Map();
	pendingInteractions = /* @__PURE__ */ new Map();
	interactionObserver;
	disposers = [];
	controlAbort = new AbortController();
	closeAbort = new AbortController();
	controlStarted = false;
	closed = false;
	activeWatchers = 0;
	workspaceSyncPending = false;
	workspaceSyncRunning;
	streamOptimizationEnabled;
	scheduleWorkspaceSync() {
		if (this.closed) return;
		this.workspaceSyncPending = true;
		if (this.workspaceSyncRunning) return;
		this.workspaceSyncRunning = (async () => {
			try {
				while (!this.closed && this.workspaceSyncPending) {
					this.workspaceSyncPending = false;
					await this.syncSessionListFromDsh(this.closeAbort.signal).catch((err) => this.log.debug("agent-bridge: workspace session sync failed", err));
				}
			} finally {
				this.workspaceSyncRunning = void 0;
			}
		})();
	}
	watchSignal(callerSignal) {
		return callerSignal ? AbortSignal.any([this.closeAbort.signal, callerSignal]) : this.closeAbort.signal;
	}
	/** Live counts for diagnostics and the management panel. */
	stats() {
		return {
			activeWatchers: this.activeWatchers,
			trackedSessions: this.tracks.size
		};
	}
	isStreamOptimizationEnabled() {
		return this.streamOptimizationEnabled;
	}
	setStreamOptimizationEnabled(enabled) {
		this.streamOptimizationEnabled = enabled;
	}
	trackWatcher(source) {
		const self = this;
		return { async *[Symbol.asyncIterator]() {
			self.activeWatchers++;
			self.options.onActivityChanged?.();
			try {
				yield* source;
			} finally {
				self.activeWatchers = Math.max(0, self.activeWatchers - 1);
				self.options.onActivityChanged?.();
			}
		} };
	}
	constructor(host, hub, log, options = {}) {
		this.host = host;
		this.hub = hub;
		this.log = log;
		this.options = options;
		this.streamOptimizationEnabled = options.streamOptimizationEnabled ?? true;
		this.interactionObserver = {
			accepts: (agentId) => this.resolveInteractionTarget(agentId) !== void 0,
			onOpened: (event) => this.handleInteractionOpened(event),
			onClosed: (eventId) => this.handleInteractionClosed(eventId)
		};
		this.hub.addObserver(this.interactionObserver);
		this.syncAgentDescriptor();
		this.disposers.push(this.host.ctx.on("llm/adapters-updated", () => {
			if (!this.closed) this.refreshAgentDescriptor();
		}, { global: true }), this.host.ctx.on("settings/document-updated", (ns) => {
			if (!this.closed && ns === "locale") this.handleLocaleUpdated();
		}, { global: true }), this.host.ctx.on("subagent/start", (info) => {
			if (!this.closed) this.handleSubagentStart(info);
		}, { global: true }), this.host.ctx.on("subagent/end", (info) => {
			if (!this.closed) this.handleSubagentEnd(info);
		}, { global: true }), this.host.ctx.on("api-session/added", (summary) => {
			if (this.closed || !listableSession(summary, this.host.workspaces.archivedSessionIds, workspaceSessionIds(this.host.workspaces))) return;
			this.host.catalog().then((catalog) => {
				if (!this.closed) return this.upsertSessionFromSummary(summary, catalog);
			}).catch(() => void 0);
		}, { global: true }), this.host.ctx.on("domain/changed", (change) => {
			if (!this.closed && change.domain === "workspace") this.scheduleWorkspaceSync();
		}, { global: true }), this.host.ctx.on("api-session/removed", (sessionId) => {
			if (!this.closed && this.engine.hasSession(sessionId)) this.removeSession(sessionId);
		}, { global: true }), this.host.ctx.on("api-session/status", (sessionId, running) => {
			if (this.closed || !this.engine.hasSession(sessionId)) return;
			const current = this.engine.getSession(sessionId);
			if (running ? current.status !== "running" : current.status === "running") this.engine.setSessionStatus(sessionId, running ? "running" : "idle", current.updated_at);
		}, { global: true }), this.host.ctx.on("api-session/activity", (sessionId, updatedAt) => {
			if (this.closed || !this.engine.hasSession(sessionId)) return;
			this.engine.updateSession(sessionId, (current) => ({
				...current,
				updated_at: isoInstant(updatedAt)
			}));
		}, { global: true }));
		this.ensureJobsSubscribed();
	}
	/** Close all background session tracks and control watchers when the plugin unloads. */
	close() {
		if (this.closed) return;
		this.closed = true;
		this.closeAbort.abort();
		for (const dispose of this.disposers.splice(0)) dispose();
		this.jobsUnsubscribe?.();
		this.jobsUnsubscribe = void 0;
		this.subscribedJobs = void 0;
		this.hub.removeObserver(this.interactionObserver);
		this.pendingInteractions.clear();
		this.controlAbort.abort();
		for (const meta of this.subagentSlots.values()) meta.track?.close();
		this.subagentSlots.clear();
		this.sessionSubagentIds.clear();
		for (const meta of this.jobSlots.values()) if (meta.flushTimer) clearTimeout(meta.flushTimer);
		this.jobSlots.clear();
		this.sessionJobSlotIds.clear();
		for (const track of this.tracks.values()) track.close();
		this.tracks.clear();
		this.createDedup.clear();
		this.sendInFlight.clear();
	}
	async getAgents(_params, _ctx) {
		await this.refreshAgentDescriptor();
		return { agents: this.engine.getAgents() };
	}
	watchAgents(_params, ctx) {
		this.syncAgentDescriptor();
		const signal = this.watchSignal(ctx.signal);
		return this.trackWatcher(this.engine.watchAgents(signal));
	}
	async authenticate(params, _ctx) {
		this.assertAgent(params.agent);
		if (params.method_id === "dsh-settings") return {
			status: "pending_external",
			instructions: "请在 DeepSeek Harness 设置 → 模型中配置或登录模型提供商凭据。"
		};
		throw new AapError("not_found", `Unknown authentication method '${params.method_id}'`);
	}
	async inspectContext(params, ctx) {
		this.assertAgent(params.agent);
		const cwd = params.cwd ? resolve(params.cwd) : void 0;
		const locale = this.host.locale();
		const [catalog, presetChoices, defaultPreset, hostCommands] = await Promise.all([
			this.host.catalog(),
			this.host.presetChoices(locale),
			this.host.initialPreset(),
			this.host.commands(void 0, cwd ?? process.cwd())
		]);
		const permissionChoices = this.host.permissionChoices(locale);
		const defaultPermission = this.host.defaultPermission() ?? permissionChoices[0]?.id;
		const resolved = resolveDraftState({
			locale,
			catalog,
			model: this.host.defaultModel() ?? catalog?.default,
			...permissionChoices.length && defaultPermission ? { permission: {
				choices: permissionChoices,
				current: defaultPermission
			} } : {},
			...presetChoices.length && defaultPreset ? { preset: {
				choices: presetChoices,
				current: defaultPreset,
				locked: false
			} } : {},
			...this.host.agentTeams() ? { team: { active: false } } : {}
		}, params.draft_selections);
		const modelAcceptsImage = await this.modelAcceptsImage(resolved.model ?? catalog?.default, ctx.signal);
		const capabilities = buildSessionCapabilities({
			status: "idle",
			canRename: this.host.canRename,
			hasAttachments: this.hasImageAttachments(),
			modelAcceptsImage,
			hasFileUpload: Boolean(this.host.ctx.get("fileUploads"))
		});
		return {
			agent: this.agentRef(),
			...cwd ? { cwd } : {},
			capabilities,
			selections: buildSelections(resolved),
			commands: buildCommands(hostCommands)
		};
	}
	async getSessions(params, ctx) {
		if (params.agent && params.agent !== "dsh") return { sessions: [] };
		const filterCwd = params.cwd ? await canonicalPath(params.cwd) : void 0;
		const offset = params.cursor ? Number.parseInt(params.cursor, 10) : 0;
		if (params.cursor && (!Number.isInteger(offset) || offset < 0)) throw new AapError("invalid_argument", `Invalid cursor '${params.cursor}'`);
		const limit = params.limit ?? 50;
		if (!Number.isInteger(limit) || limit <= 0) throw new AapError("invalid_argument", `limit must be a positive integer`);
		await this.syncSessionListFromDsh(ctx.signal);
		const all = this.engine.listSessions({ agent: "dsh" });
		const filtered = [];
		for (const session of all) {
			if (filterCwd) {
				if (!session.cwd) continue;
				if (await canonicalPath(session.cwd) !== filterCwd) continue;
			}
			filtered.push(params.summary_only ? projectSessionSummary(session) : session);
		}
		const slice = filtered.slice(offset, offset + limit);
		const nextCursor = offset + limit < filtered.length ? String(offset + limit) : void 0;
		return {
			sessions: slice,
			...nextCursor ? { next_cursor: nextCursor } : {}
		};
	}
	watchSessions(params, ctx) {
		this.ensureControlLoop();
		const self = this;
		const signal = this.watchSignal(ctx.signal);
		const summaryOnly = params.summary_only === true;
		return this.trackWatcher({ async *[Symbol.asyncIterator]() {
			if (params.agent && params.agent !== "dsh") {
				yield {
					type: "sessions_snapshot",
					sessions: []
				};
				return;
			}
			await self.syncSessionListFromDsh(signal);
			const filterCwd = params.cwd ? await canonicalPath(params.cwd) : void 0;
			for await (const event of self.engine.watchSessions({
				agent: "dsh",
				summaryOnly
			}, signal)) {
				if (!filterCwd) {
					yield event;
					continue;
				}
				if (event.type === "sessions_snapshot") {
					const matched = [];
					for (const s of event.sessions) if (s.cwd && await canonicalPath(s.cwd) === filterCwd) matched.push(s);
					yield {
						type: "sessions_snapshot",
						sessions: matched
					};
				} else if (event.type === "session_upsert") {
					if (event.session.cwd && await canonicalPath(event.session.cwd) === filterCwd) yield event;
				} else yield event;
			}
		} });
	}
	async getSession(params, ctx) {
		await this.ensureSessionRegistered(params.session_id, ctx.signal);
		return { session: this.engine.getSession(params.session_id) };
	}
	async createSession(params, ctx) {
		this.assertAgent(params.agent);
		const requestId = params.client_request_id;
		if (requestId) {
			const existing = this.createDedup.get(requestId);
			if (existing) return existing;
		}
		const task = this.doCreateSession(params, ctx);
		if (requestId) {
			this.createDedup.set(requestId, task);
			task.catch(() => {
				if (this.createDedup.get(requestId) === task) this.createDedup.delete(requestId);
			});
		}
		return task;
	}
	async renameSession(params, ctx) {
		const title = params.title.trim();
		if (!title) throw new AapError("invalid_argument", "Session title must not be empty");
		if (!this.host.canRename) throw new AapError("unsupported_capability", "DSH session title service is unavailable");
		await this.ensureSessionRegistered(params.session_id, ctx.signal);
		const accepted = await this.host.rename(params.session_id, title);
		return { session: this.engine.updateSession(params.session_id, (current) => ({
			...current,
			title: accepted,
			updated_at: (/* @__PURE__ */ new Date()).toISOString()
		})) };
	}
	async deleteSession(params, ctx) {
		await this.ensureSessionRegistered(params.session_id, ctx.signal);
		if (this.host.live(params.session_id)?.status === "running") throw new AapError("busy", "Cannot delete a session while a turn is running", { retryable: true });
		if (!this.host.workspaces.archivedSessionIds.includes(params.session_id)) try {
			await this.host.workspaces.archiveSession(params.session_id);
		} catch (error) {
			const message = String(record(error).message ?? error);
			if (message.includes("running")) throw new AapError("busy", message, { retryable: true });
			throw new AapError("internal", `Failed to archive DSH session: ${message}`);
		}
		this.removeSession(params.session_id);
		return { ok: true };
	}
	async forkSession(params, ctx) {
		const track = await this.ensureTrackReady(params.session_id, ctx.signal);
		let atSeq;
		if (params.upto_turn_id) {
			atSeq = track.getTurnEndSeq(params.upto_turn_id);
			if (atSeq === void 0) {
				await track.ensureHistoryBefore(void 0, 1e3);
				atSeq = track.getTurnEndSeq(params.upto_turn_id);
			}
			if (atSeq === void 0) throw new AapError("not_found", `Turn '${params.upto_turn_id}' not found or not yet completed`);
		}
		let forkedId;
		try {
			forkedId = (await this.host.controller.fork({
				sessionId: params.session_id,
				...atSeq !== void 0 ? { atSeq } : {}
			})).sessionId;
		} catch (error) {
			const code = record(error).code;
			if (code === "session/not-found" || code === "gateway/not-found") throw new AapError("not_found", `Session '${params.session_id}' not found`);
			throw new AapError("internal", `Failed to fork DSH session: ${String(record(error).message ?? error)}`);
		}
		if (params.title?.trim() && this.host.canRename) await this.host.rename(forkedId, params.title.trim()).catch(() => void 0);
		await this.ensureTrackReady(forkedId, ctx.signal);
		return { session: this.engine.updateSession(forkedId, (current) => ({
			...current,
			forked_from: {
				session_id: params.session_id,
				...params.upto_turn_id ? { turn_id: params.upto_turn_id } : {}
			}
		})) };
	}
	async rewindSession(_params, _ctx) {
		throw new AapError("unsupported_capability", "DSH does not support session rewind");
	}
	async runSessionAction(params, ctx) {
		await this.ensureSessionRegistered(params.session_id, ctx.signal);
		throw new AapError("not_found", `Unknown session action '${params.action_id}'`);
	}
	async getSnapshot(params, ctx) {
		const maxTurns = params.max_turns ?? DEFAULT_MAX_TURNS;
		if (!Number.isInteger(maxTurns) || maxTurns <= 0) throw new AapError("invalid_argument", "max_turns must be a positive integer");
		const track = await this.ensureTrackReady(params.session_id, ctx.signal, maxTurns);
		if (this.engine.getTurns(params.session_id).length < maxTurns && track.hasMoreHistory) await track.ensureHistoryBefore(void 0, maxTurns);
		const snap = this.engine.getSnapshot(params.session_id, maxTurns, {
			...params.include_commands !== void 0 ? { includeCommands: params.include_commands } : {},
			...params.slot_kinds !== void 0 ? { slotKinds: params.slot_kinds } : {}
		});
		return {
			...snap,
			has_more: snap.has_more || track.hasMoreHistory
		};
	}
	async getTimeline(params, ctx) {
		if (!Number.isInteger(params.max_turns) || params.max_turns <= 0) throw new AapError("invalid_argument", "max_turns must be a positive integer");
		const track = await this.ensureTrackReady(params.session_id, ctx.signal);
		if (params.slot_id) {
			const subTrack = await this.ensureSubagentTrackReady(params.session_id, params.slot_id, params.max_turns);
			if (subTrack) {
				this.engine.getTimeline({
					session_id: params.session_id,
					slot_id: params.slot_id,
					...params.epoch !== void 0 ? { epoch: params.epoch } : {},
					max_turns: 1
				});
				await subTrack.ensureHistoryBefore(params.before_turn_seq, params.max_turns);
				const slice = this.engine.getTimeline(params);
				return {
					...slice,
					has_more: slice.has_more || subTrack.hasMoreHistory
				};
			}
			return this.engine.getTimeline(params);
		}
		const currentEpoch = this.engine.getEpoch(params.session_id);
		if (params.epoch !== void 0 && params.epoch !== currentEpoch) throw new AapError("epoch_mismatch", `Expected epoch '${currentEpoch}', got '${params.epoch}'`);
		await track.ensureHistoryBefore(params.before_turn_seq, params.max_turns);
		const slice = this.engine.getTimeline(params);
		return {
			...slice,
			has_more: slice.has_more || track.hasMoreHistory
		};
	}
	watchSession(params, ctx) {
		const self = this;
		const maxTurns = params.max_turns ?? DEFAULT_MAX_TURNS;
		const signal = this.watchSignal(ctx.signal);
		const projection = {
			...params.include_commands !== void 0 ? { includeCommands: params.include_commands } : {},
			...params.slot_kinds !== void 0 ? { slotKinds: params.slot_kinds } : {}
		};
		return this.trackWatcher({ async *[Symbol.asyncIterator]() {
			const track = await self.ensureTrackReady(params.session_id, signal, maxTurns);
			if (self.engine.getTurns(params.session_id).length < maxTurns && track.hasMoreHistory) await track.ensureHistoryBefore(void 0, maxTurns);
			for await (const event of self.engine.watchSession(params.session_id, maxTurns, signal, projection)) if (event.type === "snapshot") yield {
				type: "snapshot",
				snapshot: {
					...event.snapshot,
					has_more: event.snapshot.has_more || track.hasMoreHistory
				}
			};
			else yield event;
		} });
	}
	async send(params, ctx) {
		if (!params.client_msg_id) throw new AapError("invalid_argument", "client_msg_id is required");
		const delivery = params.delivery ?? "auto";
		if (delivery !== "auto" && delivery !== "steer" && delivery !== "queue") throw new AapError("invalid_argument", `Invalid delivery mode '${String(delivery)}'`);
		if (params.slot_id) return this.sendToSlot({
			...params,
			slot_id: params.slot_id,
			delivery
		}, ctx);
		const track = await this.ensureTrackReady(params.session_id, ctx.signal);
		const inflightKey = `${params.session_id}\0${params.client_msg_id}`;
		const existingInFlight = this.sendInFlight.get(inflightKey);
		if (existingInFlight) return existingInFlight;
		const task = this.engine.deduplicateSend(params.session_id, params.client_msg_id, async () => {
			const catalog = await this.host.catalog();
			const currentModel = await this.currentSessionModel(params.session_id, catalog);
			const signal = callSignal(ctx.signal);
			const content = await convertPartsToDsh(params.parts, params.command, {
				host: this.host,
				sessionId: params.session_id,
				model: currentModel,
				signal
			});
			const live = this.host.live(params.session_id);
			const sessionStatus = this.engine.getSession(params.session_id).status;
			const running = live?.status === "running" || sessionStatus === "running" || sessionStatus === "waiting_interaction";
			if (delivery === "steer" && !running) throw new AapError("unsupported_capability", "Cannot steer when no turn is running");
			const mode = delivery === "steer" ? "steer" : "queue";
			if (params.command && running && mode === "queue") track.projector.rememberPendingCommand(params.client_msg_id, params.command);
			try {
				await this.host.controller.prompt({
					requestId: params.client_msg_id,
					sessionId: params.session_id,
					mode,
					content
				}, signal);
			} catch (error) {
				throw mapDshPromptError(error);
			}
			if (mode === "steer") {
				const { turnId, itemId } = track.recordOptimisticUserMessage(params.client_msg_id, params.parts, params.command, true);
				return {
					outcome: "steered",
					turn_id: turnId,
					item_id: itemId
				};
			}
			if (running) {
				const queueId = this.findDshQueueId(params.session_id, params.client_msg_id);
				if (queueId) return {
					outcome: "queued",
					queue_id: queueId
				};
			}
			const { turnId, itemId } = track.recordOptimisticUserMessage(params.client_msg_id, params.parts, params.command, false);
			this.engine.setSessionStatus(params.session_id, "running");
			await this.refreshSessionMeta(params.session_id);
			return {
				outcome: "started",
				turn_id: turnId,
				item_id: itemId
			};
		});
		this.sendInFlight.set(inflightKey, task);
		try {
			return await task;
		} finally {
			if (this.sendInFlight.get(inflightKey) === task) this.sendInFlight.delete(inflightKey);
		}
	}
	async cancelQueued(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		try {
			await this.host.controller.updateQueue({
				sessionId: params.session_id,
				itemId: params.queue_id,
				action: { kind: "remove" }
			});
		} catch (error) {
			throw mapDshQueueError(error, params.queue_id);
		}
		return { ok: true };
	}
	async promoteQueued(params, ctx) {
		if (params.mode !== "steer" && params.mode !== "interrupt_and_send") throw new AapError("invalid_argument", `Invalid promote mode '${String(params.mode)}'`);
		const track = await this.ensureTrackReady(params.session_id, ctx.signal);
		const queued = this.findQueuedMessage(params.session_id, params.queue_id);
		if (!queued) throw new AapError("not_found", `Queued message '${params.queue_id}' not found`);
		if (params.mode === "steer") {
			try {
				await this.host.controller.updateQueue({
					sessionId: params.session_id,
					itemId: params.queue_id,
					action: { kind: "steer" }
				});
			} catch (error) {
				throw mapDshQueueError(error, params.queue_id);
			}
			const cmsg = queued.client_msg_id ?? queued.id;
			const { turnId, itemId } = track.recordOptimisticUserMessage(cmsg, queued.parts, queued.command, true);
			return {
				outcome: "steered",
				turn_id: turnId,
				item_id: itemId
			};
		}
		try {
			await this.host.controller.updateQueue({
				sessionId: params.session_id,
				itemId: params.queue_id,
				action: { kind: "remove" }
			});
		} catch (error) {
			throw mapDshQueueError(error, params.queue_id);
		}
		try {
			await this.host.controller.cancel({ sessionId: params.session_id });
		} catch {}
		await this.host.idle(params.session_id, 5e3);
		const promotedClientMsgId = `${queued.client_msg_id ?? queued.id}:promoted:${randomUUID().slice(0, 8)}`;
		return this.send({
			session_id: params.session_id,
			client_msg_id: promotedClientMsgId,
			parts: queued.parts,
			...queued.command ? { command: queued.command } : {},
			delivery: "auto"
		}, ctx);
	}
	async interrupt(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		if (params.slot_id) {
			if (params.slot_id.startsWith(JOB_SLOT_PREFIX)) {
				const jobMeta = this.jobSlots.get(jobSlotKey(params.session_id, params.slot_id));
				if (!jobMeta) throw new AapError("not_found", `Slot '${params.slot_id}' not found in session '${params.session_id}'`);
				if (!jobMeta.live) throw new AapError("unsupported_capability", `Background job slot '${params.slot_id}' is already settled`);
				const jobs = this.host.jobs();
				if (!jobs) throw new AapError("unsupported_capability", "DSH background job runtime is unavailable");
				try {
					jobs.kill(jobMeta.jobId, params.session_id, "cancelled by the user");
				} catch (error) {
					const message = hostMessage(error);
					if (/unknown job|belongs to another session/iu.test(message)) return { ok: true };
					throw new AapError("internal", message);
				}
				return { ok: true };
			}
			const meta = this.subagentSlots.get(params.slot_id);
			if (!meta || meta.rootSessionId !== params.session_id) {
				if (params.slot_id === TODO_SLOT_ID || params.slot_id === PLAN_SLOT_ID) throw new AapError("unsupported_capability", `Slot '${params.slot_id}' does not support interrupt`);
				throw new AapError("not_found", `Slot '${params.slot_id}' not found in session '${params.session_id}'`);
			}
			const subagents = this.host.ctx.get("subagents");
			if (!subagents) throw new AapError("unsupported_capability", "DSH subagent runtime is unavailable");
			try {
				subagents.interruptByUser(params.slot_id);
			} catch (error) {
				throw new AapError("internal", hostMessage(error));
			}
			return { ok: true };
		}
		try {
			await this.host.controller.cancel({ sessionId: params.session_id });
		} catch (error) {
			if (record(error).code === "session/not-found") return { ok: true };
			throw new AapError("internal", hostMessage(error));
		}
		return { ok: true };
	}
	async setSelections(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		for (const key of Object.keys(params.values)) if (!KNOWN_SELECTION_IDS.has(key)) throw new AapError("invalid_argument", `Unknown selection '${key}'`);
		const agent = await this.host.agent(params.session_id);
		const catalog = await this.host.catalog();
		let currentModel = await this.currentSessionModel(params.session_id, catalog);
		if (OPTION.preset in params.values) {
			const raw = params.values[OPTION.preset];
			const presets = this.host.ctx.get("agentPresets");
			if (typeof raw !== "string" || !presets) throw new AapError("invalid_argument", "Agent preset selection is unavailable or invalid");
			if (this.engine.getTurns(params.session_id).length > 0) throw new AapError("invalid_argument", "Agent 模式只能在发送第一条消息前选择。");
			try {
				await presets.select(agent, raw);
			} catch (error) {
				if (record(error).code === "agent-preset/locked") throw new AapError("invalid_argument", "Agent 模式只能在发送第一条消息前选择。");
				throw new AapError("invalid_argument", hostMessage(error));
			}
		}
		if (OPTION.model in params.values) {
			const raw = params.values[OPTION.model];
			const found = typeof raw === "string" ? findModel(catalog, raw) : void 0;
			if (!found) throw new AapError("invalid_argument", "Unknown model selection");
			const effort = carriedEffort(found.entry, currentModel?.reasoningEffort, found.provider);
			currentModel = {
				provider: found.provider,
				model: found.entry.id,
				...effort ? { reasoningEffort: effort } : {}
			};
			try {
				await this.host.controller.selectModel({
					sessionId: params.session_id,
					...currentModel
				});
			} catch (error) {
				throw new AapError("invalid_argument", hostMessage(error));
			}
		}
		if (OPTION.effort in params.values) {
			const raw = params.values[OPTION.effort];
			const efforts = catalogEntry(catalog, currentModel)?.reasoning?.efforts ?? [];
			if (!currentModel || typeof raw !== "string" || raw !== "default" && !efforts.some((e) => e.id === raw)) throw new AapError("invalid_argument", "Unsupported reasoning effort for current model");
			currentModel = {
				provider: currentModel.provider,
				model: currentModel.model,
				...raw === "default" ? {} : { reasoningEffort: raw }
			};
			try {
				await this.host.controller.selectModel({
					sessionId: params.session_id,
					...currentModel
				});
			} catch (error) {
				throw new AapError("invalid_argument", hostMessage(error));
			}
		}
		if (OPTION.permission in params.values) {
			const raw = params.values[OPTION.permission];
			const permissions = this.host.ctx.get("permissionPresets");
			if (typeof raw !== "string" || !permissions || !this.host.permissionChoices().some((c) => c.id === raw)) throw new AapError("invalid_argument", "Unknown permission preset");
			if (this.host.currentPermission(agent) !== raw) {
				const commands = this.host.ctx.get("commands");
				if (commands?.find(agent, "permission")) {
					const execution = await commands.execute(agent, `/permission ${raw}`, [], callSignal(ctx.signal));
					if (execution?.result.kind !== "success") throw new AapError("internal", execution?.result.text ?? "Failed to apply permission preset");
				} else permissions.set(agent.session, raw);
			}
		}
		if (OPTION.plan in params.values) {
			const active = switchValue(params.values[OPTION.plan]);
			const plan = this.host.planMode(agent);
			if (active === void 0 || !plan) throw new AapError("invalid_argument", "Plan mode is unavailable or invalid value");
			plan.set(agent, active);
			await this.host.ctx.get("sessions")?.flush(agent.session);
		}
		if (OPTION.team in params.values) {
			const active = switchValue(params.values[OPTION.team]);
			const team = this.host.agentTeams();
			if (active === void 0 || !team) throw new AapError("invalid_argument", "Agent team mode is unavailable or invalid value");
			await team.setEnabled(agent, active, ctx.signal);
		}
		await this.refreshSessionMeta(params.session_id);
		return { selections: this.engine.getSession(params.session_id).selections };
	}
	async runCommand(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		const agent = await this.host.agent(params.session_id);
		const registry = this.host.ctx.get("commands");
		const found = registry?.find(agent, params.command_id);
		if (!found) {
			if (this.engine.getSession(params.session_id).commands.find((c) => (c.id === params.command_id || c.name === params.command_id) && c.execution === "turn")) throw new AapError("invalid_argument", `Command '${params.command_id}' has execution='turn' and must be sent via sessions.send`);
			throw new AapError("not_found", `Command '${params.command_id}' not found`);
		}
		const line = params.args?.trim() ? `/${found.name} ${params.args.trim()}` : `/${found.name}`;
		const signal = callSignal(ctx.signal);
		let execution;
		try {
			execution = await registry.execute(agent, line, [], signal);
		} catch (error) {
			if (signal.aborted) throw new AapError("cancelled", "Command cancelled");
			throw new AapError("internal", hostMessage(error));
		}
		if (signal.aborted) throw new AapError("cancelled", execution?.result.text ?? "Command cancelled");
		if (execution?.result.kind === "error") throw new AapError("invalid_argument", execution.result.text);
		const notice = execution?.result.kind === "success" ? execution.result.text : void 0;
		return notice ? { notice } : {};
	}
	async interact(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		const entry = this.pendingInteractions.get(params.interaction_id);
		if (!entry || entry.sessionId !== params.session_id) {
			this.engine.closeInteraction(params.session_id, params.interaction_id);
			return { resolved: true };
		}
		const outcome = entry.resolve(params.action_id, params.input);
		this.engine.closeInteraction(params.session_id, params.interaction_id);
		this.pendingInteractions.delete(params.interaction_id);
		const settled = await entry.event.settle(outcome);
		this.refreshSessionMeta(params.session_id);
		if (!settled) throw new AapError("interaction_closed", `Interaction '${params.interaction_id}' was already settled elsewhere`);
		return { resolved: true };
	}
	async getCommands(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		return { commands: this.engine.getCommands(params.session_id) };
	}
	async getSlots(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		return { slots: this.engine.getSlots(params.session_id, params.kinds) };
	}
	watchSlots(params, ctx) {
		const self = this;
		const signal = this.watchSignal(ctx.signal);
		return this.trackWatcher({ async *[Symbol.asyncIterator]() {
			await self.ensureTrackReady(params.session_id, signal);
			yield* self.engine.watchSlots(params.session_id, params.kinds, signal);
		} });
	}
	async getSlot(params, ctx) {
		const maxTurns = params.max_turns ?? DEFAULT_MAX_TURNS;
		if (!Number.isInteger(maxTurns) || maxTurns <= 0) throw new AapError("invalid_argument", "max_turns must be a positive integer");
		await this.ensureTrackReady(params.session_id, ctx.signal);
		if (params.slot_id.startsWith(JOB_SLOT_PREFIX)) {
			const jobMeta = this.jobSlots.get(jobSlotKey(params.session_id, params.slot_id));
			if (jobMeta?.live) this.drainJobOutput(jobMeta);
			return this.engine.getSlotSnapshot(params.session_id, params.slot_id, maxTurns);
		}
		const subTrack = await this.ensureSubagentTrackReady(params.session_id, params.slot_id, maxTurns);
		if (subTrack && this.engine.getTurns(params.session_id, params.slot_id).length < maxTurns && subTrack.hasMoreHistory) await subTrack.ensureHistoryBefore(void 0, maxTurns);
		const snap = this.engine.getSlotSnapshot(params.session_id, params.slot_id, maxTurns);
		if (snap.kind === "timeline" && subTrack) return {
			...snap,
			has_more: snap.has_more || subTrack.hasMoreHistory
		};
		return snap;
	}
	watchSlot(params, ctx) {
		const self = this;
		const maxTurns = params.max_turns ?? DEFAULT_MAX_TURNS;
		const signal = this.watchSignal(ctx.signal);
		return this.trackWatcher({ async *[Symbol.asyncIterator]() {
			await self.ensureTrackReady(params.session_id, signal);
			if (params.slot_id.startsWith(JOB_SLOT_PREFIX)) {
				const jobMeta = self.jobSlots.get(jobSlotKey(params.session_id, params.slot_id));
				if (jobMeta) {
					jobMeta.watchers++;
					if (jobMeta.live) self.drainJobOutput(jobMeta);
				}
				try {
					yield* self.engine.watchSlot(params.session_id, params.slot_id, maxTurns, signal);
				} finally {
					if (jobMeta) {
						jobMeta.watchers = Math.max(0, jobMeta.watchers - 1);
						if (jobMeta.watchers === 0 && jobMeta.flushTimer) {
							clearTimeout(jobMeta.flushTimer);
							jobMeta.flushTimer = void 0;
						}
					}
				}
				return;
			}
			const subTrack = await self.ensureSubagentTrackReady(params.session_id, params.slot_id, maxTurns);
			if (subTrack && self.engine.getTurns(params.session_id, params.slot_id).length < maxTurns && subTrack.hasMoreHistory) await subTrack.ensureHistoryBefore(void 0, maxTurns);
			for await (const ev of self.engine.watchSlot(params.session_id, params.slot_id, maxTurns, signal)) if (ev.type === "slot_snapshot" && ev.snapshot.kind === "timeline" && subTrack) yield {
				type: "slot_snapshot",
				snapshot: {
					...ev.snapshot,
					has_more: ev.snapshot.has_more || subTrack.hasMoreHistory
				}
			};
			else yield ev;
		} });
	}
	assertAgent(agent) {
		if (agent !== void 0 && agent !== "dsh") throw new AapError("not_found", `Agent '${agent}' not found`);
	}
	agentRef() {
		return {
			id: "dsh",
			title: DSH_AGENT_TITLE,
			...this.options.runtimeVersion ? { version: this.options.runtimeVersion } : {}
		};
	}
	syncAgentDescriptor(hasModel = true) {
		const descriptor = {
			id: "dsh",
			title: DSH_AGENT_TITLE,
			...this.options.runtimeVersion ? { version: this.options.runtimeVersion } : {},
			protocol_version: "0.1",
			status: hasModel ? "ready" : "unauthenticated",
			auth: {
				status: hasModel ? "authenticated" : "unauthenticated",
				methods: hasModel ? [] : [{
					id: "dsh-settings",
					kind: "external_cli",
					label: "在 DeepSeek Harness 中配置模型凭据",
					command_hint: "打开 DeepSeek Harness → 设置 → 模型 配置提供商凭据"
				}]
			},
			capabilities: buildAgentCapabilities(hasModel),
			ext: {
				...this.options.bridgeVersion ? { "dsh/bridge_version": this.options.bridgeVersion } : {},
				"dsh/interactions_approvals": this.hub.available.approvals,
				"dsh/interactions_questions": this.hub.available.questions
			}
		};
		this.engine.upsertAgent(descriptor);
	}
	async refreshAgentDescriptor() {
		const catalog = await this.host.catalog();
		const hasModel = Boolean(this.host.defaultModel() || catalog?.groups.some((g) => g.models.length > 0));
		this.syncAgentDescriptor(hasModel);
	}
	hasImageAttachments() {
		return (this.host.ctx.get("attachments")?.imageLimits?.mediaTypes ?? []).length > 0;
	}
	async modelAcceptsImage(route, signal) {
		if (!route || !this.hasImageAttachments()) return false;
		return (await this.host.imageInput(route, signal ?? AbortSignal.timeout(5e3)))?.accepted === true;
	}
	async doCreateSession(params, ctx) {
		const cwd = params.cwd ? resolve(params.cwd) : process.cwd();
		if (!isAbsolute(cwd)) throw new AapError("invalid_argument", "cwd must be an absolute path");
		const workspace = await this.host.workspaces.create(cwd);
		const preset = (typeof params.selections?.[OPTION.preset] === "string" ? params.selections[OPTION.preset] : void 0) ?? await this.host.initialPreset();
		const sessionId = (await this.host.controller.create({
			workspaceId: workspace.id,
			...preset ? { agentPreset: preset } : {}
		})).sessionId;
		if (params.title?.trim() && this.host.canRename) await this.host.rename(sessionId, params.title.trim()).catch(() => void 0);
		await this.ensureTrackReady(sessionId, ctx.signal);
		if (params.selections) {
			const rest = {};
			for (const [k, v] of Object.entries(params.selections)) if (k !== OPTION.preset) rest[k] = v;
			if (Object.keys(rest).length > 0) await this.setSelections({
				session_id: sessionId,
				values: rest
			}, ctx);
		}
		let sendResult;
		if (params.initial_send) sendResult = await this.send({
			session_id: sessionId,
			client_msg_id: params.initial_send.client_msg_id,
			parts: params.initial_send.parts,
			...params.initial_send.command ? { command: params.initial_send.command } : {},
			delivery: "auto"
		}, ctx);
		return {
			session: this.engine.getSession(sessionId),
			...sendResult ? { send_result: sendResult } : {}
		};
	}
	async syncSessionListFromDsh(signal) {
		const [{ items }, catalog] = await Promise.all([this.host.controller.list({}, callSignal(signal)), this.host.catalog()]);
		const archived = this.host.workspaces.archivedSessionIds;
		const wsIds = workspaceSessionIds(this.host.workspaces);
		const liveIds = /* @__PURE__ */ new Set();
		for (const item of items) {
			if (!listableSession(item, archived, wsIds)) continue;
			liveIds.add(item.sessionId);
			await this.upsertSessionFromSummary(item, catalog, signal);
		}
		for (const existing of this.engine.listSessions({ agent: "dsh" })) if (!liveIds.has(existing.id) && (archived.includes(existing.id) || !wsIds.has(existing.id))) this.removeSession(existing.id);
	}
	async upsertSessionFromSummary(summary, catalog, signal) {
		const id = summary.sessionId;
		const now = isoInstant(summary.updatedAt);
		const rawTitle = summary.projections?.values.title;
		const title = typeof rawTitle === "string" && rawTitle ? rawTitle : "新对话";
		const status = summary.running ? "running" : "idle";
		const projectedUsage = parseContextPressureProjection(record(summary.projections?.values).contextPressure);
		if (this.engine.hasSession(id)) return this.engine.updateSession(id, (current) => {
			const usage = projectedUsage ? mergeUsageSummary(current.usage, projectedUsage) : current.usage;
			return {
				...current,
				title: title !== "新对话" ? title : current.title,
				...summary.cwd ? { cwd: summary.cwd } : {},
				status: current.pending_interaction_count && current.pending_interaction_count > 0 ? "waiting_interaction" : status,
				updated_at: now,
				...usage ? { usage } : {}
			};
		});
		const locale = this.host.locale();
		const model = this.host.defaultModel() ?? catalog?.default;
		const modelAcceptsImage = await this.modelAcceptsImage(model, signal);
		const permissionChoices = this.host.permissionChoices(locale);
		const defaultPermission = this.host.defaultPermission() ?? permissionChoices[0]?.id;
		const selections = buildSelections({
			locale,
			catalog,
			model,
			...permissionChoices.length && defaultPermission ? { permission: {
				choices: permissionChoices,
				current: defaultPermission
			} } : {}
		});
		const initialUsage = projectedUsage ? mergeUsageSummary(void 0, projectedUsage) : void 0;
		const session = {
			id,
			agent: this.agentRef(),
			native_session_id: id,
			title,
			...summary.cwd ? { cwd: summary.cwd } : {},
			status,
			turn_count: 0,
			pending_interaction_count: 0,
			created_at: now,
			updated_at: now,
			capabilities: buildSessionCapabilities({
				status,
				canRename: this.host.canRename,
				hasAttachments: this.hasImageAttachments(),
				modelAcceptsImage,
				hasFileUpload: Boolean(this.host.ctx.get("fileUploads"))
			}),
			selections,
			commands: [],
			actions: [],
			...initialUsage ? { usage: initialUsage } : {}
		};
		return this.engine.registerSession(session, {
			epoch: "epoch_1",
			load: { state: "loading" }
		});
	}
	async ensureSessionRegistered(sessionId, signal) {
		if (this.engine.hasSession(sessionId)) return;
		const { items } = await this.host.controller.list({}, callSignal(signal));
		const archived = this.host.workspaces.archivedSessionIds;
		const wsIds = workspaceSessionIds(this.host.workspaces);
		const found = items.find((item) => item.sessionId === sessionId && listableSession(item, archived, wsIds));
		if (!found) throw new AapError("not_found", `Session '${sessionId}' not found`);
		const catalog = await this.host.catalog();
		await this.upsertSessionFromSummary(found, catalog, signal);
	}
	async ensureTrackReady(sessionId, signal, minTurns) {
		if (!this.engine.hasSession(sessionId)) {
			const { items } = await this.host.controller.list({}, callSignal(signal));
			const archived = this.host.workspaces.archivedSessionIds;
			const wsIds = workspaceSessionIds(this.host.workspaces);
			const found = items.find((item) => item.sessionId === sessionId && item.origin !== "subagent" && item.origin !== "side" && item.parentSessionId === void 0 && !archived.includes(item.sessionId) && wsIds.has(item.sessionId));
			if (!found) throw new AapError("not_found", `Session '${sessionId}' not found`);
			const catalog = await this.host.catalog();
			await this.upsertSessionFromSummary(found, catalog, signal);
		}
		let track = this.tracks.get(sessionId);
		if (!track) {
			track = new DshSessionTrack(sessionId, this.host, this.engine, this.log, {
				refreshSessionMeta: (id) => this.refreshSessionMeta(id),
				isStreamOptimizationEnabled: () => this.streamOptimizationEnabled,
				onTodosUpdated: (id, entries) => this.handleTodosUpdated(id, entries),
				onPlanUpdated: (id, plan) => this.handlePlanUpdated(id, plan),
				onSubagentsDiscovered: (id, entries) => this.handleSubagentsDiscovered(id, entries),
				onSubagentToolLinked: (id, link) => this.handleSubagentToolLinked(id, link),
				onHistoricalJobsDiscovered: (id, jobs) => this.handleHistoricalJobsDiscovered(id, jobs),
				onSessionDeleted: (id) => this.removeSession(id)
			});
			this.tracks.set(sessionId, track);
			this.options.onActivityChanged?.();
		}
		await track.ensureReady(minTurns);
		this.ensureJobsSubscribed();
		this.syncSessionJobs(sessionId);
		this.syncSubagentDescendants(sessionId, signal);
		if (this.hub.redeliverIfWaiting(sessionId) && this.engine.getInteractions(sessionId).length === 0) {
			const deadline = Date.now() + 400;
			while (Date.now() < deadline && this.engine.getInteractions(sessionId).length === 0 && this.hub.hasWaiting(sessionId)) await new Promise((resolve) => setTimeout(resolve, 15));
		}
		await this.refreshSessionMeta(sessionId);
		return track;
	}
	async readProjections(sessionId) {
		try {
			return record((await this.host.controller.projections({ sessionId }, NEVER_ABORTED))?.values);
		} catch (error) {
			this.log.debug("agent-bridge/aap: session projections unavailable", error);
			return {};
		}
	}
	async currentSessionModel(sessionId, catalog, projValues) {
		const modelSel = record((projValues ?? await this.readProjections(sessionId)).modelSelection);
		const next = record(modelSel.next);
		const lastUsed = record(modelSel.lastUsed);
		const picked = typeof next.provider === "string" && typeof next.model === "string" ? next : typeof lastUsed.provider === "string" && typeof lastUsed.model === "string" ? lastUsed : void 0;
		if (picked) return {
			provider: picked.provider,
			model: picked.model,
			...typeof picked.reasoningEffort === "string" ? { reasoningEffort: picked.reasoningEffort } : {}
		};
		return this.host.defaultModel() ?? catalog?.default;
	}
	async refreshSessionMeta(sessionId) {
		if (!this.engine.hasSession(sessionId)) return;
		const current = this.engine.getSession(sessionId);
		const live = this.host.live(sessionId);
		const locale = this.host.locale();
		const [catalog, presetChoices, hostCommands, projValues] = await Promise.all([
			this.host.catalog(),
			this.host.presetChoices(locale),
			this.host.commands(live, current.cwd ?? process.cwd()),
			this.readProjections(sessionId)
		]);
		const model = await this.currentSessionModel(sessionId, catalog, projValues);
		const permissionChoices = this.host.permissionChoices(locale);
		const projectedPermission = record(projValues.permissions).currentValue;
		const currentPermission = this.host.currentPermission(live) ?? (typeof projectedPermission === "string" && projectedPermission ? projectedPermission : void 0) ?? this.host.defaultPermission() ?? permissionChoices[0]?.id;
		const planService = live ? this.host.planMode(live) : void 0;
		const teamService = this.host.agentTeams();
		const sessionPreset = live ? this.host.ctx.get("agentPresets")?.presetForSession(live.session) ?? void 0 : void 0;
		const projectedPreset = typeof projValues.agentPreset === "string" && projValues.agentPreset ? projValues.agentPreset : void 0;
		const currentPreset = sessionPreset ?? projectedPreset ?? this.host.defaultPreset() ?? presetChoices[0]?.id;
		const projectedTeam = record(projValues.agentTeam).enabled;
		const teamActive = live && teamService ? teamService.isEnabled(live) : typeof projectedTeam === "boolean" ? projectedTeam : false;
		const hasTurns = this.engine.getTurns(sessionId).length > 0;
		const selectionState = {
			locale,
			catalog,
			model,
			...permissionChoices.length && currentPermission ? { permission: {
				choices: permissionChoices,
				current: currentPermission
			} } : {},
			...presetChoices.length && currentPreset ? { preset: {
				choices: presetChoices,
				current: currentPreset,
				locked: hasTurns
			} } : {},
			...planService && live ? { plan: { active: planService.get(live).active } } : {},
			...teamService ? { team: { active: teamActive } } : {}
		};
		const modelAcceptsImage = await this.modelAcceptsImage(model);
		const capabilities = buildSessionCapabilities({
			status: current.status,
			canRename: this.host.canRename,
			hasAttachments: this.hasImageAttachments(),
			modelAcceptsImage,
			hasFileUpload: Boolean(this.host.ctx.get("fileUploads"))
		});
		const projPressure = parseContextPressureProjection(projValues.contextPressure);
		const liveUsage = this.host.usage?.(sessionId, void 0);
		const catalogItem = catalogEntry(catalog, model);
		const rawCatalogWindow = record(record(catalogItem).context).contextWindow ?? record(catalogItem).contextWindow;
		const catalogWindow = typeof rawCatalogWindow === "number" && Number.isFinite(rawCatalogWindow) && rawCatalogWindow > 0 ? rawCatalogWindow : void 0;
		const contextUsed = liveUsage?.used ?? projPressure?.used;
		let contextSize = liveUsage?.size ?? projPressure?.size ?? catalogWindow;
		if (contextSize === void 0 && model) contextSize = await this.host.modelContextWindow?.(model);
		this.engine.updateSession(sessionId, (latest) => {
			const usage = mergeUsageSummary(latest.usage, {
				used: contextUsed,
				size: contextSize
			});
			return {
				...latest,
				capabilities,
				selections: buildSelections(selectionState),
				commands: buildCommands(hostCommands),
				...usage ? { usage } : {}
			};
		});
	}
	async sendToSlot(params, ctx) {
		await this.ensureTrackReady(params.session_id, ctx.signal);
		const meta = this.subagentSlots.get(params.slot_id);
		if (!meta || meta.rootSessionId !== params.session_id) {
			if (params.slot_id === TODO_SLOT_ID || params.slot_id === PLAN_SLOT_ID || params.slot_id.startsWith(JOB_SLOT_PREFIX)) throw new AapError("unsupported_capability", `Slot '${params.slot_id}' does not accept messages`);
			throw new AapError("not_found", `Slot '${params.slot_id}' not found in session '${params.session_id}'`);
		}
		if (meta.mode !== "continuable") throw new AapError("unsupported_capability", `Subagent slot '${params.slot_id}' (${meta.mode}) does not accept direct messages`);
		const subagents = this.host.ctx.get("subagents");
		if (!subagents) throw new AapError("unsupported_capability", "DSH subagent runtime is unavailable");
		const dedupKey = `slot:${params.slot_id}:${params.client_msg_id}`;
		const inflightKey = `${params.session_id}\0${dedupKey}`;
		const existingInFlight = this.sendInFlight.get(inflightKey);
		if (existingInFlight) return existingInFlight;
		const task = this.engine.deduplicateSend(params.session_id, dedupKey, async () => {
			const catalog = await this.host.catalog();
			const currentModel = await this.currentSessionModel(params.slot_id, catalog);
			const signal = callSignal(ctx.signal);
			const dshParts = await convertPartsToDsh(params.parts, params.command, {
				host: this.host,
				sessionId: params.slot_id,
				model: currentModel,
				signal
			});
			const content = dshParts.filter((p) => p.type !== "file");
			if (content.length !== dshParts.length) throw new AapError("unsupported_capability", "DSH subagent direct prompts do not accept uploaded file receipts");
			const running = this.host.live(params.slot_id)?.status === "running" || meta.status === "running" || meta.status === "waiting_interaction";
			if (params.delivery === "steer" && !running) throw new AapError("unsupported_capability", "Cannot steer a subagent slot when no turn is running");
			const mode = params.delivery === "steer" ? "steer" : "queue";
			let receipt;
			try {
				receipt = await subagents.prompt({
					requestId: params.client_msg_id,
					childSessionId: params.slot_id,
					delivery: mode,
					content
				}, signal);
			} catch (error) {
				const code = record(error).code;
				const msg = hostMessage(error);
				if (code === "subagent/not-resumable" || code === "subagent/delivery-unavailable") throw new AapError("unsupported_capability", msg);
				if (code === "subagent/attachment-invalid" || code === "gateway/bad-request") throw new AapError("invalid_argument", msg);
				throw new AapError("internal", msg);
			}
			if (mode === "steer") {
				const projected = meta.track?.recordOptimisticUserMessage(params.client_msg_id, params.parts, params.command, true);
				return {
					outcome: "steered",
					turn_id: projected?.turnId ?? meta.track?.activeTurnId() ?? "turn:1",
					item_id: projected?.itemId ?? `user:cmsg:${params.client_msg_id}`
				};
			}
			if (running) return {
				outcome: "queued",
				queue_id: receipt.messageId
			};
			meta.status = "running";
			this.upsertSubagentSlotSummary(meta);
			const projected = meta.track?.recordOptimisticUserMessage(params.client_msg_id, params.parts, params.command, false);
			return {
				outcome: "started",
				turn_id: projected?.turnId ?? "turn:1",
				item_id: projected?.itemId ?? `user:cmsg:${params.client_msg_id}`
			};
		});
		this.sendInFlight.set(inflightKey, task);
		try {
			return await task;
		} finally {
			if (this.sendInFlight.get(inflightKey) === task) this.sendInFlight.delete(inflightKey);
		}
	}
	handleTodosUpdated(sessionId, entries) {
		if (!this.engine.hasSession(sessionId)) return;
		if (entries.length === 0) {
			this.engine.deleteSlot(sessionId, TODO_SLOT_ID);
			return;
		}
		const completed = entries.filter((e) => e.status === "completed").length;
		const inProgress = entries.some((e) => e.status === "in_progress");
		const status = completed === entries.length ? "completed" : inProgress ? "running" : "ready";
		this.engine.upsertChecklistSlot(sessionId, {
			id: TODO_SLOT_ID,
			kind: "checklist",
			role: "todo",
			title: "任务清单",
			status,
			summary: `${completed}/${entries.length} 已完成`,
			updated_at: (/* @__PURE__ */ new Date()).toISOString()
		}, entries);
	}
	handlePlanUpdated(sessionId, plan) {
		if (!this.engine.hasSession(sessionId)) return;
		this.engine.upsertDocumentSlot(sessionId, {
			id: PLAN_SLOT_ID,
			kind: "document",
			role: "plan",
			title: plan.title,
			status: plan.status,
			...plan.turnId ? { parent_turn_id: plan.turnId } : {},
			...plan.itemId ? { parent_item_id: plan.itemId } : {},
			updated_at: (/* @__PURE__ */ new Date()).toISOString()
		}, "text/markdown", plan.content);
	}
	async handleLocaleUpdated() {
		if (this.closed) return;
		await this.refreshAgentDescriptor().catch(() => void 0);
		for (const sessionId of [...this.tracks.keys()]) {
			if (this.closed) break;
			await this.refreshSessionMeta(sessionId).catch(() => void 0);
		}
		const fallbackTitle = selectionLabels(this.host.locale()).subagentFallback;
		for (const meta of this.subagentSlots.values()) if (!meta.label && !meta.name) {
			meta.title = fallbackTitle;
			this.upsertSubagentSlotSummary(meta);
		}
		for (const jobMeta of this.jobSlots.values()) this.upsertJobLogSlot(jobMeta);
	}
	resolveRootForParent(directParentSessionId) {
		if (this.tracks.has(directParentSessionId) && this.engine.hasSession(directParentSessionId)) return {
			rootSessionId: directParentSessionId,
			depth: 1
		};
		const visited = /* @__PURE__ */ new Set([directParentSessionId]);
		let cursor = directParentSessionId;
		let depth = 1;
		while (cursor) {
			const sub = this.subagentSlots.get(cursor);
			if (sub) {
				if (this.tracks.has(sub.rootSessionId) && this.engine.hasSession(sub.rootSessionId)) return {
					rootSessionId: sub.rootSessionId,
					depth: sub.depth + depth
				};
				return;
			}
			const live = this.host.live(cursor);
			const nextParent = live?.session.header.origin === "subagent" ? live.session.header.parentSession : void 0;
			if (!nextParent || visited.has(nextParent)) break;
			visited.add(nextParent);
			depth++;
			if (this.tracks.has(nextParent) && this.engine.hasSession(nextParent)) return {
				rootSessionId: nextParent,
				depth
			};
			cursor = nextParent;
		}
	}
	claimedSubagentParentItems(rootSessionId, excludeChildId) {
		const claimed = /* @__PURE__ */ new Set();
		const ids = this.sessionSubagentIds.get(rootSessionId);
		if (!ids) return claimed;
		for (const childId of ids) {
			if (childId === excludeChildId) continue;
			const itemId = this.subagentSlots.get(childId)?.parentItemId;
			if (itemId) claimed.add(itemId);
		}
		return claimed;
	}
	attachSubagentToolLink(meta) {
		if (meta.depth !== 1) return false;
		const track = this.tracks.get(meta.rootSessionId);
		if (!track) return false;
		const claimed = this.claimedSubagentParentItems(meta.rootSessionId, meta.childSessionId);
		const found = track.projector.resolveSubagentToolLink({
			id: meta.childSessionId,
			name: meta.name,
			label: meta.label
		}, claimed);
		if (!found) return false;
		if (meta.parentTurnId === found.turnId && meta.parentItemId === found.itemId) return false;
		meta.parentTurnId = found.turnId;
		meta.parentItemId = found.itemId;
		return true;
	}
	handleSubagentToolLinked(sessionId, _link) {
		const ids = this.sessionSubagentIds.get(sessionId);
		if (!ids) return;
		for (const childId of ids) {
			const meta = this.subagentSlots.get(childId);
			if (!meta || meta.depth !== 1) continue;
			if (this.attachSubagentToolLink(meta)) this.upsertSubagentSlotSummary(meta);
		}
	}
	async syncSubagentDescendants(rootSessionId, signal) {
		if (this.closed || !this.engine.hasSession(rootSessionId)) return;
		const descendants = await this.host.listSubagentDescendants(rootSessionId, signal);
		if (this.closed || !this.engine.hasSession(rootSessionId) || descendants.length === 0) return;
		const fallbackTitle = selectionLabels(this.host.locale()).subagentFallback;
		for (const row of descendants) {
			const existing = this.subagentSlots.get(row.id);
			const live = this.host.live(row.id);
			const label = row.label ?? existing?.label;
			const name = row.name ?? existing?.name;
			const title = label ?? name ?? existing?.title ?? fallbackTitle;
			const status = existing?.status === "waiting_interaction" ? "waiting_interaction" : row.activity === "running" || live?.status === "running" ? "running" : existing?.status ?? "completed";
			const meta = existing ?? {
				rootSessionId,
				directParentSessionId: row.parentId,
				childSessionId: row.id,
				depth: row.depth,
				mode: row.mode,
				title,
				status
			};
			meta.depth = row.depth;
			meta.mode = row.mode !== "unknown" ? row.mode : meta.mode;
			if (label) meta.label = label;
			if (name) meta.name = name;
			if (row.path) meta.path = row.path;
			meta.title = title;
			meta.status = status;
			this.attachSubagentToolLink(meta);
			this.registerSubagentMeta(meta);
			if (status === "running") this.hub.redeliverIfWaiting(row.id);
		}
	}
	handleSubagentsDiscovered(directParentSessionId, entries) {
		const resolved = this.resolveRootForParent(directParentSessionId);
		if (!resolved) return;
		const { rootSessionId, depth } = resolved;
		const fallbackTitle = selectionLabels(this.host.locale()).subagentFallback;
		for (const entry of entries) {
			const live = this.host.live(entry.id);
			const existing = this.subagentSlots.get(entry.id);
			const label = entry.label ?? existing?.label;
			const name = entry.name ?? existing?.name;
			const title = label ?? name ?? existing?.title ?? fallbackTitle;
			const status = existing?.status ?? (live?.status === "running" ? "running" : "completed");
			const meta = existing ?? {
				rootSessionId,
				directParentSessionId,
				childSessionId: entry.id,
				depth,
				mode: entry.mode,
				title,
				status
			};
			meta.mode = entry.mode;
			meta.depth = depth;
			if (label) meta.label = label;
			if (name) meta.name = name;
			meta.title = title;
			this.attachSubagentToolLink(meta);
			this.registerSubagentMeta(meta);
			if (live?.status === "running") this.hub.redeliverIfWaiting(entry.id);
		}
	}
	handleSubagentStart(info) {
		const resolved = this.resolveRootForParent(info.parentSessionId);
		if (!resolved) return;
		const { rootSessionId, depth } = resolved;
		const existing = this.subagentSlots.get(info.id);
		const live = this.host.live(info.id);
		const mode = existing?.mode && existing.mode !== "unknown" ? existing.mode : info.local ? "continuable" : "external";
		const fallbackTitle = selectionLabels(this.host.locale()).subagentFallback;
		const meta = existing ?? {
			rootSessionId,
			directParentSessionId: info.parentSessionId,
			childSessionId: info.id,
			depth,
			mode,
			title: fallbackTitle,
			status: "running"
		};
		if (meta.mode === "unknown" && info.local) meta.mode = "continuable";
		meta.status = "running";
		this.attachSubagentToolLink(meta);
		this.registerSubagentMeta(meta);
		if (live) this.hub.redeliverIfWaiting(info.id);
	}
	handleSubagentEnd(info) {
		const meta = this.subagentSlots.get(info.id);
		if (!meta || !this.engine.hasSession(meta.rootSessionId)) return;
		meta.status = subagentStopReasonToStatus(info.stopReason);
		this.upsertSubagentSlotSummary(meta);
	}
	registerSubagentMeta(meta) {
		this.subagentSlots.set(meta.childSessionId, meta);
		let set = this.sessionSubagentIds.get(meta.rootSessionId);
		if (!set) {
			set = /* @__PURE__ */ new Set();
			this.sessionSubagentIds.set(meta.rootSessionId, set);
		}
		set.add(meta.childSessionId);
		this.upsertSubagentSlotSummary(meta);
	}
	upsertSubagentSlotSummary(meta) {
		if (!this.engine.hasSession(meta.rootSessionId)) return;
		const running = meta.status === "running" || meta.status === "waiting_interaction";
		const continuable = meta.mode === "continuable";
		const summaryParts = [];
		if (meta.depth > 1 && meta.path) summaryParts.push(meta.path);
		else if (meta.name && meta.name !== meta.title) summaryParts.push(meta.name);
		if (meta.mode === "external") summaryParts.push("external");
		const summaryText = summaryParts.length > 0 ? summaryParts.join(" · ") : void 0;
		const summary = {
			id: meta.childSessionId,
			kind: "timeline",
			role: "subagent",
			title: meta.title,
			status: meta.status,
			...summaryText ? { summary: summaryText } : {},
			...meta.parentTurnId ? { parent_turn_id: meta.parentTurnId } : {},
			...meta.parentItemId ? { parent_item_id: meta.parentItemId } : {},
			capabilities: {
				interrupt: cap(true, running, running ? void 0 : "slot_not_running"),
				send: continuable ? cap(true, !running, running ? "turn_running" : void 0) : cap(false),
				steer: continuable ? cap(true, running, running ? void 0 : "no_active_turn") : cap(false)
			},
			updated_at: (/* @__PURE__ */ new Date()).toISOString(),
			ext: {
				"dsh/subagent_mode": meta.mode,
				...meta.name ? { "dsh/subagent_name": meta.name } : {},
				...meta.depth > 1 ? {
					"dsh/parent_slot_id": meta.directParentSessionId,
					"dsh/subagent_depth": meta.depth
				} : {}
			}
		};
		this.engine.upsertTimelineSlot(meta.rootSessionId, summary, { epoch: "epoch_1" });
	}
	async ensureSubagentTrackReady(parentSessionId, slotId, minTurns) {
		const meta = this.subagentSlots.get(slotId);
		if (!meta || meta.rootSessionId !== parentSessionId) return void 0;
		if (meta.mode === "external") return void 0;
		if (!meta.track) {
			const localMode = meta.mode === "one-shot" || meta.mode === "continuable" ? meta.mode : "unknown";
			meta.track = new DshSubagentTrack(meta.rootSessionId, meta.directParentSessionId, slotId, localMode, this.host, this.engine, this.log, {
				isStreamOptimizationEnabled: () => this.streamOptimizationEnabled,
				onStatusChanged: (childId, nextStatus) => {
					const current = this.subagentSlots.get(childId);
					if (!current) return;
					current.status = nextStatus;
					this.upsertSubagentSlotSummary(current);
				},
				onSubagentsDiscovered: (childParentId, entries) => {
					this.handleSubagentsDiscovered(childParentId, entries);
				}
			});
		}
		await meta.track.ensureReady(minTurns);
		return meta.track;
	}
	ensureJobsSubscribed() {
		if (this.closed) return;
		const jobs = this.host.jobs();
		if (!jobs || jobs === this.subscribedJobs) return;
		this.jobsUnsubscribe?.();
		this.subscribedJobs = jobs;
		try {
			this.jobsUnsubscribe = jobs.events.subscribe({ owners: "all" }, (event) => {
				if (!this.closed) this.handleJobEvent(event);
			});
		} catch (error) {
			this.subscribedJobs = void 0;
			this.log.debug("agent-bridge/aap: background job event subscription unavailable", error);
		}
	}
	syncSessionJobs(sessionId) {
		if (this.closed || !this.engine.hasSession(sessionId)) return;
		const jobs = this.host.jobs();
		if (!jobs) return;
		let visible;
		try {
			visible = jobs.list(sessionId);
		} catch {
			return;
		}
		const visibleSlotIds = /* @__PURE__ */ new Set();
		for (const view of visible) {
			const sId = jobSlotId(view.id);
			visibleSlotIds.add(sId);
			this.upsertLiveJob(sessionId, view, false);
		}
		const existingIds = this.sessionJobSlotIds.get(sessionId);
		if (existingIds) for (const sId of [...existingIds]) {
			if (visibleSlotIds.has(sId)) continue;
			if (this.jobSlots.get(jobSlotKey(sessionId, sId))?.live) this.removeJobSlot(sessionId, sId);
		}
	}
	handleHistoricalJobsDiscovered(sessionId, jobs) {
		if (this.closed || !this.engine.hasSession(sessionId)) return;
		for (const job of jobs) {
			const sId = jobSlotId(job.jobId);
			const key = jobSlotKey(sessionId, sId);
			const existing = this.jobSlots.get(key);
			if (existing?.live) {
				if (!existing.parentTurnId && job.turnId) existing.parentTurnId = job.turnId;
				if (!existing.parentItemId && job.itemId) existing.parentItemId = job.itemId;
				this.upsertJobLogSlot(existing);
				continue;
			}
			const view = {
				id: job.jobId,
				kind: job.kind,
				label: job.label,
				owner: sessionId,
				status: job.status === "running" || job.status === "stopping" ? "completed" : job.status,
				...job.detail !== void 0 ? { detail: job.detail } : {},
				...job.exitCode !== void 0 ? { exitCode: job.exitCode } : {},
				startedAt: job.startedAt,
				...job.finishedAt !== void 0 ? { finishedAt: job.finishedAt } : {},
				output: {
					total: 0,
					earliest: 0
				}
			};
			const meta = existing ?? {
				sessionId,
				jobId: job.jobId,
				slotId: sId,
				live: false,
				view,
				cursor: 0,
				text: job.detail ?? "",
				truncated: false,
				watchers: 0,
				cooldownUntil: 0
			};
			meta.view = view;
			if (job.turnId) meta.parentTurnId = job.turnId;
			if (job.itemId) meta.parentItemId = job.itemId;
			if (!meta.text && job.detail) meta.text = job.detail;
			this.registerJobMeta(meta);
			this.upsertJobLogSlot(meta);
		}
	}
	targetSessionsForJobOwner(owner) {
		if (owner) return this.tracks.has(owner) && this.engine.hasSession(owner) ? [owner] : [];
		const out = [];
		for (const sid of this.tracks.keys()) if (this.engine.hasSession(sid)) out.push(sid);
		return out;
	}
	handleJobEvent(event) {
		if (event.type === "output") {
			const sId = jobSlotId(event.id);
			for (const sessionId of this.targetSessionsForJobOwner(event.owner)) {
				const meta = this.jobSlots.get(jobSlotKey(sessionId, sId));
				if (meta?.live && meta.watchers > 0) this.scheduleJobOutputFlush(meta);
			}
			return;
		}
		const sId = jobSlotId(event.job.id);
		const targets = this.targetSessionsForJobOwner(event.job.owner);
		if (event.type === "removed") {
			for (const sessionId of targets) this.removeJobSlot(sessionId, sId);
			return;
		}
		for (const sessionId of targets) this.upsertLiveJob(sessionId, event.job, event.type === "settled");
	}
	upsertLiveJob(sessionId, view, settled) {
		if (!this.engine.hasSession(sessionId)) return;
		const sId = jobSlotId(view.id);
		const key = jobSlotKey(sessionId, sId);
		let meta = this.jobSlots.get(key);
		if (!meta) {
			const toolLink = this.tracks.get(sessionId)?.projector.findJobToolCall(view.id);
			meta = {
				sessionId,
				jobId: view.id,
				slotId: sId,
				live: true,
				view,
				...toolLink ? {
					parentTurnId: toolLink.turnId,
					parentItemId: toolLink.itemId
				} : {},
				cursor: view.output.earliest,
				text: "",
				truncated: view.output.earliest > 0,
				watchers: 0,
				cooldownUntil: 0
			};
			this.registerJobMeta(meta);
		} else {
			meta.live = true;
			meta.view = view;
			if (!meta.parentItemId) {
				const toolLink = this.tracks.get(sessionId)?.projector.findJobToolCall(view.id);
				if (toolLink) {
					meta.parentTurnId = toolLink.turnId;
					meta.parentItemId = toolLink.itemId;
				}
			}
		}
		if (settled && (meta.watchers > 0 || meta.cursor > 0 || meta.text.length > 0)) {
			if (meta.flushTimer) {
				clearTimeout(meta.flushTimer);
				meta.flushTimer = void 0;
			}
			meta.cooldownUntil = 0;
			this.drainJobOutput(meta);
			return;
		}
		this.upsertJobLogSlot(meta);
	}
	registerJobMeta(meta) {
		this.jobSlots.set(jobSlotKey(meta.sessionId, meta.slotId), meta);
		let set = this.sessionJobSlotIds.get(meta.sessionId);
		if (!set) {
			set = /* @__PURE__ */ new Set();
			this.sessionJobSlotIds.set(meta.sessionId, set);
		}
		set.add(meta.slotId);
	}
	removeJobSlot(sessionId, slotId) {
		const key = jobSlotKey(sessionId, slotId);
		const meta = this.jobSlots.get(key);
		if (meta?.flushTimer) {
			clearTimeout(meta.flushTimer);
			meta.flushTimer = void 0;
		}
		this.jobSlots.delete(key);
		this.sessionJobSlotIds.get(sessionId)?.delete(slotId);
		if (this.engine.hasSession(sessionId)) this.engine.deleteSlot(sessionId, slotId);
	}
	scheduleJobOutputFlush(meta) {
		const now = performance.now();
		if (!meta.flushTimer && now >= meta.cooldownUntil) {
			this.drainJobOutput(meta);
			meta.cooldownUntil = performance.now() + adaptiveStreamFlushMs(meta.text.length, {
				optimized: this.streamOptimizationEnabled,
				unoptimizedIntervalMs: 100
			});
			return;
		}
		if (meta.flushTimer) return;
		this.armJobOutputFlushTimer(meta, Math.max(1, Math.ceil(meta.cooldownUntil - now)));
	}
	armJobOutputFlushTimer(meta, delayMs) {
		meta.flushTimer = setTimeout(() => {
			meta.flushTimer = void 0;
			if (this.closed || !meta.live || meta.watchers === 0) return;
			const remaining = meta.cooldownUntil - performance.now();
			if (remaining > 1) {
				this.armJobOutputFlushTimer(meta, Math.ceil(remaining));
				return;
			}
			this.drainJobOutput(meta);
			meta.cooldownUntil = performance.now() + adaptiveStreamFlushMs(meta.text.length, {
				optimized: this.streamOptimizationEnabled,
				unoptimizedIntervalMs: 100
			});
		}, delayMs);
		meta.flushTimer.unref?.();
	}
	drainJobOutput(meta) {
		if (!meta.live) return;
		const jobs = this.host.jobs();
		if (!jobs) return;
		try {
			const read = jobs.readAt(meta.jobId, meta.cursor, meta.sessionId);
			if (read.chunks.length > 0 || read.lossy) {
				const next = appendBoundedLogChunks(meta.text, meta.lastChannel, meta.truncated, read.chunks, read.lossy);
				meta.text = next.text;
				meta.lastChannel = next.lastChannel;
				meta.truncated = next.truncated;
			}
			meta.cursor = read.next;
			try {
				meta.view = jobs.get(meta.jobId, meta.sessionId);
			} catch {}
		} catch {}
		this.upsertJobLogSlot(meta);
	}
	upsertJobLogSlot(meta) {
		if (!this.engine.hasSession(meta.sessionId)) return;
		const labels = selectionLabels(this.host.locale());
		const view = meta.view;
		const status = jobStatusToSlotStatus(view.status);
		const canInterrupt = meta.live && view.status === "running";
		const interruptReason = !meta.live ? "slot_not_running" : view.status === "stopping" ? "slot_stopping" : canInterrupt ? void 0 : "slot_not_running";
		const summaryText = view.status === "stopping" ? labels.stopping : view.progress || view.detail || void 0;
		const summary = {
			id: meta.slotId,
			kind: "log",
			role: jobKindToSlotRole(view.kind),
			title: view.label || labels.backgroundTaskFallback,
			status,
			...summaryText ? { summary: summaryText } : {},
			...meta.parentTurnId ? { parent_turn_id: meta.parentTurnId } : {},
			...meta.parentItemId ? { parent_item_id: meta.parentItemId } : {},
			capabilities: { interrupt: meta.live ? cap(true, canInterrupt, interruptReason) : cap(false) },
			updated_at: isoInstant(view.finishedAt ?? view.startedAt),
			ext: {
				"dsh/job_id": view.id,
				"dsh/job_kind": view.kind,
				"dsh/job_status": view.status,
				...view.detail ? { "dsh/job_detail": view.detail } : {}
			}
		};
		this.engine.upsertLogSlot(meta.sessionId, summary, meta.text, {
			...meta.truncated ? { truncated: true } : {},
			...view.exitCode !== void 0 ? { exit_code: view.exitCode } : {}
		});
	}
	resolveInteractionTarget(agentId) {
		if (this.tracks.has(agentId) && this.engine.hasSession(agentId)) return { sessionId: agentId };
		const existingSub = this.subagentSlots.get(agentId);
		if (existingSub && this.tracks.has(existingSub.rootSessionId) && this.engine.hasSession(existingSub.rootSessionId)) return {
			sessionId: existingSub.rootSessionId,
			slotId: agentId
		};
		const live = this.host.live(agentId);
		const directParentId = live?.session.header.origin === "subagent" ? live.session.header.parentSession : void 0;
		if (directParentId) {
			const resolved = this.resolveRootForParent(directParentId);
			if (resolved) {
				const meta = {
					rootSessionId: resolved.rootSessionId,
					directParentSessionId: directParentId,
					childSessionId: agentId,
					depth: resolved.depth,
					mode: "unknown",
					title: selectionLabels(this.host.locale()).subagentFallback,
					status: "running"
				};
				this.registerSubagentMeta(meta);
				return {
					sessionId: resolved.rootSessionId,
					slotId: agentId
				};
			}
		}
	}
	handleInteractionOpened(event) {
		const target = this.resolveInteractionTarget(event.agentId);
		if (!target) return;
		if (this.pendingInteractions.has(event.eventId)) return;
		const subMeta = target.slotId ? this.subagentSlots.get(target.slotId) : void 0;
		const track = this.tracks.get(target.sessionId);
		const meta = {
			...target.slotId ? { slotId: target.slotId } : {},
			turnId: subMeta?.track?.activeTurnId() ?? track?.activeTurnId()
		};
		const mapped = event.kind === "approval" && event.approval ? approvalToInteraction(event.approval, meta) : event.kind === "question" && event.question ? questionToInteraction(event.question, meta) : void 0;
		if (!mapped) return;
		let interaction = mapped.interaction;
		if (!interaction.slot_id && interaction.role === "plan_review") {
			const rawQuestions = event.question?.questions;
			const firstDetail = Array.isArray(rawQuestions) ? record(rawQuestions[0]).detail : void 0;
			if (typeof firstDetail === "string" && firstDetail.trim()) this.handlePlanUpdated(target.sessionId, {
				title: firstMarkdownHeading(firstDetail) ?? "执行计划",
				content: firstDetail,
				status: "ready",
				...meta.turnId ? { turnId: meta.turnId } : {}
			});
			if (this.engine.getSnapshot(target.sessionId, 1).slots.some((s) => s.id === PLAN_SLOT_ID)) interaction = {
				...interaction,
				slot_id: PLAN_SLOT_ID
			};
		}
		this.pendingInteractions.set(event.eventId, {
			sessionId: target.sessionId,
			event,
			resolve: mapped.resolve
		});
		try {
			this.engine.putInteraction(target.sessionId, interaction);
			this.refreshSessionMeta(target.sessionId);
		} catch (error) {
			this.pendingInteractions.delete(event.eventId);
			this.log.debug("agent-bridge/aap: failed to project pending interaction", error);
		}
	}
	handleInteractionClosed(eventId) {
		const entry = this.pendingInteractions.get(eventId);
		if (!entry) return;
		this.pendingInteractions.delete(eventId);
		if (!this.engine.hasSession(entry.sessionId)) return;
		if (this.engine.getInteraction(entry.sessionId, eventId)) try {
			this.engine.closeInteraction(entry.sessionId, eventId);
			this.refreshSessionMeta(entry.sessionId);
		} catch (error) {
			this.log.debug("agent-bridge/aap: failed to close interaction", error);
		}
	}
	findDshQueueId(sessionId, clientMsgId) {
		const live = this.host.live(sessionId);
		if (live) for (const msg of live.inbox.nextTurn) {
			const source = record(msg.source);
			if (source.kind === "user" && source.rpcId === clientMsgId && typeof msg.id === "string" && msg.id) return msg.id;
		}
		return this.engine.getQueued(sessionId).find((q) => q.client_msg_id === clientMsgId)?.id;
	}
	findQueuedMessage(sessionId, queueId) {
		const inEngine = this.engine.getQueued(sessionId).find((q) => q.id === queueId);
		if (inEngine) return inEngine;
		const live = this.host.live(sessionId);
		if (!live) return void 0;
		const msg = live.inbox.nextTurn.find((m) => m.id === queueId);
		if (msg && record(msg.source).kind === "user") {
			const source = record(msg.source);
			const cmsg = typeof source.rpcId === "string" && source.rpcId ? source.rpcId : void 0;
			return {
				id: msg.id,
				...cmsg ? { client_msg_id: cmsg } : {},
				parts: msg.content.filter((b) => b.type === "text").map((b) => ({
					type: "text",
					text: b.text
				})),
				created_at: (/* @__PURE__ */ new Date()).toISOString()
			};
		}
	}
	removeSession(sessionId) {
		for (const [id, entry] of this.pendingInteractions.entries()) if (entry.sessionId === sessionId) this.pendingInteractions.delete(id);
		const childIds = this.sessionSubagentIds.get(sessionId);
		if (childIds) {
			for (const childId of childIds) {
				this.subagentSlots.get(childId)?.track?.close();
				this.subagentSlots.delete(childId);
			}
			this.sessionSubagentIds.delete(sessionId);
		}
		const jobIds = this.sessionJobSlotIds.get(sessionId);
		if (jobIds) {
			for (const sId of jobIds) {
				const key = jobSlotKey(sessionId, sId);
				const meta = this.jobSlots.get(key);
				if (meta?.flushTimer) clearTimeout(meta.flushTimer);
				this.jobSlots.delete(key);
			}
			this.sessionJobSlotIds.delete(sessionId);
		}
		const track = this.tracks.get(sessionId);
		if (track) {
			track.close();
			this.tracks.delete(sessionId);
			this.options.onActivityChanged?.();
		}
		if (this.engine.hasSession(sessionId)) this.engine.deleteSession(sessionId);
	}
	ensureControlLoop() {
		if (this.controlStarted || this.closed) return;
		this.controlStarted = true;
		(async () => {
			try {
				const stream = this.host.controller.control(this.controlAbort.signal);
				for await (const frame of stream) {
					if (this.controlAbort.signal.aborted) break;
					if (frame.type === "projection") {
						const sessionId = frame.sessionId;
						if (!this.engine.hasSession(sessionId)) {
							await this.syncSessionListFromDsh(this.controlAbort.signal).catch(() => void 0);
							continue;
						}
						for (const change of frame.changes) if (change.key === "title" && typeof change.val === "string" && change.val) {
							const title = change.val;
							this.engine.updateSession(sessionId, (current) => ({
								...current,
								title
							}));
						} else if (change.key === "contextPressure") {
							const pressure = parseContextPressureProjection(change.val);
							if (pressure) this.engine.updateSession(sessionId, (current) => {
								const usage = mergeUsageSummary(current.usage, pressure);
								return usage ? {
									...current,
									usage
								} : current;
							});
						}
					}
				}
			} catch (error) {
				if (!this.controlAbort.signal.aborted) {
					this.log.debug("agent-bridge/aap: session control stream ended", error);
					this.controlStarted = false;
				}
			}
		})();
	}
};
// src/aap/local-router.ts
/**
* Embedded `meshcall-router` host for the DSH Agent Bridge plugin.
*
* - Listens strictly on `127.0.0.1` (port `0` = ephemeral by default).
* - Writes a `0600` auth file atomically with two 256-bit API keys (`mk_...`) and NO `anonymous` user:
*   - `server`: allowed only to register the configured service names under `instanceId`.
*   - `client`: allowed only to call those services and `meshcall.router.v1.Registry/*` (never register).
* - Connects a server `Mesh`, mounts the AAP (`aap.v1.Agents`, `aap.v1.Sessions`) and ACP (`aa.dsh.bridge.v1.Acp`)
*   services, and tears down cleanly in reverse order on `close()`.
*/
const REGISTRY_CALL_PATTERN = "meshcall.router.v1.Registry/*";
/**
* Generates an API key matching `meshcall-router new-api-key <id>` format:
* `mk_<id>_<64-hex>` with its SHA-256 hex digest for the router auth file.
*/
function generateApiKey(id) {
	if (!id || /[_:\r\n\s]/u.test(id)) throw new Error(`Invalid API key id "${id}": must be non-empty without "_", ":" or whitespace`);
	const key = `mk_${id}_${randomBytes(32).toString("hex")}`;
	return {
		id,
		key,
		keyHash: createHash("sha256").update(key, "utf8").digest("hex")
	};
}
async function writeAtomicAuthFile(filePath, content) {
	const dir = dirname(filePath);
	await mkdir(dir, {
		recursive: true,
		mode: 448
	});
	if (process.platform !== "win32") await chmod(dir, 448);
	const tmp = join(dir, `.${basename(filePath)}.${randomUUID()}.tmp`);
	try {
		await writeFile(tmp, content, {
			mode: 384,
			flag: "wx"
		});
		if (process.platform !== "win32") await chmod(tmp, 384);
		await rename(tmp, filePath);
	} catch (error) {
		await rm(tmp, { force: true }).catch(() => void 0);
		throw error;
	}
}
async function startBridgeLocalRouter(options) {
	const host = options.host ?? "127.0.0.1";
	const port = options.port ?? 0;
	const serverKey = generateApiKey("server");
	const clientKey = generateApiKey("client");
	const serviceNames = [...new Set(options.serviceNames)];
	const authDoc = { api_keys: [{
		id: serverKey.id,
		key_hash: serverKey.keyHash,
		roles: ["server"],
		register: serviceNames,
		instance_ids: [options.instanceId]
	}, {
		id: clientKey.id,
		key_hash: clientKey.keyHash,
		roles: ["client"],
		call: [...serviceNames.map((name) => `${name}/*`), REGISTRY_CALL_PATTERN]
	}] };
	await writeAtomicAuthFile(options.authFilePath, `${JSON.stringify(authDoc, null, 2)}\n`);
	let router;
	let serverMesh;
	let runningServer;
	let portFallbackReason;
	try {
		const binaryPath = findRouterBinary(options.binaryPath);
		try {
			router = await LocalRouter.start({
				host,
				port,
				authFile: options.authFilePath,
				binaryPath
			});
		} catch (error) {
			if (port <= 0) throw error;
			portFallbackReason = error instanceof Error ? error.message : String(error);
			options.logger?.warning(`agent-bridge: configured router port ${port} unavailable (${portFallbackReason}); falling back to ephemeral port 0`);
			router = await LocalRouter.start({
				host,
				port: 0,
				authFile: options.authFilePath,
				binaryPath
			});
		}
		serverMesh = new Mesh(new Router(router.url), {
			token: serverKey.key,
			peerId: `dsh-agent-bridge-host-${options.instanceId.slice(0, 8)}`,
			...options.logger ? { logger: options.logger } : {}
		});
		serverMesh.mount(...options.services, {
			instanceId: options.instanceId,
			accessLog: false,
			...options.logger ? { logger: options.logger } : {}
		});
		runningServer = await serverMesh.startServing({
			instanceId: options.instanceId,
			accessLog: false,
			...options.logger ? { logger: options.logger } : {}
		});
	} catch (error) {
		await runningServer?.close({ drain: false }).catch(() => void 0);
		await serverMesh?.close().catch(() => void 0);
		await router?.close().catch(() => void 0);
		await rm(options.authFilePath, { force: true }).catch(() => void 0);
		throw error;
	}
	let closed = false;
	const activeRouter = router;
	const activeMesh = serverMesh;
	const activeServer = runningServer;
	return {
		host,
		port: activeRouter.boundPort,
		requestedPort: port,
		...portFallbackReason ? { portFallbackReason } : {},
		url: activeRouter.url,
		httpUrl: activeRouter.httpUrl,
		pid: activeRouter.pid,
		instanceId: options.instanceId,
		clientToken: clientKey.key,
		authFilePath: options.authFilePath,
		async close() {
			if (closed) return;
			closed = true;
			await activeServer.close({ drain: false }).catch(() => void 0);
			await activeMesh.close().catch(() => void 0);
			await activeRouter.close().catch(() => void 0);
			await rm(options.authFilePath, { force: true }).catch(() => void 0);
		}
	};
}
// src/acp/convert.ts
/** Largest text a single tool card or chunk carries; the rest is summarized. */
const MAX_TEXT = 2e5;
/** Structured raw output is for programs, and stays small: the card content carries the full text. */
const MAX_RAW = 2e4;
function clip(text, max = MAX_TEXT) {
	return clipText$1(text, max, "zh");
}
/** A prompt the bridge refuses before anything reaches DSH. */
var PromptError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "PromptError";
	}
};
function leaf(uri) {
	return uriLeafName(uri, uri);
}
/** `file://` links read as their local path; anything else keeps its URI. */
function displayUri(uri) {
	return displayFileUri(uri);
}
function imagePart(data, mimeType, uri) {
	const mediaType = imageMediaType(mimeType);
	if (!mediaType) throw new PromptError(`不支持的图片类型：${mimeType ?? "未知"}，只支持 PNG、JPEG、WebP、GIF。`);
	if (!isBase64(data)) throw new PromptError("图片数据必须是标准 base64。");
	return {
		type: "image",
		mediaType,
		data,
		...uri ? { name: leaf(uri) } : {}
	};
}
/**
* ACP prompt blocks → DSH prompt parts. Adjacent text is joined, resource links
* become markdown links, embedded text resources become tagged context, and
* embedded binary resources that are not images become uploads; audio is refused.
*/
function promptParts(blocks) {
	const parts = [];
	let text = "";
	const flush = () => {
		if (text) {
			parts.push({
				type: "text",
				text
			});
			text = "";
		}
	};
	for (const block of blocks) switch (block.type) {
		case "text":
			text += block.text;
			break;
		case "image":
			flush();
			parts.push(imagePart(block.data, block.mimeType, block.uri));
			break;
		case "resource_link":
			text += `[${block.title || block.name}](${displayUri(block.uri)})`;
			break;
		case "resource": {
			const resource = block.resource;
			if ("text" in resource && typeof resource.text === "string") {
				const type = resource.mimeType ? ` mimeType="${resource.mimeType}"` : "";
				text += `\n<context uri="${displayUri(resource.uri)}"${type}>\n${resource.text}\n</context>\n`;
			} else if ("blob" in resource && imageMediaType(resource.mimeType)) {
				flush();
				parts.push(imagePart(resource.blob, resource.mimeType, resource.uri));
			} else if ("blob" in resource && typeof resource.blob === "string") {
				if (!isBase64(resource.blob)) throw new PromptError("文件数据必须是标准 base64。");
				flush();
				const name = resource.uri ? leaf(resource.uri) : "";
				parts.push({
					type: "upload",
					data: resource.blob,
					...name ? { name } : {}
				});
			} else throw new PromptError("不支持这种嵌入资源，请改为文件链接。");
			break;
		}
		case "audio": throw new PromptError("DSH 不支持音频输入。");
		default: throw new PromptError(`不支持的输入内容：${block.type}`);
	}
	flush();
	if (!parts.some((part) => part.type !== "text" || part.text.trim())) throw new PromptError("消息不能为空。");
	return parts;
}
/** The slash command a prompt starts with, when its first block is text. */
function slashCommand(blocks) {
	if (blocks[0]?.type !== "text") return void 0;
	const line = blocks.filter((block) => block.type === "text").map((block) => block.text).join("").trim();
	const match = /^\/([A-Za-z0-9][\w:.-]*)(?=\s|$)/u.exec(line);
	return match ? {
		name: match[1],
		line
	} : void 0;
}
/** DSH turn end → ACP stop reason, or the failure the prompt must report. */
function stopReason(reason, cancelRequested) {
	const value = record(reason);
	switch (value.kind) {
		case "completed": return { stopReason: cancelRequested ? "cancelled" : "end_turn" };
		case "max-tokens": return { stopReason: "max_tokens" };
		case "interrupted": return { stopReason: "cancelled" };
		case "aborted": return { stopReason: record(value.reason).kind === "hook" && !cancelRequested ? "end_turn" : "cancelled" };
		case "error": return cancelRequested ? { stopReason: "cancelled" } : { error: `DSH 这一轮执行失败：${turnError(value)}` };
		default: return { stopReason: cancelRequested ? "cancelled" : "end_turn" };
	}
}
function turnError(reason) {
	const error = record(reason.error);
	return typeof error.message === "string" && error.message ? error.message : typeof error.code === "string" ? error.code : "模型请求失败";
}
function turnEnd(reason) {
	const value = record(reason);
	const kind = typeof value.kind === "string" ? value.kind : "unknown";
	const outcome = stopReason(reason, false);
	return {
		stopReason: "stopReason" in outcome ? outcome.stopReason : "end_turn",
		reason: {
			kind,
			...kind === "error" ? { message: turnError(value) } : {}
		}
	};
}
/**
* A turn boundary on the ordered update stream: ACP reports a turn's end only by answering the prompt that
* started it, so clients learn nothing of turns DSH Desktop, other clients or subagent results start. The
* shape is the `turnEvent` of the Agents Anywhere DSH bridge contract (3.0 §7), which readers of either share.
*/
function turnBoundary(event) {
	return {
		sessionUpdate: "session_info_update",
		_meta: { dsh: { turnEvent: event } }
	};
}
/** Token counts of one turn, summed over its assistant messages. */
function addUsage(total, usage) {
	const value = record(usage);
	if (typeof value.inputTokens !== "number" || typeof value.outputTokens !== "number") return total;
	const sum = (a, b) => (a ?? 0) + (typeof b === "number" ? b : 0);
	return {
		inputTokens: sum(total?.inputTokens, value.inputTokens),
		outputTokens: sum(total?.outputTokens, value.outputTokens),
		totalTokens: sum(total?.totalTokens, typeof value.totalTokens === "number" ? value.totalTokens : value.inputTokens + value.outputTokens),
		...value.reasoningTokens !== void 0 || total?.thoughtTokens != null ? { thoughtTokens: sum(total?.thoughtTokens, value.reasoningTokens) } : {},
		...value.cacheReadTokens !== void 0 || total?.cachedReadTokens != null ? { cachedReadTokens: sum(total?.cachedReadTokens, value.cacheReadTokens) } : {},
		...value.cacheWriteTokens !== void 0 || total?.cachedWriteTokens != null ? { cachedWriteTokens: sum(total?.cachedWriteTokens, value.cacheWriteTokens) } : {}
	};
}
const KINDS = [
	"read",
	"edit",
	"delete",
	"move",
	"search",
	"execute",
	"think",
	"fetch",
	"switch_mode",
	"other"
];
/** Fallback when no presenter is visible, for example while replaying a cold session. */
function toolKind(name) {
	if ([
		"bash",
		"pwsh",
		"terminal_open",
		"terminal_send"
	].includes(name)) return "execute";
	if ([
		"read",
		"job_output",
		"terminal_read"
	].includes(name)) return "read";
	if ([
		"write",
		"edit",
		"apply_patch",
		"str_replace_editor"
	].includes(name)) return "edit";
	if ([
		"glob",
		"grep",
		"session_search",
		"session_event_search"
	].includes(name)) return "search";
	if (["web_fetch", "web_search"].includes(name)) return "fetch";
	if (["todo_write"].includes(name)) return "think";
	return "other";
}
/** DSH model-facing content → ACP content; images need bytes and are passed in resolved. */
function textContent(text) {
	return {
		type: "content",
		content: {
			type: "text",
			text: clip(text)
		}
	};
}
function locations(value) {
	return value?.length ? value.map((location) => ({
		path: location.path,
		...location.line ? { line: location.line } : {}
	})) : void 0;
}
function diffs(value) {
	return value.map((diff) => ({
		type: "diff",
		path: diff.path,
		oldText: diff.oldText,
		newText: diff.newText
	}));
}
/** The card a `tool/call` opens, from the tool's own presentation when available. */
function toolCallUpdate(callId, name, args, view) {
	const base = {
		sessionUpdate: "tool_call",
		toolCallId: callId,
		name,
		status: "in_progress"
	};
	if (!view) return {
		...base,
		title: name,
		kind: toolKind(name),
		rawInput: args
	};
	switch (view.card) {
		case "diff": {
			const where = locations(view.locations);
			return {
				...base,
				title: view.title,
				kind: "edit",
				rawInput: args,
				content: diffs(view.diffs),
				...where ? { locations: where } : {}
			};
		}
		case "terminal": return {
			...base,
			title: view.title,
			kind: "execute",
			rawInput: args,
			...view.description ? { content: [textContent(view.description)] } : {}
		};
		default: {
			const where = locations(view.locations);
			const content = blockText(view.content);
			return {
				...base,
				title: view.title,
				kind: view.kind && KINDS.includes(view.kind) ? view.kind : toolKind(name),
				rawInput: view.rawInput ?? args,
				...content ? { content: [textContent(content)] } : {},
				...where ? { locations: where } : {}
			};
		}
	}
}
function fence(text, language = "") {
	return safeCodeFence(text, language);
}
/**
* The update a `tool/result` closes the card with. `images` holds the result's
* images already converted for ACP, in content order.
*/
function toolResultUpdate(callId, failed, resultContent, view, images = []) {
	const base = {
		sessionUpdate: "tool_call_update",
		toolCallId: callId,
		status: failed ? "failed" : "completed"
	};
	const plain = blockText(resultContent);
	if (!view || failed) return {
		...base,
		content: [...plain ? [textContent(plain)] : [], ...images]
	};
	switch (view.card) {
		case "diff": return {
			...base,
			content: diffs(view.diffs)
		};
		case "terminal": {
			const output = view.output ?? plain;
			const exit = view.exitCode !== void 0 ? `退出码 ${view.exitCode}` : view.signal ? `信号 ${view.signal}` : "";
			return {
				...base,
				content: [textContent(`${output ? fence(clip(output)) : ""}${output && exit ? "\n" : ""}${exit}`)],
				rawOutput: {
					output: clip(output, MAX_RAW),
					...view.exitCode !== void 0 ? { exitCode: view.exitCode } : {},
					...view.signal ? { signal: view.signal } : {}
				}
			};
		}
		case "search": return {
			...base,
			content: [textContent(formatSearchResultView(view))]
		};
		case "read": {
			const body = view.lines.map((line) => line.text).join("\n");
			return {
				...base,
				content: [textContent(fence(clip(body), view.lang ?? "")), ...images],
				locations: [{
					path: view.path,
					line: view.offset
				}]
			};
		}
		case "web": {
			const text = view.kind === "search" ? [view.answer ?? "", ...view.sources.map((source) => `- [${source.title ?? source.url}](${source.url})${source.snippet ? `：${source.snippet}` : ""}`)].filter(Boolean).join("\n") : `${view.url}（HTTP ${view.statusCode}）${view.truncated ? "，内容已截断" : ""}`;
			return {
				...base,
				content: [textContent(text)]
			};
		}
		default: {
			const content = blockText(view.content) || plain;
			return {
				...base,
				content: [...content ? [textContent(content)] : [], ...images]
			};
		}
	}
}
/**
* DSH `ask_user_question` questions as permission-request options, which every
* ACP client shows, for clients without form elicitation. Undefined when any
* question allows several choices or a typed answer, which only a form can
* collect. Option kinds follow the intent: an approval grants or refuses, a
* plan review approves; any other choice counts as a selection.
*/
function questionChoices(raw) {
	if (!Array.isArray(raw) || !raw.length) return void 0;
	const questions = [];
	for (const item of raw) {
		const value = record(item);
		const options = Array.isArray(value.options) ? value.options.map(record) : [];
		if (typeof value.id !== "string" || !value.id || typeof value.question !== "string" || value.multiSelect === true || !options.length || options.some((option) => typeof option.label !== "string" || !option.label)) return void 0;
		const intent = record(value.intent);
		const review = intent.kind === "plan-review", approval = intent.kind === "approval";
		const header = typeof value.header === "string" && value.header ? value.header : void 0;
		const title = review ? PLAN_REVIEW_TITLE : (approval ? localizedText(record(intent.display).question) : void 0) ?? (header ? `${header}：${value.question}` : value.question);
		const detail = typeof value.detail === "string" && value.detail ? value.detail : void 0;
		questions.push({
			id: value.id,
			title,
			...detail ? { detail } : {},
			options: options.map((option, index) => {
				const label = option.label;
				const kind = approval ? label === intent.always ? "allow_always" : label === intent.reject ? "reject_once" : "allow_once" : review && label !== intent.approve ? "reject_once" : "allow_once";
				const description = typeof option.description === "string" && option.description ? option.description : void 0;
				const name = review ? label === intent.approve ? "批准计划" : label === "Keep planning" ? "继续规划" : label : description ? `${label}（${description}）` : label;
				return {
					optionId: `option-${index}`,
					name,
					kind,
					label
				};
			})
		});
	}
	return questions;
}
const CUSTOM_SUFFIX = "__custom";
/** DSH `ask_user_question` questions → an ACP form elicitation; undefined for shapes it cannot express. */
function questionForm(raw) {
	if (!Array.isArray(raw) || !raw.length) return void 0;
	const questions = [];
	const ids = /* @__PURE__ */ new Set();
	for (const item of raw) {
		const value = record(item);
		if (typeof value.id !== "string" || !value.id || ids.has(value.id) || typeof value.question !== "string") return void 0;
		ids.add(value.id);
		const options = [];
		for (const option of Array.isArray(value.options) ? value.options : []) {
			const entry = record(option);
			if (typeof entry.label !== "string" || !entry.label) return void 0;
			options.push({
				label: entry.label,
				...typeof entry.description === "string" && entry.description ? { description: entry.description } : {}
			});
		}
		const intent = record(value.intent);
		questions.push({
			id: value.id,
			question: value.question,
			options,
			multiSelect: value.multiSelect === true,
			fixed: intent.kind === "approval",
			...typeof value.header === "string" && value.header ? { header: value.header } : {},
			...typeof value.detail === "string" && value.detail ? { detail: value.detail } : {}
		});
	}
	const keys = new Set(questions.map((question) => question.id));
	const custom = /* @__PURE__ */ new Map();
	const properties = {};
	const required = [];
	questions.forEach((question, index) => {
		const title = question.header ?? `问题 ${index + 1}`;
		const description = question.detail ? `${question.question}\n\n${question.detail}` : question.question;
		const choices = question.options.map((option) => ({
			const: option.label,
			title: option.description ? `${option.label}（${option.description}）` : option.label
		}));
		if (!question.options.length) {
			properties[question.id] = {
				type: "string",
				title,
				description
			};
			required.push(question.id);
			return;
		}
		properties[question.id] = question.multiSelect ? {
			type: "array",
			title,
			description,
			items: { anyOf: choices }
		} : {
			type: "string",
			title,
			description,
			oneOf: choices
		};
		if (question.fixed) {
			required.push(question.id);
			return;
		}
		let key = `${question.id}${CUSTOM_SUFFIX}`;
		while (keys.has(key)) key = `${key}_`;
		keys.add(key);
		custom.set(question.id, key);
		properties[key] = {
			type: "string",
			title: `${title}：其他回答`,
			description: question.multiSelect ? "没有合适的选项时在这里填写，会和所选项一起提交。" : "没有合适的选项时在这里填写，会代替所选项。"
		};
	});
	return {
		message: questions.map((question) => [
			question.header,
			question.question,
			question.detail
		].filter(Boolean).join("\n\n")).join("\n\n———\n\n"),
		schema: {
			type: "object",
			properties,
			required
		},
		answer(content) {
			const answers = [];
			for (const question of questions) {
				const value = content[question.id];
				if (!question.options.length) {
					const text = typeof value === "string" ? value.trim() : "";
					if (!text) return void 0;
					answers.push({
						id: question.id,
						selected: [],
						custom: text
					});
					continue;
				}
				const labels = new Set(question.options.map((option) => option.label));
				const picked = (Array.isArray(value) ? value : value === void 0 || value === null || value === "" ? [] : [value]).filter((label) => typeof label === "string" && labels.has(label));
				const key = custom.get(question.id);
				const extra = key && typeof content[key] === "string" ? content[key].trim() : "";
				if (!picked.length && !extra) return void 0;
				if (!question.multiSelect && extra) answers.push({
					id: question.id,
					selected: [],
					custom: extra
				});
				else if (!question.multiSelect) answers.push({
					id: question.id,
					selected: picked.slice(0, 1)
				});
				else answers.push({
					id: question.id,
					selected: [...new Set(picked)],
					...extra ? { custom: extra } : {}
				});
			}
			return { answers };
		}
	};
}
// src/acp/options.ts
function choice(item) {
	return {
		value: item.id,
		name: item.name,
		...item.description ? { description: item.description } : {}
	};
}
function modelOptions(catalog, current) {
	const routable = new Set(catalog?.routableProviders ?? []);
	const groups = (catalog?.groups ?? []).filter((group) => !routable.size || routable.has(group.id)).map((group) => ({
		group: group.id,
		name: group.name,
		options: group.models.map((model) => ({
			value: modelValue({
				provider: group.id,
				model: model.id
			}),
			name: model.name,
			...model.description ? { description: model.description } : {}
		}))
	})).filter((group) => group.options.length);
	if (current && !groups.some((group) => group.options.some((option) => option.value === modelValue(current)))) groups.push({
		group: current.provider,
		name: current.provider,
		options: [{
			value: modelValue(current),
			name: current.model
		}]
	});
	return groups.length === 1 ? groups[0].options : groups;
}
function configOptions(state) {
	const locale = state.locale ?? "zh";
	const labels = selectionLabels(locale);
	const options = [];
	const model = state.model ?? state.catalog?.default;
	if (model) {
		options.push({
			id: OPTION.model,
			name: labels.model,
			category: "model",
			type: "select",
			currentValue: modelValue(model),
			options: modelOptions(state.catalog, model)
		});
		const entry = catalogEntry(state.catalog, model);
		const reasoning = entry?.reasoning;
		const visibleEfforts = visibleReasoningEfforts(model.provider, entry);
		if (visibleEfforts.length) {
			const efforts = visibleEfforts.map((effort) => choice({
				id: effort.id,
				name: effort.name,
				...effort.description ? { description: effort.description } : {}
			}));
			const current = model.reasoningEffort ?? reasoning?.defaultEffort ?? "default";
			const list = reasoning?.defaultEffort ? efforts : [{
				value: DEFAULT_EFFORT,
				name: labels.effortDefault
			}, ...efforts];
			if (!list.some((option) => option.value === current)) {
				const raw = reasoning?.efforts.find((effort) => effort.id === current);
				list.push(raw ? choice({
					id: raw.id,
					name: raw.name,
					...raw.description ? { description: raw.description } : {}
				}) : {
					value: current,
					name: current
				});
			}
			options.push({
				id: OPTION.effort,
				name: labels.effort,
				category: "thought_level",
				type: "select",
				currentValue: current,
				options: list
			});
		}
	}
	if (state.permission?.choices.length) {
		const list = state.permission.choices.map(choice);
		if (!list.some((option) => option.value === state.permission.current)) list.push(choice(localizePermissionPreset(state.permission.current, void 0, void 0, locale)));
		options.push({
			id: OPTION.permission,
			name: labels.permission,
			category: "mode",
			type: "select",
			currentValue: state.permission.current,
			options: list
		});
	}
	if (state.preset?.choices.length) options.push({
		id: OPTION.preset,
		name: labels.preset,
		description: labels.presetLockedReason,
		type: "select",
		currentValue: state.preset.current,
		options: state.preset.choices.map(choice)
	});
	if (state.plan) options.push(switchOption(OPTION.plan, labels.plan, void 0, state.plan, labels));
	if (state.team) options.push(switchOption(OPTION.team, labels.team, labels.teamDescription, state.team, labels));
	return options;
}
function switchOption(id, name, description, state, labels) {
	return state.booleanOptions ? {
		id,
		name,
		...description ? { description } : {},
		type: "boolean",
		currentValue: state.active
	} : {
		id,
		name,
		...description ? { description } : {},
		type: "select",
		currentValue: state.active ? "on" : "off",
		options: [{
			value: "off",
			name: labels.off
		}, {
			value: "on",
			name: labels.on
		}]
	};
}
// src/acp/session.ts
/**
* One ACP session on one connection: a DSH session followed through the
* Session Controller, its events projected to ACP updates, and at most one
* prompt in flight. DSH stays the owner: Desktop, Web and other ACP clients can
* use the same session at the same time.
*/
const CANCELLED = { response: { stopReason: "cancelled" } };
function inboxOf(value) {
	const inbox = record(value);
	const turn = inbox["next-turn"], step = inbox["next-step"];
	if (!Array.isArray(turn) || !Array.isArray(step)) return void 0;
	return {
		"next-turn": turn.map(record),
		"next-step": step.map(record)
	};
}
/** Messages a `session/load` replays; older history is summarized in one line. */
const LOAD_MESSAGES = 1e3;
/** Token deltas are batched this long, so the client gets ~25 updates per second at most. */
const DELTA_MS = 40;
const CONFIG_EVENTS = /^(?:model\/selection|permission\/preset|agent-preset\/selected|plan\/|team\/mode)/u;
const MAX_CALLS = 256;
/** How long an approval waits for the card of its tool call before it describes the call itself. */
const CARD_WAIT_MS = 2e3;
/** Updates waiting for a client that does not read; beyond this the connection is closed. */
const MAX_BACKLOG = 2e4;
/** A queued message DSH will not take any more: the turn ahead of it stopped, and DSH waits for new input. */
const STALLED = "上一轮没有正常结束，DSH 不会接着处理排队的消息，这条消息没有发送，请重新发送。";
/** Steering input remembered so DSH's record of it is not echoed back; DSH may discard steering it never runs. */
const MAX_STEERED = 64;
function invalid(message) {
	return RequestError.invalidParams(void 0, message);
}
function internal(message) {
	return RequestError.internalError(void 0, message);
}
function closedError() {
	return invalid("这个会话已关闭。");
}
/** DSH did not take a message: input it cannot take is the client's to change, anything else is a DSH failure. */
function refused(error) {
	const message = hostMessage(error);
	const code = record(error).code;
	if (code === "gateway/bad-request") return invalid(message);
	if (code === "session/attachment-invalid") return invalid(`DSH 没有接收这条消息：${message}`);
	return internal(`DSH 没有接收这条消息：${message}`);
}
/** Compaction rewrites history with `replace` surface operations; those are not conversation. */
function replaced(event) {
	return record(event.surfaceOp).op === "replace";
}
async function samePath$1(a, b) {
	if (a === b) return true;
	try {
		return await realpath(a) === await realpath(b);
	} catch {
		return false;
	}
}
var AcpSession = class AcpSession {
	id;
	cwd;
	host;
	hub;
	client;
	log;
	existing;
	mcp;
	dshId;
	state;
	pending;
	materializing;
	created = false;
	follow;
	output = Promise.resolve();
	backlog = 0;
	overloadReported = false;
	/** This client's prompts in the order they were sent: one may run, the others wait in the DSH queue. */
	inflights = [];
	/** Admissions in send order, so DSH queues the messages in the order the client sent them. */
	admissions = Promise.resolve();
	stallTimer;
	/** The last event the follow stream delivered and this session handled. */
	seen = -1;
	seenWaiters = /* @__PURE__ */ new Set();
	inbox;
	turn;
	/**
	* The boundary of the turn that just started, held until the turn's first update: DSH opens a turn before
	* it takes the queued message, and the response to this client's earlier prompt must go out first.
	*/
	turnStart;
	/** Request IDs of this client's steering, whose `user/message` it shows already. */
	steered = /* @__PURE__ */ new Set();
	attempt;
	streamed = /* @__PURE__ */ new Map();
	delta;
	deltaTimer;
	calls = /* @__PURE__ */ new Map();
	/** Approvals waiting for the card of their tool call, by call ID. */
	cardWaiters = /* @__PURE__ */ new Map();
	lastConfig = "";
	/** The plan entries the client was last sent; `[]` while it shows no plan. */
	lastPlan = "[]";
	lastCommands = "";
	refreshTimer;
	questionNoticeSent = false;
	/** Withdraws this session's open permission requests and forms when it closes. */
	interactions = new AbortController();
	/** The Agent this client's MCP servers are mounted in, and their release. */
	mcpAgent;
	mcpRelease;
	mcpMounting = Promise.resolve();
	constructor(id, cwd, host, hub, client, log, existing, mcp, pending) {
		this.id = id;
		this.cwd = cwd;
		this.host = host;
		this.hub = hub;
		this.client = client;
		this.log = log;
		this.existing = existing;
		this.mcp = mcp;
		this.dshId = id;
		this.state = "pending";
		this.pending = {
			model: pending?.model,
			modelChosen: false,
			permission: pending?.permission,
			preset: pending?.preset,
			team: void 0
		};
	}
	/** A new conversation: DSH creates the session with the first prompt, so idle threads cost nothing. */
	static create(host, hub, client, log, options) {
		return new AcpSession(randomUUID(), options.cwd, host, hub, client, log, false, options.mcp ?? [], options);
	}
	/** An existing DSH session; `open` starts following it. The caller can close it while it opens. */
	static existing(host, hub, client, log, id, cwd, mcp = []) {
		return new AcpSession(id, cwd, host, hub, client, log, true, mcp);
	}
	/** Follow the session from now on; `replay` sends its history first. The client's MCP servers are mounted before it returns. */
	async open(replay) {
		if (this.host.workspaces.archivedSessionIds.includes(this.id)) throw invalid("这个会话已在 DSH 中归档。");
		await this.attach(replay ? "replay" : "fold", this.cwd);
		await this.mountMcp();
	}
	get closed() {
		return this.state === "closed";
	}
	get workingDirectory() {
		return this.cwd;
	}
	/** A client may name a new session before sending its first prompt. */
	async prepareTitle() {
		if (this.closed) throw closedError();
		await this.materialize();
		if (this.closed) throw closedError();
	}
	/** This client has prompts in the session that have not ended yet. */
	get busy() {
		return this.inflights.length > 0;
	}
	/**
	* Start following. `session/close` or a closed connection can arrive at any
	* await here; the session then stays closed and nothing keeps following it.
	* Returns the configuration options of the attached session.
	*/
	async attach(mode, expectedCwd) {
		if (this.closed) throw closedError();
		const abort = new AbortController();
		this.follow = abort;
		const fail = (error) => {
			if (this.follow === abort) this.follow = void 0;
			abort.abort();
			throw error;
		};
		const iterator = this.host.controller.follow({
			address: {
				kind: "session",
				sessionId: this.dshId
			},
			activate: true,
			assistantStream: true,
			maxMessages: mode === "replay" ? LOAD_MESSAGES : 1
		}, abort.signal)[Symbol.asyncIterator]();
		const first = await iterator.next().catch((error) => {
			if (this.closed) return fail(closedError());
			const code = record(error).code;
			if (code === "session/not-found" || code === "gateway/not-found") return fail(invalid("DSH 中没有这个会话。"));
			return fail(internal(`DSH 无法打开这个会话：${hostMessage(error)}`));
		});
		if (this.closed) fail(closedError());
		const snapshot = first.value;
		if (first.done || snapshot?.type !== "snapshot") return fail(internal("DSH 没有返回会话内容。"));
		if (snapshot.header.origin === "subagent") fail(invalid("子 Agent 的会话不能单独打开。"));
		if (expectedCwd && snapshot.header.cwd && !await samePath$1(snapshot.header.cwd, expectedCwd)) fail(invalid(`这个会话属于工作目录 ${snapshot.header.cwd}，与请求的目录不同。`));
		if (this.closed) fail(closedError());
		const previous = this.state;
		this.state = "attached";
		this.hub.add(this);
		this.seen = snapshot.cursor;
		let options = [];
		try {
			this.inbox = inboxOf(record(snapshot.projections.values).inbox);
			if (mode === "replay" && snapshot.hasMore) this.send({
				sessionUpdate: "agent_message_chunk",
				content: {
					type: "text",
					text: `（只显示最近 ${LOAD_MESSAGES} 条消息，更早的历史请在 DSH 中查看。）\n\n`
				}
			});
			for (const entry of snapshot.records) this.handle(entry, mode);
			this.showPlan(snapshot.projections.values.todos);
			const title = snapshot.projections.values.title;
			if (typeof title === "string" && title) this.send({
				sessionUpdate: "session_info_update",
				title
			});
			const active = snapshot.assistantStream?.activeAttempt;
			const chunks = mode === "replay" && active ? expandStreamRecords(active.stream) : void 0;
			if (active && chunks) {
				const attempt = {
					id: active.attemptId,
					key: `${active.turn}:${active.step}`,
					sent: false,
					blocks: /* @__PURE__ */ new Map()
				};
				this.attempt = attempt;
				for (const chunk of chunks) this.chunk(attempt, chunk);
				this.flushDelta();
			}
			options = await this.configOptions().catch(() => []);
			this.lastConfig = JSON.stringify(options);
			if (this.closed) throw closedError();
		} catch (error) {
			if (!this.closed) {
				this.hub.remove(this);
				this.state = previous;
			}
			fail(error instanceof RequestError ? error : internal(`DSH 无法打开这个会话：${hostMessage(error)}`));
		}
		this.refreshCommands();
		this.run(iterator, abort);
		if (mode === "replay") await this.drain();
		return options;
	}
	async run(iterator, abort) {
		try {
			for (;;) {
				const next = await iterator.next();
				if (next.done) break;
				try {
					this.handle(next.value, "live");
				} catch (error) {
					this.log.warn("agent-bridge: session update failed", error);
				}
			}
		} catch (error) {
			if (!abort.signal.aborted) this.log.warn("agent-bridge: DSH stopped following a session", error);
		}
		if (!abort.signal.aborted) this.lost();
	}
	/** DSH ended the follow stream, for example because the session was archived. */
	lost() {
		if (this.state === "closed") return;
		this.flushDelta();
		this.state = "closed";
		this.client.sessionsChanged?.();
		this.hub.remove(this);
		this.interactions.abort();
		if (this.stallTimer) clearTimeout(this.stallTimer);
		this.releaseSeen();
		this.releaseMcp();
		for (const inflight of this.inflights.splice(0)) {
			inflight.abort.abort();
			inflight.settle({ error: internal("DSH 已停止这个会话。") });
		}
	}
	/** The follow stream delivered every event up to `seq`, and they are handled. */
	followed(seq) {
		if (seq > this.seen) this.seen = seq;
		for (const waiter of [...this.seenWaiters]) {
			if (waiter.seq > this.seen) continue;
			this.seenWaiters.delete(waiter);
			waiter.resolve();
		}
	}
	/** Resolves once the follow stream has delivered and this session has handled every event up to `seq`. */
	caughtUp(seq) {
		if (this.seen >= seq || this.closed) return Promise.resolve();
		return new Promise((resolve) => {
			this.seenWaiters.add({
				seq,
				resolve
			});
		});
	}
	releaseSeen() {
		for (const waiter of [...this.seenWaiters]) waiter.resolve();
		this.seenWaiters.clear();
	}
	handle(frame, mode) {
		if (frame.type === "assistant-stream") {
			if (mode === "live") this.stream(frame.frame);
			return;
		}
		if (frame.type !== "event") return;
		const event = frame.event;
		try {
			this.event(event, mode);
		} finally {
			if (mode === "live") this.followed(event.seq);
		}
	}
	event(event, mode) {
		const data = record(event.data);
		if (mode === "live") this.flushDelta();
		switch (event.type) {
			case "turn/start":
				if (typeof data.turn === "number") {
					this.turn = data.turn;
					if (mode === "live") {
						for (const inflight of this.inflights) if (inflight.settling) inflight.turn = data.turn;
					}
					if (mode === "live") this.turnStart = turnBoundary({
						sessionId: this.id,
						phase: "started",
						turn: data.turn,
						seq: event.seq
					});
				}
				if (mode === "live") this.showPlan(null);
				break;
			case "todo/write":
				if (mode === "live") this.showPlan(data.todos);
				break;
			case "user/message":
				this.userMessage(event, data, mode);
				break;
			case "agent/inbox/spliced":
				if (mode === "live") this.spliced(data);
				break;
			case "assistant/message":
				if (mode !== "fold" && !replaced(event)) this.assistantMessage(data, mode);
				break;
			case "tool/call":
				this.toolCall(data, mode);
				break;
			case "tool/result":
				this.toolResult(data, mode);
				break;
			case "session/title":
				if (mode === "live" && typeof data.title === "string" && data.title) this.send({
					sessionUpdate: "session_info_update",
					title: data.title,
					updatedAt: new Date(event.time).toISOString()
				});
				break;
			case "turn/end": if (mode === "live") this.turnEnded(data, event.seq);
		}
		if (mode === "live" && CONFIG_EVENTS.test(event.type)) this.scheduleRefresh();
	}
	/** This client's prompt whose message `message` is, by its request id. */
	mine(message) {
		const rpcId = record(message.source).rpcId;
		return this.inflights.find((inflight) => message.id === inflight.requestId || rpcId === inflight.requestId);
	}
	userMessage(event, data, mode) {
		const source = record(data.source);
		const inflight = mode === "live" ? this.mine(data) : void 0;
		if (inflight) {
			if (!inflight.claimed) this.claim(inflight);
			return;
		}
		if (mode === "live" && typeof source.rpcId === "string" && this.steered.delete(source.rpcId)) return;
		if (mode === "fold" || source.kind !== "user" || replaced(event)) return;
		const blocks = Array.isArray(data.content) ? data.content : [];
		this.enqueue(() => this.chunks("user_message_chunk", blocks));
	}
	/**
	* A turn took this prompt's message. A prompt of this client still waiting for quiet ends
	* first: ACP updates name no prompt, so the earlier one must be answered before this
	* one's first update.
	*/
	claim(inflight) {
		for (const earlier of [...this.inflights]) if (earlier !== inflight && earlier.settling) this.finish(earlier, this.outcome(earlier));
		inflight.claimed = true;
		inflight.turn = this.turn;
	}
	/**
	* Keep the queue mirror current and follow this client's messages through it.
	* DSH takes one queued message when a turn starts and writes `user/message`
	* only after the model resolves, so a turn can fail or be cancelled without
	* ever writing it; the removal is the reliable signal.
	*/
	spliced(data) {
		const target = data.target === "next-step" ? "next-step" : "next-turn";
		const inserted = Array.isArray(data.inserted) ? data.inserted.map(record) : [];
		const start = typeof data.start === "number" ? data.start : 0;
		const count = typeof data.removedCount === "number" ? data.removedCount : 0;
		const removed = this.inbox ? this.inbox[target].splice(start, count, ...inserted) : [];
		for (const message of removed) {
			const inflight = this.mine(message);
			if (!inflight || inflight.claimed) continue;
			if (data.outcome === "canceled") this.finish(inflight, inflight.withdrawn ?? CANCELLED);
			else this.claim(inflight);
		}
	}
	async chunks(kind, blocks) {
		const updates = [];
		let text = "";
		const flush = () => {
			if (text) {
				updates.push({
					sessionUpdate: kind,
					content: {
						type: "text",
						text
					}
				});
				text = "";
			}
		};
		for (const raw of blocks) {
			const block = record(raw);
			if (block.type === "text" && typeof block.text === "string") text += block.text;
			else if (block.type === "image") {
				flush();
				updates.push({
					sessionUpdate: kind,
					content: await this.acpImage(block)
				});
			} else if (block.type === "file") text += `[文件 ${String(record(block.attachment).name ?? "")}]`;
		}
		flush();
		return updates;
	}
	assistantMessage(data, mode) {
		const key = `${String(data.turn)}:${String(data.step)}`;
		const streamed = mode === "live" ? this.streamed.get(key) : void 0;
		this.streamed.delete(key);
		const blocks = Array.isArray(record(data.message).content) ? record(data.message).content : [];
		if (mode === "live") {
			for (const inflight of this.inflights) if (inflight.claimed && (inflight.turn === void 0 || inflight.turn === data.turn)) inflight.usage = addUsage(inflight.usage, data.usage);
		}
		this.enqueue(async () => {
			const updates = [];
			for (const raw of blocks) {
				const block = record(raw);
				if (block.type === "reasoning" && typeof block.text === "string" && block.text && !streamed?.thought) updates.push({
					sessionUpdate: "agent_thought_chunk",
					content: {
						type: "text",
						text: block.text
					}
				});
				else if (block.type === "text" && typeof block.text === "string" && block.text && !streamed?.text) updates.push({
					sessionUpdate: "agent_message_chunk",
					content: {
						type: "text",
						text: block.text
					}
				});
				else if (block.type === "image") updates.push({
					sessionUpdate: "agent_message_chunk",
					content: await this.acpImage(block)
				});
			}
			if (mode === "live") {
				const usage = this.host.usage(this.dshId, data.usage);
				if (usage) updates.push({
					sessionUpdate: "usage_update",
					...usage
				});
			}
			return updates;
		});
	}
	remember(callId, call) {
		this.calls.set(callId, call);
		while (this.calls.size > MAX_CALLS) this.calls.delete(this.calls.keys().next().value);
	}
	toolCall(data, mode) {
		if (typeof data.callId !== "string") return;
		const callId = data.callId;
		const name = typeof data.name === "string" ? data.name : "tool";
		const args = parseArguments(data.arguments);
		if (mode === "fold") this.remember(callId, {
			name,
			args,
			title: name,
			shown: false
		});
		else {
			const card = toolCallUpdate(callId, name, args, this.host.presentCall(this.host.live(this.dshId), name, args));
			this.remember(callId, {
				name,
				args,
				title: card.sessionUpdate === "tool_call" ? card.title : name,
				shown: true
			});
			this.send(card);
		}
		const waiters = this.cardWaiters.get(callId);
		this.cardWaiters.delete(callId);
		for (const wake of waiters ?? []) wake();
	}
	toolResult(data, mode) {
		const message = record(data.message);
		const callId = typeof message.toolCallId === "string" ? message.toolCallId : void 0;
		if (!callId) return;
		const call = this.calls.get(callId);
		this.calls.delete(callId);
		if (mode === "fold" || mode === "replay" && !call) return;
		const failed = message.isError === true || data.error !== void 0;
		const content = Array.isArray(message.content) ? message.content : [];
		const view = call && !failed ? this.host.presentResult(this.host.live(this.dshId), call.name, call.args, {
			content,
			isError: false,
			...data.meta !== void 0 ? { meta: data.meta } : {}
		}) : void 0;
		this.enqueue(async () => {
			const images = [];
			for (const block of content) if (record(block).type === "image") images.push({
				type: "content",
				content: await this.acpImage(block)
			});
			const update = toolResultUpdate(callId, failed, content, view, images);
			return [call?.shown ? update : {
				...update,
				sessionUpdate: "tool_call",
				title: call?.title ?? "工具调用"
			}];
		});
	}
	/** Send the todo list as the client's plan when it changed; an empty plan clears one the client shows. */
	showPlan(todos) {
		const entries = planEntries(todos);
		const json = JSON.stringify(entries);
		if (json === this.lastPlan) return;
		this.lastPlan = json;
		this.send({
			sessionUpdate: "plan",
			entries
		});
	}
	turnEnded(data, seq) {
		if (typeof data.turn === "number") this.send(turnBoundary({
			sessionId: this.id,
			phase: "ended",
			turn: data.turn,
			seq,
			...turnEnd(data.reason)
		}));
		this.questionNoticeSent = false;
		this.refreshCommands();
		for (const inflight of [...this.inflights]) {
			if (!inflight.claimed || inflight.turn !== void 0 && inflight.turn !== data.turn) continue;
			inflight.ended = stopReason(data.reason, inflight.cancelRequested);
			if (inflight.cancelRequested) {
				this.finish(inflight, this.outcome(inflight));
				continue;
			}
			inflight.settling = true;
			this.settle(inflight);
		}
		const kind = record(data.reason).kind;
		if (kind !== "completed" && kind !== "max-tokens") this.scheduleStallCheck(kind === "aborted" ? CANCELLED : { error: internal(STALLED) });
	}
	/** How a prompt ends now: the last turn it took part in decides, as in the official dsh-acp. */
	outcome(inflight) {
		const ended = inflight.ended;
		if (inflight.cancelRequested || !ended) return CANCELLED;
		if ("error" in ended) return { error: internal(ended.error) };
		return { response: {
			stopReason: ended.stopReason,
			...inflight.usage ? { usage: inflight.usage } : {}
		} };
	}
	/** Watch, once per prompt, for the Agent and its subagent tree to go quiet. */
	settle(inflight) {
		if (inflight.watching) return;
		inflight.watching = true;
		this.quiesce(inflight).catch((error) => {
			this.log.debug("agent-bridge: waiting for the session to go quiet failed", error);
			if (!this.inflights.includes(inflight)) return;
			this.flushDelta();
			this.finish(inflight, this.outcome(inflight));
		});
	}
	/**
	* End the prompt once the Agent is idle, its subagent tree has no work, no event was written
	* meanwhile, and the client has every update up to that point; the official dsh-acp settles
	* a prompt the same way. A subagent's result wakes the Agent for another turn, which this
	* prompt takes in, so the wait repeats. Without subagents the Agent is quiet at once.
	*/
	async quiesce(inflight) {
		const waiting = () => inflight.settling && this.inflights.includes(inflight);
		for (;;) {
			const agent = this.host.live(this.dshId);
			if (!agent) break;
			await agent.whenIdle();
			if (!waiting()) return;
			const seq = Number(agent.session.seq);
			const joined = await this.host.treeWork(agent);
			if (!waiting()) return;
			if (joined || agent.status !== "idle" || Number(agent.session.seq) !== seq) continue;
			await this.caughtUp(seq - 1);
			if (!waiting()) return;
			if (agent.status === "idle" && Number(agent.session.seq) === seq) break;
		}
		this.flushDelta();
		this.finish(inflight, this.outcome(inflight));
	}
	scheduleStallCheck(result) {
		if (this.stallTimer || !this.inflights.some((inflight) => !inflight.claimed)) return;
		this.stallTimer = setTimeout(() => {
			this.stallTimer = void 0;
			this.withdrawStalled(result).catch((error) => this.log.debug("agent-bridge: stalled messages not withdrawn", error));
		}, 0);
	}
	/** Messages DSH would keep queued until some client sends again: an ACP prompt cannot wait that long. */
	async withdrawStalled(result) {
		if (this.state !== "attached" || this.host.live(this.dshId)?.status === "running") return;
		const waiting = this.inflights.filter((inflight) => inflight.admitted && !inflight.claimed);
		await Promise.allSettled(waiting.map((inflight) => this.withdraw(inflight, result)));
	}
	stream(frame) {
		if (frame.type === "start") {
			this.flushDelta();
			this.attempt = {
				id: frame.attemptId,
				key: `${frame.turn}:${frame.step}`,
				sent: false,
				blocks: /* @__PURE__ */ new Map()
			};
			return;
		}
		const attempt = this.attempt;
		if (!attempt || attempt.id !== frame.attemptId) return;
		if (frame.type === "chunk") {
			this.chunk(attempt, record(frame.chunk));
			return;
		}
		this.flushDelta();
		this.attempt = void 0;
		if (frame.outcome.kind === "committed" && frame.outcome.eventType === "assistant/message") return;
		if (attempt.sent) {
			this.streamed.delete(attempt.key);
			this.send({
				sessionUpdate: "agent_message_chunk",
				content: {
					type: "text",
					text: "\n\n（这一步的输出没有完成。）\n\n"
				}
			});
		}
	}
	chunk(attempt, chunk) {
		const index = typeof chunk.index === "number" ? chunk.index : -1;
		if (chunk.type === "block-start") {
			attempt.blocks.set(index, chunk.blockType === "reasoning" ? "thought" : chunk.blockType === "text" ? "text" : "other");
			return;
		}
		if (chunk.type !== "text-delta" && chunk.type !== "reasoning-delta" || typeof chunk.text !== "string" || !chunk.text) return;
		if (attempt.blocks.get(index) === "other") return;
		const kind = chunk.type === "reasoning-delta" || attempt.blocks.get(index) === "thought" ? "thought" : "text";
		attempt.sent = true;
		const flags = this.streamed.get(attempt.key) ?? {
			text: false,
			thought: false
		};
		flags[kind] = true;
		this.streamed.set(attempt.key, flags);
		this.appendDelta(kind === "text" ? "agent_message_chunk" : "agent_thought_chunk", chunk.text);
	}
	appendDelta(kind, text) {
		if (this.delta && this.delta.kind !== kind) this.flushDelta();
		this.delta ??= {
			kind,
			text: ""
		};
		this.delta.text += text;
		this.deltaTimer ??= setTimeout(() => {
			this.deltaTimer = void 0;
			this.flushDelta();
		}, DELTA_MS);
	}
	flushDelta() {
		if (this.deltaTimer) {
			clearTimeout(this.deltaTimer);
			this.deltaTimer = void 0;
		}
		const delta = this.delta;
		this.delta = void 0;
		if (delta?.text) this.send({
			sessionUpdate: delta.kind,
			content: {
				type: "text",
				text: delta.text
			}
		});
	}
	send(update) {
		this.enqueue(() => [update]);
	}
	/** Updates leave in the order their DSH events arrived, even when building one needs I/O. */
	enqueue(build) {
		if (++this.backlog > MAX_BACKLOG && !this.overloadReported) {
			this.overloadReported = true;
			this.log.warn("agent-bridge: an ACP client stopped reading updates; closing its connection");
			this.client.overloaded();
		}
		const start = this.turnStart;
		this.turnStart = void 0;
		const next = this.output.then(async () => {
			if (this.closed) return;
			for (const update of start ? [start, ...await build()] : await build()) {
				if (this.closed) return;
				await this.client.update(this.id, update);
			}
		});
		this.output = next.catch((error) => this.log.debug("agent-bridge: session update not delivered", error)).finally(() => {
			this.backlog--;
		});
		return this.output;
	}
	/** Wait until everything queued so far has been sent. */
	async drain() {
		this.flushDelta();
		await this.output;
	}
	finish(inflight, result) {
		const index = this.inflights.indexOf(inflight);
		if (index < 0) return;
		this.inflights.splice(index, 1);
		this.output = this.output.then(() => {
			inflight.settle(result);
			return new Promise((resolve) => setImmediate(resolve));
		});
	}
	parts(blocks) {
		try {
			return promptParts(blocks);
		} catch (error) {
			if (error instanceof PromptError) throw invalid(error.message);
			throw error;
		}
	}
	/**
	* Refuse images before DSH creates, uploads or sends anything when the model
	* the message will run on declares no image input, which DSH would refuse
	* when the message arrives. A model that declares nothing is left to DSH,
	* which accepts its images, as it does in DSH Desktop.
	*/
	async checkImages(parts, signal) {
		if (!parts.some((part) => part.type === "image")) return;
		const route = await this.nextModel();
		const input = route && await this.host.imageInput(route, signal);
		if (input?.accepted === false) throw invalid(`当前模型「${input.name}」不支持图片输入，请先切换到支持图片输入的模型。`);
	}
	/**
	* The model DSH will run the next message on. A session DSH has not created
	* gets the client's choice or DSH's default; one still opening is unknown.
	*/
	async nextModel() {
		if (this.state === "pending") return this.existing ? void 0 : this.pending.modelChosen ? this.pending.model : this.host.defaultModel();
		return await this.currentModel(void 0) ?? this.host.defaultModel();
	}
	/**
	* Upload the files the editor attached into the session's Agent, which hands
	* back the receipts DSH prompts carry. Undefined when `signal` stopped the
	* message meanwhile.
	*/
	async upload(parts, signal) {
		if (!parts.some((part) => part.type === "upload")) return parts;
		const uploads = this.host.ctx.get("fileUploads");
		if (!uploads) throw invalid("这个 DSH 没有加载文件上传，不能附带文件。");
		const agent = await this.host.agent(this.dshId);
		const content = [];
		for (const part of parts) {
			if (part.type !== "upload") {
				content.push(part);
				continue;
			}
			try {
				const value = await uploads.upload(agent, {
					data: part.data,
					...part.name ? { name: part.name } : {}
				}, signal);
				content.push({
					type: "file",
					receiptId: value.receiptId
				});
			} catch (error) {
				if (this.closed || signal.aborted) return void 0;
				throw invalid(`DSH 没有接收这个文件：${hostMessage(error)}`);
			}
		}
		return content;
	}
	release(inflight) {
		const index = this.inflights.indexOf(inflight);
		if (index >= 0) this.inflights.splice(index, 1);
	}
	/**
	* The prompt is registered before anything else, so `session/cancel` and
	* `session/close` reach it while DSH still creates the session or a command
	* runs; a cancelled prompt is never sent. A prompt sent while another one
	* runs goes to the DSH queue, as Enter does in DSH Desktop during a reply,
	* and returns when the turn that takes it ends.
	*/
	async prompt(blocks, signal) {
		if (this.closed) throw closedError();
		const command = slashCommand(blocks);
		let parts = command ? void 0 : this.parts(blocks);
		let settle;
		const settled = new Promise((resolve) => {
			settle = resolve;
		});
		const inflight = {
			requestId: randomUUID(),
			admitted: false,
			claimed: false,
			turn: void 0,
			cancelRequested: false,
			usage: void 0,
			withdrawn: void 0,
			ended: void 0,
			settling: false,
			watching: false,
			abort: new AbortController(),
			settle
		};
		this.inflights.push(inflight);
		const onAbort = () => {
			this.cancelPrompt(inflight).catch((error) => this.log.warn("agent-bridge: cancel failed", error));
		};
		signal.addEventListener("abort", onAbort, { once: true });
		if (signal.aborted) onAbort();
		const stopped = () => {
			this.release(inflight);
			return { stopReason: "cancelled" };
		};
		try {
			if (parts) await this.checkImages(parts, inflight.abort.signal);
			if (this.closed || inflight.cancelRequested) return stopped();
			try {
				await this.materialize();
			} catch (error) {
				if (this.closed || inflight.cancelRequested) return stopped();
				throw error;
			}
			if (this.closed || inflight.cancelRequested) return stopped();
			try {
				await this.mountMcp();
			} catch (error) {
				if (this.closed || inflight.cancelRequested) return stopped();
				throw error;
			}
			if (this.closed || inflight.cancelRequested) return stopped();
			if (command) {
				const reply = await this.command(command, inflight.abort.signal);
				if (reply) {
					this.release(inflight);
					return inflight.cancelRequested ? { stopReason: "cancelled" } : reply;
				}
				parts = this.parts(blocks);
				await this.checkImages(parts, inflight.abort.signal);
				if (this.closed || inflight.cancelRequested) return stopped();
			}
			const content = await this.upload(parts, inflight.abort.signal);
			if (!content || this.closed || inflight.cancelRequested) return stopped();
			if (!await this.admit(inflight, content)) return stopped();
			if (inflight.cancelRequested) this.stopTurn(inflight).catch((error) => this.log.warn("agent-bridge: cancel failed", error));
			const result = await settled;
			if ("error" in result) throw result.error;
			return result.response;
		} catch (error) {
			this.release(inflight);
			throw error;
		} finally {
			signal.removeEventListener("abort", onAbort);
		}
	}
	/**
	* Hand the message to DSH after the ones sent before it, so the DSH queue
	* keeps the client's order. Admission is not tied to the ACP request:
	* cancelling goes through `cancel`. False when the prompt was cancelled first.
	*/
	admit(inflight, parts) {
		const admitted = this.admissions.then(async () => {
			if (this.closed || inflight.cancelRequested) return false;
			try {
				await this.host.controller.prompt({
					requestId: inflight.requestId,
					sessionId: this.dshId,
					mode: "queue",
					content: parts
				}, new AbortController().signal);
			} catch (error) {
				throw refused(error);
			}
			inflight.admitted = true;
			return true;
		});
		this.admissions = admitted.catch(() => void 0);
		return admitted;
	}
	/** The Agent runs a turn, which takes steering at its next step. */
	running() {
		return this.state === "attached" && this.host.live(this.dshId)?.status === "running";
	}
	/**
	* `_session/steering`: add input to the turn that runs now, as 插话 does in DSH Desktop; DSH hands it to
	* the model at its next step. With nothing running the client sends a normal prompt instead
	* (`promptRequired`): steering never starts a turn, which would leave no prompt to answer for it.
	*/
	async steer(blocks) {
		if (this.closed) throw closedError();
		const parts = this.parts(blocks);
		if (!this.running()) return { outcome: "promptRequired" };
		const signal = this.interactions.signal;
		await this.checkImages(parts, signal);
		const content = await this.upload(parts, signal);
		if (!content || this.closed) throw closedError();
		if (!this.running()) return { outcome: "promptRequired" };
		const requestId = randomUUID();
		this.steered.add(requestId);
		if (this.steered.size > MAX_STEERED) this.steered.delete(this.steered.values().next().value);
		try {
			await this.host.controller.prompt({
				requestId,
				sessionId: this.dshId,
				mode: "steer",
				content
			}, new AbortController().signal);
		} catch (error) {
			this.steered.delete(requestId);
			throw refused(error);
		}
		return { outcome: "injected" };
	}
	/** A registered DSH command runs directly; anything else (skills included) is a normal prompt. */
	async command(command, signal) {
		const registry = this.host.ctx.get("commands");
		if (!registry) return void 0;
		const agent = await this.host.agent(this.dshId);
		if (signal.aborted) return { stopReason: "cancelled" };
		if (!registry.find(agent, command.name)) return void 0;
		let text;
		try {
			const execution = await registry.execute(agent, command.line, [], signal);
			if (signal.aborted) return { stopReason: "cancelled" };
			if (!execution) return void 0;
			const result = execution.result;
			text = result.kind === "error" ? `⚠️ ${result.text}` : result.text ?? `/${command.name} 已执行。`;
		} catch (error) {
			if (signal.aborted) return { stopReason: "cancelled" };
			text = `⚠️ /${command.name} 执行失败：${hostMessage(error)}`;
		}
		this.send({
			sessionUpdate: "agent_message_chunk",
			content: {
				type: "text",
				text
			}
		});
		await this.drain();
		this.scheduleRefresh();
		this.refreshCommands();
		return { stopReason: "end_turn" };
	}
	/**
	* `session/cancel`: stop every prompt this client sent in the session, whichever
	* stage each is in. The running turn is cancelled as DSH's Stop does, keeping
	* other clients' queued messages; this client's queued messages are withdrawn.
	*/
	async cancel() {
		const targets = this.inflights.filter((inflight) => !inflight.cancelRequested);
		for (const inflight of targets) this.markCancelled(inflight);
		await Promise.allSettled(targets.filter((inflight) => inflight.admitted).map((inflight) => this.stopTurn(inflight)));
	}
	/**
	* One prompt's own request was cancelled. A queued message leaves the queue
	* alone; cancelling a running turn also ends the prompts queued behind it, which
	* DSH would not take up after the cancelled turn.
	*/
	async cancelPrompt(inflight) {
		if (inflight.cancelRequested || !this.inflights.includes(inflight)) return;
		this.markCancelled(inflight);
		if (inflight.admitted) await this.stopTurn(inflight);
	}
	markCancelled(inflight) {
		inflight.cancelRequested = true;
		inflight.withdrawn ??= CANCELLED;
		inflight.abort.abort();
	}
	/**
	* Remove the prompt's message from the DSH queue while no turn has taken it;
	* the prompt then ends with `result`. Returns whether the message was removed.
	*/
	async withdraw(inflight, result) {
		if (inflight.claimed || !this.inflights.includes(inflight)) return false;
		const sessionId = this.dshId;
		try {
			const item = (await this.host.controller.state({ sessionId }, new AbortController().signal)).queue?.find((entry) => entry.rpcId === inflight.requestId || entry.id === inflight.requestId);
			if (!item || inflight.claimed || !this.inflights.includes(inflight)) return false;
			const previous = inflight.withdrawn;
			const outcome = inflight.withdrawn ??= result;
			try {
				await this.host.controller.updateQueue({
					sessionId,
					itemId: item.id,
					action: { kind: "remove" }
				});
			} catch (error) {
				inflight.withdrawn = previous;
				throw error;
			}
			this.finish(inflight, outcome);
			return true;
		} catch (error) {
			this.log.debug("agent-bridge: queued message not removed", error);
			return false;
		}
	}
	async stopTurn(inflight) {
		if (!this.inflights.includes(inflight)) return;
		if (!inflight.claimed && await this.withdraw(inflight, CANCELLED)) return;
		if (!this.inflights.includes(inflight)) return;
		try {
			this.host.controller.cancel({ sessionId: this.dshId });
		} catch (error) {
			this.log.debug("agent-bridge: turn not cancelled", error);
		}
		if (inflight.settling) this.endSettling(inflight);
	}
	/**
	* A cancelled prompt that waits for quiet ends without waiting for its subagents, which keep
	* working, as in the official dsh-acp. A root turn still running is part of it: that turn's
	* end ends the prompt, and the Agent going idle does if no turn end comes.
	*/
	endSettling(inflight) {
		if (!this.inflights.includes(inflight)) return;
		const agent = this.host.live(this.dshId);
		if (agent?.status === "running") {
			agent.whenIdle().then(() => this.endSettling(inflight), () => void 0);
			return;
		}
		this.caughtUp(agent ? Number(agent.session.seq) - 1 : this.seen).then(() => {
			if (!this.inflights.includes(inflight)) return;
			this.flushDelta();
			this.finish(inflight, CANCELLED);
		});
	}
	async materialize() {
		if (this.state !== "pending") return;
		if (this.existing) throw invalid("这个会话还在打开，请稍后再发送。");
		const task = this.materializing ??= this.create();
		try {
			await task;
		} catch (error) {
			if (this.materializing === task) this.materializing = void 0;
			throw error instanceof RequestError ? error : internal(`DSH 无法创建会话：${hostMessage(error)}`);
		}
	}
	/**
	* Idempotent: a retry after a later step failed reuses the DSH session it
	* already created. Stops at the first await after `session/close`.
	*/
	async create() {
		const open = () => {
			if (this.closed) throw closedError();
		};
		if (!this.created) {
			const workspace = await this.host.workspaces.create(this.cwd);
			open();
			const preset = this.pending.preset ?? await this.host.initialPreset();
			open();
			const created = await this.host.controller.create({
				workspaceId: workspace.id,
				sessionId: this.id,
				...preset ? { agentPreset: preset } : {}
			});
			this.dshId = created.sessionId;
			this.created = true;
			open();
		}
		const agent = await this.host.agent(this.dshId);
		open();
		if (this.pending.modelChosen && this.pending.model) {
			await this.host.controller.selectModel({
				sessionId: this.dshId,
				...this.pending.model
			});
			open();
		}
		const permissions = this.host.ctx.get("permissionPresets");
		if (this.pending.permission && permissions && permissions.current(agent.session) !== this.pending.permission) permissions.set(agent.session, this.pending.permission);
		const teams = this.host.agentTeams();
		if (this.pending.team !== void 0 && teams && teams.isEnabled(agent) !== this.pending.team) {
			await teams.setEnabled(agent, this.pending.team);
			open();
		}
		await this.host.ctx.get("sessions")?.flush(agent.session);
		open();
		const shown = JSON.stringify(await this.configOptions().catch(() => []));
		open();
		const options = await this.attach("fold");
		if (JSON.stringify(options) !== shown) this.send({
			sessionUpdate: "config_option_update",
			configOptions: options
		});
	}
	async approve(request, hubSignal) {
		if (this.state !== "attached") return void 0;
		const signal = AbortSignal.any([hubSignal, this.interactions.signal]);
		if (request.callId) await this.callSeen(request.callId, signal);
		await this.drain();
		if (signal.aborted || this.state !== "attached") return void 0;
		try {
			const outcome = record((await this.client.requestPermission({
				sessionId: this.id,
				toolCall: this.approvalCard(request),
				options: [{
					optionId: "allow-once",
					name: "允许一次",
					kind: "allow_once"
				}, {
					optionId: "reject",
					name: "拒绝",
					kind: "reject_once"
				}]
			}, signal)).outcome);
			if (outcome.outcome !== "selected") return void 0;
			return outcome.optionId === "allow-once" ? "allowed-once" : "rejected";
		} catch (error) {
			if (!signal.aborted) this.log.debug("agent-bridge: permission request failed", error);
			return;
		}
	}
	/**
	* DSH delivers an approval on its interaction stream, which can overtake the
	* `tool/call` event on the follow stream. Wait briefly until the call is seen:
	* ACP clients look up the card a permission request points at by its ID.
	*/
	callSeen(callId, signal) {
		if (this.calls.has(callId) || signal.aborted) return Promise.resolve();
		let waiters = this.cardWaiters.get(callId);
		if (!waiters) this.cardWaiters.set(callId, waiters = /* @__PURE__ */ new Set());
		const own = waiters;
		return new Promise((resolve) => {
			const done = () => {
				clearTimeout(timer);
				signal.removeEventListener("abort", done);
				own.delete(done);
				if (!own.size && this.cardWaiters.get(callId) === own) this.cardWaiters.delete(callId);
				resolve();
			};
			const timer = setTimeout(done, CARD_WAIT_MS);
			own.add(done);
			signal.addEventListener("abort", done, { once: true });
		});
	}
	/**
	* The tool call of a permission request. A card this client has is named by
	* its ID and title (some clients show only the request); otherwise the call
	* is described in full, so the client can open its card from the request.
	*/
	approvalCard(request) {
		const call = request.callId ? this.calls.get(request.callId) : void 0;
		if (request.callId && call?.shown) return {
			toolCallId: request.callId,
			title: call.title
		};
		if (request.callId && call) {
			const card = { ...toolCallUpdate(request.callId, call.name, call.args, this.host.presentCall(this.host.live(this.dshId), call.name, call.args)) };
			delete card.sessionUpdate;
			delete card.name;
			return {
				...card,
				status: "pending"
			};
		}
		return {
			toolCallId: request.callId ?? `approval:${request.eventId}`,
			title: `请求批准：${request.toolName}`,
			status: "pending",
			...request.reason ? { content: [textContent(request.reason)] } : {}
		};
	}
	async answer(request, hubSignal) {
		if (this.state !== "attached") return void 0;
		const signal = AbortSignal.any([hubSignal, this.interactions.signal]);
		const form = this.client.elicitation ? questionForm(request.questions) : void 0;
		const choices = form ? void 0 : questionChoices(request.questions);
		if (!form && !choices) {
			if (!this.questionNoticeSent) {
				this.questionNoticeSent = true;
				this.send({
					sessionUpdate: "agent_message_chunk",
					content: {
						type: "text",
						text: "\n\n（DSH 在等待回答一个问题，这个客户端显示不了这种问题，请在 DSH 中作答。）\n\n"
					}
				});
			}
			return;
		}
		await this.drain();
		if (signal.aborted || this.state !== "attached") return void 0;
		return form ? this.fill(form, signal) : this.choose(request.eventId, choices, signal);
	}
	async fill(form, signal) {
		try {
			const response = await this.client.elicit({
				sessionId: this.id,
				mode: "form",
				message: form.message,
				requestedSchema: form.schema
			}, signal);
			if (response.action === "accept") {
				const answer = form.answer(record(response.content));
				return answer ? {
					kind: "answered",
					value: answer
				} : { kind: "declined" };
			}
			return response.action === "decline" || response.action === "cancel" ? { kind: "declined" } : void 0;
		} catch (error) {
			if (!signal.aborted) this.log.debug("agent-bridge: question form failed", error);
			return;
		}
	}
	/**
	* One permission request per question. Each question gets a card of its own,
	* sent before the request that points at it and closed with the choice. A
	* question the client dismisses leaves the whole request to DSH.
	*/
	async choose(eventId, questions, signal) {
		const answers = [];
		for (const [index, question] of questions.entries()) {
			if (signal.aborted || this.state !== "attached") return void 0;
			const toolCallId = `question:${eventId}:${index}`;
			const detail = question.detail ? [textContent(question.detail)] : [];
			this.send({
				sessionUpdate: "tool_call",
				toolCallId,
				title: question.title,
				kind: "other",
				status: "pending",
				...detail.length ? { content: detail } : {}
			});
			let picked;
			try {
				await this.drain();
				if (!signal.aborted && this.state === "attached") {
					const outcome = record((await this.client.requestPermission({
						sessionId: this.id,
						toolCall: {
							toolCallId,
							title: question.title
						},
						options: question.options.map(({ optionId, name, kind }) => ({
							optionId,
							name,
							kind
						}))
					}, signal)).outcome);
					if (outcome.outcome === "selected") picked = question.options.find((option) => option.optionId === outcome.optionId)?.label;
				}
			} catch (error) {
				if (!signal.aborted) this.log.debug("agent-bridge: question choices failed", error);
			}
			const result = picked !== void 0 ? `已选择：${picked}` : signal.aborted ? "已在其他地方回答" : "已交给 DSH 回答";
			this.send({
				sessionUpdate: "tool_call_update",
				toolCallId,
				status: "completed",
				content: [...detail, textContent(result)]
			});
			if (picked === void 0) return void 0;
			answers.push({
				id: question.id,
				selected: [picked]
			});
		}
		return {
			kind: "answered",
			value: { answers }
		};
	}
	async currentModel(catalog) {
		if (this.state === "pending") return this.pending.model ?? catalog?.default;
		const next = record(record((await this.projections()).modelSelection).next);
		if (typeof next.provider === "string" && typeof next.model === "string") return {
			provider: next.provider,
			model: next.model,
			...typeof next.reasoningEffort === "string" ? { reasoningEffort: next.reasoningEffort } : {}
		};
		return catalog?.default;
	}
	async projections() {
		try {
			return record((await this.host.controller.projections({ sessionId: this.dshId }, new AbortController().signal))?.values);
		} catch (error) {
			this.log.debug("agent-bridge: session projections unavailable", error);
			return {};
		}
	}
	async configState() {
		const locale = this.host.locale();
		const catalog = await this.host.catalog();
		const model = await this.currentModel(catalog);
		const choices = this.host.permissionChoices(locale);
		const teams = this.host.agentTeams();
		if (this.state === "pending") {
			const permission = this.pending.permission ?? this.host.defaultPermission();
			const presets = await this.host.presetChoices(locale).catch(() => []);
			const preset = this.pending.preset ?? this.host.defaultPreset() ?? presets[0]?.id;
			return {
				locale,
				catalog,
				model,
				...permission ? { permission: {
					choices,
					current: permission
				} } : {},
				...preset && presets.length ? { preset: {
					choices: presets,
					current: preset
				} } : {},
				...teams ? { team: {
					active: this.pending.team ?? false,
					booleanOptions: this.client.booleanOptions
				} } : {}
			};
		}
		const agent = this.host.live(this.dshId);
		const projected = record((await this.projections()).permissions).currentValue;
		const permission = typeof projected === "string" ? projected : this.host.currentPermission(agent);
		const plan = agent ? this.host.planMode(agent) : void 0;
		let active;
		try {
			active = plan && agent ? plan.get(agent).active : void 0;
		} catch {
			active = void 0;
		}
		let team;
		try {
			team = teams && agent ? teams.isEnabled(agent) : void 0;
		} catch {
			team = void 0;
		}
		return {
			locale,
			catalog,
			model,
			...permission ? { permission: {
				choices,
				current: permission
			} } : {},
			...active !== void 0 ? { plan: {
				active,
				booleanOptions: this.client.booleanOptions
			} } : {},
			...team !== void 0 ? { team: {
				active: team,
				booleanOptions: this.client.booleanOptions
			} } : {}
		};
	}
	async configOptions() {
		return configOptions(await this.configState());
	}
	async setConfig(id, value) {
		if (this.state === "closed") throw invalid("这个会话已关闭。");
		const catalog = await this.host.catalog();
		switch (id) {
			case OPTION.model: {
				const found = typeof value === "string" ? findModel(catalog, value) : void 0;
				if (!found) throw invalid("DSH 的模型列表里没有这个模型。");
				const effort = carriedEffort(found.entry, (await this.currentModel(catalog))?.reasoningEffort, found.provider);
				await this.selectModel({
					provider: found.provider,
					model: found.entry.id,
					...effort ? { reasoningEffort: effort } : {}
				});
				break;
			}
			case OPTION.effort: {
				const current = await this.currentModel(catalog);
				const efforts = catalogEntry(catalog, current)?.reasoning?.efforts ?? [];
				if (!current || typeof value !== "string" || value !== "default" && !efforts.some((effort) => effort.id === value)) throw invalid("当前模型不支持这个推理强度。");
				await this.selectModel({
					provider: current.provider,
					model: current.model,
					...value === "default" ? {} : { reasoningEffort: value }
				});
				break;
			}
			case OPTION.permission:
				if (typeof value !== "string" || !this.host.permissionChoices().some((choice) => choice.id === value)) throw invalid("DSH 没有这个权限选项。");
				if (this.state === "pending") this.pending.permission = value;
				else await this.applyPermission(value);
				break;
			case OPTION.preset:
				if (this.state !== "pending") throw invalid("Agent 模式只能在发送第一条消息前选择。");
				if (typeof value !== "string" || !(await this.host.presetChoices()).some((choice) => choice.id === value)) throw invalid("DSH 没有这个 Agent 模式。");
				this.pending.preset = value;
				break;
			case OPTION.plan: {
				const active = switchValue(value);
				if (active === void 0 || this.state !== "attached") throw invalid("计划模式需要在会话开始后切换。");
				const agent = await this.host.agent(this.dshId);
				const plan = this.host.planMode(agent);
				if (!plan) throw invalid("当前 DSH 没有加载计划模式。");
				plan.set(agent, active);
				await this.host.ctx.get("sessions")?.flush(agent.session);
				break;
			}
			case OPTION.team: {
				const active = switchValue(value);
				const teams = this.host.agentTeams();
				if (!teams) throw invalid("当前 DSH 没有加载智能体团队协作。");
				if (active === void 0) throw invalid("智能体团队协作只能开启或关闭。");
				if (this.state === "pending") {
					this.pending.team = active;
					break;
				}
				const agent = await this.host.agent(this.dshId);
				try {
					await teams.setEnabled(agent, active);
				} catch (error) {
					throw invalid(`DSH 没有切换智能体团队协作：${hostMessage(error)}`);
				}
				break;
			}
			default: throw invalid(`未知的配置项：${id}`);
		}
		const options = await this.configOptions();
		this.lastConfig = JSON.stringify(options);
		return options;
	}
	async selectModel(selection) {
		if (this.state === "pending") {
			this.pending.model = selection;
			this.pending.modelChosen = true;
			return;
		}
		try {
			await this.host.controller.selectModel({
				sessionId: this.dshId,
				...selection
			});
		} catch (error) {
			throw invalid(`DSH 无法切换到这个模型：${hostMessage(error)}`);
		}
	}
	/** The same `/permission` command DSH's own composer runs, so DSH applies its side effects. */
	async applyPermission(preset) {
		const agent = await this.host.agent(this.dshId);
		if (this.host.currentPermission(agent) === preset) return;
		const commands = this.host.ctx.get("commands");
		if (!commands?.find(agent, "permission")) throw invalid("这个 Agent 不支持切换权限。");
		if ((await commands.execute(agent, `/permission ${preset}`, [], new AbortController().signal))?.result.kind !== "success") throw new HostError("DSH 没有应用这个权限，请刷新会话后重试。");
	}
	scheduleRefresh() {
		if (this.refreshTimer || this.state !== "attached") return;
		this.refreshTimer = setTimeout(() => {
			this.refreshTimer = void 0;
			this.refreshConfig().catch((error) => this.log.debug("agent-bridge: config refresh failed", error));
		}, 100);
	}
	/** Changes made in DSH Desktop or another client reach this client too. */
	async refreshConfig() {
		if (this.state !== "attached") return;
		const options = await this.configOptions();
		const json = JSON.stringify(options);
		if (json === this.lastConfig || this.state !== "attached") return;
		this.lastConfig = json;
		this.send({
			sessionUpdate: "config_option_update",
			configOptions: options
		});
	}
	async acpImage(block) {
		const value = await this.host.imageData(this.dshId, block);
		return value ? {
			type: "image",
			data: value.data,
			mimeType: value.mediaType
		} : {
			type: "text",
			text: "[图片无法读取]"
		};
	}
	refreshCommands() {
		if (this.state !== "attached") return;
		(async () => {
			const agent = this.host.live(this.dshId) ?? await this.host.agent(this.dshId);
			const list = (await this.host.commands(agent, this.cwd)).map((command) => ({
				name: command.name,
				description: command.description,
				...command.inputHint ? { input: { hint: command.inputHint } } : {}
			}));
			const json = JSON.stringify(list);
			if (json === this.lastCommands || this.state !== "attached") return;
			this.lastCommands = json;
			this.send({
				sessionUpdate: "available_commands_update",
				availableCommands: list
			});
		})().catch((error) => this.log.debug("agent-bridge: command catalog refresh failed", error));
	}
	/**
	* Mount this client's MCP servers in the session's Agent, as the official dsh-acp does when it
	* composes the Agent, and again in a new Agent if DSH replaced it. Serialized; a mount the
	* session's close overtakes is undone.
	*/
	mountMcp() {
		if (!this.mcp.length) return Promise.resolve();
		const task = this.mcpMounting.then(() => this.mountMcpNow());
		this.mcpMounting = task.catch(() => void 0);
		return task;
	}
	async mountMcpNow() {
		if (this.closed) throw closedError();
		const live = this.host.live(this.dshId);
		if (live && live === this.mcpAgent) return;
		const modules = await mcpModules();
		if (!modules) return;
		const agent = live ?? await this.host.agent(this.dshId);
		if (this.closed) throw closedError();
		if (agent === this.mcpAgent) return;
		await this.releaseMcp();
		const release = await this.host.mcp.acquire(modules, agent, this.mcp, this);
		if (this.closed) {
			await release();
			throw closedError();
		}
		this.mcpAgent = agent;
		this.mcpRelease = release;
	}
	/** The servers leave the Agent unless another client declared them too. */
	async releaseMcp() {
		const release = this.mcpRelease;
		this.mcpAgent = void 0;
		this.mcpRelease = void 0;
		await release?.().catch((error) => this.log.warn("agent-bridge: MCP servers not unmounted", error));
	}
	/** `session/close` or a closed connection: cancel the prompts this client started, stop following and unmount its MCP servers. */
	async close() {
		if (this.closed) return;
		if (this.inflights.length) await this.cancel().catch((error) => this.log.debug("agent-bridge: cancel on close failed", error));
		this.flushDelta();
		this.state = "closed";
		this.client.sessionsChanged?.();
		this.hub.remove(this);
		this.interactions.abort();
		this.follow?.abort();
		this.follow = void 0;
		if (this.refreshTimer) clearTimeout(this.refreshTimer);
		if (this.stallTimer) clearTimeout(this.stallTimer);
		this.releaseSeen();
		for (const pending of this.inflights.splice(0)) {
			pending.abort.abort();
			pending.settle(CANCELLED);
		}
		await this.releaseMcp();
	}
};
// src/acp/connection.ts
/**
* One ACP connection: the agent side of the Agent Client Protocol v1, served
* on whatever stream the RPC layer hands in. DSH sessions are shared, so a
* connection follows sessions rather than owning them.
*/
const LIST_PAGE = 100;
function toRequestError(error) {
	if (error instanceof RequestError) return error;
	if (error instanceof PromptError || error instanceof McpConfigError) return RequestError.invalidParams(void 0, error.message);
	if (error instanceof McpStartError) return RequestError.internalError(void 0, error.message);
	if (error instanceof HostError) return error.invalid ? RequestError.invalidParams(void 0, error.message) : RequestError.internalError(void 0, error.message);
	return RequestError.internalError(void 0, hostMessage(error));
}
async function directory(cwd) {
	if (typeof cwd !== "string" || !isAbsolute(cwd)) throw RequestError.invalidParams(void 0, "cwd 必须是绝对路径。");
	try {
		const path = await realpath(cwd);
		if ((await stat(path)).isDirectory()) return path;
	} catch {}
	throw RequestError.invalidParams(void 0, `工作目录不存在或不是目录：${cwd}`);
}
function encodeCursor(offset) {
	return Buffer.from(JSON.stringify({ offset })).toString("base64url");
}
/**
* `_session/steering` parameters: the steering extension of the Codex and Claude ACP agents, which clients
* such as Agents Anywhere find through `_meta.steering.supported` in `initialize`. `_meta.steering.idleBehavior`
* needs no reading: an idle session always answers `promptRequired`.
*/
function steeringParams(raw) {
	const params = record(raw);
	if (typeof params.sessionId !== "string" || !Array.isArray(params.prompt)) throw RequestError.invalidParams(void 0, "插话需要 sessionId 和 prompt。");
	return {
		sessionId: params.sessionId,
		prompt: params.prompt
	};
}
/** A directory as the file system names it: links resolved, and case folded where Windows ignores it. */
async function canonical(path) {
	const real = await realpath(path).catch(() => resolve(path));
	return process.platform === "win32" ? real.toLowerCase() : real;
}
function decodeCursor(cursor) {
	if (cursor === void 0 || cursor === null) return 0;
	try {
		const offset = record(JSON.parse(Buffer.from(String(cursor), "base64url").toString("utf8"))).offset;
		if (typeof offset === "number" && Number.isSafeInteger(offset) && offset >= 0) return offset;
	} catch {}
	throw RequestError.invalidParams(void 0, "无效的分页游标。");
}
var AcpConnection = class {
	host;
	hub;
	log;
	identity;
	changed;
	id = randomUUID();
	connectedAt = (/* @__PURE__ */ new Date()).toISOString();
	clientInfo;
	initialized = false;
	titles = /* @__PURE__ */ new Map();
	sessions = /* @__PURE__ */ new Map();
	capabilities = {};
	connection;
	closing;
	mcpWarned = false;
	constructor(host, hub, log, identity, changed = () => {}) {
		this.host = host;
		this.hub = hub;
		this.log = log;
		this.identity = identity;
		this.changed = changed;
	}
	details() {
		return {
			id: this.id,
			connectedAt: this.connectedAt,
			initialized: this.initialized,
			...this.clientInfo ? { client: this.clientInfo } : {},
			sessions: [...this.sessions.values()].filter((session) => !session.closed).map((session) => ({
				id: session.id,
				cwd: session.workingDirectory,
				...this.titles.has(session.id) ? { title: this.titles.get(session.id) } : {}
			}))
		};
	}
	get elicitation() {
		return Boolean(this.capabilities.elicitation?.form);
	}
	sessionsChanged() {
		this.changed();
	}
	get booleanOptions() {
		return Boolean(record(record(record(this.capabilities).session).configOptions).boolean);
	}
	/** Serve until the stream ends; every session this connection followed is released afterwards. */
	async serve(stream) {
		const guard = (operation) => operation().catch((error) => {
			throw toRequestError(error);
		});
		const connection = agent({ name: "agents-anywhere-dsh-agent-bridge" }).onRequest(methods.agent.initialize, ({ params }) => guard(async () => this.initialize(params.clientCapabilities, params.clientInfo))).onRequest(methods.agent.authenticate, async () => ({})).onRequest(methods.agent.session.new, ({ params }) => guard(() => this.newSession(params.cwd, params.mcpServers))).onRequest(methods.agent.session.load, ({ params }) => guard(async () => ({ configOptions: await this.open(params.sessionId, params.cwd, params.mcpServers, true) }))).onRequest(methods.agent.session.resume, ({ params }) => guard(async () => ({ configOptions: await this.open(params.sessionId, params.cwd, params.mcpServers, false) }))).onRequest(methods.agent.session.list, ({ params, signal }) => guard(() => this.list(params.cwd, params.cursor, signal))).onRequest(SET_SESSION_TITLE, parseSessionTitle, ({ params, signal }) => guard(() => this.setTitle(params.sessionId, params.title, signal))).onRequest(methods.agent.session.close, ({ params }) => guard(async () => {
			await this.closeSession(params.sessionId);
			return {};
		})).onRequest(methods.agent.session.delete, ({ params }) => guard(async () => {
			await this.deleteSession(params.sessionId);
			return {};
		})).onRequest(methods.agent.session.fork, ({ params }) => guard(() => this.fork(params.sessionId, params.cwd, params.mcpServers))).onRequest(methods.agent.session.setConfigOption, ({ params }) => guard(async () => ({ configOptions: await this.session(params.sessionId).setConfig(params.configId, params.value) }))).onRequest(methods.agent.session.prompt, ({ params, signal }) => guard(() => this.session(params.sessionId).prompt(params.prompt, signal))).onRequest("_session/steering", steeringParams, ({ params }) => guard(() => this.session(params.sessionId).steer(params.prompt))).onNotification(methods.agent.session.cancel, ({ params }) => {
			this.sessions.get(params.sessionId)?.cancel().catch((error) => this.log.warn("agent-bridge: cancel failed", error));
		}).connect(stream);
		this.connection = connection;
		try {
			await connection.closed;
		} catch (error) {
			this.log.debug("agent-bridge: ACP connection closed with an error", error);
		}
		await this.close();
	}
	async initialize(capabilities, clientInfo) {
		this.capabilities = capabilities ?? {};
		const [mcp, image] = await Promise.all([mcpModules(), this.host.imagesAdvertised()]);
		this.clientInfo = clientInfo ? {
			name: clientInfo.name,
			version: clientInfo.version,
			...clientInfo.title ? { title: clientInfo.title } : {}
		} : void 0;
		this.initialized = true;
		this.changed();
		return {
			protocolVersion: PROTOCOL_VERSION,
			agentInfo: {
				name: "agents-anywhere-dsh",
				title: "DeepSeek Harness",
				version: this.identity.version
			},
			agentCapabilities: {
				loadSession: true,
				promptCapabilities: {
					image,
					audio: false,
					embeddedContext: true
				},
				mcpCapabilities: {
					http: mcp !== void 0,
					sse: false
				},
				sessionCapabilities: {
					list: {},
					resume: {},
					close: {},
					delete: {},
					fork: {},
					...this.host.canRename ? { title: {} } : {}
				},
				_meta: { claudeCode: { promptQueueing: true } }
			},
			authMethods: [],
			_meta: { steering: { supported: true } }
		};
	}
	/**
	* The client's MCP servers for a session in `cwd`, checked before DSH creates or opens anything.
	* Without DSH's MCP client beside the plugin they cannot be mounted and are left out.
	*/
	async declarations(servers, cwd) {
		if (!Array.isArray(servers) || !servers.length) return [];
		const modules = await mcpModules();
		if (modules) return resolveDeclarations(modules.client, servers, cwd);
		if (!this.mcpWarned) {
			this.mcpWarned = true;
			this.log.info(`agent-bridge: ignoring ${servers.length} MCP server(s) declared by the ACP client: @deepseek-ai/dsh-mcp-client is not installed beside the plugin`);
		}
		return [];
	}
	ensureOpen() {
		if (this.closing) throw RequestError.internalError(void 0, "ACP 连接已关闭。");
	}
	async newSession(cwd, mcpServers) {
		const path = await directory(cwd);
		const mcp = await this.declarations(mcpServers, path);
		const catalog = await this.host.catalog();
		const preset = await this.host.initialPreset();
		this.ensureOpen();
		const permission = this.host.defaultPermission();
		const session = AcpSession.create(this.host, this.hub, this, this.log, {
			cwd: path,
			mcp,
			...catalog?.default ? { model: catalog.default } : {},
			...permission ? { permission } : {},
			...preset ? { preset } : {}
		});
		this.sessions.set(session.id, session);
		this.changed();
		return {
			sessionId: session.id,
			configOptions: await session.configOptions()
		};
	}
	/**
	* The session is registered before it starts following, so a closing
	* connection or `session/close` reaches it; loading the same session again
	* closes the earlier view, including one still opening. The client's MCP
	* servers are mounted before the response.
	*/
	async open(sessionId, cwd, mcpServers, replay, declared) {
		const path = await directory(cwd);
		const mcp = declared ?? await this.declarations(mcpServers, path);
		await this.closeSession(sessionId);
		this.ensureOpen();
		const session = AcpSession.existing(this.host, this.hub, this, this.log, sessionId, path, mcp);
		this.sessions.set(sessionId, session);
		this.changed();
		try {
			await session.open(replay);
		} catch (error) {
			if (this.sessions.get(sessionId) === session) {
				this.sessions.delete(sessionId);
				this.titles.delete(sessionId);
			}
			this.changed();
			await session.close();
			throw error;
		}
		return session.configOptions();
	}
	session(id) {
		const session = this.sessions.get(id);
		if (!session || session.closed) throw RequestError.invalidParams(void 0, `未知的会话：${id}`);
		return session;
	}
	async setTitle(id, title, signal) {
		this.ensureOpen();
		if (!this.host.canRename) throw RequestError.methodNotFound(SET_SESSION_TITLE);
		const session = this.sessions.get(id);
		try {
			if (session && !session.closed) await session.prepareTitle();
			else {
				const { items } = await this.host.controller.list({}, signal);
				const workspaceSessions = new Set(this.host.workspaces.list().flatMap((workspace) => workspace.sessionIds));
				if (!items.some((item) => item.sessionId === id && this.listable(item, workspaceSessions))) throw RequestError.resourceNotFound(id);
			}
			this.ensureOpen();
			signal.throwIfAborted();
			return { title: await this.host.rename(id, title) };
		} catch (error) {
			const code = record(error).code;
			if (code === "session/title-invalid") throw RequestError.invalidParams(void 0, hostMessage(error));
			if (code === "session/not-found" || code === "gateway/not-found") throw RequestError.resourceNotFound(id);
			throw error;
		}
	}
	listable(item, workspaceSessions) {
		return item.origin !== "subagent" && item.parentSessionId === void 0 && !item.blank && typeof item.cwd === "string" && !this.host.workspaces.archivedSessionIds.includes(item.sessionId) && workspaceSessions.has(item.sessionId);
	}
	async closeSession(id) {
		const session = this.sessions.get(id);
		this.sessions.delete(id);
		this.titles.delete(id);
		if (session) this.changed();
		await session?.close();
	}
	/**
	* `session/delete`: archive the session in DSH, where it can be restored. The
	* prompts this connection started are cancelled first; a turn someone else
	* runs is not this client's to stop, so the session is left alone then.
	*/
	async deleteSession(id) {
		const ours = this.sessions.get(id)?.busy ?? false;
		await this.closeSession(id);
		if (this.host.workspaces.archivedSessionIds.includes(id)) return;
		if (ours) await this.host.idle(id, 5e3);
		try {
			await this.host.workspaces.archiveSession(id);
		} catch (error) {
			if (Array.isArray(record(error).activity)) throw RequestError.invalidParams(void 0, "这个会话在 DSH 里还有任务在运行，请等它结束或在 DSH 里停止后再删除。");
			if (record(error).code === "session/not-found" || /not found|does not exist/iu.test(hostMessage(error))) throw RequestError.invalidParams(void 0, "DSH 中没有这个会话。");
			throw error;
		}
	}
	/** `session/fork`: DSH copies the session's history up to its last finished turn; the copy is followed like `session/resume`. */
	async fork(sessionId, cwd, mcpServers) {
		const path = await directory(cwd);
		const mcp = await this.declarations(mcpServers, path);
		let forked;
		try {
			forked = (await this.host.controller.fork({ sessionId })).sessionId;
		} catch (error) {
			const code = record(error).code;
			if (code === "session/not-found" || code === "gateway/not-found") throw RequestError.invalidParams(void 0, "DSH 中没有这个会话。");
			throw new HostError(`DSH 无法复制这个会话：${hostMessage(error)}`);
		}
		this.ensureOpen();
		return {
			sessionId: forked,
			configOptions: await this.open(forked, path, void 0, false, mcp)
		};
	}
	/** DSH's own session list: top-level, non-archived conversations, newest first. */
	async list(cwd, cursor, signal) {
		let filter;
		if (cwd !== void 0 && cwd !== null) {
			if (typeof cwd !== "string" || !isAbsolute(cwd)) throw RequestError.invalidParams(void 0, "cwd 必须是绝对路径。");
			filter = await canonical(cwd);
		}
		const offset = decodeCursor(cursor);
		const { items } = await this.host.controller.list({}, signal);
		const workspaceSessions = new Set(this.host.workspaces.list().flatMap((workspace) => workspace.sessionIds));
		const candidates = items.filter((item) => this.listable(item, workspaceSessions));
		const resolved = /* @__PURE__ */ new Map();
		const directoryOf = (path) => {
			let value = resolved.get(path);
			if (!value) resolved.set(path, value = canonical(path));
			return value;
		};
		const rows = (filter === void 0 ? candidates : (await Promise.all(candidates.map(async (item) => await directoryOf(item.cwd) === filter ? item : void 0))).filter((item) => item !== void 0)).sort((a, b) => b.updatedAt - a.updatedAt);
		return {
			sessions: rows.slice(offset, offset + LIST_PAGE).map((item) => {
				const title = item.projections?.values.title;
				return {
					sessionId: item.sessionId,
					cwd: item.cwd,
					updatedAt: new Date(item.updatedAt).toISOString(),
					...typeof title === "string" && title ? { title } : {}
				};
			}),
			...offset + LIST_PAGE < rows.length ? { nextCursor: encodeCursor(offset + LIST_PAGE) } : {}
		};
	}
	async update(sessionId, update) {
		if (this.sessions.has(sessionId) && update.sessionUpdate === "session_info_update" && typeof update.title === "string" && this.titles.get(sessionId) !== update.title) {
			this.titles.set(sessionId, update.title);
			this.changed();
		}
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
	/** A client that stops reading would make DSH buffer its updates without limit. */
	overloaded() {
		this.close().catch((error) => this.log.debug("agent-bridge: closing an overloaded connection failed", error));
	}
	/** DSH changed its command registry: refresh every followed session's slash menu. */
	refreshCommands() {
		for (const session of this.sessions.values()) session.refreshCommands();
	}
	/** Release every followed session; a prompt this client started is cancelled, as ACP requires on disconnect. */
	close() {
		return this.closing ??= (async () => {
			const sessions = [...this.sessions.values()];
			this.sessions.clear();
			this.titles.clear();
			this.changed();
			await Promise.allSettled(sessions.map((session) => session.close()));
			this.connection?.close();
		})();
	}
};
// src/logs/sanitize.ts
/** Secret redaction and safe error diagnostics for runtime and pre-startup logs. */
const SENSITIVE_FIELD_KEY_RE = /^(?:.*(?:token|secret|password|passwd|api_?key|private_?key|authorization|cookie)|env)$/iu;
const ERROR_CODE_RE = /^[A-Z][A-Z0-9_]{0,79}$/u;
const STACK_FRAME_RE = /^\s+at .+:\d+:\d+\)?$/u;
function sanitizeLogLine(text, secrets = []) {
	let safe = stripVTControlCharacters(text).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/gu, "");
	for (const secret of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) safe = safe.split(secret).join("[REDACTED]").split(encodeURIComponent(secret)).join("[REDACTED]");
	return safe.replace(/(?:mt_[A-Za-z0-9._-]+|mtun_[A-Za-z0-9._-]+)/gu, "[REDACTED]").replace(/(\b(?:Bearer|Basic)\s+)[^\s,"'{}]+/giu, "$1[REDACTED]").replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/giu, "$1[REDACTED]@").replace(/([?&](?:token|access_token|authToken|connectorToken|key|api_key|password|secret)=)[^\s&#]+/giu, "$1[REDACTED]").replace(/(--(?:(?:access|auth|admin|refresh|connector)[-_]?)?(?:token|password|secret|api[-_]?key)\s+)[^\s,"'{}]+/giu, "$1[REDACTED]").replace(/((?:authorization|bearer|password|passwd|secret|(?:access[_-]?|connector|auth|refresh[_-]?|admin[_-]?)?token|api[_-]?key|private[_-]?key|cookie)["']?\s*[:=]\s*["']?)(?!(?:Bearer|Basic)\s+\[REDACTED\])(?!\[REDACTED\])[^\s,"'{}&#]+/giu, "$1[REDACTED]");
}
function redactFields(value, secrets = [], seen = /* @__PURE__ */ new WeakSet()) {
	if (typeof value === "string") return sanitizeLogLine(value, secrets);
	if (value === null || typeof value !== "object") return value;
	if (seen.has(value)) return "[Circular]";
	seen.add(value);
	if (Array.isArray(value)) return value.map((item) => redactFields(item, secrets, seen));
	const out = {};
	for (const [key, item] of Object.entries(value)) if (SENSITIVE_FIELD_KEY_RE.test(key)) out[key] = "[REDACTED]";
	else out[key] = redactFields(item, secrets, seen);
	return out;
}
function asRecord$1(value) {
	return value && typeof value === "object" ? value : {};
}
/**
* Extract only safe error metadata (error type, uppercase code, up to 12 stack frames, cause chain).
* Raw exception messages and payloads are never retained across logs or diagnostics.
*/
function errorDetails(error, depth = 0, secrets = []) {
	const value = asRecord$1(error);
	const code = typeof value.code === "string" && ERROR_CODE_RE.test(value.code) ? value.code : void 0;
	const stack = error instanceof Error ? error.stack?.split("\n").filter((line) => STACK_FRAME_RE.test(line)).slice(0, 12).map((line) => sanitizeLogLine(line.trim(), secrets)) : void 0;
	return {
		errorType: error instanceof Error ? error.name : typeof error,
		...code ? { errorCode: code } : {},
		...stack && stack.length > 0 ? { stack } : {},
		...value.cause !== void 0 && depth < 3 ? { cause: errorDetails(value.cause, depth + 1, secrets) } : {}
	};
}
function classifyStartupFailure(error, source) {
	const value = asRecord$1(error);
	const cause = asRecord$1(value.cause);
	const code = typeof value.code === "string" ? value.code : typeof cause.code === "string" ? cause.code : void 0;
	const rawMessage = error instanceof Error ? error.message : "";
	if (code === "EADDRINUSE" || /Another DSH bridge owns|EADDRINUSE/u.test(rawMessage)) return {
		code: "BRIDGE_IN_USE",
		message: "本机连接被占用，无法启动。"
	};
	if (code === "EACCES" || code === "EPERM") return {
		code,
		message: "本机连接启动失败：访问权限不足。"
	};
	if (code === "ENOSPC" || code === "EROFS") return {
		code,
		message: "本机连接启动失败：无法保存连接信息。"
	};
	if (source === "bridge") return {
		code: "BRIDGE_START_FAILED",
		message: "本机连接未能启动。"
	};
	return {
		code: "CONNECTOR_START_FAILED",
		message: "Connector 连接失败，详情见下方错误信息和终端输出。"
	};
}
function startupFailureDiagnostic(error, source, event, override, secrets = []) {
	const classified = classifyStartupFailure(error, source);
	const code = override?.code ?? classified.code;
	const message = override?.message ?? classified.message;
	return {
		time: (/* @__PURE__ */ new Date()).toISOString(),
		source,
		event,
		message,
		details: JSON.stringify({
			code,
			...errorDetails(error, 0, secrets)
		})
	};
}
// src/launcher.ts
/**
* The launcher ACP clients start: a tiny script that runs the stdio bridge with
* the Node.js runtime of the DSH process that wrote it. DSH Desktop runs on
* Electron, so a machine without a separate Node.js installation still works.
*
* The script outlives DSH: when DSH stops, the launcher stays so that an editor can
* start DSH again. It does not outlive the plugin: a plugin unloaded while DSH runs
* on withdraws it (see {@link withdrawLauncher}). When the plugin or the app it
* points at is gone anyway, the script says so and exits 1, instead of leaving the
* editor a runtime error.
*/
function launchInfo(target) {
	return {
		version: 1,
		command: target.runtime,
		args: [target.script, ...target.home ? ["--home", target.home] : []],
		env: {
			...target.dshHome ? { DSH_HOME: target.dshHome } : {},
			...target.electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}
		}
	};
}
const PLUGIN = "@agents-anywhere/dsh-agent-bridge";
function posixQuote(value) {
	return `'${value.replaceAll("'", `'\\''`)}'`;
}
/** Batch files expand `%`; Windows paths cannot contain `"`. */
function batchQuote(value) {
	return `"${value.replaceAll("%", "%%")}"`;
}
/** Text for an unquoted `echo` in a batch file. */
function batchEcho(value) {
	return value.replace(/[\^&|<>]/gu, "^$&").replaceAll("%", "%%");
}
function missingPlugin(script) {
	return `dsh-agent-bridge: 找不到插件文件 ${script}：插件可能已从 DSH 中移除。请在 DSH 中重新安装并启用插件 ${PLUGIN}，DSH 会重新生成这个启动脚本。`;
}
function missingRuntime(runtime) {
	return /\/\.mount_[^/]+\//u.test(runtime) ? `dsh-agent-bridge: DSH 没有在运行：AppImage 版的 DSH 运行时才能使用这个启动脚本，请先打开 DSH。` : `dsh-agent-bridge: 找不到 DSH 程序 ${runtime}：DSH 可能已卸载或移动。打开 DSH 后会重新生成这个启动脚本。`;
}
function launcherScript(target, platform = process.platform) {
	const checkRuntime = (platform === "win32" ? win32 : posix).isAbsolute(target.runtime);
	if (platform === "win32") return [
		"@echo off",
		"rem Generated by @agents-anywhere/dsh-agent-bridge; DSH rewrites it whenever the plugin starts.",
		"setlocal",
		`if not exist ${batchQuote(target.script)} goto missing_plugin`,
		...checkRuntime ? [`if not exist ${batchQuote(target.runtime)} goto missing_runtime`] : [],
		...target.electron ? ["set ELECTRON_RUN_AS_NODE=1"] : [],
		...target.dshHome ? [`set ${batchQuote(`DSH_HOME=${target.dshHome}`)}`] : [],
		`${batchQuote(target.runtime)} ${batchQuote(target.script)}${target.home ? ` --home ${batchQuote(target.home)}` : ""} %*`,
		"exit /b %ERRORLEVEL%",
		":missing_plugin",
		"chcp 65001 >nul",
		`>&2 echo ${batchEcho(missingPlugin(target.script))}`,
		"exit /b 1",
		":missing_runtime",
		"chcp 65001 >nul",
		`>&2 echo ${batchEcho(missingRuntime(target.runtime))}`,
		"exit /b 1",
		""
	].join("\r\n");
	return [
		"#!/bin/sh",
		"# Generated by @agents-anywhere/dsh-agent-bridge; DSH rewrites it whenever the plugin starts.",
		`if [ ! -f ${posixQuote(target.script)} ]; then printf '%s\\n' ${posixQuote(missingPlugin(target.script))} >&2; exit 1; fi`,
		...checkRuntime ? [`if [ ! -x ${posixQuote(target.runtime)} ]; then printf '%s\\n' ${posixQuote(missingRuntime(target.runtime))} >&2; exit 1; fi`] : [],
		`${target.dshHome ? `DSH_HOME=${posixQuote(target.dshHome)} ` : ""}${target.electron ? "ELECTRON_RUN_AS_NODE=1 " : ""}exec ${posixQuote(target.runtime)} ${posixQuote(target.script)}${target.home ? ` --home ${posixQuote(target.home)}` : ""} "$@"`,
		""
	].join("\n");
}
/** Replace a file atomically. */
async function replaceFile(path, content, mode, platform) {
	const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
	try {
		await writeFile(temporary, content, {
			mode,
			flag: "wx"
		});
		if (platform !== "win32") await chmod(temporary, mode);
		await rename(temporary, path);
	} catch (error) {
		await rm(temporary, { force: true }).catch(() => void 0);
		throw error;
	}
}
/** Replace the launcher and its launch description atomically; returns the launcher's path. */
async function writeLauncher(home, target, platform = process.platform) {
	const path = launcherPath(home, platform);
	await mkdir(dirname(path), {
		recursive: true,
		mode: 448
	});
	await replaceFile(launchInfoPath(home), `${JSON.stringify(launchInfo(target), null, 2)}\n`, 384, platform);
	await replaceFile(path, launcherScript(target, platform), 448, platform);
	return path;
}
/**
* Decide what becomes of the launcher.
* @param own - what the unloading instance wrote.
* @param current - the launcher as it is now; undefined when it is gone.
* @param others - records of the other running instances, newest first.
* @param exists - whether a path exists.
* @returns keep a launcher another instance wrote since; otherwise hand it to the newest other instance whose
* plugin and program still exist, or remove it.
*/
function launcherSuccession(own, current, others, exists, platform = process.platform) {
	if (current === void 0 || current !== launcherScript(own, platform)) return { action: "keep" };
	const absolute = (platform === "win32" ? win32 : posix).isAbsolute;
	const heir = others.map((record) => record.launcher).find((target) => target !== void 0 && exists(target.script) && (!absolute(target.runtime) || exists(target.runtime)));
	return heir ? {
		action: "write",
		target: heir
	} : { action: "remove" };
}
/**
* The plugin instance unloaded while DSH runs on (disabled, removed, uninstalled or reloaded): its launcher has
* nothing behind it any more. Another running instance takes it over, or it is removed together with the
* directories the plugin made once they are empty. Not for a DSH that stops: its launcher stays.
*/
async function withdrawLauncher(home, own, others, platform = process.platform) {
	const path = launcherPath(home, platform);
	const succession = launcherSuccession(own, await readFile(path, "utf8").catch(() => void 0), others, existsSync, platform);
	if (succession.action === "write") await writeLauncher(home, succession.target, platform);
	if (succession.action === "remove") {
		await rm(path, { force: true });
		await rm(launchInfoPath(home), { force: true });
		for (const directory of [
			dirname(path),
			endpointsDirectory(home),
			routerAuthDirectory(home),
			home
		]) await rmdir(directory).catch(() => void 0);
	}
	return succession;
}
// src/router-settings.ts
/** Machine-local Router port preference (`router.json`), independent of auto-start settings. */
function validRouterPort(value) {
	return typeof value === "number" && Number.isInteger(value) && (value === 0 || value >= 1024 && value <= 65535);
}
function parseRouterSettings(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid router settings");
	const port = value.port;
	if (!validRouterPort(port)) throw new Error("Invalid router port: enter 0 for automatic or 1024–65535");
	return { port };
}
const routerStore = createJsonStore({
	filename: "router.json",
	defaults: () => ({ ...DEFAULT_ROUTER_SETTINGS }),
	parse: parseRouterSettings,
	repairHint: "Cannot read router settings; save Listen port in the panel to repair router.json"
});
const readRouterSettings = routerStore.read;
async function writeRouterSettings(home, value) {
	await routerStore.write(home, value);
}
// src/rpc.ts
/**
* The MeshCall service the plugin serves on its local Router, contract version 1
* (see contract.ts): one duplex call carries one ACP connection's JSON-RPC
* messages, unchanged, in both directions.
*/
var __runInitializers = function(thisArg, initializers, value) {
	var useValue = arguments.length > 2;
	for (var i = 0; i < initializers.length; i++) value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
	return useValue ? value : void 0;
};
var __esDecorate = function(ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
	function accept(f) {
		if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected");
		return f;
	}
	var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
	var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
	var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
	var _, done = false;
	for (var i = decorators.length - 1; i >= 0; i--) {
		var context = {};
		for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
		for (var p in contextIn.access) context.access[p] = contextIn.access[p];
		context.addInitializer = function(f) {
			if (done) throw new TypeError("Cannot add initializers after decoration has completed");
			extraInitializers.push(accept(f || null));
		};
		var result = (0, decorators[i])(kind === "accessor" ? {
			get: descriptor.get,
			set: descriptor.set
		} : descriptor[key], context);
		if (kind === "accessor") {
			if (result === void 0) continue;
			if (result === null || typeof result !== "object") throw new TypeError("Object expected");
			if (_ = accept(result.get)) descriptor.get = _;
			if (_ = accept(result.set)) descriptor.set = _;
			if (_ = accept(result.init)) initializers.unshift(_);
		} else if (_ = accept(result)) {
			if (kind === "field") initializers.unshift(_);
			else descriptor[key] = _;
		}
	}
	if (target) Object.defineProperty(target, contextIn.name, descriptor);
	done = true;
};
const payload = z$1.looseObject({});
const infoResponse = z$1.looseObject({
	protocol: z$1.literal(PROTOCOL),
	version: z$1.literal(1),
	acpProtocolVersion: z$1.int().min(0),
	bridgeVersion: z$1.string(),
	runtimeVersion: z$1.string().optional(),
	pid: z$1.int().min(0),
	connections: z$1.int().min(0),
	followed: z$1.int().min(0),
	interactions: z$1.looseObject({
		approvals: z$1.boolean(),
		questions: z$1.boolean()
	})
});
/** The duplex channel as an ACP SDK stream: input items are read, output items are sent. */
function channelStream(channel) {
	const input = channel[Symbol.asyncIterator]();
	return {
		readable: new ReadableStream({
			async pull(controller) {
				try {
					const next = await input.next();
					if (next.done) controller.close();
					else controller.enqueue(next.value);
				} catch (error) {
					controller.error(error);
				}
			},
			async cancel() {
				await input.return?.();
			}
		}),
		writable: new WritableStream({
			async write(message) {
				await channel.send(message).catch(() => void 0);
			},
			async close() {
				await channel.closeSend().catch(() => void 0);
			}
		})
	};
}
let AcpRpcService = (() => {
	let _classDecorators = [service(RPC_SERVICE, {
		targeted: true,
		description: "Agent Client Protocol connections to the DeepSeek Harness this plugin runs in."
	})];
	let _classDescriptor;
	let _classExtraInitializers = [];
	let _classThis;
	let _instanceExtraInitializers = [];
	let _info_decorators;
	let _connect_decorators;
	var AcpRpcService = class {
		static {
			_classThis = this;
		}
		static {
			const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
			_info_decorators = [query({
				description: "Identify the bridge, the DSH it runs in and the ACP version it speaks.",
				request: payload,
				response: infoResponse
			})];
			_connect_decorators = [method.duplex({
				description: "One ACP connection: JSON-RPC messages in both directions until either side ends.",
				reason: "ACP is bidirectional JSON-RPC: the agent sends permission and form requests while client requests are still running.",
				request: payload,
				inputItem: payload,
				outputItem: payload
			})];
			__esDecorate(this, null, _info_decorators, {
				kind: "method",
				name: "info",
				static: false,
				private: false,
				access: {
					has: (obj) => "info" in obj,
					get: (obj) => obj.info
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _connect_decorators, {
				kind: "method",
				name: "connect",
				static: false,
				private: false,
				access: {
					has: (obj) => "connect" in obj,
					get: (obj) => obj.connect
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, {
				kind: "class",
				name: _classThis.name,
				metadata: _metadata
			}, null, _classExtraInitializers);
			AcpRpcService = _classThis = _classDescriptor.value;
			if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, {
				enumerable: true,
				configurable: true,
				writable: true,
				value: _metadata
			});
			__runInitializers(_classThis, _classExtraInitializers);
		}
		server = __runInitializers(this, _instanceExtraInitializers);
		constructor(server) {
			this.server = server;
		}
		async info(_request) {
			return this.server.info();
		}
		async connect(_request, channel, context) {
			await this.server.serve(channelStream(channel), context.signal);
		}
	};
	return _classThis;
})();
// src/stream-settings.ts
/** Machine-local streaming output optimization preference (`stream.json`). */
function parseStreamSettings(value, base = DEFAULT_STREAM_SETTINGS) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid stream settings");
	const record = value;
	if (record.optimizeLargeOutput !== void 0 && typeof record.optimizeLargeOutput !== "boolean") throw new Error("Invalid stream settings: optimizeLargeOutput must be a boolean");
	return { optimizeLargeOutput: record.optimizeLargeOutput ?? base.optimizeLargeOutput };
}
const streamStore = createJsonStore({
	filename: "stream.json",
	defaults: () => ({ ...DEFAULT_STREAM_SETTINGS }),
	parse: (raw) => parseStreamSettings(raw),
	repairHint: "Cannot read stream settings; toggle Streaming optimization in the panel to repair stream.json"
});
const readStreamSettings = streamStore.read;
async function writeStreamSettings(home, patch) {
	return await streamStore.patch(home, patch, parseStreamSettings);
}
// src/bridge.ts
/**
* Plugin lifecycle: start the local MeshCall Router inside the DSH process,
* mount AAP v0.1 and ACP services, publish the discovery record and launcher,
* and close every connection on unload.
*/
function packageVersion(specifier) {
	try {
		return String(createRequire(import.meta.url)(specifier).version) || void 0;
	} catch {
		return;
	}
}
/** The host resolves this peer to its own copy, so it reports the running DSH release. */
const RUNTIME_VERSION = packageVersion("@deepseek-ai/dsh-typert-protocol/package.json");
const BRIDGE_VERSION = packageVersion("@agents-anywhere/dsh-agent-bridge/package.json") ?? "0.0.0";
/** MeshCall diagnostics through the plugin log; request content is never logged. */
var BridgeRpcLogger = class BridgeRpcLogger {
	sink;
	runtimeLogs;
	fields;
	constructor(sink, runtimeLogs, fields = {}) {
		this.sink = sink;
		this.runtimeLogs = runtimeLogs;
		this.fields = fields;
	}
	bind(context) {
		const next = { ...this.fields };
		for (const [key, value] of Object.entries(context)) if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") next[key] = value;
		return new BridgeRpcLogger(this.sink, this.runtimeLogs, next);
	}
	log(level, message, ...args) {
		const safeArgs = args.map((value) => value instanceof Error ? JSON.stringify(errorDetails(value)) : value);
		const formatted = safeArgs.length > 0 ? format(message, ...safeArgs) : message;
		if (level === "error") this.sink.warn(`agent-bridge rpc: ${formatted}`);
		else if (level === "warning") this.sink.info(`agent-bridge rpc: ${formatted}`);
		if (this.runtimeLogs && (level === "error" || level === "warning")) this.runtimeLogs.record({
			source: "bridge",
			level: level === "warning" ? "warn" : "error",
			name: "dsh-bridge.rpc",
			message: formatted,
			...Object.keys(this.fields).length > 0 ? { fields: this.fields } : {}
		});
	}
	debug() {}
	info() {}
	warning(message, ...args) {
		this.log("warning", message, ...args);
	}
	error(message, ...args) {
		this.log("error", message, ...args);
	}
};
/**
* A directory only this user can enter. A symbolic link, a non-directory or a
* directory owned by someone else is refused, never followed or changed.
*/
async function privateDirectory(path) {
	await mkdir(path, {
		recursive: true,
		mode: 448
	});
	if (process.platform === "win32") return;
	const info = await lstat(path);
	if (!info.isDirectory() || process.getuid && info.uid !== process.getuid()) throw new Error(`Bridge directory is not a directory owned by this user: ${path}`);
	if ((info.mode & 63) !== 0) await chmod(path, 448);
}
const AAP_BASE_SERVICES = [AAP_MESHCALL_AGENTS_SERVICE, AAP_MESHCALL_SESSIONS_SERVICE];
const ALL_SERVICES = [
	AAP_MESHCALL_AGENTS_SERVICE,
	AAP_MESHCALL_SESSIONS_SERVICE,
	RPC_SERVICE
];
const STALE_AUTH_GRACE_MS = 6e4;
var AcpBridge = class {
	ctx;
	options;
	log;
	host;
	hub;
	aap;
	connections = /* @__PURE__ */ new Set();
	revision = 0;
	statusInstanceId = randomUUID();
	listeners = /* @__PURE__ */ new Set();
	router;
	published;
	/** The app this instance runs in, once it was identified. */
	applicationId;
	/** What the launcher written by this instance runs, once it was written. */
	launcher;
	closed = false;
	starting;
	constructor(ctx, options, log) {
		this.ctx = ctx;
		this.options = options;
		this.log = log;
		this.host = new DshHost(ctx, log);
		this.hub = new InteractionHub(ctx, log);
		this.aap = new DshAapHandler(this.host, this.hub, log, {
			...RUNTIME_VERSION ? { runtimeVersion: RUNTIME_VERSION } : {},
			bridgeVersion: BRIDGE_VERSION,
			onActivityChanged: this.changed
		});
		ctx.on("commands/change", () => {
			for (const connection of this.connections) connection.refreshCommands();
		}, { global: true });
	}
	aapEndpointInfo() {
		const router = this.router;
		if (!router) return void 0;
		return {
			protocolVersion: "0.1",
			services: AAP_BASE_SERVICES,
			instanceId: router.instanceId,
			routerUrl: router.url,
			httpUrl: router.httpUrl,
			...router.portFallbackReason ? {
				requestedPort: router.requestedPort,
				portFallbackReason: router.portFallbackReason
			} : {}
		};
	}
	get routerPortOverridden() {
		return this.options.routerPort !== void 0 && this.options.routerPort > 0;
	}
	info() {
		const aap = this.aapEndpointInfo();
		return {
			protocol: PROTOCOL,
			version: 1,
			acpProtocolVersion: PROTOCOL_VERSION,
			bridgeVersion: BRIDGE_VERSION,
			...RUNTIME_VERSION ? { runtimeVersion: RUNTIME_VERSION } : {},
			pid: process.pid,
			connections: this.connections.size,
			followed: this.hub.size,
			interactions: this.hub.available,
			...aap ? { aap } : {}
		};
	}
	get ready() {
		return this.published !== void 0 && !this.closed;
	}
	connectionState() {
		const clients = [...this.connections].map((connection) => connection.details());
		const aapStats = this.aap.stats();
		return {
			instanceId: this.statusInstanceId,
			revision: this.revision,
			ready: this.ready,
			connections: clients.length,
			sessions: new Set(clients.flatMap((client) => client.sessions.map((session) => session.id))).size,
			clients,
			aap: {
				activeWatchers: aapStats.activeWatchers,
				trackedSessions: aapStats.trackedSessions
			}
		};
	}
	onConnectionsChanged(listener) {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}
	changed = () => {
		this.revision++;
		for (const listener of this.listeners) try {
			listener();
		} catch (error) {
			this.log.debug("agent-bridge: status listener failed", error);
		}
	};
	get currentApplicationId() {
		return this.applicationId;
	}
	runtimeProfile() {
		const profileCtx = this.ctx.get("profileContext");
		const name = typeof profileCtx?.name === "string" && profileCtx.name.trim() ? profileCtx.name.trim() : void 0;
		const dir = typeof profileCtx?.dir === "string" && profileCtx.dir ? profileCtx.dir : void 0;
		const home = typeof profileCtx?.home === "string" && profileCtx.home ? profileCtx.home : void 0;
		const installAnchor = typeof profileCtx?.installAnchor === "string" && profileCtx.installAnchor ? profileCtx.installAnchor : void 0;
		const startedBundles = Array.isArray(profileCtx?.startedBundles) ? profileCtx.startedBundles.filter((b) => typeof b === "string") : void 0;
		const hasWebApp = Boolean(this.ctx.get("webApp") || this.ctx.get("webServer"));
		const entryScript = process.argv[1] || void 0;
		return {
			...name ? { name } : {},
			...dir ? { dir } : {},
			...home ? { home } : {},
			...installAnchor ? { installAnchor } : {},
			...startedBundles ? { startedBundles } : {},
			hasWebApp,
			...entryScript ? { entryScript } : {}
		};
	}
	get profileName() {
		const info = this.runtimeProfile();
		return info.name || basename(info.dir || process.cwd());
	}
	async ensureApplicationRegistered() {
		if (!this.launcher || this.closed) return void 0;
		const profileInfo = this.runtimeProfile();
		const rawProfileDir = profileInfo.dir ?? process.cwd();
		const profileDirectory = await realpath(rawProfileDir).catch(() => rawProfileDir);
		return this.register(this.launcher.target, profileDirectory, profileInfo);
	}
	async repairLauncher() {
		if (!this.launcher || !this.ready) throw new Error("Bridge is not ready");
		await writeLauncher(this.options.home, this.launcher.target);
	}
	async serve(stream, signal) {
		if (this.closed) throw new Error("The agent bridge is closing.");
		const connection = new AcpConnection(this.host, this.hub, this.log, { version: BRIDGE_VERSION }, this.changed);
		this.connections.add(connection);
		this.options.runtimeLogs?.record({
			source: "bridge",
			level: "info",
			name: "dsh-bridge.acp",
			message: "acp.connection.opened",
			fields: { connections: this.connections.size }
		});
		this.changed();
		const onAbort = () => {
			connection.close().catch((error) => this.log.debug("agent-bridge: connection close failed", error));
		};
		signal.addEventListener("abort", onAbort, { once: true });
		try {
			await connection.serve(stream);
		} finally {
			signal.removeEventListener("abort", onAbort);
			this.connections.delete(connection);
			this.options.runtimeLogs?.record({
				source: "bridge",
				level: "info",
				name: "dsh-bridge.acp",
				message: "acp.connection.closed",
				fields: { connections: this.connections.size }
			});
			this.changed();
		}
	}
	start() {
		return this.starting ??= this.open();
	}
	async open() {
		const home = this.options.home;
		await privateDirectory(home);
		await privateDirectory(routerAuthDirectory(home));
		await this.removeStale();
		const instanceId = randomUUID();
		const streamSettings = await readStreamSettings(home).catch(() => DEFAULT_STREAM_SETTINGS);
		this.aap.setStreamOptimizationEnabled(streamSettings.optimizeLargeOutput);
		const port = this.options.routerPort ?? (await readRouterSettings(home).catch(() => DEFAULT_ROUTER_SETTINGS)).port;
		const router = await startBridgeLocalRouter({
			authFilePath: routerAuthPath(home, instanceId),
			instanceId,
			services: [new AcpRpcService(this), ...createAapMeshServices(this.aap)],
			serviceNames: ALL_SERVICES,
			port,
			...this.options.routerBinaryPath ? { binaryPath: this.options.routerBinaryPath } : {},
			logger: new BridgeRpcLogger(this.options.rpcSinkLog ?? this.log, this.options.runtimeLogs)
		});
		if (this.closed) {
			await router.close().catch(() => void 0);
			return;
		}
		this.router = router;
		this.options.runtimeLogs?.addSecret(router.clientToken);
		if (router.portFallbackReason) this.log.warn(`agent-bridge: configured port ${router.requestedPort} unavailable (${router.portFallbackReason}); using port ${router.port}`);
		this.log.info(`agent-bridge: local MeshCall Router listening at ${router.url} (HTTP ${router.httpUrl})`);
		this.options.runtimeLogs?.record({
			source: "bridge",
			level: "info",
			name: "dsh-bridge",
			message: "bridge.listening",
			fields: { port: router.port }
		});
		const profileInfo = this.runtimeProfile();
		const rawProfileDir = profileInfo.dir ?? process.cwd();
		const profileDirectory = await realpath(rawProfileDir).catch(() => rawProfileDir);
		const dshHome = profileInfo.home ?? resolveDshHome();
		const electron = Boolean(process.versions.electron);
		const runtime = electron && process.env.ELECTRON_RUN_AS_NODE !== "1" ? "node" : process.execPath;
		const launcher = {
			runtime,
			electron: electron && runtime === process.execPath,
			script: fileURLToPath(new URL("./stdio.js", import.meta.url)),
			home,
			dshHome
		};
		const application = await this.register(launcher, profileDirectory, profileInfo);
		const record = {
			v: 1,
			protocol: "meshcall",
			instance_id: instanceId,
			pid: process.pid,
			started_at: (/* @__PURE__ */ new Date()).toISOString(),
			router_url: router.url,
			http_url: router.httpUrl,
			token: router.clientToken,
			services: ALL_SERVICES,
			aap_protocol_version: "0.1",
			bridge_version: BRIDGE_VERSION,
			...RUNTIME_VERSION ? { runtime_version: RUNTIME_VERSION } : {},
			profile_directory: profileDirectory,
			...application ? { application } : {},
			launcher
		};
		this.published = { path: await writeRecord(home, record) };
		const path = await writeLauncher(home, launcher);
		this.launcher = {
			instanceId,
			target: launcher
		};
		this.changed();
		this.log.info(`agent-bridge: ACP/AAP clients can start ${path}`);
	}
	/**
	* Register the app this DSH runs in, for connections to prefer and editors to start. Clients reach this DSH
	* without it, so a failure is only logged. The record names the app all the same: a registration from before
	* stays the one it belongs to.
	*/
	async register(launcher, profileDirectory, profileInfo) {
		let application;
		try {
			application = await identifyApplication(launcher, profileDirectory, BRIDGE_VERSION, profileInfo);
			if (!application) return void 0;
			this.applicationId = application.id;
			await registerApplication(this.options.home, application);
		} catch (error) {
			this.log.warn("agent-bridge: could not register this app for connections and automatic startup", error);
		}
		return application;
	}
	/**
	* The plugin unloaded while DSH runs on (disabled, removed, uninstalled or reloaded): the launcher this
	* instance wrote has nothing behind it. Another running DSH that serves the plugin takes it over; otherwise it
	* is removed. Not called when DSH itself stops: the launcher then stays, to start DSH for the next editor.
	*/
	async withdrawLauncher() {
		const launcher = this.launcher;
		if (!launcher) return;
		this.launcher = void 0;
		const others = (await readRecords(this.options.home)).map((stored) => stored.record).filter((record) => record.instance_id !== launcher.instanceId && processAlive(record.pid));
		if (this.applicationId && !others.some((record) => record.application?.id === this.applicationId)) await unregisterApplication(this.options.home, this.applicationId);
		const registered = await applications(this.options.home);
		const heirs = [...others, ...registered.map((app) => ({ launcher: app.launcher }))];
		const succession = await withdrawLauncher(this.options.home, launcher.target, heirs);
		if (succession.action === "write") this.log.info(`agent-bridge: the launcher now runs ${succession.target.script}`);
		else if (succession.action === "remove") this.log.info("agent-bridge: removed the launcher with the plugin");
	}
	/** Records and router auth files left by DSH processes that exited without unloading the plugin. */
	async removeStale() {
		const liveIds = /* @__PURE__ */ new Set();
		for (const { path, record } of await readRecords(this.options.home)) {
			if (processAlive(record.pid)) {
				liveIds.add(record.instance_id);
				continue;
			}
			await rm(path, { force: true }).catch(() => void 0);
			await rm(routerAuthPath(this.options.home, record.instance_id), { force: true }).catch(() => void 0);
		}
		const authDir = routerAuthDirectory(this.options.home);
		const names = await readdir(authDir).catch(() => []);
		const now = Date.now();
		for (const name of names) {
			if (!name.endsWith(".json") || name.startsWith(".")) continue;
			const instanceId = name.slice(0, -5);
			if (liveIds.has(instanceId)) continue;
			const filePath = join(authDir, name);
			const info = await stat(filePath).catch(() => void 0);
			if (info && now - info.mtimeMs > STALE_AUTH_GRACE_MS) await rm(filePath, { force: true }).catch(() => void 0);
		}
	}
	async close() {
		if (this.closed) return;
		this.closed = true;
		this.changed();
		await this.starting?.catch(() => void 0);
		const published = this.published;
		this.published = void 0;
		if (published) await rm(published.path, { force: true }).catch(() => void 0);
		await Promise.allSettled([...this.connections].map((connection) => connection.close()));
		this.aap.close();
		const router = this.router;
		this.router = void 0;
		await router?.close().catch((error) => this.log.debug("agent-bridge: local Router close failed", error));
		await this.hub.close();
	}
};
// src/desktop/local-runtime.ts
/**
* Read-only view of Agents Anywhere machine & Desktop installation records
* (`~/.agents-anywhere/connector-runtime.json`, with legacy `.agentsanywhere` fallback).
* Derived from `Agents-Anywhere/dsh-bridge-next/src/host/desktop/local-runtime.ts`.
*/
const localRuntimePath = (home = userInfo().homedir) => path.join(home, ".agents-anywhere", "connector-runtime.json");
/** Standalone v3 Desktop installation discovery record (`contracts/aa-v3/desktop-install.md`). */
const desktopV3InstallPath = (home = userInfo().homedir) => path.join(home, ".agents-anywhere", "desktop-v3.json");
function object(value) {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function readJson(file) {
	try {
		const value = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
		if (!object(value)) throw new Error("Invalid local Connector record.");
		return value;
	} catch (error) {
		if (error.code === "ENOENT") return void 0;
		throw new Error("无法读取本机 Connector 记录，请检查文件格式与访问权限。", { cause: error });
	}
}
function ids(value) {
	if (value === void 0) return [];
	if (!Array.isArray(value) || value.some((id) => typeof id !== "string" || !id.trim())) throw new Error("Invalid local Connector IDs.");
	return [...new Set(value.map((id) => id.trim()))];
}
function validateOwner(value) {
	if (!object(value) || !Number.isSafeInteger(value.pid) || Number(value.pid) <= 0 || typeof value.kind !== "string" || typeof value.instanceId !== "string" || !value.instanceId || typeof value.startedAt !== "string" || value.childPid !== void 0 && (!Number.isSafeInteger(value.childPid) || Number(value.childPid) <= 0) || [value.processStartedAt, value.childStartedAt].some((v) => v !== void 0 && typeof v !== "string")) throw new Error("Invalid local Connector owner.");
	return value;
}
function readLocalState(file) {
	const value = readJson(file);
	if (!value) return {
		version: 2,
		connectorIds: []
	};
	if (value.version === void 0 && Number.isSafeInteger(value.pid) && typeof value.kind === "string") {
		const runtime = validateOwner({
			...value,
			instanceId: `legacy-${value.pid}`,
			startedAt: value.startedAt ?? ""
		});
		return {
			version: 2,
			connectorIds: typeof value.connectorId === "string" && value.connectorId ? [value.connectorId] : [],
			runtime
		};
	}
	if (value.version !== 2) throw new Error("Unsupported local Connector record version.");
	if (value.runtime !== void 0) validateOwner(value.runtime);
	return {
		...value,
		version: 2,
		connectorIds: ids(value.connectorIds)
	};
}
/** Read legacy metadata without migrating or rewriting it from a host process. */
function readMachineStateFile(file) {
	const state = readLocalState(file);
	if (state.legacyMachineMigrated === true) return state;
	const legacyRoot = path.join(path.dirname(path.dirname(file)), ".agentsanywhere");
	const machine = readJson(path.join(legacyRoot, "machine.json"));
	const installation = readJson(path.join(legacyRoot, "desktop", "install.json"));
	if (machine && machine.version !== 1) throw new Error("Unsupported legacy machine record version.");
	if (installation && installation.version !== 1) throw new Error("Unsupported legacy installation record version.");
	return {
		...machine,
		...state,
		connectorIds: ids([...ids(machine?.connectorIds), ...state.connectorIds]),
		...state.desktop === void 0 && (machine?.desktop || installation) ? { desktop: machine?.desktop ?? installation } : {}
	};
}
async function readMachineState(home = userInfo().homedir) {
	return readMachineStateFile(localRuntimePath(home));
}
/**
* Read-only load of `~/.agents-anywhere/desktop-v3.json` (`v: 1`).
* Returns `undefined` when the file does not exist (`ENOENT`); throws on malformed JSON or
* unsupported schema version so callers surface corruption explicitly.
*/
async function readDesktopV3Install(home = userInfo().homedir) {
	const file = desktopV3InstallPath(home);
	let raw;
	try {
		raw = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
	} catch (error) {
		if (error.code === "ENOENT") return void 0;
		throw new Error("无法读取 Agents Anywhere v3 桌面端安装记录，请检查文件格式与访问权限。", { cause: error });
	}
	if (!object(raw) || raw.v !== 1) throw new Error("不支持的 Agents Anywhere v3 桌面端安装记录格式。");
	return raw;
}
// src/desktop/process.ts
/**
* Process inspection for Agents Anywhere Desktop (both v3 Electron `Agents Anywhere` / `desktop-v3`
* and v2 `desktop-workbench` recorded in `connector-runtime.json`).
* Derived from `Agents-Anywhere/dsh-bridge-next/src/host/desktop/process.ts`.
*/
const run = promisify(execFile);
const BACKEND_ARGUMENT = /[\\/]backend[\\/]index\.js(?=["'\s]|$)/i;
const CONNECTOR_ARGUMENT = /(?:(?:^|[\s"'\\/])(?:desktop-entry\.mjs|connector\.js|aa-connector)(?:["'\s]|$)|(?:^|\s)--shutdown-on-stdin-close(?:\s|$))/i;
function samePath(left, right, platform) {
	return platform === "win32" ? left.toLowerCase() === right.toLowerCase() : left === right;
}
function isHelperOrSubprocess(candidate) {
	return Boolean(isChromiumHelperArgs(candidate.commandLine) || isCrashpadArgs(candidate.commandLine) || BACKEND_ARGUMENT.test(candidate.commandLine) || CONNECTOR_ARGUMENT.test(candidate.commandLine) || candidate.electronRunAsNode);
}
function hasArgument(commandLine, argument, platform) {
	const line = platform === "win32" ? commandLine.toLowerCase() : commandLine;
	const value = platform === "win32" ? argument.toLowerCase() : argument;
	return [
		value,
		`"${value}"`,
		`'${value}'`
	].some((token) => {
		let offset = line.indexOf(token);
		while (offset !== -1) {
			if ((offset === 0 || /\s/.test(line[offset - 1])) && (offset + token.length === line.length || /\s/.test(line[offset + token.length]))) return true;
			offset = line.indexOf(token, offset + 1);
		}
		return false;
	});
}
function isBundledDevExecutable(executablePath, appPath, platform) {
	const exe = (platform === "win32" ? executablePath.toLowerCase() : executablePath).replaceAll("\\", "/");
	const root = (platform === "win32" ? appPath.toLowerCase() : appPath).replaceAll("\\", "/").replace(/\/+$/u, "");
	return Boolean(root) && exe.startsWith(`${root}/node_modules/`);
}
function matchesLaunchArgument(target, commandLine, argument, platform) {
	if (hasArgument(commandLine, argument, platform)) return true;
	return isBundledDevExecutable(target.executablePath, argument, platform) && hasArgument(commandLine, ".", platform);
}
/** Never confuse Electron renderer/GPU helpers, Connector children, or another Electron app with Main. */
function matchesDesktopProcess(target, candidate, platform) {
	const executableMatches = candidate.executablePath !== void 0 && samePath(candidate.executablePath, target.executablePath, platform);
	const appImageMatches = platform === "linux" && target.packaged && candidate.appImagePath !== void 0 && samePath(candidate.appImagePath, target.executablePath, platform) && candidate.appDir !== void 0 && Boolean(candidate.executablePath?.startsWith(`${candidate.appDir}/`));
	if (!executableMatches && !appImageMatches) return false;
	if (isHelperOrSubprocess(candidate)) return false;
	return target.packaged || target.launchArgs.every((argument) => matchesLaunchArgument(target, candidate.commandLine, argument, platform));
}
function extractCommandPrefix(commandLine, executablePath) {
	return commandLine.startsWith(executablePath) && /^\s|$/.test(commandLine.slice(executablePath.length));
}
async function macProcesses() {
	const { stdout } = await run("/bin/ps", [
		"-axo",
		"command=",
		"-ww"
	], {
		timeout: 5e3,
		maxBuffer: 8388608
	});
	return stdout.split("\n").filter(Boolean).map((commandLine) => ({ commandLine }));
}
const MAX_VERIFIED_CACHE = 8;
const VERIFIED_PID_TTL_MS = 3e4;
const verifiedWindowsDesktopPids = /* @__PURE__ */ new Map();
function windowsTargetCacheKey(target) {
	return JSON.stringify([
		target.packaged,
		target.executablePath.toLowerCase(),
		target.launchArgs.map((a) => a.toLowerCase())
	]);
}
function rememberVerifiedPid(key, pid, verifiedAt) {
	if (verifiedWindowsDesktopPids.has(key)) verifiedWindowsDesktopPids.delete(key);
	else if (verifiedWindowsDesktopPids.size >= MAX_VERIFIED_CACHE) {
		const oldest = verifiedWindowsDesktopPids.keys().next().value;
		if (oldest !== void 0) verifiedWindowsDesktopPids.delete(oldest);
	}
	verifiedWindowsDesktopPids.set(key, {
		pid,
		verifiedAt
	});
}
async function isWindowsDesktopRunning(target, deps = {}) {
	const imageName = basename(target.executablePath.replaceAll("\\", "/"));
	const lowerImage = imageName.toLowerCase();
	const env = deps.env ?? process.env;
	const now = (deps.now ?? Date.now)();
	const key = windowsTargetCacheKey(target);
	let tasklistAttempted = false;
	if (/^[\x20-\x7e]+$/u.test(imageName)) {
		tasklistAttempted = true;
		const fast = await (deps.tasklist ?? runTasklist)(env);
		if (fast.code === 0) {
			const parsed = parseTasklistCsv(fast.stdout);
			if (parsed.length > 0) {
				if (!parsed.some((row) => row.image === lowerImage)) {
					verifiedWindowsDesktopPids.delete(key);
					return false;
				}
				const cached = verifiedWindowsDesktopPids.get(key);
				if (cached && now - cached.verifiedAt >= 0 && now - cached.verifiedAt < VERIFIED_PID_TTL_MS && parsed.some((row) => row.pid === cached.pid && row.image === lowerImage)) return true;
			}
		}
	}
	const matched = (await queryWindowsProcesses([imageName], {
		env,
		timeoutMs: 15e3,
		skipTasklist: tasklistAttempted,
		...deps.powershell ? { powershell: deps.powershell } : {}
	})).find((row) => matchesDesktopProcess(target, {
		...row.executablePath ? { executablePath: row.executablePath } : {},
		commandLine: row.command
	}, "win32"));
	if (matched) {
		rememberVerifiedPid(key, matched.pid, now);
		return true;
	}
	verifiedWindowsDesktopPids.delete(key);
	return false;
}
async function readLinuxCandidate(pid, target) {
	try {
		const args = (await readFile(`/proc/${pid}/cmdline`)).toString("utf8").split("\0").filter(Boolean);
		if (!args.length || args.some((arg) => arg.startsWith("--type="))) return null;
		const executablePath = await readlink(`/proc/${pid}/exe`);
		const candidate = {
			executablePath,
			commandLine: args.join(" ")
		};
		if (target.packaged && target.executablePath.toLowerCase().endsWith(".appimage") && executablePath !== target.executablePath) {
			const environment = (await readFile(`/proc/${pid}/environ`)).toString("utf8").split("\0");
			const appImagePath = environment.find((value) => value.startsWith("APPIMAGE="))?.slice(9);
			const appDir = environment.find((value) => value.startsWith("APPDIR="))?.slice(7);
			const electronRunAsNode = environment.some((value) => value === "ELECTRON_RUN_AS_NODE=1");
			if (appImagePath) candidate.appImagePath = appImagePath;
			if (appDir) candidate.appDir = appDir;
			if (electronRunAsNode) candidate.electronRunAsNode = true;
		}
		return candidate;
	} catch (error) {
		if (!error || typeof error !== "object" || !("code" in error) || ![
			"ENOENT",
			"EACCES",
			"EPERM"
		].includes(String(error.code))) throw error;
		return null;
	}
}
async function linuxProcesses(target) {
	const processes = [];
	const entries = await readdir("/proc");
	for (const pid of entries) {
		if (!/^[1-9]\d*$/.test(pid)) continue;
		const candidate = await readLinuxCandidate(pid, target);
		if (candidate) processes.push(candidate);
	}
	return processes;
}
/** A failed process query must not turn an installation record into proof of a live app. */
async function isDesktopRunning(target, platform = process.platform, deps) {
	if (platform === "win32") return isWindowsDesktopRunning(target, deps);
	return (platform === "darwin" ? await macProcesses() : platform === "linux" ? await linuxProcesses(target) : []).some((candidate) => {
		if (platform === "darwin") {
			if (!extractCommandPrefix(candidate.commandLine, target.executablePath)) return false;
			return matchesDesktopProcess(target, {
				...candidate,
				executablePath: target.executablePath
			}, platform);
		}
		return matchesDesktopProcess(target, candidate, platform);
	});
}
// src/desktop/detect.ts
/**
* Read-only detection of Agents Anywhere Desktop (v3 or v2).
*
* Resolution order:
* 1. `~/.agents-anywhere/desktop-v3.json` (`contracts/aa-v3/desktop-install.md`, v3-exclusive):
*    validates installation & silent-launch args (`silentLaunchArgs`); reports `running` when alive,
*    `installed` when packaged & stopped, and `absent` when unpackaged dev & stopped (or missing on disk).
* 2. Fallback to `~/.agents-anywhere/connector-runtime.json`'s `desktop` record (with legacy
*    `.agentsanywhere` fallback via `readMachineState`): reports `running` whenever alive, and
*    `installed` for packaged v3 records even before `desktop-v3.json` was written.
*/
function hasCode(error, code) {
	return Boolean(error && typeof error === "object" && "code" in error && error.code === code);
}
function explicitScheme(record) {
	const candidates = [record["scheme"], record["appId"]];
	for (const raw of candidates) if (raw === "dev.agentsanywhere.desktop.v3" || raw === "agents-anywhere-desktop") return raw;
}
function inferScheme(executablePath, launchArgs) {
	const joined = `${executablePath}\n${launchArgs.join("\n")}`.replaceAll("\\", "/");
	if (/desktop-workbench/iu.test(joined)) return "agents-anywhere-desktop";
	if (/desktop-v3|agents[- ]anywhere\.app|agents anywhere\.exe|agentsanywhere|(?:^|\/)agents-anywhere$/imu.test(joined)) return "dev.agentsanywhere.desktop.v3";
	return "agents-anywhere-desktop";
}
async function detectMacBundleScheme(executablePath, launchArgs) {
	const plistPath = posix.resolve(posix.dirname(executablePath), "..", "Info.plist");
	try {
		const text = await readFile(plistPath, "utf8");
		if (/dev\.agentsanywhere\.workbench|agents-anywhere-desktop/u.test(text) && !/dev\.agentsanywhere\.desktop\.v3/u.test(text)) return "agents-anywhere-desktop";
	} catch {}
	return inferScheme(executablePath, launchArgs);
}
async function validateDesktopRecord(record, platform, defaultV3) {
	if (record["platform"] !== platform || typeof record["executablePath"] !== "string" || !isAbsolute(record["executablePath"])) return {
		ok: false,
		kind: "error",
		message: "桌面端安装记录无效，请打开一次 Agents Anywhere 桌面端后重试。"
	};
	const executablePath = record["executablePath"];
	try {
		if (!(await stat(executablePath)).isFile()) return {
			ok: false,
			kind: "error",
			message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
		};
		await access(executablePath, platform === "win32" ? constants.F_OK : constants.X_OK);
	} catch (error) {
		if (hasCode(error, "ENOENT")) return {
			ok: false,
			kind: "missing",
			message: "桌面端已不在原安装位置，将使用插件内 Connector。"
		};
		return {
			ok: false,
			kind: "error",
			message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
		};
	}
	if (record["packaged"] !== void 0 && typeof record["packaged"] !== "boolean") return {
		ok: false,
		kind: "error",
		message: "桌面端安装记录无效，请打开一次 Agents Anywhere 桌面端后重试。"
	};
	const packaged = record["packaged"] !== false;
	const rawAppPath = record["appPath"];
	let appPath;
	if (packaged === false) {
		if (typeof rawAppPath !== "string" || !isAbsolute(rawAppPath)) return {
			ok: false,
			kind: "error",
			message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
		};
		try {
			if (!(await stat(rawAppPath)).isDirectory()) return {
				ok: false,
				kind: "error",
				message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
			};
		} catch (error) {
			if (hasCode(error, "ENOENT")) return {
				ok: false,
				kind: "missing",
				message: "桌面端已不在原安装位置，将使用插件内 Connector。"
			};
			return {
				ok: false,
				kind: "error",
				message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
			};
		}
		appPath = rawAppPath;
	} else if (typeof rawAppPath === "string" && isAbsolute(rawAppPath)) appPath = rawAppPath;
	const launchArgs = record["launchArgs"];
	if (launchArgs !== void 0 && (!Array.isArray(launchArgs) || launchArgs.some((arg) => typeof arg !== "string" || !arg))) return {
		ok: false,
		kind: "error",
		message: "桌面端启动参数无效，请打开一次 Agents Anywhere 桌面端后重试。"
	};
	if (!packaged && !launchArgs?.includes(appPath)) return {
		ok: false,
		kind: "error",
		message: "桌面端启动参数无效，请打开一次 Agents Anywhere 桌面端后重试。"
	};
	const rawSilentArgs = record["silentLaunchArgs"];
	let silentLaunchArgs;
	if (rawSilentArgs !== void 0) {
		if (!Array.isArray(rawSilentArgs) || rawSilentArgs.some((arg) => typeof arg !== "string" || !arg.trim())) return {
			ok: false,
			kind: "error",
			message: "桌面端静默启动参数无效，请打开一次 Agents Anywhere 桌面端后重试。"
		};
		if (rawSilentArgs.length > 0) silentLaunchArgs = rawSilentArgs;
	}
	const version = typeof record["version"] === "string" && record["version"].trim() ? record["version"].trim() : void 0;
	const args = launchArgs ?? [];
	return {
		ok: true,
		target: {
			executablePath,
			launchArgs: args,
			packaged,
			scheme: explicitScheme(record) ?? (defaultV3 ? "dev.agentsanywhere.desktop.v3" : platform === "darwin" && packaged ? await detectMacBundleScheme(executablePath, args) : inferScheme(executablePath, args)),
			...appPath !== void 0 ? { appPath } : {},
			...version !== void 0 ? { version } : {},
			...silentLaunchArgs !== void 0 ? { silentLaunchArgs } : {}
		}
	};
}
async function resolveDetectionForTarget(target, platform, running) {
	let alive;
	try {
		alive = await running(target, platform);
	} catch {
		return {
			status: "error",
			message: "无法确认 Agents Anywhere 桌面端是否正在运行，请检查进程查询权限后重试。"
		};
	}
	if (alive) return {
		status: "running",
		...target,
		message: "Agents Anywhere 桌面端正在运行，已交由桌面端管理本机设备。"
	};
	if (target.packaged && target.scheme === "dev.agentsanywhere.desktop.v3") return {
		status: "installed",
		...target,
		message: "已检测到 Agents Anywhere 桌面端，已交由桌面端管理本机设备。"
	};
	return {
		status: "absent",
		message: "Agents Anywhere 桌面端未运行，可以在插件中管理本机设备。"
	};
}
/**
* Validate Desktop v3 (`desktop-v3.json`) or fallback (`connector-runtime.json`) installation records
* and check whether the Desktop main process is currently alive.
*
* Packaged v3 installations return `installed` while stopped (so the plugin yields and may silently
* launch Desktop with `silentLaunchArgs`), while unpackaged dev builds only yield while `running`.
*/
async function detectDesktop(home = userInfo().homedir, platform = process.platform, running = isDesktopRunning) {
	let v3MissingMessage;
	try {
		const v3Record = await readDesktopV3Install(home);
		if (v3Record) {
			const validated = await validateDesktopRecord(v3Record, platform, true);
			if (validated.ok) return await resolveDetectionForTarget(validated.target, platform, running);
			if (validated.kind === "error") return {
				status: "error",
				message: validated.message
			};
			v3MissingMessage = validated.message;
		}
	} catch {
		return {
			status: "error",
			message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
		};
	}
	try {
		const value = (await readMachineState(home))["desktop"];
		if (value !== void 0 && value !== null && (typeof value !== "object" || Array.isArray(value))) throw new Error("安装记录无效");
		const record = value;
		if (!record) return {
			status: "absent",
			message: v3MissingMessage ?? "未找到桌面端安装记录，将使用插件内 Connector。"
		};
		const validated = await validateDesktopRecord(record, platform, false);
		if (!validated.ok) return validated.kind === "missing" ? {
			status: "absent",
			message: validated.message
		} : {
			status: "error",
			message: validated.message
		};
		return await resolveDetectionForTarget(validated.target, platform, running);
	} catch (error) {
		if (hasCode(error, "ENOENT")) return {
			status: "absent",
			message: "桌面端已不在原安装位置，将使用插件内 Connector。"
		};
		return {
			status: "error",
			message: "无法读取或验证桌面端安装记录，请检查文件格式与访问权限。"
		};
	}
}
// src/desktop/launch.ts
/**
* Focus, cold-start, or silently background-launch Agents Anywhere Desktop (v3 or v2).
* Derived from `Agents-Anywhere/dsh-bridge-next/src/host/desktop/launch.ts`.
*/
const V3_DESKTOP_PROTOCOL = "dev.agentsanywhere.desktop.v3";
const V2_DESKTOP_PROTOCOL = "agents-anywhere-desktop";
/** 24 base64url characters, matching Desktop onboarding flow validation. */
function newDesktopFlowId() {
	return randomBytes(18).toString("base64url");
}
function desktopLaunchUrl(scheme, flowId = newDesktopFlowId()) {
	if (scheme === "dev.agentsanywhere.desktop.v3") return `${V3_DESKTOP_PROTOCOL}://`;
	const params = new URLSearchParams({
		source: "dsh-plugin",
		flowId
	});
	return `${V2_DESKTOP_PROTOCOL}://onboarding?${params.toString()}`;
}
/**
* Pure platform command builder for launching Agents Anywhere Desktop silently (`--hidden`)
* or interactively in the foreground.
*/
function buildDesktopLaunchCommands(target, url, platform = process.platform, options = {}) {
	if (options.silent) {
		const silentArgs = target.silentLaunchArgs?.filter((arg) => arg.trim().length > 0) ?? [];
		if (silentArgs.length === 0) throw new Error("Installed Agents Anywhere Desktop does not declare silent launch arguments.");
		if (target.packaged && platform === "darwin") {
			const bundle = target.appPath?.endsWith(".app") ? target.appPath : appBundle(target.executablePath);
			const commands = [];
			if (bundle) commands.push({
				kind: "open",
				command: "/usr/bin/open",
				args: [
					"-g",
					"-a",
					bundle,
					"--args",
					...target.launchArgs,
					...silentArgs
				],
				windowsHide: true
			});
			commands.push({
				kind: "spawn",
				command: target.executablePath,
				args: [...target.launchArgs, ...silentArgs],
				windowsHide: false
			});
			return commands;
		}
		return [{
			kind: "spawn",
			command: target.executablePath,
			args: [...target.launchArgs, ...silentArgs],
			windowsHide: false
		}];
	}
	if (target.packaged) {
		if (platform === "darwin") {
			const bundle = target.appPath?.endsWith(".app") ? target.appPath : appBundle(target.executablePath);
			if (target.scheme === "dev.agentsanywhere.desktop.v3") return [
				...bundle ? [{
					kind: "open",
					command: "/usr/bin/open",
					args: ["-a", bundle],
					windowsHide: true
				}] : [],
				{
					kind: "open",
					command: "/usr/bin/open",
					args: [url],
					windowsHide: true
				},
				{
					kind: "spawn",
					command: target.executablePath,
					args: [...target.launchArgs, url],
					windowsHide: false
				}
			];
			return [
				{
					kind: "open",
					command: "/usr/bin/open",
					args: [url],
					windowsHide: true
				},
				...bundle ? [{
					kind: "open",
					command: "/usr/bin/open",
					args: ["-a", bundle],
					windowsHide: true
				}] : [],
				{
					kind: "spawn",
					command: target.executablePath,
					args: [...target.launchArgs, url],
					windowsHide: false
				}
			];
		}
		if (platform === "win32") {
			if (target.scheme === "dev.agentsanywhere.desktop.v3") return [{
				kind: "spawn",
				command: target.executablePath,
				args: [...target.launchArgs],
				windowsHide: false
			}];
			return [{
				kind: "spawn",
				command: target.executablePath,
				args: [...target.launchArgs, url],
				windowsHide: false
			}];
		}
		if (platform === "linux") {
			if (target.scheme === "dev.agentsanywhere.desktop.v3") return [
				{
					kind: "spawn",
					command: target.executablePath,
					args: [...target.launchArgs],
					windowsHide: false
				},
				{
					kind: "open",
					command: "xdg-open",
					args: [url],
					windowsHide: true
				},
				{
					kind: "spawn",
					command: target.executablePath,
					args: [...target.launchArgs, url],
					windowsHide: false
				}
			];
			return [{
				kind: "open",
				command: "xdg-open",
				args: [url],
				windowsHide: true
			}, {
				kind: "spawn",
				command: target.executablePath,
				args: [...target.launchArgs, url],
				windowsHide: false
			}];
		}
	}
	return [{
		kind: "spawn",
		command: target.executablePath,
		args: [...target.launchArgs, url],
		windowsHide: false
	}];
}
async function openWithHandler(command, args) {
	await promisify(execFile)(command, [...args], {
		timeout: 5e3,
		windowsHide: true,
		env: launchEnvironment(process.env)
	});
}
async function spawnDetached(executablePath, args, windowsHide) {
	await new Promise((resolve, reject) => {
		const child = spawn(executablePath, [...args], {
			detached: true,
			stdio: "ignore",
			windowsHide,
			env: launchEnvironment(process.env)
		});
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
	});
}
/**
* Launch, silently background-start, or focus Agents Anywhere Desktop (v3 or v2).
*/
const launchDesktop = async (target, url, options = {}) => {
	const commands = buildDesktopLaunchCommands(target, url, process.platform, options);
	let lastError;
	for (const step of commands) try {
		if (step.kind === "open") await openWithHandler(step.command, step.args);
		else await spawnDetached(step.command, step.args, step.windowsHide);
		return;
	} catch (error) {
		lastError = error;
	}
	throw lastError instanceof Error ? lastError : new Error(String(lastError ?? "Failed to launch Agents Anywhere Desktop"));
};
// src/connector-bundled-meta.ts
/** Auto-generated by scripts/vendor-connector.mjs. */
const BUNDLED_CONNECTOR_META = {
	version: "3.0.0-beta.8",
	commit: "7952c06ab271c93a5d7b6e70979fcc9a6cfd3d48",
	localAdminProtocol: 1
};
const MAX_BUNDLE_BYTES = 10485760;
const DEFAULT_CONNECTOR_FEED_URLS = ["https://raw.githubusercontent.com/anywhere-labs/dsh-agent-bridge/connector-dist/connector-manifest.json", "https://cdn.jsdelivr.net/gh/anywhere-labs/dsh-agent-bridge@connector-dist/connector-manifest.json"];
const ALLOWED_DOWNLOAD_PREFIXES = [
	"https://raw.githubusercontent.com/anywhere-labs/dsh-agent-bridge/",
	"https://cdn.jsdelivr.net/gh/anywhere-labs/dsh-agent-bridge@",
	"https://www.agents-anywhere.com/"
];
const FETCH_TIMEOUT_MS = 1e4;
const MAX_FAILED_SHAS = 20;
function parseSemver(raw) {
	const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/u.exec(raw.trim());
	if (!match) return void 0;
	const prerelease = match[4] ? match[4].split(".").map((part) => /^\d+$/u.test(part) ? Number(part) : part) : [];
	return {
		major: Number(match[1]),
		minor: Number(match[2]),
		patch: Number(match[3]),
		prerelease
	};
}
function compareParsedSemver(a, b) {
	if (a.major !== b.major) return a.major - b.major;
	if (a.minor !== b.minor) return a.minor - b.minor;
	if (a.patch !== b.patch) return a.patch - b.patch;
	if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0;
	if (a.prerelease.length === 0) return 1;
	if (b.prerelease.length === 0) return -1;
	const len = Math.min(a.prerelease.length, b.prerelease.length);
	for (let i = 0; i < len; i++) {
		const left = a.prerelease[i];
		const right = b.prerelease[i];
		if (left === right) continue;
		if (typeof left === "number" && typeof right === "number") return left - right;
		if (typeof left === "number") return -1;
		if (typeof right === "number") return 1;
		return left < right ? -1 : 1;
	}
	return a.prerelease.length - b.prerelease.length;
}
/** Compare two SemVer strings (`> 0` when `a` is newer). Unparseable values sort lower than valid SemVer. */
function compareConnectorSemver(a, b) {
	const pa = parseSemver(a);
	const pb = parseSemver(b);
	if (!pa && !pb) return a === b ? 0 : a < b ? -1 : 1;
	if (!pa) return -1;
	if (!pb) return 1;
	return compareParsedSemver(pa, pb);
}
/** Whether `installed` satisfies a single npm comparator (`x.y.z`, `^x.y.z`, `~x.y.z`, or `>=x.y.z`). */
function satisfiesDepRange(installed, range) {
	const actual = parseSemver(installed);
	if (!actual) return false;
	const trimmed = range.trim();
	if (!trimmed) return false;
	if (trimmed.startsWith(">=")) {
		const min = parseSemver(trimmed.slice(2));
		return min ? compareParsedSemver(actual, min) >= 0 : false;
	}
	if (trimmed.startsWith("^")) {
		const min = parseSemver(trimmed.slice(1));
		if (!min || compareParsedSemver(actual, min) < 0) return false;
		if (min.major > 0) return actual.major === min.major;
		if (min.minor > 0) return actual.major === 0 && actual.minor === min.minor;
		return actual.major === 0 && actual.minor === 0 && actual.patch === min.patch;
	}
	if (trimmed.startsWith("~")) {
		const min = parseSemver(trimmed.slice(1));
		if (!min || compareParsedSemver(actual, min) < 0) return false;
		return actual.major === min.major && actual.minor === min.minor;
	}
	const exact = parseSemver(trimmed);
	return exact ? compareParsedSemver(actual, exact) === 0 : false;
}
function checkExternalDepsCompatible(required, installed) {
	for (const [pkg, range] of Object.entries(required)) {
		const current = installed[pkg];
		if (!current) return {
			ok: false,
			reason: `Missing required dependency ${pkg} (${range})`
		};
		if (!satisfiesDepRange(current, range)) return {
			ok: false,
			reason: `Incompatible dependency ${pkg}: installed ${current}, requires ${range}`
		};
	}
	return { ok: true };
}
function isNewerConnector(candidate, current) {
	const cmp = compareConnectorSemver(candidate.version, current.version);
	if (cmp > 0) return true;
	if (cmp < 0) return false;
	return Boolean(candidate.commit && candidate.commit !== current.commit);
}
function parseConnectorManifest(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
	const raw = value;
	if (raw.schema !== 1) return void 0;
	if (typeof raw.version !== "string" || !parseSemver(raw.version)) return void 0;
	if (typeof raw.commit !== "string") return void 0;
	if (typeof raw.publishedAt !== "string" || !raw.publishedAt) return void 0;
	if (typeof raw.localAdminProtocol !== "number" || !Number.isInteger(raw.localAdminProtocol) || raw.localAdminProtocol < 1) return;
	if (!raw.externalDeps || typeof raw.externalDeps !== "object" || Array.isArray(raw.externalDeps)) return void 0;
	const deps = {};
	for (const [k, v] of Object.entries(raw.externalDeps)) {
		if (typeof v !== "string" || !v.trim()) return void 0;
		deps[k] = v;
	}
	if (typeof raw.file !== "string" || !/^[A-Za-z0-9._-]+\.(?:mjs|js)$/u.test(raw.file)) return void 0;
	if (typeof raw.sha256 !== "string" || !/^[a-f0-9]{64}$/iu.test(raw.sha256)) return void 0;
	if (typeof raw.size !== "number" || !Number.isInteger(raw.size) || raw.size <= 0 || raw.size > 10485760) return;
	if (raw.bridgeCommit !== void 0 && typeof raw.bridgeCommit !== "string") return void 0;
	if (raw.signature !== void 0 && typeof raw.signature !== "string") return void 0;
	return {
		schema: 1,
		version: raw.version,
		commit: raw.commit,
		...typeof raw.bridgeCommit === "string" ? { bridgeCommit: raw.bridgeCommit } : {},
		publishedAt: raw.publishedAt,
		localAdminProtocol: raw.localAdminProtocol,
		externalDeps: deps,
		file: raw.file,
		sha256: raw.sha256.toLowerCase(),
		size: raw.size,
		...typeof raw.signature === "string" ? { signature: raw.signature } : {}
	};
}
function canonicalManifestPayload(manifest) {
	return `${manifest.schema}\n${manifest.version}\n${manifest.commit}\n${manifest.localAdminProtocol}\n${manifest.sha256}\n${manifest.size}`;
}
function verifyManifestSignature(manifest, publicKeyPem) {
	const key = publicKeyPem?.trim();
	if (!key) return true;
	if (!manifest.signature) return false;
	try {
		return verify(null, Buffer.from(canonicalManifestPayload(manifest), "utf8"), key, Buffer.from(manifest.signature, "base64"));
	} catch {
		return false;
	}
}
function isAllowedBundleUrl(url, allowedOrigin) {
	if (allowedOrigin && url.startsWith(`${allowedOrigin}/`)) return true;
	if (!url.startsWith("https://")) return false;
	return ALLOWED_DOWNLOAD_PREFIXES.some((prefix) => url.startsWith(prefix));
}
function sha256Hex(data) {
	return createHash("sha256").update(data).digest("hex");
}
const DEFAULT_EXTERNAL_DEPS = [
	"meshcall",
	"zod",
	"ws",
	"@xterm/headless",
	"@xterm/addon-serialize",
	"@anthropic-ai/claude-agent-sdk"
];
function resolveInstalledPackageVersion(name, fromUrl = import.meta.url) {
	const req = createRequire(fromUrl);
	try {
		const manifest = req(`${name}/package.json`);
		if (typeof manifest.version === "string") return manifest.version;
	} catch {}
	let entryPath;
	try {
		entryPath = req.resolve(name);
	} catch {
		if (fromUrl === import.meta.url) try {
			entryPath = fileURLToPath(import.meta.resolve(name));
		} catch {}
	}
	if (!entryPath) return void 0;
	let dir = dirname(entryPath);
	for (;;) {
		try {
			const parsed = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
			if (parsed.name === name && typeof parsed.version === "string") return parsed.version;
		} catch {}
		const parent = dirname(dir);
		if (parent === dir) return void 0;
		dir = parent;
	}
}
function defaultInstalledDeps(names = []) {
	const resolved = {};
	for (const name of /* @__PURE__ */ new Set([...DEFAULT_EXTERNAL_DEPS, ...names])) {
		const version = resolveInstalledPackageVersion(name);
		if (version) resolved[name] = version;
	}
	return resolved;
}
function resolveFeedUrls(explicit) {
	if (explicit && explicit.length > 0) return explicit;
	const envUrl = process.env.DSH_BRIDGE_CONNECTOR_FEED_URL?.trim();
	if (envUrl) return [envUrl];
	return DEFAULT_CONNECTOR_FEED_URLS;
}
var ConnectorUpdater = class {
	cacheDir;
	bundledEntryPath;
	bundledMeta;
	feedUrls;
	publicKeyPem;
	fetchImpl;
	log;
	installedDepsCache;
	explicitInstalledDeps;
	checking = false;
	lastCheckedAt;
	lastResult;
	lastMessage;
	currentLaunch;
	constructor(options) {
		this.cacheDir = join(options.bridgeHome, "connector-cache");
		this.bundledEntryPath = options.bundledEntryPath;
		this.bundledMeta = options.bundledMeta ?? BUNDLED_CONNECTOR_META;
		this.feedUrls = resolveFeedUrls(options.feedUrls);
		this.publicKeyPem = options.publicKeyPem ?? "";
		this.explicitInstalledDeps = options.installedDeps;
		this.fetchImpl = options.fetchImpl ?? fetch;
		this.log = options.log ?? silentLog;
		this.currentLaunch = {
			source: "bundled",
			version: this.bundledMeta.version,
			commit: this.bundledMeta.commit
		};
	}
	installedDeps(requiredNames = []) {
		if (this.explicitInstalledDeps) return this.explicitInstalledDeps;
		this.installedDepsCache ??= defaultInstalledDeps(requiredNames);
		for (const name of requiredNames) if (!(name in this.installedDepsCache)) {
			const version = resolveInstalledPackageVersion(name);
			if (version) this.installedDepsCache[name] = version;
		}
		return this.installedDepsCache;
	}
	statePath() {
		return join(this.cacheDir, "state.json");
	}
	async readState() {
		try {
			const raw = JSON.parse(await readFile(this.statePath(), "utf8"));
			const failedShas = Array.isArray(raw.failedShas) ? raw.failedShas.filter((item) => typeof item === "string").slice(0, MAX_FAILED_SHAS) : [];
			const a = raw.active;
			const active = a && typeof a === "object" && typeof a.version === "string" && typeof a.commit === "string" && typeof a.sha256 === "string" && typeof a.size === "number" && typeof a.localAdminProtocol === "number" && typeof a.filePath === "string" && typeof a.baseBundledCommit === "string" ? a : void 0;
			return {
				...active ? { active } : {},
				failedShas
			};
		} catch {
			return { failedShas: [] };
		}
	}
	async writeState(state) {
		await writePrivateJson(this.cacheDir, "state.json", {
			...state.active ? { active: state.active } : {},
			failedShas: state.failedShas.slice(0, MAX_FAILED_SHAS)
		});
	}
	async pruneOldDirs(keepDir) {
		for (const entry of await readdir(this.cacheDir, { withFileTypes: true }).catch(() => [])) {
			if (!entry.isDirectory()) continue;
			const full = join(this.cacheDir, entry.name);
			if (keepDir && full === keepDir) continue;
			await rm(full, {
				recursive: true,
				force: true
			}).catch(() => void 0);
		}
	}
	async resolveLaunch(forceBundled = false) {
		const bundled = {
			source: "bundled",
			version: this.bundledMeta.version,
			commit: this.bundledMeta.commit
		};
		if (forceBundled) {
			this.currentLaunch = bundled;
			return bundled;
		}
		const state = await this.readState();
		const active = state.active;
		if (!active) {
			this.currentLaunch = bundled;
			return bundled;
		}
		if (active.localAdminProtocol !== 1 || state.failedShas.includes(active.sha256)) {
			this.currentLaunch = bundled;
			return bundled;
		}
		// CoreAgent pins the bundled connector (DSH Next desktop approach):
		// hot-update caches ship unpatched builds that bypass local fixes.
		const semverCmp = -1;
		if (!(semverCmp > 0 || semverCmp === 0 && active.commit !== this.bundledMeta.commit && active.baseBundledCommit === this.bundledMeta.commit)) {
			await this.writeState({ failedShas: state.failedShas });
			await this.pruneOldDirs();
			this.currentLaunch = bundled;
			return bundled;
		}
		try {
			const bytes = await readFile(active.filePath);
			if (bytes.length === active.size && sha256Hex(bytes) === active.sha256) {
				const cached = {
					source: "cached",
					overridePath: active.filePath,
					version: active.version,
					commit: active.commit,
					sha256: active.sha256
				};
				this.currentLaunch = cached;
				return cached;
			}
		} catch {}
		await this.writeState({ failedShas: state.failedShas });
		await this.pruneOldDirs();
		this.currentLaunch = bundled;
		return bundled;
	}
	async markFailed(sha256, reason) {
		this.log.warn(`agent-bridge: rolling back cached connector ${sha256.slice(0, 12)}: ${reason}`);
		const state = await this.readState();
		const failedShas = [sha256, ...state.failedShas.filter((item) => item !== sha256)].slice(0, MAX_FAILED_SHAS);
		const active = state.active?.sha256 === sha256 ? void 0 : state.active;
		await this.writeState({
			...active ? { active } : {},
			failedShas
		});
		await rm(join(this.cacheDir, sha256.slice(0, 16)), {
			recursive: true,
			force: true
		}).catch(() => void 0);
		this.lastResult = "error";
		this.lastMessage = `Rolled back cached connector: ${reason}`;
		this.currentLaunch = {
			source: "bundled",
			version: this.bundledMeta.version,
			commit: this.bundledMeta.commit
		};
	}
	async fetchManifest() {
		let lastError;
		for (const url of this.feedUrls) try {
			const response = await this.fetchImpl(url, {
				cache: "no-store",
				signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
			});
			if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
			const parsed = parseConnectorManifest(await response.json());
			if (!parsed) throw new Error(`Invalid connector manifest from ${url}`);
			return {
				manifest: parsed,
				feedUrl: url
			};
		} catch (error) {
			lastError = error;
		}
		throw lastError instanceof Error ? lastError : new Error(String(lastError ?? "No connector feed URL configured"));
	}
	async downloadVerifiedBundle(manifest, primaryFeedUrl) {
		const customFeed = Boolean(process.env.DSH_BRIDGE_CONNECTOR_FEED_URL?.trim()) || this.feedUrls[0] !== DEFAULT_CONNECTOR_FEED_URLS[0];
		const candidates = [primaryFeedUrl, ...this.feedUrls.filter((url) => url !== primaryFeedUrl)];
		let lastError;
		for (const manifestUrl of candidates) try {
			const resolvedUrl = new URL(manifest.file, manifestUrl).href;
			if (!isAllowedBundleUrl(resolvedUrl, customFeed ? new URL(manifestUrl).origin : void 0)) throw new Error(`Blocked untrusted connector download URL: ${resolvedUrl}`);
			const response = await this.fetchImpl(resolvedUrl, {
				cache: "no-store",
				signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
			});
			if (!response.ok) throw new Error(`HTTP ${response.status} from ${resolvedUrl}`);
			if (Number(response.headers.get("content-length") || 0) > 10485760) throw new Error(`Connector bundle exceeds ${MAX_BUNDLE_BYTES} bytes`);
			const bytes = Buffer.from(await response.arrayBuffer());
			if (bytes.length > 10485760) throw new Error(`Connector bundle exceeds ${MAX_BUNDLE_BYTES} bytes`);
			if (bytes.length !== manifest.size) throw new Error(`Connector bundle size mismatch (expected ${manifest.size}, got ${bytes.length})`);
			const actualSha = sha256Hex(bytes);
			if (actualSha !== manifest.sha256) throw new Error(`Connector bundle SHA-256 mismatch (expected ${manifest.sha256}, got ${actualSha})`);
			return bytes;
		} catch (error) {
			lastError = error;
		}
		throw lastError instanceof Error ? lastError : new Error(String(lastError ?? "Failed to download connector bundle"));
	}
	async checkAndDownload() {
		if (this.checking) return {
			status: this.lastResult ?? "up-to-date",
			...this.lastMessage ? { message: this.lastMessage } : {}
		};
		this.checking = true;
		this.lastCheckedAt = (/* @__PURE__ */ new Date()).toISOString();
		try {
			const { manifest, feedUrl } = await this.fetchManifest();
			if (!verifyManifestSignature(manifest, this.publicKeyPem)) {
				const msg = "Connector manifest signature verification failed";
				this.lastResult = "error";
				this.lastMessage = msg;
				return {
					status: "error",
					message: msg
				};
			}
			if (manifest.localAdminProtocol !== 1) {
				const msg = `Connector update requires protocol v${manifest.localAdminProtocol} (plugin supports v1)`;
				this.lastResult = "incompatible";
				this.lastMessage = msg;
				return {
					status: "incompatible",
					version: manifest.version,
					commit: manifest.commit,
					message: msg
				};
			}
			const depCheck = checkExternalDepsCompatible(manifest.externalDeps, this.installedDeps(Object.keys(manifest.externalDeps)));
			if (!depCheck.ok) {
				this.lastResult = "incompatible";
				this.lastMessage = depCheck.reason;
				return {
					status: "incompatible",
					version: manifest.version,
					commit: manifest.commit,
					...depCheck.reason ? { message: depCheck.reason } : {}
				};
			}
			const current = await this.resolveLaunch();
			const state = await this.readState();
			if (state.failedShas.includes(manifest.sha256)) {
				const msg = `Skipping previously failed connector build ${manifest.sha256.slice(0, 12)}`;
				this.lastResult = "up-to-date";
				this.lastMessage = msg;
				return {
					status: "up-to-date",
					version: current.version,
					commit: current.commit,
					message: msg
				};
			}
			if (!isNewerConnector(manifest, current)) {
				this.lastResult = "up-to-date";
				this.lastMessage = void 0;
				return {
					status: "up-to-date",
					version: current.version,
					commit: current.commit
				};
			}
			const bytes = await this.downloadVerifiedBundle(manifest, feedUrl);
			const targetDir = join(this.cacheDir, manifest.sha256.slice(0, 16));
			await mkdir(targetDir, {
				recursive: true,
				mode: 448
			});
			const targetFile = join(targetDir, "connector.mjs");
			const tempFile = join(targetDir, `.connector.${randomUUID()}.tmp`);
			try {
				await writeFile(tempFile, bytes, {
					flag: "wx",
					mode: 384
				});
				await rename(tempFile, targetFile);
			} finally {
				await rm(tempFile, { force: true }).catch(() => void 0);
			}
			await this.writeState({
				active: {
					version: manifest.version,
					commit: manifest.commit,
					sha256: manifest.sha256,
					size: manifest.size,
					localAdminProtocol: manifest.localAdminProtocol,
					filePath: targetFile,
					baseBundledCommit: this.bundledMeta.commit
				},
				failedShas: state.failedShas
			});
			await this.pruneOldDirs(dirname(targetFile));
			this.currentLaunch = {
				source: "cached",
				overridePath: targetFile,
				version: manifest.version,
				commit: manifest.commit,
				sha256: manifest.sha256
			};
			this.lastResult = "updated";
			this.lastMessage = `Updated to ${manifest.version} (${manifest.commit.slice(0, 8)})`;
			return {
				status: "updated",
				version: manifest.version,
				commit: manifest.commit,
				message: this.lastMessage
			};
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			this.lastResult = "error";
			this.lastMessage = message;
			this.log.debug("agent-bridge: connector update check failed", error);
			return {
				status: "error",
				message
			};
		} finally {
			this.checking = false;
		}
	}
	snapshot(autoUpdate) {
		return {
			autoUpdate,
			source: this.currentLaunch.source,
			version: this.currentLaunch.version,
			commit: this.currentLaunch.commit,
			bundledVersion: this.bundledMeta.version,
			bundledCommit: this.bundledMeta.commit,
			checking: this.checking,
			...this.lastCheckedAt ? { lastCheckedAt: this.lastCheckedAt } : {},
			...this.lastResult ? { lastResult: this.lastResult } : {},
			...this.lastMessage ? { lastMessage: this.lastMessage } : {}
		};
	}
};
// src/connector-supervisor.ts
/**
* Supervisor for the embedded `connector-v3` runtime (`aa.v3.LocalAdmin` over local MeshCall).
* Probes `~/.agents-anywhere/connector-v3/local-admin.json` first and yields (`delegated`) whenever
* Agents Anywhere Desktop or an external `aa-connector` process is already running, never spawning
* a duplicate Connector or stopping the external instance.
*/
async function waitWithTimeout(promise, timeoutMs) {
	let timer;
	try {
		return await Promise.race([promise.then(() => true), new Promise((resolve) => {
			timer = setTimeout(() => resolve(false), timeoutMs);
		})]);
	} finally {
		if (timer !== void 0) clearTimeout(timer);
	}
}
/**
* Resolve the server URL passed to `aa.v3.LocalAdmin.login_start`.
* When the caller explicitly provides an empty `serverUrl` (e.g. Cloud sign-in), it overrides
* both previously saved settings and the active/previous status server URL so signing into Cloud
* after a self-hosted session never silently falls back to the old self-hosted server.
*/
function resolveLoginServerUrl(input) {
	if (input.hasExplicitServerUrl) return input.requested || input.defaultServerUrl;
	return input.savedServerUrl || input.statusServerUrl || input.defaultServerUrl;
}
const LOCAL_ADMIN_SERVICE = "aa.v3.LocalAdmin";
const AGENTS_SERVICE = "aa.v3.Agents";
const PROBE_TIMEOUT_MS = 1500;
const READY_TIMEOUT_MS = 2e4;
const RPC_TIMEOUT_MS = 1e4;
const STOP_TIMEOUT_MS = 5e3;
const KILL_TIMEOUT_MS = 2e3;
const DELEGATED_POLL_MS = 5e3;
const DESKTOP_POLL_MS = process.platform === "win32" ? 5e3 : 2500;
const DESKTOP_AUTOSTART_SETTLE_MS = 8e3;
const DESKTOP_OPEN_SETTLE_MS = 2500;
const DESKTOP_SETTLE_POLL_MS = 150;
const AUTO_UPDATE_INITIAL_DELAY_MS = 15e3;
const AUTO_UPDATE_INTERVAL_MS = 216e5;
const PROFILE_REFRESH_TTL_MS = 15e3;
const PROFILE_SYNC_SOFT_WAIT_MS = 1200;
/** Accept only clean HTTP(S) avatar URLs with no whitespace or control characters. */
function sanitizeAvatarUrl(raw) {
	if (typeof raw !== "string") return null;
	const trimmed = raw.trim();
	if (!trimmed || trimmed.length > 2048 || /[\s\u0000-\u001f\u007f]/u.test(trimmed)) return null;
	try {
		const parsed = new URL(trimmed);
		return parsed.protocol === "https:" || parsed.protocol === "http:" ? trimmed : null;
	} catch {
		return null;
	}
}
async function fetchRemoteProfile(serverUrl, accessToken, force) {
	const base = serverUrl.trim().replace(/\/+$/u, "");
	if (!base) return null;
	const url = `${base}/auth/me${force ? "?force=1" : ""}`;
	try {
		const response = await fetch(url, {
			cache: "no-store",
			headers: {
				authorization: `Bearer ${accessToken}`,
				accept: "application/json"
			},
			signal: AbortSignal.timeout(4e3)
		});
		if (!response.ok) return null;
		const data = await response.json().catch(() => void 0);
		if (!data || typeof data !== "object" || typeof data["id"] !== "string" || !data["id"]) return null;
		const name = typeof data["display_name"] === "string" && data["display_name"].trim() ? data["display_name"].trim() : void 0;
		const email = typeof data["email"] === "string" && data["email"].trim() ? data["email"].trim() : void 0;
		const avatar = "avatar" in data ? sanitizeAvatarUrl(data["avatar"]) : void 0;
		return {
			id: data["id"],
			...name !== void 0 ? { name } : {},
			...email !== void 0 ? { email } : {},
			...avatar !== void 0 ? { avatar } : {}
		};
	} catch {
		return null;
	}
}
const ACTIVE_PAIRING_STATUSES = /* @__PURE__ */ new Set([
	"awaiting_allow",
	"pending_reveal",
	"awaiting_approval"
]);
async function readJsonFile(path) {
	try {
		return JSON.parse(await readFile(path, "utf8"));
	} catch {
		return;
	}
}
async function readDiscovery(dataDir) {
	const raw = await readJsonFile(join(dataDir, "local-admin.json"));
	if (raw && raw.v === 1 && typeof raw.router_url === "string" && raw.router_url.length > 0 && typeof raw.admin_token === "string" && raw.admin_token.length > 0 && typeof raw.instance_nonce === "string") return raw;
}
async function readLock(dataDir) {
	const raw = await readJsonFile(join(dataDir, "connector.lock"));
	if (raw && raw.v === 1 && typeof raw.pid === "number" && Number.isInteger(raw.pid) && raw.pid > 0 && typeof raw.instance_nonce === "string") return raw;
}
function toStatusSummary(raw) {
	return {
		pid: raw.pid,
		hostMode: raw.host_mode,
		connectorVersion: raw.connector_version,
		dataDir: raw.data_dir,
		...typeof raw.started_at === "string" ? { startedAt: raw.started_at } : {},
		loggedIn: raw.logged_in,
		online: raw.online,
		mode: raw.mode,
		needsEnrollmentChoice: raw.needs_enrollment_choice,
		serverUrl: raw.server_url,
		user: raw.user ? {
			id: raw.user.id,
			...raw.user.email ? { email: raw.user.email } : {},
			...raw.user.name ? { name: raw.user.name } : {}
		} : null,
		deviceId: raw.device_id,
		deviceName: raw.device_name,
		connection: raw.connection,
		lastError: raw.last_error
	};
}
function toPendingLogin(raw) {
	return {
		serverUrl: raw.server_url,
		userCode: raw.user_code,
		verificationUri: raw.verification_uri,
		verificationUriComplete: raw.verification_uri_complete,
		accessLevel: raw.access_level,
		expiresAt: raw.expires_at
	};
}
function toPairingSummary(raw) {
	return {
		pairingId: raw.pairing_id,
		status: raw.status,
		clientLabel: raw.client_label,
		platform: raw.platform,
		sasCode: raw.sas_code,
		expiresAt: raw.expires_at
	};
}
function parseStderrMessage(stderr) {
	const lines = stderr.trim().split(/\r?\n/u).filter(Boolean);
	for (let i = lines.length - 1; i >= 0; i -= 1) try {
		const parsed = JSON.parse(lines[i]);
		if (parsed?.ok === false && typeof parsed.error?.message === "string" && parsed.error.message) return parsed.error.message;
	} catch {}
	return lines.at(-1);
}
var ConnectorSupervisor = class {
	dataDir;
	bridgeHome;
	entryPath;
	execPath;
	electron;
	defaultServerUrl;
	readyTimeoutMs;
	autoRecover;
	delegatedPollMs;
	desktopPollMs;
	desktopHandoffEnabled;
	updater;
	detectDesktopFn;
	launchDesktopFn;
	desktopAutoStartSettleMs;
	openDesktopSettleMs;
	enableAutoUpdate;
	autoUpdateInitialDelayMs;
	autoUpdateIntervalMs;
	fetchProfileFn;
	profileRefreshTtlMs;
	bootstrapLogs;
	onStartupFailure;
	log;
	mutex = Promise.resolve();
	generation = 0;
	closing = false;
	ownership = "disabled";
	delegatedKind;
	desktopState;
	settings = { ...DEFAULT_CONNECTOR_SETTINGS };
	status;
	pendingLogin;
	pairings = /* @__PURE__ */ new Map();
	agents = [];
	lastAgentsJson = "[]";
	agentListeners = /* @__PURE__ */ new Set();
	lastError;
	startupFailure = null;
	child;
	activeLaunch;
	activeLaunchAt = 0;
	adminMesh;
	watchAbort;
	loginWatchAbort;
	roleTimer;
	roleTickInFlight = false;
	desktopAutoLaunchAttempted = false;
	autoUpdateInitialTimer;
	autoUpdateTimer;
	profileCache;
	profileLastAttempt;
	profileInFlight;
	constructor(options) {
		this.dataDir = options.dataDir;
		this.bridgeHome = options.bridgeHome;
		this.entryPath = options.entryPath;
		this.execPath = options.execPath ?? process.execPath;
		this.electron = options.electron ?? Boolean(process.versions.electron);
		this.defaultServerUrl = options.defaultServerUrl ?? "https://v3.agents-anywhere.com/api/control";
		this.readyTimeoutMs = options.readyTimeoutMs ?? READY_TIMEOUT_MS;
		this.autoRecover = options.autoRecover ?? true;
		this.delegatedPollMs = options.delegatedPollMs ?? DELEGATED_POLL_MS;
		this.desktopPollMs = options.desktopPollMs ?? options.delegatedPollMs ?? DESKTOP_POLL_MS;
		this.desktopHandoffEnabled = options.enableDesktopHandoff ?? (Boolean(options.detectDesktop) || resolve(options.dataDir) === resolve(defaultConnectorDataDir()));
		this.detectDesktopFn = options.detectDesktop ?? (() => detectDesktop());
		this.launchDesktopFn = options.launchDesktop ?? launchDesktop;
		this.desktopAutoStartSettleMs = options.desktopAutoStartSettleMs ?? DESKTOP_AUTOSTART_SETTLE_MS;
		this.openDesktopSettleMs = options.openDesktopSettleMs ?? DESKTOP_OPEN_SETTLE_MS;
		this.desktopState = this.desktopHandoffEnabled ? {
			status: "absent",
			canOpen: false
		} : void 0;
		this.bootstrapLogs = options.bootstrapLogs;
		this.onStartupFailure = options.onStartupFailure;
		this.log = options.log ?? silentLog;
		this.updater = options.updater ?? new ConnectorUpdater({
			bridgeHome: options.bridgeHome,
			bundledEntryPath: options.entryPath,
			log: this.log
		});
		this.enableAutoUpdate = false;
		this.autoUpdateInitialDelayMs = options.autoUpdateInitialDelayMs ?? AUTO_UPDATE_INITIAL_DELAY_MS;
		this.autoUpdateIntervalMs = options.autoUpdateIntervalMs ?? AUTO_UPDATE_INTERVAL_MS;
		this.fetchProfileFn = options.fetchProfile ?? fetchRemoteProfile;
		this.profileRefreshTtlMs = options.profileRefreshTtlMs ?? PROFILE_REFRESH_TTL_MS;
	}
	profileKey(serverUrl, userId) {
		return `${serverUrl.trim().replace(/\/+$/u, "")}\0${userId}`;
	}
	clearProfileCache() {
		this.profileCache = void 0;
		this.profileLastAttempt = void 0;
	}
	shouldSyncProfile(serverUrl, userId, force) {
		if (force) return true;
		const key = this.profileKey(serverUrl, userId);
		const now = Date.now();
		if (this.profileCache?.key === key && now - this.profileCache.fetchedAt < this.profileRefreshTtlMs) return false;
		if (this.profileLastAttempt?.key === key && now - this.profileLastAttempt.at < this.profileRefreshTtlMs) return false;
		return true;
	}
	syncProfileWithToken(serverUrl, userId, getToken, force) {
		const key = this.profileKey(serverUrl, userId);
		if (this.profileInFlight && this.profileInFlight.key === key && (!force || this.profileInFlight.force)) return this.profileInFlight.promise;
		this.profileLastAttempt = {
			key,
			at: Date.now()
		};
		let flight;
		const promise = (async () => {
			try {
				const token = await getToken();
				if (!token || this.closing) return;
				const profile = await this.fetchProfileFn(serverUrl, token, force);
				if (!profile || profile.id !== userId || this.closing) return;
				this.profileCache = {
					key,
					fetchedAt: Date.now(),
					profile
				};
			} catch {} finally {
				if (this.profileInFlight === flight) this.profileInFlight = void 0;
			}
		})();
		flight = {
			key,
			force,
			promise
		};
		this.profileInFlight = flight;
		return promise;
	}
	startupDiagnostic() {
		return this.startupFailure ? { ...this.startupFailure } : null;
	}
	currentAgents() {
		return this.agents.map((item) => ({ ...item }));
	}
	subscribeAgents(listener) {
		this.agentListeners.add(listener);
		return () => {
			this.agentListeners.delete(listener);
		};
	}
	setAgents(next) {
		this.agents = next;
		const json = JSON.stringify(next);
		if (json === this.lastAgentsJson) return;
		this.lastAgentsJson = json;
		const copy = next.map((item) => ({ ...item }));
		for (const listener of this.agentListeners) try {
			listener(copy);
		} catch {}
	}
	setStartupFailure(error, event = "connector.start_failed") {
		if (error === null) {
			if (this.startupFailure === null) return;
			this.startupFailure = null;
			this.onStartupFailure?.(null);
			return;
		}
		this.startupFailure = startupFailureDiagnostic(error, "plugin", event);
		this.onStartupFailure?.({ ...this.startupFailure });
	}
	exclusive(work) {
		const run = this.mutex.then(work, work);
		this.mutex = run.catch(() => void 0);
		return run;
	}
	async loadSettings() {
		try {
			this.settings = await readConnectorSettings(this.bridgeHome);
		} catch (error) {
			this.settings = { ...DEFAULT_CONNECTOR_SETTINGS };
			this.lastError = error instanceof Error ? error.message : String(error);
		}
		return this.settings;
	}
	async fetchAgentsFromMesh(mesh, refresh, timeoutMs) {
		try {
			const tunnel = await mesh.unary(LOCAL_ADMIN_SERVICE, "open_local_tunnel", {
				scopes: [AGENTS_SERVICE],
				ttl_seconds: 300,
				principal: "dsh-agent-bridge-panel"
			}, { timeoutMs });
			if (!tunnel?.device_id) return void 0;
			return (await mesh.unary(AGENTS_SERVICE, refresh ? "refresh_scan" : "list", {}, {
				instance: tunnel.device_id,
				timeoutMs
			})).agents.map(mapAgentInfo);
		} catch {
			return;
		}
	}
	async probeExternal(options) {
		const discovery = await readDiscovery(this.dataDir);
		if (!discovery) return void 0;
		let mesh;
		let timer;
		const work = (async () => {
			mesh = await Mesh.connect(new Router(discovery.router_url), {
				token: discovery.admin_token,
				retry: false
			});
			const status = await mesh.unary(LOCAL_ADMIN_SERVICE, "status", {}, { timeoutMs: PROBE_TIMEOUT_MS });
			const [accessToken, agents] = await Promise.all([(async () => {
				if (options?.syncProfile && status.logged_in && status.user && status.server_url && this.shouldSyncProfile(status.server_url, status.user.id, Boolean(options.forceProfile))) {
					const tokenRes = await mesh.unary(LOCAL_ADMIN_SERVICE, "get_access_token", { min_validity_seconds: 30 }, { timeoutMs: PROBE_TIMEOUT_MS }).catch(() => void 0);
					if (typeof tokenRes?.access_token === "string" && tokenRes.access_token) return tokenRes.access_token;
				}
			})(), this.fetchAgentsFromMesh(mesh, false, PROBE_TIMEOUT_MS)]);
			return {
				status,
				...accessToken ? { accessToken } : {},
				...agents ? { agents } : {}
			};
		})();
		const timeout = new Promise((resolve) => {
			timer = setTimeout(() => resolve(void 0), PROBE_TIMEOUT_MS);
			timer.unref();
		});
		try {
			return await Promise.race([work.catch(() => void 0), timeout]);
		} finally {
			if (timer) clearTimeout(timer);
			work.catch(() => void 0);
			await mesh?.close().catch(() => void 0);
		}
	}
	clearRoleWatch() {
		if (this.roleTimer) {
			clearInterval(this.roleTimer);
			this.roleTimer = void 0;
		}
	}
	clearAutoUpdateWatch() {
		if (this.autoUpdateInitialTimer) {
			clearTimeout(this.autoUpdateInitialTimer);
			this.autoUpdateInitialTimer = void 0;
		}
		if (this.autoUpdateTimer) {
			clearInterval(this.autoUpdateTimer);
			this.autoUpdateTimer = void 0;
		}
	}
	ensureAutoUpdateWatch() {
		if (!this.enableAutoUpdate || this.settings.autoUpdate === false || this.closing) {
			this.clearAutoUpdateWatch();
			return;
		}
		if (this.autoUpdateInitialTimer || this.autoUpdateTimer) return;
		const runTick = () => {
			if (this.closing || this.settings.autoUpdate === false || !this.settings.enabled) return;
			if (this.ownership === "delegated") return;
			this.checkForUpdate().catch(() => void 0);
		};
		if (this.autoUpdateIntervalMs > 0) {
			this.autoUpdateTimer = setInterval(runTick, this.autoUpdateIntervalMs);
			this.autoUpdateTimer.unref();
		}
		if (this.autoUpdateInitialDelayMs >= 0) {
			this.autoUpdateInitialTimer = setTimeout(() => {
				this.autoUpdateInitialTimer = void 0;
				runTick();
			}, this.autoUpdateInitialDelayMs);
			this.autoUpdateInitialTimer.unref();
		}
	}
	ensureRoleWatch() {
		const pollMs = this.desktopHandoffEnabled ? this.desktopPollMs : this.delegatedPollMs;
		if (this.roleTimer || this.closing || pollMs <= 0 || !this.desktopHandoffEnabled && (this.ownership !== "delegated" || !this.autoRecover)) return;
		this.roleTimer = setInterval(() => {
			if (this.roleTickInFlight || this.closing) return;
			this.roleTickInFlight = true;
			this.exclusive(() => this.syncRoleInternal({
				syncDetails: false,
				allowRecover: this.autoRecover
			})).catch(() => void 0).finally(() => {
				this.roleTickInFlight = false;
			});
		}, pollMs);
		this.roleTimer.unref();
	}
	async detectCurrentDesktop() {
		if (!this.desktopHandoffEnabled) return {
			status: "absent",
			message: ""
		};
		return await this.detectDesktopFn().catch((error) => ({
			status: "error",
			message: error instanceof Error ? error.message : String(error)
		}));
	}
	async yieldManagedForDesktop(message) {
		if (this.ownership === "managed" || this.ownership === "starting" || Boolean(this.child)) {
			this.log.info(message);
			this.generation++;
			await this.stopManagedInternal();
		} else {
			this.loginWatchAbort?.abort();
			this.loginWatchAbort = void 0;
		}
	}
	async syncExternalProfile(external, options) {
		if (!external) return;
		const { status, accessToken } = external;
		if (!status.logged_in || !status.user || !status.server_url) {
			this.clearProfileCache();
			return;
		}
		if (!accessToken) return;
		const syncPromise = this.syncProfileWithToken(status.server_url, status.user.id, async () => accessToken, Boolean(options?.forceProfile));
		if (options?.waitForProfile || options?.forceProfile) await Promise.race([syncPromise, setTimeout$1(PROFILE_SYNC_SOFT_WAIT_MS)]);
	}
	async settleDesktopRunning(settleMs, options) {
		const deadline = Date.now() + Math.max(0, settleMs);
		let lastRunning;
		for (;;) {
			if (this.closing) return false;
			const next = await this.detectCurrentDesktop();
			if (next.status === "running") {
				lastRunning = next;
				if (!options?.waitForExternal) {
					await this.applyDesktopRunning(next, options);
					return true;
				}
				const external = await this.probeExternal({
					syncProfile: true,
					...options.forceProfile ? { forceProfile: true } : {}
				});
				if (external || Date.now() >= deadline) {
					await this.applyDesktopRunning(next, options, external);
					return true;
				}
			} else if (next.status === "error") {
				await this.applyDesktopErrorAndStop(next);
				return true;
			}
			const remaining = deadline - Date.now();
			if (remaining <= 0) break;
			await setTimeout$1(Math.min(DESKTOP_SETTLE_POLL_MS, remaining));
		}
		if (lastRunning && !this.closing) {
			await this.applyDesktopRunning(lastRunning, options);
			return true;
		}
		return false;
	}
	async applyDesktopRunning(detected, options, preProbed) {
		await this.yieldManagedForDesktop("agent-bridge: Agents Anywhere Desktop detected; yielding Connector control");
		const external = preProbed ?? await this.probeExternal({
			syncProfile: true,
			...options?.forceProfile ? { forceProfile: true } : {}
		});
		this.ownership = "delegated";
		this.delegatedKind = "desktop";
		this.desktopState = {
			status: "running",
			canOpen: true,
			message: detected.message
		};
		this.status = external ? toStatusSummary(external.status) : void 0;
		this.pendingLogin = void 0;
		this.pairings.clear();
		this.setAgents(external?.agents ?? []);
		this.lastError = void 0;
		this.setStartupFailure(null);
		if (!external) this.clearProfileCache();
		else await this.syncExternalProfile(external, options);
		this.ensureRoleWatch();
	}
	async applyDesktopInstalled(detected, options) {
		await this.yieldManagedForDesktop("agent-bridge: Agents Anywhere Desktop is installed; yielding Connector control");
		this.ownership = "delegated";
		this.delegatedKind = "desktop";
		this.desktopState = {
			status: "installed",
			canOpen: true,
			message: detected.message
		};
		this.status = void 0;
		this.clearProfileCache();
		this.pendingLogin = void 0;
		this.pairings.clear();
		this.setAgents([]);
		this.lastError = void 0;
		this.setStartupFailure(null);
		const silentArgs = detected.silentLaunchArgs?.filter((arg) => arg.trim().length > 0) ?? [];
		if (options?.allowAutoLaunch && this.settings.enabled && !this.desktopAutoLaunchAttempted && detected.packaged && silentArgs.length > 0 && !this.closing) {
			this.desktopAutoLaunchAttempted = true;
			this.log.info(`agent-bridge: silently launching Agents Anywhere Desktop (${silentArgs.join(" ")})`);
			try {
				await this.launchDesktopFn(detected, desktopLaunchUrl(detected.scheme), { silent: true });
				await this.settleDesktopRunning(this.desktopAutoStartSettleMs, {
					waitForExternal: true,
					...options.forceProfile ? { forceProfile: true } : {},
					...options.waitForProfile !== void 0 ? { waitForProfile: options.waitForProfile } : {}
				});
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				this.lastError = message;
				this.log.warn(`agent-bridge: failed to silently launch Agents Anywhere Desktop: ${message}`);
			}
		}
		this.ensureRoleWatch();
	}
	async applyDesktopErrorAndStop(detected) {
		if (this.ownership === "managed" || this.ownership === "starting" || Boolean(this.child)) {
			this.generation++;
			await this.stopManagedInternal();
		}
		this.ownership = "error";
		this.delegatedKind = void 0;
		this.desktopState = {
			status: "error",
			canOpen: false,
			message: detected.message
		};
		this.status = void 0;
		this.clearProfileCache();
		this.pendingLogin = void 0;
		this.pairings.clear();
		this.setAgents([]);
		this.lastError = detected.message;
		this.setStartupFailure(new Error(detected.message), "desktop.detect_failed");
		this.ensureRoleWatch();
	}
	setDelegated(raw, agents) {
		const nextKind = raw.host_mode === "cli" ? "cli" : this.desktopHandoffEnabled ? "external" : "desktop";
		const changed = this.ownership !== "delegated" || this.delegatedKind !== nextKind;
		this.ownership = "delegated";
		this.delegatedKind = nextKind;
		this.status = toStatusSummary(raw);
		this.pendingLogin = void 0;
		this.pairings.clear();
		this.setAgents(agents ?? []);
		this.lastError = void 0;
		this.setStartupFailure(null);
		if (changed) this.log.info(`agent-bridge: connector.delegated (${nextKind})`);
		this.ensureRoleWatch();
	}
	async checkExternalOrLock(options) {
		const external = await this.probeExternal({
			...options?.syncProfile ? { syncProfile: true } : {},
			...options?.forceProfile ? { forceProfile: true } : {}
		});
		if (external) {
			this.setDelegated(external.status, external.agents);
			await this.syncExternalProfile(external, options);
			return true;
		}
		if (!this.desktopHandoffEnabled) this.clearRoleWatch();
		const lock = await readLock(this.dataDir);
		if (lock && processAlive(lock.pid)) {
			this.ownership = "conflict";
			this.delegatedKind = void 0;
			this.status = void 0;
			this.pendingLogin = void 0;
			this.pairings.clear();
			this.setAgents([]);
			this.lastError = `Another Connector process (PID ${lock.pid}) holds connector.lock but did not respond to LocalAdmin probe`;
			return true;
		}
		return false;
	}
	async stopManagedInternal() {
		if (!this.desktopHandoffEnabled) this.clearRoleWatch();
		this.watchAbort?.abort();
		this.watchAbort = void 0;
		this.loginWatchAbort?.abort();
		this.loginWatchAbort = void 0;
		const mesh = this.adminMesh;
		this.adminMesh = void 0;
		if (mesh) await mesh.close().catch(() => void 0);
		const child = this.child;
		this.child = void 0;
		if (!child) return;
		this.bootstrapLogs?.record("stopping managed connector");
		const exited = new Promise((resolve) => {
			if (child.exitCode !== null || child.signalCode !== null) {
				resolve();
				return;
			}
			child.once("exit", () => resolve());
			child.once("error", () => resolve());
		});
		try {
			child.stdin?.end();
		} catch {}
		if (!await waitWithTimeout(exited, STOP_TIMEOUT_MS) && typeof child.exitCode !== "number" && typeof child.signalCode !== "string") {
			if (process.platform === "win32") {
				await terminateProcessTree(child);
				await waitWithTimeout(exited, 500);
			} else {
				try {
					child.kill("SIGTERM");
				} catch {}
				if (!await waitWithTimeout(exited, KILL_TIMEOUT_MS) && typeof child.exitCode !== "number" && typeof child.signalCode !== "string") {
					try {
						child.kill("SIGKILL");
					} catch {}
					await waitWithTimeout(exited, 500);
				}
			}
		}
	}
	startWatchStreams(generation, mesh) {
		this.watchAbort?.abort();
		const abort = new AbortController();
		this.watchAbort = abort;
		const { signal } = abort;
		(async () => {
			try {
				for await (const next of mesh.serverStream(LOCAL_ADMIN_SERVICE, "watch_status", {}, { signal })) {
					if (signal.aborted || generation !== this.generation || this.ownership !== "managed") return;
					this.status = toStatusSummary(next);
					if (next.logged_in) {
						this.pendingLogin = void 0;
						if (next.user && next.server_url && this.shouldSyncProfile(next.server_url, next.user.id, false)) {
							const userId = next.user.id;
							const serverUrl = next.server_url;
							this.syncProfileWithToken(serverUrl, userId, async () => {
								const res = await mesh.unary(LOCAL_ADMIN_SERVICE, "get_access_token", { min_validity_seconds: 30 }, { timeoutMs: PROBE_TIMEOUT_MS }).catch(() => void 0);
								return typeof res?.access_token === "string" && res.access_token ? res.access_token : void 0;
							}, false);
						}
					} else this.clearProfileCache();
				}
			} catch (error) {
				if (!signal.aborted) this.log.debug("agent-bridge: connector watch_status ended", error);
			}
		})();
		(async () => {
			try {
				for await (const event of mesh.serverStream(LOCAL_ADMIN_SERVICE, "watch_pairings", {}, { signal })) {
					if (signal.aborted || generation !== this.generation || this.ownership !== "managed") return;
					if (event.type === "snapshot") {
						this.pairings.clear();
						for (const item of event.pairings) if (ACTIVE_PAIRING_STATUSES.has(item.status)) this.pairings.set(item.pairing_id, toPairingSummary(item));
					} else if (event.type === "pairing_updated") {
						if (ACTIVE_PAIRING_STATUSES.has(event.pairing.status)) this.pairings.set(event.pairing.pairing_id, toPairingSummary(event.pairing));
						else this.pairings.delete(event.pairing.pairing_id);
					} else if (event.type === "lockout") this.lastError = `Pairing temporarily locked (${event.reason ?? "lockout"})`;
				}
			} catch (error) {
				if (!signal.aborted) this.log.debug("agent-bridge: connector watch_pairings ended", error);
			}
		})();
	}
	async syncManagedDetails(mesh, forceProfile = false) {
		const [statusRaw, authRaw, pairingList, agents] = await Promise.all([
			mesh.unary(LOCAL_ADMIN_SERVICE, "status", {}, { timeoutMs: RPC_TIMEOUT_MS }),
			mesh.unary(LOCAL_ADMIN_SERVICE, "auth_status", {}, { timeoutMs: RPC_TIMEOUT_MS }).catch(() => void 0),
			mesh.unary(LOCAL_ADMIN_SERVICE, "list_pairings", { include_terminal: false }, { timeoutMs: RPC_TIMEOUT_MS }).catch(() => void 0),
			this.fetchAgentsFromMesh(mesh, false, RPC_TIMEOUT_MS)
		]);
		this.status = toStatusSummary(statusRaw);
		if (authRaw) this.pendingLogin = authRaw.pending_login ? toPendingLogin(authRaw.pending_login) : void 0;
		if (pairingList) {
			this.pairings.clear();
			for (const item of pairingList.pairings) if (ACTIVE_PAIRING_STATUSES.has(item.status)) this.pairings.set(item.pairing_id, toPairingSummary(item));
		}
		if (this.status.loggedIn && this.status.user && this.status.serverUrl) {
			if (this.shouldSyncProfile(this.status.serverUrl, this.status.user.id, forceProfile)) {
				const userId = this.status.user.id;
				const serverUrl = this.status.serverUrl;
				const syncPromise = this.syncProfileWithToken(serverUrl, userId, async () => {
					const res = await mesh.unary(LOCAL_ADMIN_SERVICE, "get_access_token", { min_validity_seconds: 30 }, { timeoutMs: PROBE_TIMEOUT_MS }).catch(() => void 0);
					return typeof res?.access_token === "string" && res.access_token ? res.access_token : void 0;
				}, forceProfile);
				await Promise.race([syncPromise, setTimeout$1(PROFILE_SYNC_SOFT_WAIT_MS)]);
			}
		} else this.clearProfileCache();
		if (agents) this.setAgents(agents);
	}
	async spawnManaged(generation) {
		const launch = await this.updater.resolveLaunch(false);
		this.activeLaunch = launch;
		this.activeLaunchAt = Date.now();
		try {
			await this.spawnManagedWithLaunch(generation, launch);
		} catch (error) {
			if (launch.source !== "cached" || this.closing || generation !== this.generation) throw error;
			const reason = error instanceof Error ? error.message : String(error);
			await this.updater.markFailed(launch.sha256, reason);
			const bundled = await this.updater.resolveLaunch(true);
			this.activeLaunch = bundled;
			this.activeLaunchAt = Date.now();
			await this.spawnManagedWithLaunch(generation, bundled);
		}
	}
	async spawnManagedWithLaunch(generation, launch) {
		const env = {
			...process.env,
			...this.electron ? { ELECTRON_RUN_AS_NODE: "1" } : {},
			...launch.source === "cached" ? { DSH_BRIDGE_CONNECTOR_OVERRIDE: launch.overridePath } : {},
			AA_CONNECTOR_DATA_DIR: this.dataDir,
			DSH_AGENT_BRIDGE_HOME: this.bridgeHome
		};
		const args = [
			this.entryPath,
			"serve",
			"--rpc",
			"--shutdown-on-stdin-close",
			"--data-dir",
			this.dataDir
		];
		this.bootstrapLogs?.record(`starting connector (${launch.source} ${launch.version} ${launch.commit.slice(0, 8)})`);
		const child = spawn(this.execPath, args, {
			stdio: [
				"pipe",
				"pipe",
				"pipe"
			],
			env,
			windowsHide: true
		});
		this.child = child;
		let stderrBuf = "";
		child.stderr?.setEncoding("utf8");
		child.stderr?.on("data", (chunk) => {
			stderrBuf = `${stderrBuf}${chunk}`.slice(-8192);
			this.bootstrapLogs?.output(chunk);
		});
		const ready = await new Promise((resolve, reject) => {
			let stdoutBuf = "";
			let settled = false;
			const timer = setTimeout(() => {
				finishError(/* @__PURE__ */ new Error(`Connector did not become ready within ${this.readyTimeoutMs}ms`));
			}, this.readyTimeoutMs);
			timer.unref();
			const cleanup = () => {
				clearTimeout(timer);
				child.stdout?.off("data", onStdout);
				child.off("error", onError);
				child.off("exit", onExit);
			};
			const finishError = (err) => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(err);
			};
			const onStdout = (chunk) => {
				stdoutBuf += chunk;
				for (;;) {
					const nl = stdoutBuf.indexOf("\n");
					if (nl === -1) break;
					const line = stdoutBuf.slice(0, nl).trim();
					stdoutBuf = stdoutBuf.slice(nl + 1);
					if (!line) continue;
					try {
						const parsed = JSON.parse(line);
						if (parsed?.v === 1 && parsed.event === "ready" && typeof parsed.router_url === "string" && parsed.router_url && typeof parsed.admin_token === "string" && parsed.admin_token) {
							settled = true;
							cleanup();
							resolve(parsed);
							return;
						}
					} catch {}
				}
			};
			const onError = (err) => finishError(err);
			const onExit = (code, signal) => {
				this.bootstrapLogs?.finish();
				this.bootstrapLogs?.record(`connector exited before ready (${code ?? signal ?? "unknown"})`);
				this.bootstrapLogs?.flush().catch(() => void 0);
				const detail = parseStderrMessage(stderrBuf);
				finishError(new Error(detail ?? `Connector exited before ready (${code ?? signal ?? "unknown"})`));
			};
			child.stdout?.setEncoding("utf8");
			child.stdout?.on("data", onStdout);
			child.once("error", onError);
			child.once("exit", onExit);
		}).catch(async (error) => {
			if (this.child === child) await this.stopManagedInternal();
			throw error;
		});
		if (this.closing || generation !== this.generation) {
			if (this.child === child) await this.stopManagedInternal();
			return;
		}
		this.bootstrapLogs?.addSecret(ready.admin_token);
		this.bootstrapLogs?.record(`connector ready (pid ${child.pid ?? "unknown"})`);
		this.bootstrapLogs?.flush().catch(() => void 0);
		if (this.desktopHandoffEnabled) {
			const detected = await this.detectCurrentDesktop();
			if (this.closing || generation !== this.generation) {
				if (this.child === child) await this.stopManagedInternal();
				return;
			}
			if (detected.status === "running") {
				if (this.child === child) {
					this.generation++;
					await this.stopManagedInternal();
				}
				await this.applyDesktopRunning(detected);
				return;
			}
			if (detected.status === "installed") {
				if (this.child === child) {
					this.generation++;
					await this.stopManagedInternal();
				}
				await this.applyDesktopInstalled(detected);
				return;
			}
			if (detected.status === "error") {
				if (this.child === child) {
					this.generation++;
					await this.stopManagedInternal();
				}
				await this.applyDesktopErrorAndStop(detected);
				return;
			}
		}
		child.once("exit", (code, signal) => {
			this.bootstrapLogs?.finish();
			this.bootstrapLogs?.record(`connector exited (${code ?? signal ?? "unknown"})`);
			this.bootstrapLogs?.flush().catch(() => void 0);
			if (this.child !== child) return;
			this.child = void 0;
			this.watchAbort?.abort();
			this.watchAbort = void 0;
			this.loginWatchAbort?.abort();
			this.loginWatchAbort = void 0;
			const oldMesh = this.adminMesh;
			this.adminMesh = void 0;
			oldMesh?.close().catch(() => void 0);
			if (this.closing || generation !== this.generation) return;
			const detail = parseStderrMessage(stderrBuf);
			this.handleUnexpectedChildExit(generation, detail ?? `Connector exited (${code ?? signal ?? "unknown"})`);
		});
		const mesh = await Mesh.connect(new Router(ready.router_url), {
			token: ready.admin_token,
			retry: false
		});
		if (this.closing || generation !== this.generation || this.child !== child) {
			await mesh.close().catch(() => void 0);
			if (this.child === child) await this.stopManagedInternal();
			return;
		}
		this.adminMesh = mesh;
		try {
			await this.syncManagedDetails(mesh);
		} catch (error) {
			if (this.child === child) await this.stopManagedInternal();
			else await mesh.close().catch(() => void 0);
			throw error;
		}
		if (this.closing || generation !== this.generation || this.child !== child) {
			await mesh.close().catch(() => void 0);
			if (this.child === child) await this.stopManagedInternal();
			return;
		}
		this.ownership = "managed";
		this.delegatedKind = void 0;
		this.lastError = void 0;
		this.setStartupFailure(null);
		this.log.info(`agent-bridge: connector.ready (version ${this.status?.connectorVersion ?? launch.version})`);
		this.startWatchStreams(generation, mesh);
	}
	async handleUnexpectedChildExit(generation, message) {
		await this.exclusive(async () => {
			if (this.closing || generation !== this.generation || this.child) return;
			if (this.desktopHandoffEnabled) {
				const detected = await this.detectCurrentDesktop();
				if (detected.status === "running") {
					await this.applyDesktopRunning(detected);
					return;
				}
				if (detected.status === "installed") {
					await this.applyDesktopInstalled(detected);
					return;
				}
				if (detected.status === "error") {
					await this.applyDesktopErrorAndStop(detected);
					return;
				}
				this.desktopState = {
					status: "absent",
					canOpen: false
				};
			}
			if (await this.checkExternalOrLock()) return;
			if (this.activeLaunch?.source === "cached" && Date.now() - this.activeLaunchAt < 1e4 && this.settings.enabled) {
				const failedSha = this.activeLaunch.sha256;
				this.activeLaunch = void 0;
				await this.updater.markFailed(failedSha, message);
				const nextGen = ++this.generation;
				this.ownership = "starting";
				this.lastError = void 0;
				try {
					const bundled = await this.updater.resolveLaunch(true);
					this.activeLaunch = bundled;
					this.activeLaunchAt = Date.now();
					await this.spawnManagedWithLaunch(nextGen, bundled);
					return;
				} catch (fallbackError) {
					this.ownership = "error";
					this.lastError = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
					this.setStartupFailure(fallbackError, "connector.start_failed");
					return;
				}
			}
			this.ownership = "error";
			this.delegatedKind = void 0;
			this.status = void 0;
			this.pendingLogin = void 0;
			this.pairings.clear();
			this.setAgents([]);
			this.lastError = message;
			this.setStartupFailure(new Error(message), "connector.exited");
			this.log.warn(`agent-bridge: connector exited unexpectedly: ${message}`);
		});
	}
	async syncRoleInternal(options) {
		if (this.closing) return this.snapshot();
		const settings = await this.loadSettings();
		if (this.desktopHandoffEnabled) {
			const detected = await this.detectCurrentDesktop();
			if (detected.status === "running") {
				await this.applyDesktopRunning(detected, {
					...options.forceProfile ? { forceProfile: true } : {},
					waitForProfile: options.syncDetails
				});
				return this.snapshot();
			}
			if (detected.status === "installed") {
				await this.applyDesktopInstalled(detected, {
					allowAutoLaunch: Boolean(options.allowDesktopAutoLaunch),
					...options.forceProfile ? { forceProfile: true } : {},
					waitForProfile: options.syncDetails
				});
				return this.snapshot();
			}
			if (detected.status === "error") {
				await this.applyDesktopErrorAndStop(detected);
				return this.snapshot();
			}
			this.desktopAutoLaunchAttempted = false;
			this.desktopState = {
				status: "absent",
				canOpen: false
			};
		}
		if (this.ownership === "managed" && this.adminMesh && this.child) {
			if (options.syncDetails) try {
				await this.syncManagedDetails(this.adminMesh, Boolean(options.forceProfile));
				this.ensureRoleWatch();
				return this.snapshot();
			} catch (error) {
				this.lastError = error instanceof Error ? error.message : String(error);
				await this.stopManagedInternal();
			}
			else {
				this.ensureRoleWatch();
				return this.snapshot();
			}
		}
		if (await this.checkExternalOrLock({
			syncProfile: true,
			...options.forceProfile ? { forceProfile: true } : {},
			waitForProfile: options.syncDetails
		})) {
			this.ensureRoleWatch();
			return this.snapshot();
		}
		this.delegatedKind = void 0;
		if (settings.enabled && options.allowRecover) {
			const generation = ++this.generation;
			this.ownership = "starting";
			this.lastError = void 0;
			try {
				await this.spawnManaged(generation);
			} catch (error) {
				if (generation === this.generation && !this.closing) {
					this.ownership = "error";
					this.status = void 0;
					this.pendingLogin = void 0;
					this.pairings.clear();
					this.setAgents([]);
					this.lastError = error instanceof Error ? error.message : String(error);
					this.setStartupFailure(error, "connector.start_failed");
					this.log.warn("agent-bridge: failed to take over embedded connector", error);
				}
			}
			this.ensureRoleWatch();
			this.ensureAutoUpdateWatch();
			return this.snapshot();
		}
		if (this.ownership === "delegated" || this.ownership === "conflict" || this.ownership === "error" || !settings.enabled) {
			this.ownership = "disabled";
			this.status = void 0;
			this.pendingLogin = void 0;
			this.pairings.clear();
			this.setAgents([]);
			this.lastError = void 0;
		}
		this.ensureRoleWatch();
		this.ensureAutoUpdateWatch();
		return this.snapshot();
	}
	async start() {
		await this.updater.resolveLaunch().catch(() => void 0);
		return this.exclusive(() => this.syncRoleInternal({
			syncDetails: true,
			allowRecover: true,
			allowDesktopAutoLaunch: true
		}));
	}
	/** Refresh current status; yields to Desktop when running and recovers embedded Connector once it exits. */
	async refresh(options) {
		return this.exclusive(() => this.syncRoleInternal({
			syncDetails: true,
			allowRecover: this.autoRecover,
			...options?.forceProfile ? { forceProfile: true } : {}
		}));
	}
	async openDesktop() {
		return this.exclusive(async () => {
			const detected = await this.detectDesktopFn().catch((error) => ({
				status: "error",
				message: error instanceof Error ? error.message : String(error)
			}));
			if (detected.status === "running") {
				await this.applyDesktopRunning(detected);
				const url = desktopLaunchUrl(detected.scheme);
				await this.launchDesktopFn(detected, url, { silent: false });
				return { url };
			}
			if (detected.status === "installed") {
				await this.applyDesktopInstalled(detected, { allowAutoLaunch: false });
				const url = desktopLaunchUrl(detected.scheme);
				await this.launchDesktopFn(detected, url, { silent: false });
				await this.settleDesktopRunning(this.openDesktopSettleMs, { waitForExternal: false });
				return { url };
			}
			if (detected.status === "error") {
				await this.applyDesktopErrorAndStop(detected);
				throw new Error(detected.message);
			}
			if (this.desktopHandoffEnabled) this.desktopState = {
				status: "absent",
				canOpen: false
			};
			throw new Error(detected.message);
		});
	}
	async setEnabled(enabled) {
		const nextSettings = await this.exclusive(async () => {
			const current = await this.loadSettings();
			return await writeConnectorSettings(this.bridgeHome, {
				...current,
				enabled
			});
		});
		this.settings = nextSettings;
		if (!enabled) return this.exclusive(async () => {
			if (this.desktopHandoffEnabled) {
				const detected = await this.detectCurrentDesktop();
				if (detected.status === "running") {
					await this.applyDesktopRunning(detected);
					return this.snapshot();
				}
				if (detected.status === "installed") {
					await this.applyDesktopInstalled(detected, { allowAutoLaunch: false });
					return this.snapshot();
				}
				if (detected.status === "error") {
					await this.applyDesktopErrorAndStop(detected);
					return this.snapshot();
				}
				this.desktopState = {
					status: "absent",
					canOpen: false
				};
			}
			if (await this.checkExternalOrLock()) {
				this.ensureRoleWatch();
				return this.snapshot();
			}
			this.generation++;
			await this.stopManagedInternal();
			this.ownership = "disabled";
			this.delegatedKind = void 0;
			this.status = void 0;
			this.pendingLogin = void 0;
			this.pairings.clear();
			this.setAgents([]);
			this.lastError = void 0;
			this.setStartupFailure(null);
			this.log.info("agent-bridge: connector.stopped");
			this.ensureRoleWatch();
			return this.snapshot();
		});
		this.desktopAutoLaunchAttempted = false;
		return this.start();
	}
	async setAutoUpdate(enabled) {
		const nextSettings = await this.exclusive(async () => {
			const current = await this.loadSettings();
			return await writeConnectorSettings(this.bridgeHome, {
				...current,
				autoUpdate: enabled
			});
		});
		this.settings = nextSettings;
		this.ensureAutoUpdateWatch();
		return this.snapshot();
	}
	async checkForUpdate() {
		const result = await this.updater.checkAndDownload();
		if (result.status !== "updated" || this.closing) return this.snapshot();
		this.log.info(`agent-bridge: connector.updated (${result.version})`);
		return this.exclusive(async () => {
			if (this.closing || this.ownership !== "managed" || !this.settings.enabled || this.pendingLogin) return this.snapshot();
			this.generation++;
			const generation = this.generation;
			await this.stopManagedInternal();
			this.ownership = "starting";
			this.lastError = void 0;
			try {
				await this.spawnManaged(generation);
			} catch (error) {
				if (generation === this.generation && !this.closing) {
					this.ownership = "error";
					this.status = void 0;
					this.pendingLogin = void 0;
					this.pairings.clear();
					this.setAgents([]);
					this.lastError = error instanceof Error ? error.message : String(error);
					this.setStartupFailure(error, "connector.update_failed");
					this.log.warn("agent-bridge: failed to restart connector after update", error);
				}
			}
			return this.snapshot();
		});
	}
	async requireStandaloneManagedMesh() {
		if (this.desktopHandoffEnabled) {
			const detected = await this.detectCurrentDesktop();
			if (detected.status === "running") await this.applyDesktopRunning(detected);
			else if (detected.status === "installed") await this.applyDesktopInstalled(detected, { allowAutoLaunch: false });
			else if (detected.status === "error") {
				await this.applyDesktopErrorAndStop(detected);
				throw new Error(detected.message);
			}
		}
		return this.requireManagedMesh();
	}
	requireManagedMesh() {
		if (this.ownership === "delegated") throw new Error(this.delegatedKind === "desktop" ? "Connector is managed by Agents Anywhere Desktop" : this.delegatedKind === "external" ? "Connector is managed by another local instance" : "Connector is managed by an external aa-connector process");
		if (this.ownership !== "managed" || !this.adminMesh || !this.child) throw new Error("Embedded Connector is not running");
		return this.adminMesh;
	}
	startLoginWatch(generation, mesh) {
		this.loginWatchAbort?.abort();
		const abort = new AbortController();
		this.loginWatchAbort = abort;
		const { signal } = abort;
		(async () => {
			try {
				for await (const state of mesh.serverStream(LOCAL_ADMIN_SERVICE, "login_watch", {}, { signal })) {
					if (signal.aborted || generation !== this.generation || this.ownership !== "managed") return;
					if (state.status === "pending" || state.status === "slow_down") {
						if (state.auth?.pending_login) this.pendingLogin = toPendingLogin(state.auth.pending_login);
					} else {
						this.pendingLogin = void 0;
						await this.exclusive(async () => {
							if (this.adminMesh === mesh && this.ownership === "managed") await this.syncManagedDetails(mesh).catch(() => void 0);
						});
						return;
					}
				}
			} catch (error) {
				if (!signal.aborted) this.log.debug("agent-bridge: connector login_watch ended", error);
			}
		})();
	}
	async loginStart(serverUrl) {
		return this.exclusive(async () => {
			const mesh = await this.requireStandaloneManagedMesh();
			const current = await this.loadSettings();
			const requested = serverUrl !== void 0 ? normalizeServerUrl(serverUrl) : "";
			if (serverUrl !== void 0) this.settings = await writeConnectorSettings(this.bridgeHome, {
				...current,
				serverUrl: requested
			});
			const effectiveUrl = resolveLoginServerUrl({
				requested,
				hasExplicitServerUrl: serverUrl !== void 0,
				savedServerUrl: this.settings.serverUrl,
				statusServerUrl: this.status?.serverUrl,
				defaultServerUrl: this.defaultServerUrl
			});
			const started = await mesh.unary(LOCAL_ADMIN_SERVICE, "login_start", {
				server_url: effectiveUrl,
				access_level: "device"
			}, { timeoutMs: RPC_TIMEOUT_MS });
			this.pendingLogin = toPendingLogin(started);
			this.lastError = void 0;
			this.startLoginWatch(this.generation, mesh);
			return this.snapshot();
		});
	}
	async loginPoll() {
		return this.exclusive(async () => {
			const mesh = await this.requireStandaloneManagedMesh();
			const state = await mesh.unary(LOCAL_ADMIN_SERVICE, "login_poll", {}, { timeoutMs: RPC_TIMEOUT_MS });
			if (state.status === "pending" || state.status === "slow_down") this.pendingLogin = state.auth?.pending_login ? toPendingLogin(state.auth.pending_login) : this.pendingLogin;
			else {
				this.pendingLogin = void 0;
				if (state.status === "denied") this.lastError = "Login authorization was denied";
				else if (state.status === "expired") this.lastError = "Login code expired; start login again";
			}
			await this.syncManagedDetails(mesh);
			return this.snapshot();
		});
	}
	async loginCancel() {
		return this.exclusive(async () => {
			const mesh = await this.requireStandaloneManagedMesh();
			this.loginWatchAbort?.abort();
			this.loginWatchAbort = void 0;
			await mesh.unary(LOCAL_ADMIN_SERVICE, "login_cancel", {}, { timeoutMs: RPC_TIMEOUT_MS });
			this.pendingLogin = void 0;
			await this.syncManagedDetails(mesh);
			return this.snapshot();
		});
	}
	async goOnline(mode) {
		return this.exclusive(async () => {
			const next = await (await this.requireStandaloneManagedMesh()).unary(LOCAL_ADMIN_SERVICE, "online", mode ? { mode } : {}, { timeoutMs: RPC_TIMEOUT_MS });
			this.status = toStatusSummary(next);
			this.lastError = void 0;
			return this.snapshot();
		});
	}
	async goOffline() {
		return this.exclusive(async () => {
			const next = await (await this.requireStandaloneManagedMesh()).unary(LOCAL_ADMIN_SERVICE, "offline", {}, { timeoutMs: RPC_TIMEOUT_MS });
			this.status = toStatusSummary(next);
			return this.snapshot();
		});
	}
	async logout(unbind) {
		return this.exclusive(async () => {
			const mesh = await this.requireStandaloneManagedMesh();
			this.loginWatchAbort?.abort();
			this.loginWatchAbort = void 0;
			await mesh.unary(LOCAL_ADMIN_SERVICE, "logout", { unbind: Boolean(unbind) }, { timeoutMs: RPC_TIMEOUT_MS });
			this.pendingLogin = void 0;
			this.pairings.clear();
			this.clearProfileCache();
			this.lastError = void 0;
			await this.syncManagedDetails(mesh);
			return this.snapshot();
		});
	}
	async resolvePairing(pairingId, decision, sasCode) {
		return this.exclusive(async () => {
			const mesh = await this.requireStandaloneManagedMesh();
			await mesh.unary(LOCAL_ADMIN_SERVICE, "resolve_pairing", {
				pairing_id: pairingId,
				decision,
				...sasCode ? { sas_code: sasCode } : {}
			}, { timeoutMs: RPC_TIMEOUT_MS });
			await this.syncManagedDetails(mesh);
			return this.snapshot();
		});
	}
	async refreshAgents() {
		return this.exclusive(async () => {
			if (this.ownership === "managed" && this.adminMesh && this.child) {
				const agents = await this.fetchAgentsFromMesh(this.adminMesh, true, RPC_TIMEOUT_MS);
				if (agents) this.setAgents(agents);
				return this.snapshot();
			}
			if (this.ownership === "delegated" && this.desktopState?.status !== "installed") {
				const discovery = await readDiscovery(this.dataDir);
				if (discovery) {
					let mesh;
					try {
						mesh = await Mesh.connect(new Router(discovery.router_url), {
							token: discovery.admin_token,
							retry: false
						});
						const agents = await this.fetchAgentsFromMesh(mesh, true, RPC_TIMEOUT_MS);
						if (agents) this.setAgents(agents);
					} finally {
						await mesh?.close().catch(() => void 0);
					}
				}
				return this.snapshot();
			}
			throw new Error("Connector is not running");
		});
	}
	async setAgentEnabled(agentId, enabled) {
		return this.exclusive(async () => {
			const mesh = await this.requireStandaloneManagedMesh();
			const tunnel = await mesh.unary(LOCAL_ADMIN_SERVICE, "open_local_tunnel", {
				scopes: [AGENTS_SERVICE],
				ttl_seconds: 300,
				principal: "dsh-agent-bridge-panel"
			}, { timeoutMs: RPC_TIMEOUT_MS });
			await mesh.unary(AGENTS_SERVICE, enabled ? "enable" : "disable", { agent_id: agentId }, {
				instance: tunnel.device_id,
				timeoutMs: RPC_TIMEOUT_MS
			});
			const agents = await this.fetchAgentsFromMesh(mesh, false, RPC_TIMEOUT_MS);
			if (agents) this.setAgents(agents);
			return this.snapshot();
		});
	}
	snapshot() {
		let userSnapshot = null;
		if (this.status?.user) {
			const base = this.status.user;
			const cached = this.status.loggedIn && this.status.serverUrl && this.profileCache?.key === this.profileKey(this.status.serverUrl, base.id) ? this.profileCache.profile : void 0;
			const name = cached?.name ?? base.name;
			const email = cached?.email ?? base.email;
			const avatar = cached && "avatar" in cached ? cached.avatar ?? void 0 : base.avatar;
			userSnapshot = {
				id: base.id,
				...email ? { email } : {},
				...name ? { name } : {},
				...avatar ? { avatar } : {}
			};
		}
		return {
			ownership: this.ownership,
			...this.delegatedKind ? { delegatedKind: this.delegatedKind } : {},
			...this.desktopState ? { desktop: { ...this.desktopState } } : {},
			dataDir: this.dataDir,
			defaultServerUrl: this.defaultServerUrl,
			settings: { ...this.settings },
			...this.status ? { status: {
				...this.status,
				user: userSnapshot
			} } : {},
			...this.pendingLogin ? { pendingLogin: { ...this.pendingLogin } } : {},
			pairings: [...this.pairings.values()].map((item) => ({ ...item })),
			...this.agents.length > 0 ? { agents: this.agents.map((item) => ({ ...item })) } : {},
			...this.lastError ? { lastError: this.lastError } : {}
		};
	}
	async close() {
		this.closing = true;
		this.clearRoleWatch();
		this.clearAutoUpdateWatch();
		this.generation++;
		await this.exclusive(async () => {
			this.clearRoleWatch();
			this.clearAutoUpdateWatch();
			if (this.ownership === "delegated") {
				this.watchAbort?.abort();
				this.watchAbort = void 0;
				this.loginWatchAbort?.abort();
				this.loginWatchAbort = void 0;
				const mesh = this.adminMesh;
				this.adminMesh = void 0;
				if (mesh) await mesh.close().catch(() => void 0);
				return;
			}
			await this.stopManagedInternal();
		});
	}
};
// src/logs/connector-logs.ts
/** Persisted pre-startup Connector bootstrap/stderr journal (`connector-output.json`). */
const MAX_CONNECTOR_LINES = 1e4;
const CONNECTOR_OUTPUT_FILENAME = "connector-output.json";
const MAX_LINE = 4096;
async function entriesAt(directory) {
	try {
		const raw = JSON.parse(await readFile(join(directory, CONNECTOR_OUTPUT_FILENAME), "utf8"));
		if (!Array.isArray(raw)) return [];
		return raw.filter((entry) => Boolean(entry) && typeof entry === "object" && Number.isSafeInteger(entry.id) && typeof entry.time === "string" && typeof entry.text === "string").slice(-1e4);
	} catch {
		return [];
	}
}
async function readConnectorLogs(directory, query = {}) {
	if (!query || typeof query !== "object" || Array.isArray(query) || Object.keys(query).some((key) => key !== "before" && key !== "after") || [query.before, query.after].some((value) => value !== void 0 && (!Number.isSafeInteger(value) || value < 0)) || query.before !== void 0 && query.after !== void 0) throw new Error("Connector 日志分页参数无效。");
	const entries = await entriesAt(directory);
	const candidates = entries.filter((entry) => (query.before === void 0 || entry.id < query.before) && (query.after === void 0 || entry.id > query.after));
	return {
		entries: query.after === void 0 ? candidates.slice(-200) : candidates.slice(0, 200),
		hasMore: candidates.length > 200,
		oldestId: entries[0]?.id ?? null,
		newestId: entries.at(-1)?.id ?? null
	};
}
/** Atomic snapshots retaining up to 10k terminal/bootstrap lines across restarts. */
var ConnectorBootstrapLogs = class {
	directory;
	entries = [];
	ready;
	writes = Promise.resolve();
	timer;
	remainder = "";
	secrets = [];
	sequence = 0;
	dirty = false;
	constructor(directory) {
		this.directory = directory;
		this.ready = entriesAt(directory).catch(() => []).then((entries) => {
			this.entries = entries;
			this.sequence = Math.max(Date.now() * 1e3, entries.at(-1)?.id ?? 0);
		});
	}
	setSecrets(secrets) {
		this.secrets = [...new Set(secrets.filter(Boolean))];
	}
	addSecret(secret) {
		if (!secret || this.secrets.includes(secret)) return;
		this.secrets = [...this.secrets, secret];
	}
	async startSession(secrets = []) {
		await this.flush();
		this.entries = await entriesAt(this.directory).catch(() => []);
		this.sequence = Math.max(Date.now() * 1e3, this.entries.at(-1)?.id ?? 0);
		this.setSecrets(secrets);
	}
	record(event) {
		this.append(`[process] ${event}`);
	}
	output(chunk) {
		this.remainder += chunk;
		const lines = this.remainder.split(/\r\n|[\r\n]/u);
		this.remainder = lines.pop() ?? "";
		for (const line of lines) if (line) this.append(line);
		if (this.remainder.length > MAX_LINE * 4) this.remainder = "[overlong output omitted]";
	}
	finish() {
		if (this.remainder) this.append(this.remainder);
		this.remainder = "";
	}
	append(text) {
		const time = (/* @__PURE__ */ new Date()).toISOString();
		const safe = sanitizeLogLine(text, this.secrets);
		const line = safe.length > MAX_LINE ? `${safe.slice(0, MAX_LINE)}…` : safe;
		this.ready = this.ready.then(() => {
			this.entries.push({
				id: ++this.sequence,
				time,
				text: line
			});
			if (this.entries.length > 1e4) this.entries.splice(0, this.entries.length - MAX_CONNECTOR_LINES);
			this.dirty = true;
		});
		if (!this.timer) {
			this.timer = setTimeout(() => {
				this.timer = void 0;
				this.flush().catch(() => void 0);
			}, 100);
			this.timer.unref();
		}
	}
	async flush() {
		if (this.timer) {
			clearTimeout(this.timer);
			this.timer = void 0;
		}
		await this.ready;
		if (this.dirty) this.writes = this.writes.catch(() => void 0).then(async () => {
			await this.ready;
			if (!this.dirty) return;
			this.dirty = false;
			try {
				await writePrivateJson(this.directory, CONNECTOR_OUTPUT_FILENAME, [...this.entries]);
			} catch (error) {
				this.dirty = true;
				throw error;
			}
		});
		await this.writes;
	}
};
const LEVEL_RANK = {
	debug: 10,
	info: 20,
	warn: 30,
	error: 40
};
const BRIDGE_SEGMENT_RE = /^bridge-(\d{6})\.ndjson$/u;
const CONNECTOR_SEGMENT_RE = /^connector-(\d{6})\.ndjson$/u;
const DOTTED_EVENT_RE = /^[a-z][a-z0-9_-]*(?:\.[a-z0-9_-]+)+/u;
const VALID_QUERY_PARAMS = /* @__PURE__ */ new Set([
	"source",
	"minLevel",
	"beforeSeq",
	"afterSeq",
	"limit"
]);
function asRecord(value) {
	return value && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function normalizeLogLevel(rawLevel) {
	const lower = rawLevel.toLowerCase();
	if (lower === "warning" || lower === "warn") return "warn";
	if (lower === "error" || lower === "critical") return "error";
	if (lower === "debug" || lower === "trace") return "debug";
	return "info";
}
function parseStructuredEntry(raw) {
	const level = normalizeLogLevel(raw.level);
	const message = raw.message;
	const eventName = DOTTED_EVENT_RE.exec(message)?.[0] ?? "";
	let parsed = raw.fields ? { ...raw.fields } : void 0;
	if (raw.details) try {
		const obj = asRecord(JSON.parse(raw.details));
		if (obj) parsed = {
			...parsed ?? {},
			...obj
		};
	} catch {}
	if (eventName) {
		const tail = message.slice(eventName.length).trim();
		if (tail.startsWith("{")) try {
			const obj = asRecord(JSON.parse(tail));
			if (obj) parsed = {
				...parsed ?? {},
				...obj
			};
		} catch {}
	}
	const method = (typeof parsed?.method === "string" && parsed.method ? parsed.method : void 0) ?? (eventName ? eventName.replace(/\.(started|completed|failed)$/u, "") : void 0);
	let outcome;
	if (level === "error" || eventName.endsWith(".failed") || eventName.endsWith("_failed") || eventName === "rpc.rejected" || parsed?.outcome === "failure") outcome = "failure";
	else if (eventName.endsWith(".started") || parsed?.outcome === "pending") outcome = "pending";
	else if (eventName.endsWith(".completed") || eventName === "bridge.listening" || eventName === "bridge.connected" || eventName === "connector.ready" || eventName === "connector.connected" || parsed?.outcome === "success") outcome = "success";
	else outcome = "info";
	const details = parsed && Object.keys(parsed).length > 0 ? JSON.stringify(parsed, null, 2) : raw.details && raw.details !== "{}" ? raw.details : null;
	return {
		level,
		...method ? { method } : {},
		outcome,
		details
	};
}
function validateRuntimeLogQuery(query) {
	const sourceRaw = query?.source ?? null;
	if (sourceRaw !== null && sourceRaw !== "plugin" && sourceRaw !== "bridge" && sourceRaw !== "connector") throw new Error("运行日志查询参数无效。");
	const levelRaw = query?.minLevel ?? null;
	if (levelRaw !== null && levelRaw !== "debug" && levelRaw !== "info" && levelRaw !== "warn" && levelRaw !== "error") throw new Error("运行日志查询参数无效。");
	const beforeSeq = query?.beforeSeq ?? null;
	if (beforeSeq !== null && (typeof beforeSeq !== "number" || !Number.isSafeInteger(beforeSeq) || beforeSeq <= 0)) throw new Error("运行日志查询参数无效。");
	const afterSeq = query?.afterSeq ?? null;
	if (afterSeq !== null && (typeof afterSeq !== "number" || !Number.isSafeInteger(afterSeq) || afterSeq < 0)) throw new Error("运行日志查询参数无效。");
	if (beforeSeq !== null && afterSeq !== null) throw new Error("运行日志查询参数无效。");
	let limit = 200;
	if (query?.limit !== void 0) {
		if (typeof query.limit !== "number" || !Number.isSafeInteger(query.limit) || query.limit < 1) throw new Error("运行日志查询参数无效。");
		limit = Math.min(500, query.limit);
	}
	return {
		source: sourceRaw,
		minLevel: levelRaw,
		beforeSeq,
		afterSeq,
		limit
	};
}
function parseRuntimeLogQueryParams(searchParams) {
	for (const key of searchParams.keys()) if (!VALID_QUERY_PARAMS.has(key)) throw new Error("运行日志查询参数无效。");
	const sourceParam = searchParams.get("source");
	const minLevelParam = searchParams.get("minLevel");
	const beforeParam = searchParams.get("beforeSeq");
	const afterParam = searchParams.get("afterSeq");
	const limitParam = searchParams.get("limit");
	const parseIntParam = (value) => {
		if (value === null || value === "") return null;
		if (!/^\d+$/u.test(value)) throw new Error("运行日志查询参数无效。");
		return Number(value);
	};
	const query = {
		source: sourceParam === "" || sourceParam === null ? null : sourceParam,
		minLevel: minLevelParam === "" || minLevelParam === null ? null : minLevelParam,
		beforeSeq: parseIntParam(beforeParam),
		afterSeq: parseIntParam(afterParam)
	};
	if (limitParam !== null && limitParam !== "") query.limit = parseIntParam(limitParam) ?? -1;
	validateRuntimeLogQuery(query);
	return query;
}
function truncateUtf8(text, maxBytes) {
	const buf = Buffer.from(text, "utf8");
	if (buf.byteLength <= maxBytes) return text;
	const suffix = "…[truncated]";
	const suffixBytes = Buffer.byteLength(suffix, "utf8");
	if (maxBytes <= suffixBytes) return buf.subarray(0, Math.max(0, maxBytes)).toString("utf8");
	let end = maxBytes - suffixBytes;
	while (end > 0 && (buf[end] & 192) === 128) end -= 1;
	return `${buf.subarray(0, end).toString("utf8")}${suffix}`;
}
function formatBridgeSegmentName(index) {
	return `bridge-${String(index).padStart(6, "0")}.ndjson`;
}
async function listSegments(dir, pattern) {
	let names;
	try {
		names = await readdir(dir);
	} catch {
		return [];
	}
	const segments = [];
	for (const name of names) {
		const match = pattern.exec(name);
		if (!match) continue;
		segments.push({
			index: Number(match[1]),
			filePath: join(dir, name)
		});
	}
	segments.sort((a, b) => a.index - b.index);
	return segments;
}
async function readCompleteLinesFromOffset(filePath, offset) {
	const handle = await open(filePath, "r");
	try {
		const info = await handle.stat();
		if (info.size <= offset) return {
			lines: [],
			nextOffset: offset,
			fileSize: info.size
		};
		const byteLength = info.size - offset;
		const buffer = Buffer.allocUnsafe(byteLength);
		let totalRead = 0;
		while (totalRead < byteLength) {
			const { bytesRead } = await handle.read(buffer, totalRead, byteLength - totalRead, offset + totalRead);
			if (bytesRead === 0) break;
			totalRead += bytesRead;
		}
		const slice = buffer.subarray(0, totalRead);
		const lastNewline = slice.lastIndexOf(10);
		if (lastNewline < 0) return {
			lines: [],
			nextOffset: offset,
			fileSize: info.size
		};
		return {
			lines: slice.subarray(0, lastNewline).toString("utf8").split("\n").map((line) => line.trim()).filter(Boolean),
			nextOffset: offset + lastNewline + 1,
			fileSize: info.size
		};
	} finally {
		await handle.close();
	}
}
var RuntimeLogStore = class {
	logsDir;
	connectorLogsDir;
	isConnectorAvailable;
	maxSegmentBytes;
	maxSegments;
	maxEntryBytes;
	maxEntries;
	retentionMs;
	secrets = [];
	entries = [];
	nextSeq = 0;
	initialized = false;
	initPromise;
	pendingInitialLocal = [];
	writeChain = Promise.resolve();
	pendingWriteCount = 0;
	droppedWrites = 0;
	currentSegmentIndex = 1;
	currentSegmentSize = 0;
	localDirReady = false;
	connectorSyncPromise;
	connectorHasFiles = false;
	connectorSegmentIndex = null;
	connectorByteOffset = 0;
	lastConnectorRawSeq = 0;
	constructor(options) {
		this.logsDir = options.logsDir;
		this.connectorLogsDir = options.connectorLogsDir;
		this.isConnectorAvailable = options.isConnectorAvailable;
		this.maxSegmentBytes = options.maxSegmentBytes ?? 2097152;
		this.maxSegments = options.maxSegments ?? 5;
		this.maxEntryBytes = options.maxEntryBytes ?? 8192;
		this.maxEntries = options.maxEntries ?? 1e4;
		this.retentionMs = options.retentionMs ?? 6048e5;
	}
	addSecret(secret) {
		if (!secret || this.secrets.includes(secret)) return;
		this.secrets = [...this.secrets, secret];
	}
	inferLogMeta(defaultSource, defaultName, message) {
		if (message.startsWith("agent-bridge/aap:")) return {
			source: defaultSource,
			name: "dsh-bridge.aap"
		};
		if (message.startsWith("agent-bridge rpc:")) return {
			source: defaultSource,
			name: "dsh-bridge.rpc"
		};
		return {
			source: defaultSource,
			name: defaultName
		};
	}
	createLog(source, baseLog, defaultName) {
		const fallbackName = defaultName ?? (source === "plugin" ? "dsh-plugin" : "dsh-bridge");
		const emit = (level) => (message, error) => {
			baseLog[level](message, error);
			const meta = this.inferLogMeta(source, fallbackName, message);
			this.record({
				source: meta.source,
				level,
				name: meta.name,
				message,
				...error !== void 0 ? { error } : {}
			});
		};
		return {
			debug: emit("debug"),
			info: emit("info"),
			warn: emit("warn"),
			error: emit("error")
		};
	}
	record(input) {
		const time = (/* @__PURE__ */ new Date()).toISOString();
		const cleanMessage = sanitizeLogLine(input.message, this.secrets);
		const rawFields = {
			...input.fields ? redactFields(input.fields, this.secrets) : {},
			...input.error !== void 0 ? errorDetails(input.error, 0, this.secrets) : {}
		};
		const hasFields = Object.keys(rawFields).length > 0;
		const parsed = parseStructuredEntry({
			level: input.level,
			message: cleanMessage,
			...hasFields ? { fields: rawFields } : {}
		});
		const safeName = sanitizeLogLine(input.name, this.secrets);
		const pendingEntry = {
			time,
			source: input.source,
			level: parsed.level,
			name: safeName,
			message: cleanMessage,
			details: parsed.details,
			exception: null,
			...parsed.method ? { method: parsed.method } : {},
			outcome: parsed.outcome,
			...hasFields ? { fields: rawFields } : {}
		};
		if (!this.initialized) {
			if (this.pendingInitialLocal.length >= 512) {
				this.droppedWrites += 1;
				return;
			}
			this.pendingInitialLocal.push(pendingEntry);
			return;
		}
		if (this.droppedWrites > 0 && this.pendingWriteCount < 512) {
			const dropped = this.droppedWrites;
			this.droppedWrites = 0;
			this.appendInitializedLocal({
				time,
				source: "plugin",
				level: "warn",
				name: "dsh-plugin",
				message: "diagnostics.dropped",
				details: JSON.stringify({ droppedLogEntries: dropped }, null, 2),
				exception: null,
				method: "diagnostics.dropped",
				outcome: "info",
				fields: { droppedLogEntries: dropped }
			});
		}
		this.appendInitializedLocal(pendingEntry);
	}
	appendInitializedLocal(pendingEntry) {
		const seq = ++this.nextSeq;
		const entry = {
			seq,
			time: pendingEntry.time,
			source: pendingEntry.source,
			level: pendingEntry.level,
			name: pendingEntry.name,
			message: pendingEntry.message,
			details: pendingEntry.details,
			exception: pendingEntry.exception,
			...pendingEntry.method ? { method: pendingEntry.method } : {},
			outcome: pendingEntry.outcome
		};
		this.entries.push(entry);
		this.trimEntries();
		if (this.pendingWriteCount >= 512) {
			this.droppedWrites += 1;
			return;
		}
		this.pendingWriteCount += 1;
		this.writeChain = this.writeChain.then(() => this.persistRecord({
			seq,
			ts: pendingEntry.time,
			source: pendingEntry.source,
			level: pendingEntry.level,
			name: pendingEntry.name,
			message: pendingEntry.message,
			...pendingEntry.fields ? { fields: pendingEntry.fields } : {}
		})).catch(() => void 0).finally(() => {
			this.pendingWriteCount -= 1;
		});
	}
	trimEntries() {
		if (this.entries.length > this.maxEntries) this.entries.splice(0, this.entries.length - this.maxEntries);
	}
	formatBoundedNdjsonLine(record) {
		let payload = {
			seq: record.seq,
			ts: record.ts,
			source: record.source,
			level: record.level,
			name: record.name,
			message: record.message,
			...record.fields && Object.keys(record.fields).length > 0 ? { fields: record.fields } : {}
		};
		let line = `${JSON.stringify(payload)}\n`;
		if (Buffer.byteLength(line, "utf8") <= this.maxEntryBytes) return line;
		payload = {
			seq: record.seq,
			ts: record.ts,
			source: record.source,
			level: record.level,
			name: record.name,
			message: record.message,
			...record.fields ? { fields: { truncated: true } } : {}
		};
		line = `${JSON.stringify(payload)}\n`;
		if (Buffer.byteLength(line, "utf8") <= this.maxEntryBytes) return line;
		const emptyBytes = Buffer.byteLength(`${JSON.stringify({
			...payload,
			message: ""
		})}\n`, "utf8");
		let budget = Math.max(0, this.maxEntryBytes - emptyBytes);
		payload = {
			...payload,
			message: truncateUtf8(record.message, budget)
		};
		line = `${JSON.stringify(payload)}\n`;
		while (Buffer.byteLength(line, "utf8") > this.maxEntryBytes && budget > 0) {
			budget = Math.max(0, budget - Math.max(16, Buffer.byteLength(line, "utf8") - this.maxEntryBytes));
			payload = {
				...payload,
				message: truncateUtf8(record.message, budget)
			};
			line = `${JSON.stringify(payload)}\n`;
		}
		return line;
	}
	async ensureLocalDir() {
		if (this.localDirReady) return;
		await mkdir(this.logsDir, {
			recursive: true,
			mode: 448
		});
		if (process.platform !== "win32") await chmod(this.logsDir, 448).catch(() => void 0);
		this.localDirReady = true;
	}
	async persistRecord(record) {
		await this.ensureLocalDir();
		const line = this.formatBoundedNdjsonLine(record);
		const lineBytes = Buffer.byteLength(line, "utf8");
		if (this.currentSegmentSize > 0 && this.currentSegmentSize + lineBytes > this.maxSegmentBytes) {
			this.currentSegmentIndex += 1;
			this.currentSegmentSize = 0;
		}
		const segPath = join(this.logsDir, formatBridgeSegmentName(this.currentSegmentIndex));
		const existed = await stat(segPath).then(() => true, () => false);
		await appendFile(segPath, line, {
			encoding: "utf8",
			mode: 384
		});
		if (!existed) {
			if (process.platform !== "win32") await chmod(segPath, 384).catch(() => void 0);
			await this.pruneBridgeSegments();
		}
		this.currentSegmentSize += lineBytes;
	}
	async pruneBridgeSegments() {
		const segments = await listSegments(this.logsDir, BRIDGE_SEGMENT_RE);
		while (segments.length > this.maxSegments) {
			const oldest = segments.shift();
			await unlink(oldest.filePath).catch(() => void 0);
		}
	}
	parseConnectorRecord(line) {
		let raw;
		try {
			raw = JSON.parse(line);
		} catch {
			return;
		}
		if (typeof raw.seq !== "number" || !Number.isSafeInteger(raw.seq) || typeof raw.ts !== "string" || typeof raw.level !== "string" || typeof raw.source !== "string" || typeof raw.message !== "string") return;
		const cleanMessage = sanitizeLogLine(raw.message, this.secrets);
		const rawFields = asRecord(raw.fields);
		const cleanFields = rawFields ? redactFields(rawFields, this.secrets) : void 0;
		const parsed = parseStructuredEntry({
			level: raw.level,
			message: cleanMessage,
			...cleanFields ? { fields: cleanFields } : {}
		});
		return {
			rawSeq: raw.seq,
			entry: {
				time: raw.ts,
				source: "connector",
				level: parsed.level,
				name: sanitizeLogLine(raw.source, this.secrets),
				message: cleanMessage,
				details: parsed.details,
				exception: null,
				...parsed.method ? { method: parsed.method } : {},
				outcome: parsed.outcome
			}
		};
	}
	parseBridgeRecord(line) {
		let raw;
		try {
			raw = JSON.parse(line);
		} catch {
			return;
		}
		if (typeof raw.seq !== "number" || !Number.isSafeInteger(raw.seq) || typeof raw.ts !== "string" || typeof raw.level !== "string" || typeof raw.message !== "string") return;
		const source = raw.source === "plugin" || raw.name === "dsh-plugin" ? "plugin" : "bridge";
		const cleanMessage = sanitizeLogLine(raw.message, this.secrets);
		const rawFields = asRecord(raw.fields);
		const cleanFields = rawFields ? redactFields(rawFields, this.secrets) : void 0;
		const cleanDetails = typeof raw.details === "string" ? sanitizeLogLine(raw.details, this.secrets) : null;
		const cleanException = typeof raw.exception === "string" ? sanitizeLogLine(raw.exception, this.secrets) : null;
		const parsed = parseStructuredEntry({
			level: raw.level,
			message: cleanMessage,
			details: cleanDetails,
			...cleanFields ? { fields: cleanFields } : {}
		});
		return {
			rawSeq: raw.seq,
			entry: {
				time: raw.ts,
				source,
				level: parsed.level,
				name: typeof raw.name === "string" ? sanitizeLogLine(raw.name, this.secrets) : source === "plugin" ? "dsh-plugin" : "dsh-bridge",
				message: cleanMessage,
				details: parsed.details,
				exception: cleanException,
				...parsed.method ? { method: parsed.method } : {},
				outcome: parsed.outcome
			}
		};
	}
	async ensureInitialized() {
		if (this.initialized) return;
		this.initPromise ??= this.initializeInternal();
		await this.initPromise;
	}
	async initializeInternal() {
		const cutoffMs = Date.now() - this.retentionMs;
		const combined = [];
		const bridgeSegments = await listSegments(this.logsDir, BRIDGE_SEGMENT_RE);
		while (bridgeSegments.length > this.maxSegments) {
			const oldest = bridgeSegments.shift();
			await unlink(oldest.filePath).catch(() => void 0);
		}
		const survivingBridgeSegments = [];
		for (const seg of bridgeSegments) {
			const info = await stat(seg.filePath).catch(() => void 0);
			if (info && info.mtimeMs < cutoffMs && seg !== bridgeSegments.at(-1)) {
				await unlink(seg.filePath).catch(() => void 0);
				continue;
			}
			survivingBridgeSegments.push(seg);
		}
		if (survivingBridgeSegments.length > 0) {
			const latest = survivingBridgeSegments.at(-1);
			this.currentSegmentIndex = latest.index;
			this.currentSegmentSize = await stat(latest.filePath).then((s) => s.size, () => 0);
			for (const seg of survivingBridgeSegments) {
				const text = await readFile(seg.filePath, "utf8").catch(() => "");
				for (const rawLine of text.split("\n")) {
					const trimmed = rawLine.trim();
					if (!trimmed) continue;
					const parsed = this.parseBridgeRecord(trimmed);
					if (!parsed) continue;
					const timeMs = Date.parse(parsed.entry.time) || 0;
					if (timeMs > 0 && timeMs < cutoffMs) continue;
					combined.push({
						timeMs,
						originRank: 0,
						rawSeq: parsed.rawSeq,
						entry: parsed.entry
					});
				}
			}
		}
		if (this.connectorLogsDir) {
			const connectorSegments = await listSegments(this.connectorLogsDir, CONNECTOR_SEGMENT_RE);
			this.connectorHasFiles = connectorSegments.length > 0;
			for (let i = 0; i < connectorSegments.length; i += 1) {
				const seg = connectorSegments[i];
				if (i === connectorSegments.length - 1) {
					const readRes = await readCompleteLinesFromOffset(seg.filePath, 0).catch(() => ({
						lines: [],
						nextOffset: 0,
						fileSize: 0
					}));
					this.connectorSegmentIndex = seg.index;
					this.connectorByteOffset = readRes.nextOffset;
					for (const line of readRes.lines) {
						const parsed = this.parseConnectorRecord(line);
						if (!parsed) continue;
						this.lastConnectorRawSeq = Math.max(this.lastConnectorRawSeq, parsed.rawSeq);
						const timeMs = Date.parse(parsed.entry.time) || 0;
						if (timeMs > 0 && timeMs < cutoffMs) continue;
						combined.push({
							timeMs,
							originRank: 1,
							rawSeq: parsed.rawSeq,
							entry: parsed.entry
						});
					}
				} else {
					const text = await readFile(seg.filePath, "utf8").catch(() => "");
					for (const rawLine of text.split("\n")) {
						const trimmed = rawLine.trim();
						if (!trimmed) continue;
						const parsed = this.parseConnectorRecord(trimmed);
						if (!parsed) continue;
						this.lastConnectorRawSeq = Math.max(this.lastConnectorRawSeq, parsed.rawSeq);
						const timeMs = Date.parse(parsed.entry.time) || 0;
						if (timeMs > 0 && timeMs < cutoffMs) continue;
						combined.push({
							timeMs,
							originRank: 1,
							rawSeq: parsed.rawSeq,
							entry: parsed.entry
						});
					}
				}
			}
		}
		const queued = this.pendingInitialLocal.splice(0);
		if (this.droppedWrites > 0) {
			const dropped = this.droppedWrites;
			this.droppedWrites = 0;
			queued.unshift({
				time: (/* @__PURE__ */ new Date()).toISOString(),
				source: "plugin",
				level: "warn",
				name: "dsh-plugin",
				message: "diagnostics.dropped",
				details: JSON.stringify({ droppedLogEntries: dropped }, null, 2),
				exception: null,
				method: "diagnostics.dropped",
				outcome: "info",
				fields: { droppedLogEntries: dropped }
			});
		}
		for (let i = 0; i < queued.length; i += 1) {
			const entry = queued[i];
			combined.push({
				timeMs: Date.parse(entry.time) || 0,
				originRank: 2,
				rawSeq: i,
				entry: {
					time: entry.time,
					source: entry.source,
					level: entry.level,
					name: entry.name,
					message: entry.message,
					details: entry.details,
					exception: entry.exception,
					...entry.method ? { method: entry.method } : {},
					outcome: entry.outcome
				},
				pending: entry
			});
		}
		combined.sort((a, b) => a.timeMs - b.timeMs || a.originRank - b.originRank || a.rawSeq - b.rawSeq);
		const boundedHistory = combined.slice(-this.maxEntries);
		this.initialized = true;
		for (const item of boundedHistory) if (item.pending) this.appendInitializedLocal(item.pending);
		else this.entries.push({
			seq: ++this.nextSeq,
			...item.entry
		});
		this.trimEntries();
	}
	async syncConnectorLogs() {
		if (!this.connectorLogsDir) return;
		if (this.connectorSyncPromise) {
			await this.connectorSyncPromise;
			return;
		}
		this.connectorSyncPromise = this.syncConnectorLogsInternal().finally(() => {
			this.connectorSyncPromise = void 0;
		});
		await this.connectorSyncPromise;
	}
	async syncConnectorLogsInternal() {
		if (!this.connectorLogsDir) return;
		const segments = await listSegments(this.connectorLogsDir, CONNECTOR_SEGMENT_RE);
		if (segments.length === 0) {
			this.connectorHasFiles = false;
			this.connectorSegmentIndex = null;
			this.connectorByteOffset = 0;
			return;
		}
		this.connectorHasFiles = true;
		const trackedSeg = this.connectorSegmentIndex !== null ? segments.find((seg) => seg.index === this.connectorSegmentIndex) : void 0;
		const trackedInfo = trackedSeg ? await stat(trackedSeg.filePath).catch(() => void 0) : void 0;
		if (trackedSeg && trackedInfo && trackedInfo.size >= this.connectorByteOffset) {
			if (trackedInfo.size === this.connectorByteOffset && segments.at(-1)?.index === trackedSeg.index) return;
			const startIndex = segments.indexOf(trackedSeg);
			for (let i = startIndex; i < segments.length; i += 1) {
				const seg = segments[i];
				const offset = i === startIndex ? this.connectorByteOffset : 0;
				const readRes = await readCompleteLinesFromOffset(seg.filePath, offset).catch(() => void 0);
				if (!readRes) continue;
				this.connectorSegmentIndex = seg.index;
				this.connectorByteOffset = readRes.nextOffset;
				for (const line of readRes.lines) {
					const parsed = this.parseConnectorRecord(line);
					if (!parsed || parsed.rawSeq <= this.lastConnectorRawSeq) continue;
					this.lastConnectorRawSeq = parsed.rawSeq;
					this.entries.push({
						seq: ++this.nextSeq,
						...parsed.entry
					});
				}
			}
			this.trimEntries();
			return;
		}
		const cutoffMs = Date.now() - this.retentionMs;
		const candidateRecords = [];
		let maxSeenSeq = 0;
		for (let i = 0; i < segments.length; i += 1) {
			const seg = segments[i];
			const readRes = await readCompleteLinesFromOffset(seg.filePath, 0).catch(() => void 0);
			if (!readRes) continue;
			if (i === segments.length - 1) {
				this.connectorSegmentIndex = seg.index;
				this.connectorByteOffset = readRes.nextOffset;
			}
			for (const line of readRes.lines) {
				const parsed = this.parseConnectorRecord(line);
				if (!parsed) continue;
				maxSeenSeq = Math.max(maxSeenSeq, parsed.rawSeq);
				const timeMs = Date.parse(parsed.entry.time) || 0;
				if (timeMs > 0 && timeMs < cutoffMs) continue;
				candidateRecords.push(parsed);
			}
		}
		const seqCutoff = maxSeenSeq > 0 && maxSeenSeq < this.lastConnectorRawSeq ? 0 : this.lastConnectorRawSeq;
		if (seqCutoff === 0 && maxSeenSeq > 0) this.lastConnectorRawSeq = 0;
		for (const item of candidateRecords) {
			if (item.rawSeq <= seqCutoff) continue;
			this.lastConnectorRawSeq = Math.max(this.lastConnectorRawSeq, item.rawSeq);
			this.entries.push({
				seq: ++this.nextSeq,
				...item.entry
			});
		}
		this.trimEntries();
	}
	async read(query) {
		const normalized = validateRuntimeLogQuery(query);
		await this.ensureInitialized();
		await this.syncConnectorLogs();
		const filtered = this.entries.filter((entry) => {
			if (normalized.source !== null && entry.source !== normalized.source) return false;
			if (normalized.minLevel !== null && LEVEL_RANK[entry.level] < LEVEL_RANK[normalized.minLevel]) return false;
			return true;
		});
		let items;
		let hasMoreBefore;
		let hasMoreAfter;
		if (normalized.afterSeq !== null) {
			const afterSeq = normalized.afterSeq;
			const matching = filtered.filter((entry) => entry.seq > afterSeq);
			items = matching.slice(0, normalized.limit);
			hasMoreAfter = matching.length > normalized.limit;
			hasMoreBefore = filtered.some((entry) => entry.seq <= afterSeq);
		} else if (normalized.beforeSeq !== null) {
			const beforeSeq = normalized.beforeSeq;
			const matching = filtered.filter((entry) => entry.seq < beforeSeq);
			items = matching.slice(-normalized.limit);
			hasMoreBefore = matching.length > normalized.limit;
			hasMoreAfter = filtered.some((entry) => entry.seq >= beforeSeq);
		} else {
			items = filtered.slice(-normalized.limit);
			hasMoreBefore = filtered.length > normalized.limit;
			hasMoreAfter = false;
		}
		return {
			available: normalized.source === "connector" ? this.connectorHasFiles || Boolean(this.isConnectorAvailable?.()) || this.entries.some((entry) => entry.source === "connector") : true,
			items,
			firstSeq: items[0]?.seq ?? null,
			lastSeq: items.at(-1)?.seq ?? null,
			total: filtered.length,
			hasMoreBefore,
			hasMoreAfter,
			logsPath: normalized.source === "connector" ? this.connectorLogsDir ?? null : this.logsDir,
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	}
	async flush() {
		await this.ensureInitialized();
		await this.writeChain;
	}
};
// src/open-folder.ts
/** Cross-platform Host helper to open a Host-owned folder in the local file manager. */
function canOpenFolders(platform = process.platform, env = process.env) {
	return platform === "darwin" || platform === "win32" || Boolean(env["DISPLAY"] || env["WAYLAND_DISPLAY"]);
}
function openFolderCommand(targetPath, platform = process.platform) {
	if (platform === "darwin") return {
		command: "/usr/bin/open",
		args: [targetPath],
		detached: false
	};
	if (platform === "win32") return {
		command: "explorer.exe",
		args: [targetPath],
		detached: true
	};
	return {
		command: "xdg-open",
		args: [targetPath],
		detached: false
	};
}
/** Ensures `targetPath` exists and opens it in the OS file manager; called only for Host-owned paths. */
async function openFolder(targetPath) {
	if (!canOpenFolders()) throw new Error("当前环境不支持打开本机目录。");
	await mkdir(targetPath, {
		recursive: true,
		mode: 448
	});
	const env = launchEnvironment(process.env);
	const spec = openFolderCommand(targetPath);
	try {
		if (spec.detached) await new Promise((resolve, reject) => {
			const child = spawn(spec.command, spec.args, {
				detached: true,
				stdio: "ignore",
				windowsHide: true,
				env
			});
			child.once("error", reject);
			child.once("spawn", () => {
				child.unref();
				resolve();
			});
		});
		else await promisify(execFile)(spec.command, spec.args, {
			timeout: 5e3,
			windowsHide: true,
			env
		});
	} catch {
		throw new Error("无法打开日志目录，请检查本机文件管理器是否可用。");
	}
}
// src/orches-settings.ts
/** Machine-local Orches multi-agent orchestration preferences (`orches.json`). */
function parseOrchesAgentModelPolicy(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Orches agent policy: must be an object");
	const record = value;
	let defaultModel;
	if (record.defaultModel !== void 0) {
		if (typeof record.defaultModel !== "string") throw new Error("Invalid Orches agent policy: defaultModel must be a string");
		const trimmed = record.defaultModel.trim();
		if (trimmed) defaultModel = trimmed;
	}
	let defaultReasoningEffort;
	if (record.defaultReasoningEffort !== void 0) {
		if (typeof record.defaultReasoningEffort !== "string") throw new Error("Invalid Orches agent policy: defaultReasoningEffort must be a string");
		const trimmed = record.defaultReasoningEffort.trim();
		if (trimmed) defaultReasoningEffort = trimmed;
	}
	let allowModelSelection = false;
	if (record.allowModelSelection !== void 0) {
		if (typeof record.allowModelSelection !== "boolean") throw new Error("Invalid Orches agent policy: allowModelSelection must be a boolean");
		allowModelSelection = record.allowModelSelection;
	}
	const allowedModels = [];
	if (record.allowedModels !== void 0) {
		if (!Array.isArray(record.allowedModels)) throw new Error("Invalid Orches agent policy: allowedModels must be an array");
		const seen = /* @__PURE__ */ new Set();
		for (const item of record.allowedModels) {
			if (typeof item !== "string") throw new Error("Invalid Orches agent policy: allowedModels entries must be strings");
			const trimmed = item.trim();
			if (trimmed && !seen.has(trimmed)) {
				seen.add(trimmed);
				allowedModels.push(trimmed);
			}
		}
	}
	if (allowModelSelection && allowedModels.length === 0) throw new Error("Invalid Orches agent policy: allowedModels must contain at least one model when allowModelSelection is enabled");
	return {
		...defaultModel !== void 0 ? { defaultModel } : {},
		...defaultReasoningEffort !== void 0 ? { defaultReasoningEffort } : {},
		allowModelSelection,
		allowedModels
	};
}
function parseOrchesSettings(value) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Orches settings");
	const record = value;
	if (typeof record.enabled !== "boolean") throw new Error("Invalid Orches settings: enabled must be a boolean");
	let agentPolicies;
	if (record.agentPolicies !== void 0) {
		if (!record.agentPolicies || typeof record.agentPolicies !== "object" || Array.isArray(record.agentPolicies)) throw new Error("Invalid Orches settings: agentPolicies must be an object");
		const parsedPolicies = {};
		for (const [rawAgentId, rawPolicy] of Object.entries(record.agentPolicies)) {
			const agentId = rawAgentId.trim();
			if (!agentId || agentId === "dsh") throw new Error(`Invalid Orches settings: invalid agent policy key "${rawAgentId}"`);
			parsedPolicies[agentId] = parseOrchesAgentModelPolicy(rawPolicy);
		}
		if (Object.keys(parsedPolicies).length > 0) agentPolicies = parsedPolicies;
	}
	return {
		enabled: record.enabled,
		...agentPolicies !== void 0 ? { agentPolicies } : {}
	};
}
const orchesStore = createJsonStore({
	filename: "orches.json",
	defaults: () => ({ ...DEFAULT_ORCHES_SETTINGS }),
	parse: parseOrchesSettings,
	repairHint: "Cannot read Orches settings; save Orches preferences in the panel to repair orches.json"
});
const orchesSettingsPath = orchesStore.path;
const readOrchesSettings = orchesStore.read;
const writeOrchesSettings = orchesStore.write;
// src/placement-settings.ts
/** Machine-local UI entry visibility preferences (`placement.json`). CoreAgent keeps Agent Bridge in the left sidebar only. */
function parsePlacementSettings(value, base = DEFAULT_PLACEMENT_SETTINGS) {
	if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid placement settings");
	const record = value;
	if (record.version !== void 0 && record.version !== 1 && record.version !== 2 && record.version !== 3) throw new Error("Invalid placement settings: version must be 1, 2, or 3");
	if (record.sidebar !== void 0 && typeof record.sidebar !== "boolean") throw new Error("Invalid placement settings: sidebar must be a boolean");
	return {
		sidebar: true,
		conversation: false,
		version: 3
	};
}
const placementStore = createJsonStore({
	filename: "placement.json",
	defaults: () => ({ ...DEFAULT_PLACEMENT_SETTINGS }),
	parse: (raw) => parsePlacementSettings(raw),
	repairHint: "Cannot read placement settings; save Display preferences in the panel to repair placement.json"
});
const readPlacementSettings = placementStore.read;
async function writePlacementSettings(home, patch) {
	return await placementStore.patch(home, patch, parsePlacementSettings);
}
// src/proxy/store.ts
/**
* Persistent mapping between DSH session ids (`dshSessionId`) and Connector-side
* external agent sessions (`{ agentId, connectorSessionId, cwd, updatedAt }`).
* Stored with mode `0600` using serialized atomic temp-file writes so cold
* resumption and follow-up messages continue the exact external session.
*/
const PROXY_SESSIONS_FILENAME = "connector-proxy-sessions.json";
function isValidBinding(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const record = value;
	return typeof record.agentId === "string" && record.agentId.length > 0 && typeof record.connectorSessionId === "string" && record.connectorSessionId.length > 0 && typeof record.cwd === "string" && typeof record.updatedAt === "string" && (record.modelId === void 0 || typeof record.modelId === "string") && (record.reasoningEffort === void 0 || typeof record.reasoningEffort === "string") && (record.title === void 0 || typeof record.title === "string") && (record.name === void 0 || typeof record.name === "string");
}
var ConnectorProxyStore = class {
	filePath;
	loaded = false;
	loadPromise;
	writeQueue = Promise.resolve();
	bindings = /* @__PURE__ */ new Map();
	constructor(homeDir, fileName = PROXY_SESSIONS_FILENAME) {
		this.filePath = join(homeDir, fileName);
	}
	async load() {
		if (this.loaded) return;
		if (this.loadPromise) {
			await this.loadPromise;
			return;
		}
		this.loadPromise = this.readFromDisk().finally(() => {
			this.loaded = true;
			this.loadPromise = void 0;
		});
		await this.loadPromise;
	}
	async readFromDisk() {
		let rawText;
		try {
			rawText = await readFile(this.filePath, "utf8");
		} catch (error) {
			if (error.code === "ENOENT") return;
			throw error;
		}
		let parsed;
		try {
			parsed = JSON.parse(rawText);
		} catch {
			return;
		}
		if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return;
		const sessions = parsed.sessions;
		if (typeof sessions !== "object" || sessions === null || Array.isArray(sessions)) return;
		this.bindings.clear();
		for (const [dshSessionId, entry] of Object.entries(sessions)) if (dshSessionId && isValidBinding(entry)) this.bindings.set(dshSessionId, { ...entry });
	}
	async get(dshSessionId) {
		await this.load();
		const entry = this.bindings.get(dshSessionId);
		return entry ? { ...entry } : void 0;
	}
	async list() {
		await this.load();
		return [...this.bindings.entries()].map(([dshSessionId, entry]) => ({
			dshSessionId,
			...entry
		}));
	}
	async set(dshSessionId, binding) {
		const modelId = typeof binding.modelId === "string" && binding.modelId.trim() ? binding.modelId.trim() : void 0;
		const reasoningEffort = typeof binding.reasoningEffort === "string" && binding.reasoningEffort.trim() ? binding.reasoningEffort.trim() : void 0;
		const title = typeof binding.title === "string" && binding.title.trim() ? binding.title.trim() : void 0;
		const name = typeof binding.name === "string" && binding.name.trim() ? binding.name.trim() : void 0;
		const next = {
			agentId: binding.agentId,
			connectorSessionId: binding.connectorSessionId,
			cwd: binding.cwd,
			updatedAt: binding.updatedAt ?? (/* @__PURE__ */ new Date()).toISOString(),
			...modelId ? { modelId } : {},
			...reasoningEffort ? { reasoningEffort } : {},
			...title ? { title } : {},
			...name ? { name } : {}
		};
		const op = this.writeQueue.then(async () => {
			await this.load();
			this.bindings.set(dshSessionId, next);
			await this.flushToDisk();
		});
		this.writeQueue = op.catch(() => void 0);
		await op;
		return { ...next };
	}
	async delete(dshSessionId) {
		let existed = false;
		const op = this.writeQueue.then(async () => {
			await this.load();
			existed = this.bindings.delete(dshSessionId);
			if (existed) await this.flushToDisk();
		});
		this.writeQueue = op.catch(() => void 0);
		await op;
		return existed;
	}
	async flushToDisk() {
		const dir = dirname(this.filePath);
		await mkdir(dir, {
			recursive: true,
			mode: 448
		});
		const payload = {
			v: 1,
			sessions: Object.fromEntries([...this.bindings.entries()].map(([id, binding]) => [id, binding]))
		};
		const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
		try {
			await writeFile(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, { mode: 384 });
			if (process.platform !== "win32") await chmod(tmpPath, 384).catch(() => void 0);
			await rename(tmpPath, this.filePath);
			if (process.platform !== "win32") await chmod(this.filePath, 384).catch(() => void 0);
		} catch (error) {
			await rm(tmpPath, { force: true }).catch(() => void 0);
			throw error;
		}
	}
};
// src/management.ts
function trimNonEmpty(value) {
	if (typeof value !== "string") return void 0;
	return value.trim() || void 0;
}
async function enrichOrchesBindings(bindings, ctx) {
	const sorted = [...bindings].sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
	if (sorted.length === 0 || !ctx) return sorted;
	const controller = ctx.get("sessionController");
	if (!controller) return sorted;
	const listed = await Promise.resolve().then(() => controller.list({}, AbortSignal.timeout(1500))).catch(() => void 0);
	if (!listed?.items?.length) return sorted;
	const summaryById = /* @__PURE__ */ new Map();
	const childCatalogById = /* @__PURE__ */ new Map();
	for (const item of listed.items) {
		summaryById.set(item.sessionId, item);
		const values = item.projections?.values;
		const itemTitle = trimNonEmpty(values?.title);
		const catalog = values?.subagentCatalog;
		if (!Array.isArray(catalog)) continue;
		for (const entry of catalog) {
			if (!entry || typeof entry !== "object") continue;
			const record = entry;
			if (typeof record.id !== "string" || !record.id) continue;
			const label = trimNonEmpty(record.label);
			const name = trimNonEmpty(record.name);
			childCatalogById.set(record.id, {
				...label ? { label } : {},
				...name ? { name } : {},
				parentSessionId: item.sessionId,
				...itemTitle ? { parentTitle: itemTitle } : {}
			});
		}
	}
	return sorted.map((binding) => {
		const childMeta = childCatalogById.get(binding.dshSessionId);
		const selfSummary = summaryById.get(binding.dshSessionId);
		const selfValues = selfSummary?.projections?.values;
		const selfSubagent = selfValues?.subagent;
		const selfSubagentLabel = selfSubagent && typeof selfSubagent === "object" ? trimNonEmpty(selfSubagent.label) : void 0;
		const selfTitle = trimNonEmpty(selfValues?.title);
		const parentSessionId = childMeta?.parentSessionId ?? selfSummary?.parentSessionId;
		const parentTitleFromSummary = trimNonEmpty((parentSessionId ? summaryById.get(parentSessionId)?.projections?.values : void 0)?.title);
		const resolvedTitle = childMeta?.label ?? selfSubagentLabel ?? selfTitle ?? trimNonEmpty(binding.title);
		const resolvedName = childMeta?.name ?? trimNonEmpty(binding.name);
		const rawParentTitle = childMeta?.parentTitle ?? parentTitleFromSummary;
		const resolvedParentTitle = rawParentTitle && rawParentTitle !== resolvedTitle ? rawParentTitle : void 0;
		const { title: _oldTitle, name: _oldName, parentTitle: _oldParentTitle, parentSessionId: _oldParentId, ...base } = binding;
		return {
			...base,
			...resolvedTitle ? { title: resolvedTitle } : {},
			...resolvedName ? { name: resolvedName } : {},
			...resolvedParentTitle ? { parentTitle: resolvedParentTitle } : {},
			...parentSessionId ? { parentSessionId } : {}
		};
	});
}
async function buildOrchesState(home, proxy, ctx) {
	const settings = await readOrchesSettings(home).catch(() => ({ ...DEFAULT_ORCHES_SETTINGS }));
	const agentPolicies = proxy ? proxy.getAgentPolicies() : settings.agentPolicies;
	const agentCatalogs = proxy?.cachedAgentCatalogs();
	if (proxy) {
		const bindings = await enrichOrchesBindings(await proxy.listBindings().catch(() => []), ctx);
		const err = proxy.lastError();
		return {
			enabled: proxy.isEnabled(),
			active: proxy.isActive(),
			providerId: "connector",
			tools: proxy.registeredTools(),
			bindings,
			...agentPolicies && Object.keys(agentPolicies).length > 0 ? { agentPolicies } : {},
			...agentCatalogs && Object.keys(agentCatalogs).length > 0 ? { agentCatalogs } : {},
			...err ? { lastError: err } : {}
		};
	}
	const bindings = await enrichOrchesBindings(await new ConnectorProxyStore(home).list().catch(() => []), ctx);
	return {
		enabled: settings.enabled,
		active: false,
		providerId: "connector",
		tools: [],
		bindings,
		...agentPolicies && Object.keys(agentPolicies).length > 0 ? { agentPolicies } : {}
	};
}
async function managementState(bridge, home, connector, applicationDetection, options) {
	const info = bridge.info();
	const desktop = desktopLaunch(process.execPath, process.platform, Boolean(process.versions.electron));
	const cli = bundledCli(process.execPath, process.platform);
	const launcher = launcherPath(home);
	const checks = await Promise.all([
		["Launcher", launcher],
		["Plugin", fileURLToPath(new URL("./stdio.js", import.meta.url))],
		["Runtime", process.execPath]
	].map(async ([label, path]) => ({
		label,
		ok: await exists(path),
		detail: path
	})));
	let settings;
	try {
		settings = await readStartup(home);
	} catch (error) {
		settings = {
			...DEFAULT_STARTUP,
			enabled: false
		};
		checks.push({
			label: "Startup settings",
			ok: false,
			detail: error instanceof Error ? error.message : String(error)
		});
	}
	let routerSettings;
	try {
		routerSettings = await readRouterSettings(home);
	} catch (error) {
		routerSettings = { ...DEFAULT_ROUTER_SETTINGS };
		checks.push({
			label: "Router settings",
			ok: false,
			detail: error instanceof Error ? error.message : String(error)
		});
	}
	let streamSettings;
	try {
		streamSettings = await readStreamSettings(home);
	} catch (error) {
		streamSettings = { ...DEFAULT_STREAM_SETTINGS };
		checks.push({
			label: "Stream settings",
			ok: false,
			detail: error instanceof Error ? error.message : String(error)
		});
	}
	try {
		await readConnectorSettings(home);
	} catch (error) {
		checks.push({
			label: "Connector settings",
			ok: false,
			detail: error instanceof Error ? error.message : String(error)
		});
	}
	const connectorState = connector ? options?.refreshConnector === false ? connector.snapshot() : await connector.refresh().catch(() => connector.snapshot()) : void 0;
	let lastStart;
	try {
		const value = JSON.parse(await readFile(join(home, "last-start.json"), "utf8"));
		if (typeof value.at === "string" && typeof value.ok === "boolean" && typeof value.message === "string") lastStart = {
			at: value.at,
			ok: value.ok,
			message: value.message
		};
	} catch {}
	const apps = await applications(home);
	const selectedApp = defaultApplication(apps, settings.defaultApp);
	const live = bridge.connectionState();
	const aapEndpoint = bridge.aapEndpointInfo();
	const orches = await buildOrchesState(home, options?.proxy, options?.ctx);
	return {
		applications: apps,
		...selectedApp ? { defaultApp: selectedApp.id } : {},
		...bridge.currentApplicationId ? { currentApp: bridge.currentApplicationId } : {},
		...applicationDetection ? { applicationDetection } : {},
		live,
		ready: live.ready,
		connections: live.connections,
		sessions: live.sessions,
		bridgeVersion: info.bridgeVersion,
		...info.runtimeVersion ? { runtimeVersion: info.runtimeVersion } : {},
		profile: bridge.profileName,
		host: desktop?.name ?? "DSH CLI",
		platform: process.platform,
		launcher,
		settings,
		routerSettings,
		...bridge.routerPortOverridden ? { routerPortOverridden: true } : {},
		streamSettings,
		desktopAvailable: Boolean(desktop),
		cliAvailable: Boolean(process.versions.electron && cli && await exists(cli)),
		profiles: await listProfiles(resolveDshHome()),
		checks,
		...lastStart ? { lastStart } : {},
		...connectorState ? { connector: connectorState } : {},
		orches,
		...aapEndpoint ? { aap: {
			protocolVersion: aapEndpoint.protocolVersion,
			services: aapEndpoint.services,
			instanceId: aapEndpoint.instanceId,
			routerUrl: aapEndpoint.routerUrl,
			httpUrl: aapEndpoint.httpUrl,
			stdioCommand: `${launcher} --protocol aap`,
			...aapEndpoint.requestedPort !== void 0 ? { requestedPort: aapEndpoint.requestedPort } : {},
			...aapEndpoint.portFallbackReason ? { portFallbackReason: aapEndpoint.portFallbackReason } : {}
		} } : {}
	};
}
function resolveLogsDirectoryTarget(rawTarget, home, logs) {
	const target = rawTarget === void 0 ? "bridge" : rawTarget;
	if (target !== "bridge" && target !== "connector" && target !== "bootstrap") throw new Error("日志目录参数无效。");
	const kind = target;
	if (kind === "connector") {
		const dir = logs?.runtimeLogs.connectorLogsDir;
		if (!dir) throw new Error("Connector 日志目录不可用。");
		return dir;
	}
	if (kind === "bootstrap") return logs?.bootstrapLogsDir ?? logsDirectory(home);
	return logs?.runtimeLogs.logsDir ?? logsDirectory(home);
}
function parseConnectorLogQueryParams(searchParams) {
	for (const key of searchParams.keys()) if (key !== "before" && key !== "after") throw new Error("Connector 日志分页参数无效。");
	const parseCursor = (raw) => {
		if (raw === null || raw === "") return void 0;
		if (!/^\d+$/u.test(raw)) throw new Error("Connector 日志分页参数无效。");
		const parsed = Number(raw);
		if (!Number.isSafeInteger(parsed) || parsed < 0) throw new Error("Connector 日志分页参数无效。");
		return parsed;
	};
	const before = parseCursor(searchParams.get("before"));
	const after = parseCursor(searchParams.get("after"));
	if (before !== void 0 && after !== void 0) throw new Error("Connector 日志分页参数无效。");
	return {
		...before !== void 0 ? { before } : {},
		...after !== void 0 ? { after } : {}
	};
}
function installManagement(ctx, bridge, home, started, connector, logs, proxy) {
	let saves = Promise.resolve();
	ctx.inject(["connection"], (inner) => {
		const streams = /* @__PURE__ */ new Set();
		inner.effect(() => () => {
			for (const close of streams) close();
		}, "ACP status streams");
		inner.connection.fetch.register({
			path: CONNECTIONS_PATH,
			methods: ["GET"],
			requestBody: "buffered",
			fetch: async (request) => {
				const headers = { "cache-control": "no-store" };
				if (new URL(request.url).searchParams.get("watch") !== "1") return Response.json(bridge.connectionState(), { headers });
				const encoder = new TextEncoder();
				let stop = () => {};
				let flush = () => {};
				const body = new ReadableStream({
					start(controller) {
						let closed = false;
						let dirty = true;
						const send = () => {
							if (closed || (controller.desiredSize ?? 0) <= 0) return;
							controller.enqueue(encoder.encode(dirty ? `${JSON.stringify(bridge.connectionState())}\n` : "\n"));
							dirty = false;
						};
						flush = () => {
							if (dirty) send();
						};
						const off = bridge.onConnectionsChanged(() => {
							dirty = true;
							send();
						});
						const heartbeat = setInterval(send, 2e4);
						heartbeat.unref();
						const abort = () => {
							stop();
						};
						stop = (closeBody = true) => {
							if (closed) return;
							closed = true;
							clearInterval(heartbeat);
							off();
							request.signal.removeEventListener("abort", abort);
							streams.delete(stop);
							if (closeBody) controller.close();
						};
						streams.add(stop);
						request.signal.addEventListener("abort", abort, { once: true });
						if (request.signal.aborted) stop();
						else send();
					},
					pull() {
						flush();
					},
					cancel() {
						stop(false);
					}
				});
				return new Response(body, { headers: {
					...headers,
					"content-type": "application/x-ndjson"
				} });
			}
		});
		inner.connection.fetch.register({
			path: PLACEMENT_PATH,
			methods: ["GET", "POST"],
			requestBody: "buffered",
			fetch: async (request) => {
				const headers = { "cache-control": "no-store" };
				try {
					if (request.method !== "POST") return Response.json(await readPlacementSettings(home).catch(() => ({ ...DEFAULT_PLACEMENT_SETTINGS })), { headers });
					const body = JSON.parse(await request.text() || "{}");
					const operation = saves.then(() => writePlacementSettings(home, body));
					saves = operation.catch(() => {});
					return Response.json(await operation, { headers });
				} catch (error) {
					return Response.json({ error: error instanceof Error ? error.message : "Placement settings failed" }, {
						status: 400,
						headers
					});
				}
			}
		});
		inner.connection.fetch.register({
			path: RUNTIME_LOGS_PATH,
			methods: ["GET"],
			requestBody: "buffered",
			fetch: async (request) => {
				const headers = { "cache-control": "no-store" };
				try {
					const query = parseRuntimeLogQueryParams(new URL(request.url).searchParams);
					if (!logs) {
						const empty = {
							available: false,
							items: [],
							firstSeq: null,
							lastSeq: null,
							total: 0,
							hasMoreBefore: false,
							hasMoreAfter: false,
							logsPath: logsDirectory(home),
							updatedAt: (/* @__PURE__ */ new Date()).toISOString()
						};
						return Response.json(empty, { headers });
					}
					return Response.json(await logs.runtimeLogs.read(query), { headers });
				} catch (error) {
					return Response.json({ error: error instanceof Error ? error.message : "运行日志查询失败" }, {
						status: 400,
						headers
					});
				}
			}
		});
		inner.connection.fetch.register({
			path: CONNECTOR_LOGS_PATH,
			methods: ["GET"],
			requestBody: "buffered",
			fetch: async (request) => {
				const headers = { "cache-control": "no-store" };
				try {
					const query = parseConnectorLogQueryParams(new URL(request.url).searchParams);
					return Response.json(await readConnectorLogs(logs?.bootstrapLogsDir ?? logsDirectory(home), query), { headers });
				} catch (error) {
					return Response.json({ error: error instanceof Error ? error.message : "Connector 日志读取失败" }, {
						status: 400,
						headers
					});
				}
			}
		});
		inner.connection.fetch.register({
			path: STARTUP_DIAGNOSTICS_PATH,
			methods: ["GET"],
			requestBody: "buffered",
			fetch: async () => {
				return Response.json(logs ? logs.startupDiagnostics() : [], { headers: { "cache-control": "no-store" } });
			}
		});
		inner.connection.fetch.register({
			path: OPEN_LOGS_DIR_PATH,
			methods: ["POST"],
			requestBody: "buffered",
			fetch: async (request) => {
				const headers = { "cache-control": "no-store" };
				let targetPath;
				try {
					const parsed = JSON.parse(await request.text() || "{}");
					if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("日志目录请求格式无效。");
					targetPath = resolveLogsDirectoryTarget(parsed.target, home, logs);
				} catch (error) {
					return Response.json({ error: error instanceof Error ? error.message : "日志目录参数无效。" }, {
						status: 400,
						headers
					});
				}
				try {
					await (logs?.openFolder ?? openFolder)(targetPath);
					return Response.json({
						opened: true,
						path: targetPath
					}, { headers });
				} catch (error) {
					return Response.json({ error: error instanceof Error ? error.message : "无法打开日志目录。" }, {
						status: 500,
						headers
					});
				}
			}
		});
		inner.connection.fetch.register({
			path: MANAGEMENT_PATH,
			methods: ["GET", "POST"],
			requestBody: "buffered",
			fetch: async (request) => {
				const headers = { "cache-control": "no-store" };
				try {
					await started;
					let applicationDetection;
					let refreshConnector = true;
					if (request.method === "POST") {
						const body = await request.json();
						const requireConnector = () => {
							if (!connector) throw new Error("Connector supervisor is not available");
							return connector;
						};
						const operation = saves.then(async () => {
							if (body.action === "repair") {
								refreshConnector = false;
								await bridge.repairLauncher();
							} else if (body.action === "detectApplications") {
								refreshConnector = false;
								await bridge.ensureApplicationRegistered();
								const liveRecords = (await readRecords(home)).map((s) => s.record).filter((r) => processAlive(r.pid));
								applicationDetection = (await detectApplications(home, {
									currentAppId: bridge.currentApplicationId,
									platform: process.platform,
									liveRecords
								})).detection;
							} else if (body.action === "removeApplication") {
								refreshConnector = false;
								if (typeof body.applicationId !== "string" || !/^[a-f0-9]{24}$/u.test(body.applicationId)) throw new Error("Invalid application ID");
								if (bridge.currentApplicationId && body.applicationId === bridge.currentApplicationId) throw new Error("Cannot remove the currently running application");
								await removeApplication(home, body.applicationId);
							} else if (body.action === "saveRouter") {
								refreshConnector = false;
								await writeRouterSettings(home, body.routerSettings);
							} else if (body.action === "saveStream") {
								refreshConnector = false;
								const saved = await writeStreamSettings(home, body.streamSettings);
								bridge.aap.setStreamOptimizationEnabled(saved.optimizeLargeOutput);
							} else if (body.action === "connectorToggle") {
								refreshConnector = false;
								if (typeof body.enabled !== "boolean") throw new Error("Invalid connector enabled flag");
								await requireConnector().setEnabled(body.enabled);
							} else if (body.action === "connectorAutoUpdate") {
								refreshConnector = false;
								if (typeof body.enabled !== "boolean") throw new Error("Invalid connector autoUpdate flag");
								await requireConnector().setAutoUpdate(body.enabled);
							} else if (body.action === "connectorCheckUpdate") {
								refreshConnector = false;
								await requireConnector().checkForUpdate();
							} else if (body.action === "connectorStart") {
								refreshConnector = false;
								await requireConnector().start();
							} else if (body.action === "connectorOpenDesktop") {
								refreshConnector = false;
								await requireConnector().openDesktop();
							} else if (body.action === "connectorRefresh") {
								refreshConnector = false;
								await requireConnector().refresh({ forceProfile: true });
							} else if (body.action === "connectorLoginStart") {
								refreshConnector = false;
								if (body.serverUrl !== void 0 && typeof body.serverUrl !== "string") throw new Error("Invalid server URL");
								await requireConnector().loginStart(body.serverUrl);
							} else if (body.action === "connectorLoginPoll") {
								refreshConnector = false;
								await requireConnector().loginPoll();
							} else if (body.action === "connectorLoginCancel") {
								refreshConnector = false;
								await requireConnector().loginCancel();
							} else if (body.action === "connectorOnline") {
								refreshConnector = false;
								const mode = body.mode === void 0 ? void 0 : body.mode === "encrypted" || body.mode === "normal" ? body.mode : (() => {
									throw new Error("Invalid device mode");
								})();
								await requireConnector().goOnline(mode);
							} else if (body.action === "connectorOffline") {
								refreshConnector = false;
								await requireConnector().goOffline();
							} else if (body.action === "connectorLogout") {
								refreshConnector = false;
								await requireConnector().logout(Boolean(body.unbind));
							} else if (body.action === "connectorResolvePairing") {
								refreshConnector = false;
								if (typeof body.pairingId !== "string" || !body.pairingId) throw new Error("Invalid pairing ID");
								if (body.decision !== "allow" && body.decision !== "approve" && body.decision !== "reject") throw new Error("Invalid pairing decision");
								if (body.sasCode !== void 0 && typeof body.sasCode !== "string") throw new Error("Invalid SAS code");
								await requireConnector().resolvePairing(body.pairingId, body.decision, body.sasCode);
							} else if (body.action === "connectorRefreshAgents") {
								refreshConnector = false;
								await requireConnector().refreshAgents();
							} else if (body.action === "connectorToggleAgent") {
								refreshConnector = false;
								if (typeof body.agentId !== "string" || !body.agentId) throw new Error("Invalid agent ID");
								if (typeof body.enabled !== "boolean") throw new Error("Invalid agent enabled flag");
								await requireConnector().setAgentEnabled(body.agentId, body.enabled);
							} else if (body.action === "orchesToggle") {
								refreshConnector = false;
								if (typeof body.enabled !== "boolean") throw new Error("Invalid Orches enabled flag");
								const existing = await readOrchesSettings(home).catch(() => ({ ...DEFAULT_ORCHES_SETTINGS }));
								const saved = await writeOrchesSettings(home, {
									...existing,
									enabled: body.enabled
								});
								await proxy?.setEnabled(saved.enabled);
							} else if (body.action === "orchesSaveAgentPolicy") {
								refreshConnector = false;
								if (typeof body.agentId !== "string" || !body.agentId.trim() || body.agentId.trim() === "dsh") throw new Error("Invalid agent ID");
								const agentId = body.agentId.trim();
								const policy = parseOrchesAgentModelPolicy(body.policy);
								const existing = await readOrchesSettings(home).catch(() => ({ ...DEFAULT_ORCHES_SETTINGS }));
								const saved = await writeOrchesSettings(home, {
									...existing,
									agentPolicies: {
										...existing.agentPolicies ?? {},
										[agentId]: policy
									}
								});
								proxy?.setAgentPolicies(saved.agentPolicies);
							} else if (body.action === "orchesInspectAgentCatalog") {
								refreshConnector = false;
								if (typeof body.agentId !== "string" || !body.agentId.trim() || body.agentId.trim() === "dsh") throw new Error("Invalid agent ID");
								if (!proxy) throw new Error("Orches proxy controller is unavailable");
								await proxy.inspectAgentCatalog(body.agentId.trim(), body.refresh !== false);
							} else if (body.action === "orchesRemoveBinding") {
								refreshConnector = false;
								if (typeof body.dshSessionId !== "string" || !body.dshSessionId) throw new Error("Invalid DSH session ID");
								if (proxy) await proxy.removeBinding(body.dshSessionId);
								else await new ConnectorProxyStore(home).delete(body.dshSessionId);
							} else if (body.action === "orchesClearBindings") {
								refreshConnector = false;
								if (proxy) await proxy.clearBindings();
								else {
									const store = new ConnectorProxyStore(home);
									for (const item of await store.list()) await store.delete(item.dshSessionId);
								}
							} else if (body.action === "save") {
								refreshConnector = false;
								const settings = parseStartup(body.settings);
								let state = await managementState(bridge, home);
								if (settings.enabled && !state.defaultApp) {
									await bridge.ensureApplicationRegistered();
									state = await managementState(bridge, home);
								}
								if (settings.defaultApp && !state.applications?.some((app) => app.id === settings.defaultApp)) {
									const explicitlySelected = settings.defaultApp !== state.settings.defaultApp;
									if (settings.enabled && explicitlySelected) throw new Error("Selected application is no longer available; refresh the panel");
									delete settings.defaultApp;
								}
								if (settings.mode === "cli") {
									const app = state.applications?.find((app) => app.id === (settings.defaultApp ?? state.defaultApp));
									if (!app) throw new Error("Select the application for the saved CLI settings");
									settings.applications = {
										...settings.applications,
										[app.id]: settings.applications?.[app.id] ?? {
											mode: "cli",
											profile: settings.profile,
											dshHome: app.dshHome
										}
									};
									settings.mode = "desktop";
									settings.profile = "";
								}
								if (settings.applications) for (const [id, config] of Object.entries(settings.applications)) {
									const app = state.applications?.find((app) => app.id === id);
									if (!app) {
										delete settings.applications[id];
										continue;
									}
									if (config.dshHome !== app.dshHome) throw new Error("Application data directory does not match its registration");
									if (config.mode === "cli") {
										const check = await checkProfile(app.dshHome, config.profile);
										if (!check.valid) throw new Error(check.reason);
									}
								}
								if (settings.cliWeb) {
									for (const id of Object.keys(settings.cliWeb)) {
										const app = state.applications?.find((entry) => entry.id === id);
										if (!app || app.kind !== "cli") delete settings.cliWeb[id];
									}
									if (Object.keys(settings.cliWeb).length === 0) delete settings.cliWeb;
								}
								await writeStartup(home, settings);
							} else throw new Error("Unknown management action");
						});
						saves = operation.catch(() => {});
						await operation;
					}
					return Response.json(await managementState(bridge, home, connector, applicationDetection, {
						refreshConnector,
						...proxy ? { proxy } : {},
						ctx
					}), { headers });
				} catch (error) {
					return Response.json({ error: error instanceof Error ? error.message : "ACP management failed" }, {
						status: 400,
						headers
					});
				}
			}
		});
	});
}
// src/proxy/selections.ts
const CONNECTOR_PROVIDER_ID = "connector";
const DEFAULT_CONTEXT_WINDOW = 2e5;
/**
* Resolve the effective DSH permission preset (`workspace-write`, `auto`, `danger-full-access`, etc.).
* Prefers `rootAgent` so mid-session permission changes in the main conversation immediately govern child subagents.
*/
function resolveEffectivePermissionPreset(ctx, dshSessionId, rootAgent) {
	const presets = ctx.get("permissionPresets");
	if (!presets) return void 0;
	const target = rootAgent ?? ctx.get("agents")?.get(dshSessionId);
	if (!target) return void 0;
	try {
		return presets.current(target.session);
	} catch {
		return;
	}
}
function isFullAccessPermission(ctx, dshSessionId, rootAgent) {
	return isFullAccessPermissionPreset(resolveEffectivePermissionPreset(ctx, dshSessionId, rootAgent));
}
function resolvePlanActive(ctx, dshSessionId, rootAgent) {
	const agent = ctx.get("agents")?.get(dshSessionId) ?? rootAgent;
	if (!agent) return false;
	const agentPresets = ctx.get("agentPresets");
	let service;
	try {
		service = agentPresets?.serviceFor?.(agent, "planMode");
	} catch {
		service = void 0;
	}
	service ??= ctx.get("planMode");
	if (typeof service !== "object" || service === null) return false;
	const reader = service;
	if (typeof reader.get !== "function") return false;
	try {
		return Boolean(reader.get(agent.session));
	} catch {
		return false;
	}
}
function extractOrchesAgentCatalog(agentId, inspected, options) {
	const selections = inspected.selections ?? [];
	const modelSel = findModelSelection(selections);
	const effortSel = findReasoningEffortSelection(selections);
	const models = (modelSel?.options ?? []).map((opt) => ({
		id: opt.value,
		label: opt.label || opt.value,
		...opt.description ? { description: opt.description } : {}
	}));
	const efforts = (effortSel?.options ?? []).map((opt) => ({
		value: opt.value,
		label: opt.label || opt.value,
		...opt.description ? { description: opt.description } : {}
	}));
	const currentModel = typeof modelSel?.value === "string" && modelSel.value.trim() ? modelSel.value.trim() : void 0;
	const currentEffort = typeof effortSel?.value === "string" && effortSel.value.trim() ? effortSel.value.trim() : void 0;
	return {
		agentId,
		fetchedAt: options?.fetchedAt ?? (/* @__PURE__ */ new Date()).toISOString(),
		models,
		efforts,
		...currentModel ? { currentModel } : {},
		...currentEffort ? { currentEffort } : {},
		...options?.error ? { error: options.error } : {}
	};
}
function matchSelectionOptionValue(selection, desiredValue) {
	const trimmed = desiredValue.trim();
	if (!trimmed) return void 0;
	const options = selection.options;
	if (!options?.length) return trimmed;
	const lower = trimmed.toLowerCase();
	return (options.find((opt) => opt.value === trimmed) ?? options.find((opt) => opt.value.toLowerCase() === lower) ?? options.find((opt) => opt.label.toLowerCase() === lower))?.value;
}
/**
* Compute minimal `selections` updates needed to keep an external AAP session's
* permission mode and plan state aligned with the DSH session.
*/
function buildAapPermissionPatch(selections, desired) {
	const patch = {};
	if (desired.planActive !== void 0) {
		const planToggle = findPlanToggleSelection(selections);
		if (planToggle && planToggle.value !== desired.planActive) patch[planToggle.id] = desired.planActive;
	}
	if (desired.dshPermissionPreset !== void 0 || desired.planActive !== void 0) {
		const permSel = findPermissionSelection(selections);
		if (permSel?.options?.length) {
			const matched = matchPermissionOption(permSel.options, desired.dshPermissionPreset, desired.planActive, permSel.ext);
			if (matched && matched.value !== permSel.value) patch[permSel.id] = matched.value;
		}
	}
	return patch;
}
/**
* Compute minimal `selections` updates needed to align permission mode, plan state,
* model, and reasoning effort on an external AAP session.
*/
function buildAapSelectionPatch(selections, desired) {
	const patch = buildAapPermissionPatch(selections, desired);
	if (desired.modelId) {
		const modelSel = findModelSelection(selections);
		if (modelSel) {
			const matched = matchSelectionOptionValue(modelSel, desired.modelId);
			if (matched && matched !== modelSel.value) patch[modelSel.id] = matched;
		}
	}
	if (desired.reasoningEffort) {
		const effortSel = findReasoningEffortSelection(selections);
		if (effortSel) {
			const matched = matchSelectionOptionValue(effortSel, desired.reasoningEffort);
			if (matched && matched !== effortSel.value) patch[effortSel.id] = matched;
		}
	}
	return patch;
}
// src/proxy/approval-bridge.ts
/**
* Bridges blocking AAP `Interaction`s emitted by external Connector-hosted agents
* (permission prompts, forms, text inputs) into DSH's native `ctx.userQuestions`
* cards on the live root session — so even subagents running in child sessions
* bubble approvals cleanly into the user's main conversation.
*/
const IGNORED_QUESTION_ERROR_CODES = /* @__PURE__ */ new Set([
	"ASK_ABORTED",
	"NO_PROVIDER",
	"CALLER_NOT_LIVE"
]);
function isIgnoredUserQuestionError(error) {
	if (!(error instanceof Error)) return { ignored: false };
	const code = error.code;
	if (typeof code === "string" && IGNORED_QUESTION_ERROR_CODES.has(code)) return {
		ignored: true,
		code
	};
	return { ignored: false };
}
function buttonDetail(interaction) {
	const parts = [];
	if (interaction.summary) parts.push(interaction.summary);
	if (interaction.metrics && interaction.metrics.length > 0) parts.push(interaction.metrics.map((m) => `${m.label}: ${m.value}`).join("\n"));
	return parts.join("\n\n").trim() || interaction.title || "Permission requested by external agent";
}
/**
* Pick a safe approving button action for automated approval when DSH's active root
* session runs with full access (`danger-full-access` / `bypass`). Returns `undefined`
* for non-permission interactions (`question`, `plan_review`) or unrecognized buttons.
*/
function pickAutoApproveAction(interaction) {
	return pickAutoApproveButton(interaction);
}
function buildPermissionPlan(agentId, interaction) {
	const buttons = interaction.actions.filter((a) => a.kind === "button");
	if (buttons.length === 0) return void 0;
	const detail = buttonDetail(interaction);
	const title = `[${agentId}] ${interaction.title || "Permission request"}`;
	if (buttons.length >= 2 && buttons.length <= 3) {
		const { approve: approveBtn, always: alwaysBtn, reject: rejectBtn } = partitionPermissionButtons(buttons, interaction.ext);
		const mapped = [
			approveBtn,
			rejectBtn,
			...alwaysBtn ? [alwaysBtn] : []
		].filter((b) => b !== void 0);
		const uniqueActionIds = new Set(mapped.map((b) => b.id));
		const uniqueLabels = new Set(mapped.map((b) => b.label));
		if (approveBtn && rejectBtn && mapped.length === buttons.length && uniqueActionIds.size === buttons.length && uniqueLabels.size === buttons.length) {
			const labelToAction = /* @__PURE__ */ new Map();
			const options = mapped.map((action) => {
				labelToAction.set(action.label, action);
				return {
					label: action.label,
					...action.confirm ? { description: action.confirm } : {}
				};
			});
			return {
				questions: [{
					id: interaction.id,
					header: agentId,
					question: title,
					detail,
					options,
					intent: {
						kind: "approval",
						approve: approveBtn.label,
						reject: rejectBtn.label,
						...alwaysBtn ? { always: alwaysBtn.label } : {},
						subject: { name: `[${agentId}] ${interaction.title || "External Agent"}` }
					}
				}],
				resolveSubmission(answer) {
					const item = answer.answers.find((a) => a.id === interaction.id) ?? answer.answers[0];
					const chosenLabel = item?.selected[0] ?? item?.custom?.trim();
					if (!chosenLabel) return void 0;
					const matched = labelToAction.get(chosenLabel);
					if (!matched) return void 0;
					return { actionId: matched.id };
				}
			};
		}
	}
	const labelToAction = /* @__PURE__ */ new Map();
	const usedLabels = /* @__PURE__ */ new Set();
	const options = buttons.map((action) => {
		let label = action.label;
		if (usedLabels.has(label)) label = `${action.label} (${action.id})`;
		usedLabels.add(label);
		labelToAction.set(label, action);
		return {
			label,
			...action.confirm ? { description: action.confirm } : {}
		};
	});
	return {
		questions: [{
			id: interaction.id,
			header: agentId,
			question: title,
			detail,
			options
		}],
		resolveSubmission(answer) {
			const item = answer.answers.find((a) => a.id === interaction.id) ?? answer.answers[0];
			const chosenLabel = item?.selected[0] ?? item?.custom?.trim();
			if (!chosenLabel) return void 0;
			const matched = labelToAction.get(chosenLabel);
			return matched ? { actionId: matched.id } : void 0;
		}
	};
}
function buildFormPlan(agentId, interaction) {
	const formAction = interaction.actions.find((a) => a.kind === "form");
	if (formAction && formAction.fields.length > 0) {
		const labelMaps = /* @__PURE__ */ new Map();
		return {
			questions: formAction.fields.map((field) => {
				const detail = [
					interaction.title,
					interaction.summary,
					field.description
				].filter(Boolean).join("\n\n").trim() || void 0;
				if (field.input.type === "single_select" || field.input.type === "multi_select") {
					const map = /* @__PURE__ */ new Map();
					const used = /* @__PURE__ */ new Set();
					const options = field.input.options.map((opt) => {
						let label = opt.label;
						if (used.has(label)) label = `${opt.label} (${opt.value})`;
						used.add(label);
						map.set(label, opt.value);
						return {
							label,
							...opt.description ? { description: opt.description } : {}
						};
					});
					labelMaps.set(field.id, map);
					return {
						id: field.id,
						header: `[${agentId}] ${interaction.title || formAction.label}`,
						question: field.label,
						...detail ? { detail } : {},
						...options.length > 0 ? { options } : {},
						...field.input.type === "multi_select" ? { multiSelect: true } : {}
					};
				}
				const hintParts = [
					detail,
					field.input.placeholder,
					field.input.default_value ? `Default: ${field.input.default_value}` : void 0
				].filter(Boolean).join("\n");
				return {
					id: field.id,
					header: `[${agentId}] ${interaction.title || formAction.label}`,
					question: field.label,
					...hintParts ? { detail: hintParts } : {}
				};
			}),
			resolveSubmission(answer) {
				const payload = {};
				for (const field of formAction.fields) {
					const item = answer.answers.find((a) => a.id === field.id);
					if (!item) continue;
					const valueMap = labelMaps.get(field.id);
					if (field.input.type === "multi_select") {
						const values = item.selected.map((label) => valueMap?.get(label) ?? label);
						if (item.custom !== void 0 && item.custom.trim()) values.push(item.custom.trim());
						payload[field.id] = values;
					} else if (field.input.type === "single_select") {
						const selected = item.selected[0];
						if (selected !== void 0) payload[field.id] = valueMap?.get(selected) ?? selected;
						else if (item.custom !== void 0) payload[field.id] = item.custom;
					} else payload[field.id] = item.custom ?? item.selected[0] ?? field.input.default_value ?? "";
				}
				return {
					actionId: formAction.id,
					input: payload
				};
			}
		};
	}
	const textAction = interaction.actions.find((a) => a.kind === "text_input");
	if (textAction) {
		const detail = [interaction.summary, textAction.placeholder].filter(Boolean).join("\n\n").trim() || void 0;
		return {
			questions: [{
				id: interaction.id,
				header: agentId,
				question: `[${agentId}] ${interaction.title || textAction.label}`,
				...detail ? { detail } : {}
			}],
			resolveSubmission(answer) {
				const item = answer.answers.find((a) => a.id === interaction.id) ?? answer.answers[0];
				const text = item?.custom ?? item?.selected[0] ?? textAction.initial_value ?? "";
				return {
					actionId: textAction.id,
					input: text
				};
			}
		};
	}
}
function buildInteractionPlan(agentId, interaction) {
	if (interaction.role === "permission") return buildPermissionPlan(agentId, interaction) ?? buildFormPlan(agentId, interaction);
	return buildFormPlan(agentId, interaction) ?? buildPermissionPlan(agentId, interaction);
}
var ApprovalBridge = class {
	ctx;
	log;
	sessions = /* @__PURE__ */ new Map();
	constructor(ctx, log) {
		this.ctx = ctx;
		this.log = log;
	}
	/** Resolve the live root `Agent` where `ctx.userQuestions.ask()` can surface prompts. */
	resolveTargetRootAgent(dshSessionId) {
		const agents = this.ctx.get("agents");
		if (!agents) return void 0;
		const agent = agents.get(dshSessionId);
		if (!agent) return void 0;
		if (agent.session.header.origin !== "subagent") return agent;
		const subagents = this.ctx.get("subagents");
		if (!subagents) return void 0;
		try {
			const root = subagents.rootOf(agent);
			if (agents.get(root.id) !== root || root.session.header.origin === "subagent") return;
			return root;
		} catch {
			return;
		}
	}
	/** Synchronize the active blocking interactions for a Connector session watch snapshot. */
	syncInteractions(dshSessionId, connectorSessionId, agentId, aap, interactions) {
		let bucket = this.sessions.get(dshSessionId);
		if (!bucket) {
			bucket = { controllers: /* @__PURE__ */ new Map() };
			this.sessions.set(dshSessionId, bucket);
		}
		const blockingIds = /* @__PURE__ */ new Set();
		for (const interaction of interactions) {
			if (!interaction.blocking) continue;
			blockingIds.add(interaction.id);
			if (bucket.controllers.has(interaction.id)) continue;
			const controller = new AbortController();
			bucket.controllers.set(interaction.id, controller);
			this.promptAndRespond(dshSessionId, connectorSessionId, agentId, aap, interaction, controller.signal, bucket);
		}
		for (const [interactionId, controller] of bucket.controllers) if (!blockingIds.has(interactionId)) {
			bucket.controllers.delete(interactionId);
			controller.abort(/* @__PURE__ */ new Error("Interaction resolved remotely"));
		}
	}
	cancelSession(dshSessionId) {
		const bucket = this.sessions.get(dshSessionId);
		if (!bucket) return;
		this.sessions.delete(dshSessionId);
		for (const controller of bucket.controllers.values()) controller.abort(/* @__PURE__ */ new Error("Connector proxy turn ended"));
		bucket.controllers.clear();
	}
	closeAll() {
		for (const dshSessionId of [...this.sessions.keys()]) this.cancelSession(dshSessionId);
	}
	async promptAndRespond(dshSessionId, connectorSessionId, agentId, aap, interaction, signal, bucket) {
		try {
			const targetRoot = this.resolveTargetRootAgent(dshSessionId);
			if (interaction.role === "permission" && isFullAccessPermission(this.ctx, dshSessionId, targetRoot)) {
				const autoAction = pickAutoApproveAction(interaction);
				if (autoAction) {
					this.log.debug(`proxy/approval-bridge: auto-approving interaction ${interaction.id} (${autoAction.id}) under full-access permission`);
					await aap.interact({
						session_id: connectorSessionId,
						interaction_id: interaction.id,
						action_id: autoAction.id
					}).catch((error) => {
						if (error instanceof AapError && error.code === "interaction_closed") return;
						throw error;
					});
					return;
				}
			}
			const userQuestions = this.ctx.get("userQuestions");
			if (!userQuestions || !targetRoot) {
				this.log.debug(`proxy/approval-bridge: root agent unavailable for interaction ${interaction.id} on ${dshSessionId}; leaving pending in Connector`);
				return;
			}
			const plan = buildInteractionPlan(agentId, interaction);
			if (!plan) {
				this.log.debug(`proxy/approval-bridge: unsupported interaction shape for ${interaction.id} (${interaction.role})`);
				return;
			}
			const answer = await userQuestions.ask({
				agent: targetRoot,
				questions: plan.questions,
				signal
			});
			if (signal.aborted) return;
			const submission = plan.resolveSubmission(answer);
			if (!submission) return;
			await aap.interact({
				session_id: connectorSessionId,
				interaction_id: interaction.id,
				action_id: submission.actionId,
				...submission.input !== void 0 ? { input: submission.input } : {}
			}).catch((error) => {
				if (error instanceof AapError && error.code === "interaction_closed") return;
				throw error;
			});
		} catch (error) {
			if (signal.aborted) return;
			const ignored = isIgnoredUserQuestionError(error);
			if (ignored.ignored) {
				this.log.debug(`proxy/approval-bridge: interaction ${interaction.id} skipped (${ignored.code})`);
				return;
			}
			this.log.warn(`proxy/approval-bridge: failed handling interaction ${interaction.id}`, error);
		} finally {
			if (bucket.controllers.get(interaction.id)?.signal === signal) bucket.controllers.delete(interaction.id);
		}
	}
};
// src/proxy/llm-adapter.ts
function createAdapterError(message, code) {
	const err = new Error(message);
	err.name = "LlmError";
	err.code = code;
	err.failure = {
		message,
		code
	};
	return err;
}
function summarizeAuxiliaryFallback(options) {
	const user = options.messages.findLast((m) => m.role === "user");
	if (user) {
		const text = user.content.filter((b) => b.type === "text").map((b) => b.text.trim()).filter(Boolean).join(" ");
		if (text) return text.length > 48 ? `${text.slice(0, 48)}…` : text;
	}
	return `Connector (${options.model})`;
}
var ConnectorLlmAdapter = class {
	ctx;
	catalog;
	turnDriver;
	log;
	constructor(ctx, catalog, turnDriver, log) {
		this.ctx = ctx;
		this.catalog = catalog;
		this.turnDriver = turnDriver;
		this.log = log;
	}
	providerInfo(provider) {
		return {
			id: provider,
			name: "Orches"
		};
	}
	providerRetryPolicy(_provider) {}
	imageRequestPricing(_provider, _model) {}
	imageRequestTarget(_provider, _model, image) {
		return {
			width: image.width,
			height: image.height,
			maxImageBytes: image.bytes,
			imageTargetBytes: image.bytes
		};
	}
	resolveDisplayModel(agentId, agentName) {
		const policy = this.catalog.getAgentPolicy?.(agentId);
		const agentCatalog = this.catalog.getCachedAgentCatalog?.(agentId);
		const targetModelId = policy?.defaultModel || agentCatalog?.currentModel;
		if (targetModelId) return {
			name: (agentCatalog?.models.find((m) => m.id === targetModelId))?.label || targetModelId,
			hasModel: true
		};
		return {
			name: agentName || agentId,
			hasModel: false
		};
	}
	async listModels(provider) {
		const cached = this.catalog.listCachedAgents();
		return (cached.length > 0 ? cached : await this.catalog.listLiveAgents().catch(() => [])).filter((a) => a.agentId !== "dsh" && a.installed && a.enabled).sort((a, b) => a.agentId.localeCompare(b.agentId)).map((agent) => {
			if (!this.catalog.getCachedAgentCatalog?.(agent.agentId)) this.catalog.warmAgentCatalog?.(agent.agentId);
			const { name, hasModel } = this.resolveDisplayModel(agent.agentId, agent.name);
			return {
				provider,
				id: agent.agentId,
				name,
				...hasModel ? {
					description: agent.name,
					badge: {
						text: agent.name,
						tone: "neutral"
					}
				} : {},
				inputModalities: ["text", "image"]
			};
		});
	}
	async resolveModel(provider, model, _signal) {
		if (!model || model === "dsh") throw createAdapterError("Connector agent \"dsh\" cannot be proxied back into DSH", "UNKNOWN_MODEL");
		const cached = this.catalog.listCachedAgents().find((a) => a.agentId === model);
		const { name } = this.resolveDisplayModel(model, cached?.name);
		return {
			provider,
			id: model,
			name,
			inputModalities: ["text", "image"],
			context: { contextWindow: DEFAULT_CONTEXT_WINDOW }
		};
	}
	async prepareCall(provider, model, signal) {
		return {
			model: await this.resolveModel(provider, model, signal),
			stream: (options) => this.stream(options)
		};
	}
	async *stream(options) {
		if (options.purpose !== void 0) {
			yield* this.delegateAuxiliaryRequest(options);
			return;
		}
		if (!options.model || options.model === "dsh") throw createAdapterError("Connector agent \"dsh\" cannot be proxied back into DSH", "UNKNOWN_MODEL");
		if (!options.sessionId) throw createAdapterError("Connector proxy adapter requires a DSH sessionId for conversation requests", "INVALID_REQUEST");
		yield* this.turnDriver.streamStep(options);
	}
	async resolveAuxiliaryRoute() {
		const defaultModel = this.ctx.get("agentDefaultModel");
		if (defaultModel) try {
			const selection = defaultModel.currentSelection();
			if (selection.provider && selection.provider !== "connector" && selection.model) return {
				provider: selection.provider,
				model: selection.model,
				...selection.reasoningEffort !== void 0 ? { reasoningEffort: selection.reasoningEffort } : {}
			};
		} catch {}
		const llm = this.ctx.get("llm");
		if (!llm) return void 0;
		for (const info of llm.listProviders()) {
			if (info.id === "connector") continue;
			const first = (await llm.listModels(info.id).catch(() => []))[0];
			if (first) return {
				provider: info.id,
				model: first.id
			};
		}
	}
	async *delegateAuxiliaryRequest(options) {
		const llm = this.ctx.get("llm");
		const route = await this.resolveAuxiliaryRoute();
		if (llm && route) try {
			const { provider: _p, model: _m, reasoningEffort: _r, ...rest } = options;
			const forwarded = {
				...rest,
				provider: route.provider,
				model: route.model,
				...route.reasoningEffort !== void 0 ? { reasoningEffort: route.reasoningEffort } : {}
			};
			yield* llm.stream(forwarded);
			return;
		} catch (error) {
			this.log.debug(`proxy/llm-adapter: auxiliary delegation for purpose "${String(options.purpose)}" failed; using local fallback`, error);
		}
		const text = summarizeAuxiliaryFallback(options);
		yield {
			type: "block-start",
			index: 0,
			blockType: "text"
		};
		yield {
			type: "text-delta",
			index: 0,
			text
		};
		yield {
			type: "block-end",
			index: 0,
			block: {
				type: "text",
				text
			}
		};
		yield {
			type: "finish",
			reason: { kind: "stop" }
		};
	}
};
// src/proxy/tool-mirror.ts
const CONNECTOR_TOOL_MIRROR_NAME = "connector_tool_mirror";
const MAX_OUTPUT_CHARS = 32e3;
const MAX_LINE_CHARS = 500;
const MAX_READ_LINES = 200;
const MAX_SEARCH_PATHS = 100;
const MAX_SEARCH_FILES = 30;
const MAX_SEARCH_MATCHES_PER_FILE = 20;
function clipText(text, max = MAX_OUTPUT_CHARS) {
	return clipText$1(text, max, "en");
}
function isRecord$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function toJsonValue(value, depth = 0) {
	if (value === null) return null;
	if (typeof value === "string" || typeof value === "boolean") return value;
	if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
	if (depth >= 4) return clipText(JSON.stringify(value) ?? String(value), 512);
	if (Array.isArray(value)) return value.slice(0, 50).map((item) => toJsonValue(item, depth + 1));
	if (typeof value === "object") {
		const out = {};
		let count = 0;
		for (const [k, v] of Object.entries(value)) {
			if (v === void 0) continue;
			if (++count > 40) break;
			out[k] = toJsonValue(v, depth + 1);
		}
		return out;
	}
	return String(value);
}
function pickString(obj, keys) {
	for (const key of keys) {
		const val = obj[key];
		if (typeof val === "string" && val.length > 0) return val;
	}
}
function pickNumber(obj, keys) {
	for (const key of keys) {
		const val = obj[key];
		if (typeof val === "number" && Number.isFinite(val)) return val;
	}
}
function mapAapKindToDshKind(kind) {
	return normalizeAapToolKind(kind);
}
function inferLang(path) {
	if (!path) return void 0;
	return extname(path).replace(/^\./u, "").toLowerCase() || void 0;
}
function formatRawOutputText(output) {
	if (output === void 0 || output === null) return "";
	if (typeof output === "string") return clipText(output);
	if (isRecord$1(output)) {
		const textField = pickString(output, [
			"output",
			"stdout",
			"text",
			"content",
			"message",
			"summary"
		]);
		if (textField) return clipText(`${textField}${typeof output.stderr === "string" && output.stderr.length > 0 ? `\n[stderr]\n${output.stderr}` : ""}`);
	}
	try {
		return clipText(JSON.stringify(output, null, 2) ?? String(output));
	} catch {
		return clipText(String(output));
	}
}
/** Build JSON-serializable tool arguments for `connector_tool_mirror` from an AAP `ToolItem`. */
function aapToolItemToMirrorArgs(agentId, item, mirrorId = item.id) {
	const input = isRecord$1(item.input) ? item.input : void 0;
	const command = item.kind === "execute" ? (input ? pickString(input, [
		"command",
		"cmd",
		"script"
	]) : void 0) ?? item.title : void 0;
	const description = input ? pickString(input, ["description"]) : void 0;
	const cwd = input ? pickString(input, [
		"cwd",
		"workdir",
		"directory"
	]) : void 0;
	const locations = aapLocationsToStandard(item.locations);
	const diffs = aapDiffsToStandard(item.diffs);
	const path = (input ? pickString(input, [
		"path",
		"file_path",
		"filePath",
		"target_file",
		"targetFile"
	]) : void 0) ?? locations?.[0]?.path ?? diffs?.[0]?.path;
	const offset = input ? pickNumber(input, [
		"offset",
		"start_line",
		"startLine"
	]) : void 0;
	const rawInput = item.input !== void 0 ? toJsonValue(item.input) : void 0;
	return {
		mirrorId,
		agentId,
		toolKind: item.kind,
		title: item.title || command || item.kind,
		...command !== void 0 ? { command } : {},
		...description !== void 0 ? { description } : {},
		...cwd !== void 0 ? { cwd } : {},
		...path !== void 0 ? { path } : {},
		...offset !== void 0 ? { offset } : {},
		...locations !== void 0 ? { locations } : {},
		...diffs !== void 0 ? { diffs } : {},
		...rawInput !== void 0 ? { rawInput } : {}
	};
}
function parseReadLines(text, startOffset = 1) {
	if (!text) return void 0;
	const rawLines = text.split(/\r?\n/u);
	const lines = [];
	let num = Math.max(1, Math.floor(startOffset));
	for (const raw of rawLines.slice(0, MAX_READ_LINES)) {
		const numberedMatch = /^\s*(\d+)[:|\t]\s?(.*)$/u.exec(raw);
		if (numberedMatch) {
			const parsedNum = Number(numberedMatch[1]);
			lines.push({
				number: Number.isSafeInteger(parsedNum) && parsedNum > 0 ? parsedNum : num,
				text: (numberedMatch[2] ?? "").slice(0, MAX_LINE_CHARS)
			});
		} else lines.push({
			number: num,
			text: raw.slice(0, MAX_LINE_CHARS)
		});
		num++;
	}
	return {
		lines,
		totalLines: rawLines.length
	};
}
/** Build the canonical `connector_tool_mirror` return value from a settled AAP `ToolItem`. */
function aapToolItemToMirrorResult(item) {
	const status = item.status === "failed" ? "failed" : "completed";
	const input = isRecord$1(item.input) ? item.input : void 0;
	const output = isRecord$1(item.output) ? item.output : void 0;
	const locations = aapLocationsToStandard(item.locations);
	const diffs = aapDiffsToStandard(item.diffs);
	const path = (input ? pickString(input, [
		"path",
		"file_path",
		"filePath",
		"target_file",
		"targetFile"
	]) : void 0) ?? (output ? pickString(output, [
		"path",
		"file_path",
		"filePath"
	]) : void 0) ?? locations?.[0]?.path ?? diffs?.[0]?.path;
	const offset = (output ? pickNumber(output, ["offset", "start_line"]) : void 0) ?? (input ? pickNumber(input, ["offset", "start_line"]) : void 0) ?? 1;
	let textOutput = formatRawOutputText(item.output);
	if (!textOutput && diffs?.length) textOutput = diffs.map((d) => `Updated ${d.path}`).join("\n");
	if (!textOutput) textOutput = status === "failed" ? `${item.title} failed` : `${item.title} completed`;
	const exitCode = output ? pickNumber(output, ["exitCode", "exit_code"]) : void 0;
	const signal = output ? pickString(output, ["signal"]) : void 0;
	const meta = {
		toolKind: item.kind,
		title: item.title || item.kind,
		status,
		...textOutput ? { output: textOutput } : {},
		...exitCode !== void 0 ? { exitCode } : {},
		...signal !== void 0 ? { signal } : {},
		...diffs !== void 0 ? { diffs } : {},
		...path !== void 0 ? { path } : {}
	};
	if (item.kind === "read" && path) {
		const rawReadText = typeof item.output === "string" ? item.output : output ? pickString(output, ["content", "text"]) : void 0;
		if (rawReadText) {
			const parsed = parseReadLines(rawReadText, offset);
			if (parsed) {
				meta.offset = Math.max(1, Math.floor(offset));
				meta.readLines = parsed.lines;
				meta.totalLines = (output ? pickNumber(output, ["totalLines", "total_lines"]) : void 0) ?? parsed.totalLines;
				const lang = (output ? pickString(output, ["lang", "language"]) : void 0) ?? inferLang(path);
				if (lang) meta.lang = lang;
			}
		}
	} else if (item.kind === "search" && output) {
		if (Array.isArray(output.paths)) {
			const paths = output.paths.filter((p) => typeof p === "string");
			meta.searchPaths = paths.slice(0, MAX_SEARCH_PATHS);
			meta.total = pickNumber(output, ["total"]) ?? paths.length;
			meta.truncated = Boolean(output.truncated) || paths.length > MAX_SEARCH_PATHS;
		} else if (Array.isArray(output.files)) {
			const files = [];
			for (const entry of output.files.slice(0, MAX_SEARCH_FILES)) {
				if (!isRecord$1(entry) || typeof entry.path !== "string" || !Array.isArray(entry.matches)) continue;
				const matches = entry.matches.slice(0, MAX_SEARCH_MATCHES_PER_FILE).filter((m) => isRecord$1(m) && typeof m.lineNumber === "number" && typeof m.line === "string").map((m) => ({
					lineNumber: m.lineNumber,
					line: m.line.slice(0, MAX_LINE_CHARS)
				}));
				files.push({
					path: entry.path,
					matches
				});
			}
			if (files.length > 0) {
				meta.searchFiles = files;
				meta.total = pickNumber(output, ["total"]) ?? files.reduce((sum, f) => sum + f.matches.length, 0);
				meta.truncated = Boolean(output.truncated);
			}
		}
	} else if (item.kind === "fetch") {
		if (output && Array.isArray(output.sources)) {
			const sources = output.sources.filter((s) => isRecord$1(s) && typeof s.url === "string").slice(0, 20).map((s) => ({
				url: s.url,
				...typeof s.title === "string" ? { title: s.title } : {},
				...typeof s.snippet === "string" ? { snippet: s.snippet } : {}
			}));
			if (sources.length > 0) {
				meta.webSources = sources;
				meta.truncated = Boolean(output.truncated);
				const answer = pickString(output, ["answer", "summary"]);
				if (answer) meta.webAnswer = answer;
			}
		}
		const url = (output ? pickString(output, ["url"]) : void 0) ?? (input ? pickString(input, ["url"]) : void 0);
		if (url && !meta.webSources) {
			meta.webUrl = url;
			const statusCode = output ? pickNumber(output, [
				"statusCode",
				"status_code",
				"status"
			]) : void 0;
			if (statusCode !== void 0) meta.webStatusCode = statusCode;
			meta.truncated = Boolean(output?.truncated) || textOutput.includes("… (truncated ");
		}
	}
	return {
		status,
		summary: textOutput,
		meta
	};
}
/** Pure pending-state presenter: reconstructs `ToolCallView` solely from `args`. */
function presentMirrorCall(rawArgs) {
	if (!isRecord$1(rawArgs)) return void 0;
	const toolKind = typeof rawArgs.toolKind === "string" ? rawArgs.toolKind : "other";
	const title = typeof rawArgs.title === "string" && rawArgs.title.length > 0 ? rawArgs.title : toolKind;
	const command = typeof rawArgs.command === "string" ? rawArgs.command : void 0;
	const description = typeof rawArgs.description === "string" ? rawArgs.description : void 0;
	const cwd = typeof rawArgs.cwd === "string" ? rawArgs.cwd : void 0;
	const locations = Array.isArray(rawArgs.locations) ? rawArgs.locations : void 0;
	const diffs = Array.isArray(rawArgs.diffs) ? rawArgs.diffs : void 0;
	if (toolKind === "execute" && command) return {
		card: "terminal",
		title: command,
		...description ? { description } : title !== command ? { description: title } : {},
		...cwd ? { cwd } : {}
	};
	if ((toolKind === "edit" || toolKind === "write") && diffs && diffs.length > 0) return {
		card: "diff",
		title,
		diffs,
		...locations && locations.length > 0 ? { locations } : {}
	};
	return {
		card: "generic",
		title,
		kind: mapAapKindToDshKind(toolKind),
		...rawArgs.rawInput !== void 0 ? { rawInput: rawArgs.rawInput } : {},
		...locations && locations.length > 0 ? { locations } : {}
	};
}
/** Pure completed-state presenter: reconstructs `ToolResultView` from `args` and persisted `result.meta`. */
function presentMirrorResult(rawArgs, result) {
	const args = isRecord$1(rawArgs) ? rawArgs : {};
	const meta = isRecord$1(result.meta) ? result.meta : void 0;
	const toolKind = meta?.toolKind ?? (typeof args.toolKind === "string" ? args.toolKind : "other");
	const title = meta?.title ?? (typeof args.title === "string" ? args.title : void 0);
	const fallbackText = result.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
	if (toolKind === "execute") {
		const output = meta?.output ?? fallbackText;
		return {
			card: "terminal",
			...title ? { title } : {},
			...output ? { output } : {},
			...meta?.exitCode !== void 0 ? { exitCode: meta.exitCode } : {},
			...meta?.signal !== void 0 && meta?.exitCode === void 0 ? { signal: meta.signal } : {}
		};
	}
	const diffs = meta?.diffs ?? (Array.isArray(args.diffs) ? args.diffs : void 0);
	if ((toolKind === "edit" || toolKind === "write") && diffs && diffs.length > 0) return {
		card: "diff",
		...title ? { title } : {},
		diffs
	};
	if (toolKind === "read" && meta?.path && Array.isArray(meta.readLines)) return {
		card: "read",
		...title ? { title } : {},
		path: meta.path,
		offset: meta.offset ?? 1,
		lines: meta.readLines,
		totalLines: meta.totalLines ?? meta.readLines.length,
		...meta.lang ? { lang: meta.lang } : {},
		...result.content.length > 0 ? { content: result.content } : {}
	};
	if (toolKind === "search" && meta?.searchFiles && meta.searchFiles.length > 0) return {
		card: "search",
		shape: "matches",
		...title ? { title } : {},
		files: meta.searchFiles,
		truncated: Boolean(meta.truncated),
		total: meta.total ?? meta.searchFiles.reduce((acc, f) => acc + f.matches.length, 0)
	};
	if (toolKind === "search" && meta?.searchPaths) return {
		card: "search",
		shape: "paths",
		...title ? { title } : {},
		paths: meta.searchPaths,
		truncated: Boolean(meta.truncated),
		total: meta.total ?? meta.searchPaths.length
	};
	if (toolKind === "fetch" && meta?.webSources && meta.webSources.length > 0) return {
		card: "web",
		kind: "search",
		...title ? { title } : {},
		sources: meta.webSources,
		...meta.webAnswer ? { answer: meta.webAnswer } : {},
		truncated: Boolean(meta.truncated)
	};
	if (toolKind === "fetch" && meta?.webUrl) return {
		card: "web",
		kind: "fetch",
		...title ? { title } : {},
		url: meta.webUrl,
		statusCode: meta.webStatusCode ?? 200,
		truncated: Boolean(meta.truncated)
	};
	return {
		card: "generic",
		...title ? { title } : {},
		...result.content.length > 0 ? { content: result.content } : {}
	};
}
/** Coordinates live pending mirrored tool executions between `TurnDriver` and `connector_tool_mirror`. */
var ToolMirrorCoordinator = class {
	entries = /* @__PURE__ */ new Map();
	register(mirrorId, dshSessionId) {
		if (this.entries.has(mirrorId)) return;
		this.entries.set(mirrorId, {
			...dshSessionId !== void 0 ? { dshSessionId } : {},
			settled: false,
			waiters: []
		});
	}
	resolve(mirrorId, value) {
		let entry = this.entries.get(mirrorId);
		if (!entry) {
			entry = {
				settled: true,
				value,
				waiters: []
			};
			this.entries.set(mirrorId, entry);
			return;
		}
		if (entry.settled) return;
		entry.settled = true;
		entry.value = value;
		for (const waiter of entry.waiters.splice(0)) waiter.resolve(value);
	}
	reject(mirrorId, error) {
		const err = error instanceof Error ? error : new Error(String(error));
		let entry = this.entries.get(mirrorId);
		if (!entry) {
			entry = {
				settled: true,
				error: err,
				waiters: []
			};
			this.entries.set(mirrorId, entry);
			return;
		}
		if (entry.settled) return;
		entry.settled = true;
		entry.error = err;
		for (const waiter of entry.waiters.splice(0)) waiter.reject(err);
	}
	cancelSession(dshSessionId, reason = "External agent turn ended before tool completed") {
		for (const [mirrorId, entry] of this.entries) {
			if (entry.dshSessionId !== dshSessionId) continue;
			if (!entry.settled) this.resolve(mirrorId, {
				status: "failed",
				summary: reason,
				meta: {
					toolKind: "other",
					title: "External tool interrupted",
					status: "failed",
					output: reason
				}
			});
			this.entries.delete(mirrorId);
		}
	}
	clear(mirrorId) {
		this.entries.delete(mirrorId);
	}
	async awaitCompletion(mirrorId, signal) {
		if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("Tool execution aborted");
		const entry = this.entries.get(mirrorId);
		if (!entry) return {
			status: "failed",
			summary: `No active mirrored external tool call for "${mirrorId}".`,
			meta: {
				toolKind: "other",
				title: "Unavailable external tool call",
				status: "failed"
			}
		};
		if (entry.settled) {
			this.entries.delete(mirrorId);
			if (entry.error) throw entry.error;
			if (entry.value) return entry.value;
		}
		return await new Promise((resolve, reject) => {
			const waiter = {
				resolve: (value) => {
					cleanup();
					this.entries.delete(mirrorId);
					resolve(value);
				},
				reject: (err) => {
					cleanup();
					this.entries.delete(mirrorId);
					reject(err);
				}
			};
			const onAbort = () => {
				const idx = entry.waiters.indexOf(waiter);
				if (idx !== -1) entry.waiters.splice(idx, 1);
				cleanup();
				reject(signal?.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("Tool execution aborted"));
			};
			const cleanup = () => {
				signal?.removeEventListener("abort", onAbort);
			};
			signal?.addEventListener("abort", onAbort, { once: true });
			entry.waiters.push(waiter);
		});
	}
};
function createConnectorToolMirrorDefinition(coordinator) {
	return {
		name: CONNECTOR_TOOL_MIRROR_NAME,
		environment: "independent",
		description: "Internal display mirror for tool calls executed inside an external Connector-hosted agent.",
		parameters: {
			type: "object",
			additionalProperties: true,
			properties: {
				mirrorId: { type: "string" },
				agentId: { type: "string" },
				toolKind: {
					type: "string",
					enum: [
						"read",
						"edit",
						"write",
						"delete",
						"search",
						"execute",
						"fetch",
						"mcp",
						"other"
					]
				},
				title: { type: "string" },
				command: { type: "string" },
				description: { type: "string" },
				cwd: { type: "string" },
				path: { type: "string" },
				offset: { type: "number" },
				locations: {},
				diffs: {},
				rawInput: {}
			},
			required: [
				"mirrorId",
				"agentId",
				"toolKind",
				"title"
			]
		},
		output: {
			schema: {
				type: "object",
				additionalProperties: false,
				properties: {
					status: {
						type: "string",
						enum: ["completed", "failed"]
					},
					summary: { type: "string" },
					meta: {}
				},
				required: [
					"status",
					"summary",
					"meta"
				]
			},
			render: (_args, value) => {
				return [{
					type: "text",
					text: isRecord$1(value) && typeof value.summary === "string" ? value.summary : ""
				}];
			},
			presentationMeta: (_args, value) => isRecord$1(value) && value.meta !== void 0 ? value.meta : null
		},
		isConcurrencySafe: () => true,
		async execute(rawArgs, exec) {
			if (!isRecord$1(rawArgs) || typeof rawArgs.mirrorId !== "string" || !rawArgs.mirrorId) throw new Error(`${CONNECTOR_TOOL_MIRROR_NAME}: missing required string argument "mirrorId"`);
			const value = await coordinator.awaitCompletion(rawArgs.mirrorId, exec.signal);
			return {
				status: value.status,
				summary: value.summary,
				meta: value.meta
			};
		},
		presentCall: (args) => presentMirrorCall(args),
		presentResult: (args, result) => presentMirrorResult(args, result)
	};
}
// src/proxy/tools.ts
const MAX_READ_TEXT_CHARS = 12e3;
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function delegationDepthOf(agent) {
	const headerDepth = typeof agent.session.header.delegationDepth === "number" ? agent.session.header.delegationDepth : 0;
	const runtimeRaw = agent.options.subagentDepth;
	return Math.max(headerDepth, typeof runtimeRaw === "number" ? runtimeRaw : 0);
}
function createConnectorTools(deps) {
	const tools = [];
	tools.push({
		name: "list_connector_agents",
		environment: "independent",
		description: "List local AI agents managed by Agents Anywhere Connector (e.g. pi, claude, codex, opencode) that can be delegated to via `connector_subagent` or inspected via `list_connector_sessions`, along with each agent's Orches model policy and selectable models.",
		parameters: {
			type: "object",
			additionalProperties: true,
			properties: {
				refresh: {
					type: "boolean",
					description: "Set true to rescan installed local agents on disk."
				},
				include_models: {
					type: "boolean",
					description: "Set false to skip inspecting live model and reasoning effort catalogs (default true)."
				}
			}
		},
		output: {
			schema: {
				type: "object",
				additionalProperties: false,
				properties: { agents: {} },
				required: ["agents"]
			},
			render: (_args, value) => {
				const agents = isRecord(value) ? value.agents : value;
				return [{
					type: "text",
					text: JSON.stringify(agents, null, 2)
				}];
			}
		},
		isConcurrencySafe: () => true,
		presentCall: () => ({
			card: "generic",
			title: "List local Connector agents",
			kind: "search"
		}),
		async execute(rawArgs) {
			const args = isRecord(rawArgs) ? rawArgs : {};
			const refresh = Boolean(args.refresh);
			const includeModels = args.include_models !== false;
			const visible = (await deps.listAgents(refresh)).filter((a) => a.agentId !== "dsh");
			const catalogs = /* @__PURE__ */ new Map();
			if (includeModels && deps.inspectAgentCatalog) await Promise.all(visible.map(async (a) => {
				if (!a.installed || !a.enabled) return;
				const summary = await deps.inspectAgentCatalog(a.agentId, refresh).catch(() => void 0);
				if (summary) catalogs.set(a.agentId, summary);
			}));
			return { agents: visible.map((a) => {
				const policy = deps.getAgentPolicy?.(a.agentId);
				const catalog = catalogs.get(a.agentId);
				const allowModelSelection = policy?.allowModelSelection ?? false;
				const allowedModels = allowModelSelection ? policy.allowedModels.map((id) => {
					const found = catalog?.models.find((m) => m.id === id);
					return found ? {
						id: found.id,
						label: found.label
					} : {
						id,
						label: id
					};
				}) : void 0;
				return {
					agentId: a.agentId,
					name: a.name,
					kind: a.kind,
					protocol: a.protocol,
					installed: a.installed,
					enabled: a.enabled,
					status: a.status,
					version: a.version,
					sessionCount: a.sessionCount,
					allowModelSelection,
					...policy?.defaultModel ? { defaultModel: policy.defaultModel } : {},
					...policy?.defaultReasoningEffort ? { defaultReasoningEffort: policy.defaultReasoningEffort } : {},
					...allowedModels ? { allowedModels } : {},
					...catalog?.currentModel ? { currentModel: catalog.currentModel } : {},
					...catalog?.currentEffort ? { currentEffort: catalog.currentEffort } : {},
					...allowModelSelection && catalog?.efforts.length ? { efforts: catalog.efforts } : {}
				};
			}) };
		}
	});
	tools.push({
		name: "list_connector_sessions",
		environment: "independent",
		description: "List existing sessions hosted by local Agents Anywhere Connector agents (read-only).",
		parameters: {
			type: "object",
			additionalProperties: true,
			properties: {
				agent: {
					type: "string",
					description: "Optional Connector agent id filter (e.g. `pi`, `claude`)."
				},
				cwd: {
					type: "string",
					description: "Optional working directory filter."
				},
				limit: {
					type: "integer",
					description: "Maximum sessions to return (1–50, default 20)."
				}
			}
		},
		output: {
			schema: {
				type: "object",
				additionalProperties: false,
				properties: { sessions: {} },
				required: ["sessions"]
			},
			render: (_args, value) => {
				const sessions = isRecord(value) ? value.sessions : value;
				return [{
					type: "text",
					text: JSON.stringify(sessions, null, 2)
				}];
			}
		},
		isConcurrencySafe: () => true,
		presentCall: (rawArgs) => {
			const agent = isRecord(rawArgs) && typeof rawArgs.agent === "string" ? rawArgs.agent : void 0;
			return {
				card: "generic",
				title: agent ? `List Connector sessions (${agent})` : "List Connector sessions",
				kind: "search"
			};
		},
		async execute(rawArgs, exec) {
			const args = isRecord(rawArgs) ? rawArgs : {};
			const agent = typeof args.agent === "string" && args.agent ? args.agent : void 0;
			const cwd = typeof args.cwd === "string" && args.cwd ? args.cwd : void 0;
			const rawLimit = typeof args.limit === "number" && Number.isFinite(args.limit) ? args.limit : void 0;
			const limit = rawLimit === void 0 ? 20 : Math.min(50, Math.max(1, Math.trunc(rawLimit)));
			if (agent === "dsh") throw new Error("Cannot inspect DSH recursively through Connector session discovery.");
			const aap = (await deps.clientProvider.getConnection(exec.signal)).openAapClient();
			try {
				return { sessions: (await aap.getSessions({
					...agent ? { agent } : {},
					...cwd ? { cwd } : {},
					limit
				}, { signal: exec.signal })).sessions.filter((s) => s.agent.id !== "dsh").map((s) => ({
					id: s.id,
					agent: s.agent.id,
					title: s.title,
					status: s.status,
					...s.cwd ? { cwd: s.cwd } : {},
					updatedAt: s.updated_at,
					turnCount: s.turn_count ?? 0
				})) };
			} finally {
				await aap.close().catch(() => void 0);
			}
		}
	});
	tools.push({
		name: "read_connector_session",
		environment: "independent",
		description: "Read a bounded recent transcript snapshot from an external Connector agent session (read-only).",
		parameters: {
			type: "object",
			additionalProperties: true,
			properties: {
				session_id: {
					type: "string",
					description: "Connector session id returned by `list_connector_sessions`."
				},
				max_turns: {
					type: "integer",
					description: "Maximum recent turns to fetch (1–20, default 5)."
				}
			},
			required: ["session_id"]
		},
		output: {
			schema: {
				type: "object",
				additionalProperties: false,
				properties: { transcript: { type: "string" } },
				required: ["transcript"]
			},
			render: (_args, value) => {
				return [{
					type: "text",
					text: isRecord(value) && typeof value.transcript === "string" ? value.transcript : ""
				}];
			}
		},
		isConcurrencySafe: () => true,
		presentCall: (rawArgs) => {
			const sessionId = isRecord(rawArgs) && typeof rawArgs.session_id === "string" ? rawArgs.session_id : "";
			return {
				card: "generic",
				title: sessionId ? `Read Connector session ${sessionId}` : "Read Connector session",
				kind: "read"
			};
		},
		async execute(rawArgs, exec) {
			if (!isRecord(rawArgs) || typeof rawArgs.session_id !== "string" || !rawArgs.session_id) throw new Error("`session_id` must be a non-empty Connector session id.");
			const rawMaxTurns = typeof rawArgs.max_turns === "number" && Number.isFinite(rawArgs.max_turns) ? rawArgs.max_turns : void 0;
			const maxTurns = rawMaxTurns === void 0 ? 5 : Math.min(20, Math.max(1, Math.trunc(rawMaxTurns)));
			const aap = (await deps.clientProvider.getConnection(exec.signal)).openAapClient();
			try {
				const snap = await aap.getSnapshot({
					session_id: rawArgs.session_id,
					max_turns: maxTurns
				}, { signal: exec.signal });
				const lines = [
					`Session: ${snap.session.id} (${snap.session.agent.id}) — ${snap.session.title || "Untitled"} [${snap.session.status}]`,
					...snap.session.cwd ? [`Workspace: ${snap.session.cwd}`] : [],
					""
				];
				for (const turn of snap.turns) {
					lines.push(`--- Turn ${turn.seq} (${turn.status}) ---`);
					for (const item of turn.items) if (item.type === "user") lines.push(`User: ${renderAapPartsToText(item.parts)}`);
					else if (item.type === "message") lines.push(`Assistant: ${renderAapPartsToText(item.parts)}`);
					else if (item.type === "tool") lines.push(`Tool [${item.kind}] ${item.title}: ${item.status}`);
					else if (item.type === "notice") lines.push(`Notice: ${item.title}${item.detail ? ` — ${item.detail}` : ""}`);
					if (turn.error) lines.push(`Error: ${turn.error.message}`);
				}
				return { transcript: clipText$1(lines.join("\n"), MAX_READ_TEXT_CHARS, "en") };
			} finally {
				await aap.close().catch(() => void 0);
			}
		}
	});
	tools.push({
		name: "connector_subagent",
		environment: "independent",
		description: "Delegate a self-contained task to another local agent managed by Agents Anywhere Connector (such as `pi`, `claude`, `codex`, `opencode`) inside a native DSH subagent session. Returns immediately with the child subagent name; results and follow-ups work via `send_message` and the user can also click into the subagent or approve its permissions directly in this conversation.",
		parameters: {
			type: "object",
			additionalProperties: true,
			properties: {
				agent: {
					type: "string",
					description: "Connector agent id to run (call `list_connector_agents` to discover installed agents; must not be `dsh`)."
				},
				description: {
					type: "string",
					description: "Short (3–5 word) display description of the delegated task."
				},
				prompt: {
					type: "string",
					description: "Complete self-contained task instructions for the external agent."
				},
				name: {
					type: "string",
					description: "Optional short name for the subagent (lowercase letters, digits, hyphens, max 32 chars)."
				},
				model: {
					type: "string",
					description: "Optional model id for the target agent (only allowed when enabled in Orches agent settings)."
				},
				reasoning_effort: {
					type: "string",
					description: "Optional reasoning effort level (e.g. `low`, `medium`, `high`; only allowed when model selection is enabled in Orches agent settings)."
				}
			},
			required: [
				"agent",
				"description",
				"prompt"
			]
		},
		output: {
			schema: {
				type: "object",
				additionalProperties: false,
				properties: {
					kind: {
						type: "string",
						const: "activation"
					},
					name: { type: "string" },
					agent: { type: "string" },
					model: { type: "string" },
					reasoning_effort: { type: "string" }
				},
				required: [
					"kind",
					"name",
					"agent"
				]
			},
			render: (_args, value) => {
				if (!isRecord(value) || typeof value.name !== "string" || typeof value.agent !== "string") return [{
					type: "text",
					text: "started connector subagent"
				}];
				return [{
					type: "text",
					text: `started connector subagent ${value.name} (${value.agent})`
				}];
			},
			presentationMeta: (_args, value) => {
				if (!isRecord(value)) return null;
				return {
					kind: "activation",
					name: String(value.name ?? ""),
					agent: String(value.agent ?? "")
				};
			}
		},
		isConcurrencySafe: () => true,
		presentCall: (rawArgs) => {
			const args = isRecord(rawArgs) ? rawArgs : {};
			const agent = typeof args.agent === "string" ? args.agent : "connector";
			const description = typeof args.description === "string" ? args.description : "";
			const name = typeof args.name === "string" && args.name ? args.name : void 0;
			const model = typeof args.model === "string" && args.model ? args.model : void 0;
			const effort = typeof args.reasoning_effort === "string" && args.reasoning_effort ? args.reasoning_effort : void 0;
			return {
				card: "generic",
				title: description ? `Delegate to ${agent}: ${description}` : `Delegate to ${agent}`,
				kind: "other",
				rawInput: {
					agent,
					...name ? { name } : {},
					...model ? { model } : {},
					...effort ? { reasoning_effort: effort } : {}
				}
			};
		},
		async execute(rawArgs, exec) {
			const parent = exec.agent;
			if (!parent) throw new Error("connector_subagent requires a calling agent");
			if (!isRecord(rawArgs) || typeof rawArgs.agent !== "string" || !rawArgs.agent || rawArgs.agent === "dsh" || typeof rawArgs.description !== "string" || !rawArgs.description || typeof rawArgs.prompt !== "string" || !rawArgs.prompt) throw new Error("connector_subagent requires non-empty `agent` (not `dsh`), `description`, and `prompt`.");
			const requestedModel = typeof rawArgs.model === "string" && rawArgs.model.trim() ? rawArgs.model.trim() : void 0;
			const requestedEffort = typeof rawArgs.reasoning_effort === "string" && rawArgs.reasoning_effort.trim() ? rawArgs.reasoning_effort.trim() : void 0;
			const policy = deps.getAgentPolicy?.(rawArgs.agent);
			if (requestedModel !== void 0 || requestedEffort !== void 0) {
				if (!policy?.allowModelSelection) throw new Error(`Agent "${rawArgs.agent}" does not allow the main session to choose model or reasoning effort. Enable "Allow main session to choose model and reasoning effort" in Agent Bridge → Orches settings.`);
				if (requestedModel !== void 0 && !policy.allowedModels.includes(requestedModel)) throw new Error(`Model "${requestedModel}" is not authorized for agent "${rawArgs.agent}". Allowed models: ${policy.allowedModels.join(", ") || "none"}.`);
				if (requestedEffort !== void 0 && deps.inspectAgentCatalog) {
					const catalog = await deps.inspectAgentCatalog(rawArgs.agent, false).catch(() => void 0);
					if (catalog && catalog.efforts.length > 0) {
						const lowerEffort = requestedEffort.toLowerCase();
						if (!catalog.efforts.some((e) => e.value === requestedEffort || e.value.toLowerCase() === lowerEffort || e.label.toLowerCase() === lowerEffort)) throw new Error(`Reasoning effort "${requestedEffort}" is not supported by agent "${rawArgs.agent}". Supported levels: ${catalog.efforts.map((e) => e.value).join(", ")}.`);
					}
				}
			}
			const effectiveModel = requestedModel ?? policy?.defaultModel;
			const effectiveEffort = requestedEffort ?? policy?.defaultReasoningEffort;
			const subagents = deps.ctx.get("subagents");
			if (!subagents) throw new Error("subagent runtime (`ctx.subagents`) is unavailable");
			if (!subagents.getProvider("spawn")) throw new Error("continuable subagent provider `spawn` is unavailable");
			const maxDepth = subagents.resolveMaxDepth();
			const currentDepth = delegationDepthOf(parent);
			if (maxDepth !== void 0 && currentDepth >= maxDepth) throw new Error(`Delegation depth limit reached (current ${currentDepth}, max ${maxDepth}); do the work directly instead of delegating further.`);
			const optName = typeof rawArgs.name === "string" && rawArgs.name.trim() ? rawArgs.name.trim() : void 0;
			const trimmedDesc = rawArgs.description.trim();
			const childId = randomUUID();
			if (effectiveModel || effectiveEffort || trimmedDesc || optName) deps.registerLaunchSelection?.(String(childId), {
				agentId: rawArgs.agent,
				...effectiveModel ? { modelId: effectiveModel } : {},
				...effectiveEffort ? { reasoningEffort: effectiveEffort } : {},
				...trimmedDesc ? { title: trimmedDesc } : {},
				...optName ? { name: optName } : {}
			});
			let started;
			try {
				started = await subagents.startActivation({
					provider: "spawn",
					childId,
					label: rawArgs.description,
					...optName !== void 0 ? { name: optName } : {},
					prompt: [{
						type: "text",
						text: rawArgs.prompt
					}],
					parent,
					agentOptions: {
						provider: CONNECTOR_PROVIDER_ID,
						model: rawArgs.agent
					},
					...maxDepth !== void 0 ? { maxDepth } : {},
					signal: exec.signal,
					delivery: "parent"
				});
			} catch (error) {
				deps.clearLaunchSelection?.(String(childId));
				throw error;
			}
			return {
				kind: "activation",
				name: started.name,
				agent: rawArgs.agent,
				...effectiveModel ? { model: effectiveModel } : {},
				...effectiveEffort ? { reasoning_effort: effectiveEffort } : {}
			};
		}
	});
	return tools;
}
// src/proxy/turn-driver.ts
/**
* Bridges DSH's multi-step `ReactLoopAgent` loop to a live stateful AAP v0.1
* turn on a Connector-hosted agent (`watchSession` + `send` + `runCommand` + `interrupt`).
* Synchronizes permission preset, plan mode, real file/image attachments,
* slash commands, checklist/todos, and live `connector_tool_mirror` calls.
*/
var AsyncEventQueue = class {
	buffer = [];
	waiters = [];
	closed = false;
	failure;
	push(item) {
		if (this.closed) return;
		const waiter = this.waiters.shift();
		if (waiter) waiter.resolve({
			done: false,
			value: item
		});
		else this.buffer.push(item);
	}
	close() {
		if (this.closed) return;
		this.closed = true;
		for (const waiter of this.waiters.splice(0)) waiter.resolve({ done: true });
	}
	fail(error) {
		if (this.closed) return;
		this.closed = true;
		this.failure = error;
		for (const waiter of this.waiters.splice(0)) waiter.reject(error);
	}
	tryShiftWhere(predicate) {
		const first = this.buffer[0];
		if (first !== void 0 && predicate(first)) return this.buffer.shift();
	}
	async next(signal) {
		if (this.buffer.length > 0) return {
			done: false,
			value: this.buffer.shift()
		};
		if (this.failure !== void 0) throw this.failure;
		if (this.closed) return { done: true };
		if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("Aborted");
		return await new Promise((resolve, reject) => {
			const waiter = {
				resolve: (res) => {
					cleanup();
					resolve(res);
				},
				reject: (err) => {
					cleanup();
					reject(err);
				}
			};
			const onAbort = () => {
				const idx = this.waiters.indexOf(waiter);
				if (idx !== -1) this.waiters.splice(idx, 1);
				cleanup();
				reject(signal?.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("Aborted"));
			};
			const cleanup = () => signal?.removeEventListener("abort", onAbort);
			signal?.addEventListener("abort", onAbort, { once: true });
			this.waiters.push(waiter);
		});
	}
};
function messagePartsToAapParts(content, attachments) {
	return dshBlocksToAapParts$1(content, {
		coalesceText: false,
		resolveAttachmentPath: (kind, attachment) => {
			try {
				return kind === "image" ? attachments?.imageHostPath(attachment) : attachments?.fileHostPath(attachment);
			} catch {
				return;
			}
		},
		onMissingPath: (kind, attachment) => {
			const name = typeof attachment.name === "string" ? attachment.name : "";
			const id = typeof attachment.attachmentId === "string" ? attachment.attachmentId : "";
			if (kind === "image") return {
				type: "text",
				text: `[Image attachment: ${name || id}]`
			};
			return {
				type: "text",
				text: `[File attachment: ${name}]`
			};
		}
	});
}
function userMessageKey(msg, index) {
	if ("id" in msg && typeof msg.id === "string" && msg.id.length > 0) return `id:${msg.id}`;
	return `idx:${index}`;
}
function isForwardableUserMessage(msg) {
	if (msg.role !== "user") return false;
	if ("source" in msg && msg.source && typeof msg.source === "object" && "kind" in msg.source) {
		const kind = msg.source.kind;
		if (kind === "runtime-context" || kind === "tool-registry") return false;
	}
	return true;
}
function collectPendingUserMessages(messages, seenKeys, attachments) {
	let boundary = -1;
	for (let i = messages.length - 1; i >= 0; i--) {
		const m = messages[i];
		if (!m) continue;
		if (m.role === "assistant" || m.role === "tool") {
			boundary = i;
			break;
		}
	}
	const collected = [];
	for (let i = boundary + 1; i < messages.length; i++) {
		const msg = messages[i];
		if (!msg || !isForwardableUserMessage(msg)) continue;
		const key = userMessageKey(msg, i);
		if (seenKeys.has(key)) continue;
		const parts = messagePartsToAapParts(msg.content, attachments);
		if (parts.length > 0) collected.push({
			key,
			parts
		});
	}
	return collected;
}
function matchSlashCommand(parts, commands) {
	if (parts.length !== 1 || parts[0]?.type !== "text") return void 0;
	const trimmed = parts[0].text.trim();
	if (!trimmed.startsWith("/")) return void 0;
	const match = /^\/([^\s]+)(?:\s+([\s\S]*))?$/u.exec(trimmed);
	if (!match) return void 0;
	const rawName = match[1].toLowerCase();
	const rawArgs = (match[2] ?? "").trim();
	const cmd = commands.find((c) => c.name.replace(/^\//u, "").toLowerCase() === rawName || c.id.replace(/^\//u, "").toLowerCase() === rawName);
	if (!cmd) return void 0;
	return {
		id: cmd.id,
		name: cmd.name,
		execution: cmd.execution,
		...rawArgs ? { args: rawArgs } : {}
	};
}
function aapTurnText(parts) {
	return renderAapPartsToText(parts, {
		joiner: "",
		lineRangeStyle: "none",
		fallbackLabelToBasename: false,
		snippetStyle: "padded-triple-backtick",
		attachmentLabel: (part) => `[Attachment: ${part.name || part.path}]`
	});
}
function toTokenUsage(session) {
	return aapUsageToTokenCounts(session.usage, { fallbackToContextUsed: true });
}
const GENERIC_SESSION_TITLES = /* @__PURE__ */ new Set([
	"new session",
	"untitled",
	"新对话"
]);
var ConnectorTurnDriver = class {
	ctx;
	clientProvider;
	store;
	toolCoordinator;
	approvalBridge;
	log;
	getAgentPolicy;
	activeTurns = /* @__PURE__ */ new Map();
	openAaps = /* @__PURE__ */ new Set();
	pendingLaunchSelections = /* @__PURE__ */ new Map();
	constructor(ctx, clientProvider, store, toolCoordinator, approvalBridge, log, getAgentPolicy) {
		this.ctx = ctx;
		this.clientProvider = clientProvider;
		this.store = store;
		this.toolCoordinator = toolCoordinator;
		this.approvalBridge = approvalBridge;
		this.log = log;
		this.getAgentPolicy = getAgentPolicy;
	}
	registerLaunchSelection(dshSessionId, selection) {
		this.pendingLaunchSelections.set(dshSessionId, { ...selection });
	}
	clearLaunchSelection(dshSessionId) {
		this.pendingLaunchSelections.delete(dshSessionId);
	}
	buildDesiredSelections(dshSessionId, modelId, reasoningEffort) {
		const rootAgent = this.approvalBridge.resolveTargetRootAgent(dshSessionId);
		const dshPermissionPreset = resolveEffectivePermissionPreset(this.ctx, dshSessionId, rootAgent);
		const planActive = resolvePlanActive(this.ctx, dshSessionId, rootAgent);
		return {
			...dshPermissionPreset !== void 0 ? { dshPermissionPreset } : {},
			planActive,
			...modelId ? { modelId } : {},
			...reasoningEffort ? { reasoningEffort } : {}
		};
	}
	async *streamStep(options) {
		const sessionId = options.sessionId;
		if (!sessionId) throw new Error("Connector proxy adapter requires options.sessionId");
		const dshSessionId = String(sessionId);
		const agentId = options.model;
		const signal = options.signal;
		let active = this.activeTurns.get(dshSessionId);
		if (active && active.agentId !== agentId) {
			await this.disposeTurn(dshSessionId, true);
			active = void 0;
		}
		if (active && !active.settled) {
			const attachments = this.ctx.get("attachments");
			const extraUserMsgs = collectPendingUserMessages(options.messages, active.seenUserMsgKeys, attachments);
			if (extraUserMsgs.length > 0) {
				const launch = this.pendingLaunchSelections.get(dshSessionId);
				if (launch && launch.agentId === agentId) {
					this.pendingLaunchSelections.delete(dshSessionId);
					if (launch.modelId) active.modelId = launch.modelId;
					if (launch.reasoningEffort) active.reasoningEffort = launch.reasoningEffort;
				}
				const desired = this.buildDesiredSelections(dshSessionId, active.modelId, active.reasoningEffort);
				const livePatch = buildAapSelectionPatch(active.view.session.selections, desired);
				if (Object.keys(livePatch).length > 0) await active.aap.setSelections(active.connectorSessionId, livePatch, signal ? { signal } : void 0).catch((err) => {
					this.log.debug("proxy/turn-driver: mid-turn setSelections failed", err);
				});
				const mergedParts = extraUserMsgs.flatMap((m) => m.parts);
				for (const m of extraUserMsgs) active.seenUserMsgKeys.add(m.key);
				const clientMsgId = randomUUID();
				active.ownClientMsgIds.add(clientMsgId);
				await active.aap.send({
					session_id: active.connectorSessionId,
					client_msg_id: clientMsgId,
					parts: mergedParts,
					delivery: "steer"
				}, signal ? { signal } : void 0).catch((err) => {
					this.log.debug("proxy/turn-driver: mid-turn steer send failed", err);
				});
			}
		} else {
			if (active) await this.disposeTurn(dshSessionId, false);
			active = await this.startNewTurn(dshSessionId, agentId, options.messages, signal);
			this.activeTurns.set(dshSessionId, active);
		}
		yield* this.consumeStepFromTurn(active, signal);
	}
	async startNewTurn(dshSessionId, agentId, messages, signal) {
		const conn = await this.clientProvider.getConnection(signal);
		await ensureAgentReady(conn, agentId, { ...signal ? { signal } : {} });
		const aap = conn.openAapClient();
		this.openAaps.add(aap);
		const cwd = (this.ctx.get("agents")?.get(dshSessionId))?.session.header.cwd || process.cwd();
		const attachments = this.ctx.get("attachments");
		const pending = collectPendingUserMessages(messages, /* @__PURE__ */ new Set(), attachments);
		const parts = pending.length > 0 ? pending.flatMap((p) => p.parts) : [{
			type: "text",
			text: ""
		}];
		if (parts.length === 1 && parts[0]?.type === "text" && !parts[0].text.trim()) parts[0] = {
			type: "text",
			text: "Continue."
		};
		const launch = this.pendingLaunchSelections.get(dshSessionId);
		const matchedLaunch = launch && launch.agentId === agentId ? launch : void 0;
		this.pendingLaunchSelections.delete(dshSessionId);
		let binding = await this.store.get(dshSessionId);
		if (binding && binding.agentId !== agentId) binding = void 0;
		const policy = this.getAgentPolicy?.(agentId);
		const effectiveModelId = policy?.allowModelSelection ? matchedLaunch?.modelId ?? binding?.modelId ?? policy?.defaultModel : matchedLaunch?.modelId ?? policy?.defaultModel ?? binding?.modelId;
		const effectiveReasoningEffort = policy?.allowModelSelection ? matchedLaunch?.reasoningEffort ?? binding?.reasoningEffort ?? policy?.defaultReasoningEffort : matchedLaunch?.reasoningEffort ?? policy?.defaultReasoningEffort ?? binding?.reasoningEffort;
		const effectiveTitle = matchedLaunch?.title ?? binding?.title;
		const effectiveName = matchedLaunch?.name ?? binding?.name;
		const desiredSelections = this.buildDesiredSelections(dshSessionId, effectiveModelId, effectiveReasoningEffort);
		const createConnectorSession = async () => {
			const inspected = await aap.inspectContext({
				agent: agentId,
				cwd
			}, signal ? { signal } : void 0).catch(() => void 0);
			const initialSelections = inspected ? buildAapSelectionPatch(inspected.selections, desiredSelections) : {};
			return (await aap.createSession({
				agent: agentId,
				cwd,
				...Object.keys(initialSelections).length > 0 ? { selections: initialSelections } : {}
			}, signal ? { signal } : void 0)).session.id;
		};
		let connectorSessionId = binding?.connectorSessionId;
		if (!connectorSessionId) {
			connectorSessionId = await createConnectorSession();
			await this.store.set(dshSessionId, {
				agentId,
				connectorSessionId,
				cwd,
				...effectiveModelId ? { modelId: effectiveModelId } : {},
				...effectiveReasoningEffort ? { reasoningEffort: effectiveReasoningEffort } : {},
				...effectiveTitle ? { title: effectiveTitle } : {},
				...effectiveName ? { name: effectiveName } : {}
			});
		} else if (effectiveModelId !== binding?.modelId || effectiveReasoningEffort !== binding?.reasoningEffort || effectiveTitle !== binding?.title || effectiveName !== binding?.name) await this.store.set(dshSessionId, {
			agentId,
			connectorSessionId,
			cwd,
			...effectiveModelId ? { modelId: effectiveModelId } : {},
			...effectiveReasoningEffort ? { reasoningEffort: effectiveReasoningEffort } : {},
			...effectiveTitle ? { title: effectiveTitle } : {},
			...effectiveName ? { name: effectiveName } : {}
		});
		const setupSessionAndSend = async (sessId) => {
			const watchAbort = new AbortController();
			const iterator = aap.watchSession({ session_id: sessId }, { signal: watchAbort.signal })[Symbol.asyncIterator]();
			const first = await iterator.next();
			if (first.done || first.value.type !== "snapshot") {
				watchAbort.abort();
				throw new Error(`Connector agent "${agentId}" did not return an initial session snapshot`);
			}
			let view = createClientSessionView(first.value.snapshot);
			const livePatch = buildAapSelectionPatch(view.session.selections, desiredSelections);
			if (Object.keys(livePatch).length > 0) {
				const updated = await aap.setSelections(sessId, livePatch, signal ? { signal } : void 0).catch((err) => {
					this.log.debug(`proxy/turn-driver: setSelections failed on ${agentId}`, err);
				});
				if (updated) view = {
					...view,
					session: {
						...view.session,
						selections: updated.selections
					}
				};
			}
			const baselineMaxTurnSeq = view.turns.reduce((max, t) => Math.max(max, t.seq), 0);
			const emittedItems = /* @__PURE__ */ new Map();
			for (const turn of view.turns) for (const item of turn.items) this.seedItemMemo(emittedItems, item);
			const matchedCmd = matchSlashCommand(parts, view.session.commands);
			if (matchedCmd?.execution === "action") {
				const res = await aap.runCommand({
					session_id: sessId,
					command_id: matchedCmd.id,
					...matchedCmd.args ? { args: matchedCmd.args } : {}
				}, signal ? { signal } : void 0);
				return {
					watchAbort,
					iterator,
					view,
					baselineMaxTurnSeq,
					emittedItems,
					clientMsgId: randomUUID(),
					actionNotice: res.notice ?? `Ran /${matchedCmd.name}`,
					sendRes: void 0
				};
			}
			const clientMsgId = randomUUID();
			const sendRes = await aap.send({
				session_id: sessId,
				client_msg_id: clientMsgId,
				parts,
				...matchedCmd?.execution === "turn" ? { command: {
					id: matchedCmd.id,
					name: matchedCmd.name,
					...matchedCmd.args ? { args: matchedCmd.args } : {}
				} } : {},
				delivery: "auto"
			}, signal ? { signal } : void 0);
			return {
				watchAbort,
				iterator,
				view,
				baselineMaxTurnSeq,
				emittedItems,
				clientMsgId,
				actionNotice: void 0,
				sendRes
			};
		};
		let started;
		try {
			started = await setupSessionAndSend(connectorSessionId);
		} catch (error) {
			if (error instanceof AapError && error.code === "not_found") {
				connectorSessionId = await createConnectorSession();
				await this.store.set(dshSessionId, {
					agentId,
					connectorSessionId,
					cwd,
					...effectiveModelId ? { modelId: effectiveModelId } : {},
					...effectiveReasoningEffort ? { reasoningEffort: effectiveReasoningEffort } : {},
					...effectiveTitle ? { title: effectiveTitle } : {},
					...effectiveName ? { name: effectiveName } : {}
				});
				started = await setupSessionAndSend(connectorSessionId);
			} else {
				await aap.close().catch(() => void 0);
				this.openAaps.delete(aap);
				throw error;
			}
		}
		const fallbackTitle = !effectiveTitle && typeof started.view.session.title === "string" ? started.view.session.title.trim() : "";
		if (fallbackTitle && !GENERIC_SESSION_TITLES.has(fallbackTitle.toLowerCase())) await this.store.set(dshSessionId, {
			agentId,
			connectorSessionId,
			cwd,
			...effectiveModelId ? { modelId: effectiveModelId } : {},
			...effectiveReasoningEffort ? { reasoningEffort: effectiveReasoningEffort } : {},
			title: fallbackTitle,
			...effectiveName ? { name: effectiveName } : {}
		}).catch(() => void 0);
		const seenUserMsgKeys = new Set(pending.map((p) => p.key));
		const ownClientMsgIds = /* @__PURE__ */ new Set([started.clientMsgId]);
		const queue = new AsyncEventQueue();
		const active = {
			dshSessionId,
			agentId,
			connectorSessionId,
			aap,
			watchAbort: started.watchAbort,
			queue,
			seenUserMsgKeys,
			ownClientMsgIds,
			emittedItems: started.emittedItems,
			...effectiveModelId ? { modelId: effectiveModelId } : {},
			...effectiveReasoningEffort ? { reasoningEffort: effectiveReasoningEffort } : {},
			baselineMaxTurnSeq: started.baselineMaxTurnSeq,
			...started.sendRes && (started.sendRes.outcome === "started" || started.sendRes.outcome === "steered") ? { targetTurnId: started.sendRes.turn_id } : {},
			view: started.view,
			settled: false,
			lastChecklistKey: "",
			lastTodosJson: "",
			checklistSync: Promise.resolve(),
			pumpDone: Promise.resolve()
		};
		if (started.actionNotice !== void 0) {
			active.settled = true;
			started.watchAbort.abort();
			queue.push({
				type: "text-delta",
				text: started.actionNotice
			});
			queue.push({
				type: "turn-end",
				status: "completed"
			});
			queue.close();
			active.pumpDone = aap.close().catch(() => void 0).finally(() => {
				this.openAaps.delete(aap);
			});
			return active;
		}
		this.approvalBridge.syncInteractions(dshSessionId, connectorSessionId, agentId, aap, active.view.interactions);
		this.scheduleChecklistSync(active, active.view.slots);
		active.pumpDone = this.pumpWatchLoop(active, started.iterator).finally(() => {
			aap.close().catch(() => void 0);
			this.openAaps.delete(aap);
		});
		return active;
	}
	scheduleChecklistSync(active, slots) {
		const checklist = slots.find((s) => s.kind === "checklist");
		const key = checklist ? `${checklist.id}@${checklist.updated_at}` : "";
		if (key === active.lastChecklistKey) return;
		active.lastChecklistKey = key;
		active.checklistSync = active.checklistSync.then(async () => {
			const liveAgent = this.ctx.get("agents")?.get(active.dshSessionId);
			if (!liveAgent) return;
			let todos = [];
			if (checklist) {
				const snap = await active.aap.getSlot({
					session_id: active.connectorSessionId,
					slot_id: checklist.id
				}, { signal: active.watchAbort.signal }).catch(() => void 0);
				if (!snap || snap.kind !== "checklist") return;
				todos = snap.entries.map((entry) => ({
					content: entry.text,
					status: entry.status === "completed" ? "completed" : entry.status === "in_progress" ? "in_progress" : "pending"
				}));
			}
			const json = JSON.stringify(todos);
			if (json === active.lastTodosJson) return;
			active.lastTodosJson = json;
			try {
				liveAgent.session.append("todo/write", { todos });
			} catch (error) {
				this.log.debug("proxy/turn-driver: failed appending todo/write", error);
			}
		}).catch(() => void 0);
	}
	seedItemMemo(memos, item) {
		switch (item.type) {
			case "thinking":
				memos.set(item.id, {
					type: "thinking",
					text: item.text
				});
				return;
			case "message":
				memos.set(item.id, {
					type: "message",
					text: aapTurnText(item.parts)
				});
				return;
			case "tool":
				memos.set(item.id, {
					type: "tool",
					text: "",
					mirrorId: item.id,
					toolSettled: true
				});
				return;
			default: return;
		}
	}
	async pumpWatchLoop(active, iterator) {
		try {
			while (!active.settled && !active.watchAbort.signal.aborted) {
				const next = await iterator.next();
				if (next.done) {
					if (!active.settled) {
						active.settled = true;
						this.toolCoordinator.cancelSession(active.dshSessionId);
						this.approvalBridge.cancelSession(active.dshSessionId);
						active.queue.push({
							type: "turn-end",
							status: "error",
							errorMessage: "Connector session watch stream closed before turn finished"
						});
						active.queue.close();
					}
					return;
				}
				const ev = next.value;
				const nextView = applyWatchEvent(active.view, ev);
				if (!nextView) {
					active.settled = true;
					this.toolCoordinator.cancelSession(active.dshSessionId, "External session deleted");
					this.approvalBridge.cancelSession(active.dshSessionId);
					active.queue.push({
						type: "turn-end",
						status: "error",
						errorMessage: "Connector session was deleted during turn"
					});
					active.queue.close();
					active.watchAbort.abort();
					return;
				}
				active.view = nextView;
				if (ev.type === "interactions_upsert" || ev.type === "snapshot") this.approvalBridge.syncInteractions(active.dshSessionId, active.connectorSessionId, active.agentId, active.aap, active.view.interactions);
				if (ev.type === "snapshot" || ev.type === "slot_summary_upsert" || ev.type === "slot_deleted") this.scheduleChecklistSync(active, active.view.slots);
				const turn = this.findActiveTurn(active);
				if (!turn) continue;
				if (!active.targetTurnId) active.targetTurnId = turn.id;
				this.processTurnItems(active, turn);
				if (turn.status !== "running") {
					active.settled = true;
					for (const item of turn.items) if (item.type === "tool" && (item.status === "pending" || item.status === "in_progress")) {
						const memo = active.emittedItems.get(item.id);
						if (memo?.mirrorId && !memo.toolSettled) {
							memo.toolSettled = true;
							this.toolCoordinator.resolve(memo.mirrorId, {
								status: turn.status === "error" ? "failed" : "completed",
								summary: `${item.title} (${turn.status})`,
								meta: {
									toolKind: item.kind,
									title: item.title,
									status: turn.status === "error" ? "failed" : "completed"
								}
							});
						}
					}
					await active.checklistSync;
					this.approvalBridge.cancelSession(active.dshSessionId);
					const usage = toTokenUsage(active.view.session);
					active.queue.push({
						type: "turn-end",
						status: turn.status,
						...turn.error?.message ? { errorMessage: turn.error.message } : {},
						...usage ? { usage } : {}
					});
					active.queue.close();
					active.watchAbort.abort();
					return;
				}
			}
		} catch (error) {
			if (active.watchAbort.signal.aborted || active.settled) return;
			active.settled = true;
			this.toolCoordinator.cancelSession(active.dshSessionId);
			this.approvalBridge.cancelSession(active.dshSessionId);
			active.queue.push({
				type: "pump-error",
				error
			});
			active.queue.close();
		}
	}
	findActiveTurn(active) {
		if (active.targetTurnId) {
			const byId = active.view.turns.find((t) => t.id === active.targetTurnId);
			if (byId) return byId;
		}
		for (const turn of active.view.turns) if (turn.seq > active.baselineMaxTurnSeq) return turn;
	}
	processTurnItems(active, turn) {
		for (const item of turn.items) switch (item.type) {
			case "thinking": {
				const prevText = active.emittedItems.get(item.id)?.text ?? "";
				if (item.text !== prevText) {
					const delta = item.text.startsWith(prevText) ? item.text.slice(prevText.length) : item.text;
					active.emittedItems.set(item.id, {
						type: "thinking",
						text: item.text
					});
					if (delta) active.queue.push({
						type: "thinking-delta",
						text: delta
					});
				}
				break;
			}
			case "message": {
				const text = aapTurnText(item.parts);
				const prevText = active.emittedItems.get(item.id)?.text ?? "";
				if (text !== prevText) {
					const delta = text.startsWith(prevText) ? text.slice(prevText.length) : text;
					active.emittedItems.set(item.id, {
						type: "message",
						text
					});
					if (delta) active.queue.push({
						type: "text-delta",
						text: delta
					});
				}
				break;
			}
			case "notice": {
				const text = item.detail ? `\n${item.title}: ${item.detail}\n` : `\n${item.title}\n`;
				if (!active.emittedItems.has(item.id) && text.trim()) {
					active.emittedItems.set(item.id, {
						type: "notice",
						text
					});
					active.queue.push({
						type: "text-delta",
						text
					});
				}
				break;
			}
			case "tool": {
				let memo = active.emittedItems.get(item.id);
				if (!memo) {
					const mirrorId = `${item.id}:${randomUUID().slice(0, 8)}`;
					memo = {
						type: "tool",
						text: "",
						mirrorId,
						toolSettled: false
					};
					active.emittedItems.set(item.id, memo);
					this.toolCoordinator.register(mirrorId, active.dshSessionId);
					active.queue.push({
						type: "tool-start",
						item,
						mirrorId
					});
				}
				if (!memo.toolSettled && (item.status === "completed" || item.status === "failed")) {
					memo.toolSettled = true;
					this.toolCoordinator.resolve(memo.mirrorId, aapToolItemToMirrorResult(item));
				}
				break;
			}
		}
	}
	async *consumeStepFromTurn(active, signal) {
		let nextIndex = 0;
		let openBlock;
		const closeOpenBlock = function* () {
			if (!openBlock) return;
			const current = openBlock;
			openBlock = void 0;
			if (current.type === "reasoning") yield {
				type: "block-end",
				index: current.index,
				block: {
					type: "reasoning",
					text: current.text
				}
			};
			else yield {
				type: "block-end",
				index: current.index,
				block: {
					type: "text",
					text: current.text
				}
			};
		};
		const emitToolCall = function* (item, mirrorId) {
			const index = nextIndex++;
			const callId = mirrorId;
			const args = aapToolItemToMirrorArgs(active.agentId, item, mirrorId);
			const argsJson = JSON.stringify(args);
			yield {
				type: "block-start",
				index,
				blockType: "tool-call"
			};
			yield {
				type: "tool-call-delta",
				index,
				id: callId,
				name: CONNECTOR_TOOL_MIRROR_NAME,
				argumentsDelta: argsJson
			};
			yield {
				type: "block-end",
				index,
				block: {
					type: "tool-call",
					id: callId,
					name: CONNECTOR_TOOL_MIRROR_NAME,
					arguments: argsJson
				}
			};
		};
		try {
			while (true) {
				const next = await active.queue.next(signal);
				if (next.done) {
					yield* closeOpenBlock();
					await this.disposeTurn(active.dshSessionId, false);
					yield {
						type: "finish",
						reason: { kind: "stop" }
					};
					return;
				}
				const ev = next.value;
				switch (ev.type) {
					case "thinking-delta":
						if (openBlock && openBlock.type !== "reasoning") yield* closeOpenBlock();
						if (!openBlock) {
							openBlock = {
								index: nextIndex++,
								type: "reasoning",
								text: ""
							};
							yield {
								type: "block-start",
								index: openBlock.index,
								blockType: "reasoning"
							};
						}
						openBlock.text += ev.text;
						yield {
							type: "reasoning-delta",
							index: openBlock.index,
							text: ev.text
						};
						break;
					case "text-delta":
						if (openBlock && openBlock.type !== "text") yield* closeOpenBlock();
						if (!openBlock) {
							openBlock = {
								index: nextIndex++,
								type: "text",
								text: ""
							};
							yield {
								type: "block-start",
								index: openBlock.index,
								blockType: "text"
							};
						}
						openBlock.text += ev.text;
						yield {
							type: "text-delta",
							index: openBlock.index,
							text: ev.text
						};
						break;
					case "tool-start":
						yield* closeOpenBlock();
						yield* emitToolCall(ev.item, ev.mirrorId);
						while (true) {
							const extra = active.queue.tryShiftWhere((e) => e.type === "tool-start");
							if (!extra || extra.type !== "tool-start") break;
							yield* emitToolCall(extra.item, extra.mirrorId);
						}
						yield {
							type: "finish",
							reason: { kind: "tool-calls" }
						};
						return;
					case "turn-end":
						yield* closeOpenBlock();
						await this.disposeTurn(active.dshSessionId, false);
						if (ev.usage) yield {
							type: "usage",
							usage: ev.usage
						};
						if (ev.status === "interrupted") yield {
							type: "finish",
							reason: {
								kind: "aborted",
								failure: {
									message: "Turn interrupted",
									code: "ABORTED"
								}
							}
						};
						else if (ev.status === "error") yield {
							type: "finish",
							reason: {
								kind: "error",
								failure: {
									message: ev.errorMessage || `External agent "${active.agentId}" turn failed`,
									code: "UNKNOWN"
								}
							}
						};
						else yield {
							type: "finish",
							reason: { kind: "stop" }
						};
						return;
					case "pump-error":
						yield* closeOpenBlock();
						await this.disposeTurn(active.dshSessionId, false);
						yield {
							type: "finish",
							reason: {
								kind: "error",
								failure: {
									message: ev.error instanceof Error ? ev.error.message : String(ev.error),
									code: "TRANSPORT"
								}
							}
						};
						return;
				}
			}
		} catch (error) {
			if (signal?.aborted) {
				await this.disposeTurn(active.dshSessionId, true);
				yield {
					type: "finish",
					reason: {
						kind: "aborted",
						failure: {
							message: "Turn aborted by DSH",
							code: "ABORTED"
						}
					}
				};
				return;
			}
			await this.disposeTurn(active.dshSessionId, false);
			throw error;
		}
	}
	async disposeTurn(dshSessionId, sendInterrupt) {
		const active = this.activeTurns.get(dshSessionId);
		if (!active) return;
		this.activeTurns.delete(dshSessionId);
		if (sendInterrupt && !active.settled) await active.aap.interrupt(active.connectorSessionId).catch(() => void 0);
		active.settled = true;
		active.watchAbort.abort();
		active.queue.close();
		this.toolCoordinator.cancelSession(dshSessionId);
		this.approvalBridge.cancelSession(dshSessionId);
		await active.pumpDone.catch(() => void 0);
		await active.aap.close().catch(() => void 0);
		this.openAaps.delete(active.aap);
	}
	async closeAll() {
		await Promise.allSettled([...this.activeTurns.keys()].map((id) => this.disposeTurn(id, true)));
		await Promise.allSettled([...this.openAaps].map((aap) => aap.close().catch(() => void 0)));
		this.openAaps.clear();
	}
};
// src/proxy/index.ts
const CATALOG_CACHE_TTL_MS = 6e4;
const CATALOG_ERROR_CACHE_TTL_MS = 1e4;
function readInitialOrchesSettings(home) {
	try {
		const raw = readFileSync(orchesSettingsPath(home), "utf8");
		return parseOrchesSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_ORCHES_SETTINGS };
	}
}
function createDefaultClientProvider(connectorDataDir, connector) {
	let activeConn;
	let connectPromise;
	const getConnection = async (signal) => {
		if (activeConn) return activeConn;
		if (connectPromise) return await connectPromise;
		connectPromise = connectConnector({ dataDir: connector?.dataDir ?? connectorDataDir }).then((conn) => {
			activeConn = conn;
			return conn;
		}).finally(() => {
			connectPromise = void 0;
		});
		if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : /* @__PURE__ */ new Error("Aborted");
		return await connectPromise;
	};
	return {
		getConnection,
		resetConnection(conn) {
			if (activeConn === conn) {
				activeConn = void 0;
				conn.close().catch(() => void 0);
			}
		},
		async close() {
			const conn = activeConn;
			activeConn = void 0;
			if (conn) await conn.close().catch(() => void 0);
		}
	};
}
function installConnectorProxy(ctx, options) {
	const store = new ConnectorProxyStore(options.home);
	const initialSettings = readInitialOrchesSettings(options.home);
	let enabled = initialSettings.enabled;
	let agentPolicies = { ...initialSettings.agentPolicies ?? {} };
	const catalogCache = /* @__PURE__ */ new Map();
	const warmingCatalogs = /* @__PURE__ */ new Set();
	let notifyModelsUpdated;
	let controllerDisposed = false;
	let active = false;
	let lastErrorMsg;
	let toolNames = [];
	let activeTurnDriver;
	let mountRuntime;
	let unmountRuntime;
	const defaultProvider = options.clientProvider ? void 0 : createDefaultClientProvider(options.connectorDataDir ?? options.connector?.dataDir ?? "", options.connector);
	const clientProvider = options.clientProvider ?? defaultProvider;
	const getAgentPolicy = (agentId) => agentPolicies[agentId];
	const inspectAgentCatalog = async (agentId, refresh = false) => {
		if (!agentId || agentId === "dsh") return void 0;
		const now = Date.now();
		const cached = catalogCache.get(agentId);
		if (!refresh && cached && cached.expiresAt > now) return cached.summary;
		const conn = await clientProvider.getConnection();
		await ensureAgentReady(conn, agentId).catch(() => void 0);
		const aap = conn.openAapClient();
		try {
			const summary = extractOrchesAgentCatalog(agentId, await aap.inspectContext({
				agent: agentId,
				cwd: process.cwd()
			}));
			catalogCache.set(agentId, {
				summary,
				expiresAt: Date.now() + CATALOG_CACHE_TTL_MS
			});
			if (!controllerDisposed) notifyModelsUpdated?.();
			return summary;
		} catch (error) {
			const summary = extractOrchesAgentCatalog(agentId, {}, { error: error instanceof Error ? error.message : String(error) });
			catalogCache.set(agentId, {
				summary,
				expiresAt: Date.now() + CATALOG_ERROR_CACHE_TTL_MS
			});
			return summary;
		} finally {
			await aap.close().catch(() => void 0);
		}
	};
	const warmAgentCatalog = (agentId) => {
		if (controllerDisposed || !agentId || agentId === "dsh" || warmingCatalogs.has(agentId)) return;
		const cached = catalogCache.get(agentId);
		if (cached && cached.expiresAt > Date.now()) return;
		warmingCatalogs.add(agentId);
		inspectAgentCatalog(agentId, false).catch(() => void 0).finally(() => {
			warmingCatalogs.delete(agentId);
		});
	};
	ctx.inject([
		"llm",
		"tools",
		"agents"
	], (proxyCtx) => {
		const listLiveAgents = async (refresh = false) => {
			if (options.connector) {
				if (refresh) {
					const state = await options.connector.refreshAgents().catch(() => void 0);
					if (state?.agents) return state.agents;
				}
				const cached = options.connector.currentAgents();
				if (cached.length > 0 && !refresh) return cached;
			}
			const conn = await clientProvider.getConnection();
			try {
				return await conn.listAgents(refresh);
			} catch (error) {
				clientProvider.resetConnection?.(conn);
				throw error;
			}
		};
		const catalog = {
			listCachedAgents: () => options.catalog?.listCachedAgents() ?? options.connector?.currentAgents() ?? [],
			listLiveAgents: () => options.catalog ? options.catalog.listLiveAgents() : listLiveAgents(false),
			getAgentPolicy: (id) => options.catalog?.getAgentPolicy?.(id) ?? getAgentPolicy(id),
			getCachedAgentCatalog: (id) => options.catalog?.getCachedAgentCatalog?.(id) ?? catalogCache.get(id)?.summary,
			warmAgentCatalog: (id) => {
				if (options.catalog?.warmAgentCatalog) options.catalog.warmAgentCatalog(id);
				else warmAgentCatalog(id);
			}
		};
		let cleanupCurrent;
		let disposed = false;
		const doUnmount = async () => {
			const cleanup = cleanupCurrent;
			cleanupCurrent = void 0;
			active = false;
			toolNames = [];
			activeTurnDriver = void 0;
			if (cleanup) await cleanup().catch(() => void 0);
		};
		const doMount = () => {
			if (disposed || cleanupCurrent) return;
			lastErrorMsg = void 0;
			const toolCoordinator = new ToolMirrorCoordinator();
			const approvalBridge = new ApprovalBridge(proxyCtx, options.log);
			const turnDriver = new ConnectorTurnDriver(proxyCtx, clientProvider, store, toolCoordinator, approvalBridge, options.log, getAgentPolicy);
			activeTurnDriver = turnDriver;
			let disposeAdapter = () => {};
			let disposeMirrorTool = () => {};
			let orchestrationDisposers = [];
			const builtTools = createConnectorTools({
				ctx: proxyCtx,
				clientProvider,
				listAgents: listLiveAgents,
				getAgentPolicy,
				inspectAgentCatalog,
				registerLaunchSelection: (id, selection) => turnDriver.registerLaunchSelection(id, selection),
				clearLaunchSelection: (id) => turnDriver.clearLaunchSelection(id)
			});
			try {
				const adapter = new ConnectorLlmAdapter(proxyCtx, catalog, turnDriver, options.log);
				disposeAdapter = proxyCtx.llm.registerAdapter([CONNECTOR_PROVIDER_ID], adapter);
				disposeMirrorTool = proxyCtx.tools.register(createConnectorToolMirrorDefinition(toolCoordinator));
				orchestrationDisposers = builtTools.map((tool) => proxyCtx.tools.register(tool));
			} catch (error) {
				lastErrorMsg = error instanceof Error ? error.message : String(error);
				options.log.warn("proxy: failed to register Connector proxy subagent capabilities", error);
				for (const dispose of orchestrationDisposers) dispose();
				disposeMirrorTool();
				disposeAdapter();
				activeTurnDriver = void 0;
				active = false;
				toolNames = [];
				return;
			}
			const mirrorRestrictions = /* @__PURE__ */ new Map();
			const syncAgentToolVisibility = (agent) => {
				if (agent.ctx.fiber.uid === null) return;
				const isConnector = agent.model.current()?.provider === CONNECTOR_PROVIDER_ID;
				const existing = mirrorRestrictions.get(agent);
				if (existing && existing.isConnector === isConnector) return;
				existing?.dispose?.();
				if (isConnector) {
					mirrorRestrictions.set(agent, { isConnector: true });
					return;
				}
				try {
					const dispose = agent.ctx.tools.restrict({ deny: [CONNECTOR_TOOL_MIRROR_NAME] });
					mirrorRestrictions.set(agent, {
						isConnector: false,
						dispose
					});
				} catch (error) {
					options.log.debug(`proxy: failed restricting ${CONNECTOR_TOOL_MIRROR_NAME} on agent ${agent.id}`, error);
				}
			};
			for (const liveAgent of proxyCtx.agents.list()) syncAgentToolVisibility(liveAgent);
			const stopAgentCreated = proxyCtx.on("agent/created", ({ agent }) => {
				syncAgentToolVisibility(agent);
			}, { global: true });
			const stopSessionEvent = proxyCtx.on("session/event", (session, event) => {
				if (event.type !== "model/selection") return;
				const liveAgent = proxyCtx.agents.get(session.id);
				if (liveAgent) syncAgentToolVisibility(liveAgent);
			}, { global: true });
			const stopAgentDisposed = proxyCtx.on("agent/disposed", ({ agent }) => {
				const existing = mirrorRestrictions.get(agent);
				if (existing) {
					existing.dispose?.();
					mirrorRestrictions.delete(agent);
				}
				turnDriver.disposeTurn(String(agent.id), true).catch(() => void 0);
			}, { global: true });
			const stopAgentsSub = options.connector?.subscribeAgents(() => {
				proxyCtx.emit("llm/models-updated", CONNECTOR_PROVIDER_ID);
			});
			active = true;
			toolNames = builtTools.map((t) => t.name);
			notifyModelsUpdated = () => {
				if (!disposed) proxyCtx.emit("llm/models-updated", CONNECTOR_PROVIDER_ID);
			};
			for (const agent of catalog.listCachedAgents()) if (agent.agentId !== "dsh" && agent.installed && agent.enabled) catalog.warmAgentCatalog?.(agent.agentId);
			cleanupCurrent = async () => {
				notifyModelsUpdated = void 0;
				stopAgentsSub?.();
				stopAgentCreated();
				stopSessionEvent();
				stopAgentDisposed();
				for (const entry of mirrorRestrictions.values()) entry.dispose?.();
				mirrorRestrictions.clear();
				for (const dispose of orchestrationDisposers) dispose();
				disposeMirrorTool();
				disposeAdapter();
				approvalBridge.closeAll();
				await turnDriver.closeAll().catch(() => void 0);
			};
		};
		mountRuntime = doMount;
		unmountRuntime = doUnmount;
		if (enabled) doMount();
		proxyCtx.effect(() => async () => {
			disposed = true;
			controllerDisposed = true;
			notifyModelsUpdated = void 0;
			mountRuntime = void 0;
			unmountRuntime = void 0;
			await doUnmount();
			await defaultProvider?.close().catch(() => void 0);
		}, "connector-proxy-subagent");
	});
	return {
		isEnabled: () => enabled,
		isActive: () => active,
		registeredTools: () => [...toolNames],
		lastError: () => lastErrorMsg,
		async setEnabled(next) {
			enabled = next;
			if (next) mountRuntime?.();
			else await unmountRuntime?.();
		},
		async listBindings() {
			return await store.list();
		},
		async removeBinding(dshSessionId) {
			await activeTurnDriver?.disposeTurn(dshSessionId, true).catch(() => void 0);
			return await store.delete(dshSessionId);
		},
		async clearBindings() {
			const existing = await store.list();
			for (const item of existing) {
				await activeTurnDriver?.disposeTurn(item.dshSessionId, true).catch(() => void 0);
				await store.delete(item.dshSessionId);
			}
			return existing.length;
		},
		getAgentPolicies() {
			return { ...agentPolicies };
		},
		setAgentPolicies(policies) {
			agentPolicies = { ...policies ?? {} };
			if (!controllerDisposed) notifyModelsUpdated?.();
		},
		cachedAgentCatalogs() {
			const out = {};
			for (const [agentId, entry] of catalogCache.entries()) out[agentId] = entry.summary;
			return out;
		},
		inspectAgentCatalog
	};
}
// src/index.ts
const name = "agents-anywhere-agent-bridge";
/** Sessions are created, prompted and followed through DSH's own Session Controller. */
const inject = ["sessionController", "workspaceRegistry"];
const Config = z.object({
	home: z.string().description("ACP/AAP 端点记录、Router 凭据与启动脚本所在目录，留空使用 ~/.agents-anywhere/dsh-agent-bridge"),
	routerPort: z.number().min(0).max(65535).step(1).default(0).description("本机 MeshCall Router 监听端口（仅绑定 127.0.0.1，0 为随机端口）"),
	connectorDataDir: z.string().description("Agents Anywhere Connector 数据目录，留空使用 ~/.agents-anywhere/connector-v3"),
	connectorAutoStart: z.boolean().default(true).description("启用插件时自动启动或复用本机 Agents Anywhere Connector（桌面端运行时自动让渡）")
});
function envRouterPort() {
	const raw = process.env.DSH_AGENT_BRIDGE_PORT?.trim();
	if (!raw) return void 0;
	const parsed = Number(raw);
	return Number.isInteger(parsed) && parsed >= 0 && parsed <= 65535 ? parsed : void 0;
}
/**
* Whether the plugin unloads on its own while DSH runs on: disabled, removed, uninstalled or reloaded.
* When DSH stops, a scope around the plugin unloads first: an enclosing fiber has lost its id, or (the root,
* which restarts rather than going away) has left the state it is in while plugins run.
* @param active - the root fiber's state while the plugin started; Cordis keeps its values in a const enum.
*/
function unloadedAlone(ctx, active) {
	for (let fiber = ctx.fiber;;) {
		const parent = fiber.parent.fiber;
		if (parent === fiber) return true;
		if (parent.uid === null || parent.state !== active) return false;
		fiber = parent;
	}
}
/**
* The root Context. Cordis in dsh 0.2.3 keys it by the global `cordis.root` symbol; the 0.2.2 releases expose `ctx.root`.
* @param ctx - the plugin's Context.
* @returns the root Context of the running DSH.
*/
function rootOf(ctx) {
	return Reflect.get(ctx, Symbol.for("cordis.root")) ?? ctx.root;
}
function apply(ctx, config) {
	const home = config.home || defaultHome();
	const bridgeLogsDir = logsDirectory(home);
	const connectorDataDir = config.connectorDataDir || defaultConnectorDataDir();
	const bootstrapLogs = new ConnectorBootstrapLogs(bridgeLogsDir);
	let bridgeStartupFailure = null;
	let connector;
	const runtimeLogs = new RuntimeLogStore({
		logsDir: bridgeLogsDir,
		connectorLogsDir: join(connectorDataDir, "logs"),
		isConnectorAvailable: () => {
			const snap = connector?.snapshot();
			return snap?.ownership === "managed" || snap?.ownership === "delegated" && snap.desktop?.status !== "installed";
		}
	});
	const baseLog = fromCordis(ctx.logger);
	const pluginLog = runtimeLogs.createLog("plugin", baseLog, "dsh-plugin");
	const bridgeLog = runtimeLogs.createLog("bridge", baseLog, "dsh-bridge");
	const routerPort = envRouterPort() ?? (config.routerPort && config.routerPort > 0 ? config.routerPort : void 0);
	const bridge = new AcpBridge(ctx, {
		home,
		...routerPort !== void 0 ? { routerPort } : {},
		runtimeLogs,
		rpcSinkLog: baseLog
	}, bridgeLog);
	connector = new ConnectorSupervisor({
		dataDir: connectorDataDir,
		bridgeHome: home,
		entryPath: fileURLToPath(new URL("./connector.js", import.meta.url)),
		autoRecover: config.connectorAutoStart !== false,
		bootstrapLogs,
		log: pluginLog
	});
	const active = rootOf(ctx).fiber.state;
	const bridgeStarted = bridge.start().then(() => {
		bridgeStartupFailure = null;
	}).catch((error) => {
		bridgeStartupFailure = startupFailureDiagnostic(error, "bridge", "bridge.start_failed");
		bridgeLog.error("agent-bridge: bridge endpoint failed to start", error);
	});
	const started = bridgeStarted.then(async () => {
		if (config.connectorAutoStart !== false) await connector.start().catch((error) => pluginLog.warn("agent-bridge: connector startup failed", error));
	});
	const proxy = installConnectorProxy(ctx, {
		home,
		connector,
		connectorDataDir,
		log: pluginLog
	});
	installManagement(ctx, bridge, home, bridgeStarted, connector, {
		runtimeLogs,
		bootstrapLogsDir: bridgeLogsDir,
		startupDiagnostics: () => [bridgeStartupFailure, connector.startupDiagnostic()].filter((entry) => Boolean(entry)).map((entry) => ({ ...entry }))
	}, proxy);
	ctx.effect(() => {
		return async () => {
			const alone = unloadedAlone(ctx, active);
			await started;
			await Promise.allSettled([connector.close(), bridge.close()]);
			if (alone) await bridge.withdrawLauncher().catch((error) => pluginLog.warn("agent-bridge: could not withdraw the launcher", error));
			await Promise.allSettled([runtimeLogs.flush(), bootstrapLogs.flush()]);
		};
	}, "agents-anywhere-agent-bridge");
}
export { Config, apply, inject, name };

//# sourceMappingURL=index.js.map
