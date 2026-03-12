import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { dashboardService, ticketService } from '../../services/api';
import {
  Activity, RefreshCw, AlertTriangle, CheckCircle, Ticket,
  Briefcase, Users, ArrowRight, Clock, Zap, Crown, Star, Cpu
} from 'lucide-react';

const VIP_TIER_CFG = {
  platinum: { cls: 'bg-purple-100 text-purple-700 border-purple-200', icon: '💎' },
  gold:     { cls: 'bg-amber-100 text-amber-700 border-amber-200',  icon: '🥇' },
  silver:   { cls: 'bg-slate-100 text-slate-600 border-slate-200',  icon: '🥈' },
  bronze:   { cls: 'bg-orange-100 text-orange-700 border-orange-200', icon: '🥉' },
};

const availMeta = {
  available: { label: 'Available', bar: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50 border-green-200' },
  near_limit: { label: 'Near Limit', bar: 'bg-yellow-500', text: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200' },
  full: { label: 'Full', bar: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50 border-red-200' },
};

const reasonLabel = {
  unassigned: { label: 'Unassigned', color: 'bg-orange-100 text-orange-700' },
  sla_breached: { label: 'SLA Breached', color: 'bg-red-100 text-red-700' },
  sla_risk: { label: 'SLA Risk', color: 'bg-red-50 text-red-600' },
  technician_full: { label: 'Tech Full', color: 'bg-yellow-100 text-yellow-700' },
  emergency: { label: 'Emergency', color: 'bg-red-100 text-red-800' },
  priority: { label: 'High Priority', color: 'bg-orange-100 text-orange-700' },
  stale: { label: 'Stale', color: 'bg-gray-100 text-gray-600' },
};

const STATUS_CFG = {
  pending:     { cls: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',    dot: 'bg-amber-500' },
  open:        { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',       dot: 'bg-blue-500' },
  solved:      { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',    dot: 'bg-green-500' },
  reopened:    { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70', dot: 'bg-orange-500' },
  complete:    { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',    dot: 'bg-green-500' },
  cancelled:   { cls: 'bg-gray-100/90 text-gray-500 border border-gray-200/70',       dot: 'bg-gray-400' },
  assigned:    { cls: 'bg-violet-100/90 text-violet-700 border border-violet-200/70', dot: 'bg-violet-500' },
  in_progress: { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',       dot: 'bg-blue-500' },
};
const statusPill = (s) => {
  const c = STATUS_CFG[s] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{s?.replace(/_/g,' ')}
    </span>
  );
};

export const WorkloadPage = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterReason, setFilterReason] = useState('');
  const [vipTickets, setVipTickets] = useState([]);
  const [vipLoading, setVipLoading] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [data] = await Promise.all([
        dashboardService.getStats({ period: 'week' }),
      ]);
      setStats(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadVipQueue = useCallback(async () => {
    setVipLoading(true);
    try {
      const data = await ticketService.getAll({ priority: 'urgent', status: 'pending,open,reopened', page_size: 20 });
      setVipTickets(data?.results || data || []);
    } catch {
      setVipTickets([]);
    } finally {
      setVipLoading(false);
    }
  }, []);

  useEffect(() => { loadVipQueue(); }, [loadVipQueue]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
          <span className="text-sm text-gray-400">Loading workload data…</span>
        </div>
      </div>
    );
  }

  const tc = stats?.technician_capacity || [];
  const rq = stats?.reassignment_queue || [];
  const thresholds = stats?.capacity_thresholds || {};

  const available = tc.filter((t) => t.availability === 'available').length;
  const nearLimit = tc.filter((t) => t.availability === 'near_limit').length;
  const full = tc.filter((t) => t.availability === 'full').length;

  const filteredQueue = filterReason
    ? rq.filter((item) => item.reasons?.includes(filterReason))
    : rq;

  const KPIS = [
    { label: 'Total Technicians', value: tc.length,  icon: Users,          grad: 'from-blue-500 to-blue-600' },
    { label: 'Available',         value: available,  icon: CheckCircle,    grad: 'from-green-500 to-emerald-600' },
    { label: 'Near Limit',        value: nearLimit,  icon: Clock,          grad: 'from-amber-500 to-orange-500' },
    { label: 'At Capacity',       value: full,       icon: AlertTriangle,  grad: 'from-red-500 to-rose-600' },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* ── Header ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-50 flex items-center justify-center">
              <Activity size={22} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Workload Monitor</h1>
              <p className="text-gray-400 text-sm mt-0.5">Real-time technician capacity and queue management</p>
            </div>
          </div>
          <button onClick={() => load(true)}
            className={`flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-all ${refreshing ? 'opacity-60' : ''}`}>
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {KPIS.map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:-translate-y-0.5 transition-all">
            <div className="w-10 h-10 bg-gray-50 border border-gray-100 rounded-xl flex items-center justify-center mb-3">
              <s.icon size={17} className="text-gray-500" />
            </div>
            <p className="text-2xl font-black text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-400 font-medium mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Threshold info */}
      {Object.keys(thresholds).length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-2xl px-5 py-3 flex flex-wrap gap-4">
          <span className="text-xs font-bold text-green-700 uppercase tracking-wider">Thresholds:</span>
          {[['Tickets', thresholds.tickets], ['Jobs', thresholds.jobs], ['Combined', thresholds.combined]].map(([l, v]) => (
            <span key={l} className="text-xs text-green-700">{l}: <strong>{v}</strong></span>
          ))}
        </div>
      )}

      {/* Technician capacity grid */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center">
              <Activity size={12} className="text-green-600" />
            </div>
            <h2 className="text-sm font-bold text-gray-800">Technician Capacity</h2>
          </div>
        </div>
        <div className="p-5">
          {tc.length === 0 ? (
            <p className="text-gray-400 text-sm py-4">No technicians found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {tc.map((t) => {
                const meta = availMeta[t.availability] || availMeta.available;
                const pct = Math.min(100, ((t.active_load || 0) / (t.threshold || 4)) * 100);
                const barColor = t.availability === 'available' ? 'from-green-500 to-emerald-600' :
                  t.availability === 'near_limit' ? 'from-amber-500 to-orange-500' : 'from-red-500 to-rose-600';
                return (
                  <div key={t.id} className="bg-white border border-gray-100 hover:border-gray-200 rounded-2xl p-4 transition-all">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="relative">
                          <div className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center text-gray-700 text-xs font-bold">
                            {t.name?.[0]?.toUpperCase()}
                          </div>
                          {t.is_on_duty !== false && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white" title="On Duty" />
                          )}
                        </div>
                        <p className="text-sm font-bold text-gray-800 truncate max-w-[110px]">{t.name}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.bg} ${meta.text}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 mb-3">
                      <div className={`h-2 rounded-full transition-all duration-700 ${
                        t.availability === 'available' ? 'bg-green-500' : t.availability === 'near_limit' ? 'bg-amber-500' : 'bg-red-500'
                      }`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span className="flex items-center gap-1"><Ticket size={11} /> {t.open_tickets} tickets</span>
                      <span className="flex items-center gap-1"><Briefcase size={11} /> {t.open_jobs} jobs</span>
                      <span className="font-bold text-gray-700 ml-auto">{t.active_load}/{t.max_tickets || t.threshold}</span>
                    </div>
                    {t.skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2.5 pt-2 border-t border-gray-50">
                        {t.skills.slice(0, 3).map((s) => (
                          <span key={s} className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 font-medium">
                            {s.replace(/_/g,' ')}
                          </span>
                        ))}
                        {t.skills.length > 3 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gray-50 text-gray-400 border border-gray-100 font-medium">
                            +{t.skills.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* VIP / Urgent Queue */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-purple-50 flex items-center justify-center">
                <Crown size={12} className="text-purple-500" />
              </div>
              <h2 className="text-sm font-bold text-gray-800">VIP / Urgent Tickets</h2>
              {vipTickets.length > 0 && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 border border-purple-100">{vipTickets.length}</span>
              )}
            </div>
            <button onClick={loadVipQueue} className="text-xs text-purple-600 hover:text-purple-800 font-semibold flex items-center gap-1">
              <RefreshCw size={11} /> Refresh
            </button>
          </div>
        </div>
        <div className="p-5">
          {vipLoading ? (
            <div className="flex items-center gap-2 py-4 text-gray-400 text-sm"><div className="w-5 h-5 rounded-full border-2 border-purple-400 border-t-transparent animate-spin" /> Loading VIP queue…</div>
          ) : vipTickets.length === 0 ? (
            <div className="flex items-center gap-3 py-4">
              <div className="w-10 h-10 rounded-2xl bg-purple-50 flex items-center justify-center">
                <Crown size={16} className="text-purple-300" />
              </div>
              <p className="text-sm font-semibold text-gray-400">No urgent tickets in queue</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100/80">
                    {['#','Subject','Company','Priority','Status','Assigned To',''].map((h) => (
                      <th key={h} className="px-3 py-2.5 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {vipTickets.map((t) => (
                    <tr key={t.id} className="border-b border-gray-50/80 hover:bg-purple-50/30 transition-colors">
                      <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-gray-500">#{t.ticket_number}</td>
                      <td className="px-3 py-2.5 max-w-[200px]">
                        <p className="font-semibold text-gray-800 truncate">{t.subject}</p>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-gray-500 truncate max-w-[120px]">{t.company_name}</td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100/90 text-red-700 border border-red-200/70">
                          ⚡ {t.priority}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">{statusPill(t.status)}</td>
                      <td className="px-3 py-2.5 text-xs">
                        {t.assigned_to_name
                          ? <span className="font-semibold text-gray-700">{t.assigned_to_name}</span>
                          : <span className="text-red-500 font-bold">Unassigned</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <Link to={`/tickets/${t.id}`}
                          className="flex items-center gap-1 text-xs font-semibold text-purple-600 hover:text-purple-800 transition-colors">
                          View <ArrowRight size={11} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Attention Queue */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-orange-50 flex items-center justify-center">
                <AlertTriangle size={12} className="text-orange-500" />
              </div>
              <h2 className="text-sm font-bold text-gray-800">Attention Queue</h2>
              {rq.length > 0 && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-100">{rq.length}</span>
              )}
            </div>
            <select value={filterReason} onChange={(e) => setFilterReason(e.target.value)}
              className="text-sm bg-white border border-gray-200 rounded-xl px-3 py-1.5 focus:ring-2 focus:ring-green-500/15 outline-none">
              <option value="">All reasons</option>
              {Object.entries(reasonLabel).map(([key, val]) => (
                <option key={key} value={key}>{val.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="p-5">
          {filteredQueue.length === 0 ? (
            <div className="flex items-center gap-3 py-6">
              <div className="w-10 h-10 rounded-2xl bg-green-50 flex items-center justify-center">
                <CheckCircle size={18} className="text-green-500" />
              </div>
              <p className="text-sm font-semibold text-green-600">All items are on track — no attention needed</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100/80">
                    {['Type','Reference','Title / Customer','Status','Assigned To','Reasons',''].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredQueue.map((item) => (
                    <tr key={`${item.kind}-${item.id}`} className="border-b border-gray-50/80 hover:bg-gray-50/60 transition-colors">
                      <td className="px-3 py-3">
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${
                          item.kind === 'ticket' ? 'bg-blue-50 text-blue-700' : 'bg-violet-50 text-violet-700'
                        }`}>{item.kind === 'ticket' ? 'Ticket' : 'Job'}</span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] font-bold text-gray-600">{item.ref}</td>
                      <td className="px-3 py-3 max-w-[180px]">
                        <p className="font-semibold text-gray-800 truncate">{item.title}</p>
                        <p className="text-xs text-gray-400 truncate">{item.company_or_customer}</p>
                      </td>
                      <td className="px-3 py-3">{statusPill(item.status)}</td>
                      <td className="px-3 py-3 text-xs">
                        {item.assigned_to_name
                          ? <span className="font-semibold text-gray-700">{item.assigned_to_name}</span>
                          : <span className="text-red-500 font-bold">Unassigned</span>}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {item.reasons?.map((r) => (
                            <span key={r} className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${(reasonLabel[r] || { color: 'bg-gray-100 text-gray-600' }).color}`}>
                              {(reasonLabel[r] || { label: r }).label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <Link to={item.detail_path}
                          className="flex items-center gap-1 text-xs font-semibold text-green-600 hover:text-green-800 transition-colors">
                          View <ArrowRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
