import { Link } from 'react-router-dom';
import { Facebook, Instagram, ShieldCheck } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { Logo } from './ui';

/* Footer — SaaS Apple style: light grey, maroon accents.
   Same real links/accounts/payment badges; legal copy on /legal/*. */
export default function Footer() {
  const { t, pick, lang } = useLang();
  const bn = lang === 'bn';
  const site = useSite();
  const cats = (site?.categories || []).slice(0, 6);

  const networkLinks = [
    { to: '/reseller', label: bn ? 'Shop Directory' : 'Shop Directory' },
    { to: '/cashback', label: t('nav.cashback') },
    { to: '/referral', label: t('nav.referral') },
    { to: '/vouchers', label: t('nav.vouchers') },
    { to: '/usa', label: 'Ribhly (USA)' },
  ];
  const serviceLinks = [
    { to: '/about', label: t('ft.about') },
    { to: '/help', label: t('nav.faq') },
    { to: '/dashboard/orders', label: t('dash.orders') },
    { to: '/dashboard/support', label: bn ? 'কাস্টমার সাপোর্ট' : 'Customer Support' },
    { to: '/legal/returns', label: t('ft.returns') },
    { to: '/legal/terms', label: t('ft.terms') },
    { to: '/legal/privacy', label: t('ft.privacy') },
  ];
  const payBadges = [
    { label: bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery', color: 'bg-[#7f1424]' },
    { label: 'bKash', color: 'bg-[#e2136e]' },
    { label: 'Rocket', color: 'bg-[#8c3494]' },
  ];
  const col = (title: string, links: { to: string; label: string }[]) => (
    <div>
      <h4 className="mb-3 text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#1d1d1f]">{title}</h4>
      <ul className="space-y-1 text-[13px]">
        {links.map(l => (
          <li key={l.to + l.label}>
            <Link to={l.to} className="flex min-h-8 items-center text-[#6e6e73] transition hover:text-[#7f1424]">{l.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <footer className="mt-12 border-t border-[#ece7e7] bg-[#f5f5f7] text-[#424245]">
      <div className="container-app grid grid-cols-2 gap-x-6 gap-y-8 py-10 lg:grid-cols-5">
        <div className="col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-3 max-w-[250px] text-[12.5px] leading-relaxed text-[#6e6e73]">
            {bn ? 'কেনাকাটায় % ক্যাশব্যাক, reseller-দের জন্য commission — Profit in Every Step।'
                : 'Cashback in percent on shopping, commission for resellers — Profit in Every Step.'}
          </p>
          <a href="mailto:ribhlife@gmail.com" className="mt-2 inline-block text-[13px] font-bold text-[#7f1424]">ribhlife@gmail.com</a>
          <div className="mt-4 flex items-center gap-2.5">
            <a href="https://www.facebook.com/profile.php?id=61597288111447" target="_blank" rel="noopener noreferrer" aria-label="Facebook"
              className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#424245] shadow-sm transition hover:bg-[#7f1424] hover:text-white"><Facebook size={16} /></a>
            <a href="https://www.instagram.com/ribhlife/" target="_blank" rel="noopener noreferrer" aria-label="Instagram"
              className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#424245] shadow-sm transition hover:bg-[#7f1424] hover:text-white"><Instagram size={16} /></a>
            <a href="https://www.tiktok.com/@ribhlife.com" target="_blank" rel="noopener noreferrer" aria-label="TikTok"
              className="grid h-9 w-9 place-items-center rounded-full bg-white text-[11px] font-extrabold text-[#424245] shadow-sm transition hover:bg-[#7f1424] hover:text-white">TT</a>
          </div>
        </div>
        {col(bn ? 'নেটওয়ার্ক' : 'Network', networkLinks)}
        {col(t('ft.customerService'), serviceLinks)}
        {col(t('ft.popularCategories'), cats.map(c => ({ to: `/category/${c.slug}`, label: pick(c, 'name') })))}
        <div>
          <h4 className="mb-3 text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#1d1d1f]">{bn ? 'পেমেন্ট' : 'Payment Methods'}</h4>
          <div className="flex flex-col items-start gap-2">
            {payBadges.map(b => (
              <span key={b.label} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-white ${b.color}`}>
                <ShieldCheck size={12} /> {b.label}
              </span>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#86868b]">
            {bn ? 'সব পেমেন্ট ম্যানুয়ালি যাচাই করা হয়।' : 'All payments are verified manually.'}
          </p>
        </div>
      </div>
      <div className="border-t border-[#e8e2e2]">
        <div className="container-app flex flex-wrap items-center justify-between gap-2 py-3.5">
          <p className="text-[12px] font-semibold text-[#86868b]">{`© RibhLife ${new Date().getFullYear()} — Profit in Every Step`}</p>
          <span className="text-[12px] font-semibold text-[#86868b]">Shop Smart, Earn Cashback.</span>
        </div>
      </div>
    </footer>
  );
}
