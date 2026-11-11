-- 0001: extensions and tables (SPEC section 7).
-- Business writes never go straight to these tables from the client: RLS only
-- allows reads, and every change goes through an RPC in 0005-0007.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Codes shared by several tables, kept in one place.
create or replace function public.doc_types()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'purchase_contract', 'commercial_invoice', 'packing_list', 'booking_confirmation',
    'bill_of_lading', 'multimodal_transport_document', 'freight_invoice', 'arrival_notice',
    'customs_declaration', 'delivery_order', 'delivery_receipt', 'other'
  ]
$$;

create or replace function public.transport_mode_codes()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['sea', 'road', 'rail', 'air', 'inland_waterway']
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  organization text,
  role text check (role in ('mto', 'customer', 'admin')),
  created_at timestamptz not null default now()
);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'planning' check (status in ('planning', 'in_transit', 'delivered')),
  customer_id uuid not null references public.profiles (id),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  -- general information (frozen for good once GD0 is locked)
  shipper text,
  consignee text,
  delivery_address text,
  port_of_loading text not null check (btrim(port_of_loading) <> ''),
  port_of_discharge text,
  final_destination text not null check (btrim(final_destination) <> ''),
  transport_modes text[] not null default '{}' check (transport_modes <@ public.transport_mode_codes()),
  incoterm text,
  goods_description text not null check (btrim(goods_description) <> ''),
  packages int check (packages >= 0),
  gross_weight_kg numeric check (gross_weight_kg >= 0),
  volume_cbm numeric check (volume_cbm >= 0),
  -- operational information (editable until delivered, R3)
  bl_no text,
  carrier text,
  vessel_voyage text,
  eta date,
  hs_code text,
  contract_no text,
  invoice_no text,
  customs_declaration_no text,
  notes text,
  extra_fields jsonb not null default '[]' check (jsonb_typeof(extra_fields) = 'array')
);

create table public.containers (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  container_no text not null check (btrim(container_no) <> ''),
  type text,
  seal_no text,
  packages int check (packages >= 0),
  gross_kg numeric check (gross_kg >= 0),
  cbm numeric check (cbm >= 0),
  unique (shipment_id, container_no)
);

create table public.stages (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  -- GD0, GD1...; renumbered from sort_order while the plan is still editable
  code text not null,
  sort_order int not null check (sort_order >= 0),
  name text not null check (btrim(name) <> ''),
  description text,
  required_doc_types text[] not null default '{}' check (required_doc_types <@ public.doc_types()),
  planned_date date,
  actual_date date,
  status text not null default 'not_started' check (status in ('not_started', 'awaiting_customer', 'locked')),
  note text,
  completed_by uuid references public.profiles (id),
  completed_at timestamptz,
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  rejection_reason text,
  rejected_by uuid references public.profiles (id),
  rejected_at timestamptz,
  -- Deferrable constraints are checked at the end of each statement instead of
  -- row by row, so one UPDATE can renumber or swap positions.
  constraint stages_shipment_sort_order_key unique (shipment_id, sort_order) deferrable initially immediate,
  constraint stages_shipment_code_key unique (shipment_id, code) deferrable initially immediate
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  stage_id uuid not null references public.stages (id),
  doc_type text not null check (doc_type = any (public.doc_types())),
  title text not null check (btrim(title) <> ''),
  issuer text,
  issued_date date,
  note text,
  uploaded_by uuid not null references public.profiles (id),
  uploaded_at timestamptz not null default now()
);

create table public.document_files (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id),
  page_no int not null check (page_no >= 1),
  storage_path text not null unique,
  file_sha256 text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  file_name text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  unique (document_id, page_no)
);

create table public.fees (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  stage_id uuid not null references public.stages (id),
  name text not null check (btrim(name) <> ''),
  payee text,
  amount numeric check (amount >= 0),
  currency text not null check (currency in ('VND', 'USD')),
  note text,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  paid_confirmed_by uuid references public.profiles (id),
  paid_confirmed_at timestamptz
);

create table public.adjustments (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  stage_id uuid not null references public.stages (id),
  old_content text,
  new_content text not null check (btrim(new_content) <> ''),
  reason text not null check (btrim(reason) <> ''),
  created_by uuid not null references public.profiles (id),
  author_role text not null check (author_role in ('mto', 'customer')),
  created_at timestamptz not null default now()
);

create table public.ledger_blocks (
  seq bigint primary key check (seq >= 1),
  -- only for filtering and read access; not part of the hash
  shipment_id uuid references public.shipments (id),
  recorded_at text not null,
  event_type text not null,
  entity text not null,
  content text not null,
  actor_email text not null,
  prev_hash text not null,
  hash text not null
);

create table public.integrity_checks (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.profiles (id),
  requested_at timestamptz not null default now(),
  result text not null check (result in ('valid', 'tampered')),
  block_count int not null,
  head_seq bigint,
  head_hash text,
  -- block count and issue kinds per seq only, never block content
  details jsonb not null
);

create table public.tamper_backups (
  seq bigint primary key references public.ledger_blocks (seq),
  original_content text not null,
  tampered_at timestamptz not null default now()
);

create index shipments_customer_id_idx on public.shipments (customer_id);
create index containers_shipment_id_idx on public.containers (shipment_id);
create index stages_shipment_id_idx on public.stages (shipment_id);
create index documents_shipment_id_idx on public.documents (shipment_id);
create index documents_stage_id_idx on public.documents (stage_id);
create index document_files_document_id_idx on public.document_files (document_id);
create index fees_shipment_id_idx on public.fees (shipment_id);
create index fees_stage_id_idx on public.fees (stage_id);
create index adjustments_stage_id_idx on public.adjustments (stage_id);
create index ledger_blocks_shipment_id_idx on public.ledger_blocks (shipment_id);
create index integrity_checks_head_seq_idx on public.integrity_checks (head_seq desc);
