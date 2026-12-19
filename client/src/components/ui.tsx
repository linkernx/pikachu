import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ShieldCheck, Store, ExternalLink, SearchX, Eye, EyeOff, Shirt, Sparkles, Baby, Snowflake, PlugZap, Smartphone, CookingPot, WashingMachine, HeartPulse, Watch, ShoppingBag, Footprints, MoonStar, BookOpen, Dumbbell, Package, BadgePercent, LayoutGrid } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { APPLE_EASE } from './motion';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
// demo_mode gating

export function Logo({ size = 'md', light = false }: { size?: 'sm' | 'md' | 'lg'; light?: boolean }) {
  /* Awin-like UI (2026-12-19): Huzaif's chosen orange/red folded-ribbon
     R mark (same logo as social profiles) + wordmark. */
  const box = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const text = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-lg' : 'text-[21px]';
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="RibhLife home">
      <img src="/ribhlife-logo-awin.png" alt="" aria-hidden="true"
        className={`${box} shrink-0 rounded-lg bg-white object-cover ring-1 ring-[#d5d9d9]`} />
      <span className={`leading-none ${text} font-extrabold tracking-tight ${light ? 'text-white' : 'text-[#0f1111]'}`}>
        RibhLife
        <span className={`mt-0.5 hidden text-[9.5px] font-semibold tracking-normal normal-case min-[560px]:block ${light ? 'text-[#cccccc]' : 'text-[#565959]'}`}>
          Profit in Every Step
        </span>
      </span>
    </Link>
  );
}

export function LogoMark({ className = 'h-3.5 w-auto' }: { className?: string }) {
  return <img src="/ribhlife-logo-awin.png" alt="" aria-hidden="true" className={`${className} shrink-0 rounded-[3px] object-cover`} />;
}

/* Shop logo: first letter of the shop name, logo style — each shop
   its own gradient (Huzaif 2026-12-19). */
const SHOP_LOGO_GRADIENT: Record<string, string> = {
  'techpulse-bd': 'from-[#2563eb] to-[#37475a]',
  'rannaghor-hub': 'from-[#f08804] to-[#dc2626]',
  'ghursaj': 'from-[#059669] to-[#0d9488]',
  'glownext-bd': 'from-[#db2777] to-[#232f3e]',
  'deshattire': 'from-[#37475a] to-[#db2777]',
  'urbanthread-bd': 'from-[#0f1111] to-[#232f3e]',
  'chotemoni': 'from-[#f59e0b] to-[#f08804]',
  'carrycraft': 'from-[#b45309] to-[#92400e]',
  'fitmove-bd': 'from-[#16a34a] to-[#65a30d]',
  'sheetbazar-bd': 'from-[#0284c7] to-[#2563eb]',
};
/* Pinterest first-letter logo marks (Huzaif 2026-12-19), cropped to the
   mark only in client/public/shop-logos/. Shops without a downloaded
   mark yet (GlowNext BD, ChoteMoni) keep the gradient letter below. */
const SHOP_LOGO_IMAGE: Record<string, string> = {
  'techpulse-bd': '/shop-logos/techpulse-bd.jpg',
  'rannaghor-hub': '/shop-logos/rannaghor-hub.jpg',
  'ghursaj': '/shop-logos/ghursaj.jpg',
  'deshattire': '/shop-logos/deshattire.jpg',
  'urbanthread-bd': '/shop-logos/urbanthread-bd.jpg',
  'carrycraft': '/shop-logos/carrycraft.jpg',
  'fitmove-bd': '/shop-logos/fitmove-bd.jpg',
  'sheetbazar-bd': '/shop-logos/sheetbazar-bd.jpg',
};
export function ShopLogo({ name, slug, size = 'md' }: { name: string; slug?: string; size?: 'xs' | 'sm' | 'md' | 'lg' }) {
  const box = size === 'xs' ? 'h-6 w-6 rounded-lg text-[12px]' : size === 'lg' ? 'h-14 w-14 rounded-2xl text-[26px]' : size === 'sm' ? 'h-10 w-10 rounded-xl text-[18px]' : 'h-11 w-11 rounded-xl text-[20px]';
  const img = slug ? SHOP_LOGO_IMAGE[slug] : undefined;
  if (img) {
    return <img src={img} alt="" aria-hidden className={`shrink-0 bg-white object-cover shadow-md ring-1 ring-black/5 ${box}`} />;
  }
  const grad = (slug && SHOP_LOGO_GRADIENT[slug]) || 'from-[#37475a] to-[#f08804]';
  const letter = (name || 'R').trim().charAt(0).toUpperCase() || 'R';
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden bg-gradient-to-br font-black tracking-tight text-white shadow-md ring-1 ring-black/5 ${box} ${grad}`}>
      <span className="absolute -right-2 -top-3 h-7 w-7 rotate-45 bg-white/20" />
      <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
      <span className="relative drop-shadow-sm">{letter}</span>
      <span className="absolute bottom-1 right-1.5 h-1.5 w-1.5 rounded-full bg-white/85" />
    </span>
  );
}

export function CategoryIcon({ slug, size = 18, className = '' }: { slug?: string; size?: number; className?: string }) {
  const icons: Record<string, any> = {
    'mens-fashion': Shirt, 'womens-fashion': Sparkles, 'kids-baby': Baby,
    'winter-collection': Snowflake, electronics: PlugZap, 'electronics-gadgets': PlugZap,
    'mobile-accessories': Smartphone, 'home-kitchen': CookingPot, 'home-appliances': WashingMachine,
    'beauty-care': Sparkles, 'beauty-personal-care': Sparkles, 'health-fitness': HeartPulse,
    watches: Watch, bags: ShoppingBag, shoes: Footprints, islamic: MoonStar,
    books: BookOpen, sports: Dumbbell, daily: Package, special: BadgePercent
  };
  const Icon = icons[slug || ''] || LayoutGrid;
  return <Icon size={size} strokeWidth={2} className={className} aria-hidden />;
}

export function Price({ value, old, size = 'md' }: { value: number; old?: number | null; size?: 'sm' | 'md' | 'lg' }) {
  const { fmt } = useLang();
  const cls = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-sm' : 'text-base';
  return (
    <span className="flex flex-wrap items-baseline gap-1.5">
      <span className={`${cls} font-extrabold text-[#0f1111]`}>{fmt(value)}</span>
      {old && old > value ? <span className="font-baloo text-sm font-semibold text-[#565959] line-through decoration-1">{fmt(old)}</span> : null}
    </span>
  );
}

export function TypeBadge({ type }: { type: 'direct' | 'affiliate' | string }) {
  const { t } = useLang();
  if (type === 'direct') {
    return (
      <span className="chip bg-forest-50 text-forest-800 ring-1 ring-inset ring-forest-600/15">
        <LogoMark /> {t('home.labelStore')}
      </span>
    );
  }
  return (
    <span className="chip bg-accent-50 text-accent-700 ring-1 ring-inset ring-accent-500/20">
      <ExternalLink size={11} strokeWidth={2.5} /> {t('home.labelPartner')}
    </span>
  );
}

/* pctOnly: card badge shows the % alone (e.g. "💰 ১০%") — the taka amount
   still appears on the product page / checkout / wallet, just not on the card. */
export function CashbackChip({ amount, price, pctOnly }: { amount: number; price?: number; pctOnly?: boolean }) {
  const { fmt, lang, t } = useLang();
  if (!amount) return null;
  const pct = price && price > 0 ? Math.round((amount / price) * 100) : null;
  const pctNum = pct === null ? '' : pct.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US');
  const label = pct === null ? t('c.cashback') : `${pctNum}% ${t('c.cashback')}`;
  if (pctOnly) return <span className="text-[10.5px] font-bold text-[#f08804]">{label}</span>;
  return <span className="chip bg-[#fef8f2] text-[#c7511f] ring-1 ring-inset ring-[#fbd8b4]">{label}</span>;
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-orange-50 text-orange-700 ring-[#f08804]/25',
  pending_payment: 'bg-orange-50 text-orange-700 ring-[#f08804]/25',
  payment_verification: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  submitted: 'bg-[#eaeded] text-[#565959] ring-[#d5d9d9]',
  pending_verification: 'bg-orange-50 text-orange-700 ring-[#f08804]/25',
  under_review: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  commission_confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  cashback_approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  cashback_credited: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  processing: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  shipped: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  paid: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  rejected: 'bg-red-50 text-red-600 ring-red-600/15',
  cancelled: 'bg-[#eaeded] text-[#565959] ring-[#d5d9d9]',
  returned: 'bg-orange-50 text-orange-700 ring-[#f08804]/25',
  reversed: 'bg-red-50 text-red-600 ring-red-600/15',
  commission_reversed: 'bg-red-50 text-red-600 ring-red-600/15',
  unable_to_verify: 'bg-orange-50 text-orange-700 ring-[#f08804]/25'
};

export function StatusChip({ status, label }: { status: string; label?: string }) {
  const { t } = useLang();
  const cls = STATUS_STYLES[status] || 'bg-[#eaeded] text-[#565959] ring-[#d5d9d9]';
  const text = label || (t(`o.status.${status}`) !== `o.status.${status}` ? t(`o.status.${status}`) : t(`dr.status.${status}`) !== `dr.status.${status}` ? status.replaceAll('_', ' ') : status.replaceAll('_', ' '));
  return <span className={`chip whitespace-nowrap ring-1 ring-inset ${cls}`}>{text}</span>;
}

export function SectionHead({ title, sub, link, linkLabel }: { title: string; sub?: string; link?: string; linkLabel?: string }) {
  const { t } = useLang();
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-[#565959]">{sub}</p>}
      </div>
      {link && (
        <Link to={link} className="shrink-0 rounded-[14px] px-3 py-1.5 text-[13px] font-bold text-[#232f3e] hover:bg-[#eaeded]">
          {linkLabel || t('c.viewAll')} →
        </Link>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', h);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
    {open && (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <motion.div className="absolute inset-0 bg-[#131921]/55 backdrop-blur-[2px]" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.25, ease: APPLE_EASE }} />
      <motion.div className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
        initial={{ opacity: 0, y: 72, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 48, scale: 0.96 }}
        transition={{ duration: 0.55, ease: APPLE_EASE }}>
        {title && (
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-lg font-extrabold text-forest-900">{title}</h3>
            <button onClick={onClose} className="rounded-[14px] p-1.5 text-[#565959] hover:bg-[#eaeded] hover:text-[#0f1111]" aria-label="Close">
              <X size={18} />
            </button>
          </div>
        )}
        {children}
      </motion.div>
    </div>
    )}
    </AnimatePresence>
  );
}

export function EmptyState({ icon, title, sub, action }: { icon?: React.ReactNode; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d5d9d9] bg-[#eaeded]/70 px-6 py-14 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-[#232f3e] shadow-card">{icon || <SearchX size={22} />}</div>
      <p className="font-bold text-[#0f1111]">{title}</p>
      {sub && <p className="mt-1 max-w-sm text-sm text-[#565959]">{sub}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useLang();
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm font-medium text-[#565959]">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#d5d9d9] border-t-[#232f3e]" />
      {label || t('c.loading')}
    </div>
  );
}

export function DemoBanner() {
  const site = useSite();
  const rawDemo: any = site?.settings?.demo_mode;
  const isDemo = rawDemo === true || rawDemo === 'true';
  /*
   * HARD GUARD (bug fix): while demo mode is OFF this component must render
   * NOTHING — no banner, no checkout notice, no "test orders / no real money"
   * line. The old copy was removed entirely rather than hidden, so it can never
   * reappear from a stale string. Any demo-only disclosure must be added back
   * inside the `isDemo` branch below and nowhere else.
   */
  if (!isDemo) return null;
  return (
    <div className="border-b border-[#fbd8b4] bg-orange-50 px-3 py-1.5 text-center text-[11px] font-semibold text-orange-700">
      Demo mode is on — some data is sample data.
    </div>
  );
}

export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const { className = 'input', ...rest } = props;
  return (
    <div className="relative">
      <input {...rest} className={`${className} pr-11`} type={show ? 'text' : 'password'} />
      <button type="button" tabIndex={-1} onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-[14px] text-[#565959] hover:bg-[#eaeded] hover:text-[#0f1111]">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function Field({ label, error, children, hint }: { label: string; error?: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-[11px] text-[#565959]">{hint}</p>}
      {error && <p className="mt-1 text-[11px] font-semibold text-red-600">{error}</p>}
    </div>
  );
}

export function TrustNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-2xl bg-[#eaeded] px-4 py-3 text-[12px] leading-relaxed text-[#0f1111] ring-1 ring-inset ring-[#d5d9d9]">
      <ShieldCheck size={16} className="mt-0.5 shrink-0" /> <div>{children}</div>
    </div>
  );
}

export function ImageWithFallback({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [err, setErr] = useState(false);
  if (err || !src) {
    return (
      <div className={`grid place-items-center bg-gradient-to-br from-[#eaeded] to-[#f0f2f2] ${className}`}>
        <svg viewBox="0 0 24 24" className="h-8 w-8 text-[#007185]" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" />
        </svg>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={className} onError={() => setErr(true)} />;
}
