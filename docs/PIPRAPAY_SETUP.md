# PipraPay setup (free SMS auto-verify)

RibhLife checkout already has the integration. It stays hidden until
both Railway variables are set; manual bKash/Rocket TrxID and COD keep
working meanwhile.

## How it works
Buyer chooses "Pay online — bKash / Nagad / Rocket" → order is created
(`payment_verification`) → buyer is redirected to the PipraPay page →
pays the delivery-charge advance (৳60 Dhaka / ৳120 outside) to our own
number → the PipraPay Android app on Huzaif's phone reads the payment
SMS → PipraPay calls `POST https://ribhlife.com/api/webhooks/piprapay`
→ RibhLife re-verifies server-side (`/verify-payment`, amount + order
metadata checked, API-key header timing-safe compared) → payment
marked verified, order confirmed automatically. No TrxID typing.

## One-time setup
1. Install PipraPay (open-source, free) on a server/subdomain, e.g.
   `pay.ribhlife.com`, following https://github.com/PipraPay/PipraPay
   and https://help.piprapay.com/ . Create the admin account.
2. In the PipraPay panel add payment methods: bKash Personal
   01871016476, Rocket 01871016476, Nagad (only if Huzaif gives a
   Nagad number — it was removed from the site earlier).
3. Install the official PipraPay Android app (Play Store) on the phone
   that receives the bKash/Rocket SMS. Log in / connect it to the
   panel, grant SMS permission, keep it running (disable battery
   optimisation for the app). The phone must stay on with internet —
   if it is off, payments wait until it is back; manual verify in
   admin still works.
4. In PipraPay panel create/copy the API key.
5. Railway → service pikachu → Variables:
   - `PIPRAPAY_BASE_URL=https://pay.ribhlife.com/api`
   - `PIPRAPAY_API_KEY=<key from panel>` (never share in chat)
6. Deploy latest commit. Checkout then shows the online option
   automatically (`piprapay_enabled` in bootstrap).
7. Test with a real ৳60 order end-to-end before announcing.

## Safety
- Webhook without the correct API-key header → 401.
- Webhook/return alone never confirms: server re-verifies with
  PipraPay and checks amount ≥ advance and order metadata.
- Idempotent: duplicate webhooks do not double-confirm.
- API key lives only in Railway env, never in frontend/git.
- This is SMS automation on a personal number, not a licensed
  gateway: keep amounts to the delivery-charge advance, watch wallet
  limits, and move to a merchant gateway when documents allow.
