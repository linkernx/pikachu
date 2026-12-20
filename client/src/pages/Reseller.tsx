import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Bell, Check, ChevronRight, ClipboardList, Copy, Download, Home,
  LayoutGrid, Link2, Megaphone, Package, Phone, Search, Settings, Share2,
  ShoppingBag, ShoppingCart, Store, Tag, User, Wallet, FileText,
  Cpu, ChefHat, Home as HomeIcon, Flower2, Shirt, Baby, Dumbbell, Snowflake,
  TrendingUp, List, CheckCircle2, Sparkles, MousePointerClick, Percent, ArrowUpRight, Clock3, SlidersHorizontal, X,
  Camera, Pencil, MapPin, Globe, Trash2, BadgeCheck, CalendarDays,
  Users, RefreshCw, BarChart3, Headphones, Gift, ChevronDown, Hand,
  MousePointer2, PackageCheck, Star, Clock, XCircle, Undo2, Box, Copy as CopyIcon, Plus,
} from 'lucide-react';
import { AnimatedCounter } from '../components/motion';
import { ShopLogo } from '../components/ui';
import { api } from '../lib/api';
import { useAuth, useToast } from '../lib/store';

/* Reseller Network — UI exactly like Huzaif's reference (2026-12-19):
   mobile: store list / offer details / payouts & orders, 5-tab bar;
   desktop: purple gradient bar, filter sidebar + 2-col directory, publisher
   dashboard with chart, admin control with profit-split bar.
   Real data only — reference sample numbers are NOT copied. */

const tk = (v: any) => 'BDT ' + Math.round(Number(v || 0)).toLocaleString('en-IN');
const STATUS: Record<string, [string, string]> = {
  new: ['Called', 'bg-[#f08804]'], call_confirmed: ['Called', 'bg-[#f08804]'],
  system_confirmed: ['Confirmed', 'bg-[#007185]'], supplier_ordered: ['Confirmed', 'bg-[#007185]'],
  shipped: ['Shipped', 'bg-[#232f3e]'], delivered: ['Delivered', 'bg-emerald-600'],
  returned: ['Returned', 'bg-red-600'], cancelled: ['Cancelled', 'bg-[#565959]'],
};
const ORANGE = '#f08804'; /* orange CTA / active state */
/* Reference labels are English (Gadgets / Kitchen / Fashion…);
   DB niche_bn stays for admin, directory shows reference wording. */
const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Gadgets', 'rannaghor-hub': 'Kitchen', 'ghursaj': 'Home Decor',
  'glownext-bd': 'Skincare', 'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids & Baby', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Fashion',
};
const nicheEn = (s: any) => NICHE_EN[s.slug] || s.niche_bn;
function ShopTile({ s }: { s: any; i?: number; size?: number }) {
  return <ShopLogo name={s.name} slug={s.slug} />;
}

/* Facebook-style picture handling: centre-crop + resize in the browser
   before upload (avatar square, cover wide), so a big phone photo still
   uploads fast and always fills its frame without stretching. */
function cropImage(file: File, w: number, h: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const sw = w / scale, sh = h / scale;
      const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('ছবি তৈরি হয়নি')); return; }
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('এই ছবি পড়া যায়নি — অন্য ছবি দাও')); };
    img.src = url;
  });
}

export default function Reseller() {
  const { shopSlug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [shops, setShops] = useState<any[]>([]);
  const [shop, setShop] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [admin, setAdmin] = useState<any>(null);
  /* Programs = shop/brand directory; Products = ready-to-post products.
     Two separate jobs (Huzaif 2026-12-19), never the same list. */
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'dashboard' | 'programs' | 'products' | 'mine' | 'admin' | 'account'>(
    (['dashboard', 'programs', 'products', 'mine', 'admin', 'account'].includes(searchParams.get('tab') || '')
      ? searchParams.get('tab') : 'programs') as any);
  const [offer, setOffer] = useState<any>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'internal' | 'external'>('all');
  const [cats, setCats] = useState<string[]>([]);
  const [bkash, setBkash] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [shopEdits, setShopEdits] = useState<Record<number, { name: string; share: string; active: boolean }>>({});
  /* Products tab filters */
  const [prodShop, setProdShop] = useState('');
  const [prodQ, setProdQ] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [prodSort, setProdSort] = useState<'commission' | 'best_selling' | 'newest'>('best_selling');
  const [prodTotal, setProdTotal] = useState(0);
  const [prodLoading, setProdLoading] = useState(false);
  /* CJ/Rakuten/ShareASale discovery: status filter, sort, card/list view */
  const [progStatus, setProgStatus] = useState<'all' | 'joined' | 'notjoined'>('all');
  const [progSort, setProgSort] = useState<'recommended' | 'products' | 'name'>('recommended');
  const [progView, setProgView] = useState<'card' | 'list'>('card');
  const [filterOpen, setFilterOpen] = useState(false);
  /* Order / tracking / account system */
  const [clickref, setClickref] = useState('');
  const [reports, setReports] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [txnFilter, setTxnFilter] = useState('');
  const [orderDetail, setOrderDetail] = useState<Record<number, any>>({});
  const [acct, setAcct] = useState<any>(null);
  const [brandForm, setBrandForm] = useState({ brand_name: '', website_url: '', category: '', commission_offer: '' });
  /* Facebook-style profile edit */
  const [editOpen, setEditOpen] = useState(false);
  const [dashRange, setDashRange] = useState(30);
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const loadMe = () => { if (user) api.get('/api/reseller/me').then(setMe).catch(() => {}); };
  const loadAdmin = () => { if (user?.role === 'admin') api.get('/api/admin/reseller').then(setAdmin).catch(() => {}); };
  useEffect(() => { api.get('/api/reseller/shops').then(r => setShops(r.shops)).catch(() => {}); }, []);
  useEffect(() => { loadMe(); loadAdmin(); }, [user?.id]);
  const dashAuto = useRef(false);
  useEffect(() => {
    if (!dashAuto.current && me?.profile?.code && !searchParams.get('tab') && !shopSlug) {
      dashAuto.current = true; setTab('dashboard');
    }
  }, [me?.profile?.code]);
  useEffect(() => {
    if ((tab !== 'mine' && tab !== 'dashboard') || !user) return;
    api.get(`/api/reseller/reports?days=${tab === 'dashboard' ? dashRange : 30}`).then(setReports).catch(() => {});
    api.get(`/api/reseller/transactions${txnFilter ? '?status=' + txnFilter : ''}`)
      .then(r => setTxns(r.transactions)).catch(() => {});
  }, [tab, user?.id, txnFilter, dashRange]);
  useEffect(() => {
    if (tab === 'account' && me?.profile && !acct) setAcct({
      bkash_number: me.profile.bkash_number || '', display_name: me.profile.display_name || '',
      bio: me.profile.bio || '', location: me.profile.location || '',
      promotional_type: me.profile.promotional_type || 'social',
      website_url: me.profile.website_url || '',
      payout_threshold: me.profile.payout_threshold || 500,
      channels: (me.channels || []).map((c: any) => c.url).join('\n'),
    });
  }, [tab, me]);
  useEffect(() => {
    setOffer(null);
    if (!shopSlug) { setShop(null); setProducts([]); return; }
    api.get(`/api/reseller/shops/${shopSlug}/products`)
      .then(r => { setShop(r.shop); setProdShop(shopSlug); setTab('products'); })
      .catch(() => toast.push('Shop পাওয়া যায়নি', 'error'));
  }, [shopSlug]);

  /* Debounce search typing (one API call per pause, not per keystroke)
     and ignore stale responses so a slow earlier request can't overwrite
     a newer filter's results. */
  const [prodQDebounced, setProdQDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setProdQDebounced(prodQ.trim()), 350);
    return () => clearTimeout(t);
  }, [prodQ]);
  useEffect(() => {
    if (tab !== 'products') return;
    let stale = false;
    setProdLoading(true);
    const qs = new URLSearchParams({ sort: prodSort, limit: '60', offset: '0' });
    if (prodShop) qs.set('shop', prodShop);
    if (inStockOnly) qs.set('in_stock', '1');
    if (prodQDebounced) qs.set('q', prodQDebounced);
    api.get(`/api/reseller/products?${qs}`)
      .then(r => { if (!stale) { setProducts(r.products); setProdTotal(r.total); } })
      .catch(() => { if (!stale) toast.push('Product load হয়নি', 'error'); })
      .finally(() => { if (!stale) setProdLoading(false); });
    return () => { stale = true; };
  }, [tab, prodShop, prodSort, inStockOnly, prodQDebounced]);
  const loadMoreProducts = async () => {
    const qs = new URLSearchParams({ sort: prodSort, limit: '60', offset: String(products.length) });
    if (prodShop) qs.set('shop', prodShop);
    if (inStockOnly) qs.set('in_stock', '1');
    if (prodQDebounced) qs.set('q', prodQDebounced);
    try { const r = await api.get(`/api/reseller/products?${qs}`);
      setProducts(prev => [...prev, ...r.products]); setProdTotal(r.total); }
    catch { toast.push('Product load হয়নি', 'error'); }
  };

  const code = me?.profile?.code;
  const joinedSlugs = new Set<string>((me?.joined_shops || []).map((j: any) => j.shop_slug));
  const joinShop = async (s: any) => {
    if (!user) { toast.push('আগে login করো', 'error'); return; }
    if (!code) { toast.push('আগে উপরে bKash number দিয়ে reseller join করো', 'error'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    try {
      const r = await api.post(`/api/reseller/shops/${s.slug}/join`, {});
      toast.push(r.status === 'approved' ? `${s.name} — Approved` : `${s.name} — Pending`);
      loadMe();
    } catch (e: any) { toast.push(e.message || 'Join হয়নি', 'error'); }
  };
  const viewProducts = (slug: string) => { setProdShop(slug); setTab('products'); window.scrollTo({ top: 0 }); };
  const trackLink = (p: any, discount = false) => {
    if (!code) return '';
    const qs = [clickref.trim() ? `clickref=${encodeURIComponent(clickref.trim())}` : '',
      discount ? 'discount=50' : ''].filter(Boolean).join('&');
    return `${window.location.origin}/r/${code}/${p.slug}${qs ? '?' + qs : ''}`;
  };
  const toggleOrder = async (id: number) => {
    if (orderDetail[id]) { setOrderDetail(d => ({ ...d, [id]: null })); return; }
    try { const r = await api.get(`/api/reseller/my/orders/${id}`);
      setOrderDetail(d => ({ ...d, [id]: r })); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const saveAccount = async () => {
    try {
      const r = await api.put('/api/reseller/account', { ...acct,
        payout_threshold: Number(acct.payout_threshold) || 500,
        channels: String(acct.channels || '').split('\n').map((u: string) => u.trim()).filter(Boolean)
          .map((url: string) => ({ channel_type: 'social', url })) });
      if (r.profile) setMe((m: any) => ({ ...m, profile: r.profile, channels: r.channels || m.channels }));
      toast.push('Profile save হয়েছে'); setEditOpen(false); loadMe();
    } catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  /* Open Edit profile with fresh values from the saved profile. */
  const openEditProfile = () => {
    if (me?.profile) setAcct({
      bkash_number: me.profile.bkash_number || '', display_name: me.profile.display_name || '',
      bio: me.profile.bio || '', location: me.profile.location || '',
      promotional_type: me.profile.promotional_type || 'social',
      website_url: me.profile.website_url || '',
      payout_threshold: me.profile.payout_threshold || 500,
      channels: (me.channels || []).map((c: any) => c.url).join('\n'),
    });
    setEditOpen(true);
  };
  const uploadProfileImage = async (kind: 'avatar' | 'cover', file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.push('ছবি file দাও', 'error'); return; }
    setUploading(kind);
    try {
      const dataUrl = kind === 'avatar' ? await cropImage(file, 512, 512) : await cropImage(file, 1280, 480);
      /* instant preview while it saves */
      setMe((m: any) => ({ ...m, profile: { ...m.profile, [kind === 'avatar' ? 'avatar_url' : 'cover_url']: dataUrl } }));
      const r = await api.post('/api/reseller/profile/media', { kind, filename: file.name, data_url: dataUrl });
      if (r.profile) setMe((m: any) => ({ ...m, profile: r.profile }));
      toast.push(kind === 'avatar' ? 'Profile ছবি বদলেছে' : 'Cover ছবি বদলেছে');
    } catch (e: any) { toast.push(e.message || 'ছবি save হয়নি', 'error'); loadMe(); }
    finally {
      setUploading(null);
      if (avatarInput.current) avatarInput.current.value = '';
      if (coverInput.current) coverInput.current.value = '';
    }
  };
  const removeProfileImage = async (kind: 'avatar' | 'cover') => {
    try {
      const r = await api.del(`/api/reseller/profile/media/${kind}`);
      if (r.profile) setMe((m: any) => ({ ...m, profile: r.profile }));
      toast.push(kind === 'avatar' ? 'Profile ছবি সরানো হয়েছে' : 'Cover ছবি সরানো হয়েছে');
    } catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const submitBrand = async () => {
    try { await api.post('/api/brand-applications', brandForm);
      toast.push('Brand application পাঠানো হয়েছে — approval pending');
      setBrandForm({ brand_name: '', website_url: '', category: '', commission_offer: '' }); loadMe(); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const adminPost = async (url: string, body: any, msg: string) => {
    try { await api.post(url, body); loadAdmin(); toast.push(msg); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const setTracking = async (o: any) => {
    const courier = window.prompt('Courier name', o.courier_name || '');
    if (courier === null) return;
    const tracking = window.prompt('Tracking code', o.tracking_code || '');
    if (tracking === null) return;
    adminPost(`/api/admin/reseller/orders/${o.id}/tracking`,
      { courier_name: courier, tracking_code: tracking }, 'Tracking save হয়েছে');
  };
  const needJoin = () => { toast.push('আগে reseller join করো — উপরে bKash number দাও', 'error'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const captionFor = (p: any) => [
    p.name_bn || p.name_en,
    `দাম: ${tk(p.price)}`,
    'ক্যাশ অন ডেলিভারি — সারাদেশে ডেলিভারি',
    code ? `Order করো: ${trackLink(p)}` : '',
    code ? `Coupon: ${code}` : '',
  ].filter(Boolean).join('\n');
  const copy = (text: string) => { navigator.clipboard?.writeText(text); toast.push('Copy হয়েছে'); };
  const join = async () => {
    try { const r = await api.post('/api/reseller/join', { bkash_number: bkash }); setMe((m: any) => ({ ...m, ...r })); loadMe(); toast.push('Reseller account তৈরি হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const callResult = async (id: number, result: string) => {
    try { await api.post(`/api/reseller/my/orders/${id}/call`, { result }); loadMe(); toast.push('Save হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const adminStatus = async (id: number, status: string) => {
    try { await api.post(`/api/admin/reseller/orders/${id}/status`, { status }); loadAdmin(); toast.push('Order update হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const payout = async (r: any) => {
    const amount = window.prompt(`${r.full_name} — payable ${tk(r.earnings.payable)}। কত টাকা bKash payment দিলে?`, String(Math.round(r.earnings.payable)));
    if (!amount) return;
    try { await api.post('/api/admin/reseller/payouts', { reseller_id: r.user_id, amount: Number(amount) }); loadAdmin(); toast.push('Payment save হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  /* full admin management (ager moto): shop name / profit share / active */
  const shopEdit = (s: any) => shopEdits[s.id] || { name: s.name, share: String(s.profit_share_pct), active: !!s.active };
  const saveShop = async (s: any) => {
    const e = shopEdit(s);
    try {
      await api.put(`/api/admin/reseller/shops/${s.id}`, { name: e.name, profit_share_pct: Number(e.share), active: e.active });
      loadAdmin(); api.get('/api/reseller/shops').then(r => setShops(r.shops)).catch(() => {});
      toast.push('Shop save হয়েছে');
    } catch (err: any) { toast.push(err.message || 'হয়নি', 'error'); }
  };
  const requestPayout = async () => {
    try {
      await api.post('/api/reseller/payout-request', { amount: Number(payAmt), number: bkash || me?.profile?.bkash_number });
      toast.push('Payout request পাঠানো হয়েছে'); setPayAmt('');
    } catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };

  const niches = useMemo(() => Array.from(new Set(shops.map(s => nicheEn(s)))), [shops]);
  const visible = shops.filter(s =>
    (type === 'all' || (s.type || 'internal') === type) &&
    (progStatus === 'all' || (progStatus === 'joined') === joinedSlugs.has(s.slug)) &&
    (!cats.length || cats.includes(nicheEn(s))) &&
    (!q.trim() || `${s.name} ${nicheEn(s)} ${s.niche_bn}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => progSort === 'name' ? a.name.localeCompare(b.name)
      : progSort === 'products' ? (b.product_count || 0) - (a.product_count || 0)
      : (joinedSlugs.has(b.slug) ? 1 : 0) - (joinedSlugs.has(a.slug) ? 1 : 0) || (b.product_count || 0) - (a.product_count || 0));
  const totalItems = shops.reduce((a, s) => a + Number(s.product_count || 0), 0);
  const callPending = Number(me?.call_pending ?? (me?.orders || []).filter((o: any) => ['new', 'call_confirmed'].includes(o.status) && o.call_status !== 'confirmed').length);
  const myClicks = Number(me?.clicks || 0);
  const myOrders = (me?.orders || []).length;
  const myDelivered = (me?.orders || []).filter((o: any) => o.status === 'delivered').length;
  const conversionPct = myClicks ? (myOrders / myClicks) * 100 : 0;
  const epc100 = myClicks ? ((Number(me?.earnings?.pending || 0) + Number(me?.earnings?.payable || 0) + Number(me?.earnings?.paid || 0)) / myClicks) * 100 : 0;
  const title = tab === 'admin' ? 'Admin Network Control' : tab === 'dashboard' ? 'Reseller Dashboard' : tab === 'mine' ? 'Reseller Portal'
    : tab === 'account' ? 'My Profile' : tab === 'products' ? 'Products — Post করার জন্য'
    : 'Programs — Store & Brand Directory';
  /* admin mobile (reference 16806): real aggregates from admin payload */
  const aOrders: any[] = admin?.orders || [];
  const aDelivered = aOrders.filter(o => o.status === 'delivered');
  const netProfit = aDelivered.reduce((a, o) => a + Number(o.profit || 0), 0);
  const returnCount = aOrders.filter(o => o.status === 'returned').length;
  const activeShops = admin?.shops ? admin.shops.filter((s: any) => s.active).length : shops.length;
  const queue = aOrders.filter(o => !['delivered', 'returned', 'cancelled'].includes(o.status)).slice(0, 5);
  const validatedSales = (me?.orders || []).filter((o: any) => o.status === 'delivered').length;
  const bk = String(me?.profile?.bkash_number || '');
  const maskedBkash = bk ? bk.slice(0, 3) + 'X'.repeat(Math.max(0, bk.length - 3)) : '—';

  /* ---- reseller dashboard (reference 16887_2_yl4a, RibhLife name) ---- */
  const dashOrders: any[] = me?.orders || [];
  const dayMs = 86400000;
  const inWin = (iso: any, from: number, to: number) => {
    const t = new Date(String(iso || '').replace(' ', 'T') + (String(iso || '').includes('Z') ? '' : 'Z')).getTime();
    return t >= from && t < to;
  };
  const winNow = Date.now(), winFrom = winNow - dashRange * dayMs, winPrev = winFrom - dashRange * dayMs;
  const pctVs = (cur: number, prev: number) => prev > 0 ? Math.round(((cur - prev) / prev) * 100) : (cur > 0 ? 100 : 0);
  const liveOrders = dashOrders.filter(o => !['returned', 'cancelled'].includes(o.status));
  const sum = reports?.summary;
  const dOrdersCur = Number(sum?.orders ?? dashOrders.filter(o => inWin(o.created_at, winFrom, winNow + dayMs)).length);
  const dOrdersPrev = Number(sum?.prev_orders ?? dashOrders.filter(o => inWin(o.created_at, winPrev, winFrom)).length);
  const earnOf = (list: any[]) => list.reduce((a, o) => a + Number(o.commission || 0), 0);
  const dEarnCur = Number(sum?.commission ?? earnOf(liveOrders.filter(o => inWin(o.created_at, winFrom, winNow + dayMs))));
  const dEarnPrev = Number(sum?.prev_commission ?? earnOf(liveOrders.filter(o => inWin(o.created_at, winPrev, winFrom))));
  const refDates: string[] = me?.referral_dates || [];
  const dRefCur = refDates.filter(d => inWin(d, winFrom, winNow + dayMs)).length;
  const dRefPrev = refDates.filter(d => inWin(d, winPrev, winFrom)).length;
  const firstName = String(me?.profile?.display_name || user?.full_name || 'Reseller').split(' ')[0];
  const dDeliveredCur = Number(sum?.delivered ?? liveOrders.filter(o => o.status === 'delivered' && inWin(o.created_at, winFrom, winNow + dayMs)).length);
  const dDeliveredPrev = Number(sum?.prev_delivered ?? liveOrders.filter(o => o.status === 'delivered' && inWin(o.created_at, winPrev, winFrom)).length);
  const dClicks = Number(reports?.summary?.clicks ?? me?.clicks ?? 0);
  const convPct = dClicks ? (dOrdersCur / dClicks) * 100 : 0;
  const statusCount = (list: string[]) => sum
    ? (list.includes('delivered') ? Number(sum.delivered || 0)
      : list.includes('cancelled') ? Number(sum.cancelled || 0)
      : list.includes('returned') ? Number(sum.returned || 0)
      : Number(sum.pending || 0))
    : dashOrders.filter(o => list.includes(o.status) && inWin(o.created_at, winFrom, winNow + dayMs)).length;

  /* ---- full admin management blocks: same on mobile + desktop ---- */
  const statusButtons = (o: any) => (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {[['system_confirmed', 'System confirm'], ['supplier_ordered', 'Supplier order'],
        ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['returned', 'Return'], ['cancelled', 'বাতিল']].map(([s, label]) => (
        <button key={s} onClick={() => adminStatus(o.id, s)}
          className="rounded bg-[#edfdff] px-2 py-1.5 text-[11px] font-bold text-[#37475a] hover:bg-[#232f3e] hover:text-white">{label}</button>
      ))}
    </span>
  );
  const payoutRequestsBlock = !!admin?.payout_requests?.length && (
    <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4 sm:mt-4">
      <p className="text-[14px] font-extrabold text-[#0f1111]">Payout Requests</p>
      {admin.payout_requests.map((r: any) => (
        <p key={r.id} className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#565959]">
          <span>{r.full_name} ({r.code}) · {r.number}</span>
          <span className="flex items-center gap-1"><b className="text-[#0f1111]">{tk(r.amount)} · {r.status}</b>
          {r.status === 'pending' && <>
            <button onClick={() => adminPost(`/api/admin/reseller/payout-requests/${r.id}/decision`, { decision: 'approved' }, 'Payout approved')}
              className="rounded bg-emerald-600 px-2 py-1 font-bold text-white">Approve</button>
            <button onClick={() => adminPost(`/api/admin/reseller/payout-requests/${r.id}/decision`, { decision: 'rejected' }, 'Payout rejected')}
              className="rounded bg-red-50 px-2 py-1 font-bold text-red-700">Reject</button></>}
          </span>
        </p>
      ))}
    </div>
  );
  const resellerPaymentBlock = admin && (
    <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4 sm:mt-4">
      <p className="text-[14px] font-extrabold text-[#0f1111]">Reseller Payment</p>
      {admin.resellers.map((r: any) => (
        <p key={r.user_id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span className="font-bold text-[#0f1111]">{r.full_name} ({r.code}) · payable {tk(r.earnings.payable)}</span>
          <span className="flex gap-1">
          <button onClick={() => adminPost(`/api/admin/reseller/publishers/${r.user_id}/status`,
              { status: r.status === 'suspended' ? 'active' : 'suspended' },
              r.status === 'suspended' ? 'Publisher active' : 'Publisher suspended')}
            className="rounded-lg bg-[#edfdff] px-3 py-1.5 text-[12px] font-extrabold text-[#37475a]">
            {r.status === 'suspended' ? 'Activate' : 'Suspend'}</button>
          <button disabled={r.earnings.payable <= 0} onClick={() => payout(r)}
            className="rounded-lg px-3 py-1.5 text-[12px] font-extrabold text-white disabled:opacity-40" style={{ background: ORANGE }}>
            Withdraw via bKash
          </button></span>
        </p>
      ))}
      {!admin.resellers.length && <p className="mt-2 text-[12.5px] text-[#565959]">এখনো reseller নেই।</p>}
    </div>
  );
  const shopManagementBlock = admin && (
    <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4 sm:mt-4">
      <p className="text-[14px] font-extrabold text-[#0f1111]">Shop Management</p>
      <p className="text-[11.5px] text-[#565959]">নাম, reseller profit share %, active/inactive — সব এখান থেকে।</p>
      <div className="mt-2 divide-y divide-[#d5d9d9]">
        {admin.shops.map((s: any) => {
          const e = shopEdit(s);
          const set = (patch: any) => setShopEdits(prev => ({ ...prev, [s.id]: { ...e, ...patch } }));
          return (
            <div key={s.id} className="py-3">
              <p className="text-[12px] font-bold text-[#565959]">{nicheEn(s)} · {s.product_count} Items</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input value={e.name} onChange={ev => set({ name: ev.target.value })} aria-label="Shop name"
                  className="min-w-[140px] flex-1 rounded-lg border border-[#d5d9d9] px-2.5 py-2 text-[13px] font-bold" />
                <span className="flex items-center gap-1 text-[12px] font-bold text-[#565959]">
                  <input value={e.share} onChange={ev => set({ share: ev.target.value })} inputMode="numeric" aria-label="Profit share percent"
                    className="w-16 rounded-lg border border-[#d5d9d9] px-2 py-2 text-[13px]" /> %
                </span>
                <button onClick={() => set({ active: !e.active })}
                  className={`rounded-lg px-3 py-2 text-[12px] font-extrabold ${e.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {e.active ? 'Active' : 'Inactive'}
                </button>
                <button onClick={() => saveShop(s)}
                  className="rounded-lg bg-[#f08804] px-3.5 py-2 text-[12px] font-extrabold text-white">Save</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const joinBox = !code && (
    <div className="mx-4 mt-3 rounded-2xl border border-[#d5d9d9] bg-[#fef8f2] px-4 py-3 sm:mx-6">
      {user ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-bold text-[#0f1111]">Add your bKash number to join as a reseller:</span>
          <input value={bkash} onChange={e => setBkash(e.target.value)} placeholder="bKash number"
            className="rounded-[10px] border border-[#febd69] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#f08804]" />
          <button onClick={join} className="saas-btn rounded-[10px] px-4 py-2 text-[13px] font-extrabold text-white" style={{ background: ORANGE }}>
            Join Program
          </button>
        </div>
      ) : (
        <Link to="/login?next=/reseller" className="text-[13px] font-bold" style={{ color: ORANGE }}>
          Log in to join as a reseller →
        </Link>
      )}
    </div>
  );

  /* ---------- offer details (reference mobile screen 2) ---------- */
  if (offer) {
    const link = trackLink(offer);
    const offerShopName = offer.shop_name || shop?.name || '—';
    const offerShare = offer.profit_share_pct ?? shop?.profit_share_pct ?? 60;
    const comm = offer.commission_tk;
    const disc = comm != null ? Math.min(50, comm) : 0;
    return (
      <div className="saas-sheet mx-auto min-h-screen w-full max-w-[560px] bg-white pb-24 sm:my-6 sm:min-h-0 sm:rounded-3xl sm:border sm:border-[#d5d9d9] sm:shadow-[0_24px_50px_-30px_rgba(249,99,2,.45)]">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => setOffer(null)} aria-label="Back"><ArrowLeft size={20} /></button>
          <h1 className="text-[17px] font-extrabold text-[#0f1111]">Offer Details</h1>
          <button onClick={() => copy(link || window.location.href)} aria-label="Share"><Share2 size={19} /></button>
        </div>
        <div className="px-4">
          <div className="overflow-hidden rounded-2xl border border-[#d5d9d9] bg-[#eaeded]">
            <img src={offer.images?.[0] || ''} alt={offer.name_bn || offer.name_en}
              className="rl-in aspect-[16/10] w-full object-contain" />
          </div>
          <h2 className="mt-4 text-[20px] font-extrabold leading-tight text-[#0f1111]">{offer.name_bn || offer.name_en}</h2>
          <p className="mt-0.5 text-[13px] text-[#565959]">
            {offerShopName} • Internal{offer.sku ? ` • SKU: ${offer.sku}` : ''}
            {offer.stock != null ? ` • ${offer.stock > 0 ? `In Stock (${offer.stock})` : 'Stock শেষ'}` : ''}
          </p>
          {!!offer.variants?.length && (
            <div className="mt-2.5 space-y-1.5">
              {offer.variants.map((v: any) => (
                <p key={v.name} className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <b className="text-[#37475a]">{v.name}:</b>
                  {(v.options || []).map((o: string) => (
                    <span key={o} className="rounded-full border border-[#d5d9d9] px-2 py-0.5 font-semibold text-[#565959]">{o}</span>
                  ))}
                </p>
              ))}
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-[#eaeded] p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#767676]">Sell Price</p>
              <p className="mt-0.5 text-[19px] font-extrabold tracking-tight text-[#f08804]">{tk(offer.price)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#767676]">Commission</p>
              <p className="mt-0.5 text-[19px] font-extrabold tracking-tight text-[#f08804]">{offer.commission_tk != null ? tk(offer.commission_tk) : '—'}</p>
              <span className="text-[11px] font-bold text-[#f08804]">{offerShare}% Net Profit</span>
            </div>
            <p className="col-span-2 text-[12px] text-[#565959]">Purchase cost hidden from public</p>
            {comm != null && disc > 0 && (
              <p className="col-span-2 rounded-lg bg-[#fef8f2] px-3 py-2 text-[12.5px] font-semibold text-[#c7511f]">
                ক্রেতাকে ৳{disc} coupon ছাড় দিলে তোমার commission হবে {tk(comm - disc)}
                <span className="block text-[11.5px] font-normal">ছাড়টা তোমার commission থেকেই যাবে — {tk(comm)} − ৳{disc} = {tk(comm - disc)}</span>
              </p>
            )}
          </div>
          {code ? (
            <div className="mt-4 space-y-2.5">
              <button onClick={() => copy(link)} className="saas-btn w-full rounded-[10px] py-3.5 text-white" style={{ background: ORANGE }}>
                <span className="flex items-center justify-center gap-2 text-[15px] font-extrabold"><Link2 size={16} /> Copy Tracking Link</span>
                <span className="block truncate px-4 text-[11px] opacity-90">{link.replace(/^https?:\/\//, '')}</span>
              </button>
              {disc > 0 && (
                <button onClick={() => copy(trackLink(offer, true))}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#febd69] bg-[#fef8f2] py-3 text-[14px] font-bold text-[#c7511f]">
                  <Tag size={15} /> ৳{disc} ছাড়সহ Link Copy (commission {tk(comm - disc)})
                </button>
              )}
              <button onClick={() => copy(code)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d5d9d9] py-3 text-[14px] font-bold text-[#0f1111]">
                <Tag size={15} /> Copy Coupon: {code}
              </button>
              <button onClick={() => copy(captionFor(offer))}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d5d9d9] py-3 text-[14px] font-bold text-[#0f1111]">
                <FileText size={15} /> Ready Caption Copy
              </button>
              {!!offer.images?.length && (
                <div className="flex flex-wrap gap-2">
                  {offer.images.map((im: string, i: number) => (
                    <a key={i} href={im} download target="_blank" rel="noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d5d9d9] px-2 py-3 text-[13px] font-bold text-[#0f1111]">
                      <Download size={14} /> ছবি {i + 1}
                    </a>
                  ))}
                </div>
              )}
              <p className="text-center text-[11.5px] text-[#767676]">Download Media: ছবি উপরে — এই product-এর video নেই।</p>
            </div>
          ) : <div className="mt-4">{joinBox}</div>}
          <h3 className="mt-6 text-[16px] font-extrabold tracking-tight text-[#0f1111]">How It Works</h3>
          <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
            {[['Join Free', 'Quick registration'], ['Choose Shop', 'Select from 10 shops'],
              ['Share Link', 'Post tracking link & coupon'], ['Earn on Delivery', 'Get paid on confirmed delivery']].map(([t, d], i) => (
              <li key={t} className="relative pl-5">
                <span aria-hidden className="absolute left-0 top-1 h-2.5 w-2.5 rounded-full bg-[#f08804] ring-4 ring-[#fdeeda]" />
                <p className="text-[13px] font-extrabold tracking-tight text-[#0f1111]">{i + 1}. {t}</p>
                <p className="text-[11.5px] leading-snug text-[#565959]">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-[#d5d9d9] pt-3 text-center text-[12px] text-[#565959]">
            Estimated Delivery: 2–3 Days • Delivery charge ঢাকায় BDT 60, বাইরে BDT 120 • ক্যাশ অন ডেলিভারি
            <span className="block">Return হলে commission বাদ যাবে।</span>
          </p>
        </div>
        <RefTabs tab="products" setTab={t => { setOffer(null); setTab(t); }} isAdmin={user?.role === 'admin'} />
      </div>
    );
  }

  return (
    <div className={`min-h-screen w-full bg-[#eaeded] text-[#0f1111] ${tab === 'dashboard' ? 'pb-[74px]' : 'pb-24 sm:pb-12'}`}>
      {/* purple gradient top bar (desktop) / ink title on canvas (mobile) */}
      {tab !== 'dashboard' && (<div className="sticky top-0 z-40 hidden items-center justify-between bg-gradient-to-r from-[#0f1111] via-[#232f3e] to-[#007185] px-6 py-4 text-white shadow-[0_12px_32px_-18px_rgba(33,17,51,.65)] sm:flex">
        <p className="flex items-center gap-2 text-[15px] font-extrabold">
          <img src="/ribhlife-logo-awin.png" alt="" className="h-6 w-6 rounded" />
          RibhLife <span className="font-semibold text-white/40">|</span> <span className="font-bold">{title}</span>
        </p>
        <p className="text-[12.5px] font-semibold text-white/70">
          {tab === 'mine' && me?.earnings
            ? <>Approved: <b className="text-[#f08804]">{tk(me.earnings.payable)}</b> · Pending: <b className="text-[#ff7a1a]">{tk(me.earnings.pending)}</b></>
            : user ? user.full_name : ''}
        </p>
      </div>)}
      {tab !== 'dashboard' && (<div className="flex items-center justify-between px-4 pb-1 pt-4 sm:hidden">
        {tab === 'account' ? (
          <>
            <button onClick={() => setTab('programs')} aria-label="Back"><ArrowLeft size={20} /></button>
            <h1 className="text-[17px] font-extrabold text-[#0f1111]">আমার Profile</h1>
            <button onClick={openEditProfile} aria-label="Edit profile" className="text-[#37475a]"><Settings size={20} /></button>
          </>
        ) : tab === 'admin' ? (
          <>
            <h1 className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight text-[#0f1111]">
              RibhLife
              <span className="rounded border border-[#d5d9d9] px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide" style={{ color: ORANGE }}>Admin</span>
            </h1>
            <span className="flex items-center gap-3 text-[#37475a]">
              <User size={20} />
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d5d9d9] text-[12px] font-extrabold text-[#37475a]">
                {(user?.full_name || 'A').slice(0, 1)}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-3">
              {tab === 'programs' && <Link to="/" aria-label="Home"><LayoutGrid size={20} className="text-[#0f1111]" /></Link>}
              <h1 className="text-[19px] font-extrabold tracking-tight text-[#0f1111]">
                {tab === 'mine' ? 'Payouts & Orders' : tab === 'products' ? 'Products' : 'Featured Programs'}
              </h1>
            </span>
            <span className="relative text-[#37475a]"><Bell size={20} /><span className="rl-dot absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full" style={{ background: ORANGE }} /></span>
          </>
        )}
      </div>)}
      {tab !== 'dashboard' && joinBox}

      {/* ---------- reseller dashboard: exact reference 16887_2_yl4a,
          RibhLife name, real data only ---------- */}
      {tab === 'dashboard' && (
        <div key="dashboard" className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)] lg:pb-0">
          {/* desktop sidebar (reference 16967) */}
          <aside className="hidden border-r border-[#e2e8f0] bg-white px-3 py-4 lg:row-span-2 lg:block">
            <div className="flex items-center gap-2.5 px-1">
              {me?.profile?.avatar_url
                ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-extrabold text-[#0f172a]">{me?.profile?.display_name || user?.full_name || 'Reseller'}</span>
                <span className="block text-[10.5px] font-semibold text-[#64748b]">ID: {code || '—'}</span>
                {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-[#059669]"><BadgeCheck size={12} /> Verified Reseller</span>}
              </span>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Reseller panel">
              {[
                { label: 'Dashboard', icon: Home, go: () => setTab('dashboard'), active: true },
                { label: 'Product Catalog', icon: Package, go: () => setTab('products') },
                { label: 'My Campaigns', icon: Megaphone, go: () => setTab('programs') },
                { label: 'Reseller Orders', icon: ShoppingCart, go: () => setTab('mine') },
                { label: 'Earnings Ledger', icon: FileText, go: () => setTab('mine') },
                { label: 'Payout Requests', icon: Wallet, go: () => setTab('mine') },
                { label: 'Team Network', icon: Users, go: () => setTab('account') },
                { label: 'Store Settings', icon: Settings, go: () => setTab('account') },
              ].map(m => (
                <button key={m.label} onClick={m.go}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.active ? 'bg-[#059669] text-white shadow' : 'text-[#334155] hover:bg-[#ecfdf5] hover:text-[#065f57]'}`}>
                  <m.icon size={16} /> {m.label}
                </button>
              ))}
              <Link to="/help" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-bold text-[#334155] hover:bg-[#ecfdf5] hover:text-[#065f57]">
                <Headphones size={16} /> Help & Support
              </Link>
            </nav>
          </aside>
          {/* dark teal wave header */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#044f47] via-[#06685c] to-[#0b8a76] px-4 pb-8 pt-3 text-white sm:px-6 lg:hidden">
            <div aria-hidden className="absolute -right-24 -top-32 h-72 w-72 rounded-full bg-[#12a594]/50" />
            <div aria-hidden className="absolute -right-40 top-10 h-72 w-72 rounded-full bg-[#04332f]/60" />
            <div aria-hidden className="absolute -left-32 bottom-[-120px] h-56 w-56 rounded-full bg-[#0e9484]/40" />
            <div className="relative flex items-center gap-2.5">
              <button onClick={() => setTab('programs')} aria-label="Programs" className="shrink-0">
                <img src="/ribhlife-logo-awin.png" alt="" aria-hidden="true" className="h-10 w-10 rounded-[10px] bg-white object-cover ring-1 ring-white/50" />
              </button>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[20px] font-extrabold tracking-tight">RibhLife</span>
                <span className="block text-[11px] font-semibold text-white/85">Reseller</span>
              </span>
              <button onClick={() => setTab('mine')} aria-label="Notifications" className="relative shrink-0 text-white">
                <Bell size={22} />
                {callPending > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold">{callPending}</span>}
              </button>
              <button onClick={() => setTab('account')} aria-label="Profile" className="relative shrink-0">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-[34px] w-[34px] rounded-full object-cover ring-2 ring-white/60" />
                  : <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[#bfdbfe] text-[16px] font-extrabold text-[#1e3a5f] ring-2 ring-white/60">{firstName.slice(0, 1).toUpperCase()}</span>}
                <span aria-hidden className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-[#065f57]" />
              </button>
            </div>
            <div className="relative mt-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h1 className="flex items-center gap-1.5 truncate text-[17px] font-extrabold tracking-tight">
                  <Hand size={19} className="shrink-0 fill-amber-300 text-amber-400" /> Hello, {me?.profile?.display_name || user?.full_name || firstName}!
                </h1>
                <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-white/85">Welcome back to your reseller panel</p>
              </div>
              <label className="relative flex shrink-0 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 py-1 pl-2.5 pr-6 text-[11px] font-bold backdrop-blur">
                <CalendarDays size={14} />
                <select value={dashRange} onChange={e => setDashRange(Number(e.target.value))} aria-label="Date range"
                  className="appearance-none bg-transparent font-bold outline-none [&>option]:text-[#0f1111]">
                  <option value={7}>Last 7 Days</option>
                  <option value={30}>Last 30 Days</option>
                  <option value={90}>Last 90 Days</option>
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2" />
              </label>
            </div>
          </div>

          <div className="relative z-10 -mt-5 flex flex-col gap-2.5 rounded-t-[22px] bg-[#fbfdfc] px-3 pb-[68px] pt-3 sm:px-5 lg:pb-5 lg:mt-0 lg:grid lg:grid-cols-3 lg:gap-3 lg:rounded-none lg:px-6 lg:py-5 lg:[grid-template-areas:'top_top_top'_'greet_greet_greet'_'stats_stats_stats'_'conv_conv_conv'_'chart_chart_grow'_'order_product_product'_'links_product_product']">
            {/* desktop top bar + greeting (reference 16967) */}
            <div className="hidden items-center gap-3 lg:flex lg:[grid-area:top]">
              <p className="text-[12px] font-semibold text-[#64748b]">Reseller Panel <span className="mx-1">›</span> <b className="text-[#0f172a]">Dashboard</b></p>
              <span className="relative ml-auto w-[280px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={prodQ} onChange={e => setProdQ(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') setTab('products'); }}
                  placeholder="Search" aria-label="Search products"
                  className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
              <button onClick={() => setTab('mine')} aria-label="Notifications" className="relative text-[#334155]">
                <Bell size={20} />
                {callPending > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">{callPending}</span>}
              </button>
              <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                  : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                {me?.profile?.display_name || user?.full_name || 'Reseller'} <ChevronDown size={14} />
              </button>
            </div>
            <div className="hidden items-end justify-between gap-3 lg:flex lg:[grid-area:greet]">
              <div>
                <h1 className="text-[22px] font-extrabold tracking-tight text-[#0f172a]">Hello, {firstName}!</h1>
                <p className="text-[12.5px] font-medium text-[#64748b]">Welcome back to your reseller panel</p>
              </div>
              <span className="flex items-center gap-2">
                <label className="relative flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white py-2 pl-3 pr-7 text-[12px] font-bold text-[#334155]">
                  <CalendarDays size={14} />
                  <select value={dashRange} onChange={e => setDashRange(Number(e.target.value))} aria-label="Date range"
                    className="appearance-none bg-transparent font-bold outline-none">
                    <option value={7}>Last 7 Days</option>
                    <option value={30}>Last 30 Days</option>
                    <option value={90}>Last 90 Days</option>
                  </select>
                  <ChevronDown size={13} className="pointer-events-none absolute right-2" />
                </label>
                <button onClick={() => setTab('products')}
                  className="flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-[12.5px] font-extrabold text-white shadow hover:bg-[#047857]">
                  <Plus size={15} /> Create Campaign
                </button>
              </span>
            </div>
            {!user && <p className="rounded-2xl bg-white p-4 text-[13.5px] shadow"><Link className="font-bold text-[#0a7a6b]" to="/login?next=/reseller">Login করো</Link> — তারপর তোমার dashboard দেখবে।</p>}
            {user && !code && <div className="rounded-2xl bg-white p-4 shadow">{joinBox}</div>}
            {code && me && (<>
            {/* tracking stat cards: value top, label + % below (ref 16888) */}
            <div className="order-1 grid grid-cols-2 gap-2.5 lg:order-none lg:grid-cols-4 lg:gap-3 lg:[grid-area:stats]">
              {[
                { icon: MousePointer2, label: 'Total Clicks', value: dClicks.toLocaleString('en-IN'), pct: pctVs(dClicks, Number(reports?.summary?.prev_clicks || 0)) as number | null,
                  card: 'bg-[#e7f8ef]', circle: 'bg-[#c9f2dc]', ink: 'text-[#16a34a]', go: () => setTab('mine') },
                { icon: ShoppingCart, label: 'Total Orders', value: String(dOrdersCur), pct: pctVs(dOrdersCur, dOrdersPrev),
                  card: 'bg-[#eaf2fe]', circle: 'bg-[#d3e5fd]', ink: 'text-[#2563eb]', go: () => setTab('mine') },
                { icon: PackageCheck, label: 'Delivered', mobileLabel: 'Delivered Orders', value: String(dDeliveredCur), pct: pctVs(dDeliveredCur, dDeliveredPrev),
                  card: 'bg-[#fff3e2]', circle: 'bg-[#ffe3c2]', ink: 'text-[#ea7c1e]', go: () => setTab('mine') },
                { icon: Wallet, label: 'Total Earnings', value: '৳' + Math.round(dEarnCur).toLocaleString('en-IN'), pct: pctVs(dEarnCur, dEarnPrev),
                  card: 'bg-[#f1eafd]', circle: 'bg-[#e2d4fb]', ink: 'text-[#7c3aed]', go: () => setTab('mine') },
              ].map(w => (
                <button key={w.label} onClick={w.go} className={`relative overflow-hidden rounded-[14px] border border-white/70 ${w.card} p-3 text-left shadow-[0_6px_16px_-14px_rgba(6,63,58,.45)] transition hover:-translate-y-0.5 lg:p-4`}>
                  <ChevronRight size={14} className={`absolute right-2 top-2.5 ${w.ink}`} />
                  <span className="flex items-center gap-2">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${w.circle} ${w.ink} lg:h-[30px] lg:w-[30px]`}><w.icon size={20} strokeWidth={1.6} fill={w.label === 'Delivered' ? 'none' : 'currentColor'} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-nowrap text-[21px] font-extrabold leading-tight tracking-tight text-[#0f172a] lg:text-[26px]">{w.value}</span>
                      <span className="flex items-baseline justify-between gap-1 whitespace-nowrap">
                        <span className="text-[10.5px] font-bold text-[#334155]"><span className="lg:hidden">{(w as any).mobileLabel || w.label}</span><span className="hidden lg:inline">{w.label}</span></span>
                        {w.pct != null && <b className={`text-[10px] ${w.pct >= 0 ? 'text-[#16a34a]' : 'text-red-600'}`}>{w.pct >= 0 ? '+' : '-'}{Math.abs(w.pct)}% {w.pct >= 0 ? '↑' : '↓'}</b>}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>

            {/* conversion bar */}
            <div className="order-2 flex items-center gap-2 rounded-[12px] bg-[#e7f8ef] px-3.5 py-2.5 lg:order-none lg:px-4 lg:[grid-area:conv]">
              <Star size={16} className="shrink-0 fill-amber-400 text-amber-400" />
              <p className="whitespace-nowrap text-[11px] font-bold text-[#1e293b]">
                Conversion Rate: <b className="text-[12.5px] text-[#15803d]">{convPct.toFixed(2)}%</b>
                <span className="font-semibold text-[#64748b]"> (Orders ÷ Clicks)</span>
              </p>
              <span className="relative h-[18px] min-w-[64px] flex-1 overflow-hidden rounded-full bg-[#bbf7d0]">
                <span className="flex h-full items-center justify-end rounded-full bg-gradient-to-r from-[#059669] to-[#10b981] pr-2 text-[10px] font-extrabold text-white transition-all"
                  style={{ width: `${Math.min(100, Math.max(convPct ? 18 : 0, convPct * 10))}%` }}>
                  {convPct > 0 ? `${Math.min(100, Math.round(convPct * 10))}%` : ''}
                </span>
              </span>
            </div>

            {/* Sales Overview chart */}
            <div className="order-3 rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)] lg:order-none lg:p-4 lg:[grid-area:chart]">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-extrabold tracking-tight text-[#0f172a] lg:text-[15px]">
                  <BarChart3 size={15} className="text-[#0a7a6b]" /> Sales Overview
                </p>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="flex items-center gap-1 text-[11px] font-bold text-[#64748b]">
                    <span className="flex items-center gap-0.5 rounded-full border border-[#e2e8f0] bg-white px-2.5 py-1 text-[#334155]">Daily <ChevronDown size={11} /></span><span className="hidden px-1 lg:inline">Weekly</span><span className="hidden px-1 lg:inline">Monthly</span>
                  </span>
                  <button onClick={() => setTab('mine')} className="flex items-center gap-1 rounded-full bg-[#f1f5f9] px-2.5 py-1 text-[10.5px] font-extrabold text-[#334155]">
                    View Details <ArrowUpRight size={11} />
                  </button>
                </span>
              </div>
              <DashChart orders={liveOrders} days={dashRange} series={reports?.daily_sales} />
            </div>

            {/* Order Status + Product Performance */}
            <div className="order-4 flex flex-col gap-2.5 lg:contents">
              <div className="rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)] lg:p-4 lg:[grid-area:order]">
                <p className="flex items-center gap-1.5 whitespace-nowrap text-[14px] font-extrabold tracking-tight text-[#0f172a] lg:text-[15px]">
                  <ClipboardList size={15} className="shrink-0 fill-[#0a7a6b]/20 text-[#0a7a6b]" /> Order Status
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {[
                    { icon: Clock, label: 'Pending', n: statusCount(['new', 'call_confirmed', 'system_confirmed', 'supplier_ordered', 'shipped']), bg: 'bg-[#eff6ff]', ink: 'text-[#2563eb]' },
                    { icon: CheckCircle2, label: 'Delivered', n: statusCount(['delivered']), bg: 'bg-[#f0fdf4]', ink: 'text-[#16a34a]' },
                    { icon: XCircle, label: 'Cancelled', n: statusCount(['cancelled']), bg: 'bg-[#fef2f2]', ink: 'text-[#dc2626]' },
                    { icon: Undo2, label: 'Returned', n: statusCount(['returned']), bg: 'bg-[#faf5ff]', ink: 'text-[#7c3aed]' },
                  ].map(w => (
                    <button key={w.label} onClick={() => setTab('mine')} className={`flex items-center gap-1 rounded-[10px] ${w.bg} px-1.5 py-2.5 text-left`}>
                      <w.icon size={15} strokeWidth={2.4} className={`shrink-0 ${w.ink}`} />
                      <span className="min-w-0 leading-tight">
                        <span className="block text-[16px] font-extrabold leading-none text-[#0f172a]">{w.n}</span>
                        <span className={`mt-0.5 block whitespace-nowrap text-[9px] font-bold ${w.ink}`}>{w.label}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)] lg:p-4 lg:[grid-area:product]">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 whitespace-nowrap text-[14px] font-extrabold tracking-tight text-[#0f172a] lg:text-[15px]">
                    <Box size={15} className="shrink-0 fill-[#0a7a6b]/20 text-[#0a7a6b]" />
                    <span className="lg:hidden">Top Performing Products</span><span className="hidden lg:inline">Product Performance</span>
                  </p>
                  <button onClick={() => setTab('products')} className="flex shrink-0 items-center gap-0.5 rounded-full border border-[#e2e8f0] bg-white px-2.5 py-1 text-[10.5px] font-extrabold text-[#334155] lg:hidden">
                    View All <ArrowUpRight size={11} />
                  </button>
                </div>
                <div className="mt-2 hidden grid-cols-[minmax(0,1fr)_90px_80px_110px] gap-2 border-b border-[#e2e8f0] pb-1.5 text-[11px] font-bold text-[#64748b] lg:grid">
                  <span>Product</span><span>Quantity</span><span>Orders</span><span className="text-right">Commission</span>
                </div>
                <div className="mt-1">
                  {(reports?.by_product || []).slice(0, 4).map((r: any, i: number) => (
                    <button key={r.key} onClick={() => setTab('products')} className={`${i === 3 ? 'flex lg:hidden' : 'flex'} w-full items-center gap-2.5 border-b border-[#f1f5f9] py-2.5 text-left last:border-b-0 lg:grid lg:grid-cols-[minmax(0,1fr)_90px_80px_110px] lg:gap-2 lg:border-b lg:border-[#f1f5f9] lg:py-2.5`}>
                      <span className="flex min-w-0 flex-1 items-center gap-1.5">
                        {r.product_image
                          ? <img src={r.product_image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover lg:h-8 lg:w-8" />
                          : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e7f8ef] text-[#0a7a6b] lg:h-8 lg:w-8"><Package size={16} /></span>}
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-[12px] font-bold text-[#1e293b] lg:text-[12.5px]">{r.label}</span>
                          <span className="mt-0.5 block text-[10.5px] font-semibold text-[#64748b] lg:hidden">{r.clicks} Clicks • {r.orders} Orders</span>
                        </span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded-md bg-[#ecfdf5] px-1.5 py-0.5 text-[11px] font-extrabold text-[#059669] lg:hidden">+৳{Math.round(Number(r.commission || 0)).toLocaleString('en-IN')}</span>
                      <span className="hidden text-[12px] font-semibold text-[#475569] lg:block">{r.clicks} Clicks</span>
                      <span className="hidden text-[12px] font-semibold text-[#475569] lg:block">{r.orders} Orders</span>
                      <span className="hidden text-right text-[12px] font-extrabold text-[#059669] lg:block">+{tk(r.commission)}</span>
                      
                    </button>
                  ))}
                  {!(reports?.by_product || []).length && <p className="py-3 text-[11px] font-semibold text-[#64748b]">Link share করলে product performance এখানে আসবে।</p>}
                </div>
              </div>
            </div>

            {/* Top Links + Grow banner */}
            <div className="contents">
              <div className="order-5 rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)] lg:order-none lg:p-4 lg:[grid-area:links]">
                <div className="flex items-center justify-between gap-1">
                  <p className="flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-extrabold tracking-tight text-[#0f172a]">
                    <Link2 size={14} className="shrink-0 text-[#0a7a6b]" />
                    <span className="lg:hidden">Your Share Links</span><span className="hidden lg:inline">Top Links</span>
                  </p>
                  <button onClick={() => setTab('mine')} className="flex shrink-0 items-center gap-0.5 rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[9.5px] font-extrabold text-[#334155]">
                    View All <ArrowUpRight size={10} />
                  </button>
                </div>
                <div className="mt-1">
                  {(reports?.by_link || []).slice(0, 3).map((r: any) => (
                    <div key={r.key} className="flex w-full items-center gap-2 border-b border-[#f1f5f9] py-2 text-left last:border-b-0">
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[11.5px] font-bold text-[#1e293b]">{String(r.label).replace(/^\/r\/[^/]+\//, '/r/')}</span>
                        <span className="mt-0.5 block text-[10px] font-semibold text-[#64748b]">{r.clicks} Clicks • {r.orders} Orders</span>
                      </span>
                      <button onClick={() => copy(window.location.origin + r.label)}
                        className="flex shrink-0 items-center gap-1 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-[10px] font-extrabold text-[#334155]">
                        <CopyIcon size={11} /> Copy Link
                      </button>
                      <button onClick={() => { const u = window.location.origin + r.label; if ((navigator as any).share) (navigator as any).share({ url: u }).catch(() => {}); else copy(u); }}
                        className="flex shrink-0 items-center gap-1 rounded-md border border-[#e2e8f0] bg-white px-2 py-1 text-[10px] font-extrabold text-[#334155] lg:hidden">
                        <Share2 size={11} /> Share
                      </button>
                    </div>
                  ))}
                  {!(reports?.by_link || []).length && <p className="py-3 text-[11px] font-semibold text-[#64748b]">Link share করলে top link এখানে আসবে।</p>}
                </div>
              </div>
              <div className="relative order-7 overflow-hidden rounded-[14px] bg-gradient-to-br from-[#063f3a] via-[#065f57] to-[#0a7a6b] p-3.5 text-white shadow-[0_10px_24px_-16px_rgba(6,63,58,.7)] lg:order-none lg:p-4 lg:[grid-area:grow]">
                <div aria-hidden className="absolute -right-12 -top-16 h-36 w-36 rounded-full bg-[#12a594]/40" />
                <div className="relative flex items-center gap-2">
                  <span className="relative grid h-11 w-11 shrink-0 place-items-center">
                    <Gift size={42} strokeWidth={1.4} className="fill-amber-100 text-amber-500 drop-shadow" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-extrabold leading-tight tracking-tight">Grow Your Earnings!</span>
                    <span className="mt-0.5 block text-[10px] font-medium leading-snug text-white/85">Share your link and get more orders.</span>
                  </span>
                </div>
                <button onClick={() => copy(code)}
                  className="relative mt-2 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#fbbf24] px-3 py-1.5 text-[11px] font-extrabold text-[#451a03] shadow transition hover:bg-[#f59e0b] lg:mt-3 lg:w-auto lg:bg-white lg:px-4 lg:py-2 lg:text-[12px] lg:text-[#065f57] lg:hover:bg-[#ecfdf5]">
                  Copy Your Link <CopyIcon size={12} />
                </button>
                <p className="relative mt-1.5 truncate text-center text-[10px] font-semibold text-white/75 lg:hidden">ribhlife.com/r/{code}</p>
                <div className="relative mt-4 hidden rounded-xl bg-white p-3 text-[#0f172a] lg:block">
                  <p className="text-[12.5px] font-extrabold">Quick Storefront Share</p>
                  <span className="mt-2 flex items-center gap-2">
                    <input readOnly value={`ribhlife.com/r/${code}`} aria-label="Your reseller link"
                      className="min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-2.5 py-2 text-[11.5px] font-semibold text-[#475569]" />
                    <button onClick={() => copy(`${window.location.origin}/r/${code}`)}
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-[#e2e8f0] px-2.5 py-2 text-[11.5px] font-extrabold text-[#334155]">
                      <CopyIcon size={12} /> Copy
                    </button>
                  </span>
                  <span className="mt-2 flex gap-2">
                    <a href={`https://wa.me/?text=${encodeURIComponent(window.location.origin + '/r/' + code)}`} target="_blank" rel="noreferrer"
                      className="rounded-full bg-[#ecfdf5] px-3 py-1.5 text-[11px] font-extrabold text-[#059669]">WhatsApp</a>
                    <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.origin + '/r/' + code)}`} target="_blank" rel="noreferrer"
                      className="rounded-full bg-[#eff6ff] px-3 py-1.5 text-[11px] font-extrabold text-[#2563eb]">Facebook</a>
                  </span>
                </div>
              </div>
            </div>

            {/* Earnings & Wallet Summary (reference 16969 screen 3, mobile) */}
            <div className="order-6 lg:hidden">
              <p className="mb-2 flex items-center gap-1.5 text-[14px] font-extrabold tracking-tight text-[#0f172a]">
                <Wallet size={15} className="text-[#0a7a6b]" /> Earnings & Wallet Summary
              </p>
              <div className="rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)]">
                <p className="text-[11px] font-semibold text-[#64748b]">Available Balance:</p>
                <p className="mt-0.5 text-[24px] font-extrabold leading-tight tracking-tight text-[#0f172a]">৳{Number(me?.earnings?.payable || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                <p className="text-[10.5px] font-medium text-[#64748b]">Ready for immediate withdrawal</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button onClick={() => setTab('mine')} className="flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2 text-[12px] font-extrabold text-white">
                    <Wallet size={14} /> Request Payout
                  </button>
                  <button onClick={() => setTab('mine')} className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-extrabold text-[#334155]">
                    <FileText size={14} /> Ledger
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#f1f5f9] pt-3">
                  <div>
                    <p className="text-[10.5px] font-semibold text-[#64748b]">Pending Commission:</p>
                    <p className="text-[15px] font-extrabold text-[#0f172a]">৳{Number(me?.earnings?.pending || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    <p className="text-[10px] font-medium text-[#64748b]">{statusCount(['new', 'call_confirmed', 'system_confirmed', 'supplier_ordered', 'shipped'])} orders being delivered</p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-semibold text-[#64748b]">Total Disbursed:</p>
                    <p className="text-[15px] font-extrabold text-[#0f172a]">৳{Number(me?.earnings?.paid || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    <p className="truncate text-[10px] font-medium text-[#64748b]">to bKash {maskedBkash}</p>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)]">
                <p className="text-[13px] font-extrabold tracking-tight text-[#0f172a]">Recent Earnings Activity</p>
                <div className="mt-1">
                  {dashOrders.filter((o: any) => o.status === 'delivered' && Number(o.commission || 0) > 0).slice(0, 3).map((o: any) => (
                    <div key={o.id} className="flex items-center gap-2 border-b border-[#f1f5f9] py-2 last:border-b-0">
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-[12px] font-bold text-[#1e293b]">Order #{o.order_code || o.id}</span>
                        <span className="mt-0.5 block truncate text-[10px] font-semibold text-[#64748b]">
                          {new Date(String(o.created_at || '').replace(' ', 'T')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} • {o.product_name || 'Product'} • Commission
                        </span>
                      </span>
                      <span className="shrink-0 text-right leading-tight">
                        <span className="block text-[12px] font-extrabold text-[#059669]">+৳{Math.round(Number(o.commission || 0)).toLocaleString('en-IN')}</span>
                        <span className="mt-0.5 flex items-center justify-end gap-0.5 text-[10px] font-bold text-[#16a34a]">Delivered <CheckCircle2 size={11} /></span>
                      </span>
                    </div>
                  ))}
                  {!dashOrders.some((o: any) => o.status === 'delivered' && Number(o.commission || 0) > 0) &&
                    <p className="py-3 text-[11px] font-semibold text-[#64748b]">Delivered order হলে commission activity এখানে আসবে।</p>}
                </div>
              </div>
            </div>
            </>)}
          </div>

          {/* reference bottom nav: Dashboard / Products / Wallet / Settings */}
          <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e2e8f0] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-20px_rgba(6,63,58,.5)] backdrop-blur lg:hidden"
            aria-label="Reseller dashboard menu">
            <div className="mx-auto grid max-w-[760px] grid-cols-4 px-2 py-1">
              {[
                { k: 'dashboard', label: 'Dashboard', icon: Home },
                { k: 'products', label: 'Products', icon: ShoppingBag },
                { k: 'mine', label: 'Wallet', icon: Wallet },
                { k: 'account', label: 'Settings', icon: Settings },
              ].map(({ k, label, icon: Icon }) => (
                <button key={k} onClick={() => { setTab(k as any); window.scrollTo({ top: 0 }); }}
                  className={`flex flex-col items-center gap-0.5 rounded-[12px] py-1 text-[10.5px] font-extrabold transition ${k === 'dashboard' ? 'bg-[#dcf5e9] text-[#065f57]' : 'text-[#475569] hover:text-[#065f57]'}`}>
                  <Icon size={20} strokeWidth={k === 'dashboard' ? 2.4 : 1.9} />{label}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}

      {/* ---------- directory ---------- */}
      {tab === 'programs' && (
        <div key="programs" className="rl-tab-in mx-auto w-full max-w-[1240px] px-4 pt-3 sm:px-6">
          {/* Impact/CJ/Tradedoubler pattern: Snapshot + To-Do widgets, real data only */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {[
              { icon: Store, label: 'Programs', value: String(shops.length), sub: `${totalItems.toLocaleString('en-IN')} products` },
              { icon: CheckCircle2, label: 'Joined Shops', value: `${joinedSlugs.size}/${shops.length}`, sub: code ? 'My Advertisers' : 'Join to get started' },
              { icon: Percent, label: 'Commission', value: '60%', sub: 'of Net Profit' },
              { icon: Clock3, label: 'Payout', value: 'BDT 500+', sub: 'bKash · on delivery' },
            ].map((w, i) => (
              <div key={w.label} className="saas-card rl-in rounded-2xl border border-[#d5d9d9] bg-white p-4 shadow-[0_12px_32px_-24px_rgba(33,17,51,.35)]" style={{ '--d': `${i * 60}ms` } as React.CSSProperties}>
                <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-[#767676]"><w.icon size={13} className="text-[#f08804]" />{w.label}</p>
                <p className="mt-1 text-[20px] font-extrabold tracking-tight text-[#0f1111]">{w.value}</p>
                <p className="text-[11px] font-semibold text-[#565959]">{w.sub}</p>
              </div>
            ))}
          </div>
          {code && (callPending > 0 || joinedSlugs.size < shops.length || Number(me?.earnings?.payable || 0) >= 500) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#d5d9d9] bg-white p-3.5">
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0f1111]"><Sparkles size={14} className="text-[#f08804]" />To Do</span>
              {callPending > 0 && <button onClick={() => setTab('mine')} className="saas-pill rounded-full bg-[#f08804] px-3 py-1.5 text-[11.5px] font-extrabold text-white">{callPending} orders need a call</button>}
              {joinedSlugs.size < shops.length && <span className="rounded-full bg-[#fef8f2] px-3 py-1.5 text-[11.5px] font-bold text-[#f08804]">{shops.length - joinedSlugs.size} more shops to join</span>}
              {Number(me?.earnings?.payable || 0) >= 500 && <button onClick={() => setTab('mine')} className="saas-pill rounded-full bg-emerald-600 px-3 py-1.5 text-[11.5px] font-extrabold text-white">Payout ready: {tk(me.earnings.payable)}</button>}
            </div>
          )}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#767676]" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search stores & brands..."
              className="w-full rounded-lg border border-[#d5d9d9] py-2.5 pl-9 pr-3 text-[13.5px] outline-none focus:border-[#007185]" />
          </div>
          {/* reference filter pills */}
          <div className="no-scrollbar -mx-4 mt-3.5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {([['all', 'All Programs'], ['internal', 'Internal Shops'], ['external', 'External Brands']] as const).map(([k, label]) => (
              <button key={k} onClick={() => { setType(k); setCats([]); }}
                className={`saas-pill shrink-0 rounded-full px-4 py-2 text-[12.5px] font-bold ${
                  type === k && !cats.length ? 'bg-[#f08804] text-white shadow-[0_10px_20px_-12px_rgba(249,99,2,.8)]'
                                             : 'border border-[#d5d9d9] bg-white text-[#565959] hover:border-[#febd69] hover:text-[#f08804]'}`}>
                {label}
              </button>
            ))}
            {niches.map(n => (
              <button key={n} onClick={() => { setType('all'); setCats(cats.includes(n) ? [] : [n]); }}
                className={`saas-pill shrink-0 rounded-full px-4 py-2 text-[12.5px] font-bold ${
                  cats.includes(n) ? 'bg-[#f08804] text-white shadow-[0_10px_20px_-12px_rgba(249,99,2,.8)]'
                                   : 'border border-[#d5d9d9] bg-white text-[#565959] hover:border-[#febd69] hover:text-[#f08804]'}`}>
                {n}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {([['all', 'All'], ['joined', 'Joined'], ['notjoined', 'Not Joined']] as const).map(([k, label]) => (
              <button key={k} onClick={() => setProgStatus(k)} aria-pressed={progStatus === k}
                className={`saas-pill rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${progStatus === k ? 'bg-[#f08804] text-white' : 'border border-[#d5d9d9] bg-white text-[#565959]'}`}>{label}</button>
            ))}
            <button onClick={() => setFilterOpen(true)} className="saas-btn flex items-center gap-1.5 rounded-lg border border-[#d5d9d9] bg-white px-3 py-1.5 text-[14px] font-bold text-[#0f1111] sm:hidden"><SlidersHorizontal size={15} /> Filters</button>
            <span className="ml-auto flex items-center gap-2">
              <select value={progSort} onChange={e => setProgSort(e.target.value as any)} aria-label="Sort programs"
                className="rounded-lg border border-[#d5d9d9] px-2 py-1.5 text-[12px] font-bold text-[#0f1111]">
                <option value="recommended">Recommended</option>
                <option value="products">Most Products</option>
                <option value="name">Name A–Z</option>
              </select>
              <span className="flex overflow-hidden rounded-lg border border-[#d5d9d9]" role="group" aria-label="View">
                <button onClick={() => setProgView('card')} aria-pressed={progView === 'card'} title="Card view"
                  className={`p-2 ${progView === 'card' ? 'bg-[#f08804] text-white' : 'bg-white text-[#565959]'}`}><LayoutGrid size={15} /></button>
                <button onClick={() => setProgView('list')} aria-pressed={progView === 'list'} title="List view"
                  className={`p-2 ${progView === 'list' ? 'bg-[#f08804] text-white' : 'bg-white text-[#565959]'}`}><List size={15} /></button>
              </span>
            </span>
          </div>

          {filterOpen && createPortal(
            <div className="fixed inset-0 z-[70] sm:hidden" role="dialog" aria-modal="true" aria-label="Filters">
              <div className="absolute inset-0 bg-[#0f1111]/60" onClick={() => setFilterOpen(false)} />
              <div className="dz-drawer absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#d5d9d9] px-5 py-4">
                  <p className="text-[16px] font-extrabold text-[#0f1111]">Filters</p>
                  <button onClick={() => setFilterOpen(false)} aria-label="Close filters" className="grid h-9 w-9 place-items-center rounded-full bg-[#fef8f2] text-[#0f1111]"><X size={18} /></button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  <p className="text-[16px] font-extrabold text-[#0f1111]">Categories</p>
                  <div className="mt-2.5 space-y-1">
                    {niches.map(n => (
                      <label key={n} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium text-[#37475a]">
                        <input type="checkbox" checked={cats.includes(n)}
                          onChange={e => setCats(e.target.checked ? [...cats, n] : cats.filter(c => c !== n))}
                          className="h-5 w-5 shrink-0 accent-[#f08804]" /> {n}
                      </label>
                    ))}
                  </div>
                  <p className="mt-6 text-[16px] font-extrabold text-[#0f1111]">Shop Type</p>
                  <div className="mt-2.5 space-y-1">
                    {([['internal', 'Internal Shops'], ['external', 'External Brands']] as const).map(([k, label]) => (
                      <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium text-[#37475a]">
                        <input type="checkbox" checked={type === k || type === 'all'}
                          onChange={() => setType(type === k ? 'all' : k)} className="h-5 w-5 shrink-0 accent-[#f08804]" /> {label}
                      </label>
                    ))}
                  </div>
                  <p className="mt-6 text-[16px] font-extrabold text-[#0f1111]">Commission Rate</p>
                  <label className="mt-2.5 flex min-h-11 items-center gap-3 text-[15px] font-medium text-[#37475a]">
                    <input type="checkbox" checked readOnly className="h-5 w-5 shrink-0 accent-[#f08804]" /> 60% Net Profit
                  </label>
                </div>
                <div className="border-t border-[#d5d9d9] p-4">
                  <button onClick={() => setFilterOpen(false)} className="saas-btn w-full rounded-[10px] bg-[#f08804] py-3 text-[15px] font-extrabold text-white">Show {visible.length} shops</button>
                </div>
              </div>
            </div>, document.body)}
          <div className="mt-4 sm:grid sm:grid-cols-[190px_1fr] sm:gap-6">
            {/* desktop filter sidebar */}
            <aside className="hidden sm:block">
              <p className="text-[13px] font-extrabold text-[#0f1111]">Categories</p>
              <div className="mt-2 space-y-1.5">
                {niches.map(n => (
                  <label key={n} className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#565959]">
                    <input type="checkbox" checked={cats.includes(n)}
                      onChange={e => setCats(e.target.checked ? [...cats, n] : cats.filter(c => c !== n))}
                      className="h-3.5 w-3.5 accent-[#007185]" /> {n}
                  </label>
                ))}
              </div>
              <p className="mt-5 text-[13px] font-extrabold text-[#0f1111]">Shop Type</p>
              <div className="mt-2 space-y-1.5">
                {([['internal', 'Internal Shops'], ['external', 'External Brands']] as const).map(([k, label]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#565959]">
                    <input type="checkbox" checked={type === k || type === 'all'}
                      onChange={() => setType(type === k ? 'all' : k)} className="h-3.5 w-3.5 accent-[#007185]" /> {label}
                  </label>
                ))}
              </div>
              <p className="mt-5 text-[13px] font-extrabold text-[#0f1111]">Commission Rate</p>
              <label className="mt-2 flex items-center gap-2 text-[12.5px] text-[#565959]">
                <input type="checkbox" checked readOnly className="h-3.5 w-3.5 accent-[#007185]" /> 60% Net Profit
              </label>
            </aside>

            <div>
              {type === 'external' && (
                <p className="rounded-lg border border-[#d5d9d9] p-6 text-center text-[13px] text-[#565959]">
                  বাইরের কোনো ব্র্যান্ড এখনো যোগ হয়নি।
                </p>
              )}
              {progView === 'list' && (
                <div className="divide-y divide-[#d5d9d9] overflow-hidden rounded-2xl border border-[#d5d9d9] bg-white">
                  {visible.map((s, i) => (
                    <div key={s.id} className="rl-in flex items-center gap-3 px-3.5 py-3" style={{ '--d': `${i * 45}ms` } as React.CSSProperties}>
                      <ShopTile s={s} i={i} size={19} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-extrabold text-[#0f1111]">{s.name}
                          {joinedSlugs.has(s.slug) && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">Joined</span>}</p>
                        <p className="truncate text-[11.5px] text-[#565959]">{nicheEn(s)} · {s.product_count} Items · {s.profit_share_pct}% Net Profit · Delivery 2–3 days</p>
                      </div>
                      <button onClick={() => viewProducts(s.slug)} className="saas-btn shrink-0 rounded-lg border border-[#febd69] px-3 py-2 text-[12px] font-extrabold text-[#0f1111]">Products</button>
                      <button onClick={() => joinedSlugs.has(s.slug) ? viewProducts(s.slug) : joinShop(s)}
                        className="saas-btn shrink-0 rounded-lg px-3 py-2 text-[12px] font-extrabold text-white" style={{ background: ORANGE }}>
                        {joinedSlugs.has(s.slug) ? 'Get Links' : 'Join'}
                      </button>
                    </div>
                  ))}
                  {!visible.length && <p className="py-8 text-center text-[13px] text-[#565959]">No shops match this filter.</p>}
                </div>
              )}
              {/* mobile program cards (reference screen 2) */}
              <div className={`space-y-3 sm:hidden ${progView === 'list' ? 'hidden' : ''}`}>
                {visible.map((s, i) => {
                  return (
                    <article key={s.id} className="saas-card rl-in rounded-2xl border border-[#d5d9d9] bg-white p-4 shadow-[0_10px_28px_-24px_rgba(249,99,2,.4)]"
                      style={{ '--d': `${i * 65}ms` } as React.CSSProperties}>
                      <div className="flex items-start gap-3">
                        <ShopTile s={s} i={i} />
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-[15px] font-extrabold tracking-tight text-[#0f1111]">{s.name}</h2>
                          <p className="truncate text-[12px] font-medium text-[#565959]">{nicheEn(s)}</p>
                        </div>
                        <ShopLogo name={s.name} slug={s.slug} size="lg" />
                      </div>
                      <p className="mt-2.5">
                        <span className="rounded-md bg-[#fdeeda] px-2 py-1 text-[11px] font-extrabold text-[#f08804]">
                          Up to {s.profit_share_pct}% of Net Profit
                        </span>
                        <span className="ml-2 text-[11px] font-semibold text-[#767676]">{s.product_count} Items • Internal</span>
                        {joinedSlugs.has(s.slug) && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">Joined</span>}
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2.5">
                        <button onClick={() => viewProducts(s.slug)}
                          className="saas-btn rounded-[9px] border border-[#febd69] bg-white py-2.5 text-[13px] font-extrabold text-[#0f1111] hover:border-[#f08804] hover:text-[#f08804]">
                          View Program
                        </button>
                        <button onClick={() => joinedSlugs.has(s.slug) ? viewProducts(s.slug) : joinShop(s)}
                          className="saas-btn rounded-[9px] py-2.5 text-[13px] font-extrabold text-white hover:bg-[#c7511f]" style={{ background: ORANGE }}>
                          Get Links
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {/* desktop 2-col cards */}
              <div className={`hidden gap-3.5 lg:grid-cols-2 ${progView === 'list' ? '' : 'sm:grid'}`}>
                {visible.map((s, i) => (
                  <article key={s.id} className="saas-card rl-in rounded-2xl border border-[#d5d9d9] bg-white p-4 shadow-[0_10px_28px_-24px_rgba(249,99,2,.4)]" style={{ '--d': `${i * 70}ms` } as React.CSSProperties}>
                    <div className="flex items-start gap-3">
                      <ShopTile s={s} i={i} />
                      <div className="min-w-0">
                        <h2 className="truncate text-[14.5px] font-extrabold text-[#0f1111]">{s.name}</h2>
                        <p className="truncate text-[11.5px] text-[#565959]">{nicheEn(s)} | {s.product_count} Items</p>
                      </div>
                    </div>
                    <p className="mt-3 border-t border-[#d5d9d9] pt-2.5">
                      <span className="rounded-md bg-[#fdeeda] px-2 py-1 text-[11px] font-extrabold text-[#f08804]">
                        Up to {s.profit_share_pct}% of Net Profit
                      </span>
                      <span className="ml-2 text-[11px] font-semibold text-[#767676]">{s.product_count} Items • Internal</span>
                      {joinedSlugs.has(s.slug) && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">Joined</span>}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button onClick={() => viewProducts(s.slug)}
                        className="saas-btn rounded-[9px] border border-[#febd69] bg-white py-2.5 text-[13px] font-extrabold text-[#0f1111] hover:border-[#f08804] hover:text-[#f08804]">
                        View Program
                      </button>
                      <button onClick={() => joinedSlugs.has(s.slug) ? viewProducts(s.slug) : joinShop(s)}
                        className="saas-btn rounded-[9px] py-2.5 text-[13px] font-extrabold text-white hover:bg-[#c7511f]" style={{ background: ORANGE }}>
                        Get Links
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {!shops.length && <div className="space-y-3 py-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-[68px] rounded-xl" />)}</div>}
              {!!shops.length && !visible.length && type !== 'external' &&
                <p className="py-8 text-center text-[13px] text-[#565959]">এই নামে কোনো shop নেই।</p>}
            </div>
          </div>
        </div>
      )}

      {/* ---------- products: ready to post (separate from Programs) ---------- */}
      {tab === 'products' && (
        <div key="products" className="rl-tab-in mx-auto w-full max-w-[1240px] px-4 pt-3 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f1111] via-[#232f3e] to-[#007185] p-5 text-white shadow-[0_24px_48px_-28px_rgba(91,33,182,.8)]">
            <div aria-hidden className="absolute -right-10 -top-14 h-40 w-40 rotate-12 rounded-[36px] bg-[#f08804]/80" />
            <div className="relative">
              <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-white/70">Ready to post</p>
              <h2 className="mt-1 text-[24px] font-extrabold leading-tight">ছবি, দাম আর commission<br/>এক জায়গায়</h2>
              <p className="mt-2 max-w-[420px] text-[13px] leading-relaxed text-white/75">এক click-এ tracking link, coupon আর ready caption copy করে post করো।</p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11.5px] font-extrabold">
                <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">{prodTotal.toLocaleString('en-IN')} products</span>
                <span className="rounded-full bg-[#f08804] px-3 py-1.5">60% Net Profit</span>
                <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">Cash on Delivery</span>
              </div>
            </div>
          </div>
          <div className="sticky top-2 z-30 mt-3 rounded-3xl border border-[#d5d9d9] bg-white/95 p-3 shadow-[0_18px_40px_-30px_rgba(33,17,51,.55)] backdrop-blur">
            <div className="relative">
              <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#767676]" />
              <input value={prodQ} onChange={e => setProdQ(e.target.value)} placeholder="Product খোঁজো (নাম / SKU)..."
                className="w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] py-3 pl-10 pr-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
            </div>
            <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
              <button onClick={() => setProdShop('')} className={`shrink-0 rounded-full px-3.5 py-2 text-[12.5px] font-extrabold ${!prodShop ? 'bg-[#0f1111] text-white' : 'bg-[#edfdff] text-[#37475a]'}`}>সব Shop</button>
              {shops.map(sh => (
                <button key={sh.id} onClick={() => setProdShop(sh.slug)} className={`flex shrink-0 items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3.5 text-[12.5px] font-extrabold ${prodShop === sh.slug ? 'bg-[#f08804] text-white' : 'bg-[#edfdff] text-[#37475a]'}`}>
                  <ShopLogo name={sh.name} slug={sh.slug} size="xs" />{sh.name}
                </button>))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <select value={prodSort} onChange={e => setProdSort(e.target.value as any)} aria-label="সাজানো"
                className="rounded-2xl border border-[#d5d9d9] bg-white px-3 py-2.5 text-[13px] font-extrabold text-[#0f1111]">
                <option value="best_selling">Best Selling</option>
                <option value="commission">High Commission</option>
                <option value="newest">Newest</option>
              </select>
              <button onClick={() => setInStockOnly(v => !v)} aria-pressed={inStockOnly}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-[13px] font-extrabold ${inStockOnly ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-[#d5d9d9] text-[#565959]'}`}>
                <span className={`relative h-5 w-9 shrink-0 rounded-full ${inStockOnly ? 'bg-emerald-600' : 'bg-[#d5d9d9]'}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${inStockOnly ? 'left-[18px]' : 'left-0.5'}`} />
                </span>শুধু In Stock
              </button>
            </div>
            <details className="group mt-2">
              <summary className="cursor-pointer list-none rounded-2xl bg-[#fef8f2] px-3.5 py-2.5 text-[12.5px] font-extrabold text-[#c7511f]">Clickref tracking <span className="font-semibold text-[#767676]">(optional — facebook / tiktok)</span></summary>
              <input value={clickref} onChange={e => setClickref(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                placeholder="যেমন: facebook"
                className="mt-2 w-full rounded-2xl border border-dashed border-[#febd69] bg-white px-3.5 py-2.5 text-[13px] outline-none focus:border-[#f08804]" />
            </details>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <article key={p.id} className="saas-card rl-in overflow-hidden rounded-2xl border border-[#d5d9d9] bg-white shadow-[0_10px_28px_-24px_rgba(249,99,2,.4)]" style={{ '--d': `${Math.min(i, 11) * 55}ms` } as React.CSSProperties}>
                <button onClick={() => setOffer(p)} className="block w-full text-left">
                  <span className="relative block overflow-hidden bg-[#eaeded]">
                    <img src={p.images?.[0] || ''} alt={p.name_bn || p.name_en} loading="lazy"
                      className="aspect-square w-full object-contain transition duration-500 hover:scale-[1.04]" />
                    {p.commission_tk != null && <span className="absolute left-2 top-2 rounded-full bg-[#f08804] px-2.5 py-1 text-[10.5px] font-extrabold text-white shadow">+{tk(p.commission_tk)}</span>}
                    <span className={`absolute right-2 top-2 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold text-white ${p.stock > 0 ? 'bg-emerald-600' : 'bg-red-600'}`}>{p.stock > 0 ? 'In Stock' : 'Stock শেষ'}</span>
                  </span>
                  <span className="block px-3 pt-3">
                    <span className="line-clamp-2 block min-h-[36px] text-[13px] font-bold leading-snug text-[#0f1111]">{p.name_bn || p.name_en}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-[#767676]">SKU: {p.sku} • {p.shop_name}</span>
                    <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
                      <b className="text-[14px] text-[#0f1111]">{tk(p.price)}</b>
                      {p.stock > 0
                        ? <span className="text-[11px] font-bold text-emerald-600">In Stock</span>
                        : <span className="text-[11px] font-bold text-red-600">Stock শেষ</span>}
                    </span>
                    {p.commission_tk != null
                      ? <span className="block text-[11.5px] font-extrabold text-[#f08804]">Commission: {tk(p.commission_tk)}</span>
                      : <span className="block text-[11.5px] font-semibold text-[#767676]">Commission হিসাব নেই</span>}
                  </span>
                </button>
                <div className="grid grid-cols-4 gap-1 p-2.5">
                  <button title="Copy Link" aria-label="Copy Link"
                    onClick={() => code ? copy(trackLink(p)) : needJoin()}
                    className="flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[9.5px] font-extrabold text-white" style={{ background: ORANGE }}>
                    <Link2 size={15} />Link
                  </button>
                  <button title="Copy Coupon" aria-label="Copy Coupon"
                    onClick={() => code ? copy(code) : needJoin()}
                    className="flex flex-col items-center gap-0.5 rounded-lg border border-[#d5d9d9] py-1.5 text-[9.5px] font-extrabold text-[#37475a]">
                    <Tag size={15} />Coupon
                  </button>
                  <button title="Ready Caption Copy" aria-label="Ready Caption Copy"
                    onClick={() => code ? copy(captionFor(p)) : needJoin()}
                    className="flex flex-col items-center gap-0.5 rounded-lg border border-[#d5d9d9] py-1.5 text-[9.5px] font-extrabold text-[#37475a]">
                    <FileText size={15} />Caption
                  </button>
                  {p.images?.[0] ? (
                    <a title="Download Media" aria-label="Download Media" href={p.images[0]} download target="_blank" rel="noreferrer"
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#d5d9d9] py-1.5 text-[9.5px] font-extrabold text-[#37475a]">
                      <Download size={15} />Media
                    </a>
                  ) : (
                    <span className="flex flex-col items-center gap-0.5 rounded-lg border border-[#d5d9d9] py-1.5 text-[9.5px] font-extrabold text-[#aab7b8]">
                      <Download size={15} />Media
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
          {prodLoading && !products.length && (
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({length:8}).map((_,i)=><div key={i} className="skeleton aspect-[3/4] rounded-2xl" />)}</div>)}
          {!prodLoading && !products.length && (
            <div className="mt-4 rounded-3xl border border-dashed border-[#d5d9d9] bg-white px-6 py-12 text-center">
              <ShoppingBag className="mx-auto text-[#aab7b8]" size={36} />
              <p className="mt-3 text-[15px] font-extrabold text-[#0f1111]">এই filter-এ product নেই</p>
              <p className="mt-1 text-[12.5px] text-[#565959]">অন্য shop বাছো বা search মুছে দাও।</p>
              <button onClick={() => { setProdQ(''); setProdShop(''); }} className="mt-4 rounded-full bg-[#f08804] px-5 py-2.5 text-[13px] font-extrabold text-white">সব product দেখাও</button>
            </div>)}
          {products.length < prodTotal && (
            <button onClick={loadMoreProducts}
              className="mx-auto mt-5 block rounded-lg border border-[#d5d9d9] px-6 py-2.5 text-[13px] font-extrabold text-[#0f1111]">
              আরো product দেখাও ({products.length}/{prodTotal})
            </button>
          )}
        </div>
      )}

      {/* ---------- payouts & orders / publisher dashboard ---------- */}
      {tab === 'mine' && (
        <div key="mine" className="rl-tab-in mx-auto w-full max-w-[1240px] px-4 pt-3 sm:px-6">
          {!user && <p className="py-6 text-[13.5px]"><Link className="font-bold" style={{ color: ORANGE }} to="/login?next=/reseller">Login করো</Link> — তারপর নিজের order দেখবে।</p>}
          {user && !code && <p className="py-6 text-[13.5px] text-[#565959]">আগে reseller join করো — উপরে bKash number দাও।</p>}
          {code && me && (
            <>
              <p className="hidden text-[15px] font-extrabold text-[#0f1111] sm:block">Publisher Dashboard</p>
              <div className="mt-2 grid grid-cols-2 divide-x divide-[#d5d9d9] rounded-xl border border-[#d5d9d9] bg-[#eaeded]">
                <div className="p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#565959]">Approved Balance:</p>
                  <p className="text-[19px] font-extrabold text-[#0f1111]"><AnimatedCounter value={Number(me.earnings.payable || 0)} format={v => tk(v)} /></p>
                </div>
                <div className="p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#565959]">Pending Commission:</p>
                  <p className="text-[19px] font-extrabold text-[#0f1111]"><AnimatedCounter value={Number(me.earnings.pending || 0)} format={v => tk(v)} /></p>
                </div>
              </div>

              {/* CJ/PartnerStack/Tradedoubler pattern: real KPI snapshot + activity */}
              <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-5">
                {[
                  { icon: MousePointerClick, label: 'Clicks', value: String(myClicks) },
                  { icon: ShoppingCart, label: 'Orders', value: String(myOrders) },
                  { icon: CheckCircle2, label: 'Delivered', value: String(myDelivered) },
                  { icon: TrendingUp, label: 'Conversion', value: myClicks ? conversionPct.toFixed(1) + '%' : '—' },
                  { icon: Percent, label: 'EPC / 100 clicks', value: myClicks ? tk(epc100) : '—' },
                ].map((w, i) => (
                  <div key={w.label} className="saas-card rl-in rounded-2xl border border-[#d5d9d9] bg-white p-3.5" style={{ '--d': `${i * 55}ms` } as React.CSSProperties}>
                    <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-[#767676]"><w.icon size={13} className="text-[#f08804]" />{w.label}</p>
                    <p className="mt-1 text-[19px] font-extrabold tracking-tight text-[#0f1111]">{w.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setTab('products')} className="saas-btn flex items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-extrabold text-white" style={{ background: ORANGE }}>
                  <Link2 size={14} /> Create a Link
                </button>
                <button onClick={() => setTab('programs')} className="saas-btn flex items-center gap-1.5 rounded-full border border-[#febd69] bg-white px-4 py-2 text-[12.5px] font-extrabold text-[#0f1111]">
                  Find your next shop <ArrowUpRight size={14} />
                </button>
                {callPending > 0 && <span className="flex items-center rounded-full bg-[#fdeeda] px-3 py-2 text-[12px] font-extrabold text-[#c7511f]">{callPending}টা order-এ কল confirm বাকি</span>}
              </div>
              <div className="mt-4 hidden rounded-3xl border border-[#d5d9d9] bg-white p-5 shadow-[0_16px_38px_-30px_rgba(33,17,51,.5)] sm:block">
                <div className="flex items-center justify-between">
                  <p className="text-[13.5px] font-extrabold text-[#0f1111]">Clicks vs Delivered Orders</p>
                  <span className="rounded border border-[#d5d9d9] px-2 py-0.5 text-[11px] font-semibold text-[#565959]">30 days</span>
                </div>
                <Chart orders={me.orders} clicks={me.clicks} />
                <p className="mt-1 flex gap-6 text-[12px] text-[#565959]">
                  <span>Clicks <b className="text-[#0f1111]">{me.clicks}</b></span>
                  <span>Orders <b className="text-[#0f1111]">{me.orders.length}</b></span>
                  <span>Delivered <b className="text-[#0f1111]">{me.orders.filter((o: any) => o.status === 'delivered').length}</b></span>
                </p>
              </div>

              {reports && (
                <div className="relative mt-4 overflow-hidden rounded-3xl bg-[#0f1111] p-5 text-white shadow-[0_28px_56px_-32px_rgba(33,17,51,.9)]">
                  <div aria-hidden className="absolute -right-14 -top-20 h-52 w-52 rotate-12 rounded-[44px] bg-gradient-to-br from-[#007185] to-[#f08804] opacity-80" />
                  <div aria-hidden className="absolute -bottom-24 -left-10 h-44 w-44 rounded-full bg-[#007185]/40 blur-2xl" />
                  <div className="relative">
                    <div className="flex items-center justify-between gap-3">
                      <p className="flex items-center gap-2.5 text-[16px] font-extrabold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/12 ring-1 ring-white/25"><TrendingUp size={17}/></span>Tracking Report</p>
                      <span className="rounded-full bg-white/12 px-3 py-1 text-[11px] font-extrabold ring-1 ring-white/25">Last {reports.days} days</span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      {[
                        ['Clicks', reports.summary.clicks], ['Unique Clicks', reports.summary.unique_clicks ?? '—'], ['Orders', reports.summary.orders], ['Delivered', reports.summary.delivered],
                        ['Commission', tk(reports.summary.commission)],
                        ['Conversion', reports.summary.conversion_pct != null ? reports.summary.conversion_pct + '%' : '—'],
                        ['EPC', reports.summary.epc != null ? tk(reports.summary.epc) : '—'],
                      ].map(([label, v]: any) => (
                        <div key={label} className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15 backdrop-blur">
                          <p className="text-[9.5px] font-extrabold uppercase tracking-[.14em] text-white/60">{label}</p>
                          <p className="mt-0.5 truncate text-[16px] font-extrabold tracking-tight">{v}</p>
                        </div>))}
                    </div>
                    <p className="mt-3 text-[11.5px] font-semibold text-white/65">Reversal {reports.summary.reversal_pct ?? '—'}% · click থেকে delivery পর্যন্ত সব tracking এখানে।</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {[['By Shop', reports.by_shop], ['By Product', reports.by_product], ['By Clickref', reports.by_clickref]].map(([title, rows]: any) => {
                        const maxC = Math.max(1, ...(rows || []).map((r: any) => Number(r.clicks || 0)));
                        return (
                        <div key={title} className="rounded-2xl bg-white/[.07] p-3.5 ring-1 ring-white/10">
                          <p className="text-[10.5px] font-extrabold uppercase tracking-[.14em] text-[#ffb27a]">{title}</p>
                          <ul className="mt-2.5 space-y-2.5">
                            {(rows || []).slice(0, 5).map((r: any) => (
                              <li key={r.key}>
                                <span className="flex justify-between gap-2 text-[11.5px]"><span className="min-w-0 truncate font-bold">{r.label}</span><span className="shrink-0 text-white/65">{r.clicks} click · {r.orders} order</span></span>
                                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/15"><span className="rl-bar block h-full rounded-full bg-gradient-to-r from-[#007185] to-[#f08804]" style={{ width: `${Math.max(6, Number(r.clicks || 0) / maxC * 100)}%` }} /></span>
                                <span className="mt-0.5 block text-[10.5px] font-semibold text-white/55">Commission {tk(r.commission)}</span>
                              </li>))}
                            {!(rows || []).length && <li className="text-[12px] text-white/55">Data নেই — link share করলে এখানে আসবে।</li>}
                          </ul>
                        </div>); })}
                    </div>
                  </div>
                </div>
              )}
              <div className="mt-4 rounded-3xl border border-[#d5d9d9] bg-white p-5 shadow-[0_16px_38px_-30px_rgba(33,17,51,.5)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2.5 text-[16px] font-extrabold text-[#0f1111]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#fdeeda] text-[#f08804]"><ClipboardList size={17}/></span>Transactions</p>
                  <span className="flex gap-1">
                    {[['', 'All'], ['pending', 'Pending'], ['hold', 'Hold'], ['confirmed', 'Confirmed'], ['declined', 'Declined']].map(([v, l]) => (
                      <button key={v} onClick={() => setTxnFilter(v)}
                        className={`rounded-full px-3 py-1.5 text-[11.5px] font-extrabold transition ${txnFilter === v ? 'bg-[#0f1111] text-white' : 'bg-[#edfdff] text-[#37475a] hover:bg-[#fdeeda]'}`}>{l}</button>
                    ))}
                  </span>
                </div>
                <div className="mt-2 divide-y divide-[#d5d9d9]">
                  {txns.slice(0, 10).map((t: any) => (
                    <div key={t.id} className="flex items-center gap-3 py-3">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${t.transaction_status === 'confirmed' ? 'bg-emerald-50 text-emerald-600' : t.transaction_status === 'declined' ? 'bg-red-50 text-red-600' : 'bg-[#fef8f2] text-[#f08804]'}`}><Wallet size={16}/></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-extrabold text-[#0f1111]">{t.code}</span>
                        <span className="block truncate text-[11.5px] text-[#565959]">{t.product_name}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[13.5px] font-extrabold text-[#0f1111]">{tk(t.commission)}</span>
                        <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold capitalize ${t.transaction_status === 'confirmed' ? 'bg-emerald-100 text-emerald-700' : t.transaction_status === 'declined' ? 'bg-red-100 text-red-700' : 'bg-[#fdeeda] text-[#c7511f]'}`}>{t.transaction_status}</span>
                      </span>
                    </div>))}
                  {!txns.length && <p className="py-3 text-[12.5px] text-[#565959]">Transaction নেই</p>}
                </div>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
                <div className="rounded-3xl border border-[#d5d9d9] bg-white p-5 shadow-[0_16px_38px_-30px_rgba(33,17,51,.5)]">
                  <p className="flex items-center gap-2.5 text-[16px] font-extrabold text-[#0f1111]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#edfdff] text-[#007185]"><Package size={17}/></span>Recent Orders</p>
                  <div className="mt-2 divide-y divide-[#d5d9d9]">
                    {me.orders.map((o: any) => (
                      <div key={o.id} className="py-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-bold text-[#0f1111]">Order {o.code}</p>
                            <p className="truncate text-[12px] text-[#565959]">{o.product_name} • {tk(o.sell_price)}</p>
                            <p className="truncate text-[12px] text-[#565959]">{o.customer_name} · {o.customer_phone}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[13px] font-extrabold text-[#0f1111]">{tk(o.commission)}</p>
                            <span className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${(STATUS[o.status] || STATUS.new)[1]}`}>
                              {(STATUS[o.status] || STATUS.new)[0]}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 text-[11.5px] text-[#565959]">
                          Source: {o.source || 'link'}{o.sub_id ? ` · clickref: ${o.sub_id}` : ''}
                          {o.tracking_code ? ` · ${o.courier_name || 'Courier'}: ${o.tracking_code}` : ''}
                          {' '}<button onClick={() => toggleOrder(o.id)} className="font-bold text-[#f08804] underline">
                            {orderDetail[o.id] ? 'Timeline বন্ধ' : 'Timeline'}</button>
                        </p>
                        {orderDetail[o.id] && (
                          <ol className="mt-2 space-y-1.5 border-l-2 border-[#d5d9d9] pl-3">
                            {(orderDetail[o.id].events || []).map((e: any, i: number) => (
                              <li key={i} className="text-[12px] text-[#565959]">
                                <b className="text-[#0f1111]">{e.event_type}</b> — {e.note || ''} <span className="text-[#767676]">{String(e.created_at).slice(0, 16)}</span>
                              </li>))}
                            {!orderDetail[o.id].events?.length && <li className="text-[12px] text-[#565959]">Event নেই</li>}
                          </ol>
                        )}
                        {!['delivered', 'returned', 'cancelled'].includes(o.status) && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <a href={`tel:${o.customer_phone}`} className="flex items-center gap-1 rounded-lg bg-[#f08804] px-2.5 py-1.5 text-[11.5px] font-bold text-white">
                              <Phone size={12} /> কল করো
                            </a>
                            <button onClick={() => callResult(o.id, 'confirmed')} className="rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold text-white" style={{ background: ORANGE }}>ক্রেতা confirm করেছে</button>
                            <button onClick={() => callResult(o.id, 'no_answer')} className="rounded-lg bg-[#fdeeda] px-2.5 py-1.5 text-[11.5px] font-bold text-[#c7511f]">ধরেনি</button>
                            <button onClick={() => callResult(o.id, 'refused')} className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11.5px] font-bold text-red-700">নেবে না</button>
                          </div>
                        )}
                      </div>
                    ))}
                    {!me.orders.length && <p className="py-4 text-[13px] text-[#565959]">এখনো order আসেনি। Link share করো।</p>}
                  </div>
                </div>

                <div className="space-y-4">
                <div className="rounded-3xl border border-[#d5d9d9] bg-white p-5 shadow-[0_16px_38px_-30px_rgba(33,17,51,.5)]">
                  <p className="flex items-center gap-2.5 text-[16px] font-extrabold text-[#0f1111]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#fdeeda] text-[#f08804]"><Sparkles size={17}/></span>Activity</p>
                  <ol className="mt-2 space-y-2.5">
                    {me.orders.slice(0, 5).map((o: any) => (
                      <li key={o.id} className="relative pl-5 text-[12.5px] text-[#565959]">
                        <span aria-hidden className="absolute left-0 top-1 h-2.5 w-2.5 rounded-full bg-[#f08804] ring-4 ring-[#fdeeda]" />
                        <b className="text-[#0f1111]">Order {o.code}</b> — {(STATUS[o.status] || STATUS.new)[0]} · commission {tk(o.commission)}
                      </li>
                    ))}
                    {!me.orders.length && <li className="text-[12.5px] text-[#565959]">Link share করলে activity এখানে আসবে।</li>}
                  </ol>
                </div>
                <div className="h-fit overflow-hidden rounded-3xl border border-[#ffe0cc] bg-gradient-to-b from-[#fffaf6] to-white p-5 shadow-[0_16px_38px_-30px_rgba(249,99,2,.65)]">
                  <p className="flex items-center justify-between text-[15px] font-extrabold text-[#0f1111]">
                    bKash Payout <span className="text-[11px] font-semibold text-[#565959]">Min. BDT 500</span>
                  </p>
                  <label className="mt-3 block text-[11px] font-semibold text-[#565959]">bKash Number</label>
                  <input value={bkash || me.profile?.bkash_number || ''} onChange={e => setBkash(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] px-4 py-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
                  <label className="mt-3 block text-[11px] font-semibold text-[#565959]">Amount</label>
                  <input value={payAmt} onChange={e => setPayAmt(e.target.value)} inputMode="numeric"
                    placeholder={String(Math.round(me.earnings.payable))}
                    className="mt-1 w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] px-4 py-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
                  <button onClick={requestPayout}
                    className="mt-3.5 w-full rounded-lg bg-[#f08804] py-3 text-[13.5px] font-extrabold text-white">
                    Request bKash Payout
                  </button>
                  <p className="mt-2 text-[11.5px] text-[#565959]">Available: {tk(me.earnings.payable)} · Payment পেয়েছো: {tk(me.earnings.paid)}</p>
                  {(me.payout_requests || []).slice(0, 5).map((r: any) => (
                    <p key={r.id} className="mt-1 flex justify-between text-[11.5px] text-[#565959]">
                      <span>{tk(r.amount)}</span><b>{r.status}</b></p>))}
                </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ---------- publisher account (reference 16806, right phone) ---------- */}
      {tab === 'account' && (
        <div className="mx-auto w-full max-w-[560px] px-4 pt-3 sm:px-5">
          {!user && <p className="py-6 text-[13.5px]"><Link className="font-bold" style={{ color: ORANGE }} to="/login?next=/reseller">Login করো</Link> — তারপর তোমার profile দেখবে।</p>}
          {user && !code && <p className="py-6 text-[13.5px] text-[#565959]">আগে reseller join করো — উপরে bKash number দাও।</p>}
          {code && me && (
            <>
              {/* Facebook-style profile header: cover photo, round profile
                  picture with camera badge, name, bio, Edit profile.
                  Reseller edits their own profile (Huzaif 2026-12-20). */}
              <input ref={avatarInput} type="file" accept="image/*" className="hidden"
                onChange={e => uploadProfileImage('avatar', e.target.files?.[0])} />
              <input ref={coverInput} type="file" accept="image/*" className="hidden"
                onChange={e => uploadProfileImage('cover', e.target.files?.[0])} />
              <div className="overflow-hidden rounded-3xl border border-[#d5d9d9] bg-white shadow-[0_16px_38px_-30px_rgba(33,17,51,.5)]">
                <div className="relative h-36 bg-gradient-to-br from-[#0f1111] via-[#232f3e] to-[#007185] sm:h-44">
                  {me.profile?.cover_url
                    ? <img src={me.profile.cover_url} alt="Cover" className="h-full w-full object-cover" />
                    : <div aria-hidden className="absolute -right-10 -top-16 h-44 w-44 rotate-12 rounded-[40px] bg-[#f08804]/80" />}
                  <button onClick={() => coverInput.current?.click()} disabled={uploading === 'cover'}
                    className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-extrabold text-[#0f1111] shadow transition hover:bg-[#eaeded] disabled:opacity-60">
                    <Camera size={14} /> {uploading === 'cover' ? 'Save হচ্ছে…' : 'Edit cover photo'}
                  </button>
                </div>
                <div className="px-5 pb-5">
                  <div className="relative -mt-12 flex items-end justify-between sm:-mt-14">
                    <div className="relative">
                      {me.profile?.avatar_url
                        ? <img src={me.profile.avatar_url} alt="Profile" className="h-24 w-24 rounded-full object-cover ring-4 ring-white sm:h-28 sm:w-28" />
                        : <span className="grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-[#232f3e] to-[#007185] text-[34px] font-extrabold text-white ring-4 ring-white sm:h-28 sm:w-28">
                            {(me.profile?.display_name || user?.full_name || 'R').slice(0, 1)}
                          </span>}
                      <button onClick={() => avatarInput.current?.click()} disabled={uploading === 'avatar'}
                        aria-label="Profile ছবি বদলাও"
                        className="absolute bottom-1 right-1 grid h-8 w-8 place-items-center rounded-full bg-[#e4e6eb] text-[#0f1111] ring-2 ring-white transition hover:bg-[#d8dadf] disabled:opacity-60">
                        <Camera size={15} />
                      </button>
                    </div>
                    {me.profile?.status === 'active' && (
                      <span className="mb-1 flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        <Check size={12} /> Verified
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2.5 flex items-center gap-1.5 text-[24px] font-extrabold leading-tight tracking-tight text-[#0f1111]">
                    {me.profile?.display_name || user?.full_name}
                    {me.profile?.status === 'active' && <BadgeCheck size={19} className="shrink-0 text-[#007185]" />}
                  </h2>
                  <p className="text-[12.5px] font-semibold text-[#565959]">Publisher ID: #{code}</p>
                  {me.profile?.bio && <p className="mt-1.5 whitespace-pre-line text-[14px] leading-snug text-[#0f1111]">{me.profile.bio}</p>}
                  <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold text-[#565959]">
                    <span><b className="text-[#0f1111]">{joinedSlugs.size}</b> Joined shops</span>
                    <span><b className="text-[#0f1111]">{validatedSales}</b> Validated sales</span>
                    <span><b className="text-[#0f1111]">{Number(me.clicks || 0).toLocaleString('en-IN')}</b> Link clicks</span>
                  </p>
                  <div className="mt-4 flex gap-2.5">
                    <button onClick={openEditProfile}
                      className="saas-btn flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#f08804] py-2.5 text-[14px] font-extrabold text-white shadow-[0_14px_28px_-16px_rgba(249,99,2,.9)]">
                      <Pencil size={15} /> Edit profile
                    </button>
                    <button onClick={() => copy(code)}
                      className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#e4e6eb] px-2 py-2.5 text-[12.5px] font-extrabold text-[#0f1111] transition hover:bg-[#d8dadf]">
                      <Tag size={15} /> Coupon: {code} <Copy size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Intro — Facebook-style details, only what's filled in */}
              <div className="mt-3 rounded-3xl border border-[#d5d9d9] bg-white p-5 shadow-[0_12px_30px_-26px_rgba(33,17,51,.5)]">
                <p className="flex items-center justify-between text-[16px] font-extrabold text-[#0f1111]">
                  Intro
                  <button onClick={openEditProfile} aria-label="Intro edit করো"
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#e4e6eb] text-[#0f1111] transition hover:bg-[#d8dadf]">
                    <Pencil size={14} />
                  </button>
                </p>
                <div className="mt-2.5 space-y-2 text-[13.5px] text-[#0f1111]">
                  {me.profile?.location && (
                    <p className="flex items-center gap-2.5"><MapPin size={16} className="shrink-0 text-[#565959]" /> থাকে <b>{me.profile.location}</b></p>
                  )}
                  {me.profile?.website_url && (
                    <p className="flex items-center gap-2.5"><Globe size={16} className="shrink-0 text-[#565959]" />
                      <a href={me.profile.website_url.startsWith('http') ? me.profile.website_url : `https://${me.profile.website_url}`}
                        target="_blank" rel="noreferrer" className="truncate font-semibold text-[#007185] hover:underline">{me.profile.website_url}</a></p>
                  )}
                  <p className="flex items-center gap-2.5"><Megaphone size={16} className="shrink-0 text-[#565959]" />
                    {({ social: 'Social media', website: 'Website / blog', video: 'Video', messaging: 'Messaging', other: 'Other' } as any)[me.profile?.promotional_type || 'social']} দিয়ে promote করে
                    {(me.channels || []).length > 0 && <span className="font-semibold text-[#565959]">· {(me.channels || []).length} channel</span>}
                  </p>
                  {me.profile?.created_at && (
                    <p className="flex items-center gap-2.5"><CalendarDays size={16} className="shrink-0 text-[#565959]" />
                      Joined {new Date(String(me.profile.created_at).replace(' ', 'T') + 'Z')
                        .toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                    </p>
                  )}
                  {!me.profile?.bio && !me.profile?.location && (
                    <button onClick={openEditProfile} className="text-[13px] font-bold text-[#007185] hover:underline">
                      Bio আর location যোগ করো — Edit profile
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-emerald-700"><Wallet size={13}/>Approved</p>
                  <p className="mt-1 text-[21px] font-extrabold tracking-tight text-[#0f1111]"><AnimatedCounter value={Number(me.earnings.payable || 0)} format={v => tk(v)} /></p>
                  <p className="text-[11px] font-semibold text-[#565959]">Withdraw করা যাবে</p>
                </div>
                <div className="rounded-3xl border border-[#ffe0cc] bg-[#fef8f2] p-4">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-[#c7511f]"><Clock3 size={13}/>Pending</p>
                  <p className="mt-1 text-[21px] font-extrabold tracking-tight text-[#0f1111]"><AnimatedCounter value={Number(me.earnings.pending || 0)} format={v => tk(v)} /></p>
                  <p className="text-[11px] font-semibold text-[#565959]">{Number(me.earnings.hold || 0) > 0 ? `Hold: ${tk(me.earnings.hold)} — delivery-র ৭ দিন পর approved` : 'Delivery-র ৭ দিন পর approved হবে'}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {[
                  { icon: Wallet, label: 'bKash Number', sub: maskedBkash, go: () => setTab('mine') },
                  { icon: Tag, label: 'Payout Threshold', sub: 'Min. BDT 500', go: () => setTab('mine') },
                  { icon: Store, label: 'Joined Stores', sub: `${joinedSlugs.size}/${shops.length} Shop-এ join করা`, go: () => setTab('programs') },
                  { icon: Megaphone, label: 'Promoted Channels', sub: 'Tracking link / coupon share করো', go: () => setTab('products') },
                  { icon: ShoppingCart, label: 'Total Validated Sales', sub: `${validatedSales} Orders`, go: () => setTab('mine') },
                ].map(({ icon: Icon, label, sub, go }) => (
                  <button key={label} onClick={go} className="saas-card rounded-3xl border border-[#d5d9d9] bg-white p-4 text-left shadow-[0_12px_30px_-26px_rgba(33,17,51,.5)]">
                    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#edfdff] text-[#007185]"><Icon size={19} /></span>
                    <span className="mt-3 block text-[13.5px] font-extrabold leading-tight text-[#0f1111]">{label}</span>
                    <span className="mt-1 block truncate text-[11.5px] font-semibold text-[#565959]">{sub}</span>
                  </button>
                ))}
              </div>

              {/* Edit profile sheet (Facebook-style): picture, cover, name,
                  bio, details — plus payout settings in the same place. */}
              {editOpen && acct && createPortal(
                <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
                  onClick={() => setEditOpen(false)}>
                  <div className="max-h-[94dvh] w-full max-w-[560px] overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
                    onClick={e => e.stopPropagation()}>
                    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e4e6eb] bg-white px-5 py-3.5">
                      <h3 className="text-[17px] font-extrabold text-[#0f1111]">Edit profile</h3>
                      <button onClick={() => setEditOpen(false)} aria-label="বন্ধ করো"
                        className="grid h-9 w-9 place-items-center rounded-full bg-[#e4e6eb] text-[#0f1111] transition hover:bg-[#d8dadf]">
                        <X size={17} />
                      </button>
                    </div>
                    <div className="space-y-6 px-5 py-4">
                      <section>
                        <div className="flex items-center justify-between">
                          <h4 className="text-[15px] font-extrabold text-[#0f1111]">Profile picture</h4>
                          <span className="flex gap-3">
                            <button onClick={() => avatarInput.current?.click()} disabled={uploading === 'avatar'}
                              className="text-[13px] font-bold text-[#007185] hover:underline disabled:opacity-60">
                              {uploading === 'avatar' ? 'Save হচ্ছে…' : 'Edit'}</button>
                            {me.profile?.avatar_url && (
                              <button onClick={() => removeProfileImage('avatar')}
                                className="flex items-center gap-1 text-[13px] font-bold text-red-600 hover:underline">
                                <Trash2 size={13} /> Remove</button>
                            )}
                          </span>
                        </div>
                        <div className="mt-3 flex justify-center">
                          {me.profile?.avatar_url
                            ? <img src={me.profile.avatar_url} alt="Profile" className="h-36 w-36 rounded-full object-cover" />
                            : <span className="grid h-36 w-36 place-items-center rounded-full bg-gradient-to-br from-[#232f3e] to-[#007185] text-[48px] font-extrabold text-white">
                                {(me.profile?.display_name || user?.full_name || 'R').slice(0, 1)}
                              </span>}
                        </div>
                      </section>

                      <section>
                        <div className="flex items-center justify-between">
                          <h4 className="text-[15px] font-extrabold text-[#0f1111]">Cover photo</h4>
                          <span className="flex gap-3">
                            <button onClick={() => coverInput.current?.click()} disabled={uploading === 'cover'}
                              className="text-[13px] font-bold text-[#007185] hover:underline disabled:opacity-60">
                              {uploading === 'cover' ? 'Save হচ্ছে…' : 'Edit'}</button>
                            {me.profile?.cover_url && (
                              <button onClick={() => removeProfileImage('cover')}
                                className="flex items-center gap-1 text-[13px] font-bold text-red-600 hover:underline">
                                <Trash2 size={13} /> Remove</button>
                            )}
                          </span>
                        </div>
                        <div className="mt-3 h-32 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f1111] via-[#232f3e] to-[#007185]">
                          {me.profile?.cover_url && <img src={me.profile.cover_url} alt="Cover" className="h-full w-full object-cover" />}
                        </div>
                      </section>

                      <section className="space-y-3">
                        <h4 className="text-[15px] font-extrabold text-[#0f1111]">Details</h4>
                        <label className="block text-[12px] font-bold text-[#565959]">নাম (profile-এ দেখাবে)
                          <input value={acct.display_name} onChange={e => setAcct({ ...acct, display_name: e.target.value })}
                            placeholder={user?.full_name || 'Display name'} maxLength={80}
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" /></label>
                        <label className="block text-[12px] font-bold text-[#565959]">Bio
                          <textarea value={acct.bio} onChange={e => setAcct({ ...acct, bio: e.target.value })}
                            placeholder="নিজের সম্পর্কে এক লাইন — যেমন: সারাদেশে ক্যাশ অন ডেলিভারিতে ভালো product পৌঁছে দিই"
                            maxLength={160} rows={2}
                            className="mt-1 w-full resize-none rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" />
                          <span className="mt-0.5 block text-right text-[11px] font-semibold text-[#767676]">{String(acct.bio || '').length}/160</span></label>
                        <label className="block text-[12px] font-bold text-[#565959]">Location (থাকে)
                          <input value={acct.location} onChange={e => setAcct({ ...acct, location: e.target.value })}
                            placeholder="যেমন: Gazipur, Dhaka" maxLength={80}
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" /></label>
                        <label className="block text-[12px] font-bold text-[#565959]">Website / Facebook page link
                          <input value={acct.website_url} onChange={e => setAcct({ ...acct, website_url: e.target.value })}
                            placeholder="facebook.com/yourpage"
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" /></label>
                        <label className="block text-[12px] font-bold text-[#565959]">কীভাবে promote করো
                          <select value={acct.promotional_type} onChange={e => setAcct({ ...acct, promotional_type: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] bg-white px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]">
                            <option value="social">Social media</option><option value="website">Website / blog</option>
                            <option value="video">Video</option><option value="messaging">Messaging</option><option value="other">Other</option>
                          </select></label>
                        <label className="block text-[12px] font-bold text-[#565959]">Promoted channels — প্রতি লাইনে একটা link
                          <textarea value={acct.channels} onChange={e => setAcct({ ...acct, channels: e.target.value })}
                            placeholder={'facebook.com/yourpage\ntiktok.com/@you'} rows={3}
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" /></label>
                      </section>

                      <section className="space-y-3 border-t border-[#e4e6eb] pt-4">
                        <h4 className="text-[15px] font-extrabold text-[#0f1111]">Payout settings</h4>
                        <p className="-mt-1.5 text-[12px] text-[#565959]">Commission-এর টাকা এই bKash number-এ যাবে।</p>
                        <label className="block text-[12px] font-bold text-[#565959]">bKash number
                          <input value={acct.bkash_number} onChange={e => setAcct({ ...acct, bkash_number: e.target.value })}
                            placeholder="01XXXXXXXXX" inputMode="tel"
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" /></label>
                        <label className="block text-[12px] font-bold text-[#565959]">Payout threshold (min BDT 500)
                          <input value={acct.payout_threshold} inputMode="numeric"
                            onChange={e => setAcct({ ...acct, payout_threshold: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#ccd0d5] px-3.5 py-2.5 text-[14.5px] font-normal text-[#0f1111] outline-none transition focus:border-[#007185]" /></label>
                      </section>
                    </div>
                    <div className="sticky bottom-0 border-t border-[#e4e6eb] bg-white px-5 py-3.5">
                      <button onClick={saveAccount}
                        className="saas-btn w-full rounded-xl bg-[#f08804] py-3 text-[15px] font-extrabold text-white shadow-[0_14px_28px_-16px_rgba(249,99,2,.9)]">
                        Save profile
                      </button>
                    </div>
                  </div>
                </div>, document.body)}
              <div className="mt-4 rounded-3xl border-2 border-dashed border-[#febd69] bg-[#fffaf6] p-5">
                <p className="flex items-center gap-2.5 text-[16px] font-extrabold text-[#0f1111]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#fdeeda] text-[#f08804]"><Store size={17}/></span>Brand Account — নিজের shop/brand add করো</p>
                <p className="mt-1 text-[12px] text-[#565959]">Application approve হলে External shop হিসেবে Programs-এ আসবে, reseller-রা join করতে পারবে।</p>
                <div className="mt-3 space-y-2.5">
                  <input value={brandForm.brand_name} onChange={e => setBrandForm({ ...brandForm, brand_name: e.target.value })}
                    placeholder="Brand / shop name" className="w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] px-4 py-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
                  <input value={brandForm.website_url} onChange={e => setBrandForm({ ...brandForm, website_url: e.target.value })}
                    placeholder="Website / Facebook page link" className="w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] px-4 py-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
                  <input value={brandForm.category} onChange={e => setBrandForm({ ...brandForm, category: e.target.value })}
                    placeholder="Category (Fashion / Gadgets…)" className="w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] px-4 py-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
                  <input value={brandForm.commission_offer} onChange={e => setBrandForm({ ...brandForm, commission_offer: e.target.value })}
                    placeholder="Commission offer (যেমন: লাভের 60%)" className="w-full rounded-2xl border border-[#d5d9d9] bg-[#eaeded] px-4 py-3 text-[14px] outline-none transition focus:border-[#007185] focus:bg-white" />
                  <button onClick={submitBrand} className="saas-btn w-full rounded-2xl py-3.5 text-[14px] font-extrabold text-white shadow-[0_14px_28px_-16px_rgba(249,99,2,.9)]" style={{ background: ORANGE }}>
                    Brand application পাঠাও</button>
                  {(me.brand_applications || []).map((b: any) => (
                    <p key={b.id} className="flex justify-between text-[12px] text-[#565959]">
                      <span>{b.brand_name}</span><b>{b.status}</b></p>))}
                </div>
              </div>

              <button onClick={() => setTab('mine')}
                className="saas-btn mt-5 flex w-full items-center justify-center gap-2 rounded-3xl py-4 text-[15px] font-extrabold text-white shadow-[0_18px_34px_-18px_rgba(249,99,2,.95)]"
                style={{ background: ORANGE }}>
                <Wallet size={17} /> Withdraw via bKash
              </button>
              <p className="mt-2 text-center text-[11.5px] text-[#565959]">Min. BDT 500 · Available: {tk(me.earnings.payable)}</p>
            </>
          )}
        </div>
      )}

      {/* ---------- admin mobile (reference 16806, left phone) ---------- */}
      {tab === 'admin' && admin && (
        <div className="px-4 pt-3 sm:hidden">
          <div className="grid grid-cols-2 gap-3">
            {[['Net Profit', tk(netProfit)], ['Delivered Orders', aDelivered.length],
              ['Returns', returnCount], ['Active Shops', `${activeShops} Internal`]].map(([label, v]) => (
              <div key={label as string} className="rounded-xl border border-[#d5d9d9] p-3.5">
                <p className="text-[11.5px] font-semibold text-[#565959]">{label}</p>
                <p className="mt-0.5 text-[19px] font-extrabold text-[#0f1111]">{v}</p>
              </div>
            ))}
          </div>

          {aOrders[0] && (() => {
            const o = aOrders[0];
            const share = o.profit > 0 ? Math.round(o.commission / o.profit * 100) : 60;
            return (
              <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4">
                <p className="text-[15px] font-extrabold text-[#0f1111]">Profit Split Rule</p>
                <p className="text-[12px] text-[#565959]">{o.product_name} • {o.shop_name || '—'}</p>
                <dl className="mt-3 space-y-2 text-[13px]">
                  {[['Sell Price:', tk(o.sell_price)],
                    ['Sourcing Cost (Hidden):', o.buy_cost == null ? '—' : tk(o.buy_cost)]].map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[#565959]"><dt>{k}</dt><dd className="font-bold text-[#0f1111]">{v}</dd></div>
                  ))}
                  <div className="flex justify-between border-t border-[#d5d9d9] pt-2 font-extrabold text-[#0f1111]">
                    <dt>Net Distributable:</dt><dd>{tk(o.profit)}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                  <span className="rl-bar" style={{ width: `${share}%`, background: ORANGE }} />
                  <span className="flex-1 bg-[#232f3e]" />
                </div>
                <p className="mt-1.5 flex justify-between text-[12px]">
                  <span style={{ color: ORANGE }}>Reseller Share ({share}%):<b className="block text-[13.5px]">{tk(o.commission)}</b></span>
                  <span className="text-right text-[#37475a]">Platform Share ({100 - share}%):<b className="block text-[13.5px] text-[#0f1111]">{tk(o.network_share)}</b></span>
                </p>
              </div>
            );
          })()}

          <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4">
            <p className="text-[15px] font-extrabold text-[#0f1111]">Fulfillment Queue (ShopBase)</p>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#767676]">Supplier Dispatch Queue</p>
            <div className="mt-3 space-y-4">
              {queue.map((o: any) => {
                const next = o.status === 'system_confirmed' ? 'supplier_ordered'
                  : o.status === 'supplier_ordered' ? 'shipped' : 'system_confirmed';
                const label = next === 'shipped' ? 'Mark Shipped'
                  : next === 'supplier_ordered' ? 'Dispatch to ShopBase' : 'Confirm & Dispatch to ShopBase';
                return (
                  <div key={o.id}>
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[#0f1111]">
                      Order {o.code} • {o.shop_name || '—'}
                      <span className="rounded bg-[#edfdff] px-1.5 py-0.5 text-[10.5px] font-bold text-[#565959]">ShopBase Internal</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${(STATUS[o.status] || STATUS.new)[1]}`}>
                        {(STATUS[o.status] || STATUS.new)[0]}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-[#565959]">{o.product_name} · {o.customer_name} · {o.customer_phone}</p>
                    {o.call_status === 'confirmed' ? (
                      <button onClick={() => adminStatus(o.id, next)}
                        className="mt-2 w-full rounded-lg bg-[#f08804] py-3 text-[13.5px] font-extrabold text-white">{label}</button>
                    ) : (
                      <p className="mt-2 rounded-lg bg-[#fef8f2] py-2.5 text-center text-[12px] font-bold text-[#c7511f]">
                        Reseller কল confirm বাকি
                      </p>
                    )}
                  </div>
                );
              })}
              {!queue.length && <p className="py-2 text-[13px] text-[#565959]">Queue খালি — এখনো order নেই।</p>}
            </div>
          </div>

          {/* full management, ager moto — phone thekei shob */}
          <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4">
            <p className="text-[15px] font-extrabold text-[#0f1111]">All Orders Management</p>
            <div className="mt-2 divide-y divide-[#d5d9d9]">
              {aOrders.map((o: any) => (
                <div key={o.id} className="py-3">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[#0f1111]">
                    {o.code} • {o.shop_name || '—'}
                    <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${(STATUS[o.status] || STATUS.new)[1]}`}>
                      {(STATUS[o.status] || STATUS.new)[0]}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#565959]">{o.product_name} · {o.customer_name} · {o.customer_phone}</p>
                  <p className="text-[12px] text-[#565959]">
                    Reseller: {o.reseller_name} ({o.reseller_code}) · Call: {o.call_status}
                  </p>
                  <p className="text-[12px] text-[#565959]">
                    Sell {tk(o.sell_price)} · কেনা {o.buy_cost == null ? '—' : tk(o.buy_cost)} · Reseller {tk(o.commission)} · আমাদের {tk(o.network_share)}
                  </p>
                  {statusButtons(o)}
                </div>
              ))}
              {!aOrders.length && <p className="py-3 text-[13px] text-[#565959]">এখনো reseller order নেই।</p>}
            </div>
          </div>
          {payoutRequestsBlock}
          {resellerPaymentBlock}
          {shopManagementBlock}
          <div className="bg-white mt-3 rounded-xl border border-[#d5d9d9] p-4">
            <p className="text-[14px] font-extrabold text-[#0f1111]">External Brand Onboarding &amp; Plans</p>
            <p className="mt-2 inline-block rounded bg-emerald-100 px-2 py-1 text-[12px] font-bold text-emerald-700">
              পরে আসল brand add হবে
            </p>
            <p className="mt-2 text-[12px] text-[#565959]">[Internal (ShopBase/Mamun)]&nbsp;&nbsp;[External Brand Plugin]</p>
          </div>
        </div>
      )}

      {/* ---------- admin control (desktop) ---------- */}
      {tab === 'admin' && admin && (
        <div className="hidden px-4 pt-3 sm:block sm:px-5">
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-extrabold text-[#0f1111]">Admin Control Panel</span>
            <span className="text-[12px] text-[#565959]">Net Profit (Delivered): <b className="text-[#0f1111]">{tk(admin.stats.network_profit_delivered)}</b></span>
          </p>
          <div className="bg-white mt-3 grid grid-cols-2 divide-x divide-[#d5d9d9] rounded-xl border border-[#d5d9d9] sm:grid-cols-4">
            {[['Total Orders', admin.stats.orders], ['Delivered', admin.stats.delivered],
              ['Returns', admin.stats.returned], ['Reseller Payable', tk(admin.stats.commission_payable)]].map(([label, v]) => (
              <div key={label as string} className="p-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#565959]">{label}</p>
                <p className="text-[19px] font-extrabold text-[#0f1111]">{v}</p>
              </div>
            ))}
          </div>

          {admin.orders[0] && (() => {
            const o = admin.orders[0];
            const share = o.profit > 0 ? Math.round(o.commission / o.profit * 100) : 60;
            return (
              <div className="bg-white mt-4 rounded-xl border border-[#d5d9d9] p-4">
                <p className="text-[14px] font-extrabold text-[#0f1111]">Profit Split &amp; Sourcing Breakdown</p>
                <p className="mt-1 text-[13px] font-bold text-[#0f1111]">{o.product_name} ({o.code})</p>
                <p className="text-[12px] text-[#565959]">Store: {o.shop_name || '—'} · Shop Type: INTERNAL (ShopBase/Mamun)</p>
                <dl className="mt-3 space-y-1.5 text-[12.5px]">
                  {[['Retail Price (Sell)', tk(o.sell_price)], ['Secret Purchase Cost (Hidden)', o.buy_cost == null ? '—' : tk(o.buy_cost)],
                    ['Distributable Net Profit', tk(o.profit)], [`Reseller Share (${share}%)`, tk(o.commission)],
                    [`Platform Share (${100 - share}%)`, tk(o.network_share)]].map(([k, v], i) => (
                    <div key={k} className={`flex justify-between ${i >= 2 ? 'font-extrabold text-[#0f1111]' : 'text-[#565959]'}`}>
                      <dt>{k}</dt><dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                  <span className="rl-bar" style={{ width: `${share}%`, background: ORANGE }} />
                  <span className="flex-1 bg-[#007185]" />
                </div>
                <p className="mt-1 flex justify-between text-[11px] font-bold">
                  <span style={{ color: ORANGE }}>{share}% Reseller</span>
                  <span className="text-[#007185]">{100 - share}% Platform</span>
                </p>
              </div>
            );
          })()}

          <div className="bg-white mt-4 rounded-xl border border-[#d5d9d9] p-4">
            <p className="text-[14px] font-extrabold text-[#0f1111]">ShopBase / Mamun Fulfillment Queue</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[12.5px]">
                <thead><tr className="border-b border-[#d5d9d9] text-[#565959]">
                  <th className="py-2 pr-3 font-semibold">Order #</th><th className="py-2 pr-3 font-semibold">Shop</th>
                  <th className="py-2 pr-3 font-semibold">Reseller</th><th className="py-2 pr-3 font-semibold">Call</th>
                  <th className="py-2 font-semibold">Status</th></tr></thead>
                <tbody>
                  {admin.orders.map((o: any) => (
                    <tr key={o.id} className="border-b border-[#d5d9d9] align-top">
                      <td className="py-2.5 pr-3 font-bold text-[#0f1111]">{o.code}
                        <span className="block max-w-[220px] truncate text-[11.5px] font-normal text-[#565959]">{o.product_name} · {o.customer_name} · {o.customer_phone}</span>
                        <span className="block text-[11.5px] font-normal text-[#565959]">Sell {tk(o.sell_price)} · কেনা {o.buy_cost == null ? '—' : tk(o.buy_cost)} · Reseller {tk(o.commission)} · আমাদের {tk(o.network_share)}</span>
                      </td>
                      <td className="py-2.5 pr-3">{o.shop_name || '—'}</td>
                      <td className="py-2.5 pr-3">{o.reseller_name} ({o.reseller_code})</td>
                      <td className="py-2.5 pr-3">{o.call_status}</td>
                      <td className="py-2.5">
                        <span className={`inline-block rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${(STATUS[o.status] || STATUS.new)[1]}`}>
                          {(STATUS[o.status] || STATUS.new)[0]}
                        </span>
                        {statusButtons(o)}
                        <button onClick={() => setTracking(o)}
                          className="mt-1 rounded bg-[#f08804] px-2 py-1.5 text-[11px] font-bold text-white">
                          Courier tracking{o.tracking_code ? `: ${o.tracking_code}` : ''}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!admin.orders.length && <p className="py-4 text-[13px] text-[#565959]">এখনো reseller order নেই।</p>}
            </div>
          </div>

          {payoutRequestsBlock}
          {resellerPaymentBlock}
          {shopManagementBlock}

          <div className="bg-white mt-4 rounded-xl border border-[#d5d9d9] p-4">
            <p className="text-[14px] font-extrabold text-[#0f1111]">Brand Applications &amp; Join Requests</p>
            <div className="mt-2 divide-y divide-[#d5d9d9]">
              {(admin.brand_applications || []).map((b: any) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                  <span><b>{b.brand_name}</b> · {b.full_name} · {b.category || '—'} · {b.commission_offer || '—'}
                    <span className="block text-[#565959]">{b.website_url || ''}</span></span>
                  {b.status === 'pending' ? (
                    <span className="flex gap-1">
                      <button onClick={() => adminPost(`/api/admin/brand-applications/${b.id}/decision`, { decision: 'approved' }, 'Brand approved — External shop তৈরি')}
                        className="rounded bg-emerald-600 px-2.5 py-1.5 font-bold text-white">Approve</button>
                      <button onClick={() => adminPost(`/api/admin/brand-applications/${b.id}/decision`, { decision: 'rejected' }, 'Brand rejected')}
                        className="rounded bg-red-50 px-2.5 py-1.5 font-bold text-red-700">Reject</button>
                    </span>) : <b>{b.status}</b>}
                </div>))}
              {!(admin.brand_applications || []).length && <p className="py-2 text-[12.5px] text-[#565959]">Brand application নেই</p>}
              {(admin.pending_joins || []).map((j: any) => (
                <div key={j.user_id + '-' + j.shop_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                  <span>Join: <b>{j.full_name}</b> → {j.shop_name}</span>
                  <span className="flex gap-1">
                    <button onClick={() => adminPost('/api/admin/reseller/joins/decision', { user_id: j.user_id, shop_id: j.shop_id, decision: 'approved' }, 'Join approved')}
                      className="rounded bg-emerald-600 px-2.5 py-1.5 font-bold text-white">Approve</button>
                    <button onClick={() => adminPost('/api/admin/reseller/joins/decision', { user_id: j.user_id, shop_id: j.shop_id, decision: 'rejected' }, 'Join rejected')}
                      className="rounded bg-red-50 px-2.5 py-1.5 font-bold text-red-700">Reject</button>
                  </span>
                </div>))}
            </div>
          </div>
          <div className="bg-white mt-4 rounded-xl border border-[#d5d9d9] p-4">
            <p className="text-[14px] font-extrabold text-[#0f1111]">External Brand Onboarding &amp; Plans</p>
            <p className="mt-2 inline-block rounded bg-emerald-100 px-2 py-1 text-[12px] font-bold text-emerald-700">
              পরে আসল brand add হবে
            </p>
            <p className="mt-2 text-[12px] text-[#565959]">[Internal (ShopBase/Mamun)]&nbsp;&nbsp;[External Brand Plugin]</p>
          </div>
        </div>
      )}

      {/* desktop tab switch (reference panels) */}
      <div className="mx-auto mt-6 hidden w-full max-w-[1240px] gap-2 px-6 sm:flex">
        {([['dashboard', 'Dashboard'], ['programs', 'Programs'], ['products', 'Products'], ['mine', 'Wallet'], ['account', 'Settings']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`saas-pill rounded-full px-4 py-2 text-[13px] font-extrabold ${tab === k ? 'bg-[#f08804] text-white' : 'border border-[#d5d9d9] bg-white text-[#565959] hover:text-[#f08804]'}`}>{label}</button>
        ))}
        {user?.role === 'admin' && (
          <button onClick={() => setTab('admin')}
            className={`saas-pill rounded-full px-4 py-2 text-[13px] font-extrabold ${tab === 'admin' ? 'bg-[#f08804] text-white' : 'border border-[#d5d9d9] bg-white text-[#565959] hover:text-[#f08804]'}`}>Admin Control</button>
        )}
      </div>
      {tab !== 'dashboard' && <RefTabs tab={tab} setTab={setTab} isAdmin={user?.role === 'admin'} />}
    </div>
  );
}


/* Sales Overview: daily sell total, green area line, peak tooltip (ref 16887) */
function DashChart({ orders, days, series }: { orders: any[]; days: number; series?: { date: string; total: number }[] }) {
  const per = Array.from({ length: days }, () => 0);
  if (series?.length) {
    const byDate = new Map(series.map(r => [r.date, Number(r.total || 0)]));
    for (let i = 0; i < days; i++) {
      const d = new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().slice(0, 10);
      per[i] = byDate.get(d) || 0;
    }
  } else orders.forEach(o => {
    const t = new Date(String(o.created_at || '').replace(' ', 'T') + 'Z').getTime();
    const d = Math.floor((Date.now() - t) / 86400000);
    if (d >= 0 && d < days) per[days - 1 - d] += Number(o.sell_price || 0) * Number(o.qty || 1);
  });
  const rawMax = Math.max(1, ...per);
  const step = Math.max(1, Math.ceil(rawMax / 4 / 500) * 500);
  const max = step * 4;
  const peak = per.indexOf(Math.max(...per));
  const W = 640, H = 152, padL = 46, padR = 14, padT = 36, padB = 30;
  const x = (i: number) => padL + (i / Math.max(1, days - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  const pts = per.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const fmtK = (v: number) => v >= 1000 ? `${v % 1000 ? (v / 1000).toFixed(1) : v / 1000}k` : String(Math.round(v));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => max * f);
  const labelIdx = Array.from(new Set([0, Math.floor(days / 5), Math.floor(2 * days / 5), Math.floor(3 * days / 5), Math.floor(4 * days / 5), days - 1]));
  const dateOf = (i: number) => new Date(Date.now() - (days - 1 - i) * 86400000)
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label="Sales chart">
      <defs>
        <linearGradient id="dashArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((v, i) => (
        <g key={i}>
          <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
          <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fontWeight="600" fill="#334155">{fmtK(v)}</text>
        </g>
      ))}
      <polygon points={`${padL},${H - padB} ${pts} ${W - padR},${H - padB}`} fill="url(#dashArea)" />
      <polyline points={pts} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {per.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={i === peak && v > 0 ? 4.5 : 3} fill="#059669" stroke="#fff" strokeWidth="1.5" />)}
      {per[peak] > 0 && (
        <g>
          <rect x={Math.min(W - 168, Math.max(padL, x(peak) - 74))} y={Math.max(0, y(per[peak]) - 40)} width="148" height="27" rx="9" fill="#059669" />
          <text x={Math.min(W - 168, Math.max(padL, x(peak) - 74)) + 74} y={Math.max(0, y(per[peak]) - 40) + 18}
            textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">
            ৳{Math.round(per[peak]).toLocaleString('en-IN')} on {dateOf(peak)}
          </text>
        </g>
      )}
      {labelIdx.map(i => (
        <text key={i} x={x(i)} y={H - 8} textAnchor={i === days - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize="11" fontWeight="600" fill="#334155">{dateOf(i)}</text>
      ))}
    </svg>
  );
}

/* mobile 5-tab bar — reference: Home / Programs / Products / Orders / Profile */
function RefTabs({ tab, setTab, isAdmin }: { tab: string; setTab: (t: any) => void; isAdmin?: boolean }) {
  const items = [
    ...(isAdmin
      ? [{ k: 'admin', label: 'Dashboard', icon: LayoutGrid, to: '' }]
      : [{ k: 'home', label: 'Home', icon: Home, to: '/' }]),
    { k: 'programs', label: 'Programs', icon: LayoutGrid, to: '' },
    { k: 'products', label: 'Products', icon: ShoppingBag, to: '' },
    { k: 'mine', label: 'Orders', icon: ClipboardList, to: '' },
    { k: 'account', label: 'Profile', icon: User, to: '' },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#d5d9d9] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_-24px_rgba(33,17,51,.5)] backdrop-blur sm:hidden"
      aria-label="Reseller menu">
      <div className="grid grid-cols-5">
        {items.map(({ k, label, icon: Icon, to }) => {
          const active = tab === k;
          const cls = `relative flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold transition-colors ${active ? 'text-[#f08804]' : 'text-[#565959]'}`;
          const inner = (<>
            {active && <span className="rl-pop absolute top-0 h-[3px] w-9 rounded-full bg-[#f08804]" />}
            <span key={String(active)} className={active ? 'rl-pop' : ''}><Icon size={20} strokeWidth={active ? 2.4 : 1.8} /></span>{label}
          </>);
          return to
            ? <Link key={label} to={to} className={cls}>{inner}</Link>
            : <button key={label} onClick={() => { setTab(k); window.scrollTo({ top: 0 }); }} className={cls}>{inner}</button>;
        })}
      </div>
    </nav>
  );
}

/* clicks (flat total) vs delivered orders by day — real orders only */
function Chart({ orders, clicks }: { orders: any[]; clicks: number }) {
  const days = 30;
  const per = Array.from({ length: days }, () => 0);
  orders.forEach(o => {
    const d = Math.floor((Date.now() - new Date(String(o.created_at).replace(' ', 'T') + 'Z').getTime()) / 86400000);
    if (d >= 0 && d < days && o.status === 'delivered') per[days - 1 - d]++;
  });
  const max = Math.max(1, ...per);
  const pts = per.map((v, i) => `${(i / (days - 1)) * 100},${34 - (v / max) * 28}`).join(' ');
  const clickY = 34 - Math.min(1, clicks / Math.max(10, clicks)) * 20;
  return (
    <svg viewBox="0 0 100 38" className="mt-2 h-36 w-full" preserveAspectRatio="none" aria-hidden>
      {[8, 16, 24, 32].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="#d5d9d9" strokeWidth="0.4" />)}
      <polyline className="rl-draw" points={`0,${clickY} 100,${clickY}`} fill="none" stroke="#f08804" strokeWidth="0.7" />
      <polyline className="rl-draw" points={pts} fill="none" stroke="#059669" strokeWidth="0.7" />
      {per.map((v, i) => v > 0 && <circle key={i} cx={(i / (days - 1)) * 100} cy={34 - (v / max) * 28} r="0.9" fill="#059669" />)}
    </svg>
  );
}

/* Buyer landing from a reseller tracking link: COD order form. */
export function ResellerOrder() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [product, setProduct] = useState<any>(null);
  const [form, setForm] = useState({ customer_name: '', customer_phone: '', customer_address: '', customer_area: 'outside', qty: 1 });
  const [done, setDone] = useState('');
  const ref = params.get('ref') || '';
  const couponDiscount = params.get('discount') === '50' ? 50 : 0;
  useEffect(() => { api.get(`/api/products/${slug}`).then(setProduct).catch(() => {}); }, [slug]);
  const submit = async () => {
    try {
      const r = await api.post('/api/reseller/orders', { ...form, product_id: product.id, reseller_code: ref,
        coupon_discount: couponDiscount, click_id: params.get('click') || undefined,
        clickref: params.get('clickref') || undefined });
      setDone(r.code);
    } catch (e: any) { toast.push(e.message || 'Order হয়নি', 'error'); }
  };
  if (done) return (
    <div className="mx-auto w-full max-w-[560px] bg-white px-4 py-16 text-center sm:my-6 sm:rounded-2xl sm:border sm:border-[#d5d9d9]">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Check size={28} /></span>
      <h1 className="mt-3 text-[22px] font-extrabold text-[#0f1111]">Order হয়েছে: {done}</h1>
      <p className="mt-2 text-[13.5px] text-[#565959]">কল করে confirm করা হবে। ক্যাশ অন ডেলিভারি।</p>
      <div className="mt-5 flex justify-center gap-2">
        <button onClick={() => navigate(`/reseller/track?code=${done}`)} className="rounded-lg px-6 py-3 text-[13.5px] font-extrabold text-white" style={{ background: ORANGE }}>Order track করো</button>
        <button onClick={() => navigate('/')} className="rounded-lg border border-[#d5d9d9] px-6 py-3 text-[13.5px] font-extrabold text-[#0f1111]">Home</button>
      </div>
    </div>
  );
  if (!product) return <div className="py-16 text-center text-[13px] text-[#565959]">Product load হচ্ছে…</div>;
  const input = 'w-full rounded-lg border border-[#d5d9d9] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#007185]';
  return (
    <div className="mx-auto w-full max-w-[880px] bg-white px-4 py-5 sm:my-6 sm:rounded-2xl sm:border sm:border-[#d5d9d9] sm:px-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <div className="overflow-hidden rounded-2xl border border-[#d5d9d9] bg-[#eaeded]">
            <img src={product.images?.[0] || ''} alt={product.name_bn || product.name_en} className="aspect-square w-full bg-white object-contain" />
          </div>
          <h1 className="mt-3 text-[19px] font-extrabold text-[#0f1111]">{product.name_bn || product.name_en}</h1>
          <p className="mt-1 text-[17px] font-extrabold text-[#0f1111]">
            {tk(Math.max(0, product.price - couponDiscount))}
            {couponDiscount > 0 && <span className="ml-2 text-[13px] font-semibold text-[#767676] line-through">{tk(product.price)}</span>}
          </p>
          {couponDiscount > 0 &&
            <p className="text-[12.5px] font-bold text-emerald-600">কুপন ছাড়: ৳{couponDiscount} বাদ দেওয়া হয়েছে</p>}
          <p className="text-[12px] text-[#565959]">ডেলিভারি চার্জ: ঢাকায় ৬০ টাকা, ঢাকার বাইরে ১২০ টাকা। ক্যাশ অন ডেলিভারি।</p>
        </div>
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-extrabold text-[#0f1111]"><Package size={18} /> অর্ডার করুন</h2>
          {user
            ? <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[12.5px] font-bold text-emerald-700">আপনি লগইন করা আছেন। Order-এর status আপনার account-এ দেখতে পারবেন।</p>
            : <p className="mt-2 rounded-lg bg-[#fef8f2] px-3 py-2 text-[12.5px] font-bold text-[#f08804]">Login ছাড়াও order করা যাবে। Account থাকলে order status সহজে দেখতে পারবেন। <a className="underline" href={`/login?next=${encodeURIComponent(location.pathname+location.search)}`}>লগইন</a> · <a className="underline" href="/register">অ্যাকাউন্ট খুলুন</a></p>}
          <div className="mt-3 space-y-3">
            <input className={input} placeholder="তোমার নাম" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} />
            <input className={input} placeholder="মোবাইল নম্বর" value={form.customer_phone} onChange={e => setForm({ ...form, customer_phone: e.target.value })} />
            <textarea className={input} placeholder="পুরো ঠিকানা" value={form.customer_address} onChange={e => setForm({ ...form, customer_address: e.target.value })} />
            <select className={input} value={form.customer_area} onChange={e => setForm({ ...form, customer_area: e.target.value })}>
              <option value="outside">ঢাকার বাইরে</option><option value="dhaka">ঢাকার ভিতরে</option>
            </select>
            <button onClick={submit} className="w-full rounded-xl py-3.5 text-[15px] font-extrabold text-white" style={{ background: ORANGE }}>
              অর্ডার নিশ্চিত করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


/* Buyer order tracking page: order code + mobile number. */
export function ResellerTrack() {
  const [params] = useSearchParams();
  const toast = useToast();
  const [form, setForm] = useState({ code: params.get('code') || '', phone: '' });
  const [result, setResult] = useState<any>(null);
  const input = 'w-full rounded-lg border border-[#d5d9d9] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#007185]';
  const submit = async () => {
    try { setResult(await api.post('/api/reseller/track', form)); }
    catch (e: any) { setResult(null); toast.push(e.message || 'Order পাওয়া যায়নি', 'error'); }
  };
  return (
    <div className="mx-auto w-full max-w-[560px] bg-white px-4 py-6 sm:my-6 sm:rounded-2xl sm:border sm:border-[#d5d9d9] sm:px-6">
      <h1 className="flex items-center gap-2 text-[19px] font-extrabold text-[#0f1111]"><Package size={20} /> Order Track করো</h1>
      <div className="mt-4 space-y-3">
        <input className={input} placeholder="Order code (RLR…)" value={form.code}
          onChange={e => setForm({ ...form, code: e.target.value })} />
        <input className={input} placeholder="মোবাইল নম্বর" value={form.phone}
          onChange={e => setForm({ ...form, phone: e.target.value })} />
        <button onClick={submit} className="w-full rounded-xl py-3.5 text-[15px] font-extrabold text-white" style={{ background: ORANGE }}>
          Track করো</button>
      </div>
      {result && (
        <div className="bg-white mt-5 rounded-xl border border-[#d5d9d9] p-4">
          <p className="text-[15px] font-extrabold text-[#0f1111]">{result.order.code} — {(STATUS[result.order.status] || STATUS.new)[0]}</p>
          <p className="mt-1 text-[13px] text-[#565959]">{result.order.product_name} · মোট {tk(result.order.total)} (ক্যাশ অন ডেলিভারি)</p>
          {result.order.tracking_code &&
            <p className="mt-1 text-[13px] font-bold text-[#0f1111]">{result.order.courier_name || 'Courier'} tracking: {result.order.tracking_code}</p>}
          <ol className="mt-3 space-y-2 border-l-2 border-[#d5d9d9] pl-3">
            {(result.events || []).map((e: any, i: number) => (
              <li key={i} className="text-[12.5px] text-[#565959]">
                <b className="text-[#0f1111]">{e.event_type}</b> — {e.note || ''}
                <span className="block text-[#767676]">{String(e.created_at).slice(0, 16)}</span></li>))}
          </ol>
        </div>
      )}
    </div>
  );
}
