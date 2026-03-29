import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { quotationService } from '../../services/api';
import { ArrowLeft, Download, Send, Edit2, CheckCircle, XCircle, Printer, Mail, MessageCircle, Copy, Link2, Phone } from 'lucide-react';
import { formatDate } from '../../utils/formatters';

const STATUS_CFG = {
  draft:    { cls: 'bg-gray-100/90 text-gray-500 border border-gray-200/70',      dot: 'bg-gray-400' },
  sent:     { cls: 'bg-blue-100/90 text-blue-700 border border-blue-200/70',       dot: 'bg-blue-500' },
  accepted: { cls: 'bg-green-100/90 text-green-700 border border-green-200/70',    dot: 'bg-green-500' },
  rejected: { cls: 'bg-red-100/90 text-red-700 border border-red-200/70',          dot: 'bg-red-500' },
  expired:  { cls: 'bg-orange-100/90 text-orange-700 border border-orange-200/70', dot: 'bg-orange-500' },
};
const StatusBadge = ({ status }) => {
  const c = STATUS_CFG[status] || STATUS_CFG.draft;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full capitalize ${c.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${c.dot}`} />{status}
    </span>
  );
};

export const QuotationDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sendLoading, setSendLoading] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [showSendForm, setShowSendForm] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await quotationService.getById(id);
        setQuotation(data);
        if (data.client_email) setEmailInput(data.client_email);
      } catch {
        toast.error('Failed to load quotation');
        navigate('/quotations');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleExport = async () => {
    try {
      const resp = await quotationService.exportPdf(id);
      const blob = new Blob([resp.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quotation_${quotation?.reference || id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export PDF');
    }
  };

  const handleSend = async () => {
    setSendLoading(true);
    try {
      const recipients = emailInput.split(/[;,\n]+/).map((e) => e.trim()).filter(Boolean);
      await quotationService.send(id, { recipients });
      toast.success('Quotation sent successfully');
      const updated = await quotationService.getById(id);
      setQuotation(updated);
      setShowSendForm(false);
    } catch {
      toast.error('Failed to send quotation');
    } finally {
      setSendLoading(false);
    }
  };

  const handleStatusChange = async (status) => {
    try {
      const updated = await quotationService.update(id, { status });
      setQuotation(updated);
      toast.success(`Status updated to ${status}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="w-10 h-10 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
        <span className="text-sm text-gray-400 font-medium">Loading quotation…</span>
      </div>
    );
  }

  if (!quotation) return null;

  const q = quotation;
  const lines = q.line_items || [];
  const subtotal = Number(q.subtotal || 0);
  const vatAmount = Number(q.vat_amount || 0);
  const total = Number(q.total_amount || 0);
  const companyName = q.company_name || 'Fiscal Support Services';
  const companyEmail = q.company_email || '';
  const companyPhone = q.company_phone || '';
  const companyAddress = q.company_address || '';
  const companyBankDetails = q.company_bank_details || '';

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/quotations')}
              className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all">
              <ArrowLeft size={16} />
            </button>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-lg font-black text-gray-900">{q.reference || `QT-${q.id}`}</h1>
                <StatusBadge status={q.status} />
              </div>
              <p className="text-gray-400 text-sm mt-0.5">Created {formatDate(q.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(q.status === 'draft' || q.status === 'sent') && (
              <button onClick={() => navigate(`/quotations/${id}/edit`)}
                className="flex items-center gap-2 px-3 py-2 border border-green-200 text-green-700 bg-green-50 font-semibold rounded-xl text-sm hover:bg-green-100 transition-all">
                <Edit2 size={13} /> Edit
              </button>
            )}
            {q.status === 'draft' && (
              <button onClick={() => setShowSendForm(!showSendForm)}
                className="flex items-center gap-2 px-3 py-2 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-all">
                <Mail size={13} /> Email
              </button>
            )}

            {/* Multi-channel share button */}
            <div className="relative">
              <button onClick={() => setShowShareMenu((v) => !v)}
                className="flex items-center gap-2 px-3 py-2 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-all">
                <Send size={13} /> Share
              </button>
              {showShareMenu && (
                <div className="absolute right-0 top-full mt-1.5 bg-white rounded-2xl border border-gray-100 shadow-xl z-30 w-52 overflow-hidden">
                  {/* WhatsApp */}
                  <button
                    onClick={() => {
                      const phone = (q.client_phone || '').replace(/\D/g, '');
                      const msg = encodeURIComponent(
                        `Hello ${q.client_name},\n\nPlease find your quotation *${q.reference || `QT-${q.id}`}* for ${ (q.currency || 'USD')} ${Number(q.total_amount || 0).toFixed(2)}.\n\nKindly review and confirm acceptance.\n\nFiscal Support Services`
                      );
                      const url = phone
                        ? `https://wa.me/${phone}?text=${msg}`
                        : `https://wa.me/?text=${msg}`;
                      window.open(url, '_blank');
                      setShowShareMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-green-50 text-gray-700 text-sm font-medium transition-colors">
                    <MessageCircle size={15} className="text-green-500" /> WhatsApp
                  </button>
                  {/* SMS */}
                  <button
                    onClick={() => {
                      const phone = q.client_phone || '';
                      const body = encodeURIComponent(
                        `Hi ${q.client_name}, your quotation ${q.reference || `QT-${q.id}`} is ready. Total: ${q.currency} ${Number(q.total_amount||0).toFixed(2)}. Contact us to accept.`
                      );
                      window.open(`sms:${phone}?body=${body}`, '_self');
                      setShowShareMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-blue-50 text-gray-700 text-sm font-medium transition-colors border-t border-gray-50">
                    <Phone size={15} className="text-blue-500" /> SMS
                  </button>
                  {/* Copy to clipboard */}
                  <button
                    onClick={() => {
                      const text = [
                        `QUOTATION: ${q.reference || `QT-${q.id}`}`,
                        `Client: ${q.client_name}`,
                        `Date: ${q.created_at ? new Date(q.created_at).toLocaleDateString() : ''}`,
                        `Currency: ${q.currency}`,
                        `Subtotal: ${Number(q.subtotal||0).toFixed(2)}`,
                        `VAT: ${Number(q.vat_amount||0).toFixed(2)}`,
                        `TOTAL: ${q.currency} ${Number(q.total_amount||0).toFixed(2)}`,
                        q.notes ? `\nNotes: ${q.notes}` : '',
                      ].filter(Boolean).join('\n');
                      navigator.clipboard.writeText(text).then(() => {
                        import('react-hot-toast').then(({ default: toast }) => toast.success('Quotation summary copied!'));
                      });
                      setShowShareMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 text-gray-700 text-sm font-medium transition-colors border-t border-gray-50">
                    <Copy size={15} className="text-gray-500" /> Copy Summary
                  </button>
                </div>
              )}
            </div>

            <button onClick={handleExport}
              className="flex items-center gap-2 px-3 py-2 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-all">
              <Download size={13} /> PDF
            </button>
            <Link to={`/quotations/${id}/edit`}
              className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
              <Edit2 size={13} /> Edit
            </Link>
          </div>
        </div>
      </div>

      {/* Send form */}
      {showSendForm && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-green-800 mb-3 flex items-center gap-2">
            <Mail size={14} /> Send Quotation by Email
          </h3>
          <div className="flex gap-3">
            <input value={emailInput} onChange={(e) => setEmailInput(e.target.value)}
              placeholder="client@example.com, finance@example.com"
              className="flex-1 bg-white border border-green-200/80 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-green-400/20 focus:border-green-400 outline-none transition-all" />
            <button onClick={handleSend} disabled={sendLoading}
              className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
              {sendLoading ? 'Sending…' : 'Send'}
            </button>
            <button onClick={() => setShowSendForm(false)}
              className="px-4 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Quotation document */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Letterhead */}
        <div className="bg-gradient-to-r from-green-700 to-emerald-600 px-8 py-6 text-white">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-black tracking-tight">{companyName.toUpperCase()}</h2>
              <p className="text-green-200/80 text-sm mt-0.5">Helpdesk & Technical Support</p>
              {companyAddress && <p className="text-green-200/70 text-xs mt-1">{companyAddress}</p>}
              {companyEmail && <p className="text-green-200/70 text-xs">{companyEmail}</p>}
              {companyPhone && <p className="text-green-200/70 text-xs">{companyPhone}</p>}
            </div>
            <div className="text-right">
              <p className="text-lg font-black">QUOTATION</p>
              <p className="text-green-200/80 font-mono text-sm">{q.reference || `QT-${q.id}`}</p>
            </div>
          </div>
        </div>

        <div className="p-8 space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Bill To</p>
              <p className="font-bold text-gray-900">{q.client_name}</p>
              {q.client_email && <p className="text-sm text-gray-500">{q.client_email}</p>}
              {q.client_phone && <p className="text-sm text-gray-500">{q.client_phone}</p>}
              {q.client_address && <p className="text-sm text-gray-500 whitespace-pre-line">{q.client_address}</p>}
            </div>
            <div className="text-right">
              <div className="space-y-1 text-sm">
                {[
                  ['Date', formatDate(q.created_at)],
                  q.valid_until && ['Valid Until', formatDate(q.valid_until)],
                  ['Currency', q.currency],
                  q.sent_at && ['Sent', formatDate(q.sent_at)],
                  q.sent_by_name && ['Sent By', q.sent_by_name],
                ].filter(Boolean).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <span className="text-gray-400">{k}:</span>
                    <span className="font-semibold text-gray-700">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-y border-gray-100 text-left">
                  {['Description','Qty','Unit Price','Disc%','Amount'].map((h, i) => (
                    <th key={h} className={`px-4 py-2.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider ${i>0?'text-right w-24':''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const amt = (parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0)*(1-(parseFloat(l.discount)||0)/100);
                  return (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="px-4 py-2.5 text-gray-700">{l.description}</td>
                      <td className="px-4 py-2.5 text-right text-gray-500">{l.quantity}</td>
                      <td className="px-4 py-2.5 text-right text-gray-500">{Number(l.unit_price).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-gray-500">{l.discount||0}%</td>
                      <td className="px-4 py-2.5 text-right font-bold text-gray-800">{amt.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <div className="w-64 space-y-2 text-sm">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal</span><span>{q.currency} {subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>VAT ({q.vat_rate||0}%)</span><span>{q.currency} {vatAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-black text-gray-900 text-base border-t border-gray-200 pt-2">
                <span>TOTAL</span><span>{q.currency} {total.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {(companyBankDetails || q.notes || q.terms) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
              {companyBankDetails && (
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Banking Details</p>
                  <p className="text-sm text-gray-600 whitespace-pre-line">{companyBankDetails}</p>
                </div>
              )}
              {q.notes && (
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Notes</p>
                  <p className="text-sm text-gray-600 whitespace-pre-line">{q.notes}</p>
                </div>
              )}
              {q.terms && (
                <div>
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Terms & Conditions</p>
                  <p className="text-sm text-gray-600 whitespace-pre-line">{q.terms}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {q.status === 'sent' && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Update Status</p>
          <div className="flex gap-3">
            <button onClick={() => handleStatusChange('accepted')}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
              <CheckCircle size={14} /> Mark Accepted
            </button>
            <button onClick={() => handleStatusChange('rejected')}
              className="flex items-center gap-2 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-xl text-sm transition-all shadow-sm">
              <XCircle size={14} /> Mark Rejected
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
