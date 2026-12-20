import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ChevronLeft, ChevronRight, Home, MapPin, Pencil, Phone, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth, useToast } from '../../lib/store';
import { Spinner } from '../../components/ui';
import AddressForm, { SavedAddress, addressLine, emptyAddress } from '../../components/AddressForm';

/** My Addresses — saved shipping addresses (reference form), used at checkout. */
export default function Addresses() {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const { user } = useAuth();
  const { push } = useToast();
  const [list, setList] = useState<SavedAddress[] | null>(null);
  const [mode, setMode] = useState<'list' | 'add' | 'edit'>('list');
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [q, setQ] = useState('');
  const [pref, setPref] = useState(() => { try { return JSON.parse(localStorage.getItem('lnx_delivery_pref') || '{"slot":"standard","call":true,"security":false}'); } catch { return { slot: 'standard', call: true, security: false }; } });

  useEffect(() => {
    api.get<any>('/api/addresses').then(r => setList(r.addresses || [])).catch(() => setList([]));
  }, []);

  const remove = async (a: SavedAddress) => {
    if (!window.confirm(bn ? 'এই ঠিকানাটা মুছে ফেলবেন?' : 'Delete this address?')) return;
    try {
      const r = await api.del<any>(`/api/addresses/${a.id}`);
      setList(r.addresses || []);
      push(bn ? 'ঠিকানা মোছা হয়েছে' : 'Address deleted');
    } catch { push(bn ? 'মোছা যায়নি' : 'Could not delete'); }
  };

  const setDefault = async (a: SavedAddress) => {
    try {
      const r = await api.put<any>(`/api/addresses/${a.id}`, { recipient_name: a.recipient_name, phone: a.phone, region: a.region, address: a.address, landmark: a.landmark || '', category: a.category, is_default_shipping: true, is_default_billing: !!a.is_default_billing });
      setList(r.addresses || []); push(bn ? 'ডিফল্ট ঠিকানা সেট হয়েছে' : 'Default address set');
    } catch { push(bn ? 'সেট করা যায়নি' : 'Could not set default'); }
  };
  const shown = (list || []).filter(a => !q.trim() || `${a.recipient_name} ${a.phone} ${a.address} ${a.region}`.toLowerCase().includes(q.trim().toLowerCase()));

  if (mode !== 'list') {
    return (
      <div>
        <button onClick={() => setMode('list')} className="mb-3 flex items-center gap-1 text-[15px] font-extrabold text-[#0b2e23]">
          <ChevronLeft size={19} /> {mode === 'edit' ? (bn ? 'ঠিকানা বদলান' : 'Edit Shipping Address') : (bn ? 'শিপিং ঠিকানা যোগ করুন' : 'Add Shipping Address')}
        </button>
        <div className="rounded-[10px] bg-white p-4 ring-1 ring-[#dce8df]/80 sm:p-5">
          <AddressForm
            key={editing?.id || 'new'}
            editingId={mode === 'edit' ? editing?.id : null}
            initial={mode === 'edit' && editing ? {
              recipient_name: editing.recipient_name, phone: editing.phone, region: editing.region,
              address: editing.address, landmark: editing.landmark || '', category: editing.category,
              is_default_shipping: !!editing.is_default_shipping, is_default_billing: !!editing.is_default_billing,
            } : emptyAddress(user?.full_name || '', user?.mobile || '')}
            onSaved={(addresses) => { setList(addresses); setMode('list'); setEditing(null); push(bn ? 'ঠিকানা সেভ হয়েছে' : 'Address saved'); }}
            onCancel={() => { setMode('list'); setEditing(null); }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <nav className="flex items-center gap-1 text-[12px] font-semibold text-[#5b7377]">
        <Link to="/dashboard/profile" className="hover:text-[#087f72]">{bn ? 'প্রোফাইল ও সেটিংস' : 'Profile & Settings'}</Link><ChevronRight size={12} />
        <span className="font-bold text-[#0b3436]">{bn ? 'সেভ করা ঠিকানা ও ডেলিভারি পছন্দ' : 'Saved Addresses & Delivery Preferences'}</span>
      </nav>
      <div>
        <h1 className="text-[20px] font-black tracking-tight text-[#0b3436] sm:text-[22px]">{bn ? 'সেভ করা ঠিকানা ও ডেলিভারি পছন্দ' : 'Saved Addresses & Delivery Preferences'}</h1>
        <p className="text-[12.5px] font-semibold text-[#5b7377]">{bn ? 'শিপিং ঠিকানা পরিচালনা করুন ও পছন্দের ডেলিভারি সময় বেছে নিন।' : 'Manage your shipping addresses and choose your preferred delivery time slots.'}</p>
      </div>
      <div className="flex gap-2">
        <label className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7d8f86]" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={bn ? 'ঠিকানা খুঁজুন' : 'Search address'} className="h-11 w-full rounded-xl border border-[#dce8e6] bg-white pl-10 pr-3 text-[13px] font-semibold outline-none focus:border-[#0a9d58]" />
        </label>
        <button onClick={() => { setEditing(null); setMode('add'); }} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0a9d58] px-4 text-[13px] font-extrabold text-white shadow hover:bg-[#087f72]">
          <Plus size={16} /> <span className="hidden sm:inline">{bn ? 'নতুন ঠিকানা যোগ করুন' : 'Add New Address'}</span><span className="sm:hidden">{bn ? 'যোগ করুন' : 'Add'}</span>
        </button>
      </div>

      {list === null ? <Spinner /> : shown.length === 0 ? (
        <div className="rounded-3xl border border-[#dce8e6] bg-white p-10 text-center">
          <MapPin size={28} className="mx-auto text-[#087f72]" />
          <p className="mt-2 text-[13.5px] font-bold text-[#5b7377]">{bn ? 'এখনো কোনো ঠিকানা সেভ করা নেই।' : 'No saved address yet.'}</p>
          <p className="mt-1 text-[12px] text-[#7d8f86]">{bn ? 'ঠিকানা সেভ করলে চেকআউটে এক ট্যাপে ব্যবহার করা যাবে।' : 'Save one and use it in one tap at checkout.'}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map(a => (
            <div key={a.id} className={`rounded-2xl border bg-white p-4 shadow-sm ${a.is_default_shipping ? 'border-[#bfe3d2] bg-[#f7fcf9]' : 'border-[#dce8e6]'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-[#e8f6f3] px-2 py-0.5 text-[11px] font-extrabold text-[#087f72]">{a.category === 'office' ? (bn ? 'অফিস' : 'Office') : (bn ? 'বাসা' : 'Home')}</span>
                {!!a.is_default_shipping && <span className="flex items-center gap-1 text-[11px] font-extrabold text-[#0a7a4b]"><BadgeCheck size={13} /> {bn ? 'ডিফল্ট ঠিকানা' : 'Default Address'}</span>}
              </div>
              <p className="mt-2.5 text-[14.5px] font-extrabold text-[#0b3436]">{a.recipient_name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#47665a]"><Phone size={13} className="text-[#7d8f86]" /> {a.phone}</p>
              <p className="mt-1 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-[#47665a]"><MapPin size={13} className="mt-0.5 shrink-0 text-[#7d8f86]" /> {a.address}{a.landmark ? `, ${a.landmark}` : ''}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#47665a]"><Home size={13} className="text-[#7d8f86]" /> {a.region}</p>
              <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-[#eef4f2] pt-3">
                <button onClick={() => { setEditing(a); setMode('edit'); }} className="flex items-center gap-1 rounded-lg border border-[#dce8e6] px-2.5 py-1.5 text-[11.5px] font-extrabold text-[#0b3436] hover:border-[#0a9d58]"><Pencil size={12} /> {bn ? 'বদলান' : 'Edit'}</button>
                <button onClick={() => remove(a)} className="flex items-center gap-1 rounded-lg border border-[#f3d2d2] bg-[#fff5f5] px-2.5 py-1.5 text-[11.5px] font-extrabold text-red-500"><Trash2 size={12} /> {bn ? 'মুছুন' : 'Delete'}</button>
                {!a.is_default_shipping && <button onClick={() => setDefault(a)} className="ml-auto rounded-lg px-2.5 py-1.5 text-[11.5px] font-extrabold text-[#47665a] ring-1 ring-[#dce8e6] hover:border-[#0a9d58]">{bn ? 'ডিফল্ট করুন' : 'Set as Default'}</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delivery preferences — reference 16966; saved on this device */}
      <section className="rounded-3xl border border-[#dce8e6] bg-white p-4 sm:p-5">
        <h2 className="text-[15px] font-black text-[#0b3436]">{bn ? 'ডেলিভারি সময়ের পছন্দ' : 'Delivery Time-Slot Preferences'}</h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {[
            { k: 'standard', title: bn ? 'স্ট্যান্ডার্ড ডেলিভারি' : 'Standard Delivery', time: '09:00 AM - 05:00 PM', sub: bn ? 'সাধারণ সময়, সুপারিশ করা।' : 'Preferred office/home hours, recommended.' },
            { k: 'evening', title: bn ? 'সন্ধ্যার ডেলিভারি' : 'Evening Delivery', time: '05:00 PM - 09:00 PM', sub: bn ? 'চাকরিজীবীদের জন্য সেরা।' : 'Best for working professionals.' },
            { k: 'weekend', title: bn ? 'শুধু সাপ্তাহিক ছুটি' : 'Weekend Delivery Only', time: bn ? 'শুক্রবার - শনিবার' : 'Friday - Saturday', sub: bn ? 'সাপ্তাহিক ছুটির দিনে ডেলিভারি।' : 'Delivery on weekly holidays.' },
          ].map(s => (
            <button key={s.k} onClick={() => setPref({ ...pref, slot: s.k })} className={`rounded-2xl border p-3.5 text-left transition ${pref.slot === s.k ? 'border-[#0a9d58] bg-[#f2faf6] ring-1 ring-[#0a9d58]/30' : 'border-[#dce8e6] bg-white'}`}>
              <span className="flex items-center gap-2 text-[13px] font-extrabold text-[#0b3436]">
                <span className={`grid h-[18px] w-[18px] place-items-center rounded-full border-2 ${pref.slot === s.k ? 'border-[#0a9d58] bg-[#0a9d58] text-white' : 'border-[#c8d8d4] text-transparent'}`}><BadgeCheck size={11} /></span>
                {s.title}
              </span>
              <span className="mt-1 block text-[12px] font-bold text-[#47665a]">({s.time}){s.k === 'standard' ? (bn ? ' (ডিফল্ট)' : ' (Default)') : ''}</span>
              <span className="mt-0.5 block text-[11.5px] text-[#7d8f86]">{s.sub}</span>
            </button>
          ))}
        </div>
        <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[13px] font-bold text-[#0b3436]">
          <input type="checkbox" checked={!!pref.call} onChange={e => setPref({ ...pref, call: e.target.checked })} className="h-4 w-4 accent-[#0a9d58]" />
          {bn ? 'ডেলিভারির আগে কল করুন' : 'Call before delivery'}
        </label>
        <label className="mt-2 flex cursor-pointer items-center gap-2.5 text-[13px] font-bold text-[#0b3436]">
          <input type="checkbox" checked={!!pref.security} onChange={e => setPref({ ...pref, security: e.target.checked })} className="h-4 w-4 accent-[#0a9d58]" />
          {bn ? 'না থাকলে বিল্ডিং সিকিউরিটির কাছে প্যাকেজ রাখুন' : 'Leave package with building security if unavailable'}
        </label>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold text-[#7d8f86]">{bn ? 'পছন্দ এই ডিভাইসে সেভ হয়।' : 'Preferences are saved on this device.'}</p>
          <button onClick={() => { localStorage.setItem('lnx_delivery_pref', JSON.stringify(pref)); push(bn ? 'পছন্দ সেভ হয়েছে' : 'Preferences saved'); }} className="rounded-xl bg-[#0a9d58] px-5 py-2.5 text-[13px] font-extrabold text-white shadow hover:bg-[#087f72]">{bn ? 'পছন্দ সেভ করুন' : 'Save Preferences'}</button>
        </div>
      </section>

      <button onClick={() => { setEditing(null); setMode('add'); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0a9d58] py-3.5 text-[14px] font-extrabold text-white shadow hover:bg-[#087f72] sm:hidden">
        <Plus size={17} /> {bn ? 'নতুন ঠিকানা যোগ করুন' : 'Add New Address'}
      </button>
    </div>
  );
}
