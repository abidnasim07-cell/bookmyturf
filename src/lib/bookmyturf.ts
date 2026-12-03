import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/images";
import type { Tables } from "@/integrations/supabase/types";

export const INDIA_TIME_ZONE = "Asia/Kolkata";
export const TURF_AMENITIES = [
  "Parking",
  "Washroom",
  "Floodlights",
  "Drinking water",
  "Changing room",
  "Cafeteria",
  "Equipment rental",
  "First aid",
  "CCTV",
  "Seating area",
] as const;
export const TURF_SPORTS = ["Cricket", "Football", "Pickleball", "Badminton", "Tennis"] as const;
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export type Turf = Tables<"turfs">;
export type Court = Tables<"courts">;
export type CourtHour = Tables<"court_hours">;
export type PricingRule = Tables<"pricing_rules">;
export type Booking = Tables<"bookings">;
export type Profile = Tables<"profiles">;
export type UserRole = "player" | "owner" | "admin";

export type TurfListing = {
  turf: Turf;
  courts: Court[];
  sports: string[];
  fromPrice: number | null;
};

export type TurfCourtDetail = Court & { pricingRules: PricingRule[] };
export type TurfDetail = { turf: Turf; courts: TurfCourtDetail[] };
export type CourtSetup = { court: Court; turf: Turf; hours: CourtHour[]; rules: PricingRule[] };

export type OwnerBooking = Booking & {
  courtName: string;
  turfName: string;
  turfId: string;
  turfCity: string;
  playerName: string | null;
  playerPhone: string | null;
};

export type Slot = {
  slot_start: string;
  slot_end: string;
  price: number | null;
  is_available: boolean;
};

export type BoardState = "open" | "online" | "manual" | "held" | "past";
export type BoardSlot = { start: string; end: string; state: BoardState; label: string };
export type CourtBoard = { courtId: string; courtName: string; turfName: string; slots: BoardSlot[] };

type BoardBooking = Pick<Booking, "court_id" | "start_at" | "end_at" | "status" | "source" | "notes"> & {
  playerName: string | null;
};

/** Decide how one slot looks on the owner's Today board. */
export function boardSlotState(
  slot: Pick<Slot, "slot_start" | "slot_end" | "price" | "is_available">,
  bookings: BoardBooking[],
  now: number,
): BoardSlot {
  const start = new Date(slot.slot_start).getTime();
  const end = new Date(slot.slot_end).getTime();
  const base = { start: slot.slot_start, end: slot.slot_end };
  const booking = bookings.find(
    (item) =>
      item.status !== "cancelled" &&
      new Date(item.start_at).getTime() < end &&
      new Date(item.end_at).getTime() > start,
  );
  if (booking) {
    if (booking.status === "held") return { ...base, state: "held", label: "Payment pending" };
    if (booking.status === "blocked" || booking.source !== "online") {
      return { ...base, state: "manual", label: booking.playerName || booking.notes || "Blocked" };
    }
    return { ...base, state: "online", label: booking.playerName || "Online booking" };
  }
  if (end <= now) return { ...base, state: "past", label: "Passed" };
  if (!slot.is_available) return { ...base, state: "manual", label: "Blocked" };
  return { ...base, state: "open", label: slot.price === null ? "No price" : formatInr(slot.price) };
}

export type DashboardSummary = {
  turfCount: number;
  todayBookingCount: number;
  totalSlots: number;
  bookedSlots: number;
  occupancy: number;
  advanceToday: number;
  balanceToday: number;
  nextBookings: OwnerBooking[];
  weeklyBookings: { day: string; count: number }[];
  board: CourtBoard[];
  earningsWeek: number;
  earningsMonth: number;
};

export const indianPhoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.");

const coordinateSchema = (min: number, max: number) =>
  z
    .string()
    .optional()
    .refine(
      (value) => !value || (Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max),
      { message: "Enter a valid coordinate." },
    );

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  phone: indianPhoneSchema,
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  role: z.enum(["player", "owner"]),
});
export type SignupValues = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  phone: indianPhoneSchema,
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const turfSchema = z.object({
  name: z.string().trim().min(2, "Add a turf name."),
  description: z.string().trim().max(1200, "Keep the description under 1,200 characters."),
  city: z.string().trim().min(2, "Add a city."),
  area: z.string().trim().min(2, "Add an area or locality."),
  address: z.string().trim().min(5, "Add a full address."),
  latitude: coordinateSchema(-90, 90),
  longitude: coordinateSchema(-180, 180),
  amenities: z.array(z.string()),
});
export type TurfFormValues = z.infer<typeof turfSchema>;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatKolkataDate(value: string | Date, pattern = "EEE, d MMM"): string {
  return formatInTimeZone(value, INDIA_TIME_ZONE, pattern);
}

export function formatKolkataTime(value: string | Date): string {
  return formatInTimeZone(value, INDIA_TIME_ZONE, "h:mm a");
}

export function todayInKolkata(): string {
  return formatInTimeZone(new Date(), INDIA_TIME_ZONE, "yyyy-MM-dd");
}

export function shiftKolkataDate(date: string, amount: number): string {
  const midday = fromZonedTime(`${date}T12:00:00`, INDIA_TIME_ZONE);
  return formatInTimeZone(addDays(midday, amount), INDIA_TIME_ZONE, "yyyy-MM-dd");
}

export function isValidSameDayTimeRange(start: string, end: string): boolean {
  const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  return validTime.test(start) && validTime.test(end) && end > start;
}

export function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const normalized = raw.toLowerCase();
  if (raw.includes("SLOT_TAKEN")) return "Someone just took this slot. The calendar has been refreshed.";
  if (raw.includes("INVALID_SLOT")) return "That time is no longer valid. Choose another slot.";
  if (raw.includes("TOO_MANY_HOLDS")) return "You already have 3 slots on hold. Cancel one in My bookings or wait for it to expire.";
  if (raw.includes("INSUFFICIENT_BALANCE")) return "Your wallet balance is too low for this. Add money to your wallet and try again.";
  if (raw.includes("HOLD_EXPIRED")) return "Your 5 minutes are over and the slot was released. Pick the slot again.";
  if (raw.includes("INVALID_AMOUNT")) return "Enter an amount between ₹1 and ₹50,000.";
  if (raw.includes("REFERENCE_REQUIRED")) return "Enter the payment reference (at least 3 characters).";
  if (raw.includes("DUPLICATE_REFERENCE")) return "This payment reference was already used for a top-up.";
  if (raw.includes("REASON_REQUIRED")) return "Add a short reason (at least 3 characters).";
  if (raw.includes("NOT_FOUND")) return "That record no longer exists. Refresh and try again.";
  if (raw.includes("NOT_YOUR_COURT")) return "You do not have access to this court.";
  if (raw.includes("NOT_ALLOWED")) return "This action is not allowed for your account.";
  if (raw.includes("LOGIN_REQUIRED")) return "Please sign in and try again.";
  if (raw.includes("INVALID_HOURS")) return "Closing time must be later than opening time.";
  if (raw.includes("INVALID_PRICE_RULE")) return "Check the days, times, and price for this rule.";
  if (normalized.includes("profiles_phone_key") || normalized.includes("phone already exists")) {
    return "That phone number is already linked to an account.";
  }
  if (normalized.includes("bucket") && (normalized.includes("not found") || normalized.includes("does not exist"))) {
    return "Photo storage is not set up yet, so photos could not be saved. Your turf details are saved.";
  }
  if (normalized.includes("maximum allowed size") || normalized.includes("payload too large")) {
    return "That photo is too large. Choose a smaller photo.";
  }
  if (normalized.includes("mime type") || normalized.includes("not supported")) {
    return "Only JPG, PNG or WebP photos can be uploaded.";
  }
  if (normalized.includes("invalid login credentials")) return "Email or password is incorrect.";
  return raw || "Something went wrong. Please try again.";
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("LOGIN_REQUIRED");
  return data.user.id;
}

export async function fetchPublicTurfs(city = "Kolkata", sport = "All sports"): Promise<TurfListing[]> {
  let turfQuery = supabase.from("turfs").select("*").eq("status", "approved");
  if (city.trim()) turfQuery = turfQuery.ilike("city", `%${city.trim()}%`);
  const { data: turfs, error: turfError } = await turfQuery.order("name", { ascending: true });
  if (turfError) throw turfError;
  if (!turfs?.length) return [];

  const { data: courts, error: courtError } = await supabase
    .from("courts")
    .select("*")
    .in("turf_id", turfs.map((turf) => turf.id))
    .eq("is_active", true);
  if (courtError) throw courtError;
  const courtRows = courts ?? [];
  const courtIds = courtRows.map((court) => court.id);
  let priceRows: { court_id: string; price_per_slot: number }[] = [];
  if (courtIds.length) {
    const { data, error } = await supabase
      .from("pricing_rules")
      .select("court_id, price_per_slot")
      .in("court_id", courtIds);
    if (error) throw error;
    priceRows = data ?? [];
  }

  return turfs
    .map((turf) => {
      const turfCourts = courtRows.filter((court) => court.turf_id === turf.id);
      const turfCourtIds = new Set(turfCourts.map((court) => court.id));
      const prices = priceRows
        .filter((rule) => turfCourtIds.has(rule.court_id))
        .map((rule) => rule.price_per_slot);
      return {
        turf,
        courts: turfCourts,
        sports: [...new Set(turfCourts.flatMap((court) => court.sports))],
        fromPrice: prices.length ? Math.min(...prices) : null,
      };
    })
    .filter((listing) => sport === "All sports" || listing.sports.includes(sport));
}

export function publicTurfsQueryOptions(city = "Kolkata", sport = "All sports") {
  return queryOptions({
    queryKey: ["public-turfs", city.trim().toLowerCase(), sport] as const,
    queryFn: () => fetchPublicTurfs(city, sport),
    staleTime: 30_000,
  });
}

export async function fetchOwnerTurfs(): Promise<Turf[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("turfs")
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export function ownerTurfsQueryOptions() {
  return queryOptions({ queryKey: ["owner-turfs"] as const, queryFn: fetchOwnerTurfs, staleTime: 20_000 });
}

export async function fetchOwnerCourts(activeOnly = false): Promise<Court[]> {
  const turfs = await fetchOwnerTurfs();
  if (!turfs.length) return [];
  const courtQuery = supabase.from("courts").select("*").in("turf_id", turfs.map((turf) => turf.id));
  const { data, error } = activeOnly
    ? await courtQuery.eq("is_active", true).order("name", { ascending: true })
    : await courtQuery.order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export function ownerCourtsQueryOptions(activeOnly = false) {
  return queryOptions({
    queryKey: ["owner-courts", activeOnly] as const,
    queryFn: () => fetchOwnerCourts(activeOnly),
    staleTime: 20_000,
  });
}

export async function fetchTurfDetail(id: string): Promise<TurfDetail | null> {
  const { data: turf, error: turfError } = await supabase.from("turfs").select("*").eq("id", id).maybeSingle();
  if (turfError) throw turfError;
  if (!turf) return null;
  const { data: courts, error: courtError } = await supabase
    .from("courts")
    .select("*")
    .eq("turf_id", turf.id)
    .order("name", { ascending: true });
  if (courtError) throw courtError;
  const courtRows = courts ?? [];
  const courtIds = courtRows.map((court) => court.id);
  let pricingRules: PricingRule[] = [];
  if (courtIds.length) {
    const { data, error } = await supabase
      .from("pricing_rules")
      .select("*")
      .in("court_id", courtIds)
      .order("priority", { ascending: false });
    if (error) throw error;
    pricingRules = data ?? [];
  }
  return {
    turf,
    courts: courtRows.map((court) => ({
      ...court,
      pricingRules: pricingRules.filter((rule) => rule.court_id === court.id),
    })),
  };
}

export function turfDetailQueryOptions(id: string) {
  return queryOptions({ queryKey: ["turf-detail", id] as const, queryFn: () => fetchTurfDetail(id) });
}

export async function fetchCourtSetup(id: string): Promise<CourtSetup | null> {
  const { data: court, error: courtError } = await supabase.from("courts").select("*").eq("id", id).maybeSingle();
  if (courtError) throw courtError;
  if (!court) return null;
  const [turfResult, hoursResult, rulesResult] = await Promise.all([
    supabase.from("turfs").select("*").eq("id", court.turf_id).maybeSingle(),
    supabase.from("court_hours").select("*").eq("court_id", court.id).order("day_of_week"),
    supabase.from("pricing_rules").select("*").eq("court_id", court.id).order("priority", { ascending: false }),
  ]);
  if (turfResult.error) throw turfResult.error;
  if (hoursResult.error) throw hoursResult.error;
  if (rulesResult.error) throw rulesResult.error;
  if (!turfResult.data) return null;
  return { court, turf: turfResult.data, hours: hoursResult.data ?? [], rules: rulesResult.data ?? [] };
}

export function courtSetupQueryOptions(id: string) {
  return queryOptions({ queryKey: ["court-setup", id] as const, queryFn: () => fetchCourtSetup(id) });
}

export async function fetchOwnerBookings(): Promise<OwnerBooking[]> {
  const { data: bookings, error: bookingError } = await supabase
    .from("bookings")
    .select("*")
    .order("start_at", { ascending: true });
  if (bookingError) throw bookingError;
  if (!bookings?.length) return [];
  const courtIds = [...new Set(bookings.map((booking) => booking.court_id))];
  const playerIds = [...new Set(bookings.flatMap((booking) => (booking.player_id ? [booking.player_id] : [])))];
  const { data: courtRows, error: courtError } = await supabase.from("courts").select("*").in("id", courtIds);
  if (courtError) throw courtError;
  let profileRows: Pick<Profile, "id" | "full_name" | "phone">[] = [];
  if (playerIds.length) {
    const { data, error } = await supabase.from("profiles").select("id, full_name, phone").in("id", playerIds);
    if (error) throw error;
    profileRows = data ?? [];
  }
  const courtMap = new Map((courtRows ?? []).map((court) => [court.id, court]));
  const turfIds = [...new Set((courtRows ?? []).map((court) => court.turf_id))];
  let turfRows: Pick<Turf, "id" | "name" | "city">[] = [];
  if (turfIds.length) {
    const { data, error } = await supabase.from("turfs").select("id, name, city").in("id", turfIds);
    if (error) throw error;
    turfRows = data ?? [];
  }
  const turfMap = new Map(turfRows.map((turf) => [turf.id, turf]));
  const profileMap = new Map(profileRows.map((profile) => [profile.id, profile]));
  return bookings.map((booking) => {
    const court = courtMap.get(booking.court_id);
    const turf = court ? turfMap.get(court.turf_id) : undefined;
    const profile = booking.player_id ? profileMap.get(booking.player_id) : undefined;
    return {
      ...booking,
      courtName: court?.name ?? "Court",
      turfName: turf?.name ?? "Turf",
      turfId: turf?.id ?? "",
      turfCity: turf?.city ?? "",
      playerName: profile?.full_name ?? booking.guest_name,
      playerPhone: profile?.phone ?? booking.guest_phone,
    };
  });
}

export function ownerBookingsQueryOptions() {
  return queryOptions({ queryKey: ["owner-bookings"] as const, queryFn: fetchOwnerBookings, staleTime: 15_000 });
}

export function slotQueryOptions(courtId: string, date: string) {
  return queryOptions({
    queryKey: ["court-slots", courtId, date] as const,
    queryFn: async (): Promise<Slot[]> => {
      if (courtId === "none") return [];
      const { data, error } = await supabase.rpc("get_slots", { p_court: courtId, p_date: date });
      if (error) throw new Error(friendlyError(error));
      return data ?? [];
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always" as const,
  });
}

export async function fetchOwnerDashboard(): Promise<DashboardSummary> {
  const [turfs, courts, bookings] = await Promise.all([
    fetchOwnerTurfs(),
    fetchOwnerCourts(true),
    fetchOwnerBookings(),
  ]);
  const today = todayInKolkata();
  const todayStart = fromZonedTime(`${today}T00:00:00`, INDIA_TIME_ZONE).getTime();
  const todayEnd = fromZonedTime(`${shiftKolkataDate(today, 1)}T00:00:00`, INDIA_TIME_ZONE).getTime();
  const now = Date.now();
  const activeBookings = bookings.filter((booking) => booking.status !== "cancelled");
  const todayBookings = activeBookings.filter((booking) => {
    const time = new Date(booking.start_at).getTime();
    return time >= todayStart && time < todayEnd;
  });
  const courtSlots = await Promise.all(
    courts.map(async (court) => {
      const { data, error } = await supabase.rpc("get_slots", { p_court: court.id, p_date: today });
      if (error) throw error;
      return { court, slots: data ?? [] };
    }),
  );
  const allSlots = courtSlots.flatMap((item) => item.slots);
  const turfNames = new Map(turfs.map((turf) => [turf.id, turf.name]));
  const board: CourtBoard[] = courtSlots.map(({ court, slots }) => {
    const courtBookings = activeBookings.filter((booking) => booking.court_id === court.id);
    return {
      courtId: court.id,
      courtName: court.name,
      turfName: turfNames.get(court.turf_id) ?? "Turf",
      slots: slots.map((slot) => boardSlotState(slot, courtBookings, now)),
    };
  });
  const weekday = Number(formatInTimeZone(new Date(), INDIA_TIME_ZONE, "i"));
  const weekOffset = (weekday - 1 + 7) % 7;
  const thisWeekStart = shiftKolkataDate(today, -weekOffset);
  const weekStart = fromZonedTime(`${thisWeekStart}T00:00:00`, INDIA_TIME_ZONE).getTime();
  const weekEnd = fromZonedTime(`${shiftKolkataDate(thisWeekStart, 7)}T00:00:00`, INDIA_TIME_ZONE).getTime();
  const monthStartDate = `${formatInTimeZone(new Date(), INDIA_TIME_ZONE, "yyyy-MM")}-01`;
  const monthStart = fromZonedTime(`${monthStartDate}T00:00:00`, INDIA_TIME_ZONE).getTime();
  const weeklyBookings = Array.from({ length: 7 }, (_, index) => {
    const day = shiftKolkataDate(thisWeekStart, index);
    return {
      day: formatInTimeZone(fromZonedTime(`${day}T12:00:00`, INDIA_TIME_ZONE), INDIA_TIME_ZONE, "EEE"),
      count: activeBookings.filter((booking) => formatInTimeZone(booking.start_at, INDIA_TIME_ZONE, "yyyy-MM-dd") === day).length,
    };
  });
  const confirmedToday = todayBookings.filter((booking) => booking.status === "confirmed");
  const confirmedWeek = activeBookings.filter((booking) => {
    const time = new Date(booking.start_at).getTime();
    return booking.status === "confirmed" && time >= weekStart && time < weekEnd;
  });
  const confirmedMonth = activeBookings.filter(
    (booking) => booking.status === "confirmed" && new Date(booking.start_at).getTime() >= monthStart,
  );
  const nextBookings = activeBookings.filter((booking) => new Date(booking.start_at).getTime() >= now).slice(0, 5);
  const bookedSlots = allSlots.filter((slot) => !slot.is_available).length;
  return {
    turfCount: turfs.length,
    todayBookingCount: todayBookings.length,
    totalSlots: allSlots.length,
    bookedSlots,
    occupancy: allSlots.length ? Math.round((bookedSlots / allSlots.length) * 100) : 0,
    advanceToday: confirmedToday.reduce((sum, booking) => sum + booking.advance_paid, 0),
    balanceToday: confirmedToday.reduce((sum, booking) => sum + Math.max(booking.total_amount - booking.advance_paid, 0), 0),
    nextBookings,
    weeklyBookings,
    board,
    earningsWeek: confirmedWeek.reduce((sum, booking) => sum + booking.advance_paid - booking.commission_amount, 0),
    earningsMonth: confirmedMonth.reduce((sum, booking) => sum + booking.advance_paid - booking.commission_amount, 0),
  };
}

export function ownerDashboardQueryOptions() {
  return queryOptions({ queryKey: ["owner-dashboard"] as const, queryFn: fetchOwnerDashboard, staleTime: 15_000 });
}

export async function fetchOwnerProfile(): Promise<Profile> {
  const userId = await requireUserId();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (error) throw error;
  return data;
}

export function ownerProfileQueryOptions() {
  return queryOptions({ queryKey: ["owner-profile"] as const, queryFn: fetchOwnerProfile });
}

export async function uploadTurfPhoto(turfId: string, original: File): Promise<string> {
  const userId = await requireUserId();
  const file = await compressImage(original);
  const extension = file.type === "image/webp" ? "webp" : file.type === "image/png" ? "png" : "jpg";
  const path = `${userId}/${turfId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("turf-photos").upload(path, file, {
    upsert: false,
    contentType: file.type,
    cacheControl: "31536000",
  });
  if (error) throw error;
  return supabase.storage.from("turf-photos").getPublicUrl(path).data.publicUrl;
}

export async function removeTurfPhoto(publicUrl: string): Promise<void> {
  const marker = "/object/public/turf-photos/";
  const encodedPath = publicUrl.split(marker)[1]?.split("?")[0];
  if (!encodedPath) return;
  const { error } = await supabase.storage.from("turf-photos").remove([decodeURIComponent(encodedPath)]);
  if (error) throw error;
}
export type MyBooking = Booking & {
  courtName: string;
  courtSports: string[];
  turfId: string;
  turfName: string;
  turfAddress: string;
  turfArea: string;
  turfCity: string;
  turfPhoto: string | null;
  turfLat: number | null;
  turfLng: number | null;
};

export function playerSlotQueryOptions(courtId: string, date: string) {
  return queryOptions({
    queryKey: ["player-slots", courtId, date] as const,
    queryFn: async (): Promise<Slot[]> => {
      const { data, error } = await supabase.rpc("get_court_slots", { p_court: courtId, p_date: date });
      if (error) throw new Error(friendlyError(error));
      return data ?? [];
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always" as const,
  });
}

/**
 * Holds one slot. The price is always decided by the database (never sent from the browser);
 * the amount it charged is read back so the page can warn if it differs from what was shown.
 */
export async function holdSlot(courtId: string, start: string, end: string): Promise<{ id: string; total: number }> {
  const { data, error } = await supabase.rpc("hold_slot", { p_court: courtId, p_start: start, p_end: end });
  if (error) throw new Error(friendlyError(error));
  const { data: booking, error: readError } = await supabase
    .from("bookings")
    .select("total_amount")
    .eq("id", data)
    .single();
  if (readError) throw new Error(friendlyError(readError));
  return { id: data, total: Number(booking.total_amount) };
}

export async function fetchMyBookings(): Promise<MyBooking[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("bookings")
    .select("*, courts(name, sports, turf_id, turfs(id, name, address, area, city, photos, latitude, longitude))")
    .eq("player_id", userId)
    .order("start_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(({ courts, ...booking }) => ({
    ...booking,
    courtName: courts?.name ?? "Court",
    courtSports: courts?.sports ?? [],
    turfId: courts?.turfs?.id ?? "",
    turfName: courts?.turfs?.name ?? "Turf",
    turfAddress: courts?.turfs?.address ?? "",
    turfArea: courts?.turfs?.area ?? "",
    turfCity: courts?.turfs?.city ?? "",
    turfPhoto: courts?.turfs?.photos?.[0] ?? null,
    turfLat: courts?.turfs?.latitude ?? null,
    turfLng: courts?.turfs?.longitude ?? null,
  }));
}

export function myBookingsQueryOptions() {
  return queryOptions({ queryKey: ["my-bookings"] as const, queryFn: fetchMyBookings, staleTime: 10_000 });
}

export async function cancelMyBooking(bookingId: string): Promise<void> {
  const { error } = await supabase.rpc("cancel_booking", { p_booking: bookingId });
  if (error) throw new Error(friendlyError(error));
}
