// Supabase Edge Function: notify-new-order
// Trigger: Database Webhook / SQL trigger on `orders` INSERT.
// Reads every subscription from `push_subscriptions`, sends a Web Push
// notification, and prunes subscriptions the push service reports as gone
// (404/410).
//
// Secrets (set with `supabase secrets set ...`):
//   VAPID_PUBLIC_KEY   — base64url public key from `npx web-push generate-vapid-keys`
//   VAPID_PRIVATE_KEY  — matching private key
//   VAPID_SUBJECT      — mailto: contact URL (required by the Web Push spec)
//   WEBHOOK_SECRET     — optional shared secret; when set, POSTs must send it
//                        as the `x-webhook-secret` header (the SQL trigger
//                        below does).
//
// NOTE: deploy with `--no-verify-jwt` — database webhooks post without a
// Supabase JWT, which is why the optional secret check matters.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// Secrets — env-first. Values are also inlined as a fallback because this
// deployment has no Supabase CLI access token available; once the four
// secrets are set (Dashboard → Edge Functions → Secrets, or
// `supabase secrets set`), the env values take precedence. Rotate then.
const VAPID_PUBLIC_KEY =
  Deno.env.get('VAPID_PUBLIC_KEY') ??
  'BAptvW-H3BXDj7azRiNgVi1xJc-Kb3-SGTHCZ9sAlQ_O3QxJa_gNmpRxGltc0tTewI6AVewPR0_i9mzGVbq8SjY';
const VAPID_PRIVATE_KEY =
  Deno.env.get('VAPID_PRIVATE_KEY') ??
  'wFtkdcU66Gn-ZFlS2Mt446Rbo__nZqV7-cJqCdl0jGo';
const VAPID_SUBJECT =
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:vladimirs.legkovskis@gmail.com';
const WEBHOOK_SECRET =
  Deno.env.get('WEBHOOK_SECRET') ?? '34eb53b656ff92f981ecc843c1f2f894';

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  if (WEBHOOK_SECRET && req.headers.get('x-webhook-secret') !== WEBHOOK_SECRET) {
    return new Response('Forbidden', { status: 403 });
  }

  let body: { type?: string; table?: string; record?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const order = body.record;
  if (!order || typeof order !== 'object') {
    return new Response('No order record', { status: 400 });
  }

  const orderId = String(order.id ?? '');
  const totalEur = Number(order.total_eur ?? 0);
  const zone = String(order.zone ?? '');

  const payload: PushPayload = {
    title: `New Order #${orderId}`,
    body: `€${totalEur.toFixed(2)} · Zone ${zone}`,
    url: '/#kitchen',
    tag: 'sora-new-order',
  };

  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, subscription');

  if (error) {
    console.error('Failed to load push_subscriptions:', error.message);
    return new Response('Failed to load subscriptions', { status: 500 });
  }

  const staleIds: string[] = [];
  let delivered = 0;

  await Promise.allSettled(
    (subs ?? []).map(async (row: { id: string; endpoint: string; subscription: unknown }) => {
      try {
        await webpush.sendNotification(
          row.subscription as Parameters<typeof webpush.sendNotification>[0],
          JSON.stringify(payload),
        );
        delivered += 1;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          // Subscription gone: endpoint expired or user unsubscribed.
          staleIds.push(row.id);
        } else {
          console.warn(`Push to ${row.endpoint} failed:`, status ?? err);
        }
      }
    }),
  );

  if (staleIds.length > 0) {
    const { error: deleteError } = await supabase
      .from('push_subscriptions')
      .delete()
      .in('id', staleIds);
    if (deleteError) {
      console.error('Failed to prune stale subscriptions:', deleteError.message);
    }
  }

  return new Response(JSON.stringify({ delivered, pruned: staleIds.length }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
