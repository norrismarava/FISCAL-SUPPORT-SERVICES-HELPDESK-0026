import { useState, useEffect, useRef } from 'react';
import { ticketService } from '../../services/api';
import { Zap, Search, X, ChevronRight } from 'lucide-react';

export const CannedResponsePicker = ({ onSelect, onClose }) => {
  const [responses, setResponses] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const searchRef = useRef(null);

  useEffect(() => {
    ticketService.getCannedResponses({ is_active: true })
      .then((d) => { const items = d?.results || d || []; setResponses(items); setFiltered(items); })
      .catch(() => {})
      .finally(() => setLoading(false));
    setTimeout(() => searchRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(q
      ? responses.filter((r) => r.title.toLowerCase().includes(q) || r.content.toLowerCase().includes(q) || (r.category || '').toLowerCase().includes(q))
      : responses
    );
  }, [search, responses]);

  const categories = [...new Set(filtered.map((r) => r.category || 'General'))];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Zap size={16} className="text-green-600" />
            <h3 className="text-sm font-bold text-gray-900">Canned Responses</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 border-b border-gray-50">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, content, or category…"
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-400 outline-none"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-gray-400">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">No responses found</div>
          ) : (
            categories.map((cat) => {
              const items = filtered.filter((r) => (r.category || 'General') === cat);
              if (!items.length) return null;
              return (
                <div key={cat}>
                  <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">{cat}</span>
                  </div>
                  {items.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => { onSelect(r.content); onClose(); }}
                      className="w-full text-left px-4 py-3 border-b border-gray-50 hover:bg-green-50 group transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-gray-800 group-hover:text-green-700">{r.title}</p>
                        <ChevronRight size={14} className="text-gray-300 group-hover:text-green-500 flex-shrink-0" />
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5 line-clamp-2 leading-relaxed">{r.content}</p>
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
