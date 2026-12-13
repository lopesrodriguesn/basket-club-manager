// Recopie schema.sql (la seule source à modifier) dans la migration lue par la pile Supabase locale.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const dest = 'supabase/migrations/20260101000000_schema.sql';
mkdirSync('supabase/migrations', { recursive: true });
writeFileSync(dest, '-- Copie générée de ../../schema.sql par scripts/sync-schema.mjs : ne pas modifier ici.\n\n' + readFileSync('schema.sql', 'utf8'));
console.log('schema.sql →', dest);
