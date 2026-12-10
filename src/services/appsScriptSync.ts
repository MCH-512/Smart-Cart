import { getProfileById } from '../data/familyProfiles';
import type {
  AppsScriptConfig,
  DayKey,
  MealSlot,
  ShoppingItem,
  WeekMealPlan,
} from '../types';

export const DEFAULT_APPS_SCRIPT_CONFIG: AppsScriptConfig = {
  scriptId: '11UaLeiP5FzEokkiSyJss4M0rim7svRr-4_EqyQks5UhLBiGshZXgNnkT',
  sheetUrl:
    'https://docs.google.com/spreadsheets/d/1XcS2E_SLrThCwdXCWjnsb7I84Tvwv2kv0BPDrBEFQbY/edit?gid=1514976465#gid=1514976465',
  apiToken: '583d5dda-0e02-4681-b9d9-77724e0733e7',
  webAppUrl: '',
  autoSync: true,
};

const STORAGE_KEY = 'smartcart_apps_script_config_v1';

export function loadAppsScriptConfig(): AppsScriptConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPS_SCRIPT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppsScriptConfig>;
    return {
      ...DEFAULT_APPS_SCRIPT_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_APPS_SCRIPT_CONFIG;
  }
}

export function saveAppsScriptConfig(cfg: AppsScriptConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

export interface AppsScriptResponse<T = Record<string, unknown>> {
  ok: boolean;
  version?: string;
  error?: string;
  code?: string;
  data?: T;
  [key: string]: unknown;
}

export function isValidAppsScriptExecUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') &&
    (trimmed.endsWith('/exec') || trimmed.endsWith('/dev'))
  );
}

export async function pingAppsScript(config: AppsScriptConfig): Promise<{
  connected: boolean;
  message: string;
  version?: string;
}> {
  if (!config.webAppUrl || !isValidAppsScriptExecUrl(config.webAppUrl)) {
    return {
      connected: false,
      message:
        "URL Web App (/exec) requise pour l'appel direct. Token API et ID du script pré-configurés.",
    };
  }
  try {
    const url = `${config.webAppUrl.trim()}?action=ping&token=${encodeURIComponent(config.apiToken)}`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) {
      return { connected: false, message: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as AppsScriptResponse;
    if (json.ok) {
      return {
        connected: true,
        message: 'Connecté à Google Apps Script',
        version: json.version,
      };
    }
    return { connected: false, message: json.error || 'Erreur API' };
  } catch (err) {
    return {
      connected: false,
      message: err instanceof Error ? err.message : 'Erreur réseau',
    };
  }
}

export async function fetchBootstrapFromSheet(
  config: AppsScriptConfig
): Promise<AppsScriptResponse | null> {
  if (!config.webAppUrl || !isValidAppsScriptExecUrl(config.webAppUrl)) {
    return null;
  }
  const url = `${config.webAppUrl.trim()}?action=bootstrap&token=${encodeURIComponent(config.apiToken)}`;
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Erreur HTTP ${res.status}`);
  }
  const json = (await res.json()) as AppsScriptResponse;
  if (!json.ok) {
    throw new Error(json.error || 'Échec bootstrap Google Sheets');
  }
  return json;
}

/**
 * Envoie une mutation POST vers Google Apps Script avec Content-Type: text/plain;charset=utf-8
 * (conforme aux instructions du script v2.1 pour éviter le preflight CORS).
 */
export async function postToAppsScript(
  config: AppsScriptConfig,
  action: string,
  payload: Record<string, unknown>,
  userLabel: string
): Promise<AppsScriptResponse | null> {
  if (!config.webAppUrl || !isValidAppsScriptExecUrl(config.webAppUrl)) {
    return null;
  }
  try {
    const res = await fetch(config.webAppUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        token: config.apiToken,
        user: userLabel,
        ...payload,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    return (await res.json()) as AppsScriptResponse;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur réseau Apps Script',
    };
  }
}

/**
 * Synchronise l'état complet des courses Frontend/Firestore -> Google Sheets (action: saveItems).
 * Garantit la correspondance exacte des IDs entre Firestore et la feuille COURSES.
 */
export async function pushItemsSnapshotToSheet(
  config: AppsScriptConfig,
  items: ShoppingItem[],
  userLabel: string
): Promise<AppsScriptResponse | null> {
  const mapped = items.slice(0, 500).map((it) => ({
    id: it.id,
    name: it.name,
    name_derja: it.nameDerja || '',
    qty: String(it.qty),
    unit: it.unit || 'pièce',
    price: Number(it.price) || 0,
    rayon_code: it.rayonCode || 'EPICERIE',
    store_code: it.storeCode || 'CARREFOUR_MARKET',
    checked: Boolean(it.checked),
    note: it.note || '',
    added_by: getProfileById(it.addedByProfile).name,
  }));

  return postToAppsScript(
    config,
    'saveItems',
    { items: mapped },
    userLabel
  );
}

const PLAN_DAYS_ORDER: DayKey[] = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
];
const PLAN_SLOTS_ORDER: MealSlot[] = [
  'petit_dejeuner',
  'dejeuner',
  'diner',
  'dessert',
];

export async function pushPlanningSnapshotToSheet(
  config: AppsScriptConfig,
  weekPlan: WeekMealPlan,
  userLabel: string
): Promise<AppsScriptResponse | null> {
  const slots: Array<{
    day: string;
    meal_slot: string;
    recipe_title: string;
    cuisine: string;
    servings: number;
    ingredients_summary: string;
    updated_by: string;
  }> = [];

  for (const day of PLAN_DAYS_ORDER) {
    const dayMeals = weekPlan[day] || {};
    for (const slot of PLAN_SLOTS_ORDER) {
      const rec = dayMeals[slot];
      if (!rec) continue;
      slots.push({
        day,
        meal_slot: slot,
        recipe_title: rec.title,
        cuisine: rec.cuisine,
        servings: rec.servings,
        ingredients_summary: rec.ingredients
          .slice(0, 12)
          .map((i) => `${i.name} (${i.qty} ${i.unit})`)
          .join(', '),
        updated_by: userLabel,
      });
    }
  }

  return postToAppsScript(config, 'savePlanning', { slots }, userLabel);
}
