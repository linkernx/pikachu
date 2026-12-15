import React, { useState } from 'react';
import { Wallet } from 'lucide-react';
import { useLang } from '../i18n';

interface Props {
  itemPrice: number;
  deliveryCharge?: number;
  deliveryOutside?: number;
  estimatedCashback: number;
  /* Cashback is shown as % only, never a taka amount. Callers may pass
     the exact %; otherwise it is derived from estimatedCashback/price. */
  cashbackPct?: number;
  currentAvailable?: number;
  affiliate?: boolean;
  affiliatePct?: number;
  merchant?: string;
  /* Controlled delivery area (product page syncs it with the
     Delivery & Services "Change" row). Uncontrolled elsewhere. */
  area?: 'dhaka' | 'outside';
  onAreaChange?: (a: 'dhaka' | 'outside') => void;
}

/* Reference-style estimator (2026-12-13): cream box, delivery-area
   pills, one summary line, total to pay + "% cashback in Wallet".
   Cashback taka amounts are never shown — % only. */
export default function CashbackCalculator({
  itemPrice,
  deliveryCharge = 0,
  deliveryOutside = 0,
  estimatedCashback,
  cashbackPct,
  affiliate = false,
  affiliatePct = 40,
  merchant = 'FabriLife',
  area: areaProp,
  onAreaChange
}: Props) {
  const { lang, fmt } = useLang();
  const bn = lang === 'bn';
  const [areaState, setAreaState] = useState<'dhaka' | 'outside'>('dhaka');
  const area = areaProp ?? areaState;
  const setArea = (a: 'dhaka' | 'outside') => { setAreaState(a); onAreaChange?.(a); };
  const charge = area === 'dhaka' ? deliveryCharge : deliveryOutside;
  const pct = cashbackPct ?? (itemPrice > 0 && estimatedCashback > 0 ? Math.round((estimatedCashback / itemPrice) * 100) : 0);

  if (affiliate) {
    return (
      <div className="rounded-[10px] border border-amber-200/80 bg-amber-50/70 p-3.5">
        <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-slate-900">
          <Wallet size={14} className="text-amber-600" />
          {bn ? 'ক্যাশব্যাক এস্টিমেটর' : 'Cashback Estimator'}
        </p>
        <p className="mt-2 text-[12px] leading-relaxed text-slate-600">
          {bn
            ? `পার্টনার ডিল — ${merchant} নিশ্চিত করা কমিশনের সর্বোচ্চ ${affiliatePct} পার্সেন্ট ক্যাশব্যাক আপনার ওয়ালেটে যোগ হবে। কেনার পর অর্ডার আইডি জমা দিন, যাচাই হলে ক্যাশব্যাক যোগ হবে।`
            : `Partner deal — up to ${affiliatePct}% of the commission ${merchant} confirms comes back to your wallet. Buy on ${merchant}, then submit your Order ID — cashback is added once verified.`}
        </p>
        {itemPrice > 0 && (
          <p className="mt-2 flex items-center justify-between border-t border-amber-200/70 pt-2 text-[12.5px] font-extrabold text-slate-900">
            <span>{bn ? `${merchant}-এ আপনি দেবেন` : `You pay on ${merchant}`}</span>
            <span>{fmt(itemPrice)}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-[10px] border border-amber-200/80 bg-amber-50/70 p-3.5">
      <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-slate-900">
        <Wallet size={14} className="text-amber-600" />
        {bn ? 'ক্যাশব্যাক ও নেট খরচ এস্টিমেটর' : 'Cashback & Net Cost Estimator'}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px]">
        <span className="font-semibold text-slate-600">{bn ? 'ডেলিভারি এলাকা:' : 'Delivery Area:'}</span>
        {([['dhaka', bn ? 'ঢাকা' : 'Dhaka', deliveryCharge], ['outside', bn ? 'ঢাকার বাইরে' : 'Outside Dhaka', deliveryOutside]] as const).map(([v, name, amount]) => (
          <button key={v} type="button" onClick={() => setArea(v)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${area === v ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-emerald-300'}`}>
            {name} {amount === 0 ? (bn ? 'ফ্রি' : 'Free') : fmt(amount)}
          </button>
        ))}
      </div>
      <p className="mt-2.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11.5px] text-slate-600">
        <span>{bn ? 'দাম' : 'Price'}: <b className="text-slate-800">{fmt(itemPrice)}</b></span>
        <span className="text-slate-300">|</span>
        <span>{bn ? 'ডেলিভারি' : 'Delivery'}: <b className="text-emerald-700">{charge === 0 ? (bn ? 'ফ্রি' : 'Free') : '+' + fmt(charge)}</b></span>
        {pct > 0 && (<><span className="text-slate-300">|</span><span>{bn ? 'আনুমানিক ক্যাশব্যাক' : 'Estimated Cashback'}: <b className="text-amber-700">{pct}%</b></span></>)}
      </p>
      <p className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-amber-200/70 pt-2.5">
        <span className="text-[13px] font-extrabold text-slate-900">{bn ? 'মোট দিতে হবে' : 'Total to pay'}: {fmt(itemPrice + charge)}</span>
        {pct > 0 && <span className="text-[11.5px] font-extrabold text-emerald-700">{bn ? `ওয়ালেটে ${pct} পার্সেন্ট ক্যাশব্যাক` : `${pct}% cashback in Wallet`}</span>}
      </p>
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500">
        {bn
          ? 'ফ্রি ডেলিভারি — আগে কিছুই পাঠাতে হবে না, পণ্য হাতে পেয়ে টাকা দিন।'
          : 'Free delivery — pay nothing in advance, pay when you receive the product.'}
      </p>
    </div>
  );
}
