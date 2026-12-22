import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, ChevronRight, RotateCcw, Search, Truck } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { ShopLogo } from '../components/ui';

interface Shop {
  id: number; slug: string; name: string; niche_bn: string; icon: string;
  product_count: number;
  delivery_charge_dhaka?: number; delivery_charge_outside?: number;
}

const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Tech & Gadgets', 'rannaghor-hub': 'Kitchen Essentials',
  'ghursaj': 'Home Living', 'glownext-bd': 'Beauty & Care',
  'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids Collection', 'boighor': 'Books', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Collection',
};

/* Customer shop directory (/shops) — the 10 real RibhLife shops.
   "Shops" links used to land on the publisher panel; customers now get
   this directory and each card opens that shop's storefront. */
export default function Shops({ hideResellerCta = false }: { hideResellerCta?: boolean } = {}) {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');

  const load = () => {
    setFailed(false); setShops(null);
    api.get('/api/reseller/shops')
      .then(r => setShops(r.shops || []))
      .catch(() => { setShops([]); setFailed(true); });
  };
  useEffect(load, []);
  useEffect(() => {
    document.title = bn ? 'শপ ডিরেক্টরি | RibhLife' : 'Shop Directory | RibhLife';
  }, [bn]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return shops || [];
    return (shops || []).filter(s =>
      `${s.name} ${s.niche_bn} ${NICHE_EN[s.slug] || ''}`.toLowerCase().includes(needle));
  }, [shops, q]);
  const total = (shops || []).reduce((a, s) => a + (s.product_count || 0), 0);

  return (
    <div className="container-app py-4 sm:py-6" style={{ maxWidth: 1180 }} data-no-reveal>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold text-[#5b7377]">
        <Link to="/" className="hover:text-[#087f72]">{bn ? 'হোম' : 'Home'}</Link><ChevronRight size={12} />
        <span className="font-bold text-[#0b3436]">{bn ? 'শপসমূহ' : 'Shops'}</span>
      </nav>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b3436] via-[#075e59] to-[#087f72] p-5 text-white sm:p-7">
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 top-0 h-full w-24 rotate-12 bg-white/10" />
        <div className="relative">
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{bn ? 'শপ ডিরেক্টরি' : 'Shop Directory'}</h1>
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-relaxed text-white/80 sm:text-[13.5px]">
            {bn
              ? `RibhLife-এর ${shops ? shops.length : 10}টি আলাদা শপ${shops ? ` · মোট ${total.toLocaleString()}টি পণ্য` : ''} — পছন্দের শপে ঢুকে ক্যাশ অন ডেলিভারিতে অর্ডার করুন। ডেলিভারি ঢাকায় ৳৬০, ঢাকার বাইরে ৳১২০।`
              : `${shops ? shops.length : 10} separate shops inside RibhLife${shops ? ` · ${total.toLocaleString()} products` : ''} — open a shop and order with Cash on Delivery. Delivery ৳60 in Dhaka, ৳120 outside.`}
          </p>
          <label className="relative mt-4 block max-w-md">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5b7377]" />
            <input value={q} onChange={e => setQ(e.target.value)}
              placeholder={bn ? 'শপ খুঁজুন…' : 'Search shops…'}
              className="h-11 w-full rounded-xl border border-white/30 bg-white pl-10 pr-3 text-[13px] font-semibold text-[#0b3436] outline-none placeholder:text-[#7d8f86] focus:ring-[3px] focus:ring-white/40" />
          </label>
        </div>
      </section>

      {shops === null ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => <div key={i} className="skeleton h-[196px] rounded-3xl" />)}
        </div>
      ) : failed ? (
        <div className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-10 text-center">
          <p className="font-extrabold text-[#0b3436]">{bn ? 'শপ লোড করা যায়নি' : 'Shops could not be loaded'}</p>
          <button onClick={load} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#087f72] px-5 py-2.5 text-[13px] font-extrabold text-white">
            <RotateCcw size={14} /> {bn ? 'আবার চেষ্টা করুন' : 'Try again'}
          </button>
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-5 rounded-3xl border border-[#dce8e6] bg-white p-12 text-center font-bold text-[#5b7377]">
          {bn ? 'এই নামে কোনো শপ নেই।' : 'No shop matches that search.'}
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {visible.map(sh => (
            <Link key={sh.id} to={`/shop/${sh.slug}`}
              className="group overflow-hidden rounded-3xl border border-[#dce8e6] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#075e59]/10">
              <div className="flex items-center justify-between bg-gradient-to-br from-[#087f72] to-[#0b3436] px-4 py-4">
                <ShopLogo name={sh.name} slug={sh.slug} size="lg" />
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-extrabold text-white">
                  {sh.product_count > 0
                    ? `${sh.product_count.toLocaleString()} ${bn ? 'পণ্য' : sh.product_count === 1 ? 'product' : 'products'}`
                    : (bn ? 'শীঘ্রই আসছে' : 'Coming soon')}
                </span>
              </div>
              <div className="px-4 py-3.5">
                <b className="flex items-center gap-1 truncate text-[15px] font-black tracking-tight text-[#0b3436] group-hover:text-[#087f72]">
                  <span className="truncate">{sh.name}</span>
                  <BadgeCheck size={15} className="shrink-0 text-[#087f72]" />
                </b>
                <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-[#5b7377]">
                  {bn ? sh.niche_bn : (NICHE_EN[sh.slug] || sh.niche_bn)}
                </span>
                <span className="mt-2 flex items-center gap-1 text-[11px] font-bold text-[#5b7377]">
                  <Truck size={12} className="text-[#087f72]" />
                  {bn ? 'ডেলিভারি ৳৬০ / ৳১২০' : 'Delivery ৳60 / ৳120'}
                </span>
                <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-[#e8f6f3] px-2.5 py-1 text-[11px] font-extrabold text-[#075e59]">
                  {bn ? 'শপ দেখুন' : 'View Shop'} <ArrowRight size={12} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!hideResellerCta && <section className="mt-6 rounded-3xl border border-[#dce8e6] bg-white p-5 sm:p-6">
        <h2 className="text-[16px] font-black text-[#0b3436]">{bn ? 'এই শপের পণ্য শেয়ার করে আয় করুন' : 'Share these shops and earn'}</h2>
        <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#5b7377]">
          {bn
            ? 'পাবলিশারদের জন্য আলাদা ওয়েবসাইট আছে — লগইন করে নিজের ট্র্যাকিং লিংক দিয়ে বিক্রি করুন।'
            : 'Publishers have a separate website — log in there to sell with your own tracking link.'}
        </p>
        <Link to="/reseller-portal" className="mt-4 inline-block rounded-xl bg-[#087f72] px-5 py-2.5 text-[13px] font-extrabold text-white shadow hover:bg-[#075e59]">
          {bn ? 'পাবলিশার হোন' : 'Become a Publisher'}
        </Link>
      </section>}
    </div>
  );
}
