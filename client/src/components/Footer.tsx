import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, ShieldCheck, MessageCircle } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { telHref, waHref, supportDisplay } from '../lib/phone';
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
    { to: '/legal/returns', label: t('ft.returns') },
    { to: '/legal/terms', label: t('ft.terms') },
    { to: '/legal/privacy', label: t('ft.privacy') }
  ];

  const payBadges = [
    { key: 'cod', labelBn: 'ক্যাশ অন ডেলিভারি', labelEn: 'Cash on Delivery', color: 'bg-[#065f46]' },
    { key: 'bkash', label: 'bKash', color: 'bg-[#e2136e]' },
    { key: 'rocket', label: 'Rocket', color: 'bg-[#8c3494]' }
  ];

  // Only link to social accounts that actually exist. Facebook is the real
  // LE - Linkernx Page; there is no RibhLife Instagram or YouTube account,
  // so those icons were removed instead of linking to the platforms' homepages.
  const socials = [
    { href: 'https://www.facebook.com/linkernx', label: 'Facebook', Icon: Facebook }
  ];

  return (
    <footer className="mt-8 border-t border-emerald-100 text-slate-600" style={{ background: 'linear-gradient(180deg,#ffffff 0%,#f0fdf4 55%,#ecfdf5 100%)' }}>
      {/* ---- main footer: four airy columns ---- */}
      <div className="container-app grid grid-cols-1 gap-x-8 gap-y-5 py-5 sm:grid-cols-2 lg:grid-cols-5 lg:py-9">
        <div>
          <Logo />
          <p className="mt-2 max-w-[220px] text-[11.5px] leading-relaxed text-slate-500">
            {lang === 'bn' ? 'প্রিমিয়াম পণ্য, দারুণ ডিল আর ক্যাশব্যাক % এক জায়গায়।' : 'Premium products, amazing deals and cashback % in one place.'}
          </p>
          <p className="brand-script mt-2 text-[17px] text-[#a9822e]">Shop Smart, Live Better.</p>
          <p className="mt-2 flex items-center gap-2 text-[11.5px] font-bold text-[#07402c]">
            <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-[#006a4e] text-[10px] ring-2 ring-emerald-100">🔴</span>
            {lang === 'bn' ? 'বাংলাদেশের বিশ্বস্ত শপিং প্ল্যাটফর্ম' : "Bangladesh's Trusted Shopping Platform"}
          </p>
        </div>
        {/* Customer Service */}
        <div>
          <h4 className="mb-2.5 text-[13.5px] font-bold tracking-wide text-[#07402c]">
            {t('ft.customerService')}
          </h4>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11.5px] leading-none sm:block sm:space-y-2.5">
            {serviceLinks.map(l => (
              <li key={l.to}>
                <Link to={l.to} className="text-slate-500 transition hover:text-[#07402c]">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Popular categories — desktop only, keeps the mobile footer short */}
        <div className="hidden sm:block">
          <h4 className="mb-2.5 text-[13.5px] font-bold tracking-wide text-[#07402c]">
            {t('ft.popularCategories')}
          </h4>
          <ul className="space-y-2.5 text-[11.5px] leading-none">
            {cats.map(c => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} className="text-slate-500 transition hover:text-[#07402c]">
                  {pick(c, 'name')}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Payment methods — desktop only, keeps the mobile footer short */}
        <div className="hidden sm:block">
          <h4 className="mb-2.5 text-[13.5px] font-bold tracking-wide text-[#07402c]">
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
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-400">
            {lang === 'bn' ? 'সব পেমেন্ট ম্যানুয়ালি যাচাই করা হয়।' : 'All payments are verified manually.'}
          </p>
        </div>

        {/* Follow us — desktop only, keeps the mobile footer short */}
        <div className="hidden sm:block">
          <h4 className="mb-2.5 text-[13.5px] font-bold tracking-wide text-[#07402c]">
            {lang === 'bn' ? 'ফলো করুন' : 'Follow Us'}
          </h4>
          <div className="flex items-center gap-3">
            {socials.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid h-9 w-9 place-items-center rounded-full bg-emerald-50 text-[#07402c] ring-1 ring-emerald-100 transition hover:bg-emerald-100"
              >
                <Icon size={15} />
              </a>
            ))}
          </div>
          <p className="mt-2.5 max-w-[190px] text-[10.5px] leading-relaxed text-slate-400">
            {lang === 'bn'
              ? 'নতুন অফার ও ক্যাশব্যাক আপডেট পেতে ফলো করুন।'
              : 'Follow for new offers and cashback updates.'}
          </p>
        </div>
      </div>

      {/* ---- support strip: real numbers only if the admin set them ---- */}
      <div className="container-app border-t border-emerald-100 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
          <span className="font-bold text-[#07402c]">{lang === 'bn' ? 'সাপোর্ট' : 'Support'}</span>
          {(() => {
            const c: any = site?.settings?.contact || {};
            const num = supportDisplay(c);
            const email = String(c.email || '').trim();
            if (!num && !email) return <span>{lang === 'bn' ? 'ড্যাশবোর্ড ও অর্ডার পেজের মাধ্যমে' : 'Via your dashboard and order pages'}</span>;
            const wa = c.whatsapp || c.phone || num;
            return (
              <>
                {num && <a href={telHref(c.phone || num)} className="font-semibold text-[#07402c] hover:text-[#a9822e]">☎ {num}</a>}
                {num && (
                  <a href={waHref(wa)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-semibold text-[#07402c] hover:text-[#a9822e]">
                    <MessageCircle size={11} /> WhatsApp
                  </a>
                )}
                {email && (
                  <a href={`mailto:${email}`} className="font-semibold text-[#07402c] hover:text-[#a9822e]">✉ {email}</a>
                )}
              </>
            );
          })()}
          <span className="text-slate-400">
            {lang === 'bn'
              ? (site?.settings?.contact?.hours_bn || 'শনি–বৃহস্পতি, সকাল ১০টা – রাত ৮টা')
              : (site?.settings?.contact?.hours_en || 'Sat–Thu, 10:00 AM – 8:00 PM')}
          </span>
        </div>
      </div>

      {/* ---- bottom bar: white, hairline divider ---- */}
      <div className="border-t border-emerald-100 bg-white/70">
        <div className="container-app flex items-center justify-between gap-3 py-2.5">
          <p className="text-[11.5px] font-semibold text-slate-500">
            {`© RibhLife ${new Date().getFullYear()}`}
          </p>
          <div className="flex items-center gap-2">
            {socials.map(({ href, label, Icon }) => (
              <a
                key={`b-${label}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid h-7 w-7 place-items-center rounded-full text-slate-400 transition hover:bg-emerald-50 hover:text-[#07402c]"
              >
                <Icon size={13} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
