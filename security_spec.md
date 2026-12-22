# LexCore AI Security Specification

## 1. Data Invariants
1. Every document in `users/{userId}` can only be read or mutated by the authenticated user whose `request.auth.uid == userId`.
2. Every top-level record in `chatSessions`, `documents`, `drafts`, `bookmarks`, and `activities` must carry an immutable `ownerId` matching `request.auth.uid`.
3. Every `chatSessions/{sessionId}/messages/{messageId}` record must belong to an existing parent `chatSessions/{sessionId}` whose `ownerId == request.auth.uid` (Master Gate via `get()`), and its `sessionId` field must equal the path wildcard.
4. All string and list fields have explicit upper size bounds to prevent storage abuse or Denial-of-Wallet attacks.
5. All `createdAt` and `updatedAt` timestamps must equal `request.time` on write, and `createdAt` and `ownerId` are immutable on update.
6. Every document ID path wildcard matches `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
7. Standard list queries on top-level collections are enforced rule-side with `resource.data.ownerId == request.auth.uid`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Cross-tenant Profile Read**: User B attempts `get /users/userA`. Expected: `PERMISSION_DENIED`.
2. **Shadow Field Injection on User Create**: User A creates `/users/userA` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
3. **Owner Spoofing on Document Create**: User A creates `/documents/doc1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Unverified Email Write**: User A with `email_verified: false` attempts to create `/drafts/draft1`. Expected: `PERMISSION_DENIED`.
5. **Orphaned Message Creation**: User A creates `/chatSessions/nonexistent/messages/msg1`. Expected: `PERMISSION_DENIED`.
6. **Cross-tenant Message Injection**: User B creates `/chatSessions/sessionA/messages/msg1` inside User A's chat session. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: User A attempts to create `/documents/<150-char-invalid-id!@#>`. Expected: `PERMISSION_DENIED`.
8. **Value Poisoning on Update**: User A updates `/documents/doc1` setting `overallRisk: "Critical"` (not in enum) or `summary` over 4000 chars. Expected: `PERMISSION_DENIED`.
9. **Immutable Timestamp Tampering**: User A updates `/chatSessions/session1` changing `createdAt` to a client-supplied past timestamp. Expected: `PERMISSION_DENIED`.
10. **Blanket List Query**: User A lists `/documents` without constraining `where('ownerId', '==', uid)`. Expected: `PERMISSION_DENIED`.
11. **Unbounded Array Injection**: User A creates `/documents/doc1` with 25 entries in `flaggedClauses`. Expected: `PERMISSION_DENIED`.
12. **Client-Side Owner Reassignment**: User A updates `/drafts/draft1` setting `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
