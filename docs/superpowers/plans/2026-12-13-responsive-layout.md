# Responsive Layout Implementation Plan

> **Execution:** Implemented inline in this pass, as requested.

**Goal:** Make public pages, events, parent dashboard, admin dashboard, dialogs, and tables usable from 320px phone widths through large desktop screens.

**Architecture:** Preserve the current visual system and route structure. Add a final, scoped responsive layer to the existing global, dashboard, and admin stylesheets, plus targeted rules in component CSS modules where fixed grids currently resist narrow widths. Prefer fluid sizing and intrinsic grid/flex behavior; use breakpoints only where the content needs a different arrangement.

**Tech Stack:** Next.js 16, React 19, CSS, CSS Modules.

**Spec:** This document; requirements come from the user request and current UI audit.

## Goals and constraints

- Keep current colors, imagery, information architecture, and interactions.
- Prevent page-level horizontal overflow, clipped controls, unreadably small text, and dialogs extending beyond the viewport.
- Allow intentional horizontal scrolling only inside dense admin tables and tab rails.
- Do not alter authentication, event, payment, registration, or data-loading behavior.
- Support reduced-motion settings already honored by the app.
- No new dependencies or test files.

## Approaches

1. **Rewrite each page layout:** high control, but risks broad visual regressions and duplicates existing breakpoints.
2. **Add one global “mobile patch”:** quick, but broad selectors can distort route-specific dashboards and forms.
3. **Layer scoped fluid rules onto existing styles (chosen):** retain existing desktop design, add shared viewport safeguards in `globals.css`, dashboard-specific reflow in `dashboard.css`, admin-specific reflow in `admin.css`, and narrow form adjustments in their modules. This matches the current CSS ownership and keeps impact reviewable.

## Audit and implementation tasks

1. **Shared site layout (`app/globals.css`)**
   - Normalize viewport overflow and fluid shell gutters.
   - Ensure the fixed header, brand, account controls, and mobile navigation fit at narrow widths and mid-sized/tablet widths.
   - Reflow hero panels, content grids, footer columns, and dialogs without fixed-width clipping; scale display text with `clamp()`.
   - Add safe-area-aware dialog spacing and constrain dialog height to the visible viewport.

2. **Parent and admin dashboard (`app/dashboard/dashboard.css`)**
   - Make dashboard banner spacing/type fluid and keep long identity text wrapping safely.
   - Reflow tabs, status sections, cards, toolbars, metadata, actions, and loading skeletons at tablet and phone widths.
   - Ensure grid children can shrink (`min-width: 0`) and long words/URLs do not widen the viewport.

3. **Admin controls (`app/admin/admin.css`)**
   - Stack filter/action controls as available width shrinks.
   - Keep dense tables internally scrollable with a visible affordance; prevent the page itself from scrolling sideways.
   - Collapse KPI and editor grids, and make modal action rows fit touch widths.

4. **Form modules and event listing (`components/*.module.css`, `app/events/events.module.css`)**
   - Ensure selected-child choices, category rows, fee notes, and action buttons wrap/reflow at small widths.
   - Preserve current single-column event-card behavior while protecting card and empty-state padding at 320px.

5. **Review and polish**
   - Inspect changed CSS for selector scope, cascade order, and overflow traps.
   - Run whitespace/diff validation. Browser/device visual review is a follow-up if a live local browser session is available.

## Responsive targets

- **320–390px:** single-column cards/forms; compact gutters; no clipped labels/actions; overlays fit safe areas.
- **391–700px:** mobile navigation; one-column content where card text/actions need room; horizontally scrollable tab rails.
- **701–1050px:** tablet layouts avoid desktop three-column density; navigation and filters reflow before collisions.
- **1051–1672px:** fluid two/three-column content where intrinsic widths permit.
- **Above 1672px:** retain centered max-width shell and readable content measure.

## Review focus

- Long user names, emails, event names, venues, and URLs must wrap or truncate within their own component.
- Admin tables may scroll inside their own wrapper; no other section may create body-level horizontal overflow.
- Keyboard focus and touch targets remain visible and comfortably sized after controls wrap.
- Short landscape viewports must still allow dialogs and menus to scroll.
- Existing desktop composition and current event/location content remain intact.
