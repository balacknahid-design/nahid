import React, { useMemo, useState } from 'react';
import { Plus, ShoppingBag, CheckCircle2, X, Trash2, Search, Download, Printer, Eye } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Purchase, PurchaseItem, PurchaseStatus } from '../types';
import { tx, STATUS_LABELS } from '../data/i18n';
import { formatCurrency, formatDateTime } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

export const Purchases: React.FC = () => {
  const { lang, purchases, suppliers, products, settings, createPurchase, updatePurchaseStatus, notify } = useShop();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'received' | 'pending'>('all');
  const [viewing, setViewing] = useState<Purchase | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState<PurchaseStatus>('received');
  const [paidInput, setPaidInput] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [selProd, setSelProd] = useState('');
  const [prodQuery, setProdQuery] = useState('');
  const [selQty, setSelQty] = useState('10');
  const [selCost, setSelCost] = useState('');
  const currency = settings.currency || '৳';

  const summary = useMemo(() => ({
    count: purchases.length,
    totalSpend: purchases.reduce((s, p) => s + p.total, 0),
    pending: purchases.filter((p) => p.status === 'pending').length,
    totalDue: purchases.reduce((s, p) => s + Math.max(0, p.dueAmount), 0),
  }), [purchases]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((po) => {
      if (statusFilter !== 'all' && po.status !== statusFilter) return false;
      if (!q) return true;
      return po.poNo.toLowerCase().includes(q) || po.supplierName.toLowerCase().includes(q);
    });
  }, [purchases, search, statusFilter]);

  const filteredProducts = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    const list = q
      ? products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      : products;
    return list.slice(0, 200);
  }, [products, prodQuery]);

  const total = items.reduce((s, i) => s + i.total, 0);
  const paidAmount = paidInput === '' ? total : Math.max(0, Math.min(total, Number(paidInput) || 0));
  const dueAmount = Math.max(0, total - paidAmount);

  const addItem = () => {
    const p = products.find((x) => x.id === selProd);
    if (!p) return;
    const qty = Math.max(1, Math.floor(Number(selQty) || 1));
    const unitCost = selCost !== '' ? Math.max(0, Number(selCost) || 0) : p.purchasePrice;
    setItems((prev) => [
      ...prev.filter((i) => i.productId !== p.id),
      {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit,
        qty,
        unitCost,
        total: qty * unitCost,
      },
    ]);
    setSelProd('');
    setSelCost('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    const sup = suppliers.find((s) => s.id === supplierId);
    await createPurchase({
      supplierId: sup?.id || '',
      supplierName: sup ? sup.company || sup.name : tx(lang, 'সাধারণ সরবরাহকারী', 'General Supplier'),
      items,
      subtotal: total,
      total,
      paidAmount,
      dueAmount,
      status,
      notes,
    });
    notify(tx(lang, 'ক্রয় অর্ডার সফলভাবে সংরক্ষিত হয়েছে।', 'Purchase order saved!'));
    setModalOpen(false);
    setItems([]);
    setPaidInput('');
    setNotes('');
  };

  const handleExport = () => {
    exportToCsv(
      `purchases-${new Date().toISOString().slice(0, 10)}.csv`,
      ['PO No', 'Supplier', 'Items Count', 'Total', 'Paid', 'Due', 'Status', 'Notes'],
      filteredPurchases.map((p) => [p.poNo, p.supplierName, p.items.length, p.total, p.paidAmount, p.dueAmount, p.status, p.notes])
    );
    notify(tx(lang, 'ক্রয় অর্ডার তালিকা CSV ডাউনলোড হয়েছে!', 'Purchases exported to CSV!'));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'ক্রয় ও অর্ডার', 'Purchases & Orders')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'সরবরাহকারীর কাছ থেকে মাল ক্রয় করলে স্টক স্বয়ংক্রিয়ভাবে আপডেট হয়।', 'Stock updates automatically when purchase orders are received.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={filteredPurchases.length === 0}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            CSV
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold"
          >
            <Plus className="w-4 h-4" />
            {tx(lang, 'নতুন ক্রয় অর্ডার', 'New Purchase Order')}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট অর্ডার', 'Total Orders')}</div>
          <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{summary.count}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট ক্রয়মূল্য', 'Total Spend')}</div>
          <div className="text-[20px] font-bold text-[#2563eb] tabular-nums mt-0.5">{formatCurrency(summary.totalSpend, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'অপেক্ষমান (Pending)', 'Pending Orders')}</div>
          <div className="text-[22px] font-bold text-amber-500 tabular-nums mt-0.5">{summary.pending}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'বাকি প্রদেয়', 'Total Due')}</div>
          <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-0.5">{formatCurrency(summary.totalDue, lang, currency)}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'PO নম্বর বা সরবরাহকারী খুঁজুন...', 'Search PO number or supplier...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[12px]">
          {[
            { id: 'all' as const, label: tx(lang, 'সব', 'All') },
            { id: 'received' as const, label: tx(lang, 'গৃহীত', 'Received') },
            { id: 'pending' as const, label: tx(lang, 'অপেক্ষমান', 'Pending') },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setStatusFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                statusFilter === t.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {filteredPurchases.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো ক্রয় অর্ডার নেই', 'No matching purchase orders')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">PO #</th>
                  <th className="py-3 px-4">{tx(lang, 'সরবরাহকারী', 'Supplier')}</th>
                  <th className="py-3 px-4">{tx(lang, 'তারিখ', 'Date')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'আইটেম', 'Items')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট', 'Total')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'বাকি', 'Due')}</th>
                  <th className="py-3 px-4">{tx(lang, 'অবস্থা', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'কাজ', 'Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filteredPurchases.map((po) => {
                  const st = STATUS_LABELS[po.status] || STATUS_LABELS.pending;
                  return (
                    <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-semibold text-[#2563eb]">{po.poNo}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{po.supplierName}</td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums">{formatDateTime(po.createdAt, lang)}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-500">{po.items.length}</td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums">{formatCurrency(po.total, lang, currency)}</td>
                      <td className="py-3 px-4 text-right text-rose-600 font-semibold tabular-nums">{formatCurrency(po.dueAmount, lang, currency)}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-block text-[11.5px] font-semibold px-2 py-0.5 rounded-md ${st.cls}`}>{st[lang]}</span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setViewing(po)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563eb] mr-1"
                          title={tx(lang, 'বিস্তারিত / প্রিন্ট', 'View / Print')}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {po.status === 'pending' && (
                          <button
                            onClick={async () => {
                              await updatePurchaseStatus(po, 'received');
                              notify(tx(lang, 'মাল গ্রহণ ও স্টক আপডেট হয়েছে।', 'Order received & stock updated.'));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {tx(lang, 'মাল গ্রহণ', 'Receive')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Printable Purchase Order Detail Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" onClick={() => setViewing(null)}>
          <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 print-card" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between no-print">
              <strong className="font-mono text-sm text-[#2563eb]">{viewing.poNo}</strong>
              <button onClick={() => setViewing(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <h3 className="text-lg font-bold">{settings.name}</h3>
              <p className="text-xs text-slate-500">{tx(lang, 'ক্রয় অর্ডার (Purchase Order)', 'Purchase Order')}</p>
            </div>
            <div className="text-xs space-y-1">
              <div>{tx(lang, 'সরবরাহকারী', 'Supplier')}: <strong>{viewing.supplierName}</strong></div>
              <div>{tx(lang, 'তারিখ', 'Date')}: {formatDateTime(viewing.createdAt, lang)}</div>
            </div>
            <table className="w-full text-xs border-y border-dashed border-slate-300">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200">
                  <th className="py-1.5 text-left">{tx(lang, 'পণ্য', 'Item')}</th>
                  <th className="py-1.5 text-center">{tx(lang, 'পরিমাণ', 'Qty')}</th>
                  <th className="py-1.5 text-right">{tx(lang, 'দর', 'Cost')}</th>
                  <th className="py-1.5 text-right">{tx(lang, 'মোট', 'Total')}</th>
                </tr>
              </thead>
              <tbody>
                {viewing.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5">{it.name}</td>
                    <td className="py-1.5 text-center tabular-nums">{it.qty}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatCurrency(it.unitCost, lang, currency)}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatCurrency(it.total, lang, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-xs space-y-1 tabular-nums">
              <div className="flex justify-between font-bold text-sm"><span>{tx(lang, 'সর্বমোট', 'Total')}</span><span>{formatCurrency(viewing.total, lang, currency)}</span></div>
              <div className="flex justify-between"><span>{tx(lang, 'পরিশোধিত', 'Paid')}</span><span>{formatCurrency(viewing.paidAmount, lang, currency)}</span></div>
              <div className="flex justify-between text-rose-600 font-semibold"><span>{tx(lang, 'বাকি', 'Due')}</span><span>{formatCurrency(viewing.dueAmount, lang, currency)}</span></div>
            </div>
            <div className="flex gap-2 no-print">
              <button onClick={() => window.print()} className="flex-1 h-10 rounded-xl bg-[#2563eb] text-white text-xs font-semibold flex items-center justify-center gap-1.5">
                <Printer className="w-4 h-4" />
                {tx(lang, 'প্রিন্ট করুন', 'Print PO')}
              </button>
              <button onClick={() => setViewing(null)} className="px-4 h-10 rounded-xl border border-slate-200 text-xs font-semibold">{tx(lang, 'বন্ধ', 'Close')}</button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between">
              <h2 className="font-bold text-[16px]">{tx(lang, 'নতুন ক্রয় অর্ডার', 'New Purchase Order')}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
                <option value="">{tx(lang, 'সরবরাহকারী নির্বাচন', 'Select supplier')}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.company || s.name}</option>
                ))}
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value as PurchaseStatus)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]">
                <option value="received">{tx(lang, 'গৃহীত (স্টকে যোগ হবে)', 'Received (adds stock)')}</option>
                <option value="pending">{tx(lang, 'অপেক্ষমান (Pending)', 'Pending')}</option>
              </select>
            </div>
            <div className="space-y-2">
              <input
                value={prodQuery}
                onChange={(e) => setProdQuery(e.target.value)}
                placeholder={tx(lang, 'পণ্য ফিল্টার (নাম বা SKU)...', 'Filter product (name or SKU)...')}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12.5px]"
              />
              <div className="flex flex-wrap gap-2">
                <select
                  value={selProd}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelProd(id);
                    const found = products.find((p) => p.id === id);
                    setSelCost(found ? String(found.purchasePrice) : '');
                  }}
                  className="flex-1 min-w-[160px] h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
                >
                  <option value="">{tx(lang, 'পণ্য নির্বাচন করুন', 'Select product')}</option>
                  {filteredProducts.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
                <input type="number" min="1" max="10000000" value={selQty} onChange={(e) => setSelQty(e.target.value)} placeholder="Qty" className="w-20 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
                <input type="number" min="0" step="any" value={selCost} onChange={(e) => setSelCost(e.target.value)} placeholder={tx(lang, 'দর', 'Cost')} className="w-24 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
                <button type="button" onClick={addItem} className="px-3.5 h-10 rounded-xl bg-[#2563eb] text-white text-xs font-semibold">
                  {tx(lang, 'যোগ', 'Add')}
                </button>
              </div>
            </div>
            {items.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
                {items.map((it) => (
                  <div key={it.productId} className="py-2 flex items-center justify-between text-[13px] gap-2">
                    <span className="truncate flex-1">{it.name} × {it.qty} (@{currency}{it.unitCost})</span>
                    <span className="font-bold tabular-nums">{formatCurrency(it.total, lang, currency)}</span>
                    <button type="button" onClick={() => setItems((p) => p.filter((x) => x.productId !== it.productId))} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                <div className="text-[11px] text-slate-400">{tx(lang, 'মোট বিল', 'Total')}</div>
                <div className="font-bold tabular-nums">{formatCurrency(total, lang, currency)}</div>
              </div>
              <input type="number" min="0" placeholder={`${tx(lang, 'জমা', 'Paid')} (${total})`} value={paidInput} onChange={(e) => setPaidInput(e.target.value)} className="h-12 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums" />
            </div>
            <input placeholder={tx(lang, 'নোট', 'Notes')} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" disabled={items.length === 0} className="px-5 py-2 rounded-xl bg-[#ff6600] text-white text-xs font-semibold disabled:opacity-50">{tx(lang, 'সংরক্ষণ করুন', 'Save PO')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
