import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, Printer, Download, Plus, Trash2, Layers } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';

type LabelSize = 'compact' | 'standard' | 'wide';

interface QueueItem {
  productId: string;
  copies: number;
}

// Deterministic SVG barcode bars from text
function BarcodeBars({ code, compact }: { code: string; compact?: boolean }) {
  const safe = code || '00000000';
  const bars: number[] = [];
  for (let i = 0; i < safe.length; i++) {
    const ch = safe.charCodeAt(i);
    bars.push((ch % 3) + 1, ((ch >> 2) % 2) + 1, ((ch >> 4) % 3) + 1);
  }
  let x = 4;
  return (
    <svg
      viewBox={`0 0 ${Math.max(120, bars.reduce((a, b) => a + b * 2, 16))} 42`}
      className={`${compact ? 'h-7 max-w-[140px]' : 'h-10 max-w-[190px]'} w-full mx-auto`}
    >
      {bars.map((w, idx) => {
        const curX = x;
        x += w * 2;
        if (idx % 2 === 1) return null;
        return <rect key={idx} x={curX} y={2} width={w * 1.7} height={34} fill="currentColor" />;
      })}
    </svg>
  );
}

export const BarcodeQR: React.FC = () => {
  const { lang, products, settings, notify } = useShop();
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');
  const [prodQuery, setProdQuery] = useState('');
  const [copies, setCopies] = useState(6);
  const [labelSize, setLabelSize] = useState<LabelSize>('standard');
  const [showShop, setShowShop] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showQr, setShowQr] = useState(true);
  const [showBarcode, setShowBarcode] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const filteredProducts = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode || '').toLowerCase().includes(q)
        )
      : products;
    return list.slice(0, 200);
  }, [products, prodQuery]);

  const product = products.find((p) => p.id === selectedId) || filteredProducts[0] || products[0] || null;

  // Resolve list of labels to display & print
  const printLabels = useMemo(() => {
    if (queue.length > 0) {
      const items: Array<{ product: Product; key: string }> = [];
      queue.forEach((entry) => {
        const found = products.find((p) => p.id === entry.productId);
        if (!found) return;
        for (let i = 0; i < entry.copies; i++) {
          items.push({ product: found, key: `${found.id}-${i}` });
        }
      });
      return items;
    }
    if (!product) return [];
    return Array.from({ length: copies }).map((_, i) => ({
      product,
      key: `${product.id}-${i}`,
    }));
  }, [queue, products, product, copies]);

  // Unique products that need QR codes generated
  const activeUniqueProducts = useMemo(() => {
    const seen = new Set<string>();
    const list: Product[] = [];
    if (product) {
      seen.add(product.id);
      list.push(product);
    }
    queue.forEach((q) => {
      if (seen.has(q.productId)) return;
      const found = products.find((p) => p.id === q.productId);
      if (found) {
        seen.add(found.id);
        list.push(found);
      }
    });
    return list;
  }, [product, queue, products]);

  useEffect(() => {
    let cancelled = false;
    activeUniqueProducts.forEach((prod) => {
      if (qrMap[prod.id]) return;
      const payload = JSON.stringify({
        shop: settings.name,
        sku: prod.sku,
        barcode: prod.barcode,
        name: prod.name,
        price: prod.salePrice,
      });
      QRCode.toDataURL(payload, { width: 220, margin: 1 })
        .then((url) => {
          if (!cancelled) {
            setQrMap((prev) => ({ ...prev, [prod.id]: url }));
          }
        })
        .catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [activeUniqueProducts, qrMap, settings.name]);

  const addToQueue = () => {
    if (!product) return;
    setQueue((prev) => {
      const existing = prev.find((x) => x.productId === product.id);
      if (existing) {
        return prev.map((x) =>
          x.productId === product.id ? { ...x, copies: Math.min(36, x.copies + copies) } : x
        );
      }
      return [...prev, { productId: product.id, copies }];
    });
    notify(tx(lang, `${product.name} প্রিন্ট কিউতে যোগ হয়েছে।`, `${product.name} added to print queue.`));
  };

  const updateQueueCopies = (productId: string, val: number) => {
    setQueue((prev) =>
      prev.map((x) => (x.productId === productId ? { ...x, copies: Math.max(1, Math.min(36, val || 1)) } : x))
    );
  };

  const removeFromQueue = (productId: string) => {
    setQueue((prev) => prev.filter((x) => x.productId !== productId));
  };

  const handleDownloadQrPng = () => {
    if (!product || !qrMap[product.id]) return;
    const link = document.createElement('a');
    link.href = qrMap[product.id];
    link.download = `qr-${product.sku.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    notify(tx(lang, 'QR কোড PNG ডাউনলোড হয়েছে।', 'QR code PNG downloaded.'));
  };

  const gridClass =
    labelSize === 'compact'
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5'
      : labelSize === 'wide'
        ? 'grid-cols-1 sm:grid-cols-2 gap-4'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'বারকোড ও QR জেনারেটর', 'Barcode & QR Generator')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'একাধিক পণ্যের প্রিন্ট কিউ, কাস্টম লেবেল সাইজ ও PNG ডাউনলোডসহ প্রিন্টযোগ্য স্টিকার।',
              'Multi-product print queue, label size presets, and PNG QR download.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {product && qrMap[product.id] && (
            <button
              onClick={handleDownloadQrPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[13px] font-semibold"
            >
              <Download className="w-4 h-4" />
              {tx(lang, 'QR PNG ডাউনলোড', 'Download QR PNG')}
            </button>
          )}
          <button
            onClick={() => window.print()}
            disabled={printLabels.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white text-[13px] font-semibold"
          >
            <Printer className="w-4 h-4" />
            {tx(lang, `লেবেল প্রিন্ট (${printLabels.length})`, `Print Labels (${printLabels.length})`)}
          </button>
        </div>
      </div>

      {!product ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl py-16 text-center text-slate-400">
          <QrCode className="w-10 h-10 mx-auto mb-2 opacity-50" />
          <p className="text-sm">{tx(lang, 'প্রথমে অন্তত একটি পণ্য যোগ করুন', 'Add a product first to generate labels')}</p>
        </div>
      ) : (
        <>
          {/* Controls */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-4 no-print">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[220px] space-y-1.5">
                <label className="block text-[12px] font-semibold text-slate-500">
                  {tx(lang, 'পণ্য নির্বাচন করুন', 'Select Product')}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={prodQuery}
                    onChange={(e) => setProdQuery(e.target.value)}
                    placeholder={tx(lang, 'নাম / SKU / বারকোড ফিল্টার...', 'Filter by name / SKU / barcode...')}
                    className="sm:w-52 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
                  />
                  <select
                    value={product.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13px]"
                  >
                    {filteredProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="w-28">
                <label className="block text-[12px] font-semibold text-slate-500 mb-1.5">
                  {tx(lang, 'স্টিকার সংখ্যা', 'Copies')}
                </label>
                <input
                  type="number"
                  min="1"
                  max="36"
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Math.min(36, Number(e.target.value) || 1)))}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13px]"
                />
              </div>
              <button
                type="button"
                onClick={addToQueue}
                className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold"
              >
                <Plus className="w-4 h-4" />
                {tx(lang, 'কিউতে যোগ করুন', 'Add to Queue')}
              </button>
            </div>

            {/* Layout Presets & Field Toggles */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[12px] font-medium text-slate-500 mr-1">{tx(lang, 'সাইজ:', 'Label Size:')}</span>
                {(
                  [
                    { id: 'compact', label: tx(lang, 'ছোট (কম্প্যাক্ট)', 'Compact') },
                    { id: 'standard', label: tx(lang, 'স্ট্যান্ডার্ড', 'Standard') },
                    { id: 'wide', label: tx(lang, 'বড় (ওয়াইড)', 'Wide') },
                  ] as Array<{ id: LabelSize; label: string }>
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setLabelSize(sz.id)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                      labelSize === sz.id
                        ? 'bg-[#2563eb] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 flex-wrap text-[12px] font-medium text-slate-600 dark:text-slate-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={showShop} onChange={(e) => setShowShop(e.target.checked)} className="rounded accent-[#ff6600]" />
                  {tx(lang, 'দোকানের নাম', 'Shop Name')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="rounded accent-[#ff6600]" />
                  {tx(lang, 'মূল্য', 'Price')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={showQr} onChange={(e) => setShowQr(e.target.checked)} className="rounded accent-[#ff6600]" />
                  {tx(lang, 'QR কোড', 'QR Code')}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={showBarcode} onChange={(e) => setShowBarcode(e.target.checked)} className="rounded accent-[#ff6600]" />
                  {tx(lang, 'বারকোড', 'Barcode')}
                </label>
              </div>
            </div>

            {/* Active Multi-Product Queue */}
            {queue.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[12.5px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#ff6600]" />
                    {tx(lang, `প্রিন্ট কিউ (${queue.length} টি পণ্য · মোট ${printLabels.length} লেবেল)`, `Print Queue (${queue.length} products · ${printLabels.length} labels)`)}
                  </div>
                  <button
                    type="button"
                    onClick={() => setQueue([])}
                    className="text-[12px] font-semibold text-rose-600 hover:underline"
                  >
                    {tx(lang, 'কিউ খালি করুন', 'Clear Queue')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {queue.map((item) => {
                    const p = products.find((x) => x.id === item.productId);
                    if (!p) return null;
                    return (
                      <div
                        key={item.productId}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[12px]"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200 max-w-[160px] truncate">{p.name}</span>
                        <input
                          type="number"
                          min="1"
                          max="36"
                          value={item.copies}
                          onChange={(e) => updateQueueCopies(item.productId, Number(e.target.value))}
                          className="w-12 h-6 px-1.5 text-center rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => removeFromQueue(item.productId)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Printable Sticker Grid */}
          <div className={`grid ${gridClass}`}>
            {printLabels.map(({ product: p, key }) => (
              <div
                key={key}
                className={`bg-white text-slate-900 border border-dashed border-slate-300 rounded-xl text-center print-card ${
                  labelSize === 'compact'
                    ? 'p-2.5 space-y-1'
                    : labelSize === 'wide'
                      ? 'p-5 flex items-center justify-between gap-4 text-left'
                      : 'p-4 space-y-2'
                }`}
              >
                {labelSize === 'wide' ? (
                  <>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {showShop && (
                        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide truncate">
                          {settings.name}
                        </div>
                      )}
                      <div className="text-[15px] font-bold leading-snug line-clamp-2">{p.name}</div>
                      {showPrice && (
                        <div className="text-[20px] font-extrabold text-[#ff6600] tabular-nums">
                          {formatCurrency(p.salePrice, lang, settings.currency)}
                        </div>
                      )}
                      {showBarcode && (
                        <div className="text-slate-900 pt-0.5 max-w-[200px]">
                          <BarcodeBars code={p.barcode || p.sku} />
                        </div>
                      )}
                      <div className="text-[10.5px] font-mono text-slate-500">
                        {p.sku} · {p.barcode || '—'}
                      </div>
                    </div>
                    {showQr && qrMap[p.id] && (
                      <img src={qrMap[p.id]} alt={p.sku} className="w-28 h-28 shrink-0" />
                    )}
                  </>
                ) : (
                  <>
                    {showShop && (
                      <div className={`${labelSize === 'compact' ? 'text-[9.5px]' : 'text-[11px]'} font-bold text-slate-500 uppercase tracking-wide truncate`}>
                        {settings.name}
                      </div>
                    )}
                    <div className={`${labelSize === 'compact' ? 'text-[11px] min-h-[28px]' : 'text-[13px] min-h-[34px]'} font-bold leading-snug line-clamp-2`}>
                      {p.name}
                    </div>
                    {showPrice && (
                      <div className={`${labelSize === 'compact' ? 'text-[14px]' : 'text-[17px]'} font-extrabold text-[#ff6600] tabular-nums`}>
                        {formatCurrency(p.salePrice, lang, settings.currency)}
                      </div>
                    )}
                    {showQr && qrMap[p.id] && (
                      <img
                        src={qrMap[p.id]}
                        alt={p.sku}
                        className={`${labelSize === 'compact' ? 'w-16 h-16' : 'w-24 h-24'} mx-auto`}
                      />
                    )}
                    {showBarcode && (
                      <div className="text-slate-900 pt-0.5">
                        <BarcodeBars code={p.barcode || p.sku} compact={labelSize === 'compact'} />
                      </div>
                    )}
                    <div className={`${labelSize === 'compact' ? 'text-[9px]' : 'text-[10.5px]'} font-mono text-slate-500 truncate`}>
                      {p.sku} · {p.barcode || '—'}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
