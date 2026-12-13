# Event Location and Google Maps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Collect an event venue and Google Maps URL in admin, then show them consistently on homepage, event, parent, and admin views.

**Architecture:** Store `venue` and `googleMapsUrl` on each MongoDB event. Validate both at the admin API boundary, pass them through typed admin/public/registration data, and render a shared location link wherever event details appear.

**Tech Stack:** Next.js 16, React 19, TypeScript, MongoDB, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-13-event-location-maps-design.md`

## Global Constraints

- Keep the MongoDB event record as the single source of truth.
- Venue and Google Maps URL are required when creating or editing events.
- Legacy event views without a map URL must remain usable.
- Accept HTTPS Google Maps hosts and reject unsafe protocols or unrelated hosts.

## Review Focus

- Existing events with no `googleMapsUrl` — omit the map action cleanly.
- Malformed or non-Google map links — reject at save time.
- Event documents missing during an old registration render — show venue/map fallback without throwing.
- Featured event with a populated URL — show working Maps action on hero.
- Parent and admin registration data — verify location fields come from the referenced event.

---

### Task 1: Event form and API persistence

**Files:**
- Modify: `lib/admin-drafts.ts`
- Modify: `components/admin-event-editor.tsx`
- Modify: `app/api/admin/events/route.ts`
- Modify: `app/api/admin/events/[id]/route.ts`

**Interfaces:**
- Produces: `EventDraft.googleMapsUrl: string`; API accepts `googleMapsUrl` and persists it.

- [ ] Add a Google Maps URL input to create/edit and require it with venue.
- [ ] Validate HTTPS and approved Google Maps/share-link host in both POST and PATCH.
- [ ] Persist and return the URL for newly created events.

### Task 2: Carry location through event and registration data

**Files:**
- Modify: `lib/admin-data.ts`
- Modify: `lib/parent-registrations.ts`

**Interfaces:**
- Produces: `AdminEvent.googleMapsUrl`, `AdminRegistration.venue`, `AdminRegistration.googleMapsUrl`, and `OpenEvent.googleMapsUrl`.

- [ ] Project the map URL in event queries and map it into public/admin event records.
- [ ] Join venue and map URL from each registration's event in parent and admin registration records.

### Task 3: Render locations throughout public and dashboard views

**Files:**
- Modify: `components/event-feature-card.tsx`
- Modify: `components/dashboard-tabs.tsx`
- Modify: `components/admin-events-table.tsx`
- Modify: `components/admin-registration-details.tsx`
- Modify: `app/dashboard/dashboard.css`

**Interfaces:**
- Consumes: location fields from Task 2.

- [ ] Show venue plus a “View in Google Maps” action on featured hero/public event cards.
- [ ] Show venue plus map action in parent registration cards and latest event cards.
- [ ] Show map destination in admin event rows; keep location out of admin registration views.
- [ ] Ensure old records without URLs render without dead links and layouts remain readable on mobile.

### Task 4: Verify implementation

**Files:**
- Verify changed files only; do not change unrelated pre-existing workspace edits.

- [ ] Run TypeScript checking, targeted ESLint, and `git diff --check`.
- [ ] Review the final diff for complete field propagation and URL safety.
