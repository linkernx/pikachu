# Reseller website — reseller.ribhlife.com

Huzaif 2026-12-20: reselling gets its own website entry, separate from
the customer shop. Same app + database, two front doors:

- Customers: https://ribhlife.com
- Resellers: https://reseller.ribhlife.com (landing + login; panel at
  `/reseller`, login-only)

Until DNS is live, the same landing works at
https://ribhlife.com/reseller-portal and the header button
"Reseller Website" points there. Nothing breaks before DNS.

## What is already in code

- `reseller.*` hostname: root shows the reseller landing, customer
  shopping paths redirect to ribhlife.com.
- `/reseller` panel is login-only; guests go to the portal landing.
  A signed-in customer without a reseller profile sees only the join
  box — no catalog, reseller prices or commission.
- Public APIs never send commission terms to customers/guests:
  no `profit_share_pct`, `commission_note`, `commission_tk`, markup or
  base price. Markup is locked server-side in the click record; the
  buyer only ever sees the final price.
- Session cookie is `Domain=.ribhlife.com`, so one login works on
  both front doors.

## DNS + Railway steps (one-time, ~10 minutes)

1. Railway → project `responsible-optimism` → service `pikachu` →
   Settings → Networking → Custom Domain → add
   `reseller.ribhlife.com`.
2. Railway shows a CNAME target (like `xxxx.up.railway.app`) and
   sometimes a TXT verification record. Copy them exactly.
3. At the domain registrar / DNS host for ribhlife.com add:
   - Type `CNAME`, Name/Host `reseller`, Value = the Railway target.
   - The TXT record too, if Railway shows one.
   - Do NOT touch the existing apex/`www` records for ribhlife.com.
4. Wait for DNS + Railway SSL (usually minutes, up to a few hours).
   Railway issues the HTTPS certificate automatically.
5. Verify: https://reseller.ribhlife.com opens the reseller landing,
   login lands in the panel, and ribhlife.com still opens the shop.

No extra server or cost: the subdomain points at the same Railway
service, which already recognises the hostname.
