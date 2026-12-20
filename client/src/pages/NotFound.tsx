import React from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n';

export default function NotFound() {
  const { t, lang } = useLang();
  return (
    <div className="container-app flex flex-col items-center py-24 text-center">
      <p className="text-6xl font-black text-[#d9e3df]">404</p>
      <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#17323a]">{lang === 'bn' ? 'পেজটি পাওয়া যায়নি' : 'Page not found'}</h1>
      <p className="mt-1 text-sm text-[#52666a]">{lang === 'bn' ? 'লিংকটি ভুল অথবা পেজটি সরানো হয়েছে।' : 'The link may be broken or the page may have moved.'}</p>
      <div className="mt-5 flex gap-2">
        <Link to="/" className="rounded-xl bg-[#0b3436] px-5 py-2.5 text-sm font-bold text-white">{t('nav.home')}</Link>
        <Link to="/reseller" className="rounded-xl border border-[#d9e3df] px-5 py-2.5 text-sm font-bold text-[#52666a]">{t('nav.store')}</Link>
      </div>
    </div>
  );
}
