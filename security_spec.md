# ReLife Security Specification

## Data Invariants
1. Every document in `/users/{userId}`, `/savedIdeas/{ideaId}`, `/projectHistory/{historyId}`, and `/communityPosts/{postId}` belongs strictly to a single authenticated creator (`ownerId == request.auth.uid`) with a verified email (`request.auth.token.email_verified == true`).
2. All document path IDs match `^[a-zA-Z0-9_\-]+$` with maximum length `128`.
3. `createdAt` and `updatedAt` timestamps must match server `request.time`. `createdAt`, `ownerId`, and `visibility` are immutable on update.
4. No email addresses or forced PII are stored in Firestore documents. Optional `contactPhone` on `/users/{userId}` is private to the owner (`get`/`update` owner-only, `list` forbidden). On `/communityPosts/{postId}`, `isAnonymous == true` enforces empty `contactName` and `contactPhone`; sharing name/phone publicly requires explicit user opt-in (`isAnonymous == false`).
5. `SavedIdea` transitions support `saved -> in_progress -> completed`; once `status == 'completed'`, the record is locked against further updates.
6. `ProjectHistory` records are append-only logs (create and owner delete allowed, update forbidden) to preserve waste utilization audit integrity.
7. All `allow list` queries strictly evaluate `resource.data.ownerId == request.auth.uid` on private collections, and `resource.data.visibility == 'public'` on `/communityPosts`.
8. All arrays are bounded (`size() <= MAX`) with first-element string type guards.

## Dirty Dozen Test Payloads
1. Unauthenticated create on `/savedIdeas/idea-1` -> DENIED.
2. Spoofed `ownerId` (`"other-user"`) on create in `/savedIdeas/idea-2` -> DENIED.
3. Unverified email token writing to `/users/uid1` -> DENIED.
4. Shadow field injection (`isAdmin: true`) on `/users/uid1` -> DENIED.
5. Invalid path ID (`"bad/id$with%chars"`) on `/savedIdeas/...` -> DENIED.
6. Oversized title (>100 chars) on `/savedIdeas/idea-3` -> DENIED.
7. Client-forged `createdAt` timestamp != `request.time` on `/projectHistory/hist-1` -> DENIED.
8. Cross-user `get` on `/projectHistory/hist-other` -> DENIED.
9. Unscoped `list` query on `/savedIdeas` without `where('ownerId', '==', uid)` -> DENIED.
10. Modifying immutable `ownerId` or `createdAt` during `SavedIdea` or `CommunityPost` update -> DENIED.
11. Creating an anonymous `CommunityPost` (`isAnonymous: true`) with a non-empty `contactPhone` -> DENIED.
12. Cross-user `delete` or `update` on `/communityPosts/post-other` -> DENIED.
