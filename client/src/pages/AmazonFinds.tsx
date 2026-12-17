import React from 'react';
import { ArrowRight, BadgeCheck, Check, ChefHat, ExternalLink, Gift, Heart, Home, Leaf, PackageCheck, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';

/* Reference: Pinterest design-4 tall green storefront — light hero with
   copy + visual, category icon row, Top Picks grid, promo tiles, trust
   strip, dark-green closing band. Adapted to RibhLife green/gold.
   No invented/copied Amazon price, rating, review or product photo. */

const AFFILIATE = 'https://a.co/d/01hBabPV';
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
  return (
    <div className="bg-[#fbfaf7] pb-12 text-forest-950">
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
            <div aria-hidden className="relative min-h-[230px] overflow-hidden bg-gradient-to-br from-[#dce8d8] via-[#f3ead9] to-[#d9e6dd] sm:min-h-full">
              <div className="absolute -right-10 -top-10 h-52 w-52 rounded-full bg-accent-400/30" />
              <div className="absolute bottom-8 left-8 h-28 w-28 rounded-full bg-brand-600/15" />
              <div className="absolute left-[12%] top-[16%] grid h-24 w-24 rotate-[-6deg] place-items-center rounded-[26px] bg-white shadow-xl"><ChefHat size={46} className="text-forest-900" /></div>
              <div className="absolute right-[14%] top-[30%] grid h-28 w-28 rotate-[5deg] place-items-center rounded-[30px] bg-forest-950 shadow-xl"><ShoppingBag size={50} className="text-accent-400" /></div>
              <div className="absolute bottom-[12%] left-[38%] grid h-20 w-20 rotate-[-3deg] place-items-center rounded-[22px] bg-white shadow-xl"><Gift size={38} className="text-brand-700" /></div>
              <span className="absolute right-4 top-4 rounded-full bg-accent-400 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest">Top Pick</span>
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
            <div className="relative grid min-h-[190px] place-items-center bg-gradient-to-br from-[#e7efe4] to-[#f3ead9]">
              <span className="absolute left-4 top-4 rounded-full bg-forest-950 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-accent-200">#1 Best Overall</span>
              <span className="grid h-28 w-28 place-items-center rounded-[32px] bg-white shadow-xl"><ChefHat size={58} className="text-forest-900" /></span>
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

          {CATS.slice(1, 5).map(({ icon: Icon, label, note }) => (
            <div key={label} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card">
              <div className="grid min-h-[128px] place-items-center bg-[#f4f1e8]">
                <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-white shadow-md"><Icon size={32} className="text-brand-700" /></span>
              </div>
              <div className="p-4">
                <h3 className="text-[15px] font-extrabold">{label} Finds</h3>
                <p className="mt-0.5 text-[12.5px] text-slate-500">{note}</p>
                <p className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-accent-600">New picks coming</p>
              </div>
            </div>
          ))}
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

        <p className="mt-5 text-[11.5px] leading-relaxed text-slate-500">
          Prices and availability on Amazon can change at any time — always check the Amazon page before you buy. RibhLife may earn a commission from qualifying purchases made through links on this page, at no extra cost to you. #ad #CommissionsEarned
        </p>
      </div>
    </div>
  );
}
