import React, { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  ArrowRightLeft, BadgeDollarSign, Bell, BookOpen, ChartNoAxesColumn, ClipboardCheck, ExternalLink,
  Gift, HandCoins, Headset, Home, LayoutGrid, Menu, MousePointerClick, Package,
  ScrollText, Settings, ShieldCheck, Store, Tags, Users, X
} from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth, isOwnerUser } from '../../lib/store';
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
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  React.useEffect(() => {
    if (user?.role === 'support' && loc.pathname !== '/admin/support') window.location.replace('/admin/support');
  }, [user?.role, loc.pathname]);

  /* Support staff see only Support Center; admin sees every section. */
  const isSupport = user?.role === 'support';
  const nav = isSupport ? [
    { to: '/admin/support', icon: Headset, label: lang === 'bn' ? 'সাপোর্ট সেন্টার' : 'Support Center' }
  ] : [
    { to: '/admin', end: true, icon: Home, label: t('a.dashboard') },
    { to: '/admin/support', icon: Headset, label: lang === 'bn' ? 'সাপোর্ট সেন্টার' : 'Support Center' },
    { to: '/admin/products', icon: Package, label: t('a.products') },
    /* USA Affiliate is owner-only (Huzaif): other admins never see it */
    ...(isOwnerUser(user) ? [{ to: '/admin/usa', icon: MousePointerClick, label: 'USA Affiliate' }] : []),
    { to: '/admin/orders', icon: Store, label: t('a.orders') },
    { to: '/admin/book-requests', icon: BookOpen, label: t('a.bookRequests') },
    { to: '/admin/customers', icon: Users, label: t('a.customers') },
    { to: '/admin/cashback', icon: HandCoins, label: t('a.cashback') },
    { to: '/admin/content', icon: LayoutGrid, label: t('a.contentBannersVouchers') },
    { to: '/admin/settings', icon: Settings, label: t('a.settings') }
  ];

  const sidebar = (
    <nav className="space-y-0.5">
      {nav.map(({ to, end, icon: Icon, label }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
          className={({ isActive }) => `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition ${
            isActive ? 'bg-[#f08804] text-white shadow-[0_10px_24px_-12px_rgba(249,99,2,.9)]' : 'text-white/70 hover:bg-white/10 hover:text-white'
          }`}>
          <Icon size={15} className="shrink-0" /> <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1440px] bg-[#eaeded] text-[#0f1111]">
      {/* top bar */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#0f1111] via-[#232f3e] to-[#007185] text-white shadow-[0_12px_32px_-20px_rgba(33,17,51,.7)]">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-3 px-3 sm:px-5">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden" aria-label={t('nav.menu')}><Menu size={19} /></button>
          <Logo size="sm" light />
          <span className="hidden rounded-md bg-[#f08804]/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#febd69] sm:block">{isSupport ? 'Support' : 'Admin'}</span>
          <div className="ml-auto flex items-center gap-2 text-[12px]">
            <span className="hidden items-center gap-1.5 text-white/70 sm:flex"><ShieldCheck size={13} className="text-[#febd69]" /> {user?.email}</span>
            <AdminBell />
            <Link to="/" className="shrink-0 whitespace-nowrap rounded-lg bg-white/10 px-2.5 py-1.5 font-bold hover:bg-white/20"><span className="hidden sm:inline">{lang === 'bn' ? 'সাইটে দেখুন' : 'View site'} </span>→</Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] justify-center">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 overflow-y-auto bg-gradient-to-b from-[#0f1111] via-[#131921] to-[#232f3e] p-4 lg:block">
          {sidebar}
          <div className="mt-4 rounded-xl bg-white/5 p-3 text-[10px] leading-relaxed text-white/50 ring-1 ring-white/10">
            <Bell size={12} className="mb-1" />
            {lang === 'bn' ? 'সব সংবেদনশীল অ্যাকশন অডিট লগে রেকর্ড হয়।' : 'All sensitive actions are recorded in audit logs.'}
          </div>
        </aside>

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-[#0f1111]/60" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-[80%] max-w-xs overflow-y-auto bg-gradient-to-b from-[#0f1111] via-[#131921] to-[#232f3e] p-4">
              <div className="mb-4 flex items-center justify-between">
                <Logo size="sm" light />
                <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-white hover:bg-white/10"><X size={18} /></button>
              </div>
              {sidebar}
            </div>
          </div>
        )}

        <main className="mx-auto min-w-0 w-full max-w-[1180px] flex-1 p-3 sm:p-6 lg:p-8" key={loc.pathname}>
          <Routes>
            <Route index element={isSupport ? <Navigate to="/admin/support" replace /> : <Overview />} />
            <Route path="support" element={<SupportCenter />} />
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
            <Route path="settings" element={<SettingsPage />} />

            {/* Sections that were merged into tabs still work as URLs, so old
                bookmarks and links land on the right tab instead of an error. */}
            <Route path="withdrawals" element={<Navigate to="/admin/cashback" replace />} />
            <Route path="reports" element={<Navigate to="/admin/cashback" replace />} />
            <Route path="logs" element={<Navigate to="/admin/settings" replace />} />
            <Route path="*" element={<AdminNotFound />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
