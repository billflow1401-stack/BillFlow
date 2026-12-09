import React from 'react';
import InvoiceHeader from './InvoiceHeader';
import BillToSection from './BillToSection';
import InvoiceItemsTable from './InvoiceItemsTable';
import InvoiceTotals from './InvoiceTotals';
import InvoicePaymentHistory from './InvoicePaymentHistory';
import DigitalSignatureSeal from './DigitalSignatureSeal';
import ThermalReceiptSheet from './ThermalReceiptSheet';

/**
 * Shared renderer supporting all three Visual Invoice Template Studio themes:
 * - executive_minimal (A4 modern fintech layout)
 * - classic_enterprise (A4 framed corporate GST layout)
 * - compact_thermal (80mm POS receipt strip)
 */
const InvoiceDocumentRenderer = ({
  invoice = {},
  businessSnapshot = {},
  payments = [],
  template = 'executive_minimal',
  accentColor = 'indigo',
  exportMode = null,
  showNotesAndTerms = true,
  compact = false,
}) => {
  const activeTemplate = template || businessSnapshot.template || 'executive_minimal';
  const activeAccent = accentColor || businessSnapshot.accentColor || 'indigo';

  const isCleanExport = exportMode === 'clean';
  const isSinglePageReceipt = exportMode === 'receipt';
  const showPaymentStatus = !isCleanExport;
  const showPaymentBreakdown = !isCleanExport;
  const showPaymentHistory = isSinglePageReceipt;

  // Compact Thermal (80mm POS Receipt)
  if (activeTemplate === 'compact_thermal') {
    return (
      <ThermalReceiptSheet
        businessSnapshot={businessSnapshot}
        invoice={invoice}
        payments={payments}
        showPaymentStatus={showPaymentStatus}
        showPaymentBreakdown={showPaymentBreakdown}
        showPaymentHistory={showPaymentHistory}
        exportMode={exportMode}
        isExporting={Boolean(exportMode)}
      />
    );
  }

  // Receipt Multi-Page Page 2 (A4 templates)
  if (exportMode === 'receipt-p2') {
    return (
      <div className={`space-y-6 ${activeTemplate === 'classic_enterprise' ? 'border-2 border-slate-800 p-3 sm:p-5 print:p-3' : ''}`}>
        <div className="border-b border-slate-200 pb-4 mb-6 flex flex-wrap justify-between items-start sm:items-end gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">{businessSnapshot.name}</h2>
            <p className="text-xs text-slate-500 mt-0.5">Payment &amp; Settlement Receipt</p>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-xs text-slate-500 block">Invoice Reference</span>
            <span className="font-mono font-bold text-slate-900 text-sm">#{invoice.invoiceNumber || '0000'}</span>
            <span className="text-[11px] font-semibold text-slate-400 block mt-0.5">Page 2 of 2</span>
          </div>
        </div>

        <InvoicePaymentHistory payments={payments} />

        {showNotesAndTerms && (invoice.notes || invoice.terms) && (
          <div className="mt-6 pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-600">
            {invoice.notes && (
              <div>
                <h4 className="font-bold text-slate-900 mb-1 uppercase tracking-wider text-[11px]">Notes</h4>
                <p className="whitespace-pre-wrap leading-relaxed">{invoice.notes}</p>
              </div>
            )}
            {invoice.terms && (
              <div>
                <h4 className="font-bold text-slate-900 mb-1 uppercase tracking-wider text-[11px]">Terms &amp; Conditions</h4>
                <p className="whitespace-pre-wrap leading-relaxed">{invoice.terms}</p>
              </div>
            )}
          </div>
        )}

        <DigitalSignatureSeal
          businessSnapshot={businessSnapshot}
          invoice={invoice}
          compact={compact}
          template={activeTemplate}
        />
      </div>
    );
  }

  // Receipt Multi-Page Page 1 (A4 templates)
  if (exportMode === 'receipt-p1') {
    return (
      <div className={activeTemplate === 'classic_enterprise' ? 'border-2 border-slate-800 p-3 sm:p-5 print:p-3' : ''}>
        <InvoiceHeader
          businessSnapshot={businessSnapshot}
          invoice={invoice}
          showPaymentStatus={true}
          template={activeTemplate}
          accentColor={activeAccent}
        />
        <BillToSection
          customerSnapshot={invoice.customerSnapshot}
          invoice={invoice}
          businessSnapshot={businessSnapshot}
          exportMode={exportMode}
          isExporting={Boolean(exportMode)}
          template={activeTemplate}
          accentColor={activeAccent}
        />
        <InvoiceItemsTable
          items={invoice.items}
          template={activeTemplate}
          accentColor={activeAccent}
        />
        <InvoiceTotals
          summary={invoice.summary}
          paymentStatus={invoice.paymentStatus}
          showPaymentBreakdown={true}
          template={activeTemplate}
          accentColor={activeAccent}
        />

        <div className="mt-8 pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700">Tax Invoice &amp; Settlement Overview</span>
            <span>•</span>
            <span>Invoice #{invoice.invoiceNumber || '0000'}</span>
          </div>
          <div className="flex items-center gap-1.5 font-semibold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 text-xs">
            <span>Payment &amp; Settlement History on Page 2</span>
            <svg className="w-3.5 h-3.5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
            <span className="text-[10px] text-indigo-500 ml-1">(Page 1 of 2)</span>
          </div>
        </div>
      </div>
    );
  }

  // Standard Single-Page / Default View (executive_minimal or classic_enterprise)
  const wrapperClass = activeTemplate === 'classic_enterprise'
    ? 'border-2 border-slate-800 p-3 sm:p-5 print:p-3 bg-white'
    : '';

  return (
    <div className={wrapperClass}>
      {invoice.status === 'Cancelled' && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-rose-900">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
              Cancelled
            </span>
            <span className="text-xs font-bold">
              Void Invoice Record — Balance Due: ₹0.00
            </span>
          </div>
          {invoice.cancellationReason && (
            <span className="text-xs text-rose-700 font-medium">
              Reason: {invoice.cancellationReason}
            </span>
          )}
        </div>
      )}
      <InvoiceHeader
        businessSnapshot={businessSnapshot}
        invoice={invoice}
        showPaymentStatus={showPaymentStatus}
        template={activeTemplate}
        accentColor={activeAccent}
      />
      <BillToSection
        customerSnapshot={invoice.customerSnapshot}
        invoice={invoice}
        businessSnapshot={businessSnapshot}
        exportMode={exportMode}
        isExporting={Boolean(exportMode)}
        template={activeTemplate}
        accentColor={activeAccent}
      />
      <InvoiceItemsTable
        items={invoice.items}
        template={activeTemplate}
        accentColor={activeAccent}
      />
      <InvoiceTotals
        summary={invoice.summary}
        paymentStatus={invoice.paymentStatus}
        showPaymentBreakdown={showPaymentBreakdown}
        template={activeTemplate}
        accentColor={activeAccent}
      />

      {showPaymentHistory && payments && payments.length > 0 && (
        <InvoicePaymentHistory payments={payments} />
      )}

      {showNotesAndTerms && (invoice.notes || invoice.terms) && (
        <div className={`${
          activeTemplate === 'classic_enterprise'
            ? 'mt-4 border border-slate-300 p-3 grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4 text-xs print:text-[10px] text-slate-700'
            : 'mt-6 print:mt-3 border-t border-slate-200 pt-4 print:pt-2 grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-6 print:gap-4 text-xs print:text-[10px] text-slate-600'
        } print:break-inside-avoid print:page-break-inside-avoid`}>
          {invoice.notes && (
            <div>
              <h4 className="font-bold text-slate-900 mb-1 uppercase tracking-wider text-[11px] print:text-[9.5px]">Notes</h4>
              <p className="whitespace-pre-wrap leading-relaxed">{invoice.notes}</p>
            </div>
          )}
          {invoice.terms && (
            <div>
              <h4 className="font-bold text-slate-900 mb-1 uppercase tracking-wider text-[11px] print:text-[9.5px]">Terms &amp; Conditions</h4>
              <p className="whitespace-pre-wrap leading-relaxed">{invoice.terms}</p>
            </div>
          )}
        </div>
      )}

      <DigitalSignatureSeal
        businessSnapshot={businessSnapshot}
        invoice={invoice}
        compact={compact}
        template={activeTemplate}
      />
    </div>
  );
};

export default InvoiceDocumentRenderer;
