# Image de l'appli : sert la page web sur le port 3000.
# La configuration (URL et clé publique Supabase, nom du club) est lue AU DÉMARRAGE,
# la même image sert donc pour la base locale comme pour la base en ligne.
#
#   docker build -t benevoles-club .
#   docker run --rm -p 3000:3000 --env-file .env.local benevoles-club   # base locale
#   docker run --rm -p 3000:3000 --env-file .env benevoles-club         # base en ligne
#
# Supabase n'est pas dans cette image : en local il tourne à part (make start).
FROM node:22-alpine

WORKDIR /app
RUN chown node:node /app
COPY index.html app.js build.mjs ./
COPY scripts/serve.mjs scripts/

ENV PORT=3000 CLUB_NAME="Mon club"
EXPOSE 3000
USER node

# build.mjs écrit dist/config.js depuis les variables d'environnement, puis le mini serveur sert dist/
CMD ["sh", "-c", "node build.mjs && exec node scripts/serve.mjs"]
