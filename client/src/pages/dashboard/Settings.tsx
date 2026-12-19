import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, Globe, Headset, IdCard, MapPin, ShieldCheck } from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';
import Profile from './Profile';
import Security from './Security';

export default function Settings() {
  const { lang, setLang } = useLang(); const bn = lang === 'bn'; const { user } = useAuth();
  const rows = [
    { to:'/dashboard/addresses', icon:MapPin, title:bn?'ঠিকানা বই':'Address Book', sub:bn?'শিপিং ও বিলিং ঠিকানা':'Shipping and billing addresses' },
    { to:'/dashboard/notifications', icon:Bell, title:bn?'নোটিফিকেশন':'Notifications', sub:bn?'অর্ডার ও অ্যাকাউন্ট আপডেট':'Order and account updates' },
    { to:'/dashboard/support', icon:Headset, title:bn?'কাস্টমার সাপোর্ট':'Customer Support', sub:bn?'সাহায্য ও অর্ডার সমস্যা':'Help and order issues' },
  ];
  return <div className="space-y-4">
    <div><h1 className="text-xl font-extrabold text-[#0f1111]">{bn?'অ্যাকাউন্ট সেটিংস':'Account Settings'}</h1>
    <p className="mt-1 text-[12.5px] text-[#565959]">{user?.full_name} · {user?.email}</p></div>
    <section className="rounded-2xl border border-[#d5d9d9] bg-white p-4 shadow-card sm:p-5">
      <h2 className="flex items-center gap-2 text-[14px] font-extrabold"><Globe size={16} className="text-[#007185]"/>{bn?'ভাষা':'Language'}</h2>
      <div className="mt-3 flex gap-2">{(['bn','en'] as const).map(v=><button key={v} onClick={()=>setLang(v)} className={`rounded-xl px-4 py-2 text-[12.5px] font-bold ring-1 ${lang===v?'bg-[#f08804] text-white ring-[#f08804]':'bg-white text-[#565959] ring-[#d5d9d9]'}`}>{v==='bn'?'বাংলা':'English'}</button>)}</div>
    </section>
    <section className="divide-y divide-[#d5d9d9] overflow-hidden rounded-2xl border border-[#d5d9d9] bg-white shadow-card">
      {rows.map(r=><Link key={r.to} to={r.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-[#eaeded]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#edfdff] text-[#232f3e]"><r.icon size={17}/></span><span className="min-w-0 flex-1"><span className="block text-[13.5px] font-bold">{r.title}</span><span className="block text-[11.5px] text-[#767676]">{r.sub}</span></span><ChevronRight size={17} className="text-[#aab7b8]"/></Link>)}
    </section>
    <Profile/><Security/>
  </div>;
}
