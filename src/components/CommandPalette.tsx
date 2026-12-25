import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  LayoutGrid,
  Package,
  PackagePlus,
  FolderKanban,
  Boxes,
  Truck,
  ArrowLeftRight,
  DatabaseBackup,
  BarChart3,
  Bell,
  History,
  Trash2,
  Settings,
  ShoppingCart,
  ReceiptText,
  ShoppingBag,
  Users,
  Wallet,
  Calculator,
  ShieldCheck,
  QrCode,
  Sparkles,
  Moon,
  Sun,
  Globe,
  Lock,
  Maximize2,
  Printer,
  Keyboard,
  CornerDownLeft,
  MonitorDown,
  Wrench,
  FileSpreadsheet,
  CalendarCheck,
} from 'lucide-react';
import { PageId } from '../types';
import { useShop } from '../context/ShopContext';
import { NAV_LABELS, tx } from '../data/i18n';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onToggleSidebar: () => void;
  onToggleFullscreen: () => void;
  onLock: () => void;
  onOpenShortcuts: () => void;
  onOpenDesktopShortcut: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

const PAGE_ICONS: Record<PageId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutGrid,
  products: Package,
  'add-product': PackagePlus,
  categories: FolderKanban,
  stock: Boxes,
  suppliers: Truck,
  'import-export': ArrowLeftRight,
  backup: DatabaseBackup,
  reports: BarChart3,
  notifications: Bell,
  logs: History,
  'recycle-bin': Trash2,
  settings: Settings,
  pos: ShoppingCart,
  invoices: ReceiptText,
  purchases: ShoppingBag,
  customers: Users,
  expenses: Wallet,
  accounting: Calculator,
  warranty: ShieldCheck,
  barcode: QrCode,
  ai: Sparkles,
  electricians: Wrench,
  quotations: FileSpreadsheet,
  closing: CalendarCheck,
};

const PAGE_SHORTCUTS: Partial<Record<PageId, string>> = {
  dashboard: 'F1',
  pos: 'F2',
  products: 'F3',
  'add-product': 'F4',
  stock: 'F6',
  invoices: 'F7',
  customers: 'F8',
  ai: 'F9',
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onToggleTheme,
  onToggleLanguage,
  onToggleSidebar,
  onToggleFullscreen,
  onLock,
  onOpenShortcuts,
  onOpenDesktopShortcut,
}) => {
  const { lang, theme, products } = useShop();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const pages: CommandItem[] = (Object.keys(NAV_LABELS) as PageId[]).map((pageId) => ({
      id: `nav-${pageId}`,
      label: NAV_LABELS[pageId][lang],
      group: tx(lang, 'পেজ ও মডিউল', 'Pages'),
      shortcut: PAGE_SHORTCUTS[pageId],
      icon: PAGE_ICONS[pageId],
      action: () => onNavigate(pageId),
    }));

    const actions: CommandItem[] = [
      {
        id: 'act-fullscreen',
        label: tx(lang, 'ফুলস্ক্রিন চালু / বন্ধ করুন', 'Toggle Fullscreen Mode'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'F11',
        icon: Maximize2,
        action: onToggleFullscreen,
      },
      {
        id: 'act-sidebar',
        label: tx(lang, 'সাইডবার বড় / ছোট করুন', 'Toggle Sidebar Width'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'Alt+B',
        icon: LayoutGrid,
        action: onToggleSidebar,
      },
      {
        id: 'act-theme',
        label:
          theme === 'dark'
            ? tx(lang, 'লাইট মোড চালু করুন', 'Switch to Light Mode')
            : tx(lang, 'ডার্ক মোড চালু করুন', 'Switch to Dark Mode'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'Alt+D',
        icon: theme === 'dark' ? Sun : Moon,
        action: onToggleTheme,
      },
      {
        id: 'act-lang',
        label: tx(lang, 'ভাষা পরিবর্তন (বাংলা / English)', 'Switch Language (BN / EN)'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'Alt+N',
        icon: Globe,
        action: onToggleLanguage,
      },
      {
        id: 'act-print',
        label: tx(lang, 'বর্তমান পেজ প্রিন্ট করুন', 'Print Current Screen'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'Ctrl+P',
        icon: Printer,
        action: () => window.print(),
      },
      {
        id: 'act-lock',
        label: tx(lang, 'কাউন্টার স্ক্রিন লক করুন', 'Lock Shop Screen'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'Alt+L',
        icon: Lock,
        action: onLock,
      },
      {
        id: 'act-desktop-shortcut',
        label: tx(lang, 'ডেস্কটপ শর্টকাট তৈরি / অ্যাপ ইনস্টল', 'Create Desktop Shortcut / Install App'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        icon: MonitorDown,
        action: onOpenDesktopShortcut,
      },
      {
        id: 'act-shortcuts',
        label: tx(lang, 'সব কীবোর্ড শর্টকাট দেখুন', 'View Keyboard Shortcuts Guide'),
        group: tx(lang, 'PC কন্ট্রোল', 'PC Controls'),
        shortcut: 'Shift+?',
        icon: Keyboard,
        action: onOpenShortcuts,
      },
    ];

    return [...actions, ...pages];
  }, [lang, theme, onNavigate, onToggleFullscreen, onToggleSidebar, onToggleTheme, onToggleLanguage, onLock, onOpenShortcuts, onOpenDesktopShortcut]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 14);
    const matchedCmds = commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.shortcut && c.shortcut.toLowerCase().includes(q))
    );
    const matchedProds: CommandItem[] = products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q))
      .slice(0, 5)
      .map((p) => ({
        id: `prod-${p.id}`,
        label: `${p.name} (${p.sku}) · স্টক: ${p.stock}`,
        group: tx(lang, 'পণ্য', 'Products'),
        icon: Package,
        action: () => onNavigate('products'),
      }));
    return [...matchedCmds, ...matchedProds].slice(0, 18);
  }, [commands, products, query, lang, onNavigate]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].action();
      onClose();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-4 no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tx(lang, 'PC কুইক কন্ট্রোল প্যালেট', 'PC Quick Command Palette')}
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-card-pop"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 h-13 border-b border-slate-100 dark:border-slate-800">
          <Search className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx(
              lang,
              'যেকোনো পেজ, পণ্য, বা PC কন্ট্রোল লিখুন... (যেমন: POS, থিম, ফুলস্ক্রিন)',
              'Type a page, product SKU, or PC command...'
            )}
            className="w-full bg-transparent text-[14px] text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
          />
          <kbd className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              {tx(lang, 'কোনো কমান্ড বা পণ্য পাওয়া যায়নি', 'No matching command or product')}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    isSelected
                      ? 'bg-[var(--brand-primary-soft)] text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[var(--brand-primary)]' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold truncate">{item.label}</div>
                      <div className="text-[11px] text-slate-400">{item.group}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.shortcut && (
                      <kbd className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        {item.shortcut}
                      </kbd>
                    )}
                    {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-[var(--brand-primary)]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between text-[11px] text-slate-500">
          <span>↑↓ {tx(lang, 'নির্বাচন', 'Navigate')} · Enter {tx(lang, 'খুলুন', 'Run')}</span>
          <span>Ctrl+Shift+P / Alt+K</span>
        </div>
      </div>
    </div>
  );
};
