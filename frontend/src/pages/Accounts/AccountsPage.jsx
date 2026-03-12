import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  DollarSign, FileText, Users, CreditCard, TrendingUp, TrendingDown,
  RefreshCw, Download, Search, Filter, CheckCircle, Clock, XCircle,
  Send, AlertTriangle, Building2, Receipt, BookOpen, Settings,
  ArrowUpRight, ChevronRight, ExternalLink, Shield, Printer,
  FileCheck, Briefcase, BarChart2, Info, Copy, Check,
} from 'lucide-react';
import { quotationService, callLogService, contactService, dashboardService } from '../../services/api';
import { formatDate } from '../../utils/formatters';

// ── Palette ────────────────────────────────────────────────────────────────────
const PIE_COLORS = ['#16a34a','#3b82f6','#f59e0b','#ef4444','#8b5cf6','#06b6d4'];

// ── Formatters ─────────────────────────────────────────────────────────────────
const fmtMoney = (n, cur = 'USD') => {
  if (n == null || n === '') return '—';
  const sym = cur === 'ZWG' ? 'ZWG ' : cur === 'ZAR' ? 'R ' : '$';
  return `${sym}${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString());
const pct = (a, b) => (!b ? 0 : Math.round((a / b) * 100));

// ── Status helpers ─────────────────────────────────────────────────────────────
const Q_STATUS = {
  draft:    { label: 'Draft',    cls: 'bg-gray-100 text-gray-600',   icon: FileText   },
  sent:     { label: 'Sent',     cls: 'bg-blue-50 text-blue-700',    icon: Send       },
  accepted: { label: 'Accepted', cls: 'bg-green-50 text-green-700',  icon: CheckCircle},
  rejected: { label: 'Rejected', cls: 'bg-red-50 text-red-600',      icon: XCircle    },
  expired:  { label: 'Expired',  cls: 'bg-amber-50 text-amber-700',  icon: Clock      },
};
const J_STATUS = {
  pending:     { label: 'Pending',     cls: 'bg-amber-50 text-amber-700'  },
  in_progress: { label: 'In Progress', cls: 'bg-blue-50 text-blue-700'    },
  complete:    { label: 'Complete',    cls: 'bg-green-50 text-green-700'  },
};

const StatusBadge = ({ status, map }) => {
  const s = (map || Q_STATUS)[status] || { label: status, cls: 'bg-gray-100 text-gray-500' };
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${s.cls}`}>
      {s.icon && <s.icon size={9} />}{s.label}
    </span>
  );
};

// ── KPI card ──────────────────────────────────────────────────────────────────
const KpiCard = ({ label, value, sub, icon: Icon, accent = 'text-green-600', bg = 'bg-green-50', trend }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-start justify-between gap-3">
    <div className="flex-1 min-w-0">
      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{label}</p>
      <p className="text-2xl font-black text-gray-900 leading-none">{value}</p>
      {sub && <p className="text-[11px] text-gray-400 mt-1.5">{sub}</p>}
      {trend != null && (
        <p className={`text-[11px] font-bold mt-1 flex items-center gap-0.5 ${trend >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
          {trend >= 0 ? <ArrowUpRight size={11}/> : <TrendingDown size={11}/>}{Math.abs(trend)}% vs last period
        </p>
      )}
    </div>
    <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center flex-shrink-0`}>
      <Icon size={18} className={accent} />
    </div>
  </div>
);

// ── Tab button ────────────────────────────────────────────────────────────────
const TabBtn = ({ active, onClick, icon: Icon, children }) => (
  <button onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
      active ? 'bg-green-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'
    }`}>
    {Icon && <Icon size={13} />}{children}
  </button>
);

// ── Tooltip ────────────────────────────────────────────────────────────────────
const ChartTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-bold text-gray-700 mb-1">{label}</p>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-500 capitalize">{p.name}:</span>
          <span className="font-bold text-gray-900">{fmtMoney(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
export const AccountsPage = () => {
  const [tab, setTab]           = useState('overview');
  const [quotes, setQuotes]     = useState([]);
  const [jobs, setJobs]         = useState([]);
  const [contacts, setContacts] = useState([]);
  const [stats, setStats]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [qSearch, setQSearch]   = useState('');
  const [qStatus, setQStatus]   = useState('all');
  const [jSearch, setJSearch]   = useState('');
  const [copied, setCopied]     = useState('');

  // Sage Pastel config (persisted locally)
  const [sageConfig, setSageConfig] = useState(() => {
    try { return JSON.parse(localStorage.getItem('fss_sage_config') || '{}'); } catch { return {}; }
  });

  const saveSageConfig = (patch) => {
    const next = { ...sageConfig, ...patch };
    setSageConfig(next);
    localStorage.setItem('fss_sage_config', JSON.stringify(next));
    toast.success('Sage Pastel configuration saved');
  };

  // ── Data loading ────────────────────────────────────────────────────────────
  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [qData, jData, cData, sData] = await Promise.all([
        quotationService.getAll({ page_size: 500 }).catch(() => []),
        callLogService.getAll({ page_size: 500 }).catch(() => []),
        contactService.getAll({ page_size: 500 }).catch(() => []),
        dashboardService.getStats({ period: 'year' }).catch(() => null),
      ]);
      setQuotes(qData?.results || qData || []);
      setJobs(jData?.results || jData || []);
      setContacts(cData?.results || cData || []);
      setStats(sData);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Financial aggregations ──────────────────────────────────────────────────
  const agg = useMemo(() => {
    const qActive  = quotes.filter((q) => q.status !== 'rejected');
    const qInvoiced = quotes.filter((q) => ['sent','accepted'].includes(q.status));
    const totalQuoted   = qActive.reduce((s, q) => s + Number(q.total_amount || 0), 0);
    const totalInvoiced = qInvoiced.reduce((s, q) => s + Number(q.total_amount || 0), 0);
    const totalCollected = jobs.reduce((s, j) => s + Number(j.amount_deposited || 0) + Number(j.amount_charged || 0), 0);
    const totalOutstanding = Math.max(0, totalInvoiced - totalCollected);
    const vatTotal = qInvoiced.reduce((s, q) => s + Number(q.vat_amount || 0), 0);

    // Quotation status distribution
    const qDist = Object.entries(
      quotes.reduce((acc, q) => { acc[q.status] = (acc[q.status]||0)+1; return acc; }, {})
    ).map(([name, value]) => ({ name, value }));

    // Monthly trend (last 6 months from quotes)
    const now = new Date();
    const trend = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const monthQuotes = quotes.filter((q) => {
        const qd = new Date(q.created_at);
        return qd.getFullYear() === d.getFullYear() && qd.getMonth() === d.getMonth();
      });
      return {
        label,
        invoiced: monthQuotes.filter((q) => ['sent','accepted'].includes(q.status))
                              .reduce((s, q) => s + Number(q.total_amount || 0), 0),
        collected: jobs.filter((j) => {
          const jd = new Date(j.booking_date || j.created_at);
          return jd.getFullYear() === d.getFullYear() && jd.getMonth() === d.getMonth();
        }).reduce((s, j) => s + Number(j.amount_deposited || 0) + Number(j.amount_charged || 0), 0),
      };
    });

    // Client ledger
    const ledger = {};
    quotes.forEach((q) => {
      const k = (q.client_name || 'Unknown').trim();
      if (!ledger[k]) ledger[k] = { name: k, email: q.client_email||'', quoted: 0, invoiced: 0, collected: 0, quotes: 0, jobs: 0, lastActivity: q.created_at };
      ledger[k].quotes++;
      ledger[k].quoted += Number(q.total_amount || 0);
      if (['sent','accepted'].includes(q.status)) ledger[k].invoiced += Number(q.total_amount || 0);
      if (new Date(q.created_at) > new Date(ledger[k].lastActivity)) ledger[k].lastActivity = q.created_at;
    });
    jobs.forEach((j) => {
      const k = (j.customer_name || 'Unknown').trim();
      if (!ledger[k]) ledger[k] = { name: k, email: j.customer_email||'', quoted: 0, invoiced: 0, collected: 0, quotes: 0, jobs: 0, lastActivity: j.booking_date || '' };
      ledger[k].jobs++;
      ledger[k].collected += Number(j.amount_deposited || 0) + Number(j.amount_charged || 0);
      if (j.booking_date && new Date(j.booking_date) > new Date(ledger[k].lastActivity)) ledger[k].lastActivity = j.booking_date;
    });
    const ledgerArr = Object.values(ledger).sort((a, b) => b.invoiced - a.invoiced);

    return { totalQuoted, totalInvoiced, totalCollected, totalOutstanding, vatTotal, qDist, trend, ledgerArr, collectionRate: pct(totalCollected, totalInvoiced) };
  }, [quotes, jobs]);

  // ── Filtered tables ─────────────────────────────────────────────────────────
  const filteredQuotes = useMemo(() => quotes.filter((q) => {
    const qs = qSearch.toLowerCase();
    const matchSearch = !qs || (q.client_name||'').toLowerCase().includes(qs) || (q.reference_number||'').toLowerCase().includes(qs);
    const matchStatus = qStatus === 'all' || q.status === qStatus;
    return matchSearch && matchStatus;
  }), [quotes, qSearch, qStatus]);

  const filteredJobs = useMemo(() => jobs.filter((j) => {
    const js = jSearch.toLowerCase();
    return !js || (j.customer_name||'').toLowerCase().includes(js) || (j.job_number||String(j.id)).toLowerCase().includes(js);
  }), [jobs, jSearch]);

  // ── Sage export ─────────────────────────────────────────────────────────────
  const exportSageCSV = () => {
    const rows = [['Date','Reference','Description','Debit Acc','Credit Acc','Amount','Tax Code','Tax Amount','Client']];
    quotes.filter((q) => ['sent','accepted'].includes(q.status)).forEach((q) => {
      rows.push([
        formatDate(q.created_at),
        q.reference_number || `Q-${q.id}`,
        `Invoice - ${q.client_name}`,
        '1200/000',
        '4000/000',
        Number(q.total_amount || 0).toFixed(2),
        q.vat_rate > 0 ? `T${q.vat_rate}` : 'T0',
        Number(q.vat_amount || 0).toFixed(2),
        q.client_name,
      ]);
    });
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `sage_pastel_invoices_${Date.now()}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success('Sage Pastel CSV exported');
  };

  const exportInvoicesCSV = () => {
    const rows = [['Reference','Client','Email','Date','Currency','Subtotal','VAT','Total','Status']];
    filteredQuotes.forEach((q) => rows.push([
      q.reference_number || `Q-${q.id}`, q.client_name, q.client_email||'',
      formatDate(q.created_at), q.currency||'USD',
      Number(q.subtotal||0).toFixed(2), Number(q.vat_amount||0).toFixed(2),
      Number(q.total_amount||0).toFixed(2), q.status,
    ]));
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url;
    a.download = `fss_invoices_${Date.now()}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success('Invoices exported');
  };

  const copyText = (text, key) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key); setTimeout(() => setCopied(''), 2000);
    });
  };

  const ic = "w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-green-400 focus:ring-2 focus:ring-green-400/20 outline-none transition-all";
  const lc = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-64 gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
      <span className="text-sm text-gray-400">Loading financial data…</span>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-in">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-700 flex items-center justify-center shadow-sm">
              <DollarSign size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Accounts & Finance</h1>
              <p className="text-gray-400 text-sm mt-0.5">Invoicing · Payments · Client Ledger · Sage Pastel · Fiscal Tax</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => load(true)} disabled={refreshing}
              className="p-2 rounded-xl border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 transition-all">
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button onClick={exportInvoicesCSV}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
              <Download size={14} /> Export
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard label="Total Quoted"   value={fmtMoney(agg.totalQuoted)}     sub={`${quotes.length} quotations`}            icon={FileText}   />
        <KpiCard label="Invoiced"       value={fmtMoney(agg.totalInvoiced)}   sub="sent + accepted"                          icon={Receipt}    accent="text-blue-600"   bg="bg-blue-50"   />
        <KpiCard label="Collected"      value={fmtMoney(agg.totalCollected)}  sub={`${agg.collectionRate}% collection rate`} icon={CreditCard} accent="text-violet-600" bg="bg-violet-50" />
        <KpiCard label="Outstanding"    value={fmtMoney(agg.totalOutstanding)} sub="balance due"                             icon={AlertTriangle} accent="text-amber-600" bg="bg-amber-50" />
        <KpiCard label="VAT Collected"  value={fmtMoney(agg.vatTotal)}        sub="on invoiced amounts"                      icon={Shield}     accent="text-emerald-600" bg="bg-emerald-50" />
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2 overflow-x-auto">
          <TabBtn active={tab==='overview'}     onClick={()=>setTab('overview')}     icon={BarChart2}  >Overview</TabBtn>
          <TabBtn active={tab==='invoices'}     onClick={()=>setTab('invoices')}     icon={FileText}   >Invoices & Quotations</TabBtn>
          <TabBtn active={tab==='ledger'}       onClick={()=>setTab('ledger')}       icon={Users}      >Client Ledger</TabBtn>
          <TabBtn active={tab==='billing'}      onClick={()=>setTab('billing')}      icon={Briefcase}  >Job Billing</TabBtn>
          <TabBtn active={tab==='sage'}         onClick={()=>setTab('sage')}         icon={Building2}  >Sage Pastel &amp; Fiscal</TabBtn>
        </div>

        <div className="p-5">

          {/* ══ OVERVIEW ══════════════════════════════════════════════════════ */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Revenue trend */}
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Revenue Trend — Last 6 Months</p>
                <ResponsiveContainer width="100%" height={230}>
                  <AreaChart data={agg.trend} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gInv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#16a34a" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gCol" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                    <Tooltip content={<ChartTip />} />
                    <Area type="monotone" dataKey="invoiced"  name="Invoiced"   stroke="#16a34a" strokeWidth={2} fill="url(#gInv)" dot={{ r: 2 }} />
                    <Area type="monotone" dataKey="collected" name="Collected"  stroke="#3b82f6" strokeWidth={2} fill="url(#gCol)" dot={{ r: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Quotation status donut */}
                <div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Quotation Status Distribution</p>
                  {agg.qDist.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={180}>
                        <PieChart>
                          <Pie data={agg.qDist} cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={3} dataKey="value">
                            {agg.qDist.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={(v, n) => [v, n]} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex flex-wrap gap-2 justify-center mt-1">
                        {agg.qDist.map((d, i) => (
                          <span key={d.name} className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                            {d.name} ({d.value})
                          </span>
                        ))}
                      </div>
                    </>
                  ) : <p className="text-sm text-gray-400 py-8 text-center">No quotation data</p>}
                </div>

                {/* Collection rate + top clients */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Collection Rate</p>
                  <div className="bg-gray-50 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-gray-700">Invoiced vs Collected</span>
                      <span className="text-2xl font-black text-green-700">{agg.collectionRate}%</span>
                    </div>
                    <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-green-500 to-emerald-400 rounded-full transition-all"
                        style={{ width: `${agg.collectionRate}%` }} />
                    </div>
                  </div>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide pt-2">Top Clients by Invoice Value</p>
                  {agg.ledgerArr.slice(0, 5).map((c, i) => (
                    <div key={c.name} className="flex items-center gap-3">
                      <span className="text-[10px] font-black text-gray-400 w-4">{i+1}</span>
                      <span className="text-xs font-semibold text-gray-700 flex-1 truncate">{c.name}</span>
                      <span className="text-xs font-black text-green-700">{fmtMoney(c.invoiced)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ══ INVOICES & QUOTATIONS ════════════════════════════════════════ */}
          {tab === 'invoices' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input value={qSearch} onChange={(e) => setQSearch(e.target.value)}
                    placeholder="Search client, reference…" className="w-full bg-white border border-gray-200 rounded-xl pl-8 pr-3 py-2.5 text-sm outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 transition-all" />
                </div>
                <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
                  {['all','draft','sent','accepted','rejected','expired'].map((s) => (
                    <button key={s} onClick={() => setQStatus(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${qStatus===s ? 'bg-white text-green-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                      {s}
                    </button>
                  ))}
                </div>
                <button onClick={exportInvoicesCSV}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-gray-500 border border-gray-200 rounded-xl hover:border-green-300 hover:text-green-600 transition-all">
                  <Download size={12} /> CSV
                </button>
                <Link to="/quotations/new"
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all">
                  + New Quotation
                </Link>
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Reference','Client','Date','Currency','Subtotal','VAT','Total','Status',''].map((h) => (
                        <th key={h} className="text-left text-[10px] font-black text-gray-400 uppercase tracking-wide px-4 py-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredQuotes.length === 0 ? (
                      <tr><td colSpan={9} className="text-center py-10 text-sm text-gray-400">No invoices match your filter</td></tr>
                    ) : filteredQuotes.map((q) => (
                      <tr key={q.id} className="border-t border-gray-50 hover:bg-gray-50/60 transition-colors">
                        <td className="px-4 py-3 font-bold text-gray-800">{q.reference_number || `Q-${q.id}`}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-gray-800 truncate max-w-[140px]">{q.client_name}</p>
                          <p className="text-gray-400 truncate max-w-[140px]">{q.client_email}</p>
                        </td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{formatDate(q.created_at)}</td>
                        <td className="px-4 py-3 font-bold text-gray-600">{q.currency || 'USD'}</td>
                        <td className="px-4 py-3 text-gray-700">{fmtMoney(q.subtotal, q.currency)}</td>
                        <td className="px-4 py-3 text-gray-500">{q.vat_rate > 0 ? `${q.vat_rate}%` : '—'}</td>
                        <td className="px-4 py-3 font-black text-gray-900">{fmtMoney(q.total_amount, q.currency)}</td>
                        <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                        <td className="px-4 py-3">
                          <Link to={`/quotations/${q.id}`}
                            className="text-green-600 hover:text-green-800 flex items-center gap-0.5">
                            <ExternalLink size={12} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-gray-400 text-right">{filteredQuotes.length} of {quotes.length} records</p>
            </div>
          )}

          {/* ══ CLIENT LEDGER ════════════════════════════════════════════════ */}
          {tab === 'ledger' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{agg.ledgerArr.length} clients · combined invoice &amp; job records</p>
                <span className="text-xs text-gray-400">Sorted by invoice value ↓</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Client','Email','Quotations','Jobs','Invoiced','Collected','Outstanding','Last Activity'].map((h) => (
                        <th key={h} className="text-left text-[10px] font-black text-gray-400 uppercase tracking-wide px-4 py-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {agg.ledgerArr.length === 0 ? (
                      <tr><td colSpan={8} className="text-center py-10 text-sm text-gray-400">No client data available</td></tr>
                    ) : agg.ledgerArr.map((c) => {
                      const outstanding = Math.max(0, c.invoiced - c.collected);
                      return (
                        <tr key={c.name} className="border-t border-gray-50 hover:bg-gray-50/60 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0 text-green-700 text-[10px] font-black">
                                {c.name.charAt(0).toUpperCase()}
                              </div>
                              <span className="font-bold text-gray-800 truncate max-w-[140px]">{c.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-500 truncate max-w-[140px]">{c.email || '—'}</td>
                          <td className="px-4 py-3 font-bold text-blue-600 text-center">{c.quotes}</td>
                          <td className="px-4 py-3 font-bold text-purple-600 text-center">{c.jobs}</td>
                          <td className="px-4 py-3 font-black text-gray-900">{fmtMoney(c.invoiced)}</td>
                          <td className="px-4 py-3 font-bold text-green-700">{fmtMoney(c.collected)}</td>
                          <td className="px-4 py-3">
                            <span className={`font-black ${outstanding > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                              {outstanding > 0 ? fmtMoney(outstanding) : '✓ Settled'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-400">{c.lastActivity ? formatDate(c.lastActivity) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ══ JOB BILLING ══════════════════════════════════════════════════ */}
          {tab === 'billing' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input value={jSearch} onChange={(e) => setJSearch(e.target.value)}
                    placeholder="Search client or job #…" className="w-full bg-white border border-gray-200 rounded-xl pl-8 pr-3 py-2.5 text-sm outline-none focus:border-green-400 transition-all" />
                </div>
                <p className="text-xs text-gray-400">{filteredJobs.length} jobs</p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      {['Job #','Client','Date','Currency','Full Amt','Charged','Deposited','Balance','Terms','Status',''].map((h) => (
                        <th key={h} className="text-left text-[10px] font-black text-gray-400 uppercase tracking-wide px-4 py-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredJobs.length === 0 ? (
                      <tr><td colSpan={11} className="text-center py-10 text-sm text-gray-400">No job billing records</td></tr>
                    ) : filteredJobs.map((j) => {
                      const balance = Math.max(0, Number(j.full_amount||0) - Number(j.amount_charged||0) - Number(j.amount_deposited||0));
                      return (
                        <tr key={j.id} className="border-t border-gray-50 hover:bg-gray-50/60 transition-colors">
                          <td className="px-4 py-3 font-bold text-gray-700">{j.job_number || `J-${j.id}`}</td>
                          <td className="px-4 py-3 font-semibold text-gray-800 truncate max-w-[120px]">{j.customer_name}</td>
                          <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{j.booking_date ? formatDate(j.booking_date) : '—'}</td>
                          <td className="px-4 py-3 text-gray-600">{j.currency || 'USD'}</td>
                          <td className="px-4 py-3 text-gray-700">{j.full_amount ? fmtMoney(j.full_amount, j.currency) : '—'}</td>
                          <td className="px-4 py-3 font-bold text-gray-900">{j.amount_charged ? fmtMoney(j.amount_charged, j.currency) : '—'}</td>
                          <td className="px-4 py-3 text-green-700 font-bold">{j.amount_deposited ? fmtMoney(j.amount_deposited, j.currency) : '—'}</td>
                          <td className="px-4 py-3">
                            <span className={`font-black text-xs ${balance > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                              {balance > 0 ? fmtMoney(balance, j.currency) : '✓'}
                            </span>
                          </td>
                          <td className="px-4 py-3 capitalize text-gray-500">{(j.payment_terms_type||'none').replace('_',' ')}</td>
                          <td className="px-4 py-3"><StatusBadge status={j.status} map={J_STATUS} /></td>
                          <td className="px-4 py-3">
                            <Link to={`/jobs/${j.id}`} className="text-green-600 hover:text-green-800"><ExternalLink size={12} /></Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Summary row */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Total Charged',   val: fmtMoney(jobs.reduce((s,j)=>s+Number(j.amount_charged||0),0)),   color: 'text-gray-900' },
                  { label: 'Total Deposited', val: fmtMoney(jobs.reduce((s,j)=>s+Number(j.amount_deposited||0),0)), color: 'text-green-700' },
                  { label: 'Total Balance',   val: fmtMoney(jobs.reduce((s,j)=>s+Math.max(0,Number(j.full_amount||0)-Number(j.amount_charged||0)-Number(j.amount_deposited||0)),0)), color: 'text-amber-600' },
                ].map((c) => (
                  <div key={c.label} className="bg-gray-50 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">{c.label}</p>
                    <p className={`text-lg font-black mt-1 ${c.color}`}>{c.val}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══ SAGE PASTEL & FISCAL ═════════════════════════════════════════ */}
          {tab === 'sage' && (
            <div className="space-y-6">

              {/* Info banner */}
              <div className="flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-xl p-4">
                <Info size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-blue-700">
                  <p className="font-bold mb-1">Sage Pastel Partner · Zimbabwe ZIMRA Fiscal Integration</p>
                  <p>FSS issues <strong>VAT Tax Invoices</strong> compliant with ZIMRA requirements. Accepted quotations are your fiscal invoice source. Use the export below to import journals directly into Sage Pastel Partner. Ensure your Sage company VAT registration number is configured below.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                {/* Sage Pastel configuration */}
                <div className="space-y-4">
                  <p className="text-xs font-black text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                    <Settings size={11} /> Sage Pastel Configuration
                  </p>
                  <div className="space-y-3">
                    {[
                      { key: 'company_name',    label: 'Company / Entity Name',         placeholder: 'Fiscal Support Services (Pvt) Ltd' },
                      { key: 'vat_number',      label: 'ZIMRA VAT Registration Number', placeholder: 'e.g. 2007489E' },
                      { key: 'bp_number',       label: 'Business Partner (BP) Number',  placeholder: 'e.g. 1003456789' },
                      { key: 'pastel_path',     label: 'Sage Pastel Company Path',      placeholder: 'C:\\PASTEL14\\Company\\FSS' },
                      { key: 'debit_account',   label: 'Debtors Control Account',       placeholder: '1200/000' },
                      { key: 'revenue_account', label: 'Revenue / Income Account',      placeholder: '4000/000' },
                      { key: 'vat_account',     label: 'Output VAT Account',            placeholder: '2200/000' },
                    ].map((f) => (
                      <div key={f.key}>
                        <label className={lc}>{f.label}</label>
                        <div className="relative">
                          <input value={sageConfig[f.key] || ''} onChange={(e) => setSageConfig((p) => ({ ...p, [f.key]: e.target.value }))}
                            placeholder={f.placeholder} className={ic} />
                          {sageConfig[f.key] && (
                            <button onClick={() => copyText(sageConfig[f.key], f.key)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-green-600 transition-colors">
                              {copied === f.key ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    <button onClick={() => saveSageConfig(sageConfig)}
                      className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm">
                      <CheckCircle size={14} /> Save Configuration
                    </button>
                  </div>
                </div>

                {/* Fiscal Tax Invoice Register + Export */}
                <div className="space-y-4">
                  <p className="text-xs font-black text-gray-500 uppercase tracking-wide flex items-center gap-1.5">
                    <Receipt size={11} /> Fiscal Tax Invoice Register
                  </p>

                  {/* VAT summary */}
                  <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                    {[
                      { label: 'Invoices with VAT (15%)',   count: quotes.filter((q)=>q.vat_rate===15&&['sent','accepted'].includes(q.status)).length,   amt: quotes.filter((q)=>q.vat_rate===15&&['sent','accepted'].includes(q.status)).reduce((s,q)=>s+Number(q.vat_amount||0),0) },
                      { label: 'Invoices with VAT (15.5%)', count: quotes.filter((q)=>q.vat_rate===15.5&&['sent','accepted'].includes(q.status)).length, amt: quotes.filter((q)=>q.vat_rate===15.5&&['sent','accepted'].includes(q.status)).reduce((s,q)=>s+Number(q.vat_amount||0),0) },
                      { label: 'Zero-rated / Exempt',       count: quotes.filter((q)=>!q.vat_rate&&['sent','accepted'].includes(q.status)).length,        amt: 0 },
                    ].map((r) => (
                      <div key={r.label} className="flex items-center justify-between text-xs">
                        <span className="text-gray-600 font-medium">{r.label}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-gray-400">{r.count} invoices</span>
                          <span className="font-black text-gray-800 w-24 text-right">{fmtMoney(r.amt)}</span>
                        </div>
                      </div>
                    ))}
                    <div className="border-t border-gray-200 pt-2 flex items-center justify-between text-xs font-black text-gray-900">
                      <span>Total Output VAT</span>
                      <span className="text-green-700">{fmtMoney(agg.vatTotal)}</span>
                    </div>
                  </div>

                  {/* ZIMRA compliance checklist */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">ZIMRA Compliance Checklist</p>
                    {[
                      { ok: !!sageConfig.vat_number,  text: 'VAT Registration Number configured' },
                      { ok: !!sageConfig.company_name, text: 'Company name set' },
                      { ok: quotes.filter((q)=>['sent','accepted'].includes(q.status)).every((q)=>q.reference_number), text: 'All invoices have reference numbers' },
                      { ok: agg.vatTotal > 0,          text: 'VAT applied to taxable invoices' },
                      { ok: !!sageConfig.bp_number,    text: 'ZIMRA BP Number configured' },
                    ].map((c, i) => (
                      <div key={i} className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${c.ok ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                        {c.ok ? <CheckCircle size={12} /> : <AlertTriangle size={12} />}
                        {c.text}
                      </div>
                    ))}
                  </div>

                  {/* Export buttons */}
                  <div className="space-y-2 pt-2">
                    <button onClick={exportSageCSV}
                      className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm">
                      <Download size={14} /> Export Sage Pastel Journal CSV
                    </button>
                    <button onClick={exportInvoicesCSV}
                      className="w-full flex items-center justify-center gap-2 border border-gray-200 text-gray-600 hover:bg-gray-50 font-semibold py-2.5 rounded-xl text-sm transition-all">
                      <FileText size={14} /> Export Full Invoice Register (CSV)
                    </button>
                    <p className="text-[10px] text-gray-400 text-center">Import the Sage Pastel CSV via <strong>Pastel → Journals → Import</strong></p>
                  </div>
                </div>
              </div>

              {/* Fiscal invoice table */}
              <div>
                <p className="text-xs font-black text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <BookOpen size={11} /> Active Fiscal Tax Invoices
                </p>
                <div className="overflow-x-auto rounded-xl border border-gray-100">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        {['Reference','Client','Date','Net Amount','VAT Rate','VAT Amount','Gross Total','ZIMRA Status'].map((h)=>(
                          <th key={h} className="text-left text-[10px] font-black text-gray-400 uppercase tracking-wide px-4 py-3">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {quotes.filter((q)=>['sent','accepted'].includes(q.status)).length === 0 ? (
                        <tr><td colSpan={8} className="text-center py-8 text-sm text-gray-400">No active fiscal invoices</td></tr>
                      ) : quotes.filter((q)=>['sent','accepted'].includes(q.status)).map((q)=>(
                        <tr key={q.id} className="border-t border-gray-50 hover:bg-gray-50/60 transition-colors">
                          <td className="px-4 py-3 font-bold text-gray-800">{q.reference_number||`Q-${q.id}`}</td>
                          <td className="px-4 py-3 font-semibold text-gray-700 truncate max-w-[130px]">{q.client_name}</td>
                          <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{formatDate(q.created_at)}</td>
                          <td className="px-4 py-3 text-gray-700">{fmtMoney(q.subtotal, q.currency)}</td>
                          <td className="px-4 py-3 text-gray-500">{q.vat_rate>0 ? `${q.vat_rate}%` : 'Exempt'}</td>
                          <td className="px-4 py-3 font-bold text-amber-700">{q.vat_amount>0 ? fmtMoney(q.vat_amount, q.currency) : '—'}</td>
                          <td className="px-4 py-3 font-black text-gray-900">{fmtMoney(q.total_amount, q.currency)}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${q.status==='accepted'?'bg-green-50 text-green-700':'bg-blue-50 text-blue-700'}`}>
                              <Shield size={8} /> {q.status==='accepted'?'Tax Invoice':'Proforma'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
