import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { Spinner } from '../components/ui';
import { ProductGrid } from '../components/ProductCard';

interface CollectionDef {
  slug: string; title_en: string; title_bn: string;
  maxPrice?: number | null; hasDiscount?: boolean; categorySlug?: string; freeDelivery?: boolean;
}

export const BUDGET_COLLECTIONS: CollectionDef[] = [
  { slug: 'all-products', title_en: 'All Products', title_bn: 'সব পণ্য', freeDelivery: true },
  { slug: 'under-299', title_en: 'Under ৳299', title_bn: '৳২৯৯-এর নিচে', maxPrice: 299 },
  { slug: 'under-499', title_en: 'Under ৳499', title_bn: '৳৪৯৯-এর নিচে', maxPrice: 499 },
  { slug: 'winter-essentials-under-999', title_en: 'Winter Essentials Under ৳999', title_bn: '৳৯৯৯-এর নিচে শীতের প্রয়োজনীয়', maxPrice: 999 },
  { slug: 'winter-gifts-under-500', title_en: 'Best Winter Gifts Under ৳500', title_bn: '৳৫০০-এর নিচে সেরা শীতের উপহার', maxPrice: 500 },
  { slug: 'best-value', title_en: 'Best Value for Money', title_bn: 'সেরা ভ্যালু ফর মানি', maxPrice: null },
  /* Smart collections (homepage sections link here) — all computed from the
     live catalogue, no invented products. */
  { slug: 'under-200', title_en: 'Under ৳200', title_bn: '৳২০০-এর নিচে', maxPrice: 200 },
  { slug: 'best-deals', title_en: 'Best Deals of the Week', title_bn: 'সপ্তাহের সেরা ডিল', hasDiscount: true },
  { slug: 'books', title_en: 'Books', title_bn: 'বই', categorySlug: 'books' }
];

export default function Collections() {
  const { slug } = useParams();
  const { lang } = useLang();
  const [products, setProducts] = useState<any[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    /* Page through the whole direct catalogue (limit+offset) instead of
       only the first 120, so collections never miss later products. */
    (async () => {
      const all: any[] = [];
      const PAGE = 120;
      try {
        for (let offset = 0; offset < PAGE * 25; offset += PAGE) {
          const d = await api.get(`/api/products?type=direct&limit=${PAGE}&offset=${offset}`);
          const list = d.products || d || [];
          if (!Array.isArray(list) || !list.length) break;
          all.push(...list);
          if (list.length < PAGE) break;
        }
      } catch { /* show what loaded */ }
      if (!cancelled) setProducts(all);
    })();
    return () => { cancelled = true; };
  }, []);

  const active = BUDGET_COLLECTIONS.find(c => c.slug === slug) || BUDGET_COLLECTIONS[0];

  const items = useMemo(() => {
    if (!products) return [];
    const out = products.filter(p => {
      if (active.freeDelivery) return p.product_type === 'direct';
      if (p.collection_tag && p.collection_tag === active.slug) return true;
      if (active.categorySlug) {
        const s = String(p.category?.slug || '').toLowerCase();
        return s === active.categorySlug || s.endsWith('-books');
      }
      if (active.hasDiscount) return Number(p.old_price || 0) > Number(p.price || 0);
      if (active.maxPrice !== null && active.maxPrice !== undefined) return Number(p.price || 0) <= active.maxPrice;
      return Number(p.old_price || 0) > Number(p.price || 0);
    });
    // Best deals show the biggest real discount first.
    if (active.hasDiscount) out.sort((a, b) => (1 - b.price / b.old_price) - (1 - a.price / a.old_price));
    return out;
  }, [products, active]);

  return (
    <div className="container-app py-10">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-[#0b3436] sm:text-3xl">
          <Tag size={22} className="text-[#087f72]" />
          {lang === 'bn' ? 'কালেকশন' : 'Collections'}
        </h1>
        <p className="mt-1 text-[13px] text-[#52666a]">
          {lang === 'bn'
            ? 'দাম ও ডেলিভারি চার্জ পরিষ্কারভাবে দেখুন।'
            : 'Curated picks with price and delivery charge (Dhaka ৳60, outside ৳120) shown clearly.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {BUDGET_COLLECTIONS.map(c => (
          <Link
            key={c.slug}
            to={`/collections/${c.slug}`}
            className={`rounded-xl px-3.5 py-2 text-[12px] font-bold transition ${
              active.slug === c.slug
                ? 'bg-[#0b3436] text-white'
                : 'bg-white text-[#0b3436] ring-1 ring-[#d9e3df] hover:bg-[#eef4f3]'
            }`}
          >
            {lang === 'bn' ? c.title_bn : c.title_en}
          </Link>
        ))}
      </div>

      {!products ? (
        <div className="py-12"><Spinner /></div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#d9e3df] bg-white p-10 text-center text-sm text-[#6b7f83]">
          {lang === 'bn' ? 'এই কালেকশনে এখনও কোনো পণ্য নেই।' : 'No products in this collection yet.'}
        </div>
      ) : (
        <div className="mt-6"><ProductGrid products={items.slice(0, 60)} /></div>
      )}
    </div>
  );
}
