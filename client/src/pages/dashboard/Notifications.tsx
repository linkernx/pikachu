import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api, timeAgo } from '../../lib/api';
import { useLang } from '../../i18n';
import { Spinner } from '../../components/ui';

export default function Notifications() {
  const { t, pick, lang } = useLang();
  const [list, setList] = useState<any[] | null>(null);

  const load = () => api.get('/api/notifications').then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const readAll = async () => { await api.post('/api/notifications/read-all'); load(); };
  const open = async (n: any) => {
    if (!n.is_read) { await api.post(`/api/notifications/${n.id}/read`); load(); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-xl font-extrabold text-[#0f1111]"><Bell size={20} className="text-[#007185]" /> {t('dash.notifications')}</h1>
        <button onClick={readAll} className="flex items-center gap-1.5 rounded-xl border border-[#d5d9d9] px-3 py-2 text-[11.5px] font-bold text-[#565959] hover:bg-[#eaeded]">
          <CheckCheck size={14} /> {t('dash.markAllRead')}
        </button>
      </div>
      {list === null ? <Spinner /> : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#d5d9d9] py-12 text-center text-[12.5px] text-[#767676]">{t('dash.noNotifs')}</p>
      ) : (
        <div className="space-y-2">
          {list.map(n => {
            const inner = (
              <div className={`rounded-2xl border p-3.5 shadow-card transition hover:shadow-lift ${n.is_read ? 'border-[#d5d9d9] bg-white' : 'border-[#d5d9d9] bg-[#eaeded]/40'}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-[13px] font-bold ${n.is_read ? 'text-[#37475a]' : 'text-[#0f1111]'}`}>{pick(n, 'title')}</p>
                  <span className="shrink-0 text-[10px] text-[#767676]">{timeAgo(n.created_at, lang)}</span>
                </div>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[#565959]">{pick(n, 'body')}</p>
              </div>
            );
            return n.link ? <Link key={n.id} to={n.link} onClick={() => open(n)} className="block">{inner}</Link> : <div key={n.id} onClick={() => open(n)}>{inner}</div>;
          })}
        </div>
      )}
    </div>
  );
}
