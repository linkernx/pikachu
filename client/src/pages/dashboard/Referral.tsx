import React, { useEffect, useState } from 'react';
import { Copy, Gift, Share2 } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast, useAuth } from '../../lib/store';
import { Spinner, StatusChip } from '../../components/ui';

export default function Referral() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState<any | null>(null);

  useEffect(() => { api.get('/api/referral').then(setData).catch(() => {}); }, []);
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    push(lang === 'bn' ? 'কপি হয়েছে' : 'Copied');
  };
  const link = user ? `${window.location.origin}/register?ref=${user.referral_code}` : '';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-black text-[#0b3436] sm:text-2xl">{lang === 'bn' ? 'রেফারেল ও আয়' : 'Referral & Earnings'}</h1>
        <p className="mt-0.5 text-[12.5px] text-[#5f7269]">{data ? t('r.bonus', { n: data.bonus }) : ''}</p>
      </div>

      <div className="rounded-3xl border border-[#cdeadd] bg-gradient-to-br from-[#e8f6f3] to-white p-5 text-[#0b3436]">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#5f7269]">{t('r.yourCode')}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="font-mono text-2xl font-extrabold tracking-[.25em]">{user?.referral_code}</p>
          <button onClick={() => copy(user?.referral_code || '')} className="rounded-lg bg-[#087f72] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#087f72]"><Copy size={12} className="mr-1 inline" />{t('c.copy')}</button>
        </div>
        <p className="mt-2 text-[12px] text-[#5f7269]">{data ? t('r.bonus', { n: data.bonus }) : ''}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 truncate rounded-xl border border-[#cdeadd] bg-white px-3 py-2 text-[12px] font-semibold text-[#47665a]">{link}</span>
          <button onClick={() => copy(link)} className="flex items-center gap-1.5 rounded-xl bg-[#0a9d6c] px-4 py-2 text-[12px] font-bold text-white">
            <Share2 size={13} /> {lang === 'bn' ? 'লিংক কপি করুন' : 'Copy Link'}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`],
            ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(link)}`],
            ['Messenger', `https://www.facebook.com/dialog/send?link=${encodeURIComponent(link)}&app_id=0&redirect_uri=${encodeURIComponent(link)}`],
          ].map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer"
              className="rounded-full border border-[#cdeadd] bg-white px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
              {lang === 'bn' ? `${label}-এ শেয়ার করুন` : `Share on ${label}`}
            </a>
          ))}
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'ভিজিটর' : 'Visitors'}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0b3436]">{data.visitors ?? data.clicks ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'সাইন-আপ' : 'Sign-ups'}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0b3436]">{data.referred_signups?.length ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'রেফারেল আয় (৳৩০/প্রতি)' : 'Referral Earnings (৳30/ref)'}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#087f72]">{fmt((data.referral_bonuses || []).reduce((sum: number, b: any) => sum + Number(b.amount || 0), 0))}</p>
          </div>
        </div>
      )}

      {data && (
        <div className={`rounded-2xl p-3.5 text-[12px] font-semibold ${data.eligible_referrer ? 'bg-[#eef6f1] text-[#087f72]' : 'bg-[#eef6f1] text-[#087f72]'}`}>
          {data.eligible_referrer ? '✓ ' + t('r.eligible') : '⚠ ' + t('r.notEligible')}
          <p className="mt-1 text-[11px] font-normal opacity-80">{t('r.eligibility')}</p>
        </div>
      )}

      {!data ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-[#0b3436]">{t('r.signups')} ({(data.referred_signups || []).length})</h2>
            {(data.referred_signups || []).length === 0 ? <p className="py-4 text-center text-[12px] text-[#7d8f86]">—</p> : (
              <ul className="divide-y divide-[#dce8df]">
                {(data.referred_signups || []).map((s: any, i: number) => (
                  <li key={i} className="flex items-center justify-between py-2 text-[12.5px]">
                    <span className="font-semibold text-[#47665a]">{s.full_name}</span>
                    <span className="text-[11px] text-[#7d8f86]">{fmtDate(s.created_at, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <h2 className="mb-3 text-[14px] font-extrabold text-[#0b3436]">{t('r.rewards')}</h2>
            {(data.rewards || []).length === 0 ? <p className="py-4 text-center text-[12px] text-[#7d8f86]">{t('r.noRewards')}</p> : (
              <ul className="divide-y divide-[#dce8df]">
                {(data.rewards || []).map((r: any) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-[#47665a]">{r.referee_name}</p>
                      <p className="text-[10.5px] text-[#7d8f86]">{fmtDate(r.created_at, lang)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-extrabold text-[#087f72]">+{fmt(r.amount)}</span>
                      <StatusChip status={r.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
