import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { callLogService, userService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  ArrowLeft, MessageSquare, Clock, User,
  CheckCircle, RefreshCw, Send, Edit2, X, Phone, Zap, Mail,
  Calendar, Wrench, AlertTriangle, Shield, Printer, Hash,
  Bell, UserCheck, ArrowRight,
  MapPin, Tag, Activity,
  PlayCircle, Info, TrendingUp, Briefcase,
} from 'lucide-react';
import { formatDate, formatRelativeTime } from '../../utils/formatters';
import { AuditLogTab } from '../../components/audit/AuditLogTab';

/* ─── Status / Priority config ───────────────────────────────────────────── */
const STATUS_CFG = {
  pending:     { cls: 'bg-amber-100 text-amber-700 border border-amber-200',    dot: 'bg-amber-500',  label: 'Pending',     Icon: Clock        },
  assigned:    { cls: 'bg-violet-100 text-violet-700 border border-violet-200', dot: 'bg-violet-500', label: 'Assigned',    Icon: UserCheck    },
  in_progress: { cls: 'bg-blue-100 text-blue-700 border border-blue-200',       dot: 'bg-blue-500',   label: 'In Progress', Icon: Activity     },
  complete:    { cls: 'bg-green-100 text-green-700 border border-green-200',    dot: 'bg-green-500',  label: 'Complete',    Icon: CheckCircle  },
  cancelled:   { cls: 'bg-gray-100 text-gray-500 border border-gray-200',       dot: 'bg-gray-400',   label: 'Cancelled',   Icon: X            },
};
const PRIORITY_CFG = {
  low:       { cls: 'bg-gray-100 text-gray-600 border-gray-200',         label: 'Low'       },
  normal:    { cls: 'bg-blue-50 text-blue-600 border-blue-200',           label: 'Normal'    },
  high:      { cls: 'bg-orange-100 text-orange-700 border-orange-200',   label: 'High'      },
  critical:  { cls: 'bg-red-100 text-red-700 border-red-200',            label: 'Critical'  },
  emergency: { cls: 'bg-red-100 text-red-700 border-red-200',            label: 'Emergency' },
};

/* ─── Micro components ────────────────────────────────────────────────────── */
const StatusBadge = ({ status }) => {
  const c = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{c.label}
    </span>
  );
};

const Avatar = ({ name, size = 'md', color = 'violet' }) => {
  const COLORS = { violet:'bg-violet-100 text-violet-700', green:'bg-green-100 text-green-700', blue:'bg-blue-100 text-blue-700', amber:'bg-amber-100 text-amber-700' };
  const SIZES  = { sm:'w-7 h-7 text-[10px]', md:'w-9 h-9 text-sm', lg:'w-11 h-11 text-base' };
  return (
    <div className={`${SIZES[size]} rounded-full flex items-center justify-center font-black flex-shrink-0 ${COLORS[color] || COLORS.violet}`}>
      {(name || '?')[0].toUpperCase()}
    </div>
  );
};

const SectionHeader = ({ icon: Icon, title, subtitle, action }) => (
  <div className="flex items-start justify-between gap-3 mb-5">
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center flex-shrink-0">
        <Icon size={15} className="text-green-600" />
      </div>
      <div>
        <h2 className="text-sm font-black text-gray-900">{title}</h2>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

const TimelineEvent = ({ Icon, title, time, sub, color = 'green', last = false }) => {
  const COLORS = {
    green:  'bg-green-600 shadow-green-200',
    blue:   'bg-blue-500 shadow-blue-200',
    violet: 'bg-violet-500 shadow-violet-200',
    amber:  'bg-amber-500 shadow-amber-200',
    gray:   'bg-gray-300 shadow-gray-100',
  };
  return (
    <div className="flex gap-3 group">
      <div className="flex flex-col items-center">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white flex-shrink-0 shadow-md ${COLORS[color] || COLORS.green}`}>
          <Icon size={13} />
        </div>
        {!last && <div className="w-0.5 flex-1 bg-gray-100 my-1 min-h-[20px]" />}
      </div>
      <div className={`${last ? 'pb-0' : 'pb-5'} flex-1 min-w-0`}>
        <p className="text-sm font-bold text-gray-800 leading-tight">{title}</p>
        {time && <p className="text-xs text-gray-500 mt-0.5">{time}</p>}
        {sub  && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
};

const AssigneeCard = ({ label, name, role, email, color = 'violet' }) => (
  <div className="flex items-start gap-3 py-3 border-b border-gray-50 last:border-0">
    <Avatar name={name} color={color} />
    <div className="flex-1 min-w-0">
      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-0.5">{label}</p>
      <p className="text-sm font-bold text-gray-800">{name || '—'}</p>
      {role  && <p className="text-xs text-gray-400">{role}</p>}
      {email && (
        <a href={`mailto:${email}`}
          className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 px-2 py-1 rounded-lg transition-colors">
          <Mail size={9} /> Email {role || 'Contact'}
        </a>
      )}
    </div>
  </div>
);

export const JobDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const printRef = useRef(null);

  /* ── state ── */
  const [job,          setJob]          = useState(null);
  const [comments,     setComments]     = useState([]);
  const [technicians,  setTechnicians]  = useState([]);
  const [newComment,   setNewComment]   = useState('');
  const [loading,      setLoading]      = useState(true);
  const [submitting,   setSubmitting]   = useState(false);
  const [editAssign,   setEditAssign]   = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [activeTab,    setActiveTab]    = useState('overview');
  const [notifying,    setNotifying]    = useState(false);
  const [reassignReason, setReassignReason] = useState('');
  const [completeForm, setCompleteForm] = useState({
    resolution_notes: '', billed_hours: '', amount_charged: '', currency: 'USD',
  });

  const isStaff   = ['admin', 'manager', 'technician'].includes(user?.role);
  const isManager = ['admin', 'manager'].includes(user?.role);

  /* ── data loading ── */
  const load = useCallback(async () => {
    try {
      const [jobData, cmts] = await Promise.all([
        callLogService.getById(id),
        callLogService.getComments(id).catch(() => ({ results: [] })),
      ]);
      setJob(jobData);
      setComments(cmts.results || cmts || []);
    } catch {
      toast.error('Failed to load job');
      navigate('/jobs');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (isStaff) userService.getTechnicians().then((d) => setTechnicians(d?.results || d || [])).catch(() => {});
  }, [isStaff]);

  /* ── handlers ── */
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmitting(true);
    try {
      await callLogService.addComment(id, { comment: newComment });
      setNewComment('');
      const cmts = await callLogService.getComments(id);
      setComments(cmts.results || cmts || []);
      toast.success('Comment added');
    } catch { toast.error('Failed to add comment'); }
    finally { setSubmitting(false); }
  };

  const handleAssign = async (techId) => {
    try {
      const updated = await callLogService.update(id, { assigned_technician: techId || null });
      setJob(updated); setEditAssign(false);
      toast.success(techId ? 'Job assigned' : 'Job unassigned');
    } catch { toast.error('Failed to assign job'); }
  };

  const handleReassign = async (technicianId) => {
    const reason = (reassignReason || '').trim();
    if (isManager && !reason) {
      toast.error('Please provide a reassignment reason.');
      return;
    }
    try {
      const result = await callLogService.assign(id, { technician_id: technicianId || null, reason });
      const updated = result?.job || result;
      setJob(updated);
      setEditAssign(false);
      setReassignReason('');
      toast.success('Job reassigned');
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to reassign job');
    }
  };

  const handleStatusChange = async (status) => {
    try {
      const updated = await callLogService.update(id, { status });
      setJob(updated);
      toast.success(`Status updated to ${status}`);
    } catch { toast.error('Failed to update status'); }
  };

  const handleComplete = async () => {
    if (!completeForm.resolution_notes.trim()) { toast.error('Resolution notes required'); return; }
    try {
      const updated = await callLogService.complete(id, {
        status: 'complete',
        resolution_notes: completeForm.resolution_notes,
        billed_hours:    parseFloat(completeForm.billed_hours)    || null,
        amount_charged:  parseFloat(completeForm.amount_charged)  || null,
        currency:        completeForm.currency,
      });
      setJob(updated); setShowComplete(false);
      toast.success('Job marked as complete! 🎉');
    } catch { toast.error('Failed to complete job'); }
  };

  const handleNotify = async () => {
    setNotifying(true);
    try {
      await callLogService.update(id, { notify_customer: true }).catch(() => {});
      toast.success('Customer notified successfully');
    } finally { setNotifying(false); }
  };

  const handlePrint = () => window.print();

  /* ── derived ── */
  const techName = job?.assigned_technician_details
    ? `${job.assigned_technician_details.first_name || ''} ${job.assigned_technician_details.last_name || ''}`.trim()
    : null;
  const techRole  = job?.assigned_technician_details?.role || 'Technical Engineer';
  const techEmail = job?.assigned_technician_details?.email;

  const createdByName = job?.created_by_details
    ? `${job.created_by_details.first_name || ''} ${job.created_by_details.last_name || ''}`.trim()
    : job?.created_by_name || null;

  const approvedByName = job?.approved_by_details
    ? `${job.approved_by_details.first_name || ''} ${job.approved_by_details.last_name || ''}`.trim()
    : job?.approved_by_name || null;

  const workStart = job?.booking_time?.slice(0, 5) || job?.work_start?.slice(0, 5);
  const workEnd   = job?.completed_at
    ? new Date(job.completed_at).toTimeString().slice(0, 5)
    : job?.work_end?.slice(0, 5);

  const priorityCfg = PRIORITY_CFG[job?.priority] || PRIORITY_CFG.normal;
  const reasonRequired = isManager && !reassignReason.trim();

  /* ── timeline builder ── */
  const buildTimeline = () => {
    const events = [];
    if (job?.created_at)
      events.push({ Icon: Briefcase, title: 'Job Created',       color: 'green',  time: formatDate(job.created_at),    sub: createdByName ? `Created by ${createdByName}` : undefined });
    if (job?.assigned_technician && job?.updated_at)
      events.push({ Icon: UserCheck, title: 'Engineer Assigned', color: 'violet', time: formatDate(job.updated_at),    sub: techName ? `Assigned to ${techName}` : undefined });
    if (['in_progress','complete'].includes(job?.status))
      events.push({ Icon: PlayCircle, title: 'Work Started',     color: 'blue',   time: job?.booking_date ? `${job.booking_date}${workStart ? ' at ' + workStart : ''}` : undefined, sub: 'Work began on site' });
    if (job?.status === 'complete')
      events.push({ Icon: CheckCircle, title: 'Job Completed',   color: 'green',  time: job?.completed_at ? formatDate(job.completed_at) + (workEnd ? ' at ' + workEnd : '') : undefined,
        sub: job?.billed_hours ? `Job completed successfully (${job.billed_hours} hour${job.billed_hours !== 1 ? 's' : ''})` : 'Job completed successfully' });
    if (job?.status === 'cancelled')
      events.push({ Icon: X,          title: 'Job Cancelled',    color: 'gray',   time: formatDate(job.updated_at) });
    return events;
  };

  /* ── loading skeleton ── */
  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-5 animate-pulse">
        <div className="h-32 bg-gray-100 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-64 bg-gray-100 rounded-2xl" />
            <div className="h-48 bg-gray-100 rounded-2xl" />
          </div>
          <div className="space-y-4">
            <div className="h-48 bg-gray-100 rounded-2xl" />
            <div className="h-48 bg-gray-100 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!job) return null;

  const isReadOnlyTech = user?.role === 'technician' && job.assigned_technician !== user?.id;
  const canEdit = isStaff && !isReadOnlyTech;

  const timeline = buildTimeline();

  return (
    <div ref={printRef} className="max-w-6xl mx-auto space-y-5 animate-fade-in">

      {/* ══ HERO HEADER ══════════════════════════════════════════════════════ */}
      <div className="rounded-2xl overflow-hidden shadow-sm">
        {/* Top strip: dark gradient */}
        <div className="bg-gradient-to-r from-[#0d2137] via-[#0b3028] to-[#0a3d2e] px-6 pt-5 pb-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            {/* Left: back + title */}
            <div className="flex items-start gap-3">
              <button onClick={() => navigate('/jobs')}
                className="mt-0.5 p-1.5 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-all flex-shrink-0">
                <ArrowLeft size={15} />
              </button>
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className="text-[11px] font-bold text-green-400/80 uppercase tracking-widest">Job Card Details</span>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white">
                    <Hash size={9} /> Job Card: {job.job_number || job.id}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-green-300">
                    <Calendar size={9} /> {job.booking_date || formatDate(job.created_at)?.split(',')[0]}
                  </span>
                  <span className="text-xs text-white/40">Last updated: {formatRelativeTime(job.updated_at)}</span>
                </div>
              </div>
            </div>
            {/* Right: action buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={load}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-all border border-white/15">
                <RefreshCw size={11} /> Refresh
              </button>
              <button onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-all border border-white/15">
                <Printer size={11} /> Print
              </button>
              <button onClick={() => navigate('/jobs')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-gray-900 text-xs font-bold transition-all hover:bg-green-50 shadow-sm">
                <ArrowLeft size={11} /> Back to Jobs
              </button>
            </div>
          </div>
        </div>

        {/* Bottom strip: status bar */}
        <div className="bg-white border-x border-b border-gray-100 px-6 py-3 flex items-center gap-3 flex-wrap">
          <StatusBadge status={job.status} />
          {job.priority && (
            <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border capitalize ${priorityCfg.cls}`}>
              {priorityCfg.label}
            </span>
          )}
          {job.job_type === 'emergency' && (
            <span className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-600">
              <Zap size={10} /> Emergency
            </span>
          )}
          {job.fault_type && (
            <span className="flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-600 capitalize">
              <Tag size={9} /> {job.fault_type.replace(/_/g,' ')}
            </span>
          )}
          {isReadOnlyTech && (
            <span className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500 border border-gray-200">
              <Shield size={10} /> Read-only
            </span>
          )}
          <div className="flex-1" />
          {job.amount_charged > 0 && (
            <span className="text-lg font-black text-gray-900">
              $ {Number(job.amount_charged).toFixed(2)}
            </span>
          )}
        </div>
      </div>

      {/* ══ MAIN LAYOUT ══════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* ── MAIN COLUMN (2/3) ─────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Job Information Card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-5 pb-0">
              <SectionHeader
                icon={Info}
                title="Job Information"
                subtitle="Basic job details and customer information"
                action={null}
              />
            </div>

            {/* Green banner: Job Card # */}
            <div className="mx-5 mb-5 rounded-xl bg-gradient-to-r from-green-600 to-emerald-600 px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-white">
                <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center">
                  <Briefcase size={12} className="text-white" />
                </div>
                <span className="text-sm font-black">Job Card:</span>
                <span className="text-sm font-black">{job.job_number || job.id}</span>
              </div>
              <div className="flex items-center gap-1.5 text-green-200">
                <Hash size={11} />
                <span className="text-xs font-bold">Job ID: {job.id}</span>
              </div>
            </div>

            {/* 2-column: Customer Details | Schedule & Billing */}
            <div className="mx-5 mb-5 grid grid-cols-1 sm:grid-cols-2 gap-0 border border-gray-100 rounded-2xl overflow-hidden">
              {/* Customer Details */}
              <div className="p-5 border-b sm:border-b-0 sm:border-r border-gray-100">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                  <User size={9} /> Customer Details
                </p>
                <div className="space-y-3.5">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Customer Name</p>
                    <p className="text-sm font-bold text-gray-900 mt-0.5">{job.customer_name || '—'}</p>
                  </div>
                  {job.customer_email && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Email Address</p>
                      <a href={`mailto:${job.customer_email}`}
                        className="text-sm font-medium text-green-700 hover:underline flex items-center gap-1 mt-0.5">
                        <Mail size={11} className="text-gray-400 flex-shrink-0" />{job.customer_email}
                      </a>
                    </div>
                  )}
                  {job.customer_phone && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Phone Number</p>
                      <a href={`tel:${job.customer_phone}`}
                        className="text-sm font-medium text-green-700 hover:underline flex items-center gap-1 mt-0.5">
                        <Phone size={11} className="text-gray-400 flex-shrink-0" />{job.customer_phone}
                      </a>
                    </div>
                  )}
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Customer Address</p>
                    <p className="text-sm text-gray-700 mt-0.5 flex items-start gap-1">
                      <MapPin size={11} className="text-gray-400 flex-shrink-0 mt-0.5" />
                      {job.customer_address || 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Schedule & Billing */}
              <div className="p-5">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-1.5">
                  <Calendar size={9} /> Schedule &amp; Billing
                </p>
                <div className="space-y-3.5">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Date Booked</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                      <p className="text-sm font-bold text-gray-800">
                        {job.booking_date || formatDate(job.created_at)?.split(',')[0]}
                      </p>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-0.5 pl-3.5">{formatRelativeTime(job.created_at)}</p>
                  </div>
                  {(job.status === 'complete' || job.completed_at) && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Date Resolved</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                        <p className="text-sm font-bold text-gray-800">
                          {job.completed_at ? formatDate(job.completed_at)?.split(',')[0] : job.booking_date}
                        </p>
                      </div>
                      {job.completed_at && <p className="text-[11px] text-gray-400 mt-0.5 pl-3.5">{formatRelativeTime(job.completed_at)}</p>}
                    </div>
                  )}
                  {(workStart || workEnd) && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Work Hours</p>
                      <div className="flex items-center gap-2 mt-1">
                        {workStart && (
                          <span className="flex items-center gap-1 text-xs font-bold text-green-700 bg-green-50 border border-green-200 px-2 py-1 rounded-lg">
                            <PlayCircle size={10} /> {workStart}
                          </span>
                        )}
                        {workStart && workEnd && <ArrowRight size={12} className="text-gray-400" />}
                        {workEnd && (
                          <span className="flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 border border-red-200 px-2 py-1 rounded-lg">
                            <CheckCircle size={10} /> {workEnd}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {job.billed_hours > 0 && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Billed Hours</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg">
                          <Clock size={10} /> {job.billed_hours}
                        </span>
                      </div>
                    </div>
                  )}
                  {job.amount_charged > 0 && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Amount Charged</p>
                      <p className="text-xl font-black text-green-700 mt-0.5">
                        $ {Number(job.amount_charged).toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Fault Description */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <SectionHeader icon={AlertTriangle} title="Fault Description" subtitle="Detailed description of the reported issue" />
            {job.fault_description ? (
              <div className="border-l-4 border-green-500 pl-4 py-1 bg-gray-50/60 rounded-r-xl">
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed font-medium">{job.fault_description}</p>
              </div>
            ) : (
              <p className="text-sm text-gray-400 italic">No fault description provided.</p>
            )}
            {job.resolution_notes && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-[10px] font-black text-green-700 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                  <CheckCircle size={9} /> Resolution Notes
                </p>
                <div className="border-l-4 border-emerald-400 pl-4 py-1 bg-emerald-50/50 rounded-r-xl">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{job.resolution_notes}</p>
                </div>
              </div>
            )}
          </div>

          {/* Complete Job form */}
          {showComplete && canEdit && (
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-2xl p-5 space-y-4">
              <SectionHeader icon={CheckCircle} title="Complete This Job" subtitle="Fill in the resolution details and billing information" />
              <textarea value={completeForm.resolution_notes}
                onChange={(e) => setCompleteForm((f) => ({ ...f, resolution_notes: e.target.value }))}
                rows={3} placeholder="Describe the work done and how the issue was resolved…"
                className="w-full bg-white border border-green-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-green-400/20 focus:border-green-400 outline-none resize-none transition-all" />
              <div className="grid grid-cols-3 gap-3">
                {[['Billed Hours','billed_hours','number','0.5','0.0'],['Amount Charged','amount_charged','number','0.01','0.00']].map(([label,key,type,step,ph]) => (
                  <div key={key}>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">{label}</label>
                    <input type={type} step={step} min="0" value={completeForm[key]}
                      onChange={(e) => setCompleteForm((f) => ({ ...f, [key]: e.target.value }))}
                      placeholder={ph} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-green-400/20 outline-none transition-all" />
                  </div>
                ))}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Currency</label>
                  <select value={completeForm.currency}
                    onChange={(e) => setCompleteForm((f) => ({ ...f, currency: e.target.value }))}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-green-400/20 outline-none transition-all">
                    {['USD','ZWG','ZAR','EUR'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={handleComplete}
                  className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm">
                  <CheckCircle size={14} /> Mark as Complete
                </button>
                <button onClick={() => setShowComplete(false)}
                  className="px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Tab bar */}
          <div className="flex gap-1 bg-white border border-gray-100 rounded-2xl p-1 shadow-sm">
            {[
              { id: 'overview',  label: 'Engineer Comments', icon: MessageSquare },
              { id: 'timeline',  label: 'Timeline',          icon: Activity      },
              { id: 'audit',     label: 'Audit Trail',        icon: Shield        },
            ].map((t) => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                  activeTab === t.id ? 'bg-green-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}>
                <t.icon size={12} />{t.label}
                {t.id === 'overview' && comments.length > 0 && (
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${activeTab === t.id ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
                    {comments.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* ── Engineer Comments tab ── */}
          {activeTab === 'overview' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <SectionHeader icon={MessageSquare} title="Engineer Comments" subtitle="Technical notes and resolution details" />
              <div className="space-y-3 mb-5">
                {comments.length === 0 ? (
                  <div className="py-10 text-center">
                    <div className="w-10 h-10 mx-auto mb-2 rounded-2xl bg-gray-50 flex items-center justify-center">
                      <MessageSquare size={18} className="text-gray-300" />
                    </div>
                    <p className="text-sm text-gray-400">No comments yet — be the first to add a note.</p>
                  </div>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="flex gap-3 group">
                      <Avatar name={c.engineer_name || c.user_name} color="violet" />
                      <div className="flex-1 bg-gray-50/70 rounded-2xl px-4 py-3.5 border border-gray-100/80 hover:border-gray-200 transition-all">
                        <div className="flex items-start justify-between gap-2 mb-2 flex-wrap">
                          <div>
                            <span className="text-sm font-bold text-gray-900">{c.engineer_name || c.user_name || 'Engineer'}</span>
                            {c.role && (
                              <span className="ml-2 text-[10px] font-bold text-violet-600 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-full">
                                {c.role}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-gray-400 flex-shrink-0">{formatRelativeTime(c.created_at)}</span>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{c.comment}</p>
                        {c.hours_spent > 0 && (
                          <span className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-blue-600 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-full">
                            <Clock size={9} /> {c.hours_spent}h logged
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
              {isReadOnlyTech ? (
                <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
                  <Shield size={12} /> Read-only: This job is assigned to another technician.
                </div>
              ) : isStaff && (
                <form onSubmit={handleAddComment} className="flex gap-3 pt-4 border-t border-gray-100">
                  <Avatar name={user?.first_name || user?.username} color="green" />
                  <div className="flex-1 flex gap-2">
                    <textarea value={newComment} onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Add a technical comment or update… (Ctrl+Enter to submit)"
                      rows={2}
                      onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddComment(e); }}
                      className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none resize-none transition-all" />
                    <button type="submit" disabled={submitting || !newComment.trim()}
                      className="self-end p-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl transition-all disabled:opacity-40 shadow-sm">
                      <Send size={14} />
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ── Timeline tab ── */}
          {activeTab === 'timeline' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <SectionHeader icon={Activity} title="Job Timeline" subtitle="Progress tracking and key milestones" />
              {timeline.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">No timeline data yet.</p>
              ) : (
                <div className="mt-2">
                  {timeline.map((ev, i) => (
                    <TimelineEvent key={i} {...ev} last={i === timeline.length - 1} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Audit Trail tab ── */}
          {activeTab === 'audit' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <AuditLogTab objectType="job" objectId={id} />
            </div>
          )}
        </div>

        {/* ── SIDEBAR (1/3) ──────────────────────────────────────────────── */}
        <div className="space-y-5">

          {/* Assignment Information */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <SectionHeader
              icon={UserCheck}
              title="Assignment Information"
              subtitle="Job assignment and approval details"
              action={isManager && (
                <button onClick={() => setEditAssign(!editAssign)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
                  <Edit2 size={12} />
                </button>
              )}
            />

            {editAssign ? (
              <div className="space-y-1">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Reassignment Reason</p>
                <textarea
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  rows={2}
                  placeholder={isManager ? 'Required for managers. Why are you reassigning?' : 'Optional reason for reassignment'}
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all resize-none"
                />
                {reasonRequired && (
                  <p className="text-[11px] text-amber-600 font-semibold mt-1">
                    Reason is required to reassign.
                  </p>
                )}
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-3 mb-2">Select Technician</p>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  <button onClick={() => handleAssign(null)}
                    className="w-full text-left text-xs px-3 py-2 rounded-xl hover:bg-orange-50 text-orange-600 font-bold transition-all">
                    ✕ Unassign
                  </button>
                  <button
                    onClick={() => handleReassign(null)}
                    disabled={reasonRequired}
                    title={reasonRequired ? 'Enter a reassignment reason first.' : 'Auto-assign to an available technician.'}
                    className="w-full text-left text-xs px-3 py-2 rounded-xl hover:bg-green-50 text-green-700 font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Auto-assign to available technician
                  </button>
                  {technicians.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleReassign(t.id)}
                      disabled={reasonRequired}
                      title={reasonRequired ? 'Enter a reassignment reason first.' : 'Reassign to this technician.'}
                      className={`w-full text-left text-xs px-3 py-2 rounded-xl flex items-center gap-2 transition-all ${
                        job.assigned_technician === t.id
                          ? 'bg-green-50 text-green-700 font-bold border border-green-200'
                          : 'text-gray-700 hover:bg-gray-50'
                      } ${reasonRequired ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <Avatar name={`${t.first_name} ${t.last_name}`} size="sm" color="violet" />
                      {t.first_name} {t.last_name || t.username}
                    </button>
                  ))}
                </div>
                <button onClick={() => setEditAssign(false)}
                  className="text-xs text-gray-400 flex items-center gap-1 mt-2 hover:text-gray-600 transition-colors">
                  <X size={11} /> Cancel
                </button>
              </div>
            ) : (
              <div>
                {(approvedByName || job.approved_by) && (
                  <AssigneeCard
                    label="Approved By"
                    name={approvedByName || 'Approver'}
                    role="Approver"
                    color="amber"
                  />
                )}
                <AssigneeCard
                  label="Assigned Engineer"
                  name={techName || 'Unassigned'}
                  role={techName ? techRole : undefined}
                  email={techEmail}
                  color="violet"
                />
                {(createdByName || job.created_by) && (
                  <AssigneeCard
                    label="Booked By"
                    name={createdByName || 'System'}
                    role="Job Creator"
                    color="green"
                  />
                )}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <SectionHeader icon={Zap} title="Quick Actions" subtitle="Common job management actions" />
            <div className="flex flex-col gap-2">
              {isReadOnlyTech && (
                <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
                  <Shield size={12} /> Read-only: Actions are disabled for unassigned technicians.
                </div>
              )}
              {/* Notify Customer — always visible */}
              <button onClick={handleNotify} disabled={notifying || isReadOnlyTech}
                className="w-full flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed">
                {notifying
                  ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Notifying…</>
                  : <><Bell size={14} /> Notify Customer</>}
              </button>

              {canEdit && !['complete','cancelled'].includes(job.status) && (
                <>
                  {job.status !== 'in_progress' && (
                    <button onClick={() => handleStatusChange('in_progress')}
                      className="w-full flex items-center gap-2 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-xl text-sm transition-all border border-blue-200">
                      <Wrench size={14} /> Start Working
                    </button>
                  )}
                  <button onClick={() => setShowComplete(true)}
                    className="w-full flex items-center gap-2 px-4 py-2.5 bg-green-50 hover:bg-green-100 text-green-700 font-bold rounded-xl text-sm transition-all border border-green-200">
                    <CheckCircle size={14} /> Mark Complete
                  </button>
                </>
              )}

              <button onClick={handlePrint}
                className="w-full flex items-center gap-2 px-4 py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold rounded-xl text-sm transition-all border border-gray-200">
                <Printer size={14} /> Print Job Card
              </button>

              {isManager && !['complete','cancelled'].includes(job.status) && (
                <button onClick={() => handleStatusChange('cancelled')}
                  className="w-full flex items-center gap-2 px-4 py-2.5 border border-red-200 text-red-600 font-bold rounded-xl text-sm hover:bg-red-50 transition-all">
                  <X size={14} /> Cancel Job
                </button>
              )}
            </div>
          </div>

          {/* Job Timeline (sidebar mini version) */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <SectionHeader icon={TrendingUp} title="Job Timeline" subtitle="Progress tracking and milestones" />
            {timeline.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">No events yet.</p>
            ) : (
              <div>
                {timeline.map((ev, i) => (
                  <TimelineEvent key={i} {...ev} last={i === timeline.length - 1} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
