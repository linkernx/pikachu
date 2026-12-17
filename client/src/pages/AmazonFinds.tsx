import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChefHat,
  ChevronDown,
  ExternalLink,
  Gift,
  Home,
  ShieldCheck,
  Sparkles,
  Trophy,
  Truck,
  X,
} from 'lucide-react';

/* Amazon Finds (Huzaif 2026-12-17): Pinterest bridge roundup page.
   Pins land here; the Amazon Associates link lives on this page we own.
   Problem → solution framing, ranked pick, board-style categories.
   Generic wording only — no copied/invented Amazon price, rating or photo.
   Disclosure sits above the first CTA. */

const PICKS = [
  {
    rank: 1,
    id: 'kitchen-gadget',
    badge: 'Best Overall',
    category: 'Kitchen Gadgets',
    title: 'Kitchen Gadget Pick',
    verdict: 'Our #1 pick for small kitchens that need an easier daily routine.',
    problem: 'Cramped counters, slow prep, and tools that never earn their space.',
    solution:
      'A handy everyday helper chosen for small kitchens and busy routines — the kind of pick you reach for again and again during prep.',
    bestFor: ['Small kitchens & apartments', 'Busy daily cooking', 'Anyone who loves practical upgrades'],
    notFor: ['People who want a big, feature-heavy appliance'],
    benefits: [
      'Made for everyday cooking and prep',
      'Great fit for small kitchens',
      'Simple, practical, no fuss',
    ],
    href: 'https://a.co/d/01hBabPV',
  },
];

const CATEGORIES = [
  { icon: ChefHat, label: 'Kitchen Gadgets', note: 'Smart helpers for daily cooking', tag: 'Most pinned' },
  { icon: Home, label: 'Home Finds', note: 'Useful picks for every corner', tag: 'New finds' },
  { icon: Sparkles, label: 'Beauty Finds', note: 'Everyday beauty essentials', tag: 'Trending' },
  { icon: Gift, label: 'Gifts for Her', note: 'Thoughtful gift ideas', tag: 'Gift guide' },
];

const FAQS = [
  [
    'Why does the button go to Amazon?',
    'RibhLife finds and recommends the picks; Amazon handles the price, checkout, delivery and returns. You always see the current details on Amazon before you buy.',
  ],
  [
    'Does it cost me extra?',
    'No. If you buy through a link on this page, RibhLife may earn a small commission from Amazon at no extra cost to you.',
  ],
  [
    'Are prices shown here?',
    'No — Amazon prices and availability change often, so we never copy a price here. Tap “View on Amazon” to see the live price.',
  ],
];

export default function AmazonFinds() {
  const top = PICKS[0];
  return (
    <div className="bg-[#f7f5ef] pb-10">
      {/* Hero — problem first, like a Pinterest roundup */}
      <section className="relative overflow-hidden border-b-2 border-accent-400/70 bg-forest-950 text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(600px 300px at 85% -10%, rgba(201,162,75,.35), transparent 60%), radial-gradient(500px 260px at -10% 110%, rgba(10,90,60,.55), transparent 60%)',
          }}
        />
        <div className="container-app relative py-7 sm:py-12">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-accent-200">
            <BadgeCheck size={13} /> RibhLife Picks · USA
          </p>
          <h1 className="mt-3 max-w-2xl text-[32px] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            Small kitchen?
            <span className="block text-accent-400">These finds make it easier.</span>
          </h1>
          <p className="mt-2.5 max-w-xl text-[14.5px] leading-relaxed text-white/80 sm:text-base">
            We rounded up the Amazon finds worth your click — starting with our
            #1 kitchen pick — so you can skip the endless scrolling.
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-bold text-white/85">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Trophy size={14} className="text-accent-400" /> Ranked picks
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <ShieldCheck size={14} className="text-accent-400" /> Honest, no hype
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Truck size={14} className="text-accent-400" /> Sold &amp; shipped by Amazon
            </span>
          </div>
          <a
            href="#top-pick"
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-accent-400 px-5 py-3 text-[14.5px] font-extrabold text-forest-950 transition-colors hover:bg-accent-500"
          >
            See the #1 pick <ChevronDown size={16} />
          </a>
        </div>
      </section>

      <div className="container-app">
        {/* Disclosure — above the first Amazon CTA */}
        <p className="mt-3 rounded-xl border border-accent-200/70 bg-white/70 px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-accent-600">
          As an Amazon Associate I earn from qualifying purchases. #ad
        </p>

        {/* Quick verdict */}
        <section className="mt-5 rounded-3xl border border-slate-100 bg-white p-4 shadow-card sm:p-6">
          <h2 className="text-[13px] font-extrabold uppercase tracking-widest text-brand-600">
            Quick verdict
          </h2>
          <p className="mt-1.5 text-[16px] font-bold leading-relaxed text-forest-950 sm:text-lg">
            Short on time? Start with our #1 pick below — it is the one we
            recommend first for everyday cooking in a small kitchen.
          </p>
        </section>

        {/* Ranked pick */}
        <div className="mt-7 flex items-end justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight text-forest-950 sm:text-2xl">
            The ranked list
          </h2>
          <p className="text-[12px] font-bold uppercase tracking-widest text-brand-600">
            Updated by RibhLife
          </p>
        </div>

        <div className="mt-3 space-y-3">
          {PICKS.map((pick) => (
            <article
              key={pick.id}
              id="top-pick"
              className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card"
            >
              <div className="relative bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950 px-5 pb-5 pt-5 text-white sm:px-7">
                <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-accent-400 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-forest-950">
                  <Trophy size={11} /> {pick.badge}
                </span>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-[20px] font-extrabold text-accent-400">
                  #{pick.rank}
                </span>
                <p className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-white/60">
                  {pick.category}
                </p>
                <h3 className="mt-1 text-[24px] font-extrabold leading-tight sm:text-3xl">
                  {pick.title}
                </h3>
                <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-white/80">
                  {pick.verdict}
                </p>
              </div>

              <div className="p-4 sm:p-6">
                {/* Problem → Solution */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-2xl bg-red-50 px-4 py-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-red-500">
                      The problem
                    </p>
                    <p className="mt-1 text-[13.5px] font-semibold leading-relaxed text-slate-700">
                      {pick.problem}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-brand-50 px-4 py-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-700">
                      The solution
                    </p>
                    <p className="mt-1 text-[13.5px] font-semibold leading-relaxed text-slate-700">
                      {pick.solution}
                    </p>
                  </div>
                </div>

                <ul className="mt-4 space-y-1.5">
                  {pick.benefits.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-[13.5px] font-semibold text-slate-700">
                      <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                        <Check size={11} strokeWidth={3} />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[12px] font-extrabold uppercase tracking-widest text-forest-950">
                      Best for
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {pick.bestFor.map((b) => (
                        <li key={b} className="flex items-start gap-1.5 text-[13px] text-slate-600">
                          <Check size={14} className="mt-0.5 shrink-0 text-brand-600" strokeWidth={3} /> {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[12px] font-extrabold uppercase tracking-widest text-forest-950">
                      Skip if
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {pick.notFor.map((b) => (
                        <li key={b} className="flex items-start gap-1.5 text-[13px] text-slate-600">
                          <X size={14} className="mt-0.5 shrink-0 text-red-400" strokeWidth={3} /> {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <a
                  href={pick.href}
                  target="_blank"
                  rel="nofollow sponsored noopener noreferrer"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-forest-900 px-5 py-4 text-[15.5px] font-extrabold text-white transition-colors hover:bg-forest-800 active:scale-[.99]"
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

        <p className="mt-3 text-center text-[13px] font-semibold text-slate-500">
          More ranked finds are being added — save this page and check back.
        </p>

        {/* Categories — board style */}
        <h2 className="mt-8 text-xl font-extrabold tracking-tight text-forest-950 sm:text-2xl">
          Browse by board
        </h2>
        <p className="mt-1 text-[13.5px] text-slate-500">
          The same boards you follow on Pinterest, rounded up here.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {CATEGORIES.map(({ icon: Icon, label, note, tag }) => (
            <div
              key={label}
              className="relative rounded-2xl border border-slate-100 bg-white p-3.5 shadow-card sm:p-5"
            >
              <span className="absolute right-3 top-3 rounded-full bg-accent-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-accent-600">
                {tag}
              </span>
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                <Icon size={22} />
              </span>
              <h3 className="mt-3 text-[15px] font-extrabold text-forest-950">{label}</h3>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">{note}</p>
            </div>
          ))}
        </div>

        {/* How we pick */}
        <section className="mt-8 rounded-3xl bg-forest-950 px-5 py-6 text-white sm:px-8">
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">How we pick</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ['1', 'Problem first', 'Every roundup starts with a real everyday problem, not a product.'],
              ['2', 'Practical over hype', 'We favour simple, useful finds that earn their space at home.'],
              ['3', 'You buy on Amazon', 'Price, checkout, delivery and returns are handled by Amazon.'],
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
            href={top.href}
            target="_blank"
            rel="nofollow sponsored noopener noreferrer"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent-400 px-5 py-3.5 text-[15px] font-extrabold text-forest-950 transition-colors hover:bg-accent-500 sm:w-auto"
          >
            See the #1 pick on Amazon <ArrowRight size={16} />
          </a>
        </section>

        {/* FAQ */}
        <h2 className="mt-8 text-xl font-extrabold tracking-tight text-forest-950 sm:text-2xl">
          Questions
        </h2>
        <div className="mt-3 space-y-2.5">
          {FAQS.map(([q, a]) => (
            <div key={q} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-card">
              <h3 className="text-[14.5px] font-extrabold text-forest-950">{q}</h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{a}</p>
            </div>
          ))}
        </div>

        <p className="mt-5 text-[11.5px] leading-relaxed text-slate-500">
          Prices and availability on Amazon can change at any time — always
          check the Amazon page before you buy. RibhLife may earn a commission
          from qualifying purchases made through links on this page, at no
          extra cost to you. #ad #CommissionsEarned
        </p>
      </div>
    </div>
  );
}
