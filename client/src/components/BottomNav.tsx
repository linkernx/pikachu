import { Link, useLocation } from 'react-router-dom';
import { CircleUserRound, ClipboardList, Home, LayoutGrid, ShoppingBag } from 'lucide-react';
import { useAuth } from '../lib/store';

/* Mobile bottom navigation — SaaS Apple reference (16809_0_payc):
   Home | Programs | Products | Orders | Profile, white glass bar,
   primary-purple active tab with pop animation. */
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
      to: user ? '/dashboard' : '/login', label: user ? 'Account' : 'Login', icon: CircleUserRound,
      active: pathname.startsWith('/dashboard') || pathname === '/login' || pathname === '/register',
    },
  ];
  return (
    <nav className="premium-nav fixed inset-x-0 bottom-0 z-40 sm:hidden"
      aria-label="Menu">
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, active }) => (
          <Link key={label} to={to}
            className={`relative z-10 flex min-w-0 flex-col items-center gap-0.5 px-1 pb-2 pt-2 text-[10.5px] font-bold leading-tight transition-colors ${
              active ? 'text-white' : 'text-[#66547e]'}`}>
            {active && <span aria-hidden className="rl-pop absolute inset-x-1 inset-y-1 -z-0 rounded-[14px] bg-gradient-to-br from-[#5b21b6] to-[#6d28d9] shadow-[0_12px_24px_-12px_rgba(91,33,182,.8)]" />}
            <span key={String(active)} className={`relative ${active ? 'rl-pop' : ''}`}>
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            </span>
            <span className="relative w-full truncate text-center">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
