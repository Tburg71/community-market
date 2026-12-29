import { describe, expect, it } from "vitest";

import { isRemovedPerson, removedPersonEmail } from "./constants";
import { personHasRole } from "./roles";

describe("personHasRole", () => {
  it("detects founder role", () => {
    expect(personHasRole([{ role: "founder" }, { role: "member" }], "founder")).toBe(
      true,
    );
  });
});

describe("removed person markers", () => {
  it("uses stable removed email", () => {
    const email = removedPersonEmail("cm123");
    expect(isRemovedPerson({ email })).toBe(true);
    expect(isRemovedPerson({ email: "live@example.com" })).toBe(false);
  });
});