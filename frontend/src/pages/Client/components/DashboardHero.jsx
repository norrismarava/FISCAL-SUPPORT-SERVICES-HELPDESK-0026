import React from 'react';
import { Mail, Hash, Phone, User, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';

const DashboardHero = ({ client, user, actionSummary, attentionSummary }) => (
  <motion.div 
    className="hero glass-hero" 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
  >
    <div className="hero-eyebrow">
      <div className="nav-pulse"></div>
      Active Account
    </div>
    <div className="hero-company">
      {client?.company_name || client?.name || user?.username || 'Client Dashboard'}
      <br />
      <span>— World-Class Service Portal</span>
    </div>
    <div className="hero-desc">
      Track tickets, monitor jobs, review quotes. Real-time updates and AI insights at your fingertips.
    </div>
    <div className="hero-meta">
      <div className="hero-meta-item">
        <Mail size={12} />
        {client?.email || user?.email || 'N/A'}
      </div>
      <div className="hero-meta-item">
        <Hash size={12} />
        TIN: {client?.tin_number || '—'}
      </div>
      <div className="hero-meta-item">
        <Phone size={12} />
        {client?.phone || '—'}
      </div>
    </div>
    <div className="hero-actions">
      <motion.button whileHover={{ scale: 1.05 }} className="hero-btn primary">
        <TrendingUp size={14} /> View Insights
      </motion.button>
    </div>
  </motion.div>
);

export default DashboardHero;

