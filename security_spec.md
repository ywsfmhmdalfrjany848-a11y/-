# Security Specification — Noor Platform (Yalla Salli)

## 1. Data Invariants
1. Only verified admins (`request.auth.token.email_verified == true` and authorized admin email or `/admins/{uid}`) may create, edit metadata, reorder, hide, unhide, or delete `noorVideos` documents.
2. Hidden videos (`status == 'hidden'`) and their subcollections (`likes`, `comments`) are readable only by verified admins.
3. Likes are strictly keyed by `request.auth.uid` under `/noorVideos/{videoId}/likes/{userId}`, preventing duplicate likes per user, and must atomically match `+1`/`-1` updates to `noorVideos/{videoId}.likesCount`.
4. Comments may only be created by verified signed-in users with `authorUid == request.auth.uid`, length `1..300`, no URLs (`http://`, `https://`, `www.`, `t.me/`, `wa.me/`), and atomic `commentsCount` updates.
5. Comment deletion is restricted to the comment author (`existing().authorUid == request.auth.uid`) or a verified admin (`isAdmin()`).
6. User saved videos under `/users/{userId}/savedNoorVideos/{videoId}` are strictly private to `request.auth.uid == userId`.
7. Timestamps (`createdAt`, `updatedAt`, `savedAt`) must strictly equal `request.time`.
8. Dynamic link metadata under `/noorDynamicLinks/{videoId}` is readable by `get` only (`list` restricted to admins), and creation/updates require `isVerifiedUser()` with `createdByUid == request.auth.uid` and immutable `createdAt`/`createdByUid`.
9. User Jannah state under `/users/{userId}/jannahState/{stateId}` is strictly private to `request.auth.uid == userId` with validated integer bounds.

## 2. The "Dirty Dozen" Payloads
1. **Non-admin publishing a video**: Non-admin user attempts `create` on `/noorVideos/vid1` -> `PERMISSION_DENIED`.
2. **Unverified email admin spoof**: User with `email_verified: false` claiming admin email attempts `create` on `/noorVideos/vid1` -> `PERMISSION_DENIED`.
3. **Shadow field injection on video**: Admin or user sends `isVerified: true` extra field on `/noorVideos/vid1` -> `PERMISSION_DENIED` (`hasOnly` rejects).
4. **Hidden video scraping**: Regular user attempts `get` or `list` without `status == 'published'` on hidden `/noorVideos/vid_hidden` -> `PERMISSION_DENIED`.
5. **Fake like count inflation**: User updates `likesCount: 9999` on `/noorVideos/vid1` without creating `/likes/{uid}` atomically -> `PERMISSION_DENIED`.
6. **Duplicate / mismatched like UID**: User A creates `/noorVideos/vid1/likes/userB` -> `PERMISSION_DENIED`.
7. **Comment containing URL**: User posts comment `"Visit https://spam.example"` -> `PERMISSION_DENIED` (regex guard).
8. **Deleting another user's comment**: Regular User A attempts `delete` on User B's comment -> `PERMISSION_DENIED`.
9. **Identity spoofing on comment**: User A sets `authorUid: "userB"` on comment creation -> `PERMISSION_DENIED`.
10. **Reading another user's Mahfuzati**: User A reads `/users/userB/savedNoorVideos` -> `PERMISSION_DENIED`.
11. **Oversized ID poisoning**: Client uses 300-character document ID on `/noorVideos/{id}` -> `PERMISSION_DENIED` (`isValidId`).
12. **Client timestamp spoofing**: User passes arbitrary past `createdAt` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
13. **Cross-user Jannah state write**: User A writes `/users/userB/jannahState/state` -> `PERMISSION_DENIED`.
14. **Dynamic link creator spoofing**: User A creates `/noorDynamicLinks/vid1` with `createdByUid: "userB"` -> `PERMISSION_DENIED`.
