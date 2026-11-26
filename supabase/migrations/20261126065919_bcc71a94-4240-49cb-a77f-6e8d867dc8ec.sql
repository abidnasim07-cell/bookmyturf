CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.user_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE ALL ON FUNCTION private.has_role(uuid, public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.user_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.user_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT _user_id = auth.uid() AND private.has_role(_user_id, _role);
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.user_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_role()
RETURNS public.user_role
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.my_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_role() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_turf_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.has_role(auth.uid(), 'admin') THEN
    NEW.status := OLD.status;
    NEW.commission_pct_override := OLD.commission_pct_override;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_turf_update() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.assign_initial_role_impl(p_role public.user_role)
RETURNS public.user_role
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE existing_role public.user_role;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF p_role NOT IN ('player', 'owner') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  SELECT role INTO existing_role FROM public.user_roles WHERE user_id = auth.uid();
  IF FOUND THEN
    IF existing_role <> p_role THEN RAISE EXCEPTION 'ROLE_ALREADY_ASSIGNED'; END IF;
    RETURN existing_role;
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), p_role);
  RETURN p_role;
END;
$$;
REVOKE ALL ON FUNCTION private.assign_initial_role_impl(public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.assign_initial_role_impl(public.user_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.assign_initial_role(p_role public.user_role)
RETURNS public.user_role
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.assign_initial_role_impl(p_role);
$$;
REVOKE ALL ON FUNCTION public.assign_initial_role(public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_initial_role(public.user_role) TO authenticated;

CREATE OR REPLACE FUNCTION private.get_slots_impl(p_court uuid, p_date date)
RETURNS TABLE(slot_start timestamptz, slot_end timestamptz, price numeric, is_available boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, private
AS $$
DECLARE
  court_owner uuid;
  slot_length smallint;
  opening time;
  closing time;
  cursor_local timestamp;
  end_local timestamp;
  start_utc timestamptz;
  end_utc timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  SELECT t.owner_id, c.slot_minutes INTO court_owner, slot_length
  FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
  WHERE c.id = p_court;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_YOUR_COURT'; END IF;
  IF court_owner <> auth.uid() OR NOT private.has_role(auth.uid(), 'owner') THEN
    RAISE EXCEPTION 'NOT_YOUR_COURT';
  END IF;
  PERFORM public.expire_holds();
  SELECT h.open_time, h.close_time INTO opening, closing
  FROM public.court_hours h
  WHERE h.court_id = p_court
    AND h.day_of_week = EXTRACT(DOW FROM p_date)::smallint
    AND h.is_open;
  IF NOT FOUND THEN RETURN; END IF;
  cursor_local := p_date + opening;
  WHILE cursor_local + make_interval(mins => slot_length) <= p_date + closing LOOP
    end_local := cursor_local + make_interval(mins => slot_length);
    start_utc := cursor_local AT TIME ZONE 'Asia/Kolkata';
    end_utc := end_local AT TIME ZONE 'Asia/Kolkata';
    slot_start := start_utc;
    slot_end := end_utc;
    price := public.slot_price(p_court, start_utc, end_utc);
    is_available := NOT EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.court_id = p_court AND b.status IN ('held', 'confirmed', 'blocked')
        AND b.start_at < end_utc AND b.end_at > start_utc
    );
    RETURN NEXT;
    cursor_local := end_local;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION private.get_slots_impl(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_slots_impl(uuid, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_slots(p_court uuid, p_date date)
RETURNS TABLE(slot_start timestamptz, slot_end timestamptz, price numeric, is_available boolean)
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT s.slot_start, s.slot_end, s.price, s.is_available
  FROM private.get_slots_impl(p_court, p_date) s;
$$;
REVOKE ALL ON FUNCTION public.get_slots(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_slots(uuid, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.hold_slot_impl(p_court uuid, p_start timestamptz, p_end timestamptz)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, private
AS $$
DECLARE booking_id uuid; booking_price numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF NOT private.has_role(auth.uid(), 'player') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  PERFORM public.expire_holds();
  booking_price := public.slot_price(p_court, p_start, p_end);
  IF booking_price IS NULL OR p_start <= now() THEN RAISE EXCEPTION 'INVALID_SLOT'; END IF;
  INSERT INTO public.bookings (court_id, player_id, start_at, end_at, status, source, total_amount, hold_expires_at)
  VALUES (p_court, auth.uid(), p_start, p_end, 'held', 'online', booking_price, now() + interval '10 minutes')
  RETURNING id INTO booking_id;
  RETURN booking_id;
EXCEPTION WHEN exclusion_violation THEN
  RAISE EXCEPTION 'SLOT_TAKEN' USING ERRCODE = 'P0001';
END;
$$;
REVOKE ALL ON FUNCTION private.hold_slot_impl(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.hold_slot_impl(uuid, timestamptz, timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hold_slot(p_court uuid, p_start timestamptz, p_end timestamptz)
RETURNS uuid
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.hold_slot_impl(p_court, p_start, p_end);
$$;
REVOKE ALL ON FUNCTION public.hold_slot(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hold_slot(uuid, timestamptz, timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION private.cancel_booking_impl(p_booking uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  UPDATE public.bookings
  SET status = 'cancelled', cancelled_at = now(), hold_expires_at = NULL
  WHERE id = p_booking AND player_id = auth.uid() AND status IN ('held', 'confirmed');
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.cancel_booking_impl(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.cancel_booking_impl(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.cancel_booking_impl(p_booking);
$$;
REVOKE ALL ON FUNCTION public.cancel_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.owner_block_slot_impl(
  p_court uuid, p_start timestamptz, p_end timestamptz,
  p_source public.booking_source, p_guest_name text, p_guest_phone text, p_notes text
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, private
AS $$
DECLARE
  booking_id uuid; court_owner uuid; slot_length smallint;
  opening time; closing time; start_local timestamp; end_local timestamp;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF NOT private.has_role(auth.uid(), 'owner') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF p_source NOT IN ('walk_in', 'phone', 'other') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  SELECT t.owner_id, c.slot_minutes INTO court_owner, slot_length
  FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
  WHERE c.id = p_court AND c.is_active;
  IF NOT FOUND OR court_owner <> auth.uid() THEN RAISE EXCEPTION 'NOT_YOUR_COURT'; END IF;
  PERFORM public.expire_holds();
  start_local := p_start AT TIME ZONE 'Asia/Kolkata';
  end_local := p_end AT TIME ZONE 'Asia/Kolkata';
  IF p_start <= now() OR end_local <= start_local OR start_local::date <> end_local::date THEN
    RAISE EXCEPTION 'INVALID_SLOT';
  END IF;
  SELECT h.open_time, h.close_time INTO opening, closing
  FROM public.court_hours h
  WHERE h.court_id = p_court
    AND h.day_of_week = EXTRACT(DOW FROM start_local)::smallint AND h.is_open;
  IF NOT FOUND OR start_local::time < opening OR end_local::time > closing THEN
    RAISE EXCEPTION 'INVALID_SLOT';
  END IF;
  IF MOD(EXTRACT(EPOCH FROM (start_local::time - opening))::integer, slot_length * 60) <> 0
     OR MOD(EXTRACT(EPOCH FROM (p_end - p_start))::integer, slot_length * 60) <> 0 THEN
    RAISE EXCEPTION 'INVALID_SLOT';
  END IF;
  INSERT INTO public.bookings (court_id, start_at, end_at, status, source, guest_name, guest_phone, notes)
  VALUES (p_court, p_start, p_end, 'blocked', p_source, NULLIF(p_guest_name, ''), NULLIF(p_guest_phone, ''), NULLIF(p_notes, ''))
  RETURNING id INTO booking_id;
  RETURN booking_id;
EXCEPTION WHEN exclusion_violation THEN
  RAISE EXCEPTION 'SLOT_TAKEN' USING ERRCODE = 'P0001';
END;
$$;
REVOKE ALL ON FUNCTION private.owner_block_slot_impl(uuid, timestamptz, timestamptz, public.booking_source, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.owner_block_slot_impl(uuid, timestamptz, timestamptz, public.booking_source, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.owner_block_slot(
  p_court uuid, p_start timestamptz, p_end timestamptz,
  p_source public.booking_source, p_guest_name text, p_guest_phone text, p_notes text
)
RETURNS uuid
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.owner_block_slot_impl(p_court, p_start, p_end, p_source, p_guest_name, p_guest_phone, p_notes);
$$;
REVOKE ALL ON FUNCTION public.owner_block_slot(uuid, timestamptz, timestamptz, public.booking_source, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_block_slot(uuid, timestamptz, timestamptz, public.booking_source, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION private.owner_release_block_impl(p_booking uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF NOT private.has_role(auth.uid(), 'owner') THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  UPDATE public.bookings b
  SET status = 'cancelled', cancelled_at = now()
  FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
  WHERE b.id = p_booking AND b.court_id = c.id AND t.owner_id = auth.uid() AND b.status = 'blocked';
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.owner_release_block_impl(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.owner_release_block_impl(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.owner_release_block(p_booking uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.owner_release_block_impl(p_booking);
$$;
REVOKE ALL ON FUNCTION public.owner_release_block(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_release_block(uuid) TO authenticated;