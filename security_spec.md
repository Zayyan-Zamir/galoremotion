# Security Specification: Galore Motion Trial & Auth

## 1. Data Invariants
1. A `userTrials/{userId}` document can only be read (`get`) by the owning authenticated user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`).
2. A `userTrials/{userId}` list query must explicitly enforce `resource.data.uid == request.auth.uid` (or admin), never allowing blanket signed-in list scraping.
3. On `create` of `userTrials/{userId}`, `trialStartedAt` and `updatedAt` must equal `request.time`, `trialExportsUsed` must equal `0`, `uid` must match `request.auth.uid == userId`, and `request.auth.token.email_verified == true`.
4. On `update` of `userTrials/{userId}`, `uid` and `trialStartedAt` are strictly immutable, `updatedAt` must equal `request.time`, `trialExportsUsed` can only monotonically increase (`>= existing().trialExportsUsed` and `<= existing().trialExportsUsed + 1`), and only `['trialExportsUsed', 'updatedAt', 'displayName']` may change.
5. Client SDKs cannot write to `admins/{adminId}` or read other users' PII (`email`).

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/userTrials/userA`
2. Cross-user `get` by `userB` on `/userTrials/userA`
3. Blanket `list` on `/userTrials` without `where('uid', '==', uid)` by non-admin `userB`
4. Create `/userTrials/userA` with `uid: "userB"` (identity spoofing)
5. Create `/userTrials/userA` with `trialStartedAt` backdated or client-chosen timestamp instead of `request.time`
6. Create `/userTrials/userA` with shadow field `isAdmin: true` or `role: "admin"`
7. Create `/userTrials/userA` when `email_verified` is `false`
8. Create `/userTrials/very_long_id_...` exceeding 128 chars or containing invalid characters (`user$A`)
9. Update `/userTrials/userA` attempting to reset `trialStartedAt` to `request.time` to restart the 3-day trial
10. Update `/userTrials/userA` attempting to decrement `trialExportsUsed` from `1` back to `0`
11. Update `/userTrials/userA` attempting to set `trialExportsUsed` to a string (`"unlimited"`) or negative number
12. Create or update `/admins/userB` to self-escalate privileges
