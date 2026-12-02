-- 1. Price scales with the number of slots covered; reject non-positive ranges.
create or replace function public.slot_price(p_court uuid, p_start timestamptz, p_end timestamptz)
returns numeric
language sql stable security definer
set search_path to 'public', 'extensions'
as $function$
  select pr.price_per_slot
         * (extract(epoch from (p_end - p_start))::integer / (c.slot_minutes * 60))
  from public.pricing_rules pr
  join public.courts c on c.id = pr.court_id
  join public.court_hours h on h.court_id = c.id
    and h.day_of_week = extract(dow from (p_start at time zone 'Asia/Kolkata'))::smallint
    and h.is_open
  where c.id = p_court
    and c.is_active
    and p_end > p_start
    and (p_start at time zone 'Asia/Kolkata')::date = (p_end at time zone 'Asia/Kolkata')::date
    and h.open_time <= (p_start at time zone 'Asia/Kolkata')::time
    and h.close_time >= (p_end at time zone 'Asia/Kolkata')::time
    and pr.days_of_week @> array[extract(dow from (p_start at time zone 'Asia/Kolkata'))::smallint]
    and pr.start_time <= (p_start at time zone 'Asia/Kolkata')::time
    and pr.end_time >= (p_end at time zone 'Asia/Kolkata')::time
    and mod(extract(epoch from ((p_start at time zone 'Asia/Kolkata')::time - h.open_time))::integer, c.slot_minutes * 60) = 0
    and mod(extract(epoch from (p_end - p_start))::integer, c.slot_minutes * 60) = 0
  order by pr.priority desc, pr.created_at asc, pr.id asc
  limit 1;
$function$;

-- 2. hold_slot: exactly one slot, approved turf only, max 3 active holds per player.
create or replace function private.hold_slot_impl(p_court uuid, p_start timestamptz, p_end timestamptz)
returns uuid
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'extensions', 'private'
as $function$
declare booking_id uuid; booking_price numeric; slot_len smallint;
begin
  if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
  if not private.has_role(auth.uid(), 'player') then raise exception 'NOT_ALLOWED'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  perform public.expire_holds();
  select c.slot_minutes into slot_len
  from public.courts c join public.turfs t on t.id = c.turf_id
  where c.id = p_court and c.is_active and t.status = 'approved';
  if not found or p_start <= now() or (p_end - p_start) <> make_interval(mins => slot_len) then
    raise exception 'INVALID_SLOT';
  end if;
  if (select count(*) from public.bookings where player_id = auth.uid() and status = 'held') >= 3 then
    raise exception 'TOO_MANY_HOLDS';
  end if;
  booking_price := public.slot_price(p_court, p_start, p_end);
  if booking_price is null then raise exception 'INVALID_SLOT'; end if;
  insert into public.bookings (court_id, player_id, start_at, end_at, status, source, total_amount, hold_expires_at)
  values (p_court, auth.uid(), p_start, p_end, 'held', 'online', booking_price, now() + interval '10 minutes')
  returning id into booking_id;
  return booking_id;
exception when exclusion_violation then
  raise exception 'SLOT_TAKEN' using errcode = 'P0001';
end;
$function$;

-- 3. Least-privilege table grants. All booking writes already go through SECURITY DEFINER RPCs.
revoke all on all tables in schema public from anon;
grant select on public.turfs, public.courts, public.court_hours, public.pricing_rules to anon;
revoke truncate, trigger, references on all tables in schema public from authenticated;
revoke insert, update, delete on public.bookings from authenticated;
revoke insert, update, delete on public.user_roles from authenticated;

-- 4. Event-trigger helper must not be callable by API roles.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;