import { describe, expect, it } from "vitest";

import {
  formatSupportFundingBannerProgress,
  formatSupportFundingGoalLine,
  formatSupportFundingModalSummary,
  formatSupportFundingRaisedLine,
  supportFundingProgressPercent,
} from "./funding-display";

describe("supportFundingProgressPercent", () => {
  it("returns null when target is zero", () => {
    expect(supportFundingProgressPercent(340_00, 0)).toBeNull();
  });

  it("computes progress for target > 0", () => {
    expect(supportFundingProgressPercent(340_00, 600_00)).toBeCloseTo(56.666, 2);
  });

  it("caps at 100%", () => {
    expect(supportFundingProgressPercent(800_00, 600_00)).toBe(100);
  });
});

describe("support funding copy", () => {
  it("formats goal and raised lines per acceptance", () => {
    expect(
      formatSupportFundingGoalLine(600_00, "the next 6 months"),
    ).toBe("Goal: $600.00 for the next 6 months.");
    expect(formatSupportFundingRaisedLine(340_00)).toBe(
      "Raised so far: $340.00.",
    );
    expect(formatSupportFundingBannerProgress(340_00, 600_00)).toBe(
      "$340.00 of $600.00",
    );
    expect(
      formatSupportFundingModalSummary(340_00, 600_00, "the next 6 months"),
    ).toBe("$340.00 of $600.00 for the next 6 months");
  });
});