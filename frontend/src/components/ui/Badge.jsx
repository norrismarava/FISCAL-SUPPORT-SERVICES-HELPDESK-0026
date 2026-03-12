import { cn } from '../../utils/cn';

const VARIANTS = {
  primary:  'bg-gradient-to-r from-green-100/90 to-emerald-100/80 text-green-800 border border-green-200/70 shadow-[0_1px_4px_rgba(22,163,74,0.12)]',
  success:  'bg-gradient-to-r from-green-100/90 to-teal-100/80 text-green-800 border border-green-200/70 shadow-[0_1px_4px_rgba(22,163,74,0.12)]',
  warning:  'bg-gradient-to-r from-amber-100/90 to-yellow-100/80 text-amber-800 border border-amber-200/70 shadow-[0_1px_4px_rgba(245,158,11,0.12)]',
  error:    'bg-gradient-to-r from-red-100/90 to-rose-100/80 text-red-800 border border-red-200/70 shadow-[0_1px_4px_rgba(239,68,68,0.12)]',
  info:     'bg-gradient-to-r from-blue-100/90 to-sky-100/80 text-blue-800 border border-blue-200/70 shadow-[0_1px_4px_rgba(59,130,246,0.12)]',
  purple:   'bg-gradient-to-r from-violet-100/90 to-purple-100/80 text-violet-800 border border-violet-200/70 shadow-[0_1px_4px_rgba(139,92,246,0.12)]',
  orange:   'bg-gradient-to-r from-orange-100/90 to-amber-100/80 text-orange-800 border border-orange-200/70',
  gray:     'bg-gray-100/90 text-gray-600 border border-gray-200/70',
  dark:     'bg-gray-900/90 text-gray-100 border border-gray-700/70 backdrop-blur-sm',
};

const DOT_COLORS = {
  primary: 'bg-green-500', success: 'bg-green-500', warning: 'bg-amber-500',
  error: 'bg-red-500', info: 'bg-blue-500', purple: 'bg-violet-500',
  orange: 'bg-orange-500', gray: 'bg-gray-400', dark: 'bg-gray-300',
};

export const Badge = ({ children, variant = 'primary', dot = false, pulse = false, className, ...props }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide',
      VARIANTS[variant] ?? VARIANTS.primary,
      className,
    )}
    {...props}
  >
    {dot && (
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', DOT_COLORS[variant] ?? 'bg-gray-400', pulse && 'animate-pulse')} />
    )}
    {children}
  </span>
);
