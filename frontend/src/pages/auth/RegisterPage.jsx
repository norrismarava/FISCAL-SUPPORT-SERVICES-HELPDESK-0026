import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { User, Mail, Lock, Phone, AtSign, Eye, EyeOff, CheckCircle2, Zap, BarChart2, Shield, Users, Building2, Hash } from 'lucide-react';
import fssLogo from '../../assets/FSSHELPDESKlooo.png';

const FEATURES = [
  { icon: Zap,         text: 'Smart ticket routing & triage' },
  { icon: BarChart2,   text: 'Real-time analytics & SLA monitoring' },
  { icon: Shield,      text: 'Full audit trail & RBAC security' },
  { icon: Users,       text: 'Multi-role collaboration platform' },
];

const glassInput = {
  width: '100%',
  background: 'rgba(255,255,255,0.07)',
  border: '1px solid rgba(255,255,255,0.15)',
  borderRadius: '0.75rem',
  padding: '0.7rem 0.875rem 0.7rem 2.6rem',
  fontSize: '0.875rem',
  color: '#fff',
  outline: 'none',
  transition: 'all 0.2s ease',
};

const GlassInput = ({ icon: Icon, type = 'text', placeholder, name, value, onChange, required, rightEl }) => (
  <div className="relative">
    <Icon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'rgba(134,239,172,0.6)' }} />
    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      style={glassInput}
      className="placeholder-green-300/30 focus:border-green-400/60 focus:bg-white/10 focus:shadow-[0_0_0_3px_rgba(34,197,94,0.15)]"
    />
    {rightEl && <div className="absolute right-3.5 top-1/2 -translate-y-1/2">{rightEl}</div>}
  </div>
);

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
    company_name: '',
    tin_number: '',
    role: 'user',
  });
  const [showPwd, setShowPwd] = useState(false);
  const [showPwd2, setShowPwd2] = useState(false);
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
      setTimeout(() => navigate('/pending-approval'), 1200);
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

  const labelCls = 'block text-[11px] font-bold uppercase tracking-widest mb-1.5' +
    ' ' + 'text-green-300/60';

  return (
    <div className="min-h-screen flex" style={{ background: 'linear-gradient(135deg, #0a2814 0%, #0d3a1c 50%, #051a0c 100%)' }}>

      {/* ── Animated background orbs ── */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="auth-orb-1 absolute -top-40 -right-40 w-96 h-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #16a34a, transparent 70%)' }} />
        <div className="auth-orb-2 absolute bottom-10 -left-32 w-80 h-80 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #10b981, transparent 70%)' }} />
        <div className="auth-orb-3 absolute top-1/2 right-1/4 w-64 h-64 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #22c55e, transparent 70%)' }} />
        <div className="absolute inset-0 opacity-[0.04]"
          style={{ backgroundImage: 'linear-gradient(rgba(34,197,94,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(34,197,94,0.4) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      {/* ── Left panel (branding) ── */}
      <div className="hidden lg:flex flex-col justify-between w-[44%] p-12 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-white flex items-center justify-center shadow-md flex-shrink-0"
            style={{ boxShadow: '0 4px 16px rgba(22,163,74,0.35)' }}>
            <img src={fssLogo} alt="Fiscal Support Services" className="w-full h-full object-contain" />
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">Fiscal Support Services</p>
            <p className="text-xs leading-tight" style={{ color: 'rgba(74,222,128,0.6)' }}>Helpdesk Platform</p>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6"
              style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', color: '#4ade80' }}>
              Request Account Access
            </div>
            <h1 className="text-4xl font-black text-white leading-tight mb-4"
              style={{ textShadow: '0 2px 20px rgba(0,0,0,0.3)' }}>
              Join World-Class<br />
              <span style={{ background: 'linear-gradient(135deg, #4ade80, #10b981)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Service Delivery
              </span>
            </h1>
            <p className="text-base leading-relaxed max-w-sm" style={{ color: 'rgba(187,247,208,0.6)' }}>
              Full-featured helpdesk with audit trails, smart routing, and real-time analytics.
            </p>
          </div>
          <div className="space-y-3">
            {FEATURES.map(({ icon: Icon, text }, i) => (
              <div key={text} className="flex items-center gap-3 animate-fade-in" style={{ animationDelay: `${i * 100}ms` }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.2)' }}>
                  <Icon size={15} style={{ color: '#4ade80' }} />
                </div>
                <span className="text-sm" style={{ color: 'rgba(187,247,208,0.75)' }}>{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs" style={{ color: 'rgba(74,222,128,0.3)' }}>© 2026 Fiscal Support Services. All rights reserved.</p>
      </div>

      {/* ── Right panel (form) ── */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-10 relative z-10 overflow-y-auto">
        <div className="w-full max-w-md py-6">

          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 mb-8 justify-center">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white flex items-center justify-center shadow-md">
              <img src={fssLogo} alt="Fiscal Support Services" className="w-full h-full object-contain" />
            </div>
            <p className="text-white font-bold text-sm">Fiscal Support Services</p>
          </div>

          {success ? (
            <div className="rounded-3xl p-10 text-center animate-bounce-in"
              style={{ background: 'rgba(255,255,255,0.07)', backdropFilter: 'blur(40px) saturate(1.5)', WebkitBackdropFilter: 'blur(40px) saturate(1.5)', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 32px 80px rgba(0,0,0,0.4)' }}>
              <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
                style={{ background: 'rgba(34,197,94,0.2)', border: '2px solid rgba(34,197,94,0.4)' }}>
                <CheckCircle2 size={36} style={{ color: '#4ade80' }} />
              </div>
              <h2 className="text-2xl font-black text-white mb-2">Account Created!</h2>
              <p className="text-sm" style={{ color: 'rgba(187,247,208,0.6)' }}>Redirecting to sign in…</p>
            </div>
          ) : (
            <div className="rounded-3xl p-8 animate-fade-in-scale"
              style={{ background: 'rgba(255,255,255,0.07)', backdropFilter: 'blur(40px) saturate(1.5)', WebkitBackdropFilter: 'blur(40px) saturate(1.5)', border: '1px solid rgba(255,255,255,0.12)', boxShadow: '0 32px 80px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)' }}>

              <div className="mb-6">
                <h2 className="text-2xl font-black text-white mb-1">Create Client Account</h2>
                <p className="text-sm" style={{ color: 'rgba(187,247,208,0.5)' }}>Client registrations are verified by admins before access is granted</p>
              </div>

              {error && (
                <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl animate-slide-down"
                  style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)' }}>
                  <div className="w-4 h-4 rounded-full bg-red-500 flex-shrink-0 mt-0.5 flex items-center justify-center">
                    <span className="text-white text-[9px] font-black">!</span>
                  </div>
                  <p className="text-sm" style={{ color: '#fca5a5' }}>{error}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>First Name</label>
                    <GlassInput icon={User} name="first_name" value={formData.first_name} onChange={handleChange} placeholder="First name" required />
                  </div>
                  <div>
                    <label className={labelCls}>Last Name</label>
                    <GlassInput icon={User} name="last_name" value={formData.last_name} onChange={handleChange} placeholder="Last name" required />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Username</label>
                  <GlassInput icon={AtSign} name="username" value={formData.username} onChange={handleChange} placeholder="Choose a username" required />
                </div>

                <div>
                  <label className={labelCls}>Email Address</label>
                  <GlassInput icon={Mail} type="email" name="email" value={formData.email} onChange={handleChange} placeholder="your@email.com" required />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Company Name</label>
                    <GlassInput icon={Building2} name="company_name" value={formData.company_name} onChange={handleChange} placeholder="Your company / organisation" required />
                  </div>
                  <div>
                    <label className={labelCls}>TIN Number</label>
                    <GlassInput icon={Hash} name="tin_number" value={formData.tin_number} onChange={handleChange} placeholder="Tax Identification Number" required />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Phone Number <span style={{ color: 'rgba(134,239,172,0.35)' }}>(optional)</span></label>
                  <GlassInput icon={Phone} type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="+1 (555) 000-0000" />
                </div>
                <p className="text-[11px]" style={{ color: 'rgba(134,239,172,0.55)' }}>
                  Client registrations are verified by admins before access is granted.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Password</label>
                    <GlassInput icon={Lock} type={showPwd ? 'text' : 'password'} name="password" value={formData.password} onChange={handleChange} placeholder="Create password" required
                      rightEl={
                        <button type="button" onClick={() => setShowPwd(!showPwd)} className="p-1" style={{ color: 'rgba(134,239,172,0.5)' }}>
                          {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      } />
                  </div>
                  <div>
                    <label className={labelCls}>Confirm</label>
                    <GlassInput icon={Lock} type={showPwd2 ? 'text' : 'password'} name="password2" value={formData.password2} onChange={handleChange} placeholder="Confirm password" required
                      rightEl={
                        <button type="button" onClick={() => setShowPwd2(!showPwd2)} className="p-1" style={{ color: 'rgba(134,239,172,0.5)' }}>
                          {showPwd2 ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      } />
                  </div>
                </div>

                <button type="submit" disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white btn-gradient-animated disabled:opacity-50 mt-2"
                  style={{ marginTop: '1rem' }}>
                  {loading
                    ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Creating account…</>
                    : <><CheckCircle2 size={15} /> Create Account</>}
                </button>
              </form>

              <div className="mt-6 text-center">
                <p className="text-sm" style={{ color: 'rgba(134,239,172,0.45)' }}>
                  Already have an account?{' '}
                  <Link to="/login" className="font-bold transition-all hover:opacity-80" style={{ color: '#4ade80' }}>
                    Sign in
                  </Link>
                </p>
                <p className="text-xs mt-2" style={{ color: 'rgba(134,239,172,0.45)' }}>
                  Back to portal?{' '}
                  <Link to="/portal" className="font-bold transition-all hover:opacity-80" style={{ color: '#4ade80' }}>
                    Go to main portal
                  </Link>
                </p>
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-xs" style={{ color: 'rgba(74,222,128,0.25)' }}>
            Fiscal Support Services Helpdesk © 2026
          </p>
        </div>
      </div>
    </div>
  );
};
