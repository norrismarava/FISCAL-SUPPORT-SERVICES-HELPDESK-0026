import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  User,
  Mail,
  Lock,
  Phone,
  AtSign,
  Eye,
  EyeOff,
  CheckCircle2,
  Zap,
  BarChart2,
  Shield,
  Users,
  KeyRound,
} from 'lucide-react';
import fssLogo from '../../assets/FSSHELPDESKlooo.png';
import signupVisual from '../../assets/fsshelp2.png';
import './AuthPages.css';

const FEATURES = [
  { icon: Zap, text: 'Live queue visibility across the team' },
  { icon: BarChart2, text: 'Performance and SLA monitoring' },
  { icon: Shield, text: 'Secure staff workflows with audit trails' },
  { icon: Users, text: 'Built for multi-role coordination' },
];

export const StaffRegisterPage = () => {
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
    role: 'technician',
    staff_code: '',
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
      setTimeout(() => navigate('/admin'), 2000);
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
            <Link to="/admin" className="auth-pill">Staff sign in</Link>
          </div>

          <div className="auth-visual-image-wrap">
            <img
              src={signupVisual}
              alt="Fiscal Support Services"
              className="auth-visual-image"
            />
          </div>

          <div className="auth-visual-copy">
            <h2>Join the support operations team.</h2>
            <p>
              Staff accounts require an access code and admin approval before activation.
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
          {success ? (
            <>
              <div className="auth-panel-header">
                <span className="auth-eyebrow">Request sent</span>
                <h1 className="auth-title">Staff account created!</h1>
                <p className="auth-subtitle">Waiting for admin activation.</p>
              </div>
              <div className="auth-error" style={{ borderColor: 'rgba(34,197,94,0.35)', background: 'rgba(34,197,94,0.12)', color: '#bbf7d0' }}>
                <CheckCircle2 size={18} />
                We will notify you once the account is approved.
              </div>
            </>
          ) : (
            <>
              <div className="auth-panel-header">
                <span className="auth-eyebrow">Staff signup</span>
                <h1 className="auth-title">Create staff account</h1>
                <p className="auth-subtitle">Provide your staff access code to continue.</p>
              </div>

              {error && (
                <div className="auth-error">
                  <span>!</span>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-grid">
                  <div className="auth-field">
                    <label>First name</label>
                    <div className="auth-input">
                      <User size={16} />
                      <input
                        name="first_name"
                        value={formData.first_name}
                        onChange={handleChange}
                        placeholder="First name"
                        required
                      />
                    </div>
                  </div>
                  <div className="auth-field">
                    <label>Last name</label>
                    <div className="auth-input">
                      <User size={16} />
                      <input
                        name="last_name"
                        value={formData.last_name}
                        onChange={handleChange}
                        placeholder="Last name"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="auth-field">
                  <label>Username</label>
                  <div className="auth-input">
                    <AtSign size={16} />
                    <input
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      placeholder="Choose a username"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label>Email address</label>
                  <div className="auth-input">
                    <Mail size={16} />
                    <input
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="staff@company.com"
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label>Phone number (optional)</label>
                  <div className="auth-input">
                    <Phone size={16} />
                    <input
                      name="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+263 77 000 0000"
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label>Staff role</label>
                  <div className="auth-select">
                    <Users size={16} />
                    <select name="role" value={formData.role} onChange={handleChange}>
                      <option value="technician">Technician</option>
                      <option value="accounts">Accounts</option>
                      <option value="manager">Manager</option>
                    </select>
                  </div>
                </div>

                <div className="auth-field">
                  <label>Staff access code</label>
                  <div className="auth-input">
                    <KeyRound size={16} />
                    <input
                      name="staff_code"
                      value={formData.staff_code}
                      onChange={handleChange}
                      placeholder="Enter staff access code"
                      required
                    />
                  </div>
                </div>

                <div className="auth-grid">
                  <div className="auth-field">
                    <label>Password</label>
                    <div className="auth-input">
                      <Lock size={16} />
                      <input
                        name="password"
                        type={showPwd ? 'text' : 'password'}
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="Create password"
                        required
                      />
                      <button type="button" onClick={() => setShowPwd(!showPwd)}>
                        {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div className="auth-field">
                    <label>Confirm</label>
                    <div className="auth-input">
                      <Lock size={16} />
                      <input
                        name="password2"
                        type={showPwd2 ? 'text' : 'password'}
                        value={formData.password2}
                        onChange={handleChange}
                        placeholder="Confirm password"
                        required
                      />
                      <button type="button" onClick={() => setShowPwd2(!showPwd2)}>
                        {showPwd2 ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" className="auth-primary" disabled={loading}>
                  {loading ? (
                    <>Creating account...</>
                  ) : (
                    <>
                      <CheckCircle2 size={16} /> Create staff account
                    </>
                  )}
                </button>
              </form>
            </>
          )}

          <div className="auth-panel-footer">
            <p>
              Already have an account? <Link to="/admin">Sign in</Link>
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

