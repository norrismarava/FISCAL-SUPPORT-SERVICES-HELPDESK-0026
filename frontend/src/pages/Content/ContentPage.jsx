import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  HelpCircle, FileText, Layers, Plus, RefreshCw, Edit2, Trash2,
  CheckCircle, XCircle, X, Globe, Star, Eye, EyeOff, ChevronDown
} from 'lucide-react';
import { contentService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const TABS = [
  { id: 'faqs',     label: 'FAQs',       icon: HelpCircle },
  { id: 'blog',     label: 'Blog Posts', icon: FileText   },
  { id: 'services', label: 'Services',   icon: Layers     },
];

const StatusBadge = ({ active, trueLabel = 'Active', falseLabel = 'Inactive' }) =>
  active
    ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full"><CheckCircle size={10} />{trueLabel}</span>
    : <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full"><XCircle size={10} />{falseLabel}</span>;

/* ── FAQ Modal ─────────────────────────────────────────────────────────────── */
function FaqModal({ faq, categories, onClose, onSaved }) {
  const [form, setForm] = useState({ question: '', answer: '', order: 0, is_published: true, category: '', ...faq });
  const [saving, setSaving] = useState(false);
  const isEdit = !!faq?.id;
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.question.trim() || !form.answer.trim()) { toast.error('Question and answer required'); return; }
    setSaving(true);
    try {
      const saved = isEdit ? await contentService.updateFaq(faq.id, form) : await contentService.createFaq(form);
      toast.success(isEdit ? 'FAQ updated' : 'FAQ created');
      onSaved(saved);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to save FAQ');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <HelpCircle size={15} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">{isEdit ? 'Edit FAQ' : 'Add New FAQ'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={15} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Question *</label>
            <input value={form.question} onChange={e => set('question', e.target.value)} required
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Answer *</label>
            <textarea value={form.answer} onChange={e => set('answer', e.target.value)} required rows={4}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</label>
              <div className="relative mt-1">
                <select value={form.category || ''} onChange={e => set('category', e.target.value || null)}
                  className="w-full appearance-none rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 pr-8">
                  <option value="">Uncategorised</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Order</label>
              <input type="number" value={form.order} onChange={e => set('order', Number(e.target.value))} min={0}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => set('is_published', !form.is_published)}
              className={`relative rounded-full transition-colors duration-200 focus:outline-none ${form.is_published ? 'bg-green-500' : 'bg-gray-300'}`}
              style={{ height: '22px', width: '40px' }}>
              <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${form.is_published ? 'translate-x-[18px]' : ''}`} />
            </button>
            <span className="text-sm font-medium text-gray-700">{form.is_published ? 'Published' : 'Draft'}</span>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              {saving ? 'Saving…' : isEdit ? 'Update FAQ' : 'Create FAQ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Blog Post Modal ────────────────────────────────────────────────────────── */
function BlogModal({ post, onClose, onSaved }) {
  const [form, setForm] = useState({ title: '', content: '', excerpt: '', is_published: false, is_featured: false, ...post });
  const [saving, setSaving] = useState(false);
  const isEdit = !!post?.id;
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) { toast.error('Title and content required'); return; }
    setSaving(true);
    try {
      const saved = isEdit ? await contentService.updateBlogPost(post.id, form) : await contentService.createBlogPost(form);
      toast.success(isEdit ? 'Post updated' : 'Post created');
      onSaved(saved);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to save post');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <FileText size={15} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Post' : 'New Blog Post'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={15} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Title *</label>
            <input value={form.title} onChange={e => set('title', e.target.value)} required
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Excerpt</label>
            <input value={form.excerpt} onChange={e => set('excerpt', e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Content *</label>
            <textarea value={form.content} onChange={e => set('content', e.target.value)} required rows={6}
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 resize-none" />
          </div>
          <div className="flex items-center gap-6">
            {[['is_published', 'Published'], ['is_featured', 'Featured']].map(([k, label]) => (
              <div key={k} className="flex items-center gap-2">
                <button type="button" onClick={() => set(k, !form[k])}
                  className={`relative rounded-full transition-colors duration-200 ${form[k] ? 'bg-green-500' : 'bg-gray-300'}`}
                  style={{ height: '22px', width: '40px' }}>
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${form[k] ? 'translate-x-[18px]' : ''}`} />
                </button>
                <span className="text-sm font-medium text-gray-700">{label}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              {saving ? 'Saving…' : isEdit ? 'Update Post' : 'Create Post'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Service Modal ─────────────────────────────────────────────────────────── */
function ServiceModal({ service, onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', description: '', short_description: '', icon: '', is_active: true, order: 0, ...service });
  const [saving, setSaving] = useState(false);
  const isEdit = !!service?.id;
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.description.trim()) { toast.error('Name and description required'); return; }
    setSaving(true);
    try {
      const saved = isEdit ? await contentService.updateService(service.id, form) : await contentService.createService(form);
      toast.success(isEdit ? 'Service updated' : 'Service created');
      onSaved(saved);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to save service');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <Layers size={15} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Service' : 'Add New Service'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={15} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Service Title *</label>
              <input value={form.name} onChange={e => set('name', e.target.value)} required placeholder="Enter service title"
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">URL Slug</label>
              <input value={form.slug || ''} readOnly placeholder="Auto-generated"
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50/50 px-3 py-2.5 text-sm text-gray-400 cursor-not-allowed" />
              <p className="mt-1 text-[10px] text-gray-400">Leave blank to auto-generate from title</p>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Icon Class</label>
              <input value={form.icon} onChange={e => set('icon', e.target.value)} placeholder="e.g. fa-shield"
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Short Description *</label>
            <input value={form.short_description} onChange={e => set('short_description', e.target.value)} placeholder="Brief description of the service"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Detailed Content *</label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} required rows={4} placeholder="Detailed service content (optional)"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Display Order</label>
              <input type="number" value={form.order} onChange={e => set('order', Number(e.target.value))} min={0}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
            </div>
            <div className="flex items-end pb-0.5">
              <div className="flex items-center gap-2.5">
                <button type="button" onClick={() => set('is_active', !form.is_active)}
                  className={`relative rounded-full transition-colors duration-200 ${form.is_active ? 'bg-green-500' : 'bg-gray-300'}`}
                  style={{ height: '22px', width: '40px' }}>
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${form.is_active ? 'translate-x-[18px]' : ''}`} />
                </button>
                <span className="text-sm font-medium text-gray-700">{form.is_active ? 'Active' : 'Inactive'}</span>
              </div>
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              {saving ? 'Saving…' : isEdit ? 'Update Service' : 'Add Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────────────────────────── */
export function ContentPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('faqs');
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const isAdmin = ['admin', 'manager'].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let data;
      if (tab === 'faqs') {
        const [faqs, cats] = await Promise.all([contentService.getFaqs(), contentService.getFaqCategories().catch(() => [])]);
        data = Array.isArray(faqs) ? faqs : (faqs.results || []);
        setCategories(Array.isArray(cats) ? cats : (cats.results || []));
      } else if (tab === 'blog') {
        const res = await contentService.getBlogPosts();
        data = Array.isArray(res) ? res : (res.results || []);
      } else {
        const res = await contentService.getServices();
        data = Array.isArray(res) ? res : (res.results || []);
      }
      setItems(data);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load content');
    } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this item?')) return;
    setDeletingId(id);
    try {
      if (tab === 'faqs') await contentService.deleteFaq(id);
      else if (tab === 'blog') await contentService.deleteBlogPost(id);
      else await contentService.deleteService(id);
      setItems(prev => prev.filter(i => i.id !== id));
      toast.success('Deleted successfully');
    } catch { toast.error('Failed to delete'); } finally { setDeletingId(null); }
  };

  const handleSaved = (saved) => {
    setItems(prev => {
      const idx = prev.findIndex(i => i.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [saved, ...prev];
    });
    setModal(null);
  };

  const activeCount = items.filter(i => i.is_published || i.is_active).length;
  const inactiveCount = items.length - activeCount;

  const TabIcon = TABS.find(t => t.id === tab)?.icon || HelpCircle;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
            <TabIcon size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Content Management</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-semibold text-white bg-green-600 px-2 py-0.5 rounded-full">{items.length} items</span>
              {lastUpdated && <span className="text-xs text-gray-400">Updated: {lastUpdated.toLocaleTimeString()}</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          {isAdmin && (
            <button onClick={() => setModal({})} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <Plus size={13} />
              {tab === 'faqs' ? 'Add New FAQ' : tab === 'blog' ? 'New Post' : 'Add Service'}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex border-b border-gray-100">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-semibold transition border-b-2 -mb-px ${
                tab === id ? 'border-green-500 text-green-600' : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}>
              <Icon size={14} />{label}
            </button>
          ))}
        </div>

        {/* Stats bar */}
        <div className="flex items-center gap-4 px-5 py-3 border-b border-gray-50 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
            <CheckCircle size={10} /> {activeCount} Active
          </span>
          <span className="flex items-center gap-1.5 text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
            <XCircle size={10} /> {inactiveCount} Inactive
          </span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {tab === 'faqs' && (
            <table className="w-full">
              <thead><tr className="bg-gray-50 border-b border-gray-100">
                {['#', 'QUESTION', 'ANSWER', 'CATEGORY', 'STATUS', 'ACTIONS'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-400">Loading FAQs…</span>
                    </div>
                  </td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                        <HelpCircle size={22} className="text-gray-300" />
                      </div>
                      <p className="text-sm font-semibold text-gray-500">No FAQs Found</p>
                      <p className="text-xs text-gray-400">No frequently asked questions have been created yet.</p>
                      {isAdmin && (
                        <button onClick={() => setModal({})} className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                          <Plus size={12} /> Create First FAQ
                        </button>
                      )}
                    </div>
                  </td></tr>
                ) : items.map((item, i) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-4 py-3.5 text-xs font-bold text-gray-400">{i + 1}</td>
                    <td className="px-4 py-3.5 max-w-[280px]">
                      <p className="text-sm font-semibold text-gray-800 truncate">{item.question}</p>
                    </td>
                    <td className="px-4 py-3.5 max-w-[300px]">
                      <p className="text-xs text-gray-500 truncate">{item.answer}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs text-gray-600 bg-gray-100 px-2 py-0.5 rounded-lg">
                        {categories.find(c => c.id === item.category)?.name || 'Uncategorised'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge active={item.is_published} trueLabel="Published" falseLabel="Draft" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {isAdmin && (<>
                          <button onClick={() => setModal(item)} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 hover:bg-green-50 transition"><Edit2 size={12} /></button>
                          <button onClick={() => handleDelete(item.id)} disabled={deletingId === item.id} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition disabled:opacity-40"><Trash2 size={12} /></button>
                        </>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'blog' && (
            <table className="w-full">
              <thead><tr className="bg-gray-50 border-b border-gray-100">
                {['#', 'TITLE', 'EXCERPT', 'AUTHOR', 'STATUS', 'FEATURED', 'ACTIONS'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={7} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-400">Loading posts…</span>
                    </div>
                  </td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={7} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center"><FileText size={22} className="text-gray-300" /></div>
                      <p className="text-sm font-semibold text-gray-500">No Blog Posts</p>
                      <p className="text-xs text-gray-400">No blog posts have been published yet.</p>
                      {isAdmin && (
                        <button onClick={() => setModal({})} className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                          <Plus size={12} /> Create First Post
                        </button>
                      )}
                    </div>
                  </td></tr>
                ) : items.map((item, i) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-4 py-3.5 text-xs font-bold text-gray-400">{i + 1}</td>
                    <td className="px-4 py-3.5 max-w-[220px]">
                      <p className="text-sm font-semibold text-gray-800 truncate">{item.title}</p>
                      {item.slug && <p className="text-[10px] text-gray-400 font-mono truncate">/{item.slug}</p>}
                    </td>
                    <td className="px-4 py-3.5 max-w-[260px]">
                      <p className="text-xs text-gray-500 truncate">{item.excerpt || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-gray-600">{item.author_name || item.author || '—'}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge active={item.is_published} trueLabel="Published" falseLabel="Draft" />
                    </td>
                    <td className="px-4 py-3.5">
                      {item.is_featured
                        ? <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full w-fit"><Star size={9} fill="currentColor" />Featured</span>
                        : <span className="text-xs text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {isAdmin && (<>
                          <button onClick={() => setModal(item)} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 hover:bg-green-50 transition"><Edit2 size={12} /></button>
                          <button onClick={() => handleDelete(item.id)} disabled={deletingId === item.id} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition disabled:opacity-40"><Trash2 size={12} /></button>
                        </>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'services' && (
            <table className="w-full">
              <thead><tr className="bg-gray-50 border-b border-gray-100">
                {['SERVICE', 'STATUS', 'ORDER', 'ACTIONS'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={4} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-400">Loading services…</span>
                    </div>
                  </td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={4} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center"><Layers size={22} className="text-gray-300" /></div>
                      <p className="text-sm font-semibold text-gray-500">No Services</p>
                      {isAdmin && (
                        <button onClick={() => setModal({})} className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                          <Plus size={12} /> Add First Service
                        </button>
                      )}
                    </div>
                  </td></tr>
                ) : items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-semibold text-gray-800">{item.name}</p>
                      {item.slug && <p className="text-[10px] text-gray-400 font-mono">/{item.slug}</p>}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${item.is_active ? 'text-green-700 bg-green-50 border-green-200' : 'text-gray-500 bg-gray-100 border-gray-200'}`}>
                        {item.is_active ? 'Regular' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-gray-600 font-semibold">{item.order ?? 0}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {isAdmin && (<>
                          <button onClick={() => setModal(item)} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 hover:bg-green-50 transition"><Edit2 size={12} /></button>
                          <button onClick={() => handleDelete(item.id)} disabled={deletingId === item.id} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition disabled:opacity-40"><Trash2 size={12} /></button>
                        </>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modal !== null && tab === 'faqs' && (
        <FaqModal faq={modal?.id ? modal : null} categories={categories} onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
      {modal !== null && tab === 'blog' && (
        <BlogModal post={modal?.id ? modal : null} onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
      {modal !== null && tab === 'services' && (
        <ServiceModal service={modal?.id ? modal : null} onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
    </div>
  );
}
