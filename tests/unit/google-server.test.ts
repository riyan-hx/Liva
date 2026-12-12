// @vitest-environment node
import { beforeAll, expect, test, vi } from "vitest";

let srv: typeof import("@/lib/google/server");
beforeAll(async () => {
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-secret");
  vi.resetModules();
  srv = await import("@/lib/google/server");
});

test("refresh tokens are encrypted and tamper-proof", () => {
  const sealed = srv.seal("1//refresh-token");
  expect(sealed).not.toContain("refresh-token");
  expect(srv.unseal(sealed)).toBe("1//refresh-token");
  const parts = sealed.split(".");
  parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("A") ? "BB" : "AA");
  expect(srv.unseal(parts.join("."))).toBeNull();
  expect(srv.unseal("garbage")).toBeNull();
});

test("Google may only send the code back to our own return page", () => {
  const req = new Request("http://localhost:3000/api/google/connect", {
    headers: { host: "localhost:3000" },
  });
  expect(srv.validReturnUrl(req, "http://localhost:3000/oauth/google")).toBe(true);
  expect(srv.validReturnUrl(req, "https://evil.example/oauth/google")).toBe(false);
  expect(srv.validReturnUrl(req, "http://localhost:3000/other")).toBe(false);
  expect(srv.validReturnUrl(req, 42)).toBe(false);
});
