import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { dashboardService } from '../../services/api';
import { Loading } from '../../components/ui/Loading';
import {
  Ticket, Briefcase, CheckCircle, Clock, AlertCircle, Users,
  ArrowRight, TrendingUp, Activity, DollarSign, AlertTriangle,
  RefreshCw, Zap, Calendar, BarChart2, Shield, Flame, Star,
  ChevronRight, Circle
} from 'lucide-react';
import { formatRelativeTime, formatDate } from '../../utils/formatters';

const PRIORITY_COLORS = { low: '#22c55e', medium: '#f59e0b', high: '#f97316', urgent: '#ef4444' };
const STATUS_COLORS  = { pending: '#f59e0b', open: '#3b82f6', solved: '#22c55e', reopened: '#f97316', complete: '#22c55e', cancelled: '#6b7280', assigned: '#8b5cf6', in_progress: '#3b82f6' };
const PIE_COLORS     = ['#16a34a', '#059669', '#10b981', '#34d399', '#6ee7b7', '#a7f3d0'];

/* ─── Shared sub-components ─────────────────────────────────────────── */
const StatCard = ({ title, value, sub, icon: Icon, accentColor = '#16a34a', badge, to, progress }) => {
  const inner = (
    <div className="card-shine group relative bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 ease-out p-5 overflow-hidden">
      {/* Subtle radial glow */}
      <div className="absolute inset-0 pointer-events-none rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `radial-gradient(circle at 90% 10%, ${accentColor}09, transparent 60%)` }} />
      <div className="flex items-start justify-between mb-4">
        <div className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
          style={{ background: `${accentColor}14` }}>
          <Icon size={20} style={{ color: accentColor }} />
        </div>
        {badge && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-100 animate-bounce-in">
            {badge}
          </span>
        )}
      </div>
      <p className="num-counter text-[1.85rem] font-black text-gray-900 tabular-nums leading-none">{value ?? '—'}</p>
      <p className="text-xs font-medium text-gray-500 mt-1.5">{title}</p>
      {sub && <p className="text-[11px] text-gray-400 mt-1">{sub}</p>}
      {progress !== undefined && (
        <div className="mt-4">
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-1.5 rounded-full sla-bar-fill"
              style={{ width: `${Math.min(100, progress)}%`, background: `linear-gradient(90deg, ${accentColor}cc, ${accentColor})` }} />
          </div>
        </div>
      )}
      {/* Bottom accent line */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px] rounded-b-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: `linear-gradient(90deg, ${accentColor}, ${accentColor}40, transparent)` }} />
    </div>
  );
  return to ? <Link to={to} className="block">{inner}</Link> : inner;
};

const SectionHeader = ({ title, subtitle, to, toLabel, icon: Icon }) => (
  <div className="flex items-center justify-between mb-5">
    <div className="flex items-center gap-2.5">
      {Icon && (
        <div className="w-7 h-7 rounded-xl bg-green-50 flex items-center justify-center">
          <Icon size={14} className="text-green-600" />
        </div>
      )}
      <div>
        <h2 className="text-base font-bold text-gray-900 leading-tight">{title}</h2>
        {subtitle && <p className="text-[11px] text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {to && (
      <Link to={to}
        className="flex items-center gap-1 text-xs font-semibold text-green-600 hover:text-green-800 px-2.5 py-1.5 rounded-xl hover:bg-green-50 transition-all">
        {toLabel || 'View all'} <ChevronRight size={13} />
      </Link>
    )}
  </div>
);

const Panel = ({ children, className = '' }) => (
  <div className={`bg-white rounded-2xl border border-gray-100 shadow-sm p-5 ${className}`}>
    {children}
  </div>
);
const GlassPanel = Panel;

const priorityPill = (p) => {
  const cfg = {
    low:    { cls: 'bg-green-100/80 text-green-700 border-green-200/70', dot: 'bg-green-500' },
    medium: { cls: 'bg-amber-100/80 text-amber-700 border-amber-200/70', dot: 'bg-amber-500' },
    high:   { cls: 'bg-orange-100/80 text-orange-700 border-orange-200/70', dot: 'bg-orange-500' },
    urgent: { cls: 'bg-red-100/80 text-red-700 border-red-200/70', dot: 'bg-red-500' },
  }[p] || { cls: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' };
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />{p}
    </span>
  );
};

const statusPill = (s) => {
  const cfg = {
    pending:     'bg-amber-100/80 text-amber-700 border-amber-200/70',
    open:        'bg-blue-100/80 text-blue-700 border-blue-200/70',
    solved:      'bg-green-100/80 text-green-700 border-green-200/70',
    complete:    'bg-green-100/80 text-green-700 border-green-200/70',
    reopened:    'bg-orange-100/80 text-orange-700 border-orange-200/70',
    cancelled:   'bg-gray-100/80 text-gray-500 border-gray-200/70',
    assigned:    'bg-violet-100/80 text-violet-700 border-violet-200/70',
    in_progress: 'bg-blue-100/80 text-blue-700 border-blue-200/70',
    closed:      'bg-gray-100/80 text-gray-500 border-gray-200/70',
  }[s] || 'bg-gray-100 text-gray-500 border-gray-200';
  return <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${cfg}`}>{s?.replace(/_/g,' ')}</span>;
};

const availabilityColor = (a) => ({ available: '#22c55e', near_limit: '#f59e0b', full: '#ef4444' }[a] || '#9ca3af');

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-xl shadow-md p-3 text-xs">
      {label && <p className="font-semibold text-gray-700 mb-1.5">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-500">{p.name}:</span>
          <span className="font-bold text-gray-800">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

export const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [period, setPeriod] = useState('week');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (p = period, showRefresh = false) => {
    if (showRefresh) setRefreshing(true); else setLoading(true);
    try {
      const data = await dashboardService.getStats({ period: p });
      setStats(data);
    } catch (err) {
      console.error('Dashboard stats error', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period]);

  useEffect(() => { load(period); }, [period]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <Loading size="lg" text="Loading dashboard…" />
    </div>
  );

  const ts       = stats?.ticket_stats || {};
  const js       = stats?.job_stats || {};
  const fs       = stats?.financial_summary || {};
  const us       = stats?.user_stats || {};
  const rq       = stats?.reassignment_queue || [];
  const tc       = stats?.technician_capacity || [];
  const ta       = stats?.time_analytics || { tickets_by_day: [], jobs_by_day: [] };
  const prio     = stats?.priority_breakdown || {};
  const prioData = Object.entries(prio).map(([k, v]) => ({ name: k, value: v, color: PRIORITY_COLORS[k] })).filter(d => d.value > 0);
  const svcData  = (stats?.service_type_dist || []).slice(0, 6);
  const dayData  = ta.tickets_by_day.map((d, i) => ({ label: d.label, tickets: d.count, jobs: ta.jobs_by_day[i]?.count || 0 }));
  const faultData = Object.entries(stats?.fault_types || {}).map(([k, v]) => ({ name: k.replace(/_/g, ' '), value: v })).filter(d => d.value > 0).slice(0, 6);
  const isAdminOrManager = ['admin', 'manager'].includes(user?.role);
  const isTechnician = user?.role === 'technician';

  const greetHour = new Date().getHours();
  const greeting  = greetHour < 12 ? 'Good morning' : greetHour < 17 ? 'Good afternoon' : 'Good evening';

  const openPct   = ts.total_all ? Math.round(((ts.open||0)+(ts.pending||0)) / ts.total_all * 100) : 0;
  const activePct = js.total_all ? Math.round(((js.pending||0)+(js.assigned||0)+(js.in_progress||0)) / js.total_all * 100) : 0;
  const donePct   = js.total_all ? Math.round((js.complete||0) / js.total_all * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">

      {/* ── Greeting Banner ───────────────────────────────────────────── */}
      <div className="relative bg-white rounded-2xl border border-gray-100 shadow-sm p-6 overflow-hidden">
        {/* Subtle decorative gradient */}
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 60% 80% at 0% 50%, rgba(34,197,94,0.05), transparent)' }} />
        <div className="absolute right-6 top-1/2 -translate-y-1/2 w-24 h-24 rounded-full opacity-[0.06] pointer-events-none"
          style={{ background: 'radial-gradient(circle, #16a34a, transparent)' }} />
        <div className="relative flex items-center justify-between flex-wrap gap-4">
          <div className="animate-fade-in">
            <p className="text-sm text-gray-400 mb-0.5 flex items-center gap-1.5">
              <span>{greeting},</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-[10px] font-bold border border-green-100/80 capitalize">{user?.role}</span>
            </p>
            <h1 className="text-2xl font-black tracking-tight" style={{ background: 'linear-gradient(135deg, #111827 60%, #16a34a)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              Hi {user?.first_name}!
            </h1>
            <p className="text-xs text-gray-400 mt-1">
              {new Date().toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {['today','week','month','year'].map((p) => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                  period===p
                    ? 'bg-green-600 text-white shadow-md shadow-green-200 scale-105'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:scale-105'
                }`}>
                {p === 'today' ? 'Today' : p === 'week' ? '7 days' : p === 'month' ? '30 days' : 'Year'}
              </button>
            ))}
            <button onClick={() => load(period, true)} title="Refresh"
              className={`w-8 h-8 rounded-xl bg-gray-100 text-gray-500 hover:bg-green-50 hover:text-green-600 flex items-center justify-center transition-all duration-200 hover:scale-110 ${refreshing ? 'animate-spin' : ''}`}>
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Primary KPI Row ───────────────────────────────────────────── */}
      <div className="stagger-children grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={isTechnician ? 'My Tickets' : 'Total Tickets'}
          value={ts.total_all}
          sub={isTechnician ? `${ts.total || 0} this period` : `${ts.total || 0} this period`}
          icon={Ticket} accentColor="#3b82f6"
          to={isTechnician ? '/tickets?view=my' : '/tickets'} progress={100} />
        <StatCard
          title={isTechnician ? 'Open / Pending' : 'Open & Pending'}
          value={(ts.open||0)+(ts.pending||0)}
          badge={!isTechnician && ts.unassigned > 0 ? `${ts.unassigned} unassigned` : null}
          sub={isTechnician ? (ts.my_tickets > 0 ? `${ts.my_tickets} assigned to me` : undefined) : undefined}
          icon={Clock} accentColor="#f59e0b"
          to={isTechnician ? '/tickets?view=open' : '/tickets'} progress={openPct} />
        <StatCard
          title={isTechnician ? 'My Active Jobs' : 'Active Jobs'}
          value={(js.pending||0)+(js.assigned||0)+(js.in_progress||0)}
          sub={isTechnician ? `${js.total_all || 0} total assigned` : `${js.total_all || 0} total jobs`}
          icon={Briefcase} accentColor="#8b5cf6"
          to={isTechnician ? '/jobs?view=my' : '/jobs'} progress={activePct} />
        <StatCard
          title={isTechnician ? 'Jobs Completed' : 'Completed Jobs'}
          value={js.complete}
          sub={isAdminOrManager ? `$${(fs.total_revenue||0).toLocaleString()} revenue` : (isTechnician ? `$${(fs.total_revenue||0).toLocaleString()} earned` : undefined)}
          icon={CheckCircle} accentColor="#16a34a"
          to={isTechnician ? '/jobs?view=complete' : '/jobs'} progress={donePct} />
      </div>

      {/* ── Secondary KPI Row (admin/manager) ────────────────────────── */}
      {isAdminOrManager && (
        <div className="stagger-children grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Urgent Tickets" value={ts.urgent_count || 0}
            badge={ts.urgent_count > 0 ? 'Attention' : null}
            icon={Flame} accentColor="#ef4444" to="/tickets?priority=urgent" />
          <StatCard title="Emergency Jobs" value={js.emergency_count || 0}
            badge={js.emergency_count > 0 ? 'Urgent' : null}
            icon={Zap} accentColor="#f97316" to="/jobs?type=emergency" />
          <StatCard title="Attention Queue" value={rq.length}
            badge={rq.length > 0 ? 'Action needed' : null}
            icon={AlertCircle} accentColor="#ec4899" to="/workload" />
          <StatCard title="Total Users" value={us.total_users}
            sub={`${us.active_users || 0} active`}
            icon={Users} accentColor="#06b6d4" to="/admin/users" />
        </div>
      )}

      {/* ── Charts Row 1 ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Activity Trend */}
        <GlassPanel className="lg:col-span-2">
          <SectionHeader title="Activity Trend" subtitle="Tickets & jobs over the selected period"
            to="/analytics" toLabel="Full analytics" icon={TrendingUp} />
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={dayData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="tGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#16a34a" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="jGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
              <Area type="monotone" dataKey="tickets" stroke="#16a34a" strokeWidth={2.5} fill="url(#tGrad)" name="Tickets" dot={false} activeDot={{ r: 5, fill: '#16a34a', strokeWidth: 2, stroke: '#fff' }} />
              <Area type="monotone" dataKey="jobs"    stroke="#8b5cf6" strokeWidth={2.5} fill="url(#jGrad)" name="Jobs"    dot={false} activeDot={{ r: 5, fill: '#8b5cf6', strokeWidth: 2, stroke: '#fff' }} />
            </AreaChart>
          </ResponsiveContainer>
        </GlassPanel>

        {/* Priority Donut */}
        <GlassPanel>
          <SectionHeader title="Priority Split" subtitle="Ticket distribution" icon={Shield} />
          {prioData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={prioData} cx="50%" cy="50%" innerRadius={50} outerRadius={72} paddingAngle={4} dataKey="value" strokeWidth={0}>
                    {prioData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-1.5 mt-2">
                {prioData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1.5 bg-gray-50/70 rounded-lg px-2 py-1.5">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                    <span className="text-[11px] font-semibold text-gray-600 capitalize">{d.name}</span>
                    <span className="ml-auto text-[11px] font-black text-gray-900">{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-40 flex flex-col items-center justify-center text-gray-300 gap-2">
              <Shield size={32} className="opacity-40" />
              <p className="text-sm text-gray-400">No data yet</p>
            </div>
          )}
        </GlassPanel>
      </div>

      {/* ── Charts Row 2 ─────────────────────────────────────────────── */}
      {(faultData.length > 0 || svcData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {faultData.length > 0 && (
            <GlassPanel>
              <SectionHeader title="Job Fault Types" subtitle="By fault category" icon={Briefcase} />
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={faultData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9ca3af' }} interval={0} angle={-15} textAnchor="end" height={40} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" name="Jobs" radius={[6, 6, 0, 0]}>
                    {faultData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </GlassPanel>
          )}
          {svcData.length > 0 && (
            <GlassPanel>
              <SectionHeader title="Service Types" subtitle="Ticket service distribution" icon={BarChart2} />
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={svcData} layout="vertical" margin={{ top: 4, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                  <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#6b7280' }} width={110} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" name="Tickets" radius={[0, 6, 6, 0]} fill="url(#tGrad)" />
                </BarChart>
              </ResponsiveContainer>
            </GlassPanel>
          )}
        </div>
      )}

      {/* ── Technician Capacity + Attention Queue ─────────────────────── */}
      {isAdminOrManager && tc.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <GlassPanel>
            <SectionHeader title="Technician Capacity" subtitle="Live workload per technician" to="/workload" toLabel="Full view" icon={Users} />
            <div className="space-y-4">
              {tc.slice(0, 6).map((t) => {
                const pct   = Math.min(100, ((t.active_load || 0) / (t.threshold || 4)) * 100);
                const color = availabilityColor(t.availability);
                return (
                  <div key={t.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                          style={{ background: `linear-gradient(135deg, ${color}, ${color}aa)` }}>
                          {t.name?.[0]}
                        </div>
                        <span className="text-sm font-semibold text-gray-700 truncate max-w-[130px]">{t.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 font-medium">{t.active_load}/{t.threshold}</span>
                        <span className="w-2 h-2 rounded-full" style={{ background: color }} />
                      </div>
                    </div>
                    <div className="w-full bg-gray-100/80 rounded-full h-2 overflow-hidden">
                      <div className="h-2 rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}, ${color}cc)` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassPanel>

          <GlassPanel>
            <SectionHeader title="Attention Queue" subtitle="Items needing action" to="/workload" toLabel="Full queue" icon={AlertTriangle} />
            {rq.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
                <div className="w-12 h-12 rounded-2xl bg-green-50 flex items-center justify-center">
                  <CheckCircle size={22} className="text-green-500" />
                </div>
                <p className="text-sm text-gray-500 font-medium">All items are on track</p>
              </div>
            ) : (
              <div className="space-y-2">
                {rq.slice(0, 5).map((item) => (
                  <Link key={`${item.kind}-${item.id}`} to={item.detail_path}
                    className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/60 hover:bg-green-50/60 border border-transparent hover:border-green-200/50 transition-all group">
                    <span className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-base shadow-sm border border-gray-100 flex-shrink-0">
                      {item.kind === 'ticket' ? '🎫' : '🔧'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate group-hover:text-green-700 transition-colors">{item.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{item.company_or_customer}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      {statusPill(item.status)}
                      <span className="text-[10px] text-red-500 font-semibold leading-tight text-right">
                        {item.reasons?.slice(0, 1).join(', ').replace(/_/g, ' ')}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </GlassPanel>
        </div>
      )}

      {/* ── Technician: Today's Focus ─────────────────────────────────── */}
      {isTechnician && (
        <GlassPanel>
          <SectionHeader title="Today's Focus" subtitle="Your personal work summary" icon={Star} />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Open Tickets',   value: ts.open    || 0, color: '#3b82f6', bg: 'bg-blue-50',   to: '/tickets?view=open',     icon: Ticket },
              { label: 'Pending Tickets',value: ts.pending || 0, color: '#f59e0b', bg: 'bg-amber-50',  to: '/tickets?view=pending',  icon: Clock },
              { label: 'Active Jobs',    value: (js.assigned||0)+(js.in_progress||0), color: '#8b5cf6', bg: 'bg-violet-50', to: '/jobs?view=in_progress', icon: Briefcase },
              { label: 'Jobs Completed', value: js.complete || 0, color: '#16a34a', bg: 'bg-green-50',  to: '/jobs?view=complete',    icon: CheckCircle },
            ].map((item) => (
              <Link key={item.label} to={item.to}
                className="group flex items-center gap-3 p-3.5 rounded-2xl border border-gray-100 hover:border-gray-200 hover:-translate-y-0.5 transition-all duration-200">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${item.bg}`}>
                  <item.icon size={16} style={{ color: item.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xl font-black text-gray-900 tabular-nums leading-none">{item.value}</p>
                  <p className="text-[11px] font-medium text-gray-400 mt-0.5 truncate">{item.label}</p>
                </div>
              </Link>
            ))}
          </div>
          {(stats?.booking_schedule || []).filter(b => b.booking_date === new Date().toISOString().slice(0,10)).length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Today's Bookings</p>
              <div className="space-y-2">
                {(stats.booking_schedule).filter(b => b.booking_date === new Date().toISOString().slice(0,10)).map((b) => (
                  <Link key={b.id} to={`/jobs/${b.id}`}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-amber-50/60 border border-amber-100 hover:bg-amber-50 transition-all group">
                    <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <Calendar size={13} className="text-amber-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">{b.customer_name}</p>
                      <p className="text-[11px] text-gray-500">{b.booking_time?.slice(0,5)} · {b.fault_type?.replace(/_/g,' ')}</p>
                    </div>
                    {statusPill(b.status)}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </GlassPanel>
      )}

      {/* ── Recent Tickets & Jobs ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassPanel>
          <SectionHeader title="Recent Tickets" to="/tickets" icon={Ticket} />
          {(stats?.recent_tickets || []).length === 0 ? (
            <div className="py-8 flex flex-col items-center text-gray-300 gap-2">
              <Ticket size={32} className="opacity-40" />
              <p className="text-sm text-gray-400">No tickets yet</p>
            </div>
          ) : (
            <div className="space-y-1">
              {(stats.recent_tickets).slice(0, 5).map((t) => (
                <Link key={t.id} to={`/tickets/${t.id}`}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-green-50/50 border border-transparent hover:border-green-200/40 transition-all group">
                  <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center flex-shrink-0">
                    <Ticket size={14} className="text-blue-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate group-hover:text-green-700 transition-colors">
                      {t.subject || t.company_name}
                    </p>
                    <p className="text-[11px] text-gray-400">#{t.ticket_id} · {t.company_name}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    {statusPill(t.status)}
                    {priorityPill(t.priority)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </GlassPanel>

        <GlassPanel>
          <SectionHeader title="Recent Jobs" to="/jobs" icon={Briefcase} />
          {(stats?.recent_jobs || []).length === 0 ? (
            <div className="py-8 flex flex-col items-center text-gray-300 gap-2">
              <Briefcase size={32} className="opacity-40" />
              <p className="text-sm text-gray-400">No jobs yet</p>
            </div>
          ) : (
            <div className="space-y-1">
              {(stats.recent_jobs).slice(0, 5).map((j) => (
                <Link key={j.id} to={`/jobs/${j.id}`}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-green-50/50 border border-transparent hover:border-green-200/40 transition-all group">
                  <div className="w-8 h-8 rounded-xl bg-violet-50 border border-violet-100 flex items-center justify-center flex-shrink-0">
                    <Briefcase size={14} className="text-violet-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate group-hover:text-green-700 transition-colors">{j.customer_name}</p>
                    <p className="text-[11px] text-gray-400">{j.job_number} · {j.fault_type?.replace(/_/g, ' ')}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    {statusPill(j.status)}
                    {j.amount_charged > 0 && (
                      <span className="text-[11px] font-bold text-green-700">{j.currency} {Number(j.amount_charged).toFixed(2)}</span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </GlassPanel>
      </div>

      {/* ── Upcoming Bookings ─────────────────────────────────────────── */}
      {(stats?.booking_schedule || []).length > 0 && (
        <GlassPanel>
          <SectionHeader title="Upcoming Bookings" subtitle="Scheduled site visits & jobs" to="/jobs" icon={Calendar} />
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Job #','Customer','Date','Type','Technician','Status'].map(h => (
                    <th key={h} className="pb-3 pr-4 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(stats.booking_schedule).map((b) => (
                  <tr key={b.id} className="border-b border-gray-50/80 hover:bg-green-50/40 transition-colors group">
                    <td className="py-3 pr-4 font-mono text-xs text-gray-500">{b.job_number}</td>
                    <td className="py-3 pr-4 font-semibold text-gray-800 text-sm group-hover:text-green-700 transition-colors">{b.customer_name}</td>
                    <td className="py-3 pr-4 text-gray-500 text-xs">{b.booking_date} {b.booking_time?.slice(0, 5)}</td>
                    <td className="py-3 pr-4 text-xs text-gray-500 capitalize">{b.fault_type?.replace(/_/g, ' ')}</td>
                    <td className="py-3 pr-4 text-xs text-gray-600">{b.assigned_to || '—'}</td>
                    <td className="py-3">{statusPill(b.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>
      )}

      {/* ── Quick Actions ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(isTechnician ? [
          { to: '/tickets/new',       icon: Ticket,    label: 'New Ticket',    sub: 'Create support ticket', deny: true },
          { to: '/jobs/new',          icon: Briefcase, label: 'New Job',       sub: 'Schedule service job', deny: true },
          { to: '/tickets?view=my',   icon: CheckCircle,label: 'My Tickets',   sub: 'View assigned tickets' },
          { to: '/jobs?view=my',      icon: Activity,  label: 'My Jobs',       sub: 'View assigned jobs' },
        ] : [
          { to: '/tickets/new',       icon: Ticket,    label: 'New Ticket',    sub: 'Create support ticket' },
          { to: '/jobs/new',          icon: Briefcase, label: 'New Job',       sub: 'Schedule service job' },
          { to: '/analytics',         icon: BarChart2, label: 'Analytics',     sub: 'View reports & charts' },
          ...(isAdminOrManager
            ? [{ to: '/workload',     icon: Activity,  label: 'Workload',      sub: 'Team capacity overview' }]
            : [{ to: '/quotations',   icon: DollarSign,label: 'Quotations',    sub: 'Manage quotations' }]
          ),
        ]).map((a) => {
          const Card = (
            <>
              <div className="w-9 h-9 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center flex-shrink-0">
                <a.icon size={16} className="text-gray-500 group-hover:text-green-600 transition-colors" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-gray-700 group-hover:text-gray-900 transition-colors block truncate">{a.label}</span>
                {a.sub && <span className="text-[11px] text-gray-400 truncate block">{a.sub}</span>}
              </div>
              <ChevronRight size={14} className="ml-auto text-gray-300 group-hover:text-gray-500 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
            </>
          );
          if (a.deny) {
            return (
              <button
                key={a.to}
                onClick={() => toast.error('Technicians cannot create new tickets or jobs.')}
                className="group flex items-center gap-3 p-4 rounded-2xl bg-white border border-gray-100 shadow-sm
                  hover:border-gray-200 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 text-left"
              >
                {Card}
              </button>
            );
          }
          return (
            <Link key={a.to} to={a.to}
              className="group flex items-center gap-3 p-4 rounded-2xl bg-white border border-gray-100 shadow-sm
                hover:border-gray-200 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
              {Card}
            </Link>
          );
        })}
      </div>

    </div>
  );
};
