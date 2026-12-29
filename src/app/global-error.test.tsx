import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import GlobalError from "./global-error";

describe("GlobalError", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows offline shell when navigator reports offline", () => {
    vi.stubGlobal("navigator", { onLine: false });
    const { container } = render(
      <GlobalError
        error={new Error("failed")}
        reset={() => undefined}
      />,
    );
    expect(screen.getByRole("heading", { name: "You're offline" })).toBeDefined();
    expect(container.textContent).toContain("not available while offline");
  });
});