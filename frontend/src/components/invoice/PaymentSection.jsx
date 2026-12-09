import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { formatCurrency, getTodayLocalDate, toLocalIsoDateTime } from '../../utils/formatters';
import { formatApiError } from '../../utils/apiError';
import Button from '../ui/Button';
import Badge from '../ui/Badge';

const PaymentSection = ({ invoice, onPaymentSuccess }) => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Payment Form State
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('UPI');
  const [paymentDate, setPaymentDate] = useState(getTodayLocalDate());
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isFinalSettlement, setIsFinalSettlement] = useState(false);
  const [settlementReason, setSettlementReason] = useState('Customer Verbal Negotiation / Agreed Discount');

  const fetchPayments = async () => {
    try {
      const res = await api.get(`/invoices/${invoice._id}/payments`);
      setPayments(res.data.data.payments);
    } catch (err) {
      console.error('Failed to load payments', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (invoice && invoice._id) {
      fetchPayments();
    }
  }, [invoice?._id]);

  const balanceDueNum = parseFloat(invoice.paymentStatus?.balanceDue || 0);
  const enteredAmountNum = parseFloat(amount || 0);
  const isPayingFullBalance =
    balanceDueNum > 0 &&
    amount !== '' &&
    !isNaN(enteredAmountNum) &&
    enteredAmountNum >= (balanceDueNum - 0.009);
  const canOfferFinalSettlement = balanceDueNum > 0 && !isPayingFullBalance;
  const effectiveFinalSettlement = isFinalSettlement && canOfferFinalSettlement;
  const calculatedWaiver = effectiveFinalSettlement && balanceDueNum >= enteredAmountNum
    ? Math.max(0, balanceDueNum - enteredAmountNum).toFixed(2)
    : '0.00';

  const openStandardPayment = () => {
    setAmount('');
    setMethod('UPI');
    setPaymentDate(getTodayLocalDate());
    setIsFinalSettlement(false);
    setSettlementReason('Customer Verbal Negotiation / Agreed Discount');
    setReferenceNumber('');
    setNotes('');
    setError('');
    setShowForm(true);
  };

  const openQuickWaiver = () => {
    setAmount('0');
    setMethod('Settlement Discount');
    setPaymentDate(getTodayLocalDate());
    setIsFinalSettlement(true);
    setSettlementReason('Round-off / Decimal adjustment');
    setReferenceNumber('');
    setNotes(`Waived remaining ${formatCurrency(balanceDueNum)} balance as agreed verbal settlement`);
    setError('');
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const idempotencyKey = crypto.randomUUID();

    try {
      await api.post(`/invoices/${invoice._id}/payments`, {
        amount: String(amount || 0).trim(),
        method,
        paymentDate: toLocalIsoDateTime(paymentDate),
        referenceNumber: referenceNumber || undefined,
        notes: notes || undefined,
        isFinalSettlement: effectiveFinalSettlement,
        settlementReason: effectiveFinalSettlement ? settlementReason : undefined
      }, {
        headers: {
          'X-Idempotency-Key': idempotencyKey
        }
      });

      setShowForm(false);
      setAmount('');
      setReferenceNumber('');
      setNotes('');
      setIsFinalSettlement(false);

      fetchPayments();
      if (onPaymentSuccess) {
        onPaymentSuccess();
      }
    } catch (err) {
      console.error('Payment error', err);
      setError(formatApiError(err, 'Failed to record payment'));
    } finally {
      setSubmitting(false);
    }
  };

  const isEligibleForPayment = ['Unpaid', 'Partially Paid', 'Overdue'].includes(invoice.status);

  return (
    <div className="print:hidden">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5">
        <div>
          <h3 className="text-base font-bold text-slate-900 tracking-tight">Payment &amp; Settlement Ledger</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Record payments, round-offs, or agreed verbal settlement discounts to close invoices.
          </p>
        </div>

        {isEligibleForPayment && !showForm && (
          <div className="flex flex-wrap items-center gap-2">
            {balanceDueNum > 0 && balanceDueNum <= 500 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                id="quick-waive-btn"
                onClick={openQuickWaiver}
                className="border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100"
                title="Waive small balance/paise and mark invoice as Paid"
                leftIcon={
                  <svg className="w-3.5 h-3.5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0114 0z" />
                  </svg>
                }
              >
                Waive Remaining ({formatCurrency(balanceDueNum)})
              </Button>
            )}

            <Button
              id="record-payment-btn"
              size="sm"
              onClick={openStandardPayment}
              leftIcon={
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 4v16m8-8H4" />
                </svg>
              }
            >
              Record Payment
            </Button>
          </div>
        )}
      </div>

      {invoice.status === 'Cancelled' && (
        <div className="mb-4 bg-rose-50 border border-rose-200/90 text-rose-900 text-xs p-3.5 rounded-xl flex items-start gap-2.5">
          <svg className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
          </svg>
          <div>
            <span className="font-bold block">Invoice Cancelled — No Payment Due</span>
            {invoice.cancellationReason && (
              <span className="text-rose-700 mt-0.5 block">Reason: {invoice.cancellationReason}</span>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold p-3.5 rounded-xl flex items-center gap-2">
          <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="mb-8 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-4 pb-3 border-b border-slate-100">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Record Payment &amp; Settlement</h4>
              <p className="text-xs text-slate-500">Collect balance or mark agreed verbal settlement</p>
            </div>
            <div className="sm:text-right">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Current Balance</span>
              <span className="text-base font-extrabold text-slate-900 font-mono tabular-nums">
                {formatCurrency(balanceDueNum)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-y-4 gap-x-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Amount Received (₹) *
              </label>
              <input
                id="payment-amount-input"
                type="number"
                step="0.01"
                min="0"
                max={balanceDueNum}
                required
                value={amount}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  const nextNum = parseFloat(nextVal);
                  setAmount(nextVal);
                  if (balanceDueNum > 0 && nextVal !== '' && !isNaN(nextNum) && nextNum >= (balanceDueNum - 0.009)) {
                    setIsFinalSettlement(false);
                  }
                }}
                placeholder="0.00"
                className="block w-full h-10 border border-slate-200 rounded-xl py-2 px-3.5 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 text-sm bg-white font-mono font-bold"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Outstanding: <strong className="text-slate-800 font-mono">{formatCurrency(balanceDueNum)}</strong>
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Payment Date *</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="block w-full h-10 border border-slate-200 rounded-xl py-2 px-3.5 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Payment Method *</label>
              <select
                id="payment-method-select"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="block w-full h-10 border border-slate-200 rounded-xl py-2 px-3.5 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 text-sm bg-white"
              >
                <option value="UPI">UPI (Google Pay, PhonePe, Paytm)</option>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="Cheque">Cheque</option>
                <option value="Settlement Discount">Settlement Discount (Waiver)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Reference / UTR / Txn ID</label>
              <input
                id="payment-ref-input"
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="UPI ref, Cheque no., or Receipt"
                className="block w-full h-10 border border-slate-200 rounded-xl py-2 px-3.5 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 text-sm bg-white"
              />
            </div>

            {/* FULL & FINAL SETTLEMENT CHECKBOX (Hidden when paying full remaining balance) */}
            {canOfferFinalSettlement && (
              <div className="sm:col-span-2 bg-indigo-50/80 border border-indigo-200/90 rounded-xl p-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    id="final-settlement-checkbox"
                    checked={effectiveFinalSettlement}
                    onChange={(e) => setIsFinalSettlement(e.target.checked)}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-indigo-300 rounded mt-0.5 cursor-pointer"
                  />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-indigo-950 block">
                      Mark as Full &amp; Final Settlement (Agreed Verbal Discount / Round-off)
                    </span>
                    <span className="text-[11px] text-indigo-800/80 block mt-0.5 leading-snug">
                      Enable this if the customer negotiated an agreed lower payment or to waive remaining paise. The remaining balance will be recorded as a settlement waiver and the invoice status will become <strong>PAID</strong>.
                    </span>
                  </div>
                </label>

                {effectiveFinalSettlement && (
                  <div className="mt-3.5 pt-3.5 border-t border-indigo-200/80 space-y-3">
                    <div className="bg-white rounded-xl p-3.5 border border-indigo-100 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block text-[11px]">Agreed Collection:</span>
                        <span className="font-bold text-slate-900 font-mono text-sm">
                          {formatCurrency(amount || 0)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Waived / Settlement Discount:</span>
                        <span className="font-bold text-amber-700 font-mono text-sm">
                          {formatCurrency(calculatedWaiver)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Invoice Outcome:</span>
                        <span className="font-bold text-emerald-700 text-sm">₹0.00 Balance (PAID)</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-indigo-950 mb-1.5">
                        Reason for Settlement Discount
                      </label>
                      <select
                        value={settlementReason}
                        onChange={(e) => setSettlementReason(e.target.value)}
                        className="block w-full h-10 border border-indigo-200 rounded-xl py-2 px-3 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
                      >
                        <option value="Customer Verbal Negotiation / Agreed Discount">Customer Verbal Negotiation / Agreed Discount</option>
                        <option value="Round-off / Decimal adjustment">Round-off / Decimal adjustment (paise / negligible amount)</option>
                        <option value="Goodwill / Regular Customer Discount">Goodwill / Regular Customer Discount</option>
                        <option value="Bad Debt / Balance Write-off">Bad Debt / Balance Write-off</option>
                        <option value="Custom Negotiation">Custom Note</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Notes / Remarks</label>
              <input
                id="payment-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional remark (e.g. customer paid cash on delivery)"
                className="block w-full h-10 border border-slate-200 rounded-xl py-2 px-3.5 focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 text-sm bg-white"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-end items-center gap-2.5 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button
              id="payment-submit-btn"
              type="submit"
              size="sm"
              loading={submitting}
              disabled={submitting || (!isFinalSettlement && (!amount || parseFloat(amount) <= 0))}
            >
              {submitting ? 'Recording...' : (isFinalSettlement ? 'Confirm Final Settlement' : 'Save Payment')}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-slate-500 text-xs">Loading payments...</p>
      ) : payments.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
          <ul className="divide-y divide-slate-100">
            {payments.map((payment) => (
              <li key={payment._id} className="p-4 hover:bg-slate-50/60 transition">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                      {formatCurrency(payment.amount)}
                    </span>
                    <Badge
                      variant={payment.method === 'Settlement Discount' ? 'warning' : 'neutral'}
                      size="xs"
                    >
                      {payment.method}
                    </Badge>
                    {payment.isFinalSettlement && (
                      <Badge variant="success" size="xs" dot>
                        Full &amp; Final Settlement
                      </Badge>
                    )}
                  </div>

                  <span className="text-xs font-medium text-slate-500">
                    {new Date(payment.paymentDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                </div>

                {(payment.referenceNumber || payment.notes || (payment.isFinalSettlement && Number(payment.settlementDiscount) > 0)) && (
                  <div className="mt-2.5 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    {payment.isFinalSettlement && Number(payment.settlementDiscount) > 0 && (
                      <span className="font-semibold text-amber-800">
                        Settlement Waiver / Discount: {formatCurrency(payment.settlementDiscount)}
                      </span>
                    )}
                    {payment.referenceNumber && (
                      <span className="font-mono text-slate-600">Ref: {payment.referenceNumber}</span>
                    )}
                    {payment.notes && (
                      <span className="text-slate-700 italic">&ldquo;{payment.notes}&rdquo;</span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 text-center text-slate-500 text-xs">
          No payments recorded against this invoice yet.
        </div>
      )}
    </div>
  );
};

export default PaymentSection;
