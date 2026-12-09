import { describe, expect, it, vi } from "vitest";
import { ExitCoordinator } from "../apps/desktop/electron/exit-coordinator.js";

describe("exit coordinator", () => {
  it("keeps the app open when the user cancels", async () => {
    const shutdown = vi.fn(async () => undefined);
    const quit = vi.fn();
    const coordinator = new ExitCoordinator({
      confirm: async () => false,
      shutdown,
      quit,
    });

    await coordinator.requestExit();

    expect(coordinator.getState()).toBe("idle");
    expect(coordinator.shouldIntercept()).toBe(true);
    expect(shutdown).not.toHaveBeenCalled();
    expect(quit).not.toHaveBeenCalled();
  });

  it("shuts down once before allowing the process to quit", async () => {
    let finishShutdown: (() => void) | undefined;
    let approveConfirmation: ((value: boolean) => void) | undefined;
    const confirm = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          approveConfirmation = resolve;
        }),
    );
    const shutdown = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishShutdown = resolve;
        }),
    );
    const quit = vi.fn();
    const coordinator = new ExitCoordinator({
      confirm,
      shutdown,
      quit,
    });

    const first = coordinator.requestExit();
    const duplicate = coordinator.requestExit();
    expect(coordinator.getState()).toBe("confirming");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(shutdown).not.toHaveBeenCalled();

    approveConfirmation?.(true);
    await Promise.resolve();
    await Promise.resolve();

    expect(coordinator.getState()).toBe("shutting-down");
    expect(shutdown).toHaveBeenCalledTimes(1);
    expect(quit).not.toHaveBeenCalled();

    finishShutdown?.();
    await Promise.all([first, duplicate]);

    expect(coordinator.getState()).toBe("ready");
    expect(coordinator.shouldIntercept()).toBe(false);
    expect(quit).toHaveBeenCalledTimes(1);
  });

  it("shows one confirmation for concurrent window and app exits", async () => {
    const confirm = vi.fn(async () => false);
    const coordinator = new ExitCoordinator({
      confirm,
      shutdown: async () => undefined,
      quit: () => undefined,
    });

    await Promise.all([coordinator.requestExit(), coordinator.requestExit()]);

    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("skips the prompt for automated runs but still shuts down", async () => {
    const confirm = vi.fn(async () => true);
    const shutdown = vi.fn(async () => undefined);
    const quit = vi.fn();
    const coordinator = new ExitCoordinator({
      bypassConfirmation: true,
      confirm,
      shutdown,
      quit,
    });

    await coordinator.requestExit();

    expect(confirm).not.toHaveBeenCalled();
    expect(shutdown).toHaveBeenCalledTimes(1);
    expect(quit).toHaveBeenCalledTimes(1);
  });
});
