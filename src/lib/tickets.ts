import type { MyBooking } from "@/lib/bookmyturf";

/** Short code the player can quote at the venue. Derived from the booking id, so it is stable. */
export function bookingCode(id: string): string {
  return `BMT-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export type TicketState = "upcoming" | "live" | "past" | "cancelled";

/** A booking only counts once it has been paid for. Reserved-but-unpaid slots are never shown to the player. */
export function isPaid(booking: MyBooking): boolean {
  return booking.confirmed_at !== null;
}

export function ticketState(booking: MyBooking, now: number): TicketState {
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "held") return "cancelled";
  const start = new Date(booking.start_at).getTime();
  const end = new Date(booking.end_at).getTime();
  if (now >= end) return "past";
  if (now >= start) return "live";
  return "upcoming";
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** "Starts in 2d 4h", "Starts in 3h 10m", "Starts in 25m". */
export function startsIn(startAt: string, now: number): string {
  const minutes = Math.max(0, Math.round((new Date(startAt).getTime() - now) / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function mapsUrl(booking: MyBooking): string {
  const query =
    booking.turfLat !== null && booking.turfLng !== null
      ? `${booking.turfLat},${booking.turfLng}`
      : [booking.turfName, booking.turfAddress, booking.turfArea, booking.turfCity].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function icsTime(value: string): string {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** A calendar file (.ics) the player can open in any calendar app. */
export function buildIcs(booking: MyBooking): string {
  const where = [booking.turfName, booking.turfAddress, booking.turfCity].filter(Boolean).join(", ");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BookMyTurf//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${booking.id}@bookmyturf`,
    `DTSTAMP:${icsTime(new Date().toISOString())}`,
    `DTSTART:${icsTime(booking.start_at)}`,
    `DTEND:${icsTime(booking.end_at)}`,
    `SUMMARY:${booking.turfName} · ${booking.courtName}`,
    `LOCATION:${where.replace(/[,;]/g, " ")}`,
    `DESCRIPTION:Booking code ${bookingCode(booking.id)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
