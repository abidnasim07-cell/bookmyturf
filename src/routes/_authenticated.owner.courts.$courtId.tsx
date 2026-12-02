import { createFileRoute } from "@tanstack/react-router";

import { CourtSetupPage } from "@/components/bookmyturf/owner-pages";
import {
  courtSetupQueryOptions,
  slotQueryOptions,
  todayInKolkata,
  friendlyError,
} from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/courts/$courtId")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(courtSetupQueryOptions(params.courtId)),
      context.queryClient.ensureQueryData(slotQueryOptions(params.courtId, todayInKolkata())),
    ]),
  head: () => ({ meta: [{ title: "Court setup | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: CourtSetupRoute,
});

function CourtSetupRoute() {
  const { courtId } = Route.useParams();
  return <CourtSetupPage courtId={courtId} />;
}
