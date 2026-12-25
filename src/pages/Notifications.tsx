import React from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { formatDateTime } from '../utils/format';

export const NotificationsPage: React.FC = () => {
  const { lang, notifications, markNotificationRead, markAllNotificationsRead, deleteNotification } = useShop();
  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'নোটিফিকেশন', 'Notifications')}
          </h1>
          <p className="text-[13px] text-slate-500">
            {unread} {tx(lang, 'টি অপঠিত নোটিফিকেশন', 'unread alerts')}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={() => markAllNotificationsRead()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13px] font-semibold"
          >
            <CheckCheck className="w-4 h-4 text-[#2563eb]" />
            {tx(lang, 'সব পঠিত করুন', 'Mark all read')}
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs divide-y divide-slate-100 dark:divide-slate-800">
        {notifications.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Bell className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'কোনো নোটিফিকেশন নেই', 'No notifications yet')}</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => markNotificationRead(n)}
              className={`p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                !n.isRead ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
              }`}
            >
              <div>
                <div className="text-[14px] font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{n.title}</span>
                  {!n.isRead && <span className="text-[10px] font-bold text-[#2563eb]">{tx(lang, 'নতুন', 'New')}</span>}
                </div>
                <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">{formatDateTime(n.createdAt, lang)}</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteNotification(n);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
