import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { quotationService } from '../../services/api';
import { FileCheck, Plus, Search, Download, Send, Eye, Trash2, RefreshCw } from 'lucide-react';
import { formatDate, formatRelativeTime } from '../../utils/formatters';

const STATUS_CFG = {
  draft:    { cls: 'bg-gray-100/90 text-gray-500 border border-gray-200/70',    dot: 'bg-gray-400' },
  sent:     { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',     dot: 'bg-blue-500' },
  accepted: { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',  dot: 'bg-green-500' },
  rejected: { cls: 'bg-red-100/90 text-red-700 border border-red-200/70',        dot: 'bg-red-500' },
  expired:  { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70', dot: 'bg-orange-500' },
};
const statusPill = (s) => {
  const c = STATUS_CFG[s] || STATUS_CFG.draft;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{s}
    </span>
  );
};

export const QuotationsPage = () => {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PAGE_SIZE = 20;

  const load = async () => {
    setLoading(true);
    try {
      const params = { page, page_size: PAGE_SIZE };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const data = await quotationService.getAll(params);
      setQuotations(data?.results || data || []);
      setTotalCount(data?.count || (data?.results || data || []).length);
    } catch {
      setQuotations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page, search, statusFilter]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this quotation?')) return;
    try {
      await quotationService.delete(id);
      setQuotations((prev) => prev.filter((q) => q.id !== id));
      setTotalCount((c) => Math.max(0, c - 1));
      toast.success('Quotation deleted');
    } catch {
      toast.error('Failed to delete quotation');
    }
  };

  const handleExportPdf = async (id, ref) => {
    try {
      const resp = await quotationService.exportPdf(id);
      const blob = new Blob([resp.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quotation_${ref || id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export PDF');
    }
  };

  const handleSend = async (quote) => {
    if (!quote?.client_email) {
      toast.error('Client email is missing for this quotation');
      return;
    }
    if (quote.status && quote.status !== 'draft') {
      const ok = confirm(`Resend this quotation to ${quote.client_email}?`);
      if (!ok) return;
    }
    try {
      await quotationService.send(quote.id, {});
      toast.success('Quotation sent to client');
      load();
    } catch {
      toast.error('Failed to send quotation');
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-50 flex items-center justify-center">
              <FileCheck size={22} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-xl font-black text-gray-900">Quotations</h1>
              <p className="text-gray-400 text-sm mt-0.5">Manage quotes and proposals for clients</p>
            </div>
          </div>
          <Link to="/quotations/new"
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
            <Plus size={14} /> New Quotation
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by client, ref…"
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-gray-200 rounded-xl hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all" />
        </div>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all">
          <option value="">All statuses</option>
          {Object.keys(STATUS_CFG).map((s) => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>
          ))}
        </select>
        <button onClick={load}
          className="p-2.5 bg-white border border-gray-200 rounded-xl text-gray-500 hover:text-green-700 hover:border-green-300 transition-all">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
            <span className="text-sm text-gray-400">Loading quotations…</span>
          </div>
        ) : quotations.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-50 flex items-center justify-center">
              <FileCheck size={24} className="text-gray-300" />
            </div>
            <p className="font-semibold text-gray-500">No quotations found</p>
            <p className="text-xs text-gray-400">Create your first quotation to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-100/80">
                  {['Reference','Client','Sent To','Amount','Status','Sent','Sent By','Valid Until','Created','Actions'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {quotations.map((q) => (
                  <tr key={q.id} className="border-b border-gray-50/80 hover:bg-gray-50/60 transition-colors group">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-green-700">{q.reference || `QT-${q.id}`}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900 text-sm">{q.client_name || q.client?.company_name || '—'}</p>
                      {q.client_email && <p className="text-xs text-gray-400">{q.client_email}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="truncate">{q.client_email || '—'}</span>
                        {q.sent_at && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                            Sent
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-gray-800 text-sm">
                      {q.currency || 'USD'} {Number(q.total_amount || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">{statusPill(q.status)}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {q.sent_at ? formatDate(q.sent_at) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {q.sent_by_name || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{q.valid_until ? formatDate(q.valid_until) : '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-400">{formatRelativeTime(q.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {q.sent_at && (
                          <span className="text-[10px] text-gray-400 whitespace-nowrap">
                            Sent {formatRelativeTime(q.sent_at)}
                          </span>
                        )}
                        <div className="flex items-center gap-0.5">
                          <Link to={`/quotations/${q.id}`}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all" title="View">
                            <Eye size={13} />
                          </Link>
                          <button onClick={() => handleExportPdf(q.id, q.reference)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 transition-all" title="Export PDF">
                            <Download size={13} />
                          </button>
                        {q.status === 'draft' && (
                          <button onClick={() => handleSend(q)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 transition-all" title="Send to client">
                            <Send size={13} />
                          </button>
                        )}
                        {q.status !== 'draft' && (
                          <button onClick={() => handleSend(q)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-purple-600 hover:bg-purple-50 transition-all" title="Resend to client">
                            <Send size={13} />
                          </button>
                        )}
                          <button onClick={() => handleDelete(q.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all" title="Delete">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
              <button disabled={page*PAGE_SIZE >= totalCount} onClick={() => setPage((p) => p + 1)}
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
