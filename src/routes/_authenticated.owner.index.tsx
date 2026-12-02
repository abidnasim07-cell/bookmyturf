import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { OwnerDashboardView } from "@/components/bookmyturf/owner-dashboard";
import { friendlyError, ownerDashboardQueryOptions } from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(ownerDashboardQueryOptions()),
  head: () => ({
    meta: [
      { title: "Today | BookMyTurf owner" },
      {
        name: "description",
        content: "See today’s slots, bookings, occupancy and earnings for your turfs.",
      },
      { property: "og:title", content: "Today | BookMyTurf owner" },
      {
        property: "og:description",
        content: "See today’s slots, bookings, occupancy and earnings for your turfs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  notFoundComponent: () => <p className="p-6">Owner dashboard not found.</p>,
  component: OwnerDashboard,
});

function OwnerDashboard() {
  const { data } = useSuspenseQuery(ownerDashboardQueryOptions());
  return <OwnerDashboardView data={data} />;
}
