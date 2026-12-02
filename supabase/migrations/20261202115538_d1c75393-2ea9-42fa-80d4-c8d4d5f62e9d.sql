create unique index if not exists user_roles_single_admin on public.user_roles ((role)) where role = 'admin';

create or replace function private.has_role(_user_id uuid, _role public.user_role)
returns boolean
language sql stable security definer
set search_path to 'pg_catalog', 'public'
as $function$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
    and (_role <> 'admin' or coalesce(auth.jwt() ->> 'aal', '') = 'aal2');
$function$;

drop policy if exists "Owners create live turfs" on public.turfs;
create policy "Owners create pending turfs" on public.turfs
  for insert to authenticated
  with check (owner_id = auth.uid() and public.has_role(auth.uid(), 'owner') and status = 'pending');

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null,
  action text not null,
  target_type text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;
drop policy if exists "Admin reads audit log" on public.admin_audit_log;
create policy "Admin reads audit log" on public.admin_audit_log
  for select to authenticated using (private.has_role(auth.uid(), 'admin'));
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

create or replace function private.audit_log_immutable()
returns trigger language plpgsql
set search_path to 'pg_catalog'
as $function$
begin
  raise exception 'AUDIT_LOG_IS_APPEND_ONLY';
end;
$function$;
drop trigger if exists trg_audit_log_immutable on public.admin_audit_log;
create trigger trg_audit_log_immutable before update or delete on public.admin_audit_log
  for each row execute function private.audit_log_immutable();

create or replace function private.admin_overview_impl()
returns jsonb
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare day_start timestamptz := (date_trunc('day', now() at time zone 'Asia/Kolkata')) at time zone 'Asia/Kolkata';
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_build_object(
    'turfs', (select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb)
              from (select t.status::text as status, count(*) as n from public.turfs t group by 1) s),
    'owners', (select count(*) from public.user_roles r where r.role = 'owner'),
    'players', (select count(*) from public.user_roles r where r.role = 'player'),
    'bookings_today', (select count(*) from public.bookings b
                       where b.start_at >= day_start and b.start_at < day_start + interval '1 day'
                         and b.status in ('held', 'confirmed')),
    'upcoming_confirmed', (select count(*) from public.bookings b where b.status = 'confirmed' and b.start_at >= now()),
    'active_holds', (select count(*) from public.bookings b where b.status = 'held' and b.hold_expires_at > now()),
    'booked_value_30d', (select coalesce(sum(b.total_amount), 0) from public.bookings b
                         where b.status = 'confirmed' and b.start_at >= now() - interval '30 days')
  );
end;
$function$;

create or replace function private.admin_list_turfs_impl(p_status text default null)
returns table(id uuid, name text, city text, area text, status text, created_at timestamptz,
              owner_id uuid, owner_name text, owner_email text, owner_phone text, court_count bigint)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select t.id, t.name, t.city, t.area, t.status::text, t.created_at,
           t.owner_id, p.full_name, p.email, p.phone,
           (select count(*) from public.courts c where c.turf_id = t.id)
    from public.turfs t
    left join public.profiles p on p.id = t.owner_id
    where p_status is null or t.status::text = p_status
    order by (t.status = 'pending') desc, t.created_at desc;
end;
$function$;

create or replace function private.admin_set_turf_status_impl(p_turf uuid, p_status public.turf_status, p_note text default null)
returns void
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare old_status public.turf_status;
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  select t.status into old_status from public.turfs t where t.id = p_turf for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_status in ('rejected', 'hidden') and length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'REASON_REQUIRED';
  end if;
  update public.turfs set status = p_status where id = p_turf;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), 'turf_status', 'turf', p_turf,
          jsonb_build_object('from', old_status, 'to', p_status, 'note', nullif(btrim(coalesce(p_note, '')), '')));
end;
$function$;

create or replace function private.admin_list_bookings_impl(p_status text default null, p_from date default null, p_to date default null, p_limit integer default 100)
returns table(id uuid, turf_name text, court_name text, player_name text, player_email text, player_phone text,
              guest_name text, start_at timestamptz, end_at timestamptz, status text, source text,
              total_amount numeric, created_at timestamptz)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select b.id, t.name, c.name, p.full_name, p.email, p.phone, b.guest_name, b.start_at, b.end_at,
           b.status::text, b.source::text, b.total_amount, b.created_at
    from public.bookings b
    join public.courts c on c.id = b.court_id
    join public.turfs t on t.id = c.turf_id
    left join public.profiles p on p.id = b.player_id
    where (p_status is null or b.status::text = p_status)
      and (p_from is null or b.start_at >= (p_from + time '00:00') at time zone 'Asia/Kolkata')
      and (p_to is null or b.start_at < (p_to + 1 + time '00:00') at time zone 'Asia/Kolkata')
    order by b.start_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$function$;

create or replace function private.admin_cancel_booking_impl(p_booking uuid, p_reason text)
returns void
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare old_status public.booking_status;
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'REASON_REQUIRED'; end if;
  select b.status into old_status from public.bookings b where b.id = p_booking for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if old_status not in ('held', 'confirmed', 'blocked') then raise exception 'NOT_ALLOWED'; end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(), hold_expires_at = null where id = p_booking;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), 'booking_cancel', 'booking', p_booking,
          jsonb_build_object('from', old_status, 'reason', btrim(p_reason)));
end;
$function$;

create or replace function private.admin_list_users_impl(p_role text default null)
returns table(id uuid, full_name text, email text, phone text, role text, created_at timestamptz,
              booking_count bigint, turf_count bigint)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select p.id, p.full_name, p.email, p.phone, r.role::text, p.created_at,
           (select count(*) from public.bookings b where b.player_id = p.id),
           (select count(*) from public.turfs t where t.owner_id = p.id)
    from public.profiles p
    left join public.user_roles r on r.user_id = p.id
    where p_role is null or r.role::text = p_role
    order by p.created_at desc;
end;
$function$;

create or replace function private.admin_audit_list_impl(p_limit integer default 100)
returns table(id uuid, action text, target_type text, target_id uuid, details jsonb, created_at timestamptz)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select a.id, a.action, a.target_type, a.target_id, a.details, a.created_at
    from public.admin_audit_log a
    order by a.created_at desc
    limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$function$;

create or replace function public.admin_overview() returns jsonb language sql
set search_path to 'pg_catalog', 'public', 'private' as $f$ select private.admin_overview_impl(); $f$;

create or replace function public.admin_list_turfs(p_status text default null)
returns table(id uuid, name text, city text, area text, status text, created_at timestamptz,
              owner_id uuid, owner_name text, owner_email text, owner_phone text, court_count bigint)
language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select * from private.admin_list_turfs_impl(p_status); $f$;

create or replace function public.admin_set_turf_status(p_turf uuid, p_status public.turf_status, p_note text default null)
returns void language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select private.admin_set_turf_status_impl(p_turf, p_status, p_note); $f$;

create or replace function public.admin_list_bookings(p_status text default null, p_from date default null, p_to date default null, p_limit integer default 100)
returns table(id uuid, turf_name text, court_name text, player_name text, player_email text, player_phone text,
              guest_name text, start_at timestamptz, end_at timestamptz, status text, source text,
              total_amount numeric, created_at timestamptz)
language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select * from private.admin_list_bookings_impl(p_status, p_from, p_to, p_limit); $f$;

create or replace function public.admin_cancel_booking(p_booking uuid, p_reason text)
returns void language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select private.admin_cancel_booking_impl(p_booking, p_reason); $f$;

create or replace function public.admin_list_users(p_role text default null)
returns table(id uuid, full_name text, email text, phone text, role text, created_at timestamptz,
              booking_count bigint, turf_count bigint)
language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select * from private.admin_list_users_impl(p_role); $f$;

create or replace function public.admin_audit_list(p_limit integer default 100)
returns table(id uuid, action text, target_type text, target_id uuid, details jsonb, created_at timestamptz)
language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select * from private.admin_audit_list_impl(p_limit); $f$;

revoke all on function private.admin_overview_impl() from public, anon;
revoke all on function private.admin_list_turfs_impl(text) from public, anon;
revoke all on function private.admin_set_turf_status_impl(uuid, public.turf_status, text) from public, anon;
revoke all on function private.admin_list_bookings_impl(text, date, date, integer) from public, anon;
revoke all on function private.admin_cancel_booking_impl(uuid, text) from public, anon;
revoke all on function private.admin_list_users_impl(text) from public, anon;
revoke all on function private.admin_audit_list_impl(integer) from public, anon;
grant execute on function private.admin_overview_impl() to authenticated;
grant execute on function private.admin_list_turfs_impl(text) to authenticated;
grant execute on function private.admin_set_turf_status_impl(uuid, public.turf_status, text) to authenticated;
grant execute on function private.admin_list_bookings_impl(text, date, date, integer) to authenticated;
grant execute on function private.admin_cancel_booking_impl(uuid, text) to authenticated;
grant execute on function private.admin_list_users_impl(text) to authenticated;
grant execute on function private.admin_audit_list_impl(integer) to authenticated;
revoke all on function public.admin_overview() from public, anon;
revoke all on function public.admin_list_turfs(text) from public, anon;
revoke all on function public.admin_set_turf_status(uuid, public.turf_status, text) from public, anon;
revoke all on function public.admin_list_bookings(text, date, date, integer) from public, anon;
revoke all on function public.admin_cancel_booking(uuid, text) from public, anon;
revoke all on function public.admin_list_users(text) from public, anon;
revoke all on function public.admin_audit_list(integer) from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_list_turfs(text) to authenticated;
grant execute on function public.admin_set_turf_status(uuid, public.turf_status, text) to authenticated;
grant execute on function public.admin_list_bookings(text, date, date, integer) to authenticated;
grant execute on function public.admin_cancel_booking(uuid, text) to authenticated;
grant execute on function public.admin_list_users(text) to authenticated;
grant execute on function public.admin_audit_list(integer) to authenticated;