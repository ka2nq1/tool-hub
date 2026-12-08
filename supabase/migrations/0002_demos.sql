-- Built demos: published with the version into the private `demos` bucket, then copied to GitHub
-- Pages by .github/workflows/demos.yml — another origin than the catalog, so demo code never runs
-- next to a ToolHub session.
insert into storage.buckets (id, name, public, file_size_limit)
values ('demos', 'demos', false, 52428800)
on conflict (id) do nothing;

create policy "toolhub upload demos" on storage.objects for insert to authenticated
    with check (bucket_id = 'demos' and public.can_upload(name));
create policy "toolhub admin delete demos" on storage.objects for delete to authenticated
    using (bucket_id = 'demos' and public.is_admin());
