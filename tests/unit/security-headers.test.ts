import { describe, expect, it } from "vitest";
import { buildCsp, CSP, SECURITY } from "../../src/ui/security-headers.ts";

describe("security headers", () => {
  it("has every required header", () => {
    const keys = SECURITY.map((h) => h.key);
    expect(keys).toEqual([
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
      "X-Frame-Options",
    ]);
  });

  it("has no unsafe-eval and no wildcard in the CSP", () => {
    expect(CSP).not.toContain("unsafe-eval");
    expect(CSP).not.toContain("*");
    expect(buildCsp("https://abc.public.blob.vercel-storage.com")).not.toContain("*");
  });

  it("omits the blob origin when empty and includes it exactly otherwise", () => {
    expect(buildCsp("")).toContain("img-src 'self' data:;");
    expect(buildCsp("https://x.example")).toContain("img-src 'self' data: https://x.example;");
  });
});
