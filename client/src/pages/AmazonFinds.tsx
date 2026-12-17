import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChefHat,
  ExternalLink,
  Gift,
  Home,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';

/* Amazon Finds (Huzaif 2026-12-17): Pinterest pins land here, and the
   Amazon Associates link lives on this page we own. Premium brand redesign
   same day at Huzaif's request. Generic wording only — no copied Amazon
   price or photo (prices change; Amazon policy). Disclosure sits above
   the first CTA; one clear recommendation, mobile-first. */

const PICKS = [
  {
    id: 'kitchen-gadget',
    badge: 'Top Pick',
    category: 'Kitchen Gadgets',
    title: 'Kitchen Gadget Pick',
    tagline: 'A small upgrade that makes everyday cooking feel easier.',
    body: 'Hand-picked for small kitchens and busy routines — the kind of handy helper you reach for again and again during prep.',
    benefits: [
      'Made for everyday cooking and prep',
      'Great fit for small kitchens',
      'Simple, practical, no fuss',
    ],
    href: 'https://a.co/d/01hBabPV',
  },
];

const CATEGORIES = [
  { icon: ChefHat, label: 'Kitchen Gadgets', note: 'Smart helpers for daily cooking' },
  { icon: Home, label: 'Home Finds', note: 'Useful picks for every corner' },
  { icon: Sparkles, label: 'Beauty Finds', note: 'Everyday beauty essentials' },
  { icon: Gift, label: 'Gifts for Her', note: 'Thoughtful gift ideas' },
];

export default function AmazonFinds() {
  return (
    <div className="bg-[#f7f5ef] pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden border-b-2 border-accent-400/70 bg-forest-950 text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(600px 300px at 85% -10%, rgba(201,162,75,.35), transparent 60%), radial-gradient(500px 260px at -10% 110%, rgba(10,90,60,.55), transparent 60%)',
          }}
        />
        <div className="container-app relative py-6 sm:py-10">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-accent-200">
            <BadgeCheck size={13} /> RibhLife Picks · USA
          </p>
          <h1 className="mt-3 max-w-2xl text-[30px] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            Amazon Finds,
            <span className="block text-accent-400">hand-picked for you.</span>
          </h1>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-white/80 sm:text-base">
            Useful finds for home, kitchen, beauty and gifting in the USA —
            chosen by RibhLife so you can shop with confidence.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-bold text-white/85">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <ShieldCheck size={14} className="text-accent-400" /> Honest picks
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Truck size={14} className="text-accent-400" /> Sold &amp; shipped by Amazon
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Sparkles size={14} className="text-accent-400" /> New finds added regularly
            </span>
          </div>
        </div>
      </section>

      <div className="container-app">
        {/* Disclosure — above the first CTA */}
        <p className="mt-3 rounded-xl border border-accent-200/70 bg-white/70 px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-accent-600">
          As an Amazon Associate I earn from qualifying purchases. #ad
        </p>

        {/* Picks */}
        <div className="mt-5 flex items-end justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-forest-950 sm:text-2xl">
            Today&apos;s pick
          </h2>
          <p className="text-[12px] font-bold uppercase tracking-widest text-brand-600">
            Updated by RibhLife
          </p>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PICKS.map((pick) => (
            <article
              key={pick.id}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card transition-shadow hover:shadow-lift"
            >
              <div className="relative bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950 px-5 pb-4 pt-5 text-white">
                <span className="absolute right-4 top-4 rounded-full bg-accent-400 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-forest-950">
                  {pick.badge}
                </span>
                <ChefHat size={34} className="text-accent-400" />
                <p className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-white/60">
                  {pick.category}
                </p>
                <h3 className="mt-1 text-[20px] font-extrabold leading-tight">{pick.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-white/75">{pick.tagline}</p>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="text-[13.5px] leading-relaxed text-slate-600">{pick.body}</p>
                <ul className="mt-3 space-y-1.5">
                  {pick.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-[13px] font-semibold text-slate-700">
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
                <a
                  href={pick.href}
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-forest-900 px-5 py-3.5 text-[15px] font-extrabold text-white transition-colors hover:bg-forest-800 active:scale-[.99]"
                >
                  View on Amazon <ExternalLink size={16} />
                </a>
                <p className="mt-2 text-center text-[11.5px] font-semibold text-slate-400">
                  See current price &amp; details on Amazon (paid link)
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Categories */}
        <h2 className="mt-7 text-xl font-extrabold tracking-tight text-forest-950 sm:text-2xl">
          Shop by category
        </h2>
        <p className="mt-1 text-[13.5px] text-slate-500">
          More hand-picked finds are on the way in every category.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {CATEGORIES.map(({ icon: Icon, label, note }) => (
            <div
              key={label}
              className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-card sm:p-5"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                <Icon size={22} />
              </span>
              <h3 className="mt-3 text-[15px] font-extrabold text-forest-950">{label}</h3>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">{note}</p>
            </div>
          ))}
        </div>

        {/* How it works */}
        <section className="mt-7 rounded-3xl bg-forest-950 px-5 py-5 text-white sm:px-8">
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">How it works</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ['1', 'Find a pick you love', 'Browse RibhLife’s hand-picked Amazon finds.'],
              ['2', 'Tap “View on Amazon”', 'You’ll go to Amazon to see the latest price and details.'],
              ['3', 'Buy on Amazon', 'Checkout, delivery and returns are handled by Amazon.'],
            ].map(([n, t, d]) => (
              <div key={n} className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-400 text-[15px] font-extrabold text-forest-950">
                  {n}
                </span>
                <div>
                  <h3 className="text-[15px] font-extrabold">{t}</h3>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-white/70">{d}</p>
                </div>
              </div>
            ))}
          </div>
          <a
            href={PICKS[0].href}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-400 px-5 py-3.5 text-[15px] font-extrabold text-forest-950 transition-colors hover:bg-accent-500 sm:w-auto"
          >
            See today’s pick on Amazon <ArrowRight size={16} />
          </a>
        </section>

        <p className="mt-4 text-[11.5px] leading-relaxed text-slate-500">
          Prices and availability on Amazon can change at any time — always
          check the Amazon page before you buy. RibhLife may earn a commission
          from qualifying purchases made through links on this page, at no
          extra cost to you. #ad #CommissionsEarned
        </p>
      </div>
    </div>
  );
}
