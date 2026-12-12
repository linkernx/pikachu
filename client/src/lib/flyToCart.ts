/* Daraz-style fly-to-cart: product image flies into the header cart icon.
   Transform/opacity only (WAAPI), skipped for reduced motion. */
export function flyToCart(sourceEl: Element | null, imageSrc?: string) {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = document.querySelector('[data-cart-target]');
    if (!target) return;
    const t = target.getBoundingClientRect();
    const s = sourceEl?.getBoundingClientRect();
    const startX = s ? s.left + s.width / 2 : window.innerWidth / 2;
    const startY = s ? s.top + s.height / 2 : window.innerHeight / 2;
    const size = s ? Math.min(150, Math.max(84, s.width * 0.8)) : 96;

    const el = document.createElement(imageSrc ? 'img' : 'div');
    if (imageSrc) (el as HTMLImageElement).src = imageSrc;
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, {
      position: 'fixed', left: '0', top: '0', width: `${size}px`, height: `${size}px`,
      objectFit: 'cover', borderRadius: '16px', zIndex: '9999', pointerEvents: 'none',
      boxShadow: '0 24px 48px -10px rgba(6,60,42,.6)', border: '3px solid #f59e0b', background: '#064e3b',
      willChange: 'transform, opacity'
    } as CSSStyleDeclaration);
    document.body.appendChild(el);

    const dx = t.left + t.width / 2 - startX;
    const dy = t.top + t.height / 2 - startY;
    const anim = el.animate([
      { transform: `translate(${startX - size / 2}px, ${startY - size / 2}px) scale(1.15) rotate(-4deg)`, opacity: 1, borderRadius: '16px' },
      { transform: `translate(${startX - size / 2 + dx * 0.55}px, ${startY - size / 2 + dy * 0.75 - 120}px) scale(.6) rotate(8deg)`, opacity: .95, offset: .55 },
      { transform: `translate(${startX - size / 2 + dx}px, ${startY - size / 2 + dy}px) scale(.1) rotate(20deg)`, opacity: .3, borderRadius: '50%' }
    ], { duration: 950, easing: 'cubic-bezier(.25,.8,.35,1)' });
    anim.onfinish = () => {
      el.remove();
      target.classList.remove('dz-cart-bump');
      void (target as HTMLElement).offsetWidth;
      target.classList.add('dz-cart-bump');
      setTimeout(() => target.classList.remove('dz-cart-bump'), 650);
    };
    anim.oncancel = () => el.remove();
  } catch { /* animation is decoration only */ }
}
