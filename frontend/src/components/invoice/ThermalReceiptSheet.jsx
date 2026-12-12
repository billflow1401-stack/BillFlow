import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { formatCurrency, formatDate } from '../../utils/formatters';
import UpiQrCode from './UpiQrCode';

/**
 * Compact Thermal (80mm) POS Receipt Layout
 * Clean monospace counter receipt adhering to GST Rule-46 visibility rules and digital QR verification.
 */
const ThermalReceiptSheet = ({
  businessSnapshot = {},
  invoice = {},
  payments = [],
  showPaymentStatus = true,
  showPaymentBreakdown = true,
  showPaymentHistory = false,
  exportMode = null,
  isExporting = false,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState('');

  const customer = invoice.customerSnapshot || {};
  const summary = invoice.summary || {};
  const paymentStatus = invoice.paymentStatus || {};
  const items = invoice.items || [];

  const isRegistered = invoice.billingMode === 'GST-Registered' || Boolean(customer.gstin);
  const pos = invoice.placeOfSupply || customer.placeOfSupply || customer.state || '';
  const posCode = invoice.placeOfSupplyStateCode || customer.placeOfSupplyStateCode;
  const shouldShowPhoneOnBill = Boolean(customer.showPhoneOnInvoice || invoice.showPhoneOnInvoice);
  const isExportActive = Boolean(exportMode || isExporting);

  const invoiceNum = invoice.invoiceNumber
    ? `#${invoice.invoiceNumber}`
    : (invoice._id ? `#${invoice._id.slice(-6).toUpperCase()}` : '#0000');
  const invoiceDate = formatDate(invoice.date || invoice.createdAt || new Date());

  const digitalSig = invoice.digitalSignature || {};
  const verificationCode = digitalSig.verificationCode || `BF-VER-${(invoice.invoiceNumber || 'INV').replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase()}`;

  const addressLine = [
    businessSnapshot.address,
    businessSnapshot.city,
    businessSnapshot.state,
    businessSnapshot.pinCode,
  ].filter(Boolean).join(', ');

  const hasSettlement = Number(paymentStatus.settlementDiscount) > 0;
  const hasPayment = Number(paymentStatus.paidAmount) > 0 || hasSettlement;
  const signerName = businessSnapshot.signature?.signerName || businessSnapshot.ownerName || businessSnapshot.name;

  useEffect(() => {
    const publicUrl = import.meta.env.VITE_PUBLIC_VERIFY_URL;
    let baseOrigin = publicUrl;
    if (!baseOrigin && typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
      const autoIp = (typeof __AUTO_LAN_IP__ !== 'undefined' && __AUTO_LAN_IP__ && __AUTO_LAN_IP__ !== 'localhost')
        ? __AUTO_LAN_IP__
        : import.meta.env.VITE_DEV_LAN_IP;
      if (isLocalhost && autoIp) {
        baseOrigin = `http://${autoIp}:${window.location.port || '5173'}`;
      } else if (isLocalhost) {
        baseOrigin = 'https://billflow-frontend-xsox.onrender.com';
      } else {
        baseOrigin = window.location.origin;
      }
    }
    const verifyUrl = `${baseOrigin || 'http://localhost:5173'}/verify?code=${encodeURIComponent(verificationCode)}`;
    QRCode.toDataURL(verifyUrl, {
      width: 96,
      margin: 0,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [verificationCode]);

  return (
    <div className="w-full max-w-[330px] mx-auto bg-white text-slate-900 font-mono text-[11px] leading-snug py-2 px-1 print:max-w-[76mm] print:p-0">
      {/* Centered Seller Header */}
      <div className="text-center pb-2.5 border-b border-dashed border-slate-400">
        {businessSnapshot.logoUrl && (
          <img
            src={businessSnapshot.logoUrl}
            alt={`${businessSnapshot.name || 'Store'} Logo`}
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="w-11 h-11 object-contain mx-auto mb-1.5 grayscale contrast-125"
          />
        )}
        <h1 className="text-sm font-black uppercase tracking-tight text-slate-950 leading-tight">
          {businessSnapshot.name || 'Business Name'}
        </h1>
        {businessSnapshot.tagline && (
          <p className="text-[9.5px] text-slate-600 mt-0.5 leading-tight">{businessSnapshot.tagline}</p>
        )}
        {addressLine && (
          <p className="text-[9.5px] text-slate-600 mt-1 leading-tight">{addressLine}</p>
        )}
        <div className="mt-1 space-y-0.5 text-[9.5px] text-slate-700">
          {businessSnapshot.phone && <p>Ph: {businessSnapshot.phone}</p>}
          {businessSnapshot.gstin && <p className="font-bold text-slate-900">GSTIN: {businessSnapshot.gstin}</p>}
        </div>
      </div>

      {/* Receipt Title & Meta */}
      <div className="py-2 border-b border-dashed border-slate-400">
        <div className="text-center font-black uppercase tracking-widest text-[11px] mb-1.5">
          *** {invoice.status === 'Draft' ? 'DRAFT BILL' : (isRegistered ? 'TAX INVOICE' : 'RETAIL BILL')} ***
        </div>
        <div className="space-y-0.5 text-[10px]">
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Bill No:</span>
            <span className="font-bold text-slate-950">{invoiceNum}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-600">Date:</span>
            <span className="font-semibold">{invoiceDate}</span>
          </div>
          {pos && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">POS:</span>
              <span className="text-right">{pos}{posCode ? ` (${posCode})` : ''}</span>
            </div>
          )}
          {showPaymentStatus && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">Status:</span>
              <span className="font-bold uppercase">{invoice.status || 'UNPAID'}</span>
            </div>
          )}
        </div>
      </div>

      {/* Customer Block */}
      <div className="py-2 border-b border-dashed border-slate-400 text-[10px]">
        <div className="flex justify-between gap-2">
          <span className="text-slate-600 shrink-0">Customer:</span>
          <span className="font-bold text-right text-slate-950">{customer.name || 'Walk-in / Counter Sale'}</span>
        </div>
        {customer.gstin && (
          <div className="flex justify-between gap-2 mt-0.5">
            <span className="text-slate-600">Cust GSTIN:</span>
            <span className="font-bold">{customer.gstin}</span>
          </div>
        )}
        {customer.phone && (!isExportActive || shouldShowPhoneOnBill) && (
          <div className={`flex justify-between gap-2 mt-0.5 ${!shouldShowPhoneOnBill ? 'print:hidden' : ''}`}>
            <span className="text-slate-600">Phone:</span>
            <span>{customer.phone}</span>
          </div>
        )}
      </div>

      {/* Line Items Header & Rows */}
      <div className="py-2 border-b border-dashed border-slate-400">
        <div className="flex justify-between text-[9.5px] font-bold uppercase text-slate-700 pb-1 border-b border-dotted border-slate-300">
          <span>Item / Qty x Rate</span>
          <span>Total</span>
        </div>
        <div className="divide-y divide-dotted divide-slate-200 mt-1">
          {items.map((item, idx) => {
            const isDeduction = Number(item.unitPrice || 0) < 0 || Number(item.lineTotal || 0) < 0;
            return (
            <div key={idx} className="py-1.5">
              <div className="flex justify-between items-start gap-2">
                <span className="font-bold text-slate-950 leading-tight">
                  {idx + 1}. {item.name}{isDeduction ? ' [DEDUCT]' : ''}
                </span>
                <span className="font-bold text-slate-950 shrink-0 tabular-nums">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
              {item.description && (
                <p className="text-[9px] text-slate-500 pl-3 leading-tight mt-0.5">{item.description}</p>
              )}
              <div className="flex justify-between items-center text-[9.5px] text-slate-600 pl-3 mt-0.5 tabular-nums">
                <span>
                  {item.quantity}{item.unit ? ` ${item.unit}` : ''} x {formatCurrency(item.unitPrice)}
                  {item.discount > 0 ? ` (-${formatCurrency(item.discount)})` : ''}
                </span>
                <span>
                  {item.hsnSac ? `HSN ${item.hsnSac} · ` : ''}{item.gstRate}% GST
                </span>
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* Summary & GST Breakup */}
      <div className="py-2 border-b border-dashed border-slate-400 space-y-1 text-[10px] tabular-nums">
        <div className="flex justify-between text-slate-700">
          <span>Subtotal</span>
          <span>{formatCurrency(summary.subTotal)}</span>
        </div>
        {Number(summary.discountTotal) > 0 && (
          <div className="flex justify-between text-slate-700">
            <span>Discount</span>
            <span>-{formatCurrency(summary.discountTotal)}</span>
          </div>
        )}
        <div className="flex justify-between text-slate-700">
          <span>Taxable Value</span>
          <span>{formatCurrency(summary.taxableTotal)}</span>
        </div>
        {Number(summary.cgstTotal) > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>CGST</span>
            <span>{formatCurrency(summary.cgstTotal)}</span>
          </div>
        )}
        {Number(summary.sgstTotal) > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>SGST</span>
            <span>{formatCurrency(summary.sgstTotal)}</span>
          </div>
        )}
        {Number(summary.igstTotal) > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>IGST</span>
            <span>{formatCurrency(summary.igstTotal)}</span>
          </div>
        )}
        <div className="flex justify-between items-center border-y-2 border-slate-900 py-1.5 my-1 text-xs font-black text-slate-950">
          <span>GRAND TOTAL</span>
          <span>{formatCurrency(summary.grandTotal)}</span>
        </div>

        {showPaymentBreakdown && hasPayment && (
          <div className="space-y-0.5 pt-0.5 text-[10px]">
            <div className="flex justify-between">
              <span>Amount Paid</span>
              <span className="font-bold">{formatCurrency(paymentStatus.paidAmount || 0)}</span>
            </div>
            {hasSettlement && (
              <div className="flex justify-between">
                <span>Settlement Waiver</span>
                <span>-{formatCurrency(paymentStatus.settlementDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold">
              <span>Balance Due</span>
              <span>{formatCurrency(paymentStatus.balanceDue || 0)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Payment Log (if receipt download) */}
      {showPaymentHistory && payments && payments.length > 0 && (
        <div className="py-2 border-b border-dashed border-slate-400 text-[9.5px] space-y-1">
          <div className="font-bold uppercase text-slate-700">Payments Recorded</div>
          {payments.map((p, idx) => (
            <div key={p._id || idx} className="flex justify-between gap-2 tabular-nums">
              <span>{p.method} ({p.paymentDate ? formatDate(p.paymentDate) : '-'})</span>
              <span className="font-bold">{formatCurrency(p.amount)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Bank Info & Dynamic UPI Payment QR (if configured) */}
      {(businessSnapshot.bankDetails?.accountNumber || businessSnapshot.bankDetails?.ifsc || businessSnapshot.bankDetails?.upiId) && (
        <div className="py-2 border-b border-dashed border-slate-400 text-[9px] text-slate-600 text-center space-y-0.5">
          {(businessSnapshot.bankDetails?.accountNumber || businessSnapshot.bankDetails?.ifsc) && (
            <>
              <p className="font-bold uppercase text-slate-800">Bank Transfer Details</p>
              {businessSnapshot.bankDetails?.bankName && <p>{businessSnapshot.bankDetails.bankName}</p>}
              {businessSnapshot.bankDetails?.accountNumber && (
                <p>A/C: {businessSnapshot.bankDetails.accountNumber} · IFSC: {businessSnapshot.bankDetails.ifsc || '-'}</p>
              )}
            </>
          )}
          {businessSnapshot.bankDetails?.upiId && (
            <UpiQrCode
              upiId={businessSnapshot.bankDetails.upiId}
              payeeName={businessSnapshot.bankDetails.accountName || businessSnapshot.name}
              invoice={invoice}
              variant="thermal"
            />
          )}
        </div>
      )}

      {/* Notes / Terms */}
      {(invoice.notes || invoice.terms) && (
        <div className="py-2 border-b border-dashed border-slate-400 text-[9px] text-slate-600 text-center space-y-1">
          {invoice.notes && <p className="whitespace-pre-wrap">{invoice.notes}</p>}
          {invoice.terms && <p className="whitespace-pre-wrap text-slate-500">{invoice.terms}</p>}
        </div>
      )}

      {/* Compact Signature + QR Authentication Footer */}
      <div className="pt-2.5 flex flex-col items-center text-center space-y-2">
        {businessSnapshot.signature?.url && (
          <img
            src={businessSnapshot.signature.url}
            alt="Authorized Signature"
            className="max-h-9 max-w-[120px] object-contain mx-auto"
          />
        )}
        <div className="text-[9.5px]">
          <p className="font-bold text-slate-900">For {businessSnapshot.name || 'Company Name'}</p>
          <p className="text-slate-500">{signerName}</p>
        </div>

        {qrDataUrl && (
          <div className="pt-1 flex flex-col items-center">
            <img src={qrDataUrl} alt="Verify Receipt QR" className="w-16 h-16 border border-slate-200 p-0.5 bg-white" />
            <span className="text-[8.5px] font-bold tracking-wider uppercase text-slate-700 mt-1">
              Scan to Verify · {verificationCode}
            </span>
          </div>
        )}
        <p className="text-[9px] text-slate-500 pt-0.5">Thank you for your business!</p>
      </div>
    </div>
  );
};

export default ThermalReceiptSheet;
