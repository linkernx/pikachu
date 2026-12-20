import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Star } from 'lucide-react';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { ImageWithFallback, Spinner } from '../../components/ui';

/* Write a Review — reference 16958_16_ezy0, dedicated screen.
   Real submit via POST /api/reviews (delivered order required by server).
   No photo-reward / anonymous promise: no customer upload API exists and
   the server shows the reviewer's first name. */
export default function Review() {
  const { code } = useParams();
  const { t, lang, pick } = useLang();
  const bn = lang === 'bn';
  const nav = useNavigate();
  const [o, setO] = useState<any | null>(null);
  const [err, setErr] = useState(false);
  const [itemIdx, setItemIdx] = useState(0);
  const [rating, setRating] = useState(5);
  const [seller, setSeller] = useState(5);
  const [delivery, setDelivery] = useState(5);
  const [chips, setChips] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get(`/api/orders/${code}`).then(setO).catch(() => setErr(true)); }, [code]);

  if (err) return <div className="py-16 text-center text-sm font-semibold text-[#5f7269]">{t('c.notFound')} · <Link to="/dashboard/orders" className="link">{t('dash.orders')}</Link></div>;
  if (!o) return <Spinner />;

  const item = o.items?.[itemIdx];
  const chipOptions = bn
    ? ['সাইজ ঠিক আছে', 'ভালো কাপড়', 'দ্রুত ডেলিভারি', 'রঙ সুন্দর', 'দাম অনুযায়ী ভালো']
    : ['True to Size', 'High Quality Fabric', 'Fast Delivery', 'Great Color', 'Value for Money'];
  const stars = (value: number, set: (n: number) => void, size = 26) => (
    <span className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" onClick={() => set(n)} aria-label={`${n} star`} className="p-0.5">
          <Star size={size} className={n <= value ? 'text-amber-400' : 'text-[#cbd8d5]'} fill={n <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </span>
  );

  const submit = async () => {
    if (!item) return;
    setMsg(null); setBusy(true);
    const parts = [...chips, comment.trim(),
      `${bn ? 'সেলার সার্ভিস' : 'Seller Service'}: ${seller}/5 · ${bn ? 'ডেলিভারি অভিজ্ঞতা' : 'Delivery Experience'}: ${delivery}/5`,
    ].filter(Boolean);
    try {
      await api.post('/api/reviews', { slug: item.slug, rating, comment: parts.join(' ') });
      setMsg({ type: 'ok', text: bn ? 'ধন্যবাদ! আপনার রিভিউ প্রকাশিত হয়েছে।' : 'Thank you! Your review is published.' });
    } catch (e: any) {
      setMsg({ type: 'err', text: e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error') });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[#7d8f86]">
        <Link to="/dashboard/orders" className="hover:text-[#087f72]">{bn ? 'আমার অর্ডার' : 'My Orders'}</Link><span>›</span>
        <Link to={`/dashboard/orders/${o.code}`} className="hover:text-[#087f72]">{bn ? 'অর্ডার' : 'Order'} #{o.code}</Link><span>›</span>
        <span className="font-bold text-[#0b3436]">{bn ? 'রিভিউ লিখুন' : 'Write a Review'}</span>
      </nav>
      <div>
        <h1 className="text-xl font-black tracking-tight text-[#0b3436] sm:text-2xl">{bn ? 'রিভিউ লিখুন' : 'Write a Review'}</h1>
        <p className="mt-0.5 text-[12.5px] text-[#5f7269]">
          {bn ? `আপনার মতামত অন্য ক্রেতাদের সাহায্য করবে। অর্ডার #${o.code}-এর অভিজ্ঞতা শেয়ার করুন।`
              : `Your feedback helps other buyers. Share your experience with Order #${o.code}.`}
        </p>
      </div>

      <div className="flex items-center gap-2.5 rounded-2xl border border-[#cdeadd] bg-[#eef8f4] px-4 py-3">
        <BadgeCheck size={20} className="shrink-0 text-[#087f72]" />
        <div className="min-w-0">
          <p className="text-[13px] font-extrabold text-[#0b3436]">
            {bn ? 'অর্ডার' : 'Order'} #{o.code}
            {o.status === 'delivered' && <> · {bn ? 'ডেলিভারি হয়েছে' : 'Delivered'} {fmtDate(o.updated_at || o.created_at, lang)}</>}
          </p>
          <p className="text-[11.5px] font-semibold text-[#5f7269]">{bn ? 'বিক্রেতা: RibhLife Shops' : 'Sold by: RibhLife Shops'}</p>
        </div>
      </div>

      {o.status !== 'delivered' ? (
        <p className="rounded-2xl border border-[#dce8e6] bg-white p-5 text-[13px] font-semibold text-[#5f7269]">
          {bn ? 'শুধুমাত্র ডেলিভারি হওয়া অর্ডারের ক্রেতারা রিভিউ দিতে পারেন। ডেলিভারির পর এখান থেকে রিভিউ দিন।'
              : 'Only customers with a delivered order can review it. Please come back after delivery.'}
        </p>
      ) : item && (
        <section className="rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-card sm:p-5">
          {(o.items || []).length > 1 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {o.items.map((it: any, i: number) => (
                <button key={it.id} type="button" onClick={() => setItemIdx(i)}
                  className={`rounded-xl border px-3 py-2 text-[12px] font-extrabold ${i === itemIdx ? 'border-[#087f72] bg-[#e8f6f3] text-[#087f72]' : 'border-[#dce8e6] text-[#47665a]'}`}>
                  {pick(it, 'name')}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-start gap-4">
            <Link to={`/product/${item.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#eef6f1] ring-1 ring-[#dce8e6]">
              <ImageWithFallback src={item.images?.[0]} alt={pick(item, 'name')} className="h-full w-full object-contain" />
            </Link>
            <div className="min-w-[200px] flex-1">
              <p className="text-[14.5px] font-extrabold leading-snug text-[#0b3436]">{pick(item, 'name')}</p>
              <p className="mt-0.5 text-[11.5px] font-semibold text-[#7d8f86]">
                {item.variant ? Object.entries(JSON.parse(item.variant)).map(([k, v]) => `${k}: ${v}`).join(' · ') : ''} × {item.qty}
              </p>
            </div>
            <div className="shrink-0">
              <p className="text-[12px] font-extrabold text-[#0b3436]">{bn ? 'পণ্যটি রেট করুন:' : 'Rate this Product:'}</p>
              <div className="mt-1">{stars(rating, setRating, 28)}</div>
              <p className="mt-0.5 text-[11.5px] font-bold text-[#087f72]">
                {[bn ? 'খারাপ' : 'Poor', bn ? 'মোটামুটি' : 'Fair', bn ? 'ভালো' : 'Good', bn ? 'খুব ভালো' : 'Very Good', bn ? 'অসাধারণ' : 'Excellent'][rating - 1]}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {chipOptions.map(chip => (
              <button key={chip} type="button"
                onClick={() => setChips(c => c.includes(chip) ? c.filter(x => x !== chip) : [...c, chip])}
                className={`rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition ${chips.includes(chip) ? 'border-[#087f72] bg-[#e8f6f3] text-[#087f72]' : 'border-[#cdeadd] bg-white text-[#47665a] hover:bg-[#e8f6f3]'}`}>
                {chips.includes(chip) ? '✓ ' : ''}{chip}
              </button>
            ))}
          </div>

          <p className="mt-4 text-[12.5px] font-extrabold text-[#0b3436]">{bn ? 'রিভিউয়ের বিস্তারিত' : 'Review Details'}</p>
          <textarea value={comment} onChange={e => setComment(e.target.value)} rows={4} maxLength={1000}
            placeholder={bn ? 'পণ্যটি কেমন লেগেছে লিখুন…' : 'Tell us what you liked or disliked about this product…'}
            className="mt-2 w-full rounded-xl border border-[#dce8e6] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#087f72]" />

          <div className="mt-4 grid gap-4 border-t border-[#eef3f0] pt-4 sm:grid-cols-2">
            <div>
              <p className="text-[12.5px] font-extrabold text-[#0b3436]">{bn ? 'সেলার সার্ভিস রেট করুন' : 'Rate Seller Service'}</p>
              <div className="mt-1">{stars(seller, setSeller, 22)}</div>
            </div>
            <div>
              <p className="text-[12.5px] font-extrabold text-[#0b3436]">{bn ? 'ডেলিভারি অভিজ্ঞতা রেট করুন' : 'Rate Delivery Experience'}</p>
              <div className="mt-1">{stars(delivery, setDelivery, 22)}</div>
            </div>
          </div>

          {msg && <p className={`mt-4 rounded-xl px-3.5 py-2.5 text-[12.5px] font-bold ${msg.type === 'ok' ? 'bg-[#e8f6f3] text-[#087f72]' : 'bg-red-50 text-red-600'}`}>{msg.text}</p>}
          <div className="mt-5 flex items-center justify-end gap-2">
            <button type="button" onClick={() => nav(`/dashboard/orders/${o.code}`)}
              className="rounded-xl px-4 py-2.5 text-[13px] font-bold text-[#47665a] hover:bg-[#eef6f1]">{bn ? 'বাতিল' : 'Cancel'}</button>
            <button type="button" onClick={submit} disabled={busy}
              className="rounded-xl bg-[#0a9d6c] px-6 py-2.5 text-[13px] font-extrabold text-white shadow hover:bg-[#087f72] disabled:opacity-60">
              {busy ? t('c.loading') : (bn ? 'রিভিউ জমা দিন' : 'Submit Review')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
