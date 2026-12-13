# Manual Event Entry Design

## Intent

Allow admins to create an event registration directly from the Registrations tab, including for events whose public registration window is closed. This supports in-person and staff-assisted registrations without creating a Razorpay order.

## Goals

- Select any existing event and create a standalone child and guardian snapshot.
- Never link a manual entry to an existing child profile or parent account.
- Require only the event and child name. Let admins optionally record a payment status and add other registration details.
- Use the event fee as the recorded payment amount when a payment status is recorded.
- Persist records in the existing registrations and payments collections so all dashboards can display them.
- Keep manually recorded payments separate from provider-controlled Razorpay attempts.

## Non-goals

- Creating a child profile or user account as a side effect.
- Creating or reconciling Razorpay orders/payments.
- Restricting manual entries by event registration dates or status.

## Approaches

1. Add a create-specific admin form and authenticated POST endpoint, while reusing the existing registration draft fields and data model. Chosen: keeps creation separate from the edit-only endpoint and avoids payment provider side effects.
2. Turn the existing edit modal and PATCH endpoint into create/edit. Rejected: mixes different persistence semantics and complicates existing pending-payment safeguards.
3. Reuse the public registration flow. Rejected: it enforces public eligibility and may create a Razorpay order.

## Behavior and constraints

- Event is required; it may be open, closed, completed, draft, or archived.
- Event and child name are required. Payment status defaults to “No payment record”; optional registration and child details are available in a collapsed section. Registration omits `childId` and `parentUserId`.
- When a payment status is recorded, payment amount comes from the event fee. A paid entry has registration status `confirmed`; pending or failed payment has registration status `pending`. With no payment, no payment record is created and registration defaults to `confirmed`.
- Manual payment records use provider `offline` and never create a Razorpay attempt.
- Admin forms do not ask for coupon codes.
- Server validates admin authorization, event ID, required fields, any supplied payment status and optional details, and rejects payloads that attempt to link a child or parent.

## Files

- `components/admin-dashboard.tsx`: launch, state, submit, and refresh the new create flow.
- `components/admin-manual-registration-editor.tsx`: create-only form requiring event and child name, with optional payment status and expandable extra details.
- `app/api/admin/registrations/route.ts`: authenticated manual creation and offline payment persistence at the event fee.
- `lib/admin-drafts.ts`: create draft types and defaults.
- `lib/admin-data.ts`: consume new records through the existing dashboard mapping; only change if mapping needs a manual provider label.
