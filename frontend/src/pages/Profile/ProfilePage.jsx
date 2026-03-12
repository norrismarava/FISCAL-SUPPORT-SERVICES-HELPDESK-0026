import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { userService } from '../../services/api';
import { Input } from '../../components/ui/Input';
import { User, Mail, Phone, Save, Shield, BadgeCheck, Building2, AtSign, ToggleLeft, ToggleRight, Cpu } from 'lucide-react';

export const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [isOnDuty, setIsOnDuty] = useState(user?.is_on_duty !== false);
  const [dutyLoading, setDutyLoading] = useState(false);

  const isFieldStaff = ['technician', 'admin', 'manager'].includes(user?.role);

  const handleToggleDuty = async () => {
    setDutyLoading(true);
    try {
      const result = await userService.toggleDuty(!isOnDuty);
      setIsOnDuty(result.is_on_duty);
      toast.success(result.message || (result.is_on_duty ? 'You are now ON DUTY' : 'You are now OFF DUTY'));
    } catch {
      toast.error('Failed to update duty status');
    } finally {
      setDutyLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setLoading(true);

    try {
      await updateUser(formData);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || user?.username?.[0]?.toUpperCase() || '?';

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">

      {/* ── Hero banner ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-green-100 flex items-center justify-center text-green-700 text-3xl font-black flex-shrink-0">
            {initials}
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900">{user?.first_name} {user?.last_name}</h1>
            <p className="text-gray-400 text-sm capitalize mt-0.5">{user?.role} · {user?.email}</p>
            <span className={`inline-flex items-center gap-1 mt-2 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              user?.is_active ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'
            }`}>
              <BadgeCheck size={11} /> {user?.is_active ? 'Active account' : 'Inactive'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* ── Edit Profile form ── */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center">
                <User size={12} className="text-green-600" />
              </div>
              <h2 className="text-sm font-bold text-gray-800">Edit Profile</h2>
            </div>
          </div>
          <div className="p-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              {success && (
                <div className="flex items-center gap-2.5 px-4 py-3 bg-green-50 border border-green-200 text-green-700 rounded-xl text-sm font-semibold">
                  <BadgeCheck size={15} /> Profile updated successfully!
                </div>
              )}
              {error && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{error}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="First Name" name="first_name" value={formData.first_name} onChange={handleChange} icon={<User size={16} />} required />
                <Input label="Last Name" name="last_name" value={formData.last_name} onChange={handleChange} icon={<User size={16} />} required />
              </div>
              <Input label="Email" name="email" type="email" value={formData.email} onChange={handleChange} icon={<Mail size={16} />} required />
              <Input label="Phone" name="phone" type="tel" value={formData.phone} onChange={handleChange} icon={<Phone size={16} />} />
              <div className="pt-2">
                <button type="submit" disabled={loading}
                  className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
                  {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={14} />}
                  {loading ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ── Account info sidebar ── */}
        <div className="space-y-4">

          {/* On-duty toggle — technicians, admins, managers only */}
          {isFieldStaff && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center">
                    <Cpu size={11} className="text-green-600" />
                  </div>
                  <h2 className="text-sm font-bold text-gray-800">Availability</h2>
                </div>
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      {isOnDuty ? 'Currently On Duty' : 'Currently Off Duty'}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {isOnDuty
                        ? 'You are visible for auto-assignment'
                        : 'You are hidden from auto-assignment'}
                    </p>
                  </div>
                  <button onClick={handleToggleDuty} disabled={dutyLoading} className="flex-shrink-0 disabled:opacity-50">
                    {isOnDuty
                      ? <ToggleRight size={32} className="text-green-500" />
                      : <ToggleLeft size={32} className="text-gray-300" />}
                  </button>
                </div>

                {/* Skills display */}
                {user?.skills?.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {user.skills.map((s) => (
                        <span key={s} className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                          {s.replace(/_/g,' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Workload caps */}
                {(user?.max_tickets || user?.max_jobs) && (
                  <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 gap-3">
                    {user.max_tickets && (
                      <div className="bg-gray-50 rounded-xl p-2.5 text-center">
                        <p className="text-lg font-black text-gray-800">{user.max_tickets}</p>
                        <p className="text-[10px] text-gray-400 font-semibold">Max Tickets</p>
                      </div>
                    )}
                    {user.max_jobs && (
                      <div className="bg-gray-50 rounded-xl p-2.5 text-center">
                        <p className="text-lg font-black text-gray-800">{user.max_jobs}</p>
                        <p className="text-[10px] text-gray-400 font-semibold">Max Jobs</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Account info */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-green-50 flex items-center justify-center">
                  <Shield size={11} className="text-green-600" />
                </div>
                <h2 className="text-sm font-bold text-gray-800">Account Info</h2>
              </div>
            </div>
            <div className="p-5 space-y-4">
              {[{ icon: AtSign, label: 'Username', value: user?.username },
                { icon: Shield, label: 'Role', value: user?.role, cap: true },
                ...(user?.department_name ? [{ icon: Building2, label: 'Department', value: user.department_name }] : []),
                { icon: BadgeCheck, label: 'Status', value: user?.is_active ? 'Active' : 'Inactive' },
              ].map(({ icon: Icon, label, value, cap }) => (
                <div key={label} className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon size={13} className="text-gray-400" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{label}</p>
                    <p className={`text-sm font-semibold text-gray-800 mt-0.5 ${cap ? 'capitalize' : ''}`}>{value || '—'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
