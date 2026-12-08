-- Profile editing: a person changes their own name (already allowed) and avatar. Avatars live in the
-- public `avatars` bucket under `<user id>/…`; only the owner writes or removes there.

grant update (avatar_url) on public.profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy "toolhub avatars read" on storage.objects for select to authenticated
    using (bucket_id = 'avatars');
create policy "toolhub avatars upload" on storage.objects for insert to authenticated
    with check (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);
create policy "toolhub avatars delete" on storage.objects for delete to authenticated
    using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text);
