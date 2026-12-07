-- NutriScan AI v5: private storage for food photos and avatars.
-- Deploy signed URL support before applying this migration.
-- Existing files and database references are preserved.

begin;

update storage.buckets
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']::text[]
where id = 'uploads';

-- Remove anonymous public access.
drop policy if exists uploads_public_read on storage.objects;
drop policy if exists uploads_select_own on storage.objects;
create policy uploads_select_own on storage.objects
for select to authenticated
using (
  bucket_id = 'uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('foods','avatars')
);

-- Restrict new uploads to the authenticated owner's permitted folders.
drop policy if exists uploads_insert_own on storage.objects;
create policy uploads_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('foods','avatars')
  and array_length(storage.foldername(name),1) = 2
  and lower(storage.extension(name)) in ('jpg','jpeg','png','webp')
);

-- Prevent file updates from changing ownership or leaving allowed folders.
drop policy if exists uploads_update_own on storage.objects;
create policy uploads_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('foods','avatars')
)
with check (
  bucket_id = 'uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('foods','avatars')
  and array_length(storage.foldername(name),1) = 2
  and lower(storage.extension(name)) in ('jpg','jpeg','png','webp')
);

-- Only owners may remove their uploaded images.
drop policy if exists uploads_delete_own on storage.objects;
create policy uploads_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'uploads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('foods','avatars')
);

commit;
