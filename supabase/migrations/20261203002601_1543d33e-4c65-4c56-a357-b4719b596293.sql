create table if not exists public.wallets (
  user_id uuid primary key references public.profiles(id),
  balance numeric(12,2) not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  kind text not null check (kind in ('topup', 'booking_payment', 'refund', 'adjustment')),
  amount numeric(12,2) not null check (amount <> 0),
  balance_after numeric(12,2) not null check (balance_after >= 0),
  booking_id uuid references public.bookings(id) on delete set null,
  reference text,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists wallet_transactions_topup_reference
  on public.wallet_transactions (lower(reference)) where kind = 'topup' and reference is not null;
create index if not exists wallet_transactions_user_time on public.wallet_transactions (user_id, created_at desc);

alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
drop policy if exists "Players and admin read wallets" on public.wallets;
create policy "Players and admin read wallets" on public.wallets
  for select to authenticated using (user_id = auth.uid() or private.has_role(auth.uid(), 'admin'));
drop policy if exists "Players and admin read wallet transactions" on public.wallet_transactions;
create policy "Players and admin read wallet transactions" on public.wallet_transactions
  for select to authenticated using (user_id = auth.uid() or private.has_role(auth.uid(), 'admin'));
revoke all on public.wallets, public.wallet_transactions from anon, authenticated;
grant select on public.wallets, public.wallet_transactions to authenticated;

drop trigger if exists trg_wallet_ledger_immutable on public.wallet_transactions;
create trigger trg_wallet_ledger_immutable before update or delete on public.wallet_transactions
  for each row execute function private.audit_log_immutable();

create or replace function private.wallet_apply(
  p_user uuid, p_amount numeric, p_kind text, p_booking uuid, p_reference text, p_note text, p_actor uuid)
returns numeric
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare new_balance numeric;
begin
  if p_amount is null or p_amount = 0 then raise exception 'INVALID_AMOUNT'; end if;
  insert into public.wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  begin
    update public.wallets set balance = balance + p_amount, updated_at = now()
    where user_id = p_user returning balance into new_balance;
  exception when check_violation then
    raise exception 'INSUFFICIENT_BALANCE';
  end;
  insert into public.wallet_transactions (user_id, kind, amount, balance_after, booking_id, reference, note, created_by)
  values (p_user, p_kind, p_amount, new_balance, p_booking, p_reference, p_note, p_actor);
  return new_balance;
end;
$function$;
revoke all on function private.wallet_apply(uuid, numeric, text, uuid, text, text, uuid) from public, anon, authenticated;

create or replace function private.pay_booking_from_wallet_impl(p_booking uuid)
returns numeric
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare b public.bookings; bal numeric;
begin
  if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
  if not private.has_role(auth.uid(), 'player') then raise exception 'NOT_ALLOWED'; end if;
  perform public.expire_holds();
  select * into b from public.bookings where id = p_booking and player_id = auth.uid() for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if b.status <> 'held' or b.hold_expires_at is null or b.hold_expires_at <= now() then raise exception 'HOLD_EXPIRED'; end if;
  if b.start_at <= now() then raise exception 'INVALID_SLOT'; end if;
  if b.total_amount > 0 then
    bal := private.wallet_apply(auth.uid(), -b.total_amount, 'booking_payment', b.id, null, null, auth.uid());
  else
    select coalesce((select w.balance from public.wallets w where w.user_id = auth.uid()), 0) into bal;
  end if;
  update public.bookings
  set status = 'confirmed', confirmed_at = now(), hold_expires_at = null, advance_paid = b.total_amount
  where id = b.id;
  return bal;
end;
$function$;

create or replace function private.cancel_booking_impl(p_booking uuid)
returns void
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare b public.bookings;
begin
  if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into b from public.bookings
  where id = p_booking and player_id = auth.uid() and status in ('held', 'confirmed') for update;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  if b.status = 'confirmed' and b.start_at <= now() then raise exception 'NOT_ALLOWED'; end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(), hold_expires_at = null where id = b.id;
  if b.status = 'confirmed' and b.advance_paid > 0 then
    perform private.wallet_apply(auth.uid(), b.advance_paid, 'refund', b.id, null, 'Booking cancelled', auth.uid());
  end if;
end;
$function$;

create or replace function private.admin_cancel_booking_impl(p_booking uuid, p_reason text)
returns void
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare b public.bookings; refunded numeric := 0;
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'REASON_REQUIRED'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if b.status not in ('held', 'confirmed', 'blocked') then raise exception 'NOT_ALLOWED'; end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(), hold_expires_at = null where id = p_booking;
  if b.status = 'confirmed' and b.source = 'online' and b.player_id is not null and b.advance_paid > 0 then
    perform private.wallet_apply(b.player_id, b.advance_paid, 'refund', b.id,
                                 null, 'Cancelled by BookMyTurf: ' || btrim(p_reason), auth.uid());
    refunded := b.advance_paid;
  end if;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), 'booking_cancel', 'booking', p_booking,
          jsonb_build_object('from', b.status, 'reason', btrim(p_reason), 'refunded', refunded));
end;
$function$;

create or replace function private.admin_wallet_topup_impl(p_user uuid, p_amount numeric, p_reference text, p_note text default null)
returns numeric
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare amt numeric; bal numeric;
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  amt := round(coalesce(p_amount, 0), 2);
  if amt <= 0 or amt > 50000 then raise exception 'INVALID_AMOUNT'; end if;
  if length(btrim(coalesce(p_reference, ''))) < 3 then raise exception 'REFERENCE_REQUIRED'; end if;
  if not exists (select 1 from public.user_roles r where r.user_id = p_user and r.role = 'player') then
    raise exception 'NOT_FOUND';
  end if;
  begin
    bal := private.wallet_apply(p_user, amt, 'topup', null, btrim(p_reference), nullif(btrim(coalesce(p_note, '')), ''), auth.uid());
  exception when unique_violation then
    raise exception 'DUPLICATE_REFERENCE';
  end;
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), 'wallet_topup', 'user', p_user,
          jsonb_build_object('amount', amt, 'reference', btrim(p_reference), 'balance_after', bal));
  return bal;
end;
$function$;

create or replace function private.admin_wallet_adjust_impl(p_user uuid, p_amount numeric, p_note text)
returns numeric
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare amt numeric; bal numeric;
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  amt := round(coalesce(p_amount, 0), 2);
  if amt = 0 or abs(amt) > 50000 then raise exception 'INVALID_AMOUNT'; end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'REASON_REQUIRED'; end if;
  if not exists (select 1 from public.user_roles r where r.user_id = p_user and r.role = 'player') then
    raise exception 'NOT_FOUND';
  end if;
  bal := private.wallet_apply(p_user, amt, 'adjustment', null, null, btrim(p_note), auth.uid());
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), 'wallet_adjust', 'user', p_user,
          jsonb_build_object('amount', amt, 'reason', btrim(p_note), 'balance_after', bal));
  return bal;
end;
$function$;

create or replace function private.admin_list_wallets_impl(p_search text default null)
returns table(id uuid, full_name text, email text, phone text, balance numeric, last_topup_at timestamptz)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select p.id, p.full_name, p.email, p.phone, coalesce(w.balance, 0),
           (select max(t.created_at) from public.wallet_transactions t where t.user_id = p.id and t.kind = 'topup')
    from public.profiles p
    join public.user_roles r on r.user_id = p.id and r.role = 'player'
    left join public.wallets w on w.user_id = p.id
    where p_search is null or btrim(p_search) = ''
       or p.full_name ilike '%' || btrim(p_search) || '%'
       or p.email ilike '%' || btrim(p_search) || '%'
       or p.phone ilike '%' || btrim(p_search) || '%'
    order by p.full_name nulls last, p.created_at desc
    limit 200;
end;
$function$;

create or replace function private.admin_wallet_history_impl(p_user uuid, p_limit integer default 50)
returns table(id uuid, kind text, amount numeric, balance_after numeric, reference text, note text,
              booking_id uuid, created_at timestamptz)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not private.has_role(auth.uid(), 'admin') then raise exception 'NOT_ALLOWED'; end if;
  return query
    select t.id, t.kind, t.amount, t.balance_after, t.reference, t.note, t.booking_id, t.created_at
    from public.wallet_transactions t
    where t.user_id = p_user
    order by t.created_at desc, t.id desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$function$;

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
                         where b.status = 'confirmed' and b.start_at >= now() - interval '30 days'),
    'wallet_balance_total', (select coalesce(sum(w.balance), 0) from public.wallets w)
  );
end;
$function$;

create or replace function public.pay_booking_from_wallet(p_booking uuid)
returns numeric language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select private.pay_booking_from_wallet_impl(p_booking); $f$;

create or replace function public.admin_wallet_topup(p_user uuid, p_amount numeric, p_reference text, p_note text default null)
returns numeric language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select private.admin_wallet_topup_impl(p_user, p_amount, p_reference, p_note); $f$;

create or replace function public.admin_wallet_adjust(p_user uuid, p_amount numeric, p_note text)
returns numeric language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select private.admin_wallet_adjust_impl(p_user, p_amount, p_note); $f$;

create or replace function public.admin_list_wallets(p_search text default null)
returns table(id uuid, full_name text, email text, phone text, balance numeric, last_topup_at timestamptz)
language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select * from private.admin_list_wallets_impl(p_search); $f$;

create or replace function public.admin_wallet_history(p_user uuid, p_limit integer default 50)
returns table(id uuid, kind text, amount numeric, balance_after numeric, reference text, note text,
              booking_id uuid, created_at timestamptz)
language sql set search_path to 'pg_catalog', 'public', 'private'
as $f$ select * from private.admin_wallet_history_impl(p_user, p_limit); $f$;

revoke all on function private.pay_booking_from_wallet_impl(uuid) from public, anon;
revoke all on function private.admin_wallet_topup_impl(uuid, numeric, text, text) from public, anon;
revoke all on function private.admin_wallet_adjust_impl(uuid, numeric, text) from public, anon;
revoke all on function private.admin_list_wallets_impl(text) from public, anon;
revoke all on function private.admin_wallet_history_impl(uuid, integer) from public, anon;
grant execute on function private.pay_booking_from_wallet_impl(uuid) to authenticated;
grant execute on function private.admin_wallet_topup_impl(uuid, numeric, text, text) to authenticated;
grant execute on function private.admin_wallet_adjust_impl(uuid, numeric, text) to authenticated;
grant execute on function private.admin_list_wallets_impl(text) to authenticated;
grant execute on function private.admin_wallet_history_impl(uuid, integer) to authenticated;
revoke all on function public.pay_booking_from_wallet(uuid) from public, anon;
revoke all on function public.admin_wallet_topup(uuid, numeric, text, text) from public, anon;
revoke all on function public.admin_wallet_adjust(uuid, numeric, text) from public, anon;
revoke all on function public.admin_list_wallets(text) from public, anon;
revoke all on function public.admin_wallet_history(uuid, integer) from public, anon;
grant execute on function public.pay_booking_from_wallet(uuid) to authenticated;
grant execute on function public.admin_wallet_topup(uuid, numeric, text, text) to authenticated;
grant execute on function public.admin_wallet_adjust(uuid, numeric, text) to authenticated;
grant execute on function public.admin_list_wallets(text) to authenticated;
grant execute on function public.admin_wallet_history(uuid, integer) to authenticated;