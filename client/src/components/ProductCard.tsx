import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Heart, ShoppingCart, Star, Store, Truck } from 'lucide-react';
import { useLang } from '../i18n';
import { useCart, useToast, useWishlist } from '../lib/store';
import { ImageWithFallback } from './ui';
import { flyToCart } from '../lib/flyToCart';
import { motion } from 'framer-motion';
import { APPLE_EASE, Reveal } from './motion';

export interface Product {
  id: number; slug: string; product_type: 'direct' | 'affiliate';
  name_en: string; name_bn: string; desc_en?: string; desc_bn?: string;
  images: string[]; price: number; old_price?: number | null;
  stock?: number; cashback?: number; merchant?: string; rating: number; sold: number;
  category?: { slug: string; name_en: string; name_bn: string } | null;
  variants?: { name: string; options: string[] }[];
  affiliate_cashback_pct?: number;
  cashback_eligible?: string;
}

/* Only the logo's two colours everywhere (Huzaif): green + gold.
   Cards alternate green / gold accents: coloured price, cashback pill
   and filled green Add to Cart button (same green everywhere) on every card. */
export const CARD_COLORS = [
  { price: 'text-[#0a5a3c]', pill: 'bg-emerald-100 text-[#0a5a3c] ring-emerald-200', btn: 'from-slate-900 to-black shadow-slate-900/25', card: 'border-slate-100 bg-white hover:border-emerald-200', name: 'hover:text-[#0a5a3c]' },
  { price: 'text-[#a9822e]', pill: 'bg-amber-100 text-[#8a6a1f] ring-amber-200', btn: 'from-slate-900 to-black shadow-slate-900/25', card: 'border-slate-100 bg-white hover:border-amber-200', name: 'hover:text-[#a9822e]' },
] as const;

export default function ProductCard({ p, compact }: { p: Product; compact?: boolean }) {
  const { t, pick, lang, fmt } = useLang();
  const cart = useCart();
  const wish = useWishlist();
  const { push } = useToast();
  const isDirect = p.product_type === 'direct';
  const out = isDirect && (p.stock ?? 0) <= 0;
  const img = p.images?.[0] || '';
  const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  const c = CARD_COLORS[Math.abs(p.id) % CARD_COLORS.length];
  const cashPct = p.cashback && p.price > 0 ? Math.round((p.cashback / p.price) * 100) : 0;

  const addCart = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!isDirect || out) return;
    flyToCart((e.currentTarget as HTMLElement).closest('.dz-card')?.querySelector('img') || e.currentTarget, img);
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: img, stock: p.stock || 0, cashback: p.cashback || 0,
      variant: Object.fromEntries((p.variants || []).map(v => [v.name, v.options[0]]))
    });
    push(lang === 'bn' ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };
  const toggleWish = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const added = wish.toggle(p.id);
    push(added ? (lang === 'bn' ? 'উইশলিস্টে যোগ হয়েছে' : 'Added to wishlist') : (lang === 'bn' ? 'উইশলিস্ট থেকে সরানো হয়েছে' : 'Removed from wishlist'), 'info');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 56, scale: 0.94 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-4% 0px -4% 0px' }}
      whileHover={{ y: -8, scale: 1.015 }}
      whileTap={{ scale: 0.95 }}
      transition={{ duration: 0.85, delay: (Math.abs(p.id) % 6) * 0.07, ease: APPLE_EASE }}
      className={`dz-card group relative flex h-full flex-col overflow-hidden rounded-xl border transition-shadow hover:shadow-[0_14px_30px_-18px_rgba(7,64,44,.55)] ${c.card}`}>
      <Link to={`/product/${p.slug}`} className="dz-shine relative block aspect-square overflow-hidden bg-[#f7f5f0]">
        <ImageWithFallback src={img} alt={pick(p, 'name')} className={img.startsWith('/logos/') ? "h-full w-full object-contain bg-white p-10" : "h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.12]"} />
        <div className="absolute left-1.5 top-1.5 flex flex-col gap-1">
          {off > 0 && <span className="chip w-fit rounded bg-[#07402c] px-1.5 font-extrabold text-[#e8cf8f] shadow-md shadow-emerald-900/30">-{off}%</span>}
          {out && <span className="chip w-fit bg-slate-800 text-white">{t('c.outStock')}</span>}
        </div>
        {isDirect && !out && (
          <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[9.5px] font-extrabold text-[#0a5a3c] shadow-sm">
            <Truck size={11} />{lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free Delivery'}
          </span>
        )}
        <button
          onClick={toggleWish}
          aria-label={t('nav.wishlist')}
          className={`absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white/90 shadow-sm ring-1 ring-slate-200 ${
            wish.has(p.id) ? 'text-[#c9a24b]' : 'text-[#0a7a4d]'
          }`}
        >
          <span key={String(wish.has(p.id))} className="dz-heart grid place-items-center"><Heart size={12} fill={wish.has(p.id) ? 'currentColor' : 'none'} /></span>
        </button>
      </Link>
      {/* FabriLife shop-card style: short body — 2-line name, one price row
          with a round black cart button, no full-width button bar. */}
      <div className="flex flex-1 flex-col gap-0.5 p-2">
        <Link to={`/product/${p.slug}`} className={`line-2 min-h-[28px] text-[12px] font-medium leading-tight text-slate-800 ${c.name}`}>
          {pick(p, 'name')}
        </Link>
        <div className="mt-auto flex items-end justify-between gap-1.5">
          <div className="min-w-0">
            {p.price > 0 ? (
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-[14px] font-extrabold leading-none text-slate-900">{fmt(p.price)}</span>
                {p.old_price && p.old_price > p.price ? <span className="text-[10.5px] font-semibold text-slate-400 line-through">{fmt(p.old_price)}</span> : null}
              </span>
            ) : <span className={`text-[11px] font-extrabold ${c.price}`}>{lang === 'bn' ? 'দাম পার্টনার সাইটে' : 'Price at partner'}</span>}
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[10px] font-bold leading-none">
              {isDirect && cashPct > 0 && <span className="text-[#a9822e]">{cashPct.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}% {t('c.cashback')}</span>}
              {!isDirect && <span className="inline-flex items-center gap-0.5 text-[#8a6a1f]"><Store size={10} strokeWidth={2.5} />{p.merchant}</span>}
              {(p.sold ?? 0) > 0 && (
                <span className="inline-flex items-center gap-0.5 font-semibold text-slate-500">
                  <Star size={10} className="fill-amber-400 text-amber-400" />{p.rating?.toFixed(1)} ({p.sold})
                </span>
              )}
              {isDirect && !out && (p.stock ?? 0) <= 5 && <span className="text-[#a9822e]">{t('c.onlyLeft', { n: p.stock ?? 0 })}</span>}
            </p>
          </div>
          {isDirect ? (
            <button
              onClick={addCart}
              disabled={out}
              aria-label={out ? t('c.outStock') : t('c.addToCart')}
              title={out ? t('c.outStock') : t('c.addToCart')}
              className="dz-add grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-900 text-white shadow-md shadow-slate-900/25 transition hover:bg-black active:scale-90 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              <ShoppingCart size={14} />
            </button>
          ) : (
            <Link
              to={`/product/${p.slug}`}
              aria-label={t('c.shopAtPartner')}
              title={t('c.shopAtPartner')}
              className="dz-add grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-900 text-white shadow-md shadow-slate-900/25 transition hover:bg-black active:scale-90"
            >
              <ExternalLink size={14} />
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function ProductGrid({ products, cols = 4 }: { products: Product[]; cols?: 2 | 3 | 4 }) {
  const cls = cols === 2
    ? 'grid grid-cols-2 gap-2'
    : 'grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4';
  return (
    <div className={cls}>
      {products.map((p, i) => <Reveal key={p.id} delay={(i % 4) * 90} noBlur className="h-full"><ProductCard p={p} /></Reveal>)}
    </div>
  );
}

/* Daraz-style shimmer skeleton while product grids load */
export function ProductSkeletonGrid({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
          <div className="skeleton aspect-square" />
          <div className="space-y-1 p-2">
            <div className="skeleton h-3 w-4/5 rounded" />
            <div className="skeleton h-3 w-3/5 rounded" />
            <div className="skeleton h-4 w-2/5 rounded" />
            <div className="skeleton h-4 w-2/5 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
