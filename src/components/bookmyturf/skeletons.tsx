import type { CSSProperties, ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";

/** Wraps a skeleton so screen readers hear one "Loading" instead of nothing. */
function Busy({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

/** Desktop turf card placeholder, same proportions as TurfCard. */
function TurfCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-3 shadow-sm">
      <Skeleton className="aspect-[1.75/1] w-full rounded-xl" />
      <div className="space-y-3 px-1.5 pb-1.5 pt-4">
        <Skeleton className="h-6 w-3/5" />
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-4 w-4/5" />
        <div className="flex items-end justify-between pt-4">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function TurfGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Busy label="Loading turfs" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rise" style={stagger(i)}><TurfCardSkeleton /></div>
      ))}
    </Busy>
  );
}

/** Horizontal card strip on the mobile home. */
export function MobileTurfStripSkeleton() {
  return (
    <Busy label="Loading turfs" className="mt-3 flex gap-4 overflow-hidden px-5 pb-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="w-[16.5rem] shrink-0 rounded-3xl bg-card p-2.5 shadow-sm">
          <Skeleton className="aspect-[1.45/1] w-full rounded-2xl" />
          <div className="space-y-2 px-1.5 pb-1.5 pt-3">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-5 w-1/3" />
          </div>
        </div>
      ))}
    </Busy>
  );
}

export function SlotGridSkeleton({ columns = 2, count = 8 }: { columns?: 2 | 3; count?: number }) {
  return (
    <Busy label="Loading slots" className={`grid gap-3 ${columns === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[4.25rem] rounded-2xl" />
      ))}
    </Busy>
  );
}

/** Ticket-style booking rows plus the next-game hero. */
export function BookingsSkeleton() {
  return (
    <Busy label="Loading bookings" className="space-y-4">
      <div className="rounded-3xl bg-card p-4 shadow-sm">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-3 h-7 w-3/5" />
        <Skeleton className="mt-2 h-4 w-2/5" />
        <Skeleton className="mt-5 h-11 w-full rounded-xl" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 rounded-2xl bg-card p-3 shadow-sm">
          <Skeleton className="size-20 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2 py-1">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </Busy>
  );
}

export function TicketSkeleton() {
  return (
    <Busy label="Loading your ticket" className="overflow-hidden rounded-3xl bg-card shadow-sm">
      <Skeleton className="h-36 w-full rounded-none" />
      <div className="space-y-3 p-5">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="grid grid-cols-2 gap-3 pt-3">
          <Skeleton className="h-14 rounded-xl" />
          <Skeleton className="h-14 rounded-xl" />
        </div>
        <Skeleton className="mt-3 h-12 w-full rounded-xl" />
      </div>
    </Busy>
  );
}

export function CheckoutSkeleton() {
  return (
    <Busy label="Loading your booking" className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-4">
        <Skeleton className="h-6 w-3/5" />
        <Skeleton className="mt-2 h-4 w-2/5" />
        <Skeleton className="mt-5 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-4/5" />
      </div>
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </Busy>
  );
}

/** Plain list rows: wallet history, admin tables. */
export function RowsSkeleton({ label, count = 5 }: { label: string; count?: number }) {
  return (
    <Busy label={label} className="divide-y divide-border border-y border-border">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-4">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </Busy>
  );
}

export function StatsSkeleton() {
  return (
    <Busy label="Loading overview" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      ))}
    </Busy>
  );
}

export function FullPageSkeleton({ label }: { label: string }) {
  return (
    <Busy label={label} className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <Skeleton className="mx-auto size-14 rounded-2xl" />
      <Skeleton className="mx-auto h-5 w-1/2" />
      <Skeleton className="h-11 w-full rounded-xl" />
      <Skeleton className="h-11 w-full rounded-xl" />
    </Busy>
  );
}
