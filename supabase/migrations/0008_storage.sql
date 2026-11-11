-- 0008: private bucket for document files (SPEC section 7, Storage).
-- Path: {shipment_id}/{stage_id}/{uuid}-{file name}. Upload only into a stage
-- that is not_started; no update and no delete from the app.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.path_shipment_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-fA-F-]{36}$' then split_part(p_name, '/', 1)::uuid
  end
$$;

create or replace function public.path_stage_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 2) ~ '^[0-9a-fA-F-]{36}$' then split_part(p_name, '/', 2)::uuid
  end
$$;

create or replace function public.can_upload_document_file(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.app_role() in ('mto', 'customer')
    and public.can_read_shipment(public.path_shipment_id(p_name))
    and split_part(p_name, '/', 3) <> ''
    and exists (
      select 1 from public.stages s
      where s.id = public.path_stage_id(p_name)
        and s.shipment_id = public.path_shipment_id(p_name)
        and s.status = 'not_started'
    )
$$;

drop policy if exists documents_bucket_insert on storage.objects;
create policy documents_bucket_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents' and public.can_upload_document_file(name));

drop policy if exists documents_bucket_select on storage.objects;
create policy documents_bucket_select on storage.objects
  for select to authenticated
  using (bucket_id = 'documents' and public.can_read_shipment(public.path_shipment_id(name)));
