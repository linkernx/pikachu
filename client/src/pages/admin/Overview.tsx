import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch';
import { useLang } from '../../i18n';
import { LoadError } from './ui';
import { Spinner } from '../../components/ui';
import {
  AlertTriangle, CalendarDays, Download, Package,
} from 'lucide-react';

/* Admin Overview Dashboard — reference 16979 (Huzaif 2026-12-20):
   urgent banner, 5 tinted stat cards, revenue trend chart + urgent
   moderation queue, recent platform activity table; mobile stacks
   GMV -> 2x2 cards -> chart -> urgent shortcuts. Every number is
   real /api/admin/overview data; reference mock figures (GMV Cr,
   KYC counts, courier names) are never copied. No KYC system exists,
   so pending payout/support/return counts take that slot. */

const CARD = 'rounded-xl border border-[#e2e8f0] bg-white p-4';
const INK = 'text-[#0f172a]';
const MUTED = 'text-[#64748b]';

function TrendChart({ series, mode, fmt }: { series: any[]; mode: string; fmt: (n: number) => string }) {
  const bucket = mode === 'daily' ? 1 : mode === 'weekly' ? 7 : 30;
  const pts: { label: string; revenue: number }[] = [];
  for (let i = 0; i < series.length; i += bucket) {
    const chunk = series.slice(i, i + bucket);
    pts.push({
      label: chunk[0]?.date || '',
      revenue: chunk.reduce((a, s) => a + Number(s.revenue || 0), 0),
    });
  }
  const W = 720, H = 230, PADL = 52, PADR = 14, PADT = 36, PADB = 26;
  const vals = pts.map(p => p.revenue);
  const max = Math.max(...vals, 1);
  const x = (i: number) => PADL + (pts.length < 2 ? (W - PADL - PADR) / 2 : (i / (pts.length - 1)) * (W - PADL - PADR));
  const y = (v: number) => PADT + (1 - v / max) * (H - PADT - PADB);
  const line = vals.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = `${x(0)},${H - PADB} ${line} ${x(vals.length - 1)},${H - PADB}`;
  const peak = vals.indexOf(Math.max(...vals));
  const fmtDay = (d: string) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '';
  const labelIdx = [0, Math.floor(pts.length / 3), Math.floor((2 * pts.length) / 3), pts.length - 1]
    .filter((v, i, a) => v >= 0 && v < pts.length && a.indexOf(v) === i);
  const tipW = 150;
  const tipX = Math.min(Math.max(x(peak) - tipW / 2, PADL), W - PADR - tipW);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Revenue trend chart">
      {[0, 0.25, 0.5, 0.75, 1].map(f => (
        <g key={f}>
          <line x1={PADL} x2={W - PADR} y1={y(max * f)} y2={y(max * f)} stroke="#eef2f7" strokeWidth="1" />
          <text x={PADL - 6} y={y(max * f) + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
            {f === 0 ? '৳0' : '৳' + Math.round(max * f).toLocaleString('en-IN')}
          </text>
        </g>
      ))}
      <polygon points={area} fill="#059669" opacity="0.10" />
      <polyline points={line} fill="none" stroke="#059669" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {vals.map((v, i) => (i === peak || labelIdx.includes(i)) && (
        <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="#fff" stroke="#059669" strokeWidth="1.8" />
      ))}
      {vals[peak] > 0 && (
        <g>
          <rect x={tipX} y={Math.max(y(vals[peak]) - 34, 2)} width={tipW} height="24" rx="6" fill="#0f172a" />
          <text x={tipX + tipW / 2} y={Math.max(y(vals[peak]) - 34, 2) + 16} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
            {fmtDay(pts[peak].label)}: {fmt(vals[peak])}
          </text>
        </g>
      )}
      {labelIdx.map((i, k) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor={k === 0 ? 'start' : k === labelIdx.length - 1 ? 'end' : 'middle'} fontSize="10" fill="#94a3b8">
          {fmtDay(pts[i].label)}
        </text>
      ))}
    </svg>
  );
}

const fmtDT = (iso: string) => {
  if (!iso) return '—';
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? '—'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
};

export default function Overview() {
  const { lang, fmt, pick } = useLang();
  const bn = lang === 'bn';
  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const { data: raw, error, loading, reload } = useFetch<any>('/api/admin/overview');
  /* Real reseller/dispute counts for the reference cards + queue
     (no KYC system exists, so shop-join approvals take that slot). */
  const { data: reseller } = useFetch<any>('/api/admin/reseller');
  const { data: tickets } = useFetch<any[]>('/api/support-admin/tickets');
  const d = raw ? {
    ...raw,
    revenue: raw.revenue || {}, counts: raw.counts || {}, visitors: raw.visitors || {},
    growth: raw.growth || {}, today: raw.today || {}, sales_series: raw.sales_series || [],
    top_products: raw.top_products || [], recent_orders: raw.recent_orders || [],
  } : raw;

  const totalOrders = Number(d?.revenue?.total_orders || 0);
  const delivered = Number(d?.revenue?.direct_orders_delivered || 0);
  const returns = Number(d?.today?.returns_refunds || 0);
  const returnRate = totalOrders > 0 ? Math.round((returns / totalOrders) * 10000) / 100 : 0;
  const pendingPayouts = Number(d?.counts?.pending_withdrawals || 0)
    + (reseller?.payout_requests || []).filter((p: any) => p.status === 'pending').length;
  const supportOpen = Number(d?.today?.support_open || 0);
  const pendingJoins = (reseller?.pending_joins || []).length + (reseller?.pending_applications || []).length;
  const activeResellers = (reseller?.resellers || []).filter((r: any) => r.status !== 'suspended').length;
  const openDisputes = (tickets || []).filter((t: any) =>
    (t.category === 'return' || t.category === 'refund' || t.order_id)
    && !['resolved', 'closed'].includes(t.status)).length;
  const courierWaiting = (reseller?.orders || []).filter((o: any) =>
    ['call_confirmed', 'system_confirmed', 'supplier_ordered'].includes(o.status)).length;
  const now = new Date();
  const rangeLabel = `${new Date(now.getTime() - 29 * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} - ${now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const downloadReport = () => {
    if (!d) return;
    const rows = [['Order', 'Product', 'Customer', 'Price', 'Status', 'Date'],
      ...d.recent_orders.map((o: any) => [o.code, o.item_name_en || '', o.full_name || '', o.total, o.status, o.created_at])];
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'ribhlife-admin-report.csv'; a.click();
    URL.revokeObjectURL(a.href);
  };

  const stats = d ? [
    { label: 'Delivered Revenue (all time)', value: fmt(d.revenue.direct_delivered_revenue ?? 0),
      sub: d.growth.revenue_pct == null ? 'Delivered orders, last 30 days vs before: no data'
        : `${d.growth.revenue_pct >= 0 ? '+' : ''}${d.growth.revenue_pct}% vs last month`,
      cls: 'border-[#bbf7d0] bg-[#f0fdf4]', to: '/admin/orders' },
    { label: 'Total Orders', value: totalOrders.toLocaleString('en-IN'),
      sub: `${delivered.toLocaleString('en-IN')} Delivered · ${Math.max(totalOrders - delivered - returns, 0).toLocaleString('en-IN')} in progress`,
      cls: 'border-[#bfdbfe] bg-[#eff6ff]', to: '/admin/orders' },
    { label: 'Active Publishers', value: activeResellers.toLocaleString('en-IN'),
      sub: `${Number(d.counts.customers || 0).toLocaleString('en-IN')} customers · +${Number(d.growth.customers_30d || 0).toLocaleString('en-IN')} new in 30 days`,
      cls: 'border-[#fde68a] bg-[#fffbeb]', to: '/admin/users' },
    { label: 'Pending Approvals', value: `${pendingJoins + pendingPayouts} Requests`,
      sub: `${pendingJoins} shop joins · ${pendingPayouts} payout requests`,
      cls: 'border-[#ddd6fe] bg-[#f5f3ff]', to: '/admin/users' },
    { label: 'Return Rate', value: `${returnRate}%`,
      sub: `${returns.toLocaleString('en-IN')} returned / cancelled orders`,
      cls: 'border-[#fecdd3] bg-[#fff1f2]', to: '/admin/orders' },
  ] : [];

  const queue = d ? [
    { title: 'Shop Join Approval', sub: `${pendingJoins} publisher approval requests`, action: 'Approve / Review', to: '/admin/users' },
    { title: 'Dispute Resolution', sub: `${openDisputes} open return / refund cases`, action: 'Resolve', to: '/admin/disputes' },
    { title: 'Payout Approvals', sub: `${pendingPayouts} pending payout requests`, action: 'Approve', to: '/admin/payouts' },
    { title: 'Courier Dispatch', sub: `${courierWaiting} call-confirmed orders waiting`, action: 'View List', to: '/admin/courier' },
  ] : [];

  const statusPill = (st: string) => st === 'delivered' ? 'bg-[#dcfce7] text-[#15803d]'
    : st === 'returned' || st === 'cancelled' ? 'bg-[#fee2e2] text-[#b91c1c]'
    : 'bg-[#fef9c3] text-[#a16207]';

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <p className={`hidden text-[12px] font-semibold lg:block ${MUTED}`}>Admin <span className="mx-1">›</span> <b className={INK}>Dashboard</b></p>
      <div className="mt-1 flex flex-wrap items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <h1 className={`text-[19px] font-extrabold tracking-tight lg:text-[21px] ${INK}`}>
            <span className="lg:hidden">Admin Dashboard</span>
            <span className="hidden lg:inline">Admin Overview Dashboard</span>
          </h1>
          <p className={`hidden text-[12.5px] font-medium lg:block ${MUTED}`}>Platform operational metrics, publisher activity, revenue trends, and urgent queues.</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-[#334155]">
          <CalendarDays size={14} /> Last 30 Days <span className="hidden font-semibold text-[#94a3b8] xl:inline">({rangeLabel})</span>
        </span>
        <button onClick={downloadReport} disabled={!d}
          className="hidden items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-[#334155] disabled:opacity-50 lg:flex">
          <Download size={14} /> Download Report
        </button>
        {d && <span className="hidden items-center gap-1.5 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-[12px] font-extrabold text-[#15803d] lg:flex">
          System Status: Data loaded ✓
        </span>}
      </div>

      {loading && !d ? <Spinner /> : error && !d ? (
        <LoadError error={error} onRetry={reload} />
      ) : !d ? (
        <LoadError error={new Error('No data returned')} onRetry={reload} />
      ) : (
        <>
          <p className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[12.5px] font-bold text-[#92400e]">
            <AlertTriangle size={15} className="shrink-0" />
            Urgent Actions Required: {pendingJoins} Pending Shop Join Approvals · {pendingPayouts} Pending Payout Requests · {openDisputes} Open Disputes
          </p>

          {/* 5 stat cards (reference row) */}
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {stats.map((c, i) => (
              <Link key={c.label} to={c.to}
                className={`rounded-xl border p-3.5 transition hover:shadow-[0_4px_16px_rgba(15,23,42,.07)] ${c.cls} ${i === 0 ? 'col-span-2 lg:col-span-1' : ''}`}>
                <p className={`text-[11px] font-bold ${MUTED}`}>{c.label}</p>
                <p className={`mt-1 truncate text-[21px] font-extrabold leading-none tracking-tight lg:text-[19px] ${INK}`}>{c.value}</p>
                <p className={`mt-1.5 truncate text-[11px] font-semibold ${MUTED}`}>{c.sub}</p>
              </Link>
            ))}
          </div>

          {/* chart + urgent queue */}
          <div className="mt-3 grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_330px]">
            <section className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={`text-[14px] font-extrabold ${INK}`}>
                  <span className="lg:hidden">Platform Performance</span>
                  <span className="hidden lg:inline">Platform Revenue & Commission Trends</span>
                </h2>
                <span className="flex rounded-lg bg-[#f1f5f9] p-0.5">
                  {(['daily', 'weekly', 'monthly'] as const).map(m => (
                    <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-extrabold capitalize ${mode === m ? 'bg-white text-[#0f172a] shadow' : 'text-[#64748b]'}`}>
                      {m}
                    </button>
                  ))}
                </span>
              </div>
              {d.sales_series.length > 0
                ? <TrendChart series={d.sales_series} mode={mode} fmt={fmt} />
                : <p className={`py-14 text-center text-[12px] ${MUTED}`}>No sales data yet</p>}
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold text-[#334155]">
                <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#059669]" /> Gross Revenue (delivered)</span>
                <span className={MUTED}>Payouts paid: {fmt(d.revenue.withdrawals_paid ?? 0)}</span>
                <span className={MUTED}>Net Profit: {fmt(d.revenue.direct_gross_profit ?? 0)}</span>
              </p>
              <p className={`mt-1.5 border-t border-[#f1f5f9] pt-2 text-[11px] font-semibold leading-relaxed ${MUTED}`}>
                Supplier cost {fmt(d.revenue.supplier_cost_delivered ?? 0)} · Affiliate commission {fmt(d.revenue.affiliate_confirmed_commission ?? 0)}
                {' '}· Old cashback liability {fmt((d.revenue.cashback_pending_liability || 0) + (d.revenue.cashback_confirmed_liability || 0))}
                {' '}· Referral pending {fmt(d.revenue.referral_pending ?? 0)} · {supportOpen} support tickets open
                {' '}· Visitors today {d.visitors.today_unique ?? 0} ({d.visitors.today_views ?? 0} views), 7 days {d.visitors.last7_unique ?? 0}, total {d.visitors.total_unique ?? 0}
              </p>
            </section>

            <section className={CARD}>
              <h2 className={`text-[14px] font-extrabold ${INK}`}>
                <span className="lg:hidden">Urgent Queue Shortcuts</span>
                <span className="hidden lg:inline">Urgent Moderation Queue</span>
              </h2>
              <div className="mt-1 divide-y divide-[#f1f5f9]">
                {queue.map(q => (
                  <div key={q.title} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0 leading-tight">
                      <span className={`block truncate text-[12.5px] font-extrabold ${INK}`}>{q.title}</span>
                      <span className={`block truncate text-[11px] font-semibold ${MUTED}`}>{q.sub}</span>
                    </span>
                    <Link to={q.to} className="shrink-0 rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-extrabold text-[#334155] hover:border-[#059669] hover:text-[#059669]">
                      {q.action}
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* recent activity */}
          <section className={`${CARD} mt-3`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className={`text-[14px] font-extrabold ${INK}`}>Recent Platform Activity</h2>
              <Link to="/admin/orders" className="rounded-lg bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-extrabold text-[#334155]">View All</Link>
            </div>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left">
                <thead><tr className="border-b border-[#e2e8f0] text-[11px] font-bold text-[#64748b]">
                  {['Product', 'Publisher', 'Customer', 'Price', 'Type', 'Status'].map(h => <th key={h} className="px-2 py-2.5">{h}</th>)}
                </tr></thead>
                <tbody>
                  {d.recent_orders.slice(0, 6).map((o: any) => (
                    <tr key={o.id} className="border-b border-[#f1f5f9] text-[12.5px] last:border-0">
                      <td className="px-2 py-3">
                        <span className="flex items-center gap-2.5">
                          <a href={o.item_slug ? `/product/${o.item_slug}` : undefined} target="_blank" rel="noreferrer" className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f1f5f9]">
                            {o.item_images?.[0]
                              ? <img src={o.item_images[0]} alt="" className="h-full w-full object-contain" />
                              : <Package size={16} className="text-[#94a3b8]" />}
                          </a>
                          <span className="min-w-0 leading-tight">
                            {o.item_slug
                              ? <a href={`/product/${o.item_slug}`} target="_blank" rel="noreferrer" className={`block max-w-[220px] truncate font-bold text-[#087f72] underline decoration-[#087f72]/40 underline-offset-2`}>{(bn ? o.item_name_bn : o.item_name_en) || o.code} ↗</a>
                              : <span className={`block max-w-[220px] truncate font-bold ${INK}`}>{(bn ? o.item_name_bn : o.item_name_en) || o.code}</span>}
                            <Link to={`/admin/orders?q=${o.code}`} className={`block text-[11px] font-semibold ${MUTED}`}>Order #{o.code} · {fmtDT(o.created_at)}</Link>
                          </span>
                        </span>
                      </td>
                      <td className={`px-2 py-3 font-semibold ${MUTED}`}>— Direct</td>
                      <td className="px-2 py-3 font-semibold text-[#334155]">{o.full_name || '—'}</td>
                      <td className={`px-2 py-3 font-extrabold ${INK}`}>{fmt(o.total ?? 0)}</td>
                      <td className={`whitespace-nowrap px-2 py-3 font-semibold ${MUTED}`}>Direct order</td>
                      <td className="px-2 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold capitalize ${statusPill(o.status)}`}>
                          {String(o.status).replaceAll('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {d.recent_orders.length === 0 && (
                    <tr><td colSpan={6} className={`py-10 text-center text-[12px] ${MUTED}`}>No orders yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {d.top_products.length > 0 && (
              <p className={`mt-2 border-t border-[#f1f5f9] px-1 pt-2.5 text-[11px] font-semibold ${MUTED}`}>
                Top products:{' '}
                {d.top_products.map((p: any, i: number) => (
                  <span key={p.id}>{i > 0 && ' · '}
                    <Link to="/admin/products" className="font-bold text-[#334155] hover:text-[#059669]">{pick(p, 'name')}</Link>
                    {' '}({(p.sold ?? 0).toLocaleString()} sold, {fmt(p.price ?? 0)})
                  </span>
                ))}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
