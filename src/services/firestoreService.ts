import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { createEmptyWeekPlan } from '../data/recipesLibrary';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CatalogProduct,
  DayKey,
  FamilyNotification,
  HouseholdSettings,
  MealSlot,
  NotificationType,
  ProfileId,
  PurchaseItemSummary,
  PurchaseRecord,
  Rayon,
  Recipe,
  ShoppingItem,
  WeekMealPlan,
} from '../types';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export async function ensureHouseholdExists(
  uid: string,
  displayName?: string | null
): Promise<HouseholdSettings> {
  const path = `households/${uid}`;
  const ref = doc(db, 'households', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerUid: String(data.ownerUid || uid),
        name: String(data.name || 'Famille Chabouha'),
        currency: (data.currency as HouseholdSettings['currency']) || 'TND',
        monthlyBudget: Number(data.monthlyBudget) || 1200,
        defaultStore: String(data.defaultStore || 'CARREFOUR_MARKET'),
      };
    }

    const initial: HouseholdSettings = {
      ownerUid: uid,
      name: displayName ? `Foyer ${displayName.split(' ')[0]}` : 'Famille Chabouha',
      currency: 'TND',
      monthlyBudget: 1200,
      defaultStore: 'CARREFOUR_MARKET',
    };

    await setDoc(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return initial;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateHouseholdSettings(
  householdId: string,
  updates: Partial<Pick<HouseholdSettings, 'name' | 'currency' | 'monthlyBudget' | 'defaultStore'>>
): Promise<void> {
  const path = `households/${householdId}`;
  try {
    const clean: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.name !== undefined) clean.name = updates.name.trim().slice(0, 60) || 'Ma Famille';
    if (updates.currency !== undefined) clean.currency = updates.currency;
    if (updates.monthlyBudget !== undefined) {
      clean.monthlyBudget = Math.max(0, Math.min(100000, Number(updates.monthlyBudget) || 0));
    }
    if (updates.defaultStore !== undefined) {
      clean.defaultStore = updates.defaultStore.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50);
    }
    await updateDoc(doc(db, 'households', householdId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeShoppingItems(
  householdId: string,
  onData: (items: ShoppingItem[]) => void
): Unsubscribe {
  const path = `households/${householdId}/items`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: ShoppingItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          nameDerja: data.nameDerja ? String(data.nameDerja) : undefined,
          qty: Number(data.qty) || 1,
          unit: String(data.unit || 'pièce'),
          price: Number(data.price) || 0,
          rayonCode: String(data.rayonCode || 'EPICERIE'),
          storeCode: String(data.storeCode || 'CARREFOUR_MARKET'),
          checked: Boolean(data.checked),
          note: data.note ? String(data.note) : undefined,
          addedByProfile: (data.addedByProfile as ProfileId) || 'papa_mahmoud',
          authorUid: String(data.authorUid || ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeCustomRayons(
  householdId: string,
  onData: (rayons: Rayon[]) => void
): Unsubscribe {
  const path = `households/${householdId}/customRayons`;
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: Rayon[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          code: String(data.code || d.id),
          nameFr: String(data.nameFr || ''),
          nameDerja: String(data.nameDerja || ''),
          emoji: String(data.emoji || '🛒'),
          order: Number(data.order) || 50,
          color: String(data.color || '#4A6728'),
          keywords: '',
          descriptionFr: String(data.descriptionFr || ''),
          isCustom: true,
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeCustomProduits(
  householdId: string,
  onData: (produits: CatalogProduct[]) => void
): Unsubscribe {
  const path = `households/${householdId}/customProduits`;
  const q = query(collection(db, path), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: CatalogProduct[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nameFr: String(data.nameFr || ''),
          nameDerja: String(data.nameDerja || ''),
          rayonCode: String(data.rayonCode || 'EPICERIE'),
          unit: String(data.unit || 'pièce'),
          avgPrice: Number(data.avgPrice) || 0,
          keywords: String(data.keywords || ''),
          isCustom: true,
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribeNotifications(
  householdId: string,
  onData: (notifs: FamilyNotification[]) => void
): Unsubscribe {
  const path = `households/${householdId}/notifications`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: FamilyNotification[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          message: String(data.message || ''),
          type: (data.type as NotificationType) || 'item_added',
          actorProfile: (data.actorProfile as ProfileId) || 'papa_mahmoud',
          readByProfiles: Array.isArray(data.readByProfiles)
            ? (data.readByProfiles.slice(0, 4) as ProfileId[])
            : [],
          authorUid: String(data.authorUid || ''),
          createdAtMs: toMs(data.createdAt),
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export function subscribePurchases(
  householdId: string,
  onData: (purchases: PurchaseRecord[]) => void
): Unsubscribe {
  const path = `households/${householdId}/purchases`;
  const q = query(collection(db, path), orderBy('purchasedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: PurchaseRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          profileId: (data.profileId as ProfileId) || 'papa_mahmoud',
          storeCode: String(data.storeCode || 'CARREFOUR_MARKET'),
          totalAmount: Number(data.totalAmount) || 0,
          itemCount: Number(data.itemCount) || 0,
          monthKey: String(data.monthKey || ''),
          categoryTotals: (data.categoryTotals as Record<string, number>) || {},
          itemsSummary: Array.isArray(data.itemsSummary)
            ? (data.itemsSummary as PurchaseItemSummary[])
            : [],
          authorUid: String(data.authorUid || ''),
          purchasedAtMs: toMs(data.purchasedAt),
        };
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function addShoppingItemWithNotif(
  householdId: string,
  uid: string,
  actorProfile: ProfileId,
  actorName: string,
  item: {
    name: string;
    nameDerja?: string;
    qty: number;
    unit: string;
    price: number;
    rayonCode: string;
    storeCode: string;
    note?: string;
  }
): Promise<string> {
  const itemId = makeSafeId('it');
  const notifId = makeSafeId('nf');
  const path = `households/${householdId}/items/${itemId}`;
  try {
    const batch = writeBatch(db);
    const cleanName = item.name.trim().slice(0, 120);
    const cleanRayon = item.rayonCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50) || 'EPICERIE';
    const cleanStore = item.storeCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50) || 'CARREFOUR_MARKET';

    const itemPayload: Record<string, unknown> = {
      name: cleanName,
      qty: Math.max(0.1, Math.min(9999, Number(item.qty) || 1)),
      unit: (item.unit || 'pièce').trim().slice(0, 30),
      price: Math.max(0, Math.min(99999, Number(item.price) || 0)),
      rayonCode: cleanRayon,
      storeCode: cleanStore,
      checked: false,
      addedByProfile: actorProfile,
      authorUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.nameDerja?.trim()) {
      itemPayload.nameDerja = item.nameDerja.trim().slice(0, 120);
    }
    if (item.note?.trim()) {
      itemPayload.note = item.note.trim().slice(0, 300);
    }

    batch.set(doc(db, 'households', householdId, 'items', itemId), itemPayload);
    batch.set(doc(db, 'households', householdId, 'notifications', notifId), {
      title: 'Nouvel article ajouté',
      message: `${actorName} a ajouté ${cleanName} (${itemPayload.qty} ${itemPayload.unit}).`,
      type: 'item_added',
      actorProfile,
      readByProfiles: [actorProfile],
      authorUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return itemId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateShoppingItem(
  householdId: string,
  itemId: string,
  updates: Partial<Pick<ShoppingItem, 'name' | 'nameDerja' | 'qty' | 'unit' | 'price' | 'rayonCode' | 'storeCode' | 'checked' | 'note'>>
): Promise<void> {
  const path = `households/${householdId}/items/${itemId}`;
  try {
    const clean: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.name !== undefined) clean.name = updates.name.trim().slice(0, 120);
    if (updates.nameDerja !== undefined) clean.nameDerja = updates.nameDerja.trim().slice(0, 120);
    if (updates.qty !== undefined) clean.qty = Math.max(0.1, Math.min(9999, Number(updates.qty) || 1));
    if (updates.unit !== undefined) clean.unit = updates.unit.trim().slice(0, 30) || 'pièce';
    if (updates.price !== undefined) clean.price = Math.max(0, Math.min(99999, Number(updates.price) || 0));
    if (updates.rayonCode !== undefined) {
      clean.rayonCode = updates.rayonCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50);
    }
    if (updates.storeCode !== undefined) {
      clean.storeCode = updates.storeCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50);
    }
    if (updates.checked !== undefined) clean.checked = Boolean(updates.checked);
    if (updates.note !== undefined) clean.note = updates.note.trim().slice(0, 300);

    await updateDoc(doc(db, 'households', householdId, 'items', itemId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleShoppingItemChecked(
  householdId: string,
  itemId: string,
  checked: boolean
): Promise<void> {
  const path = `households/${householdId}/items/${itemId}`;
  try {
    await updateDoc(doc(db, 'households', householdId, 'items', itemId), {
      checked: Boolean(checked),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteShoppingItem(
  householdId: string,
  itemId: string
): Promise<void> {
  const path = `households/${householdId}/items/${itemId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'items', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addCustomRayonWithNotif(
  householdId: string,
  uid: string,
  actorProfile: ProfileId,
  actorName: string,
  rayon: {
    nameFr: string;
    nameDerja?: string;
    emoji: string;
    color: string;
    order: number;
    descriptionFr?: string;
  }
): Promise<string> {
  const rawCode = rayon.nameFr
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  const code = `${rawCode || 'RAYON'}_${Math.floor(10 + Math.random() * 89)}`;
  const notifId = makeSafeId('nf');
  const path = `households/${householdId}/customRayons/${code}`;

  try {
    const batch = writeBatch(db);
    const payload: Record<string, unknown> = {
      code,
      nameFr: rayon.nameFr.trim().slice(0, 80),
      emoji: (rayon.emoji || '🛒').slice(0, 12),
      color: (rayon.color || '#4A6728').slice(0, 20),
      order: Math.max(1, Math.min(999, Number(rayon.order) || 40)),
      authorUid: uid,
      createdAt: serverTimestamp(),
    };
    if (rayon.nameDerja?.trim()) payload.nameDerja = rayon.nameDerja.trim().slice(0, 80);
    if (rayon.descriptionFr?.trim()) payload.descriptionFr = rayon.descriptionFr.trim().slice(0, 160);

    batch.set(doc(db, 'households', householdId, 'customRayons', code), payload);
    batch.set(doc(db, 'households', householdId, 'notifications', notifId), {
      title: 'Nouveau rayon créé',
      message: `${actorName} a enrichi le catalogue avec le rayon « ${payload.nameFr} ».`,
      type: 'rayon_added',
      actorProfile,
      readByProfiles: [actorProfile],
      authorUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCustomRayon(householdId: string, code: string): Promise<void> {
  const path = `households/${householdId}/customRayons/${code}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'customRayons', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addCustomProduit(
  householdId: string,
  uid: string,
  produit: {
    nameFr: string;
    nameDerja?: string;
    rayonCode: string;
    unit: string;
    avgPrice: number;
    keywords?: string;
  }
): Promise<string> {
  const id = makeSafeId('prd');
  const path = `households/${householdId}/customProduits/${id}`;
  try {
    const payload: Record<string, unknown> = {
      nameFr: produit.nameFr.trim().slice(0, 120),
      rayonCode: produit.rayonCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50) || 'EPICERIE',
      unit: (produit.unit || 'pièce').trim().slice(0, 30),
      avgPrice: Math.max(0, Math.min(99999, Number(produit.avgPrice) || 0)),
      authorUid: uid,
      createdAt: serverTimestamp(),
    };
    if (produit.nameDerja?.trim()) payload.nameDerja = produit.nameDerja.trim().slice(0, 120);
    if (produit.keywords?.trim()) payload.keywords = produit.keywords.trim().slice(0, 200);
    await setDoc(doc(db, 'households', householdId, 'customProduits', id), payload);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCustomProduit(householdId: string, id: string): Promise<void> {
  const path = `households/${householdId}/customProduits/${id}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'customProduits', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function checkoutCheckedItems(
  householdId: string,
  uid: string,
  profileId: ProfileId,
  profileName: string,
  storeCode: string,
  checkedItems: ShoppingItem[],
  currency: string
): Promise<void> {
  if (checkedItems.length === 0) return;
  const purchaseId = makeSafeId('pur');
  const notifId = makeSafeId('nf');
  const path = `households/${householdId}/purchases/${purchaseId}`;

  try {
    const batch = writeBatch(db);
    const limitedItems = checkedItems.slice(0, 60);
    const categoryTotals: Record<string, number> = {};
    let totalAmount = 0;

    const itemsSummary: PurchaseItemSummary[] = limitedItems.map((it) => {
      const lineTotal = Math.round(it.price * it.qty * 1000) / 1000;
      totalAmount += lineTotal;
      categoryTotals[it.rayonCode] =
        Math.round(((categoryTotals[it.rayonCode] || 0) + lineTotal) * 1000) / 1000;
      return {
        name: it.name.slice(0, 80),
        qty: it.qty,
        unit: it.unit,
        price: it.price,
        rayonCode: it.rayonCode,
      };
    });

    totalAmount = Math.round(totalAmount * 1000) / 1000;
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    batch.set(doc(db, 'households', householdId, 'purchases', purchaseId), {
      profileId,
      storeCode: storeCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50) || 'CARREFOUR_MARKET',
      totalAmount,
      itemCount: limitedItems.length,
      monthKey,
      categoryTotals,
      itemsSummary,
      authorUid: uid,
      purchasedAt: serverTimestamp(),
    });

    checkedItems.forEach((it) => {
      batch.delete(doc(db, 'households', householdId, 'items', it.id));
    });

    batch.set(doc(db, 'households', householdId, 'notifications', notifId), {
      title: 'Courses validées en caisse',
      message: `${profileName} a clôturé ${checkedItems.length} article(s) pour ${totalAmount.toFixed(2)} ${currency}.`,
      type: 'checkout',
      actorProfile: profileId,
      readByProfiles: [profileId],
      authorUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function markNotificationsReadForProfile(
  householdId: string,
  profileId: ProfileId,
  notifications: FamilyNotification[]
): Promise<void> {
  const unread = notifications.filter((n) => !n.readByProfiles.includes(profileId));
  if (unread.length === 0) return;

  const path = `households/${householdId}/notifications`;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 25).forEach((n) => {
      const nextRead = Array.from(new Set([...n.readByProfiles, profileId])).slice(0, 4);
      batch.update(doc(db, 'households', householdId, 'notifications', n.id), {
        readByProfiles: nextRead,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePurchaseRecord(
  householdId: string,
  purchaseId: string
): Promise<void> {
  const path = `households/${householdId}/purchases/${purchaseId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'purchases', purchaseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function resetPurchases(
  householdId: string,
  purchaseIds: string[]
): Promise<void> {
  if (purchaseIds.length === 0) return;
  const path = `households/${householdId}/purchases`;
  try {
    // Process in chunks of 400 to stay safely below Firestore 500-op batch ceiling
    for (let i = 0; i < purchaseIds.length; i += 400) {
      const chunk = purchaseIds.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        batch.delete(doc(db, 'households', householdId, 'purchases', id));
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface RecipeBatchAddEntry {
  action: 'create' | 'increment';
  existingItemId?: string;
  newQtyTotal?: number;
  name: string;
  nameDerja?: string;
  qty: number;
  unit: string;
  price: number;
  rayonCode: string;
  storeCode: string;
  note?: string;
}

export async function addRecipeIngredientsBatch(
  householdId: string,
  uid: string,
  actorProfile: ProfileId,
  actorName: string,
  sourceLabel: string,
  entries: RecipeBatchAddEntry[]
): Promise<{ created: ShoppingItem[]; updatedIds: Array<{ id: string; qty: number }> }> {
  if (entries.length === 0) return { created: [], updatedIds: [] };
  const limited = entries.slice(0, 60);
  const created: ShoppingItem[] = [];
  const updatedIds: Array<{ id: string; qty: number }> = [];
  const path = `households/${householdId}/items`;

  try {
    const batch = writeBatch(db);

    for (const entry of limited) {
      if (entry.action === 'increment' && entry.existingItemId && entry.newQtyTotal !== undefined) {
        const cleanQty = Math.max(0.1, Math.min(9999, Math.round(entry.newQtyTotal * 10) / 10));
        const updatePayload: Record<string, unknown> = {
          qty: cleanQty,
          updatedAt: serverTimestamp(),
        };
        if (entry.note?.trim()) {
          updatePayload.note = entry.note.trim().slice(0, 300);
        }
        batch.update(doc(db, 'households', householdId, 'items', entry.existingItemId), updatePayload);
        updatedIds.push({ id: entry.existingItemId, qty: cleanQty });
      } else {
        const itemId = makeSafeId('it');
        const cleanName = entry.name.trim().slice(0, 120) || 'Article recette';
        const cleanQty = Math.max(0.1, Math.min(9999, Math.round((Number(entry.qty) || 1) * 10) / 10));
        const cleanUnit = (entry.unit || 'pièce').trim().slice(0, 30) || 'pièce';
        const cleanPrice = Math.max(0, Math.min(99999, Math.round((Number(entry.price) || 0) * 100) / 100));
        const cleanRayon =
          entry.rayonCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50) || 'EPICERIE';
        const cleanStore =
          entry.storeCode.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 50) || 'CARREFOUR_MARKET';

        const itemPayload: Record<string, unknown> = {
          name: cleanName,
          qty: cleanQty,
          unit: cleanUnit,
          price: cleanPrice,
          rayonCode: cleanRayon,
          storeCode: cleanStore,
          checked: false,
          addedByProfile: actorProfile,
          authorUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (entry.nameDerja?.trim()) {
          itemPayload.nameDerja = entry.nameDerja.trim().slice(0, 120);
        }
        if (entry.note?.trim()) {
          itemPayload.note = entry.note.trim().slice(0, 300);
        }

        batch.set(doc(db, 'households', householdId, 'items', itemId), itemPayload);
        created.push({
          id: itemId,
          name: cleanName,
          nameDerja: entry.nameDerja?.trim() || undefined,
          qty: cleanQty,
          unit: cleanUnit,
          price: cleanPrice,
          rayonCode: cleanRayon,
          storeCode: cleanStore,
          checked: false,
          note: entry.note?.trim() || undefined,
          addedByProfile: actorProfile,
          authorUid: uid,
        });
      }
    }

    const totalTouched = created.length + updatedIds.length;
    if (totalTouched > 0) {
      const notifId = makeSafeId('nf');
      const cleanLabel = sourceLabel.trim().slice(0, 80) || 'Recette';
      batch.set(doc(db, 'households', householdId, 'notifications', notifId), {
        title: 'Ingrédients ajoutés depuis Recettes',
        message: `${actorName} a ajouté/mis à jour ${totalTouched} article(s) pour « ${cleanLabel} ».`.slice(0, 280),
        type: 'item_added',
        actorProfile,
        readByProfiles: [actorProfile],
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { created, updatedIds };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

const VALID_DAYS: DayKey[] = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
];
const VALID_SLOTS: MealSlot[] = ['petit_dejeuner', 'dejeuner', 'diner', 'dessert'];
const VALID_CUISINES = new Set([
  'tunisienne',
  'marocaine',
  'asiatique',
  'francaise',
  'turque',
]);

function sanitizeRecipeForFirestore(recipe: Recipe): Recipe {
  const safeId =
    String(recipe.id || makeSafeId('rec'))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 128) || makeSafeId('rec');

  const safeSlot: MealSlot = VALID_SLOTS.includes(recipe.mealSlot)
    ? recipe.mealSlot
    : 'dejeuner';

  const safeCuisine = VALID_CUISINES.has(recipe.cuisine)
    ? recipe.cuisine
    : 'tunisienne';

  const rawIngredients = Array.isArray(recipe.ingredients)
    ? recipe.ingredients.slice(0, 35)
    : [];
  const safeIngredients =
    rawIngredients.length > 0
      ? rawIngredients.map((ing) => {
          const item: Record<string, unknown> = {
            name: String(ing.name || 'Ingrédient').trim().slice(0, 120) || 'Ingrédient',
            qty: Math.max(0.1, Math.min(9999, Number(ing.qty) || 1)),
            unit: String(ing.unit || 'pièce').trim().slice(0, 30) || 'pièce',
            rayonCode:
              String(ing.rayonCode || 'EPICERIE')
                .toUpperCase()
                .replace(/[^A-Z0-9_]/g, '')
                .slice(0, 50) || 'EPICERIE',
          };
          if (ing.nameDerja?.trim()) {
            item.nameDerja = ing.nameDerja.trim().slice(0, 120);
          }
          if (
            typeof ing.estimatedPrice === 'number' &&
            Number.isFinite(ing.estimatedPrice) &&
            ing.estimatedPrice >= 0
          ) {
            item.estimatedPrice = Math.min(99999, Math.round(ing.estimatedPrice * 100) / 100);
          }
          if (typeof ing.essential === 'boolean') {
            item.essential = ing.essential;
          }
          return item;
        })
      : [{ name: 'Ingrédient principal', qty: 1, unit: 'pièce', rayonCode: 'EPICERIE' }];

  const rawSteps = Array.isArray(recipe.steps) ? recipe.steps.slice(0, 25) : [];
  const safeSteps =
    rawSteps.length > 0
      ? rawSteps.map((s) => String(s || '').trim().slice(0, 500)).filter(Boolean)
      : ['Préparer et servir chaud.'];

  const clean: Record<string, unknown> = {
    id: safeId,
    title: String(recipe.title || 'Recette maison').trim().slice(0, 120) || 'Recette maison',
    subtitle: String(recipe.subtitle || '').trim().slice(0, 240),
    mealSlot: safeSlot,
    cuisine: safeCuisine,
    prepMinutes: Math.max(0, Math.min(600, Math.round(Number(recipe.prepMinutes) || 0))),
    cookMinutes: Math.max(0, Math.min(600, Math.round(Number(recipe.cookMinutes) || 0))),
    isExpress: Boolean(recipe.isExpress),
    servings: Math.max(1, Math.min(24, Math.round(Number(recipe.servings) || 4))),
    difficulty: recipe.difficulty === 'Moyen' ? 'Moyen' : 'Facile',
    ingredients: safeIngredients,
    steps: safeSteps.length > 0 ? safeSteps : ['Préparer et servir chaud.'],
    culinaryTip: String(recipe.culinaryTip || '').trim().slice(0, 400),
  };

  if (typeof recipe.isAiGenerated === 'boolean') {
    clean.isAiGenerated = recipe.isAiGenerated;
  }
  if (
    typeof recipe.estimatedCostTnd === 'number' &&
    Number.isFinite(recipe.estimatedCostTnd) &&
    recipe.estimatedCostTnd >= 0
  ) {
    clean.estimatedCostTnd = Math.min(10000, Math.round(recipe.estimatedCostTnd * 100) / 100);
  }

  return clean as unknown as Recipe;
}

export type WeekPlanAuthors = Partial<Record<DayKey, Partial<Record<MealSlot, ProfileId>>>>;

export function subscribeWeekMealPlan(
  householdId: string,
  onData: (plan: WeekMealPlan, authors: WeekPlanAuthors) => void
): Unsubscribe {
  const path = `households/${householdId}/mealPlanSlots`;
  const q = query(collection(db, path), limit(32));
  return onSnapshot(
    q,
    (snap) => {
      const nextPlan = createEmptyWeekPlan();
      const nextAuthors: WeekPlanAuthors = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        const day = data.day as DayKey;
        const slot = data.mealSlot as MealSlot;
        if (!VALID_DAYS.includes(day) || !VALID_SLOTS.includes(slot)) return;
        if (!data.recipe || typeof data.recipe !== 'object') return;
        nextPlan[day] = {
          ...nextPlan[day],
          [slot]: data.recipe as Recipe,
        };
        if (data.updatedByProfile) {
          nextAuthors[day] = {
            ...(nextAuthors[day] || {}),
            [slot]: data.updatedByProfile as ProfileId,
          };
        }
      });
      onData(nextPlan, nextAuthors);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function saveMealPlanSlot(
  householdId: string,
  uid: string,
  profileId: ProfileId,
  day: DayKey,
  mealSlot: MealSlot,
  recipe: Recipe
): Promise<void> {
  const slotId = `${day}_${mealSlot}`;
  const path = `households/${householdId}/mealPlanSlots/${slotId}`;
  const ref = doc(db, 'households', householdId, 'mealPlanSlots', slotId);
  try {
    const cleanRecipe = sanitizeRecipeForFirestore(recipe);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        recipe: cleanRecipe,
        updatedByProfile: profileId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        day,
        mealSlot,
        recipe: cleanRecipe,
        updatedByProfile: profileId,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function clearMealPlanSlot(
  householdId: string,
  day: DayKey,
  mealSlot: MealSlot
): Promise<void> {
  const slotId = `${day}_${mealSlot}`;
  const path = `households/${householdId}/mealPlanSlots/${slotId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'mealPlanSlots', slotId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function applyDayMealPlan(
  householdId: string,
  uid: string,
  profileId: ProfileId,
  day: DayKey,
  meals: Partial<Record<MealSlot, Recipe>>
): Promise<void> {
  const path = `households/${householdId}/mealPlanSlots`;
  try {
    const refs = VALID_SLOTS.map((slot) =>
      doc(db, 'households', householdId, 'mealPlanSlots', `${day}_${slot}`)
    );
    const snaps = await Promise.all(refs.map((r) => getDoc(r)));
    const batch = writeBatch(db);

    VALID_SLOTS.forEach((slot, idx) => {
      const ref = refs[idx];
      const snap = snaps[idx];
      const targetRecipe = meals[slot];

      if (targetRecipe) {
        const cleanRecipe = sanitizeRecipeForFirestore(targetRecipe);
        if (snap.exists()) {
          batch.update(ref, {
            recipe: cleanRecipe,
            updatedByProfile: profileId,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            day,
            mealSlot: slot,
            recipe: cleanRecipe,
            updatedByProfile: profileId,
            authorUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (snap.exists()) {
        batch.delete(ref);
      }
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeCustomRecipes(
  householdId: string,
  onData: (recipes: Recipe[]) => void
): Unsubscribe {
  const path = `households/${householdId}/customRecipes`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: Recipe[] = snap.docs
        .map((d) => {
          const data = d.data();
          return data.recipe as Recipe | undefined;
        })
        .filter((r): r is Recipe => Boolean(r && r.title));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function saveCustomRecipe(
  householdId: string,
  uid: string,
  profileId: ProfileId,
  recipe: Recipe
): Promise<void> {
  const cleanRecipe = sanitizeRecipeForFirestore(recipe);
  const recipeId = cleanRecipe.id;
  const path = `households/${householdId}/customRecipes/${recipeId}`;
  const ref = doc(db, 'households', householdId, 'customRecipes', recipeId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        recipe: cleanRecipe,
        addedByProfile: profileId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        recipe: cleanRecipe,
        addedByProfile: profileId,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCustomRecipe(
  householdId: string,
  recipeId: string
): Promise<void> {
  const safeId = recipeId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `households/${householdId}/customRecipes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'households', householdId, 'customRecipes', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

