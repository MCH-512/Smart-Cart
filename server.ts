import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const TUNISIAN_STORES = [
  { code: 'CARREFOUR_MARKET', name: 'Carrefour Market' },
  { code: 'MONOPRIX', name: 'Monoprix' },
  { code: 'MG', name: 'Magasin Général (MG)' },
  { code: 'AZIZA', name: 'Aziza' },
  { code: 'GEANT', name: 'Géant Tunisie' },
] as const;

interface CompareItemInput {
  name: string;
  qty: number;
  unit: string;
  currentPrice: number;
  rayonCode?: string;
}

interface KnownPromoInput {
  produitName: string;
  storeCode: string;
  price: number;
  promoPrice: number;
  promoLabel: string;
  unit: string;
}

interface CompareRequestBody {
  mode?: 'basket' | 'product';
  query?: string;
  items?: CompareItemInput[];
  currency?: string;
  knownPromos?: KnownPromoInput[];
  forceRefresh?: boolean;
}

interface StorePriceEntry {
  unitPrice: number | null;
  source: 'web' | 'promo' | 'estimate';
  promoLabel?: string;
  note?: string;
}

interface ComparedItemRow {
  itemName: string;
  qty: number;
  unit: string;
  currentListPrice: number;
  bestStoreCode: string;
  bestStoreName: string;
  bestUnitPrice: number;
  pricesByStore: Record<string, StorePriceEntry>;
}

interface StoreSummary {
  storeCode: string;
  storeName: string;
  estimatedBasketTotal: number;
  verifiedCount: number;
  coveragePercent: number;
  highlight: string;
}

interface SplitPlanStop {
  storeCode: string;
  storeName: string;
  items: string[];
  subtotal: number;
  reason: string;
}

interface SmartTip {
  title: string;
  detail: string;
  estimatedSaving?: number;
}

interface CompareResponsePayload {
  generatedAt: string;
  currency: string;
  cached?: boolean;
  stores: StoreSummary[];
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
    splitPlan: SplitPlanStop[];
    smartTips: SmartTip[];
  };
  sources: Array<{ title: string; uri: string }>;
}

interface CacheEntry {
  expiresAt: number;
  payload: CompareResponsePayload;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const compareCache = new Map<string, CacheEntry>();

function getCacheKey(
  mode: string,
  query: string,
  items: CompareItemInput[],
  currency: string
): string {
  const normalizedItems = items
    .map((it) => `${it.name.trim().toLowerCase()}|${it.qty}|${it.unit}`)
    .sort()
    .join(';');
  return `${mode}::${query.trim().toLowerCase()}::${currency}::${normalizedItems}`;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Clé API Gemini manquante. Configurez GEMINI_API_KEY dans Settings > Secrets.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Réponse structurée invalide reçue du comparateur.');
  }
  const slice = candidate.slice(firstBrace, lastBrace + 1);
  return JSON.parse(slice) as Record<string, unknown>;
}

function sanitizeSource(val: unknown): 'web' | 'promo' | 'estimate' {
  if (val === 'web' || val === 'promo' || val === 'estimate') return val;
  return 'estimate';
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeResponse(
  raw: Record<string, unknown>,
  inputItems: CompareItemInput[],
  currency: string,
  sources: Array<{ title: string; uri: string }>
): CompareResponsePayload {
  const rawItems = Array.isArray(raw.items)
    ? (raw.items as Record<string, unknown>[])
    : [];

  const normalizedItems: ComparedItemRow[] = inputItems.map((srcItem, idx) => {
    const matched =
      rawItems.find(
        (ri) =>
          typeof ri.itemName === 'string' &&
          ri.itemName.trim().toLowerCase() === srcItem.name.trim().toLowerCase()
      ) || rawItems[idx];

    const rawPrices =
      matched && typeof matched.pricesByStore === 'object' && matched.pricesByStore !== null
        ? (matched.pricesByStore as Record<string, Record<string, unknown>>)
        : {};

    const pricesByStore: Record<string, StorePriceEntry> = {};
    let bestStoreCode = 'CARREFOUR_MARKET';
    let bestStoreName = 'Carrefour Market';
    let bestUnitPrice = Number.POSITIVE_INFINITY;

    for (const store of TUNISIAN_STORES) {
      const entry = rawPrices[store.code];
      const rawVal =
        entry && typeof entry.unitPrice === 'number' && Number.isFinite(entry.unitPrice)
          ? Math.max(0, roundMoney(entry.unitPrice))
          : null;

      pricesByStore[store.code] = {
        unitPrice: rawVal,
        source: entry ? sanitizeSource(entry.source) : 'estimate',
        promoLabel:
          entry && typeof entry.promoLabel === 'string'
            ? entry.promoLabel.slice(0, 40)
            : '',
        note:
          entry && typeof entry.note === 'string' ? entry.note.slice(0, 120) : '',
      };

      if (rawVal !== null && rawVal > 0 && rawVal < bestUnitPrice) {
        bestUnitPrice = rawVal;
        bestStoreCode = store.code;
        bestStoreName = store.name;
      }
    }

    if (!Number.isFinite(bestUnitPrice)) {
      bestUnitPrice = srcItem.currentPrice > 0 ? roundMoney(srcItem.currentPrice) : 0;
    }

    return {
      itemName: srcItem.name,
      qty: srcItem.qty,
      unit: srcItem.unit,
      currentListPrice: roundMoney(srcItem.currentPrice),
      bestStoreCode,
      bestStoreName,
      bestUnitPrice: roundMoney(bestUnitPrice),
      pricesByStore,
    };
  });

  // Compute exact arithmetic totals per store across the entire basket
  const rawStores = Array.isArray(raw.stores)
    ? (raw.stores as Record<string, unknown>[])
    : [];

  const stores: StoreSummary[] = TUNISIAN_STORES.map((store) => {
    let basketTotal = 0;
    let verifiedCount = 0;
    let coveredCount = 0;

    for (const row of normalizedItems) {
      const entry = row.pricesByStore[store.code];
      const priceToUse =
        entry && entry.unitPrice !== null && entry.unitPrice > 0
          ? entry.unitPrice
          : row.bestUnitPrice > 0
            ? row.bestUnitPrice
            : row.currentListPrice;

      if (entry && entry.unitPrice !== null && entry.unitPrice > 0) {
        coveredCount++;
        if (entry.source === 'web' || entry.source === 'promo') {
          verifiedCount++;
        }
      }
      basketTotal += priceToUse * row.qty;
    }

    const rawStoreMeta = rawStores.find((s) => s.storeCode === store.code);
    const highlight =
      rawStoreMeta && typeof rawStoreMeta.highlight === 'string'
        ? rawStoreMeta.highlight.slice(0, 120)
        : verifiedCount > 0
          ? `${verifiedCount} prix vérifiés sur votre panier`
          : 'Comparatif indicatif marché tunisien';

    return {
      storeCode: store.code,
      storeName: store.name,
      estimatedBasketTotal: roundMoney(basketTotal),
      verifiedCount,
      coveragePercent:
        normalizedItems.length > 0
          ? Math.round((coveredCount / normalizedItems.length) * 100)
          : 0,
      highlight,
    };
  }).sort((a, b) => a.estimatedBasketTotal - b.estimatedBasketTotal);

  const currentListTotal = roundMoney(
    normalizedItems.reduce(
      (sum, it) =>
        sum + (it.currentListPrice > 0 ? it.currentListPrice : it.bestUnitPrice) * it.qty,
      0
    )
  );

  const bestSingle = stores[0] || {
    storeCode: 'CARREFOUR_MARKET',
    storeName: 'Carrefour Market',
    estimatedBasketTotal: currentListTotal,
  };
  const mostExpensive = stores[stores.length - 1] || bestSingle;

  const optimalSplitTotal = roundMoney(
    normalizedItems.reduce((sum, it) => sum + it.bestUnitPrice * it.qty, 0)
  );
  const splitExtraSavings = roundMoney(
    bestSingle.estimatedBasketTotal - optimalSplitTotal
  );

  const rawRec =
    typeof raw.recommendation === 'object' && raw.recommendation !== null
      ? (raw.recommendation as Record<string, unknown>)
      : {};

  // Build deterministic split plan grouped by bestStoreCode
  const splitGroups = new Map<string, { storeName: string; items: string[]; subtotal: number }>();
  for (const row of normalizedItems) {
    const existing = splitGroups.get(row.bestStoreCode) || {
      storeName: row.bestStoreName,
      items: [],
      subtotal: 0,
    };
    existing.items.push(row.itemName);
    existing.subtotal = roundMoney(existing.subtotal + row.bestUnitPrice * row.qty);
    splitGroups.set(row.bestStoreCode, existing);
  }

  const splitPlan: SplitPlanStop[] = Array.from(splitGroups.entries())
    .map(([storeCode, group]) => ({
      storeCode,
      storeName: group.storeName,
      items: group.items,
      subtotal: group.subtotal,
      reason: `Meilleur tarif sur ${group.items.length} article(s)`,
    }))
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, 3);

  const shouldSplit = splitExtraSavings >= 3 && splitPlan.length >= 2;

  const rawTips = Array.isArray(rawRec.smartTips)
    ? (rawRec.smartTips as Record<string, unknown>[])
    : [];
  const smartTips: SmartTip[] = rawTips
    .filter((t) => typeof t.title === 'string' && typeof t.detail === 'string')
    .slice(0, 4)
    .map((t) => ({
      title: String(t.title).slice(0, 80),
      detail: String(t.detail).slice(0, 220),
      estimatedSaving:
        typeof t.estimatedSaving === 'number' && Number.isFinite(t.estimatedSaving)
          ? roundMoney(Math.max(0, t.estimatedSaving))
          : undefined,
    }));

  const savingsVsCurrent = roundMoney(
    Math.max(0, currentListTotal - bestSingle.estimatedBasketTotal)
  );
  const savingsVsExpensive = roundMoney(
    Math.max(0, mostExpensive.estimatedBasketTotal - bestSingle.estimatedBasketTotal)
  );

  const defaultHeadline = shouldSplit
    ? `Stratégie mixte recommandée : économisez jusqu'à ${roundMoney(splitExtraSavings + savingsVsExpensive).toFixed(2)} ${currency}`
    : `${bestSingle.storeName} est le plus avantageux (${bestSingle.estimatedBasketTotal.toFixed(2)} ${currency})`;

  const defaultReasoning = shouldSplit
    ? `Faire l'essentiel chez ${bestSingle.storeName} puis profiter des meilleurs prix ciblés permet d'économiser ${splitExtraSavings.toFixed(2)} ${currency} supplémentaires par rapport à un seul magasin.`
    : `Sur l'ensemble de vos articles, ${bestSingle.storeName} offre le meilleur total (${savingsVsExpensive.toFixed(2)} ${currency} d'écart avec l'enseigne la plus chère) sans multiplier les déplacements.`;

  return {
    generatedAt: new Date().toISOString(),
    currency,
    stores,
    items: normalizedItems,
    recommendation: {
      strategy: shouldSplit ? 'split_stores' : 'single_store',
      bestSingleStoreCode: bestSingle.storeCode,
      bestSingleStoreName: bestSingle.storeName,
      bestSingleTotal: bestSingle.estimatedBasketTotal,
      savingsVsCurrent,
      savingsVsExpensive,
      headline:
        typeof rawRec.headline === 'string' && rawRec.headline.trim()
          ? rawRec.headline.slice(0, 140)
          : defaultHeadline,
      reasoning:
        typeof rawRec.reasoning === 'string' && rawRec.reasoning.trim()
          ? rawRec.reasoning.slice(0, 360)
          : defaultReasoning,
      splitPlan,
      smartTips,
    },
    sources,
  };
}

async function runGeminiPriceComparison(
  items: CompareItemInput[],
  currency: string,
  knownPromos: KnownPromoInput[]
): Promise<CompareResponsePayload> {
  const ai = getGeminiClient();

  const itemLines = items
    .map(
      (it, i) =>
        `${i + 1}. "${it.name}" | qty=${it.qty} | unit="${it.unit}" | prix_actuel_liste=${it.currentPrice}`
    )
    .join('\n');

  const promoLines =
    knownPromos.length > 0
      ? knownPromos
          .slice(0, 21)
          .map(
            (p) =>
              `- ${p.produitName} (${p.storeCode}): ${p.promoPrice > 0 ? p.promoPrice : p.price} ${currency} / ${p.unit} [${p.promoLabel || 'Catalogue'}]`
          )
          .join('\n')
      : 'Aucune promo locale fournie.';

  const prompt = `Tu es un expert de la grande distribution en Tunisie (grandes surfaces tunisiennes).
Utilise Google Search pour rechercher les prix réels actuels en dinars tunisiens (${currency}) dans ces 5 enseignes tunisiennes :
- CARREFOUR_MARKET (Carrefour Tunisie / carrefour.tn / catalogues Carrefour Market Tunisie)
- MONOPRIX (Monoprix Tunisie / monoprix.tn)
- MG (Magasin Général Tunisie / mg.tn)
- AZIZA (Aziza Tunisie / aziza.tn)
- GEANT (Géant Tunisie / geant.tn)

Articles à comparer :
${itemLines}

Promotions catalogue Carrefour Market locales déjà vérifiées (utilise source="promo" si un article correspond exactement) :
${promoLines}

Règles strictes :
1. Pour chaque article et chaque enseigne (CARREFOUR_MARKET, MONOPRIX, MG, AZIZA, GEANT), donne le prix unitaire réaliste en ${currency} correspondant à l'unité demandée.
2. Indique honnêtement "source": "web" UNIQUEMENT si tu as trouvé le prix réel sur un site ou catalogue tunisien via Google Search ; "source": "promo" s'il vient de la liste Carrefour Market ci-dessus ; "source": "estimate" si c'est une estimation réaliste du marché tunisien faute d'affichage en ligne exact pour cette enseigne (dans ce cas mets une courte note explicative).
3. Réponds EXCLUSIVEMENT avec un objet JSON valide (sans texte avant ni après) suivant cette structure exacte :
{
  "stores": [
    { "storeCode": "CARREFOUR_MARKET", "highlight": "résumé court des points forts sur cette liste" },
    { "storeCode": "MONOPRIX", "highlight": "..." },
    { "storeCode": "MG", "highlight": "..." },
    { "storeCode": "AZIZA", "highlight": "..." },
    { "storeCode": "GEANT", "highlight": "..." }
  ],
  "items": [
    {
      "itemName": "nom exact de l'article",
      "pricesByStore": {
        "CARREFOUR_MARKET": { "unitPrice": 2.5, "source": "web", "promoLabel": "", "note": "" },
        "MONOPRIX": { "unitPrice": 2.65, "source": "web", "promoLabel": "", "note": "" },
        "MG": { "unitPrice": 2.55, "source": "estimate", "promoLabel": "", "note": "Estimation marché TN" },
        "AZIZA": { "unitPrice": 2.4, "source": "web", "promoLabel": "", "note": "" },
        "GEANT": { "unitPrice": 2.6, "source": "estimate", "promoLabel": "", "note": "" }
      }
    }
  ],
  "recommendation": {
    "headline": "Phrase courte de recommandation intelligente",
    "reasoning": "Explication concrète en français adaptée au marché tunisien (2-3 phrases max)",
    "smartTips": [
      {
        "title": "Titre astuce concrète",
        "detail": "Conseil d'économie ou alternative pertinente en Tunisie",
        "estimatedSaving": 1.5
      }
    ]
  }
}`;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rawText = response.text || '';
      const parsed = extractJsonObject(rawText);

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      for (const ch of chunks) {
        const uri = ch.web?.uri;
        const title = ch.web?.title;
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            uri,
            title: title || new URL(uri).hostname,
          });
        }
      }

      return normalizeResponse(parsed, items, currency, sources.slice(0, 8));
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status === 400 || status === 403 || status === 429) {
        throw err;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }
  throw lastError;
}

// ============================================================================
// Recipes & Meal Planning AI (Strict Free-Tier: gemini-4-hydrogen, LOW, Cache, Rate Limit)
// ============================================================================

const ALLOWED_RAYON_CODES = new Set([
  'FRUITS_LEGUMES',
  'BOULANGERIE',
  'PATISSERIE',
  'BOUCHERIE',
  'VOLAILLE',
  'POISSON',
  'CHARCUTERIE',
  'LAITIER',
  'FROMAGE',
  'FRAIS_EMBALLES',
  'EPICERIE',
  'CONDIMENTS',
  'EPICES',
  'CONSERVES',
  'PATES_RIZ',
  'EPICERIE_SUCREE',
  'PETIT_DEJ',
  'CAFE_THE',
  'BOISSONS',
  'EAUX',
  'SURGELES',
  'BISCUITS',
  'CONFISERIE',
  'BIO',
]);

const ALLOWED_CUISINES = new Set([
  'tunisienne',
  'marocaine',
  'asiatique',
  'francaise',
  'turque',
]);

const ALLOWED_MEAL_SLOTS = new Set([
  'petit_dejeuner',
  'dejeuner',
  'diner',
  'dessert',
]);

interface RecipeIngredientPayload {
  name: string;
  nameDerja?: string;
  qty: number;
  unit: string;
  rayonCode: string;
  estimatedPrice?: number;
  essential?: boolean;
}

interface RecipePayload {
  id: string;
  title: string;
  subtitle: string;
  mealSlot: 'petit_dejeuner' | 'dejeuner' | 'diner' | 'dessert';
  cuisine: 'tunisienne' | 'marocaine' | 'asiatique' | 'francaise' | 'turque';
  prepMinutes: number;
  cookMinutes: number;
  isExpress: boolean;
  servings: number;
  difficulty: 'Facile' | 'Moyen';
  ingredients: RecipeIngredientPayload[];
  steps: string[];
  culinaryTip: string;
  isAiGenerated: boolean;
  estimatedCostTnd: number;
}

const RECIPE_CACHE_TTL_MS = 30 * 60 * 1000;
const recipeCache = new Map<string, { expiresAt: number; payload: unknown }>();
const recipeInFlight = new Map<string, Promise<unknown>>();
const recipeRateWindow = new Map<string, number[]>();

function checkRecipeFreeTierRateLimit(clientKey: string): void {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxRequests = 12;
  const recent = (recipeRateWindow.get(clientKey) || []).filter(
    (ts) => now - ts < windowMs
  );
  if (recent.length >= maxRequests) {
    const err = new Error(
      'Limite Free Tier atteinte localement (12 générations / 10 min). Utilisez les recettes du catalogue ou réessayez dans quelques minutes.'
    ) as Error & { status?: number };
    err.status = 429;
    throw err;
  }
  recent.push(now);
  recipeRateWindow.set(clientKey, recent);
}

function setRecipeCache(key: string, payload: unknown): void {
  if (recipeCache.size >= 60) {
    const oldest = recipeCache.keys().next().value;
    if (oldest) recipeCache.delete(oldest);
  }
  recipeCache.set(key, {
    expiresAt: Date.now() + RECIPE_CACHE_TTL_MS,
    payload,
  });
}

function sanitizeRecipe(
  raw: Record<string, unknown>,
  fallbackSlot: RecipePayload['mealSlot'] = 'dejeuner',
  fallbackCuisine: RecipePayload['cuisine'] = 'tunisienne',
  fallbackServings = 4
): RecipePayload {
  const rawSlot = String(raw.mealSlot || fallbackSlot).toLowerCase();
  const mealSlot = ALLOWED_MEAL_SLOTS.has(rawSlot)
    ? (rawSlot as RecipePayload['mealSlot'])
    : fallbackSlot;

  const rawCuisine = String(raw.cuisine || fallbackCuisine).toLowerCase();
  const cuisine = ALLOWED_CUISINES.has(rawCuisine)
    ? (rawCuisine as RecipePayload['cuisine'])
    : fallbackCuisine;

  const prepMinutes = Math.max(2, Math.min(180, Math.round(Number(raw.prepMinutes) || 10)));
  const cookMinutes = Math.max(0, Math.min(240, Math.round(Number(raw.cookMinutes) || 15)));
  const isExpress =
    typeof raw.isExpress === 'boolean'
      ? raw.isExpress
      : prepMinutes + cookMinutes <= 25;
  const servings = Math.max(1, Math.min(12, Math.round(Number(raw.servings) || fallbackServings)));
  const difficulty = String(raw.difficulty || '') === 'Moyen' ? 'Moyen' : 'Facile';

  const rawIngredients = Array.isArray(raw.ingredients)
    ? (raw.ingredients as Array<Record<string, unknown>>)
    : [];

  const ingredients: RecipeIngredientPayload[] = rawIngredients
    .slice(0, 22)
    .map((ing) => {
      const rayonRaw = String(ing.rayonCode || 'EPICERIE')
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '');
      const rayonCode = ALLOWED_RAYON_CODES.has(rayonRaw) ? rayonRaw : 'EPICERIE';
      const qtyRaw = Number(ing.qty);
      const qty =
        Number.isFinite(qtyRaw) && qtyRaw > 0
          ? Math.min(999, Math.round(qtyRaw * 10) / 10)
          : 1;
      const priceRaw = Number(ing.estimatedPrice);
      const estimatedPrice =
        Number.isFinite(priceRaw) && priceRaw >= 0
          ? Math.round(priceRaw * 100) / 100
          : 0;
      const nameDerja =
        typeof ing.nameDerja === 'string' && ing.nameDerja.trim()
          ? ing.nameDerja.trim().slice(0, 80)
          : undefined;

      return {
        name: String(ing.name || 'Ingrédient').trim().slice(0, 100),
        ...(nameDerja ? { nameDerja } : {}),
        qty,
        unit: String(ing.unit || 'pièce').trim().slice(0, 24) || 'pièce',
        rayonCode,
        estimatedPrice,
        essential: ing.essential !== false,
      };
    })
    .filter((i) => i.name.length > 0);

  const steps = Array.isArray(raw.steps)
    ? raw.steps
        .map((s) => String(s || '').trim())
        .filter((s) => s.length > 0)
        .slice(0, 8)
    : [];

  const computedCost =
    Math.round(
      ingredients.reduce((acc, ing) => acc + (ing.estimatedPrice || 0), 0) * 100
    ) / 100;

  return {
    id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: String(raw.title || 'Recette IA').trim().slice(0, 90),
    subtitle: String(raw.subtitle || 'Recette maison savoureuse').trim().slice(0, 140),
    mealSlot,
    cuisine,
    prepMinutes,
    cookMinutes,
    isExpress,
    servings,
    difficulty,
    ingredients,
    steps:
      steps.length > 0
        ? steps
        : ['Préparer tous les ingrédients frais.', 'Cuire à feu moyen jusqu’à belle texture.', 'Servir chaud.'],
    culinaryTip:
      String(
        raw.culinaryTip ||
          'Préparez vos épices et légumes coupés à l’avance pour gagner 10 minutes en cuisine.'
      )
        .trim()
        .slice(0, 260),
    isAiGenerated: true,
    estimatedCostTnd:
      Number(raw.estimatedCostTnd) > 0
        ? Math.round(Number(raw.estimatedCostTnd) * 100) / 100
        : computedCost,
  };
}

const RECIPE_JSON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    mealSlot: { type: Type.STRING },
    cuisine: { type: Type.STRING },
    prepMinutes: { type: Type.INTEGER },
    cookMinutes: { type: Type.INTEGER },
    isExpress: { type: Type.BOOLEAN },
    servings: { type: Type.INTEGER },
    difficulty: { type: Type.STRING },
    estimatedCostTnd: { type: Type.NUMBER },
    culinaryTip: { type: Type.STRING },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    ingredients: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          nameDerja: { type: Type.STRING },
          qty: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          rayonCode: { type: Type.STRING },
          estimatedPrice: { type: Type.NUMBER },
          essential: { type: Type.BOOLEAN },
        },
        required: ['name', 'qty', 'unit', 'rayonCode', 'estimatedPrice'],
      },
    },
  },
  required: [
    'title',
    'subtitle',
    'mealSlot',
    'cuisine',
    'prepMinutes',
    'cookMinutes',
    'isExpress',
    'servings',
    'difficulty',
    'culinaryTip',
    'steps',
    'ingredients',
  ],
};

function handleGeminiRouteError(res: express.Response, err: unknown, fallbackLabel: string) {
  const status =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status?: number }).status!
      : 500;
  const rawMessage = err instanceof Error ? err.message : fallbackLabel;

  if (status === 429 || rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: rawMessage.includes('Free Tier')
        ? rawMessage
        : 'Quota gratuit Gemini atteint temporairement. Patientez quelques instants ou utilisez le catalogue local.',
    });
    return;
  }

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    res.status(403).json({
      error: 'Clé API Gemini invalide ou non configurée. Vérifiez Settings > Secrets.',
    });
    return;
  }

  res.status(status).json({ error: rawMessage });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/compare-prices', async (req, res) => {
    try {
      const body = (req.body || {}) as CompareRequestBody;
      const mode = body.mode === 'product' ? 'product' : 'basket';
      const currency =
        typeof body.currency === 'string' && body.currency.trim()
          ? body.currency.trim().slice(0, 8)
          : 'TND';
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';

      let items: CompareItemInput[] = [];
      if (mode === 'product') {
        if (!query) {
          res.status(400).json({ error: 'Saisissez un nom de produit à comparer.' });
          return;
        }
        const firstItem = Array.isArray(body.items) ? body.items[0] : undefined;
        items = [
          {
            name: query,
            qty: firstItem && firstItem.qty > 0 ? Number(firstItem.qty) : 1,
            unit: firstItem?.unit || 'pièce',
            currentPrice: Number(firstItem?.currentPrice) || 0,
            rayonCode: firstItem?.rayonCode,
          },
        ];
      } else {
        if (!Array.isArray(body.items) || body.items.length === 0) {
          res.status(400).json({
            error: 'Votre liste de courses est vide. Ajoutez au moins un article pour comparer.',
          });
          return;
        }
        items = body.items
          .slice(0, 25)
          .map((it) => ({
            name: String(it.name || '').trim().slice(0, 120),
            qty: Math.max(0.1, Number(it.qty) || 1),
            unit: String(it.unit || 'pièce').trim().slice(0, 30),
            currentPrice: Math.max(0, Number(it.currentPrice) || 0),
            rayonCode: typeof it.rayonCode === 'string' ? it.rayonCode : undefined,
          }))
          .filter((it) => it.name.length > 0);

        if (items.length === 0) {
          res.status(400).json({ error: 'Aucun article valide à comparer.' });
          return;
        }
      }

      const knownPromos = Array.isArray(body.knownPromos) ? body.knownPromos : [];
      const cacheKey = getCacheKey(mode, query, items, currency);

      if (!body.forceRefresh) {
        const cached = compareCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          res.json({ ...cached.payload, cached: true });
          return;
        }
      }

      const result = await runGeminiPriceComparison(items, currency, knownPromos);

      if (compareCache.size >= 50) {
        const oldestKey = compareCache.keys().next().value;
        if (oldestKey) compareCache.delete(oldestKey);
      }
      compareCache.set(cacheKey, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        payload: result,
      });

      res.json(result);
    } catch (err) {
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status?: number }).status!
          : 500;
      const rawMessage = err instanceof Error ? err.message : 'Erreur serveur comparateur';

      if (status === 429 || rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            "Quota gratuit Gemini atteint temporairement. Patientez quelques instants ou réessayez plus tard.",
        });
        return;
      }

      if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error:
            "Clé API Gemini invalide ou non configurée. Vérifiez Settings > Secrets.",
        });
        return;
      }

      res.status(status).json({ error: rawMessage });
    }
  });

  app.post('/api/recipes/generate-menu', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        daysCount?: number;
        cuisines?: string[];
        style?: 'equilibre' | 'express' | 'economique' | 'anti_gaspi';
        servings?: number;
        preferences?: string;
        pantryItems?: string[];
        forceRefresh?: boolean;
      };

      const daysCount = body.daysCount === 3 ? 3 : 1;
      const servings = Math.max(1, Math.min(10, Math.round(Number(body.servings) || 4)));
      const style = body.style || 'equilibre';
      const cuisines = (Array.isArray(body.cuisines) ? body.cuisines : [])
        .map((c) => String(c).toLowerCase())
        .filter((c) => ALLOWED_CUISINES.has(c));
      const selectedCuisines =
        cuisines.length > 0
          ? cuisines
          : ['tunisienne', 'marocaine', 'asiatique', 'francaise', 'turque'];
      const preferences = String(body.preferences || '').trim().slice(0, 180);
      const pantryItems = (Array.isArray(body.pantryItems) ? body.pantryItems : [])
        .map((x) => String(x).trim())
        .filter(Boolean)
        .slice(0, 20);

      const cacheKey = JSON.stringify({
        op: 'menu',
        daysCount,
        servings,
        style,
        selectedCuisines: [...selectedCuisines].sort(),
        preferences: preferences.toLowerCase(),
        pantryItems: pantryItems.map((p) => p.toLowerCase()).sort(),
      });

      if (!body.forceRefresh) {
        const cached = recipeCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          res.json({ ...(cached.payload as Record<string, unknown>), cached: true });
          return;
        }
      }

      const clientKey = req.ip || 'local';
      checkRecipeFreeTierRateLimit(clientKey);

      const existingPromise = recipeInFlight.get(cacheKey);
      if (existingPromise) {
        const data = await existingPromise;
        res.json(data);
        return;
      }

      const runPromise = (async () => {
        const ai = getGeminiClient();
        const styleDirective =
          style === 'express'
            ? 'Priorité absolue aux recettes EXPRESS (préparation + cuisson <= 20 minutes au total).'
            : style === 'economique'
            ? 'Priorité aux ingrédients économiques de saison en Tunisie, budget maîtrisé.'
            : style === 'anti_gaspi'
            ? `Réutilise au maximum ces articles déjà disponibles dans la liste/maison : ${pantryItems.join(', ') || 'produits de base'}.`
            : 'Menu familial varié, équilibré et créatif.';

        const prompt = `Tu es un chef créatif spécialiste des cuisines tunisienne, marocaine, asiatique, française et turque pour une famille en Tunisie (${servings} personnes).

Génère ${daysCount} journée(s) complète(s) de menu. Chaque journée DOIT contenir exactement 4 repas :
- petit_dejeuner
- dejeuner
- diner
- dessert

Contraintes créatives :
- Cuisines autorisées : ${selectedCuisines.join(', ')} (varie les origines entre les repas !).
- ${styleDirective}
- Préférences supplémentaires : ${preferences || 'Aucune restriction particulière.'}
- Pour chaque ingrédient, utilise EXCLUSIVEMENT l'un de ces rayonCode : FRUITS_LEGUMES, BOULANGERIE, PATISSERIE, BOUCHERIE, VOLAILLE, POISSON, CHARCUTERIE, LAITIER, FROMAGE, FRAIS_EMBALLES, EPICERIE, CONDIMENTS, EPICES, CONSERVES, PATES_RIZ, EPICERIE_SUCREE, PETIT_DEJ, CAFE_THE, BOISSONS, EAUX, SURGELES, BISCUITS, CONFISERIE, BIO.
- Donne des quantités réalistes pour ${servings} personnes, des prix estimés en TND (dinar tunisien), un nom en derja tunisienne quand c'est naturel (nameDerja), des étapes claires (3 à 5 étapes courtes) et une VRAIE astuce culinaire pratique (culinaryTip) utile en cuisine.`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                menuTheme: { type: Type.STRING },
                chefNote: { type: Type.STRING },
                days: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      dayTitle: { type: Type.STRING },
                      meals: {
                        type: Type.ARRAY,
                        items: RECIPE_JSON_SCHEMA,
                      },
                    },
                    required: ['dayTitle', 'meals'],
                  },
                },
              },
              required: ['menuTheme', 'chefNote', 'days'],
            },
          },
        });

        const parsed = JSON.parse(response.text || '{}') as {
          menuTheme?: string;
          chefNote?: string;
          days?: Array<{ dayTitle?: string; meals?: Array<Record<string, unknown>> }>;
        };

        const slotOrder: RecipePayload['mealSlot'][] = [
          'petit_dejeuner',
          'dejeuner',
          'diner',
          'dessert',
        ];

        const days = (Array.isArray(parsed.days) ? parsed.days : [])
          .slice(0, daysCount)
          .map((d, dIdx) => {
            const rawMeals = Array.isArray(d.meals) ? d.meals : [];
            const meals = rawMeals.slice(0, 4).map((m, mIdx) =>
              sanitizeRecipe(
                m,
                slotOrder[mIdx] || 'dejeuner',
                (selectedCuisines[(dIdx + mIdx) % selectedCuisines.length] ||
                  'tunisienne') as RecipePayload['cuisine'],
                servings
              )
            );
            return {
              dayTitle: String(d.dayTitle || `Jour ${dIdx + 1}`).slice(0, 70),
              meals,
            };
          });

        const payload = {
          generatedAt: new Date().toISOString(),
          menuTheme: String(parsed.menuTheme || 'Menu Créatif du Monde').slice(0, 90),
          chefNote: String(
            parsed.chefNote ||
              'Menu équilibré pensé pour limiter le gaspillage et optimiser vos courses.'
          ).slice(0, 220),
          days,
          cached: false,
        };

        setRecipeCache(cacheKey, payload);
        return payload;
      })();

      recipeInFlight.set(cacheKey, runPromise);
      try {
        const result = await runPromise;
        res.json(result);
      } finally {
        recipeInFlight.delete(cacheKey);
      }
    } catch (err) {
      handleGeminiRouteError(res, err, 'Erreur lors de la génération du menu IA.');
    }
  });

  app.post('/api/recipes/extract', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        input?: string;
        servings?: number;
        preferredCuisine?: string;
        preferredSlot?: string;
      };

      const input = String(body.input || '').trim().slice(0, 2000);
      if (input.length < 3) {
        res.status(400).json({
          error: 'Décrivez un plat, collez une recette ou listez les ingrédients disponibles.',
        });
        return;
      }

      const servings = Math.max(1, Math.min(12, Math.round(Number(body.servings) || 4)));
      const fallbackCuisine = ALLOWED_CUISINES.has(String(body.preferredCuisine || '').toLowerCase())
        ? (String(body.preferredCuisine).toLowerCase() as RecipePayload['cuisine'])
        : 'tunisienne';
      const fallbackSlot = ALLOWED_MEAL_SLOTS.has(String(body.preferredSlot || '').toLowerCase())
        ? (String(body.preferredSlot).toLowerCase() as RecipePayload['mealSlot'])
        : 'diner';

      const cacheKey = JSON.stringify({
        op: 'extract',
        input: input.toLowerCase(),
        servings,
        fallbackCuisine,
        fallbackSlot,
      });

      const cached = recipeCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ recipe: cached.payload, cached: true });
        return;
      }

      checkRecipeFreeTierRateLimit(req.ip || 'local');

      const ai = getGeminiClient();
      const prompt = `Analyse cette demande ou recette libre et extrais une fiche recette complète + la liste structurée de courses en français pour ${servings} personnes en Tunisie :

Demande / Texte source :
"""
${input}
"""

Règles :
1. Identifie ou propose la meilleure recette adaptée (tunisienne, marocaine, asiatique, française ou turque).
2. Extrais TOUS les ingrédients nécessaires avec quantités exactes pour ${servings} personnes, unités claires (kg, g, L, pièce, botte, boîte, paquet, pot), prix unitaire/ligne estimé en TND, et rayonCode parmi : FRUITS_LEGUMES, BOULANGERIE, PATISSERIE, BOUCHERIE, VOLAILLE, POISSON, CHARCUTERIE, LAITIER, FROMAGE, FRAIS_EMBALLES, EPICERIE, CONDIMENTS, EPICES, CONSERVES, PATES_RIZ, EPICERIE_SUCREE, PETIT_DEJ, CAFE_THE, BOISSONS, EAUX, SURGELES, BISCUITS, CONFISERIE, BIO.
3. Ajoute les étapes de préparation (3 à 6 étapes) et une astuce culinaire pratique (culinaryTip).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: RECIPE_JSON_SCHEMA,
        },
      });

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const recipe = sanitizeRecipe(parsed, fallbackSlot, fallbackCuisine, servings);
      setRecipeCache(cacheKey, recipe);
      res.json({ recipe, cached: false });
    } catch (err) {
      handleGeminiRouteError(res, err, "Erreur lors de l'extraction de la recette.");
    }
  });

  app.post('/api/recipes/remix', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        recipe?: Record<string, unknown>;
        mode?: 'express' | 'economique' | 'equilibre' | 'pantry';
        servings?: number;
        pantryItems?: string[];
      };

      if (!body.recipe || typeof body.recipe.title !== 'string') {
        res.status(400).json({ error: 'Recette source manquante pour adaptation.' });
        return;
      }

      const mode = body.mode || 'express';
      const servings = Math.max(
        1,
        Math.min(12, Math.round(Number(body.servings || body.recipe.servings) || 4))
      );
      const pantryItems = (Array.isArray(body.pantryItems) ? body.pantryItems : [])
        .map((x) => String(x).trim())
        .filter(Boolean)
        .slice(0, 20);

      const cacheKey = JSON.stringify({
        op: 'remix',
        title: String(body.recipe.title).toLowerCase(),
        mode,
        servings,
        pantry: mode === 'pantry' ? pantryItems.map((x) => x.toLowerCase()).sort() : [],
      });

      const cached = recipeCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ recipe: cached.payload, cached: true });
        return;
      }

      checkRecipeFreeTierRateLimit(req.ip || 'local');

      const ai = getGeminiClient();
      const modeInstruction =
        mode === 'express'
          ? 'Transforme cette recette en version EXPRESS prête en 15-20 minutes maximum sans sacrifier le goût.'
          : mode === 'economique'
          ? 'Adapte les ingrédients pour réduire la facture en TND avec des alternatives locales tunisiennes malines.'
          : mode === 'pantry'
          ? `Adapte cette recette pour réutiliser au maximum ces articles de la liste actuelle : ${pantryItems.join(', ') || 'produits du placard'}.`
          : 'Allège et équilibre cette recette avec plus de légumes frais et moins de matières grasses.';

      const prompt = `Adapte dynamiquement la recette suivante pour ${servings} personnes :
Titre actuel : ${body.recipe.title}
Cuisine : ${body.recipe.cuisine || 'tunisienne'} | Moment : ${body.recipe.mealSlot || 'dejeuner'}
Ingrédients actuels : ${JSON.stringify(body.recipe.ingredients || []).slice(0, 1200)}

Objectif d'adaptation : ${modeInstruction}

Retourne la recette complète mise à jour (nouveau sous-titre, ingrédients recalculés avec rayonCode SmartCart valide et prix en TND, étapes actualisées et une nouvelle astuce culinaire pratique).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: RECIPE_JSON_SCHEMA,
        },
      });

      const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const recipe = sanitizeRecipe(
        parsed,
        (String(body.recipe.mealSlot || 'dejeuner') as RecipePayload['mealSlot']),
        (String(body.recipe.cuisine || 'tunisienne') as RecipePayload['cuisine']),
        servings
      );
      setRecipeCache(cacheKey, recipe);
      res.json({ recipe, cached: false });
    } catch (err) {
      handleGeminiRouteError(res, err, 'Erreur lors de la mise à jour dynamique de la recette.');
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartCart server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
