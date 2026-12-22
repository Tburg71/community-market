import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useModalA11y } from "./use-modal-a11y";

afterEach(() => {
  cleanup();
});

function RatingLikeModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const panelRef = useModalA11y({ open, onClose });
  const [feedback, setFeedback] = useState("");

  if (!open) {
    return null;
  }

  return (
    <div ref={panelRef} role="dialog" aria-modal="true">
      <button type="button" aria-label="Close">
        Close
      </button>
      <textarea
        aria-label="Private feedback"
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
      />
    </div>
  );
}

function UnstableOnCloseHost() {
  const [open, setOpen] = useState(true);
  // New function identity every render (same pattern as inline onClose in consumers).
  const onClose = () => setOpen(false);

  return <RatingLikeModal open={open} onClose={onClose} />;
}

describe("useModalA11y", () => {
  it("does not refocus the first control when open state updates inside the modal", () => {
    render(<UnstableOnCloseHost />);

    const textarea = screen.getByLabelText("Private feedback");
    textarea.focus();
    expect(document.activeElement).toBe(textarea);

    fireEvent.change(textarea, { target: { value: "hello" } });

    expect(document.activeElement).toBe(textarea);
  });

  it("calls the latest onClose when Escape is pressed", () => {
    const onClose = vi.fn();
    render(<RatingLikeModal open onClose={onClose} />);

    fireEvent.keyDown(window, { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("initially focuses the first focusable element when opened", () => {
    render(<RatingLikeModal open onClose={() => {}} />);

    expect(document.activeElement).toBe(screen.getByLabelText("Close"));
  });
});