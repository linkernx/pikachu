import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Bell, BookOpen, ChevronLeft, Gift, HandCoins, Headset, Home, LayoutDashboard, MapPin, Package, ShieldCheck, Sparkles, UserRound, Wallet
} from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';

export default function DashboardLayout() {
  const { t, lang, fmt } = useLang();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isAdmin = user?.role === 'admin';
  const isSupport = user?.role === 'support';
  /* Customer panel = reference My Profile design on EVERY customer page:
     single centered column, NO old sidebar / tile grid anywhere (Huzaif
     2026-12-13: "mile na, old sidebar bad"). Navigation is the profile
     rows + bottom nav. Only admin keeps a sidebar. */
  const customerPanel = !isAdmin && !isSupport;
  const panelHome = customerPanel && pathname === '/dashboard';

  /* Admins don't shop here — they get a link to the admin panel plus the
     account pages they still need (profile, security). No orders, wallet,
     referral or notifications tiles for admin. */
  /* The customer's actual tasks — nothing else in the main list. */
  const links = isAdmin ? [
    { to: '/admin', icon: LayoutDashboard, color: 'green', label: t('nav.admin') },
    { to: '/admin/support', icon: Headset, color: 'teal', label: lang === 'bn' ? 'সাপোর্ট সেন্টার' : 'Support Center' }
  ] : isSupport ? [
    { to: '/admin/support', icon: Headset, color: 'green', label: lang === 'bn' ? 'সাপোর্ট সেন্টার' : 'Support Center' }
  ] : [
    { to: '/dashboard', end: true, icon: Home, color: 'green', label: t('dash.overview') },
    { to: '/dashboard/orders', icon: Package, color: 'sky', label: t('dash.orders') },
    { to: '/dashboard/book-requests', icon: BookOpen, color: 'violet', label: t('br.myRequests') },
    { to: '/dashboard/wallet', icon: Wallet, color: 'gold', label: t('dash.wallet') },
    { to: '/dashboard/referral', icon: Gift, color: 'rose', label: t('dash.referral') },
    { to: '/dashboard/support', icon: Headset, color: 'teal', label: lang === 'bn' ? 'কাস্টমার সাপোর্ট' : 'Customer Support' }
  ];

  /* Account management lives below the divider — needed, but not daily tasks. */
  const accountLinks = (isAdmin || isSupport) ? [
    { to: '/dashboard/profile', icon: UserRound, color: 'teal', label: t('dash.profile') },
    { to: '/dashboard/security', icon: ShieldCheck, color: 'rose', label: t('dash.security') }
  ] : [
    { to: '/dashboard/addresses', icon: MapPin, color: 'orange', label: lang === 'bn' ? 'আমার ঠিকানা' : 'My Addresses' },
    { to: '/dashboard/notifications', icon: Bell, color: 'orange', label: t('dash.notifications') },
    { to: '/dashboard/profile', icon: UserRound, color: 'teal', label: t('dash.profile') },
    { to: '/dashboard/security', icon: ShieldCheck, color: 'rose', label: t('dash.security') }
  ];

  /* Mobile (< lg): 3-column tile grid so all options are visible at once,
     no sideways scrolling. Desktop (lg+): the vertical sidebar list. */
  const tile = (isActive: boolean) =>
    `group flex flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-3 text-center text-[11px] font-bold leading-tight transition-all duration-200 lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:whitespace-nowrap lg:px-3 lg:py-2.5 lg:text-left lg:text-[12.5px] ${
      isActive
        ? 'bg-gradient-to-br from-[#0a5a3c] via-[#07402c] to-[#04281c] text-white shadow-[0_8px_20px_-8px_rgba(7,64,44,.65)] ring-1 ring-[#c9a24b]/60'
        : 'bg-[#fbf6e3]/70 text-slate-600 ring-1 ring-[#eee3c2] hover:bg-[#f3ecd4] hover:text-[#07402c] lg:bg-transparent lg:ring-0'
    }`;
  const CHIP: Record<string, string> = {
    green: 'from-[#0a7a4d] to-[#07402c]', gold: 'from-[#e0b95c] to-[#c9a24b]',
    teal: 'from-emerald-400 to-emerald-600', sky: 'from-emerald-400 to-emerald-600',
    rose: 'from-amber-400 to-amber-600', violet: 'from-emerald-400 to-emerald-600',
    orange: 'from-amber-400 to-amber-500',
  };
  const tileIcon = (isActive: boolean, color = 'green') =>
    `grid h-8 w-8 shrink-0 place-items-center rounded-full text-white shadow-md transition lg:h-7 lg:w-7 bg-gradient-to-br ${
      isActive ? 'from-[#e8cf8f] to-[#c9a24b] !text-[#04281c]' : (CHIP[color] || CHIP.green)
    }`;

  const navItem = ({ to, end, icon: Icon, label, color }: any) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => tile(isActive)}>
      {({ isActive }) => (
        <>
          <span className={tileIcon(isActive, color)}><Icon size={15} /></span>
          <span>{label}</span>
          {isActive && <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-[#c9a24b] lg:block" />}
        </>
      )}
    </NavLink>
  );

  return (
    <div className={`container-app dash-ui mx-auto w-full py-5 ${customerPanel ? 'max-w-[560px]' : 'max-w-[1100px]'}`}>
      <div className={`mx-auto grid w-full min-w-0 justify-center gap-5 ${customerPanel ? '' : 'lg:grid-cols-[260px_minmax(0,1fr)]'}`}>
        {!customerPanel && (
        <aside className="min-w-0">
          <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_18px_40px_-24px_rgba(7,64,44,.45)] ring-1 ring-[#eee3c2]">
            {/* Profile header — deep green with gold glow */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0a5a3c] via-[#07402c] to-[#04281c] px-4 pb-4 pt-5 text-white">
              <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-[#c9a24b]/25 blur-xl" />
              <span aria-hidden className="pointer-events-none absolute -bottom-12 -left-6 h-24 w-24 rounded-full bg-[#c9a24b]/15 blur-xl" />
              <div className="relative flex items-center gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#e8cf8f] to-[#c9a24b] text-base font-extrabold text-[#04281c] shadow-[0_6px_16px_-6px_rgba(201,162,75,.95)] ring-2 ring-white/70">
                  {user?.full_name?.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold leading-tight">{user?.full_name}</p>
                  <p className="truncate text-[11px] text-[#e8cf8f]">{user?.email}</p>
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#f3ecd4] ring-1 ring-white/20">
                    <Sparkles size={10} className="text-[#c9a24b]" />
                    {isAdmin ? (lang === 'bn' ? 'অ্যাডমিন' : 'Admin') : isSupport ? (lang === 'bn' ? 'সাপোর্ট' : 'Support') : 'RibhLife'}
                  </span>
                </div>
              </div>
              {!isAdmin && (
                <div className="relative mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-[#e8cf8f]">{lang === 'bn' ? 'উপলব্ধ' : 'Available'}</p>
                    <p className="mt-0.5 text-[15px] font-extrabold leading-tight">{fmt(user?.wallet?.available ?? 0)}</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-[#e8cf8f]">{t('c.pending')}</p>
                    <p className="mt-0.5 text-[15px] font-extrabold leading-tight">{fmt(user?.wallet?.pending ?? 0)}</p>
                  </div>
                </div>
              )}
            </div>

            <nav className="grid grid-cols-3 gap-2 p-3 lg:block lg:space-y-1 lg:p-3">
              {links.map(navItem)}

              <div className="col-span-3 mt-1 flex items-center gap-2 px-1 lg:mt-3 lg:px-2">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c9a24b]/50 to-transparent" />
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#a9822e]">
                  {lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account'}
                </p>
                <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c9a24b]/50 to-transparent" />
              </div>
              {accountLinks.map(navItem)}
            </nav>
          </div>
          {!isAdmin && (
            <div className="mt-3 hidden rounded-[20px] bg-gradient-to-br from-[#fbf6e3] to-[#f3ecd4] p-4 text-[11.5px] leading-relaxed text-[#07402c] ring-1 ring-[#eee3c2] lg:block">
              <span className="mb-2 grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#0a5a3c] to-[#07402c] text-[#e8cf8f]">
                <HandCoins size={16} />
              </span>
              {lang === 'bn'
                ? 'পেন্ডিং ক্যাশব্যাক উইথড্র করা যায় না — যোগ্যতা পূরণ হলে নিশ্চিত হয়।'
                : 'Pending cashback is not withdrawable — it confirms when eligibility is met.'}
            </div>
          )}
        </aside>
        )}
        <div className="min-w-0">
          {customerPanel && !panelHome && (
            <Link to="/dashboard" className="mb-3 inline-flex items-center gap-1 text-[13px] font-bold text-slate-700 transition hover:text-[#07402c]">
              <ChevronLeft size={18} /> {lang === 'bn' ? 'আমার প্রোফাইল' : 'My Profile'}
            </Link>
          )}
          <Outlet />
        </div>
      </div>
    </div>
  );
}
