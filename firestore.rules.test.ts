// Security Rules Verification Suite (Phase 0 TDD - Dirty Dozen)
// Validates that all adversarial payloads violate the Eight Pillars and are rejected.

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read',
    targetPath: '/households/uid1/items/item1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'isSignedIn() requires request.auth != null',
  },
  {
    id: 2,
    name: 'Unverified email write',
    targetPath: '/households/uid1/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isSignedIn() enforces request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Cross-household access by outsider',
    targetPath: '/households/uid1/items/item1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'isHouseholdMember() verifies uid == householdId or authMembers doc exists',
  },
  {
    id: 4,
    name: 'Shadow field injection (isAdmin: true)',
    targetPath: '/households/uid1/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidShoppingItem() enforces keys().hasOnly(...)',
  },
  {
    id: 5,
    name: 'Identity spoofing (forged authorUid)',
    targetPath: '/households/uid1/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'create rule enforces incoming().authorUid == request.auth.uid',
  },
  {
    id: 6,
    name: 'Client-forged timestamp',
    targetPath: '/households/uid1/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'create rule enforces incoming().createdAt == request.time',
  },
  {
    id: 7,
    name: 'ID poisoning (>128 chars or bad characters)',
    targetPath: '/households/uid1/items/' + 'a'.repeat(140),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId() restricts id size <= 128 and regex ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 8,
    name: 'Oversized name/note string',
    targetPath: '/households/uid1/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidShoppingItem() enforces name <= 120 and note <= 300',
  },
  {
    id: 9,
    name: 'Invalid family profile enum',
    targetPath: '/households/uid1/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidProfile() restricts to papa_mahmoud, maman_darine, douaa, malek',
  },
  {
    id: 10,
    name: 'Unbounded readByProfiles array',
    targetPath: '/households/uid1/notifications/n1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidNotification() enforces readByProfiles.size() <= 4',
  },
  {
    id: 11,
    name: 'Immutable authorUid mutation on update',
    targetPath: '/households/uid1/items/item1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'update rule enforces affectedKeys().hasOnly(...) and authorUid == existing().authorUid',
  },
  {
    id: 12,
    name: 'Tampering with finalized PurchaseRecord',
    targetPath: '/households/uid1/purchases/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'purchases update is explicitly denied (allow update: if false;)',
  },
  {
    id: 13,
    name: 'Unbounded ingredients or shadow field in mealPlanSlots recipe map',
    targetPath: '/households/uid1/mealPlanSlots/dimanche_dejeuner',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidRecipeData() enforces keys().hasOnly(...) and ingredients.size() <= 35',
  },
  {
    id: 14,
    name: 'Cross-household access to shared customRecipes',
    targetPath: '/households/uid1/customRecipes/rec_1',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'isHouseholdMember() restricts mealPlanSlots and customRecipes to household members',
  },
];
