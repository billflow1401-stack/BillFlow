import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

const AppLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row text-slate-900 antialiased relative overflow-x-clip">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Subtle top atmospheric wash */}
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-72 z-0 opacity-60"
          style={{
            background: 'radial-gradient(ellipse 80% 50% at 60% -10%, rgba(99, 102, 241, 0.08), transparent)',
          }}
        />
        <Header />
        <main className="flex-1 px-3 py-4 sm:p-6 lg:p-8 relative z-10 min-w-0">
          <div className="max-w-7xl mx-auto w-full min-w-0 bf-animate-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
