// Opt-in startup timing. Enabled only with CORECONA_STARTUP_TRACE=1 so
// production logs stay quiet. Timestamps are process-relative so traces from
// the main process and the runtime-supervisor line up on the same clock.
const enabled = process.env.CORECONA_STARTUP_TRACE === "1";

export function traceEnabled(): boolean {
  return enabled;
}

function elapsedMs(): string {
  return (process.uptime() * 1000).toFixed(1);
}

export function startupTrace(
  event: string,
  detail: Record<string, unknown> = {},
): void {
  if (!enabled) return;
  const keys = Object.keys(detail);
  const suffix = keys.length === 0 ? "" : ` ${JSON.stringify(detail)}`;
  console.error(`[startup-trace +${elapsedMs()}ms] ${event}${suffix}`);
}

export function traceSync<T>(event: string, action: () => T): T {
  if (!enabled) return action();
  const start = performance.now();
  try {
    const result = action();
    startupTrace(event, { ms: Number((performance.now() - start).toFixed(1)) });
    return result;
  } catch (error) {
    startupTrace(`${event}:failed`, {
      ms: Number((performance.now() - start).toFixed(1)),
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function traceAsync<T>(
  event: string,
  action: () => Promise<T>,
): Promise<T> {
  if (!enabled) return action();
  const start = performance.now();
  try {
    const result = await action();
    startupTrace(event, { ms: Number((performance.now() - start).toFixed(1)) });
    return result;
  } catch (error) {
    startupTrace(`${event}:failed`, {
      ms: Number((performance.now() - start).toFixed(1)),
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
