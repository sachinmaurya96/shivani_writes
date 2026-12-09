-- Small site-wide settings changed from the dashboard, e.g. which relaxation tracks are hidden.
-- Run after the earlier migrations. Safe to run again.

create table if not exists public.site_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,62}$'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists site_settings_updated_at on public.site_settings;
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

comment on table public.site_settings is 'Site-wide settings from the dashboard (hidden_tracks: relaxation track ids kept out of /relax).';

alter table public.site_settings enable row level security;
drop policy if exists "no public access" on public.site_settings;
create policy "no public access" on public.site_settings as restrictive for all to anon, authenticated using (false) with check (false);

revoke all on table public.site_settings from public, anon, authenticated;
grant select, insert, update, delete on table public.site_settings to service_role;

-- let the API see the new table right away
notify pgrst, 'reload schema';
