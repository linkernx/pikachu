import React from 'react';
import { NavLink } from 'react-router-dom';
import { CircleUserRound, Handshake, Home, Share2, Store } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';

/* Mobile bottom navigation — reference style (2026-12-13):
   flat white bar, top border, green active tab with top line.
   Home | Store | Partners | Refer | Account. Wallet lives inside
   the account panel (Huzaif, 2026-12-13). */
export default function BottomNav() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();

  const tabs = [
    { to: '/', label: bn ? 'হোম' : 'Home', icon: Home, end: true },
    { to: '/store', label: bn ? 'স্টোর' : 'Store', icon: Store },
    { to: '/partner-deals', label: bn ? 'পার্টনার' : 'Partners', icon: Handshake },
    { to: '/referral', label: bn ? 'রেফার' : 'Refer', icon: Share2 },
    { to: user ? '/dashboard' : '/login', label: bn ? 'অ্যাকাউন্ট' : 'Account', icon: CircleUserRound },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-100 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-18px_rgba(7,64,44,.45)] sm:hidden"
      aria-label={bn ? 'মেনু' : 'Menu'}
    >
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to + label}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-w-0 flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[10.5px] font-bold leading-tight transition ${
                isActive ? 'text-[#0a5a3c]' : 'text-slate-500 active:text-[#0a5a3c]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden className="absolute inset-x-4 top-0 h-[2.5px] rounded-full bg-[#0a5a3c]" />}
                <Icon size={21} strokeWidth={isActive ? 2.3 : 1.9} />
                <span className="w-full truncate text-center">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
