# Manifest Texas platform: setup

manifesttexas.com now runs the new build. It uses your existing Vercel project, a Supabase database (fan accounts, posts, tickets, HQ data) and Stripe (card payments). These steps connect the database and payments.

## 1. Database (Supabase, free plan)
1. Create a project at supabase.com. Pick a US region.
2. SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. New query → paste `seed.sql` → Run. This loads your shows, venues, deals, contracts, bills and posts. No sample rows. `seed.sql` is not in the GitHub repo on purpose: the repo is public and the file holds your deal terms. Keep it off GitHub.
4. Authentication → Email Templates → Magic Link: add `Your code: {{ .Token }}` so fans can type a 6-digit code (works inside Instagram's browser).
5. Authentication → URL Configuration: Site URL `https://manifesttexas.com`.
6. Before launch, Authentication → SMTP: connect a sender such as Resend. Supabase's built-in email only sends a few sign-in emails per hour.

## 2. Payments (Stripe)
1. Create a Stripe account for The Standard Agent LLC and connect your bank.
2. Start in test mode. Developers → API keys → copy the secret key (`sk_test_…`).
3. Developers → Webhooks → Add endpoint: `https://manifesttexas.com/api/stripe-webhook`, events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`. Copy the signing secret (`whsec_…`).
4. Settings → Emails: turn on successful payment receipts.

## 3. Keys in Vercel
Vercel → manifest-texas → Settings → Environment Variables (Production and Preview):

| Name | Where it comes from |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | same page, `anon` public key |
| `SUPABASE_SERVICE_ROLE_KEY` | same page, `service_role` key (keep secret) |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |

Never paste these into a chat, an email or the code.

## 4. Turn it on
The code is already live in your repo (`ManifestTexas/manifesttexas`). Until the keys are in, the site runs in public mode: shows, flyers, promos and your outside ticket links, with no sign-in. After adding the keys, open Vercel → manifest-texas → Deployments → newest → ⋯ → Redeploy. Accounts, posting, card checkout and HQ switch on.

## 5. Make yourself admin
Sign in on the site once with anthonyjones@manifesttexas.com, then run in Supabase SQL Editor:

```sql
insert into public.team(user_id, role)
select id, 'admin' from auth.users where email = 'anthonyjones@manifesttexas.com'
on conflict (user_id) do update set role = 'admin';
```

Add door staff and other admins later from HQ → Settings → Team.

## 6. Test, then go live
- Buy a ticket with card 4242 4242 4242 4242 in test mode, check it in at HQ → Door, refund it from the guest list.
- Swap `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` for the live ones, redeploy.

## What's where
- `index.html`, `app/app.js`, `app/app.css`: the site. `public-snapshot.json`: the show list used until the database is connected.
- `api/`: checkout, payment confirmation, Stripe webhook, refunds, public config. No packages to install.
- `supabase/schema.sql`: the database structure and security rules. `.vercelignore` keeps it off the public site.
- Shows already selling on Posh, PartyPass and EM Direct keep those links. New shows can sell here: add ticket tiers and set them On sale.
