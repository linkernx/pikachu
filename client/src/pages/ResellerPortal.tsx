import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Calculator, Check, Circle, HelpCircle, Link2, Lock, Megaphone, Package, ShieldCheck, ShoppingBag, Store, Wallet } from 'lucide-react';
import { Logo } from '../components/ui';
import { useAuth } from '../lib/store';
import { useLang } from '../i18n';
import { CUSTOMER_ORIGIN, isResellerHost } from '../lib/host';
import { api } from '../lib/api';

/* Separate publisher website entry (Huzaif 2026-12-20): this landing is
   the front door of reseller.ribhlife.com (and /reseller-portal on the
   main domain until DNS is live). It is NOT the customer shop: customer
   pages never show commission/buy price/profit. This reseller-facing
   portal may explain the 60% profit share with a calculator example
   (Huzaif 2026-12-20, competitor similarities) — own Bangla copy. */
export default function ResellerPortal() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/reseller';
  const customerHref = isResellerHost() ? CUSTOMER_ORIGIN : '/';
  const [profitPerOrder, setProfitPerOrder] = useState('200');
  const [deliveredOrders, setDeliveredOrders] = useState('10');
  const perOrderEarn = Math.round(Math.max(0, Number(profitPerOrder) || 0) * 0.6);
  const totalEarn = perOrderEarn * Math.max(0, Number(deliveredOrders) || 0);
  /* Calculator inputs (Huzaif 2026-12-20): focus selects all so typing
     replaces the example value; empty is allowed while typing and
     leading zeros are stripped (no more 0200 / 010). */
  const calcInput = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value.replace(/[^\d.]/g, '');
    const dot = v.indexOf('.');
    if (dot !== -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '');
    v = v.replace(/^0+(?=\d)/, '');
    set(v);
  };
  const selectAll = (e: React.FocusEvent<HTMLInputElement>) => e.currentTarget.select();
  const [brand, setBrand] = useState({ brand_name: '', phone_whatsapp: '', website_url: '', facebook_url: '', tiktok_url: '', logo_url: '', category: '', commission_offer: '', contact_note: '' });
  const [brandMsg, setBrandMsg] = useState('');
  const [brandBusy, setBrandBusy] = useState(false);
  const [myBrand, setMyBrand] = useState<any>(null);
  /* Name-first brand start + verification checklist (2026-12-20):
     only the shop name is required; phone/WhatsApp, FB/website and
     logo complete the checklist, human approval unlocks publishing. */
  useEffect(() => {
    if (!user) return;
    api.get('/api/brand-applications/mine')
      .then(r => setMyBrand((r.applications || [])[0] || null)).catch(() => {});
  }, [user?.id]);
  const brandChecks = [
    { ok: brand.brand_name.trim().length >= 2, t: bn ? 'শপ / ব্র্যান্ডের নাম' : 'Shop / brand name' },
    { ok: brand.phone_whatsapp.replace(/\D/g, '').length >= 11, t: bn ? 'Phone / WhatsApp নম্বর' : 'Phone / WhatsApp number' },
    { ok: !!(brand.facebook_url.trim() || brand.tiktok_url.trim() || brand.website_url.trim()), t: bn ? 'Facebook page বা TikTok link' : 'Facebook page or TikTok link' },
    { ok: !!brand.logo_url, t: bn ? 'Logo' : 'Logo' },
    { ok: myBrand?.status === 'approved', t: bn ? 'RibhLife-এর যাচাই ও approval' : 'RibhLife review & approval' },
  ];
  const uploadBrandLogo = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setBrandMsg(bn ? 'Logo-র ছবি file দাও।' : 'Choose an image file for the logo.'); return; }
    if (file.size > 2 * 1024 * 1024) { setBrandMsg(bn ? 'Logo 2 MB-এর নিচে দাও।' : 'Logo must be under 2 MB.'); return; }
    setBrandBusy(true); setBrandMsg('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = reject; r.readAsDataURL(file);
      });
      const r = await api.post('/api/brand-applications/logo', { filename: file.name, data_url: dataUrl });
      setBrand(b => ({ ...b, logo_url: r.url }));
    } catch (err: any) { setBrandMsg(err?.message || (bn ? 'Logo upload হয়নি।' : 'Logo upload failed.')); }
    finally { setBrandBusy(false); }
  };
  const submitBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (brandBusy) return;
    setBrandBusy(true); setBrandMsg('');
    try {
      const r = await api.post('/api/brand-applications', brand);
      setMyBrand({ ...brand, id: r.id, status: 'pending', checklist: r.checklist });
      setBrandMsg(bn ? 'আবেদন পাঠানো হয়েছে। Approval-এর আগে shop publish হবে না — RibhLife যাচাই করে জানাবে।' : 'Application sent. Nothing publishes before approval — RibhLife will review and reply.');
      setBrand({ brand_name: '', phone_whatsapp: '', website_url: '', facebook_url: '', tiktok_url: '', logo_url: '', category: '', commission_offer: '', contact_note: '' });
    } catch (err: any) {
      setBrandMsg(err?.message || (bn ? 'আবেদন পাঠানো যায়নি, আবার চেষ্টা করুন।' : 'Could not send, please retry.'));
    } finally { setBrandBusy(false); }
  };
  const faqs = bn ? [
    ['ডেলিভারি কে করে?', 'অর্ডার, প্যাকেজিং আর ডেলিভারি RibhLife সামলায়। আপনি শুধু নিজের লিংক শেয়ার করেন।'],
    ['কাস্টমার টাকা কীভাবে দেয়?', 'ক্যাশ অন ডেলিভারি আছে। ডেলিভারি চার্জ অগ্রিম বিকাশেও দেওয়া যায়।'],
    ['Commission কখন পাবো?', 'শুধু delivered অর্ডারে। ডেলিভারির পর ৭ দিন hold থাকে, তারপর payable হয়।'],
    ['Return হলে কী হবে?', 'Return বা cancel হলে ওই অর্ডারের commission থাকবে না।'],
    ['Payout কত থেকে?', 'কমপক্ষে ৳500 হলে বিকাশ বা Rocket-এ payout request করা যায়।'],
  ] : [
    ['Who delivers?', 'RibhLife handles orders, packing and delivery. You only share your link.'],
    ['How does the customer pay?', 'Cash on delivery is available; delivery charge can also be paid ahead by bKash.'],
    ['When do I earn?', 'Only on delivered orders. After delivery there is a 7-day hold, then it becomes payable.'],
    ['What if it is returned?', 'Returned or cancelled orders earn no commission.'],
    ['Payout minimum?', 'Request payout by bKash or Rocket once payable reaches ৳500.'],
  ];

  const steps = [
    { icon: BadgeCheck, t: bn ? 'অ্যাকাউন্ট খুলুন' : 'Create your account', d: bn ? 'ফ্রি রেজিস্ট্রেশন করে আবেদন করুন। Admin approval-এর পর প্যানেল চালু হবে।' : 'Register free and apply. The panel opens after admin approval.' },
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

      {/* Publisher link first shows the publisher option (Huzaif 2026-12-20):
          role choice is the first thing on the page, before login. */}
      <section className="container-app pt-8 sm:pt-10 pb-2" style={{ maxWidth: 1180 }}>
        <h2 className="text-[22px] font-black tracking-tight">{bn ? 'আপনি কোনটা?' : 'Which one are you?'}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl border-2 border-[#087f72] bg-white p-6 shadow-lg shadow-[#075e59]/10">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#e8f6f3] text-[#087f72]"><Store size={22} /></span>
            <h3 className="mt-3 text-[18px] font-black">{bn ? 'আমি পাবলিশার' : 'I am a Publisher'}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[#47665a]">{bn ? 'স্টক ছাড়াই RibhLife-এর পণ্য নিজের লিংকে বিক্রি করে commission আয় করুন।' : 'Sell RibhLife products with your own link, no stock, and earn commission.'}</p>
            <Link to={user ? '/reseller' : `/register?next=${encodeURIComponent('/reseller')}`}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#087f72] px-6 py-3 text-[14px] font-extrabold text-white hover:bg-[#075e59] active:scale-[.97]">
              {bn ? 'পাবলিশার হিসেবে শুরু করুন' : 'Start as Publisher'} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="rounded-3xl border border-[#dce8e6] bg-white p-6 shadow-lg shadow-[#075e59]/10">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#fff4e0] text-[#b45309]"><Megaphone size={22} /></span>
            <h3 className="mt-3 text-[18px] font-black">{bn ? 'আমার ব্র্যান্ড / শপ আছে' : 'I have a Brand / Shop'}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-[#47665a]">{bn ? 'Website না থাকলেও চলবে — Facebook/TikTok page থাকলেই RibhLife-এ আপনার shop হবে, publisher-রা বিক্রি করবে। Join fee নেই।' : 'No website needed — with a Facebook/TikTok page you get a RibhLife shop publishers sell from. No join fee.'}</p>
            <a href="#brand-apply"
              className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-[#087f72]/40 bg-white px-6 py-3 text-[14px] font-extrabold text-[#075e59] hover:border-[#087f72] active:scale-[.97]">
              {bn ? 'ব্র্যান্ড হিসেবে আবেদন করুন' : 'Apply as Brand'} <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </section>


      <section className="container-app py-10 sm:py-14" style={{ maxWidth: 1180 }}>
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_.95fr]">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f6f3] px-3 py-1.5 text-[12px] font-extrabold text-[#075e59]">
              <ShieldCheck size={14} /> {bn ? 'শুধু পাবলিশারদের জন্য আলাদা ওয়েবসাইট' : 'A separate website, only for publishers'}
            </p>
            <h1 className="mt-4 text-[34px] font-black leading-[1.08] tracking-tight sm:text-[48px]">
              {bn ? <>RibhLife পাবলিশার<br /><span className="text-[#087f72]">ওয়েবসাইট</span></>
                  : <>RibhLife Publisher<br /><span className="text-[#087f72]">Website</span></>}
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
                  {bn ? 'পাবলিশার প্যানেল খুলুন' : 'Open Publisher Panel'} <ArrowRight size={17} />
                </Link>
              ) : (
                <>
                  <Link to={`/login?next=${encodeURIComponent(next)}`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#087f72] px-7 py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/30 hover:bg-[#075e59] active:scale-[.97]">
                    {bn ? 'পাবলিশার লগইন' : 'Publisher Login'} <ArrowRight size={17} />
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

      <section className="container-app py-6" style={{ maxWidth: 1180 }}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#dce8e6] bg-white p-6 shadow-lg shadow-[#075e59]/10">
            <h2 className="flex items-center gap-2 text-[18px] font-black"><Calculator size={20} className="text-[#087f72]" /> {bn ? 'আয় হিসাব করে দেখুন' : 'Earnings calculator'}</h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-[#47665a]">{bn ? 'প্রতি অর্ডারের profit-এর 60% আপনার। শুধু delivered অর্ডারেই commission — return/cancel হলে নয়।' : 'You get 60% of profit per order. Commission only on delivered orders — none on returns/cancels.'}</p>
            <label className="mt-4 block text-[13px] font-extrabold">{bn ? 'প্রতি অর্ডারে profit (৳)' : 'Profit per order (৳)'}
              <input type="text" inputMode="decimal" value={profitPerOrder}
                onFocus={selectAll} onChange={calcInput(setProfitPerOrder)}
                className="mt-1.5 w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[16px] font-extrabold outline-none focus:border-[#087f72]" />
            </label>
            <label className="mt-3 block text-[13px] font-extrabold">{bn ? 'Delivered অর্ডার কয়টা?' : 'Delivered orders'}
              <input type="text" inputMode="numeric" value={deliveredOrders}
                onFocus={selectAll} onChange={calcInput(setDeliveredOrders)}
                className="mt-1.5 w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[16px] font-extrabold outline-none focus:border-[#087f72]" />
            </label>
            <div className="mt-4 rounded-2xl bg-[#e8f6f3] px-4 py-3.5">
              <p className="text-[13px] font-bold text-[#47665a]">{bn ? 'প্রতি অর্ডারে আপনার আয়' : 'Your earning per order'}: <b className="text-[#075e59]">৳{perOrderEarn.toLocaleString('en-IN')}</b></p>
              <p className="mt-1 text-[20px] font-black text-[#075e59]">{bn ? 'মোট আয়' : 'Total'}: ৳{totalEarn.toLocaleString('en-IN')}</p>
            </div>
            <p className="mt-3 text-[12.5px] font-semibold leading-relaxed text-[#5b7377]">{bn ? 'এটা উদাহরণ হিসাব। আসল commission প্রতিটা পণ্যের পাশে প্যানেলে দেখা যায়।' : 'Example only. Exact commission per product shows inside the panel.'}</p>
          </div>

          <div className="rounded-3xl border border-[#dce8e6] bg-white p-6 shadow-lg shadow-[#075e59]/10">
            <h2 className="flex items-center gap-2 text-[18px] font-black"><Wallet size={20} className="text-[#087f72]" /> {bn ? 'Payout নিয়ম' : 'Payout rules'}</h2>
            <ol className="mt-4 space-y-3 text-[14px] font-semibold leading-relaxed text-[#33565a]">
              <li><b className="text-[#075e59]">1.</b> {bn ? 'অর্ডার delivered হলে commission hold-এ যায়।' : 'Delivered order commission goes on hold.'}</li>
              <li><b className="text-[#075e59]">2.</b> {bn ? '৭ দিন পর payable হয় (return-এর সময় পার হলে)।' : 'Payable after 7 days, once the return window passes.'}</li>
              <li><b className="text-[#075e59]">3.</b> {bn ? 'Payable কমপক্ষে ৳500 হলে বিকাশ বা Rocket-এ payout request করুন।' : 'Request payout by bKash or Rocket at ৳500 or more.'}</li>
            </ol>
            <p className="mt-4 rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-[#47665a]">
              {bn ? 'শুরু করতে কোনো monthly fee নেই। আয় শুধু delivered বিক্রি থেকে।' : 'No monthly fee to start. Earnings come only from delivered sales.'}
            </p>
          </div>
        </div>
      </section>

      <section id="brand-apply" className="container-app py-6" style={{ maxWidth: 1180 }}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#dce8e6] bg-white p-6 shadow-lg shadow-[#075e59]/10">
            <h2 className="flex items-center gap-2 text-[18px] font-black"><Megaphone size={20} className="text-[#087f72]" /> {bn ? 'ব্র্যান্ড আবেদন' : 'Brand application'}</h2>
            {user ? (
              <form onSubmit={submitBrand} className="mt-4 space-y-3">
                <p className="text-[13.5px] font-semibold leading-relaxed text-[#47665a]">
                  {bn ? 'Website লাগবে না। Shop-এর নাম, phone/WhatsApp আর Facebook বা TikTok link দিলেই আবেদন হবে। কোনো join fee নেই। Order এলে packing ও delivery আপনাকেই করতে হবে, RibhLife করবে না। Commission আপনি ঠিক করবেন — publisher 70%, RibhLife 30%, শুধু delivered order-এ।'
                      : 'No website needed. Shop name, phone/WhatsApp and a Facebook or TikTok link is enough. No join fee. You pack and deliver orders yourself. You set commission — publisher 70%, RibhLife 30%, delivered orders only.'}
                </p>
                <input required value={brand.brand_name} onChange={e => setBrand({ ...brand, brand_name: e.target.value })}
                  placeholder={bn ? 'ব্র্যান্ড / শপের নাম *' : 'Brand / shop name *'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <input value={brand.phone_whatsapp} onChange={e => setBrand({ ...brand, phone_whatsapp: e.target.value })}
                  inputMode="tel" placeholder={bn ? 'Phone / WhatsApp নম্বর' : 'Phone / WhatsApp number'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <input value={brand.facebook_url} onChange={e => setBrand({ ...brand, facebook_url: e.target.value })}
                  placeholder={bn ? 'Facebook page link (https://…)' : 'Facebook page link (https://…)'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <input value={brand.tiktok_url} onChange={e => setBrand({ ...brand, tiktok_url: e.target.value })}
                  placeholder={bn ? 'TikTok link (https://…) — FB না থাকলে এটা দিন' : 'TikTok link (https://…)'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <input value={brand.website_url} onChange={e => setBrand({ ...brand, website_url: e.target.value })}
                  placeholder={bn ? 'Website link (থাকলে, না থাকলে খালি রাখুন)' : 'Website link (optional)'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-[#9fc6bf] bg-[#f4f7f7] px-4 py-3">
                  {brand.logo_url
                    ? <img src={brand.logo_url} alt="" className="h-10 w-10 shrink-0 rounded-xl object-contain bg-white" />
                    : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#087f72]"><Store size={19} /></span>}
                  <span className="min-w-0 text-[13.5px] font-bold text-[#33565a]">
                    {brand.logo_url ? (bn ? 'Logo দেওয়া হয়েছে — বদলাতে tap করুন' : 'Logo added — tap to change')
                      : (bn ? 'Logo upload করুন (ছবি, 2 MB-এর নিচে)' : 'Upload logo (image, under 2 MB)')}
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={e => uploadBrandLogo(e.target.files?.[0])} />
                </label>
                <input value={brand.category} onChange={e => setBrand({ ...brand, category: e.target.value })}
                  placeholder={bn ? 'কী ধরনের পণ্য?' : 'Product category'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <input value={brand.commission_offer} onChange={e => setBrand({ ...brand, commission_offer: e.target.value })}
                  placeholder={bn ? 'পাবলিশারকে কত commission দিতে চান?' : 'Commission you offer publishers'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <textarea value={brand.contact_note} onChange={e => setBrand({ ...brand, contact_note: e.target.value })} rows={2}
                  placeholder={bn ? 'যোগাযোগের নম্বর / অন্য তথ্য' : 'Contact number / notes'}
                  className="w-full rounded-2xl border border-[#cfe0dc] px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#087f72]" />
                <button disabled={brandBusy} className="w-full rounded-full bg-[#087f72] py-3.5 text-[15px] font-extrabold text-white hover:bg-[#075e59] active:scale-[.98] disabled:opacity-60">
                  {brandBusy ? (bn ? 'পাঠানো হচ্ছে…' : 'Sending…') : (bn ? 'আবেদন পাঠান' : 'Send application')}
                </button>
                {brandMsg && <p className="rounded-2xl bg-[#e8f6f3] px-4 py-3 text-[13.5px] font-bold text-[#075e59]">{brandMsg}</p>}
                <div className="rounded-2xl bg-[#f4f7f7] px-4 py-3.5">
                  <p className="text-[13px] font-black text-[#0b3436]">{bn ? 'যাচাই checklist' : 'Verification checklist'}</p>
                  <ul className="mt-2 space-y-1.5">
                    {brandChecks.map(c => (
                      <li key={c.t} className={`flex items-center gap-2 text-[13px] font-bold ${c.ok ? 'text-[#075e59]' : 'text-[#5b7377]'}`}>
                        {c.ok ? <Check size={15} className="shrink-0" /> : <Circle size={13} className="shrink-0" />} {c.t}
                      </li>
                    ))}
                  </ul>
                  {myBrand && (
                    <p className="mt-2.5 border-t border-[#dce8e6] pt-2.5 text-[13px] font-bold leading-relaxed text-[#33565a]">
                      {bn ? 'আপনার আবেদন' : 'Your application'}: <b>{myBrand.brand_name}</b> —{' '}
                      {myBrand.status === 'approved' ? (bn ? 'approved, shop তৈরি হয়েছে — panel থেকে product যোগ করুন।' : 'approved, shop created.')
                        : myBrand.status === 'rejected' ? (bn ? 'approved হয়নি। তথ্য ঠিক করে আবার আবেদন করুন।' : 'not approved. Fix the details and apply again.')
                        : (bn ? 'যাচাই চলছে। Approval-এর আগে publish হবে না।' : 'under review. Nothing publishes before approval.')}
                    </p>
                  )}
                </div>
              </form>
            ) : (
              <>
                <p className="mt-2 text-[14px] leading-relaxed text-[#47665a]">{bn ? 'আবেদন করতে আগে free account খুলুন বা login করুন।' : 'Create a free account or log in first to apply.'}</p>
                <Link to={`/register?next=${encodeURIComponent('/reseller-portal#brand-apply')}`}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#087f72] px-6 py-3 text-[14px] font-extrabold text-white hover:bg-[#075e59] active:scale-[.97]">
                  {bn ? 'Account খুলে আবেদন করুন' : 'Create account & apply'} <ArrowRight size={16} />
                </Link>
              </>
            )}
          </div>

          <div className="rounded-3xl border border-[#dce8e6] bg-white p-6 shadow-lg shadow-[#075e59]/10">
            <h2 className="flex items-center gap-2 text-[18px] font-black"><HelpCircle size={20} className="text-[#087f72]" /> {bn ? 'সাধারণ প্রশ্ন' : 'Common questions'}</h2>
            <div className="mt-4 space-y-4">
              {faqs.map(([q, a]) => (
                <div key={q}>
                  <p className="text-[14.5px] font-extrabold">{q}</p>
                  <p className="mt-0.5 text-[13.5px] leading-relaxed text-[#47665a]">{a}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 flex items-center gap-1.5 rounded-2xl bg-[#f4f7f7] px-4 py-3 text-[12.5px] font-semibold leading-relaxed text-[#47665a]">
              <ShieldCheck size={15} className="shrink-0 text-[#087f72]" />
              {bn ? 'সাপোর্ট: ribhlife@gmail.com — অর্ডার ও ডেলিভারির দায়িত্ব RibhLife-এর।' : 'Support: ribhlife@gmail.com — RibhLife is responsible for orders and delivery.'}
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
