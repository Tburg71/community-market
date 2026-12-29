import { describe, expect, it, vi } from "vitest";

import { shouldRegisterServiceWorker } from "./should-register-sw";

describe("shouldRegisterServiceWorker", () => {
  it("registers in production", () => {
    expect(shouldRegisterServiceWorker("production")).toBe(true);
  });

  it("does not register in test", () => {
    expect(shouldRegisterServiceWorker("test")).toBe(false);
  });

  it("registers on localhost in development", () => {
    vi.stubGlobal("window", { location: { hostname: "localhost" } });
    expect(shouldRegisterServiceWorker("development")).toBe(true);
    vi.unstubAllGlobals();
  });

  it("does not register in development on non-local hosts", () => {
    vi.stubGlobal("window", { location: { hostname: "dev.example.com" } });
    expect(shouldRegisterServiceWorker("development")).toBe(false);
    vi.unstubAllGlobals();
  });
});