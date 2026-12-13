// Mini serveur statique pour dist/ (aucune dépendance). Usage : node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const port = +(process.argv[2] || process.env.PORT || 3000);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json' };
createServer(async (req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  if (!p || p.endsWith('/') || p.endsWith('\\')) p += 'index.html';
  if (p.startsWith('..')) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(join('dist', p));
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Introuvable'); }
}).listen(port, () => console.log(`Appli locale : http://localhost:${port}  (Ctrl+C pour arrêter)`));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0)); // Ctrl+C / docker stop, y compris dans un conteneur
