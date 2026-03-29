import { useState, useRef, useEffect, useCallback } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { dashboardService } from '../../services/api';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import fssLogo from '../../assets/FSSHELPDESKlooo.png';
import defaultAvatar from '../../assets/default-avatar.svg';
import {
  LayoutDashboard, Ticket, Briefcase, Users, Settings, LogOut,
  Menu, X, Bell, User, Search, BarChart2, FileText, Shuffle,
  FileCheck, Activity, ChevronDown, ChevronRight, Shield,
  CheckCheck, ExternalLink, Zap, Command, Hash, Star,
  AlertTriangle, Clock, TrendingUp, BookOpen, Workflow,
  SlidersHorizontal, PanelLeft, CircleDot, CheckCircle, UserX,
  Mail, UserCircle2, Layers, Globe, DollarSign, Plus
} from 'lucide-react';
import { formatRelativeTime } from '../../utils/formatters';

const resolveAvatarUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
  const root = apiBase.replace(/\/api\/?$/, '');
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return `${root}${normalized}`;
};

/* ─── Sub-components ─────────────────────────────────────────────────────── */

const NavItem = ({ path, label, icon: Icon, badge, isActive, collapsed }) => (
  <Link
    to={path}
    title={collapsed ? label : undefined}
    className={`
      relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
      transition-all duration-200 ease-out
      ${isActive
        ? 'bg-green-50 text-green-700 font-semibold shadow-[0_1px_6px_rgba(34,197,94,0.15)]'
        : 'text-gray-500 hover:bg-gray-50/80 hover:text-gray-800 hover:translate-x-0.5'
      }
      ${collapsed ? 'justify-center px-2.5' : ''}
    `}
  >
    {isActive && (
      <span className="nav-active-bar absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-gradient-to-b from-green-400 to-green-600" />
    )}
    <Icon size={16} className={`flex-shrink-0 transition-transform duration-200 ${isActive ? 'text-green-600 scale-110' : 'group-hover:scale-110'}`} />
    {!collapsed && <span className="flex-1 truncate">{label}</span>}
    {!collapsed && badge > 0 && (
      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500 text-white leading-none animate-bounce-in">
        {badge > 99 ? '99+' : badge}
      </span>
    )}
    {collapsed && badge > 0 && (
      <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-red-500 animate-ping" />
    )}
  </Link>
);

const SubNavItem = ({ path, label, icon: Icon }) => {
  const location = useLocation();
  const [basePath, qs] = path.split('?');
  const viewVal = qs ? new URLSearchParams(qs).get('view') || '' : '';
  const currentView = new URLSearchParams(location.search).get('view') || '';
  const isActive = location.pathname === basePath && currentView === viewVal;
  return (
    <Link to={path} className={`relative flex items-center gap-2.5 pl-9 pr-3 py-2 rounded-xl text-xs font-medium transition-all duration-150 ${
      isActive ? 'bg-green-50 text-green-700 font-semibold' : 'text-gray-400 hover:bg-gray-50 hover:text-gray-700'
    }`}>
      {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-green-500" />}
      <Icon size={13} className={`flex-shrink-0 ${isActive ? 'text-green-600' : ''}`} />
      <span className="truncate">{label}</span>
    </Link>
  );
};

const NavGroup = ({ label, icon: Icon, children, collapsed, basePath }) => {
  const location = useLocation();
  const isAnyChildActive = location.pathname.startsWith(basePath);
  const [open, setOpen] = useState(isAnyChildActive);
  useEffect(() => { if (isAnyChildActive) setOpen(true); }, [isAnyChildActive]);
  if (collapsed) {
    return (
      <Link to={basePath} title={label} className={`relative flex items-center justify-center px-2.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ease-out ${
        isAnyChildActive ? 'bg-green-50 text-green-600 shadow-[0_1px_6px_rgba(34,197,94,0.15)]' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
      }`}>
        {isAnyChildActive && <span className="nav-active-bar absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-gradient-to-b from-green-400 to-green-600" />}
        <Icon size={16} className="flex-shrink-0" />
      </Link>
    );
  }
  return (
    <div>
      <button onClick={() => setOpen((o) => !o)} className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ease-out ${
        isAnyChildActive ? 'text-green-700 font-semibold' : 'text-gray-500 hover:bg-gray-50/80 hover:text-gray-800 hover:translate-x-0.5'
      }`}>
        {isAnyChildActive && <span className="nav-active-bar absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full bg-gradient-to-b from-green-400 to-green-600" />}
        <Icon size={16} className={`flex-shrink-0 transition-transform duration-200 ${isAnyChildActive ? 'text-green-600 scale-110' : ''}`} />
        <span className="flex-1 text-left truncate">{label}</span>
        <ChevronDown size={13} className={`text-gray-400 transition-transform duration-300 ease-out ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-0.5 space-y-0.5 animate-slide-down">{children}</div>}
    </div>
  );
};

const SectionLabel = ({ label, collapsed }) =>
  collapsed ? (
    <div className="mx-3 my-2 border-t border-gray-100" />
  ) : (
    <p className="px-3 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 select-none">
      {label}
    </p>
  );

const NOTIF_ICONS = {
  ticket: { icon: Ticket, color: 'bg-blue-100 text-blue-600' },
  job: { icon: Briefcase, color: 'bg-purple-100 text-purple-600' },
  sla_breach: { icon: AlertTriangle, color: 'bg-red-100 text-red-600' },
  sla_warning: { icon: Clock, color: 'bg-orange-100 text-orange-600' },
  assignment: { icon: User, color: 'bg-green-100 text-green-600' },
  default: { icon: Bell, color: 'bg-gray-100 text-gray-600' },
};

/* ─── Command Palette ─────────────────────────────────────────────────────── */
const CommandPalette = ({ onClose, isTechnician, onDenied }) => {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const handleSearch = useCallback(async (val) => {
    setQ(val);
    if (val.length < 2) { setResults(null); return; }
    try {
      const data = await dashboardService.search(val);
      setResults(data);
    } catch { setResults(null); }
  }, []);

  const shortcuts = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'New Ticket', path: '/tickets/new', icon: Ticket },
    { label: 'New Job', path: '/jobs/new', icon: Briefcase },
    { label: 'Reports', path: '/reports', icon: FileText },
    { label: 'Analytics', path: '/analytics', icon: BarChart2 },
    { label: 'Workload', path: '/workload', icon: Activity },
  ];

  const go = (path) => {
    if (isTechnician && (path === '/tickets/new' || path === '/jobs/new' || path === '/jobs/create')) {
      onDenied?.();
      return;
    }
    navigate(path);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card max-w-xl w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3 border-b border-gray-100">
          <div className="flex items-center gap-3 px-3">
            <Search size={18} className="text-gray-400 flex-shrink-0" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search or type a command…"
              className="flex-1 py-2 text-sm text-gray-900 placeholder-gray-400 outline-none bg-transparent"
            />
            <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-gray-100 text-gray-500 rounded-md">ESC</kbd>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {!q && (
            <>
              <p className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider">Quick Navigation</p>
              {shortcuts.map((s) => (
                <button key={s.path} onClick={() => go(s.path)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 text-left transition-colors group">
                  <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center group-hover:bg-green-100 transition-colors">
                    <s.icon size={15} className="text-green-600" />
                  </div>
                  <span className="text-sm font-medium text-gray-700">{s.label}</span>
                </button>
              ))}
            </>
          )}

          {results && Object.entries(results).map(([type, items]) =>
            items?.length ? (
              <div key={type} className="mt-2">
                <p className="px-3 py-1 text-xs font-semibold text-gray-400 uppercase tracking-wider capitalize">{type}</p>
                {items.map((item) => (
                  <button key={item.id}
                    onClick={() => go(type === 'tickets' ? `/tickets/${item.id}` : type === 'jobs' ? `/jobs/${item.id}` : `/admin/users`)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 text-left transition-colors">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center flex-shrink-0">
                      <ExternalLink size={14} className="text-gray-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {item.ticket_number || item.job_number || item.full_name || item.username}
                      </p>
                      <p className="text-xs text-gray-400 truncate">{item.company_name || item.customer_name || item.email}</p>
                    </div>
                  </button>
                ))}
              </div>
            ) : null
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Main Layout ─────────────────────────────────────────────────────────── */
export const Layout = () => {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const notifRef = useRef(null);
  const userRef = useRef(null);

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + '/');

  const handleLogout = () => {
    setLogoutOpen(true);
  };

  const confirmLogout = async () => {
    setLogoutOpen(false);
    await logout();
    navigate('/login');
  };

  /* Close mobile nav on route change */
  useEffect(() => { setMobileNavOpen(false); }, [location.pathname]);

  /* Keyboard shortcuts */
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setCmdOpen(true); }
      if (e.key === 'Escape') { setCmdOpen(false); setNotifOpen(false); setUserMenuOpen(false); setMobileNavOpen(false); }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  /* Click-outside */
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isAdmin = ['admin', 'manager'].includes(user?.role);
  const isFinance = ['admin', 'accounts', 'manager'].includes(user?.role);
  const isTechnician = user?.role === 'technician';
  const avatarUrl = resolveAvatarUrl(user?.avatar);
  const [avatarOk, setAvatarOk] = useState(true);

  useEffect(() => {
    setAvatarOk(true);
  }, [avatarUrl]);

  const avatarSrc = avatarUrl && avatarOk ? avatarUrl : defaultAvatar;

  /* Build breadcrumb segments from pathname */
  const breadcrumbSegments = location.pathname.split('/').filter(Boolean).map((seg, i, arr) => ({
    label: seg.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    path: '/' + arr.slice(0, i + 1).join('/'),
  }));

  return (
    <div className="flex min-h-screen bg-[#f5f6fa]">
      {/* ── Mobile nav overlay ── */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-[260px] h-full bg-white shadow-2xl flex flex-col overflow-y-auto animate-slide-in-left">
            <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl overflow-hidden shadow-md bg-white flex items-center justify-center">
                  <img src={fssLogo} alt="Fiscal Support Services" className="w-full h-full object-contain" />
                </div>
                <div><p className="text-sm font-bold text-gray-900">Fiscal Support</p><p className="text-[10px] text-gray-400">Helpdesk Platform</p></div>
              </div>
              <button onClick={() => setMobileNavOpen(false)} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                <X size={16} />
              </button>
            </div>
            <nav className="flex-1 py-3 px-2 space-y-0.5">
              {user?.role === 'user' ? (
                <>
                  <SectionLabel label="Client" collapsed={false} />
                  <NavItem path="/portal/client" label="Client Dashboard" icon={LayoutDashboard} isActive={isActive('/portal/client')} collapsed={false} />
                  <NavItem path="/tickets" label="My Tickets" icon={Ticket} isActive={isActive('/tickets')} collapsed={false} />
                  <NavItem path="/notifications" label="Notifications" icon={Bell} badge={unreadCount} isActive={isActive('/notifications')} collapsed={false} />
                  <SectionLabel label="Account" collapsed={false} />
                  <NavItem path="/profile" label="My Profile" icon={User} isActive={isActive('/profile')} collapsed={false} />
                  <NavItem path="/settings" label="Settings" icon={Settings} isActive={isActive('/settings')} collapsed={false} />
                </>
              ) : (
                <>
              <SectionLabel label="Main" collapsed={false} />
              <NavItem path="/dashboard" label="Dashboard" icon={LayoutDashboard} isActive={isActive('/dashboard')} collapsed={false} />
              <NavGroup label="Tickets" icon={Ticket} collapsed={false} basePath="/tickets">
                <SubNavItem path="/tickets?view=my" label="My Tickets" icon={User} />
                <SubNavItem path="/tickets?view=open" label="In Progress" icon={CircleDot} />
                <SubNavItem path="/tickets?view=solved" label="Resolved" icon={CheckCircle} />
                <SubNavItem path="/tickets?view=pending" label="Pending" icon={Clock} />
                {!isTechnician && <SubNavItem path="/tickets?view=unassigned" label="Unassigned" icon={UserX} />}
              </NavGroup>
              <NavGroup label="Jobs" icon={Briefcase} collapsed={false} basePath="/jobs">
                <SubNavItem path="/jobs?view=my" label="My Jobs" icon={User} />
                <SubNavItem path="/jobs?view=in_progress" label="In Progress" icon={CircleDot} />
                <SubNavItem path="/jobs?view=complete" label="Completed" icon={CheckCircle} />
                <SubNavItem path="/jobs?view=pending" label="Pending" icon={Clock} />
                {!isTechnician && <SubNavItem path="/jobs?view=unassigned" label="Unassigned" icon={UserX} />}
              </NavGroup>
              <NavItem path="/notifications" label="Notifications" icon={Bell} badge={unreadCount} isActive={isActive('/notifications')} collapsed={false} />
              <SectionLabel label="Insights" collapsed={false} />
              <NavItem path="/analytics" label="Analytics" icon={TrendingUp} isActive={isActive('/analytics')} collapsed={false} />
              {isAdmin && <NavItem path="/workload" label="Workload" icon={Activity} isActive={isActive('/workload')} collapsed={false} />}
              <NavItem path="/reports" label="Reports" icon={BarChart2} isActive={isActive('/reports')} collapsed={false} />
              {isFinance && (
                <>
                  <SectionLabel label="Finance" collapsed={false} />
                  <NavItem path="/accounts" label="Accounts" icon={DollarSign} isActive={isActive('/accounts')} collapsed={false} />
                  <NavItem path="/quotations" label="Quotations" icon={FileCheck} isActive={isActive('/quotations')} collapsed={false} />
                </>
              )}
              {isAdmin && (
                <>
                  <SectionLabel label="Admin" collapsed={false} />
                  <NavItem path="/admin/users" label="Users" icon={Users} isActive={isActive('/admin/users')} collapsed={false} />
                  <NavItem path="/routing-rules" label="Routing Rules" icon={Shuffle} isActive={isActive('/routing-rules')} collapsed={false} />
                  <NavItem path="/automation" label="Automation" icon={Zap} isActive={isActive('/automation')} collapsed={false} />
                </>
              )}
              <SectionLabel label="Account" collapsed={false} />
              <NavItem path="/profile" label="My Profile" icon={User} isActive={isActive('/profile')} collapsed={false} />
              <NavItem path="/settings" label="Settings" icon={Settings} isActive={isActive('/settings')} collapsed={false} />
                </>
              )}
            </nav>
            <div className="p-3 border-t border-gray-100">
              <button onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all">
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ── Light Sidebar (resume.io style) ─────────────────────────────────────── */}
      <aside
        className={`${collapsed ? 'w-[68px]' : 'w-[220px]'} hidden md:flex flex-shrink-0 flex-col transition-all duration-300 ease-in-out bg-white border-r border-gray-100`}
        style={{ position: 'sticky', top: 0, height: '100vh', overflowY: 'auto', overflowX: 'hidden' }}
      >
        {/* Logo */}
        <div className={`flex items-center gap-3 px-4 py-[18px] border-b border-gray-100 flex-shrink-0 ${collapsed ? 'justify-center px-3' : ''}`}>
          <div className="w-9 h-9 flex-shrink-0 rounded-xl overflow-hidden shadow-md bg-white flex items-center justify-center">
            <img src={fssLogo} alt="Fiscal Support Services" className="w-full h-full object-contain" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold text-gray-900 leading-tight truncate">Fiscal Support</p>
              <p className="text-[10px] text-gray-400 leading-tight">Helpdesk Platform</p>
            </div>
          )}
        </div>

        {/* User quick-card */}
        {!collapsed && (
          <div className="mx-3 mt-4 mb-1 flex items-center gap-2.5 p-2.5 rounded-xl bg-gradient-to-r from-gray-50 to-green-50/30 border border-gray-100/80 hover:border-green-100 transition-all duration-200">
            <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-white text-xs font-bold shadow-sm flex-shrink-0"
              style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
              <img
                src={avatarSrc}
                alt="Profile"
                className="w-full h-full object-cover"
                onError={() => {
                  if (avatarUrl && avatarOk) setAvatarOk(false);
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-gray-800 truncate">{user?.first_name} {user?.last_name}</p>
              <p className="text-[10px] text-gray-400 capitalize truncate">{user?.role}</p>
            </div>
          </div>
        )}

        {/* Nav */}
        <nav className={`flex-1 py-2 ${collapsed ? 'px-1.5' : 'px-2'} space-y-0.5`}>
          {user?.role === 'user' ? (
            <>
              <SectionLabel label="Client" collapsed={collapsed} />
          <NavItem path="/portal/client" label="Client Dashboard" icon={LayoutDashboard} isActive={isActive('/portal/client')} collapsed={collapsed} />
              <NavItem path="/tickets" label="My Tickets" icon={Ticket} isActive={isActive('/tickets')} collapsed={collapsed} />
              <NavItem path="/notifications" label="Notifications" icon={Bell} badge={unreadCount} isActive={isActive('/notifications')} collapsed={collapsed} />
              <SectionLabel label="Account" collapsed={collapsed} />
              <NavItem path="/profile" label="My Profile" icon={User} isActive={isActive('/profile')} collapsed={collapsed} />
              <NavItem path="/settings" label="Settings" icon={Settings} isActive={isActive('/settings')} collapsed={collapsed} />
            </>
          ) : (
            <>
          <SectionLabel label="Main" collapsed={collapsed} />
          <NavItem path="/dashboard"     label="Dashboard"          icon={LayoutDashboard} isActive={isActive('/dashboard')}     collapsed={collapsed} />
          <NavGroup label="Tickets" icon={Ticket} collapsed={collapsed} basePath="/tickets">
            <SubNavItem path="/tickets?view=my"         label="My Tickets"  icon={User}        />
            <SubNavItem path="/tickets?view=open"       label="In Progress" icon={CircleDot}   />
            <SubNavItem path="/tickets?view=solved"     label="Resolved"    icon={CheckCircle} />
            <SubNavItem path="/tickets?view=pending"    label="Pending"     icon={Clock}       />
            {!isTechnician && <SubNavItem path="/tickets?view=unassigned" label="Unassigned" icon={UserX} />}
          </NavGroup>
          <NavGroup label="Jobs" icon={Briefcase} collapsed={collapsed} basePath="/jobs">
            <SubNavItem path="/jobs?view=my"            label="My Jobs"     icon={User}        />
            <SubNavItem path="/jobs?view=in_progress"   label="In Progress" icon={CircleDot}   />
            <SubNavItem path="/jobs?view=complete"      label="Completed"   icon={CheckCircle} />
            <SubNavItem path="/jobs?view=pending"       label="Pending"     icon={Clock}       />
            {!isTechnician && <SubNavItem path="/jobs?view=unassigned" label="Unassigned" icon={UserX} />}
          </NavGroup>
          <NavItem path="/notifications" label="Notifications"      icon={Bell}            badge={unreadCount} isActive={isActive('/notifications')} collapsed={collapsed} />

          <SectionLabel label="Insights" collapsed={collapsed} />
          <NavItem path="/analytics"     label="Analytics"          icon={TrendingUp}      isActive={isActive('/analytics')}    collapsed={collapsed} />
          {isAdmin && <NavItem path="/workload" label="Workload" icon={Activity} isActive={isActive('/workload')} collapsed={collapsed} />}
          <NavItem path="/reports"       label="Reports"            icon={BarChart2}       isActive={isActive('/reports')}      collapsed={collapsed} />

          {isFinance && (
            <>
              <SectionLabel label="Finance" collapsed={collapsed} />
              <NavItem path="/accounts"   label="Accounts"   icon={DollarSign} isActive={isActive('/accounts')}   collapsed={collapsed} />
              <NavItem path="/quotations" label="Quotations" icon={FileCheck}   isActive={isActive('/quotations')} collapsed={collapsed} />
            </>
          )}

          {isFinance && (
            <>
              <SectionLabel label="CRM" collapsed={collapsed} />
              <NavItem path="/contacts" label="Contacts" icon={UserCircle2} isActive={isActive('/contacts')} collapsed={collapsed} />
            </>
          )}

          {isAdmin && (
            <>
              <SectionLabel label="Content" collapsed={collapsed} />
              <NavItem path="/content"    label="Content"    icon={Layers} isActive={isActive('/content')}    collapsed={collapsed} />
              <NavItem path="/newsletter" label="Newsletter" icon={Mail}   isActive={isActive('/newsletter')} collapsed={collapsed} />
            </>
          )}

          {isAdmin && (
            <>
              <SectionLabel label="Admin" collapsed={collapsed} />
              <NavItem path="/admin/users"   label="Users"              icon={Users}   isActive={isActive('/admin/users')}    collapsed={collapsed} />
              <NavItem path="/routing-rules" label="Routing Rules"      icon={Shuffle} isActive={isActive('/routing-rules')} collapsed={collapsed} />
              <NavItem path="/automation"    label="Automation"         icon={Zap}     isActive={isActive('/automation')}    collapsed={collapsed} />
            </>
          )}

          <SectionLabel label="Account" collapsed={collapsed} />
          <NavItem path="/profile"  label="My Profile" icon={User}     isActive={isActive('/profile')}  collapsed={collapsed} />
          <NavItem path="/settings" label="Settings"   icon={Settings} isActive={isActive('/settings')} collapsed={collapsed} />
          <a href="/portal" target="_blank" rel="noopener noreferrer"
            title={collapsed ? 'Client Portal' : undefined}
            className={`relative flex items-center justify-center px-2.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-gray-500 hover:bg-gray-50 hover:text-gray-800 ${collapsed ? 'justify-center px-2.5' : ''}`}>
            <Globe size={16} className="flex-shrink-0" />
            {!collapsed && <span className="flex-1 truncate">Client Portal</span>}
          </a>
            </>
          )}
        </nav>

        {/* Bottom: Logout + collapse */}
        <div className={`p-2 border-t border-gray-100 flex-shrink-0 flex ${collapsed ? 'flex-col items-center gap-1' : 'items-center gap-1'}`}>
          <button onClick={handleLogout} title="Logout"
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all ${collapsed ? 'w-full justify-center px-2.5' : 'flex-1'}`}>
            <LogOut size={15} />
            {!collapsed && <span>Logout</span>}
          </button>
          <button onClick={() => setCollapsed(!collapsed)} title={collapsed ? 'Expand' : 'Collapse'}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all flex-shrink-0">
            <PanelLeft size={15} className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </aside>

      {/* ── Right Column ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* ── Topbar ──────────────────────────────────────────────────────── */}
        <header className="sticky top-0 z-40 flex-shrink-0 bg-white border-b border-gray-100 shadow-[0_1px_4px_rgba(0,0,0,0.04)]">
          <div className="flex items-center h-[60px] px-6 gap-4">

            {/* Mobile hamburger */}
            <button onClick={() => setMobileNavOpen(true)}
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors flex-shrink-0">
              <Menu size={18} />
            </button>

            {/* Breadcrumb */}
            <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-hidden">
              {breadcrumbSegments.length === 0 ? (
                <p className="text-sm font-semibold text-gray-700">Dashboard</p>
              ) : breadcrumbSegments.map((seg, i) => (
                <span key={seg.path} className="flex items-center gap-1.5 min-w-0">
                  {i > 0 && <ChevronRight size={12} className="text-gray-300 flex-shrink-0" />}
                  {i === breadcrumbSegments.length - 1 ? (
                    <span className="text-sm font-semibold text-gray-800 truncate">{seg.label}</span>
                  ) : (
                    <Link to={seg.path} className="text-sm font-medium text-gray-400 hover:text-gray-700 transition-colors truncate hidden sm:block">{seg.label}</Link>
                  )}
                </span>
              ))}
            </div>

            {/* Command palette trigger */}
            <button onClick={() => setCmdOpen(true)}
              className="topbar-search hidden md:flex items-center gap-2 px-3.5 py-2 text-sm text-gray-400 bg-gray-50 border border-gray-200 rounded-xl hover:border-green-300 hover:bg-white hover:text-gray-600 transition-all duration-200">
              <Search size={14} />
              <span className="text-xs">Search…</span>
              <kbd className="flex items-center gap-0.5 text-[10px] font-medium text-gray-400 bg-white border border-gray-200 rounded px-1.5 py-0.5">
                <Command size={9} />K
              </kbd>
            </button>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button onClick={() => setNotifOpen(!notifOpen)}
                className="relative w-9 h-9 flex items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors">
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5">
                    <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="animate-dropdown absolute right-0 top-full mt-2 w-96 rounded-2xl overflow-hidden z-50 bg-white border border-gray-100 shadow-[0_16px_48px_rgba(0,0,0,0.14)]">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-gray-900 text-sm">Notifications</h3>
                      {unreadCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-red-50 text-red-600 rounded-full border border-red-100">{unreadCount}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button onClick={markAllRead} className="text-xs font-medium text-green-600 hover:text-green-800 flex items-center gap-1">
                          <CheckCheck size={12} /> All read
                        </button>
                      )}
                      <Link to="/notifications" onClick={() => setNotifOpen(false)} className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
                        View all <ExternalLink size={10} />
                      </Link>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center">
                        <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-gray-50 flex items-center justify-center">
                          <Bell size={18} className="text-gray-300" />
                        </div>
                        <p className="text-sm text-gray-400">All caught up!</p>
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((n) => {
                        const typeKey = n.notification_type || n.category || 'default';
                        const info = NOTIF_ICONS[typeKey] || NOTIF_ICONS.default;
                        return (
                          <div key={n.id}
                            onClick={() => { markRead(n.id); if (n.link) { navigate(n.link); setNotifOpen(false); } }}
                            className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors border-b border-gray-50 last:border-0 ${!n.is_read ? 'bg-green-50/50' : 'hover:bg-gray-50'}`}>
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${info.color}`}>
                              <info.icon size={14} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`text-xs leading-snug ${!n.is_read ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                                {n.title || n.message?.slice(0, 60)}
                              </p>
                              {n.message && n.title && (
                                <p className="text-[11px] text-gray-500 mt-0.5 overflow-hidden" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                                  {n.message}
                                </p>
                              )}
                              <p className="text-[10px] text-gray-400 mt-1">{formatRelativeTime(n.created_at)}</p>
                            </div>
                            {!n.is_read && <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0 mt-1.5" />}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User menu */}
            <div className="relative" ref={userRef}>
              <button onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
                <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-white text-xs font-bold shadow"
                  style={{ background: 'linear-gradient(135deg,#16a34a,#059669)' }}>
                  <img
                    src={avatarSrc}
                    alt="Profile"
                    className="w-full h-full object-cover"
                    onError={() => {
                      if (avatarUrl && avatarOk) setAvatarOk(false);
                    }}
                  />
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-gray-900 leading-tight">{user?.first_name} {user?.last_name}</p>
                  <p className="text-[10px] text-gray-400 capitalize">{user?.role}</p>
                </div>
                <ChevronDown size={13} className="text-gray-400 hidden sm:block" />
              </button>

              {userMenuOpen && (
                <div className="animate-dropdown absolute right-0 top-full mt-2 w-52 rounded-2xl overflow-hidden z-50 bg-white border border-gray-100 shadow-[0_16px_48px_rgba(0,0,0,0.12)]">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-900">{user?.first_name} {user?.last_name}</p>
                    <p className="text-xs text-gray-400">{user?.email}</p>
                    <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize bg-green-50 text-green-700 border border-green-100">
                      {user?.role}
                    </span>
                  </div>
                  <div className="p-1.5">
                    <Link to="/profile" onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                      <User size={14} className="text-gray-400" /> My Profile
                    </Link>
                    <Link to="/settings" onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                      <Settings size={14} className="text-gray-400" /> Settings
                    </Link>
                    <button onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors">
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ── Page Content ─────────────────────────────────────────────────── */}
        <main className="flex-1 p-6 overflow-auto pb-[calc(env(safe-area-inset-bottom)+96px)]">
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* ── Command Palette ───────────────────────────────────────────────── */}
      {cmdOpen && (
        <CommandPalette
          onClose={() => setCmdOpen(false)}
          isTechnician={isTechnician}
          onDenied={() => toast.error('Technicians cannot create new tickets or jobs.')}
        />
      )}

      {/* ── Floating Action Button (speed-dial) ─────────────────────────── */}
      <ConfirmDialog
        open={logoutOpen}
        title="Sign out?"
        message="You will be logged out of the helpdesk portal."
        confirmText="Sign out"
        cancelText="Stay logged in"
        onConfirm={confirmLogout}
        onCancel={() => setLogoutOpen(false)}
      />

      <QuickActionFAB navigate={navigate} />
    </div>
  );
};

/* ─── Quick Action FAB ───────────────────────────────────────────────────── */
const QuickActionFAB = ({ navigate }) => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const isTechnician = user?.role === 'technician';

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const actions = [
    { Icon: Ticket,    label: 'New Ticket',    path: '/tickets/new',      color: 'bg-blue-500 hover:bg-blue-600',   shadow: 'shadow-blue-200' },
    { Icon: Briefcase, label: 'New Job',       path: '/jobs/create',      color: 'bg-purple-500 hover:bg-purple-600', shadow: 'shadow-purple-200' },
    { Icon: FileCheck, label: 'New Quotation', path: '/quotations/new',   color: 'bg-emerald-500 hover:bg-emerald-600', shadow: 'shadow-emerald-200' },
    { Icon: Search,    label: 'Search',        path: null,                color: 'bg-amber-500 hover:bg-amber-600',  shadow: 'shadow-amber-200', onClick: () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true })) },
  ];

  return (
    <div
      className="fixed right-6 z-40 flex flex-col items-end gap-3"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 64px)' }}
    >
      {/* Speed-dial items */}
      <div className={`flex flex-col items-end gap-2 transition-all duration-200 ${
        open ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
      }`}>
        {actions.map(({ Icon, label, path, color, shadow, onClick }, idx) => (
          <button key={label}
            onClick={() => {
              if (isTechnician && (path === '/tickets/new' || path === '/jobs/create' || path === '/jobs/new')) {
                toast.error('Technicians cannot create new tickets or jobs.');
                setOpen(false);
                return;
              }
              if (isTechnician && path === '/quotations/new') {
                toast.error('Technicians cannot create quotations.');
                setOpen(false);
                return;
              }
              setOpen(false);
              onClick ? onClick() : navigate(path);
            }}
            style={{ animationDelay: `${idx * 60}ms` }}
            className={`animate-slide-in-right flex items-center gap-2.5 pl-3 pr-4 py-2 rounded-full text-white text-xs font-bold shadow-lg ${color} ${shadow} transition-all hover:scale-105 hover:-translate-y-0.5 active:scale-95`}>
            <div className="w-5 h-5 flex items-center justify-center">
              <Icon size={13} />
            </div>
            {label}
          </button>
        ))}
      </div>

      {/* Main FAB */}
      <button
        onClick={() => setOpen((o) => !o)}
        className={`w-12 h-12 rounded-full text-white shadow-lg shadow-green-300/60 flex items-center justify-center transition-all duration-300 ease-out hover:scale-110 hover:shadow-xl active:scale-95 btn-gradient-animated ${
          open ? 'rotate-45' : 'rotate-0'
        }`}
        title="Quick actions">
        <Plus size={20} />
      </button>

      {/* Backdrop */}
      {open && (
        <div className="fixed inset-0 -z-10" onClick={() => setOpen(false)} />
      )}
    </div>
  );
};
