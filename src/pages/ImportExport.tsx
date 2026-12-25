import React, { useRef, useState } from 'react';
import { Upload, Download, FileSpreadsheet, XCircle, Database } from 'lucide-react';
import { MAX_CATALOG_CAPACITY, useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { downloadTextFile, escapeCsvCell, parseCsvLine } from '../utils/format';

export const ImportExport: React.FC = () => {
  const { lang, products, totalProductCount, importProductsBatch, notify } = useShop();
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const cancelRef = useRef(false);

  const handleExportProducts = () => {
    const header = ['name', 'sku', 'barcode', 'category', 'brand', 'unit', 'purchasePrice', 'salePrice', 'wholesalePrice', 'stock', 'minStock', 'warrantyMonths', 'location'].join(',');
    const rows = products.map((p) =>
      [p.name, p.sku, p.barcode, p.category, p.brand, p.unit, p.purchasePrice, p.salePrice, p.wholesalePrice, p.stock, p.minStock, p.warrantyMonths, p.location]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadTextFile('products-export.csv', [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
    notify(tx(lang, `${products.length.toLocaleString()} টি পণ্যের CSV ডাউনলোড হয়েছে।`, `${products.length.toLocaleString()} products exported to CSV.`));
  };

  const handleDownloadTemplate = () => {
    const header = 'name,sku,barcode,category,brand,unit,purchasePrice,salePrice,wholesalePrice,stock,minStock,warrantyMonths,location';
    const sample = 'Click LED Bulb 15W,ELC-CLK-15,894120009901,LED Bulbs & Lights,Click,Pcs,170,240,215,50,10,24,Rack B-2';
    downloadTextFile('product-import-template.csv', `${header}\n${sample}\n`, 'text/csv;charset=utf-8');
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    cancelRef.current = false;
    setImporting(true);
    setProgress({ done: 0, total: 0 });
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        notify(tx(lang, 'CSV ফাইলে কোনো পণ্যের তথ্য নেই।', 'CSV file has no product rows.'), 'error');
        return;
      }
      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const maxRows = Math.min(lines.length - 1, MAX_CATALOG_CAPACITY);
      const rows = lines.slice(1, maxRows + 1).map((line, idx) => {
        const vals = parseCsvLine(line);
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = vals[i] ?? '';
        });
        return {
          name: obj.name || `Unnamed Product ${idx + 1}`,
          sku: obj.sku || `IMP-${String(idx + 1).padStart(5, '0')}`,
          barcode: obj.barcode || '',
          category: obj.category || 'General Hardware',
          brand: obj.brand || '',
          unit: obj.unit || 'Pcs',
          purchasePrice: Number(obj.purchaseprice) || 0,
          salePrice: Number(obj.saleprice) || 0,
          wholesalePrice: Number(obj.wholesaleprice) || 0,
          stock: Number(obj.stock) || 0,
          minStock: Number(obj.minstock) || 5,
          warrantyMonths: Number(obj.warrantymonths) || 0,
          location: obj.location || '',
        };
      });

      setProgress({ done: 0, total: rows.length });
      const count = await importProductsBatch(rows, {
        onProgress: (done, total) => setProgress({ done, total }),
        cancelRef,
      });

      if (cancelRef.current) {
        notify(
          tx(
            lang,
            `ইমপোর্ট থামানো হয়েছে — ${count.toLocaleString()} টি পণ্য সংরক্ষিত হয়েছে।`,
            `Import stopped — ${count.toLocaleString()} products saved.`
          ),
          'info'
        );
      } else {
        notify(
          tx(
            lang,
            `${count.toLocaleString()} টি পণ্য সফলভাবে ইমপোর্ট হয়েছে!`,
            `${count.toLocaleString()} products imported successfully!`
          )
        );
      }
    } catch {
      notify(tx(lang, 'CSV ইমপোর্টে সমস্যা হয়েছে।', 'Failed to import CSV.'), 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'ইমপোর্ট / এক্সপোর্ট', 'Import / Export')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'Excel / CSV ফাইল দিয়ে একবারে সর্বোচ্চ ৫০,০০০ টি পণ্য আপলোড বা ডাউনলোড করুন।',
              'Bulk upload or export up to 50,000 products using CSV spreadsheets.'
            )}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/50 text-[12.5px] font-semibold text-[#2563eb] dark:text-blue-400 tabular-nums">
          <Database className="w-4 h-4" />
          {Math.max(products.length, totalProductCount).toLocaleString()} / {MAX_CATALOG_CAPACITY.toLocaleString()} SKU
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] flex items-center justify-center">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold">{tx(lang, 'পণ্য তালিকা এক্সপোর্ট', 'Export Products CSV')}</h2>
            <p className="text-[13px] text-slate-500 mt-1 tabular-nums">
              {tx(
                lang,
                `বর্তমানে লোড করা ${products.length.toLocaleString()} টি সক্রিয় পণ্য ডাউনলোডের জন্য প্রস্তুত।`,
                `${products.length.toLocaleString()} loaded active products ready to download.`
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={handleExportProducts} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563eb] text-white text-[13px] font-semibold">
              <Download className="w-4 h-4" />
              {tx(lang, 'CSV ডাউনলোড', 'Download CSV')}
            </button>
            <button onClick={handleDownloadTemplate} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px] font-semibold">
              <FileSpreadsheet className="w-4 h-4" />
              {tx(lang, 'টেমপ্লেট', 'Template')}
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#ff6600] flex items-center justify-center">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold">{tx(lang, 'বাল্ক CSV ইমপোর্ট (৫০,০০০ পর্যন্ত)', 'Bulk CSV Import (up to 50,000)')}</h2>
            <p className="text-[13px] text-slate-500 mt-1">
              {tx(
                lang,
                'একবারে সর্বোচ্চ ৫০,০০০ টি পণ্য নিরাপদ ৪০০-টি করে ব্যাচে সরাসরি ক্লাউডে সংরক্ষণ হবে।',
                'Upload up to 50,000 products automatically in safe 400-doc cloud batches.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] text-white text-[13px] font-semibold cursor-pointer ${importing ? 'opacity-60 pointer-events-none' : ''}`}>
              <Upload className="w-4 h-4" />
              {importing ? tx(lang, 'ইমপোর্ট হচ্ছে...', 'Importing...') : tx(lang, 'CSV ফাইল নির্বাচন', 'Choose CSV File')}
              <input type="file" accept=".csv,text/csv" onChange={handleFile} className="hidden" disabled={importing} />
            </label>
            {importing && (
              <button
                type="button"
                onClick={() => {
                  cancelRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-[13px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <XCircle className="w-4 h-4" />
                {tx(lang, 'থামান', 'Stop')}
              </button>
            )}
          </div>
        </div>
      </div>

      {progress && progress.total > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between text-[13px] font-semibold tabular-nums">
            <span className="text-slate-700 dark:text-slate-200">
              {importing
                ? tx(lang, 'ব্যাচ ইমপোর্ট চলছে...', 'Batch import in progress...')
                : tx(lang, 'ইমপোর্ট সম্পন্ন', 'Import completed')}
            </span>
            <span className="text-[#ff6600]">
              {progress.done.toLocaleString()} / {progress.total.toLocaleString()} ({pct}%)
            </span>
          </div>
          <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#ff6600] to-[#ff8c3a] transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
