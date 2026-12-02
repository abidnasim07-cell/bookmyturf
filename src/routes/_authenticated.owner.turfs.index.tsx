import { createFileRoute } from "@tanstack/react-router";

import { OwnerTurfsPage } from "@/components/bookmyturf/owner-pages";
import { ownerCourtsQueryOptions, ownerTurfsQueryOptions, friendlyError } from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/turfs/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(ownerTurfsQueryOptions()),
      context.queryClient.ensureQueryData(ownerCourtsQueryOptions()),
    ]),
  head: () => ({ meta: [{ title: "My turfs | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: OwnerTurfsPage,
});
