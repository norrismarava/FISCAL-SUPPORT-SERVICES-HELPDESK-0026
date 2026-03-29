import React from 'react';
import { motion } from 'framer-motion';
import { Ticket, Briefcase, FileCheck } from 'lucide-react';

const StatsRow = ({ counts, ticketOpenCount, jobInProgressCount, quotePendingCount, onStatClick }) => (
  <motion.div 
    className="stats-row modern-stats"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ staggerChildren: 0.1 }}
  >
    <motion.div className="stat-card glass-card" onClick={() => onStatClick('tickets')} whileHover={{ y: -4 }}>
      <div className="stat-top">
        <div className="stat-icon blue-glow">
          <Ticket size={20} />
        </div>
        <div className="stat-label">Tickets</div>
      </div>
      <div className="stat-number">{counts?.tickets || 0}</div>
      <div className="stat-subtitle">
        <span className="status-dot blue" /> {ticketOpenCount} open • {counts.tickets - ticketOpenCount} done
      </div>
    </motion.div>
    <motion.div className="stat-card glass-card" onClick={() => onStatClick('jobs')} whileHover={{ y: -4 }}>
      <div className="stat-top">
        <div className="stat-icon green-glow">
          <Briefcase size={20} />
        </div>
        <div className="stat-label">Jobs</div>
      </div>
      <div className="stat-number">{counts?.jobs || 0}</div>
      <div className="stat-subtitle">
        <span className="status-dot green" /> {jobInProgressCount} active
      </div>
    </motion.div>
    <motion.div className="stat-card glass-card" onClick={() => onStatClick('quotes')} whileHover={{ y: -4 }}>
      <div className="stat-top">
        <div className="stat-icon amber-glow">
          <FileCheck size={20} />
        </div>
        <div className="stat-label">Quotes</div>
      </div>
      <div className="stat-number">{counts?.quotations || 0}</div>
      <div className="stat-subtitle">
        <span className="status-dot amber" /> {quotePendingCount} pending
      </div>
    </motion.div>
  </motion.div>
);

export default StatsRow;

