import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { UserPlus, Mail, Lock, User, Phone, CheckCircle } from 'lucide-react';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    password2: '',
    first_name: '',
    last_name: '',
    phone: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.password2) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await register(formData);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      const errorData = err.response?.data;
      if (errorData) {
        const errorMessages = Object.entries(errorData)
          .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
          .join('; ');
        setError(errorMessages || 'Registration failed. Please try again.');
      } else {
        setError('Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const ic = "w-full bg-white/80 border border-gray-200/80 rounded-xl px-3.5 py-2.5 text-sm hover:border-gray-300 focus:border-green-400 focus:ring-2 focus:ring-green-400/20 outline-none transition-all";
  const lc = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-green-50/30 to-emerald-50/20 px-4">
        <div className="text-center space-y-4 animate-fade-in">
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
            <CheckCircle size={36} className="text-green-600" />
          </div>
          <h2 className="text-2xl font-black text-gray-900">Registration Successful!</h2>
          <p className="text-gray-500">Redirecting to login…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-green-50/30 to-emerald-50/20 px-4 py-12">
      <div className="w-full max-w-xl">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center mx-auto mb-4">
            <UserPlus size={28} className="text-green-600" />
          </div>
          <h1 className="text-3xl font-black text-gray-900">Create Account</h1>
          <p className="text-gray-500 mt-1 text-sm">Join the Fiscal Support Services Helpdesk</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50/80 border border-red-200/70 text-red-700 text-sm px-4 py-3 rounded-xl">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={lc}>First Name *</label>
                <input name="first_name" value={formData.first_name} onChange={handleChange}
                  placeholder="Enter first name" required className={ic} />
              </div>
              <div>
                <label className={lc}>Last Name *</label>
                <input name="last_name" value={formData.last_name} onChange={handleChange}
                  placeholder="Enter last name" required className={ic} />
              </div>
            </div>

            <div>
              <label className={lc}>Username *</label>
              <input name="username" value={formData.username} onChange={handleChange}
                placeholder="Choose a username" required className={ic} />
            </div>

            <div>
              <label className={lc}>Email *</label>
              <input name="email" type="email" value={formData.email} onChange={handleChange}
                placeholder="Enter your email" required className={ic} />
            </div>

            <div>
              <label className={lc}>Phone Number</label>
              <input name="phone" type="tel" value={formData.phone} onChange={handleChange}
                placeholder="Enter phone number" className={ic} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={lc}>Password *</label>
                <input name="password" type="password" value={formData.password} onChange={handleChange}
                  placeholder="Create a password" required className={ic} />
              </div>
              <div>
                <label className={lc}>Confirm Password *</label>
                <input name="password2" type="password" value={formData.password2} onChange={handleChange}
                  placeholder="Confirm password" required className={ic} />
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50 mt-2">
              <UserPlus size={15} />
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>

          <div className="mt-5 text-center">
            <p className="text-sm text-gray-500">
              Already have an account?{' '}
              <Link to="/login" className="text-green-700 font-bold hover:text-green-900 transition-colors">
                Sign in
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">Fiscal Support Services Helpdesk © 2026</p>
      </div>
    </div>
  );
};
