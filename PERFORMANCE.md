# PERFORMANCE.md — FrigoRadar app (app.frigoradar.it)

## 26/12/2026: pagina di accesso

Un `sendBeacon` sulla pagina di accesso, nessuna libreria nuova.

Data: 20/12/2026 · ramo `audit-dicembre-2026` · metodo: skill `verifica-prestazioni` (30 punti), `npm run build` (Vite 8) prima e dopo, `curl -sI` sul live, Obscura sulla build locale (`vite preview`).
Correzioni nel commit `4e567b9` (perf). La landing `frigoradar.it` è un altro repo e non è stata toccata.

## Prima / Dopo (numeri misurati con `npm run build`)

| Misura | Prima (`c62c222`) | Dopo | Differenza |
|---|---|---|---|
| Chunk `index-*.js` | 550,8 KB · gzip 167,3 KB | 318,2 KB · gzip 102,7 KB | −42% raw, −39% gzip |
| JS del primo caricamento (tutti i file in `dist/index.html`) | 802,5 KB · gzip 235,7 KB (8 file) | 575,8 KB · gzip 173,3 KB (9 file) | −28% raw, −26% gzip |
| Avviso Vite "chunk > 500 KB" | sì | no | |
| Lingue nel bundle iniziale | 10 | 2 (it, en); le altre 8 a richiesta, ~25-30 KB / ~10 KB gzip l'una | |
| Precache service worker | 101 voci, 2.436 KiB | 110 voci, 2.318 KiB | −118 KiB (con in più le traduzioni nuove) |
| `pwa-512x512.png` | 424.945 B | 291.127 B | −31%, stessi pixel (confronto Pillow: nessuna differenza) |
| `pwa-192x192.png` | 64.874 B | 40.440 B | −38%, stessi pixel |
| `apple-touch-icon.png` | 37.727 B | 36.205 B | −4%, stessi pixel |
| Cache HTTP di `/assets/*` (live, prima del deploy) | `max-age=0, must-revalidate` | `public, max-age=31536000, immutable` (in `vercel.json`) | da verificare dopo il deploy |
| `/assets/` inesistente | rispondeva `index.html` con 200 | esclusa dalla riscrittura SPA: 404 | da verificare dopo il deploy |
| Timeout chiamate Gemini | nessuno (fino al limite della funzione) | 25 s per modello, poi il successivo | |
| `og:image` dell'app | `frigoradar.it/og-image.png` → 404 | `app.frigoradar.it/icon-512x512.jpg` → 200 (scheda `summary`) | |
| Manifest | senza `lang` | `lang: "it"` | |

Prova delle lingue a richiesta (build locale, Obscura, `?lng=`): `fr` → testi francesi e `lang=fr`; `ar` → testi arabi, `lang=ar`, `dir=rtl`; `en` e `it` corretti. Il cambio lingua dal Profilo usa lo stesso evento `languageChanged`: non provato da loggato.

Verifica dopo il deploy:
```
curl -sI https://app.frigoradar.it/assets/<nome-con-hash>.js   # atteso: max-age=31536000, immutable
curl -sI https://app.frigoradar.it/assets/inesistente.js       # atteso: 404
```

## Già a posto

- Code splitting: tutte le pagine e i modali pesanti sono `React.lazy` (`src/App.tsx`); scanner (369 KB) e portafoglio carte fuori dal primo caricamento.
- Brotli su HTML/JS/SVG e HSTS 2 anni (header live).
- Service worker: precache dell'app, offline con NavigationRoute, dati Supabase `NetworkFirst` con timeout 8 s, foto OpenFoodFacts `CacheFirst`, `cleanupOutdatedCaches`, `sw.js` non in cache HTTP.
- Gemini: catena di 3 modelli con ripiego e un solo ritentativo sugli errori transitori; foto compresse sul telefono prima dell'invio (800 px, JPEG 0,6).
- Timeout sulle chiamate esterne lato server: Overpass 20 s, volantini 20 s, Brevo 8 s, cruscotto 2 s; barcode lato client 4 s.
- Niente realtime né polling; query offerte con colonne esplicite e `limit`; upsert a blocchi da 500.
- Indici nelle migrazioni su `household_members(user_id)`, `family_invites(code)`, `push_subscriptions(user)`, `inventory_items(barcode)`, `offerte(catena, valida_al)`, `households(stripe_customer_id)`.
- `stripe` e `@google/generative-ai` solo lato server; CSS 1,7 KB gzip.

## Non serve oggi (con la soglia per riparlarne)

- Redis / cache condivisa: oltre ~50 richieste/s su Gemini o Supabase.
- Code di job: quando `cronNotifiche` supera ~60 s (verso 500-1.000 utenti con scadenze lo stesso giorno; prima basta `Promise.all` a blocchi da 10).
- Tracing distribuito: con più servizi backend o incidenti non spiegabili dai log Vercel.
- Virtualizzazione liste: sopra ~300 prodotti visibili.
- Debounce ricerca volantini: filtro in memoria su ≤ 5.000 righe, max 30 risultati.
- Indice su `inventory_items(expiration_date)`: sopra ~50.000 righe.
- Streaming delle risposte Gemini: se la ricetta supera stabilmente 8-10 s.
- Load balancer / multi-region.

## Da fare

1. **Region delle funzioni**: oggi `iad1` (Washington). Se il progetto Supabase è a Francoforte, `"regions": ["fra1"]` in `vercel.json` (−90/100 ms a chiamata DB dal server). DA VERIFICARE la region nel pannello Supabase.
2. ~~Font Inter da Google Fonts~~ **FATTO (20/12/2026, restyle Bancarella)**: Gabarito e Manrope ospitati in `public/fonts/` (woff2 variabili, sottoinsieme latino, 34 + 25 KB), `@font-face` con `font-display: swap` e `unicode-range`, `<link rel=preload>` in `index.html`, precache del service worker (`globPatterns` con `woff2`). Nessuna richiesta a Google: domini tolti dalla CSP (`font-src 'self'`) e regola font tolta da `src/sw.ts`. Le lingue non latine (ar, hi, ja, ka, zh) usano il font di sistema.
3. **Immagine OG 1200×630** vera (marchio + frase), poi tornare a `twitter:card` `summary_large_image`.
4. **Loghi pesanti**: `public/brands/ip.svg` 69 KB e `acquaesapone.svg` 51 KB (probabile raster incorporato): sostituire con SVG puliti o WebP.
5. **Icona maskable**: `purpose: 'any maskable'` combinato è sconsigliato; controllare il margine di sicurezza dell'icona prima di passare a `maskable` separato.
6. **Timeout lato client** sulle chiamate AI (`AddItemModal`, `ReceiptScannerModal`, `AiRecipes`) e su OpenFoodFacts (`ProductDetailModal`), con messaggi tradotti nelle 10 lingue.
7. `await segnala(...)` sul percorso di successo di Gemini (`lib/gemini.ts`): fino a 2 s in più se il cruscotto è lento; con Fluid compute si può spostare dopo la risposta.
8. **Offerte**: fino a 5.000 righe scaricate a ogni apertura della lista spesa; contare le righe reali e, sopra ~2.000, filtrare lato DB.
9. **Doppio caricamento inventario** (Dashboard, lista spesa, famiglia): saltare se caricato da meno di 60 s.
10. **Indici RLS** `inventory_items(household_id)`, `shopping_list(household_id)`: presenti solo nel vecchio schema; DA VERIFICARE sul DB live con `select indexname from pg_indexes where tablename in ('inventory_items','shopping_list');`.
11. **Lighthouse** prestazioni non misurato (corsa fallita): rifarlo da PageSpeed Insights e da loggati nell'app.
