import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown, Heart, LayoutGrid, LogOut, Menu, Minus, Plus, Search,
  ShoppingBag, ShoppingCart, Trash2, User, X
} from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useCart, useWishlist } from '../lib/store';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { CategoryIcon, Logo } from './ui';

interface Sug { type: string; label: string; label_bn: string; slug: string; image?: string; price?: number; product_type?: string }

/* Header — SaaS Apple style (reference 16809_0_payc screen 1):
   locale strip, white glass bar, Login outline + Join Free maroon.
   Search/account/cart/wishlist behaviour kept. */
export default function Header() {
  const { t, pick, lang, setLang } = useLang();
  const bn = lang === 'bn';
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
  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const debounce = useRef<any>(null);

  useEffect(() => {
    if (!mobileMenu && !cartOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileMenu, cartOpen]);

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
          className="h-11 w-full rounded-full border border-transparent bg-[#f5f5f7] pl-10 pr-[96px] text-sm font-medium text-slate-900 placeholder:text-slate-400 transition focus:border-[#e3c9cc] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#7f1424]/10" />
        {q && (
          <button type="button" onClick={() => { setQ(''); setSugs([]); }} aria-label={t('c.close')}
            className="absolute right-[88px] top-1/2 z-10 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100"><X size={14} /></button>
        )}
        <button type="submit" className="saas-btn absolute right-1 top-1/2 flex h-9 -translate-y-1/2 items-center gap-1 rounded-full bg-[#7f1424] px-3.5 text-[12px] font-extrabold text-white transition hover:bg-[#64101d]">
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
                  className="flex items-center gap-3 px-3 py-2 hover:bg-[#fdf3f2]">
                  {s.image
                    ? <img src={s.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" loading="lazy" />
                    : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><LayoutGrid size={15} /></span>}
                  <span className="line-2 flex-1 text-[13px] font-medium text-slate-700">{pick(s, 'label')}</span>
                  {s.price != null && <span className="shrink-0 text-[12px] font-extrabold text-[#7f1424]">৳{Number(s.price).toLocaleString('en-IN')}</span>}
                </Link>
              </li>
            ))}
            <li>
              <button onClick={() => submitSearch()} className="w-full px-4 py-2.5 text-left text-[13px] font-bold text-[#7f1424] hover:bg-[#fdf3f2]">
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
      <header className="saas-glass sticky top-0 z-40 border-b border-[#ece7e7] text-[#1d1d1f]">
        <div className="border-b border-[#f3ecec] bg-[#fdfafa]">
          <div className="container-app flex h-8 items-center justify-end gap-3 text-[11px] font-semibold text-[#6e6e73] sm:justify-between">
            <span className="hidden sm:block">RibhLife — Profit in Every Step</span>
            <span className="flex items-center gap-2.5">
              <span aria-hidden>🇧🇩</span><span>Bangladesh</span>
              <span aria-hidden className="text-[#d8cfcf]">|</span><span>BDT ৳</span>
              <span aria-hidden className="text-[#d8cfcf]">|</span>
              <button onClick={() => setLang(bn ? 'en' : 'bn')} aria-label={t('nav.language')}
                className="font-bold text-[#424245] transition hover:text-[#7f1424]">বাংলা / EN</button>
            </span>
          </div>
        </div>
        <div className="container-app flex h-16 items-center gap-2 sm:gap-4">
          <button onClick={() => setMobileMenu(true)} aria-label={bn ? 'মেনু' : 'Menu'}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#1d1d1f] transition hover:bg-[#fdf3f2] lg:hidden">
            <Menu size={22} strokeWidth={2.4} />
          </button>
          <Logo />
          <div className="hidden flex-1 md:block">{searchBar}</div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <div className="relative shrink-0" ref={accountRef}>
              <button onClick={() => setAccountOpen(o => !o)} aria-label={t('nav.account')} aria-expanded={accountOpen}
                className="flex items-center gap-1.5 rounded-full px-2 py-2 text-[#1d1d1f] transition hover:bg-[#fdf3f2]">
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
                      <Link to="/dashboard" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fdf3f2]">{t('nav.dashboard')}</Link>
                      <Link to="/dashboard/wallet" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fdf3f2]">{t('dash.wallet')}</Link>
                      <Link to="/reseller" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fdf3f2]">{bn ? 'Reseller Portal' : 'Reseller Portal'}</Link>
                      {['admin', 'support'].includes(user.role) && (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="block bg-rose-50 px-4 py-2 text-[13px] font-bold text-[#7f1424] hover:bg-rose-100">{t('nav.admin')} →</Link>
                      )}
                      <button onClick={() => { logout(); setAccountOpen(false); }}
                        className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50">
                        <LogOut size={14} /> {t('nav.logout')}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/login" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-bold text-[#1d1d1f] hover:bg-[#fdf3f2]">{t('nav.login')}</Link>
                      <Link to="/register" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-[13px] font-medium hover:bg-[#fdf3f2]">{t('nav.register')}</Link>
                    </>
                  )}
                </div>
              )}
            </div>
            <Link to="/wishlist" aria-label={t('nav.wishlist')}
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#1d1d1f] transition hover:bg-[#fdf3f2]">
              <Heart size={20} />
              {wish.ids.length > 0 && <span className="dz-badge absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#7f1424] px-1 text-[9px] font-bold text-white">{wish.ids.length}</span>}
            </Link>
            <button type="button" onClick={() => setCartOpen(true)} data-cart-target aria-label={t('nav.cart')}
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#1d1d1f] transition hover:bg-[#fdf3f2]">
              <ShoppingCart size={24} strokeWidth={1.9} />
              {cart.count > 0 && <span key={cart.count} className="dz-badge absolute -right-0.5 top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#7f1424] px-1 text-[10px] font-bold leading-none text-white">{cart.count}</span>}
            </button>
            {!user && (
              <Link to="/login"
                className="saas-btn ml-1 hidden shrink-0 rounded-[9px] border border-[#e3c9cc] bg-white px-4 py-2.5 text-[13px] font-extrabold text-[#1d1d1f] hover:border-[#7f1424] hover:text-[#7f1424] min-[560px]:block">
                Login
              </Link>
            )}
            <Link to={user ? '/reseller' : '/register'}
              className="saas-btn ml-1 hidden shrink-0 rounded-[9px] bg-[#7f1424] px-3.5 py-2.5 text-[13px] font-extrabold text-white hover:bg-[#64101d] min-[560px]:block sm:px-4">
              {user ? 'Reseller Portal' : 'Join Free'}
            </Link>
          </div>
        </div>
        <div className="container-app pb-3 md:hidden">{searchBar}</div>
        <nav className="hidden border-t border-[#f3ecec] bg-white/70 lg:block" aria-label="Primary">
          <div className="container-app flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navLinks.map(l => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap border-b-[3px] px-3.5 py-2.5 text-[13px] font-bold transition ${
                    isActive ? 'border-[#7f1424] text-[#7f1424]' : 'border-transparent text-[#424245] hover:text-[#7f1424]'}`}>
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
            <div className="relative shrink-0 bg-[#fdf3f2] px-5 pb-5 pt-6 text-[#1d1d1f]">
              <button onClick={() => setMobileMenu(false)} aria-label={t('c.close')}
                className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white transition hover:bg-[#f9e3e1]"><X size={18} /></button>
              <Logo />
              <p className="mt-3 text-[13px] font-semibold text-[#6e6e73]">
                {user ? user.full_name : (bn ? 'Profit in Every Step' : 'Profit in Every Step')}
              </p>
              <Link to={user ? '/dashboard' : '/login'} onClick={() => setMobileMenu(false)}
                className="mt-1 inline-block text-[13px] font-bold text-[#7f1424]">
                {user ? t('nav.dashboard') : t('nav.login')}
              </Link>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pb-6">
              <nav className="px-2 pt-2" aria-label={bn ? 'মেনু' : 'Menu'}>
                {navLinks.map(l => (
                  <Link key={l.to} to={l.to} onClick={() => setMobileMenu(false)}
                    className="flex items-center rounded-lg px-3 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-[#fdf3f2]">
                    {l.label}
                  </Link>
                ))}
                <Link to="/referral" onClick={() => setMobileMenu(false)}
                  className="flex items-center rounded-lg px-3 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-[#fdf3f2]">
                  {bn ? 'রেফার করে আয়' : 'Refer & Earn'}
                </Link>
                <Link to="/help" onClick={() => setMobileMenu(false)}
                  className="flex items-center rounded-lg px-3 py-3 text-[15px] font-semibold text-slate-800 transition hover:bg-[#fdf3f2]">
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
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-semibold text-slate-700 transition hover:bg-[#fdf3f2]">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#fdf3f2] text-[#7f1424]"><CategoryIcon slug={c.slug} size={17} /></span>
                        <span className="min-w-0 flex-1 truncate">{pick(c, 'name')}</span>
                      </Link>
                    ))}
                  </nav>
                </>
              )}
              <div className="mx-5 my-3 border-t border-slate-100" />
              <div className="px-2">
                <button onClick={() => setLang(bn ? 'en' : 'bn')}
                  className="flex w-full items-center rounded-lg px-3 py-3 text-left text-[15px] font-semibold text-slate-800 transition hover:bg-[#fdf3f2]">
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

      {cartOpen && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={t('nav.cart')}>
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setCartOpen(false)} />
          <aside className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f3ecec] bg-[#fdf3f2] px-4 py-3.5 text-[#1d1d1f]">
              <b className="text-[15px] font-extrabold">{t('nav.cart')} ({cart.count})</b>
              <button onClick={() => setCartOpen(false)} aria-label={t('c.close')} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {!cart.items.length ? (
                <div className="grid h-full place-items-center text-center">
                  <div>
                    <ShoppingBag size={44} className="mx-auto text-slate-300" />
                    <p className="mt-3 text-sm font-bold text-slate-700">{bn ? 'কার্ট খালি' : 'Your cart is empty'}</p>
                    <Link to="/reseller" onClick={() => setCartOpen(false)} className="btn-cta mt-3">{bn ? 'কেনাকাটা শুরু করুন' : 'Start Shopping'}</Link>
                  </div>
                </div>
              ) : cart.items.map(it => {
                const key = Object.values(it.variant || {}).join(',');
                return (
                  <div key={it.productId + key} className="mb-3 flex gap-3 border-b border-slate-100 pb-3">
                    <Link to={`/product/${it.slug}`} onClick={() => setCartOpen(false)} className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-50">
                      <img src={it.image} alt="" className="h-full w-full object-contain p-1" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/product/${it.slug}`} onClick={() => setCartOpen(false)} className="line-2 text-[13px] font-semibold text-slate-800">{pick(it, 'name')}</Link>
                      <p className="mt-1 text-[13px] font-extrabold text-[#7f1424]">৳{Number(it.price).toLocaleString(bn ? 'bn-BD' : 'en-US')}</p>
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
                <p className="mb-3 flex justify-between text-sm">
                  <span className="font-semibold text-slate-500">{bn ? 'কার্ট মোট' : 'Cart Total'}</span>
                  <b className="text-slate-900">৳{Number(cart.subtotal).toLocaleString(bn ? 'bn-BD' : 'en-US')}</b>
                </p>
                <Link to="/checkout" onClick={() => setCartOpen(false)} className="btn-cta w-full py-3">{bn ? 'চেকআউট' : 'Checkout'}</Link>
                <Link to="/cart" onClick={() => setCartOpen(false)} className="btn-ghost mt-2 w-full">{bn ? 'কার্ট দেখুন' : 'View Cart'}</Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
