import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  ArrowRightLeft, BadgeDollarSign, Bell, BookOpen, ChartNoAxesColumn, ClipboardCheck, ExternalLink,
  Gift, HandCoins, Headset, Home, LayoutGrid, Menu, MousePointerClick, Package,
  ScrollText, Search, Settings, ShieldCheck, Store, Tags, Users, X
} from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth, isOwnerUser } from '../../lib/store';
import { useFetch } from '../../lib/useFetch';
import { Logo } from '../../components/ui';
import Overview from './Overview';
import AdminBell from './AdminBell';
import Products from './Products';
import Categories from './Categories';
import Orders from './Orders';
import BookRequests from './BookRequests';
import Cashback from './Cashback';
import Customers from './Customers';
import Withdrawals from './Withdrawals';
import Content from './Content';
import SettingsPage from './Settings';
import Logs from './Logs';
import SupportCenter from './Support';
import UsaAffiliate from './UsaAffiliate';
import { AdminUsers, AdminCatalog, AdminCourier, AdminDisputes } from './AdminOps';
import { AdminPayouts, AdminPromotions, AdminSettingsAudit } from './AdminFinance';

/* Never show a blank white page inside /admin again. */
function AdminNotFound() {
  const loc = useLocation();
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-4xl">🧭</p>
      <h1 className="mt-3 text-lg font-extrabold text-[#0f1111]">That admin page does not exist</h1>
      <p className="mt-1 text-[12.5px] text-[#565959]">
        <span className="font-mono">{loc.pathname}</span> is not a real section.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link to="/admin" className="rounded-xl bg-[#f08804] px-4 py-2 text-[12px] font-bold text-white">Back to Dashboard</Link>
        <Link to="/admin/products" className="rounded-xl bg-[#edfdff] px-4 py-2 text-[12px] font-bold text-[#37475a]">Products</Link>
        <Link to="/admin/content" className="rounded-xl bg-[#edfdff] px-4 py-2 text-[12px] font-bold text-[#37475a]">Homepage &amp; Vouchers</Link>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  /* Sidebar revenue mini-chart + Orders badge (admin only; support never
     sees revenue). Same endpoint the Overview page uses. */
  const { data: ov } = useFetch<any>(user?.role === 'admin' ? '/api/admin/overview' : null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const loc = useLocation();
  React.useEffect(() => {
    if (user?.role === 'support' && loc.pathname !== '/admin/support') window.location.replace('/admin/support');
  }, [user?.role, loc.pathname]);

  /* Support staff see only Support Center; admin sees every section. */
  const isSupport = user?.role === 'support';
  const nav = isSupport ? [
    { to: '/admin/support', icon: Headset, label: lang === 'bn' ? 'সাপোর্ট সেন্টার' : 'Support Center' }
  ] : [
    { to: '/admin', end: true, icon: Home, label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard' },
    { to: '/admin/users', icon: Users, label: 'User & Reseller Management' },
    { to: '/admin/catalog', icon: Package, label: 'Product Moderation' },
    { to: '/admin/courier', icon: Store, label: 'Courier Dispatch' },
    { to: '/admin/disputes', icon: ShieldCheck, label: 'Disputes & Refunds' },
    { to: '/admin/payouts', icon: HandCoins, label: 'Payout Reconciliation' },
    { to: '/admin/promotions', icon: Gift, label: 'Promotions & Coupons' },
    { to: '/admin/settings', icon: Settings, label: 'Settings & Audit Logs' },
    { to: '/admin/orders', icon: Store, label: t('a.orders'), badge: ov?.revenue?.total_orders },
    { to: '/admin/products', icon: Package, label: t('a.products') },
    { to: '/admin/customers', icon: Users, label: t('a.customers') },
    { to: '/admin/support', icon: Headset, label: lang === 'bn' ? 'সাপোর্ট সেন্টার' : 'Support Center' },
    { to: '/admin/book-requests', icon: BookOpen, label: t('a.bookRequests') },
    { to: '/admin/cashback', icon: HandCoins, label: t('a.cashback') },
    { to: '/admin/content', icon: LayoutGrid, label: t('a.contentBannersVouchers') },
    /* USA Affiliate is owner-only (Huzaif): other admins never see it */
    ...(isOwnerUser(user) ? [{ to: '/admin/usa', icon: MousePointerClick, label: 'USA Affiliate' }] : [])
  ];

  /* Admin dashboard reference 16979: dark navy labelled sidebar,
     green active item, version pinned at the bottom. */
  const rail = (
    <div className="flex h-full flex-col">
      <p className="px-3 pb-2 pt-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/40">Core Operations</p>
      <nav className="space-y-1">
        {nav.map(({ to, end, icon: Icon, label, badge }: any) => (
          <NavLink key={to} to={to} end={end} title={label}
            className={({ isActive }) => `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-bold transition ${
              isActive ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}>
            <Icon size={16} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {badge != null && <span className="text-[11px] font-semibold text-white/50">{badge}</span>}
          </NavLink>
        ))}
      </nav>
      <p className="mt-auto px-3 pt-6 text-[10.5px] font-semibold text-white/40">v1.0 Admin Console</p>
    </div>
  );
  const sidebar = (
    <div className="flex h-full flex-col">
      <nav className="space-y-0.5">
        {nav.map(({ to, end, icon: Icon, label, badge }: any) => (
          <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
            className={({ isActive }) => `flex items-center gap-2.5 rounded-[9px] px-3 py-2 text-[12.5px] transition ${
              isActive ? 'bg-[#fff4e0] font-bold text-[#b45309]' : 'font-medium text-[#5b6478] hover:bg-[#f4f5f9] hover:text-[#232f3e]'
            }`}>
            <Icon size={15} className="shrink-0" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {badge != null && <span className="text-[11px] font-semibold text-[#8a93a6]">{badge}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto pt-8">
        <div className="flex items-center gap-2.5 border-t border-[#eef0f5] pt-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#232f3e] text-[13px] font-extrabold text-white">
            {user?.full_name?.charAt(0).toUpperCase() || 'R'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-bold text-[#232f3e]">{user?.full_name || 'Admin'}</span>
            <span className="block text-[10.5px] text-[#8a93a6]">{lang === 'bn' ? 'স্টোর অ্যাডমিন' : 'Store Admin'}</span>
          </span>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-[#a4abc0]">
          <Bell size={11} className="mt-0.5 shrink-0" />
          {lang === 'bn' ? 'সব সংবেদনশীল অ্যাকশন অডিট লগে রেকর্ড হয়।' : 'All sensitive actions are recorded in audit logs.'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#f4f5f9] text-[#232f3e]">
      {/* slim white top bar (reference panel has no dark header) */}
      <header className="sticky top-0 z-40 border-b border-[#e8eaf2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-3 px-3 sm:px-5">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 text-[#5b6478] hover:bg-[#f4f5f9] lg:hidden" aria-label={t('nav.menu')}><Menu size={19} /></button>
          <Logo size="sm" />
          <span className="hidden text-[13px] font-bold text-[#232f3e] min-[900px]:block">{isSupport ? 'Support Centre' : 'Seller Central'}</span>
          <form className="ml-auto hidden w-full max-w-[300px] items-center gap-2 rounded-full bg-[#f4f5f9] px-3.5 py-2 sm:flex"
            onSubmit={e => { e.preventDefault(); navigate(`/admin/products?q=${encodeURIComponent(query)}`); }}>
            <Search size={15} className="shrink-0 text-[#8a93a6]" />
            <input value={query} onChange={e => setQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'খুঁজুন' : 'Search'}
              className="w-full bg-transparent text-[12.5px] text-[#232f3e] outline-none placeholder:text-[#a4abc0]" />
          </form>
          <div className="ml-auto flex items-center gap-2 text-[12px] sm:ml-0">
            <AdminBell />
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#232f3e] text-[12px] font-extrabold text-white">
              {user?.full_name?.charAt(0).toUpperCase() || 'R'}
            </span>
            <Link to="/" className="shrink-0 whitespace-nowrap rounded-lg bg-[#f4f5f9] px-2.5 py-1.5 font-bold text-[#232f3e] hover:bg-[#eceef5]"><span className="hidden sm:inline">{lang === 'bn' ? 'সাইটে দেখুন' : 'View site'} </span>→</Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px]">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[232px] shrink-0 overflow-y-auto bg-[#0f2233] px-3 py-4 lg:block">
          {rail}
        </aside>

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-[#232f3e]/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-[80%] max-w-xs overflow-y-auto bg-white p-4">
              <div className="mb-4 flex items-center justify-between">
                <Logo size="sm" />
                <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-[#5b6478] hover:bg-[#f4f5f9]"><X size={18} /></button>
              </div>
              {sidebar}
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1 p-3 pb-20 sm:p-5 lg:p-6 lg:pb-6" key={loc.pathname}>
          <Routes>
            <Route index element={isSupport ? <Navigate to="/admin/support" replace /> : <Overview />} />
            <Route path="support" element={<SupportCenter />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="catalog" element={<AdminCatalog />} />
            <Route path="courier" element={<AdminCourier />} />
            <Route path="disputes" element={<AdminDisputes />} />
            <Route path="payouts" element={<AdminPayouts />} />
            <Route path="promotions" element={<AdminPromotions />} />
            <Route path="orders" element={<Orders />} />
            <Route path="book-requests" element={<BookRequests />} />
            <Route path="cashback" element={<Cashback />} />
            <Route path="customers" element={<Customers />} />
            {/* Products and Categories & Suppliers are two tabs of one screen */}
            <Route path="products" element={<Products />} />
            <Route path="usa" element={<UsaAffiliate />} />
            <Route path="categories" element={<Categories />} />
            <Route path="content" element={<Content />} />
            {/* Deep links into the Homepage Sections / Banners / Vouchers tabs */}
            <Route path="homepage" element={<Content initialTab="sections" />} />
            <Route path="banners" element={<Content initialTab="banners" />} />
            <Route path="vouchers" element={<Content initialTab="vouchers" />} />
            <Route path="settings" element={<AdminSettingsAudit />} />

            {/* Sections that were merged into tabs still work as URLs, so old
                bookmarks and links land on the right tab instead of an error. */}
            <Route path="withdrawals" element={<Navigate to="/admin/cashback" replace />} />
            <Route path="reports" element={<Navigate to="/admin/cashback" replace />} />
            <Route path="logs" element={<Navigate to="/admin/settings" replace />} />
            <Route path="*" element={<AdminNotFound />} />
          </Routes>
        </main>
      </div>
      {!isSupport && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e2e8f0] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Admin menu">
          <div className="grid grid-cols-5">
            {[
              { to: '/admin', end: true, icon: LayoutGrid, label: 'Overview' },
              { to: '/admin/users', icon: Users, label: 'Users' },
              { to: '/admin/catalog', icon: Package, label: 'Products' },
              { to: '/admin/payouts', icon: HandCoins, label: 'Payouts' },
              { to: '/admin/settings', icon: Settings, label: 'Settings' },
            ].map(({ to, end, icon: Icon, label }: any) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold ${isActive ? 'text-[#059669]' : 'text-[#64748b]'}`}>
                <Icon size={20} />{label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
