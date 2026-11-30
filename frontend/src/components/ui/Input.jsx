import React from 'react';

const Input = React.forwardRef(({
  label,
  id,
  error,
  helperText,
  prefix,
  suffix,
  className = '',
  inputClassName = '',
  ...props
}, ref) => {
  const inputId = id || props.name;

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={inputId} className="block text-[11px] font-bold text-slate-600 uppercase tracking-[0.05em] mb-1.5">
          {label}
        </label>
      )}
      <div className="relative rounded-xl">
        {prefix && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 text-sm">
            {prefix}
          </div>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`block w-full h-10 ${prefix ? 'pl-9' : 'px-3.5'} ${suffix ? 'pr-10' : 'px-3.5'} py-2 text-sm text-slate-900 bg-white border rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 placeholder:text-slate-400 focus:outline-none focus:ring-4 ${
            error
              ? 'border-rose-300 bg-rose-50/20 text-rose-900 focus:ring-rose-500/15 focus:border-rose-500'
              : 'border-slate-200/90 hover:border-slate-300 focus:ring-indigo-500/12 focus:border-indigo-500'
          } disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed ${inputClassName}`}
          {...props}
        />
        {suffix && (
          <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400 text-xs font-medium">
            {suffix}
          </div>
        )}
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-rose-600 font-medium" id={`${inputId}-error`}>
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

Input.displayName = 'Input';

export default Input;
