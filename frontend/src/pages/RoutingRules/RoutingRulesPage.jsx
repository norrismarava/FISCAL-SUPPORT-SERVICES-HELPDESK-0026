import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { routingRuleService, userService } from '../../services/api';
import {
  Shuffle, Plus, Trash2, Edit2, X, ChevronDown, ChevronUp,
  Play, CheckCircle, AlertCircle, Info
} from 'lucide-react';

const RULE_TYPES = [
  { value: 'customer', label: 'Customer Name', hint: 'Match by customer/company name substring' },
  { value: 'fault_type', label: 'Fault Type (Job)', hint: 'Match by job fault type code' },
  { value: 'service_type', label: 'Service Type (Ticket)', hint: 'Match by ticket service type ID' },
  { value: 'region', label: 'Region / Area', hint: 'Match by region keyword in notes/address' },
  { value: 'keyword', label: 'Keyword (Subject/Message)', hint: 'Match any keyword in subject or message' },
  { value: 'priority', label: 'Priority', hint: 'Match ticket priority level' },
];

const PRIORITY_OPTIONS = ['low', 'medium', 'high', 'urgent'];
const FAULT_TYPE_OPTIONS = [
  'license_tax_rate', 'tax_rate', 'inhouse_license', 'inhouse_license_reinstall',
  'makute_license_reinstall', 'reinstallation', 'virtual_installation', 'support',
  'smartmini_new_install', 'smartmini_license_renew', 'makute_license_renewal',
];

const Badge = ({ children, color = 'gray' }) => {
  const colors = {
    green:  'bg-green-100/90 text-green-700 border border-green-200/70',
    yellow: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',
    red:    'bg-red-100/90 text-red-700 border border-red-200/70',
    blue:   'bg-blue-100/90 text-blue-700 border border-blue-200/70',
    gray:   'bg-gray-100/90 text-gray-500 border border-gray-200/70',
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${colors[color] || colors.gray}`}>{children}</span>
  );
};

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto border border-gray-100">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        <button onClick={onClose} className="p-1.5 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
          <X size={15} />
        </button>
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  </div>
);

const RuleForm = ({ initial, technicians, onSave, onCancel, loading }) => {
  const [form, setForm] = useState({
    name: '',
    rule_type: 'customer',
    match_value: '',
    preferred_technician_ids: [],
    strategy: 'least_load',
    is_active: true,
    priority: 10,
    applies_to: 'both',
    ...initial,
    preferred_technician_ids: initial?.preferred_technician_ids || [],
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleTech = (id) => {
    const cur = form.preferred_technician_ids;
    set('preferred_technician_ids', cur.includes(id) ? cur.filter((t) => t !== id) : [...cur, id]);
  };

  const ruleTypeMeta = RULE_TYPES.find((r) => r.value === form.rule_type);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Rule name is required'); return; }
    if (!form.match_value.trim()) { toast.error('Match value is required'); return; }
    onSave(form);
  };

  const fc = "w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-400 focus:ring-2 focus:ring-green-400/20 outline-none transition-all";
  const lc = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-blue-50/80 border border-blue-100/80 rounded-xl px-4 py-3 flex items-start gap-2 text-xs text-blue-700">
        <Info size={13} className="mt-0.5 flex-shrink-0" />
        <span>When an incoming ticket or job matches this rule, the system will automatically assign it to the preferred technician(s) if available.</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className={lc}>Rule Name *</label>
          <input value={form.name} onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Harare – Software Support" className={fc} />
        </div>
        <div>
          <label className={lc}>Applies To</label>
          <select value={form.applies_to} onChange={(e) => set('applies_to', e.target.value)} className={fc}>
            <option value="both">Tickets & Jobs</option>
            <option value="ticket">Tickets Only</option>
            <option value="job">Jobs Only</option>
          </select>
        </div>
        <div>
          <label className={lc}>Priority (lower = first)</label>
          <input type="number" min="1" max="100" value={form.priority}
            onChange={(e) => set('priority', parseInt(e.target.value, 10))} className={fc} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={lc}>Condition Type *</label>
          <select value={form.rule_type} onChange={(e) => set('rule_type', e.target.value)} className={fc}>
            {RULE_TYPES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          {ruleTypeMeta && <p className="text-[10px] text-gray-400 mt-1">{ruleTypeMeta.hint}</p>}
        </div>
        <div>
          <label className={lc}>Match Value *</label>
          {form.rule_type === 'fault_type' ? (
            <select value={form.match_value} onChange={(e) => set('match_value', e.target.value)} className={fc}>
              <option value="">Select fault type…</option>
              {FAULT_TYPE_OPTIONS.map((f) => <option key={f} value={f}>{f.replace(/_/g,' ')}</option>)}
            </select>
          ) : form.rule_type === 'priority' ? (
            <select value={form.match_value} onChange={(e) => set('match_value', e.target.value)} className={fc}>
              <option value="">Select priority…</option>
              {PRIORITY_OPTIONS.map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase()+p.slice(1)}</option>)}
            </select>
          ) : (
            <input value={form.match_value} onChange={(e) => set('match_value', e.target.value)}
              placeholder={form.rule_type==='customer'?'e.g. ZIMRA':form.rule_type==='keyword'?'e.g. payroll, pastel':'e.g. harare'}
              className={fc} />
          )}
        </div>
      </div>

      <div>
        <label className={lc}>Assignment Strategy</label>
        <select value={form.strategy} onChange={(e) => set('strategy', e.target.value)} className={fc}>
          <option value="least_load">Least Load (default)</option>
          <option value="round_robin">Round Robin</option>
          <option value="preferred_only">Preferred Technicians Only</option>
        </select>
      </div>

      <div>
        <label className={lc}>Preferred Technicians</label>
        <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto border border-gray-100/80 rounded-xl p-2 bg-gray-50/60">
          {technicians.map((t) => (
            <label key={t.id} className={`flex items-center gap-2 cursor-pointer px-2 py-1.5 rounded-lg transition-all ${
              form.preferred_technician_ids.includes(t.id) ? 'bg-green-50 border border-green-200/70' : 'hover:bg-white'
            }`}>
              <div className={`w-3.5 h-3.5 rounded border-2 flex-shrink-0 flex items-center justify-center transition-all ${
                form.preferred_technician_ids.includes(t.id) ? 'bg-green-500 border-green-500' : 'border-gray-300'
              }`} onClick={() => toggleTech(t.id)}>
                {form.preferred_technician_ids.includes(t.id) && <Play size={6} className="text-white" />}
              </div>
              <span className="text-xs text-gray-700 truncate">{t.first_name} {t.last_name || t.username}</span>
            </label>
          ))}
          {technicians.length === 0 && <p className="text-xs text-gray-400 col-span-2 py-2 text-center">No technicians found</p>}
        </div>
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer">
        <div className={`w-9 h-5 rounded-full transition-all relative ${form.is_active ? 'bg-green-500' : 'bg-gray-300'}`}
          onClick={() => set('is_active', !form.is_active)}>
          <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${form.is_active ? 'left-4' : 'left-0.5'}`} />
        </div>
        <span className="text-sm font-medium text-gray-700">Rule is active</span>
      </label>

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={loading}
          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
          {loading ? 'Saving…' : 'Save Rule'}
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
};

export const RoutingRulesPage = () => {
  const [rules, setRules] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [expanded, setExpanded] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [rulesData, techData] = await Promise.all([
        routingRuleService.getAll().catch(() => []),
        userService.getTechnicians().catch(() => ({ results: [] })),
      ]);
      setRules(rulesData?.results || rulesData || []);
      setTechnicians(techData?.results || techData || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (data) => {
    setSaving(true);
    try {
      if (editItem?.id) {
        const updated = await routingRuleService.update(editItem.id, data);
        setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        toast.success('Rule updated');
      } else {
        const created = await routingRuleService.create(data);
        setRules((prev) => [...prev, created]);
        toast.success('Rule created');
      }
      setShowModal(false);
      setEditItem(null);
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to save rule');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this routing rule?')) return;
    try {
      await routingRuleService.delete(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
      toast.success('Rule deleted');
    } catch {
      toast.error('Failed to delete rule');
    }
  };

  const handleToggle = async (rule) => {
    try {
      const updated = await routingRuleService.update(rule.id, { is_active: !rule.is_active });
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      toast.success(`Rule ${updated.is_active ? 'activated' : 'deactivated'}`);
    } catch {
      toast.error('Failed to update rule');
    }
  };

  const techName = (id) => {
    const t = technicians.find((t) => t.id === id);
    return t ? `${t.first_name} ${t.last_name || t.username}`.trim() : `#${id}`;
  };

  const sorted = [...rules].sort((a, b) => (a.priority || 10) - (b.priority || 10));

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <Shuffle size={22} className="text-indigo-600" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Routing Rules</h1>
              <p className="text-gray-400 text-sm mt-0.5">Define if/then conditions for automatic assignment</p>
            </div>
          </div>
          <button onClick={() => { setEditItem(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
            <Plus size={14} /> Add Rule
          </button>
        </div>
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-100 rounded-2xl px-5 py-4 flex items-start gap-3">
        <Info size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-700 leading-relaxed">
          <strong>How it works:</strong> Rules are evaluated in priority order (lowest number first). The first matching rule assigns to the preferred technician(s). If none are available, the system falls back to the default least-load strategy.
        </p>
      </div>

      {/* Rules list */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
            <span className="text-sm text-gray-400">Loading rules…</span>
          </div>
        ) : sorted.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
              <Shuffle size={24} className="text-gray-300" />
            </div>
            <p className="font-semibold text-gray-500">No routing rules yet</p>
            <p className="text-xs text-gray-400">Add your first rule to automate assignments</p>
          </div>
        ) : (
          <div>
            {sorted.map((rule, idx) => (
              <div key={rule.id} className="border-b border-gray-100 last:border-0">
                <div className="flex items-center gap-4 p-5">
                  <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-xs font-black text-indigo-600 flex-shrink-0">
                    {rule.priority || idx + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-gray-900 text-sm">{rule.name}</p>
                      <Badge color={rule.is_active ? 'green' : 'gray'}>{rule.is_active ? 'Active' : 'Inactive'}</Badge>
                      <Badge color="blue">{RULE_TYPES.find((r) => r.value === rule.rule_type)?.label || rule.rule_type}</Badge>
                      <Badge color="yellow">{rule.applies_to || 'both'}</Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500 flex-wrap">
                      <span className="font-bold text-gray-700">IF</span>
                      <span className="text-gray-500">{rule.rule_type?.replace('_',' ')}</span>
                      <span className="font-bold text-gray-700">contains</span>
                      <span className="font-mono text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded-md">"{rule.match_value}"</span>
                      <span className="text-gray-400">→</span>
                      <span className="font-bold text-gray-700">ASSIGN</span>
                      <span className="text-gray-500">{rule.preferred_technician_ids?.length > 0 ? rule.preferred_technician_ids.map(techName).join(', ') : 'any available'}</span>
                      <span className="text-gray-400">via</span>
                      <span className="font-semibold text-gray-600">{rule.strategy || 'least_load'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => setExpanded(expanded === rule.id ? null : rule.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-all">
                      {expanded === rule.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <button onClick={() => handleToggle(rule)}
                      className={`p-1.5 rounded-lg transition-all ${rule.is_active ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-100'}`}>
                      {rule.is_active ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
                    </button>
                    <button onClick={() => { setEditItem(rule); setShowModal(true); }}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all">
                      <Edit2 size={14} />
                    </button>
                    <button onClick={() => handleDelete(rule.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {expanded === rule.id && (
                  <div className="mx-5 mb-5 bg-gray-50/80 rounded-2xl p-4">
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                      {[['Rule Type', rule.rule_type], ['Match Value', `"${rule.match_value}"`], ['Strategy', rule.strategy||'least_load'], ['Applies To', rule.applies_to||'both']].map(([k,v]) => (
                        <div key={k} className="flex items-center gap-2">
                          <span className="text-gray-400 w-24 flex-shrink-0">{k}:</span>
                          <span className="font-bold text-gray-700">{v}</span>
                        </div>
                      ))}
                      <div className="col-span-2 flex items-start gap-2">
                        <span className="text-gray-400 w-24 flex-shrink-0">Technicians:</span>
                        <span className="font-bold text-gray-700">
                          {rule.preferred_technician_ids?.length > 0 ? rule.preferred_technician_ids.map(techName).join(', ') : 'None (any available)'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <Modal
          title={editItem ? 'Edit Routing Rule' : 'New Routing Rule'}
          onClose={() => { setShowModal(false); setEditItem(null); }}
        >
          <RuleForm
            initial={editItem}
            technicians={technicians}
            onSave={handleSave}
            onCancel={() => { setShowModal(false); setEditItem(null); }}
            loading={saving}
          />
        </Modal>
      )}
    </div>
  );
};
