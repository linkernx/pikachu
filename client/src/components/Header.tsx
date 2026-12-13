import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell, ChevronDown, Clock, Flame, Heart, LayoutGrid, LogOut, Menu, Search, ShoppingCart, TrendingUp, User, Wallet, X
} from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useCart, useWishlist } from '../lib/store';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { Logo, TypeBadge } from './ui';

interface Sug { type: string; label: string; label_bn: string; slug: string; product_type?: string; image?: string; price?: number }

export default function Header() {
  const { t, pick, lang, setLang } = useLang();
  const { user, logout } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const site = useSite();
  const nav = useNavigate();

  const [q, setQ] = useState('');
  const [sugs, setSugs] = useState<Sug[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [activeSug, setActiveSug] = useState(-1);
  const [recent, setRecent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('lnx_recent_search') || '[]'); } catch { return []; } });
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const debounce = useRef<any>(null);

  /* search suggestions with debounce */
  useEffect(() => {
    if (!q.trim()) { setSugs([]); return; }
    clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      try {
        const r = await api.get<{ suggestions: Sug[] }>(`/api/search?q=${encodeURIComponent(q)}`);
        setSugs(r.suggestions.slice(0, 8)); setActiveSug(-1);
      } catch { setSugs([]); }
    }, 220);
    return () => clearTimeout(debounce.current);
  }, [q]);

  /* click-outside closes menus — prevents search overlay conflicts */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const submitSearch = (e?: React.FormEvent, term?: string) => {
    e?.preventDefault();
    const value = (term ?? q).trim();
    if (!value) return;
    setRecent(prev => {
      const next = [value, ...prev.filter(r => r.toLowerCase() !== value.toLowerCase())].slice(0, 6);
      try { localStorage.setItem('lnx_recent_search', JSON.stringify(next)); } catch {}
      return next;
    });
    setSearchOpen(false);
    nav(`/search?q=${encodeURIComponent(value)}`);
  };
  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!sugs.length) return;
      setActiveSug(i => e.key === 'ArrowDown' ? Math.min(sugs.length - 1, i + 1) : Math.max(-1, i - 1));
    } else if (e.key === 'Enter' && activeSug >= 0 && sugs[activeSug]) {
      e.preventDefault();
      const s = sugs[activeSug];
      setSearchOpen(false);
      nav(s.type === 'product' ? `/product/${s.slug}` : `/category/${s.slug}`);
    } else if (e.key === 'Escape') setSearchOpen(false);
  };
  const highlight = (label: string) => {
    const i = label.toLowerCase().indexOf(q.trim().toLowerCase());
    if (!q.trim() || i < 0) return label;
    return <>{label.slice(0, i)}<mark className="bg-amber-100 text-inherit">{label.slice(i, i + q.trim().length)}</mark>{label.slice(i + q.trim().length)}</>;
  };

  const searchBar = (
    <div ref={searchRef} className="relative w-full">
      <form onSubmit={submitSearch} role="search" className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={e => { setQ(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          onKeyDown={onSearchKey}
          role="combobox" aria-expanded={searchOpen} aria-controls="search-suggestions"
          placeholder={t('nav.searchPlaceholder')}
          aria-label={t('nav.searchPlaceholder')}
          className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-[#0a5a3c] focus:outline-none focus:ring-2 focus:ring-emerald-100"
        />
        {q && (
          <button type="button" onClick={() => { setQ(''); setSugs([]); }} className="absolute right-9 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100" aria-label={t('c.close')}>
            <X size={14} />
          </button>
        )}
        <button type="submit" aria-label={t('c.search')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-[#0a5a3c]">
          <Search size={16} />
        </button>
      </form>
      {searchOpen && (
        <div id="search-suggestions" role="listbox" className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-xl border border-slate-100 bg-white shadow-lift dz-drop">
          {!q.trim() ? (
            <div className="py-2">
              {recent.length > 0 && (
                <>
                  <p className="flex items-center gap-1.5 px-4 pb-1 pt-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-400"><Clock size={12} /> {lang === 'bn' ? 'সাম্প্রতিক সার্চ' : 'Recent searches'}</p>
                  {recent.map(r => (
                    <button key={r} onClick={() => submitSearch(undefined, r)} className="flex w-full items-center gap-2 px-4 py-2 text-left text-[13px] font-medium text-slate-700 hover:bg-slate-50">
                      <Search size={13} className="text-slate-300" /> {r}
                    </button>
                  ))}
                </>
              )}
              <p className="flex items-center gap-1.5 px-4 pb-1.5 pt-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-400"><TrendingUp size={12} /> {lang === 'bn' ? 'জনপ্রিয় ক্যাটাগরি' : 'Trending categories'}</p>
              <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                {(site?.categories || []).slice(0, 8).map(c => (
                  <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setSearchOpen(false)} className="rounded-full border border-slate-200 px-2.5 py-1 text-[12px] font-semibold text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800">
                    {c.icon} {pick(c, 'name')}
                  </Link>
                ))}
              </div>
            </div>
          ) : sugs.length === 0 ? (
            <div className="space-y-2 px-4 py-3" aria-busy="true">
              {[0, 1, 2].map(i => <div key={i} className="flex items-center gap-3"><div className="skeleton h-10 w-10 rounded-lg" /><div className="skeleton h-3 flex-1 rounded" /></div>)}
            </div>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1">
              {sugs.map((s, i) => (
                <li key={i} role="option" aria-selected={i === activeSug}>
                  {s.type === 'product' ? (
                    <Link to={`/product/${s.slug}`} onClick={() => setSearchOpen(false)} onMouseEnter={() => setActiveSug(i)}
                      className={`flex items-center gap-3 px-3 py-2 ${i === activeSug ? 'bg-brand-50' : 'hover:bg-slate-50'}`}>
                      {s.image
                        ? <img src={s.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" loading="lazy" />
                        : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><Search size={15} /></span>}
                      <span className="line-2 flex-1 text-[13px] font-medium text-slate-700">{highlight(pick(s, 'label'))}</span>
                      {s.price != null && <span className="shrink-0 text-[12px] font-extrabold text-forest-900">৳{Number(s.price).toLocaleString('en-IN')}</span>}
                      {s.product_type && <TypeBadge type={s.product_type} />}
                    </Link>
                  ) : (
                    <Link to={`/category/${s.slug}`} onClick={() => setSearchOpen(false)} onMouseEnter={() => setActiveSug(i)}
                      className={`flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-slate-700 ${i === activeSug ? 'bg-brand-50' : 'hover:bg-slate-50'}`}>
                      <LayoutGrid size={13} className="text-brand-600" /> {highlight(pick(s, 'label'))}
                      <span className="text-[11px] text-slate-400">{lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}</span>
                    </Link>
                  )}
                </li>
              ))}
              <li>
                <button onClick={() => submitSearch()} className="w-full px-4 py-2.5 text-left text-[13px] font-bold text-brand-700 hover:bg-brand-50">
                  {t('c.search')} “{q}” →
                </button>
              </li>
            </ul>
          )}
        </div>
      )}
    </div>
  );

  const navLinks = [
    { to: '/', label: lang === 'bn' ? 'হোম' : 'Home' },
    { to: '/store', label: lang === 'bn' ? 'আমাদের স্টোর' : 'Our Store' },
    { to: '/partner-deals', label: lang === 'bn' ? 'অ্যাফিলিয়েট ডিল' : 'Affiliate Deals' },
    { to: '/books', label: lang === 'bn' ? 'বই' : 'Books' },
    { to: '/cashback', label: lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback' },
    { to: '/about', label: lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About' },
    { to: '/help', label: lang === 'bn' ? 'সাহায্য' : 'Help' }
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
        <div className="container-app flex h-16 items-center gap-2 sm:gap-4">
          <button className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:block lg:hidden" onClick={() => setMobileMenu(true)} aria-label={t('nav.menu')}>
            <Menu size={20} />
          </button>
          <Logo />
          <div className="hidden flex-1 md:block">{searchBar}</div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            {/* Language toggle (moved here from the removed top strip):
                one compact button showing the *other* language, so the
                header row still fits on a narrow phone. Delivery charges
                are shown at checkout, not in the header. */}
            <Link to={user ? '/dashboard/notifications' : '/login'} aria-label={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-md transition hover:brightness-110">
              <Bell size={17} />
            </Link>
            <Link to={user ? '/dashboard/wallet' : '/login'}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#0a7a4d] to-[#07402c] px-2.5 py-1.5 text-white shadow-md ring-1 ring-[#c9a24b]/50 transition hover:brightness-110">
              <Wallet size={16} className="text-[#e7cf8a]" />
              <span className="leading-none">
                <b className="block text-[11.5px] font-extrabold">{user ? `৳ ${Number(user.wallet?.available || 0).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : (lang === 'bn' ? 'ওয়ালেট' : 'Wallet')}</b>
                <span className="mt-0.5 block text-[8.5px] font-bold text-emerald-50/80">{lang === 'bn' ? 'ওয়ালেট' : 'Wallet'}</span>
              </span>
            </Link>
            <button
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="hidden shrink-0 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 min-[560px]:block"
              aria-label={t('nav.language')}
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <div className="relative hidden min-[560px]:block" ref={accountRef}>
              <button
                onClick={() => setAccountOpen(o => !o)}
                className="flex items-center gap-1.5 rounded-xl px-2 py-2 text-slate-600 hover:bg-slate-100"
                aria-label={t('nav.account')}
                aria-expanded={accountOpen}
              >
                <User size={20} />
                <span className="hidden text-[12px] font-bold sm:block">{user ? user.full_name.split(' ')[0] : t('nav.login')}</span>
                <ChevronDown size={13} className={`hidden transition sm:block ${accountOpen ? 'rotate-180' : ''}`} />
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-[60] w-56 overflow-hidden rounded-xl border border-slate-100 bg-white py-1.5 shadow-lift dz-drop">
                  {user ? (
                    <>
                      <div className="border-b border-slate-100 px-4 py-2.5">
                        <p className="text-[13px] font-bold text-slate-800">{user.full_name}</p>
                        <p className="truncate text-[11px] text-slate-400">{user.email}</p>
                      </div>
                      <Link to="/dashboard" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">{t('nav.dashboard')}</Link>
                      <Link to="/dashboard/wallet" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">{t('dash.wallet')}</Link>
                      {user.role === 'admin' && (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="block bg-forest-50 px-4 py-2 text-[13px] font-bold text-forest-800 hover:bg-forest-100">{t('nav.admin')} →</Link>
                      )}
                      <button onClick={() => { logout(); setAccountOpen(false); }} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50">
                        <LogOut size={14} /> {t('nav.logout')}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-bold text-forest-900 hover:bg-slate-50">{t('nav.login')}</Link>
                      <Link to="/register" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium text-slate-700 hover:bg-slate-50">{t('nav.register')}</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            <Link to="/wishlist" className="relative hidden rounded-full bg-gradient-to-br from-amber-400 to-amber-600 p-2 text-white shadow-md transition hover:brightness-110 min-[560px]:block" aria-label={t('nav.wishlist')}>
              <Heart size={20} />
              {wish.ids.length > 0 && <span key={wish.ids.length} className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full dz-badge bg-red-500 px-1 text-[9px] font-bold text-white">{wish.ids.length}</span>}
            </Link>
            <Link to="/cart" data-cart-target className="relative rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 p-2 text-white shadow-md transition hover:brightness-110" aria-label={t('nav.cart')}>
              <ShoppingCart size={20} />
              {cart.count > 0 && <span key={cart.count} className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full dz-badge bg-accent-500 px-1 text-[9px] font-bold text-white">{cart.count}</span>}
            </Link>
          </div>
        </div>
        {/* mobile search row */}
        <div className="container-app pb-2.5 md:hidden">{searchBar}</div>

        {/* desktop category nav */}
        <nav className="hidden border-t border-slate-100 lg:block" aria-label="Primary">
          <div className="container-app flex items-center gap-1">
            <div className="relative" onMouseEnter={() => setCatsOpen(true)} onMouseLeave={() => setCatsOpen(false)}>
              <button
                onClick={() => setCatsOpen(o => !o)}
                className="my-1.5 flex items-center gap-1.5 rounded-xl bg-[#07402c] px-4 py-2 text-[13px] font-bold text-white hover:bg-[#0a5a3c]"
                aria-expanded={catsOpen}
              >
                <LayoutGrid size={15} /> {t('nav.categories')} <ChevronDown size={13} className={catsOpen ? 'rotate-180' : ''} />
              </button>
              {catsOpen && (
                <div className="absolute left-0 top-full z-50 flex w-[720px] max-w-[92vw] overflow-hidden rounded-xl border border-slate-100 bg-white shadow-lift dz-drop">
                  <div className="grid flex-1 grid-cols-3 content-start gap-0.5 p-2">
                    {(site?.categories || []).map(c => (
                      <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setCatsOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-800">
                        <span className="text-base">{c.icon}</span> {pick(c, 'name')}
                      </Link>
                    ))}
                  </div>
                  <div className="w-52 shrink-0 space-y-1 bg-gradient-to-b from-[#07402c] to-[#0d6b47] p-3 text-white">
                    <p className="flex items-center gap-1.5 px-1 pb-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-300"><Flame size={12} /> {lang === 'bn' ? 'আজকের অফার' : "Today's offers"}</p>
                    {[
                      { to: '/products?sort=popular', label: lang === 'bn' ? 'সবচেয়ে জনপ্রিয়' : 'Most popular' },
                      { to: '/products?sort=newest', label: lang === 'bn' ? 'নতুন এসেছে' : 'New arrivals' },
                      { to: '/vouchers', label: t('nav.vouchers') },
                      { to: '/cashback', label: t('nav.cashback') },
                      { to: '/partner-deals', label: t('nav.partner') }
                    ].map(l => (
                      <Link key={l.to} to={l.to} onClick={() => setCatsOpen(false)} className="block rounded-lg px-2.5 py-2 text-[13px] font-semibold text-white/90 hover:bg-white/10 hover:text-white">{l.label} →</Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {navLinks.map(l => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) =>
                `rounded-b-lg border-b-2 px-3 py-2.5 text-[13px] font-semibold transition ${
                  isActive ? 'border-[#a9822e] text-[#0a5a3c]' : 'border-transparent text-slate-600 hover:text-[#0a5a3c]'
                }`}>
                {l.label}
                {l.to === '/partner-deals' && <span className="ml-1 rounded bg-accent-100 px-1 py-0.5 text-[9px] font-extrabold text-accent-700">HOT</span>}
              </NavLink>
            ))}
            <Link to={user ? '/dashboard' : '/register'} className="ml-auto shrink-0 rounded-full bg-gradient-to-r from-[#07402c] to-[#0d6b47] px-5 py-2 text-[13px] font-extrabold text-white shadow-[0_12px_24px_-12px_rgba(7,64,44,.8)] transition hover:brightness-125 active:scale-95">
              {user ? (lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard') : (lang === 'bn' ? 'যোগ দিন' : 'Join Now')} 🎁
            </Link>
          </div>
        </nav>
      </header>

      {/* mobile drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileMenu(false)} />
          <div className="absolute inset-y-0 left-0 w-[84%] max-w-xs overflow-y-auto bg-white p-4 dz-drawer">
            <div className="mb-4 flex items-center justify-between">
              <Logo size="sm" />
              <button onClick={() => setMobileMenu(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={t('c.close')}><X size={18} /></button>
            </div>
            <div className="space-y-0.5">
              {navLinks.map(l => (
                <Link key={l.to} to={l.to} onClick={() => setMobileMenu(false)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-brand-50">{l.label}</Link>
              ))}
            </div>
            <p className="mb-2 mt-5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('nav.categories')}</p>
            <div className="space-y-0.5">
              {(site?.categories || []).map(c => (
                <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setMobileMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-slate-600 hover:bg-slate-50">
                  <span>{c.icon}</span> {pick(c, 'name')}
                </Link>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {!user && <Link to="/login" onClick={() => setMobileMenu(false)} className="rounded-xl border border-slate-200 py-2.5 text-center text-[13px] font-bold text-slate-700">{t('nav.login')}</Link>}
              {!user && <Link to="/register" onClick={() => setMobileMenu(false)} className="rounded-xl bg-forest-900 py-2.5 text-center text-[13px] font-bold text-white">{t('nav.register')}</Link>}
              {user && <Link to="/dashboard" onClick={() => setMobileMenu(false)} className="col-span-2 rounded-xl bg-forest-900 py-2.5 text-center text-[13px] font-bold text-white">{t('nav.dashboard')}</Link>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
