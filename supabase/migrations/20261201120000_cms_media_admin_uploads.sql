-- Lets panel admins upload site images (e.g. a course article's featured image, dragged into the
-- editor) to the public `cms-media` bucket. The bucket already exists and is public, so anyone
-- can read the files by URL; writing is limited to active admins (public.is_admin()).
--
-- The reset migration (20260706084441_reset_create_mvp.sql) dropped the old storage policies
-- and never recreated them, so without these no one can upload from the frontend.

drop policy if exists cms_media_admin_insert on storage.objects;
drop policy if exists cms_media_admin_update on storage.objects;
drop policy if exists cms_media_admin_delete on storage.objects;

create policy cms_media_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cms-media' and public.is_admin());

create policy cms_media_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'cms-media' and public.is_admin())
  with check (bucket_id = 'cms-media' and public.is_admin());

create policy cms_media_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'cms-media' and public.is_admin());
