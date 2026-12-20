import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Link2, Lock, Package, ShieldCheck, ShoppingBag, Store, Wallet } from 'lucide-react';
import { Logo } from '../components/ui';
import { useAuth } from '../lib/store';
import { useLang } from '../i18n';
import { CUSTOMER_ORIGIN, isResellerHost } from '../lib/host';

/* Separate reseller website entry (Huzaif 2026-12-20): this landing is
   the front door of reseller.ribhlife.com (and /reseller-portal on the
   main domain until DNS is live). It is NOT the customer shop: no
   product prices, no commission amounts or percentages here — those
   live inside the login-only reseller panel. */
export default function ResellerPortal() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/reseller';
  const customerHref = isResellerHost() ? CUSTOMER_ORIGIN : '/';

  const steps = [
    { icon: BadgeCheck, t: bn ? 'অ্যাকাউন্ট খুলুন' : 'Create your account', d: bn ? 'ফ্রি রেজিস্ট্রেশন করে রিসেলার হিসেবে যোগ দিন।' : 'Register free and join as a reseller.' },
    { icon: Store, t: bn ? 'শপ বেছে নিন' : 'Choose a shop', d: bn ? 'RibhLife-এর আলাদা শপগুলো থেকে পণ্য বেছে নিন।' : 'Pick products from the separate RibhLife shops.' },
    { icon: Link2, t: bn ? 'নিজের লিংক শেয়ার করুন' : 'Share your own link', d: bn ? 'নিজের ট্র্যাকিং লিংক ও কুপন দিয়ে বিক্রি করুন।' : 'Sell with your own tracking link and coupon.' },
    { icon: Wallet, t: bn ? 'ডেলিভারিতে আয়' : 'Earn on delivery', d: bn ? 'অর্ডার ডেলিভারি হলে আয় আপনার ওয়ালেটে যোগ হয়।' : 'Your earnings are credited after successful delivery.' },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7f7] text-[#0b3436]">
      <header className="bg-gradient-to-r from-[#075e59] via-[#087f72] to-[#0b3436] text-white">
        <div className="container-app flex items-center justify-between gap-3 py-4" style={{ maxWidth: 1180 }}>
          <Logo light />
          <span className="hidden items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[12px] font-extrabold sm:flex">
            <Lock size={13} /> reseller.ribhlife.com
          </span>
          <a href={customerHref} className="flex items-center gap-1.5 rounded-full border border-white/40 px-3.5 py-2 text-[12.5px] font-extrabold hover:bg-white/10">
            <ShoppingBag size={14} /> {bn ? 'কাস্টমার শপ' : 'Customer shop'}
          </a>
        </div>
      </header>

      <section className="container-app py-10 sm:py-14" style={{ maxWidth: 1180 }}>
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr]">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f6f3] px-3 py-1.5 text-[12px] font-extrabold text-[#075e59]">
              <ShieldCheck size={14} /> {bn ? 'শুধু রিসেলারদের জন্য আলাদা ওয়েবসাইট' : 'A separate website, only for resellers'}
            </p>
            <h1 className="mt-4 text-[34px] font-black leading-[1.08] tracking-tight sm:text-[48px]">
              {bn ? <>RibhLife রিসেলার<br /><span className="text-[#087f72]">ওয়েবসাইট</span></>
                  : <>RibhLife Reseller<br /><span className="text-[#087f72]">Website</span></>}
            </h1>
            <p className="mt-4 max-w-md text-[15px] font-medium leading-relaxed text-[#33565a] sm:text-[16.5px]">
              {bn
                ? 'কেনাকাটার ওয়েবসাইট থেকে আলাদা। এখানে লগইন করে নিজের প্যানেল, পণ্য, লিংক, অর্ডার আর আয় দেখুন।'
                : 'Separate from the shopping website. Log in here for your own panel, products, links, orders and earnings.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {user ? (
                <Link to={next}
                  className="inline-flex items-center gap-2 rounded-full bg-[#087f72] px-7 py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/30 hover:bg-[#075e59] active:scale-[.97]">
                  {bn ? 'রিসেলার প্যানেল খুলুন' : 'Open Reseller Panel'} <ArrowRight size={17} />
                </Link>
              ) : (
                <>
                  <Link to={`/login?next=${encodeURIComponent(next)}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#087f72] px-7 py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/30 hover:bg-[#075e59] active:scale-[.97]">
                    {bn ? 'রিসেলার লগইন' : 'Reseller Login'} <ArrowRight size={17} />
                  </Link>
                  <Link to={`/register?next=${encodeURIComponent(next)}`}
                    className="inline-flex items-center gap-2 rounded-full border-2 border-[#087f72]/40 bg-white px-7 py-3.5 text-[15px] font-extrabold text-[#075e59] hover:border-[#087f72] active:scale-[.97]">
                    {bn ? 'ফ্রি যোগ দিন' : 'Join Free'}
                  </Link>
                </>
              )}
            </div>
            <p className="mt-5 flex items-center gap-1.5 text-[13px] font-bold text-[#5b7377]">
              <Lock size={14} className="text-[#087f72]" />
              {bn ? 'প্যানেলের ভিতরের তথ্য লগইন ছাড়া দেখা যায় না।' : 'Everything inside the panel needs a login.'}
            </p>
          </div>

          <div className="rounded-3xl border border-[#dce8e6] bg-white p-6 shadow-xl shadow-[#075e59]/10 sm:p-7">
            <h2 className="flex items-center gap-2 text-[17px] font-black tracking-tight">
              <Package size={19} className="text-[#087f72]" />
              {bn ? 'কীভাবে কাজ করে' : 'How it works'}
            </h2>
            <ol className="mt-5 space-y-5">
              {steps.map((s, i) => (
                <li key={s.t} className="flex gap-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#e8f6f3] text-[#087f72]"><s.icon size={19} /></span>
                  <span>
                    <b className="block text-[14.5px] font-extrabold">{i + 1}. {s.t}</b>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-[#5b7377]">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-6 rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-[#47665a]">
              {bn
                ? 'অর্ডার, ডেলিভারি আর কাস্টমার সাপোর্ট RibhLife-ই সামলায় — আপনি শুধু শেয়ার করুন।'
                : 'RibhLife handles orders, delivery and customer support — you just share.'}
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#dce8e6] bg-white">
        <div className="container-app flex flex-wrap items-center justify-between gap-2 py-5 text-[12.5px] font-semibold text-[#5b7377]" style={{ maxWidth: 1180 }}>
          <span>RibhLife — Profit in Every Step</span>
          <a href={customerHref} className="font-extrabold text-[#087f72] hover:underline">
            {bn ? 'কেনাকাটা করতে ribhlife.com-এ যান' : 'Shopping? Go to ribhlife.com'} →
          </a>
        </div>
      </footer>
    </div>
  );
}
