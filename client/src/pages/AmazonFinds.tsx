import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, BadgeCheck, Check, ChefHat, ExternalLink, Gift, Heart, Home, Leaf, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';

/* Reference: Pinterest design-4 tall green storefront — light hero with
   copy + visual, category icon row, Top Picks grid, promo tiles, trust
   strip, dark-green closing band. Adapted to RibhLife green/gold.
   No invented/copied Amazon price, rating, review or product photo. */

const AFFILIATE = 'https://a.co/d/01hBabPV';
/* Products come from Admin -> USA Affiliate (owner-managed, click-tracked
   via /go/usa/:id). These hardcoded picks are only the fallback if the
   API is unreachable or returns nothing, so the page never goes blank. */
type UsaProduct = { id?: number; name: string; category: string; section: string; image_url: string; description: string; href: string };
const FALLBACK: UsaProduct[] = [
  { name: 'Yeokou Sherpa Hoodie', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/hoodie.webp', description: '', href: 'https://link.amazon/B06ISNFNp' },
  { name: 'EverFoams Slippers', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/slippers.webp', description: '', href: 'https://link.amazon/B03kcuKXj' },
  { name: 'Kitchen Gadget Find', category: 'Kitchen Gadgets', section: 'amazon', image_url: '/amazon-finds-img/kitchen.webp', description: '', href: AFFILIATE },
  { name: 'Home Find Pick', category: 'Home Finds', section: 'amazon', image_url: '/amazon-finds-img/home.webp', description: '', href: 'https://link.amazon/B06MEPZ2Z' },
  { name: 'Beauty Find Pick', category: 'Beauty Finds', section: 'amazon', image_url: '/amazon-finds-img/beauty.webp', description: '', href: 'https://link.amazon/B07qVffnO' },
  { name: 'Gift Pick for Her', category: 'Gifts for Her', section: 'amazon', image_url: '/amazon-finds-img/gift.webp', description: '', href: 'https://link.amazon/B06To3ph1' },
  { name: 'Kitchen Organizer Cabinet Storage Box Wall Mounted Hanging Basket', category: 'Kitchen Organization', section: 'aliexpress', image_url: '/amazon-finds-img/kitchen.webp', description: 'Hang it inside a cabinet door to keep small kitchen items tidy and easy to reach.', href: 'https://s.click.aliexpress.com/e/_c4TpnDJF' },
];
const PICKS = [
  { rank: 2, icon: Heart, category: 'Fashion Finds', title: 'Yeokou Women Zip Up Hoodie Sherpa Lined Fleece Jacket Thermal Sweatshirt', text: 'Soft sherpa lining for warmth, a kangaroo pocket for cold hands, and a drawstring hood that fits snugly — an easy layer for fall and winter days.', href: 'https://link.amazon/B06ISNFNp', img: '/amazon-finds-img/hoodie.webp', tone: 'bg-[#f3ead9]' },
  { rank: 3, icon: Heart, category: 'Fashion Finds', title: "EverFoams Women's Soft Curly Slippers Memory Foam Lightweight House Shoes", text: 'Memory foam insole for all-day comfort, a durable non-slip sole, and warm polar fleece lining — cozy house slippers for relaxing at home.', href: 'https://link.amazon/B03kcuKXj', img: '/amazon-finds-img/slippers.webp', tone: 'bg-[#f3ead9]' },
  { rank: 4, icon: Home, category: 'Home Finds', title: 'Home Find Pick', text: 'A useful home find for calmer, tidier everyday routines.', href: 'https://link.amazon/B06MEPZ2Z', img: '/amazon-finds-img/home.webp', tone: 'bg-[#f3ead9]' },
  { rank: 5, icon: Sparkles, category: 'Beauty Finds', title: 'Beauty Find Pick', text: 'A simple beauty essential to keep your routine easy.', href: 'https://link.amazon/B07qVffnO', img: '/amazon-finds-img/beauty.webp', tone: 'bg-[#f7e8ee]' },
  { rank: 6, icon: Gift, category: 'Gifts for Her', title: 'Gift Pick for Her', text: 'A thoughtful gift idea she can actually use every day.', href: 'https://link.amazon/B06To3ph1', img: '/amazon-finds-img/gift.webp', tone: 'bg-[#e3edf5]' },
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
  { icon: ChefHat, title: 'Small Kitchen, Big Help', text: 'Practical picks that earn their counter space.', tone: 'bg-[#e7efe4]' },
  { icon: Home, title: 'Make Your Space Better', text: 'Simple home finds for calmer everyday routines.', tone: 'bg-[#f3ead9]' },
  { icon: Gift, title: 'Gifts She Will Use', text: 'Thoughtful ideas, rounded up in one place.', tone: 'bg-[#e3edf5]' },
];

/* Banner carousel right under the search bar — same pattern as the BD
   RibhLife homepage banner carousel: auto-slide, dots, arrows. The
   "Upgrade your Everyday" hero is the FIRST banner, not a separate
   section (Huzaif 2026-12-17). Then Amazon/AliExpress/Etsy/general. */
function BannerCarousel({ etsyLive, heroImg1, heroImg2, heroAlt1, heroAlt2 }: { etsyLive: boolean; heroImg1: string; heroImg2: string; heroAlt1: string; heroAlt2: string }) {
  const slides = [
    { line1: 'Find it here.', line2: 'Buy it on Amazon.', img: '/amazon-finds-img/kitchen.webp', alt: 'Kitchen finds', href: '#top-picks' },
    { line1: 'Find it here.', line2: 'Buy it on AliExpress.', img: '/amazon-finds-img/kitchen.webp', alt: 'Budget kitchen finds', href: '#aliexpress' },
    { line1: 'Handmade finds.', line2: etsyLive ? 'Buy it on Etsy.' : 'Coming soon on Etsy.', img: '/amazon-finds-img/beauty-gift.webp', alt: 'Handmade and gift finds', href: '#etsy' },
    { line1: 'New finds every week.', line2: 'Shop smarter, USA.', img: '/amazon-finds-img/home.webp', alt: 'Home finds', href: '#top-picks' },
  ];
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIdx(i => (i + 1) % (slides.length + 1)), 4500);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  let touchX = 0;
  return (
    <section className="relative mt-5 overflow-hidden rounded-[28px] bg-forest-950 text-white" aria-roledescription="carousel" aria-label="RibhLife USA banners"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={e => { touchX = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 40) setIdx(i => (i + (dx < 0 ? 1 : slides.length)) % (slides.length + 1)); setPaused(false); }}>
      {/* Exact BD homepage banner size: wide 2.5:1 ratio on every screen
          (Huzaif 2026-12-17) — compact, not a tall hero. */}
      <div className="flex aspect-[2/1] sm:aspect-[5/2] transition-transform duration-700 ease-out" style={{ transform: `translateX(-${idx * 100}%)` }}>
        {/* First banner: the Upgrade your Everyday hero itself */}
        <div className="h-full w-full shrink-0 overflow-hidden bg-[#e6f1e8] px-4 py-3 pb-6 text-forest-950 sm:p-8 sm:pb-12">
          <div className="flex h-full items-center gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-extrabold uppercase tracking-[.25em] text-accent-600 sm:text-[11px]">Curated products for everyday living</p>
              <h1 className="mt-1 font-serif text-[22px] font-bold leading-[1.05] tracking-tight sm:mt-2 sm:text-6xl">Discover Better Finds.<br/><span className="text-accent-600">Shop Smarter, Every Day.</span></h1>
              <p className="mt-1 hidden text-[14px] text-slate-600 sm:mt-3 sm:block">Curated products for everyday living.</p>
              <a href="#top-picks" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-forest-950 px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-forest-800 sm:mt-5 sm:gap-2 sm:px-6 sm:py-3.5 sm:text-[14px]">Shop top picks <ArrowRight size={14} /></a>
            </div>
            <div className="h-full w-[38%] shrink-0">
              <div className="grid h-full grid-cols-2 gap-1.5">
                <img src={heroImg1} alt={heroAlt1} className="h-full w-full bg-white object-contain" loading="eager" />
                <img src={heroImg2} alt={heroAlt2} className="h-full w-full bg-white object-contain" loading="eager" />
              </div>
            </div>
          </div>
        </div>
        {slides.map(sl => (
          <a key={sl.line2} href={sl.href} className="flex h-full w-full shrink-0 items-center gap-3 overflow-hidden bg-forest-950 p-4 pb-6 sm:gap-4 sm:p-8 sm:pb-12" aria-label={`${sl.line1} ${sl.line2}`}>
            <h2 className="flex-1 font-serif text-[19px] font-bold leading-tight sm:text-4xl">{sl.line1}<br/><span className="text-accent-400">{sl.line2}</span></h2>
            <img src={sl.img} alt={sl.alt} className="h-full w-[38%] shrink-0 rounded-2xl object-cover" loading="lazy" />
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
            className={`h-1.5 rounded-full transition-all ${i === idx ? `w-6 ${idx === 0 ? 'bg-forest-950' : 'bg-white'}` : `w-1.5 ${idx === 0 ? 'bg-forest-950/30' : 'bg-white/50'}`}`} />
        ))}
      </div>
    </section>
  );
}

export default function AmazonFinds() {
  const goBd = () => { try { localStorage.setItem('ribhlife_region', 'bd'); } catch {} };
  const [dbProducts, setDbProducts] = useState<UsaProduct[] | null>(null);
  useEffect(() => {
    fetch('/api/usa/products').then(r => r.ok ? r.json() : null)
      .then(d => { if (d && Array.isArray(d.products) && d.products.length) setDbProducts(d.products); })
      .catch(() => { /* keep hardcoded fallback */ });
  }, []);
  const all = dbProducts || FALLBACK;
  const amazon = all.filter(x => x.section === 'amazon');
  const aliexpress = all.filter(x => x.section === 'aliexpress');
  const etsy = all.filter(x => x.section === 'etsy');
  const [platform,setPlatform]=useState<'all'|'amazon'|'aliexpress'|'etsy'>('all');
  const show=(x:string)=>platform==='all'||platform===x;
  return (
    <div className="overflow-x-hidden bg-white text-forest-950">
      {/* USA storefront chrome — standalone, no BD shop nav/products.
          BD visitors switch back explicitly; choice is remembered. */}
      <div className="bg-forest-950 px-4 py-2 text-center text-[11px] font-extrabold uppercase tracking-[.18em] text-accent-200">
        RibhLife Picks · USA 
      </div>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur">
        <div className="container-app flex h-[56px] items-center gap-1.5 sm:h-[62px] sm:gap-3">
          <a href="/usa" aria-label="RibhLife USA home" className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
            <img src="/ribhlife-logo-v4.png" alt="RibhLife — Profit in Every Step" className="h-7 w-auto max-w-[104px] object-contain min-[430px]:max-w-[130px] sm:h-11 sm:max-w-none" />
          </a>
          <nav aria-label="USA finds" className="ml-auto flex shrink-0 items-center gap-0 whitespace-nowrap text-[11px] font-extrabold min-[430px]:text-[12px] sm:gap-2 sm:text-[13px]">
            <button onClick={()=>setPlatform(platform==='amazon'?'all':'amazon')} className={`${platform==='amazon'?'border-b-[3px] border-accent-500':'text-slate-500'} px-1.5 py-2 sm:px-2.5`}>Amazon</button>
            <button onClick={()=>setPlatform(platform==='aliexpress'?'all':'aliexpress')} className={`${platform==='aliexpress'?'border-b-[3px] border-accent-500 text-forest-950':'text-slate-500'} px-1.5 py-2 sm:px-2.5`}>AliExpress</button>
            <button onClick={()=>setPlatform(platform==='etsy'?'all':'etsy')} className={`${platform==='etsy'?'border-b-[3px] border-accent-500 text-forest-950':'text-slate-500'} px-1.5 py-2 sm:px-2.5`}>Etsy</button>
          </nav>
        </div>
      </header>

      <div className="container-app">
        <label className="mt-1 flex items-center gap-3 rounded-full border border-[#cfe0d2] bg-[#f7faf7] px-5 py-3.5">
          <input aria-label="Search finds" placeholder="Search home, kitchen, fashion finds" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-slate-500" />
          <span className="font-serif text-[22px] font-bold leading-none">Q</span>
        </label>

        {/* Banner carousel right under the search bar; hero is banner 1 */}
        <BannerCarousel etsyLive={etsy.length > 0}
          heroImg1={amazon[0]?.image_url || '/amazon-finds-img/hoodie.webp'} heroAlt1={amazon[0]?.name || 'Yeokou sherpa hoodie'}
          heroImg2={amazon[1]?.image_url || '/amazon-finds-img/slippers.webp'} heroAlt2={amazon[1]?.name || 'EverFoams slippers'} />
        <p className="mt-3 text-center text-[11.5px] font-semibold text-slate-500">As an Amazon Associate I earn from qualifying purchases. RibhLife may also earn commissions from AliExpress links, at no extra cost to you. #ad</p>

        <div className="mt-5 grid grid-cols-4 gap-2 text-center text-[11px] font-bold text-slate-600">
          {[[Check,'Curated picks'],[ExternalLink,'Amazon links'],[Heart,'Loved finds'],[Sparkles,'New weekly']].map(([Icon,label]:any)=>(
            <div key={label}><span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[#e4f0e6]"><Icon size={18} className="text-forest-900" /></span><p className="mt-1.5">{label}</p></div>
          ))}
        </div>

        <div className="mt-7 flex items-end justify-between"><h2 className="font-serif text-3xl font-bold tracking-tight">Shop by Category</h2><a href="#top-picks" className="text-[13px] font-extrabold">See all →</a></div>
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {[['Kitchen','/amazon-finds-img/kitchen.webp'],['Home','/amazon-finds-img/home.webp'],['Beauty','/amazon-finds-img/beauty.webp'],['Fashion','/amazon-finds-img/hoodie.webp']].map(([label,img])=>(
            <a key={label} href="#top-picks" className="overflow-hidden rounded-3xl border border-slate-100 bg-white p-2 text-center shadow-card">
              <img src={img} alt={label} className="aspect-[4/3] w-full rounded-2xl object-cover" loading="lazy" />
              <p className="py-2 text-[13px] font-extrabold">{label}</p>
            </a>
          ))}
        </div>

        {show('amazon') && (<>{/* Top Picks grid — exact sample: 3 columns, big picture, short title, View pill */}
        <div id="top-picks" className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 scroll-mt-24 sm:gap-4">
          {amazon.map(x=>(
            <article key={x.href+x.name} className="flex h-full flex-col rounded-[24px] border border-[#dce8de] bg-white p-1.5 sm:p-4">
              <img src={x.image_url} alt={x.name} className="aspect-square w-full rounded-[18px] bg-[#f7faf7] object-contain" loading="lazy" />
              <h3 className="mt-2 line-clamp-2 min-h-[38px] text-[13px] font-extrabold leading-snug sm:text-[16px]">{x.name}</h3>
              <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mx-auto mt-2.5 flex w-[82%] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-forest-950 to-forest-800 px-6 py-[7px] text-[12px] font-extrabold leading-none tracking-wide text-white shadow-[0_3px_10px_rgba(6,60,40,.22)] outline-none [-webkit-tap-highlight-color:transparent] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-700/50 active:shadow-[0_2px_6px_rgba(6,60,40,.2)] sm:px-7 sm:py-2 sm:text-[12.5px]">View <span aria-hidden="true">→</span></a>
            </article>
          ))}
        </div></>)}

        {/* USA affiliate programs — only programs with real links are
            shoppable; Etsy is pending approval, shown honestly. */}
        {show('aliexpress') && <section id="aliexpress" className="mt-7 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Budget finds</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">AliExpress Finds</h2>
          <p className="mt-1 text-[12px] font-semibold text-slate-500">Affiliate links — RibhLife may earn a commission from qualifying purchases. #ad</p>
          <div className={aliexpress.length===1 ? "mx-auto mt-4 grid max-w-[240px] grid-cols-1 sm:max-w-[280px]" : "mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4"}>
            {aliexpress.map(x=>(
            <article key={x.href+x.name} className="flex h-full flex-col overflow-hidden rounded-[24px] border border-[#dce8de] bg-white p-1.5 sm:p-4">
              <div className="relative overflow-hidden">
                <img src={x.image_url} alt={x.name} className="aspect-square w-full rounded-[18px] bg-[#f7faf7] object-contain" loading="lazy" />
                <span className="absolute left-1 top-1 rounded-full bg-forest-950 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-accent-200 sm:left-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">AliExpress</span>
              </div>
              <div>
                <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-brand-600 sm:text-[10.5px]">{x.category}</p>
                <h3 className="mt-1 line-clamp-2 min-h-[38px] text-[13px] font-extrabold leading-snug sm:text-[16px]">{x.name}</h3>
                {x.description && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 sm:text-[12.5px]">{x.description}</p>}
                <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mx-auto mt-2.5 flex w-[82%] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-forest-950 to-forest-800 px-6 py-[7px] text-[12px] font-extrabold leading-none tracking-wide text-white shadow-[0_3px_10px_rgba(6,60,40,.22)] outline-none [-webkit-tap-highlight-color:transparent] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-700/50 active:shadow-[0_2px_6px_rgba(6,60,40,.2)] sm:px-7 sm:py-2 sm:text-[12.5px]">
                  View <span aria-hidden="true">→</span>
                </a>
                <p className="mt-1.5 text-[9px] font-semibold leading-tight text-slate-400 sm:text-[10.5px]">Paid link · price checked on AliExpress</p>
              </div>
            </article>
            ))}
          </div>
        </section>}

        {show('etsy') && (etsy.length ? (
        <section id="etsy" className="mt-7 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Handmade &amp; gifts</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Etsy Finds</h2>
          <p className="mt-1 text-[12px] font-semibold text-slate-500">Affiliate links — RibhLife may earn a commission from qualifying purchases. #ad</p>
          <div className={etsy.length===1 ? "mx-auto mt-4 grid max-w-[240px] grid-cols-1 sm:max-w-[280px]" : "mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4"}>
            {etsy.map(x=>(
            <article key={x.href+x.name} className="flex h-full flex-col overflow-hidden rounded-[24px] border border-[#dce8de] bg-white p-1.5 sm:p-4">
              <div className="relative overflow-hidden">
                <img src={x.image_url} alt={x.name} className="aspect-square w-full rounded-[18px] bg-[#f7faf7] object-contain" loading="lazy" />
                <span className="absolute left-1 top-1 rounded-full bg-forest-950 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-accent-200 sm:left-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">Etsy</span>
              </div>
              <div>
                <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-brand-600 sm:text-[10.5px]">{x.category}</p>
                <h3 className="mt-1 min-h-[38px] text-[13px] font-extrabold leading-snug sm:text-[16px]">{x.name}</h3>
                {x.description && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 sm:text-[12.5px]">{x.description}</p>}
                <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mx-auto mt-2.5 flex w-[82%] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-forest-950 to-forest-800 px-6 py-[7px] text-[12px] font-extrabold leading-none tracking-wide text-white shadow-[0_3px_10px_rgba(6,60,40,.22)] outline-none [-webkit-tap-highlight-color:transparent] focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-700/50 active:shadow-[0_2px_6px_rgba(6,60,40,.2)] sm:px-7 sm:py-2 sm:text-[12.5px]">
                  View <span aria-hidden="true">→</span>
                </a>
                <p className="mt-1.5 text-[9px] font-semibold leading-tight text-slate-400 sm:text-[10.5px]">Paid link · price checked on Etsy</p>
              </div>
            </article>
            ))}
          </div>
        </section>
        ) : (
        <section id="etsy" className="mt-7 scroll-mt-24 rounded-3xl border border-dashed border-slate-300 bg-white p-4 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Coming soon</p>
          <h2 className="mt-1 text-xl font-extrabold">Etsy Finds</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-slate-500">Handmade and gift picks from Etsy are on the way — our affiliate application is pending approval. No links until it is approved.</p>
        </section>
        ))}

        <p className="mt-5 text-[11.5px] leading-relaxed text-slate-500">
          Prices and availability on Amazon can change at any time — always check the Amazon page before you buy. RibhLife may earn a commission from qualifying purchases made through links on this page, at no extra cost to you. #ad #CommissionsEarned
        </p>
      </div>

      <footer className="mt-10 bg-forest-950 px-4 py-8 text-white">
        <div className="container-app">
          <p className="flex items-center gap-2">
            <span className="inline-flex rounded-lg bg-white px-2 py-1"><img src="/ribhlife-logo-v4.png" alt="RibhLife — Profit in Every Step" className="h-8 w-auto object-contain" /></span>
          </p>
          <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-white/70">
            Curated affiliate finds for shoppers in the USA. As an Amazon Associate I earn from qualifying purchases. RibhLife may also earn commissions from AliExpress links on this page, at no extra cost to you.
          </p>
          <nav aria-label="USA footer" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] font-bold">
            <a href="#top-picks" className="hover:text-accent-400">Amazon Finds</a>
            <a href="#aliexpress" className="hover:text-accent-400">AliExpress Finds</a>
            <a href="#etsy" className="hover:text-accent-400">Etsy Finds</a>
            <a href="/" onClick={goBd} className="text-[11px] text-white/50 hover:text-accent-400">Bangladesh Shop</a>
            <a href="mailto:ribhlife@gmail.com" className="hover:text-accent-400">ribhlife@gmail.com</a>
          </nav>
          <p className="mt-4 text-[11px] text-white/50">© RibhLife · USA affiliate storefront · #ad</p>
        </div>
      </footer>
    </div>
  );
}
