import React from 'react';
import { formatCurrency } from '../../utils/formatters';
import { getAccentConfig } from './invoiceTemplates';

const InvoiceItemsTable = ({ items, template = 'executive_minimal', accentColor = 'indigo' }) => {
  if (!items || items.length === 0) return null;

  const isClassic = template === 'classic_enterprise';
  const accent = getAccentConfig(accentColor);

  return (
    <div className={isClassic ? 'mb-4 print:mb-3' : 'mb-6 print:mb-3'}>
      <div className={isClassic
        ? 'overflow-x-auto border border-slate-400 print:overflow-visible'
        : 'overflow-x-auto rounded-xl border border-slate-200/90 print:overflow-visible print:rounded-none print:border print:border-slate-300'
      }>
        <table className={`min-w-full print:min-w-0 print:w-full print:table-fixed text-left text-xs ${
          isClassic ? 'border-collapse' : 'divide-y divide-slate-200 print:divide-slate-300'
        }`}>
          <colgroup className="hidden print:table-column-group">
            <col className="w-[4%]" />
            <col className="w-[28%]" />
            <col className="w-[9%]" />
            <col className="w-[7%]" />
            <col className="w-[9%]" />
            <col className="w-[7%]" />
            <col className="w-[10%]" />
            <col className="w-[7%]" />
            <col className="w-[9%]" />
            <col className="w-[10%]" />
          </colgroup>
          <thead className={isClassic ? accent.classicHeadBg : `${accent.tableHeadBg} print:bg-slate-100`}>
            <tr className={isClassic ? 'divide-x divide-slate-300 border-b border-slate-400' : ''}>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-center text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Sr.</th>
              <th scope="col" className="px-3 py-2.5 print:px-1.5 print:py-1.5 text-left text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Item Details</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-center text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">HSN/SAC</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-right text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Qty</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-right text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Rate</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-right text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Disc.</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-right text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Taxable</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-center text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">GST%</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-right text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">GST Amt</th>
              <th scope="col" className="px-3 py-2.5 print:px-1 print:py-1.5 text-right text-[10px] print:text-[8.5px] font-bold text-slate-700 uppercase tracking-wider">Total</th>
            </tr>
          </thead>
          <tbody className={isClassic ? 'bg-white divide-y divide-slate-300' : 'bg-white divide-y divide-slate-200/70 print:divide-slate-300'}>
            {items.map((item, index) => {
              const isDeduction = Number(item.unitPrice || 0) < 0 || Number(item.lineTotal || 0) < 0;
              return (
              <tr
                key={index}
                className={`${isClassic ? 'bg-white divide-x divide-slate-300' : (index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50')}`}
              >
                <td className="px-3 py-2 print:px-1 print:py-1 text-center font-mono text-slate-500 print:text-[9.5px]">
                  {index + 1}
                </td>
                <td className="px-3 py-2 print:px-1.5 print:py-1 text-slate-900 break-words print:text-[9.5px]">
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900 leading-tight">
                    <span>{item.name}</span>
                    {isDeduction && (
                      <span className="inline-block text-[9.5px] print:text-[8px] font-bold uppercase tracking-wide text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200/80">
                        Deduction
                      </span>
                    )}
                  </div>
                  {item.description && <div className="text-slate-500 text-[11px] print:text-[8.5px] mt-0.5 leading-tight">{item.description}</div>}
                </td>
                <td className="px-3 py-2 print:px-1 print:py-1 text-center font-mono text-slate-600 print:text-[9.5px]">
                  {item.hsnSac || '-'}
                </td>
                <td className="px-3 py-2 print:px-1 print:py-1 text-right font-mono text-slate-900 print:text-[9.5px] whitespace-nowrap">
                  {item.quantity} {item.unit || ''}
                </td>
                <td className={`px-3 py-2 print:px-1 print:py-1 text-right font-mono print:text-[9.5px] whitespace-nowrap ${Number(item.unitPrice || 0) < 0 ? 'text-rose-700 font-semibold' : 'text-slate-800'}`}>
                  {formatCurrency(item.unitPrice)}
                </td>
                <td className="px-3 py-2 print:px-1 print:py-1 text-right font-mono text-slate-600 print:text-[9.5px] whitespace-nowrap">
                  {item.discount > 0 ? formatCurrency(item.discount) : '-'}
                </td>
                <td className={`px-3 py-2 print:px-1 print:py-1 text-right font-mono font-medium print:text-[9.5px] whitespace-nowrap ${Number(item.taxableValue || 0) < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                  {formatCurrency(item.taxableValue)}
                </td>
                <td className="px-3 py-2 print:px-1 print:py-1 text-center font-mono text-slate-600 print:text-[9.5px] whitespace-nowrap">
                  {item.gstRate}%
                </td>
                <td className={`px-3 py-2 print:px-1 print:py-1 text-right font-mono print:text-[9.5px] whitespace-nowrap ${Number(item.taxAmount || 0) < 0 ? 'text-rose-700' : 'text-slate-800'}`}>
                  {formatCurrency(item.taxAmount)}
                </td>
                <td className={`px-3 py-2 print:px-1 print:py-1 text-right font-mono font-bold print:text-[9.5px] whitespace-nowrap ${isDeduction ? 'text-rose-700' : 'text-slate-900'}`}>
                  {formatCurrency(item.lineTotal)}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InvoiceItemsTable;
