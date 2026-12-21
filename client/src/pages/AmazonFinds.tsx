import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, BadgeCheck, Check, ChefHat, ExternalLink, Gift, Heart, Home, Leaf, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';

/* Reference: Pinterest design-4 tall green storefront — light hero with
   copy + visual, category icon row, Top Picks grid, promo tiles, trust
   strip, dark-green closing band. Adapted to the RibhLife purple/orange palette.
   No invented/copied Amazon price, rating, review or product photo. */

/* Products come from Admin -> USA Affiliate (owner-managed, click-tracked
   via /go/usa/:id). These hardcoded picks are only the fallback if the
   API is unreachable or returns nothing, so the page never goes blank. */
type UsaProduct = { id?: number; name: string; category: string; section: string; image_url: string; description: string; href: string };
type UsaBanner = { id: number; title: string; subtitle: string; image_url: string; link_url: string };
type UsaSettings = { announcement?: string; gifts_title?: string; category_images?: Record<string, string> };
const FALLBACK: UsaProduct[] = [
  { name: 'Yeokou Sherpa Hoodie', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/hoodie.webp', description: '', href: 'https://link.amazon/B06ISNFNp' },
  { name: 'EverFoams Slippers', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/slippers.webp', description: '', href: 'https://link.amazon/B03kcuKXj' },
  { name: 'Queen Comforter Set Black 7 Piece', category: 'Home Finds', section: 'amazon', image_url: '/amazon-finds-img/amazon-queen-comforter-set-black.webp', description: 'A black queen comforter set with sheets and shams for a cozy bed in a bag.', href: 'https://link.amazon/B0g3Me83P' },
  { name: 'Wearable Blanket Hoodie Black', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/amazon-wearable-blanket-hoodie-black.webp', description: 'A warm oversized flannel hooded blanket with sleeves and a giant front pocket for cozy days at home.', href: 'https://link.amazon/B0a9QF5XF' },
  { name: 'Kitchen Organizer Cabinet Storage Box Wall Mounted Hanging Basket', category: 'Kitchen Organization', section: 'aliexpress', image_url: '/amazon-finds-img/ali-kitchen-organizer.webp', description: 'Hang it inside a cabinet door to keep small kitchen items tidy and easy to reach.', href: 'https://s.click.aliexpress.com/e/_c4TpnDJF' },
  { name: 'Pantry Cabinet', category: 'Kitchen Organization', section: 'aliexpress', image_url: '/amazon-finds-img/ali-pantry-cabinet.webp', description: 'Keep pantry staples neat, visible and easy to reach.', href: 'https://s.click.aliexpress.com/e/_c3iWGQtj' },
  { name: 'Electric Kettle', category: 'Kitchen Gadgets', section: 'aliexpress', image_url: '/amazon-finds-img/ali-electric-kettle.webp', description: 'Fast, easy hot water for tea, coffee and everyday cooking.', href: 'https://s.click.aliexpress.com/e/_c33q66mz' },
  { name: 'Makeup Organizer Fan Mirror', category: 'Beauty Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-makeup-organizer.webp', description: 'A tidy makeup spot with a mirror and cooling fan in one.', href: 'https://s.click.aliexpress.com/e/_c2yk0tW1' },
  { name: 'Electric Cleaning Brush', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-cleaning-brush.webp', description: 'Powered scrubbing help for bathroom and kitchen corners.', href: 'https://s.click.aliexpress.com/e/_c4aEE1DJ' },
  { name: 'Smart Trash Can', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-smart-trash-can.webp', description: 'A cleaner, hands-free way to handle everyday kitchen waste.', href: 'https://s.click.aliexpress.com/e/_c4thpxaD' },
  { name: 'Star Projector', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-star-projector.webp', description: 'Turn a bedroom ceiling into a calm starry night sky.', href: 'https://s.click.aliexpress.com/e/_c3K0Gq57' },
  { name: 'Kitchen Storage', category: 'Kitchen Organization', section: 'aliexpress', image_url: '/amazon-finds-img/ali-kitchen-storage.webp', description: 'Keep wraps, foil and bags sorted in one tidy drawer organizer.', href: 'https://s.click.aliexpress.com/e/_c4sLStv7' },
  { name: 'Bedside Lamp', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-bedside-lamp.webp', description: 'A soft glowing flower lamp for a calm, cozy bedside corner.', href: 'https://s.click.aliexpress.com/e/_c3TqQ5O5' },
  { name: 'Spin Scrubber', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-spin-scrubber.webp', description: 'Powered spinning scrubber heads for bathroom and kitchen cleaning.', href: 'https://s.click.aliexpress.com/e/_c3rnkBez' },
  { name: 'Aroma Diffuser', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-aroma-diffuser.webp', description: 'A flame-effect aroma diffuser for a relaxing room scent.', href: 'https://s.click.aliexpress.com/e/_c2yx1fz3' },
  { name: 'Shoe Organizer', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-shoe-organizer.webp', description: 'Clear stackable storage to keep shoes neat and easy to see.', href: 'https://s.click.aliexpress.com/e/_c4DU6jXf' },
  { name: 'Mini Blender', category: 'Kitchen Gadgets', section: 'aliexpress', image_url: '/amazon-finds-img/ali-mini-blender.webp', description: 'A portable mini blender for quick smoothies anywhere.', href: 'https://s.click.aliexpress.com/e/_c3BFJaTT' },
  { name: 'Sunset Projection Lamp', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-sunset-lamp.webp', description: 'A USB sunset projection lamp for a warm, cozy room glow.', href: 'https://s.click.aliexpress.com/e/_c3eQL51b' },
  { name: 'Light Up Keyboard Keychain', category: 'Gift Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-keyboard-keychain.webp', description: 'A light-up keyboard keychain for desks, bags and fidget breaks.', href: 'https://s.click.aliexpress.com/e/_c3hZ5Lbf' },
  { name: 'Disposable Food Covers', category: 'Kitchen Organization', section: 'aliexpress', image_url: '/amazon-finds-img/ali-food-covers.webp', description: 'Disposable stretch food covers for bowls, plates and leftovers.', href: 'https://s.click.aliexpress.com/e/_c3lgeeud' },
  { name: 'Gold Hoop Earrings Set', category: 'Fashion Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-gold-earrings.webp', description: 'A gold-tone hoop earrings set with pearl styles for daily wear.', href: 'https://s.click.aliexpress.com/e/_c3vTz7nX' },
  { name: 'Cobblestone Bathroom Mat', category: 'Home Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-bathroom-mat.webp', description: 'A cobblestone-embossed absorbent mat for bathroom and doorway.', href: 'https://s.click.aliexpress.com/e/_c4TdYkNr' },
  { name: 'Star Pimple Patches', category: 'Beauty Finds', section: 'aliexpress', image_url: '/amazon-finds-img/ali-pimple-patches.webp', description: 'Colorful star hydrocolloid patches for a fun skincare routine.', href: 'https://s.click.aliexpress.com/e/_c319t8sH' },
];
const PICKS = [
  { rank: 1, icon: Heart, category: 'Fashion Finds', title: 'Yeokou Women Zip Up Hoodie Sherpa Lined Fleece Jacket Thermal Sweatshirt', text: 'Soft sherpa lining for warmth, a kangaroo pocket for cold hands, and a drawstring hood that fits snugly — an easy layer for fall and winter days.', href: 'https://link.amazon/B06ISNFNp', img: '/amazon-finds-img/hoodie.webp', tone: 'bg-[#f4f7f7]' },
  { rank: 2, icon: Heart, category: 'Fashion Finds', title: "EverFoams Women's Soft Curly Slippers Memory Foam Lightweight House Shoes", text: 'Memory foam insole for all-day comfort, a durable non-slip sole, and warm polar fleece lining — cozy house slippers for relaxing at home.', href: 'https://link.amazon/B03kcuKXj', img: '/amazon-finds-img/slippers.webp', tone: 'bg-[#f4f7f7]' },
];
const CATS = [
  { icon: ChefHat, label: 'Kitchen', note: 'Daily helpers' },
  { icon: Home, label: 'Home', note: 'Every corner' },
  { icon: Sparkles, label: 'Beauty', note: 'Essentials' },
  { icon: Gift, label: 'Gifts', note: 'For her' },
  { icon: Leaf, label: 'Organize', note: 'Small spaces' },
  { icon: Heart, label: 'Favorites', note: 'Most pinned' },
];
const PROMOS = [
  { icon: ChefHat, title: 'Small Kitchen, Big Help', text: 'Practical picks that earn their counter space.', tone: 'bg-[#f4f7f7]' },
  { icon: Home, title: 'Make Your Space Better', text: 'Simple home finds for calmer everyday routines.', tone: 'bg-[#f4f7f7]' },
  { icon: Gift, title: 'Gifts She Will Use', text: 'Thoughtful ideas, rounded up in one place.', tone: 'bg-[#eef4f3]' },
];

/* Colour + light motion (Huzaif 2026-12-17: "color koro, animation
   deo halka") — purple/orange with soft category tints, gentle
   fade-up stagger, hover lift. Scoped to the USA page only. */
const USA_STYLE = `
@keyframes usaFadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes usaFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes usaShine{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
.usa-in{animation:usaFadeUp .6s cubic-bezier(.22,1,.36,1) both}
.usa-card{transition:transform .45s cubic-bezier(.22,1,.36,1),box-shadow .45s ease,border-color .45s ease}
.usa-glass{background:rgba(255,255,255,.72);backdrop-filter:blur(20px) saturate(1.6);-webkit-backdrop-filter:blur(20px) saturate(1.6);border:1px solid rgba(33,17,51,.06);box-shadow:0 8px 32px rgba(33,17,51,.06)}
.usa-card img{transition:transform .7s cubic-bezier(.22,1,.36,1)}
@media(hover:hover){.usa-card:hover{transform:translateY(-5px);box-shadow:0 18px 44px -18px rgba(33,17,51,.18)}.usa-card:hover img{transform:scale(1.05)}}
.usa-card:active{transform:scale(.98)}
.usa-cat{transition:transform .45s cubic-bezier(.22,1,.36,1),box-shadow .45s ease}
.usa-cat img{transition:transform .7s cubic-bezier(.22,1,.36,1)}
@media(hover:hover){.usa-cat:hover{transform:translateY(-4px);box-shadow:0 16px 40px -18px rgba(33,17,51,.16)}.usa-cat:hover img{transform:scale(1.06)}}
.usa-cat:active{transform:scale(.97)}
.usa-float{animation:usaFloat 4.5s ease-in-out infinite}
.usa-topbar{background:linear-gradient(90deg,#0b3436,#0b3436,#087f72,#0b3436,#0b3436);background-size:220% 100%;animation:usaShine 9s ease-in-out infinite}
.usa-view{transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s ease,filter .35s ease}
.usa-view:hover{filter:brightness(1.12);box-shadow:0 10px 22px -8px rgba(91,33,182,.5)}
.usa-view .usa-arrow{transition:transform .35s cubic-bezier(.22,1,.36,1)}
.usa-view:hover .usa-arrow{transform:translateX(3px)}
@keyframes usaPulse{0%,100%{box-shadow:0 0 0 3px rgba(249,99,2,.95),0 18px 44px -18px rgba(33,17,51,.28)}50%{box-shadow:0 0 0 8px rgba(249,99,2,.30),0 18px 44px -18px rgba(33,17,51,.28)}}
.usa-highlight{animation:usaPulse 1.1s ease-in-out 4;border-color:rgba(249,99,2,.95)!important;scroll-margin-top:110px}
@media(prefers-reduced-motion:reduce){.usa-in,.usa-float,.usa-topbar,.usa-highlight{animation:none}.usa-highlight{box-shadow:0 0 0 3px rgba(249,99,2,.95)}.usa-card,.usa-cat,.usa-card img,.usa-cat img,.usa-view,.usa-view .usa-arrow{transition:none}.usa-card:hover,.usa-cat:hover,.usa-card:active,.usa-cat:active{transform:none}.usa-card:hover img,.usa-cat:hover img{transform:none}}
`;
const CARD_TINTS = ['bg-[#f4f7f7]','bg-[#fef8f2]','bg-[#eef4f3]','bg-[#fdeeda]','bg-[#d9e3df]','bg-[#fef8f2]'];
/* Gemini advice (Huzaif 2026-12-17): gift/offer grouping, badges,
   clear CTA, disclosure at top, jump links. Existing products only —
   no invented price, discount or budget amount. */
const badgeFor=(x:UsaProduct,i:number)=>{
  const c=(x.category+' '+x.name).toLowerCase();
  if(x.section==='aliexpress') return 'Budget Gem';
  if(c.includes('gift')) return 'Gift Idea';
  if(c.includes('beauty')) return 'Self-Care Pick';
  if(c.includes('kitchen')) return 'Practical Pick';
  if(c.includes('home')) return 'Home Upgrade';
  if(i===0) return 'Top Pick';
  return 'Cozy Pick';
};
const ctaFor=(x:UsaProduct)=> x.section==='aliexpress' ? 'Check Current Price on AliExpress' : x.section==='etsy' ? 'Check Current Price on Etsy' : 'Check Current Price on Amazon';
/* Huzaif 2026-12-17: short one-line medium button, same on every card
   (gift card button was too big/thin, wrapping to 3 lines). */
const CTA_BTN='usa-view mx-auto mt-2.5 flex h-9 w-[88%] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#087f72] px-3 text-[12px] font-semibold leading-none tracking-wide text-white shadow-[0_6px_18px_-6px_rgba(91,33,182,.45)] outline-none [-webkit-tap-highlight-color:transparent] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087f72]/50 active:shadow-[0_2px_6px_rgba(91,33,182,.2)] sm:h-10 sm:text-[13px]';
const giftGroup=(x:UsaProduct)=>{
  const c=(x.category+' '+x.name).toLowerCase();
  if(x.section==='aliexpress') return 'Budget Finds';
  if(/gift|beauty|hoodie|slipper|fashion|women/.test(c)) return 'For Her';
  return 'Cozy & Home';
};

/* Direct product link (Huzaif 2026-12-18): a Pinterest pin for ONE
   product links to /usa/p/<slug> (also /usa?product=<slug>), so the
   customer lands on that exact product — page auto-scrolls to its
   card and highlights it orange, instead of hunting through the page.
   Slug = product name slugified, same rule in Admin (copy button)
   and on the server (title/OG + sitemap). Partial slug also matches
   (e.g. ?product=hoodie), and the numeric id works too. */
const slugifyUsa=(s:string)=>s.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const usaTargetFromUrl=()=>{
  try{
    const u=new URL(window.location.href);
    const m=u.pathname.match(/^\/(?:usa|amazon-finds)\/p\/([^/]+)/);
    const raw=m?decodeURIComponent(m[1]):(u.searchParams.get('product')||u.searchParams.get('p')||'');
    return slugifyUsa(raw);
  }catch{ return ''; }
};
const findUsaProduct=(list:UsaProduct[],target:string)=>{
  if(!target) return undefined;
  return list.find(x=>slugifyUsa(x.name)===target)
    || list.find(x=>x.id!=null && String(x.id)===target)
    || list.find(x=>slugifyUsa(x.name).includes(target))
    || list.find(x=>slugifyUsa(x.name).length>3 && target.includes(slugifyUsa(x.name)));
};

/* Banner carousel right under the search bar — same pattern as the BD
   RibhLife homepage banner carousel: auto-slide, dots, arrows. The
   "Upgrade your Everyday" hero is the FIRST banner, not a separate
   section (Huzaif 2026-12-17). Then Amazon/AliExpress/Etsy/general. */
function BannerCarousel({ etsyLive, heroImg1, heroImg2, heroAlt1, heroAlt2, dbBanners }: { etsyLive: boolean; heroImg1: string; heroImg2: string; heroAlt1: string; heroAlt2: string; dbBanners?: UsaBanner[] }) {
  const fallbackSlides = [
    { line1: 'Find it here.', line2: 'Buy it on Amazon.', img: '/amazon-finds-img/kitchen.webp', banner: '/amazon-finds-img/banner-amazon.webp', alt: 'Kitchen finds', href: '#top-picks', bg: 'bg-[linear-gradient(115deg,#0b3436,#0b3436_55%,#087f72)]', accent: 'text-[#fbd8b4]' },
    { line1: 'Find it here.', line2: 'Buy it on AliExpress.', img: '/amazon-finds-img/kitchen.webp', banner: '/amazon-finds-img/banner-aliexpress.webp', alt: 'Budget kitchen finds', href: '#aliexpress', bg: 'bg-[linear-gradient(115deg,#0b3436,#0b3436_60%,#087f72)]', accent: 'text-[#d9e3df]' },
    { line1: 'Handmade finds.', line2: etsyLive ? 'Buy it on Etsy.' : 'Coming soon on Etsy.', img: '/amazon-finds-img/beauty-gift.webp', banner: '/amazon-finds-img/banner-gifts.webp', alt: 'Handmade and gift finds', href: '#etsy', bg: 'bg-[linear-gradient(115deg,#0b3436,#0b3436_55%,#087f72)]', accent: 'text-[#d9e3df]' },
    { line1: 'New finds every week.', line2: 'Shop smarter, USA.', img: '/amazon-finds-img/home.webp', banner: '/amazon-finds-img/banner-new.webp', alt: 'Home finds', href: '#top-picks', bg: 'bg-[linear-gradient(115deg,#0b3436,#087f72_55%,#087f72)]', accent: 'text-[#d9e3df]' },
  ];
  /* Owner banners from Admin -> USA Affiliate replace the built-in
     slides (hero stays first); none added yet = current banners. */
  const slides = dbBanners && dbBanners.length ? dbBanners.map((b, i) => ({
    line1: b.title, line2: b.subtitle || '', img: b.image_url || '/amazon-finds-img/home.webp',
    alt: b.title, href: b.link_url || '#top-picks', banner: undefined as string | undefined,
    bg: fallbackSlides[i % fallbackSlides.length].bg, accent: fallbackSlides[i % fallbackSlides.length].accent
  })) : fallbackSlides;
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIdx(i => (i + 1) % (slides.length + 1)), 4500);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  useEffect(() => { if (idx > slides.length) setIdx(0); }, [slides.length, idx]);
  let touchX = 0;
  return (
    <section className="usa-in relative mt-5 overflow-hidden rounded-[32px] bg-[#0b3436] text-white shadow-[0_24px_60px_-28px_rgba(33,17,51,.35)]" aria-roledescription="carousel" aria-label="Ribhly banners"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={e => { touchX = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 40) setIdx(i => (i + (dx < 0 ? 1 : slides.length)) % (slides.length + 1)); setPaused(false); }}>
      {/* Banner images are 1600x640 = 2.5:1, so the carousel keeps the
          exact 5/2 ratio on every screen too — a taller mobile ratio
          (2/1) made object-cover crop the left/right text off
          (Huzaif 2026-12-18: "Purota ase nai"). object-contain below
          is the safety net for owner banners of any other ratio:
          whole banner always visible, text never cut. */}
      <div className="flex aspect-[5/2] transition-transform duration-700 ease-out" style={{ transform: `translateX(-${idx * 100}%)` }}>
        {/* First banner: designed professional brand banner (Huzaif) */}
        <a href="#top-picks" className="relative block h-full w-full shrink-0 overflow-hidden" aria-label="Discover Better Finds. Shop Smarter, Every Day.">
          <h1 className="sr-only">Discover Better Finds. Shop Smarter, Every Day.</h1>
          <img src="/amazon-finds-img/banner-hero.webp" alt="Ribhly — Discover Better Finds" className="h-full w-full object-contain" loading="eager" />
        </a>
        {slides.map((sl, i) => (
          <a key={i + sl.line1 + sl.line2} href={sl.href} {...(/^https:\/\//.test(sl.href) ? { target: '_blank', rel: 'nofollow sponsored noopener noreferrer' } : {})} className={`relative flex h-full w-full shrink-0 items-center gap-3 overflow-hidden p-4 pb-6 sm:gap-4 sm:p-8 sm:pb-12 ${sl.bg}`} aria-label={`${sl.line1} ${sl.line2}`}>
            {sl.banner ? <img src={sl.banner} alt={sl.alt} className="absolute inset-0 h-full w-full object-contain" loading="lazy" /> : null}
            <span aria-hidden="true" className="usa-float pointer-events-none absolute -left-8 -top-10 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
            {!sl.banner && <h2 className="relative flex-1 text-[19px] font-semibold leading-tight tracking-[-0.02em] drop-shadow sm:text-4xl">{sl.line1}<br/><span className={sl.accent}>{sl.line2}</span></h2>}
            {!sl.banner && <img src={sl.img} alt={sl.alt} className="relative h-full w-[38%] shrink-0 rounded-2xl object-cover shadow-[0_16px_32px_-16px_rgba(33,17,51,.55)] ring-1 ring-white/30" loading="lazy" />}
          </a>
        ))}
      </div>
      <button onClick={() => setIdx((idx + slides.length) % (slides.length + 1))} aria-label="Previous banner"
        className="absolute left-2 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/25 p-2 text-white backdrop-blur transition hover:bg-black/40 sm:block"><ChevronLeft size={16} /></button>
      <button onClick={() => setIdx((idx + 1) % (slides.length + 1))} aria-label="Next banner"
        className="absolute right-2 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-black/25 p-2 text-white backdrop-blur transition hover:bg-black/40 sm:block"><ChevronRight size={16} /></button>
      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
        {Array.from({ length: slides.length + 1 }).map((_, i) => (
          <button key={i} onClick={() => setIdx(i)} aria-label={`Banner ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${i === idx ? `w-6 ${idx === 0 ? 'bg-[#0b3436]' : 'bg-white'}` : `w-1.5 ${idx === 0 ? 'bg-[#0b3436]/30' : 'bg-white/50'}`}`} />
        ))}
      </div>
    </section>
  );
}

export default function AmazonFinds() {
  const goBd = () => { try { localStorage.setItem('ribhlife_region', 'bd'); } catch {} };
  const [dbProducts, setDbProducts] = useState<UsaProduct[] | null>(null);
  const [dbBanners, setDbBanners] = useState<UsaBanner[]>([]);
  const [usaSettings, setUsaSettings] = useState<UsaSettings>({});
  useEffect(() => {
    fetch('/api/usa/products').then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return;
        if (Array.isArray(d.products) && d.products.length) setDbProducts(d.products);
        if (Array.isArray(d.banners)) setDbBanners(d.banners);
        if (d.settings) setUsaSettings(d.settings);
      })
      .catch(() => { /* keep hardcoded fallback */ });
  }, []);
  const all = dbProducts || FALLBACK;
  const amazon = all.filter(x => x.section === 'amazon');
  const aliexpress = all.filter(x => x.section === 'aliexpress');
  const etsy = all.filter(x => x.section === 'etsy');
  const [platform,setPlatform]=useState<'all'|'amazon'|'aliexpress'|'etsy'>('all');
  const show=(x:string)=>platform==='all'||platform===x;
  /* Direct-link target: highlight + scroll to that product's card.
     Runs on first paint (fallback list) and again when the live DB
     list arrives, so the customer always ends up on the product. */
  const [target]=useState(usaTargetFromUrl);
  const targetProduct=findUsaProduct(all,target);
  const targetSlug=targetProduct?slugifyUsa(targetProduct.name):'';
  const hl=(x:UsaProduct)=>!!targetSlug && slugifyUsa(x.name)===targetSlug;
  useEffect(()=>{
    if(!targetSlug) return;
    setPlatform('all');
    document.title=targetProduct?`${targetProduct.name} | Ribhly`:'Ribhly — Amazon, AliExpress & Etsy finds';
    const scroll=()=>{
      const el=document.querySelector(`[data-usa-main="${targetSlug}"]`)||document.querySelector(`[data-usa-product="${targetSlug}"]`);
      el?.scrollIntoView({behavior:'smooth',block:'center'});
    };
    const timers=[350,1000,1800].map(ms=>setTimeout(scroll,ms));
    return ()=>timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[targetSlug,dbProducts]);
  return (
    <div className="overflow-x-hidden bg-[#eef4f3] text-[#0b3436] antialiased" style={{fontFamily:"-apple-system,BlinkMacSystemFont,'SF Pro Display','SF Pro Text',Inter,'Helvetica Neue',Arial,sans-serif"}}>
      <style>{USA_STYLE}</style>
      {/* USA storefront chrome — standalone, no BD shop nav/products.
          BD visitors switch back explicitly; choice is remembered. */}
      <div className="bg-[#0b3436] px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-[.18em] text-[#fdeeda]">
        {(usaSettings.announcement || 'Ribhly Picks · USA').replace(/RibhLife/g,'Ribhly')}
      </div>
      <header className="sticky top-0 z-40 border-b border-[#d9e3df] bg-white/70 shadow-[0_8px_32px_rgba(33,17,51,.05)] backdrop-blur-xl backdrop-saturate-150">
        <div className="container-app flex h-[56px] items-center gap-1.5 sm:h-[62px] sm:gap-3">
          <a href="/usa" aria-label="Ribhly home" className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
            <span className="text-[24px] font-extrabold leading-none tracking-[-0.03em] text-[#0b3436] sm:text-[30px]">Ribh<span className="text-[#087f72]">ly</span></span>
          </a>
          <nav aria-label="USA finds" className="ml-auto flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-[#f4f7f7] p-1 text-[11px] font-semibold min-[430px]:text-[12px] sm:text-[13px]">
            <a href="/usa/blog" className="rounded-full px-2.5 py-1.5 text-[#087f72] transition sm:px-3.5">Blog</a>
            <button onClick={()=>setPlatform(platform==='amazon'?'all':'amazon')} className={`${platform==='amazon'?'bg-white text-[#0b3436] shadow-[0_2px_10px_rgba(33,17,51,.10)]':'text-[#52666a]'} rounded-full px-2.5 py-1.5 transition sm:px-3.5`}>Amazon</button>
            <button onClick={()=>setPlatform(platform==='aliexpress'?'all':'aliexpress')} className={`${platform==='aliexpress'?'bg-white text-[#0b3436] shadow-[0_2px_10px_rgba(33,17,51,.10)]':'text-[#52666a]'} rounded-full px-2.5 py-1.5 transition sm:px-3.5`}>AliExpress</button>
            <button onClick={()=>setPlatform(platform==='etsy'?'all':'etsy')} className={`${platform==='etsy'?'bg-white text-[#0b3436] shadow-[0_2px_10px_rgba(33,17,51,.10)]':'text-[#52666a]'} rounded-full px-2.5 py-1.5 transition sm:px-3.5`}>Etsy</button>
          </nav>
        </div>
      </header>

      <div className="container-app">
        <p className="usa-in usa-glass mt-4 rounded-[20px] px-4 py-3 text-center text-[11.5px] font-semibold leading-relaxed text-[#52666a]">Reader-supported: As an Amazon Associate I earn from qualifying purchases. Ribhly may also earn commissions from AliExpress links, at no extra cost to you. #ad</p>
        <nav aria-label="Jump to sections" className="usa-in mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[['#gifts','Gift Ideas'],['#top-picks','Top Picks'],['#aliexpress','Budget Finds'],['#etsy','Handmade']].map(([href,label])=>(
            <a key={href} href={href} className="usa-glass shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold text-[#0b3436] transition hover:text-[#087f72]">{label}</a>
          ))}
        </nav>
        <label className="usa-in usa-glass mt-2 flex items-center gap-3 rounded-full px-5 py-3.5 transition focus-within:ring-4 focus-within:ring-[#0b3436]/10">
          <input aria-label="Search finds" placeholder="Search home, kitchen, fashion finds" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#52666a]" />
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0b3436] text-[16px] font-semibold leading-none text-white">Q</span>
        </label>

        {/* Banner carousel right under the search bar; hero is banner 1 */}
        <BannerCarousel dbBanners={dbBanners} etsyLive={etsy.length > 0}
          heroImg1={amazon[0]?.image_url || '/amazon-finds-img/hoodie.webp'} heroAlt1={amazon[0]?.name || 'Yeokou sherpa hoodie'}
          heroImg2={amazon[1]?.image_url || '/amazon-finds-img/slippers.webp'} heroAlt2={amazon[1]?.name || 'EverFoams slippers'} />

        <div className="mt-5 grid grid-cols-4 gap-2 text-center text-[11px] font-bold text-[#52666a]">
          {[[Check,'Curated picks','text-[#0b3436]'],[ExternalLink,'Amazon links','text-[#087f72]'],[Heart,'Loved finds','text-[#087f72]'],[Sparkles,'New weekly','text-[#087f72]']].map(([Icon,label,tone]:any,i:number)=>(
            <div key={label} className="usa-in" style={{animationDelay:`${i*90}ms`}}><span className={`usa-float usa-glass mx-auto grid h-11 w-11 place-items-center rounded-full ${tone}`} style={{animationDelay:`${i*0.7}s`}}><Icon size={18} /></span><p className="mt-1.5">{label}</p></div>
          ))}
        </div>

        <div className="usa-in mt-10 flex items-end justify-between"><h2 className="text-3xl font-semibold tracking-[-0.025em]">Shop by <span className="bg-gradient-to-r from-[#0b3436] to-[#087f72] bg-clip-text text-transparent">Category</span></h2><a href="#top-picks" className="text-[13px] font-extrabold text-[#087f72]">See all →</a></div>
        {/* Category icons like other professional brands (Huzaif 2026-12-17):
            one consistent 3D brand-style icon set — same purple/orange palette,
            same cream background, same size/angle in every tile
            (Kitchen kettle, Home lamp+plant, Beauty lipstick+brush,
            Fashion folded hoodie). White rounded tile, label below.
            Admin category image override still wins when the owner sets one. */}
        <div className="mt-3 grid grid-cols-4 gap-2.5 sm:gap-4">
          {[['Kitchen','/amazon-finds-img/icon-kitchen.webp'],['Home','/amazon-finds-img/icon-home.webp'],['Beauty','/amazon-finds-img/icon-beauty.webp'],['Fashion','/amazon-finds-img/icon-fashion.webp']].map(([label,img],i)=>{ const catImg = usaSettings.category_images?.[label] || img; return (
            <a key={label} href="#top-picks" className="usa-cat usa-in rounded-[22px] bg-white p-1.5 pb-2.5 text-center shadow-[0_10px_30px_-10px_rgba(33,17,51,.14)] ring-1 ring-[#d9e3df] sm:rounded-[26px] sm:p-2 sm:pb-3" style={{animationDelay:`${i*90}ms`}}>
              <span className="block aspect-square w-full overflow-hidden rounded-[16px] sm:rounded-[20px]"><img src={catImg} alt={label} className="h-full w-full object-cover" loading="lazy" /></span>
              <p className="pt-2 text-[13px] font-bold tracking-[-0.01em] text-[#0b3436] sm:text-sm">{label}</p>
            </a>
          ); })}
        </div>


        {/* Gift / Offer section — grouped by recipient & budget style,
            existing products only, no fake price/discount */}
        <section id="gifts" className="mt-12 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#087f72]">Offers &amp; Gifts</p>
          {usaSettings.gifts_title
            ? <h2 className="mt-1 text-3xl font-semibold tracking-[-0.025em]">{usaSettings.gifts_title.replace(/RibhLife/g,'Ribhly')}</h2>
            : <h2 className="mt-1 text-3xl font-semibold tracking-[-0.025em]">Curated Gifts <span className="bg-gradient-to-r from-[#0b3436] to-[#087f72] bg-clip-text text-transparent">People Actually Use</span></h2>}
          <p className="mt-1 text-[12.5px] font-semibold text-[#52666a]">Grouped for easy choosing — check the current price on the store page before you buy.</p>
          {['For Her','Cozy & Home','Budget Finds'].map(group=>{
            const items=all.filter(x=>giftGroup(x)===group && (platform==='all'||platform===x.section));
            if(!items.length) return null;
            return (
            <div key={group} className="mt-5">
              <h3 className="flex items-center gap-2 text-[15px] font-extrabold"><Gift size={16} className="text-[#087f72]" />{group}</h3>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
                {items.map((x,i)=>(
                <article key={'gift-'+x.href+x.name} data-usa-product={slugifyUsa(x.name)} className={`usa-card usa-in flex h-full flex-col rounded-[28px] border border-[#d9e3df] bg-white p-2.5 shadow-[0_10px_36px_rgba(33,17,51,.06)] sm:p-4 ${hl(x)?'usa-highlight':''}`} style={{animationDelay:`${(i%6)*80}ms`}}>
                  <span className="relative block overflow-hidden rounded-[20px] bg-[#fef8f2]">
                    <img src={x.image_url} alt={x.name} className="aspect-square w-full object-contain" loading="lazy" />
                    <span className={`absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 backdrop-blur-md text-[8.5px] font-extrabold uppercase tracking-wide text-white shadow sm:text-[10px] ${hl(x)?'bg-[#087f72]':'bg-black/55'}`}>{hl(x)?'You selected this':badgeFor(x,i)}</span>
                  </span>
                  <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-[#087f72] sm:text-[10.5px]">{x.category}</p>
                  <h4 className="mt-0.5 line-clamp-2 min-h-[38px] text-[13px] font-semibold leading-snug tracking-[-0.01em] sm:text-[16px]">{x.name}</h4>
                  <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" aria-label={`${ctaFor(x)}: ${x.name}`} className={CTA_BTN}>Check Price <span aria-hidden="true" className="usa-arrow shrink-0">→</span></a>
                  <p className="mt-1.5 text-center text-[9px] font-semibold text-[#6b7f83] sm:text-[10.5px]">Paid link · price checked on {x.section==='aliexpress'?'AliExpress':x.section==='etsy'?'Etsy':'Amazon'}</p>
                </article>
                ))}
              </div>
            </div>);
          })}
        </section>

        {show('amazon') && (<>{/* Top Picks grid — exact sample: 3 columns, big picture, short title, View pill */}
        <div id="top-picks" className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 scroll-mt-24 sm:gap-4">
          {amazon.map((x,i)=>(
            <article key={x.href+x.name} data-usa-main={slugifyUsa(x.name)} data-usa-product={slugifyUsa(x.name)} className={`usa-card usa-in flex h-full flex-col rounded-[28px] border border-[#d9e3df] bg-white p-2.5 shadow-[0_10px_36px_rgba(33,17,51,.06)] sm:p-4 ${hl(x)?'usa-highlight':''}`} style={{animationDelay:`${(i%6)*80}ms`}}>
              <span className={`relative block overflow-hidden rounded-[20px] ${CARD_TINTS[i%CARD_TINTS.length]}`}><img src={x.image_url} alt={x.name} className="aspect-square w-full object-contain" loading="lazy" />{hl(x)&&<span className="absolute left-1.5 top-1.5 rounded-full bg-[#087f72] px-2 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wide text-white shadow sm:text-[10px]">You selected this</span>}</span>
              <h3 className="mt-2 line-clamp-2 min-h-[38px] text-[13px] font-semibold leading-snug tracking-[-0.01em] sm:text-[16px]">{x.name}</h3>
              <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className={CTA_BTN}>Check Price <span aria-hidden="true" className="usa-arrow">→</span></a>
            </article>
          ))}
        </div></>)}

        {/* USA affiliate programs — only programs with real links are
            shoppable; Etsy is pending approval, shown honestly. */}
        {show('aliexpress') && <section id="aliexpress" className="mt-12 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#065f56]">Budget finds</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">AliExpress <span className="bg-gradient-to-r from-[#0b3436] to-[#087f72] bg-clip-text text-transparent">Finds</span></h2>
          <p className="mt-1 text-[12px] font-semibold text-[#52666a]">Affiliate links — Ribhly may earn a commission from qualifying purchases. #ad</p>
          <div className={aliexpress.length===1 ? "mx-auto mt-4 grid max-w-[240px] grid-cols-1 sm:max-w-[280px]" : "mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4"}>
            {aliexpress.map((x,i)=>(
            <article key={x.href+x.name} data-usa-main={slugifyUsa(x.name)} data-usa-product={slugifyUsa(x.name)} className={`usa-card usa-in flex h-full flex-col overflow-hidden rounded-[28px] border border-[#d9e3df] bg-white p-2.5 shadow-[0_10px_36px_rgba(33,17,51,.06)] sm:p-4 ${hl(x)?'usa-highlight':''}`} style={{animationDelay:`${(i%6)*80}ms`}}>
              <div className="relative overflow-hidden">
                <span className="block overflow-hidden rounded-[20px] bg-[#fef8f2]"><img src={x.image_url} alt={x.name} className="aspect-square w-full object-contain" loading="lazy" /></span>
                <span className="absolute left-1 top-1 rounded-full bg-black/55 px-1.5 py-0.5 backdrop-blur-md text-[8px] font-extrabold uppercase tracking-wide text-white shadow sm:left-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">AliExpress</span>{hl(x)&&<span className="absolute right-1 top-1 rounded-full bg-[#087f72] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-white shadow sm:right-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">You selected this</span>}
              </div>
              <div>
                <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-[#087f72] sm:text-[10.5px]">{x.category}</p>
                <h3 className="mt-1 line-clamp-2 min-h-[38px] text-[13px] font-semibold leading-snug tracking-[-0.01em] sm:text-[16px]">{x.name}</h3>
                {x.description && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#52666a] sm:text-[12.5px]">{x.description}</p>}
                <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className={CTA_BTN}>
                  Check Price <span aria-hidden="true" className="usa-arrow">→</span>
                </a>
                <p className="mt-1.5 text-[9px] font-semibold leading-tight text-[#6b7f83] sm:text-[10.5px]">Paid link · price checked on AliExpress</p>
              </div>
            </article>
            ))}
          </div>
        </section>}

        {show('etsy') && (etsy.length ? (
        <section id="etsy" className="mt-12 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#087f72]">Handmade &amp; gifts</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">Etsy <span className="bg-gradient-to-r from-[#0b3436] to-[#087f72] bg-clip-text text-transparent">Finds</span></h2>
          <p className="mt-1 text-[12px] font-semibold text-[#52666a]">Affiliate links — Ribhly may earn a commission from qualifying purchases. #ad</p>
          <div className={etsy.length===1 ? "mx-auto mt-4 grid max-w-[240px] grid-cols-1 sm:max-w-[280px]" : "mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4"}>
            {etsy.map((x,i)=>(
            <article key={x.href+x.name} data-usa-main={slugifyUsa(x.name)} data-usa-product={slugifyUsa(x.name)} className={`usa-card usa-in flex h-full flex-col overflow-hidden rounded-[28px] border border-[#d9e3df] bg-white p-2.5 shadow-[0_10px_36px_rgba(33,17,51,.06)] sm:p-4 ${hl(x)?'usa-highlight':''}`} style={{animationDelay:`${(i%6)*80}ms`}}>
              <div className="relative overflow-hidden">
                <span className="block overflow-hidden rounded-[20px] bg-[#f4f7f7]"><img src={x.image_url} alt={x.name} className="aspect-square w-full object-contain" loading="lazy" /></span>
                <span className="absolute left-1 top-1 rounded-full bg-black/55 px-1.5 py-0.5 backdrop-blur-md text-[8px] font-extrabold uppercase tracking-wide text-white shadow sm:left-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">Etsy</span>{hl(x)&&<span className="absolute right-1 top-1 rounded-full bg-[#087f72] px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-white shadow sm:right-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">You selected this</span>}
              </div>
              <div>
                <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-[#087f72] sm:text-[10.5px]">{x.category}</p>
                <h3 className="mt-1 min-h-[38px] text-[13px] font-semibold leading-snug tracking-[-0.01em] sm:text-[16px]">{x.name}</h3>
                {x.description && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#52666a] sm:text-[12.5px]">{x.description}</p>}
                <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className={CTA_BTN}>
                  Check Price <span aria-hidden="true" className="usa-arrow">→</span>
                </a>
                <p className="mt-1.5 text-[9px] font-semibold leading-tight text-[#6b7f83] sm:text-[10.5px]">Paid link · price checked on Etsy</p>
              </div>
            </article>
            ))}
          </div>
        </section>
        ) : (
        <section id="etsy" className="usa-in usa-glass mt-12 scroll-mt-24 rounded-[28px] p-6 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-[#087f72]">Coming soon</p>
          <h2 className="mt-1 text-xl font-extrabold">Etsy Finds</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[#52666a]">Handmade and gift picks from Etsy are on the way — our affiliate application is pending approval. No links until it is approved.</p>
        </section>
        ))}

        <p className="mt-5 text-[11.5px] leading-relaxed text-[#52666a]">
          Prices and availability on Amazon can change at any time — always check the Amazon page before you buy. Ribhly may earn a commission from qualifying purchases made through links on this page, at no extra cost to you. #ad #CommissionsEarned
        </p>
      </div>

      <footer className="mt-16 rounded-t-[32px] bg-[linear-gradient(135deg,#0b3436,#0b3436_60%,#0b3436)] px-4 py-10 text-white">
        <div className="container-app">
          <p className="flex items-center gap-2">
            <span className="text-[28px] font-extrabold leading-none tracking-[-0.03em] text-white">Ribh<span className="text-[#f4c542]">ly</span></span>
          </p>
          <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-white/70">
            Curated affiliate finds for shoppers in the USA. As an Amazon Associate I earn from qualifying purchases. Ribhly may also earn commissions from AliExpress links on this page, at no extra cost to you.
          </p>
          <nav aria-label="USA footer" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] font-bold">
            <a href="#top-picks" className="hover:text-[#f4c542]">Amazon Finds</a>
            <a href="#aliexpress" className="hover:text-[#f4c542]">AliExpress Finds</a>
            <a href="#etsy" className="hover:text-[#f4c542]">Etsy Finds</a>
            <a href="/" onClick={goBd} className="text-[11px] text-white/50 hover:text-[#f4c542]">Bangladesh Shop</a>
            <a href="mailto:ribhlife@gmail.com" className="hover:text-[#f4c542]">ribhlife@gmail.com</a>
          </nav>
          <p className="mt-4 text-[11px] text-white/50">© Ribhly · USA affiliate storefront · #ad</p>
        </div>
      </footer>
    </div>
  );
}
