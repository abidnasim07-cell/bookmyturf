import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { OwnerShell } from "@/components/bookmyturf/owner-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
    const { data: roleRow, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (roleError || roleRow?.role !== "owner") throw redirect({ to: "/" });
    return { ownerId: data.user.id };
  },
  component: () => (
    <OwnerShell>
      <Outlet />
    </OwnerShell>
  ),
});
