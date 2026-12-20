import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Plus, Store, Truck } from 'lucide-react';
import { api } from '../lib/api';

/* External shop owner panel (Huzaif 2026-12-20): FB/TikTok sellers with
   no website. Owner uploads products, sets commission per product
   (reseller 70% / RibhLife 30%), packs & delivers orders themself.
   No join fee. Delivered only commission; return = no commission. */
const tk = (n: any) => '৳' + Number(n || 0).toLocaleString('en-IN');
const NEXT: Record<string, [string, string][]> = {
  new: [['supplier_ordered', 'Packing শুরু'], ['cancelled', 'Cancel']],
  call_confirmed: [['supplier_ordered', 'Packing শুরু'], ['cancelled', 'Cancel']],
  system_confirmed: [['supplier_ordered', 'Packing শুরু'], ['cancelled', 'Cancel']],
  supplier_ordered: [['shipped', 'Courier-এ দিয়েছি (Shipped)'], ['cancelled', 'Cancel']],
  shipped: [['delivered', 'Delivered'], ['returned', 'Returned']],
  delivered: [['returned', 'Returned']],
};
const STATUS_BN: Record<string, string> = { new: 'নতুন', call_confirmed: 'কল confirm', system_confirmed: 'Confirm',
  supplier_ordered: 'Packing', shipped: 'Shipped', delivered: 'Delivered', returned: 'Returned', cancelled: 'Cancelled' };

export default function ShopOwner() {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', price: '', commission: '', stock: '10', desc: '', images: [] as string[] });
  const [editId, setEditId] = useState<number | null>(null);
  const load = () => api.get('/api/shop-owner/me').then(setData)
    .catch((e: any) => setErr(e?.status === 401 ? 'login' : (e?.message || 'Load হয়নি')));
  useEffect(() => { load(); }, []);
  const upload = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setMsg('ছবি 2 MB-এর নিচে দাও'); return; }
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file);
    });
    try {
      const r = await api.post('/api/brand-applications/logo', { filename: file.name, data_url: dataUrl });
      setForm(f => ({ ...f, images: [...f.images, r.url].slice(0, 8) }));
    } catch (e: any) { setMsg(e?.message || 'ছবি upload হয়নি'); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true); setMsg('');
    const body = { name: form.name, price: Number(form.price), commission: Number(form.commission),
      stock: Number(form.stock), desc: form.desc, images: form.images };
    try {
      if (editId) await api.put(`/api/shop-owner/products/${editId}`, body);
      else await api.post('/api/shop-owner/products', body);
      setMsg(editId ? 'Product update হয়েছে' : 'Product যোগ হয়েছে — reseller-রা এখন share করতে পারবে');
      setForm({ name: '', price: '', commission: '', stock: '10', desc: '', images: [] }); setEditId(null);
      load();
    } catch (e2: any) { setMsg(e2?.message || 'হয়নি, আবার চেষ্টা করুন'); }
    finally { setBusy(false); }
  };
  const act = async (fn: () => Promise<any>, ok: string) => {
    try { await fn(); setMsg(ok); load(); } catch (e: any) { setMsg(e?.message || 'হয়নি'); }
  };
  if (err === 'login') return (
    <div className="container-app py-16 text-center" style={{ maxWidth: 700 }}>
      <p className="text-lg font-extrabold text-[#0b3436]">Shop panel-এ যেতে login করুন</p>
      <Link to={`/login?next=${encodeURIComponent('/shop-owner')}`}
        className="mt-4 inline-block rounded-full bg-[#087f72] px-6 py-3 font-extrabold text-white">Login করুন</Link>
    </div>);
  if (!data) return <div className="container-app py-16 text-center font-bold text-[#5b7377]">{err || 'লোড হচ্ছে…'}</div>;
  if (!data.shop) return (
    <div className="container-app py-16 text-center" style={{ maxWidth: 700 }}>
      <Store className="mx-auto text-[#087f72]" size={40} />
      <p className="mt-3 text-lg font-extrabold text-[#0b3436]">
        {data.application?.status === 'pending' ? 'আপনার shop আবেদন যাচাই চলছে — approval হলেই panel চালু হবে'
          : data.application?.status === 'rejected' ? 'আবেদনটি approved হয়নি — তথ্য ঠিক করে আবার আবেদন করুন'
          : 'আপনার এখনো RibhLife shop নেই'}</p>
      <p className="mt-2 text-[14px] font-semibold text-[#47665a]">Website না থাকলেও চলবে — Facebook/TikTok page থাকলেই আবেদন করা যায়। কোনো join fee নেই।</p>
      <Link to="/reseller-portal#brand-apply"
        className="mt-4 inline-block rounded-full bg-[#087f72] px-6 py-3 font-extrabold text-white">Shop-এর আবেদন করুন</Link>
    </div>);
  const shop = data.shop;
  const comm = Number(form.commission) || 0;
  return (
    <div className="container-app py-6" style={{ maxWidth: 1100 }}>
      <div className="rounded-3xl bg-gradient-to-r from-[#075e59] to-[#0b3436] p-6 text-white">
        <h1 className="flex items-center gap-2 text-[22px] font-black"><Store /> {shop.name}</h1>
        <p className="mt-1 text-[13.5px] font-semibold text-white/85">
          আপনার shop: <a className="underline" href={shop.url}>ribhlife.com{shop.url}</a> · Join fee নেই ·
          Packing ও delivery আপনাকেই করতে হবে · Commission শুধু delivered order-এ, return হলে নয়
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Product', data.stats.products], ['Order', data.stats.orders],
            ['Delivered বিক্রি', tk(data.stats.sales_delivered)], ['Deposit balance', tk(shop.deposit_balance)]]
            .map(([t, v]: any) => (
              <div key={t} className="rounded-2xl bg-white/12 p-3.5">
                <p className="text-[11px] font-bold text-white/75">{t}</p>
                <p className="text-[18px] font-black">{v}</p>
              </div>))}
        </div>
      </div>
      {msg && <p className="mt-4 rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13.5px] font-bold text-[#075e59]">{msg}</p>}

      <section className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-black text-[#0b3436]"><Plus size={19} className="text-[#087f72]" />
          {editId ? 'Product update করুন' : 'নতুন product যোগ করুন'}</h2>
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
            placeholder="Product-এর নাম *" className="rounded-2xl border border-[#cfe0dc] px-4 py-3 font-semibold outline-none focus:border-[#087f72] sm:col-span-2" />
          <input required inputMode="decimal" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })}
            placeholder="বিক্রির দাম (৳) *" className="rounded-2xl border border-[#cfe0dc] px-4 py-3 font-semibold outline-none focus:border-[#087f72]" />
          <input required inputMode="decimal" value={form.commission} onChange={e => setForm({ ...form, commission: e.target.value })}
            placeholder="প্রতি বিক্রিতে commission (৳) *" className="rounded-2xl border border-[#cfe0dc] px-4 py-3 font-semibold outline-none focus:border-[#087f72]" />
          {comm > 0 && <p className="text-[13px] font-bold text-[#47665a] sm:col-span-2">
            Commission {tk(comm)} ভাগ হবে: Reseller পাবে {tk(Math.round(comm * 0.7))} (70%) · RibhLife পাবে {tk(Math.round(comm * 0.3))} (30%)।
            বাকি টাকা আপনার। শুধু delivered হলেই কাটবে।</p>}
          <input inputMode="numeric" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })}
            placeholder="Stock কয়টা" className="rounded-2xl border border-[#cfe0dc] px-4 py-3 font-semibold outline-none focus:border-[#087f72]" />
          <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-[#9fc6bf] bg-[#f4f7f7] px-4 py-3 text-[13.5px] font-bold text-[#33565a]">
            {form.images.length ? `${form.images.length}টা ছবি দেওয়া হয়েছে — আরও যোগ করুন` : 'Product-এর আসল ছবি upload করুন *'}
            <input type="file" accept="image/*" className="hidden" onChange={e => upload(e.target.files?.[0])} />
          </label>
          {!!form.images.length && <div className="flex gap-2 sm:col-span-2">
            {form.images.map((src, i) => <img key={i} src={src} alt="" className="h-16 w-16 rounded-xl object-contain bg-[#f4f7f7]" />)}
          </div>}
          <textarea value={form.desc} onChange={e => setForm({ ...form, desc: e.target.value })} rows={3}
            placeholder="Product সম্পর্কে লিখুন (size, color, কী কী আছে)" className="rounded-2xl border border-[#cfe0dc] px-4 py-3 font-semibold outline-none focus:border-[#087f72] sm:col-span-2" />
          <button disabled={busy} className="rounded-full bg-[#087f72] py-3.5 font-extrabold text-white disabled:opacity-60 sm:col-span-2">
            {busy ? 'পাঠানো হচ্ছে…' : editId ? 'Update করুন' : 'Product যোগ করুন'}</button>
          {editId && <button type="button" onClick={() => { setEditId(null); setForm({ name: '', price: '', commission: '', stock: '10', desc: '', images: [] }); }}
            className="font-bold text-[#5b7377] sm:col-span-2">বাতিল</button>}
        </form>
      </section>

      <section className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-black text-[#0b3436]"><Package size={19} className="text-[#087f72]" /> আমার product</h2>
        <div className="mt-3 divide-y divide-[#eef3f1]">
          {data.products.map((p: any) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              {p.images?.[0] && <img src={p.images[0]} alt="" className="h-14 w-14 rounded-xl object-contain bg-[#f4f7f7]" />}
              <div className="min-w-[180px] flex-1">
                <p className="font-extrabold text-[#0b3436]">{p.name_bn} {p.status !== 'active' && <span className="text-[11px] text-red-600">(লুকানো)</span>}</p>
                <p className="text-[12.5px] font-semibold text-[#5b7377]">দাম {tk(p.price)} · Stock {p.stock} · বিক্রি {p.sold} ·
                  Commission {tk(p.owner_commission)} (Reseller {tk(p.reseller_gets)})</p>
              </div>
              <button onClick={() => { setEditId(p.id); setForm({ name: p.name_bn, price: String(p.price),
                commission: String(p.owner_commission), stock: String(p.stock), desc: p.desc_bn || '', images: p.images || [] });
                window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className="rounded-xl border border-[#dce8e6] px-3.5 py-2 text-[12.5px] font-extrabold">Edit</button>
              <button onClick={() => act(() => api.del(`/api/shop-owner/products/${p.id}`), 'Product লুকানো হয়েছে')}
                className="rounded-xl bg-red-50 px-3.5 py-2 text-[12.5px] font-extrabold text-red-700">লুকান</button>
            </div>))}
          {!data.products.length && <p className="py-3 text-[13.5px] font-semibold text-[#5b7377]">এখনো product নেই — উপরে প্রথম product যোগ করুন।</p>}
        </div>
      </section>

      <section className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[17px] font-black text-[#0b3436]"><Truck size={19} className="text-[#087f72]" /> আমার order (packing/delivery আপনার)</h2>
        <div className="mt-3 space-y-3">
          {data.orders.map((o: any) => (
            <article key={o.id} className="rounded-2xl border border-[#dce8e6] p-4">
              <div className="flex flex-wrap items-start gap-3">
                {o.product_image && <img src={o.product_image} alt="" className="h-14 w-14 rounded-xl object-contain bg-[#f4f7f7]" />}
                <div className="min-w-[220px] flex-1">
                  <p className="font-extrabold text-[#0b3436]">{o.code} · {o.product_name} × {o.qty}
                    <span className="ml-2 rounded-full bg-[#e8f6f3] px-2 py-0.5 text-[11px] font-extrabold text-[#075e59]">{STATUS_BN[o.status] || o.status}</span></p>
                  <p className="mt-1 text-[13px] font-semibold leading-relaxed text-[#47665a]">
                    {o.customer_name} · <a className="text-[#087f72] underline" href={`tel:${o.customer_phone}`}>{o.customer_phone}</a><br />
                    {o.customer_address} ({o.customer_area === 'dhaka' ? 'ঢাকার ভিতরে' : 'ঢাকার বাইরে'})<br />
                    মোট {tk(o.total)} (delivery {tk(o.delivery_charge)}) · আপনার পাওনা {tk(o.owner_gets)} ·
                    Commission {tk(o.owner_commission_total)} শুধু delivered হলে
                    {o.call_status !== 'confirmed' && <span className="block font-bold text-amber-700">Reseller-এর কল confirm বাকি — confirm না হলে packing করবেন না।</span>}
                  </p>
                </div>
              </div>
              {!!(NEXT[o.status] || []).length && <div className="mt-3 flex flex-wrap gap-2">
                {(NEXT[o.status] || []).map(([st, label]) => (
                  <button key={st} onClick={() => act(() => api.post(`/api/shop-owner/orders/${o.id}/status`, { status: st }),
                    `${o.code}: ${STATUS_BN[st] || st}`)}
                    className={`rounded-xl px-4 py-2.5 text-[12.5px] font-extrabold ${st === 'cancelled' || st === 'returned'
                      ? 'bg-red-50 text-red-700' : 'bg-[#087f72] text-white'}`}>{label}</button>))}
              </div>}
            </article>))}
          {!data.orders.length && <p className="text-[13.5px] font-semibold text-[#5b7377]">এখনো order আসেনি। Reseller-রা product share করলে order এখানে আসবে।</p>}
        </div>
      </section>
    </div>
  );
}
