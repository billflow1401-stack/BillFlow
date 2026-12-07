import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import QuickSearchModal from './QuickSearchModal';

const routeMeta = {
  '/dashboard': { group: 'Core Billing', title: 'Executive Overview' },
  '/business-profile': { group: 'Workspace', title: 'Business Profile & Studio' },
  '/customers': { group: 'Operations', title: 'Customers Directory' },
  '/items': { group: 'Operations', title: 'Products & Services Catalog' },
  '/inventory': { group: 'Operations', title: 'Inventory & Stock Control' },
  '/invoices': { group: 'Core Billing', title: 'Invoices & History' },
  '/tax-config': { group: 'Tax & Compliance', title: 'GST Tax Configuration' },
  '/reports': { group: 'Tax & Compliance', title: 'Reports & Filings' },
  '/reports/sales': { group: 'Reports', title: 'Sales & Cashflow Analytics' },
  '/reports/gst': { group: 'Reports', title: 'Statutory GST Filing (GSTR)' },
};

const getCurrentIndianFY = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `FY ${startYear}-${endYearShort}`;
};

const Header = () => {
  const { user, business, logout } = useAuth();
  const location = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);
  const [menuOpenPath, setMenuOpenPath] = useState(null);
  const [failedLogoUrl, setFailedLogoUrl] = useState('');
  const menuRef = useRef(null);

  const menuOpen = menuOpenPath === location.pathname;
  const closeMenu = () => setMenuOpenPath(null);
  const toggleMenu = () => setMenuOpenPath((prev) => (prev === location.pathname ? null : location.pathname));

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setMenuOpenPath(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpenPath(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const getInitials = (name, fallback = 'U') => {
    if (!name) return fallback;
    return name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const currentRoute = routeMeta[location.pathname] || { group: 'Workspace', title: 'Overview' };
  const fyLabel = getCurrentIndianFY();
  const todayLabel = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(new Date());

  return (
    <>
      <header className="relative md:sticky md:top-0 z-20 bg-white/90 backdrop-blur-xl border-b border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] shrink-0">
        <div className="px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2.5 sm:gap-4">
          {/* LEFT: Business Monogram + Identity & Breadcrumb */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0 sm:shrink">
            <Link
              to="/business-profile"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0 border border-slate-800 shadow-2xs overflow-hidden hover:ring-2 hover:ring-indigo-500/25 transition-all"
              title="Business Profile & Studio"
            >
              {business?.logoUrl && failedLogoUrl !== business.logoUrl ? (
                <img
                  src={business.logoUrl}
                  alt={business.name || 'Business Logo'}
                  onError={() => setFailedLogoUrl(business.logoUrl)}
                  className="w-full h-full object-contain bg-white p-0.5"
                />
              ) : (
                <span className="tracking-wider">{getInitials(business?.name, 'BF')}</span>
              )}
            </Link>

            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate max-w-[140px] sm:max-w-[180px] lg:max-w-[220px]">
                  {business?.name || 'My Business'}
                </span>
                {business?.gstin ? (
                  <span className="hidden 2xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    GSTIN Verified
                  </span>
                ) : (
                  <Link
                    to="/business-profile"
                    className="hidden 2xl:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100 shrink-0"
                  >
                    Setup GSTIN
                  </Link>
                )}
              </div>

              <div className="flex items-center gap-1 text-[10.5px] sm:text-[11px] text-slate-500 truncate">
                <span className="hidden sm:inline font-medium text-slate-400">{currentRoute.group}</span>
                <span className="hidden sm:inline text-slate-300">/</span>
                <span className="font-semibold text-slate-600 truncate">{currentRoute.title}</span>
              </div>
            </div>
          </div>

          {/* CENTER (Tablet/Desktop): Executive Command Search Bar */}
          <div className="hidden md:flex flex-1 max-w-md mx-auto px-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-xl bg-slate-100/85 hover:bg-slate-100 border border-slate-200/90 hover:border-indigo-300/80 text-xs text-slate-500 shadow-[inset_0_1px_1px_rgba(15,23,42,0.03)] transition-all cursor-pointer group"
              title="Quick Navigation (Ctrl+K)"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <svg className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="truncate font-medium text-slate-500 group-hover:text-slate-700">
                  Jump to pages, invoices, GST tools...
                </span>
              </span>
              <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-500 bg-white rounded-md border border-slate-200/90 shadow-2xs shrink-0">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* RIGHT: FY Badge + Utilities + Account Menu + Sign Out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Compact Search Trigger (< md) */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl bg-slate-100/90 hover:bg-slate-200/70 border border-slate-200/80 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
              title="Quick Navigation"
              aria-label="Quick Navigation Search"
            >
              <svg className="w-3.5 h-3.5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span className="hidden sm:inline">Search</span>
            </button>

            {/* Fiscal Year & Date Chip (lg+) */}
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] font-semibold text-slate-600">
              <svg className="w-3.5 h-3.5 text-indigo-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="font-mono text-slate-800">{fyLabel}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">{todayLabel}</span>
            </div>

            {/* Quick Utility Icon Links (lg+) */}
            <div className="hidden lg:flex items-center gap-1">
              <Link
                to="/verify"
                className="p-2 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50/70 border border-transparent hover:border-emerald-200/70 transition-all"
                title="Public Invoice Verification Portal"
                aria-label="Public Invoice Verification Portal"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </Link>
              <Link
                to="/business-profile"
                className="p-2 rounded-xl text-slate-500 hover:text-indigo-700 hover:bg-indigo-50/70 border border-transparent hover:border-indigo-200/70 transition-all"
                title="Business Settings & Template Studio"
                aria-label="Business Settings & Template Studio"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </Link>
            </div>

            <div className="h-5 w-px bg-slate-200 hidden sm:block mx-0.5" />

            {/* Interactive Account Profile Popover */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={toggleMenu}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className={`flex items-center gap-2 p-1 sm:pr-2.5 rounded-xl border transition-all cursor-pointer ${
                  menuOpen
                    ? 'bg-slate-100 border-slate-300/80 shadow-2xs'
                    : 'border-transparent hover:bg-slate-100/80 hover:border-slate-200/80'
                }`}
                title="Account & Workspace Menu"
              >
                <div className="relative w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                  {getInitials(user?.name)}
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </div>

                <div className="hidden sm:flex flex-col items-start leading-tight max-w-[130px]">
                  <span className="text-xs font-bold text-slate-900 truncate w-full text-left">
                    {user?.name || 'Authorized User'}
                  </span>
                  <span className="text-[10.5px] text-slate-500 font-mono truncate w-full text-left">
                    {user?.email || 'GST Portal'}
                  </span>
                </div>

                <svg
                  className={`hidden sm:block w-3.5 h-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180 text-slate-700' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-slate-200/90 shadow-[0_20px_45px_-12px_rgba(15,23,42,0.22)] p-2 z-50 bf-modal-in"
                >
                  <div className="px-3 py-2.5 rounded-xl bg-slate-50/90 border border-slate-200/70 mb-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {user?.name || 'Authorized User'}
                      </span>
                      <span className="text-[9.5px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70 shrink-0">
                        {fyLabel}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">{user?.email}</p>
                    <p className="text-[10.5px] font-semibold text-slate-600 mt-1.5 pt-1.5 border-t border-slate-200/70 truncate">
                      Workspace: {business?.name || 'My Business'}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <Link
                      to="/business-profile"
                      onClick={closeMenu}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 hover:bg-indigo-50/70 transition-colors"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
                      </svg>
                      Business Profile &amp; Studio
                    </Link>

                    <Link
                      to="/reports"
                      onClick={closeMenu}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 hover:bg-indigo-50/70 transition-colors"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      Sales &amp; GST Reports
                    </Link>

                    <Link
                      to="/verify"
                      onClick={closeMenu}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50/70 transition-colors"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      Public Verification Portal
                    </Link>
                  </div>

                  <div className="my-1.5 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu();
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <QuickSearchModal isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
    </>
  );
};

export default Header;
