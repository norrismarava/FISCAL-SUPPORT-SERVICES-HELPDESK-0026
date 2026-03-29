import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ticketService, userService, contentService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { Loading } from '../../components/ui/Loading';
import {
  ArrowLeft, MessageSquare, Clock, AlertTriangle, CheckCircle,
  User, Tag, Building2, Phone, Mail, Send, RefreshCw, Edit2, X,
  Shield, Zap, GitMerge, BookOpen, ChevronDown, Search, Star, ThumbsUp, ThumbsDown
} from 'lucide-react';
import { formatDate, formatRelativeTime } from '../../utils/formatters';
import { AuditLogTab } from '../../components/audit/AuditLogTab';
import { CannedResponsePicker } from '../../components/tickets/CannedResponsePicker';
import { TagEditor } from '../../components/tickets/TagEditor';

const STATUS_OPTIONS = ['pending', 'open', 'solved', 'reopened', 'closed'];
const PRIORITY_OPTIONS = ['low', 'medium', 'high', 'urgent'];

const STATUS_CFG = {
  pending:     { cls: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',    dot: 'bg-amber-500' },
  open:        { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',       dot: 'bg-blue-500' },
  solved:      { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',    dot: 'bg-green-500' },
  reopened:    { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70', dot: 'bg-orange-500' },
  closed:      { cls: 'bg-gray-100/90 text-gray-500 border border-gray-200/70',       dot: 'bg-gray-400' },
  assigned:    { cls: 'bg-violet-100/90 text-violet-700 border border-violet-200/70', dot: 'bg-violet-500' },
  in_progress: { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',       dot: 'bg-blue-500' },
};
const PRIORITY_CFG = {
  low:    { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',   dot: 'bg-green-500',  icon: '▸' },
  medium: { cls: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',   dot: 'bg-amber-500',  icon: '▲' },
  high:   { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70',dot: 'bg-orange-500', icon: '▲' },
  urgent: { cls: 'bg-red-100/90 text-red-700 border border-red-200/70',         dot: 'bg-red-500',    icon: '⚡' },
};

const StatusBadge = ({ status }) => {
  const c = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />{status?.replace(/_/g,' ')}
    </span>
  );
};

const PriorityBadge = ({ priority }) => {
  const c = PRIORITY_CFG[priority] || PRIORITY_CFG.low;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full capitalize ${c.cls}`}>
      {c.icon} {priority}
    </span>
  );
};

const slaInfo = (ticket) => {
  if (!ticket?.sla_due_at) return null;
  const now = new Date();
  const deadline = new Date(ticket.sla_due_at);
  const diffH = (deadline - now) / 3600000;
  if (['solved', 'closed'].includes(ticket.status)) return { label: 'SLA Met', color: 'text-green-700 bg-green-50 border-green-200', icon: CheckCircle };
  if (diffH < 0) return { label: `Breached ${Math.abs(Math.round(diffH))}h ago`, color: 'text-red-700 bg-red-50 border-red-200', icon: AlertTriangle };
  if (diffH < 2) return { label: `${Math.round(diffH * 60)}m remaining`, color: 'text-orange-700 bg-orange-50 border-orange-200', icon: AlertTriangle };
  if (diffH < 8) return { label: `${Math.round(diffH)}h remaining`, color: 'text-yellow-700 bg-yellow-50 border-yellow-200', icon: Clock };
  return { label: `${Math.round(diffH)}h remaining`, color: 'text-gray-600 bg-gray-50 border-gray-200', icon: Clock };
};

const InfoRow = ({ label, value, children, icon: Icon }) => (
  <div className="flex items-start gap-3 py-2.5 border-b border-gray-50/80 last:border-0">
    <div className="flex items-center gap-1.5 w-28 flex-shrink-0 mt-0.5">
      {Icon && <Icon size={11} className="text-gray-300" />}
      <span className="text-[11px] text-gray-400 font-semibold uppercase tracking-wide">{label}</span>
    </div>
    <span className="text-sm text-gray-800 flex-1 font-medium">{children || value || '—'}</span>
  </div>
);

const SidebarSection = ({ title, icon: Icon, children, action }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
    <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
      <div className="flex items-center gap-2">
        {Icon && <div className="w-5 h-5 rounded-md bg-green-50 flex items-center justify-center">
          <Icon size={11} className="text-green-600" />
        </div>}
        <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">{title}</span>
      </div>
      {action}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

export const TicketDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editStatus, setEditStatus] = useState(false);
  const [editAssign, setEditAssign] = useState(false);
  const [resolutionNote, setResolutionNote] = useState('');
  const [showResolve, setShowResolve] = useState(false);
  const [activeTab, setActiveTab] = useState('comments');
  const [showCanned, setShowCanned] = useState(false);
  const [showMerge, setShowMerge] = useState(false);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [merging, setMerging] = useState(false);
  const [showKb, setShowKb] = useState(false);
  const [kbResults, setKbResults] = useState({ faqs: [], articles: [] });
  const [kbSearching, setKbSearching] = useState(false);
  const kbTimerRef = useRef(null);

  const [csatScore, setCsatScore] = useState(0);
  const [csatFeedback, setCsatFeedback] = useState('');
  const [csatSubmitting, setCsatSubmitting] = useState(false);
  const [csatDone, setCsatDone] = useState(false);

  const isStaff = ['admin', 'manager', 'technician'].includes(user?.role);

  const load = useCallback(async () => {
    try {
      const [tkt, cmts] = await Promise.all([
        ticketService.getById(id),
        ticketService.getComments(id).catch(() => ({ results: [] })),
      ]);
      setTicket(tkt);
      setComments(cmts.results || cmts || []);
    } catch {
      toast.error('Failed to load ticket');
      navigate('/tickets');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (isStaff) {
      userService.getTechnicians().then((d) => setTechnicians(d?.results || d || [])).catch(() => {});
    }
  }, [isStaff]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmitting(true);
    try {
      await ticketService.addComment(id, { content: newComment });
      setNewComment('');
      const cmts = await ticketService.getComments(id);
      setComments(cmts.results || cmts || []);
      toast.success('Comment added');
    } catch {
      toast.error('Failed to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status) => {
    try {
      await ticketService.update(id, { status });
      setEditStatus(false);
      toast.success(`Status updated to ${status}`);
      load();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleAssign = async (techId) => {
    try {
      await ticketService.update(id, { assigned_to: techId || null });
      setEditAssign(false);
      toast.success(techId ? 'Ticket assigned' : 'Ticket unassigned');
      load();
    } catch {
      toast.error('Failed to assign ticket');
    }
  };

  const handleResolve = async () => {
    if (!resolutionNote.trim()) { toast.error('Resolution note is required'); return; }
    try {
      await ticketService.update(id, { status: 'solved' });
      await ticketService.addComment(id, { content: resolutionNote, is_internal: false });
      setShowResolve(false);
      toast.success('Ticket marked as solved');
      load();
    } catch {
      toast.error('Failed to resolve ticket');
    }
  };

  const handleMerge = async () => {
    if (!mergeTargetId.trim()) { toast.error('Enter the target ticket ID or number'); return; }
    setMerging(true);
    try {
      await ticketService.merge(id, mergeTargetId.trim());
      toast.success('Ticket merged successfully');
      setShowMerge(false);
      navigate('/tickets');
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to merge ticket');
    } finally {
      setMerging(false);
    }
  };

  const handleCsatSubmit = async () => {
    if (!csatScore) return;
    setCsatSubmitting(true);
    try {
      const ticketEmail = ticket.email || user?.email || '';
      await ticketService.submitCsat(ticket.ticket_number, ticketEmail, csatScore, csatFeedback);
      setCsatDone(true);
      toast.success('Thank you for your feedback!');
      load();
    } catch {
      toast.error('Failed to submit rating. Please try again.');
    } finally {
      setCsatSubmitting(false);
    }
  };

  const handleCommentChange = (e) => {
    const val = e.target.value;
    setNewComment(val);
    if (!isStaff) return;
    clearTimeout(kbTimerRef.current);
    if (val.length > 4) {
      kbTimerRef.current = setTimeout(async () => {
        setKbSearching(true);
        try {
          const results = await contentService.kbSearch(val, 4);
          setKbResults(results);
          if (results.faqs.length > 0 || results.articles.length > 0) setShowKb(true);
        } catch { /* silent */ } finally {
          setKbSearching(false);
        }
      }, 600);
    } else {
      setShowKb(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loading size="lg" text="Loading ticket…" />
      </div>
    );
  }

  if (!ticket) return null;

  const sla = slaInfo(ticket);
  const SlaIcon = sla?.icon || Clock;
  const isReadOnlyTech = user?.role === 'technician' && ticket.assigned_to !== user?.id;

  return (
    <div className="max-w-6xl mx-auto space-y-5 animate-fade-in">

      {/* ── Header bar ──────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-start gap-4">
          <button onClick={() => navigate('/tickets')}
            className="mt-0.5 p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all flex-shrink-0">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
              <span className="font-black text-gray-400 text-sm">#{ticket.ticket_number}</span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              {sla && (
                <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${sla.color}`}>
                  <SlaIcon size={10} /> {sla.label}
                </span>
              )}
              {isReadOnlyTech && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-gray-200 bg-gray-50 text-gray-500">
                  <Shield size={10} /> Read-only
                </span>
              )}
            </div>
            <h1 className="text-lg font-bold text-gray-900 leading-snug truncate">
              {ticket.subject || ticket.company_name}
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {ticket.company_name} · Created {formatDate(ticket.created_at)}
            </p>
          </div>
          <button onClick={() => load()}
            className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all flex-shrink-0">
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Main column ─────────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Description */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-xl bg-green-50 flex items-center justify-center">
                <Tag size={12} className="text-green-600" />
              </div>
              <h2 className="text-sm font-bold text-gray-800">Description</h2>
            </div>
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{ticket.message}</p>
          </div>

          {/* CSAT panel — clients only, solved tickets */}
          {!isStaff && ticket.status === 'solved' && (
            <div className="bg-white rounded-2xl border border-amber-100 shadow-sm p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded-xl bg-amber-50 flex items-center justify-center">
                  <Star size={12} className="text-amber-500" />
                </div>
                <h2 className="text-sm font-bold text-gray-800">Rate Your Support Experience</h2>
              </div>
              {(csatDone || ticket.csat_submitted_at) ? (
                <div className="flex items-center gap-3 py-3 text-green-700 bg-green-50 border border-green-200 rounded-xl px-4">
                  <CheckCircle size={16} />
                  <div>
                    <p className="text-sm font-semibold">Thank you for your feedback!</p>
                    {ticket.csat_score && (
                      <p className="text-xs text-gray-500 mt-0.5">You rated this ticket {ticket.csat_score}/5</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-gray-500">How satisfied were you with the resolution of this ticket?</p>
                  <div className="flex gap-2">
                    {[1,2,3,4,5].map((s) => (
                      <button key={s} type="button" onClick={() => setCsatScore(s)}
                        className={`w-10 h-10 rounded-xl border-2 font-bold text-sm transition-all ${
                          csatScore >= s
                            ? 'bg-amber-400 border-amber-500 text-white'
                            : 'bg-white border-gray-200 text-gray-400 hover:border-amber-300'
                        }`}>{s}</button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setCsatScore(5)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        csatScore === 5 ? 'bg-green-100 border-green-400 text-green-700' : 'border-gray-200 text-gray-500 hover:border-green-300'
                      }`}><ThumbsUp size={12} /> Satisfied</button>
                    <button type="button" onClick={() => setCsatScore(1)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        csatScore === 1 ? 'bg-red-100 border-red-400 text-red-700' : 'border-gray-200 text-gray-500 hover:border-red-300'
                      }`}><ThumbsDown size={12} /> Unsatisfied</button>
                  </div>
                  <textarea value={csatFeedback} onChange={(e) => setCsatFeedback(e.target.value)}
                    rows={2} placeholder="Any additional comments? (optional)"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none resize-none transition-all" />
                  <button onClick={handleCsatSubmit} disabled={!csatScore || csatSubmitting}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-xl text-sm transition-all disabled:opacity-40 shadow-sm">
                    {csatSubmitting
                      ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Submitting&hellip;</>
                      : <><Send size={13} /> Submit Rating</>}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Resolve form */}
          {showResolve && !isReadOnlyTech && (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 rounded-xl bg-green-100 flex items-center justify-center">
                  <CheckCircle size={12} className="text-green-600" />
                </div>
                <h3 className="text-sm font-bold text-green-900">Mark as Solved</h3>
              </div>
              <textarea
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                rows={3}
                placeholder="Describe how the issue was resolved…"
                className="w-full bg-white border border-green-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-green-500/20 focus:border-green-500 focus:outline-none resize-none"
              />
              <div className="flex gap-2 mt-3">
                <button onClick={handleResolve}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                  <CheckCircle size={14} /> Mark Solved
                </button>
                <button onClick={() => setShowResolve(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Tab bar */}
          <div className="flex gap-1 bg-white border border-gray-100 rounded-2xl p-1 shadow-sm">
            {[{id:'comments',label:'Comments',icon:MessageSquare,count:comments.length},{id:'audit',label:'Audit Trail',icon:Shield}].map((t) => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === t.id
                    ? 'bg-green-600 text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}>
                <t.icon size={13} />
                {t.label}
                {t.count !== undefined && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    activeTab === t.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                  }`}>{t.count}</span>
                )}
              </button>
            ))}
          </div>

          {/* Comments Panel */}
          {activeTab === 'comments' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-xl bg-green-50 flex items-center justify-center">
                    <MessageSquare size={12} className="text-green-600" />
                  </div>
                  <h2 className="text-sm font-bold text-gray-800">Comments</h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{comments.length}</span>
                </div>
              </div>

              <div className="p-5 space-y-4 max-h-[480px] overflow-y-auto">
                {comments.length === 0 ? (
                  <div className="py-8 flex flex-col items-center gap-2 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center">
                      <MessageSquare size={20} className="text-gray-300" />
                    </div>
                    <p className="text-sm text-gray-400">No comments yet — be the first to respond</p>
                  </div>
                ) : (
                  comments.map((c, i) => (
                    <div key={c.id} className="flex gap-3 group">
                      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold flex-shrink-0">
                        {(c.author_name?.[0] || '?').toUpperCase()}
                      </div>
                      <div className="flex-1 bg-gray-50/80 hover:bg-white border border-gray-100 hover:border-green-100 rounded-xl px-4 py-3 transition-all">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-gray-800">{c.author_name || 'User'}</span>
                          <span className="text-[11px] text-gray-400">{formatRelativeTime(c.created_at)}</span>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{c.content}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-5 pb-5 border-t border-gray-100 pt-4">
                {isStaff && isReadOnlyTech ? (
                  <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
                    <Shield size={12} /> Read-only: This ticket is assigned to another technician.
                  </div>
                ) : (
                <form onSubmit={handleAddComment} className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold flex-shrink-0">
                    {(user?.first_name?.[0] || user?.username?.[0] || '?').toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-2">
                    <textarea
                      value={newComment}
                      onChange={handleCommentChange}
                      placeholder="Write a comment… (Ctrl+Enter to submit)"
                      rows={2}
                      onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddComment(e); }}
                      className="w-full bg-white border border-gray-200 hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 rounded-xl px-3 py-2.5 text-sm outline-none resize-none transition-all"
                    />

                    {/* KB Suggestions Panel */}
                    {showKb && (kbResults.faqs.length > 0 || kbResults.articles.length > 0) && (
                      <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700">
                            <BookOpen size={11} /> KB Suggestions
                            {kbSearching && <span className="text-[10px] text-blue-400 ml-1">searching…</span>}
                          </div>
                          <button type="button" onClick={() => setShowKb(false)} className="text-blue-400 hover:text-blue-600"><X size={12} /></button>
                        </div>
                        {kbResults.faqs.map((f) => (
                          <button key={f.id} type="button"
                            onClick={() => setNewComment((prev) => prev + (prev ? '\n\n' : '') + f.answer)}
                            className="w-full text-left text-xs px-2.5 py-2 bg-white border border-blue-100 rounded-lg hover:border-blue-300 hover:bg-blue-50/50 transition-all">
                            <span className="font-semibold text-blue-700 block truncate">FAQ: {f.question}</span>
                          </button>
                        ))}
                        {kbResults.articles.map((a) => (
                          <button key={a.id} type="button"
                            onClick={() => setNewComment((prev) => prev + (prev ? '\n\n' : '') + (a.excerpt || a.title))}
                            className="w-full text-left text-xs px-2.5 py-2 bg-white border border-blue-100 rounded-lg hover:border-blue-300 hover:bg-blue-50/50 transition-all">
                            <span className="font-semibold text-blue-700 block truncate">Article: {a.title}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      {isStaff && (
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => setShowCanned(true)}
                            className="flex items-center gap-1.5 text-xs font-semibold text-green-600 hover:text-green-800 px-2.5 py-1.5 rounded-lg hover:bg-green-50 transition-colors border border-green-200/60">
                            <Zap size={11} /> Canned
                          </button>
                          <button type="button"
                            onClick={async () => { if (ticket.subject) { const r = await contentService.kbSearch(ticket.subject, 4).catch(() => null); if (r) { setKbResults(r); setShowKb(true); } } }}
                            className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 transition-colors border border-blue-200/60">
                            <BookOpen size={11} /> KB
                          </button>
                        </div>
                      )}
                      <button type="submit" disabled={submitting || !newComment.trim()}
                        className="ml-auto flex items-center gap-1.5 px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all disabled:opacity-40 shadow-sm">
                        <Send size={12} /> {submitting ? 'Sending…' : 'Send'}
                      </button>
                    </div>
                  </div>
                </form>
                )}
              </div>
            </div>
          )}

          {showCanned && (
            <CannedResponsePicker
              onSelect={(text) => setNewComment((prev) => prev ? prev + '\n\n' + text : text)}
              onClose={() => setShowCanned(false)}
            />
          )}

          {/* Audit Trail */}
          {activeTab === 'audit' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <AuditLogTab objectType="ticket" objectId={id} />
            </div>
          )}
        </div>

        {/* ── Right Sidebar ────────────────────────────────────────────── */}
        <div className="space-y-4">

          {/* Actions */}
          {isStaff && !isReadOnlyTech && (
            <SidebarSection title="Actions" icon={Zap}>
              <div className="flex flex-col gap-2">
                {!['solved', 'closed'].includes(ticket.status) && (
                  <button onClick={() => setShowResolve(!showResolve)}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                    <CheckCircle size={15} /> Mark as Solved
                  </button>
                )}
                {ticket.status === 'solved' && (
                  <button onClick={() => handleStatusChange('reopened')}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
                    <RefreshCw size={14} /> Reopen Ticket
                  </button>
                )}
                {['admin', 'manager'].includes(user?.role) && !ticket.merged_into && (
                  <button onClick={() => setShowMerge(true)}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-all border border-slate-200">
                    <GitMerge size={14} /> Merge Ticket
                  </button>
                )}
                {ticket.merged_into && (
                  <div className="flex items-center gap-2 text-xs text-orange-600 bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                    <GitMerge size={12} /> Merged into another ticket
                  </div>
                )}
              </div>
            </SidebarSection>
          )}

          {/* Details */}
          <SidebarSection title="Details" icon={Tag}
            action={isStaff && !isReadOnlyTech && (
              <button onClick={() => setEditStatus(!editStatus)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
                <Edit2 size={12} />
              </button>
            )}>
            {editStatus && (
              <div className="mb-4 pb-4 border-b border-gray-100">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Change Status</p>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_OPTIONS.map((s) => (
                    <button key={s} onClick={() => handleStatusChange(s)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-semibold capitalize transition-all ${
                        ticket.status === s
                          ? 'bg-green-600 text-white border-green-600 shadow-sm'
                          : 'border-gray-200 text-gray-600 hover:border-green-300 hover:text-green-700'
                      }`}>
                      {s}
                    </button>
                  ))}
                </div>
                <button onClick={() => setEditStatus(false)} className="mt-2 text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
                  <X size={10} /> Cancel
                </button>
              </div>
            )}
            <InfoRow label="Ticket #" icon={Tag}>{ticket.ticket_number}</InfoRow>
            <InfoRow label="Company" icon={Building2}>{ticket.company_name}</InfoRow>
            <InfoRow label="Service" icon={Tag}>{ticket.service_type_details?.name}</InfoRow>
            <InfoRow label="Created" icon={Clock}>{formatDate(ticket.created_at)}</InfoRow>
            <InfoRow label="Updated" icon={Clock}>{formatRelativeTime(ticket.updated_at)}</InfoRow>
            <div className="py-2.5 border-b border-gray-50/80">
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide mb-2">Tags</p>
              <TagEditor
                ticketId={ticket.id}
                currentTags={ticket.tags || []}
                canEdit={isStaff && !isReadOnlyTech}
                onTagsChange={(tags) => setTicket((prev) => ({ ...prev, tags }))}
              />
            </div>
            {ticket.sla_due_at && (
              <InfoRow label="SLA" icon={AlertTriangle}>
                <span className={sla ? 'font-semibold ' + (sla.color.split(' ')[0] || '') : ''}>
                  {formatDate(ticket.sla_due_at)}
                </span>
              </InfoRow>
            )}
          </SidebarSection>

          {/* Assignment */}
          <SidebarSection title="Assignment" icon={User}
            action={isStaff && !isReadOnlyTech && (
              <button onClick={() => setEditAssign(!editAssign)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
                <Edit2 size={12} />
              </button>
            )}>
            {editAssign ? (
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Assign to technician</p>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  <button onClick={() => handleAssign(null)}
                    className="w-full text-left text-xs px-3 py-2 rounded-xl hover:bg-orange-50 text-orange-600 font-semibold border border-transparent hover:border-orange-200 transition-all">
                    ✕ Unassign
                  </button>
                  {technicians.map((t) => (
                    <button key={t.id} onClick={() => handleAssign(t.id)}
                      className={`w-full text-left text-xs px-3 py-2 rounded-xl transition-all border ${
                        ticket.assigned_to === t.id
                          ? 'bg-green-50 text-green-700 font-semibold border-green-200'
                          : 'text-gray-700 hover:bg-gray-50 border-transparent hover:border-gray-200'
                      }`}>
                      {t.first_name} {t.last_name || t.username}
                    </button>
                  ))}
                </div>
                <button onClick={() => setEditAssign(false)} className="text-xs text-gray-400 flex items-center gap-1">
                  <X size={10} /> Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center text-green-700 text-sm font-bold">
                  {ticket.assigned_to_details ? (ticket.assigned_to_details.first_name?.[0] || '?').toUpperCase() : '?'}
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    {ticket.assigned_to_details
                      ? `${ticket.assigned_to_details.first_name || ''} ${ticket.assigned_to_details.last_name || ''}`.trim()
                      : <span className="text-orange-400 font-semibold">Unassigned</span>}
                  </p>
                  <p className="text-xs text-gray-400">Technician</p>
                </div>
              </div>
            )}
          </SidebarSection>

          {/* Contact */}
          {(ticket.email || ticket.phone || ticket.contact_person) && (
            <SidebarSection title="Contact" icon={User}>
              <div className="space-y-2.5">
                {ticket.contact_person && (
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                      <User size={12} className="text-gray-500" />
                    </div>
                    <span className="text-sm text-gray-700 font-medium">{ticket.contact_person}</span>
                  </div>
                )}
                {ticket.email && (
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center flex-shrink-0">
                      <Mail size={12} className="text-green-500" />
                    </div>
                    <a href={`mailto:${ticket.email}`}
                      className="text-sm text-blue-600 hover:text-blue-800 hover:underline font-medium truncate">
                      {ticket.email}
                    </a>
                  </div>
                )}
                {ticket.phone && (
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center flex-shrink-0">
                      <Phone size={12} className="text-green-600" />
                    </div>
                    <a href={`tel:${ticket.phone}`}
                      className="text-sm text-gray-700 hover:text-green-700 font-medium">
                      {ticket.phone}
                    </a>
                  </div>
                )}
              </div>
            </SidebarSection>
          )}
        </div>
      </div>

      {/* ── Merge Ticket Modal ──────────────────────────────────── */}
      {showMerge && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && setShowMerge(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center">
                  <GitMerge size={16} className="text-slate-600" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Merge Ticket</h2>
                  <p className="text-[11px] text-gray-400">This ticket will be closed and its history moved to the target</p>
                </div>
              </div>
              <button onClick={() => setShowMerge(false)} className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100"><X size={16} /></button>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <p className="text-xs font-semibold text-amber-700">⚠ This action cannot be undone. All comments and attachments will be moved to the target ticket.</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-600 uppercase tracking-wide">Target Ticket ID</label>
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={mergeTargetId}
                  onChange={(e) => setMergeTargetId(e.target.value)}
                  placeholder="Paste ticket UUID or ticket number…"
                  className="w-full pl-8 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all"
                />
              </div>
              <p className="text-[11px] text-gray-400">You can find the ID in the ticket URL or the ticket list.</p>
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowMerge(false)}
                className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
                Cancel
              </button>
              <button onClick={handleMerge} disabled={merging || !mergeTargetId.trim()}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-xl text-sm transition-all disabled:opacity-40 shadow-sm">
                <GitMerge size={14} /> {merging ? 'Merging…' : 'Merge Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
