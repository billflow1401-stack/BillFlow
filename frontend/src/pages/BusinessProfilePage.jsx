import React, { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import InvoiceTemplateStudio from '../components/invoice/InvoiceTemplateStudio';
import { formatApiError, extractFieldErrors } from '../utils/apiError';

const PROFILE_SECTIONS = [
  { id: 'section-identity', label: 'Identity' },
  { id: 'section-address', label: 'Address' },
  { id: 'section-bank', label: 'Bank & UPI' },
  { id: 'section-series', label: 'Series & Logo' },
  { id: 'section-studio', label: 'Template Studio' },
  { id: 'section-signature', label: 'Seal & Signature' },
];

const BusinessProfilePage = () => {
  const [form, setForm] = useState({
    name: '', ownerName: '', tagline: '', address: '', city: '', state: '', pinCode: '', country: 'India',
    gstin: '', pan: '', phone: '', alternatePhone: '', email: '', website: '', logoUrl: '',
    bankDetails: { bankName: '', accountNumber: '', ifsc: '', branchName: '', accountName: '', upiId: '' },
    invoiceSettings: { prefix: 'INV-', defaultDueDays: 7, notes: '', template: 'executive_minimal', accentColor: 'indigo' },
    signature: { url: '', signerName: '', designation: 'Authorized Signatory' },
    seal: { url: '' }
  });
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [activeSection, setActiveSection] = useState('section-identity');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '', errors: [] });
  const [fieldErrors, setFieldErrors] = useState({});
  const messageBannerRef = useRef(null);

  const mapBusinessToForm = (biz) => ({
    name: biz.name || '',
    ownerName: biz.ownerName || '',
    tagline: biz.tagline || '',
    address: biz.address || '',
    city: biz.city || '',
    state: biz.state || '',
    pinCode: biz.pinCode || '',
    country: biz.country || 'India',
    gstin: biz.gstin || '',
    pan: biz.pan || '',
    phone: biz.phone || '',
    alternatePhone: biz.alternatePhone || '',
    email: biz.email || '',
    website: biz.website || '',
    logoUrl: biz.logoUrl || '',
    bankDetails: {
      bankName: biz.bankDetails?.bankName || '',
      accountNumber: biz.bankDetails?.accountNumber || '',
      ifsc: biz.bankDetails?.ifsc || '',
      branchName: biz.bankDetails?.branchName || '',
      accountName: biz.bankDetails?.accountName || '',
      upiId: biz.bankDetails?.upiId || ''
    },
    invoiceSettings: {
      prefix: biz.invoiceSettings?.prefix || 'INV-',
      defaultDueDays: biz.invoiceSettings?.defaultDueDays ?? 7,
      notes: biz.invoiceSettings?.notes || '',
      template: biz.invoiceSettings?.template || 'executive_minimal',
      accentColor: biz.invoiceSettings?.accentColor || 'indigo'
    },
    signature: {
      url: biz.signature?.url || '',
      signerName: biz.signature?.signerName || biz.ownerName || '',
      designation: biz.signature?.designation || 'Authorized Signatory'
    },
    seal: {
      url: biz.seal?.url || ''
    }
  });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get('/business/profile');
        const loaded = mapBusinessToForm(res.data.data.business);
        setForm(loaded);
        setSavedSnapshot(JSON.stringify(loaded));
      } catch {
        setMessage({ text: 'Failed to load business profile.', type: 'error' });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const formattedValue = (name === 'gstin' || name === 'pan') ? value.toUpperCase() : value;
    setForm(prev => ({ ...prev, [name]: formattedValue }));
    if (fieldErrors[name]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleNestedChange = (section, field, value) => {
    const formattedValue = (section === 'bankDetails' && field === 'ifsc') ? value.toUpperCase() : value;
    setForm(prev => ({
      ...prev,
      [section]: { ...prev[section], [field]: formattedValue }
    }));
    const fullPath = `${section}.${field}`;
    if (fieldErrors[fullPath]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[fullPath];
        return next;
      });
    }
  };

  const handleSignatureUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Signature file must be under 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setForm(prev => ({
        ...prev,
        signature: {
          ...prev.signature,
          url: event.target.result
        }
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSealUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Company seal file must be under 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setForm(prev => ({
        ...prev,
        seal: {
          ...prev.seal,
          url: event.target.result
        }
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleClearSignature = () => {
    setForm(prev => ({
      ...prev,
      signature: {
        ...prev.signature,
        url: ''
      }
    }));
  };

  const handleClearSeal = () => {
    setForm(prev => ({
      ...prev,
      seal: {
        ...prev.seal,
        url: ''
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ text: '', type: '', errors: [] });
    try {
      const prevSaved = savedSnapshot ? JSON.parse(savedSnapshot) : null;
      // Avoid re-uploading multi-MB base64 signature/seal images unless actually modified
      const payload = {
        ...form,
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pinCode: form.pinCode.trim(),
        country: form.country.trim(),
        gstin: form.gstin.trim().toUpperCase(),
        pan: form.pan.trim().toUpperCase(),
        phone: form.phone.trim(),
        alternatePhone: form.alternatePhone.trim(),
        email: form.email.trim(),
        website: form.website.trim(),
        bankDetails: {
          bankName: form.bankDetails.bankName.trim(),
          accountNumber: form.bankDetails.accountNumber.trim(),
          ifsc: form.bankDetails.ifsc.trim().toUpperCase(),
          branchName: form.bankDetails.branchName.trim(),
          accountName: form.bankDetails.accountName.trim(),
          upiId: form.bankDetails.upiId.trim()
        },
        signature: {
          signerName: form.signature.signerName.trim(),
          designation: form.signature.designation.trim(),
          ...(prevSaved && form.signature.url === prevSaved.signature?.url ? {} : { url: form.signature.url })
        },
        seal: {
          ...(prevSaved && form.seal.url === prevSaved.seal?.url ? {} : { url: form.seal.url })
        }
      };
      if (prevSaved && form.logoUrl === prevSaved.logoUrl) {
        delete payload.logoUrl;
      }

      const res = await api.patch('/business/profile', payload);
      const updatedForm = res.data?.data?.business
        ? mapBusinessToForm(res.data.data.business)
        : form;
      setForm(updatedForm);
      setSavedSnapshot(JSON.stringify(updatedForm));
      setMessage({ text: 'Profile updated successfully!', type: 'success', errors: [] });
      setFieldErrors({});
    } catch (err) {
      const fieldMap = extractFieldErrors(err);
      setFieldErrors(fieldMap);
      const msg = formatApiError(err, 'Update failed.');
      const errList = Array.isArray(err.response?.data?.errors) ? err.response.data.errors : [];
      setMessage({ text: msg, type: 'error', errors: errList });
      setTimeout(() => {
        messageBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
    } finally {
      setSaving(false);
    }
  };

  const isDirty = Boolean(savedSnapshot) && JSON.stringify(form) !== savedSnapshot;

  const handleDiscardChanges = () => {
    if (!savedSnapshot) return;
    setForm(JSON.parse(savedSnapshot));
    setFieldErrors({});
    setMessage({ text: '', type: '', errors: [] });
  };

  const jumpToSection = (sectionId) => {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const readinessChecks = [
    { label: 'Legal Name', done: Boolean(form.name?.trim()) },
    { label: 'State & Address', done: Boolean(form.state?.trim() && form.address?.trim()) },
    { label: 'GSTIN Set', done: Boolean(form.gstin?.trim()) },
    { label: 'Bank / UPI', done: Boolean((form.bankDetails.accountNumber?.trim() && form.bankDetails.ifsc?.trim()) || form.bankDetails.upiId?.trim()) },
    { label: 'Signatory', done: Boolean(form.signature.signerName?.trim() || form.ownerName?.trim()) },
  ];
  const readinessScore = Math.round((readinessChecks.filter(c => c.done).length / readinessChecks.length) * 100);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Spinner size="lg" />
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-16 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Business Profile &amp; Billing Settings</h1>
          <p className="text-sm text-slate-500 mt-1">Configure legal entity credentials, GSTIN, NEFT bank details, invoice numbering, and seals.</p>
        </div>
        <Badge variant={readinessScore === 100 ? 'success' : 'purple'} size="md" dot>
          {readinessScore}% Invoice Ready
        </Badge>
      </div>

      {/* Readiness & Quick Section Jump Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Invoice Readiness Checklist</h2>
            <p className="text-xs text-slate-500 mt-0.5">Complete all sections for audit-ready PDF bills &amp; tax compliance.</p>
          </div>
          <span className="font-mono font-bold text-sm text-indigo-700">{readinessScore}% Complete</span>
        </div>
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-3.5">
          <div
            className={`h-full rounded-full transition-all duration-500 ${readinessScore === 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
            style={{ width: `${readinessScore}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {readinessChecks.map(c => (
            <span
              key={c.label}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                c.done
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}
            >
              <span>{c.done ? '✓' : '○'}</span>
              <span>{c.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Quick Section Jump Tabs */}
      <nav
        aria-label="Profile section navigation"
        className="sticky top-[64px] md:top-[72px] z-20 bg-white/90 backdrop-blur-md border border-slate-200/85 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06)] rounded-2xl p-1.5 flex items-center gap-1.5 overflow-x-auto"
      >
        {PROFILE_SECTIONS.map((sec) => {
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              data-section-tab={sec.id}
              onClick={() => jumpToSection(sec.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              {sec.label}
            </button>
          );
        })}
      </nav>

      {message.text && (
        <div ref={messageBannerRef} className={`p-4 rounded-2xl flex items-start gap-3 text-sm shadow-2xs ${
          message.type === 'error'
            ? 'bg-rose-50 text-rose-800 border border-rose-200/80'
            : 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
        }`}>
          {message.type === 'error' ? (
            <svg className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
          ) : (
            <svg className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
          )}
          <div>
            <div className="font-bold">
              {message.type === 'error' ? 'Validation Error' : 'Success'}
            </div>
            <p className="mt-0.5 text-xs">{message.text}</p>
            {message.errors && message.errors.length > 1 && (
              <ul className="mt-2 list-disc list-inside text-xs space-y-1 text-rose-700">
                {message.errors.map((err, idx) => (
                  <li key={idx}>
                    {err.path ? <strong className="font-medium">{err.path}: </strong> : null}
                    {err.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Legal Entity & Tax Credentials */}
        <div id="section-identity" className="scroll-mt-32 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Legal Entity &amp; Tax Credentials</h2>
              <p className="text-xs text-slate-500">Trade name, GSTIN, PAN, and contact details printed on invoices</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Business Trade / Legal Name *"
              name="name"
              value={form.name}
              onChange={handleChange}
              error={fieldErrors['name']}
              placeholder="e.g. RAJESH BOREWELL"
              required
            />
            <Input
              label="Owner / Proprietor Name"
              name="ownerName"
              value={form.ownerName}
              onChange={handleChange}
              error={fieldErrors['ownerName']}
              placeholder="e.g. Rajesh Jha"
            />
            <div className="md:col-span-2">
              <Input
                label="Tagline / Business Specialization"
                name="tagline"
                value={form.tagline}
                onChange={handleChange}
                error={fieldErrors['tagline']}
                placeholder="e.g. Spl. in : Borewell Motor Repairing & Sales of Motors & Spare Parts"
              />
            </div>
            <Input
              label="Primary Contact Phone"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="e.g. 9321595520"
              error={fieldErrors['phone']}
            />
            <Input
              label="Alternate Phone / Contact"
              name="alternatePhone"
              value={form.alternatePhone}
              onChange={handleChange}
              placeholder="e.g. Deonarayan Jha 9423357405"
              error={fieldErrors['alternatePhone']}
            />
            <Input
              label="Official Email"
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="billing@yourdomain.com"
              error={fieldErrors['email']}
            />
            <Input
              label="Website"
              name="website"
              value={form.website}
              onChange={handleChange}
              placeholder="https://www.yourdomain.com"
              error={fieldErrors['website']}
            />
            <Input
              label="GSTIN (15 Digits)"
              name="gstin"
              value={form.gstin}
              onChange={handleChange}
              placeholder="27AAAAA0000A1Z5"
              error={fieldErrors['gstin']}
            />
            <Input
              label="Income Tax PAN (10 Digits)"
              name="pan"
              value={form.pan}
              onChange={handleChange}
              placeholder="AAAAA0000A"
              error={fieldErrors['pan']}
            />
          </div>
        </div>

        {/* Section 2: Address */}
        <div id="section-address" className="scroll-mt-32 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Principal Place of Business</h2>
              <p className="text-xs text-slate-500">Registered address used for statutory Place of Supply &amp; PDF headers</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Input
                label="Registered Street Address"
                name="address"
                value={form.address}
                onChange={handleChange}
                placeholder="Building, street, landmark"
                error={fieldErrors['address']}
              />
            </div>
            <Input
              label="City"
              name="city"
              value={form.city}
              onChange={handleChange}
              placeholder="City"
              error={fieldErrors['city']}
            />
            <Input
              label="State / Province"
              name="state"
              value={form.state}
              onChange={handleChange}
              placeholder="State name"
              error={fieldErrors['state']}
            />
            <Input
              label="PIN Code"
              name="pinCode"
              value={form.pinCode}
              onChange={handleChange}
              placeholder="6-digit postal PIN"
              error={fieldErrors['pinCode']}
            />
            <Input
              label="Country"
              name="country"
              value={form.country}
              onChange={handleChange}
              placeholder="India"
              error={fieldErrors['country']}
            />
          </div>
        </div>

        {/* Section 3: Bank & UPI Details */}
        <div id="section-bank" className="scroll-mt-32 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Bank, UPI &amp; NEFT/RTGS Settlement Details</h2>
                <p className="text-xs text-slate-500">Printed on tax invoices for wire transfers and dynamic Scan &amp; Pay UPI QR</p>
              </div>
            </div>
            {form.bankDetails.upiId?.trim() && (
              <Badge variant="success" size="xs" dot>Scan &amp; Pay QR Enabled</Badge>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Bank Name"
              value={form.bankDetails.bankName}
              onChange={e => handleNestedChange('bankDetails', 'bankName', e.target.value)}
              placeholder="e.g. State Bank of India or HDFC Bank"
              error={fieldErrors['bankDetails.bankName']}
            />
            <Input
              label="Bank Account Number"
              value={form.bankDetails.accountNumber}
              onChange={e => handleNestedChange('bankDetails', 'accountNumber', e.target.value)}
              placeholder="e.g. 50100023456789"
              error={fieldErrors['bankDetails.accountNumber']}
            />
            <Input
              label="IFSC Code (11 characters)"
              value={form.bankDetails.ifsc}
              onChange={e => handleNestedChange('bankDetails', 'ifsc', e.target.value)}
              placeholder="HDFC0001234"
              error={fieldErrors['bankDetails.ifsc']}
            />
            <Input
              label="Branch Name"
              value={form.bankDetails.branchName}
              onChange={e => handleNestedChange('bankDetails', 'branchName', e.target.value)}
              placeholder="e.g. Nariman Point, Mumbai"
              error={fieldErrors['bankDetails.branchName']}
            />
            <Input
              label="Account Beneficiary Name"
              value={form.bankDetails.accountName}
              onChange={e => handleNestedChange('bankDetails', 'accountName', e.target.value)}
              placeholder="Beneficiary name exactly as in bank account"
              error={fieldErrors['bankDetails.accountName']}
            />
            <Input
              label="UPI ID / VPA (Dynamic Scan & Pay QR)"
              name="upiId"
              value={form.bankDetails.upiId}
              onChange={e => handleNestedChange('bankDetails', 'upiId', e.target.value)}
              placeholder="e.g. business@okicici"
              helperText="Automatically adds an interactive UPI QR code to A4 & 80mm bills"
              error={fieldErrors['bankDetails.upiId']}
            />
          </div>
        </div>

        {/* Section 4: Invoice Settings & Branding */}
        <div id="section-series" className="scroll-mt-32 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl p-4 sm:p-6">
            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Invoice Series Defaults</h2>
                <p className="text-xs text-slate-500">Numbering prefix &amp; standard terms</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Number Prefix"
                  value={form.invoiceSettings.prefix}
                  onChange={e => handleNestedChange('invoiceSettings', 'prefix', e.target.value)}
                  placeholder="INV-"
                  error={fieldErrors['invoiceSettings.prefix']}
                />
                <Input
                  label="Grace Days"
                  type="number"
                  min="0"
                  max="365"
                  value={form.invoiceSettings.defaultDueDays}
                  onChange={e => handleNestedChange('invoiceSettings', 'defaultDueDays', parseInt(e.target.value) || 0)}
                  placeholder="7"
                  error={fieldErrors['invoiceSettings.defaultDueDays']}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">Standard Terms &amp; Conditions</label>
                <textarea
                  rows="3"
                  value={form.invoiceSettings.notes}
                  onChange={e => handleNestedChange('invoiceSettings', 'notes', e.target.value)}
                  placeholder="1. Goods once sold will not be taken back.&#10;2. Interest @ 18% p.a. on overdue invoices."
                  className="block w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 transition-all"
                />
              </div>
            </div>
          </div>

          <div className="bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl p-4 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Branding &amp; Logo URL</h2>
                  <p className="text-xs text-slate-500">High-resolution PNG/SVG logo for digital invoices</p>
                </div>
              </div>

              <Input
                label="Logo Direct Image URL"
                name="logoUrl"
                value={form.logoUrl}
                onChange={handleChange}
                placeholder="https://example.com/logo.png"
                error={fieldErrors['logoUrl']}
              />
            </div>

            {form.logoUrl && (
              <div className="mt-4 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center gap-3">
                <img src={form.logoUrl} alt="Business Logo Preview" className="w-12 h-12 rounded-lg object-contain bg-white border border-slate-200 p-1" />
                <span className="text-xs text-slate-600 font-medium">Logo URL configured</span>
              </div>
            )}
          </div>
        </div>

        {/* Section 4B: Visual Invoice Template Studio */}
        <div id="section-studio" className="scroll-mt-32">
          <InvoiceTemplateStudio
            form={form}
            onSelectTemplate={(tplId) => handleNestedChange('invoiceSettings', 'template', tplId)}
            onSelectAccent={(accentId) => handleNestedChange('invoiceSettings', 'accentColor', accentId)}
          />
        </div>

        {/* Section 5: Authorized Signature & Company Seal */}
        <div id="section-signature" className="scroll-mt-32 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_12px_rgba(15,23,42,0.03)] border border-slate-200/85 rounded-2xl p-4 sm:p-6">
          <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Authorized Signature &amp; Company Seal</h2>
              <p className="text-xs text-slate-500">Provide signatory details and stamp artwork rendered on PDF tax invoices</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Input
              label="Authorized Signer Full Name"
              value={form.signature.signerName}
              onChange={e => handleNestedChange('signature', 'signerName', e.target.value)}
              placeholder={form.ownerName || "e.g. Rajesh Kumar"}
              error={fieldErrors['signature.signerName']}
            />

            <Input
              label="Signer Designation / Title"
              value={form.signature.designation}
              onChange={e => handleNestedChange('signature', 'designation', e.target.value)}
              placeholder="e.g. Proprietor, Director, Authorized Signatory"
              error={fieldErrors['signature.designation']}
            />

            {/* Signature Upload */}
            <div className="border border-slate-200/90 rounded-2xl p-4 bg-slate-50/60">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Authorized Signature Image
              </label>
              <p className="text-[11px] text-slate-500 mb-3">
                Scanned signature or transparent PNG (max 2MB)
              </p>

              {form.signature.url ? (
                <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
                  <div className="w-32 h-14 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
                    <img src={form.signature.url} alt="Signature Preview" className="max-h-full max-w-full object-contain" />
                  </div>
                  <div className="space-y-1">
                    <Badge variant="success" size="xs">✓ Uploaded</Badge>
                    <button
                      type="button"
                      onClick={handleClearSignature}
                      className="text-xs text-rose-600 hover:text-rose-800 font-semibold block cursor-pointer"
                    >
                      Remove / Change
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-2xs">
                    <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload Signature Image
                    <input type="file" accept="image/*" onChange={handleSignatureUpload} className="hidden" />
                  </label>
                  <span className="text-[11px] text-slate-400 block mt-2">If empty, system generates a stylized digital script signature automatically.</span>
                </div>
              )}
            </div>

            {/* Seal Upload */}
            <div className="border border-slate-200/90 rounded-2xl p-4 bg-slate-50/60">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                Official Company Seal / Stamp
              </label>
              <p className="text-[11px] text-slate-500 mb-3">
                Scanned round/oval rubber stamp (max 2MB)
              </p>

              {form.seal.url ? (
                <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
                  <div className="w-16 h-16 bg-slate-50 rounded-full border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
                    <img src={form.seal.url} alt="Seal Preview" className="max-h-full max-w-full object-contain" />
                  </div>
                  <div className="space-y-1">
                    <Badge variant="success" size="xs">✓ Uploaded</Badge>
                    <button
                      type="button"
                      onClick={handleClearSeal}
                      className="text-xs text-rose-600 hover:text-rose-800 font-semibold block cursor-pointer"
                    >
                      Remove / Change
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-2xs">
                    <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload Company Seal
                    <input type="file" accept="image/*" onChange={handleSealUpload} className="hidden" />
                  </label>
                  <span className="text-[11px] text-slate-400 block mt-2">If empty, system provides an official circular digital verification seal.</span>
                </div>
              )}
            </div>

            {/* Live Preview on Invoices */}
            <div className="md:col-span-2 border border-indigo-200/70 rounded-2xl p-4 sm:p-5 bg-indigo-50/35">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                    Live Document Signature Preview
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md">
                    Preview of how your authorized signatory block, seal, and cryptographic authenticity stamp appear on finalized customer invoices.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs w-full sm:w-auto sm:min-w-[260px]">
                  <p className="text-xs font-bold text-slate-900 text-right">For {form.name || 'Your Business Name'}</p>
                  <div className="h-16 flex items-center justify-end gap-3 my-1">
                    {form.seal.url ? (
                      <img src={form.seal.url} alt="Seal Preview" className="w-14 h-14 object-contain rounded-full border border-indigo-200 p-0.5" />
                    ) : (
                      <div className="w-12 h-12 rounded-full border-2 border-dashed border-indigo-200 bg-indigo-50 flex flex-col items-center justify-center text-center p-1 select-none">
                        <span className="text-[7px] font-extrabold uppercase tracking-widest text-indigo-700 leading-none">OFFICIAL</span>
                        <span className="text-[6.5px] font-bold text-slate-500 mt-0.5 leading-none">SEAL</span>
                      </div>
                    )}

                    {form.signature.url ? (
                      <img src={form.signature.url} alt="Signature Preview" className="max-h-12 max-w-[150px] object-contain" />
                    ) : (
                      <div className="font-['Brush_Script_MT',cursive,'Caveat',serif] text-2xl text-indigo-950 italic tracking-wider select-none px-2 py-1 transform -rotate-1">
                        {form.signature.signerName || form.ownerName || 'Authorized Signatory'}
                      </div>
                    )}
                  </div>

                  <div className="w-full max-w-[12rem] sm:w-48 border-t border-slate-300 pt-1 text-right ml-auto">
                    <p className="text-xs font-bold text-slate-900 leading-tight">
                      {form.signature.signerName || form.ownerName || 'Authorized Signatory'}
                    </p>
                    <p className="text-[10px] font-medium text-slate-500 leading-tight mt-0.5">
                      {form.signature.designation || 'Authorized Signatory'}
                    </p>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[9px] font-semibold text-emerald-700">
                      <svg className="w-2.5 h-2.5 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                      <span>Digitally Signed &amp; Verified</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            loading={saving}
            size="lg"
            className="w-full sm:w-auto"
            leftIcon={
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
              </svg>
            }
          >
            {saving ? 'Saving Profile...' : 'Save Business Profile'}
          </Button>
        </div>

        {/* Floating Sticky Unsaved Changes Bar */}
        {isDirty && (
          <div
            data-unsaved-bar="true"
            className="sticky bottom-2 sm:bottom-4 z-30 bf-modal-in"
          >
            <div className="bg-[#0B0F19]/95 backdrop-blur-md text-white rounded-2xl shadow-[0_18px_40px_-10px_rgba(15,23,42,0.45)] border border-slate-700/80 px-3.5 sm:px-5 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                <div>
                  <p className="text-xs font-bold text-white">You have unsaved profile changes</p>
                  <p className="text-[11px] text-slate-400">Save to apply updates across new invoices and templates.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleDiscardChanges}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Discard
                </button>
                <Button
                  type="submit"
                  size="sm"
                  loading={saving}
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

export default BusinessProfilePage;
