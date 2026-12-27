import express from 'express';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db, bootstrapDb, hashPassword, verifyPassword, getSetting, setSetting, num,
  makeOrderCode, makeReferralCode, makeClickCode, audit, notify, setNotificationEmailer, nowISO,
  voucherIsExpired, voucherDiscountFor, voucherLabel
} from './db.js';
import { registerReseller, recordFeaturedOrder, recordPlacementOrder } from './reseller.js';
import { offerEmail, noticeEmail } from './emailTemplate.js';
import { USA_BLOG_SEED } from './usaBlogSeed.js';

bootstrapDb();
/* Temporary (Huzaif 2026-12-19): customer cashback OFF. Existing balances stay; no new customer cashback is created/confirmed. Publisher commission unchanged. */
const CUSTOMER_CASHBACK_ENABLED = false;

/* Upload magic-byte check: declared mime must match file signature. */
const imageSignatureOk = (buf, mime) => {
  if (!buf || buf.length < 12) return false;
  if (mime === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === 'image/gif') return buf.toString('ascii', 0, 4) === 'GIF8';
  if (mime === 'image/webp') return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  return false;
};

/* Own SMS auto-verify (Huzaif 2026-12-20, free — no PipraPay/panel):
   buyer sends the delivery-charge advance to our own bKash/Rocket number
   with the order code as the Send Money Reference; a forwarder app on
   Huzaif's phone POSTs the incoming payment SMS to
   /api/webhooks/sms-payment with a secret header; we parse amount +
   TrxID + reference and confirm the order. Enabled only after the owner
   generates the secret in Admin > Settings (hash stored, raw shown once)
   or SMS_WEBHOOK_SECRET is set — until then checkout keeps manual TrxID. */
const smsSecretHash = () => process.env.SMS_WEBHOOK_SECRET
  ? crypto.createHash('sha256').update(process.env.SMS_WEBHOOK_SECRET).digest('hex')
  : getSetting('sms_webhook_secret_hash', null);
const smsAutoEnabled = () => !!smsSecretHash();
const normPhone = v => { const d = String(v || '').replace(/\D/g, ''); return d.startsWith('880') ? '0' + d.slice(3) : d; };
const refKey = v => { const t = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const m = t.match(/^(?:LNX)?0*(\d+)$/); return m ? 'N' + m[1] : t; };
function parsePaymentSms(sender, message) {
  const from = String(sender || ''), msg = String(message || '');
  const hay = (from + ' ' + msg).toLowerCase();
  let method = null;
  if (/bkash|16247/.test(hay)) method = 'bkash';
  else if (/rocket|16216|dbbl/.test(hay)) method = 'rocket';
  else if (/nagad|16167/.test(hay)) method = 'nagad';
  if (!method) return null;
  // Only money IN. Outgoing alerts (sent/cash out/recharge) never confirm.
  if (/you have sent|cash out|send money to|payment tk .* to|mobile recharge|withdrawal|transfer out/.test(hay)) return null;
  if (!/received|cash in|credited|credit|money received|deposit/.test(hay)) return null;
  const amtM = msg.match(/(?:received|cash in|amount|credited(?: with)?|deposit)[^0-9]{0,24}(?:tk|bdt|৳)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i)
    || msg.match(/(?:tk|bdt|৳)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const amount = amtM ? Number(amtM[1].replace(/,/g, '')) : null;
  const trxM = msg.match(/(?:trx\s?id|txn\s?id|transaction\s?id)[:\s]*([A-Z0-9]{6,20})/i);
  const fromM = msg.match(/(?:from|sender|by)[:\s]*(?:\+?880)?(01[3-9]\d{8})/i);
  const codeM = msg.match(/PAY[-\s]?\d{6}/i) || msg.match(/LNX[-\s]?0*\d{1,8}/i);
  const refM = msg.match(/ref(?:erence)?[:\s]*([A-Za-z0-9-]{1,30})/i);
  const balM = msg.match(/balance[^0-9]{0,12}(?:tk|bdt|৳)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  if (!amount || !trxM) return null;
  return { method, amount, trx_id: trxM[1].toUpperCase(),
    sender_number: fromM ? normPhone(fromM[1]) : null,
    reference: codeM ? codeM[0] : (refM ? refM[1] : null),
    balance: balM ? Number(balM[1].replace(/,/g, '')) : null };
}
/* Match one stored SMS event to a pending advance payment and confirm.
   Strong keys first: order-code reference, then buyer-entered TrxID,
   then sender number — amount+method must always agree, and a weak
   (sender) match only fires when exactly one candidate exists, so two
   ৳60 orders can never cross-confirm. Idempotent via sms_events status. */
/* Payment-first: create the REAL order only after the advance SMS
   matches a pending payment session. Stock is checked again here and
   decremented only now. Idempotent: session status + sms_events status
   are flipped in the same transaction as the order insert. */
function createOrderFromPaymentSession(sess, ev) {
  let result = null;
  db.transaction(() => {
    const fresh = db.prepare('SELECT * FROM payment_sessions WHERE id=?').get(sess.id);
    if (!fresh || fresh.status !== 'pending') { result = { ok: false, reason: 'session_not_pending', payment_code: sess.code }; return; }
    if (fresh.expires_at <= new Date().toISOString().slice(0, 19).replace('T', ' ')) {
      db.prepare("UPDATE payment_sessions SET status='expired', updated_at=datetime('now') WHERE id=?").run(fresh.id);
      result = { ok: false, reason: 'session_expired', payment_code: fresh.code }; return;
    }
    let payload;
    try { payload = JSON.parse(fresh.payload); } catch { payload = null; }
    if (!payload || !Array.isArray(payload.items) || !payload.items.length) {
      db.prepare("UPDATE payment_sessions SET status='paid_needs_review', trx_id=?, sender_number=?, updated_at=datetime('now') WHERE id=?").run(ev.trx_id, ev.sender_number, fresh.id);
      db.prepare("UPDATE sms_events SET status='matched' WHERE id=?").run(ev.id);
      result = { ok: false, reason: 'paid_needs_review', payment_code: fresh.code }; return;
    }
    for (const it of payload.items) {
      const prod = db.prepare("SELECT stock, status FROM products WHERE id=?").get(it.productId);
      if (!prod || prod.status !== 'active' || prod.stock < it.qty) {
        // Money arrived but the product sold out meanwhile: never fake an
        // order. Flag for admin refund/manual handling.
        db.prepare("UPDATE payment_sessions SET status='paid_needs_review', trx_id=?, sender_number=?, updated_at=datetime('now') WHERE id=?").run(ev.trx_id, ev.sender_number, fresh.id);
        db.prepare("UPDATE sms_events SET status='matched' WHERE id=?").run(ev.id);
        result = { ok: false, reason: 'paid_stock_issue', payment_code: fresh.code, payload };
        return;
      }
    }
    const ship = payload.ship;
    const code = makeOrderCode();
    const attr = payload.attribution && Object.keys(payload.attribution).length
      ? 'Attribution: ' + Object.entries(payload.attribution).map(([k, v]) => `${k}=${v}`).join(', ').slice(0, 400) : null;
    const o = db.prepare(`INSERT INTO orders(code,user_id,status,subtotal,delivery_charge,total,advance_amount,pay_method,trx_id,pay_number,sender_number,payment_status,ship_name,ship_phone,ship_address,ship_area,customer_note,admin_note)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, fresh.user_id ?? null, 'confirmed', payload.subtotal, payload.delivery, payload.total,
      fresh.amount, 'bkash', ev.trx_id, ship.phone, ev.sender_number, 'verified', ship.name, ship.phone, ship.address, ship.area,
      payload.customer_note || null, attr);
    const orderId = Number(o.lastInsertRowid);
    for (const it of payload.items) {
      db.prepare('INSERT INTO order_items(order_id,product_id,name_en,name_bn,price,qty,cashback_each,variant) VALUES(?,?,?,?,?,?,?,?)')
        .run(orderId, it.productId, it.name_en, it.name_bn, it.price, it.qty, it.cashback_each || 0, it.variant || null);
      db.prepare('UPDATE products SET stock = stock - ?, sold = sold + ? WHERE id = ?').run(it.qty, it.qty, it.productId);
    }
    db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status,gateway,verified_at) VALUES(?,?,?,?, 'verified','sms',datetime('now'))")
      .run(orderId, 'bkash', fresh.amount, ev.trx_id);
    db.prepare("UPDATE payment_sessions SET status='paid', trx_id=?, sender_number=?, order_id=?, updated_at=datetime('now') WHERE id=?")
      .run(ev.trx_id, ev.sender_number, orderId, fresh.id);
    db.prepare("UPDATE sms_events SET status='matched', order_id=? WHERE id=?").run(orderId, ev.id);
    result = { ok: true, order_code: code, order_id: orderId, payment_code: fresh.code, payload, user_id: fresh.user_id };
  })();
  if (result?.ok) {
    /* Featured-slot attribution from the payment-session payload. */
    recordFeaturedOrder({
      slotId: result.payload?.attribution?.featured_slot_id,
      orderType: 'direct', orderId: result.order_id,
      orderCode: result.order_code,
      productIds: (result.payload?.items || []).map(i => i.productId) });
    recordPlacementOrder({
      bookingId: result.payload?.attribution?.placement_booking_id,
      orderType: 'direct', orderId: result.order_id,
      orderCode: result.order_code,
      productIds: (result.payload?.items || []).map(i => i.productId) });
    try {
      if (result.user_id) notify(result.user_id, 'Order confirmed', 'অর্ডার confirm হয়েছে',
        `Advance received. Your order ${result.order_code} is confirmed.`,
        `অ্যাডভান্স পৌঁছেছে। আপনার অর্ডার ${result.order_code} confirm হয়েছে।`, `/dashboard/orders/${result.order_code}`, { email: false });
      notifyAdmins(`New paid order ${result.order_code}`, `নতুন paid অর্ডার ${result.order_code}`,
        `${result.payload.ship.name} paid the bKash advance — total ৳${result.payload.total}.`,
        `${result.payload.ship.name} বিকাশ অ্যাডভান্স পাঠিয়েছেন — মোট ৳${result.payload.total}।`,
        `/admin/orders?order=${result.order_id}`);
      emailAdminsNewOrder({ code: result.order_code, ship: result.payload.ship, total: result.payload.total, pay_method: 'bkash',
        items: result.payload.items.map(i => ({ name: i.name_en, qty: i.qty, price: i.price })) });
      emailCustomerOrder(result.order_id, 'confirmed');
    } catch (e) { console.error('paid order notify failed', e.message); }
  } else if (result?.reason === 'paid_stock_issue' || result?.reason === 'paid_needs_review') {
    try { notifyAdmins(`Paid but needs review ${result.payment_code}`, `টাকা এসেছে, review লাগবে ${result.payment_code}`,
      'bKash advance received but the order could not be created (stock/payload issue). Refund or handle manually.',
      'বিকাশ অ্যাডভান্স এসেছে কিন্তু order তৈরি করা যায়নি (stock/payload সমস্যা)। Refund বা manually handle করুন।', '/admin/orders'); } catch {}
  }
  return result;
}
function matchPaymentSession(ev) {
  const sessions = db.prepare(`SELECT * FROM payment_sessions
    WHERE status='pending' AND method=? AND ABS(amount - ?) < 0.01
      AND expires_at > datetime('now') ORDER BY id`).all(ev.method, ev.amount);
  let cand = null;
  if (ev.reference) cand = sessions.filter(x => refKey(x.code) === refKey(ev.reference));
  if (!cand?.length && ev.trx_id) cand = sessions.filter(x => String(x.trx_id || '').toUpperCase() === ev.trx_id);
  if (!cand?.length && ev.sender_number) {
    const bySender = sessions.filter(x => normPhone(x.phone) === ev.sender_number);
    if (bySender.length === 1) cand = bySender;
  }
  if (!cand?.length) return null;
  return createOrderFromPaymentSession(cand[0], ev);
}
function matchSmsEvent(ev) {
  if (!ev || ev.status === 'matched') return { ok: !!ev, already: true, order_id: ev?.order_id };
  const sessionResult = matchPaymentSession(ev);
  if (sessionResult) return sessionResult;
  const pending = db.prepare(`SELECT p.id pay_id, p.amount, o.* FROM payments p JOIN orders o ON o.id=p.order_id
    WHERE p.status='pending' AND p.method=? AND o.status IN ('payment_verification','pending_payment')
    AND ABS(p.amount - ?) < 0.01 AND o.created_at >= datetime('now','-3 days') ORDER BY o.id`).all(ev.method, ev.amount);
  let cand = null;
  if (ev.reference) cand = pending.filter(o => refKey(o.code) === refKey(ev.reference));
  if (!cand?.length && ev.trx_id) cand = pending.filter(o => String(o.trx_id || '').toUpperCase() === ev.trx_id);
  if (!cand?.length && ev.sender_number) {
    const bySender = pending.filter(o => normPhone(o.pay_number) === ev.sender_number || normPhone(o.sender_number) === ev.sender_number || normPhone(o.ship_phone) === ev.sender_number);
    if (bySender.length === 1) cand = bySender;
  }
  if (!cand?.length) return { ok: false, reason: 'no_match' };
  const o = cand[0];
  db.transaction(() => {
    db.prepare("UPDATE payments SET status='verified', trx_id=?, gateway='sms', verified_at=datetime('now') WHERE id=? AND status='pending'").run(ev.trx_id, o.pay_id);
    db.prepare("UPDATE orders SET trx_id=?, sender_number=COALESCE(sender_number,?), payment_status='verified', status='confirmed', updated_at=datetime('now') WHERE id=?").run(ev.trx_id, ev.sender_number, o.id);
    db.prepare("UPDATE sms_events SET status='matched', order_id=? WHERE id=?").run(o.id, ev.id);
  })();
  if (o.user_id) notify(o.user_id, 'Payment verified', 'পেমেন্ট যাচাই হয়েছে', `Advance payment for order ${o.code} is verified automatically. Your order is confirmed.`, `অর্ডার ${o.code} এর অ্যাডভান্স পেমেন্ট অটোমেটিক যাচাই হয়েছে। আপনার অর্ডার নিশ্চিত হয়েছে।`, `/dashboard/orders/${o.code}`, { email: false });
  emailCustomerOrder(o.id, 'confirmed');
  return { ok: true, order_code: o.code };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
const PORT = process.env.PORT || 3001;

/* Email sending (2026-12-11): Render free services cannot use outbound
   SMTP ports (465/587 time out — verified live), and Huzaif wants mail
   sent from the website's own Gmail, not a third-party service. So
   prefer the Gmail API over HTTPS when GMAIL_CLIENT_ID +
   GMAIL_CLIENT_SECRET + GMAIL_REFRESH_TOKEN are set (OAuth for
   ribhlife@gmail.com, scope gmail.send; sender override GMAIL_SENDER).
   Resend HTTPS API and Gmail SMTP remain fallbacks with short
   timeouts so failures are fast. Null when nothing is configured —
   forgot-password answers 503 and the login page falls back to the
   admin-reset note. */
const gmailConfigured = !!(process.env.GMAIL_CLIENT_ID && process.env.GMAIL_CLIENT_SECRET && process.env.GMAIL_REFRESH_TOKEN);
let gmailToken = null; // { value, expiresAt }
async function gmailAccessToken() {
  if (gmailToken && gmailToken.expiresAt > Date.now() + 60000) return gmailToken.value;
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GMAIL_CLIENT_ID,
      client_secret: process.env.GMAIL_CLIENT_SECRET,
      refresh_token: process.env.GMAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error(`gmail_token_${r.status}`);
  const j = await r.json();
  gmailToken = { value: j.access_token, expiresAt: Date.now() + (j.expires_in || 3600) * 1000 };
  return gmailToken.value;
}
async function sendViaGmailApi({ to, subject, text, html }) {
  // GMAIL_SENDER may be "RibhLife <addr>" or a bare address; extract the
  // bare address so the From header is well-formed (a nested
  // "RibhLife <RibhLife <addr>>" made Gmail fall back to the account name).
  const senderRaw = process.env.GMAIL_SENDER || 'ribhlife@gmail.com';
  const sender = (senderRaw.match(/<([^>]+)>/)?.[1] || senderRaw).trim();
  const boundary = 'ribhlife_' + crypto.randomBytes(8).toString('hex');
  const encSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
  const parts = [
    `From: "RibhLife" <${sender}>`,
    `To: ${to}`,
    `Subject: ${encSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(text || '', 'utf8').toString('base64'),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(html || text || '', 'utf8').toString('base64'),
    `--${boundary}--`
  ];
  const raw = Buffer.from(parts.join('\r\n'), 'utf8').toString('base64url');
  const token = await gmailAccessToken();
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error(`gmail_send_${r.status}`);
  return r.json();
}

/* Zoho Mail API (2026-12-11): preferred sender support@ribhlife.com.
   Needs ZOHO_CLIENT_ID + ZOHO_CLIENT_SECRET + ZOHO_REFRESH_TOKEN
   (Self Client at api-console.zoho.com, scopes ZohoMail.accounts.READ,
   ZohoMail.messages.CREATE; refresh token does not expire unless revoked).
   Optional ZOHO_ACCOUNT_ID, ZOHO_FROM, ZOHO_DC (com default). */
const zohoConfigured = !!(process.env.ZOHO_CLIENT_ID && process.env.ZOHO_CLIENT_SECRET && process.env.ZOHO_REFRESH_TOKEN);
let zohoToken = null;
async function zohoAccessToken() {
  if (zohoToken && zohoToken.expiresAt > Date.now() + 60000) return zohoToken.value;
  const dc = process.env.ZOHO_DC || 'com';
  const r = await fetch(`https://accounts.zoho.${dc}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.ZOHO_CLIENT_ID,
      client_secret: process.env.ZOHO_CLIENT_SECRET,
      refresh_token: process.env.ZOHO_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error(`zoho_token_${r.status}`);
  const j = await r.json();
  if (!j.access_token) throw new Error('zoho_token_missing');
  zohoToken = { value: j.access_token, expiresAt: Date.now() + (j.expires_in || 3600) * 1000 };
  return zohoToken.value;
}
let zohoAccountId = process.env.ZOHO_ACCOUNT_ID || null;
async function sendViaZohoApi({ to, subject, text, html }) {
  const dc = process.env.ZOHO_DC || 'com';
  const token = await zohoAccessToken();
  const headers = { Authorization: `Zoho-oauthtoken ${token}`, 'Content-Type': 'application/json' };
  if (!zohoAccountId) {
    const ar = await fetch(`https://mail.zoho.${dc}/api/accounts`, { headers, signal: AbortSignal.timeout(15000) });
    if (!ar.ok) throw new Error(`zoho_accounts_${ar.status}`);
    const aj = await ar.json();
    zohoAccountId = aj?.data?.[0]?.accountId;
    if (!zohoAccountId) throw new Error('zoho_account_missing');
  }
  const r = await fetch(`https://mail.zoho.${dc}/api/accounts/${zohoAccountId}/messages`, {
    method: 'POST', headers,
    body: JSON.stringify({
      fromAddress: process.env.ZOHO_FROM || 'support@ribhlife.com',
      toAddress: to, subject,
      content: html || text || '', mailFormat: html ? 'html' : 'plaintext'
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error(`zoho_send_${r.status}`);
  return r.json();
}
const smtpPort = Number(process.env.SMTP_PORT || 465);
const smtpMailer = (process.env.SMTP_USER && process.env.SMTP_PASS) ? nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com', port: smtpPort, secure: smtpPort === 465,
  connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
}) : null;
const mailer = (zohoConfigured || gmailConfigured || process.env.RESEND_API_KEY || smtpMailer) ? {
  async sendMail({ to, subject, text, html }) {
    const errors = [];
    if (zohoConfigured) {
      try { return await sendViaZohoApi({ to, subject, text, html }); }
      catch (e) { errors.push(e.message); console.error('Zoho API send failed:', e.message); }
    }
    if (gmailConfigured) {
      try { return await sendViaGmailApi({ to, subject, text, html }); }
      catch (e) { errors.push(e.message); console.error('Gmail API send failed:', e.message); }
    }
    if (process.env.RESEND_API_KEY) {
      try {
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: process.env.MAIL_FROM || 'RibhLife <noreply@ribhlife.com>', to: [to], subject, text, html }),
          signal: AbortSignal.timeout(15000)
        });
        if (!r.ok) throw new Error(`resend_${r.status}`);
        return r.json();
      } catch (e) { errors.push(e.message); console.error('Resend send failed:', e.message); }
    }
    if (smtpMailer) {
      try { return await smtpMailer.sendMail({ from: `"RibhLife" <${process.env.SMTP_USER}>`, to, subject, text, html }); }
      catch (e) { errors.push(e.message); console.error('SMTP send failed:', e.message); }
    }
    throw new Error(errors.join('; ') || 'email_not_configured');
  }
} : null;
const SITE_URL = (process.env.PUBLIC_URL || 'https://ribhlife.com').replace(/\/$/, '');

/* All notifications by email too (Huzaif 2026-12-23): every notify()
   bell notification is mirrored to that user's email. Sites that
   already send a dedicated email for the same event pass
   { email: false } to notify() so nobody gets it twice. */
if (mailer) setNotificationEmailer(({ user, title_en, title_bn, body_en, body_bn, link }) => {
  const title = title_bn || title_en || 'RibhLife notification';
  const body = body_bn || body_en || '';
  const url = link ? SITE_URL + (link.startsWith('/') ? link : '/' + link) : SITE_URL;
  mailer.sendMail({
    to: user.email,
    subject: `${title} — RibhLife`,
    text: `আসসালামু আলাইকুম ${user.full_name || ''},\n\n${body}\n\nদেখুন: ${url}\n\nRibhLife — Profit in Every Step`,
    html: noticeEmail({ siteUrl: SITE_URL, name: user.full_name, title, body, ctaUrl: url, ctaLabel: 'RibhLife-এ দেখুন', badge: 'Notification' })
  }).catch(e => console.error('notification email failed', user.email, e.message));
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Railway proxy: req.ip is the real client for rate limits

/* ---------------------------------------------------------------- */
/* CORS: the preview runs this app inside a sandboxed iframe with an  */
/* opaque/cross-site origin. Allow credentialed requests from any      */
/* origin (this is a JSON API guarded by session tokens, not cookies  */
/* alone) so the preview works whether fetches are same-origin or not. */
/* ---------------------------------------------------------------- */
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowed = origin && (/^https:\/\/([a-z0-9-]+\.)?ribhlife\.com$/i.test(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '3mb' }));
/* Security headers (2026-12-21): CSP keeps the existing GA4/fonts/product
   images working while blocking injected scripts/objects; Permissions-
   Policy turns off device APIs the shop never uses. */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://translate.googleapis.com https://api.qrserver.com",
  "media-src 'self' blob: https:",
  "frame-src 'self' https://www.facebook.com https://www.youtube.com https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
  if(req.secure||req.headers['x-forwarded-proto']==='https')res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');
  next();
});

/* Public-endpoint rate limits (2026-12-21). In-memory sliding window per
   IP (single Railway replica), generous limits so shared mobile-carrier
   IPs and the 8-second payment-status polling are never blocked, while
   spam/guessing loops are. Login keeps its stricter failure guard too. */
const rateBuckets = new Map();
const RATE_RULES = [
  // [method, path pattern, max, windowMs, keyByPathParam]
  ['POST', /^\/api\/auth\/register$/, 20, 3600e3],
  ['POST', /^\/api\/auth\/login$/, 200, 900e3],
  ['POST', /^\/api\/auth\/forgot-password$/, 10, 3600e3],
  ['POST', /^\/api\/auth\/reset-password$/, 30, 3600e3],
  ['POST', /^\/api\/newsletter$/, 20, 3600e3],
  ['POST', /^\/api\/checkout$/, 60, 3600e3],
  ['POST', /^\/api\/reseller\/orders$/, 60, 3600e3],
  ['POST', /^\/api\/reseller\/track$/, 120, 600e3, 'code'],
  ['POST', /^\/api\/(payment-sessions|orders)\/[^/]+\/verify-sms$/, 150, 600e3, 'path'],
  ['POST', /^\/api\/analytics\/pageview$/, 600, 600e3],
  ['POST', /^\/api\/webhooks\/sms-payment$/, 300, 600e3],
  ['POST', /^\/api\/featured\/events$/, 120, 60e3],
  ['GET', /^\/api\/email\/unsubscribe$/, 60, 3600e3],
  ['GET', /^\/go\/usa\/\d+$/, 300, 600e3]
];
app.use((req, res, next) => {
  const rule = RATE_RULES.find(r => r[0] === req.method && r[1].test(req.path));
  if (!rule) return next();
  const [, , max, windowMs, keyBy] = rule;
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const extra = keyBy === 'code' ? String(req.body?.code || '').toUpperCase()
    : keyBy === 'path' ? req.path : '';
  const key = `${req.method} ${req.path.replace(/\/[^/]+\/verify-sms$/, '/:code/verify-sms')}|${ip}|${extra}`;
  const now = Date.now();
  const hits = (rateBuckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= max) {
    const retry = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
    res.setHeader('Retry-After', String(retry));
    return res.status(429).json({ error: 'Too many requests. Please try again later.', retry_after_seconds: retry });
  }
  hits.push(now); rateBuckets.set(key, hits);
  if (rateBuckets.size > 20000) { // bound memory under attack
    for (const [k, v] of rateBuckets) if (!v.some(t => now - t < 3600e3)) rateBuckets.delete(k);
  }
  next();
});

/* ================================================================== */
/* AUTH INFRASTRUCTURE                                                 */
/* ================================================================== */
const SESSION_DAYS = 30;
const ADMIN_EMAIL = 'abuhuzaifasnote@gmail.com'; // Huzaif, the owner admin (seeded in db.js). Operational admin rights come from DB role='admin'; managing admin/support access is owner-only (see requireOwner).

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
/* Session cookie shared between ribhlife.com (customer) and
   reseller.ribhlife.com (publisher website) so one login works on both
   front doors. Other hosts (localhost/preview) keep a host-only cookie. */
function cookieDomain(req) {
  const host = String(req?.get?.('host') || '').split(':')[0].toLowerCase();
  return host === 'ribhlife.com' || host.endsWith('.ribhlife.com') ? '; Domain=.ribhlife.com' : '';
}
/* Sessions (2026-12-21): only the sha256 hash of the session token is
   stored (prefixed 'h1:'), so a DB leak cannot replay live sessions.
   The raw token exists only in the HttpOnly cookie; it is never sent in
   a JSON response or kept in localStorage. Legacy plaintext rows are
   hashed in place at startup so existing logins keep working. */
const sessionKey = token => 'h1:' + crypto.createHash('sha256').update(String(token)).digest('hex');
try {
  const legacy = db.prepare("SELECT token FROM sessions WHERE token NOT LIKE 'h1:%'").all();
  const upd = db.prepare('UPDATE sessions SET token=? WHERE token=?');
  for (const r of legacy) { try { upd.run(sessionKey(r.token), r.token); } catch {} }
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
} catch (e) { console.error('session hash migration failed:', e.message); }
function requestToken(req) {
  let token = parseCookies(req).lnx_session;
  if (!token) {
    const h = String(req.headers.authorization || '');
    if (h.startsWith('Bearer ')) token = h.slice(7).trim();
  }
  if (!token) token = String(req.headers['x-lnx-session'] || '').trim();
  return token || null;
}
function createSession(userId, res, req) {
  const token = crypto.randomBytes(32).toString('hex');
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString().replace('T', ' ').slice(0, 19);
  db.prepare('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)').run(sessionKey(token), userId, exp);
  res.setHeader('Set-Cookie', `lnx_session=${token}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${SESSION_DAYS * 86400}${cookieDomain(req)}`);
}
function currentUser(req) {
  const token = requestToken(req);
  if (!token) return null;
  const row = db.prepare(`SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`).get(sessionKey(token));
  if (!row || row.expires_at < nowISO() || row.is_active === 0) return null;
  return row;
}
/* Sensitive account change guard: the current password must be re-entered
   (a stolen session alone cannot move money or the login email). */
function passwordOk(req) {
  const u = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
  return !!u && verifyPassword(req.body?.current_password, u.password_hash);
}
function attachUser(req, _res, next) { req.user = currentUser(req); next(); }
app.use(attachUser);

const requireUser = (req, res, next) => req.user ? next() : res.status(401).json({ error: 'Authentication required' });
/* Server-side admin authorization — role read from DB each request, never from the client */
const requireRole = roles => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  const fresh = db.prepare('SELECT role,is_active FROM users WHERE id = ?').get(req.user.id);
  if (!fresh || !fresh.is_active || !roles.includes(fresh.role))
    return res.status(403).json({ error: roles.includes('support') ? 'Support access only' : 'Admin access only' });
  req.user.role = fresh.role;
  next();
};
const requireAdmin = requireRole(['admin']);
const requireSupport = requireRole(['support','admin']);
/* Owner-only: only Huzaif's main admin account may grant/remove/disable/reset
   admin or support access. Other full admins keep every operational admin
   route but get 403 on access management. Checked fresh from DB each request. */
const isOwnerAdmin = user => {
  if (!user) return false;
  const fresh = db.prepare('SELECT email,role,is_active FROM users WHERE id = ?').get(user.id);
  return !!fresh && !!fresh.is_active && fresh.role === 'admin' &&
    String(fresh.email || '').trim().toLowerCase() === ADMIN_EMAIL;
};
const requireOwner = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (!isOwnerAdmin(req.user)) return res.status(403).json({ error: 'Owner admin access only' });
  req.user.role = 'admin';
  next();
};

function publicUser(u) {
  if (!u) return null;
  const wallet = walletSummary(u.id);
  return {
    id: u.id, full_name: u.full_name, email: u.email, mobile: u.mobile,
    pay_number: u.pay_number, pay_type: u.pay_type, referral_code: u.referral_code,
    role: u.role, is_owner: u.role === 'admin' && String(u.email || '').trim().toLowerCase() === ADMIN_EMAIL,
    email_verified: !!u.email_verified, provider: u.provider,
    created_at: u.created_at,
    wallet: { available: wallet.available, pending: wallet.pending }
  };
}

/* ================================================================== */
/* WALLET / CASHBACK LEDGER (single source of truth, server-side)      */
/* ================================================================== */
function walletSummary(userId) {
  const rows = db.prepare('SELECT source_type, status, SUM(amount) s FROM wallet_transactions WHERE user_id = ? GROUP BY source_type, status').all(userId);
  let credits = { pending: 0, confirmed: 0, paid: 0 };
  let reserved = 0, paidOut = 0;
  for (const r of rows) {
    if (r.source_type === 'withdrawal') {
      if (['pending', 'approved', 'paid'].includes(r.status)) reserved += r.s;
      if (r.status === 'paid') paidOut += r.s;
    } else {
      if (r.status === 'pending') credits.pending += r.s;
      if (r.status === 'confirmed') credits.confirmed += r.s;
    }
  }
  const available = Math.max(0, Math.round((credits.confirmed - reserved) * 100) / 100);
  return {
    pending: Math.round(credits.pending * 100) / 100,
    confirmed: Math.round(credits.confirmed * 100) / 100,
    paid: Math.round(paidOut * 100) / 100,
    available
  };
}

/* Create a ledger entry exactly once per (user, source_type, source_id). Idempotent. */
function walletCredit(userId, sourceType, sourceId, amount, status, note) {
  const info = db.prepare(`INSERT INTO wallet_transactions(user_id,source_type,source_id,amount,status,note,confirmed_at)
    VALUES(?,?,?,?,?,?, CASE WHEN ? = 'confirmed' THEN datetime('now') ELSE NULL END)
    ON CONFLICT DO NOTHING`)
    .run(userId, sourceType, sourceId, Math.round(amount * 100) / 100, status, note || null, status);
  return info.changes > 0;
}
function walletSetStatus(sourceTypeQuery, sourceId, userId, newStatus) {
  db.prepare(`UPDATE wallet_transactions SET status = ?, confirmed_at = CASE WHEN ? = 'confirmed' THEN datetime('now') ELSE confirmed_at END
    WHERE source_type = ? AND source_id = ? AND user_id = ? AND status IN ('pending','confirmed')`)
    .run(newStatus, newStatus, sourceTypeQuery, sourceId, userId);
}

/* Release direct cashback to pending when a direct order is delivered */
function releaseDirectCashback(order) {
  if (!CUSTOMER_CASHBACK_ENABLED) { maybeCreateReferralReward(order); return; }
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  const total = items.reduce((s, i) => s + i.cashback_each * i.qty, 0);
  if (total <= 0) return;
  const created = walletCredit(order.user_id, 'direct', order.id, total, 'pending', `Cashback for order ${order.code} (pending until return period ends)`);
  if (created) {
    notify(order.user_id, 'Cashback pending', 'ক্যাশব্যাক পেন্ডিং',
      `৳${total} cashback for order ${order.code} is pending. It will be confirmed after the return period.`,
      `অর্ডার ${order.code} এর ৳${total} ক্যাশব্যাক পেন্ডিং আছে। রিটার্ন সময় শেষে নিশ্চিত হবে।`, '/dashboard/wallet');
  }
  // Referral reward becomes pending (eligibility checked at settlement)
  maybeCreateReferralReward(order);
}

function maybeCreateReferralReward(order) {
  const buyer = db.prepare('SELECT * FROM users WHERE id = ?').get(order.user_id);
  if (!buyer || !buyer.referred_by) return;
  const amount = num(getSetting('referral_bonus', 30), 30);
  const info = db.prepare(`INSERT INTO referral_rewards(referrer_id,referee_id,order_id,amount,status) VALUES(?,?,?,?, 'pending')
    ON CONFLICT DO NOTHING`).run(buyer.referred_by, buyer.id, order.id, amount);
  if (info.changes > 0) {
    notify(buyer.referred_by, 'Referral reward pending', 'রেফারেল রিওয়ার্ড পেন্ডিং',
      `A referral reward of ৳${amount} is pending from a referred friend's delivered order.`,
      `রেফার করা বন্ধুর ডেলিভারি অর্ডার থেকে ৳${amount} রেফারেল রিওয়ার্ড পেন্ডিং আছে।`, '/dashboard/referral');
  }
}

/* Unpaid bKash advance: the order is NOT confirmed until the money
   arrives. If no verified advance within 24 hours, auto-cancel the
   awaiting order once and restore stock, so unpaid codes cannot hold
   products forever. A payment SMS that arrives before this sweep still
   confirms normally via matchSmsEvent (Reference = order code). */
export function expireUnpaidBkashOrders() {
  const stale = db.prepare(`SELECT o.* FROM orders o
    WHERE o.status='payment_verification' AND o.pay_method='bkash'
      AND o.created_at <= datetime('now','-24 hours')
      AND EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.method='bkash' AND p.status='pending')
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='verified')
    ORDER BY o.id LIMIT 100`).all();
  let expired = 0;
  for (const o of stale) {
    let done = false;
    db.transaction(() => {
      const fresh = db.prepare('SELECT * FROM orders WHERE id=?').get(o.id);
      if (!fresh || fresh.status !== 'payment_verification' || fresh.pay_method !== 'bkash') return;
      const note = 'Auto-expired: bKash advance not received within 24 hours';
      db.prepare(`UPDATE orders SET status='cancelled',
        admin_note=CASE WHEN admin_note IS NULL OR admin_note='' THEN ? ELSE admin_note || ' | ' || ? END,
        updated_at=datetime('now') WHERE id=? AND status='payment_verification'`).run(note, note, o.id);
      db.prepare("UPDATE payments SET status='rejected' WHERE order_id=? AND status='pending'").run(o.id);
      const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
      for (const it of items) db.prepare('UPDATE products SET stock = stock + ?, sold = MAX(0, sold - ?) WHERE id = ?').run(it.qty, it.qty, it.product_id);
      if (fresh.user_id) {
        const pend = db.prepare("SELECT status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, fresh.user_id);
        if (pend) walletSetStatus('direct', o.id, fresh.user_id, pend.status === 'confirmed' ? 'reversed' : 'cancelled');
      }
      const br = db.prepare('SELECT id, status FROM book_requests WHERE order_id = ?').get(o.id);
      if (br && br.status === 'ordered') {
        db.prepare("UPDATE book_requests SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(br.id);
        bookRequestEvent(br.id, fresh.user_id, 'admin', 'ordered', 'confirmed', `Order ${fresh.code} auto-expired unpaid — customer can order again`);
      }
      done = true;
    })();
    if (done) {
      expired++;
      if (o.user_id) notify(o.user_id, 'Payment code expired', 'পেমেন্ট কোড বাতিল',
        `Advance for order ${o.code} was not received within 24 hours, so the order was not confirmed and has been cancelled. Please order again if you still want it.`,
        `অর্ডার ${o.code} এর অ্যাডভান্স ২৪ ঘণ্টার মধ্যে পাওয়া যায়নি, তাই অর্ডার confirm হয়নি এবং বাতিল হয়েছে। চাইলে আবার অর্ডার করুন।`,
        `/dashboard/orders/${o.code}`);
    }
  }
  return expired;
}

/* Settlement pass: confirm matured pending cashback + referral rewards. Idempotent. */
export function settle() {
  try { db.prepare("UPDATE payment_sessions SET status='expired', updated_at=datetime('now') WHERE status='pending' AND expires_at <= datetime('now')").run(); } catch {}
  expireUnpaidBkashOrders();
  const days = num(getSetting('return_period_days', 7), 7);
  const matureOrders = db.prepare(`SELECT * FROM orders WHERE status = 'delivered' AND delivered_at IS NOT NULL
      AND datetime(delivered_at, '+' || ? || ' days') <= datetime('now') AND cashback_released_at IS NOT NULL`).all(days);
  for (const o of matureOrders) {
    const pend = CUSTOMER_CASHBACK_ENABLED ? db.prepare(`SELECT * FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=? AND status='pending'`).get(o.id, o.user_id) : null;
    if (pend) {
      walletSetStatus('direct', o.id, o.user_id, 'confirmed');
      notify(o.user_id, 'Cashback confirmed', 'ক্যাশব্যাক নিশ্চিত',
        `৳${pend.amount} cashback from order ${o.code} is now confirmed in your wallet.`,
        `অর্ডার ${o.code} এর ৳${pend.amount} ক্যাশব্যাক এখন আপনার ওয়ালেটে নিশ্চিত হয়েছে।`, '/dashboard/wallet');
    }
    // referral rewards for this order
    const rw = db.prepare(`SELECT * FROM referral_rewards WHERE order_id=? AND status='pending'`).get(o.id);
    if (rw) {
      const referrerOk = db.prepare(`SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status='delivered' AND id != ?`).get(rw.referrer_id, o.id).c > 0;
      const buyerOk = o.user_id !== rw.referrer_id;
      if (referrerOk && buyerOk) {
        db.prepare(`UPDATE referral_rewards SET status='confirmed' WHERE id=?`).run(rw.id);
        walletCredit(rw.referrer_id, 'referral', rw.id, rw.amount, 'confirmed', `Referral reward from a referred friend's order ${o.code}`);
        notify(rw.referrer_id, 'Referral reward confirmed', 'রেফারেল রিওয়ার্ড নিশ্চিত',
          `৳${rw.amount} referral reward has been confirmed in your wallet.`,
          `৳${rw.amount} রেফারেল রিওয়ার্ড আপনার ওয়ালেটে নিশ্চিত হয়েছে।`, '/dashboard/referral');
      } else {
        db.prepare(`UPDATE referral_rewards SET status='rejected' WHERE id=?`).run(rw.id);
      }
    }
  }
}
setInterval(() => { try { settle(); } catch (e) { console.error('settle error', e.message); } }, 60_000);

/* ================================================================== */
/* PUBLIC HELPERS                                                      */
/* ================================================================== */
const parseImages = p => { try { return JSON.parse(p.images || '[]'); } catch { return []; } };
/* Photo provenance label: a product counts as an "actual" (real) photo only
   when at least one image was uploaded to this site (/media/ or /uploads/).
   Partner-store illustrations stay labelled "supplier". */
const mediaLabel = (images) => (Array.isArray(images) && images.some(im => typeof im === 'string' && (im.startsWith('/media/') || im.startsWith('/uploads/')))) ? 'actual' : 'supplier';
const parseVariants = p => { try { return JSON.parse(p.variants || '[]'); } catch { return []; } };

/* ================================================================== */
/* FREE TRANSLATION (no keys) — one-language admin entry (2026-12-08) */
/* The admin types a product name/description in ONE language (EN or   */
/* BN); the other side is filled in by translation — in the form first, */
/* and as a safety net on save. Free providers, tried in order:        */
/* Google's unofficial endpoint (best Bengali), the LibreTranslate     */
/* public instance, then MyMemory. Datacenter IPs are sometimes blocked */
/* by Google, so a failure here is NOT fatal: the caller leaves the    */
/* field empty and tells the admin to type it. Never invents text.     */
/* ================================================================== */
const hasBengali = s => /[\u0980-\u09FF]/.test(s || '');
const detectLang = s => (hasBengali(s) ? 'bn' : 'en');

async function fetchTimeout(url, opts = {}, ms = 8000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal }); }
  finally { clearTimeout(t); }
}
async function translateGoogle(text, from, to) {
  const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
  const r = await fetchTimeout(u, {}, 8000);
  if (!r.ok) throw new Error(`google ${r.status}`);
  const j = await r.json();
  const out = (j?.[0] || []).map(seg => seg?.[0] || '').join('').trim();
  if (!out) throw new Error('google empty');
  return out;
}
async function translateLibre(text, from, to) {
  const r = await fetchTimeout('https://translate.argosopentech.com/translate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: text, source: from, target: to, format: 'text' })
  }, 8000);
  if (!r.ok) throw new Error(`libre ${r.status}`);
  const out = ((await r.json())?.translatedText || '').trim();
  if (!out) throw new Error('libre empty');
  return out;
}
async function translateMyMemory(text, from, to) {
  const u = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}&de=ribhlife@gmail.com`;
  const r = await fetchTimeout(u, {}, 8000);
  if (!r.ok) throw new Error(`mymemory ${r.status}`);
  const j = await r.json();
  const out = (j?.responseData?.translatedText || '').trim();
  if (!out || /MYMEMORY WARNING/i.test(out) || j?.responseStatus === 429) throw new Error('mymemory quota');
  return out;
}
async function translateText(text, from, to) {
  const clean = String(text || '').trim();
  if (!clean) throw new Error('empty text');
  if (from === to) return { text: clean, provider: 'none' };
  const providers = [['google', translateGoogle], ['libretranslate', translateLibre], ['mymemory', translateMyMemory]];
  let lastErr = null;
  for (const [name, fn] of providers) {
    try { return { text: await fn(clean, from, to), provider: name }; }
    catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('translation failed');
}
/* Fill the missing side of an EN/BN pair from the filled side. Returns
   the translated text, or '' when there is nothing to translate from or
   every provider failed. Never returns invented text. */
async function fillMissingTranslation(value, otherValue, from, to) {
  if (value && String(value).trim()) return String(value);
  if (!otherValue || !String(otherValue).trim()) return '';
  try { return (await translateText(String(otherValue), from, to)).text; }
  catch { return ''; }
}

/* Category slug -> shop, so a product can name/link its real shop
   (View Shop used to dump customers on the publisher panel).
   Cached 60s: shops change rarely, list endpoints stay 1 query. */
let _shopByCat = { at: 0, map: new Map() };
function shopForCategory(catSlug) {
  if (!catSlug) return null;
  if (Date.now() - _shopByCat.at > 60000) {
    const map = new Map();
    try {
      for (const sh of db.prepare('SELECT slug, name, category_slugs FROM reseller_shops WHERE active=1 AND listed=1 ORDER BY sort_order').all()) {
        for (const c of JSON.parse(sh.category_slugs || '[]')) {
          if (!map.has(c)) map.set(c, { slug: sh.slug, name: sh.name });
        }
      }
    } catch { /* publisher tables absent on very old DBs */ }
    _shopByCat = { at: Date.now(), map };
  }
  return _shopByCat.map.get(catSlug) || null;
}

function publicProduct(p, opts = {}) {
  /* opts.category lets list endpoints JOIN the category once instead of
     one remote-DB query per product (the N+1 that made the publisher
     Products tab take ~23s for 1,172 products). */
  const cat = opts.category !== undefined ? opts.category
    : p.category_id ? db.prepare('SELECT slug, name_en, name_bn FROM categories WHERE id = ?').get(p.category_id) : null;
  const base = {
    id: p.id, slug: p.slug, product_type: p.product_type,
    name_en: p.name_en, name_bn: p.name_bn,
    desc_en: p.desc_en, desc_bn: p.desc_bn,
    category: cat ? { slug: cat.slug, name_en: cat.name_en, name_bn: cat.name_bn } : null,
    shop: p.product_type === 'direct' ? shopForCategory(cat?.slug) : null,
    images: parseImages(p).map(im => (im.startsWith('/uploads/') ? im : im)),
    price: p.price, old_price: p.old_price,
    rating: p.rating, sold: p.sold, featured: !!p.featured,
    status: p.status
  };
  if (p.product_type === 'direct') {
    return { ...base, stock: p.stock, cashback: CUSTOMER_CASHBACK_ENABLED ? p.cashback : 0, variants: parseVariants(p), delivery_info_en: p.delivery_info_en, delivery_info_bn: p.delivery_info_bn };
  }
  return {
    ...base,
    merchant: p.merchant,
    cashback_eligible: p.cashback_eligible,
    affiliate_cashback_pct: CUSTOMER_CASHBACK_ENABLED ? num(getSetting('affiliate_cashback_pct', 40), 40) : 0
  };
}

function listProducts(query) {
  const { type, category, q, sort, min, max, merchant, avail, cashback, featured, limit, offset, seed } = query;
  const where = ["p.status = 'active'"];
  const args = [];
  if (type === 'direct' || type === 'affiliate') { where.push('p.product_type = ?'); args.push(type); }
  if (category) { where.push('c.slug = ?'); args.push(category); }
  if (merchant) { where.push('p.merchant = ?'); args.push(merchant); }
  if (featured) where.push('p.featured = 1');
  if (min) { where.push('p.price >= ?'); args.push(num(min)); }
  if (max) { where.push('p.price <= ?'); args.push(num(max)); }
  if (avail === 'in') where.push("(p.product_type = 'affiliate' OR p.stock > 0)");
  if (avail === 'out') where.push("p.product_type = 'direct' AND p.stock = 0");
  if (cashback === 'yes') where.push("(p.product_type = 'direct' AND p.cashback > 0) OR p.product_type = 'affiliate'");
  if (q) {
    where.push('(p.name_en LIKE ? OR p.name_bn LIKE ? OR p.desc_en LIKE ? OR c.name_en LIKE ? OR c.name_bn LIKE ? OR p.merchant LIKE ?)');
    const like = `%${q}%`;
    args.push(like, like, like, like, like, like);
  }
  // Seeded shuffle (Huzaif 2026-12-14: home-e sobsomoy ek product thake keno):
  // sort=random&seed=<n> gives a different order per page load, while the
  // same seed keeps offset paging stable (no duplicates/gaps in Load more).
  const seedN = Math.abs(Math.floor(num(seed, Math.floor(Math.random() * 1000000000)))) % 1000000000;
  const orderBy = sort === 'random'
    ? `(((p.id * 2654435761) % 4294967296) * ${((seedN % 100000) * 2 + 1)} % 4294967296)`
    : ({
    newest: 'p.created_at DESC', price_asc: 'p.price ASC', price_desc: 'p.price DESC',
    popular: 'p.sold DESC', cashback: 'p.cashback DESC', featured: 'p.featured DESC, p.sold DESC'
  }[sort] || 'p.sold DESC');
  // Paged browsing: `limit` caps at 120 per call, `offset` pages through the
  // full catalogue. Without an offset the homepage/shop can only ever show
  // the first 60 products, so new stock stays invisible as the catalogue grows.
  const rows = db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en, c.name_bn AS cat_name_bn
    FROM products p LEFT JOIN categories c ON c.id = p.category_id
    WHERE ${where.join(' AND ')} ORDER BY ${orderBy}, p.id DESC LIMIT ? OFFSET ?`).all(...args, Math.min(num(limit, 60), 120), Math.max(0, num(offset, 0)));
  return rows.map(r => publicProduct(r, { category: r.cat_slug
    ? { slug: r.cat_slug, name_en: r.cat_name_en, name_bn: r.cat_name_bn } : null }));
}

registerReseller(app, { requireUser, requireAdmin, publicProduct, mailer, siteUrl: SITE_URL });

/* ================================================================== */
/* PUBLIC API                                                          */
/* ================================================================== */
/* Health must prove the database answers too — on 2026-12-25 every DB
   API returned "Server error" while this endpoint still said ok and
   Railway showed the service Online. A failed DB check returns 503 so
   Railway/monitoring see the truth. No internal error detail is exposed. */
app.get('/api/health', (_req, res) => {
  try {
    const row = db.prepare('SELECT 1 AS ok').get();
    if (!row || Number(row.ok) !== 1) throw new Error('db check returned no row');
    res.json({ ok: true, name: 'RibhLife API', time: nowISO(), db: 'ok' });
  } catch (e) {
    console.error('health db check failed:', e.message);
    res.status(503).json({ ok: false, name: 'RibhLife API', time: nowISO(), db: 'error' });
  }
});

/* Visitor analytics beacon (2026-12-17): the client sends one POST per
   public route change. Anonymous — visitor_id is a random browser id,
   no IP/name/email stored. Bots and admin pages are not counted.
   Always answers 204 so tracking can never break the shop. */
const BOT_UA = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|uptimerobot/i;
app.post('/api/analytics/pageview', (req, res) => {
  try {
    const ua = String(req.headers['user-agent'] || '');
    const path = String(req.body?.path || '').slice(0, 200);
    const vid = String(req.body?.visitor_id || '').slice(0, 64);
    if (!BOT_UA.test(ua) && path.startsWith('/') && !path.startsWith('/admin') && /^[A-Za-z0-9_-]{8,64}$/.test(vid)) {
      let refHost = null;
      try { if (req.body?.referrer) refHost = new URL(String(req.body.referrer)).host.slice(0, 100); } catch { /* ignore */ }
      if (refHost && /ribhlife\.com$/.test(refHost)) refHost = null;
      db.prepare('INSERT INTO page_views(path, visitor_id, referrer_host) VALUES(?,?,?)')
        .run(path.split('?')[0], vid, refHost);
    }
  } catch (e) { console.error('pageview failed:', e.message); }
  res.sendStatus(204);
});


/* ================================================================== */
/* USA AFFILIATE STOREFRONT (2026-12-17, Huzaif)                       */
/* Products for /usa are managed in Admin -> USA Affiliate, OWNER      */
/* ONLY (requireOwner — Rakib's full admin and support get 403).       */
/* Clicks go through /go/usa/:id so they can be counted; the event     */
/* row stores no IP/name/email. Views come from page_views (/usa +     */
/* /amazon-finds). No price is ever stored or shown.                   */
/* ================================================================== */
const USA_SECTIONS = ['amazon', 'aliexpress', 'etsy'];
/* One-time seed of the picks that were hardcoded on /usa, so the owner
   sees and can edit them in admin from day one. Guarded by a settings
   flag: deleting every product later does not resurrect them. */
try {
  if (!getSetting('usa_affiliate_seeded', false)) {
    const seed = [
      ['Yeokou Sherpa Hoodie', 'Fashion Finds', 'amazon', 'https://link.amazon/B06ISNFNp', '/amazon-finds-img/hoodie.webp', '', 1],
      ['EverFoams Slippers', 'Fashion Finds', 'amazon', 'https://link.amazon/B03kcuKXj', '/amazon-finds-img/slippers.webp', '', 2],
      ['Kitchen Organizer Cabinet Storage Box Wall Mounted Hanging Basket', 'Kitchen Organization', 'aliexpress', 'https://s.click.aliexpress.com/e/_c4TpnDJF', '/amazon-finds-img/ali-kitchen-organizer.webp', 'Hang it inside a cabinet door to keep small kitchen items tidy and easy to reach.', 1]
    ];
    const ins = db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order)
      VALUES(?,?,?,?,?,?,?)`);
    seed.forEach(r => ins.run(...r));
    setSetting('usa_affiliate_seeded', true);
  }
} catch (e) { console.error('usa seed failed:', e.message); }
/* Huzaif 2026-12-17: remove the 4 generic Amazon picks he never sent
   screenshots for (no real product picture). Yeokou + EverFoams stay.
   One-time flag so they never come back; he can re-add via admin. */
try {
  if (!getSetting('usa_generic_amazon_removed_v1', false)) {
    const del = db.prepare('DELETE FROM usa_affiliate_products WHERE affiliate_url = ?');
    ['https://a.co/d/01hBabPV','https://link.amazon/B06MEPZ2Z','https://link.amazon/B07qVffnO','https://link.amazon/B06To3ph1']
      .forEach(u => del.run(u));
    setSetting('usa_generic_amazon_removed_v1', true);
  }
} catch (e) { console.error('usa generic removal failed:', e.message); }
try {
  if (!getSetting('usa_aliexpress_seed_v2', false)) {
    const seed2 = [
      ['Pantry Cabinet', 'Kitchen Organization', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3iWGQtj', '/amazon-finds-img/ali-pantry-cabinet.webp', 'Keep pantry staples neat, visible and easy to reach.', 2],
      ['Electric Kettle', 'Kitchen Gadgets', 'aliexpress', 'https://s.click.aliexpress.com/e/_c33q66mz', '/amazon-finds-img/ali-electric-kettle.webp', 'Fast, easy hot water for tea, coffee and everyday cooking.', 3],
      ['Makeup Organizer Fan Mirror', 'Beauty Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c2yk0tW1', '/amazon-finds-img/ali-makeup-organizer.webp', 'A tidy makeup spot with a mirror and cooling fan in one.', 4],
      ['Electric Cleaning Brush', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c4aEE1DJ', '/amazon-finds-img/ali-cleaning-brush.webp', 'Powered scrubbing help for bathroom and kitchen corners.', 5],
      ['Smart Trash Can', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c4thpxaD', '/amazon-finds-img/ali-smart-trash-can.webp', 'A cleaner, hands-free way to handle everyday kitchen waste.', 6],
      ['Star Projector', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3K0Gq57', '/amazon-finds-img/ali-star-projector.webp', 'Turn a bedroom ceiling into a calm starry night sky.', 7]
    ];
    const ins2 = db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order) VALUES(?,?,?,?,?,?,?)`);
    seed2.forEach(r => { if (!db.prepare('SELECT id FROM usa_affiliate_products WHERE affiliate_url=?').get(r[3])) ins2.run(...r); });
    setSetting('usa_aliexpress_seed_v2', true);
  }
} catch (e) { console.error('usa aliexpress seed failed:', e.message); }
/* Huzaif 2026-12-17: real AliExpress product photos replace the generic
   category images on the 7 AliExpress picks. One-time; only rows still
   on a generic image are touched, so an owner-uploaded photo stays. */
try {
  if (!getSetting('usa_ali_real_images_v1', false)) {
    const upd = db.prepare(`UPDATE usa_affiliate_products SET image_url = ?
      WHERE affiliate_url = ? AND image_url IN
      ('/amazon-finds-img/kitchen.webp','/amazon-finds-img/beauty.webp','/amazon-finds-img/home.webp','')`);
    [
      ['/amazon-finds-img/ali-kitchen-organizer.webp', 'https://s.click.aliexpress.com/e/_c4TpnDJF'],
      ['/amazon-finds-img/ali-pantry-cabinet.webp', 'https://s.click.aliexpress.com/e/_c3iWGQtj'],
      ['/amazon-finds-img/ali-electric-kettle.webp', 'https://s.click.aliexpress.com/e/_c33q66mz'],
      ['/amazon-finds-img/ali-makeup-organizer.webp', 'https://s.click.aliexpress.com/e/_c2yk0tW1'],
      ['/amazon-finds-img/ali-cleaning-brush.webp', 'https://s.click.aliexpress.com/e/_c4aEE1DJ'],
      ['/amazon-finds-img/ali-smart-trash-can.webp', 'https://s.click.aliexpress.com/e/_c4thpxaD'],
      ['/amazon-finds-img/ali-star-projector.webp', 'https://s.click.aliexpress.com/e/_c3K0Gq57']
    ].forEach(r => upd.run(...r));
    setSetting('usa_ali_real_images_v1', true);
  }
} catch (e) { console.error('usa ali real images failed:', e.message); }
/* Huzaif 2026-12-18: 6 more AliExpress picks with real product photos. */
try {
  if (!getSetting('usa_aliexpress_seed_v3', false)) {
    const seed3 = [
      ['Kitchen Storage', 'Kitchen Organization', 'aliexpress', 'https://s.click.aliexpress.com/e/_c4sLStv7', '/amazon-finds-img/ali-kitchen-storage.webp', 'Keep wraps, foil and bags sorted in one tidy drawer organizer.', 8],
      ['Bedside Lamp', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3TqQ5O5', '/amazon-finds-img/ali-bedside-lamp.webp', 'A soft glowing flower lamp for a calm, cozy bedside corner.', 9],
      ['Spin Scrubber', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3rnkBez', '/amazon-finds-img/ali-spin-scrubber.webp', 'Powered spinning scrubber heads for bathroom and kitchen cleaning.', 10],
      ['Aroma Diffuser', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c2yx1fz3', '/amazon-finds-img/ali-aroma-diffuser.webp', 'A flame-effect aroma diffuser for a relaxing room scent.', 11],
      ['Shoe Organizer', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c4DU6jXf', '/amazon-finds-img/ali-shoe-organizer.webp', 'Clear stackable storage to keep shoes neat and easy to see.', 12],
      ['Mini Blender', 'Kitchen Gadgets', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3BFJaTT', '/amazon-finds-img/ali-mini-blender.webp', 'A portable mini blender for quick smoothies anywhere.', 13]
    ];
    const ins3 = db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order) VALUES(?,?,?,?,?,?,?)`);
    seed3.forEach(r => { if (!db.prepare('SELECT id FROM usa_affiliate_products WHERE affiliate_url=?').get(r[3])) ins3.run(...r); });
    setSetting('usa_aliexpress_seed_v3', true);
  }
} catch (e) { console.error('usa aliexpress seed v3 failed:', e.message); }

/* Huzaif 2026-12-18: 6 best-selling AliExpress picks, exact photos, no price. */
try {
  if (!getSetting('usa_aliexpress_seed_v4', false)) {
    const seed4 = [
      ['Sunset Projection Lamp', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3eQL51b', '/amazon-finds-img/ali-sunset-lamp.webp', 'A USB sunset projection lamp for a warm, cozy room glow.', 14],
      ['Light Up Keyboard Keychain', 'Gift Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3hZ5Lbf', '/amazon-finds-img/ali-keyboard-keychain.webp', 'A light-up keyboard keychain for desks, bags and fidget breaks.', 15],
      ['Disposable Food Covers', 'Kitchen Organization', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3lgeeud', '/amazon-finds-img/ali-food-covers.webp', 'Disposable stretch food covers for bowls, plates and leftovers.', 16],
      ['Gold Hoop Earrings Set', 'Fashion Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c3vTz7nX', '/amazon-finds-img/ali-gold-earrings.webp', 'A gold-tone hoop earrings set with pearl styles for daily wear.', 17],
      ['Cobblestone Bathroom Mat', 'Home Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c4TdYkNr', '/amazon-finds-img/ali-bathroom-mat.webp', 'A cobblestone-embossed absorbent mat for bathroom and doorway.', 18],
      ['Star Pimple Patches', 'Beauty Finds', 'aliexpress', 'https://s.click.aliexpress.com/e/_c319t8sH', '/amazon-finds-img/ali-pimple-patches.webp', 'Colorful star hydrocolloid patches for a fun skincare routine.', 19]
    ];
    const ins4 = db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order) VALUES(?,?,?,?,?,?,?)`);
    seed4.forEach(r => { if (!db.prepare('SELECT id FROM usa_affiliate_products WHERE affiliate_url=?').get(r[3])) ins4.run(...r); });
    setSetting('usa_aliexpress_seed_v4', true);
  }
} catch (e) { console.error('usa aliexpress seed v4 failed:', e.message); }

/* Huzaif 2026-12-19: Amazon Queen Comforter Set from his exact
   screenshot + link. No hand-written price. */
try {
  if (!getSetting('usa_amazon_comforter_seed_v1', false)) {
    const row = ['Queen Comforter Set Black 7 Piece', 'Home Finds', 'amazon', 'https://link.amazon/B0g3Me83P', '/amazon-finds-img/amazon-queen-comforter-set-black.webp', 'A black queen comforter set with sheets and shams for a cozy bed in a bag.', 3];
    if (!db.prepare('SELECT id FROM usa_affiliate_products WHERE affiliate_url=?').get(row[3])) {
      db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order) VALUES(?,?,?,?,?,?,?)`).run(...row);
    }
    setSetting('usa_amazon_comforter_seed_v1', true);
  }
} catch (e) { console.error('usa amazon comforter seed failed:', e.message); }

/* Huzaif 2026-12-19: Amazon Wearable Blanket Hoodie (black) from his
   exact screenshot + link; faceless mannequin picture, no price. */
try {
  if (!getSetting('usa_amazon_wearable_blanket_seed_v1', false)) {
    const row = ['Wearable Blanket Hoodie Black', 'Fashion Finds', 'amazon', 'https://link.amazon/B0a9QF5XF', '/amazon-finds-img/amazon-wearable-blanket-hoodie-black.webp', 'A warm oversized flannel hooded blanket with sleeves and a giant front pocket for cozy days at home.', 4];
    if (!db.prepare('SELECT id FROM usa_affiliate_products WHERE affiliate_url=?').get(row[3])) {
      db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order) VALUES(?,?,?,?,?,?,?)`).run(...row);
    }
    setSetting('usa_amazon_wearable_blanket_seed_v1', true);
  }
} catch (e) { console.error('usa amazon wearable blanket seed failed:', e.message); }

/* Huzaif 2026-12-22: Amazon Vtopmart 24-piece airtight pantry
   containers (ASIN B08ZK5WDWN, Black) from his affiliate link;
   exact product photo verified against the ASIN listing image.
   No hand-written price. */
try {
  if (!getSetting('usa_amazon_vtopmart_seed_v1', false)) {
    const row = ['Vtopmart Airtight Pantry Containers 24 Piece', 'Kitchen Organization', 'amazon', 'https://link.amazon/B09bIOIj2', '/amazon-finds-img/amazon-vtopmart-pantry-containers-24.webp', 'A 24-piece airtight pantry container set in four sizes with reusable labels for cereal, flour, pasta and snacks.', 0];
    if (!db.prepare('SELECT id FROM usa_affiliate_products WHERE affiliate_url=?').get(row[3])) {
      db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,sort_order) VALUES(?,?,?,?,?,?,?)`).run(...row);
    }
    setSetting('usa_amazon_vtopmart_seed_v1', true);
  }
} catch (e) { console.error('usa amazon vtopmart seed failed:', e.message); }

/* Direct product link slug (Huzaif 2026-12-18): /usa/p/<slug> from a
   Pinterest pin opens the USA page on that exact product. Same
   slugify rule as the client + admin copy button. */
const slugifyUsa = (v) => String(v || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const findUsaBySlug = (target) => {
  const t = slugifyUsa(target);
  if (!t) return null;
  const rows = db.prepare('SELECT * FROM usa_affiliate_products WHERE active = 1 ORDER BY section, sort_order, id').all();
  return rows.find(r => slugifyUsa(r.name) === t)
    || rows.find(r => String(r.id) === t)
    || rows.find(r => slugifyUsa(r.name).includes(t))
    || rows.find(r => slugifyUsa(r.name).length > 3 && t.includes(slugifyUsa(r.name)))
    || null;
};
const usaPublic = r => ({
  id: r.id, name: r.name, category: r.category, section: r.section,
  image_url: r.image_url, description: r.description, sort_order: r.sort_order,
  href: `/go/usa/${r.id}`
});
const usaContent = () => ({
  banners: db.prepare(`SELECT id,title,subtitle,image_url,link_url,sort_order FROM usa_affiliate_banners
    WHERE active = 1 ORDER BY sort_order, id`).all(),
  settings: {
    announcement: String(getSetting('usa_announcement_text', '') || ''),
    gifts_title: String(getSetting('usa_gifts_title', '') || ''),
    category_images: getSetting('usa_category_images', {}) || {}
  }
});

/* USA blog editor (Huzaif 2026-12-26): DB posts managed in Admin ->
   USA Blog, OWNER ONLY (requireOwner). Public list/detail merge with
   the 6 hardcoded articles on the client, deduped by slug. Seed of
   the 6 Blogger posts is INSERT OR IGNORE by slug, so owner edits
   are never overwritten and re-runs never duplicate. */
try {
  const insBlog = db.prepare(`INSERT OR IGNORE INTO usa_blog_posts(slug,title,category,excerpt,body,image_url,published)
    VALUES(?,?,?,?,?,?,1)`);
  USA_BLOG_SEED.forEach(r => insBlog.run(r.slug, r.title, r.category, r.excerpt, r.body, r.image_url));
} catch (e) { console.error('usa blog seed failed:', e.message); }
const blogPublic = r => ({ id: r.id, slug: r.slug, title: r.title, category: r.category,
  excerpt: r.excerpt, body: r.body, image_url: r.image_url, published: r.published,
  created_at: r.created_at, updated_at: r.updated_at });
app.get('/api/usa/blog', (_req, res) => {
  const rows = db.prepare(`SELECT * FROM usa_blog_posts WHERE published = 1
    ORDER BY created_at DESC, id DESC`).all();
  res.json({ posts: rows.map(blogPublic) });
});
app.get('/api/usa/blog/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM usa_blog_posts WHERE slug = ? AND published = 1')
    .get(String(req.params.slug || '').slice(0, 200));
  if (!row) return res.status(404).json({ error: 'Post not found' });
  res.json({ post: blogPublic(row) });
});
function blogValidate(b) {
  const title = String(b.title || '').trim().slice(0, 300);
  const category = String(b.category || '').trim().slice(0, 80);
  const excerpt = String(b.excerpt || '').trim().slice(0, 600);
  const body = String(b.body || '').trim().slice(0, 30000);
  const image_url = String(b.image_url || '').trim().slice(0, 1000);
  let slug = slugifyUsa(b.slug || title).slice(0, 200);
  if (!title) return { error: 'Post title is required' };
  if (!slug) return { error: 'Post slug is required' };
  if (!body) return { error: 'Post body is required' };
  if (image_url && !/^https:\/\//.test(image_url) && !image_url.startsWith('/'))
    return { error: 'Picture must be an https:// URL or an uploaded picture' };
  return { title, category, excerpt, body, image_url, slug,
    published: b.published === false || b.published === 0 ? 0 : 1 };
}
app.get('/api/admin/usa/blog', requireOwner, (_req, res) => {
  const rows = db.prepare('SELECT * FROM usa_blog_posts ORDER BY created_at DESC, id DESC').all();
  res.json({ posts: rows.map(blogPublic) });
});
app.post('/api/admin/usa/blog', requireOwner, (req, res) => {
  const v = blogValidate(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  if (db.prepare('SELECT id FROM usa_blog_posts WHERE slug = ?').get(v.slug))
    return res.status(409).json({ error: 'A post with this slug already exists' });
  const info = db.prepare(`INSERT INTO usa_blog_posts(slug,title,category,excerpt,body,image_url,published)
    VALUES(?,?,?,?,?,?,?)`).run(v.slug, v.title, v.category, v.excerpt, v.body, v.image_url, v.published);
  audit(req.user.id, 'usa.blog.create', 'usa_blog_post', info.lastInsertRowid, { slug: v.slug });
  res.json({ ok: true, id: info.lastInsertRowid, slug: v.slug });
});
app.put('/api/admin/usa/blog/:id', requireOwner, (req, res) => {
  const row = db.prepare('SELECT id FROM usa_blog_posts WHERE id = ?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Post not found' });
  const v = blogValidate(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  const clash = db.prepare('SELECT id FROM usa_blog_posts WHERE slug = ? AND id != ?').get(v.slug, row.id);
  if (clash) return res.status(409).json({ error: 'A post with this slug already exists' });
  db.prepare(`UPDATE usa_blog_posts SET slug=?,title=?,category=?,excerpt=?,body=?,image_url=?,published=?,updated_at=datetime('now') WHERE id=?`)
    .run(v.slug, v.title, v.category, v.excerpt, v.body, v.image_url, v.published, row.id);
  audit(req.user.id, 'usa.blog.update', 'usa_blog_post', row.id, { slug: v.slug, published: v.published });
  res.json({ ok: true, slug: v.slug });
});
app.delete('/api/admin/usa/blog/:id', requireOwner, (req, res) => {
  const row = db.prepare('SELECT id,slug FROM usa_blog_posts WHERE id = ?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Post not found' });
  db.prepare('DELETE FROM usa_blog_posts WHERE id = ?').run(row.id);
  audit(req.user.id, 'usa.blog.delete', 'usa_blog_post', row.id, { slug: row.slug });
  res.json({ ok: true });
});

app.get('/api/usa/products', (_req, res) => {
  const rows = db.prepare(`SELECT * FROM usa_affiliate_products WHERE active = 1
    ORDER BY section, sort_order, id`).all();
  res.json({ products: rows.map(usaPublic), ...usaContent() });
});
/* Tracked affiliate redirect — counts the click, then sends the visitor
   to the real affiliate link. Bots are not counted. */
app.get('/go/usa/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM usa_affiliate_products WHERE id = ? AND active = 1').get(num(req.params.id));
  if (!row) return res.redirect('/usa');
  try {
    if (!BOT_UA.test(String(req.headers['user-agent'] || '')))
      db.prepare('INSERT INTO usa_affiliate_clicks(product_id) VALUES(?)').run(row.id);
  } catch (e) { console.error('usa click failed:', e.message); }
  res.redirect(302, row.affiliate_url);
});

function usaValidate(b) {
  const name = String(b.name || '').trim().slice(0, 200);
  const category = String(b.category || '').trim().slice(0, 80);
  const section = USA_SECTIONS.includes(b.section) ? b.section : 'amazon';
  const affiliate_url = String(b.affiliate_url || '').trim().slice(0, 1000);
  const image_url = String(b.image_url || '').trim().slice(0, 1000);
  const description = String(b.description || '').trim().slice(0, 500);
  if (!name) return { error: 'Product name is required' };
  let u; try { u = new URL(affiliate_url); } catch { return { error: 'Affiliate link must be a valid https:// URL' }; }
  if (u.protocol !== 'https:') return { error: 'Affiliate link must start with https://' };
  if (image_url && !/^https:\/\//.test(image_url) && !image_url.startsWith('/'))
    return { error: 'Picture must be an https:// URL or an uploaded picture' };
  return { name, category, section, affiliate_url, image_url, description,
    active: b.active === false || b.active === 0 ? 0 : 1,
    sort_order: Math.max(0, Math.min(9999, num(b.sort_order, 0))) };
}
app.get('/api/admin/usa', requireOwner, (_req, res) => {
  const dhakaToday = "date(created_at, '+6 hours') = date('now', '+6 hours')";
  const products = db.prepare(`SELECT p.*,
      (SELECT COUNT(*) FROM usa_affiliate_clicks c WHERE c.product_id = p.id) clicks_total,
      (SELECT COUNT(*) FROM usa_affiliate_clicks c WHERE c.product_id = p.id
        AND date(c.created_at, '+6 hours') = date('now', '+6 hours')) clicks_today
    FROM usa_affiliate_products p ORDER BY p.section, p.sort_order, p.id`).all();
  const q = sql => db.prepare(sql).get().c;
  const banners = db.prepare('SELECT * FROM usa_affiliate_banners ORDER BY sort_order, id').all();
  res.json({
    products,
    banners,
    settings: usaContent().settings,
    stats: {
      views_today: q(`SELECT COUNT(*) c FROM page_views WHERE (path LIKE '/usa%' OR path LIKE '/amazon-finds%') AND ${dhakaToday}`),
      views_total: q(`SELECT COUNT(*) c FROM page_views WHERE (path LIKE '/usa%' OR path LIKE '/amazon-finds%')`),
      visitors_today: q(`SELECT COUNT(DISTINCT visitor_id) c FROM page_views WHERE (path LIKE '/usa%' OR path LIKE '/amazon-finds%') AND ${dhakaToday}`),
      visitors_total: q(`SELECT COUNT(DISTINCT visitor_id) c FROM page_views WHERE (path LIKE '/usa%' OR path LIKE '/amazon-finds%')`),
      clicks_today: q(`SELECT COUNT(*) c FROM usa_affiliate_clicks WHERE ${dhakaToday}`),
      clicks_total: q('SELECT COUNT(*) c FROM usa_affiliate_clicks')
    }
  });
});
app.post('/api/admin/usa/products', requireOwner, (req, res) => {
  const v = usaValidate(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  const info = db.prepare(`INSERT INTO usa_affiliate_products(name,category,section,affiliate_url,image_url,description,active,sort_order)
    VALUES(?,?,?,?,?,?,?,?)`).run(v.name, v.category, v.section, v.affiliate_url, v.image_url, v.description, v.active, v.sort_order);
  audit(req.user.id, 'usa.product.create', 'usa_product', info.lastInsertRowid, { name: v.name, section: v.section });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/usa/products/:id', requireOwner, (req, res) => {
  const row = db.prepare('SELECT id FROM usa_affiliate_products WHERE id = ?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Product not found' });
  const v = usaValidate(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  db.prepare(`UPDATE usa_affiliate_products SET name=?,category=?,section=?,affiliate_url=?,image_url=?,description=?,active=?,sort_order=?,updated_at=datetime('now') WHERE id=?`)
    .run(v.name, v.category, v.section, v.affiliate_url, v.image_url, v.description, v.active, v.sort_order, row.id);
  audit(req.user.id, 'usa.product.update', 'usa_product', row.id, { name: v.name, section: v.section, active: v.active });
  res.json({ ok: true });
});
app.delete('/api/admin/usa/products/:id', requireOwner, (req, res) => {
  const row = db.prepare('SELECT id,name FROM usa_affiliate_products WHERE id = ?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Product not found' });
  db.prepare('DELETE FROM usa_affiliate_clicks WHERE product_id = ?').run(row.id);
  db.prepare('DELETE FROM usa_affiliate_products WHERE id = ?').run(row.id);
  audit(req.user.id, 'usa.product.delete', 'usa_product', row.id, { name: row.name });
  res.json({ ok: true });
});
function usaBannerValidate(b) {
  const title = String(b.title || '').trim().slice(0, 120);
  const subtitle = String(b.subtitle || '').trim().slice(0, 160);
  const image_url = String(b.image_url || '').trim().slice(0, 1000);
  const link_url = String(b.link_url || '').trim().slice(0, 1000);
  if (!title) return { error: 'Banner title is required' };
  if (image_url && !/^https:\/\//.test(image_url) && !image_url.startsWith('/'))
    return { error: 'Banner picture must be an https:// URL or an uploaded picture' };
  if (link_url && !/^https:\/\//.test(link_url) && !link_url.startsWith('/') && !link_url.startsWith('#'))
    return { error: 'Banner link must start with https://, / or #' };
  return { title, subtitle, image_url, link_url,
    active: b.active === false || b.active === 0 ? 0 : 1,
    sort_order: Math.max(0, Math.min(9999, num(b.sort_order, 0))) };
}
app.post('/api/admin/usa/banners', requireOwner, (req, res) => {
  const v = usaBannerValidate(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  const info = db.prepare(`INSERT INTO usa_affiliate_banners(title,subtitle,image_url,link_url,active,sort_order)
    VALUES(?,?,?,?,?,?)`).run(v.title, v.subtitle, v.image_url, v.link_url, v.active, v.sort_order);
  audit(req.user.id, 'usa.banner.create', 'usa_banner', info.lastInsertRowid, { title: v.title });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/usa/banners/:id', requireOwner, (req, res) => {
  const row = db.prepare('SELECT id FROM usa_affiliate_banners WHERE id = ?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Banner not found' });
  const v = usaBannerValidate(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  db.prepare(`UPDATE usa_affiliate_banners SET title=?,subtitle=?,image_url=?,link_url=?,active=?,sort_order=?,updated_at=datetime('now') WHERE id=?`)
    .run(v.title, v.subtitle, v.image_url, v.link_url, v.active, v.sort_order, row.id);
  audit(req.user.id, 'usa.banner.update', 'usa_banner', row.id, { title: v.title, active: v.active });
  res.json({ ok: true });
});
app.delete('/api/admin/usa/banners/:id', requireOwner, (req, res) => {
  const row = db.prepare('SELECT id,title FROM usa_affiliate_banners WHERE id = ?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Banner not found' });
  db.prepare('DELETE FROM usa_affiliate_banners WHERE id = ?').run(row.id);
  audit(req.user.id, 'usa.banner.delete', 'usa_banner', row.id, { title: row.title });
  res.json({ ok: true });
});
/* Owner page settings: announcement bar text, gift section title and
   category tile pictures. Empty value = built-in default on /usa. */
app.put('/api/admin/usa/settings', requireOwner, (req, res) => {
  const b = req.body || {};
  const announcement = String(b.announcement || '').trim().slice(0, 160);
  const gifts_title = String(b.gifts_title || '').trim().slice(0, 120);
  const cats = {};
  for (const k of ['Kitchen', 'Home', 'Beauty', 'Fashion']) {
    const v = String((b.category_images || {})[k] || '').trim().slice(0, 1000);
    if (v && !/^https:\/\//.test(v) && !v.startsWith('/'))
      return res.status(400).json({ error: `${k} picture must be an https:// URL or an uploaded picture` });
    if (v) cats[k] = v;
  }
  setSetting('usa_announcement_text', announcement);
  setSetting('usa_gifts_title', gifts_title);
  setSetting('usa_category_images', cats);
  audit(req.user.id, 'usa.settings.update', 'usa_settings', 0, { announcement: !!announcement, gifts_title: !!gifts_title, categories: Object.keys(cats) });
  res.json({ ok: true, settings: usaContent().settings });
});
/* Owner-only picture upload for USA products (same DB media store as
   product photos, but Rakib/support cannot use this route). */
app.post('/api/admin/usa/media', requireOwner, (req, res) => {
  const { filename, data_url } = req.body || {};
  const m = typeof data_url === 'string' && data_url.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  if (!m || !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(m[1].toLowerCase()))
    return res.status(400).json({ error: 'Upload a PNG, JPG, WebP or GIF picture' });
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > 5 * 1024 * 1024)
    return res.status(413).json({ error: 'Picture must be under 5 MB' });
  if (!imageSignatureOk(buf, m[1].toLowerCase()))
    return res.status(400).json({ error: 'Picture file is not a real PNG/JPG/WebP/GIF' });
  const clean = String(filename || 'usa-product').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const info = db.prepare('INSERT INTO media_assets(filename,mime,bytes,data,uploaded_by) VALUES(?,?,?,?,?)')
    .run(clean, m[1].toLowerCase(), buf.length, buf, req.user.id);
  audit(req.user.id, 'usa.media.upload', 'media', info.lastInsertRowid, { filename: clean, bytes: buf.length });
  res.json({ ok: true, id: info.lastInsertRowid, url: `/media/${info.lastInsertRowid}` });
});

app.get('/api/public/bootstrap', (_req, res) => {
  const settings = db.prepare('SELECT key, value FROM settings').all();
  const s = {};
  for (const r of settings) { try { s[r.key] = JSON.parse(r.value); } catch { s[r.key] = r.value; } }
  // only expose non-sensitive settings publicly
  const publicKeys = ['site_name', 'delivery_dhaka', 'delivery_outside', 'affiliate_cashback_pct',
    'min_withdrawal', 'referral_bonus', 'demo_mode', 'payment_numbers', 'contact', 'flash_sale',
    'affiliate_disclosure_en', 'affiliate_disclosure_bn', 'direct_cashback_note_en', 'direct_cashback_note_bn', 'return_period_days'];
  const pub = {};
  publicKeys.forEach(k => { if (s[k] !== undefined) pub[k] = s[k]; });
  pub.customer_cashback_enabled = CUSTOMER_CASHBACK_ENABLED;
  if (pub.flash_sale && pub.flash_sale.end_at && String(pub.flash_sale.end_at) < nowISO())
    pub.flash_sale = { ...pub.flash_sale, enabled: false };
  pub.sms_auto_enabled = smsAutoEnabled();
  if (!CUSTOMER_CASHBACK_ENABLED) { pub.affiliate_cashback_pct = 0; pub.direct_cashback_note_en = ''; pub.direct_cashback_note_bn = ''; }
  /* Customer advance is bKash-only (Huzaif 2026-12-20): never expose a
     Rocket/Nagad advance number publicly, even from an old settings row.
     Rocket remains a payout/withdrawal channel only. */
  if (pub.payment_numbers) pub.payment_numbers = { bkash: pub.payment_numbers.bkash || { number: '', label: 'bKash' } };
  // Only categories that are visible AND actually contain products reach the storefront.
  const categories = db.prepare(`SELECT slug,name_en,name_bn,icon,banner,featured,is_offer,sort_order,
      (SELECT p.images FROM products p WHERE p.category_id = c.id AND p.images IS NOT NULL AND p.images != '' ORDER BY p.sold DESC, p.id DESC LIMIT 1) AS _imgs
    FROM categories c
    WHERE c.visible = 1 AND EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id)
    ORDER BY c.sort_order`).all().map(c => {
      // Realistic category tile: a real product photo from that category.
      let image = c.banner || '';
      try { const arr = JSON.parse(c._imgs || '[]'); if (Array.isArray(arr) && arr[0]) image = arr[0]; } catch { /* keep banner */ }
      const { _imgs, ...rest } = c;
      return { ...rest, image };
    });
  res.json({ settings: pub, categories });
});

app.get('/api/home', (_req, res) => {
  const sections = db.prepare('SELECT * FROM homepage_sections WHERE enabled = 1 ORDER BY sort_order').all();
  const now = nowISO();
  let banners = db.prepare(`SELECT * FROM promotional_banners WHERE enabled = 1
      AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at >= ?) ORDER BY sort_order`).all(now, now);
  /* Cashback OFF: never serve a banner promising cashback. */
  if (!CUSTOMER_CASHBACK_ENABLED)
    banners = banners.filter(b => !/cashback|ক্যাশব্যাক/i.test(
      [b.title_en, b.title_bn, b.subtitle_en, b.subtitle_bn, b.text_en, b.text_bn].filter(Boolean).join(' ')));
  const vouchers = db.prepare('SELECT * FROM vouchers WHERE active = 1 ORDER BY id DESC').all();
  const out = [];
  for (const s of sections) {
    let config = {}; try { config = JSON.parse(s.config || '{}'); } catch {}
    let items = [];
    switch (s.kind) {
      case 'hero': items = banners; break;
      case 'vouchers': items = vouchers.map(v => ({ ...v, label: voucherLabel(v), expired: voucherIsExpired(v) })); break;
      case 'daily': items = listProducts({ sort: 'random', limit: '8' }); break;
      case 'flash': items = listProducts({ featured: '1', sort: CUSTOMER_CASHBACK_ENABLED ? 'cashback' : 'popular', limit: '6' }); break;
      case 'featured': items = listProducts({ featured: '1', limit: '8' }); break;
      case 'store': items = listProducts({ type: 'direct', sort: 'random', limit: '8' }); break;
      case 'partner': items = listProducts({ type: 'affiliate', limit: '8' }); break;
      case 'category': items = config.category ? listProducts({ category: config.category, limit: '8' }) : []; break;
      case 'recommended': items = listProducts({ sort: 'random', limit: '8' }); break;
      default: items = [];
    }
    out.push({ key: s.section_key, kind: s.kind, title_en: s.title_en, title_bn: s.title_bn, config, items });
  }
  // Highest real cashback ratio across live direct products, so the
  // homepage "Up to X%" strip can never go stale again (it was hardcoded
  // at 14% while the real max was 16%).
  const maxRow = db.prepare(`SELECT MAX(CAST(cashback AS REAL) * 100.0 / NULLIF(price, 0)) AS pct
    FROM products WHERE status = 'active' AND product_type = 'direct' AND price > 0 AND cashback > 0`).get();
  const maxCashbackPct = CUSTOMER_CASHBACK_ENABLED && maxRow && maxRow.pct ? Math.ceil(maxRow.pct) : 0;
  res.json({ sections: out, maxCashbackPct });
});

app.get('/api/public/voucher', (req, res) => {
  const code = String(req.query.code || '').toUpperCase().trim();
  const v = db.prepare('SELECT * FROM vouchers WHERE code = ? AND active = 1').get(code);
  if (!v) return res.json({ valid: false, reason: 'not_found' });
  if (voucherIsExpired(v)) return res.json({ valid: false, reason: 'expired', expires_at: v.expires_at });
  const spend = num(req.query.spend, 0);
  if (num(v.min_spend, 0) > 0 && spend && spend < num(v.min_spend, 0)) {
    return res.json({ valid: false, reason: 'min_spend', min_spend: num(v.min_spend, 0) });
  }
  res.json({
    valid: true, code: v.code, label: voucherLabel(v),
    discount_pct: num(v.discount_pct, 0), discount_amount: num(v.discount_amount, 0),
    min_spend: num(v.min_spend, 0), expires_at: v.expires_at,
    // exact money off for the subtotal the caller sent; null when they sent none
    discount: spend ? voucherDiscountFor(v, spend) : null
  });
});

app.get('/api/categories', (_req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.status='active') product_count
    FROM categories c WHERE c.visible = 1 ORDER BY c.sort_order`).all());
});

/* Category tile rotation (Huzaif 2026-12-13: "ei picture gulo sobsomoy
   je eki na thake, ghure ghure sob product asbe"): every active
   product's main photo, grouped by category slug, in a stable hash
   order so the homepage tiles cycle through ALL products of that
   category instead of always showing the same top seller. */
app.get('/api/categories/images', (_req, res) => {
  const rows = db.prepare(`SELECT c.slug, p.images FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE c.visible = 1 AND p.status = 'active' AND p.images IS NOT NULL AND p.images != '' AND p.images != '[]'
    ORDER BY c.sort_order, ((p.id * 2654435761) % 4294967296)`).all();
  const out = {};
  for (const r of rows) {
    let img = '';
    try { const arr = JSON.parse(r.images || '[]'); if (Array.isArray(arr) && arr[0]) img = String(arr[0]); } catch { /* skip bad json */ }
    if (!img) continue;
    if (!out[r.slug]) out[r.slug] = [];
    if (!out[r.slug].includes(img)) out[r.slug].push(img);
  }
  res.set('Cache-Control', 'public, max-age=300');
  res.json(out);
});

app.get('/api/products', (req, res) => res.json(listProducts(req.query)));

/* Featured rotation (Huzaif 2026-12-13: "puro website ja product ase sob
   ekta kore ghure asbe"): EVERY in-stock direct-store product takes a
   turn on the homepage, not just a top-24 pool. The client pages through
   this endpoint in batches (offset/limit) until it has shown `total`
   products, then starts a new cycle. A stable hash order mixes the
   catalogue so consecutive pages are not all the same category/batch,
   while offset paging still visits each product exactly once per cycle. */
app.get('/api/products/rotation', (req, res) => {
  const limit = Math.min(120, Math.max(4, num(req.query.limit, 48)));
  const offset = Math.max(0, num(req.query.offset, 0));
  const where = `status = 'active' AND product_type = 'direct' AND stock > 0
    AND images IS NOT NULL AND images <> '' AND images <> '[]'`;
  const total = db.prepare(`SELECT COUNT(*) n FROM products WHERE ${where}`).get().n;
  const rows = db.prepare(`SELECT * FROM products WHERE ${where}
    ORDER BY ((id * 2654435761) % 4294967296), id LIMIT ? OFFSET ?`).all(limit, offset);
  res.json({ total, offset, items: rows.map(r => publicProduct(r)) });
});

app.get('/api/products/:slug', (req, res) => {
  const p = db.prepare("SELECT * FROM products WHERE slug = ? AND status = 'active'").get(req.params.slug);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  res.json(publicProduct(p));
});

app.get('/api/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ products: [], suggestions: [] });
  const products = listProducts({ q, limit: '30' });
  const cats = db.prepare('SELECT slug,name_en,name_bn FROM categories WHERE (name_en LIKE ? OR name_bn LIKE ?) AND visible=1 LIMIT 5')
    .all(`%${q}%`, `%${q}%`);
  const suggestions = [...products.slice(0, 6).map(p => ({ type: 'product', label: p.name_en, label_bn: p.name_bn, slug: p.slug, product_type: p.product_type, image: (p.images || [])[0] || '', price: p.price })),
    ...cats.map(c => ({ type: 'category', label: c.name_en, label_bn: c.name_bn, slug: c.slug }))];
  res.json({ products, suggestions });
});

app.post('/api/newsletter', (req, res) => {  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  try { db.prepare('INSERT INTO subscribers(email) VALUES(?)').run(email); } catch { /* duplicate ok */ }
  res.json({ ok: true });
});

/* ---------------- /go/[slug] — tracked affiliate redirect ----------------
   Two kinds of destination share this route:
   - an affiliate PRODUCT slug -> its tracking_url, logged in daraz_clicks;
   - a partner STORE slug (fabrilife, rokomari, ...) -> the store homepage,
     logged in store_clicks.
   Both require sign-in (login gate for signed-out visitors) so the click
   can be linked to a customer account. */
const PARTNER_STORE_URLS = {
  fabrilife: ['FabriLife', 'https://fabrilife.com/r/LINKERNX10'],
  w3space: ['W3Space', 'https://eportal.w3space.net/aff.php?aff=199'],
  rokomari: ['Rokomari', 'https://www.rokomari.com'],
  othoba: ['Othoba', 'https://www.othoba.com'],
  foodpanda: ['Foodpanda', 'https://www.foodpanda.com.bd'],
  chaldal: ['Chaldal', 'https://chaldal.com']
};
app.get('/go/:slug', (req, res) => {
  const p = db.prepare("SELECT * FROM products WHERE slug = ? AND product_type='affiliate' AND status='active'").get(req.params.slug);
  if (p && p.tracking_url) {
    if (!req.user) {
      return res.redirect(`/login?next=${encodeURIComponent('/go/' + p.slug)}&reason=affiliate_login`);
    }
    const clickCode = makeClickCode();
    db.prepare(`INSERT INTO daraz_clicks(click_code,customer_id,product_id,product_name,product_price,destination_url)
      VALUES(?,?,?,?,?,?)`).run(clickCode, req.user.id, p.id, p.name_en, p.price, p.tracking_url);
    // Internal tracking only. No invented Sub-ID parameters are appended to the merchant URL.
    return res.redirect(p.tracking_url);
  }
  const store = PARTNER_STORE_URLS[req.params.slug];
  if (store) {
    if (!req.user) {
      return res.redirect(`/login?next=${encodeURIComponent('/go/' + req.params.slug)}&reason=affiliate_login`);
    }
    const clickCode = makeClickCode();
    db.prepare(`INSERT INTO store_clicks(click_code,customer_id,store_slug,store_name,destination_url)
      VALUES(?,?,?,?,?)`).run(clickCode, req.user.id, req.params.slug, store[0], store[1]);
    return res.redirect(store[1]);
  }
  return res.status(404).send('Product not found');
});

/* ================================================================== */
/* AUTH ROUTES                                                         */
/* ================================================================== */
function validPhone(v) { return /^01[3-9]\d{8}$/.test(String(v || '')); }

/* Login brute-force guard: failed attempts per IP+email in a rolling
   15-minute window. Successful login clears the counter. In-memory is
   enough for the single Railway replica; entries self-expire. */
const loginFailures = new Map();
const LOGIN_MAX_FAILURES = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
function loginRateKey(req, email) { return `${req.ip || req.socket?.remoteAddress || 'unknown'}|${email}`; }
function loginRetryAfter(req, email) {
  const now = Date.now();
  const key = loginRateKey(req, email);
  const rows = (loginFailures.get(key) || []).filter(t => now - t < LOGIN_WINDOW_MS);
  if (rows.length) loginFailures.set(key, rows); else loginFailures.delete(key);
  return rows.length >= LOGIN_MAX_FAILURES
    ? Math.max(1, Math.ceil((rows[0] + LOGIN_WINDOW_MS - now) / 1000)) : 0;
}
function recordLoginFailure(req, email) {
  const key = loginRateKey(req, email);
  const rows = (loginFailures.get(key) || []).filter(t => Date.now() - t < LOGIN_WINDOW_MS);
  rows.push(Date.now()); loginFailures.set(key, rows);
  if (loginFailures.size > 10000) { // bound memory under attack
    for (const [k, v] of loginFailures) if (!v.some(t => Date.now() - t < LOGIN_WINDOW_MS)) loginFailures.delete(k);
  }
}

app.post('/api/auth/register', (req, res) => {
  const { full_name, email, mobile, password, confirm_password, pay_number, confirm_pay_number, pay_type, referral_code } = req.body || {};
  const errs = {};
  if (!full_name || String(full_name).trim().length < 3) errs.full_name = 'Enter your full name';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || ''))) errs.email = 'Enter a valid email';
  if (!validPhone(mobile)) errs.mobile = 'Enter a valid BD mobile number (01XXXXXXXXX)';
  if (!password || String(password).length < 8) errs.password = 'Password must be at least 8 characters';
  if (password !== confirm_password) errs.confirm_password = 'Passwords do not match';
  // Payment number is optional at signup — it can be added later from the
  // profile or at withdrawal time. Only validate it when one is given.
  const hasPay = validPhone(pay_number);
  if (pay_number && !hasPay) errs.pay_number = 'Enter a valid bKash/Rocket number';
  if (pay_number && pay_number !== confirm_pay_number) errs.confirm_pay_number = 'Payment numbers do not match';
  if (pay_number && !['bkash', 'rocket'].includes(pay_type)) errs.pay_type = 'Select bKash or Rocket';
  if (Object.keys(errs).length) return res.status(400).json({ errors: errs });

  const dupEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (dupEmail) return res.status(409).json({ errors: { email: 'An account already exists with this email' } });
  const dupMobile = db.prepare('SELECT id FROM users WHERE mobile = ?').get(mobile);
  if (dupMobile) return res.status(409).json({ errors: { mobile: 'An account already exists with this mobile number' } });

  let referredBy = null;
  if (referral_code) {
    const ref = db.prepare('SELECT id FROM users WHERE referral_code = ? COLLATE NOCASE').get(String(referral_code).trim());
    if (!ref) return res.status(400).json({ errors: { referral_code: 'Invalid referral code' } });
    referredBy = ref.id;
  }
  let code = makeReferralCode();
  while (db.prepare('SELECT 1 FROM users WHERE referral_code=?').get(code)) code = makeReferralCode();
  // No email provider is connected, so there is no email verification:
  // new accounts are verified at signup (no code is generated or sent).
  const info = db.prepare(`INSERT INTO users(full_name,email,mobile,password_hash,pay_number,pay_type,referral_code,referred_by,email_verified)
    VALUES(?,?,?,?,?,?,?,?,1)`).run(String(full_name).trim(), String(email).toLowerCase(), mobile, hashPassword(password), hasPay ? pay_number : null, hasPay ? pay_type : null, code, referredBy);
  createSession(info.lastInsertRowid, res, req);
  notify(info.lastInsertRowid, 'Welcome to RibhLife', 'রিবহলাইফে স্বাগতম', 'Your account is ready. Start shopping or explore the Shop Directory.', 'আপনার অ্যাকাউন্ট প্রস্তুত। কেনাকাটা শুরু করুন বা Shop Directory দেখুন।', '/');
  /* Owner notification (Huzaif 2026-12-23): every new account also
     emails support@ + ribhlife@gmail.com and rings the admin bell.
     Fire-and-forget — a mail failure never blocks signup. */
  try {
    const nu = db.prepare('SELECT id,full_name,email,mobile FROM users WHERE id=?').get(info.lastInsertRowid);
    notifyAdmins('New account opened', 'নতুন account খুলেছে',
      `${nu.full_name} (${nu.email}, ${nu.mobile}) opened a RibhLife account.`,
      `${nu.full_name} (${nu.email}, ${nu.mobile}) RibhLife account খুলেছেন।`, '/admin/users');
    emailAdminsNewAccount(nu);
  } catch (e) { console.error('new account notify failed', e.message); }
  res.json({
    user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid)),
    verification: { required: false }
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').toLowerCase().trim();
  const retryAfter = loginRetryAfter(req, cleanEmail);
  if (retryAfter) {
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({ error: 'Too many failed login attempts. Please try again later.', retry_after_seconds: retryAfter });
  }
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!u || !verifyPassword(password, u.password_hash)) {
    recordLoginFailure(req, cleanEmail);
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (u.is_active === 0) return res.status(403).json({ error: 'This account access is disabled. Contact RibhLife support.' });
  loginFailures.delete(loginRateKey(req, cleanEmail));
  createSession(u.id, res, req);
  res.json({ user: publicUser(u) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = requestToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(sessionKey(token));
  res.setHeader('Set-Cookie', `lnx_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${cookieDomain(req)}`);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => res.json({ user: publicUser(req.user) }));

app.post('/api/auth/verify-email', requireUser, (req, res) => {
  const { code } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (u.email_verified) return res.json({ ok: true });
  if (!u.verify_code || String(code) !== u.verify_code) return res.status(400).json({ error: 'Incorrect verification code' });
  db.prepare("UPDATE users SET email_verified = 1, verify_code = NULL WHERE id = ?").run(u.id);
  res.json({ ok: true });
});

app.post('/api/auth/resend-code', requireUser, (req, res) => {
  const vcode = String(crypto.randomInt(100000, 999999));
  db.prepare('UPDATE users SET verify_code = ? WHERE id = ?').run(vcode, req.user.id);
  const demo = getSetting('demo_mode', false);
  res.json({ ok: true, demo_mode: !!demo, code: demo ? vcode : undefined });
});

/* Google Sign-In — only available when real OAuth credentials are configured */
app.get('/api/auth/google-status', (_req, res) => {
  res.json({ configured: !!process.env.GOOGLE_CLIENT_ID });
});
app.post('/api/auth/google', (_req, res) => {
  res.status(501).json({
    error: 'Google Sign-In is not configured on this deployment. It requires a Google OAuth Client ID + Secret (free to create) set as environment variables on the server. This is an identified external integration — the UI will enable it automatically once credentials are added.'
  });
});

app.put('/api/auth/profile', requireUser, (req, res) => {
  const { full_name, email } = req.body || {};
  if (!full_name || String(full_name).trim().length < 3) return res.status(400).json({ error: 'Enter your full name' });
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  if (email && String(email).toLowerCase() !== req.user.email) {
    if (!passwordOk(req)) return res.status(400).json({ error: 'Email বদলাতে বর্তমান password দিন / Enter your current password to change email' });
    const dup = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(String(email).toLowerCase(), req.user.id);
    if (dup) return res.status(409).json({ error: 'Email already in use' });
    // No email provider is connected, so changing the email must NOT
    // un-verify the account: there is no code delivery to re-verify with,
    // and un-verifying would strand the user on a verify screen that can
    // never be completed.
  }
  db.prepare('UPDATE users SET full_name = ?, email = COALESCE(?, email) WHERE id = ?').run(String(full_name).trim(), email ? String(email).toLowerCase() : null, req.user.id);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)) });
});

app.put('/api/auth/pay-number', requireUser, (req, res) => {
  const { pay_number, confirm_pay_number, pay_type } = req.body || {};
  if (!validPhone(pay_number)) return res.status(400).json({ error: 'Enter a valid bKash/Rocket number' });
  if (pay_number !== confirm_pay_number) return res.status(400).json({ error: 'Payment numbers do not match' });
  if (!['bkash', 'rocket'].includes(pay_type)) return res.status(400).json({ error: 'Select bKash or Rocket' });
  if ((req.user.pay_number !== pay_number || req.user.pay_type !== pay_type) && !passwordOk(req))
    return res.status(400).json({ error: 'Payment number বদলাতে বর্তমান password দিন / Enter your current password to change payment number' });
  if (req.user.pay_number !== pay_number) {
    db.prepare('INSERT INTO payment_number_changes(user_id,old_number,new_number) VALUES(?,?,?)').run(req.user.id, req.user.pay_number, pay_number);
  }
  db.prepare('UPDATE users SET pay_number = ?, pay_type = ? WHERE id = ?').run(pay_number, pay_type, req.user.id);
  res.json({ ok: true, user: publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)) });
});

app.put('/api/auth/password', requireUser, (req, res) => {
  const { current, next, confirm } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!verifyPassword(current, u.password_hash)) return res.status(400).json({ error: 'Current password is incorrect' });
  if (!next || String(next).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  if (next !== confirm) return res.status(400).json({ error: 'Passwords do not match' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), u.id);
  /* Revoke every other session; the current one stays signed in. */
  const cur = requestToken(req);
  if (cur) db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(u.id, sessionKey(cur));
  else db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);
  audit(u.id, 'auth.password.change', 'user', u.id, {});
  res.json({ ok: true });
});

/* Forgot password via email — a 6-digit code is emailed, no link
   (2026-12-08: customers distrust a bare reset link, it looks like
   hacking). Only the code's sha256 hash is stored, single-use,
   30-minute expiry, 5 wrong tries void the code. Always answers
   ok:true so the endpoint never reveals whether an email is registered. */
app.post('/api/auth/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Email is required' });
  if (!mailer) return res.status(503).json({ error: 'email_not_configured' });
  const u = db.prepare('SELECT id, email, full_name FROM users WHERE lower(email)=?').get(email);
  if (!u) return res.json({ ok: true });
  /* Resend cooldown: a code issued <60s ago (expiry still >29min away)
     stays valid; answer generically without sending another email. */
  const recent = db.prepare("SELECT id FROM password_resets WHERE user_id=? AND used_at IS NULL AND expires_at > datetime('now', '+29 minutes') LIMIT 1").get(u.id);
  if (recent) return res.json({ ok: true, cooldown_seconds: 60 });
  db.prepare('DELETE FROM password_resets WHERE user_id=?').run(u.id);
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  db.prepare("INSERT INTO password_resets(user_id, token_hash, expires_at) VALUES(?, ?, datetime('now', '+30 minutes'))").run(u.id, codeHash);
  try {
    await mailer.sendMail({
      from: `"RibhLife" <${process.env.SMTP_USER}>`,
      to: u.email,
      subject: 'RibhLife — পাসওয়ার্ড রিসেট করুন / Reset your password',
      text: `Assalamu Alaikum ${u.full_name || ''},\n\nআপনার RibhLife password reset code: ${code}\nCode-টি copy করে RibhLife login page-এ paste করুন, তারপর নতুন password দিন।\nReset page: https://ribhlife.com/reset-password\n\nYour RibhLife password reset code is: ${code}\nCopy the code and paste it on the RibhLife login / reset page, then set a new password.\nValid for 30 minutes, one-time use only.\n\nআপনি না চাইলে এই email ignore করুন। If you did not ask for this, ignore this email.\n— RibhLife`,
      html: `<p>Assalamu Alaikum ${escHtml(u.full_name || '')},</p><p>আপনার RibhLife password reset code:</p><p><b style="font-size:26px;letter-spacing:6px">${code}</b></p><p>Code-টি <b>copy করে</b> <a href="https://ribhlife.com/reset-password">RibhLife reset page</a>-এ <b>paste</b> করুন, তারপর নতুন password দিন।</p><p>Copy the code and paste it on the RibhLife reset page, then set a new password. Valid for <b>30 minutes</b>, one-time use only.</p><p>আপনি না চাইলে ignore করুন। If you did not ask for this, ignore this email.</p><p>— RibhLife</p>`
    });
  } catch { return res.status(503).json({ error: 'email_failed' }); }
  res.json({ ok: true });
});

/* Reset password with the emailed 6-digit code. Errors are generic so
   they never reveal whether the email is registered. */
app.post('/api/auth/reset-password', (req, res) => {
  const { email, code } = req.body || {};
  const next = req.body?.next ?? req.body?.newPassword;
  const confirm = req.body?.confirm ?? req.body?.confirmPassword;
  const generic = 'Invalid or expired reset code';
  if (!email || !code) return res.status(400).json({ error: generic });
  const u = db.prepare('SELECT id FROM users WHERE lower(email)=?').get(String(email).trim().toLowerCase());
  if (!u) return res.status(400).json({ error: generic });
  const row = db.prepare("SELECT * FROM password_resets WHERE user_id=? AND used_at IS NULL AND expires_at > datetime('now') ORDER BY id DESC LIMIT 1").get(u.id);
  if (!row) return res.status(400).json({ error: generic });
  const cleanCode = String(code).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
  const codeHash = crypto.createHash('sha256').update(cleanCode).digest('hex');
  const hashOk = cleanCode.length === 6 && row.token_hash.length === codeHash.length
    && crypto.timingSafeEqual(Buffer.from(codeHash), Buffer.from(row.token_hash));
  if (!hashOk) {
    const attempts = (row.attempts || 0) + 1;
    if (attempts >= 5) db.prepare("UPDATE password_resets SET attempts=?, used_at = datetime('now') WHERE id = ?").run(attempts, row.id);
    else db.prepare('UPDATE password_resets SET attempts=? WHERE id = ?').run(attempts, row.id);
    return res.status(400).json({ error: generic });
  }
  if (!next || String(next).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  if (next !== confirm) return res.status(400).json({ error: 'Passwords do not match' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), row.user_id);
  db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(row.id);
  /* One-time code spent: sign out every old session for safety. */
  try { db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id); } catch {}
  audit(row.user_id, 'auth.password.reset', 'user', row.user_id, {});
  res.json({ ok: true });
});

/* ================================================================== */
/* CUSTOMER — CHECKOUT & ORDERS                                        */
/* ================================================================== */
/* ADMIN ORDER NOTIFICATIONS (2026-12-10, Huzaif) — every new order also
   notifies every admin user, so the admin-panel bell shows which order
   came in and who placed it. Reuses the customer notifications table
   (one row per admin); the bell reads them via /api/notifications. */
function notifyAdmins(title_en, title_bn, body_en, body_bn, link) {
  try {
    const admins = db.prepare("SELECT id FROM users WHERE role IN ('admin','support') AND COALESCE(is_active,1)=1").all();
    for (const a of admins) notify(a.id, title_en, title_bn, body_en, body_bn, link);
  } catch (e) { console.error('notifyAdmins error', e.message); }
}
/* Email copy for admin (2026-12-12): support@ + Gmail inbox, fire-and-forget. */
function emailAdminsNewOrder({ code, ship, total, items, pay_method }) {
  if (!mailer) return;
  const lines = items.map(i => `- ${i.name} x${i.qty} — ৳${i.price * i.qty}`).join('\n');
  const text = `New order ${code}\nCustomer: ${ship.name}\nPhone: ${ship.phone}\nAddress: ${ship.address} (${ship.area})\nPayment: ${pay_method}\nTotal: ৳${total}\nItems:\n${lines}\nAdmin: ${SITE_URL}/admin/orders`;
  for (const to of ['support@ribhlife.com', 'ribhlife@gmail.com']) {
    mailer.sendMail({ to, subject: `New order ${code} — ৳${total}`, text })
      .catch(e => console.error('admin order email failed', to, e.message));
  }
}
/* Email copy for admin (Huzaif 2026-12-23): someone opened a new
   RibhLife account — support@ + Gmail inbox, fire-and-forget. */
function emailAdminsNewAccount(u) {
  if (!mailer) return;
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  const text = `নতুন account খুলেছে RibhLife-এ।\n\nনাম: ${u.full_name}\nEmail: ${u.email}\nMobile: ${u.mobile}\nসময়: ${when} (Dhaka)\n\nAdmin: ${SITE_URL}/admin/users`;
  for (const to of ['support@ribhlife.com', 'ribhlife@gmail.com']) {
    mailer.sendMail({ to, subject: `নতুন account খুলেছে — ${u.full_name}`, text })
      .catch(e => console.error('admin new-account email failed', to, e.message));
  }
}

/* CUSTOMER ORDER EMAILS (2026-12-13, Huzaif — Daraz mail reference):
   order confirmed / being processed / cancelled mails to the customer,
   Daraz-style layout in RibhLife green-gold, real order data only,
   cashback shown as % only (never a taka amount). Fire-and-forget:
   a mail failure never blocks checkout or a status change. */
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const taka = n => '৳' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PAY_LABEL = { cod: 'Cash on Delivery', bkash: 'bKash (delivery charge advance)', rocket: 'Rocket (delivery charge advance)',  };
function orderEmailContent(o, items, user, kind) {
  const discount = Math.max(0, Math.round((o.subtotal + o.delivery_charge - o.total) * 100) / 100);
  const dateStr = new Date(String(o.created_at).replace(' ', 'T') + 'Z')
    .toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  const head = {
    confirmed: { subject: `Yay, your Order ${o.code} is confirmed!`, title: 'Yay, your order is confirmed!',
      intro: `Thank you for shopping with RibhLife. We have received your Order ${o.code} on ${dateStr}. We're excited for you to receive your order and will notify you once it is on its way! You can still view or amend your order from your account.` },
    processing: { subject: `Order Being Processed #${o.code}`, title: 'Thanks for shopping with us!',
      intro: `We received your Order ${o.code} on ${dateStr} and you'll be paying via ${PAY_LABEL[o.pay_method] || o.pay_method}. We're getting your order ready${o.status === 'payment_verification' ? ' — your advance payment is being verified first' : ''} and will let you know once it's on the way.` },
    cancelled: { subject: `Your cancellation request is successful — Order ${o.code}`, title: 'Item(s) from your order has been successfully cancelled',
      intro: `We're glad to inform you that the item(s) from your Order ${o.code} has been cancelled. ${o.advance_amount > 0 ? 'If your advance payment was verified, the refund will be issued to your original payment method — our support team will contact you if anything is needed.' : 'You have not been charged for this order.'} We hope to see you shop with us again soon!` },
  }[kind];
  const itemRows = items.map(i => {
    const pct = i.price > 0 ? Math.round((i.cashback_each / i.price) * 100) : 0;
    return { name: i.name_en, qty: i.qty, price: i.price, pct };
  });
  const manageUrl = `${(process.env.PUBLIC_URL || 'https://ribhlife.com').replace(/\/$/,'')}/dashboard/orders/${o.code}`;
  const text = [
    head.title, '', `Dear ${user.full_name},`, '', head.intro, '',
    'Delivery Details',
    `Name: ${o.ship_name}`, `Address: ${o.ship_address} (${o.ship_area === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'})`,
    `Phone: ${o.ship_phone}`, `Email: ${user.email}`, '',
    'Package 1 — Sold by: RibhLife Store',
    ...itemRows.map(i => `- ${i.name} — ${taka(i.price)} x ${i.qty}${i.pct ? ` (${i.pct}% Cashback)` : ''}`), '',
    `Subtotal: ${taka(o.subtotal)}`, `Shipping fee: ${taka(o.delivery_charge)}`,
    ...(discount > 0 ? [`Total Saving: (${taka(discount)})`] : []),
    `Total: ${taka(o.total)}`, '',
    `Shipping option: STANDARD`, `Paid by: ${PAY_LABEL[o.pay_method] || o.pay_method}`, '',
    `Manage My Order: ${manageUrl}`,
    `Need help? ${SITE_URL}/dashboard — Support: ribhlife@gmail.com (Sat–Thu, 10:00 AM – 8:00 PM)`, '',
    'Yours sincerely, RibhLife — Shop Smart, Live Better.',
    'This is an automatically generated email. Please do not reply to this email.',
  ].join('\n');
  const itemsHtml = itemRows.map(i => `<tr>
      <td style="padding:10px 12px;border-bottom:1px solid #e5efe9;font-size:14px;color:#17352a">${escHtml(i.name)}${i.pct ? `<div style="color:#0a7a4b;font-size:12px;font-weight:600;margin-top:2px">${i.pct}% Cashback</div>` : ''}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #e5efe9;font-size:14px;color:#17352a;text-align:right;white-space:nowrap">${taka(i.price)}<div style="color:#6b7f76;font-size:12px">Quantity: ${i.qty}</div></td></tr>`).join('');
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#f2f7f4;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:600px;margin:0 auto;padding:24px 16px">
    <div style="background:#07402c;border-radius:16px 16px 0 0;padding:22px 28px">
      <div style="color:#ffffff;font-size:24px;font-weight:800">Ribh<span style="color:#c9a24b">Life</span></div>
      <div style="color:#cfe6da;font-size:12px;margin-top:2px">Profit in Every Step — Shop Smart, Live Better.</div>
    </div>
    <div style="background:#ffffff;border-radius:0 0 16px 16px;padding:28px">
      <h1 style="margin:0 0 6px;font-size:22px;color:#07402c">${escHtml(head.title)}</h1>
      <p style="margin:0 0 4px;font-size:15px;color:#17352a"><strong>Dear ${escHtml(user.full_name)},</strong></p>
      <p style="margin:8px 0 20px;font-size:14px;line-height:1.6;color:#3d554a">${escHtml(head.intro)}</p>
      <a href="${manageUrl}" style="display:inline-block;background:#07402c;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:999px">Manage My Order</a>
      <h2 style="margin:26px 0 8px;font-size:16px;color:#07402c">Delivery Details</h2>
      <div style="background:#f2f7f4;border:1px solid #dcebe2;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.7;color:#17352a">
        <strong>Name:</strong> ${escHtml(o.ship_name)}<br>
        <strong>Address:</strong> ${escHtml(o.ship_address)} (${o.ship_area === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'})<br>
        <strong>Phone:</strong> ${escHtml(o.ship_phone)}<br>
        <strong>Email:</strong> ${escHtml(user.email)}
      </div>
      <p style="margin:18px 0 6px;font-size:13px;color:#6b7f76"><strong style="color:#17352a">Package 1</strong> &nbsp;Sold by: RibhLife Store</p>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e5efe9;border-radius:12px;overflow:hidden">${itemsHtml}</table>
      <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:14px;color:#17352a">
        <tr><td style="padding:4px 0">Subtotal</td><td style="padding:4px 0;text-align:right">${taka(o.subtotal)}</td></tr>
        <tr><td style="padding:4px 0">Shipping fee</td><td style="padding:4px 0;text-align:right">${taka(o.delivery_charge)}</td></tr>
        ${discount > 0 ? `<tr><td style="padding:4px 0">Total Saving</td><td style="padding:4px 0;text-align:right;color:#0a7a4b">(${taka(discount)})</td></tr>` : ''}
        <tr><td style="padding:8px 0;border-top:2px solid #07402c;font-weight:800">Total</td><td style="padding:8px 0;border-top:2px solid #07402c;text-align:right;font-weight:800">${taka(o.total)}</td></tr>
      </table>
      <p style="margin:14px 0 0;font-size:13px;color:#3d554a">Shipping option: <strong>STANDARD</strong><br>Paid by: <strong>${escHtml(PAY_LABEL[o.pay_method] || o.pay_method)}</strong></p>
      <div style="margin-top:26px;background:#fdf6e3;border:1px solid #ecd9a0;border-radius:12px;padding:14px 16px;font-size:13px;color:#5c4a12">
        <strong>NEED HELP? WE ARE HERE FOR YOU.</strong><br>
        <a href="${SITE_URL}/dashboard" style="color:#07402c;font-weight:700">Help Center</a> &nbsp;|&nbsp; Support: ribhlife@gmail.com (Sat–Thu, 10:00 AM – 8:00 PM)
      </div>
      <p style="margin:22px 0 0;font-size:14px;color:#17352a">Yours sincerely,<br><strong>RibhLife</strong></p>
      <p style="margin:18px 0 0;font-size:11px;line-height:1.5;color:#8aa398">Prices and stock availability on RibhLife are provided for information only. This is an automatically generated email — please do not reply to this email.</p>
    </div>
  </div></body></html>`;
  return { subject: head.subject, text, html };
}
function emailCustomerOrder(orderId, kind) {
  if (!mailer) { console.error('customer order email skipped: mailer not configured'); return Promise.resolve(false); }
  try {
    const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    if (!o) return Promise.resolve(false);
    const user = db.prepare('SELECT full_name, email FROM users WHERE id = ?').get(o.user_id);
    if (!user?.email) return Promise.resolve(false);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id);
    const { subject, text, html } = orderEmailContent(o, items, user, kind);
    return mailer.sendMail({ to: user.email, subject, text, html })
      .then(() => true)
      .catch(e => { console.error('customer order email failed', kind, o.code, e.message); return false; });
  } catch (e) { console.error('customer order email error', e.message); return Promise.resolve(false); }
}

/* Offer/gift broadcast (Huzaif 2026-12-20): admin adds an offer
   (active voucher) or gift/offer banner -> Bangla email to every
   active user (publishers included, they are users) + newsletter
   subscribers, deduped by email. Unsubscribe link in every mail
   (users.email_offers_opt_out / subscriber row deleted). A
   (kind, ref_id, email) log row is claimed BEFORE sending, so the
   same offer can never email the same person twice — re-saving or
   re-activating does not re-send. Sends run in the background,
   one by one with a pause, so admin save stays fast and the
   sender is not burst-flagged. */
try { db.exec('ALTER TABLE users ADD COLUMN email_offers_opt_out INTEGER NOT NULL DEFAULT 0'); } catch {}
try { db.exec('ALTER TABLE users ADD COLUMN email_unsub_token TEXT'); } catch {}
try { db.exec(`CREATE TABLE IF NOT EXISTS email_broadcast_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, ref_id INTEGER NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE, status TEXT NOT NULL DEFAULT 'sent',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(kind, ref_id, email))`); } catch {}
/* Subscriber unsubscribe tokens are HMACs keyed by a server secret kept
   in settings (generated once), so knowing someone's email is not enough
   to unsubscribe them. Old deterministic links stop working. */
const unsubSecret = () => {
  let v = getSetting('unsub_hmac_secret', null);
  if (!v) { v = crypto.randomBytes(32).toString('hex'); setSetting('unsub_hmac_secret', v); }
  return v;
};
const subscriberUnsubToken = email =>
  crypto.createHmac('sha256', unsubSecret()).update('unsub:' + String(email).trim().toLowerCase()).digest('hex').slice(0, 48);
const unsubTokenFor = user => {
  if (user.email_unsub_token) return user.email_unsub_token;
  const t = crypto.randomBytes(24).toString('hex');
  db.prepare('UPDATE users SET email_unsub_token=? WHERE id=?').run(t, user.id);
  return t;
};
function broadcastOfferEmail(kind, refId, { title_bn, desc_bn, code, discountLine, expires_at, link, image, cta_bn }) {
  if (!mailer) { console.error('offer broadcast skipped: mailer not configured', kind, refId); return; }
  const offerUrl = link && /^https?:\/\//.test(link) ? link : `${SITE_URL}${link && link.startsWith('/') ? link : '/vouchers'}`;
  const bannerImg = image ? (/^https?:\/\//.test(image) ? image : `${SITE_URL}${image.startsWith('/') ? image : '/' + image}`) : null;
  /* Email header brand (Huzaif 2026-12-20): hosted logo by absolute
     URL + RibhLife name directly beside it (alt text if blocked). */
  const recipients = new Map();
  for (const u of db.prepare(`SELECT id, full_name, email, email_unsub_token FROM users
      WHERE is_active=1 AND role='customer' AND COALESCE(email_offers_opt_out,0)=0 AND email LIKE '%@%'`).all())
    recipients.set(u.email.toLowerCase(), { name: u.full_name, email: u.email, unsub: `${SITE_URL}/api/email/unsubscribe?u=${u.id}&t=${unsubTokenFor(u)}` });
  try {
    for (const s of db.prepare('SELECT email FROM subscribers').all()) {
      const key = String(s.email || '').toLowerCase();
      if (key.includes('@') && !recipients.has(key))
        recipients.set(key, { name: '', email: s.email, unsub: `${SITE_URL}/api/email/unsubscribe?e=${encodeURIComponent(s.email)}&t=${subscriberUnsubToken(s.email)}` });
    }
  } catch {}
  const claim = db.prepare("INSERT OR IGNORE INTO email_broadcast_log(kind, ref_id, email) VALUES(?,?,?)");
  const queue = [...recipients.values()].filter(r => claim.run(kind, refId, r.email).changes > 0);
  if (!queue.length) return;
  console.log(`offer broadcast ${kind}#${refId}: emailing ${queue.length} recipients`);
  (async () => {
    let sent = 0;
    for (const r of queue) {
      const lines = [
        `আসসালামু আলাইকুম${r.name ? ' ' + r.name : ''},`, '',
        'RibhLife-এ নতুন অফার এসেছে!', '',
        title_bn,
        ...(desc_bn ? [desc_bn] : []),
        ...(discountLine ? [discountLine] : []),
        ...(code ? [`Coupon code: ${code}`] : []),
        ...(expires_at ? [`মেয়াদ: ${String(expires_at).slice(0, 10)} পর্যন্ত`] : []),
        '', `অফার দেখুন: ${offerUrl}`, '',
        'ধন্যবাদ, RibhLife — Profit in Every Step', '',
        `এমন অফারের email আর পেতে না চাইলে unsubscribe করুন: ${r.unsub}`,
      ];
      const html = offerEmail({ siteUrl: SITE_URL, name: r.name, title_bn, desc_bn, code, discountLine, expires_at, offerUrl, bannerImg, cta_bn, unsub: r.unsub });
      try {
        await mailer.sendMail({ to: r.email, subject: `নতুন অফার: ${title_bn} — RibhLife`, text: lines.join('\n'), html });
        sent++;
      } catch (e) {
        console.error('offer broadcast failed', kind, refId, r.email, e.message);
        try { db.prepare("UPDATE email_broadcast_log SET status='failed' WHERE kind=? AND ref_id=? AND email=?").run(kind, refId, r.email); } catch {}
      }
      await new Promise(resolve => setTimeout(resolve, 400));
    }
    console.log(`offer broadcast ${kind}#${refId}: sent ${sent}/${queue.length}`);
  })().catch(e => console.error('offer broadcast error', kind, refId, e.message));
}
app.get('/api/email/unsubscribe', (req, res) => {
  let done = false;
  const u = num(req.query.u), t = String(req.query.t || ''), e = String(req.query.e || '').trim().toLowerCase();
  if (u && t) {
    const user = db.prepare('SELECT id, email_unsub_token FROM users WHERE id=?').get(u);
    if (user?.email_unsub_token && user.email_unsub_token === t) {
      db.prepare('UPDATE users SET email_offers_opt_out=1 WHERE id=?').run(u);
      done = true;
    }
  } else if (e && t.length === 48 && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(subscriberUnsubToken(e)))) {
    try { db.prepare('DELETE FROM subscribers WHERE lower(email)=?').run(e); } catch {}
    try { db.prepare('UPDATE users SET email_offers_opt_out=1 WHERE lower(email)=?').run(e); } catch {}
    done = true;
  }
  res.status(done ? 200 : 400).type('html').send(`<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RibhLife</title></head>
<body style="font-family:Arial,sans-serif;background:#f2f7f4;margin:0;padding:40px 16px;text-align:center;color:#17352a">
<h1 style="color:#07402c;font-size:22px">${done ? 'Unsubscribe সম্পন্ন হয়েছে' : 'Linkটি ঠিক নেই'}</h1>
<p>${done ? 'এখন থেকে অফারের email আর পাঠানো হবে না। Order-এর email আগের মতোই যাবে।' : 'অনুগ্রহ করে email-এর unsubscribe link থেকে আবার চেষ্টা করুন।'}</p>
<p><a href="${SITE_URL}" style="color:#07402c;font-weight:700">ribhlife.com</a></p></body></html>`);
});

/* Saved shipping addresses — account panel + checkout (reference form). */
function cleanAddress(body) {
  const b = body || {};
  const a = {
    recipient_name: String(b.recipient_name || '').trim().slice(0, 120),
    phone: String(b.phone || '').trim(),
    region: String(b.region || '').trim().slice(0, 160),
    address: String(b.address || '').trim().slice(0, 400),
    landmark: String(b.landmark || '').trim().slice(0, 200) || null,
    category: b.category === 'office' ? 'office' : 'home',
    is_default_shipping: b.is_default_shipping ? 1 : 0,
    is_default_billing: b.is_default_billing ? 1 : 0,
  };
  if (a.recipient_name.length < 3) return { error: "Enter the recipient's name" };
  if (!validPhone(a.phone)) return { error: 'Enter a valid BD mobile number (01XXXXXXXXX)' };
  if (!a.region) return { error: 'Enter region / city / district' };
  if (!a.address) return { error: 'Enter the address' };
  return { a };
}
function listAddresses(userId) {
  return db.prepare(`SELECT * FROM user_addresses WHERE user_id = ?
    ORDER BY is_default_shipping DESC, is_default_billing DESC, id DESC`).all(userId);
}
function applyAddressDefaults(userId, id, a) {
  if (a.is_default_shipping) db.prepare('UPDATE user_addresses SET is_default_shipping = 0 WHERE user_id = ? AND id != ?').run(userId, id);
  if (a.is_default_billing) db.prepare('UPDATE user_addresses SET is_default_billing = 0 WHERE user_id = ? AND id != ?').run(userId, id);
}
app.get('/api/addresses', requireUser, (req, res) => res.json({ addresses: listAddresses(req.user.id) }));
app.post('/api/addresses', requireUser, (req, res) => {
  const { a, error } = cleanAddress(req.body);
  if (error) return res.status(400).json({ error });
  const count = db.prepare('SELECT COUNT(*) c FROM user_addresses WHERE user_id = ?').get(req.user.id).c;
  if (count >= 20) return res.status(400).json({ error: 'Too many saved addresses (max 20)' });
  if (count === 0) { a.is_default_shipping = 1; a.is_default_billing = 1; }
  const r = db.prepare(`INSERT INTO user_addresses(user_id,recipient_name,phone,region,address,landmark,category,is_default_shipping,is_default_billing)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(req.user.id, a.recipient_name, a.phone, a.region, a.address, a.landmark, a.category, a.is_default_shipping, a.is_default_billing);
  applyAddressDefaults(req.user.id, r.lastInsertRowid, a);
  res.json({ ok: true, addresses: listAddresses(req.user.id) });
});
app.put('/api/addresses/:id', requireUser, (req, res) => {
  const row = db.prepare('SELECT * FROM user_addresses WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!row) return res.status(404).json({ error: 'Address not found' });
  const { a, error } = cleanAddress(req.body);
  if (error) return res.status(400).json({ error });
  db.prepare(`UPDATE user_addresses SET recipient_name=?,phone=?,region=?,address=?,landmark=?,category=?,
    is_default_shipping=?,is_default_billing=?,updated_at=datetime('now') WHERE id=? AND user_id=?`)
    .run(a.recipient_name, a.phone, a.region, a.address, a.landmark, a.category, a.is_default_shipping, a.is_default_billing, row.id, req.user.id);
  applyAddressDefaults(req.user.id, row.id, a);
  res.json({ ok: true, addresses: listAddresses(req.user.id) });
});
app.delete('/api/addresses/:id', requireUser, (req, res) => {
  const r = db.prepare('DELETE FROM user_addresses WHERE id = ? AND user_id = ?').run(num(req.params.id), req.user.id);
  if (!r.changes) return res.status(404).json({ error: 'Address not found' });
  res.json({ ok: true, addresses: listAddresses(req.user.id) });
});

app.post('/api/checkout', requireUser, async (req, res) => { // account required to order (Huzaif 2026-12-27, Daraz-style)
  const { items, ship, pay_method, trx_id, pay_number, customer_note, voucher_code } = req.body || {};
  if (!Array.isArray(items) || !items.length || items.length>50) return res.status(400).json({ error: 'Your cart is empty' });
  if (!ship || !ship.name || !ship.phone || !ship.address) return res.status(400).json({ error: 'Delivery information is required' });
  if (!validPhone(ship.phone)) return res.status(400).json({ error: 'Invalid delivery phone number' });
  if (!['dhaka', 'outside'].includes(ship.area)) return res.status(400).json({ error: 'Select delivery area' });
  if (!['bkash', 'cod'].includes(pay_method)) return res.status(400).json({ error: 'Select a payment method' });
  const advanceDue = num(getSetting(ship.area === 'dhaka' ? 'delivery_dhaka' : 'delivery_outside', 0), 0);
  // Daraz-like: no TrxID/pay-from typed at checkout. Buyer orders first,
  // then pays with Reference=order code; SMS auto-match confirms, and the
  // waiting screen keeps a small TrxID backup for manual fallback.

  const resolved = [];
  for (const it of items) {
    const p = db.prepare("SELECT * FROM products WHERE id = ? AND product_type='direct' AND status='active'").get(num(it.productId));
    if (!p) return res.status(400).json({ error: 'A product in your cart is no longer available' });
    const qty = Math.max(1, Math.min(20, Math.floor(num(it.qty, 1))));
    if (p.stock < qty) return res.status(400).json({ error: `Insufficient stock for ${p.name_en}` });
    /* Variant must be a real option; Size is mandatory when offered. */
    const pVariants = parseVariants(p);
    if (Array.isArray(pVariants) && pVariants.length) {
      const chosen = (it.variant && typeof it.variant === 'object') ? it.variant : {};
      for (const v of pVariants) {
        const val = chosen[v.name];
        if (val !== undefined && val !== '' && !(v.options || []).includes(val))
          return res.status(400).json({ error: `Invalid ${v.name} for ${p.name_en}` });
        if (String(v.name).toLowerCase() === 'size' && !val)
          return res.status(400).json({ error: `Select a size for ${p.name_en}` });
      }
    }
    resolved.push({ p, qty, variant: it.variant ? JSON.stringify(it.variant) : null });
  }
  { const agg={}; for(const r of resolved){agg[r.p.id]=(agg[r.p.id]||0)+r.qty; if(agg[r.p.id]>r.p.stock) return res.status(400).json({error:`Insufficient stock for ${r.p.name_en}`});} }
  const subtotal = resolved.reduce((s, r) => s + r.p.price * r.qty, 0);
  let discount = 0;
  let voucherUsed = null;
  if (voucher_code) {
    const code = String(voucher_code).toUpperCase().trim();
    const v = db.prepare('SELECT * FROM vouchers WHERE code = ? AND active = 1').get(code);
    if (!v) return res.status(400).json({ error: `Voucher code "${code}" does not exist.` });
    if (voucherIsExpired(v)) {
      return res.status(400).json({ error: `Voucher "${code}" expired on ${String(v.expires_at).slice(0, 10)}.` });
    }
    if (num(v.min_spend, 0) > 0 && subtotal < num(v.min_spend, 0)) {
      return res.status(400).json({ error: `Voucher "${code}" needs a minimum order of ৳${num(v.min_spend, 0)}. Your subtotal is ৳${subtotal}.` });
    }
    discount = voucherDiscountFor(v, subtotal);
    if (discount <= 0) return res.status(400).json({ error: `Voucher "${code}" gives no discount on this order.` });
    voucherUsed = v.code;
  }
  const delivery = num(getSetting(ship.area === 'dhaka' ? 'delivery_dhaka' : 'delivery_outside', 0), 0);
  const total = Math.round((subtotal - discount + delivery) * 100) / 100;
  const advance = pay_method === 'cod' ? 0 : delivery;

  // Preserve any publisher attribution the client sent (tracking link /
  // coupon / clickref) inside the payment session so it survives until
  // the real order is created after payment.
  const attribution = {};
  for (const k of ['reseller_code','click_id','sub_id','clickref','coupon','coupon_discount','markup','source']) {
    const v = req.body?.[k] ?? req.body?.attribution?.[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') attribution[k] = String(v).slice(0, 120);
  }
  const attrCookie = String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('rl_attr='));
  if (attrCookie && !attribution.reseller_code) attribution.rl_attr = decodeURIComponent(attrCookie.slice('rl_attr='.length)).slice(0, 200);
  /* Manual publisher approval: pending/rejected/suspended publishers get
     no order attribution (direct checkout included). */
  try {
    const attrCode = attribution.reseller_code || attribution.coupon
      || String(attribution.rl_attr || '').split('.')[0];
    if (attrCode) {
      const rp = db.prepare('SELECT status FROM reseller_profiles WHERE code=? COLLATE NOCASE').get(String(attrCode).trim());
      if (!rp || rp.status !== 'active')
        for (const k of Object.keys(attribution)) delete attribution[k];
    }
  } catch { for (const k of Object.keys(attribution)) delete attribution[k]; }
  /* Featured homepage slot marker (measurement only): from the click
     cookie or client body; survives the payment session payload and
     never changes price/commission. Added after the publisher wipe
     above so a bad publisher code cannot erase it. */
  const featuredSlotId = num(req.body?.featured_slot_id)
    || num(parseCookies(req).rl_feat);
  if (featuredSlotId) attribution.featured_slot_id = String(Math.floor(featuredSlotId));
  const placementBookingId = num(req.body?.placement_booking_id)
    || num(parseCookies(req).rl_place);
  if (placementBookingId) attribution.placement_booking_id = String(Math.floor(placementBookingId));

  if (pay_method === 'bkash' && advance > 0) {
    // PAYMENT-FIRST: no order, no stock held. Only a temporary payment
    // session/code. The real confirmed order is created by
    // matchPaymentSession when the advance SMS arrives.
    let code;
    do { code = 'PAY' + String(crypto.randomInt(100000, 1000000)); }
    while (db.prepare('SELECT 1 FROM payment_sessions WHERE code=?').get(code));
    const payload = {
      items: resolved.map(r => ({ productId: r.p.id, qty: r.qty, variant: r.variant, price: r.p.price,
        name_en: r.p.name_en, name_bn: r.p.name_bn, cashback_each: CUSTOMER_CASHBACK_ENABLED ? r.p.cashback : 0 })),
      ship: { name: ship.name, phone: ship.phone, address: ship.address, area: ship.area },
      subtotal, discount, delivery, total, advance, voucher_used: voucherUsed,
      customer_note: customer_note ? String(customer_note).slice(0, 500) : null,
      attribution,
    };
    db.prepare(`INSERT INTO payment_sessions(code,user_id,phone,method,amount,payload,status,expires_at)
      VALUES(?,?,?,?,?,?, 'pending', datetime('now','+24 hours'))`)
      .run(code, req.user?.id ?? null, ship.phone, 'bkash', advance, JSON.stringify(payload));
    // SMS may already be stored (sender-number match): try right away.
    let paid = null;
    if (smsAutoEnabled()) {
      const evs = db.prepare("SELECT * FROM sms_events WHERE status='unmatched' AND method='bkash' AND created_at >= datetime('now','-1 day') ORDER BY id DESC LIMIT 20").all();
      for (const ev of evs) { const r = matchSmsEvent(ev); if (r?.payment_code === code) { paid = r; break; } }
    }
    if (paid?.ok) return res.json({ ok: true, payment_session: true, payment_code: code, order_code: paid.order_code, status: 'confirmed', voucher_used: voucherUsed, advance, pay_method });
    return res.json({ ok: true, payment_session: true, payment_code: code, order_code: null, status: 'awaiting_payment', voucher_used: voucherUsed, advance, pay_method, expires_in_hours: 24 });
  }

  // COD: order is created immediately, confirmed.
  const status = 'confirmed';
  const place = db.transaction(() => {
    const code = makeOrderCode();
    const o = db.prepare(`INSERT INTO orders(code,user_id,status,subtotal,delivery_charge,total,advance_amount,pay_method,trx_id,pay_number,ship_name,ship_phone,ship_address,ship_area,customer_note,admin_note)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, req.user?.id ?? null, status, subtotal, delivery, total, 0, pay_method,
      null, pay_number || req.user?.pay_number || ship.phone, ship.name, ship.phone, ship.address, ship.area,
      customer_note ? String(customer_note).slice(0, 500) : null,
      Object.keys(attribution).length ? 'Attribution: ' + Object.entries(attribution).map(([k, v]) => `${k}=${v}`).join(', ').slice(0, 400) : null);
    for (const r of resolved) {
      db.prepare('INSERT INTO order_items(order_id,product_id,name_en,name_bn,price,qty,cashback_each,variant) VALUES(?,?,?,?,?,?,?,?)')
        .run(o.lastInsertRowid, r.p.id, r.p.name_en, r.p.name_bn, r.p.price, r.qty, CUSTOMER_CASHBACK_ENABLED ? r.p.cashback : 0, r.variant);
      db.prepare('UPDATE products SET stock = stock - ?, sold = sold + ? WHERE id = ?').run(r.qty, r.qty, r.p.id);
    }
    db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'verified')")
      .run(o.lastInsertRowid, 'cod', 0, null);
    if (req.user) notify(req.user.id, 'Order received', 'অর্ডার গৃহীত',
      `Order ${code} has been created.`, `অর্ডার ${code} তৈরি হয়েছে।`, `/dashboard/orders/${code}`, { email: false });
    notifyAdmins(`New order ${code}`, `নতুন অর্ডার ${code}`,
      `${ship.name} ordered ${resolved.length} item${resolved.length > 1 ? 's' : ''} — total ৳${total}.`,
      `${ship.name} ${resolved.length}টি পণ্য অর্ডার করেছেন — মোট ৳${total}।`,
      `/admin/orders?order=${o.lastInsertRowid}`);
    return { code, id: o.lastInsertRowid };
  });
  const result = place();
  recordFeaturedOrder({ slotId: featuredSlotId, orderType: 'direct',
    orderId: Number(result.id), orderCode: result.code,
    productIds: resolved.map(r => r.p.id) });
  recordPlacementOrder({ bookingId: placementBookingId, orderType: 'direct',
    orderId: Number(result.id), orderCode: result.code,
    productIds: resolved.map(r => r.p.id) });
  emailAdminsNewOrder({ code: result.code, ship, total, pay_method, items: resolved.map(r => ({ name: r.p.name_en, qty: r.qty, price: r.p.price })) });
  emailCustomerOrder(result.id, 'confirmed');
  res.json({ ok: true, order_code: result.code, status, voucher_used: voucherUsed, advance, pay_method });
});


/* SMS webhook: forwarder app on Huzaif's phone. Secret header required
   (timing-safe hash compare); accepts JSON {sender,message}, form fields,
   or plain-text body with ?from=. Stores every parsed payment SMS, then
   tries to match+confirm. Retries are safe (unique method+TrxID). */
app.post('/api/webhooks/sms-payment', express.text({ type: '*/*', limit: '64kb' }), (req, res) => {
  const hash = smsSecretHash();
  if (!hash) return res.status(503).json({ ok: false, error: 'SMS auto-verify not set up' });
  const given = String(req.headers['x-sms-secret'] || req.headers['x-webhook-secret'] || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '') || '');
  const givenHash = crypto.createHash('sha256').update(given).digest('hex');
  const a = Buffer.from(givenHash), b = Buffer.from(hash);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ ok: false });
  let sender = req.query.from || req.query.sender || '', message = '';
  if (req.body && typeof req.body === 'object') { sender = req.body.sender || req.body.from || sender; message = req.body.message || req.body.msg || req.body.text || req.body.body || ''; }
  const raw = typeof req.body === 'string' ? req.body : '';
  try { if (raw) { const j = JSON.parse(raw); sender = j.sender || j.from || sender; message = j.message || j.msg || j.text || j.body || message; } }
  catch { const f = new URLSearchParams(raw); if (f.get('message') || f.get('text')) { sender = f.get('sender') || f.get('from') || sender; message = f.get('message') || f.get('text'); } else if (raw) message = raw; }
  const parsed = parsePaymentSms(sender, message);
  if (!parsed) return res.json({ ok: true, ignored: true });
  let ev = db.prepare('SELECT * FROM sms_events WHERE method=? AND trx_id=?').get(parsed.method, parsed.trx_id);
  if (!ev) {
    const info = db.prepare(`INSERT INTO sms_events(method,trx_id,amount,sender_number,reference,balance,raw_sender,raw_message)
      VALUES(?,?,?,?,?,?,?,?)`).run(parsed.method, parsed.trx_id, parsed.amount, parsed.sender_number,
      parsed.reference, parsed.balance, String(sender).slice(0, 60), String(message).slice(0, 1000));
    ev = db.prepare('SELECT * FROM sms_events WHERE id=?').get(info.lastInsertRowid);
  }
  const r = matchSmsEvent(ev);
  return res.json({ ok: true, matched: !!r.ok, order_code: r.order_code || null });
});
/* Payment-first waiting screen: poll a payment session by code + phone.
   Optional TrxID lets us match a stored SMS immediately. Returns the
   real order_code only after payment created the order. */
app.post('/api/payment-sessions/:code/verify-sms', (req, res) => {
  const row = db.prepare('SELECT * FROM payment_sessions WHERE code=?').get(String(req.params.code || '').toUpperCase());
  const phoneOk = row && normPhone(req.body?.phone) && normPhone(req.body?.phone) === normPhone(row.phone);
  const sess = row && ((req.user && row.user_id === req.user.id) || phoneOk) ? row : null;
  if (!sess) return res.status(404).json({ error: 'Payment session not found' });
  if (sess.status === 'pending' && sess.expires_at <= new Date().toISOString().slice(0, 19).replace('T', ' ')) {
    db.prepare("UPDATE payment_sessions SET status='expired', updated_at=datetime('now') WHERE id=? AND status='pending'").run(sess.id);
    sess.status = 'expired';
  }
  if (sess.status === 'pending') {
    const trx = String(req.body?.trx_id || '').trim().toUpperCase();
    if (trx) db.prepare('UPDATE payment_sessions SET trx_id=? WHERE id=? AND (trx_id IS NULL OR trx_id=?)').run(trx, sess.id, trx);
    const evs = db.prepare("SELECT * FROM sms_events WHERE status='unmatched' AND method='bkash' AND created_at >= datetime('now','-3 days') ORDER BY id DESC LIMIT 30").all();
    for (const ev of evs) { const r = matchSmsEvent(ev); if (r?.payment_code === sess.code) break; }
  }
  const fresh = db.prepare('SELECT * FROM payment_sessions WHERE id=?').get(sess.id);
  const order = fresh.order_id ? db.prepare('SELECT code, status FROM orders WHERE id=?').get(fresh.order_id) : null;
  const status = fresh.status === 'paid' ? 'confirmed'
    : fresh.status === 'pending' ? 'awaiting_payment'
    : fresh.status; // expired | paid_needs_review
  return res.json({ ok: status === 'confirmed', status, payment_code: fresh.code,
    order_code: order?.code || null, sms_auto_enabled: smsAutoEnabled() });
});
/* Buyer waiting screen: poll status; optional TrxID lets us match a
   stored SMS immediately. Owner-only. */
app.post('/api/orders/:code/verify-sms', (req, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE code=?').get(req.params.code);
  const phoneOk = row && normPhone(req.body?.phone) && normPhone(req.body?.phone) === normPhone(row.ship_phone);
  const o = row && ((req.user && row.user_id === req.user.id) || phoneOk) ? row : null;
  if (!o) return res.status(404).json({ error: 'Order not found' });
  if (o.status === 'payment_verification' || o.status === 'pending_payment') {
    const trx = String(req.body?.trx_id || '').trim().toUpperCase();
    if (trx) db.prepare('UPDATE orders SET trx_id=? WHERE id=? AND (trx_id IS NULL OR trx_id=?)').run(trx, o.id, trx);
    const evs = db.prepare("SELECT * FROM sms_events WHERE status='unmatched' AND method=? AND created_at >= datetime('now','-3 days') ORDER BY id DESC LIMIT 30").all(o.pay_method);
    for (const ev of evs) { const r = matchSmsEvent(ev); if (r.ok && r.order_code === o.code) break; }
  }
  const fresh = db.prepare('SELECT status FROM orders WHERE id=?').get(o.id);
  return res.json({ ok: fresh.status === 'confirmed', status: fresh.status, sms_auto_enabled: smsAutoEnabled() });
});
/* Owner-only: status + generate/rotate the forwarder secret (raw shown
   once; only its hash is stored; never in audit log). */
app.get('/api/admin/sms-verify', requireOwner, (_req, res) => {
  const last = db.prepare('SELECT method,amount,status,created_at FROM sms_events ORDER BY id DESC LIMIT 1').get();
  res.json({ enabled: smsAutoEnabled(), endpoint: 'https://ribhlife.com/api/webhooks/sms-payment',
    unmatched: db.prepare("SELECT COUNT(*) c FROM sms_events WHERE status='unmatched'").get().c, last: last || null });
});
app.post('/api/admin/sms-verify/rotate', requireOwner, (req, res) => {
  const secret = crypto.randomBytes(24).toString('hex');
  setSetting('sms_webhook_secret_hash', crypto.createHash('sha256').update(secret).digest('hex'));
  audit(req.user.id, 'sms_verify.rotate', 'settings', null, { rotated: true });
  res.json({ ok: true, secret, endpoint: 'https://ribhlife.com/api/webhooks/sms-payment' });
});

const ORDER_STATUSES = ['pending_payment', 'payment_verification', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled'];

app.get('/api/orders', requireUser, (req, res) => {
  const rows = db.prepare(`SELECT o.*, (SELECT SUM(qty) FROM order_items WHERE order_id = o.id) items_count,
    (SELECT COALESCE(SUM(qty * cashback_each), 0) FROM order_items WHERE order_id = o.id) cashback_total
    FROM orders o WHERE o.user_id = ? ORDER BY o.created_at DESC`).all(req.user.id);
  // Attach the cashback state so the customer can see exactly where their money is.
  const wtx = db.prepare("SELECT source_id, amount, status FROM wallet_transactions WHERE user_id = ? AND source_type = 'direct'").all(req.user.id);
  const byOrder = new Map(wtx.map(w => [w.source_id, w]));
  const days = num(getSetting('return_period_days', 7), 7);
  const direct = rows.map(o => { const {admin_note,supplier_id,supplier_order_ref,pay_number,trx_id,sender_number,...safe}=o; return { ...safe, cashback_state: cashbackStateFor(o, byOrder.get(o.id), days) }; });
  let resellerRows = [];
  try { resellerRows = db.prepare('SELECT * FROM reseller_orders WHERE customer_user_id=? ORDER BY created_at DESC').all(req.user.id)
    .map(o => ({ id: 'r'+o.id, code: o.code, status: o.status, total: o.total, items_count: o.qty, cashback_total: o.customer_cashback, created_at: o.created_at, reseller_order: true,
      cashback_state: o.customer_cashback > 0 ? { stage: o.status==='delivered' ? 'pending' : 'awaiting_delivery', amount: o.customer_cashback, note_en: 'Cashback pending 7 days after delivery.', note_bn: 'Delivery-র ৭ দিন পর cashback confirmed হবে।' } : null })); } catch {}
  res.json([...direct, ...resellerRows].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))));
});

/**
 * Maps an order + its wallet entry onto the three customer-facing stages:
 *   awaiting_delivery -> delivered (pending, inside return window) -> available
 * Returns null when the order can never earn cashback (cancelled, or no cashback set).
 */
function cashbackStateFor(order, walletTx, returnDays) {
  if (!order) return null;
  if (['cancelled', 'refunded'].includes(order.status)) {
    return { stage: 'cancelled', amount: 0, note_en: 'Cancelled orders earn no cashback.', note_bn: 'বাতিল অর্ডারে ক্যাশব্যাক হয় না।' };
  }
  /* Orders with no cashback attached at all (e.g. a book-request order
     quoted with no margin, whose cashback is 0) can never earn cashback —
     show no tracker rather than a note that implies cashback will start
     after delivery. cashback_total is only present on rows that selected
     it; when it is absent the old behaviour is kept. */
  const total = order.cashback_total === undefined ? null : num(order.cashback_total, 0);
  if (total !== null && total <= 0 && !walletTx) return null;
  const amount = walletTx ? num(walletTx.amount, 0) : 0;
  if (order.status !== 'delivered') {
    return {
      stage: 'awaiting_delivery', amount,
      eligible_at: null,
      note_en: 'Cashback starts only after this order is delivered.',
      note_bn: 'এই অর্ডার ডেলিভারি হওয়ার পরেই ক্যাশব্যাক শুরু হয়।'
    };
  }
  const eligible = order.delivered_at ? addDays(order.delivered_at, returnDays) : null;
  if (walletTx && walletTx.status === 'confirmed') {
    return { stage: 'available', amount, eligible_at: eligible, note_en: 'Confirmed — available in your wallet.', note_bn: 'নিশ্চিত — আপনার ওয়ালেটে উপলব্ধ।' };
  }
  if (walletTx && walletTx.status === 'pending') {
    return {
      stage: 'return_window', amount, eligible_at: eligible,
      note_en: `Pending until the ${returnDays}-day return window ends${eligible ? ` on ${String(eligible).slice(0, 10)}` : ''}.`,
      note_bn: `${returnDays} দিনের রিটার্ন সময় শেষ হলে নিশ্চিত হবে${eligible ? ` (${String(eligible).slice(0, 10)})` : ''}।`
    };
  }
  return {
    stage: 'awaiting_delivery', amount: 0, eligible_at: eligible,
    note_en: 'Delivery recorded — cashback will appear once the return window starts.',
    note_bn: 'ডেলিভারি রেকর্ড হয়েছে — রিটার্ন সময় শুরু হলে ক্যাশব্যাক দেখা যাবে।'
  };
}

function addDays(iso, days) {
  try {
    const d = new Date(String(iso).replace(' ', 'T') + (String(iso).includes('Z') ? '' : 'Z'));
    if (isNaN(d.getTime())) return null;
    d.setUTCDate(d.getUTCDate() + Number(days || 0));
    return d.toISOString().replace('T', ' ').slice(0, 19);
  } catch { return null; }
}
app.get('/api/orders/:code', requireUser, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE code = ? AND user_id = ?').get(req.params.code, req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  o.items = db.prepare('SELECT oi.*, p.slug, p.images FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?').all(o.id);
  o.items = o.items.map(i => ({ ...i, images: parseImages(i) }));
  o.payments = db.prepare('SELECT method,amount,trx_id,status,verified_at,created_at FROM payments WHERE order_id = ?').all(o.id);
  const cb = db.prepare("SELECT amount,status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, req.user.id) || null;
  o.cashback = cb;
  o.cashback_total = o.items.reduce((s, i) => s + num(i.cashback_each, 0) * num(i.qty, 0), 0);
  o.cashback_state = cashbackStateFor(o, cb, num(getSetting('return_period_days', 7), 7));
  delete o.admin_note; delete o.supplier_id; delete o.supplier_order_ref; delete o.pay_number; delete o.sender_number;
  res.json(o);
});


/* Customer cancels their own order (before it ships). Restores stock,
   cancels/reverses pending cashback, syncs book requests, notifies
   admins and emails the customer the cancellation mail. */
const CUSTOMER_CANCELLABLE = ['pending_payment', 'payment_verification', 'confirmed', 'processing'];
app.post('/api/orders/:code/cancel', requireUser, (req, res) => {
  const o = db.prepare('SELECT * FROM orders WHERE code = ? AND user_id = ?').get(req.params.code, req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  if (!CUSTOMER_CANCELLABLE.includes(o.status))
    return res.status(400).json({ error: 'This order can no longer be cancelled online. Please contact support.' });
  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  let done = false;
  const run = db.transaction(() => {
    const fresh = db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id);
    if (!CUSTOMER_CANCELLABLE.includes(fresh.status)) return;
    const note = `Customer cancelled${reason ? ': ' + reason : ''}`;
    db.prepare(`UPDATE orders SET status='cancelled',
      admin_note=CASE WHEN admin_note IS NULL OR admin_note='' THEN ? ELSE admin_note || ' | ' || ? END,
      updated_at=datetime('now') WHERE id=?`).run(note, note, o.id);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
    for (const it of items) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(it.qty, it.product_id);
    const pend = db.prepare("SELECT status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, o.user_id);
    if (pend) walletSetStatus('direct', o.id, o.user_id, pend.status === 'confirmed' ? 'reversed' : 'cancelled');
    const br = db.prepare('SELECT id, status FROM book_requests WHERE order_id = ?').get(o.id);
    if (br && br.status === 'ordered') {
      db.prepare("UPDATE book_requests SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(br.id);
      bookRequestEvent(br.id, req.user.id, 'customer', 'ordered', 'confirmed', `Order ${o.code} cancelled by customer — can order again`);
    }
    done = true;
  });
  run();
  if (!done) return res.status(400).json({ error: 'This order can no longer be cancelled online. Please contact support.' });
  notify(o.user_id, 'Order cancelled', 'অর্ডার বাতিল', `Order ${o.code} has been cancelled. Cashback for this order is not payable.`, `অর্ডার ${o.code} বাতিল হয়েছে। এই অর্ডারের ক্যাশব্যাক প্রযোজ্য নয়।`, `/dashboard/orders/${o.code}`, { email: false });
  notifyAdmins(`Order cancelled by customer ${o.code}`, `কাস্টমার অর্ডার বাতিল করেছেন ${o.code}`,
    `Customer cancelled order ${o.code}${reason ? ' — ' + reason : ''}. Stock restored.`,
    `কাস্টমার অর্ডার ${o.code} বাতিল করেছেন${reason ? ' — ' + reason : ''}। স্টক ফেরত গেছে।`, '/admin/orders');
  audit(req.user.id, 'order.cancel.customer', 'order', o.id, { from: o.status, reason: reason || null });
  emailCustomerOrder(o.id, 'cancelled');
  res.json({ ok: true, status: 'cancelled', advance_amount: o.advance_amount || 0 });
});

/* ================================================================== */
/* CUSTOMER — WALLET / REFERRAL / WITHDRAWALS                          */
/* ================================================================== */
app.get('/api/wallet', requireUser, (req, res) => {
  settle();
  const summary = walletSummary(req.user.id);
  const txns = db.prepare(`SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`).all(req.user.id);
  // enrich with source info (own records only)
  const enriched = txns.map(t => {
    let source = null;
    if (t.source_type === 'direct' || t.source_type === 'referral') {
      const o = db.prepare('SELECT code FROM orders WHERE id = ?').get(t.source_id);
      if (o && t.source_type === 'direct') source = { type: 'order', code: o.code };
      if (t.source_type === 'referral') {
        const rw = db.prepare('SELECT order_id FROM referral_rewards WHERE id = ?').get(t.source_id);
        const ro = rw ? db.prepare('SELECT code FROM orders WHERE id = ?').get(rw.order_id) : null;
        source = { type: 'referral', order: ro?.code || null };
      }
    }
    if (t.source_type === 'affiliate') {
      const s = db.prepare('SELECT daraz_order_id FROM daraz_order_submissions WHERE id = ?').get(t.source_id);
      source = { type: 'daraz_order', daraz_order_id: s?.daraz_order_id || null };
    }
    if (t.source_type === 'withdrawal') {
      const w = db.prepare('SELECT method, pay_number, status FROM withdrawal_requests WHERE id = ?').get(t.source_id);
      source = w ? { type: 'withdrawal', ...w } : null;
    }
    return { ...t, source };
  });
  res.json({ summary, transactions: enriched });
});

/* ================================================================== */
/* CUSTOMER — BOOK REQUESTS                                            */
/* A book that is not listed: the customer requests it, the admin      */
/* checks the bookstores and quotes a price, the customer               */
/* confirms, and the request becomes a normal direct order. No price,  */
/* delivery date or cashback is ever promised before the admin quotes. */
/* ================================================================== */
function bookRequestEvent(requestId, actorId, actorRole, prev, next, note) {
  db.prepare('INSERT INTO book_request_events(request_id,actor_id,actor_role,previous_status,new_status,note) VALUES(?,?,?,?,?,?)')
    .run(requestId, actorId || null, actorRole || null, prev || null, next, note || null);
}
function publicBookRequest(r) {
  return {
    id: r.id, title: r.title, author: r.author, publisher: r.publisher, edition: r.edition,
    phone: r.phone, notes: r.notes,
    ship_name: r.ship_name, ship_address: r.ship_address, ship_area: r.ship_area,
    status: r.status, quoted_price: r.quoted_price, store_name: r.store_name,
    delivery_estimate: r.delivery_estimate, admin_note: r.admin_note,
    /* cashback_amount is customer-visible; buy_cost is admin-only and is
       NEVER included here (profit privacy). */
    cashback_amount: CUSTOMER_CASHBACK_ENABLED ? (r.cashback_amount ?? 0) : 0,
    order_id: r.order_id, order_code: r.order_code,
    created_at: r.created_at, updated_at: r.updated_at
  };
}

/* Create a normal direct order from a CONFIRMED book request.
   Mirrors /api/checkout exactly: delivery charge from settings by area,
   advance delivery charge for bKash, COD confirmed immediately.
   The book is not a catalogue product, so a hidden direct product is
   created for it. Its cashback is the amount computed at quote time:
   40% of (quoted price − buy cost), rounded to whole taka — so the order
   earns cashback through the normal path (pending on delivery, confirmed
   after the 7-day return period) exactly like any direct order. The
   product is reused if the request was ordered before (e.g. the first
   order was cancelled and its stock was restored). */
function createOrderFromBookRequest(r, actorUser, ship, pay_method, trx_id, pay_number) {
  if (r.status !== 'confirmed') throw Object.assign(new Error('Only a confirmed request can be turned into an order'), { http: 400 });
  if (!ship || !ship.name || !ship.phone || !ship.address) throw Object.assign(new Error('Delivery information is required'), { http: 400 });
  if (!validPhone(ship.phone)) throw Object.assign(new Error('Invalid delivery phone number'), { http: 400 });
  if (!['dhaka', 'outside'].includes(ship.area)) throw Object.assign(new Error('Select delivery area'), { http: 400 });
  if (!['bkash', 'cod'].includes(pay_method)) throw Object.assign(new Error('Select a payment method'), { http: 400 });
  if (pay_method === 'bkash' && !trx_id) throw Object.assign(new Error('Enter the advance payment transaction ID'), { http: 400 });
  const price = num(r.quoted_price, 0);
  if (!(price > 0)) throw Object.assign(new Error('This request has no quoted price yet'), { http: 400 });

  const run = db.transaction(() => {
    // Re-check status inside the transaction so two confirms cannot double-order.
    const fresh = db.prepare('SELECT * FROM book_requests WHERE id = ?').get(r.id);
    if (!fresh || fresh.status !== 'confirmed') throw Object.assign(new Error('This request is no longer confirmed'), { http: 400 });

    let productId = fresh.product_id;
    const cb = Math.max(0, Math.round(num(fresh.cashback_amount, 0)));
    if (productId) {
      const p = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
      if (!p || p.stock < 1) throw Object.assign(new Error('The book for this request is no longer available'), { http: 400 });
      // Keep the hidden product's cashback in sync with the current quote.
      db.prepare('UPDATE products SET cashback = ? WHERE id = ?').run(cb, productId);
    } else {
      const cat = db.prepare("SELECT id FROM categories WHERE slug = 'books'").get();
      const slug = `book-request-${fresh.id}-${crypto.randomBytes(3).toString('hex')}`;
      const desc = `Book requested by a customer. Author: ${fresh.author}.${fresh.store_name ? ` Found at: ${fresh.store_name}.` : ''}`;
      const info = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,price,stock,cashback,variants,status,rating,sold,featured)
        VALUES(?,?,?,?,?,?,?,'[]',?,1,?,'[]','hidden',4.5,0,0)`)
        .run(slug, 'direct', fresh.title, fresh.title, desc, desc, cat ? cat.id : null, price, cb);
      productId = info.lastInsertRowid;
    }

    const delivery = num(getSetting(ship.area === 'dhaka' ? 'delivery_dhaka' : 'delivery_outside', 0), 0);
    const includedDelivery = delivery === 0 ? 80 : 0;
    const subtotal = price + includedDelivery;
    const total = Math.round((subtotal + delivery) * 100) / 100;
    const advance = pay_method === 'cod' ? 0 : delivery;
    const status = advance > 0 ? 'payment_verification' : 'confirmed';
    const code = makeOrderCode();
    const o = db.prepare(`INSERT INTO orders(code,user_id,status,subtotal,delivery_charge,total,advance_amount,pay_method,trx_id,pay_number,ship_name,ship_phone,ship_address,ship_area,customer_note)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, fresh.user_id, status, subtotal, delivery, total, advance, pay_method,
      trx_id ? String(trx_id).trim() : null, pay_number || null, ship.name, ship.phone, ship.address, ship.area,
      `Book request #${fresh.id}: ${fresh.title} by ${fresh.author}`);
    db.prepare('INSERT INTO order_items(order_id,product_id,name_en,name_bn,price,qty,cashback_each,variant) VALUES(?,?,?,?,?,1,?,NULL)')
      .run(o.lastInsertRowid, productId, fresh.title, fresh.title, subtotal, cb);
    db.prepare('UPDATE products SET stock = stock - 1, sold = sold + 1 WHERE id = ?').run(productId);
    if (advance > 0) {
      db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'pending')")
        .run(o.lastInsertRowid, pay_method, advance, String(trx_id).trim());
    } else {
      db.prepare("INSERT INTO payments(order_id,method,amount,trx_id,status) VALUES(?,?,?,?, 'verified')")
        .run(o.lastInsertRowid, 'cod', 0, null);
    }
    db.prepare("UPDATE book_requests SET status='ordered', order_id=?, order_code=?, product_id=?, updated_at=datetime('now') WHERE id=?")
      .run(o.lastInsertRowid, code, productId, fresh.id);
    bookRequestEvent(fresh.id, actorUser.id, actorUser.role, 'confirmed', 'ordered', `Order ${code} created`);
    notify(fresh.user_id, 'Book order placed', 'বইয়ের অর্ডার হয়েছে',
      `Order ${code} for "${fresh.title}" has been created${pay_method !== 'cod' ? ' and is awaiting payment verification' : ''}.`,
      `“${fresh.title}” বইয়ের অর্ডার ${code} তৈরি হয়েছে${pay_method !== 'cod' ? ' এবং পেমেন্ট যাচাইয়ের অপেক্ষায় আছে' : ''}।`, `/dashboard/orders/${code}`, { email: false });
    notifyAdmins(`New book order ${code}`, `নতুন বইয়ের অর্ডার ${code}`,
      `${ship.name} ordered "${fresh.title}" — total ৳${total}.`,
      `${ship.name} “${fresh.title}” বইটি অর্ডার করেছেন — মোট ৳${total}।`,
      `/admin/orders?order=${o.lastInsertRowid}`);
    return { code, status, id: o.lastInsertRowid };
  });
  const result = run();
  emailCustomerOrder(result.id, result.status === 'confirmed' ? 'confirmed' : 'processing');
  return result;
}

app.post('/api/book-requests', requireUser, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const author = String(b.author || '').trim();
  const phone = String(b.phone || '').trim();
  if (title.length < 2 || title.length > 200) return res.status(400).json({ error: 'Enter the book title' });
  if (author.length < 2 || author.length > 200) return res.status(400).json({ error: 'Enter the author name' });
  if (!validPhone(phone)) return res.status(400).json({ error: 'Enter a valid BD mobile number (01XXXXXXXXX)' });
  const publisher = String(b.publisher || '').trim().slice(0, 200) || null;
  const edition = String(b.edition || '').trim().slice(0, 100) || null;
  const notes = String(b.notes || '').trim().slice(0, 800) || null;
  const ship_name = String(b.ship_name || '').trim().slice(0, 200) || null;
  const ship_address = String(b.ship_address || '').trim().slice(0, 500) || null;
  const ship_area = ['dhaka', 'outside'].includes(b.ship_area) ? b.ship_area : null;
  const info = db.prepare(`INSERT INTO book_requests(user_id,title,author,publisher,edition,phone,notes,ship_name,ship_address,ship_area)
    VALUES(?,?,?,?,?,?,?,?,?,?)`).run(req.user.id, title, author, publisher, edition, phone, notes, ship_name, ship_address, ship_area);
  bookRequestEvent(info.lastInsertRowid, req.user.id, 'customer', null, 'pending', null);
  notify(req.user.id, 'Book request received', 'বইয়ের অনুরোধ পাওয়া গেছে',
    `Your request for "${title}" was received. We will check the bookstores and quote you a price in your dashboard.`,
    `“${title}” বইয়ের অনুরোধ পাওয়া গেছে। আমরা বইয়ের দোকানগুলো চেক করে আপনার ড্যাশবোর্ডে দাম জানাবো।`, '/dashboard/book-requests');
  res.json({ ok: true, id: info.lastInsertRowid, status: 'pending' });
});

app.get('/api/book-requests', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM book_requests WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id).map(r => publicBookRequest(r)));
});

/* ------------------------------------------------------------------ */
/* REVIEWS — verified-purchase only. A review is written only by a     */
/* customer with a DELIVERED order containing the product, so the      */
/* homepage and product-page review lists can never show invented      */
/* names. One review per customer per product (re-submitting edits     */
/* the existing one). Only the customer's first name is shown.         */
/* ------------------------------------------------------------------ */
function publicReview(r) {
  const first = String(r.full_name || '').trim().split(/\s+/)[0] || 'Customer';
  return { id: r.id, product_id: r.product_id, author: first, rating: r.rating, comment: r.comment, created_at: r.created_at };
}
// Latest approved reviews across the store (homepage).
app.get('/api/reviews', (req, res) => {
  const limit = Math.min(12, Math.max(1, parseInt(String(req.query.limit || '6'), 10) || 6));
  const rows = db.prepare(`SELECT r.*, u.full_name FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.status = 'approved' ORDER BY r.created_at DESC, r.id DESC LIMIT ?`).all(limit);
  res.json({ reviews: rows.map(publicReview) });
});
// Approved reviews for one product.
app.get('/api/products/:slug/reviews', (req, res) => {
  const p = db.prepare('SELECT id FROM products WHERE slug = ?').get(req.params.slug);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const rows = db.prepare(`SELECT r.*, u.full_name FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.status = 'approved' AND r.product_id = ? ORDER BY r.created_at DESC, r.id DESC`).all(p.id);
  res.json({ reviews: rows.map(publicReview) });
});
// Submit (or edit) my review — a delivered order for the product is required.
app.post('/api/reviews', requireUser, (req, res) => {
  const b = req.body || {};
  const slug = String(b.slug || '').trim();
  const rating = Math.floor(Number(b.rating));
  const comment = String(b.comment || '').trim();
  if (!slug) return res.status(400).json({ error: 'Product is required' });
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Give a rating from 1 to 5 stars' });
  if (comment.length < 2 || comment.length > 1000) return res.status(400).json({ error: 'Write a short review (2–1000 characters)' });
  const p = db.prepare("SELECT id FROM products WHERE slug = ? AND status = 'active'").get(slug);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const delivered = db.prepare(`SELECT o.id FROM orders o JOIN order_items oi ON oi.order_id = o.id
    WHERE o.user_id = ? AND o.status = 'delivered' AND oi.product_id = ? LIMIT 1`).get(req.user.id, p.id);
  if (!delivered) return res.status(403).json({ error: 'Only customers with a delivered order for this product can review it' });
  db.prepare(`INSERT INTO reviews(product_id, user_id, order_id, rating, comment, status)
    VALUES(?,?,?,?,?,'approved')
    ON CONFLICT(user_id, product_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, order_id = excluded.order_id, updated_at = datetime('now')`).run(p.id, req.user.id, delivered.id, rating, comment);
  const row = db.prepare(`SELECT r.*, u.full_name FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.user_id = ? AND r.product_id = ?`).get(req.user.id, p.id);
  res.json({ ok: true, review: publicReview(row) });
});

app.post('/api/book-requests/:id/confirm', requireUser, (req, res) => {
  const r = db.prepare('SELECT * FROM book_requests WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!r) return res.status(404).json({ error: 'Request not found' });
  if (r.status !== 'quoted') return res.status(400).json({ error: 'Only a quoted request can be confirmed' });
  db.prepare("UPDATE book_requests SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(r.id);
  bookRequestEvent(r.id, req.user.id, 'customer', 'quoted', 'confirmed', null);
  res.json({ ok: true, status: 'confirmed' });
});

app.post('/api/book-requests/:id/place-order', requireUser, (req, res) => {
  const r = db.prepare('SELECT * FROM book_requests WHERE id = ? AND user_id = ?').get(num(req.params.id), req.user.id);
  if (!r) return res.status(404).json({ error: 'Request not found' });
  const { ship, pay_method, trx_id, pay_number } = req.body || {};
  try {
    const result = createOrderFromBookRequest(r, req.user, ship, pay_method, trx_id, pay_number);
    res.json({ ok: true, order_code: result.code, status: result.status });
  } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
});

/* ================================================================== */
/* CUSTOMER — REFERRALS & WITHDRAWALS                                  */
/* ================================================================== */
app.get('/api/referral', requireUser, (req, res) => {
  settle();
  const me = req.user;
  const rewards = db.prepare(`SELECT r.*, u.full_name referee_name FROM referral_rewards r JOIN users u ON u.id = r.referee_id WHERE r.referrer_id = ? ORDER BY r.created_at DESC`).all(me.id);
  const signups = db.prepare('SELECT full_name, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC').all(me.id);
  const myDelivered = db.prepare("SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status='delivered'").get(me.id).c;
  res.json({
    code: me.referral_code,
    bonus: num(getSetting('referral_bonus', 30), 30),
    eligible_referrer: myDelivered > 0,
    referred_signups: signups,
    rewards: rewards.map(r => ({ ...r, referee_name: r.referee_name }))
  });
});

app.get('/api/withdrawals', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM withdrawal_requests WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id));
});

app.post('/api/withdrawals', requireUser, (req, res) => {
  settle();
  const { amount, method, pay_number } = req.body || {};
  const min = num(getSetting('min_withdrawal', 500), 500);
  const amt = Math.round(num(amount) * 100) / 100;
  if (!validPhone(pay_number)) return res.status(400).json({ error: 'Enter a valid bKash/Rocket number' });
  if (!['bkash', 'rocket'].includes(method)) return res.status(400).json({ error: 'Select bKash or Rocket' });
  if (pay_number !== req.user.pay_number && !passwordOk(req))
    return res.status(400).json({ error: 'নতুন payment number-এ withdrawal করতে বর্তমান password দিন / Enter your current password to withdraw to a new number' });
  if (amt < min) return res.status(400).json({ error: `Minimum withdrawal is ৳${min}` });
  const summary = walletSummary(req.user.id);
  if (amt > summary.available) return res.status(400).json({ error: 'Insufficient confirmed cashback. Pending cashback cannot be withdrawn.' });
  const pendingExists = db.prepare("SELECT id FROM withdrawal_requests WHERE user_id = ? AND status IN ('pending','approved')").get(req.user.id);
  if (pendingExists) return res.status(409).json({ error: 'You already have a withdrawal request in progress. Please wait until it is processed.' });
  const run = db.transaction(() => {
    const w = db.prepare('INSERT INTO withdrawal_requests(user_id,amount,method,pay_number) VALUES(?,?,?,?)').run(req.user.id, amt, method, pay_number);
    db.prepare("INSERT INTO wallet_transactions(user_id,source_type,source_id,amount,status,note) VALUES(?,?,?,?, 'pending', ?)")
      .run(req.user.id, 'withdrawal', w.lastInsertRowid, amt, `Withdrawal request to ${method} ${pay_number}`);
    return w.lastInsertRowid;
  });
  const id = run();
  res.json({ ok: true, id });
});

/* ================================================================== */
/* CUSTOMER — NOTIFICATIONS                                            */
/* ================================================================== */
app.get('/api/notifications', requireUser, (req, res) => {
  res.json(db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60').all(req.user.id));
});
app.post('/api/notifications/read-all', requireUser, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});
app.post('/api/notifications/:id/read', requireUser, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(num(req.params.id), req.user.id);
  res.json({ ok: true });
});

/* ================================================================== */
/* ADMIN API                                                           */
/* ================================================================== */
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  settle();
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  // Revenue and profit must exclude the delivery charge: the courier fee is
  // collected from the customer and paid out to the courier, so it is not income.
  const directDelivered = q("SELECT COALESCE(SUM(subtotal),0) s, COUNT(*) c FROM orders WHERE status='delivered'");
  const deliveryCollected = q("SELECT COALESCE(SUM(delivery_charge),0) s FROM orders WHERE status='delivered'");
  const allOrders = q('SELECT COUNT(*) c FROM orders');
  const supplierCost = q(`SELECT COALESCE(SUM(oi.qty * p.supplier_cost),0) s FROM order_items oi
    JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id WHERE o.status='delivered'`);
  const affCommission = q("SELECT COALESCE(SUM(verified_commission),0) s FROM daraz_order_submissions WHERE status IN ('commission_confirmed','cashback_approved','cashback_credited')");
  const affCashback = q("SELECT COALESCE(SUM(cashback_amount),0) s FROM daraz_order_submissions WHERE status IN ('cashback_approved','cashback_credited')");
  const walletRow = st => q(`SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE status = ?`, st).s;
  const subs = db.prepare('SELECT status, COUNT(*) c FROM daraz_order_submissions GROUP BY status').all();
  const recentOrders = db.prepare(`SELECT o.id,o.code,o.status,o.total,o.created_at,o.delivered_at,u.full_name,
    (SELECT oi.name_en FROM order_items oi WHERE oi.order_id=o.id ORDER BY oi.id LIMIT 1) item_name_en,
    (SELECT oi.name_bn FROM order_items oi WHERE oi.order_id=o.id ORDER BY oi.id LIMIT 1) item_name_bn,
    (SELECT COALESCE(SUM(oi.qty),0) FROM order_items oi WHERE oi.order_id=o.id) item_qty,
    (SELECT p.images FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=o.id ORDER BY oi.id LIMIT 1) item_images,
    (SELECT p.slug FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=o.id ORDER BY oi.id LIMIT 1) item_slug
    FROM orders o LEFT JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 8`).all()
    .map(o => ({ ...o, item_images: (() => { try { return JSON.parse(o.item_images || '[]'); } catch { return []; } })() }));
  const recentSubs = db.prepare(`SELECT s.id,s.daraz_order_id,s.status,s.submitted_at,u.full_name FROM daraz_order_submissions s JOIN users u ON u.id=s.user_id ORDER BY s.submitted_at DESC LIMIT 8`).all();
  const clicksToday = q("SELECT COUNT(*) c FROM daraz_clicks WHERE date(clicked_at) = date('now')").c;
  /* Visitor analytics — "today" is Asia/Dhaka (UTC+6), created_at is UTC. */
  const dhakaToday = "date(created_at, '+6 hours') = date('now', '+6 hours')";
  const visitors = {
    today_views: q(`SELECT COUNT(*) c FROM page_views WHERE ${dhakaToday}`).c,
    today_unique: q(`SELECT COUNT(DISTINCT visitor_id) c FROM page_views WHERE ${dhakaToday}`).c,
    total_views: q('SELECT COUNT(*) c FROM page_views').c,
    total_unique: q('SELECT COUNT(DISTINCT visitor_id) c FROM page_views').c,
    last7_views: q("SELECT COUNT(*) c FROM page_views WHERE created_at >= datetime('now', '-7 days')").c,
    last7_unique: q("SELECT COUNT(DISTINCT visitor_id) c FROM page_views WHERE created_at >= datetime('now', '-7 days')").c,
    top_pages: db.prepare(`SELECT path, COUNT(*) views, COUNT(DISTINCT visitor_id) visitors
      FROM page_views WHERE ${dhakaToday} GROUP BY path ORDER BY views DESC LIMIT 8`).all()
  };
  /* Reference-dashboard extras (real records only): 30-day sales series,
     growth vs the previous 30 days, low-stock alerts, top products by the
     stored sold count, and customer segments by order count. */
  const dayKey = "date(created_at, '+6 hours')";
  const seriesRows = db.prepare(`SELECT ${dayKey} d, COALESCE(SUM(subtotal),0) s, COUNT(*) c
    FROM orders WHERE status='delivered' AND created_at >= datetime('now','-30 days')
    GROUP BY d ORDER BY d`).all();
  const byDay = new Map(seriesRows.map(r => [r.d, r]));
  const salesSeries = [];
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(Date.now() + 6 * 3600e3 - i * 86400e3);
    const key = dt.toISOString().slice(0, 10);
    const row = byDay.get(key);
    salesSeries.push({ date: key, revenue: row ? row.s : 0, orders: row ? row.c : 0 });
  }
  const period = (from, to) => q(`SELECT COALESCE(SUM(subtotal),0) rev, COUNT(*) c FROM orders
    WHERE status='delivered' AND created_at >= datetime('now',?) AND created_at < datetime('now',?)`, from, to);
  const cur30 = period('-30 days', '+1 day');
  const prev30 = period('-60 days', '-30 days');
  const growth = (cur, prev) => prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null;
  const custCur = q("SELECT COUNT(*) c FROM users WHERE role='customer' AND created_at >= datetime('now','-30 days')").c;
  const custPrev = q("SELECT COUNT(*) c FROM users WHERE role='customer' AND created_at >= datetime('now','-60 days') AND created_at < datetime('now','-30 days')").c;
  const inventoryAlerts = db.prepare(`SELECT id, slug, name_en, name_bn, images, price, stock FROM products
    WHERE status='active' AND product_type='direct' AND stock <= 25 ORDER BY stock ASC, sold DESC LIMIT 3`).all()
    .map(p => ({ ...p, images: (() => { try { return JSON.parse(p.images || '[]'); } catch { return []; } })() }));
  const topProducts = db.prepare(`SELECT id, slug, name_en, name_bn, images, price, sold FROM products
    WHERE status='active' AND product_type='direct' ORDER BY sold DESC, rating DESC LIMIT 5`).all()
    .map(p => ({ ...p, images: (() => { try { return JSON.parse(p.images || '[]'); } catch { return []; } })() }));
  const seg = q(`SELECT
    COALESCE(SUM(CASE WHEN oc <= 1 THEN 1 ELSE 0 END),0) new_c,
    COALESCE(SUM(CASE WHEN oc = 2 THEN 1 ELSE 0 END),0) returning_c,
    COALESCE(SUM(CASE WHEN oc >= 3 THEN 1 ELSE 0 END),0) loyal_c
    FROM (SELECT u.id, COUNT(o.id) oc FROM users u LEFT JOIN orders o ON o.user_id = u.id
          WHERE u.role='customer' GROUP BY u.id)`);
  const totalCustomers = q("SELECT COUNT(*) c FROM users WHERE role='customer'").c;
  /* Seller-central reference cards: today vs yesterday (Asia/Dhaka). */
  const dayOrders = offset => q(`SELECT COUNT(*) c, COALESCE(SUM(subtotal),0) s FROM orders
    WHERE status NOT IN ('cancelled','returned')
      AND date(created_at, '+6 hours') = date('now', '+6 hours', ?)`, offset);
  const todayO = dayOrders('0 days');
  const ydayO = dayOrders('-1 day');
  const ratingRow = q("SELECT COALESCE(AVG(rating),0) avg_r, COUNT(*) c FROM reviews WHERE status='approved'");
  const outOfStock = db.prepare(`SELECT id, slug, name_en, name_bn, images, price, stock FROM products
    WHERE status='active' AND product_type='direct' ORDER BY stock ASC, sold DESC LIMIT 5`).all()
    .map(p => ({ ...p, images: (() => { try { return JSON.parse(p.images || '[]'); } catch { return []; } })() }));
  res.json({
    today: {
      orders: todayO.c, orders_yesterday: ydayO.c, orders_pct: growth(todayO.c, ydayO.c),
      sales: todayO.s, sales_yesterday: ydayO.s, sales_pct: growth(todayO.s, ydayO.s),
      returns_refunds: q("SELECT COUNT(*) c FROM orders WHERE status IN ('returned','cancelled')").c,
      support_open: q("SELECT COUNT(*) c FROM support_tickets WHERE status='open'").c,
      rating_avg: Math.round(ratingRow.avg_r * 10) / 10, rating_count: ratingRow.c
    },
    out_of_stock: outOfStock,
    sales_series: salesSeries,
    growth: {
      revenue_30d: cur30.rev, revenue_prev_30d: prev30.rev, revenue_pct: growth(cur30.rev, prev30.rev),
      orders_30d: cur30.c, orders_prev_30d: prev30.c, orders_pct: growth(cur30.c, prev30.c),
      customers_30d: custCur, customers_prev_30d: custPrev, customers_pct: growth(custCur, custPrev),
      conversion_pct: visitors.total_unique > 0 ? Math.round((allOrders.c / visitors.total_unique) * 10000) / 100 : null
    },
    inventory_alerts: inventoryAlerts,
    top_products: topProducts,
    customer_segments: { total: totalCustomers, new: seg.new_c, returning: seg.returning_c, loyal: seg.loyal_c },
    revenue: {
      direct_delivered_revenue: directDelivered.s, direct_orders_delivered: directDelivered.c,
      total_orders: allOrders.c,
      supplier_cost_delivered: supplierCost.s,
      direct_gross_profit: Math.round((directDelivered.s - supplierCost.s) * 100) / 100,
      delivery_fee_collected: deliveryCollected.s,
      affiliate_confirmed_commission: affCommission.s,
      affiliate_customer_cashback: affCashback.s,
      affiliate_linkernx_share: Math.round((affCommission.s - affCashback.s) * 100) / 100,
      cashback_pending_liability: walletRow('pending'),
      cashback_confirmed_liability: walletRow('confirmed'),
      withdrawals_paid: q("SELECT COALESCE(SUM(amount),0) s FROM withdrawal_requests WHERE status='paid'").s,
      referral_pending: q("SELECT COALESCE(SUM(amount),0) s FROM referral_rewards WHERE status='pending'").s
    },
    counts: {
      customers: q("SELECT COUNT(*) c FROM users WHERE role='customer'").c,
      products: q("SELECT COUNT(*) c FROM products WHERE status='active'").c,
      affiliate_clicks_today: clicksToday,
      pending_submissions: q("SELECT COUNT(*) c FROM daraz_order_submissions WHERE status IN ('submitted','pending_verification','under_review')").c,
      pending_withdrawals: q("SELECT COUNT(*) c FROM withdrawal_requests WHERE status='pending'").c,
      subscribers: q('SELECT COUNT(*) c FROM subscribers').c
    },
    visitors,
    submissions_by_status: subs,
    recent_orders: recentOrders,
    recent_submissions: recentSubs
  });
});

/* ---------- categories CRUD ---------- */
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id) product_count FROM categories c ORDER BY c.sort_order`).all());
});
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name_en || !b.name_bn) return res.status(400).json({ error: 'English and Bangla names are required' });
  const slug = String(b.slug || b.name_en).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  try {
    const info = db.prepare('INSERT INTO categories(slug,name_en,name_bn,icon,banner,visible,featured,sort_order,is_offer) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(slug, b.name_en, b.name_bn, b.icon || null, b.banner || null, b.visible === false ? 0 : 1, b.featured ? 1 : 0, num(b.sort_order, 99), b.is_offer ? 1 : 0);
    audit(req.user.id, 'category.create', 'category', info.lastInsertRowid, { name_en: b.name_en });
    res.json({ ok: true, id: info.lastInsertRowid, slug });
  } catch (e) { res.status(400).json({ error: 'Slug already exists' }); }
});
app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  const c = db.prepare('SELECT * FROM categories WHERE id=?').get(num(req.params.id));
  if (!c) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE categories SET name_en=?,name_bn=?,icon=?,visible=?,featured=?,sort_order=? WHERE id=?')
    .run(b.name_en ?? c.name_en, b.name_bn ?? c.name_bn, b.icon ?? c.icon, b.visible == null ? c.visible : (b.visible ? 1 : 0),
      b.featured == null ? c.featured : (b.featured ? 1 : 0), b.sort_order == null ? c.sort_order : num(b.sort_order), c.id);
  audit(req.user.id, 'category.update', 'category', c.id, b);
  res.json({ ok: true });
});
app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const c = db.prepare('SELECT * FROM categories WHERE id=?').get(num(req.params.id));
  if (!c) return res.status(404).json({ error: 'Not found' });
  const used = db.prepare('SELECT COUNT(*) n FROM products WHERE category_id=?').get(c.id).n;
  if (used > 0) return res.status(409).json({ error: `Cannot delete: ${used} product(s) still belong to this category. Reassign them first.` });
  db.prepare('DELETE FROM categories WHERE id=?').run(c.id);
  audit(req.user.id, 'category.delete', 'category', c.id, { name_en: c.name_en });
  res.json({ ok: true });
});

/* Translate one short text EN<->BN for the admin form (admin only).
   Body: { text, from?: 'en'|'bn'|'auto', to: 'en'|'bn' }. Free providers,
   no keys. 502 when every provider fails — the form then leaves the
   field empty and tells the admin to type it. */
app.post('/api/admin/translate', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const text = String(b.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Text is required' });
  if (text.length > 2000) return res.status(400).json({ error: 'Text is too long (max 2000 characters)' });
  const to = b.to === 'bn' ? 'bn' : b.to === 'en' ? 'en' : null;
  if (!to) return res.status(400).json({ error: 'Target language must be en or bn' });
  const from = b.from === 'en' || b.from === 'bn' ? b.from : detectLang(text);
  if (from === to) return res.json({ text, from, to, provider: 'none' });
  try {
    const r = await translateText(text, from, to);
    res.json({ text: r.text, from, to, provider: r.provider });
  } catch (e) {
    res.status(502).json({ error: 'Translation is unavailable right now — please type the other language yourself.' });
  }
});

/* ---------- products CRUD (admin view includes private fields) ---------- */
function adminProduct(p) { return { ...p, images: parseImages(p), variants: parseVariants(p) }; }
app.get('/api/admin/products', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT p.*, c.name_en cat_name FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.id DESC`).all().map(adminProduct));
});
app.post('/api/admin/products', requireAdmin, async (req, res) => {
  const b = req.body || {};
  if (!b.product_type) return res.status(400).json({ error: 'Product name and type are required' });
  if (!['direct', 'affiliate'].includes(b.product_type)) return res.status(400).json({ error: 'Invalid product type' });
  /* One-language entry (2026-12-08): the admin may type the name in EN
     or BN only. The form translates first; this is the safety net. A name
     is still required — if translation fails, say so instead of saving a
     blank or invented name. Descriptions/delivery info fall back to ''
     (the storefront shows the other language when one side is empty). */
  let name_en = String(b.name_en || '').trim();
  let name_bn = String(b.name_bn || '').trim();
  if (!name_en && !name_bn) return res.status(400).json({ error: 'Product name is required (English or Bangla)' });
  if (!name_en) name_en = await fillMissingTranslation('', name_bn, 'bn', 'en');
  if (!name_bn) name_bn = await fillMissingTranslation('', name_en, 'en', 'bn');
  if (!name_en || !name_bn) {
    const missing = !name_en ? 'English' : 'Bangla';
    return res.status(400).json({ error: `Could not translate the product name automatically — please type the ${missing} name yourself and save again.` });
  }
  const desc_en = await fillMissingTranslation(b.desc_en, b.desc_bn, 'bn', 'en');
  const desc_bn = await fillMissingTranslation(b.desc_bn, b.desc_en, 'en', 'bn');
  const delivery_info_en = b.delivery_info_en ? String(b.delivery_info_en)
    : (b.delivery_info_bn ? await fillMissingTranslation('', b.delivery_info_bn, 'bn', 'en') : null);
  const delivery_info_bn = b.delivery_info_bn ? String(b.delivery_info_bn)
    : (b.delivery_info_en ? await fillMissingTranslation('', b.delivery_info_en, 'en', 'bn') : null);
  const slugBase = String(b.slug || name_en).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'product';
  const slug = slugBase + '-' + crypto.randomBytes(2).toString('hex');
  const images = Array.isArray(b.images) ? b.images : (b.images ? [b.images] : []);
  const info = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,supplier_id,supplier_cost,price,old_price,stock,cashback,variants,delivery_info_en,delivery_info_bn,status,merchant,original_url,tracking_url,subid_param,est_commission,cashback_eligible,featured,media_source_label,supplier_url)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    slug, b.product_type, name_en, name_bn, desc_en, desc_bn, num(b.category_id) || null, JSON.stringify(images),
    num(b.supplier_id) || null, b.supplier_cost != null ? num(b.supplier_cost) : null,
    num(b.price), b.old_price != null ? num(b.old_price) : null, num(b.stock), num(b.cashback),
    JSON.stringify(Array.isArray(b.variants) ? b.variants : []),
    delivery_info_en, delivery_info_bn,
    ['active', 'hidden', 'archived'].includes(b.status) ? b.status : 'active',
    b.merchant || null, b.original_url || null, b.tracking_url || null, b.subid_param || null,
    b.est_commission != null ? num(b.est_commission) : null,
    b.cashback_eligible === 'eligible' ? 'eligible' : 'manual_verification',
    b.featured ? 1 : 0, mediaLabel(images), String(b.supplier_url || '').trim() || null);
  audit(req.user.id, 'product.create', 'product', info.lastInsertRowid, { name: name_en, type: b.product_type });
  res.json({ ok: true, id: info.lastInsertRowid, slug });
});
app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(num(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  /* One-language entry (same as create): an emptied side is re-filled by
     translation from the other side; a name must survive the round-trip. */
  let name_en = b.name_en !== undefined ? String(b.name_en || '').trim() : String(p.name_en || '').trim();
  let name_bn = b.name_bn !== undefined ? String(b.name_bn || '').trim() : String(p.name_bn || '').trim();
  if (!name_en && !name_bn) return res.status(400).json({ error: 'Product name is required (English or Bangla)' });
  if (!name_en) name_en = await fillMissingTranslation('', name_bn, 'bn', 'en');
  if (!name_bn) name_bn = await fillMissingTranslation('', name_en, 'en', 'bn');
  if (!name_en || !name_bn) {
    const missing = !name_en ? 'English' : 'Bangla';
    return res.status(400).json({ error: `Could not translate the product name automatically — please type the ${missing} name yourself and save again.` });
  }
  const effDescEn = b.desc_en !== undefined ? b.desc_en : p.desc_en;
  const effDescBn = b.desc_bn !== undefined ? b.desc_bn : p.desc_bn;
  const desc_en = await fillMissingTranslation(effDescEn, effDescBn, 'bn', 'en');
  const desc_bn = await fillMissingTranslation(effDescBn, effDescEn, 'en', 'bn');
  const effDelEn = b.delivery_info_en !== undefined ? b.delivery_info_en : p.delivery_info_en;
  const effDelBn = b.delivery_info_bn !== undefined ? b.delivery_info_bn : p.delivery_info_bn;
  const delivery_info_en = effDelEn ? String(effDelEn)
    : (effDelBn ? await fillMissingTranslation('', effDelBn, 'bn', 'en') : null);
  const delivery_info_bn = effDelBn ? String(effDelBn)
    : (effDelEn ? await fillMissingTranslation('', effDelEn, 'en', 'bn') : null);
  db.prepare(`UPDATE products SET name_en=?,name_bn=?,desc_en=?,desc_bn=?,category_id=?,images=?,supplier_id=?,supplier_cost=?,price=?,old_price=?,stock=?,cashback=?,variants=?,delivery_info_en=?,delivery_info_bn=?,status=?,merchant=?,original_url=?,tracking_url=?,subid_param=?,est_commission=?,cashback_eligible=?,featured=?,media_source_label=?,supplier_url=? WHERE id=?`).run(
    name_en, name_bn, desc_en, desc_bn,
    b.category_id === undefined ? p.category_id : (num(b.category_id) || null),
    JSON.stringify(Array.isArray(b.images) ? b.images : parseImages(p)),
    b.supplier_id === undefined ? p.supplier_id : (num(b.supplier_id) || null),
    b.supplier_cost === undefined ? p.supplier_cost : (b.supplier_cost === null ? null : num(b.supplier_cost)),
    b.price === undefined ? p.price : num(b.price),
    b.old_price === undefined ? p.old_price : (b.old_price === null ? null : num(b.old_price)),
    b.stock === undefined ? p.stock : num(b.stock),
    b.cashback === undefined ? p.cashback : num(b.cashback),
    JSON.stringify(Array.isArray(b.variants) ? b.variants : parseVariants(p)),
    delivery_info_en, delivery_info_bn,
    ['active', 'hidden', 'archived'].includes(b.status) ? b.status : p.status,
    b.merchant ?? p.merchant, b.original_url ?? p.original_url, b.tracking_url ?? p.tracking_url,
    b.subid_param === undefined ? p.subid_param : (b.subid_param || null),
    b.est_commission === undefined ? p.est_commission : (b.est_commission === null ? null : num(b.est_commission)),
    b.cashback_eligible === undefined ? p.cashback_eligible : (b.cashback_eligible === 'eligible' ? 'eligible' : 'manual_verification'),
    b.featured === undefined ? p.featured : (b.featured ? 1 : 0),
    Array.isArray(b.images) ? mediaLabel(b.images) : (p.media_source_label || 'supplier'),
    b.supplier_url === undefined ? p.supplier_url : (String(b.supplier_url || '').trim() || null), p.id);
  audit(req.user.id, 'product.update', 'product', p.id, { name: b.name_en || p.name_en });
  res.json({ ok: true });
});
app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(num(req.params.id));
  if (!p) return res.status(404).json({ error: 'Not found' });
  const used = db.prepare('SELECT COUNT(*) n FROM order_items WHERE product_id=?').get(p.id).n;
  if (used > 0) {
    db.prepare("UPDATE products SET status='archived' WHERE id=?").run(p.id);
    audit(req.user.id, 'product.archive', 'product', p.id, { reason: 'has orders' });
    return res.json({ ok: true, archived: true, message: 'Product has order history, so it was archived instead of deleted.' });
  }
  db.prepare('DELETE FROM products WHERE id=?').run(p.id);
  audit(req.user.id, 'product.delete', 'product', p.id, { name: p.name_en });
  res.json({ ok: true });
});

/* ---------- suppliers & merchants ---------- */
app.get('/api/admin/suppliers', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM suppliers ORDER BY id').all()));
app.post('/api/admin/suppliers', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name required' });
  const info = db.prepare('INSERT INTO suppliers(name,contact,note) VALUES(?,?,?)').run(b.name, b.contact || null, b.note || null);
  audit(req.user.id, 'supplier.create', 'supplier', info.lastInsertRowid, { name: b.name });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/suppliers/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE suppliers SET name=COALESCE(?,name),contact=COALESCE(?,contact),note=COALESCE(?,note) WHERE id=?')
    .run(b.name, b.contact, b.note, num(req.params.id));
  audit(req.user.id, 'supplier.update', 'supplier', req.params.id, b);
  res.json({ ok: true });
});
app.get('/api/admin/merchants', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM affiliate_merchants ORDER BY id').all()));
app.post('/api/admin/merchants', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Name required' });
  const slug = String(b.name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  try {
    const info = db.prepare('INSERT INTO affiliate_merchants(name,slug,website,notes) VALUES(?,?,?,?)').run(b.name, slug, b.website || null, b.notes || null);
    audit(req.user.id, 'merchant.create', 'merchant', info.lastInsertRowid, { name: b.name });
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'Merchant already exists' }); }
});

/* ---------- orders admin ---------- */
app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const { status, q } = req.query;
  const where = ['1=1']; const args = [];
  if (status) { where.push('o.status = ?'); args.push(status); }
  if (q) { where.push('(o.code LIKE ? OR o.ship_phone LIKE ? OR u.full_name LIKE ? OR o.trx_id LIKE ?)'); const l = `%${q}%`; args.push(l, l, l, l); }
  res.json(db.prepare(`SELECT o.*, u.full_name, u.email FROM orders o LEFT JOIN users u ON u.id=o.user_id WHERE ${where.join(' AND ')} ORDER BY o.created_at DESC LIMIT 200`).all(...args));
});
app.get('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const o = db.prepare('SELECT o.*, u.full_name, u.email, u.mobile FROM orders o LEFT JOIN users u ON u.id=o.user_id WHERE o.id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  /* Admin-only detail: live product slug, its shop (via category) and the
     supplier link so Huzaif can open the exact product/shop/supplier page
     to confirm the order. Never sent to customer/support endpoints. */
  o.items = db.prepare(`SELECT oi.*, p.supplier_cost, p.slug, p.supplier_url, p.product_type,
      c.slug AS category_slug, s.name AS supplier_name
    FROM order_items oi JOIN products p ON p.id=oi.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN suppliers s ON s.id = p.supplier_id WHERE oi.order_id=?`).all(o.id)
    .map(it => ({ ...it, shop: it.product_type === 'direct' ? shopForCategory(it.category_slug) : null }));
  o.payments = db.prepare('SELECT * FROM payments WHERE order_id=?').all(o.id);
  o.wallet = db.prepare("SELECT amount,status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, o.user_id) || null;
  res.json(o);
});
app.post('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const { status, admin_note, supplier_id, supplier_order_ref } = req.body || {};
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  /* A-Z audit: valid transitions only — no delivered->cancelled loops,
     no repeated stock restore. */
  const TRANSITIONS = { pending: ['confirmed','cancelled'], pending_payment: ['confirmed','cancelled'], payment_verification: ['confirmed','cancelled'],
    confirmed: ['processing','cancelled'], processing: ['shipped','cancelled'],
    shipped: ['delivered','returned'], delivered: ['returned'], cancelled: [], returned: [] };
  if (status !== o.status && !(TRANSITIONS[o.status] || []).includes(status))
    return res.status(400).json({ error: `Order ${o.status} থেকে ${status} করা যাবে না` });
  const run = db.transaction(() => {
    const deliveredAt = status === 'delivered' ? (o.delivered_at || nowISO()) : o.delivered_at;
    db.prepare(`UPDATE orders SET status=?, admin_note=COALESCE(?,admin_note), supplier_id=COALESCE(?,supplier_id), supplier_order_ref=COALESCE(?,supplier_order_ref),
      delivered_at=?, cashback_released_at=CASE WHEN ?='delivered' AND cashback_released_at IS NULL THEN datetime('now') ELSE cashback_released_at END,
      updated_at=datetime('now') WHERE id=?`)
      .run(status, admin_note || null, supplier_id ? num(supplier_id) : null, supplier_order_ref || null, deliveredAt, status, o.id);
    if (status === 'delivered') {
      const fresh = db.prepare('SELECT * FROM orders WHERE id=?').get(o.id);
      releaseDirectCashback(fresh);
      notify(o.user_id, 'Order delivered', 'অর্ডার ডেলিভার হয়েছে', CUSTOMER_CASHBACK_ENABLED ? `Order ${o.code} has been delivered. Eligible cashback is pending until the return period ends.` : `Order ${o.code} has been delivered. Thank you for shopping with RibhLife.`, CUSTOMER_CASHBACK_ENABLED ? `অর্ডার ${o.code} ডেলিভার হয়েছে। রিটার্ন সময় শেষ পর্যন্ত যোগ্য ক্যাশব্যাক পেন্ডিং থাকবে।` : `অর্ডার ${o.code} ডেলিভার হয়েছে। RibhLife-এর সঙ্গে থাকার জন্য ধন্যবাদ।`, `/dashboard/orders/${o.code}`);
    }
    if ((status === 'cancelled' || status === 'returned') && o.status !== status) {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
      for (const it of items) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(it.qty, it.product_id);
      const pend = db.prepare("SELECT status FROM wallet_transactions WHERE source_type='direct' AND source_id=? AND user_id=?").get(o.id, o.user_id);
      if (pend) walletSetStatus('direct', o.id, o.user_id, pend.status === 'confirmed' ? 'reversed' : 'cancelled');
      /* Referral reward for a returned/cancelled order is reversed too. */
      const rw = db.prepare("SELECT * FROM referral_rewards WHERE order_id=? AND status IN ('pending','confirmed')").get(o.id);
      if (rw) {
        db.prepare("UPDATE referral_rewards SET status=? WHERE id=?")
          .run(rw.status === 'confirmed' ? 'reversed' : 'rejected', rw.id);
        const rpend = db.prepare("SELECT status FROM wallet_transactions WHERE source_type='referral' AND source_id=? AND user_id=?").get(rw.id, rw.referrer_id);
        if (rpend) walletSetStatus('referral', rw.id, rw.referrer_id, rpend.status === 'confirmed' ? 'reversed' : 'cancelled');
      }
      notify(o.user_id, 'Order ' + status, status === 'cancelled' ? 'অর্ডার বাতিল' : 'অর্ডার রিটার্ন',
        CUSTOMER_CASHBACK_ENABLED ? `Order ${o.code} has been ${status}. Cashback for this order is not payable.` : `Order ${o.code} has been ${status}.`,
        CUSTOMER_CASHBACK_ENABLED ? (status === 'cancelled' ? `অর্ডার ${o.code} বাতিল হয়েছে। এই অর্ডারের ক্যাশব্যাক প্রযোজ্য নয়।` : `অর্ডার ${o.code} রিটার্ন হয়েছে। এই অর্ডারের ক্যাশব্যাক প্রযোজ্য নয়।`) : (status === 'cancelled' ? `অর্ডার ${o.code} বাতিল হয়েছে।` : `অর্ডার ${o.code} রিটার্ন হয়েছে।`), `/dashboard/orders/${o.code}`, { email: status !== 'cancelled' });
    }
    if (status === 'confirmed' || status === 'processing' || status === 'shipped')
      notify(o.user_id, 'Order updated', 'অর্ডার আপডেট', `Order ${o.code} status: ${status.replace('_', ' ')}.`, `অর্ডার ${o.code} স্ট্যাটাস আপডেট হয়েছে।`, `/dashboard/orders/${o.code}`, { email: status === 'shipped' });
    /* Book requests: keep the linked request in sync with its order. A
       cancelled/returned order sends the request back to 'confirmed' so the
       customer can place the order again (its stock was restored above). */
    const br = db.prepare('SELECT id, status FROM book_requests WHERE order_id = ?').get(o.id);
    if (br && br.status === 'ordered') {
      if (status === 'delivered') {
        db.prepare("UPDATE book_requests SET status='delivered', updated_at=datetime('now') WHERE id=?").run(br.id);
        bookRequestEvent(br.id, req.user.id, 'admin', 'ordered', 'delivered', `Order ${o.code} delivered`);
      } else if (status === 'cancelled' || status === 'returned') {
        db.prepare("UPDATE book_requests SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(br.id);
        bookRequestEvent(br.id, req.user.id, 'admin', 'ordered', 'confirmed', `Order ${o.code} ${status} — customer can order again`);
      }
    }
  });
  run();
  audit(req.user.id, 'order.status', 'order', o.id, { from: o.status, to: status, note: admin_note || null });
  if (o.status !== status && ['confirmed', 'processing', 'cancelled'].includes(status)) emailCustomerOrder(o.id, status);
  res.json({ ok: true });
});
/* Resend / test a customer order email (admin only). */
app.post('/api/admin/orders/:id/send-email', requireAdmin, async (req, res) => {
  const kind = ['confirmed', 'processing', 'cancelled'].includes(req.body?.kind) ? req.body.kind : null;
  if (!kind) return res.status(400).json({ error: 'kind must be confirmed, processing or cancelled' });
  const o = db.prepare('SELECT id, code FROM orders WHERE id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  if (!mailer) return res.status(503).json({ error: 'Email is not configured on the server' });
  const sent = await emailCustomerOrder(o.id, kind);
  audit(req.user.id, 'order.send_email', 'order', o.id, { kind, sent });
  res.status(sent ? 200 : 502).json({ ok: sent, kind, order_code: o.code });
});
app.post('/api/admin/orders/:id/verify-payment', requireAdmin, (req, res) => {
  const { approve } = req.body || {};
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  if (!['payment_verification', 'pending_payment'].includes(o.status)) return res.status(400).json({ error: 'Order is not awaiting payment verification' });
  const run = db.transaction(() => {
    db.prepare("UPDATE payments SET status=?, verified_by=?, verified_at=datetime('now') WHERE order_id=? AND status='pending'")
      .run(approve ? 'verified' : 'rejected', req.user.id, o.id);
    if (approve) {
      db.prepare("UPDATE orders SET status='confirmed', updated_at=datetime('now') WHERE id=?").run(o.id);
      if (o.user_id) notify(o.user_id, 'Payment verified', 'পেমেন্ট যাচাই হয়েছে', `Advance payment for order ${o.code} is verified. Your order is confirmed.`, `অর্ডার ${o.code} এর অ্যাডভান্স পেমেন্ট যাচাই হয়েছে। আপনার অর্ডার নিশ্চিত হয়েছে।`, `/dashboard/orders/${o.code}`, { email: false });
    } else {
      /* Rejected payment: cancel the held order and restore its stock,
         so it cannot strand inventory forever. */
      db.prepare("UPDATE orders SET status='cancelled', updated_at=datetime('now') WHERE id=?").run(o.id);
      const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(o.id);
      for (const it of items) db.prepare('UPDATE products SET stock = stock + ?, sold = MAX(0, sold - ?) WHERE id = ?').run(it.qty, it.qty, it.product_id);
      if (o.user_id) notify(o.user_id, 'Payment rejected', 'পেমেন্ট বাতিল', `The transaction ID for order ${o.code} could not be verified. The order has been cancelled; please order again or contact support.`, `অর্ডার ${o.code} এর ট্রানজেকশন আইডি যাচাই করা যায়নি। অর্ডার বাতিল হয়েছে; আবার অর্ডার করুন বা সাপোর্টে যোগাযোগ করুন।`, `/dashboard/orders/${o.code}`);
    }
  });
  run();
  audit(req.user.id, 'order.verify_payment', 'order', o.id, { approve: !!approve, trx_id: o.trx_id });
  if (approve) emailCustomerOrder(o.id, 'confirmed');
  res.json({ ok: true });
});


/* ================================================================== */
/* SUPPORT CENTRE + SUPPORT-STAFF ACCESS                              */
/* Support sees order/customer service data only: no supplier cost,   */
/* supplier URL, profit, wallet balance or payment-number fields.     */
/* ================================================================== */
const SUPPORT_CATEGORIES = ['order','delivery','payment','cashback','return','account','other'];
const SUPPORT_STATUSES = ['open','pending_customer','resolved','closed'];
const SUPPORT_PRIORITIES = ['low','normal','high','urgent'];
const cleanText = (v, max) => String(v || '').trim().slice(0, max);
const supportTicketRow = id => db.prepare(`SELECT t.*, u.full_name AS customer_name, u.email AS customer_email,
  u.mobile AS customer_mobile, o.code AS order_code, o.status AS order_status,
  a.full_name AS assigned_name FROM support_tickets t JOIN users u ON u.id=t.user_id
  LEFT JOIN orders o ON o.id=t.order_id LEFT JOIN users a ON a.id=t.assigned_to WHERE t.id=?`).get(id);
const supportMessages = (ticketId, includeInternal) => db.prepare(`SELECT m.*, u.full_name AS sender_name
  FROM support_messages m JOIN users u ON u.id=m.sender_id WHERE m.ticket_id=?
  ${includeInternal ? '' : 'AND m.is_internal=0'} ORDER BY m.created_at,m.id`).all(ticketId);
function notifySupportTeam(title_en, title_bn, body_en, body_bn, link) {
  const staff = db.prepare("SELECT id FROM users WHERE role IN ('admin','support') AND COALESCE(is_active,1)=1").all();
  staff.forEach(u => notify(u.id, title_en, title_bn, body_en, body_bn, link));
}

app.get('/api/support/tickets', requireUser, (req, res) => {
  const rows = db.prepare(`SELECT t.*, o.code AS order_code, o.status AS order_status,
    (SELECT COUNT(*) FROM support_messages m WHERE m.ticket_id=t.id AND m.is_internal=0) AS message_count
    FROM support_tickets t LEFT JOIN orders o ON o.id=t.order_id
    WHERE t.user_id=? ORDER BY t.last_message_at DESC LIMIT 100`).all(req.user.id);
  res.json(rows);
});
app.post('/api/support/tickets', requireUser, (req, res) => {
  const category = SUPPORT_CATEGORIES.includes(req.body?.category) ? req.body.category : 'other';
  const subject = cleanText(req.body?.subject, 140);
  const body = cleanText(req.body?.body, 4000);
  if (subject.length < 4) return res.status(400).json({ error: 'Write a short subject' });
  if (body.length < 5) return res.status(400).json({ error: 'Write your problem in detail' });
  let order = null;
  if (req.body?.order_code) {
    order = db.prepare('SELECT id,code FROM orders WHERE code=? AND user_id=?').get(cleanText(req.body.order_code, 40), req.user.id);
    if (!order) return res.status(400).json({ error: 'That order was not found in your account' });
  }
  const code = 'SUP-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const info = db.prepare(`INSERT INTO support_tickets(code,user_id,order_id,category,subject,priority)
    VALUES(?,?,?,?,?,?)`).run(code, req.user.id, order?.id || null, category, subject,
      category === 'payment' || category === 'delivery' ? 'high' : 'normal');
  db.prepare(`INSERT INTO support_messages(ticket_id,sender_id,sender_role,body) VALUES(?,?,?,?)`)
    .run(info.lastInsertRowid, req.user.id, req.user.role === 'customer' ? 'customer' : req.user.role, body);
  notifySupportTeam('New support ticket', 'নতুন সাপোর্ট টিকিট', `${code}: ${subject}`, `${code}: ${subject}`, '/admin/support');
  res.status(201).json({ ok: true, ticket: supportTicketRow(info.lastInsertRowid) });
});
app.get('/api/support/tickets/:id', requireUser, (req, res) => {
  const t = supportTicketRow(num(req.params.id));
  if (!t || (t.user_id !== req.user.id && !['admin','support'].includes(req.user.role))) return res.status(404).json({ error: 'Ticket not found' });
  res.json({ ticket: t, messages: supportMessages(t.id, ['admin','support'].includes(req.user.role)) });
});
app.post('/api/support/tickets/:id/reply', requireUser, (req, res) => {
  const t = supportTicketRow(num(req.params.id));
  if (!t || t.user_id !== req.user.id) return res.status(404).json({ error: 'Ticket not found' });
  const body = cleanText(req.body?.body, 4000);
  if (body.length < 2) return res.status(400).json({ error: 'Write a reply' });
  db.prepare(`INSERT INTO support_messages(ticket_id,sender_id,sender_role,body) VALUES(?,?,?,?)`)
    .run(t.id, req.user.id, 'customer', body);
  db.prepare(`UPDATE support_tickets SET status='open',last_message_at=datetime('now'),updated_at=datetime('now') WHERE id=?`).run(t.id);
  notifySupportTeam('Customer replied', 'কাস্টমার উত্তর দিয়েছেন', `${t.code}: ${t.subject}`, `${t.code}: ${t.subject}`, '/admin/support');
  res.json({ ok: true });
});
app.post('/api/support/tickets/:id/close', requireUser, (req, res) => {
  const t = supportTicketRow(num(req.params.id));
  if (!t || t.user_id !== req.user.id) return res.status(404).json({ error: 'Ticket not found' });
  db.prepare(`UPDATE support_tickets SET status='closed',updated_at=datetime('now') WHERE id=?`).run(t.id);
  res.json({ ok: true });
});

app.get('/api/support-admin/overview', requireSupport, (_req, res) => {
  const one = sql => db.prepare(sql).get().c;
  res.json({
    open_tickets: one("SELECT COUNT(*) c FROM support_tickets WHERE status='open'"),
    pending_customer: one("SELECT COUNT(*) c FROM support_tickets WHERE status='pending_customer'"),
    urgent_tickets: one("SELECT COUNT(*) c FROM support_tickets WHERE priority IN ('high','urgent') AND status NOT IN ('resolved','closed')"),
    active_orders: one("SELECT COUNT(*) c FROM orders WHERE status IN ('pending_payment','payment_verification','confirmed','processing','shipped')"),
    customers: one("SELECT COUNT(*) c FROM users WHERE role='customer'")
  });
});
app.get('/api/support-admin/tickets', requireSupport, (req, res) => {
  const where = ['1=1']; const args = [];
  if (SUPPORT_STATUSES.includes(req.query.status)) { where.push('t.status=?'); args.push(req.query.status); }
  if (req.query.assigned === 'me') { where.push('t.assigned_to=?'); args.push(req.user.id); }
  if (req.query.assigned === 'unassigned') where.push('t.assigned_to IS NULL');
  if (req.query.q) { const l = `%${cleanText(req.query.q, 80)}%`; where.push('(t.code LIKE ? OR t.subject LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR o.code LIKE ?)'); args.push(l,l,l,l,l,l); }
  res.json(db.prepare(`SELECT t.*,u.full_name AS customer_name,u.email AS customer_email,u.mobile AS customer_mobile,
    o.code AS order_code,o.status AS order_status,a.full_name AS assigned_name
    FROM support_tickets t JOIN users u ON u.id=t.user_id LEFT JOIN orders o ON o.id=t.order_id
    LEFT JOIN users a ON a.id=t.assigned_to WHERE ${where.join(' AND ')}
    ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,t.last_message_at DESC LIMIT 200`).all(...args));
});
app.get('/api/support-admin/tickets/:id', requireSupport, (req, res) => {
  const t = supportTicketRow(num(req.params.id));
  if (!t) return res.status(404).json({ error: 'Ticket not found' });
  res.json({ ticket: t, messages: supportMessages(t.id, true) });
});
app.post('/api/support-admin/tickets/:id/reply', requireSupport, (req, res) => {
  const t = supportTicketRow(num(req.params.id));
  if (!t) return res.status(404).json({ error: 'Ticket not found' });
  const body = cleanText(req.body?.body, 4000);
  const internal = req.body?.is_internal ? 1 : 0;
  if (body.length < 2) return res.status(400).json({ error: 'Write a reply' });
  db.prepare(`INSERT INTO support_messages(ticket_id,sender_id,sender_role,body,is_internal) VALUES(?,?,?,?,?)`)
    .run(t.id, req.user.id, req.user.role, body, internal);
  db.prepare(`UPDATE support_tickets SET assigned_to=COALESCE(assigned_to,?),
    status=CASE WHEN ? THEN status ELSE 'pending_customer' END,
    last_message_at=datetime('now'),updated_at=datetime('now') WHERE id=?`).run(req.user.id, internal, t.id);
  if (!internal) notify(t.user_id, 'Support replied', 'সাপোর্ট উত্তর দিয়েছে',
    `RibhLife support replied to ticket ${t.code}.`, `আপনার ${t.code} টিকিটে RibhLife সাপোর্ট উত্তর দিয়েছে।`, '/dashboard/support');
  audit(req.user.id, internal ? 'support.ticket.internal-note' : 'support.ticket.reply', 'support_ticket', t.id, { code: t.code });
  res.json({ ok: true });
});
app.post('/api/support-admin/tickets/:id/update', requireSupport, (req, res) => {
  const t = supportTicketRow(num(req.params.id));
  if (!t) return res.status(404).json({ error: 'Ticket not found' });
  const status = SUPPORT_STATUSES.includes(req.body?.status) ? req.body.status : t.status;
  const priority = SUPPORT_PRIORITIES.includes(req.body?.priority) ? req.body.priority : t.priority;
  let assigned = t.assigned_to;
  if (req.body?.assign === 'me') assigned = req.user.id;
  else if (req.body?.assign === 'unassigned') assigned = null;
  else if (req.body?.assigned_to) {
    const staff = db.prepare("SELECT id FROM users WHERE id=? AND role IN ('admin','support') AND COALESCE(is_active,1)=1").get(num(req.body.assigned_to));
    if (!staff) return res.status(400).json({ error: 'Select an active support member' });
    assigned = staff.id;
  }
  db.prepare(`UPDATE support_tickets SET status=?,priority=?,assigned_to=?,updated_at=datetime('now') WHERE id=?`)
    .run(status, priority, assigned, t.id);
  audit(req.user.id, 'support.ticket.update', 'support_ticket', t.id, { status, priority, assigned_to: assigned });
  res.json({ ok: true, ticket: supportTicketRow(t.id) });
});

/* Support role: NO payment numbers/TrxID/advance/admin notes (Huzaif rule). */
const supportOrderSelect = `SELECT o.id,o.code,o.user_id,o.status,o.subtotal,o.delivery_charge,o.total,
  o.ship_name,o.ship_phone,o.ship_address,o.ship_area,
  o.customer_note,o.delivered_at,o.created_at,o.updated_at,
  u.full_name,u.email,u.mobile FROM orders o LEFT JOIN users u ON u.id=o.user_id`;
app.get('/api/support-admin/orders', requireSupport, (req, res) => {
  const where = ['1=1']; const args = [];
  if (ORDER_STATUSES.includes(req.query.status)) { where.push('o.status=?'); args.push(req.query.status); }
  if (req.query.q) { const l = `%${cleanText(req.query.q, 80)}%`; where.push('(o.code LIKE ? OR o.ship_phone LIKE ? OR o.ship_name LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)'); args.push(l,l,l,l,l); }
  res.json(db.prepare(`${supportOrderSelect} WHERE ${where.join(' AND ')} ORDER BY o.created_at DESC LIMIT 200`).all(...args));
});
app.get('/api/support-admin/orders/:id', requireSupport, (req, res) => {
  const o = db.prepare(`${supportOrderSelect} WHERE o.id=?`).get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Order not found' });
  o.items = db.prepare(`SELECT oi.id,oi.product_id,oi.name_en,oi.name_bn,oi.price,oi.qty,oi.variant,p.slug,p.images
    FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?`).all(o.id);
  o.tickets = db.prepare('SELECT id,code,subject,status,priority,created_at FROM support_tickets WHERE order_id=? ORDER BY id DESC').all(o.id);
  res.json(o);
});
app.post('/api/support-admin/orders/:id/status', requireSupport, (req, res) => {
  const allowed = req.user.role === 'admin' ? ORDER_STATUSES : ['confirmed','processing','shipped'];
  const status = req.body?.status;
  if (!allowed.includes(status)) return res.status(403).json({ error: 'Support can set Confirmed, Processing or Shipped. Delivered, Cancelled, Returned and payment verification are admin-only.' });
  const o = db.prepare('SELECT * FROM orders WHERE id=?').get(num(req.params.id));
  if (!o) return res.status(404).json({ error: 'Order not found' });
  const SUP_TRANSITIONS = { pending: ['confirmed'], pending_payment: ['confirmed'], payment_verification: ['confirmed'], confirmed: ['processing'], processing: ['shipped'] };
  if (status !== o.status && !(SUP_TRANSITIONS[o.status] || []).includes(status))
    return res.status(400).json({ error: `Support: order ${o.status} থেকে ${status} করা যাবে না` });
  const note = cleanText(req.body?.note, 500);
  const adminNote = note ? [o.admin_note, `[Support ${req.user.full_name}] ${note}`].filter(Boolean).join('\n') : o.admin_note;
  db.prepare(`UPDATE orders SET status=?,admin_note=?,supplier_order_ref=COALESCE(?,supplier_order_ref),updated_at=datetime('now') WHERE id=?`)
    .run(status, adminNote, req.user.role === 'admin' ? (cleanText(req.body?.supplier_order_ref, 100) || null) : null, o.id);
  notify(o.user_id, 'Order updated', 'অর্ডার আপডেট', `Order ${o.code} status: ${status}.`,
    `আপনার ${o.code} অর্ডারের অবস্থা আপডেট হয়েছে।`, `/dashboard/orders/${o.code}`);
  audit(req.user.id, 'support.order.status', 'order', o.id, { from: o.status, to: status, note: note || null });
  res.json({ ok: true });
});
app.get('/api/support-admin/customers', requireSupport, (req, res) => {
  const where = ["u.role='customer'"]; const args = [];
  if (req.query.q) { const l = `%${cleanText(req.query.q, 80)}%`; where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.mobile LIKE ? OR u.referral_code LIKE ?)'); args.push(l,l,l,l); }
  res.json(db.prepare(`SELECT u.id,u.full_name,u.email,u.mobile,u.email_verified,u.created_at,
    COUNT(DISTINCT o.id) AS order_count,COUNT(DISTINCT t.id) AS ticket_count
    FROM users u LEFT JOIN orders o ON o.user_id=u.id LEFT JOIN support_tickets t ON t.user_id=u.id
    WHERE ${where.join(' AND ')} GROUP BY u.id ORDER BY u.id DESC LIMIT 200`).all(...args));
});
app.get('/api/support-admin/customers/:id', requireSupport, (req, res) => {
  const u = db.prepare(`SELECT id,full_name,email,mobile,email_verified,created_at FROM users WHERE id=? AND role='customer'`).get(num(req.params.id));
  if (!u) return res.status(404).json({ error: 'Customer not found' });
  u.orders = db.prepare(`SELECT id,code,status,total,ship_phone,created_at FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 50`).all(u.id);
  u.tickets = db.prepare(`SELECT id,code,subject,status,priority,created_at FROM support_tickets WHERE user_id=? ORDER BY id DESC LIMIT 50`).all(u.id);
  res.json(u);
});
app.post('/api/support-admin/customers/:id/notify', requireSupport, (req, res) => {
  const u = db.prepare("SELECT id FROM users WHERE id=? AND role='customer'").get(num(req.params.id));
  const body = cleanText(req.body?.body, 1000);
  if (!u) return res.status(404).json({ error: 'Customer not found' });
  if (body.length < 3) return res.status(400).json({ error: 'Write a message' });
  notify(u.id, 'Message from RibhLife Support', 'RibhLife সাপোর্ট থেকে বার্তা', body, body, '/dashboard/support');
  audit(req.user.id, 'support.customer.notify', 'user', u.id, { body });
  res.json({ ok: true });
});

/* Owner-only access management for admin/support staff. Non-owner admins
   (full operational Admin) cannot grant/remove/disable/reset access. */
app.get('/api/admin/support-access', requireOwner, (req, res) => {
  const staff = db.prepare(`SELECT id,full_name,email,mobile,role,is_active,email_verified,created_at
    FROM users WHERE role IN ('admin','support') ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END,id`).all()
;
  let candidates = [];
  if (req.query.q) {
    const l = `%${cleanText(req.query.q, 80)}%`;
    candidates = db.prepare(`SELECT id,full_name,email,mobile,role,is_active,created_at FROM users
      WHERE role='customer' AND (full_name LIKE ? OR email LIKE ? OR mobile LIKE ?) ORDER BY id DESC LIMIT 20`).all(l,l,l);
  }
  res.json({ staff, candidates });
});
app.post('/api/admin/support-access', requireOwner, (req, res) => {
  const full_name = cleanText(req.body?.full_name, 100);
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const mobile = cleanText(req.body?.mobile, 20) || null;
  const role = req.body?.role === undefined ? 'support' : req.body.role;
  if (!['support','admin'].includes(role)) return res.status(400).json({ error: 'Choose Support or Admin access' });
  if (full_name.length < 3) return res.status(400).json({ error: 'Enter staff member name' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
  if (mobile && !validPhone(mobile)) return res.status(400).json({ error: 'Enter a valid BD mobile number' });
  if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) return res.status(409).json({ error: 'An account already exists with this email. Search and promote it instead.' });
  if (mobile && db.prepare('SELECT id FROM users WHERE mobile=?').get(mobile)) return res.status(409).json({ error: 'An account already exists with this mobile number' });
  const temp = 'Ribh-' + crypto.randomBytes(5).toString('hex');
  let code = makeReferralCode();
  while (db.prepare('SELECT 1 FROM users WHERE referral_code=?').get(code)) code = makeReferralCode();
  const info = db.prepare(`INSERT INTO users(full_name,email,mobile,password_hash,referral_code,role,is_active,email_verified)
    VALUES(?,?,?,?,?,?,1,1)`).run(full_name, email, mobile, hashPassword(temp), code, role);
  audit(req.user.id, role === 'admin' ? 'admin-access.create' : 'support-access.create', 'user', info.lastInsertRowid, { email, role });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), role, temp_password: temp });
});
app.post('/api/admin/support-access/:id', requireOwner, (req, res) => {
  const u = db.prepare('SELECT id,email,role,is_active FROM users WHERE id=?').get(num(req.params.id));
  if (!u) return res.status(404).json({ error: 'User not found' });
  if (u.id === req.user.id) return res.status(403).json({ error: 'You cannot change your own access here' });
  if (String(u.email || '').toLowerCase() === ADMIN_EMAIL) return res.status(403).json({ error: 'Owner admin access cannot be changed' });
  /* Owner may demote/remove another admin (2026-12-27, Huzaif's order); owner/self protected above. */
  if (req.body?.role !== undefined && !['customer','support','admin'].includes(req.body.role))
    return res.status(400).json({ error: 'Choose Customer, Support or Admin access' });
  const role = req.body?.role === undefined ? u.role : req.body.role;
  const isActive = req.body?.is_active === undefined ? u.is_active : (req.body.is_active ? 1 : 0);
  db.prepare('UPDATE users SET role=?,is_active=? WHERE id=?').run(role, isActive, u.id);
  if (!isActive || role !== u.role) db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);
  audit(req.user.id, role === 'admin' && u.role !== 'admin' ? 'admin-access.grant' : 'support-access.update', 'user', u.id, { email: u.email, from_role: u.role, role, is_active: isActive });
  res.json({ ok: true });
});
app.post('/api/admin/support-access/:id/reset-password', requireOwner, (req, res) => {
  const u = db.prepare("SELECT id,email FROM users WHERE id=? AND role='support'").get(num(req.params.id));
  if (!u) return res.status(404).json({ error: 'Support member not found' });
  const temp = 'Ribh-' + crypto.randomBytes(5).toString('hex');
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(hashPassword(temp), u.id);
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(u.id);
  audit(req.user.id, 'support-access.reset-password', 'user', u.id, { email: u.email });
  res.json({ ok: true, temp_password: temp });
});

/* ---------- clicks ---------- */
app.get('/api/admin/clicks', requireAdmin, (req, res) => {
  const { q } = req.query;
  const where = ['1=1']; const args = [];
  if (q) { where.push('(c.click_code LIKE ? OR c.product_name LIKE ? OR u.full_name LIKE ?)'); const l = `%${q}%`; args.push(l, l, l); }
  res.json(db.prepare(`SELECT c.*, u.full_name, u.email FROM daraz_clicks c JOIN users u ON u.id=c.customer_id WHERE ${where.join(' AND ')} ORDER BY c.clicked_at DESC LIMIT 300`).all(...args));
});

/* ---------- book requests ---------- */
app.get('/api/admin/book-requests', requireAdmin, (req, res) => {
  const { status, q } = req.query;
  const where = ['1=1']; const args = [];
  if (status) { where.push('r.status = ?'); args.push(status); }
  if (q) { where.push('(r.title LIKE ? OR r.author LIKE ? OR r.phone LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)'); const l = `%${q}%`; args.push(l, l, l, l, l); }
  res.json(db.prepare(`SELECT r.*, u.full_name, u.email FROM book_requests r JOIN users u ON u.id=r.user_id WHERE ${where.join(' AND ')} ORDER BY r.created_at DESC, r.id DESC LIMIT 300`).all(...args));
});
app.get('/api/admin/book-requests/:id', requireAdmin, (req, res) => {
  const r = db.prepare(`SELECT r.*, u.full_name, u.email, u.mobile FROM book_requests r JOIN users u ON u.id=r.user_id WHERE r.id=?`).get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  r.events = db.prepare(`SELECT e.*, a.full_name actor_name FROM book_request_events e LEFT JOIN users a ON a.id=e.actor_id WHERE e.request_id=? ORDER BY e.created_at DESC, e.id DESC`).all(r.id);
  if (r.order_id) r.order = db.prepare('SELECT code, status, total FROM orders WHERE id=?').get(r.order_id) || null;
  res.json(r);
});
app.post('/api/admin/book-requests/:id/quote', requireAdmin, (req, res) => {
  const { quoted_price, buy_cost, store_name, delivery_estimate, admin_note } = req.body || {};
  const r = db.prepare('SELECT * FROM book_requests WHERE id=?').get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  if (!['pending', 'quoted'].includes(r.status)) return res.status(400).json({ error: 'Only a pending request can be quoted' });
  const price = Math.round(num(quoted_price) * 100) / 100;
  if (!(price > 0) || price > 1000000) return res.status(400).json({ error: 'Enter a valid quoted price' });
  /* Buy cost is required: cashback is 40% of the margin, so a quote without
     a known cost cannot promise a real cashback amount. */
  if (buy_cost === undefined || buy_cost === null || buy_cost === '')
    return res.status(400).json({ error: 'Enter the buy cost (what the book costs us)' });
  const costRaw = Number(buy_cost);
  if (!Number.isFinite(costRaw) || costRaw < 0 || costRaw > 1000000)
    return res.status(400).json({ error: 'Enter a valid buy cost' });
  const cost = Math.round(costRaw * 100) / 100;
  /* Cashback = 40% of (quoted price − buy cost), rounded to whole taka.
     A quote at or below cost leaves no margin: cashback is ৳0 and the
     admin is told so explicitly (margin_warning) — never silent. */
  const cashback = CUSTOMER_CASHBACK_ENABLED ? Math.max(0, Math.round(0.4 * (price - cost))) : 0;
  const marginWarning = cost >= price;
  const store = String(store_name || '').trim();
  if (!store || store.length > 120) return res.status(400).json({ error: 'Enter the store where the book was found' });
  const est = String(delivery_estimate || '').trim().slice(0, 200) || null;
  db.prepare(`UPDATE book_requests SET status='quoted', quoted_price=?, buy_cost=?, cashback_amount=?, store_name=?, delivery_estimate=?, admin_note=COALESCE(?,admin_note), updated_at=datetime('now') WHERE id=?`)
    .run(price, cost, cashback, store, est, admin_note ? String(admin_note).slice(0, 800) : null, r.id);
  bookRequestEvent(r.id, req.user.id, 'admin', r.status, 'quoted', admin_note ? String(admin_note).slice(0, 800) : `Quoted ৳${price} at ${store}, cashback ৳${cashback}`);
  audit(req.user.id, 'book_request.quote', 'book_request', r.id, { price, buy_cost: cost, cashback, store });
  notify(r.user_id, 'Price quoted for your book', 'আপনার বইয়ের দাম জানানো হয়েছে',
    cashback > 0
      ? `“${r.title}” is available at ${store} for ৳${price}. You will earn ৳${cashback} cashback after delivery and the return period. Confirm in your dashboard if you want to order it.`
      : `“${r.title}” is available at ${store} for ৳${price}. Confirm in your dashboard if you want to order it.`,
    cashback > 0
      ? `“${r.title}” বইটি ${store} এ ৳${price} এ পাওয়া গেছে। ডেলিভারি ও রিটার্ন সময় শেষে ৳${cashback} ক্যাশব্যাক পাবেন। অর্ডার করতে চাইলে ড্যাশবোর্ডে নিশ্চিত করুন।`
      : `“${r.title}” বইটি ${store} এ ৳${price} এ পাওয়া গেছে। অর্ডার করতে চাইলে ড্যাশবোর্ডে নিশ্চিত করুন।`, '/dashboard/book-requests');
  res.json({ ok: true, status: 'quoted', quoted_price: price, cashback_amount: cashback, margin_warning: marginWarning });
});
app.post('/api/admin/book-requests/:id/not-available', requireAdmin, (req, res) => {
  const { admin_note } = req.body || {};
  const r = db.prepare('SELECT * FROM book_requests WHERE id=?').get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  if (!['pending', 'quoted'].includes(r.status)) return res.status(400).json({ error: 'Only a pending request can be marked not available' });
  db.prepare(`UPDATE book_requests SET status='not_available', admin_note=COALESCE(?,admin_note), updated_at=datetime('now') WHERE id=?`)
    .run(admin_note ? String(admin_note).slice(0, 800) : null, r.id);
  bookRequestEvent(r.id, req.user.id, 'admin', r.status, 'not_available', admin_note ? String(admin_note).slice(0, 800) : null);
  audit(req.user.id, 'book_request.not_available', 'book_request', r.id, null);
  notify(r.user_id, 'Book not available', 'বইটি পাওয়া যায়নি',
    `We could not find “${r.title}” at any of our bookstores.`,
    `“${r.title}” বইটি আমাদের কোনো বইয়ের দোকানে খুঁজে পাওয়া যায়নি।`, '/dashboard/book-requests');
  res.json({ ok: true, status: 'not_available' });
});
app.post('/api/admin/book-requests/:id/create-order', requireAdmin, (req, res) => {
  const r = db.prepare('SELECT * FROM book_requests WHERE id=?').get(num(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  const { ship, pay_method, trx_id, pay_number } = req.body || {};
  try {
    const result = createOrderFromBookRequest(r, req.user, ship, pay_method, trx_id, pay_number);
    audit(req.user.id, 'book_request.create_order', 'book_request', r.id, { order_code: result.code });
    res.json({ ok: true, order_code: result.code, status: result.status });
  } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
});

/* ---------- cashback management ---------- */
app.get('/api/admin/cashback', requireAdmin, (_req, res) => {
  settle();
  const txns = db.prepare(`SELECT w.*, u.full_name, u.email FROM wallet_transactions w JOIN users u ON u.id=w.user_id
    WHERE w.source_type != 'withdrawal' ORDER BY w.created_at DESC LIMIT 300`).all();
  res.json(txns);
});
app.get('/api/admin/cashback/config', requireAdmin, (_req, res) => res.json({
  affiliate_cashback_pct: CUSTOMER_CASHBACK_ENABLED ? num(getSetting('affiliate_cashback_pct', 40), 40) : 0,
  referral_bonus: num(getSetting('referral_bonus', 30), 30),
  min_withdrawal: num(getSetting('min_withdrawal', 500), 500),
  return_period_days: num(getSetting('return_period_days', 7), 7)
}));

/* ---------- referral management ---------- */
app.get('/api/admin/referrals', requireAdmin, (_req, res) => {
  settle();
  const rewards = db.prepare(`SELECT r.*, a.full_name referrer_name, b.full_name referee_name, o.code order_code
    FROM referral_rewards r JOIN users a ON a.id=r.referrer_id JOIN users b ON b.id=r.referee_id LEFT JOIN orders o ON o.id=r.order_id ORDER BY r.created_at DESC`).all();
  const pairs = db.prepare(`SELECT a.id referrer_id, a.full_name referrer, COUNT(b.id) signups FROM users a JOIN users b ON b.referred_by=a.id GROUP BY a.id ORDER BY signups DESC`).all();
  res.json({ rewards, pairs, total_pending: rewards.filter(r => r.status === 'pending').reduce((s, r) => s + r.amount, 0) });
});

/* ---------- customers & wallet admin ---------- */
app.get('/api/admin/customers', requireAdmin, (_req, res) => {
  const users = db.prepare("SELECT id,full_name,email,mobile,pay_number,pay_type,referral_code,referred_by,email_verified,created_at FROM users WHERE role='customer' ORDER BY id DESC").all();
  const out = users.map(u => ({ ...u, wallet: walletSummary(u.id) }));
  res.json(out);
});
/* Admin password reset (no email provider is configured, so there is no
   email reset flow — the admin generates a one-time temporary password here
   and sends it to the customer on WhatsApp; the customer changes it after
   login via PUT /api/auth/password). The temp password is returned once. */
app.post('/api/admin/customers/:id/reset-password', requireAdmin, (req, res) => {
  const u = db.prepare("SELECT id, full_name, email FROM users WHERE id=? AND role='customer'").get(num(req.params.id));
  if (!u) return res.status(404).json({ error: 'Not found' });
  const temp = 'Ribh-' + crypto.randomBytes(8).toString('hex');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(temp), u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  audit(req.user.id, 'customer.reset-password', 'user', u.id, { email: u.email });
  res.json({ ok: true, temp_password: temp });
});
/* Manual wallet credit (Huzaif 2026-12-12): admin adds taka directly to a
   customer's wallet. Ledger entry source_type='adjustment', status
   'confirmed' (available immediately), reason required and stored in the
   note + audit log. Admin-only via requireAdmin; amount is capped and
   must be positive so this can never silently debit a customer. */
app.post('/api/admin/customers/:id/wallet-credit', requireAdmin, (req, res) => {
  const u = db.prepare("SELECT id, full_name, email FROM users WHERE id=? AND role='customer'").get(num(req.params.id));
  if (!u) return res.status(404).json({ error: 'Customer not found' });
  const amount = Math.round(num(req.body?.amount) * 100) / 100;
  const reason = String(req.body?.reason || '').trim().slice(0, 200);
  if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: 'Amount must be more than 0' });
  if (amount > 100000) return res.status(400).json({ error: 'Amount is too large (max ৳100,000 at a time)' });
  if (!reason) return res.status(400).json({ error: 'Reason is required' });
  const info = db.prepare(`INSERT INTO wallet_transactions(user_id,source_type,source_id,amount,status,note,confirmed_at)
    VALUES(?,'adjustment',?,?, 'confirmed', ?, datetime('now'))`)
    .run(u.id, req.user.id, amount, `Manual credit by admin: ${reason}`);
  audit(req.user.id, 'customer.wallet-credit', 'user', u.id, { email: u.email, amount, reason, txn_id: Number(info.lastInsertRowid) });
  notify(u.id, 'Money added to your wallet', 'ওয়ালেটে টাকা যোগ হয়েছে',
    `৳${amount} was added to your RibhLife wallet. Reason: ${reason}`,
    `আপনার RibhLife ওয়ালেটে ৳${amount} যোগ হয়েছে। কারণ: ${reason}`, '/dashboard/wallet');
  res.json({ ok: true, txn_id: Number(info.lastInsertRowid), amount, wallet: walletSummary(u.id) });
});
app.get('/api/admin/withdrawals', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT w.*, u.full_name, u.email FROM withdrawal_requests w JOIN users u ON u.id=w.user_id ORDER BY w.created_at DESC`).all());
});
app.post('/api/admin/withdrawals/:id/action', requireAdmin, (req, res) => {
  const { action, note } = req.body || {};
  const w = db.prepare('SELECT * FROM withdrawal_requests WHERE id=?').get(num(req.params.id));
  if (!w) return res.status(404).json({ error: 'Not found' });
  const run = db.transaction(() => {
    if (action === 'approve') {
      if (w.status !== 'pending') throw Object.assign(new Error('Only pending requests can be approved'), { http: 400 });
      db.prepare("UPDATE withdrawal_requests SET status='approved', admin_note=COALESCE(?,admin_note) WHERE id=?").run(note || null, w.id);
      /* wallet_transactions CHECK has no 'approved' status: the hold stays
         'pending' until paid/rejected (request row carries approval). */
    } else if (action === 'pay') {
      if (w.status !== 'approved') throw Object.assign(new Error('Approve first, then mark paid'), { http: 400 });
      db.prepare("UPDATE withdrawal_requests SET status='paid', admin_note=COALESCE(?,admin_note), processed_at=datetime('now') WHERE id=?").run(note || null, w.id);
      db.prepare("UPDATE wallet_transactions SET status='paid', paid_at=datetime('now') WHERE source_type='withdrawal' AND source_id=?").run(w.id);
      notify(w.user_id, 'Withdrawal paid', 'উইথড্র পেমেন্ট সম্পন্ন', `Your withdrawal of ৳${w.amount} to ${w.method} ${w.pay_number} has been paid.`, `৳${w.amount} উইথড্র ${w.method} ${w.pay_number} এ পরিশোধ হয়েছে।`, '/dashboard/withdrawals');
    } else if (action === 'reject') {
      if (!['pending','approved'].includes(w.status)) throw Object.assign(new Error('Only pending/approved withdrawals can be rejected'), { http: 400 });
      db.prepare("UPDATE withdrawal_requests SET status='rejected', admin_note=COALESCE(?,admin_note), processed_at=datetime('now') WHERE id=?").run(note || null, w.id);
      db.prepare("UPDATE wallet_transactions SET status='rejected' WHERE source_type='withdrawal' AND source_id=?").run(w.id);
      notify(w.user_id, 'Withdrawal rejected', 'উইথড্র বাতিল', `Your withdrawal request of ৳${w.amount} was rejected.${note ? ' Reason: ' + note : ''}`, `আপনার ৳${w.amount} উইথড্র অনুরোধ বাতিল হয়েছে।`, '/dashboard/withdrawals');
    } else throw Object.assign(new Error('Unknown action'), { http: 400 });
  });
  try { run(); } catch (e) { return res.status(e.http || 500).json({ error: e.message }); }
  audit(req.user.id, 'withdrawal.' + action, 'withdrawal', w.id, { amount: w.amount, user: w.user_id, note: note || null });
  res.json({ ok: true });
});

/* ---------- homepage sections / banners / vouchers ---------- */
app.get('/api/admin/sections', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM homepage_sections ORDER BY sort_order').all()));
app.post('/api/admin/sections', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title_en || !b.title_bn || !b.kind) return res.status(400).json({ error: 'Title (EN/BN) and kind are required' });
  const key = 'custom_' + crypto.randomBytes(3).toString('hex');
  const info = db.prepare('INSERT INTO homepage_sections(section_key,title_en,title_bn,kind,config,sort_order,enabled) VALUES(?,?,?,?,?,?,?)')
    .run(key, b.title_en, b.title_bn, b.kind, JSON.stringify(b.config || {}), num(b.sort_order, 99), b.enabled ? 1 : 0);
  audit(req.user.id, 'section.create', 'homepage_section', info.lastInsertRowid, { kind: b.kind });
  res.json({ ok: true, id: info.lastInsertRowid, key });
});
app.put('/api/admin/sections/:id', requireAdmin, (req, res) => {
  const b = req.body || {};
  const s = db.prepare('SELECT * FROM homepage_sections WHERE id=?').get(num(req.params.id));
  if (!s) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE homepage_sections SET title_en=?, title_bn=?, enabled=?, sort_order=?, config=? WHERE id=?')
    .run(b.title_en ?? s.title_en, b.title_bn ?? s.title_bn, b.enabled == null ? s.enabled : (b.enabled ? 1 : 0),
      b.sort_order == null ? s.sort_order : num(b.sort_order), b.config === undefined ? s.config : JSON.stringify(b.config), s.id);
  audit(req.user.id, 'section.update', 'homepage_section', s.id, b);
  res.json({ ok: true });
});
app.delete('/api/admin/sections/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM homepage_sections WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'section.delete', 'homepage_section', req.params.id, null);
  res.json({ ok: true });
});
app.get('/api/admin/banners', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM promotional_banners ORDER BY sort_order').all()));
app.post('/api/admin/banners', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title_en || !b.title_bn) return res.status(400).json({ error: 'Title (EN/BN) required' });
  const info = db.prepare('INSERT INTO promotional_banners(title_en,title_bn,subtitle_en,subtitle_bn,image,link,cta_en,cta_bn,sort_order,enabled,starts_at,ends_at,layout) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(b.title_en, b.title_bn, b.subtitle_en || null, b.subtitle_bn || null, b.image || null, b.link || null, b.cta_en || null, b.cta_bn || null, num(b.sort_order), b.enabled === false ? 0 : 1, b.starts_at || null, b.ends_at || null, b.layout || null);
  audit(req.user.id, 'banner.create', 'banner', info.lastInsertRowid, { title: b.title_en });
  if (b.enabled !== false) broadcastOfferEmail('banner', Number(info.lastInsertRowid), {
    title_bn: b.title_bn, desc_bn: b.subtitle_bn, image: b.image, link: b.link, cta_bn: b.cta_bn, expires_at: b.ends_at });
  res.json({ ok: true, id: info.lastInsertRowid });
});
app.put('/api/admin/banners/:id', requireAdmin, (req, res) => {
  const b = req.body || {}; const id = num(req.params.id);
  const cur = db.prepare('SELECT * FROM promotional_banners WHERE id=?').get(id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE promotional_banners SET title_en=?,title_bn=?,subtitle_en=?,subtitle_bn=?,image=?,link=?,cta_en=?,cta_bn=?,sort_order=?,enabled=?,starts_at=?,ends_at=?,layout=? WHERE id=?')
    .run(b.title_en ?? cur.title_en, b.title_bn ?? cur.title_bn, b.subtitle_en ?? cur.subtitle_en, b.subtitle_bn ?? cur.subtitle_bn,
      b.image ?? cur.image, b.link ?? cur.link, b.cta_en ?? cur.cta_en, b.cta_bn ?? cur.cta_bn,
      b.sort_order == null ? cur.sort_order : num(b.sort_order), b.enabled == null ? cur.enabled : (b.enabled ? 1 : 0),
      b.starts_at === undefined ? cur.starts_at : (b.starts_at || null), b.ends_at === undefined ? cur.ends_at : (b.ends_at || null),
      b.layout === undefined ? cur.layout : (b.layout || null), id);
  audit(req.user.id, 'banner.update', 'banner', id, b);
  if (!cur.enabled && b.enabled) { const row = db.prepare('SELECT * FROM promotional_banners WHERE id=?').get(id);
    broadcastOfferEmail('banner', id, { title_bn: row.title_bn, desc_bn: row.subtitle_bn, image: row.image, link: row.link, cta_bn: row.cta_bn, expires_at: row.ends_at }); }
  res.json({ ok: true });
});
app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM promotional_banners WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'banner.delete', 'banner', req.params.id, null);
  res.json({ ok: true });
});
const validVoucher = b => {
  const pct = num(b.discount_pct), amt = num(b.discount_amount), min = num(b.min_spend);
  const max = b.max_discount == null || b.max_discount === '' ? null : num(b.max_discount);
  if (pct < 0 || pct > 100 || amt < 0 || min < 0 || (max != null && max < 0)) return 'Discount/minimum values ঠিক নেই';
  if (pct > 0 && amt > 0) return 'Flat অথবা % — একটা discount বেছে নাও';
  if (b.expires_at && Number.isNaN(Date.parse(b.expires_at))) return 'Expiry date ঠিক নেই';
  return null;
};
const voucherEmailArgs = v => ({
  title_bn: v.title_bn, desc_bn: v.desc_bn, code: v.code, expires_at: v.expires_at, link: '/vouchers',
  discountLine: [num(v.discount_pct) > 0 ? `${num(v.discount_pct)}% ছাড়${v.max_discount ? ` (সর্বোচ্চ ৳${num(v.max_discount)})` : ''}`
      : num(v.discount_amount) > 0 ? `৳${num(v.discount_amount)} ছাড়` : '',
    num(v.min_spend) > 0 ? `সর্বনিম্ন ৳${num(v.min_spend)} অর্ডারে` : ''].filter(Boolean).join(' · ') || null,
});
app.get('/api/admin/vouchers', requireAdmin, (_req, res) => res.json(db.prepare('SELECT * FROM vouchers ORDER BY id DESC').all()));
app.post('/api/admin/vouchers', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.code || !b.title_en || !b.title_bn) return res.status(400).json({ error: 'Code and titles required' });
  const vErr = validVoucher(b); if (vErr) return res.status(400).json({ error: vErr });
  try {
    const info = db.prepare(`INSERT INTO vouchers(code,title_en,title_bn,desc_en,desc_bn,discount_pct,discount_amount,max_discount,min_spend,active,expires_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
      .run(String(b.code).toUpperCase().trim(), b.title_en, b.title_bn, b.desc_en || null, b.desc_bn || null,
        num(b.discount_pct), num(b.discount_amount), b.max_discount == null || b.max_discount === '' ? null : num(b.max_discount),
        num(b.min_spend), b.active === false ? 0 : 1, b.expires_at || null);
    audit(req.user.id, 'voucher.create', 'voucher', info.lastInsertRowid, { code: b.code });
    if (b.active !== false) broadcastOfferEmail('voucher', Number(info.lastInsertRowid), voucherEmailArgs({ ...b, code: String(b.code).toUpperCase().trim() }));
    res.json({ ok: true, id: info.lastInsertRowid });
  } catch { res.status(400).json({ error: 'Voucher code already exists' }); }
});
app.put('/api/admin/vouchers/:id', requireAdmin, (req, res) => {
  const b = req.body || {}; const id = num(req.params.id);
  const cur = db.prepare('SELECT * FROM vouchers WHERE id=?').get(id);
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const vErr = validVoucher({ ...cur, ...b }); if (vErr) return res.status(400).json({ error: vErr });
  db.prepare(`UPDATE vouchers SET title_en=?,title_bn=?,desc_en=?,desc_bn=?,discount_pct=?,discount_amount=?,max_discount=?,min_spend=?,active=?,expires_at=? WHERE id=?`)
    .run(b.title_en ?? cur.title_en, b.title_bn ?? cur.title_bn, b.desc_en ?? cur.desc_en, b.desc_bn ?? cur.desc_bn,
      b.discount_pct == null ? cur.discount_pct : num(b.discount_pct),
      b.discount_amount == null ? cur.discount_amount : num(b.discount_amount),
      b.max_discount === undefined ? cur.max_discount : (b.max_discount === null || b.max_discount === '' ? null : num(b.max_discount)),
      b.min_spend == null ? cur.min_spend : num(b.min_spend),
      b.active == null ? cur.active : (b.active ? 1 : 0), b.expires_at === undefined ? cur.expires_at : (b.expires_at || null), id);
  audit(req.user.id, 'voucher.update', 'voucher', id, b);
  if (!cur.active && b.active) broadcastOfferEmail('voucher', id, voucherEmailArgs(db.prepare('SELECT * FROM vouchers WHERE id=?').get(id)));
  res.json({ ok: true });
});
app.delete('/api/admin/vouchers/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM vouchers WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'voucher.delete', 'voucher', req.params.id, null);
  res.json({ ok: true });
});

/* ---------- settings ---------- */
app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  /* Allowlist only: internal secrets/markers never leave the server. */
  const allowed = ['site_name', 'delivery_dhaka', 'delivery_outside', 'affiliate_cashback_pct',
    'min_withdrawal', 'referral_bonus', 'return_period_days', 'payment_numbers', 'contact',
    'flash_sale', 'affiliate_disclosure_en', 'affiliate_disclosure_bn',
    'direct_cashback_note_en', 'direct_cashback_note_bn', 'demo_mode'];
  const out = {};
  for (const k of allowed) {
    const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k);
    if (!r) continue;
    try { out[k] = JSON.parse(r.value); } catch { out[k] = r.value; }
  }
  if (out.payment_numbers) out.payment_numbers = { bkash: out.payment_numbers.bkash || { number: '', label: 'bKash' } };
  res.json(out);
});
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const allowed = ['delivery_dhaka', 'delivery_outside', 'affiliate_cashback_pct', 'min_withdrawal', 'referral_bonus', 'return_period_days',
    'payment_numbers', 'contact', 'flash_sale', 'affiliate_disclosure_en', 'affiliate_disclosure_bn', 'direct_cashback_note_en', 'direct_cashback_note_bn', 'demo_mode'];
  const b = req.body || {};
  const applied = {};
  for (const k of allowed) {
    if (b[k] === undefined) continue;
    if (k === 'affiliate_cashback_pct') {
      if (!CUSTOMER_CASHBACK_ENABLED) continue; // OFF: cannot be armed from admin
      const v = num(b[k], 40);
      if (v <= 0 || v > 100) return res.status(400).json({ error: 'Cashback percentage must be between 1 and 100' });
      applied[k] = v;
    } else if (['delivery_dhaka', 'delivery_outside', 'min_withdrawal', 'referral_bonus', 'return_period_days'].includes(k)) {
      const v = num(b[k], 0);
      if (!Number.isFinite(v) || v < 0 || v > 100000) return res.status(400).json({ error: k + ' value ঠিক নেই' });
      if (k === 'return_period_days' && v > 60) return res.status(400).json({ error: 'Return period সর্বোচ্চ 60 দিন' });
      applied[k] = v;
    } else if (k === 'payment_numbers' && b[k] && typeof b[k] === 'object') {
      applied[k] = { bkash: b[k].bkash || { number: '', label: 'bKash' }, rocket: { number: '', label: 'Rocket' } }; // advance bKash-only; Rocket payout unaffected
    } else applied[k] = b[k];
  }
  for (const [k, v] of Object.entries(applied)) setSetting(k, v);
  audit(req.user.id, 'settings.update', 'settings', null, { keys: Object.keys(applied) }); // never log payment numbers
  res.json({ ok: true, applied });
});


/* Diagnostics for the admin panel — proves API/DB health end-to-end */
app.get('/api/admin/diagnostics', requireAdmin, (req, res) => {
  res.json({
    ok: true,
    now: nowISO(),
    db: {
      users: db.prepare('SELECT COUNT(*) c FROM users').get().c,
      products: db.prepare('SELECT COUNT(*) c FROM products').get().c,
      orders: db.prepare('SELECT COUNT(*) c FROM orders').get().c,
      categories: db.prepare('SELECT COUNT(*) c FROM categories').get().c
    },
    auth: { transport: req.headers.authorization ? 'bearer' : 'cookie', user_id: req.user.id }
  });
});

/* ---------- audit logs & reports ---------- */
app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
  res.json(db.prepare(`SELECT l.*, u.full_name admin_name FROM admin_audit_logs l JOIN users u ON u.id=l.admin_id ORDER BY l.created_at DESC LIMIT 400`).all());
});
app.get('/api/admin/reports/financial', requireAdmin, (_req, res) => {
  const q = (sql, ...a) => db.prepare(sql).get(...a);
  res.json({
    direct: {
      revenue_delivered: q("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status='delivered'").s,
      supplier_cost: q(`SELECT COALESCE(SUM(oi.qty*p.supplier_cost),0) s FROM order_items oi JOIN orders o ON o.id=oi.order_id JOIN products p ON p.id=oi.product_id WHERE o.status='delivered'`).s,
      orders_by_status: db.prepare('SELECT status, COUNT(*) c, COALESCE(SUM(total),0) value FROM orders GROUP BY status').all()
    },
    affiliate: {
      confirmed_commission: q("SELECT COALESCE(SUM(verified_commission),0) s FROM daraz_order_submissions WHERE status IN ('commission_confirmed','cashback_approved','cashback_credited')").s,
      customer_cashback: q("SELECT COALESCE(SUM(cashback_amount),0) s FROM daraz_order_submissions WHERE status IN ('cashback_approved','cashback_credited')").s,
      clicks_total: q('SELECT COUNT(*) c FROM daraz_clicks').c,
      submissions_by_status: db.prepare('SELECT status, COUNT(*) c FROM daraz_order_submissions GROUP BY status').all(),
      imports: db.prepare('SELECT id, filename, rows_total, matched, unmatched, imported_at FROM daraz_report_imports ORDER BY imported_at DESC LIMIT 20').all()
    },
    liabilities: {
      cashback_pending: q("SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE status='pending' AND source_type!='withdrawal'").s,
      cashback_confirmed: q("SELECT COALESCE(SUM(amount),0) s FROM wallet_transactions WHERE status='confirmed' AND source_type!='withdrawal'").s,
      referral_pending: q("SELECT COALESCE(SUM(amount),0) s FROM referral_rewards WHERE status='pending'").s,
      withdrawals_paid: q("SELECT COALESCE(SUM(amount),0) s FROM withdrawal_requests WHERE status='paid'").s
    }
  });
});

/* ================================================================== */
/* STATIC + SPA                                                        */
/* ================================================================== */
/* ---------- media library: banner/product images stored in the DB ---------- */
/* Render's free filesystem is ephemeral, so uploads live in the database and  */
/* are streamed back out here. Survives redeploys and works with Turso.        */

const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
const MEDIA_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

app.post('/api/admin/media', requireAdmin, (req, res) => {
  const { filename, data_url } = req.body || {};
  if (!data_url || typeof data_url !== 'string' || !data_url.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Upload a PNG, JPG, WebP or GIF image' });
  }
  const m = data_url.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
  if (!m) return res.status(400).json({ error: 'Malformed image data' });
  const mime = m[1].toLowerCase();
  const ext = MEDIA_TYPES[mime];
  if (!ext) return res.status(400).json({ error: 'Supported formats: PNG, JPG, WebP, GIF' });

  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) return res.status(400).json({ error: 'Empty image file' });
  if (buf.length > MEDIA_MAX_BYTES) {
    return res.status(413).json({ error: `Image is ${(buf.length / 1048576).toFixed(1)} MB — maximum is 5 MB` });
  }
  if (!imageSignatureOk(buf, mime))
    return res.status(400).json({ error: 'Image file is not a real PNG/JPG/WebP/GIF' });

  const clean = String(filename || 'image').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const info = db.prepare('INSERT INTO media_assets(filename,mime,bytes,data,uploaded_by) VALUES(?,?,?,?,?)')
    .run(clean, mime, buf.length, buf, req.user.id);
  const id = info.lastInsertRowid;
  audit(req.user.id, 'media.upload', 'media', id, { filename: clean, bytes: buf.length });
  res.json({ ok: true, id, url: `/media/${id}`, bytes: buf.length, mime });
});

app.get('/media/:id', (req, res) => {
  const row = db.prepare('SELECT mime, data FROM media_assets WHERE id=?').get(num(req.params.id));
  if (!row) return res.status(404).send('Not found');
  res.setHeader('Content-Type', row.mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(Buffer.from(row.data));
});

app.get('/api/admin/media', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT id, filename, mime, bytes, created_at FROM media_assets ORDER BY id DESC').all()
    .map(m => ({ ...m, url: `/media/${m.id}` })));
});

app.delete('/api/admin/media/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT id FROM media_assets WHERE id=?').get(num(req.params.id));
  if (!row) return res.status(404).json({ error: 'Not found' });
  db.prepare('DELETE FROM media_assets WHERE id=?').run(num(req.params.id));
  audit(req.user.id, 'media.delete', 'media', req.params.id, null);
  res.json({ ok: true });
});

/* ================================================================== */
/* SEO (2026-12-13): dynamic robots.txt + sitemap.xml from the live DB
   so Google/Bing always see every active product (the old static
   sitemap was frozen at 860 URLs on 2026-12-11). Defined before the
   static middleware so these win over client/public copies.        */
/* ================================================================== */
const SEO_STATIC_PAGES = [
  ['/', '1.0'], ['/shops', '0.9'], ['/reseller-portal', '0.9'], ['/products', '0.9'], ['/usa', '0.8'],
  ['/collections', '0.8'], ['/books', '0.8'],
  ['/vouchers', '0.7'], ['/referral', '0.7'], ['/help', '0.6'], ['/about', '0.6'],
  ['/legal/terms', '0.3'], ['/legal/privacy', '0.3'], ['/legal/returns', '0.3']
];
app.get('/robots.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /dashboard',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /wishlist',
    'Disallow: /login',
    'Disallow: /register',
    'Disallow: /reset-password',
    'Disallow: /search',
    'Disallow: /api/',
    'Disallow: /go/',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    ''
  ].join('\n'));
});
app.get('/sitemap.xml', (_req, res) => {
  try {
    const escXml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const today = new Date().toISOString().slice(0, 10);
    let urls = SEO_STATIC_PAGES.map(([p, pr]) =>
      `  <url><loc>${escXml(SITE_URL + p)}</loc><lastmod>${today}</lastmod><priority>${pr}</priority></url>`);
    for (const c of db.prepare('SELECT slug FROM categories WHERE visible=1 ORDER BY sort_order, id').all()) {
      urls.push(`  <url><loc>${escXml(`${SITE_URL}/category/${c.slug}`)}</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`);
    }
    for (const slug of ['all-products','under-299','under-499','winter-essentials-under-999','winter-gifts-under-500','best-value','under-200','best-deals','books']) {
      urls.push(`  <url><loc>${escXml(`${SITE_URL}/collections/${slug}`)}</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`);
    }
    try {
      for (const sh of db.prepare('SELECT slug FROM reseller_shops WHERE active=1 AND listed=1 ORDER BY sort_order').all()) {
        urls.push(`  <url><loc>${escXml(`${SITE_URL}/shop/${sh.slug}`)}</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`);
      }
    } catch { /* publisher tables absent on very old DBs */ }
    try {
      for (const u of db.prepare('SELECT name FROM usa_affiliate_products WHERE active = 1 ORDER BY section, sort_order, id').all()) {
        urls.push(`  <url><loc>${escXml(`${SITE_URL}/usa/p/${slugifyUsa(u.name)}`)}</loc><lastmod>${today}</lastmod><priority>0.7</priority></url>`);
      }
    } catch { /* usa table absent on very old DBs — sitemap still works */ }
    const blogSlugs = new Set(['small-kitchen-organization-ideas','kitchen-gadgets-worth-it-small-kitchen','small-apartment-storage-ideas','prayer-corner-small-apartment','reading-nook-small-spaces','cozy-corner-bedroom-no-renovation']);
    try { for (const r of db.prepare('SELECT slug FROM usa_blog_posts WHERE published = 1').all()) blogSlugs.add(r.slug); } catch { /* table absent on very old DBs */ }
    for (const slug of blogSlugs) {
      urls.push(`  <url><loc>${escXml(`${SITE_URL}/usa/blog/${slug}`)}</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`);
    }
    urls.push(`  <url><loc>${escXml(`${SITE_URL}/usa/blog`)}</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>`);
    const products = db.prepare(
      "SELECT slug, created_at FROM products WHERE status='active' AND product_type='direct' ORDER BY id").all();
    for (const p of products) {
      const lastmod = String(p.created_at || today).slice(0, 10);
      urls.push(`  <url><loc>${escXml(`${SITE_URL}/product/${p.slug}`)}</loc><lastmod>${lastmod}</lastmod><priority>0.6</priority></url>`);
    }
    /* Search Console "Page with redirect": sitemap must contain each
       canonical, indexable URL exactly once (duplicate USA slugs and
       alias pages caused redirect/canonical exclusions). */
    const seenLoc = new Set();
    urls = urls.filter(line => {
      const loc = (line.match(/<loc>([^<]+)<\/loc>/) || [])[1];
      if (!loc || seenLoc.has(loc)) return false;
      seenLoc.add(loc); return true;
    });
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  } catch (e) {
    console.error('sitemap error', e.message);
    res.status(500).send('sitemap error');
  }
});

/* Google Shopping / Merchant Center product feed (2026-12-23).
   Search Console told Huzaif 495 active products are not on the Search
   Shopping tab. A feed alone does not publish listings: the parent
   still has to add this URL as a data source in Merchant Center
   (free listings, target country Bangladesh, language English) and
   finish business/shipping/returns settings there. This endpoint
   keeps the catalogue side correct and always current: direct,
   active products only, real sell price (old_price becomes the
   pre-sale price only when it is genuinely higher, matching the
   product page), real stock, absolute image URLs, delivery charge
   ৳120 for BD in the feed (no Dhaka region block). No buy cost, supplier or profit
   fields ever leave through here. */
const GOOGLE_PRODUCT_CATEGORY = {
  'mens-fashion': 'Apparel & Accessories > Clothing',
  'womens-fashion': 'Apparel & Accessories > Clothing',
  'kids-baby': 'Baby & Toddler',
  'winter-collection': 'Apparel & Accessories > Clothing',
  'electronics': 'Electronics',
  'mobile-accessories': 'Electronics > Communications > Telephony > Mobile Phone Accessories',
  'home-kitchen': 'Home & Garden > Kitchen & Dining',
  'watches': 'Apparel & Accessories > Jewelry > Watches',
  'bags-accessories': 'Apparel & Accessories > Handbags, Wallets & Cases',
  'beauty-cosmetics': 'Health & Beauty',
  'beauty-care': 'Health & Beauty',
  'personal-care': 'Health & Beauty > Personal Care',
  'sports-outdoors': 'Sporting Goods',
  'books': 'Media > Books'
};
app.get(['/google-shopping-feed.xml', '/merchant-feed.xml'], (_req, res) => {
  try {
    const escXml = (v) => String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    const abs = (u) => (!u ? '' : (/^https?:\/\//.test(u) ? u : SITE_URL + (u.startsWith('/') ? u : '/' + u)));
    const rows = db.prepare(
      `SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.status='active' AND p.product_type='direct' AND p.price > 0
       ORDER BY p.id`).all();
    const items = [];
    for (const p of rows) {
      const imgs = parseImages(p).map(abs).filter(Boolean);
      const title = String(p.name_en || p.name_bn || '').replace(/\s+/g, ' ').trim().slice(0, 150);
      const desc = String(p.desc_en || p.desc_bn || title).replace(/\s+/g, ' ').trim().slice(0, 5000);
      if (!title || !desc || !imgs.length || !p.slug) continue;
      const onSale = Number(p.old_price || 0) > Number(p.price);
      const ship = (region, price, minT, maxT) => [
        '      <g:shipping>',
        '        <g:country>BD</g:country>',
        region ? `        <g:region>${region}</g:region>` : '',
        '        <g:service>Standard</g:service>',
        `        <g:price>${price.toFixed(2)} BDT</g:price>`,
        `        <g:min_transit_time>${minT}</g:min_transit_time>`,
        `        <g:max_transit_time>${maxT}</g:max_transit_time>`,
        '      </g:shipping>'
      ].filter(Boolean).join('\n');
      items.push([
        '    <item>',
        `      <g:id>ribhlife-${p.id}</g:id>`,
        `      <g:title>${escXml(title)}</g:title>`,
        `      <g:description>${escXml(desc)}</g:description>`,
        `      <g:link>${escXml(`${SITE_URL}/product/${p.slug}`)}</g:link>`,
        `      <g:image_link>${escXml(imgs[0])}</g:image_link>`,
        ...imgs.slice(1, 11).map(u => `      <g:additional_image_link>${escXml(u)}</g:additional_image_link>`),
        '      <g:condition>new</g:condition>',
        `      <g:availability>${Number(p.stock || 0) > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>`,
        `      <g:price>${Number(onSale ? p.old_price : p.price).toFixed(2)} BDT</g:price>`,
        onSale ? `      <g:sale_price>${Number(p.price).toFixed(2)} BDT</g:sale_price>` : '',
        '      <g:brand>RibhLife</g:brand>',
        '      <g:identifier_exists>no</g:identifier_exists>',
        GOOGLE_PRODUCT_CATEGORY[p.cat_slug]
          ? `      <g:google_product_category>${escXml(GOOGLE_PRODUCT_CATEGORY[p.cat_slug])}</g:google_product_category>` : '',
        p.cat_name ? `      <g:product_type>${escXml(p.cat_name)}</g:product_type>` : '',
        ship('', 120, 3, 6),
        '    </item>'
      ].filter(Boolean).join('\n'));
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>RibhLife</title>\n    <link>${escXml(SITE_URL)}</link>\n    <description>RibhLife products — cash on delivery all over Bangladesh</description>\n${items.join('\n')}\n  </channel>\n</rss>\n`);
  } catch (e) {
    console.error('google shopping feed error', e.message);
    res.status(500).send('feed error');
  }
});

/* IndexNow key file (Bing/Yandex instant indexing). Key is public by
   design — it only proves domain ownership to IndexNow endpoints. */
const INDEXNOW_KEY = 'ribhlife-indexnow-7f3a9c2e5b1d48a6';
app.get(`/${INDEXNOW_KEY}.txt`, (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(INDEXNOW_KEY);
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
/* redirect:false on every static mount — serve-static otherwise 301s a
   directory request to add a trailing slash (/products -> /products/),
   and the SPA handler below strips trailing slashes back off
   (/products/ -> /products): an infinite redirect loop on any route
   that shares a name with a folder in client/public (products,
   partners, banners, ...). With redirect:false the bare directory
   path falls through to the SPA shell; files inside still serve. */
app.use('/uploads', express.static(UPLOAD_DIR, { redirect: false }));
app.use('/banners', express.static(path.join(CLIENT_DIST, 'banners'), {
  redirect: false,
  setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache, must-revalidate')
}));
if (fs.existsSync(CLIENT_DIST)) {
  /* Cache-bust (2026-12-13): Huzaif's phone kept serving the old design
     because the HTML shell had no Cache-Control, so mobile Chrome
     heuristically cached index.html and kept loading the old hashed
     JS/CSS. HTML must never be cached; hashed /assets are immutable;
     everything else (logos, banners, favicon) revalidates. */
  app.use(express.static(CLIENT_DIST, {
    index: false,
    redirect: false,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
    }
  }));

  /*
   * SPA shell with per-page OpenGraph tags.
   *
   * Crawlers (Facebook, WhatsApp, Messenger, Slack) do not run JavaScript, so
   * client-side tags would never be seen. We read the base index.html once and
   * inject og/twitter tags for the requested product before sending it.
   * Any unknown path still returns the app shell (200), so refreshing a deep
   * link never 404s.
   */
  let indexHtml = '';
  try { indexHtml = fs.readFileSync(path.join(CLIENT_DIST, 'index.html'), 'utf8'); } catch { indexHtml = ''; }
  /* Per-deploy build id appended to asset URLs so a phone holding an old
     index.html in cache still requests fresh JS/CSS after each deploy. */
  const BUILD_ID = (process.env.RENDER_GIT_COMMIT || '').slice(0, 8)
    || (() => { try { return String(Math.floor(fs.statSync(path.join(CLIENT_DIST, 'index.html')).mtimeMs)); } catch { return '1'; } })();
  indexHtml = indexHtml.replace(/(\/assets\/[^"'\s]+\.(?:js|css))/g, `$1?v=${BUILD_ID}`);

  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* Render terminates TLS at its proxy, so req.protocol is 'http' here.
     Trust x-forwarded-proto so og:url / og:image are real https URLs for crawlers. */
  const siteOrigin = (req) => {
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || req.protocol;
    return `${proto}://${req.get('host')}`;
  };

  const NOINDEX_PATHS = ['/admin', '/dashboard', '/cart', '/checkout', '/wishlist',
    '/login', '/register', '/signup', '/reset-password', '/search', '/account', '/orders'];
  const absUrl = (u) => (!u ? '' : (/^https?:\/\//.test(u) ? u : SITE_URL + (u.startsWith('/') ? u : '/' + u)));

  function renderShell(req, res, og, status = 200) {
    if (!indexHtml) return res.status(500).send('Client build missing');
    const origin = SITE_URL;
    const canonical = og.canonical || origin + (req.path === '/' ? '/' : req.path.replace(/\/$/, ''));
    const image = absUrl(og.image);
    const noindex = status !== 200 || og.noindex || NOINDEX_PATHS.some(p => req.path === p || req.path.startsWith(p + '/'));
    const tags = [
      `<meta name="description" content="${esc(og.description)}" />`,
      `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'}" />`,
      `<meta property="og:type" content="${esc(og.type || 'website')}" />`,
      `<meta property="og:site_name" content="RibhLife" />`,
      `<meta property="og:locale" content="en_BD" />`,
      `<meta property="og:title" content="${esc(og.title)}" />`,
      `<meta property="og:description" content="${esc(og.description)}" />`,
      `<meta property="og:url" content="${esc(canonical)}" />`,
      image ? `<meta property="og:image" content="${esc(image)}" />` : '',
      image.includes('og-ribhlife-logo-v3') ? '<meta property="og:image:width" content="1200" />' : '',
      image.includes('og-ribhlife-logo-v3') ? '<meta property="og:image:height" content="630" />' : '',
      image ? `<meta property="og:image:alt" content="${esc(og.title)}" />` : '',
      `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${esc(og.title)}" />`,
      `<meta name="twitter:description" content="${esc(og.description)}" />`,
      image ? `<meta name="twitter:image" content="${esc(image)}" />` : '',
      status === 200 ? `<link rel="canonical" href="${esc(canonical)}" />` : '',
      og.schema ? `<script type="application/ld+json">${JSON.stringify(og.schema).replace(/</g, '\\u003c')}</script>` : '',
      `<title>${esc(og.title)}</title>`
    ].filter(Boolean).join('\n    ');

    // swap the default <title> out and inject our tags before </head>
    const html = indexHtml
      .replace(/<title>[\s\S]*?<\/title>/, '')
      .replace(/<link rel="canonical"[^>]*>\s*/g, '')
      .replace(/<meta name="description"[^>]*>\s*/g, '')
      .replace(/<meta name="robots"[^>]*>\s*/g, '')
      .replace(/<meta (?:property="og:[^"]*"|name="twitter:[^"]*")[^>]*>\s*/g, '')
      .replace('</head>', `    ${tags}\n  </head>`);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.status(status).send(html);
  }

  const money = (n) => `৳${Number(n || 0).toLocaleString('en-US')}`;

  const renderNotFound = (req, res) => renderShell(req, res, {
    title: 'Page not found | RibhLife',
    description: 'This page does not exist on RibhLife. Browse the store for cash-on-delivery shopping.',
    image: '/og-ribhlife-logo-v3.png', type: 'website', noindex: true
  }, 404);

  app.get('/product/:slug', (req, res, next) => {
    try {
      const p = db.prepare(
        `SELECT p.*, c.name_en AS cat_name FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.slug = ? AND p.status = 'active'`).get(req.params.slug);
      if (!p) return renderNotFound(req, res);
      const imgs = parseImages(p);
      const first = imgs[0] || '';
      const desc = (p.desc_en || '').replace(/\s+/g, ' ').slice(0, 180);
      const reviewAgg = db.prepare(
        "SELECT COUNT(*) AS n, AVG(rating) AS avg FROM reviews WHERE product_id=? AND status='approved'").get(p.id);
      /* Merchant-listing structured data (2026-12-23): Google Shopping
         needs shipping + returns alongside price/availability, and
         every gallery image, not just the first. Delivery is the real
         site rule (৳60 Dhaka 2–4 days, ৳120 outside 3–6 days); the
         return window is the live setting, never a guessed number.
         Affiliate products are sold by the partner, not RibhLife, so
         they get no Offer claiming RibhLife as seller. */
      const returnDays = num(getSetting('return_period_days', 7), 7);
      const shipDetail = (region, price, minT, maxT) => ({
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: price, currency: 'BDT' },
        shippingDestination: {
          '@type': 'DefinedRegion', addressCountry: 'BD',
          ...(region ? { addressRegion: region } : {})
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: minT, maxValue: maxT, unitCode: 'DAY' }
        }
      });
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.name_en,
        description: (p.desc_en || '').replace(/\s+/g, ' ').trim() || p.name_en,
        sku: `ribhlife-${p.id}`,
        ...(p.cat_name ? { category: p.cat_name } : {}),
        brand: { '@type': 'Brand', name: 'RibhLife' },
        ...(imgs.length ? { image: imgs.slice(0, 10).map(absUrl) } : {}),
        ...(p.product_type === 'direct' && Number(p.price || 0) > 0 ? {
          offers: {
            '@type': 'Offer',
            url: `${SITE_URL}/product/${p.slug}`,
            priceCurrency: 'BDT',
            price: Number(p.price || 0),
            priceValidUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
            availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            seller: { '@type': 'Organization', name: 'RibhLife' },
            shippingDetails: [shipDetail('Dhaka', 60, 2, 4), shipDetail('', 120, 3, 6)],
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'BD',
              returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
              merchantReturnDays: returnDays,
              merchantReturnLink: `${SITE_URL}/legal/returns`
            }
          }
        } : {}),
        ...(reviewAgg && reviewAgg.n > 0 ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(reviewAgg.avg).toFixed(1),
            reviewCount: reviewAgg.n
          }
        } : {})
      };
      renderShell(req, res, {
        type: 'product',
        title: `${p.name_en} — ${money(p.price)} | RibhLife`,
        description: p.product_type === 'affiliate'
          ? `${desc} Partner deal via ${p.merchant || 'FabriLife'}.`
          : `${desc} Cash on delivery all over Bangladesh. Delivery charge ৳60 inside Dhaka, ৳120 outside Dhaka.`,
        image: first,
        schema
      });
    } catch { next(); }
  });

  app.get(/^\/(?!api|go|uploads|media).*/, (req, res) => {
    const path_ = req.path;
    /* Missing hashed asset / static file must 404, never return the HTML
       shell (browser would run HTML as JS; Google flags it Soft 404). */
    if (path_.startsWith('/assets/')) return res.status(404).send('Not found');
    const lastSeg = path_.split('/').pop() || '';
    if (/\.[a-z0-9]{2,8}$/i.test(lastSeg)) return res.status(404).send('Not found');
    /* Trailing-slash variants -> one canonical URL. */
    if (path_.length > 1 && path_.endsWith('/')) {
      const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      return res.redirect(301, path_.replace(/\/+$/, '') + qs);
    }
    /* Old/guessed URLs: real 301s instead of SPA 200s (Soft 404 fix,
       Search Console 2026-12-17). */
    const REDIRECTS = {
      '/how-it-works': '/reseller', '/cashback': '/reseller', '/account': '/dashboard',
      '/terms': '/legal/terms', '/privacy': '/legal/privacy',
      '/return-policy': '/legal/returns', '/orders': '/dashboard/orders',
      '/shop': '/shops', '/store': '/shops', '/stores': '/shops',
      '/partner-deals': '/shops', '/partners': '/reseller', '/refer': '/referral',
      '/support': '/dashboard/support', '/profile': '/dashboard/profile'
    };
    if (REDIRECTS[path_]) return res.redirect(301, REDIRECTS[path_]);
    const base = {
      title: 'RibhLife — Profit in Every Step',
      description: 'RibhLife — Profit in Every Step. Bangladesh publisher network: 5 separate shops, tracking links and coupons, commission on delivered orders, cash on delivery.',
      /* Actual RibhLife logo (2026-12-13): v2 filename so Google/social
         caches drop the old logo instead of reusing the cached URL. */
      image: '/og-ribhlife-logo-v3.png',
      type: 'website',
      schema: [
        {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'RibhLife',
          alternateName: 'RibhLife Bangladesh',
          slogan: 'Profit in Every Step',
          url: `${SITE_URL}/`,
          logo: {
            '@type': 'ImageObject',
            url: `${SITE_URL}/ribhlife-logo-v3.png`,
            contentUrl: `${SITE_URL}/ribhlife-logo-v3.png`,
            width: 1200,
            height: 447,
            caption: 'RibhLife — Profit in Every Step'
          },
          image: `${SITE_URL}/og-ribhlife-logo-v3.png`,
          email: 'ribhlife@gmail.com',
          areaServed: 'BD',
          sameAs: [
            'https://www.facebook.com/profile.php?id=61597288111447',
            'https://www.instagram.com/ribhlife',
            'https://www.tiktok.com/@ribhlife.com',
            'https://whatsapp.com/channel/0029Vb9VxTB3gvWTqAyM0n2d'
          ]
        },
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'RibhLife',
          url: `${SITE_URL}/`,
          inLanguage: ['en', 'bn'],
          potentialAction: {
            '@type': 'SearchAction',
            target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
            'query-input': 'required name=search_term_string'
          }
        }
      ]
    };
    /* reseller.ribhlife.com root = publisher website entry, not the
       customer shop (same app, separate front door). */
    const reqHost = String(req.get('host') || '').split(':')[0].toLowerCase();
    if (reqHost.startsWith('reseller.') && (path_ === '/' || path_ === '')) {
      return renderShell(req, res, { ...base,
        title: 'RibhLife Publisher Website — Login',
        description: 'RibhLife publishers log in here: separate publisher website for your panel, products, links, orders and earnings.',
        canonical: 'https://reseller.ribhlife.com/' });
    }
    if (path_ === '/' || path_ === '') return renderShell(req, res, base);
    const seg = path_.split('/').filter(Boolean);
    const exact = {
      '/amazon-finds': 'Amazon Finds — home & kitchen picks | Ribhly',
      '/usa': 'Ribhly — Amazon, AliExpress & Etsy finds',
      '/vouchers': 'Vouchers & offers | RibhLife',
      '/shops': 'Shop Directory | RibhLife',
      '/products': 'All products | RibhLife',
      '/books': 'Books — order books online in Bangladesh | RibhLife',
      '/collections': 'Collections | RibhLife',
      '/referral': 'Refer & Earn | RibhLife',
      '/reseller': 'Publisher Panel | RibhLife',
      '/reseller-portal': 'RibhLife Publisher Website — Login',
      '/shop-owner': 'Shop Owner Panel | RibhLife',
      '/help': 'Help & Support | RibhLife',
      '/about': 'About RibhLife — Profit in Every Step',
      '/search': 'Search products | RibhLife',
      '/cart': 'Cart | RibhLife', '/checkout': 'Checkout | RibhLife',
      '/wishlist': 'Wishlist | RibhLife', '/login': 'Login | RibhLife',
      '/register': 'Create account | RibhLife', '/signup': 'Create account | RibhLife',
      '/reset-password': 'Reset password | RibhLife',
      '/admin-denied': 'Admin access | RibhLife'
    };
    /* Direct product link (Pinterest pin -> exact product): real
       product gets its own title/OG image; an unknown slug still
       lands on the USA page (customer sees all finds) but noindex,
       so it never becomes a soft-404 in Search Console. */
    if ((seg[0] === 'usa' || seg[0] === 'amazon-finds') && seg[1] === 'p' && seg.length === 3) {
      let u = null;
      try { u = findUsaBySlug(seg[2]); } catch { /* fall through to generic USA shell */ }
      if (u) return renderShell(req, res, {
        ...base, type: 'product',
        title: `${u.name} | Ribhly`,
        description: `${u.name} — curated USA find on Ribhly. Affiliate link: Ribhly may earn a commission from qualifying purchases, at no extra cost to you. #ad`,
        image: u.image_url || base.image
      });
      return renderNotFound(req, res);
    }
    if (path_ === '/usa' || path_ === '/amazon-finds' || path_ === '/usa/amazon-finds') return renderShell(req, res, { ...base, canonical: `${SITE_URL}/usa`, title: exact['/usa'], description: 'Ribhly — curated Amazon, AliExpress & Etsy finds for shoppers in the USA. Affiliate links: Ribhly may earn a commission from qualifying purchases, at no extra cost to you. #ad' });
    /* USA blog (2026-12-21): index + known articles are real 200 pages
       for Google; unknown blog slug stays a real 404. */
    const BLOG_ARTICLES = {
      'small-kitchen-organization-ideas': '9 Small Kitchen Organization Ideas That Actually Save Space',
      'kitchen-gadgets-worth-it-small-kitchen': 'Kitchen Gadgets That Earn Their Counter Space in a Small Kitchen',
      'small-apartment-storage-ideas': 'Small Apartment Storage Ideas for Shoes, Makeup, and Everyday Clutter',
      'prayer-corner-small-apartment': 'How to Create a Peaceful Prayer Corner in a Small Apartment',
      'reading-nook-small-spaces': '7 Cozy Reading Nook Ideas for Small Spaces',
      'cozy-corner-bedroom-no-renovation': 'How to Make a Cozy Corner in Your Bedroom (No Renovation)'
    };
    if (path_ === '/usa/blog') return renderShell(req, res, { ...base, type: 'website',
      canonical: `${SITE_URL}/usa/blog`,
      title: 'Cozy Corners & Small-Space Ideas | Ribhly Blog',
      description: 'Small-space ideas that work: kitchen organization, apartment storage, prayer corners and cozy reading nooks. Affiliate links: Ribhly may earn a commission from qualifying purchases, at no extra cost to you. #ad' });
    if (seg[0] === 'usa' && seg[1] === 'blog' && seg.length === 3) {
      let blogTitle = BLOG_ARTICLES[seg[2]];
      if (!blogTitle) { try { blogTitle = db.prepare('SELECT title FROM usa_blog_posts WHERE slug = ? AND published = 1').get(seg[2])?.title; } catch { /* ignore */ } }
      if (!blogTitle) return renderNotFound(req, res);
      return renderShell(req, res, { ...base, type: 'article',
        canonical: `${SITE_URL}/usa/blog/${seg[2]}`,
        title: `${blogTitle} | Ribhly Blog`,
        description: `${blogTitle} — practical small-space ideas from Ribhly. Affiliate links: Ribhly may earn a commission from qualifying purchases, at no extra cost to you. #ad` });
    }
    if (path_ === '/reseller-portal') return renderShell(req, res, { ...base, title: exact[path_],
      description: 'RibhLife publishers log in here: separate publisher website for your panel, products, links, orders and earnings.' });
    if (exact[path_]) return renderShell(req, res, { ...base, title: exact[path_] });
    /* Publisher tracking link (/r/<code>/<slug>) redirects buyers AND
       preview crawlers (WhatsApp/Facebook) to /reseller/order/<slug>.
       That page must preview as the PRODUCT — its own photo, name and
       price — not the generic Publisher Panel logo (Huzaif 2026-12-25:
       shared product link showed the RibhLife logo). Markup/discount in
       the link are reflected so the preview price matches checkout. */
    if (seg[0] === 'reseller' && seg[1] === 'order' && seg.length === 3) {
      let p = null;
      try { p = db.prepare("SELECT * FROM products WHERE slug=? AND status='active'").get(seg[2]); } catch { /* ignore */ }
      if (p) {
        const mk = Math.min(1000, Math.max(0, Math.round((Number(req.query.markup) || 0) / 10) * 10));
        const price = Math.max(0, Number(p.price || 0) + mk - (req.query.discount === '50' ? 50 : 0));
        const desc = (p.desc_en || '').replace(/\s+/g, ' ').slice(0, 180);
        return renderShell(req, res, {
          type: 'product', noindex: true,
          canonical: `${SITE_URL}/product/${p.slug}`,
          title: `${p.name_en} — ${money(price)} | RibhLife`,
          description: `${desc} Cash on delivery all over Bangladesh. Delivery charge ৳60 inside Dhaka, ৳120 outside Dhaka.`,
          image: parseImages(p)[0] || base.image
        });
      }
    }
    if (seg[0] === 'reseller' && seg.length <= 3) {
      return renderShell(req, res, { ...base, title: 'Publisher Panel | RibhLife',
        description: 'RibhLife Publisher Network: 5 separate shops, tracking link and coupon for publishers, commission on every delivered order.' });
    }
    /* Shop storefront: real shop name in the title (was falling through
       to the 404 shell); unknown slug is a real 404. */
    if (seg[0] === 'shop' && seg.length === 2) {
      let shop = null;
      try { shop = db.prepare('SELECT name, niche_bn FROM reseller_shops WHERE slug=? AND active=1').get(seg[1]); } catch { /* ignore */ }
      if (!shop) return renderNotFound(req, res);
      return renderShell(req, res, { ...base, title: `${shop.name} | RibhLife`,
        description: `${shop.name} on RibhLife — cash on delivery all over Bangladesh. Delivery charge ৳60 inside Dhaka, ৳120 outside Dhaka.` });
    }
    /* Publisher storefront: real store name in the title; unknown or
       inactive slug is a real 404 (was falling through to 404 shell). */
    if (seg[0] === 'store' && seg.length === 2) {
      let store = null;
      try { store = db.prepare(`SELECT rp.store_name, rp.display_name, u.full_name FROM reseller_profiles rp
        JOIN users u ON u.id=rp.user_id WHERE rp.store_slug=? AND rp.status='active'`).get(seg[1]); } catch { /* ignore */ }
      if (!store) return renderNotFound(req, res);
      const storeName = store.store_name || store.display_name || store.full_name || 'RibhLife Store';
      return renderShell(req, res, { ...base, title: `${storeName} | RibhLife`,
        description: `${storeName} on RibhLife — cash on delivery all over Bangladesh. Delivery charge ৳60 inside Dhaka, ৳120 outside Dhaka.` });
    }
    if (seg[0] === 'stores' && seg.length === 2) {
      let shop = null;
      try { shop = db.prepare('SELECT slug FROM reseller_shops WHERE slug=? AND active=1').get(seg[1]); } catch { /* ignore */ }
      return res.redirect(301, shop ? `/shop/${shop.slug}` : '/shops');
    }
    if (seg[0] === 'collections' && seg.length === 2) {
      const COLLECTIONS = ['all-products','under-299','under-499','winter-essentials-under-999','winter-gifts-under-500','best-value','under-200','best-deals','books'];
      if (!COLLECTIONS.includes(seg[1])) return renderNotFound(req, res);
      const colName = seg[1].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      return renderShell(req, res, { ...base, title: `${colName} Collection | RibhLife` });
    }
    if (seg[0] === 'category' && seg.length === 2) {
      let catName = '';
      try { catName = (db.prepare('SELECT name_en FROM categories WHERE slug=? AND visible=1').get(seg[1]) || {}).name_en || ''; } catch { /* ignore */ }
      if (!catName) return renderNotFound(req, res);
      return renderShell(req, res, { ...base, title: `${catName} — cash on delivery in Bangladesh | RibhLife` });
    }
    if (seg[0] === 'legal' && seg.length === 2) {
      const LEGAL_TITLES = {
        terms: 'Terms of Service | RibhLife', privacy: 'Privacy Policy | RibhLife',
        returns: 'Return & Refund Policy | RibhLife', affiliate: 'Affiliate Disclosure | RibhLife',
        cashback: 'Cashback Policy | RibhLife', network: 'Publisher Network Terms | RibhLife',
        fraud: 'Fraud Rules | RibhLife'
      };
      if (!LEGAL_TITLES[seg[1]]) return renderNotFound(req, res);
      return renderShell(req, res, { ...base, title: LEGAL_TITLES[seg[1]] });
    }
    if (seg[0] === 'dashboard') {
      const DASH_TITLES = {
        orders: 'My Orders | RibhLife', 'book-requests': 'Book Requests | RibhLife',
        wallet: 'Wallet | RibhLife', referral: 'Referral | RibhLife',
        notifications: 'Notifications | RibhLife', profile: 'My Profile | RibhLife',
        security: 'Security | RibhLife', addresses: 'Saved Addresses | RibhLife',
        wishlist: 'Wishlist | RibhLife', coupons: 'Coupons | RibhLife',
        settings: 'Account Settings | RibhLife', support: 'Support | RibhLife',
        refunds: 'Refund History | RibhLife', withdrawals: 'Withdrawals | RibhLife'
      };
      if (seg.length === 1) return renderShell(req, res, { ...base, title: 'My account | RibhLife' });
      if (seg.length === 2 && DASH_TITLES[seg[1]]) {
        return renderShell(req, res, { ...base, title: DASH_TITLES[seg[1]] });
      }
      if (seg.length === 3 && seg[1] === 'orders') {
        return renderShell(req, res, { ...base, title: 'Order details | RibhLife' });
      }
      if (seg.length === 4 && seg[1] === 'orders' && (seg[3] === 'return' || seg[3] === 'review')) {
        return renderShell(req, res, { ...base, title: seg[3] === 'return' ? 'Return request | RibhLife' : 'Write a review | RibhLife' });
      }
      return renderNotFound(req, res);
    }
    if (seg[0] === 'admin') return renderShell(req, res, { ...base, title: 'Admin | RibhLife' });
    /* Anything else does not exist: real 404 (was 200 shell = Soft 404). */
    return renderNotFound(req, res);
  });
}

/* global error handler */
app.use((err, _req, res, _next) => {
  if (err && (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)))
    return res.status(400).json({ error: 'Invalid JSON' });
  if (err && err.type === 'entity.too.large')
    return res.status(413).json({ error: 'Request too large' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`RibhLife API listening on 0.0.0.0:${PORT}`);
  try { settle(); } catch (e) { console.error('settle error', e.message); }
});
