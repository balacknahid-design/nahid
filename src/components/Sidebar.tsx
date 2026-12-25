import React, { useState } from 'react';
import {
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
  Zap,
  ChevronDown,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Wrench,
  FileSpreadsheet,
  CalendarCheck,
} from 'lucide-react';
import { PageId } from '../types';
import { useShop } from '../context/ShopContext';
import { NAV_LABELS, tx } from '../data/i18n';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const INVENTORY_ITEMS: Array<{ id: PageId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', icon: LayoutGrid },
  { id: 'products', icon: Package },
  { id: 'add-product', icon: PackagePlus },
  { id: 'categories', icon: FolderKanban },
  { id: 'stock', icon: Boxes },
  { id: 'suppliers', icon: Truck },
  { id: 'import-export', icon: ArrowLeftRight },
  { id: 'backup', icon: DatabaseBackup },
  { id: 'reports', icon: BarChart3 },
  { id: 'notifications', icon: Bell },
  { id: 'logs', icon: History },
  { id: 'recycle-bin', icon: Trash2 },
  { id: 'settings', icon: Settings },
];

const SHOP_OPS_ITEMS: Array<{
  id: PageId;
  icon: React.ComponentType<{ className?: string }>;
  tag?: string;
}> = [
  { id: 'pos', icon: ShoppingCart },
  { id: 'invoices', icon: ReceiptText },
  { id: 'quotations', icon: FileSpreadsheet },
  { id: 'purchases', icon: ShoppingBag },
  { id: 'customers', icon: Users },
  { id: 'electricians', icon: Wrench },
  { id: 'expenses', icon: Wallet },
  { id: 'accounting', icon: Calculator },
  { id: 'closing', icon: CalendarCheck },
  { id: 'warranty', icon: ShieldCheck },
  { id: 'barcode', icon: QrCode },
  { id: 'ai', icon: Sparkles, tag: 'AI' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { lang, settings, notifications, deletedProducts } = useShop();
  const [opsOpen, setOpsOpen] = useState(true);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const renderContent = (isMobileDrawer = false) => {
    const mini = collapsed && !isMobileDrawer;
    return (
      <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 select-none">
        {/* Brand header */}
        <div
          className={`flex items-center gap-3 px-4 h-[68px] border-b border-slate-100 dark:border-slate-800/80 shrink-0 ${
            mini ? 'justify-center px-2' : 'justify-between'
          }`}
        >
          <button
            onClick={() => {
              onNavigate('dashboard');
              onCloseMobile();
            }}
            className="flex items-center gap-3 min-w-0 text-left focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#ff7a1a] to-[#ff5500] text-white flex items-center justify-center shadow-sm shrink-0">
              <Zap className="w-5 h-5 fill-white" />
            </div>
            {!mini && (
              <div className="min-w-0 leading-tight">
                <div className="text-[14px] font-bold text-slate-900 dark:text-white truncate">
                  {lang === 'bn' ? settings.nameBn || settings.name : settings.name}
                </div>
                <div className="text-[11px] font-medium text-[#ff6600] truncate mt-0.5">
                  {lang === 'bn' ? settings.tagline || 'প্রোডাক্ট ম্যানেজার' : 'Product Manager'}
                </div>
              </div>
            )}
          </button>
          {isMobileDrawer && (
            <button
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Scrollable nav list */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {/* Group 1: Product Manager */}
          <div>
            {!mini && (
              <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {tx(lang, 'প্রোডাক্ট ম্যানেজার', 'Product Manager')}
              </div>
            )}
            <ul className="space-y-0.5">
              {INVENTORY_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                const badgeCount =
                  item.id === 'notifications'
                    ? unreadCount
                    : item.id === 'recycle-bin'
                      ? deletedProducts.length
                      : 0;
                return (
                  <li key={item.id}>
                    <button
                      title={mini ? NAV_LABELS[item.id][lang] : undefined}
                      onClick={() => {
                        onNavigate(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-3 rounded-xl text-[13.5px] font-medium transition-colors ${
                        mini ? 'justify-center px-0 py-2.5' : 'px-3 py-2.5'
                      } ${
                        active
                          ? 'brand-active-nav'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                      {!mini && (
                        <>
                          <span className="truncate whitespace-nowrap flex-1 text-left">
                            {NAV_LABELS[item.id][lang]}
                          </span>
                          {badgeCount > 0 && (
                            <span
                              className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : item.id === 'notifications'
                                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/70 dark:text-rose-400'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Group 2: Shop Operations */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
            {!mini && (
              <button
                onClick={() => setOpsOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
              >
                <span>{tx(lang, 'দোকান কার্যক্রম', 'Shop Operations')}</span>
                {opsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
            {(opsOpen || mini) && (
              <ul className="space-y-0.5">
                {SHOP_OPS_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        title={mini ? NAV_LABELS[item.id][lang] : undefined}
                        onClick={() => {
                          onNavigate(item.id);
                          onCloseMobile();
                        }}
                        className={`w-full flex items-center gap-3 rounded-xl text-[13.5px] font-medium transition-colors ${
                          mini ? 'justify-center px-0 py-2.5' : 'px-3 py-2.5'
                        } ${
                          active
                            ? 'brand-active-nav'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                        {!mini && (
                          <>
                            <span className="truncate whitespace-nowrap flex-1 text-left">
                              {NAV_LABELS[item.id][lang]}
                            </span>
                            {item.tag && (
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                  active
                                    ? 'bg-white/20 text-white'
                                    : 'bg-orange-50 text-[#ff6600] dark:bg-orange-950/60 dark:text-orange-400'
                                }`}
                              >
                                {item.tag}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </nav>

        {/* Bottom collapse button (desktop) */}
        {!isMobileDrawer && (
          <div className="p-2.5 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
            <button
              onClick={onToggleCollapse}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-[12.5px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {mini ? (
                <PanelLeftOpen className="w-4 h-4 text-[#2563eb]" />
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 text-[#2563eb]" />
                  <span className="whitespace-nowrap">{tx(lang, 'মেনু ছোট করুন', 'Collapse Menu')}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
