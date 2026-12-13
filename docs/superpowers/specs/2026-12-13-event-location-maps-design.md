# Event Location and Google Maps Design

## Intent

Let admins attach a real venue address and Google Maps destination to every event, then make it easy for families and staff to find that venue from the homepage and dashboards.

## Goals

- Add venue and Google Maps URL to event create/edit.
- Persist both on the event document, retaining venue as the existing display address.
- Show both fields on the featured homepage hero, public event cards, parent registration cards and latest-events cards, and admin event rows.
- Accept Google Maps share URLs (including `share.google` and `maps.app.goo.gl`) and Maps URLs, while rejecting unrelated hosts and unsafe protocols.
- Continue rendering legacy events with no map URL without a broken link.

## Non-goals

- Embed a map, geocode addresses, or make map links editable separately from an event.
- Change event selection, registration, or location semantics for existing records.

## Constraints and calls

- MongoDB event documents remain the source of truth; registration records reference the event ID.
- Venue and Maps URL are required for new or edited events, as the admin form already requires a venue.
- Public and dashboard map actions open a new tab with `rel="noreferrer"`; the displayed location remains plain text.
- Admin registration lists and registration detail views do not show location details.
- Legacy registrations can still render when event records are missing, with a clear unavailable location fallback.

## Approaches

1. Store venue and map URL on each event, then join/project the fields into each view. Chosen: avoids duplicated location data on registrations and keeps edits reflected everywhere.
2. Snapshot location onto each registration. Rejected: creates stale/duplicated values when an event venue is corrected.
3. Add a separate venue collection. Rejected: unnecessary for the current single venue per event model.

## Builder choices

- Add `googleMapsUrl` alongside the existing `venue` field.
- Validate that the value is an absolute HTTPS URL whose host is Google Maps or a Google Maps short/share-link host.
- Render one consistent text link labeled “View in Google Maps” beside the venue; show the actual Google Maps mark where an icon is displayed.
