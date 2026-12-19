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
   locale strip, white glass bar, Login outline + orange Get started.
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
  const [openGroup, setOpenGroup] = useState<string | null>('solutions');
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
        <Search size={17} strokeWidth={2.4} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-lilac-400" />
        <input value={q} onChange={e => { setQ(e.target.value); setSearchOpen(true); }}
          onFocus={() => setSearchOpen(true)}
          placeholder={t('nav.searchPlaceholder')} aria-label={t('nav.searchPlaceholder')}
          className="h-11 w-full rounded-full border border-transparent bg-[#f7f4fc] pl-10 pr-[96px] text-sm font-medium text-lilac-900 placeholder:text-lilac-400 transition focus:border-[#6d28d9] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#6d28d9]/15" />
        {q && (
          <button type="button" onClick={() => { setQ(''); setSugs([]); }} aria-label={t('c.close')}
            className="absolute right-[88px] top-1/2 z-10 -translate-y-1/2 rounded-full p-1 text-lilac-400 hover:bg-lilac-100"><X size={14} /></button>
        )}
        <button type="submit" className="saas-btn absolute right-1 top-1/2 flex h-9 -translate-y-1/2 items-center gap-1 rounded-full bg-[#f96302] px-3.5 text-[12px] font-extrabold text-white transition hover:bg-[#d94f00]">
          <Search size={14} strokeWidth={2.6} />{t('c.search')}
        </button>
      </form>
      {searchOpen && q.trim() && sugs.length > 0 && (
        <div className="dz-drop absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-[#e9e2f4] bg-white shadow-lift">
          <ul className="max-h-96 overflow-y-auto py-1">
            {sugs.map((s, i) => (
              <li key={i}>
                <Link to={s.type === 'product' ? `/product/${s.slug}` : `/category/${s.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="flex items-center gap-3 px-3 py-2 hover:bg-[#f7f4fc]">
                  {s.image
                    ? <img src={s.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" loading="lazy" />
                    : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#f7f4fc] text-[#66547e]"><LayoutGrid size={15} /></span>}
                  <span className="line-2 flex-1 text-[13px] font-medium text-[#211133]">{pick(s, 'label')}</span>
                  {s.price != null && <span className="shrink-0 text-[12px] font-extrabold text-[#f96302]">৳{Number(s.price).toLocaleString('en-IN')}</span>}
                </Link>
              </li>
            ))}
            <li>
              <button onClick={() => submitSearch()} className="w-full px-4 py-2.5 text-left text-[13px] font-bold text-[#f96302] hover:bg-[#f7f4fc]">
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
    { to: '/vouchers', label: bn ? 'ভাউচার' : 'Vouchers' },
    { to: '/usa', label: 'Ribhly (USA)' },
  ];

  return (
    <>
      <header className="saas-glass sticky top-0 z-40 border-b border-[#e9e2f4] text-[#211133] shadow-[0_10px_30px_-24px_rgba(91,33,182,.45)]">
        <div className="border-b border-[#e9e2f4] bg-[#f7f4fc]">
          <div className="container-app flex h-8 items-center justify-end gap-3 text-[11px] font-semibold text-[#66547e] sm:justify-between">
            <span className="hidden sm:block">RibhLife — Profit in Every Step</span>
            <span className="flex items-center gap-2.5">
              <button onClick={() => setLang(bn ? 'en' : 'bn')} aria-label={t('nav.language')}
                className="font-bold text-[#66547e] transition hover:text-[#5b21b6]">বাংলা / EN</button>
            </span>
          </div>
        </div>
        <div className="container-app flex h-16 items-center gap-2 sm:gap-4">
          <button onClick={() => setMobileMenu(true)} aria-label={bn ? 'মেনু' : 'Menu'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#211133] transition hover:bg-[#f7f4fc] lg:hidden">
            <Menu size={22} strokeWidth={2.4} />
          </button>
          <Logo />
          <div className="hidden flex-1 md:block">{searchBar}</div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <div className="relative hidden shrink-0 min-[560px]:block" ref={accountRef}>
              <button onClick={() => setAccountOpen(o => !o)} aria-label={t('nav.account')} aria-expanded={accountOpen}
                className="flex items-center gap-1.5 rounded-full px-2 py-2 text-[#211133] transition hover:bg-[#f7f4fc]">
                <User size={20} />
                <span className="hidden text-[12px] font-bold sm:block">{user ? user.full_name.split(' ')[0] : t('nav.login')}</span>
                <ChevronDown size={13} className={`hidden transition sm:block ${accountOpen ? 'rotate-180' : ''}`} />
              </button>
              {accountOpen && (
                <div className="dz-drop absolute right-0 top-[calc(100%+8px)] z-[60] w-56 overflow-hidden rounded-2xl border border-[#e9e2f4] bg-white py-1.5 text-[#211133] shadow-lift">
                  {user ? (
                    <>
                      <div className="border-b border-[#f1ebfa] px-4 py-2.5">
                        <p className="text-[13px] font-bold text-[#211133]">{user.full_name}</p>
                        <p className="truncate text-[11px] text-[#66547e]">{user.email}</p>
                      </div>
                      <Link to="/dashboard" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#f7f4fc]">{t('nav.dashboard')}</Link>
                      <Link to="/dashboard/wallet" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#f7f4fc]">{t('dash.wallet')}</Link>
                      <Link to="/reseller" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#f7f4fc]">{bn ? 'Reseller Portal' : 'Reseller Portal'}</Link>
                      {['admin', 'support'].includes(user.role) && (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="block bg-orange-50 px-4 py-2 text-[13px] font-bold text-[#f96302] hover:bg-orange-100">{t('nav.admin')} →</Link>
                      )}
                      <button onClick={() => { logout(); setAccountOpen(false); }}
                        className="flex w-full items-center gap-2 border-t border-[#f1ebfa] px-4 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50">
                        <LogOut size={14} /> {t('nav.logout')}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-bold text-[#211133] hover:bg-[#f7f4fc]">{t('nav.login')}</Link>
                      <Link to="/register" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#f7f4fc]">{t('nav.register')}</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            <Link to="/wishlist" aria-label={t('nav.wishlist')}
              className="relative hidden h-10 w-10 shrink-0 place-items-center rounded-full text-[#211133] transition hover:bg-[#f7f4fc] min-[560px]:grid">
              <Heart size={20} />
              {wish.ids.length > 0 && <span className="dz-badge absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#f96302] px-1 text-[9px] font-bold text-white">{wish.ids.length}</span>}
            </Link>
            <Link to={user ? '/dashboard/notifications' : '/login'} aria-label={bn ? 'নোটিফিকেশন' : 'Notifications'}
              className="relative hidden h-10 w-10 shrink-0 place-items-center rounded-full text-[#211133] transition hover:bg-[#f7f4fc] min-[560px]:grid">
              <Bell size={20} />
            </Link>
            {!user && (
              <Link to="/login"
                className="saas-btn ml-1 shrink-0 rounded-full border border-[#e9e2f4] bg-white px-3 py-2 text-[12px] font-extrabold text-[#211133] hover:border-[#6d28d9] hover:text-[#5b21b6] sm:px-5 sm:py-2.5 sm:text-[13px]">
                Login
              </Link>
            )}
            <Link to={user ? '/reseller' : '/register'}
              className="saas-btn ml-1 shrink-0 rounded-full bg-[#f96302] px-3 py-2 text-[12px] font-extrabold text-white shadow-[0_14px_28px_-16px_rgba(249,99,2,.9)] hover:bg-[#d94f00] sm:px-5 sm:py-2.5 sm:text-[13px]">
              {user ? 'Reseller Portal' : 'Get started'}
            </Link>
          </div>
        </div>
        <div className="container-app pb-3 md:hidden">{searchBar}</div>
        <nav className="hidden border-t border-[#e9e2f4] bg-white/70 lg:block" aria-label="Primary">
          <div className="container-app flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navLinks.map(l => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap border-b-[3px] px-4 py-3 text-[13px] font-bold transition ${
                    isActive ? 'border-[#5b21b6] text-[#5b21b6]' : 'border-transparent text-[#66547e] hover:text-[#5b21b6]'}`}>
                {l.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      {mobileMenu && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={bn ? 'মেনু' : 'Menu'}>
          <div className="absolute inset-0 bg-[#17082e]/70 backdrop-blur-[2px]" onClick={() => setMobileMenu(false)} />
          <div className="rl-menu-sheet absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-[30px] bg-white shadow-2xl sm:inset-y-0 sm:left-0 sm:right-auto sm:max-h-none sm:w-[86%] sm:max-w-md sm:rounded-none">
            <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#2a0a52] via-[#5b21b6] to-[#7c3aed] px-6 pb-7 pt-6 text-white">
              <span aria-hidden className="absolute -right-10 -top-20 h-56 w-28 rotate-[24deg] bg-[#f96302]" />
              <button onClick={() => setMobileMenu(false)} aria-label={t('c.close')}
                className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25"><X size={19} /></button>
              <div className="relative z-10 w-fit [&_span]:!text-white"><Logo /></div>
              <p className="relative z-10 mt-4 max-w-[260px] text-[14px] font-semibold leading-relaxed text-white/75">
                {user ? user.full_name : (bn ? 'একটি নেটওয়ার্ক। আয়ের নতুন পথ।' : 'One network. More ways to earn.')}
              </p>
              <div className="relative z-10 mt-5 flex gap-2.5">
                <Link to={user ? '/dashboard' : '/login'} onClick={() => setMobileMenu(false)}
                  className="rounded-full border border-white/35 bg-white/10 px-5 py-2.5 text-[13px] font-extrabold text-white">
                  {user ? t('nav.dashboard') : t('nav.login')}
                </Link>
                <Link to="/register" onClick={() => setMobileMenu(false)}
                  className="rounded-full bg-[#f96302] px-5 py-2.5 text-[13px] font-extrabold text-white">
                  {bn ? 'শুরু করুন' : 'Get started'}
                </Link>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {[
                {
                  id: 'solutions', title: bn ? 'সমাধান' : 'Solutions',
                  links: [
                    { to: '/register', label: bn ? 'রিসেলারদের জন্য' : 'For resellers' },
                    { to: '/reseller', label: bn ? 'শপ ও ব্র্যান্ডের জন্য' : 'For shops & brands' },
                    { to: '/dashboard', label: bn ? 'ক্রেতাদের জন্য' : 'For customers' },
                    { to: '/usa', label: 'Ribhly (USA)' },
                  ],
                },
                {
                  id: 'directory', title: bn ? 'ডিরেক্টরি' : 'Directory',
                  links: [
                    { to: '/reseller', label: bn ? 'শপ ডিরেক্টরি' : 'Shop directory' },
                    { to: '/products', label: bn ? 'সব পণ্য' : 'All products' },
                    { to: '/vouchers', label: bn ? 'ভাউচার' : 'Vouchers' },
                    ...(site?.categories || []).slice(0, 6).map(c => ({ to: `/category/${c.slug}`, label: pick(c, 'name') })),
                  ],
                },
                {
                  id: 'company', title: bn ? 'কোম্পানি' : 'Company',
                  links: [
                    { to: '/about', label: bn ? 'আমাদের সম্পর্কে' : 'About us' },
                    { to: '/referral', label: bn ? 'রেফার করে আয়' : 'Refer & earn' },
                    { to: '/legal/terms', label: t('ft.terms') },
                    { to: '/legal/privacy', label: t('ft.privacy') },
                  ],
                },
                {
                  id: 'support', title: bn ? 'সহায়তা' : 'Support',
                  links: [
                    { to: '/help', label: bn ? 'সাহায্য কেন্দ্র' : 'Help centre' },
                    { to: '/dashboard/support', label: bn ? 'কাস্টমার সাপোর্ট' : 'Customer support' },
                    { to: '/legal/returns', label: t('ft.returns') },
                    { to: '/reseller/track', label: bn ? 'অর্ডার ট্র্যাক করুন' : 'Track an order' },
                  ],
                },
              ].map(group => {
                const open = openGroup === group.id;
                return (
                  <div key={group.id} className="border-b border-[#eee7fa]">
                    <button type="button" aria-expanded={open}
                      onClick={() => setOpenGroup(open ? null : group.id)}
                      className="flex w-full items-center justify-between py-5 text-left text-[19px] font-black tracking-tight text-[#211133]">
                      {group.title}
                      <ChevronDown size={20} className={`text-[#f96302] transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <div className={`rl-accordion-panel ${open ? 'open' : ''}`}>
                      <div>
                        <nav className="pb-5" aria-label={group.title}>
                          {group.links.map(l => (
                            <Link key={`${group.id}-${l.to}-${l.label}`} to={l.to} onClick={() => setMobileMenu(false)}
                              className="flex items-center justify-between rounded-2xl px-3 py-3 text-[15px] font-bold text-[#66547e] transition hover:bg-[#f7f4fc] hover:text-[#6d28d9]">
                              {l.label}<span aria-hidden className="text-[#f96302]">→</span>
                            </Link>
                          ))}
                        </nav>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between gap-3 py-6">
                <button onClick={() => setLang(bn ? 'en' : 'bn')}
                  className="rounded-full border border-[#e9e2f4] px-5 py-2.5 text-[13px] font-extrabold text-[#35115e]">
                  {bn ? 'English' : 'বাংলা'}
                </button>
                {user && (
                  <button onClick={() => { logout(); setMobileMenu(false); }}
                    className="flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-extrabold text-red-600 hover:bg-red-50">
                    <LogOut size={16} /> {t('nav.logout')}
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
