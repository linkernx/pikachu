import React from 'react';
import { ArrowRight, BadgeCheck, Check, ChefHat, ExternalLink, Gift, Heart, Home, Leaf, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';

/* Reference: Pinterest design-4 tall green storefront — light hero with
   copy + visual, category icon row, Top Picks grid, promo tiles, trust
   strip, dark-green closing band. Adapted to RibhLife green/gold.
   No invented/copied Amazon price, rating, review or product photo. */

const AFFILIATE = 'https://a.co/d/01hBabPV';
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
  return (
    <div className="bg-[#fbfaf7] text-forest-950">
      {/* USA storefront chrome — standalone, no BD shop nav/products.
          BD visitors switch back explicitly; choice is remembered. */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container-app flex h-14 items-center gap-3">
          <a href="/usa" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-950 font-serif text-lg font-bold text-accent-400">R</span>
            <span className="leading-none">
              <span className="block text-[15px] font-extrabold tracking-tight">RibhLife <span className="text-brand-700">USA</span></span>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">Affiliate Finds</span>
            </span>
          </a>
          <nav aria-label="USA finds" className="ml-auto flex items-center gap-1 text-[12.5px] font-extrabold sm:gap-2 sm:text-[13px]">
            <a href="#top-picks" className="rounded-full px-2.5 py-2 hover:bg-slate-100">Amazon</a>
            <a href="#aliexpress" className="rounded-full px-2.5 py-2 hover:bg-slate-100">AliExpress</a>
            <a href="#etsy" className="hidden rounded-full px-2.5 py-2 hover:bg-slate-100 min-[420px]:block">Etsy</a>
            <a href="/" onClick={goBd} className="ml-1 rounded-full border border-forest-950 px-3 py-2 text-forest-950 hover:bg-forest-950 hover:text-white">Bangladesh Shop</a>
          </nav>
        </div>
      </header>
      <div className="bg-forest-950 px-4 py-2 text-center text-[11px] font-extrabold uppercase tracking-[.18em] text-accent-200">
        RibhLife Picks · USA · New finds regularly
      </div>

      <div className="container-app">
        {/* Category icon row — like reference storefront */}
        <nav aria-label="Amazon Finds categories" className="flex gap-2 overflow-x-auto py-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATS.map(({ icon: Icon, label }) => (
            <a key={label} href="#top-picks" className="flex min-w-[72px] flex-col items-center gap-1.5 rounded-2xl px-2 py-1 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-slate-200 bg-white text-brand-700 shadow-sm"><Icon size={21} /></span>
              <span className="text-[11.5px] font-extrabold">{label}</span>
            </a>
          ))}
        </nav>

        {/* Light premium hero: copy left, visual collage right */}
        <section className="relative overflow-hidden rounded-[28px] bg-[#eef0e6] shadow-card">
          <div className="grid sm:grid-cols-2">
            <div className="relative z-10 p-6 sm:p-10">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-forest-950 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-widest text-accent-200">
                <BadgeCheck size={13} /> Amazon Finds
              </p>
              <h1 className="mt-4 font-serif text-[38px] font-bold leading-[1.02] tracking-tight sm:text-6xl">
                Elevate your <span className="text-brand-700">everyday.</span>
              </h1>
              <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-slate-600">
                Useful Amazon finds for home, kitchen, beauty and gifts — hand-picked by RibhLife, bought safely on Amazon.
              </p>
              <a href="#top-picks" className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest-950 px-5 py-3 text-[14px] font-extrabold text-white hover:bg-forest-800">
                Shop top picks <ArrowRight size={16} />
              </a>
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] font-bold text-slate-600">
                <span className="inline-flex items-center gap-1"><ShieldCheck size={14} className="text-brand-700" /> Honest picks</span>
                <span className="inline-flex items-center gap-1"><Truck size={14} className="text-brand-700" /> Shipped by Amazon</span>
                <span className="inline-flex items-center gap-1"><RotateCcw size={14} className="text-brand-700" /> Amazon returns</span>
              </div>
            </div>
            <div className="relative min-h-[240px] overflow-hidden sm:min-h-full">
              <img src="/amazon-finds-img/hero.webp" alt="Useful Amazon finds for a bright modern kitchen" className="absolute inset-0 h-full w-full object-cover" loading="eager" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest-950/35 via-transparent to-transparent" />
              <span className="absolute right-4 top-4 rounded-full bg-accent-400 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest">Top Picks</span>
              <span className="absolute bottom-4 left-4 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-extrabold text-forest-950 shadow">Home · Kitchen · Beauty · Gifts</span>
            </div>
          </div>
        </section>

        <p className="mt-3 text-[11.5px] font-semibold leading-relaxed text-slate-500">
          As an Amazon Associate I earn from qualifying purchases. #ad
        </p>

        {/* Top Picks grid */}
        <div id="top-picks" className="mt-7 flex items-end justify-between gap-3 scroll-mt-24">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Curated for you</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Top Picks For You</h2>
          </div>
          <span className="hidden text-[12px] font-bold text-slate-400 sm:block">Updated by RibhLife</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <article className="col-span-2 overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card lg:col-span-2">
            <div className="relative min-h-[220px] overflow-hidden">
              <img src="/amazon-finds-img/kitchen.webp" alt="Kitchen gadget and organizer picks" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              <span className="absolute left-4 top-4 rounded-full bg-forest-950 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-accent-200">#1 Best Overall</span>
            </div>
            <div className="p-5">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">Kitchen Gadgets</p>
              <h3 className="mt-1 text-xl font-extrabold">Kitchen Gadget Pick</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">Our first pick for small kitchens and busy daily cooking — practical, simple, no fuss.</p>
              <ul className="mt-3 space-y-1.5 text-[13px] font-semibold text-slate-700">
                {['Made for everyday prep', 'Great for small kitchens', 'See live price on Amazon'].map((b) => (
                  <li key={b} className="flex items-center gap-2"><Check size={15} strokeWidth={3} className="text-brand-600" />{b}</li>
                ))}
              </ul>
              <a href={AFFILIATE} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-950 px-5 py-3.5 text-[14.5px] font-extrabold text-white hover:bg-forest-800">
                View on Amazon <ExternalLink size={15} />
              </a>
              <p className="mt-2 text-center text-[11px] font-semibold text-slate-400">Paid link · price checked on Amazon</p>
            </div>
          </article>

          {PICKS.map(({ rank, icon: Icon, category, title, text, href, img, tone }) => (
            <article key={href} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card">
              <div className={`relative min-h-[150px] overflow-hidden ${tone}`}>
                <img src={img} alt={title} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                <span className="absolute left-3 top-3 rounded-full bg-forest-950 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-accent-200">#{rank} Pick</span>
                <span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-white shadow-md"><Icon size={20} className="text-brand-700" /></span>
              </div>
              <div className="p-4">
                <p className="text-[10.5px] font-extrabold uppercase tracking-widest text-brand-600">{category}</p>
                <h3 className="mt-1 text-[15px] font-extrabold">{title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{text}</p>
                <a href={href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-forest-950 px-4 py-2.5 text-[13px] font-extrabold text-white hover:bg-forest-800">
                  View on Amazon <ExternalLink size={13} />
                </a>
                <p className="mt-1.5 text-center text-[10.5px] font-semibold text-slate-400">Paid link</p>
              </div>
            </article>
          ))}
          <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card">
            <div className="relative min-h-[150px] overflow-hidden">
              <img src="/amazon-finds-img/home.webp" alt="Home organization finds" className="absolute inset-0 h-full w-full object-cover object-bottom" loading="lazy" />
              <span className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-white shadow-md"><Leaf size={20} className="text-brand-700" /></span>
            </div>
            <div className="p-4">
              <h3 className="text-[15px] font-extrabold">Organize Finds</h3>
              <p className="mt-0.5 text-[12.5px] text-slate-500">Small spaces</p>
              <p className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-accent-600">New picks coming</p>
            </div>
          </div>
        </div>

        {/* Promo tiles */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {PROMOS.map(({ icon: Icon, title, text, tone }) => (
            <section key={title} className={`flex items-center gap-4 rounded-3xl p-5 ${tone}`}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/80 shadow-sm"><Icon size={28} className="text-forest-900" /></span>
              <div><h3 className="text-[15.5px] font-extrabold leading-tight">{title}</h3><p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{text}</p></div>
            </section>
          ))}
        </div>

        {/* Trust strip */}
        <section className="mt-4 grid grid-cols-2 gap-3 rounded-3xl border border-slate-100 bg-white p-5 shadow-card lg:grid-cols-4">
          {[
            [PackageCheck, 'Bought on Amazon', 'Checkout handled by Amazon'],
            [Truck, 'Delivery by Amazon', 'Fast, tracked shipping'],
            [RotateCcw, 'Easy returns', 'Amazon return policy applies'],
            [ShieldCheck, 'No extra cost', 'Commission paid by Amazon'],
          ].map(([Icon, title, text]: any) => (
            <div key={title} className="flex gap-3"><Icon size={24} className="shrink-0 text-brand-700" /><div><h3 className="text-[13.5px] font-extrabold">{title}</h3><p className="text-[12px] leading-relaxed text-slate-500">{text}</p></div></div>
          ))}
        </section>

        {/* Dark closing band */}
        <section className="mt-4 overflow-hidden rounded-[28px] bg-forest-950 px-6 py-7 text-white sm:px-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-accent-400">How it works</p>
              <h2 className="mt-1.5 text-2xl font-extrabold">Find it here. Buy it on Amazon.</h2>
              <p className="mt-1.5 max-w-lg text-[13.5px] leading-relaxed text-white/70">Discover a pick, tap View on Amazon, and purchase directly on Amazon at the live price.</p>
            </div>
            <a href={AFFILIATE} target="_blank" rel="nofollow sponsored noopener noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-accent-400 px-6 py-3.5 text-[14.5px] font-extrabold text-forest-950 hover:bg-accent-500">
              See the #1 pick <ArrowRight size={16} />
            </a>
          </div>
        </section>

        {/* USA affiliate programs — only programs with real links are
            shoppable; Etsy is pending approval, shown honestly. */}
        <section id="aliexpress" className="mt-7 scroll-mt-24">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Budget finds</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">AliExpress Finds</h2>
          <p className="mt-1 text-[12px] font-semibold text-slate-500">Affiliate links — RibhLife may earn a commission from qualifying purchases. #ad</p>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <article className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card">
              <div className="relative min-h-[150px] overflow-hidden bg-[#f3ead9]">
                <img src="/amazon-finds-img/kitchen.webp" alt="Kitchen organizer cabinet storage box" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                <span className="absolute left-3 top-3 rounded-full bg-forest-950 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-accent-200">AliExpress</span>
              </div>
              <div className="p-4">
                <p className="text-[10.5px] font-extrabold uppercase tracking-widest text-brand-600">Kitchen Organization</p>
                <h3 className="mt-1 text-[15px] font-extrabold">Kitchen Organizer Cabinet Storage Box Wall Mounted Hanging Basket</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">Hang it inside a cabinet door to keep small kitchen items tidy and easy to reach.</p>
                <a href="https://s.click.aliexpress.com/e/_c4TpnDJF" target="_blank" rel="nofollow sponsored noopener noreferrer" className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-forest-950 px-4 py-2.5 text-[13px] font-extrabold text-white hover:bg-forest-800">
                  View on AliExpress <ExternalLink size={13} />
                </a>
                <p className="mt-1.5 text-center text-[10.5px] font-semibold text-slate-400">Paid link · price checked on AliExpress</p>
              </div>
            </article>
          </div>
        </section>

        <section id="etsy" className="mt-7 scroll-mt-24 rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[.2em] text-brand-600">Coming soon</p>
          <h2 className="mt-1 text-xl font-extrabold">Etsy Finds</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-slate-500">Handmade and gift picks from Etsy are on the way — our affiliate application is pending approval. No links until it is approved.</p>
        </section>

        <p className="mt-5 text-[11.5px] leading-relaxed text-slate-500">
          Prices and availability on Amazon can change at any time — always check the Amazon page before you buy. RibhLife may earn a commission from qualifying purchases made through links on this page, at no extra cost to you. #ad #CommissionsEarned
        </p>
      </div>

      <footer className="mt-10 bg-forest-950 px-4 py-8 text-white">
        <div className="container-app">
          <p className="font-serif text-lg font-bold">RibhLife <span className="text-accent-400">USA</span></p>
          <p className="mt-1 max-w-lg text-[12.5px] leading-relaxed text-white/70">
            Curated affiliate finds for shoppers in the USA. As an Amazon Associate I earn from qualifying purchases. RibhLife may also earn commissions from AliExpress links on this page, at no extra cost to you.
          </p>
          <nav aria-label="USA footer" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] font-bold">
            <a href="#top-picks" className="hover:text-accent-400">Amazon Finds</a>
            <a href="#aliexpress" className="hover:text-accent-400">AliExpress Finds</a>
            <a href="#etsy" className="hover:text-accent-400">Etsy Finds</a>
            <a href="/" onClick={goBd} className="hover:text-accent-400">Bangladesh Shop</a>
            <a href="mailto:ribhlife@gmail.com" className="hover:text-accent-400">ribhlife@gmail.com</a>
          </nav>
          <p className="mt-4 text-[11px] text-white/50">© RibhLife · USA affiliate storefront · #ad</p>
        </div>
      </footer>
    </div>
  );
}
