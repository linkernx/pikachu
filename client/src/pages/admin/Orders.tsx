import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Modal, Spinner, StatusChip } from '../../components/ui';
import { AdminHead, LoadError, Money, PrivateField } from './ui';
import { useFetch } from '../../lib/useFetch';

const STATUSES = ['pending_payment', 'payment_verification', 'confirmed', 'processing', 'shipped', 'delivered', 'returned', 'cancelled'];

/* Supplier label for the order-item link: the suppliers-table name when
   set, otherwise derived from the supplier URL domain (ShopBase / Mamun).
   Admin-only — the customer order view never receives supplier_url. */
function supplierLabel(it: any, lang: string): string | null {
  const name = it.supplier_name
    || (/shopbasebd\.com/i.test(it.supplier_url || '') ? 'ShopBase'
      : /mamunshopbd\.com/i.test(it.supplier_url || '') ? 'Mamun' : null);
  if (!name) return null;
  return lang === 'bn' ? `${name}-এ খুলুন ↗` : `Open on ${name} ↗`;
}

export default function Orders() {
  const { t, lang, fmt } = useLang();
  const { push } = useToast();
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const [status, setStatus] = useState('');
  const { data: listData, error: listError, loading: listLoading, reload: reloadList } = useFetch<any[]>(`/api/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}) })}`, [q, status]);
  const list = listData;
  const [detail, setDetail] = useState<any | null>(null);
  const [sups, setSups] = useState<any[]>([]);
  const [note, setNote] = useState('');
  const [supId, setSupId] = useState('');
  const [supRef, setSupRef] = useState('');
  const [newStatus, setNewStatus] = useState('');

  const load = () => reloadList();
  useEffect(() => { api.get('/api/admin/suppliers').then(setSups).catch(() => {}); }, []);

  const open = async (o: any) => {
    const d = await api.get(`/api/admin/orders/${o.id}`);
    setDetail(d); setNote(d.admin_note || ''); setSupId(String(d.supplier_id || '')); setSupRef(d.supplier_order_ref || ''); setNewStatus(d.status);
  };
  /* Deep link from an order notification (?order=<id>): open that order's
     detail automatically so the admin lands on the order, not just the list. */
  const orderParam = sp.get('order');
  useEffect(() => {
    if (!orderParam) return;
    let alive = true;
    api.get(`/api/admin/orders/${orderParam}`).then((d: any) => {
      if (!alive) return;
      setDetail(d); setNote(d.admin_note || ''); setSupId(String(d.supplier_id || '')); setSupRef(d.supplier_order_ref || ''); setNewStatus(d.status);
    }).catch(() => {});
    return () => { alive = false; };
  }, [orderParam]);
  const closeDetail = () => {
    setDetail(null);
    if (sp.get('order')) {
      const next = new URLSearchParams(sp);
      next.delete('order');
      setSp(next, { replace: true });
    }
  };
  const refresh = async () => { await load(); if (detail) { const d = await api.get(`/api/admin/orders/${detail.id}`); setDetail(d); setNewStatus(d.status); } };

  const verify = async (approve: boolean) => {
    try { await api.post(`/api/admin/orders/${detail.id}/verify-payment`, { approve }); push(approve ? '✓ Payment verified' : 'Payment rejected', approve ? 'success' : 'info'); refresh(); }
    catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };
  const update = async () => {
    try {
      await api.post(`/api/admin/orders/${detail.id}/status`, { status: newStatus, admin_note: note || undefined, supplier_id: supId || undefined, supplier_order_ref: supRef || undefined });
      push(t('c.saved')); refresh();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : t('c.error'), 'error'); }
  };

  const profit = detail ? detail.items.reduce((s: number, it: any) => s + (it.price - (it.supplier_cost || 0)) * it.qty, 0) : 0;

  /* One-tap ordering: copy customer name/phone/address (and the full
     order with product links) to paste into the supplier checkout. */
  const copyText = async (text: string, msg: string) => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
    push(msg, 'success');
  };
  const customerText = detail ? [
    detail.ship_name || detail.full_name || '',
    detail.ship_phone || '',
    `${detail.ship_address || ''} (${detail.ship_area || ''})`,
  ].filter(Boolean).join('\n') : '';
  const orderText = detail ? [
    `Order ${detail.code}`,
    customerText,
    ...detail.items.map((it: any) => `${it.name_en} x${it.qty}${it.variant ? ' ' + Object.entries(JSON.parse(it.variant || '{}')).map(([k, v]) => `${k}: ${v}`).join(', ') : ''}${it.slug ? `\nhttps://ribhlife.com/product/${it.slug}` : ''}${it.shop ? `\nShop: ${it.shop.name}` : ''}`),
    `Total: ${detail.total}`,
  ].join('\n') : '';

  return (
    <div>
      <AdminHead title={t('a.orders')} sub={lang === 'bn' ? 'ডিরেক্ট অর্ডার — পেমেন্ট যাচাই, সাপ্লায়ার, ডেলিভারি ও রিটার্ন।' : 'Direct orders — payment verification, supplier, delivery and returns.'} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input className="input max-w-xs py-2 text-[12px]" placeholder={lang === 'bn' ? 'কোড, ফোন, নাম, TrxID…' : 'Code, phone, name, TrxID…'} value={q} onChange={e => setQ(e.target.value)} />
        <select className="input max-w-[190px] py-2 text-[12px]" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">{t('c.allStatus')}</option>
          {STATUSES.map(s => <option key={s} value={s}>{t(`o.status.${s}`)}</option>)}
        </select>
      </div>

      {listLoading && !list ? <Spinner /> : listError && !list ? <LoadError error={listError} onRetry={reloadList} /> : (
        <div className="table-wrap">
          <table className="table min-w-[780px]">
            <thead><tr><th>Order</th><th>{t('a.customers2')}</th><th>{t('c.total')}</th><th>{t('o.payMethod')}</th><th>{t('c.date')}</th><th>{t('c.status')}</th><th /></tr></thead>
            <tbody>
              {list.map(o => (
                <tr key={o.id}>
                  <td className="text-[12px] font-bold text-[#0b3436]">{o.code}</td>
                  <td>
                    <p className="text-[12px] text-[#0b3436]">{o.full_name}</p>
                    <p className="text-[10.5px] text-[#6b7f83]">{o.ship_phone}</p>
                  </td>
                  <td><Money n={o.total} /></td>
                  <td className="text-[11.5px] uppercase text-[#52666a]">{o.pay_method}{o.trx_id ? <span className="block font-mono text-[10px] text-[#6b7f83]">{o.trx_id}</span> : null}</td>
                  <td className="whitespace-nowrap text-[11px] text-[#6b7f83]">{fmtDate(o.created_at, lang)}</td>
                  <td><StatusChip status={o.status} /></td>
                  <td><button onClick={() => open(o)} className="rounded-lg bg-[#e6f4f1] px-2.5 py-1.5 text-[11px] font-bold text-[#52666a] hover:bg-[#d9e3df]">{t('a.review')}</button></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-[12px] text-[#6b7f83]">{t('admin.noOrdersMatch')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!detail} onClose={closeDetail} title={detail ? `Order ${detail.code}` : ''} wide>
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={detail.status} />
              <span className="text-[11px] text-[#6b7f83]">{detail.ship_name} · {detail.ship_phone}</span>
              <span className="ml-auto text-[12px] font-extrabold text-[#0b3436]">{fmt(detail.total)}</span>
            </div>

            <div className="rounded-xl bg-[#eef4f3] p-3 text-[11.5px] text-[#52666a]">
              <p><b>{t('co.address')}:</b> {detail.ship_address} ({detail.ship_area})</p>
              {detail.customer_note && <p className="mt-1"><b>{t('c.note')}:</b> {detail.customer_note}</p>}
              <p className="mt-1"><b>{t('o.payMethod')}:</b> {detail.pay_method} {detail.trx_id && <> · <span className="font-mono">{detail.trx_id}</span></>}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={() => copyText(customerText, lang === 'bn' ? '✓ নাম, ফোন, ঠিকানা কপি হয়েছে' : '✓ Name, phone, address copied')} className="rounded-lg bg-[#087f72] px-3 py-2 text-[11.5px] font-bold text-white">
                  📋 {lang === 'bn' ? 'নাম, ফোন, ঠিকানা কপি' : 'Copy name, phone, address'}
                </button>
                <button onClick={() => copyText(orderText, lang === 'bn' ? '✓ পুরো অর্ডার কপি হয়েছে' : '✓ Full order copied')} className="rounded-lg border border-[#087f72] px-3 py-2 text-[11.5px] font-bold text-[#087f72]">
                  📋 {lang === 'bn' ? 'পুরো অর্ডার কপি' : 'Copy full order'}
                </button>
                {detail.ship_phone && (
                  <a href={`tel:${detail.ship_phone}`} className="rounded-lg bg-[#e6f4f1] px-3 py-2 text-[11.5px] font-bold text-[#0b3436]">📞 {detail.ship_phone}</a>
                )}
              </div>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Item</th><th>Qty</th><th>{t('c.price')}</th><th>🔒 Cost</th></tr></thead>
                <tbody>
                  {detail.items.map((it: any) => (
                    <tr key={it.id}>
                      <td className="text-[11.5px]">
                        {it.slug ? (
                          <a href={`/product/${it.slug}`} target="_blank" rel="noreferrer" className="font-bold text-[#087f72] underline decoration-[#087f72]/40 underline-offset-2">
                            {lang === 'bn' ? it.name_bn : it.name_en} ↗
                          </a>
                        ) : (lang === 'bn' ? it.name_bn : it.name_en)}
                        {it.shop && (
                          <span className="mt-0.5 block text-[10.5px] text-[#52666a]">
                            {lang === 'bn' ? 'শপ: ' : 'Shop: '}
                            <a href={`/shop/${it.shop.slug}`} target="_blank" rel="noreferrer" className="font-bold text-[#0b3436] underline decoration-[#0b3436]/30 underline-offset-2">{it.shop.name} ↗</a>
                          </span>
                        )}
                        {it.variant && <span className="block text-[10px] text-[#6b7f83]">{Object.entries(JSON.parse(it.variant || '{}')).map(([k, v]) => `${k}: ${v}`).join(', ')}</span>}
                        {it.supplier_url && (
                          <a href={it.supplier_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 rounded-lg bg-[#eef4f3] px-2 py-1 text-[10.5px] font-bold text-[#087f72] hover:bg-[#fdeeda]">
                            🔒 {supplierLabel(it, lang) || (lang === 'bn' ? 'সাপ্লায়ারের পেজ খুলুন ↗' : 'Open supplier page ↗')}
                          </a>
                        )}
                      </td>
                      <td className="text-[12px]">{it.qty}</td>
                      <td className="text-[12px]"><Money n={it.price} /></td>
                      <td className="text-[11.5px] text-[#087f72]"><Money n={it.supplier_cost} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PrivateField label={`${lang === 'bn' ? 'ইন্টার্নাল প্রফিট (শুধু অ্যাডমিন)' : 'Internal profit (admin only)'}`}>
              <p className="text-[13px] font-extrabold text-[#087f72]">{fmt(profit)}</p>
            </PrivateField>

            {['payment_verification', 'pending_payment'].includes(detail.status) && detail.payments?.some((p: any) => p.status === 'pending') && (
              <div className="rounded-xl border border-[#d9e3df] bg-[#eef4f3] p-3">
                <p className="text-[12px] font-bold text-[#087f72]">{t('a.verifyPayment')}</p>
                <p className="mt-0.5 text-[11px] text-[#087f72]">{lang === 'bn' ? `ম্যানুয়ালি ${detail.payments?.find((p: any) => p.status === 'pending')?.method === 'rocket' ? 'রকেটে' : 'বিকাশে'} TrxID মিলিয়ে যাচাই করুন। কোনো অটো গেটওয়ে নেই।` : `Manually confirm the TrxID in ${detail.payments?.find((p: any) => p.status === 'pending')?.method === 'rocket' ? 'Rocket' : 'bKash'}. No automated gateway is connected.`}</p>
                {detail.payments.filter((p: any) => p.status === 'pending').map((p: any) => (
                  <p key={p.id} className="mt-1 font-mono text-[11.5px] font-bold text-[#087f72]">TrxID: {p.trx_id} · {fmt(p.amount)}</p>
                ))}
                <div className="mt-2 flex gap-2">
                  <button onClick={() => verify(true)} className="rounded-lg bg-[#0b3436] px-3 py-1.5 text-[11.5px] font-bold text-white">{t('a.approve')}</button>
                  <button onClick={() => verify(false)} className="rounded-lg bg-red-500 px-3 py-1.5 text-[11.5px] font-bold text-white">{t('a.reject')}</button>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">{t('a.updateStatus')}</label>
                <select className="input" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                  {STATUSES.map(s => <option key={s} value={s}>{t(`o.status.${s}`)}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{t('a.supplier')}</label>
                <select className="input" value={supId} onChange={e => setSupId(e.target.value)}>
                  <option value="">—</option>
                  {sups.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{t('a.supplierRef')}</label>
                <input className="input" value={supRef} onChange={e => setSupRef(e.target.value)} />
              </div>
              <div>
                <label className="label">{t('a.adminNote')}</label>
                <input className="input" value={note} onChange={e => setNote(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={closeDetail} className="rounded-xl border border-[#d9e3df] px-4 py-2 text-[12px] font-bold text-[#52666a]">{t('c.close')}</button>
              <button onClick={update} className="rounded-xl bg-[#087f72] px-5 py-2 text-[12px] font-bold text-white">{t('c.save')}</button>
            </div>
            {detail.wallet && (
              <p className="text-[11px] text-[#6b7f83]">Cashback ledger: {fmt(detail.wallet.amount)} ({detail.wallet.status})</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
