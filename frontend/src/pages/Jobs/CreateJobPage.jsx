import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { callLogService, userService, contactService } from '../../services/api';
import toast from 'react-hot-toast';
import { Save, ArrowLeft, Briefcase, User, Mail, Phone, MapPin, Wrench, DollarSign, Calendar, UserCheck, Search, Loader, CheckCircle } from 'lucide-react';

const FAULT_TYPES = [
  { value: 'license_tax_rate',          label: 'License & Tax Rate' },
  { value: 'tax_rate',                  label: 'Tax Rate' },
  { value: 'inhouse_license',           label: 'In-House License' },
  { value: 'inhouse_license_reinstall', label: 'In-House License & Re-Installation' },
  { value: 'makute_license_reinstall',  label: 'Makute License & Re-Installation' },
  { value: 'reinstallation',            label: 'Re-Installation' },
  { value: 'virtual_installation',      label: 'Virtual Installation' },
  { value: 'support',                   label: 'Support' },
  { value: 'smartmini_new_install',     label: 'Smart-Mini New Installation' },
  { value: 'smartmini_license_renew',   label: 'Smart Mini License Renewal' },
  { value: 'makute_license_renewal',    label: 'Makute License Renewal' },
];

const CURRENCIES = ['USD', 'ZWG', 'ZAR'];
const PAYMENT_TERMS = [
  { value: 'none',     label: 'None' },
  { value: 'partial',  label: 'Partial Payment' },
  { value: 'periodic', label: 'Periodic Payment' },
  { value: 'lay_by',   label: 'Lay-By Arrangement' },
  { value: 'discount', label: 'Discount Applied' },
];

export const CreateJobPage = () => {
  const navigate = useNavigate();
  const [technicians, setTechnicians] = useState([]);

  // ── Client autocomplete state ────────────────────────────────────────────
  const [suggestions, setSuggestions]       = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [activeIndex, setActiveIndex]       = useState(-1);
  const [clientSelected, setClientSelected] = useState(false);
  const wrapperRef  = useRef(null);
  const debounceRef = useRef(null);

  const [formData, setFormData] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    customer_address: '',
    job_type: 'normal',
    fault_type: '',
    fault_description: '',
    booking_date: '',
    booking_time: '',
    assigned_technician: '',
    currency: 'USD',
    full_amount: '',
    amount_deposited: '',
    amount_charged: '',
    payment_terms_type: 'none',
    discount_amount: '',
    special_terms_notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    userService.getTechnicians()
      .then((d) => setTechnicians(d?.results || d || []))
      .catch(() => {});
  }, []);

  // ── Debounced client search ──────────────────────────────────────────────
  const searchClients = useCallback((query) => {
    clearTimeout(debounceRef.current);
    if (!query || query.trim().length < 2) { setSuggestions([]); setShowSuggestions(false); return; }
    debounceRef.current = setTimeout(async () => {
      setSuggestLoading(true);
      try {
        const data = await contactService.getAll({ search: query, page_size: 8 });
        const results = data?.results || data || [];
        setSuggestions(results);
        setShowSuggestions(results.length > 0);
        setActiveIndex(-1);
      } catch { setSuggestions([]); setShowSuggestions(false); }
      finally { setSuggestLoading(false); }
    }, 280);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => { if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setShowSuggestions(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelectClient = (contact) => {
    setFormData((f) => ({
      ...f,
      customer_name:    contact.company_name || contact.name || '',
      customer_email:   contact.email        || '',
      customer_phone:   contact.phone        || '',
      customer_address: contact.address      || '',
    }));
    setClientSelected(true);
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveIndex(-1);
  };

  const handleNameKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && activeIndex >= 0) { e.preventDefault(); handleSelectClient(suggestions[activeIndex]); }
    else if (e.key === 'Escape') { setShowSuggestions(false); }
  };

  const needsSpecialTerms =
    formData.payment_terms_type !== 'none' ||
    (parseFloat(formData.discount_amount) > 0);

  const getTechNameById = (id) => {
    const tech = technicians.find((t) => String(t.id) === String(id));
    if (!tech) return null;
    return `${tech.first_name || ''} ${tech.last_name || tech.username || ''}`.trim();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = { ...formData };
      if (!payload.assigned_technician) delete payload.assigned_technician;
      if (!payload.booking_time) delete payload.booking_time;
      if (!payload.full_amount) delete payload.full_amount;
      if (!payload.amount_deposited) delete payload.amount_deposited;
      if (!payload.amount_charged) delete payload.amount_charged;
      if (!payload.discount_amount) delete payload.discount_amount;
      if (!payload.special_terms_notes) delete payload.special_terms_notes;
      const job = await callLogService.create(payload);
      const assignedName =
        job?.assigned_technician_name ||
        (formData.assigned_technician ? getTechNameById(formData.assigned_technician) : null);
      if (assignedName) {
        const autoAssigned = !formData.assigned_technician;
        toast.success(`Job created successfully and ${autoAssigned ? 'auto-assigned' : 'assigned'} to ${assignedName}`);
      } else {
        toast.success('Job created successfully. Pending technician assignment.');
      }
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      const d = err.response?.data;
      const msg = d && typeof d === 'object'
        ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ')
        : (d || 'Failed to create job. Please try again.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const set = (name, value) => setFormData((f) => ({ ...f, [name]: value }));
  const handleChange = (e) => {
    set(e.target.name, e.target.value);
    if (e.target.name === 'customer_name') {
      setClientSelected(false);
      searchClients(e.target.value);
    }
  };

  const ic = "w-full bg-white text-gray-900 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";
  const lc = "block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5";

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)}
            className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all flex-shrink-0">
            <ArrowLeft size={16} />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-green-50 flex items-center justify-center">
              <Briefcase size={18} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Create Job / Call Log</h1>
              <p className="text-gray-400 text-sm mt-0.5">Log a new job or service call</p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Customer Info */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <User size={14} className="text-green-600" />
            <h2 className="text-sm font-black text-gray-800">Customer Information</h2>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl whitespace-pre-wrap">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2" ref={wrapperRef}>
              <label className={lc}>Customer / Company Name *</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  {suggestLoading
                    ? <Loader size={13} className="text-gray-400 animate-spin" />
                    : clientSelected
                      ? <CheckCircle size={13} className="text-green-500" />
                      : <Search size={13} className="text-gray-300" />}
                </div>
                <input
                  name="customer_name"
                  value={formData.customer_name}
                  onChange={handleChange}
                  onKeyDown={handleNameKeyDown}
                  onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                  placeholder="e.g. ZIMRA Head Office"
                  required
                  autoComplete="off"
                  className={`${ic} pl-8`}
                />
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto">
                    {suggestions.map((c, i) => (
                      <li
                        key={c.id}
                        onMouseDown={(e) => { e.preventDefault(); handleSelectClient(c); }}
                        className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                          i === activeIndex ? 'bg-green-50 text-green-800' : 'hover:bg-gray-50 text-gray-800'
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <User size={12} className="text-green-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{c.company_name || c.name}</p>
                          <p className="text-xs text-gray-400 truncate">{[c.email, c.phone].filter(Boolean).join(' · ')}</p>
                          {c.address && <p className="text-[10px] text-gray-300 truncate">{c.address}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {clientSelected && (
                <p className="text-[10px] text-green-600 font-semibold mt-1 flex items-center gap-1">
                  <CheckCircle size={9} /> Client details auto-filled from contacts
                </p>
              )}
            </div>
            <div>
              <label className={lc}>Customer Email *</label>
              <input name="customer_email" type="email" value={formData.customer_email} onChange={handleChange}
                placeholder="customer@company.co.zw" required className={ic} />
            </div>
            <div>
              <label className={lc}>Customer Phone *</label>
              <input name="customer_phone" type="tel" value={formData.customer_phone} onChange={handleChange}
                placeholder="+263 XXX XXX XXX" required className={ic} />
            </div>
            <div className="md:col-span-2">
              <label className={lc}>Customer Address *</label>
              <input name="customer_address" value={formData.customer_address} onChange={handleChange}
                placeholder="Physical address or site location" required className={ic} />
            </div>
          </div>
        </div>

        {/* Job Details */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Wrench size={14} className="text-green-600" />
            <h2 className="text-sm font-black text-gray-800">Job Details</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={lc}>Job Type *</label>
              <select name="job_type" value={formData.job_type} onChange={handleChange} required className={ic}>
                <option value="normal">Normal</option>
                <option value="emergency">Emergency</option>
              </select>
            </div>
            <div>
              <label className={lc}>Fault Type *</label>
              <select name="fault_type" value={formData.fault_type} onChange={handleChange} required className={ic}>
                <option value="">Select fault type…</option>
                {FAULT_TYPES.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={lc}>Fault Description *</label>
            <textarea name="fault_description" value={formData.fault_description} onChange={handleChange}
              placeholder="Describe the fault or work to be performed in detail" rows={4} required
              className={`${ic} resize-none`} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={lc}>Date Booked *</label>
              <input name="booking_date" type="date" value={formData.booking_date} onChange={handleChange}
                required className={ic} />
            </div>
            <div>
              <label className={lc}>Time Booked</label>
              <input name="booking_time" type="time" value={formData.booking_time} onChange={handleChange}
                className={ic} />
            </div>
          </div>

          <div>
            <label className={lc}>Assign Technician (optional)</label>
            <select name="assigned_technician" value={formData.assigned_technician} onChange={handleChange} className={ic}>
              <option value="">Unassigned — auto-route</option>
              {technicians.length === 0 ? (
                <option value="" disabled>No technicians available</option>
              ) : (
                technicians.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.first_name} {t.last_name || t.username}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Financial Info */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <DollarSign size={14} className="text-green-600" />
            <h2 className="text-sm font-black text-gray-800">Financial Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={lc}>Currency</label>
              <select name="currency" value={formData.currency} onChange={handleChange} className={ic}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={lc}>Full Amount</label>
              <input name="full_amount" type="number" min="0" step="0.01" value={formData.full_amount}
                onChange={handleChange} placeholder="0.00" className={ic} />
            </div>
            <div>
              <label className={lc}>Amount Charged</label>
              <input name="amount_charged" type="number" min="0" step="0.01" value={formData.amount_charged}
                onChange={handleChange} placeholder="0.00" className={ic} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={lc}>Amount Deposited</label>
              <input name="amount_deposited" type="number" min="0" step="0.01" value={formData.amount_deposited}
                onChange={handleChange} placeholder="0.00" className={ic} />
            </div>
            <div>
              <label className={lc}>Payment Terms</label>
              <select name="payment_terms_type" value={formData.payment_terms_type} onChange={handleChange} className={ic}>
                {PAYMENT_TERMS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
          </div>

          {needsSpecialTerms && (
            <>
              <div>
                <label className={lc}>Discount Amount</label>
                <input name="discount_amount" type="number" min="0" step="0.01" value={formData.discount_amount}
                  onChange={handleChange} placeholder="0.00" className={ic} />
              </div>
              <div>
                <label className={lc}>Special Terms Notes *</label>
                <textarea name="special_terms_notes" value={formData.special_terms_notes} onChange={handleChange}
                  placeholder="Required when discount or special payment terms are applied" rows={2} required={needsSpecialTerms}
                  className={`${ic} resize-none`} />
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="sticky bottom-2 sm:bottom-4 md:bottom-6 z-10 -mx-1 px-1 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] bg-[#f5f6fa]/95 backdrop-blur border border-gray-100 rounded-2xl shadow-sm flex flex-col sm:flex-row gap-3">
          <button type="submit" disabled={loading}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50 w-full sm:w-auto">
            {loading
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Creating…</>
              : <><Save size={14} /> Create Job</>}
          </button>
          <button type="button" onClick={() => navigate(-1)}
            className="px-5 py-2.5 border border-gray-200 text-gray-600 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors w-full sm:w-auto">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
};
