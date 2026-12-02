import { createFileRoute } from "@tanstack/react-router";

import { TurfPublicPage } from "@/components/bookmyturf/player-pages";
import { friendlyError, turfDetailQueryOptions } from "@/lib/bookmyturf";

export const Route = createFileRoute("/turfs/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(turfDetailQueryOptions(params.id)),
  head: () => ({
    meta: [
      { title: "Turf details | BookMyTurf" },
      {
        name: "description",
        content: "View turf details, courts and prices, and book a slot on BookMyTurf.",
      },
    ],
  }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: TurfRoute,
});

function TurfRoute() {
  const { id } = Route.useParams();
  return <TurfPublicPage id={id} />;
}
