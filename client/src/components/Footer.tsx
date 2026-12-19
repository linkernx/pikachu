import { Link } from 'react-router-dom';
import { Facebook, Instagram } from 'lucide-react';
import { useLang } from '../i18n';
import { Logo } from './ui';

/* Compact footer — homepage only (Huzaif 2026-12-19: "eto boro
   korso kno", other pages no footer). One slim bar: brand, email,
   social, legal. Full navigation lives in the menu sheet. */
export default function Footer() {
  const { t, lang } = useLang();
  const bn = lang === 'bn';
  const social =
    'grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white transition hover:bg-[#f96302]';

  return (
    <footer className="rl-corporate-footer mt-0">
      <div className="container-app flex flex-wrap items-center gap-x-5 gap-y-3 py-5">
        <div className="w-fit [&_span]:!text-white"><Logo size="sm" /></div>
        <a href="mailto:ribhlife@gmail.com" className="text-[13px] font-extrabold text-[#ffb27d] hover:underline">
          ribhlife@gmail.com
        </a>
        <div className="flex items-center gap-2">
          <a href="https://www.facebook.com/profile.php?id=61597288111447" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className={social}>
            <Facebook size={14} />
          </a>
          <a href="https://www.instagram.com/ribhlife/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={social}>
            <Instagram size={14} />
          </a>
          <a href="https://www.tiktok.com/@ribhlife.com" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className={`${social} text-[10px] font-extrabold`}>
            TT
          </a>
        </div>
        <p className="text-[12px] font-semibold text-[#9d8ab5]">
          {`© RibhLife ${new Date().getFullYear()} · Profit in Every Step · ${bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'} · bKash · Rocket`}
        </p>
        <nav className="flex items-center gap-4 text-[12px] font-semibold text-[#9d8ab5] sm:ml-auto" aria-label="Legal">
          <Link to="/legal/terms" className="transition hover:text-white">{t('ft.terms')}</Link>
          <Link to="/legal/privacy" className="transition hover:text-white">{t('ft.privacy')}</Link>
          <Link to="/legal/returns" className="transition hover:text-white">{t('ft.returns')}</Link>
        </nav>
      </div>
    </footer>
  );
}
