import { describe, expect, it } from "vitest";

import {
  appendFeedbackBoardPage,
  buildFeedbackBoardQuery,
  feedbackBoardHasMorePage,
  FEEDBACK_BOARD_PAGE_SIZE,
} from "@/lib/feedback/board-pagination";

describe("buildFeedbackBoardQuery", () => {
  it("omits params when empty", () => {
    expect(buildFeedbackBoardQuery({})).toBe("");
  });

  it("includes status, limit, and offset", () => {
    const query = buildFeedbackBoardQuery({
      status: "open",
      limit: 50,
      offset: 100,
    });
    const params = new URLSearchParams(query);
    expect(params.get("status")).toBe("open");
    expect(params.get("limit")).toBe("50");
    expect(params.get("offset")).toBe("100");
  });
});

describe("feedbackBoardHasMorePage", () => {
  it("is false when fewer than a full page", () => {
    expect(feedbackBoardHasMorePage(49)).toBe(false);
    expect(feedbackBoardHasMorePage(0)).toBe(false);
  });

  it("is true when a full page was returned", () => {
    expect(feedbackBoardHasMorePage(FEEDBACK_BOARD_PAGE_SIZE)).toBe(true);
    expect(feedbackBoardHasMorePage(100, 100)).toBe(true);
  });
});

describe("appendFeedbackBoardPage", () => {
  it("appends new ids only", () => {
    const result = appendFeedbackBoardPage(
      [{ id: "a" }, { id: "b" }],
      [{ id: "b" }, { id: "c" }],
    );
    expect(result.map((row) => row.id)).toEqual(["a", "b", "c"]);
  });
});