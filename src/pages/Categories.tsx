import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, FolderKanban, X, Search, Download, AlertTriangle, TrendingUp } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Category } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

const COLORS = ['#f97316', '#2563eb', '#06b6d4', '#16a34a', '#eab308', '#dc2626', '#7c3aed', '#0d9488', '#475569'];

type SortKey = 'name' | 'items' | 'value' | 'profit';

export const Categories: React.FC = () => {
  const { lang, categories, products, saveCategory, deleteCategory, notify, settings } = useShop();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: '', nameBn: '', color: '#2563eb', description: '' });
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('value');

  const categoryStats = useMemo(() => {
    const q = query.trim().toLowerCase();
    const enriched = categories.map((cat) => {
      const items = products.filter((p) => p.category === cat.name || (cat.nameBn && p.category === cat.nameBn));
      const units = items.reduce((s, p) => s + p.stock, 0);
      const costValue = items.reduce((s, p) => s + p.purchasePrice * p.stock, 0);
      const saleValue = items.reduce((s, p) => s + p.salePrice * p.stock, 0);
      const profitValue = saleValue - costValue;
      const outCount = items.filter((p) => p.stock <= 0).length;
      const lowCount = items.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
      const healthyCount = items.length - outCount - lowCount;
      const healthPct = items.length > 0 ? Math.round((healthyCount / items.length) * 100) : 100;
      return {
        cat,
        itemCount: items.length,
        units,
        costValue,
        saleValue,
        profitValue,
        outCount,
        lowCount,
        healthyCount,
        healthPct,
      };
    });

    const filtered = q
      ? enriched.filter(
          (entry) =>
            entry.cat.name.toLowerCase().includes(q) ||
            (entry.cat.nameBn || '').toLowerCase().includes(q) ||
            (entry.cat.description || '').toLowerCase().includes(q)
        )
      : enriched;

    return filtered.sort((a, b) => {
      if (sortBy === 'items') return b.itemCount - a.itemCount;
      if (sortBy === 'value') return b.saleValue - a.saleValue;
      if (sortBy === 'profit') return b.profitValue - a.profitValue;
      const nameA = lang === 'bn' ? a.cat.nameBn || a.cat.name : a.cat.name;
      const nameB = lang === 'bn' ? b.cat.nameBn || b.cat.name : b.cat.name;
      return nameA.localeCompare(nameB);
    });
  }, [categories, products, query, sortBy, lang]);

  const totals = useMemo(() => {
    const cost = categoryStats.reduce((s, x) => s + x.costValue, 0);
    const sale = categoryStats.reduce((s, x) => s + x.saleValue, 0);
    const profit = sale - cost;
    const lowOrOut = categoryStats.reduce((s, x) => s + x.lowCount + x.outCount, 0);
    return { cost, sale, profit, lowOrOut };
  }, [categoryStats]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', nameBn: '', color: '#2563eb', description: '' });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      nameBn: cat.nameBn || '',
      color: cat.color || '#2563eb',
      description: cat.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await saveCategory(form, editing?.id);
    notify(editing ? tx(lang, 'ক্যাটাগরি আপডেট হয়েছে।', 'Category updated.') : tx(lang, 'নতুন ক্যাটাগরি যোগ হয়েছে।', 'Category added.'));
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const headers = [
      'Category (EN)',
      'Category (BN)',
      'Description',
      'SKUs',
      'Total Units',
      'Cost Value',
      'Sale Value',
      'Est. Profit',
      'Low Stock',
      'Out of Stock',
      'Health %',
    ];
    const rows = categoryStats.map((x) => [
      x.cat.name,
      x.cat.nameBn || '',
      x.cat.description || '',
      x.itemCount,
      x.units,
      x.costValue,
      x.saleValue,
      x.profitValue,
      x.lowCount,
      x.outCount,
      `${x.healthPct}%`,
    ]);
    exportToCsv(`categories-valuation-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    notify(tx(lang, 'ক্যাটাগরি মূল্যায়ন CSV ডাউনলোড হয়েছে।', 'Category valuation CSV exported.'));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'ক্যাটাগরি সমূহ', 'Categories')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, `মোট ${categories.length} টি ক্যাটাগরি · লাভ ও স্টক হেলথ বিশ্লেষণসহ`, `${categories.length} total categories with profit & stock health`)}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[13px] font-semibold"
          >
            <Download className="w-4 h-4" />
            {tx(lang, 'CSV এক্সপোর্ট', 'Export CSV')}
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold"
          >
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন ক্যাটাগরি', 'Add Category')}
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11.5px] font-medium text-slate-500">{tx(lang, 'মোট ক্রয়মূল্য', 'Total Cost Value')}</div>
          <div className="text-[19px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
            {formatCurrency(totals.cost, lang, settings.currency)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11.5px] font-medium text-slate-500">{tx(lang, 'সম্ভাব্য বিক্রয়মূল্য', 'Potential Sale Value')}</div>
          <div className="text-[19px] font-bold text-[#2563eb] tabular-nums mt-0.5">
            {formatCurrency(totals.sale, lang, settings.currency)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11.5px] font-medium text-slate-500 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            {tx(lang, 'সম্ভাব্য মোট লাভ', 'Est. Total Profit')}
          </div>
          <div className={`text-[19px] font-bold tabular-nums mt-0.5 ${totals.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatCurrency(totals.profit, lang, settings.currency)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
          <div className="text-[11.5px] font-medium text-slate-500 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            {tx(lang, 'কম / শেষ স্টক পণ্য', 'Low / Out Items')}
          </div>
          <div className={`text-[19px] font-bold tabular-nums mt-0.5 ${totals.lowOrOut > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {totals.lowOrOut}
          </div>
        </div>
      </div>

      {/* Search & Sort Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-3 shadow-2xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx(lang, 'ক্যাটাগরি খুঁজুন (বাংলা বা ইংরেজি)...', 'Search categories (EN or BN)...')}
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[12px] font-medium text-slate-500 mr-1">{tx(lang, 'সাজান:', 'Sort:')}</span>
          {(
            [
              { id: 'value', label: tx(lang, 'মূল্য', 'Value') },
              { id: 'profit', label: tx(lang, 'লাভ', 'Profit') },
              { id: 'items', label: tx(lang, 'পণ্য', 'Items') },
              { id: 'name', label: tx(lang, 'নাম', 'Name') },
            ] as Array<{ id: SortKey; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setSortBy(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                sortBy === opt.id
                  ? 'bg-[#2563eb] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {categoryStats.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl py-14 text-center text-slate-400">
          <FolderKanban className="w-9 h-9 mx-auto mb-2 opacity-50" />
          <p className="text-[13px]">{tx(lang, 'কোনো ক্যাটাগরি পাওয়া যায়নি', 'No categories match your search')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {categoryStats.map(({ cat, itemCount, units, costValue, saleValue, profitValue, outCount, lowCount, healthPct }) => (
            <div
              key={cat.id}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${cat.color || '#2563eb'}18`, color: cat.color || '#2563eb' }}
                  >
                    <FolderKanban className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-slate-900 dark:text-white truncate">
                      {lang === 'bn' ? cat.nameBn || cat.name : cat.name}
                    </div>
                    <div className="text-[11.5px] text-slate-500 truncate">
                      {lang === 'bn' ? cat.name : cat.nameBn}
                    </div>
                  </div>
                </div>
                <div className="flex items-center shrink-0">
                  <button
                    onClick={() => openEdit(cat)}
                    title={tx(lang, 'এডিট করুন', 'Edit')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={async () => {
                      await deleteCategory(cat);
                      notify(tx(lang, 'ক্যাটাগরি মুছে ফেলা হয়েছে।', 'Category deleted.'));
                    }}
                    title={tx(lang, 'মুছে ফেলুন', 'Delete')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-[12px] text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[32px]">
                {cat.description || '—'}
              </p>

              {/* Stock Health Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="text-slate-500">
                    {tx(lang, 'স্টক হেলথ', 'Stock Health')} ({healthPct}%)
                  </span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    {lowCount > 0 && (
                      <span className="text-amber-600">
                        {lowCount} {tx(lang, 'কম', 'low')}
                      </span>
                    )}
                    {outCount > 0 && (
                      <span className="text-rose-600">
                        {outCount} {tx(lang, 'শেষ', 'out')}
                      </span>
                    )}
                    {lowCount === 0 && outCount === 0 && (
                      <span className="text-emerald-600">
                        {itemCount > 0 ? tx(lang, 'ভালো', 'Good') : tx(lang, 'খালি', 'Empty')}
                      </span>
                    )}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  {itemCount > 0 ? (
                    <>
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.max(0, healthPct)}%` }}
                      />
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${(lowCount / itemCount) * 100}%` }}
                      />
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${(outCount / itemCount) * 100}%` }}
                      />
                    </>
                  ) : (
                    <div className="h-full w-full bg-slate-200 dark:bg-slate-700" />
                  )}
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11.5px] tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">
                    {itemCount} {tx(lang, 'SKU', 'SKUs')} · {units} {tx(lang, 'ইউনিট', 'units')}
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {formatCurrency(saleValue, lang, settings.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">
                    {tx(lang, 'ক্রয়:', 'Cost:')} {formatCurrency(costValue, lang, settings.currency)}
                  </span>
                  <span className={`font-semibold ${profitValue >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {tx(lang, 'লাভ:', 'Profit:')} {formatCurrency(profitValue, lang, settings.currency)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-slate-900 dark:text-white">
                {editing ? tx(lang, 'ক্যাটাগরি এডিট', 'Edit Category') : tx(lang, 'নতুন ক্যাটাগরি', 'New Category')}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {tx(lang, 'ইংরেজি নাম *', 'English Name *')}
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {tx(lang, 'বাংলা নাম', 'Bengali Name')}
              </label>
              <input
                value={form.nameBn}
                onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'রঙ', 'Color')}
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setForm({ ...form, color: col })}
                    className={`w-7 h-7 rounded-full border-2 ${
                      form.color === col ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {tx(lang, 'বিবরণ', 'Description')}
              </label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px] font-medium"
              >
                {tx(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-[13px] font-semibold hover:bg-[#e65c00]"
              >
                {tx(lang, 'সংরক্ষণ করুন', 'Save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
