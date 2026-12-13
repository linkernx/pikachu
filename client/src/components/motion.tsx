import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue, type Variants } from 'framer-motion';

/* Framer Motion — Apple/SaaS feel (2026-12-13, Huzaif): one soft ease
   everywhere, light transform/opacity only, green + gold, cashback %
   only in public copy. Reduced-motion is honoured by MotionConfig
   (App) plus explicit checks in the counter below. */
export const APPLE_EASE = [0.16, 1, 0.3, 1] as const;

/* VISIBLE premium (2026-12-13, Huzaif: "animation dekha jay na"):
   the old 18-22px / 3px moves were invisible on a phone. Now every
   entrance travels 40-60px with scale + blur and a long Apple ease,
   so it is clearly seen, yet still smooth — no cartoon bounce. */
export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.14, delayChildren: 0.08 } }
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 42, scale: 0.97, filter: 'blur(6px)' },
  show: {
    opacity: 1, y: 0, scale: 1, filter: 'blur(0px)',
    transition: { duration: 0.85, ease: APPLE_EASE }
  }
};

/* Wallet counter: counts up smoothly when scrolled into view (and when
   the value changes). Own-wallet taka is fine here — this is only used
   inside the customer's own dashboard/referral box, never public copy. */
export function AnimatedCounter({
  value,
  format,
  duration = 1.1
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(0);
  const mv = useMotionValue(0);

  useEffect(() => mv.on('change', v => setDisplay(v)), [mv]);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration, ease: APPLE_EASE });
    return () => controls.stop();
  }, [inView, value, duration, reduce, mv]);

  return <span ref={ref}>{format(display)}</span>;
}

/* Premium scroll reveal — real Framer Motion (2026-12-13, Huzaif:
   "animation dekha jay na"). Content rises 56px, scales .94 -> 1 and
   un-blurs over .9s with the Apple ease as it enters the viewport, so
   the motion is unmistakable on a phone. Once only. Reduced-motion
   users get the content immediately (MotionConfig + check below). */
export function Reveal({
  children,
  delay = 0,
  blur = false,
  noBlur = false,
  className = ''
}: {
  children: React.ReactNode;
  delay?: number;
  blur?: boolean;
  /* Product-showing areas (Huzaif 2026-12-13): rise/scale only, no blur. */
  noBlur?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={`reveal-wrap ${className}`}>{children}</div>;
  return (
    <motion.div
      className={`reveal-wrap ${className}`}
      initial={{ opacity: 0, y: 56, scale: 0.94, ...(noBlur ? {} : { filter: blur ? 'blur(10px)' : 'blur(6px)' }) }}
      whileInView={{ opacity: 1, y: 0, scale: 1, ...(noBlur ? {} : { filter: 'blur(0px)' }) }}
      viewport={{ once: true, margin: '-6% 0px -6% 0px' }}
      transition={{ duration: 0.9, delay: delay / 1000, ease: APPLE_EASE }}
    >
      {children}
    </motion.div>
  );
}

/* Site-wide SaaS/Apple motion (2026-12-13): every page gets the same
   soft rise-and-settle reveal without touching each page. Watches the
   DOM for new content (route changes, async lists), tags sections /
   cards / headings, and reveals each once as it scrolls into view,
   with a small stagger between siblings. Skips anything already
   wrapped in <Reveal>, fixed/sticky bars, and header/footer/nav.
   Transform/opacity only; honours prefers-reduced-motion. */
/* Every page, every place (Huzaif 2026-12-13: "sob jaigai animation
   dete"): sections, all card shapes (incl. arbitrary rounded-[20px]
   tiles), tables, articles, headings, forms, dashboard + admin rows
   and the footer columns. Product cards (.dz-card) animate themselves
   with Framer whileInView, so they are not tagged here. */
const AUTO_SELECTOR =
  'main section, main .card, main .dz-section, main form, main h1, main h2, main h3, ' +
  'main article, main figure, main blockquote, main .table-wrap, main .rounded-2xl, ' +
  'main .rounded-3xl, main [class*="rounded-[1"], main [class*="rounded-[2"], ' +
  '.dash-ui .rounded-2xl, footer .container-app > *';
const CARD_LIKE = '.card, .rounded-2xl, .rounded-3xl, [class*="rounded-[1"], [class*="rounded-[2"], .table-wrap, article, form, .dz-card';

export function AutoReveal() {
  useEffect(() => {
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            el.classList.add('is-visible');
            io.unobserve(el);
            // Clear the stagger delay + will-change after the entrance
            // so hover/press transitions are never delayed afterwards.
            window.setTimeout(() => {
              el.style.transitionDelay = '';
              el.classList.add('saas-done');
            }, 1400);
          }
        }
      },
      { threshold: 0.03, rootMargin: '0px 0px -6% 0px' }
    );

    const tag = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(AUTO_SELECTOR).forEach(el => {
        if (el.dataset.saasTagged) return;
        if (el.closest('.reveal, .reveal-wrap, .apple-story, header, nav')) return;
        if (el.parentElement?.closest('[data-saas-tagged]')) return;
        // A section full of cards: let each card rise on its own
        // (staggered) instead of the whole block moving as one.
        if (el.tagName === 'SECTION' && el.querySelector(CARD_LIKE)) return;
        // A transformed ancestor would drag fixed bars with it.
        if (el.querySelector('.dz-stickybar')) return;
        el.dataset.saasTagged = '1';
        // Gentle stagger: position among tagged siblings, capped.
        const siblings = el.parentElement
          ? Array.from(el.parentElement.children).filter(
              c => (c as HTMLElement).dataset?.saasTagged
            )
          : [];
        el.style.transitionDelay = `${Math.min(siblings.length, 6) * 110}ms`;
        el.classList.add('saas-reveal');
        io.observe(el);
      });
    };

    tag(document);
    let queued = false;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        tag(document);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  return null;
}

/* Gold scroll-progress bar, every page (Apple reading-progress feel). */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-[#07402c] via-[#0a7a4d] to-[#c9a24b]" style={{ scaleX }} />;
}

function StoryBeat({ p, range, icon, title, sub }: { p: MotionValue<number>; range: [number, number]; icon: string; title: string; sub: string }) {
  const [a, b] = range;
  const mid = (a + b) / 2;
  const opacity = useTransform(p, [a, a + 0.08, b - 0.08, b], [0, 1, 1, 0]);
  const y = useTransform(p, [a, mid, b], [70, 0, -70]);
  const scale = useTransform(p, [a, mid, b], [0.92, 1, 0.94]);
  const filter = useTransform(p, [a, a + 0.08, b - 0.08, b], ['blur(10px)', 'blur(0px)', 'blur(0px)', 'blur(10px)']);
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center" style={{ opacity, y, scale, filter }}>
      <span className="grid h-20 w-20 place-items-center rounded-[26px] bg-white/15 text-4xl shadow-2xl ring-1 ring-white/40 backdrop-blur-xl">{icon}</span>
      <h3 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">{title}</h3>
      <p className="mt-2 max-w-md text-sm font-medium text-emerald-50/85 sm:text-base">{sub}</p>
    </motion.div>
  );
}

/* Apple pinned scroll-story (Huzaif: "ja ja hoi sob koro"): the section
   pins (sticky) while scroll scrubs three beats — Shop -> Cashback % ->
   Wallet — over parallax glass orbs, a tilting glass wallet card with a
   shine sweep, a counting cashback % and a gold progress line.
   Cashback is % only. Light: transform/opacity/filter, no images. */
export function AppleStory({ lang, maxPct = 16 }: { lang: string; maxPct?: number }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.5 });
  const orbY = useTransform(p, [0, 1], [-60, 90]);
  const orb2Y = useTransform(p, [0, 1], [80, -70]);
  const cardRotate = useTransform(p, [0, 0.5, 1], [-7, 0, 7]);
  const cardY = useTransform(p, [0, 0.5, 1], [46, 0, -46]);
  const shineX = useTransform(p, [0, 1], ['-130%', '130%']);
  const bn = lang === 'bn';
  const beats = bn
    ? [
        { icon: '🛍️', title: 'কেনাকাটা করুন', sub: 'নিজের স্টোর আর পার্টনার ডিল — এক জায়গায় সব পণ্য' },
        { icon: '💸', title: 'ক্যাশব্যাক % পান', sub: 'প্রতিটা অর্ডারেই ক্যাশব্যাক %, ডেলিভারির পর ওয়ালেটে' },
        { icon: '👛', title: 'ওয়ালেটে জমা', sub: 'বন্ধুকে রেফার করুন, আরও ক্যাশব্যাক % আয় করুন' }
      ]
    : [
        { icon: '🛍️', title: 'Shop', sub: 'Our store and partner deals — everything in one place' },
        { icon: '💸', title: 'Earn Cashback %', sub: 'Cashback % on every order, credited after delivery' },
        { icon: '👛', title: 'Wallet grows', sub: 'Refer friends and earn even more cashback %' }
      ];
  return (
    <section ref={ref} className="apple-story relative mt-10 h-[240vh]" aria-label={bn ? 'রিবহলাইফ কীভাবে কাজ করে' : 'How RibhLife works'}>
      <div className="sticky top-16 flex h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-gradient-to-b from-[#07402c] via-[#064e3b] to-[#022c22] sm:top-20">
        <motion.span aria-hidden className="absolute -left-16 top-10 h-64 w-64 rounded-full bg-[#c9a24b]/25 blur-3xl" style={{ y: orbY }} />
        <motion.span aria-hidden className="absolute -right-16 bottom-10 h-72 w-72 rounded-full bg-emerald-400/25 blur-3xl" style={{ y: orb2Y }} />
        {/* Small premium wallet card behind the beats (Huzaif: aro chuto
            + unique) — credit-card ratio, deep-green foil with gold
            guilloche rings, RL mark, gold chip, contactless arcs. */}
        <motion.div aria-hidden className="absolute aspect-[1.58] w-[70%] max-w-[320px] overflow-hidden rounded-[22px] bg-gradient-to-br from-[#0a7a4d]/70 via-[#07402c]/80 to-[#022c22]/90 shadow-[0_24px_50px_-12px_rgba(0,0,0,0.55)] ring-1 ring-[#c9a24b]/60 backdrop-blur-2xl"
          style={{ rotate: cardRotate, y: cardY }}>
          {/* Gold guilloche rings, top-right */}
          <span className="absolute -right-10 -top-14 h-40 w-40 rounded-full border border-[#c9a24b]/35" />
          <span className="absolute -right-4 -top-8 h-28 w-28 rounded-full border border-[#c9a24b]/25" />
          <span className="absolute right-2 top-0 h-16 w-16 rounded-full border border-[#c9a24b]/20" />
          <span className="absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-[#c9a24b]/15 blur-2xl" />
          <motion.span className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent" style={{ x: shineX }} />
          {/* Top row: RL mark + name, contactless arcs */}
          <span className="absolute left-4 top-3.5 flex items-center gap-2">
            <img src="/ribhlife-mark.webp" alt="" className="h-7 w-7 rounded-full bg-white/95 object-contain p-0.5 ring-1 ring-[#c9a24b]/70" />
            <span className="leading-tight">
              <span className="block text-[13px] font-extrabold tracking-wide text-white">RibhLife Wallet</span>
              <span className="block text-[8px] font-bold uppercase tracking-[0.18em] text-[#e8cf8f]">Profit in Every Step</span>
            </span>
          </span>
          <svg className="absolute right-4 top-4 h-5 w-5 text-[#e8cf8f]/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 8.5a5 5 0 0 1 0 7" /><path d="M9.5 6a9 9 0 0 1 0 12" /><path d="M13 3.5a13 13 0 0 1 0 17" />
          </svg>
          {/* Gold chip */}
          <span className="absolute left-4 top-[44%] grid h-7 w-10 place-items-center overflow-hidden rounded-md bg-gradient-to-br from-amber-200 via-[#c9a24b] to-amber-600 shadow-inner ring-1 ring-amber-900/30">
            <span className="h-px w-full bg-amber-900/40" />
            <span className="absolute h-full w-px bg-amber-900/40" />
          </span>
          {/* Bottom row: masked number + cashback pill */}
          <span className="absolute bottom-3.5 left-4 text-[11px] font-bold tracking-[0.22em] text-white/75">•••• RL</span>
          <span className="absolute bottom-3 right-3 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 px-2.5 py-0.5 text-[12px] font-extrabold text-[#07402c] shadow">
            <AnimatedCounter value={maxPct} format={n => `${Math.round(n)}%`} /> {bn ? 'পর্যন্ত ক্যাশব্যাক' : 'cashback'}
          </span>
        </motion.div>
        {beats.map((b, i) => (
          <StoryBeat key={b.title} p={p} range={[i / 3, (i + 1) / 3]} {...b} />
        ))}
        {/* Gold progress line + dots */}
        <div className="absolute bottom-10 left-1/2 w-44 -translate-x-1/2">
          <div className="h-1 overflow-hidden rounded-full bg-white/20">
            <motion.div className="h-full origin-left rounded-full bg-gradient-to-r from-amber-300 to-yellow-500" style={{ scaleX: p }} />
          </div>
          <p className="mt-2 text-center text-[11px] font-bold text-emerald-50/70">{bn ? 'স্ক্রল করুন ↓' : 'Scroll ↓'}</p>
        </div>
      </div>
    </section>
  );
}
