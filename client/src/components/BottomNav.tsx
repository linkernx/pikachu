import React from 'react';
import { NavLink } from 'react-router-dom';
import { BookOpen, Heart, Home, ShoppingCart, Store, User } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useCart, useWishlist } from '../lib/store';

/* Mobile bottom navigation — Rokomari-style floating pill bar, exactly as
   the reference: Home | Our Store | Cart | Books | Wishlist | Account.
   White rounded bar, maroon icons, hairline dividers, active tab maroon.
   Every tab leads to a real page; Account goes to dashboard when signed
   in, else login. */
export default function BottomNav() {
  const { t } = useLang();
  const { user } = useAuth();
  const wish = useWishlist();
  const cart = useCart();

  const tabs = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/store', label: t('nav.store'), icon: Store },
    { to: '/cart', label: t('nav.cart'), icon: ShoppingCart, badge: cart.count },
    { to: '/books', label: t('nav.books'), icon: BookOpen },
    { to: '/wishlist', label: t('nav.wishlist'), icon: Heart, badge: wish.ids.length },
    { to: user ? '/dashboard' : '/login', label: t('nav.account'), icon: User }
  ];

  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2 pb-[calc(8px+env(safe-area-inset-bottom))] sm:hidden"
      aria-label={t('nav.menu')}
    >
      <div className="pointer-events-auto mx-auto grid max-w-[560px] grid-cols-6 divide-x divide-rose-100 rounded-[26px] bg-white/97 shadow-[0_18px_44px_-14px_rgba(109,15,43,.55)] ring-1 ring-rose-900/10 backdrop-blur">
        {tabs.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to + label}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-2.5 text-[9px] font-extrabold leading-tight transition first:rounded-l-[26px] last:rounded-r-[26px] ${
                isActive ? 'bg-[#fdf1f2] text-[#8a1236]' : 'text-[#5b2432]/70 active:bg-[#fdf1f2]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative">
                  <Icon size={21} strokeWidth={isActive ? 2.4 : 1.9} className={isActive ? 'text-[#8a1236]' : 'text-[#6d0f2b]/80'} />
                  {!!badge && (
                    <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#c21847] px-0.5 text-[8.5px] font-black text-white ring-2 ring-white">
                      {badge}
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center">{label}</span>
                {isActive && <span aria-hidden className="absolute inset-x-3 bottom-1 h-[3px] rounded-full bg-[#a4133c]" />}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
