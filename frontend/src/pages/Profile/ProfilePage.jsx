import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { userService } from '../../services/api';
import { Input } from '../../components/ui/Input';
import {
  User,
  Mail,
  Phone,
  Save,
  Shield,
  BadgeCheck,
  Building2,
  AtSign,
  ToggleLeft,
  ToggleRight,
  Cpu,
  Camera,
  Trash2,
} from 'lucide-react';

const MAX_ORIGINAL_SIZE = 5 * 1024 * 1024; // 5MB before processing
const MAX_UPLOAD_SIZE = 2 * 1024 * 1024; // 2MB after processing
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const resolveAvatarUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
  const root = apiBase.replace(/\/api\/?$/, '');
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return `${root}${normalized}`;
};

const loadImage = (file) => new Promise((resolve, reject) => {
  const img = new Image();
  const objectUrl = URL.createObjectURL(file);
  img.onload = () => {
    URL.revokeObjectURL(objectUrl);
    resolve(img);
  };
  img.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    reject(new Error('Unable to read image file.'));
  };
  img.src = objectUrl;
});

const processAvatar = async (file) => {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Only JPG, PNG, or WebP images are allowed.');
  }
  if (file.size > MAX_ORIGINAL_SIZE) {
    throw new Error('Image is too large. Max 5MB before processing.');
  }

  const img = await loadImage(file);
  const size = Math.min(img.width, img.height);
  const sx = Math.round((img.width - size) / 2);
  const sy = Math.round((img.height - size) / 2);
  const target = 512;

  const canvas = document.createElement('canvas');
  canvas.width = target;
  canvas.height = target;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to process image.');

  ctx.drawImage(img, sx, sy, size, size, 0, 0, target, target);

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.9);
  });

  if (!blob) throw new Error('Unable to process image.');
  if (blob.size > MAX_UPLOAD_SIZE) {
    throw new Error('Processed image is too large. Try a smaller photo.');
  }

  const processedFile = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
  const previewUrl = URL.createObjectURL(blob);
  return { file: processedFile, previewUrl };
};

export const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(resolveAvatarUrl(user?.avatar));
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [isOnDuty, setIsOnDuty] = useState(user?.is_on_duty !== false);
  const [dutyLoading, setDutyLoading] = useState(false);

  const isFieldStaff = ['technician', 'admin', 'manager'].includes(user?.role);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(resolveAvatarUrl(user?.avatar));
    }
  }, [user?.avatar, avatarFile]);

  useEffect(() => {
    if (!avatarPreview?.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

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

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError('');
    setAvatarBusy(true);
    try {
      const processed = await processAvatar(file);
      setAvatarFile(processed.file);
      setAvatarPreview(processed.previewUrl);
    } catch (err) {
      setAvatarFile(null);
      setAvatarPreview(resolveAvatarUrl(user?.avatar));
      setAvatarError(err.message || 'Unable to process image.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError('');
    setAvatarBusy(true);
    try {
      await updateUser({ avatar: null });
      setAvatarFile(null);
      setAvatarPreview('');
      toast.success('Profile photo removed.');
    } catch {
      setAvatarError('Failed to remove profile photo.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setLoading(true);

    try {
      if (avatarFile) {
        const payload = new FormData();
        payload.append('first_name', formData.first_name);
        payload.append('last_name', formData.last_name);
        payload.append('email', formData.email);
        payload.append('phone', formData.phone || '');
        payload.append('avatar', avatarFile);
        await updateUser(payload);
        setAvatarFile(null);
      } else {
        await updateUser(formData);
      }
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

      {/* Hero banner */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-5">
          <div className="relative w-20 h-20 flex-shrink-0">
            <div className="w-20 h-20 rounded-2xl bg-green-100 flex items-center justify-center text-green-700 text-3xl font-black overflow-hidden">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <label className="absolute -bottom-2 -right-2 w-9 h-9 rounded-xl bg-white border border-gray-200 shadow-sm flex items-center justify-center cursor-pointer hover:bg-gray-50">
              <Camera size={16} className="text-gray-500" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
                disabled={avatarBusy}
              />
            </label>
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900">{user?.first_name} {user?.last_name}</h1>
            <p className="text-gray-400 text-sm capitalize mt-0.5">{user?.role} - {user?.email}</p>
            <span className={`inline-flex items-center gap-1 mt-2 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              user?.is_active ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'
            }`}>
              <BadgeCheck size={11} /> {user?.is_active ? 'Active account' : 'Inactive'}
            </span>
            {avatarFile && (
              <p className="text-[11px] text-gray-400 mt-2">New photo selected - click "Save Changes" to apply.</p>
            )}
            {avatarError && (
              <p className="text-[11px] text-red-600 mt-2">{avatarError}</p>
            )}
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={avatarBusy || !avatarPreview}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 hover:text-red-600 disabled:opacity-40"
              >
                <Trash2 size={12} /> Remove photo
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Edit Profile form */}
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
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Account info sidebar */}
        <div className="space-y-4">

          {/* On-duty toggle - technicians, admins, managers only */}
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
                          {s.replace(/_/g, ' ')}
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
                    <p className={`text-sm font-semibold text-gray-800 mt-0.5 ${cap ? 'capitalize' : ''}`}>{value || '-'}</p>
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
