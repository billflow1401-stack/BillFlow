import React from 'react';

const Select = React.forwardRef(({
  label,
  id,
  error,
  helperText,
  children,
  className = '',
  selectClassName = '',
  ...props
}, ref) => {
  const selectId = id || props.name;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={selectId} className="block text-[11px] font-bold text-slate-600 uppercase tracking-[0.05em] mb-1.5">
          {label}
        </label>
      )}
      <div className="relative rounded-xl">
        <select
          ref={ref}
          id={selectId}
          className={`block w-full h-10 pl-3.5 pr-9 py-2 text-sm text-slate-900 bg-white border rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 appearance-none cursor-pointer focus:outline-none focus:ring-4 ${
            error
              ? 'border-rose-300 bg-rose-50/20 text-rose-900 focus:ring-rose-500/15 focus:border-rose-500'
              : 'border-slate-200/90 hover:border-slate-300 focus:ring-indigo-500/12 focus:border-indigo-500'
          } disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed ${selectClassName}`}
          {...props}
        >
          {children}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-rose-600 font-medium" id={`${selectId}-error`}>
          {error}
        </p>
      )}
      {helperText && !error && (
        <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">
          {helperText}
        </p>
      )}
    </div>
  );
});

Select.displayName = 'Select';

export default Select;
