import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CloudDownload, Loader2 } from 'lucide-react';
import { Language } from '../types';
import { tx } from '../data/i18n';

interface PaginationBarProps {
  lang: Language;
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  cloudTotal?: number;
  hasMoreCloud?: boolean;
  loadingMoreCloud?: boolean;
  onLoadMoreCloud?: () => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  lang,
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [25, 50, 100, 200],
  cloudTotal,
  hasMoreCloud = false,
  loadingMoreCloud = false,
  onLoadMoreCloud,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
        <span className="tabular-nums">
          {tx(
            lang,
            `দেখানো হচ্ছে ${start.toLocaleString()}–${end.toLocaleString()} / মোট ${totalItems.toLocaleString()} টি`,
            `Showing ${start.toLocaleString()}–${end.toLocaleString()} of ${totalItems.toLocaleString()}`
          )}
          {typeof cloudTotal === 'number' && cloudTotal > totalItems && (
            <span className="ml-1 text-[#2563eb] font-medium">
              ({tx(lang, `ক্লাউডে মোট ${cloudTotal.toLocaleString()}`, `${cloudTotal.toLocaleString()} in cloud`)})
            </span>
          )}
        </span>

        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label={tx(lang, 'প্রতি পেজে সংখ্যা', 'Items per page')}
            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[12px]"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / {tx(lang, 'পেজ', 'page')}
              </option>
            ))}
          </select>
        )}

        {hasMoreCloud && onLoadMoreCloud && (
          <button
            type="button"
            disabled={loadingMoreCloud}
            onClick={onLoadMoreCloud}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] dark:text-blue-400 font-semibold hover:bg-blue-100 dark:hover:bg-blue-950/80 disabled:opacity-60 transition-colors"
          >
            {loadingMoreCloud ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CloudDownload className="w-3.5 h-3.5" />
            )}
            {loadingMoreCloud
              ? tx(lang, 'লোড হচ্ছে...', 'Loading...')
              : tx(lang, 'আরও পণ্য লোড করুন', 'Load more from cloud')}
          </button>
        )}
      </div>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1.5 self-end sm:self-auto">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(1)}
            aria-label={tx(lang, 'প্রথম পেজ', 'First page')}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label={tx(lang, 'আগের পেজ', 'Previous page')}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="px-2.5 text-[12.5px] font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
            {safePage.toLocaleString()} / {totalPages.toLocaleString()}
          </span>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label={tx(lang, 'পরের পেজ', 'Next page')}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            aria-label={tx(lang, 'শেষ পেজ', 'Last page')}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
};
