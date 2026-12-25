import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';

export const OfflineIndicator: React.FC = () => {
  const { lang } = useShop();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-[12.5px] font-semibold shadow-lg border border-amber-600/30 animate-toast-in no-print"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        {tx(
          lang,
          'আপনি অফলাইনে আছেন — সংরক্ষিত ডাটা দেখা যাচ্ছে',
          'You are offline — showing cached shop data'
        )}
      </span>
    </div>
  );
};
