import { useState, useEffect, useCallback, type CSSProperties } from 'react';
import { authHeaders, limiteRaggiunto, aiOccupata } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useInventoryStore } from '../store/inventoryStore';
import { useAuthStore } from '../store/authStore';
import { useDialogStore } from '../store/dialogStore';
import { Users, Clock, Flame, CheckCircle2, ChevronRight, Utensils, ChefHat, Loader2, Minus, Plus, Refrigerator, AlarmClock, Salad, CookingPot, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { inNativeApp } from '../lib/nativeApp';

// Ricette gratis a settimana per chi non e' PRO. Serve SOLO a mostrare il
// contatore: il limite vero lo applica consume_ai_credit nel database
// (supabase/migrations/20260922_tetto_giornaliero_ai.sql), che azzera il
// contatore il lunedi' (date_trunc('week') in UTC). Se cambia la', va cambiato qui.
const RICETTE_GRATIS = 1;

const lunediUTC = () => {
  const d = new Date();
  const indietro = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - indietro)).toISOString().slice(0, 10);
};

export default function AiRecipes() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { items, setPendingRecipe } = useInventoryStore();
  const { session } = useAuthStore();
  const { showDialog } = useDialogStore();
  // null = PRO, prova attiva o dato non disponibile: niente contatore
  const [restanti, setRestanti] = useState<number | null>(null);

  const caricaRestanti = useCallback(async () => {
    if (!session) return;
    const householdId = session.user.user_metadata?.family_id || session.user.id;
    const { data } = await supabase
      .from('households')
      .select('plan, trial_until, week_start, ai_recipes_week')
      .eq('id', householdId)
      .maybeSingle();
    const illimitato = !data || data.plan === 'pro' || (data.trial_until && new Date(data.trial_until) > new Date());
    setRestanti(illimitato ? null
      : data.week_start === lunediUTC() ? Math.max(0, RICETTE_GRATIS - data.ai_recipes_week) : RICETTE_GRATIS);
  }, [session]);

  // lo stato cambia dopo la risposta del database, non in modo sincrono
  // eslint-disable-next-line react/set-state-in-effect
  useEffect(() => { void caricaRestanti(); }, [caricaRestanti]);

  const [peopleCount, setPeopleCount] = useState(2);
  const [difficulty, setDifficulty] = useState<'FACILE' | 'MEDIO' | 'STELLATO'>('FACILE');
  const [priority, setPriority] = useState<'TUTTI' | 'IN_SCADENZA'>('IN_SCADENZA');
  const [loading, setLoading] = useState(false);
  const [recipe, setRecipe] = useState<any>(null);
  const [cooked, setCooked] = useState(false);
  const [fotoPiatto, setFotoPiatto] = useState<'carico' | 'pronta' | 'assente'>('carico');

  const generateRecipe = async () => {
    setLoading(true);
    setRecipe(null);
    setCooked(false);
    setFotoPiatto('carico');

    try {
      const payload = items.map(i => ({
        original_id: i.id,
        name: i.custom_name || t('recipes.product'),
        quantity: i.quantity,
        expiration_date: i.expiration_date
      }));

      const res = await fetch('/api/generateRecipe', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ items: payload, peopleCount, difficulty, priority, language: i18n.language })
      });

      if (await limiteRaggiunto(res)) return;
      if (await aiOccupata(res)) return;

      if (res.ok) {
        const data = await res.json();
        setRecipe(data);
      } else {
        const errData = await res.json().catch(() => null);
        console.error("API Error:", res.status, errData);
        showDialog({
          title: t('common.server_error'),
          message: t('common.server_error_msg', { status: res.status, error: errData?.error || '', details: errData?.details || '' }),
          type: 'danger',
          isAlert: true,
          confirmText: 'Ok'
        });
      }
    } catch (error) {
      console.error("Fetch Error:", error);
      showDialog({
        title: t('common.connection_error'),
        message: t('common.connection_error_msg'),
        type: 'danger',
        isAlert: true,
        confirmText: 'Ok'
      });
    } finally {
      setLoading(false);
      void caricaRestanti();
    }
  };

  const handleCookNow = () => {
    if (!recipe || !recipe.ingredients_used) return;
    setPendingRecipe(recipe);
    setCooked(true);
  };

  // Bancarella: scelta attiva = pesca pieno, le altre su fondo scuro
  const segStyle = (on: boolean): CSSProperties => ({
    flex: 1, minWidth: 0, minHeight: '44px', padding: '8px 6px', borderRadius: '12px', border: 'none',
    background: on ? 'var(--c-accent)' : 'transparent',
    color: on ? 'var(--c-accent-ink)' : 'var(--c-text)', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
    transition: 'background-color var(--dur-micro) ease-out'
  });

  return (
    <div style={{ padding: '20px', paddingBottom: 'var(--fab-space)', minHeight: '100%', color: 'var(--c-text)' }}>
      
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div style={{ background: 'var(--c-surface)', padding: '10px', borderRadius: '14px', color: 'var(--c-muted)', display: 'grid', flexShrink: 0 }}>
          <ChefHat size={24} aria-hidden="true" />
        </div>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: '2rem', lineHeight: 1.05, margin: '0 0 4px' }}>{t('recipes.title')}</h1>
          <p style={{ color: 'var(--c-muted)', fontSize: '0.95rem', margin: 0 }}>
            {t('recipes.subtitle')}
          </p>
        </div>
      </div>

      {/* INPUTS */}
      {!recipe && !loading && !cooked && (
        <div className="glass-panel" style={{ padding: '20px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '1.3rem' }}>{t('recipes.settings')}</h3>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--c-text)', fontWeight: 600 }}>
              <Users size={20} color="var(--c-muted)" aria-hidden="true" />
              <span>{t('recipes.people')}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--c-bar)', borderRadius: 'var(--radius-control)', padding: '2px' }}>
              <button onClick={() => setPeopleCount(Math.max(1, peopleCount - 1))} style={{ background: 'transparent', border: 'none', color: 'var(--c-text)', width: '44px', height: '44px', borderRadius: '14px', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Minus size={18} /></button>
              <span className="num" style={{ fontSize: '1.6rem', minWidth: '28px', textAlign: 'center' }}>{peopleCount}</span>
              <button onClick={() => setPeopleCount(peopleCount + 1)} style={{ background: 'transparent', border: 'none', color: 'var(--c-text)', width: '44px', height: '44px', borderRadius: '14px', display: 'grid', placeItems: 'center', cursor: 'pointer' }}><Plus size={18} /></button>
            </div>
          </div>

          {/* Priorità ingredienti */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', color: 'var(--c-muted)', fontSize: '0.9rem', fontWeight: 600 }}>{t('recipes.priority')}</label>
            <div style={{ display: 'flex', gap: '4px', background: 'var(--c-bar)', padding: '4px', borderRadius: 'var(--radius-control)' }}>
              <button 
                type="button" 
                onClick={() => setPriority('IN_SCADENZA')}
                aria-pressed={priority === 'IN_SCADENZA'}
                style={segStyle(priority === 'IN_SCADENZA')}
              >
                <AlarmClock size={16} aria-hidden="true" /> {t('recipes.priority_expiring')}
              </button>
              <button 
                type="button" 
                onClick={() => setPriority('TUTTI')}
                aria-pressed={priority === 'TUTTI'}
                style={segStyle(priority === 'TUTTI')}
              >
                <Refrigerator size={16} aria-hidden="true" /> {t('recipes.priority_all')}
              </button>
            </div>
          </div>

          {/* Livello Ricetta */}
          <div style={{ marginBottom: '32px' }}>
            <label style={{ display: 'block', marginBottom: '8px', color: 'var(--c-muted)', fontSize: '0.9rem', fontWeight: 600 }}>{t('recipes.level')}</label>
            <div style={{ display: 'flex', gap: '4px', background: 'var(--c-bar)', padding: '4px', borderRadius: 'var(--radius-control)' }}>
              <button 
                type="button" 
                onClick={() => setDifficulty('FACILE')}
                aria-pressed={difficulty === 'FACILE'}
                style={segStyle(difficulty === 'FACILE')}
              >
                <Salad size={16} aria-hidden="true" /> {t('recipes.level_easy')}
              </button>
              <button 
                type="button" 
                onClick={() => setDifficulty('MEDIO')}
                aria-pressed={difficulty === 'MEDIO'}
                style={segStyle(difficulty === 'MEDIO')}
              >
                <CookingPot size={16} aria-hidden="true" /> {t('recipes.level_medium')}
              </button>
              <button 
                type="button" 
                onClick={() => setDifficulty('STELLATO')}
                aria-pressed={difficulty === 'STELLATO'}
                style={segStyle(difficulty === 'STELLATO')}
              >
                <Star size={16} aria-hidden="true" /> {t('recipes.level_star')}
              </button>
            </div>
          </div>

          {restanti === 0 ? (
            // Credito della settimana finito: si spiega quando torna, il PRO e' solo un'opzione
            <div role="status" className="card-paper" style={{ padding: '16px', textAlign: 'center' }}>
              <p style={{ margin: '0 0 4px', fontWeight: 700 }}>{t('recipes.free_used')}</p>
              <p style={{ margin: 0, color: 'var(--c-card-muted)', fontSize: '0.9rem' }}>{t('recipes.free_used_sub')}</p>
              {!inNativeApp() && (
                <button
                  onClick={() => navigate('/pro')}
                  style={{ marginTop: '14px', minHeight: '44px', padding: '10px 18px', borderRadius: 'var(--radius-control)', border: '2px solid var(--c-card-ink)', background: 'transparent', color: 'var(--c-card-ink)', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  {t('recipes.free_pro')}
                </button>
              )}
            </div>
          ) : (
            <>
              <button
                onClick={generateRecipe}
                className="btn-primary"
                style={{ width: '100%', padding: '16px', fontSize: '1.1rem' }}
              >
                <Utensils size={20} aria-hidden="true" /> {t('recipes.generate')}
              </button>
              {restanti !== null && (
                <p style={{ margin: '10px 0 0', textAlign: 'center', color: 'var(--c-muted)', fontSize: '0.875rem' }}>
                  {t('recipes.free_left', { n: restanti })}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* LOADING */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '16px' }}>
          <Loader2 size={44} color="var(--c-accent)" className="animate-spin" aria-hidden="true" />
          <p style={{ color: 'var(--c-muted)', fontSize: '1.1rem' }}>{t('recipes.generating')}</p>
        </div>
      )}

      {/* RECIPE RESULT */}
      {recipe && !loading && !cooked && (
        <div style={{ animation: 'slideUp 0.4s ease' }}>
          <div style={{ background: 'var(--bg-panel)', borderRadius: '24px', overflow: 'hidden', border: '1px solid var(--border)', marginBottom: '24px' }}>
            
            {/* Foto del piatto. Prima lo spinner stava sotto l'immagine e non
                spariva mai: se la foto non arrivava (la CSP bloccava l'host)
                restava a girare per sempre sotto ogni ricetta. Ora i tre stati
                - carico, riuscita, fallita - sono uno solo e si escludono. */}
            {fotoPiatto !== 'assente' && (
              <div style={{ width: '100%', height: '220px', position: 'relative', background: 'var(--c-bg)' }}>
                {fotoPiatto === 'carico' && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--c-muted)' }}>
                    <Loader2 size={24} className="animate-spin" aria-hidden="true" />
                  </div>
                )}
                <img
                  src={`https://image.pollinations.ai/prompt/${encodeURIComponent(recipe.title + " professional food photography hyperrealistic restaurant plating 8k")}?width=800&height=500&nologo=true`}
                  alt={recipe.title}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'relative', zIndex: 2, opacity: fotoPiatto === 'pronta' ? 1 : 0, transition: 'opacity 0.4s' }}
                  onLoad={() => setFotoPiatto('pronta')}
                  onError={() => setFotoPiatto('assente')}
                />
                {/* AI Act art. 50: l'immagine e' sintetica, va detto */}
                {fotoPiatto === 'pronta' && (
                  <span style={{ position: 'absolute', right: 8, bottom: 8, zIndex: 3, fontSize: '0.8125rem', fontWeight: 600, background: 'var(--c-bar)', color: 'var(--c-text)', padding: '4px 10px', borderRadius: 'var(--radius-pill)' }}>
                    {t('recipes.ai_image')}
                  </span>
                )}
              </div>
            )}

            <div style={{ padding: '20px', borderBottom: '1px solid var(--c-rule)', background: 'var(--c-surface)' }}>
              <h2 style={{ margin: '0 0 12px 0', fontSize: '1.75rem', lineHeight: 1.1, color: 'var(--c-text)' }}>{recipe.title}</h2>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--c-muted)', fontSize: '0.9rem', fontWeight: 600 }}>
                  <Clock size={16} aria-hidden="true" /> {recipe.prep_time_minutes} min
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--c-muted)', fontSize: '0.9rem', fontWeight: 600 }}>
                  <Flame size={16} aria-hidden="true" /> {recipe.difficulty}
                </div>
              </div>
            </div>

            <div style={{ padding: '20px' }}>
              <h4 style={{ color: 'var(--c-muted)', marginBottom: '12px' }}>{t('recipes.from_fridge')}</h4>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px 0' }}>
                {recipe.ingredients_used.map((ing: any, i: number) => (
                  <li key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px dashed var(--c-rule)' }}>
                    <span>{ing.name}</span>
                    <span style={{ color: 'var(--c-muted)', fontWeight: 700, whiteSpace: 'nowrap', marginLeft: '12px' }}>- {ing.quantity_deducted} {ing.unit}</span>
                  </li>
                ))}
              </ul>

              <h4 style={{ color: 'var(--c-muted)', marginBottom: '12px' }}>{t('recipes.to_buy')}</h4>
              <p style={{ fontSize: '0.9rem', color: 'var(--c-text)', marginBottom: '24px' }}>
                {recipe.extra_ingredients_needed.join(', ')}
              </p>

              <h4 style={{ color: 'var(--c-muted)', marginBottom: '12px' }}>{t('recipes.steps')}</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {recipe.steps.map((step: string, i: number) => (
                  <div key={i} style={{ display: 'flex', gap: '12px' }}>
                    <div style={{ 
                      width: '28px', height: '28px', borderRadius: '50%', background: 'var(--c-bar)',
                      color: 'var(--c-text)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.875rem', fontFamily: 'var(--font-display)', fontWeight: 800, flexShrink: 0
                    }}>{i + 1}</div>
                    <p style={{ margin: 0, fontSize: '0.95rem', lineHeight: 1.5 }}>{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button 
            onClick={handleCookNow}
            className="btn-primary"
            style={{ width: '100%', padding: '16px', fontSize: '1.1rem' }}
          >
            <CheckCircle2 size={20} aria-hidden="true" /> {t('recipes.cook_now')}
          </button>
        </div>
      )}

      {/* SUCCESS */}
      {cooked && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '16px', animation: 'slideUp 0.4s ease' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'var(--c-bar)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={48} color="var(--c-brand)" aria-hidden="true" />
          </div>
          <h2 style={{ margin: 0 }}>{t('recipes.enjoy')}</h2>
          <p style={{ color: 'var(--c-muted)', textAlign: 'center' }}>{t('recipes.enjoy_sub')}</p>
          <button 
            onClick={() => { setRecipe(null); setCooked(false); }}
            className="btn-secondary" style={{ marginTop: '24px' }}
          >
            {t('recipes.another')} <ChevronRight size={16} />
          </button>
        </div>
      )}

    </div>
  );
}
