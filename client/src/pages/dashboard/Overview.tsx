import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight, BadgeCheck, Bell, BookOpen, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight,
  CircleHelp, Copy, FileClock, LayoutDashboard, Link2, MailWarning, Pencil, Settings,
  ShieldCheck, ShoppingBag, Sparkles, TrendingUp, UserRound, Users, Wallet
} from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth, useToast } from '../../lib/store';

/* Premium green + gold hero shared by admin view. */
function Hero({ badge, title, sub, children }: any) {
  return (
    <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0a5a3c] via-[#07402c] to-[#04281c] p-5 text-white shadow-[0_20px_44px_-24px_rgba(7,64,44,.7)] ring-1 ring-[#c9a24b]/40 sm:p-7">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-[#c9a24b]/25 blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-16 right-24 h-32 w-32 rounded-full bg-[#c9a24b]/15 blur-2xl" />
      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f3ecd4] ring-1 ring-white/20">
          <Sparkles size={11} className="text-[#c9a24b]" /> {badge}
        </span>
        <h1 className="mt-3 text-[22px] font-extrabold leading-tight tracking-tight sm:text-[28px]">{title}</h1>
        <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-emerald-50/85">{sub}</p>
        {children}
      </div>
    </div>
  );
}

/* One tappable row inside a white list card (reference profile panel). */
function Row({ to, icon: Icon, title, sub, right }: any) {
  const inner = (
    <>
      <Icon size={19} className="shrink-0 text-[#0a5a3c]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-slate-800">{title}</span>
        {sub && <span className="mt-0.5 block truncate text-[11.5px] text-slate-400">{sub}</span>}
      </span>
      {right ?? <ChevronRight size={17} className="shrink-0 text-slate-300" />}
    </>
  );
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-emerald-50/60';
  return to ? <Link to={to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

export default function Overview() {
  const { t, lang, fmt } = useLang();
  const { user, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [referral, setReferral] = useState<any | null>(null);
  const [qr, setQr] = useState('');

  const bn = lang === 'bn';
  const referralLink = user ? `${window.location.origin}/register?ref=${user.referral_code}` : '';

  useEffect(() => {
    if (user?.role === 'admin') { setOrders([]); return; }
    api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
    api.get('/api/referral').then(setReferral).catch(() => setReferral(null));
  }, [user?.role]);

  /* Real QR of the customer's own referral link — scan to refer. */
  useEffect(() => {
    if (!referralLink) return;
    QRCode.toDataURL(referralLink, { width: 220, margin: 1, color: { dark: '#04281c', light: '#ffffff' } })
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
            <Link to="/admin" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#e8cf8f] to-[#c9a24b] px-5 py-2.5 text-[12.5px] font-extrabold text-[#04281c] shadow-[0_10px_24px_-10px_rgba(201,162,75,.95)] transition hover:brightness-105">
              <LayoutDashboard size={15} /> {bn ? 'অ্যাডমিন প্যানেলে যান' : 'Go to Admin Panel'} <ArrowRight size={14} />
            </Link>
            <Link to="/dashboard/security" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-[12.5px] font-bold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/15">
              <ShieldCheck size={15} className="text-[#e8cf8f]" /> {t('dash.security')}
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
    { icon: Wallet, value: fmt(totalCashback, 2), label: bn ? 'মোট ক্যাশব্যাক' : 'Total Cashback', to: '/dashboard/wallet' },
    { icon: Users, value: friends == null ? '—' : `${friends} ${bn ? 'জন' : 'Friends'}`, label: bn ? 'মোট রেফারেল' : 'Total Referrals', to: '/dashboard/referral' },
    { icon: ShoppingBag, value: orders == null ? '—' : `${orders.length} ${bn ? 'টি' : 'Orders'}`, label: bn ? 'সরাসরি অর্ডার' : 'Direct Orders', to: '/dashboard/orders' }
  ];

  return (
    <div className="w-full">
      {/* ---- top bar: back / My Profile / edit / bell ---- */}
      <div className="flex items-center gap-2 pb-4">
        <Link to="/" aria-label={bn ? 'হোমে ফিরুন' : 'Back to home'} className="grid h-9 w-9 place-items-center rounded-full text-slate-700 transition hover:bg-emerald-50">
          <ChevronLeft size={22} />
        </Link>
        <h1 className="flex-1 text-[19px] font-extrabold tracking-tight text-slate-900">{bn ? 'আমার প্রোফাইল' : 'My Profile'}</h1>
        <Link to="/dashboard/profile" aria-label={bn ? 'প্রোফাইল বদলান' : 'Edit profile'} className="grid h-9 w-9 place-items-center rounded-full text-slate-700 transition hover:bg-emerald-50">
          <Pencil size={18} />
        </Link>
        <Link to="/dashboard/notifications" aria-label={t('dash.notifications')} className="grid h-9 w-9 place-items-center rounded-full text-slate-700 transition hover:bg-emerald-50">
          <Bell size={19} />
        </Link>
      </div>

      {/* ---- Member ID card (real user data) ---- */}
      <div className="relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#0e8a5f] via-[#076b4a] to-[#04382e] p-4 text-white shadow-[0_18px_38px_-20px_rgba(7,64,44,.75)] sm:p-5">
        <span aria-hidden className="pointer-events-none absolute -bottom-20 -right-8 h-52 w-52 rounded-full bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 right-16 h-52 w-52 rounded-full bg-[#c9a24b]/15" />
        <div className="relative flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[13px] font-bold">
            <ChartNoAxesColumnIncreasing size={16} className="text-[#e8cf8f]" />
            {bn ? 'RibhLife মেম্বার আইডি' : 'RibhLife Member ID'}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold ring-1 ring-white/25">
            <BadgeCheck size={11} className="text-[#e8cf8f]" />
            {bn ? 'মেম্বার · রেফারেল' : 'Member · Referral'}
          </span>
        </div>

        <div className="relative mt-4 flex items-start gap-3.5">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#e8cf8f] to-[#c9a24b] text-[22px] font-extrabold text-[#04281c] ring-2 ring-white/80">
            {user?.full_name?.charAt(0).toUpperCase() || 'R'}
          </span>
          <div className="min-w-0 flex-1 pt-1">
            <p className="truncate text-[17px] font-extrabold leading-tight">{user?.full_name}</p>
            <p className="mt-1 text-[11.5px] text-emerald-50/85">{bn ? 'মেম্বার আইডি' : 'Member ID'}: {memberId}</p>
            <p className="text-[11.5px] text-emerald-50/85">
              {bn ? 'যোগ দিয়েছেন' : 'Join Date'}: {user?.created_at ? `${bn ? '' : 'Since '}${new Date(user.created_at).toLocaleDateString(bn ? 'bn-BD' : 'en-US', { month: 'long', year: 'numeric' })}` : '—'}
            </p>
          </div>
          {qr && (
            <button onClick={() => copy(referralLink)} className="shrink-0 text-center" aria-label={bn ? 'রেফারেল লিংক কপি করুন' : 'Copy referral link'}>
              <img src={qr} alt={bn ? 'রেফারেল QR কোড' : 'Referral QR code'} className="h-[76px] w-[76px] rounded-lg bg-white p-1" />
              <span className="mt-1 block text-[9.5px] font-semibold text-emerald-50/85">{bn ? 'স্ক্যান করে রেফার' : 'Scan to Refer'}</span>
            </button>
          )}
        </div>

        <div className="relative mt-3.5">
          {user?.email_verified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold ring-1 ring-white/25">
              <BadgeCheck size={13} className="text-[#e8cf8f]" /> {bn ? 'ভেরিফাইড ইউজার' : 'Verified User'}
            </span>
          ) : (
            <Link to="/dashboard/security" className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf6e3] px-3 py-1.5 text-[11px] font-bold text-[#7a5c14] ring-1 ring-[#e8cf8f]">
              <MailWarning size={13} /> {t('dash.verifyNeeded')} →
            </Link>
          )}
        </div>
      </div>

      {/* ---- 3 stat cards (real wallet / referrals / orders) ---- */}
      <div className="mt-3.5 grid grid-cols-3 gap-2.5">
        {stats.map(s => (
          <Link key={s.label} to={s.to} className="rounded-[14px] bg-white p-3.5 ring-1 ring-slate-200/80 transition hover:ring-emerald-200">
            <s.icon size={20} className="text-[#0a5a3c]" />
            <p className="mt-2 truncate text-[15px] font-extrabold tracking-tight text-slate-900">{s.value}</p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* ---- My Earnings & Referrals ---- */}
      <h2 className="mb-2 mt-6 text-[15px] font-extrabold text-slate-900">{bn ? 'আমার আয় ও রেফারেল' : 'My Earnings & Referrals'}</h2>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-[14px] bg-white ring-1 ring-slate-200/80">
        <Row
          to="/dashboard/wallet"
          icon={Wallet}
          title={bn ? 'ক্যাশব্যাক ওয়ালেট' : 'Cashback Wallet'}
          sub={`${bn ? 'ব্যালান্স' : 'Balance'} ${fmt(user?.wallet?.available ?? 0, 2)} · ${bn ? 'পেন্ডিং' : 'Pending'} ${fmt(user?.wallet?.pending ?? 0, 2)}`}
        />
        <Row
          icon={Link2}
          title={bn ? 'রেফারেল কোড ও লিংক' : 'Referral Code & Link'}
          sub={`${user?.referral_code || ''} · ${referralLink.replace(/^https?:\/\//, '')}`}
          right={
            <button onClick={() => copy(referralLink)} aria-label={bn ? 'রেফারেল লিংক কপি করুন' : 'Copy referral link'} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-emerald-50 hover:text-[#07402c]">
              <Copy size={17} />
            </button>
          }
        />
        <Row
          to="/dashboard/wallet"
          icon={Wallet}
          title={bn ? 'উইথড্রয়াল মেথড' : 'Withdrawal Methods'}
          sub={user?.pay_type
            ? `${user.pay_type} ${bn ? 'যোগ করা আছে' : 'connected'}`
            : (bn ? 'এখনো যোগ করা হয়নি — ওয়ালেটে যোগ করুন' : 'Not set yet — add it in Wallet')}
          right={user?.pay_type
            ? <span className="shrink-0 rounded-md bg-[#e2136e] px-2 py-1 text-[10px] font-extrabold text-white">{user.pay_type}</span>
            : <ChevronRight size={17} className="shrink-0 text-slate-300" />}
        />
        <Row
          to="/dashboard/referral"
          icon={TrendingUp}
          title={bn ? 'অ্যাফিলিয়েট পারফরম্যান্স ও কমিশন' : 'Affiliate Performance & Commission'}
        />
      </div>

      {/* ---- Account & Orders ---- */}
      <h2 className="mb-2 mt-6 text-[15px] font-extrabold text-slate-900">{bn ? 'অ্যাকাউন্ট ও অর্ডার' : 'Account & Orders'}</h2>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-[14px] bg-white ring-1 ring-slate-200/80">
        <Row to="/dashboard/profile" icon={UserRound} title={bn ? 'ব্যক্তিগত তথ্য' : 'Personal Information'} />
        <Row to="/dashboard/orders" icon={FileClock} title={bn ? 'অর্ডারের ইতিহাস ও ক্যাশব্যাক স্ট্যাটাস' : 'Order History & Cashback Status'} />
        <Row to="/dashboard/book-requests" icon={BookOpen} title={t('br.myRequests')} />
        <Row to="/dashboard/security" icon={Settings} title={bn ? 'সেটিংস ও সিকিউরিটি' : 'Settings & Security'} />
        <Row to="/help" icon={CircleHelp} title={bn ? 'হেল্প ও সাপোর্ট' : 'Help & Support'} />
      </div>

      <button
        onClick={async () => { await logout(); navigate('/'); }}
        className="mt-5 w-full rounded-[12px] bg-white py-3.5 text-[13.5px] font-bold text-red-600 ring-1 ring-slate-200 transition hover:bg-red-50"
      >
        {bn ? 'লগ আউট' : 'Log Out'}
      </button>
    </div>
  );
}
