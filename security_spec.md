# Security Specification — AN Electric & Hardware

## 1. Data Invariants
1. Every shop workspace document lives at `/shops/{shopId}` where `shopId == request.auth.uid` and the user has `request.auth.token.email_verified == true`.
2. Every subcollection document (`products`, `categories`, `suppliers`, `customers`, `invoices`, `purchases`, `expenses`, `warranties`, `logs`, `notifications`, `transactions`) belongs strictly to the parent `{shopId}` and contains `ownerId == request.auth.uid`.
3. `ownerId` and `createdAt` are immutable after document creation.
4. `createdAt` must equal `request.time` on `create`, and `updatedAt` must equal `request.time` on `create` and `update`.
5. No shadow fields are permitted: `create` enforces `hasAll` + `hasOnly`, and `update` enforces `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.
6. Every document ID path variable is validated by `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\\-]+$`).
7. Every string has an explicit `.size()` bound; every line-item list (`items`) is bounded to `1..50` items and checked for map type on index `0`.
8. Every `allow list` explicitly checks `resource.data.ownerId == request.auth.uid` in addition to `isOwner(shopId)`.
9. No user may read or write another user's shop data or PII (`email`, `phone`, `address`).

## 2. The "Dirty Dozen" Payloads
1. Cross-tenant product read (`get /shops/otherUser/products/p1`) -> DENIED
2. Unverified email write (`create /shops/uid/products/p1` with `email_verified: false`) -> DENIED
3. Spoofed `ownerId` (`create /shops/uid/products/p1` with `ownerId: "victim"`) -> DENIED
4. Shadow field injection (`create /shops/uid/products/p1` with `isAdmin: true`) -> DENIED
5. Poisoned oversized ID (`create /shops/uid/products/<200 chars>`) -> DENIED
6. Client-forged `createdAt` timestamp (`create` with fixed historical date) -> DENIED
7. Immutable `ownerId` mutation on update -> DENIED
8. Negative price or stock poisoning (`salePrice: -500`) -> DENIED
9. Oversized string field (`name: 5000 chars`) -> DENIED
10. Unbounded line-item array (`invoice.items` with 120 elements) -> DENIED
11. Status transition on cancelled invoice (`status: "cancelled"` -> `"paid"`) -> DENIED
12. Unscoped list query (`list /shops/otherUser/customers`) -> DENIED
