import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { authService, twoFactorService } from '../../services/api';
import { Input } from '../../components/ui/Input';
import { Lock, Save, ShieldCheck, ShieldOff, QrCode, CheckCircle2, AlertTriangle, Settings } from 'lucide-react';

const GlassSection = ({ title, subtitle, icon: Icon, iconCls = 'bg-green-50 text-green-600', children }) => (
  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
    <div className="px-6 py-4 border-b border-gray-100">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${iconCls}`}>
          <Icon size={15} />
        </div>
        <div>
          <h2 className="text-sm font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
    </div>
    <div className="p-6">{children}</div>
  </div>
);

export const SettingsPage = () => {
  const [formData, setFormData] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (formData.new_password !== formData.confirm_password) {
      setError('New passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await authService.changePassword({
        old_password: formData.old_password,
        new_password: formData.new_password,
        new_password2: formData.new_password,
      });
      setSuccess(true);
      setFormData({ old_password: '', new_password: '', confirm_password: '' });
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to change password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">

      {/* Hero header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center">
            <Settings size={22} className="text-gray-600" />
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-900">Settings</h1>
            <p className="text-gray-400 text-sm mt-0.5">Manage your account security and preferences</p>
          </div>
        </div>
      </div>

      {/* Change Password */}
      <GlassSection title="Change Password" subtitle="Update your account password" icon={Lock}>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
          {success && (
            <div className="flex items-center gap-2.5 px-4 py-3 bg-green-50/90 border border-green-200/60 text-green-700 rounded-xl text-sm font-semibold">
              <CheckCircle2 size={14} /> Password changed successfully!
            </div>
          )}
          {error && (
            <div className="px-4 py-3 bg-red-50/90 border border-red-200/60 text-red-700 rounded-xl text-sm">{error}</div>
          )}
          <Input label="Current Password" name="old_password" type="password" value={formData.old_password} onChange={handleChange} icon={<Lock size={16} />} required />
          <Input label="New Password" name="new_password" type="password" value={formData.new_password} onChange={handleChange} icon={<Lock size={16} />} required />
          <Input label="Confirm New Password" name="confirm_password" type="password" value={formData.confirm_password} onChange={handleChange} icon={<Lock size={16} />} required />
          <div className="pt-1">
            <button type="submit" disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
              {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={14} />}
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
          <div className="text-xs text-gray-400 pt-1">
            Forgot your current password? 
            <Link to="/forgot-password" className="text-green-600 font-semibold hover:text-green-700">
              Send a reset link
            </Link>
            .
          </div>
        </form>
      </GlassSection>

      <TwoFactorPanel />

      {/* Preferences placeholder */}
      <GlassSection title="Preferences" subtitle="Notification and display settings" icon={Settings} iconGrad="from-slate-500 to-slate-600">
        <p className="text-sm text-gray-400">Additional preferences will be available in a future update.</p>
      </GlassSection>
    </div>
  );
};

/* ── 2FA Panel ───────────────────────────────────────────────────────────── */
const TwoFactorPanel = () => {
  const [enabled, setEnabled] = useState(null); // null = loading
  const [step, setStep] = useState('idle'); // idle | setup | verify | disable
  const [qrImage, setQrImage] = useState('');
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { type: 'success'|'error', text }

  useEffect(() => {
    twoFactorService.getStatus()
      .then((d) => setEnabled(d.totp_enabled))
      .catch(() => setEnabled(false));
  }, []);

  const startSetup = async () => {
    setBusy(true); setMsg(null);
    try {
      const d = await twoFactorService.getSetup();
      setQrImage(d.qr_image);
      setSecret(d.secret);
      setStep('setup');
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.detail || 'Failed to start setup.' });
    } finally { setBusy(false); }
  };

  const confirmSetup = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await twoFactorService.verifySetup(code);
      setEnabled(true); setStep('idle'); setCode(''); setQrImage(''); setSecret('');
      setMsg({ type: 'success', text: '2FA has been enabled.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.detail || 'Invalid code.' });
    } finally { setBusy(false); }
  };

  const confirmDisable = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await twoFactorService.disable(password, code);
      setEnabled(false); setStep('idle'); setCode(''); setPassword('');
      setMsg({ type: 'success', text: '2FA has been disabled.' });
    } catch (e) {
      setMsg({ type: 'error', text: e.response?.data?.detail || 'Failed to disable.' });
    } finally { setBusy(false); }
  };

  const cancel = () => { setStep('idle'); setCode(''); setPassword(''); setMsg(null); };

  const iconGrad = enabled ? 'from-green-500 to-emerald-600' : 'from-gray-400 to-gray-500';
  return (
    <GlassSection
      title="Two-Factor Authentication"
      subtitle={enabled ? 'Your account is protected with TOTP' : 'Add an extra layer of security'}
      icon={enabled ? ShieldCheck : ShieldOff}
      iconGrad={iconGrad}>
      <div className="max-w-lg space-y-4">
        {enabled !== null && (
          <div className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${
            enabled ? 'bg-green-100/90 text-green-700 border border-green-200/70' : 'bg-gray-100/90 text-gray-500 border border-gray-200/70'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${enabled ? 'bg-green-500' : 'bg-gray-400'}`} />
            {enabled ? 'Enabled' : 'Disabled'}
          </div>
        )}

        {msg && (
          <div className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium ${
            msg.type === 'success' ? 'bg-green-50/90 text-green-700 border border-green-200/60' : 'bg-red-50/90 text-red-700 border border-red-200/60'
          }`}>
            {msg.type === 'success' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            {msg.text}
          </div>
        )}

        {enabled === null && <p className="text-gray-400 text-sm">Loading…</p>}

        {enabled === false && step === 'idle' && (
          <>
            <p className="text-sm text-gray-500 leading-relaxed">Protect your account with an authenticator app (Google Authenticator, Authy, etc.).</p>
            <button onClick={startSetup} disabled={busy}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold text-sm transition-all shadow-sm disabled:opacity-50">
              <QrCode size={14} /> {busy ? 'Loading…' : 'Set up 2FA'}
            </button>
          </>
        )}

        {step === 'setup' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">Scan this QR code with your authenticator app, then enter the 6-digit code to confirm.</p>
            {qrImage && (
              <div className="inline-block p-3 bg-white rounded-2xl border border-gray-200 shadow-sm">
                <img src={qrImage} alt="TOTP QR Code" className="w-40 h-40 rounded-xl" />
              </div>
            )}
            <p className="text-xs text-gray-400">Or enter manually: <code className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700">{secret}</code></p>
            <form onSubmit={confirmSetup} className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Verification Code</label>
                <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} placeholder="123456"
                  className="w-full bg-white/90 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono tracking-widest outline-none focus:ring-2 focus:ring-green-400 focus:border-green-400 transition-all" />
              </div>
              <button type="submit" disabled={busy || code.length < 6}
                className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold text-sm disabled:opacity-50 transition-all">
                {busy ? 'Verifying…' : 'Verify & Enable'}
              </button>
              <button type="button" onClick={cancel}
                className="px-4 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-colors">
                Cancel
              </button>
            </form>
          </div>
        )}

        {enabled === true && step === 'idle' && (
          <>
            <p className="text-sm text-gray-600">2FA is active. Your account requires a code from your authenticator app at each login.</p>
            <button onClick={() => { setStep('disable'); setMsg(null); }}
              className="flex items-center gap-2 px-4 py-2.5 border border-red-200/80 text-red-600 hover:bg-red-50 hover:border-red-300 rounded-xl font-semibold text-sm transition-all">
              <ShieldOff size={13} /> Disable 2FA
            </button>
          </>
        )}

        {step === 'disable' && (
          <form onSubmit={confirmDisable} className="space-y-3">
            <div className="px-4 py-3 bg-red-50/80 border border-red-200/60 rounded-xl">
              <p className="text-sm text-red-600 font-medium">Enter your password and current authenticator code to disable 2FA.</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Password</label>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Your account password"
                className="w-full bg-white/90 border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Authenticator Code</label>
              <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} placeholder="123456"
                className="w-full bg-white/90 border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono tracking-widest outline-none focus:ring-2 focus:ring-red-400 focus:border-red-400 transition-all" />
            </div>
            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={busy || !password || code.length < 6}
                className="px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-semibold text-sm transition-all disabled:opacity-50 shadow-sm">
                {busy ? 'Disabling…' : 'Disable 2FA'}
              </button>
              <button type="button" onClick={cancel}
                className="px-4 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-colors">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </GlassSection>
  );
};
