import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
  X,
  PauseCircle,
  PlayCircle,
  Eye,
  EyeOff,
  Copy,
  MessageCircle,
  ScanBarcode,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Invoice, InvoiceItem, PaymentMethod, Product } from '../types';
import { tx, PAYMENT_LABELS } from '../data/i18n';
import { formatCurrency, formatTodayBanner } from '../utils/format';
import { copyTextSafely, formatPhoneForWhatsApp } from '../utils/exportCsv';

interface HeldCart {
  id: string;
  label: string;
  items: InvoiceItem[];
  customerId: string;
  walkinName: string;
  walkinPhone: string;
  discount: string;
  discountType: 'flat' | 'percent';
  savedAt: string;
}

const HELD_CARTS_KEY = 'an_electric_held_carts_v1';

export const POS: React.FC = () => {
  const { lang, products, categories, customers, settings, createInvoice, notify } = useShop();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [priceMode, setPriceMode] = useState<'retail' | 'wholesale'>('retail');
  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [customerId, setCustomerId] = useState('');
  const [walkinName, setWalkinName] = useState('');
  const [walkinPhone, setWalkinPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidInput, setPaidInput] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<Invoice | null>(null);
  const [receiptMode, setReceiptMode] = useState<'thermal' | 'a4'>('thermal');
  const [showProfit, setShowProfit] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>(() => {
    try {
      const raw = localStorage.getItem(HELD_CARTS_KEY);
      return raw ? (JSON.parse(raw) as HeldCart[]) : [];
    } catch {
      return [];
    }
  });
  const searchRef = useRef<HTMLInputElement>(null);
  const currency = settings.currency || '৳';

  useEffect(() => {
    try {
      localStorage.setItem(HELD_CARTS_KEY, JSON.stringify(heldCarts));
    } catch {
      // ignore storage errors
    }
  }, [heldCarts]);

  const catalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, search, catFilter]);

  const visibleCatalog = useMemo(() => catalog.slice(0, visibleLimit), [catalog, visibleLimit]);

  const addToCart = (p: Product) => {
    if (p.stock <= 0) {
      notify(tx(lang, 'এই পণ্যটির স্টক শেষ!', 'This product is out of stock!'), 'error');
      return;
    }
    const unitPrice = priceMode === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.salePrice;
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === p.id);
      if (idx >= 0) {
        const next = [...prev];
        if (next[idx].qty >= p.stock) {
          notify(tx(lang, 'স্টকের চেয়ে বেশি নেওয়া যাবে না।', 'Cannot exceed available stock.'), 'error');
          return prev;
        }
        next[idx] = {
          ...next[idx],
          qty: next[idx].qty + 1,
          total: (next[idx].qty + 1) * next[idx].unitPrice,
        };
        return next;
      }
      if (prev.length >= 50) return prev;
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          qty: 1,
          unitPrice,
          purchasePrice: p.purchasePrice,
          total: unitPrice,
        },
      ];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.productId !== productId) return i;
          const nextQty = i.qty + delta;
          if (nextQty <= 0) return null;
          if (prod && nextQty > prod.stock) return i;
          return { ...i, qty: nextQty, total: nextQty * i.unitPrice };
        })
        .filter(Boolean) as InvoiceItem[]
    );
  };

  const setExactQty = (productId: string, rawVal: string) => {
    const n = Math.floor(Number(rawVal) || 0);
    if (n <= 0) return;
    const prod = products.find((p) => p.id === productId);
    const clamped = prod ? Math.min(n, prod.stock) : n;
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, qty: clamped, total: clamped * i.unitPrice } : i
      )
    );
  };

  const setUnitPrice = (productId: string, rawVal: string) => {
    const n = Math.max(0, Number(rawVal) || 0);
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, unitPrice: n, total: i.qty * n } : i
      )
    );
  };

  const subtotal = cart.reduce((s, i) => s + i.total, 0);
  const rawDisc = Math.max(0, Number(discount) || 0);
  const discNum =
    discountType === 'percent'
      ? Math.round(Math.min(subtotal, (subtotal * Math.min(100, rawDisc)) / 100))
      : Math.min(subtotal, rawDisc);
  const taxNum = Math.round(((subtotal - discNum) * (settings.taxRate || 0)) / 100);
  const grandTotal = Math.max(0, subtotal - discNum + taxNum);
  const tenderNum = paidInput === '' ? grandTotal : Math.max(0, Number(paidInput) || 0);
  const paidAmount = paymentMethod === 'due' ? 0 : Math.min(grandTotal, tenderNum);
  const dueAmount = Math.max(0, grandTotal - paidAmount);
  const changeReturn = paymentMethod === 'due' ? 0 : Math.max(0, tenderNum - grandTotal);

  const estimatedCost = cart.reduce((s, i) => s + (i.purchasePrice || 0) * i.qty, 0);
  const estimatedProfit = grandTotal - taxNum - estimatedCost;

  const holdCurrentCart = () => {
    if (cart.length === 0) return;
    if (heldCarts.length >= 5) {
      notify(tx(lang, 'সর্বোচ্চ ৫টি কার্ট হোল্ড করা যাবে।', 'Maximum 5 held carts allowed.'), 'error');
      return;
    }
    const cust = customers.find((c) => c.id === customerId);
    const label = cust?.name || walkinName.trim() || tx(lang, `হোল্ড #${heldCarts.length + 1}`, `Hold #${heldCarts.length + 1}`);
    const entry: HeldCart = {
      id: `hold-${Date.now()}`,
      label,
      items: cart,
      customerId,
      walkinName,
      walkinPhone,
      discount,
      discountType,
      savedAt: new Date().toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setHeldCarts((prev) => [entry, ...prev]);
    setCart([]);
    setCustomerId('');
    setWalkinName('');
    setWalkinPhone('');
    setDiscount('0');
    setPaidInput('');
    notify(tx(lang, `"${label}" কার্ট হোল্ড করা হয়েছে।`, `Cart "${label}" parked.`));
  };

  const recallCart = (hc: HeldCart) => {
    setCart(hc.items);
    setCustomerId(hc.customerId);
    setWalkinName(hc.walkinName);
    setWalkinPhone(hc.walkinPhone);
    setDiscount(hc.discount);
    setDiscountType(hc.discountType);
    setHeldCarts((prev) => prev.filter((x) => x.id !== hc.id));
    notify(tx(lang, `"${hc.label}" কার্ট ফিরিয়ে আনা হয়েছে।`, `Restored "${hc.label}".`));
  };

  const handleCheckout = async () => {
    if (cart.length === 0 || submitting) {
      if (cart.length === 0) {
        notify(tx(lang, 'কার্টে অন্তত একটি পণ্য যোগ করুন।', 'Add at least one item to the cart.'), 'error');
      }
      return;
    }
    const cust = customers.find((c) => c.id === customerId);
    setSubmitting(true);
    try {
      const inv = await createInvoice({
        customerId: cust?.id || '',
        customerName: cust?.name || walkinName.trim() || tx(lang, 'সাধারণ ক্রেতা', 'Walk-in Customer'),
        customerPhone: cust?.phone || walkinPhone.trim(),
        items: cart,
        subtotal,
        discount: discNum,
        tax: taxNum,
        total: grandTotal,
        paidAmount,
        dueAmount,
        paymentMethod,
        notes,
      });
      setReceipt(inv);
      setCart([]);
      setDiscount('0');
      setPaidInput('');
      setNotes('');
      setWalkinName('');
      setWalkinPhone('');
      notify(tx(lang, `ইনভয়েস ${inv.invoiceNo} তৈরি হয়েছে!`, `Invoice ${inv.invoiceNo} created!`));
    } catch {
      notify(tx(lang, 'বিল তৈরি করতে সমস্যা হয়েছে।', 'Failed to create invoice.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Ctrl+Enter instant checkout shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && cart.length > 0 && !receipt) {
        e.preventDefault();
        void handleCheckout();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const buildReceiptText = (inv: Invoice): string => {
    const lines = [
      `${settings.name}`,
      settings.address || '',
      `${tx(lang, 'ইনভয়েস', 'Invoice')}: ${inv.invoiceNo}`,
      `${tx(lang, 'ক্রেতা', 'Customer')}: ${inv.customerName}`,
      '----------------',
      ...inv.items.map((i) => `${i.name} × ${i.qty} = ${currency}${i.total}`),
      '----------------',
      `${tx(lang, 'মোট', 'Total')}: ${currency}${inv.total}`,
      `${tx(lang, 'জমা', 'Paid')}: ${currency}${inv.paidAmount}`,
    ];
    if (inv.dueAmount > 0) lines.push(`${tx(lang, 'বাকি', 'Due')}: ${currency}${inv.dueAmount}`);
    if (settings.footerText) lines.push(settings.footerText);
    return lines.filter(Boolean).join('\n');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left Catalog */}
      <div className="xl:col-span-7 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'পস বিলিং (POS)', 'POS Billing')}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            {heldCarts.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {heldCarts.map((hc) => (
                  <button
                    key={hc.id}
                    type="button"
                    onClick={() => recallCart(hc)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11.5px] font-semibold"
                    title={tx(lang, 'হোল্ড করা কার্ট খুলুন', 'Restore parked cart')}
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>{hc.label} ({hc.items.length})</span>
                  </button>
                ))}
              </div>
            )}
            <div className="inline-flex items-center bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl text-[12px]">
              <button
                onClick={() => setPriceMode('retail')}
                className={`px-3 py-1 rounded-lg font-semibold ${
                  priceMode === 'retail' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tx(lang, 'খুচরা মূল্য', 'Retail')}
              </button>
              <button
                onClick={() => setPriceMode('wholesale')}
                className={`px-3 py-1 rounded-lg font-semibold ${
                  priceMode === 'wholesale' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tx(lang, 'পাইকারি মূল্য', 'Wholesale')}
              </button>
            </div>
          </div>
        </div>

        {/* Search & Barcode Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-wrap gap-2">
          <div className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(60);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  const q = search.trim().toLowerCase();
                  const exact = products.find(
                    (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q
                  );
                  if (exact) {
                    addToCart(exact);
                    setSearch('');
                    notify(tx(lang, `কার্টে যুক্ত হয়েছে: ${exact.name}`, `Added: ${exact.name}`));
                  }
                }
              }}
              placeholder={tx(lang, 'পণ্য, SKU বা বারকোড স্ক্যান করুন...', 'Search product, SKU or barcode...')}
              className="w-full bg-transparent text-[13px] focus:outline-none"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-slate-400 hover:text-slate-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => searchRef.current?.focus()}
            title={tx(lang, 'বারকোড স্ক্যানার ফোকাস', 'Focus barcode input')}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 text-[12px] font-semibold"
          >
            <ScanBarcode className="w-4 h-4 text-[var(--brand-primary)]" />
            <span className="hidden sm:inline">{tx(lang, 'স্ক্যান', 'Scan')}</span>
          </button>
        </div>

        {/* Category Quick Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setCatFilter('all');
              setVisibleLimit(60);
            }}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              catFilter === 'all'
                ? 'bg-[var(--brand-primary)] text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tx(lang, 'সব পণ্য', 'All')}
          </button>
          {categories.slice(0, 14).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCatFilter(c.name);
                setVisibleLimit(60);
              }}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                catFilter === c.name
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {lang === 'bn' ? c.nameBn || c.name : c.name}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[600px] overflow-y-auto pr-1">
          {visibleCatalog.map((p) => {
            const displayPrice =
              priceMode === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.salePrice;
            return (
              <button
                key={p.id}
                onClick={() => addToCart(p)}
                disabled={p.stock <= 0}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 text-left hover:border-[#ff6600] disabled:opacity-50 disabled:hover:border-slate-200 transition-colors flex flex-col justify-between gap-2 shadow-2xs card-hover"
              >
                <div>
                  <div className="text-[13.5px] font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                    {p.name}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5">{p.sku}</div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[14px] font-bold text-[#ff6600] tabular-nums">
                    {formatCurrency(displayPrice, lang, currency)}
                  </span>
                  <span className={`text-[11px] font-semibold tabular-nums ${p.stock === 0 ? 'text-rose-600' : p.stock <= p.minStock ? 'text-amber-600' : 'text-slate-500'}`}>
                    {p.stock} {p.unit}
                  </span>
                </div>
              </button>
            );
          })}
          {catalog.length > visibleLimit && (
            <div className="col-span-full py-3 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 60)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold text-[#2563eb] hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {tx(
                  lang,
                  `আরও পণ্য দেখুন (${(catalog.length - visibleLimit).toLocaleString()} টি বাকি)`,
                  `Show more (${(catalog.length - visibleLimit).toLocaleString()} remaining)`
                )}
              </button>
            </div>
          )}
          {catalog.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">
              {tx(lang, 'কোনো পণ্য পাওয়া যায়নি', 'No products found')}
            </div>
          )}
        </div>
      </div>

      {/* Right Cart / Checkout */}
      <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-3.5 sticky top-[88px]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[#ff6600]" />
            {tx(lang, 'বিল কার্ট', 'Billing Cart')} ({cart.reduce((s, i) => s + i.qty, 0)})
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProfit((v) => !v)}
              title={tx(lang, 'লাভ প্রিভিউ দেখুন/লুকান', 'Toggle profit preview')}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showProfit ? <Eye className="w-4 h-4 text-emerald-500" /> : <EyeOff className="w-4 h-4" />}
            </button>
            {cart.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={holdCurrentCart}
                  title={tx(lang, 'কার্ট হোল্ড করে রাখুন', 'Hold / Park Cart')}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-amber-600 hover:underline"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  {tx(lang, 'হোল্ড', 'Hold')}
                </button>
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-[12px] font-semibold text-rose-600 hover:underline"
                >
                  {tx(lang, 'খালি', 'Clear')}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Customer picker */}
        <div className="space-y-2">
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
          >
            <option value="">{tx(lang, 'সাধারণ ক্রেতা (Walk-in)', 'Walk-in Customer')}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.phone ? `(${c.phone})` : ''} {c.totalDue > 0 ? `· বাকি: ${currency}${c.totalDue}` : ''}
              </option>
            ))}
          </select>
          {!customerId && (
            <div className="grid grid-cols-2 gap-2">
              <input
                value={walkinName}
                onChange={(e) => setWalkinName(e.target.value)}
                placeholder={tx(lang, 'ক্রেতার নাম', 'Customer name')}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12.5px]"
              />
              <input
                value={walkinPhone}
                onChange={(e) => setWalkinPhone(e.target.value)}
                placeholder={tx(lang, 'মোবাইল নম্বর', 'Phone')}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12.5px]"
              />
            </div>
          )}
        </div>

        {/* Cart items with editable qty & unit price */}
        <div className="max-h-[250px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
          {cart.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-slate-400">
              {tx(lang, 'বাম পাশ থেকে পণ্য নির্বাচন করুন', 'Select products from the left')}
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {item.name}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5 text-[11px] text-slate-500">
                    <span>{currency}</span>
                    <input
                      type="number"
                      min="0"
                      value={item.unitPrice}
                      onChange={(e) => setUnitPrice(item.productId, e.target.value)}
                      aria-label={tx(lang, 'দর', 'Unit price')}
                      className="w-16 h-5 px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold tabular-nums text-[11px] focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary)]"
                    />
                    <span>/ {item.unit}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => updateQty(item.productId, -1)} className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={(e) => setExactQty(item.productId, e.target.value)}
                    aria-label={tx(lang, 'পরিমাণ', 'Quantity')}
                    className="w-10 h-6 text-center rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[12px] font-bold tabular-nums focus:outline-none"
                  />
                  <button onClick={() => updateQty(item.productId, 1)} className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <div className="w-[70px] text-right text-[12.5px] font-bold tabular-nums">
                  {formatCurrency(item.total, lang, currency)}
                </div>
                <button
                  onClick={() => setCart((p) => p.filter((x) => x.productId !== item.productId))}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Totals */}
        <div className="space-y-2 text-[13px]">
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>{tx(lang, 'সাবটোটাল', 'Subtotal')}</span>
            <span className="font-semibold tabular-nums">{formatCurrency(subtotal, lang, currency)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">{tx(lang, 'ছাড়', 'Discount')}</span>
            <div className="flex items-center gap-1">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDiscountType('flat')}
                  className={`px-2 py-1 ${discountType === 'flat' ? 'bg-[var(--brand-primary)] text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-500'}`}
                >
                  {currency}
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('percent')}
                  className={`px-2 py-1 ${discountType === 'percent' ? 'bg-[var(--brand-primary)] text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-500'}`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-20 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right tabular-nums text-[13px]"
              />
            </div>
          </div>
          {settings.taxRate > 0 && (
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>VAT ({settings.taxRate}%)</span>
              <span className="tabular-nums">{formatCurrency(taxNum, lang, currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-[17px] font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>{tx(lang, 'সর্বমোট বিল', 'Grand Total')}</span>
            <span className="text-[#ff6600] tabular-nums">{formatCurrency(grandTotal, lang, currency)}</span>
          </div>
          {showProfit && cart.length > 0 && (
            <div className="flex justify-between text-[12px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/35 px-2.5 py-1.5 rounded-lg tabular-nums">
              <span>{tx(lang, 'আনুমানিক লাভ (মালিকের প্রিভিউ)', 'Est. Profit (Owner)')}</span>
              <span>{formatCurrency(estimatedProfit, lang, currency)}</span>
            </div>
          )}
        </div>

        {/* Payment */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11.5px] font-semibold text-slate-500 mb-1">{tx(lang, 'পেমেন্ট মাধ্যম', 'Payment Method')}</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
            >
              {(['cash', 'bkash', 'nagad', 'bank', 'card', 'due'] as const).map((m) => (
                <option key={m} value={m}>{PAYMENT_LABELS[m][lang]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11.5px] font-semibold text-slate-500 mb-1">{tx(lang, 'প্রাপ্ত টাকা', 'Tendered / Paid')}</label>
            <input
              type="number"
              min="0"
              disabled={paymentMethod === 'due'}
              value={paymentMethod === 'due' ? '0' : paidInput}
              onChange={(e) => setPaidInput(e.target.value)}
              placeholder={String(grandTotal)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]"
            />
          </div>
        </div>

        {/* Quick Cash Tender Chips */}
        {paymentMethod !== 'due' && grandTotal > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPaidInput(String(grandTotal))}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums"
            >
              {tx(lang, 'ঠিক সমান', 'Exact')}
            </button>
            {[500, 1000, 2000, 5000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setPaidInput(String(amt))}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums"
              >
                {currency}{amt}
              </button>
            ))}
          </div>
        )}

        {changeReturn > 0 && (
          <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[12.5px] font-semibold flex justify-between tabular-nums">
            <span>{tx(lang, 'ফেরত দিতে হবে (Change):', 'Change to Return:')}</span>
            <span>{formatCurrency(changeReturn, lang, currency)}</span>
          </div>
        )}

        {dueAmount > 0 && grandTotal > 0 && (
          <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[12.5px] font-semibold flex justify-between tabular-nums">
            <span>{tx(lang, 'বাকি থাকবে:', 'Balance Due:')}</span>
            <span>{formatCurrency(dueAmount, lang, currency)}</span>
          </div>
        )}

        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={tx(lang, 'নোট (ঐচ্ছিক)', 'Note (optional)')}
          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[12.5px]"
        />

        <button
          onClick={handleCheckout}
          disabled={submitting || cart.length === 0}
          className="w-full h-12 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] disabled:opacity-50 text-white text-[14px] font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {submitting
              ? tx(lang, 'বিল তৈরি হচ্ছে...', 'Creating Invoice...')
              : tx(lang, 'বিল সম্পন্ন ও প্রিন্ট (Ctrl+Enter)', 'Complete Sale (Ctrl+Enter)')}
          </span>
        </button>
      </div>

      {/* Printable Receipt Modal (Thermal 80mm / A4 toggle + WhatsApp/Copy) */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className={`w-full bg-white text-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 print-card ${receiptMode === 'thermal' ? 'max-w-[340px]' : 'max-w-lg'}`}>
            <div className="flex items-center justify-between gap-2 no-print">
              <div className="text-emerald-600 text-sm font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {tx(lang, 'বিক্রয় সম্পন্ন!', 'Sale Completed!')}
              </div>
              <div className="flex items-center gap-1">
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button onClick={() => setReceiptMode('thermal')} className={`px-2 py-0.5 rounded-md ${receiptMode === 'thermal' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-500'}`}>80mm</button>
                  <button onClick={() => setReceiptMode('a4')} className={`px-2 py-0.5 rounded-md ${receiptMode === 'a4' ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-500'}`}>A4</button>
                </div>
                <button onClick={() => setReceipt(null)} className="text-slate-400 hover:text-slate-700 ml-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <h3 className="text-lg font-bold">{settings.name}</h3>
              <p className="text-xs text-slate-500">{settings.address}</p>
              <p className="text-xs text-slate-500">{settings.phone}</p>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>{tx(lang, 'ইনভয়েস', 'Invoice')}: <strong className="font-mono text-slate-900">{receipt.invoiceNo}</strong></span>
              <span>{formatTodayBanner(lang).date}</span>
            </div>
            <div className="text-xs text-slate-600">
              {tx(lang, 'ক্রেতা', 'Customer')}: <strong>{receipt.customerName}</strong> {receipt.customerPhone && `· ${receipt.customerPhone}`}
            </div>
            <table className="w-full text-xs border-y border-dashed border-slate-300">
              <thead>
                <tr className="text-slate-500 border-b border-slate-200">
                  <th className="py-1.5 text-left">{tx(lang, 'পণ্য', 'Item')}</th>
                  <th className="py-1.5 text-center">{tx(lang, 'পরিমাণ', 'Qty')}</th>
                  <th className="py-1.5 text-right">{tx(lang, 'মূল্য', 'Total')}</th>
                </tr>
              </thead>
              <tbody>
                {receipt.items.map((i) => (
                  <tr key={i.productId}>
                    <td className="py-1.5">{i.name}</td>
                    <td className="py-1.5 text-center tabular-nums">{i.qty}</td>
                    <td className="py-1.5 text-right tabular-nums">{formatCurrency(i.total, lang, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between"><span>{tx(lang, 'সাবটোটাল', 'Subtotal')}</span><span>{formatCurrency(receipt.subtotal, lang, currency)}</span></div>
              {receipt.discount > 0 && <div className="flex justify-between"><span>{tx(lang, 'ছাড়', 'Discount')}</span><span>-{formatCurrency(receipt.discount, lang, currency)}</span></div>}
              {receipt.tax > 0 && <div className="flex justify-between"><span>VAT</span><span>{formatCurrency(receipt.tax, lang, currency)}</span></div>}
              <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-200"><span>{tx(lang, 'সর্বমোট', 'Total')}</span><span>{formatCurrency(receipt.total, lang, currency)}</span></div>
              <div className="flex justify-between"><span>{tx(lang, 'জমা', 'Paid')}</span><span>{formatCurrency(receipt.paidAmount, lang, currency)}</span></div>
              {receipt.dueAmount > 0 && <div className="flex justify-between text-rose-600 font-bold"><span>{tx(lang, 'বাকি', 'Due')}</span><span>{formatCurrency(receipt.dueAmount, lang, currency)}</span></div>}
            </div>
            <p className="text-center text-xs text-slate-500 pt-2 border-t border-dashed border-slate-300">
              {settings.footerText}
            </p>
            <div className="grid grid-cols-2 gap-2 no-print">
              <button
                onClick={() => window.print()}
                className="h-10 rounded-xl bg-[#2563eb] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {tx(lang, 'প্রিন্ট করুন', 'Print')}
              </button>
              <button
                onClick={async () => {
                  const ok = await copyTextSafely(buildReceiptText(receipt));
                  if (ok) notify(tx(lang, 'রিসিট টেক্সট কপি হয়েছে!', 'Receipt summary copied!'));
                }}
                className="h-10 rounded-xl border border-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50"
              >
                <Copy className="w-3.5 h-3.5" />
                {tx(lang, 'টেক্সট কপি', 'Copy Text')}
              </button>
              {receipt.customerPhone && (
                <a
                  href={`https://wa.me/${formatPhoneForWhatsApp(receipt.customerPhone)}?text=${encodeURIComponent(buildReceiptText(receipt))}`}
                  target="_blank"
                  rel="noreferrer"
                  className="col-span-2 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  {tx(lang, 'WhatsApp-এ রিসিট পাঠান', 'Send Receipt via WhatsApp')}
                </a>
              )}
              <button
                onClick={() => setReceipt(null)}
                className="col-span-2 h-9 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                {tx(lang, 'বন্ধ করুন', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
