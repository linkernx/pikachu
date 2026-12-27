/* ==================================================================
   RESELLER NETWORK (Huzaif 2026-12-19) — Awin-like system on RibhLife.
   10 niche shops split from the existing direct catalogue
   (ShopBase/Mamun products). Publishers join with their normal
   RibhLife account, share tracking link/coupon, call the customer
   to confirm; RibhLife then system-confirms and manages the order.
   Commission = shop profit_share_pct of (sell - buy cost), credited
   only on delivered, reversed on return. Buy cost / supplier are
   NEVER returned to publishers or the public — admin only.
   Additive only: no existing table/route is changed.
   ================================================================== */
import crypto from 'node:crypto';
import { db, num, nowISO, audit, notify, verifyPassword } from './db.js';
import { approvalEmail, noticeEmail } from './emailTemplate.js';
import { buildStatementPdf, pdfText } from './pdf.js';

const SHOPS = [
  // slug, name, niche_bn, category slugs, icon
  ['techpulse-bd', 'TechPulse BD', 'গ্যাজেট', ['electronics', 'mobile-accessories'], '🔌'],
  ['rannaghor-hub', 'RannaGhor Hub', 'কিচেন ও ঘর', ['home-kitchen'], '🍳'],
  ['ghursaj', 'GhurSaj', 'ঘরের জিনিস', ['home-appliances', 'daily'], '🏠'],
  ['glownext-bd', 'GlowNext BD', 'বিউটি ও স্কিনকেয়ার', ['beauty-care'], '💄'],
  ['deshattire', 'DeshAttire', 'মেয়েদের পোশাক', ['womens-fashion'], '👗'],
  ['urbanthread-bd', 'UrbanThread BD', 'ছেলেদের পোশাক', ['mens-fashion'], '👔'],
  ['chotemoni', 'ChoteMoni', 'বাচ্চাদের শপ', ['kids-baby'], '🧸'],
  ['carrycraft', 'CarryCraft', 'ব্যাগ, জুতা ও এক্সেসরিজ', ['bags', 'shoes', 'watches'], '👜'],
  ['fitmove-bd', 'FitMove BD', 'ফিটনেস ও স্পোর্টস', ['health-fitness', 'sports'], '💪'],
  ['sheetbazar-bd', 'SheetBazar BD', 'শীতের পোশাক ও অন্যান্য', ['winter-collection', 'islamic', 'special'], '❄️'],
  ['boighor', 'Book Shop', 'বই', ['books'], '📚'],
];
const STATUSES = ['new', 'call_confirmed', 'system_confirmed', 'supplier_ordered', 'shipped', 'delivered', 'returned', 'cancelled'];
const CUSTOMER_CASHBACK_ENABLED = false; // temporary; publisher commission unchanged
const money = v => Math.round(num(v) * 100) / 100;

/* Upload magic-byte check: declared mime must match file signature. */
const imageSignatureOk = (buf, mime) => {
  if (!buf || buf.length < 12) return false;
  if (mime === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === 'image/gif') return buf.toString('ascii', 0, 4) === 'GIF8';
  if (mime === 'image/webp') return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  return false;
};
/* First product picture, whatever shape images were stored in:
   JSON array (normal), plain URL string, or array of objects.
   Top Performing Products must show the real picture (Huzaif
   2026-12-20, reference 16971) — never fall back to an icon
   while the product has a photo. */
const firstImage = raw => {
  if (!raw) return null;
  if (Array.isArray(raw)) return firstImage(raw[0]);
  if (typeof raw === 'object') return raw.url || raw.src || raw.image || null;
  const s = String(raw).trim();
  if (!s) return null;
  try { const v = JSON.parse(s); if (v !== s) return firstImage(v); } catch { /* plain URL */ }
  return s;
};
const productImageById = id => {
  if (!id) return null;
  try { return firstImage(db.prepare('SELECT images FROM products WHERE id=?').get(id)?.images); }
  catch { return null; }
};

/* Featured-slot order attribution (Huzaif 2026-12-21). Called from
   direct checkout (COD + payment-first session), publisher orders.
   Measurement only: never changes price, commission, deposit or
   validation. A slot counts only when the ordered product really is
   the featured product, or belongs to the featured shop, and the
   click marker is fresh (slot started, ended at most 7 days ago —
   the rl_feat cookie lifetime). No customer data is stored. */
export function recordFeaturedOrder({ slotId, orderType, orderId, orderCode, productIds }) {
  try {
    const id = Math.floor(num(slotId));
    if (!id || !orderId || !Array.isArray(productIds) || !productIds.length) return false;
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=?').get(id);
    if (!slot || slot.status !== 'approved') return false;
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() + 6 * 3600000 - 7 * 86400000).toISOString().slice(0, 10);
    if (slot.starts_on > today || slot.ends_on < weekAgo) return false;
    let productId = null;
    if (slot.target_type === 'product') {
      if (!productIds.map(Number).includes(slot.product_id)) return false;
      productId = slot.product_id;
    } else {
      const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(slot.shop_id);
      if (!shop) return false;
      const cats = JSON.parse(shop.category_slugs || '[]');
      for (const pid of productIds) {
        const p = db.prepare(`SELECT p.shop_id, c.slug AS cat_slug FROM products p
          LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=?`).get(Number(pid));
        if (!p) continue;
        const belongs = (shop.type || 'internal') === 'external'
          ? p.shop_id === shop.id
          : cats.includes(p.cat_slug);
        if (belongs) { productId = Number(pid); break; }
      }
      if (!productId) return false;
    }
    const info = db.prepare(`INSERT OR IGNORE INTO featured_order_attributions
      (slot_id,shop_id,product_id,order_type,order_id,order_code)
      VALUES(?,?,?,?,?,?)`).run(slot.id, slot.shop_id, productId,
      orderType === 'reseller' ? 'reseller' : 'direct', orderId, orderCode || null);
    return info.changes > 0;
  } catch { return false; }
}

/* Placement booking order attribution (storefront featured card
   click marker). Measurement only, same rules as featured slots. */
export function recordPlacementOrder({ bookingId, orderType, orderId, orderCode, productIds }) {
  try {
    const id = Math.floor(num(bookingId));
    if (!id || !orderId || !Array.isArray(productIds) || !productIds.length) return false;
    const bk = db.prepare('SELECT * FROM placement_bookings WHERE id=?').get(id);
    if (!bk || !['accepted', 'scheduled', 'posted', 'verified'].includes(bk.status))
      return false;
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() + 6 * 3600000 - 7 * 86400000).toISOString().slice(0, 10);
    if (bk.starts_on > today || bk.ends_on < weekAgo) return false;
    let productId = null;
    if (bk.target_type === 'product') {
      if (!productIds.map(Number).includes(bk.product_id)) return false;
      productId = bk.product_id;
    } else {
      const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(bk.shop_id);
      if (!shop) return false;
      const cats = JSON.parse(shop.category_slugs || '[]');
      for (const pid of productIds) {
        const p = db.prepare(`SELECT p.shop_id, c.slug AS cat_slug FROM products p
          LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=?`).get(Number(pid));
        if (!p) continue;
        const belongs = (shop.type || 'internal') === 'external'
          ? p.shop_id === shop.id : cats.includes(p.cat_slug);
        if (belongs) { productId = Number(pid); break; }
      }
      if (!productId) return false;
    }
    const info = db.prepare(`INSERT OR IGNORE INTO placement_order_attributions
      (booking_id,shop_id,product_id,order_type,order_id,order_code)
      VALUES(?,?,?,?,?,?)`).run(bk.id, bk.shop_id, productId,
      orderType === 'reseller' ? 'reseller' : 'direct', orderId, orderCode || null);
    return info.changes > 0;
  } catch { return false; }
}

export function registerReseller(app, { requireUser, requireAdmin, publicProduct, mailer = null, siteUrl = 'https://ribhlife.com' }) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS reseller_shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, niche_bn TEXT NOT NULL DEFAULT '',
    category_slugs TEXT NOT NULL DEFAULT '[]', icon TEXT NOT NULL DEFAULT '🏬',
    profit_share_pct REAL NOT NULL DEFAULT 60,
    active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS reseller_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'active',
    bkash_number TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS reseller_clicks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reseller_id INTEGER NOT NULL, product_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS reseller_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    shop_id INTEGER REFERENCES reseller_shops(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL DEFAULT '', qty INTEGER NOT NULL DEFAULT 1,
    sell_price REAL NOT NULL, buy_cost REAL, profit REAL NOT NULL DEFAULT 0,
    commission REAL NOT NULL DEFAULT 0, network_share REAL NOT NULL DEFAULT 0,
    delivery_charge REAL NOT NULL DEFAULT 0, total REAL NOT NULL DEFAULT 0,
    customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL, customer_area TEXT NOT NULL DEFAULT 'outside',
    status TEXT NOT NULL DEFAULT 'new',
    call_status TEXT NOT NULL DEFAULT 'pending',
    commission_status TEXT NOT NULL DEFAULT 'pending',
    admin_note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    delivered_at TEXT
  );
  CREATE TABLE IF NOT EXISTS reseller_payout_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    amount REAL NOT NULL, number TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS reseller_shop_joins (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'approved',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, shop_id)
  );
  CREATE TABLE IF NOT EXISTS reseller_payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    amount REAL NOT NULL, method TEXT NOT NULL DEFAULT 'bkash',
    number TEXT, status TEXT NOT NULL DEFAULT 'paid',
    note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`);
  try { db.exec('ALTER TABLE reseller_orders ADD COLUMN coupon_discount REAL NOT NULL DEFAULT 0'); } catch {}
  /* Awin-like order / tracking / account system (2026-12-19): additive
     columns + tables only, existing rows keep working. */
  const addCol = (t, c, def) => { try { db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); } catch {} };
  addCol('reseller_clicks', 'click_id', 'TEXT');
  addCol('reseller_clicks', 'shop_id', 'INTEGER');
  addCol('reseller_clicks', 'sub_id', 'TEXT');
  addCol('reseller_clicks', 'referrer', 'TEXT');
  addCol('reseller_clicks', 'user_agent', 'TEXT');
  addCol('reseller_orders', 'click_id', 'TEXT');
  addCol('reseller_orders', 'sub_id', 'TEXT');
  addCol('reseller_orders', 'source', "TEXT NOT NULL DEFAULT 'link'");
  addCol('reseller_orders', 'courier_name', 'TEXT');
  addCol('reseller_orders', 'tracking_code', 'TEXT');
  addCol('reseller_orders', 'validation_due_at', 'TEXT');
  addCol('reseller_orders', 'customer_user_id', 'INTEGER');
  addCol('reseller_orders', 'customer_cashback', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_profiles', 'display_name', 'TEXT');
  addCol('reseller_profiles', 'promotional_type', "TEXT NOT NULL DEFAULT 'social'");
  addCol('reseller_profiles', 'website_url', 'TEXT');
  addCol('reseller_profiles', 'payout_method', "TEXT NOT NULL DEFAULT 'bkash'");
  addCol('reseller_profiles', 'payout_threshold', 'REAL NOT NULL DEFAULT 500');
  /* Facebook-style publisher profile (Huzaif 2026-12-20): cover + profile
     picture + bio + location, all editable by the publisher themself. */
  addCol('reseller_profiles', 'avatar_url', 'TEXT');
  addCol('reseller_profiles', 'cover_url', 'TEXT');
  addCol('reseller_profiles', 'bio', 'TEXT');
  addCol('reseller_profiles', 'location', 'TEXT');
  addCol('reseller_shops', 'type', "TEXT NOT NULL DEFAULT 'internal'");
  addCol('reseller_shops', 'website_url', 'TEXT');
  addCol('reseller_shops', 'commission_note', 'TEXT');
  addCol('reseller_shops', 'owner_user_id', 'INTEGER');
  addCol('reseller_clicks', 'visitor_hash', 'TEXT');
  addCol('reseller_clicks', 'markup', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_clicks', 'discount', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'stock_reserved', 'INTEGER NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'guard_note', 'TEXT');
  addCol('reseller_payout_requests', 'admin_note', 'TEXT');
  addCol('reseller_payout_requests', 'decided_at', 'TEXT');
  addCol('reseller_payout_requests', 'method', "TEXT NOT NULL DEFAULT 'bkash'");
  addCol('reseller_payout_requests', 'payout_id', 'INTEGER');
  /* Team override + storefront + campaign markup (Huzaif 2026-12-20). */
  addCol('reseller_orders', 'markup', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'override_reseller_id', 'INTEGER');
  addCol('reseller_orders', 'override_amount', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'override_status', "TEXT NOT NULL DEFAULT 'none'");
  addCol('reseller_profiles', 'store_slug', 'TEXT');
  addCol('reseller_profiles', 'store_name', 'TEXT');
  addCol('reseller_profiles', 'store_whatsapp', 'TEXT');
  addCol('reseller_profiles', 'store_whatsapp_on', 'INTEGER NOT NULL DEFAULT 1');
  addCol('reseller_profiles', 'store_badge_on', 'INTEGER NOT NULL DEFAULT 1');
  addCol('reseller_profiles', 'default_markup', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_profiles', 'applied_at', 'TEXT');
  addCol('reseller_profiles', 'decided_at', 'TEXT');
  /* Brand verification checklist (Huzaif 2026-12-20, competitor inside):
     name-first start, then phone/WhatsApp + FB/website + logo, human
     approval before any shop/publishing exists. */
  addCol('brand_applications', 'phone_whatsapp', 'TEXT');
  addCol('brand_applications', 'logo_url', 'TEXT');
  addCol('reseller_shops', 'logo_url', 'TEXT');
  /* External FB/TikTok shop system (Huzaif 2026-12-20): sellers with no
     website get a RibhLife shop; OWNER packs/delivers (not RibhLife),
     owner sets commission per product, split publisher 70 / RibhLife 30,
     no join fee, delivered only, return = no commission. Deposit is
     optional/later (admin-adjusted balance, default 0). */
  addCol('brand_applications', 'facebook_url', 'TEXT');
  addCol('brand_applications', 'tiktok_url', 'TEXT');
  addCol('reseller_shops', 'facebook_url', 'TEXT');
  addCol('reseller_shops', 'tiktok_url', 'TEXT');
  addCol('reseller_shops', 'owner_phone', 'TEXT');
  addCol('reseller_shops', 'deposit_balance', 'REAL NOT NULL DEFAULT 0');
  addCol('products', 'shop_id', 'INTEGER');
  addCol('products', 'owner_user_id', 'INTEGER');
  addCol('products', 'owner_commission', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'owner_user_id', 'INTEGER');
  addCol('reseller_orders', 'owner_commission_total', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'fulfillment', "TEXT NOT NULL DEFAULT 'ribhlife'");
  /* Full Awin-like network (Huzaif 2026-12-20 "Purota koro"): brand
     deposit wallet with auto-deduct on validation, program terms,
     commission tiers, deposit top-up requests. */
  addCol('reseller_shops', 'cookie_days', 'INTEGER NOT NULL DEFAULT 30');
  addCol('reseller_shops', 'validation_days', 'INTEGER NOT NULL DEFAULT 7');
  addCol('reseller_shops', 'join_approval', "TEXT NOT NULL DEFAULT 'auto'");
  addCol('reseller_shops', 'program_terms', 'TEXT');
  addCol('reseller_shops', 'low_balance_threshold', 'REAL NOT NULL DEFAULT 500');
  /* Huzaif 2026-12-22: website-এ বেশি product-এর ৫টা shop only.
     listed=0 hides a shop from directory/programs/products/sitemap;
     shop stays active so existing Publisher links/tracking/orders and
     the main catalogue keep working. One-time, settings-guarded. */
  addCol('reseller_shops', 'listed', 'INTEGER NOT NULL DEFAULT 1');
  addCol('reseller_orders', 'tier_name', 'TEXT');
  addCol('reseller_orders', 'tier_pct', 'REAL');
  addCol('reseller_orders', 'deposit_deducted', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'validation_state', 'TEXT');
  try { db.exec('CREATE INDEX IF NOT EXISTS ix_products_shop ON products(shop_id, status)'); } catch {}
  try { db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ux_reseller_store_slug ON reseller_profiles(store_slug) WHERE store_slug IS NOT NULL'); } catch {}
  db.exec(`
  CREATE TABLE IF NOT EXISTS reseller_order_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES reseller_orders(id) ON DELETE CASCADE,
    actor TEXT NOT NULL DEFAULT 'system', event_type TEXT NOT NULL,
    note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS reseller_channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel_type TEXT NOT NULL DEFAULT 'social', url TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS brand_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    brand_name TEXT NOT NULL, website_url TEXT, category TEXT,
    commission_offer TEXT, contact_note TEXT,
    status TEXT NOT NULL DEFAULT 'pending', shop_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), decided_at TEXT
  );
  /* P0 (2026-12-20): immutable commission ledger. Entry types:
     commission_hold (+, memo, return-period hold after delivery),
     commission_release (+, payable after hold), commission_reversal
     (-, payable, return after release), hold_cancel (-, memo),
     payout (-, payable). Payable balance = release+reversal+payout.
     Rows are never updated or deleted; corrections are new entries. */
  CREATE TABLE IF NOT EXISTS reseller_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    order_id INTEGER REFERENCES reseller_orders(id),
    payout_id INTEGER REFERENCES reseller_payouts(id),
    entry_type TEXT NOT NULL, amount REAL NOT NULL,
    note TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_reseller_ledger_user ON reseller_ledger(reseller_id, id);
  /* Publisher referral (Huzaif 2026-12-23, Awin-style): a Publisher's
     invite link brings a new Publisher; when that new Publisher gets
     their FIRST payout, the referrer earns a one-time BDT 100 bonus
     into payable balance. referee_id UNIQUE = bonus once per person,
     ever. Self-referral blocked (same account / same payout number). */
  CREATE TABLE IF NOT EXISTS publisher_referrals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    referrer_id INTEGER NOT NULL REFERENCES users(id),
    referee_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    bonus_amount REAL NOT NULL DEFAULT 100,
    status TEXT NOT NULL DEFAULT 'pending',
    payout_id INTEGER REFERENCES reseller_payouts(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    paid_at TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_publisher_referrals_referrer
    ON publisher_referrals(referrer_id, status);
  /* Shop referral (Huzaif 2026-12-23, Awin-style, NO fee): a Publisher's
     shop invite link brings a new external shop; when that shop reaches
     10 delivered orders, the referrer earns a one-time BDT 500 bonus
     into payable balance. brand_application_id UNIQUE = bonus once per
     shop application, ever. Self-referral blocked (same account / same
     phone or payout number); referrer/owner own orders never count. */
  CREATE TABLE IF NOT EXISTS shop_referrals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    referrer_id INTEGER NOT NULL REFERENCES users(id),
    shop_owner_id INTEGER NOT NULL REFERENCES users(id),
    brand_application_id INTEGER NOT NULL UNIQUE REFERENCES brand_applications(id),
    shop_id INTEGER REFERENCES reseller_shops(id),
    bonus_amount REAL NOT NULL DEFAULT 500,
    delivered_needed INTEGER NOT NULL DEFAULT 10,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    paid_at TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_shop_referrals_referrer
    ON shop_referrals(referrer_id, status);
  CREATE INDEX IF NOT EXISTS ix_shop_referrals_shop
    ON shop_referrals(shop_id, status);
  CREATE INDEX IF NOT EXISTS ix_reseller_ledger_order ON reseller_ledger(order_id, entry_type);
  CREATE INDEX IF NOT EXISTS ix_reseller_clicks_visitor ON reseller_clicks(reseller_id, visitor_hash);
  CREATE INDEX IF NOT EXISTS ix_reseller_clicks_click ON reseller_clicks(click_id);
  CREATE INDEX IF NOT EXISTS ix_reseller_events_order ON reseller_order_events(order_id, id);
  /* Brand deposit wallet: immutable ledger, balance mirrored on shop.
     deposit_credit (+ top-up), commission_deduct (- validated order),
     commission_refund (+ return after deduct), admin_adjust. */
  CREATE TABLE IF NOT EXISTS brand_wallet_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id),
    order_id INTEGER REFERENCES reseller_orders(id),
    entry_type TEXT NOT NULL, amount REAL NOT NULL,
    balance_after REAL NOT NULL, note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_brand_wallet_order
    ON brand_wallet_ledger(order_id, entry_type) WHERE order_id IS NOT NULL;
  CREATE INDEX IF NOT EXISTS ix_brand_wallet_shop ON brand_wallet_ledger(shop_id, id);
  CREATE TABLE IF NOT EXISTS deposit_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    amount REAL NOT NULL, method TEXT NOT NULL DEFAULT 'bkash',
    sender_number TEXT, trx_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending', admin_note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), decided_at TEXT
  );
  CREATE TABLE IF NOT EXISTS program_tiers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE, min_sales_30d REAL NOT NULL DEFAULT 0,
    internal_share_pct REAL NOT NULL, external_reseller_pct REAL NOT NULL
  );`);
  /* Commission tiers by publisher delivered sales in that program,
     trailing 30 days. Higher tier = bigger publisher share, paid from
     RibhLife network share (brand commission total never grows). */
  const insTier = db.prepare(`INSERT OR IGNORE INTO program_tiers(name,min_sales_30d,internal_share_pct,external_reseller_pct) VALUES(?,?,?,?)`);
  insTier.run('Bronze', 0, 60, 70);
  insTier.run('Silver', 20000, 65, 75);
  insTier.run('Gold', 100000, 70, 80);
  /* brand_applications is created above, so its later columns must be
     added here too (fresh DB: earlier addCol ran before the table). */
  addCol('brand_applications', 'phone_whatsapp', 'TEXT');
  addCol('brand_applications', 'logo_url', 'TEXT');
  addCol('brand_applications', 'facebook_url', 'TEXT');
  addCol('brand_applications', 'tiktok_url', 'TEXT');
  /* Five network systems (Huzaif 2026-12-21): creatives library,
     brand->publisher communication, publisher directory/invites,
     transaction queries, CSV product import. Additive + idempotent. */
  addCol('reseller_profiles', 'directory_opt_in', 'INTEGER NOT NULL DEFAULT 0');
  addCol('reseller_profiles', 'directory_categories', "TEXT NOT NULL DEFAULT '[]'");
  addCol('reseller_profiles', 'directory_area', 'TEXT');
  addCol('reseller_profiles', 'directory_bio', 'TEXT');
  addCol('products', 'sku', 'TEXT');
  addCol('products', 'import_category', 'TEXT');
  addCol('reseller_orders', 'decline_reason', 'TEXT');
  addCol('reseller_orders', 'decline_reason_by', 'TEXT');
  addCol('reseller_orders', 'decline_reason_at', 'TEXT');
  db.exec(`
  CREATE TABLE IF NOT EXISTS brand_creatives (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id) ON DELETE CASCADE,
    owner_user_id INTEGER NOT NULL REFERENCES users(id),
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    title TEXT NOT NULL, caption TEXT NOT NULL DEFAULT '',
    offer_text TEXT NOT NULL DEFAULT '', image_url TEXT,
    starts_at TEXT, ends_at TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden')),
    admin_hidden INTEGER NOT NULL DEFAULT 0, admin_hide_reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_brand_creatives_shop ON brand_creatives(shop_id,status,admin_hidden,starts_at,ends_at);
  CREATE TABLE IF NOT EXISTS brand_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id) ON DELETE CASCADE,
    sender_user_id INTEGER NOT NULL REFERENCES users(id),
    subject TEXT NOT NULL, body TEXT NOT NULL,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    creative_id INTEGER REFERENCES brand_creatives(id) ON DELETE SET NULL,
    recipient_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden')),
    admin_hide_reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_brand_messages_shop ON brand_messages(shop_id,created_at);
  CREATE TABLE IF NOT EXISTS brand_message_recipients (
    message_id INTEGER NOT NULL REFERENCES brand_messages(id) ON DELETE CASCADE,
    reseller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    read_at TEXT,
    PRIMARY KEY (message_id,reseller_id)
  );
  CREATE INDEX IF NOT EXISTS ix_brand_msg_recipient ON brand_message_recipients(reseller_id,read_at,message_id);
  CREATE TABLE IF NOT EXISTS program_invites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id) ON DELETE CASCADE,
    reseller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    invited_by INTEGER NOT NULL REFERENCES users(id),
    message TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','expired')),
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), decided_at TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_program_invite_pending
    ON program_invites(shop_id,reseller_id) WHERE status='pending';
  CREATE INDEX IF NOT EXISTS ix_program_invites_reseller ON program_invites(reseller_id,status,expires_at);
  CREATE TABLE IF NOT EXISTS transaction_queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES reseller_orders(id) ON DELETE CASCADE,
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    shop_id INTEGER REFERENCES reseller_shops(id),
    reason_category TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','resolved')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')), resolved_at TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_transaction_query_unresolved
    ON transaction_queries(order_id) WHERE status IN ('open','answered');
  CREATE INDEX IF NOT EXISTS ix_transaction_queries_reseller ON transaction_queries(reseller_id,status,id);
  CREATE INDEX IF NOT EXISTS ix_transaction_queries_shop ON transaction_queries(shop_id,status,id);
  CREATE TABLE IF NOT EXISTS transaction_query_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_id INTEGER NOT NULL REFERENCES transaction_queries(id) ON DELETE CASCADE,
    sender_user_id INTEGER NOT NULL REFERENCES users(id),
    sender_role TEXT NOT NULL CHECK (sender_role IN ('reseller','brand','admin')),
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_transaction_query_messages ON transaction_query_messages(query_id,id);
  CREATE UNIQUE INDEX IF NOT EXISTS ux_products_shop_sku
    ON products(shop_id,sku) WHERE shop_id IS NOT NULL AND sku IS NOT NULL AND sku<>'';
  `);
  /* Free useful five (Huzaif 2026-12-21): advanced commission rules,
     smart matching, basic fraud alerts, statement PDFs, PWA.
     Additive + idempotent. Commission rules are EXTERNAL shops only;
     internal 60/40 profit split is untouched. */
  addCol('reseller_orders', 'commission_rule_id', 'INTEGER');
  addCol('reseller_orders', 'commission_rule_name', 'TEXT');
  addCol('reseller_orders', 'commission_rule_snapshot', 'TEXT');
  addCol('reseller_orders', 'base_owner_commission_total', 'REAL');
  addCol('reseller_orders', 'rule_bonus_total', 'REAL NOT NULL DEFAULT 0');
  addCol('reseller_orders', 'voucher_code', 'TEXT');
  db.exec(`
  CREATE TABLE IF NOT EXISTS commission_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id) ON DELETE CASCADE,
    owner_user_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 10,
    starts_at TEXT, ends_at TEXT,
    condition_type TEXT NOT NULL CHECK (condition_type IN
      ('category','product','new_customer','min_basket','coupon','reseller','tier')),
    condition_value TEXT,
    action_type TEXT NOT NULL CHECK (action_type IN
      ('set_percent','add_points','fixed_bonus')),
    action_value REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
    admin_disabled INTEGER NOT NULL DEFAULT 0, admin_disable_reason TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_commission_rules_shop
    ON commission_rules(shop_id,status,admin_disabled,priority);
  /* Basic fraud alerts: admin-only, manual decision only. Never an
     automatic suspend/cancel and never shown to customer/reseller.
     dedupe_key holds hashes, never raw phone/address/IP. */
  CREATE TABLE IF NOT EXISTS fraud_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alert_type TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'medium'
      CHECK (severity IN ('low','medium','high')),
    dedupe_key TEXT NOT NULL,
    shop_id INTEGER REFERENCES reseller_shops(id),
    reseller_id INTEGER REFERENCES users(id),
    order_id INTEGER REFERENCES reseller_orders(id),
    reason_bn TEXT NOT NULL, details TEXT,
    occurrences INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'open'
      CHECK (status IN ('open','reviewed','dismissed')),
    admin_note TEXT, reviewed_by INTEGER, reviewed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_fraud_alert_open
    ON fraud_alerts(dedupe_key) WHERE status='open';
  CREATE INDEX IF NOT EXISTS ix_fraud_alerts_status
    ON fraud_alerts(status,severity,id);
  /* Featured homepage slots (Huzaif 2026-12-21: "Featured slot system
     বানাও, এখন free রাখো"). Max 4 overlapping active slots, one
     pending/active slot per shop, manual admin approval, automatic
     expiry + auto-hide when the product/shop stops being eligible.
     fee_mode/fee_amount/extra_commission_pct are stored for a future
     paid mode only: charging is NOT implemented and nothing is ever
     deducted from deposit or commission in this build. */
  CREATE TABLE IF NOT EXISTS featured_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id),
    owner_user_id INTEGER REFERENCES users(id),
    target_type TEXT NOT NULL DEFAULT 'shop'
      CHECK (target_type IN ('shop','product')),
    product_id INTEGER REFERENCES products(id),
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending','approved','rejected','cancelled','ended')),
    starts_on TEXT NOT NULL, ends_on TEXT NOT NULL,
    duration_days INTEGER NOT NULL DEFAULT 7,
    position INTEGER NOT NULL DEFAULT 0,
    fee_mode TEXT NOT NULL DEFAULT 'free',
    fee_amount REAL NOT NULL DEFAULT 0,
    extra_commission_pct REAL NOT NULL DEFAULT 0,
    requested_by TEXT NOT NULL DEFAULT 'owner'
      CHECK (requested_by IN ('owner','admin')),
    reject_reason TEXT, decided_by INTEGER, decided_at TEXT,
    auto_hidden_at TEXT, auto_hide_reason TEXT,
    expired_notified_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_featured_slots_status
    ON featured_slots(status,starts_on,ends_on);
  CREATE INDEX IF NOT EXISTS ix_featured_slots_shop
    ON featured_slots(shop_id,status,ends_on);
  /* Anonymous aggregate measurement only: hashed visitor, one row per
     visitor/slot/event/day (unique index = dedupe + anti-inflation).
     No raw IP, no customer name/phone/address anywhere here. */
  CREATE TABLE IF NOT EXISTS featured_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id INTEGER NOT NULL REFERENCES featured_slots(id),
    event_type TEXT NOT NULL CHECK (event_type IN ('impression','click')),
    visitor_hash TEXT NOT NULL,
    event_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_featured_event_dedupe
    ON featured_events(slot_id,event_type,visitor_hash,event_date);
  CREATE INDEX IF NOT EXISTS ix_featured_events_slot
    ON featured_events(slot_id,event_type,event_date);
  /* Order attribution: which featured slot a real order came from.
     Delivered counts join back to orders/reseller_orders status. */
  CREATE TABLE IF NOT EXISTS featured_order_attributions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id INTEGER NOT NULL REFERENCES featured_slots(id),
    shop_id INTEGER NOT NULL,
    product_id INTEGER,
    order_type TEXT NOT NULL CHECK (order_type IN ('direct','reseller')),
    order_id INTEGER NOT NULL,
    order_code TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_featured_order
    ON featured_order_attributions(order_type,order_id);
  CREATE INDEX IF NOT EXISTS ix_featured_order_slot
    ON featured_order_attributions(slot_id,created_at);
  /* Publisher Placement Marketplace (Huzaif 2026-12-21, Awin model:
     brand featured on the publisher's own place). Publisher offers
     placements (own RibhLife storefront automated, or FB/TikTok/
     Instagram/WhatsApp post with proof URL); admin approves offers;
     brand requests, publisher accepts/declines. FREE now: fee fields
     are future-only, charging is NOT implemented, nothing is
     deducted from deposit/commission. Audience counts are
     self-declared by the publisher and labelled unverified. */
  CREATE TABLE IF NOT EXISTS placement_offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    place_type TEXT NOT NULL
      CHECK (place_type IN ('storefront','facebook','tiktok','instagram','whatsapp')),
    title TEXT NOT NULL, description TEXT,
    categories TEXT NOT NULL DEFAULT '[]',
    audience_count INTEGER NOT NULL DEFAULT 0,
    duration_days INTEGER NOT NULL DEFAULT 7,
    fee_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending','approved','rejected','hidden','paused')),
    reject_reason TEXT, decided_by INTEGER, decided_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_placement_offers_status
    ON placement_offers(status,place_type,id);
  CREATE INDEX IF NOT EXISTS ix_placement_offers_reseller
    ON placement_offers(reseller_id,status);
  CREATE TABLE IF NOT EXISTS placement_bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    offer_id INTEGER NOT NULL REFERENCES placement_offers(id),
    reseller_id INTEGER NOT NULL REFERENCES users(id),
    shop_id INTEGER NOT NULL REFERENCES reseller_shops(id),
    owner_user_id INTEGER REFERENCES users(id),
    target_type TEXT NOT NULL DEFAULT 'shop'
      CHECK (target_type IN ('shop','product')),
    product_id INTEGER REFERENCES products(id),
    creative_id INTEGER,
    message TEXT,
    starts_on TEXT NOT NULL, ends_on TEXT NOT NULL,
    duration_days INTEGER NOT NULL DEFAULT 7,
    status TEXT NOT NULL DEFAULT 'requested'
      CHECK (status IN ('requested','accepted','scheduled','posted',
        'verified','declined','expired','cancelled')),
    decline_reason TEXT,
    proof_url TEXT, proof_submitted_at TEXT,
    verified_by INTEGER, verified_at TEXT,
    auto_hidden_at TEXT, auto_hide_reason TEXT,
    fee_mode TEXT NOT NULL DEFAULT 'free',
    agreed_fee REAL NOT NULL DEFAULT 0,
    ribhlife_cut_pct REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ix_placement_bookings_offer
    ON placement_bookings(offer_id,status,starts_on,ends_on);
  CREATE INDEX IF NOT EXISTS ix_placement_bookings_shop
    ON placement_bookings(shop_id,status,id);
  CREATE INDEX IF NOT EXISTS ix_placement_bookings_reseller
    ON placement_bookings(reseller_id,status,id);
  CREATE TABLE IF NOT EXISTS placement_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES placement_bookings(id),
    event_type TEXT NOT NULL CHECK (event_type IN ('impression','click')),
    visitor_hash TEXT NOT NULL,
    event_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_placement_event_dedupe
    ON placement_events(booking_id,event_type,visitor_hash,event_date);
  CREATE TABLE IF NOT EXISTS placement_order_attributions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES placement_bookings(id),
    shop_id INTEGER NOT NULL, product_id INTEGER,
    order_type TEXT NOT NULL CHECK (order_type IN ('direct','reseller')),
    order_id INTEGER NOT NULL, order_code TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_placement_order
    ON placement_order_attributions(order_type,order_id);
  `);
  const logEvent = (orderId, actor, type, note) => {
    try { db.prepare('INSERT INTO reseller_order_events(order_id,actor,event_type,note) VALUES(?,?,?,?)')
      .run(orderId, actor, type, note || null); } catch {}
  };
  const sendNoticeEmail = async (userId, subject, body, ctaPath, ctaLabel) => {
    try {
      if (!mailer) return false;
      const u = db.prepare('SELECT full_name,email FROM users WHERE id=?').get(userId);
      if (!u?.email) return false;
      await mailer.sendMail({ to: u.email, subject,
        text: `আসসালামু আলাইকুম ${u.full_name || ''},\n\n${body}\n\n${siteUrl}${ctaPath}\n\nRibhLife — Profit in Every Step`,
        html: noticeEmail({ siteUrl, name: u.full_name, title: subject, body,
          ctaUrl: siteUrl + ctaPath, ctaLabel }) });
      return true;
    } catch (e) { console.error('shop notice email failed', userId, e.message); return false; }
  };
  /* Owner notification (Huzaif 2026-12-23): new Publisher / shop
     applications also email support@ + ribhlife@gmail.com so approval
     is never missed. Fire-and-forget — never blocks the applicant. */
  const emailAdmins = (subject, text) => {
    if (!mailer) return;
    for (const to of ['support@ribhlife.com', 'ribhlife@gmail.com']) {
      mailer.sendMail({ to, subject, text })
        .catch(e => console.error('admin application email failed', to, e.message));
    }
  };
  const eventsOf = orderId => db.prepare(
    'SELECT event_type,actor,note,created_at FROM reseller_order_events WHERE order_id=? ORDER BY id').all(orderId);
  setInterval(() => { try {
    const due = db.prepare(`SELECT o.* FROM reseller_orders o JOIN wallet_transactions w ON w.user_id=o.customer_user_id AND w.source_type='adjustment' AND w.source_id=-o.id AND w.status='pending'
      WHERE o.status='delivered' AND o.delivered_at IS NOT NULL AND datetime(o.delivered_at,'+7 days') <= datetime('now')`).all();
    for (const o of due) {
      db.prepare("UPDATE wallet_transactions SET status='confirmed',confirmed_at=datetime('now') WHERE user_id=? AND source_type='adjustment' AND source_id=? AND status='pending'").run(o.customer_user_id, -o.id);
      try { notify(o.customer_user_id, 'Cashback confirmed', 'ক্যাশব্যাক নিশ্চিত', 'Cashback confirmed in your wallet.', 'ওয়ালেটে ক্যাশব্যাক নিশ্চিত হয়েছে।', '/dashboard/wallet'); } catch {}
    }
  } catch {} }, 60000);
  const cleanSub = v => String(v || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || null;
  const parseCookie = (req, name) => {
    const m = String(req.headers.cookie || '').match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  };
  const insShop = db.prepare(`INSERT OR IGNORE INTO reseller_shops(slug,name,niche_bn,category_slugs,icon,sort_order)
    VALUES(?,?,?,?,?,?)`);
  SHOPS.forEach((s, i) => insShop.run(s[0], s[1], s[2], JSON.stringify(s[3]), s[4], i));
  try {
    const done = db.prepare("SELECT value FROM settings WHERE key='top5_shops_2026_12_22'").get();
    if (!done) {
      db.prepare(`UPDATE reseller_shops SET listed=0 WHERE slug IN
        ('carrycraft','sheetbazar-bd','glownext-bd','ghursaj','fitmove-bd')`).run();
      db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('top5_shops_2026_12_22','1')").run();
    }
    /* Huzaif 2026-12-22: book shop instead of smallest (ChoteMoni).
       Listed shops stay 5: DeshAttire, UrbanThread, TechPulse,
       RannaGhor, Book Shop (empty until book products are added). */
    const done2 = db.prepare("SELECT value FROM settings WHERE key='boighor_shop_2026_12_22'").get();
    if (!done2) {
      db.prepare("UPDATE reseller_shops SET listed=0 WHERE slug='chotemoni'").run();
      db.prepare("UPDATE reseller_shops SET listed=1, active=1 WHERE slug='boighor'").run();
      const sb = db.prepare("SELECT category_slugs FROM reseller_shops WHERE slug='sheetbazar-bd'").get();
      if (sb) {
        const cats = JSON.parse(sb.category_slugs || '[]').filter(c => c !== 'books');
        db.prepare("UPDATE reseller_shops SET category_slugs=? WHERE slug='sheetbazar-bd'").run(JSON.stringify(cats));
      }
      db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('boighor_shop_2026_12_22','1')").run();
    }
    /* Huzaif 2026-12-22: book shop name is "Book Shop" only.
       Slug stays 'boighor' so existing links/tracking keep working. */
    const done3 = db.prepare("SELECT value FROM settings WHERE key='book_shop_name_2026_12_22'").get();
    if (!done3) {
      db.prepare("UPDATE reseller_shops SET name='Book Shop', niche_bn='বই' WHERE slug='boighor'").run();
      db.prepare("INSERT OR IGNORE INTO settings(key,value) VALUES('book_shop_name_2026_12_22','1')").run();
    }
  } catch {}

  const shopBySlug = slug => db.prepare('SELECT * FROM reseller_shops WHERE slug=? AND active=1').get(String(slug || ''));
  const shopForProduct = p => {
    if (p.shop_id) {
      const ext = db.prepare('SELECT * FROM reseller_shops WHERE id=? AND active=1').get(p.shop_id);
      if (ext) return ext;
    }
    const cat = p.category_id ? db.prepare('SELECT slug FROM categories WHERE id=?').get(p.category_id) : null;
    if (!cat) return null;
    return db.prepare('SELECT * FROM reseller_shops WHERE active=1 ORDER BY sort_order').all()
      .find(s => JSON.parse(s.category_slugs || '[]').includes(cat.slug)) || null;
  };
  /* Shop-join gate (bug audit 2026-12-24): external / manual-approval
     shops require an APPROVED join before tracking or orders earn.
     Internal auto-approval shops are explicitly exempt (joining them
     approves instantly); a pending/rejected join row always blocks. */
  const canEarnFromShop = (userId, shop) => {
    if (!shop) return true;
    const join = db.prepare('SELECT status FROM reseller_shop_joins WHERE user_id=? AND shop_id=?')
      .get(userId, shop.id);
    if (join) return join.status === 'approved';
    return (shop.type || 'internal') !== 'external' && (shop.join_approval || 'auto') !== 'manual';
  };
  /* Voucher codes in publisher orders must be real: an active,
     unexpired voucher meeting min-spend, or the publisher's own coupon
     code. Anything else is dropped so a guessed code can never trigger
     a higher commission rule. */
  const validOrderVoucher = (code, subtotal, prof) => {
    if (!code) return null;
    if (prof && code === String(prof.code || '').toUpperCase()) return code;
    const v = db.prepare('SELECT * FROM vouchers WHERE code=? AND active=1').get(code);
    if (!v) return null;
    if (v.expires_at && String(v.expires_at).slice(0, 10) < new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10)) return null;
    if (num(v.min_spend, 0) > 0 && subtotal < num(v.min_spend, 0)) return null;
    return v.code;
  };
  /* Stock reserve/restore for publisher orders (bug audit 2026-12-24).
     New orders reserve at creation (stock_reserved=1); cancel/return
     restores exactly once. Legacy orders (flag 0) reserve on delivery,
     except already-delivered external orders whose stock was taken at
     delivery by the old code — returning those restores. */
  const restoreOrderStock = o => {
    const legacyExternalDelivered = !o.stock_reserved && o.status === 'delivered'
      && o.fulfillment === 'owner';
    if (!o.stock_reserved && !legacyExternalDelivered) return;
    db.prepare('UPDATE products SET stock=stock+?, sold=MAX(0,sold-?) WHERE id=?')
      .run(o.qty, o.qty, o.product_id);
    if (o.stock_reserved)
      db.prepare('UPDATE reseller_orders SET stock_reserved=0 WHERE id=?').run(o.id);
  };
  const reserveOrderStockOnDelivery = o => {
    if (o.stock_reserved) return;
    db.prepare('UPDATE products SET stock=MAX(0,stock-?), sold=sold+? WHERE id=?')
      .run(o.qty, o.qty, o.product_id);
    db.prepare('UPDATE reseller_orders SET stock_reserved=1 WHERE id=?').run(o.id);
  };
  const programTiers = () => db.prepare(
    'SELECT name,min_sales_30d,internal_share_pct,external_reseller_pct FROM program_tiers ORDER BY min_sales_30d').all();
  const tierForPublisher = (userId, shopId) => {
    const tiers = programTiers();
    if (!userId || !shopId) return tiers[0];
    const sales = money(db.prepare(`SELECT COALESCE(SUM(sell_price),0) s FROM reseller_orders
      WHERE reseller_id=? AND shop_id=? AND status='delivered'
      AND delivered_at >= datetime('now','-30 days')`).get(userId, shopId).s);
    return [...tiers].reverse().find(t => sales >= t.min_sales_30d) || tiers[0];
  };
  const commissionFor = (p, shop, userId) => {
    if (!shop) return null;
    const tier = tierForPublisher(userId, shop.id);
    /* External shop: owner-set commission, publisher tier share (70/75/80%). */
    if ((shop.type || 'internal') === 'external')
      return money(Math.max(0, num(p.owner_commission)) * tier.external_reseller_pct / 100);
    if (p.supplier_cost == null) return null;
    const share = Math.max(shop.profit_share_pct, tier.internal_share_pct);
    return money(Math.max(0, p.price - p.supplier_cost) * share / 100);
  };
  /* ---------- advanced commission rules (external shops only) ----------
     Exactly one highest-priority matching rule applies (no stacking).
     Total commission is capped at 50% of the basket subtotal (same cap
     reference as CSV import). The matched rule is locked into the order
     snapshot; later rule edits never change old orders. */
  const COMMISSION_CAP_PCT = 50;
  const RULE_CONDITIONS = ['category', 'product', 'new_customer',
    'min_basket', 'coupon', 'reseller', 'tier'];
  const RULE_ACTIONS = ['set_percent', 'add_points', 'fixed_bonus'];
  const ruleConditionLabel = r => ({
    category: `Category: ${r.condition_value}`,
    product: 'নির্দিষ্ট product',
    new_customer: 'এই shop-এ নতুন customer',
    min_basket: `Basket কমপক্ষে ৳${num(r.condition_value)}`,
    coupon: `Coupon/voucher: ${r.condition_value}`,
    reseller: 'নির্দিষ্ট publisher',
    tier: `${r.condition_value} tier publisher`,
  }[r.condition_type] || r.condition_type);
  const ruleActionLabel = r => r.action_type === 'set_percent'
    ? `মোট commission দামের ${num(r.action_value)}%`
    : r.action_type === 'add_points'
      ? `Base commission-এর ওপর দামের আরও ${num(r.action_value)}%`
      : `Base commission-এর ওপর আরও ৳${num(r.action_value)} bonus`;
  const ruleView = r => ({ id: r.id, shop_id: r.shop_id,
    shop_name: r.shop_name || null, name: r.name, priority: r.priority,
    starts_at: r.starts_at, ends_at: r.ends_at,
    condition_type: r.condition_type, condition_value: r.condition_value,
    condition_label: ruleConditionLabel(r),
    action_type: r.action_type, action_value: r.action_value,
    action_label: ruleActionLabel(r), status: r.status,
    admin_disabled: !!r.admin_disabled,
    admin_disable_reason: r.admin_disable_reason || null,
    created_at: r.created_at, updated_at: r.updated_at });
  const activeRulesForShop = shopId => db.prepare(`SELECT * FROM commission_rules
    WHERE shop_id=? AND status='active' AND admin_disabled=0
    AND (starts_at IS NULL OR starts_at<=date('now','+6 hours'))
    AND (ends_at IS NULL OR ends_at>=date('now','+6 hours'))
    ORDER BY priority DESC, id DESC`).all(shopId);
  const productCategoryNames = p => {
    const names = new Set();
    if (p.import_category) names.add(String(p.import_category).toLowerCase());
    if (p.category_id) {
      const c = db.prepare('SELECT slug,name_en,name_bn FROM categories WHERE id=?')
        .get(p.category_id);
      if (c) [c.slug, c.name_en, c.name_bn].forEach(v => v && names.add(String(v).toLowerCase()));
    }
    return names;
  };
  /* ctx: { shop, product, qty, subtotal, baseTotal, resellerId, tierName,
     phoneKey, voucherCode, resellerCode } -> { total, rule, snapshot } */
  const applyCommissionRule = ctx => {
    const cap = money(ctx.subtotal * COMMISSION_CAP_PCT / 100);
    const base = money(Math.max(0, ctx.baseTotal));
    const rules = activeRulesForShop(ctx.shop.id);
    let catNames = null;
    const matches = r => {
      switch (r.condition_type) {
        case 'category':
          catNames = catNames || productCategoryNames(ctx.product);
          return catNames.has(String(r.condition_value || '').toLowerCase());
        case 'product': return num(r.condition_value) === ctx.product.id;
        case 'new_customer': {
          const prior = db.prepare(`SELECT COUNT(*) c FROM reseller_orders
            WHERE shop_id=? AND customer_phone LIKE ? AND status<>'cancelled'`)
            .get(ctx.shop.id, '%' + ctx.phoneKey).c;
          return prior === 0;
        }
        case 'min_basket': return ctx.subtotal >= num(r.condition_value);
        case 'coupon': {
          const want = String(r.condition_value || '').trim().toUpperCase();
          return !!want && [ctx.voucherCode, ctx.resellerCode]
            .some(v => String(v || '').trim().toUpperCase() === want);
        }
        case 'reseller': return num(r.condition_value) === ctx.resellerId;
        case 'tier': return String(r.condition_value) === ctx.tierName;
        default: return false;
      }
    };
    const rule = rules.find(matches) || null;
    if (!rule) return { total: money(Math.min(base, cap)), rule: null,
      snapshot: null, bonus: 0, capped: base > cap };
    let total = rule.action_type === 'set_percent'
      ? money(ctx.subtotal * num(rule.action_value) / 100)
      : rule.action_type === 'add_points'
        ? money(base + ctx.subtotal * num(rule.action_value) / 100)
        : money(base + num(rule.action_value));
    const capped = total > cap;
    total = money(Math.max(0, Math.min(total, cap)));
    return { total, rule, bonus: money(total - base), capped,
      snapshot: { rule_id: rule.id, name: rule.name, priority: rule.priority,
        condition_type: rule.condition_type,
        condition_value: rule.condition_value,
        condition_label: ruleConditionLabel(rule),
        action_type: rule.action_type, action_value: rule.action_value,
        action_label: ruleActionLabel(rule),
        base_total: base, final_total: total, bonus: money(total - base),
        cap_pct: COMMISSION_CAP_PCT, capped } };
  };
  /* Conditional rules shown to joined publishers beside base commission,
     clearly labelled as conditional (never added into the base number). */
  const conditionalRulesFor = (shop, product) => {
    if (!shop || (shop.type || 'internal') !== 'external') return [];
    return activeRulesForShop(shop.id)
      .filter(r => r.condition_type !== 'product'
        || num(r.condition_value) === product.id)
      .slice(0, 3)
      .map(r => ({ id: r.id, name: r.name,
        condition_label: ruleConditionLabel(r),
        action_label: ruleActionLabel(r) }));
  };

  /* Deposit wallet: every movement is a ledger row + mirrored balance.
     Order-scoped entries are idempotent (unique index + pre-check). */
  const walletAdd = (shopId, orderId, type, amount, note) => {
    amount = money(amount);
    if (!amount) return null;
    if (orderId && db.prepare('SELECT 1 FROM brand_wallet_ledger WHERE order_id=? AND entry_type=?')
      .get(orderId, type)) return null;
    const shop = db.prepare('SELECT deposit_balance,owner_user_id,name,low_balance_threshold FROM reseller_shops WHERE id=?').get(shopId);
    if (!shop) return null;
    let balance, info;
    db.transaction(() => {
      const fresh = db.prepare('SELECT deposit_balance FROM reseller_shops WHERE id=?').get(shopId);
      balance = money((fresh.deposit_balance || 0) + amount);
      db.prepare('UPDATE reseller_shops SET deposit_balance=? WHERE id=?').run(balance, shopId);
      info = db.prepare(`INSERT INTO brand_wallet_ledger(shop_id,order_id,entry_type,amount,balance_after,note)
        VALUES(?,?,?,?,?,?)`).run(shopId, orderId || null, type, amount, balance, note || null);
    })();
    if (shop.owner_user_id && balance < (shop.low_balance_threshold ?? 500) && amount < 0) {
      try { notify(shop.owner_user_id, 'Deposit balance low', 'Deposit balance কম',
        `${shop.name}: deposit balance ৳${balance}. Top-up করুন, নাহলে validated commission আটকে থাকবে।`,
        `${shop.name}: deposit balance ৳${balance}। Top-up করুন, নাহলে validated commission আটকে থাকবে।`,
        '/shop-owner'); } catch {}
    }
    return { id: Number(info.lastInsertRowid), balance };
  };
  /* Auto-deduct validated external commission from brand deposit.
     Returns false when deposit cannot cover it (validation waits). */
  const deductDepositForOrder = o => {
    const total = money(o.owner_commission_total);
    if (!o.shop_id || total <= 0 || money(o.deposit_deducted) >= total) return true;
    const shop = db.prepare('SELECT deposit_balance FROM reseller_shops WHERE id=?').get(o.shop_id);
    if (!shop || money(shop.deposit_balance) < total) return false;
    walletAdd(o.shop_id, o.id, 'commission_deduct', -total,
      `Validated commission auto-deduct — order ${o.code}`);
    db.prepare("UPDATE reseller_orders SET deposit_deducted=?,validation_state='validated' WHERE id=?")
      .run(total, o.id);
    logEvent(o.id, 'system', 'deposit_deducted', `Brand deposit থেকে commission ৳${total} auto-deduct হয়েছে`);
    return true;
  };
  const refundDepositForOrder = o => {
    const deducted = money(o.deposit_deducted);
    if (!o.shop_id || deducted <= 0) return;
    if (walletAdd(o.shop_id, o.id, 'commission_refund', deducted,
      `Return after validation — commission refunded to deposit, order ${o.code}`)) {
      db.prepare("UPDATE reseller_orders SET deposit_deducted=0,validation_state='refunded' WHERE id=?").run(o.id);
      logEvent(o.id, 'system', 'deposit_refunded', `Return — commission ৳${deducted} brand deposit-এ ফেরত`);
    }
  };
  /* Commission terms are reseller-only (Huzaif 2026-12-20): customers
     and guests never receive profit share / commission notes. */
  const isResellerReq = req => !!(req?.user && (req.user.role === 'admin' || profileOf(req.user.id)?.status === 'active'));
  const publicShop = (s, preCount, req) => {
    const cats = JSON.parse(s.category_slugs || '[]');
    const ph = cats.map(() => '?').join(',');
    const count = preCount !== undefined ? preCount
      : (s.type || 'internal') === 'external'
        ? db.prepare("SELECT COUNT(*) c FROM products WHERE shop_id=? AND status='active'").get(s.id).c
      : cats.length ? db.prepare(`SELECT COUNT(*) c FROM products p JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' AND c.slug IN (${ph})`).get(...cats).c : 0;
    const base = { id: s.id, slug: s.slug, name: s.name, niche_bn: s.niche_bn, icon: s.icon,
      type: s.type || 'internal', website_url: s.website_url || null, logo_url: s.logo_url || null,
      facebook_url: s.facebook_url || null, tiktok_url: s.tiktok_url || null,
      fulfillment: (s.type || 'internal') === 'external' ? 'owner' : 'ribhlife',
      cookie_days: s.cookie_days ?? 30, validation_days: s.validation_days ?? 7,
      join_approval: s.join_approval || 'auto', program_terms: s.program_terms || null,
      product_count: count,
      /* Featured homepage slot badge (label only, no money data). */
      featured: featuredSets().shopIds.has(s.id),
      delivery_days: '2–3', delivery_charge_dhaka: 60, delivery_charge_outside: 120,
      return_policy: 'সহজ রিটার্ন নীতি' };
    if (isResellerReq(req)) {
      base.commission_note = s.commission_note || null;
      base.profit_share_pct = s.profit_share_pct;
      base.return_policy = 'Return হলে commission বাদ';
    }
    return base;
  };
  const profileOf = userId => db.prepare('SELECT * FROM reseller_profiles WHERE user_id=?').get(userId);
  const profileByCode = code => db.prepare(`SELECT rp.*, u.full_name, u.mobile AS user_mobile FROM reseller_profiles rp
    JOIN users u ON u.id=rp.user_id WHERE rp.code=? COLLATE NOCASE AND rp.status='active'`).get(String(code || '').trim());
  const requireActiveReseller = (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) { res.status(404).json({ error: 'আগে publisher আবেদন করো' }); return null; }
    if (prof.status !== 'active') {
      res.status(403).json({ error: prof.status === 'pending'
        ? 'আপনার publisher আবেদন approval-এর অপেক্ষায় আছে'
        : 'Publisher account চালু নেই — approval লাগবে', status: prof.status });
      return null;
    }
    return prof;
  };
  const HOLD_DAYS = 7; // return period: commission held this long after delivery
  /* Team override (Huzaif 2026-12-20, sensible defaults): the upline who
     invited a publisher earns a % of that publisher's commission, paid from
     RibhLife's network share — the downline keeps their full 60%.
     Tier by team delivered sales: Bronze <50k = 3%, Silver >=50k = 5%,
     Gold >=200k = 7%. Rate is locked into the order at creation. */
  const teamSales = uid => money(db.prepare(`SELECT COALESCE(SUM(o.sell_price),0) s
    FROM reseller_orders o JOIN users u ON u.id=o.reseller_id
    WHERE u.referred_by=? AND o.status='delivered'`).get(uid).s);
  const tierOf = sales => sales >= 200000 ? { tier: 'Gold', rate: 7, next: null, next_at: null }
    : sales >= 50000 ? { tier: 'Silver', rate: 5, next: 'Gold', next_at: 200000 }
    : { tier: 'Bronze', rate: 3, next: 'Silver', next_at: 50000 };
  const MARKUP_MAX = 1000;
  const cleanMarkup = v => Math.min(MARKUP_MAX, Math.max(0, Math.round(num(v) / 10) * 10));
  const ledgerAdd = (resellerId, orderId, payoutId, type, amount, note) => {
    if (!money(amount)) return;
    db.prepare(`INSERT INTO reseller_ledger(reseller_id,order_id,payout_id,entry_type,amount,note)
      VALUES(?,?,?,?,?,?)`).run(resellerId, orderId || null, payoutId || null, type, money(amount), note || null);
  };
  const PUBLISHER_REFERRAL_BONUS = 100;
  /* Capture: referee applied as Publisher and was referred by an
     active Publisher (invite link sets users.referred_by at register).
     Idempotent — UNIQUE referee_id keeps one row per person. */
  const ensurePublisherReferral = refereeId => {
    try {
      const u = db.prepare('SELECT id,referred_by,mobile FROM users WHERE id=?').get(refereeId);
      if (!u?.referred_by || u.referred_by === refereeId) return null;
      const refProf = profileOf(u.referred_by);
      if (!refProf || refProf.status !== 'active') return null;
      const refUser = db.prepare('SELECT mobile,pay_number FROM users WHERE id=?').get(u.referred_by);
      const myProf = profileOf(refereeId);
      const sameNumber = v => v && [refProf.bkash_number, refUser?.pay_number, refUser?.mobile]
        .filter(Boolean).includes(v);
      if (sameNumber(u.mobile) || sameNumber(myProf?.bkash_number)) return null;
      db.prepare(`INSERT OR IGNORE INTO publisher_referrals(referrer_id,referee_id,bonus_amount)
        VALUES(?,?,?)`).run(u.referred_by, refereeId, PUBLISHER_REFERRAL_BONUS);
      return db.prepare('SELECT * FROM publisher_referrals WHERE referee_id=?').get(refereeId);
    } catch (e) { console.error('publisher referral capture', e.message); return null; }
  };
  /* Credit on the referee's FIRST paid payout only, exactly once:
     guarded status flip first, then ledger entry into payable. */
  const creditPublisherReferralBonus = (refereeId, payoutId, payoutNumber) => {
    try {
      const paidCount = db.prepare(`SELECT COUNT(*) c FROM reseller_payouts
        WHERE reseller_id=? AND status='paid'`).get(refereeId).c;
      if (paidCount !== 1) return null;
      ensurePublisherReferral(refereeId);
      const row = db.prepare(`SELECT * FROM publisher_referrals
        WHERE referee_id=? AND status='pending'`).get(refereeId);
      if (!row || row.referrer_id === refereeId) return null;
      const refProf = profileOf(row.referrer_id);
      const refUser = db.prepare('SELECT mobile,pay_number FROM users WHERE id=?').get(row.referrer_id);
      const referee = db.prepare('SELECT full_name,mobile FROM users WHERE id=?').get(refereeId);
      const sameNumber = v => v && [refProf?.bkash_number, refUser?.pay_number, refUser?.mobile]
        .filter(Boolean).includes(v);
      if (sameNumber(payoutNumber) || sameNumber(referee?.mobile)) {
        db.prepare(`UPDATE publisher_referrals SET status='blocked' WHERE id=? AND status='pending'`).run(row.id);
        return null;
      }
      const info = db.prepare(`UPDATE publisher_referrals
        SET status='paid',payout_id=?,paid_at=? WHERE id=? AND status='pending'`)
        .run(payoutId || null, nowISO(), row.id);
      if (!info.changes) return null;
      ledgerAdd(row.referrer_id, null, null, 'referral_bonus', row.bonus_amount,
        `Publisher referral bonus — ${referee?.full_name || 'new Publisher'} first payout`);
      try { notify(row.referrer_id, 'Publisher referral bonus', 'Publisher referral bonus',
        `BDT ${row.bonus_amount} bonus added — your referred Publisher got their first payout.`,
        `৳${row.bonus_amount} bonus যোগ হয়েছে — আপনার আনা Publisher প্রথম payout পেয়েছেন।`,
        '/reseller?tab=team'); } catch {}
      return row;
    } catch (e) { console.error('publisher referral bonus', e.message); return null; }
  };
  /* Backfill: existing referred Publishers who have not had a payout
     yet get a pending row, so their first payout still pays the bonus. */
  try {
    const existing = db.prepare(`SELECT rp.user_id FROM reseller_profiles rp
      JOIN users u ON u.id=rp.user_id
      WHERE u.referred_by IS NOT NULL AND u.referred_by<>rp.user_id
        AND NOT EXISTS (SELECT 1 FROM reseller_payouts p
          WHERE p.reseller_id=rp.user_id AND p.status='paid')`).all();
    for (const r of existing) ensurePublisherReferral(r.user_id);
  } catch (e) { console.error('publisher referral backfill', e.message); }
  /* ---------- shop referral: 10 delivered -> BDT 500, no fee ---------- */
  const SHOP_REFERRAL_BONUS = 500;
  const SHOP_REFERRAL_DELIVERED = 10;
  const normPhone = v => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 11 ? d.slice(-11) : ''; };
  const userNumbers = uid => {
    const u = db.prepare('SELECT mobile,pay_number FROM users WHERE id=?').get(uid);
    const prof = profileOf(uid);
    return [u?.mobile, u?.pay_number, prof?.bkash_number].map(normPhone).filter(Boolean);
  };
  /* Capture at brand application: applicant came via an active
     Publisher's invite link (users.referred_by set at register). */
  const ensureShopReferral = ba => {
    try {
      if (!ba) return null;
      const owner = db.prepare('SELECT id,referred_by,mobile FROM users WHERE id=?').get(ba.user_id);
      if (!owner?.referred_by || owner.referred_by === ba.user_id) return null;
      const refProf = profileOf(owner.referred_by);
      if (!refProf || refProf.status !== 'active') return null;
      const refNums = userNumbers(owner.referred_by);
      const ownerNums = [...userNumbers(ba.user_id), normPhone(ba.phone_whatsapp)].filter(Boolean);
      if (ownerNums.some(n => refNums.includes(n))) return null;
      db.prepare(`INSERT OR IGNORE INTO shop_referrals
        (referrer_id,shop_owner_id,brand_application_id,shop_id,bonus_amount,delivered_needed)
        VALUES(?,?,?,?,?,?)`).run(owner.referred_by, ba.user_id, ba.id, ba.shop_id || null,
        SHOP_REFERRAL_BONUS, SHOP_REFERRAL_DELIVERED);
      if (ba.shop_id) db.prepare(`UPDATE shop_referrals SET shop_id=?
        WHERE brand_application_id=? AND shop_id IS NULL`).run(ba.shop_id, ba.id);
      return db.prepare('SELECT * FROM shop_referrals WHERE brand_application_id=?').get(ba.id);
    } catch (e) { console.error('shop referral capture', e.message); return null; }
  };
  /* Delivered orders that count: real customer deliveries only —
     orders sold by the referrer/owner themself, or to their own
     phone numbers, never count toward the 10. */
  const shopReferralDelivered = row => {
    if (!row?.shop_id) return 0;
    const nums = [...userNumbers(row.referrer_id), ...userNumbers(row.shop_owner_id)];
    const orders = db.prepare(`SELECT reseller_id,customer_phone FROM reseller_orders
      WHERE shop_id=? AND status='delivered'`).all(row.shop_id);
    return orders.filter(o => o.reseller_id !== row.referrer_id
      && o.reseller_id !== row.shop_owner_id
      && !nums.includes(normPhone(o.customer_phone))).length;
  };
  /* Credit exactly once when the shop reaches 10 delivered:
     guarded status flip first, then ledger entry into payable. */
  const checkShopReferral = shopId => {
    try {
      if (!shopId) return null;
      const shop = db.prepare("SELECT id,name,type,owner_user_id,owner_phone FROM reseller_shops WHERE id=?").get(shopId);
      if (!shop || shop.type !== 'external') return null;
      let row = db.prepare(`SELECT * FROM shop_referrals
        WHERE shop_id=? AND status='pending'`).get(shopId);
      if (!row) {
        const ba = db.prepare(`SELECT * FROM brand_applications
          WHERE shop_id=? AND status='approved' ORDER BY id DESC LIMIT 1`).get(shopId);
        if (ba) ensureShopReferral(ba);
        row = db.prepare(`SELECT * FROM shop_referrals
          WHERE shop_id=? AND status='pending'`).get(shopId);
      }
      if (!row || row.referrer_id === row.shop_owner_id) return null;
      const refNums = userNumbers(row.referrer_id);
      const ownerNums = [...userNumbers(row.shop_owner_id), normPhone(shop.owner_phone)].filter(Boolean);
      if (ownerNums.some(n => refNums.includes(n))) {
        db.prepare(`UPDATE shop_referrals SET status='blocked' WHERE id=? AND status='pending'`).run(row.id);
        return null;
      }
      if (shopReferralDelivered(row) < row.delivered_needed) return null;
      const info = db.prepare(`UPDATE shop_referrals
        SET status='paid',paid_at=? WHERE id=? AND status='pending'`).run(nowISO(), row.id);
      if (!info.changes) return null;
      ledgerAdd(row.referrer_id, null, null, 'shop_referral_bonus', row.bonus_amount,
        `Shop referral bonus — ${shop.name} reached ${row.delivered_needed} delivered orders`);
      try { notify(row.referrer_id, 'Shop referral bonus', 'Shop referral bonus',
        `BDT ${row.bonus_amount} bonus added — your referred shop ${shop.name} reached ${row.delivered_needed} delivered orders.`,
        `৳${row.bonus_amount} bonus যোগ হয়েছে — আপনার আনা shop ${shop.name} ${row.delivered_needed}টা delivery পূর্ণ করেছে।`,
        '/reseller?tab=team'); } catch {}
      return row;
    } catch (e) { console.error('shop referral bonus', e.message); return null; }
  };
  /* Backfill: already-approved external shops whose owner came via a
     Publisher invite get a pending row; check pays if already at 10. */
  try {
    const approved = db.prepare(`SELECT * FROM brand_applications
      WHERE status='approved' AND shop_id IS NOT NULL`).all();
    for (const ba of approved) { ensureShopReferral(ba); checkShopReferral(ba.shop_id); }
  } catch (e) { console.error('shop referral backfill', e.message); }
  /* One-time backfill so the ledger matches pre-ledger history:
     already-confirmed commissions get hold+release, past payouts get a
     payout entry, delivered-but-pending legacy orders enter hold. */
  try {
    db.exec(`INSERT INTO reseller_ledger(reseller_id,order_id,entry_type,amount,note)
      SELECT reseller_id,id,'commission_hold',commission,'Backfill: delivered before ledger'
      FROM reseller_orders WHERE commission_status='confirmed' AND commission>0
        AND NOT EXISTS (SELECT 1 FROM reseller_ledger l WHERE l.order_id=reseller_orders.id AND l.entry_type='commission_hold');
      INSERT INTO reseller_ledger(reseller_id,order_id,entry_type,amount,note)
      SELECT reseller_id,id,'commission_release',commission,'Backfill: confirmed before ledger'
      FROM reseller_orders WHERE commission_status='confirmed' AND commission>0
        AND NOT EXISTS (SELECT 1 FROM reseller_ledger l WHERE l.order_id=reseller_orders.id AND l.entry_type='commission_release');
      INSERT INTO reseller_ledger(reseller_id,payout_id,entry_type,amount,note)
      SELECT reseller_id,id,'payout',-amount,'Backfill: payout before ledger'
      FROM reseller_payouts WHERE status='paid'
        AND NOT EXISTS (SELECT 1 FROM reseller_ledger l WHERE l.payout_id=reseller_payouts.id AND l.entry_type='payout');`);
    const legacy = db.prepare(`SELECT * FROM reseller_orders WHERE status='delivered'
      AND commission_status='pending'`).all();
    for (const o of legacy) {
      const due = new Date((o.delivered_at ? Date.parse(o.delivered_at.replace(' ', 'T') + 'Z') : Date.now())
        + HOLD_DAYS * 86400000).toISOString();
      db.prepare(`UPDATE reseller_orders SET commission_status='hold',validation_due_at=? WHERE id=?`).run(due, o.id);
      ledgerAdd(o.reseller_id, o.id, null, 'commission_hold', o.commission, 'Delivered — return-period hold');
    }
  } catch (e) { console.error('publisher ledger backfill', e); }
  /* Release holds whose return period is over. Guarded UPDATE first so a
     double run (interval + lazy call) can never double-credit. */
  const releaseDueHolds = (userId) => {
    const rows = db.prepare(`SELECT * FROM reseller_orders WHERE commission_status='hold'
      AND status='delivered' AND validation_due_at IS NOT NULL
      AND datetime(validation_due_at) <= datetime('now') ${userId ? 'AND reseller_id=?' : ''}`)
      .all(...(userId ? [userId] : []));
    for (const o of rows) {
      /* External brand: commission validates only when brand deposit
         covers it — auto-deduct first (Awin advertiser deposit model).
         Insufficient deposit = stays in hold, validation_state flags it
         for brand/admin reports; top-up approval re-runs this. */
      if (money(o.owner_commission_total) > 0 && !deductDepositForOrder(o)) {
        if (o.validation_state !== 'awaiting_deposit') {
          db.prepare("UPDATE reseller_orders SET validation_state='awaiting_deposit' WHERE id=?").run(o.id);
          logEvent(o.id, 'system', 'awaiting_deposit',
            'Validation অপেক্ষায় — brand deposit balance commission-এর চেয়ে কম');
          const shop = o.shop_id ? db.prepare('SELECT owner_user_id,name FROM reseller_shops WHERE id=?').get(o.shop_id) : null;
          if (shop?.owner_user_id) try { notify(shop.owner_user_id, 'Deposit top-up needed', 'Deposit top-up লাগবে',
            `${o.code}: commission validate করতে deposit top-up করুন।`,
            `${o.code}: commission validate করতে deposit top-up করুন।`, '/shop-owner'); } catch {}
        }
        continue;
      }
      const info = db.prepare(`UPDATE reseller_orders SET commission_status='confirmed',validation_state='validated',updated_at=?
        WHERE id=? AND commission_status='hold'`).run(nowISO(), o.id);
      if (!info.changes) continue;
      ledgerAdd(o.reseller_id, o.id, null, 'commission_release', o.commission,
        `Return period (${HOLD_DAYS} days) complete`);
      if (o.override_reseller_id && o.override_amount > 0 && o.override_status === 'hold') {
        db.prepare("UPDATE reseller_orders SET override_status='confirmed' WHERE id=? AND override_status='hold'").run(o.id);
        ledgerAdd(o.override_reseller_id, o.id, null, 'override_release', o.override_amount,
          `Team override — return period (${HOLD_DAYS} days) complete`);
        try { notify(o.override_reseller_id, 'Team override approved', 'Team override approved',
          `${o.code}: team override is now withdrawable.`, `${o.code} — team override এখন withdraw করা যাবে।`, '/reseller?tab=team'); } catch {}
      }
      logEvent(o.id, 'system', 'commission_released', 'Commission approved after return period');
      try { notify(o.reseller_id, 'Commission approved', 'Commission approved',
        `${o.code}: commission is now withdrawable.`, `${o.code} — commission এখন withdraw করা যাবে।`, '/reseller'); } catch {}
    }
    return rows.length;
  };
  setInterval(() => { try { releaseDueHolds(); } catch {} }, 60000);
  const earnings = userId => {
    releaseDueHolds(userId);
    const q = sql => money(db.prepare(sql).get(userId)?.s || 0);
    const pending = money(q(`SELECT SUM(commission) s FROM reseller_orders WHERE reseller_id=?
      AND commission_status IN ('pending','hold') AND status NOT IN ('returned','cancelled')`)
      + q(`SELECT SUM(override_amount) s FROM reseller_orders WHERE override_reseller_id=?
      AND override_status IN ('pending','hold') AND status NOT IN ('returned','cancelled')`));
    const hold = money(q(`SELECT SUM(commission) s FROM reseller_orders WHERE reseller_id=?
      AND commission_status='hold' AND status='delivered'`)
      + q(`SELECT SUM(override_amount) s FROM reseller_orders WHERE override_reseller_id=?
      AND override_status='hold' AND status='delivered'`));
    const confirmed = q(`SELECT SUM(amount) s FROM reseller_ledger WHERE reseller_id=?
      AND entry_type IN ('commission_release','commission_reversal','override_release','override_reversal','referral_bonus','shop_referral_bonus')`);
    const paid = money(-q(`SELECT SUM(amount) s FROM reseller_ledger WHERE reseller_id=?
      AND entry_type='payout'`));
    /* balance can go negative if a return reverses commission that was
       already paid out; payable (what can be withdrawn now) floors at 0. */
    const balance = money(confirmed - paid);
    return { pending, hold, confirmed, paid, balance, payable: money(Math.max(0, balance)) };
  };
  /* Reseller-safe order view: no buy_cost / profit / network_share. */
  const resellerOrder = o => ({
    id: o.id, code: o.code, shop_id: o.shop_id, product_id: o.product_id,
    product_name: o.product_name, qty: o.qty, sell_price: o.sell_price,
    product_image: firstImage(o.product_images) || productImageById(o.product_id),
    commission: o.commission, markup: o.markup || 0, coupon_discount: o.coupon_discount || 0,
    delivery_charge: o.delivery_charge, total: o.total,
    customer_name: o.customer_name, customer_phone: o.customer_phone,
    customer_address: o.customer_address, status: o.status,
    call_status: o.call_status, commission_status: o.commission_status,
    click_id: o.click_id || null, sub_id: o.sub_id || null, source: o.source || 'link',
    courier_name: o.courier_name || null, tracking_code: o.tracking_code || null,
    validation_due_at: o.validation_due_at || null, delivered_at: o.delivered_at || null,
    guard_note: o.guard_note || null, decline_reason: o.decline_reason || null,
    commission_rule_name: o.commission_rule_name || null,
    base_owner_commission_total: o.base_owner_commission_total ?? null,
    rule_bonus_total: o.rule_bonus_total || 0,
    owner_commission_total: o.owner_commission_total || 0,
    voucher_code: o.voucher_code || null,
    decline_reason_by: o.decline_reason_by || null, decline_reason_at: o.decline_reason_at || null,
    created_at: o.created_at, updated_at: o.updated_at
  });

  /* ---------- basic fraud alerts (admin-only, manual decision) ----------
     Builder-default thresholds: same phone 3+ orders/24h or 5+/7d,
     same address 3+/24h, coupon discount 3+/7d same phone, publisher
     return+cancel >=50% of 5+ finished orders, phone 3+ returns,
     click spam 30+/hour same visitor, self-order attempt, duplicate
     deposit TrxID attempt, brand message/invite rate-limit hits.
     Alerts NEVER auto-suspend/cancel and are never customer-facing. */
  const hashKey = v => crypto.createHash('sha256').update(String(v)).digest('hex').slice(0, 32);
  const createFraudAlert = ({ type, severity = 'medium', dedupeKey, shopId = null,
    resellerId = null, orderId = null, reason, details = null }) => {
    try {
      const open = db.prepare("SELECT id FROM fraud_alerts WHERE dedupe_key=? AND status='open'")
        .get(dedupeKey);
      if (open) {
        db.prepare(`UPDATE fraud_alerts SET occurrences=occurrences+1,
          order_id=COALESCE(?,order_id), details=?, updated_at=? WHERE id=?`)
          .run(orderId, details ? JSON.stringify(details) : null, nowISO(), open.id);
        return { id: open.id, created: false };
      }
      const info = db.prepare(`INSERT INTO fraud_alerts
        (alert_type,severity,dedupe_key,shop_id,reseller_id,order_id,reason_bn,details)
        VALUES(?,?,?,?,?,?,?,?)`).run(type, severity, dedupeKey, shopId,
        resellerId, orderId, reason, details ? JSON.stringify(details) : null);
      const id = Number(info.lastInsertRowid);
      try {
        db.prepare("SELECT id FROM users WHERE role='admin' AND is_active=1").all()
          .forEach(a => notify(a.id, 'Fraud alert — যাচাই করুন', 'Fraud alert — যাচাই করুন',
            reason, reason, '/admin/network-tools'));
      } catch {}
      return { id, created: true };
    } catch (e) { console.error('fraud alert failed', type, e.message); return null; }
  };
  const checkReturnRate = (resellerId, shopId = null, orderId = null) => {
    try {
      const agg = db.prepare(`SELECT
        SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) delivered,
        SUM(CASE WHEN status IN ('returned','cancelled') THEN 1 ELSE 0 END) bad
        FROM reseller_orders WHERE reseller_id=?`).get(resellerId);
      const finished = (agg.delivered || 0) + (agg.bad || 0);
      if (finished >= 5 && agg.bad / finished >= 0.5)
        createFraudAlert({ type: 'reseller_return_rate', severity: 'high',
          dedupeKey: `return_rate:reseller:${resellerId}`, shopId, resellerId, orderId,
          reason: `একজন publisher-এর শেষ ${finished}টা শেষ হওয়া order-এর মধ্যে ${agg.bad}টা return/cancel — যাচাই করুন (auto কোনো ব্যবস্থা নেওয়া হয়নি)।`,
          details: { finished, returned_or_cancelled: agg.bad } });
    } catch {}
  };
  const checkOrderFraud = ({ orderId, shopId, resellerId, phoneKey, address,
    isSelfOrder, couponDiscount }) => {
    try {
      if (isSelfOrder)
        createFraudAlert({ type: 'self_order', severity: 'medium',
          dedupeKey: `self_order:${resellerId}:${new Date().toISOString().slice(0, 10)}`,
          shopId, resellerId, orderId,
          reason: 'Publisher নিজের link/coupon দিয়ে নিজেই order করেছে — commission আগের নিয়মেই ৳0। বারবার হলে যাচাই করুন।',
          details: { commission_zeroed: true } });
      const phone24 = db.prepare(`SELECT
        (SELECT COUNT(*) FROM reseller_orders WHERE customer_phone LIKE ?
          AND created_at>=datetime('now','-1 day')) +
        (SELECT COUNT(*) FROM orders WHERE ship_phone LIKE ?
          AND created_at>=datetime('now','-1 day')) c`)
        .get('%' + phoneKey, '%' + phoneKey).c;
      const phone7 = db.prepare(`SELECT COUNT(*) c FROM reseller_orders
        WHERE customer_phone LIKE ? AND created_at>=datetime('now','-7 days')`)
        .get('%' + phoneKey).c;
      if (phone24 >= 3 || phone7 >= 5)
        createFraudAlert({ type: 'phone_order_velocity',
          severity: phone24 >= 5 ? 'high' : 'medium',
          dedupeKey: `phone_velocity:${hashKey(phoneKey)}`, shopId, resellerId, orderId,
          reason: `একই mobile number থেকে ২৪ ঘণ্টায় ${phone24}টা / ৭ দিনে ${phone7}টা order এসেছে — কল করে যাচাই করুন।`,
          details: { orders_24h: phone24, orders_7d: phone7 } });
      const normAddr = String(address || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (normAddr.length >= 8) {
        const sameAddr = db.prepare(`SELECT customer_address FROM reseller_orders
          WHERE created_at>=datetime('now','-1 day') ORDER BY id DESC LIMIT 500`).all()
          .filter(r => String(r.customer_address || '').toLowerCase()
            .replace(/\s+/g, ' ').trim() === normAddr).length;
        if (sameAddr >= 3)
          createFraudAlert({ type: 'address_order_velocity', severity: 'medium',
            dedupeKey: `address_velocity:${hashKey(normAddr)}`, shopId, resellerId, orderId,
            reason: `একই ঠিকানা থেকে ২৪ ঘণ্টায় ${sameAddr}টা order এসেছে — যাচাই করুন।`,
            details: { orders_24h_same_address: sameAddr } });
      }
      if (couponDiscount > 0) {
        const couponUses = db.prepare(`SELECT COUNT(*) c FROM reseller_orders
          WHERE customer_phone LIKE ? AND coupon_discount>0
          AND created_at>=datetime('now','-7 days')`).get('%' + phoneKey).c;
        if (couponUses >= 3)
          createFraudAlert({ type: 'coupon_repeat_use', severity: 'low',
            dedupeKey: `coupon_repeat:${hashKey(phoneKey)}`, shopId, resellerId, orderId,
            reason: `একই mobile number ৭ দিনে ${couponUses}বার coupon ছাড় নিয়েছে — যাচাই করুন।`,
            details: { coupon_orders_7d: couponUses } });
      }
      const phoneReturns = db.prepare(`SELECT COUNT(*) c FROM reseller_orders
        WHERE customer_phone LIKE ? AND status='returned'`).get('%' + phoneKey).c;
      if (phoneReturns >= 3)
        createFraudAlert({ type: 'phone_return_history', severity: 'high',
          dedupeKey: `phone_returns:${hashKey(phoneKey)}`, shopId, resellerId, orderId,
          reason: `এই mobile number-এর আগের ${phoneReturns}টা order return হয়েছে — confirm কল ও delivery charge advance বিবেচনা করুন।`,
          details: { returned_orders: phoneReturns } });
      checkReturnRate(resellerId, shopId, orderId);
    } catch (e) { console.error('order fraud check failed', e.message); }
  };

  /* ---------- public: shop directory + products ---------- */
  app.get('/api/reseller/shops', (req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops WHERE active=1 AND listed=1 ORDER BY sort_order').all();
    /* One GROUP BY count for every shop instead of one query per shop
       (remote Turso: each query is a network round trip). */
    const counts = new Map(db.prepare(`SELECT c.slug, COUNT(*) c FROM products p
      JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' GROUP BY c.slug`).all()
      .map(r => [r.slug, r.c]));
    res.json({ shops: shops.map(s => publicShop(s,
      (s.type || 'internal') === 'external' ? undefined
        : JSON.parse(s.category_slugs || '[]').reduce((n, c) => n + (counts.get(c) || 0), 0), req)) });
  });
  /* Pre-sale commission is shown as a range, never exact: exact tk plus
     the known profit share would reveal the private buy cost
     (cost = price - commission/share). Exact earnings still appear on
     the publisher's own orders/ledger after a sale. External owner-set
     commission is not derived from buy cost, so it stays exact. */
  const commissionRange = (p, shop, userId) => {
    const exact = commissionFor(p, shop, userId);
    if (exact == null) return null;
    if ((shop?.type || 'internal') === 'external') return { min: exact, max: exact, exact: true };
    const step = exact >= 500 ? 100 : exact >= 200 ? 50 : 25;
    const min = Math.max(0, Math.floor(exact / step) * step);
    return { min, max: min + step, exact: false };
  };
  /* Commission range only for a signed-in publisher; guests see null. */
  const productView = (p, shop, req) => ({ ...publicProduct(p, p.cat_slug !== undefined
      ? { category: { slug: p.cat_slug, name_en: p.cat_name_en, name_bn: p.cat_name_bn } } : {}),
    sku: 'RL' + p.id, shop_id: shop?.id || null, shop_slug: shop?.slug || null,
    shop_name: shop?.name || null, shop_icon: shop?.icon || null,
    /* Featured homepage slot: product-target label + shop-target label. */
    featured: featuredSets().productIds.has(p.id),
    featured_shop: !!(shop && featuredSets().shopIds.has(shop.id)),
    ...(isResellerReq(req) ? { profit_share_pct: shop?.profit_share_pct ?? null } : {}),
    commission_tk: null, // exact pre-sale commission would reveal buy cost
    commission_range: isResellerReq(req) ? commissionRange(p, shop, req.user.id) : null,
    /* Base commission above never includes conditional rule bonus. */
    ...(isResellerReq(req) && shop && (shop.type || 'internal') === 'external'
      ? { conditional_rules: conditionalRulesFor(shop, p) } : {}),
    ...(isResellerReq(req) && shop ? { my_tier: tierForPublisher(req.user.id, shop.id).name } : {}) });
  /* Products tab: ready-to-post products across listed shops.
     Filters: shop slug, in_stock=1, q; sort: commission | best_selling | newest.
     Filter/sort/page all in SQL: this used to load every product and run
     one category query per product (~1,172 remote queries, ~23s) just to
     show the first 60. Now: shops + count + one page = 3 queries. */
  app.get('/api/reseller/products', (req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops WHERE active=1 AND listed=1 ORDER BY sort_order').all();
    const byCat = new Map();
    shops.forEach(sh => JSON.parse(sh.category_slugs || '[]').forEach(c => { if (!byCat.has(c)) byCat.set(c, sh); }));
    let cats = [...byCat.keys()];
    let extShop = null;
    if (req.query.shop) {
      const sh = shops.find(s => s.slug === String(req.query.shop));
      if (sh && (sh.type || 'internal') === 'external') extShop = sh;
      cats = sh && !extShop ? JSON.parse(sh.category_slugs || '[]').filter(c => byCat.get(c) === sh) : [];
    }
    if (extShop) {
      const q0 = String(req.query.q || '').trim();
      const rows0 = db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en, c.name_bn AS cat_name_bn
        FROM products p LEFT JOIN categories c ON c.id=p.category_id
        WHERE p.status='active' AND p.shop_id=? ${req.query.in_stock === '1' ? 'AND p.stock>0' : ''}
        ${q0 ? 'AND (p.name_bn LIKE ? OR p.name_en LIKE ?)' : ''} ORDER BY p.sold DESC, p.id DESC LIMIT 120`)
        .all(extShop.id, ...(q0 ? [`%${q0}%`, `%${q0}%`] : []));
      const mapped0 = rows0.map(p => productView(p, extShop, req));
      return res.json({ products: [...mapped0.filter(p => p.featured),
        ...mapped0.filter(p => !p.featured)], total: rows0.length });
    }
    if (!cats.length) return res.json({ products: [], total: 0 });
    const where = ["p.status='active'", "p.product_type='direct'",
      `c.slug IN (${cats.map(() => '?').join(',')})`];
    const args = [...cats];
    if (req.query.in_stock === '1') where.push('p.stock > 0');
    const q = String(req.query.q || '').trim();
    if (q) {
      const like = `%${q}%`;
      const qCats = cats.filter(c => byCat.get(c).name.toLowerCase().includes(q.toLowerCase()));
      where.push(`(p.name_bn LIKE ? OR p.name_en LIKE ? OR ('RL' || p.id) LIKE ?
        ${qCats.length ? `OR c.slug IN (${qCats.map(() => '?').join(',')})` : ''})`);
      args.push(like, like, like, ...qCats);
    }
    /* Commission needs each shop's share for its categories: CASE on slug. */
    const shareCase = `CASE c.slug ${cats.map(() => 'WHEN ? THEN ?').join(' ')} ELSE 60 END`;
    const shareArgs = cats.flatMap(c => [c, byCat.get(c).profit_share_pct]);
    const commExpr = `COALESCE(MAX(0, p.price - p.supplier_cost) * (${shareCase}) / 100.0, -1)`;
    const sort = isResellerReq(req) ? String(req.query.sort || 'best_selling') : 'best_selling';
    const orderBy = sort === 'commission' ? `${commExpr} DESC, p.sold DESC, p.id DESC`
      : sort === 'newest' ? 'p.id DESC'
      : `p.sold DESC, ${commExpr} DESC, p.id DESC`;
    const orderArgs = sort === 'newest' ? [] : shareArgs;
    const total = db.prepare(`SELECT COUNT(*) c FROM products p JOIN categories c ON c.id=p.category_id
      WHERE ${where.join(' AND ')}`).get(...args).c;
    const offset = Math.max(0, Math.floor(num(req.query.offset, 0)));
    const limit = Math.min(120, Math.max(1, Math.floor(num(req.query.limit, 60))));
    const rows = db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en, c.name_bn AS cat_name_bn
      FROM products p JOIN categories c ON c.id=p.category_id
      WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
      .all(...args, ...orderArgs, limit, offset);
    let out = rows.map(p => productView(p, byCat.get(p.cat_slug), req));
    let totalAll = total;
    /* External-shop products ride along on the first page (no shop filter). */
    if (!req.query.shop && offset === 0) {
      const ext = db.prepare(`SELECT p.*, s.id AS ext_shop_id FROM products p
        JOIN reseller_shops s ON s.id=p.shop_id AND s.active=1 AND s.type='external'
        WHERE p.status='active' ${req.query.in_stock === '1' ? 'AND p.stock>0' : ''}
        ${q ? 'AND (p.name_bn LIKE ? OR p.name_en LIKE ?)' : ''} ORDER BY p.sold DESC, p.id DESC LIMIT 60`)
        .all(...(q ? [`%${q}%`, `%${q}%`] : []));
      const shopMap = new Map(shops.map(x => [x.id, x]));
      out = [...ext.map(p => productView(p, shopMap.get(p.ext_shop_id), req)), ...out];
      totalAll += ext.length;
    }
    /* Featured products surface first in the publisher catalog. */
    out = [...out.filter(p => p.featured), ...out.filter(p => !p.featured)];
    res.json({ products: out, total: totalAll });
  });
  /* Join one shop program. Internal shops approve instantly;
     future external brands can be inserted as pending instead. */
  /* Publisher program directory (Awin advertiser directory): every
     program with terms, tiers and real performance metrics. */
  app.get('/api/reseller/programs', (req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops WHERE active=1 AND listed=1 ORDER BY sort_order').all();
    const clickAgg = new Map(db.prepare(`SELECT shop_id,COUNT(*) clicks,
      COUNT(DISTINCT visitor_hash) uniques FROM reseller_clicks
      WHERE shop_id IS NOT NULL GROUP BY shop_id`).all().map(r => [r.shop_id, r]));
    const orderAgg = new Map(db.prepare(`SELECT shop_id,COUNT(*) orders,
      SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) delivered,
      SUM(CASE WHEN status IN ('returned','cancelled') THEN 1 ELSE 0 END) declined,
      SUM(CASE WHEN status NOT IN ('returned','cancelled') THEN commission ELSE 0 END) commission
      FROM reseller_orders WHERE shop_id IS NOT NULL GROUP BY shop_id`).all().map(r => [r.shop_id, r]));
    const pubAgg = new Map(db.prepare(`SELECT shop_id,COUNT(*) publishers
      FROM reseller_shop_joins WHERE status='approved' GROUP BY shop_id`).all().map(r => [r.shop_id, r.publishers]));
    const extComm = new Map(db.prepare(`SELECT shop_id,MIN(owner_commission) lo,MAX(owner_commission) hi
      FROM products WHERE shop_id IS NOT NULL AND status='active' AND owner_commission>0
      GROUP BY shop_id`).all().map(r => [r.shop_id, r]));
    const myJoins = req.user ? new Map(db.prepare(
      'SELECT shop_id,status FROM reseller_shop_joins WHERE user_id=?').all(req.user.id)
      .map(r => [r.shop_id, r.status])) : new Map();
    const tiers = programTiers();
    let myInterests = [];
    if (req.user && isResellerReq(req)) {
      try {
        const prof = db.prepare('SELECT directory_categories FROM reseller_profiles WHERE user_id=?')
          .get(req.user.id);
        myInterests = JSON.parse(prof?.directory_categories || '[]')
          .map(v => String(v).toLowerCase());
      } catch {}
    }
    res.json({ tiers, programs: shops.map(s => {
      const c = clickAgg.get(s.id) || {}, o = orderAgg.get(s.id) || {};
      const clicks = c.clicks || 0, orders = o.orders || 0;
      const commission = money(o.commission || 0);
      const ext = (s.type || 'internal') === 'external';
      const ec = extComm.get(s.id);
      return { ...publicShop(s, undefined, req),
        publishers: pubAgg.get(s.id) || 0,
        /* Performance metrics are publisher-only (profit privacy). */
        ...(isResellerReq(req) ? { metrics: { clicks, unique_clicks: c.uniques || 0, orders,
          delivered: o.delivered || 0, declined: o.declined || 0,
          conversion_pct: clicks ? Math.round(orders / clicks * 1000) / 10 : null,
          approval_pct: orders ? Math.round((o.delivered || 0) / orders * 1000) / 10 : null,
          reversal_pct: orders ? Math.round((o.declined || 0) / orders * 1000) / 10 : null,
          epc: clicks ? money(commission / clicks) : null } } : {}),
        commission_terms: ext
          ? { type: 'fixed_per_sale', brand_commission_min: ec?.lo ?? null,
              brand_commission_max: ec?.hi ?? null,
              publisher_share_pct: tiers[0].external_reseller_pct,
              note: 'Brand প্রতি product-এ commission ঠিক করে; publisher tier অনুযায়ী 70–80% পায়' }
          : { type: 'profit_share', publisher_share_pct: Math.max(s.profit_share_pct, tiers[0].internal_share_pct),
              note: 'Delivered order-এর profit-এর share; tier বাড়লে share বাড়ে' },
        payout_min: 500, payout_method: 'bKash/Rocket',
        joined_status: myJoins.get(s.id) || null,
        ...(req.user && isResellerReq(req) ? (() => {
          /* Recommended score from declared interests + real metrics. */
          const cats = shopCategorySet(s.id);
          const overlap = myInterests.filter(c => cats.has(c));
          const reasons = [];
          let score = 0;
          if (overlap.length) {
            score += Math.min(40, overlap.length * 20);
            reasons.push(`আপনার আগ্রহের category মিলেছে: ${overlap.slice(0, 3).join(', ')}`);
          } else if (myInterests.length)
            reasons.push('আপনার ঘোষণা করা category সরাসরি মেলেনি');
          else reasons.push('Directory profile-এ category দিলে match আরও ঠিক হবে');
          const approval = orders ? (o.delivered || 0) / orders : null;
          if (orders >= 5 && approval !== null) {
            score += Math.round(approval * 30);
            reasons.push(`Delivered হার ${Math.round(approval * 100)}%`);
          } else reasons.push('Order data এখনো কম');
          const conv = clicks ? orders / clicks : null;
          if (clicks >= 50 && conv !== null) {
            score += Math.min(20, Math.round(conv * 200));
            reasons.push(`Click থেকে order হার ${(conv * 100).toFixed(1)}%`);
          }
          const productCount = db.prepare(
            "SELECT COUNT(*) c FROM products WHERE shop_id=? AND status='active'")
            .get(s.id).c;
          score += productCount >= 100 ? 10 : productCount >= 20 ? 7
            : productCount > 0 ? 4 : 0;
          if (productCount > 0) reasons.push(`${productCount}টা active product`);
          return { my_tier: tierForPublisher(req.user.id, s.id).name,
            match_score: Math.min(100, score), match_reasons: reasons };
        })() : {}) };
    }) });
  });
  app.post('/api/reseller/shops/:slug/join', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const shop = shopBySlug(req.params.slug);
    if (!shop || shop.listed === 0) return res.status(404).json({ error: 'Shop not found' });
    const joinStatus = shop.join_approval === 'manual' ? 'pending' : 'approved';
    db.prepare(`INSERT OR IGNORE INTO reseller_shop_joins(user_id,shop_id,status) VALUES(?,?,?)`)
      .run(req.user.id, shop.id, joinStatus);
    const join = db.prepare('SELECT status FROM reseller_shop_joins WHERE user_id=? AND shop_id=?')
      .get(req.user.id, shop.id);
    res.json({ ok: true, shop_slug: shop.slug, status: join.status });
  });
  app.delete('/api/reseller/shops/:slug/join', requireUser, (req, res) => {
    const shop = shopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    db.prepare('DELETE FROM reseller_shop_joins WHERE user_id=? AND shop_id=?')
      .run(req.user.id, shop.id);
    res.json({ ok: true, shop_slug: shop.slug, status: null });
  });
  app.get('/api/reseller/shops/:slug/products', (req, res) => {
    const shop = shopBySlug(req.params.slug);
    if (!shop || shop.listed === 0) return res.status(404).json({ error: 'Shop not found' });
    const cats = JSON.parse(shop.category_slugs || '[]');
    const ph = cats.map(() => '?').join(',');
    const rows = (shop.type || 'internal') === 'external'
      ? db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en, c.name_bn AS cat_name_bn
          FROM products p LEFT JOIN categories c ON c.id=p.category_id
          WHERE p.status='active' AND p.shop_id=? ORDER BY p.sold DESC, p.id DESC LIMIT 120`).all(shop.id)
      : cats.length ? db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en, c.name_bn AS cat_name_bn
      FROM products p JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' AND c.slug IN (${ph})
      ORDER BY p.sold DESC, p.id DESC LIMIT 120`).all(...cats) : [];
    const mapped = rows.map(p => productView(p, shop, req));
    res.json({ shop: publicShop(shop, undefined, req),
      products: [...mapped.filter(p => p.featured), ...mapped.filter(p => !p.featured)] });
  });

  /* Tracking link: /r/<code>/<product-slug> -> product page, click counted. */
  app.get('/r/:code/:slug', (req, res) => {
    const prof = profileByCode(req.params.code);
    const p = db.prepare("SELECT * FROM products WHERE slug=? AND status='active'").get(String(req.params.slug || ''));
    if (prof && p) {
      const subId = cleanSub(req.query.clickref || req.query.sub_id);
      const shop = shopForProduct(p);
      /* No approved join for this shop: buyer still reaches the product,
         but no click/attribution is recorded. */
      if (!canEarnFromShop(prof.user_id, shop))
        return res.redirect(302, `/product/${p.slug}`);
      const ua = String(req.headers['user-agent'] || '').slice(0, 300);
      /* Bot/preview crawlers and the publisher's own clicks never count. */
      const isBot = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slackbot|discordbot|headless/i.test(ua);
      const isSelf = req.user && req.user.id === prof.user_id;
      const disc = req.query.discount === '50' ? '&discount=50' : '';
      const mk = req.query.markup !== undefined ? cleanMarkup(req.query.markup)
        : req.query.store === '1' ? cleanMarkup(prof.default_markup) : 0;
      const mkQs = ''; // markup lives in the click row, not the buyer URL
      const sub = subId ? `&clickref=${encodeURIComponent(subId)}` : '';
      if (isBot || isSelf)
        return res.redirect(302, `/reseller/order/${p.slug}?ref=${encodeURIComponent(prof.code)}${sub}${disc}${mk > 0 ? `&markup=${mk}` : ''}`);
      /* Unique visitor = hashed IP + user-agent (raw IP never stored). */
      const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
      const visitorHash = crypto.createHash('sha256').update(ip + '|' + ua).digest('hex');
      /* Same visitor re-clicking the same product within 60s is one click. */
      const recent = db.prepare(`SELECT click_id FROM reseller_clicks WHERE reseller_id=?
        AND product_id=? AND visitor_hash=? AND created_at >= datetime('now','-60 seconds')
        ORDER BY id DESC LIMIT 1`).get(prof.user_id, p.id, visitorHash);
      const clickId = recent?.click_id || 'CLK' + crypto.randomBytes(6).toString('hex').toUpperCase();
      if (!recent) try { db.prepare(`INSERT INTO reseller_clicks(reseller_id,product_id,click_id,shop_id,sub_id,referrer,user_agent,visitor_hash,markup,discount)
        VALUES(?,?,?,?,?,?,?,?,?,?)`).run(prof.user_id, p.id, clickId, shop?.id || null, subId,
        String(req.headers.referer || '').slice(0, 300) || null, ua || null, visitorHash, mk,
        req.query.discount === '50' ? 50 : 0);
        const clickSpam = db.prepare(`SELECT COUNT(*) c FROM reseller_clicks
          WHERE visitor_hash=? AND created_at>=datetime('now','-1 hour')`).get(visitorHash).c;
        if (clickSpam >= 30)
          createFraudAlert({ type: 'click_spam', severity: 'medium',
            dedupeKey: `click_spam:${hashKey(visitorHash)}:${new Date().toISOString().slice(0, 10)}`,
            shopId: shop?.id || null, resellerId: prof.user_id,
            reason: `একই visitor থেকে ১ ঘণ্টায় ${clickSpam}টা tracking click এসেছে — fake click কিনা যাচাই করুন।`,
            details: { clicks_last_hour: clickSpam } });
      } catch {}
      else if (mk > 0 || req.query.discount === '50') try { db.prepare('UPDATE reseller_clicks SET markup=?,discount=? WHERE click_id=?').run(mk, req.query.discount === '50' ? 50 : 0, clickId); } catch {}
      /* Last-click attribution cookie, 30 days (Awin-style cookie window). */
      res.setHeader('Set-Cookie',
        `rl_attr=${encodeURIComponent([prof.code, clickId, subId || ''].join('.'))}; Max-Age=${30 * 86400}; Path=/; SameSite=Lax; HttpOnly${String(req.headers['x-forwarded-proto'] || '').includes('https') || req.secure ? '; Secure' : ''}`);
      return res.redirect(302, `/reseller/order/${p.slug}?ref=${encodeURIComponent(prof.code)}&click=${clickId}${sub}${disc}${mkQs}`);
    }
    return res.redirect(302, '/reseller-portal');
  });

  /* Buyer price quote for a tracking click: final unit price only —
     base price / markup / commission never leave the server. */
  app.get('/api/reseller/quote', (req, res) => {
    const click = db.prepare('SELECT * FROM reseller_clicks WHERE click_id=?')
      .get(String(req.query.click || '').trim());
    const p = db.prepare("SELECT * FROM products WHERE slug=? AND status='active'")
      .get(String(req.query.slug || ''));
    if (!click || !p || click.product_id !== p.id) return res.status(404).json({ error: 'Quote পাওয়া যায়নি' });
    if (profileOf(click.reseller_id)?.status !== 'active') return res.status(403).json({ error: 'Publisher account চালু নেই' });
    res.json({ price: money(p.price + cleanMarkup(click.markup)) });
  });

  /* ---------- buyer order (guest, COD) via publisher link/coupon ---------- */
  app.post('/api/reseller/orders', requireUser, (req, res) => {
    const b = req.body || {};
    const prof = profileByCode(b.reseller_code);
    if (!prof) return res.status(400).json({ error: 'Publisher code ঠিক নেই' });
    const p = db.prepare("SELECT * FROM products WHERE id=? AND status='active' AND product_type='direct'")
      .get(num(b.product_id));
    if (!p) return res.status(400).json({ error: 'Product পাওয়া যায়নি' });
    const qty = Math.min(10, Math.max(1, Math.floor(num(b.qty, 1))));
    if (p.stock < qty) return res.status(400).json({ error: 'Stock শেষ / এতগুলো নেই' });
    const name = String(b.customer_name || '').trim().slice(0, 120);
    const phone = String(b.customer_phone || '').replace(/[^\d+]/g, '').slice(0, 15);
    const address = String(b.customer_address || '').trim().slice(0, 400);
    const area = b.customer_area === 'dhaka' ? 'dhaka' : 'outside';
    if (name.length < 3) return res.status(400).json({ error: 'আপনার পুরো নাম লিখুন' });
    if (phone.replace(/\D/g, '').length < 11) return res.status(400).json({ error: 'সঠিক ১১ সংখ্যার mobile number লিখুন' });
    if (address.length < 8) return res.status(400).json({ error: 'পুরো ঠিকানা লিখুন — বাসা/রাস্তা, এলাকা, জেলা' });
    const shop = shopForProduct(p);
    if (!canEarnFromShop(prof.user_id, shop))
      return res.status(403).json({ error: 'Publisher এই shop-এ approved নয় — order নেওয়া যাচ্ছে না' });
    /* Duplicate guard: same click already ordered, or same phone ordered
       the same product in the last 24h (still active) — likely a double
       submit / repeat tap, not a second real order. */
    const phoneKey = phone.replace(/\D/g, '').slice(-11);
    const dupClick = String(b.click_id || '').trim()
      ? db.prepare('SELECT code FROM reseller_orders WHERE click_id=?').get(String(b.click_id).trim()) : null;
    if (dupClick) return res.status(409).json({ error: `এই link থেকে order হয়ে গেছে (${dupClick.code})`, code: dupClick.code });
    const dup = db.prepare(`SELECT code, customer_phone FROM reseller_orders WHERE product_id=?
      AND status NOT IN ('cancelled','returned') AND created_at >= datetime('now','-24 hours')
      ORDER BY id DESC LIMIT 50`).all(p.id)
      .find(o => o.customer_phone.replace(/\D/g, '').slice(-11) === phoneKey);
    if (dup) {
      createFraudAlert({ type: 'duplicate_order_attempt', severity: 'low',
        dedupeKey: `duplicate_attempt:${hashKey(phoneKey)}:${p.id}`,
        shopId: shop?.id || null, resellerId: prof.user_id,
        reason: 'একই mobile number থেকে ২৪ ঘণ্টার মধ্যে একই product আবার order করার চেষ্টা হয়েছে — duplicate guard block করেছে।',
        details: { product_id: p.id, existing_order_code: dup.code } });
      return res.status(409).json({ error: `একই number থেকে এই product-এর order আছে (${dup.code}) — আবার order করতে চাইলে আগেরটা শেষ হোক বা আমাদের জানাও`, code: dup.code });
    }
    /* Self-order guard: publisher buying through own link/coupon (logged in
       as themself, or buyer phone = own mobile/bKash) earns no commission.
       The order itself is allowed; only the commission is zeroed. */
    const selfPhones = [prof.user_mobile, prof.bkash_number]
      .map(v => String(v || '').replace(/\D/g, '').slice(-11)).filter(v => v.length === 11);
    const isSelfOrder = (req.user && req.user.id === prof.user_id) || selfPhones.includes(phoneKey);
    const guardNote = isSelfOrder ? 'self_order: commission 0' : null;
    /* Campaign markup: publisher adds up to ৳1000 on top of the base price
       and keeps 100% of it; base commission (60% of base profit) unchanged. */
    /* Markup comes from the server-side click record when present;
       client-sent markup is only a fallback for old coupon links. */
    /* Markup/discount proof: only the server-side click record counts
       (bound to this publisher + product, 30-day window). Client-sent
       markup / coupon_discount are ignored — they were forgeable. */
    const clickRow = String(b.click_id || '').trim()
      ? db.prepare(`SELECT markup,discount FROM reseller_clicks WHERE click_id=?
          AND reseller_id=? AND product_id=?
          AND created_at >= datetime('now','-30 days')`)
          .get(String(b.click_id).trim(), prof.user_id, p.id) : null;
    const isExternal = shop && (shop.type || 'internal') === 'external';
    const markup = isExternal || isSelfOrder || !clickRow ? 0 : cleanMarkup(clickRow.markup);
    const sell = money((p.price + markup) * qty);
    const voucherCode = validOrderVoucher(
      String(b.voucher_code || b.coupon_code || '').trim().toUpperCase().slice(0, 40) || null,
      money(p.price * qty), prof);
    /* External: owner-set commission per unit; publisher tier share /
       RibhLife rest. Owner keeps sell price minus that commission and
       does packing/delivery. One advanced commission rule (highest
       priority match) may adjust the total; it is locked in below. */
    const baseOwnerCommissionTotal = isExternal
      ? money(Math.max(0, num(p.owner_commission)) * qty) : 0;
    const tierEarly = tierForPublisher(prof.user_id, shop?.id);
    const ruleApplied = isExternal && !isSelfOrder
      ? applyCommissionRule({ shop, product: p, qty, subtotal: money(p.price * qty),
          baseTotal: baseOwnerCommissionTotal, resellerId: prof.user_id,
          tierName: tierEarly.name, phoneKey, voucherCode,
          resellerCode: prof.code })
      : { total: baseOwnerCommissionTotal, rule: null, snapshot: null, bonus: 0 };
    const ownerCommissionTotal = isExternal ? ruleApplied.total : 0;
    const buy = isExternal ? null : (p.supplier_cost == null ? null : money(p.supplier_cost * qty));
    const profit = isExternal ? ownerCommissionTotal
      : buy == null ? money(markup * qty)
      : money(Math.max(0, (p.price - p.supplier_cost) * qty) + markup * qty);
    const tier = tierForPublisher(prof.user_id, shop?.id);
    const share = shop ? Math.max(shop.profit_share_pct, tier.internal_share_pct) : 60;
    const tierPct = isExternal ? tier.external_reseller_pct : share;
    const baseCommission = isSelfOrder ? 0
      : isExternal ? money(ownerCommissionTotal * tier.external_reseller_pct / 100)
      : money((buy == null ? 0 : Math.max(0, (p.price - p.supplier_cost) * qty) * share / 100) + markup * qty);
    /* Buyer ৳50 coupon discount comes out of the publisher's own
       commission (e.g. 276 -> 226); capped so commission never < 0. */
    const couponDiscount = clickRow && num(clickRow.discount) === 50 && !isSelfOrder
      ? money(Math.min(50, baseCommission)) : 0;
    const commission = money(baseCommission - couponDiscount);
    /* Team override: upline (who invited this publisher) earns tier % of
       the commission, from RibhLife's share. No override on self-orders,
       suspended/missing upline, or zero commission. */
    let overrideId = null, overrideAmount = 0;
    if (!isExternal && !isSelfOrder && commission > 0) {
      const up = db.prepare(`SELECT u.referred_by AS up_id FROM users u WHERE u.id=?`).get(prof.user_id)?.up_id;
      if (up && up !== prof.user_id) {
        const upProf = profileOf(up);
        if (upProf && upProf.status === 'active') {
          overrideId = up;
          overrideAmount = money(commission * tierOf(teamSales(up)).rate / 100);
          if (overrideAmount <= 0) overrideId = null;
        }
      }
    }
    /* Customer cashback comes from network share only (publisher 60% untouched), capped at product cashback. */
    const customerCashback = CUSTOMER_CASHBACK_ENABLED && req.user && req.user.id !== prof.user_id ? money(Math.min(num(p.cashback)*qty, Math.max(0, profit-baseCommission))) : 0;
    const delivery = area === 'dhaka' ? 60 : 120;
    /* Attribution: explicit click > 30-day cookie > coupon code only. */
    let clickId = String(b.click_id || '').trim() || null;
    let subId = cleanSub(b.sub_id || b.clickref);
    let source = clickId ? 'link' : 'coupon';
    if (!clickId) {
      const attr = (parseCookie(req, 'rl_attr') || '').split('.');
      if (attr[0] && attr[0].toUpperCase() === prof.code.toUpperCase() && attr[1]) {
        clickId = attr[1]; subId = subId || cleanSub(attr[2]); source = 'cookie';
      }
    }
    if (clickId && !db.prepare(`SELECT 1 FROM reseller_clicks WHERE click_id=?
        AND reseller_id=? AND product_id=? AND created_at >= datetime('now','-30 days')`)
        .get(clickId, prof.user_id, p.id)) {
      clickId = null; source = 'coupon';
    }
    const validationDue = null; // set on delivery: delivered_at + HOLD_DAYS
    const code = 'RLR' + crypto.randomBytes(4).toString('hex').toUpperCase();
    /* Reserve stock atomically; insert failure restores it. */
    const reserved = db.prepare(`UPDATE products SET stock=stock-?, sold=sold+?
      WHERE id=? AND stock>=?`).run(qty, qty, p.id, qty);
    if (!reserved.changes) return res.status(400).json({ error: 'Stock শেষ / এতগুলো নেই' });
    let info;
    try {
    info = db.prepare(`INSERT INTO reseller_orders(code,reseller_id,shop_id,product_id,product_name,
      qty,sell_price,buy_cost,profit,commission,network_share,delivery_charge,total,
      customer_name,customer_phone,customer_address,customer_area,coupon_discount,
      click_id,sub_id,source,validation_due_at,customer_user_id,customer_cashback,guard_note,
      markup,override_reseller_id,override_amount,override_status,owner_user_id,owner_commission_total,fulfillment,tier_name,tier_pct,
      commission_rule_id,commission_rule_name,commission_rule_snapshot,base_owner_commission_total,rule_bonus_total,voucher_code,stock_reserved)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, prof.user_id, shop?.id || null, p.id,
      p.name_bn || p.name_en, qty, sell, buy, money(profit - couponDiscount), commission,
      money(profit - baseCommission - overrideAmount),
      delivery, money(sell - couponDiscount + delivery), name, phone, address, area, couponDiscount,
      clickId, subId, source, validationDue, req.user?.id || null, customerCashback, guardNote,
      markup, overrideId, overrideAmount, overrideId ? 'pending' : 'none',
      isExternal ? (shop.owner_user_id || p.owner_user_id || null) : null,
      ownerCommissionTotal, isExternal ? 'owner' : 'ribhlife', tier.name, tierPct,
      ruleApplied.rule?.id || null, ruleApplied.rule?.name || null,
      ruleApplied.snapshot ? JSON.stringify(ruleApplied.snapshot) : null,
      isExternal ? baseOwnerCommissionTotal : null,
      isExternal ? money(ownerCommissionTotal - baseOwnerCommissionTotal) : 0,
      voucherCode, 1);
    } catch (e) {
      db.prepare('UPDATE products SET stock=stock+?, sold=MAX(0,sold-?) WHERE id=?').run(qty, qty, p.id);
      throw e;
    }
    logEvent(Number(info.lastInsertRowid), 'buyer', 'order_created',
      `Order created via ${source}${subId ? ' · clickref ' + subId : ''}${guardNote ? ' · ' + guardNote : ''}` +
      (ruleApplied.rule ? ` · commission rule: ${ruleApplied.rule.name}` : ''));
    checkOrderFraud({ orderId: Number(info.lastInsertRowid), shopId: shop?.id || null,
      resellerId: prof.user_id, phoneKey, address, isSelfOrder, couponDiscount });
    /* Featured-slot attribution (measurement only; commission and
       publisher tracking above are untouched). */
    recordFeaturedOrder({ slotId: num(b.featured_slot_id) || num(parseCookie(req, 'rl_feat')),
      orderType: 'reseller', orderId: Number(info.lastInsertRowid),
      orderCode: code, productIds: [p.id] });
    recordPlacementOrder({ bookingId: num(b.placement_booking_id) || num(parseCookie(req, 'rl_place')),
      orderType: 'reseller', orderId: Number(info.lastInsertRowid),
      orderCode: code, productIds: [p.id] });
    try { notify(prof.user_id, 'New publisher order', 'নতুন publisher order', `${code}: call the customer to confirm.`, `${code} — ক্রেতাকে কল করে confirm করো।`, '/reseller'); } catch {}
    if (isExternal && shop.owner_user_id) {
      try { notify(shop.owner_user_id, 'New shop order', 'আপনার shop-এ নতুন order',
        `${code}: ${p.name_bn || p.name_en} — packing ও delivery আপনাকেই করতে হবে।`,
        `${code}: ${p.name_bn || p.name_en} — packing ও delivery আপনাকেই করতে হবে।`, '/shop-owner', { email: false }); } catch {}
      sendNoticeEmail(shop.owner_user_id, `নতুন order ${code} — ${shop.name}`,
        `আপনার shop-এ নতুন order এসেছে: ${p.name_bn || p.name_en} × ${qty}, মোট ৳${money(sell + delivery)} (delivery সহ)। Packing ও delivery আপনাকেই করতে হবে — RibhLife করবে না। Publisher ক্রেতাকে কল করে confirm করলে panel থেকে shipped/delivered করুন। Delivered হলেই commission কাটবে; return হলে কাটবে না।`,
        '/shop-owner', 'Shop panel-এ order দেখুন');
    }
    res.status(201).json({ ok: true, code, total: money(sell - couponDiscount + delivery),
      coupon_discount: couponDiscount, customer_cashback: customerCashback, account_linked: !!req.user, id: Number(info.lastInsertRowid) });
  });

  /* ---------- publisher account ---------- */
  app.post('/api/reseller/join', requireUser, (req, res) => {
    let prof = profileOf(req.user.id);
    const bkash = String(req.body?.bkash_number || req.user.pay_number || '').replace(/[^\d+]/g, '').slice(0, 15) || null;
    let freshApplication = false;
    if (!prof) {
      freshApplication = true;
      let code;
      do { code = 'RL' + crypto.randomBytes(3).toString('hex').toUpperCase(); }
      while (db.prepare('SELECT 1 FROM reseller_profiles WHERE code=?').get(code));
      /* Manual approval (Huzaif 2026-12-20): new publishers stay pending;
         existing active rows are untouched. */
      db.prepare("INSERT INTO reseller_profiles(user_id,code,bkash_number,status,applied_at) VALUES(?,?,?,'pending',?)")
        .run(req.user.id, code, bkash, nowISO());
      prof = profileOf(req.user.id);
      audit(req.user.id, 'reseller.application.create', 'user', req.user.id, { code });
    } else if (prof.status === 'rejected') {
      freshApplication = true;
      /* Rejected applicants may reapply; back to pending for a fresh decision. */
      db.prepare("UPDATE reseller_profiles SET status='pending',bkash_number=COALESCE(?,bkash_number),applied_at=?,decided_at=NULL WHERE user_id=?")
        .run(bkash, nowISO(), req.user.id);
      prof = profileOf(req.user.id);
      audit(req.user.id, 'reseller.application.reapply', 'user', req.user.id, { code: prof.code });
    } else if (prof.status === 'pending' && bkash) {
      db.prepare('UPDATE reseller_profiles SET bkash_number=? WHERE user_id=?').run(bkash, req.user.id);
      prof = profileOf(req.user.id);
    }
    ensurePublisherReferral(req.user.id);
    if (freshApplication) {
      try {
        notifyAdminsLocal('নতুন Publisher আবেদন এসেছে',
          `${req.user.full_name} (${req.user.email}, ${req.user.mobile}) Publisher হতে আবেদন করেছেন — approval বাকি।`, '/admin/users');
        emailAdmins(`নতুন Publisher আবেদন — ${req.user.full_name}`,
          `নতুন Publisher আবেদন এসেছে, approval বাকি।\n\nনাম: ${req.user.full_name}\nEmail: ${req.user.email}\nMobile: ${req.user.mobile}\nbKash: ${bkash || 'দেওয়া হয়নি'}\nPublisher code: ${prof.code}\n\nApprove করতে Admin: ${siteUrl}/admin/users`);
      } catch (e) { console.error('publisher application notify failed', e.message); }
    }
    res.json({ profile: prof, status: prof.status,
      earnings: prof.status === 'active' ? earnings(req.user.id)
        : { pending: 0, hold: 0, confirmed: 0, paid: 0, balance: 0, payable: 0 } });
  });
  app.get('/api/reseller/me', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.json({ profile: null });
    if (prof.status !== 'active' && req.user.role !== 'admin') {
      const brand_applications = db.prepare(`SELECT id,brand_name,website_url,facebook_url,tiktok_url,category,commission_offer,phone_whatsapp,logo_url,status,shop_id,created_at,decided_at
        FROM brand_applications WHERE user_id=? ORDER BY id DESC LIMIT 20`).all(req.user.id);
      return res.json({ profile: prof, status: prof.status,
        earnings: { pending: 0, hold: 0, confirmed: 0, paid: 0, balance: 0, payable: 0 },
        clicks: 0, unique_clicks: 0, orders: [], call_pending: 0, joined_shops: [],
        channels: [], payout_requests: [], brand_applications, referral_dates: [] });
    }
    const clicks = db.prepare('SELECT COUNT(*) c FROM reseller_clicks WHERE reseller_id=?').get(req.user.id).c;
    const unique_clicks = db.prepare(`SELECT COUNT(DISTINCT visitor_hash) c FROM reseller_clicks
      WHERE reseller_id=? AND visitor_hash IS NOT NULL`).get(req.user.id).c;
    const orders = db.prepare(`SELECT o.*, p.images AS product_images FROM reseller_orders o
      LEFT JOIN products p ON p.id=o.product_id WHERE o.reseller_id=? ORDER BY o.id DESC LIMIT 200`)
      .all(req.user.id).map(resellerOrder);
    const joined_shops = db.prepare(`SELECT j.shop_id, j.status, s.slug shop_slug
      FROM reseller_shop_joins j JOIN reseller_shops s ON s.id=j.shop_id WHERE j.user_id=?`)
      .all(req.user.id);
    const channels = db.prepare('SELECT id,channel_type,url FROM reseller_channels WHERE user_id=? ORDER BY id').all(req.user.id);
    const payout_requests = db.prepare(`SELECT id,amount,number,method,status,admin_note,created_at,decided_at
      FROM reseller_payout_requests WHERE reseller_id=? ORDER BY id DESC LIMIT 20`).all(req.user.id);
    const brand_applications = db.prepare(`SELECT id,brand_name,website_url,facebook_url,tiktok_url,category,commission_offer,phone_whatsapp,logo_url,status,shop_id,created_at,decided_at
      FROM brand_applications WHERE user_id=? ORDER BY id DESC LIMIT 20`).all(req.user.id);
    const referral_dates = db.prepare('SELECT created_at FROM users WHERE referred_by=? ORDER BY id DESC LIMIT 500')
      .all(req.user.id).map(r => r.created_at);
    const call_pending = db.prepare(`SELECT COUNT(*) c FROM reseller_orders WHERE reseller_id=? AND status IN ('new','call_confirmed') AND COALESCE(call_status,'pending')<>'confirmed'`).get(req.user.id).c;
    res.json({ profile: prof, earnings: earnings(req.user.id), clicks, unique_clicks, orders, call_pending, joined_shops,
      channels, payout_requests, brand_applications, referral_dates });
  });
  /* Publisher calls the customer: confirmed / no_answer / refused.
     Only own orders. Refused cancels; confirmed unlocks system confirm. */
  app.post('/api/reseller/my/orders/:id/call', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const o = db.prepare('SELECT * FROM reseller_orders WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!o) return res.status(404).json({ error: 'Order পাওয়া যায়নি' });
    const result = String(req.body?.result || '');
    if (!['confirmed', 'no_answer', 'refused'].includes(result))
      return res.status(400).json({ error: 'result ঠিক নেই' });
    if (['delivered', 'returned', 'cancelled'].includes(o.status))
      return res.status(400).json({ error: 'এই order শেষ হয়ে গেছে' });
    if (['system_confirmed', 'supplier_ordered', 'shipped'].includes(o.status))
      return res.status(400).json({ error: 'System confirm হয়ে গেছে — call result বদলানো যাবে না' });
    if (o.call_status === 'confirmed' && result !== 'confirmed')
      return res.status(400).json({ error: 'Call confirm হয়ে গেছে — বদলানো যাবে না' });
    if (result === 'refused') {
      restoreOrderStock(o);
      db.prepare(`UPDATE reseller_orders SET call_status='refused',status='cancelled',
        commission_status='cancelled',decline_reason=?,decline_reason_by='reseller',
        decline_reason_at=?,updated_at=? WHERE id=?`)
        .run('ক্রেতা কল confirmation-এ order নিতে রাজি হননি', nowISO(), nowISO(), o.id);
    } else if (result === 'confirmed') {
      db.prepare(`UPDATE reseller_orders SET call_status='confirmed',
        status=CASE WHEN status='new' THEN 'call_confirmed' ELSE status END,updated_at=? WHERE id=?`)
        .run(nowISO(), o.id);
    } else {
      db.prepare("UPDATE reseller_orders SET call_status='no_answer',updated_at=? WHERE id=?").run(nowISO(), o.id);
    }
    logEvent(o.id, 'reseller', 'call_' + result, `Customer call: ${result}`);
    res.json({ order: resellerOrder(db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(o.id)) });
  });

  /* Order detail + timeline (own orders only). */
  app.get('/api/reseller/my/orders/:id', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const o = db.prepare('SELECT * FROM reseller_orders WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!o) return res.status(404).json({ error: 'Order পাওয়া যায়নি' });
    const shop = o.shop_id ? db.prepare('SELECT name,slug,type FROM reseller_shops WHERE id=?').get(o.shop_id) : null;
    res.json({ order: resellerOrder(o), shop, events: eventsOf(o.id) });
  });

  /* Buyer order tracking: order code + phone, no account needed.
     Never exposes commission / buy cost / publisher. */
  app.post('/api/reseller/track', (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const phone = String(req.body?.phone || '').replace(/\D/g, '');
    const o = db.prepare('SELECT * FROM reseller_orders WHERE code=? COLLATE NOCASE').get(code);
    if (!o || !phone || o.customer_phone.replace(/\D/g, '').slice(-11) !== phone.slice(-11))
      return res.status(404).json({ error: 'Order code / mobile number মিলছে না' });
    res.json({ order: { code: o.code, product_name: o.product_name, qty: o.qty,
      total: o.total, delivery_charge: o.delivery_charge, status: o.status,
      call_status: o.call_status, courier_name: o.courier_name || null,
      tracking_code: o.tracking_code || null, created_at: o.created_at,
      updated_at: o.updated_at, delivered_at: o.delivered_at || null },
      events: eventsOf(o.id).map(e => ({ event_type: e.event_type, note: e.note, created_at: e.created_at })) });
  });

  /* Transactions (Awin-style): every order is a commission transaction
     pending -> confirmed (delivered) / declined (returned/cancelled). */
  const txnView = o => ({ ...resellerOrder(o),
    transaction_status: o.commission_status === 'confirmed' ? 'confirmed'
      : o.commission_status === 'hold' ? 'hold'
      : ['cancelled', 'reversed'].includes(o.commission_status) ? 'declined' : 'pending' });
  app.get('/api/reseller/transactions', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    let rows = db.prepare('SELECT * FROM reseller_orders WHERE reseller_id=? ORDER BY id DESC LIMIT 500')
      .all(req.user.id).map(txnView);
    const st = String(req.query.status || '');
    if (['pending', 'hold', 'confirmed', 'declined'].includes(st))
      rows = rows.filter(r => r.transaction_status === st);
    res.json({ transactions: rows });
  });

  /* Own commission ledger: hold / release / reversal / payout entries. */
  app.get('/api/reseller/ledger', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    releaseDueHolds(req.user.id);
    const entries = db.prepare(`SELECT l.id,l.order_id,l.payout_id,l.entry_type,l.amount,l.note,l.created_at,
      o.code AS order_code, o.product_name AS product_name FROM reseller_ledger l
      LEFT JOIN reseller_orders o ON o.id=l.order_id
      WHERE l.reseller_id=? ORDER BY l.id DESC LIMIT 200`).all(req.user.id);
    res.json({ entries, earnings: earnings(req.user.id) });
  });

  /* Validation report (publisher): where every commission stands —
     pending / hold (return period) / awaiting brand deposit /
     validated / declined, with due date and fraud flags. */
  const validationView = o => ({
    id: o.id, code: o.code, shop_id: o.shop_id, shop_name: o.shop_name || null,
    product_name: o.product_name, qty: o.qty, sell_price: o.sell_price,
    commission: o.commission, owner_commission_total: o.owner_commission_total || 0,
    commission_rule_name: o.commission_rule_name || null,
    base_owner_commission_total: o.base_owner_commission_total ?? null,
    rule_bonus_total: o.rule_bonus_total || 0,
    tier_name: o.tier_name || null, status: o.status,
    validation_status: o.commission_status === 'confirmed' ? 'validated'
      : ['cancelled', 'reversed'].includes(o.commission_status) ? 'declined'
      : o.validation_state === 'awaiting_deposit' ? 'awaiting_deposit'
      : o.commission_status === 'hold' ? 'hold' : 'pending',
    validation_due_at: o.validation_due_at || null, decline_reason: o.decline_reason || null,
    delivered_at: o.delivered_at || null, created_at: o.created_at,
    deposit_deducted: o.deposit_deducted || 0,
    flags: [o.guard_note ? 'self_order' : null,
      o.source === 'coupon' ? 'coupon_attribution' : null].filter(Boolean) });
  const validationSummary = rows => ({
    pending: rows.filter(r => r.validation_status === 'pending').length,
    hold: rows.filter(r => r.validation_status === 'hold').length,
    awaiting_deposit: rows.filter(r => r.validation_status === 'awaiting_deposit').length,
    validated: rows.filter(r => r.validation_status === 'validated').length,
    declined: rows.filter(r => r.validation_status === 'declined').length,
    validated_commission: money(rows.filter(r => r.validation_status === 'validated')
      .reduce((a, r) => a + r.commission, 0)),
    hold_commission: money(rows.filter(r => ['hold', 'awaiting_deposit'].includes(r.validation_status))
      .reduce((a, r) => a + r.commission, 0)) });
  app.get('/api/reseller/validation', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    releaseDueHolds(req.user.id);
    const rows = db.prepare(`SELECT o.*, s.name shop_name FROM reseller_orders o
      LEFT JOIN reseller_shops s ON s.id=o.shop_id
      WHERE o.reseller_id=? ORDER BY o.id DESC LIMIT 500`).all(req.user.id).map(validationView);
    res.json({ summary: validationSummary(rows), transactions: rows,
      rules_bn: 'Delivered-এর পর ৭ দিন return period (hold)। তারপর brand deposit থেকে commission auto-deduct হয়ে validated হয়। Return/cancel হলে commission বাদ; validated-এর পর return হলে reversal + deposit refund।' });
  });
  /* Payout statements: past payouts + requests + payable now. */
  app.get('/api/reseller/payouts', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const payouts = db.prepare(`SELECT id,amount,method,number,status,note,created_at
      FROM reseller_payouts WHERE reseller_id=? ORDER BY id DESC LIMIT 100`).all(req.user.id);
    const requests = db.prepare(`SELECT id,amount,number,method,status,admin_note,created_at,decided_at
      FROM reseller_payout_requests WHERE reseller_id=? ORDER BY id DESC LIMIT 50`).all(req.user.id);
    res.json({ earnings: earnings(req.user.id), payouts, requests,
      payout_min: 500, methods: ['bkash', 'rocket'],
      schedule_bn: 'Payable ৳500+ হলেই যেকোনো সময় request করা যায়; RibhLife যাচাই করে bKash/Rocket-এ পাঠায়।' });
  });

  /* Reports: clicks / orders / delivered / commission / conversion / EPC
     by day, shop, product and clickref (sub_id). Real data only. */
  app.get('/api/reseller/reports', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const days = Math.min(365, Math.max(1, Math.floor(num(req.query.days, 30))));
    const since = `datetime('now', '-${days} days')`;
    const uid = req.user.id;
    const clicks = db.prepare(`SELECT * FROM reseller_clicks WHERE reseller_id=? AND created_at>=${since}`).all(uid);
    const orders = db.prepare(`SELECT * FROM reseller_orders WHERE reseller_id=? AND created_at>=${since}`).all(uid);
    const prevOrders = db.prepare(`SELECT * FROM reseller_orders WHERE reseller_id=? AND created_at<${since} AND created_at>=datetime('now', '-${days * 2} days')`).all(uid);
    const prevLive = prevOrders.filter(o => !['returned', 'cancelled'].includes(o.status));
    const live = orders.filter(o => !['returned', 'cancelled'].includes(o.status));
    const delivered = orders.filter(o => o.status === 'delivered');
    const commission = money(live.reduce((a, o) => a + o.commission, 0));
    const group = (rows, keyFn, labelFn) => {
      const m = new Map();
      rows.forEach(r => { const k = keyFn(r); if (!m.has(k)) m.set(k, { key: k, label: labelFn(r), clicks: 0, orders: 0, delivered: 0, commission: 0, _visitors: new Set() });
        const g = m.get(k); g.clicks += r._c || 0; g.orders += r._o || 0; g.delivered += r._d || 0; g.commission = money(g.commission + (r._m || 0));
        if (r._c && r.visitor_hash) g._visitors.add(r.visitor_hash); });
      return [...m.values()].map(g => ({ ...g, _visitors: undefined, unique_clicks: g._visitors.size,
        conversion_pct: g.clicks ? Math.round(g.orders / g.clicks * 1000) / 10 : null,
        epc: g.clicks ? money(g.commission / g.clicks) : null }))
        .sort((a, b) => b.orders - a.orders || b.clicks - a.clicks).slice(0, 30);
    };
    const shopName = id => id ? (db.prepare('SELECT name FROM reseller_shops WHERE id=?').get(id)?.name || 'Shop') : '—';
    const clickRows = clicks.map(c => ({ ...c, _c: 1 }));
    const orderRows = orders.map(o => ({ ...o, _o: 1, _d: o.status === 'delivered' ? 1 : 0, _m: ['returned','cancelled'].includes(o.status) ? 0 : o.commission }));
    res.json({ days, summary: { clicks: clicks.length,
        unique_clicks: new Set(clicks.map(c => c.visitor_hash).filter(Boolean)).size,
        prev_unique_clicks: db.prepare(`SELECT COUNT(DISTINCT visitor_hash) n FROM reseller_clicks WHERE reseller_id=? AND visitor_hash IS NOT NULL AND created_at<${since} AND created_at>=datetime('now', '-${days * 2} days')`).get(uid).n, prev_clicks: db.prepare(`SELECT COUNT(*) n FROM reseller_clicks WHERE reseller_id=? AND created_at<${since} AND created_at>=datetime('now', '-${days * 2} days')`).get(uid).n, orders: orders.length,
        delivered: delivered.length, returned: orders.filter(o => o.status === 'returned').length,
        cancelled: orders.filter(o => o.status === 'cancelled').length,
        pending: orders.filter(o => !['delivered', 'returned', 'cancelled'].includes(o.status)).length,
        prev_orders: prevOrders.length, prev_delivered: prevOrders.filter(o => o.status === 'delivered').length,
        prev_commission: money(prevLive.reduce((a, o) => a + o.commission, 0)), commission,
        conversion_pct: clicks.length ? Math.round(orders.length / clicks.length * 1000) / 10 : null,
        epc: clicks.length ? money(commission / clicks.length) : null,
        reversal_pct: orders.length ? Math.round(orders.filter(o => ['returned','cancelled'].includes(o.status)).length / orders.length * 1000) / 10 : null },
      daily_sales: Object.entries(live.reduce((m, o) => { const d = String(o.created_at).slice(0, 10); m[d] = (m[d] || 0) + o.sell_price /* already price*qty */; return m; }, {}))
        .map(([date, total]) => ({ date, total: money(total) })).sort((a, b) => a.date.localeCompare(b.date)),
      by_day: group([...clickRows, ...orderRows], r => String(r.created_at).slice(0, 10), r => String(r.created_at).slice(0, 10))
        .sort((a, b) => a.key.localeCompare(b.key)),
      by_shop: group([...clickRows, ...orderRows], r => r.shop_id || 0, r => shopName(r.shop_id)),
      by_product: group([...clickRows.map(c => ({ ...c, product_name: c.product_id
          ? (db.prepare('SELECT name_en FROM products WHERE id=?').get(c.product_id)?.name_en || 'Product') : 'Product',
          product_image: productImageById(c.product_id) })),
        ...orderRows.map(o => ({ ...o, product_image: productImageById(o.product_id) }))],
        r => r.product_id, r => r.product_name)
        .map(g => ({ ...g, product_image: productImageById(g.key) })),
      by_link: group([...clickRows, ...orderRows].filter(r => r.product_id), r => r.product_id,
        r => '/r/' + (profileOf(uid)?.code || '') + '/' + (db.prepare('SELECT slug FROM products WHERE id=?').get(r.product_id)?.slug || '')),
      by_clickref: group([...clickRows, ...orderRows], r => r.sub_id || '(none)', r => r.sub_id || '(none)') });
  });

  /* Account system: publisher profile, payout details, promoted channels. */
  app.put('/api/reseller/account', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.status(404).json({ error: 'আগে publisher join করো' });
    const b = req.body || {};
    const bkash = String(b.bkash_number ?? prof.bkash_number ?? '').replace(/[^\d+]/g, '').slice(0, 15);
    if (bkash && bkash.replace(/\D/g, '').length < 11)
      return res.status(400).json({ error: 'সঠিক bKash number দাও' });
    if ((bkash || null) !== (prof.bkash_number || null)) {
      const u = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
      if (!u || !verifyPassword(b.current_password, u.password_hash))
        return res.status(400).json({ error: 'Payout number বদলাতে বর্তমান password দাও' });
    }
    const threshold = Math.max(500, money(num(b.payout_threshold, prof.payout_threshold || 500)));
    const promo = ['social', 'website', 'video', 'messaging', 'other'].includes(b.promotional_type)
      ? b.promotional_type : (prof.promotional_type || 'social');
    db.prepare(`UPDATE reseller_profiles SET bkash_number=?,display_name=?,promotional_type=?,
      website_url=?,payout_method='bkash',payout_threshold=?,bio=?,location=? WHERE user_id=?`).run(
      bkash || null, String(b.display_name ?? prof.display_name ?? '').trim().slice(0, 80) || null,
      promo, String(b.website_url ?? prof.website_url ?? '').trim().slice(0, 300) || null,
      threshold,
      String(b.bio ?? prof.bio ?? '').trim().slice(0, 160) || null,
      String(b.location ?? prof.location ?? '').trim().slice(0, 80) || null,
      req.user.id);
    if (Array.isArray(b.channels)) {
      db.prepare('DELETE FROM reseller_channels WHERE user_id=?').run(req.user.id);
      const ins = db.prepare('INSERT INTO reseller_channels(user_id,channel_type,url) VALUES(?,?,?)');
      b.channels.slice(0, 10).forEach(c => {
        const url = String(c?.url || c || '').trim().slice(0, 300);
        if (url) ins.run(req.user.id, String(c?.channel_type || 'social').slice(0, 30), url);
      });
    }
    audit(req.user.id, 'reseller.account.update', 'user', req.user.id, {});
    res.json({ ok: true, profile: profileOf(req.user.id),
      channels: db.prepare('SELECT id,channel_type,url FROM reseller_channels WHERE user_id=?').all(req.user.id) });
  });

  /* Profile / cover picture upload (Facebook-style). The client resizes
     and centre-crops before sending (avatar 512x512, cover 1280x480 JPEG),
     so payloads stay small; the server still validates type and size and
     stores into the same DB media store as product photos. Only the
     publisher themself can change their own pictures. */
  const PROFILE_MEDIA_TYPES = { 'image/png': 1, 'image/jpeg': 1, 'image/webp': 1, 'image/gif': 1 };
  app.post('/api/reseller/profile/media', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.status(404).json({ error: 'আগে publisher join করো' });
    const kind = String(req.body?.kind || '');
    if (!['avatar', 'cover'].includes(kind))
      return res.status(400).json({ error: 'kind ঠিক নেই' });
    const dataUrl = String(req.body?.data_url || '');
    const m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
    if (!m || !PROFILE_MEDIA_TYPES[m[1].toLowerCase()])
      return res.status(400).json({ error: 'PNG, JPG, WebP বা GIF ছবি দাও' });
    const buf = Buffer.from(m[2], 'base64');
    if (!buf.length) return res.status(400).json({ error: 'ছবি খালি' });
    if (buf.length > 2 * 1024 * 1024)
      return res.status(413).json({ error: 'ছবি অনেক বড় — 2 MB-এর নিচে দাও' });
    if (!imageSignatureOk(buf, m[1].toLowerCase()))
      return res.status(400).json({ error: 'ছবির file ঠিক নেই — আসল PNG/JPG/WebP/GIF দাও' });
    const clean = String(req.body?.filename || `${kind}.jpg`).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
    const info = db.prepare('INSERT INTO media_assets(filename,mime,bytes,data,uploaded_by) VALUES(?,?,?,?,?)')
      .run(clean, m[1].toLowerCase(), buf.length, buf, req.user.id);
    const url = `/media/${info.lastInsertRowid}`;
    db.prepare(`UPDATE reseller_profiles SET ${kind === 'avatar' ? 'avatar_url' : 'cover_url'}=? WHERE user_id=?`)
      .run(url, req.user.id);
    audit(req.user.id, `reseller.profile.${kind}`, 'user', req.user.id, { url });
    res.json({ ok: true, kind, url, profile: profileOf(req.user.id) });
  });
  /* Remove profile / cover picture (back to the letter/gradient default). */
  app.delete('/api/reseller/profile/media/:kind', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.status(404).json({ error: 'আগে publisher join করো' });
    const kind = String(req.params.kind || '');
    if (!['avatar', 'cover'].includes(kind))
      return res.status(400).json({ error: 'kind ঠিক নেই' });
    const col = kind === 'avatar' ? 'avatar_url' : 'cover_url';
    const old = String(prof[col] || '');
    db.prepare(`UPDATE reseller_profiles SET ${col}=NULL WHERE user_id=?`).run(req.user.id);
    /* Drop the stored file too, but only if this publisher uploaded it. */
    const idm = old.match(/^\/media\/(\d+)$/);
    if (idm) {
      try { db.prepare('DELETE FROM media_assets WHERE id=? AND uploaded_by=?').run(Number(idm[1]), req.user.id); } catch {}
    }
    audit(req.user.id, `reseller.profile.${kind}.remove`, 'user', req.user.id, {});
    res.json({ ok: true, kind, profile: profileOf(req.user.id) });
  });

  /* Deep-link builder with clickref (sub_id) for channel-wise tracking. */
  app.post('/api/reseller/link-builder', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const p = db.prepare("SELECT * FROM products WHERE slug=? AND status='active'")
      .get(String(req.body?.product_slug || ''));
    if (!p) return res.status(404).json({ error: 'Product পাওয়া যায়নি' });
    if (!canEarnFromShop(req.user.id, shopForProduct(p)))
      return res.status(403).json({ error: 'আগে এই shop program-এ join করে approval নিন' });
    const subId = cleanSub(req.body?.clickref);
    const mk = cleanMarkup(req.body?.markup);
    const qs = [subId ? `clickref=${encodeURIComponent(subId)}` : '',
      num(req.body?.discount) === 50 ? 'discount=50' : '',
      mk > 0 ? `markup=${mk}` : ''].filter(Boolean).join('&');
    res.json({ url: `/r/${prof.code}/${p.slug}${qs ? '?' + qs : ''}`, coupon: prof.code, clickref: subId });
  });

  /* Brand (advertiser) onboarding: name first, rest can come later.
     Verification checklist = phone/WhatsApp, Facebook/website, logo,
     then human approval. Nothing publishes before approval: the shop
     row is created only by the admin decision below, external-shop
     joins stay pending, and tracking links/orders for an external
     shop require an approved join. No fake "verified" state. */
  const brandChecklist = ba => ({
    name: !!ba.brand_name,
    phone_whatsapp: String(ba.phone_whatsapp || '').replace(/\D/g, '').length >= 11,
    website_or_facebook: !!(ba.website_url || ba.facebook_url || ba.tiktok_url),
    facebook_or_tiktok: !!(ba.facebook_url || ba.tiktok_url),
    logo: !!ba.logo_url,
    human_approval: ba.status === 'approved',
  });
  app.post('/api/brand-applications/logo', requireUser, (req, res) => {
    const dataUrl = String(req.body?.data_url || '');
    const m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
    if (!m || !['image/png','image/jpeg','image/webp','image/gif'].includes(m[1].toLowerCase()))
      return res.status(400).json({ error: 'PNG, JPG, WebP বা GIF logo দাও' });
    const buf = Buffer.from(m[2], 'base64');
    if (!buf.length) return res.status(400).json({ error: 'Logo খালি' });
    if (buf.length > 2 * 1024 * 1024)
      return res.status(413).json({ error: 'Logo অনেক বড় — 2 MB-এর নিচে দাও' });
    if (!imageSignatureOk(buf, m[1].toLowerCase()))
      return res.status(400).json({ error: 'ছবির file ঠিক নেই — আসল PNG/JPG/WebP/GIF দাও' });
    const clean = String(req.body?.filename || 'brand-logo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
    const info = db.prepare('INSERT INTO media_assets(filename,mime,bytes,data,uploaded_by) VALUES(?,?,?,?,?)')
      .run(clean, m[1].toLowerCase(), buf.length, buf, req.user.id);
    const url = `/media/${info.lastInsertRowid}`;
    audit(req.user.id, 'brand.logo.upload', 'media', Number(info.lastInsertRowid), { url });
    res.json({ ok: true, url });
  });
  app.get('/api/brand-applications/mine', requireUser, (req, res) => {
    const applications = db.prepare(`SELECT id,brand_name,website_url,category,commission_offer,
      phone_whatsapp,logo_url,status,shop_id,created_at,decided_at
      FROM brand_applications WHERE user_id=? ORDER BY id DESC LIMIT 20`).all(req.user.id)
      .map(ba => ({ ...ba, checklist: brandChecklist(ba),
        can_publish: ba.status === 'approved' && !!ba.shop_id }));
    res.json({ applications });
  });
  app.post('/api/brand-applications', requireUser, (req, res) => {
    const b = req.body || {};
    const brand = String(b.brand_name || '').trim().slice(0, 100);
    if (brand.length < 2) return res.status(400).json({ error: 'Brand / shop-এর নাম দাও' });
    const phone = String(b.phone_whatsapp || '').replace(/[^\d+]/g, '').slice(0, 15);
    if (phone.replace(/\D/g, '').length < 11)
      return res.status(400).json({ error: 'সঠিক phone / WhatsApp number দাও — order গেলে যোগাযোগ লাগবে' });
    const fbUrl = String(b.facebook_url || '').trim().slice(0, 300) || null;
    const ttUrl = String(b.tiktok_url || '').trim().slice(0, 300) || null;
    if (!fbUrl && !ttUrl && !String(b.website_url || '').trim())
      return res.status(400).json({ error: 'Facebook page বা TikTok link দাও (website না থাকলেও চলবে)' });
    for (const u of [fbUrl, ttUrl]) if (u && !/^https:\/\//.test(u))
      return res.status(400).json({ error: 'Facebook/TikTok link https:// দিয়ে শুরু হতে হবে' });
    const pending = db.prepare("SELECT id FROM brand_applications WHERE user_id=? AND status='pending'").get(req.user.id);
    if (pending) return res.status(409).json({ error: 'আপনার আগের আবেদন যাচাই চলছে — approval-এর অপেক্ষা করুন' });
    const logo = String(b.logo_url || '').trim().slice(0, 300);
    if (logo && !(/^\/media\/\d+$/.test(logo) || /^https:\/\//.test(logo)))
      return res.status(400).json({ error: 'Logo upload করো বা https link দাও' });
    const info = db.prepare(`INSERT INTO brand_applications(user_id,brand_name,website_url,category,commission_offer,contact_note,phone_whatsapp,logo_url,facebook_url,tiktok_url)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).run(req.user.id, brand,
      String(b.website_url || '').trim().slice(0, 300) || null,
      String(b.category || '').trim().slice(0, 80) || null,
      String(b.commission_offer || '').trim().slice(0, 120) || null,
      String(b.contact_note || '').trim().slice(0, 400) || null,
      phone || null, logo || null, fbUrl, ttUrl);
    const ba = db.prepare('SELECT * FROM brand_applications WHERE id=?').get(Number(info.lastInsertRowid));
    ensureShopReferral(ba);
    audit(req.user.id, 'brand.application.create', 'brand_application', ba.id, { brand });
    sendNoticeEmail(req.user.id, 'RibhLife shop আবেদন পেয়েছি',
      `"${brand}" shop-এর আবেদন পেয়েছি। কোনো join fee নেই। RibhLife যাচাই করে approve করলেই আপনার shop চালু হবে, তখন product যোগ করতে পারবেন। Packing ও delivery আপনাকেই করতে হবে।`,
      '/reseller-portal#brand-apply', 'আবেদনের অবস্থা দেখুন');
    try {
      notifyAdminsLocal('নতুন shop আবেদন এসেছে',
        `"${brand}" (${req.user.full_name}, ${phone}) shop খুলতে আবেদন করেছেন — approval বাকি।`, '/admin/users');
      emailAdmins(`নতুন shop আবেদন — ${brand}`,
        `নতুন shop আবেদন এসেছে, approval বাকি।\n\nShop: ${brand}\nআবেদনকারী: ${req.user.full_name}\nEmail: ${req.user.email}\nPhone/WhatsApp: ${phone}\nCategory: ${ba.category || '—'}\nCommission offer: ${ba.commission_offer || '—'}\n\nApprove করতে Admin: ${siteUrl}/admin/users`);
    } catch (e) { console.error('brand application notify failed', e.message); }
    res.status(201).json({ ok: true, id: ba.id, status: 'pending',
      checklist: brandChecklist(ba), can_publish: false });
  });

  /* Publisher requests bKash payout (min 500, capped at payable). */
  app.post('/api/reseller/payout-request', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const amount = money(req.body?.amount);
    const reserved = money(db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM reseller_payout_requests
      WHERE reseller_id=? AND status IN ('pending','approved')`).get(req.user.id).s);
    const payable = money(Math.max(0, earnings(req.user.id).payable - reserved));
    const threshold = Math.max(500, num(prof.payout_threshold, 500));
    if (amount < threshold) return res.status(400).json({ error: `Minimum payout BDT ${threshold}` });
    if (amount > payable) return res.status(400).json({ error: `Payable BDT ${payable} (pending request বাদে) — এর বেশি request করা যাবে না` });
    const method = req.body?.method === 'rocket' ? 'rocket' : 'bkash';
    const number = String(req.body?.number || prof.bkash_number || '').trim().slice(0, 15);
    if (!number) return res.status(400).json({ error: (method === 'rocket' ? 'Rocket' : 'bKash') + ' number দাও' });
    if (number !== String(prof.bkash_number || '')) {
      const u = db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);
      if (!u || !verifyPassword(req.body?.current_password, u.password_hash))
        return res.status(400).json({ error: 'নতুন payout number-এ টাকা নিতে বর্তমান password দাও' });
    }
    const info = db.prepare(`INSERT INTO reseller_payout_requests(reseller_id,amount,number,method)
      VALUES(?,?,?,?)`).run(req.user.id, amount, number, method);
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), method });
  });


  /* ---------- team network: override earnings + members ---------- */
  app.get('/api/reseller/team', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    releaseDueHolds(req.user.id);
    const members = db.prepare(`SELECT u.id, u.full_name, u.created_at AS joined_at,
        rp.code, rp.status, rp.store_slug
      FROM users u JOIN reseller_profiles rp ON rp.user_id=u.id
      WHERE u.referred_by=? ORDER BY u.id DESC LIMIT 200`).all(req.user.id)
      .map(m => {
        const agg = db.prepare(`SELECT COUNT(*) orders,
          SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) delivered,
          SUM(CASE WHEN status='delivered' THEN sell_price ELSE 0 END) sales,
          SUM(CASE WHEN override_reseller_id=? AND override_status IN ('pending','hold','confirmed')
            THEN override_amount ELSE 0 END) override_earned,
          MAX(created_at) last_order_at
          FROM reseller_orders WHERE reseller_id=?`).get(req.user.id, m.id);
        const sales = money(agg.sales || 0);
        return { id: m.id, name: m.full_name, code: m.code, status: m.status,
          store_slug: m.store_slug || null, joined_at: m.joined_at,
          orders: agg.orders || 0, delivered: agg.delivered || 0, sales,
          tier: tierOf(sales).tier, override_earned: money(agg.override_earned || 0),
          last_active: agg.last_order_at || m.joined_at };
      });
    const sales = teamSales(req.user.id);
    const t = tierOf(sales);
    const override = {
      pending: money(db.prepare(`SELECT COALESCE(SUM(override_amount),0) s FROM reseller_orders
        WHERE override_reseller_id=? AND override_status IN ('pending','hold')
        AND status NOT IN ('returned','cancelled')`).get(req.user.id).s),
      confirmed: money(db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM reseller_ledger
        WHERE reseller_id=? AND entry_type IN ('override_release','override_reversal')`).get(req.user.id).s),
    };
    const refRows = db.prepare(`SELECT referee_id,status,bonus_amount,paid_at
      FROM publisher_referrals WHERE referrer_id=?`).all(req.user.id);
    const refByReferee = new Map(refRows.map(r => [r.referee_id, r]));
    for (const m of members) {
      const r = refByReferee.get(m.id);
      m.referral_status = r ? r.status : null;
      m.referral_bonus = r ? r.bonus_amount : 0;
    }
    const shopRefRows = db.prepare(`SELECT sr.*, s.name shop_name, ba.brand_name, ba.status application_status
      FROM shop_referrals sr
      LEFT JOIN reseller_shops s ON s.id=sr.shop_id
      LEFT JOIN brand_applications ba ON ba.id=sr.brand_application_id
      WHERE sr.referrer_id=? ORDER BY sr.id DESC LIMIT 100`).all(req.user.id);
    for (const r of shopRefRows) if (r.status === 'pending' && r.shop_id) checkShopReferral(r.shop_id);
    const shopRefs = db.prepare(`SELECT sr.*, s.name shop_name, ba.brand_name, ba.status application_status
      FROM shop_referrals sr
      LEFT JOIN reseller_shops s ON s.id=sr.shop_id
      LEFT JOIN brand_applications ba ON ba.id=sr.brand_application_id
      WHERE sr.referrer_id=? ORDER BY sr.id DESC LIMIT 100`).all(req.user.id)
      .map(r => ({ shop_name: r.shop_name || r.brand_name, status: r.status,
        application_status: r.application_status, bonus: r.bonus_amount,
        delivered: shopReferralDelivered(r), delivered_needed: r.delivered_needed,
        paid_at: r.paid_at }));
    const me = db.prepare('SELECT referral_code FROM users WHERE id=?').get(req.user.id);
    res.json({ tier: t.tier, rate: t.rate, next_tier: t.next, next_at: t.next_at,
      team_sales: sales, members, override,
      rates: { Bronze: 3, Silver: 5, Gold: 7 },
      referral: {
        bonus: PUBLISHER_REFERRAL_BONUS,
        invite_link: me?.referral_code
          ? `${siteUrl}/register?ref=${me.referral_code}&next=${encodeURIComponent('/reseller-portal')}` : null,
        pending: refRows.filter(r => r.status === 'pending').length,
        paid: refRows.filter(r => r.status === 'paid').length,
        earned: money(refRows.filter(r => r.status === 'paid')
          .reduce((a, r) => a + r.bonus_amount, 0)),
        rule_bn: 'আপনার invite link দিয়ে নতুন Publisher এলে, তিনি প্রথম payout পেলেই আপনি একবার ৳100 bonus পাবেন। নিজেকে নিজে referral করা যাবে না।',
      },
      shop_referral: {
        bonus: SHOP_REFERRAL_BONUS,
        delivered_needed: SHOP_REFERRAL_DELIVERED,
        invite_link: me?.referral_code
          ? `${siteUrl}/register?ref=${me.referral_code}&next=${encodeURIComponent('/reseller-portal#brand-apply')}` : null,
        pending: shopRefs.filter(r => r.status === 'pending').length,
        paid: shopRefs.filter(r => r.status === 'paid').length,
        earned: money(shopRefs.filter(r => r.status === 'paid')
          .reduce((a, r) => a + r.bonus, 0)),
        shops: shopRefs,
        rule_bn: 'আপনার shop invite link দিয়ে নতুন shop এলে (join free, কোনো fee নেই), সেই shop ১০টা order delivery করলেই আপনি একবার ৳500 bonus পাবেন। নিজের shop নিজে referral করা যাবে না।',
      } });
  });

  /* ---------- storefront: own slug + public store page ---------- */
  const RESERVED_SLUGS = new Set(['admin','api','reseller','shop','shops','store','stores',
    'product','products','cart','checkout','login','register','dashboard','usa','books',
    'legal','help','referral','vouchers','wishlist','search','category','collections','ribhlife']);
  const cleanSlug = v => String(v || '').trim().toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  app.get('/api/reseller/storefront/check', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const slug = cleanSlug(req.query.slug);
    if (slug.length < 3) return res.json({ slug, available: false, reason: 'কমপক্ষে ৩ অক্ষর' });
    if (RESERVED_SLUGS.has(slug)) return res.json({ slug, available: false, reason: 'এই নাম ব্যবহার করা যাবে না' });
    const taken = db.prepare('SELECT user_id FROM reseller_profiles WHERE store_slug=?').get(slug);
    res.json({ slug, available: !taken || taken.user_id === req.user.id });
  });
  app.put('/api/reseller/storefront', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const b = req.body || {};
    const slug = b.store_slug === undefined ? prof.store_slug : cleanSlug(b.store_slug);
    if (slug) {
      if (slug.length < 3) return res.status(400).json({ error: 'Store link কমপক্ষে ৩ অক্ষর (a-z, 0-9, -)' });
      if (RESERVED_SLUGS.has(slug)) return res.status(400).json({ error: 'এই store link ব্যবহার করা যাবে না' });
      const taken = db.prepare('SELECT user_id FROM reseller_profiles WHERE store_slug=?').get(slug);
      if (taken && taken.user_id !== req.user.id)
        return res.status(409).json({ error: 'এই store link অন্য কেউ নিয়েছে — অন্য নাম দাও' });
    }
    const whatsapp = String(b.store_whatsapp ?? prof.store_whatsapp ?? '').replace(/[^\d+]/g, '').slice(0, 15);
    if (whatsapp && whatsapp.replace(/\D/g, '').length < 11)
      return res.status(400).json({ error: 'সঠিক WhatsApp number দাও' });
    db.prepare(`UPDATE reseller_profiles SET store_slug=?,store_name=?,display_name=?,bio=?,
      store_whatsapp=?,store_whatsapp_on=?,store_badge_on=?,default_markup=? WHERE user_id=?`).run(
      slug || null,
      String(b.store_name ?? prof.store_name ?? '').trim().slice(0, 80) || null,
      String(b.store_name ?? prof.display_name ?? '').trim().slice(0, 80) || null,
      String(b.bio ?? prof.bio ?? '').trim().slice(0, 160) || null,
      whatsapp || null,
      b.store_whatsapp_on === undefined ? (prof.store_whatsapp_on ?? 1) : (b.store_whatsapp_on ? 1 : 0),
      b.store_badge_on === undefined ? (prof.store_badge_on ?? 1) : (b.store_badge_on ? 1 : 0),
      b.default_markup === undefined ? (prof.default_markup || 0) : cleanMarkup(b.default_markup),
      req.user.id);
    audit(req.user.id, 'reseller.storefront.update', 'user', req.user.id, { slug });
    res.json({ ok: true, profile: profileOf(req.user.id) });
  });
  /* Public store page data. Prices include the publisher's default markup;
     buy cost / commission never leave the server here. */
  app.get('/api/store/:slug', (req, res) => {
    const slug = cleanSlug(req.params.slug);
    const row = db.prepare(`SELECT rp.*, u.full_name FROM reseller_profiles rp
      JOIN users u ON u.id=rp.user_id WHERE rp.store_slug=? AND rp.status='active'`).get(slug);
    if (!row) return res.status(404).json({ error: 'Store পাওয়া যায়নি' });
    const markup = cleanMarkup(row.default_markup);
    const q = String(req.query.q || '').trim();
    const args = [];
    let where = "p.status='active' AND p.product_type='direct' AND p.stock>0";
    if (q) { where += ' AND (p.name_bn LIKE ? OR p.name_en LIKE ?)'; args.push(`%${q}%`, `%${q}%`); }
    const rows = db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en, c.name_bn AS cat_name_bn
      FROM products p LEFT JOIN categories c ON c.id=p.category_id
      WHERE ${where} ORDER BY p.sold DESC, p.id DESC LIMIT 60`).all(...args);
    res.json({
      store: { slug: row.store_slug, name: row.store_name || row.display_name || row.full_name,
        bio: row.bio || null, location: row.location || null,
        avatar_url: row.avatar_url || null, cover_url: row.cover_url || null,
        badge: row.store_badge_on !== 0, code: row.code,
        whatsapp: row.store_whatsapp_on !== 0 ? (row.store_whatsapp || null) : null },
      products: rows.map(p => ({ ...publicProduct(p, p.cat_slug
          ? { category: { slug: p.cat_slug, name_en: p.cat_name_en, name_bn: p.cat_name_bn } } : {}),
        price: money(p.price + markup),
        old_price: p.old_price ? money(p.old_price + markup) : p.old_price })),
    });
  });


  /* ---------- external shop owner panel ----------
     Owner = approved FB/TikTok seller. Owner uploads products, sets
     commission per product, packs & delivers orders themself.
     RibhLife never packs/delivers external orders. */
  const myShop = userId => db.prepare(
    "SELECT * FROM reseller_shops WHERE owner_user_id=? AND type='external' ORDER BY id DESC").get(userId);
  const ownerProduct = p => ({ id: p.id, slug: p.slug, name_bn: p.name_bn, name_en: p.name_en,
    desc_bn: p.desc_bn, price: p.price, old_price: p.old_price, stock: p.stock,
    images: (() => { try { return JSON.parse(p.images || '[]'); } catch { return []; } })(),
    owner_commission: p.owner_commission, reseller_gets: money(p.owner_commission * 0.7),
    ribhlife_gets: money(p.owner_commission * 0.3), status: p.status, sold: p.sold,
    sku: p.sku || null, category_id: p.category_id || null,
    import_category: p.import_category || null });
  const cleanProductInput = (b, cur = {}) => {
    const name = String(b.name ?? cur.name_bn ?? '').trim().slice(0, 140);
    const price = money(b.price ?? cur.price);
    const commission = money(b.commission ?? cur.owner_commission);
    const stock = Math.max(0, Math.floor(num(b.stock ?? cur.stock, 0)));
    const desc = String(b.desc ?? cur.desc_bn ?? '').trim().slice(0, 2000);
    let images = cur.images ? (() => { try { return JSON.parse(cur.images); } catch { return []; } })() : [];
    if (Array.isArray(b.images)) images = b.images.map(x => String(x).trim().slice(0, 400))
      .filter(x => /^\/media\/\d+$/.test(x) || /^https:\/\//.test(x)).slice(0, 8);
    if (name.length < 3) return { error: 'Product-এর নাম দাও' };
    if (!(price > 0)) return { error: 'সঠিক দাম দাও' };
    if (!(commission > 0)) return { error: 'Commission দাও — প্রতি বিক্রিতে reseller+network-কে কত দেবেন' };
    if (commission >= price) return { error: 'Commission দামের চেয়ে কম হতে হবে' };
    if (!images.length) return { error: 'Product-এর আসল ছবি দাও' };
    return { name, price, commission, stock, desc, images,
      old_price: b.old_price === undefined ? (cur.old_price || null)
        : (money(b.old_price) > price ? money(b.old_price) : null) };
  };
  app.get('/api/shop-owner/me', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    const application = db.prepare(`SELECT id,brand_name,status,shop_id,created_at,decided_at
      FROM brand_applications WHERE user_id=? ORDER BY id DESC LIMIT 1`).get(req.user.id) || null;
    if (!shop) return res.json({ shop: null, application, products: [], orders: [] });
    const products = db.prepare('SELECT * FROM products WHERE shop_id=? ORDER BY id DESC LIMIT 200')
      .all(shop.id).map(ownerProduct);
    const orders = db.prepare(`SELECT o.*, p.images AS product_images FROM reseller_orders o
      LEFT JOIN products p ON p.id=o.product_id WHERE o.shop_id=? ORDER BY o.id DESC LIMIT 200`)
      .all(shop.id).map(o => ({ id: o.id, code: o.code, product_id: o.product_id,
        product_name: o.product_name, product_image: firstImage(o.product_images),
        qty: o.qty, sell_price: o.sell_price, delivery_charge: o.delivery_charge, total: o.total,
        owner_commission_total: o.owner_commission_total,
        commission_rule_name: o.commission_rule_name || null,
        base_owner_commission_total: o.base_owner_commission_total ?? null,
        rule_bonus_total: o.rule_bonus_total || 0,
        voucher_code: o.voucher_code || null,
        owner_gets: money(o.sell_price - o.owner_commission_total),
        customer_name: o.customer_name, customer_phone: o.customer_phone,
        customer_address: o.customer_address, customer_area: o.customer_area,
        status: o.status, call_status: o.call_status, commission_status: o.commission_status,
        courier_name: o.courier_name, tracking_code: o.tracking_code,
        decline_reason: o.decline_reason || null,
        created_at: o.created_at, delivered_at: o.delivered_at }));
    const delivered = orders.filter(o => o.status === 'delivered');
    /* Brand dashboard (Awin advertiser): wallet, validation, reports
       (clicks/orders/earnings by day + publisher), joined publishers. */
    const walletLedger = db.prepare(`SELECT id,order_id,entry_type,amount,balance_after,note,created_at
      FROM brand_wallet_ledger WHERE shop_id=? ORDER BY id DESC LIMIT 100`).all(shop.id);
    const depositRequests = db.prepare(`SELECT id,amount,method,sender_number,trx_id,status,admin_note,created_at,decided_at
      FROM deposit_requests WHERE shop_id=? ORDER BY id DESC LIMIT 50`).all(shop.id);
    const vRows = db.prepare(`SELECT o.*, s.name shop_name FROM reseller_orders o
      LEFT JOIN reseller_shops s ON s.id=o.shop_id WHERE o.shop_id=?
      ORDER BY o.id DESC LIMIT 500`).all(shop.id).map(validationView);
    const since30 = "datetime('now','-30 days')";
    const clicks30 = db.prepare(`SELECT COUNT(*) c, COUNT(DISTINCT visitor_hash) u
      FROM reseller_clicks WHERE shop_id=? AND created_at>=${since30}`).get(shop.id);
    const orders30 = orders.filter(o => o.created_at >= new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 19).replace('T', ' '));
    const publishers = db.prepare(`SELECT j.user_id, j.status, j.created_at, u.full_name, rp.code
      FROM reseller_shop_joins j JOIN users u ON u.id=j.user_id
      LEFT JOIN reseller_profiles rp ON rp.user_id=j.user_id
      WHERE j.shop_id=? ORDER BY j.created_at DESC LIMIT 200`).all(shop.id)
      .map(pub => {
        const agg = db.prepare(`SELECT COUNT(*) orders,
          SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) delivered,
          SUM(CASE WHEN status='delivered' THEN sell_price ELSE 0 END) sales,
          SUM(CASE WHEN status NOT IN ('returned','cancelled') THEN commission ELSE 0 END) commission
          FROM reseller_orders WHERE shop_id=? AND reseller_id=?`).get(shop.id, pub.user_id);
        const clicks = db.prepare('SELECT COUNT(*) c FROM reseller_clicks WHERE shop_id=? AND reseller_id=?')
          .get(shop.id, pub.user_id).c;
        return { user_id: pub.user_id, name: pub.full_name, code: pub.code,
          status: pub.status, joined_at: pub.created_at, clicks,
          orders: agg.orders || 0, delivered: agg.delivered || 0,
          sales: money(agg.sales || 0), commission: money(agg.commission || 0),
          tier: tierForPublisher(pub.user_id, shop.id).name };
      });
    const byDay = {};
    orders30.forEach(o => { const d = String(o.created_at).slice(0, 10);
      byDay[d] = byDay[d] || { date: d, orders: 0, delivered: 0, sales: 0, commission: 0 };
      byDay[d].orders++; if (o.status === 'delivered') { byDay[d].delivered++; byDay[d].sales = money(byDay[d].sales + o.sell_price); }
      if (!['returned', 'cancelled'].includes(o.status)) byDay[d].commission = money(byDay[d].commission + o.owner_commission_total); });
    res.json({ application,
      wallet: { balance: money(shop.deposit_balance || 0),
        low_threshold: shop.low_balance_threshold ?? 500,
        low: money(shop.deposit_balance || 0) < (shop.low_balance_threshold ?? 500),
        awaiting_validation: money(vRows.filter(r => ['hold', 'awaiting_deposit'].includes(r.validation_status))
          .reduce((a, r) => a + r.owner_commission_total, 0)),
        ledger: walletLedger, deposit_requests: depositRequests,
        topup_bn: 'bKash/Rocket-এ deposit পাঠিয়ে sender number + TrxID দিয়ে request করুন; RibhLife যাচাই করে wallet-এ যোগ করবে। Validated commission deposit থেকে auto-deduct হবে।' },
      validation: { summary: validationSummary(vRows), transactions: vRows.slice(0, 100) },
      report30: { clicks: clicks30.c, unique_clicks: clicks30.u,
        orders: orders30.length,
        delivered: orders30.filter(o => o.status === 'delivered').length,
        sales_delivered: money(orders30.filter(o => o.status === 'delivered').reduce((a, o) => a + o.sell_price, 0)),
        commission: money(orders30.filter(o => !['returned', 'cancelled'].includes(o.status))
          .reduce((a, o) => a + o.owner_commission_total, 0)),
        conversion_pct: clicks30.c ? Math.round(orders30.length / clicks30.c * 1000) / 10 : null,
        by_day: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)) },
      publishers, tiers: programTiers(),
      program: { cookie_days: shop.cookie_days ?? 30, validation_days: shop.validation_days ?? 7,
        join_approval: shop.join_approval || 'auto', terms: shop.program_terms || null },
      shop: { id: shop.id, slug: shop.slug, name: shop.name, niche_bn: shop.niche_bn,
        logo_url: shop.logo_url, facebook_url: shop.facebook_url, tiktok_url: shop.tiktok_url,
        active: !!shop.active, deposit_balance: shop.deposit_balance || 0,
        url: `/shop/${shop.slug}`, fulfillment: 'owner', join_fee: 0 },
      products, orders,
      stats: { products: products.length, orders: orders.length, delivered: delivered.length,
        returned: orders.filter(o => o.status === 'returned').length,
        sales_delivered: money(delivered.reduce((a, o) => a + o.sell_price, 0)),
        commission_delivered: money(delivered.reduce((a, o) => a + o.owner_commission_total, 0)) } });
  });
  app.post('/api/shop-owner/deposit-request', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    if (!shop) return res.status(403).json({ error: 'আগে shop approval লাগবে' });
    const amount = money(req.body?.amount);
    if (amount < 100) return res.status(400).json({ error: 'Deposit কমপক্ষে ৳100' });
    const method = req.body?.method === 'rocket' ? 'rocket' : 'bkash';
    const sender = String(req.body?.sender_number || '').replace(/[^\d+]/g, '').slice(0, 15);
    const trx = String(req.body?.trx_id || '').trim().slice(0, 40);
    if (sender.replace(/\D/g, '').length < 11 || trx.length < 6)
      return res.status(400).json({ error: 'Sender number আর TrxID ঠিকমতো দাও' });
    if (db.prepare("SELECT 1 FROM deposit_requests WHERE trx_id=? AND status IN ('pending','approved')").get(trx)) {
      createFraudAlert({ type: 'duplicate_trxid', severity: 'high',
        dedupeKey: `duplicate_trxid:${hashKey(trx.toUpperCase())}`,
        shopId: shop.id, resellerId: null,
        reason: 'একই deposit TrxID আবার ব্যবহারের চেষ্টা হয়েছে — request block করা হয়েছে, যাচাই করুন।',
        details: { shop_id: shop.id } });
      return res.status(409).json({ error: 'এই TrxID দিয়ে আগেই request আছে' });
    }
    const info = db.prepare(`INSERT INTO deposit_requests(shop_id,user_id,amount,method,sender_number,trx_id)
      VALUES(?,?,?,?,?,?)`).run(shop.id, req.user.id, amount, method, sender, trx);
    audit(req.user.id, 'shop.deposit.request', 'reseller_shop', shop.id, { amount, method });
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), status: 'pending',
      note_bn: 'RibhLife TrxID যাচাই করে deposit wallet-এ যোগ করবে।' });
  });
  app.put('/api/shop-owner/program', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    if (!shop) return res.status(403).json({ error: 'আগে shop approval লাগবে' });
    const joinApproval = req.body?.join_approval === 'manual' ? 'manual' : 'auto';
    const terms = String(req.body?.program_terms ?? shop.program_terms ?? '').trim().slice(0, 1000) || null;
    const low = Math.max(0, money(req.body?.low_balance_threshold ?? shop.low_balance_threshold ?? 500));
    db.prepare('UPDATE reseller_shops SET join_approval=?,program_terms=?,low_balance_threshold=? WHERE id=?')
      .run(joinApproval, terms, low, shop.id);
    audit(req.user.id, 'shop.program.update', 'reseller_shop', shop.id, { joinApproval });
    res.json({ ok: true, join_approval: joinApproval, program_terms: terms, low_balance_threshold: low });
  });
  app.get('/api/shop-owner/validation', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    if (!shop) return res.status(403).json({ error: 'আগে shop approval লাগবে' });
    releaseDueHolds();
    const rows = db.prepare(`SELECT o.*, s.name shop_name FROM reseller_orders o
      LEFT JOIN reseller_shops s ON s.id=o.shop_id WHERE o.shop_id=?
      ORDER BY o.id DESC LIMIT 500`).all(shop.id).map(validationView);
    res.json({ summary: validationSummary(rows), transactions: rows,
      deposit_balance: money(db.prepare('SELECT deposit_balance FROM reseller_shops WHERE id=?').get(shop.id).deposit_balance) });
  });
  app.post('/api/shop-owner/products', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    if (!shop) return res.status(403).json({ error: 'আগে shop approval লাগবে' });
    const v = cleanProductInput(req.body || {});
    if (v.error) return res.status(400).json({ error: v.error });
    let slug = v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    if (slug.length < 3) slug = 'shop-product';
    slug = slug + '-' + crypto.randomBytes(3).toString('hex');
    const info = db.prepare(`INSERT INTO products(slug,product_type,name_en,name_bn,desc_en,desc_bn,
      images,price,old_price,stock,status,shop_id,owner_user_id,owner_commission)
      VALUES(?,'direct',?,?,?,?,?,?,?,?, 'active',?,?,?)`).run(slug, v.name, v.name, v.desc, v.desc,
      JSON.stringify(v.images), v.price, v.old_price, v.stock, shop.id, req.user.id, v.commission);
    audit(req.user.id, 'shop.product.create', 'product', Number(info.lastInsertRowid), { shop: shop.slug });
    res.status(201).json({ ok: true, product: ownerProduct(
      db.prepare('SELECT * FROM products WHERE id=?').get(Number(info.lastInsertRowid))) });
  });
  app.put('/api/shop-owner/products/:id', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    const cur = shop && db.prepare('SELECT * FROM products WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!cur) return res.status(404).json({ error: 'Product পাওয়া যায়নি' });
    const v = cleanProductInput(req.body || {}, cur);
    if (v.error) return res.status(400).json({ error: v.error });
    const status = ['active', 'hidden'].includes(req.body?.status) ? req.body.status : cur.status;
    db.prepare(`UPDATE products SET name_en=?,name_bn=?,desc_en=?,desc_bn=?,images=?,price=?,
      old_price=?,stock=?,owner_commission=?,status=? WHERE id=?`)
      .run(v.name, v.name, v.desc, v.desc, JSON.stringify(v.images), v.price, v.old_price,
        v.stock, v.commission, status, cur.id);
    audit(req.user.id, 'shop.product.update', 'product', cur.id, { status });
    res.json({ ok: true, product: ownerProduct(db.prepare('SELECT * FROM products WHERE id=?').get(cur.id)) });
  });
  app.delete('/api/shop-owner/products/:id', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    const cur = shop && db.prepare('SELECT * FROM products WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!cur) return res.status(404).json({ error: 'Product পাওয়া যায়নি' });
    /* Hide, never hard-delete: past orders keep their product link. */
    db.prepare("UPDATE products SET status='hidden' WHERE id=?").run(cur.id);
    audit(req.user.id, 'shop.product.hide', 'product', cur.id, {});
    res.json({ ok: true });
  });
  /* Owner moves own order: packing (supplier_ordered) -> shipped ->
     delivered / returned. Commission: delivered = hold 7 days then
     release (existing ledger); return/cancel = no commission. */
  app.post('/api/shop-owner/orders/:id/status', requireUser, (req, res) => {
    const shop = myShop(req.user.id);
    const o = shop && db.prepare('SELECT * FROM reseller_orders WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!o) return res.status(404).json({ error: 'Order পাওয়া যায়নি' });
    const status = String(req.body?.status || '');
    const TRANS = { new: ['supplier_ordered', 'cancelled'],
      call_confirmed: ['supplier_ordered', 'cancelled'],
      system_confirmed: ['supplier_ordered', 'cancelled'],
      supplier_ordered: ['shipped', 'cancelled'],
      shipped: ['delivered', 'returned'], delivered: ['returned'], returned: [], cancelled: [] };
    if (!(TRANS[o.status] || []).includes(status))
      return res.status(400).json({ error: `Order ${o.status} থেকে ${status} করা যাবে না` });
    if (['supplier_ordered', 'shipped', 'delivered'].includes(status) && o.call_status !== 'confirmed')
      return res.status(400).json({ error: 'আগে publisher-এর কল confirm লাগবে — ক্রেতা নিশ্চিত না হলে packing করবেন না' });
    const declineReason = String(req.body?.reason || '').replace(/<[^>]*>/g, '').trim().slice(0, 300);
    if (['returned', 'cancelled'].includes(status) && declineReason.length < 3)
      return res.status(400).json({ error: 'Return/cancel-এর কারণ লিখুন — publisher এই কারণ দেখতে পাবে' });
    let commissionStatus = o.commission_status, validationDue = o.validation_due_at || null;
    if (status === 'delivered' && ['pending', 'cancelled', 'reversed'].includes(o.commission_status)) {
      commissionStatus = 'hold';
      validationDue = new Date(Date.now() + HOLD_DAYS * 86400000).toISOString();
      ledgerAdd(o.reseller_id, o.id, null, 'commission_hold', o.commission,
        `External shop delivered — return-period hold (${HOLD_DAYS} days)`);
      reserveOrderStockOnDelivery(o);
    } else if (['returned', 'cancelled'].includes(status)) {
      if (o.commission_status === 'hold') {
        commissionStatus = 'cancelled';
        ledgerAdd(o.reseller_id, o.id, null, 'hold_cancel', -o.commission, `External order ${status} during hold — no commission`);
      } else if (o.commission_status === 'confirmed') {
        commissionStatus = 'reversed';
        ledgerAdd(o.reseller_id, o.id, null, 'commission_reversal', -o.commission, `External order ${status} after release — commission reversed`);
      } else commissionStatus = 'cancelled';
      refundDepositForOrder(o);
      restoreOrderStock(o);
    }
    db.prepare(`UPDATE reseller_orders SET status=?,commission_status=?,validation_due_at=?,
      courier_name=COALESCE(?,courier_name),tracking_code=COALESCE(?,tracking_code),
      decline_reason=CASE WHEN ? IN ('returned','cancelled') THEN ? ELSE decline_reason END,
      decline_reason_by=CASE WHEN ? IN ('returned','cancelled') THEN 'brand' ELSE decline_reason_by END,
      decline_reason_at=CASE WHEN ? IN ('returned','cancelled') THEN ? ELSE decline_reason_at END,
      delivered_at=CASE WHEN ?='delivered' AND delivered_at IS NULL THEN ? ELSE delivered_at END,
      updated_at=? WHERE id=?`).run(status, commissionStatus, validationDue,
      String(req.body?.courier_name || '').trim().slice(0, 80) || null,
      String(req.body?.tracking_code || '').trim().slice(0, 80) || null,
      status, declineReason || null, status, status, nowISO(),
      status, nowISO(), nowISO(), o.id);
    if (status === 'delivered') checkShopReferral(o.shop_id);
    logEvent(o.id, 'shop_owner', 'status_' + status,
      `Shop owner: ${o.status} → ${status}${declineReason ? ' — কারণ: ' + declineReason : ''}`);
    if (['returned', 'cancelled'].includes(status) && status !== o.status)
      checkReturnRate(o.reseller_id, o.shop_id, o.id);
    audit(req.user.id, 'shop.order.status', 'reseller_order', o.id, { from: o.status, to: status });
    try { notify(o.reseller_id, 'Shop order update', 'Shop order update',
      `${o.code}: ${status}${declineReason ? ' — ' + declineReason : ''}`,
      `${o.code}: ${status}${declineReason ? ' — কারণ: ' + declineReason : ''}`, '/reseller?tab=network'); } catch {}
    if (['delivered', 'returned', 'cancelled'].includes(status))
      sendNoticeEmail(req.user.id, `Order ${o.code}: ${status}`,
        status === 'delivered'
          ? `Order delivered হয়েছে। Commission ৳${o.owner_commission_total} (publisher 70% / RibhLife 30%) ৭ দিন hold-এর পর payable হবে।`
          : `Order ${status} হয়েছে — এই order-এর কোনো commission কাটবে না।`,
        '/shop-owner', 'Shop panel দেখুন');
    res.json({ ok: true, status, commission_status: commissionStatus });
  });

  /* ==================================================================
     FIVE NETWORK SYSTEMS (Huzaif 2026-12-21)
     1 creatives  2 communication  3 publisher directory/invites
     4 transaction queries  5 CSV import
     Privacy: brand never receives publisher phone/email/address;
     customer/support never receive commission-side data here.
     Cashback is OFF: brand copy promising cashback is rejected. */
  const cleanText = (v, max) => String(v ?? '')
    .replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim().slice(0, max);
  const hasCashbackPromise = (...vals) => vals.some(v =>
    /cashback|ক্যাশব্যাক|ক্যাশ\s*ব্যাক/i.test(String(v || '')));
  const hasContactLeak = (...vals) => vals.some(v =>
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(String(v || '')) ||
    /(?:\+?880|0)1[3-9]\d{8}/.test(String(v || '').replace(/[\s-]/g, '')));
  const validDateOnly = v => {
    if (!v) return null;
    const s = String(v).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
    const d = new Date(s + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === s ? s : undefined;
  };
  const requireShopOwner = (req, res) => {
    const shop = myShop(req.user.id);
    if (!shop || !shop.active) {
      res.status(403).json({ error: 'আগে approved external shop লাগবে' });
      return null;
    }
    return shop;
  };
  const joinedResellers = shopId => db.prepare(`SELECT j.user_id,
      COALESCE(NULLIF(rp.display_name,''),u.full_name) AS name, rp.code, rp.status
    FROM reseller_shop_joins j JOIN users u ON u.id=j.user_id
    JOIN reseller_profiles rp ON rp.user_id=j.user_id
    WHERE j.shop_id=? AND j.status='approved' AND rp.status='active' AND u.is_active=1
    ORDER BY name COLLATE NOCASE`).all(shopId);
  const notifyAdminsLocal = (title, body, link) => {
    try {
      db.prepare("SELECT id FROM users WHERE role='admin' AND is_active=1").all()
        .forEach(a => notify(a.id, title, title, body, body, link));
    } catch {}
  };

  /* ---------- 1) Brand offers & creatives library ---------- */
  app.post('/api/shop-owner/media', requireUser, (req, res) => {
    if (!requireShopOwner(req, res)) return;
    const dataUrl = String(req.body?.data_url || '');
    const m = dataUrl.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
    if (!m || !['image/png','image/jpeg','image/webp','image/gif'].includes(m[1].toLowerCase()))
      return res.status(400).json({ error: 'PNG, JPG, WebP বা GIF ছবি দাও' });
    const buf = Buffer.from(m[2], 'base64');
    if (!buf.length) return res.status(400).json({ error: 'ছবি খালি' });
    if (buf.length > 2 * 1024 * 1024)
      return res.status(413).json({ error: 'ছবি অনেক বড় — 2 MB-এর নিচে দাও' });
    if (!imageSignatureOk(buf, m[1].toLowerCase()))
      return res.status(400).json({ error: 'ছবির file ঠিক নেই — আসল PNG/JPG/WebP/GIF দাও' });
    const clean = String(req.body?.filename || 'creative.jpg')
      .replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
    const info = db.prepare('INSERT INTO media_assets(filename,mime,bytes,data,uploaded_by) VALUES(?,?,?,?,?)')
      .run(clean, m[1].toLowerCase(), buf.length, buf, req.user.id);
    audit(req.user.id, 'shop.creative.media.upload', 'media', Number(info.lastInsertRowid), { bytes: buf.length });
    res.status(201).json({ ok: true, url: `/media/${info.lastInsertRowid}` });
  });
  const creativeView = (r, prof = null) => ({
    id: r.id, shop_id: r.shop_id, shop_name: r.shop_name || null,
    shop_slug: r.shop_slug || null, shop_logo_url: r.shop_logo_url || null,
    product_id: r.product_id || null, product_name: r.product_name || null,
    product_slug: r.product_slug || null, product_status: r.product_status || null,
    title: r.title, caption: r.caption, offer_text: r.offer_text,
    image_url: r.image_url || null, starts_at: r.starts_at || null,
    ends_at: r.ends_at || null, status: r.status,
    admin_hidden: !!r.admin_hidden,
    ...(r.admin_hidden ? { admin_hide_reason: r.admin_hide_reason || null } : {}),
    tracking_url: prof && r.product_slug && r.product_status === 'active'
      ? `${siteUrl}/r/${prof.code}/${r.product_slug}` : null,
    /* Conditional commission rules for this shop, labelled separately
       from base commission so publishers are never misled. */
    ...(prof ? { conditional_rules: conditionalRulesFor(
      { id: r.shop_id, type: 'external' }, { id: r.product_id || 0 }) } : {}),
    created_at: r.created_at, updated_at: r.updated_at });
  const creativeSelect = `SELECT c.*, s.name shop_name, s.slug shop_slug,
      s.logo_url shop_logo_url, p.name_bn product_name, p.slug product_slug,
      p.status product_status
    FROM brand_creatives c JOIN reseller_shops s ON s.id=c.shop_id
    LEFT JOIN products p ON p.id=c.product_id`;
  const cleanCreativeInput = (req, shop, cur = {}) => {
    const b = req.body || {};
    const title = cleanText(b.title ?? cur.title, 120);
    const caption = cleanText(b.caption ?? cur.caption, 2000);
    const offerText = cleanText(b.offer_text ?? cur.offer_text, 300);
    const imageUrl = cleanText(b.image_url ?? cur.image_url, 500) || null;
    const startsAt = validDateOnly(b.starts_at === undefined ? cur.starts_at : b.starts_at);
    const endsAt = validDateOnly(b.ends_at === undefined ? cur.ends_at : b.ends_at);
    const productId = b.product_id === undefined ? (cur.product_id || null)
      : (b.product_id ? Math.floor(num(b.product_id)) : null);
    const status = ['active','hidden'].includes(b.status) ? b.status : (cur.status || 'active');
    if (title.length < 3) return { error: 'Creative-এর title দাও (কমপক্ষে ৩ অক্ষর)' };
    if (caption.length < 3) return { error: 'Publisher post করার caption লিখুন' };
    if (hasCashbackPromise(title, caption, offerText))
      return { error: 'Cashback এখন বন্ধ — creative-এ cashback-এর প্রতিশ্রুতি লেখা যাবে না' };
    if (startsAt === undefined || endsAt === undefined)
      return { error: 'Start/end date ঠিকমতো দাও (YYYY-MM-DD)' };
    if (startsAt && endsAt && endsAt < startsAt)
      return { error: 'End date start date-এর আগে হতে পারে না' };
    if (imageUrl) {
      const media = imageUrl.match(/^\/media\/(\d+)$/);
      if (media) {
        const asset = db.prepare('SELECT uploaded_by FROM media_assets WHERE id=?').get(Number(media[1]));
        if (!asset || asset.uploaded_by !== req.user.id)
          return { error: 'নিজের upload করা ছবি ব্যবহার করুন' };
      } else {
        let ok = false;
        try { ok = new URL(imageUrl).protocol === 'https:'; } catch {}
        if (!ok) return { error: 'ছবি upload করুন অথবা https:// image link দিন' };
      }
    }
    if (productId) {
      const p = db.prepare('SELECT id FROM products WHERE id=? AND shop_id=?').get(productId, shop.id);
      if (!p) return { error: 'Linked product আপনার shop-এর হতে হবে' };
    }
    return { title, caption, offer_text: offerText, image_url: imageUrl,
      starts_at: startsAt, ends_at: endsAt, product_id: productId, status };
  };
  app.get('/api/shop-owner/creatives', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const creatives = db.prepare(`${creativeSelect} WHERE c.shop_id=?
      ORDER BY c.id DESC LIMIT 200`).all(shop.id).map(r => creativeView(r));
    res.json({ creatives,
      note_bn: 'শুধু আপনার program-এ joined approved publisher-রাই active creative দেখবে। Cashback-এর প্রতিশ্রুতি লেখা যাবে না।' });
  });
  app.post('/api/shop-owner/creatives', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const v = cleanCreativeInput(req, shop);
    if (v.error) return res.status(400).json({ error: v.error });
    const info = db.prepare(`INSERT INTO brand_creatives
      (shop_id,owner_user_id,product_id,title,caption,offer_text,image_url,starts_at,ends_at,status)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).run(shop.id, req.user.id, v.product_id, v.title,
      v.caption, v.offer_text, v.image_url, v.starts_at, v.ends_at, v.status);
    audit(req.user.id, 'shop.creative.create', 'brand_creative', Number(info.lastInsertRowid), { shop_id: shop.id });
    const row = db.prepare(`${creativeSelect} WHERE c.id=?`).get(Number(info.lastInsertRowid));
    res.status(201).json({ ok: true, creative: creativeView(row) });
  });
  app.put('/api/shop-owner/creatives/:id', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const cur = db.prepare('SELECT * FROM brand_creatives WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!cur) return res.status(404).json({ error: 'Creative পাওয়া যায়নি' });
    if (cur.admin_hidden)
      return res.status(403).json({ error: 'Admin এই creative লুকিয়েছে — RibhLife-এর সঙ্গে যোগাযোগ করুন' });
    const v = cleanCreativeInput(req, shop, cur);
    if (v.error) return res.status(400).json({ error: v.error });
    db.prepare(`UPDATE brand_creatives SET product_id=?,title=?,caption=?,offer_text=?,
      image_url=?,starts_at=?,ends_at=?,status=?,updated_at=? WHERE id=?`)
      .run(v.product_id, v.title, v.caption, v.offer_text, v.image_url,
        v.starts_at, v.ends_at, v.status, nowISO(), cur.id);
    audit(req.user.id, 'shop.creative.update', 'brand_creative', cur.id, { status: v.status });
    res.json({ ok: true, creative: creativeView(
      db.prepare(`${creativeSelect} WHERE c.id=?`).get(cur.id)) });
  });
  app.delete('/api/shop-owner/creatives/:id', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const info = db.prepare(`UPDATE brand_creatives SET status='hidden',updated_at=?
      WHERE id=? AND shop_id=?`).run(nowISO(), num(req.params.id), shop.id);
    if (!info.changes) return res.status(404).json({ error: 'Creative পাওয়া যায়নি' });
    audit(req.user.id, 'shop.creative.hide', 'brand_creative', num(req.params.id), {});
    res.json({ ok: true, status: 'hidden' });
  });
  app.get('/api/reseller/creatives', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res); if (!prof) return;
    const rows = db.prepare(`${creativeSelect}
      JOIN reseller_shop_joins j ON j.shop_id=c.shop_id AND j.user_id=?
        AND j.status='approved'
      WHERE s.active=1 AND s.type='external' AND c.status='active'
        AND c.admin_hidden=0
        AND (c.starts_at IS NULL OR c.starts_at<=date('now','+6 hours'))
        AND (c.ends_at IS NULL OR c.ends_at>=date('now','+6 hours'))
        AND (c.product_id IS NULL OR p.status='active')
      ORDER BY c.id DESC LIMIT 200`).all(req.user.id);
    res.json({ creatives: rows.map(r => creativeView(r, prof)) });
  });

  /* ---------- 2) Brand -> publisher communication centre ---------- */
  const messageView = r => ({
    id: r.id, shop_id: r.shop_id, shop_name: r.shop_name || null,
    shop_slug: r.shop_slug || null, subject: r.subject, body: r.body,
    product_id: r.product_id || null, product_name: r.product_name || null,
    product_slug: r.product_slug || null,
    creative_id: r.creative_id || null, creative_title: r.creative_title || null,
    recipient_count: r.recipient_count, read_count: r.read_count ?? null,
    is_read: r.read_at !== undefined ? !!r.read_at : null,
    read_at: r.read_at || null, status: r.status,
    admin_hide_reason: r.admin_hide_reason || null, created_at: r.created_at });
  const messageSelect = `SELECT m.*, s.name shop_name, s.slug shop_slug,
      p.name_bn product_name, p.slug product_slug, c.title creative_title
    FROM brand_messages m JOIN reseller_shops s ON s.id=m.shop_id
    LEFT JOIN products p ON p.id=m.product_id
    LEFT JOIN brand_creatives c ON c.id=m.creative_id`;
  app.get('/api/shop-owner/message-recipients', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    res.json({ recipients: joinedResellers(shop.id).map(r => ({
      user_id: r.user_id, name: r.name, code: r.code,
      tier: tierForPublisher(r.user_id, shop.id).name })) });
  });
  app.get('/api/shop-owner/messages', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const rows = db.prepare(`${messageSelect.replace('FROM brand_messages m',
      `, (SELECT COUNT(*) FROM brand_message_recipients r
          WHERE r.message_id=m.id AND r.read_at IS NOT NULL) read_count
        FROM brand_messages m`)}
      WHERE m.shop_id=? ORDER BY m.id DESC LIMIT 100`).all(shop.id);
    const sent24h = db.prepare(`SELECT COUNT(*) c FROM brand_messages
      WHERE shop_id=? AND created_at>=datetime('now','-1 day')`).get(shop.id).c;
    res.json({ messages: rows.map(messageView),
      rate_limit: { max_per_24h: 5, sent_last_24h: sent24h,
        remaining: Math.max(0, 5 - sent24h) },
      delivery: 'in_app_only',
      note_bn: 'Message শুধু joined approved publisher-দের inbox + notification-এ যাবে, notification email-এও যাবে। Publisher-এর phone/email আপনি দেখতে পাবেন না।' });
  });
  app.post('/api/shop-owner/messages', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const subject = cleanText(req.body?.subject, 120);
    const body = cleanText(req.body?.body, 2000);
    if (subject.length < 3) return res.status(400).json({ error: 'Message-এর subject দাও' });
    if (body.length < 3) return res.status(400).json({ error: 'Message লিখুন' });
    if (hasCashbackPromise(subject, body))
      return res.status(400).json({ error: 'Cashback এখন বন্ধ — message-এ cashback-এর প্রতিশ্রুতি লেখা যাবে না' });
    const sent24h = db.prepare(`SELECT COUNT(*) c FROM brand_messages
      WHERE shop_id=? AND created_at>=datetime('now','-1 day')`).get(shop.id).c;
    if (sent24h >= 5) {
      createFraudAlert({ type: 'brand_message_spam', severity: 'low',
        dedupeKey: `message_spam:${shop.id}:${new Date().toISOString().slice(0, 10)}`,
        shopId: shop.id,
        reason: 'একটি brand ২৪ ঘণ্টার message limit (৫টা) পার করে আবার পাঠাতে চেয়েছে — block করা হয়েছে।',
        details: { sent_last_24h: sent24h } });
      return res.status(429).json({ error: '২৪ ঘণ্টায় সর্বোচ্চ ৫টা brand message পাঠানো যায় — পরে আবার চেষ্টা করুন' });
    }
    const joined = joinedResellers(shop.id);
    const joinedIds = new Set(joined.map(r => r.user_id));
    let recipientIds;
    if (req.body?.audience === 'all') recipientIds = joined.map(r => r.user_id);
    else {
      if (!Array.isArray(req.body?.recipient_ids) || !req.body.recipient_ids.length)
        return res.status(400).json({ error: 'সব joined publisher অথবা নির্দিষ্ট publisher বেছে নিন' });
      recipientIds = [...new Set(req.body.recipient_ids.map(v => Math.floor(num(v))))];
      if (recipientIds.some(id => !joinedIds.has(id)))
        return res.status(403).json({ error: 'শুধু আপনার program-এ joined approved publisher-কেই message পাঠানো যায়' });
    }
    if (!recipientIds.length)
      return res.status(400).json({ error: 'এখনো কোনো approved publisher আপনার program-এ join করেনি' });
    if (recipientIds.length > 500)
      return res.status(400).json({ error: 'একবারে সর্বোচ্চ ৫০০ publisher-কে message পাঠানো যায়' });
    const productId = req.body?.product_id ? Math.floor(num(req.body.product_id)) : null;
    const creativeId = req.body?.creative_id ? Math.floor(num(req.body.creative_id)) : null;
    if (productId && !db.prepare('SELECT 1 FROM products WHERE id=? AND shop_id=?').get(productId, shop.id))
      return res.status(400).json({ error: 'Linked product আপনার shop-এর হতে হবে' });
    if (creativeId && !db.prepare('SELECT 1 FROM brand_creatives WHERE id=? AND shop_id=?').get(creativeId, shop.id))
      return res.status(400).json({ error: 'Linked creative আপনার shop-এর হতে হবে' });
    let messageId;
    db.transaction(() => {
      const info = db.prepare(`INSERT INTO brand_messages
        (shop_id,sender_user_id,subject,body,product_id,creative_id,recipient_count)
        VALUES(?,?,?,?,?,?,?)`).run(shop.id, req.user.id, subject, body,
        productId, creativeId, recipientIds.length);
      messageId = Number(info.lastInsertRowid);
      const ins = db.prepare('INSERT INTO brand_message_recipients(message_id,reseller_id) VALUES(?,?)');
      recipientIds.forEach(id => ins.run(messageId, id));
    })();
    recipientIds.forEach(id => {
      try { notify(id, `${shop.name}: ${subject}`, `${shop.name}: ${subject}`,
        body.slice(0, 240), body.slice(0, 240), '/reseller?tab=network'); } catch {}
    });
    audit(req.user.id, 'shop.message.send', 'brand_message', messageId,
      { shop_id: shop.id, recipients: recipientIds.length });
    res.status(201).json({ ok: true, id: messageId,
      recipient_count: recipientIds.length, delivery: 'in_app_only' });
  });
  app.get('/api/reseller/messages', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const rows = db.prepare(`${messageSelect.replace('FROM brand_messages m',
      `, r.read_at FROM brand_messages m
        JOIN brand_message_recipients r ON r.message_id=m.id AND r.reseller_id=?`)}
      WHERE m.status='active' ORDER BY m.id DESC LIMIT 100`).all(req.user.id);
    res.json({ messages: rows.map(messageView),
      unread: rows.filter(r => !r.read_at).length });
  });
  app.post('/api/reseller/messages/:id/read', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const info = db.prepare(`UPDATE brand_message_recipients
      SET read_at=COALESCE(read_at,?) WHERE message_id=? AND reseller_id=?`)
      .run(nowISO(), num(req.params.id), req.user.id);
    if (!info.changes) return res.status(404).json({ error: 'Message পাওয়া যায়নি' });
    res.json({ ok: true, is_read: true });
  });

  /* ---------- 3) Publisher directory & invites ---------- */
  const deliveredRange = n => n <= 0 ? '0' : n < 10 ? '1–9'
    : n < 50 ? '10–49' : n < 200 ? '50–199' : '200+';
  const overallTier = userId => {
    const sales = money(db.prepare(`SELECT COALESCE(SUM(sell_price),0) s
      FROM reseller_orders WHERE reseller_id=? AND status='delivered'
      AND delivered_at>=datetime('now','-30 days')`).get(userId).s);
    return [...programTiers()].reverse().find(t => sales >= t.min_sales_30d)?.name || 'Bronze';
  };
  const directoryView = (r, shopId = null) => {
    let categories = [];
    try { categories = JSON.parse(r.directory_categories || '[]'); } catch {}
    return { user_id: r.user_id,
      display_name: r.display_name || r.full_name,
      categories, area: r.directory_area || null,
      bio: r.directory_bio || null,
      delivered_sales_range: deliveredRange(r.delivered_count || 0),
      tier: overallTier(r.user_id),
      joined_program_count: r.joined_program_count || 0,
      ...(shopId ? {
        joined_my_program: !!r.joined_my_program,
        invite_status: r.invite_status || null } : {}) };
  };
  app.get('/api/reseller/directory-profile', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res); if (!prof) return;
    let categories = [];
    try { categories = JSON.parse(prof.directory_categories || '[]'); } catch {}
    res.json({ profile: { opt_in: !!prof.directory_opt_in,
      display_name: prof.display_name || req.user.full_name,
      categories, area: prof.directory_area || null,
      bio: prof.directory_bio || null },
      privacy_bn: 'Opt-in করলে approved brand শুধু display name, category, area, bio, delivered sales-এর range, tier আর joined program সংখ্যা দেখবে। Phone, email, ঠিকানা বা exact earning দেখবে না।' });
  });
  app.put('/api/reseller/directory-profile', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res); if (!prof) return;
    const optIn = !!req.body?.opt_in;
    const displayName = cleanText(req.body?.display_name ?? prof.display_name ?? req.user.full_name, 80);
    const area = cleanText(req.body?.area ?? prof.directory_area, 80) || null;
    const bio = cleanText(req.body?.bio ?? prof.directory_bio, 240) || null;
    let categories = Array.isArray(req.body?.categories)
      ? req.body.categories.map(v => cleanText(v, 40)).filter(Boolean)
      : (() => { try { return JSON.parse(prof.directory_categories || '[]'); } catch { return []; } })();
    categories = [...new Set(categories)].slice(0, 8);
    if (optIn && displayName.length < 2)
      return res.status(400).json({ error: 'Directory-তে দেখানোর display name দাও' });
    if (hasContactLeak(displayName, area, bio, ...categories))
      return res.status(400).json({ error: 'Directory profile-এ phone/email লেখা যাবে না' });
    db.prepare(`UPDATE reseller_profiles SET directory_opt_in=?,display_name=?,
      directory_categories=?,directory_area=?,directory_bio=? WHERE user_id=?`)
      .run(optIn ? 1 : 0, displayName || null, JSON.stringify(categories),
        area, bio, req.user.id);
    audit(req.user.id, 'reseller.directory.update', 'user', req.user.id, { opt_in: optIn });
    res.json({ ok: true, profile: { opt_in: optIn, display_name: displayName,
      categories, area, bio } });
  });
  app.get('/api/shop-owner/publisher-directory', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const rows = db.prepare(`SELECT rp.user_id,rp.display_name,rp.directory_categories,
        rp.directory_area,rp.directory_bio,u.full_name,
        (SELECT COUNT(*) FROM reseller_orders o
          WHERE o.reseller_id=rp.user_id AND o.status='delivered') delivered_count,
        (SELECT COUNT(*) FROM reseller_shop_joins j
          WHERE j.user_id=rp.user_id AND j.status='approved') joined_program_count,
        EXISTS(SELECT 1 FROM reseller_shop_joins j
          WHERE j.user_id=rp.user_id AND j.shop_id=? AND j.status='approved') joined_my_program,
        (SELECT i.status FROM program_invites i
          WHERE i.shop_id=? AND i.reseller_id=rp.user_id
          ORDER BY i.id DESC LIMIT 1) invite_status,
        (SELECT COUNT(*) FROM reseller_orders o WHERE o.reseller_id=rp.user_id) total_orders,
        (SELECT COUNT(*) FROM reseller_orders o WHERE o.reseller_id=rp.user_id
          AND o.status IN ('returned','cancelled')) bad_count,
        (SELECT MAX(created_at) FROM (
          SELECT created_at FROM reseller_orders WHERE reseller_id=rp.user_id
          UNION ALL SELECT created_at FROM reseller_clicks WHERE reseller_id=rp.user_id
        )) last_activity
      FROM reseller_profiles rp JOIN users u ON u.id=rp.user_id
      WHERE rp.status='active' AND rp.directory_opt_in=1 AND u.is_active=1
        AND rp.user_id<>?
      ORDER BY delivered_count DESC, rp.user_id DESC LIMIT 200`)
      .all(shop.id, shop.id, req.user.id);
    const q = cleanText(req.query.q, 80).toLowerCase();
    const category = cleanText(req.query.category, 40).toLowerCase();
    const area = cleanText(req.query.area, 80).toLowerCase();
    const tier = cleanText(req.query.tier, 20);
    const shopCats = shopCategorySet(shop.id);
    const publishers = rows.map(r => {
      const pub = directoryView(r, shop.id);
      return { ...pub, ...matchScoreForPublisher(pub, r, shopCats) };
    }).filter(pub =>
      (!q || `${pub.display_name} ${pub.categories.join(' ')} ${pub.area || ''} ${pub.bio || ''}`
        .toLowerCase().includes(q)) &&
      (!category || pub.categories.some(c => c.toLowerCase().includes(category))) &&
      (!area || String(pub.area || '').toLowerCase().includes(area)) &&
      (!tier || pub.tier === tier));
    /* Recommended first: not-yet-joined, not already invited, then score. */
    publishers.sort((a, b) =>
      (a.joined_my_program - b.joined_my_program) ||
      ((a.invite_status === 'pending') - (b.invite_status === 'pending')) ||
      (b.match_score - a.match_score));
    res.json({ publishers,
      score_note_bn: 'Match score (১০০): category মিল ৪০ + delivered history ২০ + tier ১০ + delivered হার ২০ + recent activity ১০। আসল data থেকেই হিসাব — নতুন publisher-এর score শুধু ঘোষণা করা category থেকে।',
      privacy_bn: 'এখানে phone, email, ঠিকানা বা exact earning নেই। Invite accept করলেই publisher আপনার program-এ join হবে।' });
  });
  const expireInvites = () => {
    try { db.prepare(`UPDATE program_invites SET status='expired'
      WHERE status='pending' AND expires_at<=datetime('now')`).run(); } catch {}
  };
  app.get('/api/shop-owner/invites', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    expireInvites();
    const invites = db.prepare(`SELECT i.id,i.reseller_id,i.message,i.status,
        i.expires_at,i.created_at,i.decided_at,
        COALESCE(NULLIF(rp.display_name,''),u.full_name) reseller_name
      FROM program_invites i JOIN users u ON u.id=i.reseller_id
      LEFT JOIN reseller_profiles rp ON rp.user_id=i.reseller_id
      WHERE i.shop_id=? ORDER BY i.id DESC LIMIT 100`).all(shop.id);
    res.json({ invites });
  });
  app.post('/api/shop-owner/invites', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    expireInvites();
    const resellerId = Math.floor(num(req.body?.reseller_id));
    const message = cleanText(req.body?.message, 300) || null;
    if (hasCashbackPromise(message))
      return res.status(400).json({ error: 'Cashback এখন বন্ধ — invite-এ cashback-এর প্রতিশ্রুতি লেখা যাবে না' });
    if (resellerId === req.user.id)
      return res.status(400).json({ error: 'নিজেকে invite করা যাবে না' });
    const target = db.prepare(`SELECT rp.status,rp.directory_opt_in
      FROM reseller_profiles rp JOIN users u ON u.id=rp.user_id
      WHERE rp.user_id=? AND u.is_active=1`).get(resellerId);
    if (!target || target.status !== 'active' || !target.directory_opt_in)
      return res.status(404).json({ error: 'Directory-তে থাকা approved publisher পাওয়া যায়নি' });
    if (db.prepare(`SELECT 1 FROM reseller_shop_joins
      WHERE user_id=? AND shop_id=? AND status='approved'`).get(resellerId, shop.id))
      return res.status(409).json({ error: 'এই publisher আগেই আপনার program-এ joined' });
    if (db.prepare(`SELECT 1 FROM program_invites
      WHERE shop_id=? AND reseller_id=? AND status='pending'`).get(shop.id, resellerId))
      return res.status(409).json({ error: 'এই publisher-এর কাছে আগেই pending invite আছে' });
    if (db.prepare(`SELECT 1 FROM program_invites WHERE shop_id=? AND reseller_id=?
      AND status='declined' AND decided_at>=datetime('now','-30 days')`).get(shop.id, resellerId))
      return res.status(409).json({ error: 'Publisher সম্প্রতি invite decline করেছে — ৩০ দিন পর আবার invite করা যাবে' });
    const sent24h = db.prepare(`SELECT COUNT(*) c FROM program_invites
      WHERE shop_id=? AND created_at>=datetime('now','-1 day')`).get(shop.id).c;
    if (sent24h >= 20) {
      createFraudAlert({ type: 'brand_invite_spam', severity: 'low',
        dedupeKey: `invite_spam:${shop.id}:${new Date().toISOString().slice(0, 10)}`,
        shopId: shop.id,
        reason: 'একটি brand ২৪ ঘণ্টার invite limit (২০টা) পার করে আবার invite করতে চেয়েছে — block করা হয়েছে।',
        details: { sent_last_24h: sent24h } });
      return res.status(429).json({ error: '২৪ ঘণ্টায় সর্বোচ্চ ২০টা invite পাঠানো যায়' });
    }
    const expiresAt = new Date(Date.now() + 14 * 86400000)
      .toISOString().replace('T', ' ').slice(0, 19);
    const info = db.prepare(`INSERT INTO program_invites
      (shop_id,reseller_id,invited_by,message,expires_at) VALUES(?,?,?,?,?)`)
      .run(shop.id, resellerId, req.user.id, message, expiresAt);
    try { notify(resellerId, `${shop.name} invite করেছে`, `${shop.name} invite করেছে`,
      message || 'Brand program-এ join করার invite এসেছে। Accept করলেই joined হবে।',
      message || 'Brand program-এ join করার invite এসেছে। Accept করলেই joined হবে।',
      '/reseller?tab=network'); } catch {}
    audit(req.user.id, 'shop.invite.create', 'program_invite',
      Number(info.lastInsertRowid), { shop_id: shop.id, reseller_id: resellerId });
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid),
      status: 'pending', expires_at: expiresAt });
  });
  app.get('/api/reseller/invites', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    expireInvites();
    const invites = db.prepare(`SELECT i.id,i.shop_id,i.message,i.status,
        i.expires_at,i.created_at,i.decided_at,s.name shop_name,s.slug shop_slug,
        s.logo_url shop_logo_url,s.niche_bn
      FROM program_invites i JOIN reseller_shops s ON s.id=i.shop_id
      WHERE i.reseller_id=? ORDER BY i.id DESC LIMIT 100`).all(req.user.id);
    res.json({ invites });
  });
  app.post('/api/reseller/invites/:id/decision', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    expireInvites();
    const invite = db.prepare(`SELECT i.*,s.active shop_active,s.owner_user_id,s.name shop_name
      FROM program_invites i JOIN reseller_shops s ON s.id=i.shop_id
      WHERE i.id=? AND i.reseller_id=?`).get(num(req.params.id), req.user.id);
    if (!invite) return res.status(404).json({ error: 'Invite পাওয়া যায়নি' });
    if (invite.status !== 'pending')
      return res.status(409).json({ error: 'Inviteটি আর pending নেই: ' + invite.status });
    const decision = req.body?.decision;
    if (!['accepted','declined'].includes(decision))
      return res.status(400).json({ error: 'decision accepted বা declined হতে হবে' });
    if (decision === 'accepted' && !invite.shop_active)
      return res.status(409).json({ error: 'Shopটি এখন active নেই' });
    db.transaction(() => {
      const info = db.prepare(`UPDATE program_invites SET status=?,decided_at=?
        WHERE id=? AND status='pending'`).run(decision, nowISO(), invite.id);
      if (!info.changes) throw new Error('invite_not_pending');
      if (decision === 'accepted') {
        db.prepare(`INSERT INTO reseller_shop_joins(user_id,shop_id,status)
          VALUES(?,?,'approved')
          ON CONFLICT(user_id,shop_id) DO UPDATE SET status='approved'`)
          .run(req.user.id, invite.shop_id);
      }
    })();
    if (invite.owner_user_id) {
      try { notify(invite.owner_user_id, 'Program invite ' + decision,
        'Program invite ' + (decision === 'accepted' ? 'accept হয়েছে' : 'decline হয়েছে'),
        `${invite.shop_name}: publisher invite ${decision}.`,
        `${invite.shop_name}: publisher invite ${decision === 'accepted' ? 'accept করেছে — এখন program-এ joined' : 'decline করেছে'}।`,
        '/shop-owner'); } catch {}
    }
    audit(req.user.id, 'reseller.invite.' + decision, 'program_invite', invite.id,
      { shop_id: invite.shop_id });
    res.json({ ok: true, status: decision,
      joined: decision === 'accepted' });
  });

  /* ---------- 4) Transaction query / dispute ---------- */
  const QUERY_CATEGORIES = ['commission_missing','declined_reason',
    'return_cancel','amount_wrong','delivery_status','other'];
  const queryOrderSelect = `SELECT q.*, o.code order_code,o.product_name,o.qty,
      o.sell_price,o.total,o.status order_status,o.commission_status,
      o.commission,o.owner_commission_total,o.validation_state,
      o.validation_due_at,o.delivered_at,o.decline_reason,o.decline_reason_by,
      o.created_at order_created_at,s.name shop_name,s.slug shop_slug,
      s.type shop_type,s.owner_user_id,
      COALESCE(NULLIF(rp.display_name,''),u.full_name) reseller_name
    FROM transaction_queries q
    JOIN reseller_orders o ON o.id=q.order_id
    LEFT JOIN reseller_shops s ON s.id=q.shop_id
    JOIN users u ON u.id=q.reseller_id
    LEFT JOIN reseller_profiles rp ON rp.user_id=q.reseller_id`;
  const queryView = (r, includeMessages = false) => ({
    id: r.id, order_id: r.order_id, order_code: r.order_code,
    product_name: r.product_name, qty: r.qty, sell_price: r.sell_price,
    total: r.total, order_status: r.order_status,
    commission_status: r.commission_status, commission: r.commission,
    owner_commission_total: r.owner_commission_total || 0,
    validation_state: r.validation_state || null,
    validation_due_at: r.validation_due_at || null,
    delivered_at: r.delivered_at || null,
    decline_reason: r.decline_reason || null,
    decline_reason_by: r.decline_reason_by || null,
    shop_id: r.shop_id || null, shop_name: r.shop_name || null,
    shop_slug: r.shop_slug || null, shop_type: r.shop_type || null,
    reseller_id: r.reseller_id, reseller_name: r.reseller_name,
    reason_category: r.reason_category, status: r.status,
    created_at: r.created_at, updated_at: r.updated_at,
    resolved_at: r.resolved_at || null,
    ...(includeMessages ? { messages: db.prepare(`SELECT id,sender_user_id,
      sender_role,body,created_at FROM transaction_query_messages
      WHERE query_id=? ORDER BY id`).all(r.id) } : {}) });
  const queryAccess = (req, id) => {
    if (req.user.role === 'support') return { error: 403 };
    const row = db.prepare(`${queryOrderSelect} WHERE q.id=?`).get(num(id));
    if (!row) return { error: 404 };
    if (req.user.role === 'admin') return { row, role: 'admin' };
    if (row.reseller_id === req.user.id) {
      const prof = profileOf(req.user.id);
      return prof?.status === 'active' ? { row, role: 'reseller' } : { error: 403 };
    }
    if (row.shop_type === 'external' && row.owner_user_id === req.user.id)
      return { row, role: 'brand' };
    return { error: 404 };
  };
  app.post('/api/reseller/transaction-queries', requireUser, (req, res) => {
    if (req.user.role === 'support')
      return res.status(403).json({ error: 'Support এই commission query দেখতে পারবে না' });
    if (!requireActiveReseller(req, res)) return;
    const order = db.prepare('SELECT * FROM reseller_orders WHERE id=? AND reseller_id=?')
      .get(num(req.body?.order_id), req.user.id);
    if (!order) return res.status(404).json({ error: 'নিজের order পাওয়া যায়নি' });
    const category = String(req.body?.reason_category || '');
    const message = cleanText(req.body?.message, 2000);
    if (!QUERY_CATEGORIES.includes(category))
      return res.status(400).json({ error: 'Query-এর কারণ বেছে নাও' });
    if (message.length < 5)
      return res.status(400).json({ error: 'সমস্যাটা একটু বিস্তারিত লিখুন' });
    if (db.prepare(`SELECT 1 FROM transaction_queries WHERE order_id=?
      AND status IN ('open','answered')`).get(order.id))
      return res.status(409).json({ error: 'এই order-এর জন্য আগেই একটি খোলা query আছে' });
    let queryId;
    db.transaction(() => {
      const info = db.prepare(`INSERT INTO transaction_queries
        (order_id,reseller_id,shop_id,reason_category) VALUES(?,?,?,?)`)
        .run(order.id, req.user.id, order.shop_id || null, category);
      queryId = Number(info.lastInsertRowid);
      db.prepare(`INSERT INTO transaction_query_messages
        (query_id,sender_user_id,sender_role,body) VALUES(?,?, 'reseller',?)`)
        .run(queryId, req.user.id, message);
    })();
    const shop = order.shop_id
      ? db.prepare('SELECT owner_user_id,name,type FROM reseller_shops WHERE id=?').get(order.shop_id)
      : null;
    if (shop?.type === 'external' && shop.owner_user_id) {
      try { notify(shop.owner_user_id, 'Transaction query এসেছে',
        'Transaction query এসেছে', `${order.code}: publisher commission/order নিয়ে query করেছে।`,
        `${order.code}: publisher commission/order নিয়ে query করেছে।`, '/shop-owner'); } catch {}
    }
    notifyAdminsLocal('Transaction query এসেছে',
      `${order.code}: publisher query করেছে (${category})।`, '/admin/network-tools');
    audit(req.user.id, 'transaction_query.create', 'transaction_query', queryId,
      { order_id: order.id, category });
    const row = db.prepare(`${queryOrderSelect} WHERE q.id=?`).get(queryId);
    res.status(201).json({ ok: true, query: queryView(row, true) });
  });
  app.get('/api/reseller/transaction-queries', requireUser, (req, res) => {
    if (req.user.role === 'support')
      return res.status(403).json({ error: 'Support এই commission query দেখতে পারবে না' });
    if (!requireActiveReseller(req, res)) return;
    const rows = db.prepare(`${queryOrderSelect}
      WHERE q.reseller_id=? ORDER BY q.id DESC LIMIT 100`).all(req.user.id);
    res.json({ queries: rows.map(r => queryView(r, true)),
      categories: QUERY_CATEGORIES });
  });
  app.get('/api/shop-owner/transaction-queries', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const rows = db.prepare(`${queryOrderSelect}
      WHERE q.shop_id=? ORDER BY q.id DESC LIMIT 100`).all(shop.id);
    res.json({ queries: rows.map(r => queryView(r, true)) });
  });
  app.get('/api/admin/transaction-queries', requireAdmin, (_req, res) => {
    const rows = db.prepare(`${queryOrderSelect}
      ORDER BY q.id DESC LIMIT 200`).all();
    res.json({ queries: rows.map(r => queryView(r, true)) });
  });
  app.get('/api/transaction-queries/:id', requireUser, (req, res) => {
    const access = queryAccess(req, req.params.id);
    if (access.error)
      return res.status(access.error).json({ error: access.error === 403
        ? 'এই query দেখার অনুমতি নেই' : 'Query পাওয়া যায়নি' });
    res.json({ query: queryView(access.row, true), your_role: access.role });
  });
  app.post('/api/transaction-queries/:id/reply', requireUser, (req, res) => {
    const access = queryAccess(req, req.params.id);
    if (access.error)
      return res.status(access.error).json({ error: access.error === 403
        ? 'এই query-তে reply দেওয়ার অনুমতি নেই' : 'Query পাওয়া যায়নি' });
    const body = cleanText(req.body?.body, 2000);
    if (body.length < 2) return res.status(400).json({ error: 'Reply লিখুন' });
    const nextStatus = access.role === 'reseller' ? 'open' : 'answered';
    db.transaction(() => {
      db.prepare(`INSERT INTO transaction_query_messages
        (query_id,sender_user_id,sender_role,body) VALUES(?,?,?,?)`)
        .run(access.row.id, req.user.id, access.role, body);
      db.prepare(`UPDATE transaction_queries SET status=?,resolved_at=NULL,
        updated_at=? WHERE id=?`).run(nextStatus, nowISO(), access.row.id);
    })();
    if (access.role === 'reseller') {
      if (access.row.owner_user_id) {
        try { notify(access.row.owner_user_id, 'Transaction query reply',
          'Transaction query reply', `${access.row.order_code}: publisher reply দিয়েছে।`,
          `${access.row.order_code}: publisher reply দিয়েছে।`, '/shop-owner'); } catch {}
      }
      notifyAdminsLocal('Transaction query reply',
        `${access.row.order_code}: publisher reply দিয়েছে।`, '/admin/network-tools');
    } else {
      try { notify(access.row.reseller_id, 'Transaction query-এর উত্তর এসেছে',
        'Transaction query-এর উত্তর এসেছে',
        `${access.row.order_code}: ${access.role === 'brand' ? 'Brand' : 'RibhLife'} উত্তর দিয়েছে।`,
        `${access.row.order_code}: ${access.role === 'brand' ? 'Brand' : 'RibhLife'} উত্তর দিয়েছে।`,
        '/reseller?tab=network'); } catch {}
    }
    audit(req.user.id, 'transaction_query.reply', 'transaction_query',
      access.row.id, { role: access.role });
    const row = db.prepare(`${queryOrderSelect} WHERE q.id=?`).get(access.row.id);
    res.json({ ok: true, query: queryView(row, true) });
  });
  app.post('/api/transaction-queries/:id/resolve', requireUser, (req, res) => {
    const access = queryAccess(req, req.params.id);
    if (access.error)
      return res.status(access.error).json({ error: 'Query পাওয়া যায়নি' });
    if (access.role === 'brand')
      return res.status(403).json({ error: 'Brand reply দিতে পারবে; resolved করবে publisher বা RibhLife admin' });
    if (access.row.status === 'resolved')
      return res.status(409).json({ error: 'Query আগেই resolved' });
    db.prepare(`UPDATE transaction_queries SET status='resolved',
      resolved_at=?,updated_at=? WHERE id=?`)
      .run(nowISO(), nowISO(), access.row.id);
    if (access.row.owner_user_id) {
      try { notify(access.row.owner_user_id, 'Transaction query resolved',
        'Transaction query resolved', `${access.row.order_code}: query resolved হয়েছে।`,
        `${access.row.order_code}: query resolved হয়েছে।`, '/shop-owner'); } catch {}
    }
    if (access.role === 'admin') {
      try { notify(access.row.reseller_id, 'Transaction query resolved',
        'Transaction query resolved', `${access.row.order_code}: query resolved হয়েছে।`,
        `${access.row.order_code}: query resolved হয়েছে।`, '/reseller?tab=network'); } catch {}
    }
    audit(req.user.id, 'transaction_query.resolve', 'transaction_query',
      access.row.id, { role: access.role });
    const row = db.prepare(`${queryOrderSelect} WHERE q.id=?`).get(access.row.id);
    res.json({ ok: true, query: queryView(row, true) });
  });

  /* ---------- 5) CSV product import ---------- */
  const CSV_TEMPLATE = [
    'name,price,stock,commission_percent,description,category,image_url,sku',
    '"Example Product",850,20,15,"Size, colour and details here",womens-fashion,https://example.com/product.jpg,SHOP-001',
    '"Product Without Photo",650,10,12,"Photo পরে upload করলে publish হবে",daily,,SHOP-002',
  ].join('\n') + '\n';
  const parseCsv = text => {
    const rows = [];
    let row = [], field = '', quoted = false;
    const src = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < src.length; i++) {
      const ch = src[i], next = src[i + 1];
      if (quoted) {
        if (ch === '"' && next === '"') { field += '"'; i++; }
        else if (ch === '"') quoted = false;
        else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch !== '\r') field += ch;
    }
    if (quoted) return { error: 'CSV-তে একটি quote বন্ধ হয়নি' };
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return { rows: rows.filter(r => r.some(v => String(v).trim() !== '')) };
  };
  const analyzeCsvImport = (shop, csvText) => {
    const text = String(csvText || '');
    if (!text.trim()) return { error: 'CSV file খালি' };
    if (Buffer.byteLength(text, 'utf8') > 512 * 1024)
      return { error: 'CSV file সর্বোচ্চ 512 KB হতে পারবে' };
    const parsed = parseCsv(text);
    if (parsed.error) return parsed;
    if (parsed.rows.length < 2)
      return { error: 'CSV-তে header-এর পর অন্তত একটি product row লাগবে' };
    const headerKey = v => String(v || '').trim().toLowerCase()
      .replace(/[\s-]+/g, '_');
    const headers = parsed.rows[0].map(headerKey);
    const aliases = { name: ['name','product_name','title'],
      price: ['price','sell_price','selling_price'],
      stock: ['stock','quantity','qty'],
      commission_percent: ['commission_percent','commission_pct','commission_percentage'],
      description: ['description','desc','details'],
      category: ['category','category_slug'],
      image_url: ['image_url','image','photo_url'],
      sku: ['sku','product_sku'] };
    const col = {};
    for (const [field, names] of Object.entries(aliases))
      col[field] = headers.findIndex(h => names.includes(h));
    const missing = ['name','price','stock','commission_percent']
      .filter(f => col[f] < 0);
    if (missing.length)
      return { error: 'CSV header-এ এই column নেই: ' + missing.join(', ') };
    const dataRows = parsed.rows.slice(1);
    if (dataRows.length > 500)
      return { error: 'একবারে সর্বোচ্চ ৫০০ product row import করা যায়' };
    const categories = db.prepare('SELECT id,slug,name_en,name_bn FROM categories').all();
    const categoryByKey = new Map();
    categories.forEach(c => [c.slug, c.name_en, c.name_bn].forEach(v =>
      categoryByKey.set(String(v || '').trim().toLowerCase(), c)));
    const existing = db.prepare(`SELECT name_bn,name_en,price,sku,status
      FROM products WHERE shop_id=?`).all(shop.id);
    const normName = v => cleanText(v, 140).toLowerCase().replace(/\s+/g, ' ');
    const existingSku = new Set(existing.map(p => String(p.sku || '').trim().toLowerCase()).filter(Boolean));
    const existingNamePrice = new Set(existing.flatMap(p => [
      `${normName(p.name_bn)}|${money(p.price)}`,
      `${normName(p.name_en)}|${money(p.price)}`]));
    const seenSku = new Set(), seenNamePrice = new Set();
    const numberValue = v => {
      const s = String(v ?? '').trim().replace(/,/g, '').replace(/^৳/, '').replace(/%$/, '');
      return /^-?\d+(?:\.\d+)?$/.test(s) ? Number(s) : NaN;
    };
    const rows = dataRows.map((cells, index) => {
      const get = field => col[field] >= 0 ? String(cells[col[field]] ?? '').trim() : '';
      const errors = [], warnings = [];
      const name = cleanText(get('name'), 140);
      const price = numberValue(get('price'));
      const stockRaw = numberValue(get('stock'));
      const commissionPercent = numberValue(get('commission_percent'));
      const description = cleanText(get('description'), 2000);
      const categoryText = cleanText(get('category'), 80);
      const imageUrl = cleanText(get('image_url'), 500);
      const sku = cleanText(get('sku'), 60) || null;
      if (name.length < 3) errors.push('name কমপক্ষে ৩ অক্ষর হতে হবে');
      if (!Number.isFinite(price) || price <= 0 || price > 1000000)
        errors.push('price ০-এর বেশি এবং সর্বোচ্চ ১০,০০,০০০ হতে হবে');
      if (!Number.isFinite(stockRaw) || !Number.isInteger(stockRaw) ||
          stockRaw < 0 || stockRaw > 100000)
        errors.push('stock ০–১,০০,০০০-এর মধ্যে পূর্ণসংখ্যা হতে হবে');
      if (!Number.isFinite(commissionPercent) || commissionPercent <= 0 ||
          commissionPercent > 50)
        errors.push('commission_percent ০-এর বেশি এবং সর্বোচ্চ ৫০ হতে হবে');
      if (sku && !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,59}$/.test(sku))
        errors.push('sku-তে শুধু English letter, number, dot, dash, underscore বা slash চলবে');
      let category = null;
      if (categoryText) {
        category = categoryByKey.get(categoryText.toLowerCase()) || null;
        if (!category) errors.push(`category "${categoryText}" পাওয়া যায়নি — template-এর category slug ব্যবহার করুন`);
      }
      let image = null;
      if (imageUrl) {
        let ok = false;
        try { ok = new URL(imageUrl).protocol === 'https:'; } catch {}
        if (!ok) errors.push('image_url শুধু https:// link হতে পারবে');
        else {
          image = imageUrl;
          warnings.push('বাইরের https ছবি hotlink হতে পারে — link বন্ধ হলে ছবি দেখা যাবে না। Import-এর পর নিজের আসল ছবি upload করা নিরাপদ।');
        }
      } else warnings.push('ছবি নেই — product hidden/draft থাকবে; আসল ছবি upload করলে publish করা যাবে।');
      if (stockRaw === 0) warnings.push('Stock ০ — product দেখা গেলেও order করা যাবে না।');
      if (hasCashbackPromise(name, description))
        errors.push('Cashback এখন বন্ধ — product name/description-এ cashback-এর প্রতিশ্রুতি লেখা যাবে না');
      const skuKey = sku ? sku.toLowerCase() : null;
      const namePriceKey = name && Number.isFinite(price)
        ? `${normName(name)}|${money(price)}` : null;
      let duplicate = false;
      if (skuKey && (existingSku.has(skuKey) || seenSku.has(skuKey))) {
        duplicate = true; errors.push('Duplicate SKU — এই shop-এ আগেই আছে বা CSV-তে দুইবার আছে');
      }
      if (namePriceKey && (existingNamePrice.has(namePriceKey) || seenNamePrice.has(namePriceKey))) {
        duplicate = true; errors.push('Duplicate product — একই name + price আগেই আছে বা CSV-তে দুইবার আছে');
      }
      if (skuKey) seenSku.add(skuKey);
      if (namePriceKey) seenNamePrice.add(namePriceKey);
      const commission = Number.isFinite(price) && Number.isFinite(commissionPercent)
        ? money(price * commissionPercent / 100) : 0;
      const status = duplicate ? 'duplicate' : errors.length ? 'error' : 'valid';
      return { row_number: index + 2, status, errors, warnings,
        product: { name, price: Number.isFinite(price) ? money(price) : null,
          stock: Number.isFinite(stockRaw) ? stockRaw : null,
          commission_percent: Number.isFinite(commissionPercent) ? commissionPercent : null,
          commission, reseller_gets: money(commission * 0.7),
          ribhlife_gets: money(commission * 0.3),
          description, category: categoryText || null,
          category_id: category?.id || null,
          image_url: image, sku,
          publish_status: image ? 'active' : 'hidden' } };
    });
    const summary = { total: rows.length,
      valid: rows.filter(r => r.status === 'valid').length,
      errors: rows.filter(r => r.status === 'error').length,
      duplicates: rows.filter(r => r.status === 'duplicate').length,
      hidden_without_photo: rows.filter(r => r.status === 'valid' &&
        r.product.publish_status === 'hidden').length,
      active_with_https_image: rows.filter(r => r.status === 'valid' &&
        r.product.publish_status === 'active').length };
    return { rows, summary,
      limits: { max_rows: 500, max_file_kb: 512, max_commission_percent: 50 },
      note_bn: 'Preview-তে valid row-গুলোই import হবে। Error/duplicate row skip করে report দেওয়া হবে — চুপচাপ বাদ যাবে না।' };
  };
  app.get('/api/shop-owner/products/import-template', requireUser, (req, res) => {
    if (!requireShopOwner(req, res)) return;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition',
      'attachment; filename="ribhlife-product-import-template.csv"');
    res.send(CSV_TEMPLATE);
  });
  app.post('/api/shop-owner/products/import/preview', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const result = analyzeCsvImport(shop, req.body?.csv_text);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json(result);
  });
  app.post('/api/shop-owner/products/import', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const result = analyzeCsvImport(shop, req.body?.csv_text);
    if (result.error) return res.status(400).json({ error: result.error });
    const valid = result.rows.filter(r => r.status === 'valid');
    const imported = [];
    try {
      db.transaction(() => {
        for (const row of valid) {
          const p = row.product;
          let slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '').slice(0, 60);
          if (slug.length < 3) slug = 'shop-product';
          slug += '-' + crypto.randomBytes(3).toString('hex');
          const info = db.prepare(`INSERT INTO products
            (slug,product_type,name_en,name_bn,desc_en,desc_bn,category_id,images,
             price,stock,status,shop_id,owner_user_id,owner_commission,sku,import_category)
            VALUES(?,'direct',?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
            slug, p.name, p.name, p.description, p.description, p.category_id,
            JSON.stringify(p.image_url ? [p.image_url] : []), p.price, p.stock,
            p.publish_status, shop.id, req.user.id, p.commission, p.sku,
            p.category);
          imported.push({ row_number: row.row_number,
            product_id: Number(info.lastInsertRowid), slug, name: p.name,
            status: p.publish_status, sku: p.sku });
        }
      })();
    } catch (e) {
      console.error('CSV import failed', shop.id, e.message);
      return res.status(409).json({
        error: 'Import মাঝপথে আটকে গেছে — কোনো product আংশিকভাবে যোগ হয়নি। Preview আবার দেখে চেষ্টা করুন।' });
    }
    audit(req.user.id, 'shop.products.csv_import', 'reseller_shop', shop.id,
      { imported: imported.length, errors: result.summary.errors,
        duplicates: result.summary.duplicates,
        hidden_without_photo: result.summary.hidden_without_photo });
    res.status(201).json({ ok: true, imported,
      summary: { ...result.summary, imported: imported.length },
      rows: result.rows,
      note_bn: 'ছবি ছাড়া product hidden আছে। আসল ছবি upload করে publish করুন। https ছবি hotlink ঝুঁকি থাকতে পারে।' });
  });

  /* ==================================================================
     FREE USEFUL FIVE (Huzaif 2026-12-21)
     1 advanced commission rules  2 smart matching
     3 basic fraud alerts  4 statement PDFs  5 PWA (client)
     Builder defaults: rule priority 1–100, name 80 chars, set/add
     percent 0–50, fixed bonus Tk 1–100,000, total cap 50% of basket;
     match score 0–100 (category 40 + history 20 + tier 10 + quality
     20 + activity 10); statement range max 366 days. */
  const parseRuleInput = (shop, body, existing = null) => {
    const name = cleanText(body?.name ?? existing?.name, 80);
    if (name.length < 2) return { error: 'Rule-এর নাম দিন' };
    if (hasCashbackPromise(name))
      return { error: 'Cashback এখন বন্ধ — rule-এর নামে cashback লেখা যাবে না' };
    const priority = Math.floor(num(body?.priority ?? existing?.priority ?? 10));
    if (priority < 1 || priority > 100)
      return { error: 'Priority ১ থেকে ১০০-এর মধ্যে দিন (বেশি priority আগে জিতবে)' };
    const startsAt = body?.starts_at === undefined ? (existing?.starts_at || null)
      : validDateOnly(body.starts_at);
    const endsAt = body?.ends_at === undefined ? (existing?.ends_at || null)
      : validDateOnly(body.ends_at);
    if (startsAt === undefined || endsAt === undefined)
      return { error: 'তারিখ ঠিক নেই' };
    if (startsAt && endsAt && endsAt < startsAt)
      return { error: 'শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না' };
    const conditionType = String(body?.condition_type ?? existing?.condition_type ?? '');
    if (!RULE_CONDITIONS.includes(conditionType))
      return { error: 'Condition ঠিক করে বাছুন' };
    let conditionValue = cleanText(
      body?.condition_value ?? existing?.condition_value, 80) || null;
    if (conditionType === 'category' && !conditionValue)
      return { error: 'Category-এর নাম লিখুন' };
    if (conditionType === 'product') {
      const pid = Math.floor(num(conditionValue));
      const p = db.prepare(`SELECT id FROM products WHERE id=? AND shop_id=?
        AND owner_user_id=?`).get(pid, shop.id, shop.owner_user_id);
      if (!p) return { error: 'নিজের shop-এর product বাছুন' };
      conditionValue = String(pid);
    }
    if (conditionType === 'min_basket') {
      const v = money(num(conditionValue));
      if (v <= 0 || v > 10000000) return { error: 'Minimum basket ঠিক করে দিন' };
      conditionValue = String(v);
    }
    if (conditionType === 'coupon') {
      conditionValue = String(conditionValue || '').toUpperCase();
      if (!/^[A-Z0-9_-]{2,40}$/.test(conditionValue))
        return { error: 'Coupon/voucher code ঠিক করে লিখুন' };
    }
    if (conditionType === 'reseller') {
      const rid = Math.floor(num(conditionValue));
      if (!db.prepare(`SELECT 1 FROM reseller_shop_joins WHERE shop_id=?
        AND user_id=? AND status='approved'`).get(shop.id, rid))
        return { error: 'আপনার program-এ joined publisher বাছুন' };
      conditionValue = String(rid);
    }
    if (conditionType === 'tier') {
      const tiers = db.prepare('SELECT name FROM program_tiers').all().map(t => t.name);
      if (!tiers.includes(conditionValue)) return { error: 'Tier ঠিক করে বাছুন' };
    }
    if (conditionType === 'new_customer') conditionValue = null;
    const actionType = String(body?.action_type ?? existing?.action_type ?? '');
    if (!RULE_ACTIONS.includes(actionType)) return { error: 'Action ঠিক করে বাছুন' };
    const actionValue = money(num(body?.action_value ?? existing?.action_value));
    if (actionType === 'fixed_bonus') {
      if (actionValue < 1 || actionValue > 100000)
        return { error: 'Fixed bonus ৳১ থেকে ৳১,০০,০০০-এর মধ্যে দিন' };
    } else if (actionValue < 0 || actionValue > COMMISSION_CAP_PCT)
      return { error: `Percent ০ থেকে ${COMMISSION_CAP_PCT}-এর মধ্যে দিন` };
    const status = body?.status === undefined ? (existing?.status || 'active')
      : (['active', 'disabled'].includes(body.status) ? body.status : null);
    if (!status) return { error: 'Status ঠিক নেই' };
    return { name, priority, startsAt, endsAt, conditionType,
      conditionValue, actionType, actionValue, status };
  };
  app.get('/api/shop-owner/commission-rules', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const rules = db.prepare('SELECT * FROM commission_rules WHERE shop_id=? ORDER BY priority DESC,id DESC')
      .all(shop.id).map(ruleView);
    const products = db.prepare(`SELECT id,name_bn,price,owner_commission,import_category
      FROM products WHERE shop_id=? AND owner_user_id=? ORDER BY id DESC LIMIT 300`)
      .all(shop.id, shop.owner_user_id);
    const categories = [...new Set(products.map(p => p.import_category).filter(Boolean))];
    res.json({ rules, products, categories,
      joined_resellers: joinedResellers(shop.id),
      tiers: db.prepare('SELECT name FROM program_tiers ORDER BY min_sales_30d').all().map(t => t.name),
      cap_pct: COMMISSION_CAP_PCT,
      note_bn: 'একটা order-এ সবচেয়ে বেশি priority-র একটাই rule কাজ করবে (stack হবে না)। মোট commission basket-এর ৫০%-এর বেশি হবে না। Publisher-এর ভাগ tier অনুযায়ী (70/75/80%) — বাকিটা RibhLife-এর।' });
  });
  app.post('/api/shop-owner/commission-rules', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const input = parseRuleInput(shop, req.body);
    if (input.error) return res.status(400).json({ error: input.error });
    const info = db.prepare(`INSERT INTO commission_rules
      (shop_id,owner_user_id,name,priority,starts_at,ends_at,condition_type,
       condition_value,action_type,action_value,status)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(shop.id, req.user.id, input.name,
      input.priority, input.startsAt, input.endsAt, input.conditionType,
      input.conditionValue, input.actionType, input.actionValue, input.status);
    const rule = db.prepare('SELECT * FROM commission_rules WHERE id=?')
      .get(Number(info.lastInsertRowid));
    audit(req.user.id, 'shop.commission_rule.create', 'commission_rule', rule.id,
      { shop_id: shop.id, name: rule.name });
    res.status(201).json({ ok: true, rule: ruleView(rule) });
  });
  app.put('/api/shop-owner/commission-rules/:id', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const existing = db.prepare('SELECT * FROM commission_rules WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!existing) return res.status(404).json({ error: 'Rule পাওয়া যায়নি' });
    if (existing.admin_disabled)
      return res.status(403).json({ error: 'Admin এই rule বন্ধ করেছে — admin-এর সঙ্গে যোগাযোগ করুন' });
    const input = parseRuleInput(shop, req.body, existing);
    if (input.error) return res.status(400).json({ error: input.error });
    db.prepare(`UPDATE commission_rules SET name=?,priority=?,starts_at=?,ends_at=?,
      condition_type=?,condition_value=?,action_type=?,action_value=?,status=?,updated_at=?
      WHERE id=?`).run(input.name, input.priority, input.startsAt, input.endsAt,
      input.conditionType, input.conditionValue, input.actionType,
      input.actionValue, input.status, nowISO(), existing.id);
    audit(req.user.id, 'shop.commission_rule.update', 'commission_rule', existing.id,
      { shop_id: shop.id });
    res.json({ ok: true, rule: ruleView(
      db.prepare('SELECT * FROM commission_rules WHERE id=?').get(existing.id)) });
  });
  app.post('/api/shop-owner/commission-rules/:id/status', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const existing = db.prepare('SELECT * FROM commission_rules WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!existing) return res.status(404).json({ error: 'Rule পাওয়া যায়নি' });
    const status = req.body?.status === 'active' ? 'active' : 'disabled';
    if (status === 'active' && existing.admin_disabled)
      return res.status(403).json({ error: 'Admin এই rule বন্ধ করেছে — নিজে চালু করা যাবে না' });
    db.prepare('UPDATE commission_rules SET status=?,updated_at=? WHERE id=?')
      .run(status, nowISO(), existing.id);
    audit(req.user.id, 'shop.commission_rule.' + status, 'commission_rule', existing.id, {});
    res.json({ ok: true, rule: ruleView(
      db.prepare('SELECT * FROM commission_rules WHERE id=?').get(existing.id)) });
  });

  /* Smart matching: transparent score from real data only.
     Category 40 + delivered history 20 + tier 10 + quality 20 +
     recent activity 10 = 100. New publishers get no history/quality
     points and are labelled new. */
  const shopCategorySet = shopId => {
    const set = new Set();
    db.prepare(`SELECT DISTINCT import_category FROM products
      WHERE shop_id=? AND import_category IS NOT NULL AND import_category<>''`)
      .all(shopId).forEach(r => set.add(String(r.import_category).toLowerCase()));
    db.prepare(`SELECT DISTINCT c.slug,c.name_en,c.name_bn FROM products p
      JOIN categories c ON c.id=p.category_id WHERE p.shop_id=?`).all(shopId)
      .forEach(c => [c.slug, c.name_en, c.name_bn]
        .forEach(v => v && set.add(String(v).toLowerCase())));
    return set;
  };
  const matchScoreForPublisher = (pub, stats, shopCats) => {
    const reasons = [];
    const declared = (pub.categories || []).map(c => String(c).toLowerCase());
    const overlap = declared.filter(c => shopCats.has(c));
    let score = 0;
    if (overlap.length) {
      score += Math.min(40, overlap.length * 20);
      reasons.push(`আপনার shop-এর category মিলেছে: ${overlap.slice(0, 3).join(', ')}`);
    } else if (declared.length)
      reasons.push('ঘোষণা করা category আপনার shop-এর সঙ্গে সরাসরি মেলেনি');
    const delivered = stats.delivered_count || 0;
    if (delivered > 0) {
      score += delivered >= 200 ? 20 : delivered >= 50 ? 16
        : delivered >= 10 ? 12 : 8;
      reasons.push(`আগে delivered order আছে (${pub.delivered_sales_range} range)`);
    }
    score += pub.tier === 'Gold' ? 10 : pub.tier === 'Silver' ? 7 : 3;
    reasons.push(`${pub.tier} tier`);
    const finished = delivered + (stats.bad_count || 0);
    const isNew = finished === 0 && (stats.total_orders || 0) === 0;
    if (finished >= 5) {
      const okRate = delivered / finished;
      score += Math.round(okRate * 20);
      reasons.push(`Delivered হার ${Math.round(okRate * 100)}% (return/cancel কম হলে বেশি)`);
    } else if (!isNew)
      reasons.push('Order history এখনো কম — quality score দেওয়া হয়নি');
    const last = stats.last_activity ? new Date(stats.last_activity.replace(' ', 'T') + 'Z') : null;
    if (last && !isNaN(last)) {
      const days = (Date.now() - last.getTime()) / 86400000;
      if (days <= 7) { score += 10; reasons.push('শেষ ৭ দিনে active'); }
      else if (days <= 30) { score += 6; reasons.push('শেষ ৩০ দিনে active'); }
      else if (days <= 90) { score += 3; reasons.push('শেষ ৯০ দিনে active'); }
    }
    if (isNew) reasons.push('নতুন publisher — score শুধু ঘোষণা করা category থেকে');
    return { match_score: Math.min(100, score), match_reasons: reasons,
      is_new_reseller: isNew };
  };

  /* Fraud alerts admin API (admin only; support excluded). */
  const fraudAlertView = r => ({ id: r.id, alert_type: r.alert_type,
    severity: r.severity, shop_id: r.shop_id, shop_name: r.shop_name || null,
    reseller_id: r.reseller_id, reseller_name: r.reseller_name || null,
    order_id: r.order_id, order_code: r.order_code || null,
    reason_bn: r.reason_bn,
    details: (() => { try { return JSON.parse(r.details || 'null'); } catch { return null; } })(),
    occurrences: r.occurrences, status: r.status,
    admin_note: r.admin_note || null, created_at: r.created_at,
    updated_at: r.updated_at });
  const fraudAlertSelect = `SELECT f.*,s.name shop_name,u.full_name reseller_name,
      o.code order_code FROM fraud_alerts f
    LEFT JOIN reseller_shops s ON s.id=f.shop_id
    LEFT JOIN users u ON u.id=f.reseller_id
    LEFT JOIN reseller_orders o ON o.id=f.order_id`;
  app.get('/api/admin/fraud-alerts', requireAdmin, (req, res) => {
    const status = ['open', 'reviewed', 'dismissed'].includes(req.query.status)
      ? req.query.status : null;
    const severity = ['low', 'medium', 'high'].includes(req.query.severity)
      ? req.query.severity : null;
    const rows = db.prepare(`${fraudAlertSelect}
      WHERE (? IS NULL OR f.status=?) AND (? IS NULL OR f.severity=?)
      ORDER BY CASE f.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
        f.id DESC LIMIT 200`).all(status, status, severity, severity);
    const counts = db.prepare(`SELECT
      SUM(CASE WHEN status='open' THEN 1 ELSE 0 END) open_count,
      SUM(CASE WHEN status='open' AND severity='high' THEN 1 ELSE 0 END) open_high
      FROM fraud_alerts`).get();
    res.json({ alerts: rows.map(fraudAlertView),
      counts: { open: counts.open_count || 0, open_high: counts.open_high || 0 },
      note_bn: 'Alert মানে শুধু যাচাই করার সংকেত — system নিজে থেকে কাউকে suspend/cancel করে না। সিদ্ধান্ত admin-এর।' });
  });
  app.post('/api/admin/fraud-alerts/:id/status', requireAdmin, (req, res) => {
    const status = ['open', 'reviewed', 'dismissed'].includes(req.body?.status)
      ? req.body.status : null;
    if (!status) return res.status(400).json({ error: 'Status ঠিক নেই' });
    const note = cleanText(req.body?.note, 500) || null;
    const info = db.prepare(`UPDATE fraud_alerts SET status=?,admin_note=?,
      reviewed_by=?,reviewed_at=?,updated_at=? WHERE id=?`)
      .run(status, note, req.user.id, nowISO(), nowISO(), num(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Alert পাওয়া যায়নি' });
    audit(req.user.id, 'fraud_alert.' + status, 'fraud_alert', num(req.params.id), {});
    res.json({ ok: true, status });
  });

  /* Statement PDFs: real PDF download, reconciled to the ledgers.
     English labels (Bangla font embedding impractical); amounts "Tk".
     No customer phone/address, buy cost or supplier anywhere. */
  const fmtTk = v => 'Tk ' + money(v).toLocaleString('en-US',
    { minimumFractionDigits: Number.isInteger(money(v)) ? 0 : 2,
      maximumFractionDigits: 2 });
  const parseStatementRange = req => {
    const month = String(req.query.month || '');
    let from, to;
    if (/^\d{4}-\d{2}$/.test(month)) {
      const [yy, mm] = month.split('-').map(Number);
      if (mm < 1 || mm > 12) return null;
      from = `${month}-01`;
      to = new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
    } else {
      from = validDateOnly(req.query.from);
      to = validDateOnly(req.query.to);
      if (from === undefined || to === undefined) return null;
      if (!from || !to) {
        const now = new Date(Date.now() + 6 * 3600000);
        from = now.toISOString().slice(0, 8) + '01';
        to = now.toISOString().slice(0, 10);
      }
    }
    if (to < from) return null;
    if ((new Date(to) - new Date(from)) / 86400000 > 366) return null;
    return { from, to };
  };
  const sendPdf = (res, filename, buf) => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(buf);
  };
  const brandStatementPdf = (shop, range) => {
    const entries = db.prepare(`SELECT l.*,o.code order_code,
        o.commission_rule_name FROM brand_wallet_ledger l
      LEFT JOIN reseller_orders o ON o.id=l.order_id
      WHERE l.shop_id=? AND date(l.created_at) BETWEEN ? AND ?
      ORDER BY l.id`).all(shop.id, range.from, range.to);
    const prior = db.prepare(`SELECT balance_after FROM brand_wallet_ledger
      WHERE shop_id=? AND date(created_at)<? ORDER BY id DESC LIMIT 1`)
      .get(shop.id, range.from);
    const opening = prior ? money(prior.balance_after)
      : entries.length ? money(entries[0].balance_after - entries[0].amount) : 0;
    const sumType = types => money(entries
      .filter(e => types.includes(e.entry_type))
      .reduce((a, e) => a + e.amount, 0));
    const topups = sumType(['deposit_credit']);
    const deducted = money(-sumType(['commission_deduct']));
    const refunds = sumType(['commission_refund']);
    const adjustments = sumType(['admin_adjust']);
    const closing = entries.length
      ? money(entries[entries.length - 1].balance_after) : opening;
    const labels = { deposit_credit: 'Deposit top-up approved',
      commission_deduct: 'Commission validated (deducted)',
      commission_refund: 'Commission refund (return/cancel)',
      admin_adjust: 'Admin adjustment' };
    const number = `RL-BRAND-${shop.id}-${range.from}-${range.to}`;
    return { number, opening, closing, topups, deducted, refunds,
      pdf: buildStatementPdf({
        title: 'Brand Statement', subtitle: number,
        meta: [['Shop', pdfText(shop.name, 'Shop #' + shop.id)],
          ['Period', `${range.from} to ${range.to}`],
          ['Statement no', number]],
        summary: [['Opening deposit balance', fmtTk(opening)],
          ['Deposit top-ups approved', fmtTk(topups)],
          ['Commission validated / deducted', fmtTk(-deducted)],
          ['Refunds / reversals', fmtTk(refunds)],
          ['Admin adjustments', fmtTk(adjustments)],
          ['Closing deposit balance', fmtTk(closing)],
          ['Current deposit balance', fmtTk(shop.deposit_balance || 0)]],
        columns: [{ label: 'Date', x: 42, width: 72 },
          { label: 'Entry', x: 118, width: 245 },
          { label: 'Amount', x: 367, width: 88, align: 'right' },
          { label: 'Balance', x: 459, width: 94, align: 'right' }],
        rows: entries.map(e => [String(e.created_at).slice(0, 10),
          (labels[e.entry_type] || e.entry_type) +
            (e.order_code ? ` - ${e.order_code}` : '') +
            (e.commission_rule_name
              ? ` - rule: ${pdfText(e.commission_rule_name, 'rule')}` : '') +
            (e.note && e.entry_type !== 'deposit_credit'
              ? ` - ${pdfText(e.note)}` : ''),
          fmtTk(e.amount), fmtTk(e.balance_after)]),
        footerNote: 'Reconciled to the RibhLife brand wallet ledger. ' +
          'Commission validates only after delivery, the 7-day hold and ' +
          'deposit cover. Generated by ribhlife.com.' }) };
  };
  const resellerStatementPdf = (userId, range) => {
    const user = db.prepare('SELECT full_name FROM users WHERE id=?').get(userId);
    const prof = db.prepare('SELECT display_name,code FROM reseller_profiles WHERE user_id=?')
      .get(userId);
    const balanceTypes = ['commission_release', 'commission_reversal',
      'override_release', 'override_reversal', 'referral_bonus', 'shop_referral_bonus', 'payout'];
    const opening = money(db.prepare(`SELECT COALESCE(SUM(amount),0) s
      FROM reseller_ledger WHERE reseller_id=? AND date(created_at)<?
      AND entry_type IN (${balanceTypes.map(() => '?').join(',')})`)
      .get(userId, range.from, ...balanceTypes).s);
    const entries = db.prepare(`SELECT l.*,o.code order_code,
        o.commission_rule_name FROM reseller_ledger l
      LEFT JOIN reseller_orders o ON o.id=l.order_id
      WHERE l.reseller_id=? AND date(l.created_at) BETWEEN ? AND ?
      AND l.entry_type IN (${balanceTypes.map(() => '?').join(',')})
      ORDER BY l.id`).all(userId, range.from, range.to, ...balanceTypes);
    const validated = money(entries.filter(e => e.entry_type !== 'payout')
      .reduce((a, e) => a + e.amount, 0));
    const paidOut = money(-entries.filter(e => e.entry_type === 'payout')
      .reduce((a, e) => a + e.amount, 0));
    const closing = money(opening + validated - paidOut);
    const requested = db.prepare(`SELECT COUNT(*) c,COALESCE(SUM(amount),0) s
      FROM reseller_payout_requests WHERE reseller_id=?
      AND date(created_at) BETWEEN ? AND ? AND status IN ('pending','approved')`)
      .get(userId, range.from, range.to);
    const earn = earnings(userId);
    const labels = { commission_release: 'Commission validated',
      commission_reversal: 'Commission reversal (return/cancel)',
      override_release: 'Team override validated',
      override_reversal: 'Team override reversal',
      referral_bonus: 'Publisher referral bonus',
      shop_referral_bonus: 'Shop referral bonus', payout: 'Payout paid' };
    const number = `RL-RESELLER-${userId}-${range.from}-${range.to}`;
    let running = opening;
    const rows = entries.map(e => {
      running = money(running + e.amount);
      return [String(e.created_at).slice(0, 10),
        (labels[e.entry_type] || e.entry_type) +
          (e.order_code ? ` - ${e.order_code}` : '') +
          (e.commission_rule_name
            ? ` - rule: ${pdfText(e.commission_rule_name, 'rule')}` : ''),
        fmtTk(e.amount), fmtTk(running)];
    });
    return { number, opening, closing, validated, paidOut,
      pdf: buildStatementPdf({
        title: 'Publisher Statement', subtitle: number,
        meta: [['Publisher', pdfText(prof?.display_name || user?.full_name,
            'Publisher #' + userId) + (prof?.code ? ` (${prof.code})` : '')],
          ['Period', `${range.from} to ${range.to}`],
          ['Statement no', number]],
        summary: [['Opening payable balance', fmtTk(opening)],
          ['Validated earnings in period', fmtTk(validated)],
          ['Payouts paid in period', fmtTk(-paidOut)],
          ['Closing payable balance', fmtTk(closing)],
          ['Payout requested (pending/approved)',
            `${requested.c} x ${fmtTk(requested.s)}`],
          ['Current pending (not yet delivered)', fmtTk(earn.pending)],
          ['Current hold (delivered, 7-day period)', fmtTk(earn.hold)],
          ['Current payable now', fmtTk(earn.payable)]],
        columns: [{ label: 'Date', x: 42, width: 72 },
          { label: 'Entry', x: 118, width: 245 },
          { label: 'Amount', x: 367, width: 88, align: 'right' },
          { label: 'Balance', x: 459, width: 94, align: 'right' }],
        rows,
        footerNote: 'Reconciled to the RibhLife publisher ledger. Pending ' +
          'and hold amounts are the current snapshot, not period totals. ' +
          'Generated by ribhlife.com.' }) };
  };
  app.get('/api/shop-owner/statement.pdf', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res); if (!shop) return;
    const range = parseStatementRange(req);
    if (!range) return res.status(400).json({
      error: 'তারিখ ঠিক নেই — সর্বোচ্চ ৩৬৬ দিনের range দিন' });
    const stmt = brandStatementPdf(shop, range);
    audit(req.user.id, 'shop.statement.download', 'reseller_shop', shop.id,
      { from: range.from, to: range.to });
    sendPdf(res, stmt.number + '.pdf', stmt.pdf);
  });
  app.get('/api/reseller/statement.pdf', requireUser, (req, res) => {
    if (!requireActiveReseller(req, res)) return;
    const range = parseStatementRange(req);
    if (!range) return res.status(400).json({
      error: 'তারিখ ঠিক নেই — সর্বোচ্চ ৩৬৬ দিনের range দিন' });
    const stmt = resellerStatementPdf(req.user.id, range);
    audit(req.user.id, 'reseller.statement.download', 'user', req.user.id,
      { from: range.from, to: range.to });
    sendPdf(res, stmt.number + '.pdf', stmt.pdf);
  });
  app.get('/api/admin/statements/shop/:id.pdf', requireAdmin, (req, res) => {
    const shop = db.prepare("SELECT * FROM reseller_shops WHERE id=? AND type='external'")
      .get(num(req.params.id));
    if (!shop) return res.status(404).json({ error: 'External shop পাওয়া যায়নি' });
    const range = parseStatementRange(req);
    if (!range) return res.status(400).json({ error: 'তারিখ ঠিক নেই' });
    const stmt = brandStatementPdf(shop, range);
    audit(req.user.id, 'admin.shop.statement.download', 'reseller_shop', shop.id,
      { from: range.from, to: range.to });
    sendPdf(res, stmt.number + '.pdf', stmt.pdf);
  });
  app.get('/api/admin/statements/reseller/:id.pdf', requireAdmin, (req, res) => {
    const target = db.prepare('SELECT user_id FROM reseller_profiles WHERE user_id=?')
      .get(num(req.params.id));
    if (!target) return res.status(404).json({ error: 'Publisher পাওয়া যায়নি' });
    const range = parseStatementRange(req);
    if (!range) return res.status(400).json({ error: 'তারিখ ঠিক নেই' });
    const stmt = resellerStatementPdf(target.user_id, range);
    audit(req.user.id, 'admin.reseller.statement.download', 'user', target.user_id,
      { from: range.from, to: range.to });
    sendPdf(res, stmt.number + '.pdf', stmt.pdf);
  });

  /* ---------- Admin oversight (admin only; support excluded) ---------- */
  app.get('/api/admin/network-tools', requireAdmin, (_req, res) => {
    expireInvites();
    const creatives = db.prepare(`${creativeSelect}
      ORDER BY c.id DESC LIMIT 100`).all().map(r => creativeView(r));
    const messages = db.prepare(`${messageSelect.replace('FROM brand_messages m',
      `, (SELECT COUNT(*) FROM brand_message_recipients r
          WHERE r.message_id=m.id AND r.read_at IS NOT NULL) read_count
        FROM brand_messages m`)}
      ORDER BY m.id DESC LIMIT 100`).all().map(messageView);
    const invites = db.prepare(`SELECT i.id,i.shop_id,i.reseller_id,i.message,
        i.status,i.expires_at,i.created_at,i.decided_at,s.name shop_name,
        COALESCE(NULLIF(rp.display_name,''),u.full_name) reseller_name
      FROM program_invites i JOIN reseller_shops s ON s.id=i.shop_id
      JOIN users u ON u.id=i.reseller_id
      LEFT JOIN reseller_profiles rp ON rp.user_id=i.reseller_id
      ORDER BY i.id DESC LIMIT 100`).all();
    const queries = db.prepare(`${queryOrderSelect}
      ORDER BY q.id DESC LIMIT 100`).all().map(r => queryView(r, true));
    const commissionRules = db.prepare(`SELECT r.*,s.name shop_name
      FROM commission_rules r JOIN reseller_shops s ON s.id=r.shop_id
      ORDER BY r.id DESC LIMIT 100`).all().map(ruleView);
    const fraudAlerts = db.prepare(`${fraudAlertSelect}
      WHERE f.status='open'
      ORDER BY CASE f.severity WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
        f.id DESC LIMIT 100`).all().map(fraudAlertView);
    const statementShops = db.prepare(`SELECT id,name FROM reseller_shops
      WHERE type='external' ORDER BY name COLLATE NOCASE LIMIT 200`).all();
    const statementResellers = db.prepare(`SELECT rp.user_id id,
        COALESCE(NULLIF(rp.display_name,''),u.full_name) name
      FROM reseller_profiles rp JOIN users u ON u.id=rp.user_id
      ORDER BY name COLLATE NOCASE LIMIT 300`).all();
    res.json({ creatives, messages, invites, queries,
      commission_rules: commissionRules, fraud_alerts: fraudAlerts,
      statement_shops: statementShops, statement_resellers: statementResellers,
      counts: { creatives: creatives.length, messages: messages.length,
        invites: invites.length, open_queries:
          queries.filter(q => q.status !== 'resolved').length,
        commission_rules: commissionRules.length,
        open_fraud_alerts: fraudAlerts.length } });
  });
  app.post('/api/admin/network-tools/commission-rules/:id/disable', requireAdmin, (req, res) => {
    const disabled = req.body?.disabled !== false;
    const reason = cleanText(req.body?.reason, 300);
    if (disabled && reason.length < 3)
      return res.status(400).json({ error: 'Rule বন্ধ করার কারণ লিখুন' });
    const info = db.prepare(`UPDATE commission_rules
      SET admin_disabled=?,admin_disable_reason=?,updated_at=? WHERE id=?`)
      .run(disabled ? 1 : 0, disabled ? reason : null, nowISO(), num(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Rule পাওয়া যায়নি' });
    audit(req.user.id, 'admin.commission_rule.' + (disabled ? 'disable' : 'enable'),
      'commission_rule', num(req.params.id), { reason: reason || null });
    res.json({ ok: true, admin_disabled: disabled });
  });
  app.post('/api/admin/network-tools/creatives/:id/hide', requireAdmin, (req, res) => {
    const hidden = req.body?.hidden !== false;
    const reason = cleanText(req.body?.reason, 300);
    if (hidden && reason.length < 3)
      return res.status(400).json({ error: 'Creative লুকানোর কারণ লিখুন' });
    const info = db.prepare(`UPDATE brand_creatives
      SET admin_hidden=?,admin_hide_reason=?,updated_at=? WHERE id=?`)
      .run(hidden ? 1 : 0, hidden ? reason : null, nowISO(), num(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Creative পাওয়া যায়নি' });
    const row = db.prepare('SELECT owner_user_id,title FROM brand_creatives WHERE id=?')
      .get(num(req.params.id));
    if (row?.owner_user_id) {
      try { notify(row.owner_user_id, 'Creative admin review',
        'Creative admin review',
        hidden ? `"${row.title}" creative লুকানো হয়েছে: ${reason}`
          : `"${row.title}" creative আবার দেখানো যাবে।`,
        hidden ? `"${row.title}" creative লুকানো হয়েছে: ${reason}`
          : `"${row.title}" creative আবার দেখানো যাবে।`, '/shop-owner'); } catch {}
    }
    audit(req.user.id, 'admin.creative.' + (hidden ? 'hide' : 'unhide'),
      'brand_creative', num(req.params.id), { reason: reason || null });
    res.json({ ok: true, admin_hidden: hidden });
  });
  app.post('/api/admin/network-tools/messages/:id/hide', requireAdmin, (req, res) => {
    const hidden = req.body?.hidden !== false;
    const reason = cleanText(req.body?.reason, 300);
    if (hidden && reason.length < 3)
      return res.status(400).json({ error: 'Message লুকানোর কারণ লিখুন' });
    const info = db.prepare(`UPDATE brand_messages SET status=?,
      admin_hide_reason=? WHERE id=?`)
      .run(hidden ? 'hidden' : 'active', hidden ? reason : null,
        num(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Message পাওয়া যায়নি' });
    audit(req.user.id, 'admin.brand_message.' + (hidden ? 'hide' : 'unhide'),
      'brand_message', num(req.params.id), { reason: reason || null });
    res.json({ ok: true, status: hidden ? 'hidden' : 'active' });
  });


  /* ==================================================================
     FEATURED HOMEPAGE SLOTS (Huzaif 2026-12-21: "Featured slot system
     বানাও, এখন free রাখো")
     - Homepage shows max 4 active slots above জনপ্রিয় পণ্য, each card
       labelled Featured; popular products + shops stay below.
     - Approved external owner requests own shop OR one own product;
       admin approves manually (start/end/position), rejects with
       reason, ends early, or features an internal shop/product.
     - Hard cap 4 overlapping on any day; one pending/active slot
       per shop; eligibility re-checked on every read, so stock-out /
       hidden product / deactivated shop auto-hides immediately and
       frees capacity. Expiry is a date check, no cron.
     - FREE now: fee fields are stored for a future paid mode only.
       Charging is NOT implemented — no payment collection, no
       deposit deduction, no extra commission anywhere in this build.
     - Measurement is anonymous aggregate (hashed visitor, deduped
       per visitor/slot/day); reports carry no customer data.
     ================================================================== */
  const FEAT_MAX_ACTIVE = 4;
  const FEAT_DEFAULT_DAYS = 7;
  const FEAT_MAX_DAYS = 30;
  const todayDhaka = () =>
    new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const addDays = (dateStr, n) => {
    const d = new Date(dateStr + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const featuredSettings = () => {
    let s = {};
    try {
      const row = db.prepare("SELECT value FROM settings WHERE key='featured_slots'").get();
      if (row) s = JSON.parse(row.value) || {};
    } catch {}
    return { fee_mode: 'free', charging_enabled: false,
      fee_amount: money(s.fee_amount || 0),
      extra_commission_pct: Math.min(50, Math.max(0, num(s.extra_commission_pct))),
      max_active: FEAT_MAX_ACTIVE, default_days: FEAT_DEFAULT_DAYS,
      max_days: FEAT_MAX_DAYS,
      note_bn: 'এখন Free, কোনো fee কাটা হবে না। Fee চালু করার system এখনো বানানো হয়নি — এই setting শুধু ভবিষ্যতের জন্য রাখা।' };
  };
  const shopInStockCount = shop => {
    if ((shop.type || 'internal') === 'external')
      return db.prepare(`SELECT COUNT(*) c FROM products WHERE shop_id=?
        AND status='active' AND stock>0 AND price>0
        AND images IS NOT NULL AND images NOT IN ('','[]')`).get(shop.id).c;
    const cats = JSON.parse(shop.category_slugs || '[]');
    if (!cats.length) return 0;
    return db.prepare(`SELECT COUNT(*) c FROM products p
      JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' AND p.stock>0
      AND p.price>0 AND p.images IS NOT NULL AND p.images NOT IN ('','[]')
      AND c.slug IN (${cats.map(() => '?').join(',')})`).get(...cats).c;
  };
  const productBelongsToShop = (p, shop) => {
    if ((shop.type || 'internal') === 'external') return p.shop_id === shop.id;
    const cat = p.category_id
      ? db.prepare('SELECT slug FROM categories WHERE id=?').get(p.category_id) : null;
    return !!cat && JSON.parse(shop.category_slugs || '[]').includes(cat.slug);
  };
  /* Server-side eligibility, checked at request, approval and on
     every read (auto-hide). Returns { ok } or { ok:false, reason }. */
  const featuredEligibility = (shop, targetType, productId) => {
    if (!shop || !shop.active)
      return { ok: false, reason: 'Shop বন্ধ (deactivated) আছে' };
    if (targetType === 'product') {
      const p = db.prepare('SELECT * FROM products WHERE id=?').get(num(productId));
      if (!p) return { ok: false, reason: 'Product পাওয়া যায়নি' };
      if (!productBelongsToShop(p, shop))
        return { ok: false, reason: 'এই product এই shop-এর নয়' };
      if (p.status !== 'active')
        return { ok: false, reason: 'Product লুকানো/বন্ধ আছে' };
      if ((p.stock ?? 0) <= 0)
        return { ok: false, reason: 'Product-এর stock শেষ' };
      if (!firstImage(p.images))
        return { ok: false, reason: 'Product-এর আসল ছবি নেই' };
      if (!(p.price > 0))
        return { ok: false, reason: 'Product-এর দাম ঠিক নেই' };
      return { ok: true, product: p };
    }
    if (shopInStockCount(shop) < 1)
      return { ok: false, reason: 'Shop-এ stock-সহ active product নেই' };
    return { ok: true };
  };
  const slotDisplayStatus = s => {
    const today = todayDhaka();
    if (s.status !== 'approved') return s.status; // pending/rejected/cancelled/ended
    if (s.auto_hidden_at) return 'auto_hidden';
    if (today < s.starts_on) return 'approved'; // scheduled
    if (today > s.ends_on) return 'expired';
    return 'active';
  };
  const slotReport = slotId => {
    const ev = db.prepare(`SELECT
      SUM(CASE WHEN event_type='impression' THEN 1 ELSE 0 END) impressions,
      SUM(CASE WHEN event_type='click' THEN 1 ELSE 0 END) clicks
      FROM featured_events WHERE slot_id=?`).get(slotId);
    const ord = db.prepare(`SELECT COUNT(*) orders,
      SUM(CASE WHEN o.status='delivered' OR ro.status='delivered' THEN 1 ELSE 0 END) delivered
      FROM featured_order_attributions a
      LEFT JOIN orders o ON a.order_type='direct' AND o.id=a.order_id
      LEFT JOIN reseller_orders ro ON a.order_type='reseller' AND ro.id=a.order_id
      WHERE a.slot_id=?`).get(slotId);
    return { impressions: ev.impressions || 0, clicks: ev.clicks || 0,
      orders: ord.orders || 0, delivered: ord.delivered || 0 };
  };
  const slotView = (s, withReport = true) => {
    const shop = db.prepare('SELECT id,slug,name,niche_bn,icon,logo_url,type,active FROM reseller_shops WHERE id=?')
      .get(s.shop_id);
    const product = s.product_id
      ? db.prepare('SELECT id,slug,name_en,name_bn,images,price,old_price,stock,status FROM products WHERE id=?')
          .get(s.product_id) : null;
    return { id: s.id, shop_id: s.shop_id,
      shop: shop ? { id: shop.id, slug: shop.slug, name: shop.name,
        niche_bn: shop.niche_bn, icon: shop.icon, logo_url: shop.logo_url,
        type: shop.type || 'internal', active: !!shop.active } : null,
      target_type: s.target_type, product_id: s.product_id || null,
      product: product ? { id: product.id, slug: product.slug,
        name_en: product.name_en, name_bn: product.name_bn,
        image: firstImage(product.images), price: product.price,
        old_price: product.old_price, stock: product.stock,
        status: product.status } : null,
      status: s.status, display_status: slotDisplayStatus(s),
      starts_on: s.starts_on, ends_on: s.ends_on,
      duration_days: s.duration_days, position: s.position,
      fee_mode: 'free', fee_amount: 0, extra_commission_pct: 0,
      requested_by: s.requested_by, reject_reason: s.reject_reason || null,
      auto_hide_reason: s.auto_hide_reason || null,
      created_at: s.created_at, decided_at: s.decided_at,
      ...(withReport ? { report: slotReport(s.id) } : {}) };
  };
  /* Lazy maintenance on every featured read: expiry notification
     (once) + auto-hide when eligibility is lost (once, permanent —
     owner renews with a new request; capacity frees immediately). */
  const refreshFeaturedSlots = () => {
    try {
      const today = todayDhaka();
      const approved = db.prepare(
        "SELECT * FROM featured_slots WHERE status='approved'").all();
      for (const s of approved) {
        if (!s.auto_hidden_at && s.ends_on >= today) {
          const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(s.shop_id);
          const el = featuredEligibility(shop, s.target_type, s.product_id);
          if (!el.ok) {
            db.prepare(`UPDATE featured_slots SET auto_hidden_at=?,auto_hide_reason=?,
              updated_at=? WHERE id=? AND auto_hidden_at IS NULL`)
              .run(nowISO(), el.reason, nowISO(), s.id);
            const label = s.target_type === 'product' ? 'Featured product' : 'Featured shop';
            if (s.owner_user_id) try { notify(s.owner_user_id,
              'Featured slot hidden', 'Featured slot লুকানো হয়েছে',
              `${label} homepage থেকে লুকানো হয়েছে: ${el.reason}। ঠিক করে নতুন request করুন — এখন Free, কোনো fee কাটা হয়নি।`,
              `${label} homepage থেকে লুকানো হয়েছে: ${el.reason}। ঠিক করে নতুন request করুন — এখন Free, কোনো fee কাটা হয়নি।`,
              '/shop-owner'); } catch {}
            notifyAdminsLocal('Featured slot auto-hidden',
              `${shop?.name || 'Shop'} #${s.id}: ${el.reason} — slot লুকানো হয়েছে, জায়গা খালি হয়েছে।`,
              '/admin/network-tools');
            audit(null, 'featured.auto_hide', 'featured_slot', s.id, { reason: el.reason });
            continue;
          }
        }
        if (s.ends_on < today && !s.expired_notified_at && !s.auto_hidden_at) {
          db.prepare('UPDATE featured_slots SET expired_notified_at=?,updated_at=? WHERE id=?')
            .run(nowISO(), nowISO(), s.id);
          if (s.owner_user_id) try { notify(s.owner_user_id,
            'Featured slot expired', 'Featured slot-এর মেয়াদ শেষ',
            `আপনার Featured slot (${s.starts_on} — ${s.ends_on}) শেষ হয়েছে। আবার চাইলে নতুন request করুন — এখন Free, কোনো fee কাটা হবে না।`,
            `আপনার Featured slot (${s.starts_on} — ${s.ends_on}) শেষ হয়েছে। আবার চাইলে নতুন request করুন — এখন Free, কোনো fee কাটা হবে না।`,
            '/shop-owner'); } catch {}
        }
      }
    } catch (e) { console.error('featured refresh failed', e.message); }
  };
  const activeFeaturedSlots = () => {
    refreshFeaturedSlots();
    const today = todayDhaka();
    return db.prepare(`SELECT * FROM featured_slots
      WHERE status='approved' AND auto_hidden_at IS NULL
      AND starts_on<=? AND ends_on>=?
      ORDER BY position ASC, id ASC LIMIT ?`).all(today, today, FEAT_MAX_ACTIVE)
      .filter(s => {
        const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(s.shop_id);
        return featuredEligibility(shop, s.target_type, s.product_id).ok;
      });
  };
  /* Cached id sets for catalog/program badges (10s; homepage and all
     featured endpoints always read fresh). */
  let featSetCache = { at: 0, productIds: new Set(), shopIds: new Set() };
  const featuredSets = () => {
    if (Date.now() - featSetCache.at > 10000) {
      const slots = activeFeaturedSlots();
      featSetCache = { at: Date.now(),
        productIds: new Set(slots.filter(s => s.target_type === 'product')
          .map(s => s.product_id)),
        shopIds: new Set(slots.map(s => s.shop_id)) };
    }
    return featSetCache;
  };
  const shopHasOpenSlot = (shopId, excludeId = 0) => !!db.prepare(
    `SELECT id FROM featured_slots WHERE shop_id=? AND id<>?
     AND (status='pending' OR (status='approved' AND auto_hidden_at IS NULL
       AND ends_on>=?)) LIMIT 1`).get(shopId, excludeId, todayDhaka());
  /* Highest number of approved slots live on any single day of the
     range — the hard cap is per-day overlap, not range overlap. */
  const maxOverlap = (starts, ends, excludeId = 0) => {
    const rows = db.prepare(`SELECT starts_on,ends_on FROM featured_slots
      WHERE status='approved' AND auto_hidden_at IS NULL AND id<>?
      AND starts_on<=? AND ends_on>=?`).all(excludeId, ends, starts);
    let max = 0;
    for (let d = starts; d <= ends; d = addDays(d, 1)) {
      const c = rows.filter(r => r.starts_on <= d && r.ends_on >= d).length;
      if (c > max) max = c;
    }
    return max;
  };
  const parseFeaturedRange = (body, fallbackStart) => {
    const today = todayDhaka();
    const parsedStart = validDateOnly(body?.starts_on);
    if (parsedStart === undefined) return { error: 'শুরুর তারিখ ঠিক নেই' };
    const starts = parsedStart || fallbackStart || today;
    let duration = Math.floor(num(body?.duration_days, FEAT_DEFAULT_DAYS));
    if (!body?.duration_days && body?.ends_on) {
      const ends0 = validDateOnly(body.ends_on);
      if (ends0 === undefined || ends0 < starts)
        return { error: 'শেষ তারিখ ঠিক নেই' };
      duration = Math.round((Date.parse(ends0) - Date.parse(starts)) / 86400000) + 1;
    }
    if (duration < 1 || duration > FEAT_MAX_DAYS)
      return { error: `মেয়াদ ১–${FEAT_MAX_DAYS} দিনের মধ্যে রাখুন (default ${FEAT_DEFAULT_DAYS} দিন)` };
    return { starts, ends: addDays(starts, duration - 1), duration };
  };

  /* Customer card product: public view minus cashback fields
     (cashback OFF — no cashback wording on customer surfaces). */
  const featuredCardProduct = product => {
    const view = publicProduct(product,
      { category: product.cat_slug
        ? { slug: product.cat_slug, name_en: product.cat_name_en,
            name_bn: product.cat_name_bn } : null });
    delete view.cashback;
    delete view.cashback_eligible;
    delete view.affiliate_cashback_pct;
    view.featured = true;
    return view;
  };
  /* ---------- public: homepage Featured section ---------- */
  app.get('/api/featured', (_req, res) => {
    const slots = activeFeaturedSlots();
    res.json({ featured: slots.map(s => {
      const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(s.shop_id);
      const product = s.target_type === 'product'
        ? db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en,
            c.name_bn AS cat_name_bn FROM products p
            LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=?`).get(s.product_id)
        : null;
      return { slot_id: s.id, label: 'Featured', target_type: s.target_type,
        position: s.position,
        href: product ? `/product/${product.slug}` : `/shop/${shop.slug}`,
        shop: { id: shop.id, slug: shop.slug, name: shop.name,
          niche_bn: shop.niche_bn, icon: shop.icon, logo_url: shop.logo_url,
          type: shop.type || 'internal' },
        product: product ? featuredCardProduct(product) : null };
    }) });
  });
  /* Impression/click measurement: anonymous, hashed, deduped per
     visitor+slot+day, bots excluded, rate-limited per IP. A click
     also sets the rl_feat marker cookie (7 days) so a later order
     can be attributed without touching publisher attribution. */
  const featEventHits = new Map();
  app.post('/api/featured/events', (req, res) => {
    const ua = String(req.headers['user-agent'] || '');
    if (/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless/i.test(ua))
      return res.json({ ok: true, counted: 0 });
    const ipKey = hashKey(String(req.ip || req.socket?.remoteAddress || ''));
    const now = Date.now();
    const hits = (featEventHits.get(ipKey) || []).filter(t => now - t < 60000);
    if (hits.length >= 60)
      return res.status(429).json({ error: 'একটু পরে আবার চেষ্টা করুন' });
    hits.push(now); featEventHits.set(ipKey, hits);
    const type = req.body?.type === 'click' ? 'click' : 'impression';
    const ids = (Array.isArray(req.body?.slot_ids) ? req.body.slot_ids
      : [req.body?.slot_id]).map(v => Math.floor(num(v))).filter(v => v > 0)
      .slice(0, FEAT_MAX_ACTIVE);
    if (!ids.length) return res.status(400).json({ error: 'slot_id লাগবে' });
    const visitor = hashKey(String(req.body?.visitor_id || '').slice(0, 80)
      || (String(req.ip || '') + '|' + ua));
    const activeIds = new Set(activeFeaturedSlots().map(s => s.id));
    let counted = 0;
    for (const id of ids) {
      if (!activeIds.has(id)) continue;
      const info = db.prepare(`INSERT OR IGNORE INTO featured_events
        (slot_id,event_type,visitor_hash,event_date) VALUES(?,?,?,?)`)
        .run(id, type, visitor, todayDhaka());
      counted += info.changes;
    }
    if (type === 'click' && activeIds.has(ids[0])) {
      const secure = req.secure
        || String(req.headers['x-forwarded-proto'] || '') === 'https';
      res.setHeader('Set-Cookie',
        `rl_feat=${ids[0]}; Path=/; SameSite=Lax; Max-Age=${7 * 86400}${secure ? '; Secure' : ''}`);
    }
    res.json({ ok: true, counted });
  });

  /* ---------- external shop owner ---------- */
  app.get('/api/shop-owner/featured', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    refreshFeaturedSlots();
    const slots = db.prepare(
      'SELECT * FROM featured_slots WHERE shop_id=? ORDER BY id DESC LIMIT 50')
      .all(shop.id).map(s => slotView(s));
    res.json({ slots, settings: featuredSettings(),
      free_note_bn: 'এখন Free, কোনো fee কাটা হবে না।',
      can_request: !shopHasOpenSlot(shop.id) });
  });
  app.post('/api/shop-owner/featured', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    refreshFeaturedSlots();
    if (shopHasOpenSlot(shop.id))
      return res.status(409).json({ error: 'আপনার shop-এর একটা Featured request/slot ইতিমধ্যে চলছে — একসঙ্গে একটাই থাকতে পারে। শেষ বা cancel হলে আবার request করুন।' });
    const targetType = req.body?.target_type === 'product' ? 'product' : 'shop';
    const productId = targetType === 'product' ? Math.floor(num(req.body?.product_id)) : null;
    if (targetType === 'product' && !productId)
      return res.status(400).json({ error: 'কোন product Featured হবে বেছে নিন' });
    const el = featuredEligibility(shop, targetType, productId);
    if (!el.ok) return res.status(400).json({ error: el.reason });
    const range = parseFeaturedRange(req.body || {});
    if (range.error) return res.status(400).json({ error: range.error });
    const today = todayDhaka();
    if (range.starts < today || range.starts > addDays(today, 60))
      return res.status(400).json({ error: 'শুরুর তারিখ আজ থেকে আগামী ৬০ দিনের মধ্যে রাখুন' });
    const info = db.prepare(`INSERT INTO featured_slots(shop_id,owner_user_id,
      target_type,product_id,status,starts_on,ends_on,duration_days,position,
      fee_mode,fee_amount,extra_commission_pct,requested_by)
      VALUES(?,?,?,?,'pending',?,?,?,50,'free',0,0,'owner')`)
      .run(shop.id, req.user.id, targetType, productId,
        range.starts, range.ends, range.duration);
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=?')
      .get(Number(info.lastInsertRowid));
    audit(req.user.id, 'featured.request', 'featured_slot', slot.id,
      { shop_id: shop.id, target_type: targetType, product_id: productId });
    notifyAdminsLocal('নতুন Featured request',
      `${shop.name}: ${targetType === 'product' ? 'product' : 'shop'} Featured চায় (${range.starts} — ${range.ends})। এখন Free।`,
      '/admin/network-tools');
    res.status(201).json({ ok: true, slot: slotView(slot),
      note_bn: 'Request পাঠানো হয়েছে। Admin approve করলেই homepage-এ Featured দেখাবে। এখন Free, কোনো fee কাটা হবে না।' });
  });
  app.post('/api/shop-owner/featured/:id/cancel', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!slot) return res.status(404).json({ error: 'Featured slot পাওয়া যায়নি' });
    if (!['pending', 'approved'].includes(slot.status)
      || slotDisplayStatus(slot) === 'expired')
      return res.status(400).json({ error: 'এই slot এখন cancel করা যাবে না' });
    db.prepare("UPDATE featured_slots SET status='cancelled',updated_at=? WHERE id=?")
      .run(nowISO(), slot.id);
    audit(req.user.id, 'featured.owner_cancel', 'featured_slot', slot.id, {});
    res.json({ ok: true, status: 'cancelled' });
  });

  /* ---------- admin (support role excluded: requireAdmin) ---------- */
  app.get('/api/admin/featured', requireAdmin, (_req, res) => {
    refreshFeaturedSlots();
    const slots = db.prepare(`SELECT * FROM featured_slots
      ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
      id DESC LIMIT 200`).all().map(s => slotView(s));
    const shops = db.prepare(`SELECT id,slug,name,type,active FROM reseller_shops
      ORDER BY type DESC, sort_order`).all()
      .map(s => ({ ...s, type: s.type || 'internal', active: !!s.active }));
    const today = todayDhaka();
    res.json({ slots, shops, settings: featuredSettings(),
      active_count: slots.filter(s => s.display_status === 'active').length,
      pending_count: slots.filter(s => s.display_status === 'pending').length,
      today });
  });
  app.get('/api/admin/featured/products', requireAdmin, (req, res) => {
    const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?')
      .get(num(req.query.shop_id));
    if (!shop) return res.status(404).json({ error: 'Shop পাওয়া যায়নি' });
    const q = String(req.query.q || '').trim();
    let rows;
    if ((shop.type || 'internal') === 'external') {
      rows = db.prepare(`SELECT id,slug,name_en,name_bn,images,price,stock
        FROM products WHERE shop_id=? AND status='active' AND stock>0 AND price>0
        ${q ? 'AND (name_bn LIKE ? OR name_en LIKE ?)' : ''}
        ORDER BY sold DESC, id DESC LIMIT 50`)
        .all(shop.id, ...(q ? [`%${q}%`, `%${q}%`] : []));
    } else {
      const cats = JSON.parse(shop.category_slugs || '[]');
      if (!cats.length) return res.json({ products: [] });
      rows = db.prepare(`SELECT p.id,p.slug,p.name_en,p.name_bn,p.images,p.price,p.stock
        FROM products p JOIN categories c ON c.id=p.category_id
        WHERE p.status='active' AND p.product_type='direct' AND p.stock>0 AND p.price>0
        AND c.slug IN (${cats.map(() => '?').join(',')})
        ${q ? 'AND (p.name_bn LIKE ? OR p.name_en LIKE ?)' : ''}
        ORDER BY p.sold DESC, p.id DESC LIMIT 50`)
        .all(...cats, ...(q ? [`%${q}%`, `%${q}%`] : []));
    }
    res.json({ products: rows.filter(p => firstImage(p.images)).map(p => ({
      id: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      image: firstImage(p.images), price: p.price, stock: p.stock })) });
  });
  const approveFeatured = (req, res, slot, body) => {
    refreshFeaturedSlots();
    const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(slot.shop_id);
    const el = featuredEligibility(shop, slot.target_type, slot.product_id);
    if (!el.ok) return res.status(400).json({ error: el.reason });
    if (shopHasOpenSlot(slot.shop_id, slot.id))
      return res.status(409).json({ error: 'এই shop-এর আরেকটা Featured slot ইতিমধ্যে চলছে — একসঙ্গে একটাই।' });
    const today = todayDhaka();
    const fallback = slot.starts_on < today ? today : slot.starts_on;
    const range = parseFeaturedRange(
      { ...body, duration_days: body?.duration_days || slot.duration_days }, fallback);
    if (range.error) return res.status(400).json({ error: range.error });
    if (range.starts < today)
      return res.status(400).json({ error: 'শুরুর তারিখ আজ বা তার পরে রাখুন' });
    if (maxOverlap(range.starts, range.ends, slot.id) >= FEAT_MAX_ACTIVE)
      return res.status(409).json({ error: `ওই সময়ে ইতিমধ্যে ${FEAT_MAX_ACTIVE}টা Featured slot ভরা — অন্য তারিখ বেছে নিন বা একটা শেষ হলে approve করুন।` });
    const position = Math.min(99, Math.max(1,
      Math.floor(num(body?.position, slot.position || 50))));
    const settings = featuredSettings();
    db.prepare(`UPDATE featured_slots SET status='approved',starts_on=?,ends_on=?,
      duration_days=?,position=?,fee_mode='free',fee_amount=0,
      extra_commission_pct=0,auto_hidden_at=NULL,auto_hide_reason=NULL,
      expired_notified_at=NULL,decided_by=?,decided_at=?,updated_at=?
      WHERE id=?`).run(range.starts, range.ends, range.duration, position,
      req.user.id, nowISO(), nowISO(), slot.id);
    audit(req.user.id, 'featured.approve', 'featured_slot', slot.id,
      { starts_on: range.starts, ends_on: range.ends, position,
        fee_mode: settings.fee_mode });
    if (slot.owner_user_id) try { notify(slot.owner_user_id,
      'Featured approved', 'Featured approve হয়েছে',
      `আপনার Featured slot approve হয়েছে: ${range.starts} — ${range.ends}। Homepage-এ Featured লেবেলে দেখাবে। এখন Free, কোনো fee কাটা হবে না।`,
      `আপনার Featured slot approve হয়েছে: ${range.starts} — ${range.ends}। Homepage-এ Featured লেবেলে দেখাবে। এখন Free, কোনো fee কাটা হবে না।`,
      '/shop-owner'); } catch {}
    featSetCache.at = 0;
    return res.json({ ok: true, slot: slotView(
      db.prepare('SELECT * FROM featured_slots WHERE id=?').get(slot.id)) });
  };
  app.post('/api/admin/featured', requireAdmin, (req, res) => {
    const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?')
      .get(num(req.body?.shop_id));
    if (!shop) return res.status(404).json({ error: 'Shop পাওয়া যায়নি' });
    refreshFeaturedSlots();
    if (shopHasOpenSlot(shop.id))
      return res.status(409).json({ error: 'এই shop-এর একটা Featured request/slot ইতিমধ্যে চলছে — একসঙ্গে একটাই।' });
    const targetType = req.body?.target_type === 'product' ? 'product' : 'shop';
    const productId = targetType === 'product'
      ? Math.floor(num(req.body?.product_id)) : null;
    if (targetType === 'product' && !productId)
      return res.status(400).json({ error: 'Product বেছে নিন' });
    const el = featuredEligibility(shop, targetType, productId);
    if (!el.ok) return res.status(400).json({ error: el.reason });
    const range = parseFeaturedRange(req.body || {});
    if (range.error) return res.status(400).json({ error: range.error });
    if (range.starts < todayDhaka())
      return res.status(400).json({ error: 'শুরুর তারিখ আজ বা তার পরে রাখুন' });
    if (maxOverlap(range.starts, range.ends) >= FEAT_MAX_ACTIVE)
      return res.status(409).json({ error: `ওই সময়ে ইতিমধ্যে ${FEAT_MAX_ACTIVE}টা Featured slot ভরা — অন্য তারিখ বেছে নিন।` });
    const info = db.prepare(`INSERT INTO featured_slots(shop_id,owner_user_id,
      target_type,product_id,status,starts_on,ends_on,duration_days,position,
      fee_mode,fee_amount,extra_commission_pct,requested_by)
      VALUES(?,?,?,?,'pending',?,?,?,50,'free',0,0,'admin')`)
      .run(shop.id, shop.owner_user_id || null, targetType, productId,
        range.starts, range.ends, range.duration);
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=?')
      .get(Number(info.lastInsertRowid));
    audit(req.user.id, 'featured.admin_create', 'featured_slot', slot.id,
      { shop_id: shop.id, target_type: targetType, product_id: productId });
    return approveFeatured(req, res, slot, req.body || {});
  });
  app.post('/api/admin/featured/:id/approve', requireAdmin, (req, res) => {
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=?')
      .get(num(req.params.id));
    if (!slot) return res.status(404).json({ error: 'Featured slot পাওয়া যায়নি' });
    if (slot.status !== 'pending')
      return res.status(400).json({ error: 'শুধু pending request approve করা যাবে' });
    return approveFeatured(req, res, slot, req.body || {});
  });
  app.post('/api/admin/featured/:id/reject', requireAdmin, (req, res) => {
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=?')
      .get(num(req.params.id));
    if (!slot) return res.status(404).json({ error: 'Featured slot পাওয়া যায়নি' });
    if (slot.status !== 'pending')
      return res.status(400).json({ error: 'শুধু pending request reject করা যাবে' });
    const reason = cleanText(req.body?.reason, 300);
    if (reason.length < 3)
      return res.status(400).json({ error: 'Reject-এর কারণ লিখুন — owner এই কারণ দেখতে পাবে' });
    db.prepare(`UPDATE featured_slots SET status='rejected',reject_reason=?,
      decided_by=?,decided_at=?,updated_at=? WHERE id=?`)
      .run(reason, req.user.id, nowISO(), nowISO(), slot.id);
    audit(req.user.id, 'featured.reject', 'featured_slot', slot.id, { reason });
    if (slot.owner_user_id) try { notify(slot.owner_user_id,
      'Featured request rejected', 'Featured request reject হয়েছে',
      `কারণ: ${reason}। ঠিক করে আবার request করতে পারবেন — এখন Free।`,
      `কারণ: ${reason}। ঠিক করে আবার request করতে পারবেন — এখন Free।`,
      '/shop-owner'); } catch {}
    res.json({ ok: true, status: 'rejected' });
  });
  app.post('/api/admin/featured/:id/end', requireAdmin, (req, res) => {
    const slot = db.prepare('SELECT * FROM featured_slots WHERE id=?')
      .get(num(req.params.id));
    if (!slot) return res.status(404).json({ error: 'Featured slot পাওয়া যায়নি' });
    if (!['pending', 'approved'].includes(slot.status))
      return res.status(400).json({ error: 'এই slot এখন শেষ করা যাবে না' });
    const next = slot.status === 'pending' ? 'cancelled' : 'ended';
    db.prepare('UPDATE featured_slots SET status=?,updated_at=? WHERE id=?')
      .run(next, nowISO(), slot.id);
    audit(req.user.id, 'featured.admin_end', 'featured_slot', slot.id, { next });
    if (slot.owner_user_id) try { notify(slot.owner_user_id,
      'Featured slot ended', 'Featured slot শেষ করা হয়েছে',
      'Admin আপনার Featured slot আগেই শেষ করেছেন। আবার চাইলে নতুন request করুন — এখন Free, কোনো fee কাটা হয়নি।',
      'Admin আপনার Featured slot আগেই শেষ করেছেন। আবার চাইলে নতুন request করুন — এখন Free, কোনো fee কাটা হয়নি।',
      '/shop-owner'); } catch {}
    featSetCache.at = 0;
    res.json({ ok: true, status: next });
  });
  /* Fee setting is visible for the future, but charging is disabled:
     fee_mode can only stay 'free' in this build. */
  app.put('/api/admin/featured/settings', requireAdmin, (req, res) => {
    if (req.body?.fee_mode && req.body.fee_mode !== 'free')
      return res.status(400).json({ error: 'Fee চালু করার system এখনো বানানো হয়নি — Featured এখন Free-ই থাকবে, কোনো fee কাটা হবে না।' });
    const feeAmount = Math.max(0, money(req.body?.fee_amount));
    const extraPct = Math.min(50, Math.max(0, num(req.body?.extra_commission_pct)));
    db.prepare(`INSERT INTO settings(key,value) VALUES('featured_slots',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`)
      .run(JSON.stringify({ fee_mode: 'free', fee_amount: feeAmount,
        extra_commission_pct: extraPct }));
    audit(req.user.id, 'featured.settings', 'settings', 'featured_slots',
      { fee_mode: 'free', fee_amount: feeAmount, extra_commission_pct: extraPct });
    res.json({ ok: true, settings: featuredSettings() });
  });

  /* ==================================================================
     PUBLISHER PLACEMENT MARKETPLACE (Huzaif 2026-12-21)
     Awin model: brand featured on the publisher's own place.
     Publisher offers placements; admin approves offers manually;
     brand requests booking; publisher accepts/declines. Storefront
     placement is automated (Featured card on /store/<slug> linking
     through the publisher's tracking link). Social placement needs
     a proof URL + brand/admin verification. FREE now — fee fields
     are future-only, charging NOT implemented, no deduction.
     No publisher phone/email is exposed to brands; audience counts
     are self-declared and labelled unverified. No fake views.
     ================================================================== */
  const PLACE_TYPES = ['storefront', 'facebook', 'tiktok', 'instagram', 'whatsapp'];
  const PLACE_LABELS = { storefront: 'RibhLife Storefront', facebook: 'Facebook post',
    tiktok: 'TikTok video/post', instagram: 'Instagram post/reel',
    whatsapp: 'WhatsApp channel/status' };
  const placementSettings = () => {
    let s = {};
    try {
      const row = db.prepare("SELECT value FROM settings WHERE key='placements'").get();
      if (row) s = JSON.parse(row.value) || {};
    } catch {}
    return { fee_mode: 'free', charging_enabled: false,
      future_ribhlife_cut_pct: Math.min(90, Math.max(0, num(s.future_ribhlife_cut_pct))),
      note_bn: 'এখন Free, কোনো fee কাটা হবে না। ভবিষ্যতে (এখনো বানানো হয়নি): verified placement-এর পর brand deposit থেকে publisher পাবে, RibhLife একটা অংশ রাখবে।' };
  };
  const offerView = (o, forBrand = false) => {
    const prof = profileOf(o.reseller_id);
    const user = db.prepare('SELECT full_name FROM users WHERE id=?').get(o.reseller_id);
    return { id: o.id, place_type: o.place_type,
      place_label: PLACE_LABELS[o.place_type] || o.place_type,
      title: o.title, description: o.description || null,
      categories: (() => { try { return JSON.parse(o.categories || '[]'); } catch { return []; } })(),
      audience_count: o.audience_count,
      audience_label: 'নিজে জানানো (unverified)',
      duration_days: o.duration_days,
      fee_amount: money(o.fee_amount), fee_mode: 'free',
      fee_label: 'এখন Free',
      status: o.status, reject_reason: o.reject_reason || null,
      /* Publisher identity: display name + code + storefront only.
         Phone/email never leave the server here. */
      publisher: { name: prof?.display_name || prof?.store_name || user?.full_name || 'Publisher',
        code: prof?.code || null, store_slug: prof?.store_slug || null,
        store_url: prof?.store_slug ? `/store/${prof.store_slug}` : null },
      ...(forBrand ? {} : { reseller_id: o.reseller_id }),
      created_at: o.created_at, updated_at: o.updated_at };
  };
  const bookingReport = bookingId => {
    const ev = db.prepare(`SELECT
      SUM(CASE WHEN event_type='impression' THEN 1 ELSE 0 END) impressions,
      SUM(CASE WHEN event_type='click' THEN 1 ELSE 0 END) clicks
      FROM placement_events WHERE booking_id=?`).get(bookingId);
    const ord = db.prepare(`SELECT COUNT(*) orders,
      SUM(CASE WHEN o.status='delivered' OR ro.status='delivered' THEN 1 ELSE 0 END) delivered
      FROM placement_order_attributions a
      LEFT JOIN orders o ON a.order_type='direct' AND o.id=a.order_id
      LEFT JOIN reseller_orders ro ON a.order_type='reseller' AND ro.id=a.order_id
      WHERE a.booking_id=?`).get(bookingId);
    return { impressions: ev.impressions || 0, clicks: ev.clicks || 0,
      orders: ord.orders || 0, delivered: ord.delivered || 0 };
  };
  const bookingView = (b, withReport = true) => {
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?').get(b.offer_id);
    const shop = db.prepare('SELECT id,slug,name,type FROM reseller_shops WHERE id=?').get(b.shop_id);
    const product = b.product_id
      ? db.prepare('SELECT id,slug,name_en,name_bn,images,price,old_price,stock,status FROM products WHERE id=?')
          .get(b.product_id) : null;
    const prof = profileOf(b.reseller_id);
    return { id: b.id, offer_id: b.offer_id,
      place_type: offer?.place_type || null,
      place_label: offer ? PLACE_LABELS[offer.place_type] : null,
      offer_title: offer?.title || null,
      publisher: { name: prof?.display_name || prof?.store_name || 'Publisher',
        code: prof?.code || null, store_slug: prof?.store_slug || null },
      shop: shop ? { id: shop.id, slug: shop.slug, name: shop.name } : null,
      target_type: b.target_type, product_id: b.product_id || null,
      product: product ? { id: product.id, slug: product.slug,
        name_en: product.name_en, name_bn: product.name_bn,
        image: firstImage(product.images), price: product.price,
        stock: product.stock, status: product.status } : null,
      creative_id: b.creative_id || null, message: b.message || null,
      starts_on: b.starts_on, ends_on: b.ends_on,
      duration_days: b.duration_days, status: b.status,
      decline_reason: b.decline_reason || null,
      proof_url: b.proof_url || null,
      proof_submitted_at: b.proof_submitted_at,
      verified_at: b.verified_at,
      auto_hide_reason: b.auto_hide_reason || null,
      fee_mode: 'free', agreed_fee: 0, fee_label: 'এখন Free',
      created_at: b.created_at,
      ...(withReport ? { report: bookingReport(b.id) } : {}) };
  };
  /* Lazy transitions: scheduled -> accepted when the day arrives;
     unfinished bookings expire after ends_on; storefront bookings
     auto-hide when the featured product/shop stops being eligible. */
  const refreshPlacements = () => {
    try {
      const today = todayDhaka();
      db.prepare(`UPDATE placement_bookings SET status='accepted',updated_at=?
        WHERE status='scheduled' AND starts_on<=? AND ends_on>=?`)
        .run(nowISO(), today, today);
      const expiring = db.prepare(`SELECT * FROM placement_bookings
        WHERE status IN ('requested','accepted','scheduled','posted')
        AND ends_on<?`).all(today);
      for (const b of expiring) {
        db.prepare("UPDATE placement_bookings SET status='expired',updated_at=? WHERE id=?")
          .run(nowISO(), b.id);
        try { notify(b.reseller_id, 'Placement expired', 'Placement-এর মেয়াদ শেষ',
          `Booking #${b.id} (${b.starts_on} — ${b.ends_on}) শেষ হয়েছে।`,
          `Booking #${b.id} (${b.starts_on} — ${b.ends_on}) শেষ হয়েছে।`,
          '/reseller?tab=network'); } catch {}
        if (b.owner_user_id) try { notify(b.owner_user_id,
          'Placement expired', 'Placement-এর মেয়াদ শেষ',
          `Booking #${b.id} (${b.starts_on} — ${b.ends_on}) শেষ হয়েছে। এখন Free ছিল, কোনো fee কাটা হয়নি।`,
          `Booking #${b.id} (${b.starts_on} — ${b.ends_on}) শেষ হয়েছে। এখন Free ছিল, কোনো fee কাটা হয়নি।`,
          '/shop-owner'); } catch {}
      }
      const live = db.prepare(`SELECT b.* FROM placement_bookings b
        JOIN placement_offers o ON o.id=b.offer_id
        WHERE o.place_type='storefront' AND b.status IN ('accepted','scheduled')
        AND b.auto_hidden_at IS NULL AND b.ends_on>=?`).all(today);
      for (const b of live) {
        const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(b.shop_id);
        const el = featuredEligibility(shop, b.target_type, b.product_id);
        if (!el.ok) {
          db.prepare(`UPDATE placement_bookings SET auto_hidden_at=?,auto_hide_reason=?,
            updated_at=? WHERE id=? AND auto_hidden_at IS NULL`)
            .run(nowISO(), el.reason, nowISO(), b.id);
          if (b.owner_user_id) try { notify(b.owner_user_id,
            'Storefront placement hidden', 'Storefront placement লুকানো হয়েছে',
            `Booking #${b.id}: ${el.reason} — card লুকানো হয়েছে।`,
            `Booking #${b.id}: ${el.reason} — card লুকানো হয়েছে।`, '/shop-owner'); } catch {}
          try { notify(b.reseller_id, 'Storefront placement hidden',
            'Storefront placement লুকানো হয়েছে',
            `Booking #${b.id}: ${el.reason} — card লুকানো হয়েছে।`,
            `Booking #${b.id}: ${el.reason} — card লুকানো হয়েছে।`,
            '/reseller?tab=network'); } catch {}
        }
      }
    } catch (e) { console.error('placement refresh failed', e.message); }
  };
  const bookingConflict = (offerId, starts, ends, excludeId = 0) => !!db.prepare(
    `SELECT id FROM placement_bookings WHERE offer_id=? AND id<>?
     AND status IN ('accepted','scheduled','posted')
     AND starts_on<=? AND ends_on>=? LIMIT 1`).get(offerId, excludeId, ends, starts);
  const cleanOfferInput = (body, prof) => {
    const placeType = PLACE_TYPES.includes(body?.place_type) ? body.place_type : null;
    if (!placeType) return { error: 'Placement-এর জায়গা বেছে নিন' };
    if (placeType === 'storefront' && !prof.store_slug)
      return { error: 'আগে নিজের storefront slug সেট করুন (Store Settings), তারপর storefront placement offer দিন' };
    const title = cleanText(body?.title, 120);
    if (title.length < 3) return { error: 'Offer-এর title দিন' };
    const description = cleanText(body?.description, 1000) || null;
    if (hasCashbackPromise(title, description))
      return { error: 'Cashback-এর প্রতিশ্রুতি লেখা যাবে না — cashback এখন বন্ধ' };
    if (hasContactLeak(title, description))
      return { error: 'Title/description-এ phone/email লেখা যাবে না' };
    const categories = (Array.isArray(body?.categories) ? body.categories
      : String(body?.categories || '').split(','))
      .map(c => cleanText(c, 40)).filter(Boolean).slice(0, 8);
    const audience = Math.min(100000000, Math.max(0, Math.floor(num(body?.audience_count))));
    const duration = Math.floor(num(body?.duration_days, FEAT_DEFAULT_DAYS));
    if (duration < 1 || duration > FEAT_MAX_DAYS)
      return { error: `মেয়াদ ১–${FEAT_MAX_DAYS} দিনের মধ্যে রাখুন` };
    const fee = Math.min(1000000, Math.max(0, money(body?.fee_amount)));
    return { placeType, title, description, categories, audience, duration, fee };
  };

  /* ---------- publisher (publisher) offers + incoming bookings ---------- */
  app.get('/api/reseller/placements', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    refreshPlacements();
    const offers = db.prepare(
      'SELECT * FROM placement_offers WHERE reseller_id=? ORDER BY id DESC LIMIT 100')
      .all(req.user.id).map(o => offerView(o));
    const bookings = db.prepare(
      'SELECT * FROM placement_bookings WHERE reseller_id=? ORDER BY id DESC LIMIT 100')
      .all(req.user.id).map(b => bookingView(b));
    res.json({ offers, bookings, settings: placementSettings(),
      store_slug: prof.store_slug || null, code: prof.code,
      free_note_bn: 'এখন Free, কোনো fee কাটা হবে না।',
      instruction_bn: 'Social post-এ নিজের tracking link/coupon আর সৎ disclosure (এটা প্রচার/affiliate post) অবশ্যই দেবেন। Fake views/follower কেনা যাবে না। Post-এর পর proof URL জমা দিলেই verified হবে — proof না দিলে verified হবে না।' });
  });
  app.post('/api/reseller/placements/offers', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const v = cleanOfferInput(req.body || {}, prof);
    if (v.error) return res.status(400).json({ error: v.error });
    if (v.placeType === 'storefront' && db.prepare(
      `SELECT id FROM placement_offers WHERE reseller_id=? AND place_type='storefront'
       AND status IN ('pending','approved','paused') LIMIT 1`).get(req.user.id))
      return res.status(409).json({ error: 'আপনার একটা storefront placement offer ইতিমধ্যে আছে — ওটাই edit/pause করুন।' });
    const info = db.prepare(`INSERT INTO placement_offers(reseller_id,place_type,
      title,description,categories,audience_count,duration_days,fee_amount,status)
      VALUES(?,?,?,?,?,?,?,?,'pending')`).run(req.user.id, v.placeType, v.title,
      v.description, JSON.stringify(v.categories), v.audience, v.duration, v.fee);
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?')
      .get(Number(info.lastInsertRowid));
    audit(req.user.id, 'placement.offer.create', 'placement_offer', offer.id,
      { place_type: v.placeType });
    notifyAdminsLocal('নতুন placement offer',
      `${prof.display_name || prof.code}: ${PLACE_LABELS[v.placeType]} — "${v.title}"। Approve করলে brand-রা booking চাইতে পারবে।`,
      '/admin/network-tools');
    res.status(201).json({ ok: true, offer: offerView(offer),
      note_bn: 'Offer পাঠানো হয়েছে। Admin approve করলেই brand-রা দেখতে পাবে। এখন Free।' });
  });
  app.put('/api/reseller/placements/offers/:id', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!offer) return res.status(404).json({ error: 'Offer পাওয়া যায়নি' });
    const v = cleanOfferInput({ ...req.body, place_type: offer.place_type }, prof);
    if (v.error) return res.status(400).json({ error: v.error });
    /* Editing an approved offer sends it back for manual approval. */
    db.prepare(`UPDATE placement_offers SET title=?,description=?,categories=?,
      audience_count=?,duration_days=?,fee_amount=?,status='pending',
      reject_reason=NULL,updated_at=? WHERE id=?`).run(v.title, v.description,
      JSON.stringify(v.categories), v.audience, v.duration, v.fee, nowISO(), offer.id);
    audit(req.user.id, 'placement.offer.update', 'placement_offer', offer.id, {});
    res.json({ ok: true, offer: offerView(
      db.prepare('SELECT * FROM placement_offers WHERE id=?').get(offer.id)),
      note_bn: 'Edit হয়েছে — আবার admin approval লাগবে।' });
  });
  app.post('/api/reseller/placements/offers/:id/pause', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!offer) return res.status(404).json({ error: 'Offer পাওয়া যায়নি' });
    const pause = req.body?.paused !== false;
    if (pause && offer.status !== 'approved')
      return res.status(400).json({ error: 'শুধু approved offer pause করা যাবে' });
    if (!pause && offer.status !== 'paused')
      return res.status(400).json({ error: 'Offer pause করা নেই' });
    db.prepare('UPDATE placement_offers SET status=?,updated_at=? WHERE id=?')
      .run(pause ? 'paused' : 'approved', nowISO(), offer.id);
    audit(req.user.id, 'placement.offer.' + (pause ? 'pause' : 'resume'),
      'placement_offer', offer.id, {});
    res.json({ ok: true, status: pause ? 'paused' : 'approved' });
  });
  app.post('/api/reseller/placements/bookings/:id/accept', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    refreshPlacements();
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    if (b.status !== 'requested')
      return res.status(400).json({ error: 'শুধু requested booking accept করা যাবে' });
    if (bookingConflict(b.offer_id, b.starts_on, b.ends_on, b.id))
      return res.status(409).json({ error: 'ওই তারিখে এই offer-এ আরেকটা booking চলছে — তারিখ বদলাতে brand-কে বলুন বা decline করুন।' });
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?').get(b.offer_id);
    if (offer.place_type === 'storefront') {
      const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(b.shop_id);
      const el = featuredEligibility(shop, b.target_type, b.product_id);
      if (!el.ok) return res.status(400).json({ error: el.reason });
    }
    const today = todayDhaka();
    const next = b.starts_on > today ? 'scheduled' : 'accepted';
    db.prepare('UPDATE placement_bookings SET status=?,updated_at=? WHERE id=?')
      .run(next, nowISO(), b.id);
    audit(req.user.id, 'placement.booking.accept', 'placement_booking', b.id, { next });
    if (b.owner_user_id) try { notify(b.owner_user_id,
      'Placement accepted', 'Placement accept হয়েছে',
      `Booking #${b.id} (${PLACE_LABELS[offer.place_type]}, ${b.starts_on} — ${b.ends_on}) accept হয়েছে। এখন Free, কোনো fee কাটা হবে না।`,
      `Booking #${b.id} (${PLACE_LABELS[offer.place_type]}, ${b.starts_on} — ${b.ends_on}) accept হয়েছে। এখন Free, কোনো fee কাটা হবে না।`,
      '/shop-owner'); } catch {}
    res.json({ ok: true, booking: bookingView(
      db.prepare('SELECT * FROM placement_bookings WHERE id=?').get(b.id)) });
  });
  app.post('/api/reseller/placements/bookings/:id/decline', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    if (b.status !== 'requested')
      return res.status(400).json({ error: 'শুধু requested booking decline করা যাবে' });
    const reason = cleanText(req.body?.reason, 300) || null;
    db.prepare(`UPDATE placement_bookings SET status='declined',decline_reason=?,
      updated_at=? WHERE id=?`).run(reason, nowISO(), b.id);
    audit(req.user.id, 'placement.booking.decline', 'placement_booking', b.id, { reason });
    if (b.owner_user_id) try { notify(b.owner_user_id,
      'Placement declined', 'Placement decline হয়েছে',
      `Booking #${b.id} decline হয়েছে${reason ? ': ' + reason : ''}। অন্য publisher-এর offer দেখুন।`,
      `Booking #${b.id} decline হয়েছে${reason ? ': ' + reason : ''}। অন্য publisher-এর offer দেখুন।`,
      '/shop-owner'); } catch {}
    res.json({ ok: true, status: 'declined' });
  });
  const PROOF_HOSTS = { facebook: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/i,
    tiktok: /(^|\.)tiktok\.com$/i, instagram: /(^|\.)instagram\.com$/i,
    whatsapp: /(^|\.)(whatsapp\.com|wa\.me)$/i };
  app.post('/api/reseller/placements/bookings/:id/proof', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    refreshPlacements();
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?').get(b.offer_id);
    if (offer.place_type === 'storefront')
      return res.status(400).json({ error: 'Storefront placement automatic — proof লাগে না' });
    if (!['accepted', 'scheduled'].includes(b.status))
      return res.status(400).json({ error: 'আগে booking accept হতে হবে, তারপর post করে proof দিন' });
    let url;
    try { url = new URL(String(req.body?.proof_url || '').trim()); } catch {
      return res.status(400).json({ error: 'সঠিক proof URL দিন' }); }
    if (url.protocol !== 'https:' || !PROOF_HOSTS[offer.place_type]?.test(url.hostname))
      return res.status(400).json({ error: `${PLACE_LABELS[offer.place_type]}-এর আসল post-এর https link দিন` });
    db.prepare(`UPDATE placement_bookings SET status='posted',proof_url=?,
      proof_submitted_at=?,updated_at=? WHERE id=?`)
      .run(url.href.slice(0, 500), nowISO(), nowISO(), b.id);
    audit(req.user.id, 'placement.booking.proof', 'placement_booking', b.id, {});
    if (b.owner_user_id) try { notify(b.owner_user_id,
      'Placement proof submitted', 'Placement proof জমা হয়েছে',
      `Booking #${b.id}-এর post proof এসেছে — দেখে verify করুন।`,
      `Booking #${b.id}-এর post proof এসেছে — দেখে verify করুন।`, '/shop-owner'); } catch {}
    notifyAdminsLocal('Placement proof জমা হয়েছে',
      `Booking #${b.id} (${PLACE_LABELS[offer.place_type]}) proof verify বাকি।`,
      '/admin/network-tools');
    res.json({ ok: true, booking: bookingView(
      db.prepare('SELECT * FROM placement_bookings WHERE id=?').get(b.id)) });
  });
  app.post('/api/reseller/placements/bookings/:id/cancel', requireUser, (req, res) => {
    const prof = requireActiveReseller(req, res);
    if (!prof) return;
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    if (!['accepted', 'scheduled'].includes(b.status))
      return res.status(400).json({ error: 'এই booking এখন cancel করা যাবে না' });
    db.prepare("UPDATE placement_bookings SET status='cancelled',updated_at=? WHERE id=?")
      .run(nowISO(), b.id);
    audit(req.user.id, 'placement.booking.reseller_cancel', 'placement_booking', b.id, {});
    if (b.owner_user_id) try { notify(b.owner_user_id,
      'Placement cancelled', 'Placement cancel হয়েছে',
      `Booking #${b.id} publisher cancel করেছেন। কোনো fee কাটা হয়নি।`,
      `Booking #${b.id} publisher cancel করেছেন। কোনো fee কাটা হয়নি।`, '/shop-owner'); } catch {}
    res.json({ ok: true, status: 'cancelled' });
  });

  /* ---------- brand owner: browse offers + book ---------- */
  app.get('/api/shop-owner/placements/offers', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    refreshPlacements();
    const type = PLACE_TYPES.includes(req.query.type) ? req.query.type : null;
    const category = String(req.query.category || '').trim().toLowerCase();
    let offers = db.prepare(`SELECT * FROM placement_offers
      WHERE status='approved' ${type ? 'AND place_type=?' : ''}
      ORDER BY id DESC LIMIT 200`).all(...(type ? [type] : []))
      .map(o => offerView(o, true));
    if (category) offers = offers.filter(o =>
      o.categories.some(c => c.toLowerCase().includes(category)));
    res.json({ offers, settings: placementSettings(),
      free_note_bn: 'এখন Free, কোনো fee কাটা হবে না। Audience সংখ্যা publisher-এর নিজে জানানো (unverified)।' });
  });
  app.get('/api/shop-owner/placements/bookings', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    refreshPlacements();
    const bookings = db.prepare(
      'SELECT * FROM placement_bookings WHERE shop_id=? ORDER BY id DESC LIMIT 100')
      .all(shop.id).map(b => bookingView(b));
    res.json({ bookings, settings: placementSettings(),
      free_note_bn: 'এখন Free, কোনো fee কাটা হবে না।' });
  });
  app.post('/api/shop-owner/placements/bookings', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    refreshPlacements();
    const offer = db.prepare("SELECT * FROM placement_offers WHERE id=? AND status='approved'")
      .get(num(req.body?.offer_id));
    if (!offer) return res.status(404).json({ error: 'Offer পাওয়া যায়নি বা approved নয়' });
    const prof = profileOf(offer.reseller_id);
    if (!prof || prof.status !== 'active')
      return res.status(400).json({ error: 'Publisher এখন active নেই' });
    if (offer.place_type === 'storefront' && !prof.store_slug)
      return res.status(400).json({ error: 'Publisher-এর storefront এখন নেই' });
    const targetType = req.body?.target_type === 'product' ? 'product' : 'shop';
    const productId = targetType === 'product'
      ? Math.floor(num(req.body?.product_id)) : null;
    if (targetType === 'product' && !productId)
      return res.status(400).json({ error: 'কোন product Featured হবে বেছে নিন' });
    const el = featuredEligibility(shop, targetType, productId);
    if (!el.ok) return res.status(400).json({ error: el.reason });
    let creativeId = Math.floor(num(req.body?.creative_id)) || null;
    if (creativeId && !db.prepare(
      'SELECT id FROM brand_creatives WHERE id=? AND shop_id=?').get(creativeId, shop.id))
      return res.status(400).json({ error: 'Creative আপনার shop-এর নয়' });
    const range = parseFeaturedRange(
      { starts_on: req.body?.starts_on,
        duration_days: req.body?.duration_days || offer.duration_days });
    if (range.error) return res.status(400).json({ error: range.error });
    const today = todayDhaka();
    if (range.starts < today || range.starts > addDays(today, 60))
      return res.status(400).json({ error: 'শুরুর তারিখ আজ থেকে আগামী ৬০ দিনের মধ্যে রাখুন' });
    const message = cleanText(req.body?.message, 500) || null;
    if (hasCashbackPromise(message))
      return res.status(400).json({ error: 'Cashback-এর প্রতিশ্রুতি লেখা যাবে না — cashback এখন বন্ধ' });
    if (hasContactLeak(message))
      return res.status(400).json({ error: 'Message-এ phone/email লেখা যাবে না' });
    if (db.prepare(`SELECT id FROM placement_bookings WHERE offer_id=? AND shop_id=?
      AND status IN ('requested','accepted','scheduled','posted')
      AND starts_on<=? AND ends_on>=? LIMIT 1`)
      .get(offer.id, shop.id, range.ends, range.starts))
      return res.status(409).json({ error: 'এই offer-এ আপনার একটা booking ইতিমধ্যে চলছে ওই তারিখে।' });
    if (bookingConflict(offer.id, range.starts, range.ends))
      return res.status(409).json({ error: 'ওই তারিখে এই offer-এ আরেকটা booking চলছে — অন্য তারিখ বেছে নিন।' });
    const settings = placementSettings();
    const info = db.prepare(`INSERT INTO placement_bookings(offer_id,reseller_id,
      shop_id,owner_user_id,target_type,product_id,creative_id,message,
      starts_on,ends_on,duration_days,status,fee_mode,agreed_fee,ribhlife_cut_pct)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,'requested','free',0,?)`)
      .run(offer.id, offer.reseller_id, shop.id, req.user.id, targetType,
        productId, creativeId, message, range.starts, range.ends,
        range.duration, settings.future_ribhlife_cut_pct);
    const booking = db.prepare('SELECT * FROM placement_bookings WHERE id=?')
      .get(Number(info.lastInsertRowid));
    audit(req.user.id, 'placement.booking.request', 'placement_booking', booking.id,
      { offer_id: offer.id, shop_id: shop.id });
    try { notify(offer.reseller_id, 'New placement request', 'নতুন placement request',
      `${shop.name} আপনার ${PLACE_LABELS[offer.place_type]} offer-এ booking চায় (${range.starts} — ${range.ends})। Accept/decline করুন। এখন Free।`,
      `${shop.name} আপনার ${PLACE_LABELS[offer.place_type]} offer-এ booking চায় (${range.starts} — ${range.ends})। Accept/decline করুন। এখন Free।`,
      '/reseller?tab=network'); } catch {}
    res.status(201).json({ ok: true, booking: bookingView(booking),
      note_bn: 'Booking request পাঠানো হয়েছে। Publisher accept করলেই placement শুরু হবে। এখন Free, কোনো fee কাটা হবে না।' });
  });
  app.post('/api/shop-owner/placements/bookings/:id/cancel', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    if (!['requested', 'accepted', 'scheduled'].includes(b.status))
      return res.status(400).json({ error: 'এই booking এখন cancel করা যাবে না' });
    db.prepare("UPDATE placement_bookings SET status='cancelled',updated_at=? WHERE id=?")
      .run(nowISO(), b.id);
    audit(req.user.id, 'placement.booking.brand_cancel', 'placement_booking', b.id, {});
    try { notify(b.reseller_id, 'Placement cancelled', 'Placement cancel হয়েছে',
      `Booking #${b.id} brand cancel করেছে।`, `Booking #${b.id} brand cancel করেছে।`,
      '/reseller?tab=network'); } catch {}
    res.json({ ok: true, status: 'cancelled' });
  });
  const verifyPlacement = (req, res, b) => {
    if (b.status !== 'posted')
      return res.status(400).json({ error: 'শুধু proof জমা হওয়া (posted) booking verify করা যাবে' });
    db.prepare(`UPDATE placement_bookings SET status='verified',verified_by=?,
      verified_at=?,updated_at=? WHERE id=?`).run(req.user.id, nowISO(), nowISO(), b.id);
    audit(req.user.id, 'placement.booking.verify', 'placement_booking', b.id, {});
    try { notify(b.reseller_id, 'Placement verified', 'Placement verified হয়েছে',
      `Booking #${b.id}-এর proof verified হয়েছে। এখন Free, কোনো fee কাটা হয়নি।`,
      `Booking #${b.id}-এর proof verified হয়েছে। এখন Free, কোনো fee কাটা হয়নি।`,
      '/reseller?tab=network'); } catch {}
    if (b.owner_user_id && b.owner_user_id !== req.user.id) try {
      notify(b.owner_user_id, 'Placement verified', 'Placement verified হয়েছে',
        `Booking #${b.id}-এর proof verified হয়েছে।`,
        `Booking #${b.id}-এর proof verified হয়েছে।`, '/shop-owner'); } catch {}
    return res.json({ ok: true, booking: bookingView(
      db.prepare('SELECT * FROM placement_bookings WHERE id=?').get(b.id)) });
  };
  app.post('/api/shop-owner/placements/bookings/:id/verify', requireUser, (req, res) => {
    const shop = requireShopOwner(req, res);
    if (!shop) return;
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=? AND shop_id=?')
      .get(num(req.params.id), shop.id);
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    return verifyPlacement(req, res, b);
  });

  /* ---------- public: storefront Featured cards + events ---------- */
  const activeStorefrontBookings = resellerId => {
    refreshPlacements();
    const today = todayDhaka();
    return db.prepare(`SELECT b.* FROM placement_bookings b
      JOIN placement_offers o ON o.id=b.offer_id
      WHERE o.place_type='storefront' AND b.reseller_id=?
      AND b.status IN ('accepted','scheduled') AND b.auto_hidden_at IS NULL
      AND b.starts_on<=? AND b.ends_on>=?
      ORDER BY b.id ASC LIMIT 4`).all(resellerId, today, today)
      .filter(b => {
        const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(b.shop_id);
        return featuredEligibility(shop, b.target_type, b.product_id).ok;
      });
  };
  app.get('/api/store/:slug/featured', (req, res) => {
    const prof = db.prepare(`SELECT * FROM reseller_profiles
      WHERE store_slug=? AND status='active'`).get(String(req.params.slug || ''));
    if (!prof) return res.status(404).json({ error: 'Store পাওয়া যায়নি' });
    const bookings = activeStorefrontBookings(prof.user_id);
    res.json({ featured: bookings.map(b => {
      const shop = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(b.shop_id);
      const product = b.target_type === 'product'
        ? db.prepare(`SELECT p.*, c.slug AS cat_slug, c.name_en AS cat_name_en,
            c.name_bn AS cat_name_bn FROM products p
            LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=?`).get(b.product_id)
        : null;
      return { booking_id: b.id, label: 'Featured', target_type: b.target_type,
        /* Product card goes through this publisher's tracking link so
           normal commission attribution applies. Shop card goes to
           the shop page; coupon code keeps attribution possible. */
        href: product ? `/r/${prof.code}/${product.slug}` : `/shop/${shop.slug}`,
        coupon_code: prof.code,
        shop: { id: shop.id, slug: shop.slug, name: shop.name,
          niche_bn: shop.niche_bn, icon: shop.icon, logo_url: shop.logo_url },
        product: product ? featuredCardProduct(product) : null };
    }) });
  });
  const placeEventHits = new Map();
  app.post('/api/placements/events', (req, res) => {
    const ua = String(req.headers['user-agent'] || '');
    if (/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless/i.test(ua))
      return res.json({ ok: true, counted: 0 });
    const ipKey = hashKey(String(req.ip || req.socket?.remoteAddress || ''));
    const now = Date.now();
    const hits = (placeEventHits.get(ipKey) || []).filter(t => now - t < 60000);
    if (hits.length >= 60)
      return res.status(429).json({ error: 'একটু পরে আবার চেষ্টা করুন' });
    hits.push(now); placeEventHits.set(ipKey, hits);
    const type = req.body?.type === 'click' ? 'click' : 'impression';
    const ids = (Array.isArray(req.body?.booking_ids) ? req.body.booking_ids
      : [req.body?.booking_id]).map(v => Math.floor(num(v))).filter(v => v > 0)
      .slice(0, 4);
    if (!ids.length) return res.status(400).json({ error: 'booking_id লাগবে' });
    const visitor = hashKey(String(req.body?.visitor_id || '').slice(0, 80)
      || (String(req.ip || '') + '|' + ua));
    const today = todayDhaka();
    let counted = 0, clickOk = false;
    for (const id of ids) {
      const b = db.prepare(`SELECT b.* FROM placement_bookings b
        JOIN placement_offers o ON o.id=b.offer_id
        WHERE b.id=? AND o.place_type='storefront'
        AND b.status IN ('accepted','scheduled') AND b.auto_hidden_at IS NULL
        AND b.starts_on<=? AND b.ends_on>=?`).get(id, today, today);
      if (!b) continue;
      const info = db.prepare(`INSERT OR IGNORE INTO placement_events
        (booking_id,event_type,visitor_hash,event_date) VALUES(?,?,?,?)`)
        .run(id, type, visitor, today);
      counted += info.changes;
      if (id === ids[0]) clickOk = true;
    }
    if (type === 'click' && clickOk) {
      const secure = req.secure
        || String(req.headers['x-forwarded-proto'] || '') === 'https';
      res.setHeader('Set-Cookie',
        `rl_place=${ids[0]}; Path=/; SameSite=Lax; Max-Age=${7 * 86400}${secure ? '; Secure' : ''}`);
    }
    res.json({ ok: true, counted });
  });

  /* ---------- admin oversight (support excluded) ---------- */
  app.get('/api/admin/placements', requireAdmin, (_req, res) => {
    refreshPlacements();
    const offers = db.prepare(`SELECT * FROM placement_offers
      ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
      id DESC LIMIT 200`).all().map(o => offerView(o));
    const bookings = db.prepare(
      'SELECT * FROM placement_bookings ORDER BY id DESC LIMIT 200')
      .all().map(b => bookingView(b));
    res.json({ offers, bookings, settings: placementSettings(),
      pending_offers: offers.filter(o => o.status === 'pending').length });
  });
  app.post('/api/admin/placements/offers/:id/approve', requireAdmin, (req, res) => {
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?')
      .get(num(req.params.id));
    if (!offer) return res.status(404).json({ error: 'Offer পাওয়া যায়নি' });
    if (!['pending', 'hidden'].includes(offer.status))
      return res.status(400).json({ error: 'শুধু pending/hidden offer approve করা যাবে' });
    const prof = profileOf(offer.reseller_id);
    if (!prof || prof.status !== 'active')
      return res.status(400).json({ error: 'Publisher active নয়' });
    if (offer.place_type === 'storefront' && !prof.store_slug)
      return res.status(400).json({ error: 'Publisher-এর storefront slug নেই' });
    db.prepare(`UPDATE placement_offers SET status='approved',reject_reason=NULL,
      decided_by=?,decided_at=?,updated_at=? WHERE id=?`)
      .run(req.user.id, nowISO(), nowISO(), offer.id);
    audit(req.user.id, 'placement.offer.approve', 'placement_offer', offer.id, {});
    try { notify(offer.reseller_id, 'Placement offer approved',
      'Placement offer approve হয়েছে',
      `"${offer.title}" (${PLACE_LABELS[offer.place_type]}) approve হয়েছে — এখন brand-রা booking চাইতে পারবে। এখন Free।`,
      `"${offer.title}" (${PLACE_LABELS[offer.place_type]}) approve হয়েছে — এখন brand-রা booking চাইতে পারবে। এখন Free।`,
      '/reseller?tab=network'); } catch {}
    res.json({ ok: true, offer: offerView(
      db.prepare('SELECT * FROM placement_offers WHERE id=?').get(offer.id)) });
  });
  app.post('/api/admin/placements/offers/:id/reject', requireAdmin, (req, res) => {
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?')
      .get(num(req.params.id));
    if (!offer) return res.status(404).json({ error: 'Offer পাওয়া যায়নি' });
    if (offer.status !== 'pending')
      return res.status(400).json({ error: 'শুধু pending offer reject করা যাবে' });
    const reason = cleanText(req.body?.reason, 300);
    if (reason.length < 3)
      return res.status(400).json({ error: 'Reject-এর কারণ লিখুন — publisher এই কারণ দেখতে পাবে' });
    db.prepare(`UPDATE placement_offers SET status='rejected',reject_reason=?,
      decided_by=?,decided_at=?,updated_at=? WHERE id=?`)
      .run(reason, req.user.id, nowISO(), nowISO(), offer.id);
    audit(req.user.id, 'placement.offer.reject', 'placement_offer', offer.id, { reason });
    try { notify(offer.reseller_id, 'Placement offer rejected',
      'Placement offer reject হয়েছে',
      `কারণ: ${reason}। ঠিক করে আবার offer দিন।`,
      `কারণ: ${reason}। ঠিক করে আবার offer দিন।`, '/reseller?tab=network'); } catch {}
    res.json({ ok: true, status: 'rejected' });
  });
  app.post('/api/admin/placements/offers/:id/hide', requireAdmin, (req, res) => {
    const offer = db.prepare('SELECT * FROM placement_offers WHERE id=?')
      .get(num(req.params.id));
    if (!offer) return res.status(404).json({ error: 'Offer পাওয়া যায়নি' });
    const hide = req.body?.hidden !== false;
    if (hide && !['approved', 'paused'].includes(offer.status))
      return res.status(400).json({ error: 'শুধু approved/paused offer hide করা যাবে' });
    if (!hide && offer.status !== 'hidden')
      return res.status(400).json({ error: 'Offer hidden নয়' });
    db.prepare('UPDATE placement_offers SET status=?,updated_at=? WHERE id=?')
      .run(hide ? 'hidden' : 'pending', nowISO(), offer.id);
    audit(req.user.id, 'placement.offer.' + (hide ? 'hide' : 'unhide'),
      'placement_offer', offer.id, {});
    res.json({ ok: true, status: hide ? 'hidden' : 'pending' });
  });
  app.post('/api/admin/placements/bookings/:id/cancel', requireAdmin, (req, res) => {
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=?')
      .get(num(req.params.id));
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    if (!['requested', 'accepted', 'scheduled', 'posted'].includes(b.status))
      return res.status(400).json({ error: 'এই booking এখন cancel করা যাবে না' });
    db.prepare("UPDATE placement_bookings SET status='cancelled',updated_at=? WHERE id=?")
      .run(nowISO(), b.id);
    audit(req.user.id, 'placement.booking.admin_cancel', 'placement_booking', b.id, {});
    try { notify(b.reseller_id, 'Placement cancelled', 'Placement cancel হয়েছে',
      `Booking #${b.id} admin cancel করেছেন।`, `Booking #${b.id} admin cancel করেছেন।`,
      '/reseller?tab=network'); } catch {}
    if (b.owner_user_id) try { notify(b.owner_user_id,
      'Placement cancelled', 'Placement cancel হয়েছে',
      `Booking #${b.id} admin cancel করেছেন। কোনো fee কাটা হয়নি।`,
      `Booking #${b.id} admin cancel করেছেন। কোনো fee কাটা হয়নি।`, '/shop-owner'); } catch {}
    res.json({ ok: true, status: 'cancelled' });
  });
  app.post('/api/admin/placements/bookings/:id/verify', requireAdmin, (req, res) => {
    const b = db.prepare('SELECT * FROM placement_bookings WHERE id=?')
      .get(num(req.params.id));
    if (!b) return res.status(404).json({ error: 'Booking পাওয়া যায়নি' });
    return verifyPlacement(req, res, b);
  });
  app.put('/api/admin/placements/settings', requireAdmin, (req, res) => {
    if (req.body?.fee_mode && req.body.fee_mode !== 'free')
      return res.status(400).json({ error: 'Fee চালু করার system এখনো বানানো হয়নি — placement এখন Free-ই থাকবে, কোনো fee কাটা হবে না।' });
    const cut = Math.min(90, Math.max(0, num(req.body?.future_ribhlife_cut_pct)));
    db.prepare(`INSERT INTO settings(key,value) VALUES('placements',?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`)
      .run(JSON.stringify({ fee_mode: 'free', future_ribhlife_cut_pct: cut }));
    audit(req.user.id, 'placement.settings', 'settings', 'placements',
      { fee_mode: 'free', future_ribhlife_cut_pct: cut });
    res.json({ ok: true, settings: placementSettings() });
  });

  /* ---------- admin: full control, cost visible here only ---------- */
  app.get('/api/admin/reseller', requireAdmin, (_req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops ORDER BY sort_order').all()
      .map(s => ({ ...publicShop(s, undefined, _req), active: !!s.active,
        owner_user_id: s.owner_user_id || null, deposit_balance: s.deposit_balance || 0 }));
    const orders = db.prepare(`SELECT o.*, u.full_name reseller_name, rp.code reseller_code,
      s.name shop_name FROM reseller_orders o
      JOIN users u ON u.id=o.reseller_id
      LEFT JOIN reseller_profiles rp ON rp.user_id=o.reseller_id
      LEFT JOIN reseller_shops s ON s.id=o.shop_id
      ORDER BY o.id DESC LIMIT 300`).all();
    const resellers = db.prepare(`SELECT rp.*, u.full_name, u.email, u.mobile FROM reseller_profiles rp
      JOIN users u ON u.id=rp.user_id ORDER BY rp.created_at DESC`).all()
      .map(r => ({ ...r, earnings: earnings(r.user_id) }));
    const stats = {
      orders: orders.length,
      delivered: orders.filter(o => o.status === 'delivered').length,
      returned: orders.filter(o => o.status === 'returned').length,
      commission_payable: money(resellers.reduce((a, r) => a + r.earnings.payable, 0)),
      network_profit_delivered: money(orders.filter(o => o.status === 'delivered')
        .reduce((a, o) => a + o.network_share, 0))
    };
    const payout_requests = db.prepare(`SELECT pr.*, u.full_name, rp.code
      FROM reseller_payout_requests pr JOIN users u ON u.id=pr.reseller_id
      LEFT JOIN reseller_profiles rp ON rp.user_id=pr.reseller_id
      ORDER BY pr.id DESC LIMIT 100`).all();
    const brand_applications = db.prepare(`SELECT ba.*, u.full_name, u.email FROM brand_applications ba
      JOIN users u ON u.id=ba.user_id ORDER BY ba.id DESC LIMIT 100`).all();
    const pending_joins = db.prepare(`SELECT j.user_id, j.shop_id, j.status, u.full_name, s.name shop_name
      FROM reseller_shop_joins j JOIN users u ON u.id=j.user_id
      JOIN reseller_shops s ON s.id=j.shop_id WHERE j.status='pending' ORDER BY j.created_at DESC`).all();
    const clicks_total = db.prepare('SELECT COUNT(*) c FROM reseller_clicks').get().c;
    const unique_clicks_total = db.prepare(`SELECT COUNT(DISTINCT reseller_id || ':' || visitor_hash) c
      FROM reseller_clicks WHERE visitor_hash IS NOT NULL`).get().c;
    const ledger = db.prepare(`SELECT l.*, u.full_name reseller_name, o.code order_code
      FROM reseller_ledger l JOIN users u ON u.id=l.reseller_id
      LEFT JOIN reseller_orders o ON o.id=l.order_id ORDER BY l.id DESC LIMIT 100`).all();
    const deposit_requests = db.prepare(`SELECT dr.*, s.name shop_name, u.full_name owner_name
      FROM deposit_requests dr JOIN reseller_shops s ON s.id=dr.shop_id
      JOIN users u ON u.id=dr.user_id ORDER BY dr.id DESC LIMIT 100`).all();
    const vAll = orders.map(o => validationView({ ...o, shop_name: o.shop_name }));
    res.json({ shops, orders, resellers, stats: { ...stats, clicks_total, unique_clicks_total },
      payout_requests, brand_applications, pending_joins, ledger, deposit_requests,
      validation: { summary: validationSummary(vAll),
        awaiting_deposit: vAll.filter(r => r.validation_status === 'awaiting_deposit') },
      tiers: programTiers(),
      pending_applications: resellers.filter(r => r.status === 'pending') });
  });
  app.put('/api/admin/reseller/shops/:id', requireAdmin, (req, res) => {
    const s = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(num(req.params.id));
    if (!s) return res.status(404).json({ error: 'Shop not found' });
    const name = String(req.body?.name || s.name).trim().slice(0, 80) || s.name;
    const share = Math.min(100, Math.max(0, num(req.body?.profit_share_pct, s.profit_share_pct)));
    const active = req.body?.active === undefined ? s.active : (req.body.active ? 1 : 0);
    const joinApproval = ['auto', 'manual'].includes(req.body?.join_approval)
      ? req.body.join_approval : (s.join_approval || 'auto');
    const terms = req.body?.program_terms === undefined ? s.program_terms
      : (String(req.body.program_terms).trim().slice(0, 1000) || null);
    db.prepare('UPDATE reseller_shops SET name=?,profit_share_pct=?,active=?,join_approval=?,program_terms=? WHERE id=?')
      .run(name, share, active, joinApproval, terms, s.id);
    audit(req.user.id, 'reseller.shop.update', 'reseller_shop', s.id, { name, share, active });
    res.json({ ok: true });
  });
  /* Optional deposit (later): admin records owner deposit balance.
     No join fee and no deposit is required to start selling. */
  app.post('/api/admin/reseller/shops/:id/deposit', requireAdmin, (req, res) => {
    const s = db.prepare("SELECT * FROM reseller_shops WHERE id=? AND type='external'").get(num(req.params.id));
    if (!s) return res.status(404).json({ error: 'External shop পাওয়া যায়নি' });
    const adj = walletAdd(s.id, null, 'admin_adjust', num(req.body?.amount),
      String(req.body?.note || 'Admin deposit adjust').slice(0, 200));
    const balance = adj ? adj.balance : money(s.deposit_balance || 0);
    audit(req.user.id, 'shop.deposit.adjust', 'reseller_shop', s.id, { amount: num(req.body?.amount), balance });
    if (num(req.body?.amount) > 0) releaseDueHolds();
    res.json({ ok: true, deposit_balance: balance });
  });
  app.post('/api/admin/reseller/deposit-requests/:id/decision', requireAdmin, (req, res) => {
    const dr = db.prepare('SELECT * FROM deposit_requests WHERE id=?').get(num(req.params.id));
    if (!dr) return res.status(404).json({ error: 'Deposit request পাওয়া যায়নি' });
    if (dr.status !== 'pending') return res.status(400).json({ error: 'Request already ' + dr.status });
    const approved = req.body?.decision === 'approved';
    db.prepare('UPDATE deposit_requests SET status=?,admin_note=?,decided_at=? WHERE id=?')
      .run(approved ? 'approved' : 'rejected',
        String(req.body?.note || '').slice(0, 200) || null, nowISO(), dr.id);
    let balance = null;
    if (approved) {
      const credit = walletAdd(dr.shop_id, null, 'deposit_credit', dr.amount,
        `Deposit top-up (${dr.method} TrxID ${dr.trx_id})`);
      balance = credit?.balance ?? null;
      releaseDueHolds(); // awaiting validations can now auto-deduct + validate
      balance = money(db.prepare('SELECT deposit_balance FROM reseller_shops WHERE id=?')
        .get(dr.shop_id).deposit_balance);
    }
    try { notify(dr.user_id, 'Deposit ' + (approved ? 'approved' : 'rejected'),
      'Deposit ' + (approved ? 'যোগ হয়েছে' : 'approved হয়নি'),
      `৳${dr.amount} deposit ${approved ? 'wallet-এ যোগ হয়েছে' : 'approved হয়নি — তথ্য যাচাই করুন'}।`,
      `৳${dr.amount} deposit ${approved ? 'wallet-এ যোগ হয়েছে' : 'approved হয়নি — তথ্য যাচাই করুন'}।`,
      '/shop-owner'); } catch {}
    audit(req.user.id, 'shop.deposit.' + (approved ? 'approved' : 'rejected'),
      'reseller_shop', dr.shop_id, { amount: dr.amount, balance });
    res.json({ ok: true, status: approved ? 'approved' : 'rejected', deposit_balance: balance });
  });
  app.post('/api/admin/reseller/orders/:id/status', requireAdmin, (req, res) => {
    const o = db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(num(req.params.id));
    if (!o) return res.status(404).json({ error: 'Order not found' });
    const status = String(req.body?.status || '');
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'status ঠিক নেই' });
    const R_TRANSITIONS = { new: ['call_confirmed','cancelled'], call_confirmed: ['system_confirmed','cancelled'],
      system_confirmed: ['supplier_ordered','cancelled'], supplier_ordered: ['shipped','cancelled'],
      shipped: ['delivered','returned'], delivered: ['returned'], cancelled: [], returned: [] };
    if (status !== o.status && !(R_TRANSITIONS[o.status] || []).includes(status))
      return res.status(400).json({ error: `Order ${o.status} থেকে ${status} করা যাবে না` });
    /* Two-step rule (Huzaif): system confirm only after publisher call confirm. */
    if (['system_confirmed', 'supplier_ordered', 'shipped', 'delivered'].includes(status)
        && o.call_status !== 'confirmed')
      return res.status(400).json({ error: 'আগে publisher-এর কল confirm লাগবে' });
    const declineReason = String(req.body?.reason || req.body?.admin_note || '')
      .replace(/<[^>]*>/g, '').trim().slice(0, 300);
    if (['returned', 'cancelled'].includes(status) && status !== o.status && declineReason.length < 3)
      return res.status(400).json({ error: 'Return/cancel-এর কারণ লিখুন — publisher এই কারণ দেখতে পাবে' });
    /* Commission hold (P0): delivered -> 'hold' for HOLD_DAYS (return
       period), then releaseDueHolds confirms it into the ledger.
       Return/cancel during hold cancels the hold; after release it
       writes a reversal entry (payable drops, even below zero balance).
       Moving back out of delivered undoes hold/release the same way. */
    let commissionStatus = o.commission_status;
    let validationDue = o.validation_due_at || null;
    const firstDelivery = status === 'delivered' && o.status !== 'delivered';
    let overrideStatus = o.override_status || 'none';
    const hasOverride = o.override_reseller_id && o.override_amount > 0;
    if (status === 'delivered') reserveOrderStockOnDelivery(o);
    if (status === 'delivered' && ['pending', 'cancelled', 'reversed'].includes(o.commission_status)) {
      commissionStatus = 'hold';
      validationDue = new Date(Date.now() + HOLD_DAYS * 86400000).toISOString();
      ledgerAdd(o.reseller_id, o.id, null, 'commission_hold', o.commission,
        `Delivered — return-period hold (${HOLD_DAYS} days)`);
      if (hasOverride && ['pending', 'cancelled', 'reversed'].includes(overrideStatus)) {
        overrideStatus = 'hold';
        ledgerAdd(o.override_reseller_id, o.id, null, 'override_hold', o.override_amount,
          `Team override — return-period hold (${HOLD_DAYS} days)`);
      }
    } else if (['returned', 'cancelled'].includes(status)) {
      if (hasOverride) {
        if (overrideStatus === 'hold') {
          overrideStatus = 'cancelled';
          ledgerAdd(o.override_reseller_id, o.id, null, 'override_hold_cancel', -o.override_amount, `Order ${status} during hold`);
        } else if (overrideStatus === 'confirmed') {
          overrideStatus = 'reversed';
          ledgerAdd(o.override_reseller_id, o.id, null, 'override_reversal', -o.override_amount, `Order ${status} after release`);
        } else if (overrideStatus === 'pending') overrideStatus = 'cancelled';
      }
      if (o.commission_status === 'hold') {
        commissionStatus = 'cancelled';
        ledgerAdd(o.reseller_id, o.id, null, 'hold_cancel', -o.commission, `Order ${status} during hold`);
      } else if (o.commission_status === 'confirmed') {
        commissionStatus = 'reversed';
        ledgerAdd(o.reseller_id, o.id, null, 'commission_reversal', -o.commission, `Order ${status} after release`);
      } else commissionStatus = 'cancelled';
      refundDepositForOrder(o);
      if (status !== o.status) restoreOrderStock(o);
    } else if (status !== 'delivered') {
      if (hasOverride) {
        if (overrideStatus === 'hold') {
          overrideStatus = 'pending';
          ledgerAdd(o.override_reseller_id, o.id, null, 'override_hold_cancel', -o.override_amount, 'Moved back from delivered');
        } else if (overrideStatus === 'confirmed') {
          overrideStatus = 'pending';
          ledgerAdd(o.override_reseller_id, o.id, null, 'override_reversal', -o.override_amount, 'Moved back from delivered');
        } else if (['cancelled', 'reversed'].includes(overrideStatus)) overrideStatus = 'pending';
      }
      if (o.commission_status === 'hold') {
        commissionStatus = 'pending'; validationDue = null;
        ledgerAdd(o.reseller_id, o.id, null, 'hold_cancel', -o.commission, 'Moved back from delivered');
      } else if (o.commission_status === 'confirmed') {
        commissionStatus = 'pending'; validationDue = null;
        ledgerAdd(o.reseller_id, o.id, null, 'commission_reversal', -o.commission, 'Moved back from delivered');
      } else if (['cancelled', 'reversed'].includes(o.commission_status)) commissionStatus = 'pending';
    }
    db.prepare(`UPDATE reseller_orders SET status=?,commission_status=?,override_status=?,admin_note=?,validation_due_at=?,
      decline_reason=CASE WHEN ? IN ('returned','cancelled') THEN ? ELSE decline_reason END,
      decline_reason_by=CASE WHEN ? IN ('returned','cancelled') THEN 'admin' ELSE decline_reason_by END,
      decline_reason_at=CASE WHEN ? IN ('returned','cancelled') THEN ? ELSE decline_reason_at END,
      delivered_at=CASE WHEN ? THEN ? ELSE delivered_at END,updated_at=? WHERE id=?`)
      .run(status, commissionStatus, overrideStatus, String(req.body?.admin_note || o.admin_note || '').slice(0, 400) || null,
        validationDue, status, declineReason || null, status, status, nowISO(),
        firstDelivery ? 1 : 0, nowISO(), nowISO(), o.id);
    if (CUSTOMER_CASHBACK_ENABLED && o.customer_user_id && num(o.customer_cashback) > 0) {
      const sid = -o.id;
      if (status === 'delivered' && !db.prepare("SELECT 1 FROM wallet_transactions WHERE user_id=? AND source_type='adjustment' AND source_id=?").get(o.customer_user_id, sid)) {
        db.prepare("INSERT INTO wallet_transactions(user_id,source_type,source_id,amount,status,note) VALUES(?,'adjustment',?,?, 'pending',?)")
          .run(o.customer_user_id, sid, o.customer_cashback, `Cashback for publisher order ${o.code} (pending 7 days)`);
        try { notify(o.customer_user_id, 'Cashback pending', 'ক্যাশব্যাক পেন্ডিং', `${o.customer_cashback} cashback pending in your wallet.`, `ওয়ালেটে ${o.customer_cashback} ক্যাশব্যাক পেন্ডিং আছে।`, '/dashboard/wallet'); } catch {}
      }
      if (['returned','cancelled'].includes(status))
        db.prepare("UPDATE wallet_transactions SET status='cancelled' WHERE user_id=? AND source_type='adjustment' AND source_id=? AND status IN ('pending','confirmed')").run(o.customer_user_id, sid);
    }
    if (status === 'delivered') checkShopReferral(o.shop_id);
    logEvent(o.id, 'admin', 'status_' + status, `Status: ${o.status} → ${status}${declineReason && ['returned','cancelled'].includes(status) ? ' — কারণ: ' + declineReason : ''}`);
    if (['returned', 'cancelled'].includes(status) && status !== o.status)
      checkReturnRate(o.reseller_id, o.shop_id, o.id);
    audit(req.user.id, 'reseller.order.status', 'reseller_order', o.id, { from: o.status, to: status });
    try { notify(o.reseller_id, 'Publisher order update', 'Publisher order update',
      `${o.code}: ${status}${declineReason && ['returned','cancelled'].includes(status) ? ' — ' + declineReason : ''}`,
      `${o.code}: ${status}${declineReason && ['returned','cancelled'].includes(status) ? ' — কারণ: ' + declineReason : ''}`,
      '/reseller?tab=network'); } catch {}
    res.json({ ok: true, order: db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(o.id) });
  });
  app.post('/api/admin/reseller/payouts', requireAdmin, (req, res) => {
    const userId = num(req.body?.reseller_id);
    const prof = profileOf(userId);
    if (!prof) return res.status(404).json({ error: 'Publisher পাওয়া যায়নি' });
    const amount = money(req.body?.amount);
    const payable = earnings(userId).payable;
    if (amount <= 0 || amount > payable)
      return res.status(400).json({ error: `Payable ৳${payable} — এর বেশি দেওয়া যাবে না` });
    /* A payout tied to a request must match it exactly; a direct payout
       cannot spend balance already reserved by pending requests. */
    if (req.body?.payout_request_id) {
      const pr = db.prepare(`SELECT amount,status FROM reseller_payout_requests
        WHERE id=? AND reseller_id=?`).get(num(req.body.payout_request_id), userId);
      if (!pr || !['pending', 'approved'].includes(pr.status))
        return res.status(400).json({ error: 'Payout request পাওয়া যায়নি / pending নেই' });
      if (money(pr.amount) !== amount)
        return res.status(400).json({ error: `Request-এর amount ৳${money(pr.amount)} — হুবহু সেই amount দিন` });
    } else {
      const reservedAmt = money(db.prepare(`SELECT COALESCE(SUM(amount),0) s
        FROM reseller_payout_requests WHERE reseller_id=? AND status IN ('pending','approved')`)
        .get(userId).s);
      if (amount > money(payable - reservedAmt))
        return res.status(400).json({ error: `Pending payout request-এ ৳${reservedAmt} reserved — সরাসরি সর্বোচ্চ ৳${money(payable - reservedAmt)} দেওয়া যাবে` });
    }
    const method = req.body?.method === 'rocket' ? 'rocket' : 'bkash';
    const info = db.prepare(`INSERT INTO reseller_payouts(reseller_id,amount,method,number,note)
      VALUES(?,?,?,?,?)`).run(userId, amount, method,
      String(req.body?.number || prof.bkash_number || '').slice(0, 15) || null,
      String(req.body?.note || '').slice(0, 200) || null);
    ledgerAdd(userId, null, Number(info.lastInsertRowid), 'payout', -amount,
      String(req.body?.note || (method === 'rocket' ? 'Rocket payout' : 'bKash payout')).slice(0, 200));
    if (req.body?.payout_request_id) {
      db.prepare(`UPDATE reseller_payout_requests SET status='paid',payout_id=?,decided_at=?
        WHERE id=? AND reseller_id=? AND status IN ('pending','approved')`)
        .run(Number(info.lastInsertRowid), nowISO(), num(req.body.payout_request_id), userId);
    }
    const referralBonus = creditPublisherReferralBonus(userId,
      Number(info.lastInsertRowid),
      String(req.body?.number || prof.bkash_number || '') || null);
    audit(req.user.id, 'reseller.payout', 'user', userId, { amount });
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), earnings: earnings(userId),
      referral_bonus_paid: referralBonus ? referralBonus.bonus_amount : 0 });
  });
  /* Courier tracking code on an order (buyer sees it on tracking page). */
  app.post('/api/admin/reseller/orders/:id/tracking', requireAdmin, (req, res) => {
    const o = db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(num(req.params.id));
    if (!o) return res.status(404).json({ error: 'Order not found' });
    if (o.call_status !== 'confirmed') return res.status(400).json({ error: 'আগে publisher-এর কল confirm লাগবে' });
    const courier = String(req.body?.courier_name || '').trim().slice(0, 80) || null;
    const tracking = String(req.body?.tracking_code || '').trim().slice(0, 80) || null;
    db.prepare('UPDATE reseller_orders SET courier_name=?,tracking_code=?,updated_at=? WHERE id=?')
      .run(courier, tracking, nowISO(), o.id);
    logEvent(o.id, 'admin', 'tracking_added', [courier, tracking].filter(Boolean).join(' · ') || 'Tracking updated');
    audit(req.user.id, 'reseller.order.tracking', 'reseller_order', o.id, { courier, tracking });
    res.json({ ok: true });
  });
  /* Payout request approve / reject (payment itself via payouts endpoint). */
  app.post('/api/admin/reseller/payout-requests/:id/decision', requireAdmin, (req, res) => {
    const pr = db.prepare('SELECT * FROM reseller_payout_requests WHERE id=?').get(num(req.params.id));
    if (!pr) return res.status(404).json({ error: 'Request not found' });
    const decision = ['approved','rejected','paid'].includes(req.body?.decision) ? req.body.decision : 'rejected';
    if (decision === 'paid') {
      if (!['pending','approved'].includes(pr.status)) return res.status(400).json({ error: 'Request already ' + pr.status });
      const payable = earnings(pr.reseller_id).payable;
      if (pr.amount > payable) return res.status(400).json({ error: `Payable ৳${payable} — request-এর চেয়ে কম` });
      const method = pr.method === 'rocket' ? 'rocket' : 'bkash';
      const info = db.prepare(`INSERT INTO reseller_payouts(reseller_id,amount,method,number,note) VALUES(?,?,?,?,?)`)
        .run(pr.reseller_id, pr.amount, method, pr.number, String(req.body?.note || '').slice(0,200) || null);
      ledgerAdd(pr.reseller_id, null, Number(info.lastInsertRowid), 'payout', -pr.amount, (method === 'rocket' ? 'Rocket' : 'bKash') + ' payout (request #' + pr.id + ')');
      db.prepare('UPDATE reseller_payout_requests SET status=?,payout_id=?,admin_note=?,decided_at=? WHERE id=?')
        .run('paid', Number(info.lastInsertRowid), String(req.body?.note || '').slice(0, 200) || null, nowISO(), pr.id);
      creditPublisherReferralBonus(pr.reseller_id, Number(info.lastInsertRowid), pr.number);
    } else {
      if (pr.status !== 'pending') return res.status(400).json({ error: 'Request already ' + pr.status });
      db.prepare('UPDATE reseller_payout_requests SET status=?,admin_note=?,decided_at=? WHERE id=?')
        .run(decision, String(req.body?.note || '').slice(0, 200) || null, nowISO(), pr.id);
    }
    try { notify(pr.reseller_id, 'Payout request ' + decision, 'Payout request ' + decision,
      `BDT ${pr.amount}: ${decision}`, `BDT ${pr.amount}: ${decision}`, '/reseller'); } catch {}
    audit(req.user.id, 'reseller.payout_request.decision', 'reseller_payout_request', pr.id, { decision });
    res.json({ ok: true, status: decision });
  });
  /* Publisher account suspend / activate. */
  app.post('/api/admin/reseller/publishers/:id/status', requireAdmin, (req, res) => {
    const prof = profileOf(num(req.params.id));
    if (!prof) return res.status(404).json({ error: 'Publisher পাওয়া যায়নি' });
    const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
    if (!['active', 'suspended'].includes(prof.status))
      return res.status(400).json({ error: 'Pending/rejected publisher-এর approval decision আগে লাগবে' });
    db.prepare('UPDATE reseller_profiles SET status=? WHERE user_id=?').run(status, prof.user_id);
    audit(req.user.id, 'reseller.publisher.status', 'user', prof.user_id, { status });
    res.json({ ok: true, status });
  });
  /* Publisher application approve / reject (manual approval).
     On approval the applicant also gets a Bangla email (Huzaif
     2026-12-20) with the publisher login link. Email failure never
     blocks or rolls back the approval — it is logged and reported
     in the response as email_sent:false. */
  app.post('/api/admin/reseller/applications/:id/decision', requireAdmin, async (req, res) => {
    const prof = profileOf(num(req.params.id));
    if (!prof) return res.status(404).json({ error: 'Publisher আবেদন পাওয়া যায়নি' });
    if (prof.status !== 'pending') return res.status(400).json({ error: 'আবেদনটি pending নেই' });
    const status = req.body?.decision === 'approved' ? 'active' : 'rejected';
    db.prepare('UPDATE reseller_profiles SET status=?,decided_at=? WHERE user_id=?')
      .run(status, nowISO(), prof.user_id);
    audit(req.user.id, 'reseller.application.' + (status === 'active' ? 'approved' : 'rejected'),
      'user', prof.user_id, { code: prof.code });
    try { notify(prof.user_id,
      status === 'active' ? 'Publisher approved' : 'Publisher application update',
      status === 'active' ? 'পাবলিশার অনুমোদিত হয়েছে' : 'পাবলিশার আবেদনের আপডেট',
      status === 'active' ? 'Your publisher account is now active.' : 'Your application was not approved. You may reapply.',
      status === 'active' ? 'আপনার publisher account এখন চালু।' : 'আবেদনটি অনুমোদিত হয়নি। আবার আবেদন করতে পারবেন।',
      '/reseller', { email: status !== 'active' }); } catch {}
    let emailSent = false;
    if (status === 'active') {
      const applicant = db.prepare('SELECT full_name, email FROM users WHERE id=?').get(prof.user_id);
      if (!mailer) console.error('publisher approval email skipped: mailer not configured');
      else if (!applicant?.email) console.error('publisher approval email skipped: no applicant email', prof.user_id);
      else {
        const loginUrl = `${siteUrl}/reseller-portal?next=${encodeURIComponent('/reseller')}`;
        /* Email header brand (Huzaif 2026-12-20): hosted logo by
           absolute URL + RibhLife name directly beside it, so the
           sender brand is clear even before images load (alt text). */
        const text = [
          `আসসালামু আলাইকুম ${applicant.full_name || ''},`, '',
          'অভিনন্দন! আপনার RibhLife Publisher আবেদন অনুমোদিত হয়েছে। আপনার publisher account এখন চালু।', '',
          `লগইন করে publisher panel-এ যান: ${loginUrl}`, '',
          'Panel থেকে product link share করে বিক্রি শুরু করতে পারবেন। Delivered order-এর profit-এর 60% আপনার commission।', '',
          'ধন্যবাদ,', 'RibhLife — Profit in Every Step',
          'এটি স্বয়ংক্রিয় email, reply করার দরকার নেই। সাহায্য লাগলে: ribhlife@gmail.com',
        ].join('\n');
        const html = approvalEmail({ siteUrl, name: applicant.full_name, loginUrl });
        try {
          await mailer.sendMail({ to: applicant.email, subject: 'অভিনন্দন! আপনার RibhLife Publisher account চালু হয়েছে', text, html });
          emailSent = true;
        } catch (e) { console.error('publisher approval email failed', prof.user_id, e.message); }
      }
    }
    res.json({ ok: true, status, email_sent: emailSent });
  });
  /* External shop join approve / reject. */
  app.post('/api/admin/reseller/joins/decision', requireAdmin, (req, res) => {
    const status = req.body?.decision === 'approved' ? 'approved' : 'rejected';
    const info = db.prepare("UPDATE reseller_shop_joins SET status=? WHERE user_id=? AND shop_id=? AND status='pending'")
      .run(status, num(req.body?.user_id), num(req.body?.shop_id));
    if (!info.changes) return res.status(404).json({ error: 'Join request not found' });
    audit(req.user.id, 'reseller.join.decision', 'reseller_shop', num(req.body?.shop_id), { status });
    res.json({ ok: true, status });
  });
  /* Brand application approve -> creates external shop program; reject closes it. */
  app.post('/api/admin/brand-applications/:id/decision', requireAdmin, async (req, res) => {
    const ba = db.prepare('SELECT * FROM brand_applications WHERE id=?').get(num(req.params.id));
    if (!ba) return res.status(404).json({ error: 'Application not found' });
    if (ba.status !== 'pending') return res.status(400).json({ error: 'Already decided' });
    if (req.body?.decision !== 'approved') {
      db.prepare("UPDATE brand_applications SET status='rejected',decided_at=? WHERE id=?").run(nowISO(), ba.id);
      audit(req.user.id, 'brand.application.rejected', 'brand_application', ba.id, {});
      const email_sent = await sendNoticeEmail(ba.user_id, 'RibhLife shop আবেদনের আপডেট',
        `"${ba.brand_name}" shop আবেদনটি এবার approved হয়নি। তথ্য ঠিক করে আবার আবেদন করতে পারবেন।`,
        '/reseller-portal#brand-apply', 'আবার আবেদন করুন');
      return res.json({ ok: true, status: 'rejected', email_sent });
    }
    let slug = ba.brand_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'brand';
    if (db.prepare('SELECT 1 FROM reseller_shops WHERE slug=?').get(slug)) slug += '-' + ba.id;
    const share = 70; // external commission split: publisher 70 / RibhLife 30
    const info = db.prepare(`INSERT INTO reseller_shops(slug,name,niche_bn,category_slugs,icon,sort_order,
      type,website_url,commission_note,owner_user_id,profit_share_pct,logo_url,facebook_url,tiktok_url,owner_phone)
      VALUES(?,?,?,?,?,99,'external',?,?,?,?,?,?,?,?)`)
      .run(slug, ba.brand_name, ba.category || 'External Shop', '[]', '🏬',
        ba.website_url, ba.commission_offer, ba.user_id, share, ba.logo_url || null,
        ba.facebook_url || null, ba.tiktok_url || null, ba.phone_whatsapp || null);
    db.prepare("UPDATE brand_applications SET status='approved',shop_id=?,decided_at=? WHERE id=?")
      .run(Number(info.lastInsertRowid), nowISO(), ba.id);
    ensureShopReferral({ ...ba, shop_id: Number(info.lastInsertRowid) });
    audit(req.user.id, 'brand.application.approved', 'reseller_shop', Number(info.lastInsertRowid), { slug });
    try { notify(ba.user_id, 'Shop approved', 'আপনার shop approved হয়েছে',
      `${ba.brand_name} shop চালু — product যোগ করুন।`, `${ba.brand_name} shop চালু — product যোগ করুন।`, '/shop-owner', { email: false }); } catch {}
    const email_sent = await sendNoticeEmail(ba.user_id, `অভিনন্দন! ${ba.brand_name} shop চালু হয়েছে`,
      `আপনার shop approved হয়েছে: ribhlife.com/shop/${slug} — কোনো join fee নেই। Shop panel থেকে product যোগ করুন আর প্রতি product-এ commission ঠিক করুন (publisher 70% / RibhLife 30%)। Order এলে packing ও delivery আপনাকেই করতে হবে। Delivered হলেই commission, return হলে নয়।`,
      '/shop-owner', 'Product যোগ করুন');
    res.json({ ok: true, status: 'approved', shop_id: Number(info.lastInsertRowid), slug, email_sent });
  });
}
