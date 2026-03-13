import { cn } from '../../utils/cn';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
  loading,
  icon,
  iconRight,
  ...props
}) => {
  const base = [
    'group relative inline-flex items-center justify-center gap-2 font-semibold rounded-xl',
    'transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
    'active:scale-[0.97] overflow-hidden',
  ].join(' ');

  const variants = {
    primary: [
      'bg-gradient-to-br from-green-500 to-emerald-600 text-white',
      'shadow-[0_2px_12px_rgba(22,163,74,0.4)] border border-green-400/30',
      'group-hover:shadow-[0_4px_20px_rgba(22,163,74,0.55)] group-hover:-translate-y-px group-hover:from-green-500 group-hover:to-emerald-500',
      'hover:shadow-[0_4px_20px_rgba(22,163,74,0.55)] hover:-translate-y-px hover:from-green-500 hover:to-emerald-500',
      'active:translate-y-0 active:shadow-[0_1px_6px_rgba(22,163,74,0.3)]',
    ].join(' '),
    secondary: [
      'bg-white/90 backdrop-blur-sm text-green-700 border border-green-300/70',
      'shadow-[0_2px_8px_rgba(0,0,0,0.06)]',
      'hover:bg-green-50 hover:border-green-400 hover:shadow-[0_4px_16px_rgba(22,163,74,0.18)] hover:-translate-y-px',
      'active:translate-y-0',
    ].join(' '),
    ghost: [
      'bg-transparent text-gray-600 border border-transparent',
      'hover:bg-gray-100/80 hover:text-gray-900 hover:border-gray-200/60',
      'active:bg-gray-200/60',
    ].join(' '),
    danger: [
      'bg-gradient-to-br from-red-500 to-rose-600 text-white',
      'shadow-[0_2px_12px_rgba(220,38,38,0.35)] border border-red-400/30',
      'hover:shadow-[0_4px_20px_rgba(220,38,38,0.45)] hover:-translate-y-px',
      'active:translate-y-0',
    ].join(' '),
    success: [
      'bg-gradient-to-br from-green-500 to-teal-600 text-white',
      'shadow-[0_2px_12px_rgba(20,184,166,0.35)] border border-teal-400/30',
      'hover:shadow-[0_4px_20px_rgba(20,184,166,0.45)] hover:-translate-y-px',
    ].join(' '),
    outline: [
      'bg-transparent text-gray-700 border-2 border-gray-200',
      'hover:border-green-400 hover:text-green-700 hover:bg-green-50/60',
    ].join(' '),
  };

  const sizes = {
    xs:  'px-3 py-1.5 text-xs',
    sm:  'px-4 py-2 text-sm',
    md:  'px-5 py-2.5 text-sm',
    lg:  'px-6 py-3 text-base',
    xl:  'px-8 py-3.5 text-base',
  };

  return (
    <button
      className={cn(base, variants[variant] ?? variants.primary, sizes[size] ?? sizes.md, className)}
      disabled={disabled || loading}
      {...props}
    >
      {/* Shimmer overlay on hover (primary only) */}
      {variant === 'primary' && (
        <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-in-out bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
      )}
      {loading ? (
        <svg className="animate-spin h-4 w-4 flex-shrink-0" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : (
        icon && <span className="flex-shrink-0">{icon}</span>
      )}
      {children && <span>{children}</span>}
      {iconRight && !loading && <span className="flex-shrink-0">{iconRight}</span>}
    </button>
  );
};
