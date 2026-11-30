import React from 'react';

const Badge = ({
  children,
  status,
  variant,
  size = 'md',
  dot = false,
  pulse = false,
  className = '',
}) => {
  const badgeType = status || variant || 'default';

  const styles = {
    default: 'bg-slate-50 text-slate-700 ring-slate-200/90',
    neutral: 'bg-slate-100/80 text-slate-700 ring-slate-200/90',
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
    warning: 'bg-amber-50 text-amber-800 ring-amber-200/80',
    danger: 'bg-rose-50 text-rose-700 ring-rose-200/80',
    info: 'bg-sky-50 text-sky-700 ring-sky-200/80',
    purple: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
    cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-200/80',
  };

  const dotColors = {
    default: 'bg-slate-400',
    neutral: 'bg-slate-400',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
    info: 'bg-sky-500',
    purple: 'bg-indigo-500',
    cyan: 'bg-cyan-500',
  };

  const sizes = {
    xs: 'px-2 py-0.5 text-[10.5px]',
    sm: 'px-2.5 py-0.5 text-[11px]',
    md: 'px-2.5 py-1 text-xs',
  };

  const resolvedStyle = styles[badgeType] || styles.default;
  const resolvedDot = dotColors[badgeType] || dotColors.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full ring-1 ring-inset whitespace-nowrap ${resolvedStyle} ${sizes[size] || sizes.md} ${className}`}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${resolvedDot} ${pulse ? 'animate-pulse' : ''}`} />
      )}
      <span>{children}</span>
    </span>
  );
};

export default Badge;
