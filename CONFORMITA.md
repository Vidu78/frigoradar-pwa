# CONFORMITA.md — FrigoRadar (app.frigoradar.it)

## 26/12/2026: pagina di accesso

- Chi non è mai entrato trova aperta la registrazione, con «7 giorni di prova gratis, senza carta. La prova finisce da sola.» (solo web, non nelle app degli store), in 10 lingue.
- Contatore senza cookie sulla sola pagina di accesso dal browser; mai negli store né dentro il frigo. Informativa aggiornata su frigoradar.it/privacy.
- Voce locale `frigoradar_conosciuto`: tecnica, descritta nell'informativa.

Data: 20/12/2026 · ramo `audit-dicembre-2026` · metodo: skill `conformita-sito` + `~/.claude/regole-ogni-app.md`, lettura del codice, header e pagine live con `curl`, MX dei domini con `nslookup`, contrasti calcolati con la formula WCAG.
Accanto a `SECURITY-AUDIT.md` (sicurezza) e `PERFORMANCE.md` (prestazioni).

> Non è un parere legale. Quello che non è certo resta **DA VERIFICARE**; i dati del titolare, l'IVA e il testo del recesso non sono stati inventati: nei testi proposti restano segnaposto `[…]`.
> La landing `frigoradar.it` (privacy, termini) è un altro repo (`landing-page`) e **non è stata toccata**: le sue lacune sono nella sezione DA VERIFICARE.

---

## 1. Corretto (prima → dopo)

| # | Prima | Dopo | Commit |
|---|---|---|---|
| 1 | Statistiche PRO: "Proiezione anno" = risparmio × 12 **+ 140 € fissi**, numero non derivato dai dati | proiezione = risparmio medio al giorno da quando esiste l'account (minimo 30 giorni) × 365; sotto il riquadro la nota "Stime indicative…" che dichiara come sono calcolate proiezione e CO₂ | `f38227d`, `292a112` |
| 2 | CO₂ "risparmiata" con fattore 0,45 kg/€ presentato come dato | stesso fattore, dichiarato a schermo come **stima con valore medio** (la fonte resta DA VERIFICARE, punto 9) | `f38227d` |
| 3 | Foto del piatto "iperrealistica" generata con IA (Pollinations) senza dirlo | etichetta "Immagine generata con IA, solo indicativa" sull'immagine (AI Act art. 50) | `f38227d` |
| 4 | Prezzi dei volantini senza avvertenza | "Prezzi dai volantini, possono cambiare: verifica in negozio." sotto la ricerca nei volantini e sotto l'avviso "prodotti in offerta" della lista spesa | `f38227d` |
| 5 | Nessun link a Termini e Privacy nell'app (solo `/elimina-account`) | link a https://frigoradar.it/termini e /privacy (entrambe 200 il 20/12/2026) sotto tutti i modi di accesso/registrazione (email, Google, Apple, impronta, ospite), nel Profilo e nel modulo feedback | `f38227d` |
| 6 | Supporto `mailto:info@frigoradar.com`: il dominio **non esiste** (NXDOMAIN) | `info@vincenzodurante.it` (MX IONOS presente) | `f38227d` |
| 7 | Pulsanti "Passa a PRO" senza condizioni | sotto i pulsanti: "4,99 €/mese o 39,99 €/anno. L'abbonamento si rinnova automaticamente allo stesso prezzo finché non lo disdici; puoi disdirlo quando vuoi da «Gestisci abbonamento»." + link ai Termini | `f38227d` |
| 8 | Blocco `offers` tradotto solo in inglese: nelle altre 8 lingue (e in italiano tramite i testi di riserva) compariva italiano (WCAG 3.1.2) | blocco completo in tutte le 10 lingue | `f38227d` |
| 9 | Eliminare l'account non disdiceva l'abbonamento Stripe | disdetto prima della cancellazione (commit precedente di questo ramo) | `d52e909` |
| 10 | Testo bianco su pulsante verde 2,10:1 | verde scurito **solo nel pulsante** (`#1E8449`→`#1B7A43`): 4,72-5,37:1; il verde del marchio resta | `df299ad` |
| 11 | Etichette inattive della barra in basso 3,81:1 | 6,99:1 | `df299ad` |
| 12 | Segnaposto dei campi 2,6:1, bordo dei campi 1,3:1 | segnaposto ~6:1, bordo ~3,6:1 (WCAG 1.4.11) | `df299ad` |
| 13 | Schede prodotto apribili solo col dito | `role="button"`, `tabIndex=0`, Invio/Spazio aprono la scheda; banner "installa l'app" ora è un `<button>` | `df299ad` |
| 14 | Finestre modali senza semantica | `role="dialog"`, `aria-modal`, titolo collegato, **Esc chiude**, il fuoco entra all'apertura e torna dov'era alla chiusura: aggiunta prodotto, dettaglio, scontrino, scanner barcode, associazione barcode, cucina ricetta, avvisi (`PremiumDialog`), tour, scelta supermercati, 4 finestre del Profilo, nuova carta fedeltà, menu "+" (`src/lib/useDialog.ts`, `src/components/Dialogo.tsx`) | `df299ad` |
| 15 | Etichette non collegate ai campi | `htmlFor`/`id` in aggiunta prodotto (nome, categoria, date, quantità, unità), feedback, profilo (nome, lingua); `aria-label` su ricerche e campi senza etichetta visibile (frigo, lista spesa, codice famiglia, carte, frutta e verdura); gruppi di scelta del feedback con `role="group"` | `df299ad` |
| 16 | Profilo con due `h1`, Accesso e Carte senza `h1`; nessun `<main>` | un `h1` per schermata; `<main>` attorno alle pagine | `df299ad` |
| 17 | Errori di accesso e notifiche non annunciati | `role="alert"` sull'errore di accesso; toast con `role="alert"` (errori) o `role="status"` | `df299ad` |
| 18 | "Il frigo è vuoto" anche con prodotti in altre zone o con ricerca vuota | messaggio corretto per zona vuota, filtro "in scadenza" vuoto, ricerca senza risultati | `20ecc01` |

Prove: `tsc` app e api, `npm run build`, `node test/offerte.test.ts`, `npm run lint` (0 errori, 4 avvisi già presenti). Build locale aperta con Obscura: pagina di accesso con un `h1`, un `<main>`, link a Termini e Privacy; lingue fr/ar/en/it caricate correttamente (ar con `dir=rtl`). **Prova Tab reale con Playwright non eseguita** (MCP Playwright non connesso): Esc, fuoco e schede prodotto sono verificati solo dal codice.

## 2. Verificato e a posto (con la prova)

- Banner cookie non necessario nell'app: nessuno script di statistica o marketing, CSP live `script-src 'self'`. Memoria del browser solo tecnica (sessione Supabase, preferenze notifiche (il flag del tour guidato non si scrive più dal 21/12/2026), cache del service worker). Va comunque descritta nell'informativa.
- `lang` dinamico e `dir="rtl"` per l'arabo (`src/i18n/config.ts`), `index.html` `lang="it"`; manifest ora con `lang: "it"`.
- Fuoco visibile globale `:focus-visible` (8,56:1); `prefers-reduced-motion` rispettato; zoom non bloccato.
- Permessi chiesti solo al tocco: posizione ("Trova i supermercati vicini"), notifiche, fotocamera. `Permissions-Policy: camera=(self), microphone=(), geolocation=(self)`.
- Email di scadenza con link di disiscrizione e `List-Unsubscribe`; preferenza `email_scadenze` rispettata. Dal 21/12/2026 il lunedì al posto dell'email "tra 2 giorni" parte il riepilogo "cosa scade questa settimana" (stesso opt-out, stesso link; nessuna email se non c'è nulla in scadenza).
- Eliminazione account dall'app e pagina pubblica `/elimina-account`; esportazione CSV dei dati.
- Nessuna recensione, testimonianza, numero di utenti o "n.1" nell'app.
- "Risparmi il 33%" sull'annuale: 39,99 € contro 12 × 4,99 = 59,88 € → −33,2%: vero.
- Acquisto PRO nascosto nelle app Android TWA e iOS; disdetta dal portale Stripe ("Gestisci abbonamento").
- Attribuzione OpenStreetMap presente; loghi delle catene con fonte e licenza in `public/brands/CREDITS.md`.
- Scontrini letti dall'IA: ogni prodotto passa da una schermata di approvazione dell'utente.

## 3. DA VERIFICARE prima di continuare a vendere (in ordine di rischio)

1. **Chi vende il PRO** (persona fisica o attività con P.IVA), IVA, ricevute/fatture, dati del D.Lgs. 70/2003 nei Termini → commercialista. Su Stripe il nome pubblico al checkout è "Vincenzo Durante".
2. **Termini live** (https://frigoradar.it/termini, "23 agosto 2026"): citano solo 4,99 €/mese, niente piano annuale, niente identità del venditore, recesso, IVA, legge/foro; contatto `legal@frigoradar.app` su dominio **inesistente**. La bozza locale non pubblicata dice "il PRO non è ancora acquistabile": **falso, non pubblicarla così**. Testo da completare con segnaposto:
   `[NOME E COGNOME / RAGIONE SOCIALE] — [INDIRIZZO] — P.IVA [P.IVA] — email: [EMAIL FUNZIONANTE]`; prezzi 4,99 €/mese o 39,99 €/anno `[IVA inclusa — DA VERIFICARE]`; rinnovo automatico; disdetta da "Gestisci abbonamento"; recesso `[TESTO DA VERIFICARE CON UN LEGALE]`; legge e foro `[DA VERIFICARE]`.
3. **Diritto di recesso** per l'abbonamento (14 giorni, avvio immediato, rimborso): testo e accettazione da far validare a un legale. Accettazione dei Termini al checkout (`consent_collection: { terms_of_service: 'required' }` in `api/createCheckout.ts`) **non attivata**: richiede prima l'URL dei Termini in Stripe Dashboard → Dettagli pubblici, altrimenti il checkout va in errore.
4. **Informativa privacy** (landing): manca il titolare `[NOME/RAGIONE SOCIALE, INDIRIZZO, EMAIL]`, le basi giuridiche, il reclamo al Garante; mancano fornitori (Vercel, Pollinations, login Google/Apple), carte fedeltà, storico scontrini, modulo feedback, frigo condiviso, trasferimenti extra-UE, conservazione per ospiti e account inattivi. **Email delle scadenze** (giornaliera "tra 2 giorni" + riepilogo del lunedì, inviate con Brevo da `modulo@vincenzodurante.it`): va descritta come trattamento (finalità, base giuridica `[DA VERIFICARE: esecuzione del servizio o legittimo interesse]`, Brevo come responsabile, come disiscriversi). L'informativa sulla landing va aggiornata. "Open Food Facts: nessun dato personale" non è esatto (il browser invia l'IP). La frase della bozza "il telefono invia la posizione arrotondata" è falsa: arrotonda il server (`api/negoziVicini.ts`), il telefono invia coordinate esatte.
5. **Piano Gemini** (gratuito o a pagamento), paese di trattamento di foto e scontrini; valutare se inviare lo scontrino intero (può contenere numero carta fedeltà, cifre della carta di pagamento, farmaci).
6. **Età minima** (14 anni per i servizi online, maggiore età per pagare): non indicata.
7. Accordi art. 28 / DPA con Supabase, Vercel, Brevo, Google, Stripe; **region** del progetto Supabase.
8. ~~Google Fonts~~ **RISOLTO nell'app (20/12/2026, branch `restyle-bancarella`)**: font in locale (`public/fonts/`), nessuna richiesta a Google, domini tolti dalla CSP. **Resta da fare sulla landing**: l'informativa privacy non deve più citare Google Fonts tra i fornitori dell'app (la landing non è stata toccata).
9. **Fonte del fattore 0,45 kg CO₂/€** e applicabilità delle regole sulle asserzioni ambientali (dir. UE 2024/825): oggi è dichiarato come stima, senza fonte. Dal 21/12/2026 la scheda del risparmio (con la CO₂) la vedono tutti, non solo i PRO: la fonte serve di più.
10. Casella `privacy@frigoradar.it` (usata in `/elimina-account` e nei messaggi d'errore): il dominio ha MX IONOS, l'esistenza della casella non è verificata.
11. **Volantini**: legittimità della raccolta e ripubblicazione automatica dei prezzi (banche dati, termini dei siti) → legale.
12. **Pollinations**: sede, termini d'uso commerciale, conservazione dei prompt.
13. Rosso `#FF453A` sotto 4,5:1 sui pannelli (4,23 / 3,53): 15 usi da controllare caso per caso (correzione proposta `#FF7A70` sui pannelli).
14. **European Accessibility Act** (D.Lgs. 82/2022): servizio B2C con pagamento; esenzione microimprese per i servizi da verificare; se si applica serve la dichiarazione di accessibilità.
15. Conservazione degli account ospite e inattivi: definire un termine e scriverlo.
16. Testi delle schede Play e App Store (non nel repo): niente promesse non dimostrabili. Dal 20/12/2026 non esiste piu' il piano Free con crediti AI: vedi punto 17.

## 4. Requisiti di legge da segnalare (da verificare con un legale)

GDPR e Codice privacy · Codice del consumo (recesso, informazioni precontrattuali, rinnovo automatico) · D.Lgs. 70/2003 commercio elettronico · European Accessibility Act (D.Lgs. 82/2022) · AI Act (sotto) · L. 132/2025 sull'IA.

## 5. AI Act (Reg. UE 2024/1689)

> Date e obblighi da rileggere a ogni controllo: ci sono proposte UE di rinvio ("digital omnibus"), stato DA VERIFICARE al momento del deploy.

**Inventario**
| Sistema | Fornitore / modello | Cosa fa | Chi vede il risultato | Dati inviati |
|---|---|---|---|---|
| Lettura foto prodotto, scadenza, peso | Google Gemini (`lib/gemini.ts`, via `api/analyzeImage.ts`) | OCR + stima scadenza | l'utente e i membri del frigo condiviso | foto, lingua |
| Lettura scontrino | Gemini (`api/analyzeReceipt.ts`) | elenco prodotti | l'utente, con approvazione prodotto per prodotto | foto intera dello scontrino |
| Normalizzazione da barcode/testo | Gemini (`api/analyzeProduct.ts`) | nome, categoria, conservazione | l'utente | barcode/testo |
| "Chef AI" ricette | Gemini (`api/generateRecipe.ts`) | testo della ricetta | l'utente | nomi prodotti, quantità, scadenze, persone, lingua |
| Foto del piatto | Pollinations (`src/pages/AiRecipes.tsx`) | immagine generata | l'utente | titolo ricetta + IP dal browser |

- **Pratiche vietate (art. 5)**: nessuna. I "livelli" delle statistiche sono gamification sui propri dati.
- **Alto rischio (allegato III)**: no; le stime riguardano alimenti, non persone (valutazione non legale).
- **Trasparenza (art. 50)**: nessun chatbot; l'IA è dichiarata nell'interfaccia ("Chef AI", "Scan AI"). Immagine del piatto ora etichettata come generata con IA (corretto, riga 3). Se FrigoRadar è considerato *fornitore* di "Chef AI", l'obbligo di marcatura leggibile da macchina (art. 50.2) potrebbe riguardarlo: DA VERIFICARE con un legale.
- **Alfabetizzazione (art. 4)**: oggi solo il titolare usa l'IA per conto del servizio; se entrano collaboratori vanno istruiti.
- **Fornitori di IA nell'informativa**: Gemini senza paese né piano contrattuale, Pollinations non citato (DA VERIFICARE 4, 5, 12).
- **L. 132/2025**: settore non sanitario, non lavoro, non professioni regolamentate; impatto atteso basso, DA VERIFICARE.

## 6. Inventario (base del controllo)

**Risorse esterne**: Supabase, Vercel (hosting + `api/*`), Google Gemini (server), Open Food Facts (browser), Pollinations (browser), Stripe Checkout/Portal, Brevo (server), Overpass (server), siti delle catene per i volantini (server), Google Maps (solo link), cruscotto proprio (server), web push.
**Moduli**: accesso/registrazione (email e password, Google, Apple, passkey, ospite), prodotto, scontrino, carte fedeltà, lista spesa, frigo condiviso, profilo/preferenze, feedback (email facoltativa), scelta supermercati.
**Permessi**: fotocamera, posizione e notifiche, tutti solo al tocco.
**Pagine legali**: privacy e termini sulla landing, ora linkate dall'app; nessuna dichiarazione di accessibilità.

## 7. Prova gratuita e abbonamento (20/12/2026, branch `ai-solo-pro`)

**Condizioni nell'app (web app.frigoradar.it)**
- Nuovo account: 7 giorni di prova gratuita di tutta l'app **senza AI**, senza carta e senza addebito automatico a fine prova. Chi c'era gia' e non e' PRO: prova fino al 28/12/2026 (data fissa nello SQL).
- Le funzioni AI (foto prodotto, scontrino, lettura peso, ricerca prodotto, Chef AI) solo con PRO pagato: 4,99 €/mese o 39,99 €/anno, rinnovo automatico allo stesso prezzo, disdetta quando vuoi da "Gestisci abbonamento" (portale Stripe).
- Detto prima: nel benvenuto (ultima schermata, solo web) "7 giorni di prova gratuita, poi 4,99 €/mese o 39,99 €/anno, AI inclusa, nessun addebito automatico a fine prova"; durante la prova un promemoria "Prova gratuita: mancano N giorni"; nel Profilo lo stato dell'abbonamento.
- A prova finita senza PRO: schermata "La prova gratuita è finita" con cosa include, prezzi, rinnovo e disdetta, Termini e Privacy, "i tuoi dati restano salvati". **Nessun dato cancellato.** Restano raggiungibili Profilo (esportazione CSV, eliminazione account, lingua, notifiche) ed Esci; `/elimina-account` resta pubblica.
- App iOS e Android: nessun blocco e nessun invito all'acquisto (il PRO li' non si vende); AI nascosta a chi non e' PRO.
- Testi "gratis" riferiti all'AI tolti in 10 lingue.

**DA VERIFICARE / da fare**
17. **Termini e Privacy della landing** (`landing-page/pages/termini.js` e privacy, non toccati): oggi citano "piano Free con crediti AI settimanali e prova PRO di 7 giorni". Vanno riscritti: prova gratuita di 7 giorni dell'app web, senza AI e senza addebito; dopo la prova l'uso dell'app web richiede PRO; AI solo PRO; prezzi, rinnovo automatico, disdetta, recesso `[DA VERIFICARE CON UN LEGALE]`; cosa succede ai dati a prova finita (restano, si possono esportare o cancellare); nelle app iOS/Android l'app resta utilizzabile senza AI.
18. **Recesso e prova**: con prova senza carta il contratto a pagamento nasce al checkout; testo del recesso (14 giorni, avvio immediato del servizio) da validare. Valutare la conservazione degli account con prova scaduta e mai convertiti (termine da scrivere in privacy, vedi punto 15).
19. Schede App Store e Play: se citano AI o "gratis", allinearle (AI solo PRO, PRO acquistabile solo sul web finche' non c'e' l'acquisto in-app).
