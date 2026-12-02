import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { TurfFormPage } from "@/components/bookmyturf/owner-pages";
import { Button } from "@/components/ui/button";
import { turfDetailQueryOptions, friendlyError } from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/turfs/$id/edit")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(turfDetailQueryOptions(params.id)),
  head: () => ({ meta: [{ title: "Edit turf | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: EditTurfRoute,
});

function EditTurfRoute() {
  const { id } = Route.useParams();
  const { data: detail } = useSuspenseQuery(turfDetailQueryOptions(id));
  if (!detail) {
    return (
      <section className="py-10">
        <p>Turf not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/owner/turfs">Back to my turfs</Link>
        </Button>
      </section>
    );
  }
  return <TurfFormPage existingTurf={detail.turf} />;
}
