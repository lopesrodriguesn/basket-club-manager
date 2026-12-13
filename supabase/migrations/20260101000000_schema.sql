-- Copie générée de ../../schema.sql par scripts/sync-schema.mjs : ne pas modifier ici.

-- À coller dans Supabase > SQL Editor > Run (une seule fois)

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  parent_name text not null,
  is_admin boolean not null default false
);
create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  team_id uuid not null references teams(id) on delete restrict
);
create table matches (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete restrict,
  opponent text not null,
  match_date date not null,
  match_time time not null default '14:00',
  needs_table int not null default 2 check (needs_table between 0 and 8),
  needs_bar int not null default 2 check (needs_bar between 0 and 8),
  unique (team_id, match_date, match_time, opponent)
);
create table signups (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches(id) on delete cascade,
  role text not null check (role in ('table','bar')),
  parent_id uuid not null references profiles(id) on delete cascade,
  child_id uuid not null references children(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (match_id, role, parent_id)
);

-- Code club : sans lui, un compte ne voit que la liste des équipes
create table club_settings (
  id boolean primary key default true check (id),
  join_code text not null check (length(join_code) >= 8)
);
insert into club_settings (join_code) values (upper(left(replace(gen_random_uuid()::text, '-', ''), 8)));

-- Membre du club = a un profil, qu'on ne peut créer qu'avec le code
create function is_member() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from profiles where id = auth.uid()) $$;

create function join_club(p_code text, p_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from club_settings where upper(join_code) = upper(trim(p_code))) then
    raise exception 'code invalide';
  end if;
  insert into profiles (id, parent_name) values (auth.uid(), trim(p_name)) on conflict (id) do nothing;
end $$;
revoke execute on function join_club(text, text) from public, anon;
grant execute on function join_club(text, text) to authenticated;

-- Admin ?
create function is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select is_admin from profiles where id = auth.uid()), false) $$;

-- Capacité : impossible de dépasser le nombre de places, même si deux parents cliquent en même temps
create function check_capacity() returns trigger language plpgsql security definer set search_path = public as $$
declare cap int; n int;
begin
  select case when new.role='table' then needs_table else needs_bar end into cap
    from matches where id = new.match_id for update;
  select count(*) into n from signups where match_id = new.match_id and role = new.role;
  if n >= cap then raise exception 'complet'; end if;
  return new;
end $$;
create trigger signups_capacity before insert on signups for each row execute function check_capacity();

-- Droits
alter table profiles enable row level security;
alter table teams enable row level security;
alter table children enable row level security;
alter table matches enable row level security;
alter table signups enable row level security;
alter table club_settings enable row level security;

create policy "admin lire code" on club_settings for select to authenticated using (is_admin());
create policy "admin changer code" on club_settings for update to authenticated using (is_admin()) with check (is_admin());

revoke all on profiles from authenticated;
grant select on profiles to authenticated;
grant update (parent_name) on profiles to authenticated;

create policy "lire profils" on profiles for select to authenticated using (is_member());
create policy "modifier mon profil" on profiles for update to authenticated using (id = auth.uid());

create policy "lire équipes" on teams for select to authenticated using (true);
create policy "admin équipes" on teams for all to authenticated using (is_admin()) with check (is_admin());

create policy "lire enfants" on children for select to authenticated using (is_member());
create policy "mes enfants" on children for all to authenticated
  using (parent_id = auth.uid()) with check (parent_id = auth.uid());

create policy "lire matchs" on matches for select to authenticated using (is_member());
create policy "admin matchs" on matches for all to authenticated using (is_admin()) with check (is_admin());

create policy "lire inscriptions" on signups for select to authenticated using (is_member());
create policy "m'inscrire" on signups for insert to authenticated
  with check (parent_id = auth.uid() and exists (select 1 from children c where c.id = child_id and c.parent_id = auth.uid()));
create policy "annuler la mienne" on signups for delete to authenticated using (parent_id = auth.uid() or is_admin());

-- Temps réel
alter publication supabase_realtime add table teams, matches, signups;
