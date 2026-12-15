import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, ShieldCheck } from 'lucide-react';

/* Real Instagram logo: gradient squircle with the white camera glyph.
   (Lucide's outline icon filled solid white, so it did not look like
   the Instagram logo at all.) */
function InstagramIcon({ size = 32 }: { size?: number }) {
  const gid = React.useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#feda75" />
          <stop offset="35%" stopColor="#fa7e1e" />
          <stop offset="60%" stopColor="#d62976" />
          <stop offset="85%" stopColor="#962fbf" />
          <stop offset="100%" stopColor="#4f5bd5" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="6" fill={`url(#${gid})`} />
      <rect x="6" y="6" width="12" height="12" rx="3.6" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.7" />
      <circle cx="15.9" cy="8.1" r="1.15" fill="#fff" />
    </svg>
  );
}

/* TikTok brand mark (lucide has no TikTok icon) */
function TikTokIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
    </svg>
  );
}
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { Logo } from './ui';

/*
 * Footer: clean white / mint to match the new white homepage design
 * (2026-12-13, Huzaif: footer color change, new white design moto).
 * White -> mint gradient, dark green headings, slate links, gold script.
 * Same content as before (links, support, copyright); long-form legal
 * copy lives on the /legal/* pages.
 */
export default function Footer() {
  const { t, pick, lang } = useLang();
  const site = useSite();
  const cats = (site?.categories || []).slice(0, 6);

  const serviceLinks = [
    { to: '/about', label: t('ft.about') },
    { to: '/cashback', label: t('nav.cashback') },
    { to: '/help', label: t('nav.faq') },
    { to: '/referral', label: t('nav.referral') },
    { to: '/dashboard/orders', label: t('dash.orders') },
    { to: '/dashboard/support', label: lang === 'bn' ? 'কাস্টমার সাপোর্ট' : 'Customer Support' },
    { to: '/legal/returns', label: t('ft.returns') },
    { to: '/legal/terms', label: t('ft.terms') },
    { to: '/legal/privacy', label: t('ft.privacy') }
  ];

  const payBadges = [
    { key: 'cod', labelBn: 'ক্যাশ অন ডেলিভারি', labelEn: 'Cash on Delivery', color: 'bg-[#065f46]' },
    { key: 'bkash', label: 'bKash', color: 'bg-[#e2136e]' },
    { key: 'rocket', label: 'Rocket', color: 'bg-[#8c3494]' }
  ];

  // Real RibhLife social accounts, each in its own brand colour.
  const socials = [
    { href: 'https://www.facebook.com/profile.php?id=61597288111447', label: 'Facebook', Icon: Facebook, bg: '#1877F2', bare: false },
    { href: 'https://www.instagram.com/ribhlife/', label: 'Instagram', Icon: InstagramIcon, bg: 'transparent', bare: true },
    { href: 'https://www.tiktok.com/@ribhlife.com', label: 'TikTok', Icon: TikTokIcon, bg: '#000000', bare: false }
  ];

  return (
    <footer className="mt-10 bg-[#04281c] text-emerald-50/80">
      {/* ---- main footer: four airy columns ---- */}
      <div className="container-app grid grid-cols-2 gap-x-6 gap-y-7 py-8 lg:grid-cols-5 lg:py-11">
        <div className="col-span-2 lg:col-span-1">
          <div className="w-fit rounded-xl bg-white px-3 py-2"><Logo /></div>
          <p className="mt-3 max-w-[240px] text-[12px] leading-relaxed text-emerald-50/70">{lang === 'bn' ? 'কেনাকাটায় ক্যাশব্যাক পার্সেন্টে — Profit in Every Step।' : 'Cashback in percent on your shopping — Profit in Every Step.'}</p>
          <a href="mailto:ribhlife@gmail.com" className="mt-2 inline-block text-[12px] font-bold text-[#e7cf8a]">ribhlife@gmail.com</a>
        </div>
        {/* Customer Service */}
        <div>
          <h4 className="mb-2.5 text-[13.5px] font-extrabold tracking-wide text-white">
            {t('ft.customerService')}
          </h4>
          <ul className="space-y-2.5 text-[11.5px] leading-tight">
            {serviceLinks.map(l => (
              <li key={l.to}>
                <Link to={l.to} className="flex min-h-10 items-center text-emerald-50/70 transition hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Popular categories — desktop only, keeps the mobile footer short */}
        <div className="block">
          <h4 className="mb-2.5 text-[13.5px] font-extrabold tracking-wide text-white">
            {t('ft.popularCategories')}
          </h4>
          <ul className="space-y-2.5 text-[11.5px] leading-none">
            {cats.map(c => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className="flex min-h-10 items-center text-emerald-50/70 transition hover:text-white">
                  {pick(c, 'name')}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Payment methods — desktop only, keeps the mobile footer short */}
        <div className="block">
          <h4 className="mb-2.5 text-[13.5px] font-extrabold tracking-wide text-white">
            {lang === 'bn' ? 'পেমেন্ট' : 'Payment Methods'}
          </h4>
          <div className="flex flex-col items-start gap-2">
            {payBadges.map(b => (
              <span
                key={b.key}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-bold leading-none text-white shadow-sm ${b.color}`}
              >
                <ShieldCheck size={11} className="shrink-0 opacity-90" />
                {b.label || (lang === 'bn' ? b.labelBn : b.labelEn)}
              </span>
            ))}
          </div>
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-emerald-50/60">
            {lang === 'bn' ? 'সব পেমেন্ট ম্যানুয়ালি যাচাই করা হয়।' : 'All payments are verified manually.'}
          </p>
        </div>

        {/* Follow us — desktop only, keeps the mobile footer short */}
        <div className="block">
          <h4 className="mb-2.5 text-[13.5px] font-extrabold tracking-wide text-white">
            {lang === 'bn' ? 'ফলো করুন' : 'Follow Us'}
          </h4>
          <div className="flex items-center gap-3">
            {socials.map(({ href, label, Icon, bg, bare }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className={`grid h-9 w-9 place-items-center text-white transition hover:scale-105 ${bare ? '' : 'rounded-full shadow-sm'}`}
                style={{ background: bg }}
              >
                <Icon size={bare ? 36 : 15} fill="currentColor" />
              </a>
            ))}
          </div>
          <p className="mt-2.5 max-w-[190px] text-[10.5px] leading-relaxed text-emerald-50/60">
            {lang === 'bn'
              ? 'নতুন অফার ও ক্যাশব্যাক আপডেট পেতে ফলো করুন।'
              : 'Follow for new offers and cashback updates.'}
          </p>
        </div>
      </div>

      <div className="container-app border-t border-white/10 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-emerald-50/70">
          <span className="font-extrabold text-white">{lang === 'bn' ? 'সাপোর্ট' : 'Customer Service'}</span>
          <a href="mailto:ribhlife@gmail.com" className="font-bold text-[#e7cf8a]">ribhlife@gmail.com</a>
          <Link to="/dashboard/orders" className="font-semibold hover:text-white">{lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track your order'}</Link>
          <Link to="/legal/returns" className="font-semibold hover:text-white">{lang === 'bn' ? 'রিটার্ন সাহায্য' : 'Help with returns'}</Link>
        </div>
      </div>

      {/* ---- bottom bar: white, hairline divider ---- */}
      <div className="border-t border-white/10 bg-black/20">
        <div className="container-app grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5">
          <p className="text-[11.5px] font-semibold text-emerald-50/70">
            {`© RibhLife ${new Date().getFullYear()} — Profit in Every Step`}
          </p>
          <div className="flex items-center justify-center gap-2">
            {socials.map(({ href, label, Icon, bg, bare }) => (
              <a
                key={`b-${label}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className={`grid h-8 w-8 place-items-center text-white transition hover:scale-105 ${bare ? '' : 'rounded-full shadow-sm'}`}
                style={{ background: bg }}
              >
                <Icon size={bare ? 32 : 15} fill="currentColor" />
              </a>
            ))}
          </div>
          <span aria-hidden />
        </div>
      </div>
    </footer>
  );
}
