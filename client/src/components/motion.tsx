import React, { useEffect, useRef, useState } from 'react';
import { animate, useInView, useMotionValue, useReducedMotion, type Variants } from 'framer-motion';

/* Framer Motion — Apple/SaaS feel (2026-12-13, Huzaif): one soft ease
   everywhere, light transform/opacity only, green + gold, cashback %
   only in public copy. Reduced-motion is honoured by MotionConfig
   (App) plus explicit checks in the counter below. */
export const APPLE_EASE = [0.22, 1, 0.36, 1] as const;

export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } }
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: APPLE_EASE } }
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

/* Premium scroll reveal (Apple / SaaS style): content rises, scales a
   touch and settles with a long, soft ease as it enters the viewport.
   Runs once per element, then unobserves. Honours prefers-reduced-motion
   (content is shown immediately, no transform). */
export function Reveal({
  children,
  delay = 0,
  blur = false,
  className = ''
}: {
  children: React.ReactNode;
  delay?: number;
  blur?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        // Once only: never toggle back off. Repeating reveal on scroll
        // in/out caused visible flicker, especially around product rails.
        if (entries.some(entry => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px 60px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${blur ? 'reveal-blur' : ''} ${visible ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: visible ? `${delay}ms` : '0ms' }}
    >
      {children}
    </div>
  );
}

/* Site-wide SaaS/Apple motion (2026-12-13): every page gets the same
   soft rise-and-settle reveal without touching each page. Watches the
   DOM for new content (route changes, async lists), tags sections /
   cards / headings, and reveals each once as it scrolls into view,
   with a small stagger between siblings. Skips anything already
   wrapped in <Reveal>, fixed/sticky bars, and header/footer/nav.
   Transform/opacity only; honours prefers-reduced-motion. */
const AUTO_SELECTOR =
  'main section, main .card, main .dz-section, main form, main h1, main h2, .dash-ui .rounded-2xl';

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
            (entry.target as HTMLElement).classList.add('is-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px 40px 0px' }
    );

    const tag = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(AUTO_SELECTOR).forEach(el => {
        if (el.dataset.saasTagged) return;
        if (el.closest('.reveal, header, footer, nav')) return;
        // A transformed ancestor would drag fixed bars with it.
        if (el.querySelector('.dz-stickybar')) return;
        el.dataset.saasTagged = '1';
        // Gentle stagger: position among tagged siblings, capped.
        const siblings = el.parentElement
          ? Array.from(el.parentElement.children).filter(
              c => (c as HTMLElement).dataset?.saasTagged
            )
          : [];
        el.style.transitionDelay = `${Math.min(siblings.length, 5) * 60}ms`;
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
