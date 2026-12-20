import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, HandCoins, Info, Wallet as WalletIcon } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { useSite } from '../../lib/site';
import { Spinner, StatusChip } from '../../components/ui';
import { AnimatedCounter } from '../../components/motion';
import Withdrawals from './Withdrawals';

export default function Wallet() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const site = useSite();
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'wallet' | 'withdrawals'>('wallet');
  const [stmtFilter, setStmtFilter] = useState<'all' | 'earned' | 'pending' | 'paid' | 'referral'>('all');
  const [txSearch, setTxSearch] = useState('');

  useEffect(() => { api.get('/api/wallet').then(setData).catch(() => {}); }, []);

  const s = data?.summary || { available: user?.wallet?.available || 0, pending: user?.wallet?.pending || 0, confirmed: 0, paid: 0 };

  const sourceLabel = (tx: any) => {
    if (tx.source_type === 'direct') return lang === 'bn' ? `অর্ডার ${tx.source?.code || ''}` : `Order ${tx.source?.code || ''}`;
    if (tx.source_type === 'affiliate') return lang === 'bn' ? `পার্টনার অর্ডার ${tx.source?.daraz_order_id || ''}` : `Partner order ${tx.source?.daraz_order_id || ''}`;
    if (tx.source_type === 'referral') return lang === 'bn' ? 'রেফারেল বোনাস' : 'Referral bonus';
    if (tx.source_type === 'withdrawal') return lang === 'bn' ? `উইথড্র → ${tx.source?.method || ''}` : `Withdrawal → ${tx.source?.method || ''}`;
    return tx.source_type;
  };

  const tabs = [
    ['wallet', lang === 'bn' ? 'ওয়ালেট' : 'Wallet'],
    ['withdrawals', lang === 'bn' ? 'উত্তোলন' : 'Withdrawals']
  ] as const;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-black text-[#0b3436] sm:text-2xl">{lang === 'bn' ? 'আমার ওয়ালেট' : 'My Wallet'}</h1>
        <p className="mt-0.5 text-[12.5px] text-[#5f7269]">{lang === 'bn' ? 'আপনার ব্যালেন্স আর লেনদেনের ইতিহাস দেখুন।' : 'Manage your balance and view transaction history.'}</p>
        <p className="mt-2 rounded-xl bg-[#fff7e8] px-3 py-2 text-[11.5px] font-semibold text-[#8a6d1a]">
          {lang === 'bn' ? 'কাস্টমার ক্যাশব্যাক এখন বন্ধ আছে — নতুন ক্যাশব্যাক যোগ হবে না। আগের ব্যালেন্স ও ইতিহাস ঠিক আছে।' : 'Customer cashback is currently off — no new cashback will be added. Your existing balance and history remain.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-[#087f72] text-white' : 'bg-white text-[#5f7269] ring-1 ring-[#dce8df]'}`}>{l}</button>
        ))}
      </div>

      {tab === 'withdrawals' ? <Withdrawals /> : (
      <>

      {/* Reference 16954: green balance card, earned card, linked accounts.
          No Add Money / Transfer / Nagad / cashback-bonus promise. */}
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-2xl bg-gradient-to-br from-[#0a9d6c] to-[#075e59] p-5 text-white shadow-lg shadow-[#087f72]/20">
          <p className="text-[12px] font-bold opacity-85">{lang === 'bn' ? 'ব্যবহারযোগ্য ওয়ালেট ব্যালেন্স' : 'Available Wallet Balance'}</p>
          <p className="mt-1 text-[28px] font-black leading-none"><AnimatedCounter value={Number(s.available) || 0} format={n => fmt(n, 2)} /></p>
          <p className="mt-2 text-[11.5px] font-semibold opacity-85">{lang === 'bn' ? 'পেন্ডিং' : 'Pending'}: {fmt(Number(s.pending) || 0, 2)}</p>
          <button type="button" onClick={() => setTab('withdrawals')}
            className="mt-4 rounded-lg bg-white/15 px-4 py-2 text-[12px] font-extrabold text-white ring-1 ring-white/40 transition hover:bg-white/25">
            {lang === 'bn' ? 'ক্যাশ আউট / পাঠান' : 'Cashout / Send'}
          </button>
        </div>
        <div className="rounded-2xl border border-[#dce8e6] bg-white p-5 shadow-card">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#5f7269]"><HandCoins size={14} className="text-[#087f72]" /> {lang === 'bn' ? 'মোট অর্জিত রিওয়ার্ড' : 'Total Rewards Earned'}</p>
          <p className="mt-1 text-[28px] font-black leading-none text-[#0b3436]">{fmt((Number(s.confirmed) || 0) + (Number(s.paid) || 0), 2)}</p>
          <p className="mt-2 text-[11.5px] font-semibold text-[#7d8f86]">
            {fmt(Number(s.available) || 0, 2)} {lang === 'bn' ? 'ব্যবহারযোগ্য' : 'ready to spend'} · {fmt(Number(s.pending) || 0, 2)} {lang === 'bn' ? 'পেন্ডিং' : 'pending'}
          </p>
          <p className="mt-3 inline-block rounded-full bg-[#e8f6f3] px-2.5 py-1 text-[11px] font-extrabold text-[#087f72]">
            {lang === 'bn' ? 'কাস্টমার ক্যাশব্যাক এখন বন্ধ' : 'Customer cashback is currently off'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#dce8e6] bg-white p-5 shadow-card">
          <h2 className="text-[13px] font-extrabold text-[#0b3436]">{lang === 'bn' ? 'লিংক করা অ্যাকাউন্ট' : 'Linked Accounts'}</h2>
          <div className="mt-3 flex flex-wrap gap-4">
            {(['bkash', 'rocket'] as const).map(m => (
              <div key={m} className="text-center">
                <span className={`mx-auto grid h-11 w-11 place-items-center rounded-xl text-[9px] font-extrabold text-white ${m === 'bkash' ? 'bg-[#e2136e]' : 'bg-[#8c3494]'}`}>{m === 'bkash' ? 'bKash' : 'Rocket'}</span>
                <span className="mt-1 block text-[12px] font-extrabold capitalize text-[#0b3436]">{m}</span>
                <span className="block max-w-[110px] truncate text-[10.5px] font-semibold text-[#5f7269]">
                  {user?.pay_type === m && user?.pay_number ? user.pay_number : (lang === 'bn' ? 'সেট করা নেই' : 'Not set')}
                </span>
              </div>
            ))}
          </div>
          <Link to="/dashboard/profile" className="mt-3 inline-block text-[12px] font-extrabold text-[#087f72] hover:underline">
            {lang === 'bn' ? 'অ্যাকাউন্ট পরিচালনা করুন' : 'Manage Accounts'} →
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#dce8df] bg-[#eef6f1]/60 p-3.5">
        <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[#087f72]"><Info size={14} className="mt-0.5 shrink-0" /> {t('dash.ledgerNote')}</p>
        <button type="button" onClick={() => setTab('withdrawals')} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#087f72] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#087f72]">
          <ArrowRightLeft size={13} /> {t('w.withdraw')}
        </button>
      </div>

      <section className="rounded-2xl border border-[#dce8df] bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dce8df] px-4 py-3">
          <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold text-[#0b3436]">
            <HandCoins size={15} className="text-[#087f72]" /> {lang === 'bn' ? 'সাম্প্রতিক লেনদেন' : 'Recent Transactions'}
          </h2>
          <input value={txSearch} onChange={e => setTxSearch(e.target.value)}
            placeholder={lang === 'bn' ? 'রেফারেন্স / অর্ডার খুঁজুন…' : 'Search by Ref ID…'}
            className="h-9 w-full min-w-0 rounded-lg border border-[#dce8e6] px-3 text-[12px] font-semibold outline-none focus:border-[#087f72] sm:w-48" />
          <div className="flex flex-wrap gap-1">
            {([
              ['all', lang === 'bn' ? 'সব' : 'All'],
              ['earned', lang === 'bn' ? 'অর্জিত' : 'Rewards'],
              ['pending', lang === 'bn' ? 'পেন্ডিং' : 'Pending'],
              ['paid', lang === 'bn' ? 'উত্তোলন' : 'Withdrawals'],
              ['referral', lang === 'bn' ? 'রেফারেল বোনাস' : 'Referral bonus']
            ] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setStmtFilter(k)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${stmtFilter === k ? 'bg-[#087f72] text-white' : 'bg-[#e8f4f1] text-[#5f7269] hover:bg-[#dce8df]'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {!data ? <Spinner /> : (() => {
          const txs = (data.transactions || []).filter((tx: any) => !txSearch.trim() || `${tx.id} ${tx.note || ''} ${tx.source?.code || ''} ${tx.source_type}`.toLowerCase().includes(txSearch.trim().toLowerCase())).filter((tx: any) => {
            if (stmtFilter === 'all') return true;
            if (stmtFilter === 'referral') return tx.source_type === 'referral';
            if (stmtFilter === 'pending') return tx.status === 'pending';
            if (stmtFilter === 'paid') return tx.status === 'paid' || tx.source_type === 'withdrawal';
            if (stmtFilter === 'earned') return tx.source_type !== 'withdrawal' && (tx.status === 'available' || tx.status === 'confirmed' || tx.status === 'approved');
            return true;
          });
          return txs.length === 0 ? (
            <p className="py-10 text-center text-[12.5px] text-[#7d8f86]">{t('dash.noWalletTx')}</p>
          ) : (
            <div className="table-wrap border-0 shadow-none">
              <table className="table">
                <thead><tr><th>{t('c.date')}</th><th>{t('w.source')}</th><th>{t('c.amount')}</th><th>{t('c.status')}</th></tr></thead>
                <tbody>
                  {txs.map((tx: any) => (
                    <tr key={tx.id}>
                      <td className="whitespace-nowrap text-[11px] text-[#7d8f86]">{fmtDate(tx.created_at, lang)}</td>
                      <td>
                        <p className="text-[12px] font-semibold text-[#47665a]">{sourceLabel(tx)}</p>
                        {tx.note && <p className="text-[10px] text-[#7d8f86]">{tx.note}</p>}
                      </td>
                      <td className={`text-[13px] font-extrabold ${tx.source_type === 'withdrawal' ? 'text-red-600' : 'text-[#087f72]'}`}>
                        {tx.source_type === 'withdrawal' ? '−' : '+'}{fmt(Math.abs(tx.amount))}
                      </td>
                      <td><StatusChip status={tx.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </section>
      <p className="text-[11px] text-[#7d8f86]">{lang === 'bn' ? 'সর্বনিম্ন উইথড্র' : 'Minimum withdrawal'}: {fmt(site?.settings.min_withdrawal ?? 500)}</p>
      </>
      )}
    </div>
  );
}
