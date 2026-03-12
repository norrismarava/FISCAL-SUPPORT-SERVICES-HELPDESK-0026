import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  Mail, Users, Plus, RefreshCw, Edit2, Trash2, Send,
  CheckCircle, XCircle, X, Eye, Clock, BanIcon, ChevronDown
} from 'lucide-react';
import { newsletterService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const TABS = [
  { id: 'campaigns',   label: 'Email',      icon: Mail  },
  { id: 'subscribers', label: 'Subscriber',  icon: Users },
];

const CAMPAIGN_STATUS_CFG = {
  draft:     { label: 'Draft',     cls: 'text-gray-500 bg-gray-100 border-gray-200' },
  scheduled: { label: 'Scheduled', cls: 'text-blue-600 bg-blue-50 border-blue-200' },
  sending:   { label: 'Sending',   cls: 'text-amber-600 bg-amber-50 border-amber-200' },
  sent:      { label: 'Sent',      cls: 'text-green-700 bg-green-50 border-green-200' },
};

const fmt = (dt) => {
  if (!dt) return '—';
  const d = new Date(dt);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

const fmtRelative = (dt) => {
  if (!dt) return '';
  const diff = Date.now() - new Date(dt).getTime();
  const months = Math.floor(diff / (30 * 24 * 3600000));
  if (months >= 1) return `${months} month${months > 1 ? 's' : ''} ago`;
  const days = Math.floor(diff / 86400000);
  if (days >= 1) return `${days} day${days > 1 ? 's' : ''} ago`;
  return 'Today';
};

/* ── Campaign Modal ─────────────────────────────────────────────────────────── */
function CampaignModal({ campaign, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: '', subject: '', content: '', status: 'draft', ...campaign
  });
  const [saving, setSaving] = useState(false);
  const isEdit = !!campaign?.id;
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.subject.trim() || !form.content.trim()) {
      toast.error('Title, subject, and content are required');
      return;
    }
    setSaving(true);
    try {
      const saved = isEdit
        ? await newsletterService.updateCampaign(campaign.id, form)
        : await newsletterService.createCampaign(form);
      toast.success(isEdit ? 'Campaign updated' : 'Campaign created');
      onSaved(saved);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to save campaign');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <Mail size={15} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Campaign' : 'Create Campaign'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={15} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Campaign Name *</label>
            <input value={form.title} onChange={e => set('title', e.target.value)} required placeholder="e.g. Monthly Newsletter – March 2026"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Email Subject *</label>
            <input value={form.subject} onChange={e => set('subject', e.target.value)} required placeholder="Subject line shown to recipients"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Email Content *</label>
            <textarea value={form.content} onChange={e => set('content', e.target.value)} required rows={7} placeholder="Write your email content here…"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 resize-none" />
          </div>
          {isEdit && (
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</label>
              <div className="relative mt-1">
                <select value={form.status} onChange={e => set('status', e.target.value)}
                  className="w-full appearance-none rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 pr-8">
                  {Object.entries(CAMPAIGN_STATUS_CFG).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
                <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
          )}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              {saving ? 'Saving…' : isEdit ? 'Update Campaign' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Subscriber Modal ───────────────────────────────────────────────────────── */
function SubscriberModal({ subscriber, onClose, onSaved }) {
  const [form, setForm] = useState({ email: '', name: '', is_active: true, ...subscriber });
  const [saving, setSaving] = useState(false);
  const isEdit = !!subscriber?.id;
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim()) { toast.error('Email is required'); return; }
    setSaving(true);
    try {
      const saved = isEdit
        ? await newsletterService.updateSubscriber(subscriber.id, form)
        : await newsletterService.createSubscriber(form);
      toast.success(isEdit ? 'Subscriber updated' : 'Subscriber added');
      onSaved(saved);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to save subscriber');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <Users size={15} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Subscriber' : 'Add Subscriber'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={15} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Email Address *</label>
            <input type="email" value={form.email} onChange={e => set('email', e.target.value)} required placeholder="subscriber@example.com"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</label>
            <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Optional display name"
              className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20" />
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => set('is_active', !form.is_active)}
              className={`relative rounded-full transition-colors duration-200 ${form.is_active ? 'bg-green-500' : 'bg-gray-300'}`}
              style={{ height: '22px', width: '40px' }}>
              <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${form.is_active ? 'translate-x-[18px]' : ''}`} />
            </button>
            <span className="text-sm font-medium text-gray-700">{form.is_active ? 'Active subscription' : 'Inactive'}</span>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-60 transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              {saving ? 'Saving…' : isEdit ? 'Update' : 'Add Subscriber'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────────────────────────── */
export function NewsletterPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('campaigns');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [sendingId, setSendingId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const isAdmin = ['admin', 'manager'].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = tab === 'campaigns'
        ? await newsletterService.getCampaigns()
        : await newsletterService.getSubscribers();
      setItems(Array.isArray(res) ? res : (res.results || []));
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load data');
    } finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this item?')) return;
    setDeletingId(id);
    try {
      if (tab === 'campaigns') await newsletterService.deleteCampaign(id);
      else await newsletterService.deleteSubscriber(id);
      setItems(prev => prev.filter(i => i.id !== id));
      toast.success('Deleted');
    } catch { toast.error('Failed to delete'); } finally { setDeletingId(null); }
  };

  const handleSend = async (campaign) => {
    if (campaign.status === 'sent') { toast('Already sent', { icon: 'ℹ️' }); return; }
    if (!window.confirm(`Send "${campaign.title}" to all active subscribers?`)) return;
    setSendingId(campaign.id);
    try {
      await newsletterService.sendCampaign(campaign.id);
      toast.success('Campaign sent successfully!');
      load();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to send campaign');
    } finally { setSendingId(null); }
  };

  const handleUnsubscribe = async (sub) => {
    if (!window.confirm(`Unsubscribe ${sub.email}?`)) return;
    try {
      await newsletterService.unsubscribe(sub.email);
      load();
      toast.success('Unsubscribed');
    } catch { toast.error('Failed to unsubscribe'); }
  };

  const handleSaved = (saved) => {
    setItems(prev => {
      const idx = prev.findIndex(i => i.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [saved, ...prev];
    });
    setModal(null);
  };

  const sentCount = tab === 'campaigns'
    ? items.filter(i => i.status === 'sent').length
    : items.filter(i => i.is_active).length;
  const draftCount = tab === 'campaigns'
    ? items.filter(i => i.status === 'draft').length
    : items.filter(i => !i.is_active).length;

  const TabIcon = TABS.find(t => t.id === tab)?.icon || Mail;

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
            <h1 className="text-xl font-bold text-gray-900">Newsletter</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-semibold text-white bg-green-600 px-2 py-0.5 rounded-full">{items.length} {tab === 'campaigns' ? 'campaigns' : 'subscribers'}</span>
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
              {tab === 'campaigns' ? 'Create Campaign' : 'Add Subscriber'}
            </button>
          )}
        </div>
      </div>

      {/* Tabs + Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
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

        {/* Stats */}
        <div className="flex items-center gap-4 px-5 py-3 border-b border-gray-50 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
            <CheckCircle size={10} /> {sentCount} {tab === 'campaigns' ? 'Sent' : 'Active'}
          </span>
          <span className="flex items-center gap-1.5 text-gray-500 bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full">
            {tab === 'campaigns' ? <Clock size={10} /> : <XCircle size={10} />}
            {draftCount} {tab === 'campaigns' ? 'Drafts' : 'Inactive'}
          </span>
        </div>

        {/* Campaigns table */}
        {tab === 'campaigns' && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="bg-gray-50 border-b border-gray-100">
                {['CAMPAIGN', 'STATUS', 'SENT ON', 'RECIPIENTS', 'ACTIONS'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={5} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-400">Loading campaigns…</span>
                    </div>
                  </td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={5} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center"><Mail size={22} className="text-gray-300" /></div>
                      <p className="text-sm font-semibold text-gray-500">No Campaigns</p>
                      <p className="text-xs text-gray-400">No newsletter campaigns have been created yet.</p>
                      {isAdmin && (
                        <button onClick={() => setModal({})} className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                          <Plus size={12} /> Create Campaign
                        </button>
                      )}
                    </div>
                  </td></tr>
                ) : items.map((item) => {
                  const scfg = CAMPAIGN_STATUS_CFG[item.status] || CAMPAIGN_STATUS_CFG.draft;
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-gray-800">{item.title}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          Created {fmtRelative(item.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold border px-2 py-0.5 rounded-full ${scfg.cls}`}>
                          {item.status === 'sent' && <CheckCircle size={10} />}
                          {item.status === 'draft' && <Clock size={10} />}
                          {scfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-gray-600">{fmt(item.sent_at)}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-sm font-bold text-gray-800">{item.recipients_count ?? 0}</span>
                        <span className="text-xs text-gray-400 ml-1">recipients</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          {isAdmin && item.status !== 'sent' && (
                            <button onClick={() => handleSend(item)} disabled={sendingId === item.id}
                              className="flex items-center gap-1 p-1.5 rounded-lg border border-green-200 text-green-600 hover:bg-green-50 transition text-xs font-semibold disabled:opacity-40">
                              <Send size={11} /> {sendingId === item.id ? 'Sending…' : 'Send'}
                            </button>
                          )}
                          {isAdmin && (
                            <button onClick={() => setModal(item)} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 hover:bg-green-50 transition">
                              <Edit2 size={12} />
                            </button>
                          )}
                          {isAdmin && (
                            <button onClick={() => handleDelete(item.id)} disabled={deletingId === item.id}
                              className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition disabled:opacity-40">
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Subscribers table */}
        {tab === 'subscribers' && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="bg-gray-50 border-b border-gray-100">
                {['EMAIL ADDRESS', 'NAME', 'STATUS', 'SUBSCRIBED ON', 'ACTIONS'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {loading ? (
                  <tr><td colSpan={5} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm text-gray-400">Loading subscribers…</span>
                    </div>
                  </td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={5} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center"><Users size={22} className="text-gray-300" /></div>
                      <p className="text-sm font-semibold text-gray-500">No Subscribers</p>
                      <p className="text-xs text-gray-400">No newsletter subscribers yet.</p>
                      {isAdmin && (
                        <button onClick={() => setModal({})} className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                          <Plus size={12} /> Add Subscriber
                        </button>
                      )}
                    </div>
                  </td></tr>
                ) : items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-semibold text-gray-800">{item.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-gray-600">{item.name || <span className="text-gray-300 italic text-xs">—</span>}</td>
                    <td className="px-4 py-3.5">
                      {item.is_active
                        ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full"><CheckCircle size={10} />Active</span>
                        : <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full"><XCircle size={10} />Inactive</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-sm text-gray-700">{new Date(item.subscribed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                      <p className="text-[10px] text-gray-400">{fmtRelative(item.subscribed_at)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {isAdmin && item.is_active && (
                          <button onClick={() => handleUnsubscribe(item)}
                            className="p-1.5 rounded-lg border border-orange-200 text-orange-500 hover:bg-orange-50 transition" title="Unsubscribe">
                            <BanIcon size={12} />
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={() => setModal(item)} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 hover:bg-green-50 transition">
                            <Edit2 size={12} />
                          </button>
                        )}
                        {isAdmin && (
                          <button onClick={() => handleDelete(item.id)} disabled={deletingId === item.id}
                            className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition disabled:opacity-40">
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal !== null && tab === 'campaigns' && (
        <CampaignModal campaign={modal?.id ? modal : null} onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
      {modal !== null && tab === 'subscribers' && (
        <SubscriberModal subscriber={modal?.id ? modal : null} onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
    </div>
  );
}
