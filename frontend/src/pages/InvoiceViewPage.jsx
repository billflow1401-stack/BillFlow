import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import api from '../api/axios';
import InvoiceDocumentRenderer from '../components/invoice/InvoiceDocumentRenderer';
import { INVOICE_TEMPLATES } from '../components/invoice/invoiceTemplates';
import InvoiceAuditTrail from '../components/invoice/InvoiceAuditTrail';
import PaymentSection from '../components/invoice/PaymentSection';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

const InvoiceViewPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const invoiceSheetRef = useRef(null);
  const [invoice, setInvoice] = useState(null);
  const [businessProfile, setBusinessProfile] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportMode, setExportMode] = useState(null); // null | 'clean' | 'receipt' | 'receipt-p1' | 'receipt-p2'
  const [downloadingType, setDownloadingType] = useState(null);
  const [copiedVerify, setCopiedVerify] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('executive_minimal');
  const [selectedAccent, setSelectedAccent] = useState('indigo');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const templateInitializedRef = useRef(false);

  const fetchInvoice = async () => {
    try {
      const [invoiceRes, profileRes, paymentsRes] = await Promise.allSettled([
        api.get(`/invoices/${id}`),
        api.get('/business/profile'),
        api.get(`/invoices/${id}/payments`)
      ]);

      let loadedInvoice = null;
      let loadedBiz = null;

      if (invoiceRes.status === 'fulfilled') {
        loadedInvoice = invoiceRes.value.data.data.invoice;
        setInvoice(loadedInvoice);
      } else {
        throw invoiceRes.reason;
      }

      if (profileRes.status === 'fulfilled' && profileRes.value?.data?.data?.business) {
        loadedBiz = profileRes.value.data.data.business;
        setBusinessProfile(loadedBiz);
      }

      if (!templateInitializedRef.current) {
        const defaultTpl = loadedBiz?.invoiceSettings?.template || loadedInvoice?.businessSnapshot?.template || 'executive_minimal';
        const defaultAccent = loadedBiz?.invoiceSettings?.accentColor || loadedInvoice?.businessSnapshot?.accentColor || 'indigo';
        setSelectedTemplate(defaultTpl);
        setSelectedAccent(defaultAccent);
        templateInitializedRef.current = true;
      }

      if (paymentsRes.status === 'fulfilled' && paymentsRes.value?.data?.data?.payments) {
        setPayments(paymentsRes.value.data.data.payments);
      }

      setLoading(false);
    } catch (err) {
      console.error(err);
      setError('Failed to load invoice. It may not exist or you do not have permission.');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoice();
  }, [id]);

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center min-h-[60vh] gap-3">
        <Spinner size="lg" />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Loading document...</span>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-rose-50 border border-rose-200/80 p-8 rounded-2xl text-center">
          <svg className="w-10 h-10 text-rose-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <p className="text-slate-900 font-bold text-base">{error || 'Invoice not found'}</p>
          <Button
            onClick={() => navigate('/dashboard')}
            variant="secondary"
            size="sm"
            className="mt-4"
          >
            Return to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const downloadPdfFromBackend = async (type = 'clean') => {
    const response = await api.get(`/invoices/${id}/pdf?type=${type}`, {
      responseType: 'blob'
    });

    const rawData = response.data;
    if (rawData.type === 'application/json') {
      const text = await rawData.text();
      const errorData = JSON.parse(text);
      throw new Error(errorData.error || errorData.message || 'Failed to generate PDF');
    }

    const prefix = type === 'receipt' ? 'Receipt' : 'Invoice';
    let filename = `${prefix}-${invoice.invoiceNumber || id}.pdf`;
    const disposition = response.headers?.['content-disposition'];
    if (disposition && disposition.indexOf('filename=') !== -1) {
      const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
      const matches = filenameRegex.exec(disposition);
      if (matches != null && matches[1]) {
        filename = matches[1].replace(/['"]/g, '');
      }
    }
    if (!filename.toLowerCase().endsWith('.pdf')) {
      filename += '.pdf';
    }

    const blob = new Blob([rawData], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
      window.URL.revokeObjectURL(url);
    }, 1000);
  };

  const hasPaymentsRecorded = (payments && payments.length > 0) ||
    Number(invoice.paymentStatus?.paidAmount) > 0 ||
    Number(invoice.paymentStatus?.settlementDiscount) > 0 ||
    ['Paid', 'Partially Paid'].includes(invoice.status);

  const canCancelInvoice = ['Unpaid', 'Overdue'].includes(invoice.status) &&
    Number(invoice.paymentStatus?.paidAmount || 0) === 0;

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    setCancelling(true);
    setCancelError('');
    try {
      await api.post(`/invoices/${id}/cancel`, cancelReason.trim() ? { reason: cancelReason.trim() } : {});
      setShowCancelModal(false);
      setCancelReason('');
      await fetchInvoice();
    } catch (err) {
      setCancelError(err.response?.data?.message || err.message || 'Failed to cancel invoice');
    } finally {
      setCancelling(false);
    }
  };

  const handleDownloadPdf = async (type = 'clean') => {
    try {
      setDownloadingType(type);

      const isReceipt = type === 'receipt';
      const isThermal = selectedTemplate === 'compact_thermal';
      const hasMultiplePayments = payments && payments.length > 1;
      const hasManyItems = invoice.items && invoice.items.length > 2;

      const isMultiPageReceipt = !isThermal && isReceipt && (
        hasMultiplePayments ||
        (payments && payments.length > 0 && hasManyItems) ||
        (invoice.items && invoice.items.length > 5)
      );

      if (isThermal) {
        setExportMode(type);
        await new Promise((resolve) => setTimeout(resolve, 100));

        const element = invoiceSheetRef.current;
        if (element) {
          const imgData = await toPng(element, {
            quality: 1,
            pixelRatio: 2.5,
            backgroundColor: '#ffffff'
          });
          const rollWidth = 80;
          const rollMargin = 3;
          const contentWidth = rollWidth - (rollMargin * 2);
          const tempPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          const imgProps = tempPdf.getImageProperties(imgData);
          const rollHeight = (imgProps.height * contentWidth) / imgProps.width;

          const thermalPdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [rollWidth, Math.max(110, rollHeight + (rollMargin * 2))]
          });
          thermalPdf.addImage(imgData, 'PNG', rollMargin, rollMargin, contentWidth, rollHeight, undefined, 'FAST');
          const prefix = isReceipt ? 'Receipt-80mm' : 'Invoice-80mm';
          thermalPdf.save(`${prefix}-${invoice.invoiceNumber || id}.pdf`);
          return;
        }
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 5;
      const printWidth = pageWidth - (margin * 2);

      if (isMultiPageReceipt) {
        setExportMode('receipt-p1');
        await new Promise((resolve) => setTimeout(resolve, 100));

        const elementP1 = invoiceSheetRef.current;
        if (!elementP1) throw new Error('Invoice sheet element not found');

        const imgDataP1 = await toPng(elementP1, {
          quality: 1,
          pixelRatio: 2.5,
          backgroundColor: '#ffffff'
        });

        const imgPropsP1 = pdf.getImageProperties(imgDataP1);
        const printHeightP1 = (imgPropsP1.height * printWidth) / imgPropsP1.width;
        pdf.addImage(imgDataP1, 'PNG', margin, margin, printWidth, printHeightP1, undefined, 'FAST');

        pdf.addPage();
        setExportMode('receipt-p2');
        await new Promise((resolve) => setTimeout(resolve, 100));

        const elementP2 = invoiceSheetRef.current;
        if (!elementP2) throw new Error('Invoice sheet element not found');

        const imgDataP2 = await toPng(elementP2, {
          quality: 1,
          pixelRatio: 2.5,
          backgroundColor: '#ffffff'
        });

        const imgPropsP2 = pdf.getImageProperties(imgDataP2);
        const printHeightP2 = (imgPropsP2.height * printWidth) / imgPropsP2.width;
        pdf.addImage(imgDataP2, 'PNG', margin, margin, printWidth, printHeightP2, undefined, 'FAST');

        const filename = `Receipt-${invoice.invoiceNumber || id}.pdf`;
        pdf.save(filename);
        return;
      }

      setExportMode(type);
      await new Promise((resolve) => setTimeout(resolve, 100));

      const element = invoiceSheetRef.current;
      if (element) {
        const imgData = await toPng(element, {
          quality: 1,
          pixelRatio: 2.5,
          backgroundColor: '#ffffff'
        });

        const imgProps = pdf.getImageProperties(imgData);
        const printHeight = (imgProps.height * printWidth) / imgProps.width;

        let heightLeft = printHeight;
        let position = margin;

        pdf.addImage(imgData, 'PNG', margin, position, printWidth, printHeight, undefined, 'FAST');
        heightLeft -= (pageHeight - margin * 2);

        while (heightLeft > 0) {
          position = heightLeft - printHeight + margin;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', margin, position, printWidth, printHeight, undefined, 'FAST');
          heightLeft -= (pageHeight - margin * 2);
        }

        const prefix = isReceipt ? 'Receipt' : 'Invoice';
        const filename = `${prefix}-${invoice.invoiceNumber || id}.pdf`;
        pdf.save(filename);
        return;
      }

      await downloadPdfFromBackend(type);
    } catch (err) {
      console.warn('Direct DOM PDF export failed, falling back to server PDF:', err);
      try {
        await downloadPdfFromBackend(type);
      } catch (fallbackErr) {
        console.error('Error downloading PDF:', fallbackErr);
        alert('Failed to download PDF. Please try again.');
      }
    } finally {
      setExportMode(null);
      setDownloadingType(null);
    }
  };

  const handleCopyVerifyLink = () => {
    const verCode = invoice.digitalSignature?.verificationCode;
    const invNum = invoice.invoiceNumber || '';
    const origin = window.location.origin;
    const verifyUrl = verCode
      ? `${origin}/verify/${encodeURIComponent(invNum)}?code=${encodeURIComponent(verCode)}`
      : `${origin}/verify/${encodeURIComponent(invNum)}`;
    navigator.clipboard.writeText(verifyUrl);
    setCopiedVerify(true);
    setTimeout(() => setCopiedVerify(false), 2000);
  };

  const statusBadgeType = invoice.status === 'Paid'
    ? 'success'
    : invoice.status === 'Partially Paid'
    ? 'warning'
    : invoice.status === 'Draft'
    ? 'neutral'
    : invoice.status === 'Overdue' || invoice.status === 'Cancelled'
    ? 'danger'
    : 'info';

  return (
    <div className="min-h-screen bg-[#F1F5F9] print:bg-white antialiased pb-16 print:pb-0">
      {/* Sticky Top Action Bar (Hidden during print) */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] print:hidden mb-5 sm:mb-8">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-3.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-3.5">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/invoices')}
              leftIcon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              }
            >
              Invoices
            </Button>
            <div className="h-5 w-px bg-slate-200" />
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="font-mono font-extrabold text-slate-900 text-sm truncate">
                {invoice.invoiceNumber || 'Draft Invoice'}
              </span>
              <Badge variant={statusBadgeType} size="xs" dot className="shrink-0">
                {invoice.status}
              </Badge>
            </div>
            <div className="hidden md:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 ml-1" role="group" aria-label="Invoice Template Switcher">
              {INVOICE_TEMPLATES.map((tpl) => {
                const isActive = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    data-view-template={tpl.id}
                    onClick={() => setSelectedTemplate(tpl.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tpl.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-start sm:justify-end">
            {invoice.status === 'Draft' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate(`/invoices/new?edit=${invoice._id}`)}
                leftIcon={
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                }
              >
                Edit Draft
              </Button>
            )}

            {invoice.status !== 'Draft' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopyVerifyLink}
                leftIcon={
                  <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                }
              >
                {copiedVerify ? '✓ Link Copied!' : 'Copy Verify Link'}
              </Button>
            )}

            <Button
              id="download-pdf-btn"
              variant="success"
              size="sm"
              onClick={() => handleDownloadPdf('clean')}
              disabled={Boolean(downloadingType)}
              leftIcon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              }
            >
              {downloadingType === 'clean' ? 'Generating...' : 'Download PDF'}
            </Button>

            {canCancelInvoice && (
              <Button
                id="cancel-invoice-btn"
                variant="secondary"
                size="sm"
                className="text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300"
                onClick={() => {
                  setCancelError('');
                  setShowCancelModal(true);
                }}
                leftIcon={
                  <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                  </svg>
                }
              >
                Cancel Invoice
              </Button>
            )}

            {hasPaymentsRecorded && (
              <Button
                id="download-receipt-btn"
                variant="primary"
                size="sm"
                onClick={() => handleDownloadPdf('receipt')}
                disabled={Boolean(downloadingType)}
                leftIcon={
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0114 0z" />
                  </svg>
                }
              >
                {downloadingType === 'receipt' ? 'Generating...' : 'Payment Receipt'}
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="px-3 sm:px-6 lg:px-8 max-w-5xl mx-auto print:px-0 print:max-w-none print:w-full">
        {/* Mobile Template Selector Bar */}
        <div className="flex md:hidden items-center justify-center gap-1 bg-white p-1 rounded-xl border border-slate-200/90 shadow-2xs mb-4 print:hidden">
          {INVOICE_TEMPLATES.map((tpl) => {
            const isActive = selectedTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedTemplate(tpl.id)}
                className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer text-center ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'text-slate-600'
                }`}
              >
                {tpl.shortName}
              </button>
            );
          })}
        </div>

        {/* Invoice Document Paper Sheet */}
        <div className={`bg-white shadow-[0_12px_36px_-10px_rgba(15,23,42,0.12)] rounded-2xl overflow-hidden ring-1 ring-slate-200/90 print:shadow-none print:rounded-none print:ring-0 print:overflow-visible print:w-full`}>
          {/* Printable/Exportable Invoice Sheet */}
          <div
            ref={invoiceSheetRef}
            id="invoice-sheet"
            className={`${
              selectedTemplate === 'compact_thermal'
                ? 'py-5 px-2.5 sm:py-8 sm:px-4 bg-[#F8FAFC] flex justify-center print:p-0 print:bg-white'
                : 'p-4 sm:p-8 md:p-12 print:p-0 print:m-0 bg-white'
            }`}
          >
            {(() => {
              const snap = invoice.businessSnapshot || {};
              const biz = businessProfile || {};
              const resolvedBankDetails = {
                bankName: snap.bankDetails?.bankName || biz.bankDetails?.bankName || '',
                accountNumber: snap.bankDetails?.accountNumber || biz.bankDetails?.accountNumber || '',
                ifsc: snap.bankDetails?.ifsc || biz.bankDetails?.ifsc || '',
                branchName: snap.bankDetails?.branchName || biz.bankDetails?.branchName || '',
                accountName: snap.bankDetails?.accountName || biz.bankDetails?.accountName || '',
                upiId: snap.bankDetails?.upiId || biz.bankDetails?.upiId || ''
              };

              const resolvedBusinessSnapshot = {
                ...biz,
                ...snap,
                name: snap.name || biz.name || '',
                ownerName: snap.ownerName || biz.ownerName || resolvedBankDetails.accountName || '',
                tagline: snap.tagline || biz.tagline || '',
                phone: snap.phone || biz.phone || '',
                alternatePhone: snap.alternatePhone || biz.alternatePhone || '',
                email: snap.email || biz.email || '',
                website: snap.website || biz.website || '',
                logoUrl: snap.logoUrl || biz.logoUrl || '',
                address: snap.address || biz.address || '',
                city: snap.city || biz.city || '',
                state: snap.state || biz.state || '',
                pinCode: snap.pinCode || biz.pinCode || '',
                country: snap.country || biz.country || 'India',
                gstin: snap.gstin || biz.gstin || '',
                pan: snap.pan || biz.pan || '',
                bankDetails: resolvedBankDetails,
                signature: snap.signature || biz.signature || {
                  url: '',
                  signerName: snap.ownerName || biz.ownerName || '',
                  designation: 'Authorized Signatory'
                },
                seal: snap.seal || biz.seal || { url: '' }
              };

              const content = (
                <InvoiceDocumentRenderer
                  invoice={invoice}
                  businessSnapshot={resolvedBusinessSnapshot}
                  payments={payments}
                  template={selectedTemplate}
                  accentColor={selectedAccent}
                  exportMode={exportMode}
                />
              );

              if (selectedTemplate === 'compact_thermal') {
                return (
                  <div className="bg-white border border-dashed border-slate-300 shadow-sm rounded-sm px-4 py-5 print:border-none print:shadow-none print:p-0">
                    {content}
                  </div>
                );
              }

              return content;
            })()}
          </div>

          {/* Document Authenticity & Audit Ledger */}
          <div className="px-4 sm:px-12 pb-6 print:hidden">
            <InvoiceAuditTrail invoice={invoice} payments={payments} />
          </div>

          {/* Payment Recording & Settlement Section */}
          <div className="px-4 sm:px-12 py-6 sm:py-8 border-t border-slate-200/80 bg-slate-50/70 print:hidden">
            <PaymentSection invoice={invoice} onPaymentSuccess={fetchInvoice} />
          </div>
        </div>
      </div>

      {/* Cancel Invoice Confirmation Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs print:hidden" role="dialog" aria-modal="true" aria-labelledby="cancel-modal-title">
          <form onSubmit={handleConfirmCancel} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 id="cancel-modal-title" className="text-base font-bold text-slate-900">
                  Cancel {invoice.invoiceNumber}?
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  This marks the invoice as <strong>Cancelled</strong>, removes it from revenue &amp; overdue balances, and keeps all later bill numbers completely unchanged.
                </p>
              </div>
            </div>

            {cancelError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {cancelError}
              </div>
            )}

            <div className="mb-5">
              <label htmlFor="cancel-reason-input" className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Reason (Optional)
              </label>
              <input
                id="cancel-reason-input"
                type="text"
                maxLength={500}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Duplicate of INV-0051 / Client revision"
                className="block w-full h-10 border border-slate-200 rounded-xl px-3.5 text-sm focus:outline-none focus:ring-4 focus:ring-rose-500/15 focus:border-rose-500"
              />
            </div>

            <div className="flex justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={cancelling}
                onClick={() => setShowCancelModal(false)}
              >
                Keep Invoice
              </Button>
              <Button
                id="confirm-cancel-invoice-btn"
                type="submit"
                variant="danger"
                size="sm"
                loading={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default InvoiceViewPage;
