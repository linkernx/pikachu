import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import HowCashbackWorks from '../components/HowCashbackWorks';
import { CUSTOMER_CASHBACK_ENABLED } from '../lib/features';
import ProductCard, { Product, ProductSkeletonGrid } from '../components/ProductCard';
import { CategoryIcon, EmptyState, Spinner } from '../components/ui';
import { Reveal } from '../components/motion';

export default function Shop({ categoryFromRoute, searchMode }: { categoryFromRoute?: boolean; searchMode?: boolean }) {
  const { t, pick } = useLang();
  const site = useSite();
  const params = useParams();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';

  const [products, setProducts] = useState<Product[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const PAGE = 60;
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    category: categoryFromRoute ? params.slug || '' : sp.get('category') || '',
    min: sp.get('min') || '',
    max: sp.get('max') || '',
    avail: sp.get('avail') || '',
    cashback: sp.get('cashback') || '',
    sort: sp.get('sort') || 'popular'
  });

  useEffect(() => {
    setFilters(f => ({ ...f, category: categoryFromRoute ? params.slug || '' : f.category }));
  }, [params.slug, categoryFromRoute]);

  // One query builder for the first page and every "Load more" page, so the
  // filters can never drift between pages.
  const buildQuery = (offset: number): Record<string, any> => ({
    q: q || undefined,
    type: 'direct',
    category: filters.category || undefined,
    min: filters.min || undefined,
    max: filters.max || undefined,
    avail: filters.avail || undefined,
    cashback: filters.cashback || undefined,
    sort: filters.sort,
    limit: PAGE,
    offset
  });

  const reqSeq = React.useRef(0);
  useEffect(() => {
    const seq = ++reqSeq.current;
    setProducts(null);
    setPage(0);
    setHasMore(true);
    api.get<Product[]>(`/api/products${qs(buildQuery(0))}`)
      .then(list => { if (reqSeq.current === seq) { setProducts(list); setHasMore(list.length === PAGE); } })
      .catch(() => { if (reqSeq.current === seq) setProducts([]); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filters.category, filters.min, filters.max, filters.avail, filters.cashback, filters.sort]);

  /* Keep the URL in sync with the filters (shareable / reload-safe).
     On /category/:slug the category lives in the path instead. */
  useEffect(() => {
    if (categoryFromRoute) return;
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (filters.category) next.set('category', filters.category);
    if (filters.min) next.set('min', filters.min);
    if (filters.max) next.set('max', filters.max);
    if (filters.avail) next.set('avail', filters.avail);
    if (filters.cashback) next.set('cashback', filters.cashback);
    if (filters.sort && filters.sort !== 'popular') next.set('sort', filters.sort);
    if (next.toString() !== sp.toString()) setSp(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, q, categoryFromRoute]);

  const loadMore = async () => {
    if (!products || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await api.get<Product[]>(`/api/products${qs(buildQuery((page + 1) * PAGE))}`);
      setProducts(prev => [...(prev || []), ...next]);
      setPage(p => p + 1);
      setHasMore(next.length === PAGE);
    } catch { /* keep what is already shown */ }
    finally { setLoadingMore(false); }
  };

  const selectedCategory = (site?.categories || []).find(c => c.slug === filters.category);
  const title = searchMode ? t('shop.searchResults', { q }) :
    selectedCategory ? pick(selectedCategory, 'name') : t('shop.title.all');
  useEffect(() => {
    document.title = searchMode
      ? `${t('shop.searchResults', { q })} | RibhLife`
      : `${title} | RibhLife`;
  }, [title, searchMode, q, t]);
  const sub = searchMode ? '' : t('shop.sub.all');

  const set = (k: string, v: string) => {
    if (k === 'category' && categoryFromRoute && v !== (params.slug || '')) {
      navigate(v ? `/category/${v}` : '/products');
      return;
    }
    setFilters(f => ({ ...f, [k]: v }));
  };
  const activeCount = [filters.category, filters.min, filters.max, filters.avail, filters.cashback].filter(Boolean).length;
  const reset = () => setFilters({ category: categoryFromRoute ? params.slug || '' : '', min: '', max: '', avail: '', cashback: '', sort: 'popular' });

  const FilterPanel = (
    <div className="space-y-5">
      <div>
        <p className="label">{t('shop.category')}</p>
        <div className="max-h-52 space-y-0.5 overflow-y-auto pr-1">
          <button onClick={() => set('category', '')} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] ${!filters.category ? 'bg-[#f4f7f7] font-bold text-[#0b3436]' : 'text-[#52666a] hover:bg-[#eef4f3]'}`}>{t('c.all')}</button>
          {(site?.categories || []).map(c => (
            <button key={c.slug} onClick={() => set('category', c.slug)}
              className={`flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] ${filters.category === c.slug ? 'bg-[#f4f7f7] font-bold text-[#0b3436]' : 'text-[#52666a] hover:bg-[#eef4f3]'}`}>
              <CategoryIcon slug={c.slug} size={16} className="text-[#087f72]" /> {pick(c, 'name')}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="label">{t('shop.priceRange')}</p>
        <div className="flex items-center gap-2">
          <input type="number" inputMode="numeric" value={filters.min} onChange={e => set('min', e.target.value)} placeholder={t('c.min')} className="input py-1.5 text-[13px]" />
          <span className="text-[#b9cdc9]">–</span>
          <input type="number" inputMode="numeric" value={filters.max} onChange={e => set('max', e.target.value)} placeholder={t('c.max')} className="input py-1.5 text-[13px]" />
        </div>
      </div>

      <div>
        <p className="label">{t('shop.availability')}</p>
        <label className="mb-1.5 flex cursor-pointer items-center gap-2 text-[13px] text-[#52666a]">
          <input type="checkbox" checked={filters.avail === 'in'} onChange={e => set('avail', e.target.checked ? 'in' : '')} className="h-4 w-4 rounded border-[#d9e3df] text-[#087f72] focus:ring-[#087f72]" />
          {t('shop.inStockOnly')}
        </label>
      </div>

      {activeCount > 0 && (
        <button onClick={reset} className="w-full rounded-xl border border-[#d9e3df] py-2 text-[12px] font-bold text-[#52666a] hover:bg-[#eef4f3]">{t('c.reset')}</button>
      )}
    </div>
  );

  return (
    <div className="container-app py-4 sm:py-5">
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold text-[#52666a]">
        <Link to="/" className="hover:text-[#087f72]">{pick({name_en:'Home',name_bn:'হোম'}, 'name')}</Link><span>/</span>
        <span className="truncate text-[#0b3436]">{title}</span>
      </nav>
      <div className="no-scrollbar -mx-3 mb-4 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <button onClick={() => set('category','')} className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-extrabold ${!filters.category ? 'bg-[#0b3436] text-white' : 'bg-white text-[#0b3436] ring-1 ring-[#d9e3df]'}`}>{t('c.all')}</button>
        {(site?.categories || []).map(c => (
          <button key={c.slug} onClick={() => set('category', c.slug)} className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-extrabold ${filters.category === c.slug ? 'bg-[#0b3436] text-white' : 'bg-white text-[#0b3436] ring-1 ring-[#d9e3df]'}`}>{pick(c,'name')}</button>
        ))}
      </div>
      <div data-no-reveal className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b3436] via-[#0b3436] to-[#087f72] p-5 sm:p-7">
        <span aria-hidden="true" className="pointer-events-none absolute -right-8 top-0 h-full w-24 rotate-12 bg-[#087f72]/25" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{title}</h1>
            {sub && <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-white/75 sm:text-[13px]">{sub}</p>}
          </div>
        </div>
      </div>

      <div className="flex gap-5">
        <aside className="hidden w-56 shrink-0 lg:block">
          <div className="sticky top-36 rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[13px] font-extrabold text-[#0b3436]">{t('c.filter')}</p>
              {activeCount > 0 && <span className="chip bg-[#f4f7f7] text-[#0b3436]">{activeCount}</span>}
            </div>
            {FilterPanel}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-[#52666a]">
              {products ? `${products.length}${hasMore ? '+' : ''} ${t('shop.products')}` : t('c.loading')}
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setFilterOpen(true)} className="flex items-center gap-1.5 rounded-xl border border-[#d9e3df] bg-white px-3 py-2 text-[12px] font-bold text-[#52666a] lg:hidden">
                <SlidersHorizontal size={14} /> {t('c.filter')} {activeCount > 0 && <span className="chip bg-[#087f72] text-white">{activeCount}</span>}
              </button>
              <div className="relative">
                <select value={filters.sort} onChange={e => set('sort', e.target.value)} aria-label={t('c.sort')}
                  className="appearance-none rounded-xl border border-[#d9e3df] bg-white py-2 pl-3 pr-8 text-[12px] font-bold text-[#52666a] focus:border-[#087f72] focus:outline-none">
                  {['popular', 'newest', 'price_asc', 'price_desc', 'featured'].map(s => (
                    <option key={s} value={s}>{t(`shop.sort.${s}`)}</option>
                  ))}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b7f83]" />
              </div>
            </div>
          </div>

          {products === null ? <ProductSkeletonGrid n={12} /> : products.length === 0 ? (
            <EmptyState title={t('shop.noResults')} sub={searchMode ? q : undefined} action={
              <div className="flex flex-col items-center gap-2">
                <button onClick={reset} className="rounded-xl bg-[#0b3436] px-4 py-2 text-[13px] font-bold text-white">{t('c.reset')}</button>
                {searchMode && (
                  <Link to="/books" className="text-[12.5px] font-bold text-[#0b3436] hover:underline">{t('br.searchCta')}</Link>
                )}
              </div>
            } />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {products.map((p, i) => <Reveal key={p.id} delay={(i % 4) * 90} noBlur className="h-full"><ProductCard p={p} compact /></Reveal>)}
              </div>
              {hasMore && (
                <div className="mt-6 text-center">
                  <button onClick={loadMore} disabled={loadingMore} className="rounded-xl bg-[#0b3436] px-8 py-3 text-[13px] font-bold text-white transition hover:bg-[#087f72] disabled:opacity-60">
                    {loadingMore ? t('c.loading') : t('c.loadMore')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* cashback explainer on deal / store listing pages */}
      {CUSTOMER_CASHBACK_ENABLED && <HowCashbackWorks variant="compact" className="mt-8" />}

      {filterOpen && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-[#0b3436]/50" onClick={() => setFilterOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 anim-in">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-base font-extrabold text-[#0b3436]">{t('c.filter')}</p>
              <button onClick={() => setFilterOpen(false)} className="rounded-lg p-1.5 text-[#6b7f83] hover:bg-[#f4f7f7]" aria-label={t('c.close')}><X size={18} /></button>
            </div>
            {FilterPanel}
            <button onClick={() => setFilterOpen(false)} className="mt-5 w-full rounded-xl bg-[#0b3436] py-3 text-sm font-bold text-white">{t('c.apply')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
