import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, CreditCard, Headset, MapPin, Truck, XCircle } from 'lucide-react';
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
  const { push } = useToast();
  const load = () => api.get(`/api/orders/${code}`).then(setO).catch(() => setErr(true));

  useEffect(() => { load(); }, [code]); // eslint-disable-line

  if (err) return <div className="py-16 text-center text-sm font-semibold text-[#66547e]">{t('c.notFound')} · <Link to="/dashboard/orders" className="link">{t('dash.orders')}</Link></div>;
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
      <div className="flex items-center justify-between gap-3">
        <Link to="/dashboard/orders" className="inline-flex items-center gap-1 text-[12px] font-bold text-[#66547e] hover:text-[#6d28d9]"><ArrowLeft size={14} /> {t('dash.orders')}</Link>
        <Link to={`/dashboard/support?order=${o.code}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#f96302] px-3.5 py-2 text-[11.5px] font-extrabold text-white"><Headset size={14} /> {lang === 'bn' ? 'সাপোর্টে জানান' : 'Contact Support'}</Link>
      </div>

      <div className="rounded-2xl border border-[#e9e2f4] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-[#211133]">{o.code}</h1>
            <p className="text-[11.5px] text-[#8b7aa8]">{fmtDate(o.created_at, lang)}</p>
          </div>
          <StatusChip status={o.status} />
        </div>

        {['returned', 'cancelled'].includes(o.status) ? (
          <div className="mt-4 rounded-xl bg-[#f7f4fc] p-3 text-[12px] font-semibold text-[#66547e]">
            {o.status === 'cancelled' ? t('dr.status.cancelled') : t('dr.status.cancelled')} {t('o.noCashback')}
          </div>
        ) : (
          <div className="mt-5">
            <div className="relative flex justify-between">
              <div className="absolute left-3 right-3 top-3 h-0.5 bg-[#f3eaff]" />
              <div className="absolute left-3 top-3 h-0.5 bg-[#f7f4fc]0 transition-all" style={{ width: `${(Math.max(0, stepIdx) / (STEPS.length - 1)) * 100}%`, maxWidth: 'calc(100% - 24px)' }} />
              {STEPS.map((s, i) => (
                <div key={s} className="relative z-10 flex flex-col items-center gap-1.5" style={{ width: `${100 / STEPS.length}%` }}>
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ring-4 ring-white ${i <= stepIdx ? 'bg-[#f96302] text-white' : 'bg-[#e9e2f4] text-[#8b7aa8]'}`}>{i < stepIdx ? '✓' : i + 1}</span>
                  <span className={`text-center text-[9.5px] font-semibold leading-tight ${i <= stepIdx ? 'text-[#6d28d9]' : 'text-[#8b7aa8]'}`}>{t(`o.status.${s}`)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#e9e2f4] bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-[#211133]">{t('o.items')}</h2>
            <div className="space-y-2.5">
              {o.items.map((it: any) => (
                <div key={it.id} className="flex gap-3">
                  <Link to={`/product/${it.slug}`} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#f7f4fc]">
                    <ImageWithFallback src={it.images?.[0]} alt={pick(it, 'name')} className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="line-2 text-[12.5px] font-semibold text-[#4b3a63]">{pick(it, 'name')}</p>
                    <p className="text-[11px] text-[#8b7aa8]">{it.variant ? JSON.parse(it.variant) && Object.entries(JSON.parse(it.variant)).map(([k, v]) => `${k}: ${v}`).join(' · ') : ''} × {it.qty}</p>
                  </div>
                  <p className="text-[12.5px] font-bold text-[#4b3a63]">{fmt(it.price * it.qty)}</p>
                </div>
              ))}
            </div>
            <dl className="mt-3 space-y-1.5 border-t border-[#e9e2f4] pt-3 text-[12.5px]">
              <div className="flex justify-between"><dt className="text-[#66547e]">{t('c.subtotal')}</dt><dd>{fmt(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#66547e]">{t('c.delivery')}</dt><dd>{fmt(o.delivery_charge)}</dd></div>
              <div className="flex justify-between text-[14px] font-extrabold"><dt>{t('c.total')}</dt><dd className="text-[#211133]">{fmt(o.total)}</dd></div>
            </dl>
          </section>

          {/* three-stage tracker: delivered -> return window -> wallet */}
          {o.cashback_state && <CashbackTracker state={o.cashback_state} />}

          {o.cashback && (
            <section className="rounded-2xl border border-[#e9e2f4] bg-[#f7f4fc]/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6d28d9]">{t('o.cashbackFor')}</p>
                  <p className="text-lg font-extrabold text-[#6d28d9]">{fmt(o.cashback.amount)}</p>
                </div>
                <StatusChip status={o.cashback.status} />
              </div>
              {o.cashback.status === 'pending' && (
                <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-[#6d28d9]">
                  <Clock size={13} /> {t('o.cashbackPending')} ({t('o.returnPeriod')}: {t('o.days', { n: returnDays })})
                </p>
              )}
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#e9e2f4] bg-white p-4 shadow-card">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-[#211133]"><Truck size={15} className="text-[#6d28d9]" /> {t('co.shipping')}</h2>
            <p className="text-[12.5px] font-semibold text-[#4b3a63]">{o.ship_name}</p>
            <p className="text-[12px] text-[#66547e]">{o.ship_phone}</p>
            <p className="mt-1 flex items-start gap-1 text-[12px] text-[#66547e]"><MapPin size={13} className="mt-0.5 shrink-0" /> {o.ship_address}, {o.ship_area === 'dhaka' ? (lang === 'bn' ? 'ঢাকা' : 'Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka')}</p>
          </section>

          <section className="rounded-2xl border border-[#e9e2f4] bg-white p-4 shadow-card">
            <h2 className="mb-2 flex items-center gap-1.5 text-[13px] font-extrabold text-[#211133]"><CreditCard size={15} className="text-[#6d28d9]" /> {t('o.payMethod')}</h2>
            <p className="text-[12.5px] font-semibold capitalize text-[#4b3a63]">{o.pay_method === 'cod' ? t('co.cod') : o.pay_method}</p>
            {o.trx_id && <p className="mt-0.5 text-[11.5px] text-[#8b7aa8]">{t('o.trxId')}: <span className="font-mono">{o.trx_id}</span></p>}
            <div className="mt-3 rounded-xl border border-[#e9e2f4] bg-[#f7f4fc] p-3 text-[11.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#4b3a63]">
                  {lang === 'bn' ? 'অ্যাডভান্স পেমেন্ট স্ট্যাটাস:' : 'Advance Status:'}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                  o.payment_status === 'verified' || o.status === 'confirmed'
                    ? 'bg-[#ffe8d9] text-[#6d28d9]'
                    : o.status === 'shipped' || o.status === 'delivered'
                    ? 'bg-[#ffe8d9] text-[#6d28d9]'
                    : 'bg-[#ffe8d9] text-[#6d28d9]'
                }`}>
                  {o.status === 'shipped' || o.status === 'delivered'
                    ? (lang === 'bn' ? 'প্যাকড / ডিসপ্যাচড' : 'Packed/Dispatched')
                    : o.payment_status === 'verified' || o.status === 'confirmed'
                    ? (lang === 'bn' ? 'ভেরিফায়েড' : 'Verified')
                    : (lang === 'bn' ? 'অ্যাডভান্স যাচাই পেন্ডিং' : 'Advance Pending Verification')}
                </span>
              </div>
              <p className="mt-2 text-[#66547e]">
                bKash / Rocket: <span className="font-mono font-bold text-[#211133]">01871016476</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText('01871016476')}
                  className="ml-2 rounded bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#6d28d9] ring-1 ring-[#e9e2f4] hover:bg-[#f3eaff]"
                >
                  {lang === 'bn' ? 'কপি' : 'Copy'}
                </button>
              </p>
              <p className="mt-1 text-[10.5px] text-[#66547e]">
                {lang === 'bn'
                  ? 'TrxID ফরম্যাট: ৮–১২ অক্ষরের আলফানিউমেরিক কোড (যেমন: 8N7A2K9XYZ)।'
                  : 'TrxID format: 8–12 alphanumeric characters (e.g. 8N7A2K9XYZ).'}
              </p>
            </div>
            {o.payments?.map((pm: any) => (
              <div key={pm.created_at} className="mt-1.5 flex items-center justify-between rounded-lg bg-[#f7f4fc] px-2.5 py-1.5">
                <span className="text-[11px] font-semibold capitalize text-[#66547e]">{pm.method} · {fmt(pm.amount)}</span>
                <StatusChip status={pm.status} label={pm.status} />
              </div>
            ))}
          </section>

          {cancellable && (
            <section className="rounded-2xl border border-[#e9e2f4] bg-gradient-to-b from-white to-[#f7f4fc]/70 p-4 shadow-card">
              <h2 className="mb-1 flex items-center gap-1.5 text-[13px] font-extrabold text-[#211133]">
                <XCircle size={15} className="text-[#f96302]" /> {lang === 'bn' ? 'অর্ডার বাতিল' : 'Cancel Order'}
              </h2>
              <p className="text-[11.5px] text-[#66547e]">
                {lang === 'bn' ? 'পণ্য পাঠানোর আগ পর্যন্ত বাতিল করা যাবে।' : 'You can cancel until the order is shipped.'}
                {(o.advance_amount || 0) > 0 ? (lang === 'bn' ? ' অ্যাডভান্স দিয়ে থাকলে সাপোর্ট রিফান্ডের জন্য যোগাযোগ করবে।' : ' If you paid an advance, support will contact you about the refund.') : ''}
              </p>
              <input value={reason} onChange={e => setReason(e.target.value)} maxLength={300}
                placeholder={lang === 'bn' ? 'বাতিলের কারণ (ঐচ্ছিক)' : 'Reason for cancelling (optional)'}
                className="mt-2.5 w-full rounded-lg border border-[#e9e2f4] bg-white px-3 py-2 text-[12.5px] outline-none focus:border-[#f96302]" />
              <button type="button" onClick={cancelOrder} disabled={cancelling}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#ffb27d] to-[#f96302] py-2 text-[12.5px] font-extrabold text-[#211133] shadow-md shadow-[#5b21b6]/25 transition hover:brightness-110 active:scale-95 disabled:opacity-60">
                <XCircle size={14} /> {cancelling ? (lang === 'bn' ? 'বাতিল হচ্ছে…' : 'Cancelling…') : (lang === 'bn' ? 'অর্ডার বাতিল করুন' : 'Cancel Order')}
              </button>
            </section>
          )}

          {o.admin_note && (
            <section className="rounded-2xl border border-[#e9e2f4] bg-[#f7f4fc]/60 p-4 text-[12px] text-[#6d28d9]">
              <b>{t('c.note')}:</b> {o.admin_note}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
