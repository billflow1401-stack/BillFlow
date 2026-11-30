import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';
import QuickSearchModal from './QuickSearchModal';

const routeTitles = {
  '/dashboard': 'Executive Overview',
  '/business-profile': 'Business Settings',
  '/customers': 'Customers Directory',
  '/items': 'Products & Services Catalog',
  '/inventory': 'Inventory & Stock Control',
  '/invoices': 'Invoice History',
  '/tax-config': 'GST Tax Configuration',
  '/reports': 'Analytics & Reporting',
  '/reports/sales': 'Sales & Cashflow Report',
  '/reports/gst': 'Statutory GST Filing Report',
};

const Header = () => {
  const { user, business, logout } = useAuth();
  const location = useLocation();
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };

  const pageTitle = routeTitles[location.pathname] || 'Workspace';

  return (
    <>
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200/80 shrink-0">
        <div className="px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center gap-4">
          {/* Left: Workspace & Breadcrumb Context */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100/90 text-slate-700 border border-slate-200/80 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
              <span>Workspace</span>
            </span>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-bold text-slate-900 truncate max-w-[160px] sm:max-w-xs">
                {business?.name || 'My Business'}
              </span>
              <span className="hidden lg:inline text-slate-300">/</span>
              <span className="hidden lg:inline text-xs font-medium text-slate-500 truncate">
                {pageTitle}
              </span>
            </div>

            {business?.gstin && (
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-mono font-semibold bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80 shrink-0">
                GSTIN: {business.gstin}
              </span>
            )}
          </div>

          {/* Right: Command Palette Search + User Identity + Logout */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            {/* Quick Jump Command Search Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-200/70 border border-slate-200/80 text-xs text-slate-500 transition-colors cursor-pointer group"
              title="Quick Navigation (Ctrl+K)"
            >
              <svg className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span className="hidden md:inline font-medium">Quick jump...</span>
              <kbd className="hidden md:inline-flex items-center px-1.5 py-0.2 text-[10px] font-mono font-semibold text-slate-500 bg-white rounded border border-slate-200 shadow-2xs">
                ⌘K
              </kbd>
            </button>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <Link
              to="/business-profile"
              className="flex items-center gap-2.5 p-1 pr-2 rounded-xl hover:bg-slate-100/80 transition-colors group"
              title="Manage Business Profile"
            >
              <div className="w-8.5 h-8.5 rounded-xl bg-gradient-to-br from-indigo-50 to-indigo-100 border border-indigo-200/80 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs group-hover:border-indigo-300">
                {getInitials(user?.name)}
              </div>
              <div className="hidden sm:flex flex-col items-start leading-tight">
                <span className="text-xs font-bold text-slate-900">{user?.name || 'Authorized User'}</span>
                <span className="text-[11px] text-slate-500 font-mono truncate max-w-[140px]">
                  {user?.email || 'GST Portal'}
                </span>
              </div>
            </Link>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-slate-500 hover:text-rose-600 hover:bg-rose-50"
              leftIcon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              }
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <QuickSearchModal isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
    </>
  );
};

export default Header;
