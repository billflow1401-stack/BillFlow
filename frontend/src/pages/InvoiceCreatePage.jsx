import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import { Card } from '../components/ui/Card';
import api from '../api/axios';
import { formatApiError } from '../utils/apiError';
import { formatCurrency, getTodayLocalDate, toLocalIsoDateTime } from '../utils/formatters';
import { INDIAN_STATES, getStateCodeFromGstin } from '../utils/gstStateCodes';

const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/;

const normalizePhone = (p) => {
  if (!p) return '';
  const d = String(p).replace(/\D/g, '');
  return d.length === 12 && d.startsWith('91')
    ? d.slice(2)
    : (d.length === 11 && d.startsWith('0') ? d.slice(1) : d);
};

const normalizeItemName = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();

const findCatalogMatch = (catalogItems, rawName, preferredType) => {
  const norm = normalizeItemName(rawName);
  if (!norm) return null;
  return (
    catalogItems.find(it => normalizeItemName(it.name) === norm && (!preferredType || it.type === preferredType)) ||
    catalogItems.find(it => normalizeItemName(it.name) === norm) ||
    null
  );
};

const levenshteinDistance = (a, b) => {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
};

const extractNumericTokens = (str) => (String(str).match(/\d+(?:\.\d+)?/g) || []).join(',');

const findSimilarCatalogItem = (catalogItems, rawName, preferredType) => {
  const norm = normalizeItemName(rawName);
  if (norm.length < 5) return null;
  const inputNums = extractNumericTokens(norm);
  let best = null;
  let bestDist = Infinity;

  for (const it of catalogItems) {
    const candNorm = normalizeItemName(it.name);
    if (!candNorm || candNorm === norm) continue;
    if (extractNumericTokens(candNorm) !== inputNums) continue;
    if (Math.abs(candNorm.length - norm.length) > 2) continue;

    const dist = levenshteinDistance(norm, candNorm);
    const maxAllowed = norm.length >= 10 ? 2 : 1;
    if (dist <= maxAllowed && (dist < bestDist || (dist === bestDist && it.type === preferredType))) {
      best = it;
      bestDist = dist;
    }
  }
  return best;
};

const PAYMENT_METHOD_ICONS = {
  Cash: (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
  UPI: (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
  Card: (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
    </svg>
  ),
  'Bank Transfer': (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" />
    </svg>
  ),
  Cheque: (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  Unpaid: (
    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
};

const InvoiceCreatePage = () => {
  const [billingMode, setBillingMode] = useState('General'); // 'General' | 'GST-Registered'
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);

  // Payment settlement state
  const [showQuickDetails, setShowQuickDetails] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isCustomPaymentAmount, setIsCustomPaymentAmount] = useState(false);
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isFinalSettlement, setIsFinalSettlement] = useState(false);
  const [settlementReason, setSettlementReason] = useState('Customer Verbal Negotiation / Agreed Discount');
  const [quickCustomer, setQuickCustomer] = useState({
    name: '',
    phone: '',
    address: '',
    state: ''
  });
  const [showPhoneOnInvoice, setShowPhoneOnInvoice] = useState(false);

  const normPhone = normalizePhone(quickCustomer.phone);
  const matchedExistingCustomer = normPhone.length >= 10
    ? customers.find(c => {
        const cNorm = normalizePhone(c.phone || c.normalizedPhone);
        return cNorm === normPhone;
      })
    : null;
  const isNewPhone = Boolean(normPhone.length >= 10 && !matchedExistingCustomer);
  const isMissingRequiredName = Boolean(normPhone.length > 0 && !matchedExistingCustomer && !quickCustomer.name?.trim());

  const handleQuickPhoneChange = (e) => {
    const rawVal = e.target.value;
    const norm = normalizePhone(rawVal);
    if (norm.length >= 10) {
      const match = customers.find(c => {
        const cNorm = normalizePhone(c.phone || c.normalizedPhone);
        return cNorm === norm;
      });
      if (match) {
        setQuickCustomer(prev => ({
          ...prev,
          phone: rawVal,
          name: match.name || prev.name || '',
          address: match.billingAddress || match.address || prev.address || '',
          state: match.state || prev.state || ''
        }));
        return;
      }
    }
    setQuickCustomer(prev => ({
      ...prev,
      phone: rawVal
    }));
  };

  const isAnonymous = billingMode === 'General' && (!showQuickDetails || (!quickCustomer.name?.trim() && !quickCustomer.phone?.trim()));

  useEffect(() => {
    if (isAnonymous && paymentMethod === 'Unpaid') {
      setPaymentMethod('Cash');
    }
    if (paymentMethod === 'Unpaid' && isFinalSettlement) {
      setIsFinalSettlement(false);
    }
  }, [isAnonymous, paymentMethod, isFinalSettlement]);

  // GST-Registered mode customer selection & validation
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [customerError, setCustomerError] = useState(null);
  const [registeredPlaceOfSupply, setRegisteredPlaceOfSupply] = useState('');
  const [registeredDeliveryState, setRegisteredDeliveryState] = useState('');

  const [date, setDate] = useState(getTodayLocalDate());
  const [notes, setNotes] = useState('');

  const [lineItems, setLineItems] = useState([
    { _id: crypto.randomUUID(), itemId: '', itemName: '', itemType: 'Product', quantity: 1, discount: 0, unitPriceOverride: '' }
  ]);
  const [openDropdownIndex, setOpenDropdownIndex] = useState(null);

  useEffect(() => {
    const handleDocumentClick = (e) => {
      if (!e.target.closest('.line-item-combobox')) {
        setOpenDropdownIndex(null);
      }
    };
    document.addEventListener('mousedown', handleDocumentClick);
    return () => document.removeEventListener('mousedown', handleDocumentClick);
  }, []);

  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const previewGrandTotalNum = preview?.summary?.grandTotal ? Number(preview.summary.grandTotal) : 0;
  const parsedPaymentNum = Number(paymentAmount);
  const canOfferFinalSettlement =
    paymentMethod !== 'Unpaid' &&
    previewGrandTotalNum > 0 &&
    paymentAmount !== '' &&
    !isNaN(parsedPaymentNum) &&
    parsedPaymentNum >= 0 &&
    parsedPaymentNum < (previewGrandTotalNum - 0.009);
  const effectiveFinalSettlement = isFinalSettlement && canOfferFinalSettlement;

  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const editInvoiceId = queryParams.get('edit');
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    let active = true;
    if (editInvoiceId) {
      queueMicrotask(() => {
        if (active) {
          setIsEditing(true);
          fetchInvoiceToEdit(editInvoiceId);
        }
      });
    }
    return () => { active = false; };
  }, [editInvoiceId]);

  const fetchInvoiceToEdit = async (id) => {
    setLoading(true);
    try {
      const res = await api.get(`/invoices/${id}`);
      const data = res.data;
      if (data) {
        const inv = data.data.invoice;
        if (inv.status !== 'Draft') {
          setError('Cannot edit a finalized invoice.');
          setLoading(false);
          return;
        }

        const mode = inv.billingMode || (inv.customerSnapshot?.gstin ? 'GST-Registered' : 'General');
        setBillingMode(mode);

        if (mode === 'GST-Registered') {
          setSelectedCustomer(inv.customerSnapshot?.customerId || '');
          setRegisteredPlaceOfSupply(inv.placeOfSupply || '');
        } else {
          const snap = inv.customerSnapshot;
          if (snap && snap.name && snap.name !== 'Walk-in / Counter Sale') {
            setShowQuickDetails(true);
            setQuickCustomer({
              name: snap.name || '',
              phone: snap.phone || '',
              address: snap.billingAddress || snap.address || '',
              state: snap.state || inv.placeOfSupply || ''
            });
            if (snap.showPhoneOnInvoice !== undefined) {
              setShowPhoneOnInvoice(Boolean(snap.showPhoneOnInvoice));
            }
          }
          if (inv.showPhoneOnInvoice !== undefined) {
            setShowPhoneOnInvoice(Boolean(inv.showPhoneOnInvoice));
          }
        }

        setDate(inv.date ? inv.date.split('T')[0] : '');
        setNotes(inv.notes || '');

        if (inv.items && inv.items.length > 0) {
          setLineItems(inv.items.map(item => ({
            _id: crypto.randomUUID(),
            itemId: item.itemId || '',
            itemName: item.name || '',
            itemType: item.type || 'Product',
            quantity: item.quantity,
            discount: item.discount,
            unitPriceOverride: item.unitPrice
          })));
        }
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError(formatApiError(err, 'Failed to fetch invoice.'));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCustomers();
    fetchItems();
  }, []);

  const fetchCustomers = async () => {
    try {
      const res = await api.get('/customers');
      const data = res.data;
      if (data) setCustomers(data.data.customers);
    } catch (err) {
      console.error('Failed to fetch customers', err);
    }
  };

  const fetchItems = async () => {
    try {
      const allItems = [];
      let currentPage = 1;
      let hasNext = true;
      while (hasNext && currentPage <= 50) {
        const res = await api.get('/items', { params: { page: currentPage, limit: 100 } });
        const batch = res.data?.data?.items || [];
        allItems.push(...batch);
        hasNext = Boolean(res.data?.data?.pagination?.hasNext);
        currentPage += 1;
      }
      setItems(allItems);
    } catch (err) {
      console.error('Failed to fetch items', err);
    }
  };

  useEffect(() => {
    if (items.length > 0) {
      setLineItems(prev => prev.map(li => {
        if (li.itemId && !li.itemName) {
          const matched = items.find(it => it._id === li.itemId);
          if (matched) {
            return {
              ...li,
              itemName: matched.name,
              itemType: matched.type || li.itemType || 'Product'
            };
          }
        }
        return li;
      }));
    }
  }, [items]);

  const handleModeChange = (newMode) => {
    if (newMode === billingMode) return;
    setBillingMode(newMode);
    setError(null);
    setCustomerError(null);

    if (newMode === 'General') {
      setSelectedCustomer('');
      setRegisteredPlaceOfSupply('');
      setRegisteredDeliveryState('');
    } else {
      setShowQuickDetails(false);
      setQuickCustomer({ name: '', phone: '', address: '', state: '' });
    }
  };

  const handleCustomerSelect = (customerId) => {
    setSelectedCustomer(customerId);
    setCustomerError(null);
    if (!customerId) return;

    const cust = customers.find(c => c._id === customerId);
    if (!cust) return;

    const gstin = (cust.gstin || '').trim().toUpperCase();
    if (!gstin) {
      setCustomerError(`Customer "${cust.name}" does not have a recorded GSTIN. GST-Registered invoices legally require a valid GSTIN.`);
    } else if (!GSTIN_REGEX.test(gstin)) {
      setCustomerError(`Customer "${cust.name}" has an invalid GSTIN format ("${gstin}"). Please edit their profile before billing.`);
    } else {
      const gstinState = getStateCodeFromGstin(gstin);
      if (!gstinState) {
        setCustomerError(`Customer "${cust.name}" has an invalid state code in GSTIN "${gstin}".`);
      }
    }
  };

  const isIncompletePrice = (val) => {
    const s = String(val ?? '').trim();
    return s === '-' || s === '-.' || s === '.';
  };

  useEffect(() => {
    let ignore = false;
    const validLineItems = lineItems.filter(li => (li.itemId || (li.itemName && li.itemName.trim())) && Number(li.quantity) > 0);
    const hasPendingSign = validLineItems.some(li => isIncompletePrice(li.unitPriceOverride));
    if (validLineItems.length > 0 && !hasPendingSign) {
      const timerId = setTimeout(() => {
        if (!ignore) {
          calculatePreview(validLineItems, () => ignore);
        }
      }, 400);
      return () => {
        ignore = true;
        clearTimeout(timerId);
      };
    } else if (validLineItems.length === 0) {
      queueMicrotask(() => {
        if (!ignore) setPreview(null);
      });
      return () => { ignore = true; };
    }
  }, [lineItems, selectedCustomer, billingMode, quickCustomer, registeredPlaceOfSupply, registeredDeliveryState, showPhoneOnInvoice]);

  useEffect(() => {
    if (!isCustomPaymentAmount && !effectiveFinalSettlement && preview?.summary?.grandTotal != null) {
      setPaymentAmount(String(preview.summary.grandTotal));
    }
  }, [preview?.summary?.grandTotal, isCustomPaymentAmount, effectiveFinalSettlement]);

  const calculatePreview = async (validLineItems, getIgnore = () => false) => {
    try {
      const payload = {
        billingMode,
        customerId: billingMode === 'GST-Registered' ? (selectedCustomer || undefined) : undefined,
        showPhoneOnInvoice,
        quickCustomer: billingMode === 'General' && (quickCustomer.name || quickCustomer.phone || quickCustomer.address || quickCustomer.state) ? {
          name: (quickCustomer.name || '').trim(),
          phone: (quickCustomer.phone || '').trim(),
          showPhoneOnInvoice,
          address: (quickCustomer.address || '').trim(),
          billingAddress: (quickCustomer.address || '').trim(),
          state: (quickCustomer.state || '').trim()
        } : undefined,
        placeOfSupply: billingMode === 'GST-Registered'
          ? (registeredPlaceOfSupply || undefined)
          : (quickCustomer.state ? quickCustomer.state.trim() : undefined),
        deliveryState: billingMode === 'GST-Registered'
          ? (registeredDeliveryState || undefined)
          : undefined,
        items: validLineItems.map(li => {
          const rawPrice = li.unitPriceOverride !== '' && li.unitPriceOverride != null
            ? String(li.unitPriceOverride).trim().replace(/\.$/, '')
            : '';
          return {
            ...(li.itemId ? { itemId: li.itemId } : {}),
            name: li.itemName ? li.itemName.trim() : undefined,
            type: li.itemType || 'Product',
            quantity: Number(li.quantity),
            discount: li.discount !== '' && li.discount != null ? String(li.discount).trim() : '0.00',
            ...(rawPrice !== '' && rawPrice !== '-' && { unitPriceOverride: rawPrice })
          };
        })
      };

      const res = await api.post('/invoices/calculate', payload);
      if (getIgnore()) return;
      const data = res.data;
      if (data) {
        setPreview(data.data.preview);
        setError(null);
      }
    } catch (err) {
      setError(formatApiError(err, 'Failed to calculate preview.'));
      console.error(err);
    }
  };

  const handleLineChange = (index, field, value) => {
    const newItems = [...lineItems];
    newItems[index][field] = value;
    setLineItems(newItems);
  };

  const handleUnitPriceChange = (index, rawValue) => {
    const cleaned = String(rawValue ?? '').replace(/[,\s₹]/g, '');
    if (cleaned !== '' && !/^-?\d*\.?\d*$/.test(cleaned)) return;
    const newItems = [...lineItems];
    newItems[index] = {
      ...newItems[index],
      unitPriceOverride: cleaned,
      ...(cleaned.startsWith('-') ? { discount: 0 } : {})
    };
    setLineItems(newItems);
  };

  const toggleLineDeduction = (index) => {
    const newItems = [...lineItems];
    const currentRow = newItems[index];
    const chosen = items.find(i => i._id === currentRow.itemId);
    const raw = String(currentRow.unitPriceOverride ?? '').trim();
    const isCurrentlyDeduction = raw.startsWith('-') || (raw === '' && Number(chosen?.unitPrice || 0) < 0);

    if (isCurrentlyDeduction) {
      const positiveStr = raw.startsWith('-')
        ? raw.slice(1)
        : (chosen ? String(Math.abs(Number(chosen.unitPrice || 0))) : '');
      newItems[index] = {
        ...currentRow,
        unitPriceOverride: positiveStr
      };
    } else {
      const baseStr = raw !== '' ? raw.replace(/^-/, '') : (chosen ? String(chosen.unitPrice) : '');
      newItems[index] = {
        ...currentRow,
        unitPriceOverride: baseStr !== '' ? `-${baseStr}` : '-',
        discount: 0
      };
      setTimeout(() => {
        document.getElementById(`line-item-price-${index}`)?.focus();
      }, 0);
    }
    setLineItems(newItems);
  };

  const addLineItem = () => {
    setLineItems([...lineItems, {
      _id: crypto.randomUUID(),
      itemId: '',
      itemName: '',
      itemType: 'Product',
      quantity: 1,
      discount: 0,
      unitPriceOverride: ''
    }]);
  };

  const removeLineItem = (index) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const buildInvoicePayload = () => {
    const validLineItems = lineItems.filter(li => (li.itemId || (li.itemName && li.itemName.trim())) && Number(li.quantity) > 0);
    return {
      billingMode,
      customerId: billingMode === 'GST-Registered' ? selectedCustomer : undefined,
      showPhoneOnInvoice,
      quickCustomer: billingMode === 'General' && (quickCustomer.name || quickCustomer.phone || quickCustomer.address || quickCustomer.state) ? {
        name: (quickCustomer.name || '').trim(),
        phone: (quickCustomer.phone || '').trim(),
        showPhoneOnInvoice,
        address: (quickCustomer.address || '').trim(),
        billingAddress: (quickCustomer.address || '').trim(),
        state: (quickCustomer.state || '').trim()
      } : undefined,
      placeOfSupply: billingMode === 'GST-Registered'
        ? (registeredPlaceOfSupply || undefined)
        : (quickCustomer.state ? quickCustomer.state.trim() : undefined),
      deliveryState: billingMode === 'GST-Registered'
        ? (registeredDeliveryState || undefined)
        : undefined,
      date: toLocalIsoDateTime(date),
      notes,
      items: validLineItems.map(li => {
        const rawPrice = li.unitPriceOverride !== '' && li.unitPriceOverride != null
          ? String(li.unitPriceOverride).trim().replace(/\.$/, '')
          : '';
        return {
          ...(li.itemId ? { itemId: li.itemId } : {}),
          name: li.itemName ? li.itemName.trim() : undefined,
          type: li.itemType || 'Product',
          quantity: Number(li.quantity),
          discount: li.discount !== '' && li.discount != null ? String(li.discount).trim() : '0.00',
          ...(rawPrice !== '' && { unitPriceOverride: rawPrice })
        };
      })
    };
  };

  const validateLineInputsBeforeSubmit = () => {
    const badRow = lineItems.find(li => (li.itemId || (li.itemName && li.itemName.trim())) && isIncompletePrice(li.unitPriceOverride));
    if (badRow) {
      setError(`Please enter a numeric unit price for "${badRow.itemName || 'line item'}" (e.g. -2500).`);
      return false;
    }
    if (isNegativeTotal) {
      setError('Invoice Grand Total cannot be negative. Total deductions cannot exceed billed items.');
      return false;
    }
    return true;
  };

  const saveDraft = async () => {
    if (!validateLineInputsBeforeSubmit()) return;
    if (billingMode === 'GST-Registered' && !selectedCustomer) {
      setError('Please select a GST-registered customer.');
      return;
    }
    if (billingMode === 'GST-Registered' && customerError) {
      setError(customerError);
      return;
    }
    if (billingMode === 'General' && isMissingRequiredName) {
      setError('Customer name is required when entering a new mobile number.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const payload = buildInvoicePayload();
      const url = isEditing ? `/invoices/${editInvoiceId}` : '/invoices';

      let res;
      if (isEditing) {
        res = await api.patch(url, payload);
      } else {
        res = await api.post(url, payload);
      }

      const data = res.data;
      if (data) {
        alert('Draft saved! ID: ' + data.data.invoice._id);
        navigate('/invoices/' + data.data.invoice._id);
      }
    } catch (err) {
      setError(formatApiError(err, 'Failed to save draft.'));
    }
    setLoading(false);
  };

  const finalizeInvoice = async () => {
    if (!validateLineInputsBeforeSubmit()) return;
    if (billingMode === 'GST-Registered' && !selectedCustomer) {
      setError('Please select a GST-registered customer.');
      return;
    }
    if (billingMode === 'GST-Registered' && customerError) {
      setError(customerError);
      return;
    }
    if (billingMode === 'General' && isMissingRequiredName) {
      setError('Customer name is required when entering a new mobile number.');
      return;
    }

    if (isAnonymous && paymentMethod === 'Unpaid') {
      setError('Anonymous walk-in customers must pay in full or settle at checkout. Please select a payment method.');
      return;
    }

    if (paymentMethod !== 'Unpaid') {
      const grandTotalNum = preview?.summary?.grandTotal ? Number(preview.summary.grandTotal) : 0;
      const amtNum = Number(paymentAmount);

      if (isAnonymous && !effectiveFinalSettlement) {
        if (grandTotalNum > 0 && Math.abs(amtNum - grandTotalNum) > 0.01) {
          setError('Anonymous walk-in customers must pay the full invoice amount at checkout. Enable "Full & Final Settlement" for agreed verbal discount/round-off, or add customer details for partial payment.');
          return;
        }
      } else if (isZeroTotal) {
        if (isNaN(amtNum) || Math.abs(amtNum) > 0.009) {
          setError('Grand Total is ₹0.00 — payment amount must be ₹0.00 or select Pay Later.');
          return;
        }
      } else if (effectiveFinalSettlement) {
        if (paymentAmount === '' || isNaN(amtNum) || amtNum < 0) {
          setError('Please enter a valid settlement amount (₹0.00 or more).');
          return;
        }
        if (grandTotalNum > 0 && amtNum > grandTotalNum + 0.001) {
          setError(`Settlement amount (₹${amtNum.toFixed(2)}) cannot exceed the invoice grand total (₹${grandTotalNum.toFixed(2)}).`);
          return;
        }
      } else {
        if (isNaN(amtNum) || amtNum <= 0) {
          setError('Please enter a valid payment amount greater than ₹0.00, or choose "Pay Later (Unpaid)".');
          return;
        }
        if (grandTotalNum > 0 && amtNum > grandTotalNum + 0.001) {
          setError(`Payment amount (₹${amtNum.toFixed(2)}) cannot exceed the invoice grand total (₹${grandTotalNum.toFixed(2)}).`);
          return;
        }
      }
    }

    setLoading(true);
    setError(null);
    try {
      const payload = buildInvoicePayload();
      const draftUrl = isEditing ? `/invoices/${editInvoiceId}` : '/invoices';

      let draftRes;
      if (isEditing) {
        draftRes = await api.patch(draftUrl, payload);
      } else {
        draftRes = await api.post(draftUrl, payload);
      }

      const draftData = draftRes.data;
      const draftId = draftData.data.invoice._id;

      const finalizeRes = await api.post(`/invoices/${draftId}/finalize`);
      const finalizeData = finalizeRes.data;
      const finalizedInvoice = finalizeData.data.invoice;

      if (paymentMethod !== 'Unpaid') {
        const grandTotal = Number(finalizedInvoice.summary?.grandTotal || 0);
        const amtToPay = !isCustomPaymentAmount && !effectiveFinalSettlement && grandTotal > 0
          ? grandTotal
          : Number(paymentAmount || 0);

        const isZeroSettlement = Math.abs(grandTotal) <= 0.001 && Math.abs(amtToPay) <= 0.001;

        if (amtToPay > 0 || ((effectiveFinalSettlement || isZeroSettlement) && amtToPay >= 0)) {
          try {
            const settleAsFinal = effectiveFinalSettlement || isZeroSettlement;
            const waiverAmount = settleAsFinal ? Math.max(0, grandTotal - amtToPay) : 0;
            const defaultNote = isZeroSettlement
              ? 'Zero-balance invoice settled after item deduction'
              : settleAsFinal
                ? `${settlementReason}${waiverAmount > 0.009 ? ` (Waived ${formatCurrency(waiverAmount)})` : ''}`
                : (amtToPay >= grandTotal - 0.001 ? 'Full payment at creation' : 'Partial payment at creation');

            await api.post(`/invoices/${draftId}/payments`, {
              amount: String(amtToPay.toFixed(2)),
              method: amtToPay === 0 && settleAsFinal ? 'Settlement Discount' : paymentMethod,
              paymentDate: new Date().toISOString(),
              referenceNumber: paymentReference ? paymentReference.trim() : undefined,
              notes: paymentNotes ? paymentNotes.trim() : defaultNote,
              isFinalSettlement: settleAsFinal,
              settlementReason: settleAsFinal
                ? (isZeroSettlement ? 'Zero-balance invoice settled after item deduction' : settlementReason)
                : undefined
            }, {
              headers: {
                'X-Idempotency-Key': crypto.randomUUID()
              }
            });

            const isFull = settleAsFinal || amtToPay >= grandTotal - 0.001;
            const balanceLeft = settleAsFinal ? 0 : Math.max(0, grandTotal - amtToPay);
            if (isZeroSettlement) {
              alert(`Invoice Finalized & Settled! Number: ${finalizedInvoice.invoiceNumber} (₹0.00 net balance)`);
            } else if (settleAsFinal && waiverAmount > 0.009) {
              alert(`Invoice Finalized & Settled in Full! Number: ${finalizedInvoice.invoiceNumber} (${formatCurrency(amtToPay)} collected via ${paymentMethod}, Agreed Waiver: ${formatCurrency(waiverAmount)})`);
            } else if (isFull) {
              alert(`Invoice Finalized & Paid! Number: ${finalizedInvoice.invoiceNumber} (${formatCurrency(amtToPay)} settled in full via ${paymentMethod})`);
            } else {
              alert(`Invoice Finalized & Partially Paid! Number: ${finalizedInvoice.invoiceNumber} (${formatCurrency(amtToPay)} paid via ${paymentMethod}, Balance Due: ${formatCurrency(balanceLeft)})`);
            }
            navigate('/invoices/' + finalizedInvoice._id);
            return;
          } catch (payErr) {
            console.error('Payment recording error:', payErr);
            alert(`Invoice ${finalizedInvoice.invoiceNumber} Finalized, but payment could not be recorded: ${formatApiError(payErr)}`);
            navigate('/invoices/' + finalizedInvoice._id);
            return;
          }
        }
      }

      alert('Invoice Finalized! Number: ' + finalizedInvoice.invoiceNumber + ' (Unpaid)');
      navigate('/invoices/' + finalizedInvoice._id);
    } catch (err) {
      setError(formatApiError(err, 'Failed to finalize invoice.'));
    }
    setLoading(false);
  };

  const registeredCustomers = customers.filter(c => c.gstStatus === 'Registered' || (c.gstin && c.gstin.trim().length > 0));

  const renderPaymentSection = () => {
    const grandTotalNum = preview?.summary?.grandTotal ? Number(preview.summary.grandTotal) : 0;
    const amountNum = Number(paymentAmount) || 0;
    const isUnpaid = paymentMethod === 'Unpaid';
    const isOver = grandTotalNum > 0 && amountNum > (grandTotalNum + 0.009);
    const calculatedWaiver = effectiveFinalSettlement && grandTotalNum >= amountNum
      ? Math.max(0, grandTotalNum - amountNum)
      : 0;
    const isSettledInFull = effectiveFinalSettlement && !isOver && grandTotalNum > 0;
    const isFull = !isSettledInFull && grandTotalNum > 0 && Math.abs(amountNum - grandTotalNum) < 0.01;
    const isPartial = !effectiveFinalSettlement && grandTotalNum > 0 && amountNum > 0 && amountNum < (grandTotalNum - 0.009);
    const balanceDue = effectiveFinalSettlement ? 0 : Math.max(0, grandTotalNum - amountNum);

    const allMethods = [
      { id: 'Cash', label: 'Cash' },
      { id: 'UPI', label: 'UPI / QR' },
      { id: 'Card', label: 'Card / POS' },
      { id: 'Bank Transfer', label: 'Bank Transfer' },
      { id: 'Cheque', label: 'Cheque' },
      { id: 'Unpaid', label: 'Pay Later (Unpaid)' }
    ];

    const methods = isAnonymous
      ? allMethods.filter(m => m.id !== 'Unpaid')
      : allMethods;

    return (
      <Card className="p-4 sm:p-6">
        <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">3</span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Payment Method &amp; Settlement</h2>
              <p className="text-xs text-slate-500">Collect spot settlement, partial deposit, or negotiated discount</p>
            </div>
          </div>

          <Badge
            variant={
              isUnpaid
                ? 'warning'
                : isSettledInFull || isFull || isAnonymous
                ? 'success'
                : isPartial
                ? 'purple'
                : 'neutral'
            }
            size="sm"
            dot
          >
            {isUnpaid
              ? 'Pay Later (Unpaid)'
              : isSettledInFull
              ? 'Full & Final Settlement'
              : isAnonymous
              ? 'Full Payment Required'
              : isFull
              ? 'Full Payment'
              : isPartial
              ? 'Partial Payment'
              : 'Settlement Mode'}
          </Badge>
        </div>

        {/* Method Selection Tiles */}
        <div className={`grid grid-cols-2 sm:grid-cols-3 ${isAnonymous ? 'xl:grid-cols-5' : 'xl:grid-cols-6'} gap-2`} role="radiogroup" aria-label="Payment Method">
          {methods.map(m => {
            const isSelected = paymentMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                id={`pay-method-${m.id.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => setPaymentMethod(m.id)}
                className={`flex flex-col sm:flex-row xl:flex-col items-center justify-center gap-1 sm:gap-1.5 xl:gap-1 py-2.5 px-2 rounded-xl text-xs xl:text-[11.5px] font-semibold border transition-all cursor-pointer text-center ${
                  isSelected
                    ? m.id === 'Unpaid'
                      ? 'bg-amber-600 text-white border-amber-700 shadow-sm ring-2 ring-amber-500/25'
                      : 'bg-indigo-600 text-white border-indigo-700 shadow-sm ring-2 ring-indigo-500/25'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40'
                }`}
              >
                <span className={isSelected ? 'text-white' : 'text-slate-500'}>
                  {PAYMENT_METHOD_ICONS[m.id]}
                </span>
                <span className="leading-tight">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Unified Payment & Agreed Settlement Panel */}
        {!isUnpaid && (
          <div className="bg-slate-50/90 p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-4 mt-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Payment Amount ({paymentMethod})
                </span>
                {isSettledInFull && (
                  <Badge variant="success" size="xs">
                    ✓ Full &amp; Final Settlement {calculatedWaiver > 0.009 ? `(Waived: ${formatCurrency(calculatedWaiver)})` : ''}
                  </Badge>
                )}
                {isFull && (
                  <Badge variant="success" size="xs">
                    ✓ Full Paid {isAnonymous ? `: ${formatCurrency(grandTotalNum)}` : ''}
                  </Badge>
                )}
                {isPartial && (
                  <Badge variant="warning" size="xs">
                    Partially Paid (Due: {formatCurrency(balanceDue)})
                  </Badge>
                )}
                {isOver && (
                  <Badge variant="danger" size="xs">
                    Exceeds Total
                  </Badge>
                )}
              </div>

              {grandTotalNum > 0 && (!isFull || effectiveFinalSettlement) && (
                <button
                  type="button"
                  id="pay-full-btn"
                  onClick={() => {
                    setIsCustomPaymentAmount(false);
                    setIsFinalSettlement(false);
                    setPaymentAmount(String(grandTotalNum));
                  }}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Pay Full ({formatCurrency(grandTotalNum)}) &rarr;
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-start">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  {effectiveFinalSettlement ? 'Agreed Amount to Pay (₹) *' : 'Amount to Pay (₹) *'}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-500 font-bold text-sm pointer-events-none">
                    ₹
                  </span>
                  <input
                    id="payment-amount-input"
                    type="number"
                    step="0.01"
                    min={effectiveFinalSettlement ? '0' : '0.01'}
                    placeholder="0.00"
                    value={paymentAmount}
                    onChange={e => {
                      const nextVal = e.target.value;
                      const nextNum = Number(nextVal);
                      setIsCustomPaymentAmount(true);
                      setPaymentAmount(nextVal);
                      if (grandTotalNum > 0 && nextVal !== '' && !isNaN(nextNum) && nextNum >= (grandTotalNum - 0.009)) {
                        setIsFinalSettlement(false);
                      }
                    }}
                    className={`block w-full h-10 pl-8 pr-3.5 py-2 text-sm font-mono font-bold rounded-xl border transition-all focus:outline-none focus:ring-4 ${
                      isOver
                        ? 'border-rose-400 focus:ring-rose-500/15 focus:border-rose-500 bg-rose-50/30 text-rose-900'
                        : isSettledInFull || isFull
                        ? 'border-emerald-400 focus:ring-emerald-500/15 focus:border-emerald-500 bg-emerald-50/20 text-emerald-900'
                        : isPartial
                        ? 'border-amber-400 focus:ring-amber-500/15 focus:border-amber-500 bg-amber-50/20 text-amber-900'
                        : 'border-slate-200 bg-white focus:ring-indigo-500/12 focus:border-indigo-500'
                    }`}
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-1.5 flex justify-between font-mono">
                  <span>Bill: {formatCurrency(grandTotalNum)}</span>
                  {isSettledInFull && calculatedWaiver > 0.009 ? (
                    <span className="font-bold text-amber-700">Waived: {formatCurrency(calculatedWaiver)}</span>
                  ) : isPartial ? (
                    <span className="font-bold text-amber-700">Due: {formatCurrency(balanceDue)}</span>
                  ) : null}
                </div>
              </div>

              <div>
                <Input
                  id="payment-reference-input"
                  label="Reference / Txn ID"
                  type="text"
                  placeholder="UPI Ref / Cheque #"
                  value={paymentReference}
                  onChange={e => setPaymentReference(e.target.value)}
                  helperText="Recorded in payment history"
                />
              </div>

              <div>
                <Input
                  id="payment-notes-input"
                  label="Payment Notes"
                  type="text"
                  placeholder="e.g. Counter deposit"
                  value={paymentNotes}
                  onChange={e => setPaymentNotes(e.target.value)}
                  helperText="Audit trail remarks"
                />
              </div>
            </div>

            {isOver && (
              <p className="text-xs text-rose-700 font-semibold bg-rose-50 p-3 rounded-xl border border-rose-200">
                Entered payment amount ({formatCurrency(amountNum)}) cannot exceed the invoice grand total ({formatCurrency(grandTotalNum)}).
              </p>
            )}

            {/* FULL & FINAL SETTLEMENT CHECKBOX (Only shown when paying less than full bill) */}
            {canOfferFinalSettlement && (
              <div className="bg-indigo-50/75 border border-indigo-200/80 rounded-xl p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    id="create-final-settlement-checkbox"
                    checked={effectiveFinalSettlement}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsFinalSettlement(checked);
                      if (!checked && isAnonymous && grandTotalNum > 0) {
                        setIsCustomPaymentAmount(false);
                        setPaymentAmount(String(grandTotalNum));
                      }
                    }}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-indigo-300 rounded mt-0.5 cursor-pointer"
                  />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-indigo-950 block">
                      Mark as Full &amp; Final Settlement (Agreed Verbal Discount / Round-off)
                    </span>
                    <span className="text-[11px] text-indigo-800/80 block mt-0.5 leading-snug">
                      Enable when the customer negotiates an agreed lower payment right now (e.g. ₹6,000 on a ₹6,500 bill) or to waive paise. Remaining balance is recorded as a settlement waiver and invoice closes as <strong>PAID</strong>.
                    </span>
                  </div>
                </label>

                {effectiveFinalSettlement && (
                  <div className="mt-3.5 pt-3.5 border-t border-indigo-200/80 space-y-3">
                    <div className="bg-white rounded-xl p-3.5 border border-indigo-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs shadow-2xs">
                      <div>
                        <span className="text-slate-500 block text-[11px] font-medium">Agreed Collection</span>
                        <span className="font-bold text-slate-900 font-mono text-sm mt-0.5 block">
                          {formatCurrency(amountNum)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px] font-medium">Waived / Settlement Discount</span>
                        <span className="font-bold text-amber-700 font-mono text-sm mt-0.5 block">
                          {formatCurrency(calculatedWaiver)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px] font-medium">Invoice Outcome</span>
                        <span className="font-bold text-emerald-700 text-sm mt-0.5 block">₹0.00 Balance (PAID)</span>
                      </div>
                    </div>

                    <Select
                      label="Reason for Settlement Discount"
                      id="create-settlement-reason-select"
                      value={settlementReason}
                      onChange={(e) => setSettlementReason(e.target.value)}
                    >
                      <option value="Customer Verbal Negotiation / Agreed Discount">Customer Verbal Negotiation / Agreed Discount</option>
                      <option value="Round-off / Decimal adjustment">Round-off / Decimal adjustment (paise / negligible amount)</option>
                      <option value="Goodwill / Regular Customer Discount">Goodwill / Regular Customer Discount</option>
                      <option value="Bad Debt / Balance Write-off">Bad Debt / Balance Write-off</option>
                      <option value="Custom Negotiation">Custom Note</option>
                    </Select>
                  </div>
                )}
              </div>
            )}

            {isAnonymous && (
              <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
                <span>Need to offer credit or accept partial payment?</span>
                <button
                  type="button"
                  id="enable-customer-details-for-credit-btn"
                  onClick={() => setShowQuickDetails(true)}
                  className="text-indigo-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  + Add Customer Details to Enable Partial / Pay Later &rarr;
                </button>
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  const handleBackToDashboard = () => {
    const hasUnsavedWork =
      lineItems.some(i => Boolean((i.itemId && String(i.itemId).trim()) || (i.itemName && String(i.itemName).trim()))) ||
      Boolean(quickCustomer.name?.trim()) ||
      Boolean(quickCustomer.phone?.trim()) ||
      Boolean(selectedCustomer);

    if (hasUnsavedWork) {
      const confirmLeave = window.confirm(
        'You have unsaved invoice changes. Are you sure you want to return to the Dashboard?'
      );
      if (!confirmLeave) return;
    }
    navigate('/dashboard');
  };

  // Action computations for Sticky Summary & Action Deck
  const isRule46Blocked = preview?.taxDecision?.rule46?.thresholdExceeded && !preview.taxDecision?.rule46?.compliant;
  const grandTotalNum = preview?.summary?.grandTotal ? Number(preview.summary.grandTotal) : 0;
  const isNegativeTotal = preview?.summary?.grandTotal != null && grandTotalNum < -0.001;
  const isZeroTotal = preview?.summary?.grandTotal != null && Math.abs(grandTotalNum) <= 0.001;
  const amtNum = Number(paymentAmount) || 0;
  const isPaymentInvalid = isNegativeTotal || (
    paymentMethod !== 'Unpaid' && (
      isZeroTotal
        ? (paymentAmount !== '' && (isNaN(amtNum) || amtNum < 0 || amtNum > 0.009))
        : (paymentAmount === '' || isNaN(amtNum) || (effectiveFinalSettlement ? amtNum < 0 : amtNum <= 0) || (grandTotalNum > 0 && amtNum > grandTotalNum + 0.009))
    )
  );
  const waiverAmt = effectiveFinalSettlement && grandTotalNum >= amtNum ? Math.max(0, grandTotalNum - amtNum) : 0;

  let finalizeLabel = 'Finalize Invoice';
  if (loading) {
    finalizeLabel = 'Finalizing...';
  } else if (isNegativeTotal) {
    finalizeLabel = 'Grand Total Cannot Be Negative';
  } else if (paymentMethod === 'Unpaid') {
    finalizeLabel = 'Finalize Invoice (Unpaid)';
  } else if (isZeroTotal) {
    finalizeLabel = 'Finalize & Settle Full (₹0.00)';
  } else if (effectiveFinalSettlement && grandTotalNum > 0) {
    finalizeLabel = waiverAmt > 0.009
      ? `Finalize & Settle Full (₹${amtNum.toFixed(2)} • Waive ₹${waiverAmt.toFixed(2)})`
      : `Finalize & Settle Full (₹${amtNum.toFixed(2)} via ${paymentMethod})`;
  } else if (amtNum > 0 && grandTotalNum > 0) {
    if (amtNum < grandTotalNum - 0.009) {
      finalizeLabel = `Finalize & Pay Partial (₹${amtNum.toFixed(2)} via ${paymentMethod})`;
    } else {
      finalizeLabel = `Finalize & Settle Full (₹${amtNum.toFixed(2)} via ${paymentMethod})`;
    }
  } else {
    finalizeLabel = `Finalize & Pay (${paymentMethod})`;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16 antialiased overflow-x-clip">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              id="back-to-dashboard-btn"
              onClick={handleBackToDashboard}
              leftIcon={
                <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              }
            >
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">Back</span>
            </Button>
            <div className="h-5 w-px bg-slate-200 hidden sm:block" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
                  {isEditing ? 'Edit Draft Invoice' : 'Billing Studio'}
                </h1>
                <Badge status={billingMode === 'General' ? 'info' : 'success'} size="xs" dot className="shrink-0">
                  {billingMode === 'General' ? 'Fast Walk-in' : 'B2B Registered'}
                </Badge>
              </div>
            </div>
          </div>

          {/* Header Date Quick Control */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 bg-slate-100/80 px-3 py-1.5 rounded-xl border border-slate-200/80">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Issue Date:</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="text-xs font-mono font-bold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
                aria-label="Invoice Date"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Split Studio Workspace */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6">
        {error && (
          <div className="mb-5 sm:mb-6 bg-rose-50 text-rose-800 p-3.5 sm:p-4 rounded-2xl border border-rose-200 text-xs font-semibold flex items-center gap-2.5 shadow-2xs">
            <svg className="w-5 h-5 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* LEFT WORKSPACE: Interactive Builder (8 cols) */}
          <div className="xl:col-span-8 min-w-0 space-y-5 sm:space-y-6">
            {/* Step 1: Billing Mode & Customer Identity */}
            <Card className="p-4 sm:p-6">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
                <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">1</span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Billing Mode &amp; Customer Identity</h2>
                  <p className="text-xs text-slate-500">Select counter receipt or registered B2B GST tax invoice</p>
                </div>
              </div>

              {/* Billing Mode Switcher */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={billingMode === 'General'}
                  id="mode-general-btn"
                  onClick={() => handleModeChange('General')}
                  className={`p-3.5 rounded-xl text-left transition-all flex items-start gap-3 border cursor-pointer ${
                    billingMode === 'General'
                      ? 'bg-indigo-50/75 border-indigo-500 shadow-xs ring-2 ring-indigo-500/15'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70 text-slate-700'
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 transition-colors ${billingMode === 'General' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'}`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">General / Walk-in</span>
                      <Badge variant="purple" size="xs">Fast Counter</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-snug">
                      Retail &amp; unregistered buyers. Instant checkout with optional mobile lookup.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={billingMode === 'GST-Registered'}
                  id="mode-gst-btn"
                  onClick={() => handleModeChange('GST-Registered')}
                  className={`p-3.5 rounded-xl text-left transition-all flex items-start gap-3 border cursor-pointer ${
                    billingMode === 'GST-Registered'
                      ? 'bg-emerald-50/75 border-emerald-500 shadow-xs ring-2 ring-emerald-500/15'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70 text-slate-700'
                  }`}
                >
                  <div className={`p-2 rounded-xl shrink-0 transition-colors ${billingMode === 'GST-Registered' ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600'}`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">GST-Registered Customer</span>
                      <Badge variant="success" size="xs">B2B ITC</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 leading-snug">
                      Registered businesses claiming Input Tax Credit with validated GSTIN.
                    </p>
                  </div>
                </button>
              </div>

              {/* Customer Inputs per Mode */}
              {billingMode === 'General' ? (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50/90 p-3.5 rounded-xl border border-slate-200/80 gap-3">
                    <div>
                      <span className="text-sm font-bold text-slate-900 block">
                        {quickCustomer.name ? quickCustomer.name : (isMissingRequiredName ? 'Name Required for New Mobile' : 'Walk-in / Counter Sale')}
                      </span>
                      <span className="text-xs text-slate-500">
                        {quickCustomer.phone ? `Phone: ${quickCustomer.phone}${!showPhoneOnInvoice ? ' (Hidden on bill)' : ''} • ` : ''}
                        {isMissingRequiredName && <span className="text-rose-600 font-semibold">Name required for new mobile • </span>}
                        {quickCustomer.state ? `State: ${quickCustomer.state}` : 'Section 10(1)(ca) Intra-state fallback applies if state unrecorded.'}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowQuickDetails(!showQuickDetails)}
                    >
                      {showQuickDetails ? 'Hide Customer Form' : '+ Add Customer Details'}
                    </Button>
                  </div>

                  {showQuickDetails && (
                    <div className="bg-indigo-50/40 p-4 sm:p-5 rounded-2xl border border-indigo-100 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-indigo-950 uppercase tracking-wider">
                        <span>Walk-in Customer Profile (Auto-saves to Directory)</span>
                        {isMissingRequiredName && (
                          <span className="text-rose-600 normal-case font-semibold">● Name required for new mobile</span>
                        )}
                        {isNewPhone && !isMissingRequiredName && (
                          <span className="text-amber-700 normal-case font-semibold">● New customer will be saved</span>
                        )}
                        {matchedExistingCustomer && (
                          <span className="text-emerald-700 normal-case font-semibold">● Matched existing profile</span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          id="quick-customer-name"
                          label={normPhone.length > 0 && !matchedExistingCustomer ? "Customer Name *" : "Customer Name"}
                          placeholder="e.g. Rahul Sharma"
                          value={quickCustomer.name}
                          error={isMissingRequiredName ? "Customer name is required for new mobile numbers" : null}
                          helperText={isNewPhone && quickCustomer.name?.trim() ? "New customer will be registered with this name and phone" : null}
                          onChange={e => setQuickCustomer({ ...quickCustomer, name: e.target.value })}
                        />

                        <div>
                          <Input
                            id="quick-customer-phone"
                            label="Mobile Number"
                            placeholder="10-digit mobile number"
                            value={quickCustomer.phone}
                            onChange={handleQuickPhoneChange}
                          />

                          <div className="mt-2.5 flex items-start gap-2 bg-white p-2.5 rounded-xl border border-indigo-100">
                            <input
                              id="show-phone-on-invoice-checkbox"
                              type="checkbox"
                              checked={showPhoneOnInvoice}
                              onChange={e => setShowPhoneOnInvoice(e.target.checked)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <label htmlFor="show-phone-on-invoice-checkbox" className="text-xs text-slate-700 cursor-pointer select-none">
                              <span className="font-semibold text-slate-900">Display mobile number on bill &amp; PDF</span>
                              <span className="block text-[11px] text-slate-500 mt-0.5 leading-tight">
                                {showPhoneOnInvoice
                                  ? 'Checked: Printed on PDF bill and receipt.'
                                  : 'Hidden on bills by default; saved internally.'}
                              </span>
                            </label>
                          </div>

                          {matchedExistingCustomer && (matchedExistingCustomer.gstStatus === 'Registered' || matchedExistingCustomer.gstin) && (
                            <div className="bg-amber-50 border border-amber-300 p-2.5 rounded-xl text-xs text-amber-900 mt-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                              <div>
                                <span className="font-bold">Registered profile:</span> &ldquo;{matchedExistingCustomer.name}&rdquo; ({matchedExistingCustomer.gstin}).
                              </div>
                              <Button
                                type="button"
                                size="xs"
                                variant="secondary"
                                onClick={() => {
                                  handleModeChange('GST-Registered');
                                  handleCustomerSelect(matchedExistingCustomer._id);
                                }}
                              >
                                Switch to GST-Reg
                              </Button>
                            </div>
                          )}

                          {matchedExistingCustomer && !(matchedExistingCustomer.gstStatus === 'Registered' || matchedExistingCustomer.gstin) && (
                            <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl text-xs text-emerald-900 mt-2 flex items-center gap-2">
                              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>
                                <strong>Loaded:</strong> {matchedExistingCustomer.name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          id="quick-customer-address"
                          label="Address (Optional)"
                          placeholder="Street / City address"
                          value={quickCustomer.address}
                          onChange={e => setQuickCustomer({ ...quickCustomer, address: e.target.value })}
                        />
                        <Select
                          label="Recipient State (Optional)"
                          id="quick-customer-state"
                          value={quickCustomer.state}
                          onChange={e => setQuickCustomer({ ...quickCustomer, state: e.target.value })}
                          helperText="Defaults to supplier state under Sec. 10(1)(ca) if blank."
                        >
                          <option value="">-- Same as Supplier (Default Fallback) --</option>
                          {INDIAN_STATES.map(s => (
                            <option key={s.code} value={s.name}>
                              {s.code} - {s.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  )}

                  {/* Mobile date input + optional remarks */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="sm:hidden">
                      <Input
                        label="Invoice Date"
                        type="date"
                        value={date}
                        onChange={e => setDate(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Input
                        label="Invoice Notes / Delivery Remarks (Optional)"
                        placeholder="Optional reference, vehicle # or warranty remarks"
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Select
                        id="customer-select"
                        label="Registered Customer *"
                        value={selectedCustomer}
                        onChange={e => handleCustomerSelect(e.target.value)}
                      >
                        <option value="">-- Select Registered Customer --</option>
                        {registeredCustomers.length > 0 ? (
                          registeredCustomers.map(c => (
                            <option key={c._id} value={c._id}>
                              {c.name} {c.gstin ? `[GSTIN: ${c.gstin}]` : '(No GSTIN)'}
                            </option>
                          ))
                        ) : (
                          customers.map(c => (
                            <option key={c._id} value={c._id}>
                              {c.name} {c.gstin ? `[${c.gstin}]` : ''}
                            </option>
                          ))
                        )}
                      </Select>
                      {customerError && (
                        <p className="text-xs text-rose-700 mt-2 font-semibold bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                          {customerError}
                        </p>
                      )}
                      {selectedCustomer && !customerError && (() => {
                        const cust = customers.find(c => c._id === selectedCustomer);
                        if (!cust) return null;
                        return (
                          <div className="mt-2.5 text-xs bg-emerald-50/80 text-emerald-900 p-3 rounded-xl border border-emerald-200/80">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-bold">{cust.name}</span>
                              <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-200 text-emerald-800">
                                {cust.gstin}
                              </span>
                              {cust.state && <span className="text-emerald-700">• {cust.state}</span>}
                            </div>
                            {cust.phone && (
                              <div className="mt-2 pt-2 border-t border-emerald-200/60 flex items-center gap-2">
                                <input
                                  id="show-phone-on-b2b-invoice-checkbox"
                                  type="checkbox"
                                  checked={showPhoneOnInvoice}
                                  onChange={e => setShowPhoneOnInvoice(e.target.checked)}
                                  className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                />
                                <label htmlFor="show-phone-on-b2b-invoice-checkbox" className="text-[11px] text-emerald-900 cursor-pointer select-none">
                                  Display customer phone ({cust.phone}) on PDF bill &amp; receipt
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <Input
                      label="Notes / Terms"
                      placeholder="Optional PO number or delivery notes"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                    />
                  </div>

                  <div className="sm:hidden">
                    <Input
                      label="Invoice Date"
                      type="date"
                      value={date}
                      onChange={e => setDate(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                    <Select
                      label="Place of Supply (POS) Override"
                      id="registered-pos-select"
                      value={registeredPlaceOfSupply}
                      onChange={e => setRegisteredPlaceOfSupply(e.target.value)}
                      helperText="Select store state for counter handover (Sec. 10(1)(c)), or leave blank to derive from GSTIN."
                    >
                      <option value="">-- Auto-detect from Customer GSTIN --</option>
                      {INDIAN_STATES.map(s => (
                        <option key={s.code} value={s.name}>
                          {s.code} - {s.name}
                        </option>
                      ))}
                    </Select>

                    <Select
                      label="Delivery State (Bill-to / Ship-to)"
                      id="registered-delivery-state-select"
                      value={registeredDeliveryState}
                      onChange={e => setRegisteredDeliveryState(e.target.value)}
                      helperText="Destination state when goods ship to another state (Sec. 10(1)(a))."
                    >
                      <option value="">-- Same as Customer Location --</option>
                      {INDIAN_STATES.map(s => (
                        <option key={s.code} value={s.name}>
                          {s.code} - {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}
            </Card>

            {/* Step 2: Line Items Builder */}
            <Card className="p-4 sm:p-6 overflow-visible">
              <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">2</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">Line Items &amp; Pricing</h2>
                      <Badge variant="neutral" size="xs">{lineItems.length}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">Pick from catalog or type any custom product/service on the fly</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {lineItems.map((li, index) => {
                  const chosen = items.find(i => i._id === li.itemId);
                  const isCustom = !li.itemId && Boolean(li.itemName?.trim());
                  const similarMatch = isCustom ? findSimilarCatalogItem(items, li.itemName, li.itemType) : null;
                  const hasCustomPriceOverride = Boolean(
                    chosen &&
                    li.unitPriceOverride !== '' &&
                    li.unitPriceOverride != null &&
                    Math.abs(Number(li.unitPriceOverride) - Number(chosen.unitPrice)) > 0.001
                  );
                  const rawOverrideStr = String(li.unitPriceOverride ?? '').trim();
                  const parsedOverride = rawOverrideStr !== '' && !isIncompletePrice(rawOverrideStr) ? Number(rawOverrideStr) : null;
                  const unitP = parsedOverride !== null ? parsedOverride : Number(chosen?.unitPrice || 0);
                  const isDeductionRow = rawOverrideStr.startsWith('-') || unitP < 0;
                  const q = Number(li.quantity || 1);
                  const disc = Number(li.discount || 0);
                  const rowNetEstimate = (unitP * q) - disc;

                  return (
                    <div
                      key={li._id}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-colors space-y-3 ${
                        isDeductionRow
                          ? 'bg-rose-50/45 border-rose-200/90 hover:border-rose-300'
                          : 'bg-slate-50/80 border-slate-200/85 hover:border-slate-300/90'
                      }`}
                    >
                      {/* Row Top: Index + Combobox + Remove */}
                      <div className="grid grid-cols-12 lg:flex lg:flex-nowrap gap-2.5 sm:gap-3 items-start">
                        <div className="col-span-12 lg:flex-1 lg:min-w-[230px] min-w-0 relative line-item-combobox">
                          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                              Item #{index + 1} · Product / Service Name
                            </label>
                            {rowNetEstimate > 0 ? (
                              <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                                Net: {formatCurrency(rowNetEstimate)}
                              </span>
                            ) : rowNetEstimate < 0 ? (
                              <span className="text-[11px] font-mono font-bold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-md border border-rose-200">
                                Deduct: {formatCurrency(rowNetEstimate)}
                              </span>
                            ) : isDeductionRow ? (
                              <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                                Deduction Mode
                              </span>
                            ) : null}
                          </div>

                          <div className="relative rounded-xl">
                            <input
                              id={`line-item-input-${index}`}
                              type="text"
                              className="block w-full h-10 pl-3.5 pr-10 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl shadow-2xs focus:outline-none focus:ring-4 focus:ring-indigo-500/12 focus:border-indigo-500 placeholder:text-slate-400"
                              placeholder="Search catalog or type custom item..."
                              value={li.itemName || ''}
                              autoComplete="off"
                              onChange={e => {
                                const val = e.target.value;
                                const currentRow = lineItems[index];
                                const match = findCatalogMatch(items, val, currentRow.itemType);
                                const switchedCatalogItem = Boolean(match && currentRow.itemId && match._id !== currentRow.itemId);
                                const newItems = [...lineItems];
                                newItems[index] = {
                                  ...currentRow,
                                  itemName: val,
                                  itemId: match ? match._id : '',
                                  itemType: match ? match.type : (currentRow.itemType || 'Product'),
                                  ...(match && (!currentRow.unitPriceOverride || switchedCatalogItem)
                                    ? { unitPriceOverride: String(match.unitPrice) }
                                    : {})
                                };
                                setLineItems(newItems);
                                setOpenDropdownIndex(index);
                              }}
                              onFocus={() => setOpenDropdownIndex(index)}
                              onBlur={() => setTimeout(() => setOpenDropdownIndex(prev => (prev === index ? null : prev)), 150)}
                              onKeyDown={e => {
                                if (e.key === 'Escape') setOpenDropdownIndex(null);
                              }}
                            />
                            <button
                              type="button"
                              id={`line-item-dropdown-btn-${index}`}
                              title="Toggle item catalogue list"
                              tabIndex={-1}
                              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                              onClick={() => setOpenDropdownIndex(openDropdownIndex === index ? null : index)}
                            >
                              <svg className={`w-4 h-4 transition-transform ${openDropdownIndex === index ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                          </div>

                          {/* Dropdown list */}
                          {openDropdownIndex === index && (
                            <div
                              className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-[0_20px_40px_-10px_rgba(15,23,42,0.2)] max-h-60 overflow-y-auto divide-y divide-slate-100"
                            >
                              {(() => {
                                const query = normalizeItemName(li.itemName);
                                const filtered = query
                                  ? items.filter(it =>
                                      normalizeItemName(it.name).includes(query) ||
                                      (it.description && it.description.toLowerCase().includes(query)) ||
                                      (it.sku && it.sku.toLowerCase().includes(query)) ||
                                      (it.hsnSac && it.hsnSac.toLowerCase().includes(query))
                                    )
                                  : items;

                                if (filtered.length === 0) {
                                  return (
                                    <div className="p-3.5 text-xs text-slate-500 text-center">
                                      No matching catalog items. Keep typing to create on-demand {li.itemType || 'Product'}.
                                    </div>
                                  );
                                }

                                return filtered.map(item => (
                                  <button
                                    key={item._id}
                                    type="button"
                                    className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-indigo-50/80 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      const newItems = [...lineItems];
                                      newItems[index] = {
                                        ...newItems[index],
                                        itemId: item._id,
                                        itemName: item.name,
                                        itemType: item.type || 'Product',
                                        unitPriceOverride: String(item.unitPrice)
                                      };
                                      setLineItems(newItems);
                                      setOpenDropdownIndex(null);
                                    }}
                                  >
                                    <div className="flex-1 min-w-0">
                                      <div className="font-bold text-slate-900 truncate">{item.name}</div>
                                      {item.description && (
                                        <div className="text-[11px] text-slate-500 truncate">{item.description}</div>
                                      )}
                                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-1">
                                        <span className={`px-1.5 py-0.2 rounded font-semibold ${item.type === 'Product' ? 'bg-sky-50 text-sky-700' : 'bg-indigo-50 text-indigo-700'}`}>
                                          {item.type}
                                        </span>
                                        {item.hsnSac && <span className="font-mono">HSN: {item.hsnSac}</span>}
                                        {item.type === 'Product' && (
                                          <span className={item.currentStock > 0 ? 'text-emerald-600 font-semibold' : 'text-rose-500 font-semibold'}>
                                            Stock: {item.currentStock ?? 0} {item.unit || ''}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <div className="text-right font-mono font-bold text-slate-900 shrink-0">
                                      {formatCurrency(item.unitPrice)}
                                    </div>
                                  </button>
                                ));
                              })()}
                            </div>
                          )}
                        </div>

                        <div className="col-span-4 sm:col-span-3 lg:w-24 lg:shrink-0">
                          <Input
                            id={`line-item-qty-${index}`}
                            label="Qty"
                            type="number"
                            value={li.quantity}
                            min="0.001"
                            step="0.001"
                            onChange={e => handleLineChange(index, 'quantity', e.target.value)}
                          />
                        </div>

                        <div className="col-span-8 sm:col-span-4 lg:w-36 lg:shrink-0">
                          <Input
                            id={`line-item-price-${index}`}
                            label="Unit Price (₹)"
                            type="text"
                            inputMode="decimal"
                            value={li.unitPriceOverride}
                            placeholder={chosen ? String(chosen.unitPrice) : '0.00 or -2500'}
                            inputClassName={isDeductionRow ? 'border-rose-300 text-rose-700 font-semibold focus:border-rose-500 focus:ring-rose-500/15' : ''}
                            onChange={e => handleUnitPriceChange(index, e.target.value)}
                          />
                        </div>

                        <div className="col-span-9 sm:col-span-4 lg:w-32 lg:shrink-0">
                          <Input
                            id={`line-item-discount-${index}`}
                            label="Discount (₹)"
                            type="number"
                            step="0.01"
                            min="0"
                            disabled={isDeductionRow && Number(li.discount || 0) === 0}
                            value={li.discount}
                            placeholder={isDeductionRow ? 'N/A' : '0'}
                            onChange={e => handleLineChange(index, 'discount', e.target.value)}
                          />
                        </div>

                        <div className="col-span-3 sm:col-span-1 lg:w-auto lg:shrink-0 pt-[22px]">
                          <button
                            type="button"
                            onClick={() => removeLineItem(index)}
                            className="w-full sm:w-auto h-10 px-3 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 hover:text-rose-700 transition-colors flex items-center justify-center cursor-pointer"
                            title="Remove line item"
                            aria-label="Remove line item"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* Row Footer: Item Type Checkboxes + Badges + Description */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              name={`itemType-${index}-Product`}
                              checked={li.itemType === 'Product'}
                              onChange={() => {
                                const currentRow = lineItems[index];
                                const matchedForType = findCatalogMatch(items, currentRow.itemName, 'Product');
                                const exactSameTypeMatch = matchedForType && matchedForType.type === 'Product' ? matchedForType : null;
                                const newItems = [...lineItems];
                                newItems[index] = {
                                  ...currentRow,
                                  itemType: 'Product',
                                  itemId: exactSameTypeMatch ? exactSameTypeMatch._id : ''
                                };
                                setLineItems(newItems);
                              }}
                              className="w-3.5 h-3.5 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 cursor-pointer"
                            />
                            <span>Product</span>
                          </label>

                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              name={`itemType-${index}-Service`}
                              checked={li.itemType === 'Service'}
                              onChange={() => {
                                const currentRow = lineItems[index];
                                const matchedForType = findCatalogMatch(items, currentRow.itemName, 'Service');
                                const exactSameTypeMatch = matchedForType && matchedForType.type === 'Service' ? matchedForType : null;
                                const newItems = [...lineItems];
                                newItems[index] = {
                                  ...currentRow,
                                  itemType: 'Service',
                                  itemId: exactSameTypeMatch ? exactSameTypeMatch._id : ''
                                };
                                setLineItems(newItems);
                              }}
                              className="w-3.5 h-3.5 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500 cursor-pointer"
                            />
                            <span>Services</span>
                          </label>

                          <button
                            type="button"
                            id={`line-item-deduct-btn-${index}`}
                            onClick={() => toggleLineDeduction(index)}
                            title="Toggle deduction / client old-part buyback (negates unit price)"
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer select-none ${
                              isDeductionRow
                                ? 'bg-rose-600 text-white border-rose-700 shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50/60'
                            }`}
                          >
                            <span>{isDeductionRow ? '✓ Deducting' : '− Deduct'}</span>
                          </button>

                          {isCustom ? (
                            isDeductionRow ? (
                              <span className="text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80">
                                Buyback / Deduction item (not added to catalog)
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/80">
                                On-demand {li.itemType} (auto-adds to catalog)
                              </span>
                            )
                          ) : li.itemId ? (
                            <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                              ✓ Catalog {li.itemType}
                            </span>
                          ) : null}

                          {hasCustomPriceOverride && (
                            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/70">
                              Custom invoice rate (Catalog {formatCurrency(chosen.unitPrice)} unchanged)
                            </span>
                          )}
                        </div>

                        {chosen && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {chosen.description && (
                              <span className="text-slate-500 truncate max-w-[200px]" title={chosen.description}>
                                {chosen.description} •
                              </span>
                            )}
                            {chosen.hsnSac ? (
                              <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-mono font-semibold border border-emerald-200/70">
                                HSN/SAC: {chosen.hsnSac}
                              </span>
                            ) : (
                              <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">Non-GST</span>
                            )}
                            {chosen.taxType && (
                              <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200/70 font-medium">
                                {chosen.taxType}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {similarMatch && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-900">
                          <span>
                            Similar {similarMatch.type.toLowerCase()} in catalog:{' '}
                            <strong>{similarMatch.name}</strong> ({formatCurrency(similarMatch.unitPrice)})
                          </span>
                          <button
                            type="button"
                            className="font-bold text-indigo-700 hover:text-indigo-900 underline cursor-pointer text-left"
                            onClick={() => {
                              const newItems = [...lineItems];
                              newItems[index] = {
                                ...newItems[index],
                                itemId: similarMatch._id,
                                itemName: similarMatch.name,
                                itemType: similarMatch.type || newItems[index].itemType,
                                unitPriceOverride: newItems[index].unitPriceOverride || String(similarMatch.unitPrice)
                              };
                              setLineItems(newItems);
                            }}
                          >
                            Use existing &amp; keep {li.unitPriceOverride ? formatCurrency(li.unitPriceOverride) : formatCurrency(similarMatch.unitPrice)}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="pt-1">
                  <Button
                    id="add-line-item-btn"
                    variant="secondary"
                    className="w-full sm:w-auto"
                    onClick={addLineItem}
                    leftIcon={
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                      </svg>
                    }
                  >
                    Add Line Item
                  </Button>
                </div>
              </div>
            </Card>

            {/* Step 3: Payment & Agreed Settlement */}
            {renderPaymentSection()}
          </div>

          {/* RIGHT STICKY SIDEBAR: Live GST Determination, Summary & Actions (4 cols) */}
          <div className="xl:col-span-4 min-w-0 xl:sticky xl:top-24 space-y-5">
            {/* Tax Determination & POS Box */}
            <Card className="p-4 sm:p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">GST Tax Engine</h3>
                {preview?.taxDecision ? (
                  <Badge
                    variant={preview.taxDecision.supplyType === 'INTRA_STATE' ? 'success' : 'purple'}
                    size="xs"
                    dot
                  >
                    {preview.taxDecision.supplyType === 'INTRA_STATE' ? 'CGST + SGST' : 'IGST'}
                  </Badge>
                ) : (
                  <Badge variant="neutral" size="xs">Awaiting Items</Badge>
                )}
              </div>

              {preview?.taxDecision ? (
                <div className="space-y-3">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600">Place of Supply:</span>
                    <span className="font-bold text-slate-900 text-right">
                      {preview.taxDecision.placeOfSupply}
                      {preview.taxDecision.placeOfSupplyStateCode ? ` (${preview.taxDecision.placeOfSupplyStateCode})` : ''}
                    </span>
                  </div>

                  {preview.taxDecision.isFallback && (
                    <div className="text-[11px] text-amber-900 bg-amber-50/80 p-3 rounded-xl border border-amber-200 leading-relaxed">
                      <strong>Sec. 10(1)(ca) Fallback:</strong> Unrecorded state counter sale defaults Place of Supply to supplier&apos;s location (Intra-state CGST + SGST).
                    </div>
                  )}

                  {!preview.taxDecision.isFallback && preview.taxDecision.explanation && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70 leading-relaxed">
                      {preview.taxDecision.explanation}
                    </div>
                  )}

                  {isRule46Blocked && (
                    <div className="p-3.5 rounded-xl border bg-rose-50 border-rose-300 text-rose-900 text-xs">
                      <div className="font-bold text-rose-950">GST Rule 46 Compliance Alert</div>
                      <p className="mt-1 leading-relaxed text-[11px]">
                        Taxable supply is <strong>{formatCurrency(preview.summary.taxableTotal)}</strong> (&ge; ₹50,000). Unregistered recipient name, address, and state are mandatory.
                      </p>
                      <p className="mt-1 font-bold text-rose-800 text-[11px]">
                        Missing: {preview.taxDecision.rule46.missingFields.join(', ')}.
                      </p>
                      {!showQuickDetails && (
                        <button
                          type="button"
                          onClick={() => setShowQuickDetails(true)}
                          className="mt-2 inline-flex items-center text-xs font-bold text-rose-700 underline hover:text-rose-900 cursor-pointer"
                        >
                          Enter required customer details &rarr;
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Add at least one item to compute statutory Place of Supply and live GST splits.
                </p>
              )}
            </Card>

            {/* Financial Totals Ledger Card */}
            <Card className="p-4 sm:p-5">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight border-b border-slate-100 pb-3 mb-4">
                Calculations &amp; Totals
              </h3>

              {preview ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatCurrency(preview.summary.subTotal)}</span>
                  </div>
                  {preview.summary.discountTotal > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Discount</span>
                      <span className="font-mono font-semibold tabular-nums">-{formatCurrency(preview.summary.discountTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-slate-900 pt-2 border-t border-slate-100">
                    <span>Taxable Value</span>
                    <span className="font-mono tabular-nums">{formatCurrency(preview.summary.taxableTotal)}</span>
                  </div>

                  {Number(preview.summary.cgstTotal) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>CGST</span>
                      <span className="font-mono tabular-nums">{formatCurrency(preview.summary.cgstTotal)}</span>
                    </div>
                  )}
                  {Number(preview.summary.sgstTotal) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>SGST</span>
                      <span className="font-mono tabular-nums">{formatCurrency(preview.summary.sgstTotal)}</span>
                    </div>
                  )}
                  {Number(preview.summary.igstTotal) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>IGST</span>
                      <span className="font-mono tabular-nums">{formatCurrency(preview.summary.igstTotal)}</span>
                    </div>
                  )}

                  <div className="pt-3 mt-2 border-t-2 border-slate-900 flex flex-wrap justify-between items-baseline gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900">Grand Total</span>
                    <span className={`text-xl sm:text-2xl font-extrabold font-mono tabular-nums ${isNegativeTotal ? 'text-rose-600' : 'text-indigo-700'}`}>
                      {formatCurrency(preview.summary.grandTotal)}
                    </span>
                  </div>

                  {isNegativeTotal && (
                    <div className="p-3 rounded-xl border bg-rose-50 border-rose-300 text-rose-900 text-xs font-semibold leading-snug">
                      Total deductions exceed billed items. Grand Total must be ₹0.00 or more to save or finalize.
                    </div>
                  )}

                  {/* Real-time Settlement Plan Badge */}
                  {(() => {
                    const isUnpaid = paymentMethod === 'Unpaid';
                    const isOver = grandTotalNum > 0 && amtNum > (grandTotalNum + 0.009);
                    const isSettled = effectiveFinalSettlement && !isOver && grandTotalNum > 0;
                    const isFull = !isSettled && grandTotalNum > 0 && Math.abs(amtNum - grandTotalNum) < 0.01;
                    const isPartial = !effectiveFinalSettlement && grandTotalNum > 0 && amtNum > 0 && amtNum < (grandTotalNum - 0.009);
                    const balanceDue = effectiveFinalSettlement ? 0 : Math.max(0, grandTotalNum - amtNum);

                    return (
                      <div className="pt-3 border-t border-slate-100">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                          Settlement Plan
                        </span>
                        {isUnpaid ? (
                          <div className="text-amber-800 bg-amber-50 px-3 py-2 rounded-xl font-semibold border border-amber-200 text-xs">
                            Pay Later (Unpaid)
                          </div>
                        ) : isSettled ? (
                          <div className="text-emerald-800 bg-emerald-50 px-3 py-2 rounded-xl font-semibold border border-emerald-200 text-xs">
                            {paymentMethod} — Full &amp; Final: {formatCurrency(amtNum)} {waiverAmt > 0.009 ? `(Waived: ${formatCurrency(waiverAmt)} • Paid)` : '(Paid)'}
                          </div>
                        ) : isFull ? (
                          <div className="text-emerald-800 bg-emerald-50 px-3 py-2 rounded-xl font-semibold border border-emerald-200 text-xs">
                            {paymentMethod} — Full Paid ({formatCurrency(amtNum)})
                          </div>
                        ) : isPartial ? (
                          <div className="text-indigo-800 bg-indigo-50 px-3 py-2 rounded-xl font-semibold border border-indigo-200 text-xs">
                            {paymentMethod} — Partial: {formatCurrency(amtNum)} (Due: {formatCurrency(balanceDue)})
                          </div>
                        ) : (
                          <div className="text-slate-700 font-semibold">{paymentMethod}</div>
                        )}
                      </div>
                    );
                  })()}

                  {preview.items && preview.items.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                      <div className="font-bold text-slate-700 mb-1.5 uppercase tracking-wider text-[10px]">Applied GST Rates</div>
                      <div className="space-y-1">
                        {preview.items.map((pi, idx) => (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="truncate">{pi.name} {pi.hsnSac ? `[${pi.hsnSac}]` : ''}</span>
                            <span className="font-mono font-semibold text-slate-700 shrink-0">
                              {pi.gstRate > 0
                                ? `${pi.gstRate}% (${pi.cgstRate ? `${pi.cgstRate}+${pi.sgstRate}` : `${pi.igstRate} IGST`})`
                                : '0%'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-6 text-center">
                  <span className="text-2xl font-extrabold font-mono text-slate-300 tabular-nums block">₹0.00</span>
                  <span className="text-xs text-slate-400 mt-1 block">Live total updates automatically</span>
                </div>
              )}

              {/* Primary Action Stack */}
              <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5">
                <Button
                  id="finalize-invoice-btn"
                  variant="primary"
                  size="lg"
                  className="w-full justify-center text-center"
                  onClick={finalizeInvoice}
                  loading={loading}
                  disabled={loading || (billingMode === 'GST-Registered' && (!selectedCustomer || !!customerError)) || (billingMode === 'General' && isMissingRequiredName) || isRule46Blocked || isPaymentInvalid}
                  leftIcon={
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M5 13l4 4L19 7" />
                    </svg>
                  }
                  title={
                    isMissingRequiredName
                      ? 'Customer name is required when entering a new mobile number'
                      : isRule46Blocked
                      ? 'Rule 46: Recipient name, address and delivery state required for sales >= ₹50,000'
                      : isPaymentInvalid
                      ? 'Please enter a valid payment amount (<= Grand Total) or choose Pay Later'
                      : undefined
                  }
                >
                  {finalizeLabel}
                </Button>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    variant="secondary"
                    size="md"
                    className="w-full justify-center"
                    onClick={saveDraft}
                    disabled={loading || isNegativeTotal || (billingMode === 'GST-Registered' && (!selectedCustomer || !!customerError)) || (billingMode === 'General' && isMissingRequiredName)}
                  >
                    Save Draft
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={handleBackToDashboard}
                    className="w-full justify-center text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceCreatePage;
