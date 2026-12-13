# Guide de gestion – Bénévoles du club

Ce guide explique, pas à pas :

1. [Tester l'appli sur votre ordinateur](#1-tester-lappli-sur-votre-ordinateur) (sans rien mettre en ligne)
2. [Mettre l'appli en ligne gratuitement](#2-mettre-lappli-en-ligne-gratuitement)
3. [Administrer le club au quotidien](#3-administrer-le-club-au-quotidien)
4. [Éviter la mise en pause de Supabase](#4-éviter-la-mise-en-pause-de-supabase)
5. [Mettre à jour une base déjà installée (code club)](#5-mettre-à-jour-une-base-déjà-installée-code-club)
6. [Sauvegarde, limites et dépannage](#6-sauvegarde-limites-et-dépannage)

Tout est gratuit : Supabase (offre Free), Cloudflare Pages ou Netlify (offre gratuite), GitHub.

**Comment ça marche, en une phrase** : l'appli est une simple page web (`index.html` + `app.js`) qui parle
directement à une base **Supabase** (base de données Postgres, comptes, mises à jour en temps réel).
Les règles de sécurité sont dans la base (`schema.sql`), pas dans la page.

---

## 1. Tester l'appli sur votre ordinateur

On fait tourner une copie complète de Supabase sur votre poste, avec des données de test.
Rien n'est envoyé sur Internet, vous pouvez tout casser sans risque.

### Ce qu'il faut installer (une fois)

| Outil | Pourquoi | Où |
|---|---|---|
| **Docker Desktop** | fait tourner Supabase en local | docker.com → Docker Desktop (Windows : accepter WSL 2) |
| **Node.js 20 ou plus** (version LTS) | lance les commandes du projet | nodejs.org |
| **Git** | récupère le code | git-scm.com (ou GitHub Desktop) |
| **make** (facultatif) | raccourcis `make start`, `make test`… | déjà présent sur Mac (outils Xcode) et Linux ; Windows : utilisez Git Bash ou WSL, ou les commandes `npm run …` |

Prévoir environ 4 Go de disque pour Docker et 2 Go de mémoire libre.

### Lancer (première fois)

Ouvrez un terminal (Windows : *PowerShell* ou *Git Bash*), puis :

```bash
git clone https://github.com/lopesrodriguesn/basket-club-manager.git
cd basket-club-manager
make install    # ou : npm install         (une fois)
make start      # ou : npm run local:start  démarre Supabase local + schema.sql + données de test
make app        # ou : npm run local:app    construit et sert l'appli
```

La première fois, `make start` télécharge l'outil Supabase et les images Docker (quelques minutes).
Ouvrez ensuite **http://localhost:3000**.

### Comptes de test

Mot de passe pour tous : `test1234` – Code club : `TESTCLUB`

| E-mail | Rôle | Ce que vous pouvez tester |
|---|---|---|
| `admin@test.local` | admin | onglet Admin, équipes, matchs, import FFBB, relance WhatsApp, code club |
| `sophie@test.local` | parent, 1 enfant (U11 F) | inscription, annulation, « Mes inscriptions » |
| `marc@test.local` | parent, 2 enfants | choix de l'enfant, filtre « Mes enfants » |
| `nouveau@test.local` | compte sans profil | écran « Créer mon profil » avec le code club |

Vous pouvez aussi créer de nouveaux comptes (n'importe quelle adresse, aucun e-mail n'est vraiment envoyé).
Les matchs de test sont placés les trois prochains samedis, ils restent donc toujours « à venir ».

Pour voir le temps réel : ouvrez l'appli dans deux fenêtres (une en navigation privée), connectez deux
comptes différents, inscrivez-vous dans l'une, l'autre se met à jour toute seule.

### Outils utiles en local

- **Supabase Studio** (voir et modifier les tables comme dans le tableau de bord en ligne) : http://127.0.0.1:54323
- **Boîte mail de test** (e-mails que Supabase aurait envoyés) : http://127.0.0.1:54324

### Commandes

`make` seul affiche la liste. Chaque commande a son équivalent `npm run …` si vous n'avez pas `make`.

| make | npm | Effet |
|---|---|---|
| `make install` | `npm install` | installe les dépendances (une fois) |
| `make start` | `npm run local:start` | démarre Supabase local (les données sont conservées d'une fois à l'autre) et écrit `.env.local` |
| `make app` | `npm run local:app` | reconstruit l'appli avec la config locale et la sert sur http://localhost:3000 (Ctrl+C pour arrêter) |
| `make test` | `npm run local:test` | vérifie automatiquement la base : code club, droits, places, temps réel (« Tout est bon ✓ » attendu) |
| `make reset` | `npm run local:reset` | **efface la base locale** et recharge `schema.sql` + les données de test |
| `make stop` | `npm run local:stop` | arrête Supabase local (libère la mémoire) |
| `make restart` | | arrête puis redémarre Supabase local |
| `make status` | `npm run supabase -- status` | adresses et clés de la pile locale |
| `make studio` | | rappelle les adresses de Studio et de la boîte mail de test |
| `make logs` | | journaux de la base locale (Ctrl+C pour quitter) |
| `make build` | `npm run build` | construit `dist/` pour la mise en ligne, à partir de `.env` |
| `make docker-run` | | sert l'appli dans un conteneur Docker (voir ci-dessous) |
| `make clean` | | supprime `dist/` et `.env.local` (pas la base) |

### Servir l'appli avec Docker (facultatif)

Le `Dockerfile` emballe la page web dans une petite image. Il ne contient pas Supabase, qui tourne à part (`make start`).
La configuration est lue au démarrage du conteneur : la même image sert pour la base locale ou la base en ligne.

```bash
make docker-run        # construit l'image et sert l'appli sur http://localhost:3000 avec .env.local
make docker-run-prod   # idem avec .env (base en ligne), pour tester la config de production
```

Sans make : `docker build -t benevoles-club .` puis `docker run --rm -p 3000:3000 --env-file .env.local benevoles-club`.
Ctrl+C arrête le conteneur. Pour la mise en ligne, l'hébergement gratuit de la section 2 reste le plus simple :
l'image sert surtout à tester, ou à héberger l'appli sur un serveur du club si vous en avez un.

Après une modification de `schema.sql`, lancez `make reset` pour l'appliquer.
`schema.sql` est le seul fichier à modifier : la copie dans `supabase/migrations/` est régénérée par les commandes ci-dessus.

Après une modification de `app.js` ou `index.html`, relancez `make app` (ou `make docker-run`) puis rechargez la page.

### Si ça ne démarre pas

- *« Cannot connect to the Docker daemon »* : Docker Desktop n'est pas lancé. Ouvrez-le, attendez qu'il soit prêt, relancez.
- *« port is already allocated »* : un autre Supabase local tourne déjà. `npx -y supabase@3 stop --all`, puis relancez.
- *Le port 3000 est pris* : `make app PORT=3001` (ou `make docker-run PORT=3001`) puis http://localhost:3001.
- *L'appli affiche « Renseignez config.js »* : relancez `make app` (il régénère la configuration).
- *`make` : commande introuvable* (Windows) : utilisez les commandes `npm run …` du tableau.

---

## 2. Mettre l'appli en ligne gratuitement

Comptez 20 minutes. Il vous faut un compte GitHub (gratuit).

### 2.1 Créer la base Supabase

1. Sur **supabase.com**, créez un compte puis *New project*. Région : *Central EU (Zurich)* ou *Frankfurt*.
   Notez le mot de passe de la base dans un endroit sûr.
2. Menu **SQL Editor** → *New query* → collez **tout** le contenu de `schema.sql` → **Run**.
   (Une seule fois. Si la base existait déjà avec l'ancienne version, voir la [section 5](#5-mettre-à-jour-une-base-déjà-installée-code-club).)
3. Menu **Authentication → Sign In / Providers → Email** : laisser activé et **décocher « Confirm email »**.
   Sinon chaque parent doit cliquer un lien reçu par e-mail, et l'envoi gratuit de Supabase est limité à quelques e-mails par heure.
4. Menu **Project Settings → API Keys** : copiez l'**URL du projet** (`https://xxxx.supabase.co`)
   et la clé **publique** (*publishable*, ou *anon public* sur les anciens projets).
   La clé publique peut être visible de tous, c'est prévu. **Ne copiez jamais la clé *secret* / *service_role***.

### 2.2 Héberger la page (Cloudflare Pages ou Netlify)

1. Sur GitHub, **forkez** ce dépôt (bouton *Fork*) : chaque club a sa copie et sa propre base.
2. Sur **Cloudflare Pages** (ou Netlify) : *Créer un projet* → connecter GitHub → choisir votre dépôt.
3. Réglages de construction :
   - Commande de build : `node build.mjs`
   - Dossier de sortie : `dist`
   - Variables d'environnement : `SUPABASE_URL`, `SUPABASE_ANON_KEY` (la clé publique), `CLUB_NAME` (ex. `BC Exemple`)
4. Déployez. Vous obtenez une adresse du type `https://benevoles-mon-club.pages.dev`.
5. Retour dans Supabase → **Authentication → URL Configuration** → *Site URL* : collez cette adresse.

Chaque modification poussée sur GitHub redéploie la page automatiquement.

### 2.3 Devenir admin

1. Ouvrez l'adresse de l'appli, créez votre compte.
2. Récupérez le code club : Supabase → **SQL Editor** → `select join_code from club_settings;` → Run.
3. Dans l'appli : *Créer mon profil*, votre prénom, le code club (sans enfant si vous n'en avez pas au club), *Enregistrer*.
4. Dans Supabase → **SQL Editor** (remplacez l'adresse) :

   ```sql
   update profiles set is_admin = true
   where id = (select id from auth.users where email = 'vous@exemple.ch');
   ```

5. Rechargez l'appli : l'onglet **Admin** apparaît. Répétez les étapes 4–5 pour chaque autre admin
   (la personne doit d'abord avoir créé son profil).

Pour retirer les droits : même requête avec `is_admin = false`.

---

## 3. Administrer le club au quotidien

Tout se fait dans l'onglet **Admin** de l'appli.

### Début de saison

1. **Équipes** (section 1) : ajoutez chaque équipe (ex. `U11 Féminines`). Ce sont les noms que les parents choisissent pour leurs enfants.
   Une équipe ne peut être supprimée que si plus aucun enfant ni match ne l'utilise.
2. **Matchs** : soit un par un (section 2), soit en important le calendrier FFBB (section 3, ci-dessous).
3. Envoyez dans chaque groupe WhatsApp l'adresse de l'appli **et le code club** (le message de relance les contient).

### Importer le calendrier FFBB

1. Sur FBI ou ffbb.com, ouvrez le calendrier d'une équipe (ou exportez-le en Excel/CSV).
2. Sélectionnez les lignes des matchs et copiez-les.
3. Onglet Admin → **3. Importer le calendrier FFBB** :
   - *Nom du club* : tel qu'il est écrit sur la FFBB (une partie suffit, ex. `EXEMPLE BASKET`). Il est retenu par le navigateur.
   - Collez les lignes → **Analyser**.
4. Vérifiez l'aperçu : seuls les matchs **à domicile** sont gardés (votre club écrit en premier, l'adversaire juste après).
   Décochez ce qui ne doit pas être importé → **Importer la sélection**.

Bon à savoir :
- Formats reconnus : date `jj/mm/aaaa` (ou `jj.mm.aa`), heure `14h30` ou `14:30`. Sans heure lisible, le match est créé à 00:00 : corrigez-le ou supprimez-le.
- Une équipe inconnue est créée automatiquement avec le nom lu dans le calendrier. Si ce nom diffère de vos équipes existantes, renommez-la dans Supabase (*Table Editor → teams*) ou supprimez-la avant que des parents la choisissent.
- Réimporter le même calendrier ne crée pas de doublons (même équipe, date, heure et adversaire).
- Un match déplacé par la FFBB est vu comme un nouveau match : supprimez l'ancien (section 4).

### Besoins par match

Section **4. Matchs et besoins** : pour chaque match à venir, nombre de places **table de marque** et **buvette** (0 à 8, 2 par défaut).
Mettez 0 quand un rôle n'est pas nécessaire : il disparaît de la carte du match.
Supprimer un match supprime aussi ses inscriptions.

Les parents voient les places libres en temps réel. Deux parents ne peuvent pas prendre la même dernière place :
la base refuse le second (« Cette place vient d'être prise »).

Un admin peut annuler n'importe quelle inscription (✕ sur le nom dans la carte du match).

### Relances WhatsApp

Section **5. Message de relance WhatsApp** : choisissez une équipe (ou *Toutes*) → **Générer et copier** → collez dans le groupe.
Le message liste les matchs à venir qui manquent de bénévoles, l'adresse de l'appli et le code club.
Rythme conseillé : une relance en début de semaine pour le week-end, une autre le jeudi si des places restent libres.

### Code club et accès

- Section **6. Code club** : affiche le code. *Changer le code* en génère un nouveau.
  Les parents déjà inscrits gardent leur accès ; seuls les nouveaux devront utiliser le nouveau code.
  Changez-le si le code a circulé hors du club, puis envoyez le nouveau dans les groupes.
- Sans le code, un compte ne voit que la liste des équipes (ni noms, ni matchs, ni inscriptions).
- **Retirer une personne** : Supabase → *Authentication → Users* → … → *Delete user*. Son profil, ses enfants et ses inscriptions sont supprimés.
- **Un parent a oublié son mot de passe** : l'appli n'a pas (encore) d'écran « mot de passe oublié ».
  Donnez-lui un mot de passe provisoire (SQL Editor, remplacez l'adresse et le mot de passe), qu'il pourra garder :

  ```sql
  update auth.users set encrypted_password = extensions.crypt('Provisoire2025', extensions.gen_salt('bf'))
  where email = 'parent@exemple.ch';
  ```

### Fin de saison

Les matchs passés n'apparaissent plus dans l'appli, rien à faire. Pour repartir propre :

- Supprimer les équipes qui n'existent plus (Admin → section 1, après avoir supprimé leurs matchs).
- Les parents mettent à jour l'équipe de leurs enfants via **Mon profil**.
- Pour effacer les anciens matchs de la base (facultatif) : SQL Editor → `delete from matches where match_date < current_date;`

---

## 4. Éviter la mise en pause de Supabase

Supabase gratuit met le projet **en pause après une semaine de faible activité** (par exemple pendant les vacances).
Les données ne sont pas perdues : Dashboard → le projet → **Resume project** (possible jusqu'à un an après).
Mais pendant la pause, l'appli ne fonctionne plus.

Le dépôt contient un workflow GitHub (`.github/workflows/supabase-keepalive.yml`) qui fait chaque matin une petite lecture
sur la base pour la garder active. Il ne lit aucune donnée personnelle. Pour l'activer, dans **votre** dépôt GitHub :

1. **Settings → Secrets and variables → Actions → New repository secret** :
   - `SUPABASE_URL` : l'URL du projet (`https://xxxx.supabase.co`)
   - `SUPABASE_ANON_KEY` : la clé publique (la même que chez l'hébergeur)
2. Onglet **Actions** : si GitHub le demande sur un fork, cliquez *I understand my workflows, go ahead and enable them*.
3. Ouvrez **Garder Supabase éveillé** → **Run workflow** pour tester : la coche doit être verte (« Réponse HTTP 200 »).

À savoir :
- Sans les secrets, le workflow ne fait rien (avertissement jaune, pas d'erreur).
- Une croix rouge signifie que Supabase n'a pas répondu : le projet est peut-être déjà en pause, réactivez-le dans le Dashboard.
- GitHub désactive les tâches planifiées d'un dépôt **public** sans aucun commit pendant 60 jours, et prévient par e-mail.
  Dans ce cas : onglet Actions → le workflow → **Enable workflow**.
- Coût : environ 30 minutes d'Actions par mois, largement dans le gratuit (illimité pour un dépôt public).

---

## 5. Mettre à jour une base déjà installée (code club)

À faire **seulement** si votre base a été créée avec l'ancien `schema.sql`, avant l'arrivée du code club.
Pour vérifier : SQL Editor → `select * from club_settings;`. Si la réponse est *relation "club_settings" does not exist*, la mise à jour est nécessaire.

1. Déployez d'abord la nouvelle version de l'appli (ou faites les deux dans la foulée) : l'ancienne page ne sait pas demander le code.
2. Supabase → **SQL Editor** → collez tout le contenu de `sql/migration-code-club.sql` → **Run**.
3. Le résultat affiche le **code club**. Envoyez-le dans les groupes WhatsApp avec le prochain message de relance.

Ce que ça change : rien n'est perdu (équipes, matchs, parents, enfants, inscriptions).
Les parents qui avaient déjà un profil restent membres sans saisir de code. Les comptes créés sans profil devront saisir le code.
Le script est tout-ou-rien : s'il échoue (par exemple lancé deux fois), il n'a rien modifié.

Ce script a été vérifié sur une base locale : ancien schéma + données + script donne exactement la même structure
que le nouveau `schema.sql`, et `make test` passe ensuite.

---

## 6. Sauvegarde, limites et dépannage

### Sauvegarde

L'offre gratuite ne propose pas de restauration de sauvegarde en un clic. Avant chaque saison (ou chaque grosse manipulation) :
Supabase → **Table Editor** → pour chaque table (`teams`, `matches`, `profiles`, `children`, `signups`) → *Export → CSV*.
Pour une copie complète de la base : `npx -y supabase@3 db dump --db-url "<chaîne de connexion>" -f sauvegarde.sql` (Docker doit être lancé)
(chaîne de connexion : bouton *Connect* en haut du Dashboard).

### Limites du gratuit

- Supabase : 500 Mo de base (un club en utilise moins de 5), mise en pause après une semaine d'inactivité (voir section 4), 2 projets gratuits par compte.
- E-mails envoyés par Supabase : quelques-uns par heure seulement, d'où la confirmation d'e-mail désactivée.
- Cloudflare Pages / Netlify : largement suffisant pour un club.

### Sécurité, en bref

- La clé publique est faite pour être dans la page ; la protection vient des règles de la base (Row Level Security).
- Un parent ne peut créer ou annuler que **ses** inscriptions et gérer **ses** enfants ; seuls les admins modifient équipes et matchs.
- Ne mettez jamais la clé *secret* / *service_role* dans `.env`, chez l'hébergeur ou dans GitHub.
- `make test` vérifie ces règles sur la base locale après toute modification de `schema.sql`.

### Problèmes fréquents en ligne

| Symptôme | Cause probable | Solution |
|---|---|---|
| « Renseignez config.js » | variables absentes chez l'hébergeur | ajouter `SUPABASE_URL` et `SUPABASE_ANON_KEY`, redéployer |
| « Compte créé. Confirmez via l'e-mail… » | *Confirm email* encore coché | section 2.1, étape 3 |
| Erreur réseau / rien ne charge | projet Supabase en pause | Dashboard → *Resume project* ; activer la section 4 |
| Un parent ne voit aucun match | profil pas encore créé, ou pas de match à venir | *Créer mon profil* avec le code club |
| Pas d'onglet Admin | `is_admin` pas activé, ou pas de profil | section 2.3 |
| « Code club incorrect » | ancien code | Admin → section 6 pour lire le code actuel |
