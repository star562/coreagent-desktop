/// <reference types="vite/client" />

import type { CoreAgentBridge } from "@coreagent/contracts";

declare global {
  interface Window {
    coreagent?: CoreAgentBridge;
  }
}

export {};
