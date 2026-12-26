# Security audit — checklist 20 punti

## 26/12/2026: pagina di accesso

Solo client. CSP: aggiunto `https://cruscotto-fawn.vercel.app` a `connect-src`. Nessun dato dell'account nel contatore. `frigoradar_conosciuto` sceglie solo la scheda aperta.

## 31/10/2026 — release 1.3.0 (azioni anti-spreco nella scheda prodotto)

Perimetro della modifica: solo client. Nuove scritture `update` su `inventory_items`
(scadenza, posizione, `is_frozen`) e `insert` su `shopping_items`, entrambe gia' coperte
dalle policy esistenti. Nessuna tabella, endpoint, bucket o dipendenza nuova.

| # | Punto | Esito |
|---|---|---|
| 1 | Niente chiavi private nel frontend | OK — grep `service_role/sk_/whsec_/GEMINI_API_KEY` su `src/` e `dist/`: zero |
| 2 | Niente segreti nella cronologia git | OK — `git log -p --all` senza pattern `sk_live/sk_test/whsec_/AIza`; `.env*` in `.gitignore` |
| 3 | Solo chiavi pubbliche nel client | OK — solo `VITE_SUPABASE_URL/ANON_KEY` |
| 4 | RLS attiva | OK — invariata (`20260830_household_rls.sql`) |
| 5 | Dati sensibili cifrati | OK — HTTPS + cifratura provider; nessun dato sensibile nuovo |
| 6 | Auth forzata lato server | OK — le nuove scritture passano da PostgREST con JWT |
| 7 | Accesso solo ai propri record | OK — update `inventory_items` filtrato da `is_household_member(family_id)` |
| 8 | Campi sensibili non modificabili | OK — `households.plan` resta scrivibile solo dal service role |
| 9 | Sessioni | OK — gestite da Supabase Auth |
| 10 | Hash password | OK — Supabase Auth |
| 11 | Rate limit login | OK — limiti Supabase Auth (anonimi 30/ora per IP) |
| 12 | Anti abuso | OK — invariato: tetto giornaliero AI + guard su endpoint AI |
| 13 | Query parametrizzate | OK — query builder supabase-js |
| 14 | Validazione server | OK — date calcolate in client ma tipizzate `date` nel DB |
| 15 | Contenuti utente non affidabili | OK — nessun `innerHTML` con dati utente (unico `dangerouslySetInnerHTML` = maschera SVG statica del tutorial) |
| 16 | Upload | N.A. — nessun upload nuovo |
| 17 | API con dati minimi | OK — nessuna lettura nuova |
| 18 | Header sicurezza | OK — HSTS, nosniff, `X-Frame-Options: DENY`, CSP, Referrer-Policy, Permissions-Policy verificati live |
| 19 | HTTPS forzato | OK — HSTS 2 anni |
| 20 | Dipendenze | OK — `npm audit --omit=dev`: 0 vulnerabilita' |

## 19/12/2026 — Offerte dei volantini e supermercati vicini

- `public.offerte`: RLS attiva, `select` solo `authenticated` e solo righe con `valida_al >= current_date`; scrive solo `service_role` (cron). Check su catena, lunghezze, prezzo. Nessun dato personale.
- `api/cronOfferte`: protetta da `CRON_SECRET` come `cronNotifiche`; righe validate prima dell'upsert; fonti solo siti ufficiali con robots.txt che lo consente (Lidl, MD), user-agent dichiarato, ~20 richieste al giorno.
- `api/negoziVicini`: richiede sessione (ospiti ammessi, nessun costo), coordinate arrotondate a 3 decimali (~100 m) e limitate all'Italia, chiamata a Overpass dal server (l'IP dell'utente non esce), nulla salvato, timeout 20 s.
- Scelta supermercati in `user_metadata.supermercati` (solo preferenze, nessun permesso dipende da lì).
- `Permissions-Policy`: `geolocation=(self)` (prima `()`); la posizione si chiede solo al tocco.
- Testi delle offerte resi da React (escape automatico); link "Vai" con `rel="noopener noreferrer"`.

## 20/12/2026 — Audit sicurezza + correttezza (branch `audit-dicembre-2026`)

Trovato (checklist 20 punti + revisione bug): tre "OK" sopra non reggevano piu' —
**#12 anti abuso**, **#16 upload** (limiti bucket mai verificati), **#20 dipendenze**.

| Rischio | Problema | Correzione | Commit |
|---|---|---|---|
| ALTO | `refund_ai_credit` eseguibile da ogni utente → AI illimitata senza PRO | rimborso solo dal server col service role (`refund_ai_credit_server`), vecchia funzione eliminata | `049f58b` + SQL |
| ALTO | `analyzeProduct` senza tetto ne' limite di input | input 200 caratteri, 200 ricerche/giorno per utente (`consume_ai_lookup`) | `049f58b` + SQL |
| ALTO | Webhook Stripe: 200 anche se il piano non si salva | 500 → Stripe riprova; eventi vecchi riletti da Stripe; niente PRO con `payment_status = unpaid` | `b9cfca6` |
| MEDIO | `deleteAccount` non disdiceva Stripe e cancellava il frigo condiviso | disdetta degli abbonamenti intestati all'email; household cancellata solo se unico membro; inviti tolti | `d52e909` |
| MEDIO | Portale Stripe apribile da ogni membro della famiglia | solo se l'email del cliente Stripe e' quella di chi chiama | `360189b` |
| MEDIO | Codice invito 6 caratteri `Math.random` (forzabile) | 10 caratteri `crypto.getRandomValues` | `f9ac257` |
| MEDIO | Push "sta per scadere" ogni giorno per sempre sugli scaduti; edge function apribile con la anon key | finestra oggi..+2, una push per prodotto; 401 se il token non e' `service_role` | `0b7bfc3` |
| MEDIO | SW nuovo mai attivato con l'app aperta | `skipWaiting()` | `57a1852` |
| MEDIO | Offline/errore DB mostrati come riusciti (statistiche doppie, ricetta persa) | errori propagati, toast `common.save_error` | `2259cd9` |
| MEDIO-BASSO | `generateRecipe`: campi senza limite (prompt fino a 4 MB) | campi tagliati, persone 1-12 | `9bad325` |
| MEDIO-BASSO | `feedback_tester` scrivibile senza freno | trigger: massimo 30 l'ora | SQL |
| BASSO | `details: error.message` al client | tolto da 5 endpoint | `9bad325`, `d52e909` |
| BASSO | Update carte/sconti fedelta' senza `with check` | policy con `with check` | SQL |
| BASSO | RPC eseguibili da `anon` | `revoke` espliciti da `anon` | SQL |
| BASSO | `react-router` 7.18.2 (1 high, 1 moderate) | 7.18.8; `npm audit --omit=dev`: 0 | `d313af1` |
| BASSO | PRO al tetto giornaliero invitato a comprare il PRO | avviso dedicato in 10 lingue | `6a1211b` |
| BASSO | Pulizia offerte scadute fallita in silenzio | esito nel log del cron | `d39866a` |

Verifiche: `tsc` app e api 0 errori, `npm run build` ok, `node test/offerte.test.ts` ok,
`oxlint` 0 errori (4 warning gia' presenti).

### Ancora da fare (titolare)

1. **SQL** `supabase/migrations/20261220_audit_sicurezza.sql` nell'editor SQL di Supabase,
   **prima** del deploy (chiude subito il buco dei crediti). Se va dopo: nel frattempo i
   rimborsi AI falliscono (solo log) e il tetto di `analyzeProduct` non e' attivo.
   La sezione 6 (vincolo codici invito >= 10) va lanciata solo 7-10 giorni dopo il deploy.
2. **Deploy** Vercel del branch dopo il merge.
3. **Edge function**: `supabase functions deploy check_expirations` (non parte col deploy Vercel).
4. **Dashboard Supabase** → Authentication: attivare CAPTCHA (Turnstile) su iscrizione e
   ospiti, oppure "Confirm email"; abbassare il rate limit delle iscrizioni. Oggi
   `mailer_autoconfirm: true` = account usa-e-getta con 7 giorni di prova (Turnstile
   richiede anche codice client + `VITE_TURNSTILE_SITE_KEY`).
5. **Dashboard Stripe** → Webhook: aggiungere l'evento `checkout.session.async_payment_succeeded`
   (serve solo se si attivano metodi di pagamento asincroni come SEPA).

### DA VERIFICARE

- Policy di `push_subscriptions` e `storage.objects`, limiti dei bucket `receipts` e
  `product_images`: query di controllo (sola lettura) in fondo al file SQL.
- `deleteAccount` trova gli abbonamenti per email del cliente Stripe: un utente che ha
  cambiato email dopo l'acquisto non verrebbe disdetto in automatico.
- Il SW tiene in cache 7 giorni le GET di Supabase (dati personali, carte fedelta'):
  scelta voluta per l'offline, svuotata al logout. Decisione del titolare.
- `npm audit` sulle dipendenze di sviluppo (vite, ecc.): avvisi solo sul server di sviluppo,
  non nel bundle pubblicato.

### Non corretti (scelta)

- Frigo condiviso + personale mescolati nella lista (bug probabile): cambia cosa vede
  l'utente, serve una decisione di prodotto.
- Date `new Date('YYYY-MM-DD')` nei fusi negativi (America): in Italia nessun effetto,
  tocca il calcolo delle scadenze.
- `cronOfferte` in parallelo e `cronNotifiche` a blocchi da 1000: oggi lontani dai limiti.
- 31 chiavi `offers.*` presenti solo in inglese: le altre lingue mostrano il testo
  italiano di riserva.

## 21/12/2026 — Scelte di prodotto (branch `prodotto-dicembre-2026`)

Nessuna tabella, endpoint, bucket o dipendenza nuova; nessun SQL.

- **Chef AI ai free** (`57a07da`): il limite resta solo nel database
  (`consume_ai_credit('recipe')` in `api/generateRecipe`, 1 a settimana). Il client legge
  `households` (gia' leggibile dai membri via RLS) solo per mostrare il contatore: se lo
  falsifica vede un numero diverso, ma il server risponde comunque 402.
- **Risparmio visibile a tutti** (`5473def`): solo lettura di `user_metadata`, niente di nuovo.
- **Email del lunedi'** (`api/cronNotifiche`): stessa rotta protetta da `CRON_SECRET`, stesso
  opt-out `user_metadata.email_scadenze`, stesso link firmato `api/stopEmail` e
  `List-Unsubscribe`; nomi dei prodotti con escape HTML. Tolto `e.message` dalla risposta
  del cron (resta nei log).
- **Benvenuto a 3 schermate**: tolto il tour guidato (`WelcomeTutorialModal`), con esso
  l'unico `dangerouslySetInnerHTML` (maschera SVG statica) e il flag `tutorial_seen`.

## 20/12/2026 — AI solo PRO e prova web (branch `ai-solo-pro`)

Decisione del titolare: l'AI costa token, quindi solo a chi paga; sul web prova di 7 giorni,
poi "Passa a PRO". SQL nuovo: `supabase/migrations/20261221_ai_solo_pro.sql` (da lanciare
**prima** del deploy). Nessuna tabella nuova, nessuna dipendenza nuova.

- **AI solo PRO, lato server** (punti 4, 9, 13): `consume_ai_credit(kind)` (security definer,
  `search_path` fisso, execute solo `authenticated`, revocato per nome ad `anon`) concede solo se
  `households.plan = 'pro'`; `plan` lo scrive solo il webhook Stripe con service role (policy
  "Only service role updates household"). Niente crediti settimanali, niente AI durante la prova.
  Restano i tetti giornalieri anche per i PRO (30 ricette, 100 scansioni, 200 ricerche).
  `analyzeProduct` ora passa da `consumaCredito('lookup')`; `consume_ai_lookup` (codice vecchio)
  delega alla stessa regola, cosi' lo SQL chiude il rubinetto anche prima del deploy.
  Il PRO di famiglia vale per i membri come prima (household dal metadata solo se membro).
- **Ordine SQL/codice**: codice prima dello SQL = regola vecchia (crediti settimanali; `lookup`
  contato come `scan`), niente si rompe. SQL prima del codice = i client vecchi ricevono 402 con
  `reason: pro_required` e mostrano il paywall vecchio.
- **Blocco web a fine prova**: solo nel client (i dati sono dell'utente), ma `plan` e
  `trial_until` si leggono dal DB via RLS (`households`, sola lettura per i membri), mai da
  `localStorage`. `family_id` del metadata validato come UUID prima della query. Rete giu':
  non si blocca (fail-open voluto; aggirarlo da devtools non da' AI, che resta sul server).
- **Ospite solo nelle app degli store**: sul web niente piu' "Continua come ospite", altrimenti
  ogni nuovo ospite ripartiva con 7 giorni. Gli ospiti web gia' esistenti restano: a prova
  finita vedono il paywall e per pagare devono creare l'account (`guard` -> `reason: account`).
- **Gemini senza credito** (punto 18): `lib/geminiCredito.ts` riconosce 402, 429, 400/403 con
  billing/quota; si smette subito di provare altri modelli, all'utente 503 "momentaneamente non
  disponibili" con rimborso, al cruscotto un evento `errore` "GEMINI SENZA CREDITO: ricaricare
  la chiave" al massimo una volta l'ora per istanza (variabile di modulo, `ponytail:`).
  Test: `node test/geminiCredito.test.ts`.
- `handle_new_user` ridefinita uguale (7 giorni di prova) con execute revocato ad
  anon/authenticated (gira solo come trigger).

### Limiti noti
- App iOS e Android senza blocco a fine prova: li' il PRO non si puo' comprare (Apple 3.1.1,
  Play Billing). TODO legato alla 1.2.0 StoreKit (`lib/nativeApp.ts`, `nienteAcquisto`).
- Il riconoscimento della TWA dipende da `sessionStorage 'twa'` (referrer all'avvio a freddo):
  se manca, nella TWA comparirebbero paywall e checkout Stripe. Rischio gia' presente per `/pro`.
- Avviso del cruscotto: un'email all'ora **per app**, non per tipo di errore (vedi report).
