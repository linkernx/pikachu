import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Heart, ShoppingCart, Star, Store } from 'lucide-react';
import { useLang } from '../i18n';
import { useCart, useToast, useWishlist } from '../lib/store';
import { CashbackChip, ImageWithFallback, Price, TypeBadge } from './ui';
import { flyToCart } from '../lib/flyToCart';
import { Reveal } from './motion';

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

export default function ProductCard({ p, compact }: { p: Product; compact?: boolean }) {
  const { t, pick, lang, fmt } = useLang();
  const cart = useCart();
  const wish = useWishlist();
  const { push } = useToast();
  const isDirect = p.product_type === 'direct';
  const out = isDirect && (p.stock ?? 0) <= 0;
  const img = p.images?.[0] || '';
  const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;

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
    <div className="dz-card group relative flex h-full flex-col overflow-hidden rounded-[18px] border border-emerald-900/5 bg-white shadow-[0_10px_30px_-18px_rgba(7,64,44,.35)]">
      <Link to={`/product/${p.slug}`} className="dz-shine relative block aspect-square overflow-hidden bg-slate-50">
        <ImageWithFallback src={img} alt={pick(p, 'name')} className="h-full w-full object-cover" />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <TypeBadge type={p.product_type} />
          {off > 0 && <span className="chip dz-pulse w-fit rounded-full bg-[#ff6b5e] px-2 text-white">-{off}% {t('c.off')}</span>}
          {out && <span className="chip w-fit bg-slate-800 text-white">{t('c.outStock')}</span>}
        </div>
        <button
          onClick={toggleWish}
          aria-label={t('nav.wishlist')}
          className={`absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow-card ${
            wish.has(p.id) ? 'text-red-500' : 'text-slate-400'
          }`}
        >
          <span key={String(wish.has(p.id))} className="dz-heart grid place-items-center"><Heart size={15} fill={wish.has(p.id) ? 'currentColor' : 'none'} /></span>
        </button>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link to={`/product/${p.slug}`} className="line-2 min-h-[38px] text-[13px] font-semibold leading-snug text-slate-800 hover:text-brand-700">
          {pick(p, 'name')}
        </Link>
        {(p.sold ?? 0) > 0 && (
          <p className="flex items-center gap-1 text-[11px] text-slate-500">
            <Star size={11} className="fill-amber-400 text-amber-400" />
            <b className="text-slate-700">{p.rating?.toFixed(1)}</b>
            <span>· {p.sold} {lang === 'bn' ? 'বিক্রি' : 'sold'}</span>
          </p>
        )}
        {isDirect && !out && (
          <p className="text-[11px] text-slate-400">
            {(p.stock ?? 0) <= 5 ? t('c.onlyLeft', { n: p.stock ?? 0 }) : t('c.inStock')}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          {p.price > 0 ? <Price value={p.price} old={p.old_price} size={compact ? 'sm' : 'md'} /> : <span className="text-[12px] font-extrabold text-[#0a5a3c]">{lang === 'bn' ? 'দাম পার্টনার সাইটে' : 'Price at partner'}</span>}
          {p.old_price && p.old_price > p.price && (
            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-extrabold text-red-600 ring-1 ring-inset ring-red-200">
              {Math.round((1 - p.price / p.old_price) * 100)}% {t('c.off')}
            </span>
          )}
        </div>
        {p.old_price && p.old_price > p.price && (
          <p className="text-[10.5px] font-semibold text-[#0a5a3c]">
            {lang === 'bn' ? 'সেভ' : 'You save'} {fmt(p.old_price - p.price)}
          </p>
        )}
        {isDirect ? (
          <div className="flex flex-wrap gap-1">
            {!!p.cashback && <CashbackChip amount={p.cashback} price={p.price} pctOnly />}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            <span className="chip bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200">
              <Store size={11} strokeWidth={2.5} /> {p.merchant}
            </span>
            <span className="chip bg-accent-50 text-accent-700">💰 {t('p.commissionChip', { pct: p.affiliate_cashback_pct || 40 })}</span>
          </div>
        )}
        {isDirect ? (
          <button
            onClick={addCart}
            disabled={out}
            className="dz-add mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-full dz-buy py-2 text-[12px] font-bold transition disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            <ShoppingCart size={13} /> {out ? t('c.outStock') : t('c.addToCart')}
          </button>
        ) : (
          <Link
            to={`/product/${p.slug}`}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent-500 py-2 text-[12px] font-bold text-white transition hover:bg-accent-600"
          >
            <ExternalLink size={13} /> {t('c.shopAtPartner')}
          </Link>
        )}
      </div>
    </div>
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
          <div className="skeleton aspect-square" />
          <div className="space-y-2 p-3">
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
