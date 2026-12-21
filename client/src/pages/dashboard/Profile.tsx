import React, { useEffect, useState } from 'react';
import { IdCard, Save, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, ApiError, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import { Field, PasswordInput } from '../../components/ui';

export default function Profile() {
  const { t, lang, setLang, fmt } = useLang();
  const { user, refresh, setUser } = useAuth();
  const [profile, setProfile] = useState({ full_name: user?.full_name || '', email: user?.email || '', current_password: '' });
  const [pay, setPay] = useState({ pay_number: user?.pay_number || '', confirm_pay_number: '', pay_type: (user?.pay_type as any) || 'bkash', current_password: '' });
  const [msg1, setMsg1] = useState('');
  const [msg2, setMsg2] = useState('');
  const [err2, setErr2] = useState('');
  const [primaryAddr, setPrimaryAddr] = useState<any | null>(null);
  useEffect(() => { api.get<any>('/api/addresses').then(r => { const l = r.addresses || []; setPrimaryAddr(l.find((a: any) => a.is_default_shipping) || l[0] || null); }).catch(() => {}); }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg1('');
    try {
      const r = await api.put('/api/auth/profile', profile);
      setUser(r.user); setMsg1(t('c.saved'));
    } catch (e: any) { setMsg1(e instanceof ApiError ? e.data?.error : t('c.error')); }
  };
  const savePay = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg2(''); setErr2('');
    try {
      await api.put('/api/auth/pay-number', pay);
      await refresh();
      setMsg2(t('c.saved')); setPay(p => ({ ...p, confirm_pay_number: '', current_password: '' }));
    } catch (e: any) { setErr2(e instanceof ApiError ? e.data?.error : t('c.error')); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-black text-[#0b3436] sm:text-2xl">{lang === 'bn' ? 'প্রোফাইল ও অ্যাকাউন্ট সেটিংস' : 'Profile & Account Settings'}</h1>
        <p className="mt-0.5 text-[12.5px] text-[#5f7269]">{lang === 'bn' ? 'ব্যক্তিগত তথ্য, ঠিকানা আর নিরাপত্তা আপডেট করুন।' : 'Update your personal details, delivery addresses and security options.'}</p>
        <nav className="mt-3 flex flex-wrap gap-1.5 text-[12px] font-extrabold">
          <span className="rounded-lg bg-[#0a9d6c] px-3.5 py-2 text-white">{lang === 'bn' ? 'ব্যক্তিগত তথ্য' : 'Personal Info'}</span>
          <Link to="/dashboard/addresses" className="rounded-lg bg-white px-3.5 py-2 text-[#47665a] ring-1 ring-[#dce8e6] hover:bg-[#e8f6f3]">{lang === 'bn' ? 'ঠিকানা বই' : 'Address Book'}</Link>
          <Link to="/dashboard/security" className="rounded-lg bg-white px-3.5 py-2 text-[#47665a] ring-1 ring-[#dce8e6] hover:bg-[#e8f6f3]">{lang === 'bn' ? 'নিরাপত্তা ও পাসওয়ার্ড' : 'Security & Password'}</Link>
          <a href="#payment-methods" className="rounded-lg bg-white px-3.5 py-2 text-[#47665a] ring-1 ring-[#dce8e6] hover:bg-[#e8f6f3]">{lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Methods'}</a>
          <Link to="/dashboard/notifications" className="rounded-lg bg-white px-3.5 py-2 text-[#47665a] ring-1 ring-[#dce8e6] hover:bg-[#e8f6f3]">{lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}</Link>
        </nav>
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-card">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#0a9d6c] to-[#087f72] text-2xl font-black text-white">
            {(user?.full_name || 'R').trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-black text-[#0b3436]">{user?.full_name}</p>
            <p className="text-[11.5px] text-[#5f7269]">{lang === 'bn' ? 'কাস্টমার আইডি' : 'Customer ID'}: RL-{String(user?.id || 0).padStart(5, '0')} · {t('dash.joinDate')}: {fmtDate(user?.created_at || '', lang)}</p>
            <p className="mt-1 text-[11.5px] font-bold text-[#087f72]">
              {lang === 'bn' ? 'অ্যাকাউন্ট অবস্থা:' : 'Account Status:'} {user?.email_verified ? (lang === 'bn' ? 'যাচাই করা ✓' : 'Verified ✓') : (lang === 'bn' ? 'ইমেইল যাচাই বাকি' : 'Email not verified')}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 text-[14px] font-extrabold text-[#0b3436]">{t('dash.profile')}</h2>
          <form onSubmit={saveProfile} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('auth.fullName')}><input className="input" value={profile.full_name} onChange={e => setProfile(p => ({ ...p, full_name: e.target.value }))} /></Field>
              <Field label={t('auth.email')} hint={user?.email_verified ? '✓ verified' : (lang === 'bn' ? 'যাচাই করা হয়নি' : 'Not verified')}>
                <input className="input" type="email" value={profile.email} onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} />
              </Field>
              <Field label={lang === 'bn' ? 'বর্তমান পাসওয়ার্ড (শুধু email বদলালে)' : 'Current password (only if changing email)'}>
                <PasswordInput className="input" value={profile.current_password} onChange={e => setProfile(p => ({ ...p, current_password: e.target.value }))} autoComplete="current-password" />
              </Field>
              <Field label={t('auth.mobile')} hint={lang === 'bn' ? 'মোবাইল নম্বর পরিবর্তন সাপোর্টের মাধ্যমে' : 'Mobile number changes are handled via support'}>
                <input className="input bg-[#eef6f1]" value={user?.mobile || '—'} disabled />
              </Field>
              <Field label={lang === 'bn' ? 'ডিফল্ট ভাষা' : 'Default Language'}>
                <select className="input" value={lang} onChange={e => setLang(e.target.value as any)}>
                  <option value="bn">বাংলা</option><option value="en">English (EN)</option>
                </select>
              </Field>
            </div>
            <div>
              <p className="text-[12px] font-extrabold text-[#0b3436]">{lang === 'bn' ? 'প্রধান শিপিং ঠিকানা' : 'Primary Shipping Address'}</p>
              {primaryAddr ? (
                <div className="mt-2 flex items-start justify-between gap-3 rounded-xl border border-[#dce8e6] p-3.5">
                  <div className="min-w-0 text-[12.5px] leading-relaxed text-[#47665a]">
                    <p className="font-extrabold text-[#0b3436]">{primaryAddr.category === 'office' ? (lang === 'bn' ? 'অফিস' : 'Office') : (lang === 'bn' ? 'বাসা' : 'Home')} — {primaryAddr.recipient_name}</p>
                    <p>{primaryAddr.phone}</p>
                    <p className="truncate">{primaryAddr.address}{primaryAddr.region ? `, ${primaryAddr.region}` : ''}</p>
                  </div>
                  <span className="flex shrink-0 items-center gap-2">
                    <Link to="/dashboard/addresses" className="text-[11.5px] font-extrabold text-[#087f72] hover:underline">{lang === 'bn' ? 'বদলান' : 'Edit'}</Link>
                    {!!primaryAddr.is_default_shipping && <span className="rounded-md bg-[#eef6f1] px-2 py-0.5 text-[10px] font-extrabold text-[#47665a]">Default</span>}
                  </span>
                </div>
              ) : (
                <p className="mt-2 text-[12.5px] font-semibold text-[#7d8f86]">{lang === 'bn' ? 'এখনো কোনো ঠিকানা সেভ করা নেই।' : 'No saved address yet.'}</p>
              )}
              <Link to="/dashboard/addresses" className="mt-2.5 inline-block rounded-lg border border-[#dce8e6] px-3.5 py-2 text-[12px] font-extrabold text-[#087f72] hover:border-[#087f72]">
                + {lang === 'bn' ? 'নতুন ঠিকানা যোগ করুন' : 'Add New Address'}
              </Link>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#eef3f0] pt-3">
              <button type="button" onClick={() => setProfile({ full_name: user?.full_name || '', email: user?.email || '', current_password: '' })}
                className="rounded-xl px-4 py-2 text-[12px] font-bold text-[#47665a] hover:bg-[#eef6f1]">{lang === 'bn' ? 'বাতিল' : 'Cancel'}</button>
              <button className="flex items-center gap-1.5 rounded-xl bg-[#087f72] px-5 py-2.5 text-[12.5px] font-extrabold text-white"><Save size={13} /> {lang === 'bn' ? 'পরিবর্তন সেভ করুন' : 'Save Changes'}</button>
            </div>
            {msg1 && <p className="text-[11.5px] font-semibold text-[#087f72]">{msg1}</p>}
          </form>
        </section>

        <section id="payment-methods" className="scroll-mt-32 rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-[#0b3436]"><Wallet size={15} className="text-[#087f72]" /> {t('dash.paymentNumbers')}</h2>
          <p className="mb-3 rounded-xl bg-[#eef6f1] p-2.5 text-[11px] leading-relaxed text-[#5f7269]">
            {lang === 'bn' ? 'পেমেন্ট নম্বর পরিবর্তন লগ করা হয় এবং ক্যাশব্যাক উইথড্র এই নম্বরেই হয়।' : 'Payment-number changes are logged, and cashback withdrawals are paid to this number.'}
          </p>
          <form onSubmit={savePay} className="space-y-3">
            <Field label={t('auth.payName')}><input className="input" inputMode="tel" value={pay.pay_number} onChange={e => setPay(p => ({ ...p, pay_number: e.target.value }))} required /></Field>
            <Field label={t('auth.confirmPay')}><input className="input" inputMode="tel" value={pay.confirm_pay_number} onChange={e => setPay(p => ({ ...p, confirm_pay_number: e.target.value }))} required /></Field>
            <Field label={lang === 'bn' ? 'বর্তমান পাসওয়ার্ড (নম্বর বদলালে লাগবে)' : 'Current password (required to change number)'}>
              <PasswordInput className="input" value={pay.current_password} onChange={e => setPay(p => ({ ...p, current_password: e.target.value }))} autoComplete="current-password" />
            </Field>
            <div className="flex gap-2">
              {(['bkash', 'rocket'] as const).map(v => (
                <button type="button" key={v} onClick={() => setPay(p => ({ ...p, pay_type: v }))}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold capitalize ${pay.pay_type === v ? 'border-[#087f72] bg-[#e8f4f1] text-[#0b3436]' : 'border-[#dce8df] text-[#5f7269]'}`}>{v}</button>
              ))}
            </div>
            <button className="rounded-xl bg-[#087f72] px-4 py-2 text-[12px] font-bold text-white">{t('c.save')}</button>
            {msg2 && <p className="text-[11.5px] font-semibold text-[#087f72]">{msg2}</p>}
            {err2 && <p className="text-[11.5px] font-semibold text-red-600">{err2}</p>}
          </form>
        </section>
      </div>
    </div>
  );
}
