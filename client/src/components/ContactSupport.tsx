import React from 'react';
import { Link } from 'react-router-dom';
import { Headphones, MessageCircle } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';

/*
 * "Contact support" card shown on every legal / policy page (Terms, Privacy,
 * Returns, Disclosure, Cashback policy). This is the contact/support section
 * referenced from the footer links, so the owner's real number lives here too.
 */
export default function ContactSupport({ className = '' }: { className?: string }) {
  const { lang } = useLang();
  const site = useSite();
  const c: any = site?.settings?.contact || {};
  const email = 'ribhlife@gmail.com';
  const hours = lang === 'bn'
    ? (c.hours_bn || 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা')
    : (c.hours_en || 'Sat–Thu, 10:00 AM – 8:00 PM');

  return (
    <section className={`rounded-2xl border border-[#d9e3df] bg-white p-6 shadow-card ${className}`}>
      <h2 className="mb-1 flex items-center gap-1.5 text-[15px] font-extrabold text-forest-900">
        <Headphones size={15} className="text-brand-600" />
        {lang === 'bn' ? 'সাপোর্টে যোগাযোগ' : 'Contact support'}
      </h2>
      <p className="mb-3 text-[12px] text-lilac-500">
        {lang === 'bn'
          ? 'নীতি, অর্ডার বা ক্যাশব্যাক নিয়ে প্রশ্ন থাকলে ড্যাশবোর্ড সাপোর্টে টিকিট খুলুন বা ইমেইল করুন।'
          : 'Questions about a policy, an order or your cashback? Open a dashboard support ticket or email us.'}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Link to="/dashboard/support" className="inline-flex min-h-10 items-center rounded-[14px] bg-[#0b3436] px-4 py-2.5 transition hover:bg-[#087f72] text-[12.5px] font-bold text-white">
          {lang === 'bn' ? 'সাপোর্ট টিকিট খুলুন' : 'Open Support Ticket'}
        </Link>
        <a href={`mailto:${email}`} className="inline-flex min-h-10 items-center rounded-[14px] bg-[#eef4f3] px-4 py-2.5 text-[12.5px] font-bold text-[#17323a] ring-1 ring-[#d9e3df] transition hover:bg-[#f4f7f7]">✉ {email}</a>
      </div>

      <p className="mt-3 text-[11.5px] font-semibold text-lilac-500">
        {lang === 'bn' ? 'সাপোর্ট সময়: ' : 'Support hours: '}{hours}
      </p>
    </section>
  );
}
