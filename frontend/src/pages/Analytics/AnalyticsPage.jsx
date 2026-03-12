import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, ComposedChart, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, RadialBarChart, RadialBar,
} from 'recharts';
import { dashboardService, quotationService, contactService, callLogService } from '../../services/api';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import {
  RefreshCw, BarChart2, TrendingUp, TrendingDown, DollarSign, Users, Ticket, Briefcase,
  Clock, Calendar, ArrowUpRight, ArrowDownRight, Minus, Target, Activity,
  Zap, CreditCard, UserPlus, Building2, CheckCircle, AlertTriangle,
} from 'lucide-react';

// ── Constants ──────────────────────────────────────────────────────────────────
const PIE_COLORS = ['#16a34a','#3b82f6','#f59e0b','#ef4444','#8b5cf6','#06b6d4','#f97316','#ec4899'];
const PRIORITY_COLORS = { low: '#22c55e', medium: '#f59e0b', high: '#f97316', urgent: '#ef4444' };

const GRANULARITIES = [
  { key: 'hourly',    label: 'Hourly',    sub: 'Today by hour',       apiPeriod: 'today'  },
  { key: 'daily',     label: 'Daily',     sub: 'Last 7 days',         apiPeriod: 'week'   },
  { key: 'weekly',    label: 'Weekly',    sub: 'Last 30 days',        apiPeriod: 'month'  },
  { key: 'monthly',   label: 'Monthly',   sub: 'Last 12 months',      apiPeriod: 'year'   },
  { key: 'quarterly', label: 'Quarterly', sub: 'This year by quarter', apiPeriod: 'year'  },
  { key: 'annually',  label: 'Annually',  sub: 'All time by year',    apiPeriod: 'year'   },
];

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmtMoney = (n, cur = 'USD') => {
  if (!n && n !== 0) return '—';
  const sym = cur === 'ZWG' ? 'ZWG ' : cur === 'ZAR' ? 'R ' : '$';
  return `${sym}${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const linearRegression = (values) => {
  const n = values.length;
  if (n < 2) return { slope: 0, intercept: values[0] || 0 };
  const sumX = values.reduce((s, _, i) => s + i, 0);
  const sumY = values.reduce((s, v) => s + v, 0);
  const sumXY = values.reduce((s, v, i) => s + i * v, 0);
  const sumX2 = values.reduce((s, _, i) => s + i * i, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
};

const projectValues = (values, ahead = 3) => {
  const { slope, intercept } = linearRegression(values);
  return Array.from({ length: ahead }, (_, i) => Math.max(0, intercept + slope * (values.length + i)));
};

const groupByQuarter = (data) => {
  const q = [{ label: 'Q1', jobs: 0, tickets: 0, revenue: 0 }, { label: 'Q2', jobs: 0, tickets: 0, revenue: 0 },
             { label: 'Q3', jobs: 0, tickets: 0, revenue: 0 }, { label: 'Q4', jobs: 0, tickets: 0, revenue: 0 }];
  data.forEach((d, i) => {
    const qi = Math.floor(i / 3) % 4;
    q[qi].jobs     += d.jobs || 0;
    q[qi].tickets  += d.tickets || 0;
    q[qi].revenue  += d.revenue || 0;
  });
  return q;
};

const pct = (a, b) => (!b ? 0 : Math.round((a / b) * 100));

// ── Sub-components ─────────────────────────────────────────────────────────────
const SectionCard = ({ title, subtitle, children, icon: Icon, iconCls = 'bg-green-50 text-green-600', action }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {Icon && <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${iconCls}`}><Icon size={12} /></div>}
        <div>
          <h2 className="text-sm font-bold text-gray-800">{title}</h2>
          {subtitle && <p className="text-[11px] text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

const KpiCard = ({ label, value, sub, icon: Icon, bg = 'bg-green-50', accent = 'text-green-600', trend, trendUp }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:-translate-y-0.5 transition-all">
    <div className="flex items-start justify-between mb-2">
      <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center`}>
        <Icon size={14} className={accent} />
      </div>
      {trend != null && (
        <span className={`flex items-center gap-0.5 text-[10px] font-bold ${trendUp ? 'text-emerald-600' : trendUp === false ? 'text-red-500' : 'text-gray-400'}`}>
          {trendUp === true ? <ArrowUpRight size={10}/> : trendUp === false ? <ArrowDownRight size={10}/> : <Minus size={10}/>}
          {trend}
        </span>
      )}
    </div>
    <p className="text-xl font-black text-gray-900 leading-none">{value}</p>
    <p className="text-[11px] text-gray-500 font-medium mt-1">{label}</p>
    {sub && <p className="text-[10px] text-gray-400 mt-0.5">{sub}</p>}
  </div>
);

const TabBtn = ({ active, onClick, icon: Icon, children, badge }) => (
  <button onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
      active ? 'bg-green-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'
    }`}>
    {Icon && <Icon size={13} />}{children}
    {badge > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-500 text-white leading-none">{badge}</span>}
  </button>
);

const GranTile = ({ active, onClick, label, sub }) => (
  <button onClick={onClick}
    className={`flex flex-col items-center px-3 py-2 rounded-xl border text-center transition-all ${
      active ? 'bg-green-600 border-green-600 text-white shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:border-green-300'
    }`}>
    <span className={`text-xs font-black ${active ? 'text-white' : 'text-gray-800'}`}>{label}</span>
    <span className={`text-[9px] mt-0.5 ${active ? 'text-green-100' : 'text-gray-400'}`}>{sub}</span>
  </button>
);

const TIP_STYLE = { borderRadius: '14px', border: 'none', boxShadow: '0 8px 32px rgba(0,0,0,0.12)', background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(12px)' };

const ChartTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-black text-gray-700 mb-1.5">{label}</p>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 mb-0.5">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: p.color }} />
          <span className="text-gray-500 capitalize">{p.name}:</span>
          <span className="font-bold text-gray-900">{typeof p.value === 'number' && p.value > 100 ? `$${p.value.toLocaleString(undefined,{maximumFractionDigits:0})}` : p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
export const AnalyticsPage = () => {
  const [tab,        setTab]        = useState('overview');
  const [gran,       setGran]       = useState('monthly');
  const [dateRange,  setDateRange]  = useState(null);
  const [stats,      setStats]      = useState(null);
  const [quotes,     setQuotes]     = useState([]);
  const [allJobs,    setAllJobs]    = useState([]);
  const [contacts,   setContacts]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const apiPeriod = dateRange?.apiPeriod || GRANULARITIES.find((g) => g.key === gran)?.apiPeriod || 'year';

  const load = useCallback(async (period, range, isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const params = { period };
      if (range?.fromISO) params.date_from = range.fromISO;
      if (range?.toISO)   params.date_to   = range.toISO;
      const [sData, qData, jData, cData] = await Promise.all([
        dashboardService.getStats(params).catch(() => null),
        quotationService.getAll({ page_size: 500 }).catch(() => []),
        callLogService.getAll({ page_size: 500 }).catch(() => []),
        contactService.getAll({ page_size: 500 }).catch(() => []),
      ]);
      setStats(sData);
      setQuotes(qData?.results || qData || []);
      setAllJobs(jData?.results || jData || []);
      setContacts(cData?.results || cData || []);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(apiPeriod, dateRange); }, [apiPeriod, dateRange]);

  // ── Derived data ─────────────────────────────────────────────────────────────
  const derived = useMemo(() => {
    const ts   = stats?.ticket_stats        || {};
    const js   = stats?.job_stats           || {};
    const fs   = stats?.financial_summary   || {};
    const ta   = stats?.time_analytics      || { tickets_by_day: [], jobs_by_day: [] };
    const prio = stats?.priority_breakdown  || {};
    const perf = stats?.technician_performance || [];
    const fault = stats?.fault_types        || {};
    const svc  = stats?.service_type_dist   || [];

    // Date range filter for client-side data
    const rangeFrom = dateRange?.from || null;
    const rangeTo   = dateRange?.to   || null;
    const inRange   = (dateStr) => {
      if (!dateStr) return true;
      const d = new Date(dateStr);
      if (rangeFrom && d < rangeFrom) return false;
      if (rangeTo   && d > rangeTo)   return false;
      return true;
    };

    // Volume trend — raw from API, then apply granularity grouping
    let dayData = ta.tickets_by_day.map((d, i) => ({
      label: d.label,
      tickets: d.count,
      jobs: ta.jobs_by_day[i]?.count || 0,
      revenue: 0,
    }));
    if (gran === 'quarterly') dayData = groupByQuarter(dayData);

    // Revenue trend from quotations (last 12 months, filtered by range)
    const now = new Date();
    const revMonths = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const monthQ = quotes.filter((q) => {
        const qd = new Date(q.created_at);
        return qd.getFullYear() === d.getFullYear() && qd.getMonth() === d.getMonth()
          && ['sent','accepted'].includes(q.status)
          && inRange(q.created_at);
      });
      return { label, revenue: monthQ.reduce((s, q) => s + Number(q.total_amount || 0), 0) };
    });

    // Quarterly revenue
    const revQuarters = [{ label:'Q1',revenue:0},{label:'Q2',revenue:0},{label:'Q3',revenue:0},{label:'Q4',revenue:0}];
    revMonths.forEach((m, i) => { revQuarters[Math.floor(i / 3) % 4].revenue += m.revenue; });

    // Revenue projection (3 periods ahead)
    const revValues = revMonths.map((m) => m.revenue);
    const projVals  = projectValues(revValues, 3);
    const projLabels = ['Proj. +1', 'Proj. +2', 'Proj. +3'];
    const revWithProj = [
      ...revMonths.map((m) => ({ ...m, projected: null })),
      ...projVals.map((v, i) => ({ label: projLabels[i], revenue: null, projected: Math.round(v) })),
    ];

    // Client acquisition by month (filtered by range)
    const clientGrowth = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const count = contacts.filter((c) => {
        if (!c.created_at) return false;
        const cd = new Date(c.created_at);
        return cd.getFullYear() === d.getFullYear() && cd.getMonth() === d.getMonth()
          && inRange(c.created_at);
      }).length;
      return { label, new_clients: count };
    });

    // Financial KPIs — filtered by date range
    const filteredQuotes = quotes.filter((q) => ['sent','accepted'].includes(q.status) && inRange(q.created_at));
    const filteredJobs   = allJobs.filter((j) => inRange(j.booking_date || j.created_at));

    const totalInvoiced  = filteredQuotes.reduce((s, q) => s + Number(q.total_amount || 0), 0);
    const totalCollected = filteredJobs.reduce((s, j) => s + Number(j.amount_deposited || 0) + Number(j.amount_charged || 0), 0);
    const vatTotal       = filteredQuotes.reduce((s, q) => s + Number(q.vat_amount || 0), 0);
    const billedJobs     = filteredJobs.filter((j) => Number(j.amount_charged || 0) > 0);
    const avgJobValue    = billedJobs.length > 0 ? totalCollected / billedJobs.length : 0;
    const collectionRate = pct(totalCollected, totalInvoiced);

    // Revenue projection summary
    const lastRev      = revValues[revValues.length - 1] || 0;
    const prevRev      = revValues[revValues.length - 2] || 0;
    const nextRevProj  = projVals[0] || 0;

    // Top clients by activity (filtered by range)
    const clientMap = {};
    filteredQuotes.forEach((q) => {
      const k = (q.client_name || 'Unknown').trim();
      clientMap[k] = (clientMap[k] || { name: k, invoiced: 0, jobs: 0, quotes: 0 });
      clientMap[k].quotes++;
      clientMap[k].invoiced += Number(q.total_amount || 0);
    });
    filteredJobs.forEach((j) => {
      const k = (j.customer_name || 'Unknown').trim();
      clientMap[k] = clientMap[k] || { name: k, invoiced: 0, jobs: 0, quotes: 0 };
      clientMap[k].jobs++;
    });
    const topClients = Object.values(clientMap).sort((a, b) => b.invoiced - a.invoiced).slice(0, 8);

    // Priority & fault data
    const prioData  = Object.entries(prio).map(([k, v]) => ({ name: k, value: v, color: PRIORITY_COLORS[k] })).filter((d) => d.value > 0);
    const faultData = Object.entries(fault).map(([k, v]) => ({ name: k.replace(/_/g,' '), value: v })).filter((d) => d.value > 0).sort((a,b)=>b.value-a.value).slice(0,8);
    const currencyData = Object.entries(fs.by_currency || {}).map(([k, v]) => ({ currency: k, amount: v })).filter((d) => d.amount > 0);

    // Radial completion data
    const jobCompRate = pct(js.complete || 0, js.total_all || 1);
    const tickSolveRate = pct(ts.solved || 0, ts.total_all || 1);

    return {
      ts, js, fs, ta, prio, perf, fault, svc,
      dayData, revWithProj, revMonths, revQuarters, clientGrowth,
      totalInvoiced, totalCollected, vatTotal, avgJobValue, collectionRate,
      lastRev, prevRev, nextRevProj, projVals,
      topClients, prioData, faultData, currencyData,
      jobCompRate, tickSolveRate,
    };
  }, [stats, quotes, allJobs, contacts, gran, dateRange]);

  const { ts, js, fs, perf, svc } = derived;

  const handleRangeChange = useCallback((range) => {
    setDateRange(range);
    if (range.apiPeriod) {
      const g = GRANULARITIES.find((g) => g.apiPeriod === range.apiPeriod);
      if (g) setGran(g.key);
    }
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
        <span className="text-sm text-gray-400">Loading analytics…</span>
      </div>
    </div>
  );

  const revTrend = derived.lastRev > derived.prevRev ? true : derived.lastRev < derived.prevRev ? false : null;
  const revTrendPct = derived.prevRev > 0 ? `${Math.abs(Math.round(((derived.lastRev - derived.prevRev) / derived.prevRev) * 100))}%` : null;

  return (
    <div className="space-y-5 animate-fade-in">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-700 flex items-center justify-center shadow-sm">
              <BarChart2 size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Analytics</h1>
              <p className="text-gray-400 text-sm mt-0.5">Comprehensive performance, financial &amp; operational insights</p>
            </div>
          </div>
          <button onClick={() => load(apiPeriod, dateRange, true)}
            className="p-2.5 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-green-600 transition-all">
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Date range + granularity */}
        <div className="mt-4 flex items-end justify-between flex-wrap gap-4">
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <Clock size={9} /> Time Granularity — Chart Grouping
            </p>
            <div className="flex gap-2 flex-wrap">
              {GRANULARITIES.map((g) => (
                <GranTile key={g.key} active={gran === g.key} onClick={() => setGran(g.key)} label={g.label} sub={g.sub} />
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Period / Date Range</p>
            <DateRangePicker
              value={dateRange}
              onChange={handleRangeChange}
              align="right"
            />
          </div>
        </div>
      </div>

      {/* ── KPI Strip ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard label="Total Tickets"    value={ts.total_all ?? '—'}  sub={`${ts.solved??0} solved`}               icon={Ticket}      bg="bg-blue-50"    accent="text-blue-600"    />
        <KpiCard label="Total Jobs"       value={js.total_all ?? '—'}  sub={`${js.complete??0} complete`}           icon={Briefcase}   bg="bg-violet-50"  accent="text-violet-600"  />
        <KpiCard label="Revenue USD"      value={fmtMoney(fs.by_currency?.USD || 0)} sub="from completed jobs"     icon={DollarSign}  bg="bg-green-50"   accent="text-green-600"   trend={revTrendPct} trendUp={revTrend} />
        <KpiCard label="Invoiced"         value={fmtMoney(derived.totalInvoiced)}    sub="sent + accepted quotes"  icon={CreditCard}  bg="bg-teal-50"    accent="text-teal-600"    />
        <KpiCard label="Collection Rate"  value={`${derived.collectionRate}%`}       sub="invoiced vs collected"   icon={Target}      bg="bg-emerald-50" accent="text-emerald-600" />
        <KpiCard label="Active Clients"   value={contacts.length ?? '—'}            sub={`${derived.topClients.length} with activity`} icon={Users} bg="bg-amber-50" accent="text-amber-600" />
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2 overflow-x-auto">
          <TabBtn active={tab==='overview'}   onClick={()=>setTab('overview')}   icon={BarChart2} >Overview</TabBtn>
          <TabBtn active={tab==='financial'}  onClick={()=>setTab('financial')}  icon={DollarSign}>Financial</TabBtn>
          <TabBtn active={tab==='operations'} onClick={()=>setTab('operations')} icon={Activity}  >Operations</TabBtn>
          <TabBtn active={tab==='clients'}    onClick={()=>setTab('clients')}    icon={Users}     >Clients</TabBtn>
        </div>

        <div className="p-5">

          {/* ══ OVERVIEW ══════════════════════════════════════════════════════ */}
          {tab === 'overview' && (
            <div className="space-y-5">
              {/* Volume trend */}
              <SectionCard title="Volume Trend" subtitle={`Tickets & jobs — ${GRANULARITIES.find(g=>g.key===gran)?.sub}`} icon={TrendingUp}>
                {derived.dayData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={derived.dayData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="tG" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#16a34a" stopOpacity={0.25}/><stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="jG" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2}/><stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f050"/>
                      <XAxis dataKey="label" tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                      <YAxis tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                      <Tooltip content={<ChartTip/>}/>
                      <Legend wrapperStyle={{ fontSize:11, color:'#6b7280' }}/>
                      <Area type="monotone" dataKey="tickets" stroke="#16a34a" strokeWidth={2.5} fill="url(#tG)" name="Tickets" dot={false}/>
                      <Area type="monotone" dataKey="jobs"    stroke="#8b5cf6" strokeWidth={2.5} fill="url(#jG)" name="Jobs"    dot={false}/>
                    </AreaChart>
                  </ResponsiveContainer>
                ) : <p className="text-sm text-gray-400 py-12 text-center">No data for this period</p>}
              </SectionCard>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Priority donut */}
                <SectionCard title="Ticket Priority" subtitle="Distribution by priority" icon={Ticket}>
                  {derived.prioData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie data={derived.prioData} cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={3} dataKey="value">
                            {derived.prioData.map((d, i) => <Cell key={i} fill={d.color}/>)}
                          </Pie>
                          <Tooltip contentStyle={TIP_STYLE}/>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex flex-wrap gap-2 justify-center mt-1">
                        {derived.prioData.map((d) => (
                          <span key={d.name} className="flex items-center gap-1.5 text-xs text-gray-600 capitalize font-medium">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }}/> {d.name} ({d.value})
                          </span>
                        ))}
                      </div>
                    </>
                  ) : <p className="text-sm text-gray-400 py-10 text-center">No data for this period</p>}
                </SectionCard>

                {/* Completion radials */}
                <SectionCard title="Completion Rates" subtitle="Jobs vs Tickets resolution" icon={CheckCircle}>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label:'Job Completion',    rate:derived.jobCompRate,   total:js.total_all||0, done:js.complete||0,  color:'#16a34a' },
                      { label:'Ticket Resolution', rate:derived.tickSolveRate, total:ts.total_all||0, done:ts.solved||0,    color:'#3b82f6' },
                    ].map((r) => (
                      <div key={r.label} className="text-center">
                        <ResponsiveContainer width="100%" height={120}>
                          <RadialBarChart cx="50%" cy="50%" innerRadius="55%" outerRadius="85%" startAngle={90} endAngle={-270}
                            data={[{ name: r.label, value: r.rate, fill: r.color }, { name: 'bg', value: 100 - r.rate, fill: '#f3f4f6' }]}>
                            <RadialBar dataKey="value" background={false} />
                          </RadialBarChart>
                        </ResponsiveContainer>
                        <p className="text-xl font-black text-gray-900 -mt-2">{r.rate}%</p>
                        <p className="text-[11px] text-gray-500 font-medium">{r.label}</p>
                        <p className="text-[10px] text-gray-400">{r.done} / {r.total}</p>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            </div>
          )}

          {/* ══ FINANCIAL ═════════════════════════════════════════════════════ */}
          {tab === 'financial' && (
            <div className="space-y-5">
              {/* Financial KPI row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KpiCard label="Total Invoiced"    value={fmtMoney(derived.totalInvoiced)}  sub="sent + accepted"        icon={CreditCard}   bg="bg-blue-50"   accent="text-blue-600"   />
                <KpiCard label="Total Collected"   value={fmtMoney(derived.totalCollected)} sub="from job payments"      icon={DollarSign}   bg="bg-green-50"  accent="text-green-600"  />
                <KpiCard label="Outstanding"       value={fmtMoney(Math.max(0,derived.totalInvoiced-derived.totalCollected))} sub="balance due" icon={AlertTriangle} bg="bg-amber-50" accent="text-amber-600" />
                <KpiCard label="Avg Job Value"     value={fmtMoney(derived.avgJobValue)}    sub="per billed job"         icon={Target}       bg="bg-violet-50" accent="text-violet-600" />
              </div>

              {/* Revenue trend with projection */}
              <SectionCard title="Revenue Trend & Projection" subtitle="Monthly invoiced revenue with 3-month linear regression forecast"
                icon={TrendingUp}
                action={<span className="text-[10px] font-bold text-violet-600 bg-violet-50 px-2 py-1 rounded-lg">Next month est. {fmtMoney(derived.nextRevProj)}</span>}>
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={derived.revWithProj} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16a34a" stopOpacity={0.2}/><stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                    <XAxis dataKey="label" tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={(v)=>`$${(v/1000).toFixed(0)}k`}/>
                    <Tooltip content={<ChartTip/>}/>
                    <Legend wrapperStyle={{ fontSize:11 }}/>
                    <Area type="monotone" dataKey="revenue"   name="Revenue"    stroke="#16a34a" strokeWidth={2.5} fill="url(#revG)" dot={{ r:3 }} connectNulls={false}/>
                    <Line  type="monotone" dataKey="projected" name="Projected"  stroke="#8b5cf6" strokeWidth={2}   strokeDasharray="6 3" dot={{ r:4, fill:'#8b5cf6' }} connectNulls={false}/>
                  </ComposedChart>
                </ResponsiveContainer>
              </SectionCard>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Revenue by currency */}
                <SectionCard title="Revenue by Currency" subtitle="Completed job totals" icon={DollarSign}>
                  {derived.currencyData.length > 0 ? (
                    <div className="space-y-3">
                      {derived.currencyData.map((c, i) => {
                        const maxAmt = Math.max(...derived.currencyData.map((d) => d.amount));
                        return (
                          <div key={c.currency}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-bold text-gray-700">{c.currency}</span>
                              <span className="font-black text-gray-900">{c.amount.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</span>
                            </div>
                            <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all" style={{ width:`${pct(c.amount,maxAmt)}%`, background: PIE_COLORS[i % PIE_COLORS.length] }}/>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : <p className="text-sm text-gray-400 py-6 text-center">No revenue data</p>}
                </SectionCard>

                {/* Quarterly revenue */}
                <SectionCard title="Quarterly Revenue" subtitle="This year Q1–Q4" icon={Calendar}>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={derived.revQuarters} margin={{ top:4, right:4, left:-15, bottom:0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                      <XAxis dataKey="label" tick={{ fontSize:11, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                      <YAxis tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={(v)=>`$${(v/1000).toFixed(0)}k`}/>
                      <Tooltip content={<ChartTip/>}/>
                      <Bar dataKey="revenue" name="Revenue" radius={[6,6,0,0]}>
                        {derived.revQuarters.map((_,i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]}/>)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </SectionCard>
              </div>

              {/* Collection rate bar */}
              <SectionCard title="Collection & VAT Summary" subtitle="Outstanding balance and tax obligations" icon={Zap}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { label:'Collection Rate', value:`${derived.collectionRate}%`, bar: derived.collectionRate, color:'bg-green-500' },
                    { label:'VAT Collected',   value:fmtMoney(derived.vatTotal),   bar: pct(derived.vatTotal,derived.totalInvoiced), color:'bg-amber-400' },
                    { label:'Outstanding',     value:fmtMoney(Math.max(0,derived.totalInvoiced-derived.totalCollected)), bar:100-derived.collectionRate, color:'bg-red-400' },
                  ].map((r) => (
                    <div key={r.label} className="bg-gray-50 rounded-xl p-4">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">{r.label}</p>
                      <p className="text-xl font-black text-gray-900 mt-1">{r.value}</p>
                      <div className="h-2 bg-gray-200 rounded-full mt-2 overflow-hidden">
                        <div className={`h-full rounded-full ${r.color}`} style={{ width:`${Math.min(100,r.bar)}%` }}/>
                      </div>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {/* ══ OPERATIONS ════════════════════════════════════════════════════ */}
          {tab === 'operations' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Fault types */}
                <SectionCard title="Job Fault Types" subtitle="Volume per fault category" icon={Briefcase}>
                  {derived.faultData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={derived.faultData} margin={{ top:0, right:0, left:-20, bottom:0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                        <XAxis dataKey="name" tick={{ fontSize:9, fill:'#9ca3af' }} interval={0} angle={-25} textAnchor="end" height={52} axisLine={false} tickLine={false}/>
                        <YAxis tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                        <Tooltip contentStyle={TIP_STYLE}/>
                        <Bar dataKey="value" name="Jobs" radius={[5,5,0,0]}>
                          {derived.faultData.map((_,i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]}/>)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <p className="text-sm text-gray-400 py-10 text-center">No fault data</p>}
                </SectionCard>

                {/* Service types */}
                {svc.length > 0 && (
                  <SectionCard title="Ticket Service Types" subtitle="Volume per service category" icon={Ticket}>
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={svc.slice(0,8)} layout="vertical" margin={{ top:0, right:10, left:0, bottom:0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" horizontal={false}/>
                        <XAxis type="number" tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                        <YAxis dataKey="name" type="category" tick={{ fontSize:10, fill:'#6b7280' }} width={115} axisLine={false} tickLine={false}/>
                        <Tooltip contentStyle={TIP_STYLE}/>
                        <Bar dataKey="count" name="Tickets" radius={[0,5,5,0]} fill="#16a34a"/>
                      </BarChart>
                    </ResponsiveContainer>
                  </SectionCard>
                )}
              </div>

              {/* Technician performance */}
              {perf.length > 0 && (
                <SectionCard title="Technician Performance" subtitle="Assignments, completions and rates" icon={Users}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50/80 border-b border-gray-100">
                          {['Technician','T.Assigned','T.Solved','J.Assigned','J.Done','Rate'].map((h) => (
                            <th key={h} className={`py-2.5 text-[10px] font-black text-gray-400 uppercase tracking-wider ${h!=='Technician'?'text-center px-3':'px-4 text-left'}`}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {perf.map((t) => (
                          <tr key={t.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-xl bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold">{t.name?.[0]?.toUpperCase()}</div>
                                <span className="font-semibold text-gray-800 text-sm">{t.name}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center text-gray-600 text-sm">{t.tickets_assigned}</td>
                            <td className="py-3 px-3 text-center text-sm font-bold text-green-600">{t.tickets_solved}</td>
                            <td className="py-3 px-3 text-center text-gray-600 text-sm">{t.jobs_assigned}</td>
                            <td className="py-3 px-3 text-center text-sm font-bold text-green-600">{t.jobs_completed}</td>
                            <td className="py-3 px-3 text-center">
                              <div className="flex items-center justify-center gap-2">
                                <div className="w-16 bg-gray-100 rounded-full h-1.5">
                                  <div className="h-1.5 rounded-full bg-gradient-to-r from-green-500 to-emerald-600" style={{ width:`${t.completion_rate}%` }}/>
                                </div>
                                <span className="text-xs font-black text-gray-700">{t.completion_rate}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SectionCard>
              )}
            </div>
          )}

          {/* ══ CLIENTS ═══════════════════════════════════════════════════════ */}
          {tab === 'clients' && (
            <div className="space-y-5">
              {/* Client acquisition chart */}
              <SectionCard title="Client Acquisition" subtitle="New clients registered per month (last 12 months)" icon={UserPlus}>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={derived.clientGrowth} margin={{ top:4, right:4, left:-20, bottom:0 }}>
                    <defs>
                      <linearGradient id="cG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/><stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                    <XAxis dataKey="label" tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false}/>
                    <YAxis tick={{ fontSize:10, fill:'#9ca3af' }} axisLine={false} tickLine={false} allowDecimals={false}/>
                    <Tooltip content={<ChartTip/>}/>
                    <Area type="monotone" dataKey="new_clients" name="New Clients" stroke="#3b82f6" strokeWidth={2.5} fill="url(#cG)" dot={{ r:3 }}/>
                  </AreaChart>
                </ResponsiveContainer>
              </SectionCard>

              {/* Summary stats row */}
              <div className="grid grid-cols-3 gap-3">
                <KpiCard label="Total Contacts"    value={contacts.length}                       sub="in database"         icon={Building2}  bg="bg-blue-50"   accent="text-blue-600"   />
                <KpiCard label="Active (billed)"   value={derived.topClients.filter(c=>c.invoiced>0).length} sub="with invoice activity" icon={CheckCircle} bg="bg-green-50" accent="text-green-600" />
                <KpiCard label="Avg Revenue/Client" value={fmtMoney(derived.topClients.length ? derived.totalInvoiced / derived.topClients.length : 0)} sub="per active client" icon={DollarSign} bg="bg-amber-50" accent="text-amber-600" />
              </div>

              {/* Top clients table */}
              <SectionCard title="Top Clients by Invoice Value" subtitle="Ranked by total invoiced amount" icon={Building2}>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        {['#','Client','Quotations','Jobs','Invoiced','Share'].map((h)=>(
                          <th key={h} className={`py-2.5 text-[10px] font-black text-gray-400 uppercase tracking-wider ${h==='Client'?'text-left px-4':'text-center px-3'}`}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {derived.topClients.length === 0 ? (
                        <tr><td colSpan={6} className="text-center py-8 text-sm text-gray-400">No client data</td></tr>
                      ) : derived.topClients.map((c, i) => (
                        <tr key={c.name} className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors">
                          <td className="py-3 px-3 text-center text-xs font-black text-gray-400">{i+1}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-xl bg-green-100 flex items-center justify-center text-green-700 text-xs font-black">{c.name.charAt(0).toUpperCase()}</div>
                              <span className="font-semibold text-gray-800 truncate max-w-[160px]">{c.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center text-blue-600 font-bold text-sm">{c.quotes}</td>
                          <td className="py-3 px-3 text-center text-violet-600 font-bold text-sm">{c.jobs}</td>
                          <td className="py-3 px-3 text-center font-black text-gray-900 text-sm">{fmtMoney(c.invoiced)}</td>
                          <td className="py-3 px-3 text-center">
                            <div className="flex items-center gap-2 justify-center">
                              <div className="w-14 bg-gray-100 rounded-full h-1.5">
                                <div className="h-1.5 rounded-full bg-green-500" style={{ width:`${pct(c.invoiced,derived.totalInvoiced)}%` }}/>
                              </div>
                              <span className="text-[10px] font-bold text-gray-500 w-8">{pct(c.invoiced,derived.totalInvoiced)}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
