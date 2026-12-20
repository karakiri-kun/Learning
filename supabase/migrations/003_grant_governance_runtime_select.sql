-- Allow anonymous and authenticated clients to read public governance runtime settings
-- (matches the existing public_read_governance RLS policy in 001_initial_schema.sql).
grant select on table public.governance_runtime to anon, authenticated;
