import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { automationService, userService, tagService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  Plus, Zap, Pencil, Trash2, ToggleLeft, ToggleRight,
  ChevronDown, ChevronUp, X, Check, RefreshCw, AlertTriangle,
  PlayCircle, List
} from 'lucide-react';

const EMPTY_RULE = {
  name: '',
  description: '',
  trigger_event: '',
  conditions: [],
  actions: [],
  is_active: true,
  run_order: 0,
  stop_on_match: false,
};

const EMPTY_CONDITION = { field: '', operator: 'equals', value: '' };
const EMPTY_ACTION = { type: '', value: '' };

const Badge = ({ children, color = 'gray' }) => {
  const colors = {
    green:  'bg-green-100/90 text-green-700 border border-green-200/70',
    blue:   'bg-blue-100/90 text-blue-700 border border-blue-200/70',
    red:    'bg-red-100/90 text-red-700 border border-red-200/70',
    gray:   'bg-gray-100/90 text-gray-500 border border-gray-200/70',
    orange: 'bg-orange-100/90 text-orange-700 border border-orange-200/70',
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${colors[color] || colors.gray}`}>
      {children}
    </span>
  );
};

// ── Rule Builder Modal ────────────────────────────────────────────────────────
const RuleModal = ({ rule, meta, technicians, tags, onSave, onClose }) => {
  const [form, setForm] = useState(rule ? { ...rule } : { ...EMPTY_RULE });
  const [saving, setSaving] = useState(false);

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const addCondition = () => setField('conditions', [...(form.conditions || []), { ...EMPTY_CONDITION }]);
  const updateCondition = (i, key, val) => {
    const updated = [...(form.conditions || [])];
    updated[i] = { ...updated[i], [key]: val };
    setField('conditions', updated);
  };
  const removeCondition = (i) => setField('conditions', form.conditions.filter((_, idx) => idx !== i));

  const addAction = () => setField('actions', [...(form.actions || []), { ...EMPTY_ACTION }]);
  const updateAction = (i, key, val) => {
    const updated = [...(form.actions || [])];
    updated[i] = { ...updated[i], [key]: val };
    setField('actions', updated);
  };
  const removeAction = (i) => setField('actions', form.actions.filter((_, idx) => idx !== i));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.trigger_event) {
      toast.error('Name and trigger event are required');
      return;
    }
    if (!form.actions?.length) {
      toast.error('At least one action is required');
      return;
    }
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } catch {
      toast.error('Failed to save rule');
    } finally {
      setSaving(false);
    }
  };

  const getActionValueInput = (action, i) => {
    const type = action.type;
    if (type === 'set_priority') {
      return (
        <select value={action.value} onChange={(e) => updateAction(i, 'value', e.target.value)}
          className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-green-400">
          <option value="">Select priority…</option>
          {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      );
    }
    if (type === 'set_status' || type === 'close_ticket') {
      if (type === 'close_ticket') return null;
      return (
        <select value={action.value} onChange={(e) => updateAction(i, 'value', e.target.value)}
          className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-green-400">
          <option value="">Select status…</option>
          {['pending', 'open', 'solved', 'reopened', 'closed'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      );
    }
    if (type === 'assign_to') {
      return (
        <select value={action.value} onChange={(e) => updateAction(i, 'value', e.target.value)}
          className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-green-400">
          <option value="">Select technician…</option>
          {technicians.map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name || t.username}</option>)}
        </select>
      );
    }
    if (type === 'add_tag' || type === 'remove_tag') {
      return (
        <select value={action.value} onChange={(e) => updateAction(i, 'value', e.target.value)}
          className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-green-400">
          <option value="">Select tag…</option>
          {tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      );
    }
    return (
      <input value={action.value} onChange={(e) => updateAction(i, 'value', e.target.value)}
        placeholder="Value…"
        className="flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-green-400" />
    );
  };

  const selCls = "border border-gray-200/80 bg-white/90 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-green-400/20 focus:border-green-400 transition-all hover:border-gray-300";
  const inCls  = `${selCls} flex-1`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-gray-100">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-xl bg-green-50 flex items-center justify-center">
              <Zap size={13} className="text-green-600" />
            </div>
            <h3 className="font-bold text-gray-900 text-sm">{rule ? 'Edit Rule' : 'New Workflow Rule'}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Rule Name *</label>
              <input value={form.name} onChange={(e) => setField('name', e.target.value)}
                placeholder="e.g. Auto-escalate urgent tickets"
                className="w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-green-400/20 focus:border-green-400 transition-all" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Description</label>
              <input value={form.description} onChange={(e) => setField('description', e.target.value)}
                placeholder="Optional description…"
                className="w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-green-400/20 focus:border-green-400 transition-all" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Trigger Event *</label>
              <select value={form.trigger_event} onChange={(e) => setField('trigger_event', e.target.value)}
                className="w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-green-400/20 focus:border-green-400 transition-all">
                <option value="">Select trigger…</option>
                {(meta?.triggers || []).map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="flex gap-4 items-end pb-1">
              {[['is_active','Active'],['stop_on_match','Stop on match']].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer select-none">
                  <div className={`w-8 h-4 rounded-full transition-all relative ${form[key] ? 'bg-green-500' : 'bg-gray-300'}`}
                    onClick={() => setField(key, !form[key])}>
                    <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${form[key] ? 'left-4' : 'left-0.5'}`} />
                  </div>
                  <span className="text-xs font-medium text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Conditions */}
          <div className="bg-gray-50/60 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Conditions (ALL must match)</label>
              <button type="button" onClick={addCondition}
                className="flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-900 px-2 py-1 rounded-lg hover:bg-green-50 border border-green-200/70 transition-all">
                <Plus size={11} /> Add
              </button>
            </div>
            {!form.conditions?.length && (
              <p className="text-xs text-gray-400 italic">No conditions — rule matches every event.</p>
            )}
            {(form.conditions || []).map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <select value={c.field} onChange={(e) => updateCondition(i, 'field', e.target.value)} className={selCls}>
                  <option value="">Field…</option>
                  {(meta?.condition_fields || []).map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
                <select value={c.operator} onChange={(e) => updateCondition(i, 'operator', e.target.value)} className={selCls}>
                  {(meta?.condition_operators || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {!['is_empty', 'is_not_empty'].includes(c.operator) && (
                  <input value={c.value} onChange={(e) => updateCondition(i, 'value', e.target.value)}
                    placeholder="Value…" className={inCls} />
                )}
                <button type="button" onClick={() => removeCondition(i)}
                  className="p-1 text-gray-300 hover:text-red-500 transition-colors flex-shrink-0">
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="bg-gray-50/60 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Actions *</label>
              <button type="button" onClick={addAction}
                className="flex items-center gap-1 text-xs font-semibold text-green-700 hover:text-green-900 px-2 py-1 rounded-lg hover:bg-green-50 border border-green-200/70 transition-all">
                <Plus size={11} /> Add
              </button>
            </div>
            {!form.actions?.length && (
              <p className="text-xs text-gray-400 italic">No actions added yet.</p>
            )}
            {(form.actions || []).map((a, i) => (
              <div key={i} className="flex items-center gap-2">
                <select value={a.type} onChange={(e) => updateAction(i, 'type', e.target.value)} className={selCls}>
                  <option value="">Action type…</option>
                  {(meta?.action_types || []).map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                {getActionValueInput(a, i)}
                <button type="button" onClick={() => removeAction(i)}
                  className="p-1 text-gray-300 hover:text-red-500 transition-colors flex-shrink-0">
                  <X size={13} />
                </button>
              </div>
            ))}
          </div>
        </form>

        <div className="px-6 py-4 border-t border-gray-100/80 flex justify-end gap-2">
          <button type="button" onClick={onClose}
            className="px-4 py-2.5 text-sm text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex items-center gap-1.5 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
            {saving ? <RefreshCw size={13} className="animate-spin" /> : <Check size={13} />}
            {rule ? 'Update Rule' : 'Create Rule'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────
export const WorkflowRulesPage = () => {
  const { user } = useAuth();
  const [rules, setRules] = useState([]);
  const [meta, setMeta] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalRule, setModalRule] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [tab, setTab] = useState('rules'); // 'rules' | 'log'
  const [executions, setExecutions] = useState([]);
  const [execLoading, setExecLoading] = useState(false);

  const canManage = ['admin', 'manager'].includes(user?.role);

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const data = await automationService.getRules();
      setRules(data?.results || data || []);
    } catch {
      toast.error('Failed to load workflow rules');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadExecutions = useCallback(async () => {
    setExecLoading(true);
    try {
      const data = await automationService.getExecutions({ page_size: 50 });
      setExecutions(data?.results || data || []);
    } catch {
      toast.error('Failed to load execution log');
    } finally {
      setExecLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
    automationService.getMeta().then(setMeta).catch(() => {});
    userService.getTechnicians().then((d) => setTechnicians(d?.results || d || [])).catch(() => {});
    tagService.getAll().then((d) => setTags(d?.results || d || [])).catch(() => {});
  }, [loadRules]);

  useEffect(() => {
    if (tab === 'log') loadExecutions();
  }, [tab, loadExecutions]);

  const handleSave = async (form) => {
    if (form.id) {
      const updated = await automationService.updateRule(form.id, form);
      setRules((prev) => prev.map((r) => r.id === updated.id ? updated : r));
      toast.success('Rule updated');
    } else {
      const created = await automationService.createRule(form);
      setRules((prev) => [...prev, created]);
      toast.success('Rule created');
    }
  };

  const handleToggle = async (id) => {
    try {
      const result = await automationService.toggleRule(id);
      setRules((prev) => prev.map((r) => r.id === id ? { ...r, is_active: result.is_active } : r));
    } catch {
      toast.error('Failed to toggle rule');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this rule?')) return;
    try {
      await automationService.deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
      toast.success('Rule deleted');
    } catch {
      toast.error('Failed to delete rule');
    }
  };

  const RESULT_COLORS = { matched: 'green', skipped: 'gray', error: 'red' };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-50 flex items-center justify-center">
              <Zap size={22} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Workflow Automation</h1>
              <p className="text-gray-400 text-sm mt-0.5">{rules.length} rule{rules.length !== 1 ? 's' : ''} configured</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={tab === 'rules' ? loadRules : loadExecutions}
              className="p-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 transition-all">
              <RefreshCw size={14} />
            </button>
            {canManage && (
              <button onClick={() => { setModalRule(null); setShowModal(true); }}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                <Plus size={14} /> New Rule
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white border border-gray-100 rounded-xl p-1 w-fit">
        {[['rules', Zap, 'Rules'], ['log', List, 'Execution Log']].map(([id, Icon, label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              tab === id
                ? 'bg-green-600 text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}>
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {/* Rules List */}
      {tab === 'rules' && (
        <div className="space-y-2.5">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-gray-400">Loading rules…</span>
            </div>
          ) : rules.length === 0 ? (
            <div className="py-16 bg-white rounded-2xl border border-gray-100 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
                <Zap size={24} className="text-gray-300" />
              </div>
              <p className="font-semibold text-gray-500">No workflow rules yet</p>
              {canManage && <p className="text-xs text-gray-400">Click "New Rule" to automate ticket actions</p>}
            </div>
          ) : (
            rules.map((rule) => (
              <div key={rule.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:border-gray-200 transition-all overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${rule.is_active ? 'bg-green-500' : 'bg-gray-300'}`} />
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 truncate text-sm">{rule.name}</p>
                      {rule.description && <p className="text-xs text-gray-400 truncate mt-0.5">{rule.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Badge color="blue">
                      {meta?.triggers?.find((t) => t.value === rule.trigger_event)?.label || rule.trigger_event}
                    </Badge>
                    <span className="text-xs text-gray-400 font-medium">{rule.execution_count} runs</span>
                    {canManage && (
                      <>
                        <button onClick={() => handleToggle(rule.id)}
                          className={`p-1.5 rounded-lg transition-all ${rule.is_active ? 'text-green-600 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-50'}`}
                          title={rule.is_active ? 'Disable' : 'Enable'}>
                          {rule.is_active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                        </button>
                        <button onClick={() => { setModalRule(rule); setShowModal(true); }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all">
                          <Pencil size={13} />
                        </button>
                        <button onClick={() => handleDelete(rule.id)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all">
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                    <button onClick={() => setExpandedId(expandedId === rule.id ? null : rule.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-all">
                      {expandedId === rule.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>
                </div>

                {expandedId === rule.id && (
                  <div className="border-t border-gray-50/80 px-5 py-4 grid grid-cols-2 gap-5 bg-gray-50/40">
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Conditions</p>
                      {!rule.conditions?.length
                        ? <p className="text-xs text-gray-400 italic">Always matches (no conditions)</p>
                        : rule.conditions.map((c, i) => (
                          <p key={i} className="text-xs text-gray-600 mb-1.5">
                            <span className="font-bold">{c.field}</span>
                            <span className="text-gray-400 mx-1">{c.operator}</span>
                            <span className="font-bold text-green-700">{c.value || '–'}</span>
                          </p>
                        ))
                      }
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Actions</p>
                      {rule.actions?.map((a, i) => (
                        <p key={i} className="text-xs text-gray-600 mb-1.5">
                          <span className="font-bold">{meta?.action_types?.find((t) => t.value === a.type)?.label || a.type}</span>
                          {a.value && <span className="text-gray-400"> → <span className="font-semibold text-gray-700">{a.value}</span></span>}
                        </p>
                      ))}
                    </div>
                    {rule.stop_on_match && (
                      <p className="col-span-2 text-xs font-bold text-orange-600 flex items-center gap-1.5">
                        <Zap size={11} /> Stop processing further rules on match
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Execution Log */}
      {tab === 'log' && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {execLoading ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-gray-400">Loading log…</span>
            </div>
          ) : executions.length === 0 ? (
            <div className="py-16 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
                <PlayCircle size={24} className="text-gray-300" />
              </div>
              <p className="text-gray-500 font-semibold">No executions yet</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100/80">
                  {['Rule','Ticket','Trigger','Result','Actions Applied','When'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {executions.map((ex) => (
                  <tr key={ex.id} className="border-b border-gray-50/80 hover:bg-gray-50/60 transition-colors">
                    <td className="px-4 py-3 text-xs font-bold text-gray-700">{ex.rule_name || '—'}</td>
                    <td className="px-4 py-3 text-xs font-mono font-bold text-green-700">#{ex.ticket_number || ex.ticket}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{ex.trigger_event}</td>
                    <td className="px-4 py-3"><Badge color={RESULT_COLORS[ex.result] || 'gray'}>{ex.result}</Badge></td>
                    <td className="px-4 py-3 text-xs text-gray-500 max-w-[200px] truncate">{ex.actions_applied?.join(', ') || '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">{new Date(ex.executed_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {showModal && (
        <RuleModal
          rule={modalRule}
          meta={meta}
          technicians={technicians}
          tags={tags}
          onSave={handleSave}
          onClose={() => { setShowModal(false); setModalRule(null); }}
        />
      )}
    </div>
  );
};
