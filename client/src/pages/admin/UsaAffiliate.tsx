import React, { useEffect, useState } from 'react';
import { Copy, Eye, Image as ImageIcon, Megaphone, MousePointerClick, Pencil, Plus, Trash2, Upload, Users } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useAuth, useToast, isOwnerUser } from '../../lib/store';
import { AdminHead, KPI, LoadError } from './ui';

/* USA Affiliate (2026-12-17, Huzaif): OWNER ONLY — only Abu Huzaifa's
   main admin sees this menu/route, and the server enforces requireOwner
   on every /api/admin/usa route (Rakib full admin + support get 403).
   Add/edit/delete USA products with picture + affiliate link, and see
   how many people viewed /usa and clicked each product. No price. */

type P = {
  id: number; name: string; category: string; section: string;
  affiliate_url: string; image_url: string; description: string;
  active: number; sort_order: number; clicks_today: number; clicks_total: number;
};
const SECTIONS = [{ v: 'amazon', label: 'Amazon' }];
const empty = { name: '', category: '', section: 'amazon', affiliate_url: '', image_url: '', description: '', active: true, sort_order: 0 };
type B = { id: number; title: string; subtitle: string; image_url: string; link_url: string; active: number; sort_order: number };
const emptyBanner = { title: '', subtitle: '', image_url: '', link_url: '', active: true, sort_order: 0 };
const CATS = ['Kitchen', 'Home', 'Beauty', 'Fashion'];
const input = 'w-full rounded-xl border border-[#d9e3df] bg-white px-3 py-2.5 text-[13px] outline-none focus:border-[#087f72]';
/* Direct product link for Pinterest pins (Huzaif 2026-12-18): pin
   destination = this link, customer lands on that exact product
   highlighted. Same slugify rule as client + server. */
const slugifyUsa = (v: string) => v.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const directLink = (p: P) => `https://ribhlife.com/usa/p/${slugifyUsa(p.name)}`;
const label = 'mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#52666a]';

export default function UsaAffiliate() {
  const { user } = useAuth();
  const { push: toast } = useToast();
  const [data, setData] = useState<{ products: P[]; banners?: B[]; settings?: any; stats: any } | null>(null);
  const [error, setError] = useState<any>(null);
  const [form, setForm] = useState<any>(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [bForm, setBForm] = useState<any>(emptyBanner);
  const [bEditId, setBEditId] = useState<number | null>(null);
  const [bSaving, setBSaving] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [sSaving, setSSaving] = useState(false);
  const [bulk, setBulk] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = () => api.get('/api/admin/usa').then(d => {
    setData(d); setError(null);
    setSettings((prev: any) => prev ?? { announcement: d.settings?.announcement || '', gifts_title: d.settings?.gifts_title || '',
      category_images: { ...(d.settings?.category_images || {}) } });
  }).catch(setError);
  const owner = isOwnerUser(user);
  useEffect(() => { if (owner) load(); }, [owner]);

  if (!owner) return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-4xl">🔒</p>
      <h1 className="mt-3 text-lg font-extrabold text-[#0b3436]">শুধু Owner-এর জন্য</h1>
      <p className="mt-1 text-[12.5px] text-[#52666a]">USA Affiliate শুধু Abu Huzaifa-র main admin account থেকে চালানো যাবে।</p>
    </div>
  );
  if (error && !data) return <LoadError error={error} onRetry={load} />;

  /* Resize on the phone before upload so pictures stay light (bandwidth). */
  const pickImage = async (file?: File | null, apply?: (url: string) => void) => {
    if (!file) return;
    setUploading(true);
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const r = await api.post<{ url: string }>('/api/admin/usa/media', { filename: file.name, data_url: dataUrl });
      if (apply) apply(r.url); else setForm((f: any) => ({ ...f, image_url: r.url }));
      toast('ছবি upload হয়েছে');
    } catch (e: any) {
      toast(e instanceof ApiError ? (e.data?.error || e.message) : 'ছবি upload হয়নি', 'error');
    } finally { setUploading(false); }
  };

  const save = async () => {
    if (!form.name.trim()) return toast('Product-এর নাম দাও', 'error');
    if (!/^https:\/\//.test(form.affiliate_url.trim())) return toast('Affiliate link https:// দিয়ে শুরু হতে হবে', 'error');
    setSaving(true);
    try {
      const payload = { ...form, section: 'amazon' };
      if (editId) await api.put(`/api/admin/usa/products/${editId}`, payload);
      else await api.post('/api/admin/usa/products', payload);
      toast(editId ? 'Product update হয়েছে' : 'Product add হয়েছে — /usa page-এ দেখা যাবে');
      setForm(empty); setEditId(null); load();
    } catch (e: any) {
      toast(e instanceof ApiError ? (e.data?.error || e.message) : 'Save হয়নি', 'error');
    } finally { setSaving(false); }
  };
  const edit = (p: P) => {
    setEditId(p.id);
    setForm({ name: p.name, category: p.category, section: 'amazon', affiliate_url: p.affiliate_url,
      image_url: p.image_url, description: p.description, active: !!p.active, sort_order: p.sort_order });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const toggle = async (p: P) => {
    try { await api.put(`/api/admin/usa/products/${p.id}`, { ...p, section: 'amazon', active: !p.active }); load(); }
    catch (e: any) { toast(e?.data?.error || 'হয়নি', 'error'); }
  };
  const remove = async (p: P) => {
    if (!window.confirm(`"${p.name}" delete করবে? Click হিসাবও মুছে যাবে।`)) return;
    try { await api.del(`/api/admin/usa/products/${p.id}`); toast('Delete হয়েছে'); load(); }
    catch (e: any) { toast(e?.data?.error || 'Delete হয়নি', 'error'); }
  };


  const asinOf=(v:string)=>{const m=v.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i)||v.match(/\b([A-Z0-9]{10})\b/i);return m?m[1].toUpperCase():'';};
  const nameFromUrl=(v:string)=>{try{const parts=new URL(v).pathname.split('/').filter(Boolean);const i=parts.findIndex(x=>['dp','gp'].includes(x));const slug=(i>0?parts[i-1]:parts[0]||'Amazon Product').replace(/-/g,' ');return slug.replace(/\b\w/g,c=>c.toUpperCase());}catch{return 'Amazon Product';}};
  const bulkImport=async()=>{
    const lines=bulk.split(/\n+/).map(x=>x.trim()).filter(Boolean);
    if(!lines.length) return toast('Amazon product link/ASIN বসাও','error');
    setBulkBusy(true); let ok=0,skip=0;
    const existing=new Set(products.map(p=>p.affiliate_url));
    for(const line of lines){
      const parts=line.split('|').map(x=>x.trim());
      const source=parts.find(x=>asinOf(x))||parts[0];
      const asin=asinOf(source);
      if(!asin){skip++;continue;}
      const affiliate=`https://www.amazon.com/dp/${asin}/?tag=ribhlife26-20`;
      if(existing.has(affiliate)){skip++;continue;}
      const name=(parts.length>1&&!asinOf(parts[0])?parts[0]:nameFromUrl(source));
      const category=parts[2]||'Home Finds';
      const image=parts.find(x=>/^https:\/\//.test(x)&&x!==source)||'';
      try{await api.post('/api/admin/usa/products',{name,category,section:'amazon',affiliate_url:affiliate,image_url:image,description:'',active:true,sort_order:0});ok++;existing.add(affiliate);}catch{skip++;}
    }
    setBulkBusy(false); setBulk(''); load();
    toast(`${ok}টা product automation-এ add হয়েছে${skip?`, ${skip}টা skip`:''}`);
  };

  const saveBanner = async () => {
    if (!bForm.title.trim()) return toast('Banner-এর title দাও', 'error');
    setBSaving(true);
    try {
      if (bEditId) await api.put(`/api/admin/usa/banners/${bEditId}`, bForm);
      else await api.post('/api/admin/usa/banners', bForm);
      toast(bEditId ? 'Banner update হয়েছে' : 'Banner add হয়েছে — /usa carousel-এ দেখা যাবে');
      setBForm(emptyBanner); setBEditId(null); load();
    } catch (e: any) {
      toast(e instanceof ApiError ? (e.data?.error || e.message) : 'Banner save হয়নি', 'error');
    } finally { setBSaving(false); }
  };
  const editBanner = (b: B) => {
    setBEditId(b.id);
    setBForm({ title: b.title, subtitle: b.subtitle, image_url: b.image_url, link_url: b.link_url, active: !!b.active, sort_order: b.sort_order });
  };
  const toggleBanner = async (b: B) => {
    try { await api.put(`/api/admin/usa/banners/${b.id}`, { ...b, active: !b.active }); load(); }
    catch (e: any) { toast(e?.data?.error || 'হয়নি', 'error'); }
  };
  const removeBanner = async (b: B) => {
    if (!window.confirm(`"${b.title}" banner delete করবে?`)) return;
    try { await api.del(`/api/admin/usa/banners/${b.id}`); toast('Banner delete হয়েছে'); load(); }
    catch (e: any) { toast(e?.data?.error || 'Delete হয়নি', 'error'); }
  };
  const saveSettings = async () => {
    if (!settings) return;
    setSSaving(true);
    try {
      const r = await api.put<any>('/api/admin/usa/settings', settings);
      setSettings({ announcement: r.settings?.announcement || '', gifts_title: r.settings?.gifts_title || '',
        category_images: { ...(r.settings?.category_images || {}) } });
      toast('Page settings save হয়েছে — /usa page-এ দেখা যাবে');
    } catch (e: any) {
      toast(e instanceof ApiError ? (e.data?.error || e.message) : 'Save হয়নি', 'error');
    } finally { setSSaving(false); }
  };
  const uploadBtn = (apply: (url: string) => void) => (
    <label className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2.5 text-[12px] font-bold text-white ${uploading ? 'bg-[#b9cdc9]' : 'bg-[#087f72] hover:bg-[#065f56]'}`}>
      <Upload size={13} /> {uploading ? 'Upload হচ্ছে…' : 'ছবি upload করো'}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={uploading}
        onChange={e => pickImage(e.target.files?.[0], apply)} />
    </label>
  );

  const s = data?.stats || {};
  const products = data?.products || [];
  const banners = data?.banners || [];
  return (
    <div>
      <AdminHead title="Ribhly — USA Affiliate" sub="শুধু তোমার (Owner) জন্য — /usa page-এর product, link, ছবি এখান থেকে বদলাও। দাম লেখা যাবে না।" />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <KPI label="USA page view — আজ" value={s.views_today ?? '…'} sub={`মোট ${s.views_total ?? '…'}`} tone="green" />
        <KPI label="USA visitor — আজ" value={s.visitors_today ?? '…'} sub={`মোট ${s.visitors_total ?? '…'}`} />
        <KPI label="Product click — আজ" value={s.clicks_today ?? '…'} sub={`মোট ${s.clicks_total ?? '…'}`} tone="amber" />
        <KPI label="USA product" value={products.length} sub={`${products.filter(p => p.active).length}টা live`} />
      </div>
      <p className="mt-2 flex items-center gap-3 text-[11px] text-[#52666a]">
        <span className="flex items-center gap-1"><Eye size={12} /> View = /usa page খোলা</span>
        <span className="flex items-center gap-1"><Users size={12} /> Visitor = আলাদা মানুষ (anonymous)</span>
        <span className="flex items-center gap-1"><MousePointerClick size={12} /> Click = product link-এ চাপ</span>
      </p>


      <section className="mt-4 rounded-3xl border-2 border-[#087f72] bg-[#eef4f3] p-4 shadow-card">
        <h2 className="text-[15px] font-extrabold">Amazon Link Automation</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-[#52666a]">Amazon product link বা ASIN বসাও, এক লাইনে একটা। System নিজে তোমার tag <b>ribhlife26-20</b> দিয়ে affiliate link বানিয়ে USA page-এ product add করবে। নাম দিতে চাইলে: <b>Product Name | Amazon Link | Category | Image Link</b></p>
        <textarea className={`${input} mt-3`} rows={5} value={bulk} onChange={e=>setBulk(e.target.value)} placeholder={'https://www.amazon.com/.../dp/B00BAGTNAQ\nB07XYZ1234'} />
        <button onClick={bulkImport} disabled={bulkBusy} className="mt-3 rounded-xl bg-[#087f72] px-4 py-2.5 text-[13px] font-extrabold text-white disabled:bg-[#b9cdc9]">{bulkBusy?'Automation চলছে…':'Link বানিয়ে সব add করো'}</button>
      </section>

      <section className="mt-4 rounded-3xl border border-[#d9e3df] bg-white p-4 shadow-card">
        <h2 className="text-[15px] font-extrabold">{editId ? 'Product edit করো' : 'নতুন USA product add করো'}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className={label}>Product-এর নাম *</label>
            <input className={input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Yeokou Sherpa Hoodie" /></div>
          <div><label className={label}>Category</label>
            <input className={input} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Fashion Finds" /></div>
          <div><label className={label}>Section</label>
            <input className={input} value="Amazon" disabled readOnly /></div>
          <div><label className={label}>সাজানোর নম্বর (ছোট = আগে)</label>
            <input type="number" min={0} className={input} value={form.sort_order}
              onChange={e => setForm({ ...form, sort_order: Number(e.target.value) || 0 })} /></div>
          <div className="sm:col-span-2"><label className={label}>Affiliate link *</label>
            <input className={input} value={form.affiliate_url} onChange={e => setForm({ ...form, affiliate_url: e.target.value })}
              placeholder="https://link.amazon/..." /></div>
          <div className="sm:col-span-2"><label className={label}>Product-এর ছবি</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2.5 text-[12px] font-bold text-white ${uploading ? 'bg-[#b9cdc9]' : 'bg-[#087f72] hover:bg-[#065f56]'}`}>
                <Upload size={13} /> {uploading ? 'Upload হচ্ছে…' : 'ছবি upload করো'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={uploading}
                  onChange={e => pickImage(e.target.files?.[0])} />
              </label>
              <input className={`${input} min-w-[200px] flex-1`} value={form.image_url}
                onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="অথবা ছবির https:// link বসাও" />
              {form.image_url && <img src={form.image_url} alt="Preview" className="h-14 w-14 rounded-xl border border-[#d9e3df] object-contain" />}
            </div></div>
          <div className="sm:col-span-2"><label className={label}>ছোট বর্ণনা (Amazon card-এ দেখায়)</label>
            <textarea className={input} rows={2} value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })} placeholder="এক লাইনে product-টা কেন কাজের" /></div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] font-bold">
            <input type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} className="h-4 w-4" />
            Live দেখাও (/usa page-এ)
          </label>
          <button onClick={save} disabled={saving}
            className="ml-auto flex items-center gap-1.5 rounded-xl bg-[#0b3436] px-4 py-2.5 text-[13px] font-extrabold text-white disabled:bg-[#b9cdc9]">
            <Plus size={14} /> {saving ? 'Save হচ্ছে…' : editId ? 'Update করো' : 'Product add করো'}
          </button>
          {editId && <button onClick={() => { setEditId(null); setForm(empty); }}
            className="rounded-xl bg-[#e6f4f1] px-4 py-2.5 text-[13px] font-bold text-[#0b3436]">বাতিল</button>}
        </div>
      </section>

      <section className="mt-4 rounded-3xl border border-[#d9e3df] bg-white p-4 shadow-card">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold"><ImageIcon size={16} /> {bEditId ? 'Banner edit করো' : 'নতুন banner add করো'}</h2>
        <p className="mt-1 text-[12px] text-[#52666a]">Banner /usa page-এর উপরের carousel-এ যাবে (প্রথম hero banner-এর পরে)। নিজের banner add করলে আগের তৈরি banner গুলোর বদলে এগুলোই দেখাবে; সব বন্ধ/delete করলে আগের গুলো ফিরে আসবে।</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className={label}>Banner title *</label>
            <input className={input} value={bForm.title} onChange={e => setBForm({ ...bForm, title: e.target.value })} placeholder="Find it here." /></div>
          <div><label className={label}>দ্বিতীয় লাইন (subtitle)</label>
            <input className={input} value={bForm.subtitle} onChange={e => setBForm({ ...bForm, subtitle: e.target.value })} placeholder="Buy it on Amazon." /></div>
          <div><label className={label}>Banner link (click করলে কোথায় যাবে)</label>
            <input className={input} value={bForm.link_url} onChange={e => setBForm({ ...bForm, link_url: e.target.value })}
              placeholder="#top-picks বা https:// affiliate link" /></div>
          <div><label className={label}>সাজানোর নম্বর (ছোট = আগে)</label>
            <input type="number" min={0} className={input} value={bForm.sort_order}
              onChange={e => setBForm({ ...bForm, sort_order: Number(e.target.value) || 0 })} /></div>
          <div className="sm:col-span-2"><label className={label}>Banner-এর ছবি</label>
            <div className="flex flex-wrap items-center gap-2">
              {uploadBtn(url => setBForm((f: any) => ({ ...f, image_url: url })))}
              <input className={`${input} min-w-[200px] flex-1`} value={bForm.image_url}
                onChange={e => setBForm({ ...bForm, image_url: e.target.value })} placeholder="অথবা ছবির https:// link বসাও" />
              {bForm.image_url && <img src={bForm.image_url} alt="Banner preview" className="h-14 w-24 rounded-xl border border-[#d9e3df] object-cover" />}
            </div></div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] font-bold">
            <input type="checkbox" checked={bForm.active} onChange={e => setBForm({ ...bForm, active: e.target.checked })} className="h-4 w-4" />
            Live দেখাও (carousel-এ)
          </label>
          <button onClick={saveBanner} disabled={bSaving}
            className="ml-auto flex items-center gap-1.5 rounded-xl bg-[#0b3436] px-4 py-2.5 text-[13px] font-extrabold text-white disabled:bg-[#b9cdc9]">
            <Plus size={14} /> {bSaving ? 'Save হচ্ছে…' : bEditId ? 'Banner update করো' : 'Banner add করো'}
          </button>
          {bEditId && <button onClick={() => { setBEditId(null); setBForm(emptyBanner); }}
            className="rounded-xl bg-[#e6f4f1] px-4 py-2.5 text-[13px] font-bold text-[#0b3436]">বাতিল</button>}
        </div>
        {banners.length > 0 && (
          <div className="mt-4 space-y-2">
            {banners.map(b => (
              <article key={b.id} className={`flex items-center gap-3 rounded-2xl border border-[#d9e3df] bg-[#eef4f3] p-3 ${b.active ? '' : 'opacity-55'}`}>
                {b.image_url
                  ? <img src={b.image_url} alt={b.title} className="h-12 w-20 shrink-0 rounded-xl object-cover" loading="lazy" />
                  : <span className="grid h-12 w-20 shrink-0 place-items-center rounded-xl bg-[#e6f4f1] text-[10px] font-bold text-[#6b7f83]">ছবি নেই</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-extrabold">{b.title}{b.subtitle ? ` — ${b.subtitle}` : ''}</p>
                  <p className="truncate text-[11px] text-[#52666a]">{b.link_url || 'link নেই'} · নম্বর {b.sort_order}{b.active ? '' : ' · বন্ধ আছে'}</p>
                </div>
                <button onClick={() => toggleBanner(b)} className="shrink-0 rounded-lg bg-white px-2.5 py-2 text-[11px] font-extrabold text-[#0b3436]">
                  {b.active ? 'বন্ধ করো' : 'Live করো'}
                </button>
                <button onClick={() => editBanner(b)} aria-label="Edit banner" className="shrink-0 rounded-lg bg-white p-2 text-[#0b3436]"><Pencil size={14} /></button>
                <button onClick={() => removeBanner(b)} aria-label="Delete banner" className="shrink-0 rounded-lg bg-red-50 p-2 text-red-600"><Trash2 size={14} /></button>
              </article>
            ))}
          </div>
        )}
      </section>

      {settings && (
      <section className="mt-4 rounded-3xl border border-[#d9e3df] bg-white p-4 shadow-card">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold"><Megaphone size={16} /> Page settings</h2>
        <p className="mt-1 text-[12px] text-[#52666a]">খালি রাখলে আগের লেখা/ছবিই থাকবে।</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className={label}>উপরের announcement লেখা</label>
            <input className={input} value={settings.announcement}
              onChange={e => setSettings({ ...settings, announcement: e.target.value })}
              placeholder="Ribhly Picks · USA" /></div>
          <div><label className={label}>Gift section-এর title</label>
            <input className={input} value={settings.gifts_title}
              onChange={e => setSettings({ ...settings, gifts_title: e.target.value })}
              placeholder="Curated Gifts People Actually Use" /></div>
          {CATS.map(cat => (
            <div key={cat} className="sm:col-span-2"><label className={label}>{cat} category-র ছবি</label>
              <div className="flex flex-wrap items-center gap-2">
                {uploadBtn(url => setSettings((prev: any) => ({ ...prev, category_images: { ...prev.category_images, [cat]: url } })))}
                <input className={`${input} min-w-[200px] flex-1`} value={settings.category_images?.[cat] || ''}
                  onChange={e => setSettings({ ...settings, category_images: { ...settings.category_images, [cat]: e.target.value } })}
                  placeholder="অথবা ছবির https:// link বসাও" />
                {settings.category_images?.[cat] && <img src={settings.category_images[cat]} alt={cat} className="h-12 w-16 rounded-xl border border-[#d9e3df] object-cover" />}
              </div></div>
          ))}
        </div>
        <div className="mt-3 flex justify-end">
          <button onClick={saveSettings} disabled={sSaving}
            className="rounded-xl bg-[#0b3436] px-4 py-2.5 text-[13px] font-extrabold text-white disabled:bg-[#b9cdc9]">
            {sSaving ? 'Save হচ্ছে…' : 'Settings save করো'}
          </button>
        </div>
      </section>
      )}

      <section className="mt-4 space-y-2.5">
        {SECTIONS.map(sec => {
          const rows = products.filter(p => p.section === sec.v);
          if (!rows.length) return null;
          return (
            <div key={sec.v}>
              <h3 className="mb-2 text-[13px] font-extrabold uppercase tracking-wide text-[#52666a]">{sec.label} ({rows.length})</h3>
              <div className="space-y-2">
                {rows.map(p => (
                  <article key={p.id} className={`flex items-center gap-3 rounded-2xl border border-[#d9e3df] bg-white p-3 shadow-card ${p.active ? '' : 'opacity-55'}`}>
                    {p.image_url
                      ? <img src={p.image_url} alt={p.name} className="h-14 w-14 shrink-0 rounded-xl object-contain" loading="lazy" />
                      : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[#e6f4f1] text-[10px] font-bold text-[#6b7f83]">ছবি নেই</span>}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-extrabold">{p.name}</p>
                      <p className="truncate text-[11px] text-[#52666a]">{p.category || '—'} · {p.affiliate_url}</p>
                      <p className="mt-0.5 text-[11.5px] font-bold text-[#0b3436]">
                        Click: আজ {p.clicks_today} · মোট {p.clicks_total}{p.active ? '' : ' · বন্ধ আছে'}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5">
                        <span className="min-w-0 truncate text-[11px] font-semibold text-[#087f72]">Pin link: ribhlife.com/usa/p/{slugifyUsa(p.name)}</span>
                        <button onClick={async () => { try { await navigator.clipboard.writeText(directLink(p)); toast('Pin link copy হয়েছে — Pinterest pin-এ এই link দাও'); } catch { toast(directLink(p)); } }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#eef4f3] px-1.5 py-0.5 text-[10px] font-extrabold text-[#087f72]"><Copy size={11} /> Copy</button>
                      </p>
                    </div>
                    <button onClick={() => toggle(p)} className="shrink-0 rounded-lg bg-[#e6f4f1] px-2.5 py-2 text-[11px] font-extrabold text-[#0b3436]">
                      {p.active ? 'বন্ধ করো' : 'Live করো'}
                    </button>
                    <button onClick={() => edit(p)} aria-label="Edit" className="shrink-0 rounded-lg bg-[#e6f4f1] p-2 text-[#0b3436]"><Pencil size={14} /></button>
                    <button onClick={() => remove(p)} aria-label="Delete" className="shrink-0 rounded-lg bg-red-50 p-2 text-red-600"><Trash2 size={14} /></button>
                  </article>
                ))}
              </div>
            </div>
          );
        })}
        {data && !products.length && <p className="rounded-2xl bg-white p-6 text-center text-[13px] text-[#52666a] shadow-card">কোনো USA product নেই — উপরে থেকে প্রথমটা add করো।</p>}
      </section>
    </div>
  );
}
