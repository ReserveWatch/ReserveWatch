# Phase 2 launch checklist

The paid tier is in the repo and **off**. With `PAID_TIER_ENABLED` unset, `/pricing` and `/account` 404, the nav and sitemap stay as they are, and the free API, MCP server, and pages do not change.

Do this only when the business is ready to charge. Do not deploy this file as a substitute for that review.

## Before the flag

1. Form the LLC (or other licensor) and confirm who the seller is.
2. Have counsel review the paid terms. The draft block is the "Paid tier / Terms pending" section, linked from pricing. It is not a finished contract. The existing free-site terms stay in place until counsel replaces them.
3. Open a Stripe account in **test mode**. Create two recurring prices (Alerts, API). Do not paste live secret keys into the repo or into chat.
4. Confirm Resend can send from the address you will use. The default From address is `CONTACT_EMAIL`.
5. Confirm the Fly volume still mounts at the app `DATA_DIR`. The paid file is `DATA_DIR/paid-tier.json` (or `PAID_STORE_PATH`). No new machine and no new volume are required.

## Secrets to set (adds only; does not change existing secrets)

Set these on the host. Do not commit them.

- `PAID_TIER_ENABLED=1` — this is the switch. Leave it unset until the steps above are done.
- `RESEND_API_KEY`
- `PAID_FROM_EMAIL` — optional; defaults to `CONTACT_EMAIL`
- `PAID_SESSION_SECRET` — long random string. If unset, the app stores a generated secret in `paid-tier.json`.
- `PAID_STORE_PATH` — optional override of the JSON file path.
- `PAID_RATE_LIMIT_PER_MIN` — optional; default 600 for a key with an active plan. Anonymous limit stays `RATE_LIMIT_PER_MIN`.
- `STRIPE_SECRET_KEY` — test-mode secret (`sk_test_…`) until you deliberately switch.
- `STRIPE_WEBHOOK_SECRET` — signing secret for `POST /api/stripe/webhook`.
- `STRIPE_PRICE_ALERTS` — Stripe price id for the Alerts plan.
- `STRIPE_PRICE_API` — Stripe price id for the API plan.

One active subscription covers both token alerts and vault-loan alerts. The API plan is what raises the keyed request limit. The MCP server stays free and keyless. Daily files stay free; vault files stay CC BY 4.0 when that section is public.

## Flip and smoke-test

1. Set the secrets. A secret change restarts the app.
2. Open `/pricing`. It must say prices are TODO and link the disclaimer.
3. Request a magic link, open it, and confirm `/account` shows the email.
4. In Stripe test mode, complete Checkout for Alerts. The webhook must mark the plan active.
5. Save an alert for one token id. Confirm a monitored supply or control change sends one email and does not send the same note twice.
6. Create an API key. Confirm a burst over the anonymous limit still succeeds with `Authorization: Bearer`, and that the same burst without the key returns 429. Confirm `POST /mcp` still works with no key.
7. Revoke the key and confirm it no longer raises the limit.

## Rollback

Unset `PAID_TIER_ENABLED` (or set it to `0`) and restart. Routes 404 again. The JSON file can stay on the volume; it is not read for the public pages while the flag is off.
