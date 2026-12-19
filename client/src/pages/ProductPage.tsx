import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronRight, ExternalLink, Heart, Link2, MapPin, MessageCircle, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingCart, Star, Store, Ticket, Truck, Users, Wallet
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth, useCart, useToast, useWishlist, pushRecent } from '../lib/store';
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
  const dDhaka = site?.settings?.delivery_dhaka ?? 0;
  const dOutside = site?.settings?.delivery_outside ?? 0;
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
      // Size must be chosen explicitly — never silently default it.
      // Other variants (e.g. Color) keep the old first-option default.
      setVariants(Object.fromEntries((d.variants || []).map(v => [v.name, v.name.toLowerCase() === 'size' ? '' : v.options[0]])));
      setSizeError(false);
      if (d.category) api.get<Product[]>(`/api/products?type=direct&category=${d.category.slug}&limit=30`).then(r => setRelated(r.filter(x => x.id !== d.id).sort((a, b) => relatedScore(b, d) - relatedScore(a, d)).slice(0, 4))).catch(() => {});
      api.get<{ reviews: CustomerReview[] }>(`/api/products/${slug}/reviews`).then(r => setReviews(r.reviews || [])).catch(() => {});
    }).catch(() => setErr(true));
  }, [slug]);

  if (err) return <div className="container-app py-24 text-center"><p className="text-lg font-bold text-[#66547e]">{t('c.notFound')}</p><Link to="/products" className="link mt-3 inline-block">{t('c.back')}</Link></div>;
  if (!p) return <Spinner />;
  /* Partner Deals removed from the UI (Huzaif 2026-12-19): affiliate
     products no longer render a public page. Data/admin unchanged. */
  if (p.product_type === 'affiliate') return (
    <div className="container-app py-24 text-center">
      <p className="text-lg font-bold text-[#66547e]">{t('c.notFound')}</p>
      <Link to="/reseller" className="link mt-3 inline-block">{t('nav.store')}</Link>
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
      variant: cleanVariant, qty
    });
    if (buyNow) nav('/checkout');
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
    <div className="container-app pb-40 pt-3 sm:pb-10 sm:pt-5" style={{ maxWidth: 1080 }}>
      {/* Breadcrumb — reference: Home > Category > Product */}
      <nav className="mb-2.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-[11.5px] text-[#66547e]" aria-label="Breadcrumb">
        <Link to="/" className="shrink-0 hover:text-[#d94f00]">{t('nav.home')}</Link>
        {p.category && (<><ChevronRight size={12} className="shrink-0 text-[#c4b2dd]" /><Link to={`/category/${p.category.slug}`} className="shrink-0 hover:text-[#d94f00]">{pick(p.category, 'name')}</Link></>)}
        <ChevronRight size={12} className="shrink-0 text-[#c4b2dd]" />
        <span className="truncate font-medium text-[#66547e]">{pick(p, 'name')}</span>
      </nav>

      {/* ── Reference product card: photo, title, price, actions,
          estimator, delivery — one white card, flat like the reference ── */}
      <div className="overflow-hidden rounded-[14px] border border-[#e9e2f4]/80 bg-white">
        <div className="grid lg:grid-cols-2">
          {/* gallery */}
          <div className="border-b border-[#e9e2f4] lg:border-b-0 lg:border-r">
            <div className="relative bg-white">
              <ImageWithFallback src={images[imgIdx]} alt={pick(p, 'name')} className="gallery-in aspect-[4/3] w-full object-contain sm:aspect-square" />
              <span className="absolute left-3 top-3 flex items-center gap-1 rounded-md border border-[#e9e2f4] bg-white/95 px-2 py-1 text-[10.5px] font-bold text-[#4b3a63] shadow-sm">
                {isDirect ? <LogoMark /> : <Store size={12} className="text-[#d94f00]" />} {isDirect ? 'RibhLife Shops' : (p.merchant || 'Partner Store')}
              </span>
              <div className="absolute right-3 top-3 flex flex-col gap-2">
                <button onClick={() => { const added = wish.toggle(p.id); push(added ? (bn ? 'উইশলিস্টে যোগ' : 'Added to wishlist') : (bn ? 'সরানো হয়েছে' : 'Removed'), 'info'); }}
                  className={`grid h-9 w-9 place-items-center rounded-full border border-[#e9e2f4] bg-white shadow-sm ${wish.has(p.id) ? 'text-red-500' : 'text-[#66547e]'}`}
                  aria-label={t('nav.wishlist')}>
                  <Heart size={16} fill={wish.has(p.id) ? 'currentColor' : 'none'} />
                </button>
                <button onClick={shareIt} className="grid h-9 w-9 place-items-center rounded-full border border-[#e9e2f4] bg-white text-[#66547e] shadow-sm" aria-label={t('c.share')}>
                  <Share2 size={16} />
                </button>
              </div>
              {(() => {
                const first = images[imgIdx] || '';
                const isActual = p.media_source_label === 'actual' || first.startsWith('/media/') || first.startsWith('/uploads/');
                if (!isActual) return null;
                return (
                  <span className="absolute bottom-3 left-3 rounded-md border border-[#e9e2f4] bg-white/95 px-2 py-1 text-[10px] font-bold text-[#66547e] shadow-sm">
                    {bn ? 'আসল পণ্যের ছবি' : 'Actual Product Photo'}
                  </span>
                );
              })()}
              {images.length > 1 && (
                <span className="absolute bottom-3 right-3 rounded-full bg-[#211133]/70 px-2 py-0.5 text-[10.5px] font-bold text-white">{imgIdx + 1}/{images.length}</span>
              )}
            </div>
            {images.length > 1 && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-3">
                {images.map((im, i) => (
                  <button key={i} onClick={() => setImgIdx(i)} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white ${i === imgIdx ? 'ring-2 ring-[#5b21b6]' : 'ring-1 ring-[#e9e2f4]'}`}>
                    <ImageWithFallback src={im} alt="" className="product-thumb h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* info */}
          <div className="min-w-0 p-4 sm:p-5">
            <h1 className="text-[17px] font-extrabold leading-snug tracking-tight text-[#211133] sm:text-[22px]">{pick(p, 'name')}</h1>

            {/* Price row — cashback % only, never a taka amount */}
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="text-[22px] font-extrabold leading-none text-[#d94f00]">{p.price > 0 ? fmt(p.price) : (bn ? 'দাম পার্টনার সাইটে' : 'Price at partner')}</span>
              {CUSTOMER_CASHBACK_ENABLED && isDirect && !!p.cashback ? (
                <span className="flex items-center gap-1 rounded-md bg-[#ffe8d9] px-1.5 py-1 text-[11px] font-extrabold text-[#d94f00]">
                  <Wallet size={12} /> {cbPct}% {bn ? 'ক্যাশব্যাক' : 'Cashback'}
                </span>
              ) : CUSTOMER_CASHBACK_ENABLED && !isDirect ? (
                <span className="flex items-center gap-1 rounded-md bg-[#ffe8d9] px-1.5 py-1 text-[11px] font-extrabold text-[#d94f00]">
                  <Wallet size={12} /> {bn ? `সর্বোচ্চ ${pct}% ক্যাশব্যাক` : `Up to ${pct}% Cashback`}
                </span>
              ) : null}
              {isDirect && (
                <span className="rounded-md bg-[#fff4ec] px-1.5 py-1 text-[11px] font-bold text-[#d94f00] ring-1 ring-inset ring-[#e9e2f4]">
                  {bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
                </span>
              )}
              {p.old_price && p.old_price > p.price && (
                <>
                  <span className="text-[13px] font-semibold text-[#8b7aa8] line-through">{fmt(p.old_price)}</span>
                  <span className="rounded-md bg-red-50 px-1.5 py-1 text-[11px] font-extrabold text-red-600">-{offPct}% {bn ? 'ছাড়' : 'Off'}</span>
                </>
              )}
            </div>

            {/* Real rating / sold / reviews only — nothing invented */}
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#66547e]">
              {(p.sold ?? 0) > 0 ? (
                <>
                  <span className="flex items-center gap-1"><Star size={12} className="fill-amber-400 text-amber-400" /><b className="text-[#4b3a63]">{p.rating?.toFixed(1)}</b></span>
                  <span className="text-[#c4b2dd]">|</span>
                  <span>{p.sold} {bn ? 'বিক্রি' : 'Sold'}</span>
                </>
              ) : (
                <span>{t('c.noReviewsYet')}</span>
              )}
              {reviews.length > 0 && (<><span className="text-[#c4b2dd]">|</span><span>{reviews.length} {bn ? 'রিভিউ' : 'Reviews'}</span></>)}
              {isDirect && (
                <span className={`ml-auto rounded-md px-1.5 py-0.5 text-[10.5px] font-extrabold ${out ? 'bg-red-50 text-red-600' : 'bg-[#fff4ec] text-[#d94f00]'}`}>{out ? t('c.outStock') : t('c.inStock')}</span>
              )}
            </div>

            {/* Copy / Share & Earn / voucher + referral — reference row */}
            <div className="mt-3 grid grid-cols-2 items-stretch gap-2 sm:grid-cols-[1fr_1.15fr_1.6fr]">
              <button onClick={copyLink} className="flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#e9e2f4] bg-white px-1 py-2 text-[11px] font-bold text-[#4b3a63] hover:border-[#c4b2dd] sm:text-[12px]">
                <Link2 size={13} className="shrink-0" /> {t('c.copyLink')}
              </button>
              <button onClick={shareIt} className="flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#e9e2f4] bg-white px-1 py-2 text-[11px] font-bold text-[#4b3a63] hover:border-[#c4b2dd] sm:text-[12px]">
                <Share2 size={13} className="shrink-0" /> {bn ? 'শেয়ার ও আয়' : 'Share & Earn'}
              </button>
              <div className="col-span-2 grid min-w-0 grid-cols-2 overflow-hidden rounded-lg border border-[#d9cbf0] bg-[#fff4ec] sm:col-span-1">
                <Link to="/vouchers" className="flex min-w-0 items-center gap-1 px-1.5 py-1.5 hover:bg-[#ffe8d9]/70">
                  <Ticket size={15} className="shrink-0 text-[#d94f00]" />
                  <span className="min-w-0 leading-tight">
                    <b className="block truncate text-[10.5px] text-[#d94f00]">{bn ? 'ভাউচার' : 'Voucher'}</b>
                    <span className="block truncate text-[9.5px] text-[#d94f00]/80">{bn ? 'প্রথম অর্ডারে' : 'First Order'}</span>
                  </span>
                </Link>
                <Link to="/referral" className="flex min-w-0 items-center gap-1 border-l border-[#d9cbf0] px-1.5 py-1.5 hover:bg-[#ffe8d9]/70">
                  <Users size={15} className="shrink-0 text-[#d94f00]" />
                  <span className="min-w-0 leading-tight">
                    <b className="block truncate text-[10.5px] text-[#d94f00]">{bn ? 'রেফার ও আয়' : 'Refer & Earn'}</b>
                    <span className="block truncate text-[9.5px] text-[#d94f00]/80">{bn ? 'রেফারেলে' : 'on Referral'}</span>
                  </span>
                </Link>
              </div>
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

            {/* Delivery & Services — reference list, real terms only */}
            <div className="mt-4 border-t border-[#e9e2f4] pt-3">
              <h2 className="text-[13.5px] font-extrabold text-[#211133]">{bn ? 'ডেলিভারি ও সার্ভিস' : 'Delivery & Services'}</h2>
              {isDirect ? (
                <div className="mt-2 space-y-2 text-[12px] text-[#66547e]">
                  <p className="flex items-center gap-2">
                    <MapPin size={14} className="shrink-0 text-[#8b7aa8]" />
                    <span className="min-w-0 flex-1">{bn ? 'ডেলিভারি:' : 'Deliver to'} {area === 'dhaka' ? (bn ? 'ঢাকা - ঢাকা সিটি' : 'Dhaka - Dhaka City') : (bn ? 'ঢাকার বাইরে' : 'Outside Dhaka')}</span>
                    <button type="button" onClick={() => setArea(a => a === 'dhaka' ? 'outside' : 'dhaka')} className="shrink-0 font-bold text-[#d94f00] hover:underline">{bn ? 'বদলান' : 'Change'}</button>
                  </p>
                  <p className="flex items-start gap-2">
                    <Truck size={14} className="mt-0.5 shrink-0 text-[#8b7aa8]" />
                    <span>
                      {bn ? 'স্ট্যান্ডার্ড ডেলিভারি' : 'Standard Delivery'}: <b className="text-[#d94f00]">{deliveryCharge === 0 ? (bn ? 'ফ্রি' : 'Free') : fmt(deliveryCharge)}</b>
                      <span className="block text-[11px] text-[#8b7aa8]">
                        {pick(p, 'delivery_info') || (bn ? 'আনুমানিক: ঢাকায় ২–৪ কর্মদিবস, বাইরে ৩–৬ কর্মদিবস' : 'Estimated: 2–4 working days in Dhaka, 3–6 outside')}
                      </span>
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Wallet size={14} className="shrink-0 text-[#8b7aa8]" />
                    {bn ? 'ক্যাশ অন ডেলিভারি উপলব্ধ — আগে কিছুই দিতে হবে না' : 'Cash on Delivery available — pay nothing in advance'}
                  </p>
                  <p className="flex items-center gap-2">
                    <RotateCcw size={14} className="shrink-0 text-[#8b7aa8]" />
                    {bn ? `${returnDays} দিনের রিটার্ন — পণ্য ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা ভুল হলে` : `${returnDays} Days Returns — if damaged, defective or wrong`}
                  </p>
                </div>
              ) : (
                <div className="mt-2 space-y-2 text-[12px] text-[#66547e]">
                  <p className="flex items-center gap-2"><Truck size={14} className="shrink-0 text-[#8b7aa8]" /> {bn ? 'ডেলিভারি ও রিটার্ন মার্চেন্ট পরিচালনা করে' : 'Delivery & returns are handled by the merchant'}</p>
                  <p className="flex items-center gap-2"><ShieldCheck size={14} className="shrink-0 text-[#8b7aa8]" /> {bn ? 'আপনার ক্লিক রিবহলাইফে রেকর্ড হয়' : 'Your click is recorded on RibhLife'}</p>
                </div>
              )}
            </div>

            {/* Affiliate: merchant button + honest notices */}
            {!isDirect && (
              <div className="mt-4 space-y-2.5">
                <div className="rounded-lg border border-[#d9cbf0] bg-[#fff4ec] p-3 text-[11.5px] leading-relaxed text-[#d94f00]">
                  <p className="flex items-start gap-1.5 font-semibold"><ExternalLink size={13} className="mt-0.5 shrink-0" />{t('p.affiliateNotice', { m: p.merchant || 'FabriLife' })}</p>
                  <p className="mt-1 text-[11px] opacity-80">{t('p.priceNote')}</p>
                </div>
                <div className="rounded-lg border border-[#d9cbf0] bg-[#fff4ec]/60 p-3 text-[11.5px]">
                  <p className="font-extrabold text-[#d94f00]">{bn ? '✓ RibhLife স্যানিটি-চেক' : '✓ RibhLife Sanity-Check'}</p>
                  <p className="mt-1 text-[#4b3a63]">
                    <span className="font-semibold">{bn ? 'চেক করা দাম:' : 'Checked price:'}</span>{' '}
                    {(p.checked_price_bdt || p.price) > 0 ? fmt(p.checked_price_bdt || p.price) : (bn ? 'পার্টনার সাইটে' : 'at partner')}
                    {p.checked_date ? ` (${p.checked_date})` : ''}
                  </p>
                  {p.deal_note && <p className="mt-0.5 text-[#4b3a63]"><span className="font-semibold">{bn ? 'নোট:' : 'Deal note:'}</span> {p.deal_note}</p>}
                </div>
                <button onClick={goPartner} disabled={redirecting}
                  className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#f96302] to-[#5b21b6] px-4 py-3 text-[13.5px] font-extrabold text-white shadow-md shadow-[#5b21b6]/30 transition hover:brightness-110 disabled:opacity-60">
                  <ExternalLink size={15} className="shrink-0" /> {redirecting ? t('c.loading') : (bn ? `${p.merchant || 'FabriLife'}-এ যান` : `Continue to ${p.merchant || 'FabriLife'}`)}
                </button>
                <p className="text-center text-[10.5px] font-semibold text-[#66547e]">{bn ? '↗ আপনি রিবহলাইফ থেকে বেরিয়ে যাবেন' : '↗ Opens the merchant site — you are leaving RibhLife'}</p>
                {!user && <p className="text-center text-[11px] font-semibold text-[#66547e]">🔒 {t('p.loginToEarn')}</p>}
                <p className="rounded-lg bg-[#f7f4fc] p-3 text-[11px] leading-relaxed text-[#66547e]"><b className="text-[#4b3a63]">{t('p.cashbackInfo')}:</b> {t('p.cashbackAffiliate', { pct })}</p>
              </div>
            )}

            {/* Order box — size / variant / quantity + reference buttons */}
            {isDirect && (
              <div className="mt-4 border-t border-[#e9e2f4] pt-3">
                {sizeNeeded && (
                  <div id="size-picker">
                    <p className="text-[12px] font-extrabold text-[#4b3a63]">
                      {bn ? 'সাইজ' : 'Size'} <span className="text-red-600">*</span>
                      <span className="ml-2 text-[11px] font-semibold text-[#8b7aa8]">{bn ? 'সাইজ সিলেক্ট করা আবশ্যক' : 'Required — please choose'}</span>
                    </p>
                    <div className={`mt-2 flex flex-wrap gap-2 rounded-xl p-1 ${sizeError ? 'ring-2 ring-red-400' : ''}`}>
                      {sizeOptions.map(o => (
                        <button key={o} onClick={() => { setVariants(x => ({ ...x, [sizeName]: o })); setSizeError(false); }}
                          className={`rounded-full border px-4 py-1.5 text-[12.5px] font-bold transition ${variants[sizeName] === o ? 'border-[#5b21b6] bg-[#5b21b6] text-white' : 'border-[#e9e2f4] bg-white text-[#66547e] hover:border-[#5b21b6]'}`}>
                          {o}
                        </button>
                      ))}
                    </div>
                    {sizeError && <p className="mt-1.5 text-[12px] font-bold text-red-600">{bn ? 'অর্ডার করার আগে সাইজ সিলেক্ট করুন' : 'Please select a size before ordering'}</p>}
                  </div>
                )}
                {(p.variants || []).filter(v => v.name.toLowerCase() !== 'size').map(v => (
                  <div key={v.name} className="mt-3">
                    <p className="text-[12px] font-extrabold text-[#4b3a63]">{v.name}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {v.options.map(o => (
                        <button key={o} onClick={() => setVariants(x => ({ ...x, [v.name]: o }))}
                          className={`rounded-full border px-4 py-1.5 text-[12.5px] font-bold transition ${variants[v.name] === o ? 'border-[#5b21b6] bg-[#5b21b6] text-white' : 'border-[#e9e2f4] bg-white text-[#66547e] hover:border-[#5b21b6]'}`}>
                          {o}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="mt-3 flex items-center gap-3">
                  <p className="text-[12px] font-extrabold uppercase tracking-wide text-[#66547e]">{bn ? 'পরিমাণ' : 'Quantity'}</p>
                  <div className="flex items-center rounded-full border border-[#e9e2f4] bg-white">
                    <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-3 py-1.5 text-[#66547e]" aria-label="Decrease"><Minus size={14} /></button>
                    <span className="w-7 text-center text-[13px] font-extrabold text-[#211133]">{qty}</span>
                    <button onClick={() => setQty(q => Math.min(p.stock || 1, q + 1))} className="px-3 py-1.5 text-[#66547e]" aria-label="Increase"><Plus size={14} /></button>
                  </div>
                  <span className="ml-auto text-[15px] font-extrabold text-[#211133]">{fmt(p.price * qty)}</span>
                </div>
                <div className="mt-3 flex gap-2.5">
                  <button onClick={() => addToCart(false)} disabled={out}
                    className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#f96302] to-[#5b21b6] px-2 py-3 text-[13px] font-extrabold text-white shadow-md shadow-[#5b21b6]/30 transition hover:brightness-110 disabled:opacity-40">
                    <ShoppingCart size={15} className="shrink-0" /> {t('c.addToCart')}
                  </button>
                  <button onClick={() => addToCart(true)} disabled={out}
                    className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#ffb27d] to-[#f96302] px-2 py-3 text-[13px] font-extrabold text-[#211133] shadow-md shadow-[#5b21b6]/25 transition hover:brightness-110 disabled:opacity-40">
                    {out ? t('c.outStock') : t('c.buyNow')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Description — reference section */}
      <section className="mt-3 rounded-[14px] border border-[#e9e2f4]/80 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-extrabold text-[#211133]">{bn ? 'পণ্য সম্পর্কে / বিবরণ' : 'About This Product / Description'}</h2>
          <button type="button" onClick={() => setDescOpen(o => !o)} className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-[#d94f00] hover:underline">
            {descOpen ? (bn ? 'কম দেখুন' : 'Less') : (bn ? 'আরও বিবরণ' : 'More Details')} <ChevronRight size={13} className={descOpen ? 'rotate-90 transition' : 'transition'} />
          </button>
        </div>
        <p className={`mt-2 text-[12.5px] leading-relaxed text-[#66547e] ${descOpen ? '' : 'line-clamp-3'}`}>
          {pick(p, 'desc') || (bn ? 'বিবরণ শীঘ্রই আসছে।' : 'Description coming soon.')}
        </p>
        {!isDirect && (
          <p className="mt-3 rounded-lg bg-[#f7f4fc] p-3 text-[11px] leading-relaxed text-[#66547e]">
            {bn ? site?.settings.affiliate_disclosure_bn : site?.settings.affiliate_disclosure_en}
          </p>
        )}
      </section>

      {/* size chart / dimensions */}
      {spec && (
        <section className="mt-3 rounded-[14px] border border-[#e9e2f4]/80 bg-white p-4 sm:p-5">
          <h2 className="text-[13.5px] font-extrabold text-[#211133]">
            {spec.kind === 'garment' ? (bn ? 'সাইজ চার্ট (ইঞ্চি)' : 'Size chart (inches)') : (bn ? 'মাপ ও বিবরণ' : 'Dimensions & details')}
          </h2>
          <p className="mb-3 mt-1 text-[11px] text-[#8b7aa8]">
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
                    <tr key={r.size}><td className="font-extrabold text-[#211133]">{r.size}</td><td>{r.chest}&#8243;</td><td>{r.length}&#8243;</td><td className="text-[11.5px] text-[#66547e]">{r.note || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <dl className="grid gap-1.5 sm:grid-cols-2">
              {(spec.dims || []).map(d => (
                <div key={d.label} className="rounded-lg bg-[#f7f4fc] px-3 py-2">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-[#8b7aa8]">{d.label}</dt>
                  <dd className="text-[12px] font-semibold text-[#4b3a63]">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {(spec.fitNote_en || spec.fitNote_bn) && (
            <p className="mt-3 rounded-lg bg-[#fff4ec] px-3 py-2 text-[11.5px] leading-relaxed text-[#d94f00]">{bn ? spec.fitNote_bn : spec.fitNote_en}</p>
          )}
        </section>
      )}

      {isClothing && <div className="mt-3"><WinterFitGuide kids={isKids} /></div>}

      {/* Reviews — real verified reviews only, reference layout */}
      <section className="mt-3 rounded-[14px] border border-[#e9e2f4]/80 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-extrabold text-[#211133]">{bn ? 'ক্রেতাদের রিভিউ' : 'Customer Reviews'} ({reviews.length})</h2>
          {reviews.length > 1 && (
            <button type="button" onClick={() => setShowAllReviews(o => !o)} className="flex shrink-0 items-center gap-0.5 text-[11.5px] font-bold text-[#d94f00] hover:underline">
              {showAllReviews ? (bn ? 'কম দেখুন' : 'Less') : (bn ? 'সব দেখুন' : 'See All')} <ChevronRight size={13} />
            </button>
          )}
        </div>
        {reviews.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-[#66547e]">
            {bn ? 'এখনও কোনো রিভিউ জমা হয়নি। শুধুমাত্র ডেলিভারি হওয়া অর্ডারের আসল রিভিউ এখানে দেখা যাবে।' : 'No customer reviews yet. Only real reviews from delivered orders appear here.'}
          </p>
        ) : (
          <div className="mt-3 flex items-stretch gap-2.5">
            <div className="flex w-[92px] shrink-0 flex-col items-center justify-center rounded-lg border border-[#e9e2f4] bg-[#f7f4fc]/60 px-2 py-3 text-center">
              <span className="text-[20px] font-extrabold leading-none text-[#211133]">{avgRating.toFixed(1)}<span className="text-[12px] font-bold text-[#8b7aa8]"> /5</span></span>
              <span className="mt-1.5 flex gap-0.5">
                {[1, 2, 3, 4, 5].map(n => <Star key={n} size={11} className={n <= Math.round(avgRating) ? 'fill-amber-400 text-amber-400' : 'text-[#c4b2dd]'} />)}
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              {(showAllReviews ? reviews : reviews.slice(0, 1)).map(r => (
                <article key={r.id} className="rounded-lg border border-[#e9e2f4] px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-[12px] font-extrabold text-[#211133]">
                      {r.author} <span className="font-bold text-[#d94f00]">· {bn ? 'যাচাইকৃত ক্রেতা' : 'Verified Buyer'}</span>
                    </p>
                    <span className="flex shrink-0 gap-0.5">
                      {[1, 2, 3, 4, 5].map(n => <Star key={n} size={11} className={n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-[#c4b2dd]'} />)}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#66547e]">{r.comment}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* write a review */}
        <div className="mt-4 border-t border-[#e9e2f4] pt-3">
          <p className="text-[13px] font-extrabold text-[#211133]">{bn ? 'আপনার রিভিউ দিন' : 'Write your review'}</p>
          {user ? (
            <>
              <p className="mt-0.5 text-[11.5px] text-[#66547e]">{bn ? 'শুধুমাত্র ডেলিভারি হওয়া অর্ডারের ক্রেতারা রিভিউ দিতে পারেন।' : 'Only customers with a delivered order for this product can review it.'}</p>
              <div className="mt-2 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" onClick={() => setReviewRating(n)} aria-label={`${n} star`} className="p-0.5">
                    <Star size={20} className={n <= reviewRating ? 'text-amber-400' : 'text-[#c4b2dd]'} fill={n <= reviewRating ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <span className="ml-2 text-[12px] font-bold text-[#66547e]">{reviewRating}/5</span>
              </div>
              <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} rows={3} maxLength={1000}
                placeholder={bn ? 'পণ্যটি কেমন লেগেছে লিখুন…' : 'How was the product?'}
                className="mt-2 w-full rounded-lg border border-[#e9e2f4] px-3 py-2 text-[13px] outline-none focus:border-[#5b21b6]" />
              {reviewMsg && <p className={`mt-2 rounded-lg px-3 py-2 text-[12px] font-semibold ${reviewMsg.type === 'ok' ? 'bg-[#fff4ec] text-[#d94f00]' : 'bg-red-50 text-red-600'}`}>{reviewMsg.text}</p>}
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
                className="mt-2 rounded-lg bg-[#5b21b6] px-5 py-2.5 text-[12.5px] font-bold text-white hover:bg-[#6d28d9] disabled:opacity-60">
                {reviewBusy ? t('c.loading') : (bn ? 'রিভিউ জমা দিন' : 'Submit review')}
              </button>
            </>
          ) : (
            <p className="mt-0.5 text-[12px] text-[#66547e]">
              {bn ? 'রিভিউ দিতে ' : 'Please '}
              <Link to={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className="font-bold text-[#d94f00] hover:underline">{bn ? 'লগইন করুন' : 'log in'}</Link>
              {bn ? ' — ডেলিভারি হওয়া অর্ডারের পর এখানেই রিভিউ দিতে পারবেন।' : ' to review — after your order is delivered you can review it here.'}
            </p>
          )}
        </div>
      </section>

      {related.length > 0 && (
        <section className="mt-5">
          <h2 className="text-[15px] font-extrabold text-[#211133]">{t('p.relatedProducts')}</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {related.map(r => <ProductCard key={r.id} p={r} />)}
          </div>
        </section>
      )}

      {/* Sticky action bar — Shops | Support | Add | Buy */}
      {isDirect ? (
        <div className="fixed inset-x-0 z-40 flex items-stretch gap-2 border-t border-[#e9e2f4] bg-white px-2.5 py-2 shadow-[0_-6px_18px_-10px_rgba(33,17,51,.4)] sm:hidden" style={{ bottom: 'calc(62px + env(safe-area-inset-bottom))' }}>
          <Link to="/reseller" className="flex w-11 shrink-0 flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold text-[#66547e]">
            <Store size={19} /> {bn ? 'Shop' : 'Shops'}
          </Link>
          <Link to="/help" className="flex w-11 shrink-0 flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold text-[#66547e]">
            <MessageCircle size={19} /> {bn ? 'সাপোর্ট' : 'Support'}
          </Link>
          <button onClick={() => addToCart(false)} disabled={out} className="flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#f96302] to-[#5b21b6] px-1 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-[#5b21b6]/30 disabled:opacity-40">
            <ShoppingCart size={14} className="shrink-0" /> {t('c.addToCart')}
          </button>
          <button onClick={() => addToCart(true)} disabled={out} className="min-w-0 flex-1 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#ffb27d] to-[#f96302] px-1 py-2.5 text-[12.5px] font-extrabold text-[#211133] shadow-md shadow-[#5b21b6]/25 disabled:opacity-40">
            {out ? t('c.outStock') : t('c.buyNow')}
          </button>
        </div>
      ) : (
        <div className="fixed inset-x-0 z-40 flex items-stretch gap-2 border-t border-[#e9e2f4] bg-white px-2.5 py-2 shadow-[0_-6px_18px_-10px_rgba(33,17,51,.4)] sm:hidden" style={{ bottom: 'calc(62px + env(safe-area-inset-bottom))' }}>
          <Link to="/reseller" className="flex w-11 shrink-0 flex-col items-center justify-center gap-0.5 text-[9.5px] font-bold text-[#66547e]">
            <Store size={19} /> {bn ? 'Shop' : 'Shops'}
          </Link>
          <button onClick={goPartner} disabled={redirecting} className="flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-[#f96302] to-[#5b21b6] px-2 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-[#5b21b6]/30 disabled:opacity-60">
            <ExternalLink size={14} className="shrink-0" /> {redirecting ? t('c.loading') : (bn ? `${p.merchant || 'FabriLife'}-এ যান` : `Continue to ${p.merchant || 'FabriLife'}`)}
          </button>
        </div>
      )}
    </div>
  );
}
