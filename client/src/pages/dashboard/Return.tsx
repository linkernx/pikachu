import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useSite } from '../../lib/site';
import { ImageWithFallback, Spinner } from '../../components/ui';

/* Return & Refund Request — reference 16959_17_pqfd, dedicated screen.
   Real submit: support ticket (category=return) with selected items,
   reason, comments and refund method. No Nagad/bank, no fake photo
   upload (no customer upload API — support asks for photos in ticket). */
export default function ReturnRequest() {
  const { code } = useParams();
  const { t, lang, fmt, pick } = useLang();
  const bn = lang === 'bn';
  const nav = useNavigate();
  const site = useSite();
  const returnDays = site?.settings.return_period_days ?? 7;
  const [o, setO] = useState<any | null>(null);
  const [err, setErr] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [method, setMethod] = useState<'wallet' | 'bkash' | 'rocket'>('wallet');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/api/orders/${code}`).then((r: any) => {
      setO(r);
      setSelected((r.items || []).map((i: any) => i.id));
    }).catch(() => setErr(true));
  }, [code]);

  if (err) return <div className="py-16 text-center text-sm font-semibold text-[#5f7269]">{t('c.notFound')} · <Link to="/dashboard/orders" className="link">{t('dash.orders')}</Link></div>;
  if (!o) return <Spinner />;

  const items = (o.items || []).filter((i: any) => selected.includes(i.id));
  const refundTotal = items.reduce((s: number, i: any) => s + i.price * i.qty, 0);
  const reasons = bn
    ? ['ভুল সাইজ / ফিট', 'ক্ষতিগ্রস্ত পণ্য', 'বর্ণনার সাথে মেলে না', 'ত্রুটিপূর্ণ পণ্য', 'মন বদলেছে']
    : ['Wrong Size / Fit', 'Damaged Item', 'Not as Described', 'Defective Product', 'Changed My Mind'];
  const methods = [
    ['wallet', bn ? 'RibhLife ওয়ালেট' : 'RibhLife Wallet', bn ? 'যাচাইয়ের পর ওয়ালেটে যোগ হবে' : 'Added to wallet after verification'],
    ['bkash', bn ? 'bKash মোবাইল ব্যাংকিং' : 'bKash Mobile Banking', bn ? 'যাচাইয়ের পর পাঠানো হবে' : 'Sent after verification'],
    ['rocket', bn ? 'Rocket মোবাইল ব্যাংকিং' : 'Rocket Mobile Banking', bn ? 'যাচাইয়ের পর পাঠানো হবে' : 'Sent after verification'],
  ] as const;
  const steps = bn
    ? ['পণ্য ও কারণ বেছে নিন', 'বিস্তারিত দিন', 'রিফান্ডের মাধ্যম', 'আবেদন জমা']
    : ['Select Item & Reason', 'Add Details', 'Choose Refund Method', 'Request Submitted'];

  const submit = async () => {
    if (!reason || !items.length) return;
    setBusy(true); setError('');
    try {
      await api.post('/api/support/tickets', {
        category: 'return', order_code: o.code,
        subject: (bn ? 'রিটার্ন আবেদন: ' : 'Return request: ') + reason,
        body: [
          `${bn ? 'কারণ' : 'Reason'}: ${reason}`,
          `${bn ? 'পণ্য' : 'Items'}: ${items.map((i: any) => `${pick(i, 'name')} × ${i.qty}`).join(', ')}`,
          `${bn ? 'মন্তব্য' : 'Comments'}: ${comment || '-'}`,
          `${bn ? 'রিফান্ডের মাধ্যম' : 'Refund method'}: ${method}`,
          `${bn ? 'রিফান্ডের পরিমাণ (পণ্যের দাম)' : 'Refund amount (items)'}: ${fmt(refundTotal)}`,
        ].join('\n'),
      });
      setDone(true);
    } catch (e: any) {
      setError(e?.data?.error || e?.message || t('c.error'));
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[#7d8f86]">
        <Link to="/dashboard/orders" className="hover:text-[#087f72]">{bn ? 'আমার অর্ডার' : 'My Orders'}</Link><span>›</span>
        <Link to={`/dashboard/orders/${o.code}`} className="hover:text-[#087f72]">{bn ? 'অর্ডার' : 'Order'} #{o.code}</Link><span>›</span>
        <span className="font-bold text-[#0b3436]">{bn ? 'রিটার্ন ও রিফান্ডের আবেদন' : 'Return & Refund Request'}</span>
      </nav>
      <div>
        <h1 className="text-xl font-black tracking-tight text-[#0b3436] sm:text-2xl">{bn ? 'রিটার্ন ও রিফান্ডের আবেদন' : 'Request Return & Refund'}</h1>
        <p className="mt-0.5 text-[12.5px] text-[#5f7269]">
          {bn ? `অর্ডার #${o.code}-এর রিটার্ন আবেদন জমা দিন। ডেলিভারির ${returnDays} দিনের মধ্যে আবেদন করুন।`
              : `Submit your return request for Order #${o.code}. Return items within ${returnDays} days of delivery.`}
        </p>
      </div>

      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11.5px] font-bold text-[#7d8f86]" aria-label="Return steps">
        {steps.map((label, i) => (
          <li key={label} className="flex items-center gap-2">
            <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-black ${done || i === 0 ? 'bg-[#0a9d6c] text-white' : 'border border-[#dce8e6] bg-white'}`}>{done && i === 3 ? '✓' : i + 1}</span>
            <span className={done || i === 0 ? 'text-[#087f72]' : ''}>{label}</span>
            {i < steps.length - 1 && <span className="h-px w-6 bg-[#dce8e6] sm:w-10" aria-hidden />}
          </li>
        ))}
      </ol>

      {done ? (
        <div className="rounded-2xl border border-[#cdeadd] bg-[#eef8f4] p-6 text-center">
          <BadgeCheck size={36} className="mx-auto text-[#087f72]" />
          <p className="mt-3 text-[15px] font-extrabold text-[#0b3436]">{bn ? 'আবেদন জমা হয়েছে' : 'Request submitted'}</p>
          <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-[#5f7269]">
            {bn ? 'সাপোর্ট টিকিটে উত্তর পাবেন। প্রয়োজনে সাপোর্ট পণ্যের ছবি চাইতে পারে।'
                : 'You will get a reply in your support ticket. Support may ask for photos of the item if needed.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link to="/dashboard/support" className="rounded-xl bg-[#0a9d6c] px-5 py-2.5 text-[13px] font-extrabold text-white">{bn ? 'সাপোর্ট টিকিট দেখুন' : 'View Support Ticket'}</Link>
            <Link to={`/dashboard/orders/${o.code}`} className="rounded-xl border border-[#dce8e6] bg-white px-5 py-2.5 text-[13px] font-extrabold text-[#47665a]">{bn ? 'অর্ডারে ফিরুন' : 'Back to Order'}</Link>
          </div>
        </div>
      ) : o.status !== 'delivered' ? (
        <p className="rounded-2xl border border-[#dce8e6] bg-white p-5 text-[13px] font-semibold text-[#5f7269]">
          {bn ? 'ডেলিভারি হওয়ার পর এখান থেকে রিটার্নের আবেদন করা যাবে। সমস্যা থাকলে সাপোর্টে জানান।'
              : 'You can request a return here after delivery. Contact support if there is a problem.'}
        </p>
      ) : (
        <section className="rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-card sm:p-5">
          <p className="text-[13px] font-extrabold text-[#0b3436]">{bn ? 'রিটার্নের পণ্য বেছে নিন' : 'Select Items to Return'}</p>
          <div className="mt-3 space-y-2.5">
            {(o.items || []).map((it: any) => (
              <label key={it.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${selected.includes(it.id) ? 'border-[#087f72] bg-[#eef8f4]' : 'border-[#dce8e6]'}`}>
                <input type="checkbox" checked={selected.includes(it.id)}
                  onChange={e => setSelected(sel => e.target.checked ? [...sel, it.id] : sel.filter(x => x !== it.id))}
                  className="h-[18px] w-[18px] shrink-0 rounded accent-[#087f72]" />
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#eef6f1]">
                  <ImageWithFallback src={it.images?.[0]} alt={pick(it, 'name')} className="h-full w-full object-contain" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-2 block text-[13px] font-extrabold leading-snug text-[#0b3436]">{pick(it, 'name')}</span>
                  <span className="mt-0.5 block text-[11.5px] font-semibold text-[#7d8f86]">
                    {it.variant ? Object.entries(JSON.parse(it.variant)).map(([k, v]) => `${k}: ${v}`).join(' · ') : ''} × {it.qty}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-bold text-[#087f72]">
                    {bn ? 'ডেলিভারি হয়েছে' : 'Delivered'} {fmtDate(o.updated_at || o.created_at, lang)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[14px] font-black text-[#0b3436]">{fmt(it.price * it.qty)}</span>
                  <span className="block text-[11px] font-semibold text-[#7d8f86]">{it.qty} {bn ? 'টি' : 'item(s)'}</span>
                </span>
              </label>
            ))}
          </div>

          <p className="mt-5 text-[13px] font-extrabold text-[#0b3436]">{bn ? 'রিটার্নের কারণ বেছে নিন' : 'Select Reason for Return'}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {reasons.map(r => (
              <button key={r} type="button" onClick={() => setReason(r)}
                className={`rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition ${reason === r ? 'border-[#0a9d6c] bg-[#e8f6f3] text-[#087f72]' : 'border-[#dce8e6] text-[#47665a] hover:border-[#087f72]'}`}>
                {reason === r ? '✓ ' : ''}{r}
              </button>
            ))}
          </div>

          <p className="mt-4 text-[12.5px] font-extrabold text-[#0b3436]">{bn ? 'আরও মন্তব্য (ঐচ্ছিক)' : 'Additional Comments (Optional)'}</p>
          <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2} maxLength={500}
            placeholder={bn ? 'সমস্যাটা সংক্ষেপে লিখুন…' : 'Briefly describe the issue…'}
            className="mt-1.5 w-full rounded-xl border border-[#dce8e6] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#087f72]" />
          <p className="mt-2 text-[11.5px] font-semibold text-[#7d8f86]">
            {bn ? 'ছবি লাগলে সাপোর্ট টিকিটে চাওয়া হবে।' : 'If photos are needed, support will ask in the ticket.'}
          </p>

          <p className="mt-5 text-[13px] font-extrabold text-[#0b3436]">{bn ? 'রিফান্ডের মাধ্যম' : 'Refund Payment Method'}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {methods.map(([v, label, sub]) => (
              <button key={v} type="button" onClick={() => setMethod(v)}
                className={`rounded-2xl border p-3.5 text-left transition ${method === v ? 'border-[#0a9d6c] bg-[#e8f6f3]' : 'border-[#dce8e6] hover:border-[#087f72]'}`}>
                <span className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0b3436]">
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${method === v ? 'border-[#087f72] bg-[#087f72]' : 'border-[#dce8e6] bg-white'}`}>
                    {method === v && <span className="h-1 w-1 rounded-full bg-white" />}
                  </span>
                  {label}
                </span>
                <span className="mt-1 block pl-6 text-[11px] font-semibold text-[#7d8f86]">{sub}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-2 rounded-2xl bg-[#eef8f4] p-4 text-[12.5px] sm:grid-cols-2">
            <p className="flex justify-between gap-3"><span className="font-semibold text-[#5f7269]">{bn ? 'পণ্যের দাম:' : 'Subtotal:'}</span><b className="text-[#0b3436]">{fmt(refundTotal)}</b></p>
            <p className="flex justify-between gap-3"><span className="font-semibold text-[#5f7269]">{bn ? 'মোট রিফান্ড:' : 'Grand Refund Amount:'}</span><b className="text-[#0b3436]">{fmt(refundTotal)}</b></p>
            <p className="flex justify-between gap-3"><span className="font-semibold text-[#5f7269]">{bn ? 'ডেলিভারি চার্জ ফেরত:' : 'Shipping Fee Refunded:'}</span><b className="text-[#0b3436]">{fmt(0)}</b></p>
            <p className="flex justify-between gap-3"><span className="font-semibold text-[#5f7269]">{bn ? 'মাধ্যম:' : 'Method:'}</span><b className="text-[#0b3436]">{methods.find(m => m[0] === method)?.[1]}</b></p>
          </div>

          {error && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-[12.5px] font-bold text-red-600">{error}</p>}
          <div className="mt-5 flex items-center justify-between gap-2">
            <button type="button" onClick={() => nav(`/dashboard/orders/${o.code}`)}
              className="rounded-xl border border-[#dce8e6] px-4 py-2.5 text-[13px] font-bold text-[#47665a] hover:bg-[#eef6f1]">{bn ? 'বাতিল' : 'Cancel'}</button>
            <button type="button" onClick={submit} disabled={!reason || !items.length || busy}
              className="rounded-xl bg-[#0a9d6c] px-6 py-2.5 text-[13px] font-extrabold text-white shadow hover:bg-[#087f72] disabled:opacity-40">
              {busy ? t('c.loading') : (bn ? 'রিটার্নের আবেদন জমা দিন' : 'Submit Return Request')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
