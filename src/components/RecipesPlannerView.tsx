import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Clock,
  Globe,
  Lightbulb,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { getProfileById } from '../data/familyProfiles';
import {
  CUISINE_META,
  CURATED_RECIPES,
  MEAL_SLOT_META,
  PRESET_MENUS,
  WEEK_DAYS,
} from '../data/recipesLibrary';
import type {
  RecipeBatchAddEntry,
  WeekPlanAuthors,
} from '../services/firestoreService';
import {
  extractRecipeFromText,
  generateAiMenu,
  remixRecipeWithAi,
  type GeneratedMenuResponse,
} from '../services/recipeService';
import type {
  CatalogProduct,
  CuisineOrigin,
  DayKey,
  MealSlot,
  ProfileId,
  Rayon,
  Recipe,
  ShoppingItem,
  WeekMealPlan,
} from '../types';
import { getArabicDisplay } from '../utils/arabic';
import { SmartRecipeAddModal } from './SmartRecipeAddModal';

interface RecipesPlannerViewProps {
  items: ShoppingItem[];
  produits: CatalogProduct[];
  rayons: Rayon[];
  selectedStoreCode: string;
  currency: string;
  weekPlan: WeekMealPlan;
  weekPlanAuthors: WeekPlanAuthors;
  customRecipes: Recipe[];
  onAssignSlot: (day: DayKey, slot: MealSlot, recipe: Recipe) => Promise<void>;
  onClearSlot: (day: DayKey, slot: MealSlot) => Promise<void>;
  onApplyDayPlan: (
    day: DayKey,
    meals: Partial<Record<MealSlot, Recipe>>
  ) => Promise<void>;
  onSaveCustomRecipe: (recipe: Recipe) => Promise<void>;
  onDeleteCustomRecipe: (recipeId: string) => Promise<void>;
  onBatchAddIngredients: (
    entries: RecipeBatchAddEntry[],
    sourceLabel: string
  ) => Promise<void>;
  onGoToCourses: () => void;
}

type StudioSubTab = 'catalogue' | 'planificateur' | 'extraction';

const ALL_CUISINES: CuisineOrigin[] = [
  'tunisienne',
  'marocaine',
  'asiatique',
  'francaise',
  'turque',
];

const ALL_SLOTS: MealSlot[] = [
  'petit_dejeuner',
  'dejeuner',
  'diner',
  'dessert',
];

export function RecipesPlannerView({
  items,
  produits,
  rayons,
  selectedStoreCode,
  currency,
  weekPlan,
  weekPlanAuthors,
  customRecipes,
  onAssignSlot,
  onClearSlot,
  onApplyDayPlan,
  onSaveCustomRecipe,
  onDeleteCustomRecipe,
  onBatchAddIngredients,
  onGoToCourses,
}: RecipesPlannerViewProps) {
  const [subTab, setSubTab] = useState<StudioSubTab>('catalogue');

  const allRecipes = useMemo(
    () => [...customRecipes, ...CURATED_RECIPES],
    [customRecipes]
  );

  const customRecipeIds = useMemo(
    () => new Set(customRecipes.map((r) => r.id)),
    [customRecipes]
  );

  // Catalogue Filters
  const [slotFilter, setSlotFilter] = useState<MealSlot | 'ALL'>('ALL');
  const [cuisineFilter, setCuisineFilter] = useState<CuisineOrigin | 'ALL'>('ALL');
  const [expressOnly, setExpressOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRecipes.filter((r) => {
      if (slotFilter !== 'ALL' && r.mealSlot !== slotFilter) return false;
      if (cuisineFilter !== 'ALL' && r.cuisine !== cuisineFilter) return false;
      if (expressOnly && !r.isExpress && r.prepMinutes + r.cookMinutes > 20) {
        return false;
      }
      if (q) {
        const hay = `${r.title} ${r.subtitle} ${r.culinaryTip} ${r.ingredients
          .map((i) => `${i.name} ${i.nameDerja || ''}`)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRecipes, slotFilter, cuisineFilter, expressOnly, searchQuery]);

  // Recipe Detail & Dynamic AI Remix Modal
  const [detailRecipe, setDetailRecipe] = useState<Recipe | null>(null);
  const [remixLoading, setRemixLoading] = useState<string | null>(null);
  const [remixError, setRemixError] = useState<string | null>(null);

  // Assign Recipe to Day/Slot helper
  const [assignDay, setAssignDay] = useState<DayKey>('lundi');
  const [slotPickerTarget, setSlotPickerTarget] = useState<{
    day: DayKey;
    slot: MealSlot;
  } | null>(null);

  // Smart Add Modal State
  const [smartAddPayload, setSmartAddPayload] = useState<{
    recipes: Recipe[];
    label: string;
  } | null>(null);

  // Planner Tab State
  const [selectedDay, setSelectedDay] = useState<DayKey>('dimanche');
  const [aiDaysCount, setAiDaysCount] = useState<1 | 3>(1);
  const [aiCuisines, setAiCuisines] = useState<CuisineOrigin[]>([
    'tunisienne',
    'marocaine',
    'asiatique',
    'francaise',
    'turque',
  ]);
  const [aiStyle, setAiStyle] = useState<
    'equilibre' | 'express' | 'economique' | 'anti_gaspi'
  >('equilibre');
  const [aiServings, setAiServings] = useState<number>(4);
  const [aiPreferences, setAiPreferences] = useState('');
  const [aiMenuLoading, setAiMenuLoading] = useState(false);
  const [aiMenuError, setAiMenuError] = useState<string | null>(null);
  const [generatedMenu, setGeneratedMenu] = useState<GeneratedMenuResponse | null>(
    null
  );

  // Free Extraction Studio State
  const [extractInput, setExtractInput] = useState('');
  const [extractServings, setExtractServings] = useState<number>(4);
  const [extractCuisine, setExtractCuisine] = useState<CuisineOrigin>('tunisienne');
  const [extractSlot, setExtractSlot] = useState<MealSlot>('diner');
  const [extractLoading, setExtractLoading] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractedRecipe, setExtractedRecipe] = useState<Recipe | null>(null);

  const activePantryNames = useMemo(
    () =>
      items
        .filter((i) => !i.checked)
        .map((i) => i.name)
        .slice(0, 20),
    [items]
  );

  const selectedDayMeals = useMemo(() => {
    const dayData = weekPlan[selectedDay] || {};
    const dayAuthors = weekPlanAuthors[selectedDay] || {};
    return ALL_SLOTS.map((slot) => ({
      slot,
      recipe: dayData[slot] || null,
      authorId: dayAuthors[slot] as ProfileId | undefined,
    }));
  }, [weekPlan, weekPlanAuthors, selectedDay]);

  const selectedDayRecipes = useMemo(
    () =>
      selectedDayMeals
        .map((m) => m.recipe)
        .filter((r): r is Recipe => r !== null),
    [selectedDayMeals]
  );

  const allWeekRecipes = useMemo(() => {
    const list: Recipe[] = [];
    WEEK_DAYS.forEach((d) => {
      const dayData = weekPlan[d.key] || {};
      ALL_SLOTS.forEach((slot) => {
        const rec = dayData[slot];
        if (rec) list.push(rec);
      });
    });
    return list;
  }, [weekPlan]);

  const handleAssignToSlot = async (
    day: DayKey,
    slot: MealSlot,
    recipe: Recipe
  ) => {
    await onAssignSlot(day, slot, recipe);
  };

  const handleClearSlot = async (day: DayKey, slot: MealSlot) => {
    await onClearSlot(day, slot);
  };

  const handleApplyPresetMenu = async (
    meals: Record<MealSlot, Recipe>,
    targetDay: DayKey
  ) => {
    setSelectedDay(targetDay);
    await onApplyDayPlan(targetDay, meals);
  };

  const handleGenerateAiMenu = async (forceRefresh = false) => {
    setAiMenuError(null);
    setAiMenuLoading(true);
    try {
      const res = await generateAiMenu({
        daysCount: aiDaysCount,
        cuisines: aiCuisines,
        style: aiStyle,
        servings: aiServings,
        preferences: aiPreferences,
        pantryItems: aiStyle === 'anti_gaspi' ? activePantryNames : undefined,
        forceRefresh,
      });
      setGeneratedMenu(res);
    } catch (err) {
      setAiMenuError(
        err instanceof Error
          ? err.message
          : 'Impossible de générer le menu pour le moment.'
      );
    } finally {
      setAiMenuLoading(false);
    }
  };

  const handleApplyGeneratedDayToWeek = async (
    meals: Recipe[],
    targetDay: DayKey
  ) => {
    const mapped: Partial<Record<MealSlot, Recipe>> = {};
    for (const m of meals) {
      mapped[m.mealSlot] = m;
      await onSaveCustomRecipe(m);
    }
    await onApplyDayPlan(targetDay, mapped);
    setSelectedDay(targetDay);
  };

  const handleApplyAllGeneratedDays = async () => {
    if (!generatedMenu) return;
    const startIdx = WEEK_DAYS.findIndex((d) => d.key === selectedDay);
    for (let offset = 0; offset < generatedMenu.days.length; offset++) {
      const dayBlock = generatedMenu.days[offset];
      const targetDay =
        WEEK_DAYS[(Math.max(0, startIdx) + offset) % WEEK_DAYS.length].key;
      await handleApplyGeneratedDayToWeek(dayBlock.meals, targetDay);
    }
  };

  const handleExtractRecipe = async () => {
    setExtractError(null);
    setExtractLoading(true);
    try {
      const res = await extractRecipeFromText({
        input: extractInput,
        servings: extractServings,
        preferredCuisine: extractCuisine,
        preferredSlot: extractSlot,
      });
      setExtractedRecipe(res.recipe);
    } catch (err) {
      setExtractError(
        err instanceof Error
          ? err.message
          : "Impossible d'analyser cette recette."
      );
    } finally {
      setExtractLoading(false);
    }
  };

  const handleRemixDetailRecipe = async (
    mode: 'express' | 'economique' | 'equilibre' | 'pantry'
  ) => {
    if (!detailRecipe || remixLoading) return;
    setRemixError(null);
    setRemixLoading(mode);
    try {
      const res = await remixRecipeWithAi({
        recipe: detailRecipe,
        mode,
        servings: detailRecipe.servings,
        pantryItems: mode === 'pantry' ? activePantryNames : undefined,
      });
      setDetailRecipe(res.recipe);
      await onSaveCustomRecipe(res.recipe);
    } catch (err) {
      setRemixError(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour la recette.'
      );
    } finally {
      setRemixLoading(null);
    }
  };

  const toggleAiCuisine = (cuisine: CuisineOrigin) => {
    setAiCuisines((prev) => {
      if (prev.includes(cuisine)) {
        return prev.length > 1 ? prev.filter((c) => c !== cuisine) : prev;
      }
      return [...prev, cuisine];
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero Header & Module Navigation */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
              Cuisines du monde · Planning partagé multi-appareils · Free Tier
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white mt-1 [text-wrap:balance]">
              Recettes, Menus &amp; Liste de Courses Intelligente
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-300 mt-1.5 leading-relaxed">
              Explorez des recettes tunisiennes, marocaines, asiatiques, françaises et turques, planifiez vos journées en direct avec toute la famille et ajoutez uniquement les ingrédients manquants.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onGoToCourses}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 text-olive-600 dark:text-olive-400" />
              <span>Voir ma liste ({items.filter((i) => !i.checked).length})</span>
            </button>
          </div>
        </div>

        {/* Segmented Sub-views */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80">
            <button
              type="button"
              onClick={() => setSubTab('catalogue')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'catalogue'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Catalogue &amp; Express ({allRecipes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('planificateur')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'planificateur'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Planning Partagé &amp; Menus IA ({allWeekRecipes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('extraction')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'extraction'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              <Wand2 className="w-4 h-4" />
              <span>Extraction &amp; Studio IA</span>
            </button>
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            Synchro temps réel Firestore · Cache 30 min Free Tier
          </p>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SUB-VIEW 1: CATALOGUE & RECETTES EXPRESS                           */}
      {/* ================================================================= */}
      {subTab === 'catalogue' && (
        <div className="space-y-5">
          {/* Filters Toolbar */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3.5">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher une recette, un ingrédient ou une astuce (ex: couscous, thon, wok...)"
                  className="w-full min-h-[44px] pl-10 pr-9 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-olive-500/30"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-2.5 p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setExpressOnly((v) => !v)}
                className={`min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                  expressOnly
                    ? 'bg-safran-50 dark:bg-safran-950/40 border-safran-300 dark:border-safran-700 text-safran-800 dark:text-safran-300'
                    : 'bg-stone-50 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>Recettes Express (&le; 20 min)</span>
              </button>
            </div>

            {/* Meal Slot + Cuisine Filter Rails */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setSlotFilter('ALL')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    slotFilter === 'ALL'
                      ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  Tous moments
                </button>
                {ALL_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSlotFilter(slot)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      slotFilter === slot
                        ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    {MEAL_SLOT_META[slot].label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setCuisineFilter('ALL')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    cuisineFilter === 'ALL'
                      ? 'bg-olive-600 text-white'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  Toutes cuisines
                </button>
                {ALL_CUISINES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCuisineFilter(c)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      cuisineFilter === c
                        ? 'bg-olive-600 text-white'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    {CUISINE_META[c].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recipe Grid */}
          {filteredRecipes.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center space-y-3">
              <UtensilsCrossed className="w-8 h-8 text-stone-400 mx-auto" />
              <p className="text-sm font-semibold text-stone-900 dark:text-white">
                Aucune recette trouvée avec ces filtres.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSlotFilter('ALL');
                  setCuisineFilter('ALL');
                  setExpressOnly(false);
                  setSearchQuery('');
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredRecipes.map((recipe) => {
                const totalMins = recipe.prepMinutes + recipe.cookMinutes;
                return (
                  <article
                    key={recipe.id}
                    className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 flex flex-col justify-between gap-4 card-interactive"
                  >
                    <div className="space-y-2.5">
                      {/* Quiet unboxed metadata line */}
                      <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-medium text-olive-700 dark:text-olive-400 truncate">
                          {CUISINE_META[recipe.cuisine].label} ·{' '}
                          {MEAL_SLOT_META[recipe.mealSlot].shortLabel}
                          {recipe.isExpress ? ' · Express' : ''}
                          {recipe.isAiGenerated ? ' · IA' : ''}
                        </span>
                        <span className="tabular-nums shrink-0 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {totalMins} min
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white leading-snug">
                          {recipe.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1 line-clamp-2 leading-relaxed">
                          {recipe.subtitle}
                        </p>
                      </div>

                      {/* Practical Culinary Tip */}
                      <div className="pt-2 border-t border-stone-100 dark:border-stone-800 text-xs text-stone-600 dark:text-stone-300 flex items-start gap-2">
                        <Lightbulb className="w-3.5 h-3.5 text-safran-500 shrink-0 mt-0.5" />
                        <p className="line-clamp-2 leading-relaxed">
                          {recipe.culinaryTip}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                        <span>
                          {recipe.ingredients.length} ingrédients · {recipe.servings} pers.
                        </span>
                        {recipe.estimatedCostTnd ? (
                          <span className="font-semibold text-stone-800 dark:text-stone-200">
                            ~{recipe.estimatedCostTnd.toFixed(1)} {currency}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRemixError(null);
                            setDetailRecipe(recipe);
                          }}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                        >
                          Recette &amp; Astuce
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await handleAssignToSlot(
                              selectedDay,
                              recipe.mealSlot,
                              recipe
                            );
                            setSubTab('planificateur');
                          }}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                          title={`Planifier pour ${WEEK_DAYS.find((d) => d.key === selectedDay)?.label}`}
                        >
                          Planifier
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSmartAddPayload({
                              recipes: [recipe],
                              label: recipe.title,
                            })
                          }
                          className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Liste</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-VIEW 2: PLANIFICATEUR & GÉNÉRATEUR DE MENUS IA                 */}
      {/* ================================================================= */}
      {subTab === 'planificateur' && (
        <div className="space-y-6">
          {/* AI Creative Menu Generator Panel */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-olive-700 dark:text-olive-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Chef IA · 1 seule requête optimisée Free Tier</span>
                </p>
                <h2 className="font-display text-xl font-bold text-stone-900 dark:text-white mt-0.5">
                  Générateur de Menus Complets (Petit-déj, Déjeuner, Dîner, Dessert)
                </h2>
              </div>

              <button
                type="button"
                onClick={() => handleGenerateAiMenu(false)}
                disabled={aiMenuLoading}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-olive-600 hover:bg-olive-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-olive-600/20 transition-all whitespace-nowrap cursor-pointer"
              >
                {aiMenuLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {aiMenuLoading
                    ? 'Création du menu...'
                    : `Générer ${aiDaysCount === 3 ? '3 journées' : '1 journée complète'} IA`}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Duration & Servings */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Durée &amp; Convives
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiDaysCount(1)}
                    className={`flex-1 min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      aiDaysCount === 1
                        ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-stone-900 dark:border-white'
                        : 'bg-stone-50 dark:bg-canvas-dark text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    1 Jour (4 repas)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiDaysCount(3)}
                    className={`flex-1 min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      aiDaysCount === 3
                        ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-stone-900 dark:border-white'
                        : 'bg-stone-50 dark:bg-canvas-dark text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    3 Jours (12 repas)
                  </button>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-stone-600 dark:text-stone-400 inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Portions :
                  </span>
                  <div className="inline-flex items-center gap-1">
                    {[2, 4, 6, 8].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAiServings(n)}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                          aiServings === n
                            ? 'bg-olive-600 text-white'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Cuisines Multi-select */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Cuisines du monde à mixer
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_CUISINES.map((c) => {
                    const active = aiCuisines.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleAiCuisine(c)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-olive-50 dark:bg-olive-950/50 border-olive-400 dark:border-olive-700 text-olive-800 dark:text-olive-300'
                            : 'bg-stone-50 dark:bg-canvas-dark border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400'
                        }`}
                      >
                        {CUISINE_META[c].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Style & Preferences */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  Style &amp; Envies
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'equilibre', label: 'Équilibré Famille' },
                    { id: 'express', label: 'Express ≤ 20 min' },
                    { id: 'economique', label: 'Budget Malins' },
                    { id: 'anti_gaspi', label: 'Anti-gaspi (Liste)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setAiStyle(
                          opt.id as
                            | 'equilibre'
                            | 'express'
                            | 'economique'
                            | 'anti_gaspi'
                        )
                      }
                      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border text-left truncate cursor-pointer ${
                        aiStyle === opt.id
                          ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-stone-900 dark:border-white'
                          : 'bg-stone-50 dark:bg-canvas-dark text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={aiPreferences}
                  onChange={(e) => setAiPreferences(e.target.value)}
                  placeholder="Précision optionnelle (ex: sans piment, enfants, poisson...)"
                  className="w-full min-h-[38px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-xs text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-olive-500/30"
                />
              </div>
            </div>

            {aiMenuError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiMenuError}</span>
              </div>
            )}

            {/* Generated AI Menu Result */}
            {generatedMenu && (
              <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                      {generatedMenu.cached
                        ? 'Réponse depuis le cache (0 quota)'
                        : 'Nouveau menu IA'}
                    </p>
                    <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                      {generatedMenu.menuTheme}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
                      {generatedMenu.chefNote}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleApplyAllGeneratedDays}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 cursor-pointer"
                    >
                      Charger dans le planning partagé
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSmartAddPayload({
                          recipes: generatedMenu.days.flatMap((d) => d.meals),
                          label: generatedMenu.menuTheme,
                        })
                      }
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Ajouter tout le menu à la liste</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {generatedMenu.days.map((dayBlock, dIdx) => (
                    <div
                      key={`${dayBlock.dayTitle}_${dIdx}`}
                      className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-canvas-dark/60 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-stone-900 dark:text-white">
                          {dayBlock.dayTitle}
                        </h4>
                        <button
                          type="button"
                          onClick={() =>
                            setSmartAddPayload({
                              recipes: dayBlock.meals,
                              label: dayBlock.dayTitle,
                            })
                          }
                          className="text-xs font-semibold text-olive-700 dark:text-olive-400 hover:underline cursor-pointer"
                        >
                          + Courses de ce jour
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {dayBlock.meals.map((meal) => (
                          <div
                            key={meal.id}
                            className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 flex flex-col justify-between gap-2.5"
                          >
                            <div>
                              <p className="text-[11px] font-medium text-olive-700 dark:text-olive-400">
                                {MEAL_SLOT_META[meal.mealSlot].shortLabel} ·{' '}
                                {CUISINE_META[meal.cuisine].label}
                              </p>
                              <p className="text-sm font-bold text-stone-900 dark:text-white mt-0.5 leading-snug">
                                {meal.title}
                              </p>
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
                                {meal.culinaryTip}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                              <button
                                type="button"
                                onClick={() => setDetailRecipe(meal)}
                                className="font-semibold text-stone-700 dark:text-stone-300 hover:underline cursor-pointer"
                              >
                                Voir fiche
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSmartAddPayload({
                                    recipes: [meal],
                                    label: meal.title,
                                  })
                                }
                                className="font-semibold text-olive-700 dark:text-olive-400 hover:underline cursor-pointer"
                              >
                                + Liste
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Curated Instant Day Menus (Zero API Quota) */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-stone-900 dark:text-white">
              Menus Complets Clés en Main (instantanés)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PRESET_MENUS.map((preset) => (
                <div
                  key={preset.id}
                  className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <h4 className="font-display text-base font-bold text-stone-900 dark:text-white">
                      {preset.title}
                    </h4>
                    <p className="text-xs text-stone-600 dark:text-stone-300 mt-1">
                      {preset.subtitle}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyPresetMenu(preset.meals, selectedDay)
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                    >
                      Appliquer à{' '}
                      {WEEK_DAYS.find((d) => d.key === selectedDay)?.label}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSmartAddPayload({
                          recipes: Object.values(preset.meals),
                          label: preset.title,
                        })
                      }
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Courses du menu</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Shared Weekly Planner */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  Planning Familial Partagé de la Semaine
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Synchronisé en direct sur tous les appareils du foyer · générez votre liste dédupliquée en 1 clic.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {allWeekRecipes.length === 0 && PRESET_MENUS[0] && (
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyPresetMenu(PRESET_MENUS[0].meals, 'dimanche')
                    }
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-safran-300 dark:border-safran-800 bg-safran-50 dark:bg-safran-950/30 text-safran-800 dark:text-safran-300 text-xs font-semibold hover:bg-safran-100 dark:hover:bg-safran-950/50 transition-colors cursor-pointer"
                  >
                    Charger un menu tunisien découverte
                  </button>
                )}
                <button
                  type="button"
                  disabled={selectedDayRecipes.length === 0}
                  onClick={() =>
                    setSmartAddPayload({
                      recipes: selectedDayRecipes,
                      label: `Menu ${WEEK_DAYS.find((d) => d.key === selectedDay)?.label}`,
                    })
                  }
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-olive-200 dark:border-olive-800 bg-olive-50 dark:bg-olive-950/40 text-olive-700 dark:text-olive-300 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Courses du jour ({selectedDayRecipes.length})
                </button>
                <button
                  type="button"
                  disabled={allWeekRecipes.length === 0}
                  onClick={() =>
                    setSmartAddPayload({
                      recipes: allWeekRecipes,
                      label: `Menu Semaine (${allWeekRecipes.length} repas)`,
                    })
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Courses semaine ({allWeekRecipes.length} repas)</span>
                </button>
              </div>
            </div>

            {/* Day Selector Tabs */}
            <div className="grid grid-cols-7 gap-1.5">
              {WEEK_DAYS.map((day) => {
                const count = Object.values(weekPlan[day.key] || {}).filter(
                  Boolean
                ).length;
                const active = selectedDay === day.key;
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedDay(day.key)}
                    className={`min-h-[48px] px-1 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-stone-900 dark:border-white'
                        : 'bg-stone-50 dark:bg-canvas-dark text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span className="block text-xs font-bold sm:hidden">
                      {day.short}
                    </span>
                    <span className="hidden sm:block text-xs font-bold">
                      {day.label}
                    </span>
                    <span
                      className={`block text-[11px] tabular-nums mt-0.5 ${
                        active
                          ? 'text-safran-300 dark:text-olive-700'
                          : 'text-stone-400 dark:text-stone-500'
                      }`}
                    >
                      {count}/4
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 4 Meal Slots for Selected Day */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {selectedDayMeals.map(({ slot, recipe, authorId }) => (
                <div
                  key={slot}
                  className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-canvas-dark/60 p-4 flex flex-col justify-between gap-3 min-h-[185px]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                        {MEAL_SLOT_META[slot].label}
                      </span>
                      {recipe && (
                        <button
                          type="button"
                          onClick={() => handleClearSlot(selectedDay, slot)}
                          aria-label={`Retirer ${recipe.title}`}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {recipe ? (
                      <div className="mt-2 space-y-1.5">
                        <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                          {CUISINE_META[recipe.cuisine].label} ·{' '}
                          {recipe.prepMinutes + recipe.cookMinutes} min
                        </p>
                        <p className="text-sm font-bold text-stone-900 dark:text-white leading-snug">
                          {recipe.title}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                          {recipe.ingredients.length} ingrédients ·{' '}
                          {recipe.servings} pers.
                        </p>
                        {authorId && (
                          <p className="text-[11px] text-stone-400 dark:text-stone-500">
                            Modifié par {getProfileById(authorId).name}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-stone-400 dark:text-stone-500">
                        {MEAL_SLOT_META[slot].hint} — aucun plat prévu.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSlotPickerTarget({ day: selectedDay, slot })
                      }
                      className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                    >
                      {recipe ? 'Changer' : 'Choisir'}
                    </button>
                    {recipe && (
                      <button
                        type="button"
                        onClick={() =>
                          setSmartAddPayload({
                            recipes: [recipe],
                            label: recipe.title,
                          })
                        }
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-olive-600 hover:bg-olive-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        + Liste
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-VIEW 3: EXTRACTION & STUDIO RECETTE LIBRE IA                   */}
      {/* ================================================================= */}
      {subTab === 'extraction' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
            <div>
              <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                Extraction automatique des ingrédients · Free Tier
              </p>
              <h2 className="font-display text-xl font-bold text-stone-900 dark:text-white mt-0.5">
                Transformez n’importe quelle idée ou texte en liste de courses
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1">
                Collez une recette, indiquez un plat du monde ou listez ce qu’il reste dans votre réfrigérateur : l’IA extrait chaque ingrédient avec son rayon et son prix estimé.
              </p>
            </div>

            <textarea
              rows={5}
              value={extractInput}
              onChange={(e) => setExtractInput(e.target.value)}
              placeholder="Ex : « J'ai du thon, des œufs et des courgettes : propose un dîner tunisien express » ou collez les ingrédients d'un couscous marocain pour 6..."
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark p-3.5 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-olive-500/30"
            />

            {/* Quick Example Prompts */}
            <div className="flex flex-wrap gap-1.5">
              {[
                'Un dîner turc express avec pide maison et salade fraîche',
                'J’ai du poulet, des carottes et du riz : idée wok asiatique 20 min',
                'Petit-déjeuner marocain festif du dimanche avec baghrir',
                'Tiramisu ou mousse légère maison sans cuisson pour 6 personnes',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setExtractInput(sample)}
                  className="text-left text-xs px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1">
                  Portions
                </label>
                <select
                  value={extractServings}
                  onChange={(e) => setExtractServings(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
                >
                  {[2, 4, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} personnes
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1">
                  Cuisine souhaitée
                </label>
                <select
                  value={extractCuisine}
                  onChange={(e) =>
                    setExtractCuisine(e.target.value as CuisineOrigin)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
                >
                  {ALL_CUISINES.map((c) => (
                    <option key={c} value={c}>
                      {CUISINE_META[c].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400 mb-1">
                  Moment
                </label>
                <select
                  value={extractSlot}
                  onChange={(e) => setExtractSlot(e.target.value as MealSlot)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-sm text-stone-900 dark:text-white"
                >
                  {ALL_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {MEAL_SLOT_META[s].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {extractError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{extractError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleExtractRecipe}
              disabled={extractLoading || extractInput.trim().length < 3}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-olive-600 hover:bg-olive-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-olive-600/20 transition-all cursor-pointer"
            >
              {extractLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              <span>
                {extractLoading
                  ? 'Analyse & extraction des ingrédients...'
                  : 'Analyser & Extraire les ingrédients (IA)'}
              </span>
            </button>
          </div>

          {/* Extracted Output Preview */}
          <div className="lg:col-span-6 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6">
            {extractedRecipe ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                      {CUISINE_META[extractedRecipe.cuisine].label} ·{' '}
                      {MEAL_SLOT_META[extractedRecipe.mealSlot].label} ·{' '}
                      {extractedRecipe.prepMinutes + extractedRecipe.cookMinutes}{' '}
                      min
                    </p>
                    <h3 className="font-display text-xl font-bold text-stone-900 dark:text-white mt-0.5">
                      {extractedRecipe.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1">
                      {extractedRecipe.subtitle}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-safran-50/70 dark:bg-safran-950/30 border border-safran-200 dark:border-safran-900/60 p-3.5 text-xs sm:text-sm text-safran-900 dark:text-safran-200 flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 text-safran-600 dark:text-safran-400 shrink-0 mt-0.5" />
                  <p>{extractedRecipe.culinaryTip}</p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Ingrédients extraits ({extractedRecipe.ingredients.length})
                  </h4>
                  <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                    {extractedRecipe.ingredients.map((ing, idx) => (
                      <li
                        key={`${ing.name}_${idx}`}
                        className="py-2 flex items-center justify-between gap-2 text-xs sm:text-sm"
                      >
                        <span className="text-stone-900 dark:text-white font-medium">
                          {ing.name}
                          {(getArabicDisplay(ing.nameDerja) || ing.nameDerja) && (
                            <span
                              dir={getArabicDisplay(ing.nameDerja) ? 'rtl' : undefined}
                              className="mx-1.5 text-xs text-olive-700 dark:text-olive-400"
                            >
                              {getArabicDisplay(ing.nameDerja) || ing.nameDerja}
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums text-stone-600 dark:text-stone-400 shrink-0">
                          {ing.qty} {ing.unit}
                          {ing.estimatedPrice
                            ? ` · ~${ing.estimatedPrice.toFixed(2)} ${currency}`
                            : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300">
                    Préparation rapide
                  </h4>
                  <ol className="space-y-1.5 text-xs text-stone-600 dark:text-stone-300 list-decimal pl-4">
                    {extractedRecipe.steps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveCustomRecipe(extractedRecipe);
                      await handleAssignToSlot(
                        selectedDay,
                        extractedRecipe.mealSlot,
                        extractedRecipe
                      );
                      setSubTab('planificateur');
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    Enregistrer &amp; Planifier
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSmartAddPayload({
                        recipes: [extractedRecipe],
                        label: extractedRecipe.title,
                      })
                    }
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>Ajouter les ingrédients manquants à la liste</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center space-y-3">
                <Globe className="w-9 h-9 text-olive-600/70 mx-auto" />
                <h3 className="font-display text-base font-bold text-stone-900 dark:text-white">
                  Votre fiche recette &amp; liste apparaîtra ici
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
                  L’IA classe automatiquement chaque ingrédient dans le bon rayon (Volaille, Épicerie, Fruits &amp; Légumes...) et vérifie s’il est déjà sur votre liste.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* RECIPE DETAIL + DYNAMIC AI REMIX MODAL                            */}
      {/* ================================================================= */}
      {detailRecipe && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-2xl max-h-[92dvh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                  {CUISINE_META[detailRecipe.cuisine].label} ·{' '}
                  {MEAL_SLOT_META[detailRecipe.mealSlot].label} ·{' '}
                  {detailRecipe.prepMinutes + detailRecipe.cookMinutes} min ·{' '}
                  {detailRecipe.servings} pers.
                </p>
                <h2 className="font-display text-lg sm:text-xl font-bold text-stone-900 dark:text-white mt-0.5">
                  {detailRecipe.title}
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {customRecipeIds.has(detailRecipe.id) && (
                  <button
                    type="button"
                    onClick={async () => {
                      const targetId = detailRecipe.id;
                      setDetailRecipe(null);
                      await onDeleteCustomRecipe(targetId);
                    }}
                    aria-label="Supprimer cette recette sauvegardée"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailRecipe(null)}
                  aria-label="Fermer"
                  className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              <p className="text-sm text-stone-600 dark:text-stone-300">
                {detailRecipe.subtitle}
              </p>

              {/* Dynamic AI Updates */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-olive-600 dark:text-olive-400" />
                  <span>Adapter dynamiquement cette recette avec l’IA :</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { mode: 'express' as const, label: 'Version Express 15 min' },
                    { mode: 'economique' as const, label: 'Version Économique' },
                    { mode: 'pantry' as const, label: 'Avec ma liste actuelle' },
                    { mode: 'equilibre' as const, label: 'Plus légère / légumes' },
                  ].map((btn) => (
                    <button
                      key={btn.mode}
                      type="button"
                      disabled={Boolean(remixLoading)}
                      onClick={() => handleRemixDetailRecipe(btn.mode)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-olive-50 dark:hover:bg-olive-950/40 hover:border-olive-300 dark:hover:border-olive-700 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      {remixLoading === btn.mode && (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      )}
                      <span>{btn.label}</span>
                    </button>
                  ))}
                </div>
                {remixError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {remixError}
                  </p>
                )}
              </div>

              {/* Culinary Tip */}
              <div className="rounded-xl bg-safran-50/70 dark:bg-safran-950/30 border border-safran-200 dark:border-safran-900/60 p-3.5 text-xs sm:text-sm text-safran-900 dark:text-safran-200 flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-safran-600 dark:text-safran-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Astuce du chef : </span>
                  <span>{detailRecipe.culinaryTip}</span>
                </div>
              </div>

              {/* Ingredients */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Ingrédients ({detailRecipe.ingredients.length})
                </h3>
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {detailRecipe.ingredients.map((ing, idx) => (
                    <li
                      key={`${ing.name}_${idx}`}
                      className="py-2 flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="text-stone-900 dark:text-white font-medium">
                        {ing.name}
                        {(getArabicDisplay(ing.nameDerja) || ing.nameDerja) && (
                          <span
                            dir={getArabicDisplay(ing.nameDerja) ? 'rtl' : undefined}
                            className="mx-2 text-xs text-olive-700 dark:text-olive-400"
                          >
                            {getArabicDisplay(ing.nameDerja) || ing.nameDerja}
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums text-xs text-stone-600 dark:text-stone-400 shrink-0">
                        {ing.qty} {ing.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Steps */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Étapes de préparation
                </h3>
                <ol className="space-y-2 text-sm text-stone-700 dark:text-stone-300 list-decimal pl-5 leading-relaxed">
                  {detailRecipe.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 pb-safe">
              <div className="flex items-center gap-2">
                <select
                  value={assignDay}
                  onChange={(e) => setAssignDay(e.target.value as DayKey)}
                  className="min-h-[42px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-canvas-dark text-xs font-semibold text-stone-800 dark:text-stone-200"
                >
                  {WEEK_DAYS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    await handleAssignToSlot(
                      assignDay,
                      detailRecipe.mealSlot,
                      detailRecipe
                    );
                    setSelectedDay(assignDay);
                    setDetailRecipe(null);
                    setSubTab('planificateur');
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                >
                  Planifier ce jour
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const target = detailRecipe;
                  setDetailRecipe(null);
                  setSmartAddPayload({
                    recipes: [target],
                    label: target.title,
                  });
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-olive-600 hover:bg-olive-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Ajouter les ingrédients à la liste</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SLOT RECIPE PICKER MODAL                                          */}
      {/* ================================================================= */}
      {slotPickerTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[85dvh] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-olive-700 dark:text-olive-400">
                  {WEEK_DAYS.find((d) => d.key === slotPickerTarget.day)?.label}
                </p>
                <h3 className="font-display text-lg font-bold text-stone-900 dark:text-white">
                  Choisir : {MEAL_SLOT_META[slotPickerTarget.slot].label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSlotPickerTarget(null)}
                aria-label="Fermer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {allRecipes
                .slice()
                .sort((a, b) =>
                  a.mealSlot === slotPickerTarget.slot
                    ? -1
                    : b.mealSlot === slotPickerTarget.slot
                      ? 1
                      : 0
                )
                .map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={async () => {
                      const target = slotPickerTarget;
                      setSlotPickerTarget(null);
                      await handleAssignToSlot(target.day, target.slot, r);
                    }}
                    className="w-full text-left rounded-xl border border-stone-200 dark:border-stone-800 p-3 hover:border-olive-400 dark:hover:border-olive-700 hover:bg-olive-50/40 dark:hover:bg-olive-950/20 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-olive-700 dark:text-olive-400">
                        {CUISINE_META[r.cuisine].label} ·{' '}
                        {MEAL_SLOT_META[r.mealSlot].shortLabel}
                      </span>
                      <span className="text-xs text-stone-500 tabular-nums">
                        {r.prepMinutes + r.cookMinutes} min
                      </span>
                    </div>
                    <p className="text-sm font-bold text-stone-900 dark:text-white mt-0.5">
                      {r.title}
                    </p>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SMART RECIPE / MENU ADD TO SHOPPING LIST MODAL                    */}
      {/* ================================================================= */}
      <SmartRecipeAddModal
        open={Boolean(smartAddPayload)}
        onClose={() => setSmartAddPayload(null)}
        recipes={smartAddPayload?.recipes || []}
        sourceLabel={smartAddPayload?.label || ''}
        produits={produits}
        rayons={rayons}
        existingItems={items}
        selectedStoreCode={selectedStoreCode}
        currency={currency}
        onConfirm={onBatchAddIngredients}
      />
    </div>
  );
}
