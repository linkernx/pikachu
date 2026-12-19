import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight, BadgeCheck, Bell, BookOpen, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight,
  CircleHelp, Copy, CreditCard, FileClock, Heart, LayoutDashboard, Link2, MailWarning, PackageCheck,
  MapPin, Pencil, RotateCcw, Settings, ShieldCheck, ShoppingBag, Sparkles, Star, TicketPercent, TrendingUp,
  Truck, UserRound, Users, Wallet
} from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { getRecent, useAuth, useToast, useWishlist } from '../../lib/store';
import { LogoMark, StatusChip } from '../../components/ui';
import { CUSTOMER_CASHBACK_ENABLED } from '../../lib/features';

/* Purple gradient hero shared by admin view. */
function Hero({ badge, title, sub, children }: any) {
  return (
    <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0f1111] via-[#232f3e] to-[#007185] p-5 text-white shadow-[0_20px_44px_-24px_rgba(33,17,51,.65)] ring-1 ring-[#232f3e]/40 sm:p-7">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-[#f08804]/25 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-16 right-24 h-32 w-32 rounded-full bg-[#f08804]/15 blur-2xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#fdeeda] ring-1 ring-white/20">
          <Sparkles size={11} className="text-[#f08804]" /> {badge}
        </span>
        <h1 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-white/85">{sub}</p>
        {children}
      </div>
    </div>
  );
}

/* One tappable row inside a white list card (reference profile panel). */
/* Daraz-style colorful option chips, anchored in RibhLife green + gold. */
const CHIP = {
  green: 'from-[#007185] to-[#232f3e]', gold: 'from-[#febd69] to-[#f08804]',
  teal: 'from-[#37475a] to-[#232f3e]', sky: 'from-[#37475a] to-[#232f3e]',
  rose: 'from-[#37475a] to-[#232f3e]', violet: 'from-[#37475a] to-[#232f3e]',
  orange: 'from-[#febd69] to-[#f08804]',
} as const;
function Row({ to, icon: Icon, title, sub, right, color = 'green' }: any) {
  const inner = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br ${CHIP[color as keyof typeof CHIP] || CHIP.green} text-white shadow-md`}>
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-[#0f1111]">{title}</span>
        {sub && <span className="mt-0.5 block truncate text-[11.5px] text-[#767676]">{sub}</span>}
      </span>
      {right ?? <ChevronRight size={17} className="shrink-0 text-[#aab7b8]" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[#eaeded]/60';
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
    QRCode.toDataURL(referralLink, { width: 220, margin: 1, color: { dark: '#0f1111', light: '#ffffff' } })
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
            <Link to="/admin" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#febd69] to-[#f08804] px-5 py-2.5 text-[12.5px] font-extrabold text-[#0f1111] shadow-[0_10px_24px_-10px_rgba(249,99,2,.95)] transition hover:brightness-105">
              <LayoutDashboard size={15} /> {bn ? 'অ্যাডমিন প্যানেলে যান' : 'Go to Admin Panel'} <ArrowRight size={14} />
            </Link>
            <Link to="/dashboard/security" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[12.5px] font-bold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/15">
              <ShieldCheck size={15} className="text-[#febd69]" /> {t('dash.security')}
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
      {/* ---- top bar: back / My Profile / edit / bell ---- */}
      <div className="flex items-center gap-2 pb-4">
        <Link to="/" aria-label={bn ? 'হোমে ফিরুন' : 'Back to home'} className="grid h-9 w-9 place-items-center rounded-full text-[#37475a] transition hover:bg-[#eaeded]">
          <ChevronLeft size={22} />
        </Link>
        <h1 className="flex-1 text-[19px] font-extrabold tracking-tight text-[#0f1111]">{bn ? 'আমার প্রোফাইল' : 'My Profile'}</h1>
        <Link to="/dashboard/profile" aria-label={bn ? 'প্রোফাইল বদলান' : 'Edit profile'} className="grid h-9 w-9 place-items-center rounded-full text-[#37475a] transition hover:bg-[#eaeded]">
          <Pencil size={18} />
        </Link>
        <Link to="/dashboard/notifications" aria-label={t('dash.notifications')} className="grid h-9 w-9 place-items-center rounded-full text-[#37475a] transition hover:bg-[#eaeded]">
          <Bell size={19} />
        </Link>
      </div>

      {/* ---- Member ID card (real user data) ---- */}
      <div className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#0f1111] via-[#232f3e] to-[#007185] p-4 text-white shadow-[0_18px_38px_-20px_rgba(33,17,51,.75)] sm:p-5">
        <span aria-hidden className="pointer-events-none absolute -bottom-20 -right-8 h-52 w-52 rounded-full bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 right-16 h-52 w-52 rounded-full bg-[#f08804]/15" />
        <div className="relative flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[13px] font-bold">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-white p-0.5"><LogoMark className="h-full w-auto" /></span>
            {bn ? 'RibhLife মেম্বার আইডি' : 'RibhLife Member ID'}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold ring-1 ring-white/25">
            <BadgeCheck size={11} className="text-[#febd69]" />
            {bn ? 'মেম্বার · রেফারেল' : 'Member · Referral'}
          </span>
        </div>

        <div className="relative mt-4 flex items-start gap-3.5">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#febd69] to-[#f08804] text-[22px] font-extrabold text-[#0f1111] ring-2 ring-white/80">
            {user?.full_name?.charAt(0).toUpperCase() || 'R'}
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <p className="truncate text-[17px] font-extrabold leading-tight">{user?.full_name}</p>
            <p className="mt-1 text-[11.5px] text-white/85">{bn ? 'মেম্বার আইডি' : 'Member ID'}: {memberId}</p>
            <p className="text-[11.5px] text-white/85">
              {bn ? 'যোগ দিয়েছেন' : 'Join Date'}: {user?.created_at ? `${bn ? '' : 'Since '}${new Date(user.created_at).toLocaleDateString(bn ? 'bn-BD' : 'en-US', { month: 'long', year: 'numeric' })}` : '—'}
            </p>
          </div>
          {qr && (
            <button onClick={() => copy(referralLink)} className="shrink-0 text-center" aria-label={bn ? 'রেফারেল লিংক কপি করুন' : 'Copy referral link'}>
              <img src={qr} alt={bn ? 'রেফারেল QR কোড' : 'Referral QR code'} className="h-[76px] w-[76px] rounded-lg bg-white p-1" />
              <span className="mt-1 block text-[9.5px] font-semibold text-white/85">{bn ? 'স্ক্যান করে রেফার' : 'Scan to Refer'}</span>
            </button>
          )}
        </div>

        <div className="relative mt-3.5">
          {user?.email_verified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold ring-1 ring-white/25">
              <BadgeCheck size={13} className="text-[#febd69]" /> {bn ? 'ভেরিফাইড ইউজার' : 'Verified User'}
            </span>
          ) : (
            <Link to="/dashboard/security" className="inline-flex items-center gap-1.5 rounded-full bg-[#fef8f2] px-3 py-1.5 text-[11px] font-bold text-[#c7511f] ring-1 ring-[#febd69]">
              <MailWarning size={13} /> {t('dash.verifyNeeded')} →
            </Link>
          )}
        </div>
      </div>

      {/* ---- 3 stat cards (real wallet / referrals / orders) ---- */}
      <div className="mt-3.5 grid grid-cols-3 gap-2.5">
        {stats.map(s => (
          <Link key={s.label} to={s.to} className="rounded-[14px] bg-white p-3.5 ring-1 ring-[#d5d9d9]/80 transition hover:ring-[#d5d9d9]">
            <s.icon size={20} className="text-[#f08804]" />
            <p className="mt-2 truncate text-[15px] font-extrabold tracking-tight text-[#0f1111]">{s.value}</p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-[#767676]">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* ---- Wishlist / Vouchers counts (real) ---- */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <Link to="/dashboard/wishlist" className="flex items-center gap-2.5 rounded-[14px] bg-white px-3.5 py-3 ring-1 ring-[#d5d9d9]/80 transition hover:ring-[#d5d9d9]">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-[#37475a] to-[#232f3e] text-white shadow-md"><Heart size={17} /></span>
          <span className="text-[12.5px] font-bold text-[#0f1111]">
            {wish.ids.length} {bn ? 'উইশলিস্ট' : 'Wishlist'}
          </span>
          <ChevronRight size={16} className="ml-auto shrink-0 text-[#aab7b8]" />
        </Link>
        <Link to="/dashboard/coupons" className="flex items-center gap-2.5 rounded-[14px] bg-white px-3.5 py-3 ring-1 ring-[#d5d9d9]/80 transition hover:ring-[#d5d9d9]">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-[#febd69] to-[#f08804] text-white shadow-md"><TicketPercent size={17} /></span>
          <span className="text-[12.5px] font-bold text-[#0f1111]">
            {voucherCount == null ? '—' : voucherCount} {bn ? 'ভাউচার' : 'Vouchers'}
          </span>
          <ChevronRight size={16} className="ml-auto shrink-0 text-[#aab7b8]" />
        </Link>
      </div>

      {/* ---- My Orders by status (real counts, Daraz-style tiles) ---- */}
      <div className="mb-2 mt-6 flex items-center justify-between">
        <h2 className="text-[15px] font-extrabold text-[#0f1111]">{bn ? 'আমার অর্ডার' : 'My Orders'}</h2>
        <Link to="/dashboard/orders" className="flex items-center gap-0.5 text-[12px] font-bold text-[#f08804]">
          {bn ? 'সব অর্ডার' : 'View All Orders'} <ChevronRight size={14} />
        </Link>
      </div>
      <div className="rounded-[14px] bg-white px-2 py-3.5 ring-1 ring-[#d5d9d9]/80">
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
                <span className={`relative grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${CHIP[s.color as keyof typeof CHIP] || CHIP.green} text-white shadow-md`}>
                  <s.icon size={21} />
                  {n > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#f08804] px-1 text-[10px] font-extrabold text-[#0f1111] ring-2 ring-white">{n}</span>
                  )}
                </span>
                <span className="text-[10.5px] font-semibold leading-tight text-[#565959]">{s.label}</span>
              </Link>
            );
          })}
        </div>
        {orders && orders.length > 0 && (
          <Link to={`/dashboard/orders/${orders[0].code}`} className="mt-3.5 flex items-center gap-2.5 rounded-[10px] bg-[#eaeded] px-3 py-2.5 transition hover:bg-[#eaeded]/60">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-bold text-[#0f1111]">
                {bn ? 'সর্বশেষ অর্ডার' : 'Latest order'} {orders[0].code}
              </span>
              <span className="block text-[11px] text-[#767676]">{fmtDate(orders[0].created_at, lang)} · {fmt(orders[0].total)}</span>
            </span>
            <StatusChip status={orders[0].status} />
            <ChevronRight size={16} className="shrink-0 text-[#aab7b8]" />
          </Link>
        )}
      </div>

      {/* ---- Recently Viewed (real products opened on this device) ---- */}
      {recent.length > 0 && (
        <>
          <div className="mb-2 mt-6 flex items-center justify-between">
            <h2 className="text-[15px] font-extrabold text-[#0f1111]">{bn ? 'সম্প্রতি দেখা' : 'Recently Viewed'}</h2>
            <Link to="/reseller" className="flex items-center gap-0.5 text-[12px] font-bold text-[#f08804]">
              {bn ? 'আরও দেখুন' : 'View More'} <ChevronRight size={14} />
            </Link>
          </div>
          <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {recent.map((p: any) => {
              const pct = p.price > 0 && p.cashback ? Math.round((p.cashback / p.price) * 100) : 0;
              return (
                <Link key={p.id} to={`/product/${p.slug}`} className="w-[118px] shrink-0 overflow-hidden rounded-[14px] bg-white ring-1 ring-[#d5d9d9]/80 transition hover:ring-[#d5d9d9]">
                  <span className="relative block aspect-square bg-[#eaeded]">
                    {p.images?.[0] && <img src={p.images[0]} alt={pick(p, 'name')} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                    {CUSTOMER_CASHBACK_ENABLED && pct > 0 && (
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-[#f08804] px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">{pct}% {bn ? 'ক্যাশব্যাক' : 'Cashback'}</span>
                    )}
                  </span>
                  <span className="block p-2.5">
                    <span className="line-clamp-2 min-h-[28px] text-[11px] font-semibold leading-snug text-[#37475a]">{pick(p, 'name')}</span>
                    <span className="mt-1 block text-[12.5px] font-extrabold text-[#f08804]">
                      {p.price > 0 ? fmt(p.price) : (bn ? 'দাম পার্টনার সাইটে' : 'Price at partner')}
                      {p.old_price > p.price && <span className="ml-1 text-[10px] font-semibold text-[#767676] line-through">{fmt(p.old_price)}</span>}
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
          <Link key={s.label} to={s.to} className="flex flex-col items-center gap-1.5 rounded-[14px] bg-white px-1 py-3.5 text-center ring-1 ring-[#d5d9d9]/80 transition hover:ring-[#d5d9d9]">
            <span className={`grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${CHIP[s.color as keyof typeof CHIP] || CHIP.green} text-white shadow-md`}><s.icon size={19} /></span>
            <span className="text-[10.5px] font-semibold leading-tight text-[#565959]">{s.label}</span>
          </Link>
        ))}
      </div>

      {/* ---- My Earnings & Referrals ---- */}
      <h2 className="mb-2 mt-6 text-[15px] font-extrabold text-[#0f1111]">{CUSTOMER_CASHBACK_ENABLED ? (bn ? 'আমার আয় ও রেফারেল' : 'My Earnings & Referrals') : (bn ? 'রেফারেল' : 'Referrals')}</h2>
      <div className="divide-y divide-[#d5d9d9] overflow-hidden rounded-[14px] bg-white ring-1 ring-[#d5d9d9]/80">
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
            <button onClick={() => copy(referralLink)} aria-label={bn ? 'রেফারেল লিংক কপি করুন' : 'Copy referral link'} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#767676] transition hover:bg-[#eaeded] hover:text-[#0f1111]">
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
            : <ChevronRight size={17} className="shrink-0 text-[#aab7b8]" />}
        />}
        <Row
          to="/dashboard/referral"
          icon={TrendingUp} color="violet"
          title={bn ? 'অ্যাফিলিয়েট পারফরম্যান্স ও কমিশন' : 'Affiliate Performance & Commission'}
        />
      </div>

      {/* ---- Account & Orders ---- */}
      <h2 className="mb-2 mt-6 text-[15px] font-extrabold text-[#0f1111]">{bn ? 'অ্যাকাউন্ট ও অর্ডার' : 'Account & Orders'}</h2>
      <div className="divide-y divide-[#d5d9d9] overflow-hidden rounded-[14px] bg-white ring-1 ring-[#d5d9d9]/80">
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
        className="mt-5 w-full rounded-[12px] bg-white py-3.5 text-[13.5px] font-bold text-red-600 ring-1 ring-[#d5d9d9] transition hover:bg-red-50"
      >
        {bn ? 'লগ আউট' : 'Log Out'}
      </button>
    </div>
  );
}
