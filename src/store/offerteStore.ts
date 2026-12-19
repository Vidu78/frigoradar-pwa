import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { useAuthStore } from './authStore';
import type { Offerta } from '../utils/offerte';

export interface Supermercati { catene: string[]; prima: string | null }

interface OfferteState {
  offerte: Offerta[];
  caricate: boolean;
  scelta: () => Supermercati;
  salvaScelta: (s: Supermercati) => Promise<void>;
  carica: () => Promise<void>;
}

// La scelta dei supermercati sta in user_metadata come le altre preferenze
// dell'onboarding: e' dell'utente, non della famiglia.
export const useOfferteStore = create<OfferteState>((set, get) => ({
  offerte: [],
  caricate: false,

  scelta: () => {
    const s = useAuthStore.getState().session?.user?.user_metadata?.supermercati;
    return { catene: Array.isArray(s?.catene) ? s.catene : [], prima: s?.prima ?? null };
  },

  salvaScelta: async (s) => {
    const { error } = await supabase.auth.updateUser({ data: { supermercati: s } });
    if (error) throw error;
    await get().carica();
  },

  // Solo le offerte ancora valide (lo filtra gia' la policy) delle catene scelte.
  // ponytail: tutte in una volta, poche migliaia di righe al massimo; se crescono
  // si filtra per nome lato DB.
  carica: async () => {
    const { catene } = get().scelta();
    if (!catene.length) { set({ offerte: [], caricate: true }); return; }
    const { data, error } = await supabase
      .from('offerte')
      .select('id,catena,nome,formato,prezzo,prezzo_pieno,valida_dal,valida_al')
      .in('catena', catene)
      .order('prezzo')
      .limit(5000);
    if (error) console.error('offerte:', error.message);
    set({ offerte: (data as Offerta[]) || [], caricate: true });
  },
}));
