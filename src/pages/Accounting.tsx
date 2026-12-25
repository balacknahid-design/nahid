import React, { useMemo, useState } from 'react';
import { Calculator, TrendingUp, TrendingDown, Plus, X, Search, Download, Printer, Wallet } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { CashTxType, ExpensePaymentMethod } from '../types';
import { PAYMENT_LABELS, tx } from '../data/i18n';
import { formatCurrency, formatDateTime } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

export const Accounting: React.FC = () => {
  const { lang, products, invoices, expenses, customers, suppliers, transactions, addCashTransaction, notify, settings } = useShop();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CashTxType>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | ExpensePaymentMethod>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const currency = settings.currency || '৳';
  const [form, setForm] = useState({
    type: 'income' as CashTxType,
    partyName: '',
    amount: '',
    paymentMethod: 'cash' as ExpensePaymentMethod,
    reference: '',
    notes: '',
  });

  const ledger = useMemo(() => {
    const validInvoices = invoices.filter((i) => i.status !== 'cancelled');
    const totalSales = validInvoices.reduce((s, i) => s + i.total, 0);
    const totalCogs = validInvoices.reduce(
      (s, i) => s + i.items.reduce((isum, it) => isum + (it.purchasePrice || 0) * it.qty, 0),
      0
    );
    const grossProfit = totalSales - totalCogs;
    const totalExpense = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossProfit - totalExpense;
    const profitMarginPct = totalSales > 0 ? Math.round((netProfit / totalSales) * 1000) / 10 : 0;
    const stockCost = products.reduce((s, p) => s + p.purchasePrice * p.stock, 0);
    const receivable = customers.reduce((s, c) => s + Math.max(0, c.totalDue), 0);
    const payable = suppliers.reduce((s, sup) => s + Math.max(0, sup.balanceDue), 0);
    const cashIn = transactions
      .filter((t) => t.type === 'income' || t.type === 'due_collection')
      .reduce((s, t) => s + t.amount, 0);
    const cashOut = transactions
      .filter((t) => t.type === 'expense' || t.type === 'supplier_payment')
      .reduce((s, t) => s + t.amount, 0);
    const cashBalance = cashIn - cashOut;
    const netWorth = cashBalance + stockCost + receivable - payable;

    const methodBalances: Record<ExpensePaymentMethod, number> = {
      cash: 0,
      bkash: 0,
      nagad: 0,
      bank: 0,
      card: 0,
    };
    for (const t of transactions) {
      const sign = t.type === 'income' || t.type === 'due_collection' ? 1 : -1;
      if (t.paymentMethod in methodBalances) {
        methodBalances[t.paymentMethod] += sign * t.amount;
      }
    }

    return {
      totalSales,
      grossProfit,
      totalExpense,
      netProfit,
      profitMarginPct,
      receivable,
      payable,
      cashBalance,
      netWorth,
      methodBalances,
    };
  }, [products, invoices, expenses, customers, suppliers, transactions]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (methodFilter !== 'all' && t.paymentMethod !== methodFilter) return false;
      if (!q) return true;
      return (
        t.partyName.toLowerCase().includes(q) ||
        (t.reference || '').toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, search, typeFilter, methodFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.partyName.trim() || Number(form.amount) <= 0) return;
    await addCashTransaction({
      type: form.type,
      partyName: form.partyName,
      amount: Number(form.amount),
      paymentMethod: form.paymentMethod,
      reference: form.reference,
      notes: form.notes,
    });
    notify(tx(lang, 'লেনদেন যুক্ত হয়েছে।', 'Transaction added.'));
    setModalOpen(false);
    setForm({ type: 'income', partyName: '', amount: '', paymentMethod: 'cash', reference: '', notes: '' });
  };

  const handleExport = () => {
    exportToCsv(
      `cashbook-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Type', 'Party', 'Method', 'Amount', 'Reference', 'Notes'],
      filteredTx.map((t) => [t.type, t.partyName, t.paymentMethod, t.amount, t.reference, t.notes])
    );
    notify(tx(lang, 'ক্যাশবুক CSV ডাউনলোড হয়েছে!', 'Cashbook exported to CSV!'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'হিসাব ও অর্থায়ন', 'Accounting & Finance')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'লাভ-ক্ষতি, মাধ্যমভিত্তিক ব্যালেন্স, ক্যাশবুক ও ব্যবসার নিট মূলধন।', 'Complete P&L, wallet balances, cashbook, and net business worth.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button onClick={handleExport} disabled={filteredTx.length === 0} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold disabled:opacity-50">
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            CSV
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold">
            <Printer className="w-4 h-4 text-slate-500" />
            {tx(lang, 'প্রিন্ট', 'Print')}
          </button>
          <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[13px] font-semibold">
            <Plus className="w-4 h-4" />
            {tx(lang, 'ক্যাশ এন্ট্রি', 'Add Cash Entry')}
          </button>
        </div>
      </div>

      {/* Main KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট বিক্রয়', 'Total Sales')}</div>
          <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-1">{formatCurrency(ledger.totalSales, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট লাভ (Gross)', 'Gross Profit')}</div>
          <div className="text-[22px] font-bold text-emerald-600 tabular-nums mt-1">{formatCurrency(ledger.grossProfit, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট খরচ', 'Expenses')}</div>
          <div className="text-[22px] font-bold text-rose-600 tabular-nums mt-1">{formatCurrency(ledger.totalExpense, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'নিট লাভ (Net Margin)', 'Net Profit')}</div>
          <div className={`text-[22px] font-bold tabular-nums mt-1 ${ledger.netProfit >= 0 ? 'text-[#2563eb]' : 'text-rose-600'}`}>
            {formatCurrency(ledger.netProfit, lang, currency)}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">{tx(lang, 'মার্জিন', 'Margin')}: {ledger.profitMarginPct}%</div>
        </div>
      </div>

      {/* Position Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'ক্যাশ ব্যালেন্স', 'Cashbook Balance')}</div>
            <div className="text-[19px] font-bold tabular-nums mt-0.5">{formatCurrency(ledger.cashBalance, lang, currency)}</div>
          </div>
          <Calculator className="w-5 h-5 text-[#2563eb]" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'ক্রেতাদের কাছে পাওনা', 'Receivables')}</div>
            <div className="text-[19px] font-bold text-emerald-600 tabular-nums mt-0.5">{formatCurrency(ledger.receivable, lang, currency)}</div>
          </div>
          <TrendingUp className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'সরবরাহকারীর দেনা', 'Payables')}</div>
            <div className="text-[19px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(ledger.payable, lang, currency)}</div>
          </div>
          <TrendingDown className="w-5 h-5 text-rose-600" />
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'নিট ব্যবসার মূলধন', 'Business Net Worth')}</div>
            <div className="text-[19px] font-bold text-[var(--brand-primary)] tabular-nums mt-0.5">{formatCurrency(ledger.netWorth, lang, currency)}</div>
          </div>
          <Wallet className="w-5 h-5 text-[var(--brand-primary)]" />
        </div>
      </div>

      {/* Payment Method Wallet Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
          <div key={m} className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-3">
            <div className="text-[11px] font-semibold text-slate-500">{PAYMENT_LABELS[m][lang]}</div>
            <div className={`text-[15.5px] font-bold tabular-nums mt-0.5 ${ledger.methodBalances[m] >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'}`}>
              {formatCurrency(ledger.methodBalances[m], lang, currency)}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap gap-2.5 no-print">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'পক্ষ, রেফারেন্স বা নোট খুঁজুন...', 'Search party, reference or note...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | CashTxType)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
          <option value="all">{tx(lang, 'সব ধরন', 'All Types')}</option>
          <option value="income">{tx(lang, 'আয়', 'Income')}</option>
          <option value="due_collection">{tx(lang, 'বাকি আদায়', 'Due Collection')}</option>
          <option value="supplier_payment">{tx(lang, 'সাপ্লায়ার পেমেন্ট', 'Supplier Pay')}</option>
          <option value="expense">{tx(lang, 'খরচ', 'Expense')}</option>
        </select>
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value as 'all' | ExpensePaymentMethod)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
          <option value="all">{tx(lang, 'সব মাধ্যম', 'All Methods')}</option>
          {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
            <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 font-bold text-[15px]">
          {tx(lang, 'সাম্প্রতিক লেনদেন (ক্যাশবুক)', 'Cashbook Transactions')} ({filteredTx.length})
        </div>
        {filteredTx.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">{tx(lang, 'কোনো লেনদেন পাওয়া যায়নি', 'No matching transactions')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'ধরন', 'Type')}</th>
                  <th className="py-3 px-4">{tx(lang, 'পক্ষ / বিবরণ', 'Party / Title')}</th>
                  <th className="py-3 px-4">{tx(lang, 'মাধ্যম', 'Method')}</th>
                  <th className="py-3 px-4">{tx(lang, 'তারিখ', 'Date')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'পরিমাণ', 'Amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filteredTx.map((t) => {
                  const isIn = t.type === 'income' || t.type === 'due_collection';
                  return (
                    <tr key={t.id}>
                      <td className="py-3 px-4">
                        <span className={`text-[11.5px] font-semibold px-2 py-0.5 rounded-md ${isIn ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'}`}>
                          {t.type === 'income' ? tx(lang, 'আয়', 'Income') : t.type === 'due_collection' ? tx(lang, 'বাকি আদায়', 'Due Collection') : t.type === 'supplier_payment' ? tx(lang, 'সাপ্লায়ার পেমেন্ট', 'Supplier Pay') : tx(lang, 'খরচ', 'Expense')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold">{t.partyName}</div>
                        {(t.reference || t.notes) && (
                          <div className="text-[11px] text-slate-400">{[t.reference, t.notes].filter(Boolean).join(' · ')}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{PAYMENT_LABELS[t.paymentMethod]?.[lang]}</td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">{formatDateTime(t.createdAt, lang)}</td>
                      <td className={`py-3 px-4 text-right font-bold tabular-nums ${isIn ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isIn ? '+' : '-'}{formatCurrency(t.amount, lang, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex justify-between">
              <h2 className="font-bold text-[15px]">{tx(lang, 'নতুন ক্যাশ এন্ট্রি', 'New Cash Entry')}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CashTxType })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              <option value="income">{tx(lang, 'আয় (Cash In)', 'Income (Cash In)')}</option>
              <option value="expense">{tx(lang, 'ব্যয় (Cash Out)', 'Expense (Cash Out)')}</option>
            </select>
            <input required placeholder={tx(lang, 'বিবরণ / ব্যক্তির নাম *', 'Party / Title *')} value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <input required type="number" min="1" placeholder={tx(lang, 'পরিমাণ (৳) *', 'Amount (৳) *')} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
            <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as ExpensePaymentMethod })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
            <input placeholder={tx(lang, 'রেফারেন্স নম্বর (ঐচ্ছিক)', 'Reference (optional)')} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#2563eb] text-white text-xs font-semibold">{tx(lang, 'সংরক্ষণ করুন', 'Save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
