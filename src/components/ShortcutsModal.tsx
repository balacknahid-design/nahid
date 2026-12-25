import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  const { lang } = useShop();
  if (!open) return null;

  const groups = [
    {
      title: tx(lang, 'দ্রুত নেভিগেশন (Function Keys)', 'Quick Navigation (Function Keys)'),
      items: [
        { key: 'F1', desc: tx(lang, 'ড্যাশবোর্ড খুলুন', 'Open Dashboard') },
        { key: 'F2', desc: tx(lang, 'পস বিলিং (POS) খুলুন', 'Open POS Billing') },
        { key: 'F3', desc: tx(lang, 'পণ্য তালিকা খুলুন', 'Open Product List') },
        { key: 'F4', desc: tx(lang, 'নতুন পণ্য যোগ করুন', 'Add New Product') },
        { key: 'F6', desc: tx(lang, 'স্টক ব্যবস্থাপনা', 'Stock Management') },
        { key: 'F7', desc: tx(lang, 'বিক্রয় ইনভয়েস', 'Sales Invoices') },
        { key: 'F8', desc: tx(lang, 'ক্রেতা ও বাকি খাতা', 'Customers & Dues') },
        { key: 'F9', desc: tx(lang, 'স্মার্ট বিজনেস AI', 'Smart Business AI') },
      ],
    },
    {
      title: tx(lang, 'PC সিস্টেম ও কন্ট্রোল', 'PC System & Controls'),
      items: [
        { key: 'Ctrl + K', desc: tx(lang, 'গ্লোবাল পণ্য ও ক্রেতা সার্চ', 'Focus Global Search') },
        { key: 'Alt + K', desc: tx(lang, 'কমান্ড প্যালেট খুলুন', 'Open Command Palette') },
        { key: 'Alt + B', desc: tx(lang, 'সাইডবার বড় / ছোট করুন', 'Collapse / Expand Sidebar') },
        { key: 'Alt + D', desc: tx(lang, 'ডার্ক / লাইট মোড পরিবর্তন', 'Toggle Dark / Light Mode') },
        { key: 'Alt + N', desc: tx(lang, 'বাংলা / English ভাষা পরিবর্তন', 'Switch BN / EN Language') },
        { key: 'Alt + L', desc: tx(lang, 'কাউন্টার স্ক্রিন লক করুন', 'Lock Shop Screen') },
        { key: 'F11', desc: tx(lang, 'ফুলস্ক্রিন মোড', 'Toggle Fullscreen') },
        { key: 'Shift + ?', desc: tx(lang, 'এই শর্টকাট গাইড দেখুন', 'Open Shortcuts Guide') },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 shadow-2xl space-y-5 animate-card-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-slate-900 dark:text-white">
                {tx(lang, 'PC কীবোর্ড কন্ট্রোল ও শর্টকাট', 'PC Keyboard Controls & Shortcuts')}
              </h2>
              <p className="text-[12px] text-slate-500">
                {tx(lang, 'মাউস ছাড়াই দ্রুত পুরো দোকান পরিচালনা করুন।', 'Run your entire shop faster right from your desktop keyboard.')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {groups.map((g) => (
            <div key={g.title} className="space-y-2">
              <h3 className="text-[12px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                {g.title}
              </h3>
              <div className="space-y-1.5">
                {g.items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[12.5px]"
                  >
                    <span className="text-slate-700 dark:text-slate-200">{item.desc}</span>
                    <kbd className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shrink-0">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
