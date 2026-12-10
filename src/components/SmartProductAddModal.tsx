import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Minus, Plus, Sparkles, Tag, X } from 'lucide-react';
import { findProductBrandsAndVariants } from '../data/productBrands';
import type { CatalogProduct, Magasin, Rayon, ShoppingItem } from '../types';
import { getArabicDisplay } from '../utils/arabic';

interface SmartProductAddModalProps {
  product: CatalogProduct | null;
  allProduits: CatalogProduct[];
  rayons: Rayon[];
  selectedStore: Magasin;
  existingItems: ShoppingItem[];
  currency: string;
  onClose: () => void;
  onConfirm: (payload: {
    product: CatalogProduct;
    qty: number;
    selectedBrand: string;
    note: string;
  }) => Promise<void>;
}

const WEIGHT_UNITS = new Set(['kg', 'l']);

export function SmartProductAddModal({
  product,
  allProduits,
  rayons,
  selectedStore,
  existingItems,
  currency,
  onClose,
  onConfirm,
}: SmartProductAddModalProps) {
  const [activeProduct, setActiveProduct] = useState<CatalogProduct | null>(product);
  const [qty, setQty] = useState<number>(1);
  const [selectedBrand, setSelectedBrand] = useState<string>('');
  const [customBrand, setCustomBrand] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!product) {
      setActiveProduct(null);
      return;
    }
    setActiveProduct(product);
    setQty(1);
    setSelectedBrand('');
    setCustomBrand('');
    setNote('');
  }, [product]);

  const { variants, brands } = useMemo(() => {
    if (!product) return { variants: [], brands: [] };
    return findProductBrandsAndVariants(product, allProduits);
  }, [product, allProduits]);

  const currentProduct = activeProduct || product;

  const existingMatches = useMemo(() => {
    if (!currentProduct) return [];
    const targetName = currentProduct.nameFr.trim().toLowerCase();
    return existingItems.filter((it) => {
      const itemName = it.name.trim().toLowerCase();
      return itemName === targetName || itemName.startsWith(`${targetName} (`);
    });
  }, [currentProduct, existingItems]);

  const rayon = useMemo(() => {
    if (!currentProduct) return undefined;
    return rayons.find((r) => r.code === currentProduct.rayonCode);
  }, [currentProduct, rayons]);

  const effectivePrice = useMemo(() => {
    if (!currentProduct) return 0;
    return currentProduct.promoPrice && currentProduct.promoPrice > 0
      ? currentProduct.promoPrice
      : currentProduct.avgPrice;
  }, [currentProduct]);

  const quickQuantities = useMemo(() => {
    if (!currentProduct) return [1, 2, 3, 4];
    const u = (currentProduct.unit || '').toLowerCase();
    return WEIGHT_UNITS.has(u) ? [0.5, 1, 2, 3] : [1, 2, 3, 6];
  }, [currentProduct]);

  const isFractionalUnit = WEIGHT_UNITS.has(
    (currentProduct?.unit || '').trim().toLowerCase()
  );
  const minQty = isFractionalUnit ? 0.5 : 1;
  const stepQty = isFractionalUnit ? 0.5 : 1;

  const isNonFoodRayon = currentProduct
    ? [
        'HYGIENE',
        'COSMETIQUES',
        'ENTRETIEN',
        'BEBE',
        'ANIMALERIE',
        'PAPETERIE',
        'BAZAR',
        'PARAPHARMACIE',
      ].includes(currentProduct.rayonCode)
    : false;

  const resolvedBrand = customBrand.trim() || selectedBrand;
  const lineTotal = Math.round(effectivePrice * qty * 100) / 100;
  const arabicName = currentProduct ? getArabicDisplay(currentProduct.keywords) : '';

  const handleStepQty = (delta: number) => {
    setQty((prev) => {
      const next = Math.round((prev + delta * stepQty) * 10) / 10;
      const clamped = Math.max(minQty, Math.min(999, next));
      return isFractionalUnit ? clamped : Math.round(clamped);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProduct || saving) return;
    setSaving(true);
    const cleanQty = isFractionalUnit
      ? Math.max(0.5, qty)
      : Math.max(1, Math.round(qty));
    try {
      await onConfirm({
        product: currentProduct,
        qty: cleanQty,
        selectedBrand: resolvedBrand,
        note: note.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {product && currentProduct && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-stone-950/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="smart-add-title"
            className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="sm:hidden w-10 h-1.5 bg-stone-300 dark:bg-stone-700 rounded-full mx-auto mt-3 shrink-0" />

            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs font-medium text-olive-700 dark:text-olive-400">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {rayon?.emoji} {rayon?.nameFr || currentProduct.rayonCode} · {selectedStore.name}
                  </span>
                </div>
                <div className="flex items-baseline gap-2.5 mt-1 min-w-0">
                  <h2
                    id="smart-add-title"
                    className="font-display text-lg font-bold text-stone-900 dark:text-white truncate"
                  >
                    {currentProduct.nameFr}
                  </h2>
                  {arabicName && (
                    <span
                      dir="rtl"
                      lang="ar"
                      className="text-sm font-medium text-olive-700 dark:text-olive-400 shrink-0"
                    >
                      {arabicName}
                    </span>
                  )}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-2 flex-wrap">
                  {currentProduct.nameDerja && <span>{currentProduct.nameDerja} ·</span>}
                  <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-white">
                    {effectivePrice.toFixed(2)} {currency} / {currentProduct.unit}
                  </span>
                  {currentProduct.promoPrice && currentProduct.promoPrice > 0 && (
                    <span className="line-through text-stone-400 font-mono tabular-nums">
                      {currentProduct.avgPrice.toFixed(2)}
                    </span>
                  )}
                  {currentProduct.promoLabel && (
                    <span className="text-[11px] font-bold text-safran-600 dark:text-safran-400">
                      · {currentProduct.promoLabel}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto">
              {/* Already in list alert */}
              {existingMatches.length > 0 && (
                <div className="rounded-xl border border-safran-200 dark:border-safran-900/60 bg-safran-50/70 dark:bg-safran-950/25 px-3.5 py-2.5 text-xs text-safran-900 dark:text-safran-200">
                  Déjà présent dans votre liste :{' '}
                  <strong className="font-semibold">
                    {existingMatches
                      .map((m) => `${m.name} (×${m.qty})`)
                      .join(', ')}
                  </strong>
                </div>
              )}

              {/* Quantity Selection */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                    Nombre d&apos;articles ({currentProduct.unit})
                  </label>
                  <span className="text-xs font-mono tabular-nums font-bold text-olive-700 dark:text-olive-400">
                    Sous-total : {lineTotal.toFixed(2)} {currency}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800">
                    <button
                      type="button"
                      onClick={() => handleStepQty(-1)}
                      aria-label="Diminuer la quantité"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-700 rounded-l-xl cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      step={stepQty}
                      min={minQty}
                      max={999}
                      aria-label="Quantité"
                      value={qty}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val > 0) {
                          setQty(isFractionalUnit ? val : Math.round(val));
                        }
                      }}
                      className="w-16 min-h-[44px] bg-transparent text-center font-mono tabular-nums text-base font-bold text-stone-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleStepQty(1)}
                      aria-label="Augmenter la quantité"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-700 rounded-r-xl cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {quickQuantities.map((qVal) => (
                      <button
                        key={qVal}
                        type="button"
                        onClick={() => setQty(qVal)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          qty === qVal
                            ? 'border-olive-600 bg-olive-600 text-white'
                            : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:border-olive-500'
                        }`}
                      >
                        ×{qVal}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Catalog Variants if available */}
              {variants.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-olive-600 dark:text-olive-400" />
                    <span>Variantes &amp; formats du catalogue</span>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                    {variants.map((v) => {
                      const isPicked = currentProduct.id === v.id;
                      const vPrice = v.promoPrice && v.promoPrice > 0 ? v.promoPrice : v.avgPrice;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setActiveProduct(v);
                            setSelectedBrand('');
                          }}
                          className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            isPicked
                              ? 'border-olive-600 bg-olive-50/70 dark:bg-olive-950/30 ring-1 ring-olive-600/30'
                              : 'border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-800/50 hover:border-stone-300 dark:hover:border-stone-600'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isPicked
                                  ? 'border-olive-600 bg-olive-600 text-white'
                                  : 'border-stone-300 dark:border-stone-600'
                              }`}
                            >
                              {isPicked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-stone-900 dark:text-white truncate">
                                {v.nameFr}
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                                {v.unit}
                                {v.promoLabel ? ` · ${v.promoLabel}` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-bold text-stone-900 dark:text-white shrink-0">
                            {vPrice.toFixed(2)} {currency}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Retail Brands if available */}
              {brands.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                      Marque souhaitée (optionnel)
                    </span>
                    {resolvedBrand && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrand('');
                          setCustomBrand('');
                        }}
                        className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-white cursor-pointer"
                      >
                        Aucune marque
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {brands.map((brand) => {
                      const active = selectedBrand === brand && !customBrand.trim();
                      return (
                        <button
                          key={brand}
                          type="button"
                          onClick={() => {
                            setCustomBrand('');
                            setSelectedBrand((prev) => (prev === brand ? '' : brand));
                          }}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-stone-900 dark:border-white bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                              : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:border-olive-500'
                          }`}
                        >
                          {brand}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional Custom Brand + Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    Autre marque (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={customBrand}
                    onChange={(e) => {
                      setCustomBrand(e.target.value);
                      if (e.target.value.trim()) setSelectedBrand('');
                    }}
                    placeholder="Préciser une marque..."
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
                    Note (optionnel)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      isNonFoodRayon
                        ? 'Ex. Grand format, parfum, promo...'
                        : 'Ex. Sans sucre, bien mûr...'
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                  />
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-1 flex items-center justify-end gap-3">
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
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold shadow-sm inline-flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {saving
                      ? 'Ajout...'
                      : `Confirmer (×${qty} · ${lineTotal.toFixed(2)} ${currency})`}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
