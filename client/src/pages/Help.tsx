import React from 'react';
import FaqSection from '../components/FaqSection';
import ContactSupport from '../components/ContactSupport';
import { useLang } from '../i18n';
import { CUSTOMER_CASHBACK_ENABLED } from '../lib/features';

export default function Help() {
  const { lang } = useLang();
  return (
    <div className="container-app py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#211133] sm:text-3xl">
          {lang === 'bn' ? 'সহায়তা ও সাধারণ প্রশ্ন' : 'Help & FAQ'}
        </h1>
        <p className="mt-1 text-[13px] text-[#66547e]">
          {lang === 'bn'
            ? 'অর্ডার ট্র্যাকিং সম্পর্কে আপনার প্রশ্নের উত্তর।'
            : 'Answers about order tracking and support.'}
        </p>
      </div>
      {CUSTOMER_CASHBACK_ENABLED && <FaqSection compact />}
      <ContactSupport className="mt-8" />
    </div>
  );
}
