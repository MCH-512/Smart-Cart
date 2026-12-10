# SmartCart AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Authenticated & Verified Access Only**: Unauthenticated requests or unverified emails (`email_verified != true`) are denied across all household documents and subcollections.
2. **Master Gate Household Isolation**: Every subcollection under `/households/{householdId}/*` enforces membership via `householdId == request.auth.uid || exists(/databases/$(database)/documents/households/$(householdId)/authMembers/$(request.auth.uid))`.
3. **Immutable Ownership & Timestamps**: `ownerUid`, `authorUid`, `createdAt`, and `purchasedAt` are immutable once written; `createdAt`/`updatedAt`/`purchasedAt` must equal `request.time`.
4. **Strict Payload & Path Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string has explicit `.size()` bounds matching `firebase-blueprint.json`, and every `create`/`update` enforces `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.
5. **Quota & Array Protection**: Arrays (`readByProfiles <= 4`, `itemsSummary <= 60`, `recipe.ingredients <= 35`, `recipe.steps <= 25`) are strictly bounded to protect Spark Free Tier quotas.
6. **Shared Meal Planning Integrity**: `/mealPlanSlots/{slotId}` and `/customRecipes/{recipeId}` validate nested `recipe` maps (`keys().hasOnly(...)`, bounded strings, valid `mealSlot` and `cuisine` enums), preserve immutable `day`/`mealSlot`/`authorUid`/`createdAt`, and only allow updates from verified household members.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read on `/households/uid1/items/item1` -> `PERMISSION_DENIED`.
2. Unverified email user writing to `/households/uid1/items/item1` -> `PERMISSION_DENIED`.
3. Cross-household read/write by non-member `uid2` on `/households/uid1/items/item1` -> `PERMISSION_DENIED`.
4. Shadow field injection (`isAdmin: true` or `extraField: 1`) on `ShoppingItem` create -> `PERMISSION_DENIED`.
5. Identity spoofing (`authorUid: "someone_else"`) on `ShoppingItem` create -> `PERMISSION_DENIED`.
6. Client-forged timestamp (`createdAt: "2020-01-01"`) instead of `request.time` -> `PERMISSION_DENIED`.
7. ID poisoning (`itemId` > 128 chars or containing invalid symbols) -> `PERMISSION_DENIED`.
8. Oversized string (`name` > 120 chars or `note` > 300 chars) on `ShoppingItem` -> `PERMISSION_DENIED`.
9. Invalid profile ID (`addedByProfile: "hacker"`) outside `['papa_mahmoud','maman_darine','douaa','malek']` -> `PERMISSION_DENIED`.
10. Unbounded notification array (`readByProfiles` size > 4) -> `PERMISSION_DENIED`.
11. Immutable field mutation (`authorUid` or `createdAt` modified on `ShoppingItem` update) -> `PERMISSION_DENIED`.
12. Modifying a terminal `PurchaseRecord` after creation (`update` on `/purchases/{id}`) -> `PERMISSION_DENIED`.
13. Unbounded or malformed `recipe.ingredients` (`> 35` or shadow field in `recipe`) on `/mealPlanSlots/{slotId}` -> `PERMISSION_DENIED`.
14. Cross-household read/write on `/households/uid1/mealPlanSlots/dimanche_dejeuner` or `/customRecipes/r1` -> `PERMISSION_DENIED`.
