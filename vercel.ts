import { routes, type VercelConfig } from "@vercel/config/v1";
import { REVALIDATE_CACHE_CONTROL, SECURITY } from "./src/ui/security-headers.ts";

export const config: VercelConfig = {
  framework: "vite",
  installCommand: "pnpm install --frozen-lockfile",
  buildCommand: "pnpm build",
  outputDirectory: "dist",
  ignoreCommand: "bash scripts/vercel-ignore.sh",
  cleanUrls: true,
  headers: [
    routes.header("/(.*)", [...SECURITY]),
    routes.cacheControl("/assets/(.*)", { public: true, maxAge: "1 year", immutable: true }),
    routes.header("/", [{ key: "Cache-Control", value: REVALIDATE_CACHE_CONTROL }]),
    routes.header("/index.html", [{ key: "Cache-Control", value: REVALIDATE_CACHE_CONTROL }]),
  ],
};
