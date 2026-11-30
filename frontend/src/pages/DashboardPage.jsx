import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Table, Thead, Tbody, Tr, Th, Td } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';

const DashboardPage = () => {
  const { user, business } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const res = await api.get('/dashboard/summary');
        setData(res.data.data);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [user?._id]);

  const handleDownloadPdf = async (invoice) => {
    try {
      setDownloadingId(invoice._id);

      const res = await api.get(`/invoices/${invoice._id}/pdf`, {
        responseType: 'blob'
      });

      const rawData = res.data;

      if (rawData.type === 'application/json') {
        const text = await rawData.text();
        const errorData = JSON.parse(text);
        throw new Error(errorData.error || errorData.message || 'Failed to download PDF');
      }

      let filename = `Invoice-${invoice.invoiceNumber || invoice._id}.pdf`;
      const disposition = res.headers?.['content-disposition'];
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
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();

      setTimeout(() => {
        if (a.parentNode) {
          a.parentNode.removeChild(a);
        }
        window.URL.revokeObjectURL(url);
      }, 1000);
    } catch (err) {
      alert(err.message || 'Error downloading PDF');
    } finally {
      setDownloadingId(null);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'W';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const renderKPIs = () => {
    if (!data) return null;
    const { kpis } = data;

    const salesNum = Number(kpis.salesTotal) || 0;
    const paidNum = Number(kpis.paidTotal) || 0;
    const outstandingNum = Number(kpis.outstandingAmount) || 0;
    const taxNum = Number(kpis.taxTotal) || 0;
    const collectionPercent = salesNum > 0 ? Math.min(100, Math.round((paidNum / salesNum) * 100)) : 100;
    const taxSharePercent = salesNum > 0 ? Math.min(100, Math.round((taxNum / salesNum) * 100)) : 0;

    const metrics = [
      {
        label: 'Monthly Sales',
        value: formatCurrency(kpis.salesTotal),
        subtext: `${kpis.invoiceCount} ${kpis.invoiceCount === 1 ? 'Invoice' : 'Invoices'} issued`,
        accentBar: 'from-indigo-500 to-violet-500',
        badgeColor: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
        iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
        progress: 100,
        progressColor: 'bg-indigo-500',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
      {
        label: 'Collected Payments',
        value: formatCurrency(kpis.paidTotal),
        subtext: `${collectionPercent}% realization rate`,
        accentBar: 'from-emerald-500 to-teal-500',
        badgeColor: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
        iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
        progress: collectionPercent,
        progressColor: 'bg-emerald-500',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
      {
        label: 'Outstanding Balance',
        value: formatCurrency(kpis.outstandingAmount),
        subtext: outstandingNum > 0 ? 'Pending receivables' : 'All bills settled',
        accentBar: outstandingNum > 0 ? 'from-amber-500 to-orange-500' : 'from-slate-300 to-slate-400',
        badgeColor: outstandingNum > 0 ? 'bg-amber-50 text-amber-800 ring-amber-200/80' : 'bg-slate-100 text-slate-600 ring-slate-200',
        iconBg: outstandingNum > 0 ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-slate-50 text-slate-500 border-slate-200',
        valueClass: outstandingNum > 0 ? 'text-amber-900' : 'text-slate-900',
        progress: salesNum > 0 ? Math.min(100, Math.round((outstandingNum / salesNum) * 100)) : 0,
        progressColor: outstandingNum > 0 ? 'bg-amber-500' : 'bg-slate-300',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ),
      },
      {
        label: 'GST Collected',
        value: formatCurrency(kpis.taxTotal),
        subtext: `${taxSharePercent}% of monthly sales`,
        accentBar: 'from-sky-500 to-cyan-500',
        badgeColor: 'bg-sky-50 text-sky-700 ring-sky-200/80',
        iconBg: 'bg-sky-50 text-sky-600 border-sky-100',
        progress: taxSharePercent,
        progressColor: 'bg-sky-500',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
        ),
      },
    ];

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((m, idx) => (
          <div
            key={idx}
            className="group relative bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] hover:shadow-[0_4px_16px_rgba(15,23,42,0.07)] hover:border-slate-300/90 transition-all duration-200 overflow-hidden p-5 flex flex-col justify-between"
          >
            {/* Top gradient accent hairline */}
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${m.accentBar} opacity-85`} />

            <div className="flex items-start justify-between mb-4">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500">
                {m.label}
              </span>
              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${m.iconBg}`}>
                {m.icon}
              </div>
            </div>

            <div>
              <p className={`text-2xl font-extrabold tracking-tight tabular-nums ${m.valueClass || 'text-slate-900'}`}>
                {m.value}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset ${m.badgeColor}`}>
                  {m.subtext}
                </span>
              </div>

              {/* Micro visualization track */}
              <div className="mt-3 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${m.progressColor}`}
                  style={{ width: `${Math.max(4, m.progress)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderCashflowVisualizer = () => {
    if (!data) return null;
    const { kpis } = data;
    const salesNum = Number(kpis.salesTotal) || 0;
    const paidNum = Number(kpis.paidTotal) || 0;
    const outstandingNum = Number(kpis.outstandingAmount) || 0;
    const taxNum = Number(kpis.taxTotal) || 0;

    if (salesNum <= 0) return null;

    const paidPct = Math.min(100, Math.round((paidNum / salesNum) * 100));
    const pendingPct = Math.max(0, 100 - paidPct);

    return (
      <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-600" />
              <span>Monthly Cashflow &amp; Receivables Mix</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Collected settlements vs. outstanding dues and embedded tax component
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span className="font-semibold text-slate-700">Collected ({paidPct}%)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              <span className="font-semibold text-slate-700">Pending ({pendingPct}%)</span>
            </div>
            <Link to="/reports/sales" className="text-indigo-600 hover:text-indigo-800 font-semibold">
              Full Analytics &rarr;
            </Link>
          </div>
        </div>

        {/* Stacked Bar */}
        <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden flex p-0.5 border border-slate-200/70">
          {paidPct > 0 && (
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
              style={{ width: `${paidPct}%` }}
              title={`Collected: ${formatCurrency(paidNum)}`}
            />
          )}
          {pendingPct > 0 && (
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-orange-400 rounded-full transition-all duration-500 ml-0.5"
              style={{ width: `${Math.max(2, pendingPct)}%` }}
              title={`Pending: ${formatCurrency(outstandingNum)}`}
            />
          )}
        </div>

        <div className="grid grid-cols-3 gap-4 mt-4 pt-3.5 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-400 font-medium block">Realized Inflows</span>
            <span className="font-mono font-bold text-emerald-700 text-sm tabular-nums mt-0.5 block">
              {formatCurrency(paidNum)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 font-medium block">Receivables Aging</span>
            <span className="font-mono font-bold text-amber-700 text-sm tabular-nums mt-0.5 block">
              {formatCurrency(outstandingNum)}
            </span>
          </div>
          <div className="text-right sm:text-left">
            <span className="text-slate-400 font-medium block">GST Tax Component</span>
            <span className="font-mono font-bold text-indigo-700 text-sm tabular-nums mt-0.5 block">
              {formatCurrency(taxNum)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderPaymentReminders = () => {
    if (!data) return null;
    const reminders = data.overdueReminders || [];
    if (reminders.length === 0) return null;

    const totalBalance = data.kpis?.overdueRemindersBalance || '0.00';

    return (
      <div className="bg-white rounded-2xl border border-amber-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(245,158,11,0.06)] overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-amber-50/90 to-orange-50/40 border-b border-amber-200/70 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-300/60 text-amber-700 flex items-center justify-center shrink-0">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Payment Recovery &amp; Reminders</h3>
                <Badge variant="warning" size="xs" dot>
                  {reminders.length} Unpaid
                </Badge>
              </div>
              <p className="text-xs text-amber-900/70 mt-0.5">Invoices unsettled for 7+ days requiring follow-up</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-amber-950 bg-white px-3 py-1 rounded-xl border border-amber-200 shadow-2xs tabular-nums">
              {formatCurrency(totalBalance)} Due
            </span>
            <Link
              to="/invoices"
              className="text-xs font-bold text-amber-900 hover:text-amber-950 hover:underline"
            >
              View All &rarr;
            </Link>
          </div>
        </div>

        <Table containerClassName="border-0 shadow-none rounded-none">
          <Thead>
            <Tr hover={false}>
              <Th>Invoice #</Th>
              <Th>Customer</Th>
              <Th>Age</Th>
              <Th>Status</Th>
              <Th align="right">Balance Due</Th>
              <Th align="right">Action</Th>
            </Tr>
          </Thead>
          <Tbody>
            {reminders.map((r) => {
              const cleanPhone = r.customerPhone ? String(r.customerPhone).replace(/\D/g, '') : '';
              const waNumber = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

              const storeName = business?.name || user?.businessName || 'Our Store';
              const invoiceNum = r.invoiceNumber || 'INV';
              const verCode = r.verificationCode;

              const isLocal = typeof window !== 'undefined' && (
                window.location.hostname === 'localhost' ||
                window.location.hostname === '127.0.0.1' ||
                window.location.hostname === '[::1]'
              );
              const publicDomain = isLocal
                ? 'https://billflow-frontend-xsox.onrender.com'
                : window.location.origin;

              const receiptUrl = verCode
                ? `${publicDomain}/verify/${encodeURIComponent(invoiceNum)}?code=${encodeURIComponent(verCode)}`
                : `${publicDomain}/verify/${encodeURIComponent(invoiceNum)}`;

              const waMessage =
`*PAYMENT REMINDER*

Dear *${r.customerName}*,

Greetings from *${storeName}*!

This is a courteous reminder regarding your pending balance for Invoice *#${invoiceNum}*.

*Invoice Summary:*
• *Invoice Date:* ${formatDate(r.date)}
• *Total Bill:* ${formatCurrency(r.grandTotal)}
• *Amount Paid:* ${formatCurrency(r.paidAmount)}
• *Outstanding Balance Due:* *${formatCurrency(r.balanceDue)}*
• *Pending Duration:* ${r.daysElapsed} days

*Official Receipt & Payment Details:*
${receiptUrl}

Kindly arrange the payment at your earliest convenience via UPI, Cash, Card, or Net Banking.

_If you have already processed this payment, please disregard this message._

Thank you for your business!
*${storeName}*`;

              const waText = encodeURIComponent(waMessage);

              return (
                <Tr key={r._id} className="hover:bg-amber-50/30">
                  <Td className="font-semibold text-slate-900 font-mono text-xs">
                    <Link
                      to={`/invoices/${r._id}`}
                      className="text-indigo-600 hover:text-indigo-900 font-bold"
                    >
                      {r.invoiceNumber || 'Invoice'}
                    </Link>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-900 text-sm truncate max-w-[160px]">
                        {r.customerName}
                      </span>
                      {cleanPhone.length >= 10 && (
                        <a
                          href={`https://wa.me/${waNumber}?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200 font-semibold transition-colors"
                          title="Send WhatsApp payment reminder"
                        >
                          <svg className="w-3 h-3 fill-current text-emerald-600" viewBox="0 0 24 24">
                            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
                          </svg>
                          WhatsApp
                        </a>
                      )}
                    </div>
                    {r.customerPhone && (
                      <span className="text-[11px] font-mono text-slate-500 block mt-0.5">
                        {r.customerPhone}
                      </span>
                    )}
                  </Td>
                  <Td>
                    <Badge variant="danger" size="xs">
                      {r.daysElapsed}d overdue
                    </Badge>
                  </Td>
                  <Td>
                    <Badge
                      status={r.status === 'Partially Paid' ? 'warning' : 'danger'}
                      size="sm"
                      dot
                    >
                      {r.status}
                    </Badge>
                  </Td>
                  <Td align="right">
                    <span className="text-sm font-mono font-bold text-rose-700 tabular-nums">
                      {formatCurrency(r.balanceDue)}
                    </span>
                  </Td>
                  <Td align="right">
                    <Link
                      to={`/invoices/${r._id}`}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-indigo-600 rounded-xl shadow-2xs transition-colors whitespace-nowrap"
                    >
                      Settle &rarr;
                    </Link>
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </div>
    );
  };

  const renderRecentInvoices = () => {
    if (!data) return null;
    const invoices = data.recentInvoices || [];

    if (invoices.length === 0) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3.5">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-900">No Invoices Issued Yet</h3>
          <p className="text-xs text-slate-500 mt-1 mb-5 max-w-xs mx-auto">Issue your first GST-compliant or counter sale invoice to populate live metrics.</p>
          <Link to="/invoices/new">
            <Button size="sm">Create First Invoice</Button>
          </Link>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight">Recent Invoices</h3>
            <p className="text-xs text-slate-500 mt-0.5">Latest customer billings &amp; settlement status</p>
          </div>
          <Link
            to="/invoices"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 group px-2.5 py-1 rounded-lg hover:bg-indigo-50 transition-colors"
          >
            <span>View All</span>
            <span className="group-hover:translate-x-0.5 transition-transform">&rarr;</span>
          </Link>
        </div>

        <Table containerClassName="border-0 shadow-none rounded-none">
          <Thead>
            <Tr hover={false}>
              <Th>Invoice #</Th>
              <Th>Customer</Th>
              <Th>Date</Th>
              <Th>Status</Th>
              <Th align="right">Amount</Th>
              <Th align="right">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {invoices.map((invoice) => {
              let statusBadge = 'default';
              if (invoice.status === 'Paid') statusBadge = 'success';
              else if (invoice.status === 'Partially Paid') statusBadge = 'warning';
              else if (invoice.status === 'Unpaid') statusBadge = 'info';
              else if (invoice.status === 'Overdue' || invoice.status === 'Cancelled') statusBadge = 'danger';

              const customerName = invoice.customerSnapshot?.name || 'Walk-in Customer';

              return (
                <Tr key={invoice._id}>
                  <Td className="font-semibold text-slate-900 font-mono text-xs whitespace-nowrap">
                    <Link
                      to={`/invoices/${invoice._id}`}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-800 hover:text-indigo-700 font-bold border border-slate-200/70 transition-colors whitespace-nowrap"
                    >
                      {invoice.invoiceNumber || 'DRAFT'}
                    </Link>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-7.5 h-7.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                        {getInitials(customerName)}
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 text-sm block truncate max-w-[165px]">
                          {customerName}
                        </span>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-slate-500 text-xs whitespace-nowrap">
                    {formatDate(invoice.date)}
                  </Td>
                  <Td>
                    <Badge status={statusBadge} size="sm" dot>
                      {invoice.status}
                    </Badge>
                  </Td>
                  <Td align="right" className="font-mono font-bold text-slate-900 tabular-nums text-sm">
                    {formatCurrency(invoice.summary?.grandTotal || 0)}
                  </Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/invoices/${invoice._id}`}
                        className="text-xs font-semibold text-slate-700 hover:text-indigo-700 px-2.5 py-1 rounded-lg hover:bg-indigo-50 transition-colors"
                      >
                        View
                      </Link>
                      {invoice.status === 'Draft' ? (
                        <Link
                          to={`/invoices/new?edit=${invoice._id}`}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-900 px-2.5 py-1 rounded-lg hover:bg-sky-50 transition-colors"
                        >
                          Edit
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(invoice)}
                          disabled={downloadingId === invoice._id}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 px-2.5 py-1 rounded-lg hover:bg-emerald-50 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {downloadingId === invoice._id ? '...' : 'PDF'}
                        </button>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </div>
    );
  };

  const renderSidePanel = () => {
    if (!data) return null;
    const { kpis } = data;

    const quickLinks = [
      {
        title: 'New Fast Invoice',
        desc: 'Counter or B2B bill',
        to: '/invoices/new',
        iconBg: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
        ),
      },
      {
        title: 'Stock Control',
        desc: 'Counts & movements',
        to: '/inventory',
        iconBg: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        ),
      },
      {
        title: 'Customers',
        desc: 'GSTIN & ledger info',
        to: '/customers',
        iconBg: 'bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        title: 'GST Filings',
        desc: 'GSTR-1 & tax reports',
        to: '/reports/gst',
        iconBg: 'bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white',
        icon: (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        ),
      },
    ];

    const hasStockAlert = (kpis.lowStockCount || 0) > 0 || (kpis.outOfStockCount || 0) > 0;

    return (
      <div className="space-y-5">
        {/* Quick Actions Bento */}
        <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Quick Workflows</h3>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Shortcuts</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {quickLinks.map((link, idx) => (
              <Link
                key={idx}
                to={link.to}
                className="group p-3 rounded-xl border border-slate-200/70 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex flex-col justify-between gap-2.5"
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${link.iconBg}`}>
                  {link.icon}
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 block group-hover:text-indigo-700 transition-colors">
                    {link.title}
                  </span>
                  <span className="text-[11px] text-slate-400 block truncate mt-0.5">{link.desc}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Inventory Health Widget */}
        <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] p-5">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Inventory Health</h3>
            <Badge variant={hasStockAlert ? 'warning' : 'success'} size="xs" dot>
              {hasStockAlert ? 'Attention' : 'Optimal'}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/inventory"
              className="p-3.5 rounded-xl border border-amber-200/60 bg-amber-50/25 hover:bg-amber-50/60 transition-all flex flex-col justify-between"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Low Stock</span>
              <div className="flex items-baseline justify-between mt-1.5">
                <span className="text-xl font-extrabold text-amber-800 tabular-nums">
                  {kpis.lowStockCount || 0}
                </span>
                <span className="text-[10.5px] font-medium text-amber-700/70">SKUs</span>
              </div>
            </Link>

            <Link
              to="/inventory"
              className="p-3.5 rounded-xl border border-rose-200/60 bg-rose-50/25 hover:bg-rose-50/60 transition-all flex flex-col justify-between"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Out of Stock</span>
              <div className="flex items-baseline justify-between mt-1.5">
                <span className="text-xl font-extrabold text-rose-700 tabular-nums">
                  {kpis.outOfStockCount || 0}
                </span>
                <span className="text-[10.5px] font-medium text-rose-700/70">SKUs</span>
              </div>
            </Link>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Stock &amp; audit logs</span>
            <Link to="/inventory" className="font-bold text-indigo-600 hover:text-indigo-800">
              Manage Stock &rarr;
            </Link>
          </div>
        </div>

        {/* Workspace Compliance Card */}
        <div className="bg-gradient-to-br from-slate-900 to-indigo-950 rounded-2xl p-5 text-white shadow-md border border-slate-800 relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-300">
                Document Trust Authority
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </div>
            <h4 className="text-sm font-bold tracking-tight">SHA-256 Invoice Verification</h4>
            <p className="text-xs text-slate-300/80 mt-1 leading-relaxed">
              {business?.gstin
                ? `Active GSTIN ${business.gstin}. Bills include digital signature seals & QR verification.`
                : 'Complete your GSTIN and stamp in Business Profile for B2B compliance.'}
            </p>
            <div className="mt-4 flex items-center gap-3">
              <Link
                to="/business-profile"
                className="text-xs font-bold text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg border border-white/15 transition-colors"
              >
                Profile Settings
              </Link>
              <Link
                to="/verify"
                className="text-xs font-semibold text-indigo-300 hover:text-white transition-colors"
              >
                Open Portal ↗
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Spinner size="lg" />
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Loading workspace...</p>
      </div>
    );
  }

  const currentDateFormatted = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  return (
    <div className="space-y-6 pb-8">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center flex-wrap gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {getGreeting()}, {user?.name ? user.name.split(' ')[0] : 'Workspace'}
            </h1>
            <Badge variant="purple" size="sm" dot pulse>
              {currentDateFormatted}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Real-time financial performance, collections velocity, and store inventory control for <strong className="font-semibold text-slate-700">{business?.name || 'your store'}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <Link to="/reports" className="hidden sm:inline-flex">
            <Button variant="secondary" size="md">
              View Reports
            </Button>
          </Link>
          <Link to="/invoices/new" className="flex-1 sm:flex-initial">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              leftIcon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 4v16m8-8H4" />
                </svg>
              }
            >
              Create Invoice
            </Button>
          </Link>
        </div>
      </div>

      {error ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-2xl text-sm flex items-center justify-between">
          <span>{error}</span>
          <Button variant="danger" size="sm" onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* Hero KPI Grid */}
          {renderKPIs()}

          {/* Cashflow Composition Visual Bar */}
          {renderCashflowVisualizer()}

          {/* 2-Column Responsive Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6">
              {renderPaymentReminders()}
              {renderRecentInvoices()}
            </div>

            <div className="lg:col-span-1">
              {renderSidePanel()}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
