import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import reportApi from '../services/reportApi';
import { formatCurrency } from '../utils/formatters';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Spinner from '../components/ui/Spinner';
import { Card } from '../components/ui/Card';
import { Table, Thead, Tbody, Tr, Th, Td } from '../components/ui/Table';

const formatYMD = (d) => {
  const pad = (n) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const GSTReport = () => {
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
  const [summary, setSummary] = useState(null);
  const [rateWise, setRateWise] = useState(null);
  const [hsnWise, setHsnWise] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [hsnPage, setHsnPage] = useState(1);
  const hsnLimit = 10;

  const fetchReport = async (page = 1, overrideDates) => {
    const d = overrideDates || dates;
    try {
      setLoading(true);
      setError('');

      const [sumRes, rateRes, hsnRes] = await Promise.all([
        reportApi.getGSTSummary(d.startDate, d.endDate),
        reportApi.getGSTRateWise(d.startDate, d.endDate),
        reportApi.getGSTHSNWise(d.startDate, d.endDate, page, hsnLimit)
      ]);

      setSummary(sumRes);
      setRateWise(rateRes);
      setHsnWise(hsnRes);
      setHsnPage(page);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to generate report');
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
    } else if (preset === 'quarter') {
      const qMonth = Math.floor(today.getMonth() / 3) * 3;
      start = new Date(today.getFullYear(), qMonth, 1);
      end = today;
    }
    const next = { startDate: formatYMD(start), endDate: formatYMD(end) };
    setDates(next);
    fetchReport(1, next);
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    fetchReport(1);
  };

  const handleExportCSV = () => {
    if (!summary) return;
    const lines = [
      ['Statutory GST Compliance Report', `${dates.startDate} to ${dates.endDate}`],
      [],
      ['Tax Component', 'Amount (INR)'],
      ['CGST Total', summary.cgstTotal || '0.00'],
      ['SGST Total', summary.sgstTotal || '0.00'],
      ['IGST Total', summary.igstTotal || '0.00'],
      ['Total Combined GST', summary.totalTax || '0.00'],
      [],
      ['Rate-wise Slabs Breakdown'],
      ['GST Rate (%)', 'Treatment', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax'],
    ];

    if (rateWise && rateWise.length > 0) {
      rateWise.forEach(r => {
        lines.push([`${r.gstRate}%`, r.taxTreatment, r.taxableValue, r.cgst, r.sgst, r.igst, r.taxAmount]);
      });
    }

    if (hsnWise?.data?.length > 0) {
      lines.push([]);
      lines.push(['HSN / SAC Table 12 Summary']);
      lines.push(['Type', 'HSN/SAC Code', 'Quantity', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total Tax']);
      hsnWise.data.forEach(h => {
        lines.push([h.classificationType, h.hsnSac, h.quantity, h.taxableValue, h.cgst, h.sgst, h.igst, h.taxAmount]);
      });
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + lines.map(e => e.map(cell => `"${cell}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GST_Filing_${dates.startDate}_${dates.endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalTaxNum = summary ? Number(summary.totalTax || 0) : 0;
  const cgstPct = totalTaxNum > 0 ? Math.round((Number(summary.cgstTotal || 0) / totalTaxNum) * 100) : 0;
  const sgstPct = totalTaxNum > 0 ? Math.round((Number(summary.sgstTotal || 0) / totalTaxNum) * 100) : 0;
  const igstPct = totalTaxNum > 0 ? Math.max(0, 100 - cgstPct - sgstPct) : 0;

  return (
    <div className="pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">GST Compliance &amp; Filing Report</h1>
          <p className="text-sm text-slate-500 mt-1">Tax liability summary, slab breakdowns, and HSN/SAC Table 12 totals for GSTR-1 &amp; GSTR-3B.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {summary && (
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

      {/* Period Filter & Presets */}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">Filing Period:</span>
          {[
            { id: 'thisMonth', label: 'This Month' },
            { id: 'lastMonth', label: 'Last Month' },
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
              label="Filing Period Start"
              type="date"
              required
              value={dates.startDate}
              onChange={(e) => setDates({ ...dates, startDate: e.target.value })}
            />
          </div>
          <div className="lg:col-span-5">
            <Input
              label="Filing Period End"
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
              {loading ? 'Loading...' : 'Run GST Report'}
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
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Compiling GST schedules...</span>
        </div>
      )}

      {summary && !loading && (
        <div className="space-y-8">
          {/* GST Summary KPI Cards */}
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-3">Total Tax Liability Summary</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Central Tax (CGST)</span>
                <span className="text-2xl font-extrabold text-slate-900 mt-1 block font-mono tabular-nums">
                  {formatCurrency(summary.cgstTotal)}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">{cgstPct}% of total GST</span>
              </div>

              <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="absolute inset-x-0 top-0 h-1 bg-teal-500" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">State Tax (SGST)</span>
                <span className="text-2xl font-extrabold text-slate-900 mt-1 block font-mono tabular-nums">
                  {formatCurrency(summary.sgstTotal)}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">{sgstPct}% of total GST</span>
              </div>

              <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="absolute inset-x-0 top-0 h-1 bg-violet-500" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">Integrated Tax (IGST)</span>
                <span className="text-2xl font-extrabold text-slate-900 mt-1 block font-mono tabular-nums">
                  {formatCurrency(summary.igstTotal)}
                </span>
                <span className="text-[11px] text-slate-400 mt-1 block">{igstPct}% of total GST</span>
              </div>

              <div className="relative overflow-hidden bg-indigo-50/40 p-5 rounded-2xl border border-indigo-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="absolute inset-x-0 top-0 h-1 bg-indigo-600" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 block">Total Combined GST</span>
                <span className="text-2xl font-extrabold text-indigo-700 mt-1 block font-mono tabular-nums">
                  {formatCurrency(summary.totalTax)}
                </span>
                <span className="text-[11px] text-indigo-600/80 mt-1 block">Aggregate output tax liability</span>
              </div>
            </div>

            {totalTaxNum > 0 && (
              <div className="mt-4 bg-white p-4 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-semibold text-slate-600 mb-2">
                  <span>Tax Liability Split</span>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> CGST ({cgstPct}%)</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-teal-400" /> SGST ({sgstPct}%)</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-violet-500" /> IGST ({igstPct}%)</span>
                  </div>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex gap-0.5 p-0.5">
                  {cgstPct > 0 && <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${cgstPct}%` }} />}
                  {sgstPct > 0 && <div className="h-full bg-teal-400 rounded-full" style={{ width: `${sgstPct}%` }} />}
                  {igstPct > 0 && <div className="h-full bg-violet-500 rounded-full" style={{ width: `${igstPct}%` }} />}
                </div>
              </div>
            )}
          </div>

          {/* Rate Wise */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Rate-wise Slabs Breakdown</h3>
                <p className="text-xs text-slate-500">Taxable turnover and tax collected across statutory tax slabs</p>
              </div>
            </div>
            <Table>
              <Thead>
                <Tr hover={false}>
                  <Th>GST Rate</Th>
                  <Th>Tax Treatment</Th>
                  <Th className="text-right">Taxable Turnover</Th>
                  <Th className="text-right">CGST</Th>
                  <Th className="text-right">SGST</Th>
                  <Th className="text-right">IGST</Th>
                  <Th className="text-right">Total Tax</Th>
                </Tr>
              </Thead>
              <Tbody>
                {rateWise && rateWise.length > 0 ? (
                  rateWise.map((row, idx) => (
                    <Tr key={idx}>
                      <Td className="font-mono font-extrabold text-slate-900">{row.gstRate}%</Td>
                      <Td className="text-xs text-slate-600 font-semibold">{row.taxTreatment}</Td>
                      <Td className="text-right font-mono font-bold text-slate-900 tabular-nums">{formatCurrency(row.taxableValue)}</Td>
                      <Td className="text-right font-mono text-xs text-slate-600 tabular-nums">{formatCurrency(row.cgst)}</Td>
                      <Td className="text-right font-mono text-xs text-slate-600 tabular-nums">{formatCurrency(row.sgst)}</Td>
                      <Td className="text-right font-mono text-xs text-slate-600 tabular-nums">{formatCurrency(row.igst)}</Td>
                      <Td className="text-right font-mono font-extrabold text-indigo-700 tabular-nums">{formatCurrency(row.taxAmount)}</Td>
                    </Tr>
                  ))
                ) : (
                  <Tr hover={false}>
                    <Td colSpan={7} className="text-center text-slate-500 py-8 text-xs">No transactions recorded for this period.</Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </div>

          {/* HSN Wise */}
          {hsnWise && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">HSN / SAC Statutory Summary (Table 12)</h3>
                  <p className="text-xs text-slate-500">Classification-wise quantity and tax breakdown for GSTR-1 Table 12</p>
                </div>
              </div>
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>Type</Th>
                    <Th>HSN / SAC Code</Th>
                    <Th className="text-right">Total Quantity</Th>
                    <Th className="text-right">Taxable Value</Th>
                    <Th className="text-right">CGST</Th>
                    <Th className="text-right">SGST</Th>
                    <Th className="text-right">IGST</Th>
                    <Th className="text-right">Total Tax</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {hsnWise.data && hsnWise.data.length > 0 ? (
                    hsnWise.data.map((row, idx) => (
                      <Tr key={idx}>
                        <Td>
                          <Badge variant={row.classificationType === 'HSN' ? 'info' : 'purple'}>
                            {row.classificationType}
                          </Badge>
                        </Td>
                        <Td>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {row.hsnSac}
                          </span>
                        </Td>
                        <Td className="text-right text-xs font-mono font-bold text-slate-900 tabular-nums">{row.quantity}</Td>
                        <Td className="text-right font-mono font-bold text-slate-900 tabular-nums">{formatCurrency(row.taxableValue)}</Td>
                        <Td className="text-right font-mono text-xs text-slate-600 tabular-nums">{formatCurrency(row.cgst)}</Td>
                        <Td className="text-right font-mono text-xs text-slate-600 tabular-nums">{formatCurrency(row.sgst)}</Td>
                        <Td className="text-right font-mono text-xs text-slate-600 tabular-nums">{formatCurrency(row.igst)}</Td>
                        <Td className="text-right font-mono font-extrabold text-indigo-700 tabular-nums">{formatCurrency(row.taxAmount)}</Td>
                      </Tr>
                    ))
                  ) : (
                    <Tr hover={false}>
                      <Td colSpan={8} className="text-center text-slate-500 py-8 text-xs">No HSN data found for this period.</Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>

              {hsnWise.pagination && hsnWise.pagination.totalPages > 1 && (
                <div className="flex flex-col sm:flex-row justify-between items-center mt-4 gap-3 pt-2">
                  <span className="text-xs font-medium text-slate-500">
                    Showing page <span className="font-bold text-slate-900">{hsnPage}</span> of <span className="font-bold text-slate-900">{hsnWise.pagination.totalPages}</span>
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => fetchReport(hsnPage - 1)}
                      disabled={hsnPage === 1}
                    >
                      &larr; Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => fetchReport(hsnPage + 1)}
                      disabled={hsnPage === hsnWise.pagination.totalPages}
                    >
                      Next &rarr;
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GSTReport;
