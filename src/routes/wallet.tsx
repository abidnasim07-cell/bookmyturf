import { createFileRoute, redirect } from "@tanstack/react-router";

import { WalletPage } from "@/components/bookmyturf/wallet-page";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/wallet")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "Wallet | BookMyTurf" }] }),
  component: WalletPage,
});
