import { E as orderedInstances, F as AapError, _ as CONTRACT_VERSION, b as parseInfo, i as ensureAgentReady, j as connectMeshCall, n as SharedMeshCallRpc, o as processAlive, r as connectConnector, s as readRecords, t as ConnectorConnectionError, u as defaultHome, v as PROTOCOL, y as RPC_SERVICE } from "./connector-client-DO_LIxW7.js";
import { Mesh, Router } from "meshcall";
// src/client.ts
var DshBridgeError = class extends Error {
	code;
	/** Instances tried, in order, for `unreachable`. */
	failures;
	constructor(code, message, failures = [], options) {
		super(message, options);
		this.code = code;
		this.name = "DshBridgeError";
		this.failures = failures;
	}
};
/** Endpoint records of running DSH processes that loaded the plugin, newest first. Records of other contract versions are skipped. */
async function listInstances(options = {}) {
	return (await readRecords(options.home ?? defaultHome())).map((stored) => stored.record).filter((record) => processAlive(record.pid));
}
const DEFAULT_TIMEOUT_MS = 5e3;
function describe(error) {
	return error instanceof Error ? error.message : String(error);
}
/**
* A raw ACP call as an ACP SDK stream. A send after the connection ended rejects, which ends the
* SDK connection and fails its pending requests instead of leaving them waiting.
*/
function acpStream(call) {
	const output = call[Symbol.asyncIterator]();
	return {
		readable: new ReadableStream({
			async pull(controller) {
				let next;
				try {
					next = await output.next();
				} catch (error) {
					controller.error(error);
					return;
				}
				if (next.done) controller.close();
				else controller.enqueue(next.value);
			},
			async cancel() {
				await call.cancel().catch(() => void 0);
			}
		}),
		writable: new WritableStream({
			async write(message) {
				await call.send(message);
			},
			async close() {
				await call.closeSend();
			},
			async abort() {
				await call.cancel().catch(() => void 0);
			}
		})
	};
}
var Connection = class {
	record;
	info;
	mesh;
	timeoutMs;
	constructor(record, info, mesh, timeoutMs) {
		this.record = record;
		this.info = info;
		this.mesh = mesh;
		this.timeoutMs = timeoutMs;
	}
	async fetchInfo() {
		return requireInfo(this.record, await this.mesh.unary(RPC_SERVICE, "info", {}, {
			instance: this.record.instance_id,
			timeoutMs: this.timeoutMs
		}));
	}
	openAcpCall() {
		return this.mesh.duplex(RPC_SERVICE, "connect", {}, { instance: this.record.instance_id });
	}
	openAcpStream() {
		return acpStream(this.openAcpCall());
	}
	openAapClient() {
		return connectMeshCall(new SharedMeshCallRpc(this.mesh), { instance: this.record.instance_id });
	}
	async close() {
		await this.mesh.close();
	}
};
function requireInfo(record, value) {
	const info = parseInfo(value);
	if (!info) throw new Error(`Instance ${record.instance_id} answered info outside ${PROTOCOL} contract version 1.`);
	return info;
}
/**
* Connect to a running DSH via its local MeshCall Router: the newest instance first,
* then older ones when it does not answer or its identity does not match its record.
*/
async function connectDsh(options = {}) {
	const candidates = await listInstances(options);
	const records = (options.application ? orderedInstances(candidates, options.application, options.strictApplication) : candidates).filter((record) => options.instance === void 0 || record.instance_id.startsWith(options.instance)).filter((record) => options.profileDirectory === void 0 || record.profile_directory === options.profileDirectory);
	if (!records.length) throw new DshBridgeError("no-instance", options.instance === void 0 ? "No running DSH has loaded @agents-anywhere/dsh-agent-bridge." : `No running DSH instance matches ${options.instance}.`);
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	const failures = [];
	for (const record of records) {
		let mesh;
		try {
			mesh = await Mesh.connect(new Router(record.router_url), {
				token: record.token,
				...options.peerId ? { peerId: options.peerId } : {},
				retry: false,
				reconnect: { enabled: false },
				...options.logger ? { logger: options.logger } : {}
			});
			const raw = await mesh.unary(RPC_SERVICE, "info", {}, {
				instance: record.instance_id,
				timeoutMs
			});
			const info = parseInfo(raw);
			if (!info || info.pid !== record.pid || info.aap?.instanceId !== record.instance_id) {
				failures.push({
					instanceId: record.instance_id,
					reason: "mismatched"
				});
				await mesh.close().catch(() => void 0);
				continue;
			}
			return new Connection(record, info, mesh, timeoutMs);
		} catch (error) {
			failures.push({
				instanceId: record.instance_id,
				reason: "error",
				error
			});
			await mesh?.close().catch(() => void 0);
		}
	}
	throw new DshBridgeError("unreachable", `No running DSH could be used (${failures.map((failure) => `${failure.instanceId}: ${failure.reason === "mismatched" ? "endpoint identity did not match its record" : describe(failure.error)}`).join("; ")}).`, failures, { cause: failures.at(-1)?.error });
}
export { AapError, CONTRACT_VERSION, ConnectorConnectionError, DshBridgeError, PROTOCOL, RPC_SERVICE, acpStream, connectConnector, connectDsh, defaultHome, ensureAgentReady, listInstances };

//# sourceMappingURL=client.js.map