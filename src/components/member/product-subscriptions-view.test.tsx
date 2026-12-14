import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProductSubscriptionsView } from "@/components/member/product-subscriptions-view";

const fetchMock = vi.fn();

vi.mock("next/link", () => ({
  default: function MockLink({
    children,
    href,
  }: {
    children: ReactNode;
    href: string;
  }) {
    return <a href={href}>{children}</a>;
  },
}));

describe("ProductSubscriptionsView", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("lists subscriptions from GET /api/settings/subscriptions (UC-B-22)", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        subscriptions: [
          {
            id: "sub_1",
            productId: "prod_1",
            productName: "Goat milk",
            status: "active",
            createdAt: "2026-01-15T00:00:00.000Z",
          },
        ],
      }),
    } as Response);

    render(<ProductSubscriptionsView />);

    expect(await screen.findByRole("link", { name: "Goat milk" })).toHaveAttribute(
      "href",
      "/p/prod_1",
    );
  });

  it("unsubscribes via DELETE /api/settings/subscriptions/{id} (UC-B-23)", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          subscriptions: [
            {
              id: "sub_1",
              productId: "prod_1",
              productName: "Goat milk",
              status: "active",
              createdAt: "2026-01-15T00:00:00.000Z",
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({ ok: true } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ subscriptions: [] }),
      } as Response);

    render(<ProductSubscriptionsView />);

    await screen.findByRole("link", { name: "Goat milk" });
    fireEvent.click(
      screen.getByRole("button", { name: "Unsubscribe from Goat milk" }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/settings/subscriptions/sub_1",
        { method: "DELETE" },
      );
    });

    expect(
      await screen.findByText(/No products on your Notify me list yet/i),
    ).toBeInTheDocument();
  });
});