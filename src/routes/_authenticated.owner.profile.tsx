import { createFileRoute } from "@tanstack/react-router";

import { OwnerProfilePage } from "@/components/bookmyturf/owner-pages";
import { ownerProfileQueryOptions, friendlyError } from "@/lib/bookmyturf";

export const Route = createFileRoute("/_authenticated/owner/profile")({
  loader: ({ context }) => context.queryClient.ensureQueryData(ownerProfileQueryOptions()),
  head: () => ({ meta: [{ title: "Profile | BookMyTurf" }] }),
  errorComponent: ({ error }) => (
    <p role="alert" className="p-6 text-destructive">
      {friendlyError(error)}
    </p>
  ),
  component: OwnerProfilePage,
});
