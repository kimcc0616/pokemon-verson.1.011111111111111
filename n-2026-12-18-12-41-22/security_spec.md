# Firestore Security Specification

## Overview
All persistent player checkpoints are stored privately under `/users/{userId}/saveSlots/{slotId}` (Single Battle) and `/users/{userId}/multiSaveSlots/{slotId}` (Multi Battle), where `{userId}` matches the authenticated user's Firebase Auth UID and `{slotId}` is one of `'1'`, `'2'`, or `'3'`.

## Access Control Rules
- **Default Deny**: All unmatched paths deny `read` and `write`.
- **SaveSlot (`/users/{userId}/saveSlots/{slotId}`) & MultiSaveSlot (`/users/{userId}/multiSaveSlots/{slotId}`)**:
  - `read`: Allowed only when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
  - `create`: Allowed only for the verified owner (`request.auth.uid == userId`) when `{slotId}` is in `['1', '2', '3']` and the payload passes full schema validation (`hasOnly`, `hasAll`, field types, size limits, `ownerId == userId`, `slot == int(slotId)`).
  - `update`: Allowed only for the verified owner when `{slotId}` is in `['1', '2', '3']`, `ownerId` and `slot` remain immutable, and the updated payload passes full schema validation.
  - `delete`: Allowed only for the verified owner (`request.auth.uid == userId`).
