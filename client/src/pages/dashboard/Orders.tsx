import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Package, Search, Truck, XCircle } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { EmptyState, Spinner, StatusChip } from '../../components/ui';
import CashbackTracker from '../../components/CashbackTracker';
import { useConfirm } from '../../components/ConfirmDialog';
import { useToast } from '../../lib/store';

export default function Orders() {
  const { t, lang, fmt } = useLang();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [params] = useSearchParams();
  const [filter, setFilter] = useState(params.get('filter') || 'all');
  const [query, setQuery] = useState('');

  const confirm = useConfirm();
  const { push } = useToast();
  const load = () => api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
  useEffect(() => { load(); }, []); // eslint-disable-line
  const cancelOrder = async (e: React.MouseEvent, o: any) => {
    e.preventDefault(); e.stopPropagation();
    const ok = await confirm({
      title: lang === 'bn' ? 'অর্ডার বাতিল করবেন?' : 'Cancel this order?',
      message: lang === 'bn' ? `${o.code} বাতিল করা হবে।` : `${o.code} will be cancelled.`,
      confirmLabel: lang === 'bn' ? 'হ্যাঁ, বাতিল করুন' : 'Yes, cancel order',
      cancelLabel: lang === 'bn' ? 'না' : 'No',
    });
    if (!ok) return;
    try {
      await api.post(`/api/orders/${o.code}/cancel`, {});
      push(lang === 'bn' ? 'অর্ডার বাতিল হয়েছে' : 'Order cancelled');
      load();
    } catch (err: any) {
      push(err?.data?.error || err?.message || (lang === 'bn' ? 'বাতিল করা যায়নি' : 'Could not cancel'), 'error');
    }
  };
  /* Status groups match the account-panel tiles (To Pay / To Ship / …). */
  const GROUPS: Record<string, string[]> = {
    active: ['pending_payment', 'payment_verification', 'confirmed', 'processing', 'shipped'],
    to_pay: ['pending_payment', 'payment_verification'],
    to_ship: ['confirmed', 'processing'],
    to_receive: ['shipped'],
    returns: ['returned', 'cancelled']
  };
  const list = (orders || []).filter(o => (filter === 'all' ? true : GROUPS[filter] ? GROUPS[filter].includes(o.status) : o.status === filter) && (!query.trim() || String(o.code).toLowerCase().includes(query.trim().toLowerCase())));
  const steps = lang === 'bn' ? ['অর্ডার','কনফার্ম','পাঠানো হচ্ছে','ডেলিভার্ড'] : ['Ordered','Confirmed','Shipped','Delivered'];
  const stepOf = (st:string) => st==='delivered'?3:st==='shipped'?2:['confirmed','processing'].includes(st)?1:0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[#0f1111]">{t('dash.orders')}</h1>
          <p className="text-[12px] text-[#565959]">{t('shop.sub.store')}</p>
        </div>
        <label className="flex min-w-[210px] items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-[#d5d9d9]"><Search size={15} className="text-[#767676]"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={lang==='bn'?'অর্ডার নম্বর খুঁজুন':'Search order number'} className="w-full bg-transparent text-[12.5px] outline-none"/></label>
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {[['all', t('c.all')], ['to_pay', lang==='bn'?'পেমেন্ট বাকি':'To Pay'], ['to_ship', lang==='bn'?'পাঠানো হবে':'To Ship'], ['to_receive', lang==='bn'?'পাবেন':'To Receive'], ['delivered', t('c.delivered')], ['returns', lang==='bn'?'রিটার্ন ও বাতিল':'Returns & Cancellations']].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold ${filter === v ? 'bg-[#f08804] text-white' : 'bg-white text-[#565959] ring-1 ring-[#d5d9d9] hover:bg-[#eaeded]'}`}>{l}</button>
          ))}
      </div>

      {orders === null ? <Spinner /> : list.length === 0 ? (
        <EmptyState icon={<Package size={22} />} title={t('dash.noOrders')}
          action={<Link to="/reseller" className="rounded-xl bg-[#f08804] px-4 py-2 text-[12px] font-bold text-white">{t('nav.store')}</Link>} />
      ) : (
        <div className="space-y-2.5">
          {list.map(o => (
            <Link key={o.id} to={`/dashboard/orders/${o.code}`} className="block rounded-2xl border border-[#d5d9d9] bg-white p-4 shadow-card transition hover:shadow-lift">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13.5px] font-extrabold text-[#0f1111]">{o.code}</p>
                  <p className="text-[11px] text-[#767676]">{fmtDate(o.created_at, lang)} · {o.items_count} {t('c.qty')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-extrabold text-[#0f1111]">{fmt(o.total)}</span>
                  <StatusChip status={o.status} />
                </div>
              </div>
              {!['returned','cancelled'].includes(o.status) && <div className="mt-4 flex items-start" aria-label={lang==='bn'?'অর্ডার ট্র্যাকিং':'Order tracking'}>
                {steps.map((label,i)=><div key={label} className="relative flex flex-1 flex-col items-center text-center">
                  {i>0 && <span className={`absolute right-1/2 top-3 h-0.5 w-full ${i<=stepOf(o.status)?'bg-[#f08804]':'bg-[#d5d9d9]'}`}/>}
                  <span className={`relative z-10 grid h-6 w-6 place-items-center rounded-full text-[10px] font-extrabold ring-4 ring-white ${i<=stepOf(o.status)?'bg-[#f08804] text-white':'bg-[#d5d9d9] text-[#767676]'}`}>{i<stepOf(o.status)?<Check size={12}/>:i===2?<Truck size={12}/>:i+1}</span>
                  <span className={`mt-1 text-[9.5px] font-bold ${i<=stepOf(o.status)?'text-[#232f3e]':'text-[#767676]'}`}>{label}</span>
                </div>)}
              </div>}
              {['pending_payment', 'payment_verification', 'confirmed', 'processing'].includes(o.status) && (
                <span className="mt-2 flex justify-end border-t border-[#d5d9d9] pt-2">
                  <button type="button" onClick={e => cancelOrder(e, o)}
                    className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#febd69] to-[#f08804] px-2.5 py-1 text-[11px] font-extrabold text-[#0f1111] shadow transition hover:brightness-110 active:scale-95">
                    <XCircle size={12} /> {lang === 'bn' ? 'অর্ডার বাতিল' : 'Cancel Order'}
                  </button>
                </span>
              )}
              {o.cashback_state && (
                <div className="mt-2 border-t border-[#d5d9d9] pt-2">
                  <CashbackTracker state={o.cashback_state} compact />
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
