import { createFileRoute, notFound, Outlet, redirect } from "@tanstack/react-router";

import { AdminGate } from "@/components/bookmyturf/admin-gate";
import { AdminShell } from "@/components/bookmyturf/admin-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
    const { data: roleRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();
    // Anyone who is not the admin sees an ordinary "page not found".
    if (roleRow?.role !== "admin") throw notFound();
  },
  head: () => ({
    meta: [{ title: "Admin | BookMyTurf" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: () => (
    <AdminGate>
      <AdminShell>
        <Outlet />
      </AdminShell>
    </AdminGate>
  ),
});
