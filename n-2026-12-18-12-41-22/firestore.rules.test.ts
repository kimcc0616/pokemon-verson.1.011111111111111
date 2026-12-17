/**
 * Security Rules Behavioral Test Cases (Reference Specification)
 *
 * 1. Unauthenticated user attempts to read/write `/users/uid1/saveSlots/1` -> DENIED.
 * 2. Authenticated user `uid2` attempts to read/write/delete `/users/uid1/saveSlots/1` -> DENIED.
 * 3. Unverified email user `uid1` attempts to read/write `/users/uid1/saveSlots/1` -> DENIED.
 * 4. Verified owner `uid1` reads `/users/uid1/saveSlots/1` -> ALLOWED.
 * 5. Verified owner `uid1` creates `/users/uid1/saveSlots/1` with valid SaveSlot payload (`ownerId: 'uid1'`, `slot: 1`) -> ALLOWED.
 * 6. Verified owner `uid1` creates `/users/uid1/saveSlots/4` (invalid slot ID) -> DENIED.
 * 7. Verified owner `uid1` creates `/users/uid1/saveSlots/1` with `ownerId: 'uid2'` or extra/missing fields -> DENIED.
 * 8. Verified owner `uid1` updates `/users/uid1/saveSlots/1` trying to mutate `ownerId` or `slot` -> DENIED.
 * 9. Verified owner `uid1` deletes `/users/uid1/saveSlots/1` -> ALLOWED.
 * 10. Same owner-only, slotId ('1'..'3'), schema, and immutable-owner checks apply identically to `/users/{userId}/multiSaveSlots/{slotId}`.
 */
export {};
