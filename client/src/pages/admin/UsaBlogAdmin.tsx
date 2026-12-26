import React, { useEffect, useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth, useToast, isOwnerUser } from '../../lib/store';
import { AdminHead, LoadError } from './ui';

/* USA Blog editor (Huzaif 2026-12-26): OWNER ONLY, server enforces
   requireOwner on /api/admin/usa/blog. Body format: blank line between
   paragraphs, "## Heading" for a heading. Disclosure + ribhlife.com/usa
   link are rendered by the public blog page. */
type Post = { id: number; slug: string; title: string; category: string; excerpt: string; body: string; image_url: string; published: number };
const empty = { slug: '', title: '', category: '', excerpt: '', body: '', image_url: '', published: true };
const input = 'w-full rounded-xl border border-[#d9e3df] bg-white px-3 py-2.5 text-[13px] outline-none focus:border-[#087f72]';
const label = 'mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#52666a]';

export default function UsaBlogAdmin() {
  const { user } = useAuth();
  const { push: toast } = useToast();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<any>(null);
  const [form, setForm] = useState<any>(empty);
  const [editId, setEditId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const owner = isOwnerUser(user);
  const load = () => api.get('/api/admin/usa/blog').then(d => { setPosts(d.posts); setError(null); }).catch(setError);
  useEffect(() => { if (owner) load(); }, [owner]);

  if (!owner) return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-4xl">🔒</p>
      <h1 className="mt-3 text-lg font-extrabold text-[#0b3436]">শুধু Owner-এর জন্য</h1>
      <p className="mt-1 text-[12.5px] text-[#52666a]">USA Blog শুধু main owner admin account থেকে চালানো যাবে।</p>
    </div>
  );
  if (error && !posts) return <LoadError error={error} onRetry={load} />;

  const save = async () => {
    setSaving(true);
    try {
      if (editId) await api.put(`/api/admin/usa/blog/${editId}`, form);
      else await api.post('/api/admin/usa/blog', form);
      toast(editId ? 'Post update হয়েছে' : 'Post তৈরি হয়েছে');
      setForm(empty); setEditId(null); load();
    } catch (e: any) { toast(e?.data?.error || 'Save হয়নি'); }
    setSaving(false);
  };
  const remove = async (p: Post) => {
    if (!window.confirm(`Delete "${p.title}"?`)) return;
    try { await api.del(`/api/admin/usa/blog/${p.id}`); toast('Post delete হয়েছে'); load(); }
    catch (e: any) { toast(e?.data?.error || 'Delete হয়নি'); }
  };

  return (
    <div className="mx-auto w-full max-w-4xl">
      <AdminHead title="USA Blog" sub="ribhlife.com/usa/blog — post লিখুন, publish করুন। Disclosure নিজে থেকে আসবে।" />
      <div className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
          {editId ? <Pencil size={16} /> : <Plus size={16} />} {editId ? 'Edit post' : 'New post'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><span className={label}>Title</span>
            <input className={input} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
          <div><span className={label}>Slug (খালি রাখলে title থেকে হবে)</span>
            <input className={input} value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="small-kitchen-ideas" /></div>
          <div><span className={label}>Category</span>
            <input className={input} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Kitchen Organization" /></div>
          <div className="sm:col-span-2"><span className={label}>Excerpt (ছোট পরিচিতি)</span>
            <textarea className={input} rows={2} value={form.excerpt} onChange={e => setForm({ ...form, excerpt: e.target.value })} /></div>
          <div className="sm:col-span-2"><span className={label}>Image URL</span>
            <input className={input} value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" /></div>
          <div className="sm:col-span-2"><span className={label}>Body — ফাঁকা লাইন দিয়ে paragraph, ## দিয়ে heading</span>
            <textarea className={input} rows={12} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} /></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-[13px] font-bold">
            <input type="checkbox" checked={!!form.published} onChange={e => setForm({ ...form, published: e.target.checked })} />
            Published (live)
          </label>
          <button onClick={save} disabled={saving} className="rounded-xl bg-[#087f72] px-5 py-2.5 text-[13px] font-bold text-white disabled:opacity-50">
            {saving ? 'Saving…' : editId ? 'Update post' : 'Create post'}
          </button>
          {editId && <button onClick={() => { setForm(empty); setEditId(null); }} className="rounded-xl bg-[#e6f4f1] px-4 py-2.5 text-[13px] font-bold">Cancel</button>}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {(posts || []).map(p => (
          <div key={p.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
            {p.image_url && <img src={p.image_url} alt="" className="h-16 w-20 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${p.published ? 'bg-[#e6f4f1] text-[#087f72]' : 'bg-[#f1f5f9] text-[#64748b]'}`}>
                  {p.published ? 'LIVE' : 'DRAFT'}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#52666a]">{p.category}</span>
              </div>
              <div className="mt-1 truncate text-[14px] font-bold">{p.title}</div>
              <div className="truncate text-[12px] text-[#52666a]">/usa/blog/{p.slug}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={() => { setEditId(p.id); setForm({ ...p, published: !!p.published }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="rounded-lg bg-[#e6f4f1] px-3 py-1.5 text-[12px] font-bold">Edit</button>
                <a href={`/usa/blog/${p.slug}`} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#e6f4f1] px-3 py-1.5 text-[12px] font-bold">
                  Preview <ExternalLink size={12} /></a>
                <button onClick={() => remove(p)} className="inline-flex items-center gap-1 rounded-lg bg-[#fef2f2] px-3 py-1.5 text-[12px] font-bold text-[#b91c1c]">
                  <Trash2 size={12} /> Delete</button>
              </div>
            </div>
          </div>
        ))}
        {posts && posts.length === 0 && <p className="rounded-2xl bg-white p-5 text-center text-[13px] text-[#52666a]">এখনো কোনো DB post নেই। উপরে প্রথম post লিখুন।</p>}
      </div>
    </div>
  );
}
