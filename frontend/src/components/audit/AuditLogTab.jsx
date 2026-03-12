import { useState, useEffect } from 'react';
import { auditService } from '../../services/api';
import { formatDate, formatRelativeTime } from '../../utils/formatters';
import {
  Clock, User, Edit3, Plus, ArrowRightLeft, CheckCircle,
  RefreshCw, AlertTriangle, Send, FileText, Loader, ChevronDown
} from 'lucide-react';

const ACTION_META = {
  create:       { icon: Plus,            color: 'bg-green-100 text-green-700',   label: 'Created' },
  update:       { icon: Edit3,           color: 'bg-blue-100 text-blue-700',     label: 'Updated' },
  delete:       { icon: AlertTriangle,   color: 'bg-red-100 text-red-700',       label: 'Deleted' },
  status_change:{ icon: ArrowRightLeft,  color: 'bg-purple-100 text-purple-700', label: 'Status Changed' },
  assign:       { icon: User,            color: 'bg-indigo-100 text-indigo-700', label: 'Assigned' },
  comment:      { icon: FileText,        color: 'bg-gray-100 text-gray-600',     label: 'Comment Added' },
  complete:     { icon: CheckCircle,     color: 'bg-emerald-100 text-emerald-700',label: 'Completed' },
  reopen:       { icon: RefreshCw,       color: 'bg-orange-100 text-orange-700', label: 'Reopened' },
  escalate:     { icon: AlertTriangle,   color: 'bg-red-100 text-red-600',       label: 'Escalated' },
  send:         { icon: Send,            color: 'bg-cyan-100 text-cyan-700',     label: 'Sent' },
  approve:      { icon: CheckCircle,     color: 'bg-green-100 text-green-700',   label: 'Approved' },
  reject:       { icon: AlertTriangle,   color: 'bg-red-100 text-red-600',       label: 'Rejected' },
};

const FIELD_LABELS = {
  status:         'Status',
  priority:       'Priority',
  assigned_to_id: 'Assigned To',
  sla_deadline:   'SLA Deadline',
  category:       'Category',
  amount_charged: 'Amount Charged',
  billed_hours:   'Billed Hours',
  total_amount:   'Total Amount',
  client_name:    'Client Name',
};

const AuditEntry = ({ entry }) => {
  const [expanded, setExpanded] = useState(false);
  const meta = ACTION_META[entry.action] || { icon: Clock, color: 'bg-gray-100 text-gray-600', label: entry.action };
  const Icon = meta.icon;
  const hasDetail = entry.old_value || entry.new_value || (entry.extra_data && Object.keys(entry.extra_data).length > 0);

  return (
    <div className="flex gap-3 group">
      {/* Timeline line + icon */}
      <div className="flex flex-col items-center">
        <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${meta.color}`}>
          <Icon size={13} />
        </div>
        <div className="w-px flex-1 bg-gray-100 mt-1" />
      </div>

      {/* Content */}
      <div className="flex-1 pb-4 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-gray-900">{entry.user_repr || 'System'}</span>
            <span className="text-sm text-gray-500 ml-1">{meta.label.toLowerCase()}</span>
            {entry.field_name && (
              <span className="text-sm text-gray-500">
                {' '}field <span className="font-medium text-gray-700">{FIELD_LABELS[entry.field_name] || entry.field_name}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-xs text-gray-400">{formatRelativeTime(entry.timestamp)}</span>
            {hasDetail && (
              <button onClick={() => setExpanded(!expanded)}
                className="p-0.5 rounded text-gray-300 hover:text-gray-600 transition-colors">
                <ChevronDown size={13} className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Expanded detail */}
        {expanded && hasDetail && (
          <div className="mt-2 rounded-xl border border-gray-100 overflow-hidden text-xs">
            {(entry.old_value || entry.new_value) && (
              <div className="grid grid-cols-2 divide-x divide-gray-100">
                <div className="p-2.5 bg-red-50">
                  <p className="text-[10px] font-bold text-red-400 uppercase tracking-wider mb-1">Before</p>
                  <p className="text-red-700 font-mono break-all">{entry.old_value ?? '—'}</p>
                </div>
                <div className="p-2.5 bg-green-50">
                  <p className="text-[10px] font-bold text-green-400 uppercase tracking-wider mb-1">After</p>
                  <p className="text-green-700 font-mono break-all">{entry.new_value ?? '—'}</p>
                </div>
              </div>
            )}
            {entry.extra_data && Object.keys(entry.extra_data).length > 0 && (
              <div className="p-2.5 bg-gray-50 border-t border-gray-100">
                {Object.entries(entry.extra_data).map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <span className="text-gray-400 capitalize min-w-0">{k}:</span>
                    <span className="text-gray-700 font-medium">{String(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <p className="text-[10px] text-gray-400 mt-0.5">{formatDate(entry.timestamp)}</p>
      </div>
    </div>
  );
};

export const AuditLogTab = ({ objectType, objectId }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const PAGE_SIZE = 20;

  const load = async (reset = false) => {
    setLoading(true);
    setError('');
    try {
      const data = await auditService.getForObject(objectType, objectId);
      const items = data?.results || data || [];
      if (reset) {
        setLogs(items);
      } else {
        setLogs((prev) => [...prev, ...items]);
      }
      setHasMore(!!data?.next);
    } catch {
      setError('Failed to load audit trail.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (objectId) load(true);
  }, [objectType, objectId]);

  if (loading && logs.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 gap-3 text-gray-400">
        <Loader size={18} className="animate-spin" />
        <span className="text-sm">Loading audit trail…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center">
        <AlertTriangle size={24} className="mx-auto text-red-400 mb-2" />
        <p className="text-sm text-red-500">{error}</p>
        <button onClick={() => load(true)} className="mt-2 text-xs text-blue-600 hover:underline">Retry</button>
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="py-10 text-center text-gray-400">
        <Clock size={28} className="mx-auto mb-2 opacity-40" />
        <p className="text-sm">No audit events recorded yet.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-gray-400">{logs.length} event{logs.length !== 1 ? 's' : ''}</p>
        <button onClick={() => load(true)} className="text-xs text-green-600 hover:text-green-800 flex items-center gap-1">
          <RefreshCw size={11} /> Refresh
        </button>
      </div>
      <div className="space-y-0">
        {logs.map((entry) => (
          <AuditEntry key={entry.id} entry={entry} />
        ))}
      </div>
      {hasMore && (
        <button onClick={() => { setPage((p) => p + 1); load(); }}
          className="w-full mt-2 py-2 text-xs text-green-700 hover:bg-green-50 rounded-xl transition-colors border border-gray-100">
          Load more
        </button>
      )}
    </div>
  );
};
