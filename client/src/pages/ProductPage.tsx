import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronRight, ExternalLink, Heart, Link2, MapPin, MessageCircle, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingCart, Star, Store, Ticket, Truck, Users, Wallet
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { cartItemKey, setCheckoutSelection, useAuth, useCart, useToast, useWishlist, pushRecent } from '../lib/store';
import { flyToCart } from '../lib/flyToCart';
import { ImageWithFallback, LogoMark, Spinner } from '../components/ui';
import ProductCard, { Product } from '../components/ProductCard';
import { useSite } from '../lib/site';
import { specForSlug } from '../lib/specs';
import CashbackCalculator from '../components/CashbackCalculator';
import { CUSTOMER_CASHBACK_ENABLED } from '../lib/features';
import { CustomerReview } from '../components/ReviewsSection';
import WinterFitGuide from '../components/WinterFitGuide';

export interface ProductDetail extends Product {
  est_commission?: number | null;
  checked_price_bdt?: number | null;
  checked_date?: string | null;
  deal_note?: string | null;
  collection_tag?: string | null;
  video_url?: string | null;
  media_source_label?: string | null;
  category: { slug: string; name_en: string; name_bn: string } | null;
  delivery_info_en?: string; delivery_info_bn?: string;
  original_url?: string; cashback_eligible?: string;
  variants?: { name: string; options: string[] }[];
}

/* Related products: same-category items ranked by name-keyword overlap
   with this product — so a comforter shows bedding, not gadgets.
   Sold count only breaks ties. Generic words are ignored. */
const RELATED_STOP = new Set(['the', 'and', 'for', 'with', 'piece', 'pieces', 'set', 'new', 'premium', 'stylish', 'combo']);
function nameTokens(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !RELATED_STOP.has(w));
}
function relatedScore(p: Product, main: ProductDetail): number {
  const mainToks = new Set(nameTokens(main.name_en || ''));
  let score = 0;
  for (const w of nameTokens(p.name_en || '')) if (mainToks.has(w)) score += 2;
  if (p.category?.slug && p.category.slug === main.category?.slug) score += 1;
  score += Math.min(2, Math.log10((p.sold || 0) + 1));
  return score;
}

export default function ProductPage() {
  const { slug } = useParams();
  const { t, pick, fmt, lang, setLang } = useLang();
  const { user } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const { push } = useToast();
  const nav = useNavigate();
  const site = useSite();
  /* Missing settings must never read as Free delivery (real: 60/120).
     An explicit 0 from admin still shows Free. */
  const dDhaka = site?.settings?.delivery_dhaka ?? 60;
  const dOutside = site?.settings?.delivery_outside ?? 120;
  const returnDays = site?.settings?.return_period_days ?? 7;

  const [p, setP] = useState<ProductDetail | null>(null);
  const [err, setErr] = useState(false);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [imgIdx, setImgIdx] = useState(0);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [tab, setTab] = useState<'details'|'specs'|'reviews'|'share'>('details');
  const [area, setArea] = useState<'dhaka' | 'outside'>('dhaka');
  const spec = specForSlug(p?.slug);
  // The Winter Warmth & Fit Guide only makes sense on clothing: garments
  // (spec kind) or hoodie/jacket products (e.g. the affiliate hoodie, which
  // has no spec row). Never on the book, sunscreen, watch or neckband.
  const isClothing = spec?.kind === 'garment' || /hoodie|jacket/i.test(`${p?.slug || ''} ${p?.name_en || ''}`);

  useEffect(() => {
    setP(null); setErr(false); setImgIdx(0); setQty(1);
    setReviews([]); setReviewMsg(null); setReviewComment(''); setReviewRating(5);
    api.get<ProductDetail>(`/api/products/${slug}`).then(d => {
      setP(d); pushRecent(d.slug);
      document.title = `${d.name_en}${d.price > 0 ? ` — ৳${Number(d.price).toLocaleString('en-US')}` : ''} | RibhLife`;
      // Size must be chosen explicitly — never silently default it.
      // Other variants (e.g. Color) keep the old first-option default.
      setVariants(Object.fromEntries((d.variants || []).map(v => [v.name, v.name.toLowerCase() === 'size' ? '' : v.options[0]])));
      setSizeError(false);
      if (d.category) api.get<Product[]>(`/api/products?type=direct&category=${d.category.slug}&limit=30`).then(r => setRelated(r.filter(x => x.id !== d.id).sort((a, b) => relatedScore(b, d) - relatedScore(a, d)).slice(0, 4))).catch(() => {});
      api.get<{ reviews: CustomerReview[] }>(`/api/products/${slug}/reviews`).then(r => setReviews(r.reviews || [])).catch(() => {});
    }).catch(() => setErr(true));
  }, [slug]);

  if (err) return <div className="container-app py-24 text-center"><p className="text-lg font-bold text-[#52666a]">{t('c.notFound')}</p><Link to="/products" className="link mt-3 inline-block">{t('c.back')}</Link></div>;
  if (!p) return <Spinner />;
  /* Partner Deals removed from the UI (Huzaif 2026-12-19): affiliate
     products no longer render a public page. Data/admin unchanged. */
  if (p.product_type === 'affiliate') return (
    <div className="container-app py-24 text-center">
      <p className="text-lg font-bold text-[#52666a]">{t('c.notFound')}</p>
      <Link to="/shops" className="link mt-3 inline-block">{t('nav.store')}</Link>
    </div>
  );

  const isDirect = p.product_type === 'direct';
  const out = isDirect && (p.stock ?? 0) <= 0;
  const pct = CUSTOMER_CASHBACK_ENABLED ? (p.affiliate_cashback_pct || site?.settings.affiliate_cashback_pct || 40) : 0;
  const images = p.images?.length ? p.images : [''];
  const cbPct = isDirect && p.cashback ? Math.round((p.cashback / p.price) * 100) : 0;
  const offPct = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;

  /* Size selection: real data only, from the product's variants. When a
     product has a Size variant the customer must pick one explicitly —
     no silent default — before Add to Cart / Buy Now will work. */
  const sizeVariant = (p.variants || []).find(v => v.name.toLowerCase() === 'size');
  const sizeName = sizeVariant ? sizeVariant.name : 'Size';
  /* Kids' products get the kids version of the fit guide (age sizes, no
     adult weight/size table). Detected from the category, the name, or
     age-style size options like 2-3Y. */
  const isKids = p.category?.slug === 'kids-baby'
    || /kid|baby|infant|child/i.test(`${p.slug} ${p.name_en}`)
    || (sizeVariant?.options || []).some(o => /\d+\s*-\s*\d+\s*Y/i.test(o));
  const sizeOptions = sizeVariant ? sizeVariant.options : [];
  const sizeNeeded = sizeOptions.length > 0;
  const sizeChosen = !sizeNeeded || !!variants[sizeName];

  const addToCart = (buyNow = false) => {
    if (!isDirect || out) return;
    if (sizeNeeded && !sizeChosen) {
      setSizeError(true);
      push(lang === 'bn' ? 'সাইজ সিলেক্ট করুন' : 'Please select a size');
      document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Never send an unchosen (empty) variant value to the cart/order.
    const cleanVariant = Object.fromEntries(Object.entries(variants).filter(([, v]) => v));
    if (!buyNow) flyToCart(document.querySelector('.gallery-in') || document.querySelector('main img'), images[0]);
    cart.add({
      productId: p.id, slug: p.slug, name_en: p.name_en, name_bn: p.name_bn,
      price: p.price, image: images[0], stock: p.stock || 0, cashback: p.cashback || 0,
      variant: cleanVariant, qty,
      ...({ shop_name: p.shop?.name || 'RibhLife Shops', shop_slug: p.shop?.slug || '' } as any)
    });
    if (buyNow) {
      /* Buy Now orders this item only; the rest of the cart stays put. */
      setCheckoutSelection([cartItemKey({ productId: p.id, variant: cleanVariant })]);
      nav('/checkout');
    }
    else push(lang === 'bn' ? 'কার্টে যোগ হয়েছে' : 'Added to cart');
  };

  const goPartner = () => {
    if (!user) {
      nav(`/login?next=${encodeURIComponent('/go/' + p.slug)}&reason=affiliate_login`);
      return;
    }
    setRedirecting(true);
    // Internal RibhLife tracking route — it records the click server-side then redirects.
    window.location.href = '/go/' + p.slug;
  };

  /* Copy / Share live on the detail page only (detail-page only), not on the
     product card. Direct products share their own page; affiliate products
     share /go/<slug> — the tracked outbound link (login gate + click
     logging unchanged). */
  const shareUrl = `${window.location.origin}${isDirect ? `/product/${p.slug}` : `/go/${p.slug}`}`;
  const copyText = async (text: string): Promise<boolean> => {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  };
  const copyLink = async () => {
    push((await copyText(shareUrl)) ? t('c.copied') : t('c.copyFailed'));
  };
  const shareIt = async () => {
    const title = pick(p, 'name');
    if (navigator.share) {
      try { await navigator.share({ title, text: title, url: shareUrl }); return; } catch { return; }
    }
    push((await copyText(shareUrl)) ? t('c.copied') : t('c.copyFailed'));
  };

  const avgRating = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const deliveryCharge = area === 'dhaka' ? dDhaka : dOutside;
  const bn = lang === 'bn';

  return (
    <div className="container-app pb-48 pt-3 sm:pb-10 sm:pt-5" style={{ maxWidth: 1180 }}>
      {/* Breadcrumb — reference: Home > Category > Product */}
      <nav className="mb-2.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-[11.5px] text-[#52666a]" aria-label="Breadcrumb">
        <Link to="/" className="shrink-0 hover:text-[#065f56]">{t('nav.home')}</Link>
        {p.category && (<><ChevronRight size={12} className="shrink-0 text-[#b9cdc9]" /><Link to={`/category/${p.category.slug}`} className="shrink-0 hover:text-[#065f56]">{pick(p.category, 'name')}</Link></>)}
        <ChevronRight size={12} className="shrink-0 text-[#b9cdc9]" />
        <span className="truncate font-medium text-[#52666a]">{pick(p, 'name')}</span>
      </nav>

      {/* ── Reference product card: photo, title, price, actions,
          estimator, delivery — one white card, flat like the reference ── */}
      <div className="overflow-hidden rounded-3xl border border-[#dce8e6] bg-white shadow-sm">
        <div className="grid lg:grid-cols-2">
          {/* gallery */}
          <div className="border-b border-[#d9e3df] lg:border-b-0 lg:border-r">
            <div className="relative bg-white">
              <ImageWithFallback src={images[imgIdx]} alt={pick(p, 'name')} className="gallery-in aspect-[4/3] w-full object-contain sm:aspect-square" />
              <span className="absolute left-3 top-3 flex items-center gap-1 rounded-md border border-[#d9e3df] bg-white/95 px-2 py-1 text-[10.5px] font-bold text-[#0b3436] shadow-sm">
                {isDirect ? <LogoMark /> : <Store size={12} className="text-[#065f56]" />} {isDirect ? 'RibhLife Shops' : (p.merchant || 'Partner Store')}
              </span>
              <div className="absolute right-3 top-3 flex flex-col gap-2">
                <button onClick={() => { const added = wish.toggle(p.id); push(added ? (bn ? 'উইশলিস্টে যোগ' : 'Added to wishlist') : (bn ? 'সরানো হয়েছে' : 'Removed'), 'info'); }}
                  className={`grid h-9 w-9 place-items-center rounded-full border border-[#d9e3df] bg-white shadow-sm ${wish.has(p.id) ? 'text-red-500' : 'text-[#52666a]'}`}
                  aria-label={t('nav.wishlist')}>
                  <Heart size={16} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
                </button>
                <button onClick={shareIt} className="grid h-9 w-9 place-items-center rounded-full border border-[#d9e3df] bg-white text-[#52666a] shadow-sm" aria-label={t('c.share')}>
                  <Share2 size={16} />
                </button>
              </div>
              {(() => {
                const first = images[imgIdx] || '';
                const isActual = p.media_source_label === 'actual' || first.startsWith('/media/') || first.startsWith('/uploads/');
                if (!isActual) return null;
                return (
                  <span className="absolute bottom-3 left-3 rounded-md border border-[#d9e3df] bg-white/95 px-2 py-1 text-[10px] font-bold text-[#52666a] shadow-sm">
                    {bn ? 'আসল পণ্যের ছবি' : 'Actual Product Photo'}
                  </span>
                );
              })()}
              {images.length > 1 && (
                <span className="absolute bottom-3 right-3 rounded-full bg-[#0b3436]/70 px-2 py-0.5 text-[10.5px] font-bold text-white">{imgIdx + 1}/{images.length}</span>
              )}
            </div>
            {images.length > 1 && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-3">
                {images.map((im, i) => (
                  <button key={i} onClick={() => setImgIdx(i)} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white ${i === imgIdx ? 'ring-2 ring-[#087f72]' : 'ring-1 ring-[#d9e3df]'}`}>
                    <ImageWithFallback src={im} alt="" className="product-thumb h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pb-4 pt-1 text-[12px] font-bold text-[#47665a]">
              <button onClick={shareIt} className="flex items-center gap-1.5 hover:text-[#087f72]"><Share2 size={14} />{t('c.share')}</button>
              <button onClick={() => { const added = wish.toggle(p.id); push(added ? (bn ? 'উইশলিস্টে যোগ' : 'Added to wishlist') : (bn ? 'সরানো হয়েছে' : 'Removed'), 'info'); }}
                className={`flex items-center gap-1.5 hover:text-red-500 ${wish.has(p.id) ? 'text-red-500' : ''}`}>
                <Heart size={14} fill={wish.has(p.id) ? 'currentColor' : 'none'} />{bn ? 'উইশলিস্টে যোগ করুন' : 'Add to Wishlist'}
              </button>
              {isDirect && <span className="flex items-center gap-1.5 text-[#087f72]"><ShieldCheck size={14} />{bn ? 'আসল পণ্য' : '100% Authentic Product'}</span>}
            </div>
          </div>

          {/* info */}
          <div className="min-w-0 p-4 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-[#5f7269]">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#eef8f4] text-[#087f72]"><Store size={16} /></span>
                <span className="truncate">{bn ? 'বিক্রেতা:' : 'Sold by:'} <b className="text-[#0b3436]">{isDirect ? (p.shop?.name || 'RibhLife Shops') : (p.merchant || 'Partner Store')}</b></span>
              </p>
              <Link to={p.shop?.slug ? `/shop/${p.shop.slug}` : '/shops'} className="shrink-0 rounded-lg border border-[#087f72]/50 px-3 py-1.5 text-[11.5px] font-extrabold text-[#087f72] transition hover:bg-[#e8f4f1]">
                {bn ? 'শপ দেখুন' : 'View Shop'}
              </Link>
            </div>
            <h1 className="text-[19px] font-black leading-snug tracking-tight text-[#0b3436] sm:text-[24px]">{pick(p, 'name')}</h1>

            {/* Real reviews only — no invented rating (audit fix) */}
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-[#5f7269]">
              {reviews.length > 0 ? (
                <>
                  <span className="flex items-center gap-1">
                    {[1,2,3,4,5].map(n => <Star key={n} size={13} className={n <= Math.round(avgRating) ? 'fill-amber-400 text-amber-400' : 'text-[#cfe0d8]'} />)}
                    <b className="text-[#0b3436]">{avgRating.toFixed(1)}</b>
                  </span>
                  <span>({reviews.length} {bn ? 'রিভিউ' : 'Reviews'})</span>
                </>
              ) : <span>{t('c.noReviewsYet')}</span>}
              {(p.sold ?? 0) > 0 && <><span className="text-[#cfe0d8]">|</span><span>{p.sold} {bn ? 'বিক্রি' : 'Sold'}</span></>}
              {isDirect && (
                <span className={`font-extrabold ${out ? 'text-red-600' : 'text-[#087f72]'}`}>{out ? t('c.outStock') : t('c.inStock')}</span>
              )}
            </div>

            {/* Price row — cashback % only, never a taka amount */}
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="text-[26px] font-black leading-none text-[#0b3436]">{p.price > 0 ? fmt(p.price) : (bn ? 'দাম পার্টনার সাইটে' : 'Price at partner')}</span>
              {CUSTOMER_CASHBACK_ENABLED && isDirect && !!p.cashback ? (
                <span className="flex items-center gap-1 rounded-md bg-[#fdeeda] px-1.5 py-1 text-[11px] font-extrabold text-[#065f56]">
                  <Wallet size={12} /> {cbPct}% {bn ? 'ক্যাশব্যাক' : 'Cashback'}
                </span>
              ) : CUSTOMER_CASHBACK_ENABLED && !isDirect ? (
                <span className="flex items-center gap-1 rounded-md bg-[#fdeeda] px-1.5 py-1 text-[11px] font-extrabold text-[#065f56]">
                  <Wallet size={12} /> {bn ? `সর্বোচ্চ ${pct}% ক্যাশব্যাক` : `Up to ${pct}% Cashback`}
                </span>
              ) : null}
              {isDirect && (
                <Link to="/register" className="flex items-center gap-1 rounded-md bg-[#e8f4f1] px-2 py-1 text-[11px] font-extrabold text-[#087f72]">
                  <Wallet size={12} /> {bn ? 'পাবলিশার ওয়েবসাইটে যোগ দিন' : 'Join Publisher Website'}
                </Link>
              )}
              {p.old_price && p.old_price > p.price && (
                <>
                  <span className="text-[13px] font-semibold text-[#6b7f83] line-through">{fmt(p.old_price)}</span>
                  <span className="rounded-md bg-red-50 px-1.5 py-1 text-[11px] font-extrabold text-red-600">-{offPct}% {bn ? 'ছাড়' : 'Off'}</span>
                </>
              )}
            </div>

            {/* Cashback estimator — tinted box like the reference, % only */}
            {CUSTOMER_CASHBACK_ENABLED && <div className="mt-3">
              <CashbackCalculator
                itemPrice={Number(p.price || 0)}
                deliveryCharge={dDhaka}
                deliveryOutside={dOutside}
                estimatedCashback={Number(p.cashback || p.est_commission || 0)}
                cashbackPct={isDirect ? cbPct : pct}
                currentAvailable={user?.wallet?.available || 0}
                affiliate={!isDirect}
                affiliatePct={pct}
                merchant={p.merchant || 'FabriLife'}
                area={area}
                onAreaChange={setArea}
              />
            </div>}

            {/* Affiliate: merchant button + honest notices */}
            {!isDirect && (
              <div className="mt-4 space-y-2.5">
                <div className="rounded-lg border border-[#d9e3df] bg-[#fef8f2] p-3 text-[11.5px] leading-relaxed text-[#065f56]">
                  <p className="flex items-start gap-1.5 font-semibold"><ExternalLink size={13} className="mt-0.5 shrink-0" />{t('p.affiliateNotice', { m: p.merchant || 'FabriLife' })}</p>
                  <p className="mt-1 text-[11px] opacity-80">{t('p.priceNote')}</p>
                </div>
                <div className="rounded-lg border border-[#d9e3df] bg-[#fef8f2]/60 p-3 text-[11.5px]">
                  <p className="font-extrabold text-[#065f56]">{bn ? '✓ RibhLife স্যানিটি-চেক' : '✓ RibhLife Sanity-Check'}</p>
                  <p className="mt-1 text-[#0b3436]">
                    <span className="font-semibold">{bn ? 'চেক করা দাম:' : 'Checked price:'}</span>{' '}
                    {(p.checked_price_bdt || p.price) > 0 ? fmt(p.checked_price_bdt || p.price) : (bn ? 'পার্টনার সাইটে' : 'at partner')}
                    {p.checked_date ? ` (${p.checked_date})` : ''}
                  </p>
                  {p.deal_note && <p className="mt-0.5 text-[#0b3436]"><span className="font-semibold">{bn ? 'নোট:' : 'Deal note:'}</span> {p.deal_note}</p>}
                </div>
                <button onClick={goPartner} disabled={redirecting}
                  className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#087f72] to-[#0b3436] px-4 py-3 text-[13.5px] font-extrabold text-white shadow-md shadow-[#0b3436]/30 transition hover:brightness-110 disabled:opacity-60">
                  <ExternalLink size={15} className="shrink-0" /> {redirecting ? t('c.loading') : (bn ? `${p.merchant || 'FabriLife'}-এ যান` : `Continue to ${p.merchant || 'FabriLife'}`)}
                </button>
                <p className="text-center text-[10.5px] font-semibold text-[#52666a]">{bn ? '↗ আপনি রিবহলাইফ থেকে বেরিয়ে যাবেন' : '↗ Opens the merchant site — you are leaving RibhLife'}</p>
                {!user && <p className="text-center text-[11px] font-semibold text-[#52666a]">🔒 {t('p.loginToEarn')}</p>}
                <p className="rounded-lg bg-[#eef4f3] p-3 text-[11px] leading-relaxed text-[#52666a]"><b className="text-[#0b3436]">{t('p.cashbackInfo')}:</b> {t('p.cashbackAffiliate', { pct })}</p>
              </div>
            )}

            {/* Order box — size / variant / quantity + reference buttons */}
            {isDirect && (
              <div className="mt-4 border-t border-[#d9e3df] pt-3">
                {sizeNeeded && (
                  <div id="size-picker">
                    <p className="text-[12px] font-extrabold text-[#0b3436]">
                      {bn ? 'সাইজ' : 'Size'} <span className="text-red-600">*</span>
                      <span className="ml-2 text-[11px] font-semibold text-[#6b7f83]">{bn ? 'সাইজ সিলেক্ট করা আবশ্যক' : 'Required — please choose'}</span>
                      <button type="button" onClick={() => { setTab('specs'); document.getElementById('product-tabs')?.scrollIntoView({behavior:'smooth'}); }} className="ml-2 text-[11px] font-extrabold text-[#087f72] hover:underline">{bn ? 'সাইজ গাইড' : 'Size Guide'}</button>
                    </p>
                    <div className={`mt-2 flex flex-wrap gap-2 rounded-xl p-1 ${sizeError ? 'ring-2 ring-red-400' : ''}`}>
                      {sizeOptions.map(o => (
                        <button key={o} onClick={() => { setVariants(x => ({ ...x, [sizeName]: o })); setSizeError(false); }}
                          className={`min-w-[44px] rounded-lg border px-3.5 py-2 text-[12.5px] font-bold transition ${variants[sizeName] === o ? 'border-[#087f72] bg-[#e8f4f1] text-[#087f72] ring-1 ring-[#087f72]' : 'border-[#dce8e6] bg-white text-[#47665a] hover:border-[#087f72]'}`}>
                          {o}
                        </button>
                      ))}
                    </div>
                    {sizeError && <p className="mt-1.5 text-[12px] font-bold text-red-600">{bn ? 'অর্ডার করার আগে সাইজ সিলেক্ট করুন' : 'Please select a size before ordering'}</p>}
                  </div>
                )}
                {(p.variants || []).filter(v => v.name.toLowerCase() !== 'size').map(v => (
                  <div key={v.name} className="mt-3">
                    <p className="text-[12px] font-extrabold text-[#0b3436]">{v.name}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {v.options.map(o => (
                        <button key={o} onClick={() => setVariants(x => ({ ...x, [v.name]: o }))}
                          className={`min-w-[44px] rounded-lg border px-3.5 py-2 text-[12.5px] font-bold transition ${variants[v.name] === o ? 'border-[#087f72] bg-[#e8f4f1] text-[#087f72] ring-1 ring-[#087f72]' : 'border-[#dce8e6] bg-white text-[#47665a] hover:border-[#087f72]'}`}>
                          {o}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="mt-3 flex items-center gap-3">
                  <p className="text-[12px] font-extrabold uppercase tracking-wide text-[#52666a]">{bn ? 'পরিমাণ' : 'Quantity'}</p>
                  <div className="flex items-center rounded-full border border-[#d9e3df] bg-white">
                    <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-3 py-1.5 text-[#52666a]" aria-label="Decrease"><Minus size={14} /></button>
                    <span className="w-7 text-center text-[13px] font-extrabold text-[#0b3436]">{qty}</span>
                    <button onClick={() => setQty(q => Math.min(p.stock || 1, q + 1))} className="px-3 py-1.5 text-[#52666a]" aria-label="Increase"><Plus size={14} /></button>
                  </div>
                  <span className="text-[11.5px] font-semibold text-[#7d8f86]">{p.stock} {bn ? 'টি আছে' : 'items available'}</span><span className="ml-auto text-[15px] font-extrabold text-[#0b3436]">{fmt(p.price * qty)}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-3">
                  <button onClick={() => addToCart(false)} disabled={out}
                    className="flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#087f72] bg-white px-2 py-3 text-[13px] font-extrabold text-[#087f72] transition hover:bg-[#e8f4f1] disabled:opacity-40">
                    {t('c.addToCart')}
                  </button>
                  <button onClick={() => addToCart(true)} disabled={out}
                    className="flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#087f72] px-2 py-3 text-[13px] font-extrabold text-white shadow-md shadow-[#087f72]/30 transition hover:bg-[#087f72] disabled:opacity-40">
                    {out ? t('c.outStock') : t('c.buyNow')}
                  </button>
                  <Link to="/register"
                    className="col-span-2 flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#e8f4f1] px-2 py-3 text-[13px] font-extrabold text-[#087f72] transition hover:bg-[#d3ecdd] lg:col-span-1">
                    <Link2 size={15} className="shrink-0" /> {bn ? 'শেয়ার ও আয় লিংক' : 'Share & Earn Link'}
                  </Link>
                </div>
              </div>
            )}
            {/* Delivery & Services — reference list, real terms only */}
            <div className="mt-4 rounded-2xl border border-[#dce8e6] bg-[#fbfdfc] p-4">
              <h2 className="text-[13.5px] font-extrabold text-[#0b3436]">{bn ? 'ডেলিভারি ও সার্ভিস' : 'Delivery & Services'}</h2>
              {isDirect ? (
                <div className="mt-2 space-y-2 text-[12px] text-[#52666a]">
                  <p className="flex items-center gap-2">
                    <MapPin size={14} className="shrink-0 text-[#6b7f83]" />
                    <span className="min-w-0 flex-1">{bn ? 'ডেলিভারি:' : 'Deliver to'} {area === 'dhaka' ? (bn ? 'ঢাকা - ঢাকা সিটি' : 'Dhaka - Dhaka City') : (bn ? 'ঢাকার বাইরে' : 'Outside Dhaka')}</span>
                    <button type="button" onClick={() => setArea(a => a === 'dhaka' ? 'outside' : 'dhaka')} className="shrink-0 font-bold text-[#065f56] hover:underline text-[#087f72]">{bn ? 'বদলান' : 'Change'}</button>
                  </p>
                  <p className="flex items-start gap-2">
                    <Truck size={14} className="mt-0.5 shrink-0 text-[#6b7f83]" />
                    <span>
                      {bn ? 'স্ট্যান্ডার্ড ডেলিভারি' : 'Standard Delivery'}: <b className="text-[#087f72]">{deliveryCharge === 0 ? (bn ? 'ফ্রি' : 'Free') : fmt(deliveryCharge)}</b>
                      <span className="block text-[11px] text-[#6b7f83]">
                        {pick(p, 'delivery_info') || (bn ? 'আনুমানিক: ঢাকায় ২–৪ কর্মদিবস, বাইরে ৩–৬ কর্মদিবস' : 'Estimated: 2–4 working days in Dhaka, 3–6 outside')}
                      </span>
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Wallet size={14} className="shrink-0 text-[#6b7f83]" />
                    {bn ? 'ক্যাশ অন ডেলিভারি উপলব্ধ — আগে কিছুই দিতে হবে না' : 'Cash on Delivery available — pay nothing in advance'}
                  </p>
                  <p className="flex items-center gap-2">
                    <RotateCcw size={14} className="shrink-0 text-[#6b7f83]" />
                    {bn ? `${returnDays} দিনের রিটার্ন — পণ্য ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা ভুল হলে` : `${returnDays} Days Returns — if damaged, defective or wrong`}
                  </p>
                </div>
              ) : (
                <div className="mt-2 space-y-2 text-[12px] text-[#52666a]">
                  <p className="flex items-center gap-2"><Truck size={14} className="shrink-0 text-[#6b7f83]" /> {bn ? 'ডেলিভারি ও রিটার্ন মার্চেন্ট পরিচালনা করে' : 'Delivery & returns are handled by the merchant'}</p>
                  <p className="flex items-center gap-2"><ShieldCheck size={14} className="shrink-0 text-[#6b7f83]" /> {bn ? 'আপনার ক্লিক রিবহলাইফে রেকর্ড হয়' : 'Your click is recorded on RibhLife'}</p>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* Description — reference section */}
      <section id="product-tabs" className="mt-3 scroll-mt-32 rounded-3xl border border-[#dce8e6] bg-white p-4 sm:p-5">
        {/* Reference tabs. 4th tab is 'Share & Earn' (honest rename of
            Publisher Assets): customers never see commission amounts. */}
        <div className="mb-4 flex gap-5 overflow-x-auto border-b border-[#eef3f0] text-[13px] font-extrabold" role="tablist">
          {([
            ['details', bn ? 'পণ্যের বিবরণ' : 'Product Details'],
            ['specs', bn ? 'স্পেসিফিকেশন' : 'Specifications'],
            ['reviews', `${bn ? 'ক্রেতাদের রিভিউ' : 'Customer Reviews'} (${reviews.length})`],
            ['share', bn ? 'শেয়ার ও আয়' : 'Share & Earn'],
          ] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`shrink-0 pb-2.5 transition ${tab === k ? 'border-b-2 border-[#087f72] text-[#0b3436]' : 'text-[#7d8f86] hover:text-[#0b3436]'}`}>
              {label}
            </button>
          ))}
        </div>
        {tab === 'details' && (<>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-extrabold text-[#0b3436]">{bn ? 'পণ্য সম্পর্কে / বিবরণ' : 'About This Product / Description'}</h2>
          <button type="button" onClick={() => setDescOpen(o => !o)} className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-[#065f56] hover:underline">
            {descOpen ? (bn ? 'কম দেখুন' : 'Less') : (bn ? 'আরও বিবরণ' : 'More Details')} <ChevronRight size={13} className={descOpen ? 'rotate-90 transition' : 'transition'} />
          </button>
        </div>
        <p className={`mt-2 text-[12.5px] leading-relaxed text-[#52666a] ${descOpen ? '' : 'line-clamp-3'}`}>
          {pick(p, 'desc') || (bn ? 'বিবরণ শীঘ্রই আসছে।' : 'Description coming soon.')}
        </p>
        {!isDirect && (
          <p className="mt-3 rounded-lg bg-[#eef4f3] p-3 text-[11px] leading-relaxed text-[#52666a]">
            {bn ? site?.settings.affiliate_disclosure_bn : site?.settings.affiliate_disclosure_en}
          </p>
        )}
        </>)}
      </section>

      {/* size chart / dimensions — Specifications tab */}
      {tab === 'specs' && !spec && !isClothing && (
        <section className="mt-3 rounded-[14px] border border-[#d9e3df]/80 bg-white p-4 sm:p-5 text-[12.5px] font-semibold text-[#52666a]">{bn ? 'এই পণ্যের আলাদা স্পেসিফিকেশন দেওয়া নেই — বিবরণ ট্যাবে দেখুন।' : 'No separate specifications for this product — see the Product Details tab.'}</section>
      )}
      {tab === 'specs' && spec && (
        <section className="mt-3 rounded-[14px] border border-[#d9e3df]/80 bg-white p-4 sm:p-5">
          <h2 className="text-[13.5px] font-extrabold text-[#0b3436]">
            {spec.kind === 'garment' ? (bn ? 'সাইজ চার্ট (ইঞ্চি)' : 'Size chart (inches)') : (bn ? 'মাপ ও বিবরণ' : 'Dimensions & details')}
          </h2>
          <p className="mb-3 mt-1 text-[11px] text-[#6b7f83]">
            {spec.kind === 'garment'
              ? (bn ? 'চেস্ট = বগল থেকে বগল (সমতল), লেংথ = কাঁধ থেকে নিচ পর্যন্ত' : 'Chest = armpit to armpit (flat), Length = shoulder to hem')
              : (bn ? 'নিচের মাপগুলো এই পণ্যের জন্য প্রযোজ্য' : 'Measurements below apply to this item')}
          </p>
          {spec.kind === 'garment' && spec.sizes ? (
            <div className="table-wrap border-0 shadow-none">
              <table className="table min-w-[380px]">
                <thead><tr><th>{bn ? 'সাইজ' : 'Size'}</th><th>{bn ? 'চেস্ট' : 'Chest'}</th><th>{bn ? 'লেংথ' : 'Length'}</th><th>{bn ? 'নোট' : 'Note'}</th></tr></thead>
                <tbody>
                  {spec.sizes.map(r => (
                    <tr key={r.size}><td className="font-extrabold text-[#0b3436]">{r.size}</td><td>{r.chest}&#8243;</td><td>{r.length}&#8243;</td><td className="text-[11.5px] text-[#52666a]">{r.note || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <dl className="grid gap-1.5 sm:grid-cols-2">
              {(spec.dims || []).map(d => (
                <div key={d.label} className="rounded-lg bg-[#eef4f3] px-3 py-2">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-[#6b7f83]">{d.label}</dt>
                  <dd className="text-[12px] font-semibold text-[#0b3436]">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {(spec.fitNote_en || spec.fitNote_bn) && (
            <p className="mt-3 rounded-lg bg-[#fef8f2] px-3 py-2 text-[11.5px] leading-relaxed text-[#065f56]">{bn ? spec.fitNote_bn : spec.fitNote_en}</p>
          )}
        </section>
      )}

      {tab === 'specs' && isClothing && <div className="mt-3"><WinterFitGuide kids={isKids} /></div>}

      {tab === 'reviews' && (<>
      {/* Reviews — real verified reviews only, reference layout */}
      <section className="mt-3 rounded-[14px] border border-[#d9e3df]/80 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-extrabold text-[#0b3436]">{bn ? 'ক্রেতাদের রিভিউ' : 'Customer Reviews'} ({reviews.length})</h2>
          {reviews.length > 1 && (
            <button type="button" onClick={() => setShowAllReviews(o => !o)} className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-[#065f56] hover:underline">
              {showAllReviews ? (bn ? 'কম দেখুন' : 'Less') : (bn ? 'সব দেখুন' : 'See All')} <ChevronRight size={13} />
            </button>
          )}
        </div>
        {reviews.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-[#52666a]">
            {bn ? 'এখনও কোনো রিভিউ জমা হয়নি। শুধুমাত্র ডেলিভারি হওয়া অর্ডারের আসল রিভিউ এখানে দেখা যাবে।' : 'No customer reviews yet. Only real reviews from delivered orders appear here.'}
          </p>
        ) : (
          <div className="mt-3 flex items-stretch gap-2.5">
            <div className="flex w-[92px] shrink-0 flex-col items-center justify-center rounded-lg border border-[#d9e3df] bg-[#eef4f3]/60 px-2 py-3 text-center">
              <span className="text-[20px] font-extrabold leading-none text-[#0b3436]">{avgRating.toFixed(1)}<span className="text-[12px] font-bold text-[#6b7f83]"> /5</span></span>
              <span className="mt-1.5 flex gap-0.5">
                {[1, 2, 3, 4, 5].map(n => <Star key={n} size={11} className={n <= Math.round(avgRating) ? 'fill-amber-400 text-amber-400' : 'text-[#b9cdc9]'} />)}
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              {(showAllReviews ? reviews : reviews.slice(0, 1)).map(r => (
                <article key={r.id} className="rounded-lg border border-[#d9e3df] px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-[12px] font-extrabold text-[#0b3436]">
                      {r.author} <span className="font-bold text-[#065f56]">· {bn ? 'যাচাইকৃত ক্রেতা' : 'Verified Buyer'}</span>
                    </p>
                    <span className="flex shrink-0 gap-0.5">
                      {[1, 2, 3, 4, 5].map(n => <Star key={n} size={11} className={n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-[#b9cdc9]'} />)}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#52666a]">{r.comment}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* write a review */}
        <div className="mt-4 border-t border-[#d9e3df] pt-3">
          <p className="text-[13px] font-extrabold text-[#0b3436]">{bn ? 'আপনার রিভিউ দিন' : 'Write your review'}</p>
          {user ? (
            <>
              <p className="mt-0.5 text-[11.5px] text-[#52666a]">{bn ? 'শুধুমাত্র ডেলিভারি হওয়া অর্ডারের ক্রেতারা রিভিউ দিতে পারেন।' : 'Only customers with a delivered order for this product can review it.'}</p>
              <p className="mt-3 text-[12px] font-extrabold text-[#0b3436]">{bn ? 'পণ্যটি রেট করুন:' : 'Rate this Product:'}</p>
              <div className="mt-1 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" onClick={() => setReviewRating(n)} aria-label={`${n} star`} className="p-0.5">
                    <Star size={26} className={n <= reviewRating ? 'text-amber-400' : 'text-[#cbd8d5]'} fill={n <= reviewRating ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <span className="ml-2 text-[12px] font-bold text-[#087f72]">
                  {[bn ? 'খারাপ' : 'Poor', bn ? 'মোটামুটি' : 'Fair', bn ? 'ভালো' : 'Good', bn ? 'খুব ভালো' : 'Very Good', bn ? 'অসাধারণ' : 'Excellent'][reviewRating - 1]}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(bn ? ['সাইজ ঠিক আছে', 'ভালো কাপড়', 'দ্রুত ডেলিভারি', 'রঙ সুন্দর', 'দাম অনুযায়ী ভালো'] : ['True to Size', 'High Quality Fabric', 'Fast Delivery', 'Great Color', 'Value for Money']).map(chip => (
                  <button key={chip} type="button"
                    onClick={() => setReviewComment(c => c.includes(chip) ? c : (c ? c + ' ' + chip + '.' : chip + '.'))}
                    className="rounded-full border border-[#cdeadd] bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#47665a] hover:bg-[#e8f6f3]">
                    {chip}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[12px] font-extrabold text-[#0b3436]">{bn ? 'রিভিউয়ের বিস্তারিত' : 'Review Details'}</p>
              <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} rows={3} maxLength={1000}
                placeholder={bn ? 'পণ্যটি কেমন লেগেছে লিখুন…' : 'How was the product?'}
                className="mt-2 w-full rounded-lg border border-[#d9e3df] px-3 py-2 text-[13px] outline-none focus:border-[#0b3436]" />
              {reviewMsg && <p className={`mt-2 rounded-lg px-3 py-2 text-[12px] font-semibold ${reviewMsg.type === 'ok' ? 'bg-[#fef8f2] text-[#065f56]' : 'bg-red-50 text-red-600'}`}>{reviewMsg.text}</p>}
              <button type="button" disabled={reviewBusy}
                onClick={async () => {
                  setReviewMsg(null); setReviewBusy(true);
                  try {
                    const r = await api.post<{ review: CustomerReview }>('/api/reviews', { slug, rating: reviewRating, comment: reviewComment });
                    setReviews(prev => [r.review, ...prev.filter(x => x.id !== r.review.id)]);
                    setReviewComment('');
                    setReviewMsg({ type: 'ok', text: bn ? 'ধন্যবাদ! আপনার রিভিউ প্রকাশিত হয়েছে।' : 'Thank you! Your review is published.' });
                  } catch (e: any) {
                    setReviewMsg({ type: 'err', text: e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error') });
                  } finally { setReviewBusy(false); }
                }}
                className="mt-2 rounded-xl bg-[#0a9d6c] px-6 py-2.5 text-[12.5px] font-extrabold text-white hover:bg-[#087f72] disabled:opacity-60">
                {reviewBusy ? t('c.loading') : (bn ? 'রিভিউ জমা দিন' : 'Submit Review')}
              </button>
            </>
          ) : (
            <p className="mt-0.5 text-[12px] text-[#52666a]">
              {bn ? 'রিভিউ দিতে ' : 'Please '}
              <Link to={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className="font-bold text-[#065f56] hover:underline">{bn ? 'লগইন করুন' : 'log in'}</Link>
              {bn ? ' — ডেলিভারি হওয়া অর্ডারের পর এখানেই রিভিউ দিতে পারবেন।' : ' to review — after your order is delivered you can review it here.'}
            </p>
          )}
        </div>
      </section>

      </>)}

      {tab === 'share' && (
        <section className="mt-3 rounded-[14px] border border-[#d9e3df]/80 bg-white p-4 sm:p-5">
          <h2 className="text-[13.5px] font-extrabold text-[#0b3436]">{bn ? 'শেয়ার ও আয়' : 'Share & Earn'}</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#52666a]">
            {bn ? 'এই পণ্যের লিংক শেয়ার করুন। পাবলিশার হিসেবে আয় করতে আলাদা পাবলিশার ওয়েবসাইটে যোগ দিন — আয়ের বিস্তারিত সেখানেই দেখা যায়।'
                : 'Share this product link. To earn as a publisher, join the separate publisher website — earning details are shown there.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copyLink} className="flex items-center gap-1.5 rounded-xl border border-[#087f72] px-4 py-2.5 text-[12.5px] font-extrabold text-[#087f72] hover:bg-[#e8f4f1]">
              <Link2 size={14} /> {t('c.copyLink')}
            </button>
            <button type="button" onClick={shareIt} className="flex items-center gap-1.5 rounded-xl border border-[#dce8e6] px-4 py-2.5 text-[12.5px] font-extrabold text-[#0b3436] hover:border-[#087f72]">
              <Share2 size={14} /> {t('c.share')}
            </button>
            <Link to="/reseller-portal" className="flex items-center gap-1.5 rounded-xl bg-[#087f72] px-4 py-2.5 text-[12.5px] font-extrabold text-white hover:bg-[#075e59]">
              {bn ? 'পাবলিশার ওয়েবসাইট' : 'Publisher Website'}
            </Link>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-5">
          <h2 className="text-[15px] font-extrabold text-[#0b3436]">{t('p.relatedProducts')}</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map(r => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}

      {/* Sticky action bar — Shops | Support | Add | Buy */}
      {isDirect ? (
        <div className="fixed inset-x-0 z-40 flex items-stretch gap-2 border-t border-[#d9e3df] bg-white px-2.5 py-2 shadow-[0_-6px_18px_-10px_rgba(33,17,51,.4)] sm:hidden" style={{ bottom: 'calc(62px + env(safe-area-inset-bottom))' }}>
          <button onClick={() => { const added = wish.toggle(p.id); push(added ? (bn ? 'উইশলিস্টে যোগ' : 'Added to wishlist') : (bn ? 'সরানো হয়েছে' : 'Removed'), 'info'); }}
            aria-label={t('nav.wishlist')} className={`grid w-11 shrink-0 place-items-center ${wish.has(p.id) ? 'text-red-500' : 'text-[#47665a]'}`}>
            <Heart size={21} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
          </button>
          <button onClick={shareIt} aria-label={t('c.share')} className="flex w-11 shrink-0 flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold text-[#47665a]">
            <Share2 size={19} /> {t('c.share')}
          </button>
          <button onClick={() => addToCart(false)} disabled={out} className="flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border-2 border-[#087f72] bg-white px-1 py-2.5 text-[12.5px] font-extrabold text-[#087f72] disabled:opacity-40">
            {t('c.addToCart')}
          </button>
          <button onClick={() => addToCart(true)} disabled={out} className="min-w-0 flex-1 whitespace-nowrap rounded-xl bg-[#087f72] px-1 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-[#087f72]/30 disabled:opacity-40">
            {out ? t('c.outStock') : t('c.buyNow')}
          </button>
        </div>
      ) : (
        <div className="fixed inset-x-0 z-40 flex items-stretch gap-2 border-t border-[#d9e3df] bg-white px-2.5 py-2 shadow-[0_-6px_18px_-10px_rgba(33,17,51,.4)] sm:hidden" style={{ bottom: 'calc(62px + env(safe-area-inset-bottom))' }}>
          <Link to="/shops" className="flex w-11 shrink-0 flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold text-[#52666a]">
            <Store size={19} /> {bn ? 'Shop' : 'Shops'}
          </Link>
          <button onClick={goPartner} disabled={redirecting} className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#087f72] to-[#0b3436] px-2 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-[#0b3436]/30 disabled:opacity-60">
            <ExternalLink size={14} className="shrink-0" /> {redirecting ? t('c.loading') : (bn ? `${p.merchant || 'FabriLife'}-এ যান` : `Continue to ${p.merchant || 'FabriLife'}`)}
          </button>
        </div>
      )}
    </div>
  );
}
