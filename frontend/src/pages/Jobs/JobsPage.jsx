import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { callLogService, userService, dashboardService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  Plus, Search, Briefcase, RefreshCw, Zap, DollarSign, Eye, Edit2,
  MessageSquare, Download, X, Calendar, Clock, CheckCircle, Activity,
  User, Filter, TrendingUp, AlertCircle,
} from 'lucide-react';
import { formatDate, formatRelativeTime } from '../../utils/formatters';

const STATUS_CFG = {
  pending:     { cls: 'bg-amber-100 text-amber-700 border-amber-200',    dot: 'bg-amber-500'  },
  assigned:    { cls: 'bg-violet-100 text-violet-700 border-violet-200', dot: 'bg-violet-500' },
  in_progress: { cls: 'bg-blue-100 text-blue-700 border-blue-200',       dot: 'bg-blue-500'   },
  complete:    { cls: 'bg-green-100 text-green-700 border-green-200',    dot: 'bg-green-500'  },
  cancelled:   { cls: 'bg-gray-100 text-gray-500 border-gray-200',       dot: 'bg-gray-400'   },
};
const StatusPill = ({ s }) => {
  const c = STATUS_CFG[s] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize border ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{s?.replace(/_/g,' ')}
    </span>
  );
};
const TypeBadge = ({ type }) => (
  type === 'emergency'
    ? <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-600"><Zap size={8} />Emergency</span>
    : <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-50 border border-gray-200 text-gray-600">⚙ Normal</span>
);
const StatCard = ({ icon: Icon, value, label, sub, color = 'green' }) => {
  const C = {
    green: { bg:'bg-green-50 border-green-100',  ico:'bg-green-600 text-white'     },
    amber: { bg:'bg-amber-50 border-amber-100',  ico:'bg-amber-500 text-white'     },
    blue:  { bg:'bg-blue-50 border-blue-100',    ico:'bg-blue-100 text-blue-600'   },
    gray:  { bg:'bg-gray-50 border-gray-200',    ico:'bg-gray-200 text-gray-500'   },
  }[color] || { bg:'bg-green-50 border-green-100', ico:'bg-green-600 text-white' };
  return (
    <div className={`rounded-2xl p-5 border ${C.bg} flex items-start gap-3`}>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${C.ico}`}><Icon size={18} /></div>
      <div>
        <p className="text-2xl font-black text-gray-900 leading-tight">{value ?? '—'}</p>
        {sub && <p className="text-xs text-gray-500 font-medium leading-tight">{sub}</p>}
        <p className="text-xs text-gray-400 mt-0.5">{label}</p>
      </div>
    </div>
  );
};
const isOverdue = (job) => {
  if (!job.booking_date || ['complete','cancelled'].includes(job.status)) return false;
  return new Date(job.booking_date) < new Date(new Date().setHours(0,0,0,0));
};
const ratePerHour = (job) => {
  if (!job.amount_charged || !job.billed_hours || Number(job.billed_hours) === 0) return null;
  return (Number(job.amount_charged) / Number(job.billed_hours)).toFixed(2);
};

const PAGE_SIZE = 15;

/* ── Avatar chip for engineer column ── */
const TechAvatar = ({ name }) => {
  const initials = (name || '?').split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
  const COLORS = ['bg-green-500','bg-blue-500','bg-violet-500','bg-amber-500','bg-teal-500','bg-rose-500'];
  const idx = (name?.charCodeAt(0) || 0) % COLORS.length;
  return (
    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-black flex-shrink-0 ${COLORS[idx]}`}>
      {initials}
    </div>
  );
};

export const JobsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTechnician = user?.role === 'technician';
  const [searchParams] = useSearchParams();
  const [jobs,           setJobs]          = useState([]);
  const [loading,        setLoading]       = useState(true);
  const [totalCount,     setTotalCount]    = useState(0);
  const [page,           setPage]          = useState(1);
  const [search,         setSearch]        = useState('');
  const [statusFilter,   setStatusFilter]  = useState('');
  const [typeFilter,     setTypeFilter]    = useState(searchParams.get('type') || '');
  const [engineerFilter, setEngineerFilter]= useState('');
  const [dateFrom,       setDateFrom]      = useState('');
  const [dateTo,         setDateTo]        = useState('');
  const [technicians,    setTechnicians]   = useState([]);
  const [stats,          setStats]         = useState(null);
  const [updatedAt,      setUpdatedAt]     = useState('');
  const [exporting,      setExporting]     = useState(false);

  const viewParam = searchParams.get('view') || '';

  const VIEW_META = {
    my:          { title: 'My Job Cards',    section: 'My Assigned Jobs',       badge: 'assigned jobs',  icon: User,        iconCls: 'bg-orange-100 text-orange-500' },
    in_progress: { title: 'In Progress',     section: 'Active Jobs',            badge: 'active jobs',    icon: Activity,    iconCls: 'bg-blue-50 text-blue-500'   },
    complete:    { title: 'Completed Jobs',  section: 'Completed Jobs History', badge: 'completed jobs', icon: CheckCircle, iconCls: 'bg-green-50 text-green-600' },
    pending:     { title: 'Pending Jobs',    section: 'Pending Jobs',           badge: 'pending jobs',   icon: Clock,       iconCls: 'bg-amber-50 text-amber-500' },
    unassigned:  { title: 'Unassigned Jobs', section: 'Unassigned Jobs',        badge: 'jobs',           icon: AlertCircle, iconCls: 'bg-gray-100 text-gray-500'  },
    '':          { title: 'Jobs / Call Logs',section: 'All Jobs',               badge: 'total jobs',     icon: Briefcase,   iconCls: 'bg-green-50 text-green-600' },
  };
  const meta = VIEW_META[viewParam] || VIEW_META[''];
  const isComplete = viewParam === 'complete';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PAGE_SIZE, ordering: '-created_at' };
      if (search)         params.search    = search;
      if (typeFilter)     params.job_type  = typeFilter;
      if (engineerFilter) params.assigned_technician = engineerFilter;
      if (dateFrom)       params.booking_date_from   = dateFrom;
      if (dateTo)         params.booking_date_to     = dateTo;
      let data;
      if (viewParam === 'my') {
        if (statusFilter) params.status = statusFilter;
        data = await callLogService.getMyJobs(params);
      } else if (viewParam === 'in_progress') {
        data = await callLogService.getByStatus({ ...params, status: 'in_progress' });
      } else if (viewParam === 'complete') {
        data = await callLogService.getByStatus({ ...params, status: 'complete' });
      } else if (viewParam === 'pending') {
        data = await callLogService.getByStatus({ ...params, status: 'pending' });
      } else if (viewParam === 'unassigned') {
        data = await callLogService.getByStatus({ ...params, assigned: 'none' });
      } else {
        if (statusFilter) params.status = statusFilter;
        data = await callLogService.getAll(params);
      }
      setJobs(data.results || data || []);
      setTotalCount(data.count || (data.results || data || []).length);
      setUpdatedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch { toast.error('Failed to load jobs'); }
    finally { setLoading(false); }
  }, [page, search, statusFilter, typeFilter, engineerFilter, dateFrom, dateTo, viewParam]);

  /* ── stats fetch ── */
  useEffect(() => {
    if (viewParam === 'my') {
      Promise.all([
        callLogService.getMyJobs({ page_size: 1, status: 'pending'     }).catch(() => ({ count: 0 })),
        callLogService.getMyJobs({ page_size: 1, status: 'in_progress' }).catch(() => ({ count: 0 })),
        callLogService.getMyJobs({ page_size: 1, status: 'complete'    }).catch(() => ({ count: 0 })),
      ]).then(([p, ip, c]) => setStats({ pending: p.count||0, in_progress: ip.count||0, complete: c.count||0 }));
    } else if (isComplete) {
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      Promise.all([
        dashboardService.getStats().catch(() => ({})),
        callLogService.getByStatus({ status: 'complete', page_size: 1, booking_date_from: monthStart }).catch(() => ({ count: 0 })),
      ]).then(([ds, tm]) => {
        const js = ds.jobs || ds.job_stats || {};
        setStats({ total: js.complete||0, this_month: tm.count||0, revenue: js.total_revenue||0, avg_dur: js.avg_duration||0 });
      });
    }
  }, [viewParam]);

  /* ── technicians for completed engineer filter ── */
  useEffect(() => {
    if (isComplete) userService.getTechnicians().then(d => setTechnicians(d?.results || d || [])).catch(() => {});
  }, [isComplete]);

  useEffect(() => { load(); }, [load]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await callLogService.exportCompleted({});
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a'); a.href = url;
      a.download = `completed-jobs-${new Date().toISOString().split('T')[0]}.csv`;
      a.click(); window.URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch { toast.error('Export failed'); }
    finally { setExporting(false); }
  };

  const clearFilters = () => { setSearch(''); setStatusFilter(''); setTypeFilter(''); setEngineerFilter(''); setDateFrom(''); setDateTo(''); setPage(1); };
  const hasFilters   = search || statusFilter || typeFilter || engineerFilter || dateFrom || dateTo;
  const sel = "bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";
  const from = (page-1)*PAGE_SIZE+1;
  const to   = Math.min(page*PAGE_SIZE, totalCount);

  const handleNewJob = () => {
    if (isTechnician) {
      toast.error('Technicians cannot create new jobs.');
      return;
    }
    navigate('/jobs/new');
  };

  return (
    <div className="space-y-5 animate-fade-in">

      {/* ── Header ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${meta.iconCls}`}>
              <meta.icon size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-black text-gray-900">{meta.title}</h1>
                <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-full bg-green-100 text-green-700 border border-green-200">
                  {totalCount.toLocaleString()} {meta.badge}
                </span>
                {updatedAt && <span className="text-xs text-gray-400">Updated: {updatedAt}</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={load}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-100 text-sm font-medium transition-all">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            {isTechnician ? (
              <button onClick={handleNewJob}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                <Plus size={14} /> New Job
              </button>
            ) : (
              <Link to="/jobs/new"
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                <Plus size={14} /> New Job
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ── Stats: My Jobs ── */}
      {viewParam === 'my' && stats && (
        <div className="grid grid-cols-3 gap-4">
          <StatCard icon={Clock}       value={stats.pending}     label="Pending"     color="amber" />
          <StatCard icon={Activity}    value={stats.in_progress} label="In Progress" color="gray"  />
          <StatCard icon={CheckCircle} value={stats.complete}    label="Completed"   color="green" />
        </div>
      )}

      {/* ── Stats: Completed ── */}
      {isComplete && stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={CheckCircle} value={stats.total?.toLocaleString()}       label="Total Completed" color="green" />
          <StatCard icon={Calendar}    value={stats.this_month?.toLocaleString()}   label="This Month"      color="blue"  />
          <StatCard icon={DollarSign}
            value={`USD ${Number(stats.revenue||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`}
            label="Total Revenue" color="amber" />
          <StatCard icon={Clock}       value={`${stats.avg_dur ? Number(stats.avg_dur).toFixed(1) : '—'}h`} label="Avg Duration" color="green" />
        </div>
      )}

      {/* ── Filters ── */}
      <div className="flex flex-wrap gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search jobs..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-gray-200 rounded-xl hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all" />
        </div>

        {/* All Status — shown for my/all/none views */}
        {!isComplete && viewParam !== 'in_progress' && viewParam !== 'pending' && (
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className={sel}>
            <option value="">All Status</option>
            {[['pending','Pending'],['assigned','Assigned'],['in_progress','In Progress'],['complete','Complete'],['cancelled','Cancelled']].map(([v,l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        )}

        {/* All Types — always */}
        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }} className={sel}>
          <option value="">All Types</option>
          <option value="normal">Normal</option>
          <option value="emergency">Emergency</option>
        </select>

        {/* All Engineers — completed only */}
        {isComplete && (
          <select value={engineerFilter} onChange={e => { setEngineerFilter(e.target.value); setPage(1); }} className={sel}>
            <option value="">All Engineers</option>
            {technicians.map(t => (
              <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>
            ))}
          </select>
        )}

        {/* Date range — completed only */}
        {isComplete && (
          <>
            <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} className={sel} placeholder="dd/mm/yyyy" />
            <input type="date" value={dateTo}   onChange={e => { setDateTo(e.target.value);   setPage(1); }} className={sel} placeholder="dd/mm/yyyy" />
          </>
        )}

        {/* All Dates shortcut — my jobs */}
        {viewParam === 'my' && (
          <select className={sel} defaultValue="">
            <option value="">All Dates</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
          </select>
        )}

        {/* Filter + Clear */}
        <button onClick={load}
          className="flex items-center gap-1.5 px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-xl text-sm font-semibold transition-all">
          <Filter size={13} /> Filter
        </button>
        {hasFilters && (
          <button onClick={clearFilters}
            className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-100 transition-all">
            <X size={14} />
          </button>
        )}
      </div>

      {/* ── Table ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Table top bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <span className="flex flex-col gap-[3px]">
                <span className="w-4 h-[2px] bg-gray-600 rounded" /><span className="w-3 h-[2px] bg-gray-600 rounded" /><span className="w-2 h-[2px] bg-gray-600 rounded" />
              </span>
              {meta.section}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Showing {totalCount === 0 ? 0 : from} to {to} of {totalCount.toLocaleString()} jobs
            </p>
          </div>
          {isComplete && (
            <button onClick={handleExport} disabled={exporting}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-all disabled:opacity-50">
              {exporting
                ? <><div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin" /> Exporting…</>
                : <><Download size={13} /> Export</>}
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
            <span className="text-sm text-gray-400">Loading jobs…</span>
          </div>
        ) : jobs.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
              <Briefcase size={24} className="text-gray-300" />
            </div>
            <p className="font-semibold text-gray-500">No jobs found</p>
            <p className="text-xs text-gray-400">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  {['Job ID','Company','Description','Type', isComplete ? 'Engineer' : 'Status', isComplete ? 'Completed' : 'Date Booked','Duration','Amount','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const overdue  = isOverdue(job);
                  const rate     = ratePerHour(job);
                  const techName = job.assigned_technician_name || '';
                  return (
                    <tr key={job.id} className="border-b border-gray-100 hover:bg-gray-50/70 transition-colors group">

                      {/* JOB ID */}
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center justify-center font-mono text-xs font-black text-gray-700 bg-gray-100 border border-gray-200 rounded-lg px-2 py-0.5">
                          #{job.job_number || job.id}
                        </span>
                        {job.job_type === 'emergency' && <Zap size={10} className="text-red-500 ml-1 inline" />}
                      </td>

                      {/* COMPANY */}
                      <td className="px-4 py-3.5 max-w-[160px]">
                        <p className="font-bold text-gray-900 truncate text-sm">{job.customer_name}</p>
                        <p className="text-xs text-gray-400 truncate">{job.customer_company || job.customer_email || ''}</p>
                      </td>

                      {/* DESCRIPTION */}
                      <td className="px-4 py-3.5 max-w-[180px]">
                        <p className="text-xs text-gray-600 truncate">{job.fault_description || job.fault_type?.replace(/_/g,' ') || '—'}</p>
                      </td>

                      {/* TYPE */}
                      <td className="px-4 py-3.5"><TypeBadge type={job.job_type} /></td>

                      {/* STATUS or ENGINEER */}
                      {isComplete ? (
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <TechAvatar name={techName} />
                            <span className="text-xs font-medium text-gray-700 truncate max-w-[90px]">{techName || 'Unassigned'}</span>
                          </div>
                        </td>
                      ) : (
                        <td className="px-4 py-3.5"><StatusPill s={job.status} /></td>
                      )}

                      {/* DATE BOOKED or COMPLETED */}
                      {isComplete ? (
                        <td className="px-4 py-3.5">
                          {job.completed_at
                            ? <>
                                <p className="text-xs font-bold text-gray-800">
                                  {new Date(job.completed_at).toLocaleDateString('en-US', {month:'short',day:'2-digit',year:'numeric'})}
                                </p>
                                <p className="text-[10px] text-gray-400 mt-0.5">
                                  {new Date(job.completed_at).toISOString().slice(0,16).replace('T',' ')}
                                </p>
                              </>
                            : <span className="text-xs text-gray-400">{job.booking_date || '—'}</span>
                          }
                        </td>
                      ) : (
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-bold text-gray-800">{job.booking_date || '—'}</p>
                          {job.booking_time && <p className="text-[10px] text-gray-400">{job.booking_time.slice(0,5)}</p>}
                          {overdue && (
                            <span className="inline-flex text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 rounded px-1.5 py-0.5 mt-1">Overdue</span>
                          )}
                          {job.status === 'complete' && job.completed_at && (
                            <p className="text-[10px] text-green-600 font-semibold mt-0.5">
                              Resolved: {new Date(job.completed_at).toLocaleDateString('en-US',{month:'short',day:'2-digit'})}
                            </p>
                          )}
                        </td>
                      )}

                      {/* DURATION */}
                      <td className="px-4 py-3.5">
                        {job.billed_hours > 0
                          ? <span className="text-xs font-bold text-gray-700">{job.billed_hours}h</span>
                          : <span className="text-xs text-gray-300">—</span>}
                      </td>

                      {/* AMOUNT */}
                      <td className="px-4 py-3.5">
                        {Number(job.amount_charged) > 0 ? (
                          <>
                            <p className="text-sm font-black text-gray-900">${Number(job.amount_charged).toFixed(2)}</p>
                            {rate && <p className="text-[10px] text-gray-400">${rate}/hr</p>}
                          </>
                        ) : <span className="text-xs text-gray-300">—</span>}
                      </td>

                      {/* ACTIONS */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <Link to={`/jobs/${job.id}`}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-green-700 hover:bg-green-50 transition-all border border-gray-200 hover:border-green-200">
                            <Eye size={13} />
                          </Link>
                          {isComplete ? (
                            <Link to={`/jobs/${job.id}`}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all border border-gray-200 hover:border-blue-200">
                              <MessageSquare size={13} />
                            </Link>
                          ) : (
                            <Link to={`/jobs/${job.id}`}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-violet-600 hover:bg-violet-50 transition-all border border-gray-200 hover:border-violet-200">
                              <Edit2 size={13} />
                            </Link>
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

        {/* Pagination */}
        {totalCount > PAGE_SIZE && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 bg-gray-50/60">
            <span className="text-xs text-gray-400 font-medium">{from}–{to} of {totalCount.toLocaleString()}</span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-all">
                ← Previous
              </button>
              <button disabled={page * PAGE_SIZE >= totalCount} onClick={() => setPage(p => p + 1)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-all">
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
