import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { getArabicDisplay } from '../utils/arabic';
import type { CatalogProduct, Magasin, Rayon, ShoppingItem } from '../types';

interface ItemFormModalProps {
  open: boolean;
  onClose: () => void;
  editingItem: ShoppingItem | null;
  rayons: Rayon[];
  produits: CatalogProduct[];
  magasins: Magasin[];
  defaultStore: string;
  currency: string;
  onSave: (data: {
    name: string;
    nameDerja: string;
    qty: number;
    unit: string;
    price: number;
    rayonCode: string;
    storeCode: string;
    note: string;
  }) => Promise<void>;
}

const UNITS = [
  'pièce',
  'kg',
  'g',
  'L',
  'paquet',
  'boîte',
  'bouteille',
  'pack',
  'pot',
  'sachet',
  'plateau',
  'botte',
];

export function ItemFormModal({
  open,
  onClose,
  editingItem,
  rayons,
  produits,
  magasins,
  defaultStore,
  currency,
  onSave,
}: ItemFormModalProps) {
  const [name, setName] = useState('');
  const [nameDerja, setNameDerja] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('pièce');
  const [price, setPrice] = useState('0');
  const [rayonCode, setRayonCode] = useState('EPICERIE');
  const [storeCode, setStoreCode] = useState(defaultStore);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setName(editingItem.name);
      setNameDerja(editingItem.nameDerja || '');
      setQty(String(editingItem.qty));
      setUnit(editingItem.unit || 'pièce');
      setPrice(String(editingItem.price));
      setRayonCode(editingItem.rayonCode || 'EPICERIE');
      setStoreCode(editingItem.storeCode || defaultStore);
      setNote(editingItem.note || '');
    } else {
      setName('');
      setNameDerja('');
      setQty('1');
      setUnit('pièce');
      setPrice('0');
      setRayonCode(rayons[0]?.code || 'FRUITS_LEGUMES');
      setStoreCode(defaultStore);
      setNote('');
    }
  }, [open, editingItem, defaultStore, rayons]);

  const suggestions = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (editingItem || q.length < 2) return [];
    return produits
      .filter((p) => {
        const hay = `${p.nameFr} ${p.nameDerja} ${p.keywords}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);
  }, [name, produits, editingItem]);

  const handlePickSuggestion = (p: CatalogProduct) => {
    setName(p.nameFr);
    setNameDerja(p.nameDerja || '');
    setUnit(p.unit || 'pièce');
    setPrice(String(p.promoPrice && p.promoPrice > 0 ? p.promoPrice : p.avgPrice));
    setRayonCode(p.rayonCode);
    if (p.storeCode) setStoreCode(p.storeCode);
  };

  const isFractionalUnit =
    unit.trim().toLowerCase() === 'kg' || unit.trim().toLowerCase() === 'l';
  const minQty = isFractionalUnit ? 0.5 : 1;
  const stepQty = isFractionalUnit ? 0.5 : 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        nameDerja: nameDerja.trim(),
        qty: Math.max(minQty, Number(qty) || 1),
        unit: unit.trim() || 'pièce',
        price: Math.max(0, Number(price) || 0),
        rayonCode,
        storeCode,
        note: note.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3" />

            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                {editingItem ? 'Modifier l’article' : 'Ajouter un article'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                  Nom du produit (FR ou Derja)
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex. Tomate, Lait UHT, Ricotta Kaiser..."
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>

                {suggestions.length > 0 && (
                  <div className="mt-2 rounded-xl border border-stone-200 dark:border-stone-700 divide-y divide-stone-100 dark:divide-stone-800 bg-white dark:bg-stone-800/90 overflow-hidden">
                    {suggestions.map((s) => {
                      const arabicName = getArabicDisplay(s.keywords);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handlePickSuggestion(s)}
                          className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-olive-50 dark:hover:bg-olive-950/30 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="text-xs font-semibold text-stone-900 dark:text-white truncate">
                                {s.nameFr}
                              </span>
                              {arabicName && (
                                <span
                                  dir="rtl"
                                  lang="ar"
                                  className="text-xs font-medium text-olive-700 dark:text-olive-400 shrink-0"
                                >
                                  {arabicName}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                              {s.nameDerja} · {s.unit}
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-semibold text-olive-700 dark:text-olive-400 shrink-0">
                            {(s.promoPrice || s.avgPrice).toFixed(2)} {currency}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Nom en Derja (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={nameDerja}
                    onChange={(e) => setNameDerja(e.target.value)}
                    placeholder="Ex. Tmatem, Halib..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Rayon
                  </label>
                  <select
                    value={rayonCode}
                    onChange={(e) => setRayonCode(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  >
                    {rayons.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.emoji} {r.nameFr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Quantité
                  </label>
                  <input
                    type="number"
                    step={stepQty}
                    min={minQty}
                    max="9999"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm font-mono tabular-nums text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Unité
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Prix ({currency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="99999"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm font-mono tabular-nums text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Magasin
                  </label>
                  <select
                    value={storeCode}
                    onChange={(e) => setStoreCode(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  >
                    {magasins.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1.5">
                    Note (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ex. Bien mûres, sans sel..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? 'Enregistrement...'
                    : editingItem
                      ? 'Mettre à jour'
                      : 'Ajouter aux courses'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
