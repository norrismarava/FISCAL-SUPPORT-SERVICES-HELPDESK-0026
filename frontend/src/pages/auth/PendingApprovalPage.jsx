import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, Shield } from 'lucide-react';

export const PendingApprovalPage = () => {
  return (
    <div className="min-h-screen flex items-center justify-center px-6"
      style={{ background: 'linear-gradient(135deg, #0a2814 0%, #0d3a1c 50%, #051a0c 100%)' }}>
      <div className="w-full max-w-xl rounded-3xl p-8 text-center"
        style={{
          background: 'rgba(255,255,255,0.08)',
          backdropFilter: 'blur(32px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(32px) saturate(1.5)',
          border: '1px solid rgba(255,255,255,0.12)',
          boxShadow: '0 32px 80px rgba(0,0,0,0.4)',
        }}>
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
          style={{ background: 'rgba(34,197,94,0.18)', border: '2px solid rgba(34,197,94,0.35)' }}>
          <CheckCircle2 size={28} style={{ color: '#4ade80' }} />
        </div>
        <h1 className="text-2xl font-black text-white mb-2">Request Submitted</h1>
        <p className="text-sm text-green-100/60">
          Your client account is pending approval. An administrator will review your request shortly.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl px-4 py-3 bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 text-xs text-green-200/70 mb-1">
              <Mail size={12} /> Notification
            </div>
            <p className="text-xs text-green-100/70">You’ll receive an email when your account is approved.</p>
          </div>
          <div className="rounded-2xl px-4 py-3 bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 text-xs text-green-200/70 mb-1">
              <Shield size={12} /> Secure Access
            </div>
            <p className="text-xs text-green-100/70">Only verified clients can access the portal.</p>
          </div>
        </div>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link to="/portal"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-green-600 hover:bg-green-700 transition-all shadow-sm">
            Back to Portal
          </Link>
          <Link to="/login"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-green-200/80 hover:text-green-100 border border-green-200/30 hover:border-green-200/60 transition-all">
            Go to Login
          </Link>
        </div>
      </div>
    </div>
  );
};
