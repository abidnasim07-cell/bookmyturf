import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Clock3, CreditCard, Wallet } from "lucide-react";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { PlayerHeader } from "@/components/bookmyturf/player-pages";
import { Button } from "@/components/ui/button";
import {
  cancelMyBooking,
  formatInr,
  formatKolkataDate,
  formatKolkataTime,
  friendlyError,
  myBookingsQueryOptions,
} from "@/lib/bookmyturf";
import { payBookingFromWallet, walletQueryOptions } from "@/lib/wallet";

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Checkout for one held slot. The slot is reserved for this player only until hold_expires_at,
 * then the database frees it for everyone. The amount always comes from the booking row.
 */
export function CheckoutPage({ bookingId }: { bookingId: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const bookings = useQuery(myBookingsQueryOptions());
  const wallet = useQuery({ ...walletQueryOptions(user?.id ?? ""), enabled: Boolean(user) });
  const [now, setNow] = useState(() => Date.now());
  const [method, setMethod] = useState<"wallet">("wallet");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const booking = bookings.data?.find((item) => item.id === bookingId);
  const expiresAt = booking?.hold_expires_at ? new Date(booking.hold_expires_at).getTime() : 0;
  const remaining = expiresAt - now;
  const live = booking?.status === "held" && remaining > 0;
  const expired = booking?.status === "held" && remaining <= 0;

  // Once the timer runs out, reload so the slot calendar shows the slot as open again.
  useEffect(() => {
    if (expired) void queryClient.invalidateQueries({ queryKey: ["player-slots"] });
  }, [expired, queryClient]);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["player-slots"] }),
      queryClient.invalidateQueries({ queryKey: ["wallet"] }),
      queryClient.invalidateQueries({ queryKey: ["wallet-transactions"] }),
    ]);

  const pay = useMutation({
    mutationFn: () => payBookingFromWallet(bookingId),
    onSuccess: async (balance) => {
      toast.success(`Booking confirmed. Wallet balance is now ${formatInr(balance)}.`);
      await refresh();
      await navigate({ to: "/ticket/$bookingId", params: { bookingId }, replace: true });
    },
    onError: async (error) => {
      toast.error(friendlyError(error));
      await refresh();
    },
  });

  const release = useMutation({
    mutationFn: () => cancelMyBooking(bookingId),
    onSuccess: async () => {
      toast.success("Slot released.");
      await refresh();
      await navigate({ to: booking?.turfId ? "/turfs/$id" : "/", ...(booking?.turfId ? { params: { id: booking.turfId } } : {}) } as never);
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  const total = booking ? Number(booking.total_amount) : 0;
  const balance = wallet.data;
  const enough = balance !== undefined && balance >= total;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PlayerHeader />
      <main className="mx-auto max-w-xl space-y-6 px-5 py-8 sm:px-8">
        {booking?.turfId && booking.status === "held" && (
          <Link
            to="/turfs/$id"
            params={{ id: booking.turfId }}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to slots
          </Link>
        )}
        <h1 className="text-3xl font-bold">Checkout</h1>

        {bookings.isPending ? (
          <p className="border-y border-border py-10 text-center text-sm text-muted-foreground">Loading your booking…</p>
        ) : bookings.error ? (
          <p role="alert" className="border-y border-border py-10 text-center text-sm text-destructive">{friendlyError(bookings.error)}</p>
        ) : !booking ? (
          <section className="border-y border-border py-10 text-center">
            <p className="font-semibold">Booking not found</p>
            <Button asChild className="mt-4"><Link to="/bookings">Go to My bookings</Link></Button>
          </section>
        ) : booking.status === "confirmed" ? (
          <section className="space-y-3 rounded-2xl bg-forest p-6 text-forest-foreground">
            <h2 className="text-xl font-bold">Booking confirmed</h2>
            <p>{booking.turfName} · {booking.courtName}</p>
            <p>{formatKolkataDate(booking.start_at)} · {formatKolkataTime(booking.start_at)}–{formatKolkataTime(booking.end_at)}</p>
            <p className="tabular font-semibold">{formatInr(total)} paid from wallet</p>
            <Button asChild variant="secondary"><Link to="/bookings">View My bookings</Link></Button>
          </section>
        ) : !live ? (
          <section className="space-y-3 border-y border-border py-10 text-center">
            <p className="font-semibold">{booking.status === "cancelled" && !expired ? "This booking was cancelled" : "Your 5 minutes are over"}</p>
            <p className="text-sm text-muted-foreground">The slot is open for everyone again. Pick it again if it is still free.</p>
            <Button asChild>
              <Link to={booking.turfId ? "/turfs/$id" : "/"} {...(booking.turfId ? { params: { id: booking.turfId } } : {})}>Back to the turf</Link>
            </Button>
          </section>
        ) : (
          <>
            <section aria-label="Slot reserved for you" className="space-y-1 rounded-2xl border border-border p-5">
              <p className="font-semibold">{booking.turfName}</p>
              <p className="text-sm text-muted-foreground">{booking.courtName}</p>
              <p className="text-sm text-muted-foreground">
                {formatKolkataDate(booking.start_at)} · {formatKolkataTime(booking.start_at)}–{formatKolkataTime(booking.end_at)}
              </p>
              <div className="flex items-center justify-between border-t border-border pt-3 mt-3">
                <span className="text-sm">Total</span>
                <span className="tabular text-2xl font-bold">{formatInr(total)}</span>
              </div>
            </section>

            <p role="timer" className="flex items-center gap-2 rounded-xl bg-status-held/15 px-4 py-3 text-sm">
              <Clock3 className="size-4" aria-hidden="true" />
              <span>
                Reserved only for you for <strong className="tabular">{formatCountdown(remaining)}</strong>. After that it opens for everyone.
              </span>
            </p>

            <fieldset className="space-y-3">
              <legend className="mb-1 font-semibold">Pay with</legend>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-forest p-4">
                <input type="radio" name="method" className="mt-1" checked={method === "wallet"} onChange={() => setMethod("wallet")} />
                <span className="flex-1">
                  <span className="flex items-center gap-2 font-medium"><Wallet className="size-4" aria-hidden="true" />Wallet</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    Balance {balance === undefined ? "…" : formatInr(balance)}
                    {balance !== undefined && !enough && " · not enough for this slot"}
                  </span>
                </span>
              </label>
              <label className="flex cursor-not-allowed items-start gap-3 rounded-xl border border-border p-4 opacity-60">
                <input type="radio" name="method" className="mt-1" disabled />
                <span className="flex-1">
                  <span className="flex items-center gap-2 font-medium">
                    <CreditCard className="size-4" aria-hidden="true" />Razorpay
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs">Coming soon</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">UPI, cards and netbanking</span>
                </span>
              </label>
            </fieldset>

            {!enough && balance !== undefined && (
              <p role="alert" className="text-sm">
                Add {formatInr(total - balance)} more to your wallet. <Link to="/wallet" className="font-medium text-primary underline">How to add money</Link>. Your slot stays reserved until the timer ends.
              </p>
            )}

            <div className="space-y-2">
              <Button
                className="w-full bg-forest text-forest-foreground hover:bg-forest/90"
                size="lg"
                disabled={!enough || pay.isPending || release.isPending}
                onClick={() => pay.mutate()}
              >
                {pay.isPending ? "Paying…" : `Pay ${formatInr(total)} from wallet`}
              </Button>
              <Button className="w-full" variant="ghost" disabled={pay.isPending || release.isPending} onClick={() => release.mutate()}>
                {release.isPending ? "Releasing…" : "Release slot"}
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
