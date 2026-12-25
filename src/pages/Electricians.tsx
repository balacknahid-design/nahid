import React, { useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  Plus,
  Search,
  Phone,
  MessageCircle,
  Banknote,
  Edit3,
  Trash2,
  X,
  Download,
  History,
  BadgePercent,
  Printer,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { CommissionEntry, Electrician, ExpensePaymentMethod } from '../types';
import { PAYMENT_LABELS, tx } from '../data/i18n';
import { formatCurrency, safeId, todayIsoDate } from '../utils/format';
import { exportToCsv, formatPhoneForWhatsApp } from '../utils/exportCsv';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const Electricians: React.FC = () => {
  const { user, lang, settings, invoices, addCashTransaction, logCustomAction, notify } = useShop();
  const currency = settings.currency || '৳';
  const uid = user?.uid || 'local';
  const storageKeyList = `an_electric_mistri_list_${uid}`;
  const storageKeyLog = `an_electric_mistri_log_${uid}`;

  const [electricians, setElectricians] = useState<Electrician[]>(() => loadStored(storageKeyList, []));
  const [entries, setEntries] = useState<CommissionEntry[]>(() => loadStored(storageKeyLog, []));
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'due'>('all');

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Electrician | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', area: '', defaultRatePct: '3', notes: '' });

  const [earnFor, setEarnFor] = useState<Electrician | null>(null);
  const [earnForm, setEarnForm] = useState({ invoiceNo: '', saleAmount: '', ratePct: '3', note: '' });

  const [payFor, setPayFor] = useState<Electrician | null>(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'cash' as ExpensePaymentMethod, note: '' });

  const [historyFor, setHistoryFor] = useState<Electrician | null>(null);

  useEffect(() => {
    setElectricians(loadStored(storageKeyList, []));
    setEntries(loadStored(storageKeyLog, []));
  }, [storageKeyList, storageKeyLog]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyList, JSON.stringify(electricians));
    } catch {
      // ignore storage quota errors
    }
  }, [storageKeyList, electricians]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKeyLog, JSON.stringify(entries));
    } catch {
      // ignore storage quota errors
    }
  }, [storageKeyLog, entries]);

  const stats = useMemo(() => {
    const totalSales = electricians.reduce((s, e) => s + e.totalSalesReferred, 0);
    const totalEarned = electricians.reduce((s, e) => s + e.totalCommissionEarned, 0);
    const totalPaid = electricians.reduce((s, e) => s + e.totalCommissionPaid, 0);
    const totalDue = Math.max(0, totalEarned - totalPaid);
    return { count: electricians.length, totalSales, totalEarned, totalPaid, totalDue };
  }, [electricians]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return electricians
      .filter((e) => {
        const due = Math.max(0, e.totalCommissionEarned - e.totalCommissionPaid);
        if (filterMode === 'due' && due <= 0) return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          (e.phone || '').toLowerCase().includes(q) ||
          (e.area || '').toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          b.totalCommissionEarned - b.totalCommissionPaid - (a.totalCommissionEarned - a.totalCommissionPaid)
      );
  }, [electricians, search, filterMode]);

  const activeInvoices = useMemo(
    () => invoices.filter((i) => i.status !== 'cancelled').slice(0, 80),
    [invoices]
  );

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', phone: '', area: '', defaultRatePct: '3', notes: '' });
    setFormOpen(true);
  };

  const openEdit = (el: Electrician) => {
    setEditing(el);
    setForm({
      name: el.name,
      phone: el.phone,
      area: el.area,
      defaultRatePct: String(el.defaultRatePct),
      notes: el.notes,
    });
    setFormOpen(true);
  };

  const handleSaveElectrician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const rate = Math.max(0, Math.min(50, Number(form.defaultRatePct) || 0));
    if (editing) {
      setElectricians((prev) =>
        prev.map((item) =>
          item.id === editing.id
            ? {
                ...item,
                name: form.name.trim(),
                phone: form.phone.trim(),
                area: form.area.trim(),
                defaultRatePct: rate,
                notes: form.notes.trim(),
              }
            : item
        )
      );
      notify(tx(lang, 'মিস্ত্রির তথ্য আপডেট হয়েছে।', 'Electrician updated.'));
    } else {
      const next: Electrician = {
        id: safeId('elc'),
        name: form.name.trim(),
        phone: form.phone.trim(),
        area: form.area.trim(),
        defaultRatePct: rate,
        totalSalesReferred: 0,
        totalCommissionEarned: 0,
        totalCommissionPaid: 0,
        notes: form.notes.trim(),
        createdAtIso: todayIsoDate(),
      };
      setElectricians((prev) => [next, ...prev]);
      await logCustomAction('নতুন মিস্ত্রি যুক্ত', 'system', next.name, `কমিশন হার: ${rate}%`);
      notify(tx(lang, 'নতুন ইলেকট্রিশিয়ান যুক্ত হয়েছে।', 'Electrician added.'));
    }
    setFormOpen(false);
  };

  const handleEarnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!earnFor) return;
    const saleAmount = Math.max(0, Number(earnForm.saleAmount) || 0);
    const ratePct = Math.max(0, Math.min(50, Number(earnForm.ratePct) || 0));
    const commAmount = Math.round((saleAmount * ratePct) / 100);
    if (saleAmount <= 0 || commAmount <= 0) return;

    const entry: CommissionEntry = {
      id: safeId('cm'),
      electricianId: earnFor.id,
      type: 'earn',
      invoiceNo: earnForm.invoiceNo.trim(),
      saleAmount,
      ratePct,
      amount: commAmount,
      note: earnForm.note.trim(),
      dateIso: todayIsoDate(),
    };
    setEntries((prev) => [entry, ...prev]);
    setElectricians((prev) =>
      prev.map((item) =>
        item.id === earnFor.id
          ? {
              ...item,
              totalSalesReferred: item.totalSalesReferred + saleAmount,
              totalCommissionEarned: item.totalCommissionEarned + commAmount,
            }
          : item
      )
    );
    await logCustomAction(
      'মিস্ত্রি কমিশন যোগ',
      'system',
      earnFor.name,
      `বিক্রয় ${currency}${saleAmount} × ${ratePct}% = ${currency}${commAmount}`
    );
    notify(tx(lang, `${currency}${commAmount} কমিশন যোগ হয়েছে!`, `Added ${currency}${commAmount} commission!`));
    setEarnFor(null);
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payFor) return;
    const amount = Math.max(0, Number(payForm.amount) || 0);
    if (amount <= 0) return;

    const entry: CommissionEntry = {
      id: safeId('cmp'),
      electricianId: payFor.id,
      type: 'payout',
      amount,
      method: payForm.method,
      note: payForm.note.trim() || 'Commission payout',
      dateIso: todayIsoDate(),
    };
    setEntries((prev) => [entry, ...prev]);
    setElectricians((prev) =>
      prev.map((item) =>
        item.id === payFor.id
          ? { ...item, totalCommissionPaid: item.totalCommissionPaid + amount }
          : item
      )
    );

    // Record real cash outflow in Firestore Cashbook!
    await addCashTransaction({
      type: 'expense',
      partyName: `${payFor.name} (মিস্ত্রি কমিশন)`,
      amount,
      paymentMethod: payForm.method,
      reference: `COMM-${todayIsoDate()}`,
      notes: payForm.note.trim() || 'Electrician commission payout',
    });
    await logCustomAction('মিস্ত্রি কমিশন পরিশোধ', 'system', payFor.name, `${currency}${amount} (${payForm.method})`);
    notify(tx(lang, 'কমিশন পরিশোধ ও ক্যাশবুকে রেকর্ড হয়েছে!', 'Commission paid and recorded in Cashbook!'));
    setPayFor(null);
  };

  const handleExportCsv = () => {
    exportToCsv(
      `electrician-commissions-${todayIsoDate()}.csv`,
      ['Name', 'Phone', 'Area', 'Rate %', 'Referred Sales', 'Earned', 'Paid', 'Balance Due'],
      filtered.map((e) => [
        e.name,
        e.phone,
        e.area,
        e.defaultRatePct,
        e.totalSalesReferred,
        e.totalCommissionEarned,
        e.totalCommissionPaid,
        Math.max(0, e.totalCommissionEarned - e.totalCommissionPaid),
      ])
    );
    notify(tx(lang, 'মিস্ত্রি কমিশন CSV ডাউনলোড হয়েছে।', 'Electrician commission CSV exported.'));
  };

  const buildWhatsAppStatement = (el: Electrician) => {
    const due = Math.max(0, el.totalCommissionEarned - el.totalCommissionPaid);
    return lang === 'bn'
      ? `আসসালামু আলাইকুম ${el.name}, ${settings.name} থেকে আপনার কমিশন হিসাব:\nমোট রেফার বিক্রয়: ${currency}${el.totalSalesReferred}\nমোট অর্জিত কমিশন: ${currency}${el.totalCommissionEarned}\nপরিশোধিত: ${currency}${el.totalCommissionPaid}\nবকেয়া কমিশন: ${currency}${due}\nধন্যবাদ!`
      : `Hello ${el.name}, your commission summary at ${settings.name}:\nReferred Sales: ${currency}${el.totalSalesReferred}\nEarned: ${currency}${el.totalCommissionEarned}\nPaid: ${currency}${el.totalCommissionPaid}\nBalance Due: ${currency}${due}\nThank you!`;
  };

  const historyEntries = useMemo(
    () => (historyFor ? entries.filter((e) => e.electricianId === historyFor.id) : []),
    [historyFor, entries]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#ff6600]" />
            {tx(lang, 'মিস্ত্রি / ইলেকট্রিশিয়ান কমিশন হিসাব', 'Electrician Commission Tracker')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'কোন মিস্ত্রি কত টাকার মাল আনালেন, কমিশন জমা ও পরিশোধের সম্পূর্ণ খাতা (ক্যাশবুক সংযুক্ত)।',
              'Track referred sales, earned commissions, and payouts synced directly with your Cashbook.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            {tx(lang, 'প্রিন্ট', 'Print')}
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold"
          >
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন মিস্ত্রি যোগ', 'Add Electrician')}
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট মিস্ত্রি', 'Total Electricians')}</div>
          <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{stats.count}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'রেফার করা মোট বিক্রয়', 'Referred Sales')}</div>
          <div className="text-[20px] font-bold text-[#2563eb] tabular-nums mt-0.5">{formatCurrency(stats.totalSales, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট অর্জিত কমিশন', 'Total Earned')}</div>
          <div className="text-[20px] font-bold text-emerald-600 tabular-nums mt-0.5">{formatCurrency(stats.totalEarned, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'পরিশোধ বাকি কমিশন', 'Commission Payable')}</div>
          <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(stats.totalDue, lang, currency)}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5 no-print">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'নাম, ফোন বা এলাকা খুঁজুন...', 'Search name, phone or area...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[12px]">
          <button
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold ${filterMode === 'all' ? 'bg-white dark:bg-slate-900 shadow-2xs text-slate-900 dark:text-white' : 'text-slate-500'}`}
          >
            {tx(lang, 'সব মিস্ত্রি', 'All')}
          </button>
          <button
            onClick={() => setFilterMode('due')}
            className={`px-3 py-1.5 rounded-lg font-semibold ${filterMode === 'due' ? 'bg-white dark:bg-slate-900 shadow-2xs text-rose-600' : 'text-slate-500'}`}
          >
            {tx(lang, 'কমিশন বাকি', 'Has Payable')}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Wrench className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">
              {tx(lang, 'এখনও কোনো মিস্ত্রি যুক্ত করা হয়নি। "+ নতুন মিস্ত্রি যোগ" বাটনে ক্লিক করুন।', 'No electricians yet. Click "Add Electrician" to start.')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'মিস্ত্রি ও এলাকা', 'Electrician')}</th>
                  <th className="py-3 px-4 text-center">{tx(lang, 'হার', 'Rate')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'রেফার বিক্রয়', 'Referred Sales')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট কমিশন', 'Earned')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'পরিশোধিত', 'Paid')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'বাকি পাওনা', 'Balance Due')}</th>
                  <th className="py-3 px-4 text-right no-print">{tx(lang, 'কাজ', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filtered.map((el) => {
                  const due = Math.max(0, el.totalCommissionEarned - el.totalCommissionPaid);
                  return (
                    <tr key={el.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{el.name}</div>
                        <div className="text-[11.5px] text-slate-500 flex items-center gap-2 flex-wrap">
                          {el.phone && (
                            <a href={`tel:${el.phone}`} className="inline-flex items-center gap-1 text-[#2563eb] hover:underline tabular-nums">
                              <Phone className="w-3 h-3" />
                              {el.phone}
                            </a>
                          )}
                          {el.area && <span>· {el.area}</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center tabular-nums">
                        <span className="px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/40 text-[#ff6600] text-[12px] font-bold">
                          {el.defaultRatePct}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{formatCurrency(el.totalSalesReferred, lang, currency)}</td>
                      <td className="py-3 px-4 text-right text-emerald-600 font-semibold tabular-nums">{formatCurrency(el.totalCommissionEarned, lang, currency)}</td>
                      <td className="py-3 px-4 text-right text-slate-500 tabular-nums">{formatCurrency(el.totalCommissionPaid, lang, currency)}</td>
                      <td className={`py-3 px-4 text-right font-bold tabular-nums ${due > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {formatCurrency(due, lang, currency)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                        <button
                          onClick={() => {
                            setEarnFor(el);
                            setEarnForm({ invoiceNo: '', saleAmount: '', ratePct: String(el.defaultRatePct), note: '' });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] text-xs font-semibold mr-1"
                        >
                          <BadgePercent className="w-3.5 h-3.5" />
                          {tx(lang, 'কমিশন', 'Earn')}
                        </button>
                        {due > 0 && (
                          <button
                            onClick={() => {
                              setPayFor(el);
                              setPayForm({ amount: String(due), method: 'cash', note: '' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mr-1"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            {tx(lang, 'পরিশোধ', 'Pay')}
                          </button>
                        )}
                        {el.phone && (
                          <a
                            href={`https://wa.me/${formatPhoneForWhatsApp(el.phone)}?text=${encodeURIComponent(buildWhatsAppStatement(el))}`}
                            target="_blank"
                            rel="noreferrer"
                            title={tx(lang, 'WhatsApp হিসাব পাঠান', 'Send WhatsApp Statement')}
                            className="inline-flex p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 mr-0.5"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <button onClick={() => setHistoryFor(el)} title={tx(lang, 'হিসাব ইতিহাস', 'History')} className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] mr-0.5">
                          <History className="w-4 h-4" />
                        </button>
                        <button onClick={() => openEdit(el)} title={tx(lang, 'এডিট', 'Edit')} className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] mr-0.5">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setElectricians((prev) => prev.filter((x) => x.id !== el.id));
                            notify(tx(lang, 'মিস্ত্রি মুছে ফেলা হয়েছে।', 'Electrician removed.'));
                          }}
                          title={tx(lang, 'মুছে ফেলুন', 'Delete')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Electrician Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveElectrician} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[16px]">
                {editing ? tx(lang, 'মিস্ত্রি তথ্য এডিট', 'Edit Electrician') : tx(lang, 'নতুন ইলেকট্রিশিয়ান / মিস্ত্রি', 'Add Electrician')}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input required placeholder={tx(lang, 'মিস্ত্রির নাম *', 'Name *')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder={tx(lang, 'মোবাইল নম্বর', 'Phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              <input type="number" step="any" min="0" max="50" required placeholder={tx(lang, 'কমিশন হার (%)', 'Rate (%)')} value={form.defaultRatePct} onChange={(e) => setForm({ ...form, defaultRatePct: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] tabular-nums" />
            </div>
            <input placeholder={tx(lang, 'এলাকা / ঠিকানা', 'Area / Address')} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <input placeholder={tx(lang, 'নোট (ঐচ্ছিক)', 'Notes (optional)')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-xs font-semibold">{tx(lang, 'সংরক্ষণ করুন', 'Save')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Commission Entry Modal */}
      {earnFor && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleEarnSubmit} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-[15px]">{tx(lang, 'কমিশন এন্ট্রি করুন', 'Add Commission Entry')}</h2>
                <p className="text-[12px] text-slate-500">{earnFor.name}</p>
              </div>
              <button type="button" onClick={() => setEarnFor(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-slate-500 mb-1">
                {tx(lang, 'ইনভয়েস থেকে নির্বাচন (ঐচ্ছিক)', 'Pick from recent Invoice (optional)')}
              </label>
              <select
                value={earnForm.invoiceNo}
                onChange={(e) => {
                  const inv = activeInvoices.find((i) => i.invoiceNo === e.target.value);
                  setEarnForm((prev) => ({
                    ...prev,
                    invoiceNo: e.target.value,
                    saleAmount: inv ? String(inv.total) : prev.saleAmount,
                  }));
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              >
                <option value="">{tx(lang, '-- ম্যানুয়ালি লিখুন --', '-- Enter manually --')}</option>
                {activeInvoices.map((inv) => (
                  <option key={inv.id} value={inv.invoiceNo}>
                    {inv.invoiceNo} · {inv.customerName} ({currency}{inv.total})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1">{tx(lang, 'বিক্রয়মূল্য (৳) *', 'Sale Amount *')}</label>
                <input required type="number" min="1" step="any" value={earnForm.saleAmount} onChange={(e) => setEarnForm({ ...earnForm, saleAmount: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-slate-500 mb-1">{tx(lang, 'কমিশন (%) *', 'Rate (%) *')}</label>
                <input required type="number" min="0" max="50" step="any" value={earnForm.ratePct} onChange={(e) => setEarnForm({ ...earnForm, ratePct: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50 flex items-center justify-between text-[13px]">
              <span className="text-emerald-700 dark:text-emerald-300 font-medium">{tx(lang, 'জমা হবে:', 'Commission to add:')}</span>
              <span className="font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatCurrency(Math.round(((Number(earnForm.saleAmount) || 0) * (Number(earnForm.ratePct) || 0)) / 100), lang, currency)}
              </span>
            </div>
            <input placeholder={tx(lang, 'নোট / প্রজেক্টের নাম', 'Note / Project name')} value={earnForm.note} onChange={(e) => setEarnForm({ ...earnForm, note: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEarnFor(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#2563eb] text-white text-xs font-semibold">{tx(lang, 'কমিশন যোগ করুন', 'Add Commission')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Pay Commission Modal */}
      {payFor && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handlePaySubmit} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-[15px]">{tx(lang, 'কমিশন পরিশোধ', 'Pay Commission')}</h2>
                <p className="text-[12px] text-slate-500">{payFor.name}</p>
              </div>
              <button type="button" onClick={() => setPayFor(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input required type="number" min="1" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
            <select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as ExpensePaymentMethod })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
            <input placeholder={tx(lang, 'নোট (ঐচ্ছিক)', 'Note (optional)')} value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayFor(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">{tx(lang, 'পরিশোধ নিশ্চিত', 'Confirm Payout')}</button>
            </div>
          </form>
        </div>
      )}

      {/* History Modal */}
      {historyFor && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setHistoryFor(null)}>
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-[16px]">{historyFor.name}</h2>
                <p className="text-[12px] text-slate-500">{tx(lang, 'কমিশন ও পরিশোধের ইতিহাস', 'Commission & Payout Ledger')}</p>
              </div>
              <button onClick={() => setHistoryFor(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            {historyEntries.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">{tx(lang, 'কোনো এন্ট্রি নেই', 'No commission history yet')}</div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {historyEntries.map((ent) => (
                  <div key={ent.id} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                    <div>
                      <div className="font-semibold flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold ${ent.type === 'earn' ? 'bg-blue-50 text-[#2563eb] dark:bg-blue-950/50' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50'}`}>
                          {ent.type === 'earn' ? tx(lang, 'কমিশন', 'Earned') : tx(lang, 'পরিশোধ', 'Paid')}
                        </span>
                        {ent.invoiceNo && <span className="font-mono text-slate-600 dark:text-slate-300">{ent.invoiceNo}</span>}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {ent.dateIso} {ent.saleAmount ? `· ${tx(lang, 'বিক্রয়', 'Sale')}: ${currency}${ent.saleAmount} (${ent.ratePct}%)` : ''} {ent.note ? `· ${ent.note}` : ''}
                      </div>
                    </div>
                    <div className={`font-bold tabular-nums ${ent.type === 'earn' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {ent.type === 'earn' ? '+' : '-'}{formatCurrency(ent.amount, lang, currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
