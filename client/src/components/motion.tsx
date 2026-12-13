import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type Variants } from 'framer-motion';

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
