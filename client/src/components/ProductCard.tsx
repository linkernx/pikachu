import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Heart, ShoppingCart, Star, Store } from 'lucide-react';
import { useLang } from '../i18n';
import { useCart, useToast, useWishlist } from '../lib/store';
import { ImageWithFallback, TypeBadge } from './ui';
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
  { price: 'text-[#0a5a3c]', pill: 'bg-emerald-100 text-[#0a5a3c] ring-emerald-200', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30', card: 'border-emerald-200 bg-gradient-to-b from-white to-emerald-50/80 hover:border-[#c9a24b]', name: 'hover:text-[#0a5a3c]' },
  { price: 'text-[#a9822e]', pill: 'bg-amber-100 text-[#8a6a1f] ring-amber-200', btn: 'from-[#0a7a4d] to-[#07402c] shadow-emerald-700/30', card: 'border-amber-200 bg-gradient-to-b from-white to-amber-50/80 hover:border-[#0a7a4d]', name: 'hover:text-[#a9822e]' },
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
      initial={{ opacity: 0, y: 56, scale: 0.94, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-4% 0px -4% 0px' }}
      whileHover={{ y: -8, scale: 1.015 }}
      whileTap={{ scale: 0.95 }}
      transition={{ duration: 0.85, delay: (Math.abs(p.id) % 6) * 0.07, ease: APPLE_EASE }}
      className={`dz-card group relative flex h-full flex-col overflow-hidden rounded-xl border transition-shadow hover:shadow-[0_14px_30px_-18px_rgba(7,64,44,.55)] ${c.card}`}>
      <Link to={`/product/${p.slug}`} className="dz-shine relative block aspect-[4/5] overflow-hidden bg-slate-50">
        <ImageWithFallback src={img} alt={pick(p, 'name')} className={img.startsWith('/logos/') ? "h-full w-full object-contain bg-white p-10" : "h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.12]"} />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <TypeBadge type={p.product_type} />
          {off > 0 && <span className="chip w-fit rounded bg-[#07402c] px-1.5 font-extrabold text-[#e8cf8f] shadow-md shadow-emerald-900/30">-{off}%</span>}
          {out && <span className="chip w-fit bg-slate-800 text-white">{t('c.outStock')}</span>}
        </div>
        <button
          onClick={toggleWish}
          aria-label={t('nav.wishlist')}
          className={`absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-white/95 shadow-card ring-1 ring-amber-300 ${
            wish.has(p.id) ? 'text-[#c9a24b]' : 'text-[#0a7a4d]'
          }`}
        >
          <span key={String(wish.has(p.id))} className="dz-heart grid place-items-center"><Heart size={13} fill={wish.has(p.id) ? 'currentColor' : 'none'} /></span>
        </button>
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <Link to={`/product/${p.slug}`} className={`line-2 min-h-[30px] text-[12px] font-semibold leading-snug text-slate-800 ${c.name}`}>
          {pick(p, 'name')}
        </Link>
        {(p.sold ?? 0) > 0 && (
          <p className="flex items-center gap-1 text-[10px] text-slate-500">
            <Star size={11} className="fill-amber-400 text-amber-400" />
            <b className="text-slate-700">{p.rating?.toFixed(1)}</b>
            <span>· {p.sold} {lang === 'bn' ? 'বিক্রি' : 'sold'}</span>
          </p>
        )}
        {isDirect && !out && (
          <p className="flex items-center gap-1 text-[10px] font-semibold text-[#0a7a4d]"><span className="h-1.5 w-1.5 rounded-full bg-[#c9a24b]" />
            {(p.stock ?? 0) <= 5 ? t('c.onlyLeft', { n: p.stock ?? 0 }) : t('c.inStock')}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-0.5">
          {p.price > 0 ? (<span className="flex flex-wrap items-baseline gap-1.5"><span className={`text-sm font-extrabold ${c.price}`}>{fmt(p.price)}</span>{p.old_price && p.old_price > p.price ? <span className="text-[11px] font-semibold text-slate-400 line-through">{fmt(p.old_price)}</span> : null}</span>) : <span className={`text-[11px] font-extrabold ${c.price}`}>{lang === 'bn' ? 'দাম পার্টনার সাইটে' : 'Price at partner'}</span>}
        </div>
        {isDirect ? (
          <div className="flex flex-wrap gap-1">
            {cashPct > 0 && <span className={`w-fit whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ring-1 ring-inset ${c.pill}`}>{cashPct.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}% {t('c.cashback')}</span>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            <span className="chip bg-amber-100 text-[#8a6a1f] ring-1 ring-inset ring-amber-200">
              <Store size={11} strokeWidth={2.5} /> {p.merchant}
            </span>
            <span className="chip bg-emerald-100 text-[#0a5a3c] ring-1 ring-inset ring-emerald-200">💰 {t('p.commissionChip', { pct: p.affiliate_cashback_pct || 40 })}</span>
          </div>
        )}
        {isDirect ? (
          <button
            onClick={addCart}
            disabled={out}
            className={`dz-add mt-1 flex w-full items-center justify-center gap-1 rounded-lg bg-gradient-to-r py-1.5 text-[11px] font-extrabold text-white shadow-md transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-400 disabled:shadow-none ${c.btn}`}
          >
            <ShoppingCart size={12} /> {out ? t('c.outStock') : t('c.addToCart')}
          </button>
        ) : (
          <Link
            to={`/product/${p.slug}`}
            className={`dz-add mt-1 flex w-full items-center justify-center gap-1 rounded-lg bg-gradient-to-r py-1.5 text-[11px] font-extrabold text-white shadow-md transition hover:brightness-110 active:scale-95 ${c.btn}`}
          >
            <ExternalLink size={12} /> {t('c.shopAtPartner')}
          </Link>
        )}
      </div>
    </motion.div>
  );
}

export function ProductGrid({ products, cols = 4 }: { products: Product[]; cols?: 2 | 3 | 4 }) {
  const cls = cols === 2
    ? 'grid grid-cols-2 gap-3'
    : 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4';
  return (
    <div className={cls}>
      {products.map((p, i) => <Reveal key={p.id} delay={(i % 4) * 90} className="h-full"><ProductCard p={p} /></Reveal>)}
    </div>
  );
}

/* Daraz-style shimmer skeleton while product grids load */
export function ProductSkeletonGrid({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
          <div className="skeleton aspect-[4/5]" />
          <div className="space-y-1.5 p-2.5">
            <div className="skeleton h-3 w-4/5 rounded" />
            <div className="skeleton h-3 w-3/5 rounded" />
            <div className="skeleton h-4 w-2/5 rounded" />
            <div className="skeleton h-8 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}
