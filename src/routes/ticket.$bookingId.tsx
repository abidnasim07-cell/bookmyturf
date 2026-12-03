import { createFileRoute, redirect } from "@tanstack/react-router";

import { TicketPage } from "@/components/bookmyturf/booking-pages";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/ticket/$bookingId")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "Your ticket | BookMyTurf" }] }),
  component: function TicketRoute() {
    const { bookingId } = Route.useParams();
    return <TicketPage bookingId={bookingId} />;
  },
});
