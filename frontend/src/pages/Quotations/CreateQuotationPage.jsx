import { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { quotationService, contactService } from '../../services/api';
import {
  Plus, Trash2, ArrowLeft, ChevronDown, ChevronUp,
  Eye, Save, Download, Check, LayoutTemplate, Palette,
  User, FileText, AlignLeft, Upload, X, ImageIcon,
  Search, Loader, CheckCircle, Building2,
} from 'lucide-react';

const CURRENCIES = ['USD', 'ZWG', 'ZAR', 'EUR', 'GBP'];
const VAT_RATES   = [0, 14.5, 15, 15.5, 20];
const DEFAULT_COMPANY = {
  name: 'Fiscal Support Services',
  email: 'support@fiscalsupportservices.com',
  phone: '+263 242 700 000',
  address: '',
};
const DEFAULT_BANK_DETAILS = [
  'NB*This quote is Valid for 5 working days',
  '*Please call to confirm current price before making payment.',
  'Account Name : Fiscal support Services',
  'Bank - ZB nostro',
  'Branch - Borrowdale',
  '4129-00137122-405',
].join('\n');

const TEMPLATES = [
  { id: 'classic',   name: 'Classic',   desc: 'Green gradient header' },
  { id: 'minimal',   name: 'Minimal',   desc: 'Clean monochrome' },
  { id: 'bold',      name: 'Bold',      desc: 'Dark high-contrast' },
  { id: 'modern',    name: 'Modern',    desc: 'Sky blue contemporary' },
  { id: 'corporate', name: 'Corporate', desc: 'Formal indigo' },
];

const emptyLine = (id) => ({
  id,
  description: '',
  quantity: 1,
  unit_price: '',
  discount: 0,
});

const buildNextReference = (lastRef) => {
  const year = new Date().getFullYear();
  const prefix = `QT-${year}-`;
  if (!lastRef) return `${prefix}001`;
  const text = String(lastRef);
  if (!text.startsWith(prefix)) return `${prefix}001`;
  const match = text.match(/(\d+)$/);
  if (!match) return `${prefix}001`;
  const digits = match[1];
  const nextNum = String(parseInt(digits, 10) + 1).padStart(Math.max(digits.length, 3), '0');
  return `${prefix}${nextNum}`;
};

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
          <tr key={l.id || i} className="border-b border-gray-50">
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

const TEMPLATE_THEMES = {
  classic: {
    accent: 'text-emerald-700',
    bar: 'bg-emerald-500',
    metaLabel: 'bg-slate-800 text-white',
    customerBg: 'bg-slate-800 text-white',
    customerSub: 'text-slate-200',
    workBorder: 'border-emerald-300',
    workTitle: 'text-emerald-700',
    tableHead: 'bg-emerald-600 text-white',
    totalBg: 'bg-emerald-50',
    totalBorder: 'border-emerald-200',
    totalLabel: 'text-emerald-700',
    thank: 'text-emerald-700',
  },
  minimal: {
    accent: 'text-gray-900',
    bar: 'bg-green-500',
    metaLabel: 'bg-gray-900 text-white',
    customerBg: 'bg-gray-900 text-white',
    customerSub: 'text-gray-200',
    workBorder: 'border-gray-300',
    workTitle: 'text-gray-700',
    tableHead: 'bg-gray-900 text-white',
    totalBg: 'bg-gray-100',
    totalBorder: 'border-gray-200',
    totalLabel: 'text-gray-700',
    thank: 'text-gray-800',
  },
  bold: {
    accent: 'text-slate-900',
    bar: 'bg-slate-500',
    metaLabel: 'bg-slate-900 text-white',
    customerBg: 'bg-slate-900 text-white',
    customerSub: 'text-slate-200',
    workBorder: 'border-slate-400',
    workTitle: 'text-slate-800',
    tableHead: 'bg-slate-900 text-white',
    totalBg: 'bg-slate-100',
    totalBorder: 'border-slate-200',
    totalLabel: 'text-slate-800',
    thank: 'text-slate-900',
  },
  modern: {
    accent: 'text-sky-700',
    bar: 'bg-sky-500',
    metaLabel: 'bg-sky-900 text-white',
    customerBg: 'bg-sky-900 text-white',
    customerSub: 'text-sky-200',
    workBorder: 'border-sky-300',
    workTitle: 'text-sky-700',
    tableHead: 'bg-sky-600 text-white',
    totalBg: 'bg-sky-50',
    totalBorder: 'border-sky-200',
    totalLabel: 'text-sky-700',
    thank: 'text-sky-700',
  },
  corporate: {
    accent: 'text-indigo-700',
    bar: 'bg-indigo-500',
    metaLabel: 'bg-indigo-900 text-white',
    customerBg: 'bg-indigo-900 text-white',
    customerSub: 'text-indigo-200',
    workBorder: 'border-indigo-300',
    workTitle: 'text-indigo-700',
    tableHead: 'bg-indigo-600 text-white',
    totalBg: 'bg-indigo-50',
    totalBorder: 'border-indigo-200',
    totalLabel: 'text-indigo-700',
    thank: 'text-indigo-700',
  },
};

const QuoteHeader = ({ form, today, logoUrl, theme }) => (
  <div className="px-8 pt-7 pb-4">
    <div className="flex items-start justify-between gap-6">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className={`inline-block w-10 h-1 rounded-full ${theme.bar}`} />
          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{form.company_name || 'Fiscal Support Services'}</span>
        </div>
        <h2 className={`text-3xl font-black ${theme.accent}`}>QUOTATION</h2>
        <p className="text-[11px] text-gray-400 mt-1">Quote prepared for client services</p>
      </div>
      <div className="text-right text-xs text-gray-500 leading-relaxed">
        {logoUrl && <img src={logoUrl} alt="Logo" className="h-8 max-w-[160px] object-contain ml-auto mb-2" />}
        <div className="font-semibold text-gray-700">{form.company_name || 'Fiscal Support Services'}</div>
        {form.company_address && <div>{form.company_address}</div>}
        {form.company_email && <div>{form.company_email}</div>}
        {form.company_phone && <div>{form.company_phone}</div>}
        <div className="text-gray-400 mt-1">{today}</div>
      </div>
    </div>
  </div>
);

const QuoteMetaTable = ({ form, today, theme }) => {
  const rows = [
    ['Quote No.', form.reference || 'QT-XXXX'],
    ['Date', today],
    ['Customer ID', form.client_email || form.client_name || '—'],
    ['Valid Until', form.valid_until || 'On request'],
  ];
  return (
    <div className="rounded-lg overflow-hidden border border-gray-200">
      <div className={`h-1 ${theme.bar}`} />
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[120px_1fr] border-b border-gray-100 last:border-b-0">
          <div className={`px-3 py-2 text-[10px] uppercase tracking-wider font-bold ${theme.metaLabel}`}>{label}</div>
          <div className="px-3 py-2 text-xs text-gray-700 bg-white">{value}</div>
        </div>
      ))}
    </div>
  );
};

const QuoteCustomerCard = ({ form, theme }) => (
  <div className={`rounded-lg px-4 py-3 ${theme.customerBg}`}>
    <p className="text-[10px] uppercase tracking-wider font-bold text-white/70 mb-1">Customer Name</p>
    <p className="text-sm font-semibold">{form.client_name || 'Client Name'}</p>
    <p className={`text-xs ${theme.customerSub} mt-1`}>
      {(form.client_address || 'Street address, City, State, Zip Code')}
    </p>
    <p className={`text-xs ${theme.customerSub}`}>
      {form.client_phone || '(+263) XXX XXX XXX'} · {form.client_email || 'email@fiscalsupportservices.com'}
    </p>
  </div>
);

const QuoteWorkDetails = ({ form, theme }) => (
  <div className={`rounded-lg border ${theme.workBorder} px-4 py-3`}>
    <p className={`text-[10px] uppercase tracking-wider font-bold ${theme.workTitle} mb-1`}>Work Details</p>
    <p className="text-xs text-gray-500 min-h-[58px]">
      {form.notes || 'Write your work details here'}
    </p>
  </div>
);

const QuoteItemsTable = ({ lines, form, theme }) => {
  const items = lines.filter((l) => l.description.trim());
  const padded = items.length === 0 ? Array.from({ length: 6 }, () => null) : items;
  return (
    <table className="w-full text-xs border border-gray-200">
      <thead>
        <tr className={`${theme.tableHead}`}>
          {['Item', 'Qty', 'Unit Price', 'Line Total'].map((h, i) => (
            <th key={h} className={`px-3 py-2 text-[10px] uppercase tracking-wider ${i > 0 ? 'text-right' : 'text-left'}`}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {padded.map((l, i) => {
          if (!l) {
            return (
              <tr key={`empty-${i}`} className="border-t border-gray-200">
                <td className="px-3 py-2 text-gray-300">—</td>
                <td className="px-3 py-2 text-right text-gray-300">—</td>
                <td className="px-3 py-2 text-right text-gray-300">—</td>
                <td className="px-3 py-2 text-right text-gray-300">—</td>
              </tr>
            );
          }
          const qty = parseFloat(l.quantity) || 0;
          const price = parseFloat(l.unit_price) || 0;
          const disc = parseFloat(l.discount) || 0;
          const lineTotal = qty * price * (1 - disc / 100);
          return (
            <tr key={l.id || i} className="border-t border-gray-200">
              <td className="px-3 py-2 text-gray-700">{l.description}</td>
              <td className="px-3 py-2 text-right text-gray-500">{qty}</td>
              <td className="px-3 py-2 text-right text-gray-500">{price.toFixed(2)}</td>
              <td className="px-3 py-2 text-right font-semibold text-gray-700">{form.currency} {lineTotal.toFixed(2)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

const QuoteTotals = ({ form, subtotal, vatAmount, total, theme }) => (
  <div className={`rounded-lg border ${theme.totalBorder} ${theme.totalBg} px-4 py-3 text-xs min-w-[200px]`}>
    <div className="flex justify-between text-gray-500">
      <span>Sub Total</span><span>{form.currency} {subtotal.toFixed(2)}</span>
    </div>
    <div className="flex justify-between text-gray-500 mt-1">
      <span>Tax</span><span>{form.currency} {vatAmount.toFixed(2)}</span>
    </div>
    <div className={`flex justify-between font-black mt-2 ${theme.totalLabel}`}>
      <span>Grand Total</span><span>{form.currency} {total.toFixed(2)}</span>
    </div>
  </div>
);

const QuoteFooter = ({ form, theme }) => (
  <div className="pt-4">
    {form.company_bank_details && (
      <div className="text-[10px] text-gray-500 mb-3 whitespace-pre-line">
        {form.company_bank_details}
      </div>
    )}
    {form.terms && (
      <p className="text-[10px] text-gray-400 mb-3">{form.terms}</p>
    )}
    <div className="flex items-end justify-between">
      <div className="text-xs text-gray-400">
        <div className="w-40 border-b border-gray-300 mb-1" />
        Authorized Signature
      </div>
      <div className={`text-sm font-semibold ${theme.thank}`}>Thank You!</div>
    </div>
  </div>
);

const TemplateStructured = ({ themeKey, form, lines, subtotal, vatAmount, total, today, logoUrl }) => {
  const theme = TEMPLATE_THEMES[themeKey] || TEMPLATE_THEMES.classic;
  return (
    <div className="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.10)] overflow-hidden">
      <QuoteHeader form={form} today={today} logoUrl={logoUrl} theme={theme} />
      <div className="px-8 pb-8 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <QuoteMetaTable form={form} today={today} theme={theme} />
          <QuoteCustomerCard form={form} theme={theme} />
        </div>
        <QuoteWorkDetails form={form} theme={theme} />
        <QuoteItemsTable lines={lines} form={form} theme={theme} />
        <div className="flex justify-end">
          <QuoteTotals form={form} subtotal={subtotal} vatAmount={vatAmount} total={total} theme={theme} />
        </div>
        <QuoteFooter form={form} theme={theme} />
      </div>
    </div>
  );
};

// ── Template 1: Classic ───────────────────────────────────────────────────────
const TemplateClassic = (props) => (
  <TemplateStructured themeKey="classic" {...props} />
);

// ── Template 2: Minimal ───────────────────────────────────────────────────────
const TemplateMinimal = (props) => (
  <TemplateStructured themeKey="minimal" {...props} />
);

// ── Template 3: Bold ──────────────────────────────────────────────────────────
const TemplateBold = (props) => (
  <TemplateStructured themeKey="bold" {...props} />
);

// ── Template 4: Modern ────────────────────────────────────────────────────────
const TemplateModern = (props) => (
  <TemplateStructured themeKey="modern" {...props} />
);

// ── Template 5: Corporate ─────────────────────────────────────────────────────
const TemplateCorporate = (props) => (
  <TemplateStructured themeKey="corporate" {...props} />
);

const TEMPLATE_COMPONENTS = {
  classic:   TemplateClassic,
  minimal:   TemplateMinimal,
  bold:      TemplateBold,
  modern:    TemplateModern,
  corporate: TemplateCorporate,
};

// ── Template thumbnail card ───────────────────────────────────────────────────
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

export const CreateQuotationPage = () => {
  const navigate = useNavigate();
  const logoInputRef = useRef(null);
  const [saving, setSaving]           = useState(false);
  const [sending, setSending]         = useState(false);
  const [template, setTemplate]       = useState(() => localStorage.getItem('fss_quote_template') || 'classic');
  const [logoUrl, setLogoUrl]         = useState(() => localStorage.getItem('fss_company_logo') || null);
  const [showTemplates, setShowTemplates] = useState(true);
  const [open, setOpen]               = useState({ company: true, client: true, details: true, lines: true, notes: false });
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [clientSelected, setClientSelected] = useState(false);
  const wrapperRef = useRef(null);
  const debounceRef = useRef(null);
  const lineIdRef = useRef(1);
  const nextLineId = () => `line-${lineIdRef.current++}`;
  const [form, setForm] = useState({
    company_name: localStorage.getItem('fss_company_name') || DEFAULT_COMPANY.name,
    company_email: localStorage.getItem('fss_company_email') || DEFAULT_COMPANY.email,
    company_phone: localStorage.getItem('fss_company_phone') || DEFAULT_COMPANY.phone,
    company_address: localStorage.getItem('fss_company_address') || DEFAULT_COMPANY.address,
    company_bank_details: localStorage.getItem('fss_company_bank_details') || DEFAULT_BANK_DETAILS,
    client_name: '', client_email: '', client_phone: '', client_address: '',
    reference: '', currency: 'USD', vat_rate: 15,
    notes: '', terms: 'Payment due within 30 days of invoice.', valid_until: '',
  });
  const [lines, setLines] = useState(() => [emptyLine(nextLineId())]);
  const [refLoading, setRefLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (form.reference) return;
    setRefLoading(true);
    quotationService.getAll({ page_size: 1, ordering: '-created_at' })
      .then((data) => {
        if (!active) return;
        const last = (data?.results || data || [])[0];
        const nextRef = buildNextReference(last?.reference);
        if (nextRef) {
          setForm((f) => (f.reference ? f : { ...f, reference: nextRef }));
        }
      })
      .catch(() => {
        // leave empty to fall back to backend auto-generation
      })
      .finally(() => {
        if (active) setRefLoading(false);
      });
    return () => { active = false; };
  }, []);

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

  useEffect(() => {
    try {
      localStorage.setItem('fss_company_name', form.company_name || '');
      localStorage.setItem('fss_company_email', form.company_email || '');
      localStorage.setItem('fss_company_phone', form.company_phone || '');
      localStorage.setItem('fss_company_address', form.company_address || '');
      localStorage.setItem('fss_company_bank_details', form.company_bank_details || '');
    } catch {
      // Ignore storage errors
    }
  }, [
    form.company_name,
    form.company_email,
    form.company_phone,
    form.company_address,
    form.company_bank_details,
  ]);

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
      } catch {
        setSuggestions([]);
        setShowSuggestions(false);
      } finally {
        setSuggestLoading(false);
      }
    }, 260);
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  const handleSelectClient = (contact) => {
    setForm((f) => ({
      ...f,
      client_name: contact.company_name || contact.full_name || f.client_name,
      client_email: contact.email || f.client_email,
      client_phone: contact.phone || f.client_phone,
      client_address: contact.address || f.client_address,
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

  const setField  = (k, v)          => setForm((f) => ({ ...f, [k]: v }));
  const setLine   = (id, field, v) => setLines((p) => p.map((l) => (l.id === id ? { ...l, [field]: v } : l)));
  const addLine   = ()             => setLines((p) => [...p, emptyLine(nextLineId())]);
  const removeLine = (id)          => setLines((p) => p.filter((l) => l.id !== id));
  const toggle    = (k)             => setOpen((o) => ({ ...o, [k]: !o[k] }));

  const handleClientNameChange = (value) => {
    setField('client_name', value);
    setClientSelected(false);
    searchClients(value);
  };

  const subtotal  = lines.reduce((s, l) => s + (parseFloat(l.quantity)||0)*(parseFloat(l.unit_price)||0)*(1-(parseFloat(l.discount)||0)/100), 0);
  const vatAmount = subtotal * (parseFloat(form.vat_rate) / 100);
  const total     = subtotal + vatAmount;
  const today     = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  const buildPayload = () => ({
    ...form,
    vat_rate: parseFloat(form.vat_rate),
    line_items: lines.filter((l) => l.description.trim()).map(({ description, quantity, unit_price, discount }) => ({
      description, quantity: parseFloat(quantity)||1, unit_price: parseFloat(unit_price)||0, discount: parseFloat(discount)||0,
    })),
    subtotal, vat_amount: vatAmount, total_amount: total,
  });

  const validate = () => {
    if (!form.company_name.trim())              { toast.error('Company name is required'); return false; }
    if (!form.client_name.trim())               { toast.error('Client name is required'); return false; }
    if (lines.every((l) => !l.description.trim())) { toast.error('Add at least one line item'); return false; }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const created = await quotationService.create(buildPayload());
      toast.success('Quotation created successfully');
      navigate(`/quotations/${created.id}`);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to create quotation');
    } finally { setSaving(false); }
  };

  const handleSaveAndPdf = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const created = await quotationService.create(buildPayload());
      toast.success('Quotation created — downloading PDF…');
      try {
        const resp = await quotationService.exportPdf(created.id);
        const blob = new Blob([resp.data], { type: 'application/pdf' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href = url; a.download = `quotation_${created.reference || created.id}.pdf`; a.click();
        URL.revokeObjectURL(url);
      } catch { toast('PDF download failed — opening quotation instead', { icon: '⚠️' }); }
      navigate(`/quotations/${created.id}`);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to create quotation');
    } finally { setSaving(false); }
  };

  const handleSaveAndSend = async () => {
    if (!validate()) return;
    if (!form.client_email.trim()) { toast.error('Client email is required to send the quotation'); return; }
    setSending(true);
    try {
      const created = await quotationService.create(buildPayload());
      toast.success('Quotation created — sending to client…');
      try {
        await quotationService.send(created.id, {});
        toast.success('Quotation sent to client email');
      } catch {
        toast.error('Quotation created but email failed');
      }
      navigate(`/quotations/${created.id}`);
    } catch (err) {
      const d = err?.response?.data;
      toast.error(d && typeof d === 'object' ? Object.values(d).flat().join(' | ') : 'Failed to create quotation');
    } finally { setSending(false); }
  };

  const ic  = "w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";
  const lc  = "block text-xs font-semibold text-gray-600 mb-1.5";
  const lic = "w-full bg-white border border-gray-200 rounded-lg px-2 py-2 text-sm hover:border-gray-300 focus:border-green-500 focus:ring-2 focus:ring-green-500/15 outline-none transition-all";

  const Section = ({ id, title, icon: Icon, children }) => (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <button type="button" onClick={() => toggle(id)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50/60 transition-colors">
        <div className="flex items-center gap-2">
          {Icon && <div className="w-5 h-5 rounded-md bg-green-50 flex items-center justify-center"><Icon size={11} className="text-green-600" /></div>}
          <span className="text-sm font-bold text-gray-800">{title}</span>
        </div>
        {open[id] ? <ChevronUp size={15} className="text-gray-400" /> : <ChevronDown size={15} className="text-gray-400" />}
      </button>
      {open[id] && <div className="px-5 pb-5 space-y-4 border-t border-gray-100">{children}</div>}
    </div>
  );

  const ActiveTemplate = TEMPLATE_COMPONENTS[template] || TemplateClassic;
  const activeTemplateMeta = TEMPLATES.find((t) => t.id === template);

  return (
    <div className="animate-fade-in -mx-6 -mt-6">

      {/* ── Top toolbar ── */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 shadow-[0_1px_4px_rgba(0,0,0,0.04)] px-6 py-3 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/quotations')}
            className="p-2 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-all">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-base font-bold text-gray-900">New Quotation</h1>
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
          <span className="hidden sm:flex items-center gap-1.5 text-xs text-gray-400 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100">
            <Eye size={12} /> Live Preview
          </span>
          <button type="button" onClick={handleSaveAndPdf} disabled={saving || sending}
            className="flex items-center gap-2 px-4 py-2 border border-green-200 text-green-700 bg-green-50 hover:bg-green-100 font-semibold rounded-xl text-sm transition-all disabled:opacity-50">
            <Download size={13} /> {(saving || sending) ? 'Working…' : 'Save & PDF'}
          </button>
          <button type="button" onClick={handleSaveAndSend} disabled={saving || sending}
            className="flex items-center gap-2 px-4 py-2 border border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-semibold rounded-xl text-sm transition-all disabled:opacity-50">
            <Check size={13} /> {(saving || sending) ? 'Sending…' : 'Save & Send'}
          </button>
          <button type="button" onClick={handleSave} disabled={saving || sending}
            className="flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-sm transition-all shadow-sm disabled:opacity-50">
            <Save size={13} /> {(saving || sending) ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={() => navigate('/quotations')}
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

            <Section id="company" title="Company Information" icon={Building2}>
              <div className="grid grid-cols-2 gap-3 pt-3">
                <div className="col-span-2">
                  <label className={lc}>Company Name <span className="text-red-400">*</span></label>
                  <input value={form.company_name} onChange={(e) => setField('company_name', e.target.value)}
                    placeholder="Fiscal Support Services" className={ic} />
                </div>
                <div>
                  <label className={lc}>Company Email</label>
                  <input type="email" value={form.company_email} onChange={(e) => setField('company_email', e.target.value)}
                    placeholder="support@fiscalsupportservices.com" className={ic} />
                </div>
                <div>
                  <label className={lc}>Company Phone</label>
                  <input value={form.company_phone} onChange={(e) => setField('company_phone', e.target.value)}
                    placeholder="+263 XXX XXX XXX" className={ic} />
                </div>
                <div className="col-span-2">
                  <label className={lc}>Company Address</label>
                  <textarea value={form.company_address} onChange={(e) => setField('company_address', e.target.value)}
                    rows={2} placeholder="123 Street, City…" className={`${ic} resize-none`} />
                </div>
                <div className="col-span-2">
                  <label className={lc}>Banking Details</label>
                  <textarea value={form.company_bank_details} onChange={(e) => setField('company_bank_details', e.target.value)}
                    rows={5} placeholder="Account Name, Bank, Branch, Account Number…" className={`${ic} resize-none`} />
                </div>
              </div>
            </Section>

            <Section id="client" title="Client Information" icon={User}>
              <div className="grid grid-cols-2 gap-3 pt-3">
                <div className="col-span-2" ref={wrapperRef}>
                  <label className={lc}>Client / Company Name <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      {suggestLoading
                        ? <Loader size={13} className="text-gray-400 animate-spin" />
                        : clientSelected
                          ? <CheckCircle size={13} className="text-green-500" />
                          : <Search size={13} className="text-gray-300" />}
                    </div>
                    <input
                      value={form.client_name}
                      onChange={(e) => handleClientNameChange(e.target.value)}
                      onKeyDown={handleNameKeyDown}
                      placeholder="ZIMRA, ABC Holdings…"
                      className={`${ic} pl-9`}
                    />
                    {showSuggestions && (
                      <div className="absolute z-20 mt-1 w-full bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden">
                        {suggestions.map((s, i) => (
                          <button
                            key={s.id || s.email || `${s.company_name}-${i}`}
                            type="button"
                            onClick={() => handleSelectClient(s)}
                            className={`w-full text-left px-3 py-2 text-sm transition-colors ${i === activeIndex ? 'bg-green-50' : 'hover:bg-gray-50'}`}
                          >
                            <div className="font-semibold text-gray-700">{s.company_name || s.full_name || s.email || 'Client'}</div>
                            <div className="text-xs text-gray-400">
                              {s.email || 'No email'} {s.phone ? `· ${s.phone}` : ''}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className={lc}>Email</label>
                  <input type="text" value={form.client_email} onChange={(e) => setField('client_email', e.target.value)}
                    placeholder="client@company.com, finance@company.com" className={ic} />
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
                  <input
                    value={form.reference}
                    readOnly
                    placeholder={refLoading ? 'Generating reference…' : `QT-${new Date().getFullYear()}-001`}
                    className={`${ic} bg-gray-50 text-gray-600`}
                  />
                  <p className="mt-1 text-[10px] text-gray-400">Auto-generated from the last quotation</p>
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
                    <div key={l.id} className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Item {idx + 1}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-green-700">{form.currency} {amt.toFixed(2)}</span>
                          <button type="button" onClick={() => removeLine(l.id)} disabled={lines.length === 1}
                            className="p-1 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 disabled:opacity-30 transition-all">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      <input value={l.description} onChange={(e) => setLine(l.id, 'description', e.target.value)}
                        placeholder="Service or product description…" className={lic} />
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Qty</label>
                          <input type="number" min="0" step="0.01" value={l.quantity}
                            onChange={(e) => setLine(l.id, 'quantity', e.target.value)} className={`${lic} text-right`} />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Unit Price</label>
                          <input type="number" min="0" step="0.01" value={l.unit_price}
                            onChange={(e) => setLine(l.id, 'unit_price', e.target.value)}
                            placeholder="0.00" className={`${lic} text-right`} />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-1">Disc %</label>
                          <input type="number" min="0" max="100" step="0.1" value={l.discount}
                            onChange={(e) => setLine(l.id, 'discount', e.target.value)} className={`${lic} text-right`} />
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

        {/* RIGHT: Live document preview (sticky) */}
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
