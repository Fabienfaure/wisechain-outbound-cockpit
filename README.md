# Wisechain Outbound Cockpit

Internal tool. One screen over the outbound machine: verticals (the Notion GTM
segments) by countries by roles, drilled down to companies and people, every
drag a database write, every send an intent the machine executes.

## Architecture

- **Store**: Supabase project `ajmwyaxisrvfoueayvgg` (Wisechain Outbound,
  eu-central-1). RLS on every table; reads and working-surface writes for the
  authenticated user, everything else through the service role (n8n, Claude
  build sessions). Migration history lives in Supabase
  (`supabase_migrations.schema_migrations`) and mirrors `supabase/migrations/`.
- **Front end**: this `index.html`, single file, vanilla JS, Wisechain design
  system, supabase-js v2 from jsDelivr. Deploys on Cloudflare Pages, internal
  split: this repo carries Wisechain-internal tooling; the ATLAS product lives
  in its own repo.
- **Writers**: harvests, Lusha verification and Instantly webhooks write
  through n8n with the service role. The cockpit writes `people` edits,
  `assignments` and `intents` as the signed-in user.
- **Intents**: `push` and `verify` drain through n8n; `research` and
  `sync_sequences` drain through the Claude session. The Launch click stays in
  Instantly, always Fabien's.

## First run

1. Open the deployed page, create the account with the Wisechain email, sign in.
2. In Supabase Dashboard > Authentication > Sign In / Up: turn off public
   sign-ups.

## Feedback loop

`outbound_events` is the idempotent spine (`source`,`source_ref` unique);
`learnings` is derived and rebuildable from it. The What-works view and every
research brief read `learnings`.

