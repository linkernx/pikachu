import { Link } from 'react-router-dom';
import { Facebook, Instagram } from 'lucide-react';
import { useLang } from '../i18n';
import { Logo } from './ui';

/* Corporate footer: brand, three concise link columns, legal bar.
   Kept short on phones — full navigation lives in the menu sheet. */
export default function Footer() {
  const { t, lang } = useLang();
  const bn = lang === 'bn';

  const columns = [
    {
      title: bn ? 'সমাধান' : 'Solutions',
      links: [
        { to: '/register', label: bn ? 'রিসেলারদের জন্য' : 'For resellers' },
        { to: '/reseller', label: bn ? 'শপ ও ব্র্যান্ড' : 'Shops & brands' },
        { to: '/dashboard', label: bn ? 'ক্রেতাদের জন্য' : 'For customers' },
      ],
    },
    {
      title: bn ? 'ডিরেক্টরি' : 'Directory',
      links: [
        { to: '/reseller', label: bn ? 'শপ ডিরেক্টরি' : 'Shop directory' },
        { to: '/products', label: bn ? 'সব পণ্য' : 'All products' },
        { to: '/usa', label: 'Ribhly (USA)' },
      ],
    },
    {
      title: bn ? 'কোম্পানি' : 'Company',
      links: [
        { to: '/about', label: bn ? 'আমাদের সম্পর্কে' : 'About us' },
        { to: '/help', label: bn ? 'সাহায্য কেন্দ্র' : 'Help centre' },
        { to: '/referral', label: bn ? 'রেফার করে আয়' : 'Refer & earn' },
      ],
    },
  ];

  const social =
    'grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-[#f96302]';

  return (
    <footer className="rl-corporate-footer mt-0">
      <div className="container-app grid gap-12 py-14 sm:py-16 lg:grid-cols-[1.25fr_2fr]">
        <div>
          <div className="w-fit [&_span]:!text-white"><Logo /></div>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-[#bdaed2]">
            {bn ? 'বাংলাদেশের রিসেলার নেটওয়ার্ক। আলাদা শপ, একটি অ্যাকাউন্ট, ডেলিভারিতে কমিশন।'
                : 'Bangladesh reseller network. Separate shops, one account, commission on delivery.'}
          </p>
          <a href="mailto:ribhlife@gmail.com" className="mt-4 inline-block text-[14px] font-extrabold text-[#ffb27d] hover:underline">
            ribhlife@gmail.com
          </a>
          <div className="mt-6 flex items-center gap-2.5">
            <a href="https://www.facebook.com/profile.php?id=61597288111447" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className={social}>
              <Facebook size={16} />
            </a>
            <a href="https://www.instagram.com/ribhlife/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={social}>
              <Instagram size={16} />
            </a>
            <a href="https://www.tiktok.com/@ribhlife.com" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className={`${social} text-[11px] font-extrabold`}>
              TT
            </a>
          </div>
        </div>

        <nav className="grid grid-cols-2 gap-9 sm:grid-cols-3" aria-label={bn ? 'ফুটার' : 'Footer'}>
          {columns.map(col => (
            <div key={col.title}>
              <h3 className="text-[12px] font-extrabold uppercase tracking-[.18em] text-white">{col.title}</h3>
              <ul className="mt-5 space-y-3.5">
                {col.links.map(l => (
                  <li key={`${col.title}-${l.to}-${l.label}`}>
                    <Link to={l.to} className="text-[14px] font-semibold text-[#bdaed2] transition hover:text-white">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="container-app flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-5 text-[12px] font-semibold text-[#9d8ab5]">
          <p>{`© RibhLife ${new Date().getFullYear()} · Profit in Every Step · ${bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'} · bKash · Rocket`}</p>
          <nav className="flex items-center gap-5" aria-label="Legal">
            <Link to="/legal/terms" className="transition hover:text-white">{t('ft.terms')}</Link>
            <Link to="/legal/privacy" className="transition hover:text-white">{t('ft.privacy')}</Link>
            <Link to="/legal/returns" className="transition hover:text-white">{t('ft.returns')}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
