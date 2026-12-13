// Écrit .env.local avec l'URL et la clé publique de la pile Supabase locale (à lancer après `supabase start`).
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

let out;
try { out = execSync('npx -y supabase@3 status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
catch { console.error('Supabase local ne tourne pas : lancez d\'abord `npm run local:start` (Docker doit être démarré).'); process.exit(1); }
const v = Object.fromEntries([...out.matchAll(/^([A-Z_]+)="?(.*?)"?$/gm)].map(m => [m[1], m[2]]));
const key = v.PUBLISHABLE_KEY || v.ANON_KEY;
if (!v.API_URL || !key) { console.error('Impossible de lire l\'URL ou la clé dans `supabase status`.'); process.exit(1); }
writeFileSync('.env.local', [
  '# Généré par `npm run local:env` pour la base Supabase LOCALE. Ne pas utiliser en ligne.',
  'SUPABASE_URL=' + v.API_URL,
  'SUPABASE_ANON_KEY=' + key,
  'CLUB_NAME=Club de test (local)',
  ''].join('\n'));
console.log('.env.local écrit. Studio (admin de la base) :', v.STUDIO_URL, '· e-mails de test :', v.MAILPIT_URL);
