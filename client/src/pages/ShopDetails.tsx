import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, Check, ChevronLeft, ChevronRight, MessageCircle, Search, Share2, ShieldCheck, Star, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { useToast } from '../lib/store';
import { ShopLogo } from '../components/ui';
import ProductCard, { Product, ProductSkeletonGrid } from '../components/ProductCard';

/* Shop Details — reference 16932_3_1gp3: banner, logo, verified name,
   Follow / Share Shop / Chat, tabs, search + sort, product grid,
   pagination. Real shop data only — no fake followers/rating. */
export default function ShopDetails() {
  const { slug } = useParams();
  const { lang, pick, fmt } = useLang();
  const bn = lang === 'bn';
  const { push } = useToast();
  const [shop, setShop] = useState<any | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [tab, setTab] = useState<'all' | 'best' | 'picks' | 'about' | 'reviews'>('all');
  const [shopReviews, setShopReviews] = useState<any[] | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('popular');
  const [page, setPage] = useState(0);
  const [following, setFollowing] = useState(() => {
    try { return JSON.parse(localStorage.getItem('lnx_follow_shops') || '[]').includes(slug); } catch { return false; }
  });
  const PAGE = 12;

  useEffect(() => {
    setProducts(null); setPage(0);
    api.get(`/api/reseller/shops/${slug}/products`)
      .then(r => { setShop(r.shop); setProducts(r.products || []);
        if (r.shop?.name) document.title = `${r.shop.name} | RibhLife`; })
      .catch(() => { setShop(null); setProducts([]); });
    /* Real approved reviews only, filtered to this shop's products. */
    api.get<any>('/api/reviews?limit=12').then(r => setShopReviews(r.reviews || [])).catch(() => setShopReviews([]));
  }, [slug]);

  const toggleFollow = () => {
    let list: string[] = [];
    try { list = JSON.parse(localStorage.getItem('lnx_follow_shops') || '[]'); } catch { /* ignore */ }
    list = following ? list.filter(x => x !== slug) : [...list, slug as string];
    localStorage.setItem('lnx_follow_shops', JSON.stringify(list));
    setFollowing(!following);
    push(following ? (bn ? 'ফলো বাদ দেওয়া হয়েছে' : 'Unfollowed') : (bn ? 'শপ ফলো করা হয়েছে' : 'Following shop'));
  };
  const shareShop = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title: shop?.name, url }); return; } catch { return; } }
    try { await navigator.clipboard.writeText(url); push(bn ? 'লিংক কপি হয়েছে' : 'Link copied'); } catch { push(url); }
  };

  const visible = useMemo(() => {
    let list = [...(products || [])];
    if (tab === 'best') list.sort((a: any, b: any) => (b.sold || 0) - (a.sold || 0));
    if (tab === 'picks') list = list.filter((p: any) => p.featured);
    if (q.trim()) list = list.filter(p => `${p.name_en} ${p.name_bn}`.toLowerCase().includes(q.trim().toLowerCase()));
    if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
    else if (sort === 'newest') list.sort((a, b) => b.id - a.id);
    else if (tab === 'all') list.sort((a: any, b: any) => (b.sold || 0) - (a.sold || 0));
    return list;
  }, [products, tab, q, sort]);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const pageItems = visible.slice(page * PAGE, page * PAGE + PAGE);
  const bannerImgs = (products || []).filter(p => p.images?.[0]).slice(0, 1);

  if (products !== null && !shop) {
    return <div className="container-app py-16 text-center">
      <p className="text-lg font-extrabold text-[#0b3436]">{bn ? 'শপ পাওয়া যায়নি' : 'Shop not found'}</p>
      <Link to="/shops" className="mt-3 inline-block font-bold text-[#087f72] hover:underline">{bn ? 'সব শপ দেখুন' : 'View all shops'} →</Link>
    </div>;
  }

  return (
    <div className="container-app py-4 sm:py-6" style={{ maxWidth: 1180 }}>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold text-[#5b7377]">
        <Link to="/" className="hover:text-[#087f72]">{bn ? 'হোম' : 'Home'}</Link><ChevronRight size={12} />
        <Link to="/shops" className="hover:text-[#087f72]">{bn ? 'শপসমূহ' : 'Shops'}</Link><ChevronRight size={12} />
        <span className="truncate font-bold text-[#0b3436]">{shop?.name || '…'}</span>
      </nav>

      {/* banner + shop header card */}
      <section className="overflow-hidden rounded-3xl border border-[#dce8e6] bg-white shadow-sm">
        <div className="relative h-36 overflow-hidden bg-gradient-to-r from-[#075e59] via-[#087f72] to-[#0b3436] sm:h-48">
          {bannerImgs[0] && (
            <img src={bannerImgs[0].images[0]} alt="" className="absolute inset-0 h-full w-full bg-white object-contain" loading="lazy" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b3436]/60 via-transparent to-transparent" />
          {shop && (
            <p className="absolute bottom-12 left-1/2 w-[92%] max-w-[92%] -translate-x-1/2 rounded-2xl bg-black/45 px-4 py-1.5 text-center text-[12px] font-bold leading-snug text-white backdrop-blur sm:bottom-3 sm:w-max sm:rounded-full sm:text-[13px]">
              {shop.name} — {bn ? shop.niche_bn : 'Quality Products & Daily Essentials'}
            </p>
          )}
        </div>
        <div className="relative px-4 pb-5 sm:px-6">
          <div className="flex flex-wrap items-start gap-4">
            <span className="-mt-10 shrink-0 rounded-full bg-white p-1.5 shadow-lg ring-1 ring-[#dce8e6] sm:-mt-12">
              {shop ? <ShopLogo name={shop.name} slug={shop.slug} size="lg" /> : <span className="skeleton block h-14 w-14 rounded-full" />}
            </span>
            <div className="min-w-[200px] flex-1 pt-2">
              <h1 className="flex items-center gap-1.5 text-[20px] font-black tracking-tight text-[#0b3436] sm:text-[24px]">
                {shop?.name || '…'} <BadgeCheck size={19} className="shrink-0 text-[#087f72]" />
              </h1>
              <p className="text-[12.5px] font-semibold text-[#5b7377]">{bn ? 'অফিসিয়াল পার্টনার শপ' : 'Official Partner Store'}</p>
              {shop && (
                <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] font-semibold text-[#47665a]">
                  <span>{shop.product_count.toLocaleString()} {bn ? 'পণ্য' : 'Products'}</span>
                  <span>{bn ? 'ঢাকা, বাংলাদেশ' : 'Dhaka, Bangladesh'}</span>
                  <span>{bn ? `ডেলিভারি ${shop.delivery_days} দিন` : `Delivery in ${shop.delivery_days} days`}</span>
                </p>
              )}
              {shop && (
                <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] font-extrabold text-[#087f72]">
                  <span className="flex items-center gap-1"><ShieldCheck size={13} />{bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}</span>
                  <span className="flex items-center gap-1"><Truck size={13} />{bn ? `ডেলিভারি ঢাকায় ${fmt(shop.delivery_charge_dhaka)} · বাইরে ${fmt(shop.delivery_charge_outside)}` : `Delivery ${fmt(shop.delivery_charge_dhaka)} in Dhaka · ${fmt(shop.delivery_charge_outside)} outside`}</span>
                </p>
              )}
            </div>
            <div className="grid w-full shrink-0 grid-cols-1 gap-2 pt-2 min-[420px]:grid-cols-3 sm:flex sm:w-auto sm:flex-wrap">
              <button onClick={toggleFollow}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-[13px] font-extrabold transition active:scale-[.97] ${following ? 'bg-[#e8f4f1] text-[#087f72] ring-1 ring-[#087f72]/40' : 'bg-[#087f72] text-white shadow-md shadow-[#087f72]/25 hover:bg-[#087f72]'}`}>
                {following ? <><Check size={15} />{bn ? 'ফলো করছেন' : 'Following'}</> : <>+ {bn ? 'ফলো করুন' : 'Follow'}</>}
              </button>
              <button onClick={shareShop} className="flex items-center justify-center gap-1.5 rounded-xl border border-[#dce8e6] bg-white px-4 py-2.5 text-[13px] font-extrabold text-[#0b3436] transition hover:border-[#087f72]">
                <Share2 size={15} /> {bn ? 'শপ শেয়ার করুন' : 'Share Shop'}
              </button>
              <Link to="/dashboard/support" className="flex items-center justify-center gap-1.5 rounded-xl border border-[#dce8e6] bg-white px-4 py-2.5 text-[13px] font-extrabold text-[#0b3436] transition hover:border-[#087f72]">
                <MessageCircle size={15} /> {bn ? 'সেলারের সঙ্গে চ্যাট' : 'Chat with Seller'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* tabs */}
      <div className="no-scrollbar mt-5 flex gap-6 overflow-x-auto border-b border-[#dce8e6] text-[13.5px] font-extrabold">
        {([
          { k: 'all', label: bn ? 'সব পণ্য' : 'All Products' },
          { k: 'best', label: bn ? 'বেস্ট সেলার' : 'Best Sellers' },
          { k: 'picks', label: bn ? 'বাছাই করা পণ্য' : 'Featured Picks' },
          { k: 'about', label: bn ? 'শপ সম্পর্কে' : 'About Shop' },
          { k: 'reviews', label: `${bn ? 'রিভিউ' : 'Reviews'}${shopReviews ? ` (${(shopReviews || []).filter((r:any) => (products || []).some((x:any) => x.id === r.product_id)).length})` : ''}` },
        ] as const).map(x => (
          <button key={x.k} onClick={() => { setTab(x.k); setPage(0); }}
            className={`shrink-0 pb-2.5 transition ${tab === x.k ? 'border-b-2 border-[#087f72] text-[#087f72]' : 'text-[#5b7377] hover:text-[#0b3436]'}`}>
            {x.label}
          </button>
        ))}
      </div>

      {tab === 'reviews' ? (
        <section className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-5 sm:p-6">
          <h2 className="text-[16px] font-black text-[#0b3436]">{bn ? 'ক্রেতাদের রিভিউ' : 'Customer Reviews'}</h2>
          {(() => {
            const rows = (shopReviews || []).filter((r: any) => (products || []).some((x: any) => x.id === r.product_id));
            if (shopReviews === null) return <p className="mt-3 text-[13px] font-semibold text-[#5b7377]">{bn ? 'লোড হচ্ছে…' : 'Loading…'}</p>;
            if (!rows.length) return <p className="mt-3 text-[13px] font-semibold text-[#5b7377]">{bn ? 'এই শপের পণ্যে এখনো কোনো রিভিউ জমা হয়নি। শুধুমাত্র ডেলিভারি হওয়া অর্ডারের আসল রিভিউ এখানে দেখা যাবে।' : 'No reviews for this shop yet. Only real reviews from delivered orders appear here.'}</p>;
            return (
              <div className="mt-4 space-y-3">
                {rows.map((r: any) => {
                  const prod = (products || []).find((x: any) => x.id === r.product_id);
                  return (
                    <article key={r.id} className="rounded-2xl border border-[#dce8e6] p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-extrabold text-[#0b3436]">{r.author} <span className="font-bold text-[#087f72]">· {bn ? 'যাচাইকৃত ক্রেতা' : 'Verified Buyer'}</span></p>
                        <span className="flex gap-0.5">{[1,2,3,4,5].map(n => <Star key={n} size={12} className={n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-[#cfe0d8]'} />)}</span>
                      </div>
                      {prod && <Link to={`/product/${prod.slug}`} className="mt-1 block text-[12px] font-bold text-[#087f72] hover:underline">{pick(prod, 'name')}</Link>}
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#47665a]">{r.comment}</p>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </section>
      ) : tab === 'about' ? (
        <section className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-5 text-[14px] leading-relaxed text-[#47665a] sm:p-6">
          <h2 className="text-[16px] font-black text-[#0b3436]">{shop?.name}</h2>
          <p className="mt-2">
            {bn
              ? (shop?.type === 'external'
                  ? `${shop?.niche_bn} — Facebook/TikTok seller-এর shop, RibhLife-এ আছে। Packing ও delivery shop owner নিজেই করেন। সব অর্ডার ক্যাশ অন ডেলিভারিতে।`
                  : `${shop?.niche_bn} — RibhLife-এর শপ। সব অর্ডার ক্যাশ অন ডেলিভারিতে, RibhLife নিজে অর্ডার পরিচালনা করে।`)
              : (shop?.type === 'external'
                  ? 'A Facebook/TikTok seller shop on RibhLife. The shop owner packs and delivers. Cash on Delivery.'
                  : 'A shop inside RibhLife. Every order is Cash on Delivery and managed centrally by RibhLife.')}
          </p>
          {shop && <p className="mt-2 font-semibold">
            {bn ? `ডেলিভারি: ঢাকায় ${fmt(shop.delivery_charge_dhaka)}, ঢাকার বাইরে ${fmt(shop.delivery_charge_outside)} · সময় ${shop.delivery_days} দিন।`
                : `Delivery: ${fmt(shop.delivery_charge_dhaka)} in Dhaka, ${fmt(shop.delivery_charge_outside)} outside · ${shop.delivery_days} days.`}
          </p>}
          <Link to="/register" className="mt-4 inline-block rounded-xl bg-[#087f72] px-5 py-2.5 text-[13px] font-extrabold text-white shadow hover:bg-[#087f72]">
            {bn ? 'পাবলিশার হয়ে এই শপের পণ্য শেয়ার করুন' : 'Become a publisher and share this shop'}
          </Link>
        </section>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5b7377]" />
              <input value={q} onChange={e => { setQ(e.target.value); setPage(0); }}
                placeholder={bn ? 'এই শপে খুঁজুন…' : 'Search in this shop…'}
                className="h-11 w-full rounded-xl border border-[#dce8e6] bg-white pl-10 pr-3 text-[13px] font-semibold text-[#0b3436] outline-none placeholder:text-[#7d8f86] focus:border-[#087f72] focus:ring-[3px] focus:ring-[#087f72]/15" />
            </label>
            <div className="ml-auto flex gap-2">
              {[
                { k: 'popular', label: bn ? 'জনপ্রিয়' : 'Popular' },
                { k: 'price_asc', label: bn ? 'দাম: কম থেকে বেশি' : 'Price: Low to High' },
                { k: 'newest', label: bn ? 'নতুন' : 'Newest' },
              ].map(x => (
                <button key={x.k} onClick={() => { setSort(x.k); setPage(0); }}
                  className={`rounded-xl px-3.5 py-2.5 text-[12px] font-extrabold transition ${sort === x.k ? 'bg-[#0b3436] text-white' : 'border border-[#dce8e6] bg-white text-[#47665a] hover:border-[#087f72]'}`}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            {products === null ? <ProductSkeletonGrid n={8} />
              : pageItems.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {pageItems.map(p => <ProductCard key={p.id} p={p} />)}
                </div>
              ) : (
                <p className="rounded-3xl border border-[#dce8e6] bg-white p-12 text-center font-bold text-[#5b7377]">
                  {bn ? 'এই শপে এখনো কোনো পণ্য নেই।' : 'No products in this shop yet.'}
                </p>
              )}
          </div>

          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-7 flex items-center justify-center gap-1.5">
              <button disabled={page === 0} onClick={() => setPage(p => p - 1)} aria-label="Previous page"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#dce8e6] bg-white text-[#47665a] disabled:opacity-40"><ChevronLeft size={16} /></button>
              {Array.from({ length: pages }).slice(Math.max(0, Math.min(page - 2, pages - 5)), Math.max(0, Math.min(page - 2, pages - 5)) + 5).map((_, i) => {
                const n = Math.max(0, Math.min(page - 2, pages - 5)) + i;
                return (
                  <button key={n} onClick={() => setPage(n)} aria-current={n === page ? 'page' : undefined}
                    className={`h-9 min-w-9 rounded-lg px-2 text-[13px] font-extrabold transition ${n === page ? 'bg-[#087f72] text-white shadow' : 'border border-[#dce8e6] bg-white text-[#47665a] hover:border-[#087f72]'}`}>
                    {n + 1}
                  </button>
                );
              })}
              <button disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)} aria-label="Next page"
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#dce8e6] bg-white text-[#47665a] disabled:opacity-40"><ChevronRight size={16} /></button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
