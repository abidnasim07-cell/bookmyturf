import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  formatInr,
  formatKolkataDate,
  formatKolkataTime,
  type BoardState,
  type CourtBoard,
  type DashboardSummary,
} from "@/lib/bookmyturf";

const HOUR_MS = 3_600_000;
// India has no daylight saving, so a fixed UTC+5:30 offset is safe for hour boundaries.
const IST_OFFSET_MS = 19_800_000;
const HOUR_WIDTH_REM = 5.5;
const LABEL_MAX_REM = 9;

const floorHour = (ms: number) =>
  Math.floor((ms + IST_OFFSET_MS) / HOUR_MS) * HOUR_MS - IST_OFFSET_MS;
const ceilHour = (ms: number) =>
  Math.ceil((ms + IST_OFFSET_MS) / HOUR_MS) * HOUR_MS - IST_OFFSET_MS;
const hourLabel = (ms: number) => formatKolkataTime(new Date(ms)).replace(":00 ", " ");

const STATE_STYLE: Record<BoardState, string> = {
  open: "border-primary/40 bg-primary/10 text-primary",
  online: "border-status-online/50 bg-status-online/15 text-status-online",
  manual: "border-status-manual/50 bg-status-manual/15 text-status-manual",
  held: "border-status-held/60 bg-status-held/20 text-foreground",
  past: "border-border bg-muted text-status-past",
};

const LEGEND: { state: BoardState; label: string }[] = [
  { state: "open", label: "Open" },
  { state: "online", label: "Online booking" },
  { state: "manual", label: "Walk-in, phone or blocked" },
  { state: "held", label: "Payment pending" },
  { state: "past", label: "Passed" },
];

function TodayBoard({ board }: { board: CourtBoard[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const didScroll = useRef(false);
  useEffect(() => {
    // Open the board at the current time once, so a phone does not start at 6 AM.
    const box = scroller.current;
    const marker = box?.querySelector<HTMLElement>("[data-now]");
    if (!box || !marker || didScroll.current) return;
    didScroll.current = true;
    const offset =
      marker.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft;
    box.scrollLeft = Math.max(0, offset - box.clientWidth * 0.4);
  });
  const starts = board.flatMap((court) =>
    court.slots.map((slot) => new Date(slot.start).getTime()),
  );
  const ends = board.flatMap((court) => court.slots.map((slot) => new Date(slot.end).getTime()));
  if (!starts.length) {
    return (
      <p className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">
        No court is open today. Set opening hours from a court’s setup page.
      </p>
    );
  }

  const from = floorHour(Math.min(...starts));
  const to = ceilHour(Math.max(...ends));
  const hours = Math.max(1, Math.round((to - from) / HOUR_MS));
  const pct = (ms: number) => ((ms - from) / (to - from)) * 100;
  const now = Date.now();
  const nowPct = now >= from && now <= to ? pct(now) : null;
  const labelEvery = hours > 12 ? 2 : 1;
  const ticks = Array.from({ length: hours }, (_, index) => from + index * HOUR_MS).filter(
    (_, index) => index % labelEvery === 0,
  );

  return (
    <div>
      <div ref={scroller} className="overflow-x-auto rounded-2xl border border-border bg-card">
        <div style={{ minWidth: `${LABEL_MAX_REM + hours * HOUR_WIDTH_REM}rem` }}>
          <div className="grid grid-cols-[6.5rem_1fr] border-b border-border md:grid-cols-[9rem_1fr]">
            <div className="sticky left-0 z-10 bg-card" />
            <div className="relative h-9" aria-hidden="true">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="tabular absolute top-2.5 pl-1.5 text-xs text-muted-foreground"
                  style={{ left: `${pct(tick)}%` }}
                >
                  {hourLabel(tick)}
                </span>
              ))}
            </div>
          </div>

          {board.map((court) => (
            <div
              key={court.courtId}
              className="grid grid-cols-[6.5rem_1fr] border-b border-border last:border-b-0 md:grid-cols-[9rem_1fr]"
            >
              <div className="sticky left-0 z-10 flex min-w-0 flex-col justify-center border-r border-border bg-card px-3 md:px-4">
                <p className="truncate text-sm font-semibold">{court.courtName}</p>
                <p className="truncate text-xs text-muted-foreground">{court.turfName}</p>
              </div>
              <ul
                aria-label={`${court.courtName} slots today`}
                className="board-grid relative h-16"
                style={{ ["--hours" as string]: hours }}
              >
                {court.slots.map((slot) => {
                  const start = new Date(slot.start).getTime();
                  const end = new Date(slot.end).getTime();
                  return (
                    <li
                      key={slot.start}
                      className={`absolute inset-y-1.5 overflow-hidden rounded-md border px-2 py-1 text-[11px] leading-tight ${STATE_STYLE[slot.state]}`}
                      style={{
                        left: `calc(${pct(start)}% + 1px)`,
                        width: `calc(${pct(end) - pct(start)}% - 2px)`,
                      }}
                    >
                      <p className="truncate font-semibold">{slot.label}</p>
                      <p className="tabular truncate opacity-80">{formatKolkataTime(slot.start)}</p>
                    </li>
                  );
                })}
                {nowPct !== null && (
                  <span
                    aria-hidden="true"
                    data-now
                    className="pointer-events-none absolute inset-y-0 z-[1] w-0.5 bg-primary"
                    style={{ left: `${nowPct}%` }}
                  >
                    <span className="absolute -left-[3px] -top-0.5 size-2 rounded-full bg-primary" />
                  </span>
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <ul
        className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"
        aria-label="Board colours"
      >
        {LEGEND.map((item) => (
          <li key={item.state} className="flex items-center gap-2">
            <span
              className={`size-3 rounded-sm border ${STATE_STYLE[item.state]}`}
              aria-hidden="true"
            />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="px-0 sm:px-6 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="tabular mt-1 text-3xl font-bold tracking-tight">
        {value}
        {note && <span className="ml-1.5 text-base font-medium text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

function WeekBars({ week }: { week: DashboardSummary["weeklyBookings"] }) {
  const max = Math.max(1, ...week.map((item) => item.count));
  const today = formatKolkataDate(new Date(), "EEE");
  return (
    <ol className="flex h-28 items-end gap-2" aria-label="Bookings per day this week">
      {week.map((item) => (
        <li key={item.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className="tabular text-xs text-muted-foreground">{item.count}</span>
          <span
            className={`w-full rounded-t-md ${item.day === today ? "bg-primary" : "bg-primary/30"}`}
            style={{ height: `${Math.max(4, Math.round((item.count / max) * 64))}px` }}
          />
          <span
            className={`text-xs ${item.day === today ? "font-semibold text-foreground" : "text-muted-foreground"}`}
          >
            {item.day}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OwnerDashboardView({ data }: { data: DashboardSummary }) {
  const hasCourts = data.board.length > 0;
  return (
    <div className="space-y-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Today</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatKolkataDate(new Date(), "EEEE, d MMMM")}
          </p>
        </div>
        {hasCourts && (
          <Button asChild>
            <Link to="/owner/calendar">
              <CalendarDays aria-hidden="true" />
              Block a slot
            </Link>
          </Button>
        )}
      </div>

      {data.turfCount === 0 ? (
        <section className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <h2 className="text-xl font-semibold">Add your first turf</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Add your venue, courts, opening hours and prices. Today’s slots appear here once a court
            is open.
          </p>
          <Button asChild className="mt-5">
            <Link to="/owner/turfs/new">
              <Plus aria-hidden="true" />
              Add turf
            </Link>
          </Button>
        </section>
      ) : !hasCourts ? (
        <section className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <h2 className="text-xl font-semibold">Add a court to see today’s slots</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Each court needs opening hours and a price before players can book it.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link to="/owner/turfs">Open my turfs</Link>
          </Button>
        </section>
      ) : (
        <TodayBoard board={data.board} />
      )}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 border-y border-border py-6 sm:grid-cols-4 sm:gap-x-0 sm:divide-x sm:divide-border">
        <Figure
          label="Slots booked"
          value={String(data.bookedSlots)}
          note={`of ${data.totalSlots}`}
        />
        <Figure label="Occupancy" value={`${data.occupancy}%`} />
        <Figure label="Advance collected" value={formatInr(data.advanceToday)} />
        <Figure label="Due at the turf" value={formatInr(data.balanceToday)} />
      </dl>

      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-semibold">Next up</h2>
            <Link to="/owner/bookings" className="text-sm font-medium text-primary hover:underline">
              All bookings
            </Link>
          </div>
          {data.nextBookings.length ? (
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {data.nextBookings.map((booking) => (
                <li key={booking.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{booking.playerName || "Guest"}</p>
                    <p className="mt-0.5 truncate text-sm text-muted-foreground">
                      {booking.turfName} · {booking.courtName}
                    </p>
                  </div>
                  <p className="tabular shrink-0 text-right text-sm">
                    <span className="block font-semibold">
                      {formatKolkataTime(booking.start_at)}
                    </span>
                    <span className="block text-muted-foreground">
                      {formatKolkataDate(booking.start_at)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 border-y border-border py-8 text-sm text-muted-foreground">
              No upcoming bookings. Share your turf page so players can find it.
            </p>
          )}
        </section>

        <section>
          <h2 className="text-xl font-semibold">This week</h2>
          <div className="mt-4">
            <WeekBars week={data.weeklyBookings} />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4">
            <div>
              <dt className="text-sm text-muted-foreground">Earned this week</dt>
              <dd className="tabular mt-1 text-xl font-bold">{formatInr(data.earningsWeek)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Earned this month</dt>
              <dd className="tabular mt-1 text-xl font-bold">{formatInr(data.earningsMonth)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-muted-foreground">
            Advance payments after platform commission.
          </p>
        </section>
      </div>
    </div>
  );
}
