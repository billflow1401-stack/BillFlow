/**
 * Central registry for BillFlow-Pro Visual Invoice Template Studio.
 * All Tailwind classes are statically declared so Tailwind v4 JIT includes every variant.
 */

export const INVOICE_TEMPLATES = [
  {
    id: 'executive_minimal',
    name: 'Executive Minimal',
    shortName: 'Executive',
    badge: 'Modern Fintech',
    paperFormat: 'A4 Portrait',
    description: 'Clean Stripe-inspired hierarchy with top accent bar, air-gapped metadata cards, and rounded ledgers.',
    bestFor: 'SaaS, Agencies, B2B Consulting & Modern Brands',
  },
  {
    id: 'classic_enterprise',
    name: 'Classic Enterprise',
    shortName: 'Classic',
    badge: 'Traditional GST',
    paperFormat: 'A4 Portrait',
    description: 'Structured corporate tax invoice enclosed in a crisp box frame with cell-grid borders and explicit bank/declaration panels.',
    bestFor: 'Wholesalers, Distributors, Manufacturing & Hardware',
  },
  {
    id: 'compact_thermal',
    name: 'Compact Thermal (80mm)',
    shortName: '80mm Thermal',
    badge: 'Counter POS',
    paperFormat: '80mm Roll',
    description: 'Point-of-sale 80mm thermal strip layout featuring monospace columns, dashed separators, GST breakup, and scannable QR.',
    bestFor: 'Retail Counters, Hardware Stores & Walk-in Cash Billing',
  },
];

export const INVOICE_ACCENTS = {
  indigo: {
    id: 'indigo',
    label: 'Fintech Indigo',
    swatchBg: 'bg-indigo-600',
    swatchRing: 'ring-indigo-500',
    stripeBg: 'bg-indigo-600',
    tintBg: 'bg-indigo-50/80',
    tintBorder: 'border-indigo-200',
    accentText: 'text-indigo-700',
    headingAccent: 'text-indigo-950',
    tableHeadBg: 'bg-slate-100/90',
    classicHeadBg: 'bg-indigo-50/70',
    totalBarBorder: 'border-indigo-600',
    totalPillBg: 'bg-indigo-600 text-white',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  slate: {
    id: 'slate',
    label: 'Midnight Slate',
    swatchBg: 'bg-slate-900',
    swatchRing: 'ring-slate-700',
    stripeBg: 'bg-slate-900',
    tintBg: 'bg-slate-100/80',
    tintBorder: 'border-slate-300',
    accentText: 'text-slate-900',
    headingAccent: 'text-slate-950',
    tableHeadBg: 'bg-slate-100',
    classicHeadBg: 'bg-slate-100/90',
    totalBarBorder: 'border-slate-900',
    totalPillBg: 'bg-slate-900 text-white',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
  emerald: {
    id: 'emerald',
    label: 'Ledger Emerald',
    swatchBg: 'bg-emerald-600',
    swatchRing: 'ring-emerald-500',
    stripeBg: 'bg-emerald-600',
    tintBg: 'bg-emerald-50/80',
    tintBorder: 'border-emerald-200',
    accentText: 'text-emerald-700',
    headingAccent: 'text-emerald-950',
    tableHeadBg: 'bg-emerald-50/70',
    classicHeadBg: 'bg-emerald-50/70',
    totalBarBorder: 'border-emerald-700',
    totalPillBg: 'bg-emerald-700 text-white',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  amber: {
    id: 'amber',
    label: 'Heritage Amber',
    swatchBg: 'bg-amber-600',
    swatchRing: 'ring-amber-500',
    stripeBg: 'bg-amber-600',
    tintBg: 'bg-amber-50/80',
    tintBorder: 'border-amber-200',
    accentText: 'text-amber-800',
    headingAccent: 'text-amber-950',
    tableHeadBg: 'bg-amber-50/70',
    classicHeadBg: 'bg-amber-50/70',
    totalBarBorder: 'border-amber-700',
    totalPillBg: 'bg-amber-700 text-white',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  rose: {
    id: 'rose',
    label: 'Executive Crimson',
    swatchBg: 'bg-rose-600',
    swatchRing: 'ring-rose-500',
    stripeBg: 'bg-rose-600',
    tintBg: 'bg-rose-50/80',
    tintBorder: 'border-rose-200',
    accentText: 'text-rose-700',
    headingAccent: 'text-rose-950',
    tableHeadBg: 'bg-rose-50/60',
    classicHeadBg: 'bg-rose-50/70',
    totalBarBorder: 'border-rose-700',
    totalPillBg: 'bg-rose-700 text-white',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export const getTemplateMeta = (templateId) => {
  return INVOICE_TEMPLATES.find((t) => t.id === templateId) || INVOICE_TEMPLATES[0];
};

export const getAccentConfig = (accentId) => {
  return INVOICE_ACCENTS[accentId] || INVOICE_ACCENTS.indigo;
};
