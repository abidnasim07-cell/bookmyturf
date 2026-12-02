import { createFileRoute, redirect } from "@tanstack/react-router";

import { LoginPage } from "@/components/bookmyturf/auth-pages";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/login")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { data: roleRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();
    throw redirect({
      to: roleRow?.role === "admin" ? "/admin" : roleRow?.role === "owner" ? "/owner" : "/",
    });
  },
  head: () => ({
    meta: [
      { title: "Log in | BookMyTurf" },
      { name: "description", content: "Log in to your BookMyTurf account." },
      { property: "og:title", content: "Log in | BookMyTurf" },
      { property: "og:description", content: "Log in to your BookMyTurf account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});
