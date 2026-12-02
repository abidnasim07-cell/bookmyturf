import { createFileRoute } from "@tanstack/react-router";

import { AdminUsersPage } from "@/components/bookmyturf/admin-pages";

export const Route = createFileRoute("/admin/users")({
  component: AdminUsersPage,
});
