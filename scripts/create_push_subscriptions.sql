-- ============================================================
-- Secret Sushi Kitchen — Web Push subscriptions + RPC
-- Run this once in the Supabase SQL Editor (Dashboard → SQL).
-- Safe to re-run (idempotent). Mirrors the event_inquiries setup:
-- table with RLS, no direct anon access, PIN-gated admin RPC.
-- ============================================================

-- 1. Table -----------------------------------------------------
create table if not exists public.push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  endpoint     text not null unique,
  subscription jsonb not null,
  created_at   timestamptz not null default now()
);

create index if not exists push_subscriptions_created_idx
  on public.push_subscriptions (created_at desc);

-- 2. Row Level Security ---------------------------------------
-- Enabled with NO policies: anon/authenticated clients get no
-- SELECT / INSERT / UPDATE / DELETE at all. The Edge Function
-- reads and prunes rows with the service-role key, which bypasses
-- RLS by design.
alter table public.push_subscriptions enable row level security;

-- 3. Admin RPC (PIN-protected, same mechanism as admin_get_orders) --
-- Upserts by endpoint so refreshing the kitchen tab reuses/updates
-- the same subscription row instead of duplicating it.

create or replace function public.admin_save_push_subscription(
  admin_pin text,
  subscription jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- PIN check: delegate to the existing orders RPC — a wrong PIN raises
  -- its own 'Invalid PIN' error, which propagates out unchanged.
  perform 1 from admin_get_orders(admin_pin) limit 1;

  if subscription is null
     or jsonb_typeof(subscription) <> 'object'
     or subscription->>'endpoint' is null
     or jsonb_typeof(subscription->'keys') <> 'object' then
    raise exception 'invalid subscription payload';
  end if;

  insert into public.push_subscriptions (endpoint, subscription)
  values (subscription->>'endpoint', subscription)
  on conflict (endpoint) do update
    set subscription = excluded.subscription,
        created_at   = now();
end;
$$;

-- The kitchen tab calls this with the anon key; execution is gated by
-- the PIN validation above, exactly like the other admin RPCs.
grant execute on function public.admin_save_push_subscription(text, jsonb) to anon, authenticated;
revoke all on table public.push_subscriptions from anon, authenticated;

-- ============================================================
-- 4. Trigger-based webhook
--    Fires `notify-new-order` on every new order INSERT.
--    (Alternative: Dashboard → Database → Webhooks → create a hook on
--    table `orders`, event INSERT, pointing at the deployed function.)
--
--    Values below are live: this SQL has already been applied to the
--    production project via migration 20261217120000.
-- ============================================================

create extension if not exists pg_net;

create or replace function public.on_order_created()
returns trigger
language plpgsql
security definer
as $$
begin
  perform net.http_post(
    url    := 'https://edeldhpvqltgkfrfwjce.supabase.co/functions/v1/notify-new-order',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', '34eb53b656ff92f981ecc843c1f2f894'
    ),
    body   := jsonb_build_object(
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'record', to_jsonb(NEW)
    ),
    timeout_milliseconds := 5000
  );
  return new;
end;
$$;

drop trigger if exists orders_push_notify on public.orders;
create trigger orders_push_notify
  after insert on public.orders
  for each row execute function public.on_order_created();
