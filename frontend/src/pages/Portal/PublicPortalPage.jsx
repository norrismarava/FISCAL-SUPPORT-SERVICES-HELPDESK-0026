import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import axios from 'axios';
import {
  Search, Ticket, HelpCircle, Send, CheckCircle, AlertTriangle,
  Clock, ChevronDown, ChevronUp, BookOpen, MessageSquare, X, ArrowRight,
  Star, ThumbsUp, ThumbsDown, FolderOpen, FileText, Home,
  Megaphone, Users, ArrowUpRight, Bell, ChevronRight,
  Lightbulb, MessageCircle, AlertCircle, Link2, PlusCircle,
  Copy, ArrowUp, Zap, Sparkles, CheckCheck, Globe, MapPin,
  Phone, Heart, Award, Printer, ExternalLink, Hash, Timer,
} from 'lucide-react';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

const STATUS_CFG = {
  pending:    { cls: 'bg-amber-100 text-amber-700 border-amber-200',   dot: 'bg-amber-500',  label: 'Pending' },
  open:       { cls: 'bg-blue-100 text-blue-700 border-blue-200',      dot: 'bg-blue-500',   label: 'Open' },
  reopened:   { cls: 'bg-orange-100 text-orange-700 border-orange-200',dot: 'bg-orange-500', label: 'Reopened' },
  solved:     { cls: 'bg-green-100 text-green-700 border-green-200',   dot: 'bg-green-500',  label: 'Solved' },
  closed:     { cls: 'bg-gray-100 text-gray-500 border-gray-200',      dot: 'bg-gray-400',   label: 'Closed' },
  unassigned: { cls: 'bg-red-100 text-red-700 border-red-200',         dot: 'bg-red-500',    label: 'Unassigned' },
};
const StatusBadge = ({ status }) => {
  const c = STATUS_CFG[status] || STATUS_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{c.label}
    </span>
  );
};

const PRIORITY_CFG = {
  urgent: 'bg-red-100 text-red-700 border-red-200',
  high:   'bg-orange-100 text-orange-700 border-orange-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  low:    'bg-gray-100 text-gray-500 border-gray-200',
};

const ANN_COLORS = {
  maintenance: { bg:'bg-orange-50', border:'border-orange-200', text:'text-orange-700', dot:'bg-orange-400', badge:'bg-orange-100 text-orange-600' },
  feature:     { bg:'bg-blue-50',   border:'border-blue-200',   text:'text-blue-700',   dot:'bg-blue-400',   badge:'bg-blue-100 text-blue-600' },
  support:     { bg:'bg-green-50',  border:'border-green-200',  text:'text-green-700',  dot:'bg-green-400',  badge:'bg-green-100 text-green-600' },
  general:     { bg:'bg-gray-50',   border:'border-gray-200',   text:'text-gray-700',   dot:'bg-gray-400',   badge:'bg-gray-100 text-gray-500' },
};

const FORUM_ICONS = {
  community:    Users,
  integration:  Link2,
  feature:      Lightbulb,
  announcement: Megaphone,
  bug:          AlertCircle,
  tip:          HelpCircle,
  general:      MessageCircle,
};

const POPULAR_CHIPS = [
  'Sage Pastel', 'QuickBooks Online', 'Installation', 'Upgrade',
  'Payroll', 'Backup Error', 'License', 'Network',
];

const readingTime = (text) => {
  if (!text) return 1;
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
};

const INTEGRATIONS = [
  'Sage Pastel','Sage Pastel Express','Sage Evolution','Sage Online',
  'QuickBooks Desktop','QuickBooks Online','Xero','Zoho Books',
  'Odoo','Odoo Online','Manager IO','ERP Next',
  'Meat Matrix POS','HPOS','Palladium','Excel','Other / Not listed',
];

/* ─── Utility: relative time ─────────────────────────────────────────────── */
const relativeTime = (dateStr) => {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

/* ─── Hook: animated count-up ────────────────────────────────────────────── */
const useCountUp = (target, duration = 1800) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!target) return;
    const startTime = performance.now();
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress < 1) requestAnimationFrame(animate);
    };
    const id = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(id);
  }, [target, duration]);
  return count;
};

/* ─── Component: skeleton shimmer ───────────────────────────────────────── */
const SkeletonCard = ({ h = 'h-24', className = '' }) => (
  <div className={`skeleton rounded-2xl ${h} ${className}`} />
);

/* ─── Component: service status banner ──────────────────────────────────── */
const ServiceStatusBanner = () => (
  <div className="bg-green-50 border-b border-green-100 py-1.5 px-4">
    <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 text-xs text-green-700">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
      </span>
      <span className="font-semibold">All Systems Operational</span>
      <span className="text-green-400">·</span>
      <span className="hidden sm:inline text-green-600/70">Support available Mon–Fri, 8am–5pm CAT</span>
    </div>
  </div>
);

/* ─── Component: ticket status timeline ─────────────────────────────────── */
const TICKET_STAGES = [
  { keys: ['pending', 'unassigned'], label: 'Submitted',    icon: CheckCircle },
  { keys: ['open', 'assigned'],      label: 'In Review',    icon: Clock       },
  { keys: ['in_progress','reopened'],label: 'Being Worked', icon: Zap         },
  { keys: ['solved', 'closed'],      label: 'Resolved',     icon: CheckCheck  },
];

const TicketTimeline = ({ status }) => {
  const activeIdx = TICKET_STAGES.findIndex((s) => s.keys.includes(status));
  const idx = activeIdx === -1 ? 0 : activeIdx;
  const pct = (idx / (TICKET_STAGES.length - 1)) * 100;
  return (
    <div className="relative py-2">
      {/* connector */}
      <div className="absolute top-[22px] left-[16px] right-[16px] h-0.5 bg-gray-100 rounded-full">
        <div className="h-full bg-green-500 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <div className="relative flex justify-between">
        {TICKET_STAGES.map((stage, i) => {
          const done = i <= idx;
          return (
            <div key={stage.label} className="flex flex-col items-center gap-1.5" style={{ width: '25%' }}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-500 z-10 ${
                done ? 'bg-green-500 border-green-500 text-white shadow-md shadow-green-200' : 'bg-white border-gray-200 text-gray-400'
              }`}>
                <stage.icon size={15} />
              </div>
              <span className={`text-[10px] font-bold text-center leading-tight ${
                done ? 'text-green-700' : 'text-gray-400'
              }`}>{stage.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const StackIcon = ({ size = 18, cls = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" className={cls}>
    <polygon points="12 2 2 7 12 12 22 7 12 2"/>
    <polyline points="2 17 12 22 22 17"/>
    <polyline points="2 12 12 17 22 12"/>
  </svg>
);

const Breadcrumb = ({ label, onHome }) => (
  <div className="flex items-center gap-1.5 text-xs text-green-300/60 mb-3">
    <button onClick={onHome} className="hover:text-white transition-colors">Home</button>
    <ChevronRight size={11}/><span className="text-white font-semibold">{label}</span>
  </div>
);

const PostTopicModal = ({ categories, onClose, onSubmitted }) => {
  const [form, setForm] = useState({ category: '', title: '', content: '', author_name: '', author_email: '' });
  const [loading, setLoading]  = useState(false);
  const [error, setError]      = useState('');

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.category || !form.title.trim() || !form.author_name.trim() || !form.author_email.trim()) {
      setError('Please fill in all required fields.');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${BASE_URL}/content/forum/topics/`, form);
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to post topic. Please try again.');
    } finally { setLoading(false); }
  };

  const F = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all bg-white';
  const L = 'block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center">
              <MessageCircle size={15} className="text-green-600" />
            </div>
            <h2 className="text-base font-black text-gray-900">Post a Topic</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X size={15}/>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className={L}>Category <span className="text-red-500 normal-case font-normal">*</span></label>
            <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={F} required>
              <option value="">Choose a category…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={L}>Topic Title <span className="text-red-500 normal-case font-normal">*</span></label>
            <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="What's your question or topic?" className={F} required />
          </div>
          <div>
            <label className={L}>Description</label>
            <textarea value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} rows={4}
              placeholder="Provide more detail about your topic…" className={F + ' resize-none'} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={L}>Your Name <span className="text-red-500 normal-case font-normal">*</span></label>
              <input value={form.author_name} onChange={(e) => setForm((f) => ({ ...f, author_name: e.target.value }))} placeholder="Jane Smith" className={F} required />
            </div>
            <div>
              <label className={L}>Email Address <span className="text-red-500 normal-case font-normal">*</span></label>
              <input type="email" value={form.author_email} onChange={(e) => setForm((f) => ({ ...f, author_email: e.target.value }))} placeholder="you@company.com" className={F} required />
            </div>
          </div>
          {error && (
            <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              <AlertTriangle size={13} />{error}
            </div>
          )}
        </form>
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-3">
          <p className="text-xs text-gray-400">Topics are reviewed before publishing.</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">Cancel</button>
            <button type="button" onClick={handleSubmit} disabled={loading}
              className="flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all disabled:opacity-50">
              {loading ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/> Posting…</> : <><Send size={13}/> Post Topic</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ArticleModal = ({ article, category, allFaqs, faqCategories, onClose, onSelectRelated }) => {
  const contentRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [helpful, setHelpful]   = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const mins = readingTime(article.answer);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href + '#article-' + article.id);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };
  const printArticle = () => {
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>${article.question}</title><style>body{font-family:sans-serif;max-width:700px;margin:40px auto;line-height:1.7}h1{font-size:1.3rem}p{color:#374151}</style></head><body><h1>${article.question}</h1><p>${article.answer}</p></body></html>`);
    w.document.close();
    w.print();
  };

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  const handleScroll = () => {
    const el = contentRef.current;
    if (!el) return;
    const pct = el.scrollHeight - el.clientHeight > 0
      ? (el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100 : 100;
    setProgress(Math.min(100, pct));
  };

  const related = useMemo(() =>
    (allFaqs || []).filter((f) => f.id !== article.id && f.category === article.category && f.is_published !== false).slice(0, 3),
    [allFaqs, article.id, article.category]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col animate-modal-in" onClick={(e) => e.stopPropagation()}>
        {/* Scroll progress bar */}
        <div className="h-1 bg-gray-100 rounded-t-2xl overflow-hidden flex-shrink-0">
          <div className="h-1 bg-gradient-to-r from-green-500 to-emerald-400 transition-all duration-150" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div className="flex-1 min-w-0">
            {category && <p className="text-[10px] font-bold text-green-600 uppercase tracking-widest mb-1.5">{category}</p>}
            <h2 className="text-base font-black text-gray-900 leading-snug">{article.question}</h2>
            <div className="flex items-center gap-3 mt-2">
              <span className="flex items-center gap-1 text-[10px] text-gray-400 font-medium">
                <Timer size={9} /> {mins} min read
              </span>
              <button onClick={copyLink}
                className={`flex items-center gap-1 text-[10px] font-semibold transition-all px-1.5 py-0.5 rounded-md ${
                  linkCopied ? 'text-green-600 bg-green-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                }`}>
                <Copy size={9} />{linkCopied ? 'Copied!' : 'Copy link'}
              </button>
              <button onClick={printArticle}
                className="flex items-center gap-1 text-[10px] font-semibold text-gray-400 hover:text-gray-600 hover:bg-gray-100 px-1.5 py-0.5 rounded-md transition-all">
                <Printer size={9} /> Print
              </button>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors flex-shrink-0">
            <X size={15}/>
          </button>
        </div>
        <div ref={contentRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-6 py-5">
          <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{article.answer}</p>

          {/* Related articles */}
          {related.length > 0 && (
            <div className="mt-8 pt-6 border-t border-gray-100">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Related Articles</p>
              <div className="space-y-2">
                {related.map((r) => (
                  <button key={r.id}
                    onClick={() => { onSelectRelated({ faq: r, cat: category }); }}
                    className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl border border-gray-100 hover:border-green-200 hover:bg-green-50/50 text-left transition-all group">
                    <FileText size={12} className="flex-shrink-0 mt-0.5 text-green-500" />
                    <span className="text-xs font-semibold text-green-700 group-hover:text-green-900 leading-snug">{r.question}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {/* Was this helpful */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between gap-4 bg-gray-50/60 rounded-b-2xl flex-shrink-0">
          <div className="flex items-center gap-3">
            <p className="text-xs font-semibold text-gray-500">Was this helpful?</p>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setHelpful('up')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  helpful === 'up' ? 'bg-green-100 text-green-700 border border-green-200' : 'text-gray-400 hover:bg-gray-100 border border-transparent'
                }`}>
                <ThumbsUp size={12} /> Yes
              </button>
              <button onClick={() => setHelpful('down')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  helpful === 'down' ? 'bg-red-100 text-red-600 border border-red-200' : 'text-gray-400 hover:bg-gray-100 border border-transparent'
                }`}>
                <ThumbsDown size={12} /> No
              </button>
            </div>
            {helpful && (
              <span className="text-xs text-gray-400 animate-fade-in">
                {helpful === 'up' ? '🙏 Thank you for your feedback!' : '📝 We\'ll work on improving this.'}
              </span>
            )}
          </div>
          <button onClick={onClose} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-white hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors flex-shrink-0">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export const PublicPortalPage = () => {
  const [tab, setTab] = useState('home');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const allowedTabs = new Set(['home', 'kb', 'forums', 'check', 'submit']);
    const applyHash = () => {
      const next = window.location.hash.replace('#', '').trim();
      if (allowedTabs.has(next)) {
        setTab(next);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  // ── KB state ──
  const [faqCategories, setFaqCategories] = useState([]);
  const [allFaqs, setAllFaqs]             = useState([]);
  const [kbSearch, setKbSearch]           = useState('');
  const [kbLoading, setKbLoading]         = useState(false);
  const [expandedCats, setExpandedCats]   = useState({});
  const [selectedArticle, setSelectedArticle] = useState(null);

  // ── Home state ──
  const [announcements, setAnnouncements] = useState([]);
  const [blogPosts, setBlogPosts]         = useState([]);
  const [homeSearch, setHomeSearch]       = useState('');

  // ── Forums state ──
  const [forumCategories, setForumCategories] = useState([]);
  const [forumsLoading, setForumsLoading]     = useState(false);
  const [forumSearch, setForumSearch]         = useState('');
  const [showPostModal, setShowPostModal]     = useState(false);
  const [expandedForums, setExpandedForums]   = useState({});
  const [postSuccess, setPostSuccess]         = useState(false);

  // ── Track ticket state ──
  const [ticketRef, setTicketRef]       = useState('');
  const [email, setEmail]               = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError]   = useState('');
  const [csatScore, setCsatScore]       = useState(0);
  const [csatFeedback, setCsatFeedback] = useState('');
  const [csatSubmitting, setCsatSubmitting] = useState(false);
  const [csatDone, setCsatDone]         = useState(false);

  // ── Submit form state ──
  const [serviceTypes, setServiceTypes] = useState([]);
  const [services, setServices]         = useState([]);
  const [form, setForm] = useState({
    company_name: '', email: '', phone: '', contact_person: '',
    service_type: '', product: '', integration_type: '',
    region: '', subject: '', message: '',
  });
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitted, setSubmitted]         = useState(null);

  // ── UI state ──
  const [showBackTop, setShowBackTop]           = useState(false);
  const [homeSearchFocused, setHomeSearchFocused] = useState(false);
  const [copied, setCopied]                     = useState(false);
  const [searchIdx, setSearchIdx]               = useState(-1);
  const [recentlyViewed, setRecentlyViewed]     = useState([]);
  const [submitStep, setSubmitStep]             = useState(1);
  const [urgency, setUrgency]                   = useState('');
  const [smartSuggestions, setSmartSuggestions] = useState([]);
  const mainRef = useRef(null);
  const searchInputRef = useRef(null);

  // ── Count-up for hero stats ──
  const kbCount   = useCountUp(allFaqs.length || 50);
  const satCount  = useCountUp(98);
  const respCount = useCountUp(2);

  // ── Back to top listener ──
  const handleMainScroll = useCallback(() => {
    const el = mainRef.current;
    if (el) setShowBackTop(el.scrollTop > 300);
  }, []);

  // ── Auto-save submit form to localStorage ──
  useEffect(() => {
    try {
      const saved = localStorage.getItem('portal_form');
      if (saved) setForm((f) => ({ ...f, ...JSON.parse(saved) }));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem('portal_form', JSON.stringify(form)); } catch {}
  }, [form]);

  // ── Recently viewed: load from localStorage ──
  useEffect(() => {
    try {
      const saved = localStorage.getItem('portal_recent');
      if (saved) setRecentlyViewed(JSON.parse(saved));
    } catch {}
  }, []);

  // ── Open article helper — tracks recently viewed ──
  const openArticle = useCallback((faq, cat) => {
    setSelectedArticle({ faq, cat });
    setRecentlyViewed((prev) => {
      const next = [{ faq, cat }, ...prev.filter((r) => r.faq.id !== faq.id)].slice(0, 5);
      try { localStorage.setItem('portal_recent', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  // ── Smart subject suggestions ──
  useEffect(() => {
    const q = (form.subject || '').trim().toLowerCase();
    if (q.length < 3) { setSmartSuggestions([]); return; }
    const matches = allFaqs
      .filter((f) => f.is_published !== false && (
        f.question.toLowerCase().includes(q) ||
        (f.answer || '').toLowerCase().includes(q)
      ))
      .slice(0, 3);
    setSmartSuggestions(matches);
  }, [form.subject, allFaqs]);

  // ── Live search results (home hero dropdown) ──
  const liveResults = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return allFaqs
      .filter((f) => f.is_published !== false && (
        f.question.toLowerCase().includes(q) ||
        (f.answer || '').toLowerCase().includes(q)
      ))
      .slice(0, 6);
  }, [homeSearch, allFaqs]);

  const loadForums = useCallback(async () => {
    setForumsLoading(true);
    try {
      const r = await axios.get(`${BASE_URL}/content/forum/categories/`);
      setForumCategories(r.data?.results || r.data || []);
    } catch { setForumCategories([]); }
    finally { setForumsLoading(false); }
  }, []);

  const loadKBData = useCallback(async () => {
    setKbLoading(true);
    try {
      const [catR, faqR] = await Promise.all([
        axios.get(`${BASE_URL}/content/faq/categories/`),
        axios.get(`${BASE_URL}/content/faq/?page_size=200`),
      ]);
      setFaqCategories(catR.data?.results || catR.data || []);
      setAllFaqs(faqR.data?.results || faqR.data || []);
    } catch { setFaqCategories([]); setAllFaqs([]); }
    finally { setKbLoading(false); }
  }, []);

  // ── Initial data load ────────────────────────────────────────
  useEffect(() => {
    axios.get(`${BASE_URL}/tickets/service-types/`).then((r) => setServiceTypes(r.data?.results || r.data || [])).catch(() => {});
    axios.get(`${BASE_URL}/content/services/`).then((r) => setServices(r.data?.results || r.data || [])).catch(() => {});
    axios.get(`${BASE_URL}/content/announcements/`).then((r) => setAnnouncements(r.data?.results || r.data || [])).catch(() => {});
    axios.get(`${BASE_URL}/content/blog/posts/`).then((r) => setBlogPosts(r.data?.results || r.data || [])).catch(() => {});
    loadKBData();
    loadForums();
  }, [loadKBData, loadForums]);

  // ── Derived: FAQs grouped by category ───────────────────────
  const faqsByCategory = faqCategories.map((cat) => ({
    ...cat,
    items: allFaqs.filter((f) => f.category === cat.id && f.is_published !== false),
  }));

  const kbSearchResults = kbSearch.trim().length > 1
    ? allFaqs.filter((f) => f.is_published !== false && (
        f.question.toLowerCase().includes(kbSearch.toLowerCase()) ||
        (f.answer || '').toLowerCase().includes(kbSearch.toLowerCase())
      ))
    : [];

  // ── Home search → go to KB ────────────────────────────────
  const handleHomeSearch = (e) => {
    e.preventDefault();
    if (homeSearch.trim()) { setKbSearch(homeSearch); setTab('kb'); }
  };

  // ── Track ticket ──────────────────────────────────────────
  const handleLookup = async (e) => {
    e.preventDefault();
    setLookupError(''); setLookupResult(null); setCsatDone(false); setCsatScore(0); setCsatFeedback('');
    if (!ticketRef.trim() || !email.trim()) { setLookupError('Please enter both ticket number and email address.'); return; }
    setLookupLoading(true);
    try {
      const resp = await axios.get(`${BASE_URL}/tickets/public/status/`, { params: { ticket_ref: ticketRef.trim(), email: email.trim() } });
      setLookupResult(resp.data);
      if (resp.data?.csat_score) setCsatDone(true);
    } catch (err) {
      setLookupError(err?.response?.data?.error || 'No ticket found. Check your ticket number and email address.');
    } finally { setLookupLoading(false); }
  };

  const handleCsatSubmit = async () => {
    if (!csatScore || !lookupResult) return;
    setCsatSubmitting(true);
    try {
      await axios.post(`${BASE_URL}/tickets/public/status/`, { ticket_ref: lookupResult.ticket_number, email: email.trim(), score: csatScore, feedback: csatFeedback });
      setCsatDone(true);
    } catch { alert('Failed to submit rating. Please try again.'); }
    finally { setCsatSubmitting(false); }
  };

  // ── Submit ticket ─────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.company_name.trim() || !form.email.trim() || !form.message.trim()) return;
    setSubmitLoading(true);
    try {
      const resp = await axios.post(`${BASE_URL}/tickets/public/submit/`, { ...form, recaptcha_token: 'skip' });
      setSubmitted(resp.data);
      setForm({ company_name: '', email: '', phone: '', contact_person: '', service_type: '', product: '', integration_type: '', region: '', subject: '', message: '' });
    } catch (err) {
      const d = err?.response?.data;
      alert('Failed to submit: ' + (typeof d === 'string' ? d : JSON.stringify(d) || 'Please try again.'));
    } finally { setSubmitLoading(false); }
  };

  const F = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all bg-white';
  const L = 'block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1.5';
  const HERO = 'bg-gradient-to-br from-[#0d2137] via-[#0f2d4a] to-[#0a3d2e]';

  const NAV = [
    { id: 'home',   Icon: Home,          label: 'Home' },
    { id: 'kb',     Icon: BookOpen,      label: 'Knowledge Base' },
    { id: 'forums', Icon: MessageCircle, label: 'Forums' },
    { id: 'check',  Icon: Search,        label: 'Track Ticket' },
    { id: 'submit', Icon: MessageSquare, label: 'Submit a Ticket' },
  ];

  const forumSearchResults = forumSearch.trim().length > 1
    ? forumCategories.flatMap((cat) =>
        (cat.recent_topics || []).filter((t) =>
          t.title.toLowerCase().includes(forumSearch.toLowerCase())
        ).map((t) => ({ ...t, category_name: cat.name }))
      )
    : [];

  // ── Keyboard nav in hero search dropdown ──
  const handleSearchKeyDown = (e) => {
    if (!liveResults.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchIdx((i) => Math.min(i + 1, liveResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && searchIdx >= 0) {
      e.preventDefault();
      const faq = liveResults[searchIdx];
      openArticle(faq, faqCategories.find((c) => c.id === faq.category)?.name);
      setHomeSearch('');
      setHomeSearchFocused(false);
      setSearchIdx(-1);
    } else if (e.key === 'Escape') {
      setHomeSearchFocused(false);
      setSearchIdx(-1);
    }
  };

  const copyTicketId = () => {
    if (!lookupResult?.ticket_number) return;
    navigator.clipboard.writeText(lookupResult.ticket_number).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col pb-16 md:pb-0" ref={mainRef} onScroll={handleMainScroll}>

      {/* ── Modals ── */}
      {selectedArticle && (
        <ArticleModal
          article={selectedArticle.faq}
          category={selectedArticle.cat}
          allFaqs={allFaqs}
          faqCategories={faqCategories}
          onClose={() => setSelectedArticle(null)}
          onSelectRelated={(a) => setSelectedArticle(a)}
        />
      )}
      {showPostModal && (
        <PostTopicModal
          categories={forumCategories}
          onClose={() => setShowPostModal(false)}
          onSubmitted={() => { setPostSuccess(true); loadForums(); setTimeout(() => setPostSuccess(false), 5000); }}
        />
      )}

      {/* ── Service Status ── */}
      <ServiceStatusBanner />

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between py-3 gap-4">
            <button onClick={() => setTab('home')} className="flex items-center gap-2.5 hover:opacity-80 transition-opacity flex-shrink-0">
              <div className="w-8 h-8 rounded-xl bg-green-600 flex items-center justify-center shadow-sm">
                <Ticket size={15} className="text-white" />
              </div>
              <div className="text-left hidden sm:block">
                <p className="text-sm font-black text-gray-900 leading-none">Fiscal Support Services</p>
                <p className="text-[10px] text-gray-400 leading-none mt-0.5">Client Self-Service Portal</p>
              </div>
            </button>
            <nav className="hidden md:flex items-center gap-1 flex-1 justify-center">
              {NAV.map(({ id, Icon, label }) => (
                <button key={id} onClick={() => setTab(id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all ${tab === id ? 'bg-green-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'}`}>
                  <Icon size={13} />{label}
                </button>
              ))}
            </nav>
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="flex flex-col items-end gap-1">
                <a href="/login" className="flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:text-green-900 px-3 py-2 rounded-xl border border-green-200 hover:bg-green-50 transition-all">
                  Client Login <ArrowRight size={11} />
                </a>
              </div>
              <a href="/register" className="flex items-center gap-1.5 text-xs font-semibold text-white px-3 py-2 rounded-xl bg-green-600 hover:bg-green-700 transition-all shadow-sm">
                Client Register
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* ══ HOME TAB ════════════════════════════════════════════ */}
      {tab === 'home' && (
        <div className="flex-1">
          {/* Hero */}
          <div className={`${HERO} text-white py-16 px-4`}>
            <div className="max-w-3xl mx-auto text-center">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-green-300 mb-5 backdrop-blur-sm">
                <Sparkles size={11} /> World-class support, at your fingertips
              </div>
              <h1 className="text-3xl sm:text-5xl font-black mb-4 tracking-tight leading-tight">Hi, how can we<br className="hidden sm:block" /> help you?</h1>
              <p className="text-green-300/80 text-sm mb-8">Search our knowledge base, track your ticket, or submit a new support request.</p>
              {/* Live search */}
              <div className="relative max-w-xl mx-auto">
                <form onSubmit={handleHomeSearch}>
                  <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10" />
                  <input
                    ref={searchInputRef}
                    value={homeSearch}
                    onChange={(e) => { setHomeSearch(e.target.value); setSearchIdx(-1); }}
                    onFocus={() => setHomeSearchFocused(true)}
                    onBlur={() => setTimeout(() => { setHomeSearchFocused(false); setSearchIdx(-1); }, 200)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Search knowledge base, topics, guides…"
                    className="w-full pl-11 pr-28 py-3.5 rounded-2xl bg-white text-gray-900 text-sm outline-none shadow-lg placeholder-gray-400 focus:ring-2 focus:ring-green-400 transition-all"
                  />
                  <button type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm">
                    Search
                  </button>
                </form>

                {/* Popular chips — shown when input is empty */}
                {!homeSearch && (
                  <div className="flex flex-wrap gap-2 justify-center mt-4">
                    {POPULAR_CHIPS.map((chip) => (
                      <button key={chip}
                        onClick={() => { setHomeSearch(chip); setHomeSearchFocused(true); searchInputRef.current?.focus(); }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/15 border border-white/25 text-white/80 text-xs font-medium hover:bg-white/25 hover:text-white transition-all backdrop-blur-sm">
                        <Hash size={9} className="opacity-60" />{chip}
                      </button>
                    ))}
                  </div>
                )}

                {/* Instant results dropdown with keyboard highlight */}
                {homeSearchFocused && liveResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50 animate-slide-up">
                    <p className="px-4 py-2.5 text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-50 flex items-center justify-between">
                      Quick Results
                      <span className="text-gray-300 font-normal normal-case tracking-normal">↑↓ to navigate</span>
                    </p>
                    {liveResults.map((faq, i) => (
                      <button key={faq.id}
                        onMouseDown={() => { openArticle(faq, faqCategories.find((c) => c.id === faq.category)?.name); setHomeSearch(''); setHomeSearchFocused(false); setSearchIdx(-1); }}
                        onMouseEnter={() => setSearchIdx(i)}
                        className={`w-full flex items-start gap-3 px-4 py-3 border-b border-gray-50 last:border-0 text-left transition-colors group ${
                          searchIdx === i ? 'bg-green-50' : 'hover:bg-green-50/60'
                        }`}>
                        <div className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                          searchIdx === i ? 'bg-green-100' : 'bg-green-50 group-hover:bg-green-100'
                        }`}>
                          <FileText size={11} className="text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800 truncate">{faq.question}</p>
                          <p className="text-xs text-gray-400 truncate">{faqCategories.find((c) => c.id === faq.category)?.name || 'Knowledge Base'}</p>
                        </div>
                        <ArrowRight size={12} className={`flex-shrink-0 mt-1 transition-colors ${
                          searchIdx === i ? 'text-green-500' : 'text-gray-300 group-hover:text-green-400'
                        }`} />
                      </button>
                    ))}
                    <button onMouseDown={() => { setKbSearch(homeSearch); setTab('kb'); setHomeSearchFocused(false); }}
                      className="w-full px-4 py-3 text-xs font-bold text-green-600 hover:bg-green-50 transition-colors text-center border-t border-gray-100">
                      See all results for "{homeSearch}" →
                    </button>
                  </div>
                )}
              </div>

              {/* Animated hero stats */}
              <div className="mt-10 flex items-center justify-center gap-8 sm:gap-14 border-t border-white/10 pt-8">
                {[
                  { count: kbCount,   label: 'KB Articles', suffix: '+' },
                  { count: satCount,  label: 'Satisfaction Rate', suffix: '%' },
                  { count: respCount, label: 'Avg. Response', suffix: 'h' },
                ].map(({ count, label, suffix }) => (
                  <div key={label} className="text-center">
                    <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">{count}{suffix}</p>
                    <p className="text-[11px] text-green-300/60 mt-0.5 font-medium">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-14">

            {/* 3 Action cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                { Icon: BookOpen,      title: 'Browse Knowledge Base', desc: 'Explore how-to guides, FAQs, integration manuals, and best-practice articles.', action: () => setTab('kb'),     color: 'text-green-600',  bg: 'bg-green-50'  },
                { Icon: Search,        title: 'Track Your Ticket',      desc: 'Check the real-time status of an existing support ticket using your reference number.', action: () => setTab('check'),  color: 'text-blue-600',   bg: 'bg-blue-50'   },
                { Icon: MessageSquare, title: 'Submit a Ticket',         desc: 'Describe your issue and our support team will respond as quickly as possible.', action: () => setTab('submit'), color: 'text-purple-600', bg: 'bg-purple-50' },
              ].map((c) => (
                <button key={c.title} onClick={c.action}
                  className="text-left bg-white rounded-2xl border border-gray-100 shadow-sm p-6 hover:shadow-md hover:border-green-200 transition-all group">
                  <div className={`w-11 h-11 rounded-xl ${c.bg} flex items-center justify-center mb-4 group-hover:scale-105 transition-transform`}>
                    <c.Icon size={20} className={c.color} />
                  </div>
                  <h3 className="font-bold text-gray-900 text-sm mb-1.5">{c.title}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed">{c.desc}</p>
                  <div className="flex items-center gap-1 mt-4 text-xs font-semibold text-green-600 group-hover:gap-2 transition-all">
                    Get started <ArrowRight size={11} />
                  </div>
                </button>
              ))}
            </div>

            {/* Knowledge Base preview */}
            {faqsByCategory.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-xl font-black text-gray-900">Knowledge Base</h2>
                  <button onClick={() => setTab('kb')} className="text-xs font-semibold text-green-600 hover:text-green-800 flex items-center gap-1 transition-colors">
                    View all articles <ArrowUpRight size={12} />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {faqsByCategory.slice(0, 3).map((cat) => (
                    <div key={cat.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                      <div className="flex items-center gap-2.5 mb-4">
                        <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center">
                          <StackIcon size={16} cls="text-green-700" />
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 text-sm leading-tight">{cat.name}</p>
                          <p className="text-[11px] text-gray-400">{cat.items.length} article{cat.items.length !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                      <ul className="space-y-2">
                        {cat.items.slice(0, 4).map((faq) => (
                          <li key={faq.id}>
                            <button onClick={() => openArticle(faq, cat.name)}
                              className="text-left text-xs text-green-700 hover:text-green-900 hover:underline flex items-start gap-1.5 w-full leading-snug">
                              <FileText size={10} className="flex-shrink-0 mt-0.5 text-gray-400" />{faq.question}
                            </button>
                          </li>
                        ))}
                      </ul>
                      {cat.items.length > 4 && (
                        <button onClick={() => setTab('kb')} className="mt-3 text-xs text-green-600 hover:text-green-800 font-semibold">
                          View all {cat.items.length} →
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Popular Articles */}
            {(() => {
              const published = blogPosts.filter((p) => p.is_published);
              const articles  = published.length > 0 ? published : allFaqs.filter((f) => f.is_published !== false);
              if (articles.length === 0) return null;
              return (
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-xl font-black text-gray-900">Most Popular Articles</h2>
                    <button onClick={() => setTab('kb')} className="text-xs font-semibold text-green-600 hover:text-green-800 flex items-center gap-1">
                      View all articles <ArrowUpRight size={12} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {articles.slice(0, 6).map((item) => (
                      <button key={item.id}
                        onClick={() => published.length > 0 ? undefined : openArticle(item, faqCategories.find((c) => c.id === item.category)?.name)}
                        className="text-left flex items-start gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:shadow-md hover:border-green-200 transition-all group">
                        <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <FileText size={13} className="text-gray-400 group-hover:text-green-500 transition-colors" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2">{item.title || item.question}</p>
                          {(item.updated_at || item.created_at) && (
                            <p className="text-[11px] text-gray-400 mt-0.5">
                              {new Date(item.updated_at || item.created_at).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Announcements / Trending Topics */}
            {(() => {
              const live = announcements.filter((a) => a.is_published);
              if (live.length > 0) return (
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-xl font-black text-gray-900">Announcements & Updates</h2>
                    <Bell size={15} className="text-gray-400" />
                  </div>
                  <div className="space-y-3">
                    {live.slice(0, 4).map((ann) => {
                      const c = ANN_COLORS[ann.type] || ANN_COLORS.general;
                      return (
                        <div key={ann.id} className={`flex items-start gap-3 rounded-2xl border p-4 ${c.bg} ${c.border}`}>
                          <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${c.dot}`} />
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-bold ${c.text}`}>{ann.title}</p>
                            <p className="text-xs text-gray-600 mt-0.5 leading-relaxed line-clamp-2">{ann.message}</p>
                            {ann.published_at && <p className="text-[10px] text-gray-400 mt-1">{new Date(ann.published_at).toLocaleDateString('en-GB', { weekday:'short', day:'2-digit', month:'short', year:'numeric' })}</p>}
                          </div>
                          <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full flex-shrink-0 ${c.badge}`}>{ann.type}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
              const trending = allFaqs.filter((f) => f.is_published !== false).slice(6, 10);
              if (trending.length === 0) return null;
              return (
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-xl font-black text-gray-900">Trending Topics</h2>
                    <button onClick={() => setTab('kb')} className="text-xs font-semibold text-green-600 hover:text-green-800 flex items-center gap-1">View all <ArrowUpRight size={12} /></button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {trending.map((faq) => (
                      <button key={faq.id} onClick={() => openArticle(faq, faqCategories.find((c) => c.id === faq.category)?.name)}
                        className="text-left flex items-start gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:shadow-md hover:border-green-200 transition-all group">
                        <div className="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <MessageSquare size={12} className="text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 line-clamp-2 leading-snug">{faq.question}</p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{faqCategories.find((c) => c.id === faq.category)?.name || 'General'}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
            {/* Recently Viewed */}
            {recentlyViewed.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                    <Clock size={16} className="text-green-600" /> Recently Viewed
                  </h2>
                  <button onClick={() => { setRecentlyViewed([]); localStorage.removeItem('portal_recent'); }}
                    className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Clear</button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                  {recentlyViewed.map((r) => (
                    <button key={r.faq.id} onClick={() => openArticle(r.faq, r.cat)}
                      className="flex-shrink-0 w-52 text-left bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:shadow-md hover:border-green-200 transition-all group">
                      <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center mb-2.5">
                        <FileText size={11} className="text-green-600" />
                      </div>
                      <p className="text-xs font-semibold text-gray-800 line-clamp-2 leading-snug group-hover:text-green-700 transition-colors">{r.faq.question}</p>
                      {r.cat && <p className="text-[10px] text-gray-400 mt-1 truncate">{r.cat}</p>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Getting Started — shown when no recent views */}
            {recentlyViewed.length === 0 && allFaqs.length > 0 && (
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-100 rounded-3xl p-7">
                <div className="flex items-start gap-4 flex-wrap">
                  <div className="w-12 h-12 rounded-2xl bg-green-100 flex items-center justify-center flex-shrink-0">
                    <Award size={22} className="text-green-700" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black text-gray-900 text-lg leading-tight">New here? Start with these</p>
                    <p className="text-xs text-gray-500 mt-1 mb-4">Handpicked guides to help you get started quickly.</p>
                    <div className="flex flex-wrap gap-2">
                      {allFaqs.filter((f) => f.is_published !== false).slice(0, 4).map((faq) => (
                        <button key={faq.id} onClick={() => openArticle(faq, faqCategories.find((c) => c.id === faq.category)?.name)}
                          className="flex items-center gap-1.5 px-3 py-2 bg-white rounded-xl border border-green-200 text-xs font-semibold text-green-700 hover:bg-green-100 hover:border-green-300 transition-all shadow-sm">
                          <FileText size={10} />{(faq.question || '').slice(0, 32)}{faq.question?.length > 32 ? '…' : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Contact alternatives */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Can’t find what you need?</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { Icon: MessageSquare, label: 'Submit a Ticket',   sub: 'We reply within 2 hours',   action: () => setTab('submit'), color: 'text-green-600',  bg: 'bg-green-50'  },
                  { Icon: Phone,        label: 'Call Us',            sub: '+263 242 700 000',           action: () => {},              color: 'text-blue-600',   bg: 'bg-blue-50'   },
                  { Icon: Heart,        label: 'Community Forums',   sub: 'Ask other Fiscal users',    action: () => setTab('forums'),color: 'text-purple-600', bg: 'bg-purple-50' },
                ].map((c) => (
                  <button key={c.label} onClick={c.action}
                    className="flex items-start gap-3 text-left p-4 rounded-xl hover:bg-gray-50 border border-transparent hover:border-gray-200 transition-all group">
                    <div className={`w-9 h-9 rounded-xl ${c.bg} flex items-center justify-center flex-shrink-0`}>
                      <c.Icon size={16} className={c.color} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-800 group-hover:text-green-700 transition-colors">{c.label}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{c.sub}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ══ KNOWLEDGE BASE TAB ══════════════════════════════════ */}
      {tab === 'kb' && (
        <div className="flex-1">
          <div className={`${HERO} text-white py-10 px-4`}>
            <div className="max-w-6xl mx-auto">
              <Breadcrumb label="Knowledge Base" onHome={() => setTab('home')} />
              <div className="flex items-end justify-between gap-4 flex-wrap">
                <h1 className="text-2xl font-black">Knowledge Base</h1>
                <div className="relative w-full sm:w-80">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input value={kbSearch} onChange={(e) => setKbSearch(e.target.value)}
                    placeholder="Find some solutions here…"
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-sm focus:border-white/50 focus:bg-white/20 outline-none transition-all" />
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            {kbLoading ? (
              <div className="space-y-4">
                {[1,2,3].map((i) => <SkeletonCard key={i} h="h-44" />)}
              </div>
            ) : kbSearch.trim().length > 1 ? (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-gray-600">
                    <strong>{kbSearchResults.length}</strong> result{kbSearchResults.length !== 1 ? 's' : ''} for <strong>"{kbSearch}"</strong>
                  </p>
                  <button onClick={() => setKbSearch('')} className="text-xs font-semibold text-green-600 hover:text-green-800 underline">Clear search</button>
                </div>
                {kbSearchResults.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-14 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3"><BookOpen size={22} className="text-gray-300" /></div>
                    <p className="font-bold text-gray-700 mb-1">No results found</p>
                    <p className="text-sm text-gray-400">Try a different search term or browse the categories below.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {kbSearchResults.map((faq) => {
                      const cat = faqCategories.find((c) => c.id === faq.category);
                      return (
                        <button key={faq.id} onClick={() => openArticle(faq, cat?.name)}
                          className="w-full text-left flex items-start gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:shadow-md hover:border-green-200 transition-all">
                          <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0 mt-0.5"><FileText size={13} className="text-gray-400" /></div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-green-700 leading-snug">{faq.question}</p>
                            {cat && <p className="text-xs text-gray-400 mt-0.5">{cat.name}</p>}
                            {faq.answer && <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">{faq.answer}</p>}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><Timer size={9}/>{readingTime(faq.answer)}m</span>
                            <ArrowRight size={13} className="text-gray-300" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : faqsByCategory.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-14 text-center">
                <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3"><BookOpen size={22} className="text-gray-300" /></div>
                <p className="font-bold text-gray-700 mb-1">No articles yet</p>
                <p className="text-sm text-gray-400">Knowledge base content will appear here once published.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {faqsByCategory.map((cat) => {
                  const expanded = expandedCats[cat.id] ?? false;
                  const shown = expanded ? cat.items : cat.items.slice(0, 6);
                  return (
                    <div key={cat.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                      {/* Category header */}
                      <div className="flex items-center gap-3 px-6 py-5 bg-gray-50/70 border-b border-gray-100">
                        <div className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center flex-shrink-0 shadow-sm">
                          <StackIcon size={16} cls="text-green-700" />
                        </div>
                        <h2 className="font-black text-gray-900 text-base">
                          {cat.name}
                          <span className="ml-1.5 text-sm font-normal text-gray-400">({cat.items.length})</span>
                        </h2>
                      </div>

                      {cat.items.length === 0 ? (
                        <p className="px-6 py-6 text-sm text-gray-400 text-center">No articles in this category yet.</p>
                      ) : (
                        <div className="p-6">
                          {/* Sub-folder row */}
                          <div className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-4">
                            <FolderOpen size={14} className="text-gray-400" />
                            {cat.name} ({cat.items.length})
                          </div>
                          {/* Articles — 2-col grid matching reference screenshots */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-2">
                            {shown.map((faq) => (
                              <button key={faq.id} onClick={() => openArticle(faq, cat.name)}
                                className="flex items-start gap-2 py-1.5 text-left group">
                                <FileText size={12} className="flex-shrink-0 mt-0.5 text-green-600" />
                                <span className="text-sm text-green-700 group-hover:text-green-900 group-hover:underline leading-snug">
                                  {faq.question}
                                </span>
                              </button>
                            ))}
                          </div>
                          {cat.items.length > 6 && (
                            <button onClick={() => setExpandedCats((p) => ({ ...p, [cat.id]: !p[cat.id] }))}
                              className="mt-4 text-sm font-semibold text-green-600 hover:text-green-800 flex items-center gap-1 transition-colors">
                              {expanded
                                ? <><ChevronUp size={13} /> Show less</>
                                : <><ChevronDown size={13} /> View all {cat.items.length}</>}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Still need help? CTA strip */}
            <div className="mt-8 rounded-3xl overflow-hidden bg-gradient-to-r from-[#0d2137] to-[#0a3d2e] p-8 flex items-center justify-between gap-6 flex-wrap">
              <div>
                <p className="text-white font-black text-xl">Still need help?</p>
                <p className="text-green-300/70 text-sm mt-1">Our support team is ready to assist you directly.</p>
              </div>
              <div className="flex gap-3 flex-wrap">
                <button onClick={() => setTab('submit')}
                  className="flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-400 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-green-900/30">
                  <Send size={13}/> Submit a Ticket
                </button>
                <button onClick={() => setTab('check')}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-sm transition-all border border-white/20">
                  <Search size={13}/> Track Existing Ticket
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ FORUMS TAB ══════════════════════════════════════════ */}
      {tab === 'forums' && (
        <div className="flex-1">
          {/* Banner */}
          <div className={`${HERO} text-white py-12 px-4`}>
            <div className="max-w-6xl mx-auto">
              <Breadcrumb label="Forums" onHome={() => setTab('home')} />
              <div className="flex items-start justify-between gap-6 flex-wrap">
                <div>
                  <h1 className="text-3xl font-black mb-2">Forums</h1>
                  <p className="text-green-300/70 text-sm">Meet the community, share your experiences and queries with others</p>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="relative w-full sm:w-72">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input value={forumSearch} onChange={(e) => setForumSearch(e.target.value)}
                      placeholder="Find some topics here…"
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/50 text-sm focus:border-white/50 focus:bg-white/20 outline-none transition-all" />
                  </div>
                  <button onClick={() => setShowPostModal(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-white text-gray-900 font-bold rounded-xl text-sm hover:bg-green-50 transition-all shadow-sm flex-shrink-0">
                    <PlusCircle size={14} /> Post a topic
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

            {/* Post success banner */}
            {postSuccess && (
              <div className="flex items-center gap-3 mb-6 px-5 py-3.5 bg-green-50 border border-green-200 rounded-2xl text-green-700 text-sm font-semibold">
                <CheckCircle size={16} /> Your topic has been submitted and is pending review. Thank you!
              </div>
            )}

            {forumsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {[1,2,3,4].map((i) => <SkeletonCard key={i} h="h-40" />)}
              </div>
            ) : forumSearch.trim().length > 1 ? (
              /* Search results */
              <div>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-gray-600">
                    <strong>{forumSearchResults.length}</strong> result{forumSearchResults.length !== 1 ? 's' : ''} for <strong>"{forumSearch}"</strong>
                  </p>
                  <button onClick={() => setForumSearch('')} className="text-xs font-semibold text-green-600 hover:text-green-800 underline">Clear</button>
                </div>
                {forumSearchResults.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-14 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3"><MessageCircle size={22} className="text-gray-300" /></div>
                    <p className="font-bold text-gray-700 mb-1">No topics found</p>
                    <p className="text-sm text-gray-400">Try a different search term or browse the categories below.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {forumSearchResults.map((t) => (
                      <div key={t.id} className="flex items-start gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                        <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0 mt-0.5"><MessageSquare size={13} className="text-gray-400" /></div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-green-700 leading-snug">{t.title}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{t.category_name}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : forumCategories.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-14 text-center">
                <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center mx-auto mb-3"><MessageCircle size={22} className="text-gray-300" /></div>
                <p className="font-bold text-gray-700 mb-1">No forums yet</p>
                <p className="text-sm text-gray-400">Forum categories will appear here once created.</p>
              </div>
            ) : (
              /* Community card */
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                {/* Community header */}
                <div className="flex items-start gap-3 px-6 py-6 border-b border-gray-100">
                  <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center flex-shrink-0 shadow-sm">
                    <StackIcon size={18} cls="text-green-700" />
                  </div>
                  <div>
                    <h2 className="font-black text-gray-900 text-lg">
                      Community
                      <span className="ml-1.5 text-base font-normal text-gray-400">
                        ({forumCategories.reduce((s, c) => s + (c.topics_count || 0), 0)})
                      </span>
                    </h2>
                    <p className="text-xs text-gray-400 mt-0.5">Find Solutions, Ask Questions, and collaborate with other users in the Community</p>
                  </div>
                </div>

                {/* 2-column category grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                  {forumCategories.map((cat) => {
                    const CatIcon = FORUM_ICONS[cat.icon] || MessageCircle;
                    const expanded = expandedForums[cat.id] ?? false;
                    const topics   = cat.recent_topics || [];
                    return (
                      <div key={cat.id} className="p-6">
                        {/* Category title */}
                        <div className="flex items-center gap-2 mb-4">
                          <CatIcon size={15} className="text-gray-500 flex-shrink-0" />
                          <h3 className="font-bold text-gray-900 text-sm">
                            {cat.name}
                            <span className="ml-1 font-normal text-gray-400">({cat.topics_count ?? 0})</span>
                          </h3>
                        </div>

                        {/* Topic list */}
                        {topics.length === 0 ? (
                          <p className="text-xs text-gray-400 italic pl-5">No topics yet. Be the first to post!</p>
                        ) : (
                          <ul className="space-y-2.5 mb-3">
                            {(expanded ? topics : topics.slice(0, 3)).map((topic) => (
                              <li key={topic.id} className="flex items-start gap-2 group">
                                <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center text-[9px] font-bold text-green-700 flex-shrink-0 mt-0.5 uppercase">
                                  {(topic.author_name?.[0] || topic.title?.[0] || '?')}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-sm text-green-700 group-hover:text-green-900 group-hover:underline cursor-pointer leading-snug">
                                      {topic.title}
                                    </span>
                                    {(topic.replies_count >= 10 || topic.views_count >= 50) && (
                                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-100 uppercase tracking-wide">HOT</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 mt-0.5">
                                    {topic.created_at && (
                                      <span className="text-[10px] text-gray-400">{relativeTime(topic.created_at)}</span>
                                    )}
                                    {topic.replies_count > 0 && (
                                      <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><MessageSquare size={8}/> {topic.replies_count}</span>
                                    )}
                                    {topic.author_name && (
                                      <span className="text-[10px] text-gray-400 truncate max-w-[80px]">{topic.author_name}</span>
                                    )}
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}

                        {/* View all / Show less */}
                        {(cat.topics_count ?? 0) > 3 && (
                          <button
                            onClick={() => setExpandedForums((p) => ({ ...p, [cat.id]: !p[cat.id] }))}
                            className="text-xs font-semibold text-green-600 hover:text-green-800 transition-colors flex items-center gap-1">
                            {expanded
                              ? <><ChevronUp size={12} /> Show less</>
                              : <>View all {cat.topics_count} topics <ChevronRight size={12} /></>}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CTA bottom */}
            {forumCategories.length > 0 && (
              <div className="mt-6 flex items-center justify-center">
                <button onClick={() => setShowPostModal(true)}
                  className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-2xl text-sm transition-all shadow-sm">
                  <PlusCircle size={15} /> Post a Topic
                </button>
              </div>
            )}

            {/* Still need help? CTA strip */}
            <div className="mt-8 rounded-3xl overflow-hidden bg-gradient-to-r from-[#0d2137] to-[#0a3d2e] p-8 flex items-center justify-between gap-6 flex-wrap">
              <div>
                <p className="text-white font-black text-xl">Need direct support?</p>
                <p className="text-green-300/70 text-sm mt-1">Our expert team is ready to resolve your issue fast.</p>
              </div>
              <div className="flex gap-3 flex-wrap">
                <button onClick={() => setTab('submit')}
                  className="flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-400 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-green-900/30">
                  <Send size={13}/> Submit a Ticket
                </button>
                <button onClick={() => setTab('kb')}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-sm transition-all border border-white/20">
                  <BookOpen size={13}/> Browse Knowledge Base
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══ TRACK TICKET TAB ════════════════════════════════════ */}
      {tab === 'check' && (
        <div className="flex-1">
          <div className={`${HERO} text-white py-10 px-4`}>
            <div className="max-w-6xl mx-auto">
              <Breadcrumb label="Track Ticket" onHome={() => setTab('home')} />
              <h1 className="text-2xl font-black">Track Your Ticket</h1>
              <p className="text-green-300/70 text-sm mt-1">Enter your ticket number and email to check the current status.</p>
            </div>
          </div>
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <div className="flex items-center gap-2 mb-5">
                <div className="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center"><Search size={13} className="text-green-600" /></div>
                <h3 className="text-sm font-bold text-gray-900">Find Your Ticket</h3>
              </div>
              <form onSubmit={handleLookup} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={L}>Ticket Number</label>
                    <input value={ticketRef} onChange={(e) => setTicketRef(e.target.value)} placeholder="e.g. FSS-1042" className={F} />
                  </div>
                  <div>
                    <label className={L}>Your Email Address</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className={F} />
                  </div>
                </div>
                {lookupError && (
                  <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                    <AlertTriangle size={14} />{lookupError}
                  </div>
                )}
                <button type="submit" disabled={lookupLoading}
                  className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
                  {lookupLoading ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Searching&hellip;</> : <><Search size={14} /> Find Ticket</>}
                </button>
              </form>
            </div>

            {lookupResult && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
                {/* Ticket header */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-green-50 flex items-center justify-center"><Ticket size={18} className="text-green-600" /></div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-black text-gray-900">#{lookupResult.ticket_number}</p>
                        <button onClick={copyTicketId} title="Copy ticket ID"
                          className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold transition-all ${
                            copied ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                          }`}>
                          <Copy size={9} />{copied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                      <p className="text-xs text-gray-400">{lookupResult.company_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge status={lookupResult.status} />
                    {lookupResult.priority && (
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full border capitalize ${PRIORITY_CFG[lookupResult.priority] || PRIORITY_CFG.medium}`}>{lookupResult.priority}</span>
                    )}
                  </div>
                </div>

                {/* Visual status timeline */}
                <div className="bg-gray-50/70 rounded-2xl px-4 py-4">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">Ticket Progress</p>
                  <TicketTimeline status={lookupResult.status} />
                </div>
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  {lookupResult.subject && <div><p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Subject</p><p className="text-sm font-semibold text-gray-800">{lookupResult.subject}</p></div>}
                  {lookupResult.service_type_name && <div><p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Service Type</p><p className="text-sm text-gray-700">{lookupResult.service_type_name}</p></div>}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-gray-50 rounded-xl p-2.5"><p className="text-gray-400 font-semibold mb-0.5">Opened</p><p className="font-bold text-gray-700">{lookupResult.created_at ? new Date(lookupResult.created_at).toLocaleDateString() : '—'}</p></div>
                    <div className="bg-gray-50 rounded-xl p-2.5"><p className="text-gray-400 font-semibold mb-0.5">Last Update</p><p className="font-bold text-gray-700">{lookupResult.updated_at ? new Date(lookupResult.updated_at).toLocaleDateString() : '—'}</p></div>
                    {lookupResult.sla_due_at && <div className="bg-gray-50 rounded-xl p-2.5"><p className="text-gray-400 font-semibold mb-0.5">SLA Deadline</p><p className="font-bold text-gray-700">{new Date(lookupResult.sla_due_at).toLocaleDateString()}</p></div>}
                  </div>
                  {lookupResult.assigned_to_name && (
                    <div className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded-xl px-3 py-2">
                      <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-[10px] font-bold flex-shrink-0">{lookupResult.assigned_to_name[0]}</div>
                      <span>Assigned to <strong>{lookupResult.assigned_to_name}</strong></span>
                    </div>
                  )}
                </div>
                {lookupResult.status === 'solved' && (
                  <div className="border-t border-gray-100 pt-4">
                    {csatDone ? (
                      <div className="flex items-center gap-3 py-3 text-green-700 bg-green-50 border border-green-200 rounded-xl px-4"><CheckCircle size={16} /><p className="text-sm font-semibold">Thank you for your feedback!</p></div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2"><Star size={14} className="text-amber-500" /><p className="text-sm font-bold text-gray-800">How satisfied were you with our support?</p></div>
                        <div className="flex gap-2">
                          {[1,2,3,4,5].map((s) => (
                            <button key={s} type="button" onClick={() => setCsatScore(s)}
                              className={`w-10 h-10 rounded-xl border-2 font-bold text-sm transition-all ${csatScore >= s ? 'bg-amber-400 border-amber-500 text-white' : 'bg-white border-gray-200 text-gray-400 hover:border-amber-300'}`}>{s}</button>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setCsatScore(5)} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${csatScore === 5 ? 'bg-green-100 border-green-400 text-green-700' : 'border-gray-200 text-gray-500 hover:border-green-300'}`}><ThumbsUp size={12} /> Satisfied</button>
                          <button type="button" onClick={() => setCsatScore(1)} className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${csatScore === 1 ? 'bg-red-100 border-red-400 text-red-700' : 'border-gray-200 text-gray-500 hover:border-red-300'}`}><ThumbsDown size={12} /> Unsatisfied</button>
                        </div>
                        <textarea value={csatFeedback} onChange={(e) => setCsatFeedback(e.target.value)} rows={2} placeholder="Any additional comments? (optional)" className={F + ' resize-none'} />
                        <button onClick={handleCsatSubmit} disabled={!csatScore || csatSubmitting}
                          className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-xl text-sm transition-all disabled:opacity-40 shadow-sm">
                          {csatSubmitting ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Submitting&hellip;</> : <><Send size={13} /> Submit Rating</>}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ SUBMIT A TICKET TAB ═════════════════════════════════ */}
      {tab === 'submit' && (
        <div className="flex-1">
          <div className={`${HERO} text-white py-10 px-4`}>
            <div className="max-w-6xl mx-auto">
              <Breadcrumb label="Submit a Ticket" onHome={() => setTab('home')} />
              <h1 className="text-2xl font-black">Submit a Ticket</h1>
              <p className="text-green-300/70 text-sm mt-1">Describe your issue and our team will respond as quickly as possible.</p>
            </div>
          </div>
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
              {submitted ? (
                <div className="py-12 flex flex-col items-center gap-5 text-center animate-slide-up">
                  <div className="relative">
                    <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center shadow-lg shadow-green-200">
                      <CheckCircle size={36} className="text-white" />
                    </div>
                    <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-yellow-400 flex items-center justify-center shadow-sm">
                      <Sparkles size={11} className="text-white" />
                    </div>
                  </div>
                  <div>
                    <p className="font-black text-gray-900 text-2xl tracking-tight">Request Submitted!</p>
                    <p className="text-sm text-gray-500 mt-2">Your ticket <span className="font-black text-green-700">#{submitted.ticket_number}</span> has been created successfully.</p>
                    <p className="text-xs text-gray-400 mt-1">A confirmation email has been sent to <strong>{submitted.email}</strong></p>
                    <p className="text-xs text-green-700 font-semibold mt-3">
                      To track all your work, jobs, and ticket records, kindly register to the helpdesk portal and log in.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 px-5 py-3.5 bg-green-50 border border-green-200 rounded-2xl">
                    <Ticket size={14} className="text-green-600 flex-shrink-0" />
                    <p className="text-xs text-green-700 font-semibold">Save your ticket number: <span className="font-black">#{submitted.ticket_number}</span></p>
                    <button onClick={() => navigator.clipboard.writeText(submitted.ticket_number)}
                      className="ml-2 text-[10px] font-bold text-green-600 hover:text-green-800 flex items-center gap-1 px-2 py-1 rounded-lg bg-green-100 hover:bg-green-200 transition-colors">
                      <Copy size={9} /> Copy
                    </button>
                  </div>
                  <div className="flex gap-3 flex-wrap justify-center mt-1">
                    <button onClick={() => { setSubmitted(null); setTab('check'); setTicketRef(submitted.ticket_number || ''); }}
                      className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm">
                      <Search size={13} /> Track This Ticket
                    </button>
                    <button onClick={() => window.location.assign('/register')}
                      className="flex items-center gap-2 px-5 py-2.5 bg-white border border-green-200 text-green-700 hover:bg-green-50 font-bold rounded-xl text-sm transition-all shadow-sm">
                      Register & Login
                    </button>
                    <button onClick={() => { setSubmitted(null); setSubmitStep(1); setUrgency(''); setSmartSuggestions([]); localStorage.removeItem('portal_form'); }}
                      className="flex items-center gap-2 px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-all">
                      Submit Another
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  {/* Step progress */}
                  <div className="flex items-center gap-2 mb-8">
                    {[{n:1,l:'Issue Type'},{n:2,l:'Contact'},{n:3,l:'Details'}].map(({n,l},i,arr) => (
                      <div key={n} className="flex items-center gap-2 flex-1">
                        <div className="flex items-center gap-2">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                            submitStep > n ? 'bg-green-600 text-white' : submitStep === n ? 'bg-green-600 text-white shadow-md shadow-green-200' : 'bg-gray-100 text-gray-400'
                          }`}>{submitStep > n ? <CheckCheck size={12}/> : n}</div>
                          <span className={`text-xs font-semibold hidden sm:block ${
                            submitStep >= n ? 'text-gray-800' : 'text-gray-400'
                          }`}>{l}</span>
                        </div>
                        {i < arr.length - 1 && <div className={`flex-1 h-0.5 rounded-full transition-all min-w-4 ${
                          submitStep > n ? 'bg-green-500' : 'bg-gray-100'
                        }`} />}
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-5">
                    {/* ── STEP 1: Issue Type ── */}
                    {submitStep === 1 && (
                      <div className="space-y-5 animate-slide-up">
                        <div>
                          <p className="text-base font-black text-gray-900 mb-1">What type of issue are you experiencing?</p>
                          <p className="text-xs text-gray-400 mb-5">This helps us route your request to the right team.</p>
                        </div>
                        {services.length > 0 && (
                          <div>
                            <label className={L}>Product / Service</label>
                            <select value={form.product} onChange={(e) => setForm((f) => ({ ...f, product: e.target.value }))} className={F}>
                              <option value="">Choose a product or service…</option>
                              {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                          </div>
                        )}
                        <div>
                          <label className={L}>Support Type <span className="text-red-500 normal-case font-normal">*</span></label>
                          <select value={form.service_type} onChange={(e) => setForm((f) => ({ ...f, service_type: e.target.value }))} className={F} required>
                            <option value="">Choose…</option>
                            {serviceTypes.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={L}>Software / Integration <span className="text-red-500 normal-case font-normal">*</span></label>
                          <select value={form.integration_type} onChange={(e) => setForm((f) => ({ ...f, integration_type: e.target.value }))} className={F} required>
                            <option value="">Choose…</option>
                            {INTEGRATIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={L}>Urgency Level</label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {[
                              { v:'low',    label:'Low',      sub:'No urgent deadline', color:'border-gray-200 hover:border-green-300',  active:'border-green-500 bg-green-50',  dot:'bg-green-500'  },
                              { v:'medium', label:'Medium',   sub:'Impacting workflow',  color:'border-gray-200 hover:border-amber-300',  active:'border-amber-500 bg-amber-50',  dot:'bg-amber-500'  },
                              { v:'high',   label:'High',     sub:'System is down',      color:'border-gray-200 hover:border-red-300',    active:'border-red-500 bg-red-50',      dot:'bg-red-500'    },
                            ].map((u) => (
                              <button key={u.v} type="button" onClick={() => setUrgency(u.v)}
                                className={`flex items-start gap-2.5 p-3.5 rounded-xl border-2 text-left transition-all ${
                                  urgency === u.v ? u.active : u.color
                                }`}>
                                <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1 ${u.dot}`}/>
                                <div>
                                  <p className="text-sm font-bold text-gray-800">{u.label}</p>
                                  <p className="text-[11px] text-gray-400 mt-0.5">{u.sub}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex justify-end pt-2">
                          <button type="button"
                            onClick={() => setSubmitStep(2)}
                            disabled={!form.service_type || !form.integration_type}
                            className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm disabled:opacity-40">
                            Continue <ArrowRight size={13}/>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ── STEP 2: Contact Info ── */}
                    {submitStep === 2 && (
                      <div className="space-y-5 animate-slide-up">
                        <div>
                          <p className="text-base font-black text-gray-900 mb-1">Your contact information</p>
                          <p className="text-xs text-gray-400 mb-5">We’ll use this to send updates and follow up.</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="sm:col-span-2">
                            <label className={L}>Company / Requester <span className="text-red-500 normal-case font-normal">*</span></label>
                            <input value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} placeholder="Acme Corp" className={F} required />
                          </div>
                          <div>
                            <label className={L}>Contact Person</label>
                            <input value={form.contact_person} onChange={(e) => setForm((f) => ({ ...f, contact_person: e.target.value }))} placeholder="Jane Smith" className={F} />
                          </div>
                          <div>
                            <label className={L}>Email Address <span className="text-red-500 normal-case font-normal">*</span></label>
                            <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="you@company.com" className={F} required />
                          </div>
                          <div>
                            <label className={L}>Phone Number</label>
                            <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+263 77 000 0000" className={F} />
                          </div>
                          <div>
                            <label className={L}>Region / Location</label>
                            <input value={form.region} onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))} placeholder="Harare" className={F} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2">
                          <button type="button" onClick={() => setSubmitStep(1)}
                            className="flex items-center gap-1.5 px-4 py-2.5 text-gray-500 hover:text-gray-800 font-semibold text-sm transition-colors">
                            <ArrowRight size={13} className="rotate-180"/> Back
                          </button>
                          <button type="button"
                            onClick={() => setSubmitStep(3)}
                            disabled={!form.company_name.trim() || !form.email.trim()}
                            className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm disabled:opacity-40">
                            Continue <ArrowRight size={13}/>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ── STEP 3: Issue Details ── */}
                    {submitStep === 3 && (
                      <div className="space-y-5 animate-slide-up">
                        <div>
                          <p className="text-base font-black text-gray-900 mb-1">Describe your issue</p>
                          <p className="text-xs text-gray-400 mb-5">The more detail you provide, the faster we can help.</p>
                        </div>
                        <div>
                          <label className={L}>Subject</label>
                          <input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} placeholder="Brief summary of the issue" className={F} />
                        </div>

                        {/* Smart KB suggestions while typing subject */}
                        {smartSuggestions.length > 0 && (
                          <div className="rounded-2xl border border-green-100 bg-green-50/70 p-4">
                            <p className="text-[10px] font-bold text-green-700 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                              <Lightbulb size={10}/> Did you know? These articles might help:
                            </p>
                            <div className="space-y-2">
                              {smartSuggestions.map((faq) => (
                                <button key={faq.id} type="button" onClick={() => openArticle(faq, faqCategories.find((c) => c.id === faq.category)?.name)}
                                  className="w-full flex items-center gap-2 text-left px-3 py-2 bg-white rounded-xl border border-green-200 hover:border-green-400 transition-all group">
                                  <FileText size={11} className="text-green-600 flex-shrink-0" />
                                  <span className="text-xs font-semibold text-green-700 group-hover:text-green-900 flex-1 truncate">{faq.question}</span>
                                  <ExternalLink size={10} className="text-green-400 flex-shrink-0" />
                                </button>
                              ))}
                            </div>
                            <p className="text-[10px] text-green-600 mt-2">If none of these solve your issue, continue below.</p>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className={L + ' mb-0'}>Message <span className="text-red-500 normal-case font-normal">*</span></label>
                            <span className={`text-xs font-medium tabular-nums ${
                              form.message.length > 900 ? 'text-red-500 font-bold' : form.message.length > 600 ? 'text-amber-500' : 'text-gray-400'
                            }`}>{form.message.length}/1000</span>
                          </div>
                          <textarea value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value.slice(0, 1000) }))}
                            rows={7} placeholder="Please describe the issue in detail — what happened, when, steps to reproduce, and any error messages you see…"
                            className={F + ' resize-none'} required />
                          <div className="mt-2 flex flex-wrap gap-2">
                            {['Cannot open company file','License expired','Error on startup','Payroll calculation wrong','Backup failed'].map((h) => (
                              <button key={h} type="button" onClick={() => setForm((f) => ({ ...f, message: f.message ? f.message + ' ' + h : h }))}
                                className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-xs text-gray-600 font-medium transition-colors">{h}</button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 flex-wrap gap-3">
                          <button type="button" onClick={() => setSubmitStep(2)}
                            className="flex items-center gap-1.5 px-4 py-2.5 text-gray-500 hover:text-gray-800 font-semibold text-sm transition-colors">
                            <ArrowRight size={13} className="rotate-180"/> Back
                          </button>
                          <button type="submit"
                            disabled={submitLoading || !form.message.trim()}
                            className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
                            {submitLoading ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Submitting…</> : <><Send size={14} /> Submit Request</>}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══ FOOTER ══════════════════════════════════════════════ */}
      <footer className="bg-white border-t border-gray-100 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-xl bg-green-600 flex items-center justify-center shadow-sm">
                  <Ticket size={13} className="text-white" />
                </div>
                <span className="text-sm font-black text-gray-900">Fiscal Support Services</span>
              </div>
              <p className="text-xs text-gray-400 leading-relaxed max-w-xs">World-class accounting software support for Sage, QuickBooks, Xero, and more.</p>
            </div>
            <div className="flex flex-wrap gap-8 text-xs">
              <div>
                <p className="font-bold text-gray-700 mb-2">Support</p>
                <div className="space-y-1.5 text-gray-500">
                  <button onClick={() => setTab('kb')} className="block hover:text-green-600 transition-colors">Knowledge Base</button>
                  <button onClick={() => setTab('check')} className="block hover:text-green-600 transition-colors">Track a Ticket</button>
                  <button onClick={() => setTab('submit')} className="block hover:text-green-600 transition-colors">Submit a Ticket</button>
                  <button onClick={() => setTab('forums')} className="block hover:text-green-600 transition-colors">Community Forums</button>
                </div>
              </div>
              <div>
                <p className="font-bold text-gray-700 mb-2">Contact Us</p>
                <div className="space-y-1.5 text-gray-500">
                  <p className="flex items-center gap-1.5"><Phone size={10} className="flex-shrink-0" /> +263 242 700 000</p>
                  <p className="flex items-center gap-1.5"><MessageCircle size={10} className="flex-shrink-0" /> WhatsApp: +263 77 000 0000</p>
                  <p className="flex items-center gap-1.5"><Send size={10} className="flex-shrink-0" /> support@fiscalsupportservices.com</p>
                </div>
              </div>
              <div>
                <p className="font-bold text-gray-700 mb-2">Hours</p>
                <div className="space-y-1.5 text-gray-500">
                  <p className="flex items-center gap-1"><Clock size={10} /> Mon–Fri: 08:00–17:00 CAT</p>
                  <p className="flex items-center gap-1"><Globe size={10} /> Online support portal 24/7</p>
                  <p className="flex items-center gap-1"><MapPin size={10} /> Harare, Zimbabwe</p>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between flex-wrap gap-2 text-xs text-gray-400">
            <p>&copy; {new Date().getFullYear()} Fiscal Support Services · All rights reserved</p>
            <p>Made with ❤️ for world-class support</p>
          </div>
        </div>
      </footer>

      {/* ── Mobile sticky bottom navigation ── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="flex items-stretch max-w-screen-sm mx-auto">
          {NAV.map(({ id, Icon, label }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 transition-all ${
                tab === id ? 'text-green-600' : 'text-gray-400 hover:text-gray-600'
              }`}>
              <div className={`w-7 h-7 flex items-center justify-center rounded-xl transition-all ${
                tab === id ? 'bg-green-50' : ''
              }`}>
                <Icon size={tab === id ? 17 : 15} />
              </div>
              <span className={`text-[9px] font-bold leading-none ${
                tab === id ? 'text-green-600' : 'text-gray-400'
              }`}>{label.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* ── Back to top button ── */}
      {showBackTop && (
        <button
          onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 w-10 h-10 rounded-full bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-xl flex items-center justify-center transition-all animate-slide-up"
          title="Back to top">
          <ArrowUp size={16} />
        </button>
      )}
    </div>
  );
};
