import { Link, useLocation } from 'react-router-dom';
import { CircleUserRound, ClipboardList, Home, LayoutGrid, ShoppingBag } from 'lucide-react';
import { useAuth } from '../lib/store';

/* Mobile bottom navigation — Amazon app style: plain white tab bar,
   teal active tab with a top indicator. */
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
              active ? 'text-[#007185]' : 'text-[#565959]'}`}>
            {active && <span aria-hidden className="absolute inset-x-3 top-0 h-[3px] rounded-b bg-[#007185]" />}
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
