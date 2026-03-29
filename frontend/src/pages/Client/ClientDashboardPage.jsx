import { useEffect, useMemo, useState } from 'react';

import { useNavigate } from 'react-router-dom';

import { portalService, ticketService, callLogService, quotationService } from '../../services/api';

import { useAuth } from '../../contexts/AuthContext';

import { useNotifications } from '../../contexts/NotificationContext';

import { ConfirmDialog } from '../../components/ui/ConfirmDialog';

import {

  LayoutDashboard,

  Ticket,

  Briefcase,

  FileCheck,

  Send,

  Users,

  Hash,

  Mail,

  Phone,

  Bell,

  Download,

  Printer,

  BookOpen,

  Search,

  MessageSquare,

  LifeBuoy,

  ExternalLink,

  Copy,

  ArrowUpRight,

  Clock,

  AlertTriangle,

  CheckCircle,

  ChevronDown,

  LogOut,

} from 'lucide-react';

import { formatDate, formatRelativeTime } from '../../utils/formatters';

import './ClientPortalDashboard.css';
import fssLogo from '../../assets/FSSHELPDESKlooo.png';
import defaultAvatar from '../../assets/default-avatar.svg';



const normalize = (value) => (value || '').toString().trim().toLowerCase();



const toTitle = (value) => {

  const text = (value || '').toString().replace(/[_-]/g, ' ').replace(/\s+/g, ' ').trim();

  if (!text) return '';

  return text.replace(/\b\w/g, (c) => c.toUpperCase());

};



const getStatusBucket = (status) => {

  const s = normalize(status);

  if (!s) return 'pending';

  if (s.includes('open') || s.includes('reopen')) return 'open';

  if (s.includes('progress') || s.includes('assigned')) return 'progress';

  if (s.includes('resolved') || s.includes('complete') || s.includes('closed') || s.includes('accepted') || s.includes('solved')) {

    return 'done';

  }

  if (s.includes('escalated') || s.includes('expired') || s.includes('breach')) return 'escalated';

  if (s.includes('pending') || s.includes('scheduled') || s.includes('unassigned')) return 'pending';

  return 'pending';

};



const statusPillClass = (status) => {

  const bucket = getStatusBucket(status);

  if (bucket === 'open') return 'p-open';

  if (bucket === 'progress') return 'p-prog';

  if (bucket === 'done') return 'p-done';

  if (bucket === 'escalated') return 'p-esc';

  return 'p-pend';

};



const statusDotColor = (status) => {

  const bucket = getStatusBucket(status);

  if (bucket === 'open') return '#60a5fa';

  if (bucket === 'progress') return '#4ade80';

  if (bucket === 'done') return '#34d399';

  if (bucket === 'escalated') return '#f87171';

  return '#fbbf24';

};



const initials = (name) => {

  const cleaned = (name || '').trim();

  if (!cleaned) return '?';

  return cleaned

    .split(' ')

    .filter(Boolean)

    .map((part) => part[0])

    .join('')

    .slice(0, 2)

    .toUpperCase();

};



const colorForName = (name) => {

  const colors = ['#16a34a', '#1d4ed8', '#0f766e', '#b45309', '#065f46', '#047857', '#4338ca'];

  if (!name) return colors[0];

  const code = name.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);

  return colors[code % colors.length];

};




const resolveAvatarUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
  const root = apiBase.replace(/\/api\/?$/, '');
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return `${root}${normalized}`;
};

const buildFilters = (items) => {

  const statuses = Array.from(

    new Set(

      (items || [])

        .map((item) => normalize(item.status))

        .filter(Boolean)

    )

  );

  return ['all', ...statuses];

};



const filterByStatus = (items, status) => {

  if (status === 'all') return items;

  return (items || []).filter((item) => normalize(item.status) === status);

};



const normalizeList = (value) => {

  if (Array.isArray(value)) return value;

  if (value && Array.isArray(value.results)) return value.results;

  return [];

};



const EMPTY_SUMMARY = {

  client: {},

  counts: { tickets: 0, jobs: 0, quotations: 0 },

  tickets: [],

  jobs: [],

  quotations: [],

  technicians_helped: [],

  job_creators: [],

};



const DEFAULT_SERVICE_TYPES = [

  'License Renewal',

  'Fiscal Day Issue',

  'Invoices Not Found',

  'Invoice Printing Failure',

  'FDMS Software Issues',

  'Fiscal Device Setup',

  'Fiscal Device Configuration',

  'Fiscal Device Programming',

  'Software Update',

  'Billing Inquiry',

  'Technical Support',

  'ZIMRA Integration',

  'Other',

];



export const ClientDashboardPage = () => {

  const { user, logout } = useAuth();

  const { unreadCount } = useNotifications();

  const navigate = useNavigate();

  const [summary, setSummary] = useState(EMPTY_SUMMARY);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('tickets');

  const [sidebarActive, setSidebarActive] = useState('dashboard');

  const [ticketFilter, setTicketFilter] = useState('all');

  const [jobFilter, setJobFilter] = useState('all');

  const [quoteFilter, setQuoteFilter] = useState('all');

  const [serviceTypes, setServiceTypes] = useState([]);

  const [submitForm, setSubmitForm] = useState({

    company_name: '',

    contact_person: '',

    email: '',

    phone: '',

    address: '',

    region: '',

    service_type: '',

    subject: '',

    message: '',

    priority: 'medium',

  });

  const [submitLoading, setSubmitLoading] = useState(false);

  const [submitError, setSubmitError] = useState('');

  const [submitSuccess, setSubmitSuccess] = useState('');

  const [expanded, setExpanded] = useState({});

  const [ticketComments, setTicketComments] = useState({});

  const [jobComments, setJobComments] = useState({});

  const [quoteDetails, setQuoteDetails] = useState({});

  const [quoteLoading, setQuoteLoading] = useState({});

  const [quotePdfLoading, setQuotePdfLoading] = useState({});

  const [drafts, setDrafts] = useState({});

  const [sending, setSending] = useState({});

  const [toast, setToast] = useState('');

  const [logoutOpen, setLogoutOpen] = useState(false);

  const avatarUrl = resolveAvatarUrl(user?.avatar);
  const [avatarOk, setAvatarOk] = useState(true);
  const [logoOk, setLogoOk] = useState(true);

  useEffect(() => {
    setAvatarOk(true);
  }, [avatarUrl]);

  const avatarSrc = avatarUrl && avatarOk ? avatarUrl : defaultAvatar;



  useEffect(() => {

    if (user && user.role !== 'user') {

      navigate('/dashboard');

    }

  }, [user, navigate]);



  useEffect(() => {

    let active = true;

    portalService.getSummary()

      .then((data) => { if (active) { setSummary(data); setLoading(false); } })

      .catch(() => { if (active) setError('Unable to load your portal data.'); })

      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };

  }, []);



  useEffect(() => {

    ticketService.getServiceTypes()

      .then((data) => {

        const list = data?.results || data || [];

        const cleaned = Array.isArray(list)

          ? list.filter((item) => !((item?.name || '').toLowerCase().startsWith('_verify')))

          : [];

        setServiceTypes(cleaned);

      })

      .catch(() => setServiceTypes([]));

  }, []);



  useEffect(() => {

    const client = summary?.client || {};

    setSubmitForm((prev) => ({

      ...prev,

      company_name: prev.company_name || client.company_name || client.name || user?.username || '',

      contact_person: prev.contact_person || client.full_name || client.name || user?.first_name || '',

      email: prev.email || client.email || user?.email || '',

      phone: prev.phone || client.phone || user?.phone || '',

      address: prev.address || client.address || '',

    }));

  }, [summary, user]);



  const showToast = (message) => {

    setToast(message);

    setTimeout(() => setToast(''), 2200);

  };



  const scrollToMainCard = () => {

    const el = document.querySelector('.main-card');

    if (el) {

      el.scrollIntoView({ behavior: 'smooth', block: 'start' });

    }

  };



  const handleCopy = (value) => {

    if (!value) return;

    if (navigator?.clipboard?.writeText) {

      navigator.clipboard.writeText(value)

        .then(() => showToast('Copied to clipboard'))

        .catch(() => showToast('Unable to copy'));

      return;

    }

    try {

      const temp = document.createElement('textarea');

      temp.value = value;

      document.body.appendChild(temp);

      temp.select();

      document.execCommand('copy');

      document.body.removeChild(temp);

      showToast('Copied to clipboard');

    } catch {

      showToast('Unable to copy');

    }

  };



  const handleLogout = () => {

    setLogoutOpen(true);

  };



  const confirmLogout = async () => {

    setLogoutOpen(false);

    await logout();

    navigate('/portal');

  };



  const setSection = (section) => {

    setSidebarActive(section);

    if (section === 'tickets' || section === 'jobs' || section === 'quotes' || section === 'submit') {

      setActiveTab(section);

      scrollToMainCard();

    }

  };



  const handleSidebarSelect = (section) => {

    if (section === 'dashboard') {

      setSidebarActive('dashboard');

      window.scrollTo({ top: 0, behavior: 'smooth' });

      return;

    }

    if (section === 'notifications') {

      navigate('/notifications');

      return;

    }

    setSection(section);

  };



  const handleSubmitChange = (field, value) => {

    setSubmitForm((prev) => ({ ...prev, [field]: value }));

    if (submitSuccess) setSubmitSuccess('');

  };



  const handleSubmitRequest = async (e) => {

    e.preventDefault();

    setSubmitError('');

    setSubmitSuccess('');

    setSubmitLoading(true);

    try {

      const payload = { ...submitForm };

      Object.keys(payload).forEach((key) => {

        if (payload[key] === '' || payload[key] === null) delete payload[key];

      });

      const ticket = await ticketService.create(payload);

      try {

        const updatedSummary = await portalService.getSummary();

        if (updatedSummary) {

          setSummary(updatedSummary);

        }

      } catch {

        // Non-blocking: keep the success flow even if summary refresh fails.

      }

      showToast('Request submitted successfully');

      setSubmitSuccess('Your request was submitted successfully. We will update you shortly.');

      setSection('tickets');

    } catch (err) {

      const d = err.response?.data;

      const msg = d && typeof d === 'object'

          ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ')

          : (d || 'Unable to submit request.');

      setSubmitError(msg);

      showToast('Unable to submit request');

    } finally {

      setSubmitLoading(false);

    }

  };



  const ensureTicketComments = async (ticketId) => {

    if (ticketComments[ticketId]) return;

    try {

      const data = await ticketService.getComments(ticketId);

      setTicketComments((prev) => ({ ...prev, [ticketId]: normalizeList(data) }));

    } catch {

      setTicketComments((prev) => ({ ...prev, [ticketId]: [] }));

    }

  };



  const ensureJobComments = async (jobId) => {

    if (jobComments[jobId]) return;

    try {

      const data = await callLogService.getComments(jobId);

      setJobComments((prev) => ({ ...prev, [jobId]: normalizeList(data) }));

    } catch {

      setJobComments((prev) => ({ ...prev, [jobId]: [] }));

    }

  };



  const ensureQuoteDetails = async (quoteId) => {

    if (Object.prototype.hasOwnProperty.call(quoteDetails, quoteId)) return;

    if (quoteLoading[quoteId]) return;

    setQuoteLoading((prev) => ({ ...prev, [quoteId]: true }));

    try {

      const data = await quotationService.getById(quoteId);

      setQuoteDetails((prev) => ({ ...prev, [quoteId]: data }));

    } catch {

      setQuoteDetails((prev) => ({ ...prev, [quoteId]: null }));

    } finally {

      setQuoteLoading((prev) => ({ ...prev, [quoteId]: false }));

    }

  };



  const toggleExpand = (key, type, id) => {

    const willOpen = !expanded[key];

    setExpanded((prev) => ({ ...prev, [key]: willOpen }));

    if (willOpen) {

      if (type === 'ticket') ensureTicketComments(id);

      if (type === 'job') ensureJobComments(id);

      if (type === 'quote') ensureQuoteDetails(id);

    }

  };



  const handleDraftChange = (key, value) => {

    setDrafts((prev) => ({ ...prev, [key]: value }));

  };



  const handleSend = async (type, id) => {

    const key = `${type}-${id}`;

    const message = (drafts[key] || '').trim();

    if (!message) return;

    setSending((prev) => ({ ...prev, [key]: true }));

    try {

      if (type === 'ticket') {

        const created = await ticketService.addComment(id, { content: message });

        const fallback = {

          id: `local-${Date.now()}`,

          author: user?.id,

          author_name: user?.username || user?.email || 'You',

          author_role: 'user',

          content: message,

          created_at: new Date().toISOString(),

        };

        const nextComment = {

          ...fallback,

          ...(created && typeof created === 'object' ? created : {}),

        };

        if (!nextComment.content) nextComment.content = message;

        if (!nextComment.created_at) nextComment.created_at = fallback.created_at;

        setTicketComments((prev) => ({

          ...prev,

          [id]: [...normalizeList(prev[id]), nextComment],

        }));

      } else {

        const created = await callLogService.addComment(id, { comment: message });

        const fallback = {

          id: `local-${Date.now()}`,

          engineer: user?.id,

          engineer_name: user?.username || user?.email || 'You',

          comment: message,

          created_at: new Date().toISOString(),

        };

        const nextComment = {

          ...fallback,

          ...(created && typeof created === 'object' ? created : {}),

        };

        if (!nextComment.comment) nextComment.comment = message;

        if (!nextComment.created_at) nextComment.created_at = fallback.created_at;

        setJobComments((prev) => ({

          ...prev,

          [id]: [...normalizeList(prev[id]), nextComment],

        }));

      }

      setDrafts((prev) => ({ ...prev, [key]: '' }));

      showToast('Follow-up sent');

    } catch {

      showToast('Unable to send follow-up');

    } finally {

      setSending((prev) => ({ ...prev, [key]: false }));

    }

  };



  const handleQuotePdf = async (quote, mode = 'view') => {

    if (!quote?.id) return;

    setQuotePdfLoading((prev) => ({ ...prev, [quote.id]: true }));

    try {

      const resp = await quotationService.exportPdf(quote.id);

      const blob = new Blob([resp.data], { type: 'application/pdf' });

      const fileName = `quotation_${quote.reference || quote.id}.pdf`;



      if (mode === 'download') {

        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');

        a.href = url;

        a.download = fileName;

        a.click();

        URL.revokeObjectURL(url);

        return;

      }



      const url = URL.createObjectURL(blob);

      const win = window.open(url, '_blank', 'noopener,noreferrer');

      if (!win) {

        showToast('Please allow pop-ups to view the PDF');

        URL.revokeObjectURL(url);

        return;

      }

      if (mode === 'print') {

        setTimeout(() => {

          try {

            win.focus();

            win.print();

          } catch {

            // Ignore print errors

          }

        }, 700);

      }

      setTimeout(() => URL.revokeObjectURL(url), 60000);

    } catch {

      showToast('Unable to export quotation PDF');

    } finally {

      setQuotePdfLoading((prev) => ({ ...prev, [quote.id]: false }));

    }

  };



  if (loading && !summary && !error) {

    return (

      <div className="client-portal">

        <div className="wrap">

          <div className="empty">Loading your portal...</div>

        </div>

      </div>

    );

  }



  if (error) {

    return (

      <div className="client-portal">

        <div className="wrap">

          <div className="empty">{error} Please refresh and try again.</div>

        </div>

      </div>

    );

  }



  const {

    client = {},

    counts = {},

    tickets = [],

    jobs = [],

    quotations = [],

    technicians_helped = [],

    job_creators = [],

  } = summary || EMPTY_SUMMARY;



  const ticketFilters = useMemo(() => buildFilters(tickets), [tickets]);

  const jobFilters = useMemo(() => buildFilters(jobs), [jobs]);

  const quoteFilters = useMemo(() => buildFilters(quotations), [quotations]);



  const filteredTickets = useMemo(

    () => filterByStatus(tickets, ticketFilter),

    [tickets, ticketFilter]

  );

  const filteredJobs = useMemo(

    () => filterByStatus(jobs, jobFilter),

    [jobs, jobFilter]

  );

  const filteredQuotes = useMemo(

    () => filterByStatus(quotations, quoteFilter),

    [quotations, quoteFilter]

  );



  const serviceTypeOptions = useMemo(() => {

    const map = new Map();

    (serviceTypes || []).forEach((st) => {

      if (!st || !st.name) return;

      const key = st.name.toLowerCase();

      if (!map.has(key)) map.set(key, st);

    });

    DEFAULT_SERVICE_TYPES.forEach((name) => {

      const key = name.toLowerCase();

      if (!map.has(key)) map.set(key, { id: name, name });

    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));

  }, [serviceTypes]);



  const ticketOpenCount = tickets.filter((t) => ['open', 'pending', 'reopened', 'unassigned'].includes(normalize(t.status))).length;

  const ticketEscalatedCount = tickets.filter((t) => normalize(t.status) === 'escalated').length;

  const jobInProgressCount = jobs.filter((j) => ['assigned', 'in_progress'].includes(normalize(j.status))).length;

  const quotePendingCount = quotations.filter((q) => normalize(q.status) === 'pending').length;

  const ticketDoneCount = tickets.filter((t) => getStatusBucket(t.status) === 'done').length;

  const jobDoneCount = jobs.filter((j) => getStatusBucket(j.status) === 'done').length;

  const quoteDoneCount = quotations.filter((q) => getStatusBucket(q.status) === 'done').length;

  const ticketTotal = tickets.length;

  const jobTotal = jobs.length;

  const quoteTotal = quotations.length;

  const ticketOpenPct = ticketTotal ? Math.round((ticketOpenCount / ticketTotal) * 100) : 0;

  const jobInProgressPct = jobTotal ? Math.round((jobInProgressCount / jobTotal) * 100) : 0;

  const quotePendingPct = quoteTotal ? Math.round((quotePendingCount / quoteTotal) * 100) : 0;

  const attentionSummary = ticketEscalatedCount > 0

    ? `${ticketEscalatedCount} escalated ticket${ticketEscalatedCount === 1 ? '' : 's'} need attention.`

    : 'No escalations right now. You are all set.';

  const actionSummary = ticketOpenCount > 0

    ? `You have ${ticketOpenCount} open ticket${ticketOpenCount === 1 ? '' : 's'} awaiting updates.`

    : 'All tickets are up to date  submit a new request anytime.';



  const activityItems = useMemo(() => {

    const toTs = (value) => {

      if (!value) return 0;

      const d = new Date(value);

      return Number.isNaN(d.getTime()) ? 0 : d.getTime();

    };

    const items = [];

    (tickets || []).forEach((t) => {

      items.push({

        id: `ticket-${t.id}`,

        type: 'ticket',

        title: t.subject || 'Support Ticket',

        status: t.status,

        meta: `#${t.ticket_number || t.id}`,

        time: t.created_at,

        ts: toTs(t.created_at),

        section: 'tickets',

      });

    });

    (jobs || []).forEach((j) => {

      const dateValue = j.booking_date || j.created_at;

      items.push({

        id: `job-${j.id}`,

        type: 'job',

        title: j.fault_type || 'Job Card',

        status: j.status,

        meta: `#${j.job_number || j.id}`,

        time: dateValue,

        ts: toTs(dateValue),

        section: 'jobs',

      });

    });

    (quotations || []).forEach((q) => {

      const dateValue = q.sent_at || q.created_at;

      const amount = q.currency && q.total_amount ? `${q.currency} ${q.total_amount}` : 'Quotation';

      items.push({

        id: `quote-${q.id}`,

        type: 'quote',

        title: q.reference || `Quotation ${q.id}`,

        status: q.status,

        meta: amount,

        time: dateValue,

        ts: toTs(dateValue),

        section: 'quotes',

      });

    });

    return items.sort((a, b) => b.ts - a.ts).slice(0, 6);

  }, [tickets, jobs, quotations]);

  const lastUpdateLabel = activityItems[0]?.time ? formatRelativeTime(activityItems[0].time) : '';



  return (

    <div className="client-portal">

      <div className="portal-shell">

        <aside className="portal-sidebar">

          <div className="sidebar-brand">

            <div className={`sidebar-logo ${logoOk ? 'has-logo' : 'fallback'}`}>
              {logoOk ? (
                <img src={fssLogo} alt="Fiscal Support Services" onError={() => setLogoOk(false)} />
              ) : (
                <span>FSS</span>
              )}
            </div>

            <div>

              <div className="sidebar-name">Fiscal Support</div>

              <div className="sidebar-sub">Client Portal</div>

            </div>

          </div>

            <div className="sidebar-user" role="button" tabIndex={0} onClick={() => navigate('/profile')}>
            <div className="sidebar-user-avatar">
              <img
                src={avatarSrc}
                alt="Profile"
                onError={() => {
                  if (avatarUrl && avatarOk) setAvatarOk(false);
                }}
              />
            </div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{client?.company_name || client?.name || user?.username}</div>
              <div className="sidebar-user-role">{user?.role === 'user' ? 'Client' : toTitle(user?.role)}</div>
            </div>
            <ArrowUpRight size={14} className="sidebar-user-action" />
          </div>

          <div className="sidebar-section">Main</div>

          <button

            type="button"

            className={`sidebar-item ${sidebarActive === 'dashboard' ? 'active' : ''}`}

            onClick={() => handleSidebarSelect('dashboard')}

          >

            <LayoutDashboard size={16} />

            <span>Dashboard</span>

          </button>

          <button

            type="button"

            className={`sidebar-item ${sidebarActive === 'tickets' ? 'active' : ''}`}

            onClick={() => handleSidebarSelect('tickets')}

          >

            <Ticket size={16} />

            <span>Tickets</span>

          </button>

          <button

            type="button"

            className={`sidebar-item ${sidebarActive === 'jobs' ? 'active' : ''}`}

            onClick={() => handleSidebarSelect('jobs')}

          >

            <Briefcase size={16} />

            <span>Jobs</span>

          </button>

          <button

            type="button"

            className={`sidebar-item ${sidebarActive === 'quotes' ? 'active' : ''}`}

            onClick={() => handleSidebarSelect('quotes')}

          >

            <FileCheck size={16} />

            <span>Quotations</span>

          </button>

          <button

            type="button"

            className={`sidebar-item ${sidebarActive === 'submit' ? 'active' : ''}`}

            onClick={() => handleSidebarSelect('submit')}

          >

            <Send size={16} />

            <span>Submit Request</span>

          </button>

          <button

            type="button"

            className={`sidebar-item ${sidebarActive === 'notifications' ? 'active' : ''}`}

            onClick={() => handleSidebarSelect('notifications')}

          >

            <Bell size={16} />

            <span>Notifications</span>

            {unreadCount > 0 && <span className="sidebar-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}

          </button>



            <div className="sidebar-section">Resources</div>

            <div className="sidebar-card">

              <button type="button" className="sidebar-link" onClick={() => window.location.assign('/portal#home')}>

                <div className="sidebar-link-left">

                  <div className="sidebar-link-icon"><LifeBuoy size={14} /></div>

                  <div>

                    <div className="sidebar-link-title">Help Center</div>

                    <div className="sidebar-link-sub">Public portal home</div>

                  </div>

                </div>

                <ExternalLink size={14} />

              </button>

              <button type="button" className="sidebar-link" onClick={() => window.location.assign('/portal#kb')}>

                <div className="sidebar-link-left">

                  <div className="sidebar-link-icon"><BookOpen size={14} /></div>

                <div>

                  <div className="sidebar-link-title">Knowledge Base</div>

                  <div className="sidebar-link-sub">Guides & FAQs</div>

                </div>

              </div>

              <ExternalLink size={14} />

            </button>

            <button type="button" className="sidebar-link" onClick={() => window.location.assign('/portal#check')}>

              <div className="sidebar-link-left">

                <div className="sidebar-link-icon"><Search size={14} /></div>

                <div>

                  <div className="sidebar-link-title">Track a Ticket</div>

                  <div className="sidebar-link-sub">Public tracker</div>

                </div>

              </div>

              <ExternalLink size={14} />

            </button>

            <button type="button" className="sidebar-link" onClick={() => window.location.assign('/portal#forums')}>

              <div className="sidebar-link-left">

                <div className="sidebar-link-icon"><MessageSquare size={14} /></div>

                <div>

                  <div className="sidebar-link-title">Community Forum</div>

                  <div className="sidebar-link-sub">Ask the community</div>

                </div>

              </div>

              <ExternalLink size={14} />

            </button>

          </div>



          <div className="sidebar-card sidebar-help">

            <div className="sidebar-help-title">

              <LifeBuoy size={14} /> Need help fast?

            </div>

            <div className="sidebar-help-text">

              Support hours: MonFri, 08:0017:00 CAT

            </div>

              <div className="sidebar-help-row">

                <span>Email</span>

                <div className="sidebar-help-actions">

                  <a href="mailto:support@fiscalsupportservices.com">support@fiscalsupportservices.com</a>

                  <button

                    type="button"

                    className="sidebar-help-copy"

                    onClick={() => handleCopy('support@fiscalsupportservices.com')}

                    aria-label="Copy support email"

                  >

                    <Copy size={12} />

                  </button>

                </div>

              </div>

            <div className="sidebar-help-row">

              <span>Phone</span>

              <a href="tel:+263242700000">+263 242 700 000</a>

            </div>

          </div>

        </aside>



        <div className="portal-main">

          <nav className="nav">

            <div className="nav-brand">

              <div className={`nav-logo ${logoOk ? 'has-logo' : 'fallback'}`}>

                {logoOk ? (
                  <img src={fssLogo} alt="Fiscal Support Services" onError={() => setLogoOk(false)} />
                ) : (
                  <span>FSS</span>
                )}

              </div>

              <div>

                <div className="nav-name">Fiscal Support Services</div>

                <div className="nav-sub">Helpdesk System</div>

              </div>

            </div>

            <div className="nav-badge">

              <div className="nav-pulse"></div>

              Client Portal

            </div>

            <div className="nav-right">

              <button type="button" className="nav-avatar" onClick={() => navigate('/profile')} aria-label="Open profile">
                <img
                  src={avatarSrc}
                  alt="Profile"
                  onError={() => {
                    if (avatarUrl && avatarOk) setAvatarOk(false);
                  }}
                />
              </button>

              <button className="btn-outline" onClick={handleLogout}>

                <LogOut size={14} /> Logout

              </button>

            </div>

          </nav>



          <div className="wrap">

        <div className="hero">

          <div className="hero-grid">

            <div className="hero-left">

              <div className="hero-eyebrow">

                <div className="nav-pulse"></div>

                Active Account

              </div>

              <div className="hero-company">

                {client?.company_name || client?.name || user?.username}

                <br />

                <span> Your Service Dashboard</span>

              </div>

              <div className="hero-desc">

                Track your tickets, monitor jobs, and review quotations  all in one place.

              </div>

              <div className="hero-meta">

                <div className="hero-meta-item">

                  <Mail size={12} />

                  {client?.email || user?.email || 'N/A'}

                </div>

                <div className="hero-meta-item">

                  <Hash size={12} />

                  TIN: {client?.tin_number || ''}

                </div>

                <div className="hero-meta-item">

                  <Phone size={12} />

                  {client?.phone || ''}

                </div>

              </div>

              <div className="hero-actions">

                <button className="hero-btn primary" onClick={() => setSection('submit')}>

                  <Send size={14} /> Submit Request

                </button>

                <button className="hero-btn ghost" onClick={() => setSection('tickets')}>

                  <Ticket size={14} /> View Tickets

                </button>

                <button className="hero-btn ghost" onClick={() => handleSidebarSelect('notifications')}>

                  <Bell size={14} /> Notifications

                </button>

              </div>

            </div>

            <div className="hero-right">

              <div className="hero-panel">

                <div className="hero-panel-header">

                  <div className="hero-panel-title">Account Snapshot</div>

                  <span className="hero-panel-chip">Live</span>

                </div>

                <div className="hero-panel-grid">

                  <div className="hero-mini">

                    <div className="hero-mini-label">Open Tickets</div>

                    <div className="hero-mini-value">{ticketOpenCount}</div>

                    <div className="hero-mini-sub">{ticketEscalatedCount} escalated</div>

                  </div>

                  <div className="hero-mini">

                    <div className="hero-mini-label">Active Jobs</div>

                    <div className="hero-mini-value">{jobInProgressCount}</div>

                    <div className="hero-mini-sub">{counts?.jobs || 0} total jobs</div>

                  </div>

                  <div className="hero-mini">

                    <div className="hero-mini-label">Quotes Pending</div>

                    <div className="hero-mini-value">{quotePendingCount}</div>

                    <div className="hero-mini-sub">{counts?.quotations || 0} total quotes</div>

                  </div>

                  <div className="hero-mini">

                    <div className="hero-mini-label">Tickets Total</div>

                    <div className="hero-mini-value">{counts?.tickets || 0}</div>

                    <div className="hero-mini-sub">All time</div>

                  </div>

                </div>

                <div className="hero-panel-foot">

                  <span>Updated instantly as your requests change.</span>

                </div>

              </div>

            </div>

          </div>

        </div>



        <div className="stats-grid">

          <div className="stats-row">

            <div className="stat-card" onClick={() => setSection('tickets')}>

              <div className="stat-card-top">

                <div className="stat-icon">

                  <Ticket size={16} color="#4ade80" />

                </div>

                <div className="stat-label">Tickets</div>

              </div>

              <div className="stat-num">{counts?.tickets || 0}</div>

              <div className="stat-sub">

                <span className="stat-sub-dot" style={{ background: '#60a5fa' }} />

                {ticketOpenCount} open · {ticketEscalatedCount} escalated

              </div>

            </div>

            <div className="stat-card" onClick={() => setSection('jobs')}>

              <div className="stat-card-top">

                <div className="stat-icon">

                  <Briefcase size={16} color="#4ade80" />

                </div>

                <div className="stat-label">Jobs</div>

              </div>

              <div className="stat-num">{counts?.jobs || 0}</div>

              <div className="stat-sub">

                <span className="stat-sub-dot" style={{ background: '#22c55e' }} />

                {jobInProgressCount} in progress

              </div>

            </div>

            <div className="stat-card" onClick={() => setSection('quotes')}>

              <div className="stat-card-top">

                <div className="stat-icon">

                  <FileCheck size={16} color="#4ade80" />

                </div>

                <div className="stat-label">Quotations</div>

              </div>

              <div className="stat-num">{counts?.quotations || 0}</div>

              <div className="stat-sub">

                <span className="stat-sub-dot" style={{ background: '#fbbf24' }} />

                {quotePendingCount} pending approval

              </div>

            </div>

          </div>

          <div className="stats-side">

            <div className="support-card">

              <div className="support-head">

                <div>

                  <div className="support-title">Service Health</div>

                  <div className="support-sub">Updated {lastUpdateLabel}</div>

                </div>

                <span className={`support-pill ${ticketEscalatedCount > 0 ? 'warn' : 'ok'}`}>

                  {ticketEscalatedCount > 0 ? 'Needs Attention' : 'Stable'}

                </span>

              </div>

              <div className="support-row">

                <div className="support-label">Open tickets</div>

                <div className="support-bar">

                  <span className="support-fill blue" style={{ width: `${ticketOpenPct}%` }} />

                </div>

                <div className="support-value">{ticketOpenCount}</div>

              </div>

              <div className="support-row">

                <div className="support-label">Jobs in progress</div>

                <div className="support-bar">

                  <span className="support-fill green" style={{ width: `${jobInProgressPct}%` }} />

                </div>

                <div className="support-value">{jobInProgressCount}</div>

              </div>

              <div className="support-row">

                <div className="support-label">Quotes pending</div>

                <div className="support-bar">

                  <span className="support-fill amber" style={{ width: `${quotePendingPct}%` }} />

                </div>

                <div className="support-value">{quotePendingCount}</div>

              </div>

              <div className="support-foot">

                {ticketDoneCount} resolved · {jobDoneCount} completed · {quoteDoneCount} approved

              </div>

            </div>

          </div>

        </div>



        <div className="insight-grid">

          <div className="insight-card highlight">

            <div className="insight-badge">

              <span className="pulse-dot"></span>

              Account Pulse

            </div>

            <div className="insight-title">Support overview</div>

            <div className="insight-sub">{actionSummary}</div>

            <div className="insight-metrics">

              <div className="metric">

                <div className="metric-label">Open Tickets</div>

                <div className="metric-value">{ticketOpenCount}</div>

              </div>

              <div className="metric">

                <div className="metric-label">Jobs In Progress</div>

                <div className="metric-value">{jobInProgressCount}</div>

              </div>

              <div className="metric">

                <div className="metric-label">Pending Quotes</div>

                <div className="metric-value">{quotePendingCount}</div>

              </div>

            </div>

            <div className="insight-note">{attentionSummary}</div>

            <div className="insight-actions">

              <button className="insight-btn primary" onClick={() => setSection('submit')}>

                <Send size={14} /> New Request

              </button>

              <button className="insight-btn ghost" onClick={() => setSection('tickets')}>

                <Ticket size={14} /> View Tickets

              </button>

            </div>

          </div>

          <div className="insight-card">

            <div className="insight-heading">Quick Actions</div>

            <div className="quick-grid">

              <button className="quick-tile" onClick={() => setSection('submit')}>

                <div className="quick-left">

                  <div className="quick-icon">

                    <Send size={14} />

                  </div>

                  <div>

                    <div className="quick-title">Submit Request</div>

                    <div className="quick-sub">Open a new ticket</div>

                  </div>

                </div>

                <ArrowUpRight size={14} />

              </button>

              <button className="quick-tile" onClick={() => setSection('tickets')}>

                <div className="quick-left">

                  <div className="quick-icon">

                    <Ticket size={14} />

                  </div>

                  <div>

                    <div className="quick-title">My Tickets</div>

                    <div className="quick-sub">Track updates</div>

                  </div>

                </div>

                <ArrowUpRight size={14} />

              </button>

              <button className="quick-tile" onClick={() => setSection('jobs')}>

                <div className="quick-left">

                  <div className="quick-icon">

                    <Briefcase size={14} />

                  </div>

                  <div>

                    <div className="quick-title">My Jobs</div>

                    <div className="quick-sub">See job status</div>

                  </div>

                </div>

                <ArrowUpRight size={14} />

              </button>

              <button className="quick-tile" onClick={() => setSection('quotes')}>

                <div className="quick-left">

                  <div className="quick-icon">

                    <FileCheck size={14} />

                  </div>

                  <div>

                    <div className="quick-title">Quotations</div>

                    <div className="quick-sub">Review pricing</div>

                  </div>

                </div>

                <ArrowUpRight size={14} />

              </button>

            </div>

          </div>

        </div>



        <div className="activity-grid">

          <div className="activity-card">

            <div className="activity-head">

              <div>

                <div className="card-title">Recent Activity</div>

                <div className="card-sub">Latest tickets, jobs, and quotations.</div>

              </div>

              <button className="activity-link" onClick={() => setSection('tickets')}>View all</button>

            </div>

            {activityItems.length === 0 ? (

              <div className="empty">No recent activity yet.</div>

            ) : (

              <div className="activity-list">

                {activityItems.map((item) => {

                  const Icon = item.type === 'job' ? Briefcase : item.type === 'quote' ? FileCheck : Ticket;

                  return (

                    <button key={item.id} className="activity-item" onClick={() => setSection(item.section)}>

                      <div className="activity-icon">

                        <Icon size={14} />

                      </div>

                      <div className="activity-body">

                        <div className="activity-title">{item.title}</div>

                        <div className="activity-meta">{item.meta}</div>

                      </div>

                      <div className="activity-right">

                        <span className={`pill ${statusPillClass(item.status)}`}>{toTitle(item.status)}</span>

                        <div className="activity-time">{item.time ? formatRelativeTime(item.time) : ''}</div>

                      </div>

                    </button>

                  );

                })}

              </div>

            )}

          </div>

          <div className="activity-card">

            <div className="activity-head">

              <div>

                <div className="card-title">Next Steps</div>

                <div className="card-sub">Recommended actions to keep things moving.</div>

              </div>

            </div>

            <div className="next-list">

              <div className="next-item">

                <div className="next-icon green">

                  <CheckCircle size={14} />

                </div>

                <div>

                  <div className="next-title">Keep details updated</div>

                  <div className="next-sub">Add screenshots or files to speed up diagnosis.</div>

                </div>

              </div>

              <div className="next-item">

                <div className="next-icon amber">

                  <AlertTriangle size={14} />

                </div>

                <div>

                  <div className="next-title">Watch escalations</div>

                  <div className="next-sub">{attentionSummary}</div>

                </div>

              </div>

              <div className="next-item">

                <div className="next-icon blue">

                  <Clock size={14} />

                </div>

                <div>

                  <div className="next-title">Expect updates soon</div>

                  <div className="next-sub">Most tickets receive updates within a few business hours.</div>

                </div>

              </div>

            </div>

          </div>

        </div>



        <div className="main-card">

          <div className="tab-row">

            <button className={`tab ${activeTab === 'tickets' ? 'on' : ''}`} onClick={() => setSection('tickets')}>

              <Ticket size={13} /> Tickets <span className="tab-count">{counts?.tickets || 0}</span>

            </button>

            <button className={`tab ${activeTab === 'jobs' ? 'on' : ''}`} onClick={() => setSection('jobs')}>

              <Briefcase size={13} /> Jobs <span className="tab-count">{counts?.jobs || 0}</span>

            </button>

            <button className={`tab ${activeTab === 'quotes' ? 'on' : ''}`} onClick={() => setSection('quotes')}>

              <FileCheck size={13} /> Quotations <span className="tab-count">{counts?.quotations || 0}</span>

            </button>

            <button className={`tab ${activeTab === 'submit' ? 'on' : ''}`} onClick={() => setSection('submit')}>

              <Send size={13} /> Submit Request

            </button>

          </div>



          {activeTab === 'submit' && (

            <div className="portal-submit">

              <div className="portal-submit-header">

                <h3>Submit a Support Request</h3>

                <p>Well use your account details to route and track your request.</p>

              </div>

              {submitSuccess && (

                <div className="portal-submit-success">{submitSuccess}</div>

              )}

              {submitError && (

                <div className="portal-submit-error">{submitError}</div>

              )}

              <form onSubmit={handleSubmitRequest} className="portal-submit-form">

                <div className="portal-grid">

                  <div className="portal-field">

                    <label className="portal-label">Company Name *</label>

                    <input

                      className="portal-input"

                      value={submitForm.company_name}

                      onChange={(e) => handleSubmitChange('company_name', e.target.value)}

                      required

                    />

                  </div>

                  <div className="portal-field">

                    <label className="portal-label">Contact Person</label>

                    <input

                      className="portal-input"

                      value={submitForm.contact_person}

                      onChange={(e) => handleSubmitChange('contact_person', e.target.value)}

                    />

                  </div>

                  <div className="portal-field">

                    <label className="portal-label">Email *</label>

                    <input

                      className="portal-input"

                      type="email"

                      value={submitForm.email}

                      onChange={(e) => handleSubmitChange('email', e.target.value)}

                      required

                    />

                  </div>

                  <div className="portal-field">

                    <label className="portal-label">Phone</label>

                    <input

                      className="portal-input"

                      value={submitForm.phone}

                      onChange={(e) => handleSubmitChange('phone', e.target.value)}

                    />

                  </div>

                  <div className="portal-field">

                    <label className="portal-label">Address</label>

                    <input

                      className="portal-input"

                      value={submitForm.address}

                      onChange={(e) => handleSubmitChange('address', e.target.value)}

                    />

                  </div>

                  <div className="portal-field">

                    <label className="portal-label">Region</label>

                    <input

                      className="portal-input"

                      value={submitForm.region}

                      onChange={(e) => handleSubmitChange('region', e.target.value)}

                    />

                  </div>

                </div>

                <div className="portal-grid">

                  <div className="portal-field">

                    <label className="portal-label">Service Type *</label>

                    <select

                      className="portal-input"

                      value={submitForm.service_type}

                      onChange={(e) => handleSubmitChange('service_type', e.target.value)}

                      required

                    >

                      <option value="">Choose a service type...</option>

                      {serviceTypeOptions.map((st) => (

                        <option key={st.id || st.name} value={st.id || st.name}>{st.name}</option>

                      ))}

                    </select>

                  </div>

                  <div className="portal-field">

                    <label className="portal-label">Priority</label>

                    <select

                      className="portal-input"

                      value={submitForm.priority}

                      onChange={(e) => handleSubmitChange('priority', e.target.value)}

                    >

                      <option value="low">Low</option>

                      <option value="medium">Medium</option>

                      <option value="high">High</option>

                      <option value="urgent">Urgent</option>

                    </select>

                  </div>

                </div>

                <div className="portal-field">

                  <label className="portal-label">Subject</label>

                  <input

                    className="portal-input"

                    value={submitForm.subject}

                    onChange={(e) => handleSubmitChange('subject', e.target.value)}

                    placeholder="Brief summary of the issue"

                  />

                </div>

                <div className="portal-field">

                  <label className="portal-label">Message *</label>

                  <textarea

                    className="portal-input portal-textarea"

                    rows={5}

                    value={submitForm.message}

                    onChange={(e) => handleSubmitChange('message', e.target.value)}

                    required

                    placeholder="Describe the issue in detail"

                  />

                </div>

                <div className="portal-submit-actions">

                  <button type="submit" className="portal-submit-btn" disabled={submitLoading}>

                    {submitLoading ? 'Submitting...' : 'Submit Request'}

                  </button>

                </div>

              </form>

            </div>

          )}



          {activeTab === 'tickets' && (

            <div>

              <div className="filter-row">

                {ticketFilters.map((status) => {

                  const isActive = ticketFilter === status;

                  const className = `fchip ${isActive ? 'on' : ''} ${status === 'pending' ? 'amber' : ''} ${status === 'escalated' ? 'red' : ''}`.trim();

                  return (

                    <button key={status} className={className} onClick={() => setTicketFilter(status)}>

                      {status === 'all' ? 'All' : toTitle(status)}

                    </button>

                  );

                })}

              </div>

              <div>

                {filteredTickets.length === 0 ? (

                  <div className="empty">No tickets match this filter.</div>

                ) : (

                  filteredTickets.map((ticket) => {

                    const key = `ticket-${ticket.id}`;

                    const isOpen = expanded[key];

                    const comments = ticketComments[ticket.id] || [];

                    return (

                      <div className="item" key={ticket.id}>

                        <div className="item-row" onClick={() => toggleExpand(key, 'ticket', ticket.id)}>

                          <div className="item-dot" style={{ background: statusDotColor(ticket.status) }}></div>

                          <div className="item-body">

                            <div className="item-title">{ticket.subject || 'Support Ticket'}</div>

                            <div className="item-meta">#{ticket.ticket_number} · {toTitle(ticket.status)} · {toTitle(ticket.priority)}</div>

                          </div>

                        <div className="item-right">

                          <span className={`pill ${statusPillClass(ticket.status)}`}>{toTitle(ticket.status)}</span>

                          <div className="item-time">

                            {getStatusBucket(ticket.status) === 'done' && ticket.solved_at

                              ? formatRelativeTime(ticket.solved_at)

                              : formatRelativeTime(ticket.created_at)}

                          </div>

                          <ChevronDown className={`chevron ${isOpen ? 'open' : ''}`} />

                        </div>

                      </div>

                      {isOpen && (

                        <div className="expand-panel">

                          <div className="expand-grid">

                              <div className="expand-field">

                                <div className="expand-fl">Priority</div>

                                <div className="expand-fv">{toTitle(ticket.priority)}</div>

                              </div>

                              <div className="expand-field">

                                <div className="expand-fl">Status</div>

                                <div className="expand-fv">{toTitle(ticket.status)}</div>

                              </div>

                            <div className="expand-field">

                              <div className="expand-fl">Opened</div>

                              <div className="expand-fv">{formatDate(ticket.created_at)}</div>

                            </div>

                            <div className="expand-field">

                              <div className="expand-fl">Completed</div>

                              <div className="expand-fv">{ticket.solved_at ? formatDate(ticket.solved_at) : ''}</div>

                            </div>

                          </div>

                            {ticket.assigned_to_name && (

                              <>

                                <div className="divider">

                                  <div className="divider-line"></div>

                                  <div className="divider-txt">Assigned Technician</div>

                                  <div className="divider-line"></div>

                                </div>

                                <div className="person-bar">

                                  <div className="person-av" style={{ background: colorForName(ticket.assigned_to_name) }}>{initials(ticket.assigned_to_name)}</div>

                                  <div className="person-inf">

                                    <div className="person-name">{ticket.assigned_to_name}</div>

                                    <div className="person-role">Assigned Technician</div>

                                  </div>

                                </div>

                              </>

                            )}

                            <div className="divider">

                              <div className="divider-line"></div>

                              <div className="divider-txt">Follow-up Thread</div>

                              <div className="divider-line"></div>

                            </div>

                            <div className="fu-area">

                              <div className="fu-label">Follow-up · {ticket.ticket_number}</div>

                              <div className="fu-thread">

                                {comments.length === 0 ? (

                                  <div className="fu-empty">No messages yet  send a follow-up below.</div>

                                ) : (

                                  comments.filter(Boolean).map((comment) => {

                                    const isClient = comment.author === user?.id || comment.author_role === 'user';

                                    return (

                                      <div key={comment.id} className={`fu-msg ${isClient ? 'client' : 'staff'}`}>

                                        <div className="fu-who">{comment.author_name || 'Support'} · {formatRelativeTime(comment.created_at)}</div>

                                        {comment.content}

                                      </div>

                                    );

                                  })

                                )}

                              </div>

                              <div className="fu-compose">

                                <textarea

                                  className="fu-input"

                                  rows={2}

                                  placeholder="Type your follow-up message..."

                                  value={drafts[key] || ''}

                                  onChange={(e) => handleDraftChange(key, e.target.value)}

                                />

                                <button

                                  className="fu-send"

                                  onClick={() => handleSend('ticket', ticket.id)}

                                  disabled={sending[key]}

                                >

                                  {sending[key] ? 'Sending...' : 'Send'}

                                </button>

                              </div>

                            </div>

                          </div>

                        )}

                      </div>

                    );

                  })

                )}

              </div>

            </div>

          )}



          {activeTab === 'jobs' && (

            <div>

              <div className="filter-row">

                {jobFilters.map((status) => {

                  const isActive = jobFilter === status;

                  const className = `fchip ${isActive ? 'on' : ''} ${status === 'pending' ? 'amber' : ''} ${status === 'complete' ? 'green' : ''}`.trim();

                  return (

                    <button key={status} className={className} onClick={() => setJobFilter(status)}>

                      {status === 'all' ? 'All' : toTitle(status)}

                    </button>

                  );

                })}

              </div>

              <div>

                {filteredJobs.length === 0 ? (

                  <div className="empty">No jobs match this filter.</div>

                ) : (

                  filteredJobs.map((job) => {

                    const key = `job-${job.id}`;

                    const isOpen = expanded[key];

                    const comments = jobComments[job.id] || [];

                    return (

                      <div className="item" key={job.id}>

                        <div className="item-row" onClick={() => toggleExpand(key, 'job', job.id)}>

                          <div className="item-dot" style={{ background: statusDotColor(job.status) }}></div>

                          <div className="item-body">

                            <div className="item-title">{job.fault_type || 'Job Card'}</div>

                            <div className="item-meta">#{job.job_number} · {toTitle(job.status)} · {job.assigned_technician_name || 'Unassigned'}</div>

                          </div>

                        <div className="item-right">

                          <span className={`pill ${statusPillClass(job.status)}`}>{toTitle(job.status)}</span>

                          <div className="item-time">

                            {getStatusBucket(job.status) === 'done' && job.completed_at

                              ? formatDate(job.completed_at)

                              : (job.booking_date || formatDate(job.created_at))}

                          </div>

                          <ChevronDown className={`chevron ${isOpen ? 'open' : ''}`} />

                        </div>

                      </div>

                      {isOpen && (

                        <div className="expand-panel">

                          <div className="expand-grid">

                              <div className="expand-field">

                                <div className="expand-fl">Status</div>

                                <div className="expand-fv">{toTitle(job.status)}</div>

                              </div>

                              <div className="expand-field">

                                <div className="expand-fl">Job Number</div>

                                <div className="expand-fv">{job.job_number}</div>

                              </div>

                            <div className="expand-field">

                              <div className="expand-fl">Date</div>

                              <div className="expand-fv">{job.booking_date || formatDate(job.created_at)}</div>

                            </div>

                            <div className="expand-field">

                              <div className="expand-fl">Completed</div>

                              <div className="expand-fv">{job.completed_at ? formatDate(job.completed_at) : ''}</div>

                            </div>

                            <div className="expand-field">

                              <div className="expand-fl">Resolution</div>

                              <div className="expand-fv">

                                {job.resolution_date

                                  ? `${formatDate(job.resolution_date)}${job.resolution_time ? ` · ${job.resolution_time}` : ''}`

                                  : ''}

                              </div>

                            </div>

                          </div>

                            {job.assigned_technician_name && (

                              <>

                                <div className="divider">

                                  <div className="divider-line"></div>

                                  <div className="divider-txt">Assigned Technician</div>

                                  <div className="divider-line"></div>

                                </div>

                                <div className="person-bar">

                                  <div className="person-av" style={{ background: colorForName(job.assigned_technician_name) }}>{initials(job.assigned_technician_name)}</div>

                                  <div className="person-inf">

                                    <div className="person-name">{job.assigned_technician_name}</div>

                                    <div className="person-role">Assigned Technician</div>

                                  </div>

                                </div>

                              </>

                            )}

                            <div className="divider">

                              <div className="divider-line"></div>

                              <div className="divider-txt">Follow-up Thread</div>

                              <div className="divider-line"></div>

                            </div>

                            <div className="fu-area">

                              <div className="fu-label">Follow-up · {job.job_number}</div>

                              <div className="fu-thread">

                                {comments.length === 0 ? (

                                  <div className="fu-empty">No messages yet  send a follow-up below.</div>

                                ) : (

                                  comments.filter(Boolean).map((comment) => {

                                    const isClient = comment.engineer === user?.id;

                                    return (

                                      <div key={comment.id} className={`fu-msg ${isClient ? 'client' : 'staff'}`}>

                                        <div className="fu-who">{comment.engineer_name || 'Support'} · {formatRelativeTime(comment.created_at)}</div>

                                        {comment.comment}

                                      </div>

                                    );

                                  })

                                )}

                              </div>

                              <div className="fu-compose">

                                <textarea

                                  className="fu-input"

                                  rows={2}

                                  placeholder="Type your follow-up message..."

                                  value={drafts[key] || ''}

                                  onChange={(e) => handleDraftChange(key, e.target.value)}

                                />

                                <button

                                  className="fu-send"

                                  onClick={() => handleSend('job', job.id)}

                                  disabled={sending[key]}

                                >

                                  {sending[key] ? 'Sending...' : 'Send'}

                                </button>

                              </div>

                            </div>

                          </div>

                        )}

                      </div>

                    );

                  })

                )}

              </div>

            </div>

          )}



          {activeTab === 'quotes' && (

            <div>

              <div className="filter-row">

                {quoteFilters.map((status) => {

                  const isActive = quoteFilter === status;

                  const className = `fchip ${isActive ? 'on' : ''} ${status === 'pending' ? 'amber' : ''} ${status === 'expired' ? 'red' : ''}`.trim();

                  return (

                    <button key={status} className={className} onClick={() => setQuoteFilter(status)}>

                      {status === 'all' ? 'All' : toTitle(status)}

                    </button>

                  );

                })}

              </div>

              <div>

                {filteredQuotes.length === 0 ? (

                  <div className="empty">No quotations match this filter.</div>

                ) : (

                  filteredQuotes.map((quote) => {

                    const key = `quote-${quote.id}`;

                    const isOpen = expanded[key];

                    const detail = quoteDetails[quote.id];

                    const isQuoteLoading = quoteLoading[quote.id];

                    const isPdfLoading = quotePdfLoading[quote.id];

                    const lineItems = Array.isArray(detail?.line_items) ? detail.line_items : [];

                    const subtotal = Number(detail?.subtotal || 0);

                    const vatAmount = Number(detail?.vat_amount || 0);

                    const total = Number(detail?.total_amount || 0);

                    const currency = detail?.currency || quote.currency || 'USD';

                    return (

                      <div className="item" key={quote.id}>

                        <div className="item-row" onClick={() => toggleExpand(key, 'quote', quote.id)}>

                          <div className="item-dot" style={{ background: statusDotColor(quote.status) }}></div>

                          <div className="item-body">

                            <div className="item-title">{quote.reference || `Quotation ${quote.id}`}</div>

                            <div className="item-meta">{quote.currency} {quote.total_amount} · {toTitle(quote.status)}</div>

                          </div>

                          <div className="item-right">

                            <span className={`pill ${statusPillClass(quote.status)}`}>{toTitle(quote.status)}</span>

                            <div className="item-time">{quote.sent_at ? formatDate(quote.sent_at) : formatDate(quote.created_at)}</div>

                            <ChevronDown className={`chevron ${isOpen ? 'open' : ''}`} />

                          </div>

                        </div>

                        {isOpen && (

                          <div className="expand-panel">

                            <div className="expand-grid">

                              <div className="expand-field">

                                <div className="expand-fl">Amount</div>

                                <div className="expand-fv">{quote.currency} {quote.total_amount}</div>

                              </div>

                              <div className="expand-field">

                                <div className="expand-fl">Status</div>

                                <div className="expand-fv">{toTitle(quote.status)}</div>

                              </div>

                              <div className="expand-field">

                                <div className="expand-fl">Sent</div>

                                <div className="expand-fv">{quote.sent_at ? formatDate(quote.sent_at) : formatDate(quote.created_at)}</div>

                              </div>

                            </div>

                            <div className="quote-actions" onClick={(e) => e.stopPropagation()}>

                              <button

                                type="button"

                                className="quote-btn primary"

                                onClick={(e) => { e.stopPropagation(); handleQuotePdf(quote, 'view'); }}

                                disabled={isPdfLoading}

                              >

                                <ExternalLink size={12} />

                                {isPdfLoading ? 'Working' : 'View PDF'}

                              </button>

                              <button

                                type="button"

                                className="quote-btn"

                                onClick={(e) => { e.stopPropagation(); handleQuotePdf(quote, 'download'); }}

                                disabled={isPdfLoading}

                              >

                                <Download size={12} />

                                Download

                              </button>

                              <button

                                type="button"

                                className="quote-btn"

                                onClick={(e) => { e.stopPropagation(); handleQuotePdf(quote, 'print'); }}

                                disabled={isPdfLoading}

                              >

                                <Printer size={12} />

                                Print

                              </button>

                            </div>

                            {isQuoteLoading ? (

                              <div className="quote-loading">Loading quotation template</div>

                            ) : detail ? (

                              <div className="quote-template">

                                <div className="quote-template-head">

                                  <div>

                                    <div className="quote-template-ref">

                                      {detail.reference || `QT-${detail.id}`}

                                    </div>

                                    <div className="quote-template-sub">

                                      Issued {formatDate(detail.created_at)} · {currency} {total.toFixed(2)}

                                    </div>

                                  </div>

                                  <span className={`pill ${statusPillClass(detail.status)}`}>{toTitle(detail.status)}</span>

                                </div>

                                <div className="quote-template-grid">

                                  <div className="quote-template-block">

                                    <div className="quote-template-label">Bill To</div>

                                    <div className="quote-template-value">{detail.client_name || client?.company_name || client?.name || 'Client'}</div>

                                    {detail.client_email && <div className="quote-template-sub">{detail.client_email}</div>}

                                    {detail.client_phone && <div className="quote-template-sub">{detail.client_phone}</div>}

                                    {detail.client_address && <div className="quote-template-sub">{detail.client_address}</div>}

                                  </div>

                                  <div className="quote-template-block">

                                    <div className="quote-template-label">Details</div>

                                    <div className="quote-template-value">Currency · {currency || ''}</div>

                                    <div className="quote-template-sub">Valid until · {detail.valid_until ? formatDate(detail.valid_until) : 'On request'}</div>

                                    {detail.sent_at && <div className="quote-template-sub">Sent · {formatDate(detail.sent_at)}</div>}

                                  </div>

                                  {(detail.company_name || detail.company_email || detail.company_phone || detail.company_address) && (

                                    <div className="quote-template-block">

                                      <div className="quote-template-label">From</div>

                                      <div className="quote-template-value">{detail.company_name || 'Fiscal Support Services'}</div>

                                      {detail.company_email && <div className="quote-template-sub">{detail.company_email}</div>}

                                      {detail.company_phone && <div className="quote-template-sub">{detail.company_phone}</div>}

                                      {detail.company_address && <div className="quote-template-sub">{detail.company_address}</div>}

                                    </div>

                                  )}

                                </div>

                                {lineItems.length > 0 ? (

                                  <table className="quote-table">

                                    <thead>

                                      <tr>

                                        <th>Description</th>

                                        <th className="num">Qty</th>

                                        <th className="num">Unit</th>

                                        <th className="num">Disc%</th>

                                        <th className="num">Amount</th>

                                      </tr>

                                    </thead>

                                    <tbody>

                                      {lineItems.map((item, idx) => {

                                        const qty = parseFloat(item.quantity || 1);

                                        const price = parseFloat(item.unit_price || 0);

                                        const disc = parseFloat(item.discount || 0);

                                        const amount = qty * price * (1 - disc / 100);

                                        return (

                                          <tr key={`${quote.id}-line-${idx}`}>

                                            <td>{item.description || 'Service item'}</td>

                                            <td className="num">{qty}</td>

                                            <td className="num">{price.toFixed(2)}</td>

                                            <td className="num">{disc}%</td>

                                            <td className="num">{amount.toFixed(2)}</td>

                                          </tr>

                                        );

                                      })}

                                    </tbody>

                                  </table>

                                ) : (

                                  <div className="quote-empty">Line items will appear here once added.</div>

                                )}

                                <div className="quote-total">

                                  <div className="quote-total-box">

                                    <div className="quote-total-row">

                                      <span>Subtotal</span>

                                      <span>{currency} {subtotal.toFixed(2)}</span>

                                    </div>

                                    <div className="quote-total-row">

                                      <span>VAT ({detail.vat_rate || 0}%)</span>

                                      <span>{currency} {vatAmount.toFixed(2)}</span>

                                    </div>

                                    <div className="quote-total-row total">

                                      <strong>Total</strong>

                                      <strong>{currency} {total.toFixed(2)}</strong>

                                    </div>

                                  </div>

                                </div>

                                {(detail.company_bank_details || detail.notes || detail.terms) && (

                                  <div className="quote-notes">

                                    {detail.company_bank_details && (

                                      <div><strong>Banking Details:</strong> <span style={{ whiteSpace: 'pre-line' }}>{detail.company_bank_details}</span></div>

                                    )}

                                    {detail.notes && (

                                      <div><strong>Notes:</strong> {detail.notes}</div>

                                    )}

                                    {detail.terms && (

                                      <div><strong>Terms:</strong> {detail.terms}</div>

                                    )}

                                  </div>

                                )}

                              </div>

                            ) : (

                              <div className="quote-loading">Quotation details are unavailable right now.</div>

                            )}

                          </div>

                        )}

                      </div>

                    );

                  })

                )}

              </div>

            </div>

          )}

        </div>



        <div className="people-grid">

          <div className="people-card full">

            <div className="sec-title">

              <div className="sec-icon"><Users size={12} color="#4ade80" /></div>

              Technicians

            </div>

            <div className="sec-sub">
              {(technicians_helped || []).length > 0
                ? `${technicians_helped.length} technician${technicians_helped.length === 1 ? '' : 's'} assisted you`
                : 'No technicians recorded yet.'}
            </div>

            <div className="av-list">

              {(technicians_helped || []).length === 0 ? (

                <div className="fu-empty">No technicians recorded yet.</div>

              ) : (

                technicians_helped.map((name) => (

                  <div className="av-chip" key={name}>

                    <div className="av-circle" style={{ background: colorForName(name) }}>{initials(name)}</div>

                    {name}

                  </div>

                ))

              )}

            </div>

          </div>

        </div>

          </div>

        </div>

      </div>



      <ConfirmDialog

        open={logoutOpen}

        title="Sign out?"

        message="You will be logged out of the client portal."

        confirmText="Sign out"

        cancelText="Stay logged in"

        onConfirm={confirmLogout}

        onCancel={() => setLogoutOpen(false)}

      />



      <div className={`toast ${toast ? 'show' : ''}`}>{toast}</div>

    </div>

  );

};

