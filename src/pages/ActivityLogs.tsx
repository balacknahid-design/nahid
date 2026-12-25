import React from 'react';
import { History } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { formatDateTime } from '../utils/format';

export const ActivityLogs: React.FC = () => {
  const { lang, logs } = useShop();

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
          {tx(lang, 'অ্যাক্টিভিটি লগ', 'Activity Log')}
        </h1>
        <p className="text-[13px] text-slate-500 dark:text-slate-400">
          {tx(lang, 'দোকানের সব পরিবর্তনের ধারাবাহিক ইতিহাস।', 'Chronological trail of all shop operations.')}
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {logs.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <History className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো কার্যক্রম রেকর্ড হয়নি', 'No activity recorded yet')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {logs.map((l) => (
              <div key={l.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-slate-900 dark:text-white">{l.action}</div>
                  <div className="text-[12.5px] text-slate-500 truncate">
                    {l.entityName} {l.details ? `· ${l.details}` : ''}
                  </div>
                </div>
                <span className="text-[11.5px] text-slate-400 tabular-nums shrink-0">
                  {formatDateTime(l.createdAt, lang)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
