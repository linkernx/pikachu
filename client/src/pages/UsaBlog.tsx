import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

/* USA blog (Huzaif 2026-12-21: fastest growth / buyer-intent first).
   Priority: kitchen organization & gadgets, small-apartment storage,
   then cozy corners (Prayer Corner pin = top traffic). Disclosure on
   every article; no invented prices, ratings or personal-use reviews.
   Product links go to our own /usa/p/<slug> pages. */

type Block = { h?: string; p?: string; list?: string[] };
type Article = { slug: string; title: string; category: string; intro: string; img: string; blocks: Block[]; picks: { label: string; href: string }[] };

const DISCLOSURE = 'Disclosure: This post contains affiliate links. If you buy through them, I may earn a small commission at no extra cost to you. As an Amazon Associate I earn from qualifying purchases.';

export const USA_ARTICLES: Article[] = [
  {
    slug: 'small-kitchen-organization-ideas', category: 'Kitchen Organization',
    title: '9 Small Kitchen Organization Ideas That Actually Save Space',
    intro: 'A small kitchen does not need more cabinets. It needs the right organizer in the right dead space — inside cabinet doors, on walls, and in that one messy drawer.',
    img: '/amazon-finds-img/ali-kitchen-organizer.webp',
    blocks: [
      { h: '1. Use the inside of cabinet doors', p: 'The inside of a cabinet door is free storage. A hanging basket there keeps wraps, lids, or cleaning bottles off the counter and easy to grab.' },
      { h: '2. Give pantry staples one tall home', p: 'Rice, pasta, and snacks scattered across shelves waste space. One pantry cabinet or tall organizer keeps everything visible, so you stop buying duplicates.' },
      { h: '3. Sort the junk drawer', p: 'Foil, bags, and wraps tangled in one drawer slow every meal down. A drawer storage box keeps each roll in its own slot.' },
      { h: '4. Cover leftovers in seconds', p: 'Stretch food covers fit bowls and plates of different sizes, so leftovers go in the fridge fast without hunting for matching lids.' },
      { h: '5. Keep counters clear', p: 'Clear counters make a small kitchen feel twice as big. Move daily items into organizers, keep only what you use every day out.' },
      { h: 'Quick starter list', list: ['Cabinet-door hanging basket', 'Pantry cabinet or tall shelf organizer', 'Drawer storage for wraps and bags', 'Stretch food covers for leftovers'] },
    ],
    picks: [
      { label: 'Kitchen Organizer Cabinet Storage Box', href: '/usa/p/kitchen-organizer-cabinet-storage-box-wall-mounted-hanging-basket' },
      { label: 'Pantry Cabinet', href: '/usa/p/pantry-cabinet' },
      { label: 'Kitchen Storage', href: '/usa/p/kitchen-storage' },
      { label: 'Disposable Food Covers', href: '/usa/p/disposable-food-covers' },
    ],
  },
  {
    slug: 'kitchen-gadgets-worth-it-small-kitchen', category: 'Kitchen Gadgets',
    title: 'Kitchen Gadgets That Earn Their Counter Space in a Small Kitchen',
    intro: 'In a small kitchen every gadget must work hard. These are the kinds of tools people actually reach for every week — chopping, eggs, coffee, and air frying without heating the whole home.',
    img: '/amazon-finds-img/ali-electric-kettle.webp',
    blocks: [
      { h: 'A vegetable chopper for daily prep', p: 'Onions, peppers, and salads take minutes by hand. A chopper turns weekly meal prep into one quick session, which is why it stays on the counter.' },
      { h: 'An egg cooker for busy mornings', p: 'Set it and walk away. Hard-boiled eggs for salads and snacks, or a quick breakfast, without watching a pot.' },
      { h: 'An air fryer instead of the big oven', p: 'Crispy food for one or two people, faster than preheating an oven — and it keeps a small apartment cooler in summer.' },
      { h: 'A milk frother for cafe coffee at home', p: 'One small tool turns regular coffee into a latte-style drink. It takes almost no drawer space.' },
      { h: 'Before you buy', list: ['Measure your counter and cabinet space first', 'Pick tools you will use at least twice a week', 'Check the current price and reviews on the store page'] },
    ],
    picks: [
      { label: 'Fullstar Pro Vegetable Chopper', href: '/usa/p/fullstar-pro-vegetable-chopper' },
      { label: 'DASH Rapid Egg Cooker', href: '/usa/p/dash-rapid-egg-cooker' },
      { label: 'COSORI TurboBlaze Air Fryer', href: '/usa/p/cosori-turboblaze-air-fryer' },
      { label: 'Zulay Milk Frother', href: '/usa/p/zulay-milk-frother' },
    ],
  },
  {
    slug: 'small-apartment-storage-ideas', category: 'Small Apartment Storage',
    title: 'Small Apartment Storage Ideas for Shoes, Makeup, and Everyday Clutter',
    intro: 'Clutter is usually not a space problem — it is a "no home for this thing" problem. Give shoes, makeup, and daily items one clear home each and a small apartment calms down fast.',
    img: '/amazon-finds-img/ali-shoe-organizer.webp',
    blocks: [
      { h: 'Shoes by the door', p: 'A stackable shoe organizer keeps pairs visible and off the floor. Clear boxes mean you find the right pair in seconds, not by digging.' },
      { h: 'One makeup spot', p: 'Makeup spread across the bathroom counter makes mornings slower. An organizer with a mirror keeps everything in one tidy spot.' },
      { h: 'Cleaning help for corners', p: 'Small bathrooms and kitchens have tight corners. An electric cleaning brush or spin scrubber reaches where a sponge cannot.' },
      { h: 'The 10-minute rule', list: ['Pick one clutter zone at a time', 'Give every item a home or let it go', 'Buy the organizer after measuring, not before'] },
    ],
    picks: [
      { label: 'Shoe Organizer', href: '/usa/p/shoe-organizer' },
      { label: 'Makeup Organizer Fan Mirror', href: '/usa/p/makeup-organizer-fan-mirror' },
      { label: 'Electric Cleaning Brush', href: '/usa/p/electric-cleaning-brush' },
      { label: 'Spin Scrubber', href: '/usa/p/spin-scrubber' },
    ],
  },
  {
    slug: 'prayer-corner-small-apartment', category: 'Prayer Corner',
    title: 'How to Create a Peaceful Prayer Corner in a Small Apartment',
    intro: 'You do not need a spare room to have a prayer corner. You need one quiet corner, a comfortable place to sit, and a few things kept in one place.',
    img: '/amazon-finds-img/ali-bedside-lamp.webp',
    blocks: [
      { h: '1. Pick the quietest corner', p: 'Choose a spot away from the door and the TV. A bedroom corner near a window is ideal, but a closet corner or the end of a hallway can work too.' },
      { h: '2. Add a soft place to sit', p: 'A floor cushion, a small rug, or a compact chair — comfort matters because you will sit there every day.' },
      { h: '3. Keep essentials in one basket', p: 'Your prayer book, journal, pen, and prayer mat or shawl should live in one basket or on one small shelf. Starting then takes ten seconds.' },
      { h: '4. Use warm, soft light', p: 'Overhead light feels harsh. A small dimmable lamp makes the corner feel calm, especially early in the morning or late at night.' },
      { h: 'A simple starter list', list: ['Floor cushion or small comfy chair', 'Small soft rug', 'Storage basket', 'Warm lamp', 'Book stand or small side table'] },
      { p: 'Start with what you already have. Add one piece at a time. A prayer corner is built by habit, not by shopping.' },
    ],
    picks: [
      { label: 'Bedside Lamp', href: '/usa/p/bedside-lamp' },
      { label: 'Wearable Blanket Hoodie', href: '/usa/p/wearable-blanket-hoodie-black' },
      { label: 'Sunset Projection Lamp', href: '/usa/p/sunset-projection-lamp' },
    ],
  },
  {
    slug: 'reading-nook-small-spaces', category: 'Reading Nook',
    title: '7 Cozy Reading Nook Ideas for Small Spaces',
    intro: 'A reading nook does not need a whole room. Here are seven ways to make a small cozy escape for books.',
    img: '/amazon-finds-img/ali-sunset-lamp.webp',
    blocks: [
      { h: '1. The window corner', p: 'One small chair, one lamp, one side table. Natural light in the day, warm lamp at night.' },
      { h: '2. The closet nook', p: 'Remove the closet doors, add a cushion bench and a shelf. It feels like a secret room.' },
      { h: '3. The bedroom corner', p: 'A chair at the foot of the bed with a throw blanket turns dead space into your favorite spot.' },
      { h: '4. The floor nook', p: 'No chair at all: layered rugs, big floor cushions, and a basket of books. Cozy and cheap.' },
      { h: 'What every nook needs', list: ['A seat you can sit in for an hour', 'Light that does not strain your eyes', 'A place for your drink and book', 'A blanket within reach'] },
      { p: 'Measure your corner before you buy anything. Small furniture that fits beats big furniture that crowds.' },
    ],
    picks: [
      { label: 'Bedside Lamp', href: '/usa/p/bedside-lamp' },
      { label: 'Queen Comforter Set', href: '/usa/p/queen-comforter-set-black-7-piece' },
      { label: 'EverFoams Slippers', href: '/usa/p/everfoams-slippers' },
    ],
  },
  {
    slug: 'cozy-corner-bedroom-no-renovation', category: 'Cozy Corner',
    title: 'How to Make a Cozy Corner in Your Bedroom (No Renovation)',
    intro: 'Most bedrooms have one empty corner that collects laundry. With three or four small pieces, that corner becomes the best seat in the house — no renovation, no drilling, renter-friendly.',
    img: '/amazon-finds-img/ali-aroma-diffuser.webp',
    blocks: [
      { h: 'Step 1: Clear and measure', p: 'Empty the corner completely. Measure width and depth. Most cozy corners fit in about 3 by 3 feet.' },
      { h: 'Step 2: Anchor with a rug', p: 'A small rug tells your eyes "this is a separate place." Choose warm colors and a soft pile.' },
      { h: 'Step 3: Add the seat', p: 'A compact accent chair, a floor cushion, or a small storage ottoman.' },
      { h: 'Step 4: Layer the light', p: 'One warm lamp beats the ceiling light every time. Dimmable is best for evenings.' },
      { h: 'Step 5: Finish with soft things', p: 'A throw blanket, one cushion, and a basket for books. Keep it tidy — a cozy corner that looks messy stops feeling cozy.' },
      { p: 'Start tonight with what you own. Buy only what is missing.' },
    ],
    picks: [
      { label: 'Aroma Diffuser', href: '/usa/p/aroma-diffuser' },
      { label: 'Star Projector', href: '/usa/p/star-projector' },
      { label: 'Bedside Lamp', href: '/usa/p/bedside-lamp' },
    ],
  },
];

type DbPost = { slug: string; title: string; category: string; excerpt: string; body: string; image_url: string };
const dbToArticle = (r: DbPost): Article => ({
  slug: r.slug, title: r.title, category: r.category || 'Small-Space Ideas',
  intro: r.excerpt || '', img: r.image_url || '',
  blocks: String(r.body || '').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean)
    .map(t => t.startsWith('## ') ? { h: t.slice(3).trim() } : { p: t }),
  picks: [{ label: 'See our latest USA home finds', href: '/usa' }]
});

export default function UsaBlog() {
  const { slug } = useParams();
  const [dbPosts, setDbPosts] = useState<Article[]>([]);
  useEffect(() => {
    fetch('/api/usa/blog').then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.posts) setDbPosts(d.posts.map(dbToArticle)); })
      .catch(() => { /* hardcoded articles still show */ });
  }, []);
  const seen = new Set<string>();
  const all = [...dbPosts, ...USA_ARTICLES].filter(a => !seen.has(a.slug) && seen.add(a.slug));
  const article = all.find(a => a.slug === slug);
  useEffect(() => {
    document.title = article ? `${article.title} | Ribhly` : 'Cozy Corners & Small-Space Ideas | Ribhly Blog';
  }, [article]);
  return (
    <div className="min-h-screen bg-[#eef4f3] text-[#0b3436]">
      <header className="border-b border-[#d9e3df] bg-white/80">
        <div className="mx-auto flex h-[56px] max-w-3xl items-center gap-4 px-4">
          <Link to="/usa" className="text-[24px] font-extrabold tracking-[-0.03em]">Ribh<span className="text-[#087f72]">ly</span></Link>
          <Link to="/usa/blog" className="text-sm font-semibold text-[#087f72]">Blog</Link>
          <Link to="/usa" className="ml-auto text-sm font-semibold">Shop finds</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        {!article ? (
          <>
            <h1 className="text-3xl font-extrabold tracking-tight">Small-space ideas that work</h1>
            <p className="mt-2 text-[#52666a]">Kitchen organization, storage, and cozy corners for small homes.</p>
            <p className="mt-4 rounded-xl bg-white p-3 text-xs text-[#52666a]">{DISCLOSURE}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {all.map(a => (
                <Link key={a.slug} to={`/usa/blog/${a.slug}`} className="overflow-hidden rounded-2xl bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <img src={a.img} alt="" className="h-44 w-full object-cover" loading="lazy" />
                  <div className="p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#087f72]">{a.category}</div>
                    <div className="mt-1 font-bold leading-snug">{a.title}</div>
                    <p className="mt-1 line-clamp-2 text-sm text-[#52666a]">{a.intro}</p>
                  </div>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <article>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#087f72]">{article.category}</div>
            <h1 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{article.title}</h1>
            <p className="mt-3 rounded-xl bg-white p-3 text-xs text-[#52666a]">{DISCLOSURE}</p>
            {article.img && <img src={article.img} alt="" className="mt-5 max-h-[420px] w-full rounded-2xl object-cover" />}
            <p className="mt-5 text-lg leading-relaxed">{article.intro}</p>
            {article.blocks.map((b, i) => (
              <div key={i} className="mt-5">
                {b.h && <h2 className="text-xl font-bold">{b.h}</h2>}
                {b.p && <p className="mt-2 leading-relaxed text-[#243b3e]">{b.p}</p>}
                {b.list && <ul className="mt-2 list-disc space-y-1 pl-6">{b.list.map(x => <li key={x}>{x}</li>)}</ul>}
              </div>
            ))}
            <div className="mt-8 rounded-2xl bg-white p-5">
              <h2 className="font-bold">Shop the picks in this post</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {article.picks.map(p => (
                  <Link key={p.href} to={p.href} className="rounded-full bg-[#087f72] px-4 py-2 text-sm font-semibold text-white">{p.label}</Link>
                ))}
              </div>
              <p className="mt-3 text-xs text-[#52666a]">Prices and availability change — check the current price on the store page.</p>
            </div>
            <Link to="/usa/blog" className="mt-8 inline-block font-semibold text-[#087f72]">← All blog posts</Link>
          </article>
        )}
      </main>
    </div>
  );
}
