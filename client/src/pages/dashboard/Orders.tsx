import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Package, XCircle } from 'lucide-react';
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

  const confirm = useConfirm();
  const { push } = useToast();
  const load = () => api.get('/api/orders').then(setOrders).catch(() => setOrders([]));
  useEffect(() => { load(); }, []); // eslint-disable-line
  const cancelOrder = async (e: React.MouseEvent, o: any) => {
    e.preventDefault(); e.stopPropagation();
    const ok = await confirm({
      title: lang === 'bn' ? 'অর্ডার বাতিল করবেন?' : 'Cancel this order?',
      message: lang === 'bn' ? `${o.code} বাতিল হলে ক্যাশব্যাক পাওয়া যাবে না।` : `Cashback for ${o.code} will not be payable after cancellation.`,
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
  const list = (orders || []).filter(o => filter === 'all' ? true : GROUPS[filter] ? GROUPS[filter].includes(o.status) : o.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-forest-900">{t('dash.orders')}</h1>
          <p className="text-[12px] text-slate-500">{t('shop.sub.store')}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[['all', t('c.all')], ['active', lang === 'bn' ? 'চলমান' : 'Active'], ['delivered', t('c.delivered')], ['cancelled', t('c.cancelled')]].map(([v, l]) => (
            <button key={v} onClick={() => setFilter(v)}
              className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold ${filter === v ? 'bg-forest-900 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50'}`}>{l}</button>
          ))}
        </div>
      </div>

      {orders === null ? <Spinner /> : list.length === 0 ? (
        <EmptyState icon={<Package size={22} />} title={t('dash.noOrders')}
          action={<Link to="/reseller" className="rounded-xl bg-forest-900 px-4 py-2 text-[12px] font-bold text-white">{t('nav.store')}</Link>} />
      ) : (
        <div className="space-y-2.5">
          {list.map(o => (
            <Link key={o.id} to={`/dashboard/orders/${o.code}`} className="block rounded-2xl border border-slate-100 bg-white p-4 shadow-card transition hover:shadow-lift">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13.5px] font-extrabold text-forest-900">{o.code}</p>
                  <p className="text-[11px] text-slate-400">{fmtDate(o.created_at, lang)} · {o.items_count} {t('c.qty')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-extrabold text-slate-800">{fmt(o.total)}</span>
                  <StatusChip status={o.status} />
                </div>
              </div>
              {['pending_payment', 'payment_verification', 'confirmed', 'processing'].includes(o.status) && (
                <span className="mt-2 flex justify-end border-t border-slate-50 pt-2">
                  <button type="button" onClick={e => cancelOrder(e, o)}
                    className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#ffab73] to-[#f96302] px-2.5 py-1 text-[11px] font-extrabold text-[#0b1e3a] shadow transition hover:brightness-110 active:scale-95">
                    <XCircle size={12} /> {lang === 'bn' ? 'অর্ডার বাতিল' : 'Cancel Order'}
                  </button>
                </span>
              )}
              {o.cashback_state && (
                <div className="mt-2 border-t border-slate-50 pt-2">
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
