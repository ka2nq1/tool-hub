-- ToolHub schema: profiles, tools, versions, rights, social, requests, feedback, presets, storage.
-- Rights live here (RLS), not in the clients: the catalog and the CLI can only do what these allow.

-- ─── Profiles ──────────────────────────────────────────────────────────────────

create table public.profiles (
    id          uuid primary key references auth.users on delete cascade,
    email       text not null unique,
    name        text,
    avatar_url  text,
    role        text not null default 'user' check (role in ('user', 'admin')),
    onboarding  jsonb not null default '{}',
    created_at  timestamptz not null default now()
);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
    select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- Only company accounts get in: a sign-up from any other domain fails here, whatever the client did.
-- The first person to sign in becomes the admin.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if lower(split_part(new.email, '@', 2)) <> 'hitplay.games' then
        raise exception 'ToolHub is for @hitplay.games accounts only';
    end if;
    insert into profiles (id, email, name, avatar_url, role)
    values (
        new.id,
        new.email,
        coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
        new.raw_user_meta_data ->> 'avatar_url',
        case when exists (select 1 from profiles) then 'user' else 'admin' end
    );
    return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
    for each row execute function public.handle_new_user();

-- ─── Tools and versions ────────────────────────────────────────────────────────

create table public.tools (
    id               text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
    name             text not null,
    summary          text not null,
    kind             text not null check (kind in ('runtime', 'editor', 'build', 'skill', 'mixed')),
    tags             text[] not null default '{}',
    status           text not null default 'experimental' check (status in ('experimental', 'stable', 'deprecated')),
    verified         boolean not null default false,
    owner_id         uuid not null default auth.uid() references public.profiles,
    latest_version   text,
    likes_count      int not null default 0,
    reviews_count    int not null default 0,
    rating_avg       numeric(3, 2),
    downloads_count  int not null default 0,
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now()
);

create table public.tool_maintainers (
    tool_id     text references public.tools on delete cascade,
    user_id     uuid references public.profiles on delete cascade,
    granted_by  uuid default auth.uid() references public.profiles,
    created_at  timestamptz not null default now(),
    primary key (tool_id, user_id)
);

create function public.can_publish(tool text) returns boolean
language sql stable security definer set search_path = public as $$
    select is_admin()
        or exists (select 1 from tools where id = tool and owner_id = auth.uid())
        or exists (select 1 from tool_maintainers where tool_id = tool and user_id = auth.uid());
$$;

-- A published version never changes: no update policy, files are write-once in storage.
create table public.tool_versions (
    tool_id       text references public.tools on delete cascade,
    version       text not null check (version ~ '^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$'),
    manifest      jsonb not null,
    readme        text,
    integration   text,
    changelog     text,
    file_count    int not null default 0,
    size_kb       int,
    preview       text[] not null default '{}',
    demo_url      text,
    published_by  uuid not null default auth.uid() references public.profiles,
    created_at    timestamptz not null default now(),
    primary key (tool_id, version)
);

-- Owner and verified are the two fields a maintainer must not touch.
create function public.guard_tool_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if auth.uid() is null then return new; end if; -- counters, from triggers
    if new.verified is distinct from old.verified and not is_admin() then
        raise exception 'only an admin can change verified';
    end if;
    if new.owner_id is distinct from old.owner_id and not (old.owner_id = auth.uid() or is_admin()) then
        raise exception 'only the owner or an admin can transfer a tool';
    end if;
    return new;
end $$;

create trigger guard_tool_update before update on public.tools
    for each row execute function public.guard_tool_update();

-- ─── Social ────────────────────────────────────────────────────────────────────

create table public.likes (
    tool_id     text references public.tools on delete cascade,
    user_id     uuid default auth.uid() references public.profiles on delete cascade,
    created_at  timestamptz not null default now(),
    primary key (tool_id, user_id)
);

create table public.reviews (
    id            bigint generated always as identity primary key,
    tool_id       text not null references public.tools on delete cascade,
    version       text not null,
    user_id       uuid not null default auth.uid() references public.profiles on delete cascade,
    rating        int not null check (rating between 1 and 5),
    body          text not null default '',
    author_reply  text,
    reply_by      uuid references public.profiles,
    replied_at    timestamptz,
    created_at    timestamptz not null default now(),
    unique (tool_id, version, user_id)
);

create table public.installs (
    id          bigint generated always as identity primary key,
    tool_id     text not null references public.tools on delete cascade,
    version     text not null,
    project     text not null,
    user_id     uuid not null default auth.uid() references public.profiles on delete cascade,
    created_at  timestamptz not null default now()
);

create function public.refresh_tool_counters() returns trigger
language plpgsql security definer set search_path = public as $$
declare t text := coalesce(new.tool_id, old.tool_id);
begin
    update tools set
        likes_count = (select count(*) from likes where tool_id = t),
        reviews_count = (select count(*) from reviews where tool_id = t),
        rating_avg = (select round(avg(rating)::numeric, 2) from reviews where tool_id = t),
        downloads_count = (select count(*) from installs where tool_id = t)
    where id = t;
    return null;
end $$;

create trigger likes_counters after insert or delete on public.likes for each row execute function public.refresh_tool_counters();
create trigger reviews_counters after insert or update or delete on public.reviews for each row execute function public.refresh_tool_counters();
create trigger installs_counters after insert on public.installs for each row execute function public.refresh_tool_counters();

-- The author's answer goes through here: a reviewer may edit their review, a maintainer only the reply.
create function public.reply_to_review(review bigint, reply text) returns void
language plpgsql security definer set search_path = public as $$
declare t text;
begin
    select tool_id into t from reviews where id = review;
    if t is null or not can_publish(t) then raise exception 'only the tool''s maintainers can reply'; end if;
    update reviews set author_reply = nullif(trim(reply), ''), reply_by = auth.uid(), replied_at = now() where id = review;
end $$;

-- ─── Packs, requests, feedback, presets ────────────────────────────────────────

create table public.packs (
    id          text primary key default substr(md5(random()::text), 1, 6),
    specs       text[] not null check (cardinality(specs) > 0),
    created_by  uuid not null default auth.uid() references public.profiles,
    created_at  timestamptz not null default now()
);

create table public.requests (
    id           bigint generated always as identity primary key,
    title        text not null,
    body         text not null default '',
    author_id    uuid not null default auth.uid() references public.profiles,
    status       text not null default 'open' check (status in ('open', 'taken', 'done', 'rejected')),
    taken_by     uuid references public.profiles,
    tool_id      text references public.tools on delete set null,
    votes_count  int not null default 0,
    created_at   timestamptz not null default now()
);

create table public.request_votes (
    request_id  bigint references public.requests on delete cascade,
    user_id     uuid default auth.uid() references public.profiles on delete cascade,
    primary key (request_id, user_id)
);

create table public.request_comments (
    id          bigint generated always as identity primary key,
    request_id  bigint not null references public.requests on delete cascade,
    user_id     uuid not null default auth.uid() references public.profiles on delete cascade,
    body        text not null,
    created_at  timestamptz not null default now()
);

create function public.refresh_request_votes() returns trigger
language plpgsql security definer set search_path = public as $$
declare r bigint := coalesce(new.request_id, old.request_id);
begin
    update requests set votes_count = (select count(*) from request_votes where request_id = r) where id = r;
    return null;
end $$;

create trigger request_votes_counter after insert or delete on public.request_votes
    for each row execute function public.refresh_request_votes();

-- "I'll take it" / "done": anyone can take an open request; the taker, the author or an admin moves it on.
create function public.set_request_status(request bigint, next text, tool text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r requests;
begin
    select * into r from requests where id = request;
    if r.id is null then raise exception 'no such request'; end if;
    if next = 'taken' and r.status = 'open' then
        update requests set status = 'taken', taken_by = auth.uid() where id = request;
    elsif next = 'open' and (r.taken_by = auth.uid() or is_admin()) then
        update requests set status = 'open', taken_by = null where id = request;
    elsif next = 'done' and (r.taken_by = auth.uid() or r.author_id = auth.uid() or is_admin()) then
        update requests set status = 'done', tool_id = coalesce(tool, r.tool_id) where id = request;
    elsif next = 'rejected' and (r.author_id = auth.uid() or is_admin()) then
        update requests set status = 'rejected' where id = request;
    else
        raise exception 'not allowed';
    end if;
end $$;

create table public.platform_feedback (
    id          bigint generated always as identity primary key,
    user_id     uuid not null default auth.uid() references public.profiles on delete cascade,
    kind        text not null check (kind in ('bug', 'idea', 'other')),
    body        text not null,
    page        text,
    status      text not null default 'new' check (status in ('new', 'seen', 'done')),
    created_at  timestamptz not null default now()
);

create table public.vfx_presets (
    id          bigint generated always as identity primary key,
    effect      text not null,
    name        text not null,
    config      jsonb not null,
    author_id   uuid not null default auth.uid() references public.profiles on delete cascade,
    public      boolean not null default true,
    created_at  timestamptz not null default now(),
    unique (effect, name, author_id)
);

-- ─── Row level security ────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.tools enable row level security;
alter table public.tool_maintainers enable row level security;
alter table public.tool_versions enable row level security;
alter table public.likes enable row level security;
alter table public.reviews enable row level security;
alter table public.installs enable row level security;
alter table public.packs enable row level security;
alter table public.requests enable row level security;
alter table public.request_votes enable row level security;
alter table public.request_comments enable row level security;
alter table public.platform_feedback enable row level security;
alter table public.vfx_presets enable row level security;

-- Everything is readable by any signed-in colleague; nothing by anyone else.
create policy "read" on public.profiles for select to authenticated using (true);
create policy "read" on public.tools for select to authenticated using (true);
create policy "read" on public.tool_maintainers for select to authenticated using (true);
create policy "read" on public.tool_versions for select to authenticated using (true);
create policy "read" on public.likes for select to authenticated using (true);
create policy "read" on public.reviews for select to authenticated using (true);
create policy "read" on public.installs for select to authenticated using (true);
create policy "read" on public.packs for select to authenticated using (true);
create policy "read" on public.requests for select to authenticated using (true);
create policy "read" on public.request_votes for select to authenticated using (true);
create policy "read" on public.request_comments for select to authenticated using (true);
create policy "read" on public.vfx_presets for select to authenticated using (public or author_id = auth.uid());
create policy "read own" on public.platform_feedback for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Profiles: a person edits their own name and onboarding state; role is not theirs to edit.
revoke update on public.profiles from authenticated;
grant update (name, onboarding) on public.profiles to authenticated;
create policy "edit own" on public.profiles for update to authenticated using (id = auth.uid());
create policy "admin" on public.profiles for update to authenticated using (public.is_admin());
grant update (role) on public.profiles to authenticated; -- only reachable through the admin policy
create function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if new.role is distinct from old.role and not is_admin() then raise exception 'only an admin can change roles'; end if;
    return new;
end $$;
create trigger guard_profile_role before update on public.profiles for each row execute function public.guard_profile_role();

-- Tools: anyone adds one (and owns it); owner, maintainers and admins edit; admins delete.
create policy "add" on public.tools for insert to authenticated with check (owner_id = auth.uid() and not verified);
create policy "edit" on public.tools for update to authenticated using (public.can_publish(id));
create policy "delete" on public.tools for delete to authenticated using (public.is_admin());

create policy "grant" on public.tool_maintainers for insert to authenticated
    with check (exists (select 1 from public.tools where id = tool_id and owner_id = auth.uid()) or public.is_admin());
create policy "revoke" on public.tool_maintainers for delete to authenticated
    using (exists (select 1 from public.tools where id = tool_id and owner_id = auth.uid()) or public.is_admin() or user_id = auth.uid());

create policy "publish" on public.tool_versions for insert to authenticated
    with check (public.can_publish(tool_id) and published_by = auth.uid());
create policy "delete" on public.tool_versions for delete to authenticated using (public.is_admin());

create policy "insert own" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "delete own" on public.likes for delete to authenticated using (user_id = auth.uid());

create policy "write own" on public.reviews for insert to authenticated with check (user_id = auth.uid());
revoke update on public.reviews from authenticated;
grant update (rating, body, version) on public.reviews to authenticated;
create policy "edit own" on public.reviews for update to authenticated using (user_id = auth.uid());
create policy "delete own" on public.reviews for delete to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "insert own" on public.installs for insert to authenticated with check (user_id = auth.uid());
create policy "insert own" on public.packs for insert to authenticated with check (created_by = auth.uid());

create policy "insert own" on public.requests for insert to authenticated with check (author_id = auth.uid());
revoke update on public.requests from authenticated;
grant update (title, body) on public.requests to authenticated;
create policy "edit own" on public.requests for update to authenticated using (author_id = auth.uid() or public.is_admin());
create policy "delete" on public.requests for delete to authenticated using (author_id = auth.uid() or public.is_admin());
create policy "insert own" on public.request_votes for insert to authenticated with check (user_id = auth.uid());
create policy "delete own" on public.request_votes for delete to authenticated using (user_id = auth.uid());
create policy "insert own" on public.request_comments for insert to authenticated with check (user_id = auth.uid());
create policy "delete own" on public.request_comments for delete to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "insert own" on public.platform_feedback for insert to authenticated with check (user_id = auth.uid());
revoke update on public.platform_feedback from authenticated;
grant update (status) on public.platform_feedback to authenticated;
create policy "admin" on public.platform_feedback for update to authenticated using (public.is_admin());

create policy "insert own" on public.vfx_presets for insert to authenticated with check (author_id = auth.uid());
create policy "delete own" on public.vfx_presets for delete to authenticated using (author_id = auth.uid());

-- ─── Storage ───────────────────────────────────────────────────────────────────
-- packages/<tool>/<version>/…  private; previews/<tool>/<version>/…  public (catalog cards).
-- Write-once: no update policy, and nothing can be added to a version that is already published.

insert into storage.buckets (id, name, public, file_size_limit)
values ('packages', 'packages', false, 52428800), ('previews', 'previews', true, 5242880)
on conflict (id) do nothing;

create function public.can_upload(path text) returns boolean
language sql stable security definer set search_path = public as $$
    select can_publish(split_part(path, '/', 1))
        and not exists (select 1 from tool_versions where tool_id = split_part(path, '/', 1) and version = split_part(path, '/', 2));
$$;

create policy "toolhub read packages" on storage.objects for select to authenticated using (bucket_id = 'packages');
create policy "toolhub upload" on storage.objects for insert to authenticated
    with check (bucket_id in ('packages', 'previews') and public.can_upload(name));
create policy "toolhub admin delete" on storage.objects for delete to authenticated
    using (bucket_id in ('packages', 'previews') and public.is_admin());
