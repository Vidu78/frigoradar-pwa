import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';

// Gli endpoint AI costano soldi veri a ogni chiamata: nessuno entra senza sessione.
// Niente header CORS: la PWA e le function stanno sullo stesso dominio Vercel,
// quindi le richieste sono same-origin e un Allow-Origin aperto servirebbe solo
// a farsi svuotare la quota Gemini da fuori.

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

// ponytail: limite fisso, Vercel taglia comunque a 4.5MB; se servira' un tetto
// per piano, il posto giusto e' households.plan.
const MAX_BODY_BYTES = 4_000_000;

type Credito = 'scan' | 'recipe' | 'nessuno';

// Gli ospiti (utenti anonimi) usano l'app ma non cio' che costa o identifica:
// AI e acquisto PRO chiedono un account gratuito. Solo deleteAccount li ammette.
export async function guard(req: VercelRequest, res: VercelResponse, ospiteAmmesso = false) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return null;
  }

  const size = Number(req.headers['content-length'] || 0);
  if (size > MAX_BODY_BYTES) {
    res.status(413).json({ error: 'Immagine troppo grande.' });
    return null;
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('Config Supabase mancante nelle env della function.');
    res.status(500).json({ error: 'Configurazione server mancante.' });
    return null;
  }

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) {
    res.status(401).json({ error: 'Non autenticato.' });
    return null;
  }

  // Il client parla col DB come l'utente: le policy valgono anche qui.
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: 'Sessione non valida.' });
    return null;
  }

  if (data.user.is_anonymous && !ospiteAmmesso) {
    // 402 come i crediti finiti: il client lo gestisce in limiteRaggiunto()
    res.status(402).json({ error: 'Serve un account gratuito.', reason: 'account' });
    return null;
  }

  return data.user;
}

// Va chiamata DOPO aver validato il corpo della richiesta: una foto mancante
// o un JSON storto non deve costare un credito all'utente.
export async function consumaCredito(
  req: VercelRequest,
  res: VercelResponse,
  credito: Exclude<Credito, 'nessuno'>
): Promise<boolean> {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  // Il conteggio sta nel database, non nel client: e' l'unico posto che
  // l'utente non puo' riscrivere. La funzione azzera da sola a inizio settimana.
  const { data: esito, error: erroreCredito } = await supabase.rpc('consume_ai_credit', {
    kind: credito,
  });

  if (erroreCredito) {
    console.error('consume_ai_credit:', erroreCredito);
    res.status(500).json({ error: 'Impossibile verificare il piano.' });
    return false;
  }

  if (!esito?.allowed) {
    // 402 = serve il piano PRO. Il client mostra il paywall, non un errore.
    res.status(402).json({
      error: credito === 'recipe'
        ? 'Hai usato la ricetta AI di questa settimana.'
        : 'Hai usato le scansioni AI di questa settimana.',
      reason: esito?.reason ?? 'quota',
      limit: esito?.limit ?? null,
      resets_at: esito?.resets_at ?? null,
    });
    return false;
  }

  return true;
}

// Da chiamare quando Gemini fallisce DOPO il consumo: il credito non deve
// bruciarsi per un 503 di Google. Se la RPC manca o fallisce, lo si logga e
// basta: meglio un credito perso che un 500 in piu'.
// Solo il server rimborsa (service role): se la RPC fosse aperta agli utenti,
// la chiamerebbero a mano e avrebbero AI illimitata.
export async function rimborsaCredito(
  utente: { id: string; user_metadata?: Record<string, any> },
  credito: Exclude<Credito, 'nessuno'>
) {
  const chiave = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!chiave) return console.error('refund_ai_credit: manca SUPABASE_SERVICE_ROLE_KEY');
  const admin = createClient(SUPABASE_URL, chiave, { auth: { persistSession: false } });
  const { error } = await admin.rpc('refund_ai_credit_server', {
    p_user: utente.id,
    p_family: utente.user_metadata?.family_id ?? null,
    kind: credito,
  });
  if (error) console.error('refund_ai_credit:', error);
}

// analyzeProduct non usa i crediti settimanali (e' solo testo), ma ha un tetto
// giornaliero: senza, un account gratuito chiama Gemini all'infinito.
export async function consumaRicerca(req: VercelRequest, res: VercelResponse): Promise<boolean> {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: permesso, error } = await supabase.rpc('consume_ai_lookup');
  // PGRST202 = funzione non ancora creata (SQL 20261220 non lanciato): passa come prima.
  if (error?.code === 'PGRST202') return true;
  if (error || !permesso) {
    if (error) console.error('consume_ai_lookup:', error);
    res.status(429).json({ error: 'Troppe ricerche oggi, riprova domani.', reason: 'daily_cap' });
    return false;
  }
  return true;
}
