import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, CircleDot, Clock3, LogOut, MapPin } from "lucide-react";

import { useAuth } from "@/components/bookmyturf/auth-provider";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  cancelMyBooking,
  formatInr,
  formatKolkataDate,
  formatKolkataTime,
  friendlyError,
  holdSlot,
  myBookingsQueryOptions,
  playerSlotQueryOptions,
  publicTurfsQueryOptions,
  todayInKolkata,
  turfDetailQueryOptions,
  type MyBooking,
  type Slot,
  type TurfListing,
} from "@/lib/bookmyturf";

export function PlayerHeader() {
  const { user, role, loading, signOut } = useAuth();
  const navigate = useNavigate();
  // Owner accounts only use the owner workspace, so send them back whenever they land on a player page.
  useEffect(() => {
    if (role === "owner") void navigate({ to: "/owner", replace: true });
  }, [role, navigate]);
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5" aria-label="BookMyTurf home">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <CircleDot className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold">BookMyTurf</span>
        </Link>
        <nav className="flex items-center gap-2" aria-label="Account">
          {loading ? null : user ? (
            <>
              {role === "owner" ? (
                <Button asChild variant="ghost" size="sm"><Link to="/owner">Owner workspace</Link></Button>
              ) : (
                <Button asChild variant="ghost" size="sm"><Link to="/bookings">My bookings</Link></Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void signOut().catch((error: unknown) => toast.error(friendlyError(error)))}
              >
                <LogOut aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm"><Link to="/login">Log in</Link></Button>
              <Button asChild size="sm"><Link to="/signup">Sign up</Link></Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function TurfCard({ listing }: { listing: TurfListing }) {
  const { turf, sports, fromPrice, courts } = listing;
  return (
    <Link to="/turfs/$id" params={{ id: turf.id }} className="group block">
      <Card className="overflow-hidden rounded-2xl border-border shadow-sm transition-shadow group-hover:shadow-md">
        <div className="aspect-[1.7/1] bg-secondary">
          {turf.photos[0] ? (
            <img src={turf.photos[0]} alt={turf.name} className="size-full object-cover" loading="lazy" />
          ) : (
            <div className="flex size-full items-center justify-center text-primary">
              <MapPin className="size-8" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="space-y-3 p-4">
          <div>
            <h3 className="truncate text-lg font-semibold">{turf.name}</h3>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {turf.area ? `${turf.area}, ` : ""}
              {turf.city}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sports.slice(0, 4).map((sport) => (
              <Badge key={sport} variant="secondary">{sport}</Badge>
            ))}
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{courts.length} {courts.length === 1 ? "court" : "courts"}</span>
            <span className="font-semibold">{fromPrice === null ? "Price on request" : `From ${formatInr(fromPrice)}`}</span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

export function PublicTurfList({ city, sport }: { city: string; sport: string }) {
  const { data, isPending, error } = useQuery(publicTurfsQueryOptions(city, sport));
  if (isPending) {
    return <p className="mt-8 border-t border-border py-12 text-center text-sm text-muted-foreground">Loading turfs…</p>;
  }
  if (error) {
    return <p role="alert" className="mt-8 border-t border-border py-12 text-center text-sm text-destructive">{friendlyError(error)}</p>;
  }
  if (!data?.length) {
    return (
      <div className="mt-8 flex min-h-64 flex-col items-center justify-center border-t border-border px-4 py-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent text-primary">
          <MapPin className="size-6" aria-hidden="true" />
        </span>
        <h3 className="mt-4 text-xl font-semibold">No turfs listed in {city} yet</h3>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Try another city or check back as local venues join BookMyTurf.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-8 grid gap-5 border-t border-border pt-8 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((listing) => <TurfCard key={listing.turf.id} listing={listing} />)}
    </div>
  );
}

function SlotButton({ slot, selected, onSelect }: { slot: Slot; selected: boolean; onSelect: () => void }) {
  const disabled = !slot.is_available || slot.price === null;
  return (
    <Button
      type="button"
      variant={selected ? "default" : "outline"}
      disabled={disabled}
      aria-pressed={selected}
      className="h-auto flex-col gap-0.5 py-3"
      onClick={onSelect}
    >
      <span className="font-semibold">{formatKolkataTime(slot.slot_start)}</span>
      <span className="text-xs font-normal">
        {!slot.is_available ? "Unavailable" : slot.price === null ? "No price" : formatInr(slot.price)}
      </span>
    </Button>
  );
}

export function TurfPublicPage({ id }: { id: string }) {
  const { data: detail } = useSuspenseQuery(turfDetailQueryOptions(id));
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [courtChoice, setCourtChoice] = useState("");
  const [date, setDate] = useState(todayInKolkata());
  const [selected, setSelected] = useState<Slot | null>(null);

  const courts = detail?.courts.filter((court) => court.is_active) ?? [];
  const court = courts.find((item) => item.id === courtChoice) ?? courts[0];
  const canBook = Boolean(user) && role === "player";
  const slotsQuery = useQuery({
    ...playerSlotQueryOptions(court?.id ?? "none", date),
    enabled: canBook && Boolean(court),
    placeholderData: keepPreviousData,
  });

  const hold = useMutation({
    mutationFn: (slot: Slot) => holdSlot(court!.id, slot.slot_start, slot.slot_end),
    onSuccess: async () => {
      toast.success("Slot held for 10 minutes.");
      setSelected(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["player-slots"] }),
        queryClient.invalidateQueries({ queryKey: ["my-bookings"] }),
      ]);
      await navigate({ to: "/bookings" });
    },
    onError: async (error) => {
      toast.error(friendlyError(error));
      setSelected(null);
      await queryClient.invalidateQueries({ queryKey: ["player-slots"] });
    },
  });

  if (!detail) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <PlayerHeader />
        <main className="mx-auto max-w-3xl px-5 py-16 text-center">
          <h1 className="text-2xl font-bold">Turf not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">This turf may have been removed or hidden.</p>
          <Button asChild className="mt-6"><Link to="/">Browse turfs</Link></Button>
        </main>
      </div>
    );
  }

  const { turf } = detail;
  const lowestPrice = court?.pricingRules.length ? Math.min(...court.pricingRules.map((rule) => rule.price_per_slot)) : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PlayerHeader />
      <main className="mx-auto max-w-7xl space-y-8 px-5 py-8 sm:px-8">
        <Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft aria-hidden="true" />All turfs</Link></Button>

        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-6">
            {turf.photos.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {turf.photos.slice(0, 4).map((photo, index) => (
                  <img
                    key={photo}
                    src={photo}
                    alt={`${turf.name} photo ${index + 1}`}
                    className={`aspect-[1.7/1] w-full rounded-xl object-cover ${index === 0 ? "sm:col-span-2" : ""}`}
                  />
                ))}
              </div>
            ) : (
              <div className="flex aspect-[2.2/1] items-center justify-center rounded-xl bg-secondary text-primary">
                <MapPin className="size-10" aria-hidden="true" />
              </div>
            )}
            <div>
              <h1 className="text-3xl font-bold">{turf.name}</h1>
              <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {turf.address}
                {turf.area ? `, ${turf.area}` : ""}, {turf.city}
              </p>
            </div>
            {turf.description && <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{turf.description}</p>}
            {turf.amenities.length > 0 && (
              <section className="border-t border-border pt-5">
                <h2 className="font-semibold">Amenities</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {turf.amenities.map((item) => <Badge key={item} variant="secondary">{item}</Badge>)}
                </div>
              </section>
            )}
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            <Card className="space-y-5 rounded-2xl p-5 shadow-sm">
              <div>
                <h2 className="text-xl font-semibold">Book a slot</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {lowestPrice === null ? "Pick a court and date." : `Prices from ${formatInr(lowestPrice)} per slot.`}
                </p>
              </div>

              {!courts.length ? (
                <p className="text-sm text-muted-foreground">This turf has no active courts yet.</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Court</p>
                    <div className="flex flex-wrap gap-2">
                      {courts.map((item) => (
                        <Button
                          key={item.id}
                          type="button"
                          size="sm"
                          variant={item.id === court?.id ? "default" : "outline"}
                          aria-pressed={item.id === court?.id}
                          onClick={() => { setCourtChoice(item.id); setSelected(null); }}
                        >
                          {item.name}
                        </Button>
                      ))}
                    </div>
                    {court && (
                      <p className="text-xs text-muted-foreground">
                        {court.sports.join(" · ") || "Multi-sport"} · {court.slot_minutes} min slots
                      </p>
                    )}
                  </div>

                  {loading ? null : !user ? (
                    <div className="rounded-xl border border-border p-4 text-center">
                      <p className="text-sm text-muted-foreground">Log in as a player to see open slots and book.</p>
                      <div className="mt-3 flex justify-center gap-2">
                        <Button asChild size="sm"><Link to="/login">Log in</Link></Button>
                        <Button asChild variant="outline" size="sm"><Link to="/signup">Sign up</Link></Button>
                      </div>
                    </div>
                  ) : !canBook ? (
                    <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                      Booking is available on player accounts. Owner accounts manage turfs from the owner workspace.
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <label htmlFor="booking-date" className="text-sm font-medium">Date</label>
                        <Input
                          id="booking-date"
                          type="date"
                          min={todayInKolkata()}
                          value={date}
                          onChange={(event) => { setDate(event.target.value || todayInKolkata()); setSelected(null); }}
                        />
                      </div>
                      {slotsQuery.isPending ? (
                        <p className="text-sm text-muted-foreground">Loading slots…</p>
                      ) : slotsQuery.error ? (
                        <p role="alert" className="text-sm text-destructive">{friendlyError(slotsQuery.error)}</p>
                      ) : slotsQuery.data?.length ? (
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {slotsQuery.data.map((slot) => (
                            <SlotButton
                              key={slot.slot_start}
                              slot={slot}
                              selected={selected?.slot_start === slot.slot_start}
                              onSelect={() => setSelected(slot)}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No slots are open on this date.</p>
                      )}
                      {selected && (
                        <div className="space-y-3 border-t border-border pt-4">
                          <p className="text-sm">
                            {formatKolkataDate(selected.slot_start)} · {formatKolkataTime(selected.slot_start)}–{formatKolkataTime(selected.slot_end)}
                            {selected.price !== null && <span className="font-semibold"> · {formatInr(selected.price)}</span>}
                          </p>
                          <Button className="w-full" disabled={hold.isPending} onClick={() => hold.mutate(selected)}>
                            {hold.isPending ? "Holding slot…" : "Hold this slot"}
                          </Button>
                          <p className="text-xs text-muted-foreground">The slot is held for 10 minutes.</p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
}

function bookingStatusLabel(booking: MyBooking, now: number): { label: string; className: string } {
  if (booking.status === "held") {
    const expired = booking.hold_expires_at ? new Date(booking.hold_expires_at).getTime() <= now : false;
    return expired
      ? { label: "Hold expired", className: "bg-muted text-muted-foreground" }
      : { label: "Held", className: "bg-status-held/15 text-foreground" };
  }
  if (booking.status === "confirmed") return { label: "Confirmed", className: "bg-status-online/10 text-status-online" };
  return { label: "Cancelled", className: "bg-muted text-muted-foreground" };
}

export function MyBookingsPage() {
  const { data: bookings, isPending, error } = useQuery(myBookingsQueryOptions());
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<MyBooking | null>(null);
  const now = Date.now();

  const cancel = useMutation({
    mutationFn: (booking: MyBooking) => cancelMyBooking(booking.id),
    onSuccess: async () => {
      toast.success("Booking cancelled.");
      setCancelling(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["player-slots"] }),
      ]);
    },
    onError: (mutationError) => {
      toast.error(friendlyError(mutationError));
      setCancelling(null);
    },
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PlayerHeader />
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-8 sm:px-8">
        <div>
          <h1 className="text-3xl font-bold">My bookings</h1>
          <p className="mt-2 text-sm text-muted-foreground">Held and confirmed slots, in Kolkata time.</p>
        </div>
        {isPending ? (
          <p className="border-y border-border py-10 text-center text-sm text-muted-foreground">Loading bookings…</p>
        ) : error ? (
          <p role="alert" className="border-y border-border py-10 text-center text-sm text-destructive">{friendlyError(error)}</p>
        ) : !bookings?.length ? (
          <section className="border-y border-border py-12 text-center">
            <p className="font-semibold">No bookings yet</p>
            <Button asChild className="mt-4"><Link to="/">Find a turf</Link></Button>
          </section>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {bookings.map((booking) => {
              const status = bookingStatusLabel(booking, now);
              const activeHold = booking.status === "held" && status.label === "Held";
              const cancellable = (activeHold || booking.status === "confirmed") && new Date(booking.start_at).getTime() > now;
              return (
                <article key={booking.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to="/turfs/$id" params={{ id: booking.turfId }} className="font-semibold hover:underline">{booking.turfName}</Link>
                      <Badge className={status.className}>{status.label}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{booking.courtName}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatKolkataDate(booking.start_at)} · {formatKolkataTime(booking.start_at)}–{formatKolkataTime(booking.end_at)}
                    </p>
                    {activeHold && booking.hold_expires_at && (
                      <p className="flex items-center gap-1.5 text-sm">
                        <Clock3 className="size-4" aria-hidden="true" />
                        Held until {formatKolkataTime(booking.hold_expires_at)}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2 text-sm">
                    <p className="font-semibold">{formatInr(booking.total_amount)}</p>
                    {cancellable && (
                      <Button variant="outline" size="sm" onClick={() => setCancelling(booking)}>Cancel</Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <AlertDialog open={Boolean(cancelling)} onOpenChange={(open) => { if (!open) setCancelling(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling ? `${cancelling.turfName} · ${formatKolkataDate(cancelling.start_at)} · ${formatKolkataTime(cancelling.start_at)}. The slot will open up for other players.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep booking</AlertDialogCancel>
            <AlertDialogAction disabled={cancel.isPending} onClick={() => cancelling && cancel.mutate(cancelling)}>
              Cancel booking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
