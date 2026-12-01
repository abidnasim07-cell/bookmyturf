import { createFileRoute } from "@tanstack/react-router";

import { TurfFormPage } from "@/components/bookmyturf/owner-pages";

export const Route = createFileRoute("/_authenticated/owner/turfs/new")({
  head: () => ({ meta: [{ title: "List a turf | BookMyTurf" }] }),
  component: () => <TurfFormPage />,
});
