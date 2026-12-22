import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Mail, Search, Ticket, Truck } from 'lucide-react';
import { useLang } from '../i18n';
import { useSite } from '../lib/site';
import { api, fmtDate } from '../lib/api';
import { useAuth } from '../lib/store';

/* Reference: help & support design (16957_15_e8bk).
   Honest channels only: support ticket + email. No fake live chat,
   no fake hotline, no cashback promise while cashback is off. */
export default function Help() {
  const { lang, fmt } = useLang();
  const bn = lang === 'bn';
  const site = useSite();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(0);
  const { user } = useAuth();
  const [tickets, setTickets] = useState<any[] | null>(null);
  useEffect(() => {
    if (!user) { setTickets(null); return; }
    api.get('/api/support/tickets').then((r: any) => setTickets(Array.isArray(r) ? r : r.tickets || [])).catch(() => setTickets([]));
  }, [user?.id]); // eslint-disable-line
  const dDhaka = site?.settings.delivery_dhaka ?? 0;
  const dOut = site?.settings.delivery_outside ?? 0;
  const minW = site?.settings.min_withdrawal ?? 500;
  const retDays = site?.settings.return_period_days ?? 7;

  const faqs = useMemo(() => [
    {
      q: bn ? 'পাবলিশার হিসেবে কমিশন কীভাবে পাবো?' : 'How do I earn commission as a RibhLife Publisher?',
      a: bn
        ? 'আলাদা পাবলিশার ওয়েবসাইটে লগইন করে নিজের লিংক বা কুপন দিয়ে বিক্রি করুন। পণ্য ডেলিভারি হওয়ার পর ও রিটার্ন সময় শেষ হলে আয় ওয়ালেটে যোগ হয়। বিস্তারিত প্যানেলের ভিতরে দেখা যায়।'
        : 'Log in on the separate publisher website and sell with your own link or coupon. Earnings are credited to your wallet after delivery and the return period. Details are inside the publisher panel.',
    },
    {
      q: bn ? 'ডেলিভারি পেতে কতদিন লাগে?' : 'How long does delivery take across Bangladesh?',
      a: bn
        ? `সাধারণত ২–৩ কর্মদিবস। ঢাকার ভিতরে ডেলিভারি চার্জ ${dDhaka === 0 ? 'ফ্রি' : fmt(dDhaka)}, ঢাকার বাইরে ${dOut === 0 ? 'ফ্রি' : fmt(dOut)}।`
        : `Usually 2–3 working days. Delivery charge inside Dhaka: ${dDhaka === 0 ? 'Free' : fmt(dDhaka)}, outside Dhaka: ${dOut === 0 ? 'Free' : fmt(dOut)}.`,
    },
    {
      q: bn ? 'আমার অর্ডার কীভাবে ট্র্যাক করবো?' : 'How to track my order?',
      a: bn
        ? 'লগইন করে ড্যাশবোর্ডের "আমার অর্ডার" থেকে অর্ডারে ঢুকলেই ধাপে ধাপে অবস্থা দেখতে পাবেন।'
        : 'Log in and open your order from Dashboard → My Orders to see each step of its status.',
    },
    {
      q: bn ? 'রিটার্ন ও রিফান্ডের নিয়ম কী?' : 'What is the return and refund policy?',
      a: bn
        ? `পণ্যে সমস্যা থাকলে ডেলিভারির ${retDays} দিনের মধ্যে সাপোর্ট টিকিট খুলুন। যাচাইয়ের পর রিটার্ন/রিফান্ড প্রক্রিয়া শুরু হবে।`
        : `If there is a problem with a product, open a support ticket within ${retDays} days of delivery. Return/refund starts after verification.`,
    },
    {
      q: bn ? 'ওয়ালেটের টাকা কীভাবে তুলবো?' : 'How can I cash out my wallet earnings?',
      a: bn
        ? `সর্বনিম্ন ${fmt(minW)} হলে ড্যাশবোর্ডের ওয়ালেট থেকে bKash বা Rocket নম্বরে উত্তোলনের আবেদন করা যায়।`
        : `From ${fmt(minW)}, you can request a withdrawal from your dashboard wallet to your bKash or Rocket number.`,
    },
    {
      q: bn ? 'কাস্টমার ক্যাশব্যাক কি এখন চালু আছে?' : 'Is customer cashback available now?',
      a: bn
        ? 'না, কাস্টমার ক্যাশব্যাক এখন বন্ধ আছে। আগের ব্যালেন্স ও ইতিহাস ওয়ালেটে ঠিক আছে।'
        : 'No, customer cashback is currently off. Your existing balance and history remain in your wallet.',
    },
  ], [bn, dDhaka, dOut, minW, retDays]); // eslint-disable-line

  const list = faqs.filter(f => !q.trim() || (f.q + ' ' + f.a).toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="container-app py-8" style={{ maxWidth: 980 }}>
      <h1 className="text-2xl font-black tracking-tight text-[#0b3436] sm:text-3xl">
        {bn ? 'সহায়তা কেন্দ্র' : 'Help & Support Center'}
      </h1>
      <p className="mt-1 text-[13px] text-[#5f7269]">
        {bn ? 'প্রশ্ন আছে? নিচের উত্তরগুলো দেখুন, অথবা সাপোর্ট টিকিট খুলুন।' : 'Have questions or need assistance? Browse our FAQs or open a support ticket.'}
      </p>

      <div className="mt-5 rounded-3xl border border-[#cdeadd] bg-gradient-to-br from-[#e8f6f3] to-white p-5 text-center sm:p-7">
        <h2 className="text-[17px] font-black text-[#0b3436]">{bn ? 'আজ আপনাকে কীভাবে সাহায্য করতে পারি?' : 'How can we help you today?'}</h2>
        <label className="mx-auto mt-4 flex max-w-[560px] items-center gap-2 rounded-xl border border-[#cdeadd] bg-white p-1.5 pl-3.5 shadow-sm">
          <input value={q} onChange={e => setQ(e.target.value)}
            placeholder={bn ? 'বিষয়, অর্ডারের সমস্যা বা পাবলিশার গাইড খুঁজুন…' : 'Search for topics, order issues, or publisher guides…'}
            className="w-full bg-transparent text-[13px] outline-none" />
          <span className="grid h-9 w-10 shrink-0 place-items-center rounded-lg bg-[#0a9d6c] text-white"><Search size={16} /></span>
        </label>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-sm">
          <Ticket size={20} className="text-[#087f72]" />
          <h3 className="mt-2 text-[14px] font-extrabold text-[#0b3436]">{bn ? 'সাপোর্ট টিকিট খুলুন' : 'Open a Ticket'}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#5f7269]">{bn ? 'অর্ডার, রিটার্ন বা পেমেন্টের সমস্যার জন্য টিকিট তৈরি করুন।' : 'Create a support ticket for order, return, or payment issues.'}</p>
          <Link to="/dashboard/support" className="mt-3 block rounded-xl bg-[#0a9d6c] py-2.5 text-center text-[12.5px] font-extrabold text-white hover:bg-[#087f72]">
            {bn ? 'টিকিট তৈরি করুন' : 'Create Ticket'}
          </Link>
        </div>
        <div className="rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-sm">
          <Mail size={20} className="text-[#087f72]" />
          <h3 className="mt-2 text-[14px] font-extrabold text-[#0b3436]">{bn ? 'ইমেইল সাপোর্ট' : 'Email Support'}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#5f7269]">{bn ? 'আমাদের টিমকে সরাসরি ইমেইল করুন।' : 'Email our team directly.'}</p>
          <a href="mailto:ribhlife@gmail.com" className="mt-3 block rounded-xl border border-[#087f72]/50 py-2.5 text-center text-[12.5px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
            ribhlife@gmail.com
          </a>
        </div>
        <div className="rounded-2xl border border-[#dce8e6] bg-white p-4 shadow-sm">
          <Truck size={20} className="text-[#087f72]" />
          <h3 className="mt-2 text-[14px] font-extrabold text-[#0b3436]">{bn ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order'}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#5f7269]">{bn ? 'আপনার অর্ডারের সর্বশেষ অবস্থা দেখুন।' : 'See the latest status of your order.'}</p>
          <Link to="/dashboard/orders" className="mt-3 block rounded-xl border border-[#087f72]/50 py-2.5 text-center text-[12.5px] font-extrabold text-[#087f72] hover:bg-[#e8f6f3]">
            {bn ? 'আমার অর্ডার' : 'My Orders'}
          </Link>
        </div>
      </div>

      <h2 className="mt-7 text-[16px] font-black text-[#0b3436]">{bn ? 'সাধারণ প্রশ্ন' : 'Frequently Asked Questions'}</h2>
      <div className="mt-3 divide-y divide-[#e3efec] rounded-2xl border border-[#dce8e6] bg-white shadow-sm">
        {list.length === 0 ? (
          <p className="p-5 text-center text-[13px] font-semibold text-[#5f7269]">{bn ? 'কোনো উত্তর পাওয়া যায়নি — সাপোর্ট টিকিট খুলুন।' : 'No matching answer — please open a support ticket.'}</p>
        ) : list.map((f, i) => (
          <div key={f.q}>
            <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left">
              <span className="text-[13.5px] font-extrabold text-[#0b3436]">{f.q}</span>
              <ChevronDown size={16} className={`shrink-0 text-[#087f72] transition ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p className="px-4 pb-4 text-[12.5px] leading-relaxed text-[#5f7269]">{f.a}</p>}
          </div>
        ))}
      </div>

      {/* Reference: My Recent Support Tickets — real tickets only */}
      <h2 className="mt-7 text-[16px] font-black text-[#0b3436]">{bn ? 'আমার সাম্প্রতিক সাপোর্ট টিকিট' : 'My Recent Support Tickets'}</h2>
      <div className="mt-3 overflow-hidden rounded-2xl border border-[#dce8e6] bg-white shadow-sm">
        {!user ? (
          <p className="p-5 text-center text-[13px] font-semibold text-[#5f7269]">
            {bn ? 'আপনার টিকিট দেখতে ' : 'Please '}
            <Link to="/login?next=/help" className="font-extrabold text-[#087f72] hover:underline">{bn ? 'লগইন করুন' : 'log in'}</Link>
            {bn ? '।' : ' to see your tickets.'}
          </p>
        ) : tickets === null ? (
          <p className="p-5 text-center text-[13px] font-semibold text-[#5f7269]">{bn ? 'লোড হচ্ছে…' : 'Loading…'}</p>
        ) : tickets.length === 0 ? (
          <p className="p-5 text-center text-[13px] font-semibold text-[#5f7269]">{bn ? 'এখনো কোনো সাপোর্ট টিকিট নেই।' : 'No support tickets yet.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[12.5px]">
              <thead><tr className="border-b border-[#eef3f0] text-[11px] uppercase tracking-wide text-[#7d8f86]">
                <th className="px-4 py-3 font-bold">{bn ? 'টিকিট' : 'Ticket'}</th>
                <th className="px-3 py-3 font-bold">{bn ? 'বিষয়' : 'Subject'}</th>
                <th className="px-3 py-3 font-bold">{bn ? 'তারিখ' : 'Date'}</th>
                <th className="px-4 py-3 font-bold">{bn ? 'অবস্থা' : 'Status'}</th>
              </tr></thead>
              <tbody>
                {tickets.slice(0, 5).map((tk: any) => (
                  <tr key={tk.id} className="border-b border-[#f4f8f5] last:border-0">
                    <td className="px-4 py-3 font-extrabold text-[#0b3436]">#{tk.code}</td>
                    <td className="max-w-[260px] truncate px-3 py-3 font-semibold text-[#47665a]">
                      <Link to="/dashboard/support" className="hover:text-[#087f72] hover:underline">{tk.subject}{tk.order_code ? ` · ${tk.order_code}` : ''}</Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[#5f7269]">{fmtDate(tk.created_at, lang)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${tk.status === 'resolved' || tk.status === 'closed' ? 'bg-[#e8f6f3] text-[#087f72]' : 'bg-[#fff7e8] text-[#8a6d1a]'}`}>
                        {({ open: bn ? 'খোলা' : 'Open', pending_customer: bn ? 'সাপোর্ট উত্তর দিয়েছে' : 'Support replied', resolved: bn ? 'সমাধান হয়েছে' : 'Resolved', closed: bn ? 'বন্ধ' : 'Closed' } as Record<string, string>)[tk.status] || tk.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
