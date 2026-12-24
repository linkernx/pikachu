import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from './api';

/* ------------------------------------------------------------------ */
/* TOASTS                                                              */
/* ------------------------------------------------------------------ */
type Toast = { id: number; msg: string; type: 'success' | 'error' | 'info' };
const ToastCtx = createContext<{ push: (msg: string, type?: Toast['type']) => void }>({ push: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(1);
  const push = useCallback((msg: string, type: Toast['type'] = 'success') => {
    const id = idRef.current++;
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3">
        {toasts.map(t => (
          <div key={t.id}
            className={`dz-toast pointer-events-auto relative flex w-full max-w-sm items-start gap-2 overflow-hidden rounded-xl px-4 py-3 text-sm font-semibold shadow-lift ${
              t.type === 'success' ? 'bg-white text-forest-900 ring-1 ring-rose-200' : t.type === 'error' ? 'bg-white text-red-700 ring-1 ring-red-200' : 'bg-white text-slate-800 ring-1 ring-slate-200'
            }`}>
            <span className="dz-toast-icon mt-0.5 shrink-0">{t.type === 'success' ? '✓' : t.type === 'error' ? '!' : 'i'}</span>
            <span className="flex-1">{t.msg}</span>
            <span className="dz-toast-bar" />
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ------------------------------------------------------------------ */
/* AUTH                                                                */
/* ------------------------------------------------------------------ */
export interface Wallet { available: number; pending: number }
export interface User {
  id: number; full_name: string; email: string; mobile: string | null;
  pay_number: string | null; pay_type: string | null; referral_code: string;
  role: 'customer' | 'support' | 'admin'; is_owner?: boolean; email_verified: boolean; provider: string;
  created_at: string; wallet: Wallet;
}
const AuthCtx = createContext<{
  user: User | null; loading: boolean; refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (u: User | null) => void;
}>(null as any);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      const r = await api.get<{ user: User | null }>('/api/auth/me');
      setUser(r.user);
    } catch (e: any) {
      // 401 = genuinely signed out; anything else (offline/transient) keeps state
      if (e instanceof ApiError && e.status === 401) { setUser(null); }
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const login = async (email: string, password: string) => {
    const r = await api.post<{ user: User }>('/api/auth/login', { email, password });
    setUser(r.user); return r.user;
  };
  const logout = async () => {
    try { await api.post('/api/auth/logout'); } catch { /* ignore */ }
    setUser(null);
  };
  return <AuthCtx.Provider value={{ user, loading, refresh, login, logout, setUser }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

/* Owner = Huzaif's main admin only. Server sends is_owner, but fall back
   to the owner email so a stale cached /api/auth/me response (from before
   is_owner existed) can never hide owner menus from Huzaif. Other admins
   (Rakib) match neither check. Server still enforces requireOwner. */
export const OWNER_EMAIL = 'abuhuzaifasnote@gmail.com';
export const isOwnerUser = (u: User | null | undefined) =>
  !!u && u.role === 'admin' &&
  (!!u.is_owner || String(u.email || '').trim().toLowerCase() === OWNER_EMAIL);

/* ------------------------------------------------------------------ */
/* CART (localStorage, server revalidates prices at checkout)          */
/* ------------------------------------------------------------------ */
export interface CartItem {
  productId: number; slug: string; name_en: string; name_bn: string;
  price: number; image: string; qty: number; stock: number;
  cashback: number; variant: Record<string, string>;
}
const CartCtx = createContext<{
  items: CartItem[]; count: number; subtotal: number;
  add: (item: Omit<CartItem, 'qty'> & { qty?: number }) => void;
  setQty: (productId: number, variantKey: string, qty: number) => void;
  remove: (productId: number, variantKey: string) => void;
  removeMany: (keys: string[]) => void;
  replaceItems: (items: CartItem[]) => void;
  clear: () => void;
}>(null as any);

export const cartItemKey = (it: { productId: number; variant?: Record<string, string> }) =>
  it.productId + '|' + Object.values(it.variant || {}).join(',');
const vkey = cartItemKey;

/* Selected-only checkout: CartPage stores the keys the customer ticked;
   Checkout orders only those and leaves the rest in the cart. Absent /
   empty / stale selection = whole cart (direct /checkout visits). */
const CHECKOUT_SELECTED_KEY = 'ribhlife-checkout-selected';
export function setCheckoutSelection(keys: string[]) {
  try { sessionStorage.setItem(CHECKOUT_SELECTED_KEY, JSON.stringify(keys)); } catch { /* ignore */ }
}
export function getCheckoutSelection(): string[] | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(CHECKOUT_SELECTED_KEY) || 'null');
    return Array.isArray(raw) && raw.length && raw.every(k => typeof k === 'string') ? raw : null;
  } catch { return null; }
}
export function clearCheckoutSelection() {
  try { sessionStorage.removeItem(CHECKOUT_SELECTED_KEY); } catch { /* ignore */ }
}

/* Corrupt / hand-edited localStorage must never crash the shop or put a
   qty-0 / negative-price line into checkout. */
function sanitizeCart(raw: any): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const it of raw) {
    if (!it || typeof it !== 'object') continue;
    const productId = Number(it.productId);
    const price = Number(it.price);
    const stock = Math.floor(Number(it.stock));
    if (!Number.isFinite(productId) || productId <= 0) continue;
    if (!Number.isFinite(price) || price < 0) continue;
    if (!Number.isFinite(stock) || stock <= 0) continue; // out of stock: drop stale line
    const qty = Math.min(stock, Math.max(1, Math.floor(Number(it.qty)) || 1));
    const variant = it.variant && typeof it.variant === 'object' && !Array.isArray(it.variant)
      ? Object.fromEntries(Object.entries(it.variant).filter(([, v]) => typeof v === 'string')) : {};
    out.push({ ...it, productId, price, stock, qty, variant,
      slug: String(it.slug || ''), name_en: String(it.name_en || ''), name_bn: String(it.name_bn || ''),
      image: String(it.image || ''), cashback: Math.max(0, Number(it.cashback) || 0) });
  }
  return out;
}
function readStored<T>(key: string, fallback: T): T {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; }
  catch { return fallback; }
}

/* Revalidate cart lines against the live product API (price/stock/name/
   image). Lines whose product is gone (404) or out of stock are dropped,
   qty is clamped to live stock. Any other failure (offline, 5xx) keeps
   the line untouched so a flaky network never empties a guest's cart;
   the server still revalidates at order time. */
export async function revalidateCartItems(items: CartItem[]): Promise<{ items: CartItem[]; changed: boolean }> {
  const slugs = [...new Set(items.map(i => i.slug).filter(Boolean))];
  const live = new Map<string, any>();
  const gone = new Set<string>();
  await Promise.all(slugs.map(async slug => {
    try { live.set(slug, await api.get<any>(`/api/products/${encodeURIComponent(slug)}`)); }
    catch (e: any) { if (e instanceof ApiError && e.status === 404) gone.add(slug); }
  }));
  let changed = false;
  const next: CartItem[] = [];
  for (const it of items) {
    if (gone.has(it.slug)) { changed = true; continue; }
    const p = live.get(it.slug);
    if (!p || Number(p.id) !== it.productId) { next.push(it); continue; }
    const stock = Math.floor(Number(p.stock));
    if (Number.isFinite(stock) && stock <= 0) { changed = true; continue; }
    const price = Number(p.price);
    const qty = Number.isFinite(stock) && stock > 0 ? Math.min(stock, Math.max(1, it.qty)) : it.qty;
    const updated: CartItem = { ...it, qty,
      price: Number.isFinite(price) && price >= 0 ? price : it.price,
      stock: Number.isFinite(stock) && stock > 0 ? stock : it.stock,
      name_en: p.name_en || it.name_en, name_bn: p.name_bn || it.name_bn,
      image: (Array.isArray(p.images) && p.images[0]) || it.image,
      cashback: Math.max(0, Number(p.cashback) || 0) };
    if (JSON.stringify(updated) !== JSON.stringify(it)) changed = true;
    next.push(updated);
  }
  return { items: next, changed };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => sanitizeCart(readStored('lnx_cart', [])));
  useEffect(() => { try { localStorage.setItem('lnx_cart', JSON.stringify(items)); } catch { /* storage full/blocked */ } }, [items]);
  const add: any = (item: any) => {
    const stock = Math.floor(Number(item?.stock));
    if (!Number.isFinite(stock) || stock <= 0) return; // never add out-of-stock / qty-0 lines
    const qty = Math.min(stock, Math.max(1, Math.floor(Number(item.qty)) || 1));
    setItems(prev => {
      const k = cartItemKey(item);
      const found = prev.find(p => vkey(p) === k);
      if (found) {
        return prev.map(p => (vkey(p) === k
          ? { ...p, ...item, stock, qty: Math.min(stock, p.qty + qty) } : p));
      }
      return [...prev, { ...item, stock, qty }];
    });
  };
  const setQty = (productId: number, key: string, qty: number) => {
    setItems(prev => prev.flatMap(p => {
      if (vkey(p) !== productId + '|' + key) return [p];
      if (!(p.stock > 0)) return []; // stale out-of-stock line
      return [{ ...p, qty: Math.max(1, Math.min(p.stock, Math.floor(qty) || 1)) }];
    }));
  };
  const remove = (productId: number, key: string) => setItems(prev => prev.filter(p => vkey(p) !== productId + '|' + key));
  const removeMany = (keys: string[]) => { const drop = new Set(keys); setItems(prev => prev.filter(p => !drop.has(vkey(p)))); };
  const replaceItems = (next: CartItem[]) => setItems(sanitizeCart(next));
  const clear = () => setItems([]);
  const count = useMemo(() => items.reduce((s, i) => s + i.qty, 0), [items]);
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.qty * i.price, 0), [items]);
  return <CartCtx.Provider value={{ items, count, subtotal, add, setQty, remove, removeMany, replaceItems, clear }}>{children}</CartCtx.Provider>;
}
export const useCart = () => useContext(CartCtx);

/* ------------------------------------------------------------------ */
/* WISHLIST                                                            */
/* ------------------------------------------------------------------ */
const WishCtx = createContext<{
  ids: number[]; toggle: (id: number) => boolean; has: (id: number) => boolean;
}>({ ids: [], toggle: () => false, has: () => false });

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<number[]>(() => {
    const raw = readStored<any>('lnx_wish', []);
    return Array.isArray(raw) ? [...new Set(raw.map(Number).filter(n => Number.isFinite(n) && n > 0))] : [];
  });
  useEffect(() => { try { localStorage.setItem('lnx_wish', JSON.stringify(ids)); } catch { /* ignore */ } }, [ids]);
  const toggle = (id: number) => {
    let added = false;
    setIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      added = true; return [...prev, id];
    });
    return added;
  };
  const has = (id: number) => ids.includes(id);
  return <WishCtx.Provider value={{ ids, toggle, has }}>{children}</WishCtx.Provider>;
}
export const useWishlist = () => useContext(WishCtx);

/* ------------------------------------------------------------------ */
/* RECENTLY VIEWED                                                     */
/* ------------------------------------------------------------------ */
export function pushRecent(slug: string) {
  try {
    const raw = JSON.parse(localStorage.getItem('lnx_recent') || '[]');
    const list: string[] = Array.isArray(raw) ? raw.filter(x => typeof x === 'string') : [];
    const next = [slug, ...list.filter(s => s !== slug)].slice(0, 12);
    localStorage.setItem('lnx_recent', JSON.stringify(next));
  } catch { /* ignore */ }
}
export function getRecent(): string[] {
  try { const raw = JSON.parse(localStorage.getItem('lnx_recent') || '[]');
    return Array.isArray(raw) ? raw.filter(x => typeof x === 'string') : []; } catch { return []; }
}

export { ApiError };
