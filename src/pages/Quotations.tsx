import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  Printer,
  Copy,
  MessageCircle,
  ArrowRightCircle,
  X,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { PageId, Quotation, QuotationItem } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency, safeId, todayIsoDate } from '../utils/format';
import { copyTextSafely, formatPhoneForWhatsApp } from '../utils/exportCsv';

interface QuotationsProps {
  onNavigate?: (page: PageId) => void;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function loadQuotes(key: string): Quotation[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Quotation[]) : [];
  } catch {
    return [];
  }
}

export const Quotations: React.FC<QuotationsProps> = ({ onNavigate }) => {
  const { user, lang, settings, products, customers, createInvoice, logCustomAction, notify } = useShop();
  const currency = settings.currency || '৳';
  const uid = user?.uid || 'local';
  const storageKey = `an_electric_quotes_${uid}`;

  const [quotes, setQuotes] = useState<Quotation[]>(() => loadQuotes(storageKey));
  const [search, setSearch] = useState('');
  const [builderOpen, setBuilderOpen] = useState(false);
  const [viewing, setViewing] = useState<Quotation | null>(null);
  const [converting, setConverting] = useState<string | null>(null);

  // Builder state
  const [projectTitle, setProjectTitle] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [labourCharge, setLabourCharge] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [taxPct, setTaxPct] = useState(String(settings.taxRate || 0));
  const [validDays, setValidDays] = useState('15');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<QuotationItem[]>([]);
  const [prodPickId, setProdPickId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualUnit, setManualUnit] = useState('Pcs');
  const [manualPrice, setManualPrice] = useState('');

  useEffect(() => {
    setQuotes(loadQuotes(storageKey));
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(quotes));
    } catch {
      // ignore storage errors
    }
  }, [storageKey, quotes]);

  const subtotal = useMemo(() => items.reduce((s, it) => s + it.total, 0), [items]);
  const labourNum = Math.max(0, Number(labourCharge) || 0);
  const discNum = Math.max(0, Number(discount) || 0);
  const taxNum = Math.round(((Math.max(0, subtotal + labourNum - discNum)) * (Number(taxPct) || 0)) / 100);
  const grandTotal = Math.max(0, subtotal + labourNum - discNum + taxNum);

  const filteredQuotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? quotes.filter(
          (item) =>
            item.quoteNo.toLowerCase().includes(q) ||
            item.customerName.toLowerCase().includes(q) ||
            item.projectTitle.toLowerCase().includes(q)
        )
      : quotes;
  }, [quotes, search]);

  const openNewBuilder = () => {
    setProjectTitle(tx(lang, 'নতুন ওয়্যারিং / ইলেকট্রিক এস্টিমেট', 'House Wiring Estimate'));
    setCustomerId('');
    setCustomerName('');
    setCustomerPhone('');
    setLabourCharge('0');
    setDiscount('0');
    setTaxPct(String(settings.taxRate || 0));
    setValidDays('15');
    setNotes('');
    setItems([]);
    setBuilderOpen(true);
  };

  const addProductItem = () => {
    const prod = products.find((p) => p.id === prodPickId);
    if (!prod) return;
    setItems((prev) => {
      const existing = prev.find((x) => x.productId === prod.id);
      if (existing) {
        return prev.map((x) =>
          x.productId === prod.id ? { ...x, qty: x.qty + 1, total: (x.qty + 1) * x.unitPrice } : x
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          unit: prod.unit || 'Pcs',
          qty: 1,
          unitPrice: prod.salePrice,
          purchasePrice: prod.purchasePrice,
          total: prod.salePrice,
        },
      ];
    });
    setProdPickId('');
  };

  const addManualItem = () => {
    const price = Math.max(0, Number(manualPrice) || 0);
    if (!manualName.trim() || price <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        productId: `custom_${safeId('itm')}`,
        name: manualName.trim(),
        sku: 'CUSTOM',
        unit: manualUnit || 'Pcs',
        qty: 1,
        unitPrice: price,
        purchasePrice: 0,
        total: price,
      },
    ]);
    setManualName('');
    setManualPrice('');
  };

  const applyTemplate = (preset: '1room' | '3room' | 'shop') => {
    const samples: Array<{ name: string; unit: string; qty: number; price: number }> =
      preset === '1room'
        ? [
            { name: '1.5 rm BYM Cable (Coil)', unit: 'Coil', qty: 1, price: 3200 },
            { name: 'LED Tube / Panel Light 18W', unit: 'Pcs', qty: 2, price: 450 },
            { name: 'Ceiling Fan 56"', unit: 'Pcs', qty: 1, price: 3600 },
            { name: 'Gang Switch Board (6-Gang)', unit: 'Set', qty: 2, price: 520 },
            { name: 'PVC Pipe & Accessories', unit: 'Set', qty: 1, price: 900 },
          ]
        : preset === '3room'
          ? [
              { name: '1.5 rm & 2.5 rm BYM Cable', unit: 'Coil', qty: 4, price: 3400 },
              { name: 'LED Panel Light 18W', unit: 'Pcs', qty: 9, price: 420 },
              { name: 'Ceiling Fan 56"', unit: 'Pcs', qty: 3, price: 3600 },
              { name: 'MCB Distribution Board (DB Box)', unit: 'Set', qty: 1, price: 2800 },
              { name: 'Modular Gang Switch Set', unit: 'Set', qty: 8, price: 550 },
              { name: 'Conduit Pipe, Bend & Tape', unit: 'Set', qty: 1, price: 3200 },
            ]
          : [
              { name: 'LED Track / Spotlight 20W', unit: 'Pcs', qty: 8, price: 650 },
              { name: 'LED Panel Light 24W', unit: 'Pcs', qty: 6, price: 580 },
              { name: '2.5 rm Main Cable', unit: 'Coil', qty: 2, price: 4400 },
              { name: 'Circuit Breaker & DB Box', unit: 'Set', qty: 1, price: 2400 },
              { name: 'Multi-Socket & Switch Board', unit: 'Set', qty: 4, price: 600 },
            ];
    setItems(
      samples.map((s) => ({
        productId: `custom_${safeId('tpl')}`,
        name: s.name,
        sku: 'EST',
        unit: s.unit,
        qty: s.qty,
        unitPrice: s.price,
        purchasePrice: 0,
        total: s.qty * s.price,
      }))
    );
    setLabourCharge(preset === '3room' ? '8500' : preset === 'shop' ? '3500' : '2000');
    setProjectTitle(
      preset === '3room'
        ? tx(lang, '৩ রুম ফ্ল্যাট সম্পূর্ণ ওয়্যারিং', '3-Room Flat Complete Wiring')
        : preset === 'shop'
          ? tx(lang, 'দোকান / শোরুম লাইটিং সেটআপ', 'Shop / Showroom Lighting Setup')
          : tx(lang, '১ রুম বেসিক ওয়্যারিং', '1-Room Basic Wiring')
    );
  };

  const handleSaveQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      notify(tx(lang, 'কমপক্ষে একটি আইটেম যোগ করুন।', 'Add at least one item.'), 'error');
      return;
    }
    const cust = customers.find((c) => c.id === customerId);
    const qNo = `QT-${Math.floor(1000 + Math.random() * 9000)}`;
    const next: Quotation = {
      id: safeId('qt'),
      quoteNo: qNo,
      customerId: cust?.id || '',
      customerName: customerName.trim() || cust?.name || tx(lang, 'সাধারণ ক্রেতা', 'Walk-in Client'),
      customerPhone: customerPhone.trim() || cust?.phone || '',
      projectTitle: projectTitle.trim() || tx(lang, 'ইলেকট্রিক এস্টিমেট', 'Electrical Estimate'),
      items,
      subtotal,
      labourCharge: labourNum,
      discount: discNum,
      tax: taxNum,
      total: grandTotal,
      validUntil: addDaysIso(Math.max(1, Number(validDays) || 15)),
      status: 'draft',
      notes: notes.trim(),
      createdAtIso: todayIsoDate(),
    };
    setQuotes((prev) => [next, ...prev]);
    await logCustomAction('নতুন কোটেসন তৈরি', 'system', qNo, `${next.customerName} — ${currency}${grandTotal}`);
    notify(tx(lang, 'কোটেসন সফলভাবে তৈরি হয়েছে!', 'Quotation saved!'));
    setBuilderOpen(false);
    setViewing(next);
  };

  const handleConvertToInvoice = async (qt: Quotation) => {
    if (qt.status === 'converted') return;
    setConverting(qt.id);
    try {
      const invItems = [...qt.items];
      if (qt.labourCharge > 0) {
        invItems.push({
          productId: `custom_labour_${safeId('lb')}`,
          name: tx(lang, 'মজুরি / ওয়্যারিং চার্জ', 'Labour / Wiring Charge'),
          sku: 'LABOUR',
          unit: 'Job',
          qty: 1,
          unitPrice: qt.labourCharge,
          purchasePrice: 0,
          total: qt.labourCharge,
        });
      }
      const created = await createInvoice({
        customerId: qt.customerId,
        customerName: qt.customerName,
        customerPhone: qt.customerPhone,
        items: invItems,
        subtotal: qt.subtotal + qt.labourCharge,
        discount: qt.discount,
        tax: qt.tax,
        total: qt.total,
        paidAmount: 0,
        dueAmount: qt.total,
        paymentMethod: 'due',
        notes: `Converted from ${qt.quoteNo} (${qt.projectTitle})`,
      });
      setQuotes((prev) =>
        prev.map((q) =>
          q.id === qt.id ? { ...q, status: 'converted', convertedInvoiceNo: created.invoiceNo } : q
        )
      );
      if (viewing?.id === qt.id) {
        setViewing({ ...qt, status: 'converted', convertedInvoiceNo: created.invoiceNo });
      }
      notify(
        tx(lang, `ইনভয়েস ${created.invoiceNo} তৈরি হয়েছে!`, `Converted to invoice ${created.invoiceNo}!`)
      );
      if (onNavigate) onNavigate('invoices');
    } catch {
      notify(tx(lang, 'ইনভয়েসে রূপান্তর ব্যর্থ হয়েছে।', 'Failed to convert quotation.'), 'error');
    } finally {
      setConverting(null);
    }
  };

  const buildShareText = (qt: Quotation) =>
    [
      `${settings.name} — ${tx(lang, 'কোটেসন / এস্টিমেট', 'Quotation / Estimate')}`,
      `${tx(lang, 'নম্বর', 'No')}: ${qt.quoteNo} | ${tx(lang, 'মেয়াদ', 'Valid Until')}: ${qt.validUntil}`,
      `${tx(lang, 'ক্রেতা', 'Client')}: ${qt.customerName} (${qt.projectTitle})`,
      '---',
      ...qt.items.map((it) => `• ${it.name} × ${it.qty} ${it.unit} = ${currency}${it.total}`),
      qt.labourCharge > 0 ? `• ${tx(lang, 'মজুরি চার্জ', 'Labour')}: ${currency}${qt.labourCharge}` : '',
      qt.discount > 0 ? `${tx(lang, 'ছাড়', 'Discount')}: -${currency}${qt.discount}` : '',
      `${tx(lang, 'সর্বমোট আনুমানিক খরচ', 'Grand Total')}: ${currency}${qt.total}`,
    ]
      .filter(Boolean)
      .join('\n');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#2563eb]" />
            {tx(lang, 'কোটেসন ও এস্টিমেট মেকার', 'Quotations & House Wiring Estimates')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'বাসা বা প্রজেক্টের বাজেট তৈরি করে প্রিন্ট/WhatsApp করুন ও এক ক্লিকে ইনভয়েসে রূপান্তর করুন।',
              'Build project estimates, share via WhatsApp/print, and convert to real invoices in one click.'
            )}
          </p>
        </div>
        <button
          onClick={openNewBuilder}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold"
        >
          <Plus className="w-4 h-4" />
          {tx(lang, 'নতুন কোটেসন তৈরি', 'New Quotation')}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 no-print">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট কোটেসন', 'Total Quotes')}</div>
          <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{quotes.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট আনুমানিক মূল্য', 'Total Pipeline')}</div>
          <div className="text-[20px] font-bold text-[#2563eb] tabular-nums mt-0.5">
            {formatCurrency(quotes.reduce((s, q) => s + q.total, 0), lang, currency)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'ইনভয়েসে রূপান্তরিত', 'Converted')}</div>
          <div className="text-[22px] font-bold text-emerald-600 tabular-nums mt-0.5">
            {quotes.filter((q) => q.status === 'converted').length}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'অপেক্ষমান (Draft)', 'Open Estimates')}</div>
          <div className="text-[22px] font-bold text-amber-500 tabular-nums mt-0.5">
            {quotes.filter((q) => q.status !== 'converted').length}
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 no-print">
        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx(lang, 'কোটেসন নম্বর, প্রজেক্ট বা ক্রেতার নাম...', 'Search quote no, project or client...')}
            className="w-full bg-transparent text-[13px] focus:outline-none"
          />
        </div>
      </div>

      {/* List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs no-print">
        {filteredQuotes.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <FileSpreadsheet className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">{tx(lang, 'কোনো কোটেসন তৈরি করা হয়নি', 'No quotations yet')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[12px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{tx(lang, 'কোটেসন', 'Quote')}</th>
                  <th className="py-3 px-4">{tx(lang, 'ক্রেতা ও প্রজেক্ট', 'Client & Project')}</th>
                  <th className="py-3 px-4">{tx(lang, 'মেয়াদ', 'Valid Until')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'মোট বাজেট', 'Total')}</th>
                  <th className="py-3 px-4">{tx(lang, 'অবস্থা', 'Status')}</th>
                  <th className="py-3 px-4 text-right">{tx(lang, 'কাজ', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
                {filteredQuotes.map((qt) => (
                  <tr key={qt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-semibold text-[#2563eb]">{qt.quoteNo}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{qt.customerName}</div>
                      <div className="text-[11.5px] text-slate-500">{qt.projectTitle}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-500 tabular-nums">{qt.validUntil}</td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums">{formatCurrency(qt.total, lang, currency)}</td>
                    <td className="py-3 px-4">
                      {qt.status === 'converted' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11.5px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          {qt.convertedInvoiceNo || tx(lang, 'রূপান্তরিত', 'Converted')}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 text-[11.5px] font-semibold">
                          {tx(lang, 'খসড়া (Draft)', 'Draft')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => setViewing(qt)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563eb] hover:bg-blue-50 dark:hover:bg-blue-950/40 mr-1"
                        title={tx(lang, 'প্রিন্ট / দেখুন', 'View / Print')}
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      {qt.status !== 'converted' && (
                        <button
                          disabled={converting === qt.id}
                          onClick={() => handleConvertToInvoice(qt)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mr-1"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" />
                          {tx(lang, 'ইনভয়েস করুন', 'Convert')}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setQuotes((prev) => prev.filter((x) => x.id !== qt.id));
                          notify(tx(lang, 'কোটেসন মুছে ফেলা হয়েছে।', 'Quotation deleted.'));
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

      {/* Builder Modal */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 no-print">
          <form
            onSubmit={handleSaveQuotation}
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold">{tx(lang, 'নতুন কোটেসন / ওয়্যারিং এস্টিমেট', 'New Quotation / Estimate')}</h2>
              <button type="button" onClick={() => setBuilderOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            {/* Quick House Wiring Templates */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[12px] font-medium text-slate-500">{tx(lang, 'রেডি টেমপ্লেট:', 'Quick Templates:')}</span>
              <button type="button" onClick={() => applyTemplate('1room')} className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#2563eb] text-[11.5px] font-semibold">
                {tx(lang, '১ রুম ওয়্যারিং', '1-Room Wiring')}
              </button>
              <button type="button" onClick={() => applyTemplate('3room')} className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#2563eb] text-[11.5px] font-semibold">
                {tx(lang, '৩ রুম ফ্ল্যাট', '3-Room Flat')}
              </button>
              <button type="button" onClick={() => applyTemplate('shop')} className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#2563eb] text-[11.5px] font-semibold">
                {tx(lang, 'দোকান লাইটিং', 'Shop Lighting')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder={tx(lang, 'প্রজেক্টের শিরোনাম *', 'Project Title *')}
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              />
              <select
                value={customerId}
                onChange={(e) => {
                  const cust = customers.find((c) => c.id === e.target.value);
                  setCustomerId(e.target.value);
                  if (cust) {
                    setCustomerName(cust.name);
                    setCustomerPhone(cust.phone || '');
                  }
                }}
                className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
              >
                <option value="">{tx(lang, '-- ক্রেতা নির্বাচন (ঐচ্ছিক) --', '-- Pick saved customer --')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                ))}
              </select>
              <input placeholder={tx(lang, 'ক্রেতার নাম', 'Client Name')} value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              <input placeholder={tx(lang, 'মোবাইল নম্বর', 'Phone')} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />
              <input type="number" min="1" placeholder={tx(lang, 'মেয়াদ (দিন)', 'Validity (days)')} value={validDays} onChange={(e) => setValidDays(e.target.value)} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px] tabular-nums" />
            </div>

            {/* Add Product or Custom Line */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2.5 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex flex-col sm:flex-row gap-2">
                <select value={prodPickId} onChange={(e) => setProdPickId(e.target.value)} className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px]">
                  <option value="">{tx(lang, 'স্টক থেকে পণ্য বাছুন...', 'Select product from stock...')}</option>
                  {products.slice(0, 250).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({currency}{p.salePrice})</option>
                  ))}
                </select>
                <button type="button" onClick={addProductItem} className="h-9 px-4 rounded-lg bg-[#2563eb] text-white text-[12.5px] font-semibold">
                  + {tx(lang, 'পণ্য যোগ', 'Add Item')}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input placeholder={tx(lang, 'অথবা কাস্টম আইটেমের নাম...', 'Or custom item name...')} value={manualName} onChange={(e) => setManualName(e.target.value)} className="sm:col-span-6 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px]" />
                <input placeholder={tx(lang, 'ইউনিট', 'Unit')} value={manualUnit} onChange={(e) => setManualUnit(e.target.value)} className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px]" />
                <input type="number" min="0" placeholder={tx(lang, 'দর (৳)', 'Price')} value={manualPrice} onChange={(e) => setManualPrice(e.target.value)} className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] tabular-nums" />
                <button type="button" onClick={addManualItem} className="sm:col-span-2 h-9 px-3 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-[12px] font-semibold">
                  + {tx(lang, 'যোগ', 'Add')}
                </button>
              </div>
            </div>

            {/* Line Items Table */}
            {items.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-[12.5px]">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500">
                    <tr>
                      <th className="py-2 px-3 text-left">{tx(lang, 'আইটেম', 'Item')}</th>
                      <th className="py-2 px-2 w-20 text-center">{tx(lang, 'সংখ্যা', 'Qty')}</th>
                      <th className="py-2 px-2 w-28 text-right">{tx(lang, 'দর', 'Rate')}</th>
                      <th className="py-2 px-3 text-right">{tx(lang, 'মোট', 'Total')}</th>
                      <th className="py-2 px-2 w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium">{it.name} <span className="text-[11px] text-slate-400">({it.unit})</span></td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="1"
                            value={it.qty}
                            onChange={(e) => {
                              const qty = Math.max(1, Number(e.target.value) || 1);
                              setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, qty, total: qty * x.unitPrice } : x)));
                            }}
                            className="w-full h-8 px-1.5 text-center rounded-md border border-slate-200 dark:border-slate-700 bg-transparent tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={it.unitPrice}
                            onChange={(e) => {
                              const price = Math.max(0, Number(e.target.value) || 0);
                              setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, unitPrice: price, total: x.qty * price } : x)));
                            }}
                            className="w-full h-8 px-1.5 text-right rounded-md border border-slate-200 dark:border-slate-700 bg-transparent tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-3 text-right font-bold tabular-nums">{formatCurrency(it.total, lang, currency)}</td>
                        <td className="py-2 px-2 text-center">
                          <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-600">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">{tx(lang, 'মজুরি / ওয়্যারিং চার্জ (৳)', 'Labour Charge')}</label>
                <input type="number" min="0" value={labourCharge} onChange={(e) => setLabourCharge(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">{tx(lang, 'ছাড় / ডিসকাউন্ট (৳)', 'Discount')}</label>
                <input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-slate-500 mb-1">{tx(lang, 'ভ্যাট (%)', 'Tax (%)')}</label>
                <input type="number" min="0" max="100" step="any" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]" />
              </div>
            </div>

            <input placeholder={tx(lang, 'নোট / শর্তাবলী (ঐচ্ছিক)', 'Notes / Terms')} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]" />

            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50 flex items-center justify-between">
              <span className="font-semibold text-[14px] text-slate-700 dark:text-slate-200">{tx(lang, 'সর্বমোট আনুমানিক বাজেট:', 'Estimated Grand Total:')}</span>
              <span className="text-[22px] font-extrabold text-[#2563eb] tabular-nums">{formatCurrency(grandTotal, lang, currency)}</span>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBuilderOpen(false)} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px] font-medium">{tx(lang, 'বাতিল', 'Cancel')}</button>
              <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#ff6600] text-white text-[13px] font-semibold hover:bg-[#e65c00]">
                {tx(lang, 'কোটেসন সংরক্ষণ করুন', 'Save Quotation')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Quotation Preview Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 print-card">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">{settings.name}</h2>
                <p className="text-xs text-slate-500">{settings.address} · {settings.phone}</p>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-[#ff6600] uppercase tracking-wide">{tx(lang, 'কোটেসন / এস্টিমেট', 'QUOTATION')}</div>
                <div className="font-mono text-xs text-slate-600">{viewing.quoteNo}</div>
                <div className="text-[11px] text-slate-400">{tx(lang, 'মেয়াদ', 'Valid')}: {viewing.validUntil}</div>
              </div>
            </div>

            <div className="text-xs flex flex-wrap justify-between gap-2 bg-slate-50 rounded-xl p-3">
              <div><strong>{tx(lang, 'ক্রেতা:', 'Client:')}</strong> {viewing.customerName} {viewing.customerPhone ? `(${viewing.customerPhone})` : ''}</div>
              <div><strong>{tx(lang, 'প্রজেক্ট:', 'Project:')}</strong> {viewing.projectTitle}</div>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 text-left">{tx(lang, 'বিবরণ', 'Item')}</th>
                  <th className="py-2 text-center">{tx(lang, 'পরিমাণ', 'Qty')}</th>
                  <th className="py-2 text-right">{tx(lang, 'দর', 'Rate')}</th>
                  <th className="py-2 text-right">{tx(lang, 'মোট', 'Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewing.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2">{it.name}</td>
                    <td className="py-2 text-center tabular-nums">{it.qty} {it.unit}</td>
                    <td className="py-2 text-right tabular-nums">{formatCurrency(it.unitPrice, lang, currency)}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">{formatCurrency(it.total, lang, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-3 text-xs space-y-1 max-w-xs ml-auto tabular-nums">
              <div className="flex justify-between"><span>{tx(lang, 'পণ্যের মূল্য', 'Subtotal')}</span><span>{formatCurrency(viewing.subtotal, lang, currency)}</span></div>
              {viewing.labourCharge > 0 && (
                <div className="flex justify-between"><span>{tx(lang, 'মজুরি চার্জ', 'Labour Charge')}</span><span>{formatCurrency(viewing.labourCharge, lang, currency)}</span></div>
              )}
              {viewing.discount > 0 && (
                <div className="flex justify-between text-rose-600"><span>{tx(lang, 'ছাড়', 'Discount')}</span><span>-{formatCurrency(viewing.discount, lang, currency)}</span></div>
              )}
              {viewing.tax > 0 && (
                <div className="flex justify-between"><span>{tx(lang, 'ভ্যাট', 'Tax')}</span><span>{formatCurrency(viewing.tax, lang, currency)}</span></div>
              )}
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-200">
                <span>{tx(lang, 'সর্বমোট', 'Total')}</span>
                <span className="text-[#ff6600]">{formatCurrency(viewing.total, lang, currency)}</span>
              </div>
            </div>

            {viewing.notes && <div className="text-[11.5px] text-slate-500 bg-slate-50 p-2.5 rounded-lg">{viewing.notes}</div>}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 no-print">
              <button onClick={() => window.print()} className="h-10 rounded-xl bg-[#2563eb] text-white text-xs font-semibold flex items-center justify-center gap-1.5">
                <Printer className="w-4 h-4" />
                {tx(lang, 'প্রিন্ট', 'Print')}
              </button>
              <button
                onClick={async () => {
                  const ok = await copyTextSafely(buildShareText(viewing));
                  if (ok) notify(tx(lang, 'কোটেসন কপি হয়েছে!', 'Quotation copied!'));
                }}
                className="h-10 rounded-xl border border-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                {tx(lang, 'কপি', 'Copy')}
              </button>
              {viewing.customerPhone ? (
                <a
                  href={`https://wa.me/${formatPhoneForWhatsApp(viewing.customerPhone)}?text=${encodeURIComponent(buildShareText(viewing))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
              ) : (
                <button
                  disabled={viewing.status === 'converted' || converting === viewing.id}
                  onClick={() => handleConvertToInvoice(viewing)}
                  className="h-10 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <ArrowRightCircle className="w-4 h-4" />
                  {tx(lang, 'ইনভয়েস', 'Convert')}
                </button>
              )}
              <button onClick={() => setViewing(null)} className="h-10 rounded-xl border border-slate-200 text-xs font-semibold">
                {tx(lang, 'বন্ধ', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
