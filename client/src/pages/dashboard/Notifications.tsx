import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ChevronRight, Gift, Lock, Package, RotateCcw, Settings, Tag, Wallet } from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner } from '../../components/ui';

/* Notifications & Alerts — reference 16965_19_3z2g exact layout.
   Real notifications only; cashback wording only if a real notice says so. */
export default function Notifications() {
  const { t, pick, lang } = useLang(); const bn = lang === 'bn';
  const [list, setList] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const load = () => api.get('/api/notifications').then((r: any) => setList(Array.isArray(r) ? r : r.notifications || [])).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  const readAll = async () => { await api.post('/api/notifications/read-all'); load(); };
  const open = async (n: any) => { if (!n.is_read) { await api.post(`/api/notifications/${n.id}/read`); load(); } };

  const catOf = (n: any) => {
    const s = `${n.type || ''} ${n.title_en || ''} ${n.link || ''}`.toLowerCase();
    if (/refund|return/.test(s)) return 'refund';
    if (/order|delivery|shipped|track/.test(s)) return 'orders';
    if (/price|offer|deal|discount|voucher|coupon/.test(s)) return 'offers';
    if (/cashback|wallet|commission|earning|referral|bonus|withdraw/.test(s)) return 'earnings';
    return 'account';
  };
  const all = list || [];
  const shown = all.filter(n => filter === 'all' || catOf(n) === filter);
  const count = (k: string) => k === 'all' ? all.length : all.filter(n => catOf(n) === k).length;
  const ICON: Record<string, any> = { orders: Package, offers: Tag, earnings: Wallet, refund: RotateCcw, account: Lock };
  const LABEL: Record<string, string> = { orders: bn ? 'অর্ডার' : 'Orders', offers: bn ? 'অফার' : 'Offers', earnings: bn ? 'আয়' : 'Earnings', refund: bn ? 'রিফান্ড' : 'Refund', account: bn ? 'অ্যাকাউন্ট' : 'Account' };

  return (
    <div className="space-y-4">
      <nav className="flex items-center gap-1 text-[12px] font-semibold text-[#5b7377]">
        <Link to="/dashboard" className="hover:text-[#087f72]">{bn ? 'ড্যাশবোর্ড' : 'Dashboard'}</Link><ChevronRight size={12} />
        <span className="font-bold text-[#0b3436]">{t('dash.notifications')}</span>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-black tracking-tight text-[#0b3436] sm:text-[22px]">{bn ? 'নোটিফিকেশন ও অ্যালার্ট' : 'Notifications & Alerts'}</h1>
          <p className="text-[12.5px] font-semibold text-[#5b7377]">{bn ? 'অর্ডারের অবস্থা, অফার ও আয়ের আপডেট এখানে পাবেন।' : 'Stay updated on order status, price drops, and reseller updates.'}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={readAll} className="flex items-center gap-1.5 rounded-xl border border-[#dce8e6] bg-white px-3.5 py-2 text-[12px] font-extrabold text-[#0b3436] hover:border-[#087f72]">
            <CheckCheck size={14} className="text-[#087f72]" /> {t('dash.markAllRead')}
          </button>
          <Link to="/dashboard/settings" className="flex items-center gap-1.5 rounded-xl border border-[#dce8e6] bg-white px-3.5 py-2 text-[12px] font-extrabold text-[#0b3436] hover:border-[#087f72]">
            <Settings size={14} /> {bn ? 'নোটিফিকেশন সেটিংস' : 'Notification Settings'}
          </Link>
        </div>
      </div>

      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {[['all', bn ? 'সব' : 'All'], ['orders', LABEL.orders], ['offers', bn ? 'দাম কমা ও অফার' : 'Price Drops & Offers'], ['earnings', bn ? 'আয়' : 'Earnings'], ['account', bn ? 'অ্যাকাউন্ট ও নিরাপত্তা' : 'Account & Security']].map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-extrabold transition ${filter === k ? 'bg-[#087f72] text-white shadow' : 'border border-[#dce8e6] bg-white text-[#47665a]'}`}>{l} ({count(k)})</button>
        ))}
      </div>

      {list === null ? <Spinner /> : shown.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-[#dce8e6] bg-white py-14 text-center text-[13px] font-bold text-[#7d8f86]">
          <Bell className="mx-auto mb-2 text-[#b9cdc9]" size={26} />{t('dash.noNotifs')}
        </p>
      ) : (
        <div className="space-y-2.5">
          {shown.map(n => {
            const cat = catOf(n); const Icon = cat === 'earnings' && /referral|bonus/i.test(`${n.title_en}`) ? Gift : ICON[cat];
            const inner = (
              <div className={`flex gap-3 rounded-2xl border p-4 shadow-sm transition hover:shadow ${n.is_read ? 'border-[#dce8e6] bg-white' : 'border-[#bfe3d2] bg-[#f2faf6]'}`}>
                <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f6f3] text-[#087f72]">
                  <Icon size={18} />
                  {!n.is_read && <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#087f72] ring-2 ring-white" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-[13.5px] font-extrabold ${n.is_read ? 'text-[#47665a]' : 'text-[#0b3436]'}`}>{pick(n, 'title')}</p>
                    <span className="shrink-0 text-[10.5px] font-semibold text-[#7d8f86]">{timeAgo(n.created_at, lang)}</span>
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#5b7377]">{pick(n, 'body')}</p>
                  <div className="mt-2 flex items-center justify-end gap-2">
                    <span className="rounded-full bg-[#eef6f1] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#47665a]">{LABEL[cat]}</span>
                    {n.link && <span className="rounded-lg bg-[#087f72] px-3 py-1.5 text-[11.5px] font-extrabold text-white">{cat === 'orders' ? (bn ? 'অর্ডার ট্র্যাক করুন' : 'Track Order') : cat === 'offers' ? (bn ? 'পণ্য দেখুন' : 'View Item') : (bn ? 'দেখুন' : 'View')}</span>}
                  </div>
                </div>
              </div>
            );
            return n.link ? <Link key={n.id} to={n.link} onClick={() => open(n)} className="block">{inner}</Link> : <div key={n.id} onClick={() => open(n)} className="cursor-pointer">{inner}</div>;
          })}
        </div>
      )}
    </div>
  );
}
