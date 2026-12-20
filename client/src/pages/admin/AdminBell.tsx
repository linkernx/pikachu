import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import { useLang } from '../../i18n';

/* Admin order notifications (2026-12-10, Huzaif) — when a customer places
   an order, the server writes a notification row for every admin user, and
   this bell polls /api/notifications every 30s. Clicking a notification
   marks it read and opens that order in /admin/orders. */
export default function AdminBell() {
  const { t, pick, lang } = useLang();
  const [list, setList] = useState<any[] | null>(null);
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  const load = () => api.get('/api/notifications').then((r: any) => setList(Array.isArray(r) ? r : [])).catch(() => {});
  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  const unread = list ? list.filter((n: any) => !n.is_read).length : 0;

  const readAll = async () => { try { await api.post('/api/notifications/read-all'); } catch {} load(); };
  const openOne = async (n: any) => {
    if (!n.is_read) { try { await api.post(`/api/notifications/${n.id}/read`); } catch {} load(); }
    setOpen(false);
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)} aria-label={t('a.newOrders')}
        className="relative rounded-lg bg-[#f4f7f7] p-2 text-[#52666a] hover:bg-[#e6f4f1] hover:text-[#0b3436]">
        <Bell size={17} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-[#17323a]">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-[320px] max-w-[86vw] overflow-hidden rounded-2xl bg-white text-[#17323a] shadow-2xl ring-1 ring-[#17323a]/10">
            <div className="flex items-center justify-between border-b border-[#d9e3df] px-3.5 py-2.5">
              <p className="text-[12.5px] font-extrabold text-[#17323a]">{t('a.newOrders')}</p>
              <button onClick={readAll} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#52666a] hover:bg-[#e6f4f1]">
                <CheckCheck size={13} /> {t('dash.markAllRead')}
              </button>
            </div>
            <div className="max-h-[380px] overflow-y-auto">
              {list === null ? (
                <p className="px-3.5 py-8 text-center text-[12px] text-[#6b7f83]">…</p>
              ) : list.length === 0 ? (
                <p className="px-3.5 py-8 text-center text-[12px] text-[#6b7f83]">{t('a.noNotifications')}</p>
              ) : (
                list.slice(0, 8).map((n: any) => {
                  const inner = (
                    <div className={`border-b border-[#d9e3df] px-3.5 py-2.5 last:border-0 hover:bg-[#eef4f3] ${n.is_read ? '' : 'bg-[#eef4f3]/50'}`}>
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-[12.5px] font-bold ${n.is_read ? 'text-[#52666a]' : 'text-[#17323a]'}`}>{pick(n, 'title')}</p>
                        <span className="shrink-0 text-[10px] text-[#6b7f83]">{timeAgo(n.created_at, lang)}</span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#52666a]">{pick(n, 'body')}</p>
                    </div>
                  );
                  return n.link
                    ? <Link key={n.id} to={n.link} onClick={() => openOne(n)} className="block">{inner}</Link>
                    : <div key={n.id} onClick={() => openOne(n)} className="cursor-pointer">{inner}</div>;
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
