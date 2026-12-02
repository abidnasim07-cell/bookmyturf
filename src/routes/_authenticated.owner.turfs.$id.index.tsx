import { createFileRoute } from "@tanstack/react-router";

import { TurfDetailPage } from "@/components/bookmyturf/owner-pages";
import { turfDetailQueryOptions, friendlyError } from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/turfs/$id/")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(turfDetailQueryOptions(params.id)),
  head: () => ({ meta: [{ title: "Turf details | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: TurfDetailRoute,
});

function TurfDetailRoute() {
  const { id } = Route.useParams();
  return <TurfDetailPage id={id} />;
}
