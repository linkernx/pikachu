import React from 'react';
import { CUSTOMER_CASHBACK_ENABLED } from '../lib/features';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useLang } from '../i18n';
import { useAuth, useCart } from '../lib/store';
import { useFetch } from '../lib/useFetch';
import CashbackCalculator from '../components/CashbackCalculator';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, ImageWithFallback, Price, SectionHead } from '../components/ui';
import { useSite } from '../lib/site';

export default function CartPage() {
  const { t, pick, fmt, lang } = useLang();
  const { user } = useAuth();
  const cart = useCart();
  const nav = useNavigate();
  const site = useSite();
  const dDhaka = site?.settings.delivery_dhaka ?? 0;
  const dOutside = site?.settings.delivery_outside ?? 0;
  // Daily Best Deals for the empty-cart state — same /api/home data the
  // homepage rail uses; shown only when the cart is empty.
  const { data: homeData } = useFetch<{ sections: { key: string; items: any[] }[] }>('/api/home');

  if (!cart.items.length) {
    const daily = (homeData?.sections || []).find(s => s.key === 'daily')?.items || [];
    return (
      <div className="container-app py-10">
        <h1 className="mb-5 text-xl font-extrabold tracking-tight text-[#211133] sm:text-2xl">{t('cart.title')}</h1>
        <EmptyState icon={<ShoppingBag size={22} />} title={t('cart.empty')} sub={t('cart.emptySub')}
          action={<Link to="/reseller" className="rounded-xl bg-[#5b21b6] px-5 py-2.5 text-sm font-bold text-white">{t('cart.discover')}</Link>} />
        {daily.length > 0 && (
          <div className="mt-8">
            <SectionHead title={t('home.dailyDeals')} link="/products?sort=popular" />
            <ProductGrid products={daily.slice(0, 8)} />
          </div>
        )}
      </div>
    );
  }

  const cashbackTotal = CUSTOMER_CASHBACK_ENABLED ? cart.items.reduce((s, i) => s + (i.cashback || 0) * i.qty, 0) : 0;

  return (
    <div className="container-app py-6">
      <h1 className="mb-5 text-xl font-extrabold tracking-tight text-[#211133] sm:text-2xl">{t('cart.title')} <span className="text-sm font-semibold text-[#8b7aa8]">({cart.count})</span></h1>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-2.5">
          {cart.items.map(it => {
            const key = Object.values(it.variant || {}).join(',');
            return (
              <div key={it.productId + key} className="flex gap-3 rounded-2xl border border-[#e9e2f4] bg-white p-3 shadow-card">
                <Link to={`/product/${it.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f7f4fc]">
                  <ImageWithFallback src={it.image} alt={pick(it, 'name')} className="h-full w-full object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${it.slug}`} className="line-2 text-[13px] font-semibold text-[#211133] hover:text-[#5b21b6]">{pick(it, 'name')}</Link>
                  {Object.keys(it.variant || {}).length > 0 && (
                    <p className="mt-0.5 text-[11px] text-[#8b7aa8]">
                      {Object.entries(it.variant).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center rounded-lg border border-[#e9e2f4]">
                      <button onClick={() => cart.setQty(it.productId, key, it.qty - 1)} className="px-2 py-1.5 text-[#66547e] hover:bg-[#f7f4fc]" aria-label="Decrease"><Minus size={12} /></button>
                      <span className="w-7 text-center text-[12px] font-bold">{it.qty}</span>
                      <button onClick={() => cart.setQty(it.productId, key, it.qty + 1)} className="px-2 py-1.5 text-[#66547e] hover:bg-[#f7f4fc]" aria-label="Increase"><Plus size={12} /></button>
                    </div>
                    <div className="flex items-center gap-3">
                      <Price value={it.price * it.qty} size="sm" />
                      <button onClick={() => cart.remove(it.productId, key)} className="rounded-lg p-1.5 text-[#c4b2dd] hover:bg-red-50 hover:text-red-500" aria-label={t('cart.remove')}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <Link to="/reseller" className="inline-block text-[13px] font-bold text-[#5b21b6] hover:underline">← {t('cart.continue')}</Link>
        </div>

        <div className="h-fit rounded-2xl border border-[#e9e2f4] bg-white p-4 shadow-card lg:sticky lg:top-36">
          <h2 className="mb-3 text-base font-extrabold text-[#211133]">{t('co.summary')}</h2>
          <dl className="space-y-2 text-[13px]">
            <div className="flex justify-between"><dt className="text-[#66547e]">{t('c.subtotal')}</dt><dd className="font-semibold">{fmt(cart.subtotal)}</dd></div>
            <div className="flex justify-between">
              <dt className="text-[#66547e]">{t('c.delivery')} ({lang === 'bn' ? 'ঢাকা' : 'Dhaka'})</dt>
              <dd className="font-semibold text-[#d94f00]">{dDhaka === 0 ? (lang === 'bn' ? 'ফ্রি' : 'Free') : fmt(dDhaka)}</dd>
            </div>
            {cashbackTotal > 0 && (
              <div className="flex justify-between rounded-lg bg-[#fff4ec] px-2 py-1.5"><dt className="font-semibold text-[#d94f00]">💰 {t('c.cashback')}</dt><dd className="font-bold text-[#d94f00]">{cart.subtotal ? Math.round(cashbackTotal/cart.subtotal*100) : 0}%</dd></div>
            )}
            <div className="mt-1 flex justify-between border-t border-[#e9e2f4] pt-2.5 text-[15px]">
              <dt className="font-extrabold text-[#211133]">{t('c.total')}</dt>
              <dd className="font-extrabold text-[#f96302]">{fmt(cart.subtotal + dDhaka)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[11px] leading-relaxed text-[#8b7aa8]">
            {lang === 'bn'
              ? 'সারা বাংলাদেশে ফ্রি ডেলিভারি — আলাদা ডেলিভারি চার্জ নেই।'
              : 'Free delivery all over Bangladesh — no separate delivery charge.'}
          </p>
          <button onClick={() => nav('/checkout')} className="mt-4 w-full rounded-xl bg-[#f96302] py-3 text-sm font-bold text-white transition hover:bg-[#d94f00]">
            {t('cart.checkout')}
          </button>
          {CUSTOMER_CASHBACK_ENABLED && <div className="mt-4">
            <CashbackCalculator
              itemPrice={cart.subtotal}
              deliveryCharge={dDhaka}
              deliveryOutside={dOutside}
              estimatedCashback={cashbackTotal}
              currentAvailable={user?.wallet?.available || 0}
            />
          </div>}
        </div>
      </div>
    </div>
  );
}
