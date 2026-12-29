import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppError from "./error";

describe("AppError", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows offline shell when offline and SSR failed with DB error", () => {
    vi.stubGlobal("navigator", { onLine: false });
    const error = new Error(
      "Can't reach database server at `neon.example.com:5432`",
    );
    error.name = "PrismaClientKnownRequestError";
    render(<AppError error={error} reset={() => undefined} />);
    expect(screen.getByRole("heading", { name: "You're offline" })).toBeDefined();
  });
});