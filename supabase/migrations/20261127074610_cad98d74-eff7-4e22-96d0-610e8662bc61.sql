CREATE POLICY "Public reads turf photos" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'turf-photos');

CREATE POLICY "Owners upload turf photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'turf-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND private.has_role(auth.uid(), 'owner')
    AND EXISTS (
      SELECT 1 FROM public.turfs t
      WHERE t.id::text = (storage.foldername(name))[2]
        AND t.owner_id = auth.uid()
    )
  );

CREATE POLICY "Owners delete own turf photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'turf-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND private.has_role(auth.uid(), 'owner')
    AND EXISTS (
      SELECT 1 FROM public.turfs t
      WHERE t.id::text = (storage.foldername(name))[2]
        AND t.owner_id = auth.uid()
    )
  );