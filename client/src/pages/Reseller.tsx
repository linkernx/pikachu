import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth, useToast } from '../lib/store';

/* Reseller Network (Huzaif 2026-12-19): Awin-like system on RibhLife.
   10 niche shops, reseller link/coupon, two-step confirm
   (reseller call -> RibhLife system confirm), delivered commission. */

const tk = (v: any) => '৳' + Math.round(Number(v || 0)).toLocaleString('en-IN');
const STATUS_BN: Record<string, string> = {
  new: 'নতুন — কল বাকি', call_confirmed: 'কল confirm হয়েছে',
  system_confirmed: 'System confirm হয়েছে', supplier_ordered: 'Supplier-এ order হয়েছে',
  shipped: 'পাঠানো হয়েছে', delivered: 'Delivered', returned: 'Return', cancelled: 'বাতিল',
};

export default function Reseller() {
  const { shopSlug } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [shops, setShops] = useState<any[]>([]);
  const [shop, setShop] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [admin, setAdmin] = useState<any>(null);
  const [tab, setTab] = useState<'shops' | 'mine' | 'admin'>('shops');
  const [bkash, setBkash] = useState('');

  const loadMe = () => { if (user) api.get('/api/reseller/me').then(setMe).catch(() => {}); };
  const loadAdmin = () => { if (user?.role === 'admin') api.get('/api/admin/reseller').then(setAdmin).catch(() => {}); };
  useEffect(() => { api.get('/api/reseller/shops').then(r => setShops(r.shops)).catch(() => {}); }, []);
  useEffect(() => { loadMe(); loadAdmin(); }, [user?.id]);
  useEffect(() => {
    if (!shopSlug) { setShop(null); setProducts([]); return; }
    api.get(`/api/reseller/shops/${shopSlug}/products`)
      .then(r => { setShop(r.shop); setProducts(r.products); setTab('shops'); })
      .catch(() => toast.push('Shop পাওয়া যায়নি', 'error'));
  }, [shopSlug]);

  const join = async () => {
    try { const r = await api.post('/api/reseller/join', { bkash_number: bkash }); setMe((m: any) => ({ ...m, ...r })); loadMe(); toast.push('Reseller account তৈরি হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const copy = (text: string) => { navigator.clipboard?.writeText(text); toast.push('Copy হয়েছে'); };
  const callResult = async (id: number, result: string) => {
    try { await api.post(`/api/reseller/my/orders/${id}/call`, { result }); loadMe(); toast.push('Save হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const adminStatus = async (id: number, status: string) => {
    try { await api.post(`/api/admin/reseller/orders/${id}/status`, { status }); loadAdmin(); toast.push('Order update হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const payout = async (r: any) => {
    const amount = window.prompt(`${r.full_name} — payable ${tk(r.earnings.payable)}। কত টাকা bKash payment দিলে?`, String(Math.round(r.earnings.payable)));
    if (!amount) return;
    try { await api.post('/api/admin/reseller/payouts', { reseller_id: r.user_id, amount: Number(amount) }); loadAdmin(); toast.push('Payment save হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const code = me?.profile?.code;

  return (
    <div className="container-app py-6">
      <div className="rounded-3xl bg-forest-900 p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">RibhLife Reseller Network</p>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-4xl">নিজে কিনতে হবে না — link share করো, delivered হলে commission</h1>
        <p className="mt-2 max-w-2xl text-sm text-emerald-100">
          ১০টা আলাদা shop থেকে product বেছে নিজের link/coupon দিয়ে post করো। Order এলে ক্রেতাকে কল করে confirm করবে তুমি,
          তারপর RibhLife system-এ confirm করে delivery পর্যন্ত সব manage করবে। Commission শুধু delivered order-এ, bKash-এ payment।
        </p>
        {code
          ? <p className="mt-4 inline-block rounded-xl bg-white/10 px-4 py-2 text-sm font-bold">তোমার coupon code: {code}</p>
          : user
            ? <div className="mt-4 flex flex-wrap gap-2">
                <input value={bkash} onChange={e => setBkash(e.target.value)} placeholder="bKash number"
                  className="rounded-xl px-3 py-2 text-sm text-slate-900" />
                <button onClick={join} className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-extrabold text-forest-900">Reseller হিসেবে join করো</button>
              </div>
            : <Link to="/login?next=/reseller" className="mt-4 inline-block rounded-xl bg-amber-400 px-4 py-2 text-sm font-extrabold text-forest-900">Login করে join করো</Link>}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {([['shops', '🏬 ১০টা Shop'], ['mine', '📦 আমার Order ও Commission']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${tab === k ? 'bg-forest-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>{label}</button>
        ))}
        {user?.role === 'admin' && (
          <button onClick={() => setTab('admin')}
            className={`rounded-full px-4 py-2 text-sm font-bold ${tab === 'admin' ? 'bg-forest-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>🛠 Admin Control</button>
        )}
      </div>

      {tab === 'shops' && !shop && (
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map(s => (
            <Link key={s.id} to={`/reseller/${s.slug}`} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md">
              <div className="flex items-start justify-between">
                <span className="text-3xl">{s.icon}</span>
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">লাভের {s.profit_share_pct}% commission</span>
              </div>
              <h2 className="mt-2 text-lg font-extrabold text-slate-900">{s.name}</h2>
              <p className="text-sm text-slate-500">{s.niche_bn} · {s.product_count}টা product</p>
              <p className="mt-3 text-sm font-bold text-forest-800">Product দেখো →</p>
            </Link>
          ))}
          {!shops.length && <p className="text-sm text-slate-500">Shop load হচ্ছে…</p>}
        </div>
      )}

      {tab === 'shops' && shop && (
        <div className="mt-5">
          <Link to="/reseller" className="text-sm font-bold text-forest-800">← সব shop</Link>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900">{shop.icon} {shop.name}</h2>
          <p className="text-sm text-slate-500">{shop.niche_bn} · লাভের {shop.profit_share_pct}% তোমার commission</p>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {products.map(p => (
              <div key={p.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                <img src={p.images?.[0] || ''} alt={p.name_bn || p.name_en} className="aspect-square w-full object-contain bg-slate-50" loading="lazy" />
                <div className="p-3">
                  <p className="line-clamp-2 text-sm font-bold text-slate-900">{p.name_bn || p.name_en}</p>
                  <p className="mt-1 text-sm font-extrabold text-forest-800">{tk(p.price)}</p>
                  {p.commission_tk != null && <p className="text-xs font-bold text-emerald-600">তোমার commission: {tk(p.commission_tk)}</p>}
                  {code ? (
                    <div className="mt-2 flex flex-col gap-1.5">
                      <button onClick={() => copy(`${window.location.origin}/r/${code}/${p.slug}`)}
                        className="rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-bold text-white">Tracking link copy</button>
                      <button onClick={() => copy(`${p.name_bn || p.name_en} — ${tk(p.price)}\nOrder: ${window.location.origin}/r/${code}/${p.slug}\nCoupon: ${code}`)}
                        className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">Caption copy</button>
                    </div>
                  ) : <p className="mt-2 text-xs text-slate-500">Link পেতে reseller join করো</p>}
                </div>
              </div>
            ))}
          </div>
          {!products.length && <p className="mt-4 text-sm text-slate-500">এই shop-এ এখনো product বসানো হয়নি।</p>}
        </div>
      )}

      {tab === 'mine' && (
        <div className="mt-5">
          {!user && <p className="text-sm text-slate-600"><Link className="font-bold text-forest-800" to="/login?next=/reseller">Login করো</Link> — তারপর নিজের order দেখবে।</p>}
          {user && !code && <p className="text-sm text-slate-600">আগে উপরে থেকে reseller join করো।</p>}
          {code && me && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[['Click', me.clicks], ['অপেক্ষায় commission', tk(me.earnings.pending)],
                  ['Confirmed commission', tk(me.earnings.confirmed)], ['Payment পেয়েছো', tk(me.earnings.paid)],
                  ['Payable', tk(me.earnings.payable)]].map(([label, v]) => (
                  <div key={label as string} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                    <p className="text-xs font-bold text-slate-500">{label}</p>
                    <p className="mt-1 text-lg font-extrabold text-slate-900">{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-3">
                {me.orders.map((o: any) => (
                  <div key={o.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-extrabold text-slate-900">{o.code} · {o.product_name}</p>
                      <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">{STATUS_BN[o.status] || o.status}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{o.customer_name} · {o.customer_phone} · {o.customer_address}</p>
                    <p className="text-sm text-slate-600">মোট {tk(o.total)} · তোমার commission {tk(o.commission)} ({o.commission_status})</p>
                    {!['delivered', 'returned', 'cancelled'].includes(o.status) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a href={`tel:${o.customer_phone}`} className="rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-bold text-white">📞 কল করো</a>
                        <button onClick={() => callResult(o.id, 'confirmed')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">ক্রেতা confirm করেছে</button>
                        <button onClick={() => callResult(o.id, 'no_answer')} className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">ধরেনি</button>
                        <button onClick={() => callResult(o.id, 'refused')} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">নেবে না</button>
                      </div>
                    )}
                  </div>
                ))}
                {!me.orders.length && <p className="text-sm text-slate-500">এখনো order আসেনি। Link share করো।</p>}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'admin' && admin && (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['মোট order', admin.stats.orders], ['Delivered', admin.stats.delivered],
              ['Return', admin.stats.returned], ['Reseller payable', tk(admin.stats.commission_payable)],
              ['আমাদের লাভ (delivered)', tk(admin.stats.network_profit_delivered)]].map(([label, v]) => (
              <div key={label as string} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <p className="text-xs font-bold text-slate-500">{label}</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{v}</p>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            {admin.orders.map((o: any) => (
              <div key={o.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-extrabold text-slate-900">{o.code} · {o.product_name} · {o.shop_name || ''}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">{STATUS_BN[o.status] || o.status}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">Reseller: {o.reseller_name} ({o.reseller_code}) · কল: {o.call_status}</p>
                <p className="text-sm text-slate-600">{o.customer_name} · {o.customer_phone} · {o.customer_address}</p>
                <p className="text-sm text-slate-600">Sell {tk(o.sell_price)} · কেনা {o.buy_cost == null ? '—' : tk(o.buy_cost)} · লাভ {tk(o.profit)} ·
                  Reseller {tk(o.commission)} · আমাদের {tk(o.network_share)}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[['system_confirmed', 'System confirm'], ['supplier_ordered', 'Supplier order'],
                    ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['returned', 'Return'], ['cancelled', 'বাতিল']].map(([s, label]) => (
                    <button key={s} onClick={() => adminStatus(o.id, s)}
                      className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-forest-900 hover:text-white">{label}</button>
                  ))}
                </div>
              </div>
            ))}
            {!admin.orders.length && <p className="text-sm text-slate-500">এখনো reseller order নেই।</p>}
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900">Reseller payment</h3>
            <div className="mt-2 space-y-2">
              {admin.resellers.map((r: any) => (
                <div key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
                  <p className="text-sm font-bold text-slate-900">{r.full_name} ({r.code}) · payable {tk(r.earnings.payable)}</p>
                  <button disabled={r.earnings.payable <= 0} onClick={() => payout(r)}
                    className="rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">bKash payment দিলাম</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* Buyer landing from a reseller tracking link: COD order form. */
export function ResellerOrder() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [product, setProduct] = useState<any>(null);
  const [form, setForm] = useState({ customer_name: '', customer_phone: '', customer_address: '', customer_area: 'outside', qty: 1 });
  const [done, setDone] = useState('');
  const ref = params.get('ref') || '';
  useEffect(() => { api.get(`/api/products/${slug}`).then(setProduct).catch(() => {}); }, [slug]);
  const submit = async () => {
    try {
      const r = await api.post('/api/reseller/orders', { ...form, product_id: product.id, reseller_code: ref });
      setDone(r.code);
    } catch (e: any) { toast.push(e.message || 'Order হয়নি', 'error'); }
  };
  if (done) return (
    <div className="container-app py-16 text-center">
      <p className="text-5xl">✅</p>
      <h1 className="mt-3 text-2xl font-extrabold text-slate-900">Order হয়েছে: {done}</h1>
      <p className="mt-2 text-sm text-slate-600">কল করে confirm করা হবে। ক্যাশ অন ডেলিভারি।</p>
      <button onClick={() => navigate('/')} className="mt-5 rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">Home</button>
    </div>
  );
  if (!product) return <div className="container-app py-16 text-center text-sm text-slate-500">Product load হচ্ছে…</div>;
  const input = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm';
  return (
    <div className="container-app py-6">
      <div className="mx-auto grid max-w-3xl gap-5 sm:grid-cols-2">
        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <img src={product.images?.[0] || ''} alt={product.name_bn || product.name_en} className="aspect-square w-full object-contain bg-slate-50" />
          <div className="p-4">
            <h1 className="font-extrabold text-slate-900">{product.name_bn || product.name_en}</h1>
            <p className="mt-1 text-lg font-extrabold text-forest-800">{tk(product.price)}</p>
            <p className="text-xs text-slate-500">Delivery charge: ঢাকায় ৳60, ঢাকার বাইরে ৳120 · ক্যাশ অন ডেলিভারি</p>
          </div>
        </div>
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <h2 className="font-extrabold text-slate-900">Order করো</h2>
          <div className="mt-3 space-y-3">
            <input className={input} placeholder="তোমার নাম" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} />
            <input className={input} placeholder="Mobile number" value={form.customer_phone} onChange={e => setForm({ ...form, customer_phone: e.target.value })} />
            <textarea className={input} placeholder="পুরো ঠিকানা" value={form.customer_address} onChange={e => setForm({ ...form, customer_address: e.target.value })} />
            <select className={input} value={form.customer_area} onChange={e => setForm({ ...form, customer_area: e.target.value })}>
              <option value="outside">ঢাকার বাইরে</option><option value="dhaka">ঢাকার ভিতরে</option>
            </select>
            <button onClick={submit} className="w-full rounded-xl bg-forest-900 py-3 text-sm font-extrabold text-white">Order confirm করো</button>
          </div>
        </div>
      </div>
    </div>
  );
}
