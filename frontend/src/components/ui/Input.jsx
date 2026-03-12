import { cn } from '../../utils/cn';

const labelCls = 'block text-xs font-semibold text-gray-600 mb-1.5 tracking-wide';
const errorCls = 'mt-1.5 text-xs text-red-600 flex items-center gap-1';
const baseCls = [
  'w-full bg-white/80 backdrop-blur-sm text-gray-900 text-sm placeholder-gray-400',
  'border border-gray-200/80 rounded-xl transition-all duration-200',
  'shadow-[0_1px_4px_rgba(0,0,0,0.04)]',
  'hover:border-gray-300 hover:shadow-[0_2px_8px_rgba(0,0,0,0.06)]',
  'focus:outline-none focus:border-green-400 focus:ring-2 focus:ring-green-400/20 focus:bg-white focus:shadow-[0_2px_12px_rgba(22,163,74,0.12)]',
].join(' ');

export const Input = ({ label, error, className, icon, iconRight, hint, ...props }) => (
  <div className="w-full">
    {label && <label className={labelCls}>{label}</label>}
    <div className="relative">
      {icon && (
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">{icon}</div>
      )}
      <input
        className={cn(
          baseCls, 'px-4 py-2.5',
          icon && 'pl-10',
          iconRight && 'pr-10',
          error && 'border-red-400 focus:border-red-400 focus:ring-red-400/20',
          className,
        )}
        {...props}
      />
      {iconRight && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">{iconRight}</div>
      )}
    </div>
    {error  && <p className={errorCls}><span className="w-3 h-3 rounded-full bg-red-500 flex-shrink-0" />{error}</p>}
    {!error && hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>
);

export const TextArea = ({ label, error, className, hint, ...props }) => (
  <div className="w-full">
    {label && <label className={labelCls}>{label}</label>}
    <textarea
      className={cn(
        baseCls, 'px-4 py-3 resize-none',
        error && 'border-red-400 focus:border-red-400 focus:ring-red-400/20',
        className,
      )}
      {...props}
    />
    {error  && <p className={errorCls}><span className="w-3 h-3 rounded-full bg-red-500 flex-shrink-0" />{error}</p>}
    {!error && hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>
);

export const Select = ({ label, error, className, children, hint, ...props }) => (
  <div className="w-full">
    {label && <label className={labelCls}>{label}</label>}
    <select
      className={cn(
        baseCls, 'px-4 py-2.5 appearance-none cursor-pointer',
        'bg-[url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%236b7280\' stroke-width=\'2\'%3E%3Cpolyline points=\'6 9 12 15 18 9\'/%3E%3C/svg%3E")] bg-no-repeat bg-[right_0.75rem_center]',
        error && 'border-red-400 focus:border-red-400 focus:ring-red-400/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
    {error  && <p className={errorCls}><span className="w-3 h-3 rounded-full bg-red-500 flex-shrink-0" />{error}</p>}
    {!error && hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>
);
