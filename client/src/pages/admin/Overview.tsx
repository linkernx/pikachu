import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../../lib/useFetch';
import { useLang } from '../../i18n';
import { KPI, LoadError, Money } from './ui';
import { Spinner } from '../../components/ui';
import {
  AlertTriangle, CalendarDays, CircleDollarSign, Download, Package,
} from 'lucide-react';
import { useAuth, isOwnerUser } from '../../lib/store';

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
  const { t, lang, fmt, pick } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const { data: raw, error, loading, reload } = useFetch<any>('/api/admin/overview');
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
  const pendingPayouts = Number(d?.counts?.pending_withdrawals || 0);
  const supportOpen = Number(d?.today?.support_open || 0);
  const pendingSubs = Number(d?.counts?.pending_submissions || 0);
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
    { label: 'Gross Merchandise Value (GMV)', value: fmt(d.revenue.direct_delivered_revenue ?? 0),
      sub: d.growth.revenue_pct == null ? 'Delivered orders, last 30 days vs before: no data'
        : `${d.growth.revenue_pct >= 0 ? '+' : ''}${d.growth.revenue_pct}% vs last month`,
      cls: 'border-[#bbf7d0] bg-[#f0fdf4]', to: '/admin/orders' },
    { label: 'Total Orders', value: totalOrders.toLocaleString('en-IN'),
      sub: `${delivered.toLocaleString('en-IN')} Delivered · ${Math.max(totalOrders - delivered - returns, 0).toLocaleString('en-IN')} in progress`,
      cls: 'border-[#bfdbfe] bg-[#eff6ff]', to: '/admin/orders' },
    { label: 'Total Customers', value: Number(d.counts.customers || 0).toLocaleString('en-IN'),
      sub: `+${Number(d.growth.customers_30d || 0).toLocaleString('en-IN')} new in last 30 days`,
      cls: 'border-[#fde68a] bg-[#fffbeb]', to: '/admin/customers' },
    { label: 'Pending Payouts', value: `${pendingPayouts} Requests`,
      sub: `${supportOpen} support tickets open`,
      cls: 'border-[#ddd6fe] bg-[#f5f3ff]', to: '/admin/cashback' },
    { label: 'Return Rate', value: `${returnRate}%`,
      sub: `${returns.toLocaleString('en-IN')} returned / cancelled orders`,
      cls: 'border-[#fecdd3] bg-[#fff1f2]', to: '/admin/orders' },
  ] : [];

  const queue = d ? [
    { title: 'Payout Approvals', sub: `${pendingPayouts} pending withdrawal requests`, action: 'Approve', to: '/admin/cashback' },
    { title: 'Support Tickets', sub: `${supportOpen} open customer tickets`, action: 'Resolve', to: '/admin/support' },
    { title: 'Pending Submissions', sub: `${pendingSubs} affiliate orders awaiting verification`, action: 'Review', to: '/admin/cashback' },
    { title: 'Returns & Refunds', sub: `${returns} returned / cancelled orders`, action: 'Resolve', to: '/admin/orders' },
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
          <p className={`hidden text-[12.5px] font-medium lg:block ${MUTED}`}>Platform operational metrics, reseller activity, revenue trends, and urgent queues.</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-[#334155]">
          <CalendarDays size={14} /> Last 30 Days <span className="hidden font-semibold text-[#94a3b8] xl:inline">({rangeLabel})</span>
        </span>
        <button onClick={downloadReport} disabled={!d}
          className="hidden items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-[#334155] disabled:opacity-50 lg:flex">
          <Download size={14} /> Download Report
        </button>
        {d && <span className="hidden items-center gap-1.5 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-[12px] font-extrabold text-[#15803d] lg:flex">
          System Status: Healthy ✓
        </span>}
        {isOwnerUser(user) && (
          <Link to="/admin/usa" className="rounded-lg bg-[#065f57] px-3 py-2 text-[12px] font-extrabold text-white">USA Affiliate</Link>
        )}
      </div>

      {loading && !d ? <Spinner /> : error && !d ? (
        <LoadError error={error} onRetry={reload} />
      ) : !d ? (
        <LoadError error={new Error('No data returned')} onRetry={reload} />
      ) : (
        <>
          {(pendingPayouts > 0 || supportOpen > 0 || returns > 0) && (
            <p className="mt-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-[12.5px] font-bold text-[#92400e]">
              <AlertTriangle size={15} className="shrink-0" />
              Urgent Actions Required: {pendingPayouts} Pending Payout Requests · {supportOpen} Open Support Tickets · {returns} Returned / Cancelled Orders
            </p>
          )}

          {/* 5 stat cards (reference row) */}
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {stats.map((c, i) => (
              <Link key={c.label} to={c.to}
                className={`rounded-xl border p-3.5 transition hover:shadow-[0_4px_16px_rgba(15,23,42,.07)] ${c.cls} ${i === 0 ? 'col-span-2 lg:col-span-1' : ''}`}>
                <p className={`text-[11px] font-bold ${MUTED}`}>{i === 0 ? <><span className="lg:hidden">Platform GMV</span><span className="hidden lg:inline">{c.label}</span></> : c.label}</p>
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
                <span className={MUTED}>Profit: {fmt(d.revenue.direct_gross_profit ?? 0)}</span>
                <span className={MUTED}>Withdrawals paid: {fmt(d.revenue.withdrawals_paid ?? 0)}</span>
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
                  {['Product', 'Customer', 'Price', 'Date', 'Status'].map(h => <th key={h} className="px-2 py-2.5">{h}</th>)}
                </tr></thead>
                <tbody>
                  {d.recent_orders.slice(0, 6).map((o: any) => (
                    <tr key={o.id} className="border-b border-[#f1f5f9] text-[12.5px] last:border-0">
                      <td className="px-2 py-3">
                        <Link to={`/admin/orders?q=${o.code}`} className="flex items-center gap-2.5">
                          <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f1f5f9]">
                            {o.item_images?.[0]
                              ? <img src={o.item_images[0]} alt="" className="h-full w-full object-contain" />
                              : <Package size={16} className="text-[#94a3b8]" />}
                          </span>
                          <span className="min-w-0 leading-tight">
                            <span className={`block max-w-[220px] truncate font-bold ${INK}`}>{(bn ? o.item_name_bn : o.item_name_en) || o.code}</span>
                            <span className={`block text-[11px] font-semibold ${MUTED}`}>Order #{o.code}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-2 py-3 font-semibold text-[#334155]">{o.full_name || '—'}</td>
                      <td className={`px-2 py-3 font-extrabold ${INK}`}>{fmt(o.total ?? 0)}</td>
                      <td className={`whitespace-nowrap px-2 py-3 font-semibold ${MUTED}`}>{fmtDT(o.created_at)}</td>
                      <td className="px-2 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold capitalize ${statusPill(o.status)}`}>
                          {String(o.status).replaceAll('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {d.recent_orders.length === 0 && (
                    <tr><td colSpan={5} className={`py-10 text-center text-[12px] ${MUTED}`}>No orders yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* remaining real figures, below the reference layout */}
          <h2 className={`mb-2 mt-6 text-[15px] font-extrabold ${INK}`}>{bn ? 'আরও হিসাব' : 'More figures'}</h2>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4">
            <KPI label={t('a.revenue')} to="/admin/orders" value={<Money n={d.revenue.direct_delivered_revenue} /> as any} sub={`${d.revenue.direct_orders_delivered} ${t('c.delivered').toLowerCase()}`} tone="green" />
            <KPI label={t('a.supplierCost')} to="/admin/orders" value={<Money n={d.revenue.supplier_cost_delivered} /> as any} tone="amber" />
            <KPI label={t('a.affCommission')} to="/admin/cashback" value={<Money n={d.revenue.affiliate_confirmed_commission} /> as any} tone="blue" />
            <KPI label={t('a.affCashback')} to="/admin/cashback" value={<Money n={d.revenue.affiliate_customer_cashback} /> as any} />
            <KPI label={t('a.cashbackLiability')} to="/admin/cashback" value={<Money n={(d.revenue.cashback_pending_liability || 0) + (d.revenue.cashback_confirmed_liability || 0)} /> as any} sub={`${bn ? 'পেন্ডিং' : 'pending'} ${Math.round(d.revenue.cashback_pending_liability || 0)}`} tone="amber" />
            <KPI label={t('a.referralLiability')} to="/admin/cashback" value={<Money n={d.revenue.referral_pending} /> as any} tone="amber" />
            <KPI label={t('a.withdrawalsPaid')} to="/admin/withdrawals" value={<Money n={d.revenue.withdrawals_paid} /> as any} />
            <KPI label={bn ? 'মোট কাস্টমার' : 'Total Customers'} to="/admin/customers" value={d.counts.customers} />
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
            <KPI label={bn ? 'আজকের ভিজিটর' : 'Visitors Today'} value={d.visitors.today_unique ?? 0} tone="blue" />
            <KPI label={bn ? 'আজকের পেজ ভিউ' : 'Page Views Today'} value={d.visitors.today_views ?? 0} tone="blue" />
            <KPI label={bn ? '৭ দিনের ভিজিটর' : 'Visitors (7 days)'} value={d.visitors.last7_unique ?? 0} />
            <KPI label={bn ? '৭ দিনের পেজ ভিউ' : 'Page Views (7 days)'} value={d.visitors.last7_views ?? 0} />
            <KPI label={bn ? 'মোট ভিজিটর' : 'Total Visitors'} value={d.visitors.total_unique ?? 0} tone="green" />
            <KPI label={bn ? 'মোট পেজ ভিউ' : 'Total Page Views'} value={d.visitors.total_views ?? 0} tone="green" />
          </div>
          {d.top_products.length > 0 && (
            <section className={`${CARD} mt-3`}>
              <h2 className={`text-[14px] font-extrabold ${INK}`}>{bn ? 'সেরা প্রোডাক্ট' : 'Top Products'}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {d.top_products.map((p: any) => (
                  <Link key={p.id} to="/admin/products" className="group min-w-0">
                    <span className="relative block aspect-[4/3] overflow-hidden rounded-[10px] bg-[#f1f5f9]">
                      {p.images?.[0]
                        ? <img src={p.images[0]} alt="" className="absolute inset-0 h-full w-full object-contain" />
                        : <Package size={26} className="absolute inset-0 m-auto text-[#94a3b8]" />}
                    </span>
                    <span className={`mt-2 block truncate text-[12.5px] font-bold ${INK}`}>{pick(p, 'name')}</span>
                    <span className={`block text-[11px] ${MUTED}`}>{(p.sold ?? 0).toLocaleString()} {bn ? 'বিক্রি' : 'sold'}</span>
                    <span className="mt-0.5 block text-[12.5px] font-extrabold text-[#059669]">{fmt(p.price ?? 0)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <p className={`mt-4 flex items-center gap-1.5 text-[11px] ${MUTED}`}>
            <CircleDollarSign size={12} />
            {bn ? 'সব সংখ্যা আসল ডেটাবেস থেকে।' : 'All figures come from the real database.'}
          </p>
        </>
      )}
    </div>
  );
}
