import { BLOB_ORIGIN } from "./assets/blob-origin.ts";

// Single source of the header policy. Used by vercel.ts, vite preview and the deployed e2e test.
// Must stay free of DOM and Svelte imports so vercel.ts can load it.

export type SecurityHeader = { readonly key: string; readonly value: string };

export function buildCsp(blobOrigin: string): string {
  const imgSrc = ["'self'", "data:", ...(blobOrigin === "" ? [] : [blobOrigin])].join(" ");
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'", // glitch engine inline transforms only
    `img-src ${imgSrc}`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export const CSP = buildCsp(BLOB_ORIGIN);

export const SECURITY: readonly SecurityHeader[] = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Frame-Options", value: "DENY" },
];

export const REVALIDATE_CACHE_CONTROL = "public, max-age=0, must-revalidate";

/** Header map for vite preview. */
export const SECURITY_HEADER_MAP: Readonly<Record<string, string>> = Object.fromEntries(
  SECURITY.map((h) => [h.key, h.value]),
);
