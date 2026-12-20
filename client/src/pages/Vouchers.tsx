import React, { useEffect, useState } from 'react';
import { Copy, TicketPercent } from 'lucide-react';
import { api, voucherValue } from '../lib/api';
import { useLang } from '../i18n';
import { EmptyState, Spinner } from '../components/ui';
import { fmtDate } from '../lib/api';

interface V { id: number; code: string; title_en: string; title_bn: string; desc_en: string; desc_bn: string; discount_pct: number; discount_amount?: number; min_spend: number; expires_at: string }

export default function Vouchers({ embedded = false }: { embedded?: boolean }) {
  const { t, pick, lang } = useLang();
  const [list, setList] = useState<V[] | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    api.get<any>('/api/home').then(d => {
      const s = d.sections.find((x: any) => x.kind === 'vouchers');
      setList(s?.items || []);
    }).catch(() => setList([]));
  }, []);
  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    setCopied(code); setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className={embedded ? "" : "container-app py-8"}>
      <h1 className="text-xl font-extrabold tracking-tight text-[#17323a] sm:text-2xl">{t('nav.vouchers')}</h1>
      <p className="mt-1 text-[13px] text-[#52666a]">{lang === 'bn' ? 'চেকআউটে ভাউচার কোড প্রয়োগ করুন। ডিরেক্ট স্টোর অর্ডারে প্রযোজ্য।' : 'Apply a voucher code at checkout. Valid on RibhLife Shops orders.'}</p>
      <div className="mt-5">
        {list === null ? <Spinner /> : list.length === 0 ? (
          <EmptyState icon={<TicketPercent size={22} />} title={t('shop.noResults')} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map(v => (
              <div key={v.id} className="relative overflow-hidden rounded-2xl border border-dashed border-[#d9e3df] bg-gradient-to-br from-[#eef4f3] to-white p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-2xl font-extrabold text-[#065f56]">{voucherValue(v)} <span className="text-sm font-bold">{t('c.off')}</span></p>
                    <p className="mt-1 text-[13px] font-bold text-[#17323a]">{pick(v, 'title')}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#52666a]">{pick(v, 'desc')}</p>
                  </div>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0b3436] text-white"><TicketPercent size={19} /></span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#d9e3df] bg-white/80 p-2">
                  <code className="text-[13px] font-extrabold tracking-widest text-[#065f56]">{v.code}</code>
                  <button onClick={() => copy(v.code)} className="flex items-center gap-1 rounded-lg bg-[#0b3436] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#087f72]">
                    <Copy size={12} /> {copied === v.code ? t('c.copied') : t('c.copy')}
                  </button>
                </div>
                <p className="mt-2 text-[10.5px] text-[#6b7f83]">
                  {lang === 'bn' ? 'সর্বনিম্ন' : 'Min'} ৳{v.min_spend}{v.expires_at ? ` · ${lang === 'bn' ? 'মেয়াদ' : 'Expires'} ${fmtDate(v.expires_at, lang)}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
