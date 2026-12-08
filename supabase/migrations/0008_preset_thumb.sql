-- A preset keeps a small picture of how it looks (a 256px WebP data URL from the lab's view).
alter table public.vfx_presets add column thumb text check (thumb is null or length(thumb) < 120000);
