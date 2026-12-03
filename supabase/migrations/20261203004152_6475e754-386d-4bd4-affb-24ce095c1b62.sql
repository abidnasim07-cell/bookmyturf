-- Hold duration: 10 minutes -> 5 minutes. Everything else in private.hold_slot_impl is byte-identical
-- to the version in supabase/migrations/20261202073553_1ac3b5d1-c709-4c3c-ae8a-ab013515c4d0.sql.
-- CREATE OR REPLACE preserves the existing signature, SECURITY DEFINER, search_path and grants,
-- and the public.hold_slot wrapper is untouched. Existing held rows keep their own expiry.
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
  values (p_court, auth.uid(), p_start, p_end, 'held', 'online', booking_price, now() + interval '5 minutes')
  returning id into booking_id;
  return booking_id;
exception when exclusion_violation then
  raise exception 'SLOT_TAKEN' using errcode = 'P0001';
end;
$function$;