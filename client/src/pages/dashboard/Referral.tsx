import React, { useEffect, useState } from 'react';
import { Copy, Share2, Users } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast, useAuth } from '../../lib/store';
import { Spinner } from '../../components/ui';

export default function Referral() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const { push } = useToast();
  const [data, setData] = useState<any | null>(null);
  const [listTab, setListTab] = useState<'all'|'completed'|'pending'>('all');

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

      {/* Reference 16955 hero: mint card, link + code, share row.
          No tier, no invented amounts — real bonus from the API. */}
      <div className="rounded-3xl border border-[#cdeadd] bg-gradient-to-br from-[#e8f6f3] to-white p-5 text-[#0b3436] sm:p-6">
        <div className="flex items-start gap-4">
          <span className="hidden h-16 w-16 shrink-0 place-items-center rounded-3xl bg-white text-[#087f72] ring-1 ring-[#cdeadd] sm:grid"><Users size={30} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-black tracking-tight sm:text-[22px]">
              {data?.bonus ? (lang === 'bn' ? `বন্ধুদের আমন্ত্রণ করুন ও একসাথে ৳${data.bonus} আয় করুন!` : `Invite Friends & Earn ৳${data.bonus} Together!`) : (lang === 'bn' ? 'বন্ধুদের আমন্ত্রণ করুন!' : 'Invite Friends!')}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#5f7269]">{data ? t('r.bonus', { n: data.bonus }) : ''}</p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="text-[11px] font-bold text-[#5f7269]">{lang === 'bn' ? 'আপনার রেফারেল লিংক' : 'Your Referral Link'}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate rounded-xl border border-[#cdeadd] bg-white px-3 py-2.5 text-[12px] font-semibold text-[#47665a]">{link}</span>
              <button onClick={() => copy(link)} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-[12px] font-extrabold text-[#087f72] ring-1 ring-[#cdeadd] hover:bg-[#e8f6f3]">
                <Copy size={13} /> {lang === 'bn' ? 'লিংক কপি' : 'Copy Link'}
              </button>
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#5f7269]">{lang === 'bn' ? 'আপনার রেফারেল কোড' : 'Your Referral Code'}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate rounded-xl border border-[#cdeadd] bg-white px-3 py-2.5 font-mono text-[13px] font-extrabold tracking-widest text-[#0b3436]">{user?.referral_code}</span>
              <button onClick={() => copy(user?.referral_code || '')} aria-label="Copy code" className="shrink-0 rounded-xl bg-[#087f72] px-3.5 py-2.5 text-[12px] font-extrabold text-white hover:bg-[#075e59]">
                <Copy size={13} className="inline" /> {t('c.copy')}
              </button>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`],
            ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(link)}`],
            ['Messenger', `https://www.facebook.com/dialog/send?link=${encodeURIComponent(link)}&app_id=0&redirect_uri=${encodeURIComponent(link)}`],
          ].map(([label, href]) => (
            <a key={label} href={href} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 rounded-full border border-[#cdeadd] bg-white px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
              <Share2 size={12} /> {lang === 'bn' ? `${label}-এ শেয়ার করুন` : `Share on ${label}`}
            </a>
          ))}
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'মোট ভিজিটর' : 'Total Visitors'}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0b3436]">{data.visitors ?? data.clicks ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'মোট রেফার করা বন্ধু' : 'Total Friends Referred'}</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0b3436]">{data.referred_signups?.length ?? 0}</p>
          </div>
          <div className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#7d8f86]">{lang === 'bn' ? 'মোট রেফারেল আয়' : 'Total Referral Earnings'}</p>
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

      {!data ? <Spinner /> : (() => {
        const rewards = data.rewards || [];
        const rows = (data.referred_signups || []).map((sg: any) => {
          const rw = rewards.find((r: any) => r.referee_name === sg.full_name);
          return { name: sg.full_name, joined: sg.created_at, reward: rw || null,
            status: rw && rw.status !== 'pending' ? 'completed' : 'pending' };
        });
        const shown = rows.filter((r: any) => listTab === 'all' || r.status === listTab);
        const counts = { all: rows.length, completed: rows.filter((r: any) => r.status === 'completed').length, pending: rows.filter((r: any) => r.status === 'pending').length };
        return (
          <section className="overflow-hidden rounded-2xl border border-[#dce8df] bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
              <h2 className="text-[14.5px] font-extrabold text-[#0b3436]">{lang === 'bn' ? 'রেফার করা বন্ধুদের তালিকা' : 'Referred Friends List'}</h2>
              <div className="flex gap-1.5">
                {([['all', lang === 'bn' ? 'সব' : 'All'], ['completed', lang === 'bn' ? 'সম্পন্ন' : 'Completed'], ['pending', lang === 'bn' ? 'পেন্ডিং' : 'Pending']] as const).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => setListTab(k)}
                    className={`rounded-lg px-3 py-1.5 text-[11.5px] font-extrabold ${listTab === k ? 'bg-[#087f72] text-white' : 'bg-[#e8f4f1] text-[#5f7269]'}`}>
                    {label} ({counts[k]})
                  </button>
                ))}
              </div>
            </div>
            {shown.length === 0 ? (
              <p className="px-4 py-10 text-center text-[13px] font-semibold text-[#7d8f86]">
                {lang === 'bn' ? 'এখনো কোনো রেফারেল নেই — লিংক শেয়ার করে শুরু করুন।' : 'No referrals yet — share your link to get started.'}
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[12.5px]">
                  <thead><tr className="border-y border-[#eef3f0] text-[11px] uppercase tracking-wide text-[#7d8f86]">
                    <th className="px-4 py-2.5 font-bold">{lang === 'bn' ? 'বন্ধু' : 'Friend'}</th>
                    <th className="px-3 py-2.5 font-bold">{lang === 'bn' ? 'যোগ দিয়েছেন' : 'Joined'}</th>
                    <th className="px-3 py-2.5 font-bold">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="px-4 py-2.5 text-right font-bold">{lang === 'bn' ? 'রিওয়ার্ড' : 'Reward'}</th>
                  </tr></thead>
                  <tbody>
                    {shown.map((r: any, i: number) => (
                      <tr key={i} className="border-b border-[#f4f8f5] last:border-0">
                        <td className="px-4 py-3 font-bold text-[#0b3436]">{r.name}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-[#5f7269]">{fmtDate(r.joined, lang)}</td>
                        <td className="px-3 py-3">
                          <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${r.status === 'completed' ? 'bg-[#e8f6f3] text-[#087f72]' : 'bg-[#fff7e8] text-[#8a6d1a]'}`}>
                            {r.status === 'completed' ? (lang === 'bn' ? 'সম্পন্ন' : 'Completed') : (lang === 'bn' ? 'পেন্ডিং' : 'Pending')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#087f72]">{r.reward ? `+${fmt(r.reward.amount)}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })()}
    </div>
  );
}
