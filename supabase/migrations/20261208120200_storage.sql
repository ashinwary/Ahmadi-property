-- Photograph storage. Uploads go to a private bucket, and only processed copies (resized, with location and
-- camera data removed) are placed in the public buckets. Processing is built with the dashboard in Phase 10.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('property-drafts', 'property-drafts', false, 15728640, array['image/jpeg', 'image/png', 'image/webp']),
  ('property-images', 'property-images', true, 5242880, array['image/jpeg', 'image/webp']),
  ('site-images', 'site-images', true, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Public buckets are read through their public web address, so visitors need no policy here.
create policy staff_read_photos on storage.objects for select to authenticated
  using (bucket_id in ('property-drafts', 'property-images', 'site-images') and (select private.is_staff()));
create policy staff_upload_photos on storage.objects for insert to authenticated
  with check (bucket_id in ('property-drafts', 'property-images', 'site-images') and (select private.is_staff()));
create policy staff_replace_photos on storage.objects for update to authenticated
  using (bucket_id in ('property-drafts', 'property-images', 'site-images') and (select private.is_staff()))
  with check (bucket_id in ('property-drafts', 'property-images', 'site-images') and (select private.is_staff()));
create policy staff_remove_photos on storage.objects for delete to authenticated
  using (bucket_id in ('property-drafts', 'property-images', 'site-images') and (select private.is_staff()));
