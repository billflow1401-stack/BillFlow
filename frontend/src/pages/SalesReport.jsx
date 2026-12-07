import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import reportApi from '../services/reportApi';
import { formatCurrency } from '../utils/formatters';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

const formatYMD = (d) => {
  const pad = (n) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const SalesReport = () => {
  const navigate = useNavigate();
  const getInitialDates = () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return {
      startDate: formatYMD(firstDay),
      endDate: formatYMD(today)
    };
  };

  const [dates, setDates] = useState(getInitialDates());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchReport = async (overrideDates) => {
    const d = overrideDates || dates;
    try {
      setLoading(true);
      setError('');
      const result = await reportApi.getSalesReport(d.startDate, d.endDate);
      setData(result);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to generate report');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line
  }, []);

  const applyPreset = (preset) => {
    const today = new Date();
    let start, end;
    if (preset === 'thisMonth') {
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      end = today;
    } else if (preset === 'lastMonth') {
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = new Date(today.getFullYear(), today.getMonth(), 0);
    } else if (preset === 'last30') {
      start = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);
      end = today;
    } else if (preset === 'quarter') {
      const qMonth = Math.floor(today.getMonth() / 3) * 3;
      start = new Date(today.getFullYear(), qMonth, 1);
      end = today;
    }
    const next = { startDate: formatYMD(start), endDate: formatYMD(end) };
    setDates(next);
    fetchReport(next);
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    fetchReport();
  };

  const handleExportCSV = () => {
    if (!data) return;
    const lines = [
      ['Sales & Revenue Report', `${dates.startDate} to ${dates.endDate}`],
      [],
      ['Metric', 'Value'],
      ['Total Sales (Gross)', data.salesTotal],
      ['Taxable Goods & Services', data.taxableTotal],
      ['Total GST Added', data.taxTotal],
      ['CGST Total', data.cgstTotal || '0.00'],
      ['SGST Total', data.sgstTotal || '0.00'],
      ['IGST Total', data.igstTotal || '0.00'],
      ['Realized Collections', data.paidAgainstIncludedInvoices],
      ['Outstanding Receivables', data.balanceDueOnIncludedInvoices],
      ['Total Invoices', data.invoiceCount],
      [],
      ['Top Selling Products & Services'],
      ['Item Name', 'Type', 'HSN/SAC', 'Units Sold', 'Revenue (INR)', 'Tax (INR)']
    ];

    if (data.topItems && data.topItems.length > 0) {
      data.topItems.forEach(it => {
        lines.push([it.name, it.type, it.hsnSac || '—', it.unitsSold, it.lineTotal, it.taxAmount]);
      });
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + lines.map(e => e.map(cell => `"${cell}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Sales_Report_${dates.startDate}_${dates.endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const salesNum = data ? Number(data.salesTotal || 0) : 0;
  const paidNum = data ? Number(data.paidAgainstIncludedInvoices || 0) : 0;
  const realizationPercent = salesNum > 0 ? Math.min(Math.round((paidNum / salesNum) * 100), 100) : 100;
  const maxTopRevenue = data?.topItems?.length > 0
    ? Math.max(...data.topItems.map(i => Number(i.lineTotal || 0)), 1)
    : 1;

  return (
    <div className="pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Sales &amp; Revenue Report</h1>
          <p className="text-sm text-slate-500 mt-1">Invoiced billing volume, tax liability, realized collections, and customer receivables.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {data && (
            <Button
              variant="secondary"
              size="sm"
              className="flex-1 sm:flex-initial"
              onClick={handleExportCSV}
              leftIcon={
                <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              }
            >
              Export CSV
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            className="flex-1 sm:flex-initial"
            onClick={() => navigate('/reports')}
            leftIcon={
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            }
          >
            All Reports
          </Button>
        </div>
      </div>

      {/* Date Filter & Presets Card */}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">Quick Presets:</span>
          {[
            { id: 'thisMonth', label: 'This Month' },
            { id: 'lastMonth', label: 'Last Month' },
            { id: 'last30', label: 'Last 30 Days' },
            { id: 'quarter', label: 'Current Quarter' },
          ].map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200/70 transition-colors cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-5">
            <Input
              label="Start Date"
              type="date"
              required
              value={dates.startDate}
              onChange={(e) => setDates({ ...dates, startDate: e.target.value })}
            />
          </div>
          <div className="lg:col-span-5">
            <Input
              label="End Date"
              type="date"
              required
              value={dates.endDate}
              onChange={(e) => setDates({ ...dates, endDate: e.target.value })}
            />
          </div>
          <div className="lg:col-span-2">
            <Button
              type="submit"
              loading={loading}
              className="w-full justify-center"
            >
              {loading ? 'Loading...' : 'Run Report'}
            </Button>
          </div>
        </form>
        {error && (
          <div className="mt-4 bg-rose-50 border border-rose-200/80 text-rose-700 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2">
            <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
            <span>{error}</span>
          </div>
        )}
      </Card>

      {loading && (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <Spinner size="lg" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Aggregating financial metrics...</span>
        </div>
      )}

      {data && !loading && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Performance Summary ({dates.startDate} to {dates.endDate})
            </h3>
            <Badge variant="neutral" size="md">
              {data.invoiceCount} Invoices Total
            </Badge>
          </div>

          {/* Primary 6 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="absolute inset-x-0 top-0 h-1 bg-indigo-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Total Sales (Gross)</span>
              <span className="text-2xl font-extrabold text-slate-900 mt-1 block font-mono tabular-nums">
                {formatCurrency(data.salesTotal)}
              </span>
              <span className="text-xs text-slate-400 mt-1 block">Full invoice value including GST</span>
            </div>

            <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="absolute inset-x-0 top-0 h-1 bg-slate-600" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Taxable Goods &amp; Services</span>
              <span className="text-2xl font-extrabold text-slate-900 mt-1 block font-mono tabular-nums">
                {formatCurrency(data.taxableTotal)}
              </span>
              <span className="text-xs text-slate-400 mt-1 block">Net value before GST levies</span>
            </div>

            <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-indigo-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="absolute inset-x-0 top-0 h-1 bg-violet-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 block">Total GST Added</span>
              <span className="text-2xl font-extrabold text-indigo-700 mt-1 block font-mono tabular-nums">
                {formatCurrency(data.taxTotal)}
              </span>
              <span className="text-xs text-indigo-500/80 mt-1 block">Statutory tax liability component</span>
            </div>

            <div className="relative overflow-hidden bg-emerald-50/30 p-5 rounded-2xl border border-emerald-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">Realized Collections</span>
              <span className="text-2xl font-extrabold text-emerald-700 mt-1 block font-mono tabular-nums">
                {formatCurrency(data.paidAgainstIncludedInvoices)}
              </span>
              <span className="text-xs text-emerald-700/70 mt-1 block">Payments received against bills</span>
            </div>

            <div className="relative overflow-hidden bg-amber-50/30 p-5 rounded-2xl border border-amber-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 block">Outstanding Receivables</span>
              <span className="text-2xl font-extrabold text-amber-800 mt-1 block font-mono tabular-nums">
                {formatCurrency(data.balanceDueOnIncludedInvoices)}
              </span>
              <span className="text-xs text-amber-700/70 mt-1 block">Uncollected customer balances</span>
            </div>

            <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="absolute inset-x-0 top-0 h-1 bg-sky-500" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Average Invoice Size</span>
              <span className="text-2xl font-extrabold text-slate-900 mt-1 block font-mono tabular-nums">
                {data.invoiceCount > 0
                  ? formatCurrency((Number(data.salesTotal || 0) / data.invoiceCount).toFixed(2))
                  : '₹0.00'}
              </span>
              <span className="text-xs text-slate-400 mt-1 block">Gross sales per transaction</span>
            </div>
          </div>

          {/* Cashflow Realization Health Bar */}
          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Cashflow Realization Rate
                </span>
                <span className="text-xs text-slate-500 block sm:inline sm:ml-2 mt-0.5 sm:mt-0">
                  ({formatCurrency(data.paidAgainstIncludedInvoices)} collected of {formatCurrency(data.salesTotal)})
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Badge
                  variant={realizationPercent >= 80 ? 'success' : realizationPercent >= 50 ? 'warning' : 'danger'}
                  size="sm"
                >
                  {realizationPercent}% Realized
                </Badge>
                <span className="text-xs font-semibold text-slate-600">
                  {data.settledCount || 0} Settled / {data.unsettledCount || 0} Pending
                </span>
              </div>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${
                  realizationPercent >= 80 ? 'bg-emerald-500' : realizationPercent >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                }`}
                style={{ width: `${realizationPercent}%` }}
              />
            </div>
          </div>

          {/* Two-Column Analytics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
                  Statutory GST Breakdown
                </h4>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <span>Intra: {data.intraStateCount || 0}</span>
                  <span>•</span>
                  <span>Inter: {data.interStateCount || 0}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                <div className="bg-slate-50 p-3 sm:p-3.5 rounded-xl border border-slate-200/70 flex justify-between items-center sm:block sm:text-center">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 sm:block">CGST</span>
                  <span className="text-base font-bold text-slate-900 sm:mt-1 sm:block font-mono tabular-nums">
                    {formatCurrency(data.cgstTotal || '0.00')}
                  </span>
                </div>
                <div className="bg-slate-50 p-3 sm:p-3.5 rounded-xl border border-slate-200/70 flex justify-between items-center sm:block sm:text-center">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 sm:block">SGST</span>
                  <span className="text-base font-bold text-slate-900 sm:mt-1 sm:block font-mono tabular-nums">
                    {formatCurrency(data.sgstTotal || '0.00')}
                  </span>
                </div>
                <div className="bg-slate-50 p-3 sm:p-3.5 rounded-xl border border-slate-200/70 flex justify-between items-center sm:block sm:text-center">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 sm:block">IGST</span>
                  <span className="text-base font-bold text-slate-900 sm:mt-1 sm:block font-mono tabular-nums">
                    {formatCurrency(data.igstTotal || '0.00')}
                  </span>
                </div>
              </div>

              {data.rateSlabs && data.rateSlabs.length > 0 && (
                <div className="pt-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                    GST Rate Slabs Distribution
                  </span>
                  <div className="space-y-1.5">
                    {data.rateSlabs.map(slab => (
                      <div key={slab.gstRate} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs py-2 sm:py-1.5 px-3 bg-slate-50 rounded-xl border border-slate-200/60">
                        <span className="font-semibold text-slate-700">
                          {slab.gstRate}% Slab ({slab.count} lines)
                        </span>
                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 tabular-nums font-mono">
                          <span className="text-slate-500">Taxable: {formatCurrency(slab.taxableValue)}</span>
                          <span className="font-bold text-indigo-700">Tax: {formatCurrency(slab.taxAmount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                  Goods (HSN) vs Services (SAC)
                </h4>
                <span className="text-[11px] font-semibold text-slate-500">By Billed Revenue</span>
              </div>

              {data.typeBreakdown && data.typeBreakdown.length > 0 ? (
                <div className="space-y-3">
                  {data.typeBreakdown.map(tb => (
                    <div key={tb.type} className="p-3.5 sm:p-4 bg-slate-50 rounded-xl border border-slate-200/70">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={tb.type === 'Product' ? 'info' : 'purple'}>
                            {tb.type === 'Product' ? 'Goods (HSN)' : 'Services (SAC)'}
                          </Badge>
                          <span className="text-xs text-slate-500 font-medium">
                            {tb.totalUnits} units ({tb.lineCount} lines)
                          </span>
                        </div>
                        <span className="text-sm font-extrabold text-slate-900 font-mono tabular-nums">
                          {formatCurrency(tb.salesTotal)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-200/60">
                        <span>Taxable: <strong className="font-mono text-slate-700">{formatCurrency(tb.taxableTotal)}</strong></span>
                        <span className="text-indigo-700 font-semibold font-mono">GST: {formatCurrency(tb.taxTotal)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic text-center py-6">No itemized supply data in this range.</p>
              )}
            </div>
          </div>

          {/* Top Performers Table */}
          <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Top Revenue-Generating Products &amp; Services</h4>
                <p className="text-xs text-slate-500 mt-0.5">Ranked by invoiced sales volume in the selected date range.</p>
              </div>
              <Badge variant="purple" size="xs">Top Performers</Badge>
            </div>

            {data.topItems && data.topItems.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/90 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Item Name</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">HSN / SAC</th>
                      <th className="py-3 px-4 text-right">Units Sold</th>
                      <th className="py-3 px-4 text-right">Taxable Value</th>
                      <th className="py-3 px-4 text-right">Total Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.topItems.map((item, idx) => {
                      const barWidth = Math.max(8, Math.round((Number(item.lineTotal || 0) / maxTopRevenue) * 100));
                      return (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3.5 px-4 text-center font-bold text-slate-400 font-mono">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block">{item.name}</span>
                            <div className="w-28 h-1 bg-slate-100 rounded-full overflow-hidden mt-1.5">
                              <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${barWidth}%` }} />
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge variant={item.type === 'Product' ? 'info' : 'purple'}>
                              {item.type}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4">
                            {item.hsnSac ? (
                              <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                {item.hsnSac}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">None</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-700 tabular-nums">{item.unitsSold}</td>
                          <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums">{formatCurrency(item.taxableValue)}</td>
                          <td className="py-3.5 px-4 text-right font-mono font-extrabold text-slate-900 tabular-nums">{formatCurrency(item.lineTotal)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic text-center py-8">No item-level sales recorded in this period.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesReport;
