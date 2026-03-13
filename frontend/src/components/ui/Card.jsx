import { cn } from '../../utils/cn';

/**
 * World-class glass-morphism card.
 * variant: 'default' | 'elevated' | 'green' | 'dark' | 'flat'
 * accent:  show a 3-px gradient top bar
 */
export const Card = ({
  children, className, hover = true,
  variant = 'default', accent = false,
  ...props
}) => {
  const base = 'relative rounded-2xl transition-all duration-300 overflow-hidden';

  const variants = {
    default:  'bg-white/80 backdrop-blur-xl border border-white/70 shadow-[0_4px_24px_rgba(0,0,0,0.07)]',
    elevated: 'bg-white/90 backdrop-blur-2xl border border-white/80 shadow-[0_8px_40px_rgba(0,0,0,0.10)]',
    green:    'bg-gradient-to-br from-green-50/90 to-emerald-50/80 backdrop-blur-xl border border-green-200/60 shadow-[0_4px_24px_rgba(22,163,74,0.12)]',
    dark:     'bg-gray-900/90 backdrop-blur-xl border border-white/10 shadow-[0_8px_40px_rgba(0,0,0,0.3)] text-white',
    flat:     'bg-white border border-gray-100 shadow-sm',
  };

  const hoverStyles = hover ? {
    default:  'hover:shadow-[0_8px_40px_rgba(0,0,0,0.12)] hover:border-green-200/50 hover:-translate-y-0.5',
    elevated: 'hover:shadow-[0_16px_56px_rgba(0,0,0,0.14)] hover:border-green-300/50 hover:-translate-y-1',
    green:    'hover:shadow-[0_8px_32px_rgba(22,163,74,0.2)] hover:border-green-300/80 hover:-translate-y-0.5',
    dark:     'hover:shadow-[0_16px_56px_rgba(0,0,0,0.4)] hover:border-white/20 hover:-translate-y-0.5',
    flat:     'hover:shadow-md hover:border-gray-200',
  } : {};

  return (
    <div
      className={cn(base, variants[variant], hover && hoverStyles[variant], className)}
      {...props}
    >
      {accent && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-green-500 via-emerald-400 to-teal-500 rounded-t-2xl" />
      )}
      {children}
    </div>
  );
};

export const CardHeader = ({ children, className, ...props }) => (
  <div className={cn('px-6 pt-6 pb-4 border-b border-gray-100/80', className)} {...props}>
    {children}
  </div>
);

export const CardBody = ({ children, className, ...props }) => (
  <div className={cn('p-6', className)} {...props}>
    {children}
  </div>
);

export const CardFooter = ({ children, className, ...props }) => (
  <div className={cn('px-6 py-4 border-t border-gray-100/80 bg-gray-50/60 rounded-b-2xl', className)} {...props}>
    {children}
  </div>
);

/** Compact stat/metric card with icon accent */
export const StatCard = ({
  title, value, sub, icon: Icon, iconBg, trend, trendLabel, badge, children, className,
}) => (
  <div className={cn(
    'card-shine group relative bg-white/80 backdrop-blur-xl rounded-2xl border border-white/70 p-5',
    'shadow-[0_4px_24px_rgba(0,0,0,0.07)] hover:shadow-[0_12px_48px_rgba(0,0,0,0.12)]',
    'hover:border-green-200/50 hover:-translate-y-1 transition-all duration-300 ease-out overflow-hidden',
    className,
  )}>
    {/* Subtle corner glow */}
    <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-30 blur-xl"
      style={{ background: iconBg || 'radial-gradient(circle, #16a34a, transparent)' }} />
    <div className="relative">
      <div className="flex items-start justify-between mb-3">
        {Icon && (
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm flex-shrink-0"
            style={{ background: iconBg || 'linear-gradient(135deg,#16a34a,#059669)' }}>
            <Icon size={18} className="text-white" />
          </div>
        )}
        {badge && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-100 leading-none">
            {badge}
          </span>
        )}
      </div>
      <p className="text-2xl font-black text-gray-900 tabular-nums leading-none mb-1">{value ?? '—'}</p>
      <p className="text-xs font-semibold text-gray-500 leading-tight">{title}</p>
      {sub && <p className="text-[11px] text-gray-400 mt-1">{sub}</p>}
      {trend !== undefined && (
        <div className={cn('flex items-center gap-1 mt-2 text-[11px] font-semibold',
          trend >= 0 ? 'text-green-600' : 'text-red-500')}>
          <span>{trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%</span>
          {trendLabel && <span className="text-gray-400 font-normal">{trendLabel}</span>}
        </div>
      )}
      {children}
    </div>
  </div>
);
