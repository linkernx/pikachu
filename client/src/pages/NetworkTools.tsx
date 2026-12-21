import React, { useEffect, useState } from 'react';
import {
  Copy, Download, ImagePlus, Inbox, Megaphone, MessageCircle,
  Search, ShieldCheck, Upload, UserPlus, Users,
} from 'lucide-react';
import { api, getToken } from '../lib/api';

/* Five network systems (Huzaif 2026-12-21): brand creatives,
   brand->reseller messages, publisher directory/invites,
   transaction queries and CSV import. Teal Hybrid, phone-first.
   All brand/reseller text is rendered as plain React text. */

const input = 'w-full min-w-0 rounded-2xl border border-[#cfe0dc] bg-white px-3.5 py-2.5 text-[13.5px] font-semibold text-[#0b3436] outline-none focus:border-[#087f72]';
const btn = 'rounded-full bg-[#087f72] px-4 py-2.5 text-[13px] font-extrabold text-white disabled:opacity-60';
const ghost = 'rounded-full border border-[#cfe0dc] bg-white px-3.5 py-2 text-[12.5px] font-extrabold text-[#075e59] disabled:opacity-60';
const card = 'min-w-0 rounded-2xl border border-[#dce8e6] bg-[#fbfdfc] p-4';
const tk = (n: any) => '৳' + Number(n || 0).toLocaleString('en-IN');
const fmt = (s: any) => s ? String(s).slice(0, 16).replace('T', ' ') : '—';

async function copyText(text: string, done: (m: string) => void) {
  try { await navigator.clipboard.writeText(text); done('Copy হয়েছে'); }
  catch { window.prompt('Copy করুন:', text); }
}
function Tabs({ value, setValue, items }: any) {
  return <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
    {items.map(([key, label]: any) => (
      <button key={key} role="tab" aria-selected={value === key}
        onClick={() => setValue(key)}
        className={`shrink-0 rounded-full px-4 py-2.5 text-[12.5px] font-extrabold ${value === key
          ? 'bg-[#087f72] text-white' : 'bg-[#e8f6f3] text-[#075e59]'}`}>{label}</button>
    ))}
  </div>;
}
function QueryList({ queries, reload, canResolve, setMsg }: any) {
  const [replies, setReplies] = useState<Record<number, string>>({});
  const act = async (fn: () => Promise<any>, ok: string) => {
    try { await fn(); setMsg(ok); reload(); }
    catch (e: any) { setMsg(e?.message || 'হয়নি'); }
  };
  if (!queries?.length)
    return <p className="py-3 text-[13px] font-semibold text-[#5b7377]">কোনো transaction query নেই।</p>;
  return <div className="space-y-3">
    {queries.map((q: any) => (
      <article key={q.id} className={card}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="break-words font-extrabold text-[#0b3436]">
              {q.order_code} · {q.product_name}</p>
            <p className="mt-1 text-[12.5px] font-semibold text-[#5b7377]">
              {q.shop_name || 'RibhLife'} · Order {q.order_status} ·
              Commission {q.commission_status} · Query {q.status} ·
              কারণ: {q.reason_category}</p>
            {q.decline_reason && <p className="mt-1 break-words text-[12.5px] font-bold text-red-700">
              Decline/return কারণ: {q.decline_reason}</p>}
          </div>
          <span className="rounded-full bg-[#e8f6f3] px-2.5 py-1 text-[11px] font-extrabold text-[#075e59]">
            {q.status}</span>
        </div>
        <div className="mt-3 space-y-2">
          {(q.messages || []).map((m: any) => (
            <div key={m.id} className="rounded-xl bg-white p-3 ring-1 ring-[#eef3f1]">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#087f72]">
                {m.sender_role === 'brand' ? 'Brand' : m.sender_role === 'admin' ? 'RibhLife Admin' : 'Reseller'}
                <span className="ml-2 font-semibold normal-case text-[#7d9296]">{fmt(m.created_at)}</span></p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[13px] font-semibold text-[#33565a]">{m.body}</p>
            </div>))}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input value={replies[q.id] || ''} aria-label="Query reply"
            onChange={e => setReplies({ ...replies, [q.id]: e.target.value })}
            placeholder="Reply লিখুন" className={input} />
          <button className={btn} onClick={() => act(
            () => api.post(`/api/transaction-queries/${q.id}/reply`, { body: replies[q.id] || '' }),
            'Reply পাঠানো হয়েছে')}>Reply</button>
          {canResolve && q.status !== 'resolved' && (
            <button className={ghost} onClick={() => act(
              () => api.post(`/api/transaction-queries/${q.id}/resolve`, {}),
              'Query resolved হয়েছে')}>Resolved</button>)}
        </div>
      </article>))}
  </div>;
}

async function downloadPdf(url: string, filename: string, setMsg: (m: string) => void) {
  try {
    const token = getToken();
    const r = await fetch(url, { credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!r.ok) {
      const j = await r.json().catch(() => null);
      throw new Error(j?.error || 'Statement download হয়নি');
    }
    const objectUrl = URL.createObjectURL(await r.blob());
    const a = document.createElement('a');
    a.href = objectUrl; a.download = filename; a.click();
    URL.revokeObjectURL(objectUrl);
    setMsg('Statement PDF download হয়েছে');
  } catch (e: any) { setMsg(e?.message || 'Statement download হয়নি'); }
}
function StatementBox({ endpoint, filenamePrefix, setMsg, note }: any) {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  return <div className="grid gap-3">
    <p className="rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-[#47665a]">
      {note} PDF-তে English label থাকবে (Bangla font embed করা যায়নি),
      কিন্তু সব টাকা ও তারিখ ledger-এর সঙ্গে মিলিয়ে exact থাকবে।</p>
    <div className="grid gap-2 sm:grid-cols-3">
      <label className="grid gap-1 text-[12px] font-extrabold text-[#47665a]">মাস
        <input type="month" value={month} onChange={e => setMonth(e.target.value)}
          className={input} /></label>
      <label className="grid gap-1 text-[12px] font-extrabold text-[#47665a]">অথবা শুরুর তারিখ
        <input type="date" value={from} onChange={e => setFrom(e.target.value)}
          className={input} /></label>
      <label className="grid gap-1 text-[12px] font-extrabold text-[#47665a]">শেষ তারিখ
        <input type="date" value={to} onChange={e => setTo(e.target.value)}
          className={input} /></label>
    </div>
    <button className={`${btn} justify-self-start`} onClick={() => {
      const qs = from && to ? `from=${from}&to=${to}` : `month=${month}`;
      downloadPdf(`${endpoint}?${qs}`,
        `${filenamePrefix}-${from && to ? `${from}-${to}` : month}.pdf`, setMsg);
    }}><Download size={15} className="mr-1 inline" /> Statement PDF download করুন</button>
  </div>;
}

/* ---------------- Shop owner ---------------- */
export function ShopOwnerTools({ products, onProductsChanged }: any) {
  const [tab, setTab] = useState('creatives');
  const [msg, setMsg] = useState('');
  const [creatives, setCreatives] = useState<any[]>([]);
  const [messages, setMessages] = useState<any>(null);
  const [recipients, setRecipients] = useState<any[]>([]);
  const [directory, setDirectory] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [queries, setQueries] = useState<any[]>([]);
  const [creativeForm, setCreativeForm] = useState<any>({
    title: '', caption: '', offer_text: '', image_url: '', product_id: '',
    starts_at: '', ends_at: '', status: 'active' });
  const [editCreative, setEditCreative] = useState<number | null>(null);
  const [messageForm, setMessageForm] = useState<any>({
    subject: '', body: '', audience: 'all', recipient_ids: [] as number[],
    product_id: '', creative_id: '' });
  const [dirQ, setDirQ] = useState({ q: '', category: '', area: '', tier: '' });
  const [scoreNote, setScoreNote] = useState('');
  const [rulesData, setRulesData] = useState<any>(null);
  const blankRule = { name: '', priority: 10, starts_at: '', ends_at: '',
    condition_type: 'category', condition_value: '',
    action_type: 'add_points', action_value: '', status: 'active' };
  const [ruleForm, setRuleForm] = useState<any>(blankRule);
  const [editRule, setEditRule] = useState<number | null>(null);
  const [csvText, setCsvText] = useState('');
  const [csvName, setCsvName] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [importResult, setImportResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [c, m, r, d, i, q, rules] = await Promise.allSettled([
      api.get('/api/shop-owner/creatives'), api.get('/api/shop-owner/messages'),
      api.get('/api/shop-owner/message-recipients'),
      api.get('/api/shop-owner/publisher-directory'),
      api.get('/api/shop-owner/invites'),
      api.get('/api/shop-owner/transaction-queries'),
      api.get('/api/shop-owner/commission-rules')]);
    if (c.status === 'fulfilled') setCreatives(c.value.creatives || []);
    if (m.status === 'fulfilled') setMessages(m.value);
    if (r.status === 'fulfilled') setRecipients(r.value.recipients || []);
    if (d.status === 'fulfilled') {
      setDirectory(d.value.publishers || []);
      setScoreNote(d.value.score_note_bn || '');
    }
    if (i.status === 'fulfilled') setInvites(i.value.invites || []);
    if (q.status === 'fulfilled') setQueries(q.value.queries || []);
    if (rules.status === 'fulfilled') setRulesData(rules.value);
  };
  useEffect(() => { load(); }, []);
  const act = async (fn: () => Promise<any>, ok: string) => {
    if (busy) return; setBusy(true);
    try { const r = await fn(); setMsg(ok); await load(); return r; }
    catch (e: any) { setMsg(e?.message || 'হয়নি'); }
    finally { setBusy(false); }
  };
  const uploadCreative = async (file?: File | null) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setMsg('ছবি 2 MB-এর নিচে দাও'); return; }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject; reader.readAsDataURL(file);
    });
    const r = await act(() => api.post('/api/shop-owner/media',
      { filename: file.name, data_url: dataUrl }), 'Creative ছবি upload হয়েছে');
    if (r?.url) setCreativeForm((f: any) => ({ ...f, image_url: r.url }));
  };
  const searchDirectory = async () => {
    const qs = new URLSearchParams();
    Object.entries(dirQ).forEach(([k, v]) => { if (v) qs.set(k, v); });
    try {
      const r = await api.get(`/api/shop-owner/publisher-directory?${qs}`);
      setDirectory(r.publishers || []);
      setScoreNote(r.score_note_bn || '');
    } catch (e: any) { setMsg(e?.message || 'Directory load হয়নি'); }
  };
  const downloadTemplate = async () => {
    try {
      const token = getToken();
      const r = await fetch('/api/shop-owner/products/import-template', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!r.ok) throw new Error('Template download হয়নি');
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = url; a.download = 'ribhlife-product-import-template.csv'; a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) { setMsg(e?.message || 'Template download হয়নি'); }
  };

  return (
    <section className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[17px] font-black text-[#0b3436]">
        <Megaphone size={19} className="text-[#087f72]" /> Brand Network Tools</h2>
      <p className="mt-1 text-[13px] font-semibold text-[#47665a]">
        Creative, message, reseller invite, transaction query আর CSV import — সব এক জায়গায়।
        Packing ও delivery আপনারই; RibhLife করবে না।</p>
      {msg && <p className="mt-3 break-words rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13px] font-bold text-[#075e59]">{msg}</p>}
      <div className="mt-4">
        <Tabs value={tab} setValue={setTab} items={[
          ['creatives', 'Offers & Creatives'], ['messages', 'Message'],
          ['directory', 'Reseller খুঁজুন (Recommended)'],
          ['rules', 'Commission Rules'], ['queries', 'Transaction Query'],
          ['statement', 'Statement PDF'], ['csv', 'CSV Import']]} />
      </div>

      {tab === 'creatives' && <div className="mt-4">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => {
          e.preventDefault();
          const body = { ...creativeForm,
            product_id: creativeForm.product_id ? Number(creativeForm.product_id) : null,
            starts_at: creativeForm.starts_at || null, ends_at: creativeForm.ends_at || null };
          act(async () => {
            const r = editCreative
              ? await api.put(`/api/shop-owner/creatives/${editCreative}`, body)
              : await api.post('/api/shop-owner/creatives', body);
            setEditCreative(null);
            setCreativeForm({ title: '', caption: '', offer_text: '', image_url: '',
              product_id: '', starts_at: '', ends_at: '', status: 'active' });
            return r;
          }, editCreative ? 'Creative update হয়েছে' : 'Creative যোগ হয়েছে — joined reseller-রা দেখতে পাবে');
        }}>
          <input required value={creativeForm.title} placeholder="Title *"
            onChange={e => setCreativeForm({ ...creativeForm, title: e.target.value })} className={input} />
          <select value={creativeForm.product_id} aria-label="Linked product"
            onChange={e => setCreativeForm({ ...creativeForm, product_id: e.target.value })} className={input}>
            <option value="">Linked product নেই</option>
            {(products || []).map((p: any) => <option key={p.id} value={p.id}>{p.name_bn}</option>)}
          </select>
          <textarea required rows={4} value={creativeForm.caption}
            placeholder="Reseller post করার caption *"
            onChange={e => setCreativeForm({ ...creativeForm, caption: e.target.value })}
            className={`${input} sm:col-span-2`} />
          <input value={creativeForm.offer_text} placeholder="Offer / coupon text (যদি থাকে)"
            onChange={e => setCreativeForm({ ...creativeForm, offer_text: e.target.value })} className={input} />
          <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-[#9fc6bf] bg-[#f4f7f7] px-3.5 py-2.5 text-[13px] font-bold text-[#33565a]">
            <ImagePlus size={16} /> {creativeForm.image_url ? 'ছবি দেওয়া হয়েছে — বদলান' : 'Banner/product ছবি upload করুন'}
            <input type="file" accept="image/*" className="hidden"
              onChange={e => uploadCreative(e.target.files?.[0])} />
          </label>
          <label className="text-[12px] font-bold text-[#5b7377]">Start date
            <input type="date" value={creativeForm.starts_at}
              onChange={e => setCreativeForm({ ...creativeForm, starts_at: e.target.value })} className={input} /></label>
          <label className="text-[12px] font-bold text-[#5b7377]">End date
            <input type="date" value={creativeForm.ends_at}
              onChange={e => setCreativeForm({ ...creativeForm, ends_at: e.target.value })} className={input} /></label>
          <select value={creativeForm.status} aria-label="Creative status"
            onChange={e => setCreativeForm({ ...creativeForm, status: e.target.value })} className={input}>
            <option value="active">Active</option><option value="hidden">Hidden</option>
          </select>
          <button disabled={busy} className={btn}>
            {editCreative ? 'Creative update করুন' : 'Creative যোগ করুন'}</button>
        </form>
        {creativeForm.image_url && <img src={creativeForm.image_url} alt=""
          className="mt-3 max-h-52 w-full rounded-2xl bg-[#f4f7f7] object-contain" />}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {creatives.map((c: any) => (
            <article key={c.id} className={card}>
              {c.image_url && <img src={c.image_url} alt=""
                className="mb-3 h-44 w-full rounded-xl bg-white object-contain" />}
              <p className="break-words font-extrabold text-[#0b3436]">{c.title}
                <span className="ml-2 text-[11px] text-[#5b7377]">
                  {c.admin_hidden ? 'Admin hidden' : c.status}</span></p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[12.5px] font-semibold text-[#47665a]">{c.caption}</p>
              {c.offer_text && <p className="mt-1 break-words text-[12.5px] font-bold text-[#075e59]">{c.offer_text}</p>}
              <p className="mt-1 text-[12px] font-semibold text-[#5b7377]">
                {c.product_name || 'Product linked নেই'} · {c.starts_at || 'এখন থেকে'} — {c.ends_at || 'শেষ তারিখ নেই'}</p>
              {c.admin_hide_reason && <p className="mt-1 text-[12px] font-bold text-red-700">
                Admin কারণ: {c.admin_hide_reason}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={ghost} onClick={() => {
                  setEditCreative(c.id);
                  setCreativeForm({ title: c.title, caption: c.caption,
                    offer_text: c.offer_text || '', image_url: c.image_url || '',
                    product_id: c.product_id || '', starts_at: c.starts_at || '',
                    ends_at: c.ends_at || '', status: c.status });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}>Edit</button>
                <button className={ghost} onClick={() => act(
                  () => api.del(`/api/shop-owner/creatives/${c.id}`), 'Creative লুকানো হয়েছে')}>লুকান</button>
              </div>
            </article>))}
          {!creatives.length && <p className="text-[13px] font-semibold text-[#5b7377]">
            এখনো creative নেই। Caption আর আসল ছবি দিলে joined reseller এক click-এ copy/download করতে পারবে।</p>}
        </div>
      </div>}

      {tab === 'messages' && <div className="mt-4">
        <p className="rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold text-[#47665a]">
          {messages?.note_bn || 'শুধু joined approved reseller-কে message যাবে।'}
          {messages?.rate_limit && ` ২৪ ঘণ্টায় ${messages.rate_limit.sent_last_24h}/৫টা পাঠানো হয়েছে।`}</p>
        <form className="mt-3 grid gap-3" onSubmit={e => {
          e.preventDefault();
          act(() => api.post('/api/shop-owner/messages', {
            subject: messageForm.subject, body: messageForm.body,
            audience: messageForm.audience, recipient_ids: messageForm.recipient_ids,
            product_id: messageForm.product_id ? Number(messageForm.product_id) : null,
            creative_id: messageForm.creative_id ? Number(messageForm.creative_id) : null }),
          'Message joined reseller-দের inbox-এ পাঠানো হয়েছে');
        }}>
          <input required value={messageForm.subject} placeholder="Subject *"
            onChange={e => setMessageForm({ ...messageForm, subject: e.target.value })} className={input} />
          <textarea required rows={4} value={messageForm.body} placeholder="Message *"
            onChange={e => setMessageForm({ ...messageForm, body: e.target.value })} className={input} />
          <div className="grid gap-3 sm:grid-cols-3">
            <select value={messageForm.audience} aria-label="Message audience"
              onChange={e => setMessageForm({ ...messageForm, audience: e.target.value })} className={input}>
              <option value="all">সব joined reseller ({recipients.length})</option>
              <option value="selected">নির্দিষ্ট reseller</option>
            </select>
            <select value={messageForm.product_id} aria-label="Linked product"
              onChange={e => setMessageForm({ ...messageForm, product_id: e.target.value })} className={input}>
              <option value="">Linked product নেই</option>
              {(products || []).map((p: any) => <option key={p.id} value={p.id}>{p.name_bn}</option>)}
            </select>
            <select value={messageForm.creative_id} aria-label="Linked creative"
              onChange={e => setMessageForm({ ...messageForm, creative_id: e.target.value })} className={input}>
              <option value="">Linked creative নেই</option>
              {creatives.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          {messageForm.audience === 'selected' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {recipients.map((r: any) => (
                <label key={r.user_id} className="flex items-center gap-2 rounded-xl bg-[#f4f7f7] px-3 py-2 text-[13px] font-bold text-[#33565a]">
                  <input type="checkbox" checked={messageForm.recipient_ids.includes(r.user_id)}
                    onChange={e => setMessageForm({ ...messageForm,
                      recipient_ids: e.target.checked
                        ? [...messageForm.recipient_ids, r.user_id]
                        : messageForm.recipient_ids.filter((id: number) => id !== r.user_id) })} />
                  <span className="min-w-0 break-words">{r.name} · {r.tier}</span>
                </label>))}
              {!recipients.length && <p className="text-[13px] font-semibold text-[#5b7377]">
                এখনো joined approved reseller নেই।</p>}
            </div>)}
          <button disabled={busy} className={btn}>Message পাঠান</button>
        </form>
        <div className="mt-4 space-y-3">
          {(messages?.messages || []).map((m: any) => (
            <article key={m.id} className={card}>
              <p className="break-words font-extrabold text-[#0b3436]">{m.subject}
                <span className="ml-2 text-[11px] text-[#5b7377]">{m.status}</span></p>
              <p className="mt-1 whitespace-pre-wrap break-words text-[13px] font-semibold text-[#47665a]">{m.body}</p>
              <p className="mt-2 text-[12px] font-bold text-[#5b7377]">
                পাঠানো হয়েছে {m.recipient_count} জনকে · পড়েছে {m.read_count || 0} জন · {fmt(m.created_at)}</p>
              {m.admin_hide_reason && <p className="mt-1 text-[12px] font-bold text-red-700">
                Admin লুকিয়েছে: {m.admin_hide_reason}</p>}
            </article>))}
        </div>
      </div>}

      {tab === 'directory' && <div className="mt-4">
        <div className="grid gap-2 sm:grid-cols-5">
          <input value={dirQ.q} placeholder="নাম/category/area খুঁজুন"
            onChange={e => setDirQ({ ...dirQ, q: e.target.value })} className={input} />
          <input value={dirQ.category} placeholder="Category"
            onChange={e => setDirQ({ ...dirQ, category: e.target.value })} className={input} />
          <input value={dirQ.area} placeholder="Area"
            onChange={e => setDirQ({ ...dirQ, area: e.target.value })} className={input} />
          <select value={dirQ.tier} aria-label="Tier"
            onChange={e => setDirQ({ ...dirQ, tier: e.target.value })} className={input}>
            <option value="">সব tier</option><option>Bronze</option>
            <option>Silver</option><option>Gold</option>
          </select>
          <button className={btn} onClick={searchDirectory}>
            <Search size={15} className="mr-1 inline" /> খুঁজুন</button>
        </div>
        <p className="mt-2 text-[12.5px] font-semibold text-[#5b7377]">
          শুধু opt-in করা approved reseller দেখা যাবে। Phone, email, ঠিকানা বা exact earning এখানে নেই।
          Recommended order-এ সাজানো: আগে joined/invited নয় এমন reseller, তারপর match score।</p>
        {scoreNote && <p className="mt-2 rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold text-[#47665a]">{scoreNote}</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {directory.map((pub: any) => (
            <article key={pub.user_id} className={card}>
              <p className="break-words font-extrabold text-[#0b3436]">{pub.display_name}
                <span className="ml-2 rounded-full bg-[#e8f6f3] px-2 py-0.5 text-[11px] text-[#075e59]">{pub.tier}</span>
                {pub.is_new_reseller && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">নতুন reseller</span>}
                {pub.joined_my_program && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">Joined</span>}
                {pub.invite_status === 'pending' && <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] text-sky-700">Invited</span>}</p>
              <p className="mt-2 text-[13px] font-black text-[#087f72]">
                Match score: {pub.match_score ?? '—'}/100</p>
              {!!pub.match_reasons?.length && <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12px] font-semibold text-[#5b7377]">
                {pub.match_reasons.map((r: string) => <li key={r} className="break-words">{r}</li>)}
              </ul>}
              <p className="mt-1 break-words text-[12.5px] font-semibold text-[#47665a]">
                {(pub.categories || []).join(', ') || 'Category দেওয়া নেই'}
                {pub.area ? ` · ${pub.area}` : ''}</p>
              {pub.bio && <p className="mt-1 break-words text-[12.5px] font-semibold text-[#5b7377]">{pub.bio}</p>}
              <p className="mt-2 text-[12px] font-bold text-[#5b7377]">
                Delivered sales: {pub.delivered_sales_range} · Joined program: {pub.joined_program_count}</p>
              <button disabled={busy || pub.joined_my_program || pub.invite_status === 'pending'}
                className={`${btn} mt-3`} onClick={() => {
                  const message = window.prompt('Invite message (optional)', '') || '';
                  act(() => api.post('/api/shop-owner/invites',
                    { reseller_id: pub.user_id, message }), 'Invite পাঠানো হয়েছে');
                }}>
                <UserPlus size={15} className="mr-1 inline" />
                {pub.joined_my_program ? 'আগেই joined'
                  : pub.invite_status === 'pending' ? 'Invite pending' : 'Invite করুন'}
              </button>
            </article>))}
          {!directory.length && <p className="text-[13px] font-semibold text-[#5b7377]">
            Directory-তে এখনো কোনো opt-in reseller নেই।</p>}
        </div>
        {!!invites.length && <div className="mt-4">
          <h3 className="font-extrabold text-[#0b3436]">পাঠানো invite</h3>
          <div className="mt-2 divide-y divide-[#eef3f1] text-[12.5px] font-semibold text-[#47665a]">
            {invites.map((i: any) => <p key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{i.reseller_name}</span><span>{i.status} · শেষ {fmt(i.expires_at)}</span></p>)}
          </div>
        </div>}
      </div>}

      {tab === 'rules' && <div className="mt-4">
        <p className="rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-[#47665a]">
          {rulesData?.note_bn || 'একটা order-এ সবচেয়ে বেশি priority-র একটাই rule কাজ করবে।'}
          {' '}Order তৈরির সময় rule lock হয়ে যাবে — পরে rule বদলালে পুরোনো order বদলাবে না।
          Delivered + ৭ দিন hold + deposit cover হলেই commission validate হবে।</p>
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e => {
          e.preventDefault();
          const body = { ...ruleForm,
            priority: Number(ruleForm.priority),
            action_value: Number(ruleForm.action_value),
            starts_at: ruleForm.starts_at || null,
            ends_at: ruleForm.ends_at || null,
            condition_value: ruleForm.condition_type === 'new_customer'
              ? null : ruleForm.condition_value };
          act(async () => {
            const r = editRule
              ? await api.put(`/api/shop-owner/commission-rules/${editRule}`, body)
              : await api.post('/api/shop-owner/commission-rules', body);
            setEditRule(null); setRuleForm(blankRule);
            return r;
          }, editRule ? 'Commission rule update হয়েছে' : 'Commission rule যোগ হয়েছে');
        }}>
          <input required value={ruleForm.name} placeholder="Rule-এর নাম *"
            onChange={e => setRuleForm({ ...ruleForm, name: e.target.value })} className={input} />
          <label className="grid gap-1 text-[12px] font-extrabold text-[#47665a]">
            Priority (১–১০০, বেশি আগে জিতবে)
            <input required type="number" min="1" max="100" value={ruleForm.priority}
              onChange={e => setRuleForm({ ...ruleForm, priority: e.target.value })} className={input} /></label>
          <label className="grid gap-1 text-[12px] font-extrabold text-[#47665a]">শুরুর তারিখ (optional)
            <input type="date" value={ruleForm.starts_at}
              onChange={e => setRuleForm({ ...ruleForm, starts_at: e.target.value })} className={input} /></label>
          <label className="grid gap-1 text-[12px] font-extrabold text-[#47665a]">শেষ তারিখ (optional)
            <input type="date" value={ruleForm.ends_at}
              onChange={e => setRuleForm({ ...ruleForm, ends_at: e.target.value })} className={input} /></label>
          <select value={ruleForm.condition_type} aria-label="Rule condition"
            onChange={e => setRuleForm({ ...ruleForm, condition_type: e.target.value, condition_value: '' })}
            className={input}>
            <option value="category">Condition: Category</option>
            <option value="product">Condition: নির্দিষ্ট product</option>
            <option value="new_customer">Condition: এই shop-এ নতুন customer</option>
            <option value="min_basket">Condition: Minimum basket subtotal</option>
            <option value="coupon">Condition: Coupon/voucher code</option>
            <option value="reseller">Condition: নির্দিষ্ট joined reseller</option>
            <option value="tier">Condition: Reseller tier</option>
          </select>
          {ruleForm.condition_type === 'product' ? (
            <select required value={ruleForm.condition_value} aria-label="Rule product"
              onChange={e => setRuleForm({ ...ruleForm, condition_value: e.target.value })} className={input}>
              <option value="">নিজের product বেছে নিন</option>
              {(rulesData?.products || []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.name_bn} · {tk(p.price)}</option>))}
            </select>
          ) : ruleForm.condition_type === 'reseller' ? (
            <select required value={ruleForm.condition_value} aria-label="Rule reseller"
              onChange={e => setRuleForm({ ...ruleForm, condition_value: e.target.value })} className={input}>
              <option value="">Joined reseller বেছে নিন</option>
              {(rulesData?.joined_resellers || []).map((r: any) => (
                <option key={r.user_id} value={r.user_id}>{r.name}</option>))}
            </select>
          ) : ruleForm.condition_type === 'tier' ? (
            <select required value={ruleForm.condition_value} aria-label="Rule tier"
              onChange={e => setRuleForm({ ...ruleForm, condition_value: e.target.value })} className={input}>
              <option value="">Tier বেছে নিন</option>
              {(rulesData?.tiers || []).map((t: string) => <option key={t}>{t}</option>)}
            </select>
          ) : ruleForm.condition_type === 'new_customer' ? (
            <p className="rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[12.5px] font-bold text-[#075e59]">
              এই shop-এ আগে order করেনি এমন mobile number হলেই rule কাজ করবে।</p>
          ) : (
            <input required value={ruleForm.condition_value}
              placeholder={ruleForm.condition_type === 'category'
                ? 'Category নাম (product-এর category-র সঙ্গে মিলতে হবে)'
                : ruleForm.condition_type === 'min_basket'
                  ? 'Minimum basket টাকা (যেমন 1000)'
                  : 'Coupon/voucher code (যেমন EID10)'}
              list={ruleForm.condition_type === 'category' ? 'rule-categories' : undefined}
              onChange={e => setRuleForm({ ...ruleForm, condition_value: e.target.value })}
              className={input} />
          )}
          <datalist id="rule-categories">
            {(rulesData?.categories || []).map((c: string) => <option key={c} value={c} />)}
          </datalist>
          <select value={ruleForm.action_type} aria-label="Rule action"
            onChange={e => setRuleForm({ ...ruleForm, action_type: e.target.value })} className={input}>
            <option value="set_percent">Action: মোট commission দামের % হবে</option>
            <option value="add_points">Action: Base-এর ওপর দামের আরও %</option>
            <option value="fixed_bonus">Action: Base-এর ওপর fixed bonus টাকা (প্রতি order)</option>
          </select>
          <input required type="number" min="0" step="0.01" value={ruleForm.action_value}
            placeholder={ruleForm.action_type === 'fixed_bonus'
              ? 'Bonus টাকা' : 'Percent (সর্বোচ্চ ৫০)'}
            onChange={e => setRuleForm({ ...ruleForm, action_value: e.target.value })} className={input} />
          <select value={ruleForm.status} aria-label="Rule status"
            onChange={e => setRuleForm({ ...ruleForm, status: e.target.value })} className={input}>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className={btn}>
              {editRule ? 'Rule update করুন' : 'Rule যোগ করুন'}</button>
            {editRule && <button type="button" className={ghost} onClick={() => {
              setEditRule(null); setRuleForm(blankRule);
            }}>Cancel</button>}
          </div>
        </form>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(rulesData?.rules || []).map((r: any) => (
            <article key={r.id} className={card}>
              <p className="break-words font-extrabold text-[#0b3436]">{r.name}
                <span className="ml-2 rounded-full bg-[#e8f6f3] px-2 py-0.5 text-[11px] text-[#075e59]">
                  Priority {r.priority}</span>
                <span className="ml-2 rounded-full bg-[#f4f7f7] px-2 py-0.5 text-[11px] text-[#47665a]">
                  {r.admin_disabled ? 'Admin disabled' : r.status}</span></p>
              <p className="mt-1 break-words text-[12.5px] font-semibold text-[#47665a]">
                {r.condition_label} → {r.action_label}</p>
              <p className="mt-1 text-[12px] font-bold text-[#5b7377]">
                {r.starts_at || 'শুরু থেকে'} — {r.ends_at || 'শেষ তারিখ নেই'}</p>
              {r.admin_disable_reason && <p className="mt-1 break-words text-[12px] font-bold text-red-700">
                Admin কারণ: {r.admin_disable_reason}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button disabled={busy || r.admin_disabled} className={ghost} onClick={() => {
                  setEditRule(r.id);
                  setRuleForm({ name: r.name, priority: r.priority,
                    starts_at: r.starts_at || '', ends_at: r.ends_at || '',
                    condition_type: r.condition_type,
                    condition_value: r.condition_value || '',
                    action_type: r.action_type, action_value: r.action_value,
                    status: r.status });
                }}>Edit</button>
                <button disabled={busy || (r.admin_disabled && r.status !== 'active')}
                  className={ghost} onClick={() => act(
                    () => api.post(`/api/shop-owner/commission-rules/${r.id}/status`,
                      { status: r.status === 'active' ? 'disabled' : 'active' }),
                    r.status === 'active' ? 'Rule বন্ধ হয়েছে' : 'Rule চালু হয়েছে')}>
                  {r.status === 'active' ? 'Disable করুন' : 'Enable করুন'}</button>
              </div>
            </article>))}
          {!rulesData?.rules?.length && <p className="text-[13px] font-semibold text-[#5b7377]">
            এখনো কোনো commission rule নেই। Base commission আগের মতোই চলবে।</p>}
        </div>
      </div>}

      {tab === 'statement' && <div className="mt-4">
        <StatementBox endpoint="/api/shop-owner/statement.pdf"
          filenamePrefix="ribhlife-brand-statement" setMsg={setMsg}
          note="Deposit top-up approved, commission validated/deducted, refund/reversal আর opening/closing balance থাকবে।" />
      </div>}

      {tab === 'queries' && <div className="mt-4">
        <QueryList queries={queries} reload={load} canResolve={false} setMsg={setMsg} />
      </div>}

      {tab === 'csv' && <div className="mt-4">
        <div className="rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-[#47665a]">
          <p className="font-extrabold text-[#0b3436]">CSV দিয়ে একসঙ্গে product যোগ করুন</p>
          <p>Column: name, price, stock, commission_percent, description, category, image_url, sku।
            একবারে সর্বোচ্চ ৫০০ row ও 512 KB। Commission percent থেকে টাকার commission হিসাব হবে;
            reseller 70% ও RibhLife 30% পাবে।</p>
          <p>ছবি না থাকলে product hidden/draft থাকবে। বাইরের https ছবি hotlink হতে পারে —
            পরে নিজের আসল ছবি upload করা নিরাপদ।</p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={ghost} onClick={downloadTemplate}>
            <Download size={15} className="mr-1 inline" /> Template download</button>
          <label className={`${ghost} cursor-pointer`}>
            <Upload size={15} className="mr-1 inline" /> {csvName || 'CSV file বেছে নিন'}
            <input type="file" accept=".csv,text/csv" className="hidden"
              onChange={async e => {
                const file = e.target.files?.[0]; if (!file) return;
                if (file.size > 512 * 1024) { setMsg('CSV file সর্বোচ্চ 512 KB'); return; }
                setCsvName(file.name); setCsvText(await file.text());
                setPreview(null); setImportResult(null);
              }} />
          </label>
          <button disabled={busy || !csvText} className={btn} onClick={async () => {
            const r = await act(() => api.post('/api/shop-owner/products/import/preview',
              { csv_text: csvText }), 'Preview তৈরি — valid/error/duplicate দেখে confirm করুন');
            if (r) setPreview(r);
          }}>Preview দেখুন</button>
        </div>
        {preview && <div className="mt-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[['মোট row', preview.summary.total], ['Valid', preview.summary.valid],
              ['Error', preview.summary.errors], ['Duplicate', preview.summary.duplicates],
              ['ছবি ছাড়া hidden', preview.summary.hidden_without_photo]].map(([t, v]: any) => (
              <div key={t} className="rounded-2xl bg-[#f4f7f7] p-3">
                <p className="text-[11px] font-bold text-[#5b7377]">{t}</p>
                <p className="text-[18px] font-black text-[#0b3436]">{v}</p>
              </div>))}
          </div>
          <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
            {preview.rows.map((r: any) => (
              <article key={r.row_number} className={card}>
                <p className="break-words text-[13px] font-extrabold text-[#0b3436]">
                  Row {r.row_number}: {r.product.name || '(নাম নেই)'}
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${r.status === 'valid'
                    ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{r.status}</span></p>
                <p className="mt-1 text-[12.5px] font-semibold text-[#47665a]">
                  দাম {tk(r.product.price)} · Stock {r.product.stock ?? '—'} ·
                  Commission {r.product.commission_percent ?? '—'}% = {tk(r.product.commission)}
                  (Reseller {tk(r.product.reseller_gets)}) · {r.product.publish_status}</p>
                {r.errors.map((e: string) => <p key={e} className="mt-1 break-words text-[12.5px] font-bold text-red-700">{e}</p>)}
                {r.warnings.map((w: string) => <p key={w} className="mt-1 break-words text-[12.5px] font-semibold text-amber-700">{w}</p>)}
              </article>))}
          </div>
          <button disabled={busy || !preview.summary.valid} className={`${btn} mt-4`}
            onClick={async () => {
              const r = await act(() => api.post('/api/shop-owner/products/import',
                { csv_text: csvText }), 'CSV import শেষ — result নিচে দেখুন');
              if (r) { setImportResult(r); setPreview(r); onProductsChanged?.(); }
            }}>
            {preview.summary.valid}টা valid product import confirm করুন</button>
        </div>}
        {importResult && <div className="mt-4 rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13px] font-bold text-[#075e59]">
          Import হয়েছে {importResult.summary.imported}টা · Error {importResult.summary.errors}টা ·
          Duplicate {importResult.summary.duplicates}টা ·
          ছবি ছাড়া hidden {importResult.summary.hidden_without_photo}টা।
          <span className="block font-semibold">{importResult.note_bn}</span>
        </div>}
      </div>}
    </section>
  );
}

/* ---------------- Reseller ---------------- */
export function ResellerNetworkTools({ orders }: any) {
  const [tab, setTab] = useState('creatives');
  const [msg, setMsg] = useState('');
  const [creatives, setCreatives] = useState<any[]>([]);
  const [messages, setMessages] = useState<any>(null);
  const [invites, setInvites] = useState<any[]>([]);
  const [directory, setDirectory] = useState<any>(null);
  const [queries, setQueries] = useState<any[]>([]);
  const [dirForm, setDirForm] = useState<any>({
    opt_in: false, display_name: '', categories: '', area: '', bio: '' });
  const [queryForm, setQueryForm] = useState({
    order_id: '', reason_category: 'commission_missing', message: '' });
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [c, m, i, d, q] = await Promise.allSettled([
      api.get('/api/reseller/creatives'), api.get('/api/reseller/messages'),
      api.get('/api/reseller/invites'), api.get('/api/reseller/directory-profile'),
      api.get('/api/reseller/transaction-queries')]);
    if (c.status === 'fulfilled') setCreatives(c.value.creatives || []);
    if (m.status === 'fulfilled') setMessages(m.value);
    if (i.status === 'fulfilled') setInvites(i.value.invites || []);
    if (d.status === 'fulfilled') {
      setDirectory(d.value);
      setDirForm({ opt_in: !!d.value.profile?.opt_in,
        display_name: d.value.profile?.display_name || '',
        categories: (d.value.profile?.categories || []).join(', '),
        area: d.value.profile?.area || '', bio: d.value.profile?.bio || '' });
    }
    if (q.status === 'fulfilled') setQueries(q.value.queries || []);
  };
  useEffect(() => { load(); }, []);
  const act = async (fn: () => Promise<any>, ok: string) => {
    if (busy) return; setBusy(true);
    try { const r = await fn(); setMsg(ok); await load(); return r; }
    catch (e: any) { setMsg(e?.message || 'হয়নি'); }
    finally { setBusy(false); }
  };
  return (
    <div className="mx-auto w-full max-w-[1100px] px-3 py-5 sm:px-5">
      <h2 className="flex items-center gap-2 text-[20px] font-black text-[#0b3436]">
        <Users size={21} className="text-[#087f72]" /> Brand Network</h2>
      <p className="mt-1 text-[13px] font-semibold text-[#47665a]">
        Joined brand-এর ready creative, message, invite আর transaction query এখানে পাবেন।</p>
      {msg && <p className="mt-3 break-words rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13px] font-bold text-[#075e59]">{msg}</p>}
      <div className="mt-4"><Tabs value={tab} setValue={setTab} items={[
        ['creatives', 'Creatives'],
        ['inbox', `Inbox${messages?.unread ? ` (${messages.unread})` : ''}`],
        ['invites', 'Invite'], ['directory', 'Directory Profile'],
        ['queries', 'Transaction Query'], ['statement', 'Statement PDF']]} /></div>

      {tab === 'creatives' && <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {creatives.map((c: any) => (
          <article key={c.id} className={card}>
            {c.image_url && <img src={c.image_url} alt=""
              className="mb-3 h-52 w-full rounded-xl bg-white object-contain" />}
            <p className="break-words font-extrabold text-[#0b3436]">{c.title}</p>
            <p className="text-[12px] font-bold text-[#087f72]">{c.shop_name}
              {c.product_name ? ` · ${c.product_name}` : ''}</p>
            <p className="mt-2 whitespace-pre-wrap break-words text-[13px] font-semibold text-[#47665a]">{c.caption}</p>
            {c.offer_text && <p className="mt-2 break-words rounded-xl bg-[#e8f6f3] px-3 py-2 text-[13px] font-extrabold text-[#075e59]">{c.offer_text}</p>}
            {!!c.conditional_rules?.length && <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] font-bold text-amber-800">
              <p>শর্তসাপেক্ষ commission rule (base commission-এর বাইরে, শর্ত মিললেই):</p>
              {c.conditional_rules.map((r: any) => (
                <p key={r.id} className="mt-0.5 break-words">
                  {r.name}: {r.condition_label} → {r.action_label}</p>))}
            </div>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={ghost} onClick={() => copyText(
                [c.caption, c.offer_text, c.tracking_url].filter(Boolean).join('\n'), setMsg)}>
                <Copy size={14} className="mr-1 inline" /> Caption copy</button>
              {c.tracking_url && <button className={ghost}
                onClick={() => copyText(c.tracking_url, setMsg)}>
                <Copy size={14} className="mr-1 inline" /> আমার tracking link</button>}
              {c.image_url && <a className={ghost} href={c.image_url}
                download target="_blank" rel="noreferrer">
                <Download size={14} className="mr-1 inline" /> ছবি download/open</a>}
            </div>
          </article>))}
        {!creatives.length && <p className="text-[13px] font-semibold text-[#5b7377]">
          Joined brand-এর active creative এখনো নেই। Brand program-এ join করলে এখানে ready post পাবেন।</p>}
      </div>}

      {tab === 'inbox' && <div className="mt-4 space-y-3">
        {(messages?.messages || []).map((m: any) => (
          <article key={m.id} className={`${card} ${m.is_read ? '' : 'ring-2 ring-[#087f72]/30'}`}>
            <div className="flex flex-wrap justify-between gap-2">
              <p className="min-w-0 break-words font-extrabold text-[#0b3436]">
                {m.shop_name}: {m.subject}</p>
              <span className="text-[11px] font-bold text-[#5b7377]">
                {m.is_read ? 'পড়া হয়েছে' : 'নতুন'} · {fmt(m.created_at)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-[13px] font-semibold text-[#47665a]">{m.body}</p>
            {(m.product_name || m.creative_title) && <p className="mt-2 text-[12.5px] font-bold text-[#075e59]">
              {m.product_name ? `Product: ${m.product_name}` : ''}
              {m.creative_title ? ` Creative: ${m.creative_title}` : ''}</p>}
            {!m.is_read && <button className={`${ghost} mt-3`} onClick={() => act(
              () => api.post(`/api/reseller/messages/${m.id}/read`, {}), 'Message পড়া হয়েছে')}>
              <Inbox size={14} className="mr-1 inline" /> পড়েছি</button>}
          </article>))}
        {!messages?.messages?.length && <p className="text-[13px] font-semibold text-[#5b7377]">
          Brand message এখনো আসেনি।</p>}
      </div>}

      {tab === 'invites' && <div className="mt-4 space-y-3">
        {invites.map((i: any) => (
          <article key={i.id} className={card}>
            <p className="break-words font-extrabold text-[#0b3436]">{i.shop_name}
              <span className="ml-2 text-[11px] text-[#5b7377]">{i.status}</span></p>
            <p className="mt-1 break-words text-[13px] font-semibold text-[#47665a]">
              {i.message || 'Brand program-এ join করার invite পাঠিয়েছে।'}</p>
            <p className="mt-1 text-[12px] font-bold text-[#5b7377]">
              {i.niche_bn || ''} · শেষ সময় {fmt(i.expires_at)}</p>
            {i.status === 'pending' && <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={busy} className={btn} onClick={() => act(
                () => api.post(`/api/reseller/invites/${i.id}/decision`, { decision: 'accepted' }),
                'Invite accept হয়েছে — আপনি এখন এই program-এ joined')}>Accept ও join করুন</button>
              <button disabled={busy} className={ghost} onClick={() => act(
                () => api.post(`/api/reseller/invites/${i.id}/decision`, { decision: 'declined' }),
                'Invite decline করা হয়েছে')}>Decline</button>
            </div>}
          </article>))}
        {!invites.length && <p className="text-[13px] font-semibold text-[#5b7377]">
          কোনো brand invite এখনো আসেনি। Directory profile opt-in করলে brand আপনাকে খুঁজে invite করতে পারবে।</p>}
      </div>}

      {tab === 'directory' && <form className="mt-4 grid gap-3" onSubmit={e => {
        e.preventDefault();
        act(() => api.put('/api/reseller/directory-profile', {
          opt_in: dirForm.opt_in, display_name: dirForm.display_name,
          categories: dirForm.categories.split(',').map((v: string) => v.trim()).filter(Boolean),
          area: dirForm.area, bio: dirForm.bio }), 'Directory profile save হয়েছে');
      }}>
        <p className="rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold text-[#47665a]">
          {directory?.privacy_bn || 'Opt-in করলেই শুধু approved brand directory-তে আপনাকে দেখবে।'}</p>
        <label className="flex items-center gap-2 rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13.5px] font-extrabold text-[#075e59]">
          <input type="checkbox" checked={dirForm.opt_in}
            onChange={e => setDirForm({ ...dirForm, opt_in: e.target.checked })} />
          Publisher directory-তে আমাকে দেখান (opt-in)</label>
        <input value={dirForm.display_name} placeholder="Display name"
          onChange={e => setDirForm({ ...dirForm, display_name: e.target.value })} className={input} />
        <input value={dirForm.categories} placeholder="Category/interests — comma দিয়ে লিখুন"
          onChange={e => setDirForm({ ...dirForm, categories: e.target.value })} className={input} />
        <input value={dirForm.area} placeholder="Area/district (optional, পুরো ঠিকানা নয়)"
          onChange={e => setDirForm({ ...dirForm, area: e.target.value })} className={input} />
        <textarea rows={3} value={dirForm.bio} placeholder="Short bio — phone/email লিখবেন না"
          onChange={e => setDirForm({ ...dirForm, bio: e.target.value })} className={input} />
        <button disabled={busy} className={btn}>Directory profile save করুন</button>
      </form>}

      {tab === 'queries' && <div className="mt-4">
        <form className="grid gap-3 rounded-3xl border border-[#dce8e6] bg-white p-4" onSubmit={e => {
          e.preventDefault();
          act(() => api.post('/api/reseller/transaction-queries', {
            order_id: Number(queryForm.order_id),
            reason_category: queryForm.reason_category,
            message: queryForm.message }), 'Transaction query পাঠানো হয়েছে');
        }}>
          <h3 className="flex items-center gap-2 font-extrabold text-[#0b3436]">
            <MessageCircle size={17} className="text-[#087f72]" /> নতুন query</h3>
          <select required value={queryForm.order_id} aria-label="Order"
            onChange={e => setQueryForm({ ...queryForm, order_id: e.target.value })} className={input}>
            <option value="">নিজের order বেছে নিন</option>
            {(orders || []).map((o: any) => (
              <option key={o.id} value={o.id}>
                {o.code} · {o.product_name} · {o.status} · commission {o.commission_status}
                {o.decline_reason ? ` · কারণ: ${o.decline_reason}` : ''}</option>))}
          </select>
          <select value={queryForm.reason_category} aria-label="Query reason"
            onChange={e => setQueryForm({ ...queryForm, reason_category: e.target.value })} className={input}>
            <option value="commission_missing">Commission পাইনি</option>
            <option value="declined_reason">Decline-এর কারণ জানতে চাই</option>
            <option value="return_cancel">Return/cancel নিয়ে প্রশ্ন</option>
            <option value="amount_wrong">Commission amount ভুল মনে হচ্ছে</option>
            <option value="delivery_status">Delivery status নিয়ে প্রশ্ন</option>
            <option value="other">অন্য সমস্যা</option>
          </select>
          <textarea required rows={4} value={queryForm.message}
            placeholder="সমস্যাটা বিস্তারিত লিখুন"
            onChange={e => setQueryForm({ ...queryForm, message: e.target.value })} className={input} />
          <button disabled={busy} className={btn}>Query পাঠান</button>
        </form>
        <div className="mt-4">
          <QueryList queries={queries} reload={load} canResolve setMsg={setMsg} />
        </div>
      </div>}

      {tab === 'statement' && <div className="mt-4 rounded-3xl border border-[#dce8e6] bg-white p-4">
        <StatementBox endpoint="/api/reseller/statement.pdf"
          filenamePrefix="ribhlife-reseller-statement" setMsg={setMsg}
          note="Validated earning, reversal, payout paid/requested, pending/hold আর opening/closing payable balance থাকবে।" />
      </div>}
    </div>
  );
}

function AdminStatements({ data, setMsg }: any) {
  const [shopId, setShopId] = useState('');
  const [resellerId, setResellerId] = useState('');
  return <div className="mt-4 grid gap-4">
    <div className={card}>
      <h3 className="mb-3 font-extrabold text-[#0b3436]">Brand statement</h3>
      <select value={shopId} aria-label="Statement shop" className={`${input} mb-3`}
        onChange={e => setShopId(e.target.value)}>
        <option value="">External shop বেছে নিন</option>
        {(data.statement_shops || []).map((s: any) => (
          <option key={s.id} value={s.id}>{s.name}</option>))}
      </select>
      {shopId
        ? <StatementBox endpoint={`/api/admin/statements/shop/${shopId}.pdf`}
            filenamePrefix="ribhlife-brand-statement" setMsg={setMsg}
            note="নির্বাচিত brand-এর deposit/commission statement।" />
        : <p className="text-[12.5px] font-semibold text-[#5b7377]">আগে shop বেছে নিন।</p>}
    </div>
    <div className={card}>
      <h3 className="mb-3 font-extrabold text-[#0b3436]">Reseller statement</h3>
      <select value={resellerId} aria-label="Statement reseller" className={`${input} mb-3`}
        onChange={e => setResellerId(e.target.value)}>
        <option value="">Reseller বেছে নিন</option>
        {(data.statement_resellers || []).map((r: any) => (
          <option key={r.id} value={r.id}>{r.name}</option>))}
      </select>
      {resellerId
        ? <StatementBox endpoint={`/api/admin/statements/reseller/${resellerId}.pdf`}
            filenamePrefix="ribhlife-reseller-statement" setMsg={setMsg}
            note="নির্বাচিত reseller-এর earning/payout statement।" />
        : <p className="text-[12.5px] font-semibold text-[#5b7377]">আগে reseller বেছে নিন।</p>}
    </div>
  </div>;
}

/* ---------------- Admin oversight ---------------- */
export function AdminNetworkTools() {
  const [tab, setTab] = useState('fraud');
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const load = () => api.get('/api/admin/network-tools').then(setData)
    .catch((e: any) => setMsg(e?.message || 'Load হয়নি'));
  useEffect(() => { load(); }, []);
  const act = async (fn: () => Promise<any>, ok: string) => {
    try { await fn(); setMsg(ok); load(); }
    catch (e: any) { setMsg(e?.message || 'হয়নি'); }
  };
  if (!data) return <div className="p-6 text-[13px] font-bold text-[#5b7377]">
    {msg || 'Network tools load হচ্ছে…'}</div>;
  return (
    <div className="min-w-0">
      <h1 className="flex items-center gap-2 text-[20px] font-black text-[#0b3436]">
        <ShieldCheck size={21} className="text-[#087f72]" /> Network Tools Oversight</h1>
      <p className="mt-1 text-[13px] font-semibold text-[#47665a]">
        Brand creative/message moderation, invite list আর transaction query।
        এই page শুধু admin-এর; support role এখানে ঢুকতে পারবে না।</p>
      {msg && <p className="mt-3 break-words rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13px] font-bold text-[#075e59]">{msg}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[['Creatives', data.counts?.creatives], ['Messages', data.counts?.messages],
          ['Invites', data.counts?.invites], ['Open queries', data.counts?.open_queries],
          ['Commission rules', data.counts?.commission_rules],
          ['Open fraud alerts', data.counts?.open_fraud_alerts]]
          .map(([t, v]: any) => <div key={t} className="rounded-2xl bg-white p-3 ring-1 ring-[#dce8e6]">
            <p className="text-[11px] font-bold text-[#5b7377]">{t}</p>
            <p className="text-[18px] font-black text-[#0b3436]">{v ?? 0}</p></div>)}
      </div>
      <div className="mt-4"><Tabs value={tab} setValue={setTab} items={[
        ['fraud', `Fraud Alerts${data.counts?.open_fraud_alerts ? ` (${data.counts.open_fraud_alerts})` : ''}`],
        ['queries', 'Transaction Queries'], ['rules', 'Commission Rules'],
        ['creatives', 'Creatives'], ['messages', 'Brand Messages'],
        ['invites', 'Invites'], ['statements', 'Statements']]} /></div>

      {tab === 'fraud' && <div className="mt-4 space-y-3">
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[12.5px] font-bold text-amber-800">
          Alert মানে শুধু যাচাই করার সংকেত — system নিজে থেকে কাউকে suspend/cancel করে না।
          সিদ্ধান্ত admin-এর। এই তথ্য support role দেখতে পাবে না।</p>
        {(data.fraud_alerts || []).map((a: any) => (
          <article key={a.id} className={card}>
            <p className="break-words font-extrabold text-[#0b3436]">
              <span className={`mr-2 rounded-full px-2 py-0.5 text-[11px] ${
                a.severity === 'high' ? 'bg-red-50 text-red-700'
                  : a.severity === 'medium' ? 'bg-amber-50 text-amber-700'
                  : 'bg-[#f4f7f7] text-[#47665a]'}`}>{a.severity}</span>
              {a.alert_type}
              <span className="ml-2 text-[11px] font-bold text-[#5b7377]">
                {a.occurrences} বার · {fmt(a.updated_at)}</span></p>
            <p className="mt-1 break-words text-[13px] font-semibold text-[#47665a]">{a.reason_bn}</p>
            <p className="mt-1 break-words text-[12px] font-bold text-[#5b7377]">
              {a.shop_name ? `Shop: ${a.shop_name} · ` : ''}
              {a.reseller_name ? `Reseller: ${a.reseller_name} · ` : ''}
              {a.order_code ? `Order: ${a.order_code}` : ''}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={ghost} onClick={() => act(
                () => api.post(`/api/admin/fraud-alerts/${a.id}/status`,
                  { status: 'reviewed' }), 'Alert reviewed হয়েছে')}>Reviewed</button>
              <button className={ghost} onClick={() => {
                const note = window.prompt('Dismiss করার note (optional)', '') || '';
                act(() => api.post(`/api/admin/fraud-alerts/${a.id}/status`,
                  { status: 'dismissed', note }), 'Alert dismissed হয়েছে');
              }}>Dismiss</button>
            </div>
          </article>))}
        {!data.fraud_alerts?.length && <p className="text-[13px] font-semibold text-[#5b7377]">
          Open fraud alert নেই।</p>}
      </div>}
      {tab === 'rules' && <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {(data.commission_rules || []).map((r: any) => (
          <article key={r.id} className={card}>
            <p className="break-words font-extrabold text-[#0b3436]">{r.name}
              <span className="ml-2 rounded-full bg-[#e8f6f3] px-2 py-0.5 text-[11px] text-[#075e59]">
                Priority {r.priority}</span></p>
            <p className="mt-1 break-words text-[12.5px] font-semibold text-[#47665a]">
              {r.shop_name} · {r.condition_label} → {r.action_label}</p>
            <p className="mt-1 text-[12px] font-bold text-[#5b7377]">
              {r.admin_disabled ? 'Admin disabled' : r.status} ·
              {' '}{r.starts_at || 'শুরু থেকে'} — {r.ends_at || 'শেষ তারিখ নেই'}</p>
            {r.admin_disable_reason && <p className="mt-1 break-words text-[12px] font-bold text-red-700">
              কারণ: {r.admin_disable_reason}</p>}
            <button className={`${ghost} mt-3`} onClick={() => {
              if (r.admin_disabled) {
                act(() => api.post(
                  `/api/admin/network-tools/commission-rules/${r.id}/disable`,
                  { disabled: false }), 'Rule আবার চালু করা যাবে');
              } else {
                const reason = window.prompt('Rule বন্ধ করার কারণ লিখুন', '');
                if (reason) act(() => api.post(
                  `/api/admin/network-tools/commission-rules/${r.id}/disable`,
                  { disabled: true, reason }), 'Rule admin বন্ধ করেছে');
              }
            }}>{r.admin_disabled ? 'Admin enable করুন' : 'Abusive হলে disable করুন'}</button>
          </article>))}
        {!data.commission_rules?.length && <p className="text-[13px] font-semibold text-[#5b7377]">
          Commission rule নেই।</p>}
      </div>}
      {tab === 'statements' && <AdminStatements data={data} setMsg={setMsg} />}

      {tab === 'queries' && <div className="mt-4">
        <QueryList queries={data.queries || []} reload={load} canResolve setMsg={setMsg} />
      </div>}
      {tab === 'creatives' && <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {(data.creatives || []).map((c: any) => (
          <article key={c.id} className={card}>
            {c.image_url && <img src={c.image_url} alt=""
              className="mb-3 h-44 w-full rounded-xl bg-white object-contain" />}
            <p className="break-words font-extrabold text-[#0b3436]">{c.title}</p>
            <p className="text-[12px] font-bold text-[#087f72]">{c.shop_name} · {c.status}
              {c.admin_hidden ? ' · Admin hidden' : ''}</p>
            <p className="mt-2 whitespace-pre-wrap break-words text-[13px] font-semibold text-[#47665a]">{c.caption}</p>
            {c.offer_text && <p className="mt-1 break-words text-[12.5px] font-bold text-[#075e59]">{c.offer_text}</p>}
            {c.admin_hide_reason && <p className="mt-1 text-[12px] font-bold text-red-700">
              কারণ: {c.admin_hide_reason}</p>}
            <button className={`${ghost} mt-3`} onClick={() => {
              if (c.admin_hidden) {
                act(() => api.post(`/api/admin/network-tools/creatives/${c.id}/hide`,
                  { hidden: false }), 'Creative আবার দেখানো যাবে');
              } else {
                const reason = window.prompt('Creative লুকানোর কারণ লিখুন', '');
                if (reason) act(() => api.post(
                  `/api/admin/network-tools/creatives/${c.id}/hide`,
                  { hidden: true, reason }), 'Creative লুকানো হয়েছে');
              }
            }}>{c.admin_hidden ? 'Unhide করুন' : 'Abusive হলে লুকান'}</button>
          </article>))}
        {!data.creatives?.length && <p className="text-[13px] font-semibold text-[#5b7377]">Creative নেই।</p>}
      </div>}
      {tab === 'messages' && <div className="mt-4 space-y-3">
        {(data.messages || []).map((m: any) => (
          <article key={m.id} className={card}>
            <p className="break-words font-extrabold text-[#0b3436]">
              {m.shop_name}: {m.subject}
              <span className="ml-2 text-[11px] text-[#5b7377]">{m.status}</span></p>
            <p className="mt-2 whitespace-pre-wrap break-words text-[13px] font-semibold text-[#47665a]">{m.body}</p>
            <p className="mt-2 text-[12px] font-bold text-[#5b7377]">
              Recipients {m.recipient_count} · Read {m.read_count || 0} · {fmt(m.created_at)}</p>
            {m.admin_hide_reason && <p className="mt-1 text-[12px] font-bold text-red-700">
              কারণ: {m.admin_hide_reason}</p>}
            <button className={`${ghost} mt-3`} onClick={() => {
              if (m.status === 'hidden') {
                act(() => api.post(`/api/admin/network-tools/messages/${m.id}/hide`,
                  { hidden: false }), 'Message আবার দেখানো যাবে');
              } else {
                const reason = window.prompt('Message লুকানোর কারণ লিখুন', '');
                if (reason) act(() => api.post(
                  `/api/admin/network-tools/messages/${m.id}/hide`,
                  { hidden: true, reason }), 'Message লুকানো হয়েছে');
              }
            }}>{m.status === 'hidden' ? 'Unhide করুন' : 'Abusive হলে লুকান'}</button>
          </article>))}
        {!data.messages?.length && <p className="text-[13px] font-semibold text-[#5b7377]">Brand message নেই।</p>}
      </div>}
      {tab === 'invites' && <div className="mt-4 overflow-x-auto rounded-2xl bg-white ring-1 ring-[#dce8e6]">
        <table className="min-w-[640px] w-full text-left text-[12.5px]">
          <thead className="bg-[#f4f7f7] text-[#5b7377]"><tr>
            <th className="px-4 py-3">Brand</th><th className="px-4 py-3">Reseller</th>
            <th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th>
          </tr></thead>
          <tbody>{(data.invites || []).map((i: any) => (
            <tr key={i.id} className="border-t border-[#eef3f1] font-semibold text-[#33565a]">
              <td className="px-4 py-3">{i.shop_name}</td>
              <td className="px-4 py-3">{i.reseller_name}</td>
              <td className="px-4 py-3">{i.status}</td>
              <td className="px-4 py-3">{fmt(i.expires_at)}</td>
            </tr>))}</tbody>
        </table>
        {!data.invites?.length && <p className="p-4 text-[13px] font-semibold text-[#5b7377]">Invite নেই।</p>}
      </div>}
    </div>
  );
}
