import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationContext';
import { Bell, CheckCheck, Trash2, Filter, Ticket, Briefcase, User, AlertTriangle, Info } from 'lucide-react';
import { formatRelativeTime } from '../../utils/formatters';

const categoryMeta = {
  ticket:     { icon: Ticket,        bg: 'bg-blue-100/90 text-blue-600',    ring: 'ring-blue-200/60',   label: 'Ticket' },
  job:        { icon: Briefcase,     bg: 'bg-violet-100/90 text-violet-600', ring: 'ring-violet-200/60', label: 'Job' },
  assignment: { icon: User,          bg: 'bg-green-100/90 text-green-600',  ring: 'ring-green-200/60',  label: 'Assignment' },
  sla:        { icon: AlertTriangle, bg: 'bg-red-100/90 text-red-600',      ring: 'ring-red-200/60',    label: 'SLA' },
  system:     { icon: Info,          bg: 'bg-gray-100/90 text-gray-500',    ring: 'ring-gray-200/60',   label: 'System' },
};

const getCategoryMeta = (cat) => categoryMeta[cat] || categoryMeta.system;

export const NotificationsPage = () => {
  const navigate = useNavigate();
  const { fetchAll, markRead, markAllRead, remove, unreadCount } = useNotifications();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 20;

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PAGE_SIZE };
      if (filter === 'unread') params.is_read = false;
      if (filter === 'read') params.is_read = true;
      const data = await fetchAll(params);
      const list = data?.results || data || [];
      setItems(list);
      setTotalCount(data?.count || list.length);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filter, page]);

  const handleClick = async (n) => {
    if (!n.is_read) await markRead(n.id);
    if (n.link) navigate(n.link);
    setItems((prev) => prev.map((item) => item.id === n.id ? { ...item, is_read: true } : item));
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    await remove(id);
    setItems((prev) => prev.filter((n) => n.id !== id));
    setTotalCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await markAllRead();
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-green-50 flex items-center justify-center">
              <Bell size={18} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Notifications</h1>
              <p className="text-xs font-medium mt-0.5">
                {unreadCount > 0
                  ? <span className="text-green-600">{unreadCount} unread notification{unreadCount > 1 ? 's' : ''}</span>
                  : <span className="text-gray-400">All caught up!</span>}
              </p>
            </div>
          </div>
          {unreadCount > 0 && (
            <button onClick={handleMarkAllRead}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-green-700 bg-green-50/80 border border-green-200/70 rounded-xl hover:bg-green-100 transition-all">
              <CheckCheck size={14} /> Mark all read
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 bg-white border border-gray-100 rounded-xl p-1 w-fit">
        {[['all','All'],['unread','Unread'],['read','Read']].map(([key, label]) => (
          <button key={key} onClick={() => { setFilter(key); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              filter === key
                ? 'bg-green-600 text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
            <p className="text-sm text-gray-400">Loading notifications…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
              <Bell size={24} className="text-gray-300" />
            </div>
            <p className="font-semibold text-gray-500">No notifications</p>
            <p className="text-xs text-gray-400">You're all caught up!</p>
          </div>
        ) : (
          <div>
            {items.map((n) => {
              const meta = getCategoryMeta(n.category);
              const Icon = meta.icon;
              return (
                <div key={n.id} onClick={() => handleClick(n)}
                  className={`flex items-start gap-4 px-5 py-4 cursor-pointer border-b border-gray-50/80 last:border-0 hover:bg-gray-50/60 transition-all group ${
                    !n.is_read ? 'bg-green-50/30' : ''
                  }`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ring-1 ${meta.bg} ${meta.ring}`}>
                    <Icon size={17} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm leading-snug ${
                        !n.is_read ? 'font-bold text-gray-900' : 'font-medium text-gray-600'
                      }`}>
                        {n.title}
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-gray-400 whitespace-nowrap">{formatRelativeTime(n.created_at)}</span>
                        <button onClick={(e) => handleDelete(e, n.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                    <span className={`inline-flex items-center mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.bg}`}>
                      {meta.label}
                    </span>
                  </div>
                  {!n.is_read && (
                    <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0 mt-2" />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {totalCount > PAGE_SIZE && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-gray-100/80 bg-gray-50/60">
            <span className="text-xs text-gray-400 font-medium">
              {(page-1)*PAGE_SIZE+1}–{Math.min(page*PAGE_SIZE, totalCount)} of {totalCount}
            </span>
            <div className="flex gap-2">
              <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white/90 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-all">
                ← Previous
              </button>
              <button disabled={page * PAGE_SIZE >= totalCount} onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 text-xs font-semibold text-gray-600 bg-white/90 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-all">
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
