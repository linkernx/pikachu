import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, ChefHat, ExternalLink, Gift, Heart, Home, Leaf, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';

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
  { name: 'Beauty Find Pick', category: 'Beauty Finds', section: 'amazon', image_url: '/amazon-finds-img/beauty-gift.webp', description: '', href: 'https://link.amazon/B07qVffnO' },
  { name: 'Gift Pick for Her', category: 'Gifts for Her', section: 'amazon', image_url: '/amazon-finds-img/beauty-gift.webp', description: '', href: 'https://link.amazon/B06To3ph1' },
  { name: 'Kitchen Organizer Cabinet Storage Box Wall Mounted Hanging Basket', category: 'Kitchen Organization', section: 'aliexpress', image_url: '/amazon-finds-img/kitchen.webp', description: 'Hang it inside a cabinet door to keep small kitchen items tidy and easy to reach.', href: 'https://s.click.aliexpress.com/e/_c4TpnDJF' },
];
const PICKS = [
  { rank: 2, icon: Heart, category: 'Fashion Finds', title: 'Yeokou Women Zip Up Hoodie Sherpa Lined Fleece Jacket Thermal Sweatshirt', text: 'Soft sherpa lining for warmth, a kangaroo pocket for cold hands, and a drawstring hood that fits snugly — an easy layer for fall and winter days.', href: 'https://link.amazon/B06ISNFNp', img: '/amazon-finds-img/hoodie.webp', tone: 'bg-[#f3ead9]' },
  { rank: 3, icon: Heart, category: 'Fashion Finds', title: "EverFoams Women's Soft Curly Slippers Memory Foam Lightweight House Shoes", text: 'Memory foam insole for all-day comfort, a durable non-slip sole, and warm polar fleece lining — cozy house slippers for relaxing at home.', href: 'https://link.amazon/B03kcuKXj', img: '/amazon-finds-img/slippers.webp', tone: 'bg-[#f3ead9]' },
  { rank: 4, icon: Home, category: 'Home Finds', title: 'Home Find Pick', text: 'A useful home find for calmer, tidier everyday routines.', href: 'https://link.amazon/B06MEPZ2Z', img: '/amazon-finds-img/home.webp', tone: 'bg-[#f3ead9]' },
  { rank: 5, icon: Sparkles, category: 'Beauty Finds', title: 'Beauty Find Pick', text: 'A simple beauty essential to keep your routine easy.', href: 'https://link.amazon/B07qVffnO', img: '/amazon-finds-img/beauty-gift.webp', tone: 'bg-[#f7e8ee]' },
  { rank: 6, icon: Gift, category: 'Gifts for Her', title: 'Gift Pick for Her', text: 'A thoughtful gift idea she can actually use every day.', href: 'https://link.amazon/B06To3ph1', img: '/amazon-finds-img/beauty-gift.webp', tone: 'bg-[#e3edf5]' },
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
  return (
    <div className="bg-white text-forest-950">
      {/* USA storefront chrome — standalone, no BD shop nav/products.
          BD visitors switch back explicitly; choice is remembered. */}
      <div className="bg-forest-950 px-4 py-2 text-center text-[11px] font-extrabold uppercase tracking-[.18em] text-accent-200">
        RibhLife Picks · USA 
      </div>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur">
        <div className="container-app flex h-[56px] items-center gap-1.5 sm:h-[62px] sm:gap-3">
          <a href="/usa" aria-label="RibhLife USA home" className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
            <img src="/ribhlife-logo-v4.png" alt="RibhLife — Profit in Every Step" className="h-7 w-auto max-w-[104px] object-contain min-[430px]:max-w-[130px] sm:h-11 sm:max-w-none" />
            <span className="text-[15px] font-extrabold text-accent-500 sm:text-[22px]">USA</span>
          </a>
          <nav aria-label="USA finds" className="ml-auto flex shrink-0 items-center gap-0 whitespace-nowrap text-[11px] font-extrabold min-[430px]:text-[12px] sm:gap-2 sm:text-[13px]">
            <a href="#top-picks" className="border-b-[3px] border-accent-500 px-1.5 py-2 sm:px-2.5">Amazon</a>
            <a href="#aliexpress" className="px-1.5 py-2 text-slate-500 hover:text-forest-950 sm:px-2.5">AliExpress</a>
            <a href="#etsy" className="rounded-full px-1.5 py-2 text-slate-500 hover:bg-slate-100 sm:px-2.5">Etsy</a>
          </nav>
        </div>
      </header>

      <div className="container-app">
        <label className="mt-1 flex items-center gap-3 rounded-full border border-[#cfe0d2] bg-[#f7faf7] px-5 py-3.5">
          <input aria-label="Search finds" placeholder="Search home, kitchen, fashion finds" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-slate-500" />
          <span className="font-serif text-[22px] font-bold leading-none">Q</span>
        </label>

        {/* Green everyday hero (Huzaif approved sample) */}
        <section className="mt-5 overflow-hidden rounded-[36px] bg-[#e6f1e8] px-6 py-8 sm:p-10">
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold uppercase tracking-[.25em] text-accent-600">Hand-picked for you</p>
              <h1 className="mt-2 font-serif text-[34px] font-bold leading-[1.05] tracking-tight sm:text-6xl">Upgrade your<br/>Everyday</h1>
              <p className="mt-3 text-[14px] text-slate-600">Cozy home, kitchen, beauty &amp; fashion finds for the USA.</p>
              <a href="#top-picks" className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest-950 px-6 py-3.5 text-[14px] font-extrabold text-white hover:bg-forest-800">Shop top picks <ArrowRight size={16} /></a>
            </div>
            <div className="w-[38%] shrink-0">
              <div className="grid grid-cols-2 gap-1.5">
                <img src={amazon[0]?.image_url || '/amazon-finds-img/hoodie.webp'} alt={amazon[0]?.name || 'Yeokou sherpa hoodie'} className="aspect-[3/4] w-full bg-white object-contain" loading="eager" />
                <img src={amazon[1]?.image_url || '/amazon-finds-img/slippers.webp'} alt={amazon[1]?.name || 'EverFoams slippers'} className="aspect-[3/4] w-full bg-white object-contain" loading="eager" />
              </div>
              <div className="mt-4 flex"><span className="h-5 flex-1 rounded-[50%] bg-[#cfe2d3]"/><span className="h-5 flex-1 rounded-[50%] bg-[#cfe2d3]"/></div>
            </div>
          </div>
        </section>

        <div className="mt-5 grid grid-cols-4 gap-2 text-center text-[11px] font-bold text-slate-600">
          {[[Check,'Curated picks'],[ExternalLink,'Amazon links'],[Heart,'Loved finds'],[Sparkles,'New weekly']].map(([Icon,label]:any)=>(
            <div key={label}><span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[#e4f0e6]"><Icon size={18} className="text-forest-900" /></span><p className="mt-1.5">{label}</p></div>
          ))}
        </div>

        <div className="mt-7 flex items-end justify-between"><h2 className="font-serif text-3xl font-bold tracking-tight">Shop by Category</h2><a href="#top-picks" className="text-[13px] font-extrabold">See all →</a></div>
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {[['Kitchen','/amazon-finds-img/kitchen.webp'],['Home','/amazon-finds-img/home.webp'],['Beauty','/amazon-finds-img/beauty-gift.webp'],['Fashion','/amazon-finds-img/hoodie.webp']].map(([label,img])=>(
            <a key={label} href="#top-picks" className="overflow-hidden rounded-3xl border border-slate-100 bg-white p-2 text-center shadow-card">
              <img src={img} alt={label} className="aspect-square w-full rounded-2xl object-cover" loading="lazy" />
              <p className="py-2 text-[13px] font-extrabold">{label}</p>
            </a>
          ))}
        </div>

<p className="mt-3 text-center text-[11.5px] font-semibold leading-relaxed text-slate-500">
          As an Amazon Associate I earn from qualifying purchases. #ad
        </p>

        {/* Top Picks grid — exact sample: 3 columns, big picture, short title, View pill */}
        <div id="top-picks" className="mt-4 grid grid-cols-3 gap-2.5 scroll-mt-24 sm:gap-4">
          {amazon.map(x=>(
            <article key={x.href+x.name} className="rounded-[24px] border border-[#dce8de] bg-white p-2.5 sm:p-4">
              <img src={x.image_url} alt={x.name} className="aspect-[4/5] w-full object-contain" loading="lazy" />
              <h3 className="mt-3 min-h-[38px] text-[13px] font-extrabold leading-snug sm:text-[16px]">{x.name}</h3>
              <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mt-2 inline-flex rounded-full bg-forest-950 px-5 py-2 text-[12.5px] font-extrabold text-white">View →</a>
            </article>
          ))}
        </div>

        {/* Dark band — exact sample */}
        <section className="mt-6 flex items-center gap-4 overflow-hidden rounded-[28px] bg-forest-950 p-6 text-white sm:p-8">
          <h2 className="flex-1 font-serif text-[26px] font-bold leading-tight sm:text-4xl">Find it here.<br/><span className="text-accent-400">Buy it on Amazon.</span></h2>
          <img src="/amazon-finds-img/kitchen.webp" alt="Kitchen finds" className="w-[38%] shrink-0 object-cover" loading="lazy" />
        </section>
        <p className="mt-4 text-center text-[12px] font-semibold text-slate-500">As an Amazon Associate I earn from qualifying purchases. #ad</p>

        {/* USA affiliate programs — only programs with real links are
            shoppable; Etsy is pending approval, shown honestly. */}
        <section id="aliexpress" className="mt-7 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Budget finds</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">AliExpress Finds</h2>
          <p className="mt-1 text-[12px] font-semibold text-slate-500">Affiliate links — RibhLife may earn a commission from qualifying purchases. #ad</p>
          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-4">
            {aliexpress.map(x=>(
            <article key={x.href+x.name} className="overflow-hidden rounded-[24px] border border-[#dce8de] bg-white p-2.5 sm:p-4">
              <div className="relative overflow-hidden">
                <img src={x.image_url} alt={x.name} className="aspect-[4/5] w-full object-contain" loading="lazy" />
                <span className="absolute left-1 top-1 rounded-full bg-forest-950 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-accent-200 sm:left-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">AliExpress</span>
              </div>
              <div>
                <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-brand-600 sm:text-[10.5px]">{x.category}</p>
                <h3 className="mt-1 min-h-[38px] text-[13px] font-extrabold leading-snug sm:text-[16px]">{x.name}</h3>
                {x.description && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 sm:text-[12.5px]">{x.description}</p>}
                <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mt-2 inline-flex items-center gap-1 rounded-full bg-forest-950 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-forest-800 sm:px-5 sm:py-2 sm:text-[12.5px]">
                  View →
                </a>
                <p className="mt-1.5 text-[9px] font-semibold leading-tight text-slate-400 sm:text-[10.5px]">Paid link · price checked on AliExpress</p>
              </div>
            </article>
            ))}
          </div>
          {/* AliExpress banner — same dark band as Amazon banner */}
          <section className="mt-6 flex items-center gap-4 overflow-hidden rounded-[28px] bg-forest-950 p-6 text-white sm:p-8">
            <h2 className="flex-1 font-serif text-[26px] font-bold leading-tight sm:text-4xl">Find it here.<br/><span className="text-accent-400">Buy it on AliExpress.</span></h2>
            <img src="/amazon-finds-img/kitchen.webp" alt="Kitchen finds" className="w-[38%] shrink-0 object-cover" loading="lazy" />
          </section>
          <p className="mt-4 text-center text-[12px] font-semibold text-slate-500">RibhLife may earn a commission from AliExpress links on this page, at no extra cost to you. #ad</p>
        </section>

        {etsy.length ? (
        <section id="etsy" className="mt-7 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Handmade &amp; gifts</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Etsy Finds</h2>
          <p className="mt-1 text-[12px] font-semibold text-slate-500">Affiliate links — RibhLife may earn a commission from qualifying purchases. #ad</p>
          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-4">
            {etsy.map(x=>(
            <article key={x.href+x.name} className="overflow-hidden rounded-[24px] border border-[#dce8de] bg-white p-2.5 sm:p-4">
              <div className="relative overflow-hidden">
                <img src={x.image_url} alt={x.name} className="aspect-[4/5] w-full object-contain" loading="lazy" />
                <span className="absolute left-1 top-1 rounded-full bg-forest-950 px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wide text-accent-200 sm:left-2 sm:top-2 sm:px-2.5 sm:py-1 sm:text-[10px]">Etsy</span>
              </div>
              <div>
                <p className="mt-2 text-[9px] font-extrabold uppercase tracking-wide text-brand-600 sm:text-[10.5px]">{x.category}</p>
                <h3 className="mt-1 min-h-[38px] text-[13px] font-extrabold leading-snug sm:text-[16px]">{x.name}</h3>
                {x.description && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 sm:text-[12.5px]">{x.description}</p>}
                <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mt-2 inline-flex items-center gap-1 rounded-full bg-forest-950 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-forest-800 sm:px-5 sm:py-2 sm:text-[12.5px]">
                  View →
                </a>
                <p className="mt-1.5 text-[9px] font-semibold leading-tight text-slate-400 sm:text-[10.5px]">Paid link · price checked on Etsy</p>
              </div>
            </article>
            ))}
          </div>
        </section>
        ) : (
        <section id="etsy" className="mt-7 scroll-mt-24 rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Coming soon</p>
          <h2 className="mt-1 text-xl font-extrabold">Etsy Finds</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-slate-500">Handmade and gift picks from Etsy are on the way — our affiliate application is pending approval. No links until it is approved.</p>
        </section>
        )}

        {/* Etsy banner — same dark band style */}
        <section className="mt-6 flex items-center gap-4 overflow-hidden rounded-[28px] bg-forest-950 p-6 text-white sm:p-8">
          <h2 className="flex-1 font-serif text-[26px] font-bold leading-tight sm:text-4xl">Handmade finds.<br/><span className="text-accent-400">{etsy.length ? "Buy it on Etsy." : "Coming soon on Etsy."}</span></h2>
          <img src="/amazon-finds-img/beauty-gift.webp" alt="Handmade and gift finds" className="w-[38%] shrink-0 object-cover" loading="lazy" />
        </section>
        <p className="mt-4 text-center text-[12px] font-semibold text-slate-500">{etsy.length ? "RibhLife may earn a commission from Etsy links on this page, at no extra cost to you. #ad" : "Etsy affiliate application pending approval — no Etsy links yet."}</p>

        {/* General RibhLife USA banner */}
        <section className="mt-6 flex items-center gap-4 overflow-hidden rounded-[28px] bg-forest-950 p-6 text-white sm:p-8">
          <h2 className="flex-1 font-serif text-[26px] font-bold leading-tight sm:text-4xl">New finds every week.<br/><span className="text-accent-400">Shop smarter, USA.</span></h2>
          <img src="/amazon-finds-img/home.webp" alt="Home finds" className="w-[38%] shrink-0 object-cover" loading="lazy" />
        </section>

        <p className="mt-5 text-[11.5px] leading-relaxed text-slate-500">
          Prices and availability on Amazon can change at any time — always check the Amazon page before you buy. RibhLife may earn a commission from qualifying purchases made through links on this page, at no extra cost to you. #ad #CommissionsEarned
        </p>
      </div>

      <footer className="mt-10 bg-forest-950 px-4 py-8 text-white">
        <div className="container-app">
          <p className="flex items-center gap-2">
            <span className="inline-flex rounded-lg bg-white px-2 py-1"><img src="/ribhlife-logo-v4.png" alt="RibhLife — Profit in Every Step" className="h-8 w-auto object-contain" /></span>
            <span className="text-lg font-extrabold text-accent-400">USA</span>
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
