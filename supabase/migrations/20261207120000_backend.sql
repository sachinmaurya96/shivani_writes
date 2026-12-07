-- Shivani's garden: projects, their uploaded media, the memory wall and rate limits.
--
-- Only the website's server talks to these tables, using the secret key (which
-- bypasses row level security). The public API roles, anon and authenticated,
-- get no access at all: RLS is on with a deny-all policy, their table grants are
-- revoked, and they can't call any of the functions below.

-- ---------------------------------------------------------------------------
-- Uploads the dashboard sent to Cloudinary
-- ---------------------------------------------------------------------------

-- A row is made when the dashboard asks to upload a file, before the file exists,
-- so nothing reaches Cloudinary without a record here. That record is what lets
-- the clean-up delete unused uploads safely, and never anything else.
create table public.media_assets (
  public_id text primary key check (char_length(public_id) between 1 and 255),
  resource_type text not null check (resource_type in ('image', 'video')),
  -- 'media' is a project's picture or video, 'poster' a video's cover image
  purpose text not null check (purpose in ('media', 'poster')),
  -- pending: upload allowed, not used by a project yet
  -- ready: checked with Cloudinary and attached to a project at least once
  -- deleting: claimed by the clean-up; can no longer be attached
  status text not null default 'pending' check (status in ('pending', 'ready', 'deleting')),
  format text check (char_length(format) <= 10),
  bytes bigint check (bytes >= 0),
  width integer check (width > 0),
  height integer check (height > 0),
  version bigint check (version > 0),
  secure_url text check (char_length(secure_url) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_assets_checked check (
    status <> 'ready'
    or (format is not null and bytes is not null and width is not null and height is not null and version is not null and secure_url is not null)
  ),
  constraint media_assets_poster_is_image check (purpose <> 'poster' or resource_type = 'image')
);

create index media_assets_cleanup on public.media_assets (status, updated_at);

comment on table public.media_assets is 'Every file the dashboard uploaded to Cloudinary. Unused ones are deleted by the clean-up.';

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 1 and 90),
  summary text not null check (char_length(summary) between 1 and 240),
  -- the story as plain paragraphs, for search results and previews
  description text[] not null check (cardinality(description) between 1 and 5000),
  -- the story with titles, lists and quotes, as the dashboard's editor writes it
  story jsonb check (story is null or (jsonb_typeof(story) = 'object' and octet_length(story::text) <= 500000)),
  media_type text not null check (media_type in ('image', 'video')),
  media_src text not null check (char_length(media_src) between 1 and 2000),
  -- null for pictures that ship with the site (public/projects/...)
  media_public_id text references public.media_assets (public_id),
  media_alt text not null check (char_length(media_alt) between 1 and 500),
  media_width integer not null check (media_width between 1 and 20000),
  media_height integer not null check (media_height between 1 and 20000),
  poster_src text check (char_length(poster_src) between 1 and 2000),
  poster_public_id text references public.media_assets (public_id),
  demo_url text check (char_length(demo_url) between 1 and 2000),
  github_url text check (char_length(github_url) between 1 and 2000),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  made_on date not null,
  prompt text check (char_length(prompt) between 1 and 8000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_video_has_poster check ((media_type = 'video') = (poster_src is not null)),
  constraint projects_poster_only_for_video check (media_type = 'video' or poster_public_id is null)
);

-- only one project is pinned to the home page at a time
create unique index projects_single_featured on public.projects (featured) where featured;
create index projects_published on public.projects (made_on desc, created_at desc) where status = 'published';
create index projects_media on public.projects (media_public_id) where media_public_id is not null;
create index projects_poster on public.projects (poster_public_id) where poster_public_id is not null;

comment on table public.projects is 'Projects shown on the site. Drafts (status = draft) are only visible in the dashboard.';

-- ---------------------------------------------------------------------------
-- The memory wall
-- ---------------------------------------------------------------------------

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- uploading: reserved while the photo goes to Cloudinary (never shown anywhere)
  -- pending: waiting for approval; approved: on the wall; rejected: kept private
  status text not null default 'uploading' check (status in ('uploading', 'pending', 'approved', 'rejected')),
  -- the photo is an "authenticated" Cloudinary asset: it can only be fetched with a signed URL
  public_id text not null unique check (char_length(public_id) between 1 and 255),
  delivery_type text not null default 'authenticated' check (delivery_type = 'authenticated'),
  version bigint check (version > 0),
  format text check (char_length(format) <= 10),
  width integer check (width > 0),
  height integer check (height > 0),
  bytes integer check (bytes > 0),
  frame text not null check (frame in ('sakura', 'wisteria', 'maple')),
  seed integer not null check (seed >= 0),
  words text not null default '' check (char_length(words) <= 80),
  name text check (name is null or char_length(name) between 1 and 24),
  taken_at date not null,
  reviewed_at timestamptz,
  constraint memories_uploaded check (
    status = 'uploading'
    or (version is not null and format is not null and width is not null and height is not null and bytes is not null)
  )
);

create index memories_wall on public.memories (created_at desc, id desc) where status = 'approved';
create index memories_queue on public.memories (status, created_at desc);

comment on table public.memories is 'Prints visitors pinned to the memory wall. Only approved ones are shown publicly.';

-- ---------------------------------------------------------------------------
-- Rate limits (sign-in attempts, memory submissions)
-- ---------------------------------------------------------------------------

-- Counts per fixed time window. Buckets hold a hash of the visitor's address, never the address itself.
create table public.rate_limits (
  bucket text not null check (char_length(bucket) between 1 and 200),
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);

comment on table public.rate_limits is 'Hit counters for rate limiting. Old windows are pruned automatically.';

-- ---------------------------------------------------------------------------
-- Keep updated_at current
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger media_assets_updated_at before update on public.media_assets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Functions the server calls
-- ---------------------------------------------------------------------------

-- Creates a project (p_original_slug null) or updates the one at p_original_slug,
-- in one transaction: pinning it unpins the others, and the uploads it uses are
-- locked so the clean-up can't delete them halfway through. Returns the slug.
create function public.save_project(p_original_slug text, p_project jsonb)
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
begin
  select coalesce(array_agg(distinct id), '{}') into v_media
    from unnest(array[p_project ->> 'media_public_id', p_project ->> 'poster_public_id']) as id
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
    returning slug into v_slug;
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
    returning slug into v_slug;
    if v_slug is null then
      raise exception 'project_not_found' using errcode = 'P0002';
    end if;
  end if;

  if cardinality(v_media) > 0 then
    update public.media_assets set status = 'ready'
     where public_id = any (v_media) and status = 'pending';
  end if;

  return v_slug;
end;
$$;

-- Pins a published project to the home page (unpinning the rest), or unpins it.
-- Returns false when there's no such published project.
create function public.set_project_featured(p_slug text, p_featured boolean)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not p_featured then
    update public.projects set featured = false where slug = p_slug;
    return found;
  end if;
  if not exists (select 1 from public.projects where slug = p_slug and status = 'published') then
    return false;
  end if;
  update public.projects set featured = false where featured and slug <> p_slug;
  update public.projects set featured = true where slug = p_slug;
  return true;
end;
$$;

-- Marks uploads no project uses as 'deleting' and returns them, so the server can
-- delete the files and then forget the rows. With p_public_ids it claims just
-- those (released by an edit or a delete); without, it sweeps up what was left
-- behind: uploads never attached within a day, detached ones, and earlier
-- deletions that didn't finish. Rows a save is using are skipped.
create function public.claim_unused_media(p_public_ids text[] default null, p_limit integer default 20)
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
    -- each statement sees what other transactions have committed since, so a fresh reference is never missed
    if not exists (
      select 1 from public.projects p
       where p.media_public_id = v.public_id or p.poster_public_id = v.public_id
    ) then
      update public.media_assets set status = 'deleting' where public_id = v.public_id;
      v.status := 'deleting';
      return next v;
    end if;
  end loop;
end;
$$;

-- Counts one hit against a limit and says whether it's still allowed.
-- p_limit hits per window of p_window_seconds, counted atomically.
create function public.hit_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_start timestamptz;
  v_hits integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid_rate_limit' using errcode = 'P0001';
  end if;
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits as r (bucket, window_start, hits)
  values (p_bucket, v_start, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  -- now and then, clear windows that ended long ago
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_limit;
end;
$$;

-- How many memories are in each state, for the dashboard.
create function public.memory_counts()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'pending', count(*) filter (where status = 'pending'),
    'approved', count(*) filter (where status = 'approved'),
    'rejected', count(*) filter (where status = 'rejected'),
    'uploading', count(*) filter (where status = 'uploading')
  )
  from public.memories;
$$;

-- What the public API roles can reach, for `npm run doctor` to check.
create function public.backend_security_report()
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
      where n.nspname = 'public' and c.relname in ('projects', 'media_assets', 'memories', 'rate_limits')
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
                          'memory_counts', 'backend_security_report', 'set_updated_at')
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Lock the public API out
-- ---------------------------------------------------------------------------

alter table public.media_assets enable row level security;
alter table public.projects enable row level security;
alter table public.memories enable row level security;
alter table public.rate_limits enable row level security;

create policy "no public access" on public.media_assets as restrictive for all to anon, authenticated using (false) with check (false);
create policy "no public access" on public.projects as restrictive for all to anon, authenticated using (false) with check (false);
create policy "no public access" on public.memories as restrictive for all to anon, authenticated using (false) with check (false);
create policy "no public access" on public.rate_limits as restrictive for all to anon, authenticated using (false) with check (false);

revoke all on table public.media_assets, public.projects, public.memories, public.rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.media_assets, public.projects, public.memories, public.rate_limits to service_role;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.save_project(text, jsonb) from public, anon, authenticated;
revoke all on function public.set_project_featured(text, boolean) from public, anon, authenticated;
revoke all on function public.claim_unused_media(text[], integer) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.memory_counts() from public, anon, authenticated;
revoke all on function public.backend_security_report() from public, anon, authenticated;

grant execute on function public.save_project(text, jsonb) to service_role;
grant execute on function public.set_project_featured(text, boolean) to service_role;
grant execute on function public.claim_unused_media(text[], integer) to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.memory_counts() to service_role;
grant execute on function public.backend_security_report() to service_role;
