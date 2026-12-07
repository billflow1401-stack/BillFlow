import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const COMMANDS = [
  { label: 'Create New Invoice', hint: 'Issue GST or walk-in counter bill', path: '/invoices/new', group: 'Actions', badge: 'CTA' },
  { label: 'Dashboard Overview', hint: 'Monthly sales, collections & reminders', path: '/dashboard', group: 'Navigate' },
  { label: 'Invoices & History', hint: 'Browse all bills, receipts & statuses', path: '/invoices', group: 'Navigate' },
  { label: 'Customers Directory', hint: 'Manage GSTIN & walk-in client profiles', path: '/customers', group: 'Operations' },
  { label: 'Products & Services', hint: 'Catalog pricing, HSN/SAC & descriptions', path: '/items', group: 'Operations' },
  { label: 'Inventory & Stock Tracking', hint: 'Replenishments, counts & movement logs', path: '/inventory', group: 'Operations' },
  { label: 'GST Tax Config & Calculator', hint: 'HSN/SAC rates & intra/inter-state split', path: '/tax-config', group: 'Finance' },
  { label: 'Sales & Revenue Report', hint: 'Realized cashflow & top performing items', path: '/reports/sales', group: 'Finance' },
  { label: 'Statutory GST Report', hint: 'GSTR-1 & GSTR-3B rate and HSN summary', path: '/reports/gst', group: 'Finance' },
  { label: 'Reports Hub', hint: 'All financial analytics modules', path: '/reports', group: 'Finance' },
  { label: 'Business Profile & Signature', hint: 'Legal GSTIN, bank details, stamp & seal', path: '/business-profile', group: 'Settings' },
  { label: 'Public Verification Portal', hint: 'Check cryptographic SHA-256 receipt authenticity', path: '/verify', group: 'Security' },
];

const QuickSearchPanel = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const filtered = query.trim()
    ? COMMANDS.filter(
        (c) =>
          c.label.toLowerCase().includes(query.toLowerCase()) ||
          c.hint.toLowerCase().includes(query.toLowerCase()) ||
          c.group.toLowerCase().includes(query.toLowerCase())
      )
    : COMMANDS;

  const activeIndex = filtered.length > 0 ? Math.min(selectedIndex, filtered.length - 1) : 0;

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(timer);
  }, []);

  const handleSelect = (item) => {
    onClose();
    navigate(item.path);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-3 sm:px-4 bg-slate-950/60 backdrop-blur-xs transition-opacity"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-slate-200/90 shadow-[0_25px_50px_-12px_rgba(15,23,42,0.35)] overflow-hidden bf-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center px-3.5 sm:px-4 py-3 sm:py-3.5 border-b border-slate-100 gap-2.5 sm:gap-3">
          <svg className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-indigo-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to page or action..."
            className="flex-1 min-w-0 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="sm:hidden text-xs font-semibold text-slate-500 px-2 py-1 rounded-lg bg-slate-100"
          >
            Close
          </button>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-slate-100 rounded border border-slate-200">
            ESC
          </kbd>
        </div>

        <div className="max-h-[65vh] sm:max-h-80 overflow-y-auto p-1.5 sm:p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No matching command found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3 sm:px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    active ? 'bg-indigo-50/90 text-indigo-950' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 pr-2 sm:pr-3">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className={`text-sm font-semibold ${active ? 'text-indigo-700' : 'text-slate-900'}`}>
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider bg-indigo-600 text-white rounded">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{item.hint}</p>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-100/80 px-2 py-0.5 rounded-md">
                      {item.group}
                    </span>
                    <svg className={`w-4 h-4 ${active ? 'text-indigo-600' : 'text-slate-300'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-3.5 sm:px-4 py-2 sm:py-2.5 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Use ↑ ↓ arrows to navigate, Enter to open</span>
          <span className="font-mono text-[10px] text-slate-400">BillFlow Quick Command</span>
        </div>
      </div>
    </div>
  );
};

const QuickSearchModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return <QuickSearchPanel onClose={onClose} />;
};

export default QuickSearchModal;
