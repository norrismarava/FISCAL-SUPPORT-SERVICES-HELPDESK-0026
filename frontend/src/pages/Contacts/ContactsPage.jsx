import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  UserCircle2, Plus, RefreshCw, Search, Edit2, Trash2,
  Phone, Mail, Building2, CheckCircle, XCircle, X
} from 'lucide-react';
import { contactService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const EMPTY_FORM = {
  full_name: '', email: '', phone: '', company_name: '',
  address: '', is_active: true,
};

const StatusBadge = ({ active }) =>
  active
    ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full"><CheckCircle size={11} /> Active</span>
    : <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full"><XCircle size={11} /> Inactive</span>;

function ContactModal({ contact, onClose, onSaved }) {
  const [form, setForm] = useState(contact || EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const isEdit = !!contact?.id;

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim()) {
      toast.error('Name and email are required');
      return;
    }
    setSaving(true);
    try {
      const saved = isEdit
        ? await contactService.update(contact.id, form)
        : await contactService.create(form);
      toast.success(isEdit ? 'Contact updated' : 'Contact created');
      onSaved(saved);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to save contact');
    } finally {
      setSaving(false);
    }
  };

  const Field = ({ label, name, type = 'text', required }) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      <input
        type={type}
        value={form[name] || ''}
        onChange={e => set(name, e.target.value)}
        required={required}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 transition"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <UserCircle2 size={16} className="text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Contact' : 'Add New Contact'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <Field label="Full Name" name="full_name" required />
            <Field label="Email Address" name="email" type="email" required />
            <Field label="Phone Number" name="phone" />
            <Field label="Company Name" name="company_name" />
            <Field label="Address" name="address" />
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => set('is_active', !form.is_active)}
              className={`relative w-10 h-5.5 rounded-full transition-colors duration-200 focus:outline-none ${form.is_active ? 'bg-green-500' : 'bg-gray-300'}`}
              style={{ height: '22px', width: '40px' }}
            >
              <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${form.is_active ? 'translate-x-[18px]' : ''}`} />
            </button>
            <span className="text-sm font-medium text-gray-700">{form.is_active ? 'Active' : 'Inactive'}</span>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60" style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              {saving ? 'Saving…' : isEdit ? 'Update Contact' : 'Create Contact'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ContactsPage() {
  const { user } = useAuth();
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterActive, setFilterActive] = useState('all');
  const [modal, setModal] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const isAdmin = ['admin', 'manager'].includes(user?.role);
  const canWrite = ['admin', 'manager', 'accounts'].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (filterActive !== 'all') params.is_active = filterActive === 'active';
      const data = await contactService.getAll(params);
      const rows = Array.isArray(data) ? data : (data.results || []);
      setContacts(rows);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load contacts');
    } finally {
      setLoading(false);
    }
  }, [search, filterActive]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this contact?')) return;
    setDeletingId(id);
    try {
      await contactService.delete(id);
      setContacts(prev => prev.filter(c => c.id !== id));
      toast.success('Contact deleted');
    } catch {
      toast.error('Failed to delete contact');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = (saved) => {
    setContacts(prev => {
      const idx = prev.findIndex(c => c.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [saved, ...prev];
    });
    setModal(null);
  };

  const activeCount = contacts.filter(c => c.is_active).length;
  const inactiveCount = contacts.filter(c => !c.is_active).length;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
            <UserCircle2 size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Customer Contacts</h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-semibold text-white bg-green-600 px-2 py-0.5 rounded-full">{contacts.length} contacts</span>
              {lastUpdated && <span className="text-xs text-gray-400">Updated: {lastUpdated.toLocaleTimeString()}</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          {canWrite && (
            <button onClick={() => setModal({})} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <Plus size={13} /> Add Contact
            </button>
          )}
        </div>
      </div>

      {/* Search + Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, email, phone, or company…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 transition"
          />
        </div>
        <div className="flex items-center gap-3 mt-3">
          <button onClick={() => setSearch('')} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition" title="Clear search"><X size={13} /></button>
          {['all', 'active', 'inactive'].map(f => (
            <button key={f} onClick={() => setFilterActive(f)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${filterActive === f ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2 text-xs font-semibold">
            <span className="flex items-center gap-1 text-green-700 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
              <CheckCircle size={10} /> {activeCount} Active
            </span>
            <span className="flex items-center gap-1 text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
              <XCircle size={10} /> {inactiveCount} Inactive
            </span>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-gray-100">
          <UserCircle2 size={14} className="text-green-600" />
          <span className="text-sm font-bold text-gray-800">Customer Contacts Directory</span>
          <span className="ml-auto text-xs text-gray-400">Showing {contacts.length} contacts</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                {['#', 'NAME', 'EMAIL', 'PHONE', 'COMPANY', 'STATUS', 'ACTIONS'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-gray-400">Loading contacts…</span>
                  </div>
                </td></tr>
              ) : contacts.length === 0 ? (
                <tr><td colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                      <UserCircle2 size={22} className="text-gray-300" />
                    </div>
                    <p className="text-sm font-semibold text-gray-500">No contacts found</p>
                    <p className="text-xs text-gray-400">
                      {search ? 'Try a different search term' : 'No customer contacts have been created yet.'}
                    </p>
                    {canWrite && !search && (
                      <button onClick={() => setModal({})} className="mt-1 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                        style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                        <Plus size={12} /> Add First Contact
                      </button>
                    )}
                  </div>
                </td></tr>
              ) : contacts.map((c, i) => (
                <tr key={c.id} className="hover:bg-gray-50/70 transition-colors">
                  <td className="px-4 py-3.5 text-xs font-bold text-gray-400">{i + 1}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
                        style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                        {(c.full_name || 'N/A')[0]?.toUpperCase()}
                      </div>
                      <span className="text-sm font-semibold text-gray-800">{c.full_name || 'N/A'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="flex items-center gap-1.5 text-sm text-gray-500">
                      <Mail size={12} className="text-gray-300 flex-shrink-0" />
                      {c.email || <span className="text-gray-300 italic text-xs">No email</span>}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="flex items-center gap-1.5 text-sm text-gray-700">
                      <Phone size={12} className="text-green-500 flex-shrink-0" />
                      {c.phone || <span className="text-gray-300 italic text-xs">—</span>}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="flex items-center gap-1.5 text-sm text-gray-700">
                      <Building2 size={12} className="text-gray-300 flex-shrink-0" />
                      {c.company_name || <span className="text-gray-300 italic text-xs">—</span>}
                    </span>
                  </td>
                  <td className="px-4 py-3.5"><StatusBadge active={c.is_active} /></td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      {canWrite && (
                        <button onClick={() => setModal(c)} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 hover:bg-green-50 transition">
                          <Edit2 size={13} />
                        </button>
                      )}
                      {isAdmin && (
                        <button onClick={() => handleDelete(c.id)} disabled={deletingId === c.id}
                          className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 transition disabled:opacity-40">
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal !== null && (
        <ContactModal contact={modal?.id ? modal : null} onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
    </div>
  );
}
