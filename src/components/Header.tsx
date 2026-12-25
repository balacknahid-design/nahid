import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Search,
  Plus,
  Sun,
  Moon,
  Globe,
  Bell,
  ChevronDown,
  Settings,
  Lock,
  LogOut,
  Package,
  Users,
  Truck,
  ShoppingCart,
  Command,
  Keyboard,
  Maximize2,
  Minimize2,
  Cloud,
  CloudOff,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { PageId } from '../types';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { DesktopShortcutButton } from './DesktopShortcutButton';
import { getDriveAccessToken, subscribeDriveAuth } from '../firebase';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  onToggleSidebar: () => void;
  onNavigate: (page: PageId) => void;
  onLock: () => void;
  onOpenPalette: () => void;
  onOpenShortcuts: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileMenu,
  onToggleSidebar,
  onNavigate,
  onLock,
  onOpenPalette,
  onOpenShortcuts,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const {
    user,
    lang,
    theme,
    setLanguage,
    toggleTheme,
    signOut,
    products,
    customers,
    suppliers,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useShop();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [driveConnected, setDriveConnected] = useState(() => Boolean(getDriveAccessToken()));

  const searchInputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    return subscribeDriveAuth((snap) => setDriveConnected(snap.connected));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setProfileOpen(false);
        setNotifOpen(false);
        setLangOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
        setProfileOpen(false);
        setNotifOpen(false);
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const q = query.trim().toLowerCase();
  const matchedProducts = q
    ? products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.barcode.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.supplierName.toLowerCase().includes(q)
        )
        .slice(0, 5)
    : [];
  const matchedCustomers = q
    ? customers
        .filter((c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
        .slice(0, 3)
    : [];
  const matchedSuppliers = q
    ? suppliers
        .filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.company.toLowerCase().includes(q) ||
            s.phone.toLowerCase().includes(q)
        )
        .slice(0, 3)
    : [];

  const displayName = user?.displayName || 'Balack Nahid';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 h-[64px] sm:h-[68px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200/80 dark:border-slate-800 px-2.5 sm:px-6 flex items-center gap-2 sm:gap-3 no-print"
    >
      {/* Left: Hamburger */}
      <button
        onClick={() => {
          if (window.innerWidth < 1024) onOpenMobileMenu();
          else onToggleSidebar();
        }}
        aria-label="Toggle menu"
        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Center: Global Search */}
      <div className="relative flex-1 max-w-md min-w-0">
        <div className="flex items-center gap-2 bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-full px-3.5 h-10 focus-within:ring-2 focus-within:ring-[#2563eb]/25 focus-within:border-[#2563eb]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={searchInputRef}
            value={query}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx(
              lang,
              'পণ্য, SKU, বারকোড বা সরবরাহকারী খুঁজুন...',
              'Search products, SKU, barcode or supplier...'
            )}
            className="w-full bg-transparent text-[13px] text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none min-w-0"
          />
          <kbd className="hidden sm:inline-block text-[10px] font-mono text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded px-1.5 py-0.5 shrink-0">
            Ctrl+K
          </kbd>
        </div>

        {searchFocused && q && (
          <div className="absolute left-0 right-0 top-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-50 max-h-[420px] overflow-y-auto">
            {matchedProducts.length === 0 &&
            matchedCustomers.length === 0 &&
            matchedSuppliers.length === 0 ? (
              <div className="p-4 text-center text-sm text-slate-500">
                {tx(lang, 'কোনো ফলাফল পাওয়া যায়নি', 'No matching results found')}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {matchedProducts.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                      {tx(lang, 'পণ্য', 'Products')}
                    </div>
                    {matchedProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          onNavigate('products');
                          setSearchFocused(false);
                          setQuery('');
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Package className="w-4 h-4 text-[#ff6600] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-slate-900 dark:text-white truncate">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono truncate">
                              {p.sku} · {p.category}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[12.5px] font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                            {formatCurrency(p.salePrice, lang)}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {tx(lang, 'স্টক', 'Stock')}: {p.stock}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {matchedCustomers.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                      {tx(lang, 'ক্রেতা', 'Customers')}
                    </div>
                    {matchedCustomers.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          onNavigate('customers');
                          setSearchFocused(false);
                          setQuery('');
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Users className="w-4 h-4 text-[#2563eb] shrink-0" />
                          <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">
                            {c.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 tabular-nums">{c.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
                {matchedSuppliers.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                      {tx(lang, 'সরবরাহকারী', 'Suppliers')}
                    </div>
                    {matchedSuppliers.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          onNavigate('suppliers');
                          setSearchFocused(false);
                          setQuery('');
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Truck className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">
                            {s.company || s.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 tabular-nums">{s.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-2.5 ml-auto shrink-0">
        {/* Quick POS shortcut */}
        <button
          onClick={() => onNavigate('pos')}
          title={tx(lang, 'পস বিলিং খুলুন', 'Open POS Billing')}
          className="hidden xl:inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <ShoppingCart className="w-4 h-4 text-[var(--brand-primary)]" />
          <span>{tx(lang, 'POS বিল', 'POS')}</span>
        </button>

        {/* Primary CTA: Add Product */}
        <button
          onClick={() => onNavigate('add-product')}
          className="hidden md:inline-flex items-center gap-1.5 h-10 px-4 rounded-full brand-cta-btn text-[13px] font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{tx(lang, 'নতুন পণ্য যোগ করুন', 'Add Product')}</span>
        </button>

        {/* PC Desktop Controls: Command Palette, Shortcuts, Fullscreen */}
        <div className="hidden lg:flex items-center gap-1 shrink-0">
          <button
            onClick={onOpenPalette}
            title={tx(lang, 'কুইক কমান্ড প্যালেট (Alt+K)', 'Quick Command Palette (Alt+K)')}
            aria-label="Command Palette"
            className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Command className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenShortcuts}
            title={tx(lang, 'কীবোর্ড শর্টকাট গাইড (Shift+?)', 'Keyboard Shortcuts (Shift+?)')}
            aria-label="Keyboard Shortcuts"
            className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Keyboard className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? tx(lang, 'ফুলস্ক্রিন বন্ধ করুন', 'Exit Fullscreen') : tx(lang, 'ফুলস্ক্রিন চালু করুন (F11)', 'Enter Fullscreen (F11)')}
            aria-label="Toggle Fullscreen"
            className="w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <DesktopShortcutButton variant="icon" />
        </div>

        {/* Light / Dark Segmented Switch */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 rounded-full p-1 shrink-0">
          <button
            onClick={() => {
              if (theme === 'dark') toggleTheme();
            }}
            aria-label="Light mode"
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
              theme === 'light'
                ? 'bg-white text-[#ff6600] shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              if (theme === 'light') toggleTheme();
            }}
            aria-label="Dark mode"
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
              theme === 'dark'
                ? 'bg-slate-900 text-blue-400 shadow-xs'
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Language dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setLangOpen((v) => !v);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-[#2563eb]" />
            <span>{lang === 'bn' ? 'বাংলা' : 'English'}</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
          {langOpen && (
            <div className="absolute right-0 top-11 w-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 z-50">
              <button
                onClick={() => {
                  setLanguage('bn');
                  setLangOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-[13px] hover:bg-slate-50 dark:hover:bg-slate-800 ${
                  lang === 'bn' ? 'font-bold text-[#2563eb]' : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                বাংলা
              </button>
              <button
                onClick={() => {
                  setLanguage('en');
                  setLangOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-[13px] hover:bg-slate-50 dark:hover:bg-slate-800 ${
                  lang === 'en' ? 'font-bold text-[#2563eb]' : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                English
              </button>
            </div>
          )}
        </div>

        {/* Google Drive quick access */}
        <button
          onClick={() => onNavigate('backup')}
          title={
            driveConnected
              ? tx(lang, 'Google Drive কানেক্টেড — ব্যাকআপ খুলুন', 'Google Drive connected — open backups')
              : tx(lang, 'Google Drive যুক্ত করুন (রাত ১০টা অটো-ব্যাকআপ)', 'Connect Google Drive (10 PM auto-backup)')
          }
          aria-label={tx(lang, 'Google Drive ব্যাকআপ', 'Google Drive Backup')}
          className={`hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 lg:px-3 rounded-full border text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            driveConnected
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
              : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-[#2563eb] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40'
          }`}
        >
          {driveConnected ? <Cloud className="w-3.5 h-3.5 shrink-0" /> : <CloudOff className="w-3.5 h-3.5 shrink-0" />}
          <span className="hidden lg:inline">
            {driveConnected ? tx(lang, 'Drive চালু', 'Drive On') : tx(lang, 'Drive যুক্ত করুন', 'Connect Drive')}
          </span>
        </button>

        {/* Notifications bell */}
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
              setLangOpen(false);
            }}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-11 w-[min(320px,calc(100vw-16px))] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-[13px] font-bold text-slate-900 dark:text-white">
                  {tx(lang, 'নোটিফিকেশন', 'Notifications')}
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={() => markAllNotificationsRead()}
                    className="text-[11.5px] font-medium text-[#2563eb] hover:underline"
                  >
                    {tx(lang, 'সব পঠিত করুন', 'Mark all read')}
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">
                    {tx(lang, 'কোনো নোটিফিকেশন নেই', 'No notifications')}
                  </div>
                ) : (
                  notifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      onClick={() => markNotificationRead(n)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                        !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <div className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                        {n.title}
                      </div>
                      <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {n.message}
                      </div>
                    </button>
                  ))
                )}
              </div>
              <button
                onClick={() => {
                  onNavigate('notifications');
                  setNotifOpen(false);
                }}
                className="w-full py-2.5 text-center text-[12px] font-semibold text-[#2563eb] border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {tx(lang, 'সব নোটিফিকেশন দেখুন →', 'View all notifications →')}
              </button>
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
              setLangOpen(false);
            }}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <div className="w-8 h-8 rounded-full bg-teal-600 text-white text-[13px] font-bold flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="hidden xl:block text-left leading-tight">
              <div className="text-[12.5px] font-bold text-slate-900 dark:text-white whitespace-nowrap max-w-[120px] truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {tx(lang, 'Owner', 'Owner')}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-12 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <div className="text-[13.5px] font-bold text-slate-900 dark:text-white truncate">
                  {displayName}
                </div>
                <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                  {user?.email || ''}
                </div>
              </div>
              <div className="p-1.5">
                <button
                  onClick={() => {
                    setLanguage(lang === 'bn' ? 'en' : 'bn');
                    setProfileOpen(false);
                  }}
                  className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Globe className="w-4 h-4 text-[#2563eb]" />
                  <span>{lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}</span>
                </button>
                <button
                  onClick={() => {
                    onNavigate('backup');
                    setProfileOpen(false);
                  }}
                  className="sm:hidden w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {driveConnected ? (
                    <Cloud className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-[#2563eb]" />
                  )}
                  <span>
                    {driveConnected
                      ? tx(lang, 'Google Drive (কানেক্টেড)', 'Google Drive (Connected)')
                      : tx(lang, 'Google Drive যুক্ত করুন', 'Connect Google Drive')}
                  </span>
                </button>
                <button
                  onClick={() => {
                    onNavigate('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  <span>{tx(lang, 'সেটিংস', 'Settings')}</span>
                </button>
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onLock();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Lock className="w-4 h-4 text-slate-400" />
                  <span>{tx(lang, 'লক করুন', 'Lock Screen')}</span>
                </button>
                <button
                  onClick={async () => {
                    setProfileOpen(false);
                    await signOut();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{tx(lang, 'লগ আউট', 'Sign Out')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
