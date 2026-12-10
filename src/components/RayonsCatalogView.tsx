import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { FolderPlus, Plus, Search, Trash2, X } from 'lucide-react';
import { PRODUCE_SHOWCASE_IMAGE } from '../data/familyProfiles';
import { getArabicDisplay } from '../utils/arabic';
import type { CatalogProduct, Rayon } from '../types';

interface RayonsCatalogViewProps {
  rayons: Rayon[];
  produits: CatalogProduct[];
  currency: string;
  onAddProductToList: (p: CatalogProduct) => void;
  onCreateRayon: (data: {
    nameFr: string;
    nameDerja: string;
    emoji: string;
    color: string;
    descriptionFr: string;
  }) => Promise<void>;
  onDeleteCustomRayon: (code: string) => Promise<void>;
  onCreateProduct: (data: {
    nameFr: string;
    nameDerja: string;
    rayonCode: string;
    unit: string;
    avgPrice: number;
    keywords?: string;
  }) => Promise<void>;
  onDeleteCustomProduct: (id: string) => Promise<void>;
}

const RAYON_COLORS = [
  '#4A6728',
  '#D98E10',
  '#f97316',
  '#ec4899',
  '#0ea5e9',
  '#84cc16',
  '#8b5cf6',
  '#ef4444',
];

const RAYON_EMOJIS = ['🛒', '🥬', '🥖', '🧀', '🥩', '🐟', '☕', '🧼', '🍫', '🌿', '🏠', '🍼'];

export function RayonsCatalogView({
  rayons,
  produits,
  currency,
  onAddProductToList,
  onCreateRayon,
  onDeleteCustomRayon,
  onCreateProduct,
  onDeleteCustomProduct,
}: RayonsCatalogViewProps) {
  const [selectedRayon, setSelectedRayon] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showNewRayon, setShowNewRayon] = useState(false);
  const [showNewProduct, setShowNewProduct] = useState(false);

  // New Rayon Form
  const [rNameFr, setRNameFr] = useState('');
  const [rNameDerja, setRNameDerja] = useState('');
  const [rEmoji, setREmoji] = useState('🛒');
  const [rColor, setRColor] = useState('#4A6728');
  const [rDesc, setRDesc] = useState('');
  const [rSaving, setRSaving] = useState(false);

  // New Product Form
  const [pNameFr, setPNameFr] = useState('');
  const [pNameDerja, setPNameDerja] = useState('');
  const [pKeywords, setPKeywords] = useState('');
  const [pRayonCode, setPRayonCode] = useState(rayons[0]?.code || 'FRUITS_LEGUMES');
  const [pUnit, setPUnit] = useState('pièce');
  const [pPrice, setPPrice] = useState('2.5');
  const [pSaving, setPSaving] = useState(false);

  const productCountByRayon = useMemo(() => {
    const counts: Record<string, number> = {};
    produits.forEach((p) => {
      counts[p.rayonCode] = (counts[p.rayonCode] || 0) + 1;
    });
    return counts;
  }, [produits]);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return produits.filter((p) => {
      if (selectedRayon !== 'ALL' && p.rayonCode !== selectedRayon) return false;
      if (q) {
        const hay = `${p.nameFr} ${p.nameDerja} ${p.keywords}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [produits, selectedRayon, search]);

  const handleRayonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rNameFr.trim() || rSaving) return;
    setRSaving(true);
    try {
      await onCreateRayon({
        nameFr: rNameFr.trim(),
        nameDerja: rNameDerja.trim(),
        emoji: rEmoji,
        color: rColor,
        descriptionFr: rDesc.trim(),
      });
      setRNameFr('');
      setRNameDerja('');
      setRDesc('');
      setShowNewRayon(false);
    } finally {
      setRSaving(false);
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pNameFr.trim() || pSaving) return;
    setPSaving(true);
    try {
      await onCreateProduct({
        nameFr: pNameFr.trim(),
        nameDerja: pNameDerja.trim(),
        rayonCode: pRayonCode,
        unit: pUnit,
        avgPrice: Math.max(0, Number(pPrice) || 0),
        keywords: pKeywords.trim(),
      });
      setPNameFr('');
      setPNameDerja('');
      setPKeywords('');
      setPPrice('2.5');
      setShowNewProduct(false);
    } finally {
      setPSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Showcase Banner + Enrichment Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-safran-700 dark:text-safran-400">
              Catalogue familial enrichissable · {rayons.length} rayons · {produits.length} produits
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-1 [text-wrap:balance]">
              Enrichissez vos rayons et ajoutez vos produits habituels
            </h1>
            <p className="hidden sm:block text-sm text-stone-600 dark:text-stone-300 mt-2">
              Créez de nouveaux rayons personnalisés ou complétez le catalogue avec vos marques et prix locaux. Chaque ajout est synchronisé pour toute la famille.
            </p>
          </div>

          <div className="mt-4 sm:mt-5 flex flex-wrap gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowNewRayon(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-safran-600 hover:bg-safran-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Nouveau rayon</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPRayonCode(
                  selectedRayon !== 'ALL' ? selectedRayon : rayons[0]?.code || 'EPICERIE'
                );
                setShowNewProduct(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 hover:border-olive-500 text-stone-900 dark:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 text-olive-600 dark:text-olive-400" />
              <span>Nouveau produit catalogue</span>
            </button>
          </div>
        </div>

        <div className="hidden sm:block lg:col-span-5 relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-stone-200 dark:bg-stone-800 min-h-[200px]">
          <img
            src={PRODUCE_SHOWCASE_IMAGE}
            alt="Rayons frais et épicerie fine"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/75 via-transparent to-transparent" />
          <div className="relative lg:absolute bottom-0 left-0 right-0 p-5 text-white">
            <p className="text-xs text-safran-300 font-medium">
              FR · Derja · Arabe
            </p>
            <p className="font-display text-base font-bold">
              Recherche multilingue instantanée
            </p>
          </div>
        </div>
      </div>

      {/* Inline Creation Panels */}
      {showNewRayon && (
        <form
          onSubmit={handleRayonSubmit}
          className="rounded-2xl border border-safran-200 dark:border-safran-900 bg-white dark:bg-stone-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-stone-900 dark:text-white">
              Créer un nouveau rayon
            </h2>
            <button
              type="button"
              onClick={() => setShowNewRayon(false)}
              aria-label="Fermer le formulaire rayon"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-stone-400 hover:text-stone-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={80}
              value={rNameFr}
              onChange={(e) => setRNameFr(e.target.value)}
              placeholder="Nom en français (ex. Pâtisserie orient.)"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
            <input
              type="text"
              maxLength={80}
              value={rNameDerja}
              onChange={(e) => setRNameDerja(e.target.value)}
              placeholder="Nom en derja (optionnel)"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
            <input
              type="text"
              maxLength={160}
              value={rDesc}
              onChange={(e) => setRDesc(e.target.value)}
              placeholder="Description courte"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-stone-600 dark:text-stone-300 mr-1">Icône :</span>
              {RAYON_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setREmoji(em)}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border text-base flex items-center justify-center cursor-pointer ${
                    rEmoji === em
                      ? 'border-safran-600 bg-safran-50 dark:bg-safran-950/50'
                      : 'border-stone-200 dark:border-stone-700'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-xs text-stone-600 dark:text-stone-300 mr-1">Couleur :</span>
              {RAYON_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRColor(c)}
                  aria-label={`Couleur ${c}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-full transition-transform ${
                      rColor === c
                        ? 'scale-125 ring-2 ring-offset-2 ring-stone-900 dark:ring-white'
                        : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={rSaving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-safran-600 hover:bg-safran-500 text-white text-sm font-semibold cursor-pointer"
            >
              {rSaving ? 'Création...' : 'Enregistrer le rayon'}
            </button>
          </div>
        </form>
      )}

      {showNewProduct && (
        <form
          onSubmit={handleProductSubmit}
          className="rounded-2xl border border-olive-200 dark:border-olive-900 bg-white dark:bg-stone-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-stone-900 dark:text-white">
              Ajouter un produit au catalogue
            </h2>
            <button
              type="button"
              onClick={() => setShowNewProduct(false)}
              aria-label="Fermer le formulaire produit"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-stone-400 hover:text-stone-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              type="text"
              required
              maxLength={120}
              value={pNameFr}
              onChange={(e) => setPNameFr(e.target.value)}
              placeholder="Nom produit (FR)"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
            <input
              type="text"
              maxLength={120}
              value={pNameDerja}
              onChange={(e) => setPNameDerja(e.target.value)}
              placeholder="Nom Derja"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
            <input
              type="text"
              dir="rtl"
              lang="ar"
              maxLength={120}
              value={pKeywords}
              onChange={(e) => setPKeywords(e.target.value)}
              placeholder="Nom arabe (optionnel)"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            />
            <select
              value={pRayonCode}
              onChange={(e) => setPRayonCode(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
            >
              {rayons.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.emoji} {r.nameFr}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                placeholder="Unité"
                className="w-1/2 min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
                placeholder="Prix"
                className="w-1/2 min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm font-mono tabular-nums text-stone-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={pSaving}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold cursor-pointer"
            >
              {pSaving ? 'Ajout...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {/* Rayons Navigator (Horizontal Snap Rail on Mobile, Grid on Tablet/Desktop) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
            Explorer les rayons
          </h2>
          {selectedRayon !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedRayon('ALL')}
              className="min-h-[36px] text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline cursor-pointer"
            >
              Afficher tous les rayons
            </button>
          )}
        </div>

        {/* Mobile Horizontal Rail (< 768px) */}
        <div className="flex md:hidden items-center gap-2.5 overflow-x-auto no-scrollbar snap-x py-1">
          <button
            type="button"
            onClick={() => setSelectedRayon('ALL')}
            className={`snap-start min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              selectedRayon === 'ALL'
                ? 'border-stone-900 dark:border-white bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200'
            }`}
          >
            Tous ({produits.length})
          </button>
          {rayons.map((r) => {
            const isSelected = selectedRayon === r.code;
            const count = productCountByRayon[r.code] || 0;
            return (
              <button
                key={r.code}
                type="button"
                onClick={() => setSelectedRayon(isSelected ? 'ALL' : r.code)}
                className={`snap-start min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'border-stone-900 dark:border-white bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-sm'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200'
                }`}
              >
                <span>{r.emoji}</span>
                <span>{r.nameFr}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Tablet & Desktop Grid (>= 768px) */}
        <div className="hidden md:grid md:grid-cols-4 lg:grid-cols-6 gap-3">
          {rayons.map((r) => {
            const isSelected = selectedRayon === r.code;
            const count = productCountByRayon[r.code] || 0;
            return (
              <motion.div
                key={r.code}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.15 }}
                onClick={() =>
                  setSelectedRayon(isSelected ? 'ALL' : r.code)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedRayon(isSelected ? 'ALL' : r.code);
                  }
                }}
                className={`relative rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-stone-900 dark:border-white bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-md'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-stone-300 dark:hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-lg"
                    style={{
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.16)' : `${r.color}18`,
                    }}
                  >
                    {r.emoji}
                  </span>
                  {r.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCustomRayon(r.code);
                      }}
                      aria-label={`Supprimer le rayon ${r.nameFr}`}
                      className="min-h-[36px] min-w-[36px] rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="text-xs font-bold truncate">{r.nameFr}</div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    isSelected
                      ? 'text-stone-300 dark:text-stone-600'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  {r.nameDerja || r.descriptionFr} · {count}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Product Catalog Search & Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
            Produits ({visibleProducts.length})
          </h2>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrer (français, derja, arabe)..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleProducts.map((p) => {
            const r = rayons.find((x) => x.code === p.rayonCode);
            const displayPrice = p.promoPrice && p.promoPrice > 0 ? p.promoPrice : p.avgPrice;
            const arabicName = getArabicDisplay(p.keywords);
            return (
              <div
                key={p.id}
                className="card-interactive rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {r?.emoji} {r?.nameFr || p.rayonCode}
                    {p.promoLabel ? ` · ${p.promoLabel}` : ''}
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mt-0.5">
                    <div className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                      {p.nameFr}
                    </div>
                    {arabicName && (
                      <span
                        dir="rtl"
                        lang="ar"
                        className="text-xs font-medium text-olive-700 dark:text-olive-400 shrink-0 truncate max-w-[45%]"
                      >
                        {arabicName}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-stone-600 dark:text-stone-300 truncate mt-0.5">
                    {p.nameDerja} ·{' '}
                    <span className="font-mono tabular-nums font-semibold text-stone-900 dark:text-white">
                      {displayPrice.toFixed(2)} {currency}/{p.unit}
                    </span>
                    {p.promoPrice && p.promoPrice > 0 && (
                      <span className="ml-1.5 line-through text-stone-400 font-mono tabular-nums">
                        {p.avgPrice.toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {p.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomProduct(p.id)}
                      aria-label={`Supprimer ${p.nameFr}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddProductToList(p)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
