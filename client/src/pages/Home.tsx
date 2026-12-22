import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, Crown, Headset, Leaf, PackageSearch, RotateCcw,
  ShieldCheck, ShoppingBag, Truck, } from 'lucide-react';
import { useLang } from '../i18n';
import { api } from '../lib/api';
import { useSite } from '../lib/site';
import { APPLE_EASE } from '../components/motion';
import { CategoryIcon, ShopLogo } from '../components/ui';
import ProductCard, { Product, ProductSkeletonGrid } from '../components/ProductCard';

interface Shop {
  id: number; slug: string; name: string; niche_bn: string; icon: string;
  product_count: number;
}

interface FeaturedSlot {
  slot_id: number; label: string; target_type: 'shop' | 'product';
  href: string;
  shop: { id: number; slug: string; name: string; niche_bn: string;
    icon: string; logo_url?: string | null };
  product: (Product & { images: string[] }) | null;
}

/* Anonymous visitor id shared with page-view analytics; the server
   hashes it and dedupes Featured impressions per visitor/day. */
function visitorId() {
  try {
    let v = localStorage.getItem('ribhlife_vid');
    if (!v) {
      v = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('ribhlife_vid', v);
    }
    return v;
  } catch { return ''; }
}

/* RibhLife home — ChatGPT picture design (Huzaif 2026-12-20:
   "ei picture er moto ui design koro"): teal header, mint hero
   "Shop. Share. Earn.", Shop by Category tiles, Featured Shops,
   Trending Products, publisher banner, trust row, dark-teal footer.
   Real shops/products only; no fake rating, no cashback promise
   (cashback OFF), no girl's face — real product collage instead. */

const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Tech & Gadgets', 'rannaghor-hub': 'Kitchen Essentials',
  'ghursaj': 'Home Living', 'glownext-bd': 'Beauty & Care',
  'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids Collection', 'boighor': 'Books', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Collection',
};
const nicheEn = (s: Shop) => NICHE_EN[s.slug] || s.niche_bn;

function SectionHead({ title, to, linkLabel }: { title: string; to: string; linkLabel: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-[20px] font-black tracking-tight text-[#0b3436] sm:text-[24px]">{title}</h2>
      <Link to={to} className="flex shrink-0 items-center gap-1 text-[13px] font-extrabold text-[#087f72] hover:underline">
        {linkLabel} <ArrowRight size={14} />
      </Link>
    </div>
  );
}

export default function Home() {
  const { lang, pick, fmt } = useLang();
  const bn = lang === 'bn';
  const site = useSite();
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [featured, setFeatured] = useState<FeaturedSlot[]>([]);

  useEffect(() => {
    api.get('/api/reseller/shops').then(r => setShops(r.shops || [])).catch(() => setShops([]));
    /* Featured slots (max 4, admin-approved). Empty = section hidden,
       never a fake/empty box. Impressions are anonymous + deduped
       server-side per visitor per day. */
    api.get('/api/featured').then(r => {
      const slots: FeaturedSlot[] = r.featured || [];
      setFeatured(slots);
      if (slots.length) api.post('/api/featured/events', {
        type: 'impression', slot_ids: slots.map(s => s.slot_id),
        visitor_id: visitorId() }).catch(() => {});
    }).catch(() => setFeatured([]));
    /* Seeded random per page load (Huzaif 2026-12-21: "Home page e
       sobsomoy ek product thake kno") — each visit shows different
       in-stock products first; same seed would stay stable. */
    api.get<Product[]>(`/api/products?type=direct&limit=60&sort=random&seed=${Math.floor(Math.random() * 1000000000)}`)
      .then(r => setProducts((Array.isArray(r) ? r : (r as any).products || [])
        .filter((p: Product) => (p.stock ?? 0) > 0 && p.images?.[0])))
      .catch(() => setProducts([]));
  }, []);

  const categories = (site?.categories || []).filter(c => (c.product_count ?? 1) > 0).slice(0, 10);
  const trending = useMemo(() => {
    if (!products) return [];
    const seen = new Set<string>(); const out: Product[] = [];
    for (const p of products) {
      const k = p.category?.slug || 'x';
      if (seen.has(k) && out.length >= 6) continue;
      seen.add(k); out.push(p);
      if (out.length >= 12) break;
    }
    return out;
  }, [products]);
  const heroImgs = trending.slice(0, 3);
  const totalProducts = shops.reduce((a, x) => a + (x.product_count || 0), 0);

  return (
    <div className="bg-[#f4f7f7]" data-no-reveal>
      {/* ---------- mint hero: Shop. Share. Earn. ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#e8f6f3] via-[#d7efe9] to-[#bfe6dd]">
        <Leaf aria-hidden className="absolute -left-6 top-10 h-36 w-36 rotate-[24deg] text-[#087f72]/10" />
        <Leaf aria-hidden className="absolute bottom-6 left-[42%] hidden h-24 w-24 -rotate-[30deg] text-[#087f72]/10 lg:block" />
        <div className="container-app relative grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.05fr_.95fr] lg:py-16">
          <div>
            <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: APPLE_EASE }}
              className="flex items-center gap-2 text-[26px] font-black tracking-tight text-[#0b3436] sm:text-[32px]">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#087f72] text-white"><Leaf size={19} /></span>
              RibhLife
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.08, ease: APPLE_EASE }}
              className="mt-3 text-[40px] font-black leading-[1.05] tracking-[-.03em] text-[#0b3436] sm:text-[56px]">
              {bn ? <>পছন্দের পণ্য<br /><span className="text-[#e8890c]">নিশ্চিন্তে কিনুন।</span></>
                  : <>Shop your favourites, <span className="text-[#e8890c]">with confidence.</span></>}
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.18, ease: APPLE_EASE }}
              className="mt-4 max-w-md text-[15px] font-medium leading-relaxed text-[#33565a] sm:text-[17px]">
              {bn
                ? '৫টি আলাদা শপ থেকে পছন্দের পণ্য কিনুন — সারাদেশে ক্যাশ অন ডেলিভারি।'
                : 'Discover products from 5 separate shops, with cash on delivery across Bangladesh.'}
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.28, ease: APPLE_EASE }}
              className="mt-7 flex flex-wrap gap-3">
              <Link to="/products"
                className="inline-flex items-center gap-2 rounded-full bg-[#087f72] px-7 py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/30 transition hover:bg-[#075e59] active:scale-[.97]">
                {bn ? 'কেনাকাটা করুন' : 'Shop Now'} <ArrowRight size={17} />
              </Link>
              <Link to="/shops"
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#087f72]/40 bg-white/70 px-7 py-3.5 text-[15px] font-extrabold text-[#075e59] transition hover:border-[#087f72] active:scale-[.97]">
                {bn ? 'শপ দেখুন' : 'Explore Shops'}
              </Link>
            </motion.div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[13px] font-bold text-[#33565a]">
              <span className="flex items-center gap-1.5"><Truck size={16} className="text-[#087f72]" />{bn ? 'সারাদেশে ক্যাশ অন ডেলিভারি' : 'Cash on Delivery nationwide'}</span>
              <span className="flex items-center gap-1.5"><ShieldCheck size={16} className="text-[#087f72]" />{bn ? 'সহজ রিটার্ন' : 'Easy returns'}</span>
            </div>
          </div>

          {/* right: premium card + real product collage (faceless) */}
          <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.2, ease: APPLE_EASE }}
            className="relative mx-auto w-full max-w-[480px] pb-10">
            <div className="grid grid-cols-3 gap-3">
              {(heroImgs.length ? heroImgs : [null, null, null]).map((p, i) => (
                <div key={p?.id ?? i}
                  className={`overflow-hidden rounded-3xl bg-white shadow-xl shadow-[#075e59]/15 ring-1 ring-black/5 ${i === 1 ? 'mt-8' : ''}`}>
                  {p
                    ? <Link to={`/product/${p.slug}`} aria-label={pick(p, 'name')}>
                        <img src={p.images[0]} alt={pick(p, 'name')} className="aspect-[3/4] w-full object-contain p-2" loading="lazy" />
                      </Link>
                    : <div className="skeleton aspect-[3/4] w-full" />}
                </div>
              ))}
            </div>
            <div className="absolute bottom-0 left-1/2 flex w-[94%] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#0b3436] px-5 py-4 text-white shadow-2xl shadow-[#0b3436]/40 sm:left-auto sm:right-0 sm:w-auto sm:translate-x-0">
              <Crown size={26} className="shrink-0 text-[#f4c542]" />
              <div>
                <p className="text-[14px] font-black leading-tight">Premium Shopping Experience</p>
                <p className="mt-0.5 text-[12px] font-semibold text-white/70">
                  {shops.length || 5} {bn ? 'শপ' : 'shops'}
                  {totalProducts > 0 && <> · {totalProducts.toLocaleString()} {bn ? 'পণ্য' : 'products'}</>}
                  {' '}· {bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
                </p>
              </div>
              <ShoppingBag size={22} className="ml-2 shrink-0 text-[#7fd1c4]" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------- Shop by Category ---------- */}
      <section className="container-app py-9 sm:py-12">
        <SectionHead title={bn ? 'ক্যাটাগরি অনুযায়ী কিনুন' : 'Shop by Category'} to="/products" linkLabel={bn ? 'সব দেখুন' : 'View All'} />
        <div className="grid grid-cols-5 gap-2.5 sm:gap-3 lg:grid-cols-10">
          {(categories.length ? categories : shops.map(s => ({
            slug: '', name_en: nicheEn(s), name_bn: s.niche_bn, product_count: s.product_count,
          }))).slice(0, 10).map((c, i) => (
            <Link key={`${c.slug}-${i}`} to={c.slug ? `/category/${c.slug}` : '/products'}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-[#dce8e6] bg-white px-1.5 py-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-[#087f72]/50 hover:shadow-md">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#e8f6f3] text-[#087f72] transition group-hover:bg-[#087f72] group-hover:text-white sm:h-14 sm:w-14">
                <CategoryIcon slug={c.slug} size={24} />
              </span>
              <span className="line-2 text-[11px] font-bold leading-tight text-[#0b3436] sm:text-[12px]">{pick(c, 'name')}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- Featured slots (max 4, admin-approved; hidden
          completely when none is active — no empty box, no fake) ---------- */}
      {featured.length > 0 && (
        <section className="container-app pb-9 sm:pb-12" aria-label="Featured">
          <SectionHead title="Featured" to="/shops"
            linkLabel={bn ? 'শপ দেখুন' : 'Explore Shops'} />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {featured.map(s => {
              const p = s.product;
              const off = p?.old_price && p.old_price > p.price
                ? Math.round((1 - p.price / p.old_price) * 100) : 0;
              const click = () => api.post('/api/featured/events', {
                type: 'click', slot_id: s.slot_id, visitor_id: visitorId(),
              }).catch(() => {});
              return (
                <Link key={s.slot_id} to={s.href} onClick={click}
                  className="group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[#f0d9ae] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#075e59]/10">
                  <span className="absolute left-2.5 top-2.5 z-10 rounded-full bg-[#e8890c] px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-white shadow">
                    Featured
                  </span>
                  {p ? (
                    <>
                      <span className="block aspect-[4/5] bg-[#f4f7f7] p-2">
                        <img src={p.images?.[0] || ''} alt={pick(p, 'name')}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-700 group-hover:scale-[1.03]" />
                      </span>
                      <span className="flex flex-1 flex-col gap-1 p-3.5">
                        <span className="line-2 min-h-[32px] text-[13px] font-medium leading-snug text-[#0b3436]">
                          {pick(p, 'name')}
                        </span>
                        <span className="truncate text-[11.5px] font-bold text-[#087f72]">
                          {s.shop.name}
                        </span>
                        <span className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
                          <span className="text-[16px] font-extrabold leading-none text-[#0b3436]">
                            {fmt(p.price)}
                          </span>
                          {off > 0 && (
                            <>
                              <span className="text-[11.5px] font-semibold text-[#6b7f83] line-through">
                                {fmt(p.old_price)}
                              </span>
                              <span className="text-[11.5px] font-extrabold text-[#087f72]">
                                -{off}%
                              </span>
                            </>
                          )}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="flex aspect-[4/5] flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#087f72] to-[#0b3436] p-4 text-center">
                        <ShopLogo name={s.shop.name} slug={s.shop.slug} size="lg" />
                        <span className="text-[15px] font-black leading-tight text-white">
                          {s.shop.name}
                        </span>
                        <span className="text-[12px] font-semibold text-white/80">
                          {s.shop.niche_bn}
                        </span>
                      </span>
                      <span className="p-3.5">
                        <span className="inline-block rounded-full bg-[#e8f6f3] px-2.5 py-1 text-[11px] font-extrabold text-[#075e59]">
                          {bn ? 'শপ দেখুন' : 'View shop'}
                        </span>
                      </span>
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ---------- Our Shops ---------- */}
      <section className="container-app pb-9 sm:pb-12">
        <SectionHead title={bn ? 'আমাদের শপসমূহ' : 'Our Shops'} to="/shops" linkLabel={bn ? 'শপ দেখুন' : 'Explore Shops'} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {shops.map(sh => (
            <Link key={sh.id} to={`/shop/${sh.slug}`}
              className="group overflow-hidden rounded-3xl border border-[#dce8e6] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#075e59]/10">
              <div className="flex items-center justify-between bg-gradient-to-br from-[#087f72] to-[#0b3436] px-4 py-4">
                <ShopLogo name={sh.name} slug={sh.slug} size="lg" />
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-extrabold text-white">
                  {sh.product_count.toLocaleString()} {bn ? 'পণ্য' : 'products'}
                </span>
              </div>
              <div className="px-4 py-3.5">
                <b className="block truncate text-[15px] font-black tracking-tight text-[#0b3436] group-hover:text-[#087f72]">{sh.name}</b>
                <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-[#5b7377]">{bn ? sh.niche_bn : nicheEn(sh)}</span>
                <span className="mt-2.5 inline-block rounded-full bg-[#e8f6f3] px-2.5 py-1 text-[11px] font-extrabold text-[#075e59]">
                  {bn ? 'শপ দেখুন' : 'View shop'}
                </span>
              </div>
            </Link>
          ))}
          {!shops.length && Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-[168px] rounded-3xl" />)}
        </div>
      </section>

      {/* ---------- Products For You (rotating random picks, honest
          heading — not claimed as most-sold/trending) ---------- */}
      <section className="container-app pb-9 sm:pb-12">
        <SectionHead title={bn ? 'আপনার জন্য পণ্য' : 'Products For You'} to="/products" linkLabel={bn ? 'সব দেখুন' : 'View All'} />
        {products === null
          ? <ProductSkeletonGrid n={6} />
          : trending.length
            ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                {trending.map(p => <ProductCard key={p.id} p={p} />)}
              </div>
            : <p className="rounded-3xl border border-[#dce8e6] bg-white p-10 text-center font-bold text-[#5b7377]">
                {bn ? 'পণ্য লোড হচ্ছে…' : 'Products are loading…'}
              </p>}
      </section>

      {/* ---------- trust row ---------- */}
      <section className="border-t border-[#dce8e6] bg-white">
        <div className="container-app grid grid-cols-2 gap-5 py-8 lg:grid-cols-4">
          {[
            { icon: Truck, t: bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery', d: bn ? 'নিশ্চিন্তে অর্ডার করুন' : 'Shop with confidence' },
            { icon: RotateCcw, t: bn ? 'সহজ রিটার্ন' : 'Easy Returns', d: bn ? 'রিটার্ন নীতি দেখুন' : 'See our return policy' },
            { icon: PackageSearch, t: bn ? 'অর্ডার ট্র্যাকিং' : 'Order Tracking', d: bn ? 'যেকোনো সময় অবস্থা দেখুন' : 'Track your order anytime' },
            { icon: Headset, t: bn ? 'সাপোর্ট' : 'Support', d: 'ribhlife@gmail.com' },
          ].map(x => (
            <div key={x.t} className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#e8f6f3] text-[#087f72]"><x.icon size={21} /></span>
              <div className="min-w-0">
                <b className="block truncate text-[13.5px] font-extrabold text-[#0b3436]">{x.t}</b>
                <span className="block truncate text-[12px] font-semibold text-[#5b7377]">{x.d}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
