import React from 'react';

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  leftIcon = null,
  rightIcon = null,
  type = 'button',
  ...props
}) => {
  const baseStyle =
    'inline-flex items-center justify-center text-center font-semibold rounded-xl transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.985] select-none cursor-pointer';

  const variants = {
    primary:
      'bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-[0_1px_2px_rgba(79,70,229,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] hover:from-indigo-500 hover:to-indigo-700 hover:shadow-[0_4px_12px_rgba(79,70,229,0.28)] focus-visible:ring-indigo-500 border border-indigo-700/80',
    secondary:
      'bg-white text-slate-700 border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300 focus-visible:ring-indigo-500',
    danger:
      'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-[0_1px_2px_rgba(225,29,72,0.3),inset_0_1px_0_rgba(255,255,255,0.2)] hover:from-rose-500 hover:to-rose-700 focus-visible:ring-rose-500 border border-rose-700/80',
    success:
      'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[0_1px_2px_rgba(5,150,105,0.3),inset_0_1px_0_rgba(255,255,255,0.2)] hover:from-emerald-500 hover:to-emerald-700 focus-visible:ring-emerald-500 border border-emerald-700/80',
    dark:
      'bg-gradient-to-b from-slate-800 to-slate-900 text-white shadow-[0_1px_2px_rgba(15,23,42,0.3),inset_0_1px_0_rgba(255,255,255,0.12)] hover:from-slate-800 hover:to-slate-950 focus-visible:ring-slate-700 border border-slate-950',
    outline:
      'bg-transparent text-indigo-600 border border-indigo-200 hover:bg-indigo-50/70 hover:border-indigo-300 focus-visible:ring-indigo-500',
    ghost:
      'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 focus-visible:ring-indigo-500 border border-transparent',
  };

  const sizes = {
    xs: 'px-2.5 py-1 text-xs gap-1.5 rounded-lg',
    sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-lg',
    md: 'px-4 py-2.5 text-sm gap-2',
    lg: 'px-5 py-3 text-sm gap-2.5',
  };

  return (
    <button
      type={type}
      className={`${baseStyle} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg
          className="animate-spin -ml-0.5 h-4 w-4 text-current"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : (
        leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
    </button>
  );
};

export default Button;
