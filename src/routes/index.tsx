import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircleDot, MapPin, Search } from "lucide-react";

import kolkataTurfImage from "@/assets/kolkata-turf-courts.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const sports = ["All sports", "Football", "Cricket", "Pickleball", "Badminton", "Tennis"];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BookMyTurf | Sports Turfs in Kolkata" },
      {
        name: "description",
        content: "Discover sports turfs around Kolkata on BookMyTurf.",
      },
      { property: "og:title", content: "BookMyTurf | Sports Turfs in Kolkata" },
      {
        property: "og:description",
        content: "Discover sports turfs around Kolkata on BookMyTurf.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [city, setCity] = useState("Kolkata");
  const [sport, setSport] = useState("All sports");
  const [searchedCity, setSearchedCity] = useState("Kolkata");
  const [searchedSport, setSearchedSport] = useState("All sports");

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextCity = city.trim() || "Kolkata";
    setCity(nextCity);
    setSearchedCity(nextCity);
    setSearchedSport(sport);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5" aria-label="BookMyTurf home">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <CircleDot className="size-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold">BookMyTurf</span>
          </Link>
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link to="/" hash="turfs">
              Explore turfs <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="sm:hidden">
            <Link to="/" hash="turfs">Explore</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl gap-9 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[0.94fr_1.06fr] lg:items-center lg:gap-12 lg:py-14">
          <div className="flex flex-col justify-center">
            <p className="flex items-center gap-2 text-sm font-semibold text-primary">
              <MapPin className="size-4" aria-hidden="true" />
              SPORTS TURFS IN INDIA
            </p>
            <h1 className="mt-4 text-5xl font-bold leading-[1.05] text-foreground">
              Find your next game.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-7 text-muted-foreground">
              Discover local grounds for football, cricket, and more.
            </p>

            <form
              className="search-panel mt-8 rounded-2xl border border-border bg-card p-4"
              onSubmit={handleSearch}
            >
              <label htmlFor="city-search" className="text-sm font-semibold text-foreground">
                Where do you want to play?
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="city-search"
                  className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  placeholder="Enter a city"
                  autoComplete="address-level2"
                />
              </div>

              <fieldset className="mt-4">
                <legend className="mb-2 text-sm font-semibold text-foreground">Choose a sport</legend>
                <div className="flex flex-wrap gap-2">
                  {sports.map((item) => (
                    <Button
                      key={item}
                      type="button"
                      variant={sport === item ? "default" : "outline"}
                      size="sm"
                      className="sport-chip px-3"
                      data-active={sport === item}
                      aria-pressed={sport === item}
                      onClick={() => setSport(item)}
                    >
                      {item}
                    </Button>
                  ))}
                </div>
              </fieldset>

              <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl sm:w-auto">
                <Search aria-hidden="true" />
                Explore turfs
              </Button>
            </form>
          </div>

          <figure className="relative aspect-[1.16/1] overflow-hidden rounded-2xl bg-muted shadow-sm sm:aspect-[1.45/1] lg:aspect-[1.1/1]">
            <img
              className="size-full object-cover"
              src={kolkataTurfImage}
              alt="A green outdoor sports turf with white court markings and floodlights in Kolkata"
              fetchPriority="high"
            />
            <figcaption className="absolute bottom-4 left-4 flex items-center gap-2 rounded-lg border border-border/70 bg-card/95 px-3 py-2 text-sm font-medium text-foreground shadow-sm">
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              Kolkata, West Bengal
            </figcaption>
          </figure>
        </section>

        <section id="turfs" className="border-t border-border bg-secondary/40">
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-primary">THE LOCAL LINEUP</p>
                <h2 className="mt-2 text-3xl font-bold">Turfs near {searchedCity}</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                {searchedSport === "All sports" ? "All sports" : searchedSport}
              </p>
            </div>

            <div className="mt-8 flex min-h-64 flex-col items-center justify-center border-t border-border px-4 py-12 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-accent text-primary">
                <MapPin className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-xl font-semibold">No turfs listed in {searchedCity} yet</h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Try another city or check back as local venues join BookMyTurf.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
