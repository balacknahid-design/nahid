import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Database,
  ShieldCheck,
  Boxes,
  TrendingUp,
  Clock,
  AlertTriangle,
  Zap,
  LayoutGrid,
  PackagePlus,
  Package,
  FolderKanban,
  Truck,
  ArrowLeftRight,
  DatabaseBackup,
  BarChart3,
  Plus,
  ShoppingCart,
  Sparkles,
  Award,
  Wallet,
  CreditCard,
  Users,
  Cloud,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { useShop } from '../context/ShopContext';
import { PageId } from '../types';
import { PAYMENT_LABELS, tx } from '../data/i18n';
import { formatCurrency, formatDateTime, formatTodayBanner, todayIsoDate } from '../utils/format';
import {
  DEFAULT_DRIVE_BACKUP_FOLDER,
  getDaysSinceBackup,
  getSecurityPrefs,
  saveSecurityPrefs,
} from '../utils/security';
import { connectGoogleDrive, getDriveAccessToken, subscribeDriveAuth } from '../firebase';
import { ensureBackupFolder, mapDriveAuthErrorMessage } from '../utils/googleDrive';

interface DashboardProps {
  onNavigate: (page: PageId) => void;
}

const RingIcon: React.FC<{
  color: string;
  direction?: 'up' | 'down';
  pct?: number;
}> = ({ color, direction = 'up', pct = 72 }) => {
  const r = 19;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct / 100);
  return (
    <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div
        className="absolute inset-2 rounded-full flex items-center justify-center"
        style={{ backgroundColor: `${color}14`, color }}
      >
        {direction === 'up' ? (
          <ArrowUpRight className="w-4 h-4" />
        ) : (
          <ArrowDownRight className="w-4 h-4" />
        )}
      </div>
    </div>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const {
    user,
    lang,
    theme,
    settings,
    products,
    totalProductCount,
    categories,
    suppliers,
    customers,
    invoices,
    expenses,
    logs,
    loadSampleData,
    notify,
  } = useShop();

  const [chartMode, setChartMode] = useState<'value' | 'count' | 'profit'>('value');
  const [seeding, setSeeding] = useState(false);
  const [driveConnected, setDriveConnected] = useState(() => Boolean(getDriveAccessToken()));
  const [driveConnecting, setDriveConnecting] = useState(false);
  const uid = user?.uid || '';
  const secPrefs = getSecurityPrefs(uid);
  const backupDaysAgo = getDaysSinceBackup(secPrefs.lastBackupIso);
  const [reminderDismissed, setReminderDismissed] = useState(
    () => secPrefs.backupReminderDismissedDate === todayIsoDate()
  );
  const showBackupBanner =
    !reminderDismissed && (backupDaysAgo === null || backupDaysAgo >= 7) && (products.length > 0 || invoices.length > 0);

  React.useEffect(() => {
    return subscribeDriveAuth((snap) => setDriveConnected(snap.connected));
  }, []);

  const handleQuickConnectDrive = async () => {
    setDriveConnecting(true);
    try {
      const { accessToken, email } = await connectGoogleDrive();
      const prefs = getSecurityPrefs(uid);
      const folder = await ensureBackupFolder(
        accessToken,
        prefs.driveFolderName || DEFAULT_DRIVE_BACKUP_FOLDER,
        prefs.driveFolderId
      );
      saveSecurityPrefs(uid, {
        driveFolderId: folder.id,
        driveFolderName: folder.name,
        lastDriveAccountEmail: email || user?.email || '',
        driveAutoBackupEnabled: true,
      });
      notify(
        tx(
          lang,
          'Google Drive যুক্ত হয়েছে ও প্রতিদিন রাত ১০টায় অটো-ব্যাকআপ চালু হয়েছে!',
          'Google Drive connected & daily 10 PM auto-backup enabled!'
        )
      );
    } catch (err) {
      notify(mapDriveAuthErrorMessage(err, lang), 'error');
    } finally {
      setDriveConnecting(false);
    }
  };

  const firstName = (user?.displayName || 'Balack').split(' ')[0];
  const today = formatTodayBanner(lang);
  const currency = settings.currency || '৳';

  const stats = useMemo(() => {
    const loadedCount = products.length;
    const totalProducts = Math.max(loadedCount, totalProductCount);
    const totalCategories = categories.length;
    const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const totalSuppliers = suppliers.length;
    const outOfStock = products.filter((p) => p.stock === 0);
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.minStock);
    const healthyStock = products.filter((p) => p.stock > p.minStock);
    const costValue = products.reduce((sum, p) => sum + p.purchasePrice * p.stock, 0);
    const saleValue = products.reduce((sum, p) => sum + p.salePrice * p.stock, 0);
    const potentialProfit = Math.max(0, saleValue - costValue);
    const marginPct = saleValue > 0 ? Math.round((potentialProfit / saleValue) * 1000) / 10 : 0;
    const healthPct = loadedCount > 0 ? Math.round((healthyStock.length / loadedCount) * 100) : 0;

    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestKey = yest.toISOString().slice(0, 10);

    const validInvoices = invoices.filter((i) => i.status !== 'cancelled');
    const totalSales = validInvoices.reduce((s, i) => s + i.total, 0);

    const todayInvoices = validInvoices.filter((i) => {
      const ms = i.createdAt?.toMillis?.();
      return ms ? new Date(ms).toISOString().slice(0, 10) === todayKey : false;
    });
    const yestSales = validInvoices
      .filter((i) => {
        const ms = i.createdAt?.toMillis?.();
        return ms ? new Date(ms).toISOString().slice(0, 10) === yestKey : false;
      })
      .reduce((s, i) => s + i.total, 0);

    const todaySales = todayInvoices.reduce((s, i) => s + i.total, 0);
    const todayPaid = todayInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const todayDue = todayInvoices.reduce((s, i) => s + i.dueAmount, 0);
    const avgBill = todayInvoices.length > 0 ? Math.round(todaySales / todayInvoices.length) : 0;
    const salesDeltaPct =
      yestSales > 0 ? Math.round(((todaySales - yestSales) / yestSales) * 100) : todaySales > 0 ? 100 : 0;

    const customerDue = customers.reduce((s, c) => s + Math.max(0, c.totalDue), 0);
    const supplierPayable = suppliers.reduce((s, x) => s + Math.max(0, x.balanceDue), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Math.max(0, e.amount), 0);

    return {
      totalProducts,
      totalCategories,
      totalUnits,
      totalSuppliers,
      outOfStock,
      lowStock,
      healthyStock,
      costValue,
      saleValue,
      potentialProfit,
      marginPct,
      healthPct,
      todaySales,
      todayPaid,
      todayDue,
      todayInvoiceCount: todayInvoices.length,
      avgBill,
      salesDeltaPct,
      totalSales,
      customerDue,
      supplierPayable,
      totalExpenses,
    };
  }, [products, totalProductCount, categories, suppliers, customers, invoices, expenses]);

  // 7-day sales trend
  const weeklyTrend = useMemo(() => {
    const days: Array<{ key: string; label: string; sales: number; count: number }> = [];
    const base = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        weekday: 'short',
      });
      days.push({ key, label, sales: 0, count: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      const ms = inv.createdAt?.toMillis?.();
      if (!ms) continue;
      const key = new Date(ms).toISOString().slice(0, 10);
      const slot = dayMap.get(key);
      if (slot) {
        slot.sales += inv.total;
        slot.count += 1;
      }
    }
    return days;
  }, [invoices, lang]);

  // Payment method breakdown
  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      map.set(inv.paymentMethod, (map.get(inv.paymentMethod) || 0) + inv.total);
    }
    const total = Array.from(map.values()).reduce((s, v) => s + v, 0);
    return Array.from(map.entries())
      .map(([method, amount]) => ({
        method,
        label: PAYMENT_LABELS[method as keyof typeof PAYMENT_LABELS]?.[lang] || method,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [invoices, lang]);

  // Top selling products leaderboard
  const topSelling = useMemo(() => {
    const map = new Map<string, { name: string; sku: string; qty: number; revenue: number }>();
    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      for (const item of inv.items || []) {
        const key = item.productId || item.sku || item.name;
        const curr = map.get(key) || { name: item.name, sku: item.sku || '', qty: 0, revenue: 0 };
        curr.qty += item.qty;
        curr.revenue += item.total;
        map.set(key, curr);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [invoices]);

  // Top due customers
  const topDebtors = useMemo(
    () =>
      customers
        .filter((c) => c.totalDue > 0)
        .sort((a, b) => b.totalDue - a.totalDue)
        .slice(0, 5),
    [customers]
  );

  const categoryChartData = useMemo(() => {
    const map = new Map<string, { name: string; cost: number; sale: number; profit: number; count: number }>();
    for (const p of products) {
      const cat = categories.find((c) => c.name === p.category || c.nameBn === p.category);
      const label = cat ? (lang === 'bn' ? cat.nameBn || cat.name : cat.name) : p.category;
      const shortLabel = label.length > 14 ? label.slice(0, 13) + '…' : label;
      const entry = map.get(p.category) || { name: shortLabel, cost: 0, sale: 0, profit: 0, count: 0 };
      const cVal = p.purchasePrice * p.stock;
      const sVal = p.salePrice * p.stock;
      entry.cost += cVal;
      entry.sale += sVal;
      entry.profit += Math.max(0, sVal - cVal);
      entry.count += 1;
      map.set(p.category, entry);
    }
    return Array.from(map.values())
      .sort((a, b) =>
        chartMode === 'value' ? b.sale - a.sale : chartMode === 'profit' ? b.profit - a.profit : b.count - a.count
      )
      .slice(0, 8);
  }, [products, categories, lang, chartMode]);

  const recentlyAdded = useMemo(() => products.slice(0, 5), [products]);
  const recentlyUpdated = useMemo(() => {
    return [...products]
      .sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() ?? 0;
        const tb = b.updatedAt?.toMillis?.() ?? 0;
        return tb - ta;
      })
      .slice(0, 5);
  }, [products]);

  const alertProducts = useMemo(
    () => [...stats.outOfStock, ...stats.lowStock].slice(0, 5),
    [stats.outOfStock, stats.lowStock]
  );

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await loadSampleData();
      notify(tx(lang, 'নমুনা ইলেকট্রিক ও হার্ডওয়্যার ডাটা লোড হয়েছে!', 'Sample electric & hardware data loaded!'), 'success');
    } catch {
      notify(tx(lang, 'ডাটা লোড করতে সমস্যা হয়েছে।', 'Failed to load sample data.'), 'error');
    } finally {
      setSeeding(false);
    }
  };

  // Semi-circle gauge math
  const gaugeR = 76;
  const semiCircumference = Math.PI * gaugeR;
  const gaugeOffset = semiCircumference * (1 - stats.healthPct / 100);
  const gaugeColor =
    stats.healthPct >= 70 ? '#16a34a' : stats.healthPct >= 40 ? '#f59e0b' : '#ef4444';

  const cashCollectionPct =
    stats.todaySales > 0 ? Math.min(100, Math.round((stats.todayPaid / stats.todaySales) * 100)) : 100;

  const quickActions: Array<{
    page: PageId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tint: string;
    iconColor: string;
  }> = [
    { page: 'pos', label: tx(lang, 'POS বিলিং', 'POS Billing'), icon: ShoppingCart, tint: 'bg-orange-50 dark:bg-orange-950/50', iconColor: 'text-[#ff6600]' },
    { page: 'add-product', label: tx(lang, 'পণ্য যোগ করুন', 'Add Product'), icon: PackagePlus, tint: 'bg-amber-50 dark:bg-amber-950/50', iconColor: 'text-amber-600' },
    { page: 'products', label: tx(lang, 'পণ্য তালিকা', 'Product List'), icon: Package, tint: 'bg-blue-50 dark:bg-blue-950/50', iconColor: 'text-[#2563eb]' },
    { page: 'stock', label: tx(lang, 'স্টক ব্যবস্থাপনা', 'Stock'), icon: Boxes, tint: 'bg-emerald-50 dark:bg-emerald-950/50', iconColor: 'text-emerald-600' },
    { page: 'customers', label: tx(lang, 'ক্রেতা ও বাকি', 'Customers'), icon: Users, tint: 'bg-rose-50 dark:bg-rose-950/50', iconColor: 'text-rose-600' },
    { page: 'suppliers', label: tx(lang, 'সরবরাহকারী', 'Suppliers'), icon: Truck, tint: 'bg-cyan-50 dark:bg-cyan-950/50', iconColor: 'text-cyan-600' },
    { page: 'categories', label: tx(lang, 'ক্যাটাগরি', 'Categories'), icon: FolderKanban, tint: 'bg-teal-50 dark:bg-teal-950/50', iconColor: 'text-teal-600' },
    { page: 'import-export', label: tx(lang, 'ইমপোর্ট / এক্সপোর্ট', 'Import / Export'), icon: ArrowLeftRight, tint: 'bg-indigo-50 dark:bg-indigo-950/50', iconColor: 'text-indigo-600' },
    { page: 'backup', label: tx(lang, 'Drive ব্যাকআপ', 'Drive Backup'), icon: Cloud, tint: 'bg-sky-50 dark:bg-sky-950/50', iconColor: 'text-[#2563eb]' },
    { page: 'ai', label: tx(lang, 'স্মার্ট বিজনেস AI', 'Smart AI'), icon: Sparkles, tint: 'bg-violet-50 dark:bg-violet-950/50', iconColor: 'text-violet-600' },
    { page: 'reports', label: tx(lang, 'রিপোর্ট', 'Reports'), icon: BarChart3, tint: 'bg-fuchsia-50 dark:bg-fuchsia-950/50', iconColor: 'text-fuchsia-600' },
  ];

  return (
    <div className="space-y-5">
      {/* Greeting & Today's Date */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold text-slate-900 dark:text-white tracking-tight">
            {tx(lang, `হ্যালো, ${firstName}!`, `Hello, ${firstName}!`)}
          </h1>
          <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-0.5">
            {settings.name} · {settings.address}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-2xl brand-cta-btn text-[13px] font-bold shadow-xs transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{tx(lang, 'নতুন বিল (F2)', 'New Bill (F2)')}</span>
          </button>
          <div className="inline-flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-2 shadow-2xs">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#ff6600] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-[10.5px] text-slate-400 dark:text-slate-500">{today.label}</div>
              <div className="text-[13.5px] font-bold text-slate-900 dark:text-white tabular-nums">
                {today.date}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{today.weekday}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 1-Click Google Drive Auto-Backup Quick Bar */}
      <div className={`rounded-2xl p-3.5 sm:p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        driveConnected
          ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70'
          : 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/70'
      }`}>
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            driveConnected
              ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
              : 'bg-blue-100 dark:bg-blue-900/60 text-[#2563eb] dark:text-blue-300'
          }`}>
            {driveConnected ? <CheckCircle2 className="w-4.5 h-4.5" /> : <Cloud className="w-4.5 h-4.5" />}
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-slate-900 dark:text-white">
              {driveConnected
                ? tx(lang, 'Google Drive ব্যাকআপ সক্রিয় আছে', 'Google Drive backup is connected')
                : tx(lang, 'Google Drive যুক্ত করে রাত ১০টার অটো-ব্যাকআপ চালু করুন', 'Connect Google Drive for daily 10 PM auto-backup')}
            </div>
            <div className="text-[12px] text-slate-600 dark:text-slate-300 truncate">
              {driveConnected
                ? tx(
                    lang,
                    `ফোল্ডার: ${secPrefs.driveFolderName} · প্রতিদিন সময়: ${secPrefs.driveAutoBackupTime}`,
                    `Folder: ${secPrefs.driveFolderName} · Daily at ${secPrefs.driveAutoBackupTime}`
                  )
                : tx(
                    lang,
                    'এক ক্লিকেই আলাদা ফোল্ডার তৈরি হবে এবং যেকোনো Gmail দিয়ে যুক্ত করা যাবে।',
                    'Creates a backup folder in one click. Any Gmail account can connect here.'
                  )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!driveConnected && (
            <button
              type="button"
              onClick={() => void handleQuickConnectDrive()}
              disabled={driveConnecting}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-semibold shadow-xs disabled:opacity-60 whitespace-nowrap"
            >
              {driveConnecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
              {tx(lang, 'Google Drive যুক্ত করুন', 'Connect Google Drive')}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[12px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {tx(lang, 'ব্যাকআপ পেজ', 'Manage Backups')}
          </button>
        </div>
      </div>

      {/* Weekly Backup Reminder Banner */}
      {showBackupBanner && !driveConnected && (
        <div className="bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <DatabaseBackup className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-amber-900 dark:text-amber-100">
                {backupDaysAgo === null
                  ? tx(lang, 'এখনো আপনার দোকানের ব্যাকআপ নেওয়া হয়নি!', 'You have not taken a backup yet!')
                  : tx(lang, `গত ${backupDaysAgo} দিন ধরে ব্যাকআপ নেওয়া হয়নি!`, `Last backup was ${backupDaysAgo} days ago!`)}
              </div>
              <div className="text-[12px] text-amber-800/90 dark:text-amber-200/80">
                {tx(
                  lang,
                  'Gmail হারিয়ে গেলে ডাটা সুরক্ষিত রাখতে এখনই একটি নিরাপদ JSON ব্যাকআপ ডাউনলোড করুন।',
                  'Download an encrypted JSON backup now so your records stay safe even if Gmail is lost.'
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onNavigate('backup')}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[12px] font-semibold whitespace-nowrap"
            >
              {tx(lang, 'ব্যাকআপ নিন', 'Back Up Now')}
            </button>
            <button
              onClick={() => {
                saveSecurityPrefs(uid, { backupReminderDismissedDate: todayIsoDate() });
                setReminderDismissed(true);
              }}
              className="px-2.5 py-2 rounded-xl text-[12px] font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
            >
              {tx(lang, 'পরে', 'Later')}
            </button>
          </div>
        </div>
      )}

      {/* Database Ready Banner (shown when empty) */}
      {products.length === 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#ff6600] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                {tx(lang, 'আপনার পণ্য ডাটাবেস প্রস্তুত', 'Your product database is ready')}
              </h2>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
                {tx(
                  lang,
                  'প্রথম পণ্য যোগ করুন অথবা নমুনা ইলেকট্রিক ও হার্ডওয়্যার ডাটা লোড করে পুরো সিস্টেম দেখুন।',
                  'Add your first product or load sample electric & hardware data to explore the full system.'
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              onClick={() => onNavigate('add-product')}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[13px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              {tx(lang, 'নতুন পণ্য যোগ করুন', 'Add New Product')}
            </button>
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="px-4 py-2 rounded-xl bg-[#ff6600] hover:bg-[#e65c00] disabled:opacity-60 text-white text-[13px] font-semibold transition-colors whitespace-nowrap shadow-xs"
            >
              {seeding
                ? tx(lang, 'লোড হচ্ছে...', 'Loading...')
                : tx(lang, 'নমুনা ডাটা লোড করুন', 'Load Sample Data')}
            </button>
          </div>
        </div>
      )}

      {/* 6 KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          {
            label: tx(lang, 'মোট পণ্য', 'Total Products'),
            sub: tx(lang, 'সক্রিয় SKU', 'Active SKUs'),
            value: stats.totalProducts,
            color: '#f97316',
            dir: 'up' as const,
            pct: stats.totalProducts > 0 ? 78 : 24,
            page: 'products' as PageId,
            pulse: false,
          },
          {
            label: tx(lang, 'মোট ক্যাটাগরি', 'Categories'),
            sub: tx(lang, 'ক্যাটাগরি', 'Groups'),
            value: stats.totalCategories,
            color: '#06b6d4',
            dir: 'down' as const,
            pct: stats.totalCategories > 0 ? 72 : 20,
            page: 'categories' as PageId,
            pulse: false,
          },
          {
            label: tx(lang, 'মোট স্টক ইউনিট', 'Stock Units'),
            sub: tx(lang, 'ইউনিট', 'Units'),
            value: stats.totalUnits,
            color: '#f59e0b',
            dir: 'up' as const,
            pct: stats.totalUnits > 0 ? 68 : 22,
            page: 'stock' as PageId,
            pulse: false,
          },
          {
            label: tx(lang, 'মোট সরবরাহকারী', 'Suppliers'),
            sub: tx(lang, 'নিবন্ধিত সরবরাহকারী', 'Registered'),
            value: stats.totalSuppliers,
            color: '#10b981',
            dir: 'up' as const,
            pct: stats.totalSuppliers > 0 ? 75 : 22,
            page: 'suppliers' as PageId,
            pulse: false,
          },
          {
            label: tx(lang, 'কম স্টক পণ্য', 'Low Stock'),
            sub: tx(lang, 'পুনরায় স্টক দরকার', 'Need restock'),
            value: stats.lowStock.length,
            color: '#6366f1',
            dir: 'up' as const,
            pct: stats.lowStock.length > 0 ? 55 : 22,
            page: 'stock' as PageId,
            pulse: false,
          },
          {
            label: tx(lang, 'স্টক শেষ পণ্য', 'Out of Stock'),
            sub: tx(lang, 'শূন্য স্টক', 'Zero stock'),
            value: stats.outOfStock.length,
            color: '#ef4444',
            dir: 'up' as const,
            pct: stats.outOfStock.length > 0 ? 60 : 22,
            page: 'stock' as PageId,
            pulse: stats.outOfStock.length > 0,
          },
        ].map((kpi, idx) => (
          <button
            key={kpi.label}
            onClick={() => onNavigate(kpi.page)}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="relative bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-center gap-3 text-left hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs min-w-0 card-hover animate-card-pop"
          >
            {kpi.pulse && (
              <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
            )}
            <RingIcon color={kpi.color} direction={kpi.dir} pct={kpi.pct} />
            <div className="min-w-0">
              <div className="text-[22px] font-bold text-slate-900 dark:text-white leading-tight tabular-nums">
                {kpi.value.toLocaleString()}
              </div>
              <div className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 truncate mt-0.5">
                {kpi.label}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                {kpi.sub}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Live Financial Snapshot Strip (with Profit, Delta & Cash/Due Bar) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <button
          onClick={() => onNavigate('invoices')}
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs card-hover"
        >
          <div className="flex items-center justify-between gap-1 text-[11.5px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{tx(lang, 'আজকের বিক্রয়', "Today's Sales")}</span>
            {stats.salesDeltaPct !== 0 && (
              <span
                className={`text-[10.5px] font-bold tabular-nums ${
                  stats.salesDeltaPct > 0 ? 'text-emerald-600' : 'text-rose-500'
                }`}
              >
                {stats.salesDeltaPct > 0 ? `▲${stats.salesDeltaPct}%` : `▼${Math.abs(stats.salesDeltaPct)}%`}
              </span>
            )}
          </div>
          <div className="text-[19px] font-bold text-emerald-600 tabular-nums mt-0.5 truncate">
            {formatCurrency(stats.todaySales, lang, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {stats.todayInvoiceCount} {tx(lang, 'টি বিল', 'bills')} · {tx(lang, 'গড়', 'avg')} {formatCurrency(stats.avgBill, lang, currency)}
          </div>
        </button>

        <button
          onClick={() => onNavigate('reports')}
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs card-hover"
        >
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
            {tx(lang, 'সম্ভাব্য লাভ (স্টক)', 'Est. Stock Profit')}
          </div>
          <div className="text-[19px] font-bold text-[var(--brand-primary)] tabular-nums mt-0.5 truncate">
            {formatCurrency(stats.potentialProfit, lang, currency)}
          </div>
          <div className="text-[11px] text-emerald-600 font-semibold mt-0.5 tabular-nums">
            {tx(lang, 'গড় মার্জিন', 'Avg margin')}: {stats.marginPct}%
          </div>
        </button>

        <button
          onClick={() => onNavigate('customers')}
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs card-hover"
        >
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
            {tx(lang, 'ক্রেতার মোট বাকি', 'Customer Due')}
          </div>
          <div className="text-[19px] font-bold text-rose-600 tabular-nums mt-0.5 truncate">
            {formatCurrency(stats.customerDue, lang, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {topDebtors.length} {tx(lang, 'জন বাকি ক্রেতা', 'customers owing')}
          </div>
        </button>

        <button
          onClick={() => onNavigate('suppliers')}
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs card-hover"
        >
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
            {tx(lang, 'সরবরাহকারী প্রদেয়', 'Supplier Payable')}
          </div>
          <div className="text-[19px] font-bold text-amber-600 tabular-nums mt-0.5 truncate">
            {formatCurrency(stats.supplierPayable, lang, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {suppliers.filter((s) => s.balanceDue > 0).length} {tx(lang, 'জন প্রাপ্য', 'unpaid')}
          </div>
        </button>

        <button
          onClick={() => onNavigate('expenses')}
          className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs card-hover"
        >
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
            {tx(lang, 'মোট খরচ', 'Total Expenses')}
          </div>
          <div className="text-[19px] font-bold text-slate-700 dark:text-slate-200 tabular-nums mt-0.5 truncate">
            {formatCurrency(stats.totalExpenses, lang, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
            {expenses.length} {tx(lang, 'টি এন্ট্রি', 'entries')}
          </div>
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{tx(lang, 'নগদ আদায় হার', 'Collection Rate')}</span>
            <span className="font-bold text-emerald-600 tabular-nums">{cashCollectionPct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-rose-100 dark:bg-rose-950/50 overflow-hidden my-2">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${cashCollectionPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[10.5px] tabular-nums text-slate-500">
            <span>{tx(lang, 'নগদ', 'Paid')}: {formatCurrency(stats.todayPaid, lang, currency)}</span>
            <span>{tx(lang, 'বাকি', 'Due')}: {formatCurrency(stats.todayDue, lang, currency)}</span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Category Chart with Value / Count / Profit switch */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div>
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white">
                {tx(lang, 'ক্যাটাগরি অনুযায়ী পণ্য', 'Products by Category')}
              </h2>
              <div className="flex items-center gap-4 mt-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#ff6600]" />
                  {chartMode === 'value'
                    ? tx(lang, 'সম্ভাব্য বিক্রয়মূল্য', 'Potential Sale')
                    : chartMode === 'profit'
                      ? tx(lang, 'সম্ভাব্য লাভ', 'Est. Profit')
                      : tx(lang, 'পণ্য সংখ্যা', 'Product Count')}
                </span>
                {chartMode === 'value' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#1e3a5f] dark:bg-blue-400" />
                    {tx(lang, 'মজুদ ক্রয়মূল্য', 'Stock Cost')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-[12px]">
                <button
                  onClick={() => setChartMode('value')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    chartMode === 'value'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'মূল্য', 'Value')}
                </button>
                <button
                  onClick={() => setChartMode('profit')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    chartMode === 'profit'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'লাভ', 'Profit')}
                </button>
                <button
                  onClick={() => setChartMode('count')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    chartMode === 'count'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tx(lang, 'সংখ্যা', 'Count')}
                </button>
              </div>
              <button
                onClick={() => onNavigate('categories')}
                className="text-[12.5px] font-semibold text-[#2563eb] hover:underline whitespace-nowrap"
              >
                {tx(lang, 'সব দেখুন →', 'View all →')}
              </button>
            </div>
          </div>

          <div className="h-[260px] w-full flex items-center justify-center mt-2">
            {categoryChartData.length === 0 ? (
              <div className="text-center">
                <p className="text-[13.5px] text-slate-400 dark:text-slate-500">
                  {tx(lang, 'কোনো তথ্য পাওয়া যায়নি', 'No data found')}
                </p>
                <button
                  onClick={() => onNavigate('add-product')}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563eb] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tx(lang, 'প্রথম পণ্য যোগ করুন', 'Add first product')}
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 10, right: 8, left: 0, bottom: 20 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                      borderColor: theme === 'dark' ? '#334155' : '#e2e8f0',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(val) =>
                      chartMode === 'count' ? Number(val) : formatCurrency(Number(val), lang, currency)
                    }
                  />
                  {chartMode === 'value' ? (
                    <>
                      <Bar
                        dataKey="cost"
                        name={tx(lang, 'মজুদ ক্রয়মূল্য', 'Stock Cost')}
                        fill={theme === 'dark' ? '#60a5fa' : '#1e3a5f'}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="sale"
                        name={tx(lang, 'সম্ভাব্য বিক্রয়মূল্য', 'Potential Sale')}
                        fill="#ff6600"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </>
                  ) : chartMode === 'profit' ? (
                    <Bar
                      dataKey="profit"
                      name={tx(lang, 'সম্ভাব্য লাভ', 'Est. Profit')}
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  ) : (
                    <Bar
                      dataKey="count"
                      name={tx(lang, 'পণ্য সংখ্যা', 'Products')}
                      fill="#ff6600"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Right: Stock Health Gauge */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white">
              {tx(lang, 'স্টক অবস্থার চিত্র', 'Stock Health')}
            </h2>
            <button
              onClick={() => onNavigate('stock')}
              className="text-[12.5px] font-semibold text-[#2563eb] hover:underline whitespace-nowrap"
            >
              {tx(lang, 'সব দেখুন →', 'View all →')}
            </button>
          </div>

          <div className="flex flex-col items-center justify-center py-4">
            <div className="relative w-[220px] h-[126px] flex items-end justify-center">
              <svg viewBox="0 0 200 112" className="w-full h-full">
                <path
                  d="M 24 100 A 76 76 0 0 1 176 100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  strokeLinecap="round"
                  className="text-slate-200/90 dark:text-slate-800"
                />
                {stats.healthPct > 0 && (
                  <path
                    d="M 24 100 A 76 76 0 0 1 176 100"
                    fill="none"
                    stroke={gaugeColor}
                    strokeWidth="16"
                    strokeLinecap="round"
                    strokeDasharray={semiCircumference}
                    strokeDashoffset={gaugeOffset}
                    className="animate-gauge-sweep"
                  />
                )}
              </svg>
              <div className="absolute bottom-1 flex flex-col items-center">
                <div className="w-9 h-9 rounded-full bg-orange-50 dark:bg-orange-950/50 text-[#ff6600] flex items-center justify-center mb-1">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-[28px] font-bold text-slate-900 dark:text-white leading-none tabular-nums">
                  {stats.healthPct}%
                </div>
              </div>
            </div>
            <div className="w-[180px] flex justify-between text-[11px] font-medium text-slate-400 mt-1 tabular-nums">
              <span>0%</span>
              <span>100%</span>
            </div>
          </div>

          <div className="grid grid-cols-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <div>
              <div className="text-[18px] font-bold text-emerald-600 tabular-nums">
                {stats.healthyStock.length}
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
                {tx(lang, 'পর্যাপ্ত', 'Healthy')}
              </div>
            </div>
            <div>
              <div className="text-[18px] font-bold text-amber-500 tabular-nums">
                {stats.lowStock.length}
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
                {tx(lang, 'কম স্টক', 'Low Stock')}
              </div>
            </div>
            <div>
              <div className="text-[18px] font-bold text-rose-600 tabular-nums">
                {stats.outOfStock.length}
              </div>
              <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
                {tx(lang, 'স্টক শেষ', 'Out of Stock')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Sales Trend & Payment Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              {tx(lang, 'গত ৭ দিনের বিক্রয় প্রবণতা', '7-Day Sales Trend')}
            </h2>
            <span className="text-[12px] font-semibold text-slate-500 tabular-nums">
              {tx(lang, 'মোট', 'Total')}: {formatCurrency(stats.totalSales, lang, currency)}
            </span>
          </div>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: theme === 'dark' ? '#94a3b8' : '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff',
                    borderColor: theme === 'dark' ? '#334155' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(v) => formatCurrency(Number(v), lang, currency)}
                />
                <Area type="monotone" dataKey="sales" name={tx(lang, 'বিক্রয়', 'Sales')} stroke="#10b981" strokeWidth={2.5} fill="url(#salesFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#2563eb]" />
              {tx(lang, 'পেমেন্ট মাধ্যম বিশ্লেষণ', 'Payment Method Breakdown')}
            </h2>
            <button onClick={() => onNavigate('invoices')} className="text-[12px] font-semibold text-[#2563eb] hover:underline">
              {tx(lang, 'সব দেখুন', 'View all')}
            </button>
          </div>
          {paymentBreakdown.length === 0 ? (
            <div className="h-[180px] flex items-center justify-center text-[13px] text-slate-400">
              {tx(lang, 'এখনো কোনো বিক্রয় হয়নি', 'No sales recorded yet')}
            </div>
          ) : (
            <div className="space-y-3 mt-2">
              {paymentBreakdown.map((pm) => (
                <div key={pm.method} className="space-y-1">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{pm.label}</span>
                    <span className="tabular-nums text-slate-900 dark:text-white font-bold">
                      {formatCurrency(pm.amount, lang, currency)}{' '}
                      <span className="text-[11px] font-medium text-slate-400">({pm.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-500"
                      style={{ width: `${pm.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Valuation Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Boxes className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
                {tx(lang, 'মজুদ ক্রয়মূল্য', 'Stock Cost Value')}
              </div>
              <div className="text-[22px] font-bold text-slate-900 dark:text-white tabular-nums truncate">
                {formatCurrency(stats.costValue, lang, currency)}
              </div>
            </div>
          </div>
          <button
            onClick={() => onNavigate('reports')}
            className="text-[13px] font-semibold text-[#2563eb] hover:underline whitespace-nowrap shrink-0"
          >
            {tx(lang, 'রিপোর্ট →', 'Reports →')}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#ff6600] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
                {tx(lang, 'সম্ভাব্য বিক্রয়মূল্য', 'Potential Sale Value')}
              </div>
              <div className="text-[22px] font-bold text-[#ff6600] tabular-nums truncate">
                {formatCurrency(stats.saleValue, lang, currency)}
              </div>
            </div>
          </div>
          <button
            onClick={() => onNavigate('stock')}
            className="text-[13px] font-semibold text-[#ff6600] hover:underline whitespace-nowrap shrink-0"
          >
            {tx(lang, 'স্টক ব্যবস্থাপনা →', 'Stock Management →')}
          </button>
        </div>
      </div>

      {/* Top Selling Products & Top Due Customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              {tx(lang, 'সর্বাধিক বিক্রিত পণ্য', 'Top Selling Products')}
            </h3>
            <button onClick={() => onNavigate('invoices')} className="text-[12.5px] font-semibold text-[#2563eb] hover:underline">
              {tx(lang, 'সব দেখুন', 'View all')}
            </button>
          </div>
          {topSelling.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-400">
              {tx(lang, 'POS থেকে বিক্রয় শুরু হলে এখানে শীর্ষ পণ্য দেখা যাবে।', 'Top sellers appear here after POS sales.')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {topSelling.map((item, idx) => (
                <div key={item.sku + idx} className="flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono truncate">{item.sku} · {item.qty} {tx(lang, 'টি বিক্রি', 'sold')}</div>
                    </div>
                  </div>
                  <div className="text-[13px] font-bold text-emerald-600 tabular-nums shrink-0">
                    {formatCurrency(item.revenue, lang, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-rose-500" />
              {tx(lang, 'শীর্ষ বাকি ক্রেতা তালিকা', 'Top Due Customers')}
            </h3>
            <button onClick={() => onNavigate('customers')} className="text-[12.5px] font-semibold text-[#2563eb] hover:underline">
              {tx(lang, 'আদায় করুন →', 'Collect →')}
            </button>
          </div>
          {topDebtors.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-slate-400">
              {tx(lang, 'কোনো ক্রেতার বাকি নেই। দারুণ!', 'Zero unpaid customer dues!')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {topDebtors.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onNavigate('customers')}
                  className="w-full flex items-center justify-between gap-3 py-2 px-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/25 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">{c.name}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">{c.phone || c.address || '—'}</div>
                  </div>
                  <div className="text-[13px] font-bold text-rose-600 tabular-nums shrink-0">
                    {formatCurrency(c.totalDue, lang, currency)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recently Added & Recently Updated */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          {
            title: tx(lang, 'সম্প্রতি যোগ করা পণ্য', 'Recently Added Products'),
            items: recentlyAdded,
          },
          {
            title: tx(lang, 'সম্প্রতি আপডেট হওয়া পণ্য', 'Recently Updated Products'),
            items: recentlyUpdated,
          },
        ].map((box) => (
          <div
            key={box.title}
            className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs"
          >
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#ff6600]" />
                {box.title}
              </h3>
              <button
                onClick={() => onNavigate('products')}
                className="text-[12.5px] font-semibold text-[#2563eb] hover:underline"
              >
                {tx(lang, 'সব দেখুন', 'View all')}
              </button>
            </div>
            {box.items.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-slate-400 dark:text-slate-500">
                {tx(lang, 'কোনো তথ্য পাওয়া যায়নি', 'No data found')}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {box.items.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {p.name}
                      </div>
                      <div className="text-[11.5px] text-slate-500 font-mono truncate">
                        {p.sku} · {p.category}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[13px] font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(p.salePrice, lang, currency)}
                      </div>
                      <div
                        className={`text-[11px] font-medium tabular-nums ${
                          p.stock === 0
                            ? 'text-rose-600'
                            : p.stock <= p.minStock
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                        }`}
                      >
                        {p.stock} {p.unit}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bottom 3-Column Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Low Stock Alert */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              {tx(lang, 'কম স্টক সতর্কতা', 'Low Stock Alerts')}
            </h3>
            <button
              onClick={() => onNavigate('stock')}
              className="text-[12.5px] font-semibold text-[#2563eb] hover:underline"
            >
              {tx(lang, 'সব দেখুন', 'View all')}
            </button>
          </div>
          {alertProducts.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-slate-400 dark:text-slate-500">
              {tx(lang, 'সব পণ্যের স্টক ন্যূনতম সীমার উপরে আছে।', 'All products are above minimum stock levels.')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {alertProducts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onNavigate('stock')}
                  className="w-full flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">{p.sku}</div>
                  </div>
                  <span
                    className={`text-[11.5px] font-bold tabular-nums whitespace-nowrap ${
                      p.stock === 0 ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  >
                    {p.stock === 0
                      ? tx(lang, 'শেষ (0)', 'Out (0)')
                      : `${p.stock}/${p.minStock} ${p.unit}`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#ff6600]" />
              {tx(lang, 'সাম্প্রতিক কার্যক্রম', 'Recent Activity')}
            </h3>
            <button
              onClick={() => onNavigate('logs')}
              className="text-[12.5px] font-semibold text-[#2563eb] hover:underline"
            >
              {tx(lang, 'সব দেখুন', 'View all')}
            </button>
          </div>
          {logs.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-slate-400 dark:text-slate-500">
              {tx(lang, 'কোনো তথ্য পাওয়া যায়নি', 'No activity recorded yet')}
            </div>
          ) : (
            <div className="space-y-3">
              {logs.slice(0, 5).map((l) => (
                <div key={l.id} className="flex items-start justify-between gap-2 text-[12.5px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {l.action}
                    </div>
                    <div className="text-[11.5px] text-slate-500 truncate">
                      {l.entityName}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {formatDateTime(l.createdAt, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-2xs">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-3.5">
            <LayoutGrid className="w-4 h-4 text-cyan-500" />
            {tx(lang, 'দ্রুত কাজ', 'Quick Actions')}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {quickActions.slice(0, 10).map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.page}
                  onClick={() => onNavigate(qa.page)}
                  className="flex items-center gap-2 p-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 text-left min-w-0 card-hover"
                >
                  <div className={`w-7 h-7 rounded-lg ${qa.tint} ${qa.iconColor} flex items-center justify-center shrink-0`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[12px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {qa.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
