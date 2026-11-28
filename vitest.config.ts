import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { $lib: fileURLToPath(new URL("./src/ui", import.meta.url)) };

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/engine/**"],
      thresholds: { lines: 85 },
    },
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts", "src/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        resolve: { alias },
        test: {
          name: "content",
          include: ["tests/content/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        resolve: { alias },
        test: {
          name: "sim",
          include: ["tests/sim/**/*.test.ts"],
          environment: "node",
          testTimeout: 600_000,
          hookTimeout: 600_000,
        },
      },
    ],
  },
});
