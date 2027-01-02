import React, { useEffect, useState } from 'react';
import { Bookmark, ChevronDown, ChevronLeft, ChevronRight, Gift, MapPin, Menu, Search } from 'lucide-react';

/* Amazon homepage hubhuo copy (Huzaif 2027-01-01 v2: "Design ta to
   copy hoi nai" — v1 was only Amazon-coloured). Layout/proportions/
   colours match Amazon's homepage: 60px #131921 header (logo,
   Deliver to, All-dropdown search with #febd69 button, EN, Account &
   Lists, Returns & Orders, cart with orange count), 39px #232f3e
   sub-nav with hamburger All, full-bleed hero fading into #eaeded
   with white cards overlapping it, sharp white cards (21px bold
   title, #007185 link), Back-to-top footer with link columns.
   SCOUTfinds branding instead of Amazon logo/name; every header
   block maps to a real RibhLife function. No invented price, rating,
   review or product photo. Disclosure + #ad under the sub-nav. */

type UsaProduct = { id?: number; name: string; category: string; section: string; image_url: string; description: string; href: string };
type UsaBanner = { id: number; title: string; subtitle: string; image_url: string; link_url: string };
type UsaSettings = { announcement?: string; gifts_title?: string; category_images?: Record<string, string> };
const FALLBACK: UsaProduct[] = [
  { name: 'Yeokou Sherpa Hoodie', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/hoodie.webp', description: '', href: 'https://link.amazon/B06ISNFNp' },
  { name: 'EverFoams Slippers', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/slippers.webp', description: '', href: 'https://link.amazon/B03kcuKXj' },
  { name: 'Queen Comforter Set Black 7 Piece', category: 'Home Finds', section: 'amazon', image_url: '/amazon-finds-img/amazon-queen-comforter-set-black.webp', description: 'A black queen comforter set with sheets and shams for a cozy bed in a bag.', href: 'https://link.amazon/B0g3Me83P' },
  { name: 'Wearable Blanket Hoodie Black', category: 'Fashion Finds', section: 'amazon', image_url: '/amazon-finds-img/amazon-wearable-blanket-hoodie-black.webp', description: 'A warm oversized flannel hooded blanket with sleeves and a giant front pocket for cozy days at home.', href: 'https://link.amazon/B0a9QF5XF' },
];

const USA_STYLE = `
@keyframes usaPulse{0%,100%{box-shadow:0 0 0 3px rgba(255,164,28,.95)}50%{box-shadow:0 0 0 8px rgba(255,164,28,.30)}}
.usa-highlight{animation:usaPulse 1.1s ease-in-out 4;border-color:#ffa41c!important;scroll-margin-top:130px}
.usa-navlink{border:1px solid transparent;border-radius:2px}
.usa-navlink:hover{border-color:#fff}
.usa-subnav::-webkit-scrollbar{display:none}
@media(prefers-reduced-motion:reduce){.usa-highlight{animation:none;box-shadow:0 0 0 3px rgba(255,164,28,.95)}}
`;
const CTA_BTN = 'mx-auto mt-2 flex h-8 w-full items-center justify-center whitespace-nowrap rounded-full border border-[#fcd200] bg-[#ffd814] px-3 text-[12px] font-medium leading-none text-[#0f1111] shadow-[0_2px_5px_rgba(213,217,217,.5)] outline-none transition hover:bg-[#f7ca00] focus-visible:ring-2 focus-visible:ring-[#007185] active:bg-[#f0b800] sm:text-[13px]';
const badgeFor = (x: UsaProduct, i: number) => {
  const c = (x.category + ' ' + x.name).toLowerCase();
  if (c.includes('gift')) return 'Gift Idea';
  if (c.includes('kitchen')) return 'Practical Pick';
  if (c.includes('home')) return 'Home Upgrade';
  if (i === 0) return 'Top Pick';
  return 'Cozy Pick';
};
const giftGroup = (x: UsaProduct) => {
  const c = (x.category + ' ' + x.name).toLowerCase();
  if (/gift|beauty|hoodie|slipper|fashion|women/.test(c)) return 'For Her';
  return 'Cozy & Home';
};

const slugifyUsa = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const usaTargetFromUrl = () => {
  try {
    const u = new URL(window.location.href);
    const m = u.pathname.match(/^\/(?:usa|amazon-finds)\/p\/([^/]+)/);
    const raw = m ? decodeURIComponent(m[1]) : (u.searchParams.get('product') || u.searchParams.get('p') || '');
    return slugifyUsa(raw);
  } catch { return ''; }
};
const findUsaProduct = (list: UsaProduct[], target: string) => {
  if (!target) return undefined;
  return list.find(x => slugifyUsa(x.name) === target)
    || list.find(x => x.id != null && String(x.id) === target)
    || list.find(x => slugifyUsa(x.name).includes(target))
    || list.find(x => slugifyUsa(x.name).length > 3 && target.includes(slugifyUsa(x.name)));
};

/* Full-bleed hero like Amazon's homepage banner: image fills the
   width, bottom fades into the #eaeded page background, tall white
   arrow buttons at the sides, content cards overlap the fade. */
function HeroCarousel({ dbBanners }: { dbBanners?: UsaBanner[] }) {
  const fallbackSlides = [
    { line1: 'Cozy finds for every home', line2: 'Shop kitchen, home & fashion picks', img: '/amazon-finds-img/hero.webp', href: '#top-picks' },
    { line1: 'Kitchen finds that save space', line2: 'Organization picks for small kitchens', img: '/amazon-finds-img/kitchen.webp', href: '#top-picks' },
    { line1: 'Gift finds people actually use', line2: 'Curated ideas, ready to choose', img: '/amazon-finds-img/beauty-gift.webp', href: '#gifts' },
  ];
  const slides = dbBanners && dbBanners.length ? dbBanners.map(b => ({
    line1: b.title, line2: b.subtitle || '', img: b.image_url || '/amazon-finds-img/hero.webp',
    href: b.link_url || '#top-picks',
  })) : fallbackSlides;
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setInterval(() => setIdx(i => (i + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  useEffect(() => { if (idx >= slides.length) setIdx(0); }, [slides.length, idx]);
  let touchX = 0;
  const sl = slides[Math.min(idx, slides.length - 1)];
  return (
    <section className="relative w-full overflow-hidden" aria-roledescription="carousel" aria-label="SCOUTfinds banners"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={e => { touchX = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 40) setIdx(i => (i + (dx < 0 ? 1 : slides.length - 1)) % slides.length); setPaused(false); }}>
      <div className="relative h-[300px] w-full sm:h-[420px] lg:h-[600px]">
        <a href={sl.href} {...(/^https:\/\//.test(sl.href) ? { target: '_blank', rel: 'nofollow sponsored noopener noreferrer' } : {})}
          className="block h-full w-full" aria-label={`${sl.line1} ${sl.line2}`}>
          <img key={sl.img} src={sl.img} alt={sl.line1} className="h-full w-full object-cover object-[72%_center] lg:object-top" loading="eager" />
          <span className="absolute inset-y-0 left-0 flex w-[78%] flex-col justify-start bg-gradient-to-r from-white/85 via-white/45 to-transparent px-4 pt-6 sm:w-[55%] sm:px-10 sm:pt-12 lg:px-14">
            <h1 className="max-w-[520px] text-[24px] font-bold leading-[1.15] text-[#0f1111] sm:text-[40px] lg:text-[48px]">{sl.line1}</h1>
            {sl.line2 && <span className="mt-2 max-w-[440px] text-[14px] leading-snug text-[#0f1111] sm:text-[18px]">{sl.line2}</span>}
          </span>
        </a>
        {/* fade into page background, Amazon style */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#eaeded] via-[#eaeded]/55 to-transparent" />
      </div>
      <button onClick={() => setIdx((idx + slides.length - 1) % slides.length)} aria-label="Previous banner"
        className="absolute left-0 top-0 z-20 hidden h-[250px] w-[84px] items-start justify-center rounded-[3px] border-2 border-transparent pt-4 text-[#0f1111] outline-none transition hover:border-[#007185] focus-visible:border-[#007185] sm:flex lg:h-[300px]">
        <span className="rounded-[3px] bg-white/90 px-1.5 py-4 shadow"><ChevronLeft size={26} /></span>
      </button>
      <button onClick={() => setIdx((idx + 1) % slides.length)} aria-label="Next banner"
        className="absolute right-0 top-0 z-20 hidden h-[250px] w-[84px] items-start justify-center rounded-[3px] border-2 border-transparent pt-4 text-[#0f1111] outline-none transition hover:border-[#007185] focus-visible:border-[#007185] sm:flex lg:h-[300px]">
        <span className="rounded-[3px] bg-white/90 px-1.5 py-4 shadow"><ChevronRight size={26} /></span>
      </button>
    </section>
  );
}

function ProductCard({ x, i, highlighted, main, saved, onToggleSave }: { x: UsaProduct; i: number; highlighted: boolean; main?: boolean; saved?: boolean; onToggleSave?: (x: UsaProduct) => void }) {
  return (
    <article
      {...(main ? { 'data-usa-main': slugifyUsa(x.name) } : {})}
      data-usa-product={slugifyUsa(x.name)}
      className={`flex h-full flex-col border border-[#d5d9d9] bg-white p-3 ${highlighted ? 'usa-highlight' : ''}`}>
      <span className="relative block bg-white">
        {x.image_url
          ? <img src={x.image_url} alt={x.name} className="aspect-square w-full object-contain" loading="lazy" />
          : <span className="grid aspect-square w-full place-items-center bg-[#f7f7f7] px-3 text-center text-[12px] font-bold leading-snug text-[#565959]">{x.name}</span>}
        {highlighted && <span className="absolute left-0 top-0 rounded-[3px] bg-[#cc0c39] px-2 py-0.5 text-[10px] font-bold text-white">You selected this</span>}
      </span>
      <p className="mt-2 text-[11px] leading-tight text-[#565959]">{x.category} · {badgeFor(x, i)}</p>
      <h3 className="mt-0.5 line-clamp-2 min-h-[40px] text-[14px] font-normal leading-snug text-[#0f1111] sm:text-[16px]">{x.name}</h3>
      <a href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer"
        aria-label={`See on Amazon: ${x.name}`} className={CTA_BTN}>See on Amazon</a>
      {onToggleSave && (
        <button onClick={() => onToggleSave(x)} aria-pressed={!!saved}
          className={`mt-1.5 flex items-center justify-center gap-1 rounded-full border py-1 text-[12px] transition ${saved ? 'border-[#e77600] bg-[#fef8f2] font-bold text-[#c7511f]' : 'border-[#d5d9d9] text-[#007185] hover:bg-[#f7f7f7]'}`}>
          <Bookmark size={13} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved to My Finds' : 'Save to My Finds'}
        </button>
      )}
      <p className="mt-1.5 text-center text-[10px] text-[#565959]">Paid link · price on Amazon</p>
    </article>
  );
}

/* Amazon homepage content card: sharp white card, 21px bold title,
   image area, #007185 link pinned bottom-left. */
function HomeCard({ title, linkLabel, onLink, href, children }: {
  title: string; linkLabel: string; onLink?: () => void; href?: string; children: React.ReactNode;
}) {
  const linkCls = 'mt-auto inline-block pt-3 text-[13px] text-[#007185] hover:text-[#c7511f] hover:underline';
  return (
    <section className="flex h-full flex-col bg-white px-5 pb-4 pt-5">
      <h2 className="mb-2.5 text-[21px] font-bold leading-[27px] text-[#0f1111]">{title}</h2>
      {children}
      {href
        ? <a href={href} className={linkCls}>{linkLabel}</a>
        : <button onClick={onLink} className={`${linkCls} text-left`}>{linkLabel}</button>}
    </section>
  );
}

export default function AmazonFinds() {
  const goBd = () => { try { localStorage.setItem('ribhlife_region', 'bd'); } catch {} };
  const [savedHrefs, setSavedHrefs] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('scoutfinds_my_finds') || '[]'); } catch { return []; }
  });
  const toggleSave = (x: UsaProduct) => setSavedHrefs(prev => {
    const next = prev.includes(x.href) ? prev.filter(h => h !== x.href) : [...prev, x.href];
    try { localStorage.setItem('scoutfinds_my_finds', JSON.stringify(next)); } catch {}
    return next;
  });
  const [email, setEmail] = useState('');
  const [emailMsg, setEmailMsg] = useState('');
  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      if (!r.ok) throw new Error();
      setEmailMsg('You are in. Weekly finds coming to your inbox.');
      setEmail('');
    } catch { setEmailMsg('Please enter a valid email address.'); }
  };
  const [dbProducts, setDbProducts] = useState<UsaProduct[] | null>(null);
  const [dbBanners, setDbBanners] = useState<UsaBanner[]>([]);
  const [usaSettings, setUsaSettings] = useState<UsaSettings>({});
  useEffect(() => {
    fetch('/api/usa/products').then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return;
        if (Array.isArray(d.products) && d.products.length) setDbProducts(d.products);
        if (Array.isArray(d.banners)) setDbBanners(d.banners);
        if (d.settings) setUsaSettings(d.settings);
      })
      .catch(() => { /* keep hardcoded fallback */ });
  }, []);
  const blockedBrand = new RegExp(['ali' + 'express', 'et' + 'sy', 'aw' + 'in'].join('|'), 'i');
  const all = (dbProducts || FALLBACK).filter(x => x.section === 'amazon' && !blockedBrand.test(`${x.name} ${x.description} ${x.href} ${x.image_url}`));
  const cleanBanners = dbBanners.filter(b => !blockedBrand.test(`${b.title} ${b.subtitle} ${b.image_url} ${b.link_url}`));
  const cleanAnnouncement = blockedBrand.test(usaSettings.announcement || '') ? '' : usaSettings.announcement;
  const cleanGiftsTitle = blockedBrand.test(usaSettings.gifts_title || '') ? '' : usaSettings.gifts_title;
  const [target] = useState(usaTargetFromUrl);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const categories = ['All', ...Array.from(new Set(all.map(x => x.category))).filter(Boolean)];
  const visible = all.filter(x =>
    (cat === 'All' || x.category === cat) &&
    (!query || (x.name + ' ' + x.category + ' ' + x.description).toLowerCase().includes(query.toLowerCase())));
  const ideaLists = [['January Home Reset', /pantry|storage|organizer|comforter|towel|slipper|hoodie/i], ['Kitchen Organization', /kitchen|pantry|chopper|egg|frother|skillet|scale|organizer/i], ['Cozy Winter', /hoodie|slipper|comforter|robe|blanket|towel/i], ['Small Apartment Finds', /storage|organizer|lamp|pantry|kitchen|comforter/i]].map(([title, re]: any) => ({ title, items: visible.filter(x => re.test(x.name + ' ' + x.category + ' ' + x.description)).slice(0, 6) })).filter(x => x.items.length);
  const targetProduct = findUsaProduct(all, target);
  const targetSlug = targetProduct ? slugifyUsa(targetProduct.name) : '';
  const hl = (x: UsaProduct) => !!targetSlug && slugifyUsa(x.name) === targetSlug;
  useEffect(() => {
    if (!targetSlug) return;
    document.title = targetProduct ? `${targetProduct.name} | SCOUTfinds` : 'SCOUTfinds — Amazon finds';
    const scroll = () => {
      const el = document.querySelector(`[data-usa-main="${targetSlug}"]`) || document.querySelector(`[data-usa-product="${targetSlug}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    const timers = [350, 1000, 1800].map(ms => setTimeout(scroll, ms));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetSlug, dbProducts]);

  const jumpToPicks = () => document.getElementById('top-picks')?.scrollIntoView({ behavior: 'smooth' });
  const pickCat = (c: string) => { setCat(c); jumpToPicks(); };
  const catImg = (label: string, fallback: string) => usaSettings.category_images?.[label] || fallback;
  const withImg = all.filter(x => x.image_url);
  const quad = (re: RegExp) => withImg.filter(x => re.test(x.name + ' ' + x.category)).slice(0, 4);

  const searchForm = (mobile: boolean) => (
    <form className={`flex h-10 min-w-0 overflow-hidden rounded-[4px] bg-white focus-within:ring-[3px] focus-within:ring-[#ff9900] ${mobile ? 'w-full' : 'flex-1'}`}
      onSubmit={e => { e.preventDefault(); jumpToPicks(); }}>
      {!mobile && (
        <label className="relative flex shrink-0 items-center border-r border-[#d5d9d9] bg-[#f3f3f3] pl-2 pr-1 text-[12px] text-[#555] hover:bg-[#dadada]">
          <select aria-label="Search category" value={cat} onChange={e => setCat(e.target.value)}
            className="max-w-[118px] cursor-pointer appearance-none bg-transparent pr-4 outline-none">
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <ChevronDown size={13} className="pointer-events-none absolute right-1 text-[#555]" />
        </label>
      )}
      <input value={query} onChange={e => setQuery(e.target.value)} aria-label="Search finds"
        placeholder="Search SCOUTfinds" className="min-w-0 flex-1 px-2.5 text-[15px] text-[#0f1111] outline-none placeholder:text-[#767676]" />
      <button type="submit" aria-label="Search" className="grid w-[45px] shrink-0 place-items-center bg-[#febd69] text-[#131921] transition hover:bg-[#f3a847]">
        <Search size={22} strokeWidth={2.2} />
      </button>
    </form>
  );

  const logo = (small?: boolean) => (
    <a href="/usa" aria-label="SCOUTfinds home" className="usa-navlink flex shrink-0 flex-col justify-center px-1.5 py-1 leading-none">
      <span className={`${small ? 'text-[19px]' : 'text-[22px]'} font-bold tracking-tight text-white`}>
        SCOUT<span className="text-[#febd69]">finds</span><span className="text-[12px] font-normal text-[#ccc]">.com</span>
      </span>
      <span className="mt-0.5 block h-[3px] w-[86%] rounded-full bg-[#f90]" aria-hidden="true" />
    </a>
  );


  return (
    <div className="min-h-screen overflow-x-hidden bg-[#eaeded] text-[#0f1111] antialiased"
      style={{ fontFamily: "'Amazon Ember',Arial,'Helvetica Neue',Helvetica,sans-serif" }}>
      <style>{USA_STYLE}</style>

      {/* ===== Amazon header ===== */}
      <header className="sticky top-0 z-40 bg-[#131921] text-white">
        {/* Desktop / tablet: 60px bar, blocks with hover border */}
        <div className="hidden h-[60px] items-stretch gap-0.5 px-2 py-[5px] md:flex lg:px-3">
          {logo()}
          <a href="/" onClick={goBd} className="usa-navlink hidden shrink-0 items-end gap-0.5 px-1.5 pb-1.5 pt-2 leading-tight lg:flex">
            <MapPin size={17} className="mb-0.5 text-white" />
            <span>
              <span className="block text-[12px] text-[#ccc]">Deliver to</span>
              <span className="block text-[14px] font-bold">Bangladesh</span>
            </span>
          </a>
          <div className="mx-1.5 flex min-w-0 flex-1 items-center">{searchForm(false)}</div>
          <span className="usa-navlink hidden shrink-0 items-end gap-0.5 px-1.5 pb-2 pt-2 leading-none xl:flex" aria-label="Language English">
            <span className="text-[14px] font-bold">EN</span>
            <ChevronDown size={13} className="text-[#a7acb2]" />
          </span>
          <a href="#my-finds" className="usa-navlink shrink-0 px-1.5 pb-1.5 pt-2 leading-tight">
            <span className="block text-[12px]">Saved items</span>
            <span className="flex items-center gap-0.5 text-[14px] font-bold">My Finds{savedHrefs.length ? ` (${savedHrefs.length})` : ''}</span>
          </a>
        </div>

        {/* Mobile: Amazon app header */}
        <div className="md:hidden">
          <div className="flex h-[52px] items-center gap-1 px-2">
            {logo(true)}
            <span className="ml-auto flex items-center gap-1">
              <a href="#my-finds" className="usa-navlink flex items-center gap-1 px-1.5 py-1.5 text-[13px]">
                <Bookmark size={15} /> My Finds{savedHrefs.length ? ` (${savedHrefs.length})` : ''}
              </a>
              </span>
          </div>
          <div className="px-2.5 pb-2">{searchForm(true)}</div>
        </div>

        {/* Sub-nav: 39px #232f3e, hamburger All first */}
        <div className="hidden bg-[#232f3e] md:block">
          <nav aria-label="Categories" className="usa-subnav flex h-[39px] items-center gap-0.5 overflow-x-auto whitespace-nowrap px-2 text-[14px] text-white [scrollbar-width:none] lg:px-3">
            <button onClick={() => pickCat('All')} className="usa-navlink flex shrink-0 items-center gap-1 px-2 py-1 font-bold">
              <Menu size={18} strokeWidth={2.4} /> All
            </button>
            {categories.filter(c => c !== 'All').map(c => (
              <button key={c} onClick={() => pickCat(c)} aria-pressed={cat === c}
                className={`usa-navlink shrink-0 px-2 py-1 ${cat === c ? 'font-bold text-[#febd69]' : ''}`}>{c}</button>
            ))}
            <a href="#islamic-books" className="usa-navlink shrink-0 px-2 py-1">Islamic Books</a>
            <a href="#idea-lists" className="usa-navlink shrink-0 px-2 py-1">Idea Lists</a>
            <a href="#gifts" className="usa-navlink shrink-0 px-2 py-1">Gift Ideas</a>
            <a href="/usa/blog" className="usa-navlink shrink-0 px-2 py-1">Blog</a>
            <span className="ml-auto hidden shrink-0 pl-4 font-bold xl:block">
              {cleanAnnouncement ? cleanAnnouncement.replace(/RibhLife|Ribhly/g, 'SCOUTfinds') : 'New finds every week'}
            </span>
          </nav>
        </div>

        {/* Mobile location strip + category scroll row (Amazon app) */}
        <div className="md:hidden">
          <a href="/" onClick={goBd} className="flex items-center gap-1 bg-[#37475a] px-3 py-2 text-[13px]">
            <MapPin size={15} /> Deliver to Bangladesh
          </a>
          <nav aria-label="Categories" className="usa-subnav flex items-center gap-1 overflow-x-auto whitespace-nowrap bg-white px-2 py-1.5 text-[13px] text-[#0f1111] shadow-[0_1px_2px_rgba(15,17,17,.15)] [scrollbar-width:none]">
            {categories.map(c => (
              <button key={c} onClick={() => pickCat(c)} aria-pressed={cat === c}
                className={`shrink-0 rounded-full border px-3 py-1 ${cat === c ? 'border-[#007185] bg-[#edfdff] font-bold text-[#007185]' : 'border-[#d5d9d9]'}`}>{c}</button>
            ))}
            <a href="#islamic-books" className="shrink-0 rounded-full border border-[#d5d9d9] px-3 py-1">Islamic Books</a>
            <a href="/usa/blog" className="shrink-0 rounded-full border border-[#d5d9d9] px-3 py-1">Blog</a>
          </nav>
        </div>
      </header>

      {/* Disclosure strip under sub-nav */}
      <p className="border-b border-[#d5d9d9] bg-white px-4 py-1.5 text-center text-[12px] leading-relaxed text-[#0f1111]">
        Reader-supported: As an Amazon Associate I earn from qualifying purchases, at no extra cost to you. <span className="font-bold">#ad</span>
      </p>

      <HeroCarousel dbBanners={cleanBanners} />

      {/* Cards overlapping the hero fade, Amazon homepage grid */}
      <div className="relative z-10 mx-auto w-full max-w-[1500px] px-2.5 sm:px-5">
        <div className="-mt-[120px] grid grid-cols-2 gap-2.5 sm:-mt-[190px] sm:gap-5 lg:-mt-[320px] lg:grid-cols-4">
          <HomeCard title="Shop by category" linkLabel="See all finds" onLink={() => pickCat('All')}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-3">
              {[['Kitchen Organization', '/amazon-finds-img/icon-kitchen.webp'], ['Home Finds', '/amazon-finds-img/icon-home.webp'], ['Fashion Finds', '/amazon-finds-img/icon-fashion.webp'], ['Islamic Books', '']].map(([label, img]) => {
                const src = catImg(label, img);
                const inner = (<>
                  {src
                    ? <span className="block aspect-[4/3] w-full overflow-hidden bg-white"><img src={src} alt={label} className="h-full w-full object-cover" loading="lazy" /></span>
                    : <span className="grid aspect-[4/3] w-full place-items-center bg-[#131921] px-1 text-center text-[13px] font-bold leading-snug text-[#febd69]">Islamic Books</span>}
                  <span className="block pt-1 text-[12px] leading-tight">{label}</span>
                </>);
                return label === 'Islamic Books'
                  ? <a key={label} href="#islamic-books" className="block">{inner}</a>
                  : <button key={label} onClick={() => pickCat(label)} className="block text-left">{inner}</button>;
              })}
            </div>
          </HomeCard>

          <HomeCard title="Islamic books, free trial" linkLabel="See Islamic books" href="#islamic-books">
            <a href="#islamic-books" className="block">
              <span className="grid aspect-[4/3] w-full place-items-center bg-[#131921] px-3 text-center">
                <span>
                  <span className="block text-[19px] font-bold leading-snug text-[#febd69] sm:text-[23px]">The Sealed Nectar</span>
                  <span className="mt-1 block text-[12.5px] text-[#eaeded]">Listen on Audible · Read on Kindle Unlimited</span>
                  <span className="mt-2 inline-block rounded-full bg-[#ffd814] px-3 py-1 text-[12px] font-medium text-[#0f1111]">Start free trial</span>
              </span>
              </span>
              <span className="block pt-1.5 text-[12px] text-[#565959]">Seerah &amp; Islamic titles · #ad</span>
            </a>
          </HomeCard>

          <HomeCard title="Kitchen favorites" linkLabel="Shop kitchen finds" onLink={() => pickCat(categories.includes('Kitchen Organization') ? 'Kitchen Organization' : 'All')}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-3">
              {(quad(/kitchen|pantry|organizer/i).length ? quad(/kitchen|pantry|organizer/i) : withImg.slice(0, 4)).map(x => (
                <a key={x.href + x.name} href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="block" aria-label={x.name}>
                  <span className="block aspect-[4/3] w-full overflow-hidden bg-white"><img src={x.image_url} alt={x.name} className="h-full w-full object-contain" loading="lazy" /></span>
                  <span className="line-clamp-1 block pt-1 text-[12px] leading-tight">{x.name}</span>
                </a>
              ))}
            </div>
          </HomeCard>

          <HomeCard title="Gift ideas" linkLabel="See gift ideas" href="#gifts">
            <a href="#gifts" className="block">
              <span className="block aspect-[4/3] w-full overflow-hidden bg-white">
                <img src="/amazon-finds-img/gift.webp" alt="Gift ideas" className="h-full w-full object-cover" loading="lazy" />
              </span>
              <span className="block pt-1.5 text-[12px] leading-tight">Curated gifts people actually use</span>
            </a>
          </HomeCard>
        </div>

        {/* Second card row */}
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-5 lg:grid-cols-4">
          <HomeCard title="Cozy home picks" linkLabel="Shop home finds" onLink={() => pickCat(categories.includes('Home Finds') ? 'Home Finds' : 'All')}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-3">
              {(quad(/home|comforter|blanket|robe|towel/i).length ? quad(/home|comforter|blanket|robe|towel/i) : withImg.slice(4, 8)).map(x => (
                <a key={x.href + x.name} href={x.href} target="_blank" rel="nofollow sponsored noopener noreferrer" className="block" aria-label={x.name}>
                  <span className="block aspect-[4/3] w-full overflow-hidden bg-white"><img src={x.image_url} alt={x.name} className="h-full w-full object-contain" loading="lazy" /></span>
                  <span className="line-clamp-1 block pt-1 text-[12px] leading-tight">{x.name}</span>
                </a>
              ))}
            </div>
          </HomeCard>

          <HomeCard title="Fashion finds" linkLabel="Shop fashion finds" onLink={() => pickCat(categories.includes('Fashion Finds') ? 'Fashion Finds' : 'All')}>
            <a href="#top-picks" onClick={e => { e.preventDefault(); pickCat(categories.includes('Fashion Finds') ? 'Fashion Finds' : 'All'); }} className="block">
              <span className="block aspect-[4/3] w-full overflow-hidden bg-white">
                <img src="/amazon-finds-img/hoodie.webp" alt="Fashion finds" className="h-full w-full object-cover" loading="lazy" />
              </span>
              <span className="block pt-1.5 text-[12px] leading-tight">Cozy layers &amp; everyday comfort</span>
            </a>
          </HomeCard>

          <HomeCard title="Idea Lists" linkLabel="See idea lists" href="#idea-lists">
            <a href="#idea-lists" className="block">
              <span className="block aspect-[4/3] w-full overflow-hidden bg-white">
                <img src="/amazon-finds-img/home.webp" alt="Idea Lists" className="h-full w-full object-cover" loading="lazy" />
              </span>
              <span className="block pt-1.5 text-[12px] leading-tight">January reset · Small apartment · Cozy winter</span>
            </a>
          </HomeCard>

          <HomeCard title="From the blog" linkLabel="Read the blog" href="/usa/blog">
            <a href="/usa/blog" className="block">
              <span className="block aspect-[4/3] w-full overflow-hidden bg-white">
                <img src="/amazon-finds-img/kitchen.webp" alt="SCOUTfinds blog" className="h-full w-full object-cover" loading="lazy" />
              </span>
              <span className="block pt-1.5 text-[12px] leading-tight">Guides, recipes &amp; small-space ideas</span>
            </a>
          </HomeCard>
        </div>

        {/* Islamic books free-trial lane */}
        <section id="islamic-books" className="mt-2.5 scroll-mt-32 bg-white px-5 pb-5 pt-5 sm:mt-5">
          <p className="text-[12px] font-bold uppercase tracking-wide text-[#007185]">Islamic Books · Free Trial · #ad</p>
          <h2 className="mt-0.5 text-[21px] font-bold leading-[27px]">Listen &amp; Read Islamic Books</h2>
          <p className="mt-1 text-[13px] text-[#565959]">Start a free trial and begin with the Seerah. As an Amazon Associate I earn from qualifying purchases and free-trial sign-ups, at no extra cost to you. #ad</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <article className="border border-[#d5d9d9] bg-[#131921] p-4 text-white">
              <h3 className="text-[17px] font-bold leading-snug">Audible — Islamic Audiobooks</h3>
              <ul className="mt-2 space-y-1 text-[13px] text-[#eaeded]">
                <li>· The Sealed Nectar — the Seerah</li>
                <li>· The Simple Seerah — easy English</li>
                <li>· Secrets of Divine Love</li>
              </ul>
              <a href="/go/audible" target="_blank" rel="nofollow sponsored noopener noreferrer" className={`${CTA_BTN} mt-3 h-9`}>Start Audible Free Trial</a>
              <p className="mt-1.5 text-center text-[10px] text-[#ccc]">Paid link · free trial on Amazon</p>
            </article>
            <article className="border border-[#d5d9d9] bg-white p-4">
              <h3 className="text-[17px] font-bold leading-snug">Kindle Unlimited — Islamic Ebooks</h3>
              <ul className="mt-2 space-y-1 text-[13px] text-[#565959]">
                <li>· Islamic history &amp; Seerah ebooks</li>
                <li>· Halal business &amp; family reads</li>
                <li>· Read on phone, tablet or Kindle</li>
              </ul>
              <a href="/go/kindle-unlimited" target="_blank" rel="nofollow sponsored noopener noreferrer" className={`${CTA_BTN} mt-3 h-9`}>Start Kindle Unlimited Free Trial</a>
              <p className="mt-1.5 text-center text-[10px] text-[#565959]">Paid link · free trial on Amazon</p>
            </article>
          </div>
        </section>

        <section id="idea-lists" className="mt-2.5 scroll-mt-32 bg-white px-5 pb-5 pt-5 sm:mt-5">
          <h2 className="text-[21px] font-bold leading-[27px]">Idea Lists</h2>
          {ideaLists.map(list => (
            <div key={list.title} className="mt-4">
              <h3 className="text-[16px] font-bold">{list.title}</h3>
              <div className="usa-subnav mt-2 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                {list.items.map((x, i) => (
                  <div key={list.title + x.name} className="w-[150px] shrink-0 sm:w-[190px]">
                    <ProductCard x={x} i={i} highlighted={hl(x)} />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!ideaLists.length && <p className="mt-2 text-[13px] text-[#565959]">No lists match your search.</p>}
        </section>

        <section id="gifts" className="mt-2.5 scroll-mt-32 bg-white px-5 pb-5 pt-5 sm:mt-5">
          <h2 className="text-[21px] font-bold leading-[27px]">{cleanGiftsTitle ? cleanGiftsTitle.replace(/RibhLife|Ribhly/g, 'SCOUTfinds') : 'Curated Gifts People Actually Use'}</h2>
          <p className="mt-1 text-[13px] text-[#565959]">Grouped for easy choosing — check the current price on Amazon before you buy.</p>
          {['For Her', 'Cozy & Home'].map(group => {
            const items = visible.filter(x => giftGroup(x) === group);
            if (!items.length) return null;
            return (
              <div key={group} className="mt-4">
                <h3 className="flex items-center gap-1.5 text-[16px] font-bold"><Gift size={16} className="text-[#e77600]" />{group}</h3>
                <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                  {items.map((x, i) => <ProductCard key={'gift-' + x.href + x.name} x={x} i={i} highlighted={hl(x)} saved={savedHrefs.includes(x.href)} onToggleSave={toggleSave} />)}
                </div>
              </div>);
          })}
        </section>

        <section className="mb-5 mt-2.5 bg-white px-5 pb-5 pt-5 sm:mt-5">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-[21px] font-bold leading-[27px]">Top Picks{cat !== 'All' ? `: ${cat}` : ''}</h2>
            <span className="text-[13px] text-[#565959]">{visible.length} result{visible.length === 1 ? '' : 's'}{query ? ` for "${query}"` : ''}</span>
            {(cat !== 'All' || query) && <button onClick={() => { setCat('All'); setQuery(''); }} className="text-[13px] text-[#007185] hover:text-[#c7511f] hover:underline">Clear search</button>}
          </div>
          <div id="top-picks" className="mt-3 grid scroll-mt-36 grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((x, i) => <ProductCard key={x.href + x.name} x={x} i={i} highlighted={hl(x)} main saved={savedHrefs.includes(x.href)} onToggleSave={toggleSave} />)}
          </div>
          {!visible.length && <p className="mt-3 text-[14px]">No results. <button onClick={() => { setCat('All'); setQuery(''); }} className="text-[#007185] hover:text-[#c7511f] hover:underline">See all finds</button></p>}
          <p className="mt-4 border-t border-[#d5d9d9] pt-3 text-[12px] leading-relaxed text-[#565959]">
            Prices and availability on Amazon can change at any time — always check the Amazon page before you buy. SCOUTfinds may earn a commission from qualifying purchases made through links on this page, at no extra cost to you. #ad #CommissionsEarned
          </p>
        </section>
      </div>

      <div className="mx-auto w-full max-w-[1500px] px-2.5 sm:px-4">
        <section id="my-finds" className="mb-5 scroll-mt-36 bg-white px-5 pb-5 pt-5">
          <h2 className="flex items-center gap-2 text-[21px] font-bold leading-[27px]"><Bookmark size={20} className="text-[#e77600]" /> My Finds</h2>
          {all.filter(x => savedHrefs.includes(x.href)).length ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
              {all.filter(x => savedHrefs.includes(x.href)).map((x, i) => (
                <ProductCard key={'saved-' + x.href + x.name} x={x} i={i} highlighted={false} saved onToggleSave={toggleSave} />
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[14px] text-[#565959]">Nothing saved yet. Tap “Save to My Finds” on any product and it will wait for you here — no account needed.</p>
          )}
          <div className="mt-6 border-t border-[#d5d9d9] pt-5">
            <h3 className="text-[18px] font-bold">Get weekly finds</h3>
            <p className="mt-1 text-[13px] text-[#565959]">One short email a week with new kitchen and small-space finds. No spam.</p>
            <form onSubmit={subscribe} className="mt-3 flex max-w-[520px] gap-2">
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Your email address"
                aria-label="Email address" className="min-w-0 flex-1 rounded-[4px] border border-[#888c8c] px-3 py-2 text-[14px] outline-none focus:border-[#e77600] focus:ring-[3px] focus:ring-[#fbd8b4]" />
              <button type="submit" className="shrink-0 rounded-full bg-[#ffd814] px-5 py-2 text-[14px] font-bold text-[#0f1111] transition hover:bg-[#f7ca00]">Sign up</button>
            </form>
            {emailMsg && <p className="mt-2 text-[13px] font-bold text-[#067d62]">{emailMsg}</p>}
          </div>
        </section>
      </div>

      {/* ===== Amazon footer ===== */}
      <footer className="text-white">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="block w-full bg-[#37475a] py-[15px] text-center text-[13px] transition hover:bg-[#485769]">Back to top</button>
        <div className="bg-[#232f3e]">
          <div className="mx-auto grid w-full max-w-[1000px] grid-cols-2 gap-x-6 gap-y-8 px-6 py-10 sm:grid-cols-4">
            {[
              ['Get to Know Us', [['Blog', '/usa/blog'], ['Idea Lists', '#idea-lists'], ['Islamic Books', '#islamic-books'], ['Bangladesh Shop', '/']]],
              ['Shop Finds', [['All Finds', '#top-picks'], ['Kitchen Organization', '#top-picks'], ['Home Finds', '#top-picks'], ['Fashion Finds', '#top-picks']]],
              ['Your Finds', [['My Finds', '#my-finds'], ['Weekly Finds Email', '#my-finds'], ['Blog', '/usa/blog']]],
              ['Let Us Help You', [['Gift Ideas', '#gifts'], ['Audible Free Trial', '/go/audible'], ['Kindle Unlimited', '/go/kindle-unlimited'], ['ribhlife@gmail.com', 'mailto:ribhlife@gmail.com']]],
            ].map(([heading, links]: any) => (
              <nav key={heading} aria-label={heading}>
                <h3 className="mb-2.5 text-[16px] font-bold">{heading}</h3>
                <ul className="space-y-2 text-[14px]">
                  {links.map(([label, href]: any) => (
                    <li key={label}><a href={href} {...(href === '/' ? { onClick: goBd } : {})}
                      {...(/^\/go\//.test(href) ? { target: '_blank', rel: 'nofollow sponsored noopener noreferrer' } : {})}
                      className="text-[#ddd] hover:underline">{label}</a></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          <div className="border-t border-[#3a4553]">
            <div className="mx-auto flex w-full max-w-[1000px] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-6 py-6">
              <span className="text-[20px] font-bold leading-none">SCOUT<span className="text-[#febd69]">finds</span><span className="text-[11px] font-normal text-[#ccc]">.com</span></span>
              <span className="rounded-[3px] border border-[#848688] px-2.5 py-1.5 text-[13px] text-[#ccc]">English</span>
              <span className="rounded-[3px] border border-[#848688] px-2.5 py-1.5 text-[13px] text-[#ccc]">Bangladesh</span>
            </div>
          </div>
        </div>
        <div className="bg-[#131a22] px-4 py-6 text-center text-[12px] leading-relaxed text-[#ddd]">
          <p className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            <a href="/usa/blog" className="hover:underline">Blog</a>
            <a href="#islamic-books" className="hover:underline">Islamic Books</a>
            <a href="/" onClick={goBd} className="hover:underline">Bangladesh Shop</a>
            <a href="mailto:ribhlife@gmail.com" className="hover:underline">Contact</a>
          </p>
          <p className="mt-2">As an Amazon Associate I earn from qualifying purchases. #ad</p>
          <p>© SCOUTfinds · USA affiliate storefront</p>
        </div>
      </footer>
    </div>
  );
}
