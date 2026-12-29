import { describe, expect, it } from "vitest";

import { getFocusableElements, trapTabKey } from "./focus-trap";

describe("focus-trap", () => {
  it("lists focusable controls inside a container", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <button type="button" id="a">A</button>
      <button type="button" disabled id="b">B</button>
      <a href="/x" id="c">C</a>
    `;
    const ids = getFocusableElements(root).map((el) => el.id);
    expect(ids).toEqual(["a", "c"]);
  });

  it("wraps Tab from last to first focusable", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <button type="button" id="first">First</button>
      <button type="button" id="last">Last</button>
    `;
    document.body.appendChild(root);
    const last = root.querySelector<HTMLButtonElement>("#last")!;
    const first = root.querySelector<HTMLButtonElement>("#first")!;
    last.focus();

    const event = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    trapTabKey(event, root);

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    root.remove();
  });
});