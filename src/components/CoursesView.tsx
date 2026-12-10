import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Edit3,
  ListChecks,
  Minus,
  Plus,
  Scale,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { getProfileById, HERO_IMAGE } from '../data/familyProfiles';
import { getArabicDisplay } from '../utils/arabic';
import type {
  CatalogProduct,
  Magasin,
  ProfileId,
  Rayon,
  ShoppingItem,
} from '../types';

interface CoursesViewProps {
  items: ShoppingItem[];
  rayons: Rayon[];
  produits: CatalogProduct[];
  selectedStore: Magasin;
  currency: string;
  monthlyBudget: number;
  monthSpent: number;
  activeProfile: ProfileId;
  onQuickAddProduct: (product: CatalogProduct) => void;
  onQuickAddCustom: (name: string) => void;
  onToggleItem: (item: ShoppingItem) => void;
  onChangeQty: (item: ShoppingItem, delta: number) => void;
  onEditItem: (item: ShoppingItem) => void;
  onDeleteItem: (item: ShoppingItem) => void;
  onOpenAddModal: () => void;
  onGoToCart: () => void;
  onEnterStoreMode: () => void;
  onOpenComparator: () => void;
  onOpenRecipes: () => void;
}

export function CoursesView({
  items,
  rayons,
  produits,
  selectedStore,
  currency,
  monthlyBudget,
  monthSpent,
  activeProfile,
  onQuickAddProduct,
  onQuickAddCustom,
  onToggleItem,
  onChangeQty,
  onEditItem,
  onDeleteItem,
  onOpenAddModal,
  onGoToCart,
  onEnterStoreMode,
  onOpenComparator,
  onOpenRecipes,
}: CoursesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [listFilterQuery, setListFilterQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [rayonFilter, setRayonFilter] = useState<string>('ALL');

  const rayonMap = useMemo(() => {
    const map: Record<string, Rayon> = {};
    rayons.forEach((r) => {
      map[r.code] = r;
    });
    return map;
  }, [rayons]);

  const productSearchLookup = useMemo(() => {
    const map: Record<string, { nameDerja: string; keywords: string }> = {};
    produits.forEach((p) => {
      const key = p.nameFr.trim().toLowerCase();
      if (key && !map[key]) {
        map[key] = { nameDerja: p.nameDerja, keywords: p.keywords };
      }
    });
    return map;
  }, [produits]);

  const quickSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return produits
      .filter((p) =>
        `${p.nameFr} ${p.nameDerja} ${p.keywords}`.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [searchQuery, produits]);

  const stats = useMemo(() => {
    let remainingCount = 0;
    let checkedCount = 0;
    let totalListAmount = 0;
    items.forEach((it) => {
      const line = it.price * it.qty;
      totalListAmount += line;
      if (it.checked) checkedCount++;
      else remainingCount++;
    });
    return {
      remainingCount,
      checkedCount,
      totalListAmount,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizeArabic = (val: string) =>
      val
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, '')
        .replace(/[أإآ]/g, 'ا');

    const rawQ = listFilterQuery.trim() || (searchQuery.trim().length >= 2 ? searchQuery.trim() : '');
    const q = normalizeArabic(rawQ);

    return items.filter((it) => {
      if (statusFilter === 'todo' && it.checked) return false;
      if (statusFilter === 'done' && !it.checked) return false;
      if (rayonFilter !== 'ALL' && it.rayonCode !== rayonFilter) return false;
      if (q) {
        const linked = productSearchLookup[it.name.trim().toLowerCase()];
        const hay = normalizeArabic(
          `${it.name} ${it.nameDerja || ''} ${it.note || ''} ${linked?.nameDerja || ''} ${linked?.keywords || ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, statusFilter, rayonFilter, listFilterQuery, searchQuery, productSearchLookup]);

  const groupedByRayon = useMemo(() => {
    const orderLookup: Record<string, number> = {};
    selectedStore.rayonsOrder.forEach((code, idx) => {
      orderLookup[code] = idx;
    });

    const groups: Record<string, ShoppingItem[]> = {};
    filteredItems.forEach((it) => {
      const code = it.rayonCode || 'EPICERIE';
      if (!groups[code]) groups[code] = [];
      groups[code].push(it);
    });

    return Object.entries(groups).sort(([codeA], [codeB]) => {
      const oa = orderLookup[codeA] ?? (rayonMap[codeA]?.order ?? 999);
      const ob = orderLookup[codeB] ?? (rayonMap[codeB]?.order ?? 999);
      return oa - ob;
    });
  }, [filteredItems, selectedStore, rayonMap]);

  const activeMember = getProfileById(activeProfile);
  const budgetRatio =
    monthlyBudget > 0 ? Math.min(100, Math.round((monthSpent / monthlyBudget) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Split Hero Showcase (16:9 image with balanced headline + quick-add) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-2">
              <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                {selectedStore.name} · Liste commune · Connecté : {activeMember.name}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenRecipes}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 text-olive-600 dark:text-olive-400" />
                  <span>Recettes &amp; Menus</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenComparator}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5 text-olive-600 dark:text-olive-400" />
                  <span>Comparer les prix</span>
                </button>
                <button
                  type="button"
                  onClick={onEnterStoreMode}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-olive-50 dark:bg-olive-950/40 border border-olive-200 dark:border-olive-800 text-olive-700 dark:text-olive-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-olive-100 dark:hover:bg-olive-900/50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Affichage Magasin</span>
                </button>
              </div>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-stone-900 dark:text-white leading-tight [text-wrap:balance]">
              Vos courses familiales organisées par rayon, en temps réel
            </h1>
            <p className="hidden sm:block mt-2.5 text-sm sm:text-base text-stone-600 dark:text-stone-300 max-w-xl leading-relaxed">
              Ajoutez vos articles en français ou en derja, cochez-les dans le panier et partagez instantanément chaque mise à jour avec toute la famille.
            </p>
          </div>

          {/* Smart Quick-Add & Search Input */}
          <div className="mt-6 relative">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      e.preventDefault();
                      if (quickSuggestions[0]) {
                        onQuickAddProduct(quickSuggestions[0]);
                      } else {
                        onQuickAddCustom(searchQuery.trim());
                      }
                      setSearchQuery('');
                    }
                  }}
                  placeholder="Rechercher ou ajouter vite (ex. Lait, Batata, Ricotta)..."
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (searchQuery.trim()) {
                    if (quickSuggestions[0]) onQuickAddProduct(quickSuggestions[0]);
                    else onQuickAddCustom(searchQuery.trim());
                    setSearchQuery('');
                  } else {
                    onOpenAddModal();
                  }
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-olive-600/20 transition-all active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{searchQuery.trim() ? 'Ajout rapide' : 'Nouvel article'}</span>
              </button>
            </div>

            {quickSuggestions.length > 0 && (
              <div className="mt-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 shadow-lg divide-y divide-stone-100 dark:divide-stone-700/70 overflow-hidden">
                {quickSuggestions.map((p) => {
                  const r = rayonMap[p.rayonCode];
                  const arabicName = getArabicDisplay(p.keywords);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onQuickAddProduct(p);
                        setSearchQuery('');
                      }}
                      className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-olive-50 dark:hover:bg-olive-950/30 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-lg shrink-0">{r?.emoji || '🛒'}</span>
                        <div className="min-w-0">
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
                          <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                            {p.nameDerja} · {r?.nameFr || p.rayonCode}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-olive-700 dark:text-olive-400 shrink-0">
                        + {(p.promoPrice || p.avgPrice).toFixed(2)} {currency}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Visual Hero Image Card (16:9 / full stretch — compact on mobile) */}
        <div className="hidden sm:block lg:col-span-5 relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-gradient-to-br from-olive-700 to-olive-900 min-h-[200px]">
          <img
            src={HERO_IMAGE}
            alt="Produits frais méditerranéens SmartCart"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/30 to-transparent" />
          <div className="relative lg:absolute bottom-0 left-0 right-0 p-6 text-white flex items-end justify-between gap-4">
            <div>
              <p className="text-xs text-safran-300 font-medium">
                Catalogue Tunisien · 33 rayons
              </p>
              <p className="font-display text-lg font-bold mt-0.5">
                Promos Carrefour Market intégrées
              </p>
            </div>
            {stats.checkedCount > 0 && (
              <button
                type="button"
                onClick={onGoToCart}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white text-stone-900 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-olive-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-olive-600" />
                <span>Panier ({stats.checkedCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip (below hero split) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <div className="text-xs text-stone-500 dark:text-stone-400">
            Articles à prendre
          </div>
          <div className="font-display font-mono tabular-nums text-2xl font-bold text-stone-900 dark:text-white mt-1">
            {stats.remainingCount}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <div className="text-xs text-stone-500 dark:text-stone-400">
            Dans le panier
          </div>
          <div className="font-display font-mono tabular-nums text-2xl font-bold text-olive-700 dark:text-olive-400 mt-1">
            {stats.checkedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <div className="text-xs text-stone-500 dark:text-stone-400">
            Total liste en cours
          </div>
          <div className="font-display font-mono tabular-nums text-2xl font-bold text-stone-900 dark:text-white mt-1">
            {stats.totalListAmount.toFixed(2)} {currency}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>Budget du mois</span>
            <span className="font-mono tabular-nums text-safran-600 dark:text-safran-400 font-semibold">
              {budgetRatio}%
            </span>
          </div>
          <div className="font-display font-mono tabular-nums text-2xl font-bold text-stone-900 dark:text-white mt-1">
            {monthSpent.toFixed(0)} / {monthlyBudget.toFixed(0)} {currency}
          </div>
        </div>
      </div>

      {/* Filter & View Mode Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/80">
            {(
              [
                { id: 'all', label: `Tous (${items.length})` },
                { id: 'todo', label: `À acheter (${stats.remainingCount})` },
                { id: 'done', label: `Panier (${stats.checkedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/80">
            <button
              type="button"
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5 text-olive-600 dark:text-olive-400" />
              <span>Préparation</span>
            </button>
            <button
              type="button"
              onClick={onEnterStoreMode}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Affichage Magasin</span>
            </button>
          </div>
        </div>

        <select
          aria-label="Filtrer par rayon"
          value={rayonFilter}
          onChange={(e) => setRayonFilter(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-olive-500"
        >
          <option value="ALL">Tous les rayons</option>
          {rayons.map((r) => (
            <option key={r.code} value={r.code}>
              {r.emoji} {r.nameFr}
            </option>
          ))}
        </select>
      </div>

      {/* Shopping List Search Bar (FR / Arabe / Derja) */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            dir="auto"
            aria-label="Filtrer la liste de courses par nom, arabe ou derja"
            value={listFilterQuery}
            onChange={(e) => setListFilterQuery(e.target.value)}
            placeholder="Filtrer les articles de la liste (français, عربي, derja)..."
            className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-olive-500"
          />
          {listFilterQuery && (
            <button
              type="button"
              onClick={() => setListFilterQuery('')}
              aria-label="Effacer le filtre de la liste"
              className="min-h-[40px] min-w-[40px] absolute right-1 top-1/2 -translate-y-1/2 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {listFilterQuery.trim() && (
          <div className="text-xs font-medium text-stone-600 dark:text-stone-300 font-mono tabular-nums px-1 shrink-0">
            {filteredItems.length} / {items.length} article(s)
          </div>
        )}
      </div>

      {/* Shopping List Grouped by Store-Ordered Rayons */}
      {groupedByRayon.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900/50 p-12 text-center">
          <p className="font-display text-lg font-semibold text-stone-800 dark:text-stone-200">
            Aucun article dans cette vue
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1 max-w-md mx-auto">
            {listFilterQuery.trim()
              ? `Aucun article ne correspond à « ${listFilterQuery.trim()} » dans votre liste.`
              : "Utilisez la barre d'ajout rapide ci-dessus ou explorez les 33 rayons pour composer la liste familiale."}
          </p>
          {listFilterQuery.trim() ? (
            <button
              type="button"
              onClick={() => setListFilterQuery('')}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-white text-sm font-semibold inline-flex items-center gap-2 hover:border-olive-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Effacer la recherche
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAddModal}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter un premier article
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {groupedByRayon.map(([rayonCode, groupItems]) => {
            const r = rayonMap[rayonCode];
            const groupSubtotal = groupItems.reduce(
              (acc, it) => acc + it.price * it.qty,
              0
            );
            const checkedInGroup = groupItems.filter((i) => i.checked).length;

            return (
              <section
                key={rayonCode}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-3.5 bg-stone-50/70 dark:bg-stone-800/40 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                      style={{
                        backgroundColor: `${r?.color || '#4A6728'}20`,
                      }}
                    >
                      {r?.emoji || '🛒'}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm sm:text-base font-bold text-stone-900 dark:text-white truncate">
                        {r?.nameFr || rayonCode}
                      </h2>
                      <p className="text-xs text-stone-500 dark:text-stone-400 font-mono tabular-nums truncate">
                        {checkedInGroup}/{groupItems.length} pris
                        {r?.nameDerja ? ` · ${r.nameDerja}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200 shrink-0">
                    {groupSubtotal.toFixed(2)} {currency}
                  </span>
                </div>

                <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                  {groupItems.map((it) => {
                    const member = getProfileById(it.addedByProfile);
                    const lineTotal = it.price * it.qty;
                    return (
                      <motion.div
                        key={it.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className={`px-4 sm:px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors ${
                          it.checked
                            ? 'bg-olive-50/40 dark:bg-olive-950/15'
                            : 'hover:bg-stone-50/70 dark:hover:bg-stone-800/30'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onToggleItem(it)}
                            aria-label={
                              it.checked ? 'Retirer du panier' : 'Mettre dans le panier'
                            }
                            className={`min-h-[44px] min-w-[44px] rounded-xl border-2 flex items-center justify-center shrink-0 transition-all active:scale-90 cursor-pointer ${
                              it.checked
                                ? 'bg-olive-600 border-olive-600 text-white shadow-sm'
                                : 'border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-transparent hover:border-olive-500'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </button>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-sm sm:text-[15px] font-semibold truncate ${
                                it.checked
                                  ? 'line-through text-stone-500 dark:text-stone-400'
                                  : 'text-stone-900 dark:text-white'
                              }`}
                            >
                              {it.name}
                            </div>
                            <div className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 flex items-center gap-1.5 truncate">
                              <img
                                src={member.avatar}
                                alt={member.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded-full object-cover shrink-0"
                              />
                              <span className="truncate">
                                {it.nameDerja ? `${it.nameDerja} · ` : ''}
                                {member.name} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {it.price.toFixed(2)} {currency}/{it.unit}
                                </span>
                              </span>
                            </div>
                            {it.note && (
                              <div className="text-[11px] text-safran-700 dark:text-safran-400 mt-0.5 truncate">
                                Note : {it.note}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto pl-[56px] sm:pl-0 shrink-0">
                          <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/70">
                            <button
                              type="button"
                              onClick={() => onChangeQty(it, -1)}
                              aria-label="Diminuer la quantité"
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700 rounded-l-xl cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono tabular-nums text-xs font-bold px-2 min-w-[34px] text-center text-stone-900 dark:text-white">
                              {it.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onChangeQty(it, 1)}
                              aria-label="Augmenter la quantité"
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700 rounded-r-xl cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-stone-900 dark:text-white min-w-[70px] text-right">
                            {lineTotal.toFixed(2)} {currency}
                          </div>

                          <button
                            type="button"
                            onClick={() => onEditItem(it)}
                            aria-label="Modifier"
                            className="min-h-[40px] min-w-[40px] rounded-xl text-stone-500 dark:text-stone-400 hover:text-olive-700 dark:hover:text-olive-400 hover:bg-olive-50 dark:hover:bg-olive-950/30 flex items-center justify-center cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(it)}
                            aria-label="Supprimer"
                            className="min-h-[40px] min-w-[40px] rounded-xl text-stone-500 dark:text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
