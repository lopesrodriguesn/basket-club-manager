-- Données de test pour la base LOCALE uniquement (jamais sur le projet en ligne).
-- Chargé automatiquement par `supabase start` (premier démarrage) et `npm run local:reset`.
-- Tous les comptes ont le mot de passe : test1234
--   admin@test.local    admin du club (profil + 1 enfant)
--   sophie@test.local   parent (1 enfant)
--   marc@test.local     parent (2 enfants dans 2 équipes)
--   nouveau@test.local  compte créé mais sans profil : ne voit que la liste des équipes
-- Code club : TESTCLUB

-- Comptes (équivalent d'une inscription via l'appli, e-mail déjà confirmé)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('test1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'admin@test.local'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'sophie@test.local'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'marc@test.local'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'nouveau@test.local')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now(), now()
from auth.users where email like '%@test.local';

-- Code club fixe, plus simple pour tester
update club_settings set join_code = 'TESTCLUB';

insert into profiles (id, parent_name, is_admin) values
  ('a0000000-0000-0000-0000-000000000001', 'Admin Test', true),
  ('a0000000-0000-0000-0000-000000000002', 'Sophie', false),
  ('a0000000-0000-0000-0000-000000000003', 'Marc', false);

insert into teams (id, name) values
  ('b0000000-0000-0000-0000-000000000001', 'U9 Mixte'),
  ('b0000000-0000-0000-0000-000000000002', 'U11 Féminines'),
  ('b0000000-0000-0000-0000-000000000003', 'U13 Masculins'),
  ('b0000000-0000-0000-0000-000000000004', 'Seniors H1');

insert into children (id, parent_id, name, team_id) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Noah', 'b0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'Léa',  'b0000000-0000-0000-0000-000000000002'),
  ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'Tom',  'b0000000-0000-0000-0000-000000000003'),
  ('c0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000003', 'Zoé',  'b0000000-0000-0000-0000-000000000002');

-- Matchs à domicile, datés à partir du prochain samedi pour rester « à venir » quel que soit le jour du chargement
with sam(d) as (select current_date + (13 - extract(isodow from current_date)::int) % 7)
insert into matches (id, team_id, opponent, match_date, match_time, needs_table, needs_bar)
select v.id::uuid, v.team::uuid, v.opp, sam.d + v.dj, v.h::time, v.t, v.b from sam, (values
  ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'BC Lancy',       0,  '10:00', 2, 2),
  ('d0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'Meyrin Basket',  0,  '14:00', 2, 1),
  ('d0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'Union Genève',   7,  '09:30', 1, 1),
  ('d0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000004', 'Nyon Basket',    7,  '20:30', 3, 2),
  ('d0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000002', 'Versoix Basket', 14, '11:00', 2, 2),
  -- match passé : ne doit pas apparaître dans l'appli
  ('d0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000003', 'Carouge',        -14, '14:00', 2, 2)
) as v(id, team, opp, dj, h, t, b);

insert into signups (match_id, role, parent_id, child_id) values
  ('d0000000-0000-0000-0000-000000000001', 'table', 'a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002'),
  ('d0000000-0000-0000-0000-000000000001', 'bar',   'a0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000004'),
  -- buvette du match U13 complète (1/1)
  ('d0000000-0000-0000-0000-000000000002', 'bar',   'a0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000003'),
  ('d0000000-0000-0000-0000-000000000003', 'table', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001');
