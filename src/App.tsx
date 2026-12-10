import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { AuthGate } from './components/AuthGate';
import { BudgetAnalyticsView } from './components/BudgetAnalyticsView';
import { CartView } from './components/CartView';
import { CoursesView } from './components/CoursesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyBar } from './components/FamilyBar';
import { HeaderNav } from './components/HeaderNav';
import { InStoreView } from './components/InStoreView';
import { ItemFormModal } from './components/ItemFormModal';
import { NotificationDrawer } from './components/NotificationDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PriceComparatorView } from './components/PriceComparatorView';
import { RayonsCatalogView } from './components/RayonsCatalogView';
import { RecipesPlannerView } from './components/RecipesPlannerView';
import { SmartProductAddModal } from './components/SmartProductAddModal';
import { SyncSettingsView } from './components/SyncSettingsView';
import { SEED_MAGASINS, SEED_PRODUITS, SEED_RAYONS } from './data/catalogSeed';
import { getProfileById } from './data/familyProfiles';
import { createEmptyWeekPlan } from './data/recipesLibrary';
import { auth, googleProvider, testConnection } from './firebase';
import {
  fetchBootstrapFromSheet,
  isValidAppsScriptExecUrl,
  loadAppsScriptConfig,
  postToAppsScript,
  pushItemsSnapshotToSheet,
  pushPlanningSnapshotToSheet,
  saveAppsScriptConfig,
} from './services/appsScriptSync';
import {
  addCustomProduit,
  addCustomRayonWithNotif,
  addRecipeIngredientsBatch,
  addShoppingItemWithNotif,
  applyDayMealPlan,
  checkoutCheckedItems,
  clearMealPlanSlot,
  deleteCustomProduit,
  deleteCustomRayon,
  deleteCustomRecipe,
  deletePurchaseRecord,
  deleteShoppingItem,
  ensureHouseholdExists,
  markNotificationsReadForProfile,
  resetPurchases,
  saveCustomRecipe,
  saveMealPlanSlot,
  subscribeCustomProduits,
  subscribeCustomRayons,
  subscribeCustomRecipes,
  subscribeNotifications,
  subscribePurchases,
  subscribeShoppingItems,
  subscribeWeekMealPlan,
  toggleShoppingItemChecked,
  updateHouseholdSettings,
  updateShoppingItem,
  type RecipeBatchAddEntry,
  type WeekPlanAuthors,
} from './services/firestoreService';
import type {
  ActiveTab,
  AppsScriptConfig,
  CatalogProduct,
  DayKey,
  FamilyNotification,
  HouseholdSettings,
  MealSlot,
  ProfileId,
  PurchaseRecord,
  Rayon,
  Recipe,
  ShoppingItem,
  WeekMealPlan,
} from './types';

const PROFILE_STORAGE_KEY = 'smartcart_active_profile_v1';
const THEME_STORAGE_KEY = 'smartcart_dark_mode_v1';
const COURSES_MODE_STORAGE_KEY = 'smartcart_courses_mode_v1';
const SESSION_CONFIRMED_KEY = 'smartcart_session_profile_confirmed_v1';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionProfileConfirmed, setSessionProfileConfirmed] = useState<boolean>(() => {
    return sessionStorage.getItem(SESSION_CONFIRMED_KEY) === 'true';
  });
  const [landingSelectedProfile, setLandingSelectedProfile] = useState<ProfileId | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('courses');
  const [coursesViewMode, setCoursesViewMode] = useState<'prep' | 'store'>(() => {
    return localStorage.getItem(COURSES_MODE_STORAGE_KEY) === 'store'
      ? 'store'
      : 'prep';
  });
  const [activeProfile, setActiveProfile] = useState<ProfileId>(() => {
    const saved = localStorage.getItem(PROFILE_STORAGE_KEY) as ProfileId | null;
    if (
      saved &&
      ['papa_mahmoud', 'maman_darine', 'douaa', 'malek'].includes(saved)
    ) {
      return saved;
    }
    return 'papa_mahmoud';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'true';
  });

  const [household, setHousehold] = useState<HouseholdSettings>({
    ownerUid: '',
    name: 'Famille Chabouha',
    currency: 'TND',
    monthlyBudget: 1200,
    defaultStore: 'CARREFOUR_MARKET',
  });
  const [selectedStoreCode, setSelectedStoreCode] = useState('CARREFOUR_MARKET');

  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [customRayons, setCustomRayons] = useState<Rayon[]>([]);
  const [customProduits, setCustomProduits] = useState<CatalogProduct[]>([]);
  const [notifications, setNotifications] = useState<FamilyNotification[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [weekPlan, setWeekPlan] = useState<WeekMealPlan>(() =>
    createEmptyWeekPlan()
  );
  const [weekPlanAuthors, setWeekPlanAuthors] = useState<WeekPlanAuthors>({});
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);

  const [appsConfig, setAppsConfig] = useState<AppsScriptConfig>(() =>
    loadAppsScriptConfig()
  );

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [pendingProductAdd, setPendingProductAdd] = useState<CatalogProduct | null>(null);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [toastState, setToastState] = useState<{
    message: string;
    undoItem?: ShoppingItem;
  } | null>(null);

  // Debounce timers for quantity updates (protects Spark Free Tier write quotas)
  const qtyTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const itemsRef = useRef<ShoppingItem[]>([]);
  itemsRef.current = items;
  const weekPlanRef = useRef<WeekMealPlan>(weekPlan);
  weekPlanRef.current = weekPlan;

  const showToast = useCallback(
    (msg: string, undoItem?: ShoppingItem) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToastState({ message: msg, undoItem });
      toastTimerRef.current = setTimeout(
        () => {
          setToastState(null);
        },
        undoItem ? 4500 : 2600
      );
    },
    []
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_STORAGE_KEY, String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(PROFILE_STORAGE_KEY, activeProfile);
  }, [activeProfile]);

  useEffect(() => {
    localStorage.setItem(COURSES_MODE_STORAGE_KEY, coursesViewMode);
  }, [coursesViewMode]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const householdId = user?.uid || '';

  // Initialize household & attach bounded real-time Firestore listeners once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;

    ensureHouseholdExists(user.uid, user.displayName)
      .then((settings) => {
        if (!active) return;
        setHousehold(settings);
        setSelectedStoreCode(settings.defaultStore || 'CARREFOUR_MARKET');
      })
      .catch((err) => {
        console.error(err);
      });

    const unsubItems = subscribeShoppingItems(user.uid, setItems);
    const unsubRayons = subscribeCustomRayons(user.uid, setCustomRayons);
    const unsubProduits = subscribeCustomProduits(user.uid, setCustomProduits);
    const unsubNotifs = subscribeNotifications(user.uid, setNotifications);
    const unsubPurchases = subscribePurchases(user.uid, setPurchases);
    const unsubWeekPlan = subscribeWeekMealPlan(user.uid, (nextPlan, nextAuthors) => {
      setWeekPlan(nextPlan);
      setWeekPlanAuthors(nextAuthors);
    });
    const unsubCustomRecipes = subscribeCustomRecipes(user.uid, setCustomRecipes);

    return () => {
      active = false;
      unsubItems();
      unsubRayons();
      unsubProduits();
      unsubNotifs();
      unsubPurchases();
      unsubWeekPlan();
      unsubCustomRecipes();
    };
  }, [authReady, user]);

  const allRayons = useMemo(() => {
    return [...SEED_RAYONS, ...customRayons].sort((a, b) => a.order - b.order);
  }, [customRayons]);

  const allProduits = useMemo(() => {
    return [...customProduits, ...SEED_PRODUITS];
  }, [customProduits]);

  const selectedStore = useMemo(() => {
    return (
      SEED_MAGASINS.find((m) => m.code === selectedStoreCode) ||
      SEED_MAGASINS[0]
    );
  }, [selectedStoreCode]);

  const activeMember = useMemo(
    () => getProfileById(activeProfile),
    [activeProfile]
  );

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => !n.readByProfiles.includes(activeProfile))
        .length,
    [notifications, activeProfile]
  );

  const cartCount = useMemo(
    () => items.filter((i) => i.checked).length,
    [items]
  );

  const currentMonthSpent = useMemo(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return purchases
      .filter((p) => p.monthKey === key)
      .reduce((sum, p) => sum + p.totalAmount, 0);
  }, [purchases]);

  const syncSnapshotIfEnabled = useCallback(
    (nextItems: ShoppingItem[]) => {
      if (!appsConfig.autoSync || !isValidAppsScriptExecUrl(appsConfig.webAppUrl)) {
        return;
      }
      pushItemsSnapshotToSheet(appsConfig, nextItems, activeMember.name).then(
        (res) => {
          if (res?.ok) {
            const updated = { ...appsConfig, lastSyncAt: new Date().toISOString() };
            saveAppsScriptConfig(updated);
            setAppsConfig(updated);
          }
        }
      );
    },
    [appsConfig, activeMember.name]
  );

  const syncPlanningIfEnabled = useCallback(
    (nextPlan: WeekMealPlan) => {
      if (!appsConfig.autoSync || !isValidAppsScriptExecUrl(appsConfig.webAppUrl)) {
        return;
      }
      pushPlanningSnapshotToSheet(appsConfig, nextPlan, activeMember.name);
    },
    [appsConfig, activeMember.name]
  );

  const handleSignIn = async () => {
    if (!landingSelectedProfile) return;
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setActiveProfile(landingSelectedProfile);
      sessionStorage.setItem(SESSION_CONFIRMED_KEY, 'true');
      setSessionProfileConfirmed(true);
      const member = getProfileById(landingSelectedProfile);
      showToast(`Bienvenue ${member.name} · liste familiale synchronisée`);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Échec de connexion Google'
      );
    }
  };

  const handleContinueAuthenticated = () => {
    if (!landingSelectedProfile) return;
    setActiveProfile(landingSelectedProfile);
    sessionStorage.setItem(SESSION_CONFIRMED_KEY, 'true');
    setSessionProfileConfirmed(true);
    const member = getProfileById(landingSelectedProfile);
    showToast(`Bienvenue ${member.name} · liste familiale affichée`);
  };

  const handleSignOut = async () => {
    sessionStorage.removeItem(SESSION_CONFIRMED_KEY);
    setSessionProfileConfirmed(false);
    setLandingSelectedProfile(null);
    await signOut(auth);
  };

  const handleSaveItemModal = async (data: {
    name: string;
    nameDerja: string;
    qty: number;
    unit: string;
    price: number;
    rayonCode: string;
    storeCode: string;
    note: string;
  }) => {
    if (!user) return;
    if (editingItem) {
      await updateShoppingItem(householdId, editingItem.id, data);
      showToast(`${data.name} mis à jour`);
      const nextList = itemsRef.current.map((it) =>
        it.id === editingItem.id ? { ...it, ...data } : it
      );
      syncSnapshotIfEnabled(nextList);
    } else {
      const newId = await addShoppingItemWithNotif(
        householdId,
        user.uid,
        activeProfile,
        activeMember.name,
        data
      );
      showToast(`${data.name} ajouté par ${activeMember.name}`);
      const newItem: ShoppingItem = {
        id: newId,
        ...data,
        checked: false,
        addedByProfile: activeProfile,
        authorUid: user.uid,
      };
      syncSnapshotIfEnabled([newItem, ...itemsRef.current]);
    }
  };

  const handleQuickAddProduct = (product: CatalogProduct) => {
    setPendingProductAdd(product);
  };

  const handleConfirmSmartProductAdd = async ({
    product,
    qty,
    selectedBrand,
    note,
  }: {
    product: CatalogProduct;
    qty: number;
    selectedBrand: string;
    note: string;
  }) => {
    if (!user) return;
    const price =
      product.promoPrice && product.promoPrice > 0
        ? product.promoPrice
        : product.avgPrice;
    const finalName = selectedBrand
      ? `${product.nameFr} (${selectedBrand})`
      : product.nameFr;
    const itemData = {
      name: finalName,
      nameDerja: product.nameDerja,
      qty,
      unit: product.unit,
      price,
      rayonCode: product.rayonCode,
      storeCode: product.storeCode || selectedStoreCode,
      note,
    };
    const newId = await addShoppingItemWithNotif(
      householdId,
      user.uid,
      activeProfile,
      activeMember.name,
      itemData
    );
    showToast(`${finalName} (×${qty}) ajouté`);
    const newItem: ShoppingItem = {
      id: newId,
      ...itemData,
      checked: false,
      addedByProfile: activeProfile,
      authorUid: user.uid,
    };
    syncSnapshotIfEnabled([newItem, ...itemsRef.current]);
  };

  const handleQuickAddCustom = async (name: string) => {
    if (!user) return;
    const itemData = {
      name,
      qty: 1,
      unit: 'pièce',
      price: 0,
      rayonCode: 'EPICERIE',
      storeCode: selectedStoreCode,
    };
    const newId = await addShoppingItemWithNotif(
      householdId,
      user.uid,
      activeProfile,
      activeMember.name,
      itemData
    );
    showToast(`${name} ajouté`);
    const newItem: ShoppingItem = {
      id: newId,
      ...itemData,
      checked: false,
      addedByProfile: activeProfile,
      authorUid: user.uid,
    };
    syncSnapshotIfEnabled([newItem, ...itemsRef.current]);
  };

  const handleToggleItem = async (item: ShoppingItem) => {
    const nextChecked = !item.checked;
    await toggleShoppingItemChecked(householdId, item.id, nextChecked);
    const nextList = itemsRef.current.map((it) =>
      it.id === item.id ? { ...it, checked: nextChecked } : it
    );
    syncSnapshotIfEnabled(nextList);
  };

  const handleChangeQty = (item: ShoppingItem, delta: number) => {
    const isFractional = ['kg', 'l'].includes(
      (item.unit || '').trim().toLowerCase()
    );
    const minQty = isFractional ? 0.5 : 1;
    const nextQty = Math.max(minQty, Math.round((item.qty + delta) * 10) / 10);
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, qty: nextQty } : x))
    );
    if (qtyTimersRef.current[item.id]) {
      clearTimeout(qtyTimersRef.current[item.id]);
    }
    qtyTimersRef.current[item.id] = setTimeout(async () => {
      await updateShoppingItem(householdId, item.id, { qty: nextQty });
      const nextList = itemsRef.current.map((it) =>
        it.id === item.id ? { ...it, qty: nextQty } : it
      );
      syncSnapshotIfEnabled(nextList);
    }, 600);
  };

  const handleDeleteItem = async (item: ShoppingItem) => {
    await deleteShoppingItem(householdId, item.id);
    showToast(`${item.name} supprimé`, item);
    const nextList = itemsRef.current.filter((it) => it.id !== item.id);
    syncSnapshotIfEnabled(nextList);
  };

  const handleUndoDeleteItem = async (item: ShoppingItem) => {
    if (!user) return;
    setToastState(null);
    const itemData = {
      name: item.name,
      nameDerja: item.nameDerja || '',
      qty: item.qty,
      unit: item.unit,
      price: item.price,
      rayonCode: item.rayonCode,
      storeCode: item.storeCode,
      note: item.note || '',
    };
    const restoredId = await addShoppingItemWithNotif(
      householdId,
      user.uid,
      activeProfile,
      activeMember.name,
      itemData
    );
    showToast(`${item.name} restauré`);
    const restored: ShoppingItem = {
      id: restoredId,
      ...itemData,
      checked: item.checked,
      addedByProfile: activeProfile,
      authorUid: user.uid,
    };
    syncSnapshotIfEnabled([restored, ...itemsRef.current]);
  };

  const handleUpdateItemPrice = async (item: ShoppingItem, nextPrice: number) => {
    const cleanPrice = Math.max(0, Math.round(nextPrice * 100) / 100);
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, price: cleanPrice } : x))
    );
    await updateShoppingItem(householdId, item.id, { price: cleanPrice });
    showToast(`Prix de ${item.name} : ${cleanPrice.toFixed(2)} ${household.currency}`);
    const nextList = itemsRef.current.map((it) =>
      it.id === item.id ? { ...it, price: cleanPrice } : it
    );
    syncSnapshotIfEnabled(nextList);
  };

  const handleCreateRayon = async (data: {
    nameFr: string;
    nameDerja: string;
    emoji: string;
    color: string;
    descriptionFr: string;
  }) => {
    if (!user) return;
    const code = await addCustomRayonWithNotif(
      householdId,
      user.uid,
      activeProfile,
      activeMember.name,
      {
        ...data,
        order: allRayons.length + 1,
      }
    );
    showToast(`Rayon « ${data.nameFr} » ajouté`);
    if (appsConfig.autoSync) {
      postToAppsScript(
        appsConfig,
        'addRayon',
        {
          rayon: {
            code,
            name_fr: data.nameFr,
            name_derja: data.nameDerja,
            emoji: data.emoji,
            color: data.color,
            description_fr: data.descriptionFr,
          },
        },
        activeMember.name
      );
    }
  };

  const handleCreateProduct = async (data: {
    nameFr: string;
    nameDerja: string;
    rayonCode: string;
    unit: string;
    avgPrice: number;
    keywords?: string;
  }) => {
    if (!user) return;
    await addCustomProduit(householdId, user.uid, data);
    showToast(`Produit « ${data.nameFr} » ajouté au catalogue`);
    if (appsConfig.autoSync) {
      postToAppsScript(
        appsConfig,
        'addProduit',
        {
          produit: {
            name_fr: data.nameFr,
            name_derja: data.nameDerja,
            rayon_code: data.rayonCode,
            unit: data.unit,
            avg_price: data.avgPrice,
            keywords: data.keywords || '',
          },
        },
        activeMember.name
      );
    }
  };

  const handleCheckout = async (checkedItems: ShoppingItem[]) => {
    if (!user) return;
    await checkoutCheckedItems(
      householdId,
      user.uid,
      activeProfile,
      activeMember.name,
      selectedStoreCode,
      checkedItems,
      household.currency
    );
    const checkedIds = new Set(checkedItems.map((i) => i.id));
    const remaining = itemsRef.current.filter((i) => !checkedIds.has(i.id));
    syncSnapshotIfEnabled(remaining);
    showToast('Achats validés et ajoutés au budget mensuel');
    setActiveTab('budget');
  };

  const handleMarkNotificationsRead = async () => {
    await markNotificationsReadForProfile(
      householdId,
      activeProfile,
      notifications
    );
  };

  const handleImportFromSheet = async (): Promise<string> => {
    if (!user) throw new Error('Non connecté');
    const resp = await fetchBootstrapFromSheet(appsConfig);
    if (!resp) {
      throw new Error("Configurez d'abord l'URL Web App /exec.");
    }

    let importedItems = 0;
    let updatedItems = 0;
    let importedRayons = 0;
    let importedProduits = 0;

    // 1. Pull custom Rayons from Sheet
    const sheetRayons = Array.isArray(resp.rayons)
      ? (resp.rayons as Record<string, unknown>[])
      : [];
    const existingRayonCodes = new Set(allRayons.map((r) => r.code));
    for (const r of sheetRayons) {
      const code = String(r.code || '').trim().toUpperCase();
      const nameFr = String(r.name_fr || '').trim();
      if (!code || !nameFr || existingRayonCodes.has(code)) continue;
      await addCustomRayonWithNotif(
        householdId,
        user.uid,
        activeProfile,
        activeMember.name,
        {
          nameFr,
          nameDerja: String(r.name_derja || ''),
          emoji: String(r.emoji || '🛒'),
          color: String(r.color || '#4A6728'),
          order: Number(r.order) || allRayons.length + 1,
          descriptionFr: String(r.description_fr || ''),
        }
      );
      existingRayonCodes.add(code);
      importedRayons++;
    }

    // 2. Pull custom Produits from Sheet
    const sheetProduits = Array.isArray(resp.produits)
      ? (resp.produits as Record<string, unknown>[])
      : [];
    const existingProduitNames = new Set(
      allProduits.map((p) => p.nameFr.toLowerCase().trim())
    );
    for (const p of sheetProduits) {
      const nameFr = String(p.name_fr || '').trim();
      if (!nameFr || existingProduitNames.has(nameFr.toLowerCase())) continue;
      await addCustomProduit(householdId, user.uid, {
        nameFr,
        nameDerja: String(p.name_derja || ''),
        rayonCode: String(p.rayon_code || 'EPICERIE'),
        unit: String(p.unit || 'pièce'),
        avgPrice: Number(p.avg_price) || 0,
        keywords: String(p.name_ar || p.keywords || p.ar || ''),
      });
      existingProduitNames.add(nameFr.toLowerCase());
      importedProduits++;
    }

    // 3. Pull & merge Shopping Items from Sheet
    const sheetItems = Array.isArray(resp.items)
      ? (resp.items as Record<string, unknown>[])
      : [];
    for (const raw of sheetItems.slice(0, 100)) {
      const rawId = String(raw.id || '').trim();
      const name = String(raw.name || '').trim();
      if (!name) continue;

      const sheetQty = Number(raw.qty) || 1;
      const sheetPrice = Number(raw.price) || 0;
      const sheetChecked =
        raw.checked === true ||
        String(raw.checked).toLowerCase() === 'true';
      const sheetNote = String(raw.note || '');
      const sheetRayon = String(raw.rayon_code || 'EPICERIE');
      const sheetStore = String(raw.store_code || selectedStoreCode);

      const match = itemsRef.current.find(
        (ex) =>
          ex.id === rawId ||
          ex.name.toLowerCase() === name.toLowerCase()
      );

      if (match) {
        if (
          match.qty !== sheetQty ||
          match.price !== sheetPrice ||
          match.checked !== sheetChecked ||
          (match.note || '') !== sheetNote
        ) {
          await updateShoppingItem(householdId, match.id, {
            qty: sheetQty,
            price: sheetPrice,
            checked: sheetChecked,
            note: sheetNote,
            rayonCode: sheetRayon,
            storeCode: sheetStore,
          });
          updatedItems++;
        }
      } else {
        await addShoppingItemWithNotif(
          householdId,
          user.uid,
          activeProfile,
          activeMember.name,
          {
            name,
            nameDerja: String(raw.name_derja || ''),
            qty: sheetQty,
            unit: String(raw.unit || 'pièce'),
            price: sheetPrice,
            rayonCode: sheetRayon,
            storeCode: sheetStore,
            note: sheetNote,
          }
        );
        importedItems++;
      }
    }

    const nextCfg = {
      ...appsConfig,
      lastSyncAt: new Date().toISOString(),
    };
    saveAppsScriptConfig(nextCfg);
    setAppsConfig(nextCfg);
    return `Sheet → App : ${importedItems} ajouté(s), ${updatedItems} mis à jour, ${importedRayons} rayon(s), ${importedProduits} produit(s).`;
  };

  const handleExportToSheet = async (): Promise<string> => {
    if (!isValidAppsScriptExecUrl(appsConfig.webAppUrl)) {
      throw new Error("Configurez d'abord l'URL Web App /exec.");
    }
    const res = await pushItemsSnapshotToSheet(
      appsConfig,
      itemsRef.current,
      activeMember.name
    );
    if (!res?.ok) {
      throw new Error(res?.error || 'Échec export vers Google Sheets');
    }
    await pushPlanningSnapshotToSheet(
      appsConfig,
      weekPlanRef.current,
      activeMember.name
    ).catch(() => null);
    const nextCfg = {
      ...appsConfig,
      lastSyncAt: new Date().toISOString(),
    };
    saveAppsScriptConfig(nextCfg);
    setAppsConfig(nextCfg);
    return `App → Sheet : ${itemsRef.current.length} article(s) et le planning synchronisés dans Google Sheets.`;
  };

  const handleBidirectionalSync = async (): Promise<string> => {
    const pullSummary = await handleImportFromSheet();
    // Wait briefly for Firestore snapshot propagation then push unified list
    await new Promise((r) => setTimeout(r, 350));
    const pushSummary = await handleExportToSheet();
    return `${pullSummary} | ${pushSummary}`;
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas-light dark:bg-canvas-dark">
        <div className="text-sm font-medium text-stone-500 dark:text-stone-400">
          Initialisation de SmartCart...
        </div>
      </div>
    );
  }

  if (!user || !sessionProfileConfirmed) {
    return (
      <AuthGate
        selectedProfile={landingSelectedProfile}
        onSelectProfile={setLandingSelectedProfile}
        onSignIn={handleSignIn}
        onContinueAuthenticated={handleContinueAuthenticated}
        onSignOut={user ? handleSignOut : undefined}
        authenticatedEmail={user?.email || null}
        error={authError}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-canvas-light dark:bg-canvas-dark text-stone-900 dark:text-stone-100 pb-24 md:pb-12">
      <HeaderNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAddModal={() => {
          setEditingItem(null);
          setItemModalOpen(true);
        }}
        cartCount={cartCount}
      />

      {!(activeTab === 'courses' && coursesViewMode === 'store') && (
        <FamilyBar
          activeProfile={activeProfile}
          onSelectProfile={setActiveProfile}
          selectedStore={selectedStoreCode}
          onSelectStore={setSelectedStoreCode}
          magasins={SEED_MAGASINS}
          unreadCount={unreadCount}
          onOpenNotifications={() => setNotifDrawerOpen(true)}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          userEmail={user.email}
          onSignOut={handleSignOut}
        />
      )}

      <OfflineIndicator />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {activeTab === 'courses' &&
              (coursesViewMode === 'store' ? (
                <InStoreView
                  items={items}
                  rayons={allRayons}
                  selectedStore={selectedStore}
                  currency={household.currency}
                  onToggleItem={handleToggleItem}
                  onUpdatePrice={handleUpdateItemPrice}
                  onGoToCart={() => setActiveTab('panier')}
                  onExitStoreMode={() => setCoursesViewMode('prep')}
                />
              ) : (
                <CoursesView
                  items={items}
                  rayons={allRayons}
                  produits={allProduits}
                  selectedStore={selectedStore}
                  currency={household.currency}
                  monthlyBudget={household.monthlyBudget}
                  monthSpent={currentMonthSpent}
                  activeProfile={activeProfile}
                  onQuickAddProduct={handleQuickAddProduct}
                  onQuickAddCustom={handleQuickAddCustom}
                  onToggleItem={handleToggleItem}
                  onChangeQty={handleChangeQty}
                  onEditItem={(it) => {
                    setEditingItem(it);
                    setItemModalOpen(true);
                  }}
                  onDeleteItem={handleDeleteItem}
                  onOpenAddModal={() => {
                    setEditingItem(null);
                    setItemModalOpen(true);
                  }}
                  onGoToCart={() => setActiveTab('panier')}
                  onEnterStoreMode={() => setCoursesViewMode('store')}
                  onOpenComparator={() => setActiveTab('comparateur')}
                  onOpenRecipes={() => setActiveTab('recettes')}
                />
              ))}

            {activeTab === 'recettes' && (
              <RecipesPlannerView
                items={items}
                produits={allProduits}
                rayons={allRayons}
                selectedStoreCode={selectedStoreCode}
                currency={household.currency}
                weekPlan={weekPlan}
                weekPlanAuthors={weekPlanAuthors}
                customRecipes={customRecipes}
                onAssignSlot={async (day: DayKey, slot: MealSlot, recipe: Recipe) => {
                  if (!user) return;
                  const nextPlan: WeekMealPlan = {
                    ...weekPlanRef.current,
                    [day]: { ...(weekPlanRef.current[day] || {}), [slot]: recipe },
                  };
                  setWeekPlan(nextPlan);
                  await saveMealPlanSlot(
                    householdId,
                    user.uid,
                    activeProfile,
                    day,
                    slot,
                    recipe
                  );
                  syncPlanningIfEnabled(nextPlan);
                }}
                onClearSlot={async (day: DayKey, slot: MealSlot) => {
                  const nextDay = { ...(weekPlanRef.current[day] || {}) };
                  delete nextDay[slot];
                  const nextPlan: WeekMealPlan = {
                    ...weekPlanRef.current,
                    [day]: nextDay,
                  };
                  setWeekPlan(nextPlan);
                  await clearMealPlanSlot(householdId, day, slot);
                  syncPlanningIfEnabled(nextPlan);
                }}
                onApplyDayPlan={async (
                  day: DayKey,
                  meals: Partial<Record<MealSlot, Recipe>>
                ) => {
                  if (!user) return;
                  const nextPlan: WeekMealPlan = {
                    ...weekPlanRef.current,
                    [day]: meals,
                  };
                  setWeekPlan(nextPlan);
                  await applyDayMealPlan(
                    householdId,
                    user.uid,
                    activeProfile,
                    day,
                    meals
                  );
                  syncPlanningIfEnabled(nextPlan);
                  showToast('Menu synchronisé avec tous les appareils de la famille');
                }}
                onSaveCustomRecipe={async (recipe: Recipe) => {
                  if (!user) return;
                  await saveCustomRecipe(householdId, user.uid, activeProfile, recipe);
                }}
                onDeleteCustomRecipe={async (recipeId: string) => {
                  await deleteCustomRecipe(householdId, recipeId);
                  showToast('Recette retirée de la bibliothèque partagée');
                }}
                onBatchAddIngredients={async (
                  entries: RecipeBatchAddEntry[],
                  sourceLabel: string
                ) => {
                  if (!user) return;
                  const { created, updatedIds } =
                    await addRecipeIngredientsBatch(
                      householdId,
                      user.uid,
                      activeProfile,
                      activeMember.name,
                      sourceLabel,
                      entries
                    );
                  const qtyMap = new Map(updatedIds.map((u) => [u.id, u.qty]));
                  const nextList = [
                    ...created,
                    ...itemsRef.current.map((it) =>
                      qtyMap.has(it.id)
                        ? { ...it, qty: qtyMap.get(it.id)! }
                        : it
                    ),
                  ];
                  syncSnapshotIfEnabled(nextList);
                  const totalCount = created.length + updatedIds.length;
                  showToast(
                    `${totalCount} ingrédient(s) ajouté(s) pour « ${sourceLabel} »`
                  );
                }}
                onGoToCourses={() => setActiveTab('courses')}
              />
            )}

            {activeTab === 'comparateur' && (
              <PriceComparatorView
                items={items}
                produits={allProduits}
                selectedStoreCode={selectedStoreCode}
                currency={household.currency}
                onSelectStore={(code) => {
                  setSelectedStoreCode(code);
                  const storeName =
                    SEED_MAGASINS.find((m) => m.code === code)?.name || code;
                  showToast(`Magasin actif : ${storeName}`);
                }}
                onApplyBestPrices={async (updates) => {
                  const updateByName = new Map(
                    updates.map((u) => [u.itemName.trim().toLowerCase(), u])
                  );
                  let updatedCount = 0;
                  const nextItems = await Promise.all(
                    itemsRef.current.map(async (it) => {
                      const match = updateByName.get(it.name.trim().toLowerCase());
                      if (!match || match.bestPrice <= 0) return it;
                      updatedCount++;
                      await updateShoppingItem(householdId, it.id, {
                        price: match.bestPrice,
                        storeCode: match.storeCode,
                      });
                      return {
                        ...it,
                        price: match.bestPrice,
                        storeCode: match.storeCode,
                      };
                    })
                  );
                  if (updatedCount > 0) {
                    setItems(nextItems);
                    syncSnapshotIfEnabled(nextItems);
                    showToast(
                      `${updatedCount} prix mis à jour avec les meilleurs tarifs`
                    );
                  } else {
                    showToast('Aucun article correspondant à mettre à jour');
                  }
                }}
                onAddComparedProduct={handleQuickAddProduct}
              />
            )}

            {activeTab === 'rayons' && (
              <RayonsCatalogView
                rayons={allRayons}
                produits={allProduits}
                currency={household.currency}
                onAddProductToList={handleQuickAddProduct}
                onCreateRayon={handleCreateRayon}
                onDeleteCustomRayon={(code) => deleteCustomRayon(householdId, code)}
                onCreateProduct={handleCreateProduct}
                onDeleteCustomProduct={(id) => deleteCustomProduit(householdId, id)}
              />
            )}

            {activeTab === 'panier' && (
              <CartView
                items={items}
                rayons={allRayons}
                selectedStore={selectedStore}
                currency={household.currency}
                activeProfile={activeProfile}
                onToggleItem={handleToggleItem}
                onChangeQty={handleChangeQty}
                onEditItem={(it) => {
                  setEditingItem(it);
                  setItemModalOpen(true);
                }}
                onDeleteItem={handleDeleteItem}
                onCheckout={handleCheckout}
                onGoToCourses={() => setActiveTab('courses')}
              />
            )}

            {activeTab === 'budget' && (
              <BudgetAnalyticsView
                purchases={purchases}
                rayons={allRayons}
                currency={household.currency}
                monthlyBudget={household.monthlyBudget}
                onUpdateBudget={async (newBudget) => {
                  await updateHouseholdSettings(householdId, {
                    monthlyBudget: newBudget,
                  });
                  setHousehold((h) => ({ ...h, monthlyBudget: newBudget }));
                  showToast('Budget mensuel mis à jour');
                }}
                onResetPurchases={async (purchaseIds, scopeLabel) => {
                  await resetPurchases(householdId, purchaseIds);
                  showToast(`Dépenses réinitialisées (${scopeLabel})`);
                }}
                onDeletePurchase={async (purchaseId) => {
                  await deletePurchaseRecord(householdId, purchaseId);
                  showToast('Ticket supprimé des dépenses');
                }}
              />
            )}

            {activeTab === 'sync' && (
              <SyncSettingsView
                config={appsConfig}
                onUpdateConfig={setAppsConfig}
                onImportFromSheet={handleImportFromSheet}
                onExportToSheet={handleExportToSheet}
                onBidirectionalSync={handleBidirectionalSync}
                household={household}
                magasins={SEED_MAGASINS}
                onSaveHousehold={async (updates) => {
                  await updateHouseholdSettings(householdId, updates);
                  setHousehold((prev) => ({ ...prev, ...updates }));
                  if (updates.defaultStore) setSelectedStoreCode(updates.defaultStore);
                }}
                itemsCount={items.length}
                customRayonsCount={customRayons.length}
                customProduitsCount={customProduits.length}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <ItemFormModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        editingItem={editingItem}
        rayons={allRayons}
        produits={allProduits}
        magasins={SEED_MAGASINS}
        defaultStore={selectedStoreCode}
        currency={household.currency}
        onSave={handleSaveItemModal}
      />

      <SmartProductAddModal
        product={pendingProductAdd}
        allProduits={allProduits}
        rayons={allRayons}
        selectedStore={selectedStore}
        existingItems={items}
        currency={household.currency}
        onClose={() => setPendingProductAdd(null)}
        onConfirm={handleConfirmSmartProductAdd}
      />

      <NotificationDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        notifications={notifications}
        activeProfile={activeProfile}
        onMarkAllRead={handleMarkNotificationsRead}
      />

      {/* Ephemeral Toast Feedback with Undo Support */}
      <AnimatePresence>
        {toastState && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-800 border border-stone-700/60 text-white text-xs font-semibold shadow-xl flex items-center gap-3 whitespace-nowrap"
          >
            <span>{toastState.message}</span>
            {toastState.undoItem && (
              <button
                type="button"
                onClick={() => handleUndoDeleteItem(toastState.undoItem!)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-olive-600 hover:bg-olive-500 text-white text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
