import React, { useMemo, useState } from 'react';
import { Plus, ShieldCheck, Search, Trash2, X, Download, Printer, Phone } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Warranty, WarrantyStatus } from '../types';
import { STATUS_LABELS, tx } from '../data/i18n';
import { todayIsoDate } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

function addMonthsIso(baseIso: string, months: number): string {
  const d = new Date(baseIso || todayIsoDate());
  if (Number.isNaN(d.getTime())) return todayIsoDate();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const WarrantyPage: React.FC = () => {
  const { lang, settings, warranties, products, saveWarranty, updateWarrantyStatus, deleteWarranty, notify } = useShop();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'expiring' | WarrantyStatus>('all');
  const [cardItem, setCardItem] = useState<Warranty | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    productId: '',
    productName: '',
    serialNo: '',
    customerName: '',
    customerPhone: '',
    invoiceNo: '',
    purchaseDate: todayIsoDate(),
    expiryDate: addMonthsIso(todayIsoDate(), 12),
    status: 'active' as WarrantyStatus,
    issueNotes: '',
  });

  const nowMs = Date.now();
  const isExpiringSoon = (w: Warranty) => {
    if (w.status !== 'active') return false;
    const expMs = new Date(w.expiryDate).getTime();
    if (Number.isNaN(expMs)) return false;
    const diffDays = (expMs - nowMs) / 86400000;
    return diffDays >= 0 && diffDays <= 30;
  };

  const stats = useMemo(() => ({
    total: warranties.length,
    active: warranties.filter((w) => w.status === 'active').length,
    expiring: warranties.filter(isExpiringSoon).length,
    servicing: warranties.filter((w) => w.status === 'claimed' || w.status === 'servicing').length,
    expired: warranties.filter((w) => w.status === 'expired').length,
  }), [warranties]);

  const filtered = warranties.filter((w) => {
    if (statusFilter === 'expiring' && !isExpiringSoon(w)) return false;
    if (statusFilter !== 'all' && statusFilter !== 'expiring' && w.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      w.productName.toLowerCase().includes(q) ||
      w.serialNo.toLowerCase().includes(q) ||
      w.customerName.toLowerCase().includes(q) ||
      w.customerPhone.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productName.trim() || !form.serialNo.trim() || !form.customerName.trim()) return;
    await saveWarranty(form);
    notify(tx(lang, 'ওয়ারেন্টি নিবন্ধন সম্পন্ন হয়েছে।', 'Warranty registered!'));
    setModalOpen(false);
    setForm({
      productId: '',
      productName: '',
      serialNo: '',
      customerName: '',
      customerPhone: '',
      invoiceNo: '',
      purchaseDate: todayIsoDate(),
      expiryDate: addMonthsIso(todayIsoDate(), 12),
      status: 'active',
      issueNotes: '',
    });
  };

  const handleExport = () => {
    exportToCsv(
      `warranties-${todayIsoDate()}.csv`,
      ['Product', 'Serial No', 'Invoice No', 'Customer', 'Phone', 'Purchase Date', 'Expiry Date', 'Status', 'Notes'],
      filtered.map((w) => [w.productName, w.serialNo, w.invoiceNo, w.customerName, w.customerPhone, w.purchaseDate, w.expiryDate, w.status, w.issueNotes])
    );
    notify(tx(lang, 'ওয়ারেন্টি তালিকা CSV ডাউনলোড হয়েছে!', 'Warranties exported!'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'ওয়ারেন্টি সেন্টার', 'Warranty Center')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'ফ্যান, লাইট, স্ট্যাবিলাইজার ও মোটরের সিরিয়াল ওয়ারেন্টি ও কার্ড ট্র্যাক করুন।', 'Track serial warranties, expiry alerts, and printable warranty slips.')}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button onClick={handleExport} disabled={filtered.length === 0} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold disabled:opacity-50">
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            CSV
          </button>
          <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold">
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন ওয়ারেন্টি', 'Register Warranty')}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11.5px] text-slate-500">{tx(lang, 'মোট নিবন্ধিত', 'Total')}</div>
          <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{stats.total}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11.5px] text-slate-500">{tx(lang, 'সক্রিয়', 'Active')}</div>
          <div className="text-[22px] font-bold text-emerald-600 tabular-nums mt-0.5">{stats.active}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11.5px] text-slate-500">{tx(lang, '৩০ দিনে মেয়াদ শেষ', 'Expiring ≤30d')}</div>
          <div className="text-[22px] font-bold text-amber-500 tabular-nums mt-0.5">{stats.expiring}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11.5px] text-slate-500">{tx(lang, 'সার্ভিসিং / ক্লেইম', 'In Service')}</div>
          <div className="text-[22px] font-bold text-[#2563eb] tabular-nums mt-0.5">{stats.servicing}</div>
        </div>
        <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[11.5px] text-slate-500">{tx(lang, 'মেয়াদোত্তীর্ণ', 'Expired')}</div>
          <div className="text-[22px] font-bold text-rose-600 tabular-nums mt-0.5">{stats.expired}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'সিরিয়াল, ক্রেতা বা পণ্যের নাম খুঁজুন...', 'Search serial, customer or product...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
          <option value="all">{tx(lang, 'সব অবস্থা', 'All Status')}</option>
          <option value="active">{tx(lang, 'সক্রিয়', 'Active')}</option>
          <option value="expiring">{tx(lang, 'শীঘ্রই মেয়াদ শেষ (≤৩০ দিন)', 'Expiring Soon')}</option>
          <option value="claimed">{tx(lang, 'ক্লেইমড', 'Claimed')}</option>
          <option value="servicing">{tx(lang, 'সার্ভিসিং', 'Servicing')}</option>
          <option value="replaced">{tx(lang, 'রিপ্লেসড', 'Replaced')}</option>
          <option value="expired">{tx(lang, 'মেয়াদোত্তীর্ণ', 'Expired')}</option>
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <ShieldCheck className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো ওয়ারেন্টি রেকর্ড পাওয়া যায়নি', 'No warranty records found')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'পণ্য ও সিরিয়াল', 'Product & Serial')}</th>
                  <th className="py-3 px-4">{tx(lang, 'ক্রেতা', 'Customer')}</th>
                  <th className="py-3 px-4">{tx(lang, 'মেয়াদ', 'Expiry')}</th>
                  <th className="py-3 px-4">{tx(lang, 'অবস্থা', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'কাজ', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filtered.map((w) => {
                  const st = STATUS_LABELS[w.status] || STATUS_LABELS.active;
                  const soon = isExpiringSoon(w);
                  return (
                    <tr key={w.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{w.productName}</div>
                        <div className="text-[11.5px] font-mono text-slate-500">{w.serialNo} {w.invoiceNo ? `· ${w.invoiceNo}` : ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{w.customerName}</div>
                        {w.customerPhone && (
                          <a href={`tel:${w.customerPhone}`} className="inline-flex items-center gap-1 text-[11.5px] text-[#2563eb] hover:underline">
                            <Phone className="w-3 h-3" />
                            {w.customerPhone}
                          </a>
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-slate-600 dark:text-slate-300">
                        <div className={soon ? 'font-bold text-amber-600' : ''}>
                          {w.expiryDate} {soon ? `(${tx(lang, 'শীঘ্রই', 'Soon')})` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">{w.purchaseDate}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={w.status}
                          onChange={async (e) => {
                            await updateWarrantyStatus(w, e.target.value as WarrantyStatus, w.issueNotes);
                            notify(tx(lang, 'স্ট্যাটাস আপডেট হয়েছে।', 'Status updated.'));
                          }}
                          className={`text-[11.5px] font-semibold px-2.5 py-1 rounded-md border-0 focus:outline-none ${st.cls}`}
                        >
                          {(['active', 'claimed', 'servicing', 'replaced', 'expired'] as const).map((k) => (
                            <option key={k} value={k} className="bg-white text-slate-900">
                              {STATUS_LABELS[k][lang]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setCardItem(w)}
                          title={tx(lang, 'ওয়ারেন্টি কার্ড প্রিন্ট', 'Print Warranty Card')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] mr-0.5"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          onClick={async () => {
                            await deleteWarranty(w);
                            notify(tx(lang, 'রেকর্ড মুছে ফেলা হয়েছে।', 'Record deleted.'));
                          }}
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

      {/* Printable Warranty Card */}
      {cardItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setCardItem(null)}>
          <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 print-card border-2 border-[#ff6600]/40" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between no-print">
              <strong className="text-sm text-[#ff6600]">{tx(lang, 'ওয়ারেন্টি কার্ড', 'Warranty Card')}</strong>
              <button onClick={() => setCardItem(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <h3 className="text-lg font-bold">{settings.name}</h3>
              <p className="text-xs text-slate-500">{settings.address} · {settings.phone}</p>
            </div>
            <div className="space-y-1.5 text-[13px]">
              <div className="flex justify-between"><span className="text-slate-500">{tx(lang, 'পণ্য', 'Product')}</span><strong>{cardItem.productName}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">{tx(lang, 'সিরিয়াল নম্বর', 'Serial No')}</span><strong className="font-mono">{cardItem.serialNo}</strong></div>
              {cardItem.invoiceNo && <div className="flex justify-between"><span className="text-slate-500">{tx(lang, 'ইনভয়েস', 'Invoice')}</span><strong className="font-mono">{cardItem.invoiceNo}</strong></div>}
              <div className="flex justify-between"><span className="text-slate-500">{tx(lang, 'ক্রেতা', 'Customer')}</span><strong>{cardItem.customerName}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">{tx(lang, 'ক্রয়ের তারিখ', 'Purchase Date')}</span><strong className="tabular-nums">{cardItem.purchaseDate}</strong></div>
              <div className="flex justify-between text-[#ff6600]"><span>{tx(lang, 'ওয়ারেন্টি মেয়াদ শেষ', 'Valid Until')}</span><strong className="tabular-nums">{cardItem.expiryDate}</strong></div>
            </div>
            <p className="text-[11px] text-slate-500 text-center border-t border-dashed border-slate-300 pt-2">
              {tx(lang, 'সার্ভিস বা রিপ্লেসমেন্টের সময় এই কার্ড ও ইনভয়েস সাথে আনুন।', 'Please bring this warranty card and invoice for service claims.')}
            </p>
            <div className="flex gap-2 no-print">
              <button onClick={() => window.print()} className="flex-1 h-10 rounded-xl bg-[#2563eb] text-white text-xs font-semibold flex items-center justify-center gap-1.5">
                <Printer className="w-4 h-4" />
                {tx(lang, 'কার্ড প্রিন্ট করুন', 'Print Card')}
              </button>
              <button onClick={() => setCardItem(null)} className="px-4 h-10 rounded-xl border border-slate-200 text-xs font-semibold">{tx(lang, 'বন্ধ', 'Close')}</button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-2xl">
            <div className="flex justify-between">
              <h2 className="font-bold text-[16px]">{tx(lang, 'নতুন ওয়ারেন্টি নিবন্ধন', 'Register Warranty')}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <select
              value={form.productId}
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  productId: p?.id || '',
                  productName: p?.name || form.productName,
                  expiryDate: p && p.warrantyMonths > 0 ? addMonthsIso(form.purchaseDate, p.warrantyMonths) : form.expiryDate,
                });
              }}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
            >
              <option value="">{tx(lang, 'পণ্য তালিকা থেকে বাছাই করুন', 'Choose from products')}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <input required placeholder={tx(lang, 'পণ্যের নাম *', 'Product Name *')} value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="grid grid-cols-2 gap-2.5">
              <input required placeholder={tx(lang, 'সিরিয়াল নম্বর *', 'Serial No *')} value={form.serialNo} onChange={(e) => setForm({ ...form, serialNo: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[13px]" />
              <input placeholder={tx(lang, 'ইনভয়েস নম্বর', 'Invoice No')} value={form.invoiceNo} onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[13px]" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input required placeholder={tx(lang, 'ক্রেতার নাম *', 'Customer *')} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              <input placeholder={tx(lang, 'মোবাইল নম্বর', 'Phone')} value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-slate-500">{tx(lang, 'ক্রয়ের তারিখ', 'Purchase Date')}</label>
                <input type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">{tx(lang, 'মেয়াদ শেষ', 'Expiry Date')}</label>
                <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[6, 12, 24, 36, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setForm({ ...form, expiryDate: addMonthsIso(form.purchaseDate, m) })}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold"
                >
                  +{m} {tx(lang, 'মাস', 'mo')}
                </button>
              ))}
            </div>
            <input placeholder={tx(lang, 'মন্তব্য / সমস্যার বিবরণ', 'Notes / Issue')} value={form.issueNotes} onChange={(e) => setForm({ ...form, issueNotes: e.target.value })} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-xs font-semibold">{tx(lang, 'সংরক্ষণ করুন', 'Save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
