# Planificador de jornades

Web estàtica (`docs/`, publicada amb GitHub Pages) amb login i dades a Firebase (Authentication i Cloud Firestore).
**No pugis mai aquí còpies de seguretat ni dades de persones:** el repositori és públic.

## Posada en marxa
1. A https://console.firebase.google.com, crea un projecte (pla Spark, gratuït, sense Analytics).
2. **Authentication** > Mètodes d'accés: activa només «Correu electrònic/contrasenya».
3. **Firestore**: crea la base de dades en mode producció, en una regió europea. La regió no es pot canviar després.
4. **Firestore > Regles**: enganxa `firestore.rules` i publica-les.
5. **Configuració del projecte** > Les teves aplicacions: registra una aplicació web i copia'n els valors a `docs/config.js`. Són públics per disseny.
6. Primer administrador: a Authentication, afegeix el teu usuari i copia'n l'UID. A Firestore, crea la col·lecció `usuaris` amb un document que tingui aquest UID com a identificador i els camps de text `nom`, `correu` i `rol` = `admin`.
7. A GitHub: Settings > Pages > Deploy from a branch > `main`, carpeta `/docs`.
8. Entra a la web. A la pestanya Usuaris, carrega la còpia amb les dades i dona accés a la resta.

## Permisos
`admin` edita i gestiona usuaris, `editor` canvia dades, `lector` només consulta, `cap` no té accés. Els aplica `firestore.rules`, no la pantalla.

## Proves
Amb Java 21, `npm i firebase-tools@14 playwright` i `npx playwright install chromium`:

    npx firebase emulators:start --project demo-martinenc --only auth,firestore
    node proves/prova.mjs

Només fan servir emuladors locals i dades inventades. `docs/vendor/firebase.js` és el paquet `firebase` 13.5.1 empaquetat amb esbuild.
