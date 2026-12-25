import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  Banknote,
  Save,
  History,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ClosingRecord } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency, safeId, todayIsoDate } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

const NOTES = [1000, 500, 200, 100, 50, 20, 10, 5, 2];

function loadClosings(key: string): ClosingRecord[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ClosingRecord[]) : [];
  } catch {
    return [];
  }
}

export const DayClosing: React.FC = () => {
  const { user, lang, settings, invoices, expenses, transactions, logCustomAction, notify } = useShop();
  const currency = settings.currency || '৳';
  const uid = user?.uid || 'local';
  const storageKey = `an_electric_closings_${uid}`;

  const [selectedDate, setSelectedDate] = useState(todayIsoDate());
  const [openingCash, setOpeningCash] = useState('0');
  const [noteCounts, setNoteCounts] = useState<Record<number, string>>({});
  const [manualActual, setManualActual] = useState('');
  const [closingNote, setClosingNote] = useState('');
  const [history, setHistory] = useState<ClosingRecord[]>(() => loadClosings(storageKey));

  useEffect(() => {
    setHistory(loadClosings(storageKey));
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  }, [storageKey, history]);

  // Aggregate live Firestore records for selectedDate
  const summary = useMemo(() => {
    const matchTs = (ms?: number) => (ms ? new Date(ms).toISOString().slice(0, 10) === selectedDate : false);

    const dayInvoices = invoices.filter(
      (i) => i.status !== 'cancelled' && matchTs(i.createdAt?.toMillis?.())
    );
    const salesTotal = dayInvoices.reduce((s, i) => s + i.total, 0);
    const dueTotal = dayInvoices.reduce((s, i) => s + i.dueAmount, 0);
    const digitalTotal = dayInvoices
      .filter((i) => i.paymentMethod !== 'cash' && i.paymentMethod !== 'due')
      .reduce((s, i) => s + i.paidAmount, 0);

    const dayTx = transactions.filter((t) => matchTs(t.createdAt?.toMillis?.()));
    const cashIn = dayTx
      .filter((t) => t.paymentMethod === 'cash' && (t.type === 'income' || t.type === 'due_collection'))
      .reduce((s, t) => s + t.amount, 0);
    const cashOut = dayTx
      .filter((t) => t.paymentMethod === 'cash' && (t.type === 'expense' || t.type === 'supplier_payment'))
      .reduce((s, t) => s + t.amount, 0);
    const returnsTotal = dayTx
      .filter((t) => (t.reference || '').startsWith('RET-'))
      .reduce((s, t) => s + t.amount, 0);

    const dayExpenses = expenses.filter((e) => e.date === selectedDate);
    const expensesTotal = dayExpenses.reduce((s, e) => s + e.amount, 0);

    const opening = Math.max(0, Number(openingCash) || 0);
    const expectedCash = opening + cashIn - cashOut;

    return {
      salesCount: dayInvoices.length,
      salesTotal,
      dueTotal,
      digitalTotal,
      cashIn,
      cashOut,
      returnsTotal,
      expensesTotal,
      opening,
      expectedCash,
    };
  }, [selectedDate, invoices, transactions, expenses, openingCash]);

  const noteTotal = useMemo(
    () => NOTES.reduce((s, n) => s + n * Math.max(0, Number(noteCounts[n]) || 0), 0),
    [noteCounts]
  );

  const actualCash = manualActual.trim() !== '' ? Math.max(0, Number(manualActual) || 0) : noteTotal;
  const variance = actualCash - summary.expectedCash;

  const handleSaveClosing = async () => {
    const rec: ClosingRecord = {
      id: safeId('cls'),
      date: selectedDate,
      openingCash: summary.opening,
      cashIn: summary.cashIn,
      cashOut: summary.cashOut,
      expectedCash: summary.expectedCash,
      actualCash,
      variance,
      salesTotal: summary.salesTotal,
      salesCount: summary.salesCount,
      digitalTotal: summary.digitalTotal,
      dueTotal: summary.dueTotal,
      expensesTotal: summary.expensesTotal,
      returnsTotal: summary.returnsTotal,
      note: closingNote.trim(),
      closedAtIso: new Date().toISOString(),
    };
    setHistory((prev) => [rec, ...prev.filter((x) => x.date !== selectedDate)]);
    // Persist permanently to Firestore Activity Log for cross-device audit!
    await logCustomAction(
      'দৈনিক ক্যাশ ক্লোজিং',
      'closing',
      selectedDate,
      `বিক্রয় ${currency}${summary.salesTotal} | প্রত্যাশিত ${currency}${summary.expectedCash} | গণনা ${currency}${actualCash} | পার্থক্য ${variance >= 0 ? '+' : ''}${currency}${variance}`
    );
    notify(tx(lang, `${selectedDate} তারিখের ক্যাশ ক্লোজিং সংরক্ষিত হয়েছে!`, `Day-end closing saved for ${selectedDate}!`));
  };

  const handleExportCsv = () => {
    exportToCsv(
      `day-closing-history-${todayIsoDate()}.csv`,
      ['Date', 'Sales', 'Orders', 'Opening Cash', 'Cash In', 'Cash Out', 'Expected Cash', 'Actual Cash', 'Variance', 'Note'],
      history.map((h) => [
        h.date,
        h.salesTotal,
        h.salesCount,
        h.openingCash,
        h.cashIn,
        h.cashOut,
        h.expectedCash,
        h.actualCash,
        h.variance,
        h.note,
      ])
    );
    notify(tx(lang, 'ক্যাশ ক্লোজিং ইতিহাস CSV ডাউনলোড হয়েছে।', 'Closing history exported to CSV.'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-600" />
            {tx(lang, 'দৈনিক ক্যাশ ক্লোজিং (Day-End Register)', 'Daily Cash Closing (Z-Report)')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'দিনশেষে ড্রয়ারের নগদ টাকা, বিকাশ/নগদ ও খরচের হিসাব মিলিয়ে Z-রিপোর্ট সংরক্ষণ ও প্রিন্ট করুন।',
              'Reconcile physical cash drawer with expected daily sales, collections, and expenses.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px]"
          />
          <button
            onClick={handleExportCsv}
            disabled={history.length === 0}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[13px] font-semibold"
          >
            <Printer className="w-4 h-4" />
            {tx(lang, 'Z-রিপোর্ট প্রিন্ট', 'Print Z-Report')}
          </button>
        </div>
      </div>

      {/* Printable Z-Report Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 print-card">
        {/* Left: Expected Summary */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="font-bold text-[16px] text-slate-900 dark:text-white">{settings.name}</h2>
              <p className="text-[12px] text-slate-500">{tx(lang, 'দৈনিক হিসাব সারসংক্ষেপ', 'Daily Expected Summary')} · {selectedDate}</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11.5px] font-bold tabular-nums">
              {summary.salesCount} {tx(lang, 'টি বিল', 'bills')}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11.5px] text-slate-500">{tx(lang, 'আজকের মোট বিক্রয়', 'Total Sales')}</div>
              <div className="text-[18px] font-bold tabular-nums mt-0.5">{formatCurrency(summary.salesTotal, lang, currency)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11.5px] text-slate-500">{tx(lang, 'ডিজিটাল (bKash/নগদ/ব্যাংক)', 'Digital Paid')}</div>
              <div className="text-[18px] font-bold text-[#2563eb] tabular-nums mt-0.5">{formatCurrency(summary.digitalTotal, lang, currency)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11.5px] text-slate-500">{tx(lang, 'নতুন বাকি বিক্রয়', 'Credit / Due Sales')}</div>
              <div className="text-[18px] font-bold text-amber-600 tabular-nums mt-0.5">{formatCurrency(summary.dueTotal, lang, currency)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11.5px] text-slate-500">{tx(lang, 'মোট খরচ ও রিটার্ন', 'Expenses & Returns')}</div>
              <div className="text-[18px] font-bold text-rose-600 tabular-nums mt-0.5">
                {formatCurrency(summary.expensesTotal + summary.returnsTotal, lang, currency)}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[13px] tabular-nums">
            <div className="flex items-center justify-between gap-3">
              <label className="text-slate-600 dark:text-slate-300">{tx(lang, 'শুরুর ক্যাশ (Opening Cash)', 'Opening Cash')}</label>
              <input
                type="number"
                min="0"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="w-36 h-9 px-3 text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              />
            </div>
            <div className="flex justify-between text-emerald-600 font-medium">
              <span>+ {tx(lang, 'নগদ আয় ও বাকি আদায়', 'Cash In (Sales + Dues)')}</span>
              <span>{formatCurrency(summary.cashIn, lang, currency)}</span>
            </div>
            <div className="flex justify-between text-rose-600 font-medium">
              <span>- {tx(lang, 'নগদ খরচ, রিটার্ন ও পেমেন্ট', 'Cash Out (Exp + Returns)')}</span>
              <span>{formatCurrency(summary.cashOut, lang, currency)}</span>
            </div>
            <div className="flex justify-between text-[16px] font-extrabold pt-2 border-t border-dashed border-slate-300 dark:border-slate-700">
              <span>{tx(lang, 'ড্রয়ারে প্রত্যাশিত ক্যাশ', 'Expected Drawer Cash')}</span>
              <span className="text-[#2563eb]">{formatCurrency(summary.expectedCash, lang, currency)}</span>
            </div>
          </div>

          {/* Live Reconciliation Banner */}
          <div
            className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
              variance === 0
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                : variance > 0
                  ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/50 text-[#2563eb]'
                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2 text-[13px] font-bold">
              {variance === 0 ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
              <span>
                {variance === 0
                  ? tx(lang, 'হিসাব পুরোপুরি মিলে গেছে!', 'Perfectly Matched!')
                  : variance > 0
                    ? tx(lang, 'অতিরিক্ত ক্যাশ (Over)', 'Cash Over')
                    : tx(lang, 'ক্যাশ ঘাটতি (Short)', 'Cash Short')}
              </span>
            </div>
            <div className="text-[19px] font-extrabold tabular-nums">
              {variance > 0 ? '+' : ''}
              {formatCurrency(variance, lang, currency)}
            </div>
          </div>
        </div>

        {/* Right: BDT Cash Denomination Counter */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[15.5px] flex items-center gap-2">
              <Banknote className="w-5 h-5 text-[#ff6600]" />
              {tx(lang, 'টাকার নোট কাউন্টার (BDT)', 'Cash Note Counter (BDT)')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setNoteCounts({});
                setManualActual('');
              }}
              className="text-[12px] text-slate-400 hover:text-rose-600 no-print"
            >
              {tx(lang, 'রিসেট', 'Reset')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {NOTES.map((n) => {
              const qty = Math.max(0, Number(noteCounts[n]) || 0);
              return (
                <div key={n} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60">
                  <span className="font-bold text-[13px] text-slate-700 dark:text-slate-200 w-14 tabular-nums">৳{n}</span>
                  <span className="text-slate-400 text-xs">×</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={noteCounts[n] || ''}
                    onChange={(e) => setNoteCounts((prev) => ({ ...prev, [n]: e.target.value }))}
                    className="w-16 h-8 px-2 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums text-[12.5px]"
                  />
                  <span className="flex-1 text-right text-[12px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    ={n * qty}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-slate-500">{tx(lang, 'নোট গণনার মোট:', 'Counted from Notes:')}</span>
              <span className="font-bold text-[16px] tabular-nums text-emerald-600">{formatCurrency(noteTotal, lang, currency)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label className="text-[12.5px] font-medium text-slate-600 dark:text-slate-300">
                {tx(lang, 'অথবা সরাসরি হাতে থাকা ক্যাশ লিখুন:', 'Or override Actual Cash:')}
              </label>
              <input
                type="number"
                min="0"
                placeholder={String(noteTotal)}
                value={manualActual}
                onChange={(e) => setManualActual(e.target.value)}
                className="w-36 h-9 px-3 text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold tabular-nums text-[13px]"
              />
            </div>
            <input
              placeholder={tx(lang, 'মন্তব্য / ক্লোজিং নোট (ঐচ্ছিক)', 'Closing note (optional)')}
              value={closingNote}
              onChange={(e) => setClosingNote(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
            />
            <button
              onClick={handleSaveClosing}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13.5px] font-bold flex items-center justify-center gap-2 no-print"
            >
              <Save className="w-4 h-4" />
              {tx(lang, 'আজকের ক্যাশ ক্লোজিং সংরক্ষণ করুন', 'Save Day-End Closing')}
            </button>
          </div>
        </div>
      </div>

      {/* Closing History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs no-print">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 font-bold text-[15px] flex items-center gap-2">
          <History className="w-4 h-4 text-[#2563eb]" />
          {tx(lang, 'ক্যাশ ক্লোজিং ইতিহাস', 'Closing History')} ({history.length})
        </div>
        {history.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            {tx(lang, 'এখনও কোনো দৈনিক ক্লোজিং সংরক্ষণ করা হয়নি', 'No saved day-end closings yet')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'তারিখ', 'Date')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট বিক্রয়', 'Sales')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'প্রত্যাশিত ক্যাশ', 'Expected')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'হাতে গণনা', 'Actual')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'পার্থক্য', 'Variance')}</th>
                  <th className="py-3 px-4">{tx(lang, 'নোট', 'Note')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 px-4 font-semibold">{h.date}</td>
                    <td className="py-3 px-4 text-right">{formatCurrency(h.salesTotal, lang, currency)}</td>
                    <td className="py-3 px-4 text-right">{formatCurrency(h.expectedCash, lang, currency)}</td>
                    <td className="py-3 px-4 text-right font-bold">{formatCurrency(h.actualCash, lang, currency)}</td>
                    <td className={`py-3 px-4 text-right font-bold ${h.variance === 0 ? 'text-emerald-600' : h.variance > 0 ? 'text-[#2563eb]' : 'text-rose-600'}`}>
                      {h.variance > 0 ? '+' : ''}{formatCurrency(h.variance, lang, currency)}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[12px]">{h.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
