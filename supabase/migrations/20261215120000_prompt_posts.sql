-- AI prompt posts: a prompt, the pictures and videos it made (shown as a gallery),
-- and the write-up around them. They live at /prompts/<slug>.
-- Run after the earlier migrations. Safe to run again.

-- ---------------------------------------------------------------------------
-- The posts and their galleries
-- ---------------------------------------------------------------------------

create table if not exists public.prompt_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 1 and 90),
  -- under the title, in search results and link previews
  subtitle text not null check (char_length(subtitle) between 1 and 200),
  -- a few plain paragraphs before the gallery
  intro text not null check (char_length(intro) between 1 and 1200),
  -- the full prompt, shown with a copy button
  prompt text not null check (char_length(prompt) between 1 and 12000),
  -- the rest of the write-up, as the dashboard's editor writes it (same shape as a project's story)
  body jsonb check (body is null or (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 500000)),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  made_on date not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists prompt_posts_published on public.prompt_posts (made_on desc, created_at desc) where status = 'published';
drop trigger if exists prompt_posts_updated_at on public.prompt_posts;
create trigger prompt_posts_updated_at before update on public.prompt_posts
  for each row execute function public.set_updated_at();

comment on table public.prompt_posts is 'AI prompts shared on the site with what they made. Drafts (status = draft) are only visible in the dashboard.';

create table if not exists public.prompt_media (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompt_posts (id) on delete cascade,
  position integer not null default 0,
  media_type text not null check (media_type in ('image', 'video')),
  src text not null check (char_length(src) between 1 and 2000),
  public_id text not null references public.media_assets (public_id),
  alt text not null check (char_length(alt) between 1 and 500),
  width integer not null check (width between 1 and 20000),
  height integer not null check (height between 1 and 20000),
  poster_src text check (char_length(poster_src) between 1 and 2000),
  poster_public_id text references public.media_assets (public_id),
  -- which part stays in view when the gallery crops it into a tile (percent from the left and top)
  focus_x smallint not null default 50 check (focus_x between 0 and 100),
  focus_y smallint not null default 50 check (focus_y between 0 and 100),
  created_at timestamptz not null default now(),
  unique (prompt_id, public_id),
  constraint prompt_media_video_has_poster check ((media_type = 'video') = (poster_src is not null and poster_public_id is not null))
);

create index if not exists prompt_media_post on public.prompt_media (prompt_id, position);
create index if not exists prompt_media_asset on public.prompt_media (public_id);
create index if not exists prompt_media_poster on public.prompt_media (poster_public_id) where poster_public_id is not null;

comment on table public.prompt_media is 'The pictures and videos in a prompt post''s gallery, in order.';

-- ---------------------------------------------------------------------------
-- Saving a prompt post: the post and its gallery in one transaction
-- ---------------------------------------------------------------------------

-- Creates a post (p_original_slug null) or updates the one at p_original_slug. The
-- uploads it uses are locked so the clean-up can't delete them halfway through,
-- and the gallery becomes exactly the pictures sent, in the order sent. Returns the slug.
create or replace function public.save_prompt(p_original_slug text, p_prompt jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_media text[];
  v_locked integer;
  v_tags text[];
  v_slug text;
  v_id uuid;
begin
  select coalesce(array_agg(distinct id), '{}') into v_media
    from (
      select m ->> 'public_id' as id from jsonb_array_elements(coalesce(p_prompt -> 'media', '[]'::jsonb)) as m
      union all
      select m ->> 'poster_public_id' from jsonb_array_elements(coalesce(p_prompt -> 'media', '[]'::jsonb)) as m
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

  select coalesce(array_agg(value order by ordinality), '{}') into v_tags
    from jsonb_array_elements_text(coalesce(p_prompt -> 'tags', '[]'::jsonb)) with ordinality;

  if p_original_slug is null then
    insert into public.prompt_posts (slug, title, subtitle, intro, prompt, body, tags, made_on, status)
    values (
      p_prompt ->> 'slug', p_prompt ->> 'title', p_prompt ->> 'subtitle', p_prompt ->> 'intro', p_prompt ->> 'prompt',
      nullif(p_prompt -> 'body', 'null'::jsonb), v_tags, (p_prompt ->> 'made_on')::date, p_prompt ->> 'status'
    )
    returning id, slug into v_id, v_slug;
  else
    update public.prompt_posts set
      slug = p_prompt ->> 'slug',
      title = p_prompt ->> 'title',
      subtitle = p_prompt ->> 'subtitle',
      intro = p_prompt ->> 'intro',
      prompt = p_prompt ->> 'prompt',
      body = nullif(p_prompt -> 'body', 'null'::jsonb),
      tags = v_tags,
      made_on = (p_prompt ->> 'made_on')::date,
      status = p_prompt ->> 'status'
    where slug = p_original_slug
    returning id, slug into v_id, v_slug;
    if v_slug is null then
      raise exception 'prompt_not_found' using errcode = 'P0002';
    end if;
  end if;

  delete from public.prompt_media where prompt_id = v_id;
  insert into public.prompt_media (prompt_id, position, media_type, src, public_id, alt, width, height, poster_src, poster_public_id, focus_x, focus_y)
  select v_id, (ordinality - 1)::integer, m ->> 'media_type', m ->> 'src', m ->> 'public_id', m ->> 'alt',
         (m ->> 'width')::integer, (m ->> 'height')::integer, m ->> 'poster_src', m ->> 'poster_public_id',
         coalesce((m ->> 'focus_x')::smallint, 50), coalesce((m ->> 'focus_y')::smallint, 50)
    from jsonb_array_elements(coalesce(p_prompt -> 'media', '[]'::jsonb)) with ordinality as t(m, ordinality);

  if cardinality(v_media) > 0 then
    update public.media_assets set status = 'ready'
     where public_id = any (v_media) and status = 'pending';
  end if;

  return v_slug;
end;
$$;

-- ---------------------------------------------------------------------------
-- The clean-up must leave a prompt's pictures and videos alone
-- ---------------------------------------------------------------------------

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
       and not exists (select 1 from public.project_attachments pa where pa.public_id = v.public_id)
       and not exists (select 1 from public.prompt_media pm where pm.public_id = v.public_id or pm.poster_public_id = v.public_id) then
      update public.media_assets set status = 'deleting' where public_id = v.public_id;
      v.status := 'deleting';
      return next v;
    end if;
  end loop;
end;
$$;

-- The security report (npm run doctor) covers the new tables and function too.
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
      where n.nspname = 'public'
        and c.relname in ('projects', 'media_assets', 'memories', 'rate_limits', 'tracks', 'project_attachments', 'site_settings', 'prompt_posts', 'prompt_media')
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
        and p.proname in ('save_project', 'save_prompt', 'set_project_featured', 'claim_unused_media', 'hit_rate_limit',
                          'memory_counts', 'backend_security_report', 'set_updated_at', 'add_track')
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Lock the public API out, like every other table
-- ---------------------------------------------------------------------------

alter table public.prompt_posts enable row level security;
alter table public.prompt_media enable row level security;
drop policy if exists "no public access" on public.prompt_posts;
create policy "no public access" on public.prompt_posts as restrictive for all to anon, authenticated using (false) with check (false);
drop policy if exists "no public access" on public.prompt_media;
create policy "no public access" on public.prompt_media as restrictive for all to anon, authenticated using (false) with check (false);

revoke all on table public.prompt_posts, public.prompt_media from public, anon, authenticated;
grant select, insert, update, delete on table public.prompt_posts, public.prompt_media to service_role;

revoke all on function public.save_prompt(text, jsonb) from public, anon, authenticated;
revoke all on function public.claim_unused_media(text[], integer) from public, anon, authenticated;
revoke all on function public.backend_security_report() from public, anon, authenticated;
grant execute on function public.save_prompt(text, jsonb) to service_role;
grant execute on function public.claim_unused_media(text[], integer) to service_role;
grant execute on function public.backend_security_report() to service_role;

-- let the API see the new tables right away
notify pgrst, 'reload schema';
