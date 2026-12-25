import React from 'react';
import { LayoutGrid, Package, ShoppingCart, Boxes, Sparkles } from 'lucide-react';
import { PageId } from '../types';
import { useShop } from '../context/ShopContext';
import { tx } from '../data/i18n';

interface MobileBottomNavProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ activePage, onNavigate }) => {
  const { lang } = useShop();

  const items: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: tx(lang, 'হোম', 'Home'), icon: LayoutGrid },
    { id: 'products', label: tx(lang, 'পণ্য', 'Products'), icon: Package },
    { id: 'pos', label: tx(lang, 'POS', 'POS'), icon: ShoppingCart },
    { id: 'stock', label: tx(lang, 'স্টক', 'Stock'), icon: Boxes },
    { id: 'ai', label: tx(lang, 'AI', 'AI'), icon: Sparkles },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-2 pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="grid grid-cols-5 h-16 max-w-md mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl my-1.5 transition-colors ${
                active
                  ? 'text-[var(--brand-primary)] font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <div
                className={`w-9 h-6 rounded-full flex items-center justify-center transition-colors ${
                  active ? 'bg-[var(--brand-primary-soft)]' : ''
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </div>
              <span className="text-[10.5px] leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
