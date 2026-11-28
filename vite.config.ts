import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { SECURITY_HEADER_MAP } from "./src/ui/security-headers.ts";

export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  preview: { headers: { ...SECURITY_HEADER_MAP } },
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL("./src/ui", import.meta.url)),
    },
  },
});
