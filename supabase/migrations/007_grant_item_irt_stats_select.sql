-- Pair public_read_irt_stats RLS policy with explicit table-level SELECT grants
grant select on table public.item_irt_stats to anon, authenticated;
