import React from 'react';

export const Card = ({
  children,
  title,
  subtitle,
  action,
  headerClassName = '',
  className = '',
  padding,
  hoverable = false,
  ...props
}) => {
  const paddings = {
    none: '',
    sm: 'p-4',
    default: 'p-6',
    lg: 'p-8',
  };

  const hasCustomPaddingClass = /(^|\s)p-\d|(^|\s)px-\d|(^|\s)py-\d|(^|\s)sm:p-\d/.test(className);
  const resolvedPadding = padding !== undefined
    ? (paddings[padding] ?? '')
    : (hasCustomPaddingClass ? '' : paddings.default);

  const hasHeader = Boolean(title || subtitle || action);

  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] transition-all duration-200 ${
        hoverable ? 'hover:border-slate-300/90 hover:shadow-[0_2px_4px_rgba(15,23,42,0.05),0_12px_24px_-4px_rgba(15,23,42,0.07)]' : ''
      } ${className}`}
      {...props}
    >
      {hasHeader && (
        <div className={`px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4 ${headerClassName}`}>
          <div>
            {title && <h3 className="text-base font-bold text-slate-900 tracking-tight">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={resolvedPadding}>
        {children}
      </div>
    </div>
  );
};

export default Card;
