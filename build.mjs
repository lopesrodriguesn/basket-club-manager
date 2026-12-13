// Génère dist/ : copie les fichiers statiques et écrit config.js depuis les variables d'environnement (.env ou variables de l'hébergeur).
// Usage : node build.mjs [fichier-env]   (par défaut .env ; `node build.mjs .env.local` pour la base locale)
import { readFileSync, existsSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';

const envFile = process.argv[2] || '.env';
if (process.argv[2] && !existsSync(envFile)) { console.error(envFile + ' introuvable (pour la base locale : npm run local:start).'); process.exit(1); }
if (existsSync(envFile)) {
  for (const l of readFileSync(envFile, 'utf8').split('\n')) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const { SUPABASE_URL, SUPABASE_ANON_KEY, CLUB_NAME = 'Mon club' } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) { console.error('SUPABASE_URL et SUPABASE_ANON_KEY sont requis (voir .env.example).'); process.exit(1); }

rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
for (const f of ['index.html', 'app.js']) copyFileSync(f, 'dist/' + f);
writeFileSync('dist/config.js', 'window.CONFIG = ' + JSON.stringify({ SUPABASE_URL, SUPABASE_ANON_KEY, CLUB_NAME }, null, 2) + ';\n');
console.log('dist/ prêt pour', CLUB_NAME);
