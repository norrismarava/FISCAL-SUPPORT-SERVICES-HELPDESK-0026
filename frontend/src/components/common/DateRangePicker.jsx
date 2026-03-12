import { useState, useRef, useEffect, useCallback } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X, Check } from 'lucide-react';

// ── Date helpers ───────────────────────────────────────────────────────────────
const startOf = {
  day:     (d) => { const n = new Date(d); n.setHours(0,0,0,0); return n; },
  month:   (d) => new Date(d.getFullYear(), d.getMonth(), 1),
  quarter: (d) => { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3, 1); },
  year:    (d) => new Date(d.getFullYear(), 0, 1),
};
const endOf = {
  day:     (d) => { const n = new Date(d); n.setHours(23,59,59,999); return n; },
  month:   (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0),
  quarter: (d) => { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3 + 3, 0); },
  year:    (d) => new Date(d.getFullYear(), 11, 31),
};
const subDays  = (d, n)  => { const r = new Date(d); r.setDate(r.getDate() - n); return r; };
const subMonths= (d, n)  => { const r = new Date(d); r.setMonth(r.getMonth() - n); return r; };
const subYears = (d, n)  => { const r = new Date(d); r.setFullYear(r.getFullYear() - n); return r; };
const isSameDay= (a, b)  => a && b && a.toDateString() === b.toDateString();
const isInRange= (d, s, e) => d && s && e && d >= s && d <= e;
const toISO    = (d)     => d ? d.toISOString().split('T')[0] : null;
const fmtShort = (d)     => d ? d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '';
const MONTHS   = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS     = ['Su','Mo','Tu','We','Th','Fr','Sa'];

// ── Presets ────────────────────────────────────────────────────────────────────
const buildPresets = () => {
  const now   = startOf.day(new Date());
  const yest  = subDays(now, 1);
  const prevM = subMonths(now, 1);
  const prevQ = (() => {
    const q = Math.floor(now.getMonth() / 3);
    const qStart = q === 0 ? new Date(now.getFullYear() - 1, 9, 1) : new Date(now.getFullYear(), (q - 1) * 3, 1);
    return { from: qStart, to: endOf.quarter(qStart) };
  })();
  return [
    { key: 'today',       label: 'Today',          apiPeriod: 'today',   from: now,                to: endOf.day(now)           },
    { key: 'yesterday',   label: 'Yesterday',       apiPeriod: 'today',   from: yest,               to: endOf.day(yest)          },
    { key: 'last7',       label: 'Last 7 Days',     apiPeriod: 'week',    from: subDays(now, 6),    to: endOf.day(now)           },
    { key: 'last14',      label: 'Last 14 Days',    apiPeriod: 'week',    from: subDays(now, 13),   to: endOf.day(now)           },
    { key: 'last30',      label: 'Last 30 Days',    apiPeriod: 'month',   from: subDays(now, 29),   to: endOf.day(now)           },
    { key: 'thisMonth',   label: 'This Month',      apiPeriod: 'month',   from: startOf.month(now), to: endOf.day(now)           },
    { key: 'lastMonth',   label: 'Last Month',      apiPeriod: 'month',   from: startOf.month(prevM), to: endOf.month(prevM)    },
    { key: 'thisQuarter', label: 'This Quarter',    apiPeriod: 'quarter', from: startOf.quarter(now), to: endOf.day(now)        },
    { key: 'lastQuarter', label: 'Last Quarter',    apiPeriod: 'quarter', from: prevQ.from,         to: prevQ.to                },
    { key: 'thisYear',    label: 'This Year',       apiPeriod: 'year',    from: startOf.year(now),  to: endOf.day(now)          },
    { key: 'lastYear',    label: 'Last Year',       apiPeriod: 'year',    from: startOf.year(subYears(now,1)), to: endOf.year(subYears(now,1)) },
    { key: 'custom',      label: 'Custom Range',    apiPeriod: 'year',    from: null,               to: null                    },
  ];
};

// ── Calendar grid for one month ────────────────────────────────────────────────
const CalGrid = ({ viewYear, viewMonth, selStart, selEnd, hoverDate, onDayClick, onDayHover }) => {
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(viewYear, viewMonth, d));

  const rangeEnd = selEnd || hoverDate;

  return (
    <div className="grid grid-cols-7 gap-px text-center select-none">
      {DAYS.map((d) => (
        <div key={d} className="text-[9px] font-black text-gray-400 uppercase py-1">{d}</div>
      ))}
      {cells.map((day, i) => {
        if (!day) return <div key={`e${i}`} />;
        const isStart   = isSameDay(day, selStart);
        const isEnd     = isSameDay(day, rangeEnd);
        const inRange   = selStart && rangeEnd && isInRange(day,
          selStart < rangeEnd ? selStart : rangeEnd,
          selStart < rangeEnd ? rangeEnd : selStart
        );
        const isToday   = isSameDay(day, startOf.day(new Date()));
        return (
          <button key={day.getTime()}
            onClick={() => onDayClick(day)}
            onMouseEnter={() => onDayHover(day)}
            className={[
              'relative text-xs py-1.5 rounded-lg transition-all font-medium leading-none',
              isStart || isEnd ? 'bg-green-600 text-white font-black z-10' : '',
              !isStart && !isEnd && inRange ? 'bg-green-100 text-green-800 rounded-none' : '',
              !isStart && !isEnd && !inRange ? 'hover:bg-gray-100 text-gray-700' : '',
              isToday && !isStart && !isEnd ? 'ring-1 ring-green-400 text-green-700 font-bold' : '',
            ].filter(Boolean).join(' ')}>
            {day.getDate()}
          </button>
        );
      })}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════════
// DateRangePicker
// Props:
//   value   : { from: Date|null, to: Date|null, label: string, preset: string, apiPeriod: string }
//   onChange: (range) => void
//   align   : 'left' | 'right'   (dropdown alignment, default 'left')
// ═══════════════════════════════════════════════════════════════════════════════
export const DateRangePicker = ({ value, onChange, align = 'left', className = '' }) => {
  const PRESETS = buildPresets();
  const defaultPreset = PRESETS.find((p) => p.key === 'last30');

  const [open,       setOpen]       = useState(false);
  const [activeKey,  setActiveKey]  = useState(value?.preset || 'last30');
  const [tempFrom,   setTempFrom]   = useState(value?.from   || defaultPreset.from);
  const [tempTo,     setTempTo]     = useState(value?.to     || defaultPreset.to);
  const [picking,    setPicking]    = useState(null);    // null | 'start' | 'end' (custom mode)
  const [hover,      setHover]      = useState(null);
  const [viewYear,   setViewYear]   = useState(new Date().getFullYear());
  const [viewMonth,  setViewMonth]  = useState(new Date().getMonth());
  const ref = useRef(null);

  // Close on outside click
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const selectPreset = (p) => {
    setActiveKey(p.key);
    if (p.key !== 'custom') {
      setTempFrom(p.from);
      setTempTo(p.to);
      setPicking(null);
    } else {
      setTempFrom(null);
      setTempTo(null);
      setPicking('start');
    }
  };

  const handleDayClick = useCallback((day) => {
    if (activeKey !== 'custom') {
      setActiveKey('custom');
      setTempFrom(day);
      setTempTo(null);
      setPicking('end');
      return;
    }
    if (picking === 'start' || picking === null) {
      setTempFrom(day);
      setTempTo(null);
      setPicking('end');
    } else {
      if (day < tempFrom) { setTempTo(tempFrom); setTempFrom(day); }
      else                { setTempTo(day); }
      setPicking(null);
    }
  }, [activeKey, picking, tempFrom]);

  const apply = () => {
    if (!tempFrom || !tempTo) return;
    const preset = PRESETS.find((p) => p.key === activeKey);
    onChange({
      from:      tempFrom,
      to:        tempTo,
      preset:    activeKey,
      label:     activeKey !== 'custom' ? preset?.label : `${fmtShort(tempFrom)} – ${fmtShort(tempTo)}`,
      apiPeriod: preset?.apiPeriod || 'year',
      fromISO:   toISO(tempFrom),
      toISO:     toISO(tempTo),
    });
    setOpen(false);
  };

  // Display label for the trigger button
  const displayLabel = value?.label || defaultPreset.label;

  return (
    <div ref={ref} className={`relative ${className}`}>
      {/* Trigger button */}
      <button onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:border-green-400 hover:text-green-700 transition-all shadow-sm whitespace-nowrap">
        <Calendar size={14} className="text-green-600 flex-shrink-0" />
        <span>{displayLabel}</span>
        {value?.from && value?.to && value?.preset !== 'custom' ? null : value?.from ? (
          <span className="text-gray-400 font-normal text-xs hidden sm:inline">
            {fmtShort(value.from)} – {fmtShort(value.to)}
          </span>
        ) : null}
        <ChevronRight size={12} className={`text-gray-400 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className={`absolute z-50 mt-2 bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden flex ${align === 'right' ? 'right-0' : 'left-0'}`}
          style={{ minWidth: 520 }}>

          {/* Preset sidebar */}
          <div className="w-40 flex-shrink-0 bg-gray-50 border-r border-gray-100 py-2 px-1.5">
            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest px-2 py-1.5">Quick Select</p>
            {PRESETS.map((p) => (
              <button key={p.key} onClick={() => selectPreset(p)}
                className={`w-full text-left text-xs font-semibold px-3 py-2 rounded-xl transition-all flex items-center justify-between gap-1 ${
                  activeKey === p.key ? 'bg-green-600 text-white' : 'text-gray-600 hover:bg-white hover:text-green-700'
                }`}>
                {p.label}
                {activeKey === p.key && <Check size={10} />}
              </button>
            ))}
          </div>

          {/* Calendar side */}
          <div className="flex-1 p-4 space-y-3">
            {/* Month nav */}
            <div className="flex items-center justify-between">
              <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                <ChevronLeft size={14} />
              </button>
              <span className="text-sm font-black text-gray-800">{MONTHS[viewMonth]} {viewYear}</span>
              <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                <ChevronRight size={14} />
              </button>
            </div>

            {/* Calendar grid */}
            <CalGrid
              viewYear={viewYear}
              viewMonth={viewMonth}
              selStart={tempFrom}
              selEnd={tempTo}
              hoverDate={hover}
              onDayClick={handleDayClick}
              onDayHover={(d) => setHover(picking === 'end' || activeKey !== 'custom' ? d : null)}
            />

            {/* Selected range display */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className={`rounded-xl px-3 py-2 border text-xs ${picking === 'start' ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-wider mb-0.5">From</p>
                <p className="font-bold text-gray-800">{tempFrom ? fmtShort(tempFrom) : '—'}</p>
              </div>
              <div className={`rounded-xl px-3 py-2 border text-xs ${picking === 'end' ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
                <p className="text-[9px] font-black text-gray-400 uppercase tracking-wider mb-0.5">To</p>
                <p className="font-bold text-gray-800">{tempTo ? fmtShort(tempTo) : '—'}</p>
              </div>
            </div>

            {/* Hint for custom picking */}
            {picking === 'start' && (
              <p className="text-[10px] text-green-600 font-bold text-center">Click to set start date</p>
            )}
            {picking === 'end' && (
              <p className="text-[10px] text-green-600 font-bold text-center">Click to set end date</p>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-1 border-t border-gray-100">
              <button onClick={() => setOpen(false)}
                className="text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors flex items-center gap-1">
                <X size={11} /> Cancel
              </button>
              <button onClick={apply} disabled={!tempFrom || !tempTo}
                className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed">
                <Check size={12} /> Apply Range
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
