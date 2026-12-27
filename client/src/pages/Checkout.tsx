import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CUSTOMER_CASHBACK_ENABLED } from '../lib/features';
import { Link, useNavigate } from 'react-router-dom';
import { Banknote, Check, CheckCircle2, ChevronRight, Clock, Copy, Hash, Info, MapPin, Minus, Plus, ShieldCheck, Store, Truck, Wallet, XCircle } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLang } from '../i18n';
import { cartItemKey, clearCheckoutSelection, getCheckoutSelection, revalidateCartItems, useAuth, useCart } from '../lib/store';
import { useSite } from '../lib/site';
import { Field, ImageWithFallback, LogoMark, Price, } from '../components/ui';
import { SavedAddress, addressLine, areaFromRegion } from '../components/AddressForm';

export default function Checkout() {
  const { t, fmt, lang } = useLang();
  const { user } = useAuth();
  const bn = lang === 'bn';
  const cart = useCart();
  const site = useSite();
  const nav = useNavigate();

  /* Selected-only checkout (CartPage tick-boxes / Buy Now): order only
     the handed-over keys; everything else stays in the cart. No stored
     selection (direct visit) = whole cart, as before. A selection that
     matches nothing is stale — drop it and use the whole cart. */
  const [selectedKeys] = useState<string[] | null>(() => getCheckoutSelection());
  const items = useMemo(() => {
    if (!selectedKeys) return cart.items;
    const picked = cart.items.filter(it => selectedKeys.includes(cartItemKey(it)));
    return picked.length ? picked : cart.items;
  }, [cart.items, selectedKeys]);
  const subtotal = useMemo(() => items.reduce((sum, i) => sum + i.price * i.qty, 0), [items]);
  const itemCount = useMemo(() => items.reduce((n, i) => n + i.qty, 0), [items]);

  const [ship, setShip] = useState({ name: '', phone: '', address: '', area: 'dhaka', region: '', landmark: '', category: 'home' as 'home' | 'office' });
  /* Auth resolves after first render: prefill when the user arrives,
     but never overwrite anything the customer already typed. */
  const shipTouched = useRef(false);
  const editShip = (patch: Partial<typeof ship>) => { shipTouched.current = true; setShip(x => ({ ...x, ...patch })); };
  useEffect(() => {
    if (!user) return;
    setShip(x => ({
      ...x,
      name: x.name || user.full_name || '',
      phone: x.phone || user.mobile || ''
    }));
    setPayNumber(v => v || user.pay_number || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddrId, setSelectedAddrId] = useState<number | null>(null);
  const [editAddr, setEditAddr] = useState(true);

  const applyAddress = (a: SavedAddress) => {
    setSelectedAddrId(a.id);
    setShip({ name: a.recipient_name, phone: a.phone, address: addressLine(a), area: areaFromRegion(a.region), region: a.region, landmark: a.landmark || '', category: a.category });
    setEditAddr(false);
  };
  // Saved addresses from the account: default shipping one is pre-selected.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api.get<any>('/api/addresses').then(r => {
      if (cancelled) return;
      const list: SavedAddress[] = r.addresses || [];
      setAddresses(list);
      const def = list.find(a => a.is_default_shipping) || list[0];
      /* Auto-apply only if the customer hasn't started typing. */
      if (def && !shipTouched.current) applyAddress(def);
    }).catch(() => { /* checkout still works with the form */ });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  const [payMethod, setPayMethod] = useState<'bkash' | 'cod'>('cod');
  const [trxId, setTrxId] = useState('');
  const [payNumber, setPayNumber] = useState('');
  const [voucher, setVoucher] = useState('');
  const [voucherApplied, setVoucherApplied] = useState<{ code: string; discount: number } | null>(null);
  const [voucherErr, setVoucherErr] = useState('');
  // An applied voucher survives navigating away and back within the same
  // tab session (sessionStorage). Only the CODE is stored — the discount is
  // always re-validated against the current cart subtotal on restore, and
  // the server re-computes it again at order time, so a stale amount can
  // never be charged.
  const VOUCHER_KEY = 'ribhlife-voucher';
  const voucherRestored = useRef(false);
  useEffect(() => {
    if (voucherRestored.current || !items.length) return;
    voucherRestored.current = true;
    let code = '';
    try { code = sessionStorage.getItem(VOUCHER_KEY) || ''; } catch { /* ignore */ }
    if (!code) return;
    setVoucher(code);
    const q = `code=${encodeURIComponent(code)}&spend=${subtotal}`;
    api.get<any>('/api/public/voucher?' + q).then(r => {
      if (r?.valid && Number(r.discount || 0) > 0) setVoucherApplied({ code: r.code, discount: Number(r.discount) });
      else { try { sessionStorage.removeItem(VOUCHER_KEY); } catch { /* ignore */ } }
    }).catch(() => { /* leave the voucher box empty on restore failure */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Applied voucher follows the (selected) cart: qty/price changes
     re-validate the discount; if it no longer applies, clear it. */
  const appliedCode = voucherApplied?.code;
  useEffect(() => {
    if (!appliedCode) return;
    if (subtotal <= 0) {
      setVoucherApplied(null);
      try { sessionStorage.removeItem(VOUCHER_KEY); } catch { /* ignore */ }
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api.get<any>(`/api/public/voucher?code=${encodeURIComponent(appliedCode)}&spend=${subtotal}`)
        .then(r => {
          if (cancelled) return;
          if (r?.valid && Number(r.discount || 0) > 0) {
            setVoucherApplied(a => (a && a.code === appliedCode && a.discount !== Number(r.discount)
              ? { code: appliedCode, discount: Number(r.discount) } : a));
          } else {
            setVoucherApplied(null);
            try { sessionStorage.removeItem(VOUCHER_KEY); } catch { /* ignore */ }
            setVoucherErr(bn ? 'কার্ট বদলানোয় ভাউচারটি আর প্রযোজ্য নয়।' : 'That voucher no longer applies to this cart.');
          }
        })
        .catch(() => { /* transient: keep shown discount, server re-checks */ });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal, appliedCode]);

  /* Live price/stock revalidation of the whole cart once on entry
     (unselected lines too, so the cart left behind is fresh). Stale
     out-of-stock/gone lines drop, qty clamps; network errors keep
     everything (guest flow never breaks), server re-checks at order. */
  const revalidated = useRef(false);
  useEffect(() => {
    if (revalidated.current || !cart.items.length) return;
    revalidated.current = true;
    revalidateCartItems(cart.items).then(r => {
      if (r.changed) cart.replaceItems(r.items);
    }).catch(() => { /* keep cart as-is */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [note, setNote] = useState('');
  const [step, setStep] = useState<'checkout' | 'payment'>('checkout');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; paymentCode?: string; orderCode?: string; status: string; advance?: number; method?: string; number?: string; phone?: string } | null>(null);
  const [waitTrx, setWaitTrx] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const copyVal = async (key: string, val: string) => { try { await navigator.clipboard.writeText(val); setCopiedKey(key); setTimeout(() => setCopiedKey(''), 2000); } catch { /* clipboard unavailable */ } };
  const smsAuto = !!site?.settings.sms_auto_enabled;
  // All gallery photos per checkout product, so the customer can see
  // exactly what they are ordering (Huzaif: checkout sob chobi gallery).
  const [galleries, setGalleries] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<Record<string, string>>({});
  useEffect(() => {
    const slugs = [...new Set(items.map(i => i.slug).filter(Boolean))];
    slugs.forEach(slug => {
      api.get<any>(`/api/products/${slug}`).then(r => {
        const imgs = [...new Set([...(r.images || []), r.image].filter(Boolean))];
        if (imgs.length) setGalleries(g => ({ ...g, [slug]: imgs }));
      }).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.map(i => i.slug).join(',')]);

  // Waiting screen: poll until the payment SMS auto-confirms the order.
  useEffect(() => {
    if (!done || !['awaiting_payment', 'payment_verification'].includes(done.status)) return;
    const iv = setInterval(async () => {
      try {
        const url = done.paymentCode ? `/api/payment-sessions/${done.paymentCode}/verify-sms` : `/api/orders/${done.code}/verify-sms`;
        const r = await api.post<any>(url, { phone: done.phone });
        if (r.status) setDone(d => d ? { ...d, status: r.status, orderCode: r.order_code || d.orderCode, code: r.order_code || d.code } : d);
      } catch { /* keep waiting */ }
    }, 5000);
    return () => clearInterval(iv);
  }, [done?.code, done?.status, done?.paymentCode]);

  const delivery = ship.area === 'dhaka' ? (site?.settings.delivery_dhaka ?? 60) : (site?.settings.delivery_outside ?? 120);
  const discount = voucherApplied?.discount || 0;
  const total = Math.max(0, subtotal - discount) + delivery;
  const advance = payMethod === 'cod' ? 0 : delivery;
  const payNum = payMethod === 'bkash' ? (site?.settings.payment_numbers?.bkash?.number || '') : '';

  const applyVoucher = async () => {
    setVoucherErr('');
    if (!voucher.trim()) return;
    // Send the cart subtotal so the server can return the EXACT money off
    // (a flat "৳50 off" voucher cannot be computed without it).
    try {
      const q = `code=${encodeURIComponent(voucher.trim())}&spend=${subtotal}`;
      const r = await api.get<any>('/api/public/voucher?' + q).catch(() => null);
      if (!r) { setVoucherErr(lang === 'bn' ? 'ভাউচার যাচাই করা যায়নি — আবার চেষ্টা করুন।' : 'Could not check the voucher — please try again.'); return; }
      if (!r.valid) {
        if (r.reason === 'not_found') setVoucherErr(lang === 'bn' ? 'এই কোডটি নেই।' : 'That voucher code does not exist.');
        else if (r.reason === 'expired') setVoucherErr(lang === 'bn' ? 'এই ভাউচারের মেয়াদ শেষ।' : 'That voucher has expired.');
        else if (r.reason === 'min_spend') setVoucherErr(lang === 'bn' ? `সর্বনিম্ন ৳${r.min_spend} অর্ডার লাগবে।` : `This voucher needs a minimum order of ৳${r.min_spend}.`);
        else setVoucherErr(t('cart.voucherInvalid'));
        return;
      }
      const off = Number(r.discount || 0);
      if (!off) { setVoucherErr(lang === 'bn' ? 'এই অর্ডারে এই ভাউচার কোনো ছাড় দেয় না।' : 'This voucher gives no discount on this order.'); return; }
      setVoucherApplied({ code: r.code, discount: off });
      try { sessionStorage.setItem(VOUCHER_KEY, r.code); } catch { /* ignore */ }
    } catch {
      setVoucherErr(lang === 'bn' ? 'ভাউচার যাচাই করা যায়নি।' : 'Could not check the voucher.');
    }
  };

  const placing = useRef(false);
  const placeOrder = async () => {
    if (placing.current) return; // double-tap guard
    setErr('');
    if (!user) { window.location.href = '/login?next=/checkout'; return; }
    if (!ship.name.trim()) { setErr('আপনার নাম দিন। / Enter your name.'); return; }
    if (!/^01[3-9]\d{8}$/.test(ship.phone.replace(/[^\d]/g,'').slice(-11))) { setErr('সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)। / Enter a valid mobile number.'); return; }
    if (!ship.address.trim()) { setErr('আপনার ঠিকানা দিন। / Enter your address.'); return; }
    if (!items.length) { setErr(bn ? 'কার্ট খালি।' : 'Your cart is empty.'); return; }
    placing.current = true;
    setBusy(true);
    try {
      const r = await api.post<{ order_code?: string; payment_code?: string; status: string; advance?: number }>('/api/checkout', {
        items: items.map(i => ({ productId: i.productId, qty: i.qty, variant: i.variant })),
        ship: { name: ship.name, phone: ship.phone, address: ship.address, area: ship.area },
        pay_method: payMethod,
        customer_note: note || undefined, voucher_code: voucherApplied?.code
      });
      /* Remove only the ordered lines — unselected items stay in cart. */
      cart.removeMany(items.map(cartItemKey));
      clearCheckoutSelection();
      try { sessionStorage.removeItem(VOUCHER_KEY); } catch { /* ignore */ }
      setDone({ code: r.payment_code || r.order_code || '', paymentCode: r.payment_code, orderCode: r.order_code || undefined, status: r.status, advance: r.advance ?? advance, method: payMethod, number: payNum, phone: ship.phone });
    } catch (e: any) {
      setErr(e instanceof ApiError ? (e.data?.error || t('c.error')) : t('c.error'));
    } finally { placing.current = false; setBusy(false); }
  };

  if (done) {
    const awaiting = ['awaiting_payment', 'payment_verification'].includes(done.status) && done.method === 'bkash';
    const expired = ['expired', 'cancelled'].includes(done.status) && done.method === 'bkash';
    const confirmed = done.status === 'confirmed';
    const stepRow = (n: number, icon: React.ReactNode, label: string, value: string, copyKey: string, copyText: string) => (
      <div className="flex items-center gap-3 rounded-2xl bg-[#f2f8f6] px-3.5 py-3">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#087f72] shadow-sm">
          {icon}
          <span className="absolute -right-1 -top-1 grid h-4.5 w-4.5 place-items-center rounded-full bg-[#e2136e] text-[10px] font-black text-white" style={{height:18,width:18}}>{n}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold text-[#6b7f83]">{label}</span>
          <span className="block break-all font-mono text-[19px] font-black leading-tight tracking-tight text-[#0b3436]">{value}</span>
        </span>
        <button type="button" onClick={() => copyVal(copyKey, copyText)}
          className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-2 text-[12px] font-extrabold text-white transition ${copiedKey === copyKey ? 'bg-[#0a9d6c]' : 'bg-[#087f72] active:scale-95'}`}>
          {copiedKey === copyKey ? <><Check size={14} /> কপি হয়েছে</> : <><Copy size={14} /> কপি</>}
        </button>
      </div>
    );
    return (
      <div className="container-app flex flex-col items-center pb-8 pt-5 text-center sm:pt-10">
        <div className="w-full max-w-md">
          {awaiting ? (
            <>
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e2136e] text-[13px] font-black text-white shadow-lg shadow-pink-200">bKash</span>
              <h1 className="mt-3 text-[22px] font-black leading-snug tracking-tight text-[#0b3436]">টাকা পাঠালেই অর্ডার তৈরি হবে</h1>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] font-semibold leading-relaxed text-[#52666a]">
                এখনো কোনো অর্ডার তৈরি হয়নি। টাকা পৌঁছালেই অর্ডার তৈরি হয়ে confirm হবে। নিচের code-টা শুধু টাকা পাঠানোর জন্য।
              </p>
              <div className="mt-4 overflow-hidden rounded-3xl border border-[#d9e3df] bg-white text-left shadow-card">
                <div className="bg-gradient-to-r from-[#0b3436] to-[#087f72] px-5 py-3.5 text-white">
                  <p className="text-[15px] font-extrabold">বিকাশে Send Money করুন</p>
                  <p className="text-[12px] font-medium text-white/80">মাত্র ৩টা জিনিস কপি করে বসালেই হবে</p>
                </div>
                <div className="space-y-2.5 p-4">
                  {stepRow(1, <Wallet size={19} />, 'এই বিকাশ নম্বরে পাঠান', done.number || '', 'num', done.number || '')}
                  {stepRow(2, <Banknote size={19} />, 'ঠিক এই পরিমাণ টাকা পাঠান', fmt(done.advance || 0), 'amt', String(done.advance || ''))}
                  {stepRow(3, <Hash size={19} />, 'Reference-এ এই code-টা লিখুন', done.code, 'ref', done.code)}
                  <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-3 text-[12.5px] font-bold leading-relaxed text-amber-800">
                    <Clock size={16} className="mt-0.5 shrink-0" />
                    <span>টাকা না পাঠালে কোনো অর্ডার হবে না। ২৪ ঘণ্টার মধ্যে টাকা না পাঠালে এই code বাতিল হয়ে যাবে — তখন আবার শুরু করতে হবে।</span>
                  </p>
                  <p className="flex items-center justify-center gap-2.5 py-1 text-[13.5px] font-extrabold text-[#087f72]">
                    <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-[2.5px] border-[#cfe8e2] border-t-[#087f72]" />
                    অপেক্ষা করুন… টাকা এলেই অর্ডার তৈরি হয়ে confirm হবে
                  </p>
                  <p className="flex items-start justify-center gap-1.5 text-center text-[11.5px] font-semibold leading-relaxed text-[#6b7f83]">
                    <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#087f72]" />
                    PIN শুধু নিজের বিকাশ অ্যাপে দেবেন। আমরা কখনো PIN/OTP চাইবো না।
                  </p>
                  <details className="rounded-2xl border border-[#e3ebe8] px-3.5 py-2.5">
                    <summary className="cursor-pointer text-[11.5px] font-bold text-[#6b7f83]">টাকা পাঠিয়েছেন, তবু confirm হয়নি? Transaction ID দিন</summary>
                    <div className="mt-2.5 flex gap-2">
                      <input className="input min-w-0 flex-1 font-mono text-[12.5px]" value={waitTrx} onChange={e => setWaitTrx(e.target.value)} placeholder="TrxID" />
                      <button type="button" className="shrink-0 rounded-xl bg-[#087f72] px-4 text-[12px] font-bold text-white"
                        onClick={async () => { try { const r = await api.post<any>(done.paymentCode ? `/api/payment-sessions/${done.paymentCode}/verify-sms` : `/api/orders/${done.code}/verify-sms`, { trx_id: waitTrx, phone: done.phone }); if (r.status) setDone(d => d ? { ...d, status: r.status, orderCode: r.order_code || d.orderCode, code: r.order_code || d.code } : d); } catch { /* ignore */ } }}>
                        যাচাই করুন</button>
                    </div>
                  </details>
                </div>
              </div>
            </>
          ) : expired ? (
            <>
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-50 text-red-500"><XCircle size={32} /></span>
              <h1 className="mt-4 text-xl font-extrabold tracking-tight text-[#0b3436]">এই payment code বাতিল হয়েছে</h1>
              <p className="mx-auto mt-1.5 max-w-sm text-[13.5px] font-semibold leading-relaxed text-[#52666a]">
                টাকা পাওয়া যায়নি, তাই কোনো অর্ডার তৈরি হয়নি। চাইলে আবার শুরু করুন।
              </p>
            </>
          ) : (
            <>
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#e8f6f3] text-[#087f72]"><CheckCircle2 size={32} /></span>
              <h1 className="mt-4 text-xl font-extrabold tracking-tight text-[#0b3436] sm:text-2xl">
                {confirmed && done.method === 'bkash' ? 'অর্ডার confirm হয়েছে' : t('co.success')}
              </h1>
              <p className="mt-1 text-sm text-[#52666a]">{t('co.successSub', { code: done.orderCode || done.code })}</p>
              <p className="mx-auto mt-3 max-w-md rounded-2xl bg-[#e8f6f3] px-4 py-2.5 text-[12.5px] font-bold text-[#087f72]">
                {confirmed && done.method === 'bkash'
                  ? 'টাকা পৌঁছেছে — পেমেন্ট auto যাচাই হয়ে অর্ডার confirm হয়েছে।'
                  : t('co.codNote')}
              </p>
            </>
          )}
          <div className="mt-5 flex justify-center gap-2">
            {user
              ? <Link to={done.orderCode ? `/dashboard/orders/${done.orderCode}` : '/dashboard/orders'} className="rounded-xl bg-[#0b3436] px-5 py-2.5 text-sm font-bold text-white">{t('dash.orders')}</Link>
              : <Link to={`/login?next=${encodeURIComponent(done.orderCode ? `/dashboard/orders/${done.orderCode}` : '/dashboard/orders')}`} className="rounded-xl bg-[#0b3436] px-5 py-2.5 text-sm font-bold text-white">{bn ? 'লগইন করে অর্ডার দেখুন' : 'Log in to view your order'}</Link>}
            <Link to="/products" className="rounded-xl border border-[#d9e3df] bg-white px-5 py-2.5 text-sm font-bold text-[#52666a]">{t('cart.continue')}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return <div className="container-app py-16 text-center">
      <p className="text-lg font-bold text-[#52666a]">{t('cart.empty')}</p>
      <Link to="/products" className="link mt-3 inline-block">{t('cart.continue')}</Link>
    </div>;
  }

  const cashbackTotal = CUSTOMER_CASHBACK_ENABLED ? items.reduce((a, i) => a + i.cashback * i.qty, 0) : 0;
  const addrFilled = ship.name.trim() && ship.phone.trim() && ship.address.trim();
  const payRows = [
    { v: 'cod' as const, label: t('co.cod'), sub: lang === 'bn' ? 'পণ্য হাতে পেয়ে টাকা দিন' : 'Pay when you receive', badge: <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e8f6f3] text-[#087f72]"><Banknote size={20} /></span> },
    { v: 'bkash' as const, label: t('co.bkash'), sub: (lang === 'bn' ? `ডেলিভারি চার্জ অ্যাডভান্স ${fmt(delivery)}` : `Advance delivery charge ${fmt(delivery)}`) + (smsAuto ? (lang === 'bn' ? ' • অটোমেটিক যাচাই' : ' • auto-verified') : ''), badge: <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e2136e] text-[10px] font-extrabold text-white">bKash</span> },
  ].filter(r => delivery > 0 || r.v === 'cod');

  const goPayment = () => {
    if (!ship.name.trim() || !ship.phone.trim() || !ship.address.trim()) {
      setErr(!ship.name.trim() ? 'আপনার নাম দিন। / Enter your name.' : !ship.phone.trim() ? 'মোবাইল নম্বর দিন। / Enter your mobile number.' : 'আপনার ঠিকানা দিন। / Enter your address.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setErr(''); setStep('payment'); window.scrollTo({ top: 0 });
  };
  const mainAction = step === 'checkout' ? goPayment : placeOrder;
  const mainLabel = step === 'checkout'
    ? (lang === 'bn' ? 'পেমেন্টে যান' : 'Continue to Payment')
    : busy ? t('c.loading') : payMethod === 'cod' ? t('co.placeOrder') : (lang === 'bn' ? 'পেমেন্ট কোড নিন — অগ্রিম পাঠাবেন' : 'Get payment code — advance to send');
  const mainAmount = step === 'payment' && payMethod === 'bkash' ? advance : total;

  return (
    <div className="container-app min-w-0 max-w-full overflow-x-clip pb-24 pt-4 sm:pb-10 sm:pt-6" style={{ maxWidth: 1180 }}>
      <h1 className="mb-2 text-2xl font-extrabold tracking-tight text-[#0b3436] sm:text-3xl">
        {step === 'checkout' ? t('co.title') : (lang === 'bn' ? 'পেমেন্ট' : 'Payment')}
      </h1>
      <ol className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-[#8aa5a2]">
        <li className="text-[#087f72]">1. {lang === 'bn' ? 'শপিং কার্ট' : 'Shopping Cart'} ✓</li><li>→</li>
        <li className={step === 'checkout' ? 'font-extrabold text-[#0b3436]' : 'text-[#087f72]'}>2. {lang === 'bn' ? 'চেকআউট ও শিপিং' : 'Checkout & Shipping'}{step === 'payment' ? ' ✓' : ''}</li><li>→</li>
        <li className={step === 'payment' ? 'font-extrabold text-[#0b3436]' : ''}>3. {lang === 'bn' ? 'পেমেন্ট' : 'Payment'}</li><li>→</li>
        <li>4. {lang === 'bn' ? 'অর্ডার সম্পন্ন' : 'Order Placed'}</li>
      </ol>
      <p className="mb-4 flex items-center gap-2 rounded-xl bg-[#e8f6f3] px-4 py-2.5 text-[12px] font-bold text-[#087f72] ring-1 ring-[#cdeadd]">
        <ShieldCheck size={16} className="shrink-0" />
        <span className="truncate">{lang === 'bn' ? 'ক্যাশ অন ডেলিভারি • ৭ দিনের রিটার্ন • নিরাপদ পেমেন্ট' : 'Cash on Delivery • 7-Day Return • Safe Payment'}</span>
      </p>

      {/* Reference two-column desktop; stacked on mobile, no overflow */}
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
        {step === 'checkout' ? (<>
        {/* delivery address */}
        <section className="rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-start gap-2">
            <MapPin size={18} className="mt-0.5 shrink-0 text-[#0b3436]" />
            <div className="min-w-0 flex-1">
              {addrFilled && !editAddr ? (
                <>
                  <p className="text-[14px] font-extrabold text-[#0b3436]">{ship.name}{ship.phone ? `, ${ship.phone}` : ''}</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#52666a]">
                    <span className="mr-1.5 rounded bg-[#e8f6f3] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[#087f72]">{ship.category === 'office' ? (lang === 'bn' ? 'অফিস' : 'Office') : (lang === 'bn' ? 'বাসা' : 'Home')}</span>
                    {ship.address} · {ship.area === 'dhaka' ? (lang === 'bn' ? 'ঢাকার ভিতরে' : 'Inside Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka')}
                  </p>
                </>
              ) : (
                <p className="text-[14px] font-extrabold text-[#0b3436]">1. {lang === 'bn' ? 'ডেলিভারি ঠিকানা' : 'Delivery Address'}</p>
              )}
            </div>
            {addrFilled && (
              <button onClick={() => setEditAddr(v => !v)} className="shrink-0 text-[12px] font-extrabold uppercase tracking-wide text-[#087f72]">
                {editAddr ? (lang === 'bn' ? 'বন্ধ' : 'Close') : (lang === 'bn' ? 'বদলান' : 'Edit')}
              </button>
            )}
          </div>

          {(editAddr || !addrFilled) && (
            <div className="mt-4">
              {addresses.length > 0 && (
                <div className="mb-4 space-y-2">
                  <p className="text-[13px] font-extrabold text-[#0b3436]">{lang === 'bn' ? 'সেভ করা ঠিকানা' : 'Saved Addresses'}</p>
                  {addresses.map(a => (
                    <div key={a.id} className={`flex items-start gap-2 rounded-xl border p-3 ${selectedAddrId === a.id ? 'border-[#087f72] bg-[#e8f6f3]' : 'border-[#d9e3df] bg-white'}`}>
                      <button onClick={() => applyAddress(a)} className="min-w-0 flex-1 text-left">
                        <span className="block text-[13px] font-extrabold text-[#0b3436]">{a.recipient_name}, {a.phone}
                          {!!a.is_default_shipping && <span className="ml-2 rounded-full bg-[#e8f6f3] px-2 py-0.5 text-[10px] font-extrabold text-[#087f72]">{lang === 'bn' ? 'ডিফল্ট' : 'Default'}</span>}
                        </span>
                        <span className="mt-0.5 block text-[12px] leading-relaxed text-[#52666a]">
                          <span className="mr-1.5 rounded bg-[#e8f6f3] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[#087f72]">{a.category === 'office' ? (lang === 'bn' ? 'অফিস' : 'Office') : (lang === 'bn' ? 'বাসা' : 'Home')}</span>
                          {addressLine(a)}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-3">
                <Field label={lang === 'bn' ? 'আপনার নাম *' : 'Your name *'}>
                  <input className="input" autoComplete="name" value={ship.name} onChange={e => editShip({ name: e.target.value })} placeholder={lang === 'bn' ? 'নাম লিখুন' : 'Enter your name'} />
                </Field>
                <Field label={lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile number *'}>
                  <input className="input" inputMode="tel" autoComplete="tel" value={ship.phone} onChange={e => editShip({ phone: e.target.value })} placeholder="01XXXXXXXXX" />
                </Field>
                <Field label={lang === 'bn' ? 'ঠিকানা *' : 'Address *'}>
                  <textarea className="input" rows={2} autoComplete="street-address" value={ship.address} onChange={e => editShip({ address: e.target.value })} placeholder={lang === 'bn' ? 'বাসা/হোল্ডিং, রাস্তা, এলাকা, জেলা' : 'House, road, area, district'} />
                </Field>
                <p className="text-[11px] font-semibold text-[#52666a]">{lang === 'bn' ? 'শুধু এই ৩টা তথ্যই লাগবে। অ্যাকাউন্ট ছাড়াও অর্ডার করা যাবে।' : 'Only these 3 details are needed. You can order without an account.'}</p>
              </div>
            </div>
          )}
        </section>

        {/* delivery option — reference card 2 (honest 60/120, no express) */}
        <section className="rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-[15px] font-extrabold text-[#0b3436]"><Truck size={16} className="text-[#087f72]" /> 2. {lang === 'bn' ? 'ডেলিভারি অপশন' : 'Delivery Option'}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {([['dhaka', lang === 'bn' ? 'ঢাকার ভিতরে' : 'Inside Dhaka', site?.settings.delivery_dhaka ?? 60], ['outside', lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka', site?.settings.delivery_outside ?? 120]] as const).map(([v, label, charge]) => (
              <button key={v} type="button" onClick={() => editShip({ area: v })}
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition ${ship.area === v ? 'border-[#087f72] bg-[#e8f6f3]' : 'border-[#d9e3df] bg-white hover:border-[#087f72]'}`}>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${ship.area === v ? 'border-[#087f72] bg-[#087f72]' : 'border-[#d9e3df] bg-white'}`}>
                  {ship.area === v && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-extrabold text-[#0b3436]">{lang === 'bn' ? 'স্ট্যান্ডার্ড ডেলিভারি' : 'Standard Delivery'} — {charge === 0 ? (lang === 'bn' ? 'ফ্রি' : 'Free') : fmt(charge)}</span>
                  <span className="block text-[11.5px] font-semibold text-[#6b7f83]">{label} · {lang === 'bn' ? 'সাধারণত ২–৩ কর্মদিবস' : 'Usually 2–3 working days'}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* payment methods */}
        <section className="rounded-2xl border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-1 text-[15px] font-extrabold text-[#0b3436]">3. {lang === 'bn' ? 'পেমেন্ট পদ্ধতি' : 'Payment Method'}</h2>
          <p className="mb-2 text-[11.5px] font-semibold text-[#087f72]">{lang === 'bn' ? 'আমরা কখনো আপনার PIN বা OTP চাইবো না।' : 'We will never ask for your PIN or OTP.'}</p>
          <div className="divide-y divide-[#d9e3df]">
            {payRows.map(r => (
              <button key={r.v} onClick={() => setPayMethod(r.v)} className="flex w-full items-center gap-3 py-3 text-left">
                {r.badge}
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-bold text-[#0b3436]">{r.label}</span>
                  <span className="block text-[11.5px] text-[#6b7f83]">{r.sub}</span>
                </span>
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${payMethod === r.v ? 'border-[#087f72] bg-[#087f72]' : 'border-[#d9e3df] bg-white'}`}>
                  {payMethod === r.v && <span className="h-2 w-2 rounded-full bg-white" />}
                </span>
              </button>
            ))}
          </div>

        </section>

        {/* items */}
        <section className="rounded-2xl border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <p className="mb-3 flex items-center gap-1.5 text-[14px] font-extrabold text-[#0b3436]">4. {lang === 'bn' ? 'অর্ডারের পণ্য' : 'Order Items Summary'} <LogoMark className="h-5 w-auto" /></p>
          <div className="divide-y divide-[#d9e3df]">
            {items.map(it => {
              const key = Object.values(it.variant || {}).join(',');
              return (
                <div key={it.productId + key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-[92px] shrink-0">
                    <Link to={`/product/${it.slug}`} className="block h-[92px] w-[92px] overflow-hidden rounded-lg bg-[#eef4f3]">
                      <ImageWithFallback src={picked[it.slug] || it.image} alt={lang === 'bn' ? it.name_bn : it.name_en} className="h-full w-full object-contain" />
                    </Link>
                    {(galleries[it.slug]?.length || 0) > 1 && (
                      <div className="mt-1.5 flex gap-1 overflow-x-auto pb-0.5" aria-label={lang === 'bn' ? 'সব ছবি' : 'All photos'}>
                        {galleries[it.slug].map((src, gi) => (
                          <button key={src + gi} type="button" onClick={() => setPicked(pk => ({ ...pk, [it.slug]: src }))}
                            className={`h-9 w-9 shrink-0 overflow-hidden rounded-md border-2 ${(picked[it.slug] || it.image) === src ? 'border-[#0b3436]' : 'border-transparent'}`}
                            aria-label={`${gi + 1}/${galleries[it.slug].length}`}>
                            <img src={src} alt="" className="h-full w-full object-contain" loading="lazy" />
                          </button>
                        ))}
                      </div>
                    )}
                    {(galleries[it.slug]?.length || 0) > 1 && <p className="mt-0.5 text-[10px] font-semibold text-[#6b7f83]">{lang === 'bn' ? `সব ছবি (${galleries[it.slug].length})` : `All photos (${galleries[it.slug].length})`}</p>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/product/${it.slug}`} className="line-2 text-[13px] font-semibold leading-snug text-[#0b3436]">{lang === 'bn' ? it.name_bn : it.name_en}</Link>
                      <span className="shrink-0 text-[13.5px] font-extrabold text-[#0b3436]">{fmt(it.price * it.qty)}</span>
                    </div>
                    {it.variant && Object.keys(it.variant).length > 0 && (
                      <p className="mt-0.5 truncate text-[11.5px] text-[#6b7f83]">{Object.entries(it.variant).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>
                    )}
                    <div className="mt-1.5 flex items-center justify-end">
                      <div className="flex items-center rounded-lg bg-[#eef4f3]">
                        <button onClick={() => cart.setQty(it.productId, key, it.qty - 1)} className="px-2.5 py-1.5 text-[#52666a]" aria-label="Decrease"><Minus size={12} /></button>
                        <span className="w-7 text-center text-[12.5px] font-bold">{it.qty}</span>
                        <button onClick={() => cart.setQty(it.productId, key, it.qty + 1)} className="px-2.5 py-1.5 text-[#52666a]" aria-label="Increase"><Plus size={12} /></button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-[#d9e3df] pt-3 text-[13px]">
            <span className="flex items-center gap-1.5 font-semibold text-[#0b3436]"><Truck size={15} className="text-[#0b3436]" />
              {ship.area === 'dhaka' ? (lang === 'bn' ? 'ঢাকার ভিতরে ডেলিভারি' : 'Delivery inside Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে ডেলিভারি' : 'Delivery outside Dhaka')}
            </span>
            <span className="flex items-center gap-1 font-extrabold text-[#087f72]">{delivery === 0 ? (lang === 'bn' ? 'ফ্রি ডেলিভারি' : 'Free Delivery') : fmt(delivery)} <ChevronRight size={14} className="text-[#b9cdc9]" /></span>
          </div>
        </section>

        </>) : (<>
        {/* payment step: reviewed delivery (reference 16951 card 1) */}
        <section className="rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 text-[15px] font-extrabold text-[#0b3436]">1. {lang === 'bn' ? 'ডেলিভারি ও অর্ডার সারাংশ (দেখে নিন)' : 'Delivery & Order Summary (Reviewed)'}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-[#087f72] bg-[#e8f6f3] p-3.5">
              <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0b3436]"><MapPin size={14} className="text-[#087f72]" /> {ship.name}{ship.phone ? `, ${ship.phone}` : ''}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#52666a]">{ship.address}</p>
            </div>
            <div className="rounded-xl border border-[#d9e3df] p-3.5">
              <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0b3436]"><Truck size={14} className="text-[#087f72]" /> {lang === 'bn' ? 'স্ট্যান্ডার্ড ডেলিভারি' : 'Standard Delivery'} — {delivery === 0 ? (lang === 'bn' ? 'ফ্রি' : 'Free') : fmt(delivery)}</p>
              <p className="mt-1 text-[12px] text-[#52666a]">{ship.area === 'dhaka' ? (lang === 'bn' ? 'ঢাকার ভিতরে' : 'Inside Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'Outside Dhaka')} · {itemCount} {lang === 'bn' ? 'টি পণ্য' : 'items'}</p>
            </div>
          </div>
          <button type="button" onClick={() => setStep('checkout')} className="mt-3 text-[12.5px] font-extrabold text-[#087f72] hover:underline">
            ← {lang === 'bn' ? 'চেকআউটে ফিরে বদলান' : 'Back to checkout to change'}
          </button>
        </section>

        {/* payment methods */}
        <section className="rounded-2xl border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-1 text-[15px] font-extrabold text-[#0b3436]">2. {lang === 'bn' ? 'পেমেন্ট পদ্ধতি বেছে নিন' : 'Select Payment Method'}</h2>
          <p className="mb-2 text-[11.5px] font-semibold text-[#087f72]">{lang === 'bn' ? 'আমরা কখনো আপনার PIN বা OTP চাইবো না।' : 'We will never ask for your PIN or OTP.'}</p>
          <div className="divide-y divide-[#d9e3df]">
            {payRows.map(r => (
              <button key={r.v} onClick={() => setPayMethod(r.v)} className="flex w-full items-center gap-3 py-3 text-left">
                {r.badge}
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-bold text-[#0b3436]">{r.label}</span>
                  <span className="block text-[11.5px] text-[#6b7f83]">{r.sub}</span>
                </span>
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${payMethod === r.v ? 'border-[#087f72] bg-[#087f72]' : 'border-[#d9e3df] bg-white'}`}>
                  {payMethod === r.v && <span className="h-2 w-2 rounded-full bg-white" />}
                </span>
              </button>
            ))}
          </div>

          {payMethod !== 'cod' ? (
            <div className="mt-2 space-y-3">
              {payNum ? (
                <div className="overflow-visible rounded-xl bg-[#e8f6f3] p-4 text-[12.5px] leading-relaxed text-[#075e59]">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#087f72]">bKash {lang === 'bn' ? 'নম্বর' : 'number'} / বিকাশ নম্বর</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="break-all font-mono text-[20px] font-extrabold leading-normal tracking-normal text-[#0b3436]">{payNum}</span>
                    <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(payNum); setCopiedNum(true); setTimeout(() => setCopiedNum(false), 2000); } catch { /* clipboard unavailable */ } }}
                      className="shrink-0 rounded-lg bg-[#087f72] px-3 py-1.5 text-[11.5px] font-extrabold text-white">
                      {copiedNum ? (lang === 'bn' ? 'কপি হয়েছে ✓' : 'Copied ✓') : (lang === 'bn' ? 'নম্বর কপি করুন' : 'Copy number')}
                    </button>
                  </p>
                  <p className="mt-2 font-bold text-[#0b3436]">{lang === 'bn' ? 'অ্যাডভান্স (ডেলিভারি চার্জ):' : 'Advance (delivery charge):'} {fmt(advance)} <span className="font-semibold text-[#52666a]">({ship.area === 'dhaka' ? (lang === 'bn' ? 'ঢাকার ভিতরে' : 'inside Dhaka') : (lang === 'bn' ? 'ঢাকার বাইরে' : 'outside Dhaka')})</span></p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5">
                    <li>{lang === 'bn' ? 'প্রথমে payment code নিন। টাকা পাঠানোর আগ পর্যন্ত কোনো অর্ডার তৈরি হবে না।' : 'Get your payment code first. No order is created until you send the money.'}</li>
                    <li>{lang === 'bn' ? `তারপর নিজের bKash অ্যাপ থেকে এই নম্বরে ${fmt(advance)} Send Money করুন।` : `Then Send Money ${fmt(advance)} to this number from your own bKash app.`}</li>
                    <li>{lang === 'bn' ? 'Reference-এ আপনার Order Code লিখুন।' : 'Write your Order Code in the Reference.'} <b>Reference = Order Code</b></li>
                    <li>{smsAuto
                      ? (lang === 'bn' ? 'টাকা পৌঁছালেই পেমেন্ট অটোমেটিক যাচাই হয়ে অর্ডার নিশ্চিত হবে।' : 'When the money arrives, payment auto-verifies and the order is confirmed.')
                      : (lang === 'bn' ? 'টাকা পাঠানোর পর পরের পেজে প্রয়োজনে Transaction ID দেওয়া যাবে।' : 'After sending, you can enter the Transaction ID on the next screen if needed.')}</li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl bg-[#e8f6f3] p-3 text-[12px] leading-relaxed text-[#087f72]">
                  <p className="flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0" />
                    {lang === 'bn'
                      ? 'মোবাইল ব্যাংকিং নম্বর এখনো সেট করা হয়নি। অর্ডার করার পর আপনার ড্যাশবোর্ডে পেমেন্ট নির্দেশনা পাবেন, অথবা ক্যাশ অন ডেলিভারি বেছে নিন।'
                      : 'Mobile-banking numbers have not been published yet. Choose Cash on Delivery, or place the order and you will receive payment instructions in your dashboard.'}
                  </p>
                </div>
              )}
              <p className="rounded-xl bg-[#e8f6f3] px-3 py-2.5 text-[12px] font-semibold leading-relaxed text-[#075e59]">
                {lang === 'bn'
                  ? <>আর কিছু লিখতে হবে না। অর্ডার করুন — তারপর bKash নম্বর, পরিমাণ আর Reference দেখানো হবে। সম্ভব হলে অর্ডারের ফোন নম্বর <b className="font-mono">{ship.phone || '—'}</b> থেকেই টাকা পাঠান, তাহলে অটোমেটিক যাচাই সবচেয়ে সহজ হবে।</>
                  : <>Nothing else to type. Place the order — then the bKash number, amount and Reference will be shown. If possible, send from your order phone number <b className="font-mono">{ship.phone || '—'}</b> for the easiest auto-verification.</>}
              </p>
            </div>
          ) : (
            <p className="mt-2 rounded-xl bg-[#e8f6f3] p-3 text-[12px] text-[#087f72]">{t('co.codNote')}</p>
          )}

          <details className="mt-3">
            <summary className="cursor-pointer text-[12px] font-bold text-[#52666a]">{lang === 'bn' ? 'অর্ডার নোট (ঐচ্ছিক)' : 'Order note (optional)'}</summary>
            <div className="mt-2"><Field label={t('co.note')}>
              <textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} />
            </Field></div>
          </details>
        </section>

        </>)}
        </div>
        <aside className="min-w-0 lg:sticky lg:top-36">
        {/* order summary */}
        <section className="rounded-2xl border-[#d9e3df] bg-white p-4 shadow-card sm:p-5">
          <h2 className="mb-3 text-[15px] font-extrabold text-[#0b3436]">{t('co.summary')}</h2>
          <details>
            <summary className="cursor-pointer text-[12px] font-bold text-[#52666a]">{lang === 'bn' ? 'ভাউচার কোড আছে? (ঐচ্ছিক)' : 'Have a voucher code? (optional)'}</summary>
            <div className="mt-2">
            <div className="flex gap-2">
              <input className="input py-1.5 text-[12.5px] uppercase" value={voucher} onChange={e => { setVoucher(e.target.value); setVoucherErr(''); }} placeholder={lang === 'bn' ? 'ভাউচার কোড লিখুন' : 'Enter voucher code'} />
              <button type="button" onClick={applyVoucher} className="shrink-0 rounded-xl border border-[#d9e3df] px-3 text-[12px] font-bold text-[#52666a] hover:bg-[#eef4f3]">{t('cart.applyVoucher')}</button>
            </div>
            {voucherErr && <p className="mt-1 text-[11px] font-semibold text-red-600">{voucherErr}</p>}
            {voucherApplied && <p className="mt-1 text-[11px] font-semibold text-[#087f72]">{t('cart.voucherApplied', { c: voucherApplied.code })} (−{fmt(voucherApplied.discount)})</p>}
            </div>
          </details>
          <dl className="mt-3 space-y-1.5 text-[13px]">
            <div className="flex justify-between"><dt className="text-[#52666a]">{lang === 'bn' ? 'পণ্যের দাম' : 'Merchandise Subtotal'}</dt><dd className="font-semibold">{fmt(subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-[#087f72]"><dt>{t('c.discount')}</dt><dd className="font-semibold">−{fmt(discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-[#52666a]">{lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Shipping Fee Total'}</dt><dd className="font-semibold text-[#087f72]">{delivery === 0 ? (lang === 'bn' ? 'ফ্রি' : 'Free') : fmt(delivery)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-[12px] font-bold text-[#087f72]"><dt>{lang === 'bn' ? 'মোট সাশ্রয়' : 'Total Saving'}</dt><dd>{fmt(discount)}</dd></div>}
            {cashbackTotal > 0 && (
              <div className="mt-1 rounded-lg bg-[#e8f6f3] px-2.5 py-2">
                <div className="flex justify-between text-[12px] font-bold text-[#087f72]">
                  <dt>💰 {lang === 'bn' ? 'ক্যাশব্যাক পাবেন' : 'Cashback you will earn'}</dt>
                  <dd>{subtotal ? Math.round(cashbackTotal/subtotal*100) : 0}%</dd>
                </div>
                <p className="mt-0.5 text-[10.5px] leading-snug text-[#087f72]">
                  {lang === 'bn'
                    ? 'ডেলিভারির পর ও রিটার্ন পিরিয়ড শেষে আপনার ওয়ালেটে যোগ হবে — অর্ডারের সময় কাটা হয় না।'
                    : 'Added to your wallet after delivery and the return period — it is not deducted from this total.'}
                </p>
              </div>
            )}
            {payMethod !== 'cod' && <div className="flex justify-between text-[11.5px] text-[#087f72]"><dt>{t('co.advance')}</dt><dd className="font-bold">{fmt(advance)}</dd></div>}
          </dl>

          <div className="mt-3 flex items-end justify-between border-t border-[#d9e3df] pt-3">
            <p className="text-[15px] font-black text-[#0b3436]">{lang === 'bn' ? 'সর্বমোট' : 'Grand Total'}</p>
            <p className="text-[22px] font-black tracking-tight text-[#0b3436]">{fmt(total)}</p>
          </div>
          <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#52666a]">
            <span>{lang === 'bn' ? 'সমস্যা হচ্ছে?' : 'Need help with your order?'}</span>
            <Link to="/dashboard/support" className="font-bold text-[#0b3436] hover:underline">{lang === 'bn' ? 'কাস্টমার সাপোর্ট' : 'Customer Support'}</Link>
            <a href="mailto:ribhlife@gmail.com" className="font-bold text-[#0b3436] hover:underline">ribhlife@gmail.com</a>
          </p>
        </section>

          {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-600">{err}</p>}
          <button onClick={mainAction} disabled={busy}
            className="mt-4 hidden w-full items-center justify-between rounded-xl bg-[#0a9d6c] px-5 py-3.5 text-[15px] font-extrabold text-white shadow-lg transition hover:bg-[#087f72] disabled:opacity-60 sm:flex">
            <span className="flex items-center gap-2"><ShieldCheck size={17} /> {mainLabel}</span>
            <span>{fmt(mainAmount)}</span>
          </button>
        </aside>
      </div>

      {/* mobile sticky action, reference style */}
      <div className="fixed inset-x-0 z-40 border-t border-[#d9e3df] bg-white px-4 py-3 shadow-[0_-6px_18px_-10px_rgba(11,52,54,.35)] sm:hidden"
        style={{ bottom: 'calc(62px + env(safe-area-inset-bottom))' }}>
        <button onClick={mainAction} disabled={busy}
          className="flex w-full items-center justify-between rounded-xl bg-[#0a9d6c] px-5 py-3.5 text-[15px] font-extrabold text-white shadow-lg disabled:opacity-60">
          <span>{mainLabel}</span><span>{fmt(mainAmount)}</span>
        </button>
      </div>
    </div>
  );
}
