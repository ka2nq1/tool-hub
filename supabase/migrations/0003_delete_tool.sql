-- A tool can be deleted by its owner or an admin (was: admins only).
-- The catalog removes the tool's files from storage first (while the row still names the owner),
-- then the row; versions, likes, reviews, installs and maintainers go with it (on delete cascade).

create function public.can_delete_tool(tool text) returns boolean
language sql stable security definer set search_path = public as $$
    select is_admin() or exists (select 1 from tools where id = tool and owner_id = auth.uid());
$$;

drop policy "delete" on public.tools;
create policy "delete" on public.tools for delete to authenticated using (public.can_delete_tool(id));

drop policy "delete" on public.tool_versions;
create policy "delete" on public.tool_versions for delete to authenticated using (public.can_delete_tool(tool_id));

-- Storage: removing an object needs select as well as delete. Previews are public and demos end up
-- on GitHub Pages anyway, so any signed-in user may list them.
create policy "toolhub read previews and demos" on storage.objects for select to authenticated
    using (bucket_id in ('previews', 'demos'));

drop policy "toolhub admin delete" on storage.objects;
drop policy "toolhub admin delete demos" on storage.objects;
create policy "toolhub delete tool files" on storage.objects for delete to authenticated
    using (bucket_id in ('packages', 'previews', 'demos') and public.can_delete_tool(split_part(name, '/', 1)));
