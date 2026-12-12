import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ServiceWorkerRegister } from "./service-worker-register";

describe("ServiceWorkerRegister", () => {
  const register = vi.fn(() => Promise.resolve({} as ServiceWorkerRegistration));

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    Object.defineProperty(global.navigator, "serviceWorker", {
      configurable: true,
      value: { register },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("registers the app service worker in production", async () => {
    render(<ServiceWorkerRegister />);
    await vi.waitFor(() => {
      expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
    });
  });

  it("skips registration in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    render(<ServiceWorkerRegister />);
    expect(register).not.toHaveBeenCalled();
  });
});