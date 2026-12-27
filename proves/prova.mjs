// Prova completa amb navegador contra els emuladors. Ús: veure README.
import { chromium } from 'playwright'; import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert/strict'; import { servidor } from './servidor.mjs';
const P = 'demo-martinenc', AU = 'http://127.0.0.1:9099', FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`, own = { authorization: 'Bearer owner', 'content-type': 'application/json' };
const j = (u, o = {}) => fetch(u, { ...o, headers: Object.fromEntries(Object.entries({ ...own, ...o.headers }).filter(x => x[1])), body: o.body && JSON.stringify(o.body) }).then(async r => ({ st: r.status, b: await r.json().catch(() => null) }));
const alta = async (email, password) => (await j(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, { method: 'POST', headers: { authorization: '' }, body: { email, password, returnSecureToken: true } })).b;
const val = o => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: v } : { stringValue: v }])) });
const posa = (p, o, h) => j(`${FS}/${p}`, { method: 'PATCH', body: val(o), headers: h }), llegeix = (p, h) => j(`${FS}/${p}`, { headers: h });
let n = 0; const ok = t => console.log(`ok ${++n} ${t}`);
await j(`${AU}/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' }); await j(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
const admin = await alta('admin@prova.cat', 'admin-123'), fora = await alta('intrus@prova.cat', 'intrus-123');
await posa('usuaris/' + admin.localId, { nom: 'Admin', correu: 'admin@prova.cat', rol: 'admin' });
const con = u => ({ authorization: 'Bearer ' + u.idToken });

const srv = await servidor(5000), br = await chromium.launch({ executablePath: process.env.CHROME || undefined }), errs = [];
const obre = async (o = {}) => { const c = await br.newContext({ viewport: { width: 1200, height: 900 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && /Content Security|Uncaught/.test(m.text()) && errs.push(m.text())); await p.goto('http://127.0.0.1:5000/'); return p; };
const entra = async (p, c, k) => { await p.fill('#l-correu', c); await p.fill('#l-pass', k); await p.click('#l-ok'); };
const espera = (p, sel, t) => p.waitForFunction(([s, t]) => document.querySelector(s)?.textContent.includes(t), [sel, t]);
try {
  const a = await obre(); await a.waitForSelector('#lf'); assert(await a.isHidden('#app')); ok('sense sessió només es veu el login');
  if (process.env.FOTOS) await a.screenshot({ path: process.env.FOTOS + '/login.png' });
  await entra(a, 'admin@prova.cat', 'dolenta'); await espera(a, '#l-msg', 'no són correctes'); ok('contrasenya incorrecta');
  await entra(a, 'intrus@prova.cat', 'intrus-123'); await espera(a, '#l-msg', 'no té accés'); assert(await a.isHidden('#app')); ok('compte sense permís no entra');
  await a.click('#l-out'); await a.waitForSelector('#lf'); await entra(a, 'admin@prova.cat', 'admin-123'); await a.waitForSelector('#app'); await a.waitForSelector('#note', { state: 'hidden' }); ok('entra qui administra');

  const { dades } = await import(process.env.DADES ? path.resolve(process.env.DADES) : './dades-exemple.mjs'), f = path.join(os.tmpdir(), 'copia-prova.json'); fs.writeFileSync(f, JSON.stringify(dades));
  await a.click('#t-usuaris'); await a.setInputFiles('#c-fitxer', f); await a.click('#c-puja:enabled'); await espera(a, '#c-res', 'Còpia carregada'); ok('carrega la còpia');
  const crea = async (nom, correu, rol, k) => { await a.fill('#u-nom', nom); await a.fill('#u-correu', correu); await a.selectOption('#u-rol', rol); await a.click('#uf button'); await espera(a, '#u-list', correu);
    let o; for (let i = 0; i < 30 && !o; i++) { o = (await j(`${AU}/emulator/v1/projects/${P}/oobCodes`)).b.oobCodes?.findLast(x => x.email === correu); if (!o) await new Promise(r => setTimeout(r, 200)); }
    const r = await j(`${AU}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo`, { method: 'POST', headers: { authorization: '' }, body: { oobCode: o.oobCode, newPassword: k } }); assert.equal(r.st, 200); };
  await crea('Edita', 'editor@prova.cat', 'editor', 'editor-123'); await crea('Mira', 'lector@prova.cat', 'lector', 'lector-123'); ok('dona d’alta dos usuaris, que trien contrasenya pel correu');
  assert.equal(await a.textContent('#qui'), 'Admin'); ok('qui administra no perd la sessió');
  if (process.env.FOTOS) await a.screenshot({ path: process.env.FOTOS + '/usuaris.png' });

  const e = await obre(), l = await obre({ viewport: { width: 390, height: 800 } });
  await Promise.all([[e, 'editor'], [l, 'lector']].map(async ([p, x]) => { await p.waitForSelector('#lf'); await entra(p, x + '@prova.cat', x + '-123'); await p.waitForSelector('#note', { state: 'hidden' }); }));
  assert(await e.isHidden('#t-usuaris')); assert(await l.isHidden('#t-usuaris')); ok('la pestanya Usuaris només surt a qui administra');
  const wk = await e.getAttribute('[data-wk]', 'data-wk'); for (const p of [e, l]) await p.click(`[data-wk="${wk}"]`);
  await e.fill('#n-t', 'Nota de prova'); await l.waitForFunction(() => document.querySelector('#n-t').value === 'Nota de prova'); ok('la nota arriba a l’altra pantalla');
  const id = await e.$$eval('.m:not(.aw)', x => x[0].dataset.id), mou = async (p, h) => { await p.click(`[data-open="${id}"]`); await p.click('#m-go'); await p.fill('#m-time', h); await p.click('#mf button.pri'); };
  await mou(e, '20:05'); await espera(l, `.m[data-id="${id}"]`, '20:05'); await espera(l, '.lg', 'Edita'); ok('moure un partit es veu a l’instant i el registre diu qui ho ha fet');
  if (process.env.FOTOS) { await e.screenshot({ path: process.env.FOTOS + '/editor.png', fullPage: true }); await l.screenshot({ path: process.env.FOTOS + '/lector-mobil.png' }); }
  assert(await l.isHidden('[data-act=prop]')); assert(await l.evaluate(() => document.querySelector('#n-t').readOnly)); await l.click(`[data-open="${id}"]`); assert(await l.isHidden('#m-go')); await l.click('#d-m [data-close] >> visible=true'); ok('qui consulta no té botons per canviar res');
  await e.click('#b-undo'); await espera(e, '#toast', 'Canvi desfet'); ok('desfer');
  const conflicte = await e.evaluate(async id => { const db = await window.DADES; try { await db.desa([['matches', id, { x: 1 }, { vell: 1 }]]); return 'desat'; } catch (x) { return x.code; } }, id);
  assert.equal(conflicte, 'canviat'); assert.equal((await llegeix('matches/' + id)).b.fields.x, undefined); ok('no trepitja el canvi que ha fet una altra persona');
  await e.context().setOffline(true); await mou(e, '20:20'); await espera(e, '#toast', 'No s’ha desat res'); await e.context().setOffline(false); assert.equal((await llegeix('matches/' + id)).b.fields.plan, undefined); await e.click('#d-m [data-close] >> visible=true'); ok('sense connexió avisa i no desa res');

  await posa('matches/xoc', { date: '2027-01-09', time: '10:00', cat: 'FEM 19 OR', home: 'FUTBOL CLUB MARTINENC', away: 'RIVAL X', venue: 'PISTA LA CLOTA' }); await posa('matches/xoc2', { date: '2027-01-09', time: '10:30', cat: 'FEM 21 OR', home: 'RIVAL Y', away: 'FUTBOL CLUB MARTINENC', venue: 'PAVELLÓ Y' });
  assert(!(await e.textContent('#day')).includes('Qui no pot compartir')); assert.equal(await e.$$eval('.m[data-id="xoc2"].x2', x => x.length), 0); ok('els conflictes potencials no es marquen');
  await j(`${FS}/people/xoc`, { method: 'PATCH', body: { fields: { name: { stringValue: 'P. X.' }, role: { stringValue: 'Jugador/a' }, teams: { arrayValue: { values: ['fem-19', 'fem-21'].map(t => ({ stringValue: t })) } } } } });
  await e.waitForSelector('.m[data-id="xoc2"].x2'); await espera(e, 'ul.is', 'P. X.'); ok('una incompatibilitat apuntada es marca al calendari i a la llista');

  // regles, sense passar per la pantalla
  const tok = async x => ({ authorization: 'Bearer ' + (await j(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, { method: 'POST', headers: { authorization: '' }, body: { email: x + '@prova.cat', password: x + '-123', returnSecureToken: true } })).b.idToken });
  const L = await tok('lector'), E = await tok('editor'), I = con(fora), no = { authorization: '' }, uids = (await llegeix('usuaris')).b.documents.map(d => [d.fields.correu.stringValue, d.name.split('/').at(-1)]), uid = x => uids.find(u => u[0].startsWith(x))[1];
  const prohibit = async (t, r) => { assert.equal((await r).st, 403, t); ok('prohibit: ' + t); };
  await prohibit('llegir sense sessió', llegeix('matches', no)); await prohibit('llegir sense permís', llegeix('people', I)); await prohibit('escriure sense permís', posa('matches/x', { a: 'b' }, I));
  await prohibit('donar-se permís un mateix', posa('usuaris/' + fora.localId, { nom: 'x', correu: 'x', rol: 'admin' }, I)); await prohibit('escriure qui consulta', posa('matches/x', { a: 'b' }, L)); await prohibit('qui consulta es fa editor', posa('usuaris/' + uid('lector'), { nom: 'x', correu: 'x', rol: 'editor' }, L));
  await prohibit('qui edita es fa administrador', posa('usuaris/' + uid('editor'), { nom: 'x', correu: 'x', rol: 'admin' }, E)); await prohibit('qui edita veu la llista d’usuaris', llegeix('usuaris', E)); await prohibit('col·lecció desconeguda', posa('altres/x', { a: 'b' }, E)); await prohibit('qui administra es treu el rol', posa('usuaris/' + admin.localId, { nom: 'x', correu: 'x', rol: 'cap' }, con(admin)));
  assert.equal((await llegeix('matches', L)).st, 200); assert.equal((await posa('notes/x', { text: 'b' }, E)).st, 200); ok('permès: consultar i editar amb rol');

  await a.selectOption('#u-list select[aria-label="Permís de Edita"]', 'cap'); await espera(e, '#l-msg', 'no té accés'); assert(await e.isHidden('#app')); await prohibit('llegir després de treure l’accés', llegeix('matches', E)); ok('treure l’accés fa fora l’usuari a l’instant');
  const [d] = await Promise.all([a.waitForEvent('download'), a.click('#c-baixa')]), copia = JSON.parse(fs.readFileSync(await d.path())); assert.equal(Object.keys(copia.matches).length, Object.keys(dades.matches).length + 2); ok('baixa la còpia de seguretat');
  await a.click('#b-surt'); await a.waitForSelector('#lf'); assert(await a.isHidden('#app')); ok('sortir');
  assert.deepEqual(errs, []); ok('sense errors a la pàgina');
} catch (x) { console.error('FALLA després de', n, x, errs); process.exitCode = 1; } finally { await br.close(); srv.close(); }
