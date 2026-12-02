import { describe, expect, it } from "vitest";

import { boardSlotState } from "@/lib/bookmyturf";

const now = new Date("2026-12-01T10:00:00Z").getTime();
const slot = (start: string, end: string, available = true, price: number | null = 800) => ({
  slot_start: start,
  slot_end: end,
  price,
  is_available: available,
});
const booking = (overrides: Record<string, unknown> = {}) => ({
  court_id: "c1",
  start_at: "2026-12-01T12:00:00Z",
  end_at: "2026-12-01T13:00:00Z",
  status: "confirmed" as const,
  source: "online" as const,
  notes: null,
  playerName: "Rahul",
  ...overrides,
});
const future = slot("2026-12-01T12:00:00Z", "2026-12-01T13:00:00Z");

describe("boardSlotState", () => {
  it("shows the price on an open future slot", () => {
    expect(boardSlotState(future, [], now)).toMatchObject({ state: "open", label: "₹800" });
  });

  it("flags a future slot with no price rule", () => {
    expect(
      boardSlotState(slot(future.slot_start, future.slot_end, true, null), [], now).label,
    ).toBe("No price");
  });

  it("marks an online booking with the player name", () => {
    expect(boardSlotState(future, [booking()], now)).toMatchObject({
      state: "online",
      label: "Rahul",
    });
  });

  it("marks walk-in and blocked slots as manual", () => {
    expect(
      boardSlotState(future, [booking({ source: "walk_in", playerName: "Imran" })], now),
    ).toMatchObject({
      state: "manual",
      label: "Imran",
    });
    expect(
      boardSlotState(
        future,
        [booking({ status: "blocked", playerName: null, notes: "Maintenance" })],
        now,
      ),
    ).toMatchObject({
      state: "manual",
      label: "Maintenance",
    });
  });

  it("marks held slots as payment pending", () => {
    expect(boardSlotState(future, [booking({ status: "held" })], now)).toMatchObject({
      state: "held",
      label: "Payment pending",
    });
  });

  it("ignores cancelled bookings", () => {
    expect(boardSlotState(future, [booking({ status: "cancelled" })], now).state).toBe("open");
  });

  it("keeps a past booking visible and marks an unused past slot as passed", () => {
    const past = slot("2026-12-01T06:00:00Z", "2026-12-01T07:00:00Z", false);
    expect(
      boardSlotState(past, [booking({ start_at: past.slot_start, end_at: past.slot_end })], now)
        .state,
    ).toBe("online");
    expect(boardSlotState(past, [], now).state).toBe("past");
  });

  it("treats an unavailable slot with no visible booking as blocked", () => {
    expect(boardSlotState(slot(future.slot_start, future.slot_end, false), [], now).state).toBe(
      "manual",
    );
  });
});
