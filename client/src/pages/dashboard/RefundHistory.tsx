import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Download, Headset, Search } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner } from '../../components/ui';

/* Refund Status & History — reference 16964_18_udh7 exact layout.
   Real data only: return support tickets + returned/cancelled orders.
   No Nagad/Bank (removed), no fake credited amounts. */
export default function RefundHistory() {
  const { lang, fmt } = useLang(); const bn = lang === 'bn';
  const [tickets, setTickets] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  useEffect(() => {
    api.get('/api/support/tickets').then((r: any) => setTickets(Array.isArray(r) ? r : r.tickets || [])).catch(() => setTickets([]));
    api.get('/api/orders').then((r: any) => setOrders(Array.isArray(r) ? r : r.orders || [])).catch(() => {});
  }, []);

  const rows = useMemo(() => {
    const byCode = new Map(orders.map(o => [o.code, o]));
    const fromTickets = (tickets || []).filter(t => t.category === 'return').map(t => {
      const o = byCode.get(t.order_code);
      const credited = ['resolved', 'closed'].includes(t.status) && o?.status === 'returned';
      return {
        id: `REF-${t.id}`, orderCode: t.order_code || '—', date: t.created_at,
        item: o?.items?.[0]?.name_en || t.subject || (bn ? 'রিটার্ন আবেদন' : 'Return request'),
        itemBn: o?.items?.[0]?.name_bn, image: o?.items?.[0]?.image || o?.items?.[0]?.images?.[0],
        amount: o?.total ?? null, method: o?.pay_method === 'bkash' ? 'bKash' : o?.pay_method === 'rocket' ? 'Rocket' : (bn ? 'ওয়ালেট / COD' : 'Wallet / COD'),
        stage: credited ? 3 : ['resolved', 'closed'].includes(t.status) ? 2 : t.status === 'pending_customer' ? 1 : 0,
        status: credited ? 'Credited' : ['resolved', 'closed'].includes(t.status) ? 'Approved' : 'Under Review',
      };
    });
    const covered = new Set(fromTickets.map(r => r.orderCode));
    const fromOrders = orders.filter(o => ['returned', 'cancelled'].includes(o.status) && !covered.has(o.code)).map(o => ({
      id: `REF-${o.id}`, orderCode: o.code, date: o.created_at,
      item: o.items?.[0]?.name_en || o.code, itemBn: o.items?.[0]?.name_bn,
      image: o.items?.[0]?.image || o.items?.[0]?.images?.[0], amount: o.total ?? null,
      method: o.pay_method === 'bkash' ? 'bKash' : o.pay_method === 'rocket' ? 'Rocket' : (bn ? 'ওয়ালেট / COD' : 'Wallet / COD'),
      stage: o.status === 'returned' ? 3 : 2, status: o.status === 'returned' ? 'Credited' : 'Approved',
    }));
    return [...fromTickets, ...fromOrders].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [tickets, orders, bn]);

  const list = rows.filter(r =>
    (filter === 'all' || (filter === 'credited' ? r.status === 'Credited' : filter === 'review' ? r.status === 'Under Review' : r.method.toLowerCase().includes(filter))) &&
    (!q.trim() || `${r.id} ${r.orderCode} ${r.item}`.toLowerCase().includes(q.trim().toLowerCase())));
  const first = list[0];
  const steps = bn ? ['আবেদন', 'পর্যালোচনা', 'অনুমোদিত', 'জমা হয়েছে'] : ['Requested', 'Under Review', 'Approved', 'Credited'];
  const receipt = (r: any) => {
    const blob = new Blob([`RibhLife Refund Receipt\n${r.id}\nOrder: ${r.orderCode}\nItem: ${r.item}\nAmount: ${r.amount != null ? fmt(r.amount) : '-'}\nMethod: ${r.method}\nStatus: ${r.status}\nDate: ${r.date}`], { type: 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${r.id}-receipt.txt`; a.click(); URL.revokeObjectURL(a.href);
  };
  if (tickets === null) return <Spinner />;

  return (
    <div className="space-y-4">
      <nav className="flex items-center gap-1 text-[12px] font-semibold text-[#5b7377]">
        <Link to="/dashboard/orders" className="hover:text-[#087f72]">{bn ? 'আমার অর্ডার' : 'My Orders'}</Link><ChevronRight size={12} />
        <span className="font-bold text-[#0b3436]">{bn ? 'রিফান্ড ইতিহাস' : 'Refund History'}</span>
      </nav>
      <div>
        <h1 className="text-[20px] font-black tracking-tight text-[#0b3436] sm:text-[22px]">{bn ? 'রিফান্ড অবস্থা ও ইতিহাস' : 'Refund Status & History'}</h1>
        <p className="text-[12.5px] font-semibold text-[#5b7377]">{bn ? 'রিফান্ড আবেদনের অবস্থা দেখুন ও রসিদ ডাউনলোড করুন।' : 'Track your refund requests, view status updates, and download invoices.'}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[['all', `${bn ? 'সব' : 'All'} (${rows.length})`], ['credited', `${bn ? 'জমা হয়েছে' : 'Credited'} (${rows.filter(r => r.status === 'Credited').length})`], ['review', `${bn ? 'পর্যালোচনায়' : 'Under Review'} (${rows.filter(r => r.status === 'Under Review').length})`], ['bkash', 'bKash'], ['rocket', 'Rocket']].map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3.5 py-1.5 text-[12px] font-extrabold transition ${filter === k ? 'bg-[#0a9d58] text-white shadow' : 'border border-[#dce8e6] bg-white text-[#47665a]'}`}>{l}</button>
        ))}
        <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-[260px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7d8f86]" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={bn ? 'রিফান্ড / অর্ডার নম্বর খুঁজুন' : 'Search by Refund ID / Order ID'} className="h-9 w-full rounded-full border border-[#dce8e6] bg-white pl-9 pr-3 text-[12px] font-semibold outline-none focus:border-[#0a9d58]" />
        </label>
      </div>

      {!list.length ? (
        <p className="rounded-3xl border border-[#dce8e6] bg-white p-12 text-center font-bold text-[#5b7377]">{bn ? 'এখনো কোনো রিফান্ড আবেদন নেই।' : 'No refund requests yet.'}</p>
      ) : (
        <>
          {/* featured latest refund — reference card */}
          <section className="rounded-3xl border border-[#bfe3d2] bg-[#f2faf6] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[15px] font-black text-[#0b3436]">{bn ? 'রিফান্ড' : 'Refund'} #{first.id}</p>
                <p className="text-[11.5px] font-semibold text-[#5b7377]">{bn ? 'অর্ডার' : 'Order'} #{first.orderCode} • {bn ? 'আবেদন' : 'Requested on'} {fmtDate(first.date)}</p>
              </div>
              <div className="text-right">
                <p className="text-[16px] font-black text-[#0b3436]">{first.amount != null ? fmt(first.amount) : '—'}</p>
                <p className="text-[11px] font-semibold text-[#5b7377]">1 {bn ? 'টি পণ্য' : 'Item'}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-[#dce8e6]">
              {first.image ? <img src={first.image} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#e8f6f3] text-[#087f72]"><Download size={18} /></span>}
              <p className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-[#0b3436]">{bn && first.itemBn ? first.itemBn : first.item}</p>
            </div>
            <div className="mt-4 flex items-start" aria-label="Refund progress">
              {steps.map((s, i) => (
                <React.Fragment key={s}>
                  {i > 0 && <span className={`mt-[11px] h-[3px] flex-1 rounded ${i <= first.stage ? 'bg-[#0a9d58]' : 'bg-[#dce8e6]'}`} />}
                  <span className="flex w-16 flex-col items-center text-center">
                    <span className={`grid h-[22px] w-[22px] place-items-center rounded-full text-white ${i <= first.stage ? 'bg-[#0a9d58]' : 'bg-[#c8d8d4]'}`}>{i <= first.stage && <Check size={12} />}</span>
                    <span className="mt-1 text-[10.5px] font-extrabold text-[#0b3436]">{s}</span>
                  </span>
                </React.Fragment>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 sm:justify-end">
              <button onClick={() => receipt(first)} className="flex items-center gap-1.5 rounded-xl bg-[#0a9d58] px-4 py-2.5 text-[12.5px] font-extrabold text-white shadow hover:bg-[#087f72]"><Download size={14} /> {bn ? 'রসিদ ডাউনলোড' : 'Download Receipt'}</button>
              <Link to="/dashboard/wallet" className="rounded-xl border border-[#dce8e6] bg-white px-4 py-2.5 text-[12.5px] font-extrabold text-[#0b3436]">{bn ? 'ওয়ালেট দেখুন' : 'View Wallet'}</Link>
            </div>
          </section>

          {/* history table / mobile cards */}
          <section className="overflow-hidden rounded-3xl border border-[#dce8e6] bg-white">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[12.5px]">
                <thead><tr className="border-b border-[#dce8e6] text-[#5b7377]">{['Refund ID', 'Order ID', 'Product / Item', 'Payment Method', 'Request Date', 'Refund Amount', 'Status', 'Action'].map(h => <th key={h} className="px-4 py-3 font-extrabold">{h}</th>)}</tr></thead>
                <tbody>{list.map(r => (
                  <tr key={r.id} className="border-b border-[#eef4f2] last:border-0">
                    <td className="px-4 py-3 font-bold">#{r.id}</td><td className="px-4 py-3">#{r.orderCode}</td>
                    <td className="max-w-[220px] truncate px-4 py-3 font-semibold">{bn && r.itemBn ? r.itemBn : r.item}</td>
                    <td className="px-4 py-3">{r.method}</td><td className="px-4 py-3">{fmtDate(r.date)}</td>
                    <td className="px-4 py-3 font-extrabold">{r.amount != null ? fmt(r.amount) : '—'}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${r.status === 'Credited' ? 'bg-[#e6f4ec] text-[#0a7a4b]' : 'bg-[#fdf3e3] text-[#065f56]'}`}>{r.status}</span></td>
                    <td className="px-4 py-3"><button onClick={() => receipt(r)} className="flex items-center gap-1 font-extrabold text-[#087f72] hover:underline"><Download size={13} /> {bn ? 'রসিদ' : 'Download Receipt'}</button></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-[#eef4f2] md:hidden">
              {list.map(r => (
                <div key={r.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-black text-[#0b3436]">{bn ? 'রিফান্ড' : 'Refund'} #{r.id}</p>
                      <p className="truncate text-[12px] font-semibold text-[#5b7377]">{bn && r.itemBn ? r.itemBn : r.item}</p>
                      <p className="text-[11.5px] font-semibold text-[#5b7377]">{r.method} • {fmtDate(r.date)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-black text-[#0b3436]">{r.amount != null ? fmt(r.amount) : '—'}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${r.status === 'Credited' ? 'bg-[#e6f4ec] text-[#0a7a4b]' : 'bg-[#fdf3e3] text-[#065f56]'}`}>{r.status}</span>
                    </div>
                  </div>
                  <button onClick={() => receipt(r)} className="mt-2 flex items-center gap-1 text-[12px] font-extrabold text-[#087f72]"><Download size={13} /> {bn ? 'রসিদ ডাউনলোড' : 'Download Receipt'}</button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-[#dce8e6] bg-white p-4 text-center sm:p-5">
            <Headset className="mx-auto text-[#087f72]" size={22} />
            <p className="mt-1 text-[14px] font-black text-[#0b3436]">{bn ? 'রিফান্ড নিয়ে সাহায্য লাগবে?' : 'Need Help with a Refund?'}</p>
            <p className="text-[12px] font-semibold text-[#5b7377]">{bn ? 'সাপোর্টে মেসেজ করুন — ribhlife@gmail.com' : 'Chat with Support — ribhlife@gmail.com'}</p>
            <Link to="/dashboard/support" className="mt-3 block rounded-xl bg-[#0a9d58] px-5 py-3 text-[13px] font-extrabold text-white shadow hover:bg-[#087f72] sm:inline-block">{bn ? 'সাপোর্টে যান' : 'Instant Support'}</Link>
          </section>
        </>
      )}
    </div>
  );
}
