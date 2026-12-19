import React from 'react';
import { Link } from 'react-router-dom';
import { fmtDate } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { useLang } from '../../i18n';
import { AdminHead, KPI, LoadError, Money } from './ui';
import { Spinner, StatusChip } from '../../components/ui';
import { Plus, Package, Store, LayoutGrid, MousePointerClick } from 'lucide-react';
import { useAuth, isOwnerUser } from '../../lib/store';

export default function Overview() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const { data: raw, error, loading, reload } = useFetch<any>('/api/admin/overview');
  /* Never crash to a blank page if a field is missing from the API. */
  const d = raw ? { ...raw, revenue: raw.revenue || {}, counts: raw.counts || {}, visitors: raw.visitors || {} } : raw;

  return (
    <div>
      <AdminHead
        title={t('a.dashboard')}
        sub={lang === 'bn' ? 'যাচাইকৃত ডেটাবেস রেকর্ড থেকে রিয়েল-টাইম ব্যবসায়িক ওভারভিউ।' : 'Live business overview computed from verified database records.'}
      />
      {/* Quick actions — the owner should never have to hunt for Add Product */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Link to="/admin/products?new=1"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#f08804] px-3 py-2.5 text-[12.5px] font-bold text-white shadow-sm transition hover:bg-[#c7511f] sm:justify-start sm:px-4">
          <Plus size={15} /> {lang === 'bn' ? 'নতুন প্রোডাক্ট যোগ করুন' : 'Add Product'}
        </Link>
        <Link to="/admin/products"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-[12.5px] font-bold text-[#37475a] ring-1 ring-[#d5d9d9] transition hover:bg-[#eaeded] sm:justify-start sm:px-4">
          <Package size={15} /> {lang === 'bn' ? 'সব প্রোডাক্ট' : 'All Products'}
        </Link>
        <Link to="/admin/orders"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-[12.5px] font-bold text-[#37475a] ring-1 ring-[#d5d9d9] transition hover:bg-[#eaeded] sm:justify-start sm:px-4">
          <Store size={15} /> {lang === 'bn' ? 'অর্ডার দেখুন' : 'View Orders'}
        </Link>
        {isOwnerUser(user) && (
          <Link to="/admin/usa"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#c4b5fd] px-3 py-2.5 text-[12.5px] font-extrabold text-[#0f1111] shadow-sm transition hover:bg-[#c4b5fd] sm:justify-start sm:px-4">
            <MousePointerClick size={15} /> USA Affiliate
          </Link>
        )}
        <Link to="/admin/content"
          className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-[12.5px] font-bold text-[#37475a] ring-1 ring-[#d5d9d9] transition hover:bg-[#eaeded] sm:justify-start sm:px-4">
          <LayoutGrid size={15} /> {lang === 'bn' ? 'হোমপেজ ও ভাউচার' : 'Homepage & Vouchers'}
        </Link>
      </div>

      {loading && !d ? <Spinner /> : error && !d ? (
        <LoadError error={error} onRetry={reload} />
      ) : !d ? (
        <LoadError error={new Error('No data returned')} onRetry={reload} />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4">
            <KPI label={t('a.revenue')} to="/admin/orders" value={<Money n={d.revenue.direct_delivered_revenue} /> as any} sub={`${d.revenue.direct_orders_delivered} ${t('c.delivered').toLowerCase()}`} tone="green" />
            <KPI label={t('a.supplierCost')} to="/admin/orders" value={<Money n={d.revenue.supplier_cost_delivered} /> as any} tone="amber" />
            <KPI label={t('a.profit')} to="/admin/orders" value={<Money n={d.revenue.direct_gross_profit} /> as any} tone="green" />
            <KPI label={t('a.affCommission')} to="/admin/cashback" value={<Money n={d.revenue.affiliate_confirmed_commission} /> as any} tone="blue" />
            <KPI label={t('a.affCashback')} to="/admin/cashback" value={<Money n={d.revenue.affiliate_customer_cashback} /> as any} />
            <KPI label={t('a.cashbackLiability')} to="/admin/cashback" value={<Money n={d.revenue.cashback_pending_liability + d.revenue.cashback_confirmed_liability} /> as any} sub={`${lang === 'bn' ? 'পেন্ডিং' : 'pending'} ${Math.round(d.revenue.cashback_pending_liability)}`} tone="amber" />
            <KPI label={t('a.referralLiability')} to="/admin/cashback" value={<Money n={d.revenue.referral_pending} /> as any} tone="amber" />
            <KPI label={t('a.withdrawalsPaid')} to="/admin/withdrawals" value={<Money n={d.revenue.withdrawals_paid} /> as any} />
          </div>
          <div className="mb-4 grid grid-cols-3 gap-2.5 md:grid-cols-6">
            <KPI label={t('a.totalOrders')} to="/admin/orders" value={d.revenue.total_orders} />
            <KPI label={t('a.customers2')} to="/admin/customers" value={d.counts.customers} />
            <KPI label={t('a.activeProducts')} to="/admin/products" value={d.counts.products} />
            <KPI label={t('a.clicksToday')} to="/admin/cashback" value={d.counts.affiliate_clicks_today} tone="blue" />
            <KPI label={t('a.pendingSubs')} to="/admin/cashback" value={d.counts.pending_submissions} tone="amber" />
            <KPI label={t('a.pendingWithdrawals')} to="/admin/withdrawals" value={d.counts.pending_withdrawals} tone="amber" />
          </div>

          {/* Visitor analytics (today = Asia/Dhaka) */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
            <KPI label={lang === 'bn' ? 'আজকের ভিজিটর' : 'Visitors Today'} value={d.visitors.today_unique ?? 0} tone="blue" />
            <KPI label={lang === 'bn' ? 'আজকের পেজ ভিউ' : 'Page Views Today'} value={d.visitors.today_views ?? 0} tone="blue" />
            <KPI label={lang === 'bn' ? '৭ দিনের ভিজিটর' : 'Visitors (7 days)'} value={d.visitors.last7_unique ?? 0} />
            <KPI label={lang === 'bn' ? '৭ দিনের পেজ ভিউ' : 'Page Views (7 days)'} value={d.visitors.last7_views ?? 0} />
            <KPI label={lang === 'bn' ? 'মোট ভিজিটর' : 'Total Visitors'} value={d.visitors.total_unique ?? 0} tone="green" />
            <KPI label={lang === 'bn' ? 'মোট পেজ ভিউ' : 'Total Page Views'} value={d.visitors.total_views ?? 0} tone="green" />
          </div>

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <section className="min-w-0 rounded-2xl border border-[#d5d9d9] bg-white shadow-card">
              <h2 className="border-b border-[#d5d9d9] px-4 py-3 text-[13px] font-extrabold text-[#0f1111]">{lang === 'bn' ? 'আজ সবচেয়ে বেশি দেখা পেজ' : 'Top Pages Today'}</h2>
              <div className="table-wrap border-0 shadow-none">
                <table className="table">
                  <thead><tr><th>{lang === 'bn' ? 'পেজ' : 'Page'}</th><th>{lang === 'bn' ? 'ভিউ' : 'Views'}</th><th>{lang === 'bn' ? 'ভিজিটর' : 'Visitors'}</th></tr></thead>
                  <tbody>
                    {(d.visitors.top_pages || []).map((p: any) => (
                      <tr key={p.path}>
                        <td className="max-w-[220px] truncate text-[12px] font-bold text-[#37475a]">{p.path}</td>
                        <td>{p.views}</td>
                        <td>{p.visitors}</td>
                      </tr>
                    ))}
                    {(d.visitors.top_pages || []).length === 0 && (
                      <tr><td colSpan={3} className="py-8 text-center text-[12px] text-[#767676]">{lang === 'bn' ? 'আজ এখনো কোনো ভিজিটর আসেনি' : 'No visitors yet today'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="min-w-0 rounded-2xl border border-[#d5d9d9] bg-white shadow-card">
              <h2 className="border-b border-[#d5d9d9] px-4 py-3 text-[13px] font-extrabold text-[#0f1111]">{t('a.recentOrders')}</h2>
              <div className="table-wrap border-0 shadow-none">
                <table className="table">
                  <thead><tr><th>{t('c.name')}</th><th>{t('c.total')}</th><th>{t('c.status')}</th></tr></thead>
                  <tbody>
                    {(d.recent_orders || []).map((o: any) => (
                      <tr key={o.id}>
                        <td>
                          <Link to={`/admin/orders?q=${o.code}`} className="text-[12px] font-bold text-[#007185] hover:underline">{o.code}</Link>
                          <p className="text-[10.5px] text-[#767676]">{o.full_name} · {fmtDate(o.created_at, lang)}</p>
                        </td>
                        <td><Money n={o.total} /></td>
                        <td><StatusChip status={o.status} /></td>
                      </tr>
                    ))}
                    {(d.recent_orders || []).length === 0 && (
                      <tr><td colSpan={3} className="py-8 text-center text-[12px] text-[#767676]">—</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
