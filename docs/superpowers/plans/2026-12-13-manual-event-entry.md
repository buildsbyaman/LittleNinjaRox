# Manual Event Entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let admins create a minimal standalone registration for any existing event.

**Architecture:** Add a dedicated creation modal and authenticated POST route, use existing MongoDB registration/payment records, and never create provider attempts. New standalone entries refresh into the existing admin registration and payment tables.

**Tech Stack:** Next.js App Router, React, TypeScript, MongoDB.

**Spec:** `docs/superpowers/specs/2026-12-13-manual-event-entry-design.md`

## Global Constraints

- Use the existing registrations and payments collections.
- Manual payment records must not have a Razorpay `attemptId` or provider identifiers.
- Manual creation can target any existing event regardless of its public registration window/status.
- Manual registrations are standalone and omit `childId` and `parentUserId`.
- Event and child name are required. Payment status and expandable extra details are optional; when recorded, payment amount comes from the event fee.
- Admin forms do not ask for coupon codes.

## Review Focus

- Invalid or missing event ID returns a client error and creates no record.
- Non-admin requests are rejected.
- Attempts to include a child or parent link are rejected.
- Missing payment status creates no payment record; invalid supplied statuses are rejected, and valid payment records are stored as offline/manual only.

---

### Task 1: Create manual registrations from the admin dashboard

**Files:**
- Create: `components/admin-manual-registration-editor.tsx`
- Create: `app/api/admin/registrations/route.ts`
- Modify: `components/admin-dashboard.tsx`
- Modify: `lib/admin-drafts.ts`
- Modify: `lib/admin-formatting.ts` only if a provider label adjustment is needed

**Interfaces:**
- Consumes `AdminDashboardData.events` and `ManualRegistrationDraft` (required `eventId` and `childName`, optional payment status and extra details).
- Produces a POST endpoint accepting the draft and returning the created registration ID.

- [ ] Add an “Add manual entry” control to the Registrations tab and create-mode modal state/draft.
- [ ] Build the standalone form with required event selection and child name, optional payment status, and collapsed optional extra details.
- [ ] Implement the authenticated endpoint; reject child/parent linking and persist a standalone registration plus an offline payment record only when a payment status is supplied, using the event fee as the amount.
- [ ] Submit from the modal, append/reload dashboard data, close on success, and show a clear success/error notification.
- [ ] Run `git diff --check` and the repository TypeScript/build validation if available; do not run the test suite unless explicitly requested.
