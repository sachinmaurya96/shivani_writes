-- The memory booth's winter garland: "snow" joins sakura, wisteria and maple.
-- Run after the earlier migrations. Safe to run again.

alter table public.memories drop constraint if exists memories_frame_check;
alter table public.memories add constraint memories_frame_check check (frame in ('sakura', 'wisteria', 'maple', 'snow'));

notify pgrst, 'reload schema';
