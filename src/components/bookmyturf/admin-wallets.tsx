import { useDeferredValue, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  adjustWallet,
  adminWalletHistoryQueryOptions,
  adminWalletsQueryOptions,
  topUpWallet,
  type AdminWallet,
} from "@/lib/admin";
import { formatInr, formatKolkataDate, formatKolkataTime, friendlyError } from "@/lib/bookmyturf";
import { WALLET_KIND_LABEL, type WalletTransactionKind } from "@/lib/wallet";

const MAX_AMOUNT = 50000;

type Dialogue = { mode: "topup" | "adjust" | "history"; wallet: AdminWallet } | null;

/** Whole rupees or paise only, between ₹1 and the per-entry limit. */
function parseAmount(raw: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(raw.trim())) return null;
  const value = Number(raw);
  return value >= 1 && value <= MAX_AMOUNT ? value : null;
}

function TopUpForm({ wallet, onClose }: { wallet: AdminWallet; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const parsed = parseAmount(amount);
  const valid = parsed !== null && reference.trim().length >= 3;

  const save = useMutation({
    mutationFn: () => topUpWallet(wallet.id, parsed ?? 0, reference.trim(), note.trim()),
    onSuccess: async (balance) => {
      toast.success(`Added ${formatInr(parsed ?? 0)}. New balance ${formatInr(balance)}.`);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      onClose();
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add money to wallet</DialogTitle>
        <DialogDescription>
          {wallet.full_name || wallet.email} · now {formatInr(Number(wallet.balance))}. Only add money you have already received.
        </DialogDescription>
      </DialogHeader>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !save.isPending) save.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="topup-amount">Amount received (₹)</Label>
          <Input id="topup-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} autoFocus />
          <p className="text-xs text-muted-foreground">Between ₹1 and {formatInr(MAX_AMOUNT)} per entry.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="topup-reference">Payment reference</Label>
          <Input
            id="topup-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            maxLength={60}
            placeholder="UPI reference or receipt number"
          />
          <p className="text-xs text-muted-foreground">Each reference can be used only once, so a payment cannot be added twice.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="topup-note">Note (optional)</Label>
          <Input id="topup-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={120} />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" className="bg-forest text-forest-foreground hover:bg-forest/90" disabled={!valid || save.isPending}>
            {save.isPending ? "Adding…" : parsed ? `Add ${formatInr(parsed)}` : "Add money"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

function AdjustForm({ wallet, onClose }: { wallet: AdminWallet; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [direction, setDirection] = useState<"deduct" | "add">("deduct");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const parsed = parseAmount(amount);
  const valid = parsed !== null && reason.trim().length >= 3;

  const save = useMutation({
    mutationFn: () => adjustWallet(wallet.id, direction === "deduct" ? -(parsed ?? 0) : (parsed ?? 0), reason.trim()),
    onSuccess: async (balance) => {
      toast.success(`Balance corrected. New balance ${formatInr(balance)}.`);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      onClose();
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  return (
    <>
      <DialogHeader>
        <DialogTitle>Correct wallet balance</DialogTitle>
        <DialogDescription>
          {wallet.full_name || wallet.email} · now {formatInr(Number(wallet.balance))}. Use this only to fix a mistake. It is saved in the activity log.
        </DialogDescription>
      </DialogHeader>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !save.isPending) save.mutate();
        }}
      >
        <div role="group" aria-label="Correction type" className="grid grid-cols-2 gap-2">
          {(["deduct", "add"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={direction === item}
              onClick={() => setDirection(item)}
              className={
                "min-h-11 rounded-lg border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
                (direction === item ? "border-forest bg-forest text-forest-foreground" : "border-border bg-card hover:bg-accent")
              }
            >
              {item === "deduct" ? "Deduct money" : "Add money"}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="adjust-amount">Amount (₹)</Label>
          <Input id="adjust-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} autoFocus />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="adjust-reason">Reason</Label>
          <Input id="adjust-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={120} />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="destructive" disabled={!valid || save.isPending}>
            {save.isPending ? "Saving…" : "Save correction"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

function HistoryList({ wallet }: { wallet: AdminWallet }) {
  const { data, isPending, error } = useQuery(adminWalletHistoryQueryOptions(wallet.id));
  return (
    <>
      <DialogHeader>
        <DialogTitle>Wallet history</DialogTitle>
        <DialogDescription>
          {wallet.full_name || wallet.email} · balance {formatInr(Number(wallet.balance))}
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-96 overflow-y-auto">
        {isPending ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading history…</p>
        ) : error ? (
          <p role="alert" className="py-8 text-center text-sm text-destructive">{friendlyError(error)}</p>
        ) : !data.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No wallet activity yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{WALLET_KIND_LABEL[entry.kind as WalletTransactionKind] ?? entry.kind}</p>
                  {entry.note && <p className="text-sm text-muted-foreground">{entry.note}</p>}
                  <p className="text-xs text-muted-foreground">
                    {formatKolkataDate(entry.created_at)} · {formatKolkataTime(entry.created_at)}
                    {entry.reference ? ` · Ref ${entry.reference}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right text-sm">
                  <p className="tabular font-semibold">{Number(entry.amount) > 0 ? "+" : "−"}{formatInr(Math.abs(Number(entry.amount)))}</p>
                  <p className="tabular text-xs text-muted-foreground">Balance {formatInr(Number(entry.balance_after))}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function AdminWalletsPage() {
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search);
  const { data, isPending, error } = useQuery(adminWalletsQueryOptions(deferred));
  const [dialogue, setDialogue] = useState<Dialogue>(null);
  const close = () => setDialogue(null);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Wallets</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add money after a player pays you. Every entry needs a unique payment reference and is saved in the activity log.
        </p>
      </div>
      <div className="mb-5 max-w-sm space-y-1.5">
        <Label htmlFor="wallet-search">Find a player</Label>
        <Input
          id="wallet-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name, email or phone"
        />
      </div>
      {isPending ? (
        <p className="border-y border-border py-10 text-center text-sm text-muted-foreground">Loading wallets…</p>
      ) : error ? (
        <p role="alert" className="border-y border-border py-10 text-center text-sm text-destructive">{friendlyError(error)}</p>
      ) : !data.length ? (
        <p className="border-y border-border py-10 text-center text-sm text-muted-foreground">No players match.</p>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {data.map((wallet) => (
            <article key={wallet.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="min-w-0 space-y-1">
                <h2 className="font-semibold">{wallet.full_name || "Unnamed"}</h2>
                <p className="text-sm text-muted-foreground">{wallet.email} · {wallet.phone}</p>
                <p className="text-xs text-muted-foreground">
                  {wallet.last_topup_at ? `Last top-up ${formatKolkataDate(wallet.last_topup_at)}` : "No top-ups yet"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="tabular mr-2 text-xl font-bold">{formatInr(Number(wallet.balance))}</p>
                <Button size="sm" className="bg-forest text-forest-foreground hover:bg-forest/90" onClick={() => setDialogue({ mode: "topup", wallet })}>
                  Add money
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDialogue({ mode: "history", wallet })}>History</Button>
                <Button size="sm" variant="ghost" onClick={() => setDialogue({ mode: "adjust", wallet })}>Correct</Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog open={Boolean(dialogue)} onOpenChange={(open) => { if (!open) close(); }}>
        <DialogContent>
          {dialogue?.mode === "topup" && <TopUpForm key={dialogue.wallet.id} wallet={dialogue.wallet} onClose={close} />}
          {dialogue?.mode === "adjust" && <AdjustForm key={dialogue.wallet.id} wallet={dialogue.wallet} onClose={close} />}
          {dialogue?.mode === "history" && <HistoryList wallet={dialogue.wallet} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
