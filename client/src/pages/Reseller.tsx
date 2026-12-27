import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Bell, Check, ChevronRight, ClipboardList, Copy, Download, Home,
  LayoutGrid, Link2, Megaphone, Package, Phone, Search, Settings, Share2,
  ShoppingBag, ShoppingCart, Store, Tag, User, Wallet, FileText,
  Cpu, ChefHat, Home as HomeIcon, Flower2, Shirt, Baby, Dumbbell, Snowflake,
  TrendingUp, List, CheckCircle2, Sparkles, Percent, ArrowUpRight, Clock3, SlidersHorizontal, X,
  Camera, MapPin, Trash2, BadgeCheck, CalendarDays,
  Users, RefreshCw, BarChart3, Headphones, Gift, ChevronDown, Hand,
  MousePointer2, PackageCheck, Star, Clock, XCircle, Undo2, Box, Copy as CopyIcon, Plus,
  QrCode, MessageCircle, Facebook,
} from 'lucide-react';
import { AnimatedCounter } from '../components/motion';
import { ShopLogo } from '../components/ui';
import { api } from '../lib/api';
import { useAuth, useToast } from '../lib/store';
import { ResellerNetworkTools } from './NetworkTools';

/* Publisher Network — UI exactly like Huzaif's reference (2026-12-19):
   mobile: store list / offer details / payouts & orders, 5-tab bar;
   desktop: purple gradient bar, filter sidebar + 2-col directory, publisher
   dashboard with chart, admin control with profit-split bar.
   Real data only — reference sample numbers are NOT copied. */

const tk = (v: any) => 'BDT ' + Math.round(Number(v || 0)).toLocaleString('en-IN');
/* Pre-sale commission arrives as a range (exact tk would reveal the
   private buy cost); exact earnings show on own orders after a sale. */
const commMin = (p: any) => p?.commission_range ? Number(p.commission_range.min || 0) : null;
const commText = (p: any, plus = 0) => {
  const r = p?.commission_range; if (!r) return null;
  const lo = Math.round(Number(r.min || 0) + plus), hi = Math.round(Number(r.max || 0) + plus);
  return r.exact || lo === hi ? `৳${lo.toLocaleString('en-IN')}` : `৳${lo.toLocaleString('en-IN')}–${hi.toLocaleString('en-IN')}`;
};
const STATUS: Record<string, [string, string]> = {
  new: ['Called', 'bg-[#087f72]'], call_confirmed: ['Called', 'bg-[#087f72]'],
  system_confirmed: ['Confirmed', 'bg-[#087f72]'], supplier_ordered: ['Confirmed', 'bg-[#087f72]'],
  shipped: ['Shipped', 'bg-[#0b3436]'], delivered: ['Delivered', 'bg-emerald-600'],
  returned: ['Returned', 'bg-red-600'], cancelled: ['Cancelled', 'bg-[#52666a]'],
};
const ORANGE = '#087f72'; /* orange CTA / active state */
/* Reference labels are English (Gadgets / Kitchen / Fashion…);
   DB niche_bn stays for admin, directory shows reference wording. */
const NICHE_EN: Record<string, string> = {
  'techpulse-bd': 'Gadgets', 'rannaghor-hub': 'Kitchen', 'ghursaj': 'Home Decor',
  'glownext-bd': 'Skincare', 'deshattire': "Women's Fashion", 'urbanthread-bd': "Men's Fashion",
  'chotemoni': 'Kids & Baby', 'boighor': 'Books', 'carrycraft': 'Bags & Accessories',
  'fitmove-bd': 'Fitness & Sports', 'sheetbazar-bd': 'Winter Fashion',
};
const nicheEn = (s: any) => NICHE_EN[s.slug] || s.niche_bn;
function ShopTile({ s }: { s: any; i?: number; size?: number }) {
  return <ShopLogo name={s.name} slug={s.slug} />;
}

/* Profile picture handling: centre-crop + resize in the browser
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

/* Top Performing Products thumbnail — reference 16971: real product
   picture, full product visible (object-contain, never cropped),
   light rounded tile. Icon only if the product truly has no photo
   or the photo fails to load. */
function TopProductThumb({ src, alt }: { src?: string | null; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken)
    return <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-[#e7f8ef] text-[#0a7a6b] lg:h-9 lg:w-9"><Package size={18} /></span>;
  return <img src={src} alt={alt} loading="lazy" onError={() => setBroken(true)}
    className="h-11 w-11 shrink-0 rounded-[10px] border border-[#eef2f1] bg-white object-contain lg:h-9 lg:w-9" />;
}

export default function Publisher() {
  const { shopSlug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [shops, setShops] = useState<any[]>([]);
  const [shop, setShop] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [admin, setAdmin] = useState<any>(null);
  /* Programs = shop/brand directory; Products = ready-to-post products.
     Two separate jobs (Huzaif 2026-12-19), never the same list. */
  const [searchParams] = useSearchParams();
  /* Old 'mine' (Earnings & Orders) removed 2026-12-20 — legacy links
     land on the new Earnings Ledger (reference 16975); payout is its
     own page (reference 16976). */
  const [tab, setTab] = useState<'dashboard' | 'programs' | 'products' | 'campaigns' | 'orders' | 'ledger' | 'payout' | 'team' | 'store' | 'network' | 'admin' | 'account'>(
    (searchParams.get('tab') === 'mine' ? 'ledger'
      : ['dashboard', 'programs', 'products', 'campaigns', 'orders', 'ledger', 'payout', 'team', 'store', 'network', 'admin', 'account'].includes(searchParams.get('tab') || '')
        ? searchParams.get('tab') : 'dashboard') as any);
  const [offer, setOffer] = useState<any>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | 'internal' | 'external'>('all');
  const [cats, setCats] = useState<string[]>([]);
  const [bkash, setBkash] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [payPw, setPayPw] = useState('');
  const [shopEdits, setShopEdits] = useState<Record<number, { name: string; share: string; active: boolean }>>({});
  /* Products tab filters */
  const [prodShop, setProdShop] = useState('');
  const [prodQ, setProdQ] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [prodSort, setProdSort] = useState<'commission' | 'best_selling' | 'newest'>('best_selling');
  const [prodTotal, setProdTotal] = useState(0);
  const [prodLoading, setProdLoading] = useState(false);
  /* Catalog margin calculator (reference 16970): slider = estimated net
     profit per order; commission estimate = 60% of it. Estimate only —
     selling price is fixed, buy price is never shown to publishers. */
  const [baseMargin, setBaseMargin] = useState(0);
  const [cardMargin, setCardMargin] = useState<Record<number, number>>({});
  const [catalogFiltersOpen, setCatalogFiltersOpen] = useState(false);
  /* Campaign Link Builder (reference 16972): name + target product +
     profit-margin estimate (locked or not) + UTM tags -> real tracking
     link (/r/<code>/<slug>?clickref=<campaign>&utm_*). Estimate only —
     selling price fixed, buy price never shown, commission 60% of
     net profit on delivered orders. */
  const [campName, setCampName] = useState('');
  const [campProductId, setCampProductId] = useState<number | null>(null);
  const [campLock, setCampLock] = useState(true);
  const [campMargin, setCampMargin] = useState(200);
  const [utmSource, setUtmSource] = useState('facebook');
  const [utmMedium, setUtmMedium] = useState('post');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [previewTab, setPreviewTab] = useState<'facebook' | 'whatsapp' | 'messenger'>('facebook');
  /* Buyer ৳50 discount: real backend rule (comes out of own commission,
     capped at commission). Campaign defaults are the publisher's own
     saved starting point — no sample/cap fields the backend lacks. */
  const [campDiscount, setCampDiscount] = useState(false);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem('rl-campaign-defaults') || 'null');
      if (d) {
        if (d.source) setUtmSource(d.source);
        if (d.medium) setUtmMedium(d.medium);
        if (typeof d.margin === 'number') setCampMargin(Math.min(1000, Math.max(0, d.margin)));
        if (typeof d.lock === 'boolean') setCampLock(d.lock);
        if (typeof d.discount === 'boolean') setCampDiscount(d.discount);
      }
    } catch { /* ignore */ }
  }, []);
  /* Publisher Orders Management (reference 16974) */
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderQ, setOrderQ] = useState('');
  const [orderMonth, setOrderMonth] = useState('');
  const [orderPage, setOrderPage] = useState(1);
  const [orderSearchOpen, setOrderSearchOpen] = useState(false);
  /* Commission & Earnings Ledger (reference 16975): real entries from
     /api/reseller/ledger (hold / release / reversal / payout). */
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [ledgerQ, setLedgerQ] = useState('');
  const [ledgerType, setLedgerType] = useState('all');
  const [ledgerRange, setLedgerRange] = useState('month');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerFilterOpen, setLedgerFilterOpen] = useState(false);
  /* Payout (16976) / Team (16977) / Storefront (16978) */
  const [payMethod, setPayMethod] = useState<'bkash' | 'rocket'>('bkash');
  const [storeForm, setStoreForm] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);
  const [teamPage, setTeamPage] = useState(1);
  const [storeSaved, setStoreSaved] = useState(false);
  const [slugAvail, setSlugAvail] = useState<{ ok: boolean; reason?: string } | null>(null);
  /* CJ/Rakuten/ShareASale discovery: status filter, sort, card/list view */
  const [progStatus, setProgStatus] = useState<'all' | 'joined' | 'notjoined'>('all');
  const [progSort, setProgSort] = useState<'recommended' | 'products' | 'name'>('recommended');
  const [progView, setProgView] = useState<'card' | 'list'>('card');
  const [filterOpen, setFilterOpen] = useState(false);
  /* Order / tracking / account system */
  const [reports, setReports] = useState<any>(null);
  const [orderDetail, setOrderDetail] = useState<Record<number, any>>({});
  const [acct, setAcct] = useState<any>(null);
  /* Profile & Settings tabs (reference 16956) */
  const [profileTab, setProfileTab] = useState<'personal' | 'address' | 'security' | 'alerts'>('personal');
  const [profileAlerts, setProfileAlerts] = useState<any[] | null>(null);
  const [dashRange, setDashRange] = useState(30);
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const loadMe = () => { if (user) api.get('/api/reseller/me').then(setMe).catch(() => {}).finally(() => setMeLoaded(true)); };
  const loadAdmin = () => { if (user?.role === 'admin') api.get('/api/admin/reseller').then(setAdmin).catch(() => {}); };
  useEffect(() => { if (user) api.get('/api/reseller/programs').then(r => setShops(r.programs)).catch(() => {}); }, [user?.id]);
  useEffect(() => { loadMe(); loadAdmin(); }, [user?.id]);
  const dashAuto = useRef(false);
  useEffect(() => {
    if (!dashAuto.current && me?.profile?.code && !searchParams.get('tab') && !shopSlug) {
      dashAuto.current = true; setTab('dashboard');
    }
  }, [me?.profile?.code]);
  useEffect(() => {
    if ((tab !== 'dashboard' && tab !== 'campaigns') || !user) return;
    api.get(`/api/reseller/reports?days=${dashRange}`).then(setReports).catch(() => {});
  }, [tab, user?.id, dashRange]);
  useEffect(() => {
    if (tab !== 'team' || !user) return;
    api.get('/api/reseller/team').then(setTeam).catch(() => {});
  }, [tab, user?.id]);
  useEffect(() => {
    if (tab !== 'ledger' || !user) return;
    api.get('/api/reseller/ledger').then(r => setLedgerEntries(r.entries || [])).catch(() => {});
  }, [tab, user?.id]);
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
    if (tab === 'account' && profileTab === 'alerts' && user && profileAlerts === null)
      api.get('/api/notifications').then(r => setProfileAlerts(Array.isArray(r) ? r : r.notifications || [])).catch(() => setProfileAlerts([]));
  }, [tab, profileTab, user?.id]);
  useEffect(() => {
    if (tab !== 'store' || !me?.profile || storeForm) return;
    setStoreForm({
      name: me.profile.store_name || me.profile.display_name || user?.full_name || '',
      slug: me.profile.store_slug || '',
      bio: me.profile.bio || '',
      margin: Number(me.profile.default_markup) || 0,
      whatsapp_on: me.profile.store_whatsapp_on !== 0,
      whatsapp_number: me.profile.store_whatsapp || me.profile.bkash_number || '',
      badge_on: me.profile.store_badge_on !== 0,
    });
  }, [tab, me]);
  /* Store slug availability (reference 16978 "✓ Available") — real check
     against the server, debounced while typing. */
  useEffect(() => {
    const slug = String(storeForm?.slug || '').trim();
    if (tab !== 'store' || !user || slug.length < 3) { setSlugAvail(null); return; }
    let stale = false;
    const t = setTimeout(() => {
      api.get(`/api/reseller/storefront/check?slug=${encodeURIComponent(slug)}`)
        .then(r => { if (!stale) setSlugAvail({ ok: !!r.available, reason: r.reason }); })
        .catch(() => { if (!stale) setSlugAvail(null); });
    }, 450);
    return () => { stale = true; clearTimeout(t); };
  }, [tab, user?.id, storeForm?.slug]);
  useEffect(() => {
    setOffer(null);
    if (!shopSlug || !user) { setShop(null); setProducts([]); return; }
    api.get(`/api/reseller/shops/${shopSlug}/products`)
      .then(r => { setShop(r.shop); setProdShop(shopSlug); setTab('products'); })
      .catch(() => toast.push('Shop পাওয়া যায়নি', 'error'));
  }, [shopSlug, user?.id]);

  /* Debounce search typing (one API call per pause, not per keystroke)
     and ignore stale responses so a slow earlier request can't overwrite
     a newer filter's results. */
  const [prodQDebounced, setProdQDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setProdQDebounced(prodQ.trim()), 350);
    return () => clearTimeout(t);
  }, [prodQ]);
  useEffect(() => {
    if (!user || (tab !== 'products' && tab !== 'campaigns' && tab !== 'store')) return;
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
    if (!code) { toast.push('আগে উপরে bKash number দিয়ে publisher join করো', 'error'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    try {
      const r = await api.post(`/api/reseller/shops/${s.slug}/join`, {});
      toast.push(r.status === 'approved' ? `${s.name} — Approved` : `${s.name} — Pending`);
      loadMe();
    } catch (e: any) { toast.push(e.message || 'Join হয়নি', 'error'); }
  };
  const viewProducts = (slug: string) => { setProdShop(slug); setTab('products'); window.scrollTo({ top: 0 }); };
  const trackLink = (p: any, discount = false, markup = 0) => {
    if (!code) return '';
    /* clickref tracking lives in the Campaign builder (reference 16972),
       not as an extra Catalog control (reference 16970). */
    const qs = [discount ? 'discount=50' : '',
      markup > 0 ? `markup=${Math.round(markup)}` : ''].filter(Boolean).join('&');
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
      toast.push('Profile save হয়েছে'); loadMe();
    } catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  /* Open Profile & Settings with fresh values from the saved profile. */
  const openEditProfile = () => {
    if (me?.profile) setAcct({
      bkash_number: me.profile.bkash_number || '', display_name: me.profile.display_name || '',
      bio: me.profile.bio || '', location: me.profile.location || '',
      promotional_type: me.profile.promotional_type || 'social',
      website_url: me.profile.website_url || '',
      payout_threshold: me.profile.payout_threshold || 500,
      channels: (me.channels || []).map((c: any) => c.url).join('\n'),
    });
    setProfileTab('personal'); setTab('account'); window.scrollTo({ top: 0 });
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
  const needJoin = () => { toast.push('আগে publisher join করো — উপরে bKash number দাও', 'error'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const captionFor = (p: any) => [
    p.name_bn || p.name_en,
    `দাম: ${tk(p.price)}`,
    'ক্যাশ অন ডেলিভারি — সারাদেশে ডেলিভারি',
    code ? `Order করো: ${trackLink(p)}` : '',
    code ? `Coupon: ${code}` : '',
  ].filter(Boolean).join('\n');
  const copy = (text: string) => { navigator.clipboard?.writeText(text); toast.push('Copy হয়েছে'); };
  const join = async () => {
    try { const r = await api.post('/api/reseller/join', { bkash_number: bkash }); setMe((m: any) => ({ ...m, ...r })); loadMe(); toast.push(r.status === 'pending' ? 'আবেদন পাঠানো হয়েছে — approval-এর অপেক্ষায়' : 'Publisher account তৈরি হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const callResult = async (id: number, result: string) => {
    try { await api.post(`/api/reseller/my/orders/${id}/call`, { result }); loadMe(); toast.push('Save হয়েছে'); }
    catch (e: any) { toast.push(e.message || 'হয়নি', 'error'); }
  };
  const adminStatus = async (id: number, status: string) => {
    let reason = '';
    if (status === 'returned' || status === 'cancelled') {
      reason = window.prompt(status === 'returned'
        ? 'Return-এর কারণ লিখুন — publisher এই কারণ দেখতে পাবে'
        : 'Cancel-এর কারণ লিখুন — publisher এই কারণ দেখতে পাবে', '') || '';
      if (reason.trim().length < 3) { toast.push('Return/cancel করতে কারণ লেখা বাধ্যতামূলক', 'error'); return; }
    }
    try { await api.post(`/api/admin/reseller/orders/${id}/status`, { status, reason }); loadAdmin(); toast.push('Order update হয়েছে'); }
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
      loadAdmin(); api.get('/api/reseller/programs').then(r => setShops(r.programs)).catch(() => {});
      toast.push('Shop save হয়েছে');
    } catch (err: any) { toast.push(err.message || 'হয়নি', 'error'); }
  };
  const requestPayout = async () => {
    try {
      await api.post('/api/reseller/payout-request', { amount: Number(payAmt), number: bkash || me?.profile?.bkash_number, method: payMethod, current_password: payPw });
      toast.push('Payout request পাঠানো হয়েছে'); setPayAmt(''); loadMe();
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
      : (joinedSlugs.has(b.slug) ? 1 : 0) - (joinedSlugs.has(a.slug) ? 1 : 0)
        || (Number(b.match_score || 0) - Number(a.match_score || 0))
        || (b.product_count || 0) - (a.product_count || 0));
  const totalItems = shops.reduce((a, s) => a + Number(s.product_count || 0), 0);
  const callPending = Number(me?.call_pending ?? (me?.orders || []).filter((o: any) => ['new', 'call_confirmed'].includes(o.status) && o.call_status !== 'confirmed').length);
  const title = tab === 'admin' ? 'Admin Network Control' : tab === 'dashboard' ? 'Publisher Dashboard'
    : tab === 'account' ? 'My Profile' : tab === 'campaigns' ? 'Campaign Link Builder' : tab === 'orders' ? 'Publisher Orders Management' : tab === 'ledger' ? 'Commission & Earnings Ledger' : tab === 'payout' ? 'Payout & Withdrawal Requests' : tab === 'team' ? 'Publisher Team Network' : tab === 'store' ? 'Storefront Settings & Branding' : tab === 'network' ? 'Brand Network' : tab === 'products' ? 'Products — Post করার জন্য'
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

  /* ---- publisher dashboard (reference 16887_2_yl4a, RibhLife name) ---- */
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
  const firstName = String(me?.profile?.display_name || user?.full_name || 'Publisher').split(' ')[0];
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

  /* ---- campaign link builder (reference 16972) ---- */
  const campProduct = products.find(p => p.id === campProductId) || products[0] || null;
  const campSlug = (utmCampaign.trim() || campName.trim()).toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  const campMarkup = campLock ? campMargin : 0;
  const campLink = code && campProduct
    ? `${window.location.origin}/r/${code}/${campProduct.slug}?clickref=${encodeURIComponent(campSlug || 'campaign')}`
      + (campMarkup > 0 ? `&markup=${campMarkup}` : '')
      + (campDiscount ? '&discount=50' : '')
      + `&utm_source=${encodeURIComponent(utmSource.trim() || 'facebook')}`
      + `&utm_medium=${encodeURIComponent(utmMedium.trim() || 'post')}`
      + `&utm_campaign=${encodeURIComponent(campSlug || 'campaign')}`
    : '';
  const campBaseCommission = Math.round(Number(commMin(campProduct) || 0)) + campMarkup;
  const campDiscountTk = campDiscount ? Math.min(50, Math.max(0, campBaseCommission)) : 0;
  const campPrice = Math.round(Number(campProduct?.price || 0)) + campMarkup - campDiscountTk;
  const campCommission = campBaseCommission - campDiscountTk;
  const campChecks = [
    { ok: !!campProduct, t: 'Product বেছে নেওয়া হয়েছে' },
    { ok: !!campSlug, t: 'Campaign নাম / clickref আছে (কোন post থেকে order এলো বোঝা যাবে)' },
    { ok: Number(campProduct?.stock || 0) > 0, t: 'Product stock-এ আছে' },
    { ok: !!code, t: 'নিজের tracking link তৈরি' },
    { ok: campCommission >= 0, t: campDiscount
        ? `Buyer ৳${campDiscountTk} discount পাবে, তোমার commission থেকে কাটবে — delivered হলে তুমি পাবে ৳${campCommission}`
        : `Delivered হলে তুমি পাবে ৳${campCommission} (return হলে commission নেই)` },
  ];
  const saveCampDefaults = () => {
    try { localStorage.setItem('rl-campaign-defaults', JSON.stringify({
      source: utmSource, medium: utmMedium, margin: campMargin, lock: campLock, discount: campDiscount })); } catch { /* ignore */ }
    toast.push('Campaign defaults save হয়েছে — পরের বার এভাবেই শুরু হবে');
  };
  const campChecklist = (
    <div className="rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-3">
      <p className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
        Share করার আগে checklist
        <button onClick={saveCampDefaults}
          className="rounded-full border border-[#e2e8f0] bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#334155] hover:border-[#059669]">
          এই setting default রাখো
        </button>
      </p>
      <ul className="mt-2 space-y-1.5">
        {campChecks.map(c => (
          <li key={c.t} className={`flex items-start gap-2 text-[12px] font-semibold leading-relaxed ${c.ok ? 'text-[#065f46]' : 'text-[#b45309]'}`}>
            {c.ok ? <Check size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
            <span>{c.t}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] font-medium leading-relaxed text-[#64748b]">
        Preview-তে buyer যা দেখবে তাই দেখাচ্ছে — দাম, ছবি আর caption বদলালে সাথে সাথে বদলাবে। Commission buyer কখনো দেখে না।
      </p>
    </div>
  );
  const campRow = (reports?.by_clickref || []).find((r: any) => r.key === campSlug);
  const campStats = campRow
    ? { clicks: Number(campRow.clicks || 0), orders: Number(campRow.orders || 0),
        conv: Number(campRow.conversion_pct ?? 0), earn: Number(campRow.commission || 0) }
    : campSlug
      ? { clicks: 0, orders: 0, conv: 0, earn: 0 }
      : { clicks: dClicks, orders: dOrdersCur, conv: convPct, earn: dEarnCur };
  const activeCampaigns = (reports?.by_clickref || []).filter((r: any) => r.key !== '(none)').length;
  const campDrafts: any[] = (() => { try { return JSON.parse(localStorage.getItem('rl-campaign-drafts') || '[]'); } catch { return []; } })();
  const saveCampDraft = () => {
    const draft = { name: campName, productId: campProduct?.id || null, lock: campLock,
      margin: campMargin, source: utmSource, medium: utmMedium, campaign: utmCampaign, discount: campDiscount, at: Date.now() };
    try { localStorage.setItem('rl-campaign-drafts', JSON.stringify([draft, ...campDrafts].slice(0, 10))); } catch { /* ignore */ }
    toast.push('Campaign draft save হয়েছে');
  };
  const loadCampDraft = () => {
    const d = campDrafts[0];
    if (!d) { toast.push('কোনো draft নেই', 'error'); return; }
    setCampName(d.name || ''); if (d.productId) setCampProductId(d.productId);
    setCampLock(!!d.lock); setCampMargin(Number(d.margin) || 0);
    setUtmSource(d.source || 'facebook'); setUtmMedium(d.medium || 'post'); setUtmCampaign(d.campaign || ''); setCampDiscount(!!d.discount);
    toast.push('Draft load হয়েছে');
  };
  const shareCamp = (where: 'facebook' | 'whatsapp' | 'messenger') => {
    if (!campLink) { needJoin(); return; }
    const text = encodeURIComponent(campCaption);
    const url = encodeURIComponent(campLink);
    if (where === 'messenger') { copy(campCaption); toast.push('Caption + link copy হয়েছে — Messenger-এ paste করো'); return; }
    window.open(where === 'facebook' ? `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${text}`
      : `https://wa.me/?text=${text}`, '_blank', 'noopener,width=640,height=560');
  };
  const campCaption = campProduct ? [
    `Grab the ${campProduct.name_bn || campProduct.name_en} for only ৳${campPrice.toLocaleString('en-IN')}! Premium quality, cash on delivery across Bangladesh! Order now`,
    campLink,
  ].filter(Boolean).join('\n') : '';
  const openCampaign = (p?: any) => {
    if (p) { setCampProductId(p.id);
      if (cardMargin[p.id] != null) setCampMargin(cardMargin[p.id]); }
    setTab('campaigns'); window.scrollTo({ top: 0 });
  };
  const downloadQr = async () => {
    if (!campLink) { needJoin(); return; }
    try {
      const r = await fetch(`https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&data=${encodeURIComponent(campLink)}`);
      if (!r.ok) throw new Error('qr');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await r.blob());
      a.download = `ribhlife-campaign-qr.png`; a.click();
      URL.revokeObjectURL(a.href); toast.push('QR code download হয়েছে');
    } catch { toast.push('QR তৈরি হয়নি — link copy করে নাও', 'error'); }
  };

  /* ---- full admin management blocks: same on mobile + desktop ---- */
  const statusButtons = (o: any) => (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {[['system_confirmed', 'System confirm'], ['supplier_ordered', 'Supplier order'],
        ['shipped', 'Shipped'], ['delivered', 'Delivered'], ['returned', 'Return'], ['cancelled', 'বাতিল']].map(([s, label]) => (
        <button key={s} onClick={() => adminStatus(o.id, s)}
          className="rounded bg-[#e6f4f1] px-2 py-1.5 text-[11px] font-bold text-[#0b3436] hover:bg-[#0b3436] hover:text-white">{label}</button>
      ))}
    </span>
  );
  const payoutRequestsBlock = !!admin?.payout_requests?.length && (
    <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4 sm:mt-4">
      <p className="text-[14px] font-extrabold text-[#0b3436]">Payout Requests</p>
      {admin.payout_requests.map((r: any) => (
        <p key={r.id} className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#52666a]">
          <span>{r.full_name} ({r.code}) · {r.number}</span>
          <span className="flex items-center gap-1"><b className="text-[#0b3436]">{tk(r.amount)} · {r.status}</b>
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
    <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4 sm:mt-4">
      <p className="text-[14px] font-extrabold text-[#0b3436]">Publisher Payment</p>
      {admin.resellers.map((r: any) => (
        <p key={r.user_id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span className="font-bold text-[#0b3436]">{r.full_name} ({r.code}) · payable {tk(r.earnings.payable)}</span>
          <span className="flex gap-1">
          <button onClick={() => adminPost(`/api/admin/reseller/publishers/${r.user_id}/status`,
              { status: r.status === 'suspended' ? 'active' : 'suspended' },
              r.status === 'suspended' ? 'Publisher active' : 'Publisher suspended')}
            className="rounded-lg bg-[#e6f4f1] px-3 py-1.5 text-[12px] font-extrabold text-[#0b3436]">
            {r.status === 'suspended' ? 'Activate' : 'Suspend'}</button>
          <button disabled={r.earnings.payable <= 0} onClick={() => payout(r)}
            className="rounded-lg px-3 py-1.5 text-[12px] font-extrabold text-white disabled:opacity-40" style={{ background: ORANGE }}>
            Withdraw via bKash
          </button></span>
        </p>
      ))}
      {!admin.resellers.length && <p className="mt-2 text-[12.5px] text-[#52666a]">এখনো publisher নেই।</p>}
    </div>
  );
  const shopManagementBlock = admin && (
    <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4 sm:mt-4">
      <p className="text-[14px] font-extrabold text-[#0b3436]">Shop Management</p>
      <p className="text-[11.5px] text-[#52666a]">নাম, publisher profit share %, active/inactive — সব এখান থেকে।</p>
      <div className="mt-2 divide-y divide-[#d9e3df]">
        {admin.shops.map((s: any) => {
          const e = shopEdit(s);
          const set = (patch: any) => setShopEdits(prev => ({ ...prev, [s.id]: { ...e, ...patch } }));
          return (
            <div key={s.id} className="py-3">
              <p className="text-[12px] font-bold text-[#52666a]">{nicheEn(s)} · {s.product_count} Items</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input value={e.name} onChange={ev => set({ name: ev.target.value })} aria-label="Shop name"
                  className="min-w-[140px] flex-1 rounded-lg border border-[#d9e3df] px-2.5 py-2 text-[13px] font-bold" />
                <span className="flex items-center gap-1 text-[12px] font-bold text-[#52666a]">
                  <input value={e.share} onChange={ev => set({ share: ev.target.value })} inputMode="numeric" aria-label="Profit share percent"
                    className="w-16 rounded-lg border border-[#d9e3df] px-2 py-2 text-[13px]" /> %
                </span>
                <button onClick={() => set({ active: !e.active })}
                  className={`rounded-lg px-3 py-2 text-[12px] font-extrabold ${e.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {e.active ? 'Active' : 'Inactive'}
                </button>
                <button onClick={() => saveShop(s)}
                  className="rounded-lg bg-[#087f72] px-3.5 py-2 text-[12px] font-extrabold text-white">Save</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const joinBox = (!code || me?.profile?.status === 'rejected') && (!user || meLoaded) && (
    <div className="mt-3 w-full rounded-2xl border border-[#bfe3da] bg-[#eef7f4] px-4 py-3">
      {user ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-bold text-[#0b3436]">{me?.profile?.status === 'rejected' ? 'আবার আবেদন করতে bKash number দিন:' : 'পাবলিশার আবেদনের জন্য bKash number দিন:'}</span>
          <input value={bkash} onChange={e => setBkash(e.target.value)} placeholder="bKash number"
            className="min-w-0 flex-1 rounded-[10px] border border-[#bfe3da] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#087f72] sm:flex-none" />
          <button onClick={join} className="saas-btn rounded-[10px] px-4 py-2 text-[13px] font-extrabold text-white" style={{ background: ORANGE }}>
            {me?.profile?.status === 'rejected' ? 'আবার আবেদন করুন' : 'আবেদন করুন'}
          </button>
        </div>
      ) : (
        <Link to="/login?next=/reseller" className="text-[13px] font-bold" style={{ color: ORANGE }}>
          Log in to join as a publisher →
        </Link>
      )}
    </div>
  );

  /* ---------- offer details (reference mobile screen 2) ---------- */
  if (offer) {
    const link = trackLink(offer);
    const offerShopName = offer.shop_name || shop?.name || '—';
    const offerShare = offer.profit_share_pct ?? shop?.profit_share_pct ?? 60;
    const comm = commMin(offer);
    const disc = comm != null ? Math.min(50, comm) : 0;
    return (
      <div className="saas-sheet mx-auto min-h-screen w-full max-w-[560px] bg-white pb-24 sm:my-6 sm:min-h-0 sm:rounded-3xl sm:border sm:border-[#d9e3df] sm:shadow-[0_24px_50px_-30px_rgba(249,99,2,.45)]">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => setOffer(null)} aria-label="Back"><ArrowLeft size={20} /></button>
          <h1 className="text-[17px] font-extrabold text-[#0b3436]">Offer Details</h1>
          <button onClick={() => copy(link || window.location.href)} aria-label="Share"><Share2 size={19} /></button>
        </div>
        <div className="px-4">
          <div className="overflow-hidden rounded-2xl border border-[#d9e3df] bg-[#eef4f3]">
            <img src={offer.images?.[0] || ''} alt={offer.name_bn || offer.name_en}
              className="rl-in aspect-[16/10] w-full object-contain" />
          </div>
          <h2 className="mt-4 text-[20px] font-extrabold leading-tight text-[#0b3436]">{offer.name_bn || offer.name_en}</h2>
          <p className="mt-0.5 text-[13px] text-[#52666a]">
            {offerShopName} • Internal{offer.sku ? ` • SKU: ${offer.sku}` : ''}
            {offer.stock != null ? ` • ${offer.stock > 0 ? `In Stock (${offer.stock})` : 'Stock শেষ'}` : ''}
          </p>
          {!!offer.variants?.length && (
            <div className="mt-2.5 space-y-1.5">
              {offer.variants.map((v: any) => (
                <p key={v.name} className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  <b className="text-[#0b3436]">{v.name}:</b>
                  {(v.options || []).map((o: string) => (
                    <span key={o} className="rounded-full border border-[#d9e3df] px-2 py-0.5 font-semibold text-[#52666a]">{o}</span>
                  ))}
                </p>
              ))}
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-[#eef4f3] p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b7f83]">Sell Price</p>
              <p className="mt-0.5 text-[19px] font-extrabold tracking-tight text-[#087f72]">{tk(offer.price)}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b7f83]">Commission</p>
              <p className="mt-0.5 text-[19px] font-extrabold tracking-tight text-[#087f72]">{commText(offer) ? commText(offer)!.replace('৳', 'BDT ') : '—'}</p>
              <span className="text-[11px] font-bold text-[#087f72]">{offerShare}% Net Profit</span>
            </div>
            <p className="col-span-2 text-[12px] text-[#52666a]">Purchase cost hidden from public</p>
            {comm != null && disc > 0 && (
              <p className="col-span-2 rounded-lg bg-[#eef7f4] px-3 py-2 text-[12.5px] font-semibold text-[#065f56]">
                ক্রেতাকে ৳{disc} coupon ছাড় দিলে তোমার commission কমপক্ষে {tk(comm - disc)} হবে
                <span className="block text-[11.5px] font-normal">ছাড়টা তোমার commission থেকেই যাবে। Exact commission order-এর পর নিজের order list-এ দেখবে।</span>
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
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#f4c542] bg-[#eef7f4] py-3 text-[14px] font-bold text-[#065f56]">
                  <Tag size={15} /> ৳{disc} ছাড়সহ Link Copy (commission {tk(comm - disc)})
                </button>
              )}
              <button onClick={() => copy(`${window.location.origin}/register?ref=${code}&next=${encodeURIComponent('/reseller-portal')}`)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d9e3df] py-3 text-[14px] font-bold text-[#0b3436]">
                <Tag size={15} /> Copy Invite Link: {code}
              </button>
              <button onClick={() => copy(captionFor(offer))}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d9e3df] py-3 text-[14px] font-bold text-[#0b3436]">
                <FileText size={15} /> Ready Caption Copy
              </button>
              {!!offer.images?.length && (
                <div className="flex flex-wrap gap-2">
                  {offer.images.map((im: string, i: number) => (
                    <a key={i} href={im} download target="_blank" rel="noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#d9e3df] px-2 py-3 text-[13px] font-bold text-[#0b3436]">
                      <Download size={14} /> ছবি {i + 1}
                    </a>
                  ))}
                </div>
              )}
              <p className="text-center text-[11.5px] text-[#6b7f83]">Download Media: ছবি উপরে — এই product-এর video নেই।</p>
            </div>
          ) : <div className="mt-4">{joinBox}</div>}
          <h3 className="mt-6 text-[16px] font-extrabold tracking-tight text-[#0b3436]">How It Works</h3>
          <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
            {[['Join Free', 'Quick registration'], ['Choose Shop', 'Select from 5 shops'],
              ['Share Link', 'Post tracking link & coupon'], ['Earn on Delivery', 'Get paid on confirmed delivery']].map(([t, d], i) => (
              <li key={t} className="relative pl-5">
                <span aria-hidden className="absolute left-0 top-1 h-2.5 w-2.5 rounded-full bg-[#087f72] ring-4 ring-[#d7ece6]" />
                <p className="text-[13px] font-extrabold tracking-tight text-[#0b3436]">{i + 1}. {t}</p>
                <p className="text-[11.5px] leading-snug text-[#52666a]">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-[#d9e3df] pt-3 text-center text-[12px] text-[#52666a]">
            Estimated Delivery: 2–3 Days • Delivery charge ঢাকায় BDT 60, বাইরে BDT 120 • ক্যাশ অন ডেলিভারি
            <span className="block">Return হলে commission বাদ যাবে।</span>
          </p>
        </div>
        <RefTabs tab="products" setTab={t => { setOffer(null); setTab(t); }} isAdmin={user?.role === 'admin'} />
      </div>
    );
  }

  /* ---- shared panel shell payout/team/storefront (refs 16976-78) ---- */
  const panelShell = (active: string, crumb: string, mobileTitle: string,
    body: React.ReactNode, mobileRight?: React.ReactNode, bottomActive = 'Earn') => (
    <div key={active} className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)]">
      <aside className="hidden border-r border-[#0f2233] bg-[#0f2233] px-3 py-4 lg:block">
        <div className="flex items-center gap-2.5 px-1">
          {me?.profile?.avatar_url
            ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
            : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-extrabold text-white">{me?.profile?.display_name || user?.full_name || 'Publisher'}</span>
            <span className="block text-[10.5px] font-semibold text-white/60">ID: {code || '—'}</span>
            {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-400"><BadgeCheck size={12} /> Verified Publisher</span>}
          </span>
        </div>
        <nav className="mt-5 space-y-1" aria-label="Publisher panel">
          {[
            { label: 'Dashboard', icon: Home, go: () => setTab('dashboard') },
            { label: 'Product Catalog', icon: Package, go: () => setTab('products') },
            { label: 'My Campaigns', icon: Megaphone, go: () => openCampaign() },
            { label: 'Publisher Orders', icon: ShoppingCart, go: () => setTab('orders') },
            { label: 'Earnings Ledger', icon: FileText, go: () => setTab('ledger') },
            { label: 'Payout Requests', icon: Wallet, go: () => setTab('payout') },
            { label: 'Team Network', icon: Users, go: () => setTab('team') },
            { label: 'Brand Network', icon: Megaphone, go: () => setTab('network') },
            { label: 'Store Settings', icon: Settings, go: () => setTab('store') },
          ].map(m => (
            <button key={m.label} onClick={m.go}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.label === active ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
              <m.icon size={16} /> {m.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 px-3 pb-[84px] pt-3 sm:px-5 lg:px-6 lg:py-5">
        <div className="flex items-center gap-3 lg:hidden">
          <button onClick={() => setTab('dashboard')} aria-label="Back to dashboard" className="shrink-0 text-[#0f172a]"><ArrowLeft size={21} /></button>
          <h1 className="flex-1 text-center text-[16px] font-extrabold tracking-tight text-[#0f172a]">{mobileTitle}</h1>
          <span className="grid w-[52px] shrink-0 place-items-end">{mobileRight}</span>
        </div>
        <div className="hidden items-center gap-4 lg:flex">
          <p className="shrink-0 text-[12px] font-semibold text-[#64748b]">Publisher Panel <span className="mx-1">›</span> <b className="text-[#0f172a]">{crumb}</b></p>
          <span className="relative ml-auto w-[280px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input placeholder="Search" aria-label="Search"
              onKeyDown={e => { if (e.key === 'Enter') setTab('products'); }}
              className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
          </span>
          <Link to="/wishlist" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><span aria-hidden>♡</span> Wishlist</Link>
          <Link to="/cart" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><ShoppingCart size={16} /> Cart</Link>
          <button onClick={() => setTab('payout')} className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><Wallet size={16} /> Wallet</button>
          <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
            {me?.profile?.avatar_url
              ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
              : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
            {me?.profile?.display_name || user?.full_name || 'Publisher'} <ChevronDown size={14} />
          </button>
        </div>
        {body}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Publisher menu">
        <div className="grid grid-cols-6">
          {[
            { label: 'Home', icon: Home, go: () => setTab('dashboard') },
            { label: 'Catalog', icon: LayoutGrid, go: () => setTab('products') },
            { label: 'Earn', icon: Wallet, go: () => setTab('ledger') },
            { label: 'Orders', icon: ShoppingCart, go: () => setTab('orders') },
            { label: 'Team', icon: Users, go: () => setTab('team') },
            { label: 'Profile', icon: User, go: () => setTab('account') },
          ].map(m => (
            <button key={m.label} onClick={m.go}
              className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold ${m.label === bottomActive ? 'text-emerald-400' : 'text-white/60'}`}>
              <m.icon size={20} strokeWidth={m.label === bottomActive ? 2.4 : 1.8} />{m.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
  const money2 = (v: any) => '৳' + Math.abs(Number(v || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money0 = (v: any) => '৳' + Math.round(Math.abs(Number(v || 0))).toLocaleString('en-IN');
  const fmtDayT = (s: any) => {
    const d = new Date(String(s || '').replace(' ', 'T') + (String(s || '').includes('Z') ? '' : 'Z'));
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }) +
      ', ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' });
  };
  const maskNum = (n: any) => { const d = String(n || '').replace(/\D/g, ''); return d.length > 7 ? d.slice(0, 4) + ' ' + d.slice(4, 7) + '-XXXXXX' : (d || '—'); };

  /* Login-only publisher area (Huzaif 2026-12-20): a signed-in customer
     who is not a publisher yet sees ONLY the join box — no catalog,
     publisher prices or commission. Admin keeps full access. */
  const profileStatus = me?.profile?.status;
  if (user && user.role !== 'admin' && (!code || profileStatus !== 'active')) {
    const pending = profileStatus === 'pending';
    const rejected = profileStatus === 'rejected';
    const suspended = profileStatus === 'suspended';
    return (
      <div className="min-h-screen bg-[#eef4f3] px-4 py-10">
        <div className="mx-auto w-full max-w-[560px] rounded-3xl border border-[#d9e3df] bg-white p-6 shadow-sm sm:p-8">
          <p className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#087f72]">reseller.ribhlife.com</p>
          <h1 className="mt-2 text-[22px] font-black tracking-tight text-[#0b3436]">
            {pending ? 'আবেদন approval-এর অপেক্ষায়' : rejected ? 'আবেদন অনুমোদিত হয়নি' : suspended ? 'Publisher account বন্ধ আছে' : 'পাবলিশার হিসেবে আবেদন করুন'}
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#52666a]">
            {!meLoaded ? 'লোড হচ্ছে…'
              : pending ? 'আপনার আবেদন পৌঁছেছে। Admin approve করলেই catalog, commission, tracking link আর store চালু হবে। Approval-এর আগে এগুলো দেখা বা ব্যবহার করা যাবে না।'
              : rejected ? 'এই আবেদনটি অনুমোদিত হয়নি। চাইলে নিচে আবার আবেদন করতে পারবেন; নতুন আবেদন আবার approval-এর জন্য যাবে।'
              : suspended ? 'আপনার publisher account আপাতত বন্ধ। Catalog, tracking link আর store ব্যবহার করা যাবে না।'
              : 'আবেদন করার পর admin approval লাগবে। Approve হলেই প্যানেল, catalog আর আয়ের তথ্য দেখতে পারবেন।'}
          </p>
          {pending && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-[13px] font-bold text-amber-700">অবস্থা: Pending — approval বাকি</p>}
          {meLoaded && !pending && !suspended && joinBox}
          <Link to="/" className="mt-5 inline-block text-[13px] font-extrabold text-[#087f72] hover:underline">
            ← কেনাকাটায় ফিরুন (ribhlife.com)
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen w-full text-[#0b3436] ${['products','campaigns','orders','ledger','payout','team','store','programs','network','account'].includes(tab) ? 'bg-[#f4f7f7] pb-[74px] lg:pb-0' : tab === 'dashboard' ? 'bg-[#eef4f3] pb-[74px]' : 'bg-[#eef4f3] pb-24 sm:pb-12'}`}>
      {/* purple gradient top bar (desktop) / ink title on canvas (mobile) */}
      {!['dashboard','products','campaigns','orders','ledger','payout','team','store','programs','network','account'].includes(tab) && (<div className="sticky top-0 z-40 hidden items-center justify-between bg-gradient-to-r from-[#0b3436] via-[#0b3436] to-[#087f72] px-6 py-4 text-white shadow-[0_12px_32px_-18px_rgba(33,17,51,.65)] sm:flex">
        <p className="flex items-center gap-2 text-[15px] font-extrabold">
          <img src="/ribhlife-logo-awin.png" alt="" className="h-6 w-6 rounded" />
          RibhLife <span className="font-semibold text-white/40">|</span> <span className="font-bold">{title}</span>
        </p>
        <p className="text-[12.5px] font-semibold text-white/70">
          {user ? user.full_name : ''}
        </p>
      </div>)}
      {!['dashboard','products','campaigns','orders','ledger','payout','team','store','programs','network','account'].includes(tab) && (<div className="flex items-center justify-between px-4 pb-1 pt-4 sm:hidden">
        {tab === 'account' ? (
          <>
            <button onClick={() => setTab('programs')} aria-label="Back"><ArrowLeft size={20} /></button>
            <h1 className="text-[17px] font-extrabold text-[#0b3436]">আমার Profile</h1>
            <button onClick={openEditProfile} aria-label="Edit profile" className="text-[#0b3436]"><Settings size={20} /></button>
          </>
        ) : tab === 'admin' ? (
          <>
            <h1 className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight text-[#0b3436]">
              RibhLife
              <span className="rounded border border-[#d9e3df] px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide" style={{ color: ORANGE }}>Admin</span>
            </h1>
            <span className="flex items-center gap-3 text-[#0b3436]">
              <User size={20} />
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#d9e3df] text-[12px] font-extrabold text-[#0b3436]">
                {(user?.full_name || 'A').slice(0, 1)}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-3">
              {tab === 'programs' && <Link to="/" aria-label="Home"><LayoutGrid size={20} className="text-[#0b3436]" /></Link>}
              <h1 className="text-[19px] font-extrabold tracking-tight text-[#0b3436]">
                Featured Programs
              </h1>
            </span>
            <span className="relative text-[#0b3436]"><Bell size={20} /><span className="rl-dot absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full" style={{ background: ORANGE }} /></span>
          </>
        )}
      </div>)}

      {/* ---------- publisher dashboard: exact reference 16887_2_yl4a,
          RibhLife name, real data only ---------- */}
      {tab === 'dashboard' && (
        <div key="dashboard" className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)] lg:pb-0">
          {/* desktop sidebar (reference 16967) */}
          <aside className="hidden border-r border-[#0f2233] bg-[#0f2233] px-3 py-4 lg:row-span-2 lg:block">
            <div className="flex items-center gap-2.5 px-1">
              {me?.profile?.avatar_url
                ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-extrabold text-white">{me?.profile?.display_name || user?.full_name || 'Publisher'}</span>
                <span className="block text-[10.5px] font-semibold text-white/60">ID: {code || '—'}</span>
                {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-400"><BadgeCheck size={12} /> Verified Publisher</span>}
              </span>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Publisher panel">
              {[
                { label: 'Dashboard', icon: Home, go: () => setTab('dashboard'), active: true },
                { label: 'Product Catalog', icon: Package, go: () => setTab('products') },
                { label: 'My Campaigns', icon: Megaphone, go: () => openCampaign() },
                { label: 'Publisher Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Earnings Ledger', icon: FileText, go: () => setTab('ledger') },
                { label: 'Payout Requests', icon: Wallet, go: () => setTab('payout') },
                { label: 'Team Network', icon: Users, go: () => setTab('team') },
            { label: 'Brand Network', icon: Megaphone, go: () => setTab('network') },
                { label: 'Store Settings', icon: Settings, go: () => setTab('store') },
              ].map(m => (
                <button key={m.label} onClick={m.go}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.active ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                  <m.icon size={16} /> {m.label}
                </button>
              ))}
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
                <span className="block text-[11px] font-semibold text-white/85">Publisher</span>
              </span>
              <button onClick={() => setTab('orders')} aria-label="Notifications" className="relative shrink-0 text-white">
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
            <div className="relative mt-3 flex flex-col items-start gap-2">
              <div className="w-full min-w-0">
                <h1 className="flex items-start gap-1.5 break-words text-[17px] font-extrabold leading-snug tracking-tight">
                  <Hand size={19} className="mt-0.5 shrink-0 fill-amber-300 text-amber-400" /> <span className="min-w-0">Hello, {me?.profile?.display_name || user?.full_name || firstName}!</span>
                </h1>
                <p className="mt-0.5 text-[11px] font-medium text-white/85">Welcome back to your publisher panel</p>
              </div>
              <label className="relative flex shrink-0 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 py-1 pl-2.5 pr-6 text-[11px] font-bold backdrop-blur">
                <CalendarDays size={14} />
                <select value={dashRange} onChange={e => setDashRange(Number(e.target.value))} aria-label="Date range"
                  className="appearance-none bg-transparent font-bold outline-none [&>option]:text-[#0b3436]">
                  <option value={7}>Last 7 Days</option>
                  <option value={30}>Last 30 Days</option>
                  <option value={90}>Last 90 Days</option>
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2" />
              </label>
            </div>
          </div>

          <div className="relative z-10 -mt-5 flex flex-col gap-2.5 rounded-t-[22px] bg-[#fbfdfc] px-3 pb-[68px] pt-3 sm:px-5 lg:pb-5 lg:mt-0 lg:grid lg:grid-cols-3 lg:gap-3 lg:rounded-none lg:px-6 lg:py-5 lg:[grid-template-areas:'top_top_top'_'greet_greet_greet'_'stats_stats_stats'_'conv_conv_conv'_'chart_chart_grow'_'order_product_product'_'links_product_product']">
            <button onClick={() => { setTab('network'); window.scrollTo({ top: 0 }); }}
              className="flex items-center justify-between gap-3 rounded-2xl bg-[#087f72] px-4 py-3 text-left text-white lg:hidden">
              <span><span className="block text-[14px] font-extrabold">Brand Network</span>
              <span className="block text-[11.5px] font-semibold text-white/85">Ready creative · Brand message · Invite · Query</span></span>
              <ChevronRight size={19} />
            </button>
            {/* desktop top bar + greeting (reference 16967) */}
            <div className="hidden items-center gap-3 lg:flex lg:[grid-area:top]">
              <p className="text-[12px] font-semibold text-[#64748b]">Publisher Panel <span className="mx-1">›</span> <b className="text-[#0f172a]">Dashboard</b></p>
              <span className="relative ml-auto w-[280px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={prodQ} onChange={e => setProdQ(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') setTab('products'); }}
                  placeholder="Search" aria-label="Search products"
                  className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
              <button onClick={() => setTab('orders')} aria-label="Notifications" className="relative text-[#334155]">
                <Bell size={20} />
                {callPending > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">{callPending}</span>}
              </button>
              <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                  : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                {me?.profile?.display_name || user?.full_name || 'Publisher'} <ChevronDown size={14} />
              </button>
            </div>
            <div className="hidden items-end justify-between gap-3 lg:flex lg:[grid-area:greet]">
              <div>
                <h1 className="text-[22px] font-extrabold tracking-tight text-[#0f172a]">Hello, {firstName}!</h1>
                <p className="text-[12.5px] font-medium text-[#64748b]">Welcome back to your publisher panel</p>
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
                <button onClick={() => openCampaign()}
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
                  card: 'bg-[#e7f8ef]', circle: 'bg-[#c9f2dc]', ink: 'text-[#16a34a]', go: () => setTab('ledger') },
                { icon: ShoppingCart, label: 'Total Orders', value: String(dOrdersCur), pct: pctVs(dOrdersCur, dOrdersPrev),
                  card: 'bg-[#eaf2fe]', circle: 'bg-[#d3e5fd]', ink: 'text-[#2563eb]', go: () => setTab('orders') },
                { icon: PackageCheck, label: 'Delivered', value: String(dDeliveredCur), pct: pctVs(dDeliveredCur, dDeliveredPrev),
                  card: 'bg-[#fff3e2]', circle: 'bg-[#ffe3c2]', ink: 'text-[#ea7c1e]', go: () => setTab('orders') },
                { icon: Wallet, label: 'Total Earnings', value: '৳' + Math.round(dEarnCur).toLocaleString('en-IN'), pct: pctVs(dEarnCur, dEarnPrev),
                  card: 'bg-[#f1eafd]', circle: 'bg-[#e2d4fb]', ink: 'text-[#7c3aed]', go: () => setTab('ledger') },
              ].map(w => (
                <button key={w.label} onClick={w.go} className={`relative min-w-0 overflow-hidden rounded-[14px] border border-white/70 ${w.card} p-2.5 text-left shadow-[0_6px_16px_-14px_rgba(6,63,58,.45)] transition hover:-translate-y-0.5 lg:p-4`}>
                  <ChevronRight size={14} className={`absolute right-2 top-2.5 hidden lg:block ${w.ink}`} />
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${w.circle} ${w.ink} lg:h-[30px] lg:w-[30px]`}><w.icon size={20} strokeWidth={1.6} fill={w.label === 'Delivered' ? 'none' : 'currentColor'} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[19px] font-extrabold leading-tight tracking-tight text-[#0f172a] lg:text-[26px]">{w.value}</span>
                      <span className="flex min-w-0 items-baseline justify-between gap-1">
                        <span className="min-w-0 truncate text-[10px] font-bold text-[#334155] lg:text-[10.5px]">{w.label}</span>
                        {w.pct != null && <b className={`shrink-0 whitespace-nowrap text-[10px] ${w.pct >= 0 ? 'text-[#16a34a]' : 'text-red-600'}`}>{w.pct >= 0 ? '+' : '-'}{Math.abs(w.pct)}% {w.pct >= 0 ? '↑' : '↓'}</b>}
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
                  style={{ width: `${Math.min(100, Math.max(convPct ? 18 : 0, convPct))}%` }}>
                  {convPct > 0 ? `${convPct.toFixed(1)}%` : ''}
                </span>
              </span>
            </div>

            {/* Sales Overview chart */}
            <div className="order-3 w-full min-w-0 max-w-full overflow-hidden rounded-[14px] border border-[#e7efec] bg-white p-3.5 shadow-[0_6px_16px_-14px_rgba(6,63,58,.35)] lg:order-none lg:p-4 lg:[grid-area:chart]">
              <div className="flex min-w-0 items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-extrabold tracking-tight text-[#0f172a] lg:text-[15px]">
                  <BarChart3 size={15} className="shrink-0 text-[#0a7a6b]" /> Sales Overview
                </p>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="flex items-center gap-1 text-[11px] font-bold text-[#64748b]">
                    <span className="flex items-center gap-0.5 rounded-full border border-[#e2e8f0] bg-white px-2.5 py-1 text-[#334155]">Daily <ChevronDown size={11} /></span><span className="hidden px-1 lg:inline">Weekly</span><span className="hidden px-1 lg:inline">Monthly</span>
                  </span>
                  <button onClick={() => setTab('ledger')} className="flex items-center gap-1 rounded-full bg-[#f1f5f9] px-2.5 py-1 text-[10.5px] font-extrabold text-[#334155]">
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
                    <button key={w.label} onClick={() => setTab('orders')} className={`flex items-center gap-1 rounded-[10px] ${w.bg} px-1.5 py-2.5 text-left`}>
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
                        <TopProductThumb src={r.product_image || r.image || r.images?.[0]} alt={r.label || ''} />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate text-[12px] font-bold text-[#1e293b] lg:text-[12.5px]">{r.label}</span>
                          <span className="mt-0.5 block text-[10.5px] font-semibold text-[#64748b] lg:hidden">{r.clicks} Clicks • {r.orders} Orders</span>
                        </span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded-md bg-[#ecfdf5] px-1.5 py-0.5 text-[11px] font-extrabold text-[#059669] lg:hidden">+৳{Math.round(Number(r.commission || 0)).toLocaleString('en-IN')} Margin</span>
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
                  <button onClick={() => setTab('campaigns')} className="flex shrink-0 items-center gap-0.5 rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[9.5px] font-extrabold text-[#334155]">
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
                <button onClick={() => copy(`${window.location.origin}/register?ref=${code}&next=${encodeURIComponent('/reseller-portal')}`)}
                  className="relative mt-2 flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#fbbf24] px-3 py-1.5 text-[11px] font-extrabold text-[#451a03] shadow transition hover:bg-[#f59e0b] lg:mt-3 lg:w-auto lg:bg-white lg:px-4 lg:py-2 lg:text-[12px] lg:text-[#065f57] lg:hover:bg-[#ecfdf5]">
                  Copy Your Link <CopyIcon size={12} />
                </button>
                <p className="relative mt-1.5 truncate text-center text-[10px] font-semibold text-white/75 lg:hidden">ribhlife.com/register?ref={code}&amp;next=/reseller-portal</p>
                <div className="relative mt-4 hidden rounded-xl bg-white p-3 text-[#0f172a] lg:block">
                  <p className="text-[12.5px] font-extrabold">Quick Storefront Share</p>
                  <span className="mt-2 flex items-center gap-2">
                    <input readOnly value={`ribhlife.com/register?ref=${code}&next=/reseller-portal`} aria-label="Your publisher link"
                      className="min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-2.5 py-2 text-[11.5px] font-semibold text-[#475569]" />
                    <button onClick={() => copy(`${window.location.origin}/register?ref=${code}&next=${encodeURIComponent('/reseller-portal')}`)}
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-[#e2e8f0] px-2.5 py-2 text-[11.5px] font-extrabold text-[#334155]">
                      <CopyIcon size={12} /> Copy
                    </button>
                  </span>
                  <span className="mt-2 flex gap-2">
                    <a href={`https://wa.me/?text=${encodeURIComponent(window.location.origin + '/register?ref=' + code + '&next=' + encodeURIComponent('/reseller-portal'))}`} target="_blank" rel="noreferrer"
                      className="rounded-full bg-[#ecfdf5] px-3 py-1.5 text-[11px] font-extrabold text-[#059669]">WhatsApp</a>
                    <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.origin + '/register?ref=' + code + '&next=' + encodeURIComponent('/reseller-portal'))}`} target="_blank" rel="noreferrer"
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
                  <button onClick={() => setTab('payout')} className="flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2 text-[12px] font-extrabold text-white">
                    <Wallet size={14} /> Request Payout
                  </button>
                  <button onClick={() => setTab('ledger')} className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-[12px] font-extrabold text-[#334155]">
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
                        <span className="block truncate text-[12px] font-bold text-[#1e293b]">Order #{o.code || o.id}</span>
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

          {/* reference bottom nav: Dashboard / Products / Wallet / Team / Settings */}
          <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-20px_rgba(6,63,58,.5)] lg:hidden"
            aria-label="Publisher dashboard menu">
            <div className="mx-auto grid max-w-[760px] grid-cols-5 px-2 py-1">
              {[
                { k: 'dashboard', label: 'Dashboard', icon: Home },
                { k: 'products', label: 'Products', icon: ShoppingBag },
                { k: 'payout', label: 'Wallet', icon: Wallet },
                { k: 'team', label: 'Team', icon: Users },
                { k: 'account', label: 'Settings', icon: Settings },
              ].map(({ k, label, icon: Icon }) => (
                <button key={k} onClick={() => { setTab(k as any); window.scrollTo({ top: 0 }); }}
                  className={`flex flex-col items-center gap-0.5 rounded-[12px] py-1 text-[10.5px] font-extrabold transition ${k === 'dashboard' ? 'bg-[#059669] text-white' : 'text-white/60 hover:text-white'}`}>
                  <Icon size={20} strokeWidth={k === 'dashboard' ? 2.4 : 1.9} />{label}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}

      {/* ---------- directory ---------- */}
      {tab === 'programs' && panelShell('', 'Shop Programs', 'Shop Programs', (
        <div key="programs" className="rl-tab-in w-full min-w-0 pt-3">
          {joinBox}
          <div className="mb-4 mt-1 hidden lg:block">
            <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Shop Programs</h2>
            <p className="text-[12.5px] font-medium text-[#64748b]">Join a shop, share tracking links, earn 60% of net profit on delivered orders.</p>
          </div>
          {/* Impact/CJ/Tradedoubler pattern: Snapshot + To-Do widgets, real data only */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {[
              { icon: Store, label: 'Programs', value: String(shops.length), sub: `${totalItems.toLocaleString('en-IN')} products` },
              { icon: CheckCircle2, label: 'Joined Shops', value: `${joinedSlugs.size}/${shops.length}`, sub: code ? 'My Advertisers' : 'Join to get started' },
              { icon: Percent, label: 'Commission', value: '60%', sub: 'of Net Profit' },
              { icon: Clock3, label: 'Payout', value: 'BDT 500+', sub: 'bKash · on delivery' },
            ].map((w, i) => (
              <div key={w.label} className="saas-card rl-in rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-[0_12px_32px_-24px_rgba(33,17,51,.35)]" style={{ '--d': `${i * 60}ms` } as React.CSSProperties}>
                <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-[#6b7f83]"><w.icon size={13} className="text-[#087f72]" />{w.label}</p>
                <p className="mt-1 text-[20px] font-extrabold tracking-tight text-[#0b3436]">{w.value}</p>
                <p className="text-[11px] font-semibold text-[#52666a]">{w.sub}</p>
              </div>
            ))}
          </div>
          {code && (callPending > 0 || joinedSlugs.size < shops.length || Number(me?.earnings?.payable || 0) >= 500) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#d9e3df] bg-white p-3.5">
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#0b3436]"><Sparkles size={14} className="text-[#087f72]" />To Do</span>
              {callPending > 0 && <button onClick={() => setTab('orders')} className="saas-pill rounded-full bg-[#087f72] px-3 py-1.5 text-[11.5px] font-extrabold text-white">{callPending} orders need a call</button>}
              {joinedSlugs.size < shops.length && <span className="rounded-full bg-[#eef7f4] px-3 py-1.5 text-[11.5px] font-bold text-[#087f72]">{shops.length - joinedSlugs.size} more shops to join</span>}
              {Number(me?.earnings?.payable || 0) >= 500 && <button onClick={() => setTab('payout')} className="saas-pill rounded-full bg-emerald-600 px-3 py-1.5 text-[11.5px] font-extrabold text-white">Payout ready: {tk(me.earnings.payable)}</button>}
            </div>
          )}
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7f83]" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search stores & brands..."
              className="w-full rounded-lg border border-[#d9e3df] py-2.5 pl-9 pr-3 text-[13.5px] outline-none focus:border-[#087f72]" />
          </div>
          {/* reference filter pills */}
          <div className="no-scrollbar -mx-3 mt-3.5 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
            {([['all', 'All Programs'], ['internal', 'Internal Shops'], ['external', 'External Brands']] as const).map(([k, label]) => (
              <button key={k} onClick={() => { setType(k); setCats([]); }}
                className={`saas-pill shrink-0 rounded-full px-4 py-2 text-[12.5px] font-bold ${
                  type === k && !cats.length ? 'bg-[#087f72] text-white shadow-[0_10px_20px_-12px_rgba(8,127,114,.55)]'
                                             : 'border border-[#d9e3df] bg-white text-[#52666a] hover:border-[#f4c542] hover:text-[#087f72]'}`}>
                {label}
              </button>
            ))}
            {niches.map(n => (
              <button key={n} onClick={() => { setType('all'); setCats(cats.includes(n) ? [] : [n]); }}
                className={`saas-pill shrink-0 rounded-full px-4 py-2 text-[12.5px] font-bold ${
                  cats.includes(n) ? 'bg-[#087f72] text-white shadow-[0_10px_20px_-12px_rgba(8,127,114,.55)]'
                                   : 'border border-[#d9e3df] bg-white text-[#52666a] hover:border-[#f4c542] hover:text-[#087f72]'}`}>
                {n}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {([['all', 'All'], ['joined', 'Joined'], ['notjoined', 'Not Joined']] as const).map(([k, label]) => (
              <button key={k} onClick={() => setProgStatus(k)} aria-pressed={progStatus === k}
                className={`saas-pill rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${progStatus === k ? 'bg-[#087f72] text-white' : 'border border-[#d9e3df] bg-white text-[#52666a]'}`}>{label}</button>
            ))}
            <button onClick={() => setFilterOpen(true)} className="saas-btn flex items-center gap-1.5 rounded-lg border border-[#d9e3df] bg-white px-3 py-1.5 text-[14px] font-bold text-[#0b3436] sm:hidden"><SlidersHorizontal size={15} /> Filters</button>
            <span className="ml-auto flex items-center gap-2">
              <select value={progSort} onChange={e => setProgSort(e.target.value as any)} aria-label="Sort programs"
                className="rounded-lg border border-[#d9e3df] px-2 py-1.5 text-[12px] font-bold text-[#0b3436]">
                <option value="recommended">Recommended</option>
                <option value="products">Most Products</option>
                <option value="name">Name A–Z</option>
              </select>
              <span className="flex overflow-hidden rounded-lg border border-[#d9e3df]" role="group" aria-label="View">
                <button onClick={() => setProgView('card')} aria-pressed={progView === 'card'} title="Card view"
                  className={`p-2 ${progView === 'card' ? 'bg-[#087f72] text-white' : 'bg-white text-[#52666a]'}`}><LayoutGrid size={15} /></button>
                <button onClick={() => setProgView('list')} aria-pressed={progView === 'list'} title="List view"
                  className={`p-2 ${progView === 'list' ? 'bg-[#087f72] text-white' : 'bg-white text-[#52666a]'}`}><List size={15} /></button>
              </span>
            </span>
          </div>

          {filterOpen && createPortal(
            <div className="fixed inset-0 z-[70] sm:hidden" role="dialog" aria-modal="true" aria-label="Filters">
              <div className="absolute inset-0 bg-[#0b3436]/60" onClick={() => setFilterOpen(false)} />
              <div className="dz-drawer absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#d9e3df] px-5 py-4">
                  <p className="text-[16px] font-extrabold text-[#0b3436]">Filters</p>
                  <button onClick={() => setFilterOpen(false)} aria-label="Close filters" className="grid h-9 w-9 place-items-center rounded-full bg-[#eef7f4] text-[#0b3436]"><X size={18} /></button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  <p className="text-[16px] font-extrabold text-[#0b3436]">Categories</p>
                  <div className="mt-2.5 space-y-1">
                    {niches.map(n => (
                      <label key={n} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium text-[#0b3436]">
                        <input type="checkbox" checked={cats.includes(n)}
                          onChange={e => setCats(e.target.checked ? [...cats, n] : cats.filter(c => c !== n))}
                          className="h-5 w-5 shrink-0 accent-[#087f72]" /> {n}
                      </label>
                    ))}
                  </div>
                  <p className="mt-6 text-[16px] font-extrabold text-[#0b3436]">Shop Type</p>
                  <div className="mt-2.5 space-y-1">
                    {([['internal', 'Internal Shops'], ['external', 'External Brands']] as const).map(([k, label]) => (
                      <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium text-[#0b3436]">
                        <input type="checkbox" checked={type === k || type === 'all'}
                          onChange={() => setType(type === k ? 'all' : k)} className="h-5 w-5 shrink-0 accent-[#087f72]" /> {label}
                      </label>
                    ))}
                  </div>
                  <p className="mt-6 text-[16px] font-extrabold text-[#0b3436]">Commission Rate</p>
                  <label className="mt-2.5 flex min-h-11 items-center gap-3 text-[15px] font-medium text-[#0b3436]">
                    <input type="checkbox" checked readOnly className="h-5 w-5 shrink-0 accent-[#087f72]" /> 60% Net Profit
                  </label>
                </div>
                <div className="border-t border-[#d9e3df] p-4">
                  <button onClick={() => setFilterOpen(false)} className="saas-btn w-full rounded-[10px] bg-[#087f72] py-3 text-[15px] font-extrabold text-white">Show {visible.length} shops</button>
                </div>
              </div>
            </div>, document.body)}
          <div className="mt-4 sm:grid sm:grid-cols-[190px_1fr] sm:gap-6">
            {/* desktop filter sidebar */}
            <aside className="hidden sm:block">
              <p className="text-[13px] font-extrabold text-[#0b3436]">Categories</p>
              <div className="mt-2 space-y-1.5">
                {niches.map(n => (
                  <label key={n} className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#52666a]">
                    <input type="checkbox" checked={cats.includes(n)}
                      onChange={e => setCats(e.target.checked ? [...cats, n] : cats.filter(c => c !== n))}
                      className="h-3.5 w-3.5 accent-[#087f72]" /> {n}
                  </label>
                ))}
              </div>
              <p className="mt-5 text-[13px] font-extrabold text-[#0b3436]">Shop Type</p>
              <div className="mt-2 space-y-1.5">
                {([['internal', 'Internal Shops'], ['external', 'External Brands']] as const).map(([k, label]) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#52666a]">
                    <input type="checkbox" checked={type === k || type === 'all'}
                      onChange={() => setType(type === k ? 'all' : k)} className="h-3.5 w-3.5 accent-[#087f72]" /> {label}
                  </label>
                ))}
              </div>
              <p className="mt-5 text-[13px] font-extrabold text-[#0b3436]">Commission Rate</p>
              <label className="mt-2 flex items-center gap-2 text-[12.5px] text-[#52666a]">
                <input type="checkbox" checked readOnly className="h-3.5 w-3.5 accent-[#087f72]" /> 60% Net Profit
              </label>
            </aside>

            <div>
              {type === 'external' && !visible.length && (
                <p className="rounded-lg border border-[#d9e3df] p-6 text-center text-[13px] text-[#52666a]">
                  বাইরের কোনো ব্র্যান্ড এখনো যোগ হয়নি।
                </p>
              )}
              <p className="mb-3 rounded-lg border border-[#d9e3df] bg-white px-3.5 py-2.5 text-[12px] font-semibold text-[#52666a]">
                Recommended score: আপনার directory category মিল ৪০ + delivered হার ৩০ +
                click→order হার ২০ + active product ১০ = ১০০ (আসল data থেকে) ·
                Cookie ৩০ দিন · Delivered-এর পর ৭ দিন validation hold · Payout ৳500+ bKash/Rocket ·
                Tier: Bronze 70% · Silver 75% · Gold 80% (বাইরের brand; ৩০ দিনের delivered বিক্রি অনুযায়ী) ·
                <a href="/legal/network" className="ml-1 font-extrabold text-[#087f72] underline">Network শর্ত</a>
                <a href="/legal/fraud" className="ml-1 font-extrabold text-[#087f72] underline">Fraud নিয়ম</a>
              </p>
              {progView === 'list' && (
                <div className="divide-y divide-[#d9e3df] overflow-hidden rounded-2xl border border-[#d9e3df] bg-white">
                  {visible.map((s, i) => (
                    <div key={s.id} className="rl-in flex items-center gap-3 px-3.5 py-3" style={{ '--d': `${i * 45}ms` } as React.CSSProperties}>
                      <ShopTile s={s} i={i} size={19} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-extrabold text-[#0b3436]">{s.name}
                          {joinedSlugs.has(s.slug) && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">Joined</span>}{s.featured && <span className="ml-2 rounded bg-[#e8890c] px-1.5 py-0.5 text-[10px] font-extrabold text-white">Featured</span>}</p>
                        <p className="truncate text-[11.5px] text-[#52666a]">{nicheEn(s)} · {s.product_count} Items · {s.profit_share_pct}% Net Profit · Delivery 2–3 days</p>
                      </div>
                      <button onClick={() => viewProducts(s.slug)} className="saas-btn shrink-0 rounded-lg border border-[#f4c542] px-3 py-2 text-[12px] font-extrabold text-[#0b3436]">Products</button>
                      <button onClick={() => joinedSlugs.has(s.slug) ? viewProducts(s.slug) : joinShop(s)}
                        className="saas-btn shrink-0 rounded-lg px-3 py-2 text-[12px] font-extrabold text-white" style={{ background: ORANGE }}>
                        {joinedSlugs.has(s.slug) ? 'Get Links' : 'Join'}
                      </button>
                    </div>
                  ))}
                  {!visible.length && <p className="py-8 text-center text-[13px] text-[#52666a]">No shops match this filter.</p>}
                </div>
              )}
              {/* mobile program cards (reference screen 2) */}
              <div className={`space-y-3 sm:hidden ${progView === 'list' ? 'hidden' : ''}`}>
                {visible.map((s, i) => {
                  return (
                    <article key={s.id} className="saas-card rl-in rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-[0_10px_28px_-24px_rgba(8,127,114,.35)]"
                      style={{ '--d': `${i * 65}ms` } as React.CSSProperties}>
                      <div className="flex items-start gap-3">
                        <ShopTile s={s} i={i} />
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-[15px] font-extrabold tracking-tight text-[#0b3436]">{s.name}</h2>
                          <p className="truncate text-[12px] font-medium text-[#52666a]">{nicheEn(s)}</p>
                        </div>
                        <ShopLogo name={s.name} slug={s.slug} size="lg" />
                      </div>
                      <p className="mt-2.5">
                        <span className="rounded-md bg-[#e6f4f1] px-2 py-1 text-[11px] font-extrabold text-[#087f72]">
                          {s.type === 'external' ? 'Commission per sale · 70–80% tier share' : `Up to ${s.profit_share_pct}% of Net Profit`}
                        </span>
                        <span className="ml-2 text-[11px] font-semibold text-[#6b7f83]">{s.product_count} Items • {s.type === 'external' ? 'External Brand' : 'Internal'}{s.metrics ? ` · EPC ${s.metrics.epc == null ? '—' : '৳' + s.metrics.epc} · Conversion ${s.metrics.conversion_pct == null ? '—' : s.metrics.conversion_pct + '%'} · Approval ${s.metrics.approval_pct == null ? '—' : s.metrics.approval_pct + '%'}` : ''}{s.my_tier ? ` · My tier ${s.my_tier}` : ''}{s.match_score != null ? ` · Match ${s.match_score}/100` : ''}</span>
                        {joinedSlugs.has(s.slug) && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">Joined</span>}{s.featured && <span className="ml-2 rounded bg-[#e8890c] px-1.5 py-0.5 text-[10px] font-extrabold text-white">Featured</span>}
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2.5">
                        <button onClick={() => viewProducts(s.slug)}
                          className="saas-btn rounded-[9px] border border-[#f4c542] bg-white py-2.5 text-[13px] font-extrabold text-[#0b3436] hover:border-[#087f72] hover:text-[#087f72]">
                          View Program
                        </button>
                        <button onClick={() => joinedSlugs.has(s.slug) ? viewProducts(s.slug) : joinShop(s)}
                          className="saas-btn rounded-[9px] py-2.5 text-[13px] font-extrabold text-white hover:bg-[#065f56]" style={{ background: ORANGE }}>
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
                  <article key={s.id} className="saas-card rl-in rounded-2xl border border-[#d9e3df] bg-white p-4 shadow-[0_10px_28px_-24px_rgba(8,127,114,.35)]" style={{ '--d': `${i * 70}ms` } as React.CSSProperties}>
                    <div className="flex items-start gap-3">
                      <ShopTile s={s} i={i} />
                      <div className="min-w-0">
                        <h2 className="truncate text-[14.5px] font-extrabold text-[#0b3436]">{s.name}</h2>
                        <p className="truncate text-[11.5px] text-[#52666a]">{nicheEn(s)} | {s.product_count} Items</p>
                      </div>
                    </div>
                    <p className="mt-3 border-t border-[#d9e3df] pt-2.5">
                      <span className="rounded-md bg-[#e6f4f1] px-2 py-1 text-[11px] font-extrabold text-[#087f72]">
                        {s.type === 'external' ? 'Commission per sale · 70–80% tier share' : `Up to ${s.profit_share_pct}% of Net Profit`}
                      </span>
                      <span className="ml-2 text-[11px] font-semibold text-[#6b7f83]">{s.product_count} Items • {s.type === 'external' ? 'External Brand' : 'Internal'}{s.metrics ? ` · EPC ${s.metrics.epc == null ? '—' : '৳' + s.metrics.epc} · Conversion ${s.metrics.conversion_pct == null ? '—' : s.metrics.conversion_pct + '%'} · Approval ${s.metrics.approval_pct == null ? '—' : s.metrics.approval_pct + '%'}` : ''}{s.my_tier ? ` · My tier ${s.my_tier}` : ''}{s.match_score != null ? ` · Match ${s.match_score}/100` : ''}</span>
                      {joinedSlugs.has(s.slug) && <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700">Joined</span>}{s.featured && <span className="ml-2 rounded bg-[#e8890c] px-1.5 py-0.5 text-[10px] font-extrabold text-white">Featured</span>}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button onClick={() => viewProducts(s.slug)}
                        className="saas-btn rounded-[9px] border border-[#f4c542] bg-white py-2.5 text-[13px] font-extrabold text-[#0b3436] hover:border-[#087f72] hover:text-[#087f72]">
                        View Program
                      </button>
                      <button onClick={() => joinedSlugs.has(s.slug) ? viewProducts(s.slug) : joinShop(s)}
                        className="saas-btn rounded-[9px] py-2.5 text-[13px] font-extrabold text-white hover:bg-[#065f56]" style={{ background: ORANGE }}>
                        Get Links
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {!shops.length && <div className="space-y-3 py-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-[68px] rounded-xl" />)}</div>}
              {!!shops.length && !visible.length && type !== 'external' &&
                <p className="py-8 text-center text-[13px] text-[#52666a]">এই নামে কোনো shop নেই।</p>}
            </div>
          </div>
        </div>
      ), <button onClick={() => setTab('orders')} aria-label="Publisher orders" className="relative text-[#0f172a]"><Bell size={20} />{callPending > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white">{callPending}</span>}</button>, 'Catalog')}

      {/* ---------- product catalog & margin calculator (reference 16970) ----------
          Layout exact to reference; wholesale/buy price is NEVER shown.
          Slider = estimated net profit, commission estimate = 60% of it;
          actual per-product commission is shown on the card. */}
      {tab === 'products' && (
        <div key="products" className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)]">
          {/* desktop sidebar (reference 16970) */}
          <aside className="hidden border-r border-[#0f2233] bg-[#0f2233] px-3 py-4 lg:block">
            <div className="flex items-center gap-2.5 px-1">
              {me?.profile?.avatar_url
                ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-extrabold text-white">{me?.profile?.display_name || user?.full_name || 'Publisher'}</span>
                <span className="block text-[10.5px] font-semibold text-white/60">ID: {code || '—'}</span>
                {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-400"><BadgeCheck size={12} /> Verified Publisher</span>}
              </span>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Publisher panel">
              {[
                { label: 'Dashboard', icon: Home, go: () => setTab('dashboard') },
                { label: 'Product Catalog', icon: Package, go: () => setTab('products'), active: true },
                { label: 'My Campaigns', icon: Megaphone, go: () => openCampaign() },
                { label: 'Publisher Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Earnings Ledger', icon: FileText, go: () => setTab('ledger') },
                { label: 'Payout Requests', icon: Wallet, go: () => setTab('payout') },
                { label: 'Team Network', icon: Users, go: () => setTab('team') },
            { label: 'Brand Network', icon: Megaphone, go: () => setTab('network') },
                { label: 'Store Settings', icon: Settings, go: () => setTab('store') },
              ].map(m => (
                <button key={m.label} onClick={m.go}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.active ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                  <m.icon size={16} /> {m.label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 px-3 pb-4 pt-3 sm:px-5 lg:px-6 lg:py-5">
            {/* mobile header (reference 16970) */}
            <div className="flex items-center gap-3 lg:hidden">
              <button onClick={() => setTab('dashboard')} aria-label="Back to dashboard" className="shrink-0 text-[#0f172a]"><ArrowLeft size={21} /></button>
              <h1 className="flex-1 text-center text-[16px] font-extrabold tracking-tight text-[#0f172a]">Product Catalog</h1>
              <button onClick={() => setCatalogFiltersOpen(v => !v)} aria-label="Filters" aria-expanded={catalogFiltersOpen} className="shrink-0 text-[#0f172a]"><SlidersHorizontal size={20} /></button>
            </div>
            {/* desktop top bar (reference 16970) */}
            <div className="hidden items-center gap-4 lg:flex">
              <p className="shrink-0 text-[12px] font-semibold text-[#64748b]">Publisher Panel <span className="mx-1">›</span> <b className="text-[#0f172a]">Product Catalog & Margin Calculator</b></p>
              <span className="relative ml-auto w-[280px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={prodQ} onChange={e => setProdQ(e.target.value)} placeholder="Search" aria-label="Search products"
                  className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
              <Link to="/wishlist" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><span aria-hidden>♡</span> Wishlist</Link>
              <Link to="/cart" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><ShoppingCart size={16} /> Cart</Link>
              <button onClick={() => setTab('payout')} className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><Wallet size={16} /> Wallet</button>
              <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                  : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                {me?.profile?.display_name || user?.full_name || 'Publisher'} <ChevronDown size={14} />
              </button>
            </div>

            <div className="mt-4 hidden lg:block">
              <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Product Catalog & Margin Calculator</h2>
              <p className="mt-0.5 text-[12.5px] font-medium text-[#64748b]">Browse products, adjust your profit margin slider, and add items to your campaigns.</p>
            </div>

            {/* search + base margin (mobile, reference 16970) */}
            <div className="relative mt-3 lg:hidden">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
              <input value={prodQ} onChange={e => setProdQ(e.target.value)} placeholder="Search products..." aria-label="Search products"
                className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2.5 pl-9 pr-3 text-[13px] outline-none focus:border-[#059669]" />
            </div>
            <label className="relative mt-2.5 inline-flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white py-2 pl-3 pr-8 text-[12.5px] font-bold text-[#0f172a] lg:hidden">
              Base Margin: +৳{baseMargin}
              <select value={baseMargin} aria-label="Base margin"
                onChange={e => { const v = Number(e.target.value); setBaseMargin(v); setCardMargin(Object.fromEntries(products.map(p => [p.id, v]))); }}
                className="absolute inset-0 cursor-pointer opacity-0">
                {[0, 100, 200, 300, 500].map(v => <option key={v} value={v}>Base Margin: +৳{v}</option>)}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-[#64748b]" />
            </label>

            {/* filter row (desktop) / collapsible panel (mobile) */}
            <div className={`${catalogFiltersOpen ? 'block' : 'hidden'} mt-3 lg:block`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="relative min-w-[220px] flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                  <input value={prodQ} onChange={e => setProdQ(e.target.value)} placeholder="Search products, categories..." aria-label="Search products"
                    className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2.5 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
                </span>
                <select value={prodShop} onChange={e => setProdShop(e.target.value)} aria-label="Shop / category"
                  className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12.5px] font-bold text-[#334155]">
                  <option value="">All Categories</option>
                  {shops.map(sh => <option key={sh.id} value={sh.slug}>{sh.name}</option>)}
                </select>
                <select value={prodSort} onChange={e => setProdSort(e.target.value as any)} aria-label="Sort products"
                  className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12.5px] font-bold text-[#334155]">
                  <option value="best_selling">Popularity</option>
                  <option value="commission">Commission</option>
                  <option value="newest">Newest</option>
                </select>
                <button onClick={() => setInStockOnly(v => !v)} aria-pressed={inStockOnly}
                  className="flex items-center gap-2 rounded-lg px-2 py-2.5 text-[12.5px] font-bold text-[#334155]">
                  <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${inStockOnly ? 'bg-[#059669]' : 'bg-[#cbd5e1]'}`}>
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${inStockOnly ? 'left-[18px]' : 'left-0.5'}`} />
                  </span>In Stock Only
                </button>
              </div>
            </div>

            {/* global margin adjustment (desktop, reference 16970) */}
            <div className="mt-3 hidden items-center gap-5 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 lg:flex">
              <div className="shrink-0">
                <p className="text-[13px] font-extrabold text-[#0f172a]">Global Margin Adjustment</p>
                <p className="text-[11px] font-medium text-[#64748b]">Set profit margin for all catalog items</p>
              </div>
              <div className="min-w-0 flex-1 px-2">
                <input type="range" min={0} max={600} step={10} value={baseMargin} aria-label="Global markup"
                  onChange={e => setBaseMargin(Number(e.target.value))}
                  className="w-full accent-[#059669]" />
                <div className="flex justify-between text-[10.5px] font-bold text-[#64748b]"><span>+৳0</span><span>+৳300</span><span>+৳600</span></div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[12.5px] font-extrabold text-[#0f172a]">Current Margin: +৳{baseMargin}</p>
                <p className="text-[11px] font-medium text-[#64748b]">(দামে যোগ হয়ে link-এ lock থাকবে)</p>
              </div>
              <button onClick={() => { setCardMargin(Object.fromEntries(products.map(p => [p.id, baseMargin]))); toast.push('সব product-এ markup বসেছে — Copy Link-এ lock থাকবে'); }}
                className="shrink-0 rounded-lg bg-[#059669] px-4 py-2.5 text-[12.5px] font-extrabold text-white shadow hover:bg-[#047857]">Apply to All</button>
            </div>

            {/* product cards (reference 16970) */}
            <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-3">
              {products.map((p, i) => {
                const margin = cardMargin[p.id] ?? baseMargin;
                const estCommission = commText(p, margin);
                const shareLink = async () => {
                  if (!code) { needJoin(); return; }
                  const url = trackLink(p, false, margin);
                  if (navigator.share) { try { await navigator.share({ title: p.name_bn || p.name_en, url }); return; } catch { /* fall through to copy */ } }
                  copy(url);
                };
                const shareTo = (where: 'facebook' | 'whatsapp') => {
                  if (!code) { needJoin(); return; }
                  const url = trackLink(p, false, margin);
                  const caption = `${p.name_bn || p.name_en} — ৳${(Math.round(Number(p.price || 0)) + margin).toLocaleString('en-IN')}\nক্যাশ অন ডেলিভারি, সারা দেশে হোম ডেলিভারি।\nঅর্ডার করুন: ${url}`;
                  window.open(where === 'facebook'
                    ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(caption)}`
                    : `https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener,width=640,height=560');
                };
                return (
                  <article key={p.id} className="rl-in overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]" style={{ '--d': `${Math.min(i, 11) * 55}ms` } as React.CSSProperties}>
                    <button onClick={() => setOffer(p)} className="relative block w-full bg-[#f8fafc] text-left" aria-label={p.name_bn || p.name_en}>
                      <img src={p.images?.[0] || ''} alt={p.name_bn || p.name_en} loading="lazy"
                        className="aspect-square w-full object-contain transition duration-500 hover:scale-[1.03] lg:aspect-[4/3]" />
                      {p.featured && <span className="absolute left-2 top-2 rounded-md bg-[#e8890c] px-2 py-0.5 text-[10px] font-extrabold text-white">Featured</span>}
                      {p.stock > 5
                        ? <span className="absolute right-2 top-2 rounded-md bg-[#dcfce7] px-2 py-0.5 text-[10px] font-extrabold text-[#15803d]">In Stock ({p.stock} units)</span>
                        : p.stock > 0
                          ? <span className="absolute right-2 top-2 rounded-md bg-[#fef9c3] px-2 py-0.5 text-[10px] font-extrabold text-[#a16207]">Only {p.stock} left in stock</span>
                          : <span className="absolute right-2 top-2 rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-extrabold text-red-700">Stock শেষ</span>}
                    </button>
                    <div className="p-2.5 lg:p-3.5">
                      <button onClick={() => setOffer(p)} className="block w-full text-left">
                        <span className="line-clamp-2 block min-h-[32px] text-[12.5px] font-extrabold leading-snug text-[#0f172a] lg:min-h-[36px] lg:text-[13.5px]">{p.name_bn || p.name_en}</span>
                      </button>
                      {/* reference shows Wholesale/MRP; buy cost is never
                          shown, so Base Price (= price before your margin)
                          and MRP/Your Price take those exact slots. */}
                      <p className="mt-1 text-[11px] font-semibold leading-relaxed text-[#64748b] lg:text-[12px]">
                        <span className="block lg:inline">Base Price: <b className="text-[#0f172a]">৳{Math.round(Number(p.price || 0)).toLocaleString('en-IN')}</b></span>
                        {Number(p.old_price || 0) > Number(p.price || 0)
                          ? <span className="block lg:inline"><span className="hidden lg:inline"> · </span>MRP: ৳{Math.round(Number(p.old_price)).toLocaleString('en-IN')}</span>
                          : <span className="block lg:hidden">Your Price: ৳{(Math.round(Number(p.price || 0)) + margin).toLocaleString('en-IN')}</span>}
                      </p>
                      {/* mobile: profit pill + share (reference) */}
                      <p className="mt-1.5 lg:hidden">
                        {estCommission
                          ? <span className="rounded-md bg-[#dcfce7] px-2 py-0.5 text-[11px] font-extrabold text-[#15803d]">Base profit: +{estCommission}</span>
                          : <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-bold text-[#64748b]">Profit হিসাব নেই</span>}
                      </p>
                      {!!p.conditional_rules?.length && (
                        <div className="mt-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[10.5px] font-bold leading-snug text-amber-800">
                          শর্তসাপেক্ষ rule (base-এর বাইরে):
                          {p.conditional_rules.map((r: any) => (
                            <span key={r.id} className="block break-words">
                              {r.name}: {r.condition_label} → {r.action_label}</span>))}
                        </div>)}
                      <div className="mt-2 grid grid-cols-3 gap-1.5 lg:hidden">
                        <button onClick={() => shareTo('facebook')} aria-label="Facebook-এ share করো"
                          className="flex min-w-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-lg bg-[#1877f2] px-1 py-2 text-[10.5px] font-extrabold text-white active:scale-[.97]">
                          <Facebook size={16} className="shrink-0" />
                        </button>
                        <button onClick={() => shareTo('whatsapp')} aria-label="WhatsApp-এ share করো"
                          className="flex min-w-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-lg bg-[#25d366] px-1 py-2 text-[10.5px] font-extrabold text-white active:scale-[.97]">
                          <MessageCircle size={16} className="shrink-0" />
                        </button>
                        <button onClick={shareLink} aria-label="Link share করো"
                          className="flex min-w-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-lg border border-[#e2e8f0] bg-white px-1 py-2 text-[10.5px] font-extrabold text-[#334155] active:scale-[.97]">
                          <Share2 size={16} className="shrink-0" />
                        </button>
                      </div>
                      {/* desktop: margin slider calculator (reference) */}
                      <div className="mt-3 hidden lg:block">
                        <p className="text-[11.5px] font-extrabold text-[#0f172a]">Your Margin (Profit)</p>
                        <input type="range" min={0} max={600} step={10} value={margin} aria-label={`Markup for ${p.name_bn || p.name_en}`}
                          onChange={e => setCardMargin(prev => ({ ...prev, [p.id]: Number(e.target.value) }))}
                          className="mt-1 w-full accent-[#059669]" />
                        <div className="flex justify-between text-[10.5px] font-bold text-[#64748b]"><span>+৳0</span><span>+৳{margin}</span><span>+৳600</span></div>
                        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-semibold text-[#64748b]">
                          <span>Your Selling Price: <b className="text-[#0f172a]">৳{(Math.round(Number(p.price || 0)) + margin).toLocaleString('en-IN')}</b></span>
                          <span className="rounded-md bg-[#dcfce7] px-2 py-0.5 font-extrabold text-[#15803d]">Your Profit: +{estCommission || '—'}</span>
                        </p>
                        <div className="mt-3 flex gap-2">
                          <button onClick={() => code ? openCampaign(p) : needJoin()}
                            className="flex-1 rounded-lg bg-[#059669] py-2.5 text-[12.5px] font-extrabold text-white shadow hover:bg-[#047857]">Add to Campaign</button>
                          <button onClick={() => code ? copy(trackLink(p, false, margin)) : needJoin()}
                            className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[12.5px] font-extrabold text-[#334155]">
                            Copy Link <Copy size={14} />
                          </button>
                        </div>
                        <div className="mt-2 flex gap-2">
                          <button onClick={() => shareTo('facebook')}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1877f2] py-2.5 text-[12.5px] font-extrabold text-white hover:brightness-110 active:scale-[.98]">
                            <Facebook size={15} /> Facebook
                          </button>
                          <button onClick={() => shareTo('whatsapp')}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#25d366] py-2.5 text-[12.5px] font-extrabold text-white hover:brightness-105 active:scale-[.98]">
                            <MessageCircle size={15} /> WhatsApp
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {prodLoading && !products.length && (
              <div className="mt-3 grid grid-cols-2 gap-2.5 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton aspect-[3/4] rounded-xl" />)}</div>)}
            {!prodLoading && !products.length && (
              <div className="mt-4 rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
                <ShoppingBag className="mx-auto text-[#94a3b8]" size={36} />
                <p className="mt-3 text-[15px] font-extrabold text-[#0f172a]">এই filter-এ product নেই</p>
                <p className="mt-1 text-[12.5px] text-[#64748b]">অন্য shop বাছো বা search মুছে দাও।</p>
                <button onClick={() => { setProdQ(''); setProdShop(''); }} className="mt-4 rounded-lg bg-[#059669] px-5 py-2.5 text-[13px] font-extrabold text-white">সব product দেখাও</button>
              </div>)}
            {products.length < prodTotal && (
              <button onClick={loadMoreProducts}
                className="mx-auto mt-5 block rounded-lg border border-[#e2e8f0] bg-white px-6 py-2.5 text-[13px] font-extrabold text-[#0f172a]">
                আরো product দেখাও ({products.length}/{prodTotal})
              </button>
            )}
          </main>

          {/* mobile bottom nav (reference 16970): Home / Catalog / Earn / Orders / Team / Profile */}
          <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-20px_rgba(6,63,58,.5)] lg:hidden" aria-label="Publisher menu">
            <div className="grid grid-cols-6">
              {[
                { label: 'Home', icon: Home, go: () => setTab('dashboard') },
                { label: 'Catalog', icon: LayoutGrid, go: () => setTab('products'), active: true },
                { label: 'Earn', icon: Wallet, go: () => setTab('ledger') },
                { label: 'Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Team', icon: Users, go: () => setTab('team') },
                { label: 'Profile', icon: User, go: () => setTab('account') },
              ].map(m => (
                <button key={m.label} onClick={() => { m.go(); window.scrollTo({ top: 0 }); }}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold ${m.active ? 'text-emerald-400' : 'text-white/60'}`}>
                  <span className={m.active ? 'rounded-full bg-white/15 px-3.5 py-0.5' : 'px-3.5 py-0.5'}><m.icon size={20} strokeWidth={m.active ? 2.4 : 1.8} /></span>
                  {m.label}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}

      {/* ---------- campaign link builder (reference 16972) ---------- */}
      {tab === 'campaigns' && (
        <div key="campaigns" className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)]">
          {/* desktop sidebar (reference 16972) */}
          <aside className="hidden border-r border-[#0f2233] bg-[#0f2233] px-3 py-4 lg:block">
            <div className="flex items-center gap-2.5 px-1">
              {me?.profile?.avatar_url
                ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-extrabold text-white">{me?.profile?.display_name || user?.full_name || 'Publisher'}</span>
                <span className="block text-[10.5px] font-semibold text-white/60">ID: {code || '—'}</span>
                {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-400"><BadgeCheck size={12} /> Verified Publisher</span>}
              </span>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Publisher panel">
              {[
                { label: 'Dashboard', icon: Home, go: () => setTab('dashboard') },
                { label: 'Product Catalog', icon: Package, go: () => setTab('products') },
                { label: 'My Campaigns', icon: Megaphone, go: () => openCampaign(), active: true },
                { label: 'Publisher Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Earnings Ledger', icon: FileText, go: () => setTab('ledger') },
                { label: 'Payout Requests', icon: Wallet, go: () => setTab('payout') },
                { label: 'Team Network', icon: Users, go: () => setTab('team') },
            { label: 'Brand Network', icon: Megaphone, go: () => setTab('network') },
                { label: 'Store Settings', icon: Settings, go: () => setTab('store') },
              ].map(m => (
                <button key={m.label} onClick={m.go}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.active ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                  <m.icon size={16} /> {m.label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 px-3 pb-4 pt-3 sm:px-5 lg:px-6 lg:py-5">
            {/* mobile header (reference 16972) */}
            <div className="flex items-center gap-3 lg:hidden">
              <button onClick={() => setTab('dashboard')} aria-label="Back to dashboard" className="shrink-0 text-[#0f172a]"><ArrowLeft size={21} /></button>
              <h1 className="flex-1 text-center text-[16px] font-extrabold tracking-tight text-[#0f172a]">Campaign Builder</h1>
              <button onClick={saveCampDraft} aria-label="Save draft" className="shrink-0 text-[#0f172a]"><Plus size={21} /></button>
            </div>
            {/* desktop top bar (reference 16972) */}
            <div className="hidden items-center gap-4 lg:flex">
              <p className="shrink-0 text-[12px] font-semibold text-[#64748b]">Publisher Panel <span className="mx-1">›</span> Campaigns <span className="mx-1">›</span> <b className="text-[#0f172a]">Link & Campaign Builder</b></p>
              <span className="relative ml-auto w-[280px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={prodQ} onChange={e => setProdQ(e.target.value)} placeholder="Search" aria-label="Search products"
                  className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
              <Link to="/wishlist" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><span aria-hidden>♡</span> Wishlist</Link>
              <Link to="/cart" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><ShoppingCart size={16} /> Cart</Link>
              <button onClick={() => setTab('payout')} className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><Wallet size={16} /> Wallet</button>
              <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                  : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                {me?.profile?.display_name || user?.full_name || 'Publisher'} <ChevronDown size={14} />
              </button>
            </div>

            {!user && <p className="mt-4 rounded-2xl bg-white p-4 text-[13.5px] shadow"><Link className="font-bold text-[#0a7a6b]" to="/login?next=/reseller">Login করো</Link> — তারপর campaign link বানাবে।</p>}
            {user && !code && <div className="mt-4 rounded-2xl bg-white p-4 shadow">{joinBox}</div>}

            {/* title row (desktop, reference 16972) */}
            <div className="mt-4 hidden flex-wrap items-start gap-3 lg:flex">
              <div className="min-w-0 flex-1">
                <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Campaign Link Builder</h2>
                <p className="mt-0.5 text-[12.5px] font-medium text-[#64748b]">Create trackable campaign links, set custom profit markup, and share across social networks.</p>
              </div>
              <button onClick={() => { setCampName(''); setUtmCampaign(''); toast.push('নতুন campaign শুরু হয়েছে'); }}
                className="flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2.5 text-[12.5px] font-extrabold text-white shadow hover:bg-[#047857]">
                <Plus size={15} /> Create New Campaign</button>
              <button onClick={() => setTab('campaigns')}
                className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-[12.5px] font-extrabold text-[#334155]">
                <List size={15} /> Active Campaigns ({activeCampaigns})</button>
              <button onClick={loadCampDraft}
                className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-4 py-2.5 text-[12.5px] font-extrabold text-[#334155]">
                <FileText size={15} /> Drafts ({campDrafts.length})</button>
            </div>

            {/* mobile campaign summary card (reference 16972) */}
            <section className="mt-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)] lg:hidden">
              <p className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-[15px] font-extrabold text-[#0f172a]">{campName.trim() || 'New Campaign'}</span>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10.5px] font-extrabold text-[#15803d]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" /> Active</span>
              </p>
              <p className="mt-2.5 truncate rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-[12px] font-semibold text-[#334155]">
                {campLink ? campLink.replace(/^https?:\/\//, '') : 'Publisher join করলে link তৈরি হবে'}</p>
              <button onClick={() => campLink ? copy(campLink) : needJoin()}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] py-3 text-[13.5px] font-extrabold text-white shadow hover:bg-[#047857]">
                Copy Campaign Link <Copy size={15} /></button>
              {campProduct && (
                <p className="mt-2.5 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2.5 text-[12.5px] font-bold text-[#0f172a]">
                  Price: ৳{campPrice.toLocaleString('en-IN')}
                  <span className="mx-1.5 text-[#94a3b8]">·</span>
                  Markup: +৳{campMarkup.toLocaleString('en-IN')} ({campLock ? 'Locked' : 'Off'})
                </p>)}
              <div className="mt-2.5">{campChecklist}</div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {([['whatsapp', 'WhatsApp'], ['facebook', 'Facebook'], ['messenger', 'Messenger']] as const).map(([k, label]) => (
                  <button key={k} onClick={() => shareCamp(k)}
                    className="flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 py-1.5 text-[11.5px] font-extrabold text-[#334155]">
                    {k === 'facebook' ? <Facebook size={13} className="text-[#1877f2]" /> : <MessageCircle size={13} className={k === 'whatsapp' ? 'text-[#25d366]' : 'text-[#0084ff]'} />}
                    {label}</button>
                ))}
                <button onClick={() => campLink ? copy(campCaption) : needJoin()}
                  className="flex items-center gap-1.5 rounded-full border border-[#e2e8f0] bg-white px-3 py-1.5 text-[11.5px] font-extrabold text-[#334155]">
                  <Copy size={13} /> Copy</button>
              </div>
            </section>

            <div className="mt-3 grid items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-4">
              {/* form + link builder (reference 16972) */}
              <section className="order-2 min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)] lg:order-1 lg:p-5">
                <h3 className="text-[14px] font-extrabold text-[#0f172a]">Form & Link Builder</h3>

                <p className="mt-4 text-[12.5px] font-extrabold text-[#0f172a]">1. Campaign Details</p>
                <label className="mt-2 block text-[11.5px] font-bold text-[#334155]">Campaign Name
                  <input value={campName} onChange={e => setCampName(e.target.value)} placeholder="Winter Fashion Promo"
                    className="mt-1 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#059669]" />
                </label>
                <p className="mt-3 text-[11.5px] font-bold text-[#334155]">Target Product</p>
                <div className="mt-1 flex gap-2">
                  <select value={campProduct?.id || ''} aria-label="Target product"
                    onChange={e => { const p = products.find(x => x.id === Number(e.target.value)); if (p) openCampaign(p); }}
                    className="min-w-0 flex-1 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12.5px] font-semibold text-[#0f172a]">
                    {!products.length && <option value="">Product load হচ্ছে…</option>}
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name_bn || p.name_en} (৳{Math.round(Number(p.price || 0)).toLocaleString('en-IN')})</option>
                    ))}
                  </select>
                  <button onClick={() => {
                      if (!products.length) return;
                      const i = products.findIndex(p => p.id === campProduct?.id);
                      openCampaign(products[(i + 1) % products.length]);
                    }}
                    className="shrink-0 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[12px] font-extrabold text-[#334155]">Change Product</button>
                </div>

                <p className="mt-5 text-[12.5px] font-extrabold text-[#0f172a]">2. Custom Markup & Profit Lock</p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-[11.5px] font-semibold text-[#64748b]">Markup Lock <span className="font-medium">(link-এর দামে markup যোগ থাকবে, পুরোটাই তোমার)</span></p>
                  <button onClick={() => setCampLock(v => !v)} aria-pressed={campLock} aria-label="Markup lock"
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${campLock ? 'bg-[#059669]' : 'bg-[#cbd5e1]'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${campLock ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>
                <p className="mt-3 text-[11.5px] font-bold text-[#334155]">Markup <span className="font-semibold text-[#64748b]">(base দামের উপর যোগ)</span></p>
                <div className="mt-1 flex items-center gap-3">
                  <input type="range" min={0} max={1000} step={10} value={campMargin} aria-label="Campaign markup"
                    onChange={e => setCampMargin(Number(e.target.value))}
                    className="min-w-0 flex-1 accent-[#059669]" />
                  <span className="shrink-0 rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[12px] font-extrabold text-[#0f172a]">+৳{campMargin.toLocaleString('en-IN')}</span>
                </div>
                {campProduct && (
                  <p className="mt-1.5 text-[11.5px] font-semibold text-[#64748b]">
                    Selling Price: ৳{campPrice.toLocaleString('en-IN')}
                    <span className="mx-1">·</span> Your Commission: কমপক্ষে ৳{campCommission.toLocaleString('en-IN')}
                    {commText(campProduct) && (
                      <span className="block text-[10.5px]">Base commission {commText(campProduct)} + markup ৳{campMarkup}{campDiscountTk ? ` − buyer discount ৳${campDiscountTk}` : ''} per delivered order। Markup সর্বোচ্চ ৳1,000।</span>)}
                  </p>)}

                <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[#f8fafc] px-3 py-2.5">
                  <p className="text-[11.5px] font-semibold leading-relaxed text-[#334155]">
                    Buyer-কে ৳50 discount দাও
                    <span className="block font-medium text-[#64748b]">Discount তোমার commission থেকে কাটবে। Preview-তে দাম কমে দেখাবে।</span>
                  </p>
                  <button onClick={() => setCampDiscount(v => !v)} aria-pressed={campDiscount} aria-label="Buyer discount 50 taka"
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${campDiscount ? 'bg-[#059669]' : 'bg-[#cbd5e1]'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${campDiscount ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>

                <p className="mt-5 text-[12.5px] font-extrabold text-[#0f172a]">3. Custom URL & UTM Generator</p>
                <label className="mt-2 block text-[11.5px] font-bold text-[#334155]">Base URL
                  <input readOnly value={code && campProduct ? `${window.location.host}/r/${code}/${campProduct.slug}` : 'Publisher join করলে base URL তৈরি হবে'}
                    className="mt-1 w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-[12.5px] font-semibold text-[#334155] outline-none" />
                </label>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {([['Custom UTM tags', utmSource, setUtmSource, 'facebook'],
                     ['Medium', utmMedium, setUtmMedium, 'post'],
                     ['Campaign', utmCampaign, setUtmCampaign, 'winter_polo']] as const).map(([label, val, set, ph]) => (
                    <label key={label} className="block min-w-0 text-[11.5px] font-bold text-[#334155]">{label}
                      <input value={val} placeholder={ph} aria-label={label}
                        onChange={e => set(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                        className="mt-1 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#059669]" />
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10.5px] font-extrabold uppercase tracking-wide text-[#64748b]">Generated Campaign Link</span>
                    <span className="mt-0.5 block break-all text-[11.5px] font-semibold text-[#334155]">{campLink || '—'}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <button onClick={() => campLink ? copy(campLink) : needJoin()}
                      className="flex items-center gap-1 text-[11.5px] font-extrabold text-[#059669]">Copy Link <Copy size={12} /></button>
                    <button onClick={() => campLink && campProduct
                        ? copy(`${window.location.origin}/r/${code}/${campProduct.slug}?clickref=${encodeURIComponent(campSlug || 'campaign')}${campMarkup > 0 ? `&markup=${campMarkup}` : ''}${campDiscount ? '&discount=50' : ''}`)
                        : needJoin()}
                      className="text-[11.5px] font-extrabold text-[#059669]">Shorten Link</button>
                    <button onClick={saveCampDraft} className="text-[11.5px] font-extrabold text-[#334155]">Save Draft</button>
                  </span>
                </div>

                <div className="mt-5 hidden lg:block">{campChecklist}</div>

                <p className="mt-5 text-[12.5px] font-extrabold text-[#0f172a]">4. Click-to-Order Conversion Stats</p>
                <div className="mt-2 grid grid-cols-4 gap-2 border-t border-[#f1f5f9] pt-3">
                  {([['Clicks', campStats.clicks.toLocaleString('en-IN')],
                     ['Orders', campStats.orders.toLocaleString('en-IN')],
                     ['Conversion Rate', `${campStats.conv.toFixed(2)}%`],
                     ['Earnings', `৳${Math.round(campStats.earn).toLocaleString('en-IN')}`]] as const).map(([label, val]) => (
                    <span key={label} className="min-w-0">
                      <span className="block truncate text-[10.5px] font-bold text-[#64748b]">{label}</span>
                      <span className="mt-0.5 block truncate text-[15px] font-extrabold text-[#0f172a] lg:text-[17px]">{val}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-[10.5px] font-medium text-[#94a3b8]">
                  {campSlug ? `Campaign clickref “${campSlug}” — শেষ ${dashRange} দিনের আসল click/order হিসাব।` : `সব campaign মিলিয়ে শেষ ${dashRange} দিনের আসল হিসাব।`}</p>
              </section>

              {/* live social share preview (reference 16972) */}
              <section className="order-1 min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)] lg:order-2 lg:p-5">
                <h3 className="hidden text-[14px] font-extrabold text-[#0f172a] lg:block">Live Social Share Preview</h3>
                <div className="flex gap-1 border-b border-[#e2e8f0] lg:mt-3" role="tablist" aria-label="Share preview">
                  {([['facebook', 'Facebook'], ['whatsapp', 'WhatsApp'], ['messenger', 'Messenger']] as const).map(([k, label]) => (
                    <button key={k} role="tab" aria-selected={previewTab === k} onClick={() => setPreviewTab(k)}
                      className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2 text-[12px] font-extrabold ${previewTab === k ? 'border-[#059669] text-[#059669]' : 'border-transparent text-[#64748b]'}`}>
                      {k === 'facebook' ? <Facebook size={14} className="text-[#1877f2]" /> : <MessageCircle size={14} className={k === 'whatsapp' ? 'text-[#25d366]' : 'text-[#0084ff]'} />}
                      {label}</button>
                  ))}
                </div>
                {campProduct ? (
                  <div className="mt-3">
                    <div className="hidden items-center gap-2.5 lg:flex">
                      {me?.profile?.avatar_url
                        ? <img src={me.profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                        : <span className="grid h-9 w-9 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                      <span className="leading-tight">
                        <span className="block text-[12.5px] font-extrabold text-[#0f172a]">{firstName}'s Store</span>
                        <span className="block text-[10.5px] font-medium text-[#64748b]">Sponsored / Shared · Just now</span>
                      </span>
                    </div>
                    <p className="mt-2.5 hidden text-[12px] font-medium leading-relaxed text-[#334155] lg:block">
                      Grab the {campProduct.name_bn || campProduct.name_en} for only ৳{campPrice.toLocaleString('en-IN')}!
                      Premium quality, cash on delivery across Bangladesh! Order now</p>
                    <div className="relative overflow-hidden rounded-xl border border-[#eef2f1] bg-[#f8fafc]">
                      <img src={campProduct.images?.[0] || ''} alt={campProduct.name_bn || campProduct.name_en}
                        className="aspect-[4/3] w-full object-contain" />
                      <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-[#059669] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        <img src="/ribhlife-logo-awin.png" alt="" className="h-3 w-3 rounded-full bg-white" /> RibhLife</span>
                    </div>
                    <div className="mt-2.5 flex items-start gap-2">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10.5px] font-medium text-[#94a3b8]">ribhlife.com · RibhLife Platform</span>
                        <span className="mt-0.5 block text-[13px] font-extrabold leading-snug text-[#0f172a]">
                          {campProduct.name_bn || campProduct.name_en} - ৳{campPrice.toLocaleString('en-IN')}</span>
                        <span className="mt-0.5 block text-[11px] font-medium text-[#64748b]">
                          Order directly online · Home delivery across Bangladesh · Cash on Delivery</span>
                      </span>
                      <button onClick={() => campLink ? copy(campLink) : needJoin()}
                        className="shrink-0 rounded-lg border border-[#e2e8f0] bg-white px-3 py-1.5 text-[11.5px] font-extrabold text-[#334155]">Shop Now</button>
                    </div>
                    <p className="mt-3 border-t border-[#f1f5f9] pt-2.5 text-center text-[11.5px] font-bold text-[#334155] lg:hidden">
                      {campStats.clicks.toLocaleString('en-IN')} Clicks · {campStats.orders.toLocaleString('en-IN')} Orders ({campStats.conv.toFixed(1)}%) · Earned ৳{Math.round(campStats.earn).toLocaleString('en-IN')}</p>
                  </div>
                ) : (
                  <p className="py-10 text-center text-[12.5px] font-semibold text-[#64748b]">Product load হলে preview দেখাবে।</p>
                )}
                <p className="mt-4 hidden text-[12px] font-extrabold text-[#0f172a] lg:block">Quick Social Share Buttons</p>
                <div className="mt-2 hidden grid-cols-2 gap-2 lg:grid">
                  <button onClick={() => shareCamp('facebook')}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[#1877f2] py-2.5 text-[12px] font-extrabold text-white">
                    <Facebook size={15} /> Share on Facebook</button>
                  <button onClick={() => shareCamp('whatsapp')}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[#25d366] py-2.5 text-[12px] font-extrabold text-white">
                    <MessageCircle size={15} /> Share on WhatsApp</button>
                  <button onClick={() => shareCamp('messenger')}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-[#0084ff] py-2.5 text-[12px] font-extrabold text-white">
                    <MessageCircle size={15} /> Send via Messenger</button>
                  <button onClick={downloadQr}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white py-2.5 text-[12px] font-extrabold text-[#334155]">
                    <QrCode size={15} /> Download QR Code</button>
                </div>
              </section>
            </div>
          </main>

          {/* mobile bottom nav (reference 16972): Home / Catalog / Earn / Orders / Team / Profile */}
          <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-20px_rgba(6,63,58,.5)] lg:hidden" aria-label="Publisher menu">
            <div className="grid grid-cols-6">
              {[
                { label: 'Home', icon: Home, go: () => setTab('dashboard') },
                { label: 'Catalog', icon: LayoutGrid, go: () => setTab('products') },
                { label: 'Earn', icon: Wallet, go: () => openCampaign(), active: true },
                { label: 'Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Team', icon: Users, go: () => setTab('team') },
                { label: 'Profile', icon: User, go: () => setTab('account') },
              ].map(m => (
                <button key={m.label} onClick={() => { m.go(); window.scrollTo({ top: 0 }); }}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold ${m.active ? 'text-emerald-400' : 'text-white/60'}`}>
                  <span className={m.active ? 'rounded-full bg-white/15 px-3.5 py-0.5' : 'px-3.5 py-0.5'}><m.icon size={20} strokeWidth={m.active ? 2.4 : 1.8} /></span>
                  {m.label}
                </button>
              ))}
            </div>
          </nav>
        </div>
      )}

      {/* ---------- publisher orders management (reference 16974) ----------
          Layout exact to reference; Base Cost / buy price is NEVER shown
          (resellerOrder API excludes it) — Your Commission instead.
          No fake courier/prepaid data: payment is Cash on Delivery. */}
      {tab === 'orders' && (() => {
        const allOrders: any[] = me?.orders || [];
        const groupOf = (o: any) => o.status === 'delivered' ? 'delivered'
          : o.status === 'shipped' ? 'transit'
          : o.status === 'returned' ? 'returned'
          : o.status === 'cancelled' ? 'cancelled' : 'pending';
        /* Reference filters (16974): All Orders / COD / Prepaid / In
           Transit / Delivered / Returned. Every publisher order here is
           cash-on-delivery, so COD = all orders and Prepaid is a real
           zero — no prepaid order exists in this system. */
        const inFilter = (o: any, g: string) => g === 'all' || g === 'cod' ? true
          : g === 'prepaid' ? false : groupOf(o) === g;
        const countOf = (g: string) => allOrders.filter(o => inFilter(o, g)).length;
        const monthOf = (o: any) => String(o.created_at || '').slice(0, 7);
        const months = Array.from(new Set(allOrders.map(monthOf).filter(Boolean))).sort().reverse();
        const monthLabel = (m: string) => new Date(m + '-01T00:00:00Z')
          .toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
        const q = orderQ.trim().toLowerCase();
        const filtered = allOrders.filter(o =>
          inFilter(o, orderFilter) &&
          (!orderMonth || monthOf(o) === orderMonth) &&
          (!q || `${o.code} ${o.customer_name} ${o.customer_phone} ${o.product_name}`.toLowerCase().includes(q)));
        const pageSize = 8;
        const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
        const page = Math.min(orderPage, pageCount);
        const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
        const totalValue = allOrders.filter(o => !['cancelled', 'returned'].includes(o.status))
          .reduce((a, o) => a + Number(o.total || 0), 0);
        const commissionEarned = allOrders.filter(o => o.status === 'delivered')
          .reduce((a, o) => a + Number(o.commission || 0), 0);
        const pendingCommission = Number(me?.earnings?.pending || 0); // pending already includes hold
        const deliveredN = countOf('delivered'), returnedN = countOf('returned');
        const returnRate = deliveredN + returnedN ? (returnedN / (deliveredN + returnedN)) * 100 : 0;
        const money = (v: any) => '৳' + Math.round(Number(v || 0)).toLocaleString('en-IN');
        const fmtDay = (s: string) => new Date(String(s).replace(' ', 'T') + 'Z')
          .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
        const fmtTime = (s: string) => new Date(String(s).replace(' ', 'T') + 'Z')
          .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' });
        const maskPhone = (p: string) => {
          const d = String(p || '').replace(/\D/g, '');
          return d.length >= 11 ? `+880 ${d.slice(-11, -7)}-XXXXXX` : String(p || '');
        };
        const statusPill = (o: any): [string, string] => {
          switch (groupOf(o)) {
            case 'delivered': return ['Delivered ✓', 'bg-[#dcfce7] text-[#15803d]'];
            case 'transit': return ['In Transit', 'bg-[#fef9c3] text-[#a16207]'];
            case 'returned': return ['Returned', 'bg-[#f3e8ff] text-[#7c3aed]'];
            case 'cancelled': return ['Cancelled', 'bg-red-100 text-red-700'];
            default: return [o.call_status === 'confirmed' ? 'Confirmed' : 'Pending Call', 'bg-[#dbeafe] text-[#1d4ed8]'];
          }
        };
        const exportCsv = () => {
          const rows = [['Order ID', 'Date', 'Customer', 'Phone', 'Product', 'Qty', 'Total Payable (COD)', 'Delivery Charge', 'Your Commission', 'Status'],
            ...filtered.map(o => [o.code, String(o.created_at).slice(0, 16), o.customer_name, o.customer_phone,
              o.product_name, o.qty, Math.round(Number(o.total || 0)), Math.round(Number(o.delivery_charge || 0)),
              Math.round(Number(o.commission || 0)), o.status])];
          const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
          a.download = 'ribhlife-reseller-orders.csv'; a.click();
          URL.revokeObjectURL(a.href);
        };
        const needsCall = (o: any) => ['new', 'call_confirmed'].includes(o.status) && o.call_status !== 'confirmed';
        const callActions = (o: any) => needsCall(o) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <a href={`tel:${o.customer_phone}`} className="flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1.5 text-[11.5px] font-bold text-white">
              <Phone size={12} /> কল করো
            </a>
            <button onClick={() => callResult(o.id, 'confirmed')} className="rounded-lg bg-[#0a7a6b] px-2.5 py-1.5 text-[11.5px] font-bold text-white">ক্রেতা confirm করেছে</button>
            <button onClick={() => callResult(o.id, 'no_answer')} className="rounded-lg bg-[#fef9c3] px-2.5 py-1.5 text-[11.5px] font-bold text-[#a16207]">ধরেনি</button>
            <button onClick={() => callResult(o.id, 'refused')} className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11.5px] font-bold text-red-700">নেবে না</button>
          </div>
        );
        const detailBlock = (o: any) => orderDetail[o.id] && (
          <div className="mt-2 rounded-xl bg-[#f8fafc] p-3">
            <ol className="space-y-1.5 border-l-2 border-[#bbf7d0] pl-3">
              {(orderDetail[o.id].events || []).map((e: any, i: number) => (
                <li key={i} className="text-[12px] text-[#64748b]">
                  <b className="text-[#0f172a]">{e.event_type}</b> — {e.note || ''}{' '}
                  <span>{String(e.created_at).slice(0, 16)}</span>
                </li>))}
              {!orderDetail[o.id].events?.length && <li className="text-[12px] text-[#64748b]">Event নেই</li>}
            </ol>
            <p className="mt-2 text-[11.5px] font-semibold text-[#64748b]">
              Source: {o.source || 'link'}{o.sub_id ? ` · clickref: ${o.sub_id}` : ''}
              {o.tracking_code ? ` · ${o.courier_name || 'Courier'}: ${o.tracking_code}` : ''}
              {' · '}ঠিকানা: {o.customer_address}
            </p>
            {callActions(o)}
          </div>
        );
        const filterTabs: [string, string][] = [
          ['all', 'All Orders'], ['cod', 'COD'], ['prepaid', 'Prepaid'],
          ['transit', 'In Transit'], ['delivered', 'Delivered'], ['returned', 'Returned'],
        ];
        const mobileFilterTabs: [string, string][] = [
          ['all', 'All'], ['delivered', 'Delivered'], ['transit', 'In Transit'], ['returned', 'Returned'],
        ];
        return (
        <div key="orders" className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)]">
          {/* desktop sidebar (reference 16974) */}
          <aside className="hidden border-r border-[#0f2233] bg-[#0f2233] px-3 py-4 lg:block">
            <div className="flex items-center gap-2.5 px-1">
              {me?.profile?.avatar_url
                ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-extrabold text-white">{me?.profile?.display_name || user?.full_name || 'Publisher'}</span>
                <span className="block text-[10.5px] font-semibold text-white/60">ID: {code || '—'}</span>
                {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-400"><BadgeCheck size={12} /> Verified Publisher</span>}
              </span>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Publisher panel">
              {[
                { label: 'Dashboard', icon: Home, go: () => setTab('dashboard') },
                { label: 'Product Catalog', icon: Package, go: () => setTab('products') },
                { label: 'My Campaigns', icon: Megaphone, go: () => openCampaign() },
                { label: 'Publisher Orders', icon: ShoppingCart, go: () => setTab('orders'), active: true },
                { label: 'Earnings Ledger', icon: FileText, go: () => setTab('ledger') },
                { label: 'Payout Requests', icon: Wallet, go: () => setTab('payout') },
                { label: 'Team Network', icon: Users, go: () => setTab('team') },
            { label: 'Brand Network', icon: Megaphone, go: () => setTab('network') },
                { label: 'Store Settings', icon: Settings, go: () => setTab('store') },
              ].map(m => (
                <button key={m.label} onClick={m.go}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.active ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                  <m.icon size={16} /> {m.label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 px-3 pb-4 pt-3 sm:px-5 lg:px-6 lg:py-5">
            {/* mobile header (reference 16974) */}
            <div className="flex items-center gap-3 lg:hidden">
              <button onClick={() => setTab('dashboard')} aria-label="Back to dashboard" className="shrink-0 text-[#0f172a]"><ArrowLeft size={21} /></button>
              <h1 className="flex-1 text-center text-[16px] font-extrabold tracking-tight text-[#0f172a]">Publisher Orders</h1>
              <button onClick={() => setOrderSearchOpen(v => !v)} aria-label="Search orders" aria-expanded={orderSearchOpen} className="shrink-0 text-[#0f172a]"><Search size={20} /></button>
            </div>
            {orderSearchOpen && (
              <div className="relative mt-3 lg:hidden">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={orderQ} onChange={e => { setOrderQ(e.target.value); setOrderPage(1); }} placeholder="Search by Order ID, Client Name..." aria-label="Search orders"
                  className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2.5 pl-9 pr-3 text-[13px] outline-none focus:border-[#059669]" />
              </div>
            )}
            {/* desktop top bar (reference 16974) */}
            <div className="hidden items-center gap-4 lg:flex">
              <p className="shrink-0 text-[12px] font-semibold text-[#64748b]">Publisher Panel <span className="mx-1">›</span> <b className="text-[#0f172a]">Orders Management</b></p>
              <span className="relative ml-auto w-[280px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={orderQ} onChange={e => { setOrderQ(e.target.value); setOrderPage(1); }} placeholder="Search" aria-label="Search orders"
                  className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
              <Link to="/wishlist" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><span aria-hidden>♡</span> Wishlist</Link>
              <Link to="/cart" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><ShoppingCart size={16} /> Cart</Link>
              <button onClick={() => setTab('payout')} className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><Wallet size={16} /> Wallet</button>
              <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                  : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                {me?.profile?.display_name || user?.full_name || 'Publisher'} <ChevronDown size={14} />
              </button>
            </div>

            {!user && <p className="mt-6 rounded-2xl bg-white p-4 text-[13.5px] shadow"><Link className="font-bold text-[#0a7a6b]" to="/login?next=/reseller">Login করো</Link> — তারপর নিজের order দেখবে।</p>}
            {user && !code && <div className="mt-6 rounded-2xl bg-white p-4 shadow">{joinBox}</div>}
            {code && me && (<>
            <div className="mt-4 hidden items-start justify-between gap-4 lg:flex">
              <div>
                <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Publisher Orders Management</h2>
                <p className="mt-0.5 text-[12.5px] font-medium text-[#64748b]">Track your customer orders, verify COD collections, and monitor your earnings per order.</p>
              </div>
              <span className="relative w-[300px] shrink-0">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={orderQ} onChange={e => { setOrderQ(e.target.value); setOrderPage(1); }}
                  placeholder="Search by Order ID, Client Name..." aria-label="Search orders"
                  className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2.5 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
            </div>

            {/* filter pills + month + export (reference 16974) */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {/* mobile pills exactly as reference: All / Delivered / In Transit / Returned */}
              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
                {mobileFilterTabs.map(([v, l]) => (
                  <button key={v} onClick={() => { setOrderFilter(v); setOrderPage(1); }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${orderFilter === v ? 'bg-[#059669] text-white shadow' : 'bg-white text-[#334155] ring-1 ring-[#e2e8f0] hover:text-[#059669]'}`}>
                    {v === 'all' ? `All (${countOf(v)})` : l}
                  </button>
                ))}
              </div>
              {/* desktop pills exactly as reference, with counts */}
              <div className="hidden flex-wrap gap-2 lg:flex">
                {filterTabs.map(([v, l]) => (
                  <button key={v} onClick={() => { setOrderFilter(v); setOrderPage(1); }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${orderFilter === v ? 'bg-[#059669] text-white shadow' : 'bg-white text-[#334155] ring-1 ring-[#e2e8f0] hover:text-[#059669]'}`}>
                    {`${l} (${countOf(v)})`}
                  </button>
                ))}
              </div>
              <span className="ml-auto hidden items-center gap-2 lg:flex">
                <label className="relative flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white py-2 pl-3 pr-7 text-[12px] font-bold text-[#334155]">
                  <CalendarDays size={14} />
                  <select value={orderMonth} onChange={e => { setOrderMonth(e.target.value); setOrderPage(1); }} aria-label="Month"
                    className="appearance-none bg-transparent font-bold outline-none">
                    <option value="">All Months</option>
                    {months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
                  </select>
                  <ChevronDown size={13} className="pointer-events-none absolute right-2" />
                </label>
                <button onClick={exportCsv} disabled={!filtered.length}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2 text-[12px] font-extrabold text-[#334155] disabled:opacity-50">
                  <Download size={14} /> Export CSV
                </button>
              </span>
            </div>

            {/* stat cards (desktop, reference 16974) */}
            <div className="mt-3 hidden grid-cols-4 gap-3 lg:grid">
              {[
                { icon: ShoppingBag, label: 'Total Order Value', value: money(totalValue) },
                { icon: TrendingUp, label: 'Commission Earned', value: money(commissionEarned) },
                { icon: Clock3, label: 'Pending Commission', value: money(pendingCommission) },
                { icon: Undo2, label: 'Return Rate', value: returnRate.toFixed(1) + '%' },
              ].map(w => (
                <div key={w.label} className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                  <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#64748b]"><w.icon size={14} /> {w.label}</p>
                  <p className="mt-1 text-[20px] font-extrabold tracking-tight text-[#0f172a]">{w.value}</p>
                </div>
              ))}
            </div>

            {/* desktop table (reference 16974) */}
            <div className="mt-3 hidden overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)] lg:block">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-extrabold text-[#475569]">
                    <th className="px-4 py-3">Order ID & Date</th>
                    <th className="px-3 py-3">Customer Details</th>
                    <th className="px-3 py-3">Product(s)</th>
                    <th className="px-3 py-3">Total Payable</th>
                    <th className="px-3 py-3">Delivery Charge</th>
                    <th className="px-3 py-3">Your Commission</th>
                    <th className="px-3 py-3">Delivery Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {pageRows.map((o: any) => {
                    const [pillLabel, pillCls] = statusPill(o);
                    return (
                    <React.Fragment key={o.id}>
                      <tr className="align-top hover:bg-[#f8fafc]">
                        <td className="px-4 py-3">
                          <span className="block font-extrabold text-[#0f172a]">#{o.code}</span>
                          <span className="block text-[11px] font-semibold text-[#64748b]">{fmtDay(o.created_at)}</span>
                          <span className="block text-[11px] font-semibold text-[#94a3b8]">{fmtTime(o.created_at)}</span>
                        </td>
                        <td className="max-w-[170px] px-3 py-3">
                          <span className="block truncate font-extrabold text-[#0f172a]">{o.customer_name}</span>
                          <span className="block truncate text-[11px] font-semibold text-[#64748b]">{o.customer_address}</span>
                          <span className="block text-[11px] font-semibold text-[#94a3b8]">{maskPhone(o.customer_phone)}</span>
                        </td>
                        <td className="max-w-[230px] px-3 py-3">
                          <span className="flex items-center gap-2.5">
                            <TopProductThumb src={o.product_image} alt={o.product_name} />
                            <span className="min-w-0">
                              <span className="line-clamp-2 block font-bold leading-snug text-[#0f172a]">{o.product_name}</span>
                              <span className="block text-[11px] font-semibold text-[#94a3b8]">Qty {o.qty || 1}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span className="block font-extrabold text-[#0f172a]">{money(o.total)}</span>
                          <span className="block text-[11px] font-semibold text-[#94a3b8]">(COD)</span>
                        </td>
                        <td className="px-3 py-3 font-bold text-[#334155]">{money(o.delivery_charge)}</td>
                        <td className="px-3 py-3">
                          <span className="rounded-md bg-[#dcfce7] px-2 py-0.5 text-[11.5px] font-extrabold text-[#15803d]">+{money(o.commission)}</span>
                          {o.commission_rule_name && <span className="mt-1 block break-words text-[10.5px] font-bold text-[#075e59]">Rule: {o.commission_rule_name}</span>}
                        </td>
                        <td className="px-3 py-3">
                          <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${pillCls}`}>{pillLabel}</span>
                          {o.tracking_code && <span className="mt-1 block text-[11px] font-semibold text-[#94a3b8]">{o.courier_name || 'Courier'}: {o.tracking_code}</span>}
                          {!o.tracking_code && o.status === 'returned' && <span className="mt-1 block text-[11px] font-semibold text-[#94a3b8]">Restocked</span>}
                        </td>
                        <td className="px-4 py-3">
                          <button onClick={() => toggleOrder(o.id)} className="block text-[12px] font-extrabold text-[#059669] hover:underline">
                            {orderDetail[o.id] ? 'Hide Details' : 'View Details'}
                          </button>
                          <button onClick={() => navigate(`/reseller/track?code=${o.code}`)} className="mt-0.5 block text-[12px] font-bold text-[#334155] hover:text-[#059669]">
                            {o.status === 'returned' ? 'History' : 'Track'}
                          </button>
                          {needsCall(o) && (
                            <a href={`tel:${o.customer_phone}`} className="mt-0.5 flex items-center gap-1 text-[12px] font-extrabold text-[#c2410c] hover:underline">
                              <Phone size={12} /> Call Customer
                            </a>
                          )}
                        </td>
                      </tr>
                      {orderDetail[o.id] && (
                        <tr><td colSpan={8} className="px-4 pb-3">{detailBlock(o)}</td></tr>
                      )}
                    </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              {!filtered.length && (
                <p className="py-10 text-center text-[13px] font-semibold text-[#64748b]">
                  {allOrders.length ? 'এই filter-এ order নেই।' : 'এখনো order আসেনি। Link share করো।'}
                </p>
              )}
            </div>

            {/* mobile cards (reference 16974) */}
            <div className="mt-1 space-y-2.5 lg:hidden">
              {pageRows.map((o: any) => {
                const [pillLabel, pillCls] = statusPill(o);
                return (
                <article key={o.id} className="rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13.5px] font-extrabold text-[#0f172a]">Order #{o.code}</p>
                    <p className="shrink-0 text-[11px] font-semibold text-[#94a3b8]">{fmtDay(o.created_at)}</p>
                  </div>
                  <p className="mt-1 text-[12.5px] font-bold text-[#334155]">{o.customer_name}</p>
                  <p className="truncate text-[11.5px] font-medium text-[#64748b]">{o.customer_address}</p>
                  <div className="mt-2 flex items-center gap-2.5">
                    <TopProductThumb src={o.product_image} alt={o.product_name} />
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-[12.5px] font-bold leading-snug text-[#0f172a]">{o.product_name} (x{o.qty || 1})</p>
                      <p className="mt-0.5 text-[11.5px] font-semibold text-[#64748b]">
                        {money(o.total)} (COD) · Delivery: {money(o.delivery_charge)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[#dcfce7] px-2 py-1 text-[11.5px] font-extrabold text-[#15803d]">Profit: +{money(o.commission)}</span>
                    {o.commission_rule_name && <span className="min-w-0 break-words text-[10.5px] font-bold text-[#075e59]">Rule: {o.commission_rule_name}</span>}
                    <span className={`rounded-md px-2 py-1 text-[11px] font-extrabold ${pillCls}`}>{pillLabel}</span>
                  </div>
                  {callActions(o)}
                  <div className="mt-2.5 flex gap-2">
                    <button onClick={() => toggleOrder(o.id)}
                      className="flex-1 rounded-lg border border-[#e2e8f0] bg-white py-2 text-[12px] font-extrabold text-[#059669]">
                      {orderDetail[o.id] ? 'Hide Details' : 'View Details'}
                    </button>
                    <button onClick={() => navigate(`/reseller/track?code=${o.code}`)}
                      className="flex-1 rounded-lg border border-[#e2e8f0] bg-white py-2 text-[12px] font-extrabold text-[#334155]">
                      {o.status === 'returned' ? 'History' : 'Track'}
                    </button>
                  </div>
                  {detailBlock(o)}
                </article>
                );
              })}
              {!filtered.length && (
                <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
                  <ShoppingBag className="mx-auto text-[#94a3b8]" size={36} />
                  <p className="mt-3 text-[15px] font-extrabold text-[#0f172a]">{allOrders.length ? 'এই filter-এ order নেই' : 'এখনো order আসেনি'}</p>
                  <p className="mt-1 text-[12.5px] text-[#64748b]">Link share করলে order এখানে আসবে।</p>
                  <button onClick={() => setTab('products')} className="mt-4 rounded-lg bg-[#059669] px-5 py-2.5 text-[13px] font-extrabold text-white">Product Catalog</button>
                </div>
              )}
            </div>

            {/* pagination (reference 16974) */}
            {pageCount > 1 && (
              <div className="mt-4 flex items-center justify-center gap-1.5">
                <button onClick={() => setOrderPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Previous page"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] disabled:opacity-40">
                  <ArrowLeft size={14} />
                </button>
                {Array.from({ length: pageCount }).map((_, i) => i + 1)
                  .filter(n => n === 1 || n === pageCount || Math.abs(n - page) <= 1)
                  .map((n, i, arr) => (
                    <React.Fragment key={n}>
                      {i > 0 && arr[i - 1] < n - 1 && <span className="px-1 text-[12px] font-bold text-[#94a3b8]">…</span>}
                      <button onClick={() => setOrderPage(n)}
                        className={`h-8 min-w-8 rounded-lg px-2 text-[12.5px] font-extrabold ${n === page ? 'bg-[#059669] text-white shadow' : 'border border-[#e2e8f0] bg-white text-[#334155]'}`}>{n}</button>
                    </React.Fragment>
                  ))}
                <button onClick={() => setOrderPage(Math.min(pageCount, page + 1))} disabled={page >= pageCount} aria-label="Next page"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] disabled:opacity-40">
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
            </>)}
          </main>

          {/* mobile bottom nav (reference 16974): Home / Catalog / Earn / Orders / Team / Profile */}
          <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-20px_rgba(6,63,58,.5)] lg:hidden" aria-label="Publisher menu">
            <div className="grid grid-cols-6">
              {[
                { label: 'Home', icon: Home, go: () => setTab('dashboard') },
                { label: 'Catalog', icon: LayoutGrid, go: () => setTab('products') },
                { label: 'Earn', icon: Wallet, go: () => setTab('ledger') },
                { label: 'Orders', icon: ShoppingCart, go: () => setTab('orders'), active: true },
                { label: 'Team', icon: Users, go: () => setTab('team') },
                { label: 'Profile', icon: User, go: () => setTab('account') },
              ].map(m => (
                <button key={m.label} onClick={() => { m.go(); window.scrollTo({ top: 0 }); }}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold ${m.active ? 'text-emerald-400' : 'text-white/60'}`}>
                  <span className={m.active ? 'rounded-full bg-white/15 px-3.5 py-0.5' : 'px-3.5 py-0.5'}><m.icon size={20} strokeWidth={m.active ? 2.4 : 1.8} /></span>
                  {m.label}
                </button>
              ))}
            </div>
          </nav>
        </div>
        );
      })()}

      {/* ---------- commission & earnings ledger (reference 16975) ---------- */}
      {tab === 'ledger' && (() => {
        const allEntries: any[] = ledgerEntries || [];
        const parseT = (s: any) => new Date(String(s || '').replace(' ', 'T') + (String(s || '').includes('Z') ? '' : 'Z')).getTime();
        const nowD = new Date();
        const rangeFrom = ledgerRange === 'month' ? new Date(nowD.getFullYear(), nowD.getMonth(), 1).getTime()
          : ledgerRange === '30' ? Date.now() - 30 * 86400000
          : ledgerRange === '90' ? Date.now() - 90 * 86400000 : 0;
        const rangeLabel = ledgerRange === 'month'
          ? `1 ${nowD.toLocaleDateString('en-GB', { month: 'short' })} - ${new Date(nowD.getFullYear(), nowD.getMonth() + 1, 0).getDate()} ${nowD.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`
          : ledgerRange === '30' ? 'Last 30 Days' : ledgerRange === '90' ? 'Last 90 Days' : 'All Time';
        const ranged = allEntries.filter(e => parseT(e.created_at) >= rangeFrom);
        const sumType = (list: any[], types: string[]) =>
          list.filter(e => types.includes(e.entry_type)).reduce((a, e) => a + Number(e.amount || 0), 0);
        const grossEarned = sumType(ranged, ['commission_release', 'override_release']);
        const returnAdj = sumType(ranged, ['commission_reversal', 'override_reversal']);
        const returnedItems = new Set(ranged
          .filter(e => ['commission_reversal', 'hold_cancel', 'override_reversal', 'override_hold_cancel'].includes(e.entry_type))
          .map(e => e.order_id)).size;
        const prevFrom = new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1).getTime();
        const prevGross = sumType(allEntries.filter(e => parseT(e.created_at) >= prevFrom && parseT(e.created_at) < rangeFrom),
          ['commission_release', 'override_release']);
        const grossPct = prevGross > 0 ? ((grossEarned - prevGross) / prevGross) * 100 : null;
        const payable = Number(me?.earnings?.payable || 0);
        const paidTotal = Number(me?.earnings?.paid || 0);
        const reversedTotal = Math.abs(sumType(allEntries,
          ['commission_reversal', 'override_reversal']));
        const balance = Number(me?.earnings?.balance ?? payable);
        const pendingAmt = Number(me?.earnings?.pending || 0);
        const holdAmt = Number(me?.earnings?.hold || 0);
        const typeOf = (e: any) => e.entry_type === 'payout' ? 'payout'
          : ['commission_reversal', 'hold_cancel', 'override_reversal', 'override_hold_cancel'].includes(e.entry_type) ? 'return'
          : ['commission_hold', 'override_hold'].includes(e.entry_type) ? 'hold' : 'commission';
        const lq = ledgerQ.trim().toLowerCase();
        const filtered = ranged.filter(e =>
          (ledgerType === 'all' || typeOf(e) === ledgerType ||
            (ledgerType === 'commission' && typeOf(e) === 'hold')) &&
          (!lq || `${e.id} txn-${e.id} ${e.order_code || ''} ${e.product_name || ''} ${e.note || ''} ${e.entry_type}`
            .toLowerCase().includes(lq)));
        const pageSize = 6;
        const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
        const page = Math.min(ledgerPage, pageCount);
        const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
        const money = (v: any) => '৳' + Math.round(Math.abs(Number(v || 0))).toLocaleString('en-IN');
        const money2 = (v: any) => (Number(v || 0) < 0 ? '-' : '') + '৳' +
          Math.abs(Number(v || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const signed = (v: any) => (Number(v || 0) < 0 ? '-' : '+') + money(v);
        const fmtDay = (s: string) => new Date(parseT(s))
          .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
        const fmtShort = (s: string) => new Date(parseT(s))
          .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Asia/Dhaka' });
        const fmtTime = (s: string) => new Date(parseT(s))
          .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' });
        /* Real ledger entry -> reference row. No team bonus exists in
           RibhLife, so no such row is ever invented. */
        const viewOf = (e: any) => {
          const amt = Number(e.amount || 0);
          const orderRef = e.order_code ? `#${e.order_code}` : `#${e.order_id || e.id}`;
          switch (e.entry_type) {
            case 'commission_release':
              return { title: `Order ${orderRef}`, sub: e.product_name || 'Delivered order',
                type: 'Order Commission', gross: amt, adj: 0, net: amt,
                status: 'Confirmed — তোলা যাবে', reason: 'Delivered, ৭ দিন hold শেষ — এখন payable', pill: 'bg-[#dcfce7] text-[#15803d]' };
            case 'commission_hold':
              return { title: `Order ${orderRef}`, sub: e.product_name || 'Delivered order',
                type: 'Order Commission', gross: amt, adj: 0, net: amt,
                status: 'Pending — hold-এ আছে', reason: 'Delivered হয়েছে, return-এর ৭ দিন পার হলে confirmed হবে', pill: 'bg-[#fef9c3] text-[#a16207]' };
            case 'commission_reversal':
              return { title: `Return ${orderRef}`, sub: e.product_name || 'Item Returned',
                type: 'Return Adjustment', gross: 0, adj: amt, net: amt,
                status: 'Reversed — ফেরত কাটা', reason: e.note || 'Confirmed হওয়ার পর order return হয়েছে', pill: 'bg-[#fee2e2] text-[#b91c1c]' };
            case 'hold_cancel':
              return { title: `Return ${orderRef}`, sub: e.product_name || 'Item Returned',
                type: 'Return Adjustment', gross: 0, adj: amt, net: amt,
                status: 'Reversed — বাতিল', reason: e.note || 'Hold চলার সময় order return/cancel হয়েছে, commission ছিল না', pill: 'bg-[#fef9c3] text-[#a16207]' };
            case 'override_release':
              return { title: `Team Override ${orderRef}`, sub: e.product_name || 'Team member order',
                type: 'Team Override', gross: amt, adj: 0, net: amt,
                status: 'Confirmed — তোলা যাবে', reason: 'Team member-এর order delivered, hold শেষ', pill: 'bg-[#dcfce7] text-[#15803d]' };
            case 'override_hold':
              return { title: `Team Override ${orderRef}`, sub: e.product_name || 'Team member order',
                type: 'Team Override', gross: amt, adj: 0, net: amt,
                status: 'Pending — hold-এ আছে', reason: 'Team member-এর order delivered, ৭ দিন hold চলছে', pill: 'bg-[#fef9c3] text-[#a16207]' };
            case 'override_reversal':
            case 'override_hold_cancel':
              return { title: `Team Override ${orderRef}`, sub: e.product_name || 'Item Returned',
                type: 'Return Adjustment', gross: 0, adj: amt, net: amt,
                status: 'Reversed — ফেরত কাটা', reason: e.note || 'Team member-এর order return হয়েছে', pill: 'bg-[#fee2e2] text-[#b91c1c]' };
            case 'payout':
              return { title: 'Payout', sub: e.note || 'bKash payout',
                type: 'Payout', gross: 0, adj: amt, net: amt,
                status: 'Paid — পাঠানো হয়েছে', reason: e.note || 'Payout পাঠানো হয়েছে', pill: 'bg-[#dbeafe] text-[#1d4ed8]' };
            default:
              return { title: `Order ${orderRef}`, sub: e.note || e.entry_type,
                type: e.entry_type, gross: amt > 0 ? amt : 0, adj: amt < 0 ? amt : 0, net: amt,
                status: 'Confirmed', reason: e.note || '', pill: 'bg-[#dcfce7] text-[#15803d]' };
          }
        };
        const exportCsv = () => {
          const rows = [['Date', 'Transaction ID', 'Source', 'Details', 'Type', 'Gross', 'Adjustment', 'Net Earned', 'Status'],
            ...filtered.map(e => { const v = viewOf(e); return [String(e.created_at).slice(0, 16),
              `TXN-${e.id}`, v.title, v.sub, v.type, v.gross, v.adj, v.net, v.status]; })];
          const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
          a.download = 'ribhlife-earnings-ledger.csv'; a.click();
          URL.revokeObjectURL(a.href);
        };
        const rangeSelect = (cls: string) => (
          <label className={`relative flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white py-2 pl-3 pr-7 text-[12px] font-bold text-[#334155] ${cls}`}>
            <CalendarDays size={14} />
            <select value={ledgerRange} onChange={e => { setLedgerRange(e.target.value); setLedgerPage(1); }}
              aria-label="Date range" className="appearance-none bg-transparent font-bold outline-none">
              <option value="month">{rangeLabel}</option>
              <option value="30">Last 30 Days</option>
              <option value="90">Last 90 Days</option>
              <option value="all">All Time</option>
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-2" />
          </label>
        );
        const typeSelect = (cls: string) => (
          <label className={`relative flex items-center rounded-lg border border-[#e2e8f0] bg-white py-2 pl-3 pr-7 text-[12px] font-bold text-[#334155] ${cls}`}>
            <select value={ledgerType} onChange={e => { setLedgerType(e.target.value); setLedgerPage(1); }}
              aria-label="Transaction type" className="appearance-none bg-transparent font-bold outline-none">
              <option value="all">All Transactions</option>
              <option value="commission">Confirmed — তোলা যাবে</option>
              <option value="hold">Pending — hold-এ আছে</option>
              <option value="return">Reversed — ফেরত কাটা</option>
              <option value="payout">Paid — পাঠানো হয়েছে</option>
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-2" />
          </label>
        );
        return (
        <div key="ledger" className="rl-tab-in mx-auto w-full max-w-[1440px] min-h-[100dvh] bg-[#fbfdfc] lg:grid lg:min-h-screen lg:bg-[#f4f7f7] lg:grid-cols-[196px_minmax(0,1fr)]">
          {/* desktop sidebar (reference 16975) */}
          <aside className="hidden border-r border-[#0f2233] bg-[#0f2233] px-3 py-4 lg:block">
            <div className="flex items-center gap-2.5 px-1">
              {me?.profile?.avatar_url
                ? <img src={me.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                : <span className="grid h-10 w-10 place-items-center rounded-full bg-[#bfdbfe] text-[17px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-extrabold text-white">{me?.profile?.display_name || user?.full_name || 'Publisher'}</span>
                <span className="block text-[10.5px] font-semibold text-white/60">ID: {code || '—'}</span>
                {code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-emerald-400"><BadgeCheck size={12} /> Verified Publisher</span>}
              </span>
            </div>
            <nav className="mt-5 space-y-1" aria-label="Publisher panel">
              {[
                { label: 'Dashboard', icon: Home, go: () => setTab('dashboard') },
                { label: 'Product Catalog', icon: Package, go: () => setTab('products') },
                { label: 'My Campaigns', icon: Megaphone, go: () => openCampaign() },
                { label: 'Publisher Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Earnings Ledger', icon: FileText, go: () => setTab('ledger'), active: true },
                { label: 'Payout Requests', icon: Wallet, go: () => setTab('payout') },
                { label: 'Team Network', icon: Users, go: () => setTab('team') },
            { label: 'Brand Network', icon: Megaphone, go: () => setTab('network') },
                { label: 'Store Settings', icon: Settings, go: () => setTab('store') },
              ].map(m => (
                <button key={m.label} onClick={m.go}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12.5px] font-bold ${m.active ? 'bg-[#059669] text-white shadow' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
                  <m.icon size={16} /> {m.label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 px-3 pb-4 pt-3 sm:px-5 lg:px-6 lg:py-5">
            {/* mobile header (reference 16975) */}
            <div className="flex items-center gap-3 lg:hidden">
              <button onClick={() => setTab('dashboard')} aria-label="Back to dashboard" className="shrink-0 text-[#0f172a]"><ArrowLeft size={21} /></button>
              <h1 className="flex-1 text-center text-[16px] font-extrabold tracking-tight text-[#0f172a]">Earnings Ledger</h1>
              <button onClick={() => setLedgerFilterOpen(v => !v)} aria-label="Filter transactions" aria-expanded={ledgerFilterOpen} className="shrink-0 text-[#0f172a]"><SlidersHorizontal size={19} /></button>
            </div>
            {ledgerFilterOpen && (
              <div className="mt-3 space-y-2 lg:hidden">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                  <input value={ledgerQ} onChange={e => { setLedgerQ(e.target.value); setLedgerPage(1); }}
                    placeholder="Search by Order ID, Ref..." aria-label="Search transactions"
                    className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2.5 pl-9 pr-3 text-[13px] outline-none focus:border-[#059669]" />
                </div>
                <div className="flex gap-2">{rangeSelect('flex-1')}{typeSelect('flex-1')}</div>
              </div>
            )}
            {/* desktop top bar (reference 16975) */}
            <div className="hidden items-center gap-4 lg:flex">
              <p className="shrink-0 text-[12px] font-semibold text-[#64748b]">Publisher Panel <span className="mx-1">›</span> <b className="text-[#0f172a]">Commission & Earnings Ledger</b></p>
              <span className="relative ml-auto w-[280px]">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={ledgerQ} onChange={e => { setLedgerQ(e.target.value); setLedgerPage(1); }}
                  placeholder="Search" aria-label="Search transactions"
                  className="w-full rounded-full border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
              <Link to="/wishlist" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><span aria-hidden>♡</span> Wishlist</Link>
              <Link to="/cart" className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><ShoppingCart size={16} /> Cart</Link>
              <button onClick={() => setTab('payout')} className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#334155] hover:text-[#059669]"><Wallet size={16} /> Wallet</button>
              <button onClick={() => setTab('account')} className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#0f172a]">
                {me?.profile?.avatar_url
                  ? <img src={me.profile.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                  : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#bfdbfe] text-[14px] font-extrabold text-[#1e3a5f]">{firstName.slice(0, 1).toUpperCase()}</span>}
                {me?.profile?.display_name || user?.full_name || 'Publisher'} <ChevronDown size={14} />
              </button>
            </div>

            {!user && <p className="mt-6 rounded-2xl bg-white p-4 text-[13.5px] shadow"><Link className="font-bold text-[#0a7a6b]" to="/login?next=/reseller">Login করো</Link> — তারপর নিজের earnings ledger দেখবে।</p>}
            {user && !code && <div className="mt-6 rounded-2xl bg-white p-4 shadow">{joinBox}</div>}
            {code && me && (<>
            <div className="mt-4 hidden items-start justify-between gap-4 lg:flex">
              <div>
                <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Commission & Earnings Ledger</h2>
                <p className="mt-0.5 text-[12.5px] font-medium text-[#64748b]">Monitor your earned commissions, return adjustments, and payout history.</p>
              </div>
              <span className="relative w-[300px] shrink-0">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input value={ledgerQ} onChange={e => { setLedgerQ(e.target.value); setLedgerPage(1); }}
                  placeholder="Search by Order ID, Ref..." aria-label="Search transactions"
                  className="w-full rounded-lg border border-[#e2e8f0] bg-white py-2.5 pl-9 pr-3 text-[12.5px] outline-none focus:border-[#059669]" />
              </span>
            </div>

            {/* filter row (desktop, reference 16975) */}
            <div className="mt-3 hidden items-center gap-2 lg:flex">
              {rangeSelect('')}
              {typeSelect('')}
              <button onClick={exportCsv} disabled={!filtered.length}
                className="ml-auto flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2 text-[12px] font-extrabold text-[#334155] disabled:opacity-50">
                <Download size={14} /> Export CSV
              </button>
            </div>

            {/* mobile net balance (reference 16975) */}
            <div className="mt-3 rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)] lg:hidden">
              <p className="text-[14px] font-extrabold tracking-tight text-[#0f172a]">Net Balance: {money2(balance).replace('.00', '')}</p>
              <p className="mt-0.5 text-[11.5px] font-semibold text-[#64748b]">
                Gross: {money(grossEarned)} • Returns: {returnAdj ? '-' + money(returnAdj) : money(0)}
                {holdAmt > 0 ? ` • On hold: ${money(holdAmt)}` : ''}
              </p>
            </div>

            {/* টাকার ৪ অবস্থা — pending / confirmed / paid / reversed */}
            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {[
                ['Pending — অপেক্ষায়', money(pendingAmt), 'Order delivered হলে ৭ দিন hold, তারপর confirmed', 'bg-[#fef9c3] text-[#a16207]'],
                ['Confirmed — তোলা যাবে', money(payable), 'কমপক্ষে ৳500 হলে বিকাশ/Rocket payout', 'bg-[#dcfce7] text-[#15803d]'],
                ['Paid — পাঠানো হয়েছে', money(paidTotal), 'আগে payout হয়ে গেছে', 'bg-[#dbeafe] text-[#1d4ed8]'],
                ['Reversed — ফেরত কাটা', money(reversedTotal), 'Return হলে commission কেটে নেওয়া হয়, কারণসহ নিচে', 'bg-[#fee2e2] text-[#b91c1c]'],
              ].map(([t, v, d, pill]) => (
                <div key={t} className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-3 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                  <span className={`inline-block rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ${pill}`}>{t}</span>
                  <p className="mt-1.5 text-[17px] font-extrabold tracking-tight text-[#0f172a]">{v}</p>
                  <p className="mt-0.5 text-[11px] font-medium leading-relaxed text-[#64748b]">{d}</p>
                </div>
              ))}
            </div>

            {/* stat cards (desktop, reference 16975) */}
            <div className="mt-3 hidden grid-cols-3 gap-3 lg:grid">
              <div className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                <p className="text-[11.5px] font-bold text-[#64748b]">Gross Commission Earned</p>
                <p className="mt-1 text-[20px] font-extrabold tracking-tight text-[#0f172a]">{money2(grossEarned)}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#059669]">
                  {ledgerRange === 'month'
                    ? `This Month${grossPct !== null ? ` (${grossPct >= 0 ? '+' : ''}${grossPct.toFixed(1)}%)` : ''}`
                    : rangeLabel}
                </p>
              </div>
              <div className="rounded-xl border border-[#e2e8f0] bg-white px-4 py-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                <p className="text-[11.5px] font-bold text-[#64748b]">Return Adjustments</p>
                <p className="mt-1 text-[20px] font-extrabold tracking-tight text-[#dc2626]">{money2(returnAdj)}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#dc2626]">{returnedItems} returned item{returnedItems === 1 ? '' : 's'}</p>
              </div>
              <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                <p className="text-[11.5px] font-bold text-[#065f46]">Net Earnings Available</p>
                <p className="mt-1 text-[20px] font-extrabold tracking-tight text-[#059669]">{money2(payable)}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#059669]">
                  Credited to wallet{pendingAmt > 0 ? ` · Pending ${money(pendingAmt)}` : ''}
                </p>
              </div>
            </div>

            {/* desktop table (reference 16975) */}
            <div className="mt-3 hidden overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)] lg:block">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-[11px] font-extrabold text-[#475569]">
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-3 py-3">Transaction ID</th>
                    <th className="px-3 py-3">Source / Details</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3">Gross</th>
                    <th className="px-3 py-3">Adjustment</th>
                    <th className="px-3 py-3">Net Earned</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {pageRows.map((e: any) => {
                    const v = viewOf(e);
                    return (
                    <tr key={e.id} className="align-top hover:bg-[#f8fafc]">
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="block font-bold text-[#0f172a]">{fmtDay(e.created_at)}</span>
                        <span className="block text-[11px] font-semibold text-[#94a3b8]">{fmtTime(e.created_at)}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-bold text-[#334155]">#TXN-{String(e.id).padStart(6, '0')}</td>
                      <td className="max-w-[240px] px-3 py-3">
                        <span className="block truncate font-extrabold text-[#0f172a]">{v.title}</span>
                        <span className="block truncate text-[11px] font-semibold text-[#94a3b8]">{v.sub}</span>
                        {(v as any).reason && <span className="block text-[11px] font-medium leading-relaxed text-[#64748b]">{(v as any).reason}</span>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#334155]">{v.type}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-bold text-[#334155]">{money2(v.gross)}</td>
                      <td className={`whitespace-nowrap px-3 py-3 font-bold ${v.adj < 0 ? 'text-[#dc2626]' : 'text-[#334155]'}`}>{money2(v.adj)}</td>
                      <td className={`whitespace-nowrap px-3 py-3 font-extrabold ${v.net < 0 ? 'text-[#dc2626]' : 'text-[#059669]'}`}>{v.net < 0 ? '-' : '+'}{money2(v.net).replace('-', '')}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${v.pill}`}>{v.status}</span>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
              {!filtered.length && (
                <p className="py-10 text-center text-[13px] font-semibold text-[#64748b]">
                  {allEntries.length ? 'এই filter-এ transaction নেই।' : 'এখনো ledger entry নেই — order delivered হলে commission এখানে আসবে, ৭ দিন hold-এর পর credited হবে।'}
                </p>
              )}
            </div>

            {/* mobile cards (reference 16975) */}
            <div className="mt-2.5 space-y-2.5 lg:hidden">
              {pageRows.map((e: any) => {
                const v = viewOf(e);
                return (
                <article key={e.id} className="rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-[0_8px_24px_-20px_rgba(6,63,58,.45)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#94a3b8]">{fmtShort(e.created_at)}</p>
                      <p className="mt-0.5 truncate text-[13.5px] font-extrabold text-[#0f172a]">{v.title}</p>
                      <p className="truncate text-[11.5px] font-medium text-[#64748b]">{v.type}</p>
                      {(v as any).reason && <p className="mt-0.5 text-[11px] font-medium leading-relaxed text-[#64748b]">{(v as any).reason}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`inline-block rounded-md px-2 py-1 text-[11.5px] font-extrabold ${v.net < 0 ? 'bg-[#fef08a] text-[#713f12]' : 'bg-[#059669] text-white'}`}>
                        {signed(v.net)}
                      </span>
                      <span className={`mt-1.5 block rounded-md px-2 py-0.5 text-center text-[10.5px] font-extrabold ${v.pill}`}>{v.status}</span>
                    </div>
                  </div>
                </article>
                );
              })}
              {!filtered.length && (
                <div className="rounded-2xl border border-dashed border-[#cbd5e1] bg-white px-6 py-12 text-center">
                  <FileText className="mx-auto text-[#94a3b8]" size={36} />
                  <p className="mt-3 text-[15px] font-extrabold text-[#0f172a]">{allEntries.length ? 'এই filter-এ transaction নেই' : 'এখনো ledger entry নেই'}</p>
                  <p className="mt-1 text-[12.5px] text-[#64748b]">Order delivered হলে commission এখানে আসবে, ৭ দিন hold-এর পর credited হবে।</p>
                  <button onClick={() => setTab('products')} className="mt-4 rounded-lg bg-[#059669] px-5 py-2.5 text-[13px] font-extrabold text-white">Product Catalog</button>
                </div>
              )}
            </div>

            {/* pagination (reference 16975) */}
            {pageCount > 1 && (
              <div className="mt-4 flex items-center justify-center gap-1.5">
                <button onClick={() => setLedgerPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Previous page"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] disabled:opacity-40">
                  <ArrowLeft size={14} />
                </button>
                {Array.from({ length: pageCount }).map((_, i) => i + 1)
                  .filter(n => n === 1 || n === pageCount || Math.abs(n - page) <= 1)
                  .map((n, i, arr) => (
                    <React.Fragment key={n}>
                      {i > 0 && arr[i - 1] < n - 1 && <span className="px-1 text-[12px] font-bold text-[#94a3b8]">…</span>}
                      <button onClick={() => setLedgerPage(n)}
                        className={`h-8 min-w-8 rounded-lg px-2 text-[12.5px] font-extrabold ${n === page ? 'bg-[#059669] text-white shadow' : 'border border-[#e2e8f0] bg-white text-[#334155]'}`}>{n}</button>
                    </React.Fragment>
                  ))}
                <button onClick={() => setLedgerPage(Math.min(pageCount, page + 1))} disabled={page >= pageCount} aria-label="Next page"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] disabled:opacity-40">
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
            </>)}
          </main>

          {/* mobile bottom nav (reference 16975): Home / Catalog / Earn / Orders / Team / Profile */}
          <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_28px_-20px_rgba(6,63,58,.5)] lg:hidden" aria-label="Publisher menu">
            <div className="grid grid-cols-6">
              {[
                { label: 'Home', icon: Home, go: () => setTab('dashboard') },
                { label: 'Catalog', icon: LayoutGrid, go: () => setTab('products') },
                { label: 'Earn', icon: Wallet, go: () => setTab('ledger'), active: true },
                { label: 'Orders', icon: ShoppingCart, go: () => setTab('orders') },
                { label: 'Team', icon: Users, go: () => setTab('team') },
                { label: 'Profile', icon: User, go: () => setTab('account') },
              ].map(m => (
                <button key={m.label} onClick={() => { m.go(); window.scrollTo({ top: 0 }); }}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold ${m.active ? 'text-emerald-400' : 'text-white/60'}`}>
                  <span className={m.active ? 'rounded-full bg-white/15 px-3.5 py-0.5' : 'px-3.5 py-0.5'}><m.icon size={20} strokeWidth={m.active ? 2.4 : 1.8} /></span>
                  {m.label}
                </button>
              ))}
            </div>
          </nav>
        </div>
        );
      })()}

      {/* ---------- payouts & orders / publisher dashboard ---------- */}
      {/* Payout & Withdrawal (16976): bKash/Rocket only, real balance/history */}
      {tab === 'payout' && (() => {
        const payable = Number(me?.earnings?.payable || 0);
        const threshold = Math.max(500, Number(me?.profile?.payout_threshold || 500));
        const history: any[] = me?.payout_requests || [];
        const amt = Number(payAmt) || 0;
        const pill = (st: string) => st === 'approved' || st === 'paid' ? 'bg-[#dcfce7] text-[#15803d]'
          : st === 'rejected' ? 'bg-[#fee2e2] text-[#b91c1c]' : 'bg-[#fef9c3] text-[#a16207]';
        const label = (st: string) => st === 'paid' ? 'Completed' : st === 'approved' ? 'Approved — payment pending' : st === 'rejected' ? 'Rejected' : 'Pending';
        return panelShell('Payout Requests', 'Payout & Withdrawal Requests', 'Withdrawal', (
          <>
            <div className="mt-4 hidden lg:block">
              <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Payout & Withdrawal Requests</h2>
              <p className="text-[12.5px] font-medium text-[#64748b]">Request withdrawal of your available publisher earnings to your bKash or Rocket account.</p>
            </div>
            <div className="mt-3 grid gap-3 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_330px]">
              <div className="space-y-3">
                <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
                  <p className="text-[12px] font-bold text-[#334155]">Available Balance<span className="hidden lg:inline"> for Payout</span></p>
                  <p className="mt-1 text-[24px] font-extrabold leading-none text-[#059669]">{money2(payable)}</p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-[#64748b]">Minimum threshold: {money0(threshold)} · bKash / Rocket</p>
                </section>
                <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
                  <h3 className="hidden text-[14px] font-extrabold text-[#0f172a] lg:block">Withdrawal Request Form</h3>
                  <label className="mt-1 block text-[12px] font-bold text-[#334155] lg:mt-3">Enter Amount (৳)
                    <span className="relative mt-1.5 block">
                      <input inputMode="numeric" value={payAmt} onChange={e => setPayAmt(e.target.value.replace(/[^\d]/g, ''))}
                        placeholder={String(threshold)} aria-label="Withdrawal amount"
                        className="w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-[#059669]" />
                      <span className="absolute right-3 top-1/2 hidden -translate-y-1/2 text-[11px] font-semibold text-[#94a3b8] sm:block">Min {money0(threshold)}, Max {money0(payable)}</span>
                    </span>
                  </label>
                  <p className="mt-3.5 text-[12px] font-bold text-[#334155]">Payment Method</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {([['bkash', 'bKash (Personal)', '#e2136e'], ['rocket', 'Rocket (Personal)', '#8c3494']] as const).map(([k, lab, color]) => (
                      <button key={k} onClick={() => setPayMethod(k)} aria-pressed={payMethod === k}
                        className={`relative flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left ${payMethod === k ? 'border-[#059669] bg-[#ecfdf5]' : 'border-[#e2e8f0] bg-white'}`}>
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold text-white" style={{ background: color }}>{k === 'bkash' ? 'b' : 'R'}</span>
                        <span className="min-w-0 leading-tight">
                          <span className="block truncate text-[12.5px] font-extrabold text-[#0f172a]"><span className="lg:hidden">{k === 'bkash' ? 'bKash' : 'Rocket'}</span><span className="hidden lg:inline">{lab}</span></span>
                          <span className="hidden text-[10.5px] font-semibold text-[#64748b] lg:block">{maskNum(me?.profile?.bkash_number)}</span>
                        </span>
                        {payMethod === k && <span className="absolute right-2 top-2 grid h-4 w-4 place-items-center rounded-full bg-[#059669] text-white"><Check size={11} strokeWidth={3} /></span>}
                      </button>
                    ))}
                  </div>
                  <label className="mt-3.5 block text-[12px] font-bold text-[#334155]">Account Number
                    <input inputMode="tel" value={bkash} onChange={e => setBkash(e.target.value)}
                      placeholder={me?.profile?.bkash_number || '01XXXXXXXXX'} aria-label="Account number"
                      className="mt-1.5 w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-[#059669]" />
                  </label>
                  {!!bkash && bkash !== (me?.profile?.bkash_number || '') && (
                    <label className="mt-3.5 block text-[12px] font-bold text-[#334155]">বর্তমান password (নতুন payout number-এর জন্য)
                      <input type="password" value={payPw} autoComplete="current-password" onChange={e => setPayPw(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-[#059669]" />
                    </label>
                  )}
                  <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                    <p className="text-[12px] font-semibold text-[#64748b]">
                      <span className="block text-[13px] font-extrabold text-[#0f172a]">Estimated Payout: {money2(amt)}</span>
                      Fee: ৳0 · Net: {money0(amt)} · Admin approve করার পর পাঠানো হবে
                    </p>
                    <button onClick={requestPayout} disabled={!code}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-[13.5px] font-extrabold text-white disabled:opacity-50 lg:w-auto lg:py-2.5">
                      <Wallet size={15} /> Request Withdrawal
                    </button>
                  </div>
                  {!code && <p className="mt-2 text-[12px] font-bold text-[#065f56]">আগে publisher join করো, তারপর payout request করা যাবে।</p>}
                </section>
              </div>
              <aside className="hidden rounded-xl border border-[#e2e8f0] bg-white p-4 lg:block">
                <h3 className="text-[13.5px] font-extrabold text-[#0f172a]">Withdrawal Account Limits & Guidelines</h3>
                <p className="mt-3 text-[12px] font-bold text-[#334155]">Minimum Withdrawal:</p>
                <p className="text-[12px] font-medium text-[#64748b]">{money0(threshold)} (Available: {money0(payable)})</p>
                <p className="mt-3 text-[12px] font-bold text-[#334155]">Payout Channels supported:</p>
                <p className="text-[12px] font-medium text-[#64748b]">bKash, Rocket</p>
                <p className="mt-3 text-[12px] font-bold text-[#334155]">Verified Payout Account:</p>
                <p className="text-[12px] font-medium text-[#64748b]">{me?.profile?.display_name || user?.full_name || 'Publisher'} ({payMethod === 'bkash' ? 'bKash' : 'Rocket'}: {maskNum(bkash || me?.profile?.bkash_number)})</p>
                {me?.profile?.bkash_number && <p className="mt-1 flex items-center gap-1 text-[11.5px] font-bold text-[#059669]"><BadgeCheck size={13} /> Verified</p>}
                <p className="mt-3 text-[11.5px] leading-relaxed text-[#64748b]">Request পাঠালে admin যাচাই করে approve করবে, তারপর তোমার নম্বরে টাকা পাঠানো হবে। Commission শুধু delivered order-এর জন্য, return হলে বাদ যাবে।</p>
              </aside>
            </div>
            <section className="mt-3 rounded-xl border border-[#e2e8f0] bg-white p-4">
              <h3 className="text-[14px] font-extrabold text-[#0f172a]"><span className="lg:hidden">Recent Payouts</span><span className="hidden lg:inline">Payout History</span></h3>
              {history.length === 0
                ? <p className="py-8 text-center text-[12.5px] font-semibold text-[#64748b]">এখনো কোনো payout request নেই।</p>
                : <>
                  <div className="mt-2 divide-y divide-[#f1f5f9] lg:hidden">
                    {history.slice(0, 6).map((r: any) => (
                      <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                        <span className="leading-tight">
                          <span className="block text-[12.5px] font-extrabold text-[#0f172a]">{fmtDayT(r.created_at).split(',')[0]}</span>
                          <span className="block text-[11px] font-semibold text-[#64748b]">#PAY-{r.id} · {r.method === 'rocket' ? 'Rocket' : 'bKash'}</span>
                        </span>
                        <span className="text-right leading-tight">
                          <span className="block text-[13.5px] font-extrabold text-[#0f172a]">{money0(r.amount)}</span>
                          <span className={`text-[11px] font-bold ${r.status === 'rejected' ? 'text-[#b91c1c]' : r.status === 'pending' ? 'text-[#a16207]' : 'text-[#059669]'}`}>{label(r.status)}{r.status !== 'pending' && r.status !== 'rejected' ? ' ✓' : ''}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[760px] text-left">
                      <thead><tr className="border-b border-[#e2e8f0] text-[11px] font-bold text-[#64748b]">
                        {['Request Date & Time', 'Payout ID', 'Method', 'Account Number', 'Requested Amount', 'Processing Fee', 'Amount', 'Status'].map(h =>
                          <th key={h} className="px-2 py-2.5">{h}</th>)}
                      </tr></thead>
                      <tbody>
                        {history.map((r: any) => (
                          <tr key={r.id} className="border-b border-[#f1f5f9] text-[12.5px] last:border-0">
                            <td className="whitespace-nowrap px-2 py-3 font-semibold text-[#334155]">{fmtDayT(r.created_at)}</td>
                            <td className="px-2 py-3 font-bold text-[#0f172a]">#PAY-{r.id}</td>
                            <td className="px-2 py-3 font-semibold text-[#334155]">{r.method === 'rocket' ? 'Rocket' : 'bKash'} (MFS)</td>
                            <td className="whitespace-nowrap px-2 py-3 font-semibold text-[#334155]">{maskNum(r.number)}</td>
                            <td className="px-2 py-3 font-bold text-[#0f172a]">{money2(r.amount)}</td>
                            <td className="px-2 py-3 font-semibold text-[#64748b]">৳0.00</td>
                            <td className="px-2 py-3 font-bold text-[#0f172a]">{money2(r.amount)}</td>
                            <td className="px-2 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${pill(r.status)}`}>{label(r.status)}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>}
            </section>
          </>
        ), <button onClick={() => setTab('ledger')} aria-label="Payout history" className="text-[#0f172a]"><Clock3 size={20} /></button>);
      })()}

      {/* Team Network (16977): tier / team sales / override are three
          separate cards exactly as reference, all real data. */}
      {tab === 'team' && (() => {
        const inviteLink = team?.referral?.invite_link || (user?.referral_code ? `${window.location.origin}/register?ref=${user.referral_code}&next=${encodeURIComponent('/reseller-portal')}` : '');
        const joined30 = refDates.filter(d => inWin(d, winNow - 30 * dayMs, winNow + dayMs)).length;
        const members: any[] = team?.members || [];
        const activeMembers = members.filter(m => m.status === 'active').length;
        const tier = team?.tier || 'Bronze';
        const rate = team?.rate ?? 3;
        const teamSales = Number(team?.team_sales || 0);
        const nextAt = team?.next_at ? Number(team.next_at) : null;
        const tierPct = nextAt ? Math.min(100, Math.round(teamSales / nextAt * 100)) : 100;
        const overrideTotal = (team?.override?.confirmed || 0) + (team?.override?.pending || 0);
        const fmtD = (s: any) => {
          const d = new Date(String(s || '').replace(' ', 'T') + (String(s || '').includes('Z') ? '' : 'Z'));
          return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
        };
        const lastActive = (s: any) => {
          const t = new Date(String(s || '').replace(' ', 'T') + (String(s || '').includes('Z') ? '' : 'Z')).getTime();
          if (isNaN(t)) return '—';
          const days = Math.floor((Date.now() - t) / dayMs);
          return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : fmtD(s);
        };
        const tierPillCls = (t: string) => t === 'Gold' ? 'bg-[#fef9c3] text-[#a16207]'
          : t === 'Silver' ? 'bg-[#f1f5f9] text-[#475569]' : 'bg-[#ffedd5] text-[#c2410c]';
        const pageSize = 10;
        const pageCount = Math.max(1, Math.ceil(members.length / pageSize));
        const page = Math.min(teamPage, pageCount);
        const pageMembers = members.slice((page - 1) * pageSize, page * pageSize);
        const inviteCard = (
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
            <h3 className="flex items-center gap-2 text-[13.5px] font-extrabold text-[#0f172a]"><Users size={15} className="text-[#059669]" />
              <span className="lg:hidden">Invite Sub-Publisher</span><span className="hidden lg:inline">Invite New Sub-Publisher</span></h3>
            <div className="mt-2.5 flex gap-2">
              <input readOnly value={inviteLink.replace(/^https?:\/\//, '')} aria-label="Invite link"
                className="min-w-0 flex-1 truncate rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-[12px] font-bold text-[#334155] outline-none" />
              <button onClick={() => inviteLink && copy(inviteLink)}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[12.5px] font-extrabold text-[#0f172a] hover:border-[#059669]">
                <span className="lg:hidden">Copy</span><span className="hidden lg:inline">Copy Link</span> <Copy size={13} />
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button onClick={() => inviteLink && window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteLink)}`, '_blank', 'noopener,width=640,height=560')}
                className="flex items-center gap-1.5 rounded-full bg-[#1877f2] px-3.5 py-2 text-[11.5px] font-extrabold text-white">
                <Facebook size={13} /> Facebook-এ share
              </button>
              <button onClick={() => inviteLink && window.open(`https://wa.me/?text=${encodeURIComponent('RibhLife-এ publisher হয়ে আয় করো — আমার invite link: ' + inviteLink)}`, '_blank', 'noopener,width=640,height=560')}
                className="flex items-center gap-1.5 rounded-full bg-[#25d366] px-3.5 py-2 text-[11.5px] font-extrabold text-white">
                <MessageCircle size={13} /> WhatsApp-এ share
              </button>
            </div>
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#64748b]">
              নিজের creator / পরিচিত publisher-কে এই link দাও। এই link দিয়ে register করলেই সে <b>স্থায়ীভাবে তোমার team-এ</b> থাকবে — পরে বদলানো যায় না।
              সে <b>প্রথম payout</b> পেলেই তুমি একবার <b>৳100 referral bonus</b> পাবে। নিজেকে নিজে referral করা যাবে না।
              Team member-এর commission-এর উপর override পাবে (Bronze 3% · Silver 5% · Gold 7%) — তাদের commission কমবে না।
              {team?.referral && <><br />Referral bonus: পেয়েছো ৳{team.referral.earned || 0} ({team.referral.paid || 0} জন) · অপেক্ষায় {team.referral.pending || 0} জন।</>}
            </p>
            <div className="mt-3 border-t border-[#e2e8f0] pt-3">
              <h4 className="text-[12.5px] font-extrabold text-[#0f172a]">Invite a Shop — ৳500 bonus</h4>
              <div className="mt-2 flex gap-2">
                <input readOnly value={(team?.shop_referral?.invite_link || '').replace(/^https?:\/\//, '')} aria-label="Shop invite link"
                  className="min-w-0 flex-1 truncate rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2.5 text-[12px] font-bold text-[#334155] outline-none" />
                <button onClick={() => team?.shop_referral?.invite_link && copy(team.shop_referral.invite_link)}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2.5 text-[12.5px] font-extrabold text-[#0f172a] hover:border-[#059669]">
                  Copy <Copy size={13} />
                </button>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[#64748b]">
                এই link দিয়ে নতুন shop এলে <b>join free, কোনো fee নেই</b>। সেই shop <b>১০টা order delivery</b> করলেই তুমি একবার <b>৳500 bonus</b> পাবে। নিজের shop নিজে referral করা যাবে না।
                {team?.shop_referral && <><br />Shop bonus: পেয়েছো ৳{team.shop_referral.earned || 0} ({team.shop_referral.paid || 0}টা shop) · অপেক্ষায় {team.shop_referral.pending || 0}টা।</>}
              </p>
              {(team?.shop_referral?.shops || []).map((sh: any, i: number) => (
                <div key={i} className="mt-2">
                  <div className="flex justify-between text-[11.5px] font-bold text-[#334155]">
                    <span>{sh.shop_name}</span>
                    <span>{sh.status === 'paid' ? 'Paid ৳500' : `${sh.delivered} / ${sh.delivered_needed} delivery`}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#e2e8f0]">
                    <div className="h-full rounded-full bg-[#059669]" style={{ width: `${Math.min(100, (sh.delivered / sh.delivered_needed) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
        return panelShell('Team Network', 'Team & Sub-Publisher Network', 'Team Network', (
          <>
            <div className="mt-4 hidden items-start justify-between gap-4 lg:flex">
              <div>
                <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Publisher Team Network</h2>
                <p className="max-w-[420px] text-[12.5px] font-medium text-[#64748b]">Manage your sub-publisher team, track network sales volume, monitor override commissions, and invite new members.</p>
              </div>
              <div className="w-[360px] shrink-0">{inviteCard}</div>
            </div>
            {/* three cards exactly as reference: tier / team sales / override */}
            <div className="mt-3 grid grid-cols-2 gap-3 lg:mt-4 lg:grid-cols-3">
              <section className="col-span-2 rounded-xl border border-[#e2e8f0] bg-white p-4 lg:col-span-1">
                <p className="hidden lg:block">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#059669] px-2.5 py-1 text-[11.5px] font-extrabold text-white">
                    <Star size={12} className="fill-white" /> Current Tier: {tier} Publisher
                  </span>
                </p>
                <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#0f172a] lg:hidden">
                  <Star size={15} className="fill-[#94a3b8] text-[#94a3b8]" /> {tier} Publisher
                  <span className="ml-auto flex items-center gap-1 text-[#059669]"><Star size={13} className="fill-[#059669]" /> {tierPct}%</span>
                </p>
                <p className="mt-2.5 hidden items-baseline justify-between gap-2 text-[12px] font-bold text-[#334155] lg:flex">
                  <span>{nextAt ? `${money0(teamSales)} / ${money0(nextAt)} to ${team.next_tier} Publisher` : `${money0(teamSales)} team sales`}</span>
                  <span className="text-[#059669]">{tierPct}%</span>
                </p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e2e8f0] lg:mt-1.5">
                  <div className="h-full rounded-full bg-[#059669]" style={{ width: `${tierPct}%` }} />
                </div>
                <p className="mt-1.5 flex items-baseline justify-between gap-2 text-[11.5px] font-bold text-[#64748b] lg:hidden">
                  <span>{nextAt ? `${money0(teamSales)} / ${money0(nextAt)}` : money0(teamSales)}</span>
                  <span>{team?.next_tier || tier}</span>
                </p>
                <div className="mt-2.5 hidden items-center justify-between text-[11px] font-bold text-[#64748b] lg:flex">
                  {['Bronze', 'Silver', 'Gold'].map((t, i) => (
                    <span key={t} className="flex items-center gap-1.5">
                      {i > 0 && <ChevronRight size={12} className="text-[#cbd5e1]" />}
                      <Star size={12} className={t === tier ? 'fill-[#f59e0b] text-[#f59e0b]' : 'text-[#cbd5e1]'} />
                      {t}{t === tier ? ' (Active)' : t === team?.next_tier ? ' (Next)' : ''}
                    </span>
                  ))}
                </div>
              </section>
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#334155]">
                  <TrendingUp size={14} className="hidden text-[#059669] lg:block" />
                  <span className="lg:hidden">Team Sales</span><span className="hidden lg:inline">Team Sales Volume</span>
                </p>
                <p className="mt-1.5 text-[20px] font-extrabold leading-none tracking-tight text-[#0f172a] lg:text-[24px]">{money0(teamSales)}</p>
                <p className="mt-1.5 hidden text-[11px] font-semibold text-[#64748b] lg:block">{activeMembers} Active Sub-Publishers · Joined (30d) {joined30}</p>
              </section>
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-[#334155]">
                  <Wallet size={14} className="hidden text-[#059669] lg:block" />
                  <span className="lg:hidden">Override ({rate}%)</span><span className="hidden lg:inline">Override Commissions Earned</span>
                </p>
                <p className="mt-1.5 text-[20px] font-extrabold leading-none tracking-tight text-[#0f172a] lg:text-[24px]">{money0(overrideTotal)}</p>
                <p className="mt-1.5 hidden text-[11px] font-semibold text-[#64748b] lg:block">{rate}% {tier} tier override · Confirmed {money0(team?.override?.confirmed || 0)} · Pending {money0(team?.override?.pending || 0)}</p>
              </section>
            </div>
            <div className="mt-3 lg:hidden">{inviteCard}</div>
            <section className="mt-3 rounded-xl border border-[#e2e8f0] bg-white p-4">
              <h3 className="hidden text-[14px] font-extrabold text-[#0f172a] lg:block">Sub-Publisher Performance</h3>
              <div className="mt-3 hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[720px] text-left">
                  <thead><tr className="border-b border-[#e2e8f0] text-[11px] font-bold text-[#64748b]">
                    {['Sub-Publisher Name & ID', 'Join Date', 'Tier', 'Active Orders', 'Sales Volume', `Your Override (${rate}%)`, 'Last Active', 'Status'].map(h =>
                      <th key={h} className="px-2 py-2.5">{h}</th>)}
                  </tr></thead>
                  <tbody>{pageMembers.length ? pageMembers.map((m: any) => (
                    <tr key={m.id} className="border-b border-[#f1f5f9] text-[12.5px]">
                      <td className="px-2 py-2.5"><b className="text-[#0f172a]">{m.name}</b><span className="block text-[11px] font-semibold text-[#94a3b8]">ID: {m.code}</span></td>
                      <td className="px-2 py-2.5 font-semibold text-[#334155]">{fmtD(m.joined_at)}</td>
                      <td className="px-2 py-2.5"><span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${tierPillCls(m.tier)}`}>{m.tier}</span></td>
                      <td className="px-2 py-2.5 font-semibold text-[#334155]">{m.orders} Orders</td>
                      <td className="px-2 py-2.5 font-semibold text-[#334155]">{money0(m.sales)}</td>
                      <td className="px-2 py-2.5 font-extrabold text-[#059669]">+{money2(m.override_earned)}</td>
                      <td className="px-2 py-2.5 font-semibold text-[#334155]">{lastActive(m.last_active)}</td>
                      <td className="px-2 py-2.5"><span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${m.status === 'active' ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-red-100 text-red-700'}`}>{m.status === 'active' ? 'Active' : 'Suspended'}</span></td>
                    </tr>)) : (
                    <tr><td colSpan={8} className="px-2 py-10 text-center text-[12.5px] font-semibold text-[#64748b]">
                      এখনো কোনো publisher তোমার invite link দিয়ে join করেনি। উপরের link share করো।
                    </td></tr>)}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 lg:hidden">
                {pageMembers.length ? pageMembers.map((m: any) => (
                  <div key={m.id} className="rounded-lg border border-[#f1f5f9] p-3">
                    <p className="flex items-center justify-between gap-2">
                      <b className="min-w-0 truncate text-[13px] text-[#0f172a]">{m.name}</b>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ${m.status === 'active' ? 'bg-[#dcfce7] text-[#15803d]' : 'bg-red-100 text-red-700'}`}>{m.status === 'active' ? 'Active' : 'Suspended'}</span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-semibold text-[#64748b]">{m.code} · {m.tier} · {m.orders} Orders</p>
                    <p className="mt-1 flex justify-between text-[12px] font-bold text-[#334155]">
                      <span>Sales: {money0(m.sales)}</span>
                      <span className="text-[#059669]">Override: +{money0(m.override_earned)}</span>
                    </p>
                  </div>)) : (
                  <p className="py-6 text-center text-[12.5px] font-semibold text-[#64748b]">এখনো কোনো publisher তোমার invite link দিয়ে join করেনি। উপরের link share করো।</p>)}
              </div>
              {pageCount > 1 && (
                <div className="mt-4 flex items-center justify-center gap-1.5">
                  <button onClick={() => setTeamPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Previous page"
                    className="grid h-8 w-8 place-items-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] disabled:opacity-40">
                    <ArrowLeft size={14} />
                  </button>
                  {Array.from({ length: pageCount }).map((_, i) => i + 1)
                    .filter(n => n === 1 || n === pageCount || Math.abs(n - page) <= 1)
                    .map((n, i, arr) => (
                      <React.Fragment key={n}>
                        {i > 0 && arr[i - 1] < n - 1 && <span className="px-1 text-[12px] font-bold text-[#94a3b8]">…</span>}
                        <button onClick={() => setTeamPage(n)}
                          className={`h-8 min-w-8 rounded-lg px-2 text-[12.5px] font-extrabold ${n === page ? 'bg-[#059669] text-white shadow' : 'border border-[#e2e8f0] bg-white text-[#334155]'}`}>{n}</button>
                      </React.Fragment>
                    ))}
                  <button onClick={() => setTeamPage(Math.min(pageCount, page + 1))} disabled={page >= pageCount} aria-label="Next page"
                    className="grid h-8 w-8 place-items-center rounded-lg border border-[#e2e8f0] bg-white text-[#334155] disabled:opacity-40">
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </section>
          </>
        ), <button onClick={() => inviteLink && copy(inviteLink)} aria-label="Share invite link" className="text-[#0f172a]"><Share2 size={19} /></button>, 'Team');
      })()}

      {/* Storefront Settings (16978): name/bio real account save; margin estimate only */}
      {tab === 'store' && (() => {
        const f = storeForm || { name: '', slug: '', bio: '', margin: 0, whatsapp_on: true, whatsapp_number: '', badge_on: true };
        const setF = (patch: any) => { setStoreForm({ ...f, ...patch }); setStoreSaved(false); };
        const storeUrl = f.slug ? `ribhlife.com/store/${f.slug}` : 'ribhlife.com/store/your-name';
        const saveStore = async () => {
          try {
            const r = await api.put('/api/reseller/storefront', {
              store_name: f.name, store_slug: f.slug, bio: f.bio,
              default_markup: f.margin, store_whatsapp: f.whatsapp_number,
              store_whatsapp_on: f.whatsapp_on, store_badge_on: f.badge_on });
            setStoreForm({ ...f, slug: r.profile?.store_slug || f.slug });
            setStoreSaved(true); loadMe(); toast.push('Storefront save হয়েছে — link এখন live');
          } catch (e: any) { toast.push(e.message || 'Save হয়নি', 'error'); }
        };
        const banner = me?.profile?.cover_url
          ? <img src={me.profile.cover_url} alt="" className="h-full w-full object-cover" />
          : <span className="flex h-full w-full items-center justify-center gap-3 bg-gradient-to-r from-[#d1fae5] via-[#ecfdf5] to-[#fef3c7] text-[#059669]">
              <ShoppingBag size={30} /><Shirt size={30} /><Package size={30} /><Flower2 size={30} />
            </span>;
        const preview = (
          <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
            <h3 className="hidden text-[13.5px] font-extrabold text-[#0f172a] lg:block">Live Storefront Preview (Desktop & Web)</h3>
            <div className="overflow-hidden rounded-xl border border-[#e2e8f0] lg:mt-3">
              <p className="flex items-center gap-1.5 border-b border-[#f1f5f9] bg-[#f8fafc] px-3 py-2 text-[11px] font-bold text-[#64748b]">
                <span className="flex gap-1"><i className="h-2 w-2 rounded-full bg-[#fca5a5]" /><i className="h-2 w-2 rounded-full bg-[#fcd34d]" /><i className="h-2 w-2 rounded-full bg-[#6ee7b7]" /></span>
                <span className="truncate">{storeUrl}</span>
              </p>
              <div className="relative h-[92px]">{banner}</div>
              <div className="px-3.5 pb-3.5">
                <div className="relative -mt-7 flex items-end gap-2.5">
                  {me?.profile?.avatar_url
                    ? <img src={me.profile.avatar_url} alt="" className="h-14 w-14 rounded-full border-2 border-white object-cover shadow" />
                    : <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-white bg-[#065f57] text-[22px] font-extrabold text-white shadow">{(f.name || 'R').slice(0, 1).toUpperCase()}</span>}
                  <span className="min-w-0 rounded-md bg-white/85 px-1.5 py-0.5 leading-tight">
                    <span className="block truncate text-[15px] font-extrabold text-[#0f172a]">{f.name || 'Your Store'}</span>
                    {f.badge_on && code && <span className="flex items-center gap-0.5 text-[10.5px] font-bold text-[#059669]"><BadgeCheck size={12} /> Verified RibhLife Publisher</span>}
                  </span>
                </div>
                {f.bio && <p className="mt-2 text-[11.5px] leading-relaxed text-[#64748b]">{f.bio}</p>}
                <div className="mt-2.5 flex gap-2">
                  {f.whatsapp_on && f.whatsapp_number && (
                    <a href={`https://wa.me/88${String(f.whatsapp_number).replace(/\D/g, '').replace(/^88/, '')}`} target="_blank" rel="noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3 py-2 text-[12px] font-extrabold text-white">
                      <MessageCircle size={14} /> Message on WhatsApp
                    </a>)}
                  <button onClick={() => f.slug ? copy(`${window.location.origin}/store/${f.slug}`) : toast.push('আগে store link বসিয়ে save করো', 'error')}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#e2e8f0] px-3 py-2 text-[12px] font-extrabold text-[#334155]">
                    <Share2 size={14} /> Share Store
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {products.slice(0, 2).map((p: any) => (
                    <div key={p.id} className="min-w-0 rounded-lg border border-[#f1f5f9] p-2">
                      {p.images?.[0]
                        ? <img src={p.images[0]} alt="" className="aspect-[4/3] w-full rounded-md bg-white object-contain" />
                        : <span className="grid aspect-[4/3] w-full place-items-center rounded-md bg-[#f1f5f9] text-[#94a3b8]"><Package size={26} /></span>}
                      <p className="mt-1.5 line-clamp-2 min-h-[28px] text-[11.5px] font-bold leading-tight text-[#0f172a]">{p.name_bn || p.name_en}</p>
                      <p className="text-[12px] font-extrabold text-[#0f172a]">{money0(Number(p.price || 0) + Number(f.margin || 0))}</p>
                      <div className="mt-1.5 flex gap-1.5">
                        <span className="flex-1 rounded-md border border-[#e2e8f0] py-1.5 text-center text-[10.5px] font-extrabold text-[#334155]">Add to Cart</span>
                        <Link to={code ? `/r/${code}/${p.slug}${f.margin > 0 ? `?markup=${f.margin}` : ''}` : `/product/${p.slug}`} className="flex-1 rounded-md bg-[#059669] py-1.5 text-center text-[10.5px] font-extrabold text-white">Buy Now</Link>
                      </div>
                    </div>
                  ))}
                  {products.length === 0 && <p className="col-span-2 py-6 text-center text-[12px] font-semibold text-[#64748b]">Product load হচ্ছে…</p>}
                </div>
              </div>
            </div>
          </section>
        );
        const toggle = (on: boolean, flip: () => void, lab: string) => (
          <button onClick={flip} role="switch" aria-checked={on} aria-label={lab}
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-[#059669]' : 'bg-[#cbd5e1]'}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        );
        return panelShell('Store Settings', 'Storefront Settings', 'Storefront Settings', (
          <>
            <div className="mt-4 hidden lg:block">
              <h2 className="text-[20px] font-extrabold tracking-tight text-[#0f172a]">Storefront Settings & Branding</h2>
              <p className="text-[12.5px] font-medium text-[#64748b]">Customize your personalized publisher store banner, name, custom link, profit margin rules, and contact preferences.</p>
            </div>
            <div className="mt-3 grid items-start gap-3 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_400px]">
              <section className="rounded-xl border border-[#e2e8f0] bg-white p-4">
                <h3 className="hidden text-[13.5px] font-extrabold text-[#0f172a] lg:block">Shop Banner & Branding</h3>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px] lg:mt-3">
                  <div>
                    <p className="text-[12px] font-bold text-[#334155]"><span className="lg:hidden">Store Banner</span><span className="hidden lg:inline">Store Cover Banner</span></p>
                    <div className="relative mt-1.5 h-[86px] overflow-hidden rounded-lg border border-dashed border-[#cbd5e1]">{banner}
                      <button onClick={() => coverInput.current?.click()} className="absolute bottom-2 right-2 rounded-md border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#334155] lg:hidden">Change</button>
                    </div>
                    <p className="mt-1.5 hidden items-center justify-between gap-2 lg:flex">
                      <span className="text-[10.5px] font-semibold text-[#94a3b8]">1440 × 360</span>
                      <button onClick={() => coverInput.current?.click()} className="rounded-md border border-[#e2e8f0] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#334155]">Replace Banner</button>
                    </p>
                    <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={e => uploadProfileImage('cover', e.target.files?.[0])} />
                    <input ref={avatarInput} type="file" accept="image/*" className="hidden" onChange={e => uploadProfileImage('avatar', e.target.files?.[0])} />
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-[12px] font-bold text-[#334155]">Store Logo / Avatar</p>
                    <div className="mt-1.5 flex h-[86px] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#cbd5e1] lg:h-[112px]">
                      {me?.profile?.avatar_url
                        ? <img src={me.profile.avatar_url} alt="" className="h-12 w-12 rounded-full object-cover" />
                        : <span className="grid h-12 w-12 place-items-center rounded-full bg-[#065f57] text-[19px] font-extrabold text-white">{(f.name || 'R').slice(0, 1).toUpperCase()}</span>}
                      <button onClick={() => avatarInput.current?.click()} className="text-[11px] font-extrabold text-[#334155] hover:text-[#059669]">Change Logo</button>
                    </div>
                  </div>
                </div>
                <h3 className="mt-4 hidden text-[13.5px] font-extrabold text-[#0f172a] lg:block">Store Identity</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block text-[12px] font-bold text-[#334155]">Store Name
                    <input value={f.name} onChange={e => setF({ name: e.target.value })} aria-label="Store name"
                      className="mt-1.5 w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13px] font-bold outline-none focus:border-[#059669]" />
                  </label>
                  <label className="block text-[12px] font-bold text-[#334155]"><span className="lg:hidden">Store URL</span><span className="hidden lg:inline">Store Slug / Custom URL</span>
                    <span className="mt-1.5 flex items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12px] font-bold text-[#334155] focus-within:border-[#059669]">
                      <span className="shrink-0 text-[#94a3b8]">ribhlife.com/store/</span>
                      <input value={f.slug} aria-label="Store link name" placeholder="your-name"
                        onChange={e => setF({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                        className="min-w-0 flex-1 bg-transparent font-extrabold text-[#0f172a] outline-none" />
                      {slugAvail?.ok && <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-extrabold text-[#059669]"><Check size={12} strokeWidth={3} /> Available</span>}
                      {slugAvail && !slugAvail.ok && <span className="shrink-0 text-[11px] font-extrabold text-red-600">Taken</span>}
                    </span>
                    {slugAvail && !slugAvail.ok && slugAvail.reason && <span className="mt-1 block text-[10.5px] font-semibold text-red-600">{slugAvail.reason}</span>}
                  </label>
                </div>
                <input value={f.bio} onChange={e => setF({ bio: e.target.value })} aria-label="Store description"
                  placeholder="Premium clothing, accessories, and lifestyle essentials with fast nationwide delivery."
                  className="mt-3 hidden w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[12.5px] font-semibold outline-none focus:border-[#059669] sm:block" />
                <h3 className="mt-4 flex items-baseline justify-between text-[13.5px] font-extrabold text-[#0f172a]">
                  <span><span className="lg:hidden">Default Profit Margin</span><span className="hidden lg:inline">Default Pricing & Margin Rule</span></span>
                  <span className="text-[13px] text-[#059669] lg:hidden">+{money0(f.margin)}</span>
                </h3>
                <div className="mt-2 flex items-center gap-3">
                  <span className="hidden shrink-0 text-[12px] font-semibold text-[#64748b] lg:block">Default Product Profit Margin</span>
                  <input type="range" min={0} max={600} step={10} value={f.margin} aria-label="Default markup"
                    onChange={e => setF({ margin: Number(e.target.value) })} className="min-w-0 flex-1 accent-[#059669]" />
                  <span className="hidden shrink-0 text-[13px] font-extrabold text-[#059669] lg:block">+{money0(f.margin)}</span>
                </div>
                <p className="mt-1 flex justify-between gap-2 text-[10.5px] font-semibold text-[#94a3b8]">
                  <span className="lg:hidden">+৳0</span>
                  <span className="hidden lg:inline">Current Default: +{money0(f.margin)} per item (store-এর সব দামে যোগ থাকবে)</span>
                  <span>+৳600</span>
                </p>
                <h3 className="mt-4 hidden text-[13.5px] font-extrabold text-[#0f172a] lg:block">Contact & Inquiry Preferences</h3>
                <div className="mt-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="leading-tight">
                      <span className="block text-[12.5px] font-extrabold text-[#0f172a]"><span className="lg:hidden">WhatsApp Button</span><span className="hidden lg:inline">Enable WhatsApp Inquiry Button</span></span>
                      <span className="hidden text-[11px] font-semibold text-[#64748b] lg:block">Customer phone number: {maskNum(f.whatsapp_number)}</span>
                    </span>
                    {toggle(f.whatsapp_on, () => setF({ whatsapp_on: !f.whatsapp_on }), 'Enable WhatsApp inquiry button')}
                  </div>
                  {f.whatsapp_on && (
                    <label className="block text-[12px] font-bold text-[#334155]">WhatsApp Number
                      <input inputMode="tel" value={f.whatsapp_number} onChange={e => setF({ whatsapp_number: e.target.value })}
                        placeholder="01XXXXXXXXX" aria-label="WhatsApp number"
                        className="mt-1.5 w-full rounded-lg border border-[#e2e8f0] px-3 py-2.5 text-[13px] font-bold outline-none focus:border-[#059669]" />
                    </label>)}
                  <div className="hidden items-center justify-between gap-3 lg:flex">
                    <span className="text-[12.5px] font-extrabold text-[#0f172a]">Show Publisher Badge on Storefront</span>
                    {toggle(f.badge_on, () => setF({ badge_on: !f.badge_on }), 'Show publisher badge')}
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <button onClick={saveStore} disabled={!code}
                    className="flex-1 rounded-lg bg-[#059669] px-5 py-3 text-[13.5px] font-extrabold text-white disabled:opacity-50 lg:flex-none lg:py-2.5">
                    <span className="lg:hidden">Save Storefront</span><span className="hidden lg:inline">Save Storefront Changes</span>
                  </button>
                  <button onClick={() => { setStoreForm(null); setStoreSaved(false); }}
                    className="hidden rounded-lg border border-[#e2e8f0] px-5 py-2.5 text-[13px] font-extrabold text-[#334155] lg:block">Discard Changes</button>
                </div>
                {!code && <p className="mt-2 text-[12px] font-bold text-[#065f56]">আগে publisher join করো, তারপর storefront সাজানো যাবে।</p>}
              </section>
              <div className="hidden lg:block">{preview}</div>
            </div>
          </>
        ), storeSaved
          ? <span className="text-[12.5px] font-extrabold text-[#059669]">Saved</span>
          : <span className="text-[12.5px] font-bold text-[#94a3b8]">Unsaved</span>, 'Profile');
      })()}


      {/* ---------- Profile & Settings (reference 16956) ----------
          Clean avatar centre, name, ID, verified, Personal/Address/
          Security/Alerts tabs. Real fields only — no DOB/gender.
          Cover/avatar/bio/location/payout all live in these tabs. */}
      {tab === 'account' && panelShell('', 'Profile & Settings', 'Profile & Settings', (
        <div className="mx-auto w-full min-w-0 max-w-[560px] pt-3">
          {joinBox}
          {!user && <p className="py-6 text-[13.5px]"><Link className="font-bold" style={{ color: ORANGE }} to="/login?next=/reseller">Login করো</Link> — তারপর তোমার profile দেখবে।</p>}
          {user && !code && <p className="py-6 text-[13.5px] text-[#52666a]">আগে publisher join করো — উপরে bKash number দাও।</p>}
          {code && me && acct && (
            <>
              <input ref={avatarInput} type="file" accept="image/*" className="hidden"
                onChange={e => uploadProfileImage('avatar', e.target.files?.[0])} />
              <input ref={coverInput} type="file" accept="image/*" className="hidden"
                onChange={e => uploadProfileImage('cover', e.target.files?.[0])} />
              <div className="rounded-2xl border border-[#d9e3df] bg-white px-5 pb-5 pt-6 shadow-[0_12px_30px_-26px_rgba(33,17,51,.5)]">
                <div className="relative mx-auto w-fit">
                  {me.profile?.avatar_url
                    ? <img src={me.profile.avatar_url} alt="Profile" className="h-[88px] w-[88px] rounded-full object-cover" />
                    : <span className="grid h-[88px] w-[88px] place-items-center rounded-full bg-gradient-to-br from-[#0b3436] to-[#087f72] text-[32px] font-extrabold text-white">
                        {(me.profile?.display_name || user?.full_name || 'R').slice(0, 1)}
                      </span>}
                  <button onClick={() => avatarInput.current?.click()} disabled={uploading === 'avatar'}
                    aria-label="Profile ছবি বদলাও"
                    className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full bg-[#087f72] text-white ring-2 ring-white disabled:opacity-60">
                    <Camera size={13} />
                  </button>
                </div>
                <h2 className="mt-3 text-center text-[19px] font-extrabold leading-tight text-[#0b3436]">
                  {me.profile?.display_name || user?.full_name}
                </h2>
                <p className="mt-0.5 text-center text-[12.5px] font-semibold text-[#52666a]">{code}</p>
                {me.profile?.status === 'active' && (
                  <p className="mt-2 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      <BadgeCheck size={12} /> Verified Account
                    </span>
                  </p>
                )}
                <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#eef4f3] p-1" role="tablist" aria-label="Profile sections">
                  {([['personal', 'Personal'], ['address', 'Address'], ['security', 'Security'], ['alerts', 'Alerts']] as const).map(([k, label]) => (
                    <button key={k} role="tab" aria-selected={profileTab === k} onClick={() => setProfileTab(k)}
                      className={`min-w-0 truncate rounded-lg px-1 py-2 text-[12px] font-extrabold transition ${profileTab === k ? 'bg-[#087f72] text-white shadow' : 'text-[#52666a]'}`}>
                      {label}
                    </button>
                  ))}
                </div>

                {profileTab === 'personal' && (
                  <div className="mt-4 space-y-3">
                    <label className="block text-[12px] font-bold text-[#0b3436]">Full Name
                      <input value={acct.display_name} onChange={e => setAcct({ ...acct, display_name: e.target.value })}
                        placeholder={user?.full_name || 'Full name'} maxLength={80}
                        className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                    <label className="block text-[12px] font-bold text-[#0b3436]">Email Address
                      <input value={user?.email || ''} readOnly
                        className="mt-1 w-full rounded-lg border border-[#e4e6eb] bg-[#f8fafc] px-3 py-2.5 text-[14px] font-normal text-[#52666a] outline-none" /></label>
                    <label className="block text-[12px] font-bold text-[#0b3436]">Phone Number
                      <input value={user?.mobile || ''} readOnly placeholder="—"
                        className="mt-1 w-full rounded-lg border border-[#e4e6eb] bg-[#f8fafc] px-3 py-2.5 text-[14px] font-normal text-[#52666a] outline-none" /></label>
                    <label className="block text-[12px] font-bold text-[#0b3436]">Bio
                      <textarea value={acct.bio} onChange={e => setAcct({ ...acct, bio: e.target.value })} maxLength={160} rows={2}
                        placeholder="নিজের সম্পর্কে এক লাইন"
                        className="mt-1 w-full resize-none rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" />
                      <span className="mt-0.5 block text-right text-[11px] font-semibold text-[#6b7f83]">{String(acct.bio || '').length}/160</span></label>
                    <label className="block text-[12px] font-bold text-[#0b3436]">Website / Facebook page link
                      <input value={acct.website_url} onChange={e => setAcct({ ...acct, website_url: e.target.value })}
                        placeholder="facebook.com/yourpage"
                        className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                    <label className="block text-[12px] font-bold text-[#0b3436]">কীভাবে promote করো
                      <select value={acct.promotional_type} onChange={e => setAcct({ ...acct, promotional_type: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-[#ccd0d5] bg-white px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]">
                        <option value="social">Social media</option><option value="website">Website / blog</option>
                        <option value="video">Video</option><option value="messaging">Messaging</option><option value="other">Other</option>
                      </select></label>
                    <label className="block text-[12px] font-bold text-[#0b3436]">Promoted channels — প্রতি লাইনে একটা link
                      <textarea value={acct.channels} onChange={e => setAcct({ ...acct, channels: e.target.value })} rows={3}
                        placeholder={'facebook.com/yourpage\ntiktok.com/@you'}
                        className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                    <div>
                      <p className="text-[12px] font-bold text-[#0b3436]">Cover photo</p>
                      <div className="mt-1 h-24 overflow-hidden rounded-lg bg-gradient-to-br from-[#0b3436] to-[#087f72]">
                        {me.profile?.cover_url && <img src={me.profile.cover_url} alt="Cover" className="h-full w-full object-cover" />}
                      </div>
                      <p className="mt-1.5 flex gap-4">
                        <button onClick={() => coverInput.current?.click()} disabled={uploading === 'cover'}
                          className="text-[12.5px] font-bold text-[#087f72] hover:underline disabled:opacity-60">
                          {uploading === 'cover' ? 'Save হচ্ছে…' : 'Cover বদলাও'}</button>
                        {me.profile?.cover_url && (
                          <button onClick={() => removeProfileImage('cover')} className="flex items-center gap-1 text-[12.5px] font-bold text-red-600 hover:underline">
                            <Trash2 size={12} /> Remove</button>)}
                        {me.profile?.avatar_url && (
                          <button onClick={() => removeProfileImage('avatar')} className="flex items-center gap-1 text-[12.5px] font-bold text-red-600 hover:underline">
                            <Trash2 size={12} /> Profile ছবি সরাও</button>)}
                      </p>
                    </div>
                    <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-[#eef4f3] pt-3 text-[12px] font-semibold text-[#52666a]">
                      <span><b className="text-[#0b3436]">{joinedSlugs.size}</b> Joined shops</span>
                      <span><b className="text-[#0b3436]">{validatedSales}</b> Validated sales</span>
                      <span><b className="text-[#0b3436]">{Number(me.clicks || 0).toLocaleString('en-IN')}</b> Link clicks</span>
                      {me.profile?.created_at && <span>Joined {new Date(String(me.profile.created_at).replace(' ', 'T') + 'Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>}
                    </p>
                    <button onClick={() => copy(`${window.location.origin}/register?ref=${code}&next=${encodeURIComponent('/reseller-portal')}`)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#e6f4f1] py-2.5 text-[12.5px] font-extrabold text-[#0b3436]">
                      <Tag size={14} /> Invite Link: {code} <Copy size={13} />
                    </button>
                  </div>
                )}

                {profileTab === 'address' && (
                  <div className="mt-4 space-y-3">
                    <label className="block text-[12px] font-bold text-[#0b3436]">Location (থাকে)
                      <input value={acct.location} onChange={e => setAcct({ ...acct, location: e.target.value })}
                        placeholder="যেমন: Gazipur, Dhaka" maxLength={80}
                        className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                    {me.profile?.location && (
                      <p className="flex items-center gap-2 rounded-lg bg-[#f8fafc] px-3 py-2.5 text-[13px] font-semibold text-[#0b3436]">
                        <MapPin size={15} className="shrink-0 text-[#087f72]" /> {me.profile.location}
                      </p>
                    )}
                    <p className="text-[12px] leading-relaxed text-[#52666a]">এই location তোমার publisher profile-এ দেখায়। Customer-এর delivery address order-এর সময় নেওয়া হয়।</p>
                  </div>
                )}

                {profileTab === 'security' && (
                  <div className="mt-4 space-y-3">
                    <label className="block text-[12px] font-bold text-[#0b3436]">Email Address
                      <input value={user?.email || ''} readOnly
                        className="mt-1 w-full rounded-lg border border-[#e4e6eb] bg-[#f8fafc] px-3 py-2.5 text-[14px] font-normal text-[#52666a] outline-none" /></label>
                    <p className="flex items-center gap-2 text-[12.5px] font-semibold text-[#52666a]">
                      {user?.email_verified
                        ? <><BadgeCheck size={14} className="text-[#087f72]" /> Email verified</>
                        : 'Email verified নয়'}
                    </p>
                    <Link to="/login?next=/reseller"
                      className="block rounded-lg border border-[#ccd0d5] py-2.5 text-center text-[13px] font-extrabold text-[#0b3436]">
                      Password বদলাও (email code দিয়ে)
                    </Link>
                    <div className="border-t border-[#eef4f3] pt-3">
                      <p className="text-[12px] font-bold text-[#0b3436]">Payout settings</p>
                      <p className="mt-0.5 text-[12px] text-[#52666a]">Commission-এর টাকা এই bKash number-এ যাবে।</p>
                      <label className="mt-2 block text-[12px] font-bold text-[#0b3436]">bKash number
                        <input value={acct.bkash_number} onChange={e => setAcct({ ...acct, bkash_number: e.target.value })}
                          placeholder="01XXXXXXXXX" inputMode="tel"
                          className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                      <label className="mt-3 block text-[12px] font-bold text-[#0b3436]">বর্তমান password (payout number বদলালে লাগবে)
                        <input type="password" value={acct.current_password || ''} autoComplete="current-password"
                          onChange={e => setAcct({ ...acct, current_password: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                      <label className="mt-3 block text-[12px] font-bold text-[#0b3436]">Payout threshold (min BDT 500)
                        <input value={acct.payout_threshold} inputMode="numeric"
                          onChange={e => setAcct({ ...acct, payout_threshold: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-[#ccd0d5] px-3 py-2.5 text-[14px] font-normal outline-none transition focus:border-[#087f72]" /></label>
                    </div>
                  </div>
                )}

                {profileTab === 'alerts' && (
                  <div className="mt-4 space-y-2">
                    {profileAlerts === null && <p className="py-4 text-center text-[13px] font-semibold text-[#52666a]">Load হচ্ছে…</p>}
                    {profileAlerts !== null && !profileAlerts.length && (
                      <p className="py-4 text-center text-[13px] font-semibold text-[#52666a]">এখনো কোনো alert নেই।</p>)}
                    {(profileAlerts || []).slice(0, 20).map((n: any) => (
                      <div key={n.id} className={`rounded-lg px-3 py-2.5 ${n.is_read ? 'bg-[#f8fafc]' : 'bg-[#e6f4f1]'}`}>
                        <p className="text-[13px] font-bold leading-snug text-[#0b3436]">{n.title || n.message || 'Notification'}</p>
                        {n.body && <p className="mt-0.5 text-[12px] leading-snug text-[#52666a]">{n.body}</p>}
                        {n.created_at && <p className="mt-0.5 text-[11px] font-semibold text-[#6b7f83]">{String(n.created_at).slice(0, 16)}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {profileTab !== 'alerts' && (
                  <button onClick={saveAccount}
                    className="mt-4 w-full rounded-lg bg-[#059669] py-3 text-[14.5px] font-extrabold text-white shadow-[0_14px_28px_-16px_rgba(5,150,105,.55)] active:scale-[.99]">
                    Save Changes
                  </button>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-emerald-700"><Wallet size={13}/>Approved</p>
                  <p className="mt-1 text-[21px] font-extrabold tracking-tight text-[#0b3436]"><AnimatedCounter value={Number(me.earnings.payable || 0)} format={v => tk(v)} /></p>
                  <p className="text-[11px] font-semibold text-[#52666a]">Withdraw করা যাবে</p>
                </div>
                <div className="rounded-2xl border border-[#bfe3da] bg-[#eef7f4] p-4">
                  <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-[#065f56]"><Clock3 size={13}/>Pending</p>
                  <p className="mt-1 text-[21px] font-extrabold tracking-tight text-[#0b3436]"><AnimatedCounter value={Number(me.earnings.pending || 0)} format={v => tk(v)} /></p>
                  <p className="text-[11px] font-semibold text-[#52666a]">{Number(me.earnings.hold || 0) > 0 ? `Hold: ${tk(me.earnings.hold)} — delivery-র ৭ দিন পর approved` : 'Delivery-র ৭ দিন পর approved হবে'}</p>
                </div>
              </div>
            </>
          )}
        </div>
      ), undefined, 'Profile')}


      {/* ---------- admin mobile (reference 16806, left phone) ---------- */}
      {tab === 'network' && panelShell('Brand Network', 'Brand Network', 'Brand Network',
        <ResellerNetworkTools orders={me?.orders || []} />, undefined, 'Profile')}
      {tab === 'admin' && admin && (
        <div className="px-4 pt-3 sm:hidden">
          <div className="grid grid-cols-2 gap-3">
            {[['Net Profit', tk(netProfit)], ['Delivered Orders', aDelivered.length],
              ['Returns', returnCount], ['Active Shops', `${activeShops} Internal`]].map(([label, v]) => (
              <div key={label as string} className="rounded-xl border border-[#d9e3df] p-3.5">
                <p className="text-[11.5px] font-semibold text-[#52666a]">{label}</p>
                <p className="mt-0.5 text-[19px] font-extrabold text-[#0b3436]">{v}</p>
              </div>
            ))}
          </div>

          {aOrders[0] && (() => {
            const o = aOrders[0];
            const share = o.profit > 0 ? Math.round(o.commission / o.profit * 100) : 60;
            return (
              <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4">
                <p className="text-[15px] font-extrabold text-[#0b3436]">Profit Split Rule</p>
                <p className="text-[12px] text-[#52666a]">{o.product_name} • {o.shop_name || '—'}</p>
                <dl className="mt-3 space-y-2 text-[13px]">
                  {[['Sell Price:', tk(o.sell_price)],
                    ['Sourcing Cost (Hidden):', o.buy_cost == null ? '—' : tk(o.buy_cost)]].map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[#52666a]"><dt>{k}</dt><dd className="font-bold text-[#0b3436]">{v}</dd></div>
                  ))}
                  <div className="flex justify-between border-t border-[#d9e3df] pt-2 font-extrabold text-[#0b3436]">
                    <dt>Net Distributable:</dt><dd>{tk(o.profit)}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                  <span className="rl-bar" style={{ width: `${share}%`, background: ORANGE }} />
                  <span className="flex-1 bg-[#0b3436]" />
                </div>
                <p className="mt-1.5 flex justify-between text-[12px]">
                  <span style={{ color: ORANGE }}>Publisher Share ({share}%):<b className="block text-[13.5px]">{tk(o.commission)}</b></span>
                  <span className="text-right text-[#0b3436]">Platform Share ({100 - share}%):<b className="block text-[13.5px] text-[#0b3436]">{tk(o.network_share)}</b></span>
                </p>
              </div>
            );
          })()}

          <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[15px] font-extrabold text-[#0b3436]">Fulfillment Queue (ShopBase)</p>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#6b7f83]">Supplier Dispatch Queue</p>
            <div className="mt-3 space-y-4">
              {queue.map((o: any) => {
                const next = o.status === 'system_confirmed' ? 'supplier_ordered'
                  : o.status === 'supplier_ordered' ? 'shipped' : 'system_confirmed';
                const label = next === 'shipped' ? 'Mark Shipped'
                  : next === 'supplier_ordered' ? 'Dispatch to ShopBase' : 'Confirm & Dispatch to ShopBase';
                return (
                  <div key={o.id}>
                    <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[#0b3436]">
                      Order {o.code} • {o.shop_name || '—'}
                      <span className="rounded bg-[#e6f4f1] px-1.5 py-0.5 text-[10.5px] font-bold text-[#52666a]">ShopBase Internal</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${(STATUS[o.status] || STATUS.new)[1]}`}>
                        {(STATUS[o.status] || STATUS.new)[0]}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-[#52666a]">{o.product_name} · {o.customer_name} · {o.customer_phone}</p>
                    {o.call_status === 'confirmed' ? (
                      <button onClick={() => adminStatus(o.id, next)}
                        className="mt-2 w-full rounded-lg bg-[#087f72] py-3 text-[13.5px] font-extrabold text-white">{label}</button>
                    ) : (
                      <p className="mt-2 rounded-lg bg-[#eef7f4] py-2.5 text-center text-[12px] font-bold text-[#065f56]">
                        Publisher কল confirm বাকি
                      </p>
                    )}
                  </div>
                );
              })}
              {!queue.length && <p className="py-2 text-[13px] text-[#52666a]">Queue খালি — এখনো order নেই।</p>}
            </div>
          </div>

          {/* full management, ager moto — phone thekei shob */}
          <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[15px] font-extrabold text-[#0b3436]">All Orders Management</p>
            <div className="mt-2 divide-y divide-[#d9e3df]">
              {aOrders.map((o: any) => (
                <div key={o.id} className="py-3">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-[#0b3436]">
                    {o.code} • {o.shop_name || '—'}
                    <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold text-white ${(STATUS[o.status] || STATUS.new)[1]}`}>
                      {(STATUS[o.status] || STATUS.new)[0]}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#52666a]">{o.product_name} · {o.customer_name} · {o.customer_phone}</p>
                  <p className="text-[12px] text-[#52666a]">
                    Publisher: {o.reseller_name} ({o.reseller_code}) · Call: {o.call_status}
                  </p>
                  <p className="text-[12px] text-[#52666a]">
                    Sell {tk(o.sell_price)} · কেনা {o.buy_cost == null ? '—' : tk(o.buy_cost)} · Publisher {tk(o.commission)} · আমাদের {tk(o.network_share)}
                  </p>
                  {statusButtons(o)}
                </div>
              ))}
              {!aOrders.length && <p className="py-3 text-[13px] text-[#52666a]">এখনো publisher order নেই।</p>}
            </div>
          </div>
          {payoutRequestsBlock}
          {resellerPaymentBlock}
          {shopManagementBlock}
          <div className="bg-white mt-3 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[14px] font-extrabold text-[#0b3436]">External Brand Onboarding &amp; Plans</p>
            <p className="mt-2 inline-block rounded bg-emerald-100 px-2 py-1 text-[12px] font-bold text-emerald-700">
              পরে আসল brand add হবে
            </p>
            <p className="mt-2 text-[12px] text-[#52666a]">[Internal (ShopBase/Mamun)]&nbsp;&nbsp;[External Brand Plugin]</p>
          </div>
        </div>
      )}

      {/* ---------- admin control (desktop) ---------- */}
      {tab === 'admin' && admin && (
        <div className="hidden px-4 pt-3 sm:block sm:px-5">
          <p className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-extrabold text-[#0b3436]">Admin Control Panel</span>
            <span className="text-[12px] text-[#52666a]">Net Profit (Delivered): <b className="text-[#0b3436]">{tk(admin.stats.network_profit_delivered)}</b></span>
          </p>
          <div className="bg-white mt-3 grid grid-cols-2 divide-x divide-[#d9e3df] rounded-xl border border-[#d9e3df] sm:grid-cols-4">
            {[['Total Orders', admin.stats.orders], ['Delivered', admin.stats.delivered],
              ['Returns', admin.stats.returned], ['Publisher Payable', tk(admin.stats.commission_payable)]].map(([label, v]) => (
              <div key={label as string} className="p-3.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#52666a]">{label}</p>
                <p className="text-[19px] font-extrabold text-[#0b3436]">{v}</p>
              </div>
            ))}
          </div>

          {admin.orders[0] && (() => {
            const o = admin.orders[0];
            const share = o.profit > 0 ? Math.round(o.commission / o.profit * 100) : 60;
            return (
              <div className="bg-white mt-4 rounded-xl border border-[#d9e3df] p-4">
                <p className="text-[14px] font-extrabold text-[#0b3436]">Profit Split &amp; Sourcing Breakdown</p>
                <p className="mt-1 text-[13px] font-bold text-[#0b3436]">{o.product_name} ({o.code})</p>
                <p className="text-[12px] text-[#52666a]">Store: {o.shop_name || '—'} · Shop Type: INTERNAL (ShopBase/Mamun)</p>
                <dl className="mt-3 space-y-1.5 text-[12.5px]">
                  {[['Retail Price (Sell)', tk(o.sell_price)], ['Secret Purchase Cost (Hidden)', o.buy_cost == null ? '—' : tk(o.buy_cost)],
                    ['Distributable Net Profit', tk(o.profit)], [`Publisher Share (${share}%)`, tk(o.commission)],
                    [`Platform Share (${100 - share}%)`, tk(o.network_share)]].map(([k, v], i) => (
                    <div key={k} className={`flex justify-between ${i >= 2 ? 'font-extrabold text-[#0b3436]' : 'text-[#52666a]'}`}>
                      <dt>{k}</dt><dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                  <span className="rl-bar" style={{ width: `${share}%`, background: ORANGE }} />
                  <span className="flex-1 bg-[#087f72]" />
                </div>
                <p className="mt-1 flex justify-between text-[11px] font-bold">
                  <span style={{ color: ORANGE }}>{share}% Publisher</span>
                  <span className="text-[#087f72]">{100 - share}% Platform</span>
                </p>
              </div>
            );
          })()}

          <div className="bg-white mt-4 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[14px] font-extrabold text-[#0b3436]">ShopBase / Mamun Fulfillment Queue</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[12.5px]">
                <thead><tr className="border-b border-[#d9e3df] text-[#52666a]">
                  <th className="py-2 pr-3 font-semibold">Order #</th><th className="py-2 pr-3 font-semibold">Shop</th>
                  <th className="py-2 pr-3 font-semibold">Publisher</th><th className="py-2 pr-3 font-semibold">Call</th>
                  <th className="py-2 font-semibold">Status</th></tr></thead>
                <tbody>
                  {admin.orders.map((o: any) => (
                    <tr key={o.id} className="border-b border-[#d9e3df] align-top">
                      <td className="py-2.5 pr-3 font-bold text-[#0b3436]">{o.code}
                        <span className="block max-w-[220px] truncate text-[11.5px] font-normal text-[#52666a]">{o.product_name} · {o.customer_name} · {o.customer_phone}</span>
                        <span className="block text-[11.5px] font-normal text-[#52666a]">Sell {tk(o.sell_price)} · কেনা {o.buy_cost == null ? '—' : tk(o.buy_cost)} · Publisher {tk(o.commission)} · আমাদের {tk(o.network_share)}</span>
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
                          className="mt-1 rounded bg-[#087f72] px-2 py-1.5 text-[11px] font-bold text-white">
                          Courier tracking{o.tracking_code ? `: ${o.tracking_code}` : ''}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!admin.orders.length && <p className="py-4 text-[13px] text-[#52666a]">এখনো publisher order নেই।</p>}
            </div>
          </div>

          {payoutRequestsBlock}
          {resellerPaymentBlock}
          {shopManagementBlock}

          <div className="bg-white mt-4 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[14px] font-extrabold text-[#0b3436]">Brand Applications &amp; Join Requests</p>
            <div className="mt-2 divide-y divide-[#d9e3df]">
              {(admin.brand_applications || []).map((b: any) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                  <span className="flex items-start gap-2.5">
                    {b.logo_url && <img src={b.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-lg object-contain bg-[#f4f7f7]" />}
                    <span><b>{b.brand_name}</b> · {b.full_name} · {b.category || '—'} · {b.commission_offer || '—'}
                      <span className="block text-[#52666a]">{b.facebook_url || b.tiktok_url || b.website_url || ''}{b.phone_whatsapp ? ` · WhatsApp ${b.phone_whatsapp}` : ''}</span>
                      <span className="block font-semibold text-[#52666a]">
                        Checklist: নাম ✓ · Phone/WhatsApp {String(b.phone_whatsapp || '').replace(/\D/g, '').length >= 11 ? '✓' : '✗'} · FB/TikTok {(b.facebook_url || b.tiktok_url || b.website_url) ? '✓' : '✗'} · Logo {b.logo_url ? '✓' : '✗'} · Approval {b.status === 'approved' ? '✓' : 'বাকি'}
                      </span>
                    </span>
                  </span>
                  {b.status === 'pending' ? (
                    <span className="flex gap-1">
                      <button onClick={() => adminPost(`/api/admin/brand-applications/${b.id}/decision`, { decision: 'approved' }, 'Brand approved — External shop তৈরি')}
                        className="rounded bg-emerald-600 px-2.5 py-1.5 font-bold text-white">Approve</button>
                      <button onClick={() => adminPost(`/api/admin/brand-applications/${b.id}/decision`, { decision: 'rejected' }, 'Brand rejected')}
                        className="rounded bg-red-50 px-2.5 py-1.5 font-bold text-red-700">Reject</button>
                    </span>) : <b>{b.status}</b>}
                </div>))}
              {!(admin.brand_applications || []).length && <p className="py-2 text-[12.5px] text-[#52666a]">Brand application নেই</p>}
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
          <div className="bg-white mt-4 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[14px] font-extrabold text-[#0b3436]">Brand Deposit Wallet &amp; Validation</p>
            <p className="mt-1 text-[12px] font-semibold text-[#52666a]">
              Validation: pending {admin.validation?.summary?.pending ?? 0} · hold {admin.validation?.summary?.hold ?? 0} ·
              deposit বাকি {admin.validation?.summary?.awaiting_deposit ?? 0} · validated {admin.validation?.summary?.validated ?? 0} ·
              declined {admin.validation?.summary?.declined ?? 0}. Deposit approve করলে wallet-এ যোগ হয়ে awaiting commission auto-deduct + validate হবে।
            </p>
            <div className="mt-2 divide-y divide-[#d9e3df]">
              {(admin.deposit_requests || []).map((d: any) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                  <span><b>{d.shop_name}</b> · {d.owner_name} · {tk(d.amount)} ({d.method}) ·
                    <span className="block text-[#52666a]">Sender {d.sender_number} · TrxID {d.trx_id} · {d.status}</span></span>
                  {d.status === 'pending' ? (
                    <span className="flex gap-1">
                      <button onClick={() => adminPost(`/api/admin/reseller/deposit-requests/${d.id}/decision`, { decision: 'approved' }, 'Deposit wallet-এ যোগ হয়েছে')}
                        className="rounded bg-emerald-600 px-2.5 py-1.5 font-bold text-white">TrxID মিলেছে — Approve</button>
                      <button onClick={() => adminPost(`/api/admin/reseller/deposit-requests/${d.id}/decision`, { decision: 'rejected' }, 'Deposit rejected')}
                        className="rounded bg-red-50 px-2.5 py-1.5 font-bold text-red-700">Reject</button>
                    </span>) : <b>{d.status}</b>}
                </div>))}
              {!(admin.deposit_requests || []).length && <p className="py-2 text-[12.5px] text-[#52666a]">Deposit request নেই</p>}
              {(admin.shops || []).filter((x: any) => x.type === 'external').map((x: any) => (
                <div key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[12.5px]">
                  <span><b>{x.name}</b> deposit balance</span><b>{tk(x.deposit_balance)}</b>
                </div>))}
            </div>
          </div>
          <div className="bg-white mt-4 rounded-xl border border-[#d9e3df] p-4">
            <p className="text-[14px] font-extrabold text-[#0b3436]">External Brand Onboarding &amp; Plans</p>
            <p className="mt-2 inline-block rounded bg-emerald-100 px-2 py-1 text-[12px] font-bold text-emerald-700">
              পরে আসল brand add হবে
            </p>
            <p className="mt-2 text-[12px] text-[#52666a]">[Internal (ShopBase/Mamun)]&nbsp;&nbsp;[External Brand Plugin]</p>
          </div>
        </div>
      )}

    </div>
  );
}


/* Sales Overview: daily sell total, green area line, peak tooltip (ref 16887) */
function DashChart({ orders, days, series }: { orders: any[]; days: number; series?: { date: string; total: number }[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(340);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setBoxW(Math.max(260, Math.floor(el.getBoundingClientRect().width)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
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
    if (d >= 0 && d < days) per[days - 1 - d] += Number(o.sell_price || 0); // already price*qty
  });
  const rawMax = Math.max(1, ...per);
  const step = Math.max(1, Math.ceil(rawMax / 4 / 500) * 500);
  const max = step * 4;
  const peak = per.indexOf(Math.max(...per));
  const W = boxW, H = W < 520 ? 172 : 190, padL = 32, padR = 22, padT = 38, padB = 28;
  const x = (i: number) => padL + (i / Math.max(1, days - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  const pts = per.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const fmtK = (v: number) => v >= 1000 ? `${v % 1000 ? (v / 1000).toFixed(1) : v / 1000}k` : String(Math.round(v));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => max * f);
  const labelCount = W < 520 ? 4 : 6;
  const labelIdx = Array.from(new Set(Array.from({ length: labelCount }, (_, k) => Math.round(k * (days - 1) / (labelCount - 1)))));
  const dateOf = (i: number) => new Date(Date.now() - (days - 1 - i) * 86400000)
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const tipW = Math.min(148, W - padL - padR);
  const tipX = Math.min(W - padR - tipW, Math.max(padL, x(peak) - tipW / 2));
  const tipY = Math.max(2, y(per[peak]) - 38);
  return (
    <div ref={wrapRef} className="mt-1 w-full min-w-0 max-w-full overflow-hidden">
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label="Sales chart">
      <defs>
        <linearGradient id="dashArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((v, i) => (
        <g key={i}>
          <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth="1" />
          <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize="10" fontWeight="600" fill="#334155">{fmtK(v)}</text>
        </g>
      ))}
      <polygon points={`${padL},${H - padB} ${pts} ${W - padR},${H - padB}`} fill="url(#dashArea)" />
      <polyline points={pts} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {per.map((v, i) => (labelIdx.includes(i) || i === peak) && <circle key={i} cx={x(i)} cy={y(v)} r={i === peak && v > 0 ? 4.5 : 3} fill="#059669" stroke="#fff" strokeWidth="1.5" />)}
      {per[peak] > 0 && (
        <g>
          <rect x={tipX} y={tipY} width={tipW} height="27" rx="8" fill="#059669" />
          <text x={tipX + tipW / 2} y={tipY + 18}
            textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#fff">
            ৳{Math.round(per[peak]).toLocaleString('en-IN')} on {dateOf(peak)}
          </text>
        </g>
      )}
      {labelIdx.map(i => (
        <text key={i} x={x(i)} y={H - 8} textAnchor={i === days - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize="9.5" fontWeight="600" fill="#334155">{dateOf(i)}</text>
      ))}
    </svg>
    </div>
  );
}

/* mobile 6-tab bar — new design: Home / Catalog / Earn / Orders / Team / Profile */
function RefTabs({ tab, setTab, isAdmin }: { tab: string; setTab: (t: any) => void; isAdmin?: boolean }) {
  const items = [
    { k: 'dashboard', label: 'Home', icon: Home, to: '' },
    { k: 'products', label: 'Catalog', icon: LayoutGrid, to: '' },
    { k: 'ledger', label: 'Earn', icon: Wallet, to: '' },
    { k: 'orders', label: 'Orders', icon: ShoppingCart, to: '' },
    { k: 'team', label: 'Team', icon: Users, to: '' },
    { k: 'account', label: 'Profile', icon: User, to: '' },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[#0f2233] bg-[#0f2233] pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_-24px_rgba(33,17,51,.5)] backdrop-blur sm:hidden"
      aria-label="Publisher menu">
      <div className="grid grid-cols-6">
        {items.map(({ k, label, icon: Icon, to }) => {
          const active = tab === k;
          const cls = `relative flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-bold transition-colors ${active ? 'text-emerald-400' : 'text-white/60'}`;
          const inner = (<>
            {active && <span className="rl-pop absolute top-0 h-[3px] w-9 rounded-full bg-emerald-400" />}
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

/* Buyer landing from a publisher tracking link: COD order form. */
export function ResellerOrder() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [product, setProduct] = useState<any>(null);
  const [form, setForm] = useState({ customer_name: '', customer_phone: '', customer_address: '', customer_area: 'outside', qty: 1,
    voucher_code: (params.get('voucher') || params.get('coupon') || '').toUpperCase() });
  const [done, setDone] = useState('');
  const ref = params.get('ref') || '';
  const couponDiscount = params.get('discount') === '50' ? 50 : 0;
  const markup = Math.min(1000, Math.max(0, Math.round(Number(params.get('markup') || 0) / 10) * 10));
  const [quotePrice, setQuotePrice] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [formErr, setFormErr] = useState('');
  const [imgIdx, setImgIdx] = useState(0);
  const [related, setRelated] = useState<any[]>([]);
  const [selVariant, setSelVariant] = useState<Record<string,string>>({});
  useEffect(() => {
    setLoadFailed(false); setImgIdx(0);
    api.get(`/api/products/${slug}`).then(setProduct).catch(() => setLoadFailed(true));
    api.get('/api/products?limit=24').then((r:any) => {
      const list = Array.isArray(r) ? r : (r.products || []);
      setRelated(list.filter((x:any) => x.slug !== slug && x.product_type === 'direct').slice(0, 8));
    }).catch(() => {});
  }, [slug, reloadTick]);
  useEffect(() => {
    const click = params.get('click');
    if (!click) return;
    api.get(`/api/reseller/quote?click=${encodeURIComponent(click)}&slug=${encodeURIComponent(slug || '')}`)
      .then(r => { if (r.price != null) setQuotePrice(Number(r.price)); }).catch(() => {});
  }, [slug]); // eslint-disable-line
  const unitPrice = product ? Math.max(0, (quotePrice ?? product.price + markup) - couponDiscount) : 0;
  const deliveryCharge = form.customer_area === 'dhaka' ? 60 : 120;
  const orderTotal = unitPrice * (form.qty || 1) + deliveryCharge;
  const outOfStock = !!product && product.stock != null && Number(product.stock) <= 0;
  const submit = async () => {
    if (submittingRef.current || !product) return; // double-submit guard
    setFormErr('');
    if (!user) { navigate(`/login?next=${encodeURIComponent(location.pathname+location.search)}`); return; }
    if (!form.customer_name.trim()) { setFormErr('আপনার নাম দিন।'); return; }
    if (!/^01[3-9]\d{8}$/.test(form.customer_phone.replace(/[^\d]/g, '').slice(-11))) {
      setFormErr('সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)।'); return;
    }
    if (!form.customer_address.trim()) { setFormErr('পুরো ঠিকানা দিন।'); return; }
    const missingVariant = (product.variants || []).find((v:any) => (v.options || []).length && !selVariant[v.name]);
    if (missingVariant) { setFormErr(`${missingVariant.name} বেছে নিন।`); return; }
    if (outOfStock) { setFormErr('এই পণ্যটি এখন স্টকে নেই।'); return; }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const r = await api.post('/api/reseller/orders', { ...form,
        customer_name: form.customer_name.trim(),
        customer_phone: form.customer_phone.replace(/[^\d]/g, '').slice(-11),
        customer_address: form.customer_address.trim() + (Object.keys(selVariant).length ? ` [${Object.entries(selVariant).map(([k,v]) => `${k}: ${v}`).join(', ')}]` : ''),
        product_id: product.id, reseller_code: ref,
        coupon_discount: couponDiscount, markup: markup || undefined,
        click_id: params.get('click') || undefined,
        clickref: params.get('clickref') || undefined });
      setDone(r.code);
    } catch (e: any) {
      setFormErr(e.message || 'Order হয়নি — আবার চেষ্টা করুন।');
      toast.push(e.message || 'Order হয়নি', 'error');
    } finally { submittingRef.current = false; setSubmitting(false); }
  };
  if (done) return (
    <div className="mx-auto w-full max-w-[560px] bg-white px-4 py-16 text-center sm:my-6 sm:rounded-2xl sm:border sm:border-[#d9e3df]">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-600"><Check size={28} /></span>
      <h1 className="mt-3 text-[22px] font-extrabold text-[#0b3436]">Order হয়েছে: {done}</h1>
      <p className="mt-2 text-[13.5px] text-[#52666a]">কল করে confirm করা হবে। ক্যাশ অন ডেলিভারি।</p>
      <div className="mt-5 flex justify-center gap-2">
        <button onClick={() => navigate(`/reseller/track?code=${done}`)} className="rounded-lg px-6 py-3 text-[13.5px] font-extrabold text-white" style={{ background: ORANGE }}>Order track করো</button>
        <button onClick={() => navigate('/')} className="rounded-lg border border-[#d9e3df] px-6 py-3 text-[13.5px] font-extrabold text-[#0b3436]">Home</button>
      </div>
    </div>
  );
  if (!product) return loadFailed ? (
    <div className="mx-auto w-full max-w-[560px] px-4 py-16 text-center">
      <p className="text-[15px] font-extrabold text-[#0b3436]">Product load করা যায়নি</p>
      <p className="mt-1 text-[13px] text-[#52666a]">ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</p>
      <button onClick={() => setReloadTick(v => v + 1)}
        className="mt-4 rounded-lg px-6 py-3 text-[13.5px] font-extrabold text-white" style={{ background: ORANGE }}>
        আবার চেষ্টা করুন</button>
    </div>
  ) : <div className="py-16 text-center text-[13px] text-[#52666a]">Product load হচ্ছে…</div>;
  const input = 'w-full rounded-lg border border-[#d9e3df] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#087f72]';
  return (
    <div className="mx-auto w-full max-w-[880px] bg-white px-4 py-5 sm:my-6 sm:rounded-2xl sm:border sm:border-[#d9e3df] sm:px-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <div className="overflow-hidden rounded-2xl border border-[#d9e3df] bg-[#eef4f3]">
            <img src={product.images?.[imgIdx] || product.images?.[0] || ''} alt={product.name_bn || product.name_en} className="aspect-square w-full bg-white object-contain" />
          </div>
          {(product.images?.length || 0) > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {product.images.map((im:string, i:number) => (
                <button key={i} onClick={() => setImgIdx(i)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i===imgIdx ? 'border-[#087f72]' : 'border-[#d9e3df]'}`}>
                  <img src={im} alt="" className="h-full w-full bg-white object-contain" />
                </button>))}
            </div>)}
          <h1 className="mt-3 text-[19px] font-extrabold text-[#0b3436]">{product.name_bn || product.name_en}</h1>
          <p className="mt-1 text-[17px] font-extrabold text-[#0b3436]">
            {tk(Math.max(0, (quotePrice ?? product.price + markup) - couponDiscount))}
            {couponDiscount > 0 && <span className="ml-2 text-[13px] font-semibold text-[#6b7f83] line-through">{tk(quotePrice ?? product.price + markup)}</span>}
            {product.old_price && product.old_price > unitPrice && <>
              <span className="ml-2 text-[13px] font-semibold text-[#6b7f83] line-through">{tk(product.old_price)}</span>
              <span className="ml-1.5 rounded bg-orange-100 px-1.5 py-0.5 text-[12px] font-extrabold text-orange-600">-{Math.round((1 - unitPrice / product.old_price) * 100)}%</span></>}
          </p>
          {Number(product.sold) > 0 && <p className="mt-0.5 text-[12px] font-bold text-[#6b7f83]">{product.sold}টি বিক্রি হয়েছে</p>}
          {couponDiscount > 0 &&
            <p className="text-[12.5px] font-bold text-emerald-600">কুপন ছাড়: ৳{couponDiscount} বাদ দেওয়া হয়েছে</p>}
          {outOfStock && <p className="mt-1 text-[12.5px] font-bold text-red-600">স্টক শেষ — এখন order করা যাবে না।</p>}
          {(product.desc_bn || product.desc_en) &&
            <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-[#3d555a]">{product.desc_bn || product.desc_en}</p>}
          {(product.variants || []).map((v:any, vi:number) => (
            <div key={vi} className="mt-2.5">
              <p className="text-[12px] font-extrabold text-[#0b3436]">{v.name}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {(v.options || []).map((o:string) => (
                  <button key={o} onClick={() => setSelVariant({ ...selVariant, [v.name]: o })}
                    className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-extrabold ${selVariant[v.name]===o ? 'border-[#087f72] bg-[#087f72] text-white' : 'border-[#d9e3df] text-[#3d555a]'}`}>{o}</button>))}
              </div>
            </div>))}
          <div className="mt-3 space-y-1.5 rounded-xl bg-[#f4f7f7] px-3.5 py-3 text-[12.5px] font-semibold text-[#47665a]">
            <p>🚚 সারা দেশে হোম ডেলিভারি — ঢাকার ভিতরে ৳60, বাইরে ৳120</p>
            <p>💵 ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে টাকা দিন</p>
            <p>↩️ পণ্যে সমস্যা থাকলে ডেলিভারি ম্যানের সামনে দেখে ফেরত দেওয়া যাবে</p>
          </div>
          <dl className="mt-3 space-y-1 rounded-xl bg-[#f4f7f7] px-3.5 py-3 text-[13px] font-semibold text-[#47665a]">
            <div className="flex justify-between"><dt>পণ্যের দাম</dt><dd>{tk(unitPrice * (form.qty || 1))}</dd></div>
            <div className="flex justify-between"><dt>ডেলিভারি চার্জ ({form.customer_area === 'dhaka' ? 'ঢাকার ভিতরে' : 'ঢাকার বাইরে'})</dt><dd>{tk(deliveryCharge)}</dd></div>
            <div className="flex justify-between border-t border-[#dce8e6] pt-1.5 text-[15px] font-extrabold text-[#0b3436]">
              <dt>সর্বমোট (ক্যাশ অন ডেলিভারি)</dt><dd>{tk(orderTotal)}</dd></div>
            {!!form.voucher_code.trim() && couponDiscount === 0 &&
              <p className="text-[11.5px] font-semibold text-[#6b7f83]">Voucher code দিলে ছাড় confirm-এর সময় হিসাব হবে।</p>}
          </dl>
        </div>
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-extrabold text-[#0b3436]"><Package size={18} /> অর্ডার করুন</h2>
          {user
            ? <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[12.5px] font-bold text-emerald-700">আপনি লগইন করা আছেন। Order-এর status আপনার account-এ দেখতে পারবেন।</p>
            : <p className="mt-2 rounded-lg bg-[#eef7f4] px-3 py-2 text-[12.5px] font-bold text-[#087f72]">Order করতে আগে account খুলুন / লগইন করুন। <a className="underline" href={`/login?next=${encodeURIComponent(location.pathname+location.search)}`}>লগইন</a> · <a className="underline" href="/register">অ্যাকাউন্ট খুলুন</a></p>}
          <div className="mt-3 space-y-3">
            <input className={input} placeholder="তোমার নাম" autoComplete="name" value={form.customer_name} onChange={e => setForm({ ...form, customer_name: e.target.value })} />
            <input className={input} placeholder="মোবাইল নম্বর (01XXXXXXXXX)" inputMode="tel" autoComplete="tel" value={form.customer_phone} onChange={e => setForm({ ...form, customer_phone: e.target.value })} />
            <textarea className={input} placeholder="পুরো ঠিকানা" autoComplete="street-address" value={form.customer_address} onChange={e => setForm({ ...form, customer_address: e.target.value })} />
            <div className="flex items-center gap-3">
              <span className="text-[13px] font-extrabold text-[#0b3436]">পরিমাণ</span>
              <button onClick={() => setForm({ ...form, qty: Math.max(1, (form.qty || 1) - 1) })}
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#d9e3df] text-[16px] font-extrabold">−</button>
              <span className="min-w-6 text-center text-[15px] font-extrabold">{form.qty || 1}</span>
              <button onClick={() => setForm({ ...form, qty: Math.min(10, (form.qty || 1) + 1) })}
                className="grid h-9 w-9 place-items-center rounded-lg border border-[#d9e3df] text-[16px] font-extrabold">+</button>
            </div>
            <select className={input} value={form.customer_area} onChange={e => setForm({ ...form, customer_area: e.target.value })}>
              <option value="outside">ঢাকার বাইরে</option><option value="dhaka">ঢাকার ভিতরে</option>
            </select>
            <input className={input} placeholder="Coupon/voucher code থাকলে লিখুন (optional)"
              value={form.voucher_code}
              onChange={e => setForm({ ...form, voucher_code: e.target.value.toUpperCase() })} />
            {formErr && <p className="rounded-lg bg-red-50 px-3 py-2 text-[12.5px] font-bold text-red-600">{formErr}</p>}
            <button onClick={submit} disabled={submitting || outOfStock}
              className="w-full rounded-xl py-3.5 text-[15px] font-extrabold text-white disabled:opacity-50" style={{ background: ORANGE }}>
              {submitting ? 'Order হচ্ছে…' : outOfStock ? 'স্টক শেষ' : `অর্ডার নিশ্চিত করুন — ${tk(orderTotal)}`}
            </button>
          </div>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d9e3df] bg-white px-4 py-2.5 sm:hidden">
        <div className="mx-auto flex max-w-[560px] items-center gap-3">
          <div className="shrink-0">
            <p className="text-[11px] font-bold text-[#6b7f83]">সর্বমোট</p>
            <p className="text-[16px] font-extrabold text-[#0b3436]">{tk(orderTotal)}</p>
          </div>
          <button onClick={submit} disabled={submitting || outOfStock}
            className="h-11 flex-1 rounded-xl text-[14px] font-extrabold text-white disabled:opacity-50" style={{ background: ORANGE }}>
            {submitting ? 'Order হচ্ছে…' : 'অর্ডার করুন'}</button>
        </div>
      </div>
      <div className="h-16 sm:hidden" />
      {related.length > 0 && (
        <div className="mt-7">
          <h2 className="text-[16px] font-extrabold text-[#0b3436]">আরো পণ্য দেখুন</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((r:any) => (
              <a key={r.id} href={ref ? `/r/${ref}/${r.slug}` : `/product/${r.slug}`}
                className="overflow-hidden rounded-xl border border-[#d9e3df] bg-white">
                <img src={r.images?.[0] || ''} alt={r.name_bn || r.name_en} className="aspect-square w-full bg-white object-contain" loading="lazy" />
                <div className="px-2.5 py-2">
                  <p className="line-clamp-2 text-[12px] font-bold text-[#0b3436]">{r.name_bn || r.name_en}</p>
                  <p className="mt-0.5 text-[13px] font-extrabold text-[#087f72]">{tk(r.price)}</p>
                </div>
              </a>))}
          </div>
        </div>)}
    </div>
  );
}


/* Buyer order tracking page: order code + mobile number. */
export function ResellerTrack() {
  const [params] = useSearchParams();
  const toast = useToast();
  const [form, setForm] = useState({ code: params.get('code') || '', phone: '' });
  const [result, setResult] = useState<any>(null);
  const input = 'w-full rounded-lg border border-[#d9e3df] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#087f72]';
  const submit = async () => {
    try { setResult(await api.post('/api/reseller/track', form)); }
    catch (e: any) { setResult(null); toast.push(e.message || 'Order পাওয়া যায়নি', 'error'); }
  };
  return (
    <div className="mx-auto w-full max-w-[560px] bg-white px-4 py-6 sm:my-6 sm:rounded-2xl sm:border sm:border-[#d9e3df] sm:px-6">
      <h1 className="flex items-center gap-2 text-[19px] font-extrabold text-[#0b3436]"><Package size={20} /> Order Track করো</h1>
      <div className="mt-4 space-y-3">
        <input className={input} placeholder="Order code (RLR…)" value={form.code}
          onChange={e => setForm({ ...form, code: e.target.value })} />
        <input className={input} placeholder="মোবাইল নম্বর" value={form.phone}
          onChange={e => setForm({ ...form, phone: e.target.value })} />
        <button onClick={submit} className="w-full rounded-xl py-3.5 text-[15px] font-extrabold text-white" style={{ background: ORANGE }}>
          Track করো</button>
      </div>
      {result && (
        <div className="bg-white mt-5 rounded-xl border border-[#d9e3df] p-4">
          <p className="text-[15px] font-extrabold text-[#0b3436]">{result.order.code} — {(STATUS[result.order.status] || STATUS.new)[0]}</p>
          <p className="mt-1 text-[13px] text-[#52666a]">{result.order.product_name} · মোট {tk(result.order.total)} (ক্যাশ অন ডেলিভারি)</p>
          {result.order.tracking_code &&
            <p className="mt-1 text-[13px] font-bold text-[#0b3436]">{result.order.courier_name || 'Courier'} tracking: {result.order.tracking_code}</p>}
          <ol className="mt-3 space-y-2 border-l-2 border-[#d9e3df] pl-3">
            {(result.events || []).map((e: any, i: number) => (
              <li key={i} className="text-[12.5px] text-[#52666a]">
                <b className="text-[#0b3436]">{e.event_type}</b> — {e.note || ''}
                <span className="block text-[#6b7f83]">{String(e.created_at).slice(0, 16)}</span></li>))}
          </ol>
        </div>
      )}
    </div>
  );
}
