import React, { useMemo, useState } from 'react';
import { Plus, Edit3, Trash2, Truck, Banknote, X, Search, Download, Phone, MessageCircle } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { ExpensePaymentMethod, Supplier } from '../types';
import { tx, PAYMENT_LABELS } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { exportToCsv, formatPhoneForWhatsApp } from '../utils/exportCsv';

export const Suppliers: React.FC = () => {
  const { lang, suppliers, saveSupplier, deleteSupplier, paySupplier, notify, settings } = useShop();
  const [search, setSearch] = useState('');
  const [payableFilter, setPayableFilter] = useState<'all' | 'payable' | 'clear'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [paying, setPaying] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<ExpensePaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');
  const currency = settings.currency || '৳';

  const [form, setForm] = useState({
    name: '',
    company: '',
    phone: '',
    email: '',
    address: '',
    balanceDue: '0',
    notes: '',
  });

  const totalPayable = suppliers.reduce((s, x) => s + Math.max(0, x.balanceDue), 0);
  const unpaidCount = suppliers.filter((s) => s.balanceDue > 0).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (payableFilter === 'payable' && s.balanceDue <= 0) return false;
      if (payableFilter === 'clear' && s.balanceDue > 0) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.company || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q)
      );
    });
  }, [suppliers, search, payableFilter]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', company: '', phone: '', email: '', address: '', balanceDue: '0', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setForm({
      name: s.name,
      company: s.company || '',
      phone: s.phone || '',
      email: s.email || '',
      address: s.address || '',
      balanceDue: String(s.balanceDue || 0),
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await saveSupplier(
      {
        name: form.name,
        company: form.company,
        phone: form.phone,
        email: form.email,
        address: form.address,
        balanceDue: Number(form.balanceDue) || 0,
        notes: form.notes,
      },
      editing?.id
    );
    notify(editing ? tx(lang, 'সরবরাহকারী আপডেট হয়েছে।', 'Supplier updated.') : tx(lang, 'নতুন সরবরাহকারী যুক্ত হয়েছে।', 'Supplier added.'));
    setModalOpen(false);
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paying) return;
    const amt = Number(payAmount) || 0;
    if (amt <= 0) return;
    await paySupplier(paying, amt, payMethod, payNote);
    notify(tx(lang, 'পেমেন্ট সফলভাবে রেকর্ড হয়েছে।', 'Supplier payment recorded.'));
    setPaying(null);
    setPayAmount('');
    setPayNote('');
  };

  const handleExport = () => {
    exportToCsv(
      `suppliers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Company', 'Contact Name', 'Phone', 'Email', 'Address', 'Balance Due', 'Notes'],
      filtered.map((s) => [s.company, s.name, s.phone, s.email, s.address, s.balanceDue, s.notes])
    );
    notify(tx(lang, 'সরবরাহকারী তালিকা CSV ডাউনলোড হয়েছে!', 'Suppliers exported!'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'সরবরাহকারী তালিকা', 'Suppliers')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {suppliers.length} {tx(lang, 'জন সরবরাহকারী', 'suppliers')} · {tx(lang, 'মোট প্রদেয়:', 'Total payable:')}{' '}
            <strong className="text-rose-600 tabular-nums">{formatCurrency(totalPayable, lang, currency)}</strong> ({unpaidCount})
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
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold"
          >
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন সরবরাহকারী', 'Add Supplier')}
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'কোম্পানি, নাম বা ফোন খুঁজুন...', 'Search company, name or phone...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[12px]">
          {[
            { id: 'all' as const, label: tx(lang, 'সব', 'All') },
            { id: 'payable' as const, label: tx(lang, 'বাকি আছে', 'Payable') },
            { id: 'clear' as const, label: tx(lang, 'পরিশোধিত', 'Cleared') },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setPayableFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                payableFilter === t.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl py-16 text-center">
          <Truck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm text-slate-500">{tx(lang, 'কোনো সরবরাহকারী পাওয়া যায়নি', 'No matching suppliers')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4 card-hover"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                      {s.company || s.name}
                    </h3>
                    <p className="text-[12.5px] text-slate-500 truncate">{s.name}</p>
                  </div>
                  <div className="flex items-center shrink-0">
                    <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-blue-950/40">
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        await deleteSupplier(s);
                        notify(tx(lang, 'সরবরাহকারী মুছে ফেলা হয়েছে।', 'Supplier deleted.'));
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-[12.5px] text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    {s.phone ? (
                      <>
                        <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1 text-[#2563eb] hover:underline tabular-nums">
                          <Phone className="w-3 h-3" />
                          {s.phone}
                        </a>
                        <a
                          href={`https://wa.me/${formatPhoneForWhatsApp(s.phone)}?text=${encodeURIComponent(`আসসালামু আলাইকুম ${s.name}, ${settings.name} থেকে মালামাল অর্ডার সম্পর্কে যোগাযোগ করছি।`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-600 hover:underline text-[11.5px] font-semibold"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                      </>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                  <div className="text-slate-500">{s.address || '—'}</div>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400">{tx(lang, 'প্রদেয় বাকি', 'Balance Due')}</div>
                  <div className={`text-[16px] font-bold tabular-nums ${s.balanceDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {formatCurrency(s.balanceDue, lang, currency)}
                  </div>
                </div>
                {s.balanceDue > 0 && (
                  <button
                    onClick={() => {
                      setPaying(s);
                      setPayAmount(String(s.balanceDue));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] text-[12px] font-semibold hover:bg-blue-100"
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    {tx(lang, 'পরিশোধ', 'Pay')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold">{editing ? tx(lang, 'সরবরাহকারী এডিট', 'Edit Supplier') : tx(lang, 'নতুন সরবরাহকারী', 'New Supplier')}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <input required placeholder={tx(lang, 'প্রতিনিধির নাম *', 'Contact Name *')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <input placeholder={tx(lang, 'কোম্পানির নাম', 'Company Name')} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="grid grid-cols-2 gap-3">
              <input placeholder={tx(lang, 'মোবাইল নম্বর', 'Phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              <input type="number" placeholder={tx(lang, 'বাকি (৳)', 'Balance Due (৳)')} value={form.balanceDue} onChange={(e) => setForm({ ...form, balanceDue: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] tabular-nums" />
            </div>
            <input placeholder={tx(lang, 'ঠিকানা', 'Address')} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <input placeholder={tx(lang, 'নোট', 'Notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px]">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-[13px] font-semibold">{tx(lang, 'সংরক্ষণ করুন', 'Save')}</button>
            </div>
          </form>
        </div>
      )}

      {paying && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handlePay} className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold">{tx(lang, 'সরবরাহকারীকে পরিশোধ', 'Pay Supplier')}</h2>
              <button type="button" onClick={() => setPaying(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-[13px] text-slate-500">{paying.company || paying.name}</p>
            <input type="number" min="1" max={paying.balanceDue} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as ExpensePaymentMethod)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
              {(['cash', 'bkash', 'nagad', 'bank', 'card'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
            <input placeholder={tx(lang, 'রেফারেন্স / নোট', 'Reference / Note')} value={payNote} onChange={(e) => setPayNote(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPaying(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px]">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#2563eb] text-white text-[13px] font-semibold">{tx(lang, 'পরিশোধ নিশ্চিত', 'Confirm Payment')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
