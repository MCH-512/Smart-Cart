import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Lightbulb,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { SEED_MAGASINS, SEED_PRIX } from '../data/catalogSeed';
import {
  buildBasketItemsForCompare,
  compareTunisianPrices,
} from '../services/priceComparator';
import type {
  CatalogProduct,
  ComparedItemRow,
  PriceComparisonResult,
  ShoppingItem,
} from '../types';
import { getArabicDisplay } from '../utils/arabic';

interface PriceComparatorViewProps {
  items: ShoppingItem[];
  produits: CatalogProduct[];
  selectedStoreCode: string;
  currency: string;
  onSelectStore: (storeCode: string) => void;
  onApplyBestPrices: (
    updates: Array<{ itemName: string; bestPrice: number; storeCode: string }>
  ) => Promise<void>;
  onAddComparedProduct: (product: CatalogProduct) => void;
}

const STORE_COLUMNS = [
  { code: 'CARREFOUR_MARKET', shortName: 'Carrefour' },
  { code: 'MONOPRIX', shortName: 'Monoprix' },
  { code: 'MG', shortName: 'MG' },
  { code: 'AZIZA', shortName: 'Aziza' },
  { code: 'GEANT', shortName: 'Géant' },
] as const;

function sourceLabel(source: 'web' | 'promo' | 'estimate'): string {
  if (source === 'web') return 'Web';
  if (source === 'promo') return 'Promo';
  return 'Est.';
}

export function PriceComparatorView({
  items,
  produits,
  selectedStoreCode,
  currency,
  onSelectStore,
  onApplyBestPrices,
  onAddComparedProduct,
}: PriceComparatorViewProps) {
  const [mode, setMode] = useState<'basket' | 'product'>('basket');
  const [includeChecked, setIncludeChecked] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [applyingPrices, setApplyingPrices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PriceComparisonResult | null>(null);
  const [lastMode, setLastMode] = useState<'basket' | 'product'>('basket');

  const basketItems = useMemo(
    () => buildBasketItemsForCompare(items, includeChecked),
    [items, includeChecked]
  );

  const currentBasketTotal = useMemo(
    () =>
      basketItems.reduce(
        (sum, it) => sum + Number(it.currentPrice || 0) * Number(it.qty || 1),
        0
      ),
    [basketItems]
  );

  // Instant local promo matches from SEED_PRIX (zero API calls)
  const localPromoMatches = useMemo(() => {
    return basketItems
      .map((it) => {
        const lower = it.name.toLowerCase();
        const match = SEED_PRIX.find(
          (p) =>
            p.promoPrice > 0 &&
            (lower.includes(p.produitName.toLowerCase()) ||
              p.produitName.toLowerCase().includes(lower))
        );
        if (!match) return null;
        return {
          item: it,
          promo: match,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [basketItems]);

  const productSuggestions = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return produits
      .filter((p) =>
        `${p.nameFr} ${p.nameDerja} ${p.keywords}`.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [productQuery, produits]);

  const handleRunCompare = async (
    targetMode: 'basket' | 'product',
    overrideQuery?: string,
    overrideProduct?: CatalogProduct,
    forceRefresh = false
  ) => {
    setError(null);
    setLoading(true);
    try {
      if (targetMode === 'product') {
        const q = (overrideQuery ?? productQuery).trim();
        if (!q) {
          throw new Error('Saisissez un produit à comparer.');
        }
        const refProduct =
          overrideProduct ||
          produits.find((p) => p.nameFr.toLowerCase() === q.toLowerCase());
        const res = await compareTunisianPrices({
          mode: 'product',
          query: q,
          items: [
            {
              name: q,
              qty: 1,
              unit: refProduct?.unit || 'pièce',
              currentPrice: refProduct
                ? refProduct.promoPrice || refProduct.avgPrice
                : 0,
              rayonCode: refProduct?.rayonCode,
            },
          ],
          currency,
          forceRefresh,
        });
        setResult(res);
        setLastMode('product');
      } else {
        if (basketItems.length === 0) {
          throw new Error(
            'Aucun article actif à comparer. Ajoutez des articles à votre liste ou cochez « Inclure le panier ».'
          );
        }
        const res = await compareTunisianPrices({
          mode: 'basket',
          items: basketItems,
          currency,
          forceRefresh,
        });
        setResult(res);
        setLastMode('basket');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de comparer les prix pour le moment.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleApplyAllBestPrices = async () => {
    if (!result || result.items.length === 0 || applyingPrices) return;
    setApplyingPrices(true);
    try {
      const updates = result.items
        .filter((row) => row.bestUnitPrice > 0)
        .map((row) => ({
          itemName: row.itemName,
          bestPrice: row.bestUnitPrice,
          storeCode: row.bestStoreCode,
        }));
      await onApplyBestPrices(updates);
    } finally {
      setApplyingPrices(false);
    }
  };

  const handleAddRowToList = (row: ComparedItemRow) => {
    const matchedCatalog = produits.find(
      (p) => p.nameFr.toLowerCase() === row.itemName.toLowerCase()
    );
    const productToAdd: CatalogProduct = matchedCatalog
      ? {
          ...matchedCatalog,
          avgPrice: row.bestUnitPrice > 0 ? row.bestUnitPrice : matchedCatalog.avgPrice,
          storeCode: row.bestStoreCode,
        }
      : {
          id: `cmp_${Date.now()}`,
          nameFr: row.itemName,
          nameDerja: '',
          rayonCode: 'EPICERIE',
          unit: row.unit || 'pièce',
          avgPrice: row.bestUnitPrice,
          keywords: '',
          storeCode: row.bestStoreCode,
        };
    onAddComparedProduct(productToAdd);
  };

  const cheapestStoreTotal =
    result && result.stores.length > 0 ? result.stores[0].estimatedBasketTotal : 0;
  const maxStoreTotal =
    result && result.stores.length > 0
      ? Math.max(1, result.stores[result.stores.length - 1].estimatedBasketTotal)
      : 1;

  return (
    <div className="space-y-6">
      {/* Hero & Search Controls */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
              Comparateur Tunisie · Carrefour · Monoprix · MG · Aziza · Géant
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-0.5 [text-wrap:balance]">
              Comparateur de prix réel &amp; proposition intelligente
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-300 mt-1.5 max-w-2xl">
              Comparez les tarifs actuels des enseignes tunisiennes pour toute votre liste ou un produit précis, et identifiez le magasin ou la stratégie mixte la plus rentable.
            </p>
          </div>

          {/* Mode Segmented Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 self-start shrink-0">
            <button
              type="button"
              onClick={() => setMode('basket')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'basket'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-olive-600 dark:text-olive-400" />
              <span>Ma liste ({basketItems.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('product')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'product'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Search className="w-3.5 h-3.5 text-safran-600 dark:text-safran-400" />
              <span>Produit libre</span>
            </button>
          </div>
        </div>

        {/* Controls per Mode */}
        {mode === 'basket' ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-100 dark:border-stone-800">
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-stone-600 dark:text-stone-300">
              <span>
                Articles analysés :{' '}
                <strong className="font-mono tabular-nums text-stone-900 dark:text-white">
                  {basketItems.length}
                </strong>
                {items.length > 25 ? ' (max 25 par requête)' : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Total actuel estimé :{' '}
                <strong className="font-mono tabular-nums text-stone-900 dark:text-white">
                  {currentBasketTotal.toFixed(2)} {currency}
                </strong>
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeChecked}
                  onChange={(e) => setIncludeChecked(e.target.checked)}
                  className="w-4 h-4 rounded accent-olive-600 cursor-pointer"
                />
                <span>Inclure les articles déjà pris</span>
              </label>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {result && lastMode === 'basket' && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleRunCompare('basket', undefined, undefined, true)}
                  aria-label="Actualiser la comparaison"
                  className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:border-olive-500 inline-flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              )}
              <button
                type="button"
                disabled={loading || basketItems.length === 0}
                onClick={() => handleRunCompare('basket')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Scale className="w-4 h-4" />
                <span>
                  {loading
                    ? 'Analyse en cours...'
                    : 'Comparer ma liste en Tunisie'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 pt-1 border-t border-stone-100 dark:border-stone-800">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRunCompare('product');
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="auto"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Ex. Huile d'olive 1L, Lait Délice, Concentré de tomate Sicam..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !productQuery.trim()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Scale className="w-4 h-4" />
                <span>{loading ? 'Recherche...' : 'Comparer ce produit'}</span>
              </button>
            </form>

            {productSuggestions.length > 0 && (
              <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 divide-y divide-stone-100 dark:divide-stone-700/70 overflow-hidden">
                {productSuggestions.map((p) => {
                  const arabicName = getArabicDisplay(p.keywords);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setProductQuery(p.nameFr);
                        handleRunCompare('product', p.nameFr, p);
                      }}
                      className="w-full min-h-[44px] px-4 py-2 text-left flex items-center justify-between gap-3 hover:bg-olive-50 dark:hover:bg-olive-950/30 transition-colors cursor-pointer"
                    >
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                          {p.nameFr}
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
                      <span className="font-mono tabular-nums text-xs text-stone-500 dark:text-stone-400 shrink-0">
                        {(p.promoPrice || p.avgPrice).toFixed(2)} {currency}/{p.unit}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Instant Local Carrefour Market Promos Notice */}
        {!result && localPromoMatches.length > 0 && mode === 'basket' && (
          <div className="rounded-xl bg-olive-50/70 dark:bg-olive-950/25 border border-olive-200 dark:border-olive-900/60 p-3.5 text-xs text-olive-900 dark:text-olive-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <strong>{localPromoMatches.length} article(s)</strong> de votre liste ont déjà un tarif promotionnel vérifié Carrefour Market :{' '}
              {localPromoMatches
                .slice(0, 3)
                .map(
                  (m) =>
                    `${m.promo.produitName} (${m.promo.promoPrice.toFixed(2)} ${currency})`
                )
                .join(' · ')}
            </div>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 flex items-start gap-3 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Comparaison indisponible</p>
            <p className="text-xs mt-0.5 opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center space-y-3">
          <RefreshCw className="w-7 h-7 text-olive-600 animate-spin mx-auto" />
          <p className="font-display text-base font-bold text-stone-900 dark:text-white">
            Recherche des prix en direct en Tunisie...
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
            Interrogation des tarifs Carrefour Tunisie, Monoprix, MG, Aziza et Géant puis calcul de la stratégie la plus économique.
          </p>
        </div>
      )}

      {/* Results Display */}
      {!loading && result && (
        <div className="space-y-6">
          {/* 1. Proposition Intelligente Focal Card */}
          <div className="rounded-2xl border border-olive-200 dark:border-olive-900/70 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-olive-700 dark:text-olive-400">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    Proposition intelligente ·{' '}
                    {result.recommendation.strategy === 'split_stores'
                      ? 'Stratégie mixte optimisée'
                      : 'Magasin unique le plus rentable'}
                    {result.cached ? ' · Cache récent' : ''}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white [text-wrap:balance]">
                  {result.recommendation.headline}
                </h2>
                <p className="text-sm text-stone-600 dark:text-stone-300 max-w-3xl leading-relaxed">
                  {result.recommendation.reasoning}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {SEED_MAGASINS.some(
                  (m) => m.code === result.recommendation.bestSingleStoreCode
                ) && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectStore(result.recommendation.bestSingleStoreCode)
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                      selectedStoreCode === result.recommendation.bestSingleStoreCode
                        ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                        : 'bg-olive-600 hover:bg-olive-500 text-white shadow-sm'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>
                      {selectedStoreCode ===
                      result.recommendation.bestSingleStoreCode
                        ? `Magasin actif : ${result.recommendation.bestSingleStoreName}`
                        : `Choisir ${result.recommendation.bestSingleStoreName}`}
                    </span>
                  </button>
                )}

                {lastMode === 'basket' && (
                  <button
                    type="button"
                    disabled={applyingPrices}
                    onClick={handleApplyAllBestPrices}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 hover:border-olive-500 text-stone-900 dark:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="w-4 h-4 text-olive-600 dark:text-olive-400" />
                    <span>
                      {applyingPrices
                        ? 'Application...'
                        : 'Appliquer les meilleurs prix à ma liste'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 3 Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5">
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Meilleur total (1 magasin)
                </div>
                <div className="font-display font-mono tabular-nums text-xl font-bold text-olive-700 dark:text-olive-400 mt-0.5">
                  {result.recommendation.bestSingleTotal.toFixed(2)} {result.currency}
                </div>
              </div>
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5">
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Économie vs enseigne la plus chère
                </div>
                <div className="font-display font-mono tabular-nums text-xl font-bold text-stone-900 dark:text-white mt-0.5">
                  {result.recommendation.savingsVsExpensive.toFixed(2)} {result.currency}
                </div>
              </div>
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5">
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Gain vs prix actuels de la liste
                </div>
                <div className="font-display font-mono tabular-nums text-xl font-bold text-safran-700 dark:text-safran-400 mt-0.5">
                  {result.recommendation.savingsVsCurrent.toFixed(2)} {result.currency}
                </div>
              </div>
            </div>

            {/* Optional Split-Store Plan if beneficial */}
            {result.recommendation.strategy === 'split_stores' &&
              result.recommendation.splitPlan.length >= 2 && (
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2.5">
                  <div className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                    Répartition conseillée si vous combinez plusieurs enseignes :
                  </div>
                  <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {result.recommendation.splitPlan.map((stop) => (
                      <div
                        key={stop.storeCode}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-stone-900 dark:text-white">
                            {stop.storeName} ·{' '}
                            <span className="font-normal text-stone-500 dark:text-stone-400">
                              {stop.reason}
                            </span>
                          </div>
                          <div className="text-xs text-stone-600 dark:text-stone-300 truncate mt-0.5">
                            {stop.items.join(', ')}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-bold text-olive-700 dark:text-olive-400 shrink-0">
                          {stop.subtotal.toFixed(2)} {result.currency}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>

          {/* 2. Store Comparison Ranking */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                Classement des enseignes tunisiennes
              </h2>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Total estimé sur {result.items.length} article(s)
              </span>
            </div>

            <div className="space-y-3.5">
              {result.stores.map((st, idx) => {
                const delta = st.estimatedBasketTotal - cheapestStoreTotal;
                const widthPct = Math.max(
                  12,
                  Math.round((st.estimatedBasketTotal / maxStoreTotal) * 100)
                );
                const isWinner = idx === 0;
                const isSelectedStore = selectedStoreCode === st.storeCode;
                return (
                  <div key={st.storeCode} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-xs font-bold text-stone-400 w-5">
                          0{idx + 1}.
                        </span>
                        <span className="font-bold text-stone-900 dark:text-white">
                          {st.storeName}
                        </span>
                        <span className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          · {st.verifiedCount}/{result.items.length} vérifié(s) · {st.highlight}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs font-mono tabular-nums font-semibold ${
                            isWinner
                              ? 'text-olive-700 dark:text-olive-400'
                              : 'text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {isWinner
                            ? 'Meilleur prix'
                            : `+${delta.toFixed(2)} ${result.currency}`}
                        </span>
                        <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-stone-900 dark:text-white min-w-[84px] text-right">
                          {st.estimatedBasketTotal.toFixed(2)} {result.currency}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectStore(st.storeCode)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            isSelectedStore
                              ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                              : 'border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-olive-500'
                          }`}
                        >
                          {isSelectedStore ? 'Actif' : 'Choisir'}
                        </button>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isWinner ? 'bg-olive-500' : 'bg-stone-400 dark:bg-stone-600'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Item-by-Item Matrix */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  Comparatif détaillé par article
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Prix unitaires en {result.currency} · Web = tarif trouvé en ligne · Promo = catalogue Carrefour · Est. = estimation marché
                </p>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 text-xs font-semibold text-stone-600 dark:text-stone-300">
                    <th className="py-3 px-4">Article</th>
                    {STORE_COLUMNS.map((col) => (
                      <th key={col.code} className="py-3 px-3 text-right">
                        {col.shortName}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right">Meilleur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-xs sm:text-sm">
                  {result.items.map((row) => (
                    <tr
                      key={row.itemName}
                      className="hover:bg-stone-50/60 dark:hover:bg-stone-800/30"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-stone-900 dark:text-white">
                          {row.itemName}
                        </div>
                        <div className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                          ×{row.qty} {row.unit}
                          {row.currentListPrice > 0
                            ? ` · Liste : ${row.currentListPrice.toFixed(2)} ${result.currency}`
                            : ''}
                        </div>
                      </td>
                      {STORE_COLUMNS.map((col) => {
                        const entry = row.pricesByStore[col.code];
                        const isBest =
                          row.bestStoreCode === col.code &&
                          entry?.unitPrice !== null &&
                          entry?.unitPrice > 0;
                        return (
                          <td key={col.code} className="py-3.5 px-3 text-right align-top">
                            {entry && entry.unitPrice !== null && entry.unitPrice > 0 ? (
                              <div>
                                <div
                                  className={`font-mono tabular-nums font-bold ${
                                    isBest
                                      ? 'text-olive-700 dark:text-olive-400'
                                      : 'text-stone-800 dark:text-stone-200'
                                  }`}
                                >
                                  {entry.unitPrice.toFixed(2)}
                                </div>
                                <div className="text-[10px] text-stone-400">
                                  {sourceLabel(entry.source)}
                                  {entry.promoLabel ? ` · ${entry.promoLabel}` : ''}
                                </div>
                              </div>
                            ) : (
                              <span className="text-stone-400">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-3.5 px-4 text-right">
                        <div className="font-semibold text-olive-700 dark:text-olive-400 text-xs">
                          {row.bestStoreName}
                        </div>
                        <div className="font-mono tabular-nums text-xs font-bold text-stone-900 dark:text-white">
                          {row.bestUnitPrice.toFixed(2)} {result.currency}
                        </div>
                        {lastMode === 'product' && (
                          <button
                            type="button"
                            onClick={() => handleAddRowToList(row)}
                            className="mt-1.5 min-h-[34px] px-2.5 py-1 rounded-lg bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Ajouter</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800">
              {result.items.map((row) => (
                <div key={row.itemName} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-stone-900 dark:text-white">
                        {row.itemName}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                        ×{row.qty} {row.unit} · Meilleur : {row.bestStoreName} (
                        {row.bestUnitPrice.toFixed(2)} {result.currency})
                      </div>
                    </div>
                    {lastMode === 'product' && (
                      <button
                        type="button"
                        onClick={() => handleAddRowToList(row)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-olive-600 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {STORE_COLUMNS.map((col) => {
                      const entry = row.pricesByStore[col.code];
                      const isBest =
                        row.bestStoreCode === col.code &&
                        entry?.unitPrice !== null &&
                        entry?.unitPrice > 0;
                      return (
                        <div
                          key={col.code}
                          className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 ${
                            isBest
                              ? 'bg-olive-50 dark:bg-olive-950/30 border border-olive-200 dark:border-olive-900/60'
                              : 'bg-stone-50 dark:bg-stone-800/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-stone-700 dark:text-stone-200 truncate">
                              {col.shortName}
                            </div>
                            <div className="text-[10px] text-stone-400">
                              {entry ? sourceLabel(entry.source) : '—'}
                            </div>
                          </div>
                          <span
                            className={`font-mono tabular-nums font-bold shrink-0 ${
                              isBest
                                ? 'text-olive-700 dark:text-olive-400'
                                : 'text-stone-900 dark:text-white'
                            }`}
                          >
                            {entry && entry.unitPrice !== null && entry.unitPrice > 0
                              ? `${entry.unitPrice.toFixed(2)}`
                              : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Smart Savings Tips + Web Citations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {result.recommendation.smartTips.length > 0 && (
              <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-safran-500 shrink-0" />
                  <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                    Astuces &amp; économies suggérées
                  </h2>
                </div>
                <div className="divide-y divide-stone-100 dark:divide-stone-800">
                  {result.recommendation.smartTips.map((tip, idx) => (
                    <div
                      key={`${tip.title}_${idx}`}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm font-semibold text-stone-900 dark:text-white">
                          {tip.title}
                        </div>
                        <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                          {tip.detail}
                        </p>
                      </div>
                      {typeof tip.estimatedSaving === 'number' &&
                        tip.estimatedSaving > 0 && (
                          <span className="font-mono tabular-nums text-xs font-bold text-olive-700 dark:text-olive-400 shrink-0">
                            -{tip.estimatedSaving.toFixed(2)} {result.currency}
                          </span>
                        )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`${
                result.recommendation.smartTips.length > 0
                  ? 'lg:col-span-5'
                  : 'lg:col-span-12'
              } rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-3`}
            >
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                Sources web consultées
              </h2>
              {result.sources.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Comparaison basée sur le catalogue promotionnel local Carrefour Market et les références du marché tunisien.
                </p>
              ) : (
                <div className="divide-y divide-stone-100 dark:divide-stone-800">
                  {result.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] py-2 flex items-center justify-between gap-2 text-xs text-stone-700 dark:text-stone-200 hover:text-olive-700 dark:hover:text-olive-400 transition-colors"
                    >
                      <span className="truncate font-medium">{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 text-stone-400" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
