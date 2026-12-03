import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Wallet } from "lucide-react";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { MobileTabBar } from "@/components/bookmyturf/mobile-app";
import { PlayerHeader } from "@/components/bookmyturf/player-pages";
import { formatInr, formatKolkataDate, formatKolkataTime, friendlyError } from "@/lib/bookmyturf";
import { WALLET_KIND_LABEL, walletQueryOptions, walletTransactionsQueryOptions } from "@/lib/wallet";
import { RowsSkeleton } from "@/components/bookmyturf/skeletons";

// Until online payments are added, the BookMyTurf team credits wallets by hand.
// Replace this text with your payment details (UPI ID, phone number) when you are ready to share them.
const TOPUP_HELP =
  "For now, the BookMyTurf team adds money to wallets by hand. Pay the team, then share your registered email or phone number and the payment reference. Your balance updates here once it is confirmed.";

export function WalletPage() {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const balance = useQuery({ ...walletQueryOptions(userId), enabled: Boolean(user) });
  const history = useQuery({ ...walletTransactionsQueryOptions(userId), enabled: Boolean(user) });

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PlayerHeader />
      <main className="mx-auto max-w-3xl space-y-8 px-5 py-8 pb-28 sm:px-8 md:pb-8">
        <section aria-labelledby="wallet-title" className="rounded-3xl bg-forest p-6 text-forest-foreground sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-lime text-lime-foreground">
              <Wallet className="size-5" aria-hidden="true" />
            </span>
            <h1 id="wallet-title" className="text-lg font-semibold">Wallet balance</h1>
          </div>
          <p className="tabular mt-6 text-5xl font-bold">
            {balance.isPending ? "…" : balance.error ? "—" : formatInr(balance.data)}
          </p>
          {balance.error && <p role="alert" className="mt-2 text-sm">{friendlyError(balance.error)}</p>}
          <p className="mt-3 text-sm text-forest-foreground/80">Use it to pay for any slot you hold. Cancelled bookings are refunded here.</p>
        </section>

        <section aria-labelledby="topup-title" className="rounded-2xl border border-border p-5">
          <h2 id="topup-title" className="font-semibold">How to add money</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{TOPUP_HELP}</p>
        </section>

        <section aria-labelledby="history-title">
          <h2 id="history-title" className="text-xl font-bold">History</h2>
          {history.isPending ? (
            <div className="mt-4"><RowsSkeleton label="Loading history" /></div>
          ) : history.error ? (
            <p role="alert" className="mt-4 border-y border-border py-10 text-center text-sm text-destructive">{friendlyError(history.error)}</p>
          ) : !history.data.length ? (
            <div className="mt-4 border-y border-border py-12 text-center">
              <p className="font-semibold">No wallet activity yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Money you add, spend and get back will show up here.</p>
              <Link to="/" hash="turfs" className="mt-1 inline-block py-2 text-sm font-medium text-primary underline">Find a turf</Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {history.data.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="font-semibold">{WALLET_KIND_LABEL[entry.kind]}</p>
                    {entry.note && <p className="mt-0.5 text-sm text-muted-foreground">{entry.note}</p>}
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatKolkataDate(entry.created_at)} · {formatKolkataTime(entry.created_at)}
                      {entry.reference ? ` · Ref ${entry.reference}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular font-semibold">
                      {entry.amount > 0 ? "+" : "−"}{formatInr(Math.abs(entry.amount))}
                    </p>
                    <p className="tabular text-xs text-muted-foreground">Balance {formatInr(entry.balance_after)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <MobileTabBar />
    </div>
  );
}
