import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Banknote, Check, Copy, Gift, Handshake, Percent, Plus, RotateCcw, Share2, ShieldCheck, ShoppingBag, ShoppingCart, Coins,
  Star, Store, TrendingUp, Truck, Wallet
} from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { api } from '../lib/api';
import { useAuth, useCart, useToast } from '../lib/store';
import { motion } from 'framer-motion';
import { ImageWithFallback, LogoMark } from './ui';
import { AnimatedCounter, APPLE_EASE, fadeUpItem, staggerParent } from './motion';
import ProductCard, { CARD_COLORS, type Product } from './ProductCard';

/* Reference design (2026-12-13, Huzaif: "Puro design emon, ager sob bad"):
   clean white page, dark-green hero panel, 3 feature cards, featured
   products as horizontal cards, partner stores rail, mint refer box.
   Own RibhLife green + gold. Cashback % only, never taka. Faceless:
   product photos / icons only, no face/hand anywhere. Affiliate cards
   use only real approved links; pending = "coming soon", no fake link. */

const GREEN = '#07402c';
const GOLD = '#c9a24b';

export function MaroonHero() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  return (
    <section className="container-app mt-3">
      <div className="relative overflow-hidden rounded-2xl px-4 py-5 text-white sm:px-8 sm:py-9"
        style={{ background: 'linear-gradient(115deg,#04281c 0%,#07402c 55%,#0d6b47 100%)' }}>
        {/* decorative chart / coins, faceless */}
        <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 rounded-full bg-emerald-300/10" />
        <div aria-hidden className="pointer-events-none absolute bottom-0 right-24 hidden items-end gap-1.5 opacity-70 sm:flex">
          {[26, 40, 34, 56, 72].map((h, i) => (
            <motion.span key={i} className="w-3 origin-bottom rounded-t" style={{ height: h, background: i === 4 ? GOLD : 'rgba(255,255,255,.28)' }}
              initial={{ scaleY: 0 }} animate={{ scaleY: 1 }}
              transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.4 + i * 0.12 }} />
          ))}
        </div>
        <TrendingUp aria-hidden className="absolute right-6 top-6 hidden text-[#e7cf8a] sm:block" size={30} />
        <motion.div className="relative max-w-xl" variants={staggerParent} initial="hidden" animate="show">
          <motion.h1 variants={fadeUpItem} className="text-[20px] font-extrabold max-w-[68%] sm:max-w-none leading-tight tracking-tight sm:text-[32px]">
            {bn ? <>স্মার্ট কেনাকাটা, ক্যাশব্যাক %<br />আর একসাথে এগিয়ে চলা</>
                : <>Shop Smart, Earn Cashback %<br />&amp; Grow Together</>}
          </motion.h1>
          <motion.div variants={fadeUpItem} className="relative z-10 mt-4 flex max-w-[76%] flex-wrap gap-2 sm:max-w-none sm:gap-2.5">
            <Link to="/store" className="flex items-center gap-1 rounded-lg bg-[#0a7a4d] px-2.5 py-2 text-[11px] font-extrabold text-white shadow transition hover:brightness-110 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:py-2.5 sm:text-[12.5px]">
              <ShoppingCart size={14} /> {bn ? 'আমাদের স্টোরে কিনুন' : 'Shop Our Store'}
            </Link>
            <Link to="/partner-deals" className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-2 text-[11px] font-extrabold text-[#07402c] transition hover:bg-emerald-50 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:py-2.5 sm:text-[12.5px]">
              <Coins size={14} className="text-[#c9a24b]" /> {bn ? 'পার্টনার ডিল' : 'Partner Deals'}
            </Link>
          </motion.div>
        </motion.div>
        {/* reference illustration: bags, coins, chart, gift — faceless */}
        <motion.div aria-hidden className="pointer-events-none absolute bottom-3 right-3 flex items-end gap-1 sm:right-8"
          initial={{ opacity: 0, y: 48, scale: 0.8, rotate: -4 }}
          animate={{ opacity: 1, y: [0, -9, 0], scale: 1, rotate: [0, 1.5, 0] }}
          transition={{
            opacity: { duration: 0.7, delay: 0.35, ease: APPLE_EASE },
            scale: { duration: 0.7, delay: 0.35, ease: APPLE_EASE },
            y: { duration: 3.2, delay: 1.1, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 3.2, delay: 1.1, repeat: Infinity, ease: 'easeInOut' }
          }}>
          <span className="relative grid h-12 w-9 place-items-center rounded-b-xl rounded-t-md bg-[#0a7a4d] shadow-lg sm:h-24 sm:w-[72px]">
            <ShoppingBag size={30} className="h-5 w-5 text-emerald-100/80 sm:h-[30px] sm:w-[30px]" strokeWidth={1.6} />
            <Percent size={20} className="absolute -left-3 -top-3 h-4 w-4 text-[#e7cf8a] sm:-left-4 sm:-top-4 sm:h-5 sm:w-5" strokeWidth={2.6} />
          </span>
          <span className="relative grid h-9 w-7 place-items-center rounded-b-lg rounded-t-md bg-[#c9a24b] shadow-lg sm:h-[72px] sm:w-14">
            <ShoppingBag size={22} className="h-4 w-4 text-[#07402c]/70 sm:h-[22px] sm:w-[22px]" strokeWidth={1.6} />
            <span className="absolute -top-3 right-0 grid h-5 w-5 place-items-center rounded-full bg-[#e7cf8a] text-[10px] font-extrabold text-[#07402c] shadow">%</span>
          </span>
          <span className="hidden items-end gap-1 pb-1 min-[420px]:flex">
            {[18,30,24,42].map((h,i)=>(<span key={i} className="w-2 rounded-t" style={{height:h,background:i===3?'#e7cf8a':'rgba(255,255,255,.35)'}}/>))}
          </span>
          <Gift size={26} className="mb-1 hidden text-[#e7cf8a] min-[420px]:block" strokeWidth={1.7} />
        </motion.div>
      </div>
    </section>
  );
}


/* Homepage banner (Huzaif 2026-12-13, Daraz reference): big Daraz-style
   campaign banner directly under the search bar — large product photo,
   bold offer text, Shop Now pill, 1/4 counter + dots, swipe support,
   RibhLife logo kept, dark trust bar under it. No blur/glass under the
   search bar. Green + gold, faceless product photos, cashback % only. */
export function HomeBanner() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const slides = [
    { img: '/products/padding-jacket.jpg', to: '/collections/free-delivery', tag: bn ? 'শীতের অফার' : 'WINTER OFFER', t: bn ? 'জ্যাকেটে ফ্রি ডেলিভারি' : 'Free Delivery on Jackets', d: bn ? 'ক্যাশব্যাক % + সারা দেশে ডেলিভারি চার্জ ছাড়াই' : 'Cashback % + no delivery charge anywhere', offer: bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY', b: bn ? 'এখনই কিনুন' : 'Shop Now', bg: 'linear-gradient(105deg,#04281c 0%,#07402c 58%,#0a7a4d 100%)' },
    { img: '/products/t900-ultra-2-smart-watch.jpg', to: '/store', tag: 'Shop Smart, Earn Cashback % & Grow Together', t: bn ? 'স্মার্ট কেনাকাটা, ক্যাশব্যাক %' : 'Shop Smart, Earn Cashback %', d: bn ? 'বাংলাদেশের ই-কমার্স, অ্যাফিলিয়েট রিওয়ার্ড আর রেফারেল প্ল্যাটফর্ম। কেনাকাটা করুন, ক্যাশব্যাক % পান।' : 'E-commerce, affiliate rewards, and referral platform in Bangladesh. Shop and earn cashback %.', offer: bn ? 'ক্যাশব্যাক %' : 'CASHBACK %', b: bn ? 'এখনই কিনুন' : 'Shop Now', bg: 'linear-gradient(105deg,#07402c 0%,#0a5a3c 55%,#c9a24b 135%)' },
    { img: '/products/comforter-set.jpg', to: '/category/home-kitchen', tag: bn ? 'ঘরের অফার' : 'HOME OFFER', t: bn ? 'কমফোর্টারে ফ্রি ডেলিভারি' : 'Free Delivery on Comforters', d: bn ? 'ক্যাশ অন ডেলিভারি + ক্যাশব্যাক %' : 'Cash on delivery + cashback %', offer: bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY', b: bn ? 'এখনই কিনুন' : 'Shop Now', bg: 'linear-gradient(105deg,#04281c 0%,#07402c 60%,#0d6b47 100%)' },
    { img: '/products/kids-hoodie.jpg', to: '/category/kids-baby', tag: bn ? 'কিডস কালেকশন' : 'KIDS COLLECTION', t: bn ? 'কিডস হুডিতে ক্যাশব্যাক %' : 'Cashback % on Kids Hoodies', d: bn ? 'ফ্রি ডেলিভারি + ক্যাশ অন ডেলিভারি' : 'Free delivery + cash on delivery', offer: bn ? 'ক্যাশব্যাক %' : 'CASHBACK %', b: bn ? 'কিনুন' : 'Shop Now', bg: 'linear-gradient(105deg,#0a5a3c 0%,#07402c 58%,#04281c 100%)' },
    { img: '/products/winter-hoodie.jpg', to: '/category/winter-collection', tag: bn ? 'উইন্টার কালেকশন' : 'WINTER COLLECTION', t: bn ? 'হুডিতে ফ্রি ডেলিভারি' : 'Free Delivery on Hoodies', d: bn ? 'প্রতিটি অর্ডারে ক্যাশব্যাক %' : 'Cashback % on every order', offer: bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY', b: bn ? 'দেখুন' : 'See Products', bg: 'linear-gradient(105deg,#04281c 0%,#0a5a3c 60%,#c9a24b 140%)' },
    { img: '/products/lenovo-he05x-neckband.jpg', to: '/category/electronics-gadgets', tag: bn ? 'গ্যাজেট ডিল' : 'GADGET DEAL', t: bn ? 'নেকব্যান্ডে ক্যাশব্যাক %' : 'Cashback % on Neckbands', d: bn ? 'ফ্রি ডেলিভারি সারা দেশে' : 'Free delivery nationwide', offer: bn ? 'ক্যাশব্যাক %' : 'CASHBACK %', b: bn ? 'ডিল দেখুন' : 'See Deals', bg: 'linear-gradient(105deg,#07402c 0%,#04281c 60%,#0a7a4d 120%)' },
    { img: '/products/ladies-hoodie.jpg', to: '/category/womens-fashion', tag: bn ? 'মহিলাদের ফ্যাশন' : "WOMEN'S FASHION", t: bn ? 'হুডিতে ফ্রি ডেলিভারি' : 'Free Delivery on Hoodies', d: bn ? 'ক্যাশব্যাক % ওয়ালেটে জমা হবে' : 'Cashback % goes to your wallet', offer: bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY', b: bn ? 'এখনই কিনুন' : 'Shop Now', bg: 'linear-gradient(105deg,#0a5a3c 0%,#07402c 55%,#c9a24b 140%)' },
    { img: '/products/laikou-sakura-sunscreen.jpg', to: '/category/beauty-personal-care', tag: bn ? 'বিউটি অফার' : 'BEAUTY OFFER', t: bn ? 'সানস্ক্রিনে ক্যাশব্যাক %' : 'Cashback % on Sunscreen', d: bn ? 'ক্যাশ অন ডেলিভারি + ফ্রি ডেলিভারি' : 'Cash on delivery + free delivery', offer: bn ? 'ক্যাশব্যাক %' : 'CASHBACK %', b: bn ? 'কিনুন' : 'Shop Now', bg: 'linear-gradient(105deg,#04281c 0%,#07402c 58%,#0a7a4d 110%)' },
    { img: '/products/laikou-spf50-sunscreen.jpg', to: '/partner-deals', tag: bn ? 'পার্টনার ডিল' : 'PARTNER DEALS', t: bn ? 'পার্টনার ডিলে ক্যাশব্যাক %' : 'Cashback % on Partner Deals', d: bn ? 'পার্টনার স্টোরে কিনুন, ক্যাশব্যাক % পান' : 'Shop partner stores, earn cashback %', offer: bn ? 'ক্যাশব্যাক %' : 'CASHBACK %', b: bn ? 'ডিল দেখুন' : 'See Deals', bg: 'linear-gradient(105deg,#07402c 0%,#0d6b47 55%,#c9a24b 140%)' },
    { img: '/products/comforter-single.jpg', to: '/collections/free-delivery', tag: bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY', t: bn ? 'সব অর্ডারে ফ্রি ডেলিভারি' : 'Free Delivery on Orders', d: bn ? 'ডেলিভারি চার্জ ছাড়াই সারা দেশে' : 'No delivery charge, anywhere in Bangladesh', offer: bn ? 'ফ্রি ডেলিভারি' : 'FREE DELIVERY', b: bn ? 'দেখুন' : 'See Products', bg: 'linear-gradient(105deg,#04281c 0%,#0a5a3c 60%,#07402c 110%)' },
    { img: '/products/padding-jacket.jpg', to: '/referral', tag: bn ? 'রেফার করে আয়' : 'REFER & EARN', t: bn ? 'রেফার করুন, ক্যাশব্যাক % পান' : 'Refer & Earn Cashback %', d: bn ? 'বন্ধুর কেনাকাটায়ও ক্যাশব্যাক %' : "Cashback % on your friends' shopping too", offer: bn ? 'ক্যাশব্যাক %' : 'CASHBACK %', b: bn ? 'রেফার করুন' : 'Refer Now', bg: 'linear-gradient(105deg,#0a7a4d 0%,#07402c 55%,#04281c 110%)' },
    { img: '/products/t900-ultra-2-smart-watch.jpg', to: '/vouchers', tag: bn ? 'ভাউচার অফার' : 'VOUCHER OFFER', t: bn ? 'ভাউচার + ক্যাশব্যাক %' : 'Vouchers + Cashback %', d: bn ? 'অফার দেখে অর্ডার করুন, ফ্রি ডেলিভারি' : 'Grab offers with free delivery', offer: bn ? 'অফার' : 'OFFER', b: bn ? 'অফার দেখুন' : 'See Offers', bg: 'linear-gradient(105deg,#07402c 0%,#c9a24b 150%)' },
  ];
  const [i, setI] = useState(0);
  const touchX = useRef<number | null>(null);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setI(v => (v + 1) % slides.length), 4500);
    return () => clearInterval(id);
  }, []); // eslint-disable-line
  const s = slides[i];
  const trust = [
    { icon: ShieldCheck, label: bn ? 'নিরাপদ পেমেন্ট' : 'Safe Payment' },
    { icon: Truck, label: bn ? 'দ্রুত ডেলিভারি' : 'Fast Delivery' },
    { icon: null, label: bn ? 'ক্যাশব্যাক %' : 'Cashback %' },
  ];
  return (
    <section className="container-app mt-3" aria-label={bn ? 'ক্যাশব্যাক ব্যানার' : 'Cashback banner'}>
      <motion.div key={i} className="relative grid min-h-[196px] grid-cols-[1.08fr_.92fr] overflow-hidden rounded-2xl text-white shadow-[0_18px_36px_-20px_rgba(4,40,28,.65)] sm:min-h-[240px] md:min-h-[260px]"
        initial={{ opacity: 0, x: 64 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, ease: APPLE_EASE }}
        onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) < 40) return;
          setI(v => (v + (dx < 0 ? 1 : slides.length - 1)) % slides.length);
        }}
        style={{ background: s.bg }}>
        {/* offer text, Daraz campaign style */}
        <div className="relative z-10 flex min-w-0 flex-col justify-center px-4 py-5 sm:px-8">
          <span className="w-fit rounded-full border border-[#e0b95c]/80 bg-black/20 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-[#e7cf8a] sm:text-[11px]">{s.tag}</span>
          <h2 className="mt-2 text-[23px] font-black leading-[1.08] tracking-tight sm:text-[38px]">{s.t}</h2>
          <p className="mt-1.5 text-[12px] font-semibold leading-snug text-emerald-50/90 sm:text-[15px]">{s.d}</p>
          <Link to={s.to} className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-gradient-to-r from-[#e0b95c] to-[#c9a24b] px-4 py-2 text-[12.5px] font-extrabold text-[#07402c] shadow transition hover:brightness-110 active:scale-95 sm:px-5 sm:py-2.5 sm:text-[14px]">
            {s.b} <ArrowRight size={15} />
          </Link>
        </div>
        {/* big product photo */}
        <div className="relative min-h-full">
          <img src={s.img} alt="" className="absolute inset-0 h-full w-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} />
          <span aria-hidden className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#07402c]/70 to-transparent" />
          {/* RibhLife logo stays on the banner (Huzaif: logo sorabe na) */}
          <span className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-lg bg-white p-1 shadow"><LogoMark className="h-full w-auto" /></span>
          <span className="absolute bottom-9 right-3 z-10 grid h-[68px] w-[68px] rotate-[-8deg] place-items-center rounded-full border-2 border-white/80 bg-[#c9a24b] px-1 text-center text-[10px] font-black leading-tight text-[#07402c] shadow-lg sm:h-20 sm:w-20 sm:text-[11px]">{s.offer}</span>
        </div>
        {/* Daraz-style dots + counter */}
        {slides.length > 1 && <div className="absolute bottom-3 left-4 z-10 flex gap-1.5 sm:left-8">
          {slides.map((_, d) => (
            <button key={d} type="button" aria-label={`${d + 1}`} onClick={() => setI(d)}
              className={`h-1.5 rounded-full transition-all ${d === i ? 'w-6 bg-[#e0b95c]' : 'w-1.5 bg-white/50'}`} />
          ))}
        </div>}
        {slides.length > 1 && <span className="absolute bottom-2.5 right-3 z-10 rounded-full bg-black/45 px-2 py-0.5 text-[10.5px] font-bold text-white">{i + 1}/{slides.length}</span>}
      </motion.div>
      {/* Daraz-style dark trust bar under the banner */}
      <div className="mt-2 grid grid-cols-3 divide-x divide-white/15 rounded-xl bg-[#2b2b2b] py-2.5 text-white shadow">
        {trust.map(it => (
          <span key={it.label} className="flex items-center justify-center gap-1.5 px-1 text-center text-[11px] font-bold sm:text-[12.5px]">
            {it.icon && <it.icon size={16} className="shrink-0 text-[#e0b95c]" strokeWidth={2.2} />}{it.label}
          </span>
        ))}
      </div>
    </section>
  );
}

/* 3 feature cards under the hero, like the reference */
export function MaroonCategories() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const cards = [
    { to: '/store', icon: Store, chip: 'from-[#0a7a4d] to-[#07402c]', ring: 'hover:border-emerald-300', t: bn ? 'সরাসরি স্টোর' : 'Direct Store',
      d: bn ? 'সরাসরি কেনাকাটায় ক্যাশব্যাক % পান' : 'Earn cashback % on direct purchases' },
    { to: '/partner-deals', icon: Handshake, chip: 'from-emerald-400 to-emerald-600', ring: 'hover:border-emerald-300', t: bn ? 'পার্টনার ব্র্যান্ড' : 'Partner Brands',
      d: bn ? 'পার্টনার স্টোরে ক্যাশব্যাক %' : 'Cashback % across partner stores' },
    { to: '/referral', icon: Share2, chip: 'from-[#e0b95c] to-[#c9a24b]', ring: 'hover:border-amber-300', t: bn ? 'রেফার করে আয়' : 'Refer & Earn',
      d: bn ? 'বন্ধুদের কেনাকাটায় রিওয়ার্ড' : "Rewards on friends' spending" },
  ];
  return (
    <section className="container-app mt-3">
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        {cards.map((c) => (
          <motion.div key={c.to}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: '-6% 0px' }}
            transition={{ duration: 0.35, ease: APPLE_EASE }}>
          <Link to={c.to}
            className={`flex h-full items-start gap-1.5 rounded-xl border border-slate-100 bg-white p-2.5 transition ${c.ring} hover:shadow-[0_12px_28px_-18px_rgba(7,64,44,.45)] sm:gap-2.5 sm:p-3.5`}>
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br ${c.chip} text-white shadow-md sm:h-10 sm:w-10`}>
              <c.icon size={17} strokeWidth={2} className="sm:size-[20px]" />
            </span>
            <span className="min-w-0">
              <b className="block text-[11px] font-extrabold leading-tight text-slate-900 sm:text-[13px]">{c.t}</b>
              <span className="mt-0.5 block text-[9px] leading-snug text-slate-500 sm:text-[11px]">{c.d}</span>
            </span>
          </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function SectionTitle({ title, link, bn }: { title: string; link: string; bn: boolean }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[16px] font-extrabold tracking-tight text-slate-900 sm:text-[19px]">{title}</h2>
      <Link to={link} className="shrink-0 text-[12px] font-bold text-[#0a5a3c] hover:underline">
        {bn ? 'সব দেখুন →' : 'See All →'}
      </Link>
    </div>
  );
}

/* All opened affiliate programs. url only where a REAL approved link
   exists; pending programs have url:null and show "coming soon". */
const AFF_TOP = [
  { name: 'FabriLife', logo: '/logos/fabrilife.png', pct: '5%', url: 'https://fabrilife.com/r/LINKERNX10', coupon: 'LINKERNX10' },
  { name: 'eB2b', logo: '/logos/eb2b.png', pct: null, url: 'https://eb2b.ltd/', coupon: null },
  { name: 'EbookSheba', logo: '/logos/ebooksheba.png', pct: '10%', url: 'https://www.ebooksheba.com/r/GVJNGYYF', coupon: null },
  { name: 'W3Space', logo: '/logos/w3space.png', pct: '25%', url: 'https://eportal.w3space.net/aff.php?aff=199', coupon: null },
  { name: 'Brrikkho', logo: '/logos/brrikkho.png', pct: '6–12%', url: null, coupon: null },
  { name: 'CareerKor', logo: '/logos/careerkor.png', pct: '35%', url: null, coupon: null },
  { name: 'inLantern', logo: '/logos/inlantern.png', pct: '40%', url: null, coupon: null },
  { name: 'Axxis', logo: '/logos/axxis.png', pct: '2–6%', url: null, coupon: null },
  { name: 'Shohor', logo: '/logos/shohor.png', pct: '2–10%', url: null, coupon: null },
  { name: 'Instructory', logo: '/logos/instructory.png', pct: '50%', url: null, coupon: null },
] as const;

/* Daraz-style colour per partner box (Huzaif 2026-12-13: "affiliate
   box e color nai rongin koro") — tinted card, coloured top bar,
   cashback pill per brand; the Shop & Earn button is the SAME
   green gradient everywhere (Huzaif: "Shop & Earn eta o ek color deo"),
   anchored on RibhLife green-gold. Full literal classes for Tailwind. */
const AFF_COLORS = [
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-[#0a7a4d] to-[#c9a24b]', pill: 'bg-emerald-100 text-[#0a5a3c]', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-amber-50 to-amber-50 ring-amber-200', bar: 'from-amber-400 to-amber-600', pill: 'bg-amber-100 text-amber-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', pill: 'bg-emerald-100 text-emerald-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', pill: 'bg-emerald-100 text-emerald-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', pill: 'bg-emerald-100 text-emerald-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', pill: 'bg-emerald-100 text-emerald-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-amber-50 to-yellow-50 ring-amber-200', bar: 'from-[#e0b95c] to-[#c9a24b]', pill: 'bg-amber-100 text-amber-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', pill: 'bg-emerald-100 text-emerald-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-amber-50 to-amber-50 ring-amber-200', bar: 'from-amber-400 to-amber-500', pill: 'bg-amber-100 text-amber-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
  { card: 'from-emerald-50 to-emerald-50 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', pill: 'bg-emerald-100 text-emerald-700', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30' },
] as const;

export function OurAndAffiliate({ products }: { products: Product[] }) {
  const { lang, pick } = useLang();
  const bn = lang === 'bn';
  const cart = useCart();
  const { push } = useToast();
  const money = (n: number) => '৳' + Number(n).toLocaleString(bn ? 'bn-BD' : 'en-US');

  /* Featured rotation (Huzaif 2026-12-13: "puro website ja product ase
     sob ekta kore ghure asbe"): EVERY in-stock direct-store product
     takes a turn here, 4 at a time every 6s — not a top-24 pool. The
     client pages /api/products/rotation in batches of 48 from a random
     starting batch, wraps to the beginning, and only starts a fresh
     cycle after all `total` products have been shown. Shown batches
     are trimmed from memory; the next batch is prefetched 3 pages
     ahead. Pauses on hover/touch and for reduced-motion users. */
  const PAGE = 4, BATCH = 48;
  const [items, setItems] = useState<Product[]>(() => products.slice(0, PAGE));
  const [rotTotal, setRotTotal] = useState(0);
  const [rotShown, setRotShown] = useState(0);
  const pausedRef = useRef(false);
  const rotRef = useRef({ pool: [] as Product[], pos: 0, shownBase: 0, fetched: 0, total: 0, nextOffset: 0, loading: false, started: false });

  const showCurrent = () => {
    const r = rotRef.current;
    setItems(r.pool.slice(r.pos, r.pos + PAGE));
    setRotShown(Math.min(r.total || Number.MAX_SAFE_INTEGER,
      r.shownBase + r.pos + Math.min(PAGE, Math.max(0, r.pool.length - r.pos))));
  };
  const fetchBatch = async () => {
    const r = rotRef.current;
    if (r.loading) return;
    r.loading = true;
    try {
      const res = await api.get<{ total: number; items: Product[] }>(
        `/api/products/rotation?limit=${BATCH}&offset=${r.nextOffset}`);
      r.total = res.total || r.total;
      setRotTotal(r.total);
      const seen = new Set(r.pool.map(p => p.id));
      r.pool = [...r.pool, ...(res.items || []).filter(p => !seen.has(p.id))];
      r.fetched += (res.items || []).length;
      r.nextOffset += BATCH;
      if (r.nextOffset >= r.total) r.nextOffset = 0;
      if (r.pos === 0 && r.shownBase === 0) showCurrent();
    } catch { /* keep showing what we have; next advance retries */ }
    finally { r.loading = false; }
  };
  const maybePrefetch = () => {
    const r = rotRef.current;
    if (r.total && r.fetched < r.total && r.pool.length - r.pos <= PAGE * 3) void fetchBatch();
  };
  const startCycle = async () => {
    const r = rotRef.current;
    try {
      const head = await api.get<{ total: number }>('/api/products/rotation?limit=4&offset=0');
      const total = head.total || 0;
      if (!total) return;
      const batches = Math.ceil(total / BATCH);
      r.pool = []; r.pos = 0; r.shownBase = 0; r.fetched = 0; r.total = total;
      r.nextOffset = Math.floor(Math.random() * batches) * BATCH;
      setRotTotal(total);
      await fetchBatch();
      showCurrent();
      maybePrefetch();
    } catch {
      /* Offline/API down: rotate the products already on the page. */
      r.pool = products; r.pos = 0; r.shownBase = 0;
      r.total = products.length; r.fetched = products.length;
      setRotTotal(products.length);
      showCurrent();
    }
  };
  const advance = () => {
    const r = rotRef.current;
    if (!r.pool.length) return;
    if (r.pos + PAGE < r.pool.length) {
      r.pos += PAGE;
    } else if (r.fetched < r.total) {
      void fetchBatch().then(() => {
        if (r.pos + PAGE < r.pool.length) { r.pos += PAGE; showCurrent(); maybePrefetch(); }
      });
      return;
    } else {
      void startCycle();
      return;
    }
    if (r.pos >= BATCH) { r.pool = r.pool.slice(r.pos); r.shownBase += r.pos; r.pos = 0; }
    showCurrent();
    maybePrefetch();
  };
  useEffect(() => {
    if (rotRef.current.started) return;
    rotRef.current.started = true;
    void startCycle();
  }, []); // eslint-disable-line
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => { if (!pausedRef.current) advance(); }, 6000);
    return () => clearInterval(id);
  }, []); // eslint-disable-line
  const [affOpen, setAffOpen] = useState(false);
  const affVisible = affOpen ? AFF_TOP : AFF_TOP.slice(0, 4);

  const add = (p: Product) => {
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: p.images?.[0] || '', stock: p.stock || 0,
      cashback: p.cashback || 0,
      variant: Object.fromEntries((p.variants || []).map(v => [v.name, v.options[0]])),
    });
    push(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };

  return (
    <>
      {/* Featured products — horizontal cards like the reference */}
      <section className="container-app mt-6">
        <SectionTitle bn={bn} link="/store"
          title={bn ? 'আমাদের স্টোরের সেরা পণ্য' : 'Featured Products from Our Store'} />
        <div key={rotShown} className="feat-rot grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4"
          onMouseEnter={() => { pausedRef.current = true; }} onMouseLeave={() => { pausedRef.current = false; }}
          onTouchStart={() => { pausedRef.current = true; }} onTouchEnd={() => { pausedRef.current = false; }}>
          {items.map((p, idx) => { const c = CARD_COLORS[idx % CARD_COLORS.length];
            const pct = p.cashback && p.price > 0 ? Math.round((p.cashback / p.price) * 100) : 0;
            return (
              <div key={p.id} className={`flex flex-col rounded-xl border p-2 sm:p-3 transition hover:shadow-[0_14px_30px_-18px_rgba(7,64,44,.55)] ${c.card}`}>
                <div className="flex gap-2 sm:gap-3">
                  <Link to={`/product/${p.slug}`} className="relative block h-[86px] w-[68px] sm:h-[96px] sm:w-[96px] shrink-0 overflow-hidden rounded-lg bg-slate-50">
                    <ImageWithFallback src={p.images?.[0]} alt={pick(p, 'name')} className="h-full w-full object-cover" />
                    <span className="absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-md bg-white/95 p-0.5 shadow"><LogoMark className="h-full w-auto" /></span>
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link to={`/product/${p.slug}`} className="line-2 min-h-[27px] text-[11.5px] font-bold sm:min-h-0 sm:text-[13px] leading-snug text-slate-900 hover:text-[#0a5a3c]">
                      {pick(p, 'name')}
                    </Link>
                    <b className={`mt-0.5 text-[12.5px] font-extrabold sm:text-[14px] ${c.price}`}>{money(p.price)}</b>
                  </div>
                </div>
                {/* Cashback pill on its own full-width row: inside the narrow
                    text column it overflowed the card edge on phones. */}
                <span aria-hidden={pct <= 0}
                  className={`mt-1.5 w-fit max-w-full whitespace-nowrap rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ring-1 ring-inset sm:text-[11px] ${c.pill} ${pct > 0 ? '' : 'invisible'}`}>
                  {bn ? `${pct}% ক্যাশব্যাক পান` : `Earn ${pct}% Cashback`}
                </span>
                <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-slate-50 pt-2">
                  {(p.sold ?? 0) > 0
                    ? <span className="flex shrink-0 items-center gap-0.5 text-[10.5px] font-bold text-slate-600 sm:text-[11px]">
                        <Star size={11} className="fill-[#c9a24b] text-[#c9a24b]" />{p.rating?.toFixed(1)}<span className="font-medium text-slate-400">({p.sold})</span>
                      </span>
                    : <span />}
                  <button type="button" onClick={() => add(p)}
                    className={`flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-md bg-gradient-to-r px-2 py-1 text-[10px] font-extrabold text-white shadow-md sm:px-2.5 sm:text-[11.5px] transition hover:brightness-110 active:scale-95 ${c.btn}`}>
                    <Plus size={11} /> {bn ? 'কার্টে যোগ' : 'Add to Cart'}
                  </button>
                </div>
              </div>
            );
          })}
          {!items.length && <p className="col-span-full py-8 text-center text-[12px] font-semibold text-slate-400">{bn ? 'লোড হচ্ছে…' : 'Loading…'}</p>}
        </div>
        {rotTotal > PAGE && (
          <div className="mt-2.5 flex items-center justify-center gap-2"
            aria-label={bn ? 'সব পণ্য ঘুরে আসছে' : 'All products rotate here'}>
            <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
              <span className="block h-full rounded-full bg-[#0a7a4d] transition-all duration-500"
                style={{ width: `${Math.min(100, (rotShown / rotTotal) * 100)}%` }} />
            </span>
            <span className="text-[10px] font-bold text-slate-400">
              {rotShown.toLocaleString(bn ? 'bn-BD' : 'en-US')} / {rotTotal.toLocaleString(bn ? 'bn-BD' : 'en-US')} {bn ? 'পণ্য' : 'products'}
            </span>
          </div>
        )}
      </section>

      {/* Top affiliate & partner stores — grid so every box shows up
          on the phone (no sideways rail hiding them); first 4 + See More */}
      <section className="container-app mt-7">
        <SectionTitle bn={bn} link="/partner-deals"
          title={bn ? 'সেরা অ্যাফিলিয়েট ও পার্টনার স্টোর' : 'Top Affiliate & Partner Stores'} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-5">
          {affVisible.map(b => {
            const c = AFF_COLORS[AFF_TOP.indexOf(b) % AFF_COLORS.length];
            return (
            <div key={b.name} className={`feat-rot relative flex flex-col overflow-hidden rounded-xl bg-gradient-to-br p-2.5 pt-3.5 ring-1 transition hover:shadow-[0_14px_30px_-18px_rgba(7,64,44,.55)] sm:p-3.5 sm:pt-4 ${c.card}`}>
              <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${c.bar}`} />
              <span className="flex min-w-0 items-center gap-2">
                <span className="grid h-8 w-9 shrink-0 place-items-center rounded-lg bg-white p-1 shadow-sm ring-1 ring-black/5 sm:h-10 sm:w-12">
                  <img src={b.logo} alt={`${b.name} logo`} loading="lazy" className="max-h-full max-w-full object-contain" />
                </span>
                <b className="min-w-0 break-words text-[11.5px] font-extrabold leading-tight text-slate-900 sm:text-[13.5px]">{b.name}</b>
              </span>
              <span className={`mt-2 w-fit rounded-full px-2 py-0.5 text-[10.5px] font-extrabold leading-snug sm:text-[11.5px] ${c.pill}`}>
                {b.pct ? (bn ? `সর্বোচ্চ ${b.pct} ক্যাশব্যাক` : `Up to ${b.pct} Cashback`)
                       : (bn ? 'নিজের দামে কিনুন' : 'Shop at your price')}
              </span>
              {b.coupon && (
                <span className="mt-1.5 w-fit rounded border border-dashed border-emerald-300 bg-white/80 px-1.5 py-px text-[10px] font-extrabold tracking-wide text-[#0a5a3c]">{b.coupon}</span>
              )}
              <span className="min-h-2 flex-1" />
              {b.url ? (
                <a href={b.url} target="_blank" rel="sponsored noopener noreferrer"
                  className={`mt-2 block rounded-lg bg-gradient-to-r py-1.5 text-center text-[11px] font-extrabold text-white shadow-md transition hover:brightness-110 active:scale-95 sm:py-2 sm:text-[12px] ${c.btn}`}>
                  {bn ? 'কিনুন ও আয় করুন' : 'Shop & Earn'}
                </a>
              ) : (
                <span className={`mt-2 block rounded-lg bg-white/70 py-1.5 text-center text-[11px] font-extrabold ring-1 ring-black/5 sm:py-2 sm:text-[12px] ${c.pill}`}>
                  {bn ? 'শীঘ্রই আসছে' : 'Coming soon'}
                </span>
              )}
            </div>
            );
          })}
        </div>
        <button type="button" onClick={() => setAffOpen(o => !o)}
          className="mx-auto mt-3 flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-4 py-1.5 text-[12px] font-extrabold text-[#0a5a3c] transition hover:bg-emerald-50 active:scale-95">
          {affOpen ? (bn ? 'কম দেখুন' : 'See Less') : (bn ? `আরও দেখুন (${AFF_TOP.length - 4})` : `See More (${AFF_TOP.length - 4})`)}
        </button>
      </section>
    </>
  );
}

/* Mint refer box like the reference — real referral link when signed in,
   no invented earnings amount, cashback/referral shown without taka. */
export function ReferBox() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const code = (user as any)?.referral_code || (user as any)?.id;
  const link = code ? `ribhlife.com/ref/${code}` : 'ribhlife.com/referral';
  const copy = async () => {
    try { await navigator.clipboard.writeText(`https://${link}`); } catch { /* ignore */ }
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  };
  return (
    <section className="container-app mt-7">
      <div className="rounded-2xl border border-emerald-100 bg-[#eef8f1] p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-slate-900 sm:text-[17px]">
          <Gift size={20} className="text-[#c9a24b]" />
          {bn ? 'রেফার করে ক্যাশব্যাক আয় করুন' : 'Refer & Earn Cashback'}
        </h2>
        <p className="ml-7 mt-0.5 text-[11.5px] font-medium text-slate-500">{bn ? 'প্রতিটি আমন্ত্রণে রিওয়ার্ড পান' : 'Earn rewards per invite'}</p>
        {/* referral line: invite -> friend shops -> cashback % wallet.
            Line draws left-to-right (green -> gold), dots pop in order. */}
        <div className="relative mx-1 mt-4" aria-hidden>
          <div className="absolute left-0 right-0 top-[5px] h-[3px] rounded-full bg-emerald-100" />
          <motion.div className="absolute left-0 right-0 top-[5px] h-[3px] origin-left rounded-full"
            style={{ background: 'linear-gradient(90deg,#0a7a4d,#07402c 55%,#c9a24b)' }}
            initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 1.1, ease: APPLE_EASE }} />
          <div className="relative flex justify-between">
            {[bn ? 'আমন্ত্রণ' : 'Invite', bn ? 'বন্ধু কিনবে' : 'Friend shops', bn ? 'ক্যাশব্যাক % ওয়ালেটে' : 'Cashback % wallet'].map((label, i) => (
              <motion.span key={label} className="flex flex-col items-center gap-1.5"
                initial={{ opacity: 0, scale: 0.6 }} whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: 0.15 + i * 0.4, ease: APPLE_EASE }}>
                <span className={`grid h-[13px] w-[13px] place-items-center rounded-full ring-2 ring-white ${i === 2 ? 'bg-[#c9a24b]' : 'bg-[#0a7a4d]'}`} />
                <span className="text-[10px] font-extrabold text-[#07402c]">{label}</span>
              </motion.span>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-100 bg-white py-1.5 pl-3 pr-1.5">
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-slate-700">{link}</span>
          <button type="button" onClick={copy}
            className="flex shrink-0 items-center gap-1 rounded-md bg-[#0a7a4d] px-3 py-2 text-[11.5px] font-extrabold text-white transition hover:brightness-110 active:scale-95">
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? (bn ? 'কপি হয়েছে' : 'Copied') : (bn ? 'লিংক কপি' : 'Copy Link')}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12.5px] font-bold text-slate-700">
            {user
              ? <>{bn ? 'মোট আয়:' : 'Total Earnings:'} <b className="text-slate-900"><AnimatedCounter value={Number((user.wallet?.available || 0) + (user.wallet?.pending || 0))} format={n => `৳${n.toLocaleString(bn ? 'bn-BD' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} /></b></>
              : (bn ? 'বন্ধুরা কিনলেই রিওয়ার্ড আপনার ওয়ালেটে' : 'Rewards land in your wallet when friends shop')}
          </p>
          <Link to="/dashboard/wallet"
            className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-[12px] font-extrabold text-slate-800 transition hover:border-[#0a5a3c] hover:text-[#0a5a3c]">
            {bn ? 'বিকাশে তুলুন' : 'Withdraw via bKash'}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function EmailUpdate() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/api/newsletter', { email }); } catch { /* still confirm */ }
    setDone(true);
  };
  return (
    <section className="container-app mt-7">
      <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <h2 className="text-[16px] font-extrabold text-slate-900">{bn ? 'RibhLife-এর আপডেট পান' : 'Stay Updated with RibhLife'}</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">
            {bn ? 'সর্বশেষ ডিল আর ক্যাশব্যাক % অফার ইনবক্সে পান।' : 'Get the latest deals and cashback % offers in your inbox.'}
          </p>
        </div>
        {done ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-2.5 text-[12.5px] font-extrabold text-[#0a5a3c] sm:mt-0">✓ {bn ? 'সাবস্ক্রাইব হয়েছে!' : 'Subscribed!'}</p>
        ) : (
          <form onSubmit={submit} className="mt-3 flex w-full max-w-md gap-2 sm:mt-0">
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder={bn ? 'ইমেইল ঠিকানা দিন' : 'Enter your email address'} aria-label="Email"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-[13px] outline-none placeholder:text-slate-400 focus:border-[#0a5a3c]" />
            <button className="flex shrink-0 items-center gap-1 rounded-lg px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:brightness-125 active:scale-95"
              style={{ background: GREEN }}>
              {bn ? 'সাবস্ক্রাইব' : 'Subscribe'} <ArrowRight size={14} />
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

export function MaroonTrust() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  /* Distinct colourful icon per item (Huzaif 2026-12-13: "trust row
     icon sob ek, alada rongin icon koro") — was one HandCoins for all. */
  const items = [
    { icon: Banknote, chip: 'from-[#0a7a4d] to-[#07402c]', label: bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery' },
    { icon: RotateCcw, chip: 'from-amber-400 to-amber-600', label: bn ? 'সহজ রিটার্ন' : 'Easy Returns' },
    { icon: ShieldCheck, chip: 'from-emerald-400 to-emerald-600', label: bn ? 'নিরাপদ পেমেন্ট' : 'Safe Payment' },
    { icon: Wallet, chip: 'from-[#e0b95c] to-[#c9a24b]', label: bn ? 'ক্যাশব্যাক % ওয়ালেটে' : 'Cashback % in Wallet' },
  ];
  return (
    <section className="container-app mt-7">
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-100 bg-white p-4 sm:grid-cols-4">
        {items.map(it => (
          <span key={it.label} className="flex items-center gap-2 text-[12px] font-bold text-slate-700">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br text-white shadow-md ${it.chip}`}>
              <it.icon size={16} />
            </span>
            {it.label}
          </span>
        ))}
      </div>
    </section>
  );
}

/* FabriLife-style arrangement (Huzaif 2026-12-13): audience pills,
   realistic category photo tiles, category poster + 7-product rail
   with View More, separate Free Delivery section. Real photos and
   real products only; cashback % only. */
export function AudiencePills() {
  const { lang } = useLang(); const bn = lang === 'bn';
  const pills = [
    { to: '/category/mens-fashion', t: bn ? 'পুরুষ' : 'Men' },
    { to: '/category/womens-fashion', t: bn ? 'মহিলা' : 'Women' },
    { to: '/category/kids-baby', t: bn ? 'কিডস' : 'Kids' },
    { to: '/collections/free-delivery', t: bn ? 'ফ্রি ডেলিভারি' : 'Free Delivery' },
    { to: '/partner-deals', t: bn ? 'পার্টনার ডিল' : 'Partner Deals' },
    { to: '/products?sort=newest', t: bn ? 'নতুন এসেছে' : 'New Arrivals' },
  ];
  return (
    <section className="container-app mt-3">
      <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        {pills.map((pl, i) => (
          <Link key={pl.to + pl.t} to={pl.to}
            className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-extrabold transition active:scale-95 ${i === 0 ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 ring-1 ring-slate-200 hover:ring-[#c9a24b]'}`}>
            {pl.t}
          </Link>
        ))}
      </div>
    </section>
  );
}

/* Category pictures rotate through ALL products of the category
   (Huzaif 2026-12-13: "ei picture gulo sobsomoy je eki na thake,
   ghure ghure sob product asbe"). One shared fetch of
   /api/categories/images; each tile starts at a random product and
   advances every ~3s (staggered per tile), crossfading with no blur.
   Pauses while the tab is hidden; respects reduced-motion. */
let catImagesPromise: Promise<Record<string, string[]>> | null = null;
function fetchCategoryImages(): Promise<Record<string, string[]>> {
  if (!catImagesPromise) {
    catImagesPromise = api.get('/api/categories/images').catch(() => ({}));
  }
  return catImagesPromise;
}

function RotatingCategoryImage({ slug, fallback, alt, index = 0, className = '' }:
  { slug: string; fallback: string; alt: string; index?: number; className?: string }) {
  const [list, setList] = useState<string[]>(fallback ? [fallback] : []);
  const [pos, setPos] = useState(0);
  const [prev, setPrev] = useState('');
  useEffect(() => {
    let live = true;
    fetchCategoryImages().then(map => {
      const imgs = (map && map[slug]) || [];
      if (live && imgs.length) {
        setList(imgs);
        setPos(Math.floor(Math.random() * imgs.length));
      }
    });
    return () => { live = false; };
  }, [slug]);
  useEffect(() => {
    if (list.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setPos(p => {
        setPrev(list[p]);
        const next = (p + 1) % list.length;
        const pre = new Image(); pre.src = list[(next + 1) % list.length];
        return next;
      });
    }, 3000 + index * 400);
    return () => window.clearInterval(id);
  }, [list, index]);
  const src = list[pos] || fallback;
  return (
    <span className={`relative block overflow-hidden ${className}`}>
      {prev && prev !== src && (
        <img src={prev} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <img key={src} src={src} alt={alt} loading="lazy"
        className="gallery-in absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
    </span>
  );
}

export function CategoryPhotoTiles() {
  const { lang, pick } = useLang(); const bn = lang === 'bn';
  const site = useSite();
  const cats = ((site?.categories || []) as any[]).filter(c => c.image).slice(0, 8);
  if (!cats.length) return null;
  return (
    <section className="container-app mt-5">
      <SectionTitle title={bn ? 'ক্যাটাগরি অনুযায়ী কিনুন' : 'Shop by Category'} link="/products" bn={bn} />
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8 sm:gap-3">
        {cats.map((c, i) => (
          <Link key={c.slug} to={`/category/${c.slug}`} className="group text-center">
            <RotatingCategoryImage slug={c.slug} fallback={c.image} alt={pick(c, 'name')} index={i}
              className="aspect-[3/4] rounded-xl bg-[#f7f5f0] ring-1 ring-slate-100" />
            <span className="mt-1.5 block text-[10.5px] font-bold leading-tight text-slate-700">{pick(c, 'name')}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ProductRail({ items }: { items: Product[] }) {
  return (
    <div className="no-scrollbar -mx-3 flex gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
      {items.map(p => (
        <div key={p.id} className="w-[160px] shrink-0 sm:w-[190px]"><ProductCard p={p} /></div>
      ))}
    </div>
  );
}

export function FreeDeliverySection() {
  const { lang } = useLang(); const bn = lang === 'bn';
  const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    api.get('/api/products?type=direct&sort=popular&limit=8')
      .then(d => setItems((d.products || d || []) as Product[])).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <section className="container-app mt-8">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[16px] font-extrabold tracking-tight text-slate-900 sm:text-[19px]">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#07402c] text-[#e7cf8a]"><Truck size={16} /></span>
          {bn ? 'ফ্রি ডেলিভারি' : 'Free Delivery'}
        </h2>
        <Link to="/collections/free-delivery" className="shrink-0 text-[12px] font-bold text-[#0a5a3c] hover:underline">
          {bn ? 'আরও দেখুন →' : 'View More →'}
        </Link>
      </div>
      <ProductRail items={items} />
    </section>
  );
}

export function CategoryPosterRails() {
  const { lang, pick } = useLang(); const bn = lang === 'bn';
  const site = useSite();
  const cats = ((site?.categories || []) as any[]).filter(c => c.image).slice(0, 2);
  const [rails, setRails] = useState<Record<string, Product[]>>({});
  const slugs = cats.map(c => c.slug).join(',');
  useEffect(() => {
    if (!slugs) return;
    slugs.split(',').forEach(slug => {
      api.get(`/api/products?category=${encodeURIComponent(slug)}&type=direct&sort=popular&limit=7`)
        .then(d => setRails(r => ({ ...r, [slug]: (d.products || d || []) as Product[] })))
        .catch(() => {});
    });
  }, [slugs]);
  if (!cats.length) return null;
  return (
    <>
      {cats.map(c => {
        const items = rails[c.slug] || [];
        if (!items.length) return null;
        return (
          <section key={c.slug} className="container-app mt-8">
            <SectionTitle title={pick(c, 'name')} link={`/category/${c.slug}`} bn={bn} />
            <div className="flex gap-3">
              <Link to={`/category/${c.slug}`} className="group relative hidden w-[200px] shrink-0 overflow-hidden rounded-2xl sm:block">
                <RotatingCategoryImage slug={c.slug} fallback={c.image} alt={pick(c, 'name')} index={3}
                  className="absolute inset-0 h-full w-full" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-3 right-3 text-white">
                  <b className="block text-[16px] font-extrabold leading-tight">{pick(c, 'name')}</b>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#e7cf8a]">
                    {bn ? 'আরও দেখুন' : 'View More'} <ArrowRight size={12} />
                  </span>
                </span>
              </Link>
              <div className="min-w-0 flex-1"><ProductRail items={items} /></div>
            </div>
          </section>
        );
      })}
    </>
  );
}
