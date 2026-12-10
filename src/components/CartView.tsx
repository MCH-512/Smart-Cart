import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Edit3,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { getProfileById } from '../data/familyProfiles';
import type { Magasin, ProfileId, Rayon, ShoppingItem } from '../types';

interface CartViewProps {
  items: ShoppingItem[];
  rayons: Rayon[];
  selectedStore: Magasin;
  currency: string;
  activeProfile: ProfileId;
  onToggleItem: (item: ShoppingItem) => void;
  onChangeQty: (item: ShoppingItem, delta: number) => void;
  onEditItem: (item: ShoppingItem) => void;
  onDeleteItem: (item: ShoppingItem) => void;
  onCheckout: (checkedItems: ShoppingItem[]) => Promise<void>;
  onGoToCourses: () => void;
}

export function CartView({
  items,
  rayons,
  selectedStore,
  currency,
  activeProfile,
  onToggleItem,
  onChangeQty,
  onEditItem,
  onDeleteItem,
  onCheckout,
  onGoToCourses,
}: CartViewProps) {
  const [checkingOut, setCheckingOut] = useState(false);

  const rayonMap = useMemo(() => {
    const map: Record<string, Rayon> = {};
    rayons.forEach((r) => {
      map[r.code] = r;
    });
    return map;
  }, [rayons]);

  const checkedItems = useMemo(() => items.filter((i) => i.checked), [items]);
  const pendingItems = useMemo(() => items.filter((i) => !i.checked), [items]);

  const checkedTotal = useMemo(
    () => checkedItems.reduce((sum, it) => sum + it.price * it.qty, 0),
    [checkedItems]
  );

  const pendingTotal = useMemo(
    () => pendingItems.reduce((sum, it) => sum + it.price * it.qty, 0),
    [pendingItems]
  );

  const activeMember = getProfileById(activeProfile);

  const handleCheckout = async () => {
    if (checkedItems.length === 0 || checkingOut) return;
    setCheckingOut(true);
    try {
      await onCheckout(checkedItems);
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Active Cart Items */}
      <div className="lg:col-span-8 space-y-6">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-stone-100 dark:border-stone-800">
            <div>
              <h1 className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                Panier en cours
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                {checkedItems.length} article(s) dans le chariot · {selectedStore.name}
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToCourses}
              className="text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline self-start sm:self-center cursor-pointer"
            >
              Retour à la liste complète
            </button>
          </div>

          {checkedItems.length === 0 ? (
            <div className="py-12 text-center">
              <ShoppingCart className="w-10 h-10 text-stone-300 dark:text-stone-700 mx-auto mb-3" />
              <p className="font-display text-base font-semibold text-stone-800 dark:text-stone-200">
                Votre panier est vide
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-sm mx-auto">
                Cochez des articles dans votre liste de courses pour les placer dans le panier et ajuster leurs quantités ou prix avant la caisse.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {checkedItems.map((it) => {
                const r = rayonMap[it.rayonCode];
                const lineTotal = it.price * it.qty;
                return (
                  <motion.div
                    key={it.id}
                    layout
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-lg shrink-0">
                        {r?.emoji || '🛒'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                          {it.name}
                        </div>
                        <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {r?.nameFr || it.rayonCode} ·{' '}
                          <span className="font-mono tabular-nums">
                            {it.price.toFixed(2)} {currency}/{it.unit}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onChangeQty(it, -1)}
                          aria-label="Diminuer quantité"
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono tabular-nums text-sm font-bold px-2 min-w-[40px] text-center">
                          {it.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onChangeQty(it, 1)}
                          aria-label="Augmenter quantité"
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="font-mono tabular-nums text-sm font-bold text-stone-900 dark:text-white min-w-[78px] text-right">
                        {lineTotal.toFixed(2)} {currency}
                      </div>

                      <button
                        type="button"
                        onClick={() => onEditItem(it)}
                        aria-label="Modifier"
                        className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-olive-700 dark:hover:text-olive-400 flex items-center justify-center cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleItem(it)}
                        aria-label="Remettre en liste"
                        className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-safran-600 flex items-center justify-center cursor-pointer"
                        title="Remettre dans la liste"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Remaining unchecked items quick-pick */}
        {pendingItems.length > 0 && (
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6">
            <h2 className="font-display text-base font-bold text-stone-900 dark:text-white mb-3">
              Reste à mettre dans le panier ({pendingItems.length})
            </h2>
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {pendingItems.map((it) => (
                <div
                  key={it.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-stone-800 dark:text-stone-200 truncate">
                      {it.name}
                    </div>
                    <div className="text-xs text-stone-500 font-mono tabular-nums">
                      {it.qty} {it.unit} · {(it.price * it.qty).toFixed(2)} {currency}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleItem(it)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-stone-900 dark:bg-stone-800 hover:bg-olive-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Prendre
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(it)}
                      aria-label="Supprimer définitivement"
                      className="min-h-[40px] min-w-[40px] rounded-xl text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: Sticky Checkout Summary */}
      <div className="lg:col-span-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-5 lg:sticky lg:top-24">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Passage en caisse · {activeMember.name}
          </p>
          <h2 className="font-display text-xl font-bold text-stone-900 dark:text-white mt-0.5">
            Récapitulatif du panier
          </h2>
        </div>

        <div className="space-y-3 text-sm border-y border-stone-100 dark:border-stone-800 py-4">
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-300">
            <span>Articles sélectionnés</span>
            <span className="font-mono tabular-nums font-semibold">
              {checkedItems.length}
            </span>
          </div>
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-300">
            <span>Reste en liste</span>
            <span className="font-mono tabular-nums">
              {pendingTotal.toFixed(2)} {currency}
            </span>
          </div>
          <div className="flex items-center justify-between text-base font-bold text-stone-900 dark:text-white pt-2 border-t border-stone-100 dark:border-stone-800">
            <span>Total à payer</span>
            <span className="font-display font-mono tabular-nums text-xl text-olive-700 dark:text-olive-400">
              {checkedTotal.toFixed(2)} {currency}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={checkedItems.length === 0 || checkingOut}
          onClick={handleCheckout}
          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-olive-600 hover:bg-olive-500 disabled:bg-stone-200 disabled:dark:bg-stone-800 disabled:text-stone-400 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>
            {checkingOut
              ? 'Validation en cours...'
              : 'Valider mes achats'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
          La validation archive ces articles dans l&apos;historique budgétaire du mois pour {activeMember.name} et envoie une notification en direct aux autres membres de la famille.
        </p>
      </div>
    </div>
  );
}
