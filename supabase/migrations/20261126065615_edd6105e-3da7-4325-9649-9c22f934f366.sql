SET search_path TO public, extensions;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

CREATE TYPE public.user_role AS ENUM ('player', 'owner', 'admin');
CREATE TYPE public.turf_status AS ENUM ('approved', 'hidden');
CREATE TYPE public.booking_status AS ENUM ('held', 'confirmed', 'blocked', 'cancelled');
CREATE TYPE public.booking_source AS ENUM ('online', 'walk_in', 'phone', 'other');
CREATE TYPE public.payout_status AS ENUM ('pending', 'paid', 'failed');

CREATE TABLE public.user_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own role" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.user_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.user_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_role()
RETURNS public.user_role
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.my_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_role() TO authenticated, service_role;

CREATE POLICY "Admins read all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  phone text UNIQUE,
  full_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Admins read all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.turfs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  city text NOT NULL,
  area text NOT NULL DEFAULT '',
  address text NOT NULL,
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  amenities text[] NOT NULL DEFAULT '{}',
  photos text[] NOT NULL DEFAULT '{}',
  status public.turf_status NOT NULL DEFAULT 'approved',
  commission_pct_override numeric(5, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT turfs_latitude_range CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT turfs_longitude_range CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT turfs_commission_range CHECK (commission_pct_override IS NULL OR commission_pct_override BETWEEN 0 AND 100)
);
GRANT SELECT ON public.turfs TO anon, authenticated;
GRANT INSERT, UPDATE ON public.turfs TO authenticated;
GRANT ALL ON public.turfs TO service_role;
ALTER TABLE public.turfs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads approved turfs" ON public.turfs
  FOR SELECT TO anon, authenticated USING (status = 'approved');
CREATE POLICY "Owners read own turfs" ON public.turfs
  FOR SELECT TO authenticated USING (owner_id = auth.uid() AND public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Admins read all turfs" ON public.turfs
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners create live turfs" ON public.turfs
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND public.has_role(auth.uid(), 'owner') AND status = 'approved');
CREATE POLICY "Owners update own turfs" ON public.turfs
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() AND public.has_role(auth.uid(), 'owner'))
  WITH CHECK (owner_id = auth.uid() AND public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Admins update turfs" ON public.turfs
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.courts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turf_id uuid NOT NULL REFERENCES public.turfs(id) ON DELETE CASCADE,
  name text NOT NULL,
  sports text[] NOT NULL DEFAULT '{}',
  slot_minutes smallint NOT NULL DEFAULT 60,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT courts_slot_minutes_allowed CHECK (slot_minutes IN (30, 60, 90, 120))
);
GRANT SELECT ON public.courts TO anon, authenticated;
GRANT INSERT, UPDATE ON public.courts TO authenticated;
GRANT ALL ON public.courts TO service_role;
ALTER TABLE public.courts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads active courts at approved turfs" ON public.courts
  FOR SELECT TO anon, authenticated USING (
    is_active AND EXISTS (
      SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.status = 'approved'
    )
  );
CREATE POLICY "Owners read own courts" ON public.courts
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Admins read all courts" ON public.courts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners add courts to own turfs" ON public.courts
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Owners update courts on own turfs" ON public.courts
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'owner') AND EXISTS (
    SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.owner_id = auth.uid()
  ))
  WITH CHECK (public.has_role(auth.uid(), 'owner') AND EXISTS (
    SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.owner_id = auth.uid()
  ));

CREATE TABLE public.court_hours (
  court_id uuid NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL,
  is_open boolean NOT NULL DEFAULT true,
  open_time time,
  close_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (court_id, day_of_week),
  CONSTRAINT court_hours_weekday_range CHECK (day_of_week BETWEEN 0 AND 6)
);
GRANT SELECT ON public.court_hours TO anon, authenticated;
GRANT INSERT, UPDATE ON public.court_hours TO authenticated;
GRANT ALL ON public.court_hours TO service_role;
ALTER TABLE public.court_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads hours at approved turfs" ON public.court_hours
  FOR SELECT TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = court_hours.court_id AND c.is_active AND t.status = 'approved'
    )
  );
CREATE POLICY "Owners read hours for own courts" ON public.court_hours
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = court_hours.court_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Admins read all court hours" ON public.court_hours
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners add hours for own courts" ON public.court_hours
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = court_hours.court_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Owners update hours for own courts" ON public.court_hours
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'owner') AND EXISTS (
    SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
    WHERE c.id = court_hours.court_id AND t.owner_id = auth.uid()
  ))
  WITH CHECK (public.has_role(auth.uid(), 'owner') AND EXISTS (
    SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
    WHERE c.id = court_hours.court_id AND t.owner_id = auth.uid()
  ));

CREATE TABLE public.pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id uuid NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  label text NOT NULL,
  days_of_week smallint[] NOT NULL DEFAULT '{1,2,3,4,5}',
  start_time time NOT NULL,
  end_time time NOT NULL,
  price_per_slot numeric(10, 2) NOT NULL DEFAULT 0,
  priority smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pricing_rules TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.pricing_rules TO authenticated;
GRANT ALL ON public.pricing_rules TO service_role;
ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads prices at approved turfs" ON public.pricing_rules
  FOR SELECT TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND c.is_active AND t.status = 'approved'
    )
  );
CREATE POLICY "Owners read prices for own courts" ON public.pricing_rules
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Admins read all prices" ON public.pricing_rules
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners add prices for own courts" ON public.pricing_rules
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Owners update prices for own courts" ON public.pricing_rules
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'owner') AND EXISTS (
    SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
    WHERE c.id = pricing_rules.court_id AND t.owner_id = auth.uid()
  ))
  WITH CHECK (public.has_role(auth.uid(), 'owner') AND EXISTS (
    SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
    WHERE c.id = pricing_rules.court_id AND t.owner_id = auth.uid()
  ));
CREATE POLICY "Owners delete prices for own courts" ON public.pricing_rules
  FOR DELETE TO authenticated USING (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND t.owner_id = auth.uid()
    )
  );

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id uuid NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  player_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  status public.booking_status NOT NULL DEFAULT 'held',
  source public.booking_source NOT NULL DEFAULT 'online',
  guest_name text,
  guest_phone text,
  notes text,
  total_amount numeric(12, 2) NOT NULL DEFAULT 0,
  advance_paid numeric(12, 2) NOT NULL DEFAULT 0,
  commission_amount numeric(12, 2) NOT NULL DEFAULT 0,
  hold_expires_at timestamptz,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_nonnegative_amounts CHECK (
    total_amount >= 0 AND advance_paid >= 0 AND commission_amount >= 0
  ),
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    court_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (status IN ('held', 'confirmed', 'blocked'))
);
GRANT SELECT ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read own bookings" ON public.bookings
  FOR SELECT TO authenticated USING (player_id = auth.uid());
CREATE POLICY "Owners read bookings for own courts" ON public.bookings
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = bookings.court_id AND t.owner_id = auth.uid()
    )
  );
CREATE POLICY "Admins read all bookings" ON public.bookings
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Owners read booker profiles" ON public.profiles
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.bookings b
      JOIN public.courts c ON c.id = b.court_id
      JOIN public.turfs t ON t.id = c.turf_id
      WHERE b.player_id = profiles.id AND t.owner_id = auth.uid()
    )
  );

CREATE TABLE public.platform_settings (
  setting_key text PRIMARY KEY,
  setting_value jsonb NOT NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_settings TO authenticated;
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage platform settings" ON public.platform_settings
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  period_start date NOT NULL,
  period_end date NOT NULL,
  status public.payout_status NOT NULL DEFAULT 'pending',
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payouts_nonnegative_amount CHECK (amount >= 0)
);
GRANT SELECT ON public.payouts TO authenticated;
GRANT ALL ON public.payouts TO service_role;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read own payouts" ON public.payouts
  FOR SELECT TO authenticated USING (owner_id = auth.uid() AND public.has_role(auth.uid(), 'owner'));
CREATE POLICY "Admins read all payouts" ON public.payouts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, phone, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(NEW.phone, ''), NULLIF(NEW.raw_user_meta_data->>'phone', '')),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), '')
  );
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_turf_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    NEW.status := OLD.status;
    NEW.commission_pct_override := OLD.commission_pct_override;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_court_hours()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.is_open AND (NEW.open_time IS NULL OR NEW.close_time IS NULL OR NEW.close_time <= NEW.open_time) THEN
    RAISE EXCEPTION 'INVALID_HOURS';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_pricing_rule()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.end_time <= NEW.start_time OR NEW.price_per_slot < 0 OR cardinality(NEW.days_of_week) = 0
     OR EXISTS (SELECT 1 FROM unnest(NEW.days_of_week) d WHERE d < 0 OR d > 6) THEN
    RAISE EXCEPTION 'INVALID_PRICE_RULE';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_booking_range()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.end_at <= NEW.start_at THEN
    RAISE EXCEPTION 'INVALID_SLOT';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.expire_holds()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE expired_count integer;
BEGIN
  UPDATE public.bookings
  SET status = 'cancelled', hold_expires_at = NULL, cancelled_at = now()
  WHERE status = 'held' AND hold_expires_at IS NOT NULL AND hold_expires_at <= now();
  GET DIAGNOSTICS expired_count = ROW_COUNT;
  RETURN expired_count;
END;
$$;
REVOKE ALL ON FUNCTION public.expire_holds() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_holds() TO service_role;

CREATE OR REPLACE FUNCTION public.slot_price(p_court uuid, p_start timestamptz, p_end timestamptz)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT pr.price_per_slot
  FROM public.pricing_rules pr
  JOIN public.courts c ON c.id = pr.court_id
  JOIN public.court_hours h ON h.court_id = c.id
    AND h.day_of_week = EXTRACT(DOW FROM (p_start AT TIME ZONE 'Asia/Kolkata'))::smallint
    AND h.is_open
  WHERE c.id = p_court
    AND c.is_active
    AND (p_start AT TIME ZONE 'Asia/Kolkata')::date = (p_end AT TIME ZONE 'Asia/Kolkata')::date
    AND h.open_time <= (p_start AT TIME ZONE 'Asia/Kolkata')::time
    AND h.close_time >= (p_end AT TIME ZONE 'Asia/Kolkata')::time
    AND pr.days_of_week @> ARRAY[EXTRACT(DOW FROM (p_start AT TIME ZONE 'Asia/Kolkata'))::smallint]
    AND pr.start_time <= (p_start AT TIME ZONE 'Asia/Kolkata')::time
    AND pr.end_time >= (p_end AT TIME ZONE 'Asia/Kolkata')::time
    AND MOD(EXTRACT(EPOCH FROM ((p_start AT TIME ZONE 'Asia/Kolkata')::time - h.open_time))::integer, c.slot_minutes * 60) = 0
    AND MOD(EXTRACT(EPOCH FROM (p_end - p_start))::integer, c.slot_minutes * 60) = 0
  ORDER BY pr.priority DESC, pr.created_at ASC, pr.id ASC
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.slot_price(uuid, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.slot_price(uuid, timestamptz, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.get_slots(p_court uuid, p_date date)
RETURNS TABLE(slot_start timestamptz, slot_end timestamptz, price numeric, is_available boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions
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
  IF court_owner <> auth.uid() OR public.my_role() <> 'owner' THEN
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
      WHERE b.court_id = p_court
        AND b.status IN ('held', 'confirmed', 'blocked')
        AND b.start_at < end_utc AND b.end_at > start_utc
    );
    RETURN NEXT;
    cursor_local := end_local;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.get_slots(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_slots(uuid, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hold_slot(p_court uuid, p_start timestamptz, p_end timestamptz)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  booking_id uuid;
  booking_price numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF public.my_role() <> 'player' THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  PERFORM public.expire_holds();
  booking_price := public.slot_price(p_court, p_start, p_end);
  IF booking_price IS NULL THEN RAISE EXCEPTION 'INVALID_SLOT'; END IF;
  IF p_start <= now() THEN RAISE EXCEPTION 'INVALID_SLOT'; END IF;
  INSERT INTO public.bookings (court_id, player_id, start_at, end_at, status, source, total_amount, hold_expires_at)
  VALUES (p_court, auth.uid(), p_start, p_end, 'held', 'online', booking_price, now() + interval '10 minutes')
  RETURNING id INTO booking_id;
  RETURN booking_id;
EXCEPTION WHEN exclusion_violation THEN
  RAISE EXCEPTION 'SLOT_TAKEN' USING ERRCODE = 'P0001';
END;
$$;
REVOKE ALL ON FUNCTION public.hold_slot(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hold_slot(uuid, timestamptz, timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.confirm_booking(p_booking uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.bookings
  SET status = 'confirmed', confirmed_at = now(), hold_expires_at = NULL
  WHERE id = p_booking AND status = 'held' AND hold_expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_SLOT'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_booking(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.cancel_booking(p_booking uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  UPDATE public.bookings
  SET status = 'cancelled', cancelled_at = now(), hold_expires_at = NULL
  WHERE id = p_booking AND player_id = auth.uid() AND status IN ('held', 'confirmed');
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_booking(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.owner_block_slot(
  p_court uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_source public.booking_source,
  p_guest_name text,
  p_guest_phone text,
  p_notes text
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  booking_id uuid;
  court_owner uuid;
  slot_length smallint;
  opening time;
  closing time;
  start_local timestamp;
  end_local timestamp;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF public.my_role() <> 'owner' THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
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
    AND h.day_of_week = EXTRACT(DOW FROM start_local)::smallint
    AND h.is_open;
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
REVOKE ALL ON FUNCTION public.owner_block_slot(uuid, timestamptz, timestamptz, public.booking_source, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_block_slot(uuid, timestamptz, timestamptz, public.booking_source, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.owner_release_block(p_booking uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'LOGIN_REQUIRED'; END IF;
  IF public.my_role() <> 'owner' THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  UPDATE public.bookings b
  SET status = 'cancelled', cancelled_at = now()
  FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
  WHERE b.id = p_booking AND b.court_id = c.id AND t.owner_id = auth.uid() AND b.status = 'blocked';
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.owner_release_block(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_release_block(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_initial_role(p_role public.user_role)
RETURNS public.user_role
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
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
REVOKE ALL ON FUNCTION public.assign_initial_role(public.user_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_initial_role(public.user_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_turf_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    NEW.status := OLD.status;
    NEW.commission_pct_override := OLD.commission_pct_override;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_court_hours()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.is_open AND (NEW.open_time IS NULL OR NEW.close_time IS NULL OR NEW.close_time <= NEW.open_time) THEN
    RAISE EXCEPTION 'INVALID_HOURS';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_pricing_rule()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.end_time <= NEW.start_time OR NEW.price_per_slot < 0 OR cardinality(NEW.days_of_week) = 0
     OR EXISTS (SELECT 1 FROM unnest(NEW.days_of_week) d WHERE d < 0 OR d > 6) THEN
    RAISE EXCEPTION 'INVALID_PRICE_RULE';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_booking_range()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.end_at <= NEW.start_at THEN
    RAISE EXCEPTION 'INVALID_SLOT';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER trg_guard_turf_update
  BEFORE UPDATE ON public.turfs
  FOR EACH ROW EXECUTE FUNCTION public.guard_turf_update();
CREATE TRIGGER trg_validate_court_hours
  BEFORE INSERT OR UPDATE ON public.court_hours
  FOR EACH ROW EXECUTE FUNCTION public.validate_court_hours();
CREATE TRIGGER trg_validate_pricing_rule
  BEFORE INSERT OR UPDATE ON public.pricing_rules
  FOR EACH ROW EXECUTE FUNCTION public.validate_pricing_rule();
CREATE TRIGGER trg_validate_booking_range
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.validate_booking_range();

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_turfs_updated_at BEFORE UPDATE ON public.turfs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_courts_updated_at BEFORE UPDATE ON public.courts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_court_hours_updated_at BEFORE UPDATE ON public.court_hours FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_pricing_rules_updated_at BEFORE UPDATE ON public.pricing_rules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_platform_settings_updated_at BEFORE UPDATE ON public.platform_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();