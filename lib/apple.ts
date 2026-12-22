import apple from '@apple/app-store-server-library';
import { createClient } from '@supabase/supabase-js';
import { segnala } from './segnala.js';

// Abbonamenti PRO comprati nell'app iOS. Qui si verifica la firma di Apple
// (catena fino ad Apple Root CA G3, scaricata da apple.com/certificateauthority,
// SHA-256 63:34:3A:BF:...:91:79) e si scrive households.plan: come stripeWebhook,
// nessun altro punto puo' regalare il PRO.
const { SignedDataVerifier, Environment } = apple as any;

const ROOT_G3 = Buffer.from('MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA==', 'base64');
const BUNDLE_ID = 'it.frigoradar.app';
const APP_APPLE_ID = 6817037837;
export const PRODOTTI = ['it.frigoradar.app.pro.monthly', 'it.frigoradar.app.pro.yearly'];

const verificatori = [
  new SignedDataVerifier([ROOT_G3], true, Environment.PRODUCTION, BUNDLE_ID, APP_APPLE_ID),
  // Sandbox: TestFlight, tester e la revisione Apple comprano qui
  new SignedDataVerifier([ROOT_G3], true, Environment.SANDBOX, BUNDLE_ID),
];

async function primoValido<T>(fn: (v: any) => Promise<T>): Promise<T> {
  let errore: unknown;
  for (const v of verificatori) {
    try {
      return await fn(v);
    } catch (e) {
      errore = e;
    }
  }
  throw errore;
}

export const decodificaTransazione = (jws: string) => primoValido<Transazione>((v) => v.verifyAndDecodeTransaction(jws));
export const decodificaNotifica = (payload: string) => primoValido<any>((v) => v.verifyAndDecodeNotification(payload));

export type Transazione = {
  appAccountToken?: string;
  productId?: string;
  originalTransactionId?: string;
  expiresDate?: number;
  revocationDate?: number;
};

// Applica una transazione verificata alla famiglia indicata da appAccountToken.
// Le notifiche Apple possono arrivare in disordine e ripetute: vince quella con
// la scadenza piu' lontana, e un abbonamento Apple scaduto rimette free solo se
// il PRO di quella famiglia veniva da Apple (non tocca chi paga con Stripe).
export async function applica(t: Transazione, householdAtteso?: string): Promise<'pro' | 'free' | 'ignorata'> {
  const householdId = t.appAccountToken?.toLowerCase();
  if (!householdId || !t.productId || !PRODOTTI.includes(t.productId)) return 'ignorata';
  if (householdAtteso && householdAtteso.toLowerCase() !== householdId) return 'ignorata';

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const supabase = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  const { data: h, error: e1 } = await supabase
    .from('households')
    .select('id, plan, apple_original_transaction_id, apple_expires_at')
    .eq('id', householdId)
    .maybeSingle();
  if (e1) throw e1;
  if (!h) return 'ignorata';

  const scade = t.expiresDate ?? 0;
  const revocata = !!t.revocationDate;
  const daApple = h.apple_original_transaction_id === t.originalTransactionId;
  const vecchia = daApple && !revocata && h.apple_expires_at && Date.parse(h.apple_expires_at) > scade;
  if (vecchia) return 'ignorata';

  const attiva = !revocata && scade > Date.now();
  if (!attiva && !daApple) return 'ignorata';

  const campi: Record<string, unknown> = {
    plan: attiva ? 'pro' : 'free',
    apple_original_transaction_id: t.originalTransactionId,
    apple_expires_at: new Date(scade).toISOString(),
  };
  if (attiva && h.plan !== 'pro') campi.pro_since = new Date().toISOString();

  const { error: e2 } = await supabase.from('households').update(campi).eq('id', householdId);
  if (e2) {
    await segnala({ tipo: 'errore', dove: 'pagamenti', messaggio: `Apple, household ${householdId}: piano non aggiornato (${e2.message})` });
    throw e2;
  }
  return attiva ? 'pro' : 'free';
}
