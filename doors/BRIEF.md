# DOORS — Build Brief (v4)
**Product**: DOORS (ATLAS Lead finder) — map-first lead generation for door service
**Demo**: Monday 14 Dec 2026, 13:30 CET — Jakob Enander (ASSA ABLOY) + Richard Smith (record UK)
**Demo scope**: Bristol, UK. Full building-type taxonomy. Live harvest on screen.
**Base code**: THIS repo (the Outbound Cockpit) is the starting codebase. The approved static mockup (ATLAS_Lead_finder_mockup.html, attached in the build session) is the visual target.

---

## 1. One paragraph of why

ASSA ABLOY asked for a tool that maps the automatic-door market per country and turns buildings into service-contract leads. Generation one (A2O2L, Nov 2025) converted 1,079 AA addresses in 6 countries into owners and leads, inside-out. DOORS goes outside-in: pick a vertical, frame a territory on a map, harvest every matching building, resolve who owns the maintenance-contract decision, convert to a lead, meter every enrichment as credits. Monday's meeting is about a UK rollout with record UK as the first paying user. The demo must show the full loop on one city and end on a credit wallet and a pilot price.

## 2. UI grammar — strict, from the live ATLAS instance

DOORS is an ATLAS surface. wisechain-design-system and wisechain-writing apply in full; the live ATLAS Installed base screens and the approved mockup are the reference builds. Reproduce their grammar exactly so a commercial success merges as one more breadcrumb under Installed base:

- **Frame**: white top bar with tenant logo left (record UK), ATLAS wordmark right, blue rule under it. Breadcrumb: bell · Home › Installed base › Lead finder. Slim icon sidebar left, navy + button on top.
- **Map canvas full-bleed** (Google Map), everything floats over it.
- **Floating pill bar**: search field, counted tabs (active tab blue underline). DOORS tabs: Scanned n · Leads n · With contact n · Chains n · Excluded n. ("Named" is banned wording; the state is "Contact found".) Right end: the credit wallet — balance LEFT, the v0 pattern: "£71.40 left", blue mono number, auto top-up when the balance crosses a floor; spend detail on hover.
- **Drill rail over the map** — the cockpit's tile drill-down as pills: row 1 verticals with counts (All · Hospitals 12 · Pharmacies 48 …, "+ n more" overflow), row 2 territory (Country › City › Area), each selection a pill with ×. The map reacts to every selection: pick UK › Bristol and the map flies there; pick a vertical and the already-harvested pins render immediately, before any people search. Scan and resolution are explicit actions on the framed slice, never a side effect of navigation. "Scan this view · Pharmacies · 5 credits" names its slice. Count/A–Z sort toggle where a row grows long.
- **List panel** floating left: dark header "Pharmacies · 12" with collapse chevron, sub-filter pills, white rows (blue name, gray meta: vertical · owner/occupant when resolved, right-aligned date). Chain rows collapse ("Boots · 4 buildings · one lead at group level"). Footer rollup: "12 buildings · 2 leads · 7 credits spent here". Per-row hover actions: Resolve · Find people. Excluded rows carry a reason: Under AA contract · Closed · Duplicate.
- **Right slide-in card**: title, address, vertical + state chips. Stat row: OWNER · OCCUPANT · CONTACTS · CREDITS. Ownership section with role chips (Owner / Occupant / FM provider) + source line under each (HM Land Registry, Google Places…) + advisory sentence ("The owner and the occupant are different companies. Start with the occupant's facilities team."). Contacts section; empty state: "No contact on file for this building yet." Actions: "Resolve owner · 2 cr" · "Find people · 1 cr" · "Open lead" (a created lead shows the Lead chip; the button opens it). From contact_found onward: "Move to Installed base" — creates the ATLAS Site, the occupant company with role chip, and the site contacts; DOORS keeps the site_id.
- **Legend bottom-right**, one color one meaning: blue Scanned · teal Lead · green Contact found · gray Excluded · navy Chain HQ (amber stays reserved for Competitor across ATLAS).
- **Modals**: centered title, "* = Required", gray section bars, label-above-field two columns, footer Cancel · Save & New · Save (navy Save).
- **Writing**: wisechain-writing law throughout. Second person, imperatives, absences as standalone sentences. The FM line reads: "Run Resolve owner. When an FM firm holds the contract, it shows here."

## 3. The flow

1. Map first; the viewport IS the query once the user stops moving.
2. Pick a vertical, press Scan → intent {vertical, bounds} → worker tiles Places searches across the bounds (60-result cap per query) → pins land.
3. Buildings render with chain detection (parent roll-up, cockpit parent_group pattern).
4. Resolve per building or in bulk: Property Owner / Operating Company / FM provider (the A2O2L distinction). Decision maker varies with the answer.
5. Convert to lead: stores OUR record (building name, vertical, address, owner/occupant, place_id).
6. Enrich waterfall, cheapest first, every rung metered: website+imprint scrape (Gemini worker) → Companies House officers (free API) → NHS trust / council estates directories → Lusha reveal → Alfred LinkedIn. Emails verified through the Instantly verifier.
7. Street View door check: on-demand visual confirmation on the card — the static facade image plus an AI yes/no with confidence. A visual aid a salesperson could do by eye; no brand reading, nothing stored beyond the yes/no note and date.
8. Lifecycle: scanned → lead → contact_found → engaged → handed_over (Move to Installed base).

## 4. Google ToS rules (hard constraints)

- Store forever: place_id + everything we derived ourselves (lead record, owner/occupant from registries and scraping, our people, our vertical tag).
- Cache max 30 days: Places details. Keep fetched_at; re-fetch by place_id to re-display after expiry.
- Places-derived content renders on a Google Map with attribution (this overrides the house Leaflet default).
- The sellable database is the lead layer, never raw Places rows.

## 5. Schema (new Supabase project "ATLAS DOORS", UK/EU region)

Fork the cockpit schema DNA: `verticals` (taxonomy seeded from AA docs + A2O2L specialization labels; each with Places type mapping + default decision-maker role), `scans` (intent log), `buildings` (place_id, name, vertical, lat/lng, chain_key, parent_group, fetched_at, city, country), `leads` (building_id, owner_name, occupant_name, decision_side, state scanned→lead→contact_found→engaged→handed_over, credits_spent, atlas_site_id), `people` (lead_id, name, title, source, contacts), `credit_ledger` (action, unit_cost, credits, running balance per tenant), `tenants` (record UK = tenant 1, RLS by tenant). Every UI field roots in a typed column.

## 6. Stack

- Single-file HTML + vanilla JS, Wisechain tokens, IBM Plex Sans / Open Sans. Google Maps JS API canvas.
- **Start from this repo's code**: index.html shell (history/back, refresh, auth), app.js patterns (go()/path, sort toggles, peopleBlock, stageSelection→intents), lead-card.css → building card. Storage reuses ATLAS component shapes (site stat row, role chips, site contacts, New contact modal).
- Page → Supabase (publishable key + RLS) for reads and intent writes. Workers: the hourly-drain pattern + an on-demand edge path so Scan feels live in the demo.
- Deploy: GitHub → Cloudflare Pages, doors.wise-chain.com. CF GitHub webhook is broken on this account: after each push, fire the deploy hook (standing procedure in this repo's README).
- Keys needed from Fabien: Google Maps Platform (Places enabled, billing on, referrer-restricted) + Companies House API key.

## 7. Credits

Wallet model: prepaid balance in £, auto top-up at a floor the tenant sets (the v0 pattern). Source fees with real unit cost (Land Registry ~£3 title copies, Lusha reveals) pass through at cost plus margin. Demo prices: Scan 5 cr · Resolve owner 2 cr · Contact found 1 cr · Lusha reveal 10 cr · Door check 1 cr. Pitch anchor: a building lead with a contact costs single-digit pounds; a serviced building is worth £500+/year (AA's own "Assa Abloy Pricing" sheet).

## 8. Demo script (25 min, Monday)

1. Bristol, empty map, vertical pills (1')
2. Scan Pharmacies on the centre viewport — pins land live (3')
3. Open the Boots chain group — one lead at group level (2')
4. Scan Hospitals — NHS estates director appears from the public directory, without LinkedIn (5')
5. Convert three buildings; the wallet ticks down (3')
6. Lead card: owner vs occupant, people with source per name, door check, reach-out log (4')
7. Coverage math for the UK; pilot offer — 90 days, one region, capped credits, fixed fee (5')
8. Held back unless asked: the ATLAS bridge (door market survey capture standard; Move to Installed base already in the UI).

## 9. Out of scope for Monday

Outreach sending from DOORS, DACH markets, multi-tenant admin, billing rails (the wallet is a ledger; payment follows the pilot signature).

## 10. Assets

- Drive: "Addresses to Owner to Lead - Assa Abloy (A2O2L)" (taxonomy + pipeline reference), "Address to Lead - test results batch 1" (quality rubric), "Assa Abloy Pricing - Job Capture & Address converter" (cost model).
- This repo: cockpit code (see §6).
- The approved mockup: ATLAS_Lead_finder_mockup.html, attached in the build session; if absent, rebuild from §2.
- Skills to load first: wisechain-design-system, wisechain-backend-stack, wisechain-ui-writing, wisechain-writing, affirmative-writing.
