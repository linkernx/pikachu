import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Heart, Lock, Minus, Plus, RotateCcw, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useLang } from '../i18n';
import { cartItemKey, revalidateCartItems, setCheckoutSelection, useCart, useToast, useWishlist } from '../lib/store';
import { useFetch } from '../lib/useFetch';
import { useSite } from '../lib/site';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, ImageWithFallback, SectionHead } from '../components/ui';

/* Cart — reference 16937_4_amkh: steps, Select All, shop group card,
   checkbox items, Order Summary with coupon, green checkout.
   No fake wallet discount / free-shipping threshold / commission
   amount (cashback OFF, profit privacy). */
export default function CartPage() {
  const { t, pick, fmt, lang } = useLang();
  const bn = lang === 'bn';
  const cart = useCart();
  const wish = useWishlist();
  const { push } = useToast();
  const nav = useNavigate();
  const site = useSite();
  const [area, setArea] = useState<'dhaka'|'outside'>('dhaka');
  const dDhaka = area === 'dhaka' ? (site?.settings.delivery_dhaka ?? 60) : (site?.settings.delivery_outside ?? 120);
  const { data: homeData } = useFetch<{ sections: { key: string; items: any[] }[] }>('/api/home');
  const keyOf = cartItemKey;
  const [deselected, setDeselected] = useState<string[]>([]);
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState<{ code: string; discount: number } | null>(null);
  const [couponErr, setCouponErr] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  const [shopMap, setShopMap] = useState<Record<string, { name: string; slug: string }>>({});
  useEffect(() => {
    const slugs = [...new Set(cart.items.filter((i: any) => !i.shop_name).map(i => i.slug).filter(Boolean))];
    slugs.forEach(slug => {
      api.get<any>(`/api/products/${slug}`).then(r => {
        if (r?.shop?.name) setShopMap(m => ({ ...m, [slug]: { name: r.shop.name, slug: r.shop.slug || '' } }));
      }).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.items.map(i => i.slug).join(',')]);
  /* Live price/stock revalidation once on entry: stale lines are
     dropped/clamped, prices refreshed (guest cart kept on network error). */
  const revalidated = useRef(false);
  useEffect(() => {
    if (revalidated.current || !cart.items.length) return;
    revalidated.current = true;
    revalidateCartItems(cart.items).then(r => {
      if (r.changed) {
        cart.replaceItems(r.items);
        push(bn ? 'কার্টের দাম/স্টক আপডেট হয়েছে' : 'Cart prices/stock were updated', 'info');
      }
    }).catch(() => { /* keep cart as-is */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Forget deselections for items no longer in the cart. */
  useEffect(() => {
    setDeselected(d => {
      const keys = new Set(cart.items.map(keyOf));
      const next = d.filter(k => keys.has(k));
      return next.length === d.length ? d : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.items]);
  const shopOf = (it: any) => ({ name: it.shop_name || shopMap[it.slug]?.name || 'RibhLife Shops', slug: it.shop_slug || shopMap[it.slug]?.slug || '' });
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; slug: string; items: any[] }>();
    for (const it of cart.items) {
      const sh = shopOf(it);
      if (!map.has(sh.name)) map.set(sh.name, { ...sh, items: [] });
      map.get(sh.name)!.items.push(it);
    }
    return [...map.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.items, shopMap]);

  const selected = cart.items.filter(it => !deselected.includes(keyOf(it)));
  const subtotal = selected.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = applied?.discount || 0;
  const total = Math.max(0, subtotal + dDhaka - discount);
  const allSelected = deselected.length === 0 && cart.items.length > 0;

  /* An applied coupon must follow the cart: qty/selection/price changes
     re-validate it against the new subtotal, or clear it if it no longer
     applies (never show a stale discount). */
  const appliedCode = applied?.code;
  useEffect(() => {
    if (!appliedCode) return;
    if (subtotal <= 0) {
      setApplied(null);
      try { sessionStorage.removeItem('ribhlife-voucher'); } catch { /* ignore */ }
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api.get<any>(`/api/public/voucher?code=${encodeURIComponent(appliedCode)}&spend=${subtotal}`)
        .then(r => {
          if (cancelled) return;
          if (r?.valid && Number(r.discount || 0) > 0) {
            setApplied(a => (a && a.code === appliedCode && a.discount !== Number(r.discount)
              ? { code: appliedCode, discount: Number(r.discount) } : a));
          } else {
            setApplied(null);
            try { sessionStorage.removeItem('ribhlife-voucher'); } catch { /* ignore */ }
            setCouponErr(bn ? 'কার্ট বদলানোয় ভাউচারটি আর প্রযোজ্য নয়।' : 'That voucher no longer applies to this cart.');
          }
        })
        .catch(() => { /* transient failure: keep shown discount, server re-checks */ });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, appliedCode]);

  const applyCoupon = async () => {
    setCouponErr('');
    if (!coupon.trim()) return;
    setCouponBusy(true);
    try {
      const r = await api.get<any>(`/api/public/voucher?code=${encodeURIComponent(coupon.trim())}&spend=${subtotal}`).catch(() => null);
      if (!r) { setCouponErr(bn ? 'ভাউচার যাচাই করা যায়নি — আবার চেষ্টা করুন।' : 'Could not check the voucher — please try again.'); return; }
      if (!r.valid) {
        setCouponErr(r.reason === 'not_found' ? (bn ? 'এই কোডটি নেই।' : 'That voucher code does not exist.')
          : r.reason === 'expired' ? (bn ? 'এই ভাউচারের মেয়াদ শেষ।' : 'That voucher has expired.')
          : r.reason === 'min_spend' ? (bn ? `সর্বনিম্ন ৳${r.min_spend} অর্ডার লাগবে।` : `This voucher needs a minimum order of ৳${r.min_spend}.`)
          : t('cart.voucherInvalid'));
        return;
      }
      const off = Number(r.discount || 0);
      if (!off) { setCouponErr(bn ? 'এই অর্ডারে এই ভাউচার কোনো ছাড় দেয় না।' : 'This voucher gives no discount on this order.'); return; }
      setApplied({ code: r.code, discount: off });
      try { sessionStorage.setItem('ribhlife-voucher', r.code); } catch { /* ignore */ }
      push(bn ? 'ভাউচার যোগ হয়েছে' : 'Coupon applied');
    } finally { setCouponBusy(false); }
  };

  const proceed = () => {
    if (!selected.length) return;
    /* Selected-only checkout: hand the ticked keys to Checkout.
       Unselected items stay in the cart — never deleted here. */
    setCheckoutSelection(selected.map(keyOf));
    nav('/checkout');
  };

  if (!cart.items.length) {
    const daily = (homeData?.sections || []).find(s => s.key === 'daily')?.items || [];
    return (
      <div className="container-app py-10" style={{ maxWidth: 1180 }}>
        <h1 className="mb-5 text-[22px] font-black tracking-tight text-[#0b3436] sm:text-[26px]">{t('cart.title')}</h1>
        <EmptyState icon={<ShoppingBag size={22} />} title={t('cart.empty')} sub={t('cart.emptySub')}
          action={<Link to="/products" className="rounded-xl bg-[#087f72] px-5 py-2.5 text-sm font-extrabold text-white">{t('cart.discover')}</Link>} />
        {daily.length > 0 && (
          <div className="mt-8">
            <SectionHead title={t('home.dailyDeals')} link="/products?sort=popular" />
            <ProductGrid products={daily.slice(0, 8)} />
          </div>
        )}
      </div>
    );
  }

  const steps = bn ? ['শপিং কার্ট', 'চেকআউট', 'পেমেন্ট', 'অর্ডার সম্পন্ন'] : ['Shopping Cart', 'Checkout', 'Payment', 'Order Placed'];

  return (
    <div className="container-app min-w-0 max-w-full overflow-x-clip pb-32 pt-5 sm:pb-10" style={{ maxWidth: 1180 }}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-black tracking-tight text-[#0b3436] sm:text-[26px]">
          {bn ? 'শপিং কার্ট' : 'Shopping Cart'} <span className="text-[16px] font-bold text-[#5b7377]">({cart.count} {bn ? 'টি পণ্য' : 'Items'})</span>
        </h1>
        <ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#7d8f86] sm:gap-2 sm:text-[12px]" aria-label="Checkout steps">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-1.5 sm:gap-2">
              <span className={i === 0 ? 'text-[#087f72]' : ''}>{i + 1}. {s}</span>
              {i < steps.length - 1 && <ArrowRight size={12} className="text-[#b9ccc0]" />}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 max-w-full">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#dce8e6] bg-white px-4 py-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-extrabold text-[#0b3436]">
              <input type="checkbox" checked={allSelected}
                onChange={e => setDeselected(e.target.checked ? [] : cart.items.map(keyOf))}
                className="h-[18px] w-[18px] rounded accent-[#087f72]" />
              {bn ? 'সব সিলেক্ট করুন' : 'Select All'} ({cart.count} {bn ? 'টি' : 'Items'})
            </label>
            <button disabled={!selected.length}
              onClick={() => selected.forEach(it => cart.remove(it.productId, Object.values(it.variant || {}).join(',')))}
              className="shrink-0 rounded-lg border border-[#dce8e6] px-3 py-1.5 text-[12px] font-extrabold text-[#47665a] transition hover:border-red-300 hover:text-red-600 disabled:opacity-40">
              {bn ? 'সিলেক্ট করা মুছুন' : 'Remove Selected'}
            </button>
          </div>

          <div className="space-y-3">
          {groups.map(g => (
          <section key={g.name} className="min-w-0 max-w-full overflow-hidden rounded-3xl border border-[#dce8e6] bg-white shadow-sm">
            <h2 className="flex items-center gap-2 border-b border-[#eef3f0] px-4 py-3.5 text-[14px] font-extrabold text-[#0b3436] sm:px-5">
              <Store size={17} className="text-[#087f72]" />
              {g.slug ? <Link to={`/shop/${g.slug}`} className="hover:text-[#087f72]">{g.name}</Link> : g.name}
              <span className="text-[11px] font-bold text-[#7d8f86]">({g.items.reduce((n: number, i: any) => n + i.qty, 0)} {bn ? 'টি' : 'items'})</span>
            </h2>
            <div className="divide-y divide-[#eef3f0]">
              {g.items.map(it => {
                const key = Object.values(it.variant || {}).join(',');
                const k = keyOf(it);
                const checked = !deselected.includes(k);
                return (
                  <article key={k} className="flex min-w-0 max-w-full gap-3 px-4 py-4 sm:gap-4 sm:px-5">
                    <input type="checkbox" checked={checked} aria-label={pick(it, 'name')}
                      onChange={e => setDeselected(d => e.target.checked ? d.filter(x => x !== k) : [...d, k])}
                      className="mt-8 h-[18px] w-[18px] shrink-0 rounded accent-[#087f72]" />
                    <Link to={`/product/${it.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#f4f7f7] ring-1 ring-[#dce8e6] sm:h-24 sm:w-24">
                      <ImageWithFallback src={it.image} alt={pick(it, 'name')} className="h-full w-full object-contain p-1" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link to={`/product/${it.slug}`} className="line-2 text-[13.5px] font-extrabold leading-snug text-[#0b3436] hover:text-[#087f72]">{pick(it, 'name')}</Link>
                          {Object.keys(it.variant || {}).length > 0 && (
                            <p className="mt-1 text-[11.5px] font-semibold text-[#5b7377]">
                              {Object.entries(it.variant).map(([kk, v]) => `${kk}: ${v}`).join(' · ')}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11.5px] font-bold text-[#087f72]">{bn ? 'স্টকে আছে' : 'In Stock'}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-[15px] font-black text-[#0b3436]">{fmt(it.price)}</p>
                          {it.qty > 1 && <p className="mt-0.5 text-[12px] font-bold text-[#5b7377]">{fmt(it.price * it.qty)}</p>}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <div className="flex items-center rounded-lg border border-[#dce8e6]">
                          <button onClick={() => cart.setQty(it.productId, key, it.qty - 1)} className="px-2.5 py-1.5 text-[#47665a] hover:bg-[#eef8f4]" aria-label="Decrease"><Minus size={13} /></button>
                          <span className="w-7 text-center text-[13px] font-extrabold text-[#0b3436]">{it.qty}</span>
                          <button onClick={() => cart.setQty(it.productId, key, it.qty + 1)} className="px-2.5 py-1.5 text-[#47665a] hover:bg-[#eef8f4]" aria-label="Increase"><Plus size={13} /></button>
                        </div>
                        <span className="rounded-md bg-[#e8f4f1] px-2 py-1 text-[10.5px] font-extrabold text-[#087f72]">
                          {bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}
                        </span>
                        <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] font-bold text-[#5b7377]">
                          <button onClick={() => { if (!wish.has(it.productId)) wish.toggle(it.productId); cart.remove(it.productId, key); push(bn ? 'উইশলিস্টে সরানো হয়েছে' : 'Moved to wishlist'); }}
                            className="flex items-center gap-1 hover:text-red-500">
                            <Heart size={14} /> {bn ? 'উইশলিস্টে সরান' : 'Move to Wishlist'}
                          </button>
                          <button onClick={() => cart.remove(it.productId, key)} className="flex items-center gap-1 hover:text-red-600" aria-label={t('cart.remove')}>
                            <Trash2 size={14} /> {bn ? 'মুছুন' : 'Remove'}
                          </button>
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
          ))}
          </div>
          <Link to="/products" className="mt-4 inline-block text-[13px] font-extrabold text-[#087f72] hover:underline">← {t('cart.continue')}</Link>
        </div>

        {/* Order summary */}
        <aside className="min-w-0 max-w-full rounded-3xl border border-[#dce8e6] bg-white p-5 shadow-sm lg:sticky lg:top-36">
          <h2 className="text-[17px] font-black tracking-tight text-[#0b3436]">{bn ? 'অর্ডার সারাংশ' : 'Order Summary'}</h2>
          <dl className="mt-4 space-y-2.5 text-[13.5px]">
            <div className="flex justify-between">
              <dt className="font-semibold text-[#5b7377]">{bn ? 'সাবটোটাল' : 'Subtotal'} ({selected.reduce((s, i) => s + i.qty, 0)} {bn ? 'টি' : 'items'})</dt>
              <dd className="font-extrabold text-[#0b3436]">{fmt(subtotal)}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="font-semibold text-[#5b7377]">{bn ? 'ডেলিভারি চার্জ' : 'Shipping Fee'}</dt>
              <dd className="flex flex-wrap items-center justify-end gap-1.5">
                {(['dhaka','outside'] as const).map(v => (
                  <button key={v} onClick={() => setArea(v)} className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${area === v ? 'bg-[#087f72] text-white' : 'bg-[#e8f4f1] text-[#0b3436]'}`}>{v === 'dhaka' ? (bn ? 'ঢাকা' : 'Dhaka') : (bn ? 'ঢাকার বাইরে' : 'Outside')}</button>
                ))}
                <span className="font-extrabold text-[#0b3436]">{fmt(dDhaka)}</span>
              </dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between">
                <dt className="font-semibold text-[#087f72]">{bn ? 'কুপন ছাড়' : 'Coupon Discount'} ({applied?.code})</dt>
                <dd className="font-extrabold text-[#087f72]">−{fmt(discount)}</dd>
              </div>
            )}
          </dl>

          <div className="mt-5 border-t border-[#eef3f0] pt-4">
            <label htmlFor="cart-coupon" className="text-[13px] font-extrabold text-[#0b3436]">{bn ? 'কুপন / প্রোমো কোড' : 'Coupon / Promo Code'}</label>
            <div className="mt-2 flex min-w-0 gap-2">
              <input id="cart-coupon" value={coupon} onChange={e => setCoupon(e.target.value)}
                placeholder={bn ? 'কুপন কোড দিন' : 'Enter coupon code'}
                className="h-11 min-w-0 flex-1 rounded-xl border border-[#dce8e6] px-3.5 text-[13px] font-semibold text-[#0b3436] outline-none placeholder:text-[#7d8f86] focus:border-[#087f72] focus:ring-[3px] focus:ring-[#087f72]/15" />
              <button onClick={applyCoupon} disabled={couponBusy || !coupon.trim()}
                className="shrink-0 rounded-xl border border-[#dce8e6] px-4 sm:px-5 text-[13px] font-extrabold text-[#0b3436] transition hover:border-[#087f72] hover:text-[#087f72] disabled:opacity-40">
                {couponBusy ? t('c.loading') : (bn ? 'যোগ করুন' : 'Apply')}
              </button>
            </div>
            {couponErr && <p className="mt-2 text-[12px] font-bold text-red-600">{couponErr}</p>}
            {applied && <p className="mt-2 text-[12px] font-bold text-[#087f72]">✓ {applied.code} — {fmt(applied.discount)} {bn ? 'ছাড়' : 'off'}</p>}
          </div>

          <div className="mt-5 flex items-end justify-between border-t border-[#eef3f0] pt-4">
            <div>
              <p className="text-[15px] font-black text-[#0b3436]">{t('c.total')}</p>
              <p className="text-[11px] font-semibold text-[#7d8f86]">{bn ? 'ক্যাশ অন ডেলিভারি' : 'Cash on Delivery'}</p>
            </div>
            <p className="text-[22px] font-black tracking-tight text-[#0b3436]">{fmt(total)}</p>
          </div>
          <button onClick={proceed} disabled={!selected.length}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#087f72] py-3.5 text-[14.5px] font-extrabold text-white shadow-lg shadow-[#087f72]/25 transition hover:bg-[#087f72] active:scale-[.98] disabled:opacity-40">
            {bn ? 'চেকআউট করুন' : 'Proceed to Checkout'} ({selected.reduce((s, i) => s + i.qty, 0)} {bn ? 'টি' : 'Items'}) <ArrowRight size={16} />
          </button>
          {deselected.length > 0 && (
            <p className="mt-2 text-center text-[11px] font-semibold text-[#7d8f86]">
              {bn ? 'শুধু সিলেক্ট করা পণ্য চেকআউট হবে, বাকিগুলো কার্টেই থাকবে।' : 'Only selected items will be checked out; the rest stay in your cart.'}
            </p>
          )}
          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11.5px] font-semibold text-[#5b7377]">
            <Lock size={13} className="text-[#087f72]" /> {bn ? 'নিরাপদ চেকআউট' : '100% Secure Checkout'}
            <span className="text-[#cfe0d8]">|</span>
            <RotateCcw size={13} className="text-[#087f72]" /> {bn ? 'সহজ রিটার্ন' : 'Easy Returns'}
          </p>
          <p className="mt-1 text-center text-[11.5px] font-semibold text-[#5b7377]">{bn ? 'ক্যাশ অন ডেলিভারি উপলব্ধ' : 'Cash on Delivery Available'}</p>
        </aside>
      </div>

      {/* mobile sticky total */}
      <div className="fixed inset-x-0 z-40 flex items-center gap-3 border-t border-[#dce8e6] bg-white px-4 py-3 shadow-[0_-6px_18px_-10px_rgba(11,52,54,.35)] sm:hidden"
        style={{ bottom: 'calc(62px + env(safe-area-inset-bottom))' }}>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-black text-[#0b3436]">{t('c.total')}: {fmt(total)}</p>
          <p className="text-[11px] font-semibold text-[#7d8f86]">{selected.reduce((s, i) => s + i.qty, 0)} {bn ? 'টি পণ্য সিলেক্ট করা' : 'items selected'}</p>
        </div>
        <button onClick={proceed} disabled={!selected.length}
          className="shrink-0 rounded-xl bg-[#087f72] px-6 py-3 text-[14px] font-extrabold text-white shadow-md shadow-[#087f72]/25 disabled:opacity-40">
          {bn ? 'চেকআউট' : 'Checkout'} ({selected.reduce((s, i) => s + i.qty, 0)})
        </button>
      </div>
    </div>
  );
}
