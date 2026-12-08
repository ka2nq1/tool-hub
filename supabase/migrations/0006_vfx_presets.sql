-- Online VFX lab: presets are saved over (same effect + name + author) and remember which vfx-lab
-- version they were tuned in; admins can remove any.

alter table public.vfx_presets add column version text;
alter table public.vfx_presets add column updated_at timestamptz not null default now();
create index vfx_presets_effect on public.vfx_presets (effect);

create policy "update own" on public.vfx_presets for update to authenticated
    using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy "delete own" on public.vfx_presets;
create policy "delete own" on public.vfx_presets for delete to authenticated
    using (author_id = auth.uid() or public.is_admin());
