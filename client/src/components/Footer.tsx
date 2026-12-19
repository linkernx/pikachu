import { Link } from 'react-router-dom';
import { Facebook, Instagram } from 'lucide-react';
import { useLang } from '../i18n';
import { Logo } from './ui';

/* Footer — minimal: logo, email, social, legal links only (menu lives in header). */
export default function Footer() {
  const { t, lang } = useLang();
  const bn = lang === 'bn';

  const social =
    'grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white transition hover:bg-[#f96302]';

  return (
    <footer className="premium-footer mt-12">
      <div className="container-app flex flex-wrap items-center justify-between gap-4 py-7">
        <div>
          <Logo />
          <p className="mt-1.5 text-[12.5px] font-semibold text-[#c7d2e0]">Profit in Every Step</p>
          <a href="mailto:ribhlife@gmail.com" className="mt-0.5 inline-block text-[12.5px] font-bold text-[#ff9a3d]">
            ribhlife@gmail.com
          </a>
        </div>
        <div className="flex items-center gap-2">
          <a href="https://www.facebook.com/profile.php?id=61597288111447" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className={social}>
            <Facebook size={15} />
          </a>
          <a href="https://www.instagram.com/ribhlife/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={social}>
            <Instagram size={15} />
          </a>
          <a href="https://www.tiktok.com/@ribhlife.com" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className={`${social} text-[10px] font-extrabold`}>
            TT
          </a>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-app flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-[11.5px] font-semibold text-[#7a8799]">
          <p>{`© RibhLife ${new Date().getFullYear()} · ${bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'} · bKash · Rocket`}</p>
          <nav className="flex items-center gap-4" aria-label="Legal">
            <Link to="/legal/terms" className="transition hover:text-[#ff9a3d]">{t('ft.terms')}</Link>
            <Link to="/legal/privacy" className="transition hover:text-[#ff9a3d]">{t('ft.privacy')}</Link>
            <Link to="/legal/returns" className="transition hover:text-[#ff9a3d]">{t('ft.returns')}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
