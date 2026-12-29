import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BadgeCheck, CheckCircle2, Headset, Lock, Mail, ShieldCheck, ShoppingBag, ShoppingCart, Store, User, Users, Zap } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { useAuth } from '../lib/store';
import { Field, Logo, PasswordInput, TrustNote } from '../components/ui';
import { isResellerHost } from '../lib/host';

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const { t, lang } = useLang();
  const { user, login, refresh, setUser } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const rawNext = sp.get('next') || '/'; const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
  const reason = sp.get('reason');

  const [form, setForm] = useState({
    full_name: '', email: localStorage.getItem('lnx_remember_email') || '', mobile: '', password: '', confirm_password: '',
    pay_number: '', confirm_pay_number: '', pay_type: 'bkash', referral_code: sp.get('ref') || ''
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [verify, setVerify] = useState<{ demo: boolean; code?: string; required?: boolean } | null>(null);
  const [vcode, setVcode] = useState('');
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotErr, setForgotErr] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNext, setForgotNext] = useState('');
  const [forgotConfirm, setForgotConfirm] = useState('');
  const [forgotDone, setForgotDone] = useState(false);
  const [forgotResetErr, setForgotResetErr] = useState('');
  const [forgotResetBusy, setForgotResetBusy] = useState(false);
  /* Login reference tabs (16928_0_njdp): one account, tab only picks
     where you land — Customer dashboard or Publisher portal. */
  /* Arriving from the publisher website entry (or publisher subdomain)
     preselects the Publisher tab and lands in the panel after login. */
  const isPublisherOrderNext = next.startsWith('/reseller/order/');
  const isPublisherNext = next === '/reseller' || next.startsWith('/reseller?') ||
    (next.startsWith('/reseller/') && !isPublisherOrderNext);
  const [roleTab, setRoleTab] = useState<'customer' | 'reseller'>(
    !isPublisherOrderNext && (isResellerHost() || isPublisherNext) ? 'reseller' : 'customer');
  const [remember, setRemember] = useState(() => !!localStorage.getItem('lnx_remember_email'));

  const sendForgot = async () => {
    setForgotErr(''); setForgotBusy(true);
    try {
      await api.post('/api/auth/forgot-password', { email: forgotEmail });
      setForgotSent(true);
    } catch (e: any) {
      const msg = e instanceof ApiError ? (e.data?.error || '') : '';
      setForgotErr(msg === 'email_not_configured' || msg === 'email_failed' ? t('auth.forgotNote') : (msg || t('c.error')));
    } finally { setForgotBusy(false); }
  };

  const submitForgotReset = async () => {
    setForgotResetErr(''); setForgotResetBusy(true);
    try {
      await api.post('/api/auth/reset-password', { email: forgotEmail, code: forgotCode, next: forgotNext, confirm: forgotConfirm });
      setForgotDone(true);
    } catch (e: any) {
      setForgotResetErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setForgotResetBusy(false); }
  };

  useEffect(() => {
    if (user && !verify) {
      if (next.startsWith('/go/')) window.location.href = next;
      else nav(next !== '/' ? next : (mode === 'login' && roleTab === 'reseller' ? '/reseller' : next), { replace: true });
    }
  }, [user, verify]); // eslint-disable-line

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (remember) localStorage.setItem('lnx_remember_email', form.email);
      else localStorage.removeItem('lnx_remember_email');
      await login(form.email, form.password);
    } catch (e: any) {
      setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setBusy(false); }
  };

  const doRegister = async (e: React.FormEvent) => {
    e.preventDefault(); setErrs({}); setErr(''); setBusy(true);
    try {
      const r = await api.post<{ user: any; verification: { required: boolean; demo_mode: boolean; code?: string } }>('/api/auth/register', form);
      setUser(r.user);
      if (r.verification?.required) setVerify({ demo: r.verification.demo_mode, code: r.verification.code });
      else if (next.startsWith('/go/')) window.location.href = next;
      else nav(next, { replace: true });
    } catch (e: any) {
      if (e instanceof ApiError && e.data?.errors) setErrs(e.data.errors);
      else setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { setBusy(false); }
  };

  const submitVerify = async () => {
    setErr(''); setBusy(true);
    try {
      await api.post('/api/auth/verify-email', { code: vcode });
      await refresh();
      if (next.startsWith('/go/')) window.location.href = next;
      else nav(next, { replace: true });
    } catch (e: any) { setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error')); }
    finally { setBusy(false); }
  };

  if (verify) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center bg-[#eef4f3] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-[#d9e3df] bg-white p-6 shadow-lift sm:p-8">
          <div className="mb-5 flex justify-center"><Logo /></div>
          <h1 className="text-center text-xl font-extrabold tracking-tight text-[#0b3436]">{t('auth.verifyTitle')}</h1>
          <p className="mt-1 text-center text-[13px] text-[#52666a]">{t('auth.verifySub')}</p>
          {verify.demo && verify.code && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#fef8f2] p-3 text-[12px] font-medium text-[#065f56]">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {t('auth.demoCode', { code: verify.code })}
            </div>
          )}
          <div className="mt-5 space-y-3">
            <Field label={t('auth.verifyCode')}>
              <input className="input text-center font-mono text-lg tracking-[.4em]" inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" maxLength={6} value={vcode} onChange={e => setVcode(e.target.value.replace(/\D/g, ''))} />
            </Field>
            {err && <p className="text-[12px] font-semibold text-red-600">{err}</p>}
            <button onClick={submitVerify} disabled={busy || vcode.length !== 6}
              className="w-full rounded-xl bg-[#087f72] py-3 text-sm font-bold text-white transition hover:bg-[#065f56] disabled:opacity-50">{t('auth.verify')}</button>
            <button onClick={() => nav(next.startsWith('/go/') ? next : '/dashboard')} className="w-full text-[12px] font-semibold text-[#6b7f83] hover:text-[#52666a]">
              {lang === 'bn' ? 'এখনই করে নিন — পরে যাচাই করুন' : 'Skip for now — verify later from your dashboard'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-[#f4f7f7] px-4 py-8 sm:py-12">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#dce8e6] bg-white shadow-xl shadow-[#075e59]/10 md:grid-cols-2">
        <div className="relative hidden flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#eef8f4] to-[#e2f2ec] p-10 text-center md:flex">
          {/* shop illustration (reference) — icons only, no face */}
          <div className="relative" aria-hidden>
            <div className="mx-auto grid h-44 w-36 place-items-center rounded-[28px] border-2 border-[#0b3436]/70 bg-white shadow-lg">
              <div className="absolute -top-3 left-1/2 flex -translate-x-1/2 overflow-hidden rounded-t-xl">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span key={i} className={`h-6 w-7 rounded-b-full ${i % 2 ? 'bg-white ring-1 ring-[#0b3436]/20' : 'bg-[#087f72]'}`} />
                ))}
              </div>
              <ShoppingCart size={54} className="text-[#0b3436]" strokeWidth={1.6} />
              <span className="mt-3 h-2.5 w-16 rounded-full bg-[#087f72]" />
            </div>
            <span className="absolute -left-16 bottom-2 grid h-14 w-12 place-items-center rounded-b-xl rounded-t-md bg-[#f4c542] text-[#0b3436] shadow"><ShoppingBag size={22} /></span>
            <span className="absolute -right-14 bottom-2 grid h-14 w-12 place-items-center rounded-b-xl rounded-t-md bg-[#087f72] text-white shadow"><ShoppingBag size={22} /></span>
            <span className="absolute -right-16 top-2 grid h-9 w-9 place-items-center rounded-full bg-[#f4c542] text-[15px] font-black text-[#0b3436] shadow">৳</span>
            <span className="absolute -left-16 top-6 grid h-9 w-11 place-items-center rounded-xl bg-white text-[#087f72] shadow ring-1 ring-black/5"><BadgeCheck size={20} /></span>
          </div>
          <h2 className="mt-10 text-[26px] font-black tracking-tight text-[#0b3436]">
            {lang === 'bn' ? 'RibhLife-এ আবার স্বাগতম!' : 'Welcome Back to RibhLife!'}
          </h2>
          <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-[#33565a]">
            {lang === 'bn'
              ? 'নিজের কেনাকাটা, অর্ডার ট্র্যাকিং আর পাবলিশার আয় — সব এক অ্যাকাউন্টে।'
              : 'Access your personalized shopping experience, track orders, and explore publisher earnings.'}
          </p>
          <ul className="mt-6 space-y-2.5 text-left text-[13.5px] font-semibold text-[#0b3436]">
            {[
              { icon: ShieldCheck, text: lang === 'bn' ? 'নিরাপদ পাসওয়ার্ড (হ্যাশ করা)' : 'Secure hashed password' },
              { icon: Headset, text: lang === 'bn' ? 'সাপোর্ট: ribhlife@gmail.com' : 'Support: ribhlife@gmail.com' },
              { icon: Zap, text: lang === 'bn' ? 'দ্রুত ও নিরাপদ চেকআউট' : 'Fast & Secure Checkout' },
            ].map(x => (
              <li key={x.text} className="flex items-center gap-2.5">
                <CheckCircle2 size={17} className="shrink-0 text-[#087f72]" />{x.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 sm:p-10">
          <div className="mb-5 md:hidden"><Logo /></div>
          {reason === 'affiliate_login' && (
            <div className="mb-4 rounded-xl bg-[#fef8f2] p-3 text-[12px] font-medium leading-relaxed text-[#0b3436]">
              🔒 {t('auth.affiliateLoginReason')}
            </div>
          )}
          {sp.get('admin') && (
            <div className="mb-4 rounded-xl bg-[#f4f7f7] p-3 text-[12px] font-semibold text-[#0b3436]">🔒 {t('a.restricted')}</div>
          )}
          <h1 className="text-center text-[24px] font-black tracking-tight text-[#0b3436]">
            {mode === 'login' ? (lang === 'bn' ? 'আপনার অ্যাকাউন্টে লগইন করুন' : 'Login to Your Account') : t('auth.registerTitle')}
          </h1>
          <p className="mt-1 text-center text-[13px] text-[#5b7377]">
            {mode === 'login' ? (lang === 'bn' ? 'আবার স্বাগতম! নিচে আপনার তথ্য দিন' : 'Welcome back! Please enter your details below') : t('auth.registerSub')}
          </p>
          {mode === 'login' && !forgot && (
            <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-[#dce8e6] bg-[#f4f7f7] p-1" role="tablist" aria-label="Login type">
              {([
                { k: 'customer', icon: User, label: lang === 'bn' ? 'কাস্টমার লগইন' : 'Customer Login' },
                { k: 'reseller', icon: Users, label: lang === 'bn' ? 'পাবলিশার লগইন' : 'Publisher Login' },
              ] as const).map(x => (
                <button key={x.k} type="button" role="tab" aria-selected={roleTab === x.k}
                  onClick={() => setRoleTab(x.k)}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-[13.5px] font-extrabold transition ${
                    roleTab === x.k ? 'bg-[#087f72] text-white shadow' : 'text-[#33565a] hover:bg-white'}`}>
                  <x.icon size={16} />{x.label}
                </button>
              ))}
            </div>
          )}

          {mode === 'login' ? (
            forgot ? (
              <div className="mt-5 space-y-2 rounded-xl border border-[#d9e3df] bg-[#eef4f3]/60 p-3">
                <h2 className="text-[15px] font-extrabold text-[#0b3436]">{t('auth.forgot')}</h2>
                {forgotDone ? (
                  <p className="text-[12px] font-semibold leading-relaxed text-[#065f56]">{t('auth.resetDone')}</p>
                ) : forgotSent ? (
                  <>
                    <p className="text-[12px] font-semibold leading-relaxed text-[#065f56]">{t('auth.forgotSent')}</p>
                    <Field label={t('auth.resetCode')}><input className="input text-center font-mono text-lg tracking-[.4em]" inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" maxLength={6} value={forgotCode} onChange={e => setForgotCode(e.target.value.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '').slice(0, 6))} /></Field>
                    <Field label={t('c.password')}><PasswordInput className="input" minLength={8} required autoComplete="new-password" value={forgotNext} onChange={e => setForgotNext(e.target.value)} /></Field>
                    <Field label={t('c.confirmPassword')}><PasswordInput className="input" minLength={8} required autoComplete="new-password" value={forgotConfirm} onChange={e => setForgotConfirm(e.target.value)} /></Field>
                    {forgotResetErr && <p className="text-[11.5px] font-semibold leading-relaxed text-red-600">{forgotResetErr}</p>}
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={submitForgotReset} disabled={forgotResetBusy || forgotCode.length !== 6 || !forgotNext} className="rounded-xl bg-[#0b3436] px-4 py-2 text-[12px] font-bold text-white disabled:opacity-60">{forgotResetBusy ? t('c.loading') : t('auth.resetSave')}</button>
                      <button type="button" onClick={sendForgot} disabled={forgotBusy} className="text-[12px] font-semibold text-[#52666a] hover:underline disabled:opacity-60">{t('auth.resend')}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <Field label={t('auth.email')}><input className="input" type="email" required value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} /></Field>
                    {forgotErr && <p className="text-[11.5px] font-semibold leading-relaxed text-red-600">{forgotErr}</p>}
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={sendForgot} disabled={forgotBusy || !forgotEmail} className="rounded-xl bg-[#0b3436] px-4 py-2 text-[12px] font-bold text-white disabled:opacity-60">{forgotBusy ? t('c.loading') : t('auth.forgotSend')}</button>
                      <button type="button" onClick={() => setForgot(false)} className="text-[12px] font-semibold text-[#52666a] hover:underline">{t('auth.forgotBack')}</button>
                    </div>
                  </>
                )}
                <button type="button" onClick={() => setForgot(false)} className="text-[12px] font-semibold text-[#52666a] hover:underline">{t('auth.forgotBack')}</button>
              </div>
            ) : (
            <form onSubmit={doLogin} className="mt-6 space-y-4">
              <Field label={lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[#5b7377]" />
                  <input className="input !rounded-xl !py-3 !pl-10" type="email" required autoComplete="email"
                    placeholder="e.g., customer@email.com" value={form.email} onChange={e => set('email', e.target.value)} />
                </div>
              </Field>
              <Field label={t('c.password')}>
                <div className="relative">
                  <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[#5b7377]" />
                  <PasswordInput className="input !rounded-xl !py-3 !pl-10" required autoComplete="current-password"
                    placeholder={lang === 'bn' ? 'পাসওয়ার্ড দিন' : 'Enter password'} value={form.password} onChange={e => set('password', e.target.value)} />
                </div>
              </Field>
              <div className="flex items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-[#33565a]">
                  <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#087f72]" />
                  {lang === 'bn' ? 'মনে রাখুন' : 'Remember me'}
                </label>
                <button type="button" onClick={() => { setForgotEmail(form.email); setForgotSent(false); setForgotErr(''); setForgotCode(''); setForgotNext(''); setForgotConfirm(''); setForgotDone(false); setForgotResetErr(''); setForgot(v => !v); }}
                  className="text-[13px] font-bold text-[#087f72] hover:underline">{t('auth.forgot')}</button>
              </div>
              {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
              <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#087f72] py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/25 transition hover:bg-[#087f72] active:scale-[.98] disabled:opacity-60">
                {busy ? t('c.loading') : <>{lang === 'bn' ? 'লগইন করুন' : 'Log In'} <ArrowRight size={17} /></>}
              </button>
            </form>
            )
          ) : (
            <form onSubmit={doRegister} className="mt-5 space-y-3">
              <Field label={t('auth.fullName')} error={errs.full_name}><input className={`input ${errs.full_name ? 'input-err' : ''}`} required value={form.full_name} onChange={e => set('full_name', e.target.value)} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('auth.email')} error={errs.email}><input className={`input ${errs.email ? 'input-err' : ''}`} type="email" required autoComplete="email" value={form.email} onChange={e => set('email', e.target.value)} /></Field>
                <Field label={t('auth.mobile')} error={errs.mobile}><input className={`input ${errs.mobile ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" required value={form.mobile} onChange={e => set('mobile', e.target.value)} /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t('c.password')} error={errs.password}>
                  <PasswordInput className={`input ${errs.password ? 'input-err' : ''}`} minLength={8} required autoComplete="new-password" value={form.password} onChange={e => set('password', e.target.value)} />
                </Field>
                <Field label={t('c.confirmPassword')} error={errs.confirm_password}>
                  <PasswordInput className={`input ${errs.confirm_password ? 'input-err' : ''}`} minLength={8} required autoComplete="new-password" value={form.confirm_password} onChange={e => set('confirm_password', e.target.value)} />
                </Field>
              </div>
              <div className="rounded-xl border border-[#d9e3df] bg-[#eef4f3]/60 p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#52666a]">{lang === 'bn' ? 'পেমেন্ট তথ্য (ঐচ্ছিক)' : 'Payment details (optional)'}</p>
                <p className="mb-2 text-[11px] leading-relaxed text-[#6b7f83]">{lang === 'bn' ? 'এখন না দিলে পরে প্রোফাইল থেকে বা উইথড্র করার সময় দিতে পারবেন।' : 'You can add this later from your profile or when you withdraw.'}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field label={t('auth.payName')} error={errs.pay_number}><input className={`input ${errs.pay_number ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" value={form.pay_number} onChange={e => set('pay_number', e.target.value)} /></Field>
                  <Field label={t('auth.confirmPay')} error={errs.confirm_pay_number}><input className={`input ${errs.confirm_pay_number ? 'input-err' : ''}`} inputMode="tel" placeholder="01XXXXXXXXX" value={form.confirm_pay_number} onChange={e => set('confirm_pay_number', e.target.value)} /></Field>
                </div>
                <div className="mt-2 flex gap-2">
                  {(['bkash', 'rocket'] as const).map(v => (
                    <button type="button" key={v} onClick={() => set('pay_type', v)}
                      className={`rounded-lg border px-3 py-1.5 text-[12px] font-bold capitalize ${form.pay_type === v ? 'border-[#0b3436] bg-white text-[#0b3436]' : 'border-[#d9e3df] text-[#52666a]'}`}>{v}</button>
                  ))}
                </div>
              </div>
              <Field label={t('auth.referralOpt')} error={errs.referral_code}>
                <input className={`input ${errs.referral_code ? 'input-err' : ''}`} value={form.referral_code} onChange={e => set('referral_code', e.target.value.trim())} placeholder="RibhLife123456" />
              </Field>
              <p className="text-[11px] text-[#6b7f83]">{t('auth.onePerMobile')}</p>
              {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
              <button disabled={busy} className="w-full rounded-xl bg-[#087f72] py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[#087f72]/25 transition hover:bg-[#087f72] disabled:opacity-60">
                {busy ? t('c.loading') : t('nav.register')}
              </button>
            </form>
          )}

          {/* Google Sign-In removed: no OAuth credentials exist on this
              deployment, so the button only showed "setup required" and did
              nothing when clicked. Email + password sign-in is the way in. */}

          <p className="mt-5 text-center text-[13px] text-[#52666a]">
            {mode === 'login' ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
            <Link to={`${mode === 'login' ? '/register' : '/login'}${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-extrabold text-[#087f72] underline underline-offset-2 hover:text-[#075e59]">
              {mode === 'login' ? (lang === 'bn' ? 'এখনই রেজিস্টার করুন' : 'Register Now') : t('nav.login')}
            </Link>
          </p>
          <div className="mt-4"><TrustNote>{lang === 'bn' ? 'আপনার পাসওয়ার্ড scrypt দিয়ে হ্যাশ করা হয় — কখনো প্লেইনটেক্সটে সংরক্ষণ হয় না।' : 'Your password is hashed with scrypt — never stored in plaintext.'}</TrustNote></div>
        </div>
      </div>
    </div>
  );
}
