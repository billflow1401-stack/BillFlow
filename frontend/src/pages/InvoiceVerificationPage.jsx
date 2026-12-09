import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import api from '../api/axios';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';
import InvoiceDocumentRenderer from '../components/invoice/InvoiceDocumentRenderer';

const InvoiceVerificationPage = () => {
  const [searchParams] = useSearchParams();
  const { code: paramCode } = useParams();

  const codeParam = searchParams.get('code');
  const bizParam = searchParams.get('biz') || searchParams.get('businessId');

  // Prefer cryptographic verification code if present in query param or route
  const initialCode = codeParam || paramCode || searchParams.get('id') || '';
  const initialClaimedAmount = searchParams.get('amount') || '';

  // Show user-friendly paramCode (e.g. INV-0006) in the search input if available
  const [inputCode, setInputCode] = useState(paramCode || initialCode);
  const [claimedAmount, setClaimedAmount] = useState(initialClaimedAmount);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const invoiceSheetRef = useRef(null);
  const [exportMode, setExportMode] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const verifyInvoice = async (codeToVerify) => {
    const query = (codeToVerify || inputCode || '').trim();
    if (!query) {
      setError('Please enter an Invoice Number or Verification ID.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      let endpoint = `/invoices/public/verify/${encodeURIComponent(query)}`;
      const queryParts = [];
      if (codeParam && codeParam !== query) queryParts.push(`code=${encodeURIComponent(codeParam)}`);
      if (bizParam) queryParts.push(`biz=${encodeURIComponent(bizParam)}`);
      if (queryParts.length > 0) {
        endpoint += `?${queryParts.join('&')}`;
      }

      const res = await api.get(endpoint);
      setResult(res.data.data);
    } catch (err) {
      let msg = err.response?.data?.message;
      if (!msg) {
        if (!err.response) {
          msg = 'Server connection error: Cannot reach the backend API. Please make sure your phone is connected to the same Wi-Fi.';
        } else {
          msg = 'Invoice verification failed. No matching official record was found in the BillFlow Ledger.';
        }
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      verifyInvoice(initialCode);
    }
  }, [initialCode]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    verifyInvoice(inputCode);
  };

  const copyHash = (hash) => {
    navigator.clipboard.writeText(hash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Check if claimed amount matches authentic total
  const hasClaimedAmount = Boolean(claimedAmount && claimedAmount.trim() !== '');
  const numericClaimed = hasClaimedAmount ? parseFloat(claimedAmount.replace(/[^0-9.]/g, '')) : null;
  const numericAuthentic = result ? parseFloat(result.summary?.grandTotal) : null;
  const isAmountForged = hasClaimedAmount && numericClaimed !== null && numericAuthentic !== null && Math.abs(numericClaimed - numericAuthentic) > 0.01;
  const isAmountMatched = hasClaimedAmount && numericClaimed !== null && numericAuthentic !== null && Math.abs(numericClaimed - numericAuthentic) <= 0.01;

  const resolvedInvoice = result ? {
    ...result,
    businessSnapshot: result.businessSnapshot || {},
    customerSnapshot: result.customerSnapshot || {},
    items: result.items || [],
    payments: result.payments || [],
    summary: result.summary || {},
    paymentStatus: result.paymentStatus || {}
  } : null;

  const resolvedBusinessSnapshot = result ? {
    ...(result.businessSnapshot || {}),
    name: result.businessSnapshot?.name || result.business?.name || '',
    bankDetails: result.businessSnapshot?.bankDetails || {},
    signature: result.businessSnapshot?.signature || {
      url: '',
      signerName: result.digitalSignature?.signedBy || result.businessSnapshot?.ownerName || '',
      designation: result.digitalSignature?.designation || 'Authorized Signatory'
    },
    seal: result.businessSnapshot?.seal || { url: '' }
  } : null;

  const handleDownloadPdf = async (type = 'receipt') => {
    if (!result) return;
    try {
      setDownloading(true);

      const isReceipt = type === 'receipt';
      const payments = result.payments || [];
      const items = result.items || [];
      const hasMultiplePayments = payments.length > 1;
      const hasManyItems = items.length > 2;

      // Multi-page receipt: When payments are made multiple times or items + payments exceed single page space
      const isMultiPageReceipt = isReceipt && (
        hasMultiplePayments ||
        (payments.length > 0 && hasManyItems) ||
        items.length > 5
      );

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
        await new Promise((resolve) => setTimeout(resolve, 150));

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
        await new Promise((resolve) => setTimeout(resolve, 150));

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

        const filename = `Receipt-${result.invoiceNumber || 'INV'}.pdf`;
        pdf.save(filename);
        return;
      }

      setExportMode(type);
      await new Promise((resolve) => setTimeout(resolve, 150));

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
        const filename = `${prefix}-${result.invoiceNumber || 'INV'}.pdf`;
        pdf.save(filename);
        return;
      }
    } catch (err) {
      console.warn('Direct DOM PDF export failed, falling back to server PDF:', err);
      window.open(
        `${api.defaults.baseURL || '/api/v1'}/invoices/public/pdf/${encodeURIComponent(result.verificationCode || result.invoiceNumber)}?receipt=${type === 'receipt' ? 'true' : 'false'}`,
        '_blank'
      );
    } finally {
      setExportMode(null);
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 py-6 sm:py-14 px-3 sm:px-6 lg:px-8 selection:bg-indigo-500 selection:text-white relative overflow-hidden bf-dark-grid-bg">
      {/* Ambient Radial Vault Glows */}
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[780px] h-[380px] bg-indigo-600/15 blur-[130px] rounded-full" />
      <div className="pointer-events-none fixed bottom-0 right-1/4 w-[450px] h-[320px] bg-emerald-500/10 blur-[120px] rounded-full" />

      <div className="max-w-4xl mx-auto relative z-10 bf-animate-in">
        {/* Top Portal Nav Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
          <Link to="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-8.5 h-8.5 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-md">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="font-extrabold text-sm tracking-tight text-white">BillFlow-Pro</span>
          </Link>

          <Link
            to="/login"
            className="text-xs font-semibold text-slate-300 hover:text-white px-3.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 hover:border-slate-600 transition-colors"
          >
            Business Login &rarr;
          </Link>
        </div>

        {/* Top Header Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 text-xs font-semibold mb-4 shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
            </span>
            <span>BillFlow Trust &amp; Cryptographic Verification Vault</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            Official Invoice Authenticity Portal
          </h1>
          <p className="mt-2.5 text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
            Independently validate cryptographic SHA-256 checksums, authorized seller signatures, and immutable ledger totals for any BillFlow document.
          </p>
        </div>

        {/* Verification Input Card */}
        <div className="bg-slate-900/80 border border-slate-700/80 rounded-2xl p-4 sm:p-8 shadow-[0_24px_48px_rgba(0,0,0,0.45)] backdrop-blur-md mb-6 sm:mb-8">
          <form onSubmit={handleSearchSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-300 mb-1.5">
                  Verification Code or Invoice Number
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={inputCode}
                    onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                    placeholder="e.g. BF-VER-1508A22B or INV-0001"
                    className="w-full px-4 py-3 bg-slate-950/90 border border-slate-700 rounded-xl text-white placeholder-slate-500 font-mono text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  />
                  <div className="absolute right-3.5 top-3.5 text-slate-500">
                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-300 mb-1.5">
                  Stated Amount (Optional)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-3 text-slate-500 font-bold font-mono">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    value={claimedAmount}
                    onChange={(e) => setClaimedAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-8 pr-4 py-3 bg-slate-950/90 border border-slate-700 rounded-xl text-white placeholder-slate-500 font-mono text-sm focus:outline-none focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  />
                </div>
                <span className="text-[10.5px] text-slate-400 mt-1 block">Cross-checks against paper bill</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-800/80">
              <span className="text-xs text-slate-400 flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Instant mathematical SHA-256 verification
              </span>

              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={loading}
                className="w-full sm:w-auto"
              >
                {loading ? 'Verifying Ledger...' : 'Verify Document Authenticity'}
              </Button>
            </div>
          </form>
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="flex flex-col items-center justify-center p-12 bg-slate-900/60 rounded-2xl border border-slate-800">
            <Spinner size="lg" />
            <p className="mt-4 text-sm font-medium text-slate-300">Scanning cryptographic ledger &amp; validating digital seal...</p>
          </div>
        )}

        {/* Error / Not Found Alert */}
        {error && !loading && (
          <div className="bg-rose-950/70 border border-rose-500/40 rounded-2xl p-7 text-center shadow-lg">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 mx-auto mb-3.5">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-rose-100">Verification Failed: Unrecognized Document</h3>
            <p className="mt-1.5 text-sm text-rose-200/80 max-w-md mx-auto">{error}</p>
            <p className="mt-3 text-xs text-rose-400 font-mono">This document may be counterfeit or was never issued through BillFlow.</p>
          </div>
        )}

        {/* Verified Result Display */}
        {result && !loading && (
          <div className="space-y-6 bf-animate-in">
            {isAmountForged && (
              <div className="bg-rose-950/85 border-2 border-rose-500 rounded-2xl p-4 sm:p-6 shadow-2xl">
                <div className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-rose-600 flex items-center justify-center text-white shrink-0 shadow-md">
                    <svg className="w-6 h-6 sm:w-7 sm:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-rose-600 text-white">
                      CRITICAL ALERT: FORGERY DETECTED
                    </span>
                    <h3 className="text-lg font-bold text-white mt-1.5">
                      Stated Amount Does Not Match Official Issued Record
                    </h3>
                    <p className="text-sm text-rose-200 mt-1 leading-relaxed">
                      Stated bill amount <span className="font-bold text-white underline font-mono">₹{parseFloat(claimedAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span> does <strong className="uppercase">not match</strong> the authoritative grand total <span className="font-bold text-emerald-400 underline font-mono">₹{parseFloat(result.summary?.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span> recorded in the digital ledger.
                    </p>
                    <div className="mt-3 bg-rose-900/50 p-3 rounded-xl border border-rose-700/60 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200">
                      <span>Discrepancy Amount:</span>
                      <span className="font-mono font-bold text-rose-200 text-sm">
                        ₹{Math.abs(numericClaimed - numericAuthentic).toFixed(2)} Difference
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {isAmountMatched && (
              <div className="bg-emerald-950/70 border border-emerald-500/50 rounded-2xl p-4 flex items-center gap-3 text-emerald-200 text-sm shadow-sm">
                <svg className="w-5 h-5 text-emerald-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>
                  <strong>Amount Verified:</strong> Stated amount <strong className="font-mono">₹{numericClaimed.toFixed(2)}</strong> matches the official issued record.
                </span>
              </div>
            )}

            {/* Cancelled Invoice Notice */}
            {result.status === 'Cancelled' && (
              <div className="bg-rose-950/75 border border-rose-500/50 rounded-2xl p-4 flex items-start gap-3 text-rose-200 text-sm shadow-sm">
                <svg className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                </svg>
                <div>
                  <strong className="block text-rose-100">This Invoice Has Been Cancelled (Void)</strong>
                  <span className="text-xs text-rose-300 block mt-0.5">
                    {result.cancellationReason
                      ? `Reason: ${result.cancellationReason}`
                      : 'No payment is due on this invoice.'}
                  </span>
                </div>
              </div>
            )}

            {/* Certificate Header Banner */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/90 border border-emerald-500/35 rounded-2xl p-4 sm:p-8 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6 mb-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-3">
                    <svg className="w-4 h-4 text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Official Authenticity Verified</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                    {result.business?.name || 'Issuer Business'}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    GSTIN: <span className="font-mono text-slate-200">{result.business?.gstin || 'Unregistered / General'}</span>
                    {result.business?.city || result.business?.state ? ` • ${[result.business?.city, result.business?.state].filter(Boolean).join(', ')}` : ''}
                  </p>
                </div>

                {/* Grand Total Callout */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 sm:text-right shrink-0">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                    Authoritative Grand Total
                  </span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-emerald-400 font-mono tracking-tight block mt-0.5 tabular-nums">
                    ₹{parseFloat(result.summary?.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 mt-1 font-medium">
                    Status: <span className={`font-bold ${result.status === 'Cancelled' ? 'text-rose-400' : 'text-white'}`}>{result.status}</span>
                  </span>
                </div>
              </div>

              {/* Document Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-6 text-xs">
                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Invoice Number</span>
                  <span className="font-mono font-bold text-white text-sm mt-1 block">{result.invoiceNumber}</span>
                </div>

                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Issue Date</span>
                  <span className="font-semibold text-slate-200 text-sm mt-1 block">
                    {new Date(result.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>

                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Billed Customer</span>
                  <span className="font-semibold text-white text-sm mt-1 block truncate" title={result.customer?.name}>
                    {result.customer?.name || 'Walk-in Customer'}
                  </span>
                </div>

                <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Authorized Signer</span>
                  <span className="font-semibold text-white text-sm mt-1 block truncate" title={result.digitalSignature?.signedBy}>
                    {result.digitalSignature?.signedBy}
                  </span>
                  <span className="text-[10px] text-slate-400 block">{result.digitalSignature?.designation}</span>
                </div>
              </div>

              {/* Payment Status & Official PDF Download Callout */}
              {result.paymentStatus && Number(result.paymentStatus.balanceDue) > 0 ? (
                <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-4 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block">
                      Outstanding Payment Reminder
                    </span>
                    <p className="text-xs text-slate-300 mt-1">
                      Total Bill: <strong className="text-white font-mono">₹{parseFloat(result.summary?.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> •{' '}
                      Paid: <strong className="text-emerald-400 font-mono">₹{parseFloat(result.paymentStatus.paidAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> •{' '}
                      Balance Due: <strong className="text-rose-400 font-mono text-sm ml-1">₹{parseFloat(result.paymentStatus.balanceDue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    onClick={() => handleDownloadPdf('receipt')}
                    loading={downloading}
                    className="w-full sm:w-auto shrink-0"
                  >
                    {downloading ? 'Generating PDF...' : 'Download Official PDF Receipt'}
                  </Button>
                </div>
              ) : (
                <div className="mb-6 flex justify-end">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDownloadPdf('clean')}
                    loading={downloading}
                    className="w-full sm:w-auto bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700"
                    leftIcon={
                      <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    }
                  >
                    {downloading ? 'Generating PDF...' : 'Download Official Tax Invoice (PDF)'}
                  </Button>
                </div>
              )}

              {/* Cryptographic Checksum Token */}
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span>Cryptographic SHA-256 Checksum Fingerprint</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyHash(result.digitalSignature?.documentHash)}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
                  >
                    {copied ? '✓ Copied!' : 'Copy Hash'}
                  </button>
                </div>
                <div className="font-mono text-[11px] text-slate-400 bg-slate-900/90 p-2.5 rounded-lg border border-slate-800 break-all select-all">
                  {result.digitalSignature?.documentHash}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
                  <span>Verification ID: <strong className="text-white font-mono">{result.verificationCode}</strong></span>
                  <span>System Audit ID: <strong className="text-white font-mono">{result.auditId}</strong></span>
                </div>
              </div>

              {/* Audit Timeline */}
              {result.auditTimeline && result.auditTimeline.length > 0 && (
                <div className="mt-6 pt-6 border-t border-slate-800">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                    Chronological Ledger Event History
                  </h4>
                  <div className="space-y-2">
                    {result.auditTimeline.map((item, idx) => (
                      <div key={idx} className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
                        <div>
                          <span className="font-bold text-white mr-2">{item.action.replace(/_/g, ' ')}</span>
                          <span className="text-slate-400">{item.description}</span>
                        </div>
                        <span className="font-mono text-slate-400 text-[10.5px] shrink-0">
                          {new Date(item.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="text-center pt-4">
              <Link
                to="/invoices"
                className="inline-flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
              >
                <span>Return to Invoices Dashboard</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Hidden offscreen container for high-fidelity pixel-perfect PDF export */}
      {result && resolvedInvoice && resolvedBusinessSnapshot && (
        <div style={{ position: 'fixed', left: '-9999px', top: 0, width: '850px', zIndex: -100, opacity: exportMode ? 1 : 0, pointerEvents: 'none' }}>
          <div ref={invoiceSheetRef} className="p-8 sm:p-12 bg-white text-slate-900 antialiased">
            <InvoiceDocumentRenderer
              invoice={resolvedInvoice}
              businessSnapshot={resolvedBusinessSnapshot}
              payments={resolvedInvoice.payments}
              template={resolvedBusinessSnapshot.template || 'executive_minimal'}
              accentColor={resolvedBusinessSnapshot.accentColor || 'indigo'}
              exportMode={exportMode}
              showNotesAndTerms={exportMode === 'receipt-p2'}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default InvoiceVerificationPage;
