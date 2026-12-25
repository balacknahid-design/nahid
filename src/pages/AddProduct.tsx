import React, { useEffect, useState } from 'react';
import { Save, ArrowLeft, RefreshCw, PlusCircle } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { PageId, Product } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';

interface AddProductProps {
  editingProduct: Product | null;
  onClearEdit: () => void;
  onNavigate: (page: PageId) => void;
}

const UNITS = ['Pcs', 'Coil', 'Meter', 'Box', 'Set', 'Pair', 'Dozen', 'Packet', 'Kg', 'Ft'];
const MARKUPS = [10, 15, 20, 25, 30, 50];
const POPULAR_BRANDS = ['BRB', 'BBS', 'Paradise', 'Walton', 'Super Star', 'Clicker', 'EnergyPac', 'RFL', 'Philips', 'Transtec'];

function generateSku() {
  return `ELC-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateBarcode() {
  return `89412${Math.floor(1000000 + Math.random() * 8999999)}`;
}

export const AddProduct: React.FC<AddProductProps> = ({
  editingProduct,
  onClearEdit,
  onNavigate,
}) => {
  const { lang, categories, suppliers, settings, saveProduct, notify } = useShop();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    category: categories[0]?.name || 'Cables & Wires',
    brand: '',
    unit: 'Pcs',
    purchasePrice: '',
    salePrice: '',
    wholesalePrice: '',
    stock: '',
    minStock: String(settings.defaultLowStock || 5),
    supplierId: '',
    warrantyMonths: '0',
    location: '',
    description: '',
  });

  useEffect(() => {
    if (editingProduct) {
      setForm({
        name: editingProduct.name,
        sku: editingProduct.sku,
        barcode: editingProduct.barcode || '',
        category: editingProduct.category,
        brand: editingProduct.brand || '',
        unit: editingProduct.unit || 'Pcs',
        purchasePrice: String(editingProduct.purchasePrice),
        salePrice: String(editingProduct.salePrice),
        wholesalePrice: String(editingProduct.wholesalePrice || 0),
        stock: String(editingProduct.stock),
        minStock: String(editingProduct.minStock),
        supplierId: editingProduct.supplierId || '',
        warrantyMonths: String(editingProduct.warrantyMonths || 0),
        location: editingProduct.location || '',
        description: editingProduct.description || '',
      });
    } else {
      setForm((prev) => ({
        ...prev,
        sku: prev.sku || generateSku(),
        barcode: prev.barcode || generateBarcode(),
        category: prev.category || categories[0]?.name || 'Cables & Wires',
      }));
    }
  }, [editingProduct, categories]);

  const cost = Number(form.purchasePrice) || 0;
  const sale = Number(form.salePrice) || 0;
  const stockQty = Number(form.stock) || 0;
  const profit = sale - cost;
  const marginPct = sale > 0 ? Math.round((profit / sale) * 100) : 0;
  const totalCostValue = cost * stockQty;
  const totalSaleValue = sale * stockQty;

  const applyMarkup = (pct: number) => {
    if (cost <= 0) {
      notify(tx(lang, 'প্রথমে ক্রয়মূল্য লিখুন।', 'Enter purchase price first.'), 'error');
      return;
    }
    const retail = Math.round(cost * (1 + pct / 100));
    const wholesalePct = Math.max(5, Math.round(pct * 0.65));
    const wholesale = Math.round(cost * (1 + wholesalePct / 100));
    setForm((prev) => ({
      ...prev,
      salePrice: String(retail),
      wholesalePrice: String(wholesale),
    }));
  };

  const persistProduct = async (addAnother: boolean) => {
    if (!form.name.trim() || !form.sku.trim()) {
      notify(tx(lang, 'পণ্যের নাম এবং SKU অবশ্যই দিন।', 'Product name and SKU are required.'), 'error');
      return;
    }
    setSaving(true);
    const sup = suppliers.find((s) => s.id === form.supplierId);
    try {
      await saveProduct(
        {
          name: form.name,
          sku: form.sku,
          barcode: form.barcode,
          category: form.category,
          brand: form.brand,
          unit: form.unit,
          purchasePrice: cost,
          salePrice: sale,
          wholesalePrice: Number(form.wholesalePrice) || sale,
          stock: stockQty,
          minStock: Number(form.minStock) || 0,
          supplierId: sup?.id || '',
          supplierName: sup ? sup.company || sup.name : '',
          warrantyMonths: Number(form.warrantyMonths) || 0,
          location: form.location,
          description: form.description,
        },
        editingProduct?.id
      );

      if (addAnother && !editingProduct) {
        notify(tx(lang, 'পণ্য যোগ হয়েছে! পরের পণ্যের তথ্য দিন।', 'Saved! Ready for the next product.'));
        setForm((prev) => ({
          ...prev,
          name: '',
          sku: generateSku(),
          barcode: generateBarcode(),
          purchasePrice: '',
          salePrice: '',
          wholesalePrice: '',
          stock: '',
          description: '',
        }));
      } else {
        notify(
          editingProduct
            ? tx(lang, 'পণ্য সফলভাবে আপডেট হয়েছে!', 'Product updated successfully!')
            : tx(lang, 'নতুন পণ্য সফলভাবে যোগ হয়েছে!', 'Product added successfully!')
        );
        onClearEdit();
        onNavigate('products');
      }
    } catch {
      notify(tx(lang, 'সংরক্ষণে সমস্যা হয়েছে।', 'Failed to save product.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistProduct(false);
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {editingProduct
              ? tx(lang, 'পণ্য এডিট করুন', 'Edit Product')
              : tx(lang, 'নতুন পণ্য যোগ করুন', 'Add New Product')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(
              lang,
              'দ্রুত মার্কআপ হিসাব, ব্র্যান্ড চিপ ও এক ক্লিকে পরবর্তী পণ্য যোগ করার সুবিধাসহ।',
              'Enter electrical or hardware product details with quick markup presets and rapid entry.'
            )}
          </p>
        </div>
        <button
          onClick={() => {
            onClearEdit();
            onNavigate('products');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          {tx(lang, 'ফিরে যান', 'Back')}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xs"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'পণ্যের নাম *', 'Product Name *')}
            </label>
            <input
              required
              maxLength={160}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={tx(lang, 'যেমন: BRB 1.5 rm BYM Cable (Coil)', 'e.g., BRB 1.5 rm BYM Cable (Coil)')}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#2563eb]/25"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'SKU কোড *', 'SKU Code *')}
            </label>
            <div className="flex gap-2">
              <input
                required
                maxLength={64}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[13px] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setForm({ ...form, sku: generateSku() })}
                title="Generate SKU"
                className="px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'বারকোড', 'Barcode')}
            </label>
            <div className="flex gap-2">
              <input
                maxLength={64}
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[13px] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setForm({ ...form, barcode: generateBarcode() })}
                title="Generate Barcode"
                className="px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'ক্যাটাগরি *', 'Category *')}
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {lang === 'bn' ? `${c.nameBn} (${c.name})` : c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'ব্র্যান্ড', 'Brand')}
              </label>
              <input
                maxLength={80}
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="BRB / Walton / SSG"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'ইউনিট', 'Unit')}
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Brand Chips */}
          <div className="md:col-span-2 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11.5px] font-medium text-slate-500 mr-1">
              {tx(lang, 'জনপ্রিয় ব্র্যান্ড:', 'Quick brand:')}
            </span>
            {POPULAR_BRANDS.map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, brand }))}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold transition-colors ${
                  form.brand === brand
                    ? 'bg-[#2563eb] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {brand}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'ক্রয়মূল্য (৳) *', 'Purchase Price (৳) *')}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={form.purchasePrice}
              onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13.5px] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'খুচরা বিক্রয়মূল্য (৳) *', 'Sale Price (৳) *')}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={form.salePrice}
                onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13.5px] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'পাইকারি মূল্য (৳)', 'Wholesale (৳)')}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.wholesalePrice}
                onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13.5px] focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Markup Percentage Presets */}
          <div className="md:col-span-2 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11.5px] font-medium text-slate-500 mr-1">
              {tx(lang, 'দ্রুত লাভের হার (মার্কআপ):', 'Quick markup:')}
            </span>
            {MARKUPS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => applyMarkup(pct)}
                className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-900/50 text-[#ff6600] hover:bg-orange-100 dark:hover:bg-orange-900/40 text-[11.5px] font-bold tabular-nums transition-colors"
              >
                +{pct}%
              </button>
            ))}
          </div>

          {(sale > 0 || stockQty > 0) && (
            <div className="md:col-span-2 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12.5px]">
              <div className="flex sm:flex-col justify-between">
                <span className="text-slate-500">{tx(lang, 'প্রতি ইউনিটে লাভ:', 'Profit / Unit:')}</span>
                <span className={`font-bold tabular-nums ${profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {formatCurrency(profit, lang, settings.currency)} ({marginPct}%)
                </span>
              </div>
              <div className="flex sm:flex-col justify-between">
                <span className="text-slate-500">{tx(lang, 'মোট স্টক ক্রয়মূল্য:', 'Total Stock Cost:')}</span>
                <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                  {formatCurrency(totalCostValue, lang, settings.currency)}
                </span>
              </div>
              <div className="flex sm:flex-col justify-between">
                <span className="text-slate-500">{tx(lang, 'মোট সম্ভাব্য বিক্রয়:', 'Total Sale Value:')}</span>
                <span className="font-bold text-[#2563eb] tabular-nums">
                  {formatCurrency(totalSaleValue, lang, settings.currency)}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'বর্তমান স্টক *', 'Current Stock *')}
              </label>
              <input
                type="number"
                min="0"
                max="10000000"
                required
                placeholder="0 – 10,000,000"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13.5px] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {tx(lang, 'সর্বনিম্ন স্টক সীমা', 'Min Stock Alert')}
              </label>
              <input
                type="number"
                min="0"
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13.5px] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'সরবরাহকারী', 'Supplier')}
            </label>
            <select
              value={form.supplierId}
              onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none"
            >
              <option value="">{tx(lang, 'নির্বাচন করুন (ঐচ্ছিক)', 'Select supplier (optional)')}</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.company || s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'ওয়ারেন্টি (মাস)', 'Warranty (Months)')}
            </label>
            <input
              type="number"
              min="0"
              max="240"
              value={form.warrantyMonths}
              onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums text-[13.5px] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'র‍্যাক / গোডাউন লোকেশন', 'Rack / Location')}
            </label>
            <input
              maxLength={80}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder={tx(lang, 'যেমন: র‍্যাক A-2', 'e.g., Rack A-2')}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {tx(lang, 'বিবরণ / নোট', 'Description / Notes')}
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[13.5px] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 flex-wrap pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onClearEdit();
              onNavigate('products');
            }}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {tx(lang, 'বাতিল', 'Cancel')}
          </button>
          {!editingProduct && (
            <button
              type="button"
              disabled={saving}
              onClick={() => persistProduct(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#ff6600] text-[#ff6600] hover:bg-orange-50 dark:hover:bg-orange-950/30 disabled:opacity-60 text-[13px] font-semibold transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              {tx(lang, 'সেভ ও আরেকটি যোগ করুন', 'Save & Add Another')}
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] disabled:opacity-60 text-white text-[13px] font-semibold shadow-xs transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving
              ? tx(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
              : editingProduct
                ? tx(lang, 'আপডেট করুন', 'Update Product')
                : tx(lang, 'পণ্য সংরক্ষণ করুন', 'Save Product')}
          </button>
        </div>
      </form>
    </div>
  );
};
