-- ============================================================
-- Pivot Chargeback Management System — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── Tables ──────────────────────────────────────────────────

create table chargeback_cases (
  id uuid primary key default uuid_generate_v4(),

  -- Transaction details (manually entered by ops)
  transaction_id text not null,
  transaction_date date not null,
  transaction_type text not null default 'card',
  merchant_name text not null,
  merchant_id text,
  amount numeric(15,2) not null,
  acquiring_bank text not null,

  -- Card-specific fields
  mid text,
  card_number text,
  rrn text,
  approval_code text,
  issuing_bank text,
  card_country text,
  card_type text check (card_type in ('local', 'foreign')),

  -- Chargeback details
  chargeback_date date,
  chargeback_code text,
  chargeback_reason text,
  chargeback_amount numeric(15,2),
  fraud_type text check (fraud_type in ('payment risk', 'friendly fraud')),

  -- Status
  status text not null default 'open'
    check (status in ('open','waiting_merchant','waiting_bank','waiting_chargeback','closed_won','chargedback_lost')),

  -- Deadlines
  deadline_merchant_response date,
  deadline_pivot_response date,
  deadline_chargeback date,
  arbitration_date date,

  -- Financial settlement
  invoice_number text,
  invoice_generated_at timestamptz,
  balance_deducted boolean default false,
  balance_deducted_at timestamptz,
  deduction_reference_id text,

  -- Share token (unique per case, used for merchant link)
  share_token uuid default uuid_generate_v4() unique not null,

  -- Meta
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table case_evidence (
  id uuid primary key default uuid_generate_v4(),
  case_id uuid references chargeback_cases(id) on delete cascade not null,
  file_name text not null,
  file_url text not null,
  file_size bigint,
  uploaded_by text not null check (uploaded_by in ('internal', 'merchant')),
  uploader_id uuid references auth.users(id),
  uploader_name text,
  created_at timestamptz default now()
);

create table audit_logs (
  id uuid primary key default uuid_generate_v4(),
  case_id uuid references chargeback_cases(id) on delete cascade not null,
  action text not null,
  old_value text,
  new_value text,
  performed_by uuid references auth.users(id),
  performed_by_email text,
  created_at timestamptz default now()
);

-- ─── Row Level Security ───────────────────────────────────────

alter table chargeback_cases enable row level security;
alter table case_evidence enable row level security;
alter table audit_logs enable row level security;

-- Authenticated users (internal team) can do everything
create policy "auth_all_cases" on chargeback_cases
  for all to authenticated using (true) with check (true);

create policy "auth_all_evidence" on case_evidence
  for all to authenticated using (true) with check (true);

create policy "auth_all_audit" on audit_logs
  for all to authenticated using (true) with check (true);

-- Anonymous users (merchants via share link) can insert + read evidence only
create policy "anon_insert_evidence" on case_evidence
  for insert to anon with check (uploaded_by = 'merchant');

create policy "anon_read_evidence" on case_evidence
  for select to anon using (true);

-- Anonymous users can read case details (needed for the share page)
create policy "anon_read_cases" on chargeback_cases
  for select to anon using (true);

-- ─── Storage Bucket ───────────────────────────────────────────
-- Run this separately in the SQL editor:

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence',
  'evidence',
  true,
  52428800, -- 50MB
  array['image/jpeg','image/png','image/gif','application/pdf',
        'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/zip','application/x-zip-compressed']
);

create policy "anyone_can_upload_evidence" on storage.objects
  for insert with check (bucket_id = 'evidence');

create policy "anyone_can_read_evidence" on storage.objects
  for select using (bucket_id = 'evidence');
