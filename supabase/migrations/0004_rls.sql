-- 0004: row level security and table privileges (rules R1 and R13).
-- Clients may only read. The single exception is a user editing their own
-- full_name and organization. Everything else goes through RPCs.

alter table public.profiles enable row level security;
alter table public.shipments enable row level security;
alter table public.containers enable row level security;
alter table public.stages enable row level security;
alter table public.documents enable row level security;
alter table public.document_files enable row level security;
alter table public.fees enable row level security;
alter table public.adjustments enable row level security;
alter table public.ledger_blocks enable row level security;
alter table public.integrity_checks enable row level security;
alter table public.tamper_backups enable row level security;

-- Supabase grants every privilege on new tables to anon and authenticated.
-- Take them all back, then hand out only what is needed.
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant update (full_name, organization) on public.profiles to authenticated;

-- profiles: everyone reads their own row (the waiting screen needs it);
-- approved users also read every mto and admin profile; mto and admin read all.
-- A customer never sees another customer.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.app_role() in ('mto', 'admin')
    or (public.app_role() is not null and role in ('mto', 'admin'))
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists shipments_select on public.shipments;
create policy shipments_select on public.shipments
  for select to authenticated
  using (public.can_read_shipment(id));

drop policy if exists containers_select on public.containers;
create policy containers_select on public.containers
  for select to authenticated
  using (public.can_read_shipment(shipment_id));

drop policy if exists stages_select on public.stages;
create policy stages_select on public.stages
  for select to authenticated
  using (public.can_read_shipment(shipment_id));

drop policy if exists documents_select on public.documents;
create policy documents_select on public.documents
  for select to authenticated
  using (public.can_read_shipment(shipment_id));

drop policy if exists document_files_select on public.document_files;
create policy document_files_select on public.document_files
  for select to authenticated
  using (
    exists (
      select 1 from public.documents d
      where d.id = document_id and public.can_read_shipment(d.shipment_id)
    )
  );

drop policy if exists fees_select on public.fees;
create policy fees_select on public.fees
  for select to authenticated
  using (public.can_read_shipment(shipment_id));

drop policy if exists adjustments_select on public.adjustments;
create policy adjustments_select on public.adjustments
  for select to authenticated
  using (public.can_read_shipment(shipment_id));

-- Blocks without a shipment (account events) are read by mto and admin only.
drop policy if exists ledger_blocks_select on public.ledger_blocks;
create policy ledger_blocks_select on public.ledger_blocks
  for select to authenticated
  using (
    case
      when shipment_id is null then public.app_role() in ('mto', 'admin')
      else public.can_read_shipment(shipment_id)
    end
  );

drop policy if exists integrity_checks_select on public.integrity_checks;
create policy integrity_checks_select on public.integrity_checks
  for select to authenticated
  using (public.app_role() is not null);

drop policy if exists tamper_backups_select on public.tamper_backups;
create policy tamper_backups_select on public.tamper_backups
  for select to authenticated
  using (public.app_role() = 'admin');
