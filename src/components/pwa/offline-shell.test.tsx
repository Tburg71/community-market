import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OfflineShell } from "./offline-shell";

describe("OfflineShell", () => {
  it("calls onRetry when Try again is clicked", () => {
    const onRetry = vi.fn();
    render(<OfflineShell onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});