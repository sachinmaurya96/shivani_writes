-- Relaxation music uploaded from the dashboard, and ZIP downloads attached to projects.
-- Run after 20261207120000_backend.sql. Safe to run again: it finishes whatever a
-- partial run left out.

-- ---------------------------------------------------------------------------
-- Uploads can now also be audio (Cloudinary "video" resources) and ZIP files ("raw")
-- ---------------------------------------------------------------------------

alter table public.media_assets drop constraint if exists media_assets_resource_type_check;
alter table public.media_assets add constraint media_assets_resource_type_check check (resource_type in ('image', 'video', 'raw'));

alter table public.media_assets drop constraint if exists media_assets_purpose_check;
-- 'audio' is a relaxation track, 'attachment' a ZIP download on a project
alter table public.media_assets add constraint media_assets_purpose_check check (purpose in ('media', 'poster', 'audio', 'attachment'));

-- audio and ZIP files have no width or height
alter table public.media_assets drop constraint if exists media_assets_checked;
alter table public.media_assets add constraint media_assets_checked check (
  status <> 'ready'
  or (
    format is not null and bytes is not null and version is not null and secure_url is not null
    and (purpose in ('audio', 'attachment') or (width is not null and height is not null))
  )
);

alter table public.media_assets drop constraint if exists media_assets_audio_is_video;
alter table public.media_assets add constraint media_assets_audio_is_video check (purpose <> 'audio' or resource_type = 'video');
alter table public.media_assets drop constraint if exists media_assets_attachment_is_raw;
alter table public.media_assets add constraint media_assets_attachment_is_raw check (purpose <> 'attachment' or resource_type = 'raw');
-- audio length, in seconds
alter table public.media_assets add column if not exists duration numeric check (duration >= 0);

-- ---------------------------------------------------------------------------
-- Relaxation tracks
-- ---------------------------------------------------------------------------

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 90),
  description text check (description is null or char_length(description) between 1 and 240),
  audio_src text not null check (char_length(audio_src) between 1 and 2000),
  audio_public_id text not null references public.media_assets (public_id),
  resource_type text not null default 'video' check (resource_type = 'video'),
  format text not null check (char_length(format) <= 10),
  bytes bigint not null check (bytes > 0),
  duration numeric check (duration >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tracks_order on public.tracks (position, created_at);
create index if not exists tracks_audio on public.tracks (audio_public_id);
drop trigger if exists tracks_updated_at on public.tracks;
create trigger tracks_updated_at before update on public.tracks for each row execute function public.set_updated_at();

comment on table public.tracks is 'Music uploaded from the dashboard for the relaxation room (/relax).';

-- ---------------------------------------------------------------------------
-- ZIP downloads on projects
-- ---------------------------------------------------------------------------

create table if not exists public.project_attachments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  position integer not null default 0,
  -- what the download link says, e.g. "Skill package"
  label text not null check (char_length(label) between 1 and 80),
  -- the name the file is saved as
  filename text not null check (filename ~ '^[A-Za-z0-9 ._()-]{1,116}\.zip$'),
  bytes bigint not null check (bytes > 0),
  src text not null check (char_length(src) between 1 and 2000),
  public_id text not null references public.media_assets (public_id),
  resource_type text not null default 'raw' check (resource_type = 'raw'),
  created_at timestamptz not null default now(),
  unique (project_id, public_id)
);

create index if not exists project_attachments_project on public.project_attachments (project_id, position);
create index if not exists project_attachments_asset on public.project_attachments (public_id);

comment on table public.project_attachments is 'ZIP files (project files, skill packages) offered for download on a project page.';

-- ---------------------------------------------------------------------------
-- Saving a project now saves its attachments in the same transaction
-- ---------------------------------------------------------------------------

create or replace function public.save_project(p_original_slug text, p_project jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_media text[];
  v_locked integer;
  v_description text[];
  v_tags text[];
  v_slug text;
  v_id uuid;
begin
  select coalesce(array_agg(distinct id), '{}') into v_media
    from (
      select unnest(array[p_project ->> 'media_public_id', p_project ->> 'poster_public_id']) as id
      union all
      select a ->> 'public_id' from jsonb_array_elements(coalesce(p_project -> 'attachments', '[]'::jsonb)) as a
    ) ids
   where id is not null;

  if cardinality(v_media) > 0 then
    perform 1 from public.media_assets
     where public_id = any (v_media) and status in ('pending', 'ready')
       for share;
    get diagnostics v_locked = row_count;
    if v_locked <> cardinality(v_media) then
      raise exception 'media_unavailable' using errcode = 'P0001';
    end if;
  end if;

  select coalesce(array_agg(value order by ordinality), '{}') into v_description
    from jsonb_array_elements_text(coalesce(p_project -> 'description', '[]'::jsonb)) with ordinality;
  select coalesce(array_agg(value order by ordinality), '{}') into v_tags
    from jsonb_array_elements_text(coalesce(p_project -> 'tags', '[]'::jsonb)) with ordinality;

  if coalesce((p_project ->> 'featured')::boolean, false) then
    update public.projects set featured = false
     where featured and slug is distinct from p_original_slug;
  end if;

  if p_original_slug is null then
    insert into public.projects (
      slug, title, summary, description, story,
      media_type, media_src, media_public_id, media_alt, media_width, media_height,
      poster_src, poster_public_id, demo_url, github_url, tags, made_on, prompt, status, featured
    ) values (
      p_project ->> 'slug', p_project ->> 'title', p_project ->> 'summary', v_description,
      nullif(p_project -> 'story', 'null'::jsonb),
      p_project ->> 'media_type', p_project ->> 'media_src', p_project ->> 'media_public_id', p_project ->> 'media_alt',
      (p_project ->> 'media_width')::integer, (p_project ->> 'media_height')::integer,
      p_project ->> 'poster_src', p_project ->> 'poster_public_id', p_project ->> 'demo_url', p_project ->> 'github_url',
      v_tags, (p_project ->> 'made_on')::date, p_project ->> 'prompt',
      p_project ->> 'status', coalesce((p_project ->> 'featured')::boolean, false)
    )
    returning id, slug into v_id, v_slug;
  else
    update public.projects set
      slug = p_project ->> 'slug',
      title = p_project ->> 'title',
      summary = p_project ->> 'summary',
      description = v_description,
      story = nullif(p_project -> 'story', 'null'::jsonb),
      media_type = p_project ->> 'media_type',
      media_src = p_project ->> 'media_src',
      media_public_id = p_project ->> 'media_public_id',
      media_alt = p_project ->> 'media_alt',
      media_width = (p_project ->> 'media_width')::integer,
      media_height = (p_project ->> 'media_height')::integer,
      poster_src = p_project ->> 'poster_src',
      poster_public_id = p_project ->> 'poster_public_id',
      demo_url = p_project ->> 'demo_url',
      github_url = p_project ->> 'github_url',
      tags = v_tags,
      made_on = (p_project ->> 'made_on')::date,
      prompt = p_project ->> 'prompt',
      status = p_project ->> 'status',
      featured = coalesce((p_project ->> 'featured')::boolean, false)
    where slug = p_original_slug
    returning id, slug into v_id, v_slug;
    if v_slug is null then
      raise exception 'project_not_found' using errcode = 'P0002';
    end if;
  end if;

  -- the attachments become exactly the ones sent, in the order sent
  delete from public.project_attachments where project_id = v_id;
  insert into public.project_attachments (project_id, position, label, filename, bytes, src, public_id)
  select v_id, (ordinality - 1)::integer, a ->> 'label', a ->> 'filename', (a ->> 'bytes')::bigint, a ->> 'src', a ->> 'public_id'
    from jsonb_array_elements(coalesce(p_project -> 'attachments', '[]'::jsonb)) with ordinality as t(a, ordinality);

  if cardinality(v_media) > 0 then
    update public.media_assets set status = 'ready'
     where public_id = any (v_media) and status = 'pending';
  end if;

  return v_slug;
end;
$$;

-- Adds a track for an upload, locking the upload so the clean-up can't take it meanwhile.
create or replace function public.add_track(p_track jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform 1 from public.media_assets
   where public_id = p_track ->> 'audio_public_id' and purpose = 'audio' and status in ('pending', 'ready')
     for share;
  if not found then
    raise exception 'media_unavailable' using errcode = 'P0001';
  end if;
  insert into public.tracks (title, description, audio_src, audio_public_id, format, bytes, duration, position)
  values (
    p_track ->> 'title', p_track ->> 'description', p_track ->> 'audio_src', p_track ->> 'audio_public_id',
    p_track ->> 'format', (p_track ->> 'bytes')::bigint, (p_track ->> 'duration')::numeric,
    coalesce((select max(position) + 1 from public.tracks), 0)
  )
  returning id into v_id;
  update public.media_assets set status = 'ready' where public_id = p_track ->> 'audio_public_id' and status = 'pending';
  return v_id;
end;
$$;

-- The clean-up now also leaves alone anything a track or a project attachment uses.
create or replace function public.claim_unused_media(p_public_ids text[] default null, p_limit integer default 20)
returns setof public.media_assets
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.media_assets;
begin
  for v in
    select * from public.media_assets a
     where (p_public_ids is not null and a.public_id = any (p_public_ids) and a.status in ('pending', 'ready'))
        or (p_public_ids is null and (
              (a.status = 'pending' and a.created_at < now() - interval '24 hours')
           or (a.status = 'ready' and a.updated_at < now() - interval '1 hour')
           or (a.status = 'deleting' and a.updated_at < now() - interval '15 minutes')))
     order by a.updated_at
     limit least(greatest(p_limit, 1), 100)
       for update skip locked
  loop
    if not exists (select 1 from public.projects p where p.media_public_id = v.public_id or p.poster_public_id = v.public_id)
       and not exists (select 1 from public.tracks t where t.audio_public_id = v.public_id)
       and not exists (select 1 from public.project_attachments pa where pa.public_id = v.public_id) then
      update public.media_assets set status = 'deleting' where public_id = v.public_id;
      v.status := 'deleting';
      return next v;
    end if;
  end loop;
end;
$$;

-- The security report covers the new tables and function too.
create or replace function public.backend_security_report()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'tables', (
      select jsonb_agg(jsonb_build_object(
        'name', c.relname,
        'rls', c.relrowsecurity,
        'anon', jsonb_build_array(
          has_table_privilege('anon', c.oid, 'select'), has_table_privilege('anon', c.oid, 'insert'),
          has_table_privilege('anon', c.oid, 'update'), has_table_privilege('anon', c.oid, 'delete')),
        'authenticated', jsonb_build_array(
          has_table_privilege('authenticated', c.oid, 'select'), has_table_privilege('authenticated', c.oid, 'insert'),
          has_table_privilege('authenticated', c.oid, 'update'), has_table_privilege('authenticated', c.oid, 'delete'))
      ) order by c.relname)
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname in ('projects', 'media_assets', 'memories', 'rate_limits', 'tracks', 'project_attachments')
    ),
    'functions', (
      select jsonb_agg(jsonb_build_object(
        'name', p.proname,
        'anon', has_function_privilege('anon', p.oid, 'execute'),
        'authenticated', has_function_privilege('authenticated', p.oid, 'execute')
      ) order by p.proname)
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname in ('save_project', 'set_project_featured', 'claim_unused_media', 'hit_rate_limit',
                          'memory_counts', 'backend_security_report', 'set_updated_at', 'add_track')
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Lock the public API out of the new tables and function
-- ---------------------------------------------------------------------------

alter table public.tracks enable row level security;
alter table public.project_attachments enable row level security;
drop policy if exists "no public access" on public.tracks;
create policy "no public access" on public.tracks as restrictive for all to anon, authenticated using (false) with check (false);
drop policy if exists "no public access" on public.project_attachments;
create policy "no public access" on public.project_attachments as restrictive for all to anon, authenticated using (false) with check (false);

revoke all on table public.tracks, public.project_attachments from public, anon, authenticated;
grant select, insert, update, delete on table public.tracks, public.project_attachments to service_role;

revoke all on function public.add_track(jsonb) from public, anon, authenticated;
grant execute on function public.add_track(jsonb) to service_role;
-- create or replace keeps earlier grants; these make sure of it
revoke all on function public.save_project(text, jsonb) from public, anon, authenticated;
revoke all on function public.claim_unused_media(text[], integer) from public, anon, authenticated;
revoke all on function public.backend_security_report() from public, anon, authenticated;
grant execute on function public.save_project(text, jsonb) to service_role;
grant execute on function public.claim_unused_media(text[], integer) to service_role;
grant execute on function public.backend_security_report() to service_role;

-- let the API see the new tables and functions right away
notify pgrst, 'reload schema';
