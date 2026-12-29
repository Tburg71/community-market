import { describe, expect, it } from "vitest";

import { flattenApiFieldErrors, parseApiValidationErrors } from "./api-field-errors";

describe("parseApiValidationErrors", () => {
  it("maps field errors and omits generic form error", () => {
    const { formError, fieldErrors } = parseApiValidationErrors({
      error: "Validation failed",
      details: {
        fieldErrors: {
          reason: ["Reason must be at least 3 characters"],
        },
      },
    });
    expect(formError).toBeNull();
    expect(fieldErrors.reason).toBe("Reason must be at least 3 characters");
  });

  it("uses top-level error when no field errors", () => {
    const { formError, fieldErrors } = parseApiValidationErrors({
      error: "Forbidden",
    });
    expect(formError).toBe("Forbidden");
    expect(fieldErrors).toEqual({});
  });
});

describe("flattenApiFieldErrors", () => {
  it("keeps first message per field", () => {
    expect(
      flattenApiFieldErrors({
        fieldErrors: {
          a: ["First", "Second"],
          b: [],
        },
      }),
    ).toEqual({ a: "First" });
  });
});