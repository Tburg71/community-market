import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BatchCreateForm } from "@/components/batch/batch-create-form";

const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
}));

const locations = [
  {
    id: "loc1",
    label: "Farm stand",
    city: "Springfield",
    hoursLabel: "Sat 9–12",
    usState: "IL",
    pickupHours: [
      { day_of_week: "saturday" as const, start_time: "09:00", end_time: "12:00" },
    ],
  },
];

const twoLocations = [
  ...locations,
  {
    id: "loc2",
    label: "Downtown",
    city: "Springfield",
    hoursLabel: "Sat 10–1",
    usState: "IL",
    pickupHours: [
      { day_of_week: "saturday" as const, start_time: "10:00", end_time: "13:00" },
    ],
  },
];

const foodReadyProduct = {
  id: "prod_food",
  name: "Eggs",
  grouping: "food" as const,
  foodFulfillmentKind: "ready_now" as const,
  defaultBatchQuantity: 12,
};

afterEach(() => {
  cleanup();
  push.mockClear();
  refresh.mockClear();
  vi.unstubAllGlobals();
});

describe("BatchCreateForm food fulfillment", () => {
  it("shows fulfillment style instead of batch mode for food", () => {
    render(
      <BatchCreateForm
        products={[foodReadyProduct]}
        locations={locations}
        initialProductId="prod_food"
      />,
    );

    expect(screen.getByText("Fulfillment style")).toBeTruthy();
    expect(screen.queryByText("Batch mode")).toBeNull();
    expect(screen.getByLabelText(/Ready now/i)).toBeTruthy();
  });

  it("presets ready-now quantity from default_batch_quantity", async () => {
    render(
      <BatchCreateForm
        products={[foodReadyProduct]}
        locations={locations}
        initialProductId="prod_food"
      />,
    );

    const qty = screen.getByLabelText(/Quantity/) as HTMLInputElement;
    await waitFor(() => {
      expect(qty.value).toBe("12");
    });
  });

  it("submits roving ready-now create to multi API even when Advanced is collapsed", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ creationEventId: "evt_roving" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <BatchCreateForm
        products={[foodReadyProduct]}
        locations={twoLocations}
        initialProductId="prod_food"
        initialAdvanced
      />,
    );

    const qty = screen.getByLabelText(/Quantity/) as HTMLInputElement;
    await waitFor(() => {
      expect(qty.value).toBe("12");
    });

    const pickupDateInput = screen.getByLabelText(/Pickup date/) as HTMLInputElement;
    fireEvent.change(pickupDateInput, { target: { value: "2027-06-26" } });

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /Shared capacity across multiple locations/i,
      }),
    );

    const form = screen
      .getByRole("button", { name: /Create batch/i })
      .closest("form");
    expect(form).toBeTruthy();
    fireEvent.submit(form!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/batches/multi");
    const body = JSON.parse(String(init.body)) as {
      capacitySharing: boolean;
      locationIds: string[];
    };
    expect(body.capacitySharing).toBe(true);
    expect(body.locationIds.length).toBeGreaterThanOrEqual(2);
    expect(push).toHaveBeenCalledWith(
      "/producer/batches/group/evt_roving?created=1",
    );
  });

  it("submits Case 3 ready-now create with listing close to single-batch API", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ batch: { id: "batch_case3" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <BatchCreateForm
        products={[foodReadyProduct]}
        locations={locations}
        initialProductId="prod_food"
      />,
    );

    const qty = screen.getByLabelText(/Quantity/) as HTMLInputElement;
    await waitFor(() => {
      expect(qty.value).toBe("12");
    });

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /Buyers choose pickup day/i,
      }),
    );

    expect(screen.getByLabelText(/Listing closes/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Create batch/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/batches");
    const body = JSON.parse(String(init.body)) as {
      memberPicksHandoffDate?: boolean;
      closePattern: string;
      pickupDate?: string;
    };
    expect(body.memberPicksHandoffDate).toBe(true);
    expect(body.closePattern).toBe("60d_after_open");
    expect(body.pickupDate).toBeUndefined();
    expect(push).toHaveBeenCalledWith(
      "/producer/batches/batch_case3?created=1",
    );
  });

  it("keeps livestock batch mode radio", () => {
    render(
      <BatchCreateForm
        products={[
          {
            id: "prod_ls",
            name: "Goat",
            grouping: "livestock",
            foodFulfillmentKind: null,
            defaultBatchQuantity: null,
          },
        ]}
        locations={locations}
        initialProductId="prod_ls"
      />,
    );

    expect(screen.getByText("Batch mode")).toBeTruthy();
    expect(screen.queryByText("Fulfillment style")).toBeNull();
  });
});