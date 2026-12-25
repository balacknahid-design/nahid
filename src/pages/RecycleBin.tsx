import React, { useMemo, useState } from 'react';
import { Trash2, RotateCcw } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';
import { formatCurrency } from '../utils/format';
import { PaginationBar } from '../components/PaginationBar';

export const RecycleBin: React.FC = () => {
  const { lang, deletedProducts, restoreProduct, hardDeleteProduct, clearRecycleBin, notify, settings } = useShop();
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return deletedProducts.slice(start, start + pageSize);
  }, [deletedProducts, page]);

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold text-slate-900 dark:text-white">
            {tx(lang, 'রিসাইকেল বিন', 'Recycle Bin')}
          </h1>
          <p className="text-[13px] text-slate-500 tabular-nums">
            {deletedProducts.length.toLocaleString()} {tx(lang, 'টি মুছে ফেলা পণ্য', 'deleted products')}
          </p>
        </div>
        {deletedProducts.length > 0 && (
          <button
            onClick={async () => {
              await clearRecycleBin();
              setPage(1);
              notify(tx(lang, 'রিসাইকেল বিন খালি করা হয়েছে।', 'Recycle bin emptied.'));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-semibold"
          >
            <Trash2 className="w-4 h-4" />
            {tx(lang, 'সব স্থায়ীভাবে মুছুন', 'Empty Bin')}
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {deletedProducts.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <Trash2 className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">{tx(lang, 'রিসাইকেল বিন খালি আছে', 'Recycle bin is empty')}</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginated.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-[12px] text-slate-500 font-mono">
                      {p.sku} · {formatCurrency(p.salePrice, lang, settings.currency)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        await restoreProduct(p);
                        notify(tx(lang, 'পণ্য রিস্টোর হয়েছে।', 'Product restored.'));
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {tx(lang, 'রিস্টোর', 'Restore')}
                    </button>
                    <button
                      onClick={async () => {
                        await hardDeleteProduct(p);
                        notify(tx(lang, 'স্থায়ীভাবে মুছে ফেলা হয়েছে।', 'Permanently deleted.'));
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold"
                    >
                      {tx(lang, 'মুছে ফেলুন', 'Delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <PaginationBar
              lang={lang}
              page={page}
              pageSize={pageSize}
              totalItems={deletedProducts.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
};
