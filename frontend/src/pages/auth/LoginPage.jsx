import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { twoFactorService } from '../../services/api';
import fssLogo from '../../assets/FSSHELPDESKlooo.png';
import {
  LogIn, Mail, Lock, Eye, EyeOff, Shield, Zap, BarChart2,
  CheckCircle2, KeyRound, ArrowLeft
} from 'lucide-react';

const FEATURES = [
  { icon: Zap, text: 'Smart ticket routing & triage' },
  { icon: BarChart2, text: 'Real-time analytics & SLA monitoring' },
  { icon: Shield, text: 'Full audit trail & RBAC security' },
  { icon: CheckCircle2, text: 'Automated workflows & escalation' },
];

export const LoginPage = () => {
  const navigate = useNavigate();
  const { login, loginWithTokens } = useAuth();
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // 2FA challenge state
  const [totpStep, setTotpStep] = useState(false);
  const [partialToken, setPartialToken] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await login(formData);
      if (result?.requires_2fa) {
        setPartialToken(result.partial_token);
        setTotpStep(true);
      } else {
        navigate(result?.role === 'user' ? '/portal/client' : '/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleTotpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const tokens = await twoFactorService.loginWithCode(partialToken, totpCode);
      const currentUser = await loginWithTokens(tokens);
      navigate(currentUser?.role === 'user' ? '/portal/client' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ background: 'linear-gradient(135deg, #0a2814 0%, #0d3a1c 50%, #051a0c 100%)' }}>
      {/* ── Animated background orbs ── */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full opacity-20 animate-float"
          style={{ background: 'radial-gradient(circle, #16a34a, transparent 70%)' }} />
        <div className="absolute top-1/2 -right-32 w-80 h-80 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle, #10b981, transparent 70%)', animation: 'float 4s ease-in-out infinite reverse' }} />
        <div className="absolute -bottom-20 left-1/3 w-64 h-64 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #22c55e, transparent 70%)', animation: 'float 5s ease-in-out infinite 1s' }} />

        {/* Grid pattern */}
        <div className="absolute inset-0 opacity-5"
          style={{ backgroundImage: 'linear-gradient(rgba(34,197,94,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(34,197,94,0.3) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      {/* ── Left panel (branding) ── */}
      <div className="hidden lg:flex flex-col justify-between w-[52%] p-12 relative z-10">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-white flex items-center justify-center shadow-md"
            style={{ boxShadow: '0 4px 16px rgba(22,163,74,0.35)' }}>
            <img src={fssLogo} alt="Fiscal Support Services" className="w-full h-full object-contain" />
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">Fiscal Support Services</p>
            <p className="text-green-400/60 text-xs leading-tight">Helpdesk Platform</p>
          </div>
        </div>

        {/* Hero text */}
        <div className="space-y-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold mb-6"
              style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)', color: '#4ade80' }}>
              World-Class Service Desk Platform
            </div>
            <h1 className="text-5xl font-black text-white leading-tight mb-4"
              style={{ textShadow: '0 2px 20px rgba(0,0,0,0.3)' }}>
              The Future of<br />
              <span style={{ background: 'linear-gradient(135deg, #4ade80, #10b981)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                Service Delivery
              </span>
            </h1>
            <p className="text-green-100/60 text-lg leading-relaxed max-w-md">
              Full-featured helpdesk with audit trails, smart routing, and
              real-time analytics — built for the enterprise.
            </p>
          </div>

          <div className="space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.2)' }}>
                  <Icon size={15} style={{ color: '#4ade80' }} />
                </div>
                <span className="text-sm text-green-100/75">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-green-400/30 text-xs">© 2026 Fiscal Support Services. All rights reserved.</p>
      </div>

      {/* ── Right panel (form) ── */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 relative z-10">
        <div className="w-full max-w-md">
          {/* Card */}
          <div className="rounded-3xl p-8 lg:p-10"
            style={{
              background: 'rgba(255,255,255,0.07)',
              backdropFilter: 'blur(40px) saturate(1.5)',
              WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
              border: '1px solid rgba(255,255,255,0.12)',
              boxShadow: '0 32px 80px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
            }}>

            {/* Mobile logo */}
            <div className="flex lg:hidden items-center gap-3 mb-8">
              <div className="w-9 h-9 rounded-xl overflow-hidden bg-white flex items-center justify-center shadow-md">
                <img src={fssLogo} alt="Fiscal Support Services" className="w-full h-full object-contain" />
              </div>
              <p className="text-white font-bold text-sm">Fiscal Support Services</p>
            </div>

            {!totpStep ? (
              <>
                <div className="mb-8">
                  <h2 className="text-2xl font-black text-white mb-1">Welcome back</h2>
                  <p className="text-green-100/50 text-sm">Sign in to your account to continue</p>
                </div>

                {error && (
                  <div className="mb-6 flex items-start gap-2.5 p-3.5 rounded-xl"
                    style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
                    <div className="w-4 h-4 rounded-full bg-red-500 flex-shrink-0 mt-0.5 flex items-center justify-center">
                      <span className="text-white text-[9px] font-bold">!</span>
                    </div>
                    <p className="text-red-300 text-sm">{error}</p>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">Email or Username</label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-green-300/40" />
                      <input name="username" type="text" value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        placeholder="your@email.com" required
                        className="w-full pl-10 pr-4 py-3 rounded-xl text-sm text-white placeholder-green-100/25 outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
                        onFocus={(e) => { e.target.style.borderColor = 'rgba(34,197,94,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(34,197,94,0.1)'; }}
                        onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }} />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">Password</label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-green-300/40" />
                      <input name="password" type={showPwd ? 'text' : 'password'} value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="••••••••" required
                        className="w-full pl-10 pr-12 py-3 rounded-xl text-sm text-white placeholder-green-100/25 outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
                        onFocus={(e) => { e.target.style.borderColor = 'rgba(34,197,94,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(34,197,94,0.1)'; }}
                        onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }} />
                      <button type="button" onClick={() => setShowPwd(!showPwd)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-green-300/40 hover:text-green-300/70 transition-colors">
                        {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end">
                    <Link to="/forgot-password" className="text-xs text-green-300/70 hover:text-green-200 transition-colors">
                      Forgot password?
                    </Link>
                  </div>

                  <button type="submit" disabled={loading}
                    className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl font-bold text-sm text-white transition-all mt-2"
                    style={{ background: loading ? 'rgba(22,163,74,0.5)' : 'linear-gradient(135deg, #16a34a, #059669)', boxShadow: loading ? 'none' : '0 4px 20px rgba(22,163,74,0.4)' }}
                    onMouseEnter={(e) => { if (!loading) e.currentTarget.style.boxShadow = '0 6px 28px rgba(22,163,74,0.55)'; }}
                    onMouseLeave={(e) => { if (!loading) e.currentTarget.style.boxShadow = '0 4px 20px rgba(22,163,74,0.4)'; }}>
                    {loading
                      ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Signing in…</>
                      : <><LogIn size={16} /> Sign In</>}
                  </button>
                </form>
              </>
            ) : (
              /* ── TOTP Challenge ── */
              <>
                <div className="mb-8">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
                    style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)' }}>
                    <KeyRound size={22} style={{ color: '#4ade80' }} />
                  </div>
                  <h2 className="text-2xl font-black text-white mb-1">Two-Factor Authentication</h2>
                  <p className="text-green-100/50 text-sm">Enter the 6-digit code from your authenticator app.</p>
                </div>

                {error && (
                  <div className="mb-6 flex items-start gap-2.5 p-3.5 rounded-xl"
                    style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
                    <div className="w-4 h-4 rounded-full bg-red-500 flex-shrink-0 mt-0.5 flex items-center justify-center">
                      <span className="text-white text-[9px] font-bold">!</span>
                    </div>
                    <p className="text-red-300 text-sm">{error}</p>
                  </div>
                )}

                <form onSubmit={handleTotpSubmit} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">Authenticator Code</label>
                    <input
                      type="text" inputMode="numeric" maxLength={6}
                      value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456" autoFocus
                      className="w-full py-4 rounded-xl text-2xl font-mono font-bold text-white text-center tracking-[0.5em] outline-none transition-all"
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', letterSpacing: '0.5em' }}
                      onFocus={(e) => { e.target.style.borderColor = 'rgba(34,197,94,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(34,197,94,0.1)'; }}
                      onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }} />
                  </div>

                  <button type="submit" disabled={loading || totpCode.length < 6}
                    className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl font-bold text-sm text-white transition-all"
                    style={{ background: (loading || totpCode.length < 6) ? 'rgba(22,163,74,0.4)' : 'linear-gradient(135deg, #16a34a, #059669)', boxShadow: (loading || totpCode.length < 6) ? 'none' : '0 4px 20px rgba(22,163,74,0.4)' }}>
                    {loading
                      ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Verifying…</>
                      : <><KeyRound size={15} /> Verify Code</>}
                  </button>

                  <button type="button" onClick={() => { setTotpStep(false); setError(''); setTotpCode(''); }}
                    className="w-full flex items-center justify-center gap-1.5 py-2 text-green-300/50 hover:text-green-300/80 text-sm transition-colors">
                    <ArrowLeft size={13} /> Back to sign in
                  </button>
                </form>
              </>
            )}

            <div className="mt-6 pt-6 border-t border-white/8 text-center">
              <p className="text-green-100/40 text-sm">
                Don't have an account?{' '}
                <Link to="/register" className="text-green-400 font-semibold hover:text-green-300 transition-colors">
                  Request access
                </Link>
              </p>
              <p className="text-green-100/30 text-xs mt-2">
                Back to portal?{' '}
                <Link to="/portal" className="text-green-300 font-semibold hover:text-green-200 transition-colors">
                  Go to main portal
                </Link>
              </p>
            </div>

            {/* Security note */}
            <div className="mt-4 flex items-center justify-center gap-1.5 text-green-400/30 text-xs">
              <Shield size={11} />
              <span>256-bit SSL encrypted · Audit logged</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
