import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, CreditCard, Headset, MapPin, RotateCcw, Search, Star, Truck, XCircle } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { ImageWithFallback, Spinner, StatusChip } from '../../components/ui';
import CashbackTracker from '../../components/CashbackTracker';
import { useSite } from '../../lib/site';
import { useConfirm } from '../../components/ConfirmDialog';
import { useToast } from '../../lib/store';

const STEPS = ['payment_verification', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { code } = useParams();
  const { t, lang, fmt, pick } = useLang();
  const site = useSite();
  const [o, setO] = useState<any | null>(null);
  const [err, setErr] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const confirm = useConfirm();
  const nav = useNavigate();
  const [trackCode, setTrackCode] = useState('');
  const { push } = useToast();
  const load = () => api.get(`/api/orders/${code}`).then(setO).catch(() => setErr(true));

  useEffect(() => { load(); }, [code]); // eslint-disable-line
  useEffect(() => {
    if (!o || !['payment_verification', 'pending_payment'].includes(o.status)) return;
    const iv = setInterval(async () => {
      try { const r = await api.post<any>(`/api/orders/${code}/verify-sms`, {}); if (r.status && r.status !== o.status) load(); } catch { /* keep waiting */ }
    }, 8000);
    return () => clearInterval(iv);
  }, [o?.status, code]); // eslint-disable-line

  if (err) return <div className="py-16 text-center text-sm font-semibold text-[#5f7269]">{t('c.notFound')} · <Link to="/dashboard/orders" className="link">{t('dash.orders')}</Link></div>;
  if (!o) return <Spinner />;

  const stepIdx = o.status === 'delivered' ? 4 : o.status === 'returned' || o.status === 'cancelled' ? -1 : Math.max(0, STEPS.indexOf(o.status === 'pending_payment' ? 'payment_verification' : o.status));
  const returnDays = site?.settings.return_period_days ?? 7;
  const cancellable = ['pending_payment', 'payment_verification', 'confirmed', 'processing'].includes(o.status);
  const cancelOrder = async () => {
    const ok = await confirm({
      title: lang === 'bn' ? 'অর্ডার বাতিল করবেন?' : 'Cancel this order?',
      message: lang === 'bn' ? 'বাতিল হলে এই অর্ডারের ক্যাশব্যাক পাওয়া যাবে না।' : 'Cashback for this order will not be payable after cancellation.',
      confirmLabel: lang === 'bn' ? 'হ্যাঁ, বাতিল করুন' : 'Yes, cancel order',
      cancelLabel: lang === 'bn' ? 'না' : 'No',
    });
    if (!ok) return;
    setCancelling(true);
    try {
      await api.post(`/api/orders/${code}/cancel`, { reason: reason.trim() });
      push(lang === 'bn' ? 'অর্ডার বাতিল হয়েছে' : 'Order cancelled');
      await load();
    } catch (e: any) {
      push(e?.data?.error || e?.message || (lang === 'bn' ? 'বাতিল করা যায়নি' : 'Could not cancel'), 'error');
    } finally { setCancelling(false); }
  };

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[#7d8f86]">
        <Link to="/dashboard/orders" className="hover:text-[#087f72]">{lang === 'bn' ? 'আমার অর্ডার' : 'My Orders'}</Link><span>›</span>
        <span>{lang === 'bn' ? 'অর্ডার ট্র্যাক' : 'Track Order'}</span><span>›</span>
        <span className="font-bold text-[#0b3436]">#{o.code}</span>
        <Link to={`/dashboard/support?order=${o.code}`} className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#087f72] px-3.5 py-2 text-[11.5px] font-extrabold text-white"><Headset size={14} /> {lang === 'bn' ? 'সাপোর্টে জানান' : 'Contact Support'}</Link>
      </nav>
      <div>
        <h1 className="text-xl font-black tracking-tight text-[#0b3436] sm:text-2xl">{lang === 'bn' ? 'আপনার অর্ডার ট্র্যাক করুন' : 'Track Your Order'}</h1>
        <p className="mt-0.5 text-[12.5px] text-[#5f7269]">{lang === 'bn' ? `অর্ডার #${o.code}-এর সর্বশেষ ডেলিভারি অবস্থা` : `Latest delivery status for Order #${o.code}`}</p>
        <form className="mt-3 flex max-w-md gap-2" onSubmit={e => { e.preventDefault(); if (trackCode.trim()) nav(`/dashboard/orders/${trackCode.trim().replace(/^#/, '')}`); }}>
          <label className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7d8f86]" />
            <input value={trackCode} onChange={e => setTrackCode(e.target.value)}
              placeholder={lang === 'bn' ? 'অর্ডার আইডি দিন' : 'Enter Order ID'}
              className="h-11 w-full rounded-xl border border-[#dce8e6] bg-white pl-10 pr-3 text-[13px] font-semibold outline-none focus:border-[#087f72]" />
          </label>
          <button type="submit" className="shrink-0 rounded-xl border border-[#087f72] px-4 text-[13px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
            {lang === 'bn' ? 'এখন ট্র্যাক করুন' : 'Track Now'}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-[#dce8df] bg-white p-5 shadow-card">
        <div className="grid grid-cols-2 gap-3 border-b border-[#eef3f0] pb-4 lg:grid-cols-4">
          <div>
            <p className="text-[15px] font-black text-[#0b3436]">{lang === 'bn' ? 'অর্ডার' : 'Order'} #{o.code}</p>
            <p className="mt-0.5 text-[11.5px] font-semibold text-[#7d8f86]">{lang === 'bn' ? 'অর্ডার করা হয়েছে' : 'Placed'}: {fmtDate(o.created_at, lang)}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'ডেলিভারি এলাকা' : 'Delivery Area'}</p>
            <p className="mt-1 text-[13px] font-extrabold text-[#0b3436]">{o.ship_area === 'dhaka' ? (lang === 'bn' ? 'ঢাকার ভিতরে' : 'Inside Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka')}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'অবস্থা' : 'Status'}</p>
            <p className="mt-1"><StatusChip status={o.status} /></p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}</p>
            <p className="mt-1 text-[13px] font-extrabold capitalize text-[#0b3436]">{o.pay_method === 'cod' ? t('co.cod') : o.pay_method}</p>
          </div>
        </div>
        {['returned', 'cancelled'].includes(o.status) ? (
          <div className="mt-4 rounded-xl bg-[#eef6f1] p-3 text-[12px] font-semibold text-[#5f7269]">
            {o.status === 'cancelled' ? t('dr.status.cancelled') : t('dr.status.cancelled')} {t('o.noCashback')}
          </div>
        ) : (
          <ol className="relative mt-5 space-y-0">
            {STEPS.map((st, i) => {
              const doneStep = i < stepIdx, active = i === stepIdx;
              return (
                <li key={st} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < STEPS.length - 1 && <span className={`absolute left-[11px] top-6 h-[calc(100%-20px)] w-0.5 ${doneStep ? 'bg-[#0a9d6c]' : 'bg-[#dce8e6]'}`} />}
                  <span className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-bold ${doneStep || active ? 'bg-[#0a9d6c] text-white' : 'border-2 border-[#dce8e6] bg-white text-[#8aa5a2]'} ${active ? 'ring-4 ring-[#e8f6f3]' : ''}`}>
                    {doneStep ? '✓' : i + 1}
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className={`text-[13px] font-extrabold ${doneStep || active ? 'text-[#0b3436]' : 'text-[#8aa5a2]'}`}>
                      {t(`o.status.${st}`)}
                      {active && <span className="ml-2 rounded-full bg-[#e8f6f3] px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wide text-[#087f72]">{lang === 'bn' ? 'চলমান' : 'Active'}</span>}
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#7d8f86]">
                      {(lang === 'bn'
                        ? ['অর্ডার পাওয়া গেছে, পেমেন্ট যাচাই চলছে', 'অর্ডার নিশ্চিত হয়েছে', 'পণ্য প্যাক ও প্রস্তুত করা হচ্ছে', 'পণ্য পাঠানো হয়েছে — ডেলিভারির পথে', 'অর্ডার ডেলিভারি হয়েছে']
                        : ['Order received, payment being verified', 'Order confirmed', 'Packed & processed', 'Handed over for delivery', 'Order delivered'])[i]}
                    </p>
                    {i === 0 && <p className="text-[11px] font-semibold text-[#7d8f86]">{fmtDate(o.created_at, lang)}</p>}
                    {!doneStep && !active && <p className="text-[11px] text-[#8aa5a2]">{lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending'}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-[#0b3436]">{t('o.items')}</h2>
            <div className="space-y-2.5">
              {o.items.map((it: any) => (
                <div key={it.id} className="flex gap-3">
                  <Link to={`/product/${it.slug}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#eef6f1]">
                    <ImageWithFallback src={it.images?.[0]} alt={pick(it, 'name')} className="h-full w-full object-contain" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${it.slug}`} className="line-2 block text-[12.5px] font-semibold text-[#087f72] underline decoration-[#087f72]/40 underline-offset-2">{pick(it, 'name')}</Link>
                    <p className="text-[11px] text-[#7d8f86]">{it.variant ? JSON.parse(it.variant) && Object.entries(JSON.parse(it.variant)).map(([k, v]) => `${k}: ${v}`).join(' · ') : ''} × {it.qty}</p>
                  </div>
                  <p className="text-[12.5px] font-bold text-[#47665a]">{fmt(it.price * it.qty)}</p>
                </div>
              ))}
            </div>
            <dl className="mt-3 space-y-1.5 border-t border-[#dce8df] pt-3 text-[12.5px]">
              <div className="flex justify-between"><dt className="text-[#5f7269]">{t('c.subtotal')}</dt><dd>{fmt(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#5f7269]">{t('c.delivery')}</dt><dd>{fmt(o.delivery_charge)}</dd></div>
              <div className="flex justify-between text-[14px] font-extrabold"><dt>{t('c.total')}</dt><dd className="text-[#0b3436]">{fmt(o.total)}</dd></div>
            </dl>
          </section>

          {/* three-stage tracker: delivered -> return window -> wallet */}
          {o.cashback_state && <CashbackTracker state={o.cashback_state} />}

          {o.cashback && (
            <section className="rounded-2xl border border-[#dce8df] bg-[#eef6f1]/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#087f72]">{t('o.cashbackFor')}</p>
                  <p className="text-lg font-extrabold text-[#087f72]">{fmt(o.cashback.amount)}</p>
                </div>
                <StatusChip status={o.cashback.status} />
              </div>
              {o.cashback.status === 'pending' && (
                <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-[#087f72]">
                  <Clock size={13} /> {t('o.cashbackPending')} ({t('o.returnPeriod')}: {t('o.days', { n: returnDays })})
                </p>
              )}
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <h2 className="mb-2 text-[13px] font-extrabold text-[#0b3436]">{lang === 'bn' ? 'পণ্যের সারাংশ' : 'Item Summary'}</h2>
            <p className="text-[12.5px] leading-relaxed text-[#47665a]">
              {o.items.reduce((n: number, i: any) => n + i.qty, 0)} {lang === 'bn' ? 'টি পণ্য' : 'items'} ({o.items.map((i: any) => pick(i, 'name')).join(', ')}) · {lang === 'bn' ? 'মোট' : 'Total'}: <b className="text-[#0b3436]">{fmt(o.total)}</b>
            </p>
          </section>

          <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-[#0b3436]"><Truck size={15} className="text-[#087f72]" /> {lang === 'bn' ? 'শিপিং ঠিকানা' : 'Shipping Address'}</h2>
            <p className="text-[12.5px] font-semibold text-[#47665a]">{o.ship_name}</p>
            <p className="text-[12px] text-[#5f7269]">{o.ship_phone}</p>
            <p className="mt-1 flex items-start gap-1 text-[12px] text-[#5f7269]"><MapPin size={13} className="mt-0.5 shrink-0" /> {o.ship_address}, {o.ship_area === 'dhaka' ? (lang === 'bn' ? 'ঢাকা' : 'Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka')}</p>
          </section>

          <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-[#0b3436]"><CreditCard size={15} className="text-[#087f72]" /> {t('o.payMethod')}</h2>
            <p className="text-[12.5px] font-semibold capitalize text-[#47665a]">{o.pay_method === 'cod' ? t('co.cod') : o.pay_method}</p>
            {o.trx_id && <p className="mt-0.5 text-[11.5px] text-[#7d8f86]">{t('o.trxId')}: <span className="font-mono">{o.trx_id}</span></p>}
            <div className="mt-3 rounded-xl border border-[#dce8df] bg-[#eef6f1] p-3 text-[11.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#47665a]">
                  {lang === 'bn' ? 'অ্যাডভান্স পেমেন্ট স্ট্যাটাস:' : 'Advance Status:'}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                  o.payment_status === 'verified' || o.status === 'confirmed'
                    ? 'bg-[#e2f2e8] text-[#087f72]'
                    : o.status === 'shipped' || o.status === 'delivered'
                    ? 'bg-[#e2f2e8] text-[#087f72]'
                    : 'bg-[#e2f2e8] text-[#087f72]'
                }`}>
                  {o.status === 'shipped' || o.status === 'delivered'
                    ? (lang === 'bn' ? 'প্যাকড / ডিসপ্যাচড' : 'Packed/Dispatched')
                    : o.payment_status === 'verified' || o.status === 'confirmed'
                    ? (lang === 'bn' ? 'ভেরিফায়েড' : 'Verified')
                    : (lang === 'bn' ? 'অ্যাডভান্স যাচাই পেন্ডিং' : 'Advance Pending Verification')}
                </span>
              </div>
              <p className="mt-2 text-[#5f7269]">
                bKash: <span className="font-mono font-bold text-[#0b3436]">{site?.settings.payment_numbers?.bkash?.number || ''}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(site?.settings.payment_numbers?.bkash?.number || '')}
                  className="ml-2 rounded bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#087f72] ring-1 ring-[#dce8df] hover:bg-[#e8f4f1]"
                >
                  {lang === 'bn' ? 'কপি' : 'Copy'}
                </button>
              </p>
              {['payment_verification', 'pending_payment'].includes(o.status) && (o.advance_amount || 0) > 0 ? (
                <p className="mt-1 text-[11px] leading-relaxed text-[#47665a]">
                  {lang === 'bn'
                    ? <>Send Money করুন <b>{fmt(o.advance_amount)}</b>, Reference-এ লিখুন <b className="font-mono">{o.code}</b> — টাকা পৌঁছালে অর্ডার অটোমেটিক নিশ্চিত হবে। PIN শুধু নিজের অ্যাপে দেবেন।</>
                    : <>Send Money <b>{fmt(o.advance_amount)}</b> with Reference <b className="font-mono">{o.code}</b> — the order confirms automatically when it arrives. PIN only in your own app.</>}
                </p>
              ) : (
                <p className="mt-1 text-[10.5px] text-[#5f7269]">
                  {lang === 'bn' ? 'TrxID ফরম্যাট: ৮–১২ অক্ষরের আলফানিউমেরিক কোড।' : 'TrxID format: 8–12 alphanumeric characters.'}
                </p>
              )}
            </div>
            {o.payments?.map((pm: any) => (
              <div key={pm.created_at} className="mt-1.5 flex items-center justify-between rounded-lg bg-[#eef6f1] px-2.5 py-1.5">
                <span className="text-[11px] font-semibold capitalize text-[#5f7269]">{pm.method} · {fmt(pm.amount)}</span>
                <StatusChip status={pm.status} label={pm.status} />
              </div>
            ))}
          </section>

          {cancellable && (
            <section className="rounded-2xl border border-[#dce8df] bg-gradient-to-b from-white to-[#eef6f1]/70 p-4 shadow-card">
              <h2 className="mb-1 flex items-center gap-1.5 text-[13px] font-extrabold text-[#0b3436]">
                <XCircle size={15} className="text-[#087f72]" /> {lang === 'bn' ? 'অর্ডার বাতিল' : 'Cancel Order'}
              </h2>
              <p className="text-[11.5px] text-[#5f7269]">
                {lang === 'bn' ? 'পণ্য পাঠানোর আগ পর্যন্ত বাতিল করা যাবে।' : 'You can cancel until the order is shipped.'}
                {(o.advance_amount || 0) > 0 ? (lang === 'bn' ? ' অ্যাডভান্স দিয়ে থাকলে সাপোর্ট রিফান্ডের জন্য যোগাযোগ করবে।' : ' If you paid an advance, support will contact you about the refund.') : ''}
              </p>
              <input value={reason} onChange={e => setReason(e.target.value)} maxLength={300}
                placeholder={lang === 'bn' ? 'বাতিলের কারণ (ঐচ্ছিক)' : 'Reason for cancelling (optional)'}
                className="mt-2.5 w-full rounded-lg border border-[#dce8df] bg-white px-3 py-2 text-[12.5px] outline-none focus:border-[#087f72]" />
              <button type="button" onClick={cancelOrder} disabled={cancelling}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#8fd0ae] to-[#087f72] py-2 text-[12.5px] font-extrabold text-[#0b3436] shadow-md shadow-[0_1px_3px_rgba(11,46,35,.07)]/25 transition hover:brightness-110 active:scale-95 disabled:opacity-60">
                <XCircle size={14} /> {cancelling ? (lang === 'bn' ? 'বাতিল হচ্ছে…' : 'Cancelling…') : (lang === 'bn' ? 'অর্ডার বাতিল করুন' : 'Cancel Order')}
              </button>
            </section>
          )}

          {o.status === 'delivered' && (
            <section className="rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-card">
              <h2 className="text-[14px] font-black text-[#0b3436]">{lang === 'bn' ? 'ডেলিভারির পর' : 'After Delivery'}</h2>
              <div className="mt-3 grid gap-2">
                <Link to={`/dashboard/orders/${o.code}/review`}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#0a9d6c] py-3 text-[13px] font-extrabold text-white hover:bg-[#087f72]">
                  <Star size={15} /> {lang === 'bn' ? 'রিভিউ লিখুন' : 'Write a Review'}
                </Link>
                <Link to={`/dashboard/orders/${o.code}/return`}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#087f72] py-3 text-[13px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
                  <RotateCcw size={15} /> {lang === 'bn' ? 'রিটার্ন ও রিফান্ডের আবেদন' : 'Request Return & Refund'}
                </Link>
              </div>
              <p className="mt-2.5 text-[11.5px] font-semibold text-[#7d8f86]">
                {lang === 'bn' ? `রিটার্নের আবেদন ডেলিভারির ${returnDays} দিনের মধ্যে করুন।` : `Request a return within ${returnDays} days of delivery.`}
              </p>
            </section>
          )}

          {o.admin_note && (
            <section className="rounded-2xl border border-[#dce8df] bg-[#eef6f1]/60 p-4 text-[12px] text-[#087f72]">
              <b>{t('c.note')}:</b> {o.admin_note}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
