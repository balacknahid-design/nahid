import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  Package,
  ArrowUpDown,
  Download,
  Printer,
  LayoutGrid,
  List,
  Copy,
  Share2,
} from 'lucide-react';
import { MAX_CATALOG_CAPACITY, useShop } from '../context/ShopContext';
import { PageId, Product } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { copyTextSafely, exportToCsv } from '../utils/exportCsv';
import { PaginationBar } from '../components/PaginationBar';

interface ProductsProps {
  onNavigate: (page: PageId) => void;
  onEditProduct: (product: Product) => void;
}

export const Products: React.FC<ProductsProps> = ({ onNavigate, onEditProduct }) => {
  const {
    lang,
    products,
    totalProductCount,
    hasMoreProducts,
    loadingMoreProducts,
    loadMoreProducts,
    categories,
    saveProduct,
    softDeleteProduct,
    adjustStock,
    notify,
    settings,
  } = useShop();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'healthy' | 'low' | 'out'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'stock' | 'price' | 'margin'>('newest');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const currency = settings.currency || '৳';

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 150);
    return () => window.clearTimeout(t);
  }, [search]);

  const counts = useMemo(() => ({
    all: products.length,
    healthy: products.filter((p) => p.stock > p.minStock).length,
    low: products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length,
    out: products.filter((p) => p.stock === 0).length,
  }), [products]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let list = products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (stockFilter === 'healthy' && p.stock <= p.minStock) return false;
      if (stockFilter === 'low' && !(p.stock > 0 && p.stock <= p.minStock)) return false;
      if (stockFilter === 'out' && p.stock !== 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'stock') list = [...list].sort((a, b) => a.stock - b.stock);
    if (sortBy === 'price') list = [...list].sort((a, b) => b.salePrice - a.salePrice);
    if (sortBy === 'margin') {
      list = [...list].sort((a, b) => (b.salePrice - b.purchasePrice) - (a.salePrice - a.purchasePrice));
    }
    return list;
  }, [products, debouncedSearch, catFilter, stockFilter, sortBy]);

  const valuation = useMemo(() => {
    const units = filtered.reduce((s, p) => s + p.stock, 0);
    const cost = filtered.reduce((s, p) => s + p.purchasePrice * p.stock, 0);
    const sale = filtered.reduce((s, p) => s + p.salePrice * p.stock, 0);
    return { units, cost, sale, profit: Math.max(0, sale - cost) };
  }, [filtered]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const handleDelete = async (p: Product) => {
    await softDeleteProduct(p);
    notify(tx(lang, 'পণ্যটি রিসাইকেল বিনে পাঠানো হয়েছে।', 'Product moved to Recycle Bin.'));
  };

  const handleDuplicate = async (p: Product) => {
    const { id: _id, ownerId: _o, isDeleted: _d, createdAt: _c, updatedAt: _u, ...rest } = p;
    const suffix = String(Date.now()).slice(-4);
    await saveProduct({
      ...rest,
      name: `${p.name} (Copy)`,
      sku: `${p.sku}-${suffix}`,
      barcode: p.barcode ? `${p.barcode}${suffix}` : '',
    });
    notify(tx(lang, 'পণ্যের কপি তৈরি হয়েছে! প্রয়োজনে এডিট করুন।', 'Product duplicated! Edit as needed.'));
  };

  const handleExportCsv = () => {
    exportToCsv(
      `products-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'SKU', 'Barcode', 'Category', 'Brand', 'Unit', 'Purchase Price', 'Sale Price', 'Wholesale Price', 'Stock', 'Min Stock', 'Supplier', 'Location'],
      filtered.map((p) => [
        p.name,
        p.sku,
        p.barcode,
        p.category,
        p.brand,
        p.unit,
        p.purchasePrice,
        p.salePrice,
        p.wholesalePrice,
        p.stock,
        p.minStock,
        p.supplierName,
        p.location,
      ])
    );
    notify(tx(lang, 'পণ্য তালিকা CSV এক্সপোর্ট হয়েছে!', 'Product list exported to CSV!'));
  };

  const handleShareQuote = async (p: Product) => {
    const text = `${p.name}\nSKU: ${p.sku}\n${tx(lang, 'বিক্রয়মূল্য', 'Price')}: ${currency}${p.salePrice} / ${p.unit}\n${tx(lang, 'স্টক', 'Stock')}: ${p.stock} ${p.unit}\n— ${settings.name}`;
    const ok = await copyTextSafely(text);
    if (ok) notify(tx(lang, 'পণ্যের দামের কোটেশন কপি হয়েছে!', 'Product quote copied!'));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'পণ্য তালিকা', 'Product List')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length.toLocaleString()} / {Math.max(products.length, totalProductCount).toLocaleString()}{' '}
            {tx(lang, 'টি সক্রিয় পণ্য', 'active products')}
            <span className="ml-2 text-slate-400">
              · {tx(lang, `সর্বোচ্চ সক্ষমতা ${MAX_CATALOG_CAPACITY.toLocaleString()} SKU`, `Capacity: ${MAX_CATALOG_CAPACITY.toLocaleString()} SKUs`)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[12.5px] font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            <span>CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[12.5px] font-semibold"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span className="hidden sm:inline">{tx(lang, 'প্রিন্ট', 'Print')}</span>
          </button>
          <button
            onClick={() => onNavigate('add-product')}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন পণ্য যোগ করুন', 'Add Product')}
          </button>
        </div>
      </div>

      {/* Filtered Valuation Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-[11px] text-slate-500">{tx(lang, 'ফিল্টারকৃত ইউনিট', 'Filtered Units')}</div>
          <div className="text-[17px] font-bold text-slate-900 dark:text-white tabular-nums">{valuation.units.toLocaleString()}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-[11px] text-slate-500">{tx(lang, 'মোট ক্রয়মূল্য', 'Stock Cost Value')}</div>
          <div className="text-[17px] font-bold text-slate-800 dark:text-slate-100 tabular-nums">{formatCurrency(valuation.cost, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-[11px] text-slate-500">{tx(lang, 'মোট বিক্রয়মূল্য', 'Stock Sale Value')}</div>
          <div className="text-[17px] font-bold text-[#ff6600] tabular-nums">{formatCurrency(valuation.sale, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-4 py-3">
          <div className="text-[11px] text-slate-500">{tx(lang, 'সম্ভাব্য লাভ', 'Est. Profit')}</div>
          <div className="text-[17px] font-bold text-emerald-600 tabular-nums">{formatCurrency(valuation.profit, lang, currency)}</div>
        </div>
      </div>

      {/* Quick Stock Status Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: tx(lang, 'সব', 'All'), count: counts.all, cls: 'text-slate-700 dark:text-slate-200' },
            { id: 'healthy' as const, label: tx(lang, 'পর্যাপ্ত', 'Healthy'), count: counts.healthy, cls: 'text-emerald-600' },
            { id: 'low' as const, label: tx(lang, 'কম স্টক', 'Low'), count: counts.low, cls: 'text-amber-600' },
            { id: 'out' as const, label: tx(lang, 'স্টক শেষ', 'Out'), count: counts.out, cls: 'text-rose-600' },
          ].map((chip) => (
            <button
              key={chip.id}
              onClick={() => {
                setStockFilter(chip.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors ${
                stockFilter === chip.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 ' + chip.cls
              }`}
            >
              <span>{chip.label}</span>
              <span className="tabular-nums opacity-80">({chip.count.toLocaleString()})</span>
            </button>
          ))}
        </div>
        <div className="inline-flex items-center bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-lg">
          <button
            onClick={() => setViewMode('table')}
            title={tx(lang, 'টেবিল ভিউ', 'Table View')}
            className={`p-1.5 rounded-md ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'}`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('grid')}
            title={tx(lang, 'গ্রিড ভিউ', 'Grid View')}
            className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-3 shadow-2xs no-print">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'নাম, SKU, বারকোড বা ব্র্যান্ড খুঁজুন...', 'Search name, SKU, barcode or brand...')}
            className="w-full bg-transparent text-[13px] focus:outline-none text-slate-800 dark:text-slate-100"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] text-slate-700 dark:text-slate-200 focus:outline-none"
        >
          <option value="all">{tx(lang, 'সব ক্যাটাগরি', 'All Categories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {lang === 'bn' ? c.nameBn || c.name : c.name}
            </option>
          ))}
        </select>
        <button
          onClick={() =>
            setSortBy((s) =>
              s === 'newest' ? 'name' : s === 'name' ? 'stock' : s === 'stock' ? 'price' : s === 'price' ? 'margin' : 'newest'
            )
          }
          className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortBy === 'newest'
            ? tx(lang, 'নতুন', 'Newest')
            : sortBy === 'name'
              ? tx(lang, 'নাম', 'Name')
              : sortBy === 'stock'
                ? tx(lang, 'স্টক', 'Stock')
                : sortBy === 'price'
                  ? tx(lang, 'মূল্য', 'Price')
                  : tx(lang, 'লাভ', 'Profit')}
        </button>
      </div>

      {/* Content: Table or Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-[14px] font-semibold text-slate-700 dark:text-slate-300">
              {tx(lang, 'কোনো পণ্য পাওয়া যায়নি', 'No products found')}
            </p>
            <button
              onClick={() => onNavigate('add-product')}
              className="mt-4 px-4 py-2 rounded-xl bg-[#ff6600] text-white text-[13px] font-semibold hover:bg-[#e65c00]"
            >
              {tx(lang, 'নতুন পণ্য যোগ করুন', 'Add Product')}
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 p-4">
              {paginated.map((p) => {
                const unitProfit = p.salePrice - p.purchasePrice;
                const marginPct = p.salePrice > 0 ? Math.round((unitProfit / p.salePrice) * 100) : 0;
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-400">{p.sku}</span>
                        <span
                          className={`text-[11px] font-bold tabular-nums ${
                            p.stock === 0 ? 'text-rose-600' : p.stock <= p.minStock ? 'text-amber-600' : 'text-emerald-600'
                          }`}
                        >
                          {p.stock} {p.unit}
                        </span>
                      </div>
                      <h3 className="text-[14px] font-bold text-slate-900 dark:text-white mt-1 line-clamp-2">{p.name}</h3>
                      <p className="text-[11.5px] text-slate-500 mt-0.5">{p.category} {p.brand ? `· ${p.brand}` : ''}</p>
                    </div>
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-[15px] font-bold text-[#ff6600] tabular-nums">{formatCurrency(p.salePrice, lang, currency)}</div>
                        <div className="text-[10.5px] font-semibold text-emerald-600 tabular-nums">+{formatCurrency(unitProfit, lang, currency)} ({marginPct}%)</div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => handleShareQuote(p)} className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600" title={tx(lang, 'কোটেশন কপি', 'Copy Quote')}><Share2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDuplicate(p)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb]" title={tx(lang, 'ডুপ্লিকেট', 'Duplicate')}><Copy className="w-3.5 h-3.5" /></button>
                        <button onClick={() => onEditProduct(p)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb]" title={tx(lang, 'এডিট', 'Edit')}><Edit3 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(p)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600" title={tx(lang, 'ডিলিট', 'Delete')}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <PaginationBar
              lang={lang}
              page={page}
              pageSize={pageSize}
              totalItems={filtered.length}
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
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">{tx(lang, 'পণ্য', 'Product')}</th>
                  <th className="py-3 px-4">{tx(lang, 'SKU / বারকোড', 'SKU / Barcode')}</th>
                  <th className="py-3 px-4">{tx(lang, 'ক্যাটাগরি', 'Category')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'ক্রয়মূল্য', 'Cost')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'বিক্রয়মূল্য', 'Sale Price')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'লাভ / মার্জিন', 'Profit')}</th>
                  <th className="py-3 px-4 text-center">{tx(lang, 'স্টক', 'Stock')}</th>
                  <th className="py-3 px-4 text-right no-print">{tx(lang, 'কাজ', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {paginated.map((p) => {
                  const unitProfit = p.salePrice - p.purchasePrice;
                  const marginPct = p.salePrice > 0 ? Math.round((unitProfit / p.salePrice) * 100) : 0;
                  const statusCls =
                    p.stock === 0
                      ? 'text-rose-600 font-bold'
                      : p.stock <= p.minStock
                        ? 'text-amber-600 font-bold'
                        : 'text-emerald-600 font-bold';
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                        <div className="text-[11.5px] text-slate-500">
                          {p.brand || '—'} · {p.location || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[12px] text-slate-600 dark:text-slate-400">
                        <div>{p.sku}</div>
                        {p.barcode && <div className="text-[11px] text-slate-400">{p.barcode}</div>}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{p.category}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {formatCurrency(p.purchasePrice, lang, currency)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(p.salePrice, lang, currency)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <div className={`text-[12px] font-bold ${unitProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {formatCurrency(unitProfit, lang, currency)}
                        </div>
                        <div className="text-[10.5px] text-slate-400">{marginPct}%</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => adjustStock(p, -1, 'Quick -1')}
                            disabled={p.stock <= 0}
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-bold no-print"
                          >
                            -
                          </button>
                          <span className={`min-w-[54px] tabular-nums ${statusCls}`}>
                            {p.stock} {p.unit}
                          </span>
                          <button
                            onClick={() => adjustStock(p, 1, 'Quick +1')}
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold no-print"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                        <button
                          onClick={() => handleShareQuote(p)}
                          title={tx(lang, 'কোটেশন কপি', 'Copy Quote')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 mr-0.5"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDuplicate(p)}
                          title={tx(lang, 'ডুপ্লিকেট করুন', 'Duplicate')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-blue-950/40 mr-0.5"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEditProduct(p)}
                          title={tx(lang, 'এডিট করুন', 'Edit')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-blue-950/40 mr-0.5"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          title={tx(lang, 'ডিলিট করুন', 'Delete')}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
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
              totalItems={filtered.length}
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
    </div>
  );
};
