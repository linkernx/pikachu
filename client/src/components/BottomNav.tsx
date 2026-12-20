import { Link, useLocation } from 'react-router-dom';
import { CircleUserRound, ClipboardList, Home, LayoutGrid, ShoppingCart } from 'lucide-react';
import { useAuth, useCart } from '../lib/store';

/* Mobile bottom navigation — ChatGPT picture: Home / Shops / Cart /
   Orders / Account, teal active tab. */
export default function BottomNav() {
  const { user } = useAuth();
  const cart = useCart();
  const { pathname } = useLocation();
  const tabs = [
    { to: '/', label: 'Home', icon: Home, active: pathname === '/', badge: 0 },
    { to: '/shops', label: 'Shops', icon: LayoutGrid, active: pathname === '/shops' || pathname.startsWith('/shop/'), badge: 0 },
    { to: '/cart', label: 'Cart', icon: ShoppingCart, active: pathname === '/cart' || pathname === '/checkout', badge: cart.count },
    { to: user ? '/dashboard/orders' : '/login', label: 'Orders', icon: ClipboardList, active: pathname.startsWith('/dashboard/orders'), badge: 0 },
    {
      to: user ? '/dashboard' : '/login', label: user ? 'Account' : 'Login', icon: CircleUserRound,
      active: (pathname.startsWith('/dashboard') && !pathname.startsWith('/dashboard/orders')) || pathname === '/login' || pathname === '/register',
      badge: 0,
    },
  ];
  return (
    <nav className="premium-nav fixed inset-x-0 bottom-0 z-40 sm:hidden" aria-label="Menu">
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, active, badge }) => (
          <Link key={label} to={to}
            className={`relative z-10 flex min-w-0 flex-col items-center gap-0.5 px-1 pb-2 pt-2 text-[10.5px] font-bold leading-tight transition-colors ${
              active ? 'text-[#087f72]' : 'text-[#5b7377]'}`}>
            {active && <span aria-hidden className="absolute inset-x-3 top-0 h-[3px] rounded-b bg-[#087f72]" />}
            <span key={String(active)} className={`relative ${active ? 'rl-pop' : ''}`}>
              <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
              {badge > 0 && <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#f4c542] px-1 text-[9px] font-black text-[#0b3436]">{badge}</span>}
            </span>
            <span className="relative w-full truncate text-center">{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
