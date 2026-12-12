import React from 'react';
import { formatCurrency, numberToIndianWords } from '../../utils/formatters';
import { getAccentConfig } from './invoiceTemplates';

const InvoiceTotals = ({
  summary,
  paymentStatus,
  showPaymentBreakdown = true,
  template = 'executive_minimal',
  accentColor = 'indigo',
}) => {
  if (!summary) return null;

  const isClassic = template === 'classic_enterprise';
  const accent = getAccentConfig(accentColor);
  const words = numberToIndianWords(summary.grandTotal);
  const hasSettlement = paymentStatus && Number(paymentStatus.settlementDiscount) > 0;
  const hasPayment = paymentStatus && (Number(paymentStatus.paidAmount) > 0 || hasSettlement);

  if (isClassic) {
    return (
      <div className="mb-4 print:mb-3 border border-slate-300 grid grid-cols-1 md:grid-cols-12 print:grid-cols-12 divide-y md:divide-y-0 md:divide-x print:divide-y-0 print:divide-x divide-slate-300 print:break-inside-avoid print:page-break-inside-avoid">
        {/* Left: Words + Tax Breakup */}
        <div className="md:col-span-7 print:col-span-7 divide-y divide-slate-300">
          {words && (
            <div className="p-3 print:p-2">
              <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                Total Invoice Amount (In Words)
              </p>
              <p className="text-xs print:text-[10px] font-bold text-slate-900 leading-snug">{words}</p>
              {showPaymentBreakdown && hasSettlement && (
                <p className="mt-1 text-[10.5px] text-amber-800 font-semibold">
                  Agreed Settlement: {formatCurrency(paymentStatus.paidAmount || 0)} (Full &amp; Final)
                </p>
              )}
            </div>
          )}

          {Number(summary.taxTotal) !== 0 && (
            <div className="p-3 print:p-2">
              <h4 className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Statutory GST Breakup
              </h4>
              <div className="space-y-1 text-xs print:text-[9.5px] text-slate-700">
                {Number(summary.cgstTotal) !== 0 && (
                  <div className="flex justify-between">
                    <span>Central Tax (CGST):</span>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(summary.cgstTotal)}</span>
                  </div>
                )}
                {Number(summary.sgstTotal) !== 0 && (
                  <div className="flex justify-between">
                    <span>State Tax (SGST):</span>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(summary.sgstTotal)}</span>
                  </div>
                )}
                {Number(summary.igstTotal) !== 0 && (
                  <div className="flex justify-between">
                    <span>Integrated Tax (IGST):</span>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(summary.igstTotal)}</span>
                  </div>
                )}
                <div className="pt-1 border-t border-slate-200 flex justify-between font-bold text-slate-950">
                  <span>Total Tax Liability:</span>
                  <span className="font-mono">{formatCurrency(summary.taxTotal)}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Classic Tabulated Totals */}
        <div className="md:col-span-5 print:col-span-5 divide-y divide-slate-300 text-xs print:text-[10px]">
          <div className="px-3.5 py-2 flex justify-between text-slate-700">
            <span className="font-medium">Subtotal</span>
            <span className="font-mono font-bold text-slate-900">{formatCurrency(summary.subTotal)}</span>
          </div>
          {summary.discountTotal > 0 && (
            <div className="px-3.5 py-2 flex justify-between text-rose-700">
              <span className="font-medium">Discount</span>
              <span className="font-mono font-bold">-{formatCurrency(summary.discountTotal)}</span>
            </div>
          )}
          <div className="px-3.5 py-2 flex justify-between text-slate-700">
            <span className="font-medium">Taxable Value</span>
            <span className="font-mono font-bold text-slate-900">{formatCurrency(summary.taxableTotal)}</span>
          </div>
          <div className="px-3.5 py-2 flex justify-between text-slate-700">
            <span className="font-medium">Total GST</span>
            <span className="font-mono font-bold text-slate-900">{formatCurrency(summary.taxTotal)}</span>
          </div>
          <div className={`px-3.5 py-2.5 flex justify-between items-center ${accent.classicHeadBg}`}>
            <span className={`font-black uppercase tracking-wider text-xs print:text-[10px] ${accent.headingAccent}`}>Grand Total</span>
            <span className="font-mono font-black text-base print:text-xs text-slate-950">{formatCurrency(summary.grandTotal)}</span>
          </div>
          {showPaymentBreakdown && hasPayment && (
            <div className="px-3.5 py-2 space-y-1 bg-slate-50/70">
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Amount Paid</span>
                <span className="font-mono font-bold">{formatCurrency(paymentStatus.paidAmount || 0)}</span>
              </div>
              {hasSettlement && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>Settlement Waiver</span>
                  <span className="font-mono font-bold">-{formatCurrency(paymentStatus.settlementDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 pt-0.5">
                <span>Balance Due</span>
                <span className={`font-mono ${Number(paymentStatus.balanceDue) > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {formatCurrency(paymentStatus.balanceDue || 0)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-6 print:flex-row print:justify-between print:items-start print:gap-4 print:mb-3 print:break-inside-avoid print:page-break-inside-avoid">
      {/* Left Column: Amount in Words & Tax Summary Breakup */}
      <div className="w-full md:w-1/2 print:w-[50%] space-y-3 print:space-y-2">
        {/* Amount in Words */}
        {words && (
          <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/80 print:bg-transparent print:border print:border-slate-300 print:p-2 print:rounded-none">
            <p className="text-[10px] print:text-[8.5px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
              Invoice Amount in Words
            </p>
            <p className="text-xs print:text-[10px] font-semibold text-slate-800 leading-snug">
              {words}
            </p>
            {showPaymentBreakdown && hasSettlement && (
              <p className="mt-1 text-[11px] text-amber-700 font-medium">
                Agreed Settlement: {formatCurrency(paymentStatus.paidAmount || 0)} (Full &amp; Final)
              </p>
            )}
          </div>
        )}

        {/* GST Tax Breakdown */}
        {Number(summary.taxTotal) !== 0 && (
          <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/80 print:bg-transparent print:border print:border-slate-300 print:p-2 print:rounded-none">
            <h4 className="text-[10px] print:text-[8.5px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              GST Tax Breakdown
            </h4>
            <div className="space-y-1.5 text-xs print:text-[9.5px] text-slate-600">
              {Number(summary.cgstTotal) !== 0 && (
                <div className="flex justify-between">
                  <span>Central GST (CGST):</span>
                  <span className="font-semibold text-slate-900 font-mono">{formatCurrency(summary.cgstTotal)}</span>
                </div>
              )}
              {Number(summary.sgstTotal) !== 0 && (
                <div className="flex justify-between">
                  <span>State GST (SGST):</span>
                  <span className="font-semibold text-slate-900 font-mono">{formatCurrency(summary.sgstTotal)}</span>
                </div>
              )}
              {Number(summary.igstTotal) !== 0 && (
                <div className="flex justify-between">
                  <span>Integrated GST (IGST):</span>
                  <span className="font-semibold text-slate-900 font-mono">{formatCurrency(summary.igstTotal)}</span>
                </div>
              )}
              <div className="pt-1 mt-1 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                <span>Total GST Amount:</span>
                <span className="font-mono">{formatCurrency(summary.taxTotal)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Financial Totals Table */}
      <div className="w-full md:w-5/12 lg:w-4/12 print:w-[46%] print:block print:break-inside-avoid">
        <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/80 space-y-2.5 print:bg-transparent print:border print:border-slate-300 print:p-2.5 print:rounded-none print:space-y-1.5 text-xs print:text-[10px]">
          <div className="flex justify-between text-slate-600">
            <span className="font-medium">Subtotal</span>
            <span className="font-bold text-slate-900 font-mono">{formatCurrency(summary.subTotal)}</span>
          </div>

          {summary.discountTotal > 0 && (
            <div className="flex justify-between text-rose-600">
              <span className="font-medium">Discount</span>
              <span className="font-bold font-mono">-{formatCurrency(summary.discountTotal)}</span>
            </div>
          )}

          <div className="flex justify-between text-slate-600">
            <span className="font-medium">Taxable Amount</span>
            <span className="font-bold text-slate-900 font-mono">{formatCurrency(summary.taxableTotal)}</span>
          </div>

          <div className="flex justify-between text-slate-600">
            <span className="font-medium">Total GST</span>
            <span className="font-bold text-slate-900 font-mono">{formatCurrency(summary.taxTotal)}</span>
          </div>

          <div className={`pt-2.5 mt-2.5 print:pt-1.5 print:mt-1.5 border-t-2 ${accent.totalBarBorder} flex justify-between items-center`}>
            <span className={`text-xs print:text-[10px] font-black uppercase tracking-wider ${accent.headingAccent}`}>
              Grand Total
            </span>
            <span className={`text-base sm:text-lg print:text-xs font-black font-mono ${accent.headingAccent}`}>
              {formatCurrency(summary.grandTotal)}
            </span>
          </div>

          {showPaymentBreakdown && hasPayment && (
            <div className="pt-2.5 mt-2.5 border-t border-dashed border-slate-300 space-y-1.5">
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Amount Paid</span>
                <span className="font-mono font-bold">{formatCurrency(paymentStatus.paidAmount || 0)}</span>
              </div>

              {hasSettlement && (
                <div className="flex justify-between text-amber-700 font-medium">
                  <span>Agreed Settlement Discount</span>
                  <span className="font-mono font-bold">-{formatCurrency(paymentStatus.settlementDiscount)}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-1 font-bold">
                <span className="text-slate-800">Balance Due</span>
                <span className={`font-mono ${Number(paymentStatus.balanceDue) > 0 ? 'text-rose-600' : 'text-emerald-700 font-black'}`}>
                  {formatCurrency(paymentStatus.balanceDue || 0)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InvoiceTotals;
