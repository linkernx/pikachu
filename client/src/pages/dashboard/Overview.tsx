import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock3, LayoutDashboard, MailWarning, Package, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { Spinner, StatusChip, EmptyState } from '../../components/ui';

/* Premium green + gold hero shared by admin and customer views. */
function Hero({ badge, title, sub, children }: any) {
  return (
    <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0a5a3c] via-[#07402c] to-[#04281c] p-5 text-white shadow-[0_20px_44px_-24px_rgba(7,64,44,.7)] ring-1 ring-[#c9a24b]/40 sm:p-7">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-[#c9a24b]/25 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-16 right-24 h-32 w-32 rounded-full bg-[#c9a24b]/15 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-white/5 blur-xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f3ecd4] ring-1 ring-white/20">
          <Sparkles size={11} className="text-[#c9a24b]" /> {badge}
        </span>
        <h1 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-emerald-50/85">{sub}</p>
        {children}
      </div>
    </div>
  );
}

export default function Overview() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[] | null>(null);

  useEffect(() => {
    if (user?.role === 'admin') { setOrders([]); return; }
    api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
  }, [user?.role]);

  /* Admins don't shop here — show a short admin card instead of the
     customer's Welcome / balance / My Orders view. */
  if (user?.role === 'admin') {
    return (
      <div className="space-y-4">
        <Hero
          badge={lang === 'bn' ? 'অ্যাডমিন' : 'Admin'}
          title={lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
          sub={lang === 'bn' ? 'তুমি অ্যাডমিন হিসেবে লগইন করেছো। অর্ডার, কাস্টমার, ক্যাশব্যাক — সব অ্যাডমিন প্যানেলে।' : 'You are signed in as admin. Orders, customers and cashback are all in the admin panel.'}
        >
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link to="/admin" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#e8cf8f] to-[#c9a24b] px-5 py-2.5 text-[12.5px] font-extrabold text-[#04281c] shadow-[0_10px_24px_-10px_rgba(201,162,75,.95)] transition hover:brightness-105">
              <LayoutDashboard size={15} /> {lang === 'bn' ? 'অ্যাডমিন প্যানেলে যান' : 'Go to Admin Panel'} <ArrowRight size={14} />
            </Link>
            <Link to="/dashboard/security" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[12.5px] font-bold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/15">
              <ShieldCheck size={15} className="text-[#e8cf8f]" /> {t('dash.security')}
            </Link>
          </div>
        </Hero>
      </div>
    );
  }

  const cards = [
    { label: t('dash.available'), value: fmt(user?.wallet?.available ?? 0), icon: Wallet, to: '/dashboard/wallet',
      cls: 'bg-gradient-to-br from-[#0a5a3c] via-[#07402c] to-[#04281c] text-white ring-[#c9a24b]/40',
      iconCls: 'bg-gradient-to-br from-[#e8cf8f] to-[#c9a24b] text-[#04281c]', subCls: 'text-emerald-50/80' },
    { label: t('dash.pendingCashback'), value: fmt(user?.wallet?.pending ?? 0), icon: Clock3, to: '/dashboard/wallet',
      cls: 'bg-gradient-to-br from-[#fbf6e3] to-[#f3ecd4] text-[#07402c] ring-[#e8cf8f]',
      iconCls: 'bg-gradient-to-br from-[#0a5a3c] to-[#07402c] text-[#e8cf8f]', subCls: 'text-[#a9822e]' },
    { label: t('dash.orders'), value: String(orders?.length ?? '—'), icon: Package, to: '/dashboard/orders',
      cls: 'bg-white text-[#07402c] ring-[#d8e6cf]',
      iconCls: 'bg-[#eef6f0] text-[#0a5a3c] ring-1 ring-[#d8e6cf]', subCls: 'text-slate-500' }
  ];

  return (
    <div className="space-y-4">
      <Hero
        badge="RibhLife"
        title={t('dash.welcome', { name: user?.full_name?.split(' ')[0] || '' })}
        sub={`${lang === 'bn' ? 'সদস্য হয়েছেন' : 'Member since'} ${fmtDate(user?.created_at || '', lang)}`}
      >
        {!user?.email_verified && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-[#fbf6e3] p-3 text-[12px] font-semibold text-[#7a5c14] ring-1 ring-inset ring-[#e8cf8f]">
            <MailWarning size={15} /> {t('dash.verifyNeeded')}
            <Link to="/dashboard/security" className="ml-auto rounded-full bg-[#07402c] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0a5a3c]">{t('auth.verify')} →</Link>
          </div>
        )}
      </Hero>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {cards.map(c => (
          <Link key={c.label} to={c.to} className={`group relative overflow-hidden rounded-[20px] p-4 shadow-[0_14px_30px_-20px_rgba(7,64,44,.55)] ring-1 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-20px_rgba(7,64,44,.65)] ${c.cls}`}>
            <span aria-hidden className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full bg-[#c9a24b]/15 blur-lg" />
            <span className={`relative grid h-9 w-9 place-items-center rounded-full ${c.iconCls}`}>
              <c.icon size={17} />
            </span>
            <p className="relative mt-3 truncate text-[17px] font-extrabold tracking-tight sm:text-xl">{c.value}</p>
            <p className={`relative mt-0.5 text-[10.5px] font-bold leading-snug ${c.subCls}`}>{c.label}</p>
            <ArrowRight size={14} className="absolute right-3.5 top-3.5 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-90" />
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-[20px] bg-white shadow-[0_14px_30px_-22px_rgba(7,64,44,.5)] ring-1 ring-[#eee3c2]">
          <div className="flex items-center justify-between border-b border-[#f3ecd4] bg-gradient-to-r from-[#fbf6e3] to-white px-4 py-3.5">
            <h2 className="flex items-center gap-2 text-[14px] font-extrabold text-[#07402c]">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#0a5a3c] to-[#07402c] text-[#e8cf8f]"><Package size={14} /></span>
              {t('dash.orders')}
            </h2>
            <Link to="/dashboard/orders" className="rounded-full bg-[#eef6f0] px-3 py-1 text-[11.5px] font-bold text-[#0a5a3c] ring-1 ring-[#d8e6cf] transition hover:bg-[#f3ecd4]">{t('c.viewAll')} →</Link>
          </div>
          <div className="p-4 pt-2">
            {orders === null ? <Spinner /> : orders.length === 0 ? (
              <EmptyState title={t('dash.noOrders')} action={<Link to="/store" className="rounded-full bg-gradient-to-r from-[#0a5a3c] to-[#07402c] px-4 py-2 text-[12px] font-bold text-white">{t('nav.store')}</Link>} />
            ) : (
              <ul className="divide-y divide-[#f3ecd4]">
                {orders.slice(0, 4).map(o => (
                  <li key={o.id}>
                    <Link to={`/dashboard/orders/${o.code}`} className="-mx-2 flex items-center justify-between gap-2 rounded-xl px-2 py-3 transition hover:bg-[#fbf6e3]">
                      <div>
                        <p className="text-[12.5px] font-bold text-slate-700">{o.code}</p>
                        <p className="text-[10.5px] text-slate-400">{fmtDate(o.created_at, lang)} · {fmt(o.total)}</p>
                      </div>
                      <StatusChip status={o.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
