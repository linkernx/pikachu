import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Headset, Plus, Send, X } from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Spinner } from '../../components/ui';

const statusLabel: Record<string, [string, string]> = {
  open: ['Open', 'খোলা'], pending_customer: ['Support replied', 'সাপোর্ট উত্তর দিয়েছে'],
  resolved: ['Resolved', 'সমাধান হয়েছে'], closed: ['Closed', 'বন্ধ']
};

export default function Support() {
  const { lang } = useLang(); const bn = lang === 'bn'; const { push: toast } = useToast();
  const [params] = useSearchParams();
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(!!params.get('order'));
  const [form, setForm] = useState({ category: 'order', order_code: params.get('order') || '', subject: '', body: '' });
  const [reply, setReply] = useState(''); const [busy, setBusy] = useState(false);

  const load = () => api.get('/api/support/tickets').then(setTickets).catch(() => setTickets([]));
  useEffect(() => { load(); api.get('/api/orders').then((r: any) => setOrders(Array.isArray(r) ? r : r.orders || [])).catch(() => {}); }, []);
  const open = async (t: any) => {
    const r = await api.get(`/api/support/tickets/${t.id}`);
    setSelected(r.ticket); setMessages(r.messages); setShowForm(false);
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.post('/api/support/tickets', form);
      toast(bn ? 'সাপোর্ট টিকিট তৈরি হয়েছে' : 'Support ticket created');
      setForm({ category: 'order', order_code: '', subject: '', body: '' }); await load(); open(r.ticket);
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  const send = async () => {
    if (!reply.trim() || !selected) return; setBusy(true);
    try { await api.post(`/api/support/tickets/${selected.id}/reply`, { body: reply }); setReply(''); await open(selected); load(); }
    catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <div><h1 className="flex items-center gap-2 text-xl font-extrabold text-[#07402c]"><Headset size={21} /> {bn ? 'কাস্টমার সাপোর্ট' : 'Customer Support'}</h1>
      <p className="mt-1 text-[12px] text-slate-500">{bn ? 'অর্ডার, ডেলিভারি, পেমেন্ট বা ক্যাশব্যাক সমস্যা এখানে জানান।' : 'Get help with orders, delivery, payment or cashback.'}</p></div>
      <button onClick={() => { setShowForm(!showForm); setSelected(null); }} className="flex shrink-0 items-center gap-1 rounded-full bg-[#07402c] px-3.5 py-2.5 text-[12px] font-extrabold text-white"><Plus size={15} /> {bn ? 'নতুন টিকিট' : 'New Ticket'}</button>
    </div>

    {showForm && <form onSubmit={create} className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-card">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[12px] font-bold text-slate-600">{bn ? 'সমস্যার ধরন' : 'Category'}
          <select className="input mt-1" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
            <option value="order">{bn ? 'অর্ডার' : 'Order'}</option><option value="delivery">{bn ? 'ডেলিভারি' : 'Delivery'}</option>
            <option value="payment">{bn ? 'পেমেন্ট' : 'Payment'}</option><option value="cashback">{bn ? 'ক্যাশব্যাক' : 'Cashback'}</option>
            <option value="return">{bn ? 'রিটার্ন' : 'Return'}</option><option value="account">{bn ? 'অ্যাকাউন্ট' : 'Account'}</option>
            <option value="other">{bn ? 'অন্যান্য' : 'Other'}</option>
          </select></label>
        <label className="text-[12px] font-bold text-slate-600">{bn ? 'অর্ডার (যদি থাকে)' : 'Order (optional)'}
          <select className="input mt-1" value={form.order_code} onChange={e => setForm({ ...form, order_code: e.target.value })}>
            <option value="">{bn ? 'অর্ডার ছাড়া' : 'No order'}</option>
            {orders.map(o => <option key={o.id} value={o.code}>{o.code} — {o.status}</option>)}
          </select></label>
      </div>
      <input className="input" required placeholder={bn ? 'বিষয়' : 'Subject'} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
      <textarea className="input" required rows={5} placeholder={bn ? 'আপনার সমস্যাটা বিস্তারিত লিখুন' : 'Describe your problem'} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} />
      <button disabled={busy} className="w-full rounded-full bg-[#07402c] py-3 text-sm font-extrabold text-white disabled:opacity-60">{bn ? 'সাপোর্টে পাঠান' : 'Send to Support'}</button>
    </form>}

    {selected ? <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-card">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
        <div><p className="text-[11px] font-extrabold text-[#a9822e]">{selected.code}{selected.order_code ? ` · ${selected.order_code}` : ''}</p>
        <h2 className="mt-1 text-[15px] font-extrabold text-slate-900">{selected.subject}</h2>
        <p className="mt-1 text-[11px] font-bold text-emerald-700">{statusLabel[selected.status]?.[bn ? 1 : 0] || selected.status}</p></div>
        <button onClick={() => setSelected(null)} aria-label="Close" className="rounded-full p-2 hover:bg-slate-100"><X size={17} /></button>
      </div>
      <div className="max-h-[55vh] space-y-3 overflow-y-auto p-4">
        {messages.map(m => <div key={m.id} className={`flex ${m.sender_role === 'customer' ? 'justify-end' : 'justify-start'}`}>
          <div className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${m.sender_role === 'customer' ? 'bg-[#07402c] text-white' : 'bg-slate-100 text-slate-800'}`}>
            <p className="mb-1 text-[10px] font-extrabold opacity-70">{m.sender_role === 'customer' ? (bn ? 'আপনি' : 'You') : 'RibhLife Support'} · {timeAgo(m.created_at, lang)}</p>
            <p className="whitespace-pre-wrap">{m.body}</p>
          </div></div>)}
      </div>
      {selected.status !== 'closed' && <div className="flex gap-2 border-t border-slate-100 p-3">
        <textarea className="input min-h-11 flex-1" rows={2} value={reply} onChange={e => setReply(e.target.value)} placeholder={bn ? 'উত্তর লিখুন' : 'Write a reply'} />
        <button disabled={busy || !reply.trim()} onClick={send} className="grid w-12 shrink-0 place-items-center rounded-xl bg-[#07402c] text-white disabled:opacity-50" aria-label="Send"><Send size={17} /></button>
      </div>}
    </section> : tickets === null ? <Spinner /> : tickets.length === 0 ? (
      <p className="rounded-2xl border border-dashed border-slate-200 bg-white py-12 text-center text-[13px] text-slate-500">{bn ? 'এখনো কোনো সাপোর্ট টিকিট নেই।' : 'No support tickets yet.'}</p>
    ) : <div className="space-y-2">{tickets.map(t => <button key={t.id} onClick={() => open(t)} className="w-full rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-card">
      <span className="flex items-start justify-between gap-3"><span className="min-w-0"><b className="block truncate text-[13.5px] text-slate-900">{t.subject}</b>
      <span className="mt-1 block text-[11px] text-slate-500">{t.code}{t.order_code ? ` · ${t.order_code}` : ''} · {timeAgo(t.last_message_at, lang)}</span></span>
      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">{statusLabel[t.status]?.[bn ? 1 : 0] || t.status}</span></span>
    </button>)}</div>}
  </div>;
}
