import { createFileRoute } from "@tanstack/react-router";

import { AdminActivityPage } from "@/components/bookmyturf/admin-pages";

export const Route = createFileRoute("/admin/activity")({
  component: AdminActivityPage,
});
