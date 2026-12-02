import { describe, expect, it } from "vitest";

import {
  formatInr,
  formatKolkataTime,
  indianPhoneSchema,
  isValidSameDayTimeRange,
  signupSchema,
} from "@/lib/bookmyturf";

describe("BookMyTurf domain rules", () => {
  it("accepts a 10-digit Indian mobile number and rejects other lengths", () => {
    expect(indianPhoneSchema.safeParse("9876543210").success).toBe(true);
    expect(indianPhoneSchema.safeParse("987654321").success).toBe(false);
  });

  it("does not allow choosing an admin role at signup", () => {
    expect(
      signupSchema.safeParse({
        fullName: "Ravi Kumar",
        phone: "9876543210",
        email: "ravi@example.com",
        password: "secure-pass-123",
        role: "admin",
      }).success,
    ).toBe(false);
  });

  it("uses Kolkata time for 12-hour slot display", () => {
    expect(formatKolkataTime("2026-11-24T12:30:00.000Z")).toBe("6:00 PM");
  });

  it("requires same-day closing time to be later than opening time", () => {
    expect(isValidSameDayTimeRange("09:00", "10:00")).toBe(true);
    expect(isValidSameDayTimeRange("10:00", "09:00")).toBe(false);
    expect(isValidSameDayTimeRange("22:00", "06:00")).toBe(false);
    expect(isValidSameDayTimeRange("24:00", "25:00")).toBe(false);
  });

  it("formats INR with Indian grouping", () => {
    expect(formatInr(1200)).toBe("₹1,200");
  });
});
