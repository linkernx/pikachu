import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, fmtDate } from '../../lib/api';
import { useLang } from '../../i18n';
import { useToast } from '../../lib/store';
import { Spinner, StatusChip } from '../../components/ui';
import { AdminHead, KPI, LoadError, Money } from './ui';
import { useFetch } from '../../lib/useFetch';
import Withdrawals from './Withdrawals';

export default function Cashback() {
  const { t, lang, fmt } = useLang();
  const { push } = useToast();
  const [tab, setTab] = useState<'ledger' | 'withdrawals'>('ledger');
  const { data: listData, error: listError, loading: listLoading, reload: reloadList } = useFetch<any[]>('/api/admin/cashback');
  const list = listData;

  const load = () => reloadList();

  const sync = async () => {
    // triggering a wallet read runs the idempotent settlement pass server-side
    await api.get('/api/wallet').catch(() => {});
    await load();
    push(t('a.syncedSub'));
  };

  const pending = (list || []).filter(x => x.status === 'pending').reduce((s, x) => s + x.amount, 0);
  const confirmed = (list || []).filter(x => x.status === 'confirmed').reduce((s, x) => s + x.amount, 0);
  const paid = (list || []).filter(x => x.status === 'paid').reduce((s, x) => s + x.amount, 0);

  const tabs = [
    ['ledger', lang === 'bn' ? 'ক্যাশব্যাক লেজার' : 'Cashback ledger'],
    ['withdrawals', lang === 'bn' ? 'উত্তোলন' : 'Withdrawals']
  ] as const;

  return (
    <div>
      <AdminHead title={t('a.cashback')} sub={lang === 'bn' ? 'ক্যাশব্যাক লেজার ও গ্রাহকের উত্তোলন — প্রতিটি লেনদেন অডিটেবল।' : 'Cashback ledger and customer withdrawals — every entry is auditable.'}
        actions={tab === 'ledger' ? <button onClick={sync} className="flex items-center gap-1.5 rounded-xl bg-[#087f72] px-4 py-2.5 text-[12px] font-bold text-white"><RefreshCw size={13} /> {lang === 'bn' ? 'সেটেলমেন্ট চালান' : 'Run settlement'}</button> : undefined} />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {tabs.map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`rounded-lg px-3 py-2 text-[11.5px] font-bold ${tab === v ? 'bg-[#087f72] text-white' : 'bg-white text-[#52666a] ring-1 ring-[#d9e3df]'}`}>{l}</button>
        ))}
      </div>

      {tab === 'withdrawals' ? <Withdrawals /> : (
      <>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KPI label={lang === 'bn' ? 'পেন্ডিং দায়' : 'Pending liability'} value={<Money n={pending} /> as any} tone="amber" />
        <KPI label={lang === 'bn' ? 'নিশ্চিত দায়' : 'Confirmed liability'} value={<Money n={confirmed} /> as any} tone="green" />
        <KPI label={lang === 'bn' ? 'পরিশোধিত' : 'Paid out'} value={<Money n={paid} /> as any} />
        <KPI label={lang === 'bn' ? 'মোট লেনদেন' : 'Transactions'} value={list?.length ?? '—'} />
      </div>

      {listLoading && !list ? <Spinner /> : listError && !list ? <LoadError error={listError} onRetry={reloadList} /> : (
        <div className="table-wrap">
          <table className="table min-w-[820px]">
            <thead><tr><th>#</th><th>{t('a.customers2')}</th><th>{t('w.source')}</th><th>{t('c.amount')}</th><th>{t('c.status')}</th><th>{t('c.date')}</th><th>{t('c.note')}</th></tr></thead>
            <tbody>
              {list.map(x => (
                <tr key={x.id}>
                  <td className="text-[11px] text-[#6b7f83]">{x.id}</td>
                  <td>
                    <p className="text-[12px] text-[#0b3436]">{x.full_name}</p>
                    <p className="text-[10px] text-[#6b7f83]">{x.email}</p>
                  </td>
                  <td><span className={`chip ${x.source_type === 'direct' ? 'bg-[#e6f4f1] text-[#17323a]' : x.source_type === 'affiliate' ? 'bg-[#fef8f2] text-[#065f56]' : 'bg-[#eef4f3] text-[#087f72]'}`}>{x.source_type} #{x.source_id}</span></td>
                  <td><Money n={x.amount} /></td>
                  <td><StatusChip status={x.status} /></td>
                  <td className="whitespace-nowrap text-[11px] text-[#6b7f83]">{fmtDate(x.created_at, lang)}</td>
                  <td className="max-w-[260px] text-[10.5px] leading-snug text-[#6b7f83]">{x.note}</td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-[12px] text-[#6b7f83]">—</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      </>
      )}
    </div>
  );
}
