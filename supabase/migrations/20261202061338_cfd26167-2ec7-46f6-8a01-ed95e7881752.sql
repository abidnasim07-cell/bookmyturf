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
        and b.start_at < end_utc and b.end_at > start_utc);
    return next;
    cursor_local := end_local;
  end loop;
end;
$function$;

create or replace function public.get_court_slots(p_court uuid, p_date date)
returns table(slot_start timestamptz, slot_end timestamptz, price numeric, is_available boolean)
language sql
set search_path to 'pg_catalog', 'public', 'private'
as $function$
  select s.slot_start, s.slot_end, s.price, s.is_available
  from private.get_player_slots_impl(p_court, p_date) s;
$function$;

revoke all on function private.get_player_slots_impl(uuid, date) from public, anon;
grant execute on function private.get_player_slots_impl(uuid, date) to authenticated;
revoke all on function public.get_court_slots(uuid, date) from public, anon;
grant execute on function public.get_court_slots(uuid, date) to authenticated;