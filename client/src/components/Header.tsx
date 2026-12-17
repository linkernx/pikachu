import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen, ChevronDown, ChevronRight, Clock, Flame, Handshake, Heart, Home, Info, LayoutGrid, LogOut, MapPin, Menu, Minus, Percent, Phone, Plus, Search, Share2, ShoppingBag, ShoppingCart, Snowflake, Sparkles, Store, Ticket, Trash2, TrendingUp, Truck, User, Wallet, X
} from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useCart, useWishlist } from '../lib/store';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { APPLE_EASE } from './motion';
import { CategoryIcon, Logo, TypeBadge } from './ui';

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
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [drawerCatsOpen, setDrawerCatsOpen] = useState(false);
  const [activeSug, setActiveSug] = useState(-1);
  const [recent, setRecent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('lnx_recent_search') || '[]'); } catch { return []; } });
  /* Nav shrink (Apple style): header compacts softly after scrolling. */
  const [scrolled, setScrolled] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', v => setScrolled(v > 24));
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mobileMenu && !cartOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileMenu, cartOpen]);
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
        <Search size={17} strokeWidth={2.4} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[#07402c]" />
        <input
          value={q}
          onChange={e => { setQ(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          onKeyDown={onSearchKey}
          role="combobox" aria-expanded={searchOpen} aria-controls="search-suggestions"
          placeholder={t('nav.searchPlaceholder')}
          aria-label={t('nav.searchPlaceholder')}
          className="h-11 w-full rounded-full border border-slate-200 bg-white pl-10 pr-[92px] text-sm font-medium text-slate-900 shadow-[0_10px_30px_-12px_rgba(4,40,28,.55)] transition placeholder:font-medium placeholder:text-slate-700/80 focus:border-[#c9a24b] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#c9a24b]/50"
        />
        {q && (
          <button type="button" onClick={() => { setQ(''); setSugs([]); }} className="absolute right-[84px] top-1/2 z-10 -translate-y-1/2 rounded-full p-1 text-slate-500 hover:bg-white/70" aria-label={t('c.close')}>
            <X size={14} />
          </button>
        )}
        <button type="submit" aria-label={t('c.search')} className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-full bg-gradient-to-r from-[#0a7a4d] to-[#07402c] px-3.5 py-2 text-[12px] font-extrabold text-white shadow transition hover:brightness-110 active:scale-95">
          <Search size={14} strokeWidth={2.6} />{t('c.search')}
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
                    <CategoryIcon slug={c.slug} size={14} className="text-[#0a5a3c]" /> {pick(c, 'name')}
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
    { to: '/products', label: lang === 'bn' ? 'সব পণ্য' : 'Shop All' },
    { to: '/products?sort=newest', label: lang === 'bn' ? 'নতুন এসেছে' : 'New Arrivals' },
    { to: '/collections/free-delivery', label: lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free Delivery' },
    { to: '/products?sort=popular', label: lang === 'bn' ? 'সবচেয়ে বেশি বিক্রি' : 'Top Selling' },
    { to: '/category/winter-collection', label: lang === 'bn' ? 'শীতকালীন কালেকশন' : 'Winter Collection' },
    { to: '/partner-deals', label: lang === 'bn' ? 'পার্টনার ডিল' : 'Partner Deals' },
    { to: '/cashback', label: lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback' }
  ];

  return (
    <>
      {/* Solid header/search (Huzaif: search bar niche blur soraw) —
          no glass/blur under the search bar. */}
      <header className="sticky top-0 z-40">
        <div className="hidden bg-[#07402c] text-white md:block">
          <div className="container-app flex h-8 items-center justify-between text-[11px] font-semibold">
            <span>{lang === 'bn' ? 'RibhLife-এ স্বাগতম — Profit in Every Step' : 'Welcome to RibhLife — Profit in Every Step'}</span>
            <span className="flex items-center gap-4">
              <Link to={user ? '/dashboard/orders' : '/login'} className="hover:text-[#e7cf8a]">{lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}</Link>
              <Link to="/help" className="hover:text-[#e7cf8a]">{lang === 'bn' ? 'সাহায্য' : 'Contact Us'}</Link>
              <Link to="/usa" className="rounded-full bg-[#e7cf8a] px-2.5 py-0.5 font-extrabold text-[#07402c] hover:brightness-110">USA Finds</Link>
              <a href="mailto:ribhlife@gmail.com" className="hover:text-[#e7cf8a]">ribhlife@gmail.com</a>
            </span>
          </div>
        </div>
        <div className={`border-b border-emerald-900/10 transition-[background-color,box-shadow] duration-300 ${scrolled ? 'bg-white shadow-[0_8px_24px_-16px_rgba(7,64,44,.45)]' : 'bg-white'}`}>
        <motion.div className="container-app flex items-center gap-2 sm:gap-4"
          animate={{ height: scrolled ? 52 : 64 }}
          transition={{ duration: 0.35, ease: APPLE_EASE }}>
          <button onClick={() => setMobileMenu(true)} aria-label={lang === 'bn' ? 'মেনু' : 'Menu'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#07402c] transition hover:bg-emerald-50 active:bg-emerald-100 lg:hidden">
            <Menu size={22} strokeWidth={2.4} />
          </button>
          <motion.span className="origin-left shrink-0" animate={{ scale: scrolled ? 0.9 : 1 }} transition={{ duration: 0.35, ease: APPLE_EASE }}>
            <Logo />
          </motion.span>
          <div className="hidden flex-1 md:block">{searchBar}</div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            {/* Language toggle (moved here from the removed top strip):
                one compact button showing the *other* language, so the
                header row still fits on a narrow phone. Delivery charges
                are shown at checkout, not in the header. */}
            <button
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              className="hidden shrink-0 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 min-[560px]:block"
              aria-label={t('nav.language')}
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
            <div className="relative block shrink-0" ref={accountRef}>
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
                      {['admin','support'].includes(user.role) && (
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
            <Link to="/wishlist" className="relative grid h-10 w-10 shrink-0 place-items-center text-[#212121] transition hover:opacity-70 active:scale-95" aria-label={t('nav.wishlist')}>
              <Heart size={20} />
              {wish.ids.length > 0 && <span key={wish.ids.length} className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full dz-badge bg-red-500 px-1 text-[9px] font-bold text-white">{wish.ids.length}</span>}
            </Link>
            <button type="button" onClick={() => setCartOpen(true)} data-cart-target className="relative grid h-10 w-10 shrink-0 place-items-center text-[#212121] transition hover:opacity-70 active:scale-95" aria-label={t('nav.cart')}>
              <ShoppingCart size={26} strokeWidth={1.8} />
              {cart.count > 0 && <span key={cart.count} className="absolute -right-0.5 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full dz-badge bg-[#07402c] px-1 text-[10px] font-bold leading-none text-white">{cart.count}</span>}
            </button>
          </div>
        </motion.div>
        </div>
        {/* mobile search row — solid white, no blur underneath */}
        <div className="bg-white"><div className="container-app pb-2.5 pt-2 md:hidden">{searchBar}</div></div>

        {/* desktop category nav */}
        <nav className="hidden border-t border-slate-100 bg-white lg:block" aria-label="Primary">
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
                        <CategoryIcon slug={c.slug} size={17} className="text-[#0a5a3c]" /> {pick(c, 'name')}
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

      {/* hamburger menu drawer (FabriLife-style, RibhLife green + gold) */}
      {mobileMenu && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={lang === 'bn' ? 'মেনু' : 'Menu'}>
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileMenu(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[84%] max-w-sm flex-col bg-white shadow-2xl dz-drawer">
            {/* profile header */}
            <div className="relative shrink-0 bg-gradient-to-br from-[#07402c] via-[#0a5a3c] to-[#0d6b47] px-5 pb-5 pt-6 text-white">
              <button onClick={() => setMobileMenu(false)} aria-label={t('c.close')}
                className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25">
                <X size={18} />
              </button>
              <div className="flex items-center gap-3.5 pr-10">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#e7cf8a] to-[#c9a24b] text-xl font-extrabold text-[#07402c] ring-2 ring-white/40">
                  {user ? (user.full_name || 'R').trim().charAt(0).toUpperCase() : <User size={26} />}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-[17px] font-extrabold leading-tight">{user ? user.full_name : 'RibhLife'}</b>
                  <Link to={user ? '/dashboard/profile' : '/login'} onClick={() => setMobileMenu(false)}
                    className="mt-0.5 block text-[13px] font-semibold text-[#e7cf8a]">
                    {user ? (lang === 'bn' ? 'প্রোফাইল দেখুন' : 'View Profile') : t('nav.login')}
                  </Link>
                </span>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pb-6">
              {/* main menu */}
              <nav className="px-2 pt-2" aria-label={lang === 'bn' ? 'মেনু' : 'Menu'}>
                {[
                  { to: '/', icon: Home, label: lang === 'bn' ? 'হোম' : 'Home' },
                  { to: '/products', icon: LayoutGrid, label: lang === 'bn' ? 'সব পণ্য' : 'Shop All' },
                  { to: '/store', icon: Store, label: lang === 'bn' ? 'আমাদের স্টোর' : 'Our Store' },
                  { to: '/products?sort=newest', icon: Sparkles, label: lang === 'bn' ? 'নতুন এসেছে' : 'New Arrivals', gold: true },
                  { to: '/collections/free-delivery', icon: Truck, label: lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free Delivery', gold: true },
                  { to: '/products?sort=popular', icon: Flame, label: lang === 'bn' ? 'সবচেয়ে বেশি বিক্রি' : 'Top Selling' },
                  { to: '/category/winter-collection', icon: Snowflake, label: lang === 'bn' ? 'শীতকালীন কালেকশন (২০২৬-২৭)' : 'Winter Collection (2026-27)', gold: true },
                  { to: '/partner-deals', icon: Handshake, label: lang === 'bn' ? 'পার্টনার ডিল' : 'Partner Deals' },
                  { to: '/books', icon: BookOpen, label: lang === 'bn' ? 'বই' : 'Books' },
                  { to: '/cashback', icon: Percent, label: lang === 'bn' ? 'ক্যাশব্যাক' : 'Cashback', gold: true },
                  { to: '/vouchers', icon: Ticket, label: lang === 'bn' ? 'ভাউচার' : 'Vouchers' },
                  { to: '/referral', icon: Share2, label: lang === 'bn' ? 'রেফার করে আয়' : 'Refer & Earn' }
                ].map(l => (
                  <Link key={l.to + l.label} to={l.to} onClick={() => setMobileMenu(false)}
                    className="flex items-center gap-4 rounded-xl px-3 py-[13px] text-[15px] font-semibold text-slate-800 transition hover:bg-emerald-50 active:bg-emerald-100">
                    <l.icon size={21} className={l.gold ? 'shrink-0 text-[#a9822e]' : 'shrink-0 text-[#0a5a3c]'} />
                    {l.label}
                  </Link>
                ))}
              </nav>

              {/* categories */}
              {(site?.categories || []).length > 0 && (
                <>
                  <div className="mx-5 my-3 border-t border-slate-100" />
                  <button onClick={() => setDrawerCatsOpen(v => !v)} aria-expanded={drawerCatsOpen}
                    className="flex w-full items-center gap-4 px-5 py-[13px] text-left text-[15px] font-semibold text-slate-800 transition hover:bg-emerald-50 active:bg-emerald-100">
                    <LayoutGrid size={21} className="shrink-0 text-[#0a5a3c]" />
                    <span className="min-w-0 flex-1">{t('nav.categories')}</span>
                    <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${drawerCatsOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {drawerCatsOpen && (
                  <nav className="px-2" aria-label={t('nav.categories')}>
                    {(site?.categories || []).map(c => (
                      <Link key={c.slug} to={`/category/${c.slug}`} onClick={() => setMobileMenu(false)}
                        className="flex items-center gap-4 rounded-xl px-3 py-[13px] text-[15px] font-semibold text-slate-800 transition hover:bg-emerald-50 active:bg-emerald-100">
                        {(c as any).image
                          ? <img src={(c as any).image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-slate-200" />
                          : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#0a5a3c]"><CategoryIcon slug={c.slug} size={19} /></span>}
                        <span className="min-w-0 flex-1 truncate">{pick(c, 'name')}</span>
                        <ChevronRight size={17} className="shrink-0 text-slate-300" />
                      </Link>
                    ))}
                  </nav>
                  )}
                </>
              )}

              {/* my account */}
              <div className="mx-5 my-3 border-t border-slate-100" />
              <p className="px-5 pb-1 pt-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400">{lang === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My Account'}</p>
              <nav className="px-2" aria-label={lang === 'bn' ? 'আমার অ্যাকাউন্ট' : 'My Account'}>
                {[
                  { to: user ? '/dashboard/profile' : '/login', icon: User, label: lang === 'bn' ? 'আমার প্রোফাইল' : 'My Profile' },
                  { to: user ? '/dashboard/orders' : '/login', icon: ShoppingBag, label: lang === 'bn' ? 'আমার অর্ডার' : 'My Orders' },
                  { to: user ? '/dashboard/addresses' : '/login', icon: MapPin, label: lang === 'bn' ? 'আমার ঠিকানা' : 'My Addresses' },
                  { to: '/wishlist', icon: Heart, label: lang === 'bn' ? 'আমার উইশলিস্ট' : 'My Wishlist' },
                  { to: '/partner-deals', icon: Ticket, label: lang === 'bn' ? 'পার্টনার ডিসকাউন্ট' : 'Partner Discount' },
                  { to: user ? '/dashboard/wallet' : '/login', icon: Wallet, label: lang === 'bn' ? 'ক্যাশব্যাক ওয়ালেট' : 'Cashback Wallet', gold: true },
                  ...(!user ? [{ to: '/register', icon: Sparkles, label: t('nav.register'), gold: true }] : [])
                ].map(l => (
                  <Link key={l.to + l.label} to={l.to} onClick={() => setMobileMenu(false)}
                    className="flex items-center gap-4 rounded-xl px-3 py-[13px] text-[15px] font-semibold text-slate-800 transition hover:bg-emerald-50 active:bg-emerald-100">
                    <l.icon size={21} className={l.gold ? 'shrink-0 text-[#a9822e]' : 'shrink-0 text-[#0a5a3c]'} />
                    {l.label}
                  </Link>
                ))}
              </nav>

              {/* support */}
              <div className="mx-5 my-3 border-t border-slate-100" />
              <nav className="px-2" aria-label={lang === 'bn' ? 'সাহায্য' : 'Help'}>
                {[
                  { to: user ? '/dashboard/orders' : '/login', icon: Truck, label: lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order' },
                  { to: '/help', icon: Phone, label: lang === 'bn' ? 'যোগাযোগ করুন' : 'Contact Us' },
                  { to: '/about', icon: MapPin, label: lang === 'bn' ? 'স্টোরের ঠিকানা' : 'Store Locations' },
                  { to: '/about', icon: Info, label: lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About RibhLife' }
                ].map(l => (
                  <Link key={l.label} to={l.to} onClick={() => setMobileMenu(false)}
                    className="flex items-center gap-4 rounded-xl px-3 py-[13px] text-[15px] font-semibold text-slate-800 transition hover:bg-emerald-50 active:bg-emerald-100">
                    <l.icon size={21} className="shrink-0 text-[#0a5a3c]" />
                    {l.label}
                  </Link>
                ))}
                <button onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
                  className="flex w-full items-center gap-4 rounded-xl px-3 py-[13px] text-left text-[15px] font-semibold text-slate-800 transition hover:bg-emerald-50 active:bg-emerald-100">
                  <span className="grid h-[21px] w-[21px] shrink-0 place-items-center text-[13px] font-extrabold text-[#a9822e]">{lang === 'bn' ? 'EN' : 'বাং'}</span>
                  {lang === 'bn' ? 'English' : 'বাংলা'}
                </button>
              </nav>

              {user && (
                <>
                  <div className="mx-5 my-3 border-t border-slate-100" />
                  <div className="px-2">
                    <button onClick={() => { logout(); setMobileMenu(false); }}
                      className="flex w-full items-center gap-4 rounded-xl px-3 py-[13px] text-left text-[15px] font-semibold text-slate-800 transition hover:bg-red-50 active:bg-red-100">
                      <LogOut size={21} className="shrink-0 text-red-500" />
                      {t('nav.logout')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={t('nav.cart')}>
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setCartOpen(false)} />
          <aside className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
              <b className="text-[15px] font-extrabold text-slate-900">{t('nav.cart')} ({cart.count})</b>
              <button onClick={() => setCartOpen(false)} aria-label={t('c.close')} className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {!cart.items.length ? (
                <div className="grid h-full place-items-center text-center">
                  <div><ShoppingBag size={44} className="mx-auto text-slate-300" />
                  <p className="mt-3 text-sm font-bold text-slate-700">{lang === 'bn' ? 'কার্ট খালি' : 'Your cart is empty'}</p>
                  <Link to="/store" onClick={() => setCartOpen(false)} className="mt-3 inline-block rounded-full bg-[#07402c] px-5 py-2.5 text-[13px] font-extrabold text-white">{lang === 'bn' ? 'কেনাকাটা শুরু করুন' : 'Start Shopping'}</Link></div>
                </div>
              ) : cart.items.map(it => {
                const key = Object.values(it.variant || {}).join(',');
                return (
                  <div key={it.productId + key} className="mb-3 flex gap-3 border-b border-slate-100 pb-3">
                    <Link to={`/product/${it.slug}`} onClick={() => setCartOpen(false)} className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#f7f5f0]"><img src={it.image} alt="" className="h-full w-full object-contain p-1" /></Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/product/${it.slug}`} onClick={() => setCartOpen(false)} className="line-2 text-[13px] font-semibold text-slate-800">{pick(it, 'name')}</Link>
                      <p className="mt-1 text-[13px] font-extrabold text-[#0a5a3c]">৳{Number(it.price).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="flex items-center rounded-full border border-slate-200">
                          <button onClick={() => cart.setQty(it.productId, key, it.qty - 1)} className="px-2 py-1" aria-label="Decrease"><Minus size={13} /></button>
                          <b className="w-6 text-center text-[12px]">{it.qty}</b>
                          <button onClick={() => cart.setQty(it.productId, key, it.qty + 1)} className="px-2 py-1" aria-label="Increase"><Plus size={13} /></button>
                        </span>
                        <button onClick={() => cart.remove(it.productId, key)} aria-label={t('cart.remove')} className="p-1.5 text-slate-400 hover:text-red-600"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {cart.items.length > 0 && (
              <div className="border-t border-slate-100 p-4">
                <p className="mb-3 flex justify-between text-sm"><span className="font-semibold text-slate-500">{lang === 'bn' ? 'কার্ট মোট' : 'Cart Total'}</span><b className="text-slate-900">৳{Number(cart.subtotal).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}</b></p>
                <Link to="/checkout" onClick={() => setCartOpen(false)} className="block rounded-full bg-[#07402c] py-3 text-center text-sm font-extrabold text-white">{lang === 'bn' ? 'চেকআউট' : 'Checkout'}</Link>
                <Link to="/cart" onClick={() => setCartOpen(false)} className="mt-2 block rounded-full border border-slate-200 py-2.5 text-center text-[13px] font-bold text-slate-700">{lang === 'bn' ? 'কার্ট দেখুন' : 'View Cart'}</Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
