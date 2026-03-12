import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { quotationService } from '../../services/api';
import {
  Plus, Trash2, ArrowLeft, ChevronDown, ChevronUp,
  Eye, Save, Download, Check, LayoutTemplate, Palette,
  User, FileText, AlignLeft, Loader, Upload, X, ImageIcon,
} from 'lucide-react';

const CURRENCIES = ['USD', 'ZWG', 'ZAR', 'EUR', 'GBP'];
const VAT_RATES   = [0, 14.5, 15, 15.5, 20];

const TEMPLATES = [
  { id: 'classic',   name: 'Classic',   desc: 'Green gradient header' },
  { id: 'minimal',   name: 'Minimal',   desc: 'Clean monochrome' },
  { id: 'bold',      name: 'Bold',      desc: 'Dark high-contrast' },
  { id: 'modern',    name: 'Modern',    desc: 'Sky blue contemporary' },
  { id: 'corporate', name: 'Corporate', desc: 'Formal indigo' },
];

const emptyLine = () => ({
  key: Date.now() + Math.random(),
  description: '',
  quantity: 1,
  unit_price: '',
  discount: 0,
});

// ── Logo display helper ──────────────────────────────────────────────────────
const LogoBrand = ({ logoUrl, name = 'FISCAL SUPPORT SERVICES', sub = 'Helpdesk & Technical Support', textCls = 'text-white', subCls = 'text-white/60' }) =>
  logoUrl
    ? <img src={logoUrl} alt="Logo" className="h-10 max-w-[180px] object-contain" />
    : <div><h2 className={`text-lg font-black tracking-tight ${textCls}`}>{name}</h2><p className={`text-xs mt-0.5 ${subCls}`}>{sub}</p></div>;

// ── Shared preview sub-components ─────────────────────────────────────────────
const BillTo = ({ form, accent = 'text-gray-400' }) => (
  <div>
    <p className={`text-[9px] font-black uppercase tracking-widest mb-2 ${accent}`}>Bill To</p>
    <p className="font-bold text-gray-900 text-sm leading-snug">
      {form.client_name || <span className="text-gray-300 font-normal italic">Client Name</span>}
    </p>
    {form.client_email   && <p className="text-xs text-gray-500 mt-0.5">{form.client_email}</p>}
    {form.client_phone   && <p className="text-xs text-gray-500">{form.client_phone}</p>}
    {form.client_address && <p className="text-xs text-gray-500 whitespace-pre-line mt-0.5">{form.client_address}</p>}
  </div>
);

const MetaGrid = ({ form, today }) => (
  <div className="space-y-1 text-right">
    {[['Date', today], form.valid_until && ['Valid Until', form.valid_until], ['Currency', form.currency]]
      .filter(Boolean).map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 text-xs">
          <span className="text-gray-400">{k}:</span>
          <span className="font-semibold text-gray-700">{v}</span>
        </div>
      ))}
  </div>
);

const LineTable = ({ lines, form }) => (
  <table className="w-full text-xs">
    <thead>
      <tr className="bg-gray-50 border-y border-gray-100">
        {['Description', 'Qty', 'Unit Price', 'Disc%', 'Amount'].map((h, i) => (
          <th key={h} className={`py-2 px-3 text-[9px] font-bold text-gray-400 uppercase tracking-wider ${i > 0 ? 'text-right' : ''}`}>{h}</th>
        ))}
      </tr>
    </thead>
    <tbody>
      {lines.filter(l => l.description).map((l, i) => {
        const amt = (parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0)*(1-(parseFloat(l.discount)||0)/100);
        return (
          <tr key={i} className="border-b border-gray-50">
            <td className="py-2 px-3 text-gray-700">{l.description}</td>
            <td className="py-2 px-3 text-right text-gray-500">{l.quantity}</td>
            <td className="py-2 px-3 text-right text-gray-500">{parseFloat(l.unit_price||0).toFixed(2)}</td>
            <td className="py-2 px-3 text-right text-gray-500">{l.discount||0}%</td>
            <td className="py-2 px-3 text-right font-bold text-gray-800">{amt.toFixed(2)}</td>
          </tr>
        );
      })}
      {lines.filter(l => l.description).length === 0 && (
        <tr><td colSpan={5} className="py-4 text-center text-gray-300 text-xs italic">Add line items on the left…</td></tr>
      )}
    </tbody>
  </table>
);

const TotalsBlock = ({ form, subtotal, vatAmount, total }) => (
  <div className="flex justify-end">
    <div className="w-56 space-y-1.5 text-xs">
      <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{form.currency} {subtotal.toFixed(2)}</span></div>
      <div className="flex justify-between text-gray-500"><span>VAT ({form.vat_rate}%)</span><span>{form.currency} {vatAmount.toFixed(2)}</span></div>
      <div className="flex justify-between font-black text-gray-900 text-sm border-t border-gray-200 pt-2"><span>TOTAL</span><span>{form.currency} {total.toFixed(2)}</span></div>
    </div>
  </div>
);

const NotesTerms = ({ form }) =>
  (form.notes || form.terms) ? (
    <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-100">
      {form.notes && <div><p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Notes</p><p className="text-xs text-gray-600 whitespace-pre-line">{form.notes}</p></div>}
      {form.terms && <div><p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1.5">Terms & Conditions</p><p className="text-xs text-gray-600 whitespace-pre-line">{form.terms}</p></div>}
    </div>
  ) : null;

// ── Templates ─────────────────────────────────────────────────────────────────
const TemplateClassic = ({ form, lines, subtotal, vatAmount, total, today, logoUrl }) => (
  <div className="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.10)] overflow-hidden">
    <div className="bg-gradient-to-r from-green-700 to-emerald-600 px-8 py-6 text-white">
      <div className="flex items-start justify-between">
        <LogoBrand logoUrl={logoUrl} subCls="text-green-200/80" />
        <div className="text-right">
          <p className="text-base font-black">QUOTATION</p>
          <p className="text-green-200/80 font-mono text-xs mt-0.5">{form.reference || 'QT-XXXX'}</p>
        </div>
      </div>
    </div>
    <div className="p-8 space-y-6">
      <div className="grid grid-cols-2 gap-6"><BillTo form={form} /><MetaGrid form={form} today={today} /></div>
      <LineTable lines={lines} form={form} />
      <TotalsBlock form={form} subtotal={subtotal} vatAmount={vatAmount} total={total} />
      <NotesTerms form={form} />
    </div>
  </div>
);

const TemplateMinimal = ({ form, lines, subtotal, vatAmount, total, today, logoUrl }) => (
  <div className="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.10)] overflow-hidden border-t-[5px] border-green-500">
    <div className="px-8 py-6 border-b border-gray-100">
      <div className="flex items-start justify-between">
        <LogoBrand logoUrl={logoUrl} textCls="text-gray-900" subCls="text-gray-400" />
        <div className="text-right">
          <p className="text-2xl font-black text-green-600">QUOTATION</p>
          <p className="text-gray-400 font-mono text-xs mt-0.5">{form.reference || 'QT-XXXX'}</p>
        </div>
      </div>
    </div>
    <div className="p-8 space-y-6">
      <div className="grid grid-cols-2 gap-6"><BillTo form={form} /><MetaGrid form={form} today={today} /></div>
      <LineTable lines={lines} form={form} />
      <TotalsBlock form={form} subtotal={subtotal} vatAmount={vatAmount} total={total} />
      <NotesTerms form={form} />
    </div>
  </div>
);

const TemplateBold = ({ form, lines, subtotal, vatAmount, total, today, logoUrl }) => (
  <div className="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.10)] overflow-hidden">
    <div className="bg-slate-900 px-8 py-8 text-white">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center">
          {logoUrl ? <img src={logoUrl} alt="Logo" className="h-9 max-w-[160px] object-contain" /> : <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center"><span className="text-white font-black text-base">F</span></div>}
        </div>
        <span className="text-[10px] font-bold tracking-[0.3em] text-slate-400 uppercase">Quotation</span>
      </div>
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-tight leading-none">FISCAL SUPPORT</h2>
          <h2 className="text-2xl font-black tracking-tight leading-tight text-white/40">SERVICES</h2>
        </div>
        <div className="text-right">
          <p className="text-3xl font-black font-mono">{form.reference || 'QT-XXXX'}</p>
          <p className="text-slate-400 text-xs mt-1">{today}</p>
        </div>
      </div>
    </div>
    <div className="p-8 space-y-6">
      <div className="grid grid-cols-2 gap-6"><BillTo form={form} /><MetaGrid form={form} today={today} /></div>
      <LineTable lines={lines} form={form} />
      <TotalsBlock form={form} subtotal={subtotal} vatAmount={vatAmount} total={total} />
      <NotesTerms form={form} />
    </div>
  </div>
);

const TemplateModern = ({ form, lines, subtotal, vatAmount, total, today, logoUrl }) => (
  <div className="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.10)] overflow-hidden">
    <div className="bg-gradient-to-br from-sky-600 to-blue-700 px-8 py-6 text-white">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[10px] font-bold tracking-[0.2em] text-sky-200/70 uppercase mb-1">Prepared by</p>
          {logoUrl ? <img src={logoUrl} alt="Logo" className="h-9 max-w-[160px] object-contain" /> : <h2 className="text-lg font-black">FISCAL SUPPORT SERVICES</h2>}
        </div>
        <div className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 text-right">
          <p className="text-[10px] text-sky-200/70 uppercase tracking-wider">Reference</p>
          <p className="text-xl font-black font-mono">{form.reference || 'QT-XXXX'}</p>
        </div>
      </div>
    </div>
    <div className="p-8 space-y-6">
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-sky-50/60 rounded-xl p-4"><BillTo form={form} accent="text-sky-600" /></div>
        <MetaGrid form={form} today={today} />
      </div>
      <LineTable lines={lines} form={form} />
      <TotalsBlock form={form} subtotal={subtotal} vatAmount={vatAmount} total={total} />
      <NotesTerms form={form} />
    </div>
  </div>
);

const TemplateCorporate = ({ form, lines, subtotal, vatAmount, total, today, logoUrl }) => (
  <div className="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.10)] overflow-hidden">
    <div className="bg-gradient-to-r from-indigo-700 to-violet-700 px-8 py-6">
      <div className="flex items-start justify-between">
        <div className="text-white">
          <div className="flex items-center gap-3 mb-1">
            {logoUrl
              ? <img src={logoUrl} alt="Logo" className="h-9 max-w-[160px] object-contain" />
              : <><div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center"><span className="text-white font-black text-xs">FSS</span></div><h2 className="text-base font-black tracking-wide">FISCAL SUPPORT SERVICES</h2></>}
          </div>
          <p className="text-violet-200/70 text-xs ml-11">Professional Helpdesk &amp; Technical Support</p>
        </div>
        <div className="bg-white rounded-xl px-4 py-3 text-right flex-shrink-0">
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider">Quotation</p>
          <p className="text-xl font-black text-indigo-900 font-mono">{form.reference || 'QT-XXXX'}</p>
          <p className="text-xs text-gray-400 mt-0.5">{today}</p>
        </div>
      </div>
    </div>
    <div className="p-8 space-y-6">
      <div className="grid grid-cols-2 gap-6">
        <div className="border-l-4 border-indigo-500 pl-4"><BillTo form={form} accent="text-indigo-500" /></div>
        <MetaGrid form={form} today={today} />
      </div>
      <LineTable lines={lines} form={form} />
      <TotalsBlock form={form} subtotal={subtotal} vatAmount={vatAmount} total={total} />
      <NotesTerms form={form} />
    </div>
  </div>
);

const TEMPLATE_COMPONENTS = {
  classic: TemplateClassic, minimal: TemplateMinimal,
  bold: TemplateBold, modern: TemplateModern, corporate: TemplateCorporate,
};

const THUMB_STYLES = {
  classic:   { bar: 'bg-gradient-to-r from-green-700 to-emerald-600', line: 'bg-green-300' },
  minimal:   { bar: 'border-t-2 border-green-500 bg-white', line: 'bg-gray-200' },
  bold:      { bar: 'bg-slate-900', line: 'bg-slate-600' },
  modern:    { bar: 'bg-gradient-to-br from-sky-500 to-blue-600', line: 'bg-sky-300' },
  corporate: { bar: 'bg-gradient-to-r from-indigo-700 to-violet-700', line: 'bg-indigo-300' },
};

const TemplateThumbnail = ({ tmpl, active, onClick }) => {
  const s = THUMB_STYLES[tmpl.id];
  return (
    <button type="button" onClick={onClick}
      className={`relative flex-shrink-0 w-[88px] rounded-xl overflow-hidden border-2 transition-all cursor-pointer group ${
        active ? 'border-green-500 shadow-md shadow-green-200/50 scale-105' : 'border-gray-200 hover:border-gray-300 hover:scale-[1.02]'
      }`}>
      <div className="bg-white aspect-[3/4]">
        <div className={`h-5 w-full ${s.bar}`} />
        <div className="px-2 pt-2 space-y-1.5">
          <div className={`h-1.5 rounded-full ${s.line}`} style={{ width: '75%' }} />
          <div className="h-1 bg-gray-100 rounded-full" style={{ width: '55%' }} />
          <div className="h-3 bg-gray-50 rounded border border-gray-100 mt-2" />
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-1 bg-gray-100 rounded-full" style={{ width: `${90 - i * 10}%` }} />
          ))}
        </div>
      </div>
      {active && (
        <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
          <Check size={9} className="text-white" />
        </div>
      )}
      <div className="bg-gray-50/80 border-t border-gray-100 px-1.5 py-1.5 text-center">
        <p className="text-[10px] font-bold text-gray-600">{tmpl.name}</p>
      </div>
    </button>
  );
};

export const EditQuotationPage = () => {
  const navigate   = useNavigate();
  const { id }     = useParams();
  const logoInputRef = useRef(null);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [template, setTemplate]           = useState(() => localStorage.getItem('fss_quote_template') || 'classic');
  const [logoUrl, setLogoUrl]             = useState(() => localStorage.getItem('fss_company_logo') || null);
  const [showTemplates, setShowTemplates] = useState(true);
  const [open, setOpen]                   = useState({ client: true, details: true, lines: true, notes: false });
  const [form, setForm] = useState({
    client_name: '', client_email: '', client_phone: '', client_address: '',
    reference: '', currency: 'USD', vat_rate: 15,
    notes: '', terms: 'Payment due within 30 days of invoice.', valid_until: '',
  });
  const [lines, setLines] = useState([emptyLine()]);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await quotationService.getById(id);
        setForm({
          client_name:    data.client_name    || '',
          client_email:   data.client_email   || '',
          client_phone:   data.client_phone   || '',
          client_address: data.client_address || '',
          reference:      data.reference      || '',
          currency:       data.currency       || 'USD',
          vat_rate:       data.vat_rate       ?? 15,
          notes:          data.notes          || '',
          terms:          data.terms          || '',
          valid_until:    data.valid_until     || '',
        });
        if (data.template) { setTemplate(data.template); localStorage.setItem('fss_quote_template', data.template); }
        if (Array.isArray(data.line_items) && data.line_items.length > 0) {
          setLines(data.line_items.map((l) => ({
            key: Date.now() + Math.random(),
            description: l.description || '',
            quantity:    l.quantity    ?? 1,
            unit_price:  l.unit_price  ?? '',
            discount:    l.discount    ?? 0,
          })));
        }
      } catch {
        toast.error('Failed to load quotation');
        navigate('/quotations');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, navigate]);

  const handleLogoUpload = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2 MB'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target.result;
      setLogoUrl(data);
      localStorage.setItem('fss_company_logo', data);
      toast.success('Logo saved — auto-selected for all future quotations');
    };
    reader.readAsDataURL(file);
  }, []);

  const removeLogo = () => { setLogoUrl(null); localStorage.removeItem('fss_company_logo'); };

  const handleTemplateSelect = (id) => { setTemplate(id); localStorage.setItem('fss_quote_template', id); };

  const setField   = (k, v)          => setForm((f) => ({ ...f, [k]: v }));
  const setLine    = (key, field, v) => setLines((p) => p.map((l) => (l.key === key ? { ...l, [field]: v } : l)));
  const addLine    = ()              => setLines((p) => [...p, emptyLine()]);
  const removeLine = (key)           => setLines((p) => p.filter((l) => l.key !== key));
  const toggle     = (k)             => setOpen((o) => ({ ...o, [k]: !o[k] }));

  const subtotal  = lines.reduce((s, l) => s + (parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0)*(1-(parseFloat(l.discount)||0)/100), 0);
  const vatAmount = subtotal * (parseFloat(form.vat_rate) / 100);
  const total     = subtotal + vatAmount;
  const today     = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const buildPayload = () => ({
    ...form,
    template,
    vat_rate: parseFloat(form.vat_rate),
    line_items: lines.filter((l) => l.description.trim()).map(({ description, quantity, unit_price, discount }) => ({
      description, quantity: parseFloat(quantity)||1, unit_price: parseFloat(unit_price)||0, discount: parseFloat(discount)||0,
    })),
    subtotal, vat_amount: vatAmount, total_amount: total,
  });

  const validate = () => {
    if (!form.client_name.trim())               { toast.error('Client name is required'); return false; }
    if (lines.every((l) => !l.description.trim())) { toast.error('Add at least one line item'); return false; }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await quotationService.update(id, buildPayload());
      toast.success('Quotation updated successfully');
      navigate(`/quotations/${id}`);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to update quotation');
    } finally { setSaving(false); }
  };

  const handleSaveAndPdf = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await quotationService.update(id, buildPayload());
      toast.success('Quotation updated — downloading PDF…');
      try {
        const resp = await quotationService.exportPdf(id);
        const blob = new Blob([resp.data], { type: 'application/pdf' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = url; a.download = `quotation_${form.reference || id}.pdf`; a.click();
        URL.revokeObjectURL(url);
      } catch { toast('PDF download failed — opening quotation instead', { icon: '⚠️' }); }
      navigate(`/quotations/${id}`);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to update quotation');
    } finally { setSaving(false); }
  };

  const ic  = "w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";
  const lc  = "block text-xs font-semibold text-gray-600 mb-1.5";
  const lic = "w-full bg-white border border-gray-200 rounded-lg px-2 py-2 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";

  const Section = ({ id: sId, title, icon: Icon, children }) => (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <button type="button" onClick={() => toggle(sId)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50/60 transition-colors">
        <div className="flex items-center gap-2">
          {Icon && <div className="w-5 h-5 rounded-md bg-green-50 flex items-center justify-center"><Icon size={11} className="text-green-600" /></div>}
          <span className="text-sm font-bold text-gray-800">{title}</span>
        </div>
        {open[sId] ? <ChevronUp size={15} className="text-gray-400" /> : <ChevronDown size={15} className="text-gray-400" />}
      </button>
      {open[sId] && <div className="px-5 pb-5 space-y-4 border-t border-gray-100">{children}</div>}
    </div>
  );

  const ActiveTemplate     = TEMPLATE_COMPONENTS[template] || TemplateClassic;
  const activeTemplateMeta = TEMPLATES.find((t) => t.id === template);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] gap-3 text-gray-400">
        <Loader size={20} className="animate-spin" />
        <span className="text-sm">Loading quotation…</span>
      </div>
    );
  }

  return (
    <div className="animate-fade-in -mx-6 -mt-6">

      {/* ── Top toolbar ── */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-6 py-3 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/quotations/${id}`)}
            className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-base font-bold text-gray-900">Edit Quotation</h1>
            <p className="text-[11px] text-gray-400">Changes reflected live in preview →</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => setShowTemplates((s) => !s)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
              showTemplates ? 'bg-green-50 text-green-700 border-green-200' : 'border-gray-200 text-gray-500 hover:bg-gray-50'
            }`}>
            <LayoutTemplate size={13} /> Templates
          </button>
          <button type="button" onClick={handleSaveAndPdf} disabled={saving}
            className="flex items-center gap-2 px-4 py-2 border border-green-200 text-green-700 bg-green-50 hover:bg-green-100 font-semibold rounded-xl text-sm transition-all disabled:opacity-50">
            <Download size={13} /> {saving ? 'Working…' : 'Save & PDF'}
          </button>
          <button type="button" onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
            <Save size={13} /> {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <button type="button" onClick={() => navigate(`/quotations/${id}`)}
            className="px-4 py-2 border border-gray-200 text-gray-500 font-semibold rounded-xl text-sm hover:bg-gray-50 transition-colors">
            Cancel
          </button>
        </div>
      </div>

      {/* ── Template selector strip ── */}
      {showTemplates && (
        <div className="bg-white border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-shrink-0">
              <Palette size={14} className="text-gray-400" />
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Choose Template</span>
            </div>
            <div className="flex items-center gap-3 overflow-x-auto pb-0.5">
              {TEMPLATES.map((tmpl) => (
                <TemplateThumbnail key={tmpl.id} tmpl={tmpl} active={template === tmpl.id} onClick={() => handleTemplateSelect(tmpl.id)} />
              ))}
            </div>
            {activeTemplateMeta && (
              <div className="ml-auto hidden lg:block flex-shrink-0">
                <p className="text-xs text-gray-400">
                  <span className="font-semibold text-gray-700">{activeTemplateMeta.name}</span>
                  <span className="text-gray-300 mx-1.5">·</span>
                  {activeTemplateMeta.desc}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Split pane ── */}
      <div className="flex items-start">

        {/* LEFT: Accordion form */}
        <div className="w-full lg:w-[48%] p-5 space-y-3 border-r border-gray-100 bg-[#f5f6fa] min-h-screen">
          <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="space-y-3">

            <Section id="client" title="Client Information" icon={User}>
              <div className="grid grid-cols-2 gap-3 pt-3">
                <div className="col-span-2">
                  <label className={lc}>Client / Company Name <span className="text-red-400">*</span></label>
                  <input value={form.client_name} onChange={(e) => setField('client_name', e.target.value)}
                    placeholder="ZIMRA, ABC Holdings…" className={ic} />
                </div>
                <div>
                  <label className={lc}>Email</label>
                  <input type="email" value={form.client_email} onChange={(e) => setField('client_email', e.target.value)}
                    placeholder="client@company.com" className={ic} />
                </div>
                <div>
                  <label className={lc}>Phone</label>
                  <input value={form.client_phone} onChange={(e) => setField('client_phone', e.target.value)}
                    placeholder="+263 XXX XXX XXX" className={ic} />
                </div>
                <div className="col-span-2">
                  <label className={lc}>Address</label>
                  <textarea value={form.client_address} onChange={(e) => setField('client_address', e.target.value)}
                    rows={2} placeholder="123 Street, City…" className={`${ic} resize-none`} />
                </div>
              </div>
            </Section>

            <Section id="details" title="Quotation Details" icon={FileText}>
              {/* Logo Upload */}
              <div className="pt-3">
                <label className={lc}>Company Logo <span className="text-gray-400 font-normal">(auto-saved for future use)</span></label>
                <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                {logoUrl
                  ? <div className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                      <img src={logoUrl} alt="Logo" className="h-10 max-w-[140px] object-contain rounded" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-gray-700">Logo ready</p>
                        <p className="text-[10px] text-gray-400">Shown on all templates · saved locally</p>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => logoInputRef.current?.click()} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-green-600 hover:border-green-300 transition"><Upload size={12} /></button>
                        <button type="button" onClick={removeLogo} className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-red-500 hover:border-red-300 transition"><X size={12} /></button>
                      </div>
                    </div>
                  : <button type="button" onClick={() => logoInputRef.current?.click()}
                      className="flex items-center gap-2 w-full px-4 py-3 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-green-400 hover:text-green-600 transition-all">
                      <ImageIcon size={14} /> Upload company logo (PNG / SVG / JPG)
                    </button>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={lc}>Reference #</label>
                  <input value={form.reference} onChange={(e) => setField('reference', e.target.value)}
                    placeholder="QT-2025-001" className={ic} />
                </div>
                <div>
                  <label className={lc}>Valid Until</label>
                  <input type="date" value={form.valid_until} onChange={(e) => setField('valid_until', e.target.value)} className={ic} />
                </div>
                <div>
                  <label className={lc}>Currency</label>
                  <select value={form.currency} onChange={(e) => setField('currency', e.target.value)} className={ic}>
                    {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className={lc}>VAT Rate (%)</label>
                  <select value={form.vat_rate} onChange={(e) => setField('vat_rate', e.target.value)} className={ic}>
                    {VAT_RATES.map((r) => <option key={r} value={r}>{r}%</option>)}
                  </select>
                </div>
              </div>
            </Section>

            <Section id="lines" title="Line Items" icon={AlignLeft}>
              <div className="pt-3 space-y-2">
                {lines.map((l, idx) => {
                  const amt = (parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0)*(1-(parseFloat(l.discount)||0)/100);
                  return (
                    <div key={l.key} className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Item {idx + 1}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-green-700">{form.currency} {amt.toFixed(2)}</span>
                          <button type="button" onClick={() => removeLine(l.key)} disabled={lines.length === 1}
                            className="p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 disabled:opacity-30 transition-all">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <input value={l.description} onChange={(e) => setLine(l.key, 'description', e.target.value)}
                        placeholder="Service or product description…" className={lic} />
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Qty</label>
                          <input type="number" min="0" step="0.01" value={l.quantity}
                            onChange={(e) => setLine(l.key, 'quantity', e.target.value)} className={`${lic} text-right`} />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Unit Price</label>
                          <input type="number" min="0" step="0.01" value={l.unit_price}
                            onChange={(e) => setLine(l.key, 'unit_price', e.target.value)}
                            placeholder="0.00" className={`${lic} text-right`} />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Disc %</label>
                          <input type="number" min="0" max="100" step="0.1" value={l.discount}
                            onChange={(e) => setLine(l.key, 'discount', e.target.value)} className={`${lic} text-right`} />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <button type="button" onClick={addLine}
                  className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm font-semibold text-gray-400 hover:border-green-400 hover:text-green-600 transition-all">
                  <Plus size={14} /> Add Line Item
                </button>
              </div>
            </Section>

            <Section id="notes" title="Notes & Terms" icon={AlignLeft}>
              <div className="pt-3 space-y-3">
                <div>
                  <label className={lc}>Notes for Client</label>
                  <textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)}
                    rows={3} placeholder="Any additional notes…" className={`${ic} resize-none`} />
                </div>
                <div>
                  <label className={lc}>Terms & Conditions</label>
                  <textarea value={form.terms} onChange={(e) => setField('terms', e.target.value)}
                    rows={3} className={`${ic} resize-none`} />
                </div>
              </div>
            </Section>

          </form>
        </div>

        {/* RIGHT: Live document preview */}
        <div className="hidden lg:block lg:w-[52%] bg-[#eef0f5] p-6 sticky top-[61px] max-h-[calc(100vh-61px)] overflow-y-auto">
          <div className="max-w-[640px] mx-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Eye size={13} className="text-gray-400" />
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Live Preview</span>
              </div>
              <span className="text-xs text-gray-400 bg-white/80 px-2.5 py-1 rounded-full border border-gray-200">
                {activeTemplateMeta?.name} template
              </span>
            </div>
            <ActiveTemplate
              form={form} lines={lines} logoUrl={logoUrl}
              subtotal={subtotal} vatAmount={vatAmount} total={total} today={today}
            />
            <p className="text-center text-[11px] text-gray-400 mt-4">
              Preview updates as you type · Use <strong>Save &amp; PDF</strong> to download immediately
            </p>
          </div>
        </div>

      </div>
    </div>
  );
};
