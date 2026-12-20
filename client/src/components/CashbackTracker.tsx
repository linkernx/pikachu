import React from 'react';
import { PackageCheck, Clock, Wallet, XCircle, Check } from 'lucide-react';
import { useLang } from '../i18n';

export interface CashbackState {
  stage: 'awaiting_delivery' | 'return_window' | 'available' | 'cancelled';
  amount: number;
  eligible_at?: string | null;
  note_en?: string;
  note_bn?: string;
}

const STEPS = [
  { key: 'awaiting_delivery', icon: PackageCheck },
  { key: 'return_window', icon: Clock },
  { key: 'available', icon: Wallet }
] as const;

/**
 * Three-stage cashback tracker:
 *   Pending Delivery  →  Verifying / Return Window  →  Available in Wallet
 * Stage is derived server-side in /api/orders (cashback_state).
 */
export default function CashbackTracker({
  state,
  compact = false
}: {
  state?: CashbackState | null;
  compact?: boolean;
}) {
  const { lang, fmt } = useLang();
  if (!state) return null;

  /* Cancelled orders never reach the wallet — show a single honest row. */
  if (state.stage === 'cancelled') {
    return (
      <div className="flex items-start gap-2 rounded-[14px] bg-[#eef4f3] px-4 py-3 text-[11.5px] text-lilac-500">
        <XCircle size={13} className="mt-0.5 shrink-0" />
        <span>{lang === 'bn' ? state.note_bn : state.note_en}</span>
      </div>
    );
  }

  const activeIdx = STEPS.findIndex(s => s.key === state.stage);

  const labels = {
    awaiting_delivery: lang === 'bn' ? 'ডেলিভারির অপেক্ষায়' : 'Pending delivery',
    return_window: lang === 'bn' ? 'যাচাই / রিটার্ন সময়' : 'Verifying · return window',
    available: lang === 'bn' ? 'ওয়ালেটে উপলব্ধ' : 'Available in wallet'
  };

  if (compact) {
    const Icon = STEPS[Math.max(0, activeIdx)].icon;
    const tone =
      state.stage === 'available'
        ? 'bg-orange-50 text-orange-700'
        : state.stage === 'return_window'
          ? 'bg-orange-50 text-orange-700'
          : 'bg-lilac-100 text-lilac-600';
    return (
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${tone}`}>
        <Icon size={10} />
        {labels[state.stage as keyof typeof labels]}
        {state.amount > 0 && <span className="opacity-70">· {fmt(state.amount)}</span>}
      </span>
    );
  }

  return (
    <div className="rounded-2xl border border-[#d9e3df] bg-white p-5 shadow-card">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[12.5px] font-extrabold text-lilac-800">
          {lang === 'bn' ? 'ক্যাশব্যাক স্ট্যাটাস' : 'Cashback status'}
        </h3>
        {state.amount > 0 && (
          <span className={`text-[13px] font-extrabold ${state.stage === 'available' ? 'text-orange-700' : 'text-orange-700'}`}>
            {fmt(state.amount)}
          </span>
        )}
      </div>

      <ol className="flex items-start gap-1">
        {STEPS.map((st, i) => {
          const Icon = st.icon;
          const done = i < activeIdx;
          const current = i === activeIdx;
          return (
            <li key={st.key} className="flex flex-1 flex-col items-center text-center">
              <div className="flex w-full items-center">
                <span className={`h-[2px] flex-1 ${i === 0 ? 'opacity-0' : done || current ? 'bg-forest-700' : 'bg-lilac-200'}`} />
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ring-2 ${
                    done
                      ? 'bg-forest-700 text-white ring-forest-700'
                      : current
                        ? 'bg-white text-forest-800 ring-forest-700'
                        : 'bg-white text-lilac-300 ring-lilac-200'
                  }`}
                >
                  {done ? <Check size={14} /> : <Icon size={14} />}
                </span>
                <span className={`h-[2px] flex-1 ${i === STEPS.length - 1 ? 'opacity-0' : done ? 'bg-forest-700' : 'bg-lilac-200'}`} />
              </div>
              <span className={`mt-1.5 px-0.5 text-[10px] font-bold leading-tight ${current ? 'text-forest-900' : done ? 'text-forest-700' : 'text-lilac-400'}`}>
                {i === 0
                  ? (lang === 'bn' ? 'ডেলিভারি' : 'Delivered')
                  : i === 1
                    ? (lang === 'bn' ? 'রিটার্ন সময়' : 'Return window')
                    : (lang === 'bn' ? 'ওয়ালেটে' : 'Wallet')}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="mt-3 rounded-[14px] bg-[#eef4f3] px-4 py-3 text-[11.5px] leading-relaxed text-lilac-600">
        {lang === 'bn' ? state.note_bn : state.note_en}
      </p>
    </div>
  );
}
