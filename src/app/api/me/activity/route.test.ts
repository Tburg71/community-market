import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/session-auth", () => ({
  requireSession: vi.fn(),
}));

vi.mock("@/lib/activity/member-activity-service", () => ({
  loadMemberActivity: vi.fn(),
}));

import { requireSession } from "@/lib/api/session-auth";
import { loadMemberActivity } from "@/lib/activity/member-activity-service";

import { GET } from "./route";

const emptyActivity = {
  orders: { active: [], past: [] },
  bids: { active: [], past: [] },
  queue: { active: [], past: [] },
};

/**
 * CMC-118 / list-ui-pagination-archive-audit: `GET /api/me/activity` loads the full
 * member history (no `limit`/`cursor`). `docs/ui.md` M8 does not require pagination yet.
 * TODO(spec): add limit+cursor on this route once design/ui approve continuation UX.
 */
describe("GET /api/me/activity list contract (unbounded)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireSession).mockResolvedValue({
      ok: true,
      userId: "member_1",
    } as never);
    vi.mocked(loadMemberActivity).mockResolvedValue(emptyActivity);
  });

  it("returns full activity payload without reading pagination query params", async () => {
    const response = await GET(
      new Request(
        "https://example.test/api/me/activity?limit=10&cursor=ignored",
      ),
    );

    expect(response.status).toBe(200);
    expect(loadMemberActivity).toHaveBeenCalledTimes(1);
    expect(loadMemberActivity).toHaveBeenCalledWith("member_1");
    const body = (await response.json()) as { activity: typeof emptyActivity };
    expect(body.activity).toEqual(emptyActivity);
  });

  it("requires a member session", async () => {
    vi.mocked(requireSession).mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
      }),
    } as never);

    const response = await GET(new Request("https://example.test/api/me/activity"));

    expect(response.status).toBe(401);
    expect(loadMemberActivity).not.toHaveBeenCalled();
  });
});