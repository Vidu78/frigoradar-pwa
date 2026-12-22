import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { segnala } from '../lib/segnala.js';
import { avvisoPagamento } from '../lib/avvisoPagamento.js';

// Il piano lo decide solo questo file, e solo dopo aver verificato la firma di
// Stripe: e' l'unico punto autorizzato a scrivere households.plan.
export const config = { api: { bodyParser: false } };

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function corpoGrezzo(req: VercelRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pezzi: Buffer[] = [];
    req.on('data', (c) => pezzi.push(Buffer.from(c)));
    req.on('end', () => resolve(Buffer.concat(pezzi)));
    req.on('error', reject);
  });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const chiave = process.env.STRIPE_SECRET_KEY;
  const segretoWebhook = process.env.STRIPE_WEBHOOK_SECRET;
  if (!chiave || !segretoWebhook || !SERVICE_KEY) {
    console.error('Webhook non configurato: mancano chiavi Stripe o service role Supabase');
    return res.status(503).json({ error: 'Non configurato.' });
  }

  const stripe = new Stripe(chiave);
  const firma = req.headers['stripe-signature'];

  let evento: Stripe.Event;
  try {
    const grezzo = await corpoGrezzo(req);
    evento = stripe.webhooks.constructEvent(grezzo, String(firma), segretoWebhook);
  } catch (errore: any) {
    // Firma non valida: qualcuno sta provando a regalarsi il PRO.
    console.error('Firma webhook non valida:', errore.message);
    return res.status(400).json({ error: 'Firma non valida.' });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  const aggiorna = async (householdId: string, campi: Record<string, unknown>) => {
    const { error } = await supabase.from('households').update(campi).eq('id', householdId);
    if (error) {
      console.error('Aggiornamento household fallito:', error);
      // Qualcuno ha pagato (o disdetto) e il piano non si e' aggiornato: va saputo subito.
      await segnala({ tipo: 'errore', dove: 'pagamenti', messaggio: `household ${householdId}: piano non aggiornato (${error.message})` });
      // -> 500: Stripe riprova per 3 giorni invece di dare l'evento per consegnato.
      throw error;
    }
  };

  // Stripe non garantisce l'ordine e ripete gli eventi falliti: un evento
  // vecchio non deve rimettere free chi ha un altro abbonamento attivo.
  const haAltroAttivo = async (cliente: string | Stripe.Customer | Stripe.DeletedCustomer) => {
    const id = typeof cliente === 'string' ? cliente : cliente.id;
    const attivi = await stripe.subscriptions.list({ customer: id, status: 'active', limit: 1 });
    return attivi.data.length > 0;
  };

  try {
    switch (evento.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = evento.data.object as Stripe.Checkout.Session;
        const householdId = s.metadata?.household_id;
        // Con metodi di pagamento asincroni (SEPA) 'unpaid' = soldi non ancora
        // arrivati: il PRO parte con async_payment_succeeded.
        if (householdId && s.payment_status !== 'unpaid') {
          await aggiorna(householdId, {
            plan: 'pro',
            pro_since: new Date().toISOString(),
            stripe_customer_id: typeof s.customer === 'string' ? s.customer : null,
          });
          await avvisoPagamento({
            tipo: 'nuovo',
            canale: 'Stripe',
            importo: s.amount_total != null ? `${(s.amount_total / 100).toFixed(2).replace('.', ',')} ${(s.currency ?? '').toUpperCase()}` : undefined,
            prova: !s.livemode,
            famiglia: householdId,
          });
        }
        break;
      }

      case 'customer.subscription.updated': {
        // Lo stato si rilegge da Stripe: l'evento puo' essere vecchio.
        const sub = await stripe.subscriptions.retrieve((evento.data.object as Stripe.Subscription).id);
        const householdId = sub.metadata?.household_id;
        // 'active' e 'trialing' valgono PRO; tutto il resto (past_due, unpaid,
        // canceled) torna free: chi non paga non resta dentro.
        const attivo = sub.status === 'active' || sub.status === 'trialing' || (await haAltroAttivo(sub.customer));
        if (householdId) await aggiorna(householdId, { plan: attivo ? 'pro' : 'free' });
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = evento.data.object as Stripe.Subscription;
        const householdId = sub.metadata?.household_id;
        if (householdId && !(await haAltroAttivo(sub.customer))) await aggiorna(householdId, { plan: 'free' });
        break;
      }
    }

    return res.status(200).json({ received: true });
  } catch (errore: any) {
    console.error('Webhook Stripe:', errore);
    return res.status(500).json({ error: 'Errore interno.' });
  }
}
