import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ShieldCheck, Store, ExternalLink, SearchX, Eye, EyeOff, Shirt, Sparkles, Baby, Snowflake, PlugZap, Smartphone, CookingPot, WashingMachine, HeartPulse, Watch, ShoppingBag, Footprints, MoonStar, BookOpen, Dumbbell, Package, BadgePercent, LayoutGrid } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { APPLE_EASE } from './motion';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
// demo_mode gating

export function Logo({ size = 'md', light = false }: { size?: 'sm' | 'md' | 'lg'; light?: boolean }) {
  const h = size === 'lg' ? 'h-12' : size === 'sm' ? 'h-7 max-w-[132px] sm:h-8 sm:max-w-none' : 'h-8 max-w-[150px] min-[430px]:h-10 min-[430px]:max-w-none';
  const text = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-lg' : 'text-xl';
  if (light) {
    // Dark backgrounds (admin/footer): the NEW full RibhLife logo on a
    // white pill so green+gold stay true (Huzaif 2026-12-13: admin e
    // purono logo, notun logo boshao).
    return (
      <Link to="/" className="flex shrink-0 items-center rounded-lg bg-white px-2 py-1" aria-label="RibhLife home">
        <img src="/ribhlife-logo-v4.png" alt="RibhLife — Profit in Every Step" className={`${h} w-auto`} />
      </Link>
    );
  }
  // Light backgrounds: the full lockup (RL mark + "RibhLife" wordmark + tagline).
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="RibhLife home">
      <img src="/ribhlife-logo-v4.png" alt="RibhLife — Profit in Every Step" className={`${h} w-auto`} />
    </Link>
  );
}

export function LogoMark({ className = 'h-3.5 w-auto' }: { className?: string }) {
  return <img src="/ribhlife-mark-v3.png" alt="" aria-hidden="true" className={`${className} shrink-0 object-contain`} />;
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
      <span className={`${cls} font-extrabold text-slate-900`}>{fmt(value)}</span>
      {old && old > value ? <span className="font-baloo text-sm font-semibold text-slate-500 line-through decoration-1">{fmt(old)}</span> : null}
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

/* pctOnly: card badge shows the % alone (e.g. "💰 ১০ পার্সেন্ট") — the taka amount
   still appears on the product page / checkout / wallet, just not on the card. */
export function CashbackChip({ amount, price, pctOnly }: { amount: number; price?: number; pctOnly?: boolean }) {
  const { fmt, lang, t } = useLang();
  if (!amount) return null;
  const pct = price && price > 0 ? Math.round((amount / price) * 100) : null;
  const pctNum = pct === null ? '' : pct.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US');
  const label = pct === null ? t('c.cashback') : lang === 'bn' ? `${pctNum} পার্সেন্ট ${t('c.cashback')}` : `${pctNum}% ${t('c.cashback')}`;
  if (pctOnly) return <span className="text-[10.5px] font-bold text-[#0a5a3c]">{label}</span>;
  return <span className="chip bg-[#eef6f0] text-[#0a5a3c] ring-1 ring-inset ring-amber-200">{label}</span>;
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  pending_payment: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  payment_verification: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  submitted: 'bg-slate-100 text-slate-600 ring-slate-500/15',
  pending_verification: 'bg-amber-50 text-amber-700 ring-amber-600/15',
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
  cancelled: 'bg-slate-100 text-slate-500 ring-slate-400/15',
  returned: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  reversed: 'bg-red-50 text-red-600 ring-red-600/15',
  commission_reversed: 'bg-red-50 text-red-600 ring-red-600/15',
  unable_to_verify: 'bg-amber-50 text-amber-700 ring-amber-600/15'
};

export function StatusChip({ status, label }: { status: string; label?: string }) {
  const { t } = useLang();
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-600 ring-slate-400/15';
  const text = label || (t(`o.status.${status}`) !== `o.status.${status}` ? t(`o.status.${status}`) : t(`dr.status.${status}`) !== `dr.status.${status}` ? status.replaceAll('_', ' ') : status.replaceAll('_', ' '));
  return <span className={`chip whitespace-nowrap ring-1 ring-inset ${cls}`}>{text}</span>;
}

export function SectionHead({ title, sub, link, linkLabel }: { title: string; sub?: string; link?: string; linkLabel?: string }) {
  const { t } = useLang();
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-slate-500">{sub}</p>}
      </div>
      {link && (
        <Link to={link} className="shrink-0 rounded-lg px-2 py-1 text-[13px] font-bold text-brand-700 hover:bg-brand-50">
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
      <motion.div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose}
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
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-14 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-slate-400 shadow-card">{icon || <SearchX size={22} />}</div>
      <p className="font-bold text-slate-700">{title}</p>
      {sub && <p className="mt-1 max-w-sm text-sm text-slate-500">{sub}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  const { t } = useLang();
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm font-medium text-slate-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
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
    <div className="border-b border-amber-200/60 bg-amber-50 px-3 py-1.5 text-center text-[11px] font-semibold text-amber-800">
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
      <button type="button" tabIndex={-1} onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">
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
      {hint && !error && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="mt-1 text-[11px] font-semibold text-red-600">{error}</p>}
    </div>
  );
}

export function TrustNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-forest-50 px-3 py-2.5 text-[12px] leading-relaxed text-forest-900">
      <ShieldCheck size={16} className="mt-0.5 shrink-0" /> <div>{children}</div>
    </div>
  );
}

export function ImageWithFallback({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [err, setErr] = useState(false);
  if (err || !src) {
    return (
      <div className={`grid place-items-center bg-gradient-to-br from-brand-50 to-emerald-50 ${className}`}>
        <svg viewBox="0 0 24 24" className="h-8 w-8 text-brand-500" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" />
        </svg>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={className} onError={() => setErr(true)} />;
}
