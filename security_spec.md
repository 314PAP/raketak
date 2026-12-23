# Security Spec — Rakeťák Global Leaderboard

## 1. Data Invariants
- Only one Firestore collection exists: `/leaderboard/{entryId}`.
- Each authenticated, email-verified user may own at most one document (`entryId == request.auth.uid`), keeping writes minimal and storage near zero.
- No PII (`email`, `phone`, `address`) and no in-run progress/inventory are ever written to Firestore; only public arcade nickname (`name`), `score`, `wave`, `ship`, `ownerId`, and server timestamp `updatedAt` are stored.
- Queries on `/leaderboard` are hard-capped at `limit <= 20` inside Firestore rules to protect the Spark free-tier read quota.
- Updates require `incoming().score > existing().score` and immutable `ownerId` so players cannot tamper downward, overwrite others' scores, or burn quota with duplicate writes.

## 2. Dirty Dozen Payloads (Must All Yield PERMISSION_DENIED)
1. Unauthenticated create on `/leaderboard/user1`
2. Unverified email create (`email_verified: false`) on `/leaderboard/uid1`
3. Impersonated document ID (`entryId != request.auth.uid`)
4. Spoofed `ownerId` inside payload (`ownerId != request.auth.uid`)
5. Shadow ghost field injected (e.g., `isAdmin: true`)
6. Oversized nickname (`name.size() > 16`) or empty nickname (`""`)
7. Invalid nickname characters (`"<script>"`)
8. Non-integer or negative/zero `score` (`score: 0` or `"9999"`)
9. Forged client `updatedAt` timestamp (`updatedAt !== request.time`)
10. Score regression or no-op update (`incoming().score <= existing().score`)
11. Mutating `ownerId` during `update`
12. Unbounded `list` query without `limit <= 20` (e.g., `limit(100)`)
