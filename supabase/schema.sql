-- Manifest Texas platform: database schema
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.
-- Safe to re-run: every statement checks before it creates.

-- ---------- team roles ----------
create table if not exists public.team (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('admin','door')),
  added_at timestamptz not null default now()
);
alter table public.team enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.team where user_id = auth.uid() and role = 'admin')
$$;
create or replace function public.is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.team where user_id = auth.uid())
$$;

drop policy if exists team_read on public.team;
create policy team_read on public.team for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists team_write on public.team;
create policy team_write on public.team for all using (public.is_admin()) with check (public.is_admin());

-- Admins add or remove team members by email from HQ > Settings.
create or replace function public.set_team_member(member_email text, member_role text)
returns text language plpgsql security definer set search_path = public, auth as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Only admins can change the team'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(member_email)) limit 1;
  if uid is null then return 'not_found'; end if;
  if member_role is null or member_role = '' then
    if uid = auth.uid() then raise exception 'You cannot remove yourself'; end if;
    delete from public.team where user_id = uid; return 'removed';
  end if;
  insert into public.team(user_id, role) values (uid, member_role)
    on conflict (user_id) do update set role = excluded.role;
  return 'ok';
end $$;

create or replace function public.list_team()
returns table(user_id uuid, email text, role text) language sql stable security definer set search_path = public, auth as $$
  select t.user_id, u.email::text, t.role from public.team t join auth.users u on u.id = t.user_id
  where public.is_admin() order by t.role, u.email
$$;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text check (char_length(name) <= 60),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (true);
drop policy if exists profiles_write on public.profiles;
create policy profiles_write on public.profiles for insert with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- ---------- record tables (id + jsonb body) ----------
-- The app stores each record as JSON. Columns that security rules depend on are
-- generated from the JSON or set by the server, so a browser cannot forge them.

create table if not exists public.settings  (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.venues    (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.venuedeals(id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.business  (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.staff     (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.shifts    (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.inventory (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.contracts (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.ledger    (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());

create table if not exists public.events (
  id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now(),
  status text generated always as (data->>'status') stored
);

create table if not exists public.posts (
  id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now(),
  author_id uuid default auth.uid() references auth.users on delete set null,
  brand boolean generated always as (coalesce((data->>'brand')::boolean, false)) stored,
  created_at timestamptz not null default now()
);
create table if not exists public.comments (
  id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now(),
  author_id uuid default auth.uid() references auth.users on delete cascade,
  post_id text generated always as (data->>'postId') stored,
  created_at timestamptz not null default now()
);
create table if not exists public.likes (
  id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users on delete cascade,
  post_id text generated always as (data->>'postId') stored
);
create table if not exists public.orders (
  id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now(),
  buyer_id uuid references auth.users on delete set null,
  event_id text generated always as (data->>'eventId') stored,
  status text generated always as (data->>'status') stored,
  stripe_session text,
  payment_intent text,
  created_at timestamptz not null default now()
);
create index if not exists orders_event_idx on public.orders(event_id);
create index if not exists orders_buyer_idx on public.orders(buyer_id);
create index if not exists orders_session_idx on public.orders(stripe_session);
create index if not exists comments_post_idx on public.comments(post_id);
create index if not exists likes_post_idx on public.likes(post_id);

do $$ declare t text; begin
  foreach t in array array['settings','venues','venuedeals','business','staff','shifts','inventory','contracts','ledger','events','posts','comments','likes','orders'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- keep updated_at fresh
create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['settings','venues','venuedeals','business','staff','shifts','inventory','contracts','ledger','events','posts','comments','likes','orders','profiles'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch()', t);
  end loop;
end $$;

-- ---------- who can read and write what ----------
-- Public: shows that are announced, venues (name and address only), fee settings, posts, comments, likes.
-- Signed-in fans: their own posts, comments, likes, profile, and their own tickets.
-- Door team: orders (check-in), shifts (read), inventory.
-- Admins: everything, including deals, contracts, money and crew.

do $$ declare t text; begin
  foreach t in array array['settings','venues','venuedeals','business','staff','shifts','inventory','contracts','ledger','events','posts','comments','likes','orders'] loop
    execute format('drop policy if exists p_read on public.%I', t);
    execute format('drop policy if exists p_insert on public.%I', t);
    execute format('drop policy if exists p_update on public.%I', t);
    execute format('drop policy if exists p_delete on public.%I', t);
  end loop;
end $$;

-- admin-only tables
do $$ declare t text; begin
  foreach t in array array['venuedeals','business','staff','contracts','ledger'] loop
    execute format('create policy p_read on public.%I for select using (public.is_admin())', t);
    execute format('create policy p_insert on public.%I for insert with check (public.is_admin())', t);
    execute format('create policy p_update on public.%I for update using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create policy p_delete on public.%I for delete using (public.is_admin())', t);
  end loop;
end $$;

-- public read, admin write
do $$ declare t text; begin
  foreach t in array array['settings','venues'] loop
    execute format('create policy p_read on public.%I for select using (true)', t);
    execute format('create policy p_insert on public.%I for insert with check (public.is_admin())', t);
    execute format('create policy p_update on public.%I for update using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create policy p_delete on public.%I for delete using (public.is_admin())', t);
  end loop;
end $$;

-- events: drafts and holds stay hidden from the public
create policy p_read on public.events for select using (status in ('announced','on-sale','sold-out','past') or public.is_team());
create policy p_insert on public.events for insert with check (public.is_admin());
create policy p_update on public.events for update using (public.is_admin()) with check (public.is_admin());
create policy p_delete on public.events for delete using (public.is_admin());

-- shifts: team reads, admins write
create policy p_read on public.shifts for select using (public.is_team());
create policy p_insert on public.shifts for insert with check (public.is_admin());
create policy p_update on public.shifts for update using (public.is_admin()) with check (public.is_admin());
create policy p_delete on public.shifts for delete using (public.is_admin());

-- inventory: whole team
create policy p_read on public.inventory for select using (public.is_team());
create policy p_insert on public.inventory for insert with check (public.is_team());
create policy p_update on public.inventory for update using (public.is_team()) with check (public.is_team());
create policy p_delete on public.inventory for delete using (public.is_admin());

-- posts: anyone reads; signed-in people write their own; only admins post as Manifest Texas
create policy p_read on public.posts for select using (true);
create policy p_insert on public.posts for insert with check (auth.uid() is not null and author_id = auth.uid() and (not brand or public.is_admin()));
create policy p_update on public.posts for update using (author_id = auth.uid() or public.is_admin()) with check ((author_id = auth.uid() and not brand) or public.is_admin());
create policy p_delete on public.posts for delete using (author_id = auth.uid() or public.is_admin());

create policy p_read on public.comments for select using (true);
create policy p_insert on public.comments for insert with check (auth.uid() is not null and author_id = auth.uid());
create policy p_update on public.comments for update using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy p_delete on public.comments for delete using (author_id = auth.uid() or public.is_admin());

create policy p_read on public.likes for select using (true);
create policy p_insert on public.likes for insert with check (auth.uid() is not null and user_id = auth.uid());
create policy p_update on public.likes for update using (false);
create policy p_delete on public.likes for delete using (user_id = auth.uid());

-- orders: buyers see their own; the server creates paid tickets and RSVPs; the team works the door; admins comp and cancel
create policy p_read on public.orders for select using (buyer_id = auth.uid() or public.is_team());
create policy p_insert on public.orders for insert with check (public.is_admin());
create policy p_update on public.orders for update using (public.is_team()) with check (public.is_team());
create policy p_delete on public.orders for delete using (public.is_admin());

-- ---------- live updates ----------
do $$ declare t text; begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['settings','venues','venuedeals','business','staff','shifts','inventory','contracts','ledger','events','posts','comments','likes','orders'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- flyer uploads ----------
insert into storage.buckets (id, name, public) values ('flyers', 'flyers', true) on conflict (id) do nothing;
drop policy if exists flyers_admin_insert on storage.objects;
create policy flyers_admin_insert on storage.objects for insert with check (bucket_id = 'flyers' and public.is_admin());
drop policy if exists flyers_admin_update on storage.objects;
create policy flyers_admin_update on storage.objects for update using (bucket_id = 'flyers' and public.is_admin());
drop policy if exists flyers_admin_delete on storage.objects;
create policy flyers_admin_delete on storage.objects for delete using (bucket_id = 'flyers' and public.is_admin());

-- ============================================================
-- THE CROWD: members-only drops, reports, levels and fan photos
-- Safe to run again; it only adds what is missing.
-- ============================================================
create table if not exists public.drops (id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now());
create table if not exists public.reports (
  id text primary key, data jsonb not null default '{}', updated_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users on delete cascade
);
alter table public.drops enable row level security;
alter table public.reports enable row level security;
drop trigger if exists touch on public.drops;
create trigger touch before update on public.drops for each row execute function public.touch();
drop trigger if exists touch on public.reports;
create trigger touch before update on public.reports for each row execute function public.touch();

-- Drops (presale codes, free RSVP spots): any signed-in member can read them; only admins post them.
drop policy if exists p_read on public.drops;
drop policy if exists p_insert on public.drops;
drop policy if exists p_update on public.drops;
drop policy if exists p_delete on public.drops;
create policy p_read on public.drops for select using (auth.uid() is not null);
create policy p_insert on public.drops for insert with check (public.is_admin());
create policy p_update on public.drops for update using (public.is_admin()) with check (public.is_admin());
create policy p_delete on public.drops for delete using (public.is_admin());

-- Reports: members flag posts; only admins (and the person who reported) can see them.
drop policy if exists p_read on public.reports;
drop policy if exists p_insert on public.reports;
drop policy if exists p_update on public.reports;
drop policy if exists p_delete on public.reports;
create policy p_read on public.reports for select using (user_id = auth.uid() or public.is_admin());
create policy p_insert on public.reports for insert with check (auth.uid() is not null and user_id = auth.uid());
create policy p_update on public.reports for update using (false);
create policy p_delete on public.reports for delete using (user_id = auth.uid() or public.is_admin());

do $$ declare t text; begin
  foreach t in array array['drops','reports'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Levels: how many different shows each member was scanned in at. Only the count leaves the database.
create or replace function public.crowd_levels()
returns table(user_id uuid, shows bigint) language sql stable security definer set search_path = public as $$
  select buyer_id, count(distinct event_id) from public.orders
  where buyer_id is not null and status in ('paid','rsvp','comp')
    and coalesce(nullif(data->>'checked', '')::numeric, 0) > 0
  group by buyer_id
$$;
revoke all on function public.crowd_levels() from public;
grant execute on function public.crowd_levels() to anon, authenticated;

-- Fan photos for recap walls: members upload into their own folder, up to 6 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crowd', 'crowd', true, 6291456, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists crowd_member_insert on storage.objects;
create policy crowd_member_insert on storage.objects for insert
  with check (bucket_id = 'crowd' and auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists crowd_member_delete on storage.objects;
create policy crowd_member_delete on storage.objects for delete
  using (bucket_id = 'crowd' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- make yourself the first admin ----------
-- After you sign in on the site once with your email, run:
--   insert into public.team(user_id, role)
--   select id, 'admin' from auth.users where email = 'anthonyjones@manifesttexas.com'
--   on conflict (user_id) do update set role = 'admin';
