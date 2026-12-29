import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminUsersMainContent } from "@/components/admin/admin-users-main-content";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

afterEach(() => {
  cleanup();
});

describe("AdminUsersMainContent", () => {
  it("renders producer requests before the user directory search", () => {
    render(
      <AdminUsersMainContent
        userList={{ users: [], nextCursor: null, totalCount: 0 }}
        applications={[]}
        search=""
        filter="all"
        status="active"
      />,
    );

    const producerHeading = screen.getByRole("heading", {
      name: /producer requests/i,
    });
    const directorySearch = screen.getByPlaceholderText(/name, email, phone/i);

    const producerIsBeforeDirectory =
      (producerHeading.compareDocumentPosition(directorySearch) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
      0;

    expect(producerIsBeforeDirectory).toBe(true);
  });
});