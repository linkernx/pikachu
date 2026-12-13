import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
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

  if (mode !== 'list') {
    return (
      <div>
        <button onClick={() => setMode('list')} className="mb-3 flex items-center gap-1 text-[15px] font-extrabold text-slate-900">
          <ChevronLeft size={19} /> {mode === 'edit' ? (bn ? 'ঠিকানা বদলান' : 'Edit Shipping Address') : (bn ? 'শিপিং ঠিকানা যোগ করুন' : 'Add Shipping Address')}
        </button>
        <div className="rounded-[14px] bg-white p-4 ring-1 ring-slate-200/80 sm:p-5">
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
    <div>
      <Link to="/dashboard" className="mb-3 flex items-center gap-1 text-[15px] font-extrabold text-slate-900">
        <ChevronLeft size={19} /> {bn ? 'আমার ঠিকানা' : 'My Addresses'}
      </Link>

      {list === null ? <Spinner /> : list.length === 0 ? (
        <div className="rounded-[14px] bg-white p-6 text-center ring-1 ring-slate-200/80">
          <MapPin size={28} className="mx-auto text-forest-800" />
          <p className="mt-2 text-[13.5px] font-semibold text-slate-600">
            {bn ? 'এখনো কোনো ঠিকানা সেভ করা নেই।' : 'No saved address yet.'}
          </p>
          <p className="mt-1 text-[12px] text-slate-400">
            {bn ? 'ঠিকানা সেভ করলে চেকআউটে এক ট্যাপে ব্যবহার করা যাবে।' : 'Save one and use it in one tap at checkout.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map(a => (
            <div key={a.id} className="rounded-[14px] bg-white p-4 ring-1 ring-slate-200/80">
              <div className="flex items-start gap-2">
                <MapPin size={17} className="mt-0.5 shrink-0 text-forest-800" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-extrabold text-slate-900">{a.recipient_name}, {a.phone}</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
                    <span className="mr-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">
                      {a.category === 'office' ? (bn ? 'অফিস' : 'Office') : (bn ? 'বাসা' : 'Home')}
                    </span>
                    {addressLine(a)}
                  </p>
                  {(!!a.is_default_shipping || !!a.is_default_billing) && (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {!!a.is_default_shipping && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-700">{bn ? 'ডিফল্ট শিপিং' : 'Default Shipping'}</span>}
                      {!!a.is_default_billing && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-700">{bn ? 'ডিফল্ট বিলিং' : 'Default Billing'}</span>}
                    </p>
                  )}
                </div>
                <span className="flex shrink-0 gap-1">
                  <button onClick={() => { setEditing(a); setMode('edit'); }} aria-label="Edit"
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"><Pencil size={14} /></button>
                  <button onClick={() => remove(a)} aria-label="Delete"
                    className="grid h-8 w-8 place-items-center rounded-lg text-red-500 ring-1 ring-slate-200 hover:bg-red-50"><Trash2 size={14} /></button>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <button onClick={() => { setEditing(null); setMode('add'); }}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-[6px] bg-forest-900 py-3.5 text-[15px] font-bold text-white transition hover:bg-forest-800">
        <Plus size={17} /> {bn ? 'নতুন ঠিকানা যোগ করুন' : 'Add Shipping Address'}
      </button>
    </div>
  );
}
