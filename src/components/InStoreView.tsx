import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import type { Magasin, Rayon, ShoppingItem } from '../types';

interface InStoreViewProps {
  items: ShoppingItem[];
  rayons: Rayon[];
  selectedStore: Magasin;
  currency: string;
  onToggleItem: (item: ShoppingItem) => void;
  onUpdatePrice: (item: ShoppingItem, nextPrice: number) => void;
  onGoToCart: () => void;
  onExitStoreMode: () => void;
}

export function InStoreView({
  items,
  rayons,
  selectedStore,
  currency,
  onToggleItem,
  onUpdatePrice,
  onGoToCart,
  onExitStoreMode,
}: InStoreViewProps) {
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');

  const rayonMap = useMemo(() => {
    const map: Record<string, Rayon> = {};
    rayons.forEach((r) => {
      map[r.code] = r;
    });
    return map;
  }, [rayons]);

  const stats = useMemo(() => {
    let checkedCount = 0;
    let checkedAmount = 0;
    let totalAmount = 0;

    items.forEach((it) => {
      const line = it.price * it.qty;
      totalAmount += line;
      if (it.checked) {
        checkedCount++;
        checkedAmount += line;
      }
    });

    return {
      totalCount: items.length,
      checkedCount,
      checkedAmount,
      totalAmount,
    };
  }, [items]);

  const groupedByRayon = useMemo(() => {
    const orderLookup: Record<string, number> = {};
    selectedStore.rayonsOrder.forEach((code, idx) => {
      orderLookup[code] = idx;
    });

    const groups: Record<string, ShoppingItem[]> = {};
    items.forEach((it) => {
      const code = it.rayonCode || 'EPICERIE';
      if (!groups[code]) groups[code] = [];
      groups[code].push(it);
    });

    return Object.entries(groups).sort(([codeA], [codeB]) => {
      const oa = orderLookup[codeA] ?? (rayonMap[codeA]?.order ?? 999);
      const ob = orderLookup[codeB] ?? (rayonMap[codeB]?.order ?? 999);
      return oa - ob;
    });
  }, [items, selectedStore, rayonMap]);

  const handleToggleWithHaptic = (item: ShoppingItem) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
    onToggleItem(item);
  };

  const startPriceEdit = (item: ShoppingItem) => {
    setEditingPriceId(item.id);
    setPriceDraft(item.price > 0 ? item.price.toFixed(2) : '');
  };

  const commitPriceEdit = (item: ShoppingItem) => {
    const parsed = Number(priceDraft.replace(',', '.'));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdatePrice(item, Math.round(parsed * 100) / 100);
    }
    setEditingPriceId(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Minimal Top Bar: Exit + Title + Pass to Checkout */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={onExitStoreMode}
          className="min-h-[44px] px-2 -ml-2 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quitter la feuille</span>
        </button>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-xs text-stone-500 dark:text-stone-400 mr-2">
              {stats.checkedCount}/{stats.totalCount}
            </span>
            <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-stone-900 dark:text-white">
              {stats.totalAmount.toFixed(2)} {currency}
            </span>
          </div>

          {stats.checkedCount > 0 && (
            <button
              type="button"
              onClick={onGoToCart}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Caisse ({stats.checkedCount})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Pure Paper-Sheet Grocery List */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-sm overflow-hidden">
        {/* Sheet Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-stone-200 dark:border-stone-800 flex items-baseline justify-between gap-4">
          <h1 className="font-display text-lg sm:text-xl font-bold text-stone-900 dark:text-white">
            {selectedStore.name}
          </h1>
          <span className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
            {items.length} article{items.length > 1 ? 's' : ''}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
              Aucun article sur votre liste pour le moment.
            </p>
            <button
              type="button"
              onClick={onExitStoreMode}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
            >
              Revenir à la préparation
            </button>
          </div>
        ) : (
          <div className="divide-y divide-stone-200/70 dark:divide-stone-800">
            {groupedByRayon.map(([rayonCode, groupItems]) => {
              const r = rayonMap[rayonCode];
              const groupSubtotal = groupItems.reduce(
                (sum, it) => sum + it.price * it.qty,
                0
              );

              return (
                <section key={rayonCode}>
                  {/* Quiet Printed Aisle Divider */}
                  <div className="px-5 sm:px-7 py-2.5 bg-stone-50/80 dark:bg-stone-800/40 flex items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800/80">
                    <h2 className="text-xs font-bold tracking-wide text-stone-600 dark:text-stone-300 flex items-center gap-2">
                      <span>{r?.emoji || '🛒'}</span>
                      <span>{r?.nameFr || rayonCode}</span>
                    </h2>
                    <span className="font-mono tabular-nums text-xs font-semibold text-stone-500 dark:text-stone-400">
                      {groupSubtotal.toFixed(2)} {currency}
                    </span>
                  </div>

                  {/* Clean Line Items: Checkbox + Name & Qty + Price */}
                  <ul className="divide-y divide-stone-100 dark:divide-stone-800/70">
                    {groupItems.map((it) => {
                      const lineTotal = it.price * it.qty;
                      const isEditingPrice = editingPriceId === it.id;

                      return (
                        <li
                          key={it.id}
                          className={`px-3.5 sm:px-6 py-1.5 flex items-center justify-between gap-3 transition-colors ${
                            it.checked
                              ? 'bg-stone-50/60 dark:bg-stone-900/40'
                              : 'hover:bg-stone-50/70 dark:hover:bg-stone-800/30'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleWithHaptic(it)}
                            className="min-h-[48px] flex-1 min-w-0 flex items-center gap-3.5 py-1.5 px-1.5 text-left cursor-pointer group"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${
                                it.checked
                                  ? 'bg-olive-600 border-olive-600 text-white'
                                  : 'border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-transparent group-hover:border-olive-500'
                              }`}
                            >
                              <Check className="w-4 h-4 stroke-[2.75]" />
                            </span>

                            <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <span
                                className={`text-[15px] sm:text-base font-medium leading-snug ${
                                  it.checked
                                    ? 'line-through text-stone-400 dark:text-stone-500'
                                    : 'text-stone-900 dark:text-white'
                                }`}
                              >
                                {it.name}
                              </span>
                              <span
                                className={`font-mono tabular-nums text-xs ${
                                  it.checked
                                    ? 'text-stone-400 dark:text-stone-600'
                                    : 'text-stone-500 dark:text-stone-400'
                                }`}
                              >
                                {it.qty} {it.unit}
                              </span>
                            </div>
                          </button>

                          {/* Right: Pure Price (tap to adjust unit price if needed) */}
                          <div className="shrink-0">
                            {isEditingPrice ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  commitPriceEdit(it);
                                }}
                                className="flex items-center gap-1"
                              >
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  autoFocus
                                  value={priceDraft}
                                  onChange={(e) => setPriceDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      setEditingPriceId(null);
                                    }
                                  }}
                                  aria-label={`Prix unitaire de ${it.name}`}
                                  className="w-18 min-h-[40px] px-2 rounded-lg border border-olive-500 bg-white dark:bg-stone-900 text-xs font-mono tabular-nums text-right text-stone-900 dark:text-white focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  aria-label="Valider le prix"
                                  className="min-h-[40px] min-w-[36px] rounded-lg bg-olive-600 text-white flex items-center justify-center cursor-pointer"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPriceId(null)}
                                  aria-label="Annuler"
                                  className="min-h-[40px] min-w-[36px] rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startPriceEdit(it)}
                                title="Modifier le prix unitaire"
                                className={`min-h-[44px] px-2.5 rounded-lg font-mono tabular-nums text-sm sm:text-[15px] font-semibold text-right hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer ${
                                  it.checked
                                    ? 'line-through text-stone-400 dark:text-stone-500'
                                    : 'text-stone-900 dark:text-white'
                                }`}
                              >
                                {lineTotal.toFixed(2)} {currency}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        {/* Quiet Paper Sheet Footer Totals */}
        {items.length > 0 && (
          <div className="px-5 sm:px-7 py-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/30 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <div className="text-stone-600 dark:text-stone-300 font-mono tabular-nums">
              Pris :{' '}
              <strong className="text-olive-700 dark:text-olive-400">
                {stats.checkedAmount.toFixed(2)} {currency}
              </strong>
            </div>
            <div className="text-stone-900 dark:text-white font-mono tabular-nums font-bold">
              Total liste : {stats.totalAmount.toFixed(2)} {currency}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
