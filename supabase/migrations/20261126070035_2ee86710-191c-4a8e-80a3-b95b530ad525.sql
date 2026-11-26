CREATE INDEX IF NOT EXISTS bookings_player_id_idx ON public.bookings (player_id);
CREATE INDEX IF NOT EXISTS courts_turf_id_idx ON public.courts (turf_id);
CREATE INDEX IF NOT EXISTS payouts_owner_id_idx ON public.payouts (owner_id);
CREATE INDEX IF NOT EXISTS platform_settings_updated_by_idx ON public.platform_settings (updated_by);
CREATE INDEX IF NOT EXISTS pricing_rules_court_id_idx ON public.pricing_rules (court_id);
CREATE INDEX IF NOT EXISTS turfs_owner_id_idx ON public.turfs (owner_id);

DROP POLICY IF EXISTS "Users read own role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins read all roles" ON public.user_roles;
CREATE POLICY "Users and admins read roles" ON public.user_roles
  FOR SELECT TO authenticated USING (
    user_id = auth.uid() OR private.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Owners read booker profiles" ON public.profiles;
CREATE POLICY "Authorized users read profiles" ON public.profiles
  FOR SELECT TO authenticated USING (
    id = auth.uid()
    OR private.has_role(auth.uid(), 'admin')
    OR (
      private.has_role(auth.uid(), 'owner') AND EXISTS (
        SELECT 1 FROM public.bookings b
        JOIN public.courts c ON c.id = b.court_id
        JOIN public.turfs t ON t.id = c.turf_id
        WHERE b.player_id = profiles.id AND t.owner_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Public reads approved turfs" ON public.turfs;
DROP POLICY IF EXISTS "Owners read own turfs" ON public.turfs;
DROP POLICY IF EXISTS "Admins read all turfs" ON public.turfs;
DROP POLICY IF EXISTS "Owners update own turfs" ON public.turfs;
DROP POLICY IF EXISTS "Admins update turfs" ON public.turfs;
CREATE POLICY "Public reads approved turfs" ON public.turfs
  FOR SELECT TO anon USING (status = 'approved');
CREATE POLICY "Authenticated reads visible turfs" ON public.turfs
  FOR SELECT TO authenticated USING (
    status = 'approved'
    OR (owner_id = auth.uid() AND private.has_role(auth.uid(), 'owner'))
    OR private.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "Owners and admins update turfs" ON public.turfs
  FOR UPDATE TO authenticated
  USING (
    (owner_id = auth.uid() AND private.has_role(auth.uid(), 'owner'))
    OR private.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    (owner_id = auth.uid() AND private.has_role(auth.uid(), 'owner'))
    OR private.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Public reads active courts at approved turfs" ON public.courts;
DROP POLICY IF EXISTS "Owners read own courts" ON public.courts;
DROP POLICY IF EXISTS "Admins read all courts" ON public.courts;
CREATE POLICY "Public reads active courts at approved turfs" ON public.courts
  FOR SELECT TO anon USING (
    is_active AND EXISTS (
      SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.status = 'approved'
    )
  );
CREATE POLICY "Authenticated reads courts" ON public.courts
  FOR SELECT TO authenticated USING (
    (is_active AND EXISTS (
      SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.status = 'approved'
    ))
    OR (private.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.turfs t WHERE t.id = courts.turf_id AND t.owner_id = auth.uid()
    ))
    OR private.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Public reads hours at approved turfs" ON public.court_hours;
DROP POLICY IF EXISTS "Public reads hours at approved turfs" ON public.court_hours;
DROP POLICY IF EXISTS "Owners read hours for own courts" ON public.court_hours;
DROP POLICY IF EXISTS "Admins read all court hours" ON public.court_hours;
CREATE POLICY "Public reads hours at approved turfs" ON public.court_hours
  FOR SELECT TO anon USING (
    EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = court_hours.court_id AND c.is_active AND t.status = 'approved'
    )
  );
CREATE POLICY "Authenticated reads court hours" ON public.court_hours
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = court_hours.court_id AND c.is_active AND t.status = 'approved'
    )
    OR (private.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = court_hours.court_id AND t.owner_id = auth.uid()
    ))
    OR private.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Public reads prices at approved turfs" ON public.pricing_rules;
DROP POLICY IF EXISTS "Owners read prices for own courts" ON public.pricing_rules;
DROP POLICY IF EXISTS "Admins read all prices" ON public.pricing_rules;
CREATE POLICY "Public reads prices at approved turfs" ON public.pricing_rules
  FOR SELECT TO anon USING (
    EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND c.is_active AND t.status = 'approved'
    )
  );
CREATE POLICY "Authenticated reads pricing rules" ON public.pricing_rules
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND c.is_active AND t.status = 'approved'
    )
    OR (private.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = pricing_rules.court_id AND t.owner_id = auth.uid()
    ))
    OR private.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Players read own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Owners read bookings for own courts" ON public.bookings;
DROP POLICY IF EXISTS "Admins read all bookings" ON public.bookings;
CREATE POLICY "Players owners and admins read bookings" ON public.bookings
  FOR SELECT TO authenticated USING (
    player_id = auth.uid()
    OR (private.has_role(auth.uid(), 'owner') AND EXISTS (
      SELECT 1 FROM public.courts c JOIN public.turfs t ON t.id = c.turf_id
      WHERE c.id = bookings.court_id AND t.owner_id = auth.uid()
    ))
    OR private.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Owners read own payouts" ON public.payouts;
DROP POLICY IF EXISTS "Admins read all payouts" ON public.payouts;
CREATE POLICY "Owners and admins read payouts" ON public.payouts
  FOR SELECT TO authenticated USING (
    (owner_id = auth.uid() AND private.has_role(auth.uid(), 'owner'))
    OR private.has_role(auth.uid(), 'admin')
  );