# Registration platform schema and migration plan

## Goals

- One parent account can manage multiple children.
- A child can join multiple events.
- A child can have at most one registration for a given event.
- An event admin can enable certificates and set when they become visible.
- Authentication uses signed JWT access tokens with revocable, rotating refresh tokens.

## MongoDB collections

### users

`_id`, `googleId` (unique), `email` (normalized, indexed), `name`, `picture`, `createdAt`, `updatedAt`.

### children

`_id`, `parentUserId` -> users.`_id`, `name`, `dateOfBirth`, `gender`, `school`, `createdAt`, `updatedAt`.

Index: `{ parentUserId: 1, name: 1 }`. Do not deduplicate children globally by name; siblings and unrelated families can share names.

### events

`_id`, `slug` (unique), `name`, `description`, `venue`, `startsAt`, `endsAt`, `registrationOpensAt`, `registrationClosesAt`, `status` (`draft | open | closed | completed | archived`), `certificatePolicy: { enabled, visibleFrom, templateId, updatedBy, updatedAt }`, timestamps.

### registrations

`childSnapshot` is the source of truth for the child details shown on a registration. Deleting a child profile preserves or fills this snapshot before removing the profile, so the registration, payment, and certificate remain readable. The historical `childId` can still identify the child who registered even if the profile document has been deleted.

`_id`, `eventId` -> events, `childId` -> children, `parentUserId` -> users, `category`, `status` (`pending | confirmed | cancelled`), `bibNumber`, `heat`, `course`, `checkedIn`, `checkedInAt`, `position`, `consents: { participation, medical, photos }`, `medicalNotes`, `guardianSnapshot: { name, email, phone, relationship }`, `childSnapshot: { name, dateOfBirth, gender, school, shirtSize }`, timestamps.

Required database constraint: unique compound index `{ eventId: 1, childId: 1 }`. This enforces one entry per child per event even under simultaneous submissions. Cancelled registrations should retain the unique slot unless an administrator explicitly reopens it; do not silently create a second record.

Additional indexes: `{ parentUserId: 1, createdAt: -1 }`, `{ eventId: 1, status: 1 }`. Use MongoDB `_id` as the internal registration identifier. Bib numbers are event-assigned display values and may be pending or non-unique across categories; they are not internal record keys.

### payments

`_id`, `registrationId` -> registrations, `provider`, `providerOrderId`, `providerPaymentId`, `amountMinor` (integer paise), `currency`, `status`, `couponCode`, `discountAmountMinor`, `paidAt`, timestamps.

Indexes: `{ registrationId: 1, createdAt: -1 }`, unique sparse `providerPaymentId`, unique sparse `providerOrderId`.

### certificates

`_id`, `registrationId` (unique) -> registrations, `eventId`, `childId`, `parentUserId`, `status` (`pending | issued | revoked`), `certificateNumber` (unique sparse), `fileUrl`, `issuedAt`, `issuedBy`, timestamps.

The parent portal checks registration ownership on the server. A confirmed registration becomes eligible after the event ends when `events.certificatePolicy.enabled` is explicitly true. If an end time is missing, the event's start date must have passed in Asia/Kolkata. An optional `visibleFrom` delays release further. Revoked certificates stay hidden, and an individual issuance record is optional. The browser builds the PDF on demand from the eligible event details and the registration's child snapshot.

### refreshTokens

`_id`, `userId`, `tokenHash` (unique), `familyId`, `expiresAt`, `revokedAt`, `replacedByTokenId`, `createdAt`, `userAgent`, `ipHash`.

TTL index on `expiresAt`; refresh rotation revokes the consumed token and issues a replacement in the same family. Reuse of a consumed token revokes that family.

### coupons

Each coupon belongs to exactly one event: `_id`, `eventId` -> events.`_id` (required), `code` (required), `description`, `discountType`, `discountValue`, `maxDiscountMinor`, `minOrderAmountMinor`, `minChildren`, `minPriorRegistrations`, `expiresAt`, `isActive`, `usageCount`, timestamps.

Required validator: `eventId` must be an ObjectId and `code` a non-empty string. Required unique index: `{ eventId: 1, code: 1 }`. Coupon validation and redemption must always include the registration's `eventId`.

### schools, sponsors

Retain these collections and associate them to an event with `eventId` when those records become event-specific.

## JWT flow

- After Google ID-token verification, issue a short-lived (about 10 minutes) HS256 access JWT containing `sub` (user ID), `iss`, `aud`, `iat`, `exp`, and `jti`.
- Keep access and refresh tokens in separate HttpOnly, Secure-in-production, SameSite=Lax cookies. Never put tokens in localStorage or expose them to client JavaScript.
- Store only a cryptographic hash of the opaque refresh token in `refreshTokens`; rotate it on refresh and revoke it on logout.
- JWT signatures do not make a token revocable by themselves. Short access-token lifetime plus refresh-token revocation is the intended logout model.
- Use a distinct high-entropy `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`; do not reuse Google client credentials or the old `AUTH_SESSION_SECRET`.

## Migration mapping from current `participants`

- `users`: map existing users by `googleId`; preserve their existing ObjectIds where possible.
- `children`: create a child per distinct family identity using `userId` when present; for legacy rows use normalized guardian email plus child name and date of birth. Preserve source participant ID in `legacyParticipantId` during migration.
- `registrations`: current rows have no `eventId`. Do not use `category` as the event key without an owner-provided mapping. Create an explicit source-to-event mapping before migration.
- `payments`: move embedded `payment` into a payment document and convert rupee amounts to integer paise only after validating source units.
- `certificates`: create a certificate record only for rows with existing certificate metadata; keep current issuance timestamps and recipient details in migration provenance.
- Preserve `createdAt`, `updatedAt`, bib/race fields, and original participant ID. Legacy references are not copied to active registrations. Do not migrate raw Google session tokens from `usersessions`; revoke/delete legacy sessions after cutover.
- Before applying unique `{ eventId, childId }`, resolve the two repeated child/category pairs against the actual event mapping. The existing dataset contains 96 participant rows, has no event identifiers, and includes two repeated child/category combinations.

## Safe migration sequence

1. Keep the source database read-only and retain the local Extended JSON backup.
2. Confirm a distinct destination connection string and test its database identity.
3. Provide event IDs/names for all current rows; report unresolved and duplicate pairs for review.
4. Run a dry-run that writes a redacted mapping report only.
5. Import idempotently using `legacyParticipantId`; create indexes only after duplicate resolution.
6. Compare collection counts, references, payment totals, and representative records; keep source intact through cutover.

## Migration result

Migration was run from the local Extended JSON backup into the configured `Littleninjarox` database after confirming that destination was empty. The original source database was not modified. The Fitkidrox event was created with the owner-provided venue and dates.

Verified destination counts after coupon cleanup: 123 users, 95 children, 1 event, 95 registrations, 95 payments, 1 certificate record, 1 migration issue, 0 coupons, 0 schools, and 0 sponsors. The 54 raw legacy `usersessions` records were intentionally not copied.

The repeated child/event pair had two paid participant records with distinct legacy references and payment orders. The earliest registration was imported; the second full participant record and its payment data were preserved in `migrationIssues` with status `needs_review` and that collection was later removed at the owner's request. The unique `{ eventId, childId }` registration index is active, so a second registration cannot be created for that child and event. All 11 migrated coupon documents were subsequently deleted; the `coupons` collection now validates required `eventId` and `code` fields and has a unique `{ eventId, code }` index. The `reference` field and its unique index were removed from active registrations; `_id` is the internal identifier. Bib numbers are not unique in the current data.

The migration script is [scripts/migrate-fitkidrox.mjs](../scripts/migrate-fitkidrox.mjs). Keep the local backup and source database until the issue record is reviewed and the application cutover is complete.
