import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { formatCurrency } from '../../utils/formatters';

/**
 * Computes exact dynamic NPCI UPI payload and renders a crisp "Scan & Pay" QR badge.
 * Uses pending balanceDue on unpaid/partial invoices, grandTotal on drafts/unpaid without partials,
 * and omits `am` (static VPA merchant QR) once settled/paid.
 */
const UpiQrCode = ({
  upiId,
  payeeName,
  invoice = {},
  variant = 'card', // 'card' | 'classic' | 'thermal'
}) => {
  const cleanUpi = (upiId || '').trim();
  const [qrDataUrl, setQrDataUrl] = useState('');

  const balanceDue = Number(invoice?.paymentStatus?.balanceDue);
  const grandTotal = Number(invoice?.summary?.grandTotal);
  const isPaid = invoice?.status === 'Paid';

  let payableAmount = 0;
  if (!isPaid) {
    if (!Number.isNaN(balanceDue) && balanceDue > 0) {
      payableAmount = balanceDue;
    } else if (!Number.isNaN(grandTotal) && grandTotal > 0) {
      payableAmount = grandTotal;
    }
  }

  useEffect(() => {
    if (!cleanUpi) return;

    const params = new URLSearchParams();
    params.set('pa', cleanUpi);
    if (payeeName?.trim()) params.set('pn', payeeName.trim());
    params.set('cu', 'INR');
    if (payableAmount > 0) {
      params.set('am', payableAmount.toFixed(2));
    }
    if (invoice?.invoiceNumber) {
      params.set('tn', `Invoice ${invoice.invoiceNumber}`);
    }

    const upiUri = `upi://pay?${params.toString()}`;
    QRCode.toDataURL(upiUri, {
      width: variant === 'thermal' ? 92 : 84,
      margin: 0,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [cleanUpi, payeeName, payableAmount, invoice?.invoiceNumber, variant]);

  if (!cleanUpi || !qrDataUrl) return null;

  if (variant === 'thermal') {
    return (
      <div className="mt-1.5 pt-1.5 border-t border-dotted border-slate-300 flex flex-col items-center text-center">
        <img
          src={qrDataUrl}
          alt="Scan and Pay via UPI"
          className="w-16 h-16 bg-white p-0.5 border border-slate-300"
        />
        <span className="text-[9px] font-black uppercase tracking-wider text-slate-900 mt-1">
          {payableAmount > 0 ? `Scan & Pay ${formatCurrency(payableAmount)}` : 'Scan & Pay via UPI'}
        </span>
        <span className="text-[8.5px] text-slate-600">{cleanUpi}</span>
      </div>
    );
  }

  return (
    <div
      className={`shrink-0 flex flex-col items-center justify-center text-center bg-white p-1.5 ${
        variant === 'classic'
          ? 'border border-slate-300'
          : 'rounded-lg border border-slate-200/90 shadow-2xs'
      }`}
    >
      <img
        src={qrDataUrl}
        alt="Scan and Pay via UPI"
        className="w-14 h-14 object-contain"
      />
      <span className="text-[8.5px] print:text-[7.5px] font-extrabold uppercase tracking-tight text-slate-800 mt-1 leading-none">
        {payableAmount > 0 ? `Pay ${formatCurrency(payableAmount)}` : 'Scan & Pay'}
      </span>
      <span className="text-[7.5px] font-mono text-slate-500 mt-0.5 leading-none max-w-[78px] truncate" title={cleanUpi}>
        UPI
      </span>
    </div>
  );
};

export default UpiQrCode;
