import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Zap } from "lucide-react";

import {
  FaqSection,
  FilterChips,
  HomeSearchBar,
  PromoBanner,
  SiteFooter,
  type TurfFilter,
} from "@/components/bookmyturf/home-sections";
import { MobileHome } from "@/components/bookmyturf/mobile-app";
import { PlayerHeader, TurfGrid } from "@/components/bookmyturf/player-pages";
import { publicTurfsQueryOptions, type TurfListing } from "@/lib/bookmyturf";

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

function matchesFilter(listing: TurfListing, filter: TurfFilter): boolean {
  const amenities = listing.turf.amenities.map((item) => item.toLowerCase());
  switch (filter) {
    case "under-1000":
      return listing.fromPrice !== null && listing.fromPrice < 1000;
    case "floodlights":
      return amenities.some((item) => item.includes("floodlight"));
    case "parking":
      return amenities.some((item) => item.includes("parking"));
    default:
      return true;
  }
}

function Index() {
  const [city, setCity] = useState("Kolkata");
  const [sport, setSport] = useState("All sports");
  const [searchedCity, setSearchedCity] = useState("Kolkata");
  const [searchedSport, setSearchedSport] = useState("All sports");
  const [filter, setFilter] = useState<TurfFilter>("all");
  const [mobileSearch, setMobileSearch] = useState("");
  const [mobileArea, setMobileArea] = useState("");

  const { data, isPending, error } = useQuery(publicTurfsQueryOptions(searchedCity, searchedSport));
  const visible = useMemo(() => data?.filter((listing) => matchesFilter(listing, filter)), [data, filter]);

  const handleSearch = () => {
    const nextCity = city.trim() || "Kolkata";
    setCity(nextCity);
    setSearchedCity(nextCity);
    setSearchedSport(sport);
  };

  const count = visible?.length ?? 0;

  return (
    <>
      <MobileHome
        listings={data}
        isPending={isPending}
        error={error}
        search={mobileSearch}
        onSearch={setMobileSearch}
        sport={searchedSport}
        onSport={(value) => {
          setSport(value);
          setSearchedSport(value);
        }}
        area={mobileArea}
        onArea={setMobileArea}
      />
      <div className="hidden min-h-screen bg-background text-foreground md:block">
      <PlayerHeader />

      <main>
        <section className="bg-mist px-5 pb-6 pt-6 sm:px-8 sm:pt-8">
          <div className="mx-auto max-w-7xl">
            <h1 className="sr-only">Find and book a sports turf</h1>
            <HomeSearchBar
              city={city}
              sport={sport}
              onCityChange={setCity}
              onSportChange={setSport}
              onSearch={handleSearch}
            />
          </div>
        </section>

        <section id="turfs" aria-labelledby="turfs-title" className="scroll-mt-4 bg-mist px-5 pb-10 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-col gap-3 pb-5 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 id="turfs-title" className="sr-only">Turfs near {searchedCity}</h2>
              <FilterChips value={filter} onChange={setFilter} />
              {!isPending && !error && (
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {count} {count === 1 ? "turf" : "turfs"} near {searchedCity}
                </p>
              )}
            </div>
            <TurfGrid
              city={searchedCity}
              listings={visible}
              isPending={isPending}
              error={error}
              filtered={filter !== "all" && Boolean(data?.length)}
            />
            <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-forest dark:text-primary" aria-hidden="true" />
                Verified venues
              </li>
              <li className="flex items-center gap-2">
                <Zap className="size-4 text-forest dark:text-primary" aria-hidden="true" />
                Real-time availability
              </li>
            </ul>
          </div>
        </section>

        <PromoBanner />
        <FaqSection />
      </main>

      <SiteFooter />
      </div>
    </>
  );
}
