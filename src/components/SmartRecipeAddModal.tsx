import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChefHat,
  Layers,
  Minus,
  Plus,
  ShoppingCart,
  Sparkles,
  X,
} from 'lucide-react';
import type { RecipeBatchAddEntry } from '../services/firestoreService';
import {
  prepareSmartIngredientsForList,
  type SmartAggregatedIngredient,
} from '../services/recipeService';
import type { CatalogProduct, Rayon, Recipe, ShoppingItem } from '../types';
import { getArabicDisplay } from '../utils/arabic';

interface SmartRecipeAddModalProps {
  open: boolean;
  onClose: () => void;
  recipes: Recipe[];
  sourceLabel: string;
  produits: CatalogProduct[];
  rayons: Rayon[];
  existingItems: ShoppingItem[];
  selectedStoreCode: string;
  currency: string;
  onConfirm: (
    entries: RecipeBatchAddEntry[],
    label: string
  ) => Promise<void>;
}

export function SmartRecipeAddModal({
  open,
  onClose,
  recipes,
  sourceLabel,
  produits,
  rayons,
  existingItems,
  selectedStoreCode,
  currency,
  onConfirm,
}: SmartRecipeAddModalProps) {
  const defaultServings = recipes[0]?.servings || 4;
  const [servings, setServings] = useState<number>(defaultServings);
  const [rows, setRows] = useState<SmartAggregatedIngredient[]>([]);
  const [saving, setSaving] = useState(false);

  const rayonMap = useMemo(() => {
    const map: Record<string, Rayon> = {};
    rayons.forEach((r) => {
      map[r.code] = r;
    });
    return map;
  }, [rayons]);

  useEffect(() => {
    if (!open || recipes.length === 0) return;
    setServings(recipes[0]?.servings || 4);
  }, [open, recipes]);

  useEffect(() => {
    if (!open || recipes.length === 0) return;
    const prepared = prepareSmartIngredientsForList(
      recipes,
      servings,
      produits,
      existingItems
    );
    setRows(prepared);
  }, [open, recipes, servings, produits, existingItems]);

  const stats = useMemo(() => {
    let selectedCount = 0;
    let alreadyOnListCount = 0;
    let estimatedTotal = 0;
    rows.forEach((r) => {
      if (r.existingItem && !r.existingItem.checked) alreadyOnListCount++;
      if (r.selected) {
        selectedCount++;
        estimatedTotal += (r.estimatedPrice || 0) * r.qty;
      }
    });
    return {
      totalCount: rows.length,
      selectedCount,
      alreadyOnListCount,
      estimatedTotal: Math.round(estimatedTotal * 100) / 100,
    };
  }, [rows]);

  if (!open || recipes.length === 0) return null;

  const toggleRow = (key: string) => {
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, selected: !r.selected } : r))
    );
  };

  const updateRowQty = (key: string, delta: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        const nextQty = Math.max(0.1, Math.round((r.qty + delta) * 10) / 10);
        return { ...r, qty: nextQty, selected: true };
      })
    );
  };

  const toggleRowAction = (key: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        const nextAction = r.action === 'increment' ? 'create' : 'increment';
        return { ...r, action: nextAction, selected: true };
      })
    );
  };

  const selectOnlyMissing = () => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: !(r.existingItem && !r.existingItem.checked),
      }))
    );
  };

  const selectAll = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: true })));
  };

  const deselectAll = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: false })));
  };

  const handleSubmit = async () => {
    const chosen = rows.filter((r) => r.selected);
    if (chosen.length === 0 || saving) return;
    setSaving(true);
    try {
      const entries: RecipeBatchAddEntry[] = chosen.map((r) => {
        const shouldIncrement =
          r.action === 'increment' && r.existingItem && !r.existingItem.checked;
        return {
          action: shouldIncrement ? 'increment' : 'create',
          existingItemId: shouldIncrement ? r.existingItem?.id : undefined,
          newQtyTotal: shouldIncrement
            ? (r.existingItem?.qty || 0) + r.qty
            : undefined,
          name: r.name,
          nameDerja: r.nameDerja,
          qty: r.qty,
          unit: r.unit,
          price: r.estimatedPrice || 0,
          rayonCode: r.rayonCode,
          storeCode: selectedStoreCode,
          note: `Recette : ${r.fromRecipes.slice(0, 2).join(', ')}`,
        };
      });
      await onConfirm(entries, sourceLabel);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-recipe-add-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-olive-700 dark:text-olive-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Ajout intelligent · {recipes.length} recette{recipes.length > 1 ? 's' : ''}</span>
            </p>
            <h2
              id="smart-recipe-add-title"
              className="font-display text-lg sm:text-xl font-bold text-stone-900 dark:text-white truncate mt-0.5"
            >
              {sourceLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Servings & Smart Deduplication Toolbar */}
        <div className="px-5 py-3.5 bg-stone-50 dark:bg-canvas-dark/60 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Portions :
            </span>
            <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900">
              <button
                type="button"
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                aria-label="Réduire les portions"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-l-xl cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 text-xs font-bold tabular-nums text-stone-900 dark:text-white">
                {servings} pers.
              </span>
              <button
                type="button"
                onClick={() => setServings((s) => Math.min(12, s + 1))}
                aria-label="Augmenter les portions"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-r-xl cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={selectOnlyMissing}
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold bg-olive-50 dark:bg-olive-950/50 text-olive-700 dark:text-olive-300 border border-olive-200 dark:border-olive-800 hover:bg-olive-100 dark:hover:bg-olive-900/50 transition-colors cursor-pointer"
            >
              Manquants ({stats.totalCount - stats.alreadyOnListCount})
            </button>
            <button
              type="button"
              onClick={selectAll}
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              Tout
            </button>
            <button
              type="button"
              onClick={deselectAll}
              className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium bg-white dark:bg-stone-900 text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              Aucun
            </button>
          </div>
        </div>

        {/* Ingredients List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {stats.alreadyOnListCount > 0 && (
            <p className="text-xs text-stone-600 dark:text-stone-400 pb-1">
              {stats.alreadyOnListCount} article{stats.alreadyOnListCount > 1 ? 's' : ''} déjà présent{stats.alreadyOnListCount > 1 ? 's' : ''} sur votre liste active ont été décoché{stats.alreadyOnListCount > 1 ? 's' : ''} automatiquement pour éviter les doublons.
            </p>
          )}

          {rows.map((row) => {
            const rayon = rayonMap[row.rayonCode];
            const arabic = getArabicDisplay(row.nameDerja);
            const derjaLabel = arabic || row.nameDerja;
            const hasActiveMatch = Boolean(row.existingItem && !row.existingItem.checked);
            const stepDelta = ['kg', 'l'].includes(row.unit.toLowerCase()) ? 0.5 : 1;

            return (
              <div
                key={row.key}
                className={`rounded-xl border p-3 transition-colors ${
                  row.selected
                    ? 'border-olive-300 dark:border-olive-800 bg-olive-50/40 dark:bg-olive-950/20'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 opacity-75'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleRow(row.key)}
                    aria-label={row.selected ? `Décocher ${row.name}` : `Sélectionner ${row.name}`}
                    className={`mt-0.5 min-h-[28px] min-w-[28px] w-7 h-7 rounded-lg flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                      row.selected
                        ? 'bg-olive-600 border-olive-600 text-white'
                        : 'bg-white dark:bg-stone-800 border-stone-300 dark:border-stone-600 text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 dark:text-white leading-snug">
                          {row.name}
                          {derjaLabel && (
                            <span
                              dir={arabic ? 'rtl' : undefined}
                              className="mr-2 ml-2 text-xs font-medium text-olive-700 dark:text-olive-400"
                            >
                              {derjaLabel}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3 h-3" />
                            {rayon ? `${rayon.emoji} ${rayon.nameFr}` : row.rayonCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[200px]">
                            {row.fromRecipes.length > 1
                              ? `${row.fromRecipes.length} recettes`
                              : row.fromRecipes[0]}
                          </span>
                          {row.estimatedPrice > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums font-medium text-stone-700 dark:text-stone-300">
                                ~{(row.estimatedPrice * row.qty).toFixed(2)} {currency}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Quantity Stepper */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="inline-flex items-center rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-canvas-dark">
                          <button
                            type="button"
                            onClick={() => updateRowQty(row.key, -stepDelta)}
                            aria-label={`Réduire ${row.name}`}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-l-lg cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-bold tabular-nums text-stone-900 dark:text-white whitespace-nowrap">
                            {row.qty} {row.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateRowQty(row.key, stepDelta)}
                            aria-label={`Augmenter ${row.name}`}
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-r-lg cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {hasActiveMatch && row.existingItem && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-safran-700 dark:text-safran-300">
                        <span>
                          Déjà dans votre liste : ×{row.existingItem.qty} {row.existingItem.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRowAction(row.key)}
                          className="font-semibold underline underline-offset-2 hover:text-safran-800 dark:hover:text-safran-200 cursor-pointer"
                        >
                          {row.action === 'increment'
                            ? `Mode : Additionner (+${row.qty} → ${Math.round((row.existingItem.qty + row.qty) * 10) / 10})`
                            : 'Mode : Ajouter en nouvel article'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-safe">
          <div className="text-xs text-stone-600 dark:text-stone-400 flex items-center gap-2">
            <ChefHat className="w-4 h-4 text-olive-700 dark:text-olive-400 shrink-0" />
            <span>
              <strong className="text-stone-900 dark:text-white tabular-nums">
                {stats.selectedCount}
              </strong>{' '}
              article{stats.selectedCount > 1 ? 's' : ''} sélectionné{stats.selectedCount > 1 ? 's' : ''}
              {stats.estimatedTotal > 0 && (
                <>
                  {' · '}Budget estimé{' '}
                  <strong className="text-stone-900 dark:text-white tabular-nums">
                    ~{stats.estimatedTotal.toFixed(2)} {currency}
                  </strong>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={stats.selectedCount === 0 || saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm shadow-olive-600/20 transition-all cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>
                {saving
                  ? 'Ajout en cours...'
                  : `Ajouter (${stats.selectedCount}) à la liste`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
