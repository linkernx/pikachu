import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight, Download, Filter,
  Package, Phone, Printer, ScanBarcode, Search, ShieldCheck, SlidersHorizontal,
  Truck, X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/useFetch';
import { useLang } from '../../i18n';
import { Spinner } from '../../components/ui';
import { LoadError } from './ui';

/* Admin operations screens — references 16981-16984 (Huzaif 2026-12-20):
   31 User & Publisher Management, 32 Catalog Moderation, 33 Courier
   Dispatch, 34 Dispute & Refund Resolution. Layout follows the
   references; every number/row is real API data. Honesty swaps:
   no KYC/NID documents exist (none are collected), no tier/override
   system, courier names only when really assigned, dispute evidence
   photos only when attached, refund approval records the decision and
   messages the customer — money itself is sent manually bKash/Rocket. */

const CARD = 'rounded-xl border border-[#e2e8f0] bg-white';
const INK = 'text-[#0f172a]';
const MUTED = 'text-[#64748b]';
const GREEN = 'bg-[#059669] text-white hover:bg-[#047857]';
const INPUT = 'rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12.5px] outline-none focus:border-[#059669]';

const fmtDay = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime()) ? '—'
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
};
const firstImg = (images: any): string | null => {
  if (Array.isArray(images)) return images[0] || null;
  if (typeof images === 'string') {
    try { const a = JSON.parse(images); if (Array.isArray(a)) return a[0] || null; } catch { /* plain url */ }
    return images || null;
  }
  return null;
};
function csv(name: string, rows: any[][]) {
  const text = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function Pill({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'grey' | 'blue'; children: React.ReactNode }) {
  const cls = {
    green: 'bg-emerald-50 text-emerald-700', amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-600', grey: 'bg-slate-100 text-slate-600', blue: 'bg-sky-50 text-sky-700',
  }[tone];
  return <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold ${cls}`}>{children}</span>;
}
function Head({ crumb, title, sub, right }: any) {
  return (
    <div className="mb-4">
      <p className={`text-[11.5px] font-semibold ${MUTED}`}>Admin <span className="mx-1">›</span> <span className="text-[#059669]">{crumb}</span></p>
      <div className="mt-1 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className={`text-[20px] font-extrabold leading-tight sm:text-[22px] ${INK}`}>{title}</h1>
          <p className={`mt-0.5 text-[12.5px] ${MUTED}`}>{sub}</p>
        </div>
        {right}
      </div>
    </div>
  );
}
function MobileBar({ title }: { title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2 lg:hidden">
      <Link to="/admin" aria-label="Back" className="rounded-lg p-1 text-slate-600"><ArrowLeft size={19} /></Link>
      <h1 className={`flex-1 text-center text-[15px] font-extrabold ${INK}`}>{title}</h1>
      <span className="w-[27px]" />
    </div>
  );
}
function Tabs({ tabs, value, onChange }: { tabs: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="mb-3 flex gap-1 overflow-x-auto border-b border-[#e2e8f0] pb-px [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)}
          className={`whitespace-nowrap px-3 py-2 text-[12.5px] font-bold ${value === v ? 'border-b-2 border-[#059669] text-[#059669]' : 'text-slate-500 hover:text-slate-800'}`}>{l}</button>
      ))}
    </div>
  );
}
function Pager({ page, pages, setPage }: any) {
  if (pages < 2) return null;
  return (
    <div className="mt-3 flex items-center justify-center gap-1 text-[12px] font-bold text-slate-500">
      <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-md border border-[#e2e8f0] bg-white p-1.5 disabled:opacity-40"><ChevronLeft size={14} /></button>
      {Array.from({ length: Math.min(pages, 5) }, (_, i) => i + 1).map(p => (
        <button key={p} onClick={() => setPage(p)} className={`min-w-[28px] rounded-md px-2 py-1.5 ${p === page ? 'bg-emerald-50 text-[#059669]' : 'hover:bg-slate-50'}`}>{p}</button>
      ))}
      {pages > 5 && <span className="px-1">… {pages}</span>}
      <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-md border border-[#e2e8f0] bg-white p-1.5 disabled:opacity-40"><ChevronRight size={14} /></button>
    </div>
  );
}
const PAGE = 8;

/* ================= 31. User & Publisher Management (16981) ================= */
export function AdminUsers() {
  const { fmt } = useLang();
  const { data: customers, error: cErr, loading: cLoad, reload: cReload } = useFetch<any[]>('/api/admin/customers');
  const { data: res, error: rErr, loading: rLoad, reload: rReload } = useFetch<any>('/api/admin/reseller');
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<any | null>(null);
  const [addMode, setAddMode] = useState(false);
  const [statusF, setStatusF] = useState('');
  const [sort, setSort] = useState('new');
  const [msg, setMsg] = useState('');
  const [page, setPage] = useState(1);

  const resellers = res?.resellers || [];
  const joins = res?.pending_joins || [];
  const pendingApps = res?.pending_applications || resellers.filter((x: any) => x.status === 'pending');
  const rows = useMemo(() => {
    const r = resellers.map((x: any) => ({
      key: 'r' + x.user_id, id: x.code || ('RL-' + x.user_id), userId: x.user_id, name: x.full_name,
      role: 'Publisher', joined: x.created_at, status: x.status === 'suspended' ? 'Suspended' : x.status === 'pending' ? 'Pending' : x.status === 'rejected' ? 'Rejected' : 'Active',
      money: x.earnings?.payable ?? 0, moneyLabel: 'Payable', email: x.email, phone: x.mobile,
      store: x.store_name || x.shop_name || '', raw: x,
    }));
    const resellerIds = new Set(resellers.map((x: any) => x.user_id));
    const c = (customers || []).filter((x: any) => !resellerIds.has(x.id)).map((x: any) => ({
      key: 'c' + x.id, id: 'C-' + x.id, userId: x.id, name: x.full_name, role: 'Customer',
      joined: x.created_at, status: x.email_verified ? 'Verified' : 'Unverified',
      money: x.wallet?.available ?? 0, moneyLabel: 'Wallet', email: x.email, phone: x.mobile,
      store: '', raw: x,
    }));
    let all = [...r, ...c];
    if (tab === 'resellers') all = all.filter(x => x.role === 'Publisher');
    if (tab === 'customers') all = all.filter(x => x.role === 'Customer');
    if (tab === 'suspended') all = all.filter(x => x.status === 'Suspended');
    if (statusF) all = all.filter(x => x.status === statusF);
    if (q) all = all.filter(x => `${x.id} ${x.name} ${x.email} ${x.phone || ''}`.toLowerCase().includes(q.toLowerCase()));
    all.sort((a, b) => sort === 'old' ? String(a.joined).localeCompare(String(b.joined))
      : sort === 'name' ? String(a.name).localeCompare(String(b.name))
      : String(b.joined).localeCompare(String(a.joined)));
    return all;
  }, [resellers, customers, tab, q, statusF, sort]);
  const totalUsers = resellers.length
    + (customers || []).filter((x: any) => !resellers.some((r: any) => r.user_id === x.id)).length;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice((page - 1) * PAGE, page * PAGE);

  const act = async (fn: () => Promise<any>, ok: string) => {
    try { await fn(); setMsg(ok); rReload(); cReload(); }
    catch (e: any) { setMsg(e?.message || 'Failed'); }
  };
  const joinDecision = (j: any, decision: string) => act(
    () => api.post('/api/admin/reseller/joins/decision', { user_id: j.user_id, shop_id: j.shop_id, decision }),
    `${j.full_name} — ${j.shop_name}: ${decision}`);
  const appDecision = (r: any, decision: string) => act(
    () => api.post(`/api/admin/reseller/applications/${r.user_id}/decision`, { decision }),
    `${r.full_name}: publisher ${decision}`);
  const suspend = (row: any) => act(
    () => api.post(`/api/admin/reseller/publishers/${row.userId}/status`, { status: row.status === 'Suspended' ? 'active' : 'suspended' }),
    `${row.name}: ${row.status === 'Suspended' ? 'reactivated' : 'suspended'}`);

  if ((cLoad && !customers) || (rLoad && !res)) return <Spinner />;
  if ((cErr && !customers) || (rErr && !res)) return <LoadError error={cErr || rErr} onRetry={() => { cReload(); rReload(); }} />;

  const firstJoin = joins[0];
  const detail = addMode ? (
    <aside className={`${CARD} h-fit p-4 lg:sticky lg:top-20`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className={`text-[13px] font-extrabold ${INK}`}>Add User</p>
          <p className={`text-[12px] ${MUTED}`}>Customers and publishers join by registering — there is no admin create-user form.</p>
        </div>
        <button onClick={() => setAddMode(false)} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-50"><X size={16} /></button>
      </div>
      <button onClick={() => { navigator.clipboard?.writeText(window.location.origin + '/register'); setMsg('Registration link copied — share it to invite a user.'); }}
        className={`mt-4 w-full rounded-lg px-4 py-2.5 text-[12.5px] font-bold ${GREEN}`}>Copy Registration Link</button>
      <p className={`mt-3 text-[11.5px] leading-relaxed ${MUTED}`}>After registering, a publisher applies to join a shop and appears under Pending Approval for your decision.</p>
    </aside>
  ) : sel ? (
    <aside className={`${CARD} h-fit p-4 lg:sticky lg:top-20`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className={`text-[13px] font-extrabold ${INK}`}>{sel.role} Profile #{sel.id}</p>
          <p className={`truncate text-[12px] ${MUTED}`}>{sel.name}</p>
        </div>
        <button onClick={() => setSel(null)} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-50"><X size={16} /></button>
      </div>
      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-600">
        <ShieldCheck size={15} className="mb-1 text-[#059669]" />
        No KYC / NID documents are collected on RibhLife, so there is nothing to verify here.
        Status below is the real account status.
      </div>
      <dl className="mt-3 space-y-2 text-[12px]">
        {[['Joined', fmtDay(sel.joined)], ['Email', sel.email || '—'], ['Phone', sel.phone || '—'],
          ...(sel.store ? [['Store', sel.store]] : []),
          [sel.moneyLabel, fmt(sel.money)], ['Status', sel.status]].map(([k, v]: any) => (
          <div key={k} className="flex justify-between gap-3"><dt className={MUTED}>{k}</dt><dd className={`text-right font-bold ${INK}`}>{v}</dd></div>
        ))}
      </dl>
      {sel.role === 'Publisher' && sel.status === 'Pending' && (<>
        <button onClick={() => appDecision(sel.raw, 'approved')} className={`mt-4 w-full rounded-lg px-4 py-2.5 text-[12.5px] font-bold ${GREEN}`}>Approve Publisher</button>
        <button onClick={() => appDecision(sel.raw, 'rejected')} className="mt-2 w-full rounded-lg border border-red-200 px-4 py-2.5 text-[12.5px] font-bold text-red-600">Reject Publisher</button>
      </>)}
      {sel.role === 'Publisher' && ['Active', 'Suspended'].includes(sel.status) && (
        <button onClick={() => suspend(sel)} className={`mt-4 w-full rounded-lg px-4 py-2.5 text-[12.5px] font-bold ${sel.status === 'Suspended' ? GREEN : 'bg-red-50 text-red-600 hover:bg-red-100'}`}>
          {sel.status === 'Suspended' ? 'Reactivate Publisher' : 'Suspend Publisher'}
        </button>
      )}
      {sel.role === 'Customer' && (
        <Link to="/admin/customers" className={`mt-4 block rounded-lg px-4 py-2.5 text-center text-[12.5px] font-bold ${GREEN}`}>Wallet &amp; Password Tools</Link>
      )}
    </aside>
  ) : (
    <aside className={`${CARD} h-fit p-4 lg:sticky lg:top-20`}>
      <p className={`text-[13px] font-extrabold ${INK}`}>{firstJoin ? 'Pending Shop Join' : 'User Profile'}</p>
      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-600">
        <ShieldCheck size={15} className="mb-1 text-[#059669]" />
        No KYC / NID documents are collected on RibhLife, so there is nothing to verify here.
      </div>
      {firstJoin ? (
        <>
          <dl className="mt-3 space-y-2 text-[12px]">
            <div className="flex justify-between gap-3"><dt className={MUTED}>Publisher</dt><dd className={`text-right font-bold ${INK}`}>{firstJoin.full_name}</dd></div>
            <div className="flex justify-between gap-3"><dt className={MUTED}>Shop</dt><dd className={`text-right font-bold ${INK}`}>{firstJoin.shop_name}</dd></div>
            <div className="flex justify-between gap-3"><dt className={MUTED}>Status</dt><dd className="font-bold text-amber-600">Pending Review</dd></div>
          </dl>
          <button onClick={() => joinDecision(firstJoin, 'approved')} className={`mt-4 w-full rounded-lg px-4 py-2.5 text-[12.5px] font-bold ${GREEN}`}>Approve Join</button>
          <button onClick={() => joinDecision(firstJoin, 'rejected')} className="mt-2 w-full rounded-lg border border-red-200 px-4 py-2.5 text-[12.5px] font-bold text-red-600">Reject / Request Edit</button>
        </>
      ) : (
        <p className={`mt-3 text-[12px] leading-relaxed ${MUTED}`}>Select a user from the list to see the real account status, balance and actions here. No pending shop join requests.</p>
      )}
    </aside>
  );

  return (
    <div>
      <MobileBar title="User & Publisher Management" />
      <div className="hidden lg:block">
        <Head crumb="Users & Publishers" title="User & Publisher Management"
          sub="Manage platform users, approve publisher shop joins, and moderate status." />
      </div>
      <div className="relative mb-3 lg:hidden">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className={`${INPUT} w-full pl-9`} placeholder="Search name, ID, phone…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
      </div>
      <Tabs value={tab} onChange={v => { setTab(v); setPage(1); }} tabs={[
        ['all', `All (${totalUsers})`],
        ['resellers', `Publishers (${resellers.length})`],
        ['customers', `Customers (${(customers || []).length})`],
        ['pending', `Pending Approval (${pendingApps.length + joins.length})`],
        ['suspended', `Suspended (${resellers.filter((x: any) => x.status === 'suspended').length})`],
      ]} />
      {msg && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-bold text-emerald-700">{msg}</p>}
      <div className="mb-3 grid grid-cols-3 gap-2 lg:hidden">
        {[['Total Users', totalUsers], ['Pending Approval', pendingApps.length + joins.length], ['Publishers', resellers.length]].map(([l, v]: any) => (
          <div key={l} className={`${CARD} p-3`}><p className={`text-[10.5px] font-bold ${MUTED}`}>{l}</p><p className={`text-[17px] font-extrabold ${INK}`}>{v}</p></div>
        ))}
      </div>

      {tab === 'pending' ? (
        <div className="grid items-start gap-4 xl:grid-cols-[1fr_300px]"><div className="space-y-2">
          {pendingApps.map((r: any) => (
            <div key={'app-' + r.user_id} className={`${CARD} flex flex-wrap items-center gap-3 p-3.5`}>
              <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
                <p className={`text-[13px] font-extrabold ${INK}`}>{r.full_name}</p>
                <p className={`break-all text-[11.5px] ${MUTED}`}>Publisher আবেদন · {r.email || ''}{r.mobile ? ' · ' + r.mobile : ''}{r.bkash_number ? ' · bKash ' + r.bkash_number : ''}</p>
              </div>
              <Pill tone="amber">Pending Approval</Pill>
              <button onClick={() => appDecision(r, 'approved')} className={`rounded-lg px-4 py-2 text-[12px] font-bold ${GREEN}`}>Approve</button>
              <button onClick={() => appDecision(r, 'rejected')} className="rounded-lg border border-red-200 px-4 py-2 text-[12px] font-bold text-red-600">Reject</button>
            </div>
          ))}
          {joins.map((j: any) => (
            <div key={j.user_id + '-' + j.shop_id} className={`${CARD} flex flex-wrap items-center gap-3 p-3.5`}>
              <div className="min-w-0 flex-1">
                <p className={`text-[13px] font-extrabold ${INK}`}>{j.full_name}</p>
                <p className={`text-[11.5px] ${MUTED}`}>wants to join <b>{j.shop_name}</b></p>
              </div>
              <Pill tone="amber">Pending Review</Pill>
              <button onClick={() => joinDecision(j, 'approved')} className={`rounded-lg px-4 py-2 text-[12px] font-bold ${GREEN}`}>Approve</button>
              <button onClick={() => joinDecision(j, 'rejected')} className="rounded-lg border border-red-200 px-4 py-2 text-[12px] font-bold text-red-600">Reject</button>
            </div>
          ))}
          {pendingApps.length === 0 && joins.length === 0 && <p className={`${CARD} py-10 text-center text-[12.5px] ${MUTED}`}>No pending publisher applications or shop join requests.</p>}
        </div>{detail}</div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[1fr_300px]">
          <div className="min-w-0">
            <div className="mb-3 hidden flex-wrap items-center gap-2 lg:flex">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className={`${INPUT} w-full pl-9`} placeholder="Search" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
              </div>
              <select className={INPUT} value={statusF} onChange={e => { setStatusF(e.target.value); setPage(1); }} aria-label="Filter by status">
                <option value="">Status: All</option>
                {['Active', 'Pending', 'Rejected', 'Verified', 'Unverified', 'Suspended'].map(x => <option key={x} value={x}>{x}</option>)}
              </select>
              <select className={INPUT} value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort users">
                <option value="new">Sort: Newest</option>
                <option value="old">Sort: Oldest</option>
                <option value="name">Sort: Name</option>
              </select>
              <span className="ml-auto" />
              <button onClick={() => { setSel(null); setAddMode(true); }} className={`rounded-lg px-3.5 py-2 text-[12px] font-bold ${GREEN}`}>+ Add User</button>
              <button onClick={() => csv('ribhlife-users.csv', [['ID', 'Name', 'Role', 'Joined', 'Status', 'Email', 'Phone', 'Balance'],
                ...rows.map(r => [r.id, r.name, r.role, fmtDay(r.joined), r.status, r.email, r.phone || '', r.money])])}
                className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-slate-600">
                <Download size={14} /> Export CSV
              </button>
            </div>
            {/* desktop table */}
            <div className={`${CARD} hidden overflow-x-auto lg:block`}>
              <table className="w-full min-w-[680px] text-left text-[12.5px]">
                <thead><tr className={`border-b border-[#e2e8f0] text-[11px] uppercase tracking-wide ${MUTED}`}>
                  {['User ID & Name', 'Role', 'Join Date', 'Status', 'Sales / Wallet (৳)', 'Shop', 'Action'].map(h => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}
                </tr></thead>
                <tbody>
                  {view.map(r => (
                    <tr key={r.key} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                      <td className="px-4 py-3"><p className={`font-extrabold ${INK}`}>{r.id}</p><p className={MUTED}>{r.name}</p></td>
                      <td className="px-4 py-3 font-semibold text-slate-600">{r.role}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtDay(r.joined)}</td>
                      <td className="px-4 py-3"><Pill tone={r.status === 'Suspended' || r.status === 'Rejected' ? 'red' : r.status === 'Unverified' || r.status === 'Pending' ? 'amber' : 'green'}>{r.status}</Pill></td>
                      <td className={`px-4 py-3 font-bold ${INK}`}>{fmt(r.money)}<span className={`block text-[10.5px] font-semibold ${MUTED}`}>{r.moneyLabel}</span></td>
                      <td className="max-w-[130px] truncate px-4 py-3 text-slate-600">{r.store || '—'}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => { setAddMode(false); setSel(r); }} className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-bold text-slate-600 hover:border-[#059669] hover:text-[#059669]">
                          {r.status === 'Suspended' ? 'Reactivate' : 'Manage'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {view.length === 0 && <tr><td colSpan={7} className={`py-10 text-center ${MUTED}`}>No users match.</td></tr>}
                </tbody>
              </table>
            </div>
            {/* mobile cards */}
            <div className="space-y-2 lg:hidden">
              {view.map(r => (
                <button key={r.key} onClick={() => { setAddMode(false); setSel(r); }} className={`${CARD} block w-full p-3.5 text-left ${r.status === 'Suspended' ? 'border-red-200 bg-red-50/40' : ''}`}>
                  <span className="flex items-start justify-between gap-2">
                    <span className={`text-[13.5px] font-extrabold ${INK}`}>{r.name}</span>
                    <span className={`text-[11px] font-bold ${MUTED}`}>{r.id}</span>
                  </span>
                  <span className={`mt-0.5 block text-[11.5px] ${MUTED}`}>{r.role} · Joined {fmtDay(r.joined)}</span>
                  <span className={`block text-[11.5px] ${MUTED}`}>{r.moneyLabel}: {fmt(r.money)}</span>
                  <span className="mt-2 flex items-center justify-between">
                    <Pill tone={r.status === 'Suspended' || r.status === 'Rejected' ? 'red' : r.status === 'Unverified' || r.status === 'Pending' ? 'amber' : 'green'}>{r.status}</Pill>
                    <span className="rounded-lg border border-[#e2e8f0] px-3 py-1 text-[11px] font-bold text-slate-600">Manage</span>
                  </span>
                </button>
              ))}
              {view.length === 0 && <p className={`${CARD} py-10 text-center text-[12.5px] ${MUTED}`}>No users match.</p>}
            </div>
            <Pager page={page} pages={pages} setPage={setPage} />
          </div>
          {detail}
        </div>
      )}
    </div>
  );
}

/* ================= 32. Catalog Moderation (16982) ================= */
export function AdminCatalog() {
  const { fmt } = useLang();
  const { data: products, error, loading, reload } = useFetch<any[]>('/api/admin/products');
  const [tab, setTab] = useState('hidden');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [msg, setMsg] = useState('');
  const [page, setPage] = useState(1);
  const all = products || [];
  const commission = (p: any) => p.supplier_cost == null ? null : Math.max(0, Math.round((p.price - p.supplier_cost) * 0.6));
  const low = all.filter(p => p.status === 'active' && p.stock < 20);
  const hidden = all.filter(p => p.status === 'hidden' && p.product_type === 'direct' && !String(p.name_en||'').startsWith('Book request'));
  const archived = all.filter(p => p.status === 'archived');
  const cats = useMemo(() => [...new Set(all.map(p => p.cat_name).filter(Boolean))].sort(), [all]);
  const rows = all.filter(p =>
    (tab === 'active' ? p.status === 'active' : tab === 'low' ? (p.status === 'active' && p.stock < 20)
      : tab === 'hidden' ? p.status === 'hidden' : p.status === 'archived')
    && (!cat || p.cat_name === cat)
    && (!q || `${p.name_en} ${p.name_bn} ${p.cat_name || ''}`.toLowerCase().includes(q.toLowerCase())));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice((page - 1) * PAGE, page * PAGE);
  const withComm = all.filter(p => commission(p) != null);
  const avgComm = withComm.length ? Math.round(withComm.reduce((a, p) => a + (commission(p) || 0), 0) / withComm.length) : 0;

  const setStatus = async (p: any, status: string, label: string) => {
    if (status === 'archived' && !window.confirm(`Archive "${p.name_en}"? It will leave the storefront.`)) return;
    try { await api.put(`/api/admin/products/${p.id}`, { status }); setMsg(`${p.name_en}: ${label}`); reload(); }
    catch (e: any) { setMsg(e?.message || 'Failed'); }
  };
  const bulkPublish = async () => {
    if (!hidden.length || !window.confirm(`Publish all ${hidden.length} hidden product(s)?`)) return;
    try {
      for (const p of hidden.slice(0, 50)) await api.put(`/api/admin/products/${p.id}`, { status: 'active' });
      setMsg(`Published ${Math.min(hidden.length, 50)} hidden product(s).`); reload();
    } catch (e: any) { setMsg(e?.message || 'Failed'); }
  };

  if (loading && !products) return <Spinner />;
  if (error && !products) return <LoadError error={error} onRetry={reload} />;

  const actions = (p: any) => (
    <span className="flex flex-wrap gap-1.5 lg:flex-col lg:items-stretch">
      {p.status !== 'active' && <button onClick={() => setStatus(p, 'active', 'published')} className={`rounded-md px-3 py-1.5 text-[11.5px] font-bold ${GREEN}`}>Approve</button>}
      {p.status === 'active' && <button onClick={() => setStatus(p, 'hidden', 'held (hidden)')} className="rounded-md border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-bold text-slate-600">Hold</button>}
      {p.status !== 'archived' && <button onClick={() => setStatus(p, 'archived', 'archived')} className="rounded-md border border-red-200 px-3 py-1.5 text-[11.5px] font-bold text-red-600">Reject</button>}
    </span>
  );
  const thumb = (p: any) => {
    const img = firstImg(p.images);
    return img
      ? <img src={img} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-slate-50 object-contain" loading="lazy" />
      : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-300"><Package size={20} /></span>;
  };

  return (
    <div>
      <MobileBar title="Catalog Moderation" />
      <div className="hidden lg:block">
        <Head crumb="Inventory & Catalog Moderation" title="Catalog Moderation & Inventory Control"
          sub={`Pending Moderation (${hidden.length} Products) · Low Stock Alerts (${low.length}) · Wholesale & Commission Rules`}
          right={<button onClick={bulkPublish} disabled={!hidden.length} title="Publish all hidden/held products" className={`rounded-lg px-4 py-2.5 text-[12.5px] font-bold disabled:opacity-40 ${GREEN}`}>Bulk Publish Approved ({hidden.length})</button>} />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className={`${INPUT} w-full pl-9`} placeholder="Search products" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
        </div>
        <select className={INPUT} value={cat} onChange={e => { setCat(e.target.value); setPage(1); }}>
          <option value="">Category</option>
          {cats.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span className={`pb-2 text-[12px] font-bold ${MUTED}`}>Status:</span>
        <div className="min-w-0 flex-1">
          <Tabs value={tab} onChange={v => { setTab(v); setPage(1); }} tabs={[
            ['hidden', `Pending Approval (${hidden.length})`],
            ['active', `Active Catalog (${all.filter(p => p.status === 'active').length})`],
            ['low', `Low Stock (${low.length})`],
            ['archived', `Flagged / Archived (${archived.length})`],
          ]} />
        </div>
      </div>
      {msg && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-bold text-emerald-700">{msg}</p>}
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ['Pending Approval Queue', `${hidden.length} Products`, 'Hidden / held, not visible to customers', 'bg-emerald-50/60'],
          ['Low Stock Warning', String(low.length), 'Items < 20 units', 'bg-red-50/60'],
          ['Average Publisher Commission', `${fmt(avgComm)} / product`, '60% of net profit', 'bg-white'],
          ['Active Catalog', String(all.filter(p => p.status === 'active').length), `${archived.length} archived`, 'bg-white'],
        ].map(([l, v, s, bg]: any) => (
          <div key={l} className={`${CARD} ${bg} p-4`}>
            <p className={`text-[11px] font-bold ${MUTED}`}>{l}</p>
            <p className={`mt-1 text-[18px] font-extrabold ${INK}`}>{v}</p>
            <p className={`text-[11px] ${MUTED}`}>{s}</p>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_280px]">
        <div className="min-w-0">
          <div className={`${CARD} hidden overflow-x-auto lg:block`}>
            <div className="flex items-center justify-between px-4 pt-3.5">
              <h2 className={`text-[13px] font-extrabold ${INK}`}>Moderate Products</h2>
              <Pill tone="grey">{rows.length} in this view</Pill>
            </div>
            <table className="w-full min-w-[760px] text-left text-[12.5px]">
              <thead><tr className={`border-b border-[#e2e8f0] text-[11px] uppercase tracking-wide ${MUTED}`}>
                {['Product Details', 'Category', 'Wholesale Price', 'MRP (৳)', 'Publisher Comm.', 'Stock Status', 'Actions'].map(h => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}
              </tr></thead>
              <tbody>
                {view.map(p => (
                  <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                    <td className="px-4 py-3"><span className="flex items-center gap-3">{thumb(p)}<span className="min-w-0"><span className={`block max-w-[220px] truncate font-bold ${INK}`}>{p.name_en}</span><span className={`block text-[11px] ${MUTED}`}>Seller: {p.merchant || 'RibhLife'} · #{p.id} · sold {p.sold || 0}</span></span></span></td>
                    <td className="px-4 py-3 text-slate-600">{p.cat_name || '—'}</td>
                    <td className="px-4 py-3 font-semibold text-slate-600">{p.supplier_cost == null ? '—' : fmt(p.supplier_cost)}</td>
                    <td className={`px-4 py-3 font-bold ${INK}`}>{fmt(p.price)}</td>
                    <td className="px-4 py-3">{commission(p) == null ? <span className={MUTED}>no cost set</span> : <Pill tone="green">{fmt(commission(p))}</Pill>}</td>
                    <td className="px-4 py-3"><span className={`font-bold ${INK}`}>{p.stock} pcs</span>{p.status === 'hidden' ? <span className="block"><Pill tone="amber">Pending Review</Pill></span> : p.stock < 20 && <span className="block"><Pill tone="red">Low Stock</Pill></span>}</td>
                    <td className="px-4 py-3">{actions(p)}</td>
                  </tr>
                ))}
                {view.length === 0 && <tr><td colSpan={7} className={`py-10 text-center ${MUTED}`}>No products in this view.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 lg:hidden">
            {view.map(p => (
              <div key={p.id} className={`${CARD} p-3.5`}>
                <div className="flex gap-3">
                  {thumb(p)}
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[13.5px] font-extrabold ${INK}`}>{p.name_en}</p>
                    <p className={`text-[11.5px] ${MUTED}`}>{p.cat_name || '—'} · Wholesale: {p.supplier_cost == null ? '—' : fmt(p.supplier_cost)} · MRP: {fmt(p.price)}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px]">
                      {commission(p) != null && <Pill tone="green">Commission: {fmt(commission(p))}</Pill>}
                      <span className={p.stock < 20 ? 'font-bold text-red-600' : MUTED}>{p.stock < 20 ? `Low Stock: ${p.stock} pcs` : `Stock: ${p.stock} pcs`}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-3">{actions(p)}</div>
              </div>
            ))}
            {view.length === 0 && <p className={`${CARD} py-10 text-center text-[12.5px] ${MUTED}`}>No products in this view.</p>}
          </div>
          <Pager page={page} pages={pages} setPage={setPage} />
        </div>
        <aside className={`${CARD} h-fit p-4`}>
          <h2 className={`text-[13px] font-extrabold ${INK}`}>Commission Cap &amp; Price Moderation Rules</h2>
          <ul className="mt-3 space-y-3 text-[12px] leading-relaxed text-slate-600">
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[#059669]" /><span><b className={INK}>Wholesale vs MRP Validation</b><br />Commission is 60% of (MRP − wholesale). Products without a wholesale cost earn no commission until cost is set.</span></li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-[#059669]" /><span><b className={INK}>Buy price stays admin-only</b><br />Wholesale cost is never shown to customers or publishers.</span></li>
            <li className="flex gap-2"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-500" /><span><b className={INK}>Hold / Reject</b><br />Hold hides a product from the storefront. Reject archives it. Both can be undone with Approve.</span></li>
          </ul>
          <Link to="/admin/products" className={`mt-4 block rounded-lg px-4 py-2.5 text-center text-[12.5px] font-bold ${GREEN}`}>Full Product Editor</Link>
        </aside>
      </div>
    </div>
  );
}

/* ================= 33. Courier Dispatch (16983) ================= */
const COURIERS = ['Pathao', 'Steadfast', 'RedX', 'Paperfly'];
export function AdminCourier() {
  const { fmt } = useLang();
  const { data: res, error, loading, reload } = useFetch<any>('/api/admin/reseller');
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [courierFilter, setCourierFilter] = useState('');
  const [dateF, setDateF] = useState('');
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [assignTo, setAssignTo] = useState('Pathao');
  const [msg, setMsg] = useState('');
  const [page, setPage] = useState(1);
  const orders = res?.orders || [];

  const bucket = (o: any) =>
    ['new', 'call_confirmed'].includes(o.status) && o.call_status !== 'confirmed' ? 'pending'
    : o.status === 'call_confirmed' ? 'dispatch'
    : ['system_confirmed', 'supplier_ordered'].includes(o.status) ? 'dispatch'
    : o.status === 'shipped' ? 'transit'
    : o.status === 'delivered' ? 'delivered' : 'exception';
  const counts = {
    all: orders.length,
    pending: orders.filter((o: any) => bucket(o) === 'pending').length,
    dispatch: orders.filter((o: any) => bucket(o) === 'dispatch').length,
    transit: orders.filter((o: any) => bucket(o) === 'transit').length,
    exception: orders.filter((o: any) => bucket(o) === 'exception').length,
  };
  const codPending = orders.filter((o: any) => o.status === 'shipped')
    .reduce((a: number, o: any) => a + Number(o.total || o.sell_price || 0), 0);
  const byCourier = COURIERS.map(c => ({
    name: c, n: orders.filter((o: any) => (o.courier_name || '').toLowerCase() === c.toLowerCase()).length,
  }));
  const rows = orders.filter((o: any) =>
    (tab === 'all' || bucket(o) === tab)
    && (!courierFilter || (o.courier_name || '').toLowerCase() === courierFilter.toLowerCase())
    && (!dateF || String(o.created_at || '').slice(0, 10) === dateF)
    && (!q || `${o.code} ${o.customer_name || ''} ${o.tracking_code || ''} ${o.reseller_name || ''} ${o.customer_area || ''}`.toLowerCase().includes(q.toLowerCase())));
  const assigned = orders.filter((o: any) => o.courier_name).length;
  const area = (o: any) => o.customer_area === 'dhaka' ? 'Dhaka' : o.customer_area ? 'Outside Dhaka' : '';
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice((page - 1) * PAGE, page * PAGE);
  const selected = orders.filter((o: any) => checked[o.id]);

  const assign = async (list: any[], courier: string) => {
    const ready = list.filter(o => o.call_status === 'confirmed');
    const blocked = list.length - ready.length;
    if (!ready.length) { setMsg('আগে publisher-এর কল confirm লাগবে — no selected order is call-confirmed yet.'); return; }
    try {
      for (const o of ready) await api.post(`/api/admin/reseller/orders/${o.id}/tracking`, { courier_name: courier, tracking_code: o.tracking_code || '' });
      setMsg(`${ready.length} order(s) assigned to ${courier}.${blocked ? ` ${blocked} skipped (call not confirmed).` : ''}`);
      setChecked({}); reload();
    } catch (e: any) { setMsg(e?.message || 'Failed'); }
  };
  const statusPill = (o: any) => {
    const b = bucket(o);
    return b === 'transit' ? <Pill tone="blue">In Transit</Pill>
      : b === 'delivered' ? <Pill tone="green">Delivered</Pill>
      : b === 'dispatch' ? <Pill tone="amber">Pending Dispatch</Pill>
      : b === 'exception' ? <Pill tone="red">{o.status}</Pill>
      : <Pill tone="grey">{o.call_status === 'confirmed' ? 'Call Confirmed' : 'Awaiting Call'}</Pill>;
  };

  if (loading && !res) return <Spinner />;
  if (error && !res) return <LoadError error={error} onRetry={reload} />;

  return (
    <div>
      <MobileBar title="Courier Dispatch" />
      <div className="hidden lg:block">
        <Head crumb="Dispatch Management" title="Courier Dispatch & Manifest Management"
          sub="Publisher orders only — courier is assigned after the publisher's confirmation call." />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-5">
        {[
          ['Total Pending Dispatch', `${counts.dispatch} Orders`, `${counts.pending} awaiting publisher call`, ''],
          ['Assigned to Courier', assigned.toLocaleString('en-IN'), 'Real courier assignments', ''],
          ['In-Transit / OTW', String(counts.transit), 'Shipped orders', ''],
          ['Delivery Exceptions', String(counts.exception), 'Returned / cancelled', 'text-red-600'],
          ['COD Pending Settlement', fmt(codPending), 'Shipped, not yet delivered', ''],
        ].map(([l, v, sub, cls]: any) => (
          <div key={l} className={`${CARD} p-4`}>
            <p className={`text-[11px] font-bold ${MUTED}`}>{l}</p>
            <p className={`mt-1 text-[18px] font-extrabold ${cls || INK}`}>{v}</p>
            <p className={`text-[11px] ${MUTED}`}>{sub}</p>
          </div>
        ))}
      </div>
      <div className="lg:hidden">
        <Tabs value={tab} onChange={v => { setTab(v); setPage(1); }} tabs={[
          ['all', `All (${counts.all})`], ['pending', `Pending (${counts.pending})`],
          ['dispatch', `Dispatch (${counts.dispatch})`], ['transit', `In Transit (${counts.transit})`],
          ['exception', `Exceptions (${counts.exception})`],
        ]} />
      </div>
      {msg && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-bold text-emerald-700">{msg}</p>}
      <div className={`${CARD} mb-4 flex flex-wrap items-center gap-2 p-3`}>
        <span className={`text-[11px] font-extrabold uppercase tracking-wide ${MUTED}`}>Bulk actions</span>
        <select className={INPUT} value={assignTo} onChange={e => setAssignTo(e.target.value)}>
          {COURIERS.map(c => <option key={c}>{c}</option>)}
        </select>
        <button disabled={!selected.length} onClick={() => assign(selected, assignTo)}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold disabled:opacity-40 ${GREEN}`}>
          <Truck size={14} /> Assign Selected ({selected.length}) to Courier
        </button>
        <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] px-3 py-2 text-[12px] font-bold text-slate-600">
          <Printer size={14} /> Print Shipping Labels
        </button>
        <button onClick={() => csv('ribhlife-manifest.csv', [['Order', 'Customer', 'Area', 'Courier', 'Tracking', 'COD', 'Status'],
          ...rows.map((o: any) => [o.code, o.customer_name || '', area(o), o.courier_name || '', o.tracking_code || '', o.total || o.sell_price || '', o.status])])}
          className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] px-3 py-2 text-[12px] font-bold text-slate-600">
          <ScanBarcode size={14} /> Generate Manifest
        </button>
        <span className="ml-auto flex flex-wrap gap-2">
          <select className={INPUT} value={courierFilter} onChange={e => { setCourierFilter(e.target.value); setPage(1); }}>
            <option value="">Courier: All</option>
            {COURIERS.map(c => <option key={c}>{c}</option>)}
          </select>
          <input type="date" className={INPUT} value={dateF} onChange={e => { setDateF(e.target.value); setPage(1); }} aria-label="Filter by date" />
          <span className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input id="courier-search" className={`${INPUT} w-[170px] pl-9`} placeholder="Search" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
          </span>
        </span>
      </div>
      <div className={`${CARD} mb-4 p-4`}>
        <h2 className={`text-[13px] font-extrabold ${INK}`}>Courier Allocation Panel</h2>
        <p className={`text-[11.5px] ${MUTED}`}>Real assigned counts. Quick-assign applies to the checked orders above.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {byCourier.slice(0, 3).map(c => (
            <button key={c.name} onClick={() => assign(selected, c.name)}
              className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] px-3.5 py-2.5 text-left hover:border-[#059669]">
              <Truck size={17} className="text-[#059669]" />
              <span><span className={`block text-[12.5px] font-extrabold ${INK}`}>{c.name} Courier</span>
              <span className={`block text-[11px] ${MUTED}`}>{c.n} orders</span></span>
            </button>
          ))}
        </div>
      </div>
      <button onClick={() => document.getElementById('courier-search')?.focus()}
        className={`mb-3 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-[13px] font-bold lg:hidden ${GREEN}`}>
        <ScanBarcode size={16} /> Search AWB / Order Code
      </button>
      <h2 className={`mb-2 text-[13px] font-extrabold ${INK}`}>Courier Dispatch Queue</h2>
      <div className={`${CARD} hidden overflow-x-auto lg:block`}>
        <table className="w-full min-w-[820px] text-left text-[12.5px]">
          <thead><tr className={`border-b border-[#e2e8f0] text-[11px] uppercase tracking-wide ${MUTED}`}>
            <th className="px-4 py-3" />{['Order ID & Date', 'Publisher & Customer', 'Destination / Area', 'Courier Partner', 'AWB / Tracking ID', 'COD Amount', 'Status', 'Action'].map(h => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}
          </tr></thead>
          <tbody>
            {view.map((o: any) => (
              <tr key={o.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                <td className="px-4 py-3"><input type="checkbox" checked={!!checked[o.id]} onChange={e => setChecked(s => ({ ...s, [o.id]: e.target.checked }))} className="h-4 w-4 accent-emerald-600" /></td>
                <td className="px-4 py-3"><p className={`font-extrabold ${INK}`}>#{o.code}</p><p className={MUTED}>{fmtDay(o.created_at)}</p></td>
                <td className="px-4 py-3 text-slate-600">Publisher: {o.reseller_code || o.reseller_name || '—'}<span className="block">{o.customer_name || ''}</span></td>
                <td className="max-w-[180px] px-4 py-3 text-slate-600"><span className="block truncate">{o.customer_address || '—'}</span><span className={`block text-[11px] ${MUTED}`}>{area(o)}</span></td>
                <td className="px-4 py-3 font-semibold text-slate-600">{o.courier_name || 'Not assigned'}</td>
                <td className="px-4 py-3 font-mono text-[11.5px] text-slate-600">{o.tracking_code || '—'}</td>
                <td className={`px-4 py-3 font-bold ${INK}`}>{fmt(o.total || o.sell_price || 0)}</td>
                <td className="px-4 py-3">{statusPill(o)}</td>
                <td className="px-4 py-3">
                  {['shipped', 'delivered'].includes(o.status) && o.tracking_code ? (
                    <button onClick={() => setMsg(`Order #${o.code}: ${o.courier_name || 'Courier'} tracking ${o.tracking_code} — status ${o.status}.`)}
                      className="whitespace-nowrap rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-bold text-slate-600">View Track</button>
                  ) : (
                    <button onClick={() => assign([o], assignTo)} disabled={o.call_status !== 'confirmed'}
                      title={o.call_status !== 'confirmed' ? 'Publisher call confirm first' : ''}
                      className="whitespace-nowrap rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-bold text-slate-600 disabled:opacity-40">
                      {o.courier_name ? 'Re-assign' : 'Assign Courier'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {view.length === 0 && <tr><td colSpan={9} className={`py-10 text-center ${MUTED}`}>No orders in this queue.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="space-y-2 lg:hidden">
        {view.map((o: any) => (
          <div key={o.id} className={`${CARD} p-3.5`}>
            <div className="flex items-start justify-between gap-2">
              <p className={`text-[13.5px] font-extrabold ${INK}`}>Order #{o.code}</p>
              <input type="checkbox" checked={!!checked[o.id]} onChange={e => setChecked(s => ({ ...s, [o.id]: e.target.checked }))} className="h-4 w-4 accent-emerald-600" />
            </div>
            <p className={`mt-0.5 text-[11.5px] ${MUTED}`}>Customer: {o.customer_name || '—'}{area(o) ? ` · ${area(o)}` : ''}</p>
            <p className={`text-[11.5px] ${MUTED}`}>Courier: {o.courier_name || 'Not assigned'}{o.tracking_code ? ` (${o.tracking_code})` : ''}</p>
            <p className={`text-[11.5px] ${MUTED}`}>COD: {fmt(o.total || o.sell_price || 0)}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              {statusPill(o)}
              <button onClick={() => assign([o], assignTo)} disabled={o.call_status !== 'confirmed'}
                className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-bold text-slate-600 disabled:opacity-40">
                {o.call_status !== 'confirmed' ? 'Call First' : o.courier_name ? 'Re-assign' : 'Assign Courier'}
              </button>
            </div>
          </div>
        ))}
        {view.length === 0 && <p className={`${CARD} py-10 text-center text-[12.5px] ${MUTED}`}>No orders in this queue.</p>}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className={`text-[11.5px] ${MUTED}`}>Showing {view.length} of {rows.length} orders</p>
        <Pager page={page} pages={pages} setPage={setPage} />
      </div>
    </div>
  );
}

/* ================= 34. Dispute & Refund Resolution (16984) ================= */
export function AdminDisputes() {
  const { fmt } = useLang();
  const { data: tickets, error, loading, reload } = useFetch<any[]>('/api/support-admin/tickets');
  const { data: res } = useFetch<any>('/api/admin/reseller');
  const [tab, setTab] = useState('all');
  const [selId, setSelId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [partial, setPartial] = useState('');
  const [msg, setMsg] = useState('');
  const all = (tickets || []).filter(t => t.category === 'return' || t.category === 'refund' || t.order_id);
  const open = all.filter(t => !['resolved', 'closed'].includes(t.status));
  const approved = all.filter(t => t.status === 'resolved');
  const rejected = all.filter(t => t.status === 'closed');
  const rows = tab === 'pending' ? open : tab === 'approved' ? approved : tab === 'rejected' ? rejected : all;
  const orderOf = (t: any) => t.order_code
    ? (res?.orders || []).find((o: any) => o.code === t.order_code) : null;
  const sel = rows.find(t => t.id === selId) || rows[0] || null;
  const { data: detail, reload: reloadDetail } = useFetch<any>(sel ? `/api/support-admin/tickets/${sel.id}` : null, [sel?.id]);
  const messages = detail?.messages || [];
  const clawback = sel?.order_code
    ? (res?.orders || []).find((o: any) => o.code === sel.order_code)
    : null;

  const decide = async (kind: 'full' | 'partial' | 'reject') => {
    if (!sel) return;
    const amount = kind === 'partial' ? Number(partial) : null;
    if (kind === 'partial' && (!amount || amount <= 0)) { setMsg('Enter the partial refund amount first.'); return; }
    if (['resolved','closed'].includes(sel.status)) { setMsg('Case already closed.'); return; }
    const claimCap = Number(clawback?.total || sel.order_total || 0);
    if (kind === 'partial' && claimCap > 0 && amount > claimCap) { setMsg(`Partial refund cannot exceed order total ৳${claimCap}.`); return; }
    const body = kind === 'reject'
      ? `আপনার refund request (${sel.code}) যাচাই করে বন্ধ করা হয়েছে। আরও তথ্য লাগলে এই ticket-এ reply করুন।`
      : `আপনার refund অনুমোদিত হয়েছে${amount ? ` — ৳${amount}` : ''}। টাকা bKash/Rocket-এ পাঠানো হবে।`;
    try {
      await api.post(`/api/support-admin/tickets/${sel.id}/reply`, { body });
      if (note) await api.post(`/api/support-admin/tickets/${sel.id}/reply`, { body: `Admin decision (${kind}): ${note}`, is_internal: true });
      await api.post(`/api/support-admin/tickets/${sel.id}/update`, { status: kind === 'reject' ? 'closed' : 'resolved' });
      setMsg(kind === 'reject' ? `${sel.code} rejected & closed. Customer notified.`
        : `${sel.code} refund approved & resolved. Send the money manually via bKash/Rocket — customer notified.`);
      setNote(''); setPartial(''); reload(); reloadDetail();
    } catch (e: any) { setMsg(e?.message || 'Failed'); }
  };
  const pill = (t: any) => ['resolved', 'closed'].includes(t.status)
    ? <Pill tone="green">{t.status === 'resolved' ? 'Resolved' : 'Closed'}</Pill>
    : <Pill tone="amber">Pending Review</Pill>;

  if (loading && !tickets) return <Spinner />;
  if (error && !tickets) return <LoadError error={error} onRetry={reload} />;

  return (
    <div>
      <MobileBar title="Dispute Resolution" />
      <div className="hidden lg:block">
        <Head crumb="Disputes & Refunds" title="Dispute & Refund Resolution"
          sub="Return/refund cases from real support tickets. Approval messages the customer; money is sent manually via bKash/Rocket."
          right={<button onClick={() => csv('ribhlife-dispute-log.csv', [['Case', 'Order', 'Customer', 'Subject', 'Status', 'Date'],
            ...all.map(t => [t.code, t.order_code || '', t.customer_name, t.subject, t.status, fmtDay(t.created_at)])])}
            className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-bold text-slate-600">
            <Download size={14} /> Download Dispute Log</button>} />
      </div>
      <Tabs value={tab} onChange={v => { setTab(v); setSelId(null); }} tabs={[
        ['all', `All Disputes (${all.length})`], ['pending', `Pending Review (${open.length})`],
        ['approved', `Refund Approved (${approved.length})`], ['rejected', `Rejected (${rejected.length})`],
      ]} />
      {msg && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[12px] font-bold text-emerald-700">{msg}</p>}

      {sel ? (
        <div className={`${CARD} mb-4 p-4`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`text-[14px] font-extrabold ${INK}`}>Case #{sel.code} · Return &amp; Refund Request</h2>
            {pill(sel)}
            <span className={`ml-auto text-[11.5px] ${MUTED}`}>Priority: <b className="capitalize">{sel.priority || 'normal'}</b> · Raised: {fmtDay(sel.created_at)}</span>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="space-y-3 text-[12.5px]">
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>Disputed Item / Issue</p>
                <p className={`mt-0.5 font-bold ${INK}`}>{sel.subject}</p>
                <p className={MUTED}>{sel.order_code ? `Order #${sel.order_code} · ${sel.order_status || ''}` : 'No linked order'}</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Customer</p><p className={`font-bold ${INK}`}>{sel.customer_name}</p><p className={`text-[11px] ${MUTED}`}>{sel.customer_mobile || sel.customer_email || ''}</p></div>
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Publisher</p><p className={`font-bold ${INK}`}>{clawback?.reseller_name || '—'}</p><p className={`text-[11px] ${MUTED}`}>{clawback?.reseller_code || ''}</p></div>
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Seller</p><p className={`font-bold ${INK}`}>{clawback?.shop_name || 'RibhLife'}</p></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Disputed Amount</p><p className={`text-[16px] font-extrabold ${INK}`}>{clawback ? fmt(clawback.total || clawback.sell_price || 0) : '—'}</p></div>
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Commission to Clawback</p>
                  <p className={`text-[16px] font-extrabold ${INK}`}>{clawback ? fmt(clawback.commission || 0) : '—'}</p>
                  {clawback && <p className="text-[11px] font-bold text-amber-600">{clawback.commission_status || ''}</p>}</div>
              </div>
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>Customer / Publisher Notes</p>
                <div className="mt-1 max-h-44 space-y-1.5 overflow-y-auto">
                  {messages.map((m: any) => (
                    <p key={m.id} className={`rounded-lg px-3 py-2 text-[12px] leading-relaxed ${m.is_internal ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-700'}`}>
                      <b>{m.is_internal ? 'Internal note' : m.sender_role}:</b> {m.body}
                    </p>
                  ))}
                  {messages.length === 0 && <p className={MUTED}>No messages yet.</p>}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wide ${MUTED}`}>Evidence Gallery</p>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {['Customer Photo', 'Customer Photo', 'Seller QC Slip'].map((label, i) => (
                    <div key={i}>
                      <div className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed border-[#e2e8f0] bg-slate-50 px-2 text-center text-[10.5px] font-semibold text-slate-400">
                        No photo attached
                      </div>
                      <p className={`mt-1 text-[10.5px] font-semibold ${MUTED}`}>{label} — none</p>
                    </div>
                  ))}
                </div>
                <p className={`mt-1 text-[11px] ${MUTED}`}>Tickets do not carry evidence photos yet — ask the customer to describe, or check the order in Orders.</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-[12px]">
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Total Claim</p><p className={`font-extrabold ${INK}`}>{clawback ? fmt(clawback.total || clawback.sell_price || 0) : 'See ticket'}</p></div>
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Clawback</p><p className={`font-extrabold ${INK}`}>{clawback ? fmt(clawback.commission || 0) : '—'}</p></div>
                <div><p className={`text-[11px] font-bold ${MUTED}`}>Refund Method</p><p className={`font-extrabold ${INK}`}>bKash / Rocket</p></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => decide('full')} className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2.5 text-[12.5px] font-bold ${GREEN}`}>Approve Full Refund{clawback ? ` (${fmt(clawback.total || clawback.sell_price || 0)})` : ''}</button>
                <span className="flex flex-1 gap-1.5">
                  <input className={`${INPUT} w-full min-w-0`} type="number" min="1" placeholder="৳ Partial" value={partial} onChange={e => setPartial(e.target.value)} />
                  <button onClick={() => decide('partial')} className="whitespace-nowrap rounded-lg border border-amber-300 px-3 py-2.5 text-[12.5px] font-bold text-amber-700">Partial Refund</button>
                </span>
                <button onClick={() => decide('reject')} className="whitespace-nowrap rounded-lg border border-red-200 px-3 py-2.5 text-[12.5px] font-bold text-red-600">Reject &amp; Close Case</button>
              </div>
              <textarea className={`${INPUT} w-full min-h-[64px]`} placeholder="Admin Internal Notes / Resolution Reason…"
                value={note} onChange={e => setNote(e.target.value)} />
              <p className={`flex items-center gap-1.5 text-[11px] ${MUTED}`}>
                <Phone size={12} /> Decision sends a reply to the customer and updates the ticket status.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <p className={`${CARD} mb-4 py-10 text-center text-[12.5px] ${MUTED}`}>No dispute cases in this view.</p>
      )}

      <h2 className={`mb-2 text-[13px] font-extrabold ${INK}`}>Recent Dispute Queue</h2>
      <div className={`${CARD} hidden overflow-x-auto lg:block`}>
        <table className="w-full min-w-[760px] text-left text-[12.5px]">
          <thead><tr className={`border-b border-[#e2e8f0] text-[11px] uppercase tracking-wide ${MUTED}`}>
            {['Case ID', 'Order ID', 'Date', 'Customer', 'Publisher', 'Amount', 'Issue', 'Status', 'Action'].map(h => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(t => (
              <tr key={t.id} className={`border-b border-slate-50 last:border-0 ${sel?.id === t.id ? 'bg-emerald-50/50' : 'hover:bg-slate-50/60'}`}>
                <td className={`px-4 py-3 font-extrabold ${INK}`}>#{t.code}</td>
                <td className="px-4 py-3 text-slate-600">{t.order_code ? '#' + t.order_code : '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">{fmtDay(t.created_at)}</td>
                <td className="px-4 py-3 text-slate-600">{t.customer_name}</td>
                <td className="px-4 py-3 text-slate-600">{orderOf(t)?.reseller_name || '—'}</td>
                <td className={`px-4 py-3 font-bold ${INK}`}>{orderOf(t) ? fmt(orderOf(t).total || orderOf(t).sell_price || 0) : '—'}</td>
                <td className="max-w-[240px] truncate px-4 py-3 text-slate-600">{t.subject}</td>
                <td className="px-4 py-3">{pill(t)}</td>
                <td className="px-4 py-3"><button onClick={() => setSelId(t.id)} className="rounded-lg border border-[#e2e8f0] px-3 py-1.5 text-[11.5px] font-bold text-slate-600 hover:border-[#059669] hover:text-[#059669]">Resolve</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className={`py-10 text-center ${MUTED}`}>No cases.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="space-y-2 lg:hidden">
        {rows.map(t => (
          <button key={t.id} onClick={() => setSelId(t.id)} className={`${CARD} block w-full p-3.5 text-left`}>
            <span className="flex items-start justify-between gap-2">
              <span className={`text-[13px] font-extrabold ${INK}`}>#{t.code}</span>{pill(t)}
            </span>
            <span className={`mt-0.5 block truncate text-[12px] font-semibold text-slate-600`}>{t.subject}</span>
            <span className={`block text-[11.5px] ${MUTED}`}>{t.customer_name}{t.order_code ? ` · Order #${t.order_code}` : ''} · {fmtDay(t.created_at)}</span>
          </button>
        ))}
        {rows.length === 0 && <p className={`${CARD} py-10 text-center text-[12.5px] ${MUTED}`}>No cases.</p>}
      </div>
    </div>
  );
}
