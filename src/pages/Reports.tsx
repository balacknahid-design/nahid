import React, { useMemo } from 'react';
import { Download, Printer, TrendingUp, TrendingDown } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { exportToCsv } from '../utils/exportCsv';

const COLORS = ['#ff6600', '#2563eb', '#06b6d4', '#16a34a', '#eab308', '#7c3aed', '#e11d48'];

export const Reports: React.FC = () => {
  const { lang, theme, products, invoices, expenses, customers, suppliers, settings, notify } = useShop();
  const currency = settings.currency || '৳';

  const stats = useMemo(() => {
    const stockCost = products.reduce((s, p) => s + p.purchasePrice * p.stock, 0);
    const stockSale = products.reduce((s, p) => s + p.salePrice * p.stock, 0);
    const validInv = invoices.filter((i) => i.status !== 'cancelled');
    const revenue = validInv.reduce((s, i) => s + i.total, 0);
    const cogs = validInv.reduce(
      (sum, inv) =>
        sum + (inv.items || []).reduce((s, item) => s + (item.purchasePrice || 0) * item.qty, 0),
      0
    );
    const grossProfit = revenue - cogs;
    const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossProfit - totalExp;
    const grossMarginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : 0;
    const totalDue = customers.reduce((s, c) => s + Math.max(0, c.totalDue), 0);
    const totalPayable = suppliers.reduce((s, x) => s + Math.max(0, x.balanceDue), 0);
    return {
      stockCost,
      stockSale,
      potentialProfit: Math.max(0, stockSale - stockCost),
      revenue,
      cogs,
      grossProfit,
      grossMarginPct,
      totalExp,
      netProfit,
      totalDue,
      totalPayable,
      netBalance: totalDue - totalPayable,
    };
  }, [products, invoices, expenses, customers, suppliers]);

  const catValue = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) || 0) + p.salePrice * p.stock);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [products]);

  const expByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [expenses]);

  const plData = [
    { name: tx(lang, 'বিক্রয়', 'Revenue'), value: stats.revenue, fill: '#2563eb' },
    { name: tx(lang, 'ক্রয় খরচ', 'COGS'), value: stats.cogs, fill: '#f59e0b' },
    { name: tx(lang, 'অন্য খরচ', 'Expenses'), value: stats.totalExp, fill: '#ef4444' },
    { name: tx(lang, 'নিট লাভ', 'Net Profit'), value: Math.max(0, stats.netProfit), fill: '#10b981' },
  ];

  const handleExportInventory = () => {
    exportToCsv(
      `an-electric-inventory-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'SKU', 'Category', 'Brand', 'Stock', 'Cost', 'SalePrice', 'StockCostValue', 'StockSaleValue', 'EstProfit'],
      products.map((p) => [
        p.name,
        p.sku,
        p.category,
        p.brand,
        p.stock,
        p.purchasePrice,
        p.salePrice,
        p.stock * p.purchasePrice,
        p.stock * p.salePrice,
        p.stock * (p.salePrice - p.purchasePrice),
      ])
    );
    notify(tx(lang, 'ইনভেন্টরি রিপোর্ট CSV ডাউনলোড হয়েছে!', 'Inventory report exported!'));
  };

  const handleExportSales = () => {
    exportToCsv(
      `an-electric-sales-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['InvoiceNo', 'Customer', 'Phone', 'PaymentMethod', 'Total', 'Paid', 'Due', 'Status'],
      invoices.map((i) => [i.invoiceNo, i.customerName, i.customerPhone, i.paymentMethod, i.total, i.paidAmount, i.dueAmount, i.status])
    );
    notify(tx(lang, 'বিক্রয় রিপোর্ট CSV ডাউনলোড হয়েছে!', 'Sales report exported!'));
  };

  return (
    <div className="space-y-5">
      {/* Print header */}
      <div className="hidden print:block text-center border-b border-slate-300 pb-3 mb-4">
        <h2 className="text-xl font-bold">{settings.name}</h2>
        <p className="text-xs text-slate-600">{settings.address} · {settings.phone}</p>
        <p className="text-xs text-slate-500 mt-1">{tx(lang, 'ব্যবসায়িক রিপোর্ট', 'Business Report')}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'ব্যবসায়িক রিপোর্ট ও লাভ-ক্ষতি', 'Business Reports & P&L')}
          </h1>
          <p className="text-[13px] text-slate-500 dark:text-slate-400">
            {tx(lang, 'স্টক ভ্যালুয়েশন, বিক্রয়, খরচ ও নিট লাভ-ক্ষতির পূর্ণ বিশ্লেষণ।', 'Full valuation, sales, expense, and net profit/loss analysis.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportInventory} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold">
            <Download className="w-4 h-4 text-[var(--brand-primary)]" />
            {tx(lang, 'স্টক CSV', 'Stock CSV')}
          </button>
          <button onClick={handleExportSales} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-semibold">
            <Download className="w-4 h-4 text-emerald-600" />
            {tx(lang, 'বিক্রয় CSV', 'Sales CSV')}
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#2563eb] text-white text-[13px] font-semibold">
            <Printer className="w-4 h-4" />
            {tx(lang, 'প্রিন্ট', 'Print')}
          </button>
        </div>
      </div>

      {/* Top P&L KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'মোট বিক্রয় (Revenue)', 'Total Revenue')}</div>
          <div className="text-[20px] font-bold text-[#2563eb] tabular-nums mt-1">{formatCurrency(stats.revenue, lang, currency)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{tx(lang, 'মোট খরচ (COGS)', 'COGS')}: {formatCurrency(stats.cogs, lang, currency)}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'গ্রস লাভ (Gross Profit)', 'Gross Profit')}</div>
          <div className="text-[20px] font-bold text-emerald-600 tabular-nums mt-1">{formatCurrency(stats.grossProfit, lang, currency)}</div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5 tabular-nums">{tx(lang, 'মার্জিন', 'Margin')}: {stats.grossMarginPct}%</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500">{tx(lang, 'দোকানের মোট খরচ', 'Operating Expenses')}</div>
          <div className="text-[20px] font-bold text-rose-600 tabular-nums mt-1">{formatCurrency(stats.totalExp, lang, currency)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">{expenses.length} {tx(lang, 'টি এন্ট্রি', 'entries')}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-[12px] text-slate-500 flex items-center justify-between">
            <span>{tx(lang, 'নিট লাভ / ক্ষতি', 'Net Profit / Loss')}</span>
            {stats.netProfit >= 0 ? <TrendingUp className="w-4 h-4 text-emerald-500" /> : <TrendingDown className="w-4 h-4 text-rose-500" />}
          </div>
          <div className={`text-[20px] font-bold tabular-nums mt-1 ${stats.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatCurrency(stats.netProfit, lang, currency)}
          </div>
        </div>
      </div>

      {/* Valuation & Receivable/Payable Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex justify-between items-center">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'মজুদ ক্রয়মূল্য / বিক্রয়মূল্য', 'Stock Cost / Sale')}</div>
            <div className="text-[15px] font-bold tabular-nums mt-0.5">
              {formatCurrency(stats.stockCost, lang, currency)} <span className="text-slate-400">/</span>{' '}
              <span className="text-[#ff6600]">{formatCurrency(stats.stockSale, lang, currency)}</span>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex justify-between items-center">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'ক্রেতার পাওনা (Receivable)', 'Customer Receivable')}</div>
            <div className="text-[18px] font-bold text-emerald-600 tabular-nums mt-0.5">{formatCurrency(stats.totalDue, lang, currency)}</div>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex justify-between items-center">
          <div>
            <div className="text-[11.5px] text-slate-500">{tx(lang, 'সরবরাহকারী প্রদেয় (Payable)', 'Supplier Payable')}</div>
            <div className="text-[18px] font-bold text-amber-600 tabular-nums mt-0.5">{formatCurrency(stats.totalPayable, lang, currency)}</div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-[15px] font-bold mb-3">{tx(lang, 'লাভ-ক্ষতির তুলনা', 'Profit & Loss Summary')}</h2>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={plData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }} width={52} />
                <Tooltip formatter={(v) => formatCurrency(Number(v), lang, currency)} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {plData.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-[15px] font-bold mb-3">{tx(lang, 'শীর্ষ ক্যাটাগরি ভ্যালুয়েশন', 'Top Category Valuation')}</h2>
          <div className="h-[240px]">
            {catValue.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">{tx(lang, 'তথ্য নেই', 'No data')}</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catValue} margin={{ bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }} interval={0} angle={-18} textAnchor="end" height={50} />
                  <YAxis tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }} width={52} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v), lang, currency)} />
                  <Bar dataKey="value" fill="#ff6600" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5">
          <h2 className="text-[15px] font-bold mb-3">{tx(lang, 'খরচের বিভাজন', 'Expense Breakdown')}</h2>
          <div className="h-[240px]">
            {expByCat.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">{tx(lang, 'কোনো খরচ নেই', 'No expense data')}</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expByCat} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={3}>
                    {expByCat.map((_e, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(Number(v), lang, currency)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
