-- Mise à jour d'une base installée avec l'ancien schema.sql (avant le code club).
-- À coller UNE fois dans Supabase > SQL Editor > Run. Ne rien perdre : équipes, matchs, profils,
-- enfants et inscriptions sont conservés ; les parents déjà inscrits restent membres sans saisir le code.
-- Pour une nouvelle installation, utilisez schema.sql à la place.
begin;

create table club_settings (
  id boolean primary key default true check (id),
  join_code text not null check (length(join_code) >= 8)
);
insert into club_settings (join_code) values (upper(left(replace(gen_random_uuid()::text, '-', ''), 8)));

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

alter table club_settings enable row level security;
create policy "admin lire code" on club_settings for select to authenticated using (is_admin());
create policy "admin changer code" on club_settings for update to authenticated using (is_admin()) with check (is_admin());

-- Le profil ne se crée plus directement : uniquement via join_club (avec le code)
drop policy "créer mon profil" on profiles;
revoke insert on profiles from authenticated;

-- Lecture réservée aux membres (sauf la liste des équipes)
drop policy "lire profils" on profiles;
create policy "lire profils" on profiles for select to authenticated using (is_member());
drop policy "lire enfants" on children;
create policy "lire enfants" on children for select to authenticated using (is_member());
drop policy "lire matchs" on matches;
create policy "lire matchs" on matches for select to authenticated using (is_member());
drop policy "lire inscriptions" on signups;
create policy "lire inscriptions" on signups for select to authenticated using (is_member());

commit;

-- Le code club à communiquer aux parents :
select join_code from club_settings;
