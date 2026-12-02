import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { friendlyError } from "@/lib/bookmyturf";

type Fn = Database["public"]["Functions"];

export type AdminTurf = Fn["admin_list_turfs"]["Returns"][number];
export type AdminBooking = Fn["admin_list_bookings"]["Returns"][number];
export type AdminUser = Fn["admin_list_users"]["Returns"][number];
export type AdminAuditEntry = Fn["admin_audit_list"]["Returns"][number];
export type TurfStatus = Database["public"]["Enums"]["turf_status"];

export type AdminOverview = {
  turfs: Partial<Record<TurfStatus, number>>;
  owners: number;
  players: number;
  bookings_today: number;
  upcoming_confirmed: number;
  active_holds: number;
  booked_value_30d: number;
};

/**
 * Every admin call goes through a database function that checks the admin role and a
 * 2FA-verified session. Nothing here is a security boundary on its own; it only shapes requests.
 */
export async function fetchAdminOverview(): Promise<AdminOverview> {
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) throw new Error(friendlyError(error));
  return data as unknown as AdminOverview;
}

export async function fetchAdminTurfs(status: string | null): Promise<AdminTurf[]> {
  const { data, error } = await supabase.rpc(
    "admin_list_turfs",
    status ? { p_status: status } : {},
  );
  if (error) throw new Error(friendlyError(error));
  return data ?? [];
}

export async function setTurfStatus(turf: string, status: TurfStatus, note: string): Promise<void> {
  const { error } = await supabase.rpc("admin_set_turf_status", {
    p_turf: turf,
    p_status: status,
    p_note: note,
  });
  if (error) throw new Error(friendlyError(error));
}

export type AdminBookingFilters = { status: string | null; from: string; to: string };

export async function fetchAdminBookings(filters: AdminBookingFilters): Promise<AdminBooking[]> {
  const args: Fn["admin_list_bookings"]["Args"] = { p_limit: 200 };
  if (filters.status) args.p_status = filters.status;
  if (filters.from) args.p_from = filters.from;
  if (filters.to) args.p_to = filters.to;
  const { data, error } = await supabase.rpc("admin_list_bookings", args);
  if (error) throw new Error(friendlyError(error));
  return data ?? [];
}

export async function cancelBookingAsAdmin(booking: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc("admin_cancel_booking", {
    p_booking: booking,
    p_reason: reason,
  });
  if (error) throw new Error(friendlyError(error));
}

export async function fetchAdminUsers(role: string | null): Promise<AdminUser[]> {
  const { data, error } = await supabase.rpc("admin_list_users", role ? { p_role: role } : {});
  if (error) throw new Error(friendlyError(error));
  return data ?? [];
}

export async function fetchAdminAudit(): Promise<AdminAuditEntry[]> {
  const { data, error } = await supabase.rpc("admin_audit_list", { p_limit: 200 });
  if (error) throw new Error(friendlyError(error));
  return data ?? [];
}

export const adminOverviewQueryOptions = () =>
  queryOptions({
    queryKey: ["admin", "overview"] as const,
    queryFn: fetchAdminOverview,
    staleTime: 15_000,
  });

export const adminTurfsQueryOptions = (status: string | null) =>
  queryOptions({
    queryKey: ["admin", "turfs", status] as const,
    queryFn: () => fetchAdminTurfs(status),
  });

export const adminBookingsQueryOptions = (filters: AdminBookingFilters) =>
  queryOptions({
    queryKey: ["admin", "bookings", filters] as const,
    queryFn: () => fetchAdminBookings(filters),
  });

export const adminUsersQueryOptions = (role: string | null) =>
  queryOptions({
    queryKey: ["admin", "users", role] as const,
    queryFn: () => fetchAdminUsers(role),
  });

export const adminAuditQueryOptions = () =>
  queryOptions({ queryKey: ["admin", "audit"] as const, queryFn: fetchAdminAudit });
