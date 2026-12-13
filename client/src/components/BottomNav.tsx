import React from 'react';
import { NavLink } from 'react-router-dom';
import { CircleUserRound, Handshake, Home, Share2, Store } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';
import { motion } from 'framer-motion';

/* Mobile bottom navigation — reference style (2026-12-13):
   flat white bar, top border, green active tab with top line.
   Home | Store | Partners | Refer | Account. Wallet lives inside
   the account panel (Huzaif, 2026-12-13). */
export default function BottomNav() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();

  /* Daraz-style colorful options, anchored in RibhLife green + gold. */
  const tabs = [
    { to: '/', label: bn ? 'হোম' : 'Home', icon: Home, end: true, chip: 'from-[#0a7a4d] to-[#07402c]', soft: 'bg-emerald-50 text-[#0a7a4d]', text: 'text-[#0a7a4d]', line: 'bg-[#0a7a4d]' },
    { to: '/store', label: bn ? 'স্টোর' : 'Store', icon: Store, chip: 'from-amber-400 to-amber-500', soft: 'bg-amber-50 text-amber-500', text: 'text-amber-600', line: 'bg-amber-500' },
    { to: '/partner-deals', label: bn ? 'পার্টনার' : 'Partners', icon: Handshake, chip: 'from-emerald-400 to-emerald-600', soft: 'bg-emerald-50 text-emerald-600', text: 'text-emerald-600', line: 'bg-emerald-500' },
    { to: '/referral', label: bn ? 'রেফার' : 'Refer', icon: Share2, chip: 'from-amber-400 to-amber-600', soft: 'bg-amber-50 text-amber-500', text: 'text-amber-600', line: 'bg-amber-500' },
    { to: user ? '/dashboard' : '/login', label: bn ? 'অ্যাকাউন্ট' : 'Account', icon: CircleUserRound, chip: 'from-[#e0b95c] to-[#c9a24b]', soft: 'bg-amber-50 text-[#a9822e]', text: 'text-[#a9822e]', line: 'bg-[#c9a24b]' },
  ];

  return (
    <nav
      className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-slate-100 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-18px_rgba(7,64,44,.45)] sm:hidden"
      aria-label={bn ? 'মেনু' : 'Menu'}
    >
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end, chip, soft, text, line }) => (
          <NavLink
            key={to + label}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-w-0 flex-col items-center gap-0.5 px-1 pb-1.5 pt-2 text-[10.5px] font-bold leading-tight transition ${
                isActive ? text : 'text-slate-500'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <motion.span aria-hidden layoutId="bottom-nav-line" className={`absolute inset-x-4 top-0 h-[3px] rounded-full ${line}`}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }} />}
                <motion.span whileTap={{ scale: 0.82 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                  className={`relative grid h-[32px] w-[42px] place-items-center rounded-full ${isActive ? 'text-white' : soft}`}>
                  {isActive && <motion.span aria-hidden layoutId="bottom-nav-pill"
                    className={`absolute inset-0 rounded-full bg-gradient-to-br ${chip} shadow-lg`}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }} />}
                  <motion.span className="relative grid place-items-center"
                    animate={{ scale: isActive ? 1.18 : 1, y: isActive ? -1 : 0 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 20 }}>
                    <Icon size={18} strokeWidth={isActive ? 2.3 : 2} />
                  </motion.span>
                </motion.span>
                <span className="w-full truncate text-center">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
