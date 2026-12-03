import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/bookmyturf";

export type WalletTransactionKind = "topup" | "booking_payment" | "refund" | "adjustment";

export type WalletTransaction = {
  id: string;
  kind: WalletTransactionKind;
  amount: number;
  balance_after: number;
  note: string | null;
  reference: string | null;
  booking_id: string | null;
  created_at: string;
};

export const WALLET_KIND_LABEL: Record<WalletTransactionKind, string> = {
  topup: "Money added",
  booking_payment: "Booking payment",
  refund: "Refund",
  adjustment: "Balance correction",
};

/** Balance of the signed-in player. A player with no wallet row yet simply has 0. */
export function walletQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["wallet", userId] as const,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.from("wallets").select("balance").eq("user_id", userId).maybeSingle();
      if (error) throw new Error(friendlyError(error));
      return Number(data?.balance ?? 0);
    },
    staleTime: 10_000,
  });
}

export function walletTransactionsQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["wallet-transactions", userId] as const,
    queryFn: async (): Promise<WalletTransaction[]> => {
      const { data, error } = await supabase
        .from("wallet_transactions")
        .select("id, kind, amount, balance_after, note, reference, booking_id, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(friendlyError(error));
      return (data ?? []).map((row) => ({
        ...row,
        kind: row.kind as WalletTransactionKind,
        amount: Number(row.amount),
        balance_after: Number(row.balance_after),
      }));
    },
  });
}

/**
 * Pays for a held booking. The database reads the price from the booking itself,
 * so nothing about the amount is sent from the browser.
 */
export async function payBookingFromWallet(bookingId: string): Promise<number> {
  const { data, error } = await supabase.rpc("pay_booking_from_wallet", { p_booking: bookingId });
  if (error) throw new Error(friendlyError(error));
  return Number(data);
}
