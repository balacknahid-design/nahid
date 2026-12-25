import React, { useMemo, useState } from 'react';
import {
  Plus,
  Users,
  Edit3,
  Trash2,
  Banknote,
  X,
  Search,
  Download,
  Phone,
  MessageCircle,
  History,
  ArrowUpDown,
  BellRing,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Customer, ExpensePaymentMethod } from '../types';
import { tx, PAYMENT_LABELS, STATUS_LABELS } from '../data/i18n';
import { formatCurrency, formatDateTime, todayIsoDate } from '../utils/format';
import { copyTextSafely, exportToCsv, formatPhoneForWhatsApp } from '../utils/exportCsv';

export const Customers: React.FC = () => {
  const { user, lang, customers, invoices, saveCustomer, deleteCustomer, collectCustomerDue, notify, settings } = useShop();
  const [activeTab, setActiveTab] = useState<'list' | 'reminders'>('list');
  const [agingFilter, setAgingFilter] = useState<'all' | '0-7' | '8-30' | '30+'>('all');
  const followUpKey = `an_electric_followup_${user?.uid || 'local'}`;
  const [followUps, setFollowUps] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(followUpKey);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [search, setSearch] = useState('');
  const [dueFilter, setDueFilter] = useState<'all' | 'due' | 'clear'>('all');
  const [sortByDue, setSortByDue] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [collecting, setCollecting] = useState<Customer | null>(null);
  const [historyOf, setHistoryOf] = useState<Customer | null>(null);
  const [amt, setAmt] = useState('');
  const [method, setMethod] = useState<ExpensePaymentMethod>('cash');
  const [note, setNote] = useState('');
  const currency = settings.currency || '৳';

  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', totalDue: '0', notes: '' });

  const stats = useMemo(() => ({
    total: customers.length,
    withDue: customers.filter((c) => c.totalDue > 0).length,
    totalDueAll: customers.reduce((s, c) => s + Math.max(0, c.totalDue), 0),
    totalSpentAll: customers.reduce((s, c) => s + Math.max(0, c.totalSpent), 0),
  }), [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = customers.filter((c) => {
      if (dueFilter === 'due' && c.totalDue <= 0) return false;
      if (dueFilter === 'clear' && c.totalDue > 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
      );
    });
    if (sortByDue) list = [...list].sort((a, b) => b.totalDue - a.totalDue);
    return list;
  }, [customers, search, dueFilter, sortByDue]);

  // Aging analysis for Due Reminders tab
  const reminderRows = useMemo(() => {
    const nowMs = Date.now();
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => c.totalDue > 0)
      .map((c) => {
        const unpaid = invoices.filter(
          (i) =>
            i.status !== 'cancelled' &&
            i.dueAmount > 0 &&
            (i.customerId === c.id || (c.phone && i.customerPhone === c.phone))
        );
        const oldestMs = unpaid.reduce((min, i) => {
          const ms = i.createdAt?.toMillis?.() ?? 0;
          return ms && (min === 0 || ms < min) ? ms : min;
        }, 0);
        const baseMs = oldestMs || c.updatedAt?.toMillis?.() || c.createdAt?.toMillis?.() || nowMs;
        const ageDays = Math.max(0, Math.floor((nowMs - baseMs) / 86400000));
        const bucket: '0-7' | '8-30' | '30+' = ageDays > 30 ? '30+' : ageDays > 7 ? '8-30' : '0-7';
        return { customer: c, ageDays, bucket, unpaidCount: unpaid.length };
      })
      .filter((row) => {
        if (agingFilter !== 'all' && row.bucket !== agingFilter) return false;
        if (!q) return true;
        return (
          row.customer.name.toLowerCase().includes(q) ||
          (row.customer.phone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.ageDays - a.ageDays || b.customer.totalDue - a.customer.totalDue);
  }, [customers, invoices, agingFilter, search]);

  const agingTotals = useMemo(() => {
    const res = { b07: 0, b830: 0, b30p: 0, c07: 0, c830: 0, c30p: 0 };
    const nowMs = Date.now();
    customers
      .filter((c) => c.totalDue > 0)
      .forEach((c) => {
        const unpaid = invoices.filter(
          (i) =>
            i.status !== 'cancelled' &&
            i.dueAmount > 0 &&
            (i.customerId === c.id || (c.phone && i.customerPhone === c.phone))
        );
        const oldestMs = unpaid.reduce((min, i) => {
          const ms = i.createdAt?.toMillis?.() ?? 0;
          return ms && (min === 0 || ms < min) ? ms : min;
        }, 0);
        const baseMs = oldestMs || c.updatedAt?.toMillis?.() || c.createdAt?.toMillis?.() || nowMs;
        const days = Math.max(0, Math.floor((nowMs - baseMs) / 86400000));
        if (days > 30) {
          res.b30p += c.totalDue;
          res.c30p += 1;
        } else if (days > 7) {
          res.b830 += c.totalDue;
          res.c830 += 1;
        } else {
          res.b07 += c.totalDue;
          res.c07 += 1;
        }
      });
    return res;
  }, [customers, invoices]);

  const markFollowedUp = (custId: string) => {
    const next = { ...followUps, [custId]: todayIsoDate() };
    setFollowUps(next);
    try {
      localStorage.setItem(followUpKey, JSON.stringify(next));
    } catch {
      // ignore
    }
    notify(tx(lang, 'ফলো-আপ তারিখ সংরক্ষিত হয়েছে!', 'Marked as followed up today!'));
  };

  const customerHistory = useMemo(() => {
    if (!historyOf) return [];
    return invoices.filter(
      (i) => i.customerId === historyOf.id || (historyOf.phone && i.customerPhone === historyOf.phone)
    );
  }, [historyOf, invoices]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', phone: '', email: '', address: '', totalDue: '0', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      totalDue: String(c.totalDue || 0),
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await saveCustomer(
      {
        name: form.name,
        phone: form.phone,
        email: form.email,
        address: form.address,
        totalSpent: editing?.totalSpent || 0,
        totalDue: Number(form.totalDue) || 0,
        notes: form.notes,
      },
      editing?.id
    );
    notify(editing ? tx(lang, 'ক্রেতা আপডেট হয়েছে।', 'Customer updated.') : tx(lang, 'নতুন ক্রেতা যুক্ত হয়েছে।', 'Customer added.'));
    setModalOpen(false);
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collecting) return;
    const n = Number(amt) || 0;
    if (n <= 0) return;
    await collectCustomerDue(collecting, n, method, note);
    notify(tx(lang, 'বাকি টাকা আদায় রেকর্ড হয়েছে।', 'Due collection recorded!'));
    setCollecting(null);
    setAmt('');
    setNote('');
  };

  const handleExport = () => {
    exportToCsv(
      `customers-dues-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Phone', 'Email', 'Address', 'Total Spent', 'Due Balance', 'Notes'],
      filtered.map((c) => [c.name, c.phone, c.email, c.address, c.totalSpent, c.totalDue, c.notes])
    );
    notify(tx(lang, 'ক্রেতা ও বাকি তালিকা CSV এক্সপোর্ট হয়েছে!', 'Customers exported to CSV!'));
  };

  const buildDueReminder = (c: Customer) =>
    lang === 'bn'
      ? `আসসালামু আলাইকুম ${c.name}, ${settings.name} থেকে জানাচ্ছি যে আপনার বর্তমান বাকি ${currency}${c.totalDue}। সুবিধামতো পরিশোধ করার জন্য অনুরোধ রইল। ধন্যবাদ।`
      : `Hello ${c.name}, this is a polite reminder from ${settings.name} that your current due balance is ${currency}${c.totalDue}. Thank you!`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'ক্রেতা ও বাকি খাতা', 'Customers & Dues')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'বাকি আদায়, WhatsApp রিমাইন্ডার ও ক্রয়ের ইতিহাস দেখুন।', 'Manage due collection, WhatsApp reminders, and purchase history.')}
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
          <button onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold">
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন ক্রেতা', 'Add Customer')}
          </button>
        </div>
      </div>

      {/* View Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-0.5">
        <button
          onClick={() => setActiveTab('list')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors ${
            activeTab === 'list'
              ? 'border-[#ff6600] text-[#ff6600]'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          {tx(lang, 'সব ক্রেতা', 'All Customers')} ({customers.length})
        </button>
        <button
          onClick={() => setActiveTab('reminders')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-bold border-b-2 transition-colors ${
            activeTab === 'reminders'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <BellRing className="w-4 h-4" />
          {tx(lang, 'বকেয়া রিমাইন্ডার লিস্ট', 'Due Reminders')} ({stats.withDue})
        </button>
      </div>

      {/* Live Summary Cards */}
      {activeTab === 'list' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-[12px] text-slate-500">{tx(lang, 'মোট ক্রেতা', 'Total Customers')}</div>
            <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{stats.total}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-[12px] text-slate-500">{tx(lang, 'বাকি ক্রেতা', 'Customers Owing')}</div>
            <div className="text-[22px] font-bold text-amber-500 tabular-nums mt-0.5">{stats.withDue}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-[12px] text-slate-500">{tx(lang, 'মোট পাওনা বাকি', 'Total Receivable')}</div>
            <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(stats.totalDueAll, lang, currency)}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-[12px] text-slate-500">{tx(lang, 'সর্বমোট বিক্রয়', 'Lifetime Sales')}</div>
            <div className="text-[20px] font-bold text-emerald-600 tabular-nums mt-0.5">{formatCurrency(stats.totalSpentAll, lang, currency)}</div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <button
            onClick={() => setAgingFilter(agingFilter === '0-7' ? 'all' : '0-7')}
            className={`text-left bg-white dark:bg-slate-900 border rounded-2xl p-4 transition-colors ${agingFilter === '0-7' ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200/80 dark:border-slate-800'}`}
          >
            <div className="text-[12px] text-slate-500">{tx(lang, '০–৭ দিনের বাকি', '0–7 Days Overdue')} ({agingTotals.c07})</div>
            <div className="text-[20px] font-bold text-emerald-600 tabular-nums mt-0.5">{formatCurrency(agingTotals.b07, lang, currency)}</div>
          </button>
          <button
            onClick={() => setAgingFilter(agingFilter === '8-30' ? 'all' : '8-30')}
            className={`text-left bg-white dark:bg-slate-900 border rounded-2xl p-4 transition-colors ${agingFilter === '8-30' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-slate-200/80 dark:border-slate-800'}`}
          >
            <div className="text-[12px] text-slate-500">{tx(lang, '৮–৩০ দিনের বাকি', '8–30 Days Overdue')} ({agingTotals.c830})</div>
            <div className="text-[20px] font-bold text-amber-500 tabular-nums mt-0.5">{formatCurrency(agingTotals.b830, lang, currency)}</div>
          </button>
          <button
            onClick={() => setAgingFilter(agingFilter === '30+' ? 'all' : '30+')}
            className={`text-left bg-white dark:bg-slate-900 border rounded-2xl p-4 transition-colors ${agingFilter === '30+' ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-slate-200/80 dark:border-slate-800'}`}
          >
            <div className="text-[12px] text-slate-500">{tx(lang, '৩০+ দিনের পুরনো বাকি', '30+ Days Critical')} ({agingTotals.c30p})</div>
            <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(agingTotals.b30p, lang, currency)}</div>
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'ক্রেতার নাম, ফোন বা ঠিকানা খুঁজুন...', 'Search name, phone or address...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[12px]">
          {[
            { id: 'all' as const, label: tx(lang, 'সব', 'All') },
            { id: 'due' as const, label: tx(lang, 'বাকি আছে', 'Has Due') },
            { id: 'clear' as const, label: tx(lang, 'পরিশোধিত', 'Cleared') },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setDueFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                dueFilter === t.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setSortByDue((v) => !v)}
          className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border text-[12.5px] font-semibold ${
            sortByDue
              ? 'border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span>{tx(lang, 'সর্বোচ্চ বাকি আগে', 'Highest Due First')}</span>
        </button>
      </div>

      {activeTab === 'reminders' ? (
        reminderRows.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl py-16 text-center text-slate-400">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-500 opacity-70" />
            <p className="text-sm">{tx(lang, 'কোনো বকেয়া রিমাইন্ডার নেই!', 'No overdue reminders in this range!')}</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                    <th className="py-3 px-4">{tx(lang, 'ক্রেতা ও ফোন', 'Customer')}</th>
                    <th className="py-3 px-4 text-center">{tx(lang, 'বয়স (দিন)', 'Age')}</th>
                    <th className="py-3 px-4 text-right">{tx(lang, 'বাকি পরিমাণ', 'Due Amount')}</th>
                    <th className="py-3 px-4">{tx(lang, 'সর্বশেষ ফলো-আপ', 'Last Follow-up')}</th>
                    <th className="py-3 px-4 text-right">{tx(lang, 'রিমাইন্ডার অ্যাকশন', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                  {reminderRows.map(({ customer: c, ageDays, bucket }) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                        <div className="text-[11.5px] text-slate-500">
                          {c.phone ? (
                            <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 text-[#2563eb] hover:underline tabular-nums">
                              <Phone className="w-3 h-3" />
                              {c.phone}
                            </a>
                          ) : (
                            tx(lang, 'ফোন নম্বর নেই', 'No phone')
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center tabular-nums">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11.5px] font-bold ${
                            bucket === '30+'
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : bucket === '8-30'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}
                        >
                          {ageDays} {tx(lang, 'দিন', 'd')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-rose-600 tabular-nums">
                        {formatCurrency(c.totalDue, lang, currency)}
                      </td>
                      <td className="py-3 px-4 text-[12px] text-slate-500 tabular-nums">
                        {followUps[c.id] || tx(lang, 'কখনও না', 'Not yet')}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {c.phone && (
                          <a
                            href={`https://wa.me/${formatPhoneForWhatsApp(c.phone)}?text=${encodeURIComponent(buildDueReminder(c))}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => markFollowedUp(c.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold mr-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        )}
                        <button
                          onClick={async () => {
                            const ok = await copyTextSafely(buildDueReminder(c));
                            if (ok) {
                              markFollowedUp(c.id);
                              notify(tx(lang, 'রিমাইন্ডার মেসেজ কপি হয়েছে!', 'Reminder SMS copied!'));
                            }
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 mr-1"
                          title={tx(lang, 'SMS টেক্সট কপি করুন', 'Copy Reminder Text')}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setCollecting(c);
                            setAmt(String(c.totalDue));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] text-xs font-semibold"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          {tx(lang, 'আদায়', 'Collect')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl py-16 text-center text-slate-400">
          <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">{tx(lang, 'কোনো ক্রেতা পাওয়া যায়নি', 'No matching customers found')}</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'ক্রেতা', 'Customer')}</th>
                  <th className="py-3 px-4">{tx(lang, 'ফোন ও ঠিকানা', 'Contact')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট ক্রয়', 'Total Spent')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'বাকি (Due)', 'Due Balance')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'কাজ', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{c.name}</td>
                    <td className="py-3 px-4 text-slate-500">
                      <div className="flex items-center gap-2">
                        {c.phone ? (
                          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 text-[#2563eb] hover:underline tabular-nums">
                            <Phone className="w-3 h-3" />
                            {c.phone}
                          </a>
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                      <div className="text-[11.5px]">{c.address}</div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{formatCurrency(c.totalSpent, lang, currency)}</td>
                    <td className={`py-3 px-4 text-right font-bold tabular-nums ${c.totalDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {formatCurrency(c.totalDue, lang, currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {c.totalDue > 0 && (
                        <>
                          <button
                            onClick={() => {
                              setCollecting(c);
                              setAmt(String(c.totalDue));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mr-1"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            {tx(lang, 'আদায়', 'Collect')}
                          </button>
                          {c.phone && (
                            <a
                              href={`https://wa.me/${formatPhoneForWhatsApp(c.phone)}?text=${encodeURIComponent(buildDueReminder(c))}`}
                              target="_blank"
                              rel="noreferrer"
                              title={tx(lang, 'WhatsApp রিমাইন্ডার', 'WhatsApp Due Reminder')}
                              className="inline-flex p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 mr-0.5"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                        </>
                      )}
                      <button
                        onClick={() => setHistoryOf(c)}
                        title={tx(lang, 'ক্রয়ের ইতিহাস', 'Purchase History')}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] mr-0.5"
                      >
                        <History className="w-4 h-4" />
                      </button>
                      <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] mr-0.5"><Edit3 className="w-4 h-4" /></button>
                      <button
                        onClick={async () => {
                          await deleteCustomer(c);
                          notify(tx(lang, 'ক্রেতা মুছে ফেলা হয়েছে।', 'Customer deleted.'));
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
        </div>
      )}

      {/* Purchase History Modal */}
      {historyOf && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setHistoryOf(null)}>
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-[16px] text-slate-900 dark:text-white">{historyOf.name}</h2>
                <p className="text-[12px] text-slate-500">{tx(lang, 'ক্রয় ও ইনভয়েস ইতিহাস', 'Purchase & Invoice History')}</p>
              </div>
              <button onClick={() => setHistoryOf(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            {customerHistory.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400">
                {tx(lang, 'কোনো ইনভয়েস পাওয়া যায়নি', 'No invoices found for this customer')}
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {customerHistory.map((inv) => {
                  const st = STATUS_LABELS[inv.status] || STATUS_LABELS.paid;
                  return (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <div>
                        <div className="font-mono font-semibold text-[#2563eb]">{inv.invoiceNo}</div>
                        <div className="text-[11px] text-slate-500">{formatDateTime(inv.createdAt, lang)}</div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-bold text-slate-900 dark:text-white">{formatCurrency(inv.total, lang, currency)}</div>
                        <span className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${st.cls}`}>{st[lang]}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex justify-between">
              <h2 className="font-bold text-[16px]">{editing ? tx(lang, 'ক্রেতা এডিট', 'Edit Customer') : tx(lang, 'নতুন ক্রেতা', 'New Customer')}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input required placeholder={tx(lang, 'ক্রেতার নাম *', 'Customer Name *')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder={tx(lang, 'মোবাইল নম্বর', 'Phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              <input type="number" min="0" placeholder={tx(lang, 'পূর্বের বাকি (৳)', 'Opening Due')} value={form.totalDue} onChange={(e) => setForm({ ...form, totalDue: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] tabular-nums" />
            </div>
            <input placeholder={tx(lang, 'ঠিকানা', 'Address')} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <input placeholder={tx(lang, 'নোট', 'Notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-xs font-semibold">{tx(lang, 'সংরক্ষণ করুন', 'Save')}</button>
            </div>
          </form>
        </div>
      )}

      {collecting && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCollect} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex justify-between">
              <h2 className="font-bold text-[15px]">{tx(lang, 'বাকি আদায়', 'Collect Due')}</h2>
              <button type="button" onClick={() => setCollecting(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-500">{collecting.name}</p>
            <input type="number" min="1" max={collecting.totalDue} required value={amt} onChange={(e) => setAmt(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <select value={method} onChange={(e) => setMethod(e.target.value as ExpensePaymentMethod)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
            <input placeholder={tx(lang, 'নোট', 'Note')} value={note} onChange={(e) => setNote(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCollecting(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">{tx(lang, 'আদায় নিশ্চিত', 'Confirm')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
