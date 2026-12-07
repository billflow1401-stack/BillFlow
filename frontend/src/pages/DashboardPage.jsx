import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Table, Thead, Tbody, Tr, Th, Td } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';

const CHANNEL_COLORS = [
  'bg-indigo-600',
  'bg-emerald-500',
  'bg-sky-500',
  'bg-amber-500',
  'bg-violet-500',
  'bg-slate-400',
];

const formatCompactINR = (val) => {
  const num = Number(val) || 0;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(num % 10000000 === 0 ? 0 : 1)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(num % 100000 === 0 ? 0 : 1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(num >= 10000 || num % 1000 === 0 ? 0 : 1)}k`;
  return `₹${Math.round(num)}`;
};

const DashboardPage = () => {
  const { user, business } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);
  const [scope, setScope] = useState('month'); // 'month' | 'lifetime'
  const [selectedTrendIdx, setSelectedTrendIdx] = useState(null);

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

  const derived = useMemo(() => {
    if (!data) return null;
    const kpis = data.kpis || {};
    const lifetime = data.lifetimeStats || {};
    const isLifetime = scope === 'lifetime';

    const salesStr = isLifetime ? (lifetime.salesTotal ?? kpis.salesTotal) : kpis.salesTotal;
    const paidStr = isLifetime ? (lifetime.paidTotal ?? kpis.paidTotal) : kpis.paidTotal;
    const outstandingStr = isLifetime ? (lifetime.outstandingAmount ?? kpis.outstandingAmount) : kpis.outstandingAmount;
    const taxStr = isLifetime ? (lifetime.taxTotal ?? kpis.taxTotal) : kpis.taxTotal;
    const invoiceCount = isLifetime ? (lifetime.invoiceCount ?? kpis.invoiceCount ?? 0) : (kpis.invoiceCount ?? 0);

    const salesNum = Number(salesStr) || 0;
    const paidNum = Number(paidStr) || 0;
    const outstandingNum = Number(outstandingStr) || 0;
    const taxNum = Number(taxStr) || 0;
    const lifetimeSalesNum = Number(lifetime.salesTotal) || 0;

    let collectionPct = 0;
    if (salesNum > 0) {
      collectionPct = Math.min(100, Math.round((paidNum / salesNum) * 100));
    } else if (paidNum > 0) {
      collectionPct = 100;
    }

    const avgInvoice = invoiceCount > 0 ? salesNum / invoiceCount : 0;
    const effectiveTaxRate = salesNum > taxNum && taxNum > 0
      ? Math.round((taxNum / (salesNum - taxNum)) * 100)
      : 0;

    const trend = isLifetime
      ? (Array.isArray(data.monthlyTrend) ? data.monthlyTrend : [])
      : (Array.isArray(data.dailyTrend) ? data.dailyTrend : []);
    const isDailyTrend = !isLifetime && trend.length > 10;
    const maxTrendVal = trend.reduce(
      (max, m) => Math.max(max, Number(m.salesTotal) || 0, Number(m.paidTotal) || 0),
      0
    );
    const trendSalesTotal = trend.reduce((sum, m) => sum + (Number(m.salesTotal) || 0), 0);
    const trendPaidTotal = trend.reduce((sum, m) => sum + (Number(m.paidTotal) || 0), 0);

    const paymentMix = Array.isArray(data.paymentMix) ? data.paymentMix : [];
    const totalMixAmount = paymentMix.reduce((sum, ch) => sum + (Number(ch.amount) || 0), 0);

    return {
      kpis,
      lifetime,
      salesStr,
      paidStr,
      outstandingStr,
      taxStr,
      invoiceCount,
      salesNum,
      paidNum,
      outstandingNum,
      taxNum,
      lifetimeSalesNum,
      collectionPct,
      avgInvoice,
      effectiveTaxRate,
      trend,
      isDailyTrend,
      maxTrendVal,
      trendSalesTotal,
      trendPaidTotal,
      paymentMix,
      totalMixAmount
    };
  }, [data, scope]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[55vh] gap-3">
        <Spinner size="lg" />
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Syncing executive workspace...
        </p>
      </div>
    );
  }

  const currentMonthShort = new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date());
  const currentDateFormatted = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'Workspace';
  const draftCount = derived?.lifetime?.draftCount ?? 0;
  const customerCount = derived?.lifetime?.customerCount ?? 0;
  const itemCount = derived?.lifetime?.itemCount ?? 0;
  const settledCount = derived?.lifetime?.settledCount ?? 0;
  const overdueReminders = data?.overdueReminders || [];
  const recentInvoices = data?.recentInvoices || [];
  const lowStockItems = data?.lowStockItems || [];
  const hasStockAlert = (data?.kpis?.lowStockCount || 0) > 0 || (data?.kpis?.outOfStockCount || 0) > 0;

  const latestActiveIdx = derived?.trend?.length
    ? derived.trend.reduceRight(
        (found, m, idx) => (
          found !== -1
            ? found
            : ((Number(m.salesTotal) || 0) > 0 || (Number(m.paidTotal) || 0) > 0 ? idx : -1)
        ),
        -1
      )
    : -1;
  const fallbackTrendIdx = latestActiveIdx !== -1
    ? latestActiveIdx
    : (derived?.trend?.length ? derived.trend.length - 1 : 0);
  const activeTrendIdx = selectedTrendIdx !== null && derived?.trend?.[selectedTrendIdx]
    ? selectedTrendIdx
    : fallbackTrendIdx;
  const inspectedMonth = derived?.trend?.[activeTrendIdx] || null;

  return (
    <div className="space-y-5 sm:space-y-6 pb-10">
      {/* HERO COMMAND HEADER */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-slate-200/90 text-slate-700 shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>Live · {currentDateFormatted}</span>
            </span>

            {business?.gstin ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                GSTIN {business.gstin}
              </span>
            ) : (
              <Link
                to="/business-profile"
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
              >
                Complete GSTIN Profile &rarr;
              </Link>
            )}
          </div>

          <h1 className="text-xl sm:text-[28px] leading-tight font-extrabold tracking-tight text-slate-900">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            <strong className="font-semibold text-slate-700">{business?.name || 'Your store'}</strong>
            {' · '}
            <span>{derived?.lifetime?.invoiceCount ?? recentInvoices.length} issued bills</span>
            {draftCount > 0 && <span> · {draftCount} draft{draftCount === 1 ? '' : 's'}</span>}
            {customerCount > 0 && <span> · {customerCount} customer{customerCount === 1 ? '' : 's'}</span>}
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          {/* Interactive Period Switcher */}
          <div
            className="inline-flex items-center p-1 rounded-xl bg-slate-200/75 border border-slate-200/90 w-full sm:w-auto"
            role="group"
            aria-label="Dashboard metric timeframe"
          >
            <button
              type="button"
              onClick={() => { setScope('month'); setSelectedTrendIdx(null); }}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                scope === 'month'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              This Month ({currentMonthShort})
            </button>
            <button
              type="button"
              onClick={() => { setScope('lifetime'); setSelectedTrendIdx(null); }}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                scope === 'lifetime'
                  ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Time
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Link to="/reports" className="hidden sm:inline-flex">
              <Button variant="secondary" size="md">
                Reports
              </Button>
            </Link>
            <Link to="/invoices/new" className="flex-1 sm:flex-initial">
              <Button
                variant="primary"
                size="md"
                className="w-full justify-center"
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
      </section>

      {error ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-2xl text-sm flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <Button variant="danger" size="sm" onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* TIER 1: 4 EXECUTIVE KPI CARDS */}
          <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            {/* 1. Billed Revenue */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-indigo-200/90 hover:shadow-[0_6px_18px_-6px_rgba(79,70,229,0.14)] transition-all duration-200 p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 block">
                    {scope === 'month' ? `${currentMonthShort} Revenue` : 'Total Billed'}
                  </span>
                  <p className="text-lg sm:text-[26px] leading-tight font-extrabold text-slate-900 tracking-tight font-mono tabular-nums mt-1.5 truncate" title={formatCurrency(derived.salesStr)}>
                    {formatCurrency(derived.salesStr)}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
              </div>

              <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <span className="font-semibold text-slate-700">
                  {derived.invoiceCount} {derived.invoiceCount === 1 ? 'bill' : 'bills'}
                </span>
                {scope === 'month' && derived.salesNum === 0 && derived.lifetimeSalesNum > 0 ? (
                  <button
                    type="button"
                    onClick={() => setScope('lifetime')}
                    className="font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer truncate"
                  >
                    All-time {formatCompactINR(derived.lifetimeSalesNum)} &rarr;
                  </button>
                ) : (
                  <span className="text-slate-400 font-medium truncate">
                    {derived.avgInvoice > 0 ? `Avg ${formatCompactINR(derived.avgInvoice)}` : 'Ready to bill'}
                  </span>
                )}
              </div>
            </div>

            {/* 2. Collected Payments */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-emerald-200/90 hover:shadow-[0_6px_18px_-6px_rgba(16,185,129,0.14)] transition-all duration-200 p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 block">
                    {scope === 'month' ? 'Cash Collected' : 'Total Collected'}
                  </span>
                  <p className="text-lg sm:text-[26px] leading-tight font-extrabold text-slate-900 tracking-tight font-mono tabular-nums mt-1.5 truncate" title={formatCurrency(derived.paidStr)}>
                    {formatCurrency(derived.paidStr)}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0114 0z" />
                  </svg>
                </div>
              </div>

              <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-emerald-700 truncate">
                    {scope === 'month' && derived.salesNum === 0 && derived.paidNum > 0
                      ? 'From prior bills'
                      : `${derived.collectionPct}% realized`}
                  </span>
                  <span className="text-slate-400 font-medium shrink-0">
                    {scope === 'month'
                      ? `${derived.lifetime.monthlyPaymentCount ?? 0} txn`
                      : `${derived.lifetime.paymentCount ?? 0} txn`}
                  </span>
                </div>
                <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    style={{ width: `${derived.paidNum > 0 ? Math.max(4, derived.collectionPct) : 0}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 3. Receivables / Balance Due */}
            <div className={`bg-white rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 p-3.5 sm:p-5 flex flex-col justify-between min-w-0 ${
              derived.outstandingNum > 0
                ? 'border-amber-200/90 hover:border-amber-300'
                : 'border-slate-200/85 hover:border-slate-300'
            }`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 block">
                    Receivables
                  </span>
                  <p className={`text-lg sm:text-[26px] leading-tight font-extrabold tracking-tight font-mono tabular-nums mt-1.5 truncate ${
                    derived.outstandingNum > 0 ? 'text-amber-700' : 'text-slate-900'
                  }`} title={formatCurrency(derived.outstandingStr)}>
                    {formatCurrency(derived.outstandingStr)}
                  </p>
                </div>
                <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                  derived.outstandingNum > 0
                    ? 'bg-amber-50 border-amber-200/70 text-amber-600'
                    : 'bg-slate-50 border-slate-200/80 text-slate-500'
                }`}>
                  <svg className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0114 0z" />
                  </svg>
                </div>
              </div>

              <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px]">
                {derived.outstandingNum > 0 ? (
                  <>
                    <span className="font-semibold text-amber-700 truncate">
                      {derived.kpis.overdueRemindersCount > 0
                        ? `${derived.kpis.overdueRemindersCount} overdue >7d`
                        : 'Open dues'}
                    </span>
                    <Link to="/invoices?status=Unpaid" className="font-semibold text-indigo-600 hover:underline shrink-0">
                      Collect &rarr;
                    </Link>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-emerald-700 flex items-center gap-1 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      All bills settled
                    </span>
                    <span className="text-slate-400 shrink-0">{settledCount} paid</span>
                  </>
                )}
              </div>
            </div>

            {/* 4. GST Tax Output */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-sky-200/90 hover:shadow-[0_6px_18px_-6px_rgba(14,165,233,0.14)] transition-all duration-200 p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500 block">
                    GST Tax Output
                  </span>
                  <p className="text-lg sm:text-[26px] leading-tight font-extrabold text-slate-900 tracking-tight font-mono tabular-nums mt-1.5 truncate" title={formatCurrency(derived.taxStr)}>
                    {formatCurrency(derived.taxStr)}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 sm:w-4.5 sm:h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>

              <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100 flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500 font-medium truncate">
                  {derived.effectiveTaxRate > 0 ? `~${derived.effectiveTaxRate}% avg GST` : '0% / Non-GST'}
                </span>
                <Link to="/reports/gst" className="font-semibold text-indigo-600 hover:text-indigo-800 shrink-0">
                  GSTR &rarr;
                </Link>
              </div>
            </div>
          </section>

          {/* TIER 2: CURRENT-MONTH DAILY / 6-MONTH REVENUE TRAJECTORY (8 COLS) + SETTLEMENT HEALTH & CHANNELS (4 COLS) */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            {/* Revenue & Collections Trajectory Bar Chart */}
            <div className="xl:col-span-8 min-w-0 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                      Revenue &amp; Collections Trajectory
                    </h2>
                    <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200/70">
                      {derived.isDailyTrend ? currentDateFormatted : 'Last 6 Months'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {derived.isDailyTrend
                      ? `Daily billed invoices vs. customer payments in ${currentDateFormatted}`
                      : 'Monthly billed invoice volume vs. realized customer settlements'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600" />
                    <span className="font-semibold text-slate-600">Billed</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                    <span className="font-semibold text-slate-600">Collected</span>
                  </div>
                  <Link to="/reports/sales" className="font-semibold text-indigo-600 hover:text-indigo-800 ml-auto sm:ml-1">
                    Full Analytics &rarr;
                  </Link>
                </div>
              </div>

              {derived.maxTrendVal > 0 ? (
                <div className="pt-4 flex-1 flex flex-col justify-between gap-3">
                  {/* Inspected Month Readout Strip */}
                  {inspectedMonth && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50/90 border border-slate-200/70 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                        <span className="font-bold text-slate-900">{inspectedMonth.fullLabel}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 font-medium">
                          {inspectedMonth.invoiceCount} {inspectedMonth.invoiceCount === 1 ? 'invoice' : 'invoices'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                        <span className="text-slate-600">
                          Billed: <strong className="text-indigo-700">{formatCurrency(inspectedMonth.salesTotal)}</strong>
                        </span>
                        <span className="text-slate-600">
                          Paid: <strong className="text-emerald-700">{formatCurrency(inspectedMonth.paidTotal)}</strong>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Bar Canvas */}
                  <div className="relative pt-3 pb-1">
                    <div className="flex gap-2 sm:gap-3 items-stretch h-44 sm:h-48">
                      {/* Y-axis markers */}
                      <div className="hidden sm:flex flex-col justify-between text-[10px] font-mono text-slate-400 pr-2 pb-6 select-none shrink-0 text-right w-14">
                        <span>{formatCompactINR(derived.maxTrendVal)}</span>
                        <span>{formatCompactINR(derived.maxTrendVal / 2)}</span>
                        <span>₹0</span>
                      </div>

                      {/* Gridlines + Daily / Monthly Columns */}
                      <div className="relative flex-1 flex flex-col">
                        <div
                          className={`relative flex-1 grid items-end border-b border-slate-200/90 pb-1 ${
                            derived.isDailyTrend ? 'gap-[2px] sm:gap-1' : 'gap-1.5 sm:gap-3'
                          }`}
                          style={{ gridTemplateColumns: `repeat(${Math.max(1, derived.trend.length)}, minmax(0, 1fr))` }}
                        >
                          {/* Dashed Horizontal Guides */}
                          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200/75" />
                          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200/75" />

                          {derived.trend.map((m, idx) => {
                            const sVal = Number(m.salesTotal) || 0;
                            const pVal = Number(m.paidTotal) || 0;
                            const sPct = sVal > 0 ? Math.max(5, Math.round((sVal / derived.maxTrendVal) * 100)) : 0;
                            const pPct = pVal > 0 ? Math.max(5, Math.round((pVal / derived.maxTrendVal) * 100)) : 0;
                            const isSelected = idx === activeTrendIdx;

                            return (
                              <button
                                key={m.key}
                                type="button"
                                onMouseEnter={() => setSelectedTrendIdx(idx)}
                                onFocus={() => setSelectedTrendIdx(idx)}
                                onClick={() => setSelectedTrendIdx(idx)}
                                className={`group relative h-full flex flex-col justify-end items-center rounded-t-lg pt-2 transition-colors cursor-pointer focus:outline-none ${
                                  derived.isDailyTrend ? 'px-0' : 'px-1'
                                } ${
                                  isSelected ? 'bg-indigo-50/65' : 'hover:bg-slate-50/90'
                                }`}
                                aria-label={`${m.fullLabel}: Billed ${formatCurrency(m.salesTotal)}, Collected ${formatCurrency(m.paidTotal)}`}
                              >
                                <div className={`w-full h-full flex items-end justify-center ${derived.isDailyTrend ? 'gap-px sm:gap-0.5' : 'gap-1 sm:gap-1.5'}`}>
                                  {/* Billed Bar */}
                                  <div
                                    className={`${derived.isDailyTrend ? 'w-[3px] sm:w-1.5 rounded-t-xs' : 'w-2.5 sm:w-4 md:w-5 rounded-t-md'} transition-all duration-300 ${
                                      sVal > 0
                                        ? isSelected
                                          ? 'bg-gradient-to-t from-indigo-600 to-indigo-500 shadow-xs'
                                          : 'bg-indigo-500/85 group-hover:bg-indigo-600'
                                        : 'h-0.5 bg-slate-200/80 rounded-none'
                                    }`}
                                    style={sVal > 0 ? { height: `${sPct}%` } : undefined}
                                  />
                                  {/* Collected Bar */}
                                  <div
                                    className={`${derived.isDailyTrend ? 'w-[3px] sm:w-1.5 rounded-t-xs' : 'w-2.5 sm:w-4 md:w-5 rounded-t-md'} transition-all duration-300 ${
                                      pVal > 0
                                        ? isSelected
                                          ? 'bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-xs'
                                          : 'bg-emerald-400/85 group-hover:bg-emerald-500'
                                        : 'h-0.5 bg-slate-200/80 rounded-none'
                                    }`}
                                    style={pVal > 0 ? { height: `${pPct}%` } : undefined}
                                  />
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* X-Axis Labels */}
                        <div
                          className={`grid pt-2 ${derived.isDailyTrend ? 'gap-[2px] sm:gap-1' : 'gap-1.5 sm:gap-3'}`}
                          style={{ gridTemplateColumns: `repeat(${Math.max(1, derived.trend.length)}, minmax(0, 1fr))` }}
                        >
                          {derived.trend.map((m, idx) => {
                            const isSelected = idx === activeTrendIdx;
                            const showTick = !derived.isDailyTrend || m.day === 1 || m.day % 5 === 0 || m.day === derived.trend.length || isSelected;
                            return (
                              <button
                                key={m.key}
                                type="button"
                                onClick={() => setSelectedTrendIdx(idx)}
                                className={`text-[10px] sm:text-[11px] font-semibold text-center rounded-md py-0.5 transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'text-indigo-700 font-bold bg-indigo-50'
                                    : 'text-slate-500 hover:text-slate-900'
                                }`}
                              >
                                {showTick ? m.label : ''}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Chart Footer Totals */}
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                    <span>
                      {derived.isDailyTrend ? `${currentMonthShort} Billed:` : '6-Month Total Billed:'}{' '}
                      <strong className="font-mono text-slate-900">{formatCurrency(derived.trendSalesTotal)}</strong>
                    </span>
                    <span>
                      {derived.isDailyTrend ? `${currentMonthShort} Collected:` : '6-Month Collected:'}{' '}
                      <strong className="font-mono text-emerald-700">{formatCurrency(derived.trendPaidTotal)}</strong>
                    </span>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center flex-1 flex flex-col items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-3">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {scope === 'month' ? `No ${currentMonthShort} Billing Activity Yet` : 'No Revenue History Yet'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    {scope === 'month'
                      ? `Daily revenue and collections for ${currentDateFormatted} will appear here as soon as transactions are recorded.`
                      : 'Your 6-month billing and collections chart will light up automatically once you finalize an invoice.'}
                  </p>
                  {scope === 'month' && derived?.lifetimeSalesNum > 0 && (
                    <button
                      type="button"
                      onClick={() => { setScope('lifetime'); setSelectedTrendIdx(null); }}
                      className="mt-3 text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer"
                    >
                      View All-Time 6-Month Chart ({formatCompactINR(derived.lifetimeSalesNum)}) &rarr;
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right 4 cols: Settlement Health Radial + Payment Channels Mix */}
            <div className="xl:col-span-4 min-w-0 bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                      Collection Health
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {scope === 'month' ? `${currentMonthShort} cash velocity` : 'Cumulative cash realization'}
                    </p>
                  </div>
                  <Badge variant={derived.collectionPct >= 80 ? 'success' : derived.collectionPct > 0 ? 'warning' : 'neutral'} size="xs">
                    {derived.collectionPct}%
                  </Badge>
                </div>

                {/* Radial Progress + Breakdown */}
                <div className="mt-4 flex items-center gap-4">
                  <div className="relative w-22 h-22 shrink-0 flex items-center justify-center">
                    <svg className="w-22 h-22 -rotate-90" viewBox="0 0 80 80">
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="#F1F5F9"
                        strokeWidth="8"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke={derived.paidNum > 0 ? '#10B981' : '#CBD5E1'}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 32}
                        strokeDashoffset={
                          2 * Math.PI * 32 * (1 - (derived.paidNum > 0 ? derived.collectionPct : 0) / 100)
                        }
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-sm font-extrabold font-mono text-slate-900 tabular-nums leading-none">
                        {derived.collectionPct}%
                      </span>
                      <span className="text-[9.5px] font-semibold text-slate-400 uppercase mt-0.5">
                        Settled
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-slate-600 truncate">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        Collected
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrency(derived.paidStr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-slate-600 truncate">
                        <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                        Pending
                      </span>
                      <span className="font-mono font-bold text-amber-700 tabular-nums">
                        {formatCurrency(derived.outstandingStr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                      <span className="flex items-center gap-1.5 text-slate-500 truncate">
                        <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                        GST Tax
                      </span>
                      <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                        {formatCurrency(derived.taxStr)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Channels Mix */}
              <div className="pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Payment Channels (All Time)
                  </span>
                  {derived.totalMixAmount > 0 && (
                    <span className="text-[11px] font-mono font-semibold text-slate-700">
                      {formatCurrency(derived.totalMixAmount)}
                    </span>
                  )}
                </div>

                {derived.paymentMix.length > 0 && derived.totalMixAmount > 0 ? (
                  <>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex gap-0.5 mb-3">
                      {derived.paymentMix.map((ch, idx) => {
                        const pct = Math.max(4, Math.round(((Number(ch.amount) || 0) / derived.totalMixAmount) * 100));
                        return (
                          <div
                            key={ch.method}
                            className={`h-full first:rounded-l-full last:rounded-r-full ${CHANNEL_COLORS[idx % CHANNEL_COLORS.length]}`}
                            style={{ width: `${pct}%` }}
                            title={`${ch.method}: ${formatCurrency(ch.amount)}`}
                          />
                        );
                      })}
                    </div>

                    <div className="space-y-1.5">
                      {derived.paymentMix.slice(0, 4).map((ch, idx) => {
                        const pct = Math.round(((Number(ch.amount) || 0) / derived.totalMixAmount) * 100);
                        return (
                          <div key={ch.method} className="flex items-center justify-between text-xs gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${CHANNEL_COLORS[idx % CHANNEL_COLORS.length]}`} />
                              <span className="font-medium text-slate-700 truncate">{ch.method}</span>
                              <span className="text-[10.5px] text-slate-400">({ch.count})</span>
                            </div>
                            <div className="flex items-center gap-2 font-mono shrink-0">
                              <span className="font-semibold text-slate-900 tabular-nums">{formatCurrency(ch.amount)}</span>
                              <span className="text-[10.5px] text-slate-400 w-8 text-right">{pct}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Record Cash, UPI/QR, Card, or Bank Transfer collections to track channel distribution.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* TIER 3: OPERATIONAL WORKBENCH (8 COLS INVOICES + 4 COLS LAUNCHPAD & HEALTH) */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* LEFT 8 COLS: Recovery Reminders (if any) + Recent Invoices Table */}
            <div className="xl:col-span-8 min-w-0 space-y-5">
              {overdueReminders.length > 0 && (
                <div className="bg-white rounded-2xl border border-amber-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
                  <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-gradient-to-r from-amber-50/90 to-orange-50/40 border-b border-amber-200/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8.5 h-8.5 rounded-xl bg-amber-500/15 border border-amber-300/60 text-amber-700 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900">Payment Recovery &amp; Reminders</h3>
                          <Badge variant="warning" size="xs" dot>
                            {overdueReminders.length} Unpaid
                          </Badge>
                        </div>
                        <p className="text-xs text-amber-900/70 mt-0.5">Invoices unsettled for 7+ days requiring follow-up</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-mono font-bold text-amber-950 bg-white px-2.5 py-1 rounded-xl border border-amber-200 tabular-nums">
                        {formatCurrency(data.kpis?.overdueRemindersBalance || '0.00')} Due
                      </span>
                      <Link to="/invoices" className="text-xs font-bold text-amber-900 hover:underline">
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
                        <Th align="right">Balance</Th>
                        <Th align="right">Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {overdueReminders.map((r) => {
                        const cleanPhone = String(r.customerPhone || '').replace(/\D/g, '');
                        const waNumber = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
                        const waText = encodeURIComponent(
                          `Hello ${r.customerName || 'Customer'}, gentle reminder regarding Invoice ${r.invoiceNumber || ''} dated ${formatDate(r.date)}. Balance due: ${formatCurrency(r.balanceDue)}. - ${business?.name || 'BillFlow'}`
                        );

                        return (
                          <Tr key={r._id} className="hover:bg-amber-50/30">
                            <Td className="font-semibold text-slate-900 font-mono text-xs whitespace-nowrap">
                              <Link to={`/invoices/${r._id}`} className="text-indigo-600 hover:text-indigo-900 font-bold">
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
                                    WhatsApp
                                  </a>
                                )}
                              </div>
                            </Td>
                            <Td>
                              <Badge variant="danger" size="xs">
                                {r.daysElapsed}d overdue
                              </Badge>
                            </Td>
                            <Td>
                              <Badge status={r.status === 'Partially Paid' ? 'warning' : 'danger'} size="sm" dot>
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
                                className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-indigo-600 rounded-xl transition-colors whitespace-nowrap"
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
              )}

              {/* Recent Invoices Table Card */}
              {recentInvoices.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-8 sm:p-12 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3.5">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">No Invoices Issued Yet</h3>
                  <p className="text-xs text-slate-500 mt-1 mb-5 max-w-xs mx-auto">
                    Issue your first GST-compliant or counter sale invoice to populate live metrics.
                  </p>
                  <Link to="/invoices/new">
                    <Button size="sm">Create First Invoice</Button>
                  </Link>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
                  <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900 tracking-tight">Recent Invoices</h2>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {recentInvoices.length} latest
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {settledCount} settled{draftCount > 0 ? ` · ${draftCount} in draft` : ''} across workspace
                      </p>
                    </div>
                    <Link
                      to="/invoices"
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 group px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition-colors"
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
                      {recentInvoices.map((invoice) => {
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
                            <Td align="right" className="font-mono font-bold text-slate-900 tabular-nums text-sm whitespace-nowrap">
                              {formatCurrency(invoice.summary?.grandTotal || 0)}
                            </Td>
                            <Td align="right">
                              <div className="flex items-center justify-end gap-1">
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

                  <div className="px-4 sm:px-6 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      Need to edit templates or check tax slabs?{' '}
                      <Link to="/business-profile" className="font-semibold text-slate-700 hover:text-indigo-700 underline underline-offset-2">
                        Template Studio
                      </Link>
                    </span>
                    <Link to="/invoices/new" className="font-bold text-indigo-600 hover:text-indigo-800">
                      + New Invoice &rarr;
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT 4 COLS: Quick Launchpad + Unified Inventory & Compliance Hub */}
            <div className="xl:col-span-4 min-w-0 space-y-5">
              {/* Quick Actions Launchpad */}
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight">Quick Launchpad</h3>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Workspace</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/invoices/new"
                    className="group p-3 rounded-xl border border-indigo-200/70 bg-indigo-50/40 hover:bg-indigo-50/80 hover:border-indigo-300 transition-all flex flex-col gap-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block group-hover:text-indigo-700">New Bill</span>
                      <span className="text-[11px] text-slate-500 block truncate">POS or GST bill</span>
                    </div>
                  </Link>

                  <Link
                    to="/customers"
                    className="group p-3 rounded-xl border border-slate-200/80 hover:border-sky-300 hover:bg-sky-50/30 transition-all flex flex-col gap-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block group-hover:text-sky-700">Customers</span>
                      <span className="text-[11px] text-slate-500 block truncate">{customerCount} saved</span>
                    </div>
                  </Link>

                  <Link
                    to="/items"
                    className="group p-3 rounded-xl border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/30 transition-all flex flex-col gap-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block group-hover:text-emerald-700">Catalog</span>
                      <span className="text-[11px] text-slate-500 block truncate">{itemCount} active SKUs</span>
                    </div>
                  </Link>

                  <Link
                    to="/reports/gst"
                    className="group p-3 rounded-xl border border-slate-200/80 hover:border-violet-300 hover:bg-violet-50/30 transition-all flex flex-col gap-2"
                  >
                    <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-900 block group-hover:text-violet-700">GST Filings</span>
                      <span className="text-[11px] text-slate-500 block truncate">GSTR-1 &amp; HSN</span>
                    </div>
                  </Link>
                </div>
              </div>

              {/* Unified Inventory Watch + Document Trust Authority Card */}
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight">Inventory Health</h3>
                    <Badge variant={hasStockAlert ? 'warning' : 'success'} size="xs" dot>
                      {hasStockAlert ? 'Action Needed' : 'Optimal'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      to="/inventory"
                      className="p-3 rounded-xl border border-amber-200/60 bg-amber-50/30 hover:bg-amber-50/70 transition-colors flex items-center justify-between"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Low</span>
                      <span className="text-lg font-extrabold text-amber-800 font-mono tabular-nums">
                        {data.kpis?.lowStockCount || 0}
                      </span>
                    </Link>
                    <Link
                      to="/inventory"
                      className="p-3 rounded-xl border border-rose-200/60 bg-rose-50/30 hover:bg-rose-50/70 transition-colors flex items-center justify-between"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">Empty</span>
                      <span className="text-lg font-extrabold text-rose-700 font-mono tabular-nums">
                        {data.kpis?.outOfStockCount || 0}
                      </span>
                    </Link>
                  </div>

                  {lowStockItems.length > 0 ? (
                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                      {lowStockItems.slice(0, 3).map((item) => (
                        <div key={item._id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-700 font-medium truncate">{item.name}</span>
                          <span className={`font-mono font-bold shrink-0 ${item.currentStock === 0 ? 'text-rose-600' : 'text-amber-700'}`}>
                            {item.currentStock === 0 ? 'Out' : `${item.currentStock} ${item.unit || ''}`}
                          </span>
                        </div>
                      ))}
                      <Link to="/inventory" className="block text-[11px] font-bold text-indigo-600 hover:underline pt-1">
                        Replenish Stock &rarr;
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span>{itemCount} catalog items tracked</span>
                      <Link to="/inventory" className="font-bold text-indigo-600 hover:text-indigo-800">
                        Stock Log &rarr;
                      </Link>
                    </div>
                  )}
                </div>

                {/* Integrated Trust Footer Band */}
                <div className="bg-[#0B0F19] px-4 sm:px-5 py-4 text-white border-t border-slate-800">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                      SHA-256 Trust Authority
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-snug">
                    {business?.gstin
                      ? `Digital signature seals & UPI QR active for GSTIN ${business.gstin}.`
                      : 'Add GSTIN, UPI ID & seal in Business Profile for verifiable PDF invoices.'}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <Link
                      to="/business-profile"
                      className="text-xs font-semibold text-white bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg border border-white/15 transition-colors"
                    >
                      Profile &amp; Studio
                    </Link>
                    <Link
                      to="/verify"
                      className="text-xs font-semibold text-indigo-300 hover:text-white transition-colors"
                    >
                      Verify Portal ↗
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
