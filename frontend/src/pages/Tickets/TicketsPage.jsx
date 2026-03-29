import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ticketService, userService, tagService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  Plus, Search, AlertTriangle, RefreshCw, LayoutList, LayoutDashboard,
  CheckSquare, Square, ChevronDown, X, UserCheck, Tag, CheckCircle,
  Loader, GripVertical, Filter, Building2, Eye, Clock, CircleDot,
  UserX, User, AlignLeft
} from 'lucide-react';
import { formatRelativeTime } from '../../utils/formatters';

const PRIORITY_CFG = {
  low:    { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',   icon: '▸' },
  medium: { cls: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',   icon: '▲' },
  high:   { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70',icon: '▲' },
  urgent: { cls: 'bg-red-100/90 text-red-700 border border-red-200/70',         icon: '⚡' },
};
const STATUS_CFG = {
  pending:     { cls: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',    dot: 'bg-amber-500' },
  open:        { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',       dot: 'bg-blue-500' },
  solved:      { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',    dot: 'bg-green-500' },
  reopened:    { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70', dot: 'bg-orange-500' },
  closed:      { cls: 'bg-gray-100/90 text-gray-500 border border-gray-200/70',       dot: 'bg-gray-400' },
  unassigned:  { cls: 'bg-slate-100/90 text-slate-600 border border-slate-200/70',    dot: 'bg-slate-400' },
};
const KANBAN_COLS = [
  { key: 'pending',  label: 'Pending',  accent: '#f59e0b', bg: 'from-amber-50/80 to-amber-50/40' },
  { key: 'open',     label: 'Open',     accent: '#3b82f6', bg: 'from-blue-50/80 to-blue-50/40' },
  { key: 'reopened', label: 'Reopened', accent: '#f97316', bg: 'from-orange-50/80 to-orange-50/40' },
  { key: 'solved',   label: 'Solved',   accent: '#22c55e', bg: 'from-green-50/80 to-green-50/40' },
];

const StatusPill = ({ status }) => {
  const c = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{status?.replace(/_/g,' ')}
    </span>
  );
};
const PriorityPill = ({ priority }) => {
  const c = PRIORITY_CFG[priority] || PRIORITY_CFG.low;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${c.cls}`}>
      {c.icon} {priority}
    </span>
  );
};
const PAGE_SIZE = 25;

// ── Kanban Card ───────────────────────────────────────────────────────────────
const KanbanCard = ({ ticket, onDragStart }) => (
  <div
    draggable
    onDragStart={(e) => onDragStart(e, ticket)}
    className="group relative bg-white/90 backdrop-blur-sm rounded-xl border border-white/80 shadow-[0_2px_12px_rgba(0,0,0,0.07)] p-3.5 cursor-grab active:cursor-grabbing hover:shadow-[0_6px_24px_rgba(0,0,0,0.12)] hover:-translate-y-0.5 hover:border-green-200/60 transition-all duration-200"
  >
    <div className="flex items-start justify-between gap-2 mb-2.5">
      <Link to={`/tickets/${ticket.id}`}
        className="text-[11px] font-mono font-black text-green-600 hover:text-green-800 transition-colors">
        #{ticket.ticket_number || ticket.id}
      </Link>
      <PriorityPill priority={ticket.priority} />
    </div>
    <Link to={`/tickets/${ticket.id}`}>
      <p className="text-sm font-semibold text-gray-800 group-hover:text-green-700 line-clamp-2 leading-snug transition-colors">
        {ticket.subject || '(no subject)'}
      </p>
      <p className="text-xs text-gray-400 mt-1 truncate">{ticket.company_name}</p>
    </Link>
    {ticket.tags?.length > 0 && (
      <div className="flex flex-wrap gap-1 mt-2.5">
        {ticket.tags.slice(0, 3).map((t) => (
          <span key={t.id} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
            style={{ backgroundColor: t.color + '22', color: t.color, border: `1px solid ${t.color}44` }}>
            {t.name}
          </span>
        ))}
      </div>
    )}
    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-gray-100/80">
      <span className="text-[10px] text-gray-400">{formatRelativeTime(ticket.created_at)}</span>
      {ticket.assigned_to_name ? (
        <span className="text-[10px] font-semibold text-gray-600 bg-gray-100/80 px-2 py-0.5 rounded-full truncate max-w-[90px]">
          {ticket.assigned_to_name}
        </span>
      ) : (
        <span className="text-[10px] text-orange-500 font-semibold">Unassigned</span>
      )}
    </div>
  </div>
);

// ── Kanban Column ─────────────────────────────────────────────────────────────
const KanbanColumn = ({ col, tickets, onDragStart, onDrop, onDragOver }) => (
  <div
    className={`flex flex-col min-w-[256px] flex-1 rounded-2xl bg-gradient-to-b ${col.bg} backdrop-blur-sm border border-white/60 shadow-[0_2px_16px_rgba(0,0,0,0.06)]`}
    style={{ borderTop: `3px solid ${col.accent}` }}
    onDragOver={onDragOver}
    onDrop={(e) => onDrop(e, col.key)}
  >
    <div className="px-4 py-3.5 flex items-center justify-between border-b border-white/60">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full" style={{ background: col.accent }} />
        <span className="text-sm font-bold text-gray-700">{col.label}</span>
      </div>
      <span className="text-xs font-black px-2 py-0.5 rounded-full bg-white/80 border border-white/90 text-gray-600 shadow-sm">
        {tickets.length}
      </span>
    </div>
    <div className="flex-1 px-3 pb-3 pt-2 space-y-2 overflow-y-auto max-h-[calc(100vh-280px)]">
      {tickets.length === 0 ? (
        <div className="py-10 text-center">
          <div className="w-8 h-8 rounded-xl border-2 border-dashed mx-auto mb-2" style={{ borderColor: col.accent + '60' }} />
          <p className="text-xs text-gray-400">Drop tickets here</p>
        </div>
      ) : (
        tickets.map((t) => <KanbanCard key={t.id} ticket={t} onDragStart={onDragStart} />)
      )}
    </div>
  </div>
);

// ── Main Page ─────────────────────────────────────────────────────────────────
export const TicketsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTechnician = user?.role === 'technician';
  const [searchParams] = useSearchParams();
  const [view, setView] = useState('list'); // 'list' | 'kanban'

  // List state
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const viewParam = searchParams.get('view') || '';

  const handleNewTicket = () => {
    if (isTechnician) {
      toast.error('Technicians cannot create new tickets.');
      return;
    }
    navigate('/tickets/new');
  };

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || '');
  const [ordering, setOrdering] = useState('-created_at');
  const [tagFilter, setTagFilter] = useState('');
  const [allTags, setAllTags] = useState([]);
  const [technicianFilter, setTechnicianFilter] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  // Bulk selection
  const [selected, setSelected] = useState(new Set());
  const [bulkAction, setBulkAction] = useState('');
  const [bulkValue, setBulkValue] = useState('');
  const [technicians, setTechnicians] = useState([]);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  // Kanban state
  const [kanban, setKanban] = useState({ pending: [], open: [], reopened: [], solved: [] });
  const [kanbanLoading, setKanbanLoading] = useState(false);
  const dragTicket = useRef(null);

  const isStaff = ['admin', 'manager', 'technician'].includes(user?.role);

  // ── Load list tickets ──────────────────────────────────────────────────────
  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PAGE_SIZE, ordering };
      if (search) params.search = search;
      if (priorityFilter) params.priority = priorityFilter;
      if (tagFilter) params.tags = tagFilter;
      let data;
      if (viewParam === 'my') {
        if (technicianFilter) params.assigned_to = technicianFilter;
        data = await ticketService.getMyTickets(params);
      } else if (viewParam === 'unassigned') {
        params['assigned_to__isnull'] = 'true';
        if (statusFilter) params.status = statusFilter;
        data = await ticketService.getAll(params);
      } else if (['open', 'solved', 'pending'].includes(viewParam)) {
        if (technicianFilter) params.assigned_to = technicianFilter;
        data = await ticketService.getByStatus({ ...params, status: viewParam });
      } else {
        if (statusFilter) params.status = statusFilter;
        data = await ticketService.getAll(params);
      }
      setTickets(data.results || data || []);
      setTotalCount(data.count || (data.results || data || []).length);
      setLastUpdated(new Date());
    } catch {
      toast.error('Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, priorityFilter, ordering, tagFilter, viewParam, technicianFilter]);

  // ── Load kanban tickets ────────────────────────────────────────────────────
  const loadKanban = useCallback(async () => {
    setKanbanLoading(true);
    try {
      const data = await ticketService.getKanban();
      setKanban(data);
    } catch {
      toast.error('Failed to load kanban');
    } finally {
      setKanbanLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'list') loadList();
    else loadKanban();
  }, [view, loadList, loadKanban]);

  useEffect(() => {
    if (isStaff) {
      userService.getTechnicians().then((d) => setTechnicians(d?.results || d || [])).catch(() => {});
    }
    tagService.getAll().then((d) => setAllTags(d?.results || d || [])).catch(() => {});
  }, [isStaff]);

  // ── Bulk actions ───────────────────────────────────────────────────────────
  const allSelected = tickets.length > 0 && selected.size === tickets.length;
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(tickets.map((t) => t.id)));
  const toggleOne = (id) => setSelected((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const handleBulkSubmit = async () => {
    if (!bulkAction || selected.size === 0) return;
    if (bulkAction !== 'close' && !bulkValue) { toast.error('Please select a value'); return; }
    setBulkSubmitting(true);
    try {
      const ids = Array.from(selected);
      const action = bulkAction === 'close' ? 'close' : bulkAction;
      const value = bulkAction === 'close' ? null : bulkValue;
      const result = await ticketService.bulkAction(action, ids, value);
      toast.success(result.message || `${ids.length} ticket(s) updated`);
      setSelected(new Set());
      setBulkAction('');
      setBulkValue('');
      loadList();
    } catch {
      toast.error('Bulk action failed');
    } finally {
      setBulkSubmitting(false);
    }
  };

  // ── Kanban drag-and-drop ───────────────────────────────────────────────────
  const handleDragStart = (e, ticket) => { dragTicket.current = ticket; };
  const handleDragOver = (e) => e.preventDefault();
  const handleDrop = async (e, newStatus) => {
    e.preventDefault();
    const ticket = dragTicket.current;
    if (!ticket || ticket.status === newStatus) return;
    const oldStatus = ticket.status;
    setKanban((prev) => {
      const updated = { ...prev };
      updated[oldStatus] = prev[oldStatus].filter((t) => t.id !== ticket.id);
      updated[newStatus] = [{ ...ticket, status: newStatus }, ...prev[newStatus]];
      return updated;
    });
    try {
      await ticketService.update(ticket.id, { status: newStatus });
      toast.success(`Moved to ${newStatus}`);
    } catch {
      toast.error('Failed to update status');
      loadKanban();
    }
    dragTicket.current = null;
  };

  const statusCounts = tickets.reduce((acc, t) => { acc[t.status] = (acc[t.status] || 0) + 1; return acc; }, {});

  const VIEW_CONFIGS = {
    open:       { title: 'Open Tickets',       Icon: CircleDot,   iconBg: 'bg-blue-50',   iconColor: 'text-blue-600',   badgeCls: 'bg-green-100 text-green-700',  badgeLabel: (n) => `${n} ticket${n!==1?'s':''}`,  listTitle: 'Open Tickets List' },
    solved:     { title: 'Solved Tickets',     Icon: CheckCircle, iconBg: 'bg-green-50',  iconColor: 'text-green-600',  badgeCls: 'bg-green-100 text-green-700',  badgeLabel: (n) => `${n} solved`,                listTitle: 'Solved Tickets List' },
    pending:    { title: 'Pending Tickets',    Icon: Clock,       iconBg: 'bg-amber-50',  iconColor: 'text-amber-600',  badgeCls: 'bg-amber-100 text-amber-700',  badgeLabel: (n) => `${n} pending`,               listTitle: 'Pending Tickets List' },
    unassigned: { title: 'Unassigned Tickets', Icon: UserX,       iconBg: 'bg-gray-50',   iconColor: 'text-gray-500',   badgeCls: 'bg-gray-100 text-gray-600',    badgeLabel: (n) => `${n} unassigned`,            listTitle: 'Unassigned Tickets List' },
    my:         { title: 'My Tickets',         Icon: User,        iconBg: 'bg-green-50',  iconColor: 'text-green-600',  badgeCls: 'bg-green-100 text-green-700', badgeLabel: (n) => `${n} ticket${n!==1?'s':''}`, listTitle: 'My Tickets List' },
  };
  const vc = VIEW_CONFIGS[viewParam];
  const selectCls = 'bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all';
  const hasActiveFilters = priorityFilter || (viewParam === 'unassigned' ? statusFilter : technicianFilter) || search;

  return (
    <div className="space-y-5 animate-fade-in">

      {viewParam && vc ? (
        <>
          {/* ── View-specific header ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${vc.iconBg}`}>
                  <vc.Icon size={20} className={vc.iconColor} />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="text-xl font-black text-gray-900">{vc.title}</h1>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${vc.badgeCls}`}>
                      {vc.badgeLabel(totalCount)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {lastUpdated
                      ? `Updated: ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`
                      : 'Loading…'}
                  </p>
                </div>
              </div>
              <button onClick={loadList}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm flex-shrink-0">
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>
          </div>

          {/* ── Filter bar ── */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
              className={`${selectCls} min-w-[150px]`}>
              <option value="">All Priorities</option>
              {['low','medium','high','urgent'].map((p) => (
                <option key={p} value={p}>{p.charAt(0).toUpperCase()+p.slice(1)}</option>
              ))}
            </select>
            {viewParam === 'unassigned' ? (
              <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className={`${selectCls} min-w-[150px]`}>
                <option value="">All Statuses</option>
                {['pending','open','solved','reopened','closed'].map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>
                ))}
              </select>
            ) : (
              <select value={technicianFilter} onChange={(e) => { setTechnicianFilter(e.target.value); setPage(1); }}
                className={`${selectCls} min-w-[160px]`}>
                <option value="">All Technicians</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>{t.first_name} {t.last_name || t.username}</option>
                ))}
              </select>
            )}
            <div className="relative flex-1 min-w-[220px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search tickets..."
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all" />
            </div>
            <button onClick={loadList}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all shadow-sm ${
                hasActiveFilters ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-green-600 hover:bg-green-700 text-white'
              }`}>
              <Filter size={13} /> Filter
            </button>
            <button
              onClick={() => { setPriorityFilter(''); setStatusFilter(''); setTechnicianFilter(''); setSearch(''); setPage(1); }}
              className="p-2.5 border border-gray-200 rounded-xl text-gray-400 hover:text-red-500 hover:border-red-200 transition-all">
              <X size={14} />
            </button>
          </div>

          {/* ── Filtered table card ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
              <div>
                <div className="flex items-center gap-2">
                  <AlignLeft size={14} className="text-gray-400" />
                  <span className="text-sm font-bold text-gray-700">{vc.listTitle}</span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Showing {totalCount === 0 ? 0 : (page-1)*PAGE_SIZE+1} to {Math.min(page*PAGE_SIZE, totalCount)} of {totalCount} tickets
                </p>
              </div>
              {isTechnician ? (
                <button onClick={handleNewTicket}
                  className="flex items-center gap-2 px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-all shadow-sm">
                  <Plus size={13} /> New Ticket
                </button>
              ) : (
                <Link to="/tickets/new"
                  className="flex items-center gap-2 px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-all shadow-sm">
                  <Plus size={13} /> New Ticket
                </Link>
              )}
            </div>

            {loading ? (
              <div className="py-16 flex flex-col items-center gap-3 text-gray-400">
                <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
                <span className="text-sm">Loading tickets…</span>
              </div>
            ) : tickets.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
                  <AlertTriangle size={24} className="text-gray-300" />
                </div>
                <p className="font-semibold text-gray-500">No tickets found</p>
                <p className="text-sm text-gray-400">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50/80 border-b border-gray-100">
                      {['ID','Subject','Customer','Priority','Status',
                        ...(viewParam !== 'unassigned' ? ['Technician'] : []),
                        viewParam === 'unassigned' ? 'Created' : 'Updated',
                        'Actions'
                      ].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((ticket) => (
                      <tr key={ticket.id} className="border-b border-gray-50 hover:bg-gray-50/60 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Link to={`/tickets/${ticket.id}`}
                            className="inline-block font-mono text-[11px] font-black text-white bg-green-500 hover:bg-green-600 px-2 py-0.5 rounded-md transition-colors">
                            #{ticket.ticket_number || ticket.id}
                          </Link>
                        </td>
                        <td className="px-4 py-3 max-w-[220px]">
                          <Link to={`/tickets/${ticket.id}`}
                            className="font-semibold text-gray-900 hover:text-green-700 transition-colors truncate block text-sm">
                            {ticket.subject || '(no subject)'}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <Building2 size={12} className="text-gray-400 flex-shrink-0" />
                            <span className="text-sm text-gray-600 truncate max-w-[160px]">{ticket.company_name || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3"><PriorityPill priority={ticket.priority} /></td>
                        <td className="px-4 py-3"><StatusPill status={ticket.status} /></td>
                        {viewParam !== 'unassigned' && (
                          <td className="px-4 py-3">
                            {ticket.assigned_to_name ? (
                              <div className="flex items-center gap-1.5">
                                <User size={12} className="text-gray-400 flex-shrink-0" />
                                <span className="text-sm text-gray-700">{ticket.assigned_to_name}</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <UserX size={12} className="text-gray-300 flex-shrink-0" />
                                <span className="text-xs text-gray-400 italic">Unassigned</span>
                              </div>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            <Clock size={11} className="flex-shrink-0" />
                            {formatRelativeTime(viewParam === 'unassigned' ? ticket.created_at : (ticket.updated_at || ticket.created_at))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Link to={`/tickets/${ticket.id}`}
                            className="inline-flex w-8 h-8 items-center justify-center rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 transition-all">
                            <Eye size={14} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalCount > PAGE_SIZE && (
              <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100 bg-gray-50/60">
                <span className="text-xs text-gray-400 font-medium">
                  Showing {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE, totalCount)} of {totalCount}
                </span>
                <div className="flex gap-2">
                  <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
                    className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 hover:border-gray-300 transition-all">
                    ← Previous
                  </button>
                  <button disabled={page * PAGE_SIZE >= totalCount} onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 hover:border-gray-300 transition-all">
                    Next →
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* ── Default header ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h1 className="text-xl font-black text-gray-900">Support Tickets</h1>
                <p className="text-xs text-gray-400 mt-0.5 font-medium">{totalCount.toLocaleString()} total tickets</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex gap-0.5 bg-gray-100/80 rounded-xl p-1">
                  <button onClick={() => setView('list')}
                    className={`p-2 rounded-lg transition-all ${view === 'list' ? 'bg-green-50 text-green-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                    title="List view"><LayoutList size={15} /></button>
                  <button onClick={() => setView('kanban')}
                    className={`p-2 rounded-lg transition-all ${view === 'kanban' ? 'bg-green-50 text-green-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                    title="Kanban board"><LayoutDashboard size={15} /></button>
                </div>
                <button onClick={view === 'list' ? loadList : loadKanban}
                  className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-green-600 hover:border-green-300 transition-all">
                  <RefreshCw size={15} />
                </button>
                {isTechnician ? (
                  <button onClick={handleNewTicket}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                    <Plus size={15} /> New Ticket
                  </button>
                ) : (
                  <Link to="/tickets/new"
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                    <Plus size={15} /> New Ticket
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* ── KANBAN VIEW ── */}
          {view === 'kanban' && (
            <div>
              {kanbanLoading ? (
                <div className="flex items-center justify-center py-20 gap-3 text-gray-400">
                  <Loader size={20} className="animate-spin" />
                  <span className="text-sm font-medium">Loading board…</span>
                </div>
              ) : (
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {KANBAN_COLS.map((col) => (
                    <KanbanColumn key={col.key} col={col} tickets={kanban[col.key] || []}
                      onDragStart={handleDragStart} onDrop={handleDrop} onDragOver={handleDragOver} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── LIST VIEW ── */}
          {view === 'list' && (
            <>
              {/* Quick filter pills */}
              <div className="flex flex-wrap gap-2">
                {[{ label: 'All', value: '' }, { label: 'Open', value: 'open' }, { label: 'Pending', value: 'pending' },
                  { label: 'Solved', value: 'solved' }, { label: 'Reopened', value: 'reopened' }].map((f) => (
                  <button key={f.value} onClick={() => { setStatusFilter(f.value); setPage(1); setSelected(new Set()); }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                      statusFilter === f.value
                        ? 'bg-green-600 text-white border-green-600 shadow-sm'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-green-300 hover:text-green-700 hover:bg-green-50'
                    }`}>
                    {f.label}
                    {f.value && statusCounts[f.value] > 0 && (
                      <span className="ml-1.5 opacity-80">({statusCounts[f.value]})</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Search + sort */}
              <div className="flex flex-wrap gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="Search tickets, company, contact…"
                    className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all" />
                </div>
                {[{ val: priorityFilter, set: (v) => { setPriorityFilter(v); setPage(1); }, opts: [['','All Priorities'],['urgent','Urgent'],['high','High'],['medium','Medium'],['low','Low']] },
                  { val: ordering, set: setOrdering, opts: [['-created_at','Newest first'],['created_at','Oldest first'],['-priority','Highest priority']] },
                  ...(allTags.length > 0 ? [{ val: tagFilter, set: (v) => { setTagFilter(v); setPage(1); }, opts: [['','All Tags'], ...allTags.map(t => [String(t.id), t.name])] }] : [])
                ].map((s, i) => (
                  <select key={i} value={s.val} onChange={(e) => s.set(e.target.value)}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all">
                    {s.opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                ))}
              </div>

              {/* Bulk action bar */}
              {selected.size > 0 && isStaff && (
                <div className="flex items-center gap-3 px-4 py-3 bg-green-50 border border-green-200 rounded-2xl flex-wrap">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-green-100 flex items-center justify-center">
                      <CheckSquare size={13} className="text-green-700" />
                    </div>
                    <span className="text-sm font-bold text-green-800">{selected.size} selected</span>
                  </div>
                  <select value={bulkAction} onChange={(e) => { setBulkAction(e.target.value); setBulkValue(''); }}
                    className="border border-green-200 rounded-xl px-3 py-1.5 text-sm bg-white/90 focus:ring-2 focus:ring-green-400 outline-none">
                    <option value="">Choose action…</option>
                    <option value="status_change">Change Status</option>
                    <option value="assign">Assign To</option>
                    <option value="close">Close (Mark Solved)</option>
                  </select>
                  {bulkAction === 'status_change' && (
                    <select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}
                      className="border border-green-200 rounded-xl px-3 py-1.5 text-sm bg-white/90 focus:ring-2 focus:ring-green-400 outline-none">
                      <option value="">Select status…</option>
                      {['pending','open','solved','reopened','closed'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                  {bulkAction === 'assign' && (
                    <select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}
                      className="border border-green-200 rounded-xl px-3 py-1.5 text-sm bg-white/90 focus:ring-2 focus:ring-green-400 outline-none">
                      <option value="">Select technician…</option>
                      {technicians.map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name || t.username}</option>)}
                    </select>
                  )}
                  <button onClick={handleBulkSubmit} disabled={bulkSubmitting}
                    className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all disabled:opacity-50 shadow-sm">
                    {bulkSubmitting ? <Loader size={12} className="animate-spin" /> : <CheckCircle size={12} />} Apply
                  </button>
                  <button onClick={() => { setSelected(new Set()); setBulkAction(''); setBulkValue(''); }}
                    className="ml-auto p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                    <X size={15} />
                  </button>
                </div>
              )}

              {/* Table */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                {loading ? (
                  <div className="py-16 flex flex-col items-center gap-3 text-gray-400">
                    <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
                    <span className="text-sm">Loading tickets…</span>
                  </div>
                ) : tickets.length === 0 ? (
                  <div className="py-16 flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
                      <AlertTriangle size={24} className="text-gray-300" />
                    </div>
                    <p className="font-semibold text-gray-500">No tickets found</p>
                    <p className="text-sm text-gray-400">Try adjusting your filters</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50/80 border-b border-gray-100/80">
                          {isStaff && (
                            <th className="px-4 py-3 w-10">
                              <button onClick={toggleAll} className="text-gray-400 hover:text-green-600 transition-colors">
                                {allSelected ? <CheckSquare size={14} className="text-green-600" /> : <Square size={14} />}
                              </button>
                            </th>
                          )}
                          {['Ticket #','Subject / Company','Status','Priority','Assigned To','Tags','Created'].map(h => (
                            <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tickets.map((ticket) => (
                          <tr key={ticket.id}
                            className={`border-b border-gray-50/80 transition-colors group ${
                              selected.has(ticket.id) ? 'bg-green-50/60 hover:bg-green-50/80' : 'hover:bg-gray-50/60'
                            }`}>
                            {isStaff && (
                              <td className="px-4 py-3">
                                <button onClick={() => toggleOne(ticket.id)} className="text-gray-300 hover:text-green-600 transition-colors">
                                  {selected.has(ticket.id) ? <CheckSquare size={14} className="text-green-600" /> : <Square size={14} />}
                                </button>
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <Link to={`/tickets/${ticket.id}`} className="font-mono text-[11px] font-black text-green-600 hover:text-green-800 transition-colors">
                                #{ticket.ticket_number || ticket.id}
                              </Link>
                            </td>
                            <td className="px-4 py-3 max-w-[260px]">
                              <Link to={`/tickets/${ticket.id}`} className="block">
                                <p className="font-semibold text-gray-900 group-hover:text-green-700 transition-colors truncate text-sm">
                                  {ticket.subject || '(no subject)'}
                                </p>
                                <p className="text-xs text-gray-400 mt-0.5 truncate">{ticket.company_name}</p>
                              </Link>
                            </td>
                            <td className="px-4 py-3"><StatusPill status={ticket.status} /></td>
                            <td className="px-4 py-3"><PriorityPill priority={ticket.priority} /></td>
                            <td className="px-4 py-3">
                              {ticket.assigned_to_name
                                ? <span className="text-xs font-semibold text-gray-700">{ticket.assigned_to_name}</span>
                                : <span className="text-xs text-orange-500 font-semibold">Unassigned</span>}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {(ticket.tags || []).map((t) => (
                                  <span key={t.id} className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
                                    style={{ backgroundColor: t.color + '22', color: t.color, border: `1px solid ${t.color}44` }}>
                                    {t.name}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{formatRelativeTime(ticket.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {totalCount > PAGE_SIZE && (
                  <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100/80 bg-gray-50/60">
                    <span className="text-xs text-gray-400 font-medium">
                      Showing {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE, totalCount)} of {totalCount}
                    </span>
                    <div className="flex gap-2">
                      <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
                        className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white/90 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 hover:border-gray-300 transition-all">
                        ← Previous
                      </button>
                      <button disabled={page * PAGE_SIZE >= totalCount} onClick={() => setPage((p) => p + 1)}
                        className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white/90 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 hover:border-gray-300 transition-all">
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
