import React, { useEffect, useMemo, useState } from 'react';
import { Boxes, PlusCircle, MinusCircle, X, Search, Download } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';
import { PaginationBar } from '../components/PaginationBar';

export const StockManagement: React.FC = () => {
  const {
    lang,
    products,
    categories,
    totalProductCount,
    hasMoreProducts,
    loadingMoreProducts,
    loadMoreProducts,
    adjustStock,
    notify,
    settings,
  } = useShop();
  const [filter, setFilter] = useState<'all' | 'low' | 'out' | 'healthy'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [adjusting, setAdjusting] = useState<{ product: Product; mode: 'in' | 'out' } | null>(null);
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('');
  const currency = settings.currency || '৳';

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 150);
    return () => window.clearTimeout(t);
  }, [search]);

  const summary = useMemo(() => {
    const outItems = products.filter((p) => p.stock === 0);
    const lowItems = products.filter((p) => p.stock > 0 && p.stock <= p.minStock);
    const healthy = products.filter((p) => p.stock > p.minStock).length;
    const totalUnits = products.reduce((s, p) => s + p.stock, 0);
    const reorderItems = [...outItems, ...lowItems];
    const reorderBudget = reorderItems.reduce((sum, p) => {
      const suggest = Math.max(p.minStock * 3 - p.stock, 10);
      return sum + suggest * p.purchasePrice;
    }, 0);
    return {
      out: outItems.length,
      low: lowItems.length,
      healthy,
      totalUnits,
      reorderCount: reorderItems.length,
      reorderBudget,
    };
  }, [products]);

  const list = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (filter === 'out' && p.stock !== 0) return false;
      if (filter === 'low' && !(p.stock > 0 && p.stock <= p.minStock)) return false;
      if (filter === 'healthy' && p.stock <= p.minStock) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
  }, [products, filter, catFilter, debouncedSearch]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return list.slice(start, start + pageSize);
  }, [list, page, pageSize]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    const n = Math.max(1, Math.floor(Number(qty) || 0));
    const delta = adjusting.mode === 'in' ? n : -n;
    await adjustStock(adjusting.product, delta, reason || (adjusting.mode === 'in' ? 'Restock' : 'Damage/Out'));
    notify(tx(lang, 'স্টক সফলভাবে আপডেট হয়েছে।', 'Stock updated successfully.'));
    setAdjusting(null);
    setQty('1');
    setReason('');
  };

  const handleExportReorder = () => {
    const needRestock = products.filter((p) => p.stock <= p.minStock);
    exportToCsv(
      `restock-order-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'SKU', 'Category', 'Supplier', 'Current Stock', 'Min Stock', 'Suggested Order Qty', 'Unit Cost', 'Est. Cost'],
      needRestock.map((p) => {
        const suggest = Math.max(p.minStock * 3 - p.stock, 10);
        return [p.name, p.sku, p.category, p.supplierName, p.stock, p.minStock, suggest, p.purchasePrice, suggest * p.purchasePrice];
      })
    );
    notify(tx(lang, 'রিঅর্ডার তালিকা CSV ডাউনলোড হয়েছে!', 'Reorder list exported to CSV!'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'স্টক ব্যবস্থাপনা', 'Stock Management')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'দ্রুত স্টক ইন/আউট এবং স্মার্ট রিঅর্ডার তালিকা পরিচালনা করুন।', 'Adjust stock levels and generate smart reorder suggestions.')}
          </p>
        </div>
        <button
          onClick={handleExportReorder}
          disabled={summary.reorderCount === 0}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[12.5px] font-semibold disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-[var(--brand-primary)]" />
          <span>{tx(lang, `রিঅর্ডার CSV (${summary.reorderCount})`, `Export Reorder (${summary.reorderCount})`)}</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট ইউনিট', 'Total Units')}</div>
          <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{summary.totalUnits.toLocaleString()}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'পর্যাপ্ত স্টক', 'Healthy')}</div>
          <div className="text-[22px] font-bold text-emerald-600 tabular-nums mt-0.5">{summary.healthy.toLocaleString()}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'কম স্টক', 'Low Stock')}</div>
          <div className="text-[22px] font-bold text-amber-500 tabular-nums mt-0.5">{summary.low.toLocaleString()}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'স্টক শেষ', 'Out of Stock')}</div>
          <div className="text-[22px] font-bold text-rose-600 tabular-nums mt-0.5">{summary.out.toLocaleString()}</div>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'সম্ভাব্য রিঅর্ডার বাজেট', 'Est. Reorder Budget')}</div>
          <div className="text-[19px] font-bold text-[var(--brand-primary)] tabular-nums mt-0.5">{formatCurrency(summary.reorderBudget, lang, currency)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex-wrap">
          {[
            { id: 'all', label: `${tx(lang, 'সব', 'All')} (${products.length})` },
            { id: 'low', label: `${tx(lang, 'কম স্টক', 'Low')} (${summary.low})` },
            { id: 'out', label: `${tx(lang, 'শেষ', 'Out')} (${summary.out})` },
            { id: 'healthy', label: `${tx(lang, 'পর্যাপ্ত', 'Healthy')} (${summary.healthy})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setFilter(tab.id as typeof filter);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors tabular-nums ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12.5px]"
          >
            <option value="all">{tx(lang, 'সব ক্যাটাগরি', 'All Categories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>{lang === 'bn' ? c.nameBn || c.name : c.name}</option>
            ))}
          </select>
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-9 flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tx(lang, 'পণ্য খুঁজুন...', 'Search products...')}
              className="w-full bg-transparent text-[13px] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {list.length === 0 ? (
          <div className="py-14 text-center text-slate-400">
            <Boxes className="w-9 h-9 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো পণ্য পাওয়া যায়নি', 'No matching products')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'পণ্য', 'Product')}</th>
                  <th className="py-3 px-4">{tx(lang, 'অবস্থা', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'বর্তমান স্টক', 'Stock')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'সর্বনিম্ন সীমা', 'Min Limit')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'সুপারিশকৃত অর্ডার', 'Suggested Qty')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট ক্রয়মূল্য', 'Stock Value')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'সমন্বয়', 'Adjust')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {paginated.map((p) => {
                  const needRestock = p.stock <= p.minStock;
                  const suggestQty = needRestock ? Math.max(p.minStock * 3 - p.stock, 10) : 0;
                  const status =
                    p.stock === 0
                      ? { label: tx(lang, 'স্টক শেষ', 'Out of Stock'), cls: 'text-rose-600' }
                      : p.stock <= p.minStock
                        ? { label: tx(lang, 'কম স্টক', 'Low Stock'), cls: 'text-amber-600' }
                        : { label: tx(lang, 'পর্যাপ্ত', 'Healthy'), cls: 'text-emerald-600' };
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                        <div className="text-[11.5px] font-mono text-slate-500">{p.sku} · {p.category}</div>
                      </td>
                      <td className={`py-3 px-4 text-[12.5px] font-semibold ${status.cls}`}>{status.label}</td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                        {p.stock} {p.unit}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-500">{p.minStock}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {suggestQty > 0 ? (
                          <span className="text-[12px] font-bold text-[var(--brand-primary)]">
                            +{suggestQty} {p.unit}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrency(p.stock * p.purchasePrice, lang, currency)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            setQty(suggestQty > 0 ? String(suggestQty) : '10');
                            setAdjusting({ product: p, mode: 'in' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[12px] font-semibold mr-1.5 hover:bg-emerald-100"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          {tx(lang, 'স্টক ইন', 'In')}
                        </button>
                        <button
                          onClick={() => {
                            setQty('1');
                            setAdjusting({ product: p, mode: 'out' });
                          }}
                          disabled={p.stock <= 0}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[12px] font-semibold hover:bg-rose-100 disabled:opacity-40"
                        >
                          <MinusCircle className="w-3.5 h-3.5" />
                          {tx(lang, 'স্টক আউট', 'Out')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <PaginationBar
              lang={lang}
              page={page}
              pageSize={pageSize}
              totalItems={list.length}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              cloudTotal={totalProductCount}
              hasMoreCloud={hasMoreProducts}
              loadingMoreCloud={loadingMoreProducts}
              onLoadMoreCloud={async () => {
                const loaded = await loadMoreProducts();
                if (loaded > 0) {
                  notify(tx(lang, `আরও ${loaded.toLocaleString()} টি পণ্য লোড হয়েছে।`, `Loaded ${loaded.toLocaleString()} more products.`));
                }
              }}
            />
          </div>
        )}
      </div>

      {adjusting && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirm}
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                {adjusting.mode === 'in'
                  ? tx(lang, 'স্টক ইন (বৃদ্ধি)', 'Stock In')
                  : tx(lang, 'স্টক আউট (কমানো)', 'Stock Out')}
              </h2>
              <button type="button" onClick={() => setAdjusting(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-[13px] text-slate-600 dark:text-slate-300">
              {adjusting.product.name} · {tx(lang, 'বর্তমান', 'Current')}: <strong className="tabular-nums">{adjusting.product.stock}</strong>
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'পরিমাণ (সর্বোচ্চ ১ কোটি)', 'Quantity (up to 10,000,000)')}</label>
              <input
                type="number"
                min="1"
                max="10000000"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[50, 100, 500, 1000, 5000, 10000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQty(String(preset))}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums"
                  >
                    {preset.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold mb-1">{tx(lang, 'কারণ / নোট', 'Reason / Note')}</label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={tx(lang, 'যেমন: নতুন চালান এসেছে', 'e.g., New shipment received')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjusting(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px]">
                {tx(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                className={`px-5 py-2 rounded-xl text-white text-[13px] font-semibold ${
                  adjusting.mode === 'in' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {tx(lang, 'নিশ্চিত করুন', 'Confirm')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
