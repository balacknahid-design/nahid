import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ShieldCheck, X, CheckCircle2, AlertCircle, Zap } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShopProvider, useShop } from './context/ShopContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { LoginScreen } from './components/LoginScreen';
import { VerifyEmailScreen } from './components/VerifyEmailScreen';
import { LockScreen } from './components/LockScreen';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CommandPalette } from './components/CommandPalette';
import { ShortcutsModal } from './components/ShortcutsModal';
import { DesktopShortcutModal } from './components/DesktopShortcutButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { DriveAutoBackupWatcher } from './components/DriveAutoBackupWatcher';
import { Dashboard } from './pages/Dashboard';
import { PageId, Product } from './types';
import { applyAccentTheme, getSavedAccentTheme } from './utils/theme';
import { getSecurityPrefs } from './utils/security';

// Lazy-load secondary modules for ultra-fast initial boot on PC and mobile
const Products = lazy(() => import('./pages/Products').then((m) => ({ default: m.Products })));
const AddProduct = lazy(() => import('./pages/AddProduct').then((m) => ({ default: m.AddProduct })));
const Categories = lazy(() => import('./pages/Categories').then((m) => ({ default: m.Categories })));
const StockManagement = lazy(() => import('./pages/StockManagement').then((m) => ({ default: m.StockManagement })));
const Suppliers = lazy(() => import('./pages/Suppliers').then((m) => ({ default: m.Suppliers })));
const POS = lazy(() => import('./pages/POS').then((m) => ({ default: m.POS })));
const Invoices = lazy(() => import('./pages/Invoices').then((m) => ({ default: m.Invoices })));
const Purchases = lazy(() => import('./pages/Purchases').then((m) => ({ default: m.Purchases })));
const Customers = lazy(() => import('./pages/Customers').then((m) => ({ default: m.Customers })));
const Expenses = lazy(() => import('./pages/Expenses').then((m) => ({ default: m.Expenses })));
const Accounting = lazy(() => import('./pages/Accounting').then((m) => ({ default: m.Accounting })));
const WarrantyPage = lazy(() => import('./pages/Warranty').then((m) => ({ default: m.WarrantyPage })));
const BarcodeQR = lazy(() => import('./pages/BarcodeQR').then((m) => ({ default: m.BarcodeQR })));
const Reports = lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })));
const ImportExport = lazy(() => import('./pages/ImportExport').then((m) => ({ default: m.ImportExport })));
const BackupRestore = lazy(() => import('./pages/BackupRestore').then((m) => ({ default: m.BackupRestore })));
const NotificationsPage = lazy(() => import('./pages/Notifications').then((m) => ({ default: m.NotificationsPage })));
const ActivityLogs = lazy(() => import('./pages/ActivityLogs').then((m) => ({ default: m.ActivityLogs })));
const RecycleBin = lazy(() => import('./pages/RecycleBin').then((m) => ({ default: m.RecycleBin })));
const SettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.SettingsPage })));
const SmartAI = lazy(() => import('./pages/SmartAI').then((m) => ({ default: m.SmartAI })));
const Electricians = lazy(() => import('./pages/Electricians').then((m) => ({ default: m.Electricians })));
const Quotations = lazy(() => import('./pages/Quotations').then((m) => ({ default: m.Quotations })));
const DayClosing = lazy(() => import('./pages/DayClosing').then((m) => ({ default: m.DayClosing })));

function PageSkeleton() {
  return (
    <div className="space-y-4 animate-page-enter" aria-busy="true">
      <div className="h-8 w-52 rounded-xl skeleton-shimmer" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="h-24 rounded-2xl skeleton-shimmer" />
        <div className="h-24 rounded-2xl skeleton-shimmer" />
        <div className="h-24 rounded-2xl skeleton-shimmer" />
        <div className="h-24 rounded-2xl skeleton-shimmer" />
      </div>
      <div className="h-64 rounded-2xl skeleton-shimmer" />
    </div>
  );
}

function AppShell() {
  const { user, authReady, dataLoading, settings, toasts, dismissToast, lang, toggleTheme, setLanguage } = useShop();
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('an_electric_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [locked, setLocked] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [desktopShortcutOpen, setDesktopShortcutOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    applyAccentTheme(getSavedAccentTheme());
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('an_electric_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Idle Auto-Lock Timer when real PIN lock is enabled
  useEffect(() => {
    if (!user || !user.emailVerified || locked) return;
    let idleTimer: number | null = null;

    const resetTimer = () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      const prefs = getSecurityPrefs(user.uid);
      if (!prefs.pinEnabled || prefs.autoLockMinutes <= 0) return;
      idleTimer = window.setTimeout(() => {
        setLocked(true);
      }, prefs.autoLockMinutes * 60 * 1000);
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'touchstart', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    window.addEventListener('an-electric-security-changed', resetTimer);
    resetTimer();

    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      window.removeEventListener('an-electric-security-changed', resetTimer);
    };
  }, [user, locked]);

  // Global PC Keyboard Control Engine (F1–F9, Alt+K/B/D/N/L, Ctrl+Shift+P, Shift+?)
  useEffect(() => {
    if (!user || !user.emailVerified || locked) return;
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'p') || (e.altKey && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleTheme();
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setLanguage(lang === 'bn' ? 'en' : 'bn');
        return;
      }
      if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setLocked(true);
        return;
      }
      if (e.shiftKey && e.key === '?' && !isTypingTarget(e.target)) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      // Function-key rapid desktop navigation
      const fnMap: Record<string, PageId> = {
        F1: 'dashboard',
        F2: 'pos',
        F3: 'products',
        F4: 'add-product',
        F6: 'stock',
        F7: 'invoices',
        F8: 'customers',
        F9: 'ai',
      };
      if (fnMap[e.key]) {
        e.preventDefault();
        if (fnMap[e.key] !== 'add-product') setEditingProduct(null);
        setActivePage(fnMap[e.key]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, locked, lang, toggleTheme, setLanguage]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f7fb] dark:bg-[#0b1120] gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#ff7a1a] to-[#ff5500] text-white flex items-center justify-center shadow-md animate-zap-glow">
          <Zap className="w-6 h-6 fill-white" />
        </div>
        <div className="text-sm font-medium text-slate-500">লোড হচ্ছে...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (!user.emailVerified) {
    return <VerifyEmailScreen />;
  }

  const navigate = (page: PageId) => {
    if (page !== 'add-product') setEditingProduct(null);
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditProduct = (p: Product) => {
    setEditingProduct(p);
    setActivePage('add-product');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard onNavigate={navigate} />;
      case 'products':
        return <Products onNavigate={navigate} onEditProduct={handleEditProduct} />;
      case 'add-product':
        return (
          <AddProduct
            editingProduct={editingProduct}
            onClearEdit={() => setEditingProduct(null)}
            onNavigate={navigate}
          />
        );
      case 'categories':
        return <Categories />;
      case 'stock':
        return <StockManagement />;
      case 'suppliers':
        return <Suppliers />;
      case 'pos':
        return <POS />;
      case 'invoices':
        return <Invoices />;
      case 'purchases':
        return <Purchases />;
      case 'customers':
        return <Customers />;
      case 'expenses':
        return <Expenses />;
      case 'accounting':
        return <Accounting />;
      case 'warranty':
        return <WarrantyPage />;
      case 'barcode':
        return <BarcodeQR />;
      case 'reports':
        return <Reports />;
      case 'import-export':
        return <ImportExport />;
      case 'backup':
        return <BackupRestore />;
      case 'notifications':
        return <NotificationsPage />;
      case 'logs':
        return <ActivityLogs />;
      case 'recycle-bin':
        return <RecycleBin />;
      case 'settings':
        return <SettingsPage onNavigate={navigate} />;
      case 'ai':
        return <SmartAI />;
      case 'electricians':
        return <Electricians />;
      case 'quotations':
        return <Quotations onNavigate={navigate} />;
      case 'closing':
        return <DayClosing />;
      default:
        return <Dashboard onNavigate={navigate} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#f4f7fb] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      <Sidebar
        activePage={activePage}
        onNavigate={navigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip pb-20 lg:pb-0">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleSidebar={toggleSidebar}
          onNavigate={navigate}
          onLock={() => setLocked(true)}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />

        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto min-w-0">
          {dataLoading && (
            <div className="mb-3 h-1 w-full rounded-full overflow-hidden bg-slate-200/70 dark:bg-slate-800">
              <div className="h-full w-1/2 rounded-full skeleton-shimmer bg-[var(--brand-primary)]" />
            </div>
          )}
          <div key={activePage} className="animate-page-enter">
            <Suspense fallback={<PageSkeleton />}>{renderPage()}</Suspense>
          </div>
          {dataLoading && (
            <span className="sr-only">
              {lang === 'bn' ? 'ক্লাউড ডাটা সিঙ্ক হচ্ছে' : 'Syncing shop data'}
            </span>
          )}
        </main>

        <footer className="border-t border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] text-slate-500 dark:text-slate-400 bg-white/60 dark:bg-slate-900/40 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#ff6600] shrink-0" />
            <strong className="text-slate-800 dark:text-slate-200 truncate">{settings.name}</strong>
            <span aria-hidden="true" className="hidden sm:inline">|</span>
            <span className="hidden sm:inline truncate">{settings.address}</span>
          </div>
          <div className="truncate">{settings.nameBn || settings.name}</div>
        </footer>
      </div>

      <MobileBottomNav activePage={activePage} onNavigate={navigate} />

      {/* Live animated toast stack */}
      <div className="fixed bottom-20 lg:bottom-4 right-4 z-50 space-y-2 max-w-sm no-print" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-[13px] font-medium border animate-toast-in ${
              t.type === 'error'
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
            )}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismissToast(t.id)} aria-label="Close" className="opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
        onToggleTheme={toggleTheme}
        onToggleLanguage={() => setLanguage(lang === 'bn' ? 'en' : 'bn')}
        onToggleSidebar={toggleSidebar}
        onToggleFullscreen={toggleFullscreen}
        onLock={() => setLocked(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenDesktopShortcut={() => setDesktopShortcutOpen(true)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <DesktopShortcutModal open={desktopShortcutOpen} onClose={() => setDesktopShortcutOpen(false)} />
      <OfflineIndicator />
      <DriveAutoBackupWatcher />

      {locked && (
        <LockScreen
          onUnlock={() => setLocked(false)}
          onGoToSecurity={() => navigate('settings')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ShopProvider>
        <AppShell />
      </ShopProvider>
    </ErrorBoundary>
  );
}
