import { createFileRoute } from "@tanstack/react-router";

import { OwnerCalendarPage } from "@/components/bookmyturf/owner-pages";
import {
  ownerBookingsQueryOptions,
  ownerCourtsQueryOptions,
  ownerTurfsQueryOptions,
  friendlyError,
} from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/calendar")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(ownerTurfsQueryOptions()),
      context.queryClient.ensureQueryData(ownerCourtsQueryOptions(true)),
      context.queryClient.ensureQueryData(ownerBookingsQueryOptions()),
    ]),
  head: () => ({ meta: [{ title: "Calendar | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: OwnerCalendarPage,
});
