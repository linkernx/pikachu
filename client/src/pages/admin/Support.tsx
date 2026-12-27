import React, { useEffect, useState } from 'react';
import { Headset, KeyRound, Package, Search, Send, ShieldCheck, UserRound, Users } from 'lucide-react';
import { api, qs, timeAgo } from '../../lib/api';
import { useAuth, useToast } from '../../lib/store';
import { Spinner } from '../../components/ui';

const money = (n: any) => '৳' + Number(n || 0).toLocaleString('en-US');
const badge = (s: string) => `shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
  ['urgent','high','cancelled','returned'].includes(s) ? 'bg-red-50 text-red-700' :
  ['resolved','delivered','confirmed'].includes(s) ? 'bg-[#eef4f3] text-[#087f72]' :
  'bg-[#eef4f3] text-[#087f72]'}`;

export default function SupportCenter() {
  const { user } = useAuth(); const { push: toast } = useToast(); const isAdmin = user?.role === 'admin'; const isOwner = !!user?.is_owner;
  const [tab, setTab] = useState<'tickets'|'orders'|'customers'|'access'>('tickets');
  const [overview, setOverview] = useState<any>(null);
  const [q, setQ] = useState(''); const [status, setStatus] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  const [detail, setDetail] = useState<any>(null); const [messages, setMessages] = useState<any[]>([]);
  const [reply, setReply] = useState(''); const [internal, setInternal] = useState(false);
  const [orderStatus, setOrderStatus] = useState('processing'); const [orderNote, setOrderNote] = useState('');
  const [customerMsg, setCustomerMsg] = useState('');
  const [access, setAccess] = useState<any>(null);
  const [staffForm, setStaffForm] = useState({ full_name: '', email: '', mobile: '', role: 'support' });
  const [temp, setTemp] = useState('');
  const [confirmAction, setConfirmAction] = useState<any>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const loadOverview = () => api.get('/api/support-admin/overview').then(setOverview).catch(() => {});
  const load = async () => {
    setRows(null); setDetail(null);
    try {
      if (tab === 'tickets') setRows(await api.get('/api/support-admin/tickets' + qs({ q, status })));
      else if (tab === 'orders') setRows(await api.get('/api/support-admin/orders' + qs({ q, status })));
      else if (tab === 'customers') setRows(await api.get('/api/support-admin/customers' + qs({ q })));
      else setAccess(await api.get('/api/admin/support-access' + qs({ q })));
    } catch (e: any) { toast(e.message, 'error'); setRows([]); }
  };
  useEffect(() => { loadOverview(); }, []);
  useEffect(() => { setQ(''); setStatus(''); }, [tab]);
  useEffect(() => { const id = setTimeout(load, 250); return () => clearTimeout(id); }, [tab, q, status]);

  const openTicket = async (t: any) => { const r = await api.get(`/api/support-admin/tickets/${t.id}`); setDetail(r.ticket); setMessages(r.messages); };
  const openOrder = async (o: any) => { setDetail(await api.get(`/api/support-admin/orders/${o.id}`)); setOrderStatus(['confirmed','processing','shipped'].includes(o.status) ? o.status : 'processing'); };
  const openCustomer = async (c: any) => setDetail(await api.get(`/api/support-admin/customers/${c.id}`));
  const act = async (fn: () => Promise<any>, ok: string) => {
    try { await fn(); toast(ok); loadOverview(); return true; } catch (e: any) { toast(e.message, 'error'); return false; }
  };
  /* In-page confirmation modal instead of a native confirm dialog: native
     dialogs are auto-dismissed in some automated/embedded browsers, which
     silently cancelled the full-Admin grant. */
  const askConfirm = (opts: any) => setConfirmAction(opts);
  const askAdminGrant = (name: string, email: string, run: () => Promise<any>, success = 'Admin access given') => askConfirm({
    title: 'Confirm Full Admin access',
    name, email,
    warning: 'Full Admin access দেবেন? তিনি সব বদলাতে পারবেন, শুধু Admin access বদলাতে পারবেন না।',
    confirmLabel: 'Confirm — Give Full Admin',
    run, success,
  });
  const runConfirm = async () => {
    if (!confirmAction || confirmBusy) return;
    setConfirmBusy(true);
    const ok = await act(confirmAction.run, confirmAction.success);
    setConfirmBusy(false);
    if (ok) setConfirmAction(null);
  };

  const tabs = [
    ['tickets', Headset, 'Tickets'], ['orders', Package, 'Orders'], ['customers', Users, 'Customers'],
    ...(isOwner ? [['access', ShieldCheck, 'Support Access']] : [])
  ] as const;

  return <div className="space-y-4">
    <div><h1 className="flex items-center gap-2 text-xl font-extrabold text-[#0b3436]"><Headset className="text-[#087f72]" /> Support Center</h1>
      <p className="mt-1 text-[12px] text-[#52666a]">Order ও customer support — supplier cost/profit এখানে দেখা যাবে না। Payment verify, delivered/cancelled/returned শুধু Admin।</p></div>

    {overview && <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {[['Open tickets', overview.open_tickets], ['Waiting customer', overview.pending_customer], ['High priority', overview.urgent_tickets], ['Active orders', overview.active_orders], ['Customers', overview.customers]]
        .map(([label, value]: any) => <div key={label} className="rounded-2xl border border-[#d9e3df] bg-white p-3.5 shadow-card"><b className="text-xl text-[#0b3436]">{value}</b><p className="mt-0.5 text-[11px] font-bold text-[#52666a]">{label}</p></div>)}
    </div>}

    <div className="flex gap-2 overflow-x-auto pb-1">
      {tabs.map(([key, Icon, label]: any) => <button key={key} onClick={() => setTab(key)}
        className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-[12px] font-extrabold ${tab === key ? 'bg-[#087f72] text-white' : 'bg-white text-[#52666a] ring-1 ring-[#d9e3df]'}`}><Icon size={15} /> {label}</button>)}
    </div>

    <div className="flex flex-col gap-2 sm:flex-row">
      <label className="flex flex-1 items-center gap-2 rounded-xl border border-[#d9e3df] bg-white px-3"><Search size={16} className="text-[#6b7f83]" />
        <input className="min-w-0 flex-1 py-2.5 text-[13px] outline-none" value={q} onChange={e => setQ(e.target.value)}
          placeholder={tab === 'access' ? 'Existing customer search: name/email/mobile' : 'Search code, name, phone, email'} /></label>
      {(tab === 'tickets' || tab === 'orders') && <select className="input sm:w-52" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All status</option>
        {(tab === 'tickets' ? ['open','pending_customer','resolved','closed'] : ['pending_payment','payment_verification','confirmed','processing','shipped','delivered','returned','cancelled'])
          .map(s => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
      </select>}
    </div>

    {tab !== 'access' && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
      <section className="space-y-2">
        {rows === null ? <Spinner /> : rows.length === 0 ? <p className="rounded-2xl border border-dashed border-[#d9e3df] bg-white py-12 text-center text-[13px] text-[#52666a]">Nothing found.</p> :
          rows.map((r: any) => <button key={r.id} onClick={() => tab === 'tickets' ? openTicket(r) : tab === 'orders' ? openOrder(r) : openCustomer(r)}
            className={`w-full rounded-2xl border bg-white p-4 text-left shadow-card ${detail?.id === r.id ? 'border-[#d9e3df] ring-1 ring-[#d9e3df]' : 'border-[#d9e3df]'}`}>
            {tab === 'tickets' && <><span className="flex justify-between gap-3"><b className="min-w-0 truncate text-[13.5px]">{r.subject}</b><span className={badge(r.priority)}>{r.priority}</span></span>
              <span className="mt-1 block text-[11.5px] text-[#52666a]">{r.code} · {r.customer_name} · {r.customer_mobile || r.customer_email}{r.order_code ? ` · ${r.order_code}` : ''} · {timeAgo(r.last_message_at)}</span>
              <span className="mt-2 flex gap-2"><span className={badge(r.status)}>{r.status.replaceAll('_',' ')}</span><span className="text-[11px] font-bold text-[#52666a]">{r.assigned_name || 'Unassigned'}</span></span></>}
            {tab === 'orders' && <><span className="flex justify-between gap-3"><b className="text-[13.5px]">{r.code}</b><span className={badge(r.status)}>{r.status.replaceAll('_',' ')}</span></span>
              <span className="mt-1 block text-[11.5px] text-[#52666a]">{r.ship_name} · {r.ship_phone} · {money(r.total)} · {timeAgo(r.created_at)}</span></>}
            {tab === 'customers' && <><span className="flex justify-between gap-3"><b className="min-w-0 truncate text-[13.5px]">{r.full_name}</b><span className={badge('confirmed')}>{r.order_count} orders</span></span>
              <span className="mt-1 block truncate text-[11.5px] text-[#52666a]">{r.email} · {r.mobile || 'No mobile'} · {r.ticket_count} tickets</span></>}
          </button>)}
      </section>

      <section className="rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card xl:sticky xl:top-[72px]">
        {!detail ? <p className="py-14 text-center text-[13px] text-[#52666a]">Select an item to view details.</p> :
        tab === 'tickets' ? <div className="space-y-4">
          <div><p className="text-[11px] font-extrabold text-[#087f72]">{detail.code}{detail.order_code ? ` · ${detail.order_code}` : ''}</p>
            <h2 className="mt-1 text-[16px] font-extrabold">{detail.subject}</h2>
            <p className="mt-1 text-[12px] text-[#52666a]">{detail.customer_name} · {detail.customer_mobile || ''} · {detail.customer_email}</p></div>
          <div className="grid grid-cols-2 gap-2">
            <select className="input" value={detail.status} onChange={e => act(async () => { const r = await api.post(`/api/support-admin/tickets/${detail.id}/update`, { status: e.target.value }); setDetail(r.ticket); load(); }, 'Ticket updated')}>
              {['open','pending_customer','resolved','closed'].map(s => <option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select>
            <select className="input" value={detail.priority} onChange={e => act(async () => { const r = await api.post(`/api/support-admin/tickets/${detail.id}/update`, { priority: e.target.value }); setDetail(r.ticket); load(); }, 'Priority updated')}>
              {['low','normal','high','urgent'].map(s => <option key={s} value={s}>{s}</option>)}</select>
          </div>
          <button onClick={() => act(async () => { const r = await api.post(`/api/support-admin/tickets/${detail.id}/update`, { assign: 'me' }); setDetail(r.ticket); }, 'Assigned to you')}
            className="w-full rounded-full border border-[#d9e3df] py-2.5 text-[12px] font-extrabold text-[#087f72]">Assign to me{detail.assigned_name ? ` · now ${detail.assigned_name}` : ''}</button>
          <div className="max-h-[42vh] space-y-2.5 overflow-y-auto pr-1">
            {messages.map(m => <div key={m.id} className={`rounded-2xl p-3 text-[12.5px] leading-relaxed ${m.is_internal ? 'bg-[#eef4f3] ring-1 ring-[#d9e3df]' : m.sender_role === 'customer' ? 'bg-[#e6f4f1]' : 'bg-[#eef4f3]'}`}>
              <p className="mb-1 text-[10px] font-extrabold text-[#52666a]">{m.is_internal ? 'Internal note · ' : ''}{m.sender_name} ({m.sender_role}) · {timeAgo(m.created_at)}</p>
              <p className="whitespace-pre-wrap">{m.body}</p></div>)}
          </div>
          <textarea className="input" rows={4} value={reply} onChange={e => setReply(e.target.value)} placeholder={internal ? 'Internal note (customer will not see)' : 'Reply to customer'} />
          <label className="flex items-center gap-2 text-[12px] font-bold text-[#52666a]"><input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} /> Internal note only</label>
          <button disabled={!reply.trim()} onClick={() => act(async () => { await api.post(`/api/support-admin/tickets/${detail.id}/reply`, { body: reply, is_internal: internal }); setReply(''); await openTicket(detail); load(); }, internal ? 'Note saved' : 'Reply sent')}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#087f72] py-3 text-[13px] font-extrabold text-white disabled:opacity-50"><Send size={15} /> {internal ? 'Save note' : 'Send reply'}</button>
        </div> :
        tab === 'orders' ? <div className="space-y-4">
          <div><p className="text-[11px] font-extrabold text-[#087f72]">{detail.code}</p><h2 className="mt-1 text-[16px] font-extrabold">{detail.ship_name}</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-[#52666a]">{detail.ship_phone} · {detail.email}<br />{detail.ship_address} ({detail.ship_area})</p></div>
          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="rounded-xl bg-[#eef4f3] p-3"><span className="text-[#52666a]">Status</span><b className="block capitalize">{detail.status.replaceAll('_',' ')}</b></div>
            <div className="rounded-xl bg-[#eef4f3] p-3"><span className="text-[#52666a]">Total</span><b className="block">{money(detail.total)}</b></div>
            <div className="rounded-xl bg-[#eef4f3] p-3"><span className="text-[#52666a]">Payment</span><b className="block uppercase">{detail.pay_method}</b></div>
            <div className="rounded-xl bg-[#eef4f3] p-3"><span className="text-[#52666a]">Advance / Trx</span><b className="block">{money(detail.advance_amount)}{detail.trx_id ? ` · ${detail.trx_id}` : ''}</b></div>
          </div>
          <div className="space-y-2">{(detail.items || []).map((i: any) => <div key={i.id} className="flex justify-between gap-3 rounded-xl border border-[#d9e3df] p-3 text-[12px]"><span>{i.slug ? <a href={`/product/${i.slug}`} target="_blank" rel="noreferrer" className="font-bold text-[#087f72] underline underline-offset-2">{i.name_en} ↗</a> : <b>{i.name_en}</b>}{i.variant ? <span className="block text-[#52666a]">{i.variant}</span> : null}</span><b>{money(i.price)} × {i.qty}</b></div>)}</div>
          {detail.customer_note && <p className="rounded-xl bg-[#eef4f3] p-3 text-[12px]"><b>Customer note:</b> {detail.customer_note}</p>}
          {detail.admin_note && <p className="whitespace-pre-wrap rounded-xl bg-[#eef4f3] p-3 text-[12px]"><b>Support note:</b><br />{detail.admin_note}</p>}
          <select className="input" value={orderStatus} onChange={e => setOrderStatus(e.target.value)}>
            <option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped</option></select>
          <textarea className="input" rows={3} value={orderNote} onChange={e => setOrderNote(e.target.value)} placeholder="Support note (optional)" />
          <button onClick={() => act(async () => { await api.post(`/api/support-admin/orders/${detail.id}/status`, { status: orderStatus, note: orderNote }); setOrderNote(''); await openOrder(detail); load(); }, 'Order updated')}
            className="w-full rounded-full bg-[#087f72] py-3 text-[13px] font-extrabold text-white">Update order</button>
        </div> :
        <div className="space-y-4">
          <div><h2 className="flex items-center gap-2 text-[16px] font-extrabold"><UserRound size={18} /> {detail.full_name}</h2>
            <p className="mt-1 text-[12px] text-[#52666a]">{detail.email} · {detail.mobile || 'No mobile'} · joined {timeAgo(detail.created_at)} ago</p></div>
          <div><h3 className="mb-2 text-[12px] font-extrabold uppercase tracking-wide text-[#52666a]">Recent orders</h3>
            <div className="space-y-2">{(detail.orders || []).map((o: any) => <div key={o.id} className="flex justify-between rounded-xl border border-[#d9e3df] p-3 text-[12px]"><b>{o.code}</b><span>{o.status.replaceAll('_',' ')} · {money(o.total)}</span></div>)}</div></div>
          <textarea className="input" rows={4} value={customerMsg} onChange={e => setCustomerMsg(e.target.value)} placeholder="Send dashboard notification to customer" />
          <button disabled={!customerMsg.trim()} onClick={() => act(async () => { await api.post(`/api/support-admin/customers/${detail.id}/notify`, { body: customerMsg }); setCustomerMsg(''); }, 'Customer notified')}
            className="w-full rounded-full bg-[#087f72] py-3 text-[13px] font-extrabold text-white disabled:opacity-50">Send notification</button>
        </div>}
      </section>
    </div>}

    {tab === 'access' && isOwner && <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card">
        <h2 className="text-[15px] font-extrabold">Create staff account</h2>
        <p className="mt-1 text-[12px] text-[#52666a]">Temporary password একবারই দেখাবে। নিরাপদভাবে দিন, login-এর পর change করতে বলুন। Admin = full access (সব বদলাতে পারবে), কিন্তু Admin access বদলাতে পারবে না — সেটা শুধু owner-এর। Support = restricted access।</p>
        <div className="mt-4 space-y-3">
          <input className="input" placeholder="Full name" value={staffForm.full_name} onChange={e => setStaffForm({ ...staffForm, full_name: e.target.value })} />
          <input className="input" placeholder="Email" value={staffForm.email} onChange={e => setStaffForm({ ...staffForm, email: e.target.value })} />
          <input className="input" placeholder="Mobile (optional)" value={staffForm.mobile} onChange={e => setStaffForm({ ...staffForm, mobile: e.target.value })} />
          <select className="input" value={staffForm.role} onChange={e => setStaffForm({ ...staffForm, role: e.target.value })}>
            <option value="support">Support — restricted access</option>
            <option value="admin">Admin — full access</option>
          </select>
          <button onClick={() => { const form = { ...staffForm }; const run = async () => { const r = await api.post('/api/admin/support-access', form); setTemp(r.temp_password); setStaffForm({ full_name:'', email:'', mobile:'', role:'support' }); load(); }; if (form.role === 'admin') askAdminGrant(form.full_name, form.email, run, 'Admin account created'); else act(run, 'Support account created'); }}
            className="w-full rounded-full bg-[#087f72] py-3 text-[13px] font-extrabold text-white">{staffForm.role === 'admin' ? 'Create Admin access' : 'Create support access'}</button>
          {temp && <div className="rounded-xl bg-[#eef4f3] p-3 text-[12px] ring-1 ring-[#d9e3df]"><b>Temporary password:</b> <span className="select-all font-mono font-extrabold">{temp}</span></div>}
        </div>
        {!!access?.candidates?.length && <div className="mt-5"><h3 className="mb-2 text-[12px] font-extrabold uppercase text-[#52666a]">Promote existing customer</h3>
          <div className="space-y-2">{access.candidates.map((c: any) => <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#d9e3df] p-3 text-[12px]">
            <span className="min-w-0"><b className="block truncate">{c.full_name}</b><span className="text-[#52666a]">{c.email} · {c.mobile || ''}</span></span>
            <span className="flex shrink-0 gap-2">
            <button onClick={() => askConfirm({ title: 'Confirm Support access', name: c.full_name, email: c.email, warning: 'Support access দেবেন? তিনি restricted access পাবেন — supplier cost/profit দেখতে পারবেন না।', confirmLabel: 'Confirm — Give Support Access', run: async () => { await api.post(`/api/admin/support-access/${c.id}`, { role: 'support', is_active: true }); load(); }, success: 'Support access given' })}
              className="rounded-full bg-[#0b3436] px-3 py-2 font-extrabold text-white">Make Support</button>
            <button onClick={() => askAdminGrant(c.full_name, c.email, async () => { await api.post(`/api/admin/support-access/${c.id}`, { role: 'admin', is_active: true }); load(); })}
              className="rounded-full bg-[#087f72] px-3 py-2 font-extrabold text-white">Make Admin</button></span></div>)}</div></div>}
      </section>
      <section className="space-y-2">
        {!access ? <Spinner /> : access.staff.map((u: any) => <div key={u.id} className="rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card">
          <div className="flex justify-between gap-3"><span className="min-w-0"><b className="block truncate text-[13.5px]">{u.full_name}</b>
            <span className="block truncate text-[11.5px] text-[#52666a]">{u.email} · {u.mobile || 'No mobile'}</span></span>
            <span className={badge(u.role === 'admin' ? 'confirmed' : u.is_active ? 'open' : 'cancelled')}>{u.role}{u.is_active ? '' : ' · disabled'}</span></div>
          {u.role === 'admin' && u.email !== 'abuhuzaifasnote@gmail.com' && <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => act(async () => { await api.post(`/api/admin/support-access/${u.id}`, { role: 'customer', is_active: true }); load(); }, 'Admin access removed')}
              className="rounded-full border border-red-200 px-3 py-2 text-[11px] font-extrabold text-red-700">Remove admin</button>
          </div>}
          {u.role === 'support' && <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => act(async () => { await api.post(`/api/admin/support-access/${u.id}`, { role: 'support', is_active: !u.is_active }); load(); }, u.is_active ? 'Access disabled' : 'Access enabled')}
              className="rounded-full border border-[#d9e3df] px-3 py-2 text-[11px] font-extrabold">{u.is_active ? 'Disable' : 'Enable'}</button>
            <button onClick={() => act(async () => { await api.post(`/api/admin/support-access/${u.id}`, { role: 'customer', is_active: true }); load(); }, 'Support access removed')}
              className="rounded-full border border-red-200 px-3 py-2 text-[11px] font-extrabold text-red-700">Remove support</button>
            <button onClick={() => askAdminGrant(u.full_name, u.email, async () => { await api.post(`/api/admin/support-access/${u.id}`, { role: 'admin', is_active: true }); load(); })}
              className="rounded-full bg-[#087f72] px-3 py-2 text-[11px] font-extrabold text-white">Make Admin</button>
            <button onClick={() => act(async () => { const r = await api.post(`/api/admin/support-access/${u.id}/reset-password`); setTemp(r.temp_password); }, 'Temporary password created')}
              className="flex items-center gap-1 rounded-full border border-[#d9e3df] px-3 py-2 text-[11px] font-extrabold text-[#087f72]"><KeyRound size={13} /> Reset password</button>
          </div>}
        </div>)}
      </section>
    </div>}

    {confirmAction && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0b3436]/60 p-4" role="dialog" aria-modal="true" aria-label={confirmAction.title}
      onClick={() => { if (!confirmBusy) setConfirmAction(null); }}>
      <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl" onClick={e => e.stopPropagation()}>
        <h2 className="flex items-center gap-2 text-[16px] font-extrabold text-[#0b3436]"><ShieldCheck className="text-[#087f72]" /> {confirmAction.title}</h2>
        {(confirmAction.name || confirmAction.email) && <p className="mt-3 rounded-2xl bg-[#eef4f3] p-3 text-[13px] leading-relaxed">
          {confirmAction.name && <b className="block">{confirmAction.name}</b>}
          {confirmAction.email && <span className="block break-all font-bold text-[#52666a]">{confirmAction.email}</span>}
        </p>}
        <p className="mt-3 text-[13px] leading-relaxed text-[#52666a]">{confirmAction.warning}</p>
        <div className="mt-5 flex gap-2">
          <button disabled={confirmBusy} onClick={() => setConfirmAction(null)}
            className="flex-1 rounded-full border border-[#d9e3df] py-3 text-[13px] font-extrabold text-[#0b3436] disabled:opacity-50">Cancel</button>
          <button disabled={confirmBusy} onClick={runConfirm} autoFocus
            className="flex-1 rounded-full bg-[#087f72] py-3 text-[13px] font-extrabold text-white disabled:opacity-50">{confirmBusy ? 'Working…' : confirmAction.confirmLabel}</button>
        </div>
      </div>
    </div>}
  </div>;
}
