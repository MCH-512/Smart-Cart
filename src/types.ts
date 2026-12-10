export type ProfileId = 'papa_mahmoud' | 'maman_darine' | 'douaa' | 'malek';

export interface FamilyProfile {
  id: ProfileId;
  name: string;
  roleLabel: string;
  avatar: string;
  accentColor: string;
  accentBg: string;
  accentRing: string;
  accentText: string;
}

export interface Rayon {
  code: string;
  nameFr: string;
  nameDerja: string;
  emoji: string;
  order: number;
  color: string;
  keywords: string;
  descriptionFr: string;
  isCustom?: boolean;
}

export interface CatalogProduct {
  id: string;
  nameFr: string;
  nameDerja: string;
  rayonCode: string;
  unit: string;
  avgPrice: number;
  keywords: string;
  popular?: boolean;
  isCustom?: boolean;
  promoPrice?: number;
  promoLabel?: string;
  storeCode?: string;
}

export interface Magasin {
  code: string;
  name: string;
  type: string;
  city: string;
  address: string;
  rayonsOrder: string[];
  active: boolean;
}

export interface StorePrice {
  id: number;
  produitName: string;
  storeCode: string;
  price: number;
  promoPrice: number;
  promoLabel: string;
  unit: string;
  catalogName: string;
  catalogDate: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  nameDerja?: string;
  qty: number;
  unit: string;
  price: number;
  rayonCode: string;
  storeCode: string;
  checked: boolean;
  note?: string;
  addedByProfile: ProfileId;
  authorUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationType =
  | 'item_added'
  | 'item_checked'
  | 'item_removed'
  | 'rayon_added'
  | 'checkout'
  | 'budget_alert';

export interface FamilyNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  actorProfile: ProfileId;
  readByProfiles: ProfileId[];
  authorUid: string;
  createdAtMs: number;
}

export interface PurchaseItemSummary {
  name: string;
  qty: number;
  unit: string;
  price: number;
  rayonCode: string;
}

export interface PurchaseRecord {
  id: string;
  profileId: ProfileId;
  storeCode: string;
  totalAmount: number;
  itemCount: number;
  monthKey: string;
  categoryTotals: Record<string, number>;
  itemsSummary: PurchaseItemSummary[];
  authorUid: string;
  purchasedAtMs: number;
}

export interface HouseholdSettings {
  ownerUid: string;
  name: string;
  currency: 'TND' | 'EUR' | 'USD';
  monthlyBudget: number;
  defaultStore: string;
}

export interface AppsScriptConfig {
  scriptId: string;
  sheetUrl: string;
  apiToken: string;
  webAppUrl: string;
  autoSync: boolean;
  lastSyncAt?: string;
}

export type ActiveTab =
  | 'courses'
  | 'recettes'
  | 'rayons'
  | 'comparateur'
  | 'panier'
  | 'budget'
  | 'sync';

export type MealSlot = 'petit_dejeuner' | 'dejeuner' | 'diner' | 'dessert';

export type CuisineOrigin =
  | 'tunisienne'
  | 'marocaine'
  | 'asiatique'
  | 'francaise'
  | 'turque';

export type DayKey =
  | 'lundi'
  | 'mardi'
  | 'mercredi'
  | 'jeudi'
  | 'vendredi'
  | 'samedi'
  | 'dimanche';

export interface RecipeIngredient {
  name: string;
  nameDerja?: string;
  qty: number;
  unit: string;
  rayonCode: string;
  estimatedPrice?: number;
  essential?: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  mealSlot: MealSlot;
  cuisine: CuisineOrigin;
  prepMinutes: number;
  cookMinutes: number;
  isExpress: boolean;
  servings: number;
  difficulty: 'Facile' | 'Moyen';
  ingredients: RecipeIngredient[];
  steps: string[];
  culinaryTip: string;
  isAiGenerated?: boolean;
  estimatedCostTnd?: number;
}

export type WeekMealPlan = Record<DayKey, Partial<Record<MealSlot, Recipe>>>;

export interface ComparedStorePriceEntry {
  unitPrice: number | null;
  source: 'web' | 'promo' | 'estimate';
  promoLabel?: string;
  note?: string;
}

export interface ComparedItemRow {
  itemName: string;
  qty: number;
  unit: string;
  currentListPrice: number;
  bestStoreCode: string;
  bestStoreName: string;
  bestUnitPrice: number;
  pricesByStore: Record<string, ComparedStorePriceEntry>;
}

export interface ComparedStoreSummary {
  storeCode: string;
  storeName: string;
  estimatedBasketTotal: number;
  verifiedCount: number;
  coveragePercent: number;
  highlight: string;
}

export interface PriceComparisonResult {
  generatedAt: string;
  currency: string;
  cached?: boolean;
  stores: ComparedStoreSummary[];
  items: ComparedItemRow[];
  recommendation: {
    strategy: 'single_store' | 'split_stores';
    bestSingleStoreCode: string;
    bestSingleStoreName: string;
    bestSingleTotal: number;
    savingsVsCurrent: number;
    savingsVsExpensive: number;
    headline: string;
    reasoning: string;
    splitPlan: Array<{
      storeCode: string;
      storeName: string;
      items: string[];
      subtotal: number;
      reason: string;
    }>;
    smartTips: Array<{
      title: string;
      detail: string;
      estimatedSaving?: number;
    }>;
  };
  sources: Array<{ title: string; uri: string }>;
}

