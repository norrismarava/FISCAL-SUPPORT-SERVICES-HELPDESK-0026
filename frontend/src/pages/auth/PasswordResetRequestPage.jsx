import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, KeyRound, ArrowLeft, Shield } from 'lucide-react';
import { authService } from '../../services/api';

export const PasswordResetRequestPage = () => {
  const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY || '';
  const recaptchaRef = useRef(null);
  const recaptchaWidgetId = useRef(null);

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [recaptchaToken, setRecaptchaToken] = useState(recaptchaSiteKey ? '' : 'skip');
  const [recaptchaReady, setRecaptchaReady] = useState(!recaptchaSiteKey);

  useEffect(() => {
    if (!recaptchaSiteKey) {
      setRecaptchaToken('skip');
      setRecaptchaReady(true);
      return;
    }

    let cancelled = false;

    const renderRecaptcha = () => {
      if (cancelled || !window.grecaptcha || !recaptchaRef.current) return;
      if (recaptchaWidgetId.current !== null) return;
      recaptchaWidgetId.current = window.grecaptcha.render(recaptchaRef.current, {
        sitekey: recaptchaSiteKey,
        theme: 'dark',
        callback: (token) => setRecaptchaToken(token),
        'expired-callback': () => setRecaptchaToken(''),
        'error-callback': () => setRecaptchaToken(''),
      });
      setRecaptchaReady(true);
    };

    const scriptId = 'recaptcha-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = renderRecaptcha;
      document.body.appendChild(script);
    } else {
      renderRecaptcha();
    }

    const interval = setInterval(() => {
      if (window.grecaptcha && recaptchaWidgetId.current === null) {
        renderRecaptcha();
      }
      if (recaptchaWidgetId.current !== null) {
        clearInterval(interval);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [recaptchaSiteKey]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (recaptchaSiteKey && !recaptchaToken) {
      setError('Please complete the reCAPTCHA.');
      return;
    }
    setLoading(true);
    try {
      const resp = await authService.requestPasswordReset({
        email,
        recaptcha_token: recaptchaToken || 'skip',
      });
      setSuccess(resp?.message || 'If your account exists, a reset link has been sent.');
      if (recaptchaSiteKey && window.grecaptcha && recaptchaWidgetId.current !== null) {
        window.grecaptcha.reset(recaptchaWidgetId.current);
        setRecaptchaToken('');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send reset email. Please try again.');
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
              <KeyRound size={18} style={{ color: '#4ade80' }} />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Reset Password</h2>
              <p className="text-green-100/50 text-sm">We'll send a reset link to your email.</p>
            </div>
          </div>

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
                <span className="text-white text-[9px] font-bold">OK</span>
              </div>
              <p className="text-green-200 text-sm">{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">Email Address</label>
              <div className="relative">
                <Mail size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-green-300/40" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@company.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl text-sm text-white placeholder-green-100/25 outline-none transition-all"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}
                  onFocus={(e) => { e.target.style.borderColor = 'rgba(34,197,94,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(34,197,94,0.1)'; }}
                  onBlur={(e) => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-green-100/60 mb-2 uppercase tracking-wider">Verification</label>
              <div className="rounded-xl px-3 py-3 flex items-center justify-center"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                {recaptchaSiteKey ? (
                  <div ref={recaptchaRef} />
                ) : (
                  <p className="text-xs text-green-100/50">reCAPTCHA not configured for this environment.</p>
                )}
              </div>
              {!recaptchaReady && recaptchaSiteKey && (
                <p className="mt-2 text-xs text-green-100/40">Loading reCAPTCHA...</p>
              )}
            </div>

            <button type="submit" disabled={loading}
              className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl font-bold text-sm text-white transition-all"
              style={{ background: loading ? 'rgba(22,163,74,0.5)' : 'linear-gradient(135deg, #16a34a, #059669)', boxShadow: loading ? 'none' : '0 4px 20px rgba(22,163,74,0.4)' }}>
              {loading
                ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Sending...</>
                : <><KeyRound size={16} /> Send Reset Link</>}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-white/8 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-green-300/70 hover:text-green-200 text-sm transition-colors">
              <ArrowLeft size={13} /> Back to sign in
            </Link>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-green-400/30 text-xs">
            <Shield size={11} />
            <span>Secure reset link - Expires automatically</span>
          </div>
        </div>
      </div>
    </div>
  );
};
