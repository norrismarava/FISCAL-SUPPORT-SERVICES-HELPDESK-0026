import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketService, userService } from '../../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { Save, ArrowLeft, Ticket, User, Building2, Mail, Phone, MapPin, Tag, UserCheck } from 'lucide-react';

const REGIONS = ['Harare', 'Bulawayo', 'Mutare', 'Gweru', 'Masvingo', 'Kwekwe', 'Kadoma', 'Chinhoyi', 'Victoria Falls', 'Other'];

export const CreateTicketPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [serviceTypes, setServiceTypes] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [formData, setFormData] = useState({
    company_name: '',
    email: '',
    phone: '',
    contact_person: '',
    address: '',
    subject: '',
    message: '',
    priority: 'medium',
    service_type: '',
    region: '',
    assigned_to: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isStaff = ['admin', 'manager', 'technician', 'accounts'].includes(user?.role);

  useEffect(() => {
    ticketService.getServiceTypes()
      .then((d) => setServiceTypes(d?.results || d || []))
      .catch(() => {});
    if (isStaff) {
      userService.getTechnicians()
        .then((d) => setTechnicians(d?.results || d || []))
        .catch(() => {});
    }
  }, [isStaff]);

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
      const assignTo = formData.assigned_to;
      const payload = { ...formData };
      delete payload.assigned_to;
      if (!payload.service_type) delete payload.service_type;
      const ticket = await ticketService.create(payload);
      let assignedName = ticket?.assigned_to_name || null;
      if (assignTo) {
        try {
          await ticketService.assign(ticket.id, { assigned_to: assignTo });
          assignedName = getTechNameById(assignTo) || assignedName;
        } catch {}
      }
      if (assignedName) {
        const autoAssigned = !assignTo;
        toast.success(`Ticket created successfully and ${autoAssigned ? 'auto-assigned' : 'assigned'} to ${assignedName}`);
      } else {
        toast.success('Ticket created successfully. Pending technician assignment.');
      }
      navigate(`/tickets/${ticket.id}`);
    } catch (err) {
      const d = err.response?.data;
      const msg = d && typeof d === 'object'
        ? Object.entries(d).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join(' | ')
        : (d || 'Failed to create ticket. Please try again.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const set = (name, value) => setFormData((f) => ({ ...f, [name]: value }));
  const handleChange = (e) => set(e.target.name, e.target.value);

  const ic = "w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";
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
              <Ticket size={18} className="text-green-600" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Create Support Ticket</h1>
              <p className="text-gray-400 text-sm mt-0.5">Submit a new support request</p>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Customer Info */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Building2 size={14} className="text-green-600" />
            <h2 className="text-sm font-black text-gray-800">Customer Information</h2>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className={lc}>Company / Organisation Name *</label>
              <input name="company_name" value={formData.company_name} onChange={handleChange}
                placeholder="e.g. ZIMRA, Econet Wireless" required className={ic} />
            </div>
            <div>
              <label className={lc}>Email Address *</label>
              <input name="email" type="email" value={formData.email} onChange={handleChange}
                placeholder="support@company.co.zw" required className={ic} />
            </div>
            <div>
              <label className={lc}>Phone Number</label>
              <input name="phone" type="tel" value={formData.phone} onChange={handleChange}
                placeholder="+263 XXX XXX XXX" className={ic} />
            </div>
            <div>
              <label className={lc}>Contact Person</label>
              <input name="contact_person" value={formData.contact_person} onChange={handleChange}
                placeholder="Name of the contact person" className={ic} />
            </div>
            <div>
              <label className={lc}>Region</label>
              <select name="region" value={formData.region} onChange={handleChange} className={ic}>
                <option value="">Select region…</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={lc}>Address</label>
              <input name="address" value={formData.address} onChange={handleChange}
                placeholder="Physical or postal address" className={ic} />
            </div>
          </div>
        </div>

        {/* Ticket Details */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Tag size={14} className="text-green-600" />
            <h2 className="text-sm font-black text-gray-800">Ticket Details</h2>
          </div>

          <div>
            <label className={lc}>Subject</label>
            <input name="subject" value={formData.subject} onChange={handleChange}
              placeholder="Brief description of the issue" className={ic} />
          </div>

          <div>
            <label className={lc}>Message / Description *</label>
            <textarea name="message" value={formData.message} onChange={handleChange}
              placeholder="Provide detailed information about the support request" rows={5} required
              className={`${ic} resize-none`} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={lc}>Priority</label>
              <select name="priority" value={formData.priority} onChange={handleChange} className={ic}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className={lc}>Service Type</label>
              <select name="service_type" value={formData.service_type} onChange={handleChange} className={ic}>
                <option value="">Select service type…</option>
                {serviceTypes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          {isStaff && (
            <div>
              <label className={lc}>Assign To (optional)</label>
              <select name="assigned_to" value={formData.assigned_to} onChange={handleChange} className={ic}>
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
          )}
        </div>

        {/* Actions */}
        <div className="sticky bottom-2 sm:bottom-4 md:bottom-6 z-10 -mx-1 px-1 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] bg-[#f5f6fa]/95 backdrop-blur border border-gray-100 rounded-2xl shadow-sm flex flex-col sm:flex-row gap-3">
          <button type="submit" disabled={loading}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50 w-full sm:w-auto">
            {loading
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Creating…</>
              : <><Save size={14} /> Create Ticket</>}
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
