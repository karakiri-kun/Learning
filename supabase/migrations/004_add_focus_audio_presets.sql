alter table public.workbench_snapshots
  add column if not exists focus_audio_presets jsonb not null default '[]'::jsonb;
