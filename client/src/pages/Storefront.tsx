import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, MessageCircle, Package, Search, Share2 } from 'lucide-react';
import { api } from '../lib/api';

const tk = (v: number) => '৳' + Math.round(Number(v || 0)).toLocaleString('en-IN');

/* Public publisher storefront (/store/<slug>) — layout matches the
   Store Settings live preview (reference 16978): banner, logo, name,
   verified badge, bio, Message on WhatsApp / Share Store, product
   cards with final price only. Prices already include the publisher's
   default markup; Buy Now goes through their tracking link and the
   server locks that price in — the markup amount itself, buy cost
   and commission are never shown to customers. The preview's
   "Add to Cart" slot is "Details" here: the normal cart checkout
   cannot carry publisher attribution/markup, so a real cart button
   would silently drop the publisher's commission. */
export default function Storefront() {
  const { slug } = useParams();
  const [data, setData] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [featured, setFeatured] = useState<any[]>([]);

  /* Publisher placement: brand Featured cards on this storefront.
     Impressions/clicks are anonymous + deduped server-side; the
     card link goes through this publisher's tracking link. */
  useEffect(() => {
    if (!slug) return;
    api.get(`/api/store/${encodeURIComponent(slug)}/featured`).then(r => {
      const cards = r.featured || [];
      setFeatured(cards);
      if (cards.length) {
        let vid = '';
        try {
          vid = localStorage.getItem('ribhlife_vid') || '';
          if (!vid) {
            vid = Math.random().toString(36).slice(2) + Date.now().toString(36);
            localStorage.setItem('ribhlife_vid', vid);
          }
        } catch { /* ignore */ }
        api.post('/api/placements/events', { type: 'impression',
          booking_ids: cards.map((c: any) => c.booking_id),
          visitor_id: vid }).catch(() => {});
      }
    }).catch(() => setFeatured([]));
  }, [slug]);

  const load = (query = '') => {
    api.get(`/api/store/${encodeURIComponent(slug || '')}${query ? `?q=${encodeURIComponent(query)}` : ''}`)
      .then(r => { setData(r); setFailed(false); })
      .catch(() => setFailed(true));
  };
  useEffect(() => { load(); }, [slug]);
  useEffect(() => {
    if (data?.store?.name) document.title = `${data.store.name} | RibhLife`;
  }, [data?.store?.name]);
  useEffect(() => {
    const t = setTimeout(() => { if (data) load(q.trim()); }, 350);
    return () => clearTimeout(t);
  }, [q]);

  if (failed) return (
    <div className="mx-auto w-full max-w-[560px] px-4 py-16 text-center">
      <p className="text-4xl">🏬</p>
      <h1 className="mt-3 text-[19px] font-extrabold text-[#0b3436]">Store পাওয়া যায়নি</h1>
      <p className="mt-1 text-[13px] text-[#52666a]">Link-টা ঠিক আছে কিনা দেখো, অথবা সব shop দেখো।</p>
      <Link to="/shops" className="mt-5 inline-block rounded-xl bg-[#087f72] px-6 py-3 text-[13.5px] font-extrabold text-white">সব Shop দেখো</Link>
    </div>
  );
  if (!data) return <div className="py-16 text-center text-[13px] text-[#52666a]">Store load হচ্ছে…</div>;

  const st = data.store;
  const buyLink = (p: any) => `/r/${st.code}/${p.slug}?store=1`;
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: st.name, url });
      else await navigator.clipboard.writeText(url);
    } catch { /* user cancelled */ }
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-3 pb-10 sm:px-5" data-no-reveal>
      <section className="overflow-hidden rounded-b-3xl border border-[#d9e3df] bg-white sm:mt-4 sm:rounded-3xl">
        <div className="relative h-[120px] bg-gradient-to-r from-[#0b3436] via-[#075e59] to-[#087f72] sm:h-[160px]">
          {st.cover_url && <img src={st.cover_url} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="px-4 pb-4 sm:px-6 sm:pb-5">
          <div className="relative -mt-9 flex items-end gap-3">
            {st.avatar_url
              ? <img src={st.avatar_url} alt="" className="h-[72px] w-[72px] shrink-0 rounded-full border-[3px] border-white object-cover shadow" />
              : <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full border-[3px] border-white bg-[#065f57] text-[28px] font-extrabold text-white shadow">{(st.name || 'R').slice(0, 1).toUpperCase()}</span>}
            <div className="min-w-0 pb-1">
              <h1 className="truncate text-[20px] font-extrabold tracking-tight text-[#0f172a]">{st.name}</h1>
              {st.badge && (
                <p className="flex items-center gap-1 text-[11.5px] font-bold text-[#059669]">
                  <BadgeCheck size={14} aria-hidden /> Verified RibhLife Publisher
                  {st.location && <span className="font-semibold text-[#64748b]">· {st.location}</span>}
                </p>
              )}
            </div>
          </div>
          {st.bio && <p className="mt-2.5 max-w-[640px] text-[13px] leading-relaxed text-[#52666a]">{st.bio}</p>}
          <div className="mt-3 flex gap-2">
            {st.whatsapp && (
              <a href={`https://wa.me/88${String(st.whatsapp).replace(/\D/g, '').replace(/^88/, '')}`}
                target="_blank" rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2.5 text-[12.5px] font-extrabold text-white sm:max-w-[260px]">
                <MessageCircle size={15} /> Message on WhatsApp
              </a>)}
            <button onClick={share}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#d9e3df] px-3.5 py-2.5 text-[12.5px] font-extrabold text-[#334155] sm:max-w-[260px]">
              <Share2 size={15} /> Share Store
            </button>
          </div>
          <p className="mt-2.5 text-[12px] font-bold text-[#52666a]">
            ক্যাশ অন ডেলিভারি · ডেলিভারি ঢাকায় ৳60, ঢাকার বাইরে ৳120
          </p>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="mt-4" aria-label="Featured">
          <h2 className="mb-2.5 text-[16px] font-black tracking-tight text-[#0b3436]">Featured</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {featured.map((c: any) => {
              const p = c.product;
              const click = () => {
                let vid = '';
                try { vid = localStorage.getItem('ribhlife_vid') || ''; } catch { /* ignore */ }
                api.post('/api/placements/events', { type: 'click',
                  booking_id: c.booking_id, visitor_id: vid }).catch(() => {});
              };
              return (
                <article key={c.booking_id}
                  className="relative flex min-w-0 flex-col rounded-2xl border border-[#f0d9ae] bg-white p-2.5">
                  <span className="absolute left-2 top-2 z-10 rounded-full bg-[#e8890c] px-2 py-0.5 text-[10.5px] font-black uppercase tracking-wide text-white shadow">
                    Featured
                  </span>
                  <Link to={c.href} onClick={click} className="block"
                    aria-label={p ? (p.name_bn || p.name_en) : c.shop.name}>
                    {p?.images?.[0]
                      ? <img src={p.images[0]} alt={p.name_bn || p.name_en} loading="lazy"
                          className="aspect-[4/3] w-full rounded-xl bg-white object-contain" />
                      : <span className="grid aspect-[4/3] w-full place-items-center rounded-xl bg-gradient-to-br from-[#087f72] to-[#0b3436] px-3 text-center text-[15px] font-black text-white">
                          {c.shop.name}
                        </span>}
                  </Link>
                  <p className="mt-2 line-clamp-2 min-h-[34px] text-[12.5px] font-bold leading-snug text-[#0f172a]">
                    {p ? (p.name_bn || p.name_en) : c.shop.name}
                  </p>
                  <p className="truncate text-[11.5px] font-bold text-[#087f72]">{c.shop.name}</p>
                  {p && <p className="mt-0.5 text-[15px] font-extrabold text-[#0f172a]">{tk(p.price)}</p>}
                  <Link to={c.href} onClick={click}
                    className="mt-2 rounded-lg bg-[#059669] py-2.5 text-center text-[12px] font-extrabold text-white">
                    {p ? 'Buy Now' : 'শপ দেখুন'}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-4 flex items-center gap-2 rounded-full border border-[#d9e3df] bg-white px-4 py-2.5">
        <Search size={16} className="shrink-0 text-[#7d9296]" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="এই store-এ product খুঁজো…"
          aria-label="Search this store"
          className="w-full bg-transparent text-[13px] font-semibold text-[#0b3436] outline-none placeholder:text-[#93a8ab]" />
      </div>

      {data.products.length === 0
        ? <p className="py-12 text-center text-[13px] font-semibold text-[#64748b]">কোনো product পাওয়া যায়নি।</p>
        : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {data.products.map((p: any) => (
              <article key={p.id} className="flex min-w-0 flex-col rounded-2xl border border-[#d9e3df] bg-white p-2.5">
                <Link to={buyLink(p)} className="block" aria-label={p.name_bn || p.name_en}>
                  {p.images?.[0]
                    ? <img src={p.images[0]} alt={p.name_bn || p.name_en} loading="lazy"
                        className="aspect-[4/3] w-full rounded-xl bg-white object-contain" />
                    : <span className="grid aspect-[4/3] w-full place-items-center rounded-xl bg-[#f1f5f9] text-[#94a3b8]"><Package size={34} /></span>}
                </Link>
                <p className="mt-2 line-clamp-2 min-h-[34px] text-[12.5px] font-bold leading-snug text-[#0f172a]">{p.name_bn || p.name_en}</p>
                <p className="mt-0.5 text-[15px] font-extrabold text-[#0f172a]">{tk(p.price)}</p>
                <div className="mt-2 flex gap-1.5">
                  <Link to={buyLink(p)}
                    className="flex-1 rounded-lg border border-[#d9e3df] py-2.5 text-center text-[12px] font-extrabold text-[#334155]">
                    Details
                  </Link>
                  <Link to={buyLink(p)}
                    className="flex-1 rounded-lg bg-[#059669] py-2.5 text-center text-[12px] font-extrabold text-white">
                    Buy Now
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      <p className="mt-8 text-center text-[11.5px] font-semibold text-[#93a8ab]">
        Powered by <Link to="/" className="font-extrabold text-[#087f72]">RibhLife</Link> · Profit in Every Step
      </p>
    </div>
  );
}
