# Own SMS auto-verify — phone setup (free, no panel)

Buyer flow: checkout bKash (only) → order created → waiting screen shows
number, exact advance (৳60/৳120) and Reference = order code (e.g.
`LNX-000123`) → buyer Send Money from their own app (PIN only there) →
payment SMS arrives on Huzaif's phone → forwarder app POSTs it to
RibhLife → server matches reference/sender/amount + TrxID → order
auto-confirmed, buyer page updates itself. Money goes straight to
Huzaif's own number. No PipraPay, no second server, no fee.

## One-time setup (Huzaif's phone, ~5 minutes)

1. On ribhlife.com/admin → Settings → "SMS অটো-যাচাই" → tap
   **গোপন কোড বানিয়ে চালু করো**. Copy the secret (shown once).
2. Install **MacroDroid** (Play Store, free) on the phone that receives
   the bKash SMS (advance number 01942172123). Allow SMS permission.
3. Add Macro → name `RibhLife payment SMS`.
   - Trigger: **SMS Received** → Select Number(s): `bKash`.
     (Add `16247` too if bKash SMS come from that shortcode.)
   - Action: **HTTP Request**:
     - Method: `POST`
     - URL: `https://ribhlife.com/api/webhooks/sms-payment`
     - Headers: `x-sms-secret: <the secret from step 1>` and
       `Content-Type: application/json`
     - Body: `{"sender":"{sms_name}","message":"{sms_message}"}`
       (insert the two magic-text variables from MacroDroid's picker)
   - Save, keep the macro ON.
4. Phone Settings → Apps → MacroDroid → Battery → **Unrestricted**
   (so Android does not kill it). Keep phone on + internet on.
5. Test: place a real order, send ৳60 with Reference = order code.
   The waiting page should confirm within seconds. Admin Settings
   shows the last SMS received.

Any other SMS forwarder works too if it can POST JSON
`{"sender": "...", "message": "..."}` with header `x-sms-secret`
(plain-text body with `?from=bKash` also accepted).

## Safety / limits

- Secret is stored only as a SHA-256 hash; rotate anytime in Admin
  Settings (old secret stops working immediately).
- Only money-in SMS count (received/cash in); sent/cash-out/recharge
  alerts are ignored. A TrxID confirms exactly one order, once —
  replays do nothing.
- Matching needs amount + method to agree, plus order-code Reference,
  buyer-entered TrxID, or the buyer's own paying number (only when it
  points to exactly one pending order). Ambiguous SMS stay unmatched
  for manual admin verification — never guessed.
- This is SMS automation on a personal number, not a licensed
  gateway: keep it to the delivery-charge advance, watch wallet
  limits, and move to a merchant gateway when documents allow.
- Phone off / no internet = verification waits; admin manual verify
  still works from Admin → Orders.
