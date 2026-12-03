create or replace function private.get_player_slots_impl(p_court uuid, p_date date)
returns table(slot_start timestamptz, slot_end timestamptz, price numeric, is_available boolean)
language plpgsql security definer
set search_path to 'pg_catalog', 'public', 'extensions', 'private'
as $function$
declare
  slot_length smallint; opening time; closing time;
  cursor_local timestamp; end_local timestamp; start_utc timestamptz; end_utc timestamptz;
begin
  if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
  select c.slot_minutes into slot_length
  from public.courts c join public.turfs t on t.id = c.turf_id
  where c.id = p_court and c.is_active and t.status = 'approved';
  if not found then raise exception 'INVALID_SLOT'; end if;
  perform public.expire_holds();
  select h.open_time, h.close_time into opening, closing
  from public.court_hours h
  where h.court_id = p_court and h.day_of_week = extract(dow from p_date)::smallint and h.is_open;
  if not found then return; end if;
  cursor_local := p_date + opening;
  while cursor_local + make_interval(mins => slot_length) <= p_date + closing loop
    end_local := cursor_local + make_interval(mins => slot_length);
    start_utc := cursor_local at time zone 'Asia/Kolkata';
    end_utc := end_local at time zone 'Asia/Kolkata';
    slot_start := start_utc; slot_end := end_utc;
    price := public.slot_price(p_court, start_utc, end_utc);
    is_available := start_utc > now() and not exists (
      select 1 from public.bookings b
      where b.court_id = p_court and b.status in ('held','confirmed','blocked')
        and b.start_at < end_utc and b.end_at > start_utc
        and not (b.status = 'held' and b.player_id = auth.uid() and b.hold_expires_at > now()));
    return next;
    cursor_local := end_local;
  end loop;
end;
$function$;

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
  select b.id into booking_id from public.bookings b where b.player_id = auth.uid() and b.court_id = p_court and b.start_at = p_start and b.end_at = p_end and b.status = 'held' and b.hold_expires_at > now();
  if found then return booking_id; end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(), hold_expires_at = null where player_id = auth.uid() and status = 'held';
  booking_price := public.slot_price(p_court, p_start, p_end);
  if booking_price is null then raise exception 'INVALID_SLOT'; end if;
  insert into public.bookings (court_id, player_id, start_at, end_at, status, source, total_amount, hold_expires_at)
  values (p_court, auth.uid(), p_start, p_end, 'held', 'online', booking_price, now() + interval '5 minutes')
  returning id into booking_id;
  return booking_id;
exception when exclusion_violation then
  raise exception 'SLOT_TAKEN' using errcode = 'P0001';
end;
$function$;