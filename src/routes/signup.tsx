import { createFileRoute, redirect } from "@tanstack/react-router";

import { SignupPage } from "@/components/bookmyturf/auth-pages";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/signup")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { data: roleRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();
    throw redirect({ to: roleRow?.role === "owner" ? "/owner" : "/" });
  },
  head: () => ({
    meta: [
      { title: "Create an account | BookMyTurf" },
      { name: "description", content: "Create a BookMyTurf player or turf-owner account." },
      { property: "og:title", content: "Create an account | BookMyTurf" },
      { property: "og:description", content: "Create a BookMyTurf player or turf-owner account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignupPage,
});
