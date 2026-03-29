import React from 'react';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ExpandableItem = ({ item, type, isOpen, toggleOpen, comments, drafts, sending, onDraftChange, onSend, userId }) => {
  const key = `${type}-${item.id}`;
// Placeholder for helpers - will import from utils in main component


  return (
    <div className="item glass-card">
      <motion.div 
        className="item-row" 
        onClick={toggleOpen}
        whileHover={{ scale: 1.005 }}
        transition={{ duration: 0.1 }}
      >
        {/* Dot, body, status pill, time, chevron - preserve exact logic from original */}
        <div className="item-dot" style={{ backgroundColor: dotColor }} />
        {/* ... rest of row HTML/logic ... */}
        <ChevronDown className={`chevron ${isOpen ? 'open' : ''}`} />
      </motion.div>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="expand-panel"
          >
            {/* Preserve all expand content: grid, person-bar, fu-area/thread/compose */}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ExpandableItem;

