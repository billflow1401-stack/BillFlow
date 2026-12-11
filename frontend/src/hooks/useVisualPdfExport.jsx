import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import jsPDF from 'jspdf';
import api from '../api/axios';
import InvoiceDocumentRenderer from '../components/invoice/InvoiceDocumentRenderer';

export const buildResolvedBusinessSnapshot = (invoice = {}, businessProfile = {}) => {
  const snap = invoice?.businessSnapshot || {};
  const biz = businessProfile || {};
  const resolvedBankDetails = {
    bankName: snap.bankDetails?.bankName || biz.bankDetails?.bankName || '',
    accountNumber: snap.bankDetails?.accountNumber || biz.bankDetails?.accountNumber || '',
    ifsc: snap.bankDetails?.ifsc || biz.bankDetails?.ifsc || '',
    branchName: snap.bankDetails?.branchName || biz.bankDetails?.branchName || '',
    accountName: snap.bankDetails?.accountName || biz.bankDetails?.accountName || '',
    upiId: snap.bankDetails?.upiId || biz.bankDetails?.upiId || ''
  };

  return {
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
};

const waitForDomReady = async (getEl) => {
  await new Promise((resolve) => setTimeout(resolve, 250));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const el = typeof getEl === 'function' ? getEl() : getEl;
  if (!el) return;
  const imgs = Array.from(el.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((res) => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
      });
    })
  );
};

const downloadBackendPdfFallback = async (invoice, type = 'clean') => {
  const id = invoice._id;
  const response = await api.get(`/invoices/${id}/pdf?type=${type}`, { responseType: 'blob' });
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
    const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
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
    if (link.parentNode) link.parentNode.removeChild(link);
    window.URL.revokeObjectURL(url);
  }, 1000);
};

export const useVisualPdfExport = () => {
  const exportRef = useRef(null);
  const [exportJob, setExportJob] = useState(null);

  const capturePng = (element, isA4Desktop = true) =>
    toPng(element, {
      quality: 1,
      pixelRatio: 2.5,
      backgroundColor: '#ffffff',
      ...(isA4Desktop
        ? {
            width: 960,
            style: { position: 'static', left: '0px', top: '0px', margin: '0px' }
          }
        : {})
    });

  const downloadVisualPdf = async ({
    invoice: inputInvoice,
    businessProfile: inputBusinessProfile = null,
    payments: inputPayments = null,
    template: inputTemplate = null,
    accentColor: inputAccentColor = null,
    type = 'clean'
  }) => {
    const id = inputInvoice._id;
    try {
      const needFullInvoice = !Array.isArray(inputInvoice?.items);
      const needProfile = !inputBusinessProfile || !inputBusinessProfile.invoiceSettings;
      const needPayments = type === 'receipt' && !Array.isArray(inputPayments);

      const [invRes, profRes, payRes] = await Promise.all([
        needFullInvoice ? api.get(`/invoices/${id}`) : Promise.resolve(null),
        needProfile ? api.get('/business/profile').catch(() => null) : Promise.resolve(null),
        needPayments ? api.get(`/invoices/${id}/payments`).catch(() => null) : Promise.resolve(null)
      ]);

      const fullInvoice = invRes?.data?.data?.invoice || inputInvoice;
      const resolvedBizProfile = profRes?.data?.data?.business || inputBusinessProfile || {};
      const resolvedPayments = payRes?.data?.data?.payments || inputPayments || [];
      const resolvedSnapshot = buildResolvedBusinessSnapshot(fullInvoice, resolvedBizProfile);

      const activeTemplate =
        inputTemplate ||
        resolvedBizProfile?.invoiceSettings?.template ||
        fullInvoice?.businessSnapshot?.template ||
        'executive_minimal';
      const activeAccent =
        inputAccentColor ||
        resolvedBizProfile?.invoiceSettings?.accentColor ||
        fullInvoice?.businessSnapshot?.accentColor ||
        'indigo';

      const isReceipt = type === 'receipt';
      const isThermal = activeTemplate === 'compact_thermal';
      const hasMultiplePayments = resolvedPayments.length > 1;
      const hasManyItems = (fullInvoice.items || []).length > 2;
      const isMultiPageReceipt = !isThermal && isReceipt && (
        hasMultiplePayments ||
        (resolvedPayments.length > 0 && hasManyItems) ||
        (fullInvoice.items || []).length > 5
      );

      if (isThermal) {
        setExportJob({
          invoice: fullInvoice,
          businessSnapshot: resolvedSnapshot,
          payments: resolvedPayments,
          template: activeTemplate,
          accentColor: activeAccent,
          exportMode: type
        });
        await waitForDomReady(() => exportRef.current);
        if (exportRef.current) {
          const imgData = await capturePng(exportRef.current, false);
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
          thermalPdf.save(`${prefix}-${fullInvoice.invoiceNumber || id}.pdf`);
          return;
        }
      }

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 5;
      const printWidth = pageWidth - (margin * 2);

      if (isMultiPageReceipt) {
        setExportJob({
          invoice: fullInvoice,
          businessSnapshot: resolvedSnapshot,
          payments: resolvedPayments,
          template: activeTemplate,
          accentColor: activeAccent,
          exportMode: 'receipt-p1'
        });
        await waitForDomReady(() => exportRef.current);
        if (!exportRef.current) throw new Error('Export sheet element not found');
        const imgDataP1 = await capturePng(exportRef.current, true);
        const imgPropsP1 = pdf.getImageProperties(imgDataP1);
        const printHeightP1 = (imgPropsP1.height * printWidth) / imgPropsP1.width;
        pdf.addImage(imgDataP1, 'PNG', margin, margin, printWidth, printHeightP1, undefined, 'FAST');

        pdf.addPage();
        setExportJob({
          invoice: fullInvoice,
          businessSnapshot: resolvedSnapshot,
          payments: resolvedPayments,
          template: activeTemplate,
          accentColor: activeAccent,
          exportMode: 'receipt-p2'
        });
        await waitForDomReady(() => exportRef.current);
        if (!exportRef.current) throw new Error('Export sheet element not found');
        const imgDataP2 = await capturePng(exportRef.current, true);
        const imgPropsP2 = pdf.getImageProperties(imgDataP2);
        const printHeightP2 = (imgPropsP2.height * printWidth) / imgPropsP2.width;
        pdf.addImage(imgDataP2, 'PNG', margin, margin, printWidth, printHeightP2, undefined, 'FAST');

        pdf.save(`Receipt-${fullInvoice.invoiceNumber || id}.pdf`);
        return;
      }

      setExportJob({
        invoice: fullInvoice,
        businessSnapshot: resolvedSnapshot,
        payments: resolvedPayments,
        template: activeTemplate,
        accentColor: activeAccent,
        exportMode: type
      });
      await waitForDomReady(() => exportRef.current);

      if (exportRef.current) {
        const imgData = await capturePng(exportRef.current, true);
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
        pdf.save(`${prefix}-${fullInvoice.invoiceNumber || id}.pdf`);
        return;
      }

      await downloadBackendPdfFallback(fullInvoice, type);
    } catch (err) {
      console.warn('Direct DOM PDF export failed, falling back to server PDF:', err);
      await downloadBackendPdfFallback(inputInvoice, type);
    } finally {
      setExportJob(null);
    }
  };

  const pdfExportPortal = exportJob ? (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none print:hidden"
      style={{ position: 'fixed', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', zIndex: -1 }}
    >
      <div
        ref={exportRef}
        className={exportJob.template === 'compact_thermal' ? 'bg-white px-4 py-5' : 'bf-pdf-desktop bg-white p-12'}
        style={{
          width: exportJob.template === 'compact_thermal' ? '345px' : '960px',
          position: 'relative',
          left: 0,
          top: 0
        }}
      >
        <InvoiceDocumentRenderer
          invoice={exportJob.invoice}
          businessSnapshot={exportJob.businessSnapshot}
          payments={exportJob.payments}
          template={exportJob.template}
          accentColor={exportJob.accentColor}
          exportMode={exportJob.exportMode}
        />
      </div>
    </div>
  ) : null;

  return { downloadVisualPdf, pdfExportPortal };
};
