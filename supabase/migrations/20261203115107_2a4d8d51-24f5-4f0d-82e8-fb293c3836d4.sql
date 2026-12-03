drop policy "Owners upload turf photos" on storage.objects;
drop policy "Owners delete own turf photos" on storage.objects;
create policy "Owners upload turf photos" on storage.objects for insert to authenticated
with check (
  bucket_id = 'turf-photos'
  and (storage.foldername(objects.name))[1] = auth.uid()::text
  and private.has_role(auth.uid(), 'owner'::user_role)
  and exists (select 1 from public.turfs t where t.id::text = (storage.foldername(objects.name))[2] and t.owner_id = auth.uid())
);
create policy "Owners delete own turf photos" on storage.objects for delete to authenticated
using (
  bucket_id = 'turf-photos'
  and (storage.foldername(objects.name))[1] = auth.uid()::text
  and private.has_role(auth.uid(), 'owner'::user_role)
  and exists (select 1 from public.turfs t where t.id::text = (storage.foldername(objects.name))[2] and t.owner_id = auth.uid())
);