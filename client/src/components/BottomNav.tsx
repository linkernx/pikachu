import { NavLink } from 'react-router-dom';
import { CircleUserRound, Handshake, Home, LayoutGrid, Store } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';

/* Mobile bottom navigation — Awin-like network UI (2026-12-19):
   flat white bar, navy labels, orange active tab.
   Home | Directory | Store | Partners | Account. */
export default function BottomNav() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const tabs = [
    { to: '/', label: bn ? 'হোম' : 'Home', icon: Home, end: true },
    { to: '/reseller', label: bn ? 'ডিরেক্টরি' : 'Directory', icon: LayoutGrid },
    { to: '/store', label: bn ? 'স্টোর' : 'Store', icon: Store },
    { to: '/partner-deals', label: bn ? 'পার্টনার' : 'Partners', icon: Handshake },
    { to: user ? '/dashboard' : '/login', label: bn ? 'অ্যাকাউন্ট' : 'Account', icon: CircleUserRound },
  ];
  return (
    <nav className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-18px_rgba(11,30,58,.5)] sm:hidden"
      aria-label={bn ? 'মেনু' : 'Menu'}>
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to + label} to={to} end={end}
            className={({ isActive }) =>
              `relative flex min-w-0 flex-col items-center gap-0.5 px-1 pb-2 pt-2 text-[10.5px] font-bold leading-tight ${
                isActive ? 'text-[#f96302]' : 'text-slate-500'}`}>
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden className="absolute inset-x-4 top-0 h-[3px] rounded-full bg-[#f96302]" />}
                <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                <span className="w-full truncate text-center">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
