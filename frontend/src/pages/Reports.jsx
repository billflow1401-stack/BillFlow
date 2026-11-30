import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const Reports = () => {
  const navigate = useNavigate();

  return (
    <div className="pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Reports &amp; Financial Analytics</h1>
          <p className="text-sm text-slate-500 mt-1">Audit-ready revenue performance, cashflow realization metrics, and statutory GSTR-1 / GSTR-3B filings.</p>
        </div>
      </div>

      {/* Main Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Sales & Revenue Report Card */}
        <Card hoverable className="p-6 sm:p-7 flex flex-col justify-between h-full relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-500" />
          <div>
            <div className="flex items-start justify-between mb-5">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <Badge variant="purple" size="xs">Revenue Intelligence</Badge>
            </div>

            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight mb-2">Sales &amp; Revenue Performance</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Analyze total billed revenue, realized cash collections, outstanding receivables, top products/services, and CSV exports across flexible date presets.
            </p>

            {/* Decorative Mini Chart Preview */}
            <div className="mb-5 p-4 rounded-xl bg-slate-50/90 border border-slate-200/70">
              <div className="flex items-end gap-2 h-12">
                {[38, 62, 50, 82, 68, 95, 76].map((h, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t-md ${i === 5 ? 'bg-indigo-600' : 'bg-indigo-200/80'}`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>Collection vs. Receivables Trend</span>
                <span className="text-indigo-700 font-semibold">CSV Export Ready</span>
              </div>
            </div>

            <div className="space-y-2 mb-6 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>Invoice totals, taxable base &amp; top-selling leaderboard</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>Cashflow realization ratio &amp; settlement health</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>Instant date presets &amp; downloadable CSV spreadsheets</span>
              </div>
            </div>
          </div>

          <Button
            className="w-full justify-center"
            size="md"
            onClick={() => navigate('/reports/sales')}
          >
            Open Sales Report &rarr;
          </Button>
        </Card>

        {/* Statutory GST Report Card */}
        <Card hoverable className="p-6 sm:p-7 flex flex-col justify-between h-full relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
          <div>
            <div className="flex items-start justify-between mb-5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <Badge variant="success" size="xs">GSTR-1 &amp; GSTR-3B</Badge>
            </div>

            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight mb-2">Statutory GST Filing Summary</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Generate CGST, SGST, and IGST tax liability schedules, rate-wise slab breakdowns, and paginated HSN/SAC Table 12 summaries for CA review and GST filing.
            </p>

            {/* Decorative Mini Split Preview */}
            <div className="mb-5 p-4 rounded-xl bg-slate-50/90 border border-slate-200/70">
              <div className="flex h-3 w-full rounded-full overflow-hidden gap-0.5 mb-2.5">
                <div className="bg-emerald-500 w-2/5 rounded-l-full" />
                <div className="bg-teal-400 w-2/5" />
                <div className="bg-indigo-500 w-1/5 rounded-r-full" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                <span>CGST • SGST • IGST Allocation</span>
                <span className="text-emerald-700 font-semibold">Table 12 Audited</span>
              </div>
            </div>

            <div className="space-y-2 mb-6 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>Exact tax liability split across CGST, SGST &amp; IGST</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>Tax slab turnover schedule (0%, 5%, 12%, 18%, 28%)</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                </svg>
                <span>HSN / SAC code aggregation table &amp; CSV export</span>
              </div>
            </div>
          </div>

          <Button
            className="w-full justify-center"
            variant="dark"
            size="md"
            onClick={() => navigate('/reports/gst')}
          >
            Open GST Report &rarr;
          </Button>
        </Card>
      </div>
    </div>
  );
};

export default Reports;
