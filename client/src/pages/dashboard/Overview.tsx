import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Copy, Heart, LayoutDashboard, ShieldCheck, ShoppingBag, Sparkles, TrendingUp, Truck, Wallet, Gift } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth, useToast, useWishlist } from '../../lib/store';
import { StatusChip } from '../../components/ui';

/* Purple gradient hero shared by admin view. */
function Hero({ badge, title, sub, children }: any) {
  return (
    <div className="relative overflow-hidden rounded-[12px] bg-white p-5 text-[#0b3436] shadow-[0_1px_3px_rgba(11,46,35,.07)] ring-1 ring-[#dce8df] sm:p-7">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-[#087f72]/25 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-16 right-24 h-32 w-32 rounded-full bg-[#087f72]/15 blur-2xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f4f1] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#087f72] ring-1 ring-[#cfe6d7]">
          <Sparkles size={11} className="text-[#087f72]" /> {badge}
        </span>
        <h1 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-[#5f7269]">{sub}</p>
        {children}
      </div>
    </div>
  );
}

export default function Overview() {
  const { t, lang, fmt } = useLang();
  const { user, logout } = useAuth();
  const wish = useWishlist();
  const { push } = useToast();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [referral, setReferral] = useState<any | null>(null);
  const [walletTx, setWalletTx] = useState<any[]>([]);

  const bn = lang === 'bn';
  const referralLink = user ? `${window.location.origin}/register?ref=${user.referral_code}` : '';

  useEffect(() => {
    if (user?.role === 'admin') { setOrders([]); return; }
    api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
    api.get('/api/referral').then(setReferral).catch(() => setReferral(null));
    api.get('/api/wallet').then((d:any) => setWalletTx(d.transactions || [])).catch(() => setWalletTx([]));
  }, [user?.role]);

  /* Admins don't shop here — short admin card, unchanged. */
  if (user?.role === 'admin') {
    return (
      <div className="space-y-4">
        <Hero
          badge={bn ? 'অ্যাডমিন' : 'Admin'}
          title={bn ? 'অ্যাডমিন প্যানেল' : 'Admin Panel'}
          sub={bn ? 'তুমি অ্যাডমিন হিসেবে লগইন করেছো। অর্ডার, কাস্টমার, ক্যাশব্যাক — সব অ্যাডমিন প্যানেলে।' : 'You are signed in as admin. Orders, customers and cashback are all in the admin panel.'}
        >
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link to="/admin" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8fd0ae] to-[#087f72] px-5 py-2.5 text-[12.5px] font-extrabold text-[#0b3436] shadow-[0_1px_3px_rgba(11,46,35,.07)] transition hover:brightness-105">
              <LayoutDashboard size={15} /> {bn ? 'অ্যাডমিন প্যানেলে যান' : 'Go to Admin Panel'} <ArrowRight size={14} />
            </Link>
            <Link to="/dashboard/security" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[12.5px] font-bold text-[#0b3436] ring-1 ring-[#dce8df] transition hover:bg-[#f4faf6]">
              <ShieldCheck size={15} className="text-[#087f72]" /> {t('dash.security')}
            </Link>
          </div>
        </Hero>
      </div>
    );
  }

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    push(bn ? 'কপি হয়েছে' : 'Copied');
  };

  const memberId = user ? `RL-${String(user.id).padStart(5, '0')}` : '—';
  const friends = referral?.referred_signups?.length;

  return (
    <div className="w-full">
      {/* ---- reference 16929: welcome + refer pill ---- */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
        <div>
          <h1 className="text-[22px] font-black tracking-tight text-[#0b3436] sm:text-[26px]">
            {bn ? `আবার স্বাগতম, ${user?.full_name?.split(' ')[0] || ''}!` : `Welcome back, ${user?.full_name?.split(' ')[0] || ''}!`} 👋
          </h1>
          <p className="mt-1 text-[13px] text-[#5f7269]">
            {bn ? 'অর্ডার দেখুন, ডেলিভারি ট্র্যাক করুন আর ওয়ালেট ব্যালেন্স দেখুন।' : 'Manage your orders, track shipments, check your wallet balance.'}
          </p>
          <p className="mt-1 text-[11.5px] font-semibold text-[#7d8f86]">
            ID: {memberId}
            {user?.email_verified && <span className="ml-2 inline-flex items-center gap-1 font-extrabold text-[#087f72]"><BadgeCheck size={12} />{bn ? 'ভেরিফাইড মেম্বার' : 'Verify Member'}</span>}
          </p>
        </div>
        <Link to="/dashboard/referral"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#087f72] px-4 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-[#087f72]/25 transition hover:bg-[#087f72]">
          <Gift size={15} />
          {referral?.bonus ? (bn ? `বন্ধুকে রেফার করে ৳${referral.bonus} পান!` : `Refer friends & get ৳${referral.bonus} reward!`) : (bn ? 'বন্ধুকে রেফার করুন!' : 'Refer friends!')}
          <span className="underline underline-offset-2">{bn ? 'আমন্ত্রণ করুন' : 'Invite Now'}</span>
        </Link>
      </div>

      {/* ---- 4 stat cards (real data; no fake cashback) ---- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: ShoppingBag, label: bn ? 'মোট অর্ডার' : 'Total Orders', value: orders == null ? '—' : `${orders.length} ${bn ? 'টি অর্ডার' : 'Orders'}`,
            sub: orders ? `${orders.filter(o => !['delivered','cancelled','returned'].includes(o.status)).length} ${bn ? 'টি চলমান' : 'active shipments'}` : '', to: '/dashboard/orders' },
          { icon: Wallet, label: bn ? 'ওয়ালেট ব্যালেন্স' : 'Wallet Balance', value: fmt(user?.wallet?.available ?? 0, 2),
            sub: bn ? 'বিদ্যমান ব্যালেন্স' : 'existing balance', to: '/dashboard/wallet' },
          { icon: Heart, label: bn ? 'উইশলিস্ট' : 'Wishlist Items', value: `${wish.ids.length} ${bn ? 'টি' : 'Items'}`,
            sub: bn ? 'সেভ করা পণ্য' : 'saved products', to: '/dashboard/wishlist' },
          { icon: Gift, label: bn ? 'রেফারেল আয়' : 'Referral Earnings', value: fmt((referral?.referral_bonuses || referral?.rewards || []).reduce((a:number,b:any)=>a+Number(b.amount||0),0), 2),
            sub: friends == null ? '' : `${friends} ${bn ? 'সফল রেফারেল' : 'successful referrals'}`, to: '/dashboard/referral' },
        ].map(x => (
          <Link key={x.label} to={x.to} className="rounded-2xl bg-white p-4 ring-1 ring-[#dce8df] transition hover:ring-[#087f72]/50">
            <x.icon size={20} className="text-[#47665a]" />
            <p className="mt-3 text-[12px] font-semibold text-[#5f7269]">{x.label}</p>
            <p className="mt-0.5 text-[19px] font-black tracking-tight text-[#0b3436]">{x.value}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#7d8f86]">{x.sub}</p>
          </Link>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2.5 lg:hidden">
        {[
          { icon: ShoppingBag, label: bn ? 'আমার অর্ডার' : 'My Orders', to: '/dashboard/orders' },
          { icon: Wallet, label: bn ? 'ওয়ালেট' : 'Wallet', to: '/dashboard/wallet' },
          { icon: Gift, label: bn ? 'রেফার ও আয়' : 'Refer & Earn', to: '/dashboard/referral' },
          { icon: Truck, label: bn ? 'অর্ডার ট্র্যাক' : 'Track Order', to: '/dashboard/orders' },
        ].map(x => (
          <Link key={x.label} to={x.to} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white px-1 py-3.5 text-center ring-1 ring-[#dce8df]">
            <x.icon size={19} className="text-[#47665a]" />
            <span className="text-[10.5px] font-bold leading-tight text-[#0b3436]">{x.label}</span>
          </Link>
        ))}
      </div>

      {/* ---- current order tracking timeline (real latest active order) ---- */}
      {(() => {
        const active = (orders || []).find(o => !['delivered','cancelled','returned'].includes(o.status)) || (orders || [])[0];
        if (!active) return null;
        const steps = bn ? ['অর্ডার হয়েছে','নিশ্চিত','পাঠানো হয়েছে','ডেলিভারির পথে','ডেলিভারি হয়েছে']
                         : ['Ordered','Confirmed','Shipped','Out for Delivery','Delivered'];
        const idx = active.status === 'delivered' ? 4 : active.status === 'shipped' ? 3
          : ['confirmed','processing'].includes(active.status) ? 1 : 0;
        return (
          <div className="mt-3.5 rounded-2xl bg-white p-4 ring-1 ring-[#dce8df] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[14.5px] font-extrabold text-[#0b3436]">
                {bn ? 'বর্তমান অর্ডার ট্র্যাকিং' : 'Current Order Tracking'} — #{active.code}
              </h2>
              <Link to={`/dashboard/orders/${active.code}`}
                className="rounded-lg border border-[#dce8df] px-3.5 py-2 text-[12px] font-extrabold text-[#0b3436] transition hover:border-[#087f72] hover:text-[#087f72]">
                {bn ? 'ট্র্যাক করুন' : 'Track Shipment'}
              </Link>
            </div>
            <div className="mt-5 flex items-start">
              {steps.map((label, i) => (
                <div key={label} className="relative flex-1 text-center">
                  {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[9px] h-[3px] w-full rounded ${i <= idx ? 'bg-[#087f72]' : 'bg-[#dce8df]'}`} />}
                  <span className={`relative z-10 mx-auto grid h-[18px] w-[18px] place-items-center rounded-full ring-4 ring-white ${i <= idx ? 'bg-[#087f72] text-white' : 'bg-[#dce8df] text-white'}`}>
                    {i < idx || idx === 4 ? <BadgeCheck size={11} /> : <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <span className={`mt-2 block px-0.5 text-[9.5px] font-bold leading-tight sm:text-[10.5px] ${i <= idx ? 'text-[#087f72]' : 'text-[#7d8f86]'}`}>{label}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12px] font-semibold text-[#5f7269]">
              {fmtDate(active.created_at, lang)} · {fmt(active.total)} · <StatusChip status={active.status} />
            </p>
          </div>
        );
      })()}

      {/* ---- recent orders + switch to publisher (reference) ---- */}
      <div className="mt-3.5 grid gap-3.5 lg:grid-cols-[1.5fr_1fr]">
        <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#dce8df]">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="text-[14.5px] font-extrabold text-[#0b3436]">{bn ? 'সাম্প্রতিক অর্ডার' : 'Recent Orders'}</h2>
            <Link to="/dashboard/orders" className="text-[12px] font-extrabold text-[#087f72] hover:underline">{bn ? 'সব দেখুন' : 'View All'}</Link>
          </div>
          {orders && orders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-0 text-left text-[12.5px]">
                <thead><tr className="border-b border-[#eef3f0] text-[11px] uppercase tracking-wide text-[#7d8f86]">
                  <th className="px-4 py-3 font-bold">{bn ? 'অর্ডার আইডি' : 'Order ID'}</th>
                  <th className="px-3 py-3 font-bold">{bn ? 'তারিখ' : 'Date'}</th>
                  <th className="px-3 py-3 font-bold">{bn ? 'মোট' : 'Total'}</th>
                  <th className="px-3 py-3 font-bold">{bn ? 'অবস্থা' : 'Status'}</th>
                  <th className="px-4 py-3 font-bold">{bn ? 'কাজ' : 'Action'}</th>
                </tr></thead>
                <tbody>
                  {orders.slice(0, 4).map(o => (
                    <tr key={o.code} className="border-b border-[#f4f8f5] last:border-0">
                      <td className="px-4 py-3 font-extrabold text-[#0b3436]">#{o.code}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#5f7269]">{fmtDate(o.created_at, lang)}</td>
                      <td className="px-3 py-3 font-bold text-[#0b3436]">{fmt(o.total)}</td>
                      <td className="px-3 py-3"><StatusChip status={o.status} /></td>
                      <td className="px-4 py-3">
                        <Link to={`/dashboard/orders/${o.code}`} className="whitespace-nowrap rounded-lg border border-[#dce8df] px-2.5 py-1.5 text-[11px] font-extrabold text-[#0b3436] hover:border-[#087f72] hover:text-[#087f72]">
                          {bn ? 'বিস্তারিত' : 'View Details'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-[13px] font-semibold text-[#7d8f86]">
              {orders == null ? (bn ? 'লোড হচ্ছে…' : 'Loading…') : (bn ? 'এখনো কোনো অর্ডার নেই।' : 'No orders yet.')}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3.5">
          <div className="rounded-2xl bg-white p-4 ring-1 ring-[#dce8df]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-extrabold text-[#0b3436]">{bn ? 'ওয়ালেট ও রিওয়ার্ড কার্যকলাপ' : 'Wallet & Rewards Activity'}</h2>
              <button onClick={() => copy(referralLink)} className="inline-flex shrink-0 items-center gap-1 text-[11px] font-extrabold text-[#087f72] hover:underline">
                <Copy size={12} /> {bn ? 'রেফারেল লিংক' : 'Referral Link'}
              </button>
            </div>
            {walletTx.length ? (
              <ul className="mt-2 divide-y divide-[#eef3f0]">
                {walletTx.slice(0, 3).map((tx: any) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-bold text-[#0b3436]">
                        {tx.source_type === 'referral' ? (bn ? 'রেফারেল বোনাস' : 'Referral Bonus')
                          : tx.source_type === 'withdrawal' ? (bn ? 'উত্তোলন' : 'Withdrawal')
                          : tx.source?.code ? `${bn ? 'অর্ডার' : 'Order'} #${tx.source.code}` : (tx.note || tx.source_type)}
                      </span>
                      <span className="block text-[11px] font-semibold text-[#7d8f86]">{fmtDate(tx.created_at, lang)}</span>
                    </span>
                    <span className={`shrink-0 text-[12.5px] font-extrabold ${tx.source_type === 'withdrawal' ? 'text-red-600' : 'text-[#087f72]'}`}>
                      {tx.source_type === 'withdrawal' ? '−' : '+'}{fmt(Math.abs(tx.amount), 2)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-4 text-[12.5px] font-semibold text-[#7d8f86]">{bn ? 'এখনো কোনো ওয়ালেট কার্যকলাপ নেই।' : 'No wallet activity yet.'}</p>
            )}
          </div>
          <div className="flex flex-1 items-center gap-3 rounded-2xl bg-[#eef8f4] p-4 ring-1 ring-[#cfe6d7]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-[#087f72]"><TrendingUp size={20} /></span>
            <p className="min-w-0 flex-1 text-[13.5px] font-extrabold leading-snug text-[#0b3436]">
              {bn ? 'রিসেলিং শুরু করে অতিরিক্ত আয় করুন' : 'Start Reselling & Earn Extra Income'}
            </p>
            <Link to="/reseller" className="shrink-0 rounded-lg bg-[#087f72] px-3.5 py-2.5 text-[12px] font-extrabold text-white shadow transition hover:bg-[#087f72]">
              {bn ? 'পাবলিশার প্যানেল' : 'Switch to Publisher'}
            </Link>
          </div>
        </div>
      </div>

      <button
        onClick={async () => { await logout(); navigate('/'); }}
        className="mt-5 w-full rounded-[12px] bg-white py-3.5 text-[13.5px] font-bold text-red-600 ring-1 ring-[#dce8df] transition hover:bg-red-50"
      >
        {bn ? 'লগ আউট' : 'Log Out'}
      </button>
    </div>
  );
}
