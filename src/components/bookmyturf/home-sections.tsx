import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Copy, MapPin, Search, Trophy } from "lucide-react";
import { toast } from "sonner";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const HOME_SPORTS = [
  "All sports",
  "Football",
  "Cricket",
  "Pickleball",
  "Badminton",
  "Tennis",
] as const;

export type TurfFilter = "all" | "under-1000" | "floodlights" | "parking";

export const TURF_FILTERS: { id: TurfFilter; label: string }[] = [
  { id: "all", label: "All turfs" },
  { id: "under-1000", label: "Under ₹1,000" },
  { id: "floodlights", label: "Floodlights" },
  { id: "parking", label: "Parking" },
];

type SearchBarProps = {
  city: string;
  sport: string;
  onCityChange: (value: string) => void;
  onSportChange: (value: string) => void;
  onSearch: () => void;
};

export function HomeSearchBar({
  city,
  sport,
  onCityChange,
  onSportChange,
  onSearch,
}: SearchBarProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch();
  };
  return (
    <form
      onSubmit={submit}
      aria-label="Find a turf"
      className="grid gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm md:grid-cols-[1.4fr_1fr_auto] md:items-stretch"
    >
      <div className="flex items-center gap-3 rounded-xl px-4 py-2 focus-within:ring-2 focus-within:ring-ring md:border-r md:border-border md:rounded-r-none">
        <MapPin className="size-5 shrink-0 text-forest" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <label htmlFor="home-city" className="block text-xs font-medium text-muted-foreground">
            Where
          </label>
          <Input
            id="home-city"
            value={city}
            onChange={(event) => onCityChange(event.target.value)}
            placeholder="Enter a city"
            autoComplete="address-level2"
            className="h-7 border-0 bg-transparent p-0 text-base font-semibold shadow-none focus-visible:ring-0"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl px-4 py-2">
        <Trophy className="size-5 shrink-0 text-forest" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <label htmlFor="home-sport" className="block text-xs font-medium text-muted-foreground">
            Sport
          </label>
          <Select value={sport} onValueChange={onSportChange}>
            <SelectTrigger
              id="home-sport"
              className="h-7 w-full border-0 bg-transparent p-0 text-base font-semibold shadow-none focus:ring-0"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOME_SPORTS.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="h-14 rounded-xl bg-lime px-8 text-base font-semibold text-lime-foreground hover:bg-lime/85 md:h-auto"
      >
        <Search aria-hidden="true" />
        Find my turf
        <ArrowRight aria-hidden="true" />
      </Button>
    </form>
  );
}

export function FilterChips({
  value,
  onChange,
}: {
  value: TurfFilter;
  onChange: (value: TurfFilter) => void;
}) {
  return (
    <div role="group" aria-label="Filter turfs" className="flex flex-wrap gap-2">
      {TURF_FILTERS.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={
              "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
              (active
                ? "border-forest bg-forest text-forest-foreground"
                : "border-border bg-card text-foreground hover:bg-accent")
            }
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function PromoBanner() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText("PLAY20");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the code. Select it and copy manually.");
    }
  };
  return (
    <section aria-labelledby="promo-title" className="bg-mist px-5 py-4 sm:px-8">
      <div className="mx-auto grid max-w-7xl gap-6 rounded-3xl bg-lime p-6 text-lime-foreground sm:p-9 md:grid-cols-[1.2fr_1fr_auto] md:items-center md:gap-10">
        <div>
          <p className="text-sm font-semibold">New here? Game on.</p>
          <h2 id="promo-title" className="mt-2 text-4xl font-bold leading-[1.05] sm:text-5xl">
            Your first game.
            <br />
            On a better deal.
          </h2>
          <p className="mt-3 text-sm">A little nudge to get you back on the field.</p>
        </div>
        <div className="md:border-l md:border-lime-foreground/20 md:pl-10">
          <p className="text-4xl font-bold">20% off</p>
          <p className="mt-1 text-sm">your first booking. Save up to ₹300.</p>
          <button
            type="button"
            onClick={() => void copy()}
            className="mt-4 inline-flex min-h-11 items-center gap-3 rounded-lg border border-dashed border-lime-foreground/50 bg-lime-foreground/5 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-foreground"
            aria-label="Copy code PLAY20"
          >
            Use PLAY20
            {copied ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <div>
          <Button
            asChild
            size="lg"
            className="h-14 w-full rounded-xl bg-forest px-7 text-base font-semibold text-forest-foreground hover:bg-forest/90 md:w-auto"
          >
            <Link to="/" hash="turfs">
              Book your first game
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <p className="mt-3 text-xs">New players only. Terms apply.</p>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  {
    q: "How do I book a turf?",
    a: "Pick a turf, choose a court and a date, then select an open slot. We hold it for you for 10 minutes. You can find it any time under My bookings.",
  },
  {
    q: "Can I cancel or reschedule a booking?",
    a: "You can cancel from My bookings. Rescheduling isn't available yet, so cancel and book a new slot instead.",
  },
  {
    q: "Do I need a full team to play?",
    a: "No. Book a court for any group size. Each turf lists the sports and court sizes it offers.",
  },
  {
    q: "What should I bring to the venue?",
    a: "Sports shoes, water and your own kit. The turf page lists amenities such as parking and floodlights.",
  },
];

export function FaqSection() {
  return (
    <section id="how" aria-labelledby="faq-title" className="bg-background px-5 py-16 sm:px-8">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 id="faq-title" className="text-4xl font-bold leading-tight sm:text-5xl">
            A few things before kick-off.
          </h2>
          <p className="mt-3 text-muted-foreground">Less guesswork. More game time.</p>
        </div>
        <Accordion type="single" collapsible defaultValue="item-0" className="space-y-3">
          {FAQ.map((item, index) => (
            <AccordionItem
              key={item.q}
              value={`item-${index}`}
              className="rounded-xl border border-border bg-card px-5 data-[state=open]:bg-mist"
            >
              <AccordionTrigger className="py-4 text-left text-base font-semibold hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="text-sm leading-6 text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-forest text-forest-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-2xl font-bold">BookMyTurf</p>
          <p className="mt-2 font-semibold text-lime">Less scroll. More sport.</p>
          <p className="mt-3 max-w-xs text-sm leading-6 text-forest-foreground/75">
            Great grounds. Good people. More reasons to get out and play.
          </p>
        </div>
        <nav aria-label="Discover">
          <h2 className="text-sm font-semibold">Discover</h2>
          <ul className="mt-4 space-y-3 text-sm text-forest-foreground/75">
            <li>
              <Link to="/" hash="turfs" className="hover:text-forest-foreground">
                Find a turf
              </Link>
            </li>
            <li>
              <Link to="/bookings" className="hover:text-forest-foreground">
                My bookings
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="For turf owners">
          <h2 className="text-sm font-semibold">For turf owners</h2>
          <ul className="mt-4 space-y-3 text-sm text-forest-foreground/75">
            <li>
              <Link to="/signup" className="hover:text-forest-foreground">
                List your turf
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-forest-foreground">
                Owner log in
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-forest-foreground/15 px-5 py-5 sm:px-8">
        <p className="mx-auto max-w-7xl text-xs text-forest-foreground/70">
          © {new Date().getFullYear()} BookMyTurf. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
