import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell, ChevronDown, Heart, LayoutGrid, LogOut, Menu, Search, User, X
} from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useWishlist } from '../lib/store';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { CategoryIcon, Logo } from './ui';

interface Sug { type: string; label: string; label_bn: string; slug: string; image?: string; price?: number; product_type?: string }

/* Header — SaaS Apple style (reference 16809_0_payc screen 1):
   locale strip, white glass bar, Login outline + Join Free maroon.
   Search/account/wishlist behaviour kept; no cart (reseller network). */
export default function Header() {
  const { t, pick, lang, setLang } = useLang();
  const bn = lang === 'bn';
  const { user, logout } = useAuth();
  const wish = useWishlist();
  const site = useSite();
  const nav = useNavigate();

  const [q, setQ] = useState('');
  const [sugs, setSugs] = useState<Sug[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const debounce = useRef<any>(null);

  useEffect(() => {
    if (!mobileMenu) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileMenu]);

  useEffect(() => {
    if (!q.trim()) { setSugs([]); return; }
    clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      try {
        const r = await api.get<{ suggestions: Sug[] }>(`/api/search?q=${encodeURIComponent(q)}`);
        setSugs(r.suggestions.filter(s => s.product_type !== 'affiliate').slice(0, 8));
      } catch { setSugs([]); }
    }, 220);
    return () => clearTimeout(debounce.current);
  }, [q]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const submitSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const value = q.trim();
    if (!value) return;
    setSearchOpen(false);
    nav(`/search?q=${encodeURIComponent(value)}`);
  };

  const searchBar = (
    <div ref={searchRef} className="relative w-full">
      <form onSubmit={submitSearch} role="search" className="relative">
        <Search size={17} strokeWidth={2.4} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={e => { setQ(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          placeholder={t('nav.searchPlaceholder')} aria-label={t('nav.searchPlaceholder')}
          className="h-11 w-full rounded-full border border-transparent bg-[#f5f5f7] pl-10 pr-[96px] text-sm font-medium text-slate-900 placeholder:text-slate-400 transition focus:border-[#ffc9a8] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#f96302]/10" />
        {q && (
          <button type="button" onClick={() => { setQ(''); setSugs([]); }} aria-label={t('c.close')}
            className="absolute right-[88px] top-1/2 z-10 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100"><X size={14} /></button>
        )}
        <button type="submit" className="saas-btn absolute right-1 top-1/2 flex h-9 -translate-y-1/2 items-center gap-1 rounded-full bg-[#f96302] px-3.5 text-[12px] font-extrabold text-white transition hover:bg-[#d94f00]">
          <Search size={14} strokeWidth={2.6} />{t('c.search')}
        </button>
      </form>
      {searchOpen && q.trim() && sugs.length > 0 && (
        <div className="dz-drop absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lift">
          <ul className="max-h-96 overflow-y-auto py-1">
            {sugs.map((s, i) => (
              <li key={i}>
                <Link to={s.type === 'product' ? `/product/${s.slug}` : `/category/${s.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 hover:bg-[#fff4ec]">
                  {s.image
                    ? <img src={s.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" loading="lazy" />
                    : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><LayoutGrid size={15} /></span>}
                  <span className="line-2 flex-1 text-[13px] font-medium text-slate-700">{pick(s, 'label')}</span>
                  {s.price != null && <span className="shrink-0 text-[12px] font-extrabold text-[#f96302]">৳{Number(s.price).toLocaleString('en-IN')}</span>}
                </Link>
              </li>
            ))}
            <li>
              <button onClick={() => submitSearch()} className="w-full px-4 py-2.5 text-left text-[13px] font-bold text-[#f96302] hover:bg-[#fff4ec]">
                {t('c.search')} “{q}” →
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );

  const navLinks = [
    { to: '/', label: bn ? 'হোম' : 'Home' },
    { to: '/reseller', label: bn ? 'Shop Directory' : 'Shop Directory' },
    { to: '/products', label: bn ? 'সব পণ্য' : 'All Products' },
    { to: '/cashback', label: bn ? 'ক্যাশব্যাক' : 'Cashback' },
    { to: '/vouchers', label: bn ? 'ভাউচার' : 'Vouchers' },
    { to: '/usa', label: 'Ribhly (USA)' },
  ];

  return (
    <>
      <header className="saas-glass sticky top-0 z-40 border-b border-[#e3e8ef] text-[#0b1e3a]">
        <div className="border-b border-[#e8edf3] bg-[#fdfafa]">
          <div className="container-app flex h-8 items-center justify-end gap-3 text-[11px] font-semibold text-[#5b6b7f] sm:justify-between">
            <span className="hidden sm:block">RibhLife — Profit in Every Step</span>
            <span className="flex items-center gap-2.5">
              <span aria-hidden>🇧🇩</span><span>Bangladesh</span>
              <span aria-hidden className="text-[#d8cfcf]">|</span><span>BDT ৳</span>
              <span aria-hidden className="text-[#d8cfcf]">|</span>
              <button onClick={() => setLang(bn ? 'en' : 'bn')} aria-label={t('nav.language')}
                className="font-bold text-[#33475f] transition hover:text-[#f96302]">বাংলা / EN</button>
            </span>
          </div>
        </div>
        <div className="container-app flex h-16 items-center gap-2 sm:gap-4">
          <button onClick={() => setMobileMenu(true)} aria-label={bn ? 'মেনু' : 'Menu'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#0b1e3a] transition hover:bg-[#fff4ec] lg:hidden">
            <Menu size={22} strokeWidth={2.4} />
          </button>
          <Logo />
          <div className="hidden flex-1 md:block">{searchBar}</div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <div className="relative hidden shrink-0 min-[560px]:block" ref={accountRef}>
              <button onClick={() => setAccountOpen(o => !o)} aria-label={t('nav.account')} aria-expanded={accountOpen}
                className="flex items-center gap-1.5 rounded-full px-2 py-2 text-[#0b1e3a] transition hover:bg-[#fff4ec]">
                <User size={20} />
                <span className="hidden text-[12px] font-bold sm:block">{user ? user.full_name.split(' ')[0] : t('nav.login')}</span>
                <ChevronDown size={13} className={`hidden transition sm:block ${accountOpen ? 'rotate-180' : ''}`} />
              </button>
              {accountOpen && (
                <div className="dz-drop absolute right-0 top-[calc(100%+8px)] z-[60] w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 text-slate-700 shadow-lift">
                  {user ? (
                    <>
                      <div className="border-b border-slate-100 px-4 py-2.5">
                        <p className="text-[13px] font-bold text-slate-800">{user.full_name}</p>
                        <p className="truncate text-[11px] text-slate-400">{user.email}</p>
                      </div>
                      <Link to="/dashboard" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fff4ec]">{t('nav.dashboard')}</Link>
                      <Link to="/dashboard/wallet" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fff4ec]">{t('dash.wallet')}</Link>
                      <Link to="/reseller" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fff4ec]">{bn ? 'Reseller Portal' : 'Reseller Portal'}</Link>
                      {['admin', 'support'].includes(user.role) && (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="block bg-orange-50 px-4 py-2 text-[13px] font-bold text-[#f96302] hover:bg-orange-100">{t('nav.admin')} →</Link>
                      )}
                      <button onClick={() => { logout(); setAccountOpen(false); }}
                        className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50">
                        <LogOut size={14} /> {t('nav.logout')}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-bold text-[#0b1e3a] hover:bg-[#fff4ec]">{t('nav.login')}</Link>
                      <Link to="/register" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fff4ec]">{t('nav.register')}</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            <Link to="/wishlist" aria-label={t('nav.wishlist')}
              className="relative hidden h-10 w-10 shrink-0 place-items-center rounded-full text-[#0b1e3a] transition hover:bg-[#fff4ec] min-[560px]:grid">
              <Heart size={20} />
              {wish.ids.length > 0 && <span className="dz-badge absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#f96302] px-1 text-[9px] font-bold text-white">{wish.ids.length}</span>}
            </Link>
            <Link to={user ? '/dashboard/notifications' : '/login'} aria-label={bn ? 'নোটিফিকেশন' : 'Notifications'}
              className="relative hidden h-10 w-10 shrink-0 place-items-center rounded-full text-[#0b1e3a] transition hover:bg-[#fff4ec] min-[560px]:grid">
              <Bell size={20} />
            </Link>
            {!user && (
              <Link to="/login"
                className="saas-btn ml-1 shrink-0 rounded-[9px] border border-[#ffc9a8] bg-white px-2.5 py-2 text-[12px] font-extrabold text-[#0b1e3a] hover:border-[#f96302] hover:text-[#f96302] sm:px-4 sm:py-2.5 sm:text-[13px]">
                Login
              </Link>
            )}
            <Link to={user ? '/reseller' : '/register'}
              className="saas-btn ml-1 shrink-0 rounded-[9px] bg-[#f96302] px-2.5 py-2 text-[12px] font-extrabold text-white hover:bg-[#d94f00] sm:px-4 sm:py-2.5 sm:text-[13px]">
              {user ? 'Reseller Portal' : 'Get started'}
            </Link>
          </div>
        </div>
        <div className="container-app pb-3 md:hidden">{searchBar}</div>
        <nav className="hidden border-t border-[#e8edf3] bg-white/70 lg:block" aria-label="Primary">
          <div className="container-app flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navLinks.map(l => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap border-b-[3px] px-3.5 py-2.5 text-[13px] font-bold transition ${
                    isActive ? 'border-[#f96302] text-[#f96302]' : 'border-transparent text-[#33475f] hover:text-[#f96302]'}`}>
                {l.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      {mobileMenu && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={bn ? 'মেনু' : 'Menu'}>
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileMenu(false)} />
          <div className="dz-drawer absolute inset-y-0 left-0 flex w-[84%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="relative shrink-0 bg-[#fff4ec] px-5 pb-5 pt-6 text-[#0b1e3a]">
              <button onClick={() => setMobileMenu(false)} aria-label={t('c.close')}
                className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white transition hover:bg-[#ffe8d9]"><X size={18} /></button>
              <Logo />
              <p className="mt-3 text-[13px] font-semibold text-[#5b6b7f]">
                {user ? user.full_name : (bn ? 'Profit in Every Step' : 'Profit in Every Step')}
              </p>
              <Link to={user ? '/dashboard' : '/login'} onClick={() => setMobileMenu(false)}
                className="mt-1 inline-block text-[13px] font-bold text-[#f96302]">
                {user ? t('nav.dashboard') : t('nav.login')}
              </Link>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pb-6">
              <nav className="px-2 pt-2" aria-label={bn ? 'মেনু' : 'Menu'}>
                {navLinks.map(l => (
                  <Link key={l.to} to={l.to} onClick={() => setMobileMenu(false)}
                    className="flex items-center rounded-lg px-3 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-[#fff4ec]">
                    {l.label}
                  </Link>
                ))}
                <Link to="/referral" onClick={() => setMobileMenu(false)}
                  className="flex items-center rounded-lg px-3 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-[#fff4ec]">
                  {bn ? 'রেফার করে আয়' : 'Refer & Earn'}
                </Link>
                <Link to="/help" onClick={() => setMobileMenu(false)}
                  className="flex items-center rounded-lg px-3 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-[#fff4ec]">
                  {bn ? 'সাহায্য' : 'Help'}
                </Link>
              </nav>
              {(site?.categories || []).length > 0 && (
                <>
                  <div className="mx-5 my-3 border-t border-slate-100" />
                  <p className="px-5 pb-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400">{t('nav.categories')}</p>
                  <nav className="px-2" aria-label={t('nav.categories')}>
                    {(site?.categories || []).map(c => (
                      <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setMobileMenu(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-semibold text-slate-700 transition hover:bg-[#fff4ec]">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#fff4ec] text-[#f96302]"><CategoryIcon slug={c.slug} size={17} /></span>
                        <span className="min-w-0 flex-1 truncate">{pick(c, 'name')}</span>
                      </Link>
                    ))}
                  </nav>
                </>
              )}
              <div className="mx-5 my-3 border-t border-slate-100" />
              <div className="px-2">
                <button onClick={() => setLang(bn ? 'en' : 'bn')}
                  className="flex w-full items-center rounded-lg px-3 py-3 text-left text-[15px] font-semibold text-slate-800 transition hover:bg-[#fff4ec]">
                  {bn ? 'English' : 'বাংলা'}
                </button>
                {user && (
                  <button onClick={() => { logout(); setMobileMenu(false); }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[15px] font-semibold text-slate-800 transition hover:bg-red-50">
                    <LogOut size={19} className="text-red-500" /> {t('nav.logout')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
