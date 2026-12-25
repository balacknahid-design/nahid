import React, { useMemo, useState } from 'react';
import { Plus, Wallet, Trash2, X, Search, Download } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ExpensePaymentMethod } from '../types';
import { EXPENSE_CATEGORIES, PAYMENT_LABELS, tx } from '../data/i18n';
import { formatCurrency, todayIsoDate } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

export const Expenses: React.FC = () => {
  const { lang, expenses, saveExpense, deleteExpense, notify, settings } = useShop();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const currency = settings.currency || '৳';
  const [form, setForm] = useState({
    title: '',
    category: EXPENSE_CATEGORIES[0].bn,
    amount: '',
    paymentMethod: 'cash' as ExpensePaymentMethod,
    date: todayIsoDate(),
    notes: '',
  });

  const todayKey = todayIsoDate();
  const monthKey = todayKey.slice(0, 7);

  const summary = useMemo(() => ({
    today: expenses.filter((e) => e.date === todayKey).reduce((s, e) => s + e.amount, 0),
    month: expenses.filter((e) => (e.date || '').startsWith(monthKey)).reduce((s, e) => s + e.amount, 0),
    total: expenses.reduce((s, e) => s + e.amount, 0),
  }), [expenses, todayKey, monthKey]);

  const categories = useMemo(
    () => Array.from(new Set(expenses.map((e) => e.category).filter(Boolean))),
    [expenses]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, search, catFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || Number(form.amount) <= 0) return;
    await saveExpense({
      title: form.title,
      category: form.category,
      amount: Number(form.amount),
      paymentMethod: form.paymentMethod,
      date: form.date,
      notes: form.notes,
    });
    notify(tx(lang, 'খরচ সফলভাবে যুক্ত হয়েছে।', 'Expense recorded!'));
    setModalOpen(false);
    setForm({ title: '', category: EXPENSE_CATEGORIES[0].bn, amount: '', paymentMethod: 'cash', date: todayIsoDate(), notes: '' });
  };

  const handleExport = () => {
    exportToCsv(
      `expenses-${todayKey}.csv`,
      ['Date', 'Title', 'Category', 'Method', 'Amount', 'Notes'],
      filtered.map((e) => [e.date, e.title, e.category, e.paymentMethod, e.amount, e.notes])
    );
    notify(tx(lang, 'খরচের তালিকা CSV ডাউনলোড হয়েছে!', 'Expenses exported!'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'খরচ ব্যবস্থাপনা', 'Expense Management')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'দৈনিক ও মাসিক দোকানের সব খরচ ট্র্যাক করুন।', 'Track daily and monthly shop expenses cleanly.')}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            CSV
          </button>
          <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold">
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন খরচ যোগ করুন', 'Add Expense')}
          </button>
        </div>
      </div>

      {/* Expense KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'আজকের খরচ', "Today's Expense")}</div>
          <div className="text-[20px] font-bold text-amber-600 tabular-nums mt-0.5">{formatCurrency(summary.today, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'চলতি মাসের খরচ', 'This Month')}</div>
          <div className="text-[20px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{formatCurrency(summary.month, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'সর্বমোট খরচ', 'Total Expenses')}</div>
          <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(summary.total, lang, currency)}</div>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'খরচের বিবরণ বা নোট খুঁজুন...', 'Search expense title or note...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
        >
          <option value="all">{tx(lang, 'সব ক্যাটাগরি', 'All Categories')}</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Wallet className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো খরচ রেকর্ড নেই', 'No matching expenses found')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'খরচের বিবরণ', 'Title')}</th>
                  <th className="py-3 px-4">{tx(lang, 'ক্যাটাগরি', 'Category')}</th>
                  <th className="py-3 px-4">{tx(lang, 'তারিখ', 'Date')}</th>
                  <th className="py-3 px-4">{tx(lang, 'মাধ্যম', 'Method')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'পরিমাণ', 'Amount')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'কাজ', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{exp.title}</div>
                      {exp.notes && <div className="text-[11.5px] text-slate-500">{exp.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{exp.category}</td>
                    <td className="py-3 px-4 tabular-nums text-slate-500">{exp.date}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{PAYMENT_LABELS[exp.paymentMethod]?.[lang]}</td>
                    <td className="py-3 px-4 text-right font-bold text-rose-600 tabular-nums">{formatCurrency(exp.amount, lang, currency)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={async () => {
                          await deleteExpense(exp);
                          notify(tx(lang, 'খরচ মুছে ফেলা হয়েছে।', 'Expense deleted.'));
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex justify-between">
              <h2 className="font-bold text-[16px]">{tx(lang, 'নতুন খরচ যোগ করুন', 'Add Expense')}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input required placeholder={tx(lang, 'খরচের বিবরণ *', 'Expense title *')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {EXPENSE_CATEGORIES.map((ec) => (
                <option key={ec.bn} value={lang === 'bn' ? ec.bn : ec.en}>{lang === 'bn' ? ec.bn : ec.en}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input required type="number" min="1" placeholder={tx(lang, 'টাকার পরিমাণ *', 'Amount *')} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            </div>
            <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as ExpensePaymentMethod })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
            <input placeholder={tx(lang, 'নোট', 'Notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-xs font-semibold">{tx(lang, 'সংরক্ষণ করুন', 'Save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
