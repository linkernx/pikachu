import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight, BadgeCheck, Bell, BookOpen, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight,
  CircleHelp, Copy, CreditCard, FileClock, Heart, LayoutDashboard, Link2, MailWarning, PackageCheck,
  MapPin, Pencil, RotateCcw, Settings, ShieldCheck, ShoppingBag, Sparkles, Star, TicketPercent, TrendingUp,
  Truck, UserRound, Users, Wallet, Gift, PackageSearch
} from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { getRecent, useAuth, useToast, useWishlist } from '../../lib/store';
import { LogoMark, StatusChip } from '../../components/ui';
import { CUSTOMER_CASHBACK_ENABLED } from '../../lib/features';

/* Purple gradient hero shared by admin view. */
function Hero({ badge, title, sub, children }: any) {
  return (
    <div className="relative overflow-hidden rounded-[12px] bg-white p-5 text-[#0b2e23] shadow-[0_1px_3px_rgba(11,46,35,.07)] ring-1 ring-[#dce8df] sm:p-7">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-[#0a7a4b]/25 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-16 right-24 h-32 w-32 rounded-full bg-[#0a7a4b]/15 blur-2xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f4ec] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0a7a4b] ring-1 ring-[#cfe6d7]">
          <Sparkles size={11} className="text-[#0a7a4b]" /> {badge}
        </span>
        <h1 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-[#5f7269]">{sub}</p>
        {children}
      </div>
    </div>
  );
}

/* One tappable row inside a white list card (reference profile panel). */
/* Daraz-style colorful option chips, anchored in RibhLife green + gold. */
const CHIP = {
  green: 'from-[#e6f4ec] to-[#e6f4ec]', gold: 'from-[#e6f4ec] to-[#e6f4ec]',
  teal: 'from-[#e6f4ec] to-[#e6f4ec]', sky: 'from-[#e6f4ec] to-[#e6f4ec]',
  rose: 'from-[#e6f4ec] to-[#e6f4ec]', violet: 'from-[#e6f4ec] to-[#e6f4ec]',
  orange: 'from-[#e6f4ec] to-[#e6f4ec]',
} as const;
function Row({ to, icon: Icon, title, sub, right, color = 'green' }: any) {
  const inner = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br ${CHIP[color as keyof typeof CHIP] || CHIP.green} text-[#0a7a4b]`}>
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-[#0b2e23]">{title}</span>
        {sub && <span className="mt-0.5 block truncate text-[11.5px] text-[#7d8f86]">{sub}</span>}
      </span>
      {right ?? <ChevronRight size={17} className="shrink-0 text-[#b9ccc0]" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[#eef6f1]/60';
  return to ? <Link to={to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

export default function Overview() {
  const { t, lang, fmt, pick } = useLang();
  const { user, logout } = useAuth();
  const wish = useWishlist();
  const { push } = useToast();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [referral, setReferral] = useState<any | null>(null);
  const [qr, setQr] = useState('');
  const [voucherCount, setVoucherCount] = useState<number | null>(null);
  const [recent, setRecent] = useState<any[]>([]);

  const bn = lang === 'bn';
  const referralLink = user ? `${window.location.origin}/register?ref=${user.referral_code}` : '';

  useEffect(() => {
    if (user?.role === 'admin') { setOrders([]); return; }
    api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
    api.get('/api/referral').then(setReferral).catch(() => setReferral(null));
    /* Real voucher count from the same source as the Vouchers page. */
    api.get<any>('/api/home')
      .then(d => setVoucherCount((d.sections?.find((x: any) => x.kind === 'vouchers')?.items || []).length))
      .catch(() => setVoucherCount(null));
    /* Recently viewed: real products this device actually opened. */
    const slugs = getRecent().slice(0, 8);
    if (slugs.length) {
      Promise.all(slugs.map(s => api.get(`/api/products/${s}`).catch(() => null)))
        .then(items => setRecent(items.filter((x: any) => x && x.product_type !== 'affiliate')));
    }
  }, [user?.role]);

  /* Real QR of the customer's own referral link — scan to refer. */
  useEffect(() => {
    if (!referralLink) return;
    QRCode.toDataURL(referralLink, { width: 220, margin: 1, color: { dark: '#0b2e23', light: '#ffffff' } })
      .then(setQr).catch(() => setQr(''));
  }, [referralLink]);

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
            <Link to="/admin" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8fd0ae] to-[#0a7a4b] px-5 py-2.5 text-[12.5px] font-extrabold text-[#0b2e23] shadow-[0_1px_3px_rgba(11,46,35,.07)] transition hover:brightness-105">
              <LayoutDashboard size={15} /> {bn ? 'অ্যাডমিন প্যানেলে যান' : 'Go to Admin Panel'} <ArrowRight size={14} />
            </Link>
            <Link to="/dashboard/security" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[12.5px] font-bold text-[#0b2e23] ring-1 ring-[#dce8df] transition hover:bg-[#f4faf6]">
              <ShieldCheck size={15} className="text-[#0a7a4b]" /> {t('dash.security')}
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
  const totalCashback = (user?.wallet?.available ?? 0) + (user?.wallet?.pending ?? 0);
  const friends = referral?.referred_signups?.length;
  const stats = [
    CUSTOMER_CASHBACK_ENABLED ? { icon: Wallet, color: 'orange', value: fmt(totalCashback, 2), label: bn ? 'মোট ক্যাশব্যাক' : 'Total Cashback', to: '/dashboard/wallet' } : { icon: TicketPercent, color: 'orange', value: voucherCount == null ? '—' : `${voucherCount}`, label: bn ? 'কুপন' : 'Coupons', to: '/dashboard/coupons' },
    { icon: Users, value: friends == null ? '—' : `${friends} ${bn ? 'জন' : 'Friends'}`, label: bn ? 'মোট রেফারেল' : 'Total Referrals', to: '/dashboard/referral' },
    { icon: ShoppingBag, color: 'sky', value: orders == null ? '—' : `${orders.length} ${bn ? 'টি' : 'Orders'}`, label: bn ? 'সরাসরি অর্ডার' : 'Direct Orders', to: '/dashboard/orders' }
  ];

  return (
    <div className="w-full">
      {/* ---- reference 16929: welcome + refer pill ---- */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
        <div>
          <h1 className="text-[22px] font-black tracking-tight text-[#0b2e23] sm:text-[26px]">
            {bn ? `আবার স্বাগতম, ${user?.full_name?.split(' ')[0] || ''}!` : `Welcome back, ${user?.full_name?.split(' ')[0] || ''}!`} 👋
          </h1>
          <p className="mt-1 text-[13px] text-[#5f7269]">
            {bn ? 'অর্ডার দেখুন, ডেলিভারি ট্র্যাক করুন আর রিসেলার আয় দেখুন।' : 'Manage your orders, track shipments, and earn reseller bonuses.'}
          </p>
          <p className="mt-1 text-[11.5px] font-semibold text-[#7d8f86]">
            ID: {memberId}
            {user?.email_verified && <span className="ml-2 inline-flex items-center gap-1 font-extrabold text-[#0a7a4b]"><BadgeCheck size={12} />{bn ? 'ভেরিফাইড মেম্বার' : 'Verify Member'}</span>}
          </p>
        </div>
        <Link to="/dashboard/referral"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0a9d58] px-4 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-[#0a9d58]/25 transition hover:bg-[#087f72]">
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
          { icon: TicketPercent, label: bn ? 'কুপন' : 'Coupons', value: voucherCount == null ? '—' : `${voucherCount}`,
            sub: bn ? 'ব্যবহারযোগ্য ভাউচার' : 'available vouchers', to: '/dashboard/coupons' },
          { icon: Heart, label: bn ? 'উইশলিস্ট' : 'Wishlist Items', value: `${wish.ids.length} ${bn ? 'টি' : 'Items'}`,
            sub: bn ? 'সেভ করা পণ্য' : 'saved products', to: '/dashboard/wishlist' },
          { icon: Gift, label: bn ? 'রেফারেল' : 'Referrals', value: friends == null ? '—' : `${friends}`,
            sub: bn ? 'সফল রেফারেল' : 'successful referrals', to: '/dashboard/referral' },
        ].map(x => (
          <Link key={x.label} to={x.to} className="rounded-2xl bg-white p-4 ring-1 ring-[#dce8df] transition hover:ring-[#0a9d58]/50">
            <x.icon size={20} className="text-[#47665a]" />
            <p className="mt-3 text-[12px] font-semibold text-[#5f7269]">{x.label}</p>
            <p className="mt-0.5 text-[19px] font-black tracking-tight text-[#0b2e23]">{x.value}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#7d8f86]">{x.sub}</p>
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
              <h2 className="text-[14.5px] font-extrabold text-[#0b2e23]">
                {bn ? 'বর্তমান অর্ডার ট্র্যাকিং' : 'Current Order Tracking'} — #{active.code}
              </h2>
              <Link to={`/dashboard/orders/${active.code}`}
                className="rounded-lg border border-[#dce8df] px-3.5 py-2 text-[12px] font-extrabold text-[#0b2e23] transition hover:border-[#0a9d58] hover:text-[#0a7a4b]">
                {bn ? 'ট্র্যাক করুন' : 'Track Shipment'}
              </Link>
            </div>
            <div className="mt-5 flex items-start">
              {steps.map((label, i) => (
                <div key={label} className="relative flex-1 text-center">
                  {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[9px] h-[3px] w-full rounded ${i <= idx ? 'bg-[#0a9d58]' : 'bg-[#dce8df]'}`} />}
                  <span className={`relative z-10 mx-auto grid h-[18px] w-[18px] place-items-center rounded-full ring-4 ring-white ${i <= idx ? 'bg-[#0a9d58] text-white' : 'bg-[#dce8df] text-white'}`}>
                    {i < idx || idx === 4 ? <BadgeCheck size={11} /> : <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <span className={`mt-2 block px-0.5 text-[9.5px] font-bold leading-tight sm:text-[10.5px] ${i <= idx ? 'text-[#0a7a4b]' : 'text-[#7d8f86]'}`}>{label}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12px] font-semibold text-[#5f7269]">
              {fmtDate(active.created_at, lang)} · {fmt(active.total)} · <StatusChip status={active.status} />
            </p>
          </div>
        );
      })()}

      {/* ---- recent orders + switch to reseller (reference) ---- */}
      <div className="mt-3.5 grid gap-3.5 lg:grid-cols-[1.5fr_1fr]">
        <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#dce8df]">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="text-[14.5px] font-extrabold text-[#0b2e23]">{bn ? 'সাম্প্রতিক অর্ডার' : 'Recent Orders'}</h2>
            <Link to="/dashboard/orders" className="text-[12px] font-extrabold text-[#0a7a4b] hover:underline">{bn ? 'সব দেখুন' : 'View All'}</Link>
          </div>
          {orders && orders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[430px] text-left text-[12.5px]">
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
                      <td className="px-4 py-3 font-extrabold text-[#0b2e23]">#{o.code}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#5f7269]">{fmtDate(o.created_at, lang)}</td>
                      <td className="px-3 py-3 font-bold text-[#0b2e23]">{fmt(o.total)}</td>
                      <td className="px-3 py-3"><StatusChip status={o.status} /></td>
                      <td className="px-4 py-3">
                        <Link to={`/dashboard/orders/${o.code}`} className="whitespace-nowrap rounded-lg border border-[#dce8df] px-2.5 py-1.5 text-[11px] font-extrabold text-[#0b2e23] hover:border-[#0a9d58] hover:text-[#0a7a4b]">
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
            <h2 className="text-[14.5px] font-extrabold text-[#0b2e23]">{bn ? 'রেফারেল লিংক' : 'Referral Link'}</h2>
            <div className="mt-3 flex items-center gap-3">
              {qr && <img src={qr} alt={bn ? 'রেফারেল QR কোড' : 'Referral QR code'} className="h-[72px] w-[72px] rounded-lg ring-1 ring-[#dce8df]" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold text-[#47665a]">{user?.referral_code}</p>
                <button onClick={() => copy(referralLink)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#e6f4ec] px-3 py-2 text-[12px] font-extrabold text-[#0a7a4b] transition hover:bg-[#d3ecdd]">
                  <Copy size={13} /> {bn ? 'লিংক কপি করুন' : 'Copy Link'}
                </button>
              </div>
            </div>
          </div>
          <div className="flex flex-1 items-center gap-3 rounded-2xl bg-[#eef8f4] p-4 ring-1 ring-[#cfe6d7]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-[#0a9d58]"><TrendingUp size={20} /></span>
            <p className="min-w-0 flex-1 text-[13.5px] font-extrabold leading-snug text-[#0b2e23]">
              {bn ? 'রিসেলিং শুরু করে অতিরিক্ত আয় করুন' : 'Start Reselling & Earn Extra Income'}
            </p>
            <Link to="/reseller" className="shrink-0 rounded-lg bg-[#0a9d58] px-3.5 py-2.5 text-[12px] font-extrabold text-white shadow transition hover:bg-[#087f72]">
              {bn ? 'রিসেলার প্যানেল' : 'Switch to Reseller'}
            </Link>
          </div>
        </div>
      </div>

      {/* ---- My Orders by status (real counts, Daraz-style tiles) ---- */}
      <div className="mb-2 mt-6 flex items-center justify-between">
        <h2 className="text-[15px] font-extrabold text-[#0b2e23]">{bn ? 'আমার অর্ডার' : 'My Orders'}</h2>
        <Link to="/dashboard/orders" className="flex items-center gap-0.5 text-[12px] font-bold text-[#0a7a4b]">
          {bn ? 'সব অর্ডার' : 'View All Orders'} <ChevronRight size={14} />
        </Link>
      </div>
      <div className="rounded-[10px] bg-white px-2 py-3.5 ring-1 ring-[#dce8df]/80">
        <div className="grid grid-cols-5">
          {[
            { icon: Wallet, color: 'orange', label: bn ? 'পেমেন্ট বাকি' : 'To Pay', filter: 'to_pay', statuses: ['pending_payment', 'payment_verification'] },
            { icon: ShoppingBag, color: 'sky', label: bn ? 'পাঠানো হবে' : 'To Ship', filter: 'to_ship', statuses: ['confirmed', 'processing'] },
            { icon: Truck, color: 'teal', label: bn ? 'পাবেন' : 'To Receive', filter: 'to_receive', statuses: ['shipped'] },
            { icon: PackageCheck, color: 'green', label: bn ? 'ডেলিভার্ড' : 'Delivered', filter: 'delivered', statuses: ['delivered'] },
            { icon: RotateCcw, color: 'rose', label: bn ? 'রিটার্ন ও বাতিল' : 'Returns & Cancellations', filter: 'returns', statuses: ['returned', 'cancelled'] }
          ].map(s => {
            const n = orders == null ? 0 : orders.filter(o => s.statuses.includes(o.status)).length;
            return (
              <Link key={s.filter} to={`/dashboard/orders?filter=${s.filter}`} className="flex flex-col items-center gap-1.5 px-1 text-center">
                <span className={`relative grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${CHIP[s.color as keyof typeof CHIP] || CHIP.green} text-[#0a7a4b]`}>
                  <s.icon size={21} />
                  {n > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#0a7a4b] px-1 text-[10px] font-extrabold text-[#0b2e23] ring-2 ring-white">{n}</span>
                  )}
                </span>
                <span className="text-[10.5px] font-semibold leading-tight text-[#5f7269]">{s.label}</span>
              </Link>
            );
          })}
        </div>
        {orders && orders.length > 0 && (
          <Link to={`/dashboard/orders/${orders[0].code}`} className="mt-3.5 flex items-center gap-2.5 rounded-[10px] bg-[#eef6f1] px-3 py-2.5 transition hover:bg-[#eef6f1]/60">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-bold text-[#0b2e23]">
                {bn ? 'সর্বশেষ অর্ডার' : 'Latest order'} {orders[0].code}
              </span>
              <span className="block text-[11px] text-[#7d8f86]">{fmtDate(orders[0].created_at, lang)} · {fmt(orders[0].total)}</span>
            </span>
            <StatusChip status={orders[0].status} />
            <ChevronRight size={16} className="shrink-0 text-[#b9ccc0]" />
          </Link>
        )}
      </div>

      {/* ---- Recently Viewed (real products opened on this device) ---- */}
      {recent.length > 0 && (
        <>
          <div className="mb-2 mt-6 flex items-center justify-between">
            <h2 className="text-[15px] font-extrabold text-[#0b2e23]">{bn ? 'সম্প্রতি দেখা' : 'Recently Viewed'}</h2>
            <Link to="/reseller" className="flex items-center gap-0.5 text-[12px] font-bold text-[#0a7a4b]">
              {bn ? 'আরও দেখুন' : 'View More'} <ChevronRight size={14} />
            </Link>
          </div>
          <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {recent.map((p: any) => {
              const pct = p.price > 0 && p.cashback ? Math.round((p.cashback / p.price) * 100) : 0;
              return (
                <Link key={p.id} to={`/product/${p.slug}`} className="w-[118px] shrink-0 overflow-hidden rounded-[10px] bg-white ring-1 ring-[#dce8df]/80 transition hover:ring-[#dce8df]">
                  <span className="relative block aspect-square bg-[#eef6f1]">
                    {p.images?.[0] && <img src={p.images[0]} alt={pick(p, 'name')} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                    {CUSTOMER_CASHBACK_ENABLED && pct > 0 && (
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-[#0a7a4b] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">{pct}% {bn ? 'ক্যাশব্যাক' : 'Cashback'}</span>
                    )}
                  </span>
                  <span className="block p-2.5">
                    <span className="line-clamp-2 min-h-[28px] text-[11px] font-semibold leading-snug text-[#47665a]">{pick(p, 'name')}</span>
                    <span className="mt-1 block text-[12.5px] font-extrabold text-[#0a7a4b]">
                      {p.price > 0 ? fmt(p.price) : (bn ? 'দাম পার্টনার সাইটে' : 'Price at partner')}
                      {p.old_price > p.price && <span className="ml-1 text-[10px] font-semibold text-[#7d8f86] line-through">{fmt(p.old_price)}</span>}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      {/* ---- Quick shortcuts: Help / Reviews / Payment / Vouchers ---- */}
      <div className="mt-6 grid grid-cols-4 gap-2.5">
        {[
          { icon: CircleHelp, color: 'sky', label: bn ? 'হেল্প সেন্টার' : 'Help Center', to: '/help' },
          { icon: Star, color: 'gold', label: bn ? 'আমার রিভিউ' : 'My Reviews', to: '/dashboard/orders?filter=delivered' },
          { icon: CreditCard, color: 'violet', label: bn ? 'পেমেন্ট অপশন' : 'Payment Options', to: '/dashboard/wallet' },
          { icon: TicketPercent, color: 'orange', label: bn ? 'কুপন' : 'Coupons', to: '/dashboard/coupons' }
        ].map(s => (
          <Link key={s.label} to={s.to} className="flex flex-col items-center gap-1.5 rounded-[10px] bg-white px-1 py-3.5 text-center ring-1 ring-[#dce8df]/80 transition hover:ring-[#dce8df]">
            <span className={`grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${CHIP[s.color as keyof typeof CHIP] || CHIP.green} text-[#0a7a4b]`}><s.icon size={19} /></span>
            <span className="text-[10.5px] font-semibold leading-tight text-[#5f7269]">{s.label}</span>
          </Link>
        ))}
      </div>

      {/* ---- My Earnings & Referrals ---- */}
      <h2 className="mb-2 mt-6 text-[15px] font-extrabold text-[#0b2e23]">{CUSTOMER_CASHBACK_ENABLED ? (bn ? 'আমার আয় ও রেফারেল' : 'My Earnings & Referrals') : (bn ? 'রেফারেল' : 'Referrals')}</h2>
      <div className="divide-y divide-[#dce8df] overflow-hidden rounded-[10px] bg-white ring-1 ring-[#dce8df]/80">
        {CUSTOMER_CASHBACK_ENABLED && <Row
          to="/dashboard/wallet"
          icon={Wallet} color="green"
          title={bn ? 'ক্যাশব্যাক ওয়ালেট' : 'Cashback Wallet'}
          sub={`${bn ? 'ব্যালান্স' : 'Balance'} ${fmt(user?.wallet?.available ?? 0, 2)} · ${bn ? 'পেন্ডিং' : 'Pending'} ${fmt(user?.wallet?.pending ?? 0, 2)}`}
        />}
        <Row
          icon={Link2} color="sky"
          title={bn ? 'রেফারেল কোড ও লিংক' : 'Referral Code & Link'}
          sub={`${user?.referral_code || ''} · ${referralLink.replace(/^https?:\/\//, '')}`}
          right={
            <button onClick={() => copy(referralLink)} aria-label={bn ? 'রেফারেল লিংক কপি করুন' : 'Copy referral link'} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#7d8f86] transition hover:bg-[#eef6f1] hover:text-[#0b2e23]">
              <Copy size={17} />
            </button>
          }
        />
        {CUSTOMER_CASHBACK_ENABLED && <Row
          to="/dashboard/wallet"
          icon={Wallet} color="gold"
          title={bn ? 'উইথড্রয়াল মেথড' : 'Withdrawal Methods'}
          sub={user?.pay_type
            ? `${user.pay_type} ${bn ? 'যোগ করা আছে' : 'connected'}`
            : (bn ? 'এখনো যোগ করা হয়নি — ওয়ালেটে যোগ করুন' : 'Not set yet — add it in Wallet')}
          right={user?.pay_type
            ? <span className="shrink-0 rounded-md bg-[#e2136e] px-2 py-1 text-[10px] font-extrabold text-white">{user.pay_type}</span>
            : <ChevronRight size={17} className="shrink-0 text-[#b9ccc0]" />}
        />}
        <Row
          to="/dashboard/referral"
          icon={TrendingUp} color="violet"
          title={bn ? 'অ্যাফিলিয়েট পারফরম্যান্স ও কমিশন' : 'Affiliate Performance & Commission'}
        />
      </div>

      {/* ---- Account & Orders ---- */}
      <h2 className="mb-2 mt-6 text-[15px] font-extrabold text-[#0b2e23]">{bn ? 'অ্যাকাউন্ট ও অর্ডার' : 'Account & Orders'}</h2>
      <div className="divide-y divide-[#dce8df] overflow-hidden rounded-[10px] bg-white ring-1 ring-[#dce8df]/80">
        <Row to="/dashboard/profile" icon={UserRound} color="teal" title={bn ? 'ব্যক্তিগত তথ্য' : 'Personal Information'} />
        <Row to="/dashboard/wishlist" icon={Heart} color="rose" title={bn ? 'উইশলিস্ট' : 'Wishlist'} sub={`${wish.ids.length} ${bn ? 'পণ্য' : 'items'}`} />
        <Row to="/dashboard/coupons" icon={TicketPercent} color="orange" title={bn ? 'আমার কুপন' : 'My Coupons'} />
        <Row to="/dashboard/addresses" icon={MapPin} color="orange" title={bn ? 'আমার ঠিকানা' : 'My Addresses'} sub={bn ? 'সেভ করা শিপিং ঠিকানা' : 'Saved shipping addresses'} />
        <Row to="/dashboard/orders" icon={FileClock} color="sky" title={bn ? 'অর্ডার ট্র্যাকিং ও ইতিহাস' : 'Order Tracking & History'} />
        <Row to="/dashboard/book-requests" icon={BookOpen} color="violet" title={t('br.myRequests')} />
        <Row to="/dashboard/settings" icon={Settings} color="rose" title={bn ? 'সেটিংস ও সিকিউরিটি' : 'Settings & Security'} />
        <Row to="/dashboard/support" icon={CircleHelp} color="gold" title={bn ? 'কাস্টমার সাপোর্ট' : 'Customer Support'} sub={bn ? 'অর্ডার সমস্যা জানান ও উত্তর দেখুন' : 'Report an order issue and see replies'} />
        <Row to="/help" icon={CircleHelp} color="gold" title={bn ? 'হেল্প ও FAQ' : 'Help & FAQ'} />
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
