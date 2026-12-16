# Handover — Private Events Feature (Dec 16, 2026)

Adds a `/events` page ("Private Sushi Chef, At Your Table"), an event inquiry
form persisted to Supabase, and a third **Events** tab in the kitchen panel
(`/#kitchen`).

## What was changed

| Area | Files |
|---|---|
| Events page (hero, formats, steps, inquiry form) | `src/components/EventsPage.tsx` |
| Routing `/events` + homepage "Host a Private Sushi Night" banner | `src/App.tsx`, `vercel.json`, `public/sitemap.xml` |
| Header nav (desktop "Private Events", mobile "Events") | `src/components/Header.tsx` |
| Banner image (swap when final art is ready) | `src/assets/images/private-events-banner.jpeg` |
| Event inquiry types | `src/types.ts` |
| Supabase row mapping | `src/lib/supabase.ts` |
| Store: submit/fetch/status + realtime + alert chime | `src/store/useStoreState.ts` |
| Kitchen panel third tab | `src/components/AdminPanel.tsx` |
| DB migration | `scripts/create_event_inquiries.sql` |
| MCP setup | `kilo.json` (Supabase MCP, project-scoped) |

## 1. Run locally

```bash
npm install          # if node_modules is missing
npm run dev          # dev server on http://localhost:3000
npm run lint         # tsc --noEmit typecheck
npm run build        # production build to dist/
npm run preview      # serve the production build locally
```

## 2. Run the Supabase migration (once)

Open the Supabase Dashboard → your project → **SQL Editor**, paste and run the
contents of `scripts/create_event_inquiries.sql`. It is idempotent (safe to
re-run). It creates:

- table `event_inquiries` (+ index, RLS: public INSERT only)
- RPC `admin_get_event_inquiries(admin_pin)` — PIN-gated read
- RPC `admin_update_event_status(admin_pin, p_id, p_status)` — PIN-gated update
- adds the table to the `supabase_realtime` publication

Alternative: once the Supabase MCP is connected and authorized, ask the agent
to "apply scripts/create_event_inquiries.sql via execute_sql".

## 3. Supabase MCP connection (one-time)

`kilo.json` already registers the hosted server scoped to this project
(`project_ref=edeldhpvqltgkfrfwjce`). To finish:

1. Restart the Kilo session (or `/mcps` to reload config).
2. First Supabase tool call opens the browser — sign in and authorize the org.
3. Verify: "list the tables in the database" (should show `event_inquiries`).

## 4. Verify the feature

1. Open `http://localhost:3000/events` — hero, 3 format cards, 3-step strip.
2. Submit the inquiry form with:
   - invalid inputs → field errors shown,
   - `31/13/2026` → "That date doesn't exist",
   - a valid future date `DD/MM/YYYY` → thank-you card.
3. Check Supabase → Table Editor → `event_inquiries` for the new row.
4. Open `http://localhost:3000/#kitchen`, enter the admin PIN → **Events** tab
   shows the inquiry; realtime + 8s polling keeps it fresh; chime fires for
   new requests.
5. Use **Mark Replied / Book Event / Archive** and confirm the status pill
   updates in the DB.

## 5. Deploy

Vercel is already linked (`.vercel/`); `vercel.json` includes the
`/events` SPA rewrite, so a normal push is enough:

```bash
git add -A && git commit -m "feat: private events page, inquiries in Supabase, kitchen Events tab" && git push
```

If deploying from CLI instead:

```bash
npx vercel --prod
```

## Notes

- Fallback mode (no Supabase env vars) still works: inquiries persist to
  `localStorage` (`secret_kitchen_event_inquiries_v1`) and the admin tab reads
  the same store — useful for local dev.
- The events banner is the latest Downloads image
  (`Gemini_Generated_Image_d253a4efd0ed01c0.jpeg`); replace
  `src/assets/images/private-events-banner.jpeg` with the final pixel-art
  private-table illustration when available.
- Admin PIN behavior is unchanged — the new RPCs reuse the existing
  `admin_get_orders` PIN check, so there is no new secret.
