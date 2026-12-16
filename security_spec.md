# Security Specification — Centinela Centro Cívico

## 1. Data Invariants
1. **Authenticated & Verified Access Only**: Every read and write operation across `/incidents`, `/incidents/{id}/photos`, `/devices`, and `/admins` requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Ownership & Least Privilege**: An operator can only read, list, create, update, or delete incidents and portable devices where `ownerId == request.auth.uid` (unless verified as an Admin).
3. **Server Timestamp Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on creation, `createdAt` is immutable on update, and `updatedAt` must equal `request.time` on update.
4. **Parent-Child Consistency (Master Gate)**: Photos under `/incidents/{incidentId}/photos/{photoId}` cannot be created without an existing/atomic parent incident owned by `request.auth.uid`, and `incidentId` in the payload must match `{incidentId}` in the path.
5. **Terminal State Locking**: Once an incident's `estado` transitions to `'cerrado'`, standard users cannot modify it; only verified admins can reopen or edit closed records.
6. **Strict Payload Boundaries**: Every document key is allowlisted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), every string has explicit `.size()` bounds, and every enum/ID is validated.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Creating an incident with `request.auth == null` -> MUST return `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting to create an incident -> MUST return `PERMISSION_DENIED`.
3. **Identity Spoofing**: User A creating an incident with `ownerId: "user_B"` -> MUST return `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Creating an incident with an undocumented extra field `isVerified: true` -> MUST return `PERMISSION_DENIED`.
5. **ID Poisoning**: Creating `/incidents/{1.5KB_string}` or `/incidents/bad$id` -> MUST return `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Creating an incident with `createdAt` in the past instead of `request.time` -> MUST return `PERMISSION_DENIED`.
7. **Immutable Field Tampering**: Updating `ownerId` or `createdAt` on an existing incident -> MUST return `PERMISSION_DENIED`.
8. **Closed Incident Modification**: Non-admin attempting to update an incident whose existing `estado == 'cerrado'` -> MUST return `PERMISSION_DENIED`.
9. **Blanket List Scraping**: Executing an unbounded `list` query as User A attempting to read User B's incident -> MUST return `PERMISSION_DENIED`.
10. **Orphaned Photo Upload**: Creating a photo under `/incidents/nonexistent/photos/p1` or under User B's incident -> MUST return `PERMISSION_DENIED`.
11. **Oversized Blob / DoS Payload**: Uploading a 500KB string in `observaciones` or `dataUrl` exceeding bounds -> MUST return `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Regular user attempting to create `/admins/{myUid}` -> MUST return `PERMISSION_DENIED`.
