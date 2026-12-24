import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Store } from 'lucide-react';
import { useLang } from '../i18n';
import ContactSupport from '../components/ContactSupport';
import { CUSTOMER_CASHBACK_ENABLED } from '../lib/features';

/* About RibhLife — plain, honest description of what the site is and how it
   works. No invented claims: no founding year, no customer counts, no
   "biggest/best" language. */
export default function About() {
  const { t, lang } = useLang();
  return (
    <div className="container-app py-10">
      <h1 className="text-2xl font-extrabold tracking-tight text-[#0b3436] sm:text-3xl">{t('ft.about')}</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[#52666a]">{t('ft.aboutText')}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#d9e3df] bg-white p-5 shadow-card">
          <Store size={20} className="text-[#087f72]" />
          <h2 className="mt-2 text-[15px] font-extrabold text-[#0b3436]">
            {lang === 'bn' ? 'RibhLife shop' : 'RibhLife Shops'}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#52666a]">
            {lang === 'bn'
              ? 'আমাদের নিজের স্টোর থেকে সরাসরি কিনুন — ক্যাশ অন ডেলিভারি, ঢাকায় ৳৬০ ও বাইরে ৳১২০ ডেলিভারি চার্জ।'
              : 'Buy from the separate shops in the Shop Directory — Cash on Delivery — delivery ৳60 inside Dhaka, ৳120 outside.'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#d9e3df] bg-white p-5 shadow-card">
          <ShieldCheck size={20} className="text-[#065f56]" />
          <h2 className="mt-2 text-[15px] font-extrabold text-[#0b3436]">
            {lang === 'bn' ? 'স্বচ্ছ commission' : 'Transparent commission'}
          </h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#52666a]">
            {lang === 'bn'
              ? 'Publisher commission শুধু ডেলিভারি সফল হলেই নিশ্চিত হয় — return হলে commission থাকে না।'
              : 'Publisher commission is confirmed only after successful delivery — returned orders earn no commission.'}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {/* Cashback is OFF: no cashback CTA — point to Publisher instead. */}
        {CUSTOMER_CASHBACK_ENABLED ? (
          <Link to="/cashback" className="rounded-xl bg-[#0b3436] px-5 py-2.5 text-sm font-bold text-white">
            {t('ft.howItWorks')}
          </Link>
        ) : (
          <Link to="/reseller-portal" className="rounded-xl bg-[#0b3436] px-5 py-2.5 text-sm font-bold text-white">
            {lang === 'bn' ? 'Publisher হিসেবে যোগ দিন' : 'Join as a Publisher'}
          </Link>
        )}
        <Link to="/shops" className="rounded-xl border border-[#d9e3df] px-5 py-2.5 text-sm font-bold text-[#52666a]">
          {t('nav.store')}
        </Link>
      </div>

      <ContactSupport className="mt-8" />
    </div>
  );
}
