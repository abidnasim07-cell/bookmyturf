import { createFileRoute } from "@tanstack/react-router";

import { OwnerBookingsPage } from "@/components/bookmyturf/owner-pages";
import {
  ownerBookingsQueryOptions,
  ownerCourtsQueryOptions,
  ownerTurfsQueryOptions,
  friendlyError,
} from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/bookings")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(ownerBookingsQueryOptions()),
      context.queryClient.ensureQueryData(ownerTurfsQueryOptions()),
      context.queryClient.ensureQueryData(ownerCourtsQueryOptions()),
    ]),
  head: () => ({ meta: [{ title: "Bookings | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: OwnerBookingsPage,
});
