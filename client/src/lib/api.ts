export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, data: any) {
    super((data && (data.error || data.errors?.__all__)) || `Request failed (${status})`);
    this.status = status;
    this.data = data;
  }
}

/* Session (2026-12-21): the token lives ONLY in the HttpOnly cookie.
   It is never returned in JSON or stored in localStorage, so page
   scripts cannot read or leak it. Purge any legacy stored token. */
try { localStorage.removeItem('lnx_token'); } catch { /* storage unavailable */ }

async function request<T = any>(method: string, url: string, body?: any): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method,
    credentials: 'include', // send cookies too when the host allows them
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) throw new ApiError(res.status, data || {});
  return data as T;
}

export const api = {
  get: <T = any>(url: string) => request<T>('GET', url),
  post: <T = any>(url: string, body?: any) => request<T>('POST', url, body ?? {}),
  put: <T = any>(url: string, body?: any) => request<T>('PUT', url, body ?? {}),
  del: <T = any>(url: string) => request<T>('DELETE', url)
};

export const qs = (o: Record<string, any>) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export function timeAgo(dateStr: string, lang = 'en') {
  if (!dateStr) return '';
  const d = new Date(dateStr.replace(' ', 'T') + (dateStr.includes('Z') ? '' : 'Z'));
  const sec = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
  if (sec < 60) return lang === 'bn' ? 'এখন' : 'just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}${lang === 'bn' ? ' মিনিট' : 'm'}`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}${lang === 'bn' ? ' ঘণ্টা' : 'h'}`;
  if (sec < 2592000) return `${Math.floor(sec / 86400)}${lang === 'bn' ? ' দিন' : 'd'}`;
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDate(dateStr: string, lang = 'en') {
  if (!dateStr) return '—';
  const d = new Date(dateStr.replace(' ', 'T') + (dateStr.includes('Z') ? '' : 'Z'));
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * A voucher is either a flat money amount or a percentage.
 * One formatter so cards, the vouchers page and admin can never disagree.
 */
export function voucherValue(v: any): string {
  if (!v) return '';
  const amt = Number(v.discount_amount || 0);
  if (amt > 0) return `৳${amt.toLocaleString('en-US')}`;
  const pct = Number(v.discount_pct || 0);
  if (pct > 0) return `${pct}%`;
  return '';
}

/** Which discount model a voucher uses. */
export function voucherKind(v: any): 'amount' | 'pct' | 'none' {
  if (!v) return 'none';
  if (Number(v.discount_amount || 0) > 0) return 'amount';
  if (Number(v.discount_pct || 0) > 0) return 'pct';
  return 'none';
}

/** True when a voucher's expiry date is before today. */
export function voucherExpired(v: any): boolean {
  if (!v?.expires_at) return false;
  return String(v.expires_at).slice(0, 10) < new Date().toISOString().slice(0, 10);
}
