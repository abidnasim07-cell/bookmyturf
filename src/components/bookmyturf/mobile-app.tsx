import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Armchair,
  ArrowLeft,
  Bath,
  CircleDot,
  Cctv,
  Coffee,
  Droplets,
  Dumbbell,
  HeartPulse,
  House,
  Lightbulb,
  MapPin,
  ParkingSquare,
  Search,
  Shirt,
  Ticket,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { SportArt } from "@/components/bookmyturf/sport-art";
import {
  formatInr,
  formatKolkataDate,
  friendlyError,
  holdSlot,
  playerSlotQueryOptions,
  todayInKolkata,
  type Slot,
  type TurfDetail,
  type TurfListing,
} from "@/lib/bookmyturf";
import { walletQueryOptions } from "@/lib/wallet";

/* ------------------------------------------------------------------ shared pieces */

/** Floating bottom navigation, phones only. Pages using it need about 7rem of bottom padding. */
export function MobileTabBar() {
  const items = [
    { to: "/", label: "Home", icon: House, exact: true },
    { to: "/bookings", label: "Bookings", icon: Ticket, exact: false },
    { to: "/wallet", label: "Wallet", icon: Wallet, exact: false },
  ] as const;
  return (
    <nav
      aria-label="App"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-forest p-1.5 shadow-xl">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              aria-label={item.label}
              className="flex size-12 items-center justify-center rounded-full text-forest-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
              activeProps={{ className: "bg-lime text-lime-foreground" }}
            >
              <Icon className="size-5" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function TopBar({ title, onBack, backTo }: { title: string; onBack?: () => void; backTo?: "/" }) {
  const circle =
    "flex size-10 items-center justify-center rounded-full bg-card shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return (
    <header className="sticky top-0 z-30 grid grid-cols-[2.5rem_1fr_2.5rem] items-center bg-background/95 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
      {backTo ? (
        <Link to={backTo} aria-label="Back" className={circle}>
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
      ) : (
        <button type="button" aria-label="Back" onClick={onBack} className={circle}>
          <ArrowLeft className="size-5" aria-hidden="true" />
        </button>
      )}
      <h1 className="text-center text-base font-semibold">{title}</h1>
      <span aria-hidden="true" />
    </header>
  );
}

const CATEGORIES = ["Football", "Cricket", "Badminton", "Pickleball", "Tennis"];

/** Free-to-use photos from Unsplash (Unsplash License). If one cannot load, the illustrated tile underneath shows instead. */
const CATEGORY_PHOTO: Record<string, string> = {
  Football: "photo-1605160432130-eb20382fc58f",
  Cricket: "photo-1531415074968-036ba1b575da",
  Badminton: "photo-1521537634581-0dced2fee2ef",
  Pickleball: "photo-1659318006095-4d44845f3a1b",
  Tennis: "photo-1602211847326-dd96f7c45f10",
};

function CategoryTile({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);
  const photo = CATEGORY_PHOTO[name];
  return (
    <>
      <SportArt sport={name} className="absolute inset-0 size-full" />
      {photo && !failed && (
        <img
          src={`https://images.unsplash.com/${photo}?auto=format&fit=crop&w=320&h=420&q=70`}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </>
  );
}

function priceLine(listing: TurfListing): string {
  const minutes = listing.courts[0]?.slot_minutes ?? 60;
  return listing.fromPrice === null ? "Price on request" : `${formatInr(listing.fromPrice)} / ${minutes} min`;
}

function Photo({ src, alt, className }: { src: string | undefined; alt: string; className: string }) {
  return src ? (
    <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />
  ) : (
    <div className={`pitch-fallback flex items-center justify-center text-lime ${className}`} role="img" aria-label={`${alt}, no photo yet`}>
      <MapPin className="size-7" aria-hidden="true" />
    </div>
  );
}

/* ------------------------------------------------------------------ home */

type MobileHomeProps = {
  listings: TurfListing[] | undefined;
  isPending: boolean;
  error: unknown;
  search: string;
  onSearch: (value: string) => void;
  sport: string;
  onSport: (value: string) => void;
  area: string;
  onArea: (value: string) => void;
};

function HomeWalletChip() {
  const { user, role, loading } = useAuth();
  const { data: balance } = useQuery({ ...walletQueryOptions(user?.id ?? ""), enabled: Boolean(user) && role === "player" });
  if (loading) return null;
  if (!user) {
    return (
      <Link to="/login" className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-forest-foreground">
        Sign in
      </Link>
    );
  }
  if (role !== "player") return null;
  return (
    <Link to="/wallet" className="flex min-h-11 items-center gap-2 rounded-full bg-card px-3.5 text-sm font-semibold shadow-sm">
      <Wallet className="size-4" aria-hidden="true" />
      <span className="tabular">{balance === undefined ? "…" : formatInr(balance)}</span>
    </Link>
  );
}

export function MobileHome({ listings, isPending, error, search, onSearch, sport, onSport, area, onArea }: MobileHomeProps) {
  const areas = useMemo(
    () => [...new Set((listings ?? []).map((item) => item.turf.area).filter(Boolean))].sort(),
    [listings],
  );
  const q = search.trim().toLowerCase();
  const shown = (listings ?? []).filter(
    (item) =>
      (!area || item.turf.area === area) &&
      (!q || [item.turf.name, item.turf.area, item.turf.address, item.turf.city].some((v) => v.toLowerCase().includes(q))),
  );

  return (
    <div className="min-h-dvh bg-background pb-28 text-foreground md:hidden">
      <div className="rounded-b-[2rem] bg-gradient-to-b from-lime/70 via-lime/25 to-background px-5 pb-6 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="mb-5 flex items-center justify-between">
          <span className="flex items-center gap-2 font-bold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-forest text-lime">
              <CircleDot className="size-5" aria-hidden="true" />
            </span>
            BookMyTurf
          </span>
          <HomeWalletChip />
        </div>
        <h1 className="sr-only">Find and book a sports turf</h1>
        <form role="search" onSubmit={(event) => event.preventDefault()} className="flex items-center gap-3 rounded-full bg-card p-1.5 shadow-sm">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lime text-lime-foreground">
            <Search className="size-5" aria-hidden="true" />
          </span>
          <label htmlFor="m-search" className="sr-only">Search your favorite turf</label>
          <input
            id="m-search"
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search your favorite turf"
            className="h-11 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none placeholder:text-muted-foreground"
          />
        </form>
      </div>

      <section aria-labelledby="m-cats" className="mt-2 px-5">
        <h2 id="m-cats" className="text-lg font-bold">Turf Categories</h2>
        <div className="-mx-5 mt-3 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2">
          {CATEGORIES.map((name) => {
            const active = sport === name;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => onSport(active ? "All sports" : name)}
                className={
                  "relative h-36 w-28 shrink-0 snap-start overflow-hidden rounded-2xl bg-forest text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                  (active ? "ring-4 ring-lime" : "")
                }
              >
                <CategoryTile name={name} />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pb-2.5 pt-8 text-sm font-semibold text-white">{name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="m-near" className="mt-6">
        <div className="flex items-center justify-between px-5">
          <h2 id="m-near" className="text-lg font-bold">Turfs near you</h2>
          {(sport !== "All sports" || area || q) && (
            <button
              type="button"
              className="text-sm font-medium text-muted-foreground underline"
              onClick={() => { onSport("All sports"); onArea(""); onSearch(""); }}
            >
              Clear filters
            </button>
          )}
        </div>
        {isPending ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">Loading turfs…</p>
        ) : error ? (
          <p role="alert" className="px-5 py-10 text-center text-sm text-destructive">Could not load turfs. Pull to refresh.</p>
        ) : !shown.length ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No turfs match. Try another sport or area.</p>
        ) : (
          <div className="mt-3 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-3">
            {shown.map((item) => (
              <Link
                key={item.turf.id}
                to="/turfs/$id"
                params={{ id: item.turf.id }}
                className="w-[16.5rem] shrink-0 snap-start rounded-3xl bg-card p-2.5 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Photo src={item.turf.photos[0]} alt={item.turf.name} className="aspect-[1.45/1] w-full rounded-2xl" />
                <div className="px-1.5 pb-1.5 pt-3">
                  <h3 className="truncate font-bold">{item.turf.name}</h3>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {[item.turf.area, item.turf.city].filter(Boolean).join(", ")}
                  </p>
                  <p className="tabular mt-2 text-base font-bold">{priceLine(item)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {areas.length > 0 && (
        <section aria-labelledby="m-areas" className="mt-4 px-5">
          <h2 id="m-areas" className="text-lg font-bold">Explore by areas</h2>
          <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-2">
            {areas.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={area === name}
                onClick={() => onArea(area === name ? "" : name)}
                className={
                  "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                  (area === name ? "bg-forest text-forest-foreground" : "bg-card")
                }
              >
                <MapPin className="size-4" aria-hidden="true" />
                {name}
              </button>
            ))}
          </div>
        </section>
      )}

      {shown.length > 0 && (
        <section aria-labelledby="m-all" className="mt-4 px-5">
          <h2 id="m-all" className="text-lg font-bold">All turfs</h2>
          <ul className="mt-3 space-y-3">
            {shown.map((item) => (
              <li key={item.turf.id}>
                <Link
                  to="/turfs/$id"
                  params={{ id: item.turf.id }}
                  className="flex items-center gap-3 rounded-2xl bg-card p-2.5 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Photo src={item.turf.photos[0]} alt={item.turf.name} className="size-20 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{item.turf.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[item.turf.area, item.turf.city].filter(Boolean).join(", ")}
                    </span>
                    <span className="tabular mt-1 block text-sm font-bold">{priceLine(item)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <MobileTabBar />
    </div>
  );
}

/* ------------------------------------------------------------------ turf details + slot picking */

const FACILITY_ICON: Record<string, LucideIcon> = {
  Parking: ParkingSquare,
  Washroom: Bath,
  Floodlights: Lightbulb,
  "Drinking water": Droplets,
  "Changing room": Shirt,
  Cafeteria: Coffee,
  "Equipment rental": Dumbbell,
  "First aid": HeartPulse,
  CCTV: Cctv,
  "Seating area": Armchair,
};

type Period = "Morning" | "Afternoon" | "Night";
const PERIODS: { id: Period; test: (hour: number) => boolean }[] = [
  { id: "Morning", test: (h) => h < 12 },
  { id: "Afternoon", test: (h) => h >= 12 && h < 17 },
  { id: "Night", test: (h) => h >= 17 },
];
const hourOf = (slot: Slot) => Number(formatKolkataDate(slot.slot_start, "H"));
const clock = (value: string) => formatKolkataDate(value, "HH:mm");

function nextDays(count: number): { key: string; weekday: string; day: string }[] {
  const base = new Date(`${todayInKolkata()}T12:00:00+05:30`).getTime();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(base + index * 86_400_000);
    return { key: formatKolkataDate(date, "yyyy-MM-dd"), weekday: formatKolkataDate(date, "EEE"), day: formatKolkataDate(date, "d") };
  });
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-background via-background to-background/0 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
      {children}
    </div>
  );
}

const ctaClass =
  "flex h-14 w-full items-center justify-center rounded-full bg-lime text-base font-semibold text-lime-foreground shadow-md transition-opacity disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function MobileTurfFlow({ detail }: { detail: TurfDetail }) {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<"details" | "slots">("details");
  const [courtChoice, setCourtChoice] = useState("");
  const [date, setDate] = useState(todayInKolkata());
  const [periodChoice, setPeriodChoice] = useState<Period | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);

  const { turf } = detail;
  const courts = detail.courts.filter((item) => item.is_active);
  const court = courts.find((item) => item.id === courtChoice) ?? courts[0];
  const canBook = Boolean(user) && role === "player";
  const days = useMemo(() => nextDays(14), []);
  const lowest = court?.pricingRules.length ? Math.min(...court.pricingRules.map((rule) => rule.price_per_slot)) : null;

  const slotsQuery = useQuery({
    ...playerSlotQueryOptions(court?.id ?? "none", date),
    enabled: step === "slots" && canBook && Boolean(court),
    placeholderData: keepPreviousData,
  });
  const slots = slotsQuery.data ?? [];
  const firstWithSlots = PERIODS.find((p) => slots.some((slot) => p.test(hourOf(slot))))?.id ?? "Morning";
  const period = periodChoice ?? firstWithSlots;
  const inPeriod = slots.filter((slot) => PERIODS.find((p) => p.id === period)!.test(hourOf(slot)));

  const hold = useMutation({
    mutationFn: (slot: Slot) => holdSlot(court!.id, slot.slot_start, slot.slot_end),
    onSuccess: async (result, slot) => {
      if (slot.price !== null && result.total !== slot.price) {
        toast.warning(`The price for this slot is now ${formatInr(result.total)}. Check it before you pay.`);
      }
      await queryClient.invalidateQueries({ queryKey: ["player-slots"] });
      await navigate({ to: "/checkout/$bookingId", params: { bookingId: result.id } });
    },
    onError: async (error) => {
      toast.error(friendlyError(error));
      setSelected(null);
      await queryClient.invalidateQueries({ queryKey: ["player-slots"] });
    },
  });

  if (step === "details") {
    const facilities = turf.amenities;
    return (
      <div className="min-h-dvh bg-background pb-32 text-foreground">
        <TopBar title="Turf Details" backTo="/" />
        <main className="space-y-5 px-5">
          {turf.photos.length > 1 ? (
            <div className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5">
              {turf.photos.map((photo, index) => (
                <img key={photo} src={photo} alt={`${turf.name} photo ${index + 1}`} className="aspect-[1.25/1] w-full shrink-0 snap-center rounded-3xl object-cover" />
              ))}
            </div>
          ) : (
            <Photo src={turf.photos[0]} alt={turf.name} className="aspect-[1.25/1] w-full rounded-3xl" />
          )}

          <div className="text-center">
            <h2 className="text-xl font-bold">{turf.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {turf.address}{turf.area ? `, ${turf.area}` : ""}, {turf.city}
            </p>
            {lowest !== null && (
              <p className="tabular mt-2 text-lg font-bold">
                {formatInr(lowest)} <span className="text-sm font-medium text-muted-foreground">/ {court?.slot_minutes ?? 60} minutes</span>
              </p>
            )}
          </div>

          <button type="button" onClick={() => setStep("slots")} className="h-12 w-full rounded-full bg-card text-sm font-semibold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            Check Slot Availability
          </button>

          {turf.description && (
            <section aria-labelledby="m-about">
              <h3 id="m-about" className="font-semibold">About {turf.name}</h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{turf.description}</p>
            </section>
          )}

          {facilities.length > 0 && (
            <section aria-labelledby="m-fac">
              <h3 id="m-fac" className="font-semibold">Facilities</h3>
              <ul className="mt-3 grid grid-cols-4 gap-3">
                {facilities.map((name) => {
                  const Icon = FACILITY_ICON[name] ?? CircleDot;
                  return (
                    <li key={name} className="flex flex-col items-center gap-1.5 text-center">
                      <span className="flex size-12 items-center justify-center rounded-full bg-lime/30 text-forest">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-medium">{name}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </main>
        <BottomBar>
          <button type="button" className={ctaClass} onClick={() => setStep("slots")} disabled={!courts.length}>
            {courts.length ? "Proceed to Booking" : "No courts yet"}
          </button>
        </BottomBar>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background pb-32 text-foreground">
      <TopBar title="Book Your Slot" onBack={() => setStep("details")} />
      <main className="space-y-5 px-5">
        <div role="group" aria-label="Pick a date" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {days.map((item) => {
            const active = item.key === date;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => { setDate(item.key); setSelected(null); setPeriodChoice(null); }}
                className="flex w-12 shrink-0 flex-col items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="text-xs text-muted-foreground">{item.weekday}</span>
                <span className={"tabular flex size-10 items-center justify-center rounded-full text-sm font-semibold " + (active ? "bg-lime text-lime-foreground" : "bg-card shadow-sm")}>
                  {item.day}
                </span>
              </button>
            );
          })}
        </div>

        {courts.length > 1 && (
          <div role="group" aria-label="Court" className="flex gap-2 overflow-x-auto">
            {courts.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === court?.id}
                onClick={() => { setCourtChoice(item.id); setSelected(null); }}
                className={"min-h-11 shrink-0 rounded-full px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " + (item.id === court?.id ? "bg-forest text-forest-foreground" : "bg-card shadow-sm")}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}

        <h2 className="text-lg font-bold">Pick a Slot</h2>

        {loading ? null : !user ? (
          <div className="rounded-2xl bg-card p-5 text-center shadow-sm">
            <p className="text-sm text-muted-foreground">Log in as a player to see open slots and book.</p>
            <Link to="/login" className="mt-3 inline-flex h-11 items-center rounded-full bg-forest px-6 text-sm font-semibold text-forest-foreground">Log in</Link>
          </div>
        ) : !canBook ? (
          <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground shadow-sm">Booking is available on player accounts.</p>
        ) : (
          <>
            <div role="tablist" aria-label="Time of day" className="grid grid-cols-3 gap-2">
              {PERIODS.map((item) => (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={period === item.id}
                  onClick={() => { setPeriodChoice(item.id); setSelected(null); }}
                  className={"h-11 rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " + (period === item.id ? "bg-forest text-forest-foreground" : "bg-card shadow-sm")}
                >
                  {item.id}
                </button>
              ))}
            </div>

            {slotsQuery.isPending ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Loading slots…</p>
            ) : slotsQuery.error ? (
              <p role="alert" className="py-8 text-center text-sm text-destructive">{friendlyError(slotsQuery.error)}</p>
            ) : !inPeriod.length ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {slots.length ? `No ${period.toLowerCase()} slots. Try another time of day.` : "No slots are open on this date."}
              </p>
            ) : (
              <ul className="grid grid-cols-2 gap-3">
                {inPeriod.map((slot) => {
                  const passed = new Date(slot.slot_start).getTime() <= Date.now();
                  const isSelected = selected?.slot_start === slot.slot_start;
                  return (
                    <li key={slot.slot_start}>
                      <button
                        type="button"
                        disabled={!slot.is_available}
                        aria-pressed={isSelected}
                        onClick={() => setSelected(slot)}
                        className={
                          "flex min-h-[4.5rem] w-full flex-col items-center justify-center gap-0.5 rounded-2xl px-2 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                          (isSelected ? "bg-lime text-lime-foreground shadow-md" : slot.is_available ? "bg-card shadow-sm" : "bg-card/60 text-muted-foreground")
                        }
                      >
                        <span className="tabular text-sm font-semibold">{clock(slot.slot_start)} - {clock(slot.slot_end)}</span>
                        <span className={"text-xs " + (slot.is_available ? "" : "text-destructive")}>
                          {!slot.is_available ? (passed ? "Passed" : "Booked") : slot.price === null ? "No price" : formatInr(slot.price)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </main>
      <BottomBar>
        {!user && !loading ? (
          <Link to="/login" className={ctaClass}>Log in to continue</Link>
        ) : (
          <button type="button" className={ctaClass} disabled={!selected || hold.isPending} onClick={() => selected && hold.mutate(selected)}>
            {hold.isPending ? "Reserving…" : selected?.price != null ? `Continue · ${formatInr(selected.price)}` : "Continue"}
          </button>
        )}
      </BottomBar>
    </div>
  );
}
