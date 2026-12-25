import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MonitorDown,
  Download,
  Copy,
  Check,
  CheckCircle2,
  X,
  Laptop,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { downloadWindowsShortcut, usePWAInstall } from '../hooks/usePWAInstall';

interface DesktopShortcutModalProps {
  open: boolean;
  onClose: () => void;
}

export const DesktopShortcutModal: React.FC<DesktopShortcutModalProps> = ({ open, onClose }) => {
  const { lang, settings, notify } = useShop();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleInstallApp = async () => {
    const ok = await install();
    if (ok) {
      notify(tx(lang, 'ডেস্কটপ অ্যাপ সফলভাবে ইনস্টল হয়েছে!', 'Desktop app installed successfully!'));
      onClose();
    }
  };

  const handleDownloadShortcut = () => {
    downloadWindowsShortcut(settings.name || 'AN Electric & Hardware');
    notify(
      tx(
        lang,
        'ডেস্কটপ শর্টকাট (.url) ডাউনলোড হয়েছে! ফাইলটি আপনার ডেস্কটপে রাখুন।',
        'Desktop shortcut (.url) downloaded! Move it to your Desktop.'
      )
    );
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      notify(tx(lang, 'অ্যাপের লিংক কপি হয়েছে!', 'App link copied!'));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(tx(lang, 'লিংক কপি করা যায়নি।', 'Failed to copy link.'), 'error');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tx(lang, 'ডেস্কটপ শর্টকাট তৈরি করুন', 'Create Desktop Shortcut')}
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-card-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="AN Electric"
              className="w-10 h-10 rounded-xl shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-[15.5px] font-bold text-slate-900 dark:text-white truncate">
                {tx(lang, 'ডেস্কটপ শর্টকাট ও অ্যাপ ইনস্টল', 'Desktop Shortcut & Install App')}
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 truncate">
                {settings.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={tx(lang, 'বন্ধ করুন', 'Close')}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {isInstalled && (
            <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[12.5px] font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {tx(
                  lang,
                  'অ্যাপটি ইতিমধ্যেই ডেস্কটপ / হোম স্ক্রিনে ইনস্টল করা আছে!',
                  'App is already installed in standalone mode!'
                )}
              </span>
            </div>
          )}

          {/* Primary Native Install CTA (when supported) */}
          {isInstallable && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="w-full flex items-center justify-center gap-2 h-11 rounded-xl brand-cta-btn text-[13.5px] font-bold shadow-sm transition-all"
            >
              <MonitorDown className="w-4 h-4" />
              <span>{tx(lang, '১-ক্লিকে ডেস্কটপ অ্যাপ ইনস্টল করুন', 'Install Desktop App (1-Click)')}</span>
            </button>
          )}

          {/* Windows .url Shortcut Download (Always Works) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadShortcut}
              className={`flex items-center justify-center gap-2 h-11 px-4 rounded-xl text-[13px] font-semibold transition-all ${
                isInstallable
                  ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
                  : 'brand-cta-btn shadow-sm'
              }`}
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{tx(lang, 'Windows শর্টকাট (.url)', 'Windows Shortcut (.url)')}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[13px] font-semibold transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-slate-500" />}
              <span>{copied ? tx(lang, 'কপি হয়েছে!', 'Copied!') : tx(lang, 'অ্যাপ লিংক কপি করুন', 'Copy App Link')}</span>
            </button>
          </div>

          {/* Step-by-step Browser Guide */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <Laptop className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
              <div className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
                <div className="font-bold text-slate-900 dark:text-white mb-0.5">
                  {tx(lang, 'Chrome / Edge (PC ডেস্কটপ)', 'Chrome / Edge (PC Desktop)')}
                </div>
                <p>
                  {tx(
                    lang,
                    'ব্রাউজারের উপরের ডানদিকের ৩-ডট মেনু (⋮) থেকে "Save and share" → "Create shortcut..." অথবা অ্যাড্রেস বারের ইনস্টল আইকনে ক্লিক করে "Open as window" চালু রাখুন।',
                    'Open the top-right browser menu (⋮) → "Save and share" → "Create shortcut..." or click the install icon in the address bar and enable "Open as window".'
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
              <Smartphone className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
                <div className="font-bold text-slate-900 dark:text-white mb-0.5">
                  {isIOS
                    ? tx(lang, 'iPhone / iPad (Safari)', 'iPhone / iPad (Safari)')
                    : tx(lang, 'Android / iPhone মোবাইল শর্টকাট', 'Android / iPhone Home Screen')}
                </div>
                <p>
                  {isIOS
                    ? tx(
                        lang,
                        'নিচের Share আইকনে ট্যাপ করে "Add to Home Screen" নির্বাচন করুন।',
                        'Tap the Share icon at the bottom and choose "Add to Home Screen".'
                      )
                    : tx(
                        lang,
                        'ব্রাউজার মেনু (⋮) থেকে "Add to Home screen" / "Install app" নির্বাচন করুন।',
                        'From your browser menu (⋮), tap "Add to Home screen" or "Install app".'
                      )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11.5px] text-slate-500 dark:text-slate-400">
            <span className="truncate font-mono flex items-center gap-1">
              <ExternalLink className="w-3 h-3 shrink-0" />
              <span className="truncate">{appUrl}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="font-semibold text-[var(--brand-primary)] hover:underline shrink-0"
            >
              {tx(lang, 'ঠিক আছে', 'Done')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface DesktopShortcutButtonProps {
  variant?: 'icon' | 'card';
}

export const DesktopShortcutButton: React.FC<DesktopShortcutButtonProps> = ({ variant = 'icon' }) => {
  const { lang, settings, notify } = useShop();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  const handleQuickCardInstall = async () => {
    const ok = await install();
    if (ok) {
      notify(tx(lang, 'ডেস্কটপ অ্যাপ সফলভাবে ইনস্টল হয়েছে!', 'Desktop app installed successfully!'));
    }
  };

  if (variant === 'card') {
    return (
      <>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <img
              src="/pwa-192x192.png"
              alt="AN Electric"
              className="w-11 h-11 rounded-xl shadow-xs shrink-0"
            />
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[14px] font-bold text-slate-900 dark:text-white">
                <span>{tx(lang, 'ডেস্কটপ শর্টকাট ও অ্যাপ ইনস্টল', 'Desktop Shortcut & App Install')}</span>
                {isInstalled && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    {tx(lang, 'ইনস্টলড', 'Installed')}
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                {tx(
                  lang,
                  'দোকানের PC ডেস্কটপে শর্টকাট আইকন রাখুন — ব্রাউজার ছাড়াই ১ ক্লিকে দ্রুত POS ও স্টক খুলুন।',
                  'Keep a shortcut icon on your shop PC desktop to launch POS and stock in one click.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isInstallable && (
              <button
                type="button"
                onClick={handleQuickCardInstall}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl brand-cta-btn text-[12.5px] font-semibold shadow-xs transition-colors"
              >
                <MonitorDown className="w-4 h-4" />
                <span>{tx(lang, 'অ্যাপ ইনস্টল করুন', 'Install App')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                downloadWindowsShortcut(settings.name || 'AN Electric & Hardware');
                notify(
                  tx(
                    lang,
                    'Windows শর্টকাট (.url) ডাউনলোড হয়েছে!',
                    'Windows shortcut (.url) downloaded!'
                  )
                );
              }}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[12.5px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4 text-[var(--brand-primary)]" />
              <span>{tx(lang, 'শর্টকাট ডাউনলোড', 'Download Shortcut')}</span>
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[12.5px] font-semibold transition-colors"
            >
              <span>{tx(lang, 'নিয়ম দেখুন', 'Guide')}</span>
            </button>
          </div>
        </div>

        <DesktopShortcutModal open={modalOpen} onClose={() => setModalOpen(false)} />
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        title={
          isInstalled
            ? tx(lang, 'ডেস্কটপ শর্টকাট (ইনস্টলড)', 'Desktop Shortcut (Installed)')
            : tx(lang, 'ডেস্কটপ শর্টকাট তৈরি করুন', 'Create Desktop Shortcut')
        }
        aria-label={tx(lang, 'ডেস্কটপ শর্টকাট', 'Desktop Shortcut')}
        className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
          isInstallable
            ? 'border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] hover:opacity-90'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
        }`}
      >
        <MonitorDown className="w-4 h-4" />
      </button>

      <DesktopShortcutModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
};
