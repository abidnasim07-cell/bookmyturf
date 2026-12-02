import { createFileRoute } from "@tanstack/react-router";

import { AdminOverviewPage } from "@/components/bookmyturf/admin-pages";

export const Route = createFileRoute("/admin/")({
  component: AdminOverviewPage,
});
