import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { dashboardService } from '../../services/api';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import { useAuth } from '../../contexts/AuthContext';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  FileText, Download, Send, Plus, Trash2, Edit2, Play,
  Calendar, Clock, Mail, CheckCircle, X, RefreshCw,
  TrendingUp, TrendingDown, Users, DollarSign, Ticket,
  Briefcase, Star, AlertTriangle, BarChart2, Activity,
  ArrowUpRight, ArrowDownRight, Minus,
} from 'lucide-react';
import { formatDate } from '../../utils/formatters';

const INTERVALS = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'hourly'];
const FORMATS = ['csv', 'pdf', 'xlsx'];
const FIELD_OPTIONS = [
  { key: 'jobs', label: 'Jobs Summary' },
  { key: 'tickets', label: 'Tickets Summary' },
  { key: 'technician_performance', label: 'Technician Performance' },
  { key: 'financial', label: 'Financial Data' },
  { key: 'sla', label: 'SLA Metrics' },
  { key: 'csat', label: 'Customer Satisfaction' },
];


const PIE_COLORS   = ['#16a34a','#15803d','#22c55e','#4ade80','#86efac','#f59e0b','#f97316','#ef4444'];
const PRIO_COLORS  = { low: '#22c55e', medium: '#f59e0b', high: '#f97316', urgent: '#ef4444' };

const fmt = (n) => n == null ? '—' : Number(n).toLocaleString();
const fmtUSD = (n) => n == null ? '—' : `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n, d) => (!d ? 0 : Math.round((n / d) * 100));

const Trend = ({ val }) => {
  if (val == null) return null;
  if (val > 0)  return <span className="inline-flex items-center gap-0.5 text-emerald-600 text-xs font-bold"><ArrowUpRight size={11}/>{val}%</span>;
  if (val < 0)  return <span className="inline-flex items-center gap-0.5 text-red-500 text-xs font-bold"><ArrowDownRight size={11}/>{Math.abs(val)}%</span>;
  return <span className="inline-flex items-center gap-0.5 text-gray-400 text-xs font-bold"><Minus size={11}/>0%</span>;
};

const KpiCard = ({ label, value, sub, icon: Icon, accent = 'text-green-600', bg = 'bg-green-50', trend }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-start justify-between gap-3">
    <div className="flex-1 min-w-0">
      <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-2xl font-black text-gray-900 leading-none">{value}</p>
      {(sub || trend != null) && (
        <div className="flex items-center gap-2 mt-1.5">
          {sub && <span className="text-[11px] text-gray-400">{sub}</span>}
          <Trend val={trend} />
        </div>
      )}
    </div>
    <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center flex-shrink-0`}>
      <Icon size={18} className={accent} />
    </div>
  </div>
);

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  if (!canViewReports) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
        <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500">
          <AlertTriangle size={20} />
        </div>
        <h2 className="text-lg font-black text-gray-900">Reports Access Restricted</h2>
        <p className="text-sm text-gray-500 mt-2">
          Reports are available to accounts, managers, and admins only.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-bold text-gray-700 mb-1">{label}</p>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: p.color }} />
          <span className="text-gray-500 capitalize">{p.name}</span>
          <span className="font-bold text-gray-900 ml-1">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

const BarMini = ({ value, max, color = '#16a34a' }) => {
  const w = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${w}%`, background: color }} />
      </div>
      <span className="text-xs font-bold text-gray-700 w-8 text-right">{value}</span>
    </div>
  );
};

const InsightChip = ({ icon: Icon, text, tone = 'green' }) => {
  const cls = { green: 'bg-emerald-50 text-emerald-700 border-emerald-200', amber: 'bg-amber-50 text-amber-700 border-amber-200', red: 'bg-red-50 text-red-700 border-red-200', blue: 'bg-blue-50 text-blue-700 border-blue-200' }[tone];
  return (
    <div className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ${cls}`}>
      <Icon size={13} className="mt-0.5 flex-shrink-0" />{text}
    </div>
  );
};

// ── Tab button ─────────────────────────────────────────────────────────────────
const TabBtn = ({ active, onClick, children }) => (
  <button onClick={onClick}
    className={`px-4 py-2 text-sm font-bold rounded-xl transition-all ${active ? 'bg-green-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}>
    {children}
  </button>
);

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-gray-100">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        <button onClick={onClose} className="p-1.5 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
          <X size={16} />
        </button>
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  </div>
);

const ScheduleForm = ({ initial, onSave, onCancel, loading }) => {
  const [form, setForm] = useState({
    name: '',
    interval: 'daily',
    recipients: '',
    format: 'csv',
    include_fields: [],
    is_active: true,
    ...initial,
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleField = (key) => {
    const cur = form.include_fields || [];
    set('include_fields', cur.includes(key) ? cur.filter((f) => f !== key) : [...cur, key]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    if (!form.recipients.trim()) { toast.error('Recipients are required'); return; }
    const recipients = form.recipients.split(',').map((r) => r.trim()).filter(Boolean);
    onSave({ ...form, recipients });
  };

  const fc = "w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-400 focus:ring-2 focus:ring-green-400/20 outline-none transition-all";
  const lc = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className={lc}>Schedule Name *</label>
        <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Monthly Operations Report" className={fc} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={lc}>Interval *</label>
          <select value={form.interval} onChange={(e) => set('interval', e.target.value)} className={fc}>
            {INTERVALS.map((i) => <option key={i} value={i}>{i.charAt(0).toUpperCase() + i.slice(1)}</option>)}
          </select>
        </div>
        <div>
          <label className={lc}>Format</label>
          <select value={form.format} onChange={(e) => set('format', e.target.value)} className={fc}>
            {FORMATS.map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className={lc}>Recipients (comma-separated) *</label>
        <input value={form.recipients} onChange={(e) => set('recipients', e.target.value)}
          placeholder="admin@fss.co.zw, manager@fss.co.zw" className={fc} />
      </div>
      <div>
        <label className={lc}>Include Sections</label>
        <div className="grid grid-cols-2 gap-2">
          {FIELD_OPTIONS.map((f) => (
            <label key={f.key} className={`flex items-center gap-2 cursor-pointer p-2 rounded-xl border transition-all ${
              (form.include_fields||[]).includes(f.key) ? 'border-green-300 bg-green-50/70' : 'border-gray-100 hover:border-gray-200'
            }`}>
              <div className={`w-4 h-4 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                (form.include_fields||[]).includes(f.key) ? 'bg-green-500 border-green-500' : 'border-gray-300'
              }`} onClick={() => toggleField(f.key)}>
                {(form.include_fields||[]).includes(f.key) && <CheckCircle size={10} className="text-white" />}
              </div>
              <span className="text-xs font-medium text-gray-700">{f.label}</span>
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2.5 cursor-pointer">
        <div className={`w-9 h-5 rounded-full transition-all relative ${form.is_active ? 'bg-green-500' : 'bg-gray-300'}`}
          onClick={() => set('is_active', !form.is_active)}>
          <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${form.is_active ? 'left-4' : 'left-0.5'}`} />
        </div>
        <span className="text-sm font-medium text-gray-700">Active — send on schedule</span>
      </label>
      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={loading}
          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
          {loading ? 'Saving…' : 'Save Schedule'}
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
};

export const ReportsPage = () => {
  const { user } = useAuth();
  const canViewReports = ['admin', 'manager', 'accounts'].includes(user?.role);
  // ── Analytics state ────────────────────────────────────────────────────────
  const [stats, setStats]         = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [refreshing, setRefreshing]     = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  // ── Schedule/export state (all original logic preserved) ──────────────────
  const [schedules, setSchedules]   = useState([]);
  const [schedLoading, setSchedLoading] = useState(true);
  const [saving, setSaving]         = useState(false);
  const [showModal, setShowModal]   = useState(false);
  const [editItem, setEditItem]     = useState(null);
  const [exporting, setExporting]   = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exportForm, setExportForm] = useState({ interval: 'daily', format: 'csv', include_fields: [] });
  const [generateForm, setGenerateForm] = useState({ interval: 'daily', recipients: '' });

  // ── Load analytics stats ──────────────────────────────────────────────────
  const loadStats = useCallback(async (range, isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setStatsLoading(true);
    try {
      const params = { period: range?.apiPeriod || 'month' };
      if (range?.fromISO) params.date_from = range.fromISO;
      if (range?.toISO)   params.date_to   = range.toISO;
      const data = await dashboardService.getStats(params);
      setStats(data);
    } catch { /* silently degrade */ }
    finally { setStatsLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadStats(dateRange); }, [dateRange]);

  // ── Load schedules ────────────────────────────────────────────────────────
  const loadSchedules = useCallback(async () => {
    setSchedLoading(true);
    try {
      const data = await dashboardService.getReportSchedules();
      setSchedules(data?.results || data || []);
    } catch { setSchedules([]); }
    finally { setSchedLoading(false); }
  }, []);

  useEffect(() => { loadSchedules(); }, []);

  // ── Handlers (all original) ───────────────────────────────────────────────
  const handleSaveSchedule = async (data) => {
    setSaving(true);
    try {
      if (editItem?.id) {
        const updated = await dashboardService.updateReportSchedule(editItem.id, data);
        setSchedules((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        toast.success('Schedule updated');
      } else {
        const created = await dashboardService.createReportSchedule(data);
        setSchedules((prev) => [...prev, created]);
        toast.success('Schedule created');
      }
      setShowModal(false); setEditItem(null);
    } catch (err) { toast.error(err?.response?.data?.detail || 'Failed to save schedule'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this schedule?')) return;
    try {
      await dashboardService.deleteReportSchedule(id);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      toast.success('Schedule deleted');
    } catch { toast.error('Failed to delete schedule'); }
  };

  const handleSendNow = async (id, name) => {
    try { await dashboardService.sendReportNow(id); toast.success(`"${name}" sent successfully`); }
    catch { toast.error('Failed to send report'); }
  };

  const parseErrorMessage = async (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (data instanceof Blob) {
      try {
        const text = await data.text();
        if (!text) return fallback;
        try {
          const parsed = JSON.parse(text);
          return parsed?.error || parsed?.detail || text;
        } catch {
          return text;
        }
      } catch {
        return fallback;
      }
    }
    if (typeof data === 'string') return data;
    if (typeof data === 'object') return data.error || data.detail || fallback;
    return fallback;
  };

  const handleExport = async () => {
    if (!canViewReports) {
      toast.error('Reports are available to accounts, managers, and admins only.');
      return;
    }
    setExporting(true);
    try {
      const resp = await dashboardService.exportReport(exportForm);
      const blob = new Blob([resp.data], { type: resp.headers['content-type'] });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url;
      a.download = `fss_report_${exportForm.interval}_${Date.now()}.${exportForm.format}`;
      a.click(); URL.revokeObjectURL(url);
      toast.success('Report exported');
    } catch (err) {
      const msg = await parseErrorMessage(err, 'Export failed');
      toast.error(msg);
    }
    finally { setExporting(false); }
  };

  const handleGenerate = async () => {
    if (!canViewReports) {
      toast.error('Reports are available to accounts, managers, and admins only.');
      return;
    }
    if (!generateForm.recipients.trim()) { toast.error('Enter recipient emails'); return; }
    setGenerating(true);
    try {
      const recipients = generateForm.recipients.split(',').map((r) => r.trim()).filter(Boolean);
      const result = await dashboardService.generateReport({ ...generateForm, recipients });
      toast.success(`Report generated & emailed to ${result.recipients?.join(', ')}`);
    } catch (err) {
      const msg = await parseErrorMessage(err, 'Failed to generate report');
      toast.error(msg);
    }
    finally { setGenerating(false); }
  };

  // ── Derived analytics ─────────────────────────────────────────────────────
  const ts  = stats?.ticket_stats       || {};
  const js  = stats?.job_stats          || {};
  const fin = stats?.financial_summary  || {};
  const usr = stats?.user_stats         || {};
  const ta  = stats?.time_analytics     || [];
  const pb  = stats?.priority_breakdown || {};
  const tp  = stats?.technician_performance || [];
  const ftypes = stats?.fault_types        || [];
  const sdist  = stats?.service_type_dist  || [];

  const slaRate   = ts.total ? pct((ts.total - (ts.sla_breached || 0)), ts.total) : null;
  const csatAvg   = fin.csat_avg ?? null;
  const resolRate = ts.total ? pct((ts.solved || 0) + (ts.closed || 0), ts.total) : null;

  const prioData = Object.entries(pb).map(([k, v]) => ({ name: k, value: v, fill: PRIO_COLORS[k] || '#22c55e' }));
  const serviceData = sdist.map((s, i) => ({ name: s.name, value: s.count, fill: PIE_COLORS[i % PIE_COLORS.length] }));

  // Smart auto-insights
  const insights = [];
  if (slaRate !== null && slaRate < 80) insights.push({ icon: AlertTriangle, text: `SLA compliance is ${slaRate}% — review overdue tickets`, tone: 'red' });
  if (slaRate !== null && slaRate >= 95) insights.push({ icon: CheckCircle, text: `Excellent SLA compliance at ${slaRate}%`, tone: 'green' });
  if (ts.new_this_period > 0) insights.push({ icon: TrendingUp, text: `${fmt(ts.new_this_period)} new tickets opened this period`, tone: 'blue' });
  if (usr.new_clients_this_period > 0) insights.push({ icon: Users, text: `${fmt(usr.new_clients_this_period)} new clients acquired this period`, tone: 'green' });
  if (fin.outstanding > 0) insights.push({ icon: DollarSign, text: `${fmtUSD(fin.outstanding)} outstanding balance requires follow-up`, tone: 'amber' });
  if (csatAvg !== null && csatAvg >= 4.5) insights.push({ icon: Star, text: `Customer satisfaction is outstanding at ${Number(csatAvg).toFixed(1)}/5`, tone: 'green' });

  const inputCls = "w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-400 focus:ring-2 focus:ring-green-400/20 outline-none transition-all";
  const labelCls = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  const maxTech = Math.max(...tp.map((t) => t.tickets_handled || 0), 1);

  return (
    <div className="space-y-5 animate-fade-in">

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-sm">
              <BarChart2 size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Reports & Analytics</h1>
              <p className="text-gray-400 text-sm mt-0.5">Live insights · exportable data · automated delivery</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Calendar date-range picker */}
            <DateRangePicker
              value={dateRange}
              onChange={(range) => setDateRange(range)}
              align="right"
            />
            <button onClick={() => loadStats(dateRange, true)} disabled={refreshing}
              className="p-2 rounded-xl border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 transition-all">
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button onClick={() => { setEditItem(null); setShowModal(true); }}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
              <Plus size={15} /> New Schedule
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
      {statsLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 animate-pulse h-[90px]">
              <div className="h-3 bg-gray-100 rounded w-2/3 mb-3" /><div className="h-6 bg-gray-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <KpiCard label="Total Tickets" value={fmt(ts.total)} sub={`${fmt(ts.new_this_period)} new`} icon={Ticket} />
          <KpiCard label="Open Tickets"  value={fmt((ts.open||0)+(ts.in_progress||0))} sub="in progress" icon={Activity} accent="text-orange-600" bg="bg-orange-50" />
          <KpiCard label="Jobs"          value={fmt(js.total)} sub={`${fmt(js.completed)} done`} icon={Briefcase} accent="text-blue-600" bg="bg-blue-50" />
          <KpiCard label="New Clients"   value={fmt(usr.new_clients_this_period ?? usr.total_clients)} sub="this period" icon={Users} accent="text-violet-600" bg="bg-violet-50" />
          <KpiCard label="Invoiced"      value={fmtUSD(fin.total_invoiced)} sub={`${fmtUSD(fin.outstanding)} outstanding`} icon={DollarSign} accent="text-emerald-600" bg="bg-emerald-50" />
          <KpiCard label="SLA / CSAT"    value={slaRate != null ? `${slaRate}%` : '—'} sub={csatAvg != null ? `CSAT ${Number(csatAvg).toFixed(1)}/5` : ''} icon={Star} accent="text-amber-600" bg="bg-amber-50" />
        </div>
      )}

      {/* ── Smart Insights ─────────────────────────────────────────────────── */}
      {!statsLoading && insights.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Activity size={11} /> Smart Insights
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {insights.map((ins, i) => <InsightChip key={i} icon={ins.icon} text={ins.text} tone={ins.tone} />)}
          </div>
        </div>
      )}

      {/* ── Analytics Tabs ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Tab bar */}
        <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2 overflow-x-auto">
          <TabBtn active={activeTab === 'overview'}     onClick={() => setActiveTab('overview')}>Overview</TabBtn>
          <TabBtn active={activeTab === 'performance'}  onClick={() => setActiveTab('performance')}>Performance</TabBtn>
          <TabBtn active={activeTab === 'financial'}    onClick={() => setActiveTab('financial')}>Financial</TabBtn>
          <TabBtn active={activeTab === 'distribution'} onClick={() => setActiveTab('distribution')}>Distribution</TabBtn>
        </div>

        <div className="p-5">
          {statsLoading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
              <span className="text-sm text-gray-400">Loading analytics…</span>
            </div>
          ) : (
            <>
              {/* ── Overview tab ─────────────────────────────────────────── */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Trend chart */}
                  <div>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Tickets & Jobs — Trend</p>
                    {ta.length > 0 ? (
                      <ResponsiveContainer width="100%" height={240}>
                        <AreaChart data={ta} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="gTickets" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor="#16a34a" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="gJobs" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} />
                          <Tooltip content={<ChartTooltip />} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Area type="monotone" dataKey="tickets" name="Tickets" stroke="#16a34a" strokeWidth={2} fill="url(#gTickets)" dot={{ r: 2 }} />
                          <Area type="monotone" dataKey="jobs"    name="Jobs"    stroke="#3b82f6" strokeWidth={2} fill="url(#gJobs)"    dot={{ r: 2 }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : <div className="h-40 flex items-center justify-center text-sm text-gray-400">No trend data for this period</div>}
                  </div>

                  {/* Ticket status breakdown */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: 'Open',        val: ts.open,        color: '#f97316' },
                      { label: 'In Progress', val: ts.in_progress, color: '#3b82f6' },
                      { label: 'Solved',      val: ts.solved,      color: '#16a34a' },
                      { label: 'Closed',      val: ts.closed,      color: '#6b7280' },
                    ].map((s) => (
                      <div key={s.label} className="bg-gray-50 rounded-xl p-3">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{s.label}</p>
                        <p className="text-xl font-black mt-1" style={{ color: s.color }}>{fmt(s.val)}</p>
                        <div className="mt-2 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct(s.val, ts.total)}%`, background: s.color }} />
                        </div>
                        <p className="text-[10px] text-gray-400 mt-1">{pct(s.val, ts.total)}% of total</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Performance tab ──────────────────────────────────────── */}
              {activeTab === 'performance' && (
                <div className="space-y-6">
                  {tp.length > 0 ? (
                    <>
                      <div>
                        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Technician Tickets Handled</p>
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={tp.slice(0,10)} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                            <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#9ca3af' }} />
                            <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} />
                            <Tooltip content={<ChartTooltip />} />
                            <Bar dataKey="tickets_handled" name="Tickets" fill="#16a34a" radius={[4,4,0,0]} />
                            <Bar dataKey="jobs_completed"  name="Jobs"    fill="#3b82f6" radius={[4,4,0,0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-gray-100">
                              {['Technician','Tickets','Jobs','Avg Resolution','CSAT','Load'].map((h) => (
                                <th key={h} className="text-left text-[10px] font-black text-gray-400 uppercase tracking-wide pb-2 pr-4">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {tp.map((t, i) => (
                              <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors">
                                <td className="py-2.5 pr-4 font-semibold text-gray-900">{t.name}</td>
                                <td className="py-2.5 pr-4 font-bold text-green-700">{fmt(t.tickets_handled)}</td>
                                <td className="py-2.5 pr-4 font-bold text-blue-600">{fmt(t.jobs_completed)}</td>
                                <td className="py-2.5 pr-4 text-gray-500">{t.avg_resolution_hours ? `${Number(t.avg_resolution_hours).toFixed(1)}h` : '—'}</td>
                                <td className="py-2.5 pr-4 text-amber-600 font-bold">{t.csat_avg ? `${Number(t.csat_avg).toFixed(1)}/5` : '—'}</td>
                                <td className="py-2.5 pr-4 w-28"><BarMini value={t.tickets_handled || 0} max={maxTech} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : <div className="h-40 flex items-center justify-center text-sm text-gray-400">No technician data for this period</div>}
                </div>
              )}

              {/* ── Financial tab ────────────────────────────────────────── */}
              {activeTab === 'financial' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'Total Invoiced', val: fmtUSD(fin.total_invoiced), color: 'text-green-700', bg: 'bg-green-50' },
                      { label: 'Total Paid',     val: fmtUSD(fin.total_paid),     color: 'text-blue-700',  bg: 'bg-blue-50' },
                      { label: 'Outstanding',    val: fmtUSD(fin.outstanding),    color: 'text-amber-700', bg: 'bg-amber-50' },
                    ].map((c) => (
                      <div key={c.label} className={`${c.bg} rounded-2xl p-5`}>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">{c.label}</p>
                        <p className={`text-2xl font-black mt-1 ${c.color}`}>{c.val}</p>
                      </div>
                    ))}
                  </div>
                  {/* Revenue vs Outstanding bar */}
                  {(fin.total_invoiced || fin.total_paid) ? (
                    <>
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Revenue Overview</p>
                      <div className="space-y-3">
                        {[
                          { label: 'Invoiced', val: Number(fin.total_invoiced||0), color: '#16a34a' },
                          { label: 'Paid',     val: Number(fin.total_paid||0),     color: '#3b82f6' },
                          { label: 'Outstanding', val: Number(fin.outstanding||0), color: '#f59e0b' },
                        ].map((r) => {
                          const maxVal = Math.max(Number(fin.total_invoiced||0), 1);
                          return (
                            <div key={r.label} className="flex items-center gap-3">
                              <span className="text-xs font-bold text-gray-500 w-24 flex-shrink-0">{r.label}</span>
                              <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full rounded-full transition-all" style={{ width: `${pct(r.val, maxVal)}%`, background: r.color }} />
                              </div>
                              <span className="text-xs font-black text-gray-700 w-24 text-right">{fmtUSD(r.val)}</span>
                            </div>
                          );
                        })}
                      </div>
                      {/* Collection rate */}
                      <div className="bg-gray-50 rounded-xl p-4 flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-700">Collection Rate</span>
                        <span className="text-xl font-black text-green-700">
                          {fin.total_invoiced > 0 ? `${pct(fin.total_paid, fin.total_invoiced)}%` : '—'}
                        </span>
                      </div>
                    </>
                  ) : <div className="h-32 flex items-center justify-center text-sm text-gray-400">No financial data for this period</div>}
                </div>
              )}

              {/* ── Distribution tab ─────────────────────────────────────── */}
              {activeTab === 'distribution' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Priority pie */}
                  <div>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Tickets by Priority</p>
                    {prioData.length > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={200}>
                          <PieChart>
                            <Pie data={prioData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                              {prioData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                            </Pie>
                            <Tooltip content={<ChartTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="flex flex-wrap gap-2 justify-center mt-1">
                          {prioData.map((d) => (
                            <span key={d.name} className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.fill }} />
                              {d.name} ({d.value})
                            </span>
                          ))}
                        </div>
                      </>
                    ) : <div className="h-32 flex items-center justify-center text-sm text-gray-400">No priority data</div>}
                  </div>

                  {/* Service type pie */}
                  <div>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Tickets by Service Type</p>
                    {serviceData.length > 0 ? (
                      <>
                        <ResponsiveContainer width="100%" height={200}>
                          <PieChart>
                            <Pie data={serviceData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                              {serviceData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                            </Pie>
                            <Tooltip content={<ChartTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="flex flex-wrap gap-2 justify-center mt-1">
                          {serviceData.map((d) => (
                            <span key={d.name} className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.fill }} />
                              {d.name} ({d.value})
                            </span>
                          ))}
                        </div>
                      </>
                    ) : <div className="h-32 flex items-center justify-center text-sm text-gray-400">No service data</div>}
                  </div>

                  {/* Fault types bar */}
                  {ftypes.length > 0 && (
                    <div className="md:col-span-2">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Top Fault Types</p>
                      <div className="space-y-2">
                        {ftypes.slice(0, 8).map((f) => (
                          <div key={f.name} className="flex items-center gap-3">
                            <span className="text-xs text-gray-600 font-medium w-40 truncate flex-shrink-0">{f.name}</span>
                            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct(f.count, ftypes[0]?.count || 1)}%` }} />
                            </div>
                            <span className="text-xs font-black text-gray-700 w-8 text-right">{f.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── On-demand Export + Email ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center"><Download size={12} className="text-green-600" /></div>
            <h2 className="text-sm font-bold text-gray-800">Export Now</h2>
          </div>
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Period</label>
                <select value={exportForm.interval} onChange={(e) => setExportForm((f) => ({ ...f, interval: e.target.value }))} className={inputCls}>
                  {INTERVALS.map((i) => <option key={i} value={i}>{i.charAt(0).toUpperCase() + i.slice(1)}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Format</label>
                <select value={exportForm.format} onChange={(e) => setExportForm((f) => ({ ...f, format: e.target.value }))} className={inputCls}>
                  {FORMATS.map((f) => <option key={f} value={f}>{f.toUpperCase()}</option>)}
                </select>
              </div>
            </div>
            <button onClick={handleExport} disabled={exporting}
              className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
              {exporting ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
              {exporting ? 'Exporting…' : `Export ${exportForm.format.toUpperCase()}`}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center"><Send size={12} className="text-green-600" /></div>
            <h2 className="text-sm font-bold text-gray-800">Email Report Now</h2>
          </div>
          <div className="p-5 space-y-3">
            <div>
              <label className={labelCls}>Period</label>
              <select value={generateForm.interval} onChange={(e) => setGenerateForm((f) => ({ ...f, interval: e.target.value }))} className={inputCls}>
                {INTERVALS.map((i) => <option key={i} value={i}>{i.charAt(0).toUpperCase() + i.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Recipients (comma-separated)</label>
              <input value={generateForm.recipients} onChange={(e) => setGenerateForm((f) => ({ ...f, recipients: e.target.value }))}
                placeholder="admin@fss.co.zw, manager@fss.co.zw" className={inputCls} />
            </div>
            <button onClick={handleGenerate} disabled={generating}
              className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
              {generating ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
              {generating ? 'Sending…' : 'Send Report Email'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Scheduled Reports ──────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center"><Calendar size={12} className="text-green-600" /></div>
          <h2 className="text-sm font-bold text-gray-800">Scheduled Reports</h2>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-green-100/90 text-green-700 border border-green-200/70">
            {schedules.filter((s) => s.is_active).length} active
          </span>
        </div>
        <div className="p-5">
          {schedLoading ? (
            <div className="py-8 flex flex-col items-center gap-3">
              <div className="w-6 h-6 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
              <span className="text-sm text-gray-400">Loading schedules…</span>
            </div>
          ) : schedules.length === 0 ? (
            <div className="py-10 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center"><FileText size={24} className="text-gray-300" /></div>
              <p className="font-semibold text-gray-500">No report schedules yet</p>
              <p className="text-xs text-gray-400">Create one to automate report delivery</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {schedules.map((s) => (
                <div key={s.id} className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${s.is_active ? 'border-green-200 bg-green-50' : 'border-gray-100 bg-gray-50'}`}>
                  <div className={`w-1.5 h-10 rounded-full flex-shrink-0 ${s.is_active ? 'bg-green-500' : 'bg-gray-300'}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-gray-900 text-sm">{s.name}</p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 border border-gray-200/80 text-gray-600 capitalize">{s.interval}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 border border-gray-200/80 text-gray-600 uppercase">{s.format || 'csv'}</span>
                      {!s.is_active && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-200/80 text-gray-500">Paused</span>}
                    </div>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Mail size={10} /> {(s.recipients||[]).slice(0,2).join(', ')}{(s.recipients||[]).length > 2 ? ` +${(s.recipients||[]).length-2}` : ''}
                      </span>
                      {s.last_sent_at && <span className="text-xs text-gray-400 flex items-center gap-1"><Clock size={10} /> {formatDate(s.last_sent_at)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleSendNow(s.id, s.name)} title="Send now" className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 hover:text-blue-700 transition-all"><Play size={14} /></button>
                    <button onClick={() => { setEditItem(s); setShowModal(true); }} title="Edit" className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all"><Edit2 size={14} /></button>
                    <button onClick={() => handleDelete(s.id)} title="Delete" className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Modal ──────────────────────────────────────────────────────────── */}
      {showModal && (
        <Modal title={editItem ? 'Edit Schedule' : 'New Report Schedule'} onClose={() => { setShowModal(false); setEditItem(null); }}>
          <ScheduleForm
            initial={editItem ? { ...editItem, recipients: (editItem.recipients || []).join(', ') } : undefined}
            onSave={handleSaveSchedule}
            onCancel={() => { setShowModal(false); setEditItem(null); }}
            loading={saving}
          />
        </Modal>
      )}
    </div>
  );
};
