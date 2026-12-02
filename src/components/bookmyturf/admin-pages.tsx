import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import {
  adminAuditQueryOptions,
  adminBookingsQueryOptions,
  adminOverviewQueryOptions,
  adminTurfsQueryOptions,
  adminUsersQueryOptions,
  cancelBookingAsAdmin,
  setTurfStatus,
  type AdminBooking,
  type AdminTurf,
  type TurfStatus,
} from "@/lib/admin";
import { formatInr, formatKolkataDate, formatKolkataTime, friendlyError } from "@/lib/bookmyturf";

const when = (value: string) => `${formatKolkataDate(value)} · ${formatKolkataTime(value)}`;

function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Notice({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "error" }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`border-y border-border py-10 text-center text-sm ${tone === "error" ? "text-destructive" : "text-muted-foreground"}`}
    >
      {children}
    </p>
  );
}

function Chips<T extends string | null>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="mb-5 flex flex-wrap gap-2">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={String(option.id)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={
              "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
              (active
                ? "border-forest bg-forest text-forest-foreground"
                : "border-border bg-card hover:bg-accent")
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  pending,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const valid = reason.trim().length >= 3;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setReason("");
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="admin-reason">Reason (saved in the activity log)</Label>
          <Textarea
            id="admin-reason"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Keep as is
          </Button>
          <Button
            variant="destructive"
            disabled={!valid || pending}
            onClick={() => {
              onConfirm(reason.trim());
              setReason("");
            }}
          >
            {pending ? "Saving…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Figure({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="tabular mt-1 text-3xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AdminOverviewPage() {
  const { data, isPending, error } = useQuery(adminOverviewQueryOptions());
  if (isPending) return <Notice>Loading overview…</Notice>;
  if (error) return <Notice tone="error">{friendlyError(error)}</Notice>;
  const pending = data.turfs.pending ?? 0;
  return (
    <>
      <PageHeader
        title="Overview"
        description="Everything on the platform right now, in Kolkata time."
      />
      {pending > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lime p-4 text-lime-foreground sm:p-5">
          <p className="font-semibold">
            {pending} {pending === 1 ? "turf is" : "turfs are"} waiting for your review.
          </p>
          <Button asChild className="bg-forest text-forest-foreground hover:bg-forest/90">
            <Link to="/admin/turfs">Review turfs</Link>
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-4">
        <Figure label="Live turfs" value={data.turfs.approved ?? 0} />
        <Figure label="Waiting for review" value={pending} />
        <Figure label="Owners" value={data.owners} />
        <Figure label="Players" value={data.players} />
        <Figure label="Bookings today" value={data.bookings_today} hint="Held and confirmed" />
        <Figure label="Upcoming confirmed" value={data.upcoming_confirmed} />
        <Figure label="Slots on hold now" value={data.active_holds} />
        <Figure
          label="Booked, last 30 days"
          value={formatInr(Number(data.booked_value_30d))}
          hint="Confirmed bookings"
        />
      </div>
    </>
  );
}

const TURF_BADGE: Record<string, { label: string; className: string }> = {
  approved: { label: "Live", className: "bg-primary/15 text-foreground" },
  pending: { label: "Waiting for review", className: "bg-status-held/20 text-foreground" },
  rejected: { label: "Rejected", className: "bg-destructive/10 text-destructive" },
  hidden: { label: "Hidden", className: "bg-muted text-muted-foreground" },
};

export function AdminTurfsPage() {
  const [filter, setFilter] = useState<string | null>("pending");
  const queryClient = useQueryClient();
  const { data, isPending, error } = useQuery(adminTurfsQueryOptions(filter));
  const [target, setTarget] = useState<{ turf: AdminTurf; status: TurfStatus } | null>(null);

  const change = useMutation({
    mutationFn: ({ turf, status, note }: { turf: string; status: TurfStatus; note: string }) =>
      setTurfStatus(turf, status, note),
    onSuccess: async () => {
      toast.success("Turf updated.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: ["public-turfs"] });
    },
    onError: (mutationError) => {
      toast.error(friendlyError(mutationError));
      setTarget(null);
    },
  });

  return (
    <>
      <PageHeader
        title="Turfs"
        description="Approve new turfs before players can see them. Hide a turf to remove it from the public list."
      />
      <Chips
        label="Filter turfs"
        value={filter}
        onChange={setFilter}
        options={[
          { id: "pending", label: "Waiting for review" },
          { id: "approved", label: "Live" },
          { id: "hidden", label: "Hidden" },
          { id: "rejected", label: "Rejected" },
          { id: null, label: "All" },
        ]}
      />
      {isPending ? (
        <Notice>Loading turfs…</Notice>
      ) : error ? (
        <Notice tone="error">{friendlyError(error)}</Notice>
      ) : !data.length ? (
        <Notice>No turfs in this list.</Notice>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {data.map((turf) => {
            const badge = TURF_BADGE[turf.status] ?? TURF_BADGE["pending"]!;
            return (
              <article
                key={turf.id}
                className="flex flex-wrap items-start justify-between gap-4 py-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{turf.name}</h2>
                    <Badge className={badge.className}>{badge.label}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {turf.area ? `${turf.area}, ` : ""}
                    {turf.city}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Owner: {turf.owner_name || "Unnamed"} · {turf.owner_email} · {turf.owner_phone}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {turf.court_count} {turf.court_count === 1 ? "court" : "courts"} · Added{" "}
                    {formatKolkataDate(turf.created_at)}
                    {turf.court_count === 0 && " · No courts yet"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {turf.status !== "approved" && (
                    <Button
                      size="sm"
                      className="bg-forest text-forest-foreground hover:bg-forest/90"
                      disabled={change.isPending}
                      onClick={() => change.mutate({ turf: turf.id, status: "approved", note: "" })}
                    >
                      {turf.status === "pending" ? "Approve" : "Make live"}
                    </Button>
                  )}
                  {turf.status === "pending" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setTarget({ turf, status: "rejected" })}
                    >
                      Reject
                    </Button>
                  )}
                  {turf.status === "approved" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setTarget({ turf, status: "hidden" })}
                    >
                      Hide
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ReasonDialog
        open={Boolean(target)}
        title={target?.status === "rejected" ? "Reject this turf?" : "Hide this turf?"}
        description={
          target
            ? target.status === "rejected"
              ? `${target.turf.name} will not go live. The owner will see that it was not approved.`
              : `${target.turf.name} will disappear from the public list. Existing bookings stay as they are.`
            : ""
        }
        confirmLabel={target?.status === "rejected" ? "Reject turf" : "Hide turf"}
        pending={change.isPending}
        onClose={() => setTarget(null)}
        onConfirm={(note) =>
          target && change.mutate({ turf: target.turf.id, status: target.status, note })
        }
      />
    </>
  );
}

const BOOKING_BADGE: Record<string, string> = {
  held: "bg-status-held/15 text-foreground",
  confirmed: "bg-status-online/10 text-status-online",
  blocked: "bg-status-manual/10 text-status-manual",
  cancelled: "bg-muted text-muted-foreground",
};

export function AdminBookingsPage() {
  const [status, setStatus] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const queryClient = useQueryClient();
  const { data, isPending, error } = useQuery(adminBookingsQueryOptions({ status, from, to }));
  const [target, setTarget] = useState<AdminBooking | null>(null);

  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cancelBookingAsAdmin(id, reason),
    onSuccess: async () => {
      toast.success("Booking cancelled.");
      setTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await queryClient.invalidateQueries({ queryKey: ["player-slots"] });
    },
    onError: (mutationError) => {
      toast.error(friendlyError(mutationError));
      setTarget(null);
    },
  });

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Latest 200 bookings across every turf. Filter by status or by play date."
      />
      <Chips
        label="Filter by status"
        value={status}
        onChange={setStatus}
        options={[
          { id: null, label: "All" },
          { id: "held", label: "Held" },
          { id: "confirmed", label: "Confirmed" },
          { id: "blocked", label: "Owner blocks" },
          { id: "cancelled", label: "Cancelled" },
        ]}
      />
      <div className="mb-5 grid max-w-md grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="admin-from">Play date from</Label>
          <Input
            id="admin-from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-to">Play date to</Label>
          <Input
            id="admin-to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
      </div>
      {isPending ? (
        <Notice>Loading bookings…</Notice>
      ) : error ? (
        <Notice tone="error">{friendlyError(error)}</Notice>
      ) : !data.length ? (
        <Notice>No bookings match these filters.</Notice>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {data.map((booking) => (
            <article
              key={booking.id}
              className="flex flex-wrap items-start justify-between gap-4 py-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{booking.turf_name}</h2>
                  <span className="text-sm text-muted-foreground">{booking.court_name}</span>
                  <Badge className={BOOKING_BADGE[booking.status] ?? BOOKING_BADGE["cancelled"]}>
                    {booking.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatKolkataDate(booking.start_at)} · {formatKolkataTime(booking.start_at)}–
                  {formatKolkataTime(booking.end_at)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {booking.player_name || booking.guest_name || "Guest"}
                  {booking.player_email ? ` · ${booking.player_email}` : ""}
                  {booking.player_phone ? ` · ${booking.player_phone}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2 text-sm">
                <p className="tabular font-semibold">{formatInr(Number(booking.total_amount))}</p>
                {booking.status !== "cancelled" && (
                  <Button variant="outline" size="sm" onClick={() => setTarget(booking)}>
                    Cancel
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <ReasonDialog
        open={Boolean(target)}
        title="Cancel this booking?"
        description={
          target
            ? `${target.turf_name} · ${formatKolkataDate(target.start_at)} · ${formatKolkataTime(target.start_at)}. The slot opens up for other players.`
            : ""
        }
        confirmLabel="Cancel booking"
        pending={cancel.isPending}
        onClose={() => setTarget(null)}
        onConfirm={(reason) => target && cancel.mutate({ id: target.id, reason })}
      />
    </>
  );
}

export function AdminUsersPage() {
  const [role, setRole] = useState<string | null>(null);
  const { data, isPending, error } = useQuery(adminUsersQueryOptions(role));
  return (
    <>
      <PageHeader
        title="Users"
        description="Every account on the platform. This list is read-only."
      />
      <Chips
        label="Filter by role"
        value={role}
        onChange={setRole}
        options={[
          { id: null, label: "Everyone" },
          { id: "owner", label: "Owners" },
          { id: "player", label: "Players" },
          { id: "admin", label: "Admin" },
        ]}
      />
      {isPending ? (
        <Notice>Loading users…</Notice>
      ) : error ? (
        <Notice tone="error">{friendlyError(error)}</Notice>
      ) : !data.length ? (
        <Notice>No users in this list.</Notice>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {data.map((user) => (
            <article
              key={user.id}
              className="flex flex-wrap items-start justify-between gap-4 py-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold">{user.full_name || "Unnamed"}</h2>
                  <Badge variant="outline">{user.role ?? "no role"}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {user.email} · {user.phone}
                </p>
              </div>
              <div className="text-right text-sm text-muted-foreground">
                <p>Joined {formatKolkataDate(user.created_at)}</p>
                <p>
                  {user.role === "owner"
                    ? `${user.turf_count} ${user.turf_count === 1 ? "turf" : "turfs"}`
                    : `${user.booking_count} ${user.booking_count === 1 ? "booking" : "bookings"}`}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

const ACTION_LABEL: Record<string, string> = {
  turf_status: "Turf status changed",
  booking_cancel: "Booking cancelled",
};

function describeDetails(details: unknown): string {
  if (!details || typeof details !== "object") return "";
  const item = details as Record<string, unknown>;
  const parts: string[] = [];
  if (item["from"] && item["to"]) parts.push(`${String(item["from"])} → ${String(item["to"])}`);
  else if (item["from"]) parts.push(`was ${String(item["from"])}`);
  const note = item["note"] ?? item["reason"];
  if (note) parts.push(`“${String(note)}”`);
  return parts.join(" · ");
}

export function AdminActivityPage() {
  const { data, isPending, error } = useQuery(adminAuditQueryOptions());
  return (
    <>
      <PageHeader
        title="Activity"
        description="Every change made from this console. Entries cannot be edited or deleted."
      />
      {isPending ? (
        <Notice>Loading activity…</Notice>
      ) : error ? (
        <Notice tone="error">{friendlyError(error)}</Notice>
      ) : !data.length ? (
        <Notice>No admin actions yet.</Notice>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {data.map((entry) => (
            <article key={entry.id} className="py-4">
              <p className="font-semibold">{ACTION_LABEL[entry.action] ?? entry.action}</p>
              <p className="mt-1 text-sm text-muted-foreground">{describeDetails(entry.details)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {when(entry.created_at)} · {entry.target_type} {entry.target_id?.slice(0, 8)}
              </p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
