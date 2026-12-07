import React from 'react';

export const Table = ({ children, className = '', containerClassName = '' }) => {
  return (
    <div className={`w-full overflow-x-auto rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] ${containerClassName}`}>
      <table className={`min-w-full divide-y divide-slate-200/70 text-left text-sm ${className}`}>
        {children}
      </table>
    </div>
  );
};

export const Thead = ({ children, className = '' }) => (
  <thead className={`bg-slate-50/90 border-b border-slate-200/80 ${className}`}>{children}</thead>
);

export const Tbody = ({ children, className = '' }) => (
  <tbody className={`divide-y divide-slate-100/90 bg-white ${className}`}>{children}</tbody>
);

export const Tr = ({ children, className = '', hover = true, onClick }) => (
  <tr
    onClick={onClick}
    className={`${hover ? 'hover:bg-slate-50/80 transition-colors duration-100' : ''} ${onClick ? 'cursor-pointer' : ''} ${className}`}
  >
    {children}
  </tr>
);

export const Th = ({ children, className = '', align = 'left' }) => {
  const aligns = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  };

  return (
    <th
      scope="col"
      className={`px-3 sm:px-4 py-2.5 sm:py-3 text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 select-none whitespace-nowrap ${aligns[align] || aligns.left} ${className}`}
    >
      {children}
    </th>
  );
};

export const Td = ({ children, className = '', align = 'left', colSpan }) => {
  const aligns = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  };

  return (
    <td
      colSpan={colSpan}
      className={`px-3 sm:px-4 py-3 sm:py-3.5 text-sm text-slate-700 align-middle ${aligns[align] || aligns.left} ${className}`}
    >
      {children}
    </td>
  );
};

export const TableEmpty = ({ colSpan, message = 'No records found.', action = null, icon = null }) => (
  <Tr hover={false}>
    <Td colSpan={colSpan} className="text-center py-14">
      <div className="flex flex-col items-center justify-center gap-2.5">
        {icon ? (
          <div className="text-slate-300 mb-1">{icon}</div>
        ) : (
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200/70 flex items-center justify-center text-slate-400 mb-1">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
            </svg>
          </div>
        )}
        <p className="text-sm font-semibold text-slate-600">{message}</p>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </Td>
  </Tr>
);
