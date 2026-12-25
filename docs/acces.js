// Inici de sessió, usuaris i connexió amb la base de dades.
import * as F from './vendor/firebase.js';
import * as C from './config.js';

const $ = i => document.getElementById(i), COLS = ['matches', 'people', 'teams', 'venues', 'blocks', 'config', 'notes', 'opens', 'log'];
const ROLS = { admin: 'Administra', editor: 'Edita', lector: 'Només consulta', cap: 'Sense accés' };
const clean = o => JSON.parse(JSON.stringify(o));
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const igual = (a, b) => JSON.stringify(canon(a ?? null)) === JSON.stringify(canon(b ?? null));
const missatge = (t, ok) => { $('l-msg').textContent = t; $('l-msg').className = ok ? 'ok' : ''; };
const ERR = { 'auth/invalid-credential': 'El correu o la contrasenya no són correctes.', 'auth/user-disabled': 'Aquest compte està desactivat.', 'auth/too-many-requests': 'Massa intents seguits. Espera uns minuts i torna-ho a provar.', 'auth/network-request-failed': 'No hi ha connexió. Torna-ho a provar.', 'auth/invalid-email': 'Aquest correu no és vàlid.', 'auth/email-already-in-use': 'Aquest correu ja té un compte. Si no surt a la llista, esborra’l a Firebase > Authentication i torna-ho a provar.', 'permission-denied': 'No tens permís per fer això.' };
ERR['auth/wrong-password'] = ERR['auth/user-not-found'] = ERR['auth/invalid-credential'];
const err = e => ERR[e.code] || 'No s’ha pogut completar. Torna-ho a provar.';

let entra;
const DADES = window.DADES = new Promise(r => entra = r); // es resol quan hi ha sessió i permís
let auth, fs, jo = null, dins = false;

const muntaAuth = (app, persistence) => { const a = F.initializeAuth(app, { persistence }); if (C.emulador) F.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true }); a.languageCode = 'ca'; return a; };

function inicia() {
  if (!C.firebaseConfig.apiKey) { $('lf').hidden = true; missatge('L’aplicació encara no està connectada a la base de dades.'); return; }
  const app = F.initializeApp(C.firebaseConfig);
  auth = muntaAuth(app, [F.indexedDBLocalPersistence, F.browserLocalPersistence]);
  fs = F.initializeFirestore(app, { localCache: F.memoryLocalCache() }); // no deixa dades desades al dispositiu
  if (C.emulador) F.connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  let atura = null;
  F.onAuthStateChanged(auth, u => {
    atura?.(); atura = null;
    if (!u) { if (dins) location.reload(); else mostraLogin(); return; }
    missatge('Entrant…', true);
    atura = F.onSnapshot(F.doc(fs, 'usuaris', u.uid), d => {
      const x = d.data(), rol = x?.rol;
      if (dins) { if (rol !== jo.rol) location.reload(); return; }
      if (!['admin', 'editor', 'lector'].includes(rol)) { mostraLogin(true); missatge('Aquest compte no té accés al planificador. Demana-ho a qui l’administra.'); return; }
      jo = { uid: u.uid, nom: x.nom || u.email, rol }; dins = true; obre();
    }, () => { if (dins) location.reload(); else { mostraLogin(true); missatge('No s’ha pogut comprovar el teu accés. Torna-ho a provar.'); } });
  });
}
function mostraLogin(sessio) { $('lf').hidden = !!sessio; $('l-out').hidden = !sessio; if (!sessio) missatge(''); $('login').hidden = false; }

function obre() {
  $('login').hidden = true; $('app').hidden = false;
  $('qui').textContent = jo.nom; document.body.classList.toggle('ro', jo.rol === 'lector');
  if (jo.rol === 'lector') for (const i of ['v-ajustes', 'p-edit']) $(i).inert = true;
  if (jo.rol === 'admin') { $('t-usuaris').hidden = false; usuaris(); }
  entra(db);
}

/* ---------- base de dades ---------- */
const db = {
  get nom() { return jo.nom; }, get edita() { return jo.rol !== 'lector'; },
  collection: c => ({ onSnapshot: (ok, ko) => F.onSnapshot(F.collection(fs, c), { includeMetadataChanges: true }, ok, ko), get: () => F.getDocsFromServer(F.collection(fs, c)) }),
  doc: p => ({ set: v => F.setDoc(F.doc(fs, p), v), delete: () => F.deleteDoc(F.doc(fs, p)) }),
  // Tot o res. ops: [col, id, valor nou o null, valor que aquesta pantalla creia desat]
  async desa(ops) {
    if (!navigator.onLine) throw Object.assign(new Error(), { code: 'sense-connexio' });
    await F.runTransaction(fs, async tx => {
      const ref = ops.map(([c, id]) => F.doc(fs, c, id)), ara = await Promise.all(ref.map(r => tx.get(r)));
      ops.forEach(([, , , abans], i) => { if (abans !== undefined && !igual(ara[i].data(), abans)) throw Object.assign(new Error(), { code: 'canviat' }); });
      ops.forEach(([, , v], i) => v ? tx.set(ref[i], clean(v)) : tx.delete(ref[i]));
    });
  },
};

/* ---------- usuaris (només qui administra) ---------- */
function usuaris() {
  F.onSnapshot(F.collection(fs, 'usuaris'), q => {
    const box = $('u-list'); box.textContent = '';
    const us = q.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => (a.rol === 'cap') - (b.rol === 'cap') || String(a.nom).localeCompare(b.nom, 'ca'));
    $('u-n').textContent = `${us.filter(u => u.rol !== 'cap').length} amb accés`;
    for (const u of us) {
      const fila = document.createElement('div'), t = document.createElement('div'), b = document.createElement('b'), m = document.createElement('span'), s = document.createElement('select');
      fila.className = 'it'; b.textContent = u.nom; m.className = 'mut sm'; m.textContent = u.correu || ''; t.append(b, document.createElement('br'), m);
      for (const [k, l] of Object.entries(ROLS)) s.add(new Option(l, k, false, k === u.rol));
      s.setAttribute('aria-label', 'Permís de ' + u.nom); s.disabled = u.uid === jo.uid;
      s.addEventListener('change', async () => { try { await F.setDoc(F.doc(fs, 'usuaris', u.uid), { nom: u.nom, correu: u.correu || '', rol: s.value }); avisa('Permís canviat'); } catch (e) { s.value = u.rol; avisa(err(e)); } });
      fila.append(t, s); box.append(fila);
    }
  }, () => { $('u-list').textContent = 'No s’han pogut carregar els usuaris.'; });
}
const avisa = t => window.avisa?.(t);
$('uf').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('uf').querySelector('button'), nom = $('u-nom').value.trim(), correu = $('u-correu').value.trim(), rol = $('u-rol').value;
  b.disabled = true;
  // El compte es crea en una segona connexió perquè qui administra no perdi la seva sessió.
  const app2 = F.initializeApp(C.firebaseConfig, 'alta-' + Date.now()); let nou = null, desat = false;
  try {
    const a2 = muntaAuth(app2, F.inMemoryPersistence), r = crypto.getRandomValues(new Uint8Array(24));
    nou = (await F.createUserWithEmailAndPassword(a2, correu, 'Aa1!' + btoa(String.fromCharCode(...r)))).user;
    await F.setDoc(F.doc(fs, 'usuaris', nou.uid), { nom, correu, rol }); desat = true;
    $('uf').reset();
    try { await F.sendPasswordResetEmail(auth, correu); avisa(`Usuari creat. ${correu} rebrà un correu per triar la contrasenya.`); }
    catch { avisa('Usuari creat, però el correu no ha sortit. Que faci servir «He oblidat la contrasenya».'); }
  } catch (x) { if (nou && !desat) await F.deleteUser(nou).catch(() => {}); avisa(err(x)); }
  finally { b.disabled = false; F.deleteApp(app2).catch(() => {}); }
});

/* ---------- còpia de seguretat ---------- */
$('c-baixa').addEventListener('click', async () => {
  try {
    const o = {}; for (const c of COLS) o[c] = Object.fromEntries((await F.getDocsFromServer(F.collection(fs, c))).docs.map(d => [d.id, d.data()]));
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
    a.href = u; a.download = `planificador-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  } catch (e) { avisa(err(e)); }
});
let copia = null;
$('c-fitxer').addEventListener('change', async () => {
  copia = null; $('c-puja').disabled = true; const f = $('c-fitxer').files[0]; if (!f) { $('c-res').textContent = ''; return; }
  try {
    const o = JSON.parse(await f.text()), ops = COLS.flatMap(c => Object.entries(o[c] || {}).map(([id, v]) => { if (!v || typeof v !== 'object' || Array.isArray(v) || !id || id.includes('/')) throw 0; return [c, id, v]; }));
    if (!ops.length) throw 0; copia = ops; $('c-puja').disabled = false;
    $('c-res').textContent = `${Object.keys(o.matches || {}).length} partits i ${ops.length - Object.keys(o.matches || {}).length} dades més. Substituirà les que tinguin el mateix identificador; la resta no es toca.`;
  } catch { $('c-res').textContent = 'Aquest fitxer no és una còpia del planificador.'; }
});
$('c-puja').addEventListener('click', async () => {
  if (!copia) return; $('c-puja').disabled = true; let n = 0;
  try { for (let i = 0; i < copia.length; i += 200) { await db.desa(copia.slice(i, i + 200)); n = Math.min(i + 200, copia.length); } $('c-res').textContent = 'Còpia carregada.'; $('c-fitxer').value = ''; copia = null; }
  catch (e) { $('c-res').textContent = `S’han carregat ${n} de ${copia.length} dades. ${err(e)}`; $('c-puja').disabled = false; }
});

/* ---------- formulari d’entrada ---------- */
$('lf').addEventListener('submit', async e => {
  e.preventDefault(); $('l-ok').disabled = true; missatge('Entrant…', true);
  try { await F.signInWithEmailAndPassword(auth, $('l-correu').value.trim(), $('l-pass').value); $('l-pass').value = ''; } catch (x) { missatge(err(x)); }
  finally { $('l-ok').disabled = false; }
});
$('l-oblit').addEventListener('click', async () => {
  const c = $('l-correu').value.trim(); if (!c) { missatge('Escriu primer el teu correu.'); $('l-correu').focus(); return; }
  try { await F.sendPasswordResetEmail(auth, c); } catch (x) { if (x.code !== 'auth/user-not-found') { missatge(err(x)); return; } }
  missatge('Si aquest correu té accés, rebràs un missatge per triar una contrasenya nova. Mira també el correu brossa.', true);
});
for (const i of ['l-out', 'b-surt']) $(i).addEventListener('click', async () => { await window.abansDeSortir?.(); await F.signOut(auth); location.reload(); });

inicia();
