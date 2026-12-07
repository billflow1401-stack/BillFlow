import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import { Table, Thead, Tbody, Tr, Th, Td } from '../components/ui/Table';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

const STOCK_FILTERS = [
  { id: 'ALL', label: 'All Tracked' },
  { id: 'IN_STOCK', label: 'In Stock' },
  { id: 'LOW_STOCK', label: 'Low Stock' },
  { id: 'OUT_OF_STOCK', label: 'Out of Stock' },
];

const InventoryPage = () => {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Client-side search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Movement history
  const [selectedItem, setSelectedItem] = useState(null);
  const [movements, setMovements] = useState([]);
  const [movementsLoading, setMovementsLoading] = useState(false);

  // Stock In modal
  const [showStockIn, setShowStockIn] = useState(false);
  const [stockInItem, setStockInItem] = useState(null);
  const [stockInQty, setStockInQty] = useState('');
  const [stockInNote, setStockInNote] = useState('');
  const [stockInError, setStockInError] = useState('');
  const [stockInSaving, setStockInSaving] = useState(false);

  // Adjust modal
  const [showAdjust, setShowAdjust] = useState(false);
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustStock, setAdjustStock] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustError, setAdjustError] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);

  useEffect(() => { fetchInventory(); }, []);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const res = await api.get('/inventory');
      setInventory(res.data.data.inventory);
      setError('');
    } catch (err) {
      console.error(err);
      setError('Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMovements = async (itemId) => {
    if (selectedItem === itemId) { setSelectedItem(null); return; }
    setSelectedItem(itemId);
    setMovementsLoading(true);
    try {
      const res = await api.get(`/inventory/${itemId}/movements`);
      setMovements(res.data.data.movements);
    } catch { setMovements([]); }
    finally { setMovementsLoading(false); }
  };

  const handleStockIn = async (e) => {
    e.preventDefault();
    setStockInSaving(true); setStockInError('');
    try {
      await api.post(`/inventory/${stockInItem._id}/stock-in`, {
        quantity: parseFloat(stockInQty),
        note: stockInNote || undefined
      });
      setShowStockIn(false);
      setStockInQty(''); setStockInNote('');
      await fetchInventory();
      if (selectedItem === stockInItem._id) fetchMovements(stockInItem._id).then(() => setSelectedItem(stockInItem._id));
    } catch (err) {
      setStockInError(err.response?.data?.message || 'Stock-in failed.');
    } finally { setStockInSaving(false); }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setAdjustSaving(true); setAdjustError('');
    try {
      await api.post(`/inventory/${adjustItem._id}/adjust`, {
        newStock: parseFloat(adjustStock),
        note: adjustNote || undefined
      });
      setShowAdjust(false);
      setAdjustStock(''); setAdjustNote('');
      await fetchInventory();
      if (selectedItem === adjustItem._id) fetchMovements(adjustItem._id).then(() => setSelectedItem(adjustItem._id));
    } catch (err) {
      setAdjustError(err.response?.data?.message || 'Adjustment failed.');
    } finally { setAdjustSaving(false); }
  };

  const statusBadge = (status) => {
    switch (status) {
      case 'IN_STOCK': return <Badge variant="success" dot>In Stock</Badge>;
      case 'LOW_STOCK': return <Badge variant="warning" dot>Low Stock</Badge>;
      case 'OUT_OF_STOCK': return <Badge variant="danger" dot>Out of Stock</Badge>;
      default: return <Badge variant="neutral">{status}</Badge>;
    }
  };

  const formatDate = (d) => new Date(d).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  const totalSkus = inventory.length;
  const inStockCount = inventory.filter(i => i.stockStatus === 'IN_STOCK').length;
  const lowStockCount = inventory.filter(i => i.stockStatus === 'LOW_STOCK').length;
  const outOfStockCount = inventory.filter(i => i.stockStatus === 'OUT_OF_STOCK').length;

  const filteredInventory = inventory.filter(item => {
    const matchesStatus = statusFilter === 'ALL' || item.stockStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery = !q ||
      (item.name && item.name.toLowerCase().includes(q)) ||
      (item.description && item.description.toLowerCase().includes(q)) ||
      (item.sku && item.sku.toLowerCase().includes(q));
    return matchesStatus && matchesQuery;
  });

  if (loading && inventory.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Spinner size="lg" />
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Loading stock ledger...</p>
      </div>
    );
  }

  return (
    <div className="pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">Inventory &amp; Stock Tracking</h1>
          <p className="text-sm text-slate-500 mt-1">Real-time balances, replenishment workflows, physical count variances, and audit trail.</p>
        </div>
        <Link to="/items" className="w-full sm:w-auto">
          <Button
            variant="secondary"
            className="w-full sm:w-auto"
            leftIcon={
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            }
          >
            Manage Catalog Items
          </Button>
        </Link>
      </div>

      {/* KPI Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-500" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tracked Items</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{totalSkus}</p>
            <p className="text-[11px] text-slate-400 mt-1">Active catalog products</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
        </div>

        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">In Stock</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1 tabular-nums">{inStockCount}</p>
            <p className="text-[11px] text-emerald-700/70 mt-1">
              {totalSkus > 0 ? `${Math.round((inStockCount / totalSkus) * 100)}% healthy` : 'Ready'}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
          </div>
        </div>

        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Low Stock Alert</p>
            <p className="text-2xl font-extrabold text-amber-600 mt-1 tabular-nums">{lowStockCount}</p>
            <p className="text-[11px] text-amber-700/70 mt-1">At or below threshold</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
        </div>

        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 to-pink-500" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Out of Stock</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">{outOfStockCount}</p>
            <p className="text-[11px] text-rose-700/70 mt-1">Needs replenishment</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3.5 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70 w-full sm:w-fit">
          {STOCK_FILTERS.map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === f.id
                  ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-80">
          <Input
            type="text"
            placeholder="Search by product name, description, SKU..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            prefix={
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            }
          />
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 text-rose-700 p-4 rounded-2xl border border-rose-200/80 text-sm flex items-center gap-2.5">
          <svg className="w-5 h-5 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {filteredInventory.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] border border-slate-200/85">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center mb-3.5 border border-slate-200/70">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <p className="text-slate-900 font-bold text-base">
            {inventory.length === 0 ? 'No inventory records found' : 'No matching inventory items'}
          </p>
          <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">
            {inventory.length === 0
              ? 'Create products in your catalog with trackable stock to see them here.'
              : 'Try adjusting your search or status filter.'}
          </p>
          {inventory.length === 0 ? (
            <Link to="/items" className="inline-block mt-4">
              <Button size="sm">Go to Products</Button>
            </Link>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => { setSearchQuery(''); setStatusFilter('ALL'); }}
            >
              Reset Filters
            </Button>
          )}
        </div>
      ) : (
        <Table>
          <Thead>
            <Tr hover={false}>
              <Th>Product</Th>
              <Th>SKU</Th>
              <Th>Unit</Th>
              <Th className="text-right">Current Stock</Th>
              <Th className="text-right">Min Threshold</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </Tr>
          </Thead>
          <Tbody>
            {filteredInventory.map(item => {
              const thresh = item.lowStockThreshold || 0;
              const barPct = thresh > 0
                ? Math.min(100, Math.round((item.currentStock / (thresh * 3)) * 100))
                : (item.currentStock > 0 ? 100 : 0);

              return (
                <React.Fragment key={item._id}>
                  <Tr className={selectedItem === item._id ? 'bg-indigo-50/40' : ''}>
                    <Td>
                      <div className="font-bold text-slate-900">{item.name}</div>
                      {item.description && (
                        <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{item.description}</div>
                      )}
                    </Td>
                    <Td className="text-xs font-mono text-slate-600">{item.sku || '—'}</Td>
                    <Td className="text-xs font-medium text-slate-600">{item.unit || '—'}</Td>
                    <Td className="text-right">
                      <div className="flex flex-col items-end">
                        <span className="font-mono font-extrabold text-slate-900 tabular-nums text-sm">
                          {item.currentStock}
                        </span>
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${
                              item.stockStatus === 'OUT_OF_STOCK'
                                ? 'bg-rose-500'
                                : item.stockStatus === 'LOW_STOCK'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.max(item.currentStock > 0 ? 12 : 0, barPct)}%` }}
                          />
                        </div>
                      </div>
                    </Td>
                    <Td className="text-right text-xs font-mono text-slate-500 tabular-nums">
                      {item.lowStockThreshold != null ? item.lowStockThreshold : '—'}
                    </Td>
                    <Td>{statusBadge(item.stockStatus)}</Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => { setStockInItem(item); setShowStockIn(true); setStockInError(''); }}
                          className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        >
                          + Stock In
                        </button>
                        <button
                          onClick={() => { setAdjustItem(item); setAdjustStock(String(item.currentStock)); setShowAdjust(true); setAdjustError(''); }}
                          className="text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        >
                          Adjust
                        </button>
                        <button
                          onClick={() => fetchMovements(item._id)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                            selectedItem === item._id
                              ? 'bg-slate-800 text-white border-slate-800'
                              : 'text-slate-600 hover:text-slate-900 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {selectedItem === item._id ? 'Hide' : 'History'}
                        </button>
                      </div>
                    </Td>
                  </Tr>

                  {selectedItem === item._id && (
                    <Tr key={`${item._id}-history`} hover={false} className="bg-slate-50/90">
                      <Td colSpan={7} className="p-0 border-t-0">
                        <div className="p-3.5 sm:p-5 max-h-[380px] overflow-y-auto border-b border-slate-200">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                Movement History for {item.name}
                              </h4>
                              {item.description && (
                                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{item.description}</p>
                              )}
                            </div>
                            <span className="text-xs text-slate-500 font-mono bg-white px-2.5 py-1 rounded-lg border border-slate-200 shrink-0">
                              Current: <strong className="text-slate-900">{item.currentStock} {item.unit}</strong>
                            </span>
                          </div>

                          {movementsLoading ? (
                            <div className="py-8 flex justify-center items-center text-xs text-slate-500">
                              <Spinner size="sm" />
                              <span className="ml-2">Loading transactions...</span>
                            </div>
                          ) : movements.length === 0 ? (
                            <p className="text-xs text-slate-500 italic py-4">No inventory movements recorded yet.</p>
                          ) : (
                            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto shadow-2xs">
                              <table className="min-w-full divide-y divide-slate-200 text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">Timestamp</th>
                                    <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">Type</th>
                                    <th className="px-3.5 py-2.5 text-right font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">Qty</th>
                                    <th className="px-3.5 py-2.5 text-right font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">Before</th>
                                    <th className="px-3.5 py-2.5 text-right font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">After</th>
                                    <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">Reference</th>
                                    <th className="px-3.5 py-2.5 text-left font-bold text-slate-600 uppercase tracking-wider text-[10.5px]">Note / Reason</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {movements.map(m => (
                                    <tr key={m._id} className="hover:bg-slate-50/70">
                                      <td className="px-3.5 py-2.5 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                                        {formatDate(m.createdAt)}
                                      </td>
                                      <td className="px-3.5 py-2.5">
                                        <Badge
                                          variant={m.movementType === 'IN' ? 'success' : m.movementType === 'OUT' ? 'danger' : 'info'}
                                          size="xs"
                                        >
                                          {m.movementType}
                                        </Badge>
                                      </td>
                                      <td className="px-3.5 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                                        {m.quantity}
                                      </td>
                                      <td className="px-3.5 py-2.5 text-right font-mono text-slate-500 tabular-nums">
                                        {m.balanceBefore}
                                      </td>
                                      <td className="px-3.5 py-2.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                                        {m.balanceAfter}
                                      </td>
                                      <td className="px-3.5 py-2.5 text-slate-600 font-mono text-[11px]">
                                        {m.referenceType}{m.referenceId ? ` #${String(m.referenceId).slice(-6)}` : ''}
                                      </td>
                                      <td className="px-3.5 py-2.5 text-slate-600">
                                        {m.note || '—'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  )}
                </React.Fragment>
              );
            })}
          </Tbody>
        </Table>
      )}

      {/* Stock In Modal */}
      <Modal
        isOpen={showStockIn}
        onClose={() => setShowStockIn(false)}
        title="Stock In — Add Replenishment"
        subtitle="Record incoming purchase stock to update store balance."
        size="md"
      >
        {stockInError && (
          <div className="mb-4 bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200/80 text-xs font-semibold flex items-center gap-2">
            <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
            <span>{stockInError}</span>
          </div>
        )}

        {stockInItem && (
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 mb-4 flex justify-between items-center text-xs">
            <div>
              <span className="font-bold text-slate-900 block text-sm">{stockInItem.name}</span>
              {stockInItem.description && (
                <span className="text-slate-500 block text-xs mt-0.5 line-clamp-1">{stockInItem.description}</span>
              )}
              <span className="text-slate-500 mt-1 block font-mono">SKU: {stockInItem.sku || 'N/A'}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Current Balance</span>
              <span className="font-mono font-extrabold text-slate-900 text-sm tabular-nums">
                {stockInItem.currentStock} {stockInItem.unit}
              </span>
            </div>
          </div>
        )}

        <form onSubmit={handleStockIn} className="space-y-4">
          <Input
            label="Quantity to Add *"
            type="number"
            step="0.01"
            min="0.01"
            value={stockInQty}
            onChange={e => setStockInQty(e.target.value)}
            placeholder="e.g. 50"
            suffix={stockInItem?.unit || 'units'}
            required
          />
          <Input
            label="Purchase Note / Reference"
            value={stockInNote}
            onChange={e => setStockInNote(e.target.value)}
            placeholder="e.g. Purchase order PO-2026 or vendor delivery"
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setShowStockIn(false)}>Cancel</Button>
            <Button type="submit" variant="success" loading={stockInSaving}>
              {stockInSaving ? 'Saving...' : 'Add Stock In'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Modal */}
      <Modal
        isOpen={showAdjust}
        onClose={() => setShowAdjust(false)}
        title="Adjust Stock — Physical Count"
        subtitle="Reconcile system count against verified physical inventory."
        size="md"
      >
        {adjustError && (
          <div className="mb-4 bg-rose-50 text-rose-700 p-3 rounded-xl border border-rose-200/80 text-xs font-semibold flex items-center gap-2">
            <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0114 0z" />
            </svg>
            <span>{adjustError}</span>
          </div>
        )}

        {adjustItem && (
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 mb-4 flex justify-between items-center text-xs">
            <div>
              <span className="font-bold text-slate-900 block text-sm">{adjustItem.name}</span>
              {adjustItem.description && (
                <span className="text-slate-500 block text-xs mt-0.5 line-clamp-1">{adjustItem.description}</span>
              )}
              <span className="text-slate-500 mt-1 block font-mono">System Count: {adjustItem.currentStock} {adjustItem.unit}</span>
            </div>
            {adjustStock !== '' && !isNaN(parseFloat(adjustStock)) && (
              <div className="text-right">
                <span className="text-slate-500 block">Variance</span>
                <span className={`font-mono font-extrabold text-sm tabular-nums ${
                  parseFloat(adjustStock) - adjustItem.currentStock > 0 ? 'text-emerald-600' :
                  parseFloat(adjustStock) - adjustItem.currentStock < 0 ? 'text-rose-600' : 'text-slate-600'
                }`}>
                  {parseFloat(adjustStock) - adjustItem.currentStock > 0 ? '+' : ''}
                  {(parseFloat(adjustStock) - adjustItem.currentStock).toFixed(2)} {adjustItem.unit}
                </span>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleAdjust} className="space-y-4">
          <Input
            label="Actual Physical Count *"
            type="number"
            step="0.01"
            min="0"
            value={adjustStock}
            onChange={e => setAdjustStock(e.target.value)}
            placeholder="Verified physical quantity"
            suffix={adjustItem?.unit || 'units'}
            required
          />
          <Input
            label="Reason for Adjustment *"
            value={adjustNote}
            onChange={e => setAdjustNote(e.target.value)}
            placeholder="e.g. Monthly audit, spoilage, or broken seal"
            required
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setShowAdjust(false)}>Cancel</Button>
            <Button type="submit" loading={adjustSaving}>
              {adjustSaving ? 'Saving...' : 'Save Stock Adjustment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default InventoryPage;
