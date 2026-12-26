import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import type { Session } from '@supabase/supabase-js';

interface AuthState {
  session: Session | null;
  isPro: boolean;
  // Fine della prova (households.trial_until). planLoaded = piano letto dal DB:
  // finche' e' false non si blocca niente (niente paywall che lampeggia, offline).
  trialUntil: string | null;
  planLoaded: boolean;
  hasCompletedOnboarding: boolean;
  preferences: any;
  stats: { saved: number; wasted: number };
  loading: boolean;
  initialize: () => void;
  signOut: () => Promise<void>;
  refreshPlan: () => Promise<boolean>;
  updateStats: (type: 'SAVED' | 'WASTED', amount: number) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  completeOnboarding: (prefs: any) => Promise<void>;
}

// Il piano vive su households.plan, scrivibile solo dal service role, e cosi'
// la prova (trial_until): mai da localStorage. Prima stava in user_metadata,
// cioe' l'utente poteva farsi PRO da solo.
// Conta la household di famiglia se ne fai parte (le policy fanno leggere solo
// ai membri), altrimenti la tua: come consume_ai_credit nel database.
type Piano = { isPro: boolean; trialUntil: string | null; planLoaded: boolean };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const loadPlan = async (session: Session | null): Promise<Piano | null> => {
  if (!session) return { isPro: false, trialUntil: null, planLoaded: false };
  const mio = session.user.id;
  const famiglia = String(session.user.user_metadata?.family_id ?? '');
  const ids = UUID.test(famiglia) && famiglia !== mio ? [famiglia, mio] : [mio];
  const { data, error } = await supabase
    .from('households')
    .select('id, plan, trial_until')
    .in('id', ids);
  // Rete giu' o errore: si tiene cio' che si sapeva (all'avvio: niente blocco).
  if (error || !data) return null;
  const riga = data.find((r) => r.id === famiglia) ?? data.find((r) => r.id === mio);
  return { isPro: riga?.plan === 'pro', trialUntil: riga?.trial_until ?? null, planLoaded: true };
};

// Prova e blocco dell'app web. Il blocco vale solo fuori dalle app degli store
// (vedi nienteAcquisto in lib/nativeApp.ts): li' il PRO non si puo' comprare.
export function statoPiano(st: Pick<AuthState, 'isPro' | 'trialUntil' | 'planLoaded'>, adesso = Date.now()) {
  const fine = st.trialUntil ? Date.parse(st.trialUntil) : NaN;
  const inProva = !st.isPro && fine > adesso;
  return {
    inProva,
    giorniProva: inProva ? Math.ceil((fine - adesso) / 864e5) : 0,
    scaduto: st.planLoaded && !st.isPro && !inProva,
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  isPro: false,
  trialUntil: null,
  planLoaded: false,
  hasCompletedOnboarding: false,
  preferences: null,
  stats: { saved: 0, wasted: 0 },
  loading: true,
  initialize: () => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      set({ 
        session, 
        isPro: false,
        planLoaded: false,
        hasCompletedOnboarding: session?.user?.user_metadata?.has_completed_onboarding === true,
        preferences: session?.user?.user_metadata?.onboarding_preferences || null,
        stats: {
          saved: session?.user?.user_metadata?.stats_saved || 0,
          wasted: session?.user?.user_metadata?.stats_wasted || 0,
        },
        loading: false 
      });
      void loadPlan(session).then((piano) => piano && set(piano));
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      if (session && !session.user.is_anonymous) {
        try { localStorage.setItem('frigoradar_conosciuto', '1'); } catch { /* memoria bloccata */ }
      }
      set({
        session,
        // Stesso utente (es. preferenze salvate): il piano non cambia, niente lucchetto che lampeggia
        ...(get().session?.user?.id === session?.user?.id
          ? {}
          : { isPro: false, trialUntil: null, planLoaded: false }),
        hasCompletedOnboarding: session?.user?.user_metadata?.has_completed_onboarding === true,
        preferences: session?.user?.user_metadata?.onboarding_preferences || null,
        stats: {
          saved: session?.user?.user_metadata?.stats_saved || 0,
          wasted: session?.user?.user_metadata?.stats_wasted || 0,
        },
        loading: false 
      });
      void loadPlan(session).then((piano) => piano && set(piano));
    });
  },
  refreshPlan: async () => {
    const { session } = get();
    const piano = await loadPlan(session);
    if (piano) set(piano);
    return piano ? piano.isPro : get().isPro;
  },
  signOut: async () => {
    // signOut notifica onAuthStateChange con session=null → ProtectedRoute redirige a /auth
    await supabase.auth.signOut();
    // La cache offline del SW (sw.ts) tiene l'ultimo inventario visto: non deve
    // sopravvivere a un cambio di account sullo stesso telefono.
    if ('caches' in window) {
      await caches.delete('frigoradar-data').catch(() => {});
    }
  },
  updateStats: async (type, amount) => {
    const { session, stats } = get();
    if (!session) return;

    const newStats = { ...stats };
    if (type === 'SAVED') newStats.saved += amount;
    if (type === 'WASTED') newStats.wasted += amount;

    const { error } = await supabase.auth.updateUser({
      data: { 
        stats_saved: newStats.saved,
        stats_wasted: newStats.wasted 
      }
    });

    if (error) {
      console.error("Error updating stats:", error);
      return;
    }

    set({ stats: newStats });
  },
  signInWithGoogle: async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });
    if (error) throw error;
  },
  completeOnboarding: async (prefs: any) => {
    const { session } = get();
    if (!session) return;
    
    const { error } = await supabase.auth.updateUser({
      data: { 
        has_completed_onboarding: true,
        onboarding_preferences: prefs
      }
    });
    
    if (error) throw error;
    set({ hasCompletedOnboarding: true, preferences: prefs });
  }
}));
