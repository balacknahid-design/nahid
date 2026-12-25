import React, { useMemo, useState } from 'react';
import {
  ReceiptText,
  Search,
  Printer,
  Banknote,
  Ban,
  X,
  Download,
  Copy,
  MessageCircle,
  Phone,
  RotateCcw,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ExpensePaymentMethod, Invoice, PaymentMethod } from '../types';
import { tx, PAYMENT_LABELS, STATUS_LABELS } from '../data/i18n';
import { formatCurrency, formatDateTime } from '../utils/format';
import { copyTextSafely, exportToCsv, formatPhoneForWhatsApp } from '../utils/exportCsv';
import { PaginationBar } from '../components/PaginationBar';

export const Invoices: React.FC = () => {
  const { lang, invoices, settings, updateInvoicePayment, cancelInvoice, recordSalesReturn, notify } = useShop();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [viewing, setViewing] = useState<Invoice | null>(null);
  const [receiptMode, setReceiptMode] = useState<'thermal' | 'a4'>('thermal');
  const [paying, setPaying] = useState<Invoice | null>(null);
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [returning, setReturning] = useState<Invoice | null>(null);
  const [returnQtyMap, setReturnQtyMap] = useState<Record<number, number>>({});
  const [returnMode, setReturnMode] = useState<'refund' | 'due_adjust'>('refund');
  const [returnMethod, setReturnMethod] = useState<ExpensePaymentMethod>('cash');
  const [returnRestock, setReturnRestock] = useState(true);
  const [returnReason, setReturnReason] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);
  const currency = settings.currency || '৳';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const todayKey = new Date().toISOString().slice(0, 10);

    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (methodFilter !== 'all' && inv.paymentMethod !== methodFilter) return false;
      if (dateRange !== 'all') {
        const ms = inv.createdAt?.toMillis?.() ?? 0;
        if (!ms) return false;
        if (dateRange === 'today' && new Date(ms).toISOString().slice(0, 10) !== todayKey) return false;
        if (dateRange === '7d' && now - ms > 7 * 86400000) return false;
        if (dateRange === '30d' && now - ms > 30 * 86400000) return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerPhone || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter, methodFilter, dateRange]);

  const summary = useMemo(() => {
    const valid = filtered.filter((i) => i.status !== 'cancelled');
    return {
      count: filtered.length,
      total: valid.reduce((s, i) => s + i.total, 0),
      paid: valid.reduce((s, i) => s + i.paidAmount, 0),
      due: valid.reduce((s, i) => s + i.dueAmount, 0),
      cancelled: filtered.filter((i) => i.status === 'cancelled').length,
    };
  }, [filtered]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paying) return;
    const amt = Number(payAmt) || 0;
    if (amt <= 0) return;
    await updateInvoicePayment(paying, amt, payMethod);
    notify(tx(lang, 'পেমেন্ট আপডেট হয়েছে।', 'Payment recorded.'));
    setPaying(null);
    setPayAmt('');
  };

  const openReturnModal = (inv: Invoice) => {
    setReturning(inv);
    setReturnQtyMap({});
    setReturnMode(inv.dueAmount > 0 ? 'due_adjust' : 'refund');
    setReturnMethod('cash');
    setReturnRestock(true);
    setReturnReason('');
  };

  const returnSelectedItems = returning
    ? returning.items
        .map((it, idx) => {
          const qty = Math.max(0, Math.min(it.qty, Number(returnQtyMap[idx]) || 0));
          return { productId: it.productId, name: it.name, qty, refundAmount: qty * it.unitPrice };
        })
        .filter((x) => x.qty > 0)
    : [];
  const returnRefundTotal = returnSelectedItems.reduce((s, x) => s + x.refundAmount, 0);

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returning || returnSelectedItems.length === 0 || returnRefundTotal <= 0) return;
    setReturnBusy(true);
    try {
      await recordSalesReturn({
        invoice: returning,
        items: returnSelectedItems,
        refundTotal: returnRefundTotal,
        settleMode: returnMode,
        refundMethod: returnMethod,
        restock: returnRestock,
        reason: returnReason.trim(),
      });
      notify(tx(lang, 'পণ্য রিটার্ন ও স্টক সমন্বয় সম্পন্ন!', 'Sales return recorded and synced!'));
      setReturning(null);
    } catch {
      notify(tx(lang, 'রিটার্ন সংরক্ষণে সমস্যা হয়েছে।', 'Failed to record return.'), 'error');
    } finally {
      setReturnBusy(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      `invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Invoice No', 'Customer', 'Phone', 'Payment Method', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Due', 'Status'],
      filtered.map((i) => [
        i.invoiceNo,
        i.customerName,
        i.customerPhone,
        i.paymentMethod,
        i.subtotal,
        i.discount,
        i.tax,
        i.total,
        i.paidAmount,
        i.dueAmount,
        i.status,
      ])
    );
    notify(tx(lang, 'ইনভয়েস CSV এক্সপোর্ট হয়েছে!', 'Invoices exported to CSV!'));
  };

  const buildShareText = (inv: Invoice) =>
    [
      settings.name,
      `${tx(lang, 'ইনভয়েস', 'Invoice')}: ${inv.invoiceNo}`,
      `${tx(lang, 'ক্রেতা', 'Customer')}: ${inv.customerName}`,
      ...inv.items.map((i) => `• ${i.name} × ${i.qty} = ${currency}${i.total}`),
      `${tx(lang, 'মোট', 'Total')}: ${currency}${inv.total} | ${tx(lang, 'জমা', 'Paid')}: ${currency}${inv.paidAmount} | ${tx(lang, 'বাকি', 'Due')}: ${currency}${inv.dueAmount}`,
    ].join('\n');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'বিক্রয় ইনভয়েস', 'Sales Invoices')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} / {invoices.length} {tx(lang, 'টি ইনভয়েস', 'invoices')}
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-semibold disabled:opacity-50"
        >
          <Download className="w-4 h-4 text-[var(--brand-primary)]" />
          {tx(lang, 'CSV এক্সপোর্ট', 'Export CSV')}
        </button>
      </div>

      {/* Live Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট বিক্রয়', 'Filtered Total')}</div>
          <div className="text-[20px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{formatCurrency(summary.total, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট আদায়', 'Total Paid')}</div>
          <div className="text-[20px] font-bold text-emerald-600 tabular-nums mt-0.5">{formatCurrency(summary.paid, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট বাকি', 'Total Due')}</div>
          <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(summary.due, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'বাতিল ইনভয়েস', 'Cancelled')}</div>
          <div className="text-[20px] font-bold text-slate-500 tabular-nums mt-0.5">{summary.cancelled}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap gap-2.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={tx(lang, 'ইনভয়েস নম্বর, ক্রেতার নাম বা ফোন...', 'Search invoice no, customer or phone...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <select
          value={dateRange}
          onChange={(e) => {
            setDateRange(e.target.value as typeof dateRange);
            setPage(1);
          }}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
        >
          <option value="all">{tx(lang, 'সব তারিখ', 'All Dates')}</option>
          <option value="today">{tx(lang, 'আজকে', 'Today')}</option>
          <option value="7d">{tx(lang, 'গত ৭ দিন', 'Last 7 Days')}</option>
          <option value="30d">{tx(lang, 'গত ৩০ দিন', 'Last 30 Days')}</option>
        </select>
        <select
          value={methodFilter}
          onChange={(e) => {
            setMethodFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
        >
          <option value="all">{tx(lang, 'সব মাধ্যম', 'All Methods')}</option>
          {(['cash', 'bkash', 'nagad', 'bank', 'card', 'due'] as const).map((m) => (
            <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
        >
          <option value="all">{tx(lang, 'সব অবস্থা', 'All Status')}</option>
          <option value="paid">{tx(lang, 'পরিশোধিত', 'Paid')}</option>
          <option value="partial">{tx(lang, 'আংশিক', 'Partial')}</option>
          <option value="due">{tx(lang, 'বাকি', 'Due')}</option>
          <option value="cancelled">{tx(lang, 'বাতিল', 'Cancelled')}</option>
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <ReceiptText className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো ইনভয়েস পাওয়া যায়নি', 'No invoices found')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'ইনভয়েস', 'Invoice')}</th>
                  <th className="py-3 px-4">{tx(lang, 'ক্রেতা', 'Customer')}</th>
                  <th className="py-3 px-4">{tx(lang, 'তারিখ', 'Date')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট', 'Total')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'জমা', 'Paid')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'বাকি', 'Due')}</th>
                  <th className="py-3 px-4">{tx(lang, 'অবস্থা', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'কাজ', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {paginated.map((inv) => {
                  const st = STATUS_LABELS[inv.status] || STATUS_LABELS.paid;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-semibold text-[#2563eb]">{inv.invoiceNo}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{inv.customerName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <span>{PAYMENT_LABELS[inv.paymentMethod]?.[lang]}</span>
                          {inv.customerPhone && (
                            <a href={`tel:${inv.customerPhone}`} className="inline-flex items-center gap-0.5 text-[#2563eb] hover:underline">
                              <Phone className="w-2.5 h-2.5" />
                              {inv.customerPhone}
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">{formatDateTime(inv.createdAt, lang)}</td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums">{formatCurrency(inv.total, lang, currency)}</td>
                      <td className="py-3 px-4 text-right text-emerald-600 tabular-nums">{formatCurrency(inv.paidAmount, lang, currency)}</td>
                      <td className="py-3 px-4 text-right text-rose-600 font-semibold tabular-nums">{formatCurrency(inv.dueAmount, lang, currency)}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`inline-block text-[11.5px] font-semibold px-2 py-0.5 rounded-md ${st.cls}`}>
                            {st[lang]}
                          </span>
                          {(inv.notes || '').includes('[RETURN') && (
                            <span className="inline-block text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                              {tx(lang, 'রিটার্ন', 'Returned')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button onClick={() => setViewing(inv)} className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-blue-950/40 mr-0.5" title="Print">
                          <Printer className="w-4 h-4" />
                        </button>
                        {inv.dueAmount > 0 && inv.status !== 'cancelled' && (
                          <button
                            onClick={() => {
                              setPaying(inv);
                              setPayAmt(String(inv.dueAmount));
                            }}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 mr-0.5"
                            title="Collect Due"
                          >
                            <Banknote className="w-4 h-4" />
                          </button>
                        )}
                        {inv.status !== 'cancelled' && (
                          <button
                            onClick={() => openReturnModal(inv)}
                            className="p-1.5 rounded-lg text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 mr-0.5"
                            title={tx(lang, 'পণ্য রিটার্ন / এক্সচেঞ্জ', 'Sales Return / Exchange')}
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                        {inv.status !== 'cancelled' && (
                          <button
                            onClick={async () => {
                              await cancelInvoice(inv);
                              notify(tx(lang, 'ইনভয়েস বাতিল হয়েছে।', 'Invoice cancelled.'));
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Cancel"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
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
            />
          </div>
        )}
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className={`w-full bg-white text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 print-card ${receiptMode === 'thermal' ? 'max-w-[340px]' : 'max-w-lg'}`}>
            <div className="flex items-center justify-between gap-2 no-print">
              <strong className="font-mono text-sm">{viewing.invoiceNo}</strong>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button onClick={() => setReceiptMode('thermal')} className={`px-2 py-0.5 rounded-md ${receiptMode === 'thermal' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-500'}`}>80mm</button>
                  <button onClick={() => setReceiptMode('a4')} className={`px-2 py-0.5 rounded-md ${receiptMode === 'a4' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-500'}`}>A4</button>
                </div>
                <button onClick={() => setViewing(null)}><X className="w-5 h-5 text-slate-400" /></button>
              </div>
            </div>
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <h3 className="text-lg font-bold">{settings.name}</h3>
              <p className="text-xs text-slate-500">{settings.address} · {settings.phone}</p>
            </div>
            <div className="text-xs space-y-0.5">
              <div>{tx(lang, 'ক্রেতা', 'Customer')}: <strong>{viewing.customerName}</strong></div>
              <div>{tx(lang, 'তারিখ', 'Date')}: {formatDateTime(viewing.createdAt, lang)}</div>
            </div>
            <table className="w-full text-xs border-y border-dashed border-slate-300">
              <tbody>
                {viewing.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5">{item.name} × {item.qty}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatCurrency(item.total, lang, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-xs space-y-1 tabular-nums">
              <div className="flex justify-between font-bold text-sm"><span>{tx(lang, 'মোট', 'Total')}</span><span>{formatCurrency(viewing.total, lang, currency)}</span></div>
              <div className="flex justify-between"><span>{tx(lang, 'জমা', 'Paid')}</span><span>{formatCurrency(viewing.paidAmount, lang, currency)}</span></div>
              <div className="flex justify-between text-rose-600 font-semibold"><span>{tx(lang, 'বাকি', 'Due')}</span><span>{formatCurrency(viewing.dueAmount, lang, currency)}</span></div>
            </div>
            <div className="grid grid-cols-2 gap-2 no-print">
              <button onClick={() => window.print()} className="h-10 rounded-xl bg-[#2563eb] text-white text-xs font-semibold flex items-center justify-center gap-1.5">
                <Printer className="w-4 h-4" />
                {tx(lang, 'প্রিন্ট', 'Print')}
              </button>
              <button
                onClick={async () => {
                  const ok = await copyTextSafely(buildShareText(viewing));
                  if (ok) notify(tx(lang, 'ইনভয়েস কপি হয়েছে!', 'Invoice copied!'));
                }}
                className="h-10 rounded-xl border border-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                {tx(lang, 'কপি', 'Copy')}
              </button>
              {viewing.customerPhone && (
                <a
                  href={`https://wa.me/${formatPhoneForWhatsApp(viewing.customerPhone)}?text=${encodeURIComponent(buildShareText(viewing))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="col-span-2 h-9 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  {tx(lang, 'WhatsApp-এ পাঠান', 'Send via WhatsApp')}
                </a>
              )}
              <button onClick={() => setViewing(null)} className="col-span-2 h-9 rounded-xl border border-slate-200 text-xs font-semibold">
                {tx(lang, 'বন্ধ', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {paying && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handlePay} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex justify-between">
              <h2 className="font-bold text-[15px]">{tx(lang, 'বাকি গ্রহণ', 'Collect Payment')}</h2>
              <button type="button" onClick={() => setPaying(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-500">{paying.invoiceNo} · {paying.customerName}</p>
            <input type="number" min="1" max={paying.dueAmount} required value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPaying(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">{tx(lang, 'নিশ্চিত করুন', 'Confirm')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Sales Return & Exchange Modal */}
      {returning && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <form onSubmit={handleReturnSubmit} className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-bold text-[16px] flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-purple-600" />
                  {tx(lang, 'পণ্য রিটার্ন ও এক্সচেঞ্জ', 'Sales Return & Exchange')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{returning.invoiceNo} · {returning.customerName}</p>
              </div>
              <button type="button" onClick={() => setReturning(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-[12.5px]">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 text-left">{tx(lang, 'পণ্য', 'Product')}</th>
                    <th className="py-2 px-2 text-center">{tx(lang, 'বিক্রয়', 'Sold')}</th>
                    <th className="py-2 px-2 w-24 text-center">{tx(lang, 'ফেরত সংখ্যা', 'Return Qty')}</th>
                    <th className="py-2 px-3 text-right">{tx(lang, 'মূল্য', 'Amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {returning.items.map((it, idx) => {
                    const rQty = Math.max(0, Math.min(it.qty, Number(returnQtyMap[idx]) || 0));
                    return (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium">{it.name}</td>
                        <td className="py-2 px-2 text-center tabular-nums text-slate-500">{it.qty}</td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="0"
                            max={it.qty}
                            value={returnQtyMap[idx] ?? 0}
                            onChange={(e) =>
                              setReturnQtyMap((prev) => ({
                                ...prev,
                                [idx]: Math.max(0, Math.min(it.qty, Number(e.target.value) || 0)),
                              }))
                            }
                            className="w-full h-8 px-2 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-3 text-right font-semibold tabular-nums">
                          {formatCurrency(rQty * it.unitPrice, lang, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">{tx(lang, 'সমন্বয়ের ধরন', 'Settlement Mode')}</label>
                <select value={returnMode} onChange={(e) => setReturnMode(e.target.value as 'refund' | 'due_adjust')} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <option value="refund">{tx(lang, 'নগদ / ডিজিটাল টাকা ফেরত', 'Refund Money')}</option>
                  <option value="due_adjust">{tx(lang, 'বাকি থেকে বাদ দিন', 'Deduct from Due')}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">{tx(lang, 'ফেরতের মাধ্যম', 'Refund Method')}</label>
                <select value={returnMethod} onChange={(e) => setReturnMethod(e.target.value as ExpensePaymentMethod)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                    <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-[12.5px] font-medium cursor-pointer">
              <input type="checkbox" checked={returnRestock} onChange={(e) => setReturnRestock(e.target.checked)} className="rounded accent-purple-600" />
              {tx(lang, 'ফেরত আসা পণ্য স্টকে আবার যোগ করুন (Restock)', 'Add returned items back into stock')}
            </label>

            <input
              placeholder={tx(lang, 'ফেরতের কারণ (যেমন: সাইজ মিলেনি / ত্রুটিপূর্ণ)', 'Reason for return (optional)')}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
            />

            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-900/50 flex items-center justify-between text-[13.5px]">
              <span className="font-medium text-purple-800 dark:text-purple-200">{tx(lang, 'মোট ফেরতযোগ্য মূল্য:', 'Total Refund Value:')}</span>
              <span className="font-extrabold text-purple-700 dark:text-purple-300 tabular-nums">{formatCurrency(returnRefundTotal, lang, currency)}</span>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReturning(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" disabled={returnBusy || returnRefundTotal <= 0} className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold">
                {returnBusy ? tx(lang, 'সংরক্ষণ হচ্ছে...', 'Processing...') : tx(lang, 'রিটার্ন নিশ্চিত করুন', 'Confirm Return')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
