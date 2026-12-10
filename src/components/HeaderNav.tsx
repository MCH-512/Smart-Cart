import {
  BarChart3,
  Layers,
  ListChecks,
  Plus,
  RefreshCw,
  Scale,
  ShoppingCart,
  UtensilsCrossed,
} from 'lucide-react';
import type { ActiveTab } from '../types';

interface HeaderNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAddModal: () => void;
  cartCount: number;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'courses', label: 'Courses' },
  { id: 'recettes', label: 'Recettes' },
  { id: 'rayons', label: 'Rayons' },
  { id: 'comparateur', label: 'Prix' },
  { id: 'panier', label: 'Panier' },
  { id: 'budget', label: 'Budget' },
  { id: 'sync', label: 'Synchro' },
];

export function HeaderNav({
  activeTab,
  onSelectTab,
  onOpenAddModal,
  cartCount,
}: HeaderNavProps) {
  return (
    <>
      {/* Desktop & Tablet Top Bar Contract (3 zones separated by gap-8) */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 dark:border-stone-800/80 bg-white/90 dark:bg-canvas-dark/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('courses')}
            className="font-display text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            SmartCart
          </button>

          {/* Zone 2: Concise single-line text navigation links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-olive-700 dark:text-olive-400 font-semibold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {item.label}
                  {item.id === 'panier' && cartCount > 0 ? ` (${cartCount})` : ''}
                  {isActive && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-olive-600 dark:bg-olive-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs sm:text-sm font-semibold px-4 py-2 shadow-sm shadow-olive-600/20 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Article</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb-zone navigation, compact height < 15% viewport) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200/90 dark:border-stone-800/90 bg-white/95 dark:bg-canvas-dark/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-7 h-14">
          <MobileTabButton
            active={activeTab === 'courses'}
            onClick={() => onSelectTab('courses')}
            icon={<ListChecks className="w-5 h-5" />}
            label="Courses"
          />
          <MobileTabButton
            active={activeTab === 'recettes'}
            onClick={() => onSelectTab('recettes')}
            icon={<UtensilsCrossed className="w-5 h-5" />}
            label="Recettes"
          />
          <MobileTabButton
            active={activeTab === 'rayons'}
            onClick={() => onSelectTab('rayons')}
            icon={<Layers className="w-5 h-5" />}
            label="Rayons"
          />
          <MobileTabButton
            active={activeTab === 'comparateur'}
            onClick={() => onSelectTab('comparateur')}
            icon={<Scale className="w-5 h-5" />}
            label="Prix"
          />
          <MobileTabButton
            active={activeTab === 'panier'}
            onClick={() => onSelectTab('panier')}
            icon={<ShoppingCart className="w-5 h-5" />}
            label={cartCount > 0 ? `Panier (${cartCount})` : 'Panier'}
          />
          <MobileTabButton
            active={activeTab === 'budget'}
            onClick={() => onSelectTab('budget')}
            icon={<BarChart3 className="w-5 h-5" />}
            label="Budget"
          />
          <MobileTabButton
            active={activeTab === 'sync'}
            onClick={() => onSelectTab('sync')}
            icon={<RefreshCw className="w-5 h-5" />}
            label="Synchro"
          />
        </div>
      </nav>
    </>
  );
}

function MobileTabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
        active
          ? 'text-olive-700 dark:text-olive-400'
          : 'text-stone-500 dark:text-stone-400'
      }`}
    >
      {icon}
      <span className="text-[10px] font-medium tracking-tight truncate max-w-[58px]">
        {label}
      </span>
    </button>
  );
}
