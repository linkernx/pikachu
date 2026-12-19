/* ==================================================================
   RESELLER NETWORK (Huzaif 2026-12-19) — Awin-like system on RibhLife.
   10 niche shops split from the existing direct catalogue
   (ShopBase/Mamun products). Resellers join with their normal
   RibhLife account, share tracking link/coupon, call the customer
   to confirm; RibhLife then system-confirms and manages the order.
   Commission = shop profit_share_pct of (sell - buy cost), credited
   only on delivered, reversed on return. Buy cost / supplier are
   NEVER returned to resellers or the public — admin only.
   Additive only: no existing table/route is changed.
   ================================================================== */
import crypto from 'node:crypto';
import { db, num, nowISO, audit, notify } from './db.js';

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
  ['sheetbazar-bd', 'SheetBazar BD', 'শীতের পোশাক ও অন্যান্য', ['winter-collection', 'islamic', 'books', 'special'], '❄️'],
];
const STATUSES = ['new', 'call_confirmed', 'system_confirmed', 'supplier_ordered', 'shipped', 'delivered', 'returned', 'cancelled'];
const money = v => Math.round(num(v) * 100) / 100;

export function registerReseller(app, { requireUser, requireAdmin, publicProduct }) {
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
  const insShop = db.prepare(`INSERT OR IGNORE INTO reseller_shops(slug,name,niche_bn,category_slugs,icon,sort_order)
    VALUES(?,?,?,?,?,?)`);
  SHOPS.forEach((s, i) => insShop.run(s[0], s[1], s[2], JSON.stringify(s[3]), s[4], i));

  const shopBySlug = slug => db.prepare('SELECT * FROM reseller_shops WHERE slug=? AND active=1').get(String(slug || ''));
  const shopForProduct = p => {
    const cat = p.category_id ? db.prepare('SELECT slug FROM categories WHERE id=?').get(p.category_id) : null;
    if (!cat) return null;
    return db.prepare('SELECT * FROM reseller_shops WHERE active=1 ORDER BY sort_order').all()
      .find(s => JSON.parse(s.category_slugs || '[]').includes(cat.slug)) || null;
  };
  const commissionFor = (p, shop) => {
    if (p.supplier_cost == null || !shop) return null;
    return money(Math.max(0, p.price - p.supplier_cost) * shop.profit_share_pct / 100);
  };
  const publicShop = s => {
    const cats = JSON.parse(s.category_slugs || '[]');
    const ph = cats.map(() => '?').join(',');
    const count = cats.length ? db.prepare(`SELECT COUNT(*) c FROM products p JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' AND c.slug IN (${ph})`).get(...cats).c : 0;
    return { id: s.id, slug: s.slug, name: s.name, niche_bn: s.niche_bn, icon: s.icon,
      type: 'internal', profit_share_pct: s.profit_share_pct, product_count: count,
      delivery_days: '2–3', delivery_charge_dhaka: 60, delivery_charge_outside: 120,
      return_policy: 'Return হলে commission বাদ' };
  };
  const profileOf = userId => db.prepare('SELECT * FROM reseller_profiles WHERE user_id=?').get(userId);
  const profileByCode = code => db.prepare(`SELECT rp.*, u.full_name FROM reseller_profiles rp
    JOIN users u ON u.id=rp.user_id WHERE rp.code=? COLLATE NOCASE AND rp.status='active'`).get(String(code || '').trim());
  const earnings = userId => {
    const q = sql => money(db.prepare(sql).get(userId)?.s || 0);
    const pending = q(`SELECT SUM(commission) s FROM reseller_orders WHERE reseller_id=?
      AND commission_status='pending' AND status NOT IN ('returned','cancelled')`);
    const confirmed = q(`SELECT SUM(commission) s FROM reseller_orders WHERE reseller_id=?
      AND commission_status='confirmed'`);
    const paid = q(`SELECT SUM(amount) s FROM reseller_payouts WHERE reseller_id=? AND status='paid'`);
    return { pending, confirmed, paid, payable: money(Math.max(0, confirmed - paid)) };
  };
  /* Reseller-safe order view: no buy_cost / profit / network_share. */
  const resellerOrder = o => ({
    id: o.id, code: o.code, shop_id: o.shop_id, product_id: o.product_id,
    product_name: o.product_name, qty: o.qty, sell_price: o.sell_price,
    commission: o.commission, coupon_discount: o.coupon_discount || 0,
    delivery_charge: o.delivery_charge, total: o.total,
    customer_name: o.customer_name, customer_phone: o.customer_phone,
    customer_address: o.customer_address, status: o.status,
    call_status: o.call_status, commission_status: o.commission_status,
    created_at: o.created_at, updated_at: o.updated_at
  });

  /* ---------- public: shop directory + products ---------- */
  app.get('/api/reseller/shops', (_req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops WHERE active=1 ORDER BY sort_order').all();
    res.json({ shops: shops.map(publicShop) });
  });
  const productView = (p, shop) => ({ ...publicProduct(p),
    sku: 'RL' + p.id, shop_id: shop?.id || null, shop_slug: shop?.slug || null,
    shop_name: shop?.name || null, shop_icon: shop?.icon || null,
    profit_share_pct: shop?.profit_share_pct ?? null,
    commission_tk: commissionFor(p, shop) });
  /* Products tab: ready-to-post products across all 10 shops.
     Filters: shop slug, in_stock=1, q; sort: commission | best_selling | newest. */
  app.get('/api/reseller/products', (req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops WHERE active=1 ORDER BY sort_order').all();
    const byCat = new Map();
    shops.forEach(sh => JSON.parse(sh.category_slugs || '[]').forEach(c => { if (!byCat.has(c)) byCat.set(c, sh); }));
    const cats = [...byCat.keys()];
    if (!cats.length) return res.json({ products: [], total: 0 });
    const ph = cats.map(() => '?').join(',');
    let rows = db.prepare(`SELECT p.*, c.slug AS cat_slug FROM products p JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' AND c.slug IN (${ph})`).all(...cats)
      .map(p => productView(p, byCat.get(p.cat_slug)));
    if (req.query.shop) rows = rows.filter(p => p.shop_slug === String(req.query.shop));
    if (req.query.in_stock === '1') rows = rows.filter(p => (p.stock || 0) > 0);
    const q = String(req.query.q || '').trim().toLowerCase();
    if (q) rows = rows.filter(p => `${p.name_bn} ${p.name_en} ${p.sku} ${p.shop_name}`.toLowerCase().includes(q));
    const sort = String(req.query.sort || 'best_selling');
    rows.sort((a, b) => sort === 'commission'
      ? (b.commission_tk ?? -1) - (a.commission_tk ?? -1) || b.sold - a.sold
      : sort === 'newest' ? b.id - a.id
      : b.sold - a.sold || (b.commission_tk ?? -1) - (a.commission_tk ?? -1));
    const total = rows.length;
    const offset = Math.max(0, Math.floor(num(req.query.offset, 0)));
    const limit = Math.min(120, Math.max(1, Math.floor(num(req.query.limit, 60))));
    res.json({ products: rows.slice(offset, offset + limit), total });
  });
  /* Join one shop program. Internal shops approve instantly;
     future external brands can be inserted as pending instead. */
  app.post('/api/reseller/shops/:slug/join', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.status(400).json({ error: 'আগে reseller join করো — bKash number দাও' });
    const shop = shopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    db.prepare(`INSERT OR IGNORE INTO reseller_shop_joins(user_id,shop_id,status) VALUES(?,?,'approved')`)
      .run(req.user.id, shop.id);
    const join = db.prepare('SELECT status FROM reseller_shop_joins WHERE user_id=? AND shop_id=?')
      .get(req.user.id, shop.id);
    res.json({ ok: true, shop_slug: shop.slug, status: join.status });
  });
  app.get('/api/reseller/shops/:slug/products', (req, res) => {
    const shop = shopBySlug(req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });
    const cats = JSON.parse(shop.category_slugs || '[]');
    const ph = cats.map(() => '?').join(',');
    const rows = cats.length ? db.prepare(`SELECT p.* FROM products p JOIN categories c ON c.id=p.category_id
      WHERE p.status='active' AND p.product_type='direct' AND c.slug IN (${ph})
      ORDER BY p.sold DESC, p.id DESC LIMIT 120`).all(...cats) : [];
    res.json({ shop: publicShop(shop), products: rows.map(p => productView(p, shop)) });
  });

  /* Tracking link: /r/<code>/<product-slug> -> product page, click counted. */
  app.get('/r/:code/:slug', (req, res) => {
    const prof = profileByCode(req.params.code);
    const p = db.prepare("SELECT id,slug FROM products WHERE slug=? AND status='active'").get(String(req.params.slug || ''));
    if (prof && p) {
      try { db.prepare('INSERT INTO reseller_clicks(reseller_id,product_id) VALUES(?,?)').run(prof.user_id, p.id); } catch {}
      const disc = req.query.discount === '50' ? '&discount=50' : '';
      return res.redirect(302, `/reseller/order/${p.slug}?ref=${encodeURIComponent(prof.code)}${disc}`);
    }
    return res.redirect(302, '/reseller');
  });

  /* ---------- buyer order (guest, COD) via reseller link/coupon ---------- */
  app.post('/api/reseller/orders', (req, res) => {
    const b = req.body || {};
    const prof = profileByCode(b.reseller_code);
    if (!prof) return res.status(400).json({ error: 'Reseller code ঠিক নেই' });
    const p = db.prepare("SELECT * FROM products WHERE id=? AND status='active' AND product_type='direct'")
      .get(num(b.product_id));
    if (!p) return res.status(400).json({ error: 'Product পাওয়া যায়নি' });
    if (p.stock <= 0) return res.status(400).json({ error: 'Stock শেষ' });
    const qty = Math.min(10, Math.max(1, Math.floor(num(b.qty, 1))));
    const name = String(b.customer_name || '').trim().slice(0, 120);
    const phone = String(b.customer_phone || '').replace(/[^\d+]/g, '').slice(0, 15);
    const address = String(b.customer_address || '').trim().slice(0, 400);
    const area = b.customer_area === 'dhaka' ? 'dhaka' : 'outside';
    if (name.length < 3 || phone.replace(/\D/g, '').length < 11 || address.length < 8)
      return res.status(400).json({ error: 'নাম, সঠিক mobile number আর ঠিকানা দাও' });
    const shop = shopForProduct(p);
    const sell = money(p.price * qty);
    const buy = p.supplier_cost == null ? null : money(p.supplier_cost * qty);
    const profit = buy == null ? 0 : money(Math.max(0, sell - buy));
    const share = shop ? shop.profit_share_pct : 60;
    const baseCommission = money(profit * share / 100);
    /* Buyer ৳50 coupon discount comes out of the reseller's own
       commission (e.g. 276 -> 226); capped so commission never < 0. */
    const couponDiscount = num(b.coupon_discount) === 50
      ? money(Math.min(50, baseCommission)) : 0;
    const commission = money(baseCommission - couponDiscount);
    const delivery = area === 'dhaka' ? 60 : 120;
    const code = 'RLR' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const info = db.prepare(`INSERT INTO reseller_orders(code,reseller_id,shop_id,product_id,product_name,
      qty,sell_price,buy_cost,profit,commission,network_share,delivery_charge,total,
      customer_name,customer_phone,customer_address,customer_area,coupon_discount)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, prof.user_id, shop?.id || null, p.id,
      p.name_bn || p.name_en, qty, sell, buy, money(profit - couponDiscount), commission, money(profit - baseCommission),
      delivery, money(sell - couponDiscount + delivery), name, phone, address, area, couponDiscount);
    try { notify(prof.user_id, 'New reseller order', 'নতুন reseller order', `${code}: call the customer to confirm.`, `${code} — ক্রেতাকে কল করে confirm করো।`, '/reseller'); } catch {}
    res.status(201).json({ ok: true, code, total: money(sell - couponDiscount + delivery),
      coupon_discount: couponDiscount, id: Number(info.lastInsertRowid) });
  });

  /* ---------- reseller account ---------- */
  app.post('/api/reseller/join', requireUser, (req, res) => {
    let prof = profileOf(req.user.id);
    if (!prof) {
      let code;
      do { code = 'RL' + crypto.randomBytes(3).toString('hex').toUpperCase(); }
      while (db.prepare('SELECT 1 FROM reseller_profiles WHERE code=?').get(code));
      db.prepare('INSERT INTO reseller_profiles(user_id,code,bkash_number) VALUES(?,?,?)')
        .run(req.user.id, code, String(req.body?.bkash_number || req.user.pay_number || '').slice(0, 15) || null);
      prof = profileOf(req.user.id);
    }
    res.json({ profile: prof, earnings: earnings(req.user.id) });
  });
  app.get('/api/reseller/me', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.json({ profile: null });
    const clicks = db.prepare('SELECT COUNT(*) c FROM reseller_clicks WHERE reseller_id=?').get(req.user.id).c;
    const orders = db.prepare('SELECT * FROM reseller_orders WHERE reseller_id=? ORDER BY id DESC LIMIT 200')
      .all(req.user.id).map(resellerOrder);
    const joined_shops = db.prepare(`SELECT j.shop_id, j.status, s.slug shop_slug
      FROM reseller_shop_joins j JOIN reseller_shops s ON s.id=j.shop_id WHERE j.user_id=?`)
      .all(req.user.id);
    res.json({ profile: prof, earnings: earnings(req.user.id), clicks, orders, joined_shops });
  });
  /* Reseller calls the customer: confirmed / no_answer / refused.
     Only own orders. Refused cancels; confirmed unlocks system confirm. */
  app.post('/api/reseller/my/orders/:id/call', requireUser, (req, res) => {
    const o = db.prepare('SELECT * FROM reseller_orders WHERE id=? AND reseller_id=?')
      .get(num(req.params.id), req.user.id);
    if (!o) return res.status(404).json({ error: 'Order পাওয়া যায়নি' });
    const result = String(req.body?.result || '');
    if (!['confirmed', 'no_answer', 'refused'].includes(result))
      return res.status(400).json({ error: 'result ঠিক নেই' });
    if (['delivered', 'returned', 'cancelled'].includes(o.status))
      return res.status(400).json({ error: 'এই order শেষ হয়ে গেছে' });
    if (result === 'refused') {
      db.prepare(`UPDATE reseller_orders SET call_status='refused',status='cancelled',
        commission_status='cancelled',updated_at=? WHERE id=?`).run(nowISO(), o.id);
    } else if (result === 'confirmed') {
      db.prepare(`UPDATE reseller_orders SET call_status='confirmed',
        status=CASE WHEN status='new' THEN 'call_confirmed' ELSE status END,updated_at=? WHERE id=?`)
        .run(nowISO(), o.id);
    } else {
      db.prepare("UPDATE reseller_orders SET call_status='no_answer',updated_at=? WHERE id=?").run(nowISO(), o.id);
    }
    res.json({ order: resellerOrder(db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(o.id)) });
  });

  /* Reseller requests bKash payout (min 500, capped at payable). */
  app.post('/api/reseller/payout-request', requireUser, (req, res) => {
    const prof = profileOf(req.user.id);
    if (!prof) return res.status(404).json({ error: 'আগে reseller join করো' });
    const amount = money(req.body?.amount);
    const payable = earnings(req.user.id).payable;
    if (amount < 500) return res.status(400).json({ error: 'Minimum payout BDT 500' });
    if (amount > payable) return res.status(400).json({ error: `Payable BDT ${payable} — এর বেশি request করা যাবে না` });
    const number = String(req.body?.number || prof.bkash_number || '').trim().slice(0, 15);
    if (!number) return res.status(400).json({ error: 'bKash number দাও' });
    const info = db.prepare(`INSERT INTO reseller_payout_requests(reseller_id,amount,number)
      VALUES(?,?,?)`).run(req.user.id, amount, number);
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
  });

  /* ---------- admin: full control, cost visible here only ---------- */
  app.get('/api/admin/reseller', requireAdmin, (_req, res) => {
    const shops = db.prepare('SELECT * FROM reseller_shops ORDER BY sort_order').all()
      .map(s => ({ ...publicShop(s), active: !!s.active }));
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
    res.json({ shops, orders, resellers, stats, payout_requests });
  });
  app.put('/api/admin/reseller/shops/:id', requireAdmin, (req, res) => {
    const s = db.prepare('SELECT * FROM reseller_shops WHERE id=?').get(num(req.params.id));
    if (!s) return res.status(404).json({ error: 'Shop not found' });
    const name = String(req.body?.name || s.name).trim().slice(0, 80) || s.name;
    const share = Math.min(100, Math.max(0, num(req.body?.profit_share_pct, s.profit_share_pct)));
    const active = req.body?.active === undefined ? s.active : (req.body.active ? 1 : 0);
    db.prepare('UPDATE reseller_shops SET name=?,profit_share_pct=?,active=? WHERE id=?')
      .run(name, share, active, s.id);
    audit(req.user.id, 'reseller.shop.update', 'reseller_shop', s.id, { name, share, active });
    res.json({ ok: true });
  });
  app.post('/api/admin/reseller/orders/:id/status', requireAdmin, (req, res) => {
    const o = db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(num(req.params.id));
    if (!o) return res.status(404).json({ error: 'Order not found' });
    const status = String(req.body?.status || '');
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'status ঠিক নেই' });
    /* Two-step rule (Huzaif): system confirm only after reseller call confirm. */
    if (['system_confirmed', 'supplier_ordered', 'shipped', 'delivered'].includes(status)
        && o.call_status !== 'confirmed')
      return res.status(400).json({ error: 'আগে reseller-এর কল confirm লাগবে' });
    let commissionStatus = o.commission_status;
    if (status === 'delivered') commissionStatus = 'confirmed';
    if (['returned', 'cancelled'].includes(status)) commissionStatus = 'cancelled';
    db.prepare(`UPDATE reseller_orders SET status=?,commission_status=?,admin_note=?,
      delivered_at=CASE WHEN ?='delivered' THEN ? ELSE delivered_at END,updated_at=? WHERE id=?`)
      .run(status, commissionStatus, String(req.body?.admin_note || o.admin_note || '').slice(0, 400) || null,
        status, nowISO(), nowISO(), o.id);
    audit(req.user.id, 'reseller.order.status', 'reseller_order', o.id, { from: o.status, to: status });
    try { notify(o.reseller_id, 'Reseller order update', 'Reseller order update', `${o.code}: ${status}`, `${o.code}: ${status}`, '/reseller'); } catch {}
    res.json({ ok: true, order: db.prepare('SELECT * FROM reseller_orders WHERE id=?').get(o.id) });
  });
  app.post('/api/admin/reseller/payouts', requireAdmin, (req, res) => {
    const userId = num(req.body?.reseller_id);
    const prof = profileOf(userId);
    if (!prof) return res.status(404).json({ error: 'Reseller পাওয়া যায়নি' });
    const amount = money(req.body?.amount);
    const payable = earnings(userId).payable;
    if (amount <= 0 || amount > payable)
      return res.status(400).json({ error: `Payable ৳${payable} — এর বেশি দেওয়া যাবে না` });
    const info = db.prepare(`INSERT INTO reseller_payouts(reseller_id,amount,method,number,note)
      VALUES(?,?,?,?,?)`).run(userId, amount, 'bkash',
      String(req.body?.number || prof.bkash_number || '').slice(0, 15) || null,
      String(req.body?.note || '').slice(0, 200) || null);
    audit(req.user.id, 'reseller.payout', 'user', userId, { amount });
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), earnings: earnings(userId) });
  });
}
