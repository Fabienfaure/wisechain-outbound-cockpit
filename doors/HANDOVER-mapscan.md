# Lead Finder · Map scan — handover to the ATLAS production build

Date: 15 Dec 2026. Owner: Fabien. Source of truth for behaviour: this folder (index.html, app.js, app2.js, app3.js) live at outbound.wise-chain.com/doors/.

## Scope of this handover
Move to production in apps/atlas, on the page model and the 14 templates:
1. **Map scan**: city/area territory chips, Scan view (5 cr), drawn-map fallback, Google map once the tenant key loads, pins by status, cluster pins, vertical + subtype + brand chips, search with suggestions.
2. **Door check**: Street View overlay, interior probe, verdict strip (service / modernisation / other), tagged frame of record (pano, heading, pitch, fov stored on the lead), nearby-business import chips.
3. **Occupant & owner**: resolve_owner intent → drain edge function; occupant candidates picker; proof modal (source per fact).
4. **Panel, card, lead record page, import (50 lines/run), basket of in-progress intents, credit ledger and wallet.**
5. **Install-base overlay (new, 15 Dec)**: buildings.ib_status ('contract' | 'off_contract'), aqs, aqs_label, ib_customer. 1,025 ASSA ABLOY addresses loaded (place_id prefix 'assa-ib-'). Legend to build: green pin = in contract, amber pin = off contract (retarget queue), existing dots for scan candidates; an 'Install base' toggle chip shows and hides the overlay.

## Out of scope — stays in dev here
**Lead enrichment / contact search** (find_contacts, email verification, the blended-source waterfall with country and entity gates). It ships to production once contacts cross-confirm at the 90% bar. Production builds the map scan against the same tables so enrichment plugs in later without schema change.

## Stack
- Supabase project **ATLAS DOORS** `eecffqtgogdbwgcbfstw`. Tables: tenants, verticals (18 slugs, FK from buildings.vertical), buildings, leads, people, intents (kind CHECK: scan, resolve_owner, find_contacts, check_email, door_check, move_to_ib, rebase, import), credit_ledger, scans, sources, companies, building_companies, site_cache. Edge function **drain** processes one intent per invocation.
- Google key: per tenant, `tenants.gmaps_browser_key`, loaded after sign-in; everything map, street view and place search stays off until it is set.
- Credits: scan 5, resolve_owner 2, find_contacts 3, check_email 1, door_check 1, import 1. Ledger rows carry action, credits (negative), ref_type, ref_id.
- Boot order matters: app.js boot() waits for app2/app3 function declarations (drawBase, openLeadPage). In production this disappears with a bundler.
- site_cache has RLS off (advisory open). Production policy: RLS on everything, reads via app_read, writes via app_write.

## Page model entries to create
- Lead finder (map) — map template
- Lead record — object record template
- Contact record — object record template
- Door check — capture overlay
- Installed base list — list template
- Sales activity — dashboard template (mock: claude.ai artifact 'ATLAS Lead Finder · Sales activity (mock)', 15 Dec; KPIs, funnel, coverage matrix per territory × segment with checked dates, install-base overlay stats, rep table, credits by action)

## Data rules production must keep
- Every shown value traces to a typed column; ib_status, aqs, aqs_label are columns, never jsonb.
- A contact renders only with provenance (source, source_ref) and after the country and entity gates pass — enforced server-side when enrichment lands.
- excluded_reason CHECK: under_contract, closed, duplicate, out_of_scope. ib_status is the overlay state; excluded_reason stays the scan-flow state. The two are independent.
