import { CURATED_RECIPES, createEmptyWeekPlan } from '../data/recipesLibrary';
import type {
  CatalogProduct,
  CuisineOrigin,
  DayKey,
  MealSlot,
  Recipe,
  ShoppingItem,
  WeekMealPlan,
} from '../types';

export interface GeneratedMenuDay {
  dayTitle: string;
  meals: Recipe[];
}

export interface GeneratedMenuResponse {
  generatedAt: string;
  menuTheme: string;
  chefNote: string;
  days: GeneratedMenuDay[];
  cached?: boolean;
}

export interface SmartAggregatedIngredient {
  key: string;
  name: string;
  nameDerja?: string;
  qty: number;
  unit: string;
  rayonCode: string;
  estimatedPrice: number;
  fromRecipes: string[];
  existingItem?: ShoppingItem;
  selected: boolean;
  action: 'create' | 'increment';
}

function normalizeText(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateAiMenu(params: {
  daysCount: 1 | 3;
  cuisines: CuisineOrigin[];
  style: 'equilibre' | 'express' | 'economique' | 'anti_gaspi';
  servings: number;
  preferences?: string;
  pantryItems?: string[];
  forceRefresh?: boolean;
}): Promise<GeneratedMenuResponse> {
  const res = await fetch('/api/recipes/generate-menu', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Erreur serveur (${res.status})`);
  }
  return data as GeneratedMenuResponse;
}

export async function extractRecipeFromText(params: {
  input: string;
  servings: number;
  preferredCuisine?: CuisineOrigin;
  preferredSlot?: MealSlot;
}): Promise<{ recipe: Recipe; cached?: boolean }> {
  const res = await fetch('/api/recipes/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Erreur serveur (${res.status})`);
  }
  return data as { recipe: Recipe; cached?: boolean };
}

export async function remixRecipeWithAi(params: {
  recipe: Recipe;
  mode: 'express' | 'economique' | 'equilibre' | 'pantry';
  servings: number;
  pantryItems?: string[];
}): Promise<{ recipe: Recipe; cached?: boolean }> {
  const res = await fetch('/api/recipes/remix', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Erreur serveur (${res.status})`);
  }
  return data as { recipe: Recipe; cached?: boolean };
}

function findCatalogMatch(
  name: string,
  produits: CatalogProduct[]
): CatalogProduct | undefined {
  const norm = normalizeText(name);
  if (!norm) return undefined;

  const exact = produits.find((p) => normalizeText(p.nameFr) === norm);
  if (exact) return exact;

  return produits.find((p) => {
    const pNorm = normalizeText(p.nameFr);
    const dNorm = normalizeText(p.nameDerja || '');
    return (
      pNorm.includes(norm) ||
      norm.includes(pNorm) ||
      (dNorm && (dNorm === norm || norm.includes(dNorm)))
    );
  });
}

function findExistingShoppingItem(
  ingredientName: string,
  items: ShoppingItem[]
): ShoppingItem | undefined {
  const norm = normalizeText(ingredientName);
  if (!norm) return undefined;

  // Prefer unchecked items first, then checked ones
  const active = items.filter((it) => !it.checked);
  const pool = [...active, ...items.filter((it) => it.checked)];

  const exact = pool.find((it) => normalizeText(it.name) === norm);
  if (exact) return exact;

  return pool.find((it) => {
    const itNorm = normalizeText(it.name);
    const firstWord = norm.split(' ')[0];
    if (itNorm.includes(norm) || norm.includes(itNorm)) return true;
    return firstWord.length >= 4 && itNorm.split(' ')[0] === firstWord;
  });
}

export function prepareSmartIngredientsForList(
  recipes: Recipe[],
  servingsOverride: number | null,
  produits: CatalogProduct[],
  existingItems: ShoppingItem[]
): SmartAggregatedIngredient[] {
  const merged = new Map<string, SmartAggregatedIngredient>();

  for (const recipe of recipes) {
    const targetServings = servingsOverride || recipe.servings || 4;
    const ratio = recipe.servings > 0 ? targetServings / recipe.servings : 1;

    for (const ing of recipe.ingredients) {
      const scaledQty = Math.max(0.1, Math.round(ing.qty * ratio * 10) / 10);
      const normName = normalizeText(ing.name);
      const normUnit = normalizeText(ing.unit || 'pièce');
      const mergeKey = `${normName}__${normUnit}`;

      const catalogMatch = findCatalogMatch(ing.name, produits);
      const existingMatch = findExistingShoppingItem(ing.name, existingItems);

      const unitPrice =
        ing.estimatedPrice && ing.estimatedPrice > 0
          ? ing.estimatedPrice
          : catalogMatch
          ? catalogMatch.promoPrice && catalogMatch.promoPrice > 0
            ? catalogMatch.promoPrice
            : catalogMatch.avgPrice
          : 0;

      const prev = merged.get(mergeKey);
      if (prev) {
        prev.qty = Math.round((prev.qty + scaledQty) * 10) / 10;
        if (!prev.fromRecipes.includes(recipe.title)) {
          prev.fromRecipes.push(recipe.title);
        }
      } else {
        const isAlreadyOnList = Boolean(existingMatch && !existingMatch.checked);
        merged.set(mergeKey, {
          key: mergeKey,
          name: ing.name,
          nameDerja: ing.nameDerja || catalogMatch?.nameDerja || undefined,
          qty: scaledQty,
          unit: ing.unit || catalogMatch?.unit || 'pièce',
          rayonCode: ing.rayonCode || catalogMatch?.rayonCode || 'EPICERIE',
          estimatedPrice: unitPrice,
          fromRecipes: [recipe.title],
          existingItem: existingMatch,
          // Smart default: auto-select missing items, leave already-present unchecked items unselected (user can switch to +increment!)
          selected: !isAlreadyOnList,
          action: isAlreadyOnList ? 'increment' : 'create',
        });
      }
    }
  }

  return Array.from(merged.values());
}

const PLAN_STORAGE_PREFIX = 'smartcart_week_plan_v1_';
const CUSTOM_RECIPES_PREFIX = 'smartcart_custom_recipes_v1_';

export function loadWeekPlan(householdId: string): WeekMealPlan {
  try {
    const raw = localStorage.getItem(`${PLAN_STORAGE_PREFIX}${householdId}`);
    if (!raw) {
      // Seed Sunday & Tuesday with starter inspirations so the planner feels alive on first visit
      const starter = createEmptyWeekPlan();
      const byId = (id: string) => CURATED_RECIPES.find((r) => r.id === id);
      starter.dimanche = {
        petit_dejeuner: byId('cur_tn_chakchouka_matin'),
        dejeuner: byId('cur_tn_couscous'),
        diner: byId('cur_tn_brik'),
        dessert: byId('cur_tn_assida_pistache'),
      };
      return starter;
    }
    const parsed = JSON.parse(raw) as Partial<WeekMealPlan>;
    const base = createEmptyWeekPlan();
    (Object.keys(base) as DayKey[]).forEach((day) => {
      if (parsed[day] && typeof parsed[day] === 'object') {
        base[day] = parsed[day]!;
      }
    });
    return base;
  } catch {
    return createEmptyWeekPlan();
  }
}

export function saveWeekPlan(householdId: string, plan: WeekMealPlan): void {
  try {
    localStorage.setItem(`${PLAN_STORAGE_PREFIX}${householdId}`, JSON.stringify(plan));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomRecipes(householdId: string): Recipe[] {
  try {
    const raw = localStorage.getItem(`${CUSTOM_RECIPES_PREFIX}${householdId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]).slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveCustomRecipes(householdId: string, recipes: Recipe[]): void {
  try {
    localStorage.setItem(
      `${CUSTOM_RECIPES_PREFIX}${householdId}`,
      JSON.stringify(recipes.slice(0, 30))
    );
  } catch {
    // Ignore storage quota errors
  }
}
