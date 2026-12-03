import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, CalendarPlus, CheckCircle2, ChevronRight, Clock3, MapPin, Navigation, Share2, Timer } from "lucide-react";

import { PlayerHeader } from "@/components/bookmyturf/player-pages";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  cancelMyBooking,
  formatInr,
  formatKolkataDate,
  formatKolkataTime,
  friendlyError,
  myBookingsQueryOptions,
  type MyBooking,
} from "@/lib/bookmyturf";
import { bookingCode, buildIcs, formatCountdown, mapsUrl, startsIn, ticketState, type TicketState } from "@/lib/tickets";

type Tab = "upcoming" | "past" | "cancelled";

const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
];

function tabOf(state: TicketState): Tab {
  if (state === "payment" || state === "upcoming" || state === "live") return "upcoming";
  return state === "past" ? "past" : "cancelled";
}

/** Re-renders on an interval so countdowns stay correct. Fast only while a payment timer is visible. */
function useNow(fast: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), fast ? 1000 : 30_000);
    return () => window.clearInterval(timer);
  }, [fast]);
  return now;
}

function useRefreshBookings() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["player-slots"] }),
      queryClient.invalidateQueries({ queryKey: ["wallet"] }),
      queryClient.invalidateQueries({ queryKey: ["wallet-transactions"] }),
    ]);
}

function Poster({ booking, className = "" }: { booking: MyBooking; className?: string }) {
  return booking.turfPhoto ? (
    <img src={booking.turfPhoto} alt="" className={`object-cover ${className}`} loading="lazy" />
  ) : (
    <div className={`pitch-fallback ${className}`} aria-hidden="true" />
  );
}

function DateBlock({ booking, tone }: { booking: MyBooking; tone: "live" | "quiet" }) {
  return (
    <div
      className={
        "flex w-[4.25rem] shrink-0 flex-col items-center justify-center rounded-xl py-3 text-center " +
        (tone === "live" ? "bg-forest text-forest-foreground" : "bg-muted text-muted-foreground")
      }
    >
      <span className="text-xs font-medium">{formatKolkataDate(booking.start_at, "EEE")}</span>
      <span className="tabular text-3xl font-bold leading-none">{formatKolkataDate(booking.start_at, "d")}</span>
      <span className="text-xs font-medium">{formatKolkataDate(booking.start_at, "MMM")}</span>
    </div>
  );
}

function StateChip({ state }: { state: TicketState }) {
  const map: Record<TicketState, { text: string; className: string }> = {
    payment: { text: "Payment pending", className: "bg-status-held/20 text-foreground" },
    upcoming: { text: "Confirmed", className: "bg-lime text-lime-foreground" },
    live: { text: "Happening now", className: "bg-forest text-forest-foreground" },
    past: { text: "Played", className: "bg-muted text-muted-foreground" },
    cancelled: { text: "Cancelled", className: "bg-muted text-muted-foreground" },
  };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${map[state].className}`}>{map[state].text}</span>;
}

function PaymentCard({ booking, now }: { booking: MyBooking; now: number }) {
  const left = new Date(booking.hold_expires_at ?? 0).getTime() - now;
  return (
    <Link
      to="/checkout/$bookingId"
      params={{ bookingId: booking.id }}
      className="flex items-center gap-4 rounded-2xl border-2 border-status-held bg-status-held/10 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-status-held/30">
        <Timer className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Finish payment to keep your slot</span>
        <span className="block text-sm text-muted-foreground">
          {booking.turfName} · {formatKolkataDate(booking.start_at)} · {formatKolkataTime(booking.start_at)} · {formatInr(booking.total_amount)}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="tabular block text-lg font-bold">{formatCountdown(left)}</span>
        <span className="block text-xs text-muted-foreground">left</span>
      </span>
    </Link>
  );
}

function NextGame({ booking, now }: { booking: MyBooking; now: number }) {
  const live = ticketState(booking, now) === "live";
  return (
    <Link
      to="/ticket/$bookingId"
      params={{ bookingId: booking.id }}
      className="group relative block overflow-hidden rounded-3xl bg-forest text-forest-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Poster booking={booking} className="absolute inset-0 size-full opacity-35 transition-transform duration-500 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/70 to-forest/20" aria-hidden="true" />
      <div className="relative flex min-h-56 flex-col justify-end gap-4 p-6">
        <p className="inline-flex w-fit items-center gap-2 rounded-full bg-lime px-3 py-1 text-sm font-semibold text-lime-foreground">
          <Clock3 className="size-4" aria-hidden="true" />
          {live ? "Happening now" : `Starts in ${startsIn(booking.start_at, now)}`}
        </p>
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">{booking.turfName}</h2>
          <p className="mt-1 text-forest-foreground/85">
            {formatKolkataDate(booking.start_at, "EEEE, d MMMM")} · {formatKolkataTime(booking.start_at)}–{formatKolkataTime(booking.end_at)}
          </p>
          <p className="text-sm text-forest-foreground/70">{booking.courtName}</p>
        </div>
        <span className="inline-flex items-center gap-1 text-sm font-medium">
          Open ticket <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

function TicketRow({ booking, state }: { booking: MyBooking; state: TicketState }) {
  const quiet = state === "past" || state === "cancelled";
  return (
    <Link
      to="/ticket/$bookingId"
      params={{ bookingId: booking.id }}
      className={
        "flex items-stretch gap-4 rounded-2xl border border-border bg-card p-3 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
        (quiet ? "opacity-80" : "")
      }
    >
      <DateBlock booking={booking} tone={quiet ? "quiet" : "live"} />
      <div className="min-w-0 flex-1 py-0.5">
        <h3 className="truncate font-semibold">{booking.turfName}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {formatKolkataTime(booking.start_at)}–{formatKolkataTime(booking.end_at)} · {booking.courtName}
        </p>
        <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {[booking.turfArea, booking.turfCity].filter(Boolean).join(", ")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StateChip state={state} />
          <span className="tabular text-sm font-semibold">{formatInr(booking.total_amount)}</span>
        </div>
      </div>
      <ChevronRight className="my-auto size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

export function MyBookingsPage() {
  const { data: bookings, isPending, error } = useQuery(myBookingsQueryOptions());
  const [tab, setTab] = useState<Tab>("upcoming");
  const hasPayment = Boolean(bookings?.some((item) => item.status === "held"));
  const now = useNow(hasPayment);
  const refresh = useRefreshBookings();

  const rows = useMemo(
    () => (bookings ?? []).map((booking) => ({ booking, state: ticketState(booking, now) })),
    [bookings, now],
  );
  const byTab = (id: Tab) => rows.filter((row) => tabOf(row.state) === id);
  const upcoming = byTab("upcoming")
    .filter((row) => row.state !== "payment")
    .sort((a, b) => new Date(a.booking.start_at).getTime() - new Date(b.booking.start_at).getTime());
  const payments = rows.filter((row) => row.state === "payment");
  const visible =
    tab === "upcoming"
      ? upcoming
      : byTab(tab).sort((a, b) => new Date(b.booking.start_at).getTime() - new Date(a.booking.start_at).getTime());
  const hero = tab === "upcoming" ? upcoming[0] : undefined;
  const list = hero ? visible.slice(1) : visible;
  const count = (id: Tab) => (id === "upcoming" ? upcoming.length + payments.length : byTab(id).length);

  // A payment timer that just ran out leaves a stale held row; reload so the list matches the database.
  const expiredCount = (bookings ?? []).filter((b) => b.status === "held" && ticketState(b, now) === "cancelled").length;
  useEffect(() => {
    if (expiredCount > 0) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiredCount]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PlayerHeader />
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-8 sm:px-8">
        <h1 className="text-3xl font-bold">My bookings</h1>

        <div role="tablist" aria-label="Booking status" className="flex gap-2 overflow-x-auto">
          {TABS.map((item) => (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={
                "min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                (tab === item.id ? "border-forest bg-forest text-forest-foreground" : "border-border bg-card hover:bg-accent")
              }
            >
              {item.label}
              <span className="tabular ml-1.5 opacity-70">{count(item.id)}</span>
            </button>
          ))}
        </div>

        {isPending ? (
          <p className="border-y border-border py-10 text-center text-sm text-muted-foreground">Loading bookings…</p>
        ) : error ? (
          <p role="alert" className="border-y border-border py-10 text-center text-sm text-destructive">{friendlyError(error)}</p>
        ) : (
          <div role="tabpanel" className="space-y-4">
            {tab === "upcoming" && payments.map((row) => <PaymentCard key={row.booking.id} booking={row.booking} now={now} />)}
            {hero && <NextGame booking={hero.booking} now={now} />}
            {list.map((row) => (
              <TicketRow key={row.booking.id} booking={row.booking} state={row.state} />
            ))}
            {!hero && !list.length && !(tab === "upcoming" && payments.length) && (
              <section className="rounded-2xl border border-dashed border-border py-14 text-center">
                <p className="font-semibold">
                  {tab === "upcoming" ? "No games planned" : tab === "past" ? "No past games yet" : "Nothing cancelled"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {tab === "upcoming" ? "Pick a turf and lock in your next slot." : "Games you play will show up here."}
                </p>
                {tab === "upcoming" && <Button asChild className="mt-4"><Link to="/">Find a turf</Link></Button>}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  );
}

export function TicketPage({ bookingId }: { bookingId: string }) {
  const navigate = useNavigate();
  const { data: bookings, isPending, error } = useQuery(myBookingsQueryOptions());
  const now = useNow(false);
  const refresh = useRefreshBookings();
  const [confirming, setConfirming] = useState(false);
  const booking = bookings?.find((item) => item.id === bookingId);
  const state = booking ? ticketState(booking, now) : null;

  const cancel = useMutation({
    mutationFn: () => cancelMyBooking(bookingId),
    onSuccess: async () => {
      toast.success(`Booking cancelled. ${formatInr(booking?.total_amount ?? 0)} is back in your wallet.`);
      setConfirming(false);
      await refresh();
    },
    onError: (mutationError) => {
      toast.error(friendlyError(mutationError));
      setConfirming(false);
    },
  });

  function addToCalendar() {
    if (!booking) return;
    const url = URL.createObjectURL(new Blob([buildIcs(booking)], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${bookingCode(booking.id)}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function share() {
    if (!booking) return;
    const text = `${booking.turfName}, ${formatKolkataDate(booking.start_at, "EEE d MMM")}, ${formatKolkataTime(booking.start_at)}–${formatKolkataTime(booking.end_at)}. Booking ${bookingCode(booking.id)}.`;
    try {
      if (navigator.share) await navigator.share({ title: "My turf booking", text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("Booking details copied.");
      }
    } catch {
      /* the person closed the share sheet */
    }
  }

  const justBooked =
    booking?.status === "confirmed" && booking.confirmed_at && now - new Date(booking.confirmed_at).getTime() < 3 * 60_000;
  const cancellable = state === "upcoming";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PlayerHeader />
      <main className="mx-auto max-w-xl space-y-5 px-5 py-6 sm:px-8">
        <Link to="/bookings" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          My bookings
        </Link>

        {isPending ? (
          <p className="border-y border-border py-10 text-center text-sm text-muted-foreground">Loading your ticket…</p>
        ) : error ? (
          <p role="alert" className="border-y border-border py-10 text-center text-sm text-destructive">{friendlyError(error)}</p>
        ) : !booking || !state ? (
          <section className="border-y border-border py-10 text-center">
            <p className="font-semibold">Ticket not found</p>
            <Button asChild className="mt-4"><Link to="/bookings">Go to My bookings</Link></Button>
          </section>
        ) : (
          <>
            {justBooked && (
              <p role="status" className="flex items-center gap-2 rounded-xl bg-lime/30 px-4 py-3 text-sm font-semibold">
                <CheckCircle2 className="size-5" aria-hidden="true" />
                You are booked. See you on the turf!
              </p>
            )}

            <article className={"overflow-hidden rounded-3xl border border-border bg-card shadow-sm " + (state === "cancelled" || state === "past" ? "opacity-90" : "")}>
              <div className="relative h-44 bg-forest text-forest-foreground">
                <Poster booking={booking} className="absolute inset-0 size-full opacity-60" />
                <div className="absolute inset-0 bg-gradient-to-t from-forest/95 via-forest/50 to-transparent" aria-hidden="true" />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <div className="mb-2"><StateChip state={state} /></div>
                  <h1 className="text-2xl font-bold">{booking.turfName}</h1>
                  <p className="text-sm text-forest-foreground/80">{[booking.turfArea, booking.turfCity].filter(Boolean).join(", ")}</p>
                </div>
              </div>

              <div className="space-y-4 p-6">
                <div className="flex items-center gap-4">
                  <DateBlock booking={booking} tone={state === "cancelled" || state === "past" ? "quiet" : "live"} />
                  <div>
                    <p className="tabular text-2xl font-bold">
                      {formatKolkataTime(booking.start_at)}–{formatKolkataTime(booking.end_at)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {booking.courtName}{booking.courtSports.length ? ` · ${booking.courtSports.join(", ")}` : ""}
                    </p>
                    {state === "upcoming" && <p className="mt-1 text-sm font-medium">Starts in {startsIn(booking.start_at, now)}</p>}
                  </div>
                </div>
              </div>

              <div className="relative" aria-hidden="true">
                <div className="mx-6 border-t-2 border-dashed border-border" />
                <span className="absolute -left-3.5 -top-3.5 size-7 rounded-full border border-border bg-background" />
                <span className="absolute -right-3.5 -top-3.5 size-7 rounded-full border border-border bg-background" />
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-6">
                <Fact label="Booking code"><span className="tabular text-lg tracking-wider">{bookingCode(booking.id)}</span></Fact>
                <Fact label={state === "cancelled" ? "Refunded to wallet" : "Paid from wallet"}>
                  <span className="tabular">{formatInr(booking.total_amount)}</span>
                </Fact>
                {booking.turfAddress && (
                  <div className="col-span-2">
                    <Fact label="Venue">{booking.turfAddress}</Fact>
                  </div>
                )}
              </dl>
            </article>

            {state === "payment" && (
              <Button asChild size="lg" className="w-full bg-forest text-forest-foreground hover:bg-forest/90">
                <Link to="/checkout/$bookingId" params={{ bookingId: booking.id }}>Finish payment</Link>
              </Button>
            )}

            {(state === "upcoming" || state === "live" || state === "past") && (
              <div className="grid grid-cols-3 gap-2">
                <Button asChild variant="outline" className="h-auto flex-col gap-1.5 py-3">
                  <a href={mapsUrl(booking)} target="_blank" rel="noreferrer">
                    <Navigation aria-hidden="true" />
                    <span className="text-xs">Directions</span>
                  </a>
                </Button>
                <Button variant="outline" className="h-auto flex-col gap-1.5 py-3" onClick={addToCalendar} disabled={state === "past"}>
                  <CalendarPlus aria-hidden="true" />
                  <span className="text-xs">Add to calendar</span>
                </Button>
                <Button variant="outline" className="h-auto flex-col gap-1.5 py-3" onClick={() => void share()}>
                  <Share2 aria-hidden="true" />
                  <span className="text-xs">Share</span>
                </Button>
              </div>
            )}

            {state === "past" && (
              <Button size="lg" className="w-full" onClick={() => void navigate({ to: "/turfs/$id", params: { id: booking.turfId } })}>
                Book this turf again
              </Button>
            )}

            {(state === "upcoming" || state === "live") && (
              <section aria-label="Good to know" className="space-y-1.5 rounded-2xl border border-border p-5 text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">Good to know</p>
                <p>Reach 10 minutes early and quote your booking code at the venue.</p>
                <p>Cancel any time before the game starts for a full refund to your wallet.</p>
              </section>
            )}

            {cancellable && (
              <Button variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
                Cancel booking
              </Button>
            )}
          </>
        )}
      </main>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              {booking
                ? `${booking.turfName} · ${formatKolkataDate(booking.start_at)} · ${formatKolkataTime(booking.start_at)}. ${formatInr(booking.total_amount)} will be refunded to your wallet and the slot opens up for other players.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep booking</AlertDialogCancel>
            <AlertDialogAction disabled={cancel.isPending} onClick={() => cancel.mutate()}>
              {cancel.isPending ? "Cancelling…" : "Cancel booking"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
