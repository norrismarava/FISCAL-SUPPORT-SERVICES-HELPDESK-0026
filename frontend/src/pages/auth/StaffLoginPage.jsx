import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { twoFactorService } from '../../services/api';
import fssLogo from '../../assets/FSSHELPDESKlooo.png';
import fssHero from '../../assets/fsshelp.png';
import {
  LogIn,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Shield,
  Zap,
  BarChart2,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import './AuthPages.css';

const FEATURES = [
  { icon: Zap, text: 'Priority escalations & queue control' },
  { icon: BarChart2, text: 'Live performance analytics' },
  { icon: CheckCircle2, text: 'Audit-ready resolution tracking' },
];

export const StaffLoginPage = () => {
  const navigate = useNavigate();
  const { login, loginWithTokens } = useAuth();
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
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
    <div className="auth-page">
      <div className="auth-shell">
        <section className="auth-visual">
          <div className="auth-visual-top">
            <div className="auth-brand">
              <div className="auth-logo">
                <img src={fssLogo} alt="Fiscal Support Services" />
              </div>
              <div className="auth-brand-text">
                <strong>Fiscal Support Services</strong>
                <span>Helpdesk Platform</span>
              </div>
            </div>
            <Link to="/portal" className="auth-pill">Client portal</Link>
          </div>

          <div className="auth-visual-image-wrap">
            <img
              src={fssHero}
              alt="Fiscal Support Services workspace"
              className="auth-visual-image"
            />
          </div>

          <div className="auth-visual-copy">
            <h2>Secure staff access. Real-time operations.</h2>
            <p>
              Monitor queues, coordinate technicians, and resolve issues with full audit
              visibility.
            </p>
          </div>

          <div className="auth-visual-features">
            {FEATURES.map(({ icon: Icon, text }) => (
              <div className="auth-visual-feature" key={text}>
                <Icon size={14} />
                <span>{text}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="auth-panel">
          {!totpStep ? (
            <>
              <div className="auth-panel-header">
                <span className="auth-eyebrow">Staff access</span>
                <h1 className="auth-title">Staff sign in</h1>
                <p className="auth-subtitle">Use your staff credentials to access the console.</p>
              </div>

              {error && (
                <div className="auth-error">
                  <span>!</span>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-field">
                  <label>Email or username</label>
                  <div className="auth-input">
                    <Mail size={16} />
                    <input
                      name="username"
                      type="text"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="staff@company.com"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label>Password</label>
                  <div className="auth-input">
                    <Lock size={16} />
                    <input
                      name="password"
                      type={showPwd ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Enter your password"
                      required
                    />
                    <button type="button" onClick={() => setShowPwd(!showPwd)}>
                      {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="auth-meta">
                  <Link to="/forgot-password">Forgot password?</Link>
                </div>

                <button type="submit" className="auth-primary" disabled={loading}>
                  {loading ? (
                    <>Signing in...</>
                  ) : (
                    <>
                      <LogIn size={16} /> Sign In
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="auth-panel-header">
                <span className="auth-eyebrow">Two-factor check</span>
                <h1 className="auth-title">Verify your code</h1>
                <p className="auth-subtitle">Enter the 6-digit code from your authenticator app.</p>
              </div>

              {error && (
                <div className="auth-error">
                  <span>!</span>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleTotpSubmit} className="auth-form">
                <div className="auth-field">
                  <label>Authenticator code</label>
                  <input
                    className="auth-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    autoFocus
                  />
                </div>

                <button type="submit" className="auth-primary" disabled={loading || totpCode.length < 6}>
                  {loading ? (
                    <>Verifying...</>
                  ) : (
                    <>
                      <KeyRound size={16} /> Verify Code
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="auth-secondary"
                  onClick={() => {
                    setTotpStep(false);
                    setError('');
                    setTotpCode('');
                  }}
                >
                  <ArrowLeft size={14} /> Back to sign in
                </button>
              </form>
            </>
          )}

          <div className="auth-panel-footer">
            <p>
              Need a staff account? <Link to="/admin/register">Register here</Link>
            </p>
            <p style={{ marginTop: '6px', fontSize: '12px' }}>
              Not staff? <Link to="/portal">Go to client portal</Link>
            </p>
          </div>

          <div className="auth-security">
            <Shield size={12} /> 256-bit SSL encrypted · Audit logged
          </div>
        </section>
      </div>
    </div>
  );
};
