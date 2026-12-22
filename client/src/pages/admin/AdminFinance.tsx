import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Bell, Building2, Check, ChevronRight, CircleDollarSign,
  ClipboardList, Download, Landmark, Megaphone, Plus, RefreshCw, Search, Settings,
  ShieldCheck, TicketPercent, WalletCards, X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { useToast, useAuth, isOwnerUser } from '../../lib/store';
import { Spinner } from '../../components/ui';
import { LoadError } from './ui';
import SettingsPage from './Settings';

/*
 * Admin references 35–37 (Huzaif, 2026-12-20):
 *  35 Payout Reconciliation, 36 Promotions & Coupons,
 *  37 Settings & Audit Logs.
 * Layout follows the pictures; every figure is real API data.
 * Honesty rules applied where the pictures invent systems RibhLife
 * does not have:
 *  - customer cashback is OFF: no new cashback campaign, budget, ROI
 *    or disbursement figure is shown; old wallet liability is kept
 *    visible and labelled as old balance only;
 *  - payout channels are bKash / Rocket only — no Nagad, no bank,
 *    no gateway balance, merchant ID or commission rate is invented;
 *    reconciliation is therefore request-status based, with manual
 *    verification called out instead of a fake "100% balanced";
 *  - RBAC shows the real Owner / Admin / Support roles; audit rows
 *    show only fields the API returns (no invented IP address).
 */

const CARD = 'rounded-xl border border-[#e2e8f0] bg-white';
const INK = 'text-[#0f172a]';
const MUTED = 'text-[#64748b]';
const GREEN = 'bg-[#059669] hover:bg-[#047857] text-white';

const money = (n: any) => '৳' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const num = (n: any) => Number(n || 0);
const mask = (v: any) => {
  const s = String(v || '').replace(/\s/g, '');
  return s.length > 5 ? `${s.slice(0, 3)}****${s.slice(-3)}` : (s || '—');
};
const fmtDT = (iso: any) => {
  if (!iso) return '—';
  const d = new Date(String(iso).includes('T') ? iso : String(iso).replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka',
  });
};
const fmtD = (iso: any) => {
  if (!iso) return '—';
  const d = new Date(String(iso).includes('T') ? iso : String(iso).replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Dhaka' });
};
function downloadCsv(name: string, rows: any[][]) {
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function Head({ crumb, title, sub, actions }: any) {
  return (
    <div className="mb-4">
      <p className={`mb-1 hidden items-center gap-1 text-[11px] font-semibold sm:flex ${MUTED}`}>
        Admin <ChevronRight size={11} /> <span className="font-bold text-[#334155]">{crumb}</span>
      </p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`text-[19px] font-extrabold tracking-tight sm:text-[21px] ${INK}`}>{title}</h1>
          <p className={`mt-0.5 max-w-2xl text-[12px] leading-relaxed ${MUTED}`}>{sub}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
function MobileBar({ title }: { title: string }) {
  return (
    <div className="-mx-3 -mt-3 mb-3 flex items-center justify-between border-b border-[#e2e8f0] bg-white px-3 py-3 sm:hidden">
      <button onClick={() => window.history.back()} aria-label="Back" className="p-1 text-[#334155]"><ArrowLeft size={19} /></button>
      <p className={`text-[15px] font-extrabold ${INK}`}>{title}</p>
      <span className="relative p-1 text-[#334155]"><Bell size={19} /></span>
    </div>
  );
}
function Pill({ children, tone = 'slate' }: any) {
  const cls: any = {
    green: 'bg-[#dcfce7] text-[#15803d]', amber: 'bg-[#fef3c7] text-[#065f56]',
    red: 'bg-[#fee2e2] text-[#b91c1c]', blue: 'bg-[#dbeafe] text-[#1d4ed8]',
    slate: 'bg-[#f1f5f9] text-[#475569]',
  };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold ${cls[tone]}`}>{children}</span>;
}
const statusTone = (s: string) =>
  ['paid', 'approved', 'active', 'completed'].includes(s) ? 'green'
  : ['pending'].includes(s) ? 'amber'
  : ['rejected', 'cancelled'].includes(s) ? 'red' : 'slate';
function Stat({ icon: Icon, label, value, sub, tone = '' }: any) {
  return (
    <div className={`${CARD} p-3.5 ${tone}`}>
      <p className={`flex items-center gap-1.5 text-[11px] font-semibold ${MUTED}`}>{Icon && <Icon size={14} />}{label}</p>
      <p className={`mt-1 truncate text-[19px] font-extrabold leading-tight ${INK}`}>{value}</p>
      {sub && <p className={`mt-0.5 text-[11px] ${MUTED}`}>{sub}</p>}
    </div>
  );
}
function Filters({ items, value, onChange }: any) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(([v, l]: any) => (
        <button key={v} onClick={() => onChange(v)}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold ${value === v ? 'bg-[#059669] text-white' : 'bg-white text-[#475569] ring-1 ring-[#e2e8f0]'}`}>{l}</button>
      ))}
    </div>
  );
}
const inputCls = 'w-full rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-[12.5px] text-[#0f172a] outline-none focus:border-[#059669]';
const labelCls = 'mb-1 block text-[11px] font-bold text-[#334155]';

/* ================= 35 · Payout Reconciliation ================= */
export function AdminPayouts() {
  const { push } = useToast();
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState('');
  const { data: reseller, error: e1, loading: l1, reload: r1 } = useFetch<any>('/api/admin/reseller');
  const { data: withdrawals, error: e2, loading: l2, reload: r2 } = useFetch<any[]>('/api/admin/withdrawals');
  const reload = () => { r1(); r2(); };

  const rows = useMemo(() => {
    const a = (reseller?.payout_requests || []).map((p: any) => ({
      key: 'r' + p.id, id: p.id, kind: 'reseller', ref: `#PAY-${p.id}`,
      name: p.full_name, sub: p.code ? `Publisher ${p.code}` : 'Publisher',
      method: p.method === 'rocket' ? 'Rocket' : 'bKash', number: p.number, amount: num(p.amount),
      status: p.status, created_at: p.created_at, decided_at: p.decided_at,
    }));
    const b = (withdrawals || []).map((w: any) => ({
      key: 'w' + w.id, id: w.id, kind: 'customer', ref: `#WD-${w.id}`,
      name: w.full_name, sub: w.email || 'Customer wallet',
      method: String(w.method || '').toLowerCase() === 'rocket' ? 'Rocket' : 'bKash',
      number: w.pay_number, amount: num(w.amount),
      status: w.status, created_at: w.created_at, decided_at: w.processed_at,
    }));
    return [...a, ...b].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
  }, [reseller, withdrawals]);

  const pending = rows.filter(r => r.status === 'pending');
  const approved = rows.filter(r => r.status === 'approved');
  const settled = rows.filter(r => r.status === 'paid');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const settledToday = settled.filter(r => String(r.decided_at || '').slice(0, 10) === today);
  const shown = filter === 'all' ? rows : rows.filter(r => r.status === filter);
  const byMethod = (m: string) => ({
    pending: pending.filter(r => r.method === m).reduce((s, r) => s + r.amount, 0),
    approved: approved.filter(r => r.method === m).reduce((s, r) => s + r.amount, 0),
    paid: settled.filter(r => r.method === m).reduce((s, r) => s + r.amount, 0),
    count: rows.filter(r => r.method === m).length,
  });

  const act = async (r: any, action: string) => {
    setBusy(r.key + action);
    try {
      if (r.kind === 'reseller') {
        await api.post(`/api/admin/reseller/payout-requests/${r.id}/decision`,
          { decision: action === 'reject' ? 'rejected' : action === 'pay' ? 'paid' : 'approved' });
      } else {
        await api.post(`/api/admin/withdrawals/${r.id}/action`, { action });
      }
      push('Saved'); reload();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : 'Error', 'error'); }
    setBusy('');
  };
  const approveAllPending = async () => {
    if (!pending.length || !window.confirm(`Approve all ${pending.length} pending payout request(s) (${money(pending.reduce((s, r) => s + r.amount, 0))})? Money is still sent manually, then marked paid.`)) return;
    setBusy('bulk');
    try {
      for (const r of pending) {
        if (r.kind === 'reseller') await api.post(`/api/admin/reseller/payout-requests/${r.id}/decision`, { decision: 'approved' });
        else await api.post(`/api/admin/withdrawals/${r.id}/action`, { action: 'approve' });
      }
      push('All pending approved'); reload();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : 'Error', 'error'); }
    setBusy('');
  };
  const actions = (r: any) => (
    <span className="flex flex-wrap gap-1.5">
      {r.status === 'pending' && (
        <button disabled={!!busy} onClick={() => act(r, 'approve')}
          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-50 ${GREEN}`}>Approve</button>
      )}
      {['pending', 'approved'].includes(r.status) && (
        <button disabled={!!busy} onClick={() => act(r, 'pay')}
          className="rounded-lg bg-[#0f2233] px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50">Mark paid</button>
      )}
      {r.status === 'pending' && (
        <button disabled={!!busy} onClick={() => act(r, 'reject')}
          className="rounded-lg bg-[#fee2e2] px-2.5 py-1.5 text-[11px] font-bold text-[#b91c1c] disabled:opacity-50">Reject</button>
      )}
      {r.status === 'approved' && r.kind === 'reseller' && <Pill tone="green">Approved — mark paid after sending</Pill>}
    </span>
  );

  if ((l1 && !reseller) || (l2 && !withdrawals)) return <Spinner />;
  if ((e1 && !reseller) || (e2 && !withdrawals)) return <LoadError error={e1 || e2} onRetry={reload} />;

  return (
    <div className="min-w-0">
      <MobileBar title="Payout Reconciliation" />
      <Head crumb="Payout Reconciliation" title="Payout Reconciliation & Ledger Balance"
        sub="Verify payout requests and ledger balances, clear pending batches, and resolve discrepancies. bKash and Rocket only — every payment is checked manually." />

      <div className="mb-3 sm:hidden">
        <Filters value={filter} onChange={setFilter} items={[
          ['all', `All (${rows.length})`], ['pending', `Pending (${pending.length})`],
          ['approved', `Approved (${approved.length})`], ['paid', `Settled (${settled.length})`],
          ['rejected', 'Rejected']]} />
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={WalletCards} label="Pending Payout Requests" value={money(pending.reduce((s, r) => s + r.amount, 0))}
          sub={`${pending.length} requests waiting`} />
        <Stat icon={ClipboardList} label="Approved — Awaiting Payment" value={money(approved.reduce((s, r) => s + r.amount, 0))}
          sub={`${approved.length} approved requests`} />
        <div className={`${CARD} border-[#fecaca] bg-[#fef2f2] p-3.5`}>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#b91c1c]"><AlertTriangle size={14} /> Manual Verification</p>
          <p className="mt-1 text-[19px] font-extrabold leading-tight text-[#b91c1c]">{pending.length} to check</p>
          <p className="mt-0.5 text-[11px] text-[#991b1b]">No gateway auto-match — verify number &amp; amount before paying</p>
        </div>
        <Stat icon={RefreshCw} label="Total Settled Today" value={money(settledToday.reduce((s, r) => s + r.amount, 0))}
          sub={`${settledToday.length} paid today · ${settled.length} settled in total`} />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <section className={`${CARD} p-4`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className={`text-[14px] font-extrabold ${INK}`}>Pending Payout Batches</h2>
            <span className="flex flex-wrap gap-2">
              <button disabled={!pending.length} title="Download the pending requests as one batch list"
                onClick={() => downloadCsv('ribhlife-payout-batch.csv',
                  [['Ref', 'Type', 'Name', 'Method', 'Number', 'Amount', 'Requested'],
                   ...pending.map(r => [r.ref, r.kind, r.name, r.method, mask(r.number), r.amount, r.created_at])])}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold disabled:opacity-40 ${GREEN}`}>
                <Plus size={14} /> Generate New Batch</button>
              <button onClick={() => downloadCsv('ribhlife-payout-reconciliation.csv',
                [['Ref', 'Type', 'Name', 'Method', 'Number', 'Amount', 'Status', 'Requested'],
                 ...rows.map(r => [r.ref, r.kind, r.name, r.method, mask(r.number), r.amount, r.status, r.created_at])])}
                className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-[12px] font-bold text-[#334155] ring-1 ring-[#e2e8f0]">
                <Download size={14} /> Export Reconciliation Report</button>
            </span>
          </div>
          <div className="mb-3 hidden sm:block">
            <Filters value={filter} onChange={setFilter} items={[
              ['all', `All Requests (${rows.length})`], ['pending', `Pending Verification (${pending.length})`],
              ['approved', `Ready for Disbursal (${approved.length})`], ['paid', `Settled (${settled.length})`],
              ['rejected', 'Rejected']]} />
          </div>

          {/* desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-[12px]">
              <thead><tr className={`border-b border-[#e2e8f0] text-[10.5px] uppercase tracking-wide ${MUTED}`}>
                <th className="py-2 pr-3">Request ID &amp; Date</th><th className="py-2 pr-3">Payment Channel</th>
                <th className="py-2 pr-3">Requester</th><th className="py-2 pr-3">Total Amount</th>
                <th className="py-2 pr-3">Verification</th><th className="py-2 pr-3">Status</th><th className="py-2">Action</th>
              </tr></thead>
              <tbody>
                {shown.map(r => (
                  <tr key={r.key} className="border-b border-[#f1f5f9] align-top">
                    <td className="py-2.5 pr-3"><p className="font-extrabold text-[#0f172a]">{r.ref}</p><p className={MUTED}>{fmtD(r.created_at)}</p></td>
                    <td className="py-2.5 pr-3"><p className="font-bold">{r.method}</p><p className={`font-mono text-[11px] ${MUTED}`}>{mask(r.number)}</p></td>
                    <td className="py-2.5 pr-3"><p className="font-bold">{r.name}</p><p className={`max-w-[180px] truncate ${MUTED}`}>{r.sub}</p></td>
                    <td className="py-2.5 pr-3 font-extrabold">{money(r.amount)}</td>
                    <td className="py-2.5 pr-3">{r.status === 'pending'
                      ? <span className="font-bold text-[#065f56]">Check manually</span>
                      : <span className="font-bold text-[#15803d]">Reviewed</span>}</td>
                    <td className="py-2.5 pr-3"><Pill tone={statusTone(r.status)}>{r.status}</Pill></td>
                    <td className="py-2.5">{actions(r)}</td>
                  </tr>
                ))}
                {shown.length === 0 && <tr><td colSpan={7} className={`py-10 text-center ${MUTED}`}>No payout requests in this state.</td></tr>}
              </tbody>
            </table>
          </div>

          {/* mobile cards */}
          <div className="space-y-3 md:hidden">
            {shown.map(r => (
              <div key={r.key} className="rounded-xl border border-[#e2e8f0] p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-[#0f172a]">Request {r.ref}</p>
                    <p className={`truncate text-[11.5px] ${MUTED}`}>{r.name} · {r.sub}</p>
                    <p className={`text-[11.5px] ${MUTED}`}>{r.method} · {mask(r.number)} · {fmtD(r.created_at)}</p>
                  </div>
                  <p className="shrink-0 text-[14px] font-extrabold">{money(r.amount)}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <Pill tone={statusTone(r.status)}>{r.status}</Pill>
                  {actions(r)}
                </div>
              </div>
            ))}
            {shown.length === 0 && <p className={`py-8 text-center text-[12px] ${MUTED}`}>No payout requests in this state.</p>}
          </div>
        </section>

        <aside className={`${CARD} p-4`}>
          <h2 className={`mb-3 text-[14px] font-extrabold ${INK}`}>Channel Balance Match</h2>
          {['bKash', 'Rocket'].map(m => {
            const s = byMethod(m);
            return (
              <div key={m} className="border-b border-[#f1f5f9] py-3 first:pt-0">
                <div className="flex items-center justify-between">
                  <p className="text-[12.5px] font-extrabold">{m} <span className={`font-semibold ${MUTED}`}>({s.count} requests)</span></p>
                  {s.pending > 0 ? <Pill tone="amber">Manual check</Pill> : <Pill tone="green">✓ Clear</Pill>}
                </div>
                <div className={`mt-1.5 grid grid-cols-3 gap-2 text-[11px] ${MUTED}`}>
                  <span>Pending<br /><b className="text-[12px] text-[#0f172a]">{money(s.pending)}</b></span>
                  <span>Approved<br /><b className="text-[12px] text-[#0f172a]">{money(s.approved)}</b></span>
                  <span>Paid<br /><b className="text-[12px] text-[#0f172a]">{money(s.paid)}</b></span>
                </div>
              </div>
            );
          })}
          <div className="mt-3 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3 text-[11.5px] leading-relaxed text-[#92400e]">
            <b>Manual reconciliation:</b> RibhLife has no bKash/Rocket gateway API, so there is no
            automatic ledger match. Approve only after checking the requester, number and amount;
            pay from the advance number, then mark paid. Nagad and bank transfer are not used.
          </div>
          <button disabled={!pending.length || !!busy} onClick={approveAllPending}
            className={`mt-3 w-full rounded-lg py-2.5 text-[12.5px] font-bold disabled:opacity-40 ${GREEN}`}>
            Approve All Pending ({pending.length} · {money(pending.reduce((s, r) => s + r.amount, 0))})
          </button>
          <button onClick={reload} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white py-2.5 text-[12.5px] font-bold text-[#334155] ring-1 ring-[#e2e8f0]">
            <RefreshCw size={14} /> Run Ledger Audit
          </button>
        </aside>
      </div>
    </div>
  );
}

/* ================= 36 · Promotions & Coupons ================= */
export function AdminPromotions() {
  const { push } = useToast();
  const [form, setForm] = useState<any>({ type: 'flat', active: true });
  const [busy, setBusy] = useState(false);
  const { data: vouchers, error, loading, reload } = useFetch<any[]>('/api/admin/vouchers');
  const { data: config } = useFetch<any>('/api/admin/cashback/config');
  const { data: ledger } = useFetch<any[]>('/api/admin/cashback');

  const list = vouchers || [];
  const active = list.filter(v => v.active);
  const expired = list.filter(v => v.expires_at && v.expires_at < new Date().toISOString().slice(0, 10));
  const oldLiability = (ledger || [])
    .filter(x => ['pending', 'confirmed'].includes(x.status))
    .reduce((s, x) => s + num(x.amount), 0);
  const benefit = (v: any) => num(v.discount_amount) > 0
    ? `${money(v.discount_amount)} off`
    : `${num(v.discount_pct)}% off${v.max_discount ? ` (max ${money(v.max_discount)})` : ''}`;

  const generate = () => setForm({ ...form, code: 'RIBH' + Math.random().toString(36).slice(2, 7).toUpperCase() });
  const save = async (activeOverride?: boolean) => {
    if (!String(form.code || '').trim() || !String(form.title_en || '').trim()) { push('Campaign name and coupon code are required', 'error'); return; }
    setBusy(true);
    const body = {
      code: String(form.code).trim().toUpperCase(),
      title_en: form.title_en, title_bn: form.title_bn || form.title_en,
      desc_en: form.desc_en || '', desc_bn: form.desc_bn || '',
      discount_amount: form.type === 'flat' ? num(form.value) : 0,
      discount_pct: form.type === 'pct' ? num(form.value) : 0,
      max_discount: form.type === 'pct' && form.max_discount ? num(form.max_discount) : null,
      min_spend: num(form.min_spend), active: (activeOverride ?? form.active) ? 1 : 0,
      expires_at: form.expires_at || null,
    };
    try {
      if (form.id) await api.put(`/api/admin/vouchers/${form.id}`, body);
      else await api.post('/api/admin/vouchers', body);
      push('Promotion saved'); setForm({ type: 'flat', active: true }); reload();
    } catch (e: any) { push(e instanceof ApiError ? e.data?.error : 'Error', 'error'); }
    setBusy(false);
  };
  const toggle = async (v: any) => {
    try { await api.put(`/api/admin/vouchers/${v.id}`, { active: v.active ? 0 : 1 }); reload(); }
    catch (e: any) { push(e instanceof ApiError ? e.data?.error : 'Error', 'error'); }
  };
  const edit = (v: any) => setForm({
    id: v.id, code: v.code, title_en: v.title_en, title_bn: v.title_bn,
    type: num(v.discount_amount) > 0 ? 'flat' : 'pct',
    value: num(v.discount_amount) > 0 ? v.discount_amount : v.discount_pct,
    max_discount: v.max_discount || '', min_spend: v.min_spend || '',
    expires_at: v.expires_at || '', active: !!v.active,
  });

  if (loading && !vouchers) return <Spinner />;
  if (error && !vouchers) return <LoadError error={error} onRetry={reload} />;

  return (
    <div className="min-w-0">
      <MobileBar title="Promotions & Coupons" />
      <Head crumb="Promotions & Coupons" title="Promotions, Coupons & Cashback Rules"
        sub="Coupon campaigns are live and editable here. Customer cashback is OFF — no new cashback is promised or credited."
        actions={<>
          <button onClick={() => setForm({ type: 'flat', active: true })} className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-bold ${GREEN}`}><Plus size={14} /> Create Campaign</button>
          <button onClick={generate} className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[12px] font-bold text-[#334155] ring-1 ring-[#e2e8f0]"><TicketPercent size={14} /> New Coupon Code</button>
          <button onClick={() => downloadCsv('ribhlife-promotions.csv',
            [['Code', 'Campaign', 'Benefit', 'Min spend', 'Expires', 'Active'],
             ...list.map(v => [v.code, v.title_en, benefit(v), v.min_spend, v.expires_at || '', v.active ? 'yes' : 'no'])])}
            className="flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-[12px] font-bold text-[#334155] ring-1 ring-[#e2e8f0]"><Download size={14} /> Export Reports</button>
        </>} />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3.5 text-[12px] leading-relaxed text-[#92400e]">
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <p><b>Customer cashback is OFF.</b> New orders earn no customer cashback and no cashback
          campaign can be created here. Coupon discounts still work. Old cashback already in
          customer wallets ({money(oldLiability)} pending/confirmed) is kept and can still be withdrawn
          from {money(config?.min_withdrawal ?? 500)}.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat icon={Megaphone} label="Active Campaigns" value={`${active.length} Active`} sub={`${list.length} coupon campaigns in total`} />
        <Stat icon={CircleDollarSign} label="Customer Cashback" value="OFF" sub="0% on new orders until re-enabled" />
        <Stat icon={TicketPercent} label="Coupon Codes Live" value={active.length} sub={`${expired.length} expired`} />
        <Stat icon={WalletCards} label="Old Wallet Liability" value={money(oldLiability)} sub="Preserved balance, not new cashback" />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <section className={`${CARD} p-4`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className={`text-[14px] font-extrabold ${INK}`}>{form.id ? 'Edit Promotion / Coupon Rule' : 'Create New Promotion / Coupon Rule'}</h2>
            {(form.id || form.code || form.title_en) && (
              <button onClick={() => setForm({ type: 'flat', active: true })} className="text-[11.5px] font-bold text-[#64748b] hover:text-[#059669]">Clear</button>)}
          </div>
          <div className="space-y-3">
            <div><label className={labelCls}>Campaign Name</label>
              <input className={inputCls} value={form.title_en || ''} placeholder="e.g. Winter Publisher Boost"
                onChange={e => setForm({ ...form, title_en: e.target.value })} /></div>
            <div><label className={labelCls}>Coupon Code</label>
              <div className="flex gap-2">
                <input className={`${inputCls} uppercase`} value={form.code || ''} placeholder="RIBHMART20"
                  onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                <button onClick={generate} className="shrink-0 rounded-lg bg-white px-3 text-[12px] font-bold text-[#334155] ring-1 ring-[#cbd5e1]">Generate</button>
              </div></div>
            <div><label className={labelCls}>Discount Type</label>
              <select className={inputCls} value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                <option value="flat">Flat amount off (৳)</option>
                <option value="pct">Percentage off (%)</option>
              </select>
              <p className={`mt-1 text-[11px] ${MUTED}`}>Cashback-to-wallet campaigns are disabled while customer cashback is off.</p></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className={labelCls}>{form.type === 'flat' ? 'Discount (৳)' : 'Discount (%)'}</label>
                <input className={inputCls} type="number" min="0" value={form.value ?? ''}
                  onChange={e => setForm({ ...form, value: e.target.value })} /></div>
              {form.type === 'pct' && (
                <div><label className={labelCls}>Max Discount (৳)</label>
                  <input className={inputCls} type="number" min="0" value={form.max_discount ?? ''} placeholder="No cap"
                    onChange={e => setForm({ ...form, max_discount: e.target.value })} /></div>)}
              <div><label className={labelCls}>Minimum Order (৳)</label>
                <input className={inputCls} type="number" min="0" value={form.min_spend ?? ''}
                  onChange={e => setForm({ ...form, min_spend: e.target.value })} /></div>
              <div><label className={labelCls}>Valid Until</label>
                <input className={inputCls} type="date" value={form.expires_at || ''}
                  onChange={e => setForm({ ...form, expires_at: e.target.value })} /></div>
            </div>
            <label className="flex items-center justify-between rounded-lg bg-[#f8fafc] px-3 py-2.5 text-[12.5px] font-bold text-[#334155]">
              Campaign active
              <button type="button" role="switch" aria-checked={!!form.active}
                onClick={() => setForm({ ...form, active: !form.active })}
                className={`relative h-6 w-11 rounded-full transition ${form.active ? 'bg-[#059669]' : 'bg-[#cbd5e1]'}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${form.active ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </label>
            <div className="flex gap-2">
              <button disabled={busy} onClick={() => save(true)} className={`flex-1 rounded-lg py-2.5 text-[12.5px] font-bold disabled:opacity-50 ${GREEN}`}>
                Save &amp; Activate Campaign</button>
              <button disabled={busy} onClick={() => save(false)}
                className="rounded-lg bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#334155] ring-1 ring-[#cbd5e1] disabled:opacity-50">Save Draft</button>
            </div>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <section className={`${CARD} p-4`}>
            <h2 className={`text-[14px] font-extrabold ${INK}`}>Cashback Status</h2>
            <p className={`mt-1 text-[12px] ${MUTED}`}>New customer cashback rate</p>
            <p className="mt-1 text-[17px] font-extrabold text-[#0f172a]">0% — OFF
              <span className={`ml-2 text-[12px] font-semibold ${MUTED}`}>Old wallet balance preserved: {money(oldLiability)}</span></p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e2e8f0]">
              <div className="h-full w-0 bg-[#059669]" />
            </div>
            <p className={`mt-2 text-[11.5px] leading-relaxed ${MUTED}`}>
              When cashback is re-enabled it will be at most 40% of profit, shown to customers
              only as a percentage. Until then, do not promise cashback in posts or listings.
            </p>
          </section>

          <section className={`${CARD} p-4`}>
            <h2 className={`mb-3 text-[14px] font-extrabold ${INK}`}>Active Campaigns</h2>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-left text-[12px]">
                <thead><tr className={`border-b border-[#e2e8f0] text-[10.5px] uppercase tracking-wide ${MUTED}`}>
                  <th className="py-2 pr-3">Campaign Name &amp; Code</th><th className="py-2 pr-3">Target Audience</th>
                  <th className="py-2 pr-3">Discount / Benefit</th>
                  <th className="py-2 pr-3">Min Order</th><th className="py-2 pr-3">Valid Until</th>
                  <th className="py-2 pr-3">Status</th><th className="py-2">Action</th>
                </tr></thead>
                <tbody>
                  {list.map(v => (
                    <tr key={v.id} className="border-b border-[#f1f5f9] align-top">
                      <td className="py-2.5 pr-3"><p className="font-bold">{v.title_en}</p><p className={`font-mono text-[11px] ${MUTED}`}>{v.code}</p></td>
                      <td className="py-2.5 pr-3">All customers</td>
                      <td className="py-2.5 pr-3 font-bold text-[#15803d]">{benefit(v)}</td>
                      <td className="py-2.5 pr-3">{money(v.min_spend)}</td>
                      <td className="py-2.5 pr-3">{v.expires_at || 'No expiry'}</td>
                      <td className="py-2.5 pr-3"><Pill tone={v.active ? 'green' : 'slate'}>{v.active ? 'Active' : 'Paused'}</Pill></td>
                      <td className="py-2.5">
                        <button onClick={() => edit(v)} className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#334155] ring-1 ring-[#cbd5e1]">Edit</button>
                      </td>
                    </tr>
                  ))}
                  {list.length === 0 && <tr><td colSpan={7} className={`py-10 text-center ${MUTED}`}>No coupon campaigns yet.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 md:hidden">
              {list.map(v => (
                <div key={v.id} className="rounded-xl border border-[#e2e8f0] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-extrabold">{v.title_en}</p>
                      <p className={`text-[11.5px] ${MUTED}`}>Code: {v.code} · {benefit(v)}</p>
                      <p className={`text-[11.5px] ${MUTED}`}>Min order {money(v.min_spend)}{v.expires_at ? ` · until ${v.expires_at}` : ''}</p>
                    </div>
                    <Pill tone={v.active ? 'green' : 'slate'}>{v.active ? 'Active' : 'Paused'}</Pill>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button onClick={() => edit(v)} className="rounded-lg bg-white px-4 py-2 text-[12px] font-bold text-[#334155] ring-1 ring-[#cbd5e1]">Edit</button>
                    <button type="button" role="switch" aria-checked={!!v.active} aria-label={v.active ? 'Pause campaign' : 'Activate campaign'}
                      onClick={() => toggle(v)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${v.active ? 'bg-[#059669]' : 'bg-[#cbd5e1]'}`}>
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${v.active ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                  </div>
                </div>
              ))}
              {list.length === 0 && <p className={`py-8 text-center text-[12px] ${MUTED}`}>No coupon campaigns yet.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ================= 37 · Settings & Audit Logs ================= */
export function AdminSettingsAudit() {
  const { user } = useAuth();
  const [tab, setTab] = useState('roles');
  const [query, setQuery] = useState('');
  const [logFilter, setLogFilter] = useState('all');
  const { data: settings, error: e1, loading: l1, reload: r1 } = useFetch<any>('/api/admin/settings');
  const { data: logs, error: e2, loading: l2, reload: r2 } = useFetch<any[]>('/api/admin/audit-logs');
  const goto = (v: string) => {
    setTab(v);
    /* SMS verify is what Huzaif comes here for — land right on it,
       not at the top of System Configurations. The embedded settings
       page loads async, so retry briefly until the section exists. */
    const id = v === 'system' ? 'sms-verify' : 'settings-' + v;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (++tries < 12) setTimeout(tick, 150);
    };
    setTimeout(tick, 60);
  };
  /* Deep link: /admin/settings#sms (or ?tab=system) opens SMS verify. */
  useEffect(() => {
    const h = window.location.hash;
    const q = new URLSearchParams(window.location.search).get('tab');
    if (h === '#sms' || q === 'sms' || q === 'system') goto('system');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allLogs = logs || [];
  const shownLogs = allLogs.filter((l: any) => {
    const text = `${l.admin_name} ${l.action} ${l.entity} ${l.entity_id || ''}`.toLowerCase();
    if (query && !text.includes(query.toLowerCase())) return false;
    if (logFilter === 'financial') return /payout|withdrawal|voucher|settings/.test(l.action);
    if (logFilter === 'security') return /access|password|role|reseller/.test(l.action);
    if (logFilter === 'user') return /user|reseller|join|support/.test(l.action);
    return true;
  });
  const detailText = (l: any) => {
    if (!l.detail) return '—';
    try {
      const v = typeof l.detail === 'string' ? JSON.parse(l.detail) : l.detail;
      if (v && typeof v === 'object') {
        const parts = Object.entries(v).filter(([, x]) => x !== null && x !== '' && typeof x !== 'object')
          .slice(0, 3).map(([k, x]) => `${k.replaceAll('_', ' ')}: ${String(x).slice(0, 28)}`);
        return parts.join(' · ') || '—';
      }
      return String(v);
    } catch { return String(l.detail).slice(0, 90); }
  };

  const matrix: [string, string, string, string][] = [
    ['Manage platform users & publishers', '✓', '✓', '—'],
    ['Moderate catalog & inventory', '✓', '✓', '—'],
    ['Approve payouts & withdrawals', '✓', '✓', '—'],
    ['Process disputes & refunds', '✓', '✓', 'View only'],
    ['See buy price, profit & payment numbers', '✓', '✓', '—'],
    ['Change admin access (owner only)', '✓', '—', '—'],
    ['USA Affiliate (owner only)', '✓', '—', '—'],
    ['View system audit logs', '✓', '✓', '—'],
    ['Support Center', '✓', '✓', '✓'],
  ];
  const gateways = [
    { name: 'bKash', note: `Customer advance · ${mask(settings?.payment_numbers?.bkash?.number)}`, active: !!settings?.payment_numbers?.bkash?.number },
    { name: 'Rocket', note: 'Payout / withdrawal only — no customer advance', active: true },
    { name: 'Cash on Delivery', note: `Delivery ${money(settings?.delivery_dhaka ?? 60)} Dhaka · ${money(settings?.delivery_outside ?? 120)} outside`, active: true },
    { name: 'Customer Cashback', note: 'OFF — no new cashback credited', active: false },
  ];

  if ((l1 && !settings) || (l2 && !logs)) return <Spinner />;
  if ((e1 && !settings) || (e2 && !logs)) return <LoadError error={e1 || e2} onRetry={() => { r1(); r2(); }} />;

  return (
    <div className="min-w-0 max-w-full overflow-x-clip">
      <div className="-mx-3 -mt-3 mb-3 flex items-center justify-between border-b border-[#e2e8f0] bg-white px-3 py-3 sm:hidden">
        <p className={`text-[15px] font-extrabold ${INK}`}>Settings &amp; Audit Logs</p>
        <span className="flex gap-3 text-[#334155]"><Search size={18} /><Settings size={18} /></span>
      </div>
      <Head crumb="Settings & Audit Logs" title="Platform Settings & Access Control"
        sub="Configure platform-wide rules, role permissions, payment channels, and view the audit log. Customer cashback stays OFF from here — it cannot be switched on in settings." />

      <button type="button" onClick={() => goto('system')}
        className="mb-3 flex w-full items-center justify-between gap-3 rounded-2xl bg-[#087f72] px-4 py-3.5 text-left text-white shadow-card active:opacity-85">
        <span className="min-w-0">
          <span className="block text-[14px] font-extrabold">SMS অটো-যাচাই (SMS Verify)</span>
          <span className="block text-[11.5px] font-semibold text-white/85">গোপন কোড বানাতে / কপি করতে এখানে চাপো — MacroDroid-এর জন্য</span>
        </span>
        <ChevronRight size={20} className="shrink-0" />
      </button>

      <div className="mb-4 border-b border-[#e2e8f0] pb-3 sm:pb-0">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-5">
          {[['roles', 'Role Permissions (RBAC)'], ['gateways', 'Payment Gateways'],
            ['system', 'SMS / System'], ['logs', 'Audit Logs']].map(([v, l]) => (
            <button key={v} onClick={() => goto(v)}
              className={`rounded-xl px-2 py-2.5 text-center text-[12px] font-bold ring-1 sm:rounded-none sm:border-b-2 sm:px-0 sm:py-0 sm:pb-2 sm:text-left sm:text-[12.5px] sm:ring-0 ${tab === v ? 'bg-[#059669] text-white ring-[#059669] sm:border-[#059669] sm:bg-transparent sm:text-[#047857]' : 'bg-white text-[#64748b] ring-[#e2e8f0] sm:border-transparent sm:bg-transparent'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <section id="settings-roles" className={`${CARD} min-w-0 max-w-full scroll-mt-20 p-3 sm:p-4 ${tab === 'gateways' ? 'hidden xl:block' : ''}`}>
          <h2 className={`mb-1 text-[14px] font-extrabold ${INK}`}>Role-Based Access Control (RBAC) Matrix</h2>
          <p className={`mb-3 text-[11.5px] ${MUTED}`}>
            You are signed in as <b>{user?.full_name || 'Admin'}</b> ({isOwnerUser(user) ? 'Owner' : user?.role || 'admin'}).
            Support staff never see cost, profit, wallet or payment numbers.
          </p>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full text-left text-[11px] sm:min-w-[420px] sm:text-[12px]">
              <thead><tr className={`border-b border-[#e2e8f0] text-[10.5px] uppercase tracking-wide ${MUTED}`}>
                <th className="w-[52%] py-2 pr-2">Permission / Capability</th><th className="py-2 pr-3 text-center">Owner</th>
                <th className="py-2 pr-3 text-center">Admin</th><th className="py-2 text-center">Support</th>
              </tr></thead>
              <tbody>
                {matrix.map(([cap, o, a, sup]) => (
                  <tr key={cap} className="border-b border-[#f1f5f9]">
                    <td className="py-2.5 pr-3 font-semibold">{cap}</td>
                    {[o, a, sup].map((v, i) => (
                      <td key={i} className="py-2.5 pr-3 text-center">
                        {v === '✓' ? <span className="inline-grid h-5 w-5 place-items-center rounded bg-[#dcfce7] text-[#15803d]"><Check size={13} /></span>
                          : v === '—' ? <span className={MUTED}>—</span>
                          : <span className="text-[11px] font-bold text-[#475569]">{v}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={`mt-3 flex items-start gap-1.5 text-[11.5px] leading-relaxed ${MUTED}`}>
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#059669]" />
            Roles are fixed in the system — custom roles cannot be created, and only the owner can
            change admin access.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/admin/support" className="rounded-lg bg-white px-3.5 py-2 text-[12px] font-bold text-[#334155] ring-1 ring-[#cbd5e1]">+ Manage Support / Admin Access</Link>
            <button onClick={() => goto('logs')} className={`w-full rounded-lg px-3.5 py-2 text-[12px] font-bold sm:ml-auto sm:w-auto ${GREEN}`}>View Audit Logs</button>
          </div>
        </section>

        <section id="settings-gateways" className={`${CARD} min-w-0 max-w-full scroll-mt-20 p-3 sm:p-4 ${tab === 'roles' ? 'hidden xl:block' : ''}`}>
          <h2 className={`mb-3 text-[14px] font-extrabold ${INK}`}>Payment Channels &amp; Limits</h2>
          <div className="space-y-2.5">
            {gateways.map(g => (
              <div key={g.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#e2e8f0] p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#f0fdf4] text-[#059669]">
                  {g.name === 'Cash on Delivery' ? <Landmark size={17} /> : g.name === 'Customer Cashback' ? <CircleDollarSign size={17} /> : <Building2 size={17} />}
                </span>
                <div className="min-w-[130px] flex-1">
                  <p className="text-[12.5px] font-extrabold">{g.name}</p>
                  <p className={`break-words text-[11.5px] ${MUTED}`}>{g.note}</p>
                </div>
                <Pill tone={g.active ? 'green' : 'red'}>{g.active ? 'Active' : 'Off'}</Pill>
                {g.name !== 'Customer Cashback' && (
                  <button onClick={() => goto('system')} className="w-full shrink-0 rounded-lg bg-[#eef4f3] px-2.5 py-2 text-[11.5px] font-bold text-[#0b3436] ring-1 ring-[#cbd5e1] sm:w-auto sm:bg-white sm:py-1.5 sm:text-[11px] sm:text-[#334155]">
                    {g.name === 'Cash on Delivery' ? 'Edit Rules' : 'Configure'}
                  </button>)}
              </div>
            ))}
          </div>
          <p className={`mt-3 text-[11.5px] leading-relaxed ${MUTED}`}>
            Customer advance is bKash only — the buyer sends it with the order code
            as Reference and a matching SMS auto-verifies it. Rocket is kept for
            publisher payout / wallet withdrawal. No PIN or OTP is ever asked for.
            Nagad and bank transfer are not used.
          </p>

          <p className={`mt-3 border-t border-[#f1f5f9] pt-3 text-[11.5px] font-semibold leading-relaxed ${MUTED}`}>
            Delivery {money(settings?.delivery_dhaka ?? 60)} Dhaka · {money(settings?.delivery_outside ?? 120)} outside
            {' '}· Min withdrawal {money(settings?.min_withdrawal ?? 500)} · Return period {settings?.return_period_days ?? '—'} days
            {' '}· Referral bonus {money(settings?.referral_bonus ?? 0)} — edit in System Configurations.
          </p>
        </section>
      </div>

      {tab === 'system' && (
        <section id="settings-system" className={`${CARD} mt-4 min-w-0 max-w-full scroll-mt-20 p-3 sm:p-4`}>
          <h2 className={`mb-3 text-[14px] font-extrabold ${INK}`}>System Configurations — payment numbers, contact &amp; disclosures</h2>
          <SettingsPage embedded />
        </section>
      )}

      <section id="settings-logs" className={`${CARD} mt-4 min-w-0 max-w-full scroll-mt-20 p-3 sm:p-4`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className={`text-[14px] font-extrabold ${INK}`}>Platform Audit Logs</h2>
          <button onClick={() => downloadCsv('ribhlife-audit-log.csv',
            [['Timestamp', 'Actor', 'Action', 'Resource', 'Detail'],
             ...shownLogs.map((l: any) => [l.created_at, l.admin_name, l.action, `${l.entity} ${l.entity_id || ''}`, detailText(l)])])}
            className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-[12px] font-bold text-[#334155] ring-1 ring-[#e2e8f0]">
            <Download size={14} /> Export Audit Trail (CSV)</button>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="flex w-full min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#cbd5e1] px-3 py-2 sm:w-auto sm:min-w-[220px] sm:max-w-xs">
            <Search size={14} className="shrink-0 text-[#94a3b8]" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by actor, action, resource"
              className="w-full min-w-0 bg-transparent text-[12.5px] outline-none" />
            {query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}
          </span>
          <Filters value={logFilter} onChange={setLogFilter} items={[
            ['all', 'All Logs'], ['security', 'Security'], ['financial', 'Financial'], ['user', 'User Ops']]} />
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] text-left text-[12px]">
            <thead><tr className={`border-b border-[#e2e8f0] text-[10.5px] uppercase tracking-wide ${MUTED}`}>
              <th className="py-2 pr-3">Timestamp</th><th className="py-2 pr-3">Actor / User</th>
              <th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Affected Resource</th>
              <th className="py-2 pr-3">Detail</th><th className="py-2">Status</th>
            </tr></thead>
            <tbody>
              {shownLogs.slice(0, 50).map((l: any) => (
                <tr key={l.id} className="border-b border-[#f1f5f9] align-top">
                  <td className="whitespace-nowrap py-2.5 pr-3">{fmtDT(l.created_at)}</td>
                  <td className="py-2.5 pr-3 font-bold">{l.admin_name}</td>
                  <td className="py-2.5 pr-3"><span className="rounded bg-[#f1f5f9] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#475569]">{l.action}</span></td>
                  <td className="py-2.5 pr-3 font-mono text-[11px]">{l.entity}{l.entity_id ? ` #${l.entity_id}` : ''}</td>
                  <td className={`max-w-[280px] py-2.5 pr-3 ${MUTED}`}>{detailText(l)}</td>
                  <td className="py-2.5"><Pill tone="green">Recorded</Pill></td>
                </tr>
              ))}
              {shownLogs.length === 0 && <tr><td colSpan={6} className={`py-10 text-center ${MUTED}`}>No audit entries match.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="space-y-3 md:hidden">
          {shownLogs.slice(0, 20).map((l: any) => (
            <div key={l.id} className="rounded-xl border border-[#e2e8f0] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 truncate text-[12.5px] font-extrabold">{l.admin_name}</p>
                <Pill tone="green">Recorded</Pill>
              </div>
              <p className="mt-0.5 break-all font-mono text-[11px] font-bold text-[#475569]">{l.action}</p>
              <p className={`text-[11.5px] ${MUTED}`}>{l.entity}{l.entity_id ? ` #${l.entity_id}` : ''} · {fmtDT(l.created_at)}</p>
              <p className={`mt-1 text-[11.5px] ${MUTED}`}>{detailText(l)}</p>
            </div>
          ))}
          {shownLogs.length === 0 && <p className={`py-8 text-center text-[12px] ${MUTED}`}>No audit entries match.</p>}
        </div>
      </section>

    </div>
  );
}
