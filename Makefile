# Actions usuelles. `make` seul affiche l'aide.
# Prérequis : Docker Desktop lancé, Node.js 20+. Sous Windows, utilisez Git Bash ou WSL,
# ou les commandes npm équivalentes indiquées dans docs/GUIDE.md.

SUPABASE := npx -y supabase@3
IMAGE    ?= benevoles-club
PORT     ?= 3000

.DEFAULT_GOAL := help
.PHONY: help install start stop restart status reset test app build \
        docker-build docker-run docker-run-prod studio mail logs clean

help: ## Affiche cette aide
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-16s %s\n", $$1, $$2}'

# --- Installation ---------------------------------------------------------
install: ## Installe les dépendances (une fois)
	npm install

# --- Base Supabase locale -------------------------------------------------
start: ## Démarre Supabase local (schéma + données de test au premier lancement) et écrit .env.local
	npm run local:start

stop: ## Arrête Supabase local (les données sont conservées)
	npm run local:stop

restart: stop start ## Redémarre Supabase local

status: ## Affiche les adresses et clés de la pile locale
	$(SUPABASE) status

reset: ## EFFACE la base locale et recharge schema.sql + données de test
	npm run local:reset

test: ## Vérifie la base locale (code club, droits, places, temps réel)
	npm run local:test

studio: ## Rappelle l'adresse de Supabase Studio (tables, SQL)
	@echo "Supabase Studio : http://127.0.0.1:54323   ·   e-mails de test : http://127.0.0.1:54324"

logs: ## Journaux du conteneur Postgres local
	docker logs --tail 100 -f supabase_db_basket-club

# --- Appli ----------------------------------------------------------------
app: ## Construit l'appli pour la base locale et la sert sur http://localhost:3000
	node build.mjs .env.local
	node scripts/serve.mjs $(PORT)

build: ## Construit dist/ pour la mise en ligne (lit .env)
	node build.mjs

# --- Docker (servir l'appli sans Node) -------------------------------------
docker-build: ## Construit l'image Docker de l'appli
	docker build -t $(IMAGE) .

docker-run: docker-build ## Sert l'appli en Docker avec la base locale (.env.local)
	@test -f .env.local || { echo ".env.local manquant : lancez d'abord make start"; exit 1; }
	docker run --rm -p $(PORT):3000 --env-file .env.local $(IMAGE)

docker-run-prod: docker-build ## Sert l'appli en Docker avec la base en ligne (.env)
	@test -f .env || { echo ".env manquant : cp .env.example .env puis remplissez-le"; exit 1; }
	docker run --rm -p $(PORT):3000 --env-file .env $(IMAGE)

# --- Nettoyage ------------------------------------------------------------
clean: ## Supprime dist/ et .env.local (pas la base)
	rm -rf dist .env.local
