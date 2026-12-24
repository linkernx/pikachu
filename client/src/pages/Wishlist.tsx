import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Search, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { useCart, useToast, useWishlist } from '../lib/store';
import { Product } from '../components/ProductCard';
import { EmptyState, ImageWithFallback, Spinner } from '../components/ui';

/* Reference: customer wishlist design (16953_9_4jn5).
   Real data only: no invented rating, no commission taka amount
   (profit privacy), stock from the product itself. */
export default function Wishlist({ embedded = false }: { embedded?: boolean }) {
  const { t, lang, fmt, pick } = useLang();
  const bn = lang === 'bn';
  const wish = useWishlist();
  const cart = useCart();
  const { push } = useToast();
  const nav = useNavigate();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'added' | 'low' | 'high'>('added');
  const [cat, setCat] = useState('all');

  useEffect(() => {
    if (!wish.ids.length) { setProducts([]); return; }
    let cancelled = false;
    /* Page through the catalogue (limit+offset) until every wishlist id
       is found — the old first-120 fetch hid older saved products. */
    (async () => {
      const want = new Set(wish.ids);
      const found: Product[] = [];
      const PAGE = 120;
      try {
        for (let offset = 0; offset < PAGE * 25 && found.length < want.size; offset += PAGE) {
          const batch = await api.get<Product[]>(`/api/products?type=direct&limit=${PAGE}&offset=${offset}`);
          const list = Array.isArray(batch) ? batch : ((batch as any)?.products || []);
          if (!list.length) break;
          found.push(...list.filter((p: Product) => want.has(p.id)));
          if (list.length < PAGE) break;
        }
        if (!cancelled) setProducts(found);
      } catch { if (!cancelled) setProducts(found); }
    })();
    return () => { cancelled = true; };
  }, [wish.ids.join(',')]); // eslint-disable-line

  const cats = useMemo(() => {
    const m = new Map<string, string>();
    (products || []).forEach(p => { if (p.category) m.set(p.category.slug, pick(p.category, 'name')); });
    return [...m.entries()];
  }, [products, lang]); // eslint-disable-line

  const list = useMemo(() => {
    let l = [...(products || [])];
    if (cat !== 'all') l = l.filter(p => p.category?.slug === cat);
    if (q.trim()) l = l.filter(p => (p.name_en + ' ' + p.name_bn).toLowerCase().includes(q.trim().toLowerCase()));
    if (sort === 'low') l.sort((a, b) => a.price - b.price);
    if (sort === 'high') l.sort((a, b) => b.price - a.price);
    return l;
  }, [products, q, sort, cat]);

  const addToCart = (p: Product) => {
    if ((p.stock ?? 0) <= 0) { push(bn ? 'স্টক শেষ' : 'Out of stock', 'error'); return; }
    /* Variant products: pick options on the product page, never guess. */
    if ((p.variants || []).some(v => (v.options || []).length > 1)) {
      push(bn ? 'সাইজ/রঙ বেছে নিন' : 'Please choose your options first', 'info');
      nav(`/product/${p.slug}`);
      return;
    }
    cart.add({ productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn, price: p.price, image: p.images?.[0] || '', stock: p.stock ?? 0, cashback: p.cashback || 0,
      variant: Object.fromEntries((p.variants || []).filter(v => v.options?.length === 1).map(v => [v.name, v.options[0]])) });
    push(bn ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };
  const share = async () => {
    const url = window.location.origin + '/wishlist';
    try { await navigator.clipboard.writeText(url); push(bn ? 'লিংক কপি হয়েছে' : 'Wishlist link copied'); }
    catch { push(url, 'info'); }
  };

  return (
    <div className={embedded ? '' : 'container-app py-8'}>
      <h1 className="text-xl font-black tracking-tight text-[#0b3436] sm:text-2xl">
        {bn ? 'আমার উইশলিস্ট' : 'My Wishlist'} ({products?.length ?? wish.ids.length} {bn ? 'টি পণ্য' : 'Items'})
      </h1>
      <p className="mt-1 text-[12.5px] text-[#5f7269]">{bn ? 'সেভ করা পণ্য দেখুন আর পাবলিশার ডিল শেয়ার করুন।' : 'Manage your saved products and share publisher deals.'}</p>

      {products === null ? <Spinner /> : products.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={<Heart size={22} />} title={t('nav.wishlist')} sub={t('shop.noResults')}
            action={<Link to="/products" className="rounded-xl bg-[#087f72] px-5 py-2.5 text-sm font-bold text-white">{t('nav.all')}</Link>} />
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-[#dce8e6] bg-white px-3 py-2 sm:max-w-[260px]">
              <Search size={15} className="shrink-0 text-[#8aa5a2]" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder={bn ? 'সেভ করা পণ্য খুঁজুন…' : 'Search saved items…'}
                className="w-full bg-transparent text-[13px] outline-none" />
            </label>
            <select value={sort} onChange={e => setSort(e.target.value as any)}
              className="rounded-xl border border-[#dce8e6] bg-white px-3 py-2 text-[13px] font-semibold text-[#47665a]">
              <option value="added">{bn ? 'যোগের তারিখ' : 'Date Added'}</option>
              <option value="low">{bn ? 'দাম: কম থেকে বেশি' : 'Price: Low to High'}</option>
              <option value="high">{bn ? 'দাম: বেশি থেকে কম' : 'Price: High to Low'}</option>
            </select>
            <select value={cat} onChange={e => setCat(e.target.value)}
              className="rounded-xl border border-[#dce8e6] bg-white px-3 py-2 text-[13px] font-semibold text-[#47665a]">
              <option value="all">{bn ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
              {cats.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
            </select>
            <span className="ml-auto flex gap-2">
              <button onClick={() => {
                  const ready = list.filter(p => (p.stock ?? 0) > 0 && !(p.variants || []).some(v => (v.options || []).length > 1));
                  ready.forEach(addToCart);
                  if (ready.length < list.filter(p => (p.stock ?? 0) > 0).length)
                    push(bn ? 'সাইজ/রঙের পণ্য প্রোডাক্ট পেজ থেকে যোগ করুন' : 'Variant items: add them from the product page', 'info');
                }}
                className="flex items-center gap-1.5 rounded-xl border border-[#087f72]/50 px-3.5 py-2 text-[12.5px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
                <ShoppingCart size={14} /> {bn ? 'সব কার্টে যোগ করুন' : 'Add All to Cart'}
              </button>
              <button onClick={share}
                className="flex items-center gap-1.5 rounded-xl border border-[#dce8e6] bg-white px-3.5 py-2 text-[12.5px] font-extrabold text-[#47665a] hover:bg-[#f4f7f7]">
                <Share2 size={14} /> {bn ? 'শেয়ার করুন' : 'Share Wishlist'}
              </button>
            </span>
          </div>

          {list.length === 0 ? (
            <p className="mt-8 text-center text-sm font-semibold text-[#5f7269]">{t('shop.noResults')}</p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {list.map(p => {
                const off = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
                const inStock = (p.stock ?? 0) > 0;
                return (
                  <article key={p.id} className="flex flex-col rounded-2xl border border-[#dce8e6] bg-white p-3 shadow-sm sm:flex-row sm:gap-3">
                    <Link to={`/product/${p.slug}`} className="relative block aspect-square w-full shrink-0 overflow-hidden rounded-xl bg-[#f4f7f7] sm:h-[110px] sm:w-[96px]">
                      <ImageWithFallback src={p.images?.[0]} alt={pick(p, 'name')} className="h-full w-full object-contain" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col pt-2 sm:pt-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10.5px] font-bold text-[#8aa5a2]">RibhLife Shops</p>
                        <button onClick={() => wish.toggle(p.id)} aria-label={bn ? 'সরান' : 'Remove'} className="text-red-500"><Heart size={16} fill="currentColor" /></button>
                      </div>
                      <Link to={`/product/${p.slug}`} className="line-2 text-[13px] font-extrabold leading-snug text-[#0b3436] hover:text-[#087f72]">{pick(p, 'name')}</Link>
                      <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
                        <span className="text-[15px] font-black text-[#0a9d6c]">{fmt(p.price)}</span>
                        {off > 0 && <><span className="text-[11.5px] text-[#8aa5a2] line-through">{fmt(p.old_price!)}</span><span className="text-[11px] font-extrabold text-[#e4572e]">-{off}%</span></>}
                      </p>
                      <p className="mt-1.5 w-fit rounded-md bg-[#e8f6f3] px-2 py-0.5 text-[10.5px] font-extrabold text-[#087f72]">
                        {bn ? 'Publisher হয়ে কমিশন আয় করুন' : 'Earn Commission as a Publisher'}
                      </p>
                      <p className={`mt-1.5 text-[11px] font-bold ${inStock ? 'text-[#0a9d6c]' : 'text-red-500'}`}>
                        {inStock ? `● ${bn ? 'স্টকে আছে' : 'In Stock'}` : `● ${bn ? 'স্টক শেষ' : 'Out of Stock'}`}
                      </p>
                      <div className="mt-auto flex gap-2 pt-2.5">
                        <button onClick={() => addToCart(p)} disabled={!inStock}
                          className="flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#0a9d6c] px-2 py-2 text-[11.5px] font-extrabold text-white transition hover:bg-[#087f72] disabled:opacity-40">
                          <ShoppingCart size={13} /> {bn ? 'কার্টে যোগ করুন' : 'Add to Cart'}
                        </button>
                        <button onClick={() => wish.toggle(p.id)}
                          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#dce8e6] px-2 py-2 text-[11.5px] font-bold text-[#5f7269] hover:bg-[#f4f7f7]">
                          <Trash2 size={13} /> <span className="hidden sm:inline">{bn ? 'সরান' : 'Remove'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
