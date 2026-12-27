import { defineConfig } from "vitest/config";

// Only the project's own regression suite runs here. Capture homes, packaged
// trees and vendored dependencies under .tmp / dist-packages / node_modules
// ship their own *.test.* files which must never be collected.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      ".tmp/**",
      "dist-packages/**",
      "plugins/*/node_modules/**",
    ],
  },
});
