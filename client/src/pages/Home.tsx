import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, Baby, BarChart3, ChefHat, Cpu, Dumbbell,
  Flower2, Home as HomeIcon, Link2, PackageCheck, PhoneCall, Search,
  ShieldCheck, Shirt, ShoppingBag, Snowflake, Store, Truck, Users, Wallet
} from 'lucide-react';
import { useLang } from '../i18n';
import { api } from '../lib/api';
import { AnimatedCounter, APPLE_EASE } from '../components/motion';
import { ShopLogo } from '../components/ui';

interface Shop {
  id: number; slug: string; name: string; niche_bn: string; icon: string;
  profit_share_pct: number; product_count: number;
}

/* RibhLife home — corporate affiliate-network layout: full-bleed
   purple hero with an orange diagonal, brand strip, real network
   stats, partnership types, sectors, shop directory, partner
   journeys and FAQ. Own RibhLife branding, copy and live data. */

const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Gadgets', 'rannaghor-hub': 'Kitchen', 'ghursaj': 'Home Decor',
  'glownext-bd': 'Skincare', 'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids & Baby', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Fashion',
};
const nicheEn = (s: Shop) => NICHE_EN[s.slug] || s.niche_bn;

function Reveal({ children, delay = 0, className = '' }: {
  children: React.ReactNode; delay?: number; className?: string;
}) {
  return (
    <motion.div className={className}
      initial={{ opacity: 0, y: 44, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-8% 0px -8% 0px' }}
      transition={{ duration: 0.85, delay, ease: APPLE_EASE }}>
      {children}
    </motion.div>
  );
}

export default function Home() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopQ, setShopQ] = useState('');
  const [niche, setNiche] = useState('all');

  useEffect(() => {
    api.get('/api/reseller/shops').then(r => setShops(r.shops || [])).catch(() => setShops([]));
  }, []);

  const niches = useMemo(() => ['all', ...Array.from(new Set(shops.map(nicheEn)))], [shops]);
  const visibleShops = shops.filter(s =>
    (niche === 'all' || nicheEn(s) === niche) &&
    (!shopQ.trim() || `${s.name} ${nicheEn(s)} ${s.niche_bn}`.toLowerCase().includes(shopQ.trim().toLowerCase())));
  const totalProducts = shops.reduce((a, x) => a + (x.product_count || 0), 0);
  const share = shops[0]?.profit_share_pct ?? 60;
  const topShops = [...shops].sort((a, b) => b.product_count - a.product_count).slice(0, 3);

  const partnerships = bn ? [
    { icon: Users, title: 'রিসেলারদের জন্য', desc: 'একটি অ্যাকাউন্টেই সব শপের লিংক ও কুপন। ডেলিভারি হওয়া অর্ডারে কমিশন।', cta: 'ফ্রি যোগ দিন', to: '/register' },
    { icon: Store, title: 'শপ ও ব্র্যান্ডের জন্য', desc: 'আলাদা শপ, পণ্য, অর্ডার ব্যবস্থাপনা ও পেমেন্টের হিসাব এক জায়গায়।', cta: 'শপ ডিরেক্টরি দেখুন', to: '/reseller' },
    { icon: PackageCheck, title: 'ক্রেতাদের জন্য', desc: 'একটি অ্যাকাউন্টে নিজের অর্ডার ও ডেলিভারির অবস্থা দেখুন।', cta: 'আমার অ্যাকাউন্ট', to: '/dashboard' },
  ] : [
    { icon: Users, title: 'For resellers', desc: 'Every shop link and coupon in one account. Commission on delivered orders.', cta: 'Join free', to: '/register' },
    { icon: Store, title: 'For shops & brands', desc: 'Separate shops, products, order management and payout records in one place.', cta: 'View shop directory', to: '/reseller' },
    { icon: PackageCheck, title: 'For customers', desc: 'See your orders and delivery status from one account.', cta: 'My account', to: '/dashboard' },
  ];

  const steps = bn ? [
    ['যোগ দিন', 'ফ্রি অ্যাকাউন্ট খুলুন এবং নিজের কুপন পান।'],
    ['শপ বেছে নিন', 'পছন্দের শপ ও পণ্য বেছে নিন।'],
    ['লিংক শেয়ার করুন', 'নিজের ট্র্যাকিং লিংক ও কুপন পোস্ট করুন।'],
    ['ডেলিভারিতে আয় করুন', 'অর্ডার ডেলিভারি হলে কমিশন নিশ্চিত হবে।'],
  ] : [
    ['Join', 'Open a free account and get your own coupon.'],
    ['Choose a shop', 'Pick the shops and products you want to promote.'],
    ['Share your link', 'Post your tracking link and coupon anywhere.'],
    ['Earn on delivery', 'Commission is confirmed when the order is delivered.'],
  ];

  const journeys = bn ? [
    { k: 'শুরু', title: 'একটি লিংক থেকে শুরু', desc: 'পছন্দের একটি পণ্য বেছে নিজের লিংক শেয়ার করুন। ক্রেতা অর্ডার করলে অর্ডারটি আপনার ড্যাশবোর্ডে দেখা যাবে।' },
    { k: 'নিশ্চিতকরণ', title: 'কল করে অর্ডার নিশ্চিত', desc: 'আপনি ক্রেতাকে কল করে তথ্য মিলিয়ে নেবেন। তারপর আমাদের দল অর্ডার প্রক্রিয়া এগিয়ে নেবে।' },
    { k: 'আয়', title: 'ডেলিভারির পর কমিশন', desc: 'পণ্য ডেলিভারি হলে নিট লাভের ৬০% পর্যন্ত আপনার ওয়ালেটে যোগ হবে।' },
  ] : [
    { k: 'Start', title: 'Begin with one link', desc: 'Choose a product and share your link. When a buyer orders, it appears in your dashboard.' },
    { k: 'Confirm', title: 'Confirm by phone', desc: 'You call the buyer to check the details. Our team then moves the order forward.' },
    { k: 'Earn', title: 'Commission after delivery', desc: 'Once delivered, up to 60% of net profit is added to your wallet.' },
  ];

  const faqs = bn ? [
    ['রিসেলার হতে টাকা লাগবে?', 'না। অ্যাকাউন্ট খুলে বিকাশ নম্বর দিলেই নিজের কুপন কোড পাবেন।'],
    ['কমিশন কখন পাবো?', 'অর্ডার ডেলিভারি হলে কমিশন নিশ্চিত হবে। ফেরত বা বাতিল অর্ডারে কমিশন হবে না।'],
    ['ক্রেতা কুপন ব্যবহার না করলে?', 'ট্র্যাকিং লিংক দিয়ে অর্ডার এলেও কমিশন আপনার নামেই জমবে।'],
    ['অর্ডার কে পরিচালনা করবে?', 'আপনি ক্রেতাকে কল করে নিশ্চিত করবেন। তারপর RibhLife অর্ডারটি এগিয়ে নেবে।'],
  ] : [
    ['Does it cost anything to become a reseller?', 'No. Open an account, add your bKash number, and you receive your own coupon code.'],
    ['When do I get commission?', 'Commission is confirmed on delivery. Returned or cancelled orders earn nothing.'],
    ['What if the buyer does not use my coupon?', 'Orders through your tracking link still credit you.'],
    ['Who manages the order?', 'You confirm with the buyer by phone, then RibhLife moves the order forward.'],
  ];

  return (
    <div className="rl-home" data-no-reveal>
      {/* ---------- purple hero, orange diagonal ---------- */}
      <section className="rl-hero">
        <span aria-hidden className="rl-hero-diagonal" />
        <span aria-hidden className="rl-hero-ring rl-hero-ring-a" />
        <span aria-hidden className="rl-hero-ring rl-hero-ring-b" />
        <div className="container-app relative z-10 grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.05fr_.95fr] lg:py-28">
          <div>
            <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: APPLE_EASE }}
              className="text-[12px] font-extrabold uppercase tracking-[.22em] text-[#ffb27d]">
              {bn ? 'বাংলাদেশ রিসেলার নেটওয়ার্ক' : 'Bangladesh reseller network'}
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 38 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.08, ease: APPLE_EASE }}
              className="mt-5 max-w-3xl text-[46px] font-black leading-[1.02] tracking-[-.04em] text-white sm:text-[72px] lg:text-[82px]">
              {bn ? <>একটি নেটওয়ার্ক।<br />আয়ের নতুন পথ।</> : <>One network.<br />More ways<br />to earn.</>}
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.18, ease: APPLE_EASE }}
              className="mt-6 max-w-xl text-[16px] font-medium leading-relaxed text-white/75 sm:text-[19px]">
              {bn
                ? 'আলাদা আলাদা শপের পণ্য শেয়ার করুন। ডেলিভারি হওয়া প্রতিটি অর্ডারে নিট লাভের ৬০% পর্যন্ত কমিশন আয় করুন।'
                : 'Share products from separate niche shops and earn up to 60% of net profit on every delivered order.'}
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.28, ease: APPLE_EASE }}
              className="mt-9 flex flex-wrap gap-3">
              <Link to="/register" className="rl-btn-orange">
                {bn ? 'শুরু করুন' : 'Get started'} <ArrowRight size={17} />
              </Link>
              <Link to="/reseller" className="rl-btn-glass">
                {bn ? 'শপ দেখুন' : 'Explore shops'}
              </Link>
            </motion.div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.42 }}
              className="mt-9 flex flex-wrap gap-x-7 gap-y-2 text-[13px] font-bold text-white/80">
              <span className="flex items-center gap-2"><Truck size={16} className="text-[#ffb27d]" />{bn ? 'সারাদেশে ক্যাশ অন ডেলিভারি' : 'Cash on delivery nationwide'}</span>
              <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-[#ffb27d]" />{bn ? 'ডেলিভারিতেই কমিশন' : 'Commission only on delivery'}</span>
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, y: 54, rotate: 1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 1, delay: 0.22, ease: APPLE_EASE }}
            className="relative mx-auto w-full max-w-[470px]">
            <div className="rl-dashboard">
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.18em] text-[#ffb27d]">
                    <span className="rl-live-dot" />{bn ? 'রিসেলার ড্যাশবোর্ড' : 'Reseller dashboard'}
                  </p>
                  <p className="mt-1.5 text-[24px] font-black tracking-tight text-white">{bn ? 'আপনার আয়ের নেটওয়ার্ক' : 'Your earning network'}</p>
                </div>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#ff8a3d] to-[#f96302] text-white shadow-lg shadow-orange-500/40 ring-1 ring-white/30"><Wallet size={21} /></span>
              </div>

              <div className="relative mt-6 grid grid-cols-3 gap-2.5">
                {[
                  { v: shops.length ? String(shops.length) : '10', l: bn ? 'শপ' : 'Shops' },
                  { v: totalProducts ? totalProducts.toLocaleString() : '—', l: bn ? 'পণ্য' : 'Products' },
                  { v: `${share}%`, l: bn ? 'নিট লাভ' : 'Net profit' },
                ].map(s => (
                  <div key={s.l} className="rounded-2xl border border-white/12 bg-white/[.07] px-3 py-3 backdrop-blur">
                    <b className="block text-[19px] font-black leading-none tracking-tight text-white">{s.v}</b>
                    <span className="mt-1.5 block text-[10.5px] font-bold uppercase tracking-[.12em] text-white/55">{s.l}</span>
                  </div>
                ))}
              </div>

              <div className="rl-chart relative mt-4">
                <div className="flex items-end gap-2">
                  {[32, 48, 42, 66, 57, 82, 100].map((h, i) => (
                    <motion.span key={i} initial={{ height: 0 }} animate={{ height: `${h}%` }}
                      transition={{ duration: 0.9, delay: 0.45 + i * 0.09, ease: APPLE_EASE }}
                      className={`flex-1 rounded-t-lg ${i === 6
                        ? 'bg-gradient-to-t from-[#f96302] to-[#ffb27d] shadow-[0_0_22px_rgba(249,99,2,.65)]'
                        : 'bg-gradient-to-t from-[#5b21b6]/70 via-[#9333ea]/85 to-[#c084fc]'}`} />
                  ))}
                </div>
              </div>

              <div className="relative mt-4 space-y-2">
                {topShops.length ? topShops.map(sh => {
                  return (
                    <Link key={sh.id} to={`/reseller/${sh.slug}`}
                      className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.06] p-3 backdrop-blur transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[.11]">
                      <ShopLogo name={sh.name} slug={sh.slug} size="sm" />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[14px] text-white">{sh.name}</b>
                        <span className="text-[12px] font-semibold text-white/55">{sh.product_count.toLocaleString()} {bn ? 'পণ্য' : 'products'} · {nicheEn(sh)}</span>
                      </span>
                      <b className="rounded-full bg-[#f96302]/15 px-2.5 py-1 text-[11px] text-[#ffb27d] ring-1 ring-[#f96302]/30">{sh.profit_share_pct}%</b>
                      <ArrowUpRight size={15} className="shrink-0 text-white/35 transition group-hover:text-white" />
                    </Link>
                  );
                }) : <div className="skeleton h-[168px] rounded-3xl" />}
              </div>
            </div>
            <span className="rl-float-chip -left-2 -top-5"><BarChart3 size={15} />{share}% {bn ? 'নিট লাভ' : 'net profit'}</span>
            <span className="rl-float-chip -bottom-5 right-3" style={{ animationDelay: '-2.2s' }}><PackageCheck size={15} className="text-emerald-600" />{bn ? 'ডেলিভারিতে পেমেন্ট' : 'Paid on delivery'}</span>
          </motion.div>
        </div>
      </section>

      {/* ---------- brand strip ---------- */}
      <section aria-label={bn ? 'আমাদের শপ' : 'Our shops'} className="border-b border-[#e9e2f4] bg-white">
        <div className="container-app py-9">
          <Reveal>
            <p className="text-center text-[11px] font-extrabold uppercase tracking-[.22em] text-[#8b7aa8]">
              {bn ? 'একটি নেটওয়ার্কে আলাদা আলাদা শপ' : 'Separate shops, one network'}
            </p>
          </Reveal>
          {shops.length > 0 && (
            <div className="mt-6 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
              <div className="premium-marquee items-center gap-12 pr-12">
                {[...shops, ...shops].map((sh, i) => (
                  <Link key={`${sh.id}-${i}`} to={`/reseller/${sh.slug}`}
                    className="shrink-0 text-[19px] font-black tracking-tight text-[#4b3a63] opacity-55 transition hover:text-[#6d28d9] hover:opacity-100">
                    {sh.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ---------- real stats ---------- */}
      <section className="bg-white">
        <div className="container-app grid grid-cols-2 gap-y-10 py-14 sm:py-20 lg:grid-cols-4">
          {[
            { value: shops.length || 10, suffix: '', label: bn ? 'আলাদা শপ' : 'Separate shops' },
            { value: totalProducts, suffix: '', label: bn ? 'পণ্য' : 'Products' },
            { value: share, suffix: '%', label: bn ? 'নিট লাভের অংশ' : 'Net profit share' },
            { value: 500, suffix: '', prefix: '৳', label: bn ? 'সর্বনিম্ন উত্তোলন' : 'Minimum payout' },
          ].map((x, i) => (
            <Reveal key={x.label} delay={i * 0.08} className={i ? 'border-l border-[#e9e2f4] pl-5 sm:pl-8' : ''}>
              <p className="text-[42px] font-black leading-none tracking-[-.04em] text-[#35115e] sm:text-[56px]">
                {x.prefix || ''}<AnimatedCounter value={x.value} format={n => Math.round(n).toLocaleString(bn ? 'bn-BD' : 'en-US')} />{x.suffix}
              </p>
              <p className="mt-2 text-[13px] font-bold text-[#77658f]">{x.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------- partnership types ---------- */}
      <section className="bg-[#f7f4fc]">
        <div className="container-app py-16 sm:py-24">
          <Reveal className="max-w-3xl">
            <p className="rl-eyebrow">{bn ? 'পার্টনারশিপ' : 'Partnerships'}</p>
            <h2 className="rl-h2">{bn ? 'আপনার জন্য সঠিক পথ বেছে নিন' : 'Choose the partnership that fits you'}</h2>
            <p className="rl-lead">{bn ? 'রিসেলার, শপ ও ক্রেতা—সবার জন্য আলাদা অভিজ্ঞতা, একটি বিশ্বস্ত নেটওয়ার্কে।' : 'Resellers, shops and customers each get a clear path inside one trusted network.'}</p>
          </Reveal>
          <div className="mt-11 grid gap-5 md:grid-cols-3">
            {partnerships.map((x, i) => (
              <Reveal key={x.title} delay={i * 0.1}>
                <Link to={x.to} className="rl-partner-card group">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#efe7ff] text-[#6d28d9] transition group-hover:bg-[#f96302] group-hover:text-white"><x.icon size={25} /></span>
                  <h3 className="mt-7 text-[24px] font-black tracking-tight text-[#211133]">{x.title}</h3>
                  <p className="mt-3 flex-1 text-[15px] leading-relaxed text-[#66547e]">{x.desc}</p>
                  <span className="mt-8 flex items-center gap-2 text-[14px] font-extrabold text-[#d94f00]">{x.cta}<ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- sectors ---------- */}
      <section className="bg-white">
        <div className="container-app py-16 sm:py-24">
          <Reveal className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl">
              <p className="rl-eyebrow">{bn ? 'সেক্টর' : 'Sectors'}</p>
              <h2 className="rl-h2">{bn ? 'প্রতিটি আগ্রহের জন্য আলাদা শপ' : 'A dedicated shop for every interest'}</h2>
            </div>
            <Link to="/reseller" className="rl-text-link">{bn ? 'সব শপ দেখুন' : 'View all shops'}<ArrowUpRight size={16} /></Link>
          </Reveal>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            {shops.map((sh, i) => {
              return (
                <Reveal key={sh.id} delay={(i % 5) * 0.06}>
                  <Link to={`/reseller/${sh.slug}`} className="rl-sector-card group">
                    <ShopLogo name={sh.name} slug={sh.slug} />
                    <b className="mt-5 block text-[16px] leading-tight tracking-tight text-[#211133]">{nicheEn(sh)}</b>
                    <span className="mt-1 block truncate text-[12.5px] font-semibold text-[#8b7aa8]">{sh.name}</span>
                    <span className="mt-4 block text-[12px] font-extrabold text-[#d94f00]">{sh.product_count.toLocaleString()} {bn ? 'পণ্য' : 'products'}</span>
                  </Link>
                </Reveal>
              );
            })}
            {!shops.length && Array.from({ length: 10 }).map((_, i) => <div key={i} className="skeleton h-[168px] rounded-3xl" />)}
          </div>
        </div>
      </section>

      {/* ---------- shop directory ---------- */}
      <section className="bg-[#211133] text-white">
        <div className="container-app py-16 sm:py-24">
          <Reveal className="grid gap-7 lg:grid-cols-[1fr_360px] lg:items-end">
            <div>
              <p className="rl-eyebrow !text-[#ffb27d]">{bn ? 'শপ ডিরেক্টরি' : 'Shop directory'}</p>
              <h2 className="rl-h2 !text-white">{bn ? 'আমাদের ১০টি শপ দেখুন' : 'Explore our 10 shops'}</h2>
              <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/65">{bn ? 'প্রতিটি শপ আলাদা। একটি অ্যাকাউন্ট দিয়েই সব শপের পণ্য শেয়ার করা যাবে।' : 'Every shop is separate. One account lets you share products from all of them.'}</p>
            </div>
            <label className="relative block">
              <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/45" />
              <input value={shopQ} onChange={e => setShopQ(e.target.value)}
                placeholder={bn ? 'শপ খুঁজুন' : 'Search shops'} aria-label={bn ? 'শপ খুঁজুন' : 'Search shops'}
                className="h-[52px] w-full rounded-full border border-white/15 bg-white/10 pl-11 pr-5 text-[15px] font-semibold text-white outline-none placeholder:text-white/45 focus:border-[#f96302] focus:ring-4 focus:ring-[#f96302]/20" />
            </label>
          </Reveal>

          <div className="no-scrollbar -mx-4 mt-9 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {niches.map(n => (
              <button key={n} onClick={() => setNiche(n)}
                className={`shrink-0 rounded-full px-4 py-2.5 text-[13px] font-extrabold transition ${niche === n ? 'bg-[#f96302] text-white' : 'border border-white/15 bg-white/5 text-white/70 hover:border-white/40 hover:text-white'}`}>
                {n === 'all' ? (bn ? 'সব শপ' : 'All shops') : n}
              </button>
            ))}
          </div>

          {!visibleShops.length && shops.length > 0 ? (
            <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-10 text-center font-bold text-white/65">{bn ? 'এই নামে কোনো শপ নেই।' : 'No shop matches that search.'}</div>
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleShops.map((sh, i) => {
                return (
                  <Reveal key={sh.id} delay={(i % 3) * 0.07}>
                    <Link to={`/reseller/${sh.slug}`} className="rl-directory-card group">
                      <span className="flex items-start justify-between gap-4">
                        <ShopLogo name={sh.name} slug={sh.slug} size="lg" />
                        <ArrowUpRight size={20} className="text-[#b8a6cf] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#f96302]" />
                      </span>
                      <h3 className="mt-6 text-[22px] font-black tracking-tight text-[#211133]">{sh.name}</h3>
                      <p className="mt-1 text-[14px] font-semibold text-[#77658f]">{nicheEn(sh)}</p>
                      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#eee7fa] pt-5">
                        <span className="rounded-full bg-[#fff1e6] px-3 py-1.5 text-[12px] font-extrabold text-[#d94f00]">{bn ? `নিট লাভের ${sh.profit_share_pct}% পর্যন্ত` : `Up to ${sh.profit_share_pct}% of net profit`}</span>
                        <span className="text-[12.5px] font-bold text-[#8b7aa8]">{sh.product_count.toLocaleString()} {bn ? 'পণ্য' : 'products'}</span>
                      </div>
                    </Link>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section className="bg-white">
        <div className="container-app py-16 sm:py-24">
          <Reveal className="max-w-3xl">
            <p className="rl-eyebrow">{bn ? 'কীভাবে কাজ করে' : 'How it works'}</p>
            <h2 className="rl-h2">{bn ? 'শুরু থেকে আয়, চারটি সহজ ধাপে' : 'From sign-up to earnings in four steps'}</h2>
          </Reveal>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, desc], i) => (
              <Reveal key={title} delay={i * 0.09}>
                <div className="relative border-t-2 border-[#e9e2f4] pt-7">
                  <span aria-hidden className="absolute -top-[9px] left-0 h-4 w-4 rounded-full bg-[#f96302] ring-8 ring-[#fff1e6]" />
                  <p className="text-[13px] font-black text-[#f96302]">0{i + 1}</p>
                  <h3 className="mt-3 text-[21px] font-black tracking-tight text-[#211133]">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#66547e]">{desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-12">
            <p className="flex items-start gap-3 rounded-3xl bg-[#f7f4fc] p-6 text-[15px] font-semibold leading-relaxed text-[#4b3a63]">
              <PhoneCall size={20} className="mt-0.5 shrink-0 text-[#f96302]" />
              {bn ? 'রিসেলার ক্রেতাকে কল করে অর্ডার নিশ্চিত করবেন। তারপর RibhLife অর্ডার পরিচালনা করবে এবং ডেলিভারির পর কমিশন ওয়ালেটে যোগ হবে।'
                  : 'The reseller confirms the order with the buyer by phone. RibhLife then manages the order, and commission reaches the wallet after delivery.'}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ---------- partner journeys / stories ---------- */}
      <section className="overflow-hidden bg-[#f7f4fc]">
        <div className="container-app py-16 sm:py-24">
          <Reveal className="max-w-3xl">
            <p className="rl-eyebrow">{bn ? 'পার্টনার যাত্রা' : 'Partner journeys'}</p>
            <h2 className="rl-h2">{bn ? 'একটি অর্ডার যেভাবে আয়ে পরিণত হয়' : 'How one order becomes income'}</h2>
          </Reveal>
          <div className="mt-11 grid gap-5 lg:grid-cols-3">
            {journeys.map((x, i) => (
              <Reveal key={x.title} delay={i * 0.1}>
                <article className={`rl-story-card ${i === 1 ? 'rl-story-featured' : ''}`}>
                  <span className="text-[11px] font-extrabold uppercase tracking-[.2em] opacity-65">{x.k}</span>
                  <h3 className="mt-16 text-[28px] font-black leading-tight tracking-tight sm:mt-24">{x.title}</h3>
                  <p className="mt-4 text-[15px] leading-relaxed opacity-75">{x.desc}</p>
                  <span aria-hidden className="rl-story-number">0{i + 1}</span>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- FAQ + CTA ---------- */}
      <section className="bg-white">
        <div className="container-app grid gap-12 py-16 sm:py-24 lg:grid-cols-[.85fr_1.15fr]">
          <Reveal>
            <p className="rl-eyebrow">{bn ? 'সাধারণ প্রশ্ন' : 'Questions'}</p>
            <h2 className="rl-h2">{bn ? 'শুরু করার আগে যা জানা দরকার' : 'What to know before you start'}</h2>
            <Link to="/help" className="rl-text-link mt-7">{bn ? 'সব সাহায্য দেখুন' : 'Visit help centre'}<ArrowUpRight size={16} /></Link>
          </Reveal>
          <div className="divide-y divide-[#e9e2f4] border-y border-[#e9e2f4]">
            {faqs.map(([q, a], i) => (
              <Reveal key={q} delay={i * 0.05}>
                <details className="group py-1">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-[17px] font-extrabold tracking-tight text-[#211133] [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f3eaff] text-[20px] font-light text-[#6d28d9] transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-2xl pb-6 text-[15px] leading-relaxed text-[#66547e]">{a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="rl-final-cta">
        <span aria-hidden className="rl-hero-diagonal opacity-70" />
        <div className="container-app relative z-10 flex flex-wrap items-center justify-between gap-8 py-16 sm:py-20">
          <Reveal className="max-w-2xl">
            <p className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[.2em] text-[#ffb27d]"><Link2 size={15} />{bn ? 'আজই শুরু করুন' : 'Start today'}</p>
            <h2 className="mt-4 text-[38px] font-black leading-[1.05] tracking-[-.035em] text-white sm:text-[56px]">
              {bn ? 'নিজের লিংক। নিজের কমিশন।' : 'Your link. Your commission.'}
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-white/70">{bn ? 'একটি অ্যাকাউন্টে ১০টি শপের লিংক ও কুপন।' : 'Links and coupons for all 10 shops in one account.'}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <Link to="/register" className="rl-btn-orange !px-8 !py-4 !text-[16px]">{bn ? 'ফ্রি যোগ দিন' : 'Join free'}<ArrowRight size={18} /></Link>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
