import { createFileRoute, redirect } from "@tanstack/react-router";

import { CheckoutPage } from "@/components/bookmyturf/checkout-page";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/checkout/$bookingId")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "Checkout | BookMyTurf" }] }),
  component: function CheckoutRoute() {
    const { bookingId } = Route.useParams();
    return <CheckoutPage bookingId={bookingId} />;
  },
});
