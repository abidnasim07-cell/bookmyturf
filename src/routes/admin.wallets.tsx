import { createFileRoute } from "@tanstack/react-router";

import { AdminWalletsPage } from "@/components/bookmyturf/admin-wallets";

export const Route = createFileRoute("/admin/wallets")({
  component: AdminWalletsPage,
});
