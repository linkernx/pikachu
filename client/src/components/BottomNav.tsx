import { Link, useLocation } from 'react-router-dom';
import { CircleUserRound, ClipboardList, Home, LayoutGrid, ShoppingBag } from 'lucide-react';
import { useAuth } from '../lib/store';

/* Mobile bottom navigation — SaaS Apple reference (16809_0_payc):
   Home | Programs | Products | Orders | Profile, white glass bar,
   maroon active tab with pop animation. */
export default function BottomNav() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get('tab');
  const tabs = [
    { to: '/', label: 'Home', icon: Home, active: pathname === '/' },
    { to: '/reseller', label: 'Programs', icon: LayoutGrid, active: pathname === '/reseller' && !tab },
    { to: '/reseller?tab=products', label: 'Products', icon: ShoppingBag, active: pathname.startsWith('/reseller') && tab === 'products' },
    { to: '/reseller?tab=mine', label: 'Orders', icon: ClipboardList, active: pathname.startsWith('/reseller') && tab === 'mine' },
    {
      to: user ? '/reseller?tab=account' : '/login', label: 'Profile', icon: CircleUserRound,
      active: (pathname.startsWith('/reseller') && tab === 'account') || pathname.startsWith('/dashboard'),
    },
  ];
  return (
    <nav className="saas-glass fixed inset-x-0 bottom-0 z-40 border-t border-[#ece7e7] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-22px_rgba(127,20,36,.5)] sm:hidden"
      aria-label="Menu">
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, active }) => (
          <Link key={label} to={to}
            className={`relative flex min-w-0 flex-col items-center gap-0.5 px-1 pb-2 pt-2 text-[10.5px] font-bold leading-tight transition-colors ${
              active ? 'text-[#7f1424]' : 'text-[#6e6e73]'}`}>
            {active && <span aria-hidden className="rl-pop absolute top-0 h-[3px] w-9 rounded-full bg-[#7f1424]" />}
            <span key={String(active)} className={active ? 'rl-pop' : ''}>
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            </span>
            <span className="w-full truncate text-center">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
