export type ExitCoordinatorState =
  | "idle"
  | "confirming"
  | "shutting-down"
  | "ready";

export interface ExitCoordinatorOptions {
  bypassConfirmation?: boolean;
  confirm: () => Promise<boolean>;
  shutdown: () => Promise<void>;
  quit: () => void;
  onShutdownError?: (error: unknown) => void;
}

/**
 * Serializes every user-initiated exit path. The Electron process may only
 * leave after Runtime shutdown settles, and only one native confirmation can
 * be visible at a time.
 */
export class ExitCoordinator {
  private state: ExitCoordinatorState = "idle";
  private readonly bypassConfirmation: boolean;
  private readonly confirm: () => Promise<boolean>;
  private readonly shutdown: () => Promise<void>;
  private readonly quit: () => void;
  private readonly onShutdownError?: (error: unknown) => void;

  constructor(options: ExitCoordinatorOptions) {
    this.bypassConfirmation = options.bypassConfirmation ?? false;
    this.confirm = options.confirm;
    this.shutdown = options.shutdown;
    this.quit = options.quit;
    this.onShutdownError = options.onShutdownError;
  }

  getState(): ExitCoordinatorState {
    return this.state;
  }

  shouldIntercept(): boolean {
    return this.state !== "ready";
  }

  async requestExit(): Promise<void> {
    if (this.state !== "idle") return;

    if (!this.bypassConfirmation) {
      this.state = "confirming";
      let approved = false;
      try {
        approved = await this.confirm();
      } catch (error) {
        this.onShutdownError?.(error);
        this.state = "idle";
        return;
      }
      if (!approved) {
        this.state = "idle";
        return;
      }
    }

    this.state = "shutting-down";
    try {
      await this.shutdown();
    } catch (error) {
      this.onShutdownError?.(error);
    } finally {
      this.state = "ready";
      this.quit();
    }
  }
}
