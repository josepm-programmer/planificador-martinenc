// Serveix docs/ connectat als emuladors locals de Firebase, mai a les dades reals.
import http from 'http'; import fs from 'fs'; import path from 'path';
const S = path.resolve(import.meta.dirname, '../docs'), T = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.png': 'image/png' };
export const servidor = port => new Promise(r => { const s = http.createServer((q, a) => {
  const p = new URL(q.url, 'http://x').pathname, f = path.join(S, p === '/' ? 'index.html' : p);
  if (!f.startsWith(S + path.sep) || !fs.existsSync(f)) { a.writeHead(404).end(); return; }
  a.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' });
  if (p === '/config.js') a.end("export const emulador = true; export const firebaseConfig = { apiKey: 'demo', projectId: 'demo-martinenc', authDomain: 'x', appId: 'x' };");
  else if (f.endsWith('index.html')) a.end(fs.readFileSync(f, 'utf8').replace('connect-src ', 'connect-src http://127.0.0.1:9099 http://127.0.0.1:8080 '));
  else a.end(fs.readFileSync(f));
}).listen(port, '127.0.0.1', () => r(s)); });
if (process.argv[1] === import.meta.filename) { await servidor(5000); console.log('http://127.0.0.1:5000'); }
