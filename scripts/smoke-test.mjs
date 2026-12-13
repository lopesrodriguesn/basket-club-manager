// Vérifie la base locale de bout en bout (comptes, code club, droits RLS, places, temps réel).
// Prérequis : npm run local:start (données de test chargées). Usage : npm run local:test
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

if (!existsSync('.env.local')) { console.error('.env.local manquant : lancez npm run local:start'); process.exit(1); }
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').map(l => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2]]));
const URL = env.SUPABASE_URL, KEY = env.SUPABASE_ANON_KEY;
if (!/127\.0\.0\.1|localhost/.test(URL)) { console.error('Refus : ce test écrit dans la base, il ne tourne que sur une base locale.'); process.exit(1); }

let fails = 0;
const ok = (cond, label) => { console.log((cond ? '  ✓ ' : '  ✗ ') + label); if (!cond) fails++; };
const client = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
async function login(email) {
  const c = client(); const { error } = await c.auth.signInWithPassword({ email, password: 'test1234' });
  if (error) throw new Error(email + ' : ' + error.message); return c;
}
const MATCH_U11 = 'd0000000-0000-0000-0000-000000000001', MATCH_U13 = 'd0000000-0000-0000-0000-000000000002';
const LEA = 'c0000000-0000-0000-0000-000000000002', TOM = 'c0000000-0000-0000-0000-000000000003';

console.log('Visiteur sans compte');
{
  const c = client();
  const t = await c.from('teams').select('id');
  ok(!t.error && t.data.length === 0, 'requête acceptée mais rien de lisible (requête du workflow anti-pause)');
}

console.log('Nouveau compte, sans code club');
const email = `essai-${Date.now()}@test.local`;
const neu = client();
{
  const r = await neu.auth.signUp({ email, password: 'test1234' });
  ok(!r.error && r.data.session, 'création de compte sans confirmation d\'e-mail');
  ok((await neu.from('teams').select('id')).data.length >= 4, 'voit la liste des équipes');
  for (const t of ['matches', 'signups', 'profiles', 'children']) ok((await neu.from(t).select('id')).data.length === 0, `ne voit rien dans ${t}`);
  const bad = await neu.rpc('join_club', { p_code: 'MAUVAIS1', p_name: 'Intrus' });
  ok(bad.error && /code invalide/.test(bad.error.message), 'mauvais code refusé');
  const direct = await neu.from('profiles').insert({ id: (await neu.auth.getUser()).data.user.id, parent_name: 'Intrus' });
  ok(!!direct.error, 'création de profil sans passer par le code refusée');
  const good = await neu.rpc('join_club', { p_code: ' testclub ', p_name: 'Nouveau' });
  ok(!good.error, 'bon code accepté (casse et espaces ignorés)');
  ok((await neu.from('matches').select('id')).data.length >= 5, 'voit les matchs une fois membre');
  ok((await neu.from('club_settings').select('join_code')).data.length === 0, 'un parent ne lit pas le code club');
  const self = await neu.from('profiles').update({ is_admin: true }).eq('id', (await neu.auth.getUser()).data.user.id);
  ok(!!self.error, 'un parent ne peut pas se nommer admin');
}

console.log('Parents');
const sophie = await login('sophie@test.local'), marc = await login('marc@test.local');
{
  ok(!!(await sophie.from('teams').insert({ name: 'Pirate' })).error, 'un parent ne crée pas d\'équipe');
  const forged = await sophie.from('signups').insert({ match_id: MATCH_U13, role: 'table', parent_id: (await sophie.auth.getUser()).data.user.id, child_id: TOM });
  ok(!!forged.error, 'impossible de s\'inscrire avec l\'enfant d\'un autre parent');
  const full = await sophie.from('signups').insert({ match_id: MATCH_U13, role: 'bar', parent_id: (await sophie.auth.getUser()).data.user.id, child_id: LEA });
  ok(full.error && /complet/.test(full.error.message), 'buvette complète : inscription refusée');
  const other = await sophie.from('signups').delete().eq('parent_id', (await marc.auth.getUser()).data.user.id).select();
  ok(!other.error && other.data.length === 0, 'un parent n\'annule pas l\'inscription d\'un autre');
}

console.log('Admin et temps réel');
const admin = await login('admin@test.local');
{
  const code = await admin.from('club_settings').select('join_code').single();
  ok(code.data && code.data.join_code === 'TESTCLUB', 'l\'admin lit le code club');
  const team = await admin.from('teams').insert({ name: 'Équipe test ' + Date.now() }).select().single();
  ok(!team.error, 'l\'admin crée une équipe');

  // Juste après un démarrage ou un reset, le temps réel met jusqu'à ~30 s à être prêt : on réessaie.
  let got = false, ch, joined = false, listener;
  for (let i = 0; i < 8 && !joined; i++) {
    listener = await login('sophie@test.local'); // client neuf à chaque essai : un socket raté ne se rétablit pas toujours
    ch = listener.channel('test-' + i).on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => { got = true; });
    joined = await new Promise(r => { const t = setTimeout(() => r(false), 8000); ch.subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); r(true); } }); });
    if (!joined) { listener.removeAllChannels(); await new Promise(r => setTimeout(r, 2000)); }
  }
  ok(joined, 'connexion au temps réel');
  const m = await admin.from('matches').insert({ team_id: team.data.id, opponent: 'Test', match_date: '2099-01-01', match_time: '10:00', needs_table: 1, needs_bar: 0 }).select().single();
  ok(!m.error, 'l\'admin crée un match');
  for (let i = 0; i < 45 && !got; i++) {
    if (i % 3 === 0) await admin.from('matches').update({ needs_bar: i % 2 }).eq('id', m.data.id);
    await new Promise(r => setTimeout(r, 1000));
  }
  ok(got, 'un parent connecté reçoit les changements en temps réel');
  await listener.removeAllChannels();

  const s1 = await sophie.from('signups').insert({ match_id: m.data.id, role: 'table', parent_id: (await sophie.auth.getUser()).data.user.id, child_id: LEA });
  ok(!s1.error, 'un parent s\'inscrit');
  const [a, b] = await Promise.all([
    marc.from('signups').insert({ match_id: m.data.id, role: 'table', parent_id: (await marc.auth.getUser()).data.user.id, child_id: TOM }),
    admin.from('signups').insert({ match_id: m.data.id, role: 'table', parent_id: (await admin.auth.getUser()).data.user.id, child_id: 'c0000000-0000-0000-0000-000000000001' })]);
  ok(!!a.error && !!b.error, 'place unique déjà prise : les deux suivants sont refusés');

  await admin.from('matches').delete().eq('id', m.data.id);
  await admin.from('teams').delete().eq('id', team.data.id);
}

console.log(fails ? `\n${fails} vérification(s) en échec.` : '\nTout est bon ✓');
process.exit(fails ? 1 : 0);
