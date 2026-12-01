import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, CircleDollarSign, Clock3, Percent } from "lucide-react";

import { Card } from "@/components/ui/card";
import { formatInr, formatKolkataDate, ownerDashboardQueryOptions, friendlyError } from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(ownerDashboardQueryOptions()),
  head: () => ({
    meta: [
      { title: "Owner dashboard | BookMyTurf" },
      { name: "description", content: "Manage today’s turf bookings, occupancy, and earnings." },
      { property: "og:title", content: "Owner dashboard | BookMyTurf" },
      { property: "og:description", content: "Manage today’s turf bookings, occupancy, and earnings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => <p role="alert" className="p-6 text-destructive">{friendlyError(error)}</p>,
  notFoundComponent: () => <p className="p-6">Owner dashboard not found.</p>,
  component: OwnerDashboard,
});

function OwnerDashboard() {
  const { data } = useSuspenseQuery(ownerDashboardQueryOptions());
  const metrics = [
    { label: "Bookings today", value: data.todayBookingCount.toString(), icon: CalendarDays },
    { label: "Slots occupied", value: `${data.bookedSlots} / ${data.totalSlots}`, icon: Clock3 },
    { label: "Advance collected", value: formatInr(data.advanceToday), icon: CircleDollarSign },
    { label: "Balance at turf", value: formatInr(data.balanceToday), icon: Percent },
  ];
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-semibold text-primary">OWNER DASHBOARD</p>
        <h1 className="mt-2 text-3xl font-bold">Today at your turf</h1>
        <p className="mt-2 text-sm text-muted-foreground">{formatKolkataDate(new Date(), "EEEE, d MMMM")}</p>
      </div>
      {data.turfCount === 0 && (
        <section className="border-y border-border py-8">
          <h2 className="text-xl font-semibold">Your first turf starts here</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Add your venue, courts, opening hours, and prices to make it live.</p>
        </section>
      )}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="rounded-2xl border-border p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{metric.label}</p>
                <Icon className="size-5 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-4 text-2xl font-bold">{metric.value}</p>
              {metric.label === "Slots occupied" && <p className="mt-1 text-xs text-muted-foreground">{data.occupancy}% occupancy</p>}
            </Card>
          );
        })}
      </section>
      <section className="border-t border-border pt-5">
        <h2 className="text-xl font-semibold">Next up</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your next five reservations</p>
        {data.nextBookings.length ? (
          <div className="mt-4 divide-y divide-border">
            {data.nextBookings.map((booking) => (
              <div key={booking.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{booking.playerName || "Guest"}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{booking.turfName} · {booking.courtName}</p>
                </div>
                <p className="shrink-0 text-sm font-semibold">{formatKolkataDate(booking.start_at)} · {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date(booking.start_at))}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-6 border-t border-border py-6 text-sm text-muted-foreground">No upcoming bookings.</p>
        )}
      </section>
    </div>
  );
}