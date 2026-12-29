import { describe, expect, it, vi } from "vitest";

import {
  isBrowserOffline,
  isConnectivityError,
  shouldShowOfflineShell,
} from "./offline-error";

describe("offline-error", () => {
  it("detects browser offline", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(isBrowserOffline()).toBe(true);
    vi.stubGlobal("navigator", { onLine: true });
    expect(isBrowserOffline()).toBe(false);
    vi.unstubAllGlobals();
  });

  it("shows offline shell when offline regardless of error", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(shouldShowOfflineShell()).toBe(true);
    vi.unstubAllGlobals();
  });

  it("detects connectivity-shaped errors", () => {
    const error = new Error(
      "Can't reach database server at `neon.example.com:5432`",
    );
    error.name = "PrismaClientKnownRequestError";
    expect(isConnectivityError(error)).toBe(true);
  });

  it("does not show offline shell when online", () => {
    vi.stubGlobal("navigator", { onLine: true });
    expect(shouldShowOfflineShell()).toBe(false);
    vi.unstubAllGlobals();
  });
});