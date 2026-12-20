import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';

export interface SavedAddress {
  id: number;
  recipient_name: string;
  phone: string;
  region: string;
  address: string;
  landmark?: string | null;
  category: 'home' | 'office';
  is_default_shipping: number;
  is_default_billing: number;
}

export const emptyAddress = (name = '', phone = '') => ({
  recipient_name: name, phone, region: '', address: '', landmark: '',
  category: 'home' as 'home' | 'office', is_default_shipping: false, is_default_billing: false,
});

/** One-line shipping address used on the order. */
export function addressLine(a: { address: string; landmark?: string | null; region: string }) {
  return [a.address, a.landmark, a.region].filter(Boolean).join(', ');
}

/** Delivery area guess from the region text (checkout can still change it). */
export function areaFromRegion(region: string): 'dhaka' | 'outside' {
  return /dhaka|ঢাকা/i.test(region || '') ? 'dhaka' : 'outside';
}

function Radio({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2 text-[14px] font-medium text-lilac-800">
      <span className={`grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2 ${on ? 'border-forest-800 bg-forest-800 text-white' : 'border-lilac-300 bg-white text-transparent'}`}>
        <Check size={13} strokeWidth={3.5} />
      </span>
      {label}
    </button>
  );
}

/**
 * Add / Edit Shipping Address — reference form layout:
 * Recipient's Name*, Phone Number*, Region/City/District*, Address*,
 * Landmark (Optional), Address Category Home/Office,
 * Default Shipping / Billing on-off, big Save button.
 * Saves to the account (POST/PUT /api/addresses).
 */
export default function AddressForm({ initial, editingId, onSaved, onCancel }: {
  initial: ReturnType<typeof emptyAddress>;
  editingId?: number | null;
  onSaved: (addresses: SavedAddress[], saved: SavedAddress) => void;
  onCancel?: () => void;
}) {
  const { lang } = useLang();
  const bn = lang === 'bn';
  const [f, setF] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF(s => ({ ...s, [k]: v }));

  const save = async () => {
    setErr('');
    if (f.recipient_name.trim().length < 3) { setErr(bn ? 'প্রাপকের নাম দিন' : "Enter the recipient's name"); return; }
    if (!/^01[3-9]\d{8}$/.test(f.phone.trim())) { setErr(bn ? 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)' : 'Enter a valid mobile number (01XXXXXXXXX)'); return; }
    if (!f.region.trim()) { setErr(bn ? 'এলাকা / শহর / জেলা দিন' : 'Enter region / city / district'); return; }
    if (!f.address.trim()) { setErr(bn ? 'ঠিকানা দিন' : 'Enter the address'); return; }
    setBusy(true);
    try {
      const body = { ...f, recipient_name: f.recipient_name.trim(), phone: f.phone.trim(), region: f.region.trim(), address: f.address.trim(), landmark: f.landmark.trim() };
      const r = editingId
        ? await api.put<any>(`/api/addresses/${editingId}`, body)
        : await api.post<any>('/api/addresses', body);
      const list: SavedAddress[] = r.addresses || [];
      const saved = (editingId ? list.find(a => a.id === editingId) : list[0]) || list[0];
      onSaved(list, saved);
    } catch (e: any) {
      setErr(e instanceof ApiError ? (e.data?.error || (bn ? 'সেভ হয়নি — আবার চেষ্টা করুন' : 'Could not save — please try again')) : (bn ? 'সেভ হয়নি — আবার চেষ্টা করুন' : 'Could not save — please try again'));
    } finally { setBusy(false); }
  };

  const label = (en: string, bnText: string, req = false) => (
    <span className="mb-1.5 block text-[14px] font-semibold text-lilac-900">
      {bn ? bnText : en}{req && <span className="text-red-500"> *</span>}
    </span>
  );
  const inputCls = 'w-full rounded-[14px] border border-[#d9e3df] bg-white px-4 py-3 text-[14px] text-[#0b3436] placeholder:text-[#6b7f83] transition focus:border-[#087f72] focus:outline-none focus:ring-4 focus:ring-[#087f72]/15';

  return (
    <div>
      <div className="space-y-4">
        <label className="block">
          {label("Recipient's Name", 'প্রাপকের নাম', true)}
          <input className={inputCls} value={f.recipient_name} onChange={e => set('recipient_name', e.target.value)}
            placeholder={bn ? 'আসল নাম লিখুন' : 'Input the real name'} autoComplete="name" />
        </label>
        <label className="block">
          {label('Phone Number', 'ফোন নম্বর', true)}
          <input className={inputCls} inputMode="tel" value={f.phone} onChange={e => set('phone', e.target.value)}
            placeholder={bn ? 'ফোন নম্বর লিখুন' : 'Please input Phone Number'} autoComplete="tel" />
        </label>
        <label className="block">
          {label('Region/City/District', 'এলাকা/শহর/জেলা', true)}
          <input className={inputCls} value={f.region} onChange={e => set('region', e.target.value)}
            placeholder={bn ? 'এলাকা/শহর/জেলা লিখুন' : 'Please input Region/City/District'} />
        </label>
        <label className="block">
          {label('Address', 'ঠিকানা', true)}
          <input className={inputCls} value={f.address} onChange={e => set('address', e.target.value)}
            placeholder={bn ? 'বাসা নং/বিল্ডিং/রাস্তা/এলাকা' : 'House no./building/street/area'} autoComplete="street-address" />
        </label>
        <label className="block">
          {label('Landmark (Optional)', 'ল্যান্ডমার্ক (ঐচ্ছিক)')}
          <input className={inputCls} value={f.landmark} onChange={e => set('landmark', e.target.value)}
            placeholder={bn ? 'অতিরিক্ত তথ্য যোগ করুন' : 'Add Additional Info'} />
        </label>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-[14px] font-medium text-lilac-800">{bn ? 'ঠিকানার ধরন' : 'Address Category'}</span>
          <span className="flex items-center gap-6">
            <Radio on={f.category === 'home'} label={bn ? 'বাসা' : 'Home'} onClick={() => set('category', 'home')} />
            <Radio on={f.category === 'office'} label={bn ? 'অফিস' : 'Office'} onClick={() => set('category', 'office')} />
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-medium text-lilac-800">{bn ? 'ডিফল্ট শিপিং ঠিকানা' : 'Default Shipping Address'}</span>
          <span className="flex items-center gap-6">
            <Radio on={f.is_default_shipping} label={bn ? 'হ্যাঁ' : 'on'} onClick={() => set('is_default_shipping', true)} />
            <Radio on={!f.is_default_shipping} label={bn ? 'না' : 'Off'} onClick={() => set('is_default_shipping', false)} />
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[14px] font-medium text-lilac-800">{bn ? 'ডিফল্ট বিলিং ঠিকানা' : 'Default Billing Address'}</span>
          <span className="flex items-center gap-6">
            <Radio on={f.is_default_billing} label={bn ? 'হ্যাঁ' : 'on'} onClick={() => set('is_default_billing', true)} />
            <Radio on={!f.is_default_billing} label={bn ? 'না' : 'Off'} onClick={() => set('is_default_billing', false)} />
          </span>
        </div>
      </div>

      {err && <p className="mt-3 rounded-[14px] bg-red-50 px-4 py-2.5 text-[12.5px] font-semibold text-red-600">{err}</p>}

      <button onClick={save} disabled={busy}
        className="mt-6 w-full rounded-[14px] bg-[#0b3436] py-3.5 shadow-[0_16px_32px_-18px_rgba(91,33,182,.8)] text-[16px] font-bold text-white transition hover:bg-[#087f72] disabled:opacity-60">
        {busy ? (bn ? 'সেভ হচ্ছে…' : 'Saving…') : (bn ? 'সেভ করুন' : 'Save')}
      </button>
      {onCancel && (
        <button onClick={onCancel} className="mt-2 w-full rounded-[14px] bg-white py-3 text-[14px] font-bold text-[#52666a] ring-1 ring-[#d9e3df] transition hover:bg-[#eef4f3]">
          {bn ? 'বাতিল' : 'Cancel'}
        </button>
      )}
    </div>
  );
}
