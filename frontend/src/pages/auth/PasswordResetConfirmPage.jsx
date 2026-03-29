import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle, ArrowLeft, Shield } from 'lucide-react';
import { authService } from '../../services/api';

export const PasswordResetConfirmPage = () => {
  const [params] = useSearchParams();
  const uid = params.get('uid') || '';
  const token = params.get('token') || '';
  const hasToken = Boolean(uid && token);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submitEnabled = useMemo(() => password.length >= 6 && password === confirm, [password, confirm]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!hasToken) {
      setError('Missing reset token. Please request a new reset link.');
      return;
    }
    if (!submitEnabled) {
      setError('Passwords must match and be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const resp = await authService.confirmPasswordReset({
        uid,
        token,
        password,
        confirm_password: confirm,
      });
      setSuccess(resp?.message || 'Password reset successfully. You can now sign in.');
      setPassword('');
      setConfirm('');
    } catch (err) {
      const msg = err.response?.data?.error || 'Reset link is invalid or expired.';
      setError(Array.isArray(msg) ? msg.join(' ') : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6"
      style={{ background: 'linear-gradient(135deg, #0a2814 0%, #0d3a1c 50%, #051a0c 100%)' }}>
      <div className="w-full max-w-md">
        <div className="rounded-3xl p-8"
          style={{
            background: 'rgba(255,255,255,0.07)',
            backdropFilter: 'blur(40px) saturate(1.5)',
            WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 32px 80px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
          }}>

          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.3)' }}>
              <Lock size={18} style={{ color: '#4ade80' }} />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Set New Password</h2>
              <p className="text-green-100/50 text-sm">Choose a strong new password.</p>
            </div>
          </div>

          {!hasToken && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl"
              style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
              <div className="w-4 h-4 rounded-full bg-red-500 flex-shrink-0 mt-0.5 flex items-center justify-center">
                <span className="text-white text-[9px] font-bold">!</span>
              </div>
              <p className="text-red-300 text-sm">Missing reset token. Please request a new reset link.</p>
            </div>
          )}

          {error && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl"
              style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
              <div className="w-4 h-4 rounded-full bg-red-500 flex-shrink-0 mt-0.5 flex items-center justify-center">
                <span className="text-white text-[9px] font-bold">!</span>
              </div>
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl"
              style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.25)' }}>
              <div className="w-4 h-4 rounded-full bg-green-500 flex-shrink-0 mt-0.5 flex items-center justify-center">
                <CheckCircle size={11} className="text-white" />
              </div>
              <p className="text-green-200 text-sm">{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">New Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-green-300/40" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="********"
                  className="w-full pl-10 pr-12 py-3 rounded-xl text-sm text-white placeholder-green-100/25 outline-none transition-all"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-green-300/40 hover:text-green-300/70 transition-colors">
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">Confirm Password</label>
              <div className="relative">
                <Lock size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-green-300/40" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  placeholder="********"
                  className="w-full pl-10 pr-4 py-3 rounded-xl text-sm text-white placeholder-green-100/25 outline-none transition-all"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
                />
              </div>
            </div>

            <button type="submit" disabled={loading || !submitEnabled}
              className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl font-bold text-sm text-white transition-all"
              style={{ background: (loading || !submitEnabled) ? 'rgba(22,163,74,0.4)' : 'linear-gradient(135deg, #16a34a, #059669)', boxShadow: (loading || !submitEnabled) ? 'none' : '0 4px 20px rgba(22,163,74,0.4)' }}>
              {loading
                ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
                : <>Save New Password</>}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-white/8 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-green-300/70 hover:text-green-200 text-sm transition-colors">
              <ArrowLeft size={13} /> Back to sign in
            </Link>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-green-400/30 text-xs">
            <Shield size={11} />
            <span>Passwords are securely encrypted</span>
          </div>
        </div>
      </div>
    </div>
  );
};
