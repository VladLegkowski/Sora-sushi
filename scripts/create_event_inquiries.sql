-- ============================================================
-- Secret Sushi Kitchen — Private Event Inquiries
-- Run this once in the Supabase SQL Editor (Dashboard → SQL).
-- It is safe to re-run (idempotent): it uses IF NOT EXISTS and
-- drops/recreates the two admin RPCs.
-- ============================================================

-- 1. Table -----------------------------------------------------
create table if not exists public.event_inquiries (
  id              text primary key,                -- client-generated, e.g. EVT-482913
  full_name       text not null,
  contact         text not null,                   -- email address, or WhatsApp number with dial code
  event_date      date not null,                   -- ISO yyyy-mm-dd
  guests          text not null,                   -- '4–6' | '7–12' | '13–20' | '20+'
  experience_type text not null,                   -- 'Intimate Omakase' | 'Villa / Yacht Catering' | 'Sushi Workshop' | 'Custom Event'
  notes           text,
  status          text not null default 'new'
                  check (status in ('new', 'replied', 'booked', 'archived')),
  created_at      timestamptz not null default now()
);

create index if not exists event_inquiries_status_created_idx
  on public.event_inquiries (status, created_at desc);

-- 2. Row Level Security ---------------------------------------
alter table public.event_inquiries enable row level security;

-- Anyone (the public storefront form) may SUBMIT an inquiry…
drop policy if exists "public can submit event inquiries"
  on public.event_inquiries;
create policy "public can submit event inquiries"
  on public.event_inquiries
  for insert
  to anon, authenticated
  with check (true);

-- …but nobody can read, change or delete them directly with the
-- anon key. All reads/updates go through the admin RPCs below,
-- which are gated by the same admin PIN as the orders RPCs.
drop policy if exists "no direct anon select" on public.event_inquiries;

-- 3. Admin RPCs (PIN-protected, same mechanism as admin_get_orders) --
-- These re-validate the PIN by calling the existing admin_get_orders
-- RPC: a wrong PIN raises its own 'Invalid PIN' error, which then
-- propagates out of these functions unchanged.

create or replace function public.admin_get_event_inquiries(admin_pin text)
returns setof public.event_inquiries
language plpgsql
security definer
set search_path = public
as $$
begin
  -- PIN check: delegate to the existing orders RPC.
  perform 1 from admin_get_orders(admin_pin) limit 1;

  return query
    select *
    from public.event_inquiries
    order by created_at desc;
end;
$$;

create or replace function public.admin_update_event_status(
  admin_pin text,
  p_id text,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- PIN check: delegate to the existing orders RPC.
  perform 1 from admin_get_orders(admin_pin) limit 1;

  if p_status not in ('new', 'replied', 'booked', 'archived') then
    raise exception 'Invalid status';
  end if;

  update public.event_inquiries
  set status = p_status
  where id = p_id;

  if not found then
    raise exception 'Event inquiry not found';
  end if;
end;
$$;

-- 4. Realtime --------------------------------------------------
-- Lets the #kitchen panel receive INSERT/UPDATE events live, the
-- same way the orders tab does.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'event_inquiries'
  ) then
    alter publication supabase_realtime add table public.event_inquiries;
  end if;
end $$;
