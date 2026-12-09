Applied migrations (source of truth: supabase_migrations.schema_migrations in
project ajmwyaxisrvfoueayvgg):

1. outbound_core_schema — 12 tables, comments, RLS, read policies, indexes
2. seed_vocabularies — 46 Notion GTM segments, 19 target countries, 7 role families
3. seed_extra_segments — 8 segments the Notion taxonomy lacks, status To map
4. cockpit_write_policies — authenticated writes on working surfaces

Regenerate the consolidated schema with: supabase db dump --schema public
