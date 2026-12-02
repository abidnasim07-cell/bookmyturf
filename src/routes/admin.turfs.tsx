import { createFileRoute } from "@tanstack/react-router";

import { AdminTurfsPage } from "@/components/bookmyturf/admin-pages";

export const Route = createFileRoute("/admin/turfs")({
  component: AdminTurfsPage,
});
