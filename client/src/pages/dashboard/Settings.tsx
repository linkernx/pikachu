import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, Globe, Headset, IdCard, MapPin, ShieldCheck } from 'lucide-react';
import { useLang } from '../../i18n';
import { useAuth } from '../../lib/store';

export default function Settings() {
  const { lang, setLang } = useLang(); const bn = lang === 'bn'; const { user } = useAuth();
  const rows = [
    { to:'/dashboard/profile', icon:IdCard, title:bn?'প্রোফাইল':'Profile', sub:bn?'নাম, ফোন ও পেমেন্ট নম্বর':'Name, phone and payment numbers' },
    { to:'/dashboard/security', icon:ShieldCheck, title:bn?'নিরাপত্তা':'Security', sub:bn?'পাসওয়ার্ড ও ইমেইল যাচাই':'Password and email verification' },
    { to:'/dashboard/addresses', icon:MapPin, title:bn?'ঠিকানা বই':'Address Book', sub:bn?'শিপিং ও বিলিং ঠিকানা':'Shipping and billing addresses' },
    { to:'/dashboard/notifications', icon:Bell, title:bn?'নোটিফিকেশন':'Notifications', sub:bn?'অর্ডার ও অ্যাকাউন্ট আপডেট':'Order and account updates' },
    { to:'/dashboard/support', icon:Headset, title:bn?'কাস্টমার সাপোর্ট':'Customer Support', sub:bn?'সাহায্য ও অর্ডার সমস্যা':'Help and order issues' },
  ];
  return <div className="space-y-4">
    <div><h1 className="text-xl font-extrabold text-[#0b3436]">{bn?'অ্যাকাউন্ট সেটিংস':'Account Settings'}</h1>
    <p className="mt-1 text-[12.5px] text-[#5f7269]">{user?.full_name} · {user?.email}</p></div>
    <section className="rounded-2xl border border-[#dce8df] bg-white p-4 shadow-card sm:p-5">
      <h2 className="flex items-center gap-2 text-[14px] font-extrabold"><Globe size={16} className="text-[#087f72]"/>{bn?'ভাষা':'Language'}</h2>
      <div className="mt-3 flex gap-2">{(['bn','en'] as const).map(v=><button key={v} onClick={()=>setLang(v)} className={`rounded-xl px-4 py-2 text-[12.5px] font-bold ring-1 ${lang===v?'bg-[#087f72] text-white ring-[#087f72]':'bg-white text-[#5f7269] ring-[#dce8df]'}`}>{v==='bn'?'বাংলা':'English'}</button>)}</div>
    </section>
    <section className="divide-y divide-[#dce8df] overflow-hidden rounded-2xl border border-[#dce8df] bg-white shadow-card">
      {rows.map(r=><Link key={r.to} to={r.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-[#eef6f1]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e8f4f1] text-[#0e5c3f]"><r.icon size={17}/></span><span className="min-w-0 flex-1"><span className="block text-[13.5px] font-bold">{r.title}</span><span className="block text-[11.5px] text-[#7d8f86]">{r.sub}</span></span><ChevronRight size={17} className="text-[#b9ccc0]"/></Link>)}
    </section>
  </div>;
}
