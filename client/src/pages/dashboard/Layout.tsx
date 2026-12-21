import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BadgeCheck, Bell, BookOpen, ChevronLeft, Gift, HandCoins, Headset, Heart, Home, LayoutDashboard, LogOut, MapPin, Package, Settings, ShieldCheck, Sparkles, RotateCcw, TicketPercent, Truck, UserRound, Wallet
} from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { CUSTOMER_CASHBACK_ENABLED } from '../../lib/features';

export default function DashboardLayout() {
  const { t, lang, fmt } = useLang();
  const { user, logout } = useAuth();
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
    /* Reference sidebar order (16929): Dashboard, My Orders, Order
       Tracking, My Wallet & Cashback, Wishlist, Referral & Earnings,
       Profile & Settings, Help & Support. Wallet stays visible for the
       existing balance even while customer cashback is off. */
    { to: '/dashboard', end: true, icon: Home, color: 'green', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard' },
    { to: '/dashboard/orders', icon: Package, color: 'sky', label: lang === 'bn' ? 'আমার অর্ডার' : 'My Orders' },
    { to: '/dashboard/orders', icon: Truck, color: 'teal', label: lang === 'bn' ? 'অর্ডার ট্র্যাকিং' : 'Order Tracking' },
    { to: '/dashboard/wallet', icon: Wallet, color: 'gold', label: lang === 'bn' ? 'আমার ওয়ালেট' : 'My Wallet' },
    { to: '/dashboard/wishlist', icon: Heart, color: 'rose', label: lang === 'bn' ? 'উইশলিস্ট' : 'Wishlist' },
    { to: '/dashboard/referral', icon: Gift, color: 'rose', label: lang === 'bn' ? 'রেফারেল ও আয়' : 'Referral & Earnings' },
    { to: '/dashboard/profile', icon: UserRound, color: 'teal', label: lang === 'bn' ? 'প্রোফাইল ও সেটিংস' : 'Profile & Settings' },
    { to: '/help', icon: Headset, color: 'teal', label: lang === 'bn' ? 'সাহায্য ও সাপোর্ট' : 'Help & Support' }
  ];

  /* Account management lives below the divider — needed, but not daily tasks. */
  const accountLinks = (isAdmin || isSupport) ? [
    { to: '/dashboard/profile', icon: UserRound, color: 'teal', label: t('dash.profile') },
    { to: '/dashboard/security', icon: ShieldCheck, color: 'rose', label: t('dash.security') }
  ] : [
    { to: '/dashboard/addresses', icon: MapPin, color: 'orange', label: lang === 'bn' ? 'আমার ঠিকানা' : 'My Addresses' },
    { to: '/dashboard/notifications', icon: Bell, color: 'orange', label: t('dash.notifications') },
    { to: '/dashboard/coupons', icon: TicketPercent, color: 'orange', label: lang === 'bn' ? 'কুপন' : 'Coupons' },
    { to: '/dashboard/refunds', icon: RotateCcw, color: 'rose', label: lang === 'bn' ? 'রিফান্ড ইতিহাস' : 'Refund History' },
    { to: '/dashboard/book-requests', icon: BookOpen, color: 'violet', label: t('br.myRequests') },
    { to: '/dashboard/support', icon: Headset, color: 'teal', label: lang === 'bn' ? 'সাপোর্ট টিকিট' : 'Support Tickets' },
    { to: '/dashboard/security', icon: ShieldCheck, color: 'rose', label: t('dash.security') }
  ];

  /* Mobile (< lg): 3-column tile grid so all options are visible at once,
     no sideways scrolling. Desktop (lg+): the vertical sidebar list. */
  const tile = (isActive: boolean) =>
    `group flex flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-3 text-center text-[11px] font-bold leading-tight transition-all duration-200 lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:whitespace-nowrap lg:px-3 lg:py-2.5 lg:text-left lg:text-[12.5px] ${
      isActive
        ? 'bg-[#087f72] text-white shadow-md shadow-[#087f72]/25 lg:bg-[#087f72] lg:text-white'
        : 'bg-[#eef6f1] text-[#47665a] ring-1 ring-[#dce8df] hover:bg-[#e8f4f1] hover:text-[#0e5c3f] lg:bg-transparent lg:ring-0'
    }`;
  const CHIP: Record<string, string> = {
    green: 'from-[#e8f4f1] to-[#e8f4f1]', gold: 'from-[#e8f4f1] to-[#e8f4f1]',
    teal: 'from-[#e8f4f1] to-[#e8f4f1]', sky: 'from-[#e8f4f1] to-[#e8f4f1]',
    rose: 'from-[#e8f4f1] to-[#e8f4f1]', violet: 'from-[#e8f4f1] to-[#e8f4f1]',
    orange: 'from-[#e8f4f1] to-[#e8f4f1]',
  };
  const tileIcon = (isActive: boolean, color = 'green') =>
    `grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#087f72] transition lg:h-7 lg:w-7 bg-gradient-to-br ${
      isActive ? 'from-white/20 to-white/20 !text-white' : (CHIP[color] || CHIP.green)
    }`;

  const navItem = ({ to, end, icon: Icon, label, color }: any) => (
    <NavLink key={to+label} to={to} end={end} className={({ isActive }) => tile(isActive)}>
      {({ isActive }) => (
        <>
          <span className={tileIcon(isActive, color)}><Icon size={15} /></span>
          <span>{label}</span>
          
        </>
      )}
    </NavLink>
  );

  return (
    <div className={`container-app dash-ui mx-auto w-full py-5 text-[#0b3436] sm:py-8 max-w-[1100px]`}>
      <div className={`mx-auto grid w-full min-w-0 justify-center gap-5 lg:grid-cols-[260px_minmax(0,1fr)]`}>
        <aside className="hidden min-w-0 lg:block">
          <div className="overflow-hidden rounded-[12px] bg-white shadow-[0_1px_3px_rgba(11,46,35,.07)] ring-1 ring-[#dce8df]">
            {/* Profile header — purple gradient with orange glow */}
            <div className="relative border-b border-[#e3eee6] bg-white px-4 pb-5 pt-6 text-center text-[#0b3436]">
              <span className="mx-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-gradient-to-br from-[#8fd0ae] to-[#087f72] text-[26px] font-black text-white ring-4 ring-[#e8f4f1]">
                {user?.full_name?.charAt(0).toUpperCase()}
              </span>
              <p className="mt-3 truncate text-[16px] font-extrabold leading-tight">{user?.full_name}</p>
              <p className="mt-1 text-[11.5px] font-semibold text-[#7d8f86]">
                {isAdmin ? (lang === 'bn' ? 'অ্যাডমিন' : 'Admin') : isSupport ? (lang === 'bn' ? 'সাপোর্ট' : 'Support') : `${lang === 'bn' ? 'কাস্টমার আইডি' : 'Customer ID'}: RL-${String(user?.id || 0).padStart(4, '0')}`}
              </p>
              {user?.email_verified && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#e8f4f1] px-2.5 py-1 text-[10.5px] font-extrabold text-[#087f72]">
                  <BadgeCheck size={12} /> {lang === 'bn' ? 'ভেরিফাইড মেম্বার' : 'Verify Member'}
                </span>
              )}
            </div>

            <nav className="grid grid-cols-3 gap-2 p-3 lg:block lg:space-y-1 lg:p-3">
              {links.map(navItem)}

              <div className="col-span-3 mt-1 flex items-center gap-2 px-1 lg:mt-3 lg:px-2">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#087f72]/50 to-transparent" />
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#087f72]">
                  {lang === 'bn' ? 'আরও' : 'More'}
                </p>
                <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#087f72]/50 to-transparent" />
              </div>
              {accountLinks.map(navItem)}
              <button onClick={async () => { await logout(); window.location.href = '/'; }}
                className="mt-4 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[12.5px] font-bold text-[#47665a] transition hover:bg-red-50 hover:text-red-600">
                <LogOut size={15} /> {lang === 'bn' ? 'লগ আউট' : 'Logout'}
              </button>
            </nav>
          </div>
          {!isAdmin && CUSTOMER_CASHBACK_ENABLED && (
            <div className="mt-3 hidden rounded-[12px] bg-white p-4 text-[11.5px] leading-relaxed text-[#5f7269] ring-1 ring-[#dce8df] lg:block">
              <span className="mb-2 grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#087f72] to-[#0e5c3f] text-white">
                <HandCoins size={16} />
              </span>
              {lang === 'bn'
                ? 'পেন্ডিং ক্যাশব্যাক উইথড্র করা যায় না — যোগ্যতা পূরণ হলে নিশ্চিত হয়।'
                : 'Pending cashback is not withdrawable — it confirms when eligibility is met.'}
            </div>
          )}
        </aside>
        <div className="mx-auto w-full min-w-0 max-w-[760px] lg:max-w-none">
          {customerPanel && !panelHome && (
            <Link to="/dashboard" className="mb-3 inline-flex items-center gap-1 text-[13px] font-bold text-[#47665a] transition hover:text-[#0b3436]">
              <ChevronLeft size={18} /> {lang === 'bn' ? 'আমার প্রোফাইল' : 'My Profile'}
            </Link>
          )}
          <Outlet />
          {/* Phone: every dashboard option reachable (sidebar is lg-only).
              Shown under the page content so it never pushes the main
              task down; all links + account links + logout. */}
          <nav aria-label={lang === 'bn' ? 'ড্যাশবোর্ডের সব option' : 'All dashboard options'}
            className="mt-5 rounded-2xl bg-white p-3 ring-1 ring-[#dce8df] lg:hidden">
            <p className="px-1 pb-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#087f72]">
              {lang === 'bn' ? 'সব option' : 'All options'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {links.map(navItem)}
              {accountLinks.map(navItem)}
              <button onClick={async () => { await logout(); window.location.href = '/'; }}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#eef6f1] px-1 py-3 text-center text-[11px] font-bold leading-tight text-[#47665a] ring-1 ring-[#dce8df] transition hover:bg-red-50 hover:text-red-600">
                <span className={tileIcon(false)}><LogOut size={15} /></span>
                <span>{lang === 'bn' ? 'লগ আউট' : 'Logout'}</span>
              </button>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
