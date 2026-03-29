import React, { useState } from 'react';
import { LayoutDashboard, Ticket, Briefcase, Send, Bell, LifeBuoy, BookOpen, Search, MessageSquare, LogOut, Menu, X } from 'lucide-react';
import { motion } from 'framer-motion';

const MegaSidebar = ({ sidebarActive, setSidebarActive, unreadCount, onLogout }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [hoverSection, setHoverSection] = useState('');

  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { id: 'tickets', icon: Ticket, label: 'Tickets' },
    { id: 'jobs', icon: Briefcase, label: 'Jobs' },
    { id: 'submit', icon: Send, label: 'Submit Request' },
    { id: 'notifications', icon: Bell, label: 'Notifications', badge: unreadCount },
  ];

  const resources = [
    { icon: LifeBuoy, title: 'Help Center', sub: 'Public home', href: '/portal#home' },
    { icon: BookOpen, title: 'Knowledge Base', sub: 'Guides & FAQs', href: '/portal#kb' },
    { icon: Search, title: 'Track Ticket', sub: 'Public tracker', href: '/portal#check' },
    { icon: MessageSquare, title: 'Forum', sub: 'Community', href: '/portal#forums' },
  ];

  return (
    <motion.aside 
      className={`mega-sidebar ${isCollapsed ? 'collapsed' : ''}`}
      initial={false}
      animate={{ width: isCollapsed ? 72 : 280 }}
      transition={{ duration: 0.3 }}
    >
      <div className="sidebar-header">
        <motion.button onClick={() => setIsCollapsed(!isCollapsed)} className="collapse-btn">
          {isCollapsed ? <Menu size={20} /> : <X size={20} />}
        </motion.button>
        {!isCollapsed && (
          <motion.div className="brand" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            FSS Client Portal
          </motion.div>
        )}
      </div>

      <nav className="nav-main">
        {navItems.map((item) => (
          <motion.button
            key={item.id}
            className={`nav-item ${sidebarActive === item.id ? 'active' : ''}`}
            onClick={() => setSidebarActive(item.id)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.98 }}
          >
            <item.icon size={20} />
            {!isCollapsed && <span>{item.label}</span>}
            {item.badge && <span className="badge">{item.badge > 99 ? '99+' : item.badge}</span>}
          </motion.button>
        ))}
      </nav>

      {!isCollapsed && (
        <div className="resources">
          <div className="section-label">Resources</div>
          {resources.map((res, i) => (
            <motion.a
              key={res.title}
              href={res.href}
              className="resource-item"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.05 }}
              whileHover={{ x: 4 }}
            >
              <res.icon size={18} />
              <div>
                <div className="title">{res.title}</div>
                <div className="sub">{res.sub}</div>
              </div>
            </motion.a>
          ))}
        </div>
      )}

      <motion.button 
        className="logout-btn"
        onClick={onLogout}
        whileHover={{ bg: '#fee2e2' }}
      >
        <LogOut size={18} />
        {!isCollapsed && <span>Logout</span>}
      </motion.button>
    </motion.aside>
  );
};

export default MegaSidebar;

