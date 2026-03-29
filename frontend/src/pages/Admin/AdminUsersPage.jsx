import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { userService, departmentService } from '../../services/api';
import {
  Users, Plus, Search, Edit2, X, CheckCircle, XCircle,
  Shield, Mail, Phone, Building2, ChevronDown, UserCheck, UserX,
  Cpu, ToggleLeft, ToggleRight, Hash
} from 'lucide-react';
import { formatDate } from '../../utils/formatters';

const SKILL_PRESETS = [
  'networking', 'infrastructure', 'email', 'microsoft365', 'exchange',
  'hardware', 'printers', 'desktops', 'software', 'windows', 'office365',
  'sage_pastel', 'accounting_software', 'payroll', 'security', 'access_control',
  'backup', 'disaster_recovery', 'general_support',
];

const SkillsModal = ({ user, onSave, onClose }) => {
  const [skills, setSkills] = useState(user.skills || []);
  const [maxTickets, setMaxTickets] = useState(user.max_tickets ?? '');
  const [maxJobs, setMaxJobs] = useState(user.max_jobs ?? '');
  const [isOnDuty, setIsOnDuty] = useState(user.is_on_duty !== false);
  const [customSkill, setCustomSkill] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleSkill = (s) =>
    setSkills((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  const addCustom = () => {
    const s = customSkill.trim().toLowerCase().replace(/\s+/g, '_');
    if (s && !skills.includes(s)) setSkills((prev) => [...prev, s]);
    setCustomSkill('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(user.id, skills, maxTickets || null, maxJobs || null, isOnDuty);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const fieldCls = 'w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all';

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-gray-100">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
              <Cpu size={13} className="text-blue-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Skills &amp; Capacity</h3>
              <p className="text-[11px] text-gray-400">{user.first_name || user.username}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100"><X size={16} /></button>
        </div>
        <div className="px-6 py-5 space-y-5">

          {/* On-duty toggle */}
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
            <div>
              <p className="text-sm font-semibold text-gray-800">On Duty</p>
              <p className="text-xs text-gray-400 mt-0.5">Available for auto-assignment</p>
            </div>
            <button onClick={() => setIsOnDuty((v) => !v)} className="flex-shrink-0">
              {isOnDuty
                ? <ToggleRight size={28} className="text-green-500" />
                : <ToggleLeft size={28} className="text-gray-300" />}
            </button>
          </div>

          {/* Workload caps */}
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Per-Agent Caps <span className="font-normal normal-case text-gray-400">(blank = use global default)</span></p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">Max open tickets</label>
                <input type="number" min="1" max="50" value={maxTickets} onChange={(e) => setMaxTickets(e.target.value)}
                  placeholder="Global default" className={fieldCls} />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-500 block mb-1">Max open jobs</label>
                <input type="number" min="1" max="50" value={maxJobs} onChange={(e) => setMaxJobs(e.target.value)}
                  placeholder="Global default" className={fieldCls} />
              </div>
            </div>
          </div>

          {/* Skills presets */}
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Skills</p>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {SKILL_PRESETS.map((s) => (
                <button key={s} type="button" onClick={() => toggleSkill(s)}
                  className={`text-[11px] px-2.5 py-1 rounded-full font-semibold border transition-all ${
                    skills.includes(s)
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-blue-300 hover:text-blue-600'
                  }`}>
                  {s.replace(/_/g,' ')}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={customSkill} onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())}
                placeholder="Custom skill (Enter to add)"
                className={fieldCls + ' flex-1'} />
              <button type="button" onClick={addCustom}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs transition-all">
                Add
              </button>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button onClick={handleSave} disabled={saving}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            <button onClick={onClose}
              className="px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ROLES = ['user', 'technician', 'manager', 'accounts', 'admin'];
const ROLE_CFG = {
  admin:      { cls: 'bg-red-100/90 text-red-700 border border-red-200/70',       dot: 'bg-red-500' },
  manager:    { cls: 'bg-violet-100/90 text-violet-700 border border-violet-200/70', dot: 'bg-violet-500' },
  technician: { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',     dot: 'bg-blue-500' },
  accounts:   { cls: 'bg-amber-100/90 text-amber-700 border border-amber-200/70',  dot: 'bg-amber-500' },
  user:       { cls: 'bg-gray-100/90 text-gray-500 border border-gray-200/70',     dot: 'bg-gray-400' },
};
const RoleBadge = ({ role }) => {
  const c = ROLE_CFG[role] || ROLE_CFG.user;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />{role}
    </span>
  );
};

const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-gray-100">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        <button onClick={onClose} className="p-1.5 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
          <X size={16} />
        </button>
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  </div>
);

const UserForm = ({ initial, departments, onSave, onCancel, loading, isCreate }) => {
  const [form, setForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    role: 'technician',
    phone: '',
    department: '',
    is_active: true,
    password: '',
    ...initial,
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.username.trim()) { toast.error('Username is required'); return; }
    if (!form.email.trim()) { toast.error('Email is required'); return; }
    if (isCreate && !form.password.trim()) { toast.error('Password is required for new users'); return; }
    onSave(form);
  };

  const fieldCls = "w-full bg-white/90 border border-gray-200/80 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-400 focus:ring-2 focus:ring-green-400/20 outline-none transition-all";
  const labelCls = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {[['First Name','first_name',false,''],['Last Name','last_name',false,''],
          ['Username *','username',false,''],['Email *','email',true,''],
        ].map(([label, key, isEmail, ph]) => (
          <div key={key}>
            <label className={labelCls}>{label}</label>
            <input type={isEmail ? 'email' : 'text'} value={form[key] || ''} placeholder={ph}
              onChange={(e) => set(key, e.target.value)} className={fieldCls} />
          </div>
        ))}
        <div>
          <label className={labelCls}>Role</label>
          <select value={form.role} onChange={(e) => set('role', e.target.value)} className={fieldCls}>
            {ROLES.map((r) => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Department</label>
          <select value={form.department || ''} onChange={(e) => set('department', e.target.value || null)} className={fieldCls}>
            <option value="">No department</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div className="col-span-2">
          <label className={labelCls}>Phone Number</label>
          <input value={form.phone || ''} onChange={(e) => set('phone', e.target.value)}
            placeholder="+263 77 000 0000" className={fieldCls} />
        </div>
        {isCreate && (
          <div className="col-span-2">
            <label className={labelCls}>Temporary Password *</label>
            <input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} className={fieldCls} />
          </div>
        )}
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer">
        <div className={`w-9 h-5 rounded-full transition-all ${form.is_active ? 'bg-green-500' : 'bg-gray-300'} relative`}
          onClick={() => set('is_active', !form.is_active)}>
          <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${form.is_active ? 'left-4' : 'left-0.5'}`} />
        </div>
        <span className="text-sm font-medium text-gray-700">Account is active</span>
      </label>

      <div className="flex gap-2 pt-2">
        <button type="submit" disabled={loading}
          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
          {loading ? 'Saving…' : isCreate ? 'Create User' : 'Save Changes'}
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
          Cancel
        </button>
      </div>
    </form>
  );
};

export const AdminUsersPage = () => {
  const [users, setUsers] = useState([]);
  const [pendingClients, setPendingClients] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 20;

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PAGE_SIZE };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.is_active = statusFilter === 'active';
      const [usersData, deptData, clientProfiles] = await Promise.all([
        userService.getAll(params),
        departmentService.getAll().catch(() => []),
        userService.getClientProfiles().catch(() => []),
      ]);
      setUsers(usersData?.results || usersData || []);
      setTotalCount(usersData?.count || (usersData?.results || usersData || []).length);
      setDepartments(deptData?.results || deptData || []);
      const pending = (clientProfiles?.results || clientProfiles || []).filter((c) => !c.user_activated);
      setPendingClients(pending);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, search, roleFilter, statusFilter]);

  const handleSave = async (data) => {
    setSaving(true);
    try {
      if (editItem?.id) {
        const updated = await userService.update(editItem.id, data);
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
        toast.success('User updated');
      } else {
        const created = await userService.create({ ...data, password2: data.password });
        setUsers((prev) => [created, ...prev]);
        setTotalCount((c) => c + 1);
        toast.success('User created');
      }
      setShowModal(false);
      setEditItem(null);
    } catch (err) {
      const errs = err?.response?.data;
      if (errs && typeof errs === 'object') {
        const msg = Object.entries(errs).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ');
        toast.error(msg);
      } else {
        toast.error('Failed to save user');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      const updated = (user.is_active && user.is_activated)
        ? await userService.deactivate(user.id)
        : await userService.activate(user.id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`${updated.is_active ? 'Activated' : 'Deactivated'} ${updated.username}`);
    } catch {
      toast.error('Failed to update user status');
    }
  };

  const handleApproveClient = async (client) => {
    try {
      const updated = await userService.activate(client.user_id);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setPendingClients((prev) => prev.filter((c) => c.user_id !== client.user_id));
      toast.success(`Approved ${client.registration_email}`);
    } catch {
      toast.error('Failed to approve client');
    }
  };

  const handleRoleChange = async (user, role) => {
    try {
      const updated = await userService.update(user.id, { role });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(`Role updated to ${role}`);
    } catch {
      toast.error('Failed to update role');
    }
  };

  const handleSkillsSave = async (userId, skills, maxTickets, maxJobs, isOnDuty) => {
    try {
      const updated = await userService.updateSkills(userId, skills, maxTickets, maxJobs);
      await userService.update(userId, { is_on_duty: isOnDuty });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updated, is_on_duty: isOnDuty } : u)));
      toast.success('Skills and capacity saved');
    } catch {
      toast.error('Failed to save skills');
    }
  };

  const [skillsUser, setSkillsUser] = useState(null);

  const depName = (id) => departments.find((d) => d.id === id)?.name || '—';

  return (
    <div className="space-y-5 animate-fade-in">
      {pendingClients.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-100 shadow-sm px-5 py-4">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center">
                <UserCheck size={18} className="text-amber-600" />
              </div>
              <div>
                <h2 className="text-lg font-black text-gray-900">Pending Client Approvals</h2>
                <p className="text-xs text-gray-400 font-medium mt-0.5">
                  {pendingClients.length} waiting for activation
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-amber-50/60 border-b border-amber-100/80">
                  {['Client','Company','TIN','Requested','Action'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-amber-600/70 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendingClients.map((c) => (
                  <tr key={c.id} className="border-b border-amber-100/60 hover:bg-amber-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">{c.registration_full_name || c.registration_username}</div>
                      <div className="text-xs text-gray-500">{c.registration_email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{c.registration_company_name || '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">{c.registration_tin_number || '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{formatDate(c.created_at)}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => handleApproveClient(c)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-green-600 text-white hover:bg-green-700 transition-all">
                        Approve
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-green-50 flex items-center justify-center">
              <Users size={18} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">User Management</h1>
              <p className="text-xs text-gray-400 font-medium mt-0.5">{totalCount.toLocaleString()} total users</p>
            </div>
          </div>
          <button onClick={() => { setEditItem(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
            <Plus size={15} /> Add User
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search users…"
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all" />
        </div>
        <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all">
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3 text-gray-400">
            <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
            <span className="text-sm">Loading users…</span>
          </div>
        ) : users.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
              <Users size={24} className="text-gray-300" />
            </div>
            <p className="font-semibold text-gray-500">No users found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100/80">
                  {['User','Role','Department','Contact','Status','Joined','Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors group">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center text-green-700 font-black text-sm flex-shrink-0">
                          {(u.first_name?.[0] || u.username?.[0] || '?').toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 group-hover:text-green-700 transition-colors text-sm">
                            {u.first_name ? `${u.first_name} ${u.last_name || ''}` : u.username}
                          </p>
                          <p className="text-xs text-gray-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select value={u.role} onChange={(e) => handleRoleChange(u, e.target.value)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer outline-none appearance-none ${(ROLE_CFG[u.role] || ROLE_CFG.user).cls}`}>
                        {ROLES.map((r) => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 font-medium">{depName(u.department)}</td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-gray-500 space-y-0.5">
                        <div className="flex items-center gap-1.5"><Mail size={10} className="text-gray-400" /> {u.email}</div>
                        {u.phone && <div className="flex items-center gap-1.5"><Phone size={10} className="text-gray-400" /> {u.phone}</div>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                    {u.is_activated && u.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100/90 text-green-700 border border-green-200/70">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Active
                      </span>
                    ) : u.is_activated && !u.is_active ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100/90 text-gray-500 border border-gray-200/70">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400" /> Inactive
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100/90 text-amber-700 border border-amber-200/70">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Pending
                      </span>
                    )}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">{formatDate(u.date_joined)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditItem(u); setShowModal(true); }}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-violet-600 hover:bg-violet-50 transition-all" title="Edit user">
                          <Edit2 size={13} />
                        </button>
                        {u.role === 'technician' && (
                          <button onClick={() => setSkillsUser(u)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all" title="Skills &amp; Capacity">
                            <Cpu size={13} />
                          </button>
                        )}
                        <button onClick={() => handleToggleActive(u)}
                          className={`p-1.5 rounded-lg transition-all ${u.is_active ? 'text-amber-500 hover:bg-amber-50' : 'text-green-600 hover:bg-green-50'}`}
                          title={u.is_active ? 'Deactivate' : 'Activate'}>
                          {u.is_active ? <UserX size={13} /> : <UserCheck size={13} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalCount > PAGE_SIZE && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100/80 bg-gray-50/60">
            <span className="text-xs text-gray-400 font-medium">
              Showing {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE,totalCount)} of {totalCount}
            </span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white/90 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-all">
                ← Previous
              </button>
              <button disabled={page * PAGE_SIZE >= totalCount} onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white/90 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-all">
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Skills Modal */}
      {skillsUser && (
        <SkillsModal
          user={skillsUser}
          onSave={handleSkillsSave}
          onClose={() => setSkillsUser(null)}
        />
      )}

      {/* Edit/Create Modal */}
      {showModal && (
        <Modal
          title={editItem ? `Edit User: ${editItem.username}` : 'Create New User'}
          onClose={() => { setShowModal(false); setEditItem(null); }}
        >
          <UserForm
            initial={editItem}
            departments={departments}
            onSave={handleSave}
            onCancel={() => { setShowModal(false); setEditItem(null); }}
            loading={saving}
            isCreate={!editItem}
          />
        </Modal>
      )}
    </div>
  );
};
