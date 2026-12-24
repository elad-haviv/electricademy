import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // after a local build, the standalone output holds copies of some test files
  test: { exclude: [...configDefaults.exclude, ".next/**"] },
  resolve: {
    alias: {
      // server-only throws outside a React Server Component bundle; unit tests import server modules directly
      "server-only": path.join(import.meta.dirname, "test/server-only.ts"),
      "@": path.join(import.meta.dirname, "src"),
    },
  },
});
