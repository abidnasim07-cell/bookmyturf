import { createFileRoute, redirect } from "@tanstack/react-router";

import { MyBookingsPage } from "@/components/bookmyturf/booking-pages";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/bookings")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "My bookings | BookMyTurf" }] }),
  component: MyBookingsPage,
});
