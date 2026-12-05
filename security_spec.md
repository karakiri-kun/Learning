# Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Learning Data)**: Every document under `/users/{userId}` and its subcollections (`workbench`, `codeDrafts`, `attempts`, `customProblems`) belongs strictly to `userId == request.auth.uid`. No user may read, list, create, update, or delete another user's profile, progress, drafts, attempts, or custom problems.
2. **Verified Email Gate**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Audit Trails**: `uid`, `ownerId`, and `createdAt` cannot be modified after document creation. `attempts` documents are append-only (no client updates) to preserve honest mastery telemetry.
4. **Strict Server Timestamps**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Bounded Payloads & Strict Allowlists**: Every document enforces exact `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId(...)` on single-doc path variables, `.size()` bounds on every string and array, and no ghost/role fields.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of another user's profile**: `GET /users/victim-uid` with `auth: null`.
2. **Cross-user profile PII read**: `GET /users/victim-uid` as `auth.uid = 'attacker'`.
3. **Unverified email write**: `CREATE /users/attacker` with `email_verified: false`.
4. **Identity spoofing on create**: `CREATE /users/attacker/workbench/state` with `ownerId: 'victim'`.
5. **Shadow / ghost field injection**: `CREATE /users/attacker` with extra field `role: 'admin'`.
6. **Immutable field tampering**: `UPDATE /users/attacker` changing `createdAt` or `uid`.
7. **Forged client timestamp**: `CREATE /users/attacker/attempts/att-1` with client-supplied `createdAt != request.time`.
8. **ID poisoning**: `CREATE /users/attacker/codeDrafts/../../etc/passwd` or 200-char doc ID.
9. **Denial-of-wallet string overflow**: `CREATE /users/attacker/codeDrafts/l1` with 50KB `code` (`> 24000`).
10. **Array overflow**: `UPDATE /users/attacker/workbench/state` with 200 items in `completedLessons` (`> 32`).
11. **Mutating append-only attempt log**: `UPDATE /users/attacker/attempts/att-1` flipping `passed: false -> true`.
12. **Cross-user list query**: `LIST /users/victim-uid/attempts` as `auth.uid = 'attacker'`.
