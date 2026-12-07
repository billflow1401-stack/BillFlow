import React, { useMemo } from 'react';
import InvoiceDocumentRenderer from './InvoiceDocumentRenderer';
import { INVOICE_TEMPLATES, INVOICE_ACCENTS, getTemplateMeta } from './invoiceTemplates';
import Badge from '../ui/Badge';

const TemplateWireframe = ({ templateId, accentBg }) => {
  if (templateId === 'classic_enterprise') {
    return (
      <div className="w-12 h-15 rounded border-2 border-slate-700 bg-white p-1 flex flex-col justify-between shrink-0 shadow-2xs">
        <div className="h-2 w-full bg-slate-200 border border-slate-300" />
        <div className="grid grid-cols-2 gap-0.5">
          <div className="h-2.5 border border-slate-300 bg-slate-50" />
          <div className="h-2.5 border border-slate-300 bg-slate-50" />
        </div>
        <div className="space-y-0.5 border border-slate-300 p-0.5">
          <div className="h-1 bg-slate-300" />
          <div className="h-1 bg-slate-200" />
          <div className="h-1 bg-slate-200" />
        </div>
        <div className="flex justify-between items-center pt-0.5 border-t border-slate-300">
          <div className="w-2.5 h-2.5 border border-slate-400" />
          <div className={`w-4 h-1.5 ${accentBg}`} />
        </div>
      </div>
    );
  }

  if (templateId === 'compact_thermal') {
    return (
      <div className="w-12 h-15 flex items-center justify-center shrink-0">
        <div className="w-8 h-14 bg-white border border-dashed border-slate-400 rounded-xs p-1 flex flex-col justify-between shadow-2xs">
          <div className="space-y-0.5 flex flex-col items-center">
            <div className="w-4 h-1 bg-slate-800 rounded-full" />
            <div className="w-5 h-0.5 bg-slate-400" />
          </div>
          <div className="border-t border-dashed border-slate-300 pt-0.5 space-y-0.5">
            <div className="h-0.5 bg-slate-500 w-full" />
            <div className="h-0.5 bg-slate-300 w-4/5" />
            <div className="h-0.5 bg-slate-500 w-full" />
          </div>
          <div className="border-t border-dashed border-slate-300 pt-0.5 flex justify-between items-center">
            <div className="w-2.5 h-2.5 bg-slate-800" />
            <div className="w-2.5 h-1 bg-slate-900" />
          </div>
        </div>
      </div>
    );
  }

  // executive_minimal
  return (
    <div className="w-12 h-15 rounded-md border border-slate-200 bg-white p-1 flex flex-col justify-between shrink-0 shadow-2xs">
      <div className={`h-1 w-full rounded-full ${accentBg}`} />
      <div className="flex justify-between items-center">
        <div className="w-4 h-1.5 bg-slate-800 rounded-xs" />
        <div className="w-3 h-2 bg-indigo-50 border border-indigo-200 rounded-xs" />
      </div>
      <div className="grid grid-cols-2 gap-1">
        <div className="h-2.5 rounded-xs bg-slate-100" />
        <div className="h-2.5 rounded-xs bg-slate-100" />
      </div>
      <div className="space-y-0.5">
        <div className="h-1 bg-slate-200 rounded-full" />
        <div className="h-1 bg-slate-100 rounded-full" />
      </div>
      <div className="flex justify-between items-center">
        <div className="w-2.5 h-2.5 rounded bg-slate-200" />
        <div className={`w-4 h-1.5 rounded-xs ${accentBg}`} />
      </div>
    </div>
  );
};

const InvoiceTemplateStudio = ({ form, onSelectTemplate, onSelectAccent }) => {
  const activeTemplate = form.invoiceSettings?.template || 'executive_minimal';
  const activeAccent = form.invoiceSettings?.accentColor || 'indigo';
  const accentObj = INVOICE_ACCENTS[activeAccent] || INVOICE_ACCENTS.indigo;
  const activeMeta = getTemplateMeta(activeTemplate);

  const sampleInvoice = useMemo(() => ({
    invoiceNumber: `${form.invoiceSettings?.prefix || 'INV-'}2048`,
    date: new Date().toISOString(),
    billingMode: 'GST-Registered',
    placeOfSupply: form.state || 'Maharashtra',
    placeOfSupplyStateCode: '27',
    status: 'Paid',
    notes: form.invoiceSettings?.notes || 'Thank you for choosing our enterprise services.',
    customerSnapshot: {
      name: 'Apex Precision Controls Pvt. Ltd.',
      billingAddress: 'Plot 14, MIDC Industrial Estate',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411019',
      gstin: '27AABCU9603R1ZM',
      billingMode: 'GST-Registered',
    },
    items: [
      {
        name: '3-Phase Automatic Starter Panel',
        description: 'Dry-run protection with digital volt/amp indicator',
        hsnSac: '8537',
        quantity: 2,
        unit: 'pcs',
        unitPrice: '4500.00',
        discount: '500.00',
        taxableValue: '8500.00',
        gstRate: 18,
        taxAmount: '1530.00',
        lineTotal: '10030.00',
      },
      {
        name: 'Commissioning & Testing Service',
        description: 'On-site load calibration',
        hsnSac: '9987',
        quantity: 1,
        unit: 'job',
        unitPrice: '1500.00',
        discount: '0.00',
        taxableValue: '1500.00',
        gstRate: 18,
        taxAmount: '270.00',
        lineTotal: '1770.00',
      },
    ],
    summary: {
      subTotal: '10500.00',
      discountTotal: '500.00',
      taxableTotal: '10000.00',
      cgstTotal: '900.00',
      sgstTotal: '900.00',
      igstTotal: '0.00',
      taxTotal: '1800.00',
      grandTotal: '11800.00',
    },
    paymentStatus: {
      paidAmount: '11800.00',
      settlementDiscount: '0.00',
      balanceDue: '0.00',
    },
    digitalSignature: {
      verificationCode: 'BF-PREVIEW-2048',
    },
  }), [form.invoiceSettings?.prefix, form.invoiceSettings?.notes, form.state]);

  const previewBusiness = useMemo(() => ({
    name: form.name || 'BillFlow Demo Enterprises',
    ownerName: form.ownerName || 'Rajesh Jha',
    tagline: form.tagline || 'Industrial Electricals & Precision Controls',
    address: form.address || 'Shop 12, Station Road',
    city: form.city || 'Mumbai',
    state: form.state || 'Maharashtra',
    pinCode: form.pinCode || '400001',
    country: form.country || 'India',
    phone: form.phone || '+91 98200 11223',
    email: form.email || 'billing@company.com',
    website: form.website || '',
    gstin: form.gstin || '27AAAAA0000A1Z5',
    pan: form.pan || 'AAAAA0000A',
    logoUrl: form.logoUrl || '',
    bankDetails: form.bankDetails || {},
    signature: {
      url: form.signature?.url || '',
      signerName: form.signature?.signerName || form.ownerName || form.name || 'Authorized Signatory',
      designation: form.signature?.designation || 'Authorized Signatory',
    },
    seal: {
      url: form.seal?.url || '',
    },
  }), [form]);

  return (
    <div className="bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl overflow-hidden">
      {/* Studio Header */}
      <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Visual Invoice Template Studio</h2>
              <Badge variant="purple" size="xs">Live Preview</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose the default print &amp; PDF layout using your saved company logo, bank details, seal, and signature.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={form.bankDetails?.upiId?.trim() ? 'success' : 'neutral'} size="xs">
            {form.bankDetails?.upiId?.trim() ? '✓ UPI QR Active' : 'UPI QR Optional'}
          </Badge>
          <Badge variant={form.logoUrl ? 'success' : 'neutral'} size="xs">
            {form.logoUrl ? '✓ Logo Active' : 'Logo Optional'}
          </Badge>
          <Badge variant={form.signature?.url ? 'success' : 'info'} size="xs">
            {form.signature?.url ? '✓ Custom Signature' : 'Auto Script Signature'}
          </Badge>
          <Badge variant={form.seal?.url ? 'success' : 'neutral'} size="xs">
            {form.seal?.url ? '✓ Custom Seal' : 'Digital Seal'}
          </Badge>
        </div>
      </div>

      {/* Studio Body */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200/80">
        {/* Left Controls: 3 Theme Cards + Accent Swatches */}
        <div className="xl:col-span-5 min-w-0 p-4 sm:p-6 space-y-6 bg-slate-50/40">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-3">
              Select Printed Invoice Theme
            </label>
            <div className="space-y-3">
              {INVOICE_TEMPLATES.map((tpl) => {
                const selected = activeTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    data-template-option={tpl.id}
                    onClick={() => onSelectTemplate(tpl.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                      selected
                        ? 'bg-white border-indigo-500 ring-4 ring-indigo-500/10 shadow-sm'
                        : 'bg-white/80 border-slate-200/90 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <TemplateWireframe templateId={tpl.id} accentBg={accentObj.swatchBg} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900">{tpl.name}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          selected
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {tpl.paperFormat}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {tpl.description}
                      </p>
                      <p className="text-[10.5px] font-semibold text-slate-400 mt-1.5">
                        Best for: {tpl.bestFor}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color Selector */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Document Accent Color
              </label>
              <span className="text-[11px] font-semibold text-slate-500">
                {activeTemplate === 'compact_thermal' ? 'Monochrome on 80mm roll' : accentObj.label}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {Object.values(INVOICE_ACCENTS).map((swatch) => {
                const isSelected = activeAccent === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={swatch.label}
                    disabled={activeTemplate === 'compact_thermal'}
                    onClick={() => onSelectAccent(swatch.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                      activeTemplate === 'compact_thermal'
                        ? 'opacity-45 cursor-not-allowed border-slate-200 bg-white text-slate-400'
                        : isSelected
                          ? 'border-slate-900 bg-white text-slate-900 shadow-2xs ring-2 ring-slate-900/10 cursor-pointer'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${swatch.swatchBg} shrink-0`} />
                    <span>{swatch.label.split(' ')[1] || swatch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/70 p-3.5 text-xs text-indigo-950">
            <span className="font-bold">Tip:</span> Logo URL, Signature, and Company Seal configured below on this page automatically render inside whichever template you pick. Remember to click <strong>Save Business Profile</strong> at the bottom to make it your workspace default.
          </div>
        </div>

        {/* Right Live Studio Preview Canvas */}
        <div className="xl:col-span-7 min-w-0 bg-[#E2E8F0]/65 p-3.5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{activeMeta.name} — Live Sheet Preview</span>
            </div>
            <span className="text-[11px] font-mono font-semibold text-slate-500 bg-white/80 px-2.5 py-0.5 rounded-full border border-slate-200">
              {activeMeta.paperFormat}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-auto max-h-[600px] rounded-xl border border-slate-300/80 bg-slate-100/70 p-2 sm:p-4 shadow-inner">
            <div className={`${
              activeTemplate === 'compact_thermal'
                ? 'max-w-[345px] mx-auto bg-white shadow-md rounded-sm p-2.5 sm:p-3 border border-slate-200'
                : 'bg-white shadow-md rounded-xl p-3 sm:p-6 border border-slate-200/80 origin-top'
            }`}>
              <InvoiceDocumentRenderer
                invoice={sampleInvoice}
                businessSnapshot={previewBusiness}
                template={activeTemplate}
                accentColor={activeAccent}
                compact={true}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceTemplateStudio;
