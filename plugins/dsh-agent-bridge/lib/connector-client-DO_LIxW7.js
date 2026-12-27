import "node:module";
import { join, win32 } from "node:path";
import { z } from "zod";
import { createHash, randomUUID } from "node:crypto";
import { CallCancelledError, ErrorCode, Mesh, MeshCallError, Router, method, service, z as z$1 } from "meshcall";
import { chmod, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { homedir, userInfo } from "node:os";
// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
const IDSchema = z.string().min(1);
const InstantSchema = z.string().min(1);
const SeqSchema = z.number().int().nonnegative();
const ExtMapSchema = z.record(z.string(), z.unknown());
const ToneSchema = z.enum([
	"default",
	"accent",
	"warning",
	"danger",
	"success"
]);
const RpcErrorCodeSchema = z.enum([
	"invalid_argument",
	"not_found",
	"unauthenticated",
	"unsupported_capability",
	"epoch_mismatch",
	"interaction_closed",
	"busy",
	"payload_too_large",
	"cancelled",
	"internal"
]);
z.object({
	code: RpcErrorCodeSchema,
	message: z.string(),
	retryable: z.boolean(),
	details: z.record(z.string(), z.unknown()).optional()
});
const DomainErrorSchema = z.object({
	code: z.string().min(1),
	message: z.string(),
	retryable: z.boolean()
});
const CapabilityStateSchema = z.object({
	supported: z.boolean(),
	available: z.boolean(),
	reason: z.string().optional()
});
function cap(supported, available = supported, reason) {
	return {
		supported,
		available: supported ? available : false,
		...reason !== void 0 ? { reason } : {}
	};
}
function isCapabilityAvailable(state) {
	return Boolean(state?.supported && state.available);
}
const SessionCapabilitiesSchema = z.object({
	send: CapabilityStateSchema,
	steer: CapabilityStateSchema,
	queue: CapabilityStateSchema,
	interrupt: CapabilityStateSchema,
	rename: CapabilityStateSchema,
	delete: CapabilityStateSchema,
	fork: CapabilityStateSchema,
	rewind: CapabilityStateSchema,
	set_selections: CapabilityStateSchema,
	run_command: CapabilityStateSchema,
	input_image: CapabilityStateSchema,
	input_audio: CapabilityStateSchema,
	input_file: CapabilityStateSchema
}).catchall(CapabilityStateSchema);
const AgentCapabilitiesSchema = z.object({
	create_session: CapabilityStateSchema,
	get_sessions: CapabilityStateSchema,
	watch_sessions: CapabilityStateSchema,
	inspect_context: CapabilityStateSchema
}).catchall(CapabilityStateSchema);
const SelectChoiceSchema = z.object({
	value: z.string(),
	label: z.string(),
	description: z.string().optional()
});
const FormFieldInputSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("text"),
		placeholder: z.string().optional(),
		secret: z.boolean().optional(),
		default_value: z.string().optional()
	}),
	z.object({
		type: z.literal("single_select"),
		options: z.array(SelectChoiceSchema),
		allow_custom: z.boolean().optional()
	}),
	z.object({
		type: z.literal("multi_select"),
		options: z.array(SelectChoiceSchema),
		allow_custom: z.boolean().optional()
	})
]);
const FormFieldSchema = z.object({
	id: z.string().min(1),
	label: z.string(),
	description: z.string().optional(),
	required: z.boolean().optional(),
	input: FormFieldInputSchema
});
const AuthMethodSchema = z.discriminatedUnion("kind", [
	z.object({
		id: z.string().min(1),
		kind: z.literal("oauth_url"),
		label: z.string(),
		description: z.string().optional()
	}),
	z.object({
		id: z.string().min(1),
		kind: z.literal("device_code"),
		label: z.string(),
		description: z.string().optional()
	}),
	z.object({
		id: z.string().min(1),
		kind: z.literal("api_key"),
		label: z.string(),
		fields: z.array(FormFieldSchema)
	}),
	z.object({
		id: z.string().min(1),
		kind: z.literal("external_cli"),
		label: z.string(),
		command_hint: z.string()
	})
]);
const AgentDescriptorSchema = z.object({
	id: z.string().min(1),
	title: z.string(),
	version: z.string().optional(),
	protocol_version: z.literal("0.1"),
	status: z.enum([
		"ready",
		"starting",
		"unauthenticated",
		"error"
	]),
	error_message: z.string().optional(),
	auth: z.object({
		status: z.enum([
			"authenticated",
			"unauthenticated",
			"expired"
		]),
		account_label: z.string().optional(),
		methods: z.array(AuthMethodSchema)
	}),
	capabilities: AgentCapabilitiesSchema,
	ext: ExtMapSchema.optional()
});
const AuthenticateResultSchema = z.discriminatedUnion("status", [z.object({
	status: z.literal("authenticated"),
	account_label: z.string().optional()
}), z.object({
	status: z.literal("pending_external"),
	url: z.string().optional(),
	user_code: z.string().optional(),
	instructions: z.string().optional()
})]);
const SelectionValueSchema = z.union([
	z.string(),
	z.boolean(),
	z.array(z.string())
]);
const SelectionOptionSchema = z.object({
	value: z.string(),
	label: z.string(),
	short_label: z.string().optional(),
	description: z.string().optional(),
	group: z.string().optional(),
	tone: ToneSchema.optional(),
	badges: z.array(z.string()).optional()
});
const SelectionSchema = z.object({
	id: z.string().min(1),
	kind: z.enum([
		"single",
		"multi",
		"toggle"
	]),
	role: z.string().min(1),
	label: z.string(),
	placement: z.enum(["primary", "overflow"]).optional(),
	tone: ToneSchema.optional(),
	disabled: z.boolean().optional(),
	disabled_reason: z.string().optional(),
	value: z.union([z.string(), z.boolean()]).optional(),
	values: z.array(z.string()).optional(),
	options: z.array(SelectionOptionSchema).optional(),
	ext: ExtMapSchema.optional()
});
const CommandSchema = z.object({
	id: z.string().min(1),
	name: z.string().min(1),
	title: z.string().optional(),
	description: z.string().optional(),
	source: z.string().optional(),
	execution: z.enum(["turn", "action"]),
	args: z.object({
		mode: z.enum([
			"none",
			"optional",
			"required"
		]),
		placeholder: z.string().optional()
	}).optional(),
	disabled: z.boolean().optional(),
	disabled_reason: z.string().optional(),
	ext: ExtMapSchema.optional()
});
const SessionActionSchema = z.object({
	id: z.string().min(1),
	label: z.string(),
	description: z.string().optional(),
	kind: z.enum(["button", "text_input"]),
	tone: ToneSchema.optional(),
	confirm: z.string().optional(),
	placeholder: z.string().optional(),
	initial_value: z.string().optional(),
	disabled: z.boolean().optional(),
	disabled_reason: z.string().optional(),
	ext: ExtMapSchema.optional()
});
const UsageSummarySchema = z.object({
	context_used_tokens: z.number().int().nonnegative().optional(),
	context_limit_tokens: z.number().int().positive().optional(),
	input_tokens: z.number().int().nonnegative().optional(),
	output_tokens: z.number().int().nonnegative().optional(),
	cost_usd: z.number().nonnegative().optional()
});
const AgentRefSchema = z.object({
	id: z.string().min(1),
	title: z.string().optional(),
	version: z.string().optional()
});
const SessionSchema = z.object({
	id: IDSchema,
	agent: AgentRefSchema,
	native_session_id: z.string().optional(),
	title: z.string(),
	summary: z.string().optional(),
	cwd: z.string().optional(),
	branch: z.string().optional(),
	status: z.enum([
		"idle",
		"running",
		"waiting_interaction",
		"error"
	]),
	turn_count: z.number().int().nonnegative().optional(),
	pending_interaction_count: z.number().int().nonnegative().optional(),
	created_at: InstantSchema,
	updated_at: InstantSchema,
	capabilities: SessionCapabilitiesSchema,
	selections: z.array(SelectionSchema),
	commands: z.array(CommandSchema),
	actions: z.array(SessionActionSchema),
	usage: UsageSummarySchema.optional(),
	forked_from: z.object({
		session_id: IDSchema,
		turn_id: IDSchema.optional()
	}).optional(),
	ext: ExtMapSchema.optional()
});
const ContentPartSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("text"),
		text: z.string()
	}),
	z.object({
		type: z.literal("file_ref"),
		path: z.string().min(1),
		label: z.string().optional(),
		start_line: z.number().int().positive().optional(),
		end_line: z.number().int().positive().optional()
	}),
	z.object({
		type: z.literal("attachment"),
		path: z.string().min(1),
		media_type: z.string().optional(),
		name: z.string().optional(),
		size_bytes: z.number().int().nonnegative().optional()
	}),
	z.object({
		type: z.literal("snippet"),
		text: z.string(),
		language: z.string().optional(),
		source_path: z.string().optional()
	})
]);
const CommandInvocationSchema = z.object({
	id: z.string().min(1),
	name: z.string().min(1),
	args: z.string().optional()
});
const ToolKindSchema = z.enum([
	"read",
	"edit",
	"write",
	"delete",
	"execute",
	"search",
	"fetch",
	"mcp",
	"other"
]);
const ToolStatusSchema = z.enum([
	"pending",
	"in_progress",
	"completed",
	"failed"
]);
const ItemBaseFields = {
	id: IDSchema,
	stable_id: z.string().min(1).optional(),
	seq: SeqSchema,
	ext: ExtMapSchema.optional()
};
const UserItemSchema = z.object({
	...ItemBaseFields,
	type: z.literal("user"),
	client_msg_id: z.string().min(1).optional(),
	command: CommandInvocationSchema.optional(),
	parts: z.array(ContentPartSchema)
});
const MessageItemSchema = z.object({
	...ItemBaseFields,
	type: z.literal("message"),
	parts: z.array(ContentPartSchema)
});
const ThinkingItemSchema = z.object({
	...ItemBaseFields,
	type: z.literal("thinking"),
	text: z.string(),
	redacted: z.boolean().optional()
});
const ToolItemSchema = z.object({
	...ItemBaseFields,
	type: z.literal("tool"),
	title: z.string(),
	kind: ToolKindSchema,
	status: ToolStatusSchema,
	input: z.unknown().optional(),
	output: z.unknown().optional(),
	locations: z.array(z.object({
		path: z.string().min(1),
		start_line: z.number().int().positive().optional(),
		end_line: z.number().int().positive().optional()
	})).optional(),
	diffs: z.array(z.object({
		path: z.string().min(1),
		old_text: z.string().optional(),
		new_text: z.string()
	})).optional()
});
const SlotRefItemSchema = z.object({
	...ItemBaseFields,
	type: z.literal("slot_ref"),
	slot_id: IDSchema,
	role: z.string().optional(),
	title: z.string()
});
const NoticeItemSchema = z.object({
	...ItemBaseFields,
	type: z.literal("notice"),
	kind: z.string().min(1),
	title: z.string(),
	detail: z.string().optional()
});
const CustomItemSchema = z.object({
	...ItemBaseFields,
	type: z.templateLiteral(["custom:", z.string().min(1)]),
	title: z.string(),
	data: z.unknown()
});
const TimelineItemSchema = z.union([
	UserItemSchema,
	MessageItemSchema,
	ThinkingItemSchema,
	ToolItemSchema,
	SlotRefItemSchema,
	NoticeItemSchema,
	CustomItemSchema
]);
const TurnSchema = z.object({
	id: IDSchema,
	stable_id: z.string().min(1).optional(),
	seq: SeqSchema,
	status: z.enum([
		"running",
		"completed",
		"interrupted",
		"error"
	]),
	started_at: InstantSchema,
	ended_at: InstantSchema.optional(),
	error: DomainErrorSchema.optional(),
	checkpoint: z.object({ files_restorable: z.boolean() }).optional(),
	items: z.array(TimelineItemSchema),
	ext: ExtMapSchema.optional()
});
const QueuedMessageSchema = z.object({
	id: IDSchema,
	client_msg_id: z.string().min(1).optional(),
	parts: z.array(ContentPartSchema),
	command: CommandInvocationSchema.optional(),
	created_at: InstantSchema
});
const InteractionActionSchema = z.discriminatedUnion("kind", [
	z.object({
		id: z.string().min(1),
		kind: z.literal("button"),
		label: z.string(),
		tone: ToneSchema.optional(),
		confirm: z.string().optional()
	}),
	z.object({
		id: z.string().min(1),
		kind: z.literal("text_input"),
		label: z.string(),
		placeholder: z.string().optional(),
		initial_value: z.string().optional(),
		submit_label: z.string().optional(),
		multiline: z.boolean().optional()
	}),
	z.object({
		id: z.string().min(1),
		kind: z.literal("form"),
		label: z.string(),
		fields: z.array(FormFieldSchema),
		submit_label: z.string().optional()
	}),
	z.object({
		id: z.string().min(1),
		kind: z.literal("open_url"),
		label: z.string(),
		url: z.string().min(1),
		confirm_label: z.string().optional()
	})
]);
const InteractionSchema = z.object({
	id: IDSchema,
	role: z.string().min(1),
	blocking: z.boolean(),
	title: z.string(),
	summary: z.string().optional(),
	badge: z.object({
		label: z.string(),
		tone: ToneSchema.optional()
	}).optional(),
	metrics: z.array(z.object({
		label: z.string(),
		value: z.string()
	})).optional(),
	slot_id: IDSchema.optional(),
	turn_id: IDSchema.optional(),
	item_id: IDSchema.optional(),
	actions: z.array(InteractionActionSchema),
	created_at: InstantSchema,
	expires_at: InstantSchema.optional(),
	ext: ExtMapSchema.optional()
});
const SlotCapabilitiesSchema = z.object({
	interrupt: CapabilityStateSchema.optional(),
	send: CapabilityStateSchema.optional(),
	steer: CapabilityStateSchema.optional()
});
const SlotKindSchema = z.enum([
	"timeline",
	"document",
	"checklist",
	"log"
]);
const SlotSummarySchema = z.object({
	id: IDSchema,
	kind: SlotKindSchema,
	role: z.string().min(1),
	title: z.string(),
	status: z.enum([
		"running",
		"waiting_interaction",
		"ready",
		"completed",
		"failed",
		"cancelled"
	]),
	summary: z.string().optional(),
	parent_turn_id: IDSchema.optional(),
	parent_item_id: IDSchema.optional(),
	capabilities: SlotCapabilitiesSchema.optional(),
	updated_at: InstantSchema,
	ext: ExtMapSchema.optional()
});
const ChecklistEntrySchema = z.object({
	id: z.string().min(1),
	text: z.string(),
	status: z.enum([
		"pending",
		"in_progress",
		"completed",
		"skipped",
		"failed"
	])
});
const SlotSnapshotSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("timeline"),
		slot: SlotSummarySchema.extend({ kind: z.literal("timeline") }),
		epoch: z.string().min(1),
		turns: z.array(TurnSchema),
		has_more: z.boolean()
	}),
	z.object({
		kind: z.literal("document"),
		slot: SlotSummarySchema.extend({ kind: z.literal("document") }),
		mime_type: z.string().min(1),
		content: z.string()
	}),
	z.object({
		kind: z.literal("checklist"),
		slot: SlotSummarySchema.extend({ kind: z.literal("checklist") }),
		entries: z.array(ChecklistEntrySchema)
	}),
	z.object({
		kind: z.literal("log"),
		slot: SlotSummarySchema.extend({ kind: z.literal("log") }),
		text: z.string(),
		truncated: z.boolean().optional(),
		exit_code: z.number().int().optional()
	})
]);
const LoadStateSchema = z.object({
	state: z.enum([
		"loading",
		"ready",
		"failed"
	]),
	error: DomainErrorSchema.optional()
});
const SnapshotSchema = z.object({
	session: SessionSchema,
	load: LoadStateSchema,
	epoch: z.string().min(1),
	turns: z.array(TurnSchema),
	has_more: z.boolean(),
	queued: z.array(QueuedMessageSchema),
	interactions: z.array(InteractionSchema),
	slots: z.array(SlotSummarySchema)
});
const TimelineSliceSchema = z.object({
	epoch: z.string().min(1),
	turns: z.array(TurnSchema),
	has_more: z.boolean()
});
const SendResultSchema = z.discriminatedUnion("outcome", [
	z.object({
		outcome: z.literal("started"),
		turn_id: IDSchema,
		item_id: IDSchema
	}),
	z.object({
		outcome: z.literal("steered"),
		turn_id: IDSchema,
		item_id: IDSchema
	}),
	z.object({
		outcome: z.literal("queued"),
		queue_id: IDSchema
	})
]);
const AgentsWatchEventSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("agents_snapshot"),
		agents: z.array(AgentDescriptorSchema)
	}),
	z.object({
		type: z.literal("agent_upsert"),
		agent: AgentDescriptorSchema
	}),
	z.object({
		type: z.literal("agent_deleted"),
		agent_id: z.string().min(1)
	})
]);
const SessionsWatchEventSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("sessions_snapshot"),
		sessions: z.array(SessionSchema)
	}),
	z.object({
		type: z.literal("session_upsert"),
		session: SessionSchema
	}),
	z.object({
		type: z.literal("session_deleted"),
		session_id: IDSchema
	})
]);
const WatchEventSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("snapshot"),
		snapshot: SnapshotSchema
	}),
	z.object({
		type: z.literal("session_upsert"),
		session: SessionSchema
	}),
	z.object({
		type: z.literal("session_deleted"),
		session_id: IDSchema
	}),
	z.object({
		type: z.literal("load_upsert"),
		load: LoadStateSchema
	}),
	z.object({
		type: z.literal("turn_upsert"),
		epoch: z.string().min(1),
		turn: TurnSchema
	}),
	z.object({
		type: z.literal("item_upsert"),
		epoch: z.string().min(1),
		turn_id: IDSchema,
		item: TimelineItemSchema
	}),
	z.object({
		type: z.literal("queued_upsert"),
		queued: z.array(QueuedMessageSchema)
	}),
	z.object({
		type: z.literal("interactions_upsert"),
		interactions: z.array(InteractionSchema)
	}),
	z.object({
		type: z.literal("slot_summary_upsert"),
		slot: SlotSummarySchema
	}),
	z.object({
		type: z.literal("slot_deleted"),
		slot_id: IDSchema
	})
]);
const SlotWatchEventSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("slot_snapshot"),
		snapshot: SlotSnapshotSchema
	}),
	z.object({
		type: z.literal("slot_summary_upsert"),
		slot: SlotSummarySchema
	}),
	z.object({
		type: z.literal("turn_upsert"),
		epoch: z.string().min(1),
		turn: TurnSchema
	}),
	z.object({
		type: z.literal("item_upsert"),
		epoch: z.string().min(1),
		turn_id: IDSchema,
		item: TimelineItemSchema
	}),
	z.object({
		type: z.literal("slot_deleted"),
		slot_id: IDSchema
	})
]);
const SlotsWatchEventSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("slots_snapshot"),
		slots: z.array(SlotSummarySchema)
	}),
	z.object({
		type: z.literal("slot_summary_upsert"),
		slot: SlotSummarySchema
	}),
	z.object({
		type: z.literal("slot_deleted"),
		slot_id: IDSchema
	})
]);
const SendInputSchema = z.object({
	client_msg_id: z.string().min(1),
	parts: z.array(ContentPartSchema),
	command: CommandInvocationSchema.optional(),
	delivery: z.enum([
		"auto",
		"steer",
		"queue"
	]).optional()
});
const InspectContextRequestSchema = z.object({
	agent: z.string().min(1).optional(),
	cwd: z.string().optional(),
	draft_selections: z.record(z.string(), SelectionValueSchema).optional()
});
const InspectContextResponseSchema = z.object({
	agent: AgentRefSchema,
	cwd: z.string().optional(),
	capabilities: SessionCapabilitiesSchema,
	selections: z.array(SelectionSchema),
	commands: z.array(CommandSchema)
});
const CreateSessionRequestSchema = z.object({
	client_request_id: z.string().min(1).optional(),
	agent: z.string().min(1).optional(),
	cwd: z.string().optional(),
	title: z.string().optional(),
	selections: z.record(z.string(), SelectionValueSchema).optional(),
	initial_send: SendInputSchema.optional(),
	ext: ExtMapSchema.optional()
});
const CreateSessionResponseSchema = z.object({
	session: SessionSchema,
	send_result: SendResultSchema.optional()
});
const RunSessionActionResponseSchema = z.object({
	session: SessionSchema.optional(),
	created_session: SessionSchema.optional(),
	deleted: z.boolean().optional(),
	notice: z.string().optional()
});
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/errors.js
var errors_exports = /* @__PURE__ */ __exportAll({ AapError: () => AapError });
const DEFAULT_RETRYABLE = {
	invalid_argument: false,
	not_found: false,
	unauthenticated: false,
	unsupported_capability: false,
	epoch_mismatch: false,
	interaction_closed: false,
	busy: true,
	payload_too_large: false,
	cancelled: false,
	internal: false
};
var AapError = class AapError extends Error {
	code;
	retryable;
	details;
	constructor(code, message, options) {
		super(message, options?.cause !== void 0 ? { cause: options.cause } : void 0);
		this.name = "AapError";
		this.code = code;
		this.retryable = options?.retryable ?? DEFAULT_RETRYABLE[code];
		this.details = options?.details;
	}
	toJSON() {
		return {
			code: this.code,
			message: this.message,
			retryable: this.retryable,
			...this.details !== void 0 ? { details: this.details } : {}
		};
	}
	static fromShape(shape) {
		return new AapError(shape.code, shape.message, {
			retryable: shape.retryable,
			details: shape.details
		});
	}
	static fromUnknown(err) {
		if (err instanceof AapError) return err;
		if (err instanceof Error && err.name === "AbortError") return new AapError("cancelled", err.message || "Operation cancelled");
		const message = err instanceof Error ? err.message : String(err);
		return new AapError("internal", message, { cause: err });
	}
};
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/protocol.js
const AAP_METHODS = {
	GET_AGENTS: "agents.get_agents",
	WATCH_AGENTS: "agents.watch_agents",
	AUTHENTICATE: "agents.authenticate",
	INSPECT_CONTEXT: "agents.inspect_context",
	GET_SESSIONS: "sessions.get_sessions",
	WATCH_SESSIONS: "sessions.watch_sessions",
	GET_SESSION: "sessions.get_session",
	CREATE_SESSION: "sessions.create",
	RENAME_SESSION: "sessions.rename",
	DELETE_SESSION: "sessions.delete",
	FORK_SESSION: "sessions.fork",
	REWIND_SESSION: "sessions.rewind",
	RUN_ACTION: "sessions.run_action",
	GET_SNAPSHOT: "sessions.get_snapshot",
	GET_TIMELINE: "sessions.get_timeline",
	WATCH_SESSION: "sessions.watch",
	SEND: "sessions.send",
	CANCEL_QUEUED: "sessions.cancel_queued",
	PROMOTE_QUEUED: "sessions.promote_queued",
	INTERRUPT: "sessions.interrupt",
	SET_SELECTIONS: "sessions.set_selections",
	RUN_COMMAND: "sessions.run_command",
	INTERACT: "sessions.interact",
	GET_COMMANDS: "sessions.get_commands",
	GET_SLOTS: "sessions.get_slots",
	WATCH_SLOTS: "sessions.watch_slots",
	GET_SLOT: "sessions.get_slot",
	WATCH_SLOT: "sessions.watch_slot"
};
async function dispatchUnary(handler, method, params, ctx) {
	switch (method) {
		case AAP_METHODS.GET_AGENTS: return handler.getAgents({}, ctx);
		case AAP_METHODS.AUTHENTICATE: return handler.authenticate(params, ctx);
		case AAP_METHODS.INSPECT_CONTEXT: return handler.inspectContext(params, ctx);
		case AAP_METHODS.GET_SESSIONS: return handler.getSessions(params, ctx);
		case AAP_METHODS.GET_SESSION: return handler.getSession(params, ctx);
		case AAP_METHODS.CREATE_SESSION: return handler.createSession(params, ctx);
		case AAP_METHODS.RENAME_SESSION: return handler.renameSession(params, ctx);
		case AAP_METHODS.DELETE_SESSION: return handler.deleteSession(params, ctx);
		case AAP_METHODS.FORK_SESSION: return handler.forkSession(params, ctx);
		case AAP_METHODS.REWIND_SESSION: return handler.rewindSession(params, ctx);
		case AAP_METHODS.RUN_ACTION: return handler.runSessionAction(params, ctx);
		case AAP_METHODS.GET_SNAPSHOT: return handler.getSnapshot(params, ctx);
		case AAP_METHODS.GET_TIMELINE: return handler.getTimeline(params, ctx);
		case AAP_METHODS.SEND: return handler.send(params, ctx);
		case AAP_METHODS.CANCEL_QUEUED: return handler.cancelQueued(params, ctx);
		case AAP_METHODS.PROMOTE_QUEUED: return handler.promoteQueued(params, ctx);
		case AAP_METHODS.INTERRUPT: return handler.interrupt(params, ctx);
		case AAP_METHODS.SET_SELECTIONS: return handler.setSelections(params, ctx);
		case AAP_METHODS.RUN_COMMAND: return handler.runCommand(params, ctx);
		case AAP_METHODS.INTERACT: return handler.interact(params, ctx);
		case AAP_METHODS.GET_COMMANDS: return handler.getCommands(params, ctx);
		case AAP_METHODS.GET_SLOTS: return handler.getSlots(params, ctx);
		case AAP_METHODS.GET_SLOT: return handler.getSlot(params, ctx);
		default: {
			const { AapError } = await Promise.resolve().then(() => errors_exports);
			throw new AapError("invalid_argument", `Unknown unary method: ${method}`);
		}
	}
}
async function* dispatchStream(handler, method, params, ctx) {
	switch (method) {
		case AAP_METHODS.WATCH_AGENTS:
			yield* handler.watchAgents({}, ctx);
			return;
		case AAP_METHODS.WATCH_SESSIONS:
			yield* handler.watchSessions(params, ctx);
			return;
		case AAP_METHODS.WATCH_SESSION:
			yield* handler.watchSession(params, ctx);
			return;
		case AAP_METHODS.WATCH_SLOTS:
			yield* handler.watchSlots(params, ctx);
			return;
		case AAP_METHODS.WATCH_SLOT:
			yield* handler.watchSlot(params, ctx);
			return;
		default: {
			const { AapError } = await Promise.resolve().then(() => errors_exports);
			throw new AapError("invalid_argument", `Unknown stream method: ${method}`);
		}
	}
}
var AapClient = class {
	transport;
	constructor(transport) {
		this.transport = transport;
	}
	getAgents(options) {
		return this.transport.unary(AAP_METHODS.GET_AGENTS, {}, options);
	}
	watchAgents(options) {
		return this.transport.stream(AAP_METHODS.WATCH_AGENTS, {}, options);
	}
	authenticate(params, options) {
		return this.transport.unary(AAP_METHODS.AUTHENTICATE, params, options);
	}
	inspectContext(params = {}, options) {
		return this.transport.unary(AAP_METHODS.INSPECT_CONTEXT, params, options);
	}
	getSessions(params = {}, options) {
		return this.transport.unary(AAP_METHODS.GET_SESSIONS, params, options);
	}
	watchSessions(params = {}, options) {
		return this.transport.stream(AAP_METHODS.WATCH_SESSIONS, params, options);
	}
	getSession(sessionId, options) {
		return this.transport.unary(AAP_METHODS.GET_SESSION, { session_id: sessionId }, options);
	}
	createSession(params = {}, options) {
		return this.transport.unary(AAP_METHODS.CREATE_SESSION, params, options);
	}
	renameSession(sessionId, title, options) {
		return this.transport.unary(AAP_METHODS.RENAME_SESSION, {
			session_id: sessionId,
			title
		}, options);
	}
	deleteSession(sessionId, options) {
		return this.transport.unary(AAP_METHODS.DELETE_SESSION, { session_id: sessionId }, options);
	}
	forkSession(params, options) {
		return this.transport.unary(AAP_METHODS.FORK_SESSION, params, options);
	}
	rewindSession(params, options) {
		return this.transport.unary(AAP_METHODS.REWIND_SESSION, params, options);
	}
	runSessionAction(params, options) {
		return this.transport.unary(AAP_METHODS.RUN_ACTION, params, options);
	}
	getSnapshot(params, options) {
		return this.transport.unary(AAP_METHODS.GET_SNAPSHOT, params, options);
	}
	getTimeline(params, options) {
		return this.transport.unary(AAP_METHODS.GET_TIMELINE, params, options);
	}
	watchSession(params, options) {
		return this.transport.stream(AAP_METHODS.WATCH_SESSION, params, options);
	}
	send(params, options) {
		return this.transport.unary(AAP_METHODS.SEND, params, options);
	}
	cancelQueued(sessionId, queueId, options) {
		return this.transport.unary(AAP_METHODS.CANCEL_QUEUED, {
			session_id: sessionId,
			queue_id: queueId
		}, options);
	}
	promoteQueued(params, options) {
		return this.transport.unary(AAP_METHODS.PROMOTE_QUEUED, params, options);
	}
	interrupt(sessionId, slotId, options) {
		return this.transport.unary(AAP_METHODS.INTERRUPT, {
			session_id: sessionId,
			...slotId !== void 0 ? { slot_id: slotId } : {}
		}, options);
	}
	setSelections(sessionId, values, options) {
		return this.transport.unary(AAP_METHODS.SET_SELECTIONS, {
			session_id: sessionId,
			values
		}, options);
	}
	runCommand(params, options) {
		return this.transport.unary(AAP_METHODS.RUN_COMMAND, params, options);
	}
	interact(params, options) {
		return this.transport.unary(AAP_METHODS.INTERACT, params, options);
	}
	getCommands(sessionId, options) {
		return this.transport.unary(AAP_METHODS.GET_COMMANDS, { session_id: sessionId }, options);
	}
	getSlots(params, options) {
		return this.transport.unary(AAP_METHODS.GET_SLOTS, params, options);
	}
	watchSlots(params, options) {
		return this.transport.stream(AAP_METHODS.WATCH_SLOTS, params, options);
	}
	getSlot(params, options) {
		return this.transport.unary(AAP_METHODS.GET_SLOT, params, options);
	}
	watchSlot(params, options) {
		return this.transport.stream(AAP_METHODS.WATCH_SLOT, params, options);
	}
	close() {
		return this.transport.close();
	}
};
// node_modules/.pnpm/@anywhere-labs+aap@file+vendor+aap+anywhere-labs-aap-0.1.0.tgz_meshcall@0.5.1_@opentelemetry+api@1.10.0_/node_modules/@anywhere-labs/aap/dist/src/meshcall.js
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
const AAP_MESHCALL_AGENTS_SERVICE = "aap.v1.Agents";
const AAP_MESHCALL_SESSIONS_SERVICE = "aap.v1.Sessions";
function toMeshCallError(err) {
	const aap = AapError.fromUnknown(err);
	let code;
	switch (aap.code) {
		case "invalid_argument":
		case "not_found":
		case "epoch_mismatch":
		case "interaction_closed":
		case "unsupported_capability":
			code = ErrorCode.INVALID_ARGUMENT;
			break;
		case "unauthenticated":
			code = ErrorCode.UNAUTHENTICATED;
			break;
		case "busy":
		case "payload_too_large":
			code = ErrorCode.RESOURCE_EXHAUSTED;
			break;
		case "cancelled":
			code = ErrorCode.CANCELLED;
			break;
		default: code = ErrorCode.INTERNAL;
	}
	return new MeshCallError(code, aap.message, {
		retryable: aap.retryable,
		details: {
			aap_code: aap.code,
			...aap.details ?? {}
		}
	});
}
function fromMeshCallError(err) {
	if (err instanceof AapError) return err;
	if (err instanceof CallCancelledError) return new AapError("cancelled", err.message);
	if (err instanceof MeshCallError) {
		const aapCode = err.details?.aap_code;
		if (aapCode) {
			const { aap_code: _omitted, ...rest } = err.details ?? {};
			return new AapError(aapCode, err.message, {
				retryable: err.retryable,
				details: Object.keys(rest).length > 0 ? rest : void 0
			});
		}
		switch (err.code) {
			case ErrorCode.INVALID_ARGUMENT: return new AapError("invalid_argument", err.message);
			case ErrorCode.METHOD_NOT_FOUND: return new AapError("unsupported_capability", err.message, { details: {
				...err.details ?? {},
				mesh_code: err.code
			} });
			case ErrorCode.UNAUTHENTICATED: return new AapError("unauthenticated", err.message);
			case ErrorCode.CANCELLED: return new AapError("cancelled", err.message);
			case ErrorCode.RESOURCE_EXHAUSTED: return new AapError("payload_too_large", err.message, { retryable: err.retryable });
			default: return new AapError("internal", err.message, { retryable: err.retryable });
		}
	}
	return AapError.fromUnknown(err);
}
const EmptySchema = z$1.object({});
const OkSchema = z$1.object({ ok: z$1.literal(true) });
let AapAgentsMeshService = (() => {
	let _classDecorators = [service(AAP_MESHCALL_AGENTS_SERVICE, {
		description: "AAP v0.1 Agent discovery, live authentication status, and pre-session context inspection.",
		targeted: true
	})];
	let _classDescriptor;
	let _classExtraInitializers = [];
	let _classThis;
	let _instanceExtraInitializers = [];
	let _get_agents_decorators;
	let _watch_agents_decorators;
	let _authenticate_decorators;
	let _inspect_context_decorators;
	var AapAgentsMeshService = class {
		static {
			_classThis = this;
		}
		static {
			const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
			_get_agents_decorators = [method({
				description: "List available agents on this host and their current authentication/readiness states.",
				readOnly: true,
				idempotent: true,
				request: EmptySchema,
				response: z$1.object({ agents: z$1.array(AgentDescriptorSchema) })
			})];
			_watch_agents_decorators = [method.serverStream({
				description: "Watch real-time agent status and authentication updates.",
				readOnly: true,
				idempotent: true,
				request: EmptySchema,
				outputItem: AgentsWatchEventSchema
			})];
			_authenticate_decorators = [method({
				description: "Initiate or complete agent authentication before or outside a session.",
				idempotent: false,
				request: z$1.object({
					agent: z$1.string().min(1).optional(),
					method_id: z$1.string().min(1),
					input: z$1.record(z$1.string(), z$1.string()).optional()
				}),
				response: AuthenticateResultSchema
			})];
			_inspect_context_decorators = [method({
				description: "Statelessly inspect available selections, commands, and capabilities for a working directory before creating a session.",
				readOnly: true,
				idempotent: true,
				request: InspectContextRequestSchema,
				response: InspectContextResponseSchema
			})];
			__esDecorate(this, null, _get_agents_decorators, {
				kind: "method",
				name: "get_agents",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_agents" in obj,
					get: (obj) => obj.get_agents
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _watch_agents_decorators, {
				kind: "method",
				name: "watch_agents",
				static: false,
				private: false,
				access: {
					has: (obj) => "watch_agents" in obj,
					get: (obj) => obj.watch_agents
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _authenticate_decorators, {
				kind: "method",
				name: "authenticate",
				static: false,
				private: false,
				access: {
					has: (obj) => "authenticate" in obj,
					get: (obj) => obj.authenticate
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _inspect_context_decorators, {
				kind: "method",
				name: "inspect_context",
				static: false,
				private: false,
				access: {
					has: (obj) => "inspect_context" in obj,
					get: (obj) => obj.inspect_context
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, {
				kind: "class",
				name: _classThis.name,
				metadata: _metadata
			}, null, _classExtraInitializers);
			AapAgentsMeshService = _classThis = _classDescriptor.value;
			if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, {
				enumerable: true,
				configurable: true,
				writable: true,
				value: _metadata
			});
			__runInitializers(_classThis, _classExtraInitializers);
		}
		handler = __runInitializers(this, _instanceExtraInitializers);
		constructor(handler) {
			this.handler = handler;
		}
		async get_agents(_req, ctx) {
			try {
				return await this.handler.getAgents({}, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async *watch_agents(_req, ctx) {
			try {
				yield* this.handler.watchAgents({}, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async authenticate(req, ctx) {
			try {
				return await this.handler.authenticate(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async inspect_context(req, ctx) {
			try {
				return await this.handler.inspectContext(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
	};
	return _classThis;
})();
let AapSessionsMeshService = (() => {
	let _classDecorators = [service(AAP_MESHCALL_SESSIONS_SERVICE, {
		description: "AAP v0.1 Agent sessions: state snapshots, timeline pagination, live updates, selections, commands, interactions, and slots.",
		targeted: true
	})];
	let _classDescriptor;
	let _classExtraInitializers = [];
	let _classThis;
	let _instanceExtraInitializers = [];
	let _get_sessions_decorators;
	let _watch_sessions_decorators;
	let _get_session_decorators;
	let _create_decorators;
	let _rename_decorators;
	let _delete_decorators;
	let _fork_decorators;
	let _rewind_decorators;
	let _run_action_decorators;
	let _get_snapshot_decorators;
	let _get_timeline_decorators;
	let _watch_decorators;
	let _send_decorators;
	let _cancel_queued_decorators;
	let _promote_queued_decorators;
	let _interrupt_decorators;
	let _set_selections_decorators;
	let _run_command_decorators;
	let _interact_decorators;
	let _get_commands_decorators;
	let _get_slots_decorators;
	let _watch_slots_decorators;
	let _get_slot_decorators;
	let _watch_slot_decorators;
	var AapSessionsMeshService = class {
		static {
			_classThis = this;
		}
		static {
			const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
			_get_sessions_decorators = [method({
				description: "List sessions on this agent host, optionally filtered by agent or working directory.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					agent: z$1.string().min(1).optional(),
					cwd: z$1.string().optional(),
					cursor: z$1.string().optional(),
					limit: z$1.number().int().positive().optional(),
					summary_only: z$1.boolean().optional()
				}),
				response: z$1.object({
					sessions: z$1.array(SessionSchema),
					next_cursor: z$1.string().optional()
				})
			})];
			_watch_sessions_decorators = [method.serverStream({
				description: "Watch session list additions, metadata/capability updates, and deletions in real time.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					agent: z$1.string().min(1).optional(),
					cwd: z$1.string().optional(),
					summary_only: z$1.boolean().optional()
				}),
				outputItem: SessionsWatchEventSchema
			})];
			_get_session_decorators = [method({
				description: "Read a single session's metadata without hydrating its timeline.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({ session_id: IDSchema }),
				response: z$1.object({ session: SessionSchema })
			})];
			_create_decorators = [method({
				description: "Create a new session, optionally submitting the initial message in one idempotent round-trip.",
				idempotent: true,
				request: CreateSessionRequestSchema,
				response: CreateSessionResponseSchema
			})];
			_rename_decorators = [method({
				description: "Rename an existing session.",
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					title: z$1.string()
				}),
				response: z$1.object({ session: SessionSchema })
			})];
			_delete_decorators = [method({
				description: "Permanently delete a session.",
				idempotent: true,
				destructive: true,
				request: z$1.object({ session_id: IDSchema }),
				response: OkSchema
			})];
			_fork_decorators = [method({
				description: "Fork a new session up to an optional turn boundary.",
				idempotent: false,
				request: z$1.object({
					session_id: IDSchema,
					upto_turn_id: IDSchema.optional(),
					title: z$1.string().optional()
				}),
				response: z$1.object({ session: SessionSchema })
			})];
			_rewind_decorators = [method({
				description: "Rewind a session by truncating all turns after `after_turn_id` (`null` clears all turns).",
				idempotent: false,
				destructive: true,
				request: z$1.object({
					session_id: IDSchema,
					after_turn_id: IDSchema.nullable(),
					mode: z$1.enum([
						"conversation",
						"files",
						"both"
					]).optional()
				}),
				response: z$1.object({ epoch: z$1.string().min(1) })
			})];
			_run_action_decorators = [method({
				description: "Execute an extensible session-level action advertised in `Session.actions`.",
				idempotent: false,
				request: z$1.object({
					session_id: IDSchema,
					action_id: z$1.string().min(1),
					input: z$1.string().optional()
				}),
				response: RunSessionActionResponseSchema
			})];
			_get_snapshot_decorators = [method({
				description: "Read the current snapshot of a session.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					max_turns: z$1.number().int().positive().optional(),
					include_commands: z$1.boolean().optional(),
					slot_kinds: z$1.array(SlotKindSchema).optional()
				}),
				response: SnapshotSchema
			})];
			_get_timeline_decorators = [method({
				description: "Fetch an earlier slice of turns (strictly `<= max_turns`) for the main session or a timeline slot.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					slot_id: IDSchema.optional(),
					epoch: z$1.string().min(1).optional(),
					before_turn_seq: z$1.number().int().nonnegative().optional(),
					max_turns: z$1.number().int().positive()
				}),
				response: TimelineSliceSchema
			})];
			_watch_decorators = [method.serverStream({
				description: "Subscribe to a session's initial snapshot and real-time whole-item updates.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					max_turns: z$1.number().int().positive().optional(),
					include_commands: z$1.boolean().optional(),
					slot_kinds: z$1.array(SlotKindSchema).optional()
				}),
				outputItem: WatchEventSchema
			})];
			_send_decorators = [method({
				description: "Submit a user message (start turn, steer active turn, or enqueue) with immediate acceptance receipt.",
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					slot_id: IDSchema.optional(),
					client_msg_id: z$1.string().min(1),
					parts: z$1.array(ContentPartSchema),
					command: CommandInvocationSchema.optional(),
					delivery: z$1.enum([
						"auto",
						"steer",
						"queue"
					]).optional()
				}),
				response: SendResultSchema
			})];
			_cancel_queued_decorators = [method({
				description: "Cancel and remove a pending message from the session input queue.",
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					queue_id: IDSchema
				}),
				response: OkSchema
			})];
			_promote_queued_decorators = [method({
				description: "Promote a queued message to steer immediately or interrupt the running turn and send.",
				idempotent: false,
				request: z$1.object({
					session_id: IDSchema,
					queue_id: IDSchema,
					mode: z$1.enum(["steer", "interrupt_and_send"])
				}),
				response: SendResultSchema
			})];
			_interrupt_decorators = [method({
				description: "Interrupt the currently active turn in the main session or a specific slot.",
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					slot_id: IDSchema.optional()
				}),
				response: OkSchema
			})];
			_set_selections_decorators = [method({
				description: "Update declarative session selections and return the server-recomputed selection list.",
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					values: z$1.record(z$1.string(), SelectionValueSchema)
				}),
				response: z$1.object({ selections: z$1.array(SelectionSchema) })
			})];
			_run_command_decorators = [method({
				description: "Execute an immediate `action`-kind slash command without queuing a chat turn.",
				idempotent: false,
				request: z$1.object({
					session_id: IDSchema,
					command_id: z$1.string().min(1),
					args: z$1.string().optional()
				}),
				response: z$1.object({ notice: z$1.string().optional() })
			})];
			_interact_decorators = [method({
				description: "Act on an active interaction (approval, question form, plan review, or ongoing controller such as Goal).",
				idempotent: false,
				request: z$1.object({
					session_id: IDSchema,
					interaction_id: IDSchema,
					action_id: z$1.string().min(1),
					input: z$1.unknown().optional()
				}),
				response: z$1.object({ resolved: z$1.boolean() })
			})];
			_get_commands_decorators = [method({
				description: "Fetch the full slash command catalog for a session on demand.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({ session_id: IDSchema }),
				response: z$1.object({ commands: z$1.array(CommandSchema) })
			})];
			_get_slots_decorators = [method({
				description: "List slot summaries for a session on demand, optionally filtered by slot kind.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					kinds: z$1.array(SlotKindSchema).optional()
				}),
				response: z$1.object({ slots: z$1.array(SlotSummarySchema) })
			})];
			_watch_slots_decorators = [method.serverStream({
				description: "Subscribe to slot summary snapshots and live updates for a session, optionally filtered by slot kind.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					kinds: z$1.array(SlotKindSchema).optional()
				}),
				outputItem: SlotsWatchEventSchema
			})];
			_get_slot_decorators = [method({
				description: "Read the current snapshot of a child slot (subagent timeline, plan document, checklist, or log).",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					slot_id: IDSchema,
					max_turns: z$1.number().int().positive().optional()
				}),
				response: SlotSnapshotSchema
			})];
			_watch_slot_decorators = [method.serverStream({
				description: "Subscribe to a child slot's initial snapshot and live updates.",
				readOnly: true,
				idempotent: true,
				request: z$1.object({
					session_id: IDSchema,
					slot_id: IDSchema,
					max_turns: z$1.number().int().positive().optional()
				}),
				outputItem: SlotWatchEventSchema
			})];
			__esDecorate(this, null, _get_sessions_decorators, {
				kind: "method",
				name: "get_sessions",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_sessions" in obj,
					get: (obj) => obj.get_sessions
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _watch_sessions_decorators, {
				kind: "method",
				name: "watch_sessions",
				static: false,
				private: false,
				access: {
					has: (obj) => "watch_sessions" in obj,
					get: (obj) => obj.watch_sessions
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _get_session_decorators, {
				kind: "method",
				name: "get_session",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_session" in obj,
					get: (obj) => obj.get_session
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _create_decorators, {
				kind: "method",
				name: "create",
				static: false,
				private: false,
				access: {
					has: (obj) => "create" in obj,
					get: (obj) => obj.create
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _rename_decorators, {
				kind: "method",
				name: "rename",
				static: false,
				private: false,
				access: {
					has: (obj) => "rename" in obj,
					get: (obj) => obj.rename
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _delete_decorators, {
				kind: "method",
				name: "delete",
				static: false,
				private: false,
				access: {
					has: (obj) => "delete" in obj,
					get: (obj) => obj.delete
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _fork_decorators, {
				kind: "method",
				name: "fork",
				static: false,
				private: false,
				access: {
					has: (obj) => "fork" in obj,
					get: (obj) => obj.fork
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _rewind_decorators, {
				kind: "method",
				name: "rewind",
				static: false,
				private: false,
				access: {
					has: (obj) => "rewind" in obj,
					get: (obj) => obj.rewind
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _run_action_decorators, {
				kind: "method",
				name: "run_action",
				static: false,
				private: false,
				access: {
					has: (obj) => "run_action" in obj,
					get: (obj) => obj.run_action
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _get_snapshot_decorators, {
				kind: "method",
				name: "get_snapshot",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_snapshot" in obj,
					get: (obj) => obj.get_snapshot
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _get_timeline_decorators, {
				kind: "method",
				name: "get_timeline",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_timeline" in obj,
					get: (obj) => obj.get_timeline
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _watch_decorators, {
				kind: "method",
				name: "watch",
				static: false,
				private: false,
				access: {
					has: (obj) => "watch" in obj,
					get: (obj) => obj.watch
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _send_decorators, {
				kind: "method",
				name: "send",
				static: false,
				private: false,
				access: {
					has: (obj) => "send" in obj,
					get: (obj) => obj.send
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _cancel_queued_decorators, {
				kind: "method",
				name: "cancel_queued",
				static: false,
				private: false,
				access: {
					has: (obj) => "cancel_queued" in obj,
					get: (obj) => obj.cancel_queued
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _promote_queued_decorators, {
				kind: "method",
				name: "promote_queued",
				static: false,
				private: false,
				access: {
					has: (obj) => "promote_queued" in obj,
					get: (obj) => obj.promote_queued
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _interrupt_decorators, {
				kind: "method",
				name: "interrupt",
				static: false,
				private: false,
				access: {
					has: (obj) => "interrupt" in obj,
					get: (obj) => obj.interrupt
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _set_selections_decorators, {
				kind: "method",
				name: "set_selections",
				static: false,
				private: false,
				access: {
					has: (obj) => "set_selections" in obj,
					get: (obj) => obj.set_selections
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _run_command_decorators, {
				kind: "method",
				name: "run_command",
				static: false,
				private: false,
				access: {
					has: (obj) => "run_command" in obj,
					get: (obj) => obj.run_command
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _interact_decorators, {
				kind: "method",
				name: "interact",
				static: false,
				private: false,
				access: {
					has: (obj) => "interact" in obj,
					get: (obj) => obj.interact
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _get_commands_decorators, {
				kind: "method",
				name: "get_commands",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_commands" in obj,
					get: (obj) => obj.get_commands
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _get_slots_decorators, {
				kind: "method",
				name: "get_slots",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_slots" in obj,
					get: (obj) => obj.get_slots
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _watch_slots_decorators, {
				kind: "method",
				name: "watch_slots",
				static: false,
				private: false,
				access: {
					has: (obj) => "watch_slots" in obj,
					get: (obj) => obj.watch_slots
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _get_slot_decorators, {
				kind: "method",
				name: "get_slot",
				static: false,
				private: false,
				access: {
					has: (obj) => "get_slot" in obj,
					get: (obj) => obj.get_slot
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(this, null, _watch_slot_decorators, {
				kind: "method",
				name: "watch_slot",
				static: false,
				private: false,
				access: {
					has: (obj) => "watch_slot" in obj,
					get: (obj) => obj.watch_slot
				},
				metadata: _metadata
			}, null, _instanceExtraInitializers);
			__esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, {
				kind: "class",
				name: _classThis.name,
				metadata: _metadata
			}, null, _classExtraInitializers);
			AapSessionsMeshService = _classThis = _classDescriptor.value;
			if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, {
				enumerable: true,
				configurable: true,
				writable: true,
				value: _metadata
			});
			__runInitializers(_classThis, _classExtraInitializers);
		}
		handler = __runInitializers(this, _instanceExtraInitializers);
		constructor(handler) {
			this.handler = handler;
		}
		async get_sessions(req, ctx) {
			try {
				return await this.handler.getSessions(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async *watch_sessions(req, ctx) {
			try {
				yield* this.handler.watchSessions(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async get_session(req, ctx) {
			try {
				return await this.handler.getSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async create(req, ctx) {
			try {
				return await this.handler.createSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async rename(req, ctx) {
			try {
				return await this.handler.renameSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async delete(req, ctx) {
			try {
				return await this.handler.deleteSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async fork(req, ctx) {
			try {
				return await this.handler.forkSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async rewind(req, ctx) {
			try {
				return await this.handler.rewindSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async run_action(req, ctx) {
			try {
				return await this.handler.runSessionAction(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async get_snapshot(req, ctx) {
			try {
				return await this.handler.getSnapshot(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async get_timeline(req, ctx) {
			try {
				return await this.handler.getTimeline(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async *watch(req, ctx) {
			try {
				yield* this.handler.watchSession(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async send(req, ctx) {
			try {
				return await this.handler.send(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async cancel_queued(req, ctx) {
			try {
				return await this.handler.cancelQueued(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async promote_queued(req, ctx) {
			try {
				return await this.handler.promoteQueued(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async interrupt(req, ctx) {
			try {
				return await this.handler.interrupt(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async set_selections(req, ctx) {
			try {
				return await this.handler.setSelections(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async run_command(req, ctx) {
			try {
				return await this.handler.runCommand(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async interact(req, ctx) {
			try {
				return await this.handler.interact(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async get_commands(req, ctx) {
			try {
				return await this.handler.getCommands(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async get_slots(req, ctx) {
			try {
				return await this.handler.getSlots(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async *watch_slots(req, ctx) {
			try {
				yield* this.handler.watchSlots(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async get_slot(req, ctx) {
			try {
				return await this.handler.getSlot(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
		async *watch_slot(req, ctx) {
			try {
				yield* this.handler.watchSlot(req, { signal: ctx.signal });
			} catch (err) {
				throw toMeshCallError(err);
			}
		}
	};
	return _classThis;
})();
function createAapMeshServices(handler) {
	return [new AapAgentsMeshService(handler), new AapSessionsMeshService(handler)];
}
function resolveMeshTarget(methodName) {
	switch (methodName) {
		case AAP_METHODS.GET_AGENTS: return {
			service: AAP_MESHCALL_AGENTS_SERVICE,
			method: "get_agents"
		};
		case AAP_METHODS.WATCH_AGENTS: return {
			service: AAP_MESHCALL_AGENTS_SERVICE,
			method: "watch_agents"
		};
		case AAP_METHODS.AUTHENTICATE: return {
			service: AAP_MESHCALL_AGENTS_SERVICE,
			method: "authenticate"
		};
		case AAP_METHODS.INSPECT_CONTEXT: return {
			service: AAP_MESHCALL_AGENTS_SERVICE,
			method: "inspect_context"
		};
		case AAP_METHODS.GET_SESSIONS: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_sessions"
		};
		case AAP_METHODS.WATCH_SESSIONS: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "watch_sessions"
		};
		case AAP_METHODS.GET_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_session"
		};
		case AAP_METHODS.CREATE_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "create"
		};
		case AAP_METHODS.RENAME_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "rename"
		};
		case AAP_METHODS.DELETE_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "delete"
		};
		case AAP_METHODS.FORK_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "fork"
		};
		case AAP_METHODS.REWIND_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "rewind"
		};
		case AAP_METHODS.RUN_ACTION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "run_action"
		};
		case AAP_METHODS.GET_SNAPSHOT: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_snapshot"
		};
		case AAP_METHODS.GET_TIMELINE: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_timeline"
		};
		case AAP_METHODS.WATCH_SESSION: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "watch"
		};
		case AAP_METHODS.SEND: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "send"
		};
		case AAP_METHODS.CANCEL_QUEUED: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "cancel_queued"
		};
		case AAP_METHODS.PROMOTE_QUEUED: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "promote_queued"
		};
		case AAP_METHODS.INTERRUPT: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "interrupt"
		};
		case AAP_METHODS.SET_SELECTIONS: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "set_selections"
		};
		case AAP_METHODS.RUN_COMMAND: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "run_command"
		};
		case AAP_METHODS.INTERACT: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "interact"
		};
		case AAP_METHODS.GET_COMMANDS: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_commands"
		};
		case AAP_METHODS.GET_SLOTS: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_slots"
		};
		case AAP_METHODS.WATCH_SLOTS: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "watch_slots"
		};
		case AAP_METHODS.GET_SLOT: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "get_slot"
		};
		case AAP_METHODS.WATCH_SLOT: return {
			service: AAP_MESHCALL_SESSIONS_SERVICE,
			method: "watch_slot"
		};
		default: throw new AapError("invalid_argument", `Unknown AAP method: ${methodName}`);
	}
}
function connectMeshCall(rpc, options) {
	const baseInstance = options?.instance;
	return new AapClient({
		async unary(methodName, params, callOpts) {
			const target = resolveMeshTarget(methodName);
			try {
				return await rpc.unary(target.service, target.method, params, {
					...baseInstance !== void 0 ? { instance: baseInstance } : {},
					...callOpts?.signal ? { signal: callOpts.signal } : {},
					...methodName === AAP_METHODS.SEND && typeof params.client_msg_id === "string" ? { idempotencyKey: params.client_msg_id } : methodName === AAP_METHODS.CREATE_SESSION && typeof params.client_request_id === "string" ? { idempotencyKey: params.client_request_id } : {}
				});
			} catch (err) {
				throw fromMeshCallError(err);
			}
		},
		stream(methodName, params, callOpts) {
			const target = resolveMeshTarget(methodName);
			return { async *[Symbol.asyncIterator]() {
				if (callOpts?.signal?.aborted) return;
				const rpcStream = rpc.serverStream(target.service, target.method, params, {
					...baseInstance !== void 0 ? { instance: baseInstance } : {},
					...callOpts?.signal ? { signal: callOpts.signal } : {}
				});
				const onAbort = () => {
					rpcStream.cancel("caller_cancelled").catch(() => void 0);
				};
				callOpts?.signal?.addEventListener("abort", onAbort, { once: true });
				try {
					for await (const item of rpcStream) yield item;
				} catch (err) {
					if (callOpts?.signal?.aborted || err instanceof CallCancelledError) return;
					throw fromMeshCallError(err);
				} finally {
					callOpts?.signal?.removeEventListener("abort", onAbort);
					await rpcStream.cancel().catch(() => void 0);
				}
			} };
		},
		async close() {
			await rpc.close?.();
		}
	});
}
// src/application-record.ts
/** Pure persisted application metadata, semver capability helpers, and instance selection. */
const APPLICATION_KINDS = [
	"next",
	"beta",
	"official",
	"cli",
	"other"
];
/** Ignore malformed additive metadata or bare dev Electron binaries that cannot launch DSH standalone. */
function parseApplication(value) {
	if (!value || typeof value !== "object") return void 0;
	const a = value;
	if (typeof a.id !== "string" || !/^[a-f0-9]{24}$/u.test(a.id) || !APPLICATION_KINDS.includes(a.kind) || typeof a.background !== "boolean" || ![
		"bundleId",
		"name",
		"version",
		"bridgeVersion",
		"dshHome",
		"profileDirectory",
		"profile",
		"registeredAt"
	].every((key) => typeof value[key] === "string") || typeof a.launcher?.runtime !== "string" || typeof a.launcher.script !== "string" || typeof a.launcher.electron !== "boolean") return void 0;
	if (a.kind === "cli") {
		if (typeof a.cliEntry !== "string" || !a.cliEntry.trim()) return void 0;
		if (!/^[\w-]{1,80}$/u.test(a.profile) || a.profile.toLowerCase() === "desktop") return void 0;
		return {
			...a,
			background: applicationSupportsBackground(a),
			cliEntry: a.cliEntry
		};
	}
	if (isBareElectronApplication(a)) return void 0;
	const { cliEntry: _cliEntry, ...desktopApp } = a;
	return {
		...desktopApp,
		background: applicationSupportsBackground(a)
	};
}
/** Bare dev Electron binaries (`electron` / `electron.exe` without packaged app metadata) open `default_app.asar` when launched standalone. */
function isBareElectronApplication(app) {
	const base = win32.basename(app.launcher.runtime).toLowerCase();
	if (base !== "electron" && base !== "electron.exe") return false;
	if (app.kind !== "other") return false;
	if (app.bundleId.toLowerCase() === "com.github.electron") return true;
	return app.bundleId === "" && app.version === "";
}
function parseSemver(version) {
	const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/u.exec(version.trim());
	if (!match) return void 0;
	const prerelease = match[4] ? match[4].split(".").map((part) => /^\d+$/u.test(part) ? Number(part) : part) : [];
	return {
		major: Number(match[1]),
		minor: Number(match[2]),
		patch: Number(match[3]),
		prerelease
	};
}
function compareSemver(a, b) {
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
const MIN_BACKGROUND_VERSION = {
	next: {
		major: 2,
		minor: 0,
		patch: 24,
		prerelease: ["next", 1]
	},
	beta: {
		major: 2,
		minor: 0,
		patch: 24,
		prerelease: ["beta", 2]
	}
};
/** Whether `version` of a Next/Beta package supports `--next-background`, or `undefined` when unparseable. */
function supportsBackgroundVersion(kind, version) {
	if (kind === "cli") return true;
	if (kind !== "next" && kind !== "beta") return false;
	const parsed = parseSemver(version);
	if (!parsed) return void 0;
	return compareSemver(parsed, MIN_BACKGROUND_VERSION[kind]) >= 0;
}
/** Whether the registered application supports native `--next-background`, re-evaluating known SemVer strings. */
function applicationSupportsBackground(app) {
	const byVersion = supportsBackgroundVersion(app.kind, app.version);
	if (byVersion !== void 0) return byVersion;
	if ((app.kind === "next" || app.kind === "beta") && app.version.trim() === "") return false;
	return app.background;
}
function applicationId(runtime, home, profile) {
	return createHash("sha256").update(JSON.stringify([
		runtime,
		home,
		profile
	])).digest("hex").slice(0, 24);
}
function applicationKind(identity) {
	if (/next/iu.test(identity)) return "next";
	if (/beta/iu.test(identity)) return "beta";
	if (/deepseek|dsh/iu.test(identity)) return "official";
	return "other";
}
function orderedInstances(records, preferred, strict = false) {
	const matching = (r) => r.application?.id === preferred?.id || preferred !== void 0 && r.launcher?.runtime === preferred.launcher.runtime && r.profile_directory === preferred.profileDirectory;
	return records.filter((r) => !strict || matching(r)).sort((a, b) => {
		const rank = (r) => matching(r) ? 0 : preferred && r.profile_directory === preferred.profileDirectory ? 1 : 2;
		return rank(a) - rank(b) || (a.application?.id ?? a.instance_id).localeCompare(b.application?.id ?? b.instance_id);
	});
}
// src/contract.ts
/**
* The local RPC contract, version 1: the identifiers a client and the plugin
* share, and what `info` answers. Node built-ins only.
*
* Within a contract version only additions are allowed: new optional fields in
* endpoint records and in `info`, and new methods. Anything else (renaming or
* removing a field, a method, or changing the endpoint record schema) takes
* the next version, which renames the service and writes records of that
* version; clients of another version skip such records. The package version
* follows semver for this contract.
*/
/** The contract version, carried by the service name, endpoint records and `info`. */
const CONTRACT_VERSION = 1;
/** Protocol name reported by `info`. */
const PROTOCOL = "agents-anywhere-dsh-agent-bridge";
/** Targeted MeshCall service the plugin serves on its local Router; one duplex call per ACP connection. */
const RPC_SERVICE = "aa.dsh.bridge.v1.Acp";
function object$1(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function validUrlWithProtocols(value, protocols) {
	if (typeof value !== "string" || !value) return void 0;
	try {
		const parsed = new URL(value);
		return protocols.includes(parsed.protocol) ? value : void 0;
	} catch {
		return;
	}
}
function parseAapInfo(value) {
	const aap = object$1(value);
	if (!aap || typeof aap.protocolVersion !== "string" || !aap.protocolVersion) return void 0;
	if (!Array.isArray(aap.services) || aap.services.length === 0 || !aap.services.every((s) => typeof s === "string" && s.length > 0)) return;
	if (typeof aap.instanceId !== "string" || !aap.instanceId) return void 0;
	const routerUrl = validUrlWithProtocols(aap.routerUrl, ["ws:", "wss:"]);
	const httpUrl = validUrlWithProtocols(aap.httpUrl, ["http:", "https:"]);
	if (!routerUrl || !httpUrl) return void 0;
	return {
		protocolVersion: aap.protocolVersion,
		services: [...aap.services],
		instanceId: aap.instanceId,
		routerUrl,
		httpUrl,
		...typeof aap.requestedPort === "number" && Number.isInteger(aap.requestedPort) && aap.requestedPort >= 0 ? { requestedPort: aap.requestedPort } : {},
		...typeof aap.portFallbackReason === "string" && aap.portFallbackReason ? { portFallbackReason: aap.portFallbackReason } : {}
	};
}
function count(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
/** An `info` answer of this contract version; fields added later pass through. Undefined for anything else. */
function parseInfo(value) {
	const info = object$1(value);
	const interactions = object$1(info?.interactions);
	if (!info || info.protocol !== "agents-anywhere-dsh-agent-bridge" || info.version !== 1 || !count(info.acpProtocolVersion) || typeof info.bridgeVersion !== "string" || info.runtimeVersion !== void 0 && typeof info.runtimeVersion !== "string" || !count(info.pid) || !count(info.connections) || !count(info.followed) || typeof interactions?.approvals !== "boolean" || typeof interactions.questions !== "boolean") return void 0;
	if (info.aap !== void 0) {
		if (!parseAapInfo(info.aap)) return void 0;
	}
	return info;
}
// src/paths.ts
/** Per-user locations shared by the DSH plugin and its RPC clients. Node built-ins only. */
/**
* `~/.agents-anywhere/dsh-agent-bridge` under the operating-system user's home. It does
* not follow DSH_HOME, so the launcher and AA Connector find every DSH process of this user.
*/
function defaultHome() {
	return join(userInfo().homedir, ".agents-anywhere", "dsh-agent-bridge");
}
function defaultConnectorDataDir() {
	return process.env.AA_CONNECTOR_DATA_DIR?.trim() || join(homedir(), ".agents-anywhere", "connector-v3");
}
function endpointsDirectory(home) {
	return join(home, "endpoints");
}
function routerAuthDirectory(home) {
	return join(home, "router-auth");
}
function routerAuthPath(home, instanceId) {
	return join(routerAuthDirectory(home), `${instanceId}.json`);
}
function launcherPath(home, platform = process.platform) {
	return join(home, "bin", platform === "win32" ? "dsh-agent-bridge.cmd" : "dsh-agent-bridge");
}
/** What the launcher runs, as JSON, for programs that start the bridge without a shell. */
function launchInfoPath(home) {
	return join(home, "bin", "dsh-agent-bridge.json");
}
function logsDirectory(home) {
	return join(home, "logs");
}
// src/endpoint.ts
/**
* Endpoint discovery records: one 0600 JSON file per running plugin instance,
* written atomically by the plugin and read by AA Connector and local RPC clients.
* Part of the local RPC contract (see contract.ts): records of another contract
* version are skipped. Node built-ins only.
*/
function object(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function validUrl(value, protocols) {
	if (typeof value !== "string" || !value) return void 0;
	try {
		const parsed = new URL(value);
		return protocols.includes(parsed.protocol) ? value : void 0;
	} catch {
		return;
	}
}
function launcherTarget(value) {
	const target = object(value);
	return target && typeof target.runtime === "string" && target.runtime && typeof target.electron === "boolean" && typeof target.script === "string" && target.script ? {
		runtime: target.runtime,
		electron: target.electron,
		script: target.script,
		...typeof target.home === "string" ? { home: target.home } : {},
		...typeof target.dshHome === "string" ? { dshHome: target.dshHome } : {}
	} : void 0;
}
/** A record of this contract version; unknown fields are ignored, so later additions stay readable. */
function parseRecord(text) {
	let value;
	try {
		value = object(JSON.parse(text));
	} catch {
		return;
	}
	if (!value) return void 0;
	const routerUrl = validUrl(value.router_url, ["ws:", "wss:"]);
	const httpUrl = validUrl(value.http_url, ["http:", "https:"]);
	if (value.v !== 1 || value.protocol !== "meshcall" || typeof value.instance_id !== "string" || !value.instance_id || typeof value.pid !== "number" || !Number.isSafeInteger(value.pid) || value.pid <= 0 || typeof value.started_at !== "string" || Number.isNaN(Date.parse(value.started_at)) || !routerUrl || !httpUrl || typeof value.token !== "string" || value.token.length < 32 || !Array.isArray(value.services) || value.services.length === 0 || !value.services.every((s) => typeof s === "string" && s.length > 0) || typeof value.aap_protocol_version !== "string" || !value.aap_protocol_version || typeof value.bridge_version !== "string") return void 0;
	const launcher = launcherTarget(value.launcher);
	const application = parseApplication(value.application);
	return {
		v: 1,
		protocol: "meshcall",
		instance_id: value.instance_id,
		pid: value.pid,
		started_at: value.started_at,
		router_url: routerUrl,
		http_url: httpUrl,
		token: value.token,
		services: [...value.services],
		aap_protocol_version: value.aap_protocol_version,
		bridge_version: value.bridge_version,
		...typeof value.runtime_version === "string" ? { runtime_version: value.runtime_version } : {},
		...typeof value.profile_directory === "string" ? { profile_directory: value.profile_directory } : {},
		...application ? { application } : {},
		...launcher ? { launcher } : {}
	};
}
function recordPath(home, instanceId) {
	return join(endpointsDirectory(home), `${instanceId}.json`);
}
/** Write the record atomically, readable by its owner only. */
async function writeRecord(home, record) {
	const directory = endpointsDirectory(home);
	await mkdir(directory, {
		recursive: true,
		mode: 448
	});
	const path = recordPath(home, record.instance_id);
	const temporary = join(directory, `.${record.instance_id}.${randomUUID()}.tmp`);
	try {
		await writeFile(temporary, `${JSON.stringify(record, null, 2)}\n`, {
			mode: 384,
			flag: "wx"
		});
		if (process.platform !== "win32") await chmod(temporary, 384);
		await rename(temporary, path);
	} catch (error) {
		await rm(temporary, { force: true }).catch(() => void 0);
		throw error;
	}
	return path;
}
/** Every well-formed record, newest first. Unreadable or foreign files are skipped. */
async function readRecords(home) {
	const directory = endpointsDirectory(home);
	let names;
	try {
		names = await readdir(directory);
	} catch {
		return [];
	}
	const records = [];
	for (const name of names) {
		if (!name.endsWith(".json") || name.startsWith(".")) continue;
		const path = join(directory, name);
		try {
			const record = parseRecord(await readFile(path, "utf8"));
			if (record && `${record.instance_id}.json` === name) records.push({
				path,
				record
			});
		} catch {}
	}
	return records.sort((a, b) => Date.parse(b.record.started_at) - Date.parse(a.record.started_at));
}
/** Whether a process with this id exists; EPERM still proves it does. */
function processAlive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
}
// src/connector-client.ts
const LOCAL_ADMIN_SERVICE = "aa.v3.LocalAdmin";
const AGENTS_SERVICE = "aa.v3.Agents";
const BUSINESS_SCOPES = [
	"aap.v1.Agents",
	"aap.v1.Sessions",
	"aa.v3.Agents"
];
const DEFAULT_TIMEOUT_MS = 5e3;
const DEFAULT_READY_TIMEOUT_MS = 3e4;
const DEFAULT_POLL_MS = 250;
const LOCAL_TOKEN_TTL_SECONDS = 86400;
var ConnectorConnectionError = class extends Error {
	code;
	constructor(code, message, options) {
		super(message, options);
		this.code = code;
		this.name = "ConnectorConnectionError";
	}
};
/** Non-owning `MeshCallRpc` view over a shared `Mesh` so `AapClient.close()` does not tear down the parent connection. */
var SharedMeshCallRpc = class SharedMeshCallRpc {
	rpc;
	constructor(rpc) {
		this.rpc = rpc;
	}
	unary(service, method, request, options) {
		return this.rpc.unary(service, method, request, options);
	}
	serverStream(service, method, request, options) {
		return this.rpc.serverStream(service, method, request, options);
	}
	clientStream(service, method, request, items, options) {
		return this.rpc.clientStream(service, method, request, items, options);
	}
	duplex(service, method, request, options) {
		if (!this.rpc.duplex) throw new Error("Underlying MeshCall client does not support duplex calls.");
		return this.rpc.duplex(service, method, request, options);
	}
	withOptions(options) {
		return new SharedMeshCallRpc(this.rpc.withOptions(options));
	}
	async close() {}
};
function mapAgentInfo(raw) {
	return {
		agentId: raw.agent_id,
		name: raw.name,
		kind: raw.kind,
		protocol: raw.protocol,
		enabled: raw.enabled,
		status: raw.status,
		sleeping: raw.sleeping,
		installed: raw.installed,
		program: raw.program ?? null,
		version: raw.version ?? null,
		lastError: raw.last_error ?? null,
		sessionCount: raw.session_count ?? 0
	};
}
async function readLocalAdminDiscovery(dataDir) {
	try {
		const raw = JSON.parse(await readFile(join(dataDir, "local-admin.json"), "utf8"));
		if (raw && raw.v === 1 && typeof raw.router_url === "string" && raw.router_url.length > 0 && typeof raw.admin_token === "string" && raw.admin_token.length > 0 && typeof raw.instance_nonce === "string") return raw;
	} catch {
		return;
	}
}
var ConnectorConnectionImpl = class {
	dataDir;
	routerUrl;
	instanceId;
	connectorVersion;
	mesh;
	timeoutMs;
	constructor(dataDir, routerUrl, instanceId, connectorVersion, mesh, timeoutMs) {
		this.dataDir = dataDir;
		this.routerUrl = routerUrl;
		this.instanceId = instanceId;
		this.connectorVersion = connectorVersion;
		this.mesh = mesh;
		this.timeoutMs = timeoutMs;
	}
	openAapClient() {
		return connectMeshCall(new SharedMeshCallRpc(this.mesh), { instance: this.instanceId });
	}
	async listAgents(refresh = false) {
		const method = refresh ? "refresh_scan" : "list";
		return (await this.mesh.unary(AGENTS_SERVICE, method, {}, {
			instance: this.instanceId,
			timeoutMs: this.timeoutMs
		})).agents.map(mapAgentInfo);
	}
	async enableAgent(agentId) {
		return mapAgentInfo(await this.mesh.unary(AGENTS_SERVICE, "enable", { agent_id: agentId }, {
			instance: this.instanceId,
			timeoutMs: this.timeoutMs
		}));
	}
	async disableAgent(agentId) {
		return mapAgentInfo(await this.mesh.unary(AGENTS_SERVICE, "disable", { agent_id: agentId }, {
			instance: this.instanceId,
			timeoutMs: this.timeoutMs
		}));
	}
	async close() {
		await this.mesh.close();
	}
};
/**
* Connect to a running local Agents Anywhere Connector via its `local-admin.json` discovery file.
* Resolves the live business `instanceId` and exchanges the admin token for a scoped business token.
*/
async function connectConnector(options = {}) {
	const dataDir = options.dataDir?.trim() || defaultConnectorDataDir();
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	const discovery = await readLocalAdminDiscovery(dataDir);
	if (!discovery) throw new ConnectorConnectionError("not-running", `Connector discovery file not found in ${dataDir}`);
	let adminMesh;
	let status;
	let tunnel;
	let issued;
	try {
		adminMesh = await Mesh.connect(new Router(discovery.router_url), {
			token: discovery.admin_token,
			...options.peerId ? { peerId: `${options.peerId}-admin` } : {},
			retry: false,
			reconnect: { enabled: false },
			...options.logger ? { logger: options.logger } : {}
		});
		status = await adminMesh.unary(LOCAL_ADMIN_SERVICE, "status", {}, { timeoutMs });
		tunnel = await adminMesh.unary(LOCAL_ADMIN_SERVICE, "open_local_tunnel", {
			scopes: [...BUSINESS_SCOPES],
			ttl_seconds: 300,
			principal: "dsh-agent-bridge"
		}, { timeoutMs });
		issued = await adminMesh.unary(LOCAL_ADMIN_SERVICE, "issue_local_token", {
			scopes: [...BUSINESS_SCOPES],
			ttl_seconds: LOCAL_TOKEN_TTL_SECONDS,
			principal: "dsh-agent-bridge"
		}, { timeoutMs });
	} catch (error) {
		throw new ConnectorConnectionError("unreachable", `Failed to connect to local Connector at ${discovery.router_url}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
	} finally {
		await adminMesh?.close().catch(() => void 0);
	}
	const instanceId = tunnel.device_id;
	if (!instanceId) throw new ConnectorConnectionError("unreachable", "Connector did not report a live instance device_id");
	const routerUrl = issued.router_url || discovery.router_url;
	let businessMesh;
	try {
		businessMesh = await Mesh.connect(new Router(routerUrl), {
			token: issued.token,
			...options.peerId ? { peerId: options.peerId } : {},
			retry: false,
			reconnect: { enabled: false },
			...options.logger ? { logger: options.logger } : {}
		});
	} catch (error) {
		await businessMesh?.close().catch(() => void 0);
		throw new ConnectorConnectionError("unreachable", `Failed to open Connector business mesh at ${routerUrl}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
	}
	return new ConnectorConnectionImpl(dataDir, routerUrl, instanceId, status.connector_version ?? discovery.connector_version, businessMesh, timeoutMs);
}
/**
* Ensure the requested agent exists, is installed, is enabled (unless `autoEnable: false`),
* and reaches `running` state before opening sessions against it.
*/
async function ensureAgentReady(conn, agentId, options = {}) {
	const autoEnable = options.autoEnable ?? true;
	const timeoutMs = options.timeoutMs ?? DEFAULT_READY_TIMEOUT_MS;
	const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
	const findAgent = (agents) => agents.find((agent) => agent.agentId === agentId);
	let agents = await conn.listAgents();
	let agent = findAgent(agents);
	if (!agent) {
		const available = agents.filter((item) => item.installed || item.enabled).map((item) => item.agentId);
		throw new ConnectorConnectionError("agent-not-found", `Connector 中未找到 Agent "${agentId}"${available.length > 0 ? `（可用 Agent：${available.join("、")}）` : ""}。`);
	}
	if (!agent.installed && agent.kind === "builtin") throw new ConnectorConnectionError("agent-not-installed", `Agent "${agent.name}" (${agentId}) 尚未安装在本机。`);
	if (!agent.enabled) {
		if (!autoEnable) throw new ConnectorConnectionError("agent-disabled", `Agent "${agent.name}" (${agentId}) 当前已禁用。`);
		agent = await conn.enableAgent(agentId);
	}
	const deadline = Date.now() + timeoutMs;
	while (agent.status !== "running") {
		if (agent.status === "error") throw new ConnectorConnectionError("agent-error", agent.lastError || `Agent "${agent.name}" (${agentId}) 启动失败。`);
		if (!agent.enabled) throw new ConnectorConnectionError("agent-disabled", `Agent "${agent.name}" (${agentId}) 已被禁用。`);
		if (Date.now() >= deadline) throw new ConnectorConnectionError("agent-error", `等待 Agent "${agent.name}" (${agentId}) 就绪超时（当前状态：${agent.status}）。`);
		options.signal?.throwIfAborted();
		await setTimeout(pollMs, void 0, options.signal ? { signal: options.signal } : void 0);
		agents = await conn.listAgents();
		agent = findAgent(agents);
		if (!agent) throw new ConnectorConnectionError("agent-not-found", `Agent "${agentId}" 已从 Connector 中移除。`);
	}
	return agent;
}
export { AAP_MESHCALL_SESSIONS_SERVICE as A, applicationKind as C, parseApplication as D, orderedInstances as E, AapError as F, cap as I, isCapabilityAvailable as L, createAapMeshServices as M, dispatchStream as N, supportsBackgroundVersion as O, dispatchUnary as P, applicationId as S, isBareElectronApplication as T, CONTRACT_VERSION as _, mapAgentInfo as a, parseInfo as b, writeRecord as c, endpointsDirectory as d, launchInfoPath as f, routerAuthPath as g, routerAuthDirectory as h, ensureAgentReady as i, connectMeshCall as j, AAP_MESHCALL_AGENTS_SERVICE as k, defaultConnectorDataDir as l, logsDirectory as m, SharedMeshCallRpc as n, processAlive as o, launcherPath as p, connectConnector as r, readRecords as s, ConnectorConnectionError as t, defaultHome as u, PROTOCOL as v, applicationSupportsBackground as w, APPLICATION_KINDS as x, RPC_SERVICE as y };

//# sourceMappingURL=connector-client-DO_LIxW7.js.map