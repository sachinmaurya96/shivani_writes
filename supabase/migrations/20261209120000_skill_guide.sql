-- "How to use it": a write-up shown under a project's skill download, with examples.
-- Run after 20261208120000_music_and_attachments.sql. Safe to run again.

alter table public.projects add column if not exists guide jsonb check (guide is null or jsonb_typeof(guide) = 'object');

comment on column public.projects.guide is 'How to use the project''s skill file, from the dashboard''s editor (same shape as story).';

-- ---------------------------------------------------------------------------
-- Saving a project now saves its guide too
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
      slug, title, summary, description, story, guide,
      media_type, media_src, media_public_id, media_alt, media_width, media_height,
      poster_src, poster_public_id, demo_url, github_url, tags, made_on, prompt, status, featured
    ) values (
      p_project ->> 'slug', p_project ->> 'title', p_project ->> 'summary', v_description,
      nullif(p_project -> 'story', 'null'::jsonb), nullif(p_project -> 'guide', 'null'::jsonb),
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
      guide = nullif(p_project -> 'guide', 'null'::jsonb),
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

revoke all on function public.save_project(text, jsonb) from public, anon, authenticated;
grant execute on function public.save_project(text, jsonb) to service_role;

-- let the API see the new column right away
notify pgrst, 'reload schema';
