# Bénévoles du club – table de marque & buvette

Appli web statique (HTML + JS) + base **Supabase** (Postgres, comptes, temps réel). Tout en offre gratuite, sans carte bancaire.

📖 **[Guide de gestion complet](docs/GUIDE.md)** : test en local, mise en ligne, administration du club (équipes, matchs, import FFBB, relances), mise à jour d'une base existante.

## Tester en local (Docker + Node.js)
```bash
make install   # npm install
make start     # npm run local:start — Supabase local + schema.sql + données de test
make app       # npm run local:app   — http://localhost:3000 ; comptes admin@test.local / sophie@test.local, mot de passe test1234, code club TESTCLUB
make test      # npm run local:test  — vérification automatique des droits, du code club et du temps réel
make           # liste de toutes les actions (reset, stop, build, docker-run…)
```
Détails et dépannage : [guide, section 1](docs/GUIDE.md#1-tester-lappli-sur-votre-ordinateur).

## Mise en place (~15 min)
1. **Supabase** (supabase.com) → New project (région Zurich/Frankfurt).
2. *SQL Editor* → coller `schema.sql` → Run.
3. *Authentication → Providers → Email* : laisser activé. Pour que les parents n'aient pas à confirmer un e-mail
   (l'envoi gratuit Supabase est limité à ~2 e-mails/heure), décocher **Confirm email**.
4. *Project Settings → API* : copier **Project URL** et la clé **anon public**.
   En local : `cp .env.example .env`, remplir, puis `node build.mjs` et servir `dist/` (ex. `npx serve dist`).
5. **Hébergement** gratuit (Cloudflare Pages ou Netlify) branché sur ce dépôt : build command `node build.mjs`, output `dist`,
   variables d'environnement `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `CLUB_NAME`. Chaque club forke le dépôt avec son propre projet Supabase.
6. Lire le **code club** généré (SQL Editor : `select join_code from club_settings;`). Ouvrir l'URL, créer votre compte puis votre profil avec ce code, et vous nommer admin (SQL Editor) :
   ```sql
   update profiles set is_admin = true
   where id = (select id from auth.users where email = 'vous@exemple.ch');
   ```
   (Il faut d'abord avoir enregistré votre profil dans l'appli : au premier démarrage il n'y a pas encore d'équipe, le prénom suffit.) Répéter pour chaque admin.
7. Onglet **Admin** : équipes, matchs (manuel ou import FFBB collé), puis partagez l'URL et le code club dans les groupes WhatsApp.

## Sécurité
**Code club** : n'importe qui peut créer un compte, mais sans le code il ne voit que la liste des équipes (ni noms, ni matchs, ni inscriptions).
L'onglet Admin permet de changer le code ; cela n'exclut pas les comptes déjà inscrits. Pour retirer quelqu'un : Supabase → *Authentication → Users* → supprimer.

Row Level Security : les parents ne peuvent que créer/annuler **leurs** inscriptions et gérer **leurs** enfants ; seuls les admins modifient équipes/matchs.
Un trigger SQL empêche de dépasser le nombre de places, même si deux parents cliquent en même temps.
La clé `anon` est publique par conception (elle finit dans le navigateur) ; la protection vient des règles RLS. Ne jamais mettre la clé `service_role` dans `.env` ni chez l'hébergeur.

## Limites du gratuit
Supabase Free : 500 Mo de base, projet mis en pause après une semaine sans activité (réveil en un clic) – largement suffisant pour un club.
Le workflow `.github/workflows/supabase-keepalive.yml` évite la pause : ajoutez les secrets `SUPABASE_URL` et `SUPABASE_ANON_KEY` au dépôt ([guide, section 4](docs/GUIDE.md#4-éviter-la-mise-en-pause-de-supabase)).

## Base installée avant le code club ?
Coller `sql/migration-code-club.sql` dans le SQL Editor ([guide, section 5](docs/GUIDE.md#5-mettre-à-jour-une-base-déjà-installée-code-club)).
