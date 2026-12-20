import { useState, useEffect } from 'react';
import { useDialog } from '../lib/useDialog';
import { authHeaders, limiteRaggiunto, aiOccupata, invitoPro } from '../lib/api';
import { nienteAcquisto } from '../lib/nativeApp';
import ProTag from './ProTag';
import { X, Calendar, Refrigerator, Box, Camera, Loader2, Weight, Search, AlertTriangle, Snowflake, PenLine, Broccoli, Apple, Banana, Carrot, Cherry, Citrus, Grape, Salad, LeafyGreen, Sprout } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { addDays, format } from 'date-fns';
import { useToastStore } from '../store/toastStore';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { useTranslation } from 'react-i18next';
import { categoryLabel, healthLabel } from '../utils/labels';

interface AddItemModalProps {
  initialData?: {
    name?: string;
    barcode?: string;
    location?: 'FRIDGE' | 'FREEZER' | 'PANTRY' | 'OTHER';
    days?: number;
    category?: string;
    health_score?: string;
    expiration_date?: string;
    quantity?: number;
    unit?: string;
    purchase_date?: string;
    imageUrl?: string;
    brand?: string;
    ingredients?: string;
    nutriscore?: string;
    nutritional_info?: any;
  } | null;
  initialInputMode?: 'manual' | 'photo';
  onSave: (data: any) => void;
  onClose: () => void;
}

const CATEGORIES = [
  'Carni e Salumi',
  'Verdure e Frutta',
  'Latticini e Uova',
  'Pesce e Frutti di Mare',
  'Pane e Pasta',
  'Conserve e Sughi',
  'Dolci e Snack',
  'Bevande',
  'Altro'
];

// Prodotti sfusi a peso con emoji e scadenza stimata in giorni
const PRODUCE_ITEMS = [
  { id: 'tomatoes', name: 'Pomodori', emoji: '🍅', days: 7 },
  { id: 'zucchini', name: 'Zucchine', emoji: '🥒', days: 7 },
  { id: 'peppers', name: 'Peperoni', emoji: '🫑', days: 10 },
  { id: 'cucumbers', name: 'Cetrioli', emoji: '🥒', days: 7 },
  { id: 'eggplants', name: 'Melanzane', emoji: '🍆', days: 7 },
  { id: 'lettuce', name: 'Insalata', emoji: '🥬', days: 4 },
  { id: 'spinach', name: 'Spinaci', emoji: '🌿', days: 4 },
  { id: 'broccoli', name: 'Broccoli', emoji: '🥦', days: 5 },
  { id: 'carrots', name: 'Carote', emoji: '🥕', days: 21 },
  { id: 'potatoes', name: 'Patate', emoji: '🥔', days: 30 },
  { id: 'onions', name: 'Cipolle', emoji: '🧅', days: 30 },
  { id: 'garlic', name: 'Aglio', emoji: '🧄', days: 30 },
  { id: 'peaches', name: 'Pesche', emoji: '🍑', days: 5 },
  { id: 'watermelon', name: 'Anguria', emoji: '🍉', days: 7 },
  { id: 'melon', name: 'Melone', emoji: '🍈', days: 5 },
  { id: 'blueberries', name: 'Mirtilli', emoji: '🫐', days: 4 },
  { id: 'strawberries', name: 'Fragole', emoji: '🍓', days: 4 },
  { id: 'grapes', name: 'Uva', emoji: '🍇', days: 7 },
  { id: 'cherries', name: 'Ciliegie', emoji: '🍒', days: 5 },
  { id: 'oranges', name: 'Arance', emoji: '🍊', days: 21 },
  { id: 'lemons', name: 'Limoni', emoji: '🍋', days: 21 },
  { id: 'apples', name: 'Mele', emoji: '🍎', days: 21 },
  { id: 'pears', name: 'Pere', emoji: '🍐', days: 14 },
  { id: 'kiwi', name: 'Kiwi', emoji: '🥝', days: 14 },
  { id: 'bananas', name: 'Banane', emoji: '🍌', days: 5 },
];

// Icona SVG per prodotto (l'emoji resta nei dati: finisce nel nome salvato).
// Chi non ha un'icona propria in lucide usa il germoglio generico.
const PRODUCE_ICONS: Record<string, LucideIcon> = {
  lettuce: Salad,
  spinach: LeafyGreen,
  broccoli: Broccoli,
  carrots: Carrot,
  grapes: Grape,
  cherries: Cherry,
  oranges: Citrus,
  lemons: Citrus,
  apples: Apple,
  bananas: Banana,
};
const produceIcon = (id: string): LucideIcon => PRODUCE_ICONS[id] || Sprout;

export default function AddItemModal({ initialData, initialInputMode, onSave, onClose }: AddItemModalProps) {
  const dialogo = useDialog(onClose);
  const { t, i18n } = useTranslation();
  const { showToast } = useToastStore();
  // Foto AI e lettura del peso sono solo PRO: sul web con l'invito al PRO,
  // nelle app degli store per chi non e' PRO non compaiono.
  const isPro = useAuthStore((st) => st.isPro);
  const aiNascosta = !isPro && nienteAcquisto();
  const [inputMode, setInputMode] = useState<'manual' | 'photo' | 'produce'>(
    initialInputMode === 'photo' && !useAuthStore.getState().isPro ? 'manual' : initialInputMode || 'manual'
  );
  
  // Produce mode state
  const [produceItem, setProduceItem] = useState<{ id: string; name: string; emoji: string; days: number } | null>(null);
  const [produceWeight, setProduceWeight] = useState<string>('');
  const [produceSearch, setProduceSearch] = useState('');
  const [produceWeightScanning, setProduceWeightScanning] = useState(false);
  const [name, setName] = useState(initialData?.name || '');
  const [category, setCategory] = useState(initialData?.category || 'Altro');
  const [scannedImageUrl, setScannedImageUrl] = useState<string | null>(initialData?.imageUrl || null);
  
  const [purchaseDate, setPurchaseDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [unit, setUnit] = useState(initialData?.unit || 'pz');
  const [isExpiryEdited, setIsExpiryEdited] = useState(false);
  // L'AI inventa una data quando non riesce a leggerla: va detto all'utente
  const [isExpiryEstimated, setIsExpiryEstimated] = useState(false);
  
  // Se l'AI ha rilevato una data esatta, usa quella. Altrimenti calcola oggi + days.
  const defaultExp = initialData?.expiration_date 
    ? initialData.expiration_date 
    : format(addDays(new Date(), initialData?.days || 7), 'yyyy-MM-dd');
    
  const [expiry, setExpiry] = useState(defaultExp);
  
  const [location, setLocation] = useState<'FRIDGE'|'FREEZER'|'PANTRY'|'OTHER'>(initialData?.location || 'FRIDGE');
  const [quantity, setQuantity] = useState(initialData?.quantity || 1);
  const [scanning, setScanning] = useState(false);

  // Calcolo automatico della durata di conservazione in frigorifero per Frutta e Verdura
  const getVegetableShelfLife = (productName: string): number => {
    const n = productName.toLowerCase();
    if (n.includes('carot') || n.includes('sedan') || n.includes('mela') || n.includes('per') || n.includes('aranc') || n.includes('limon') || n.includes('mandarin')) {
      return 21; // 3 settimane
    }
    if (n.includes('insalat') || n.includes('lattug') || n.includes('rucol') || n.includes('spinac') || n.includes('fragol') || n.includes('bosco') || n.includes('fungh')) {
      return 4; // 4 giorni (molto deperibili)
    }
    if (n.includes('pomodor') || n.includes('zucch') || n.includes('melanz') || n.includes('peperon') || n.includes('cetriol') || n.includes('asparag') || n.includes('pesc') || n.includes('albicoc')) {
      return 7; // 1 settimana
    }
    if (n.includes('patat') || n.includes('cipoll') || n.includes('aglio')) {
      return 30; // 30 giorni (principalmente dispensa)
    }
    return 7; // Default per frutta e verdura
  };

  // Effetto per aggiornare la scadenza se il prodotto è Frutta/Verdura e non è modificato a mano
  useEffect(() => {
    if (category === 'Verdure e Frutta' && name.trim().length > 2 && !isExpiryEdited) {
      const days = getVegetableShelfLife(name);
      const baseDate = purchaseDate ? new Date(purchaseDate) : new Date();
      const presumedExpiry = format(addDays(baseDate, days), 'yyyy-MM-dd');
      // eslint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect
      setExpiry(presumedExpiry);
    }
  }, [name, category, purchaseDate, isExpiryEdited]);

  const handlePhotoScanInModal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanning(true);
    
    // Funzione per comprimere l'immagine lato client prima dell'upload
    const compressImage = (fileToCompress: File): Promise<string> => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(fileToCompress);
        reader.onload = (event) => {
          const img = new Image();
          img.src = event.target?.result as string;
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 800;
            const MAX_HEIGHT = 800;
            let width = img.width;
            let height = img.height;

            if (width > height) {
              if (width > MAX_WIDTH) {
                height *= MAX_WIDTH / width;
                width = MAX_WIDTH;
              }
            } else {
              if (height > MAX_HEIGHT) {
                width *= MAX_HEIGHT / height;
                height = MAX_HEIGHT;
              }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(img, 0, 0, width, height);
            // Comprime in JPEG con qualità 60% per un caricamento molto più veloce
            resolve(canvas.toDataURL('image/jpeg', 0.6)); 
          };
          img.onerror = (err) => reject(err);
        };
        reader.onerror = (err) => reject(err);
      });
    };

    try {
      showToast(t('add_item.compressing', 'Comprimo la foto...'), "info");
      const base64String = await compressImage(file);
      
      // Funzione helper locale per Blob
      const dataURLtoBlob = (dataurl: string) => {
        var arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)?.[1],
            bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
        while(n--){
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], {type:mime});
      };

      showToast(t('add_item.uploading', 'Salvataggio foto in cloud...'), "info");
      try {
        const blob = dataURLtoBlob(base64String);
        // Prefisso household: la policy dello storage autorizza per cartella,
        // cosi' la foto la vede la famiglia e nessun altro.
        const session = useAuthStore.getState().session;
        const familyId = session?.user?.user_metadata?.family_id || session?.user?.id;
        const fileName = `${familyId}/${crypto.randomUUID()}.jpg`;
        const { data: uploadData, error: uploadError } = await supabase.storage.from('product_images').upload(fileName, blob, { contentType: 'image/jpeg', cacheControl: '3600' });
        
        if (!uploadError && uploadData) {
          setScannedImageUrl(fileName);
        }
      } catch (uploadEx) {
        console.warn("Upload immagine fallito:", uploadEx);
      }

      showToast(t('add_item.analyzing', 'Analisi in corso...'), "info");
      
      const res = await fetch('/api/analyzeImage', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ image: base64String, language: i18n.language })
      });

      if (await limiteRaggiunto(res)) return;
      if (await aiOccupata(res)) return;

      if (res.ok) {
        const aiData = await res.json();
        if (aiData.expiration_date) {
          setExpiry(aiData.expiration_date);
          setIsExpiryEstimated(aiData.date_source === 'stimata');
          showToast(t('add_item.ai_success', "Dati letti con successo dall'AI!"), "success");
        } else {
          showToast(t('add_item.ai_no_date', "Scadenza non trovata. Impostata scadenza stimata."), "info");
        }
        if (aiData.name) setName(aiData.name);
        if (aiData.storage_type) setLocation(aiData.storage_type);
        if (aiData.health_score && aiData.health_score !== 'Sconosciuto') {
          (window as any).__aiHealthScore = aiData.health_score;
        }
        if (aiData.category) {
          const normalized = aiData.category.toLowerCase();
          let matchedCat = 'Altro';
          if (normalized.includes('carn') || normalized.includes('meat')) matchedCat = 'Carni e Salumi';
          else if (normalized.includes('verdur') || normalized.includes('frutt') || normalized.includes('veg')) matchedCat = 'Verdure e Frutta';
          else if (normalized.includes('latt') || normalized.includes('uov') || normalized.includes('egg') || normalized.includes('dair')) matchedCat = 'Latticini e Uova';
          else if (normalized.includes('pesc') || normalized.includes('fish') || normalized.includes('sea')) matchedCat = 'Pesce e Frutti di Mare';
          else if (normalized.includes('pan') || normalized.includes('past') || normalized.includes('grain') || normalized.includes('cere')) matchedCat = 'Pane e Pasta';
          else if (normalized.includes('conserv') || normalized.includes('sug') || normalized.includes('sauce') || normalized.includes('can')) matchedCat = 'Conserve e Sughi';
          else if (normalized.includes('dolc') || normalized.includes('snack') || normalized.includes('sweet')) matchedCat = 'Dolci e Snack';
          else if (normalized.includes('bev') || normalized.includes('drink')) matchedCat = 'Bevande';
          setCategory(matchedCat);
        }
        if (aiData.brand) (window as any).__aiBrand = aiData.brand;
        if (aiData.ingredients) (window as any).__aiIngredients = aiData.ingredients;
        if (aiData.nutriscore) (window as any).__aiNutriscore = aiData.nutriscore;
        if (aiData.nutritional_info) (window as any).__aiNutritionalInfo = aiData.nutritional_info;
      } else {
        showToast(t('add_item.ai_error', "L'AI non è riuscita a leggere la foto. Prova con una foto più nitida."), "error");
      }
    } catch (error) {
      console.error("Errore analisi foto:", error);
      showToast(t('add_item.photo_error'), 'error');
    } finally {
      setScanning(false);
      e.target.value = '';
    }
  };

  // Handler per il salvataggio diretto dei prodotti a peso (modalità produce)
  const handleProduceSave = () => {
    if (!produceItem) { showToast(t('add_item.produce_select'), 'error'); return; }
    const wkg = parseFloat(produceWeight);
    if (!wkg || wkg <= 0) { showToast(t('add_item.produce_enter_weight'), 'error'); return; }
    const expiryDate = format(addDays(new Date(), produceItem.days), 'yyyy-MM-dd');
    onSave({
      custom_name: `${produceItem.emoji} ${t(`produce.${produceItem.id}`)}`,
      barcode: null,
      expiration_date: expiryDate,
      purchase_date: format(new Date(), 'yyyy-MM-dd'),
      location: 'FRIDGE',
      quantity: wkg,
      unit: 'kg',
      is_frozen: false,
      health_score: 'Sano',
      category: 'Verdure e Frutta',
      image_url: null,
      brand: null, ingredients: null, nutriscore: null, nutritional_info: null
    });
  };

  // Handler AI per lettura peso da etichetta banco
  const handleProduceWeightScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProduceWeightScanning(true);
    showToast(t('add_item.analyzing_weight'), 'info');
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.readAsDataURL(file);
        reader.onload = e => resolve(e.target?.result as string);
        reader.onerror = reject;
      });
      const res = await fetch('/api/analyzeImage', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ image: base64, mode: 'produce_weight', language: i18n.language })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.weight_kg) {
          setProduceWeight(String(data.weight_kg));
          if (data.produce_name && !produceItem) {
            const wanted = String(data.produce_name).toLowerCase();
            const match = PRODUCE_ITEMS.find(p => p.name.toLowerCase().includes(wanted) || t(`produce.${p.id}`).toLowerCase().includes(wanted));
            if (match) setProduceItem(match);
          }
          showToast(t('add_item.weight_read', { kg: data.weight_kg }), 'success');
        } else {
          showToast(t('add_item.weight_unreadable'), 'info');
        }
      }
    } catch { showToast(t('add_item.label_error'), 'error'); }
    finally { setProduceWeightScanning(false); e.target.value = ''; }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    onSave({
      custom_name: name,
      barcode: initialData?.barcode || null,
      expiration_date: expiry,
      purchase_date: purchaseDate,
      location: location,
      quantity: quantity,
      unit: unit,
      is_frozen: location === 'FREEZER',
      health_score: (window as any).__aiHealthScore || initialData?.health_score || null,
      category: category,
      image_url: scannedImageUrl || initialData?.imageUrl || null,
      brand: (window as any).__aiBrand || initialData?.brand || null,
      ingredients: (window as any).__aiIngredients || initialData?.ingredients || null,
      nutriscore: (window as any).__aiNutriscore || initialData?.nutriscore || null,
      nutritional_info: (window as any).__aiNutritionalInfo || initialData?.nutritional_info || null
    });
    delete (window as any).__aiHealthScore;
    delete (window as any).__aiBrand;
    delete (window as any).__aiIngredients;
    delete (window as any).__aiNutriscore;
    delete (window as any).__aiNutritionalInfo;
  };

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-aggiungi" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'var(--c-scrim)', zIndex: 1000,
      display: 'flex', alignItems: 'flex-end'
    }}>
      <div style={{
        background: 'var(--c-bg)',
        width: '100%',
        maxHeight: '90dvh',
        display: 'flex',
        flexDirection: 'column',
        borderTopLeftRadius: 'var(--radius-card)', borderTopRightRadius: 'var(--radius-card)',
        paddingTop: '24px',
        borderTop: '1px solid var(--c-rule)',
        boxShadow: 'var(--shadow-card)',
        animation: 'slideUp 0.25s ease-out'
      }}>

        {/* Header fisso (non scrolla) */}
        <div style={{ padding: '0 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 id="titolo-aggiungi" style={{ margin: 0, fontSize: '1.4rem', fontFamily: 'var(--font-display)', fontWeight: 800 }}>
              {initialData?.barcode ? t('add_item.title_confirm', 'Conferma Prodotto') : t('add_item.title_add', 'Aggiungi Prodotto')}
            </h3>
            <button aria-label={t('common.close')} onClick={onClose} className="icon-button">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Corpo scrollabile */}
        <div style={{ overflowY: 'auto', padding: '0 24px', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))' }}>


        {initialData?.category && (
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
            <div style={{ background: 'var(--c-bar)', padding: '4px 12px', borderRadius: 'var(--radius-pill)', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--c-muted)' }}>
              {categoryLabel(initialData.category, t)}
            </div>
            {initialData.health_score && initialData.health_score !== 'Sconosciuto' && (
              <div style={{
                background: 'var(--c-bar)',
                color: initialData.health_score === 'Sano' ? 'var(--c-brand)' : (initialData.health_score === 'Moderato' ? 'var(--c-muted)' : 'var(--c-text)'),
                padding: '4px 12px', borderRadius: 'var(--radius-pill)', fontSize: '0.8125rem', fontWeight: 700
              }}>
                {healthLabel(initialData.health_score, t)}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Toggle Modalità: Manuale / Foto AI / Prodotti a Peso */}
          <div>
            <div style={{ display: 'flex', gap: '4px', background: 'var(--c-bar)', padding: '4px', borderRadius: 'var(--radius-control)', marginBottom: '12px' }}>
              <button
                type="button"
                aria-pressed={inputMode === 'manual'}
                onClick={() => setInputMode('manual')}
                style={{
                  flex: 1, minHeight: '44px', padding: '8px 4px', borderRadius: '12px', border: 'none',
                  background: inputMode === 'manual' ? 'var(--c-accent)' : 'transparent',
                  color: inputMode === 'manual' ? 'var(--c-accent-ink)' : 'var(--c-muted)', fontWeight: 700, fontSize: '0.8125rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  transition: 'background-color var(--dur-micro) ease-out'
                }}
              >
                <PenLine size={16} aria-hidden="true" /> {t('add_item.mode_manual', 'Manuale')}
              </button>
              {!aiNascosta && <button
                type="button"
                aria-pressed={inputMode === 'photo'}
                onClick={() => { if (isPro) setInputMode('photo'); else void invitoPro(); }}
                style={{
                  flex: 1, minHeight: '44px', padding: '8px 4px', borderRadius: '12px', border: 'none',
                  background: inputMode === 'photo' ? 'var(--c-accent)' : 'transparent',
                  color: inputMode === 'photo' ? 'var(--c-accent-ink)' : 'var(--c-muted)', fontWeight: 700, fontSize: '0.8125rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  transition: 'background-color var(--dur-micro) ease-out'
                }}
              >
                <Camera size={16} aria-hidden="true" /> {t('add_item.mode_photo', 'Foto AI')}{!isPro && <ProTag />}
              </button>}
              <button
                type="button"
                aria-pressed={inputMode === 'produce'}
                onClick={() => setInputMode('produce')}
                style={{
                  flex: 1, minHeight: '44px', padding: '8px 4px', borderRadius: '12px', border: 'none',
                  background: inputMode === 'produce' ? 'var(--c-accent)' : 'transparent',
                  color: inputMode === 'produce' ? 'var(--c-accent-ink)' : 'var(--c-muted)', fontWeight: 700, fontSize: '0.8125rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  transition: 'background-color var(--dur-micro) ease-out'
                }}
              >
                <Broccoli size={16} aria-hidden="true" /> {t('add_item.mode_produce', 'A Peso')}
              </button>
            </div>
          </div>

          {inputMode === 'photo' && (
            <label 
              htmlFor="modal-photo-input-big"
              className="glass-panel"
              style={{
                padding: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px',
                cursor: 'pointer',
                background: 'var(--c-surface)',
                border: '1px dashed var(--c-field)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <input 
                type="file" 
                accept="image/*" 
                capture="environment" 
                id="modal-photo-input-big" 
                onChange={handlePhotoScanInModal}
                style={{ display: 'none' }}
                disabled={scanning}
              />
              <div style={{ background: 'var(--c-bar)', padding: '12px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center' }}>
                {scanning ? <Loader2 size={24} className="animate-spin" aria-hidden="true" /> : <Camera size={24} aria-hidden="true" />}
              </div>
              <span style={{ fontWeight: 700, color: 'var(--c-text)', fontSize: '0.95rem' }}>
                {scanning ? t('add_item.scanning', 'Lettura immagine in corso...') : t('add_item.photo_prompt', 'Scatta Foto alla Scadenza')}
              </span>
              <span style={{ color: 'var(--c-muted)', fontSize: '0.8125rem', textAlign: 'center' }}>
                {t('add_item.photo_sub', "L'AI estrarrà automaticamente la scadenza e compilerà i dati.")}
              </span>
            </label>
          )}

          {/* ===== MODALITÀ PRODUCE A PESO ===== */}
          {inputMode === 'produce' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              {/* Search bar prodotti */}
              <div style={{
                background: 'var(--c-bar)', border: '1px solid var(--c-field)',
                borderRadius: 'var(--radius-control)', padding: '2px 14px',
                display: 'flex', alignItems: 'center', gap: '10px'
              }}>
                <Search size={18} color="var(--c-muted)" aria-hidden="true" />
                <input
                  type="text"
                  aria-label={t('add_item.produce_search', 'Cerca frutto o verdura...')}
                  placeholder={t('add_item.produce_search', 'Cerca frutto o verdura...')}
                  value={produceSearch}
                  onChange={e => setProduceSearch(e.target.value)}
                  style={{ flex: 1, minHeight: '44px', background: 'transparent', border: 'none', color: 'var(--c-text)', fontSize: '1rem', padding: '10px 0' }}
                />
              </div>

              {/* Griglia prodotti */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
                {PRODUCE_ITEMS.filter(p =>
                  !produceSearch || p.name.toLowerCase().includes(produceSearch.toLowerCase()) || t(`produce.${p.id}`).toLowerCase().includes(produceSearch.toLowerCase())
                ).map(item => {
                  const isSel = produceItem?.name === item.name;
                  const Icona = produceIcon(item.id);
                  return (
                    <button
                      key={item.name}
                      type="button"
                      aria-pressed={isSel}
                      onClick={() => { setProduceItem(item); setProduceSearch(''); }}
                      style={{
                        minHeight: '72px', padding: '10px 4px', borderRadius: 'var(--radius-control)',
                        border: `1px solid ${isSel ? 'var(--c-accent)' : 'var(--c-rule)'}`,
                        background: isSel ? 'var(--c-accent)' : 'var(--c-surface)',
                        cursor: 'pointer', display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: '6px',
                        transition: 'background-color var(--dur-micro) ease-out'
                      }}
                    >
                      <Icona size={24} color={isSel ? 'var(--c-accent-ink)' : 'var(--c-text)'} aria-hidden="true" />
                      <span style={{ color: isSel ? 'var(--c-accent-ink)' : 'var(--c-text)', fontSize: '0.8125rem', fontWeight: 600, textAlign: 'center', lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                        {t(`produce.${item.id}`)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Peso selezionato */}
              {produceItem && (() => {
                const IconaSel = produceIcon(produceItem.id);
                return (
                <div style={{
                  background: 'var(--c-surface)',
                  borderRadius: 'var(--radius-card)', padding: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                    <div style={{ background: 'var(--c-bar)', width: '44px', height: '44px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                      <IconaSel size={22} aria-hidden="true" />
                    </div>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--c-text)', fontSize: '1.1rem' }}>{t(`produce.${produceItem.id}`)}</div>
                      <div style={{ color: 'var(--c-muted)', fontSize: '0.8125rem' }}>{t('add_item.estimated_expiry', { count: produceItem.days })}</div>
                    </div>
                  </div>

                  {/* Scan etichetta peso AI: solo PRO */}
                  {isPro ? (
                    <label htmlFor="produce-weight-scan" style={{
                      display: 'flex', alignItems: 'center', gap: '10px',
                      background: 'var(--c-bar)', border: '1px dashed var(--c-field)',
                      borderRadius: 'var(--radius-control)', padding: '12px', cursor: 'pointer', marginBottom: '10px'
                    }}>
                      <input type="file" accept="image/*" capture="environment" id="produce-weight-scan"
                        onChange={handleProduceWeightScan} style={{ display: 'none' }} disabled={produceWeightScanning} />
                      <div style={{ background: 'var(--c-surface)', width: '40px', height: '40px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                        {produceWeightScanning ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Camera size={18} aria-hidden="true" />}
                      </div>
                      <div>
                        <div style={{ color: 'var(--c-text)', fontWeight: 700, fontSize: '0.875rem' }}>
                          {produceWeightScanning ? t('add_item.scanning', 'Lettura...') : t('add_item.produce_scan_label', 'Fotografa etichetta del banco')}
                        </div>
                        <div style={{ color: 'var(--c-muted)', fontSize: '0.8125rem' }}>
                          {t('add_item.produce_scan_sub', "L'AI leggerà il peso automaticamente")}
                        </div>
                      </div>
                    </label>
                  ) : !aiNascosta && (
                    <button type="button" onClick={() => void invitoPro()} style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: '10px', font: 'inherit', textAlign: 'left',
                      background: 'var(--c-bar)', border: '1px dashed var(--c-field)',
                      borderRadius: 'var(--radius-control)', padding: '12px', cursor: 'pointer', marginBottom: '10px'
                    }}>
                      <div style={{ background: 'var(--c-surface)', width: '40px', height: '40px', borderRadius: '50%', color: 'var(--c-accent)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                        <Camera size={18} aria-hidden="true" />
                      </div>
                      <div style={{ color: 'var(--c-text)', fontWeight: 700, fontSize: '0.875rem' }}>
                        {t('add_item.produce_scan_label', 'Fotografa etichetta del banco')}<ProTag />
                      </div>
                    </button>
                  )}

                  {/* Input peso manuale */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      flex: 1, background: 'var(--c-bar)', border: `1px solid ${produceWeight ? 'var(--c-accent)' : 'var(--c-field)'}`,
                      borderRadius: 'var(--radius-control)', padding: '2px 14px', display: 'flex', alignItems: 'center', gap: '8px'
                    }}>
                      <Weight size={18} color={produceWeight ? 'var(--c-accent)' : 'var(--c-muted)'} aria-hidden="true" />
                      <input
                        type="number"
                        step="0.01"
                        aria-label={t('add_item.produce_weight', 'Peso')}
                        placeholder={t('add_item.produce_weight_placeholder', 'es. 0.550')}
                        value={produceWeight}
                        onChange={e => setProduceWeight(e.target.value)}
                        className="num"
                        style={{ flex: 1, minHeight: '44px', background: 'transparent', border: 'none', color: 'var(--c-text)', fontSize: '1.2rem', padding: '8px 0' }}
                      />
                    </div>
                    <div className="num" style={{ color: 'var(--c-muted)', fontSize: '1rem' }}>kg</div>
                  </div>
                </div>
                );
              })()}

              {/* Pulsante salva produce */}
              <button
                type="button"
                className="btn-primary"
                onClick={handleProduceSave}
                disabled={!produceItem || !produceWeight}
                style={{ width: '100%', fontWeight: 800 }}
              >
                <Broccoli size={18} aria-hidden="true" /> {t('add_item.produce_save', 'Aggiungi al Frigo')}
              </button>
            </div>
          )}

          {inputMode !== 'produce' && (
          <div>
            <label htmlFor="campo-name" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.name', 'Nome Prodotto')}</label>
            <input id="campo-name" 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              placeholder={t('add_item.name_placeholder', 'es. Latte Parzialmente Scremato')}
              autoFocus
              required
            />
          </div>
          )}

          {inputMode !== 'produce' && (
          <div>
            <label htmlFor="campo-category" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.category', 'Categoria')}</label>
            <select id="campo-category" 
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
              style={{ width: '100%', height: '48px', padding: '0 12px' }}
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat} style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}>{categoryLabel(cat, t)}</option>
              ))}
            </select>
          </div>
          )}

          {/* Data di Acquisto e Data di Scadenza — nascoste in produce mode */}
          {inputMode !== 'produce' && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <label htmlFor="campo-purchase_date" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.purchase_date', 'Data Acquisto')}</label>
              <div style={{ position: 'relative' }}>
                <Calendar size={18} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input id="campo-purchase_date" 
                  type="date" 
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="input-field"
                  style={{ paddingLeft: '34px', fontSize: '0.85rem' }}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="campo-expiry" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.expiry', 'Scadenza')}</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Calendar size={18} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input id="campo-expiry" 
                    type="date" 
                    value={expiry}
                    onChange={(e) => {
                      setExpiry(e.target.value);
                      setIsExpiryEdited(true);
                      setIsExpiryEstimated(false);
                    }}
                    className="input-field"
                    style={{ paddingLeft: '34px', fontSize: '0.85rem' }}
                    required
                  />
                </div>
                {isExpiryEstimated && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', marginTop: '6px', fontSize: '0.8125rem', color: 'var(--c-accent)', lineHeight: 1.35 }}>
                    <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '1px' }} aria-hidden="true" />
                    <span>{t('add_item.estimated_date_warning')}</span>
                  </div>
                )}
                
                {/* Pulsante Fotocamera per data AI: solo PRO */}
                {isPro ? (
                  <label 
                    htmlFor="modal-photo-input"
                    style={{
                      background: 'var(--c-bar)',
                      border: '1px solid var(--c-field)',
                      color: 'var(--c-accent)',
                      borderRadius: 'var(--radius-control)',
                      width: '48px',
                      minHeight: '48px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <input 
                      type="file" 
                      accept="image/*" 
                      capture="environment" 
                      id="modal-photo-input" 
                      onChange={handlePhotoScanInModal}
                      style={{ display: 'none' }}
                      disabled={scanning}
                    />
                    {scanning ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Camera size={18} aria-hidden="true" />}
                  </label>
                ) : !aiNascosta && (
                  <button type="button" onClick={() => void invitoPro()} aria-label={`${t('add_item.mode_photo', 'Foto AI')} (PRO)`} style={{
                    background: 'var(--c-bar)', border: '1px solid var(--c-field)', color: 'var(--c-muted)',
                    borderRadius: 'var(--radius-control)', width: '48px', minHeight: '48px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0
                  }}>
                    <Camera size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>}

          {/* Alert Scadenza Barcode */}
          {inputMode !== 'produce' && initialData?.barcode && (
            <div style={{
              background: 'var(--c-surface)',
              borderLeft: '4px solid var(--c-accent)',
              padding: '12px 16px',
              borderRadius: '0 var(--radius-control) var(--radius-control) 0',
              marginTop: '-4px',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start'
            }}>
              <div style={{ color: 'var(--c-accent)', marginTop: '2px' }}><Calendar size={20} aria-hidden="true" /></div>
              <div style={{ fontSize: '0.85rem', color: 'var(--c-text)', lineHeight: '1.4' }}>
                <strong style={{ color: 'var(--c-accent)', display: 'block', marginBottom: '2px' }}>{t('add_item.verify_expiry', 'Verifica la Scadenza')}</strong>
                {t('add_item.verify_expiry_desc', 'I codici a barre non contengono la data di scadenza esatta. Controllala sulla confezione.')}
              </div>
            </div>
          )}

          {/* Quantità e Unità di Misura — nascoste in produce mode */}
          {inputMode !== 'produce' && <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '16px' }}>
            <div>
              <label htmlFor="campo-quantity" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.quantity', 'Quantità')}</label>
              {unit === 'pz' ? (
                <div style={{ display: 'flex', alignItems: 'center', background: 'var(--c-bar)', borderRadius: 'var(--radius-control)', padding: '2px', border: '1px solid var(--c-field)' }}>
                  <button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} style={{ flex: 1, minHeight: '44px', padding: '10px', background: 'none', border: 'none', color: 'var(--c-text)', fontSize: '1.2rem', fontWeight: 700, cursor: 'pointer' }}>-</button>
                  <span className="num" style={{ fontSize: '1.2rem', padding: '0 10px', minWidth: '30px', textAlign: 'center' }}>{quantity}</span>
                  <button type="button" onClick={() => setQuantity(quantity + 1)} style={{ flex: 1, minHeight: '44px', padding: '10px', background: 'none', border: 'none', color: 'var(--c-text)', fontSize: '1.2rem', fontWeight: 700, cursor: 'pointer' }}>+</button>
                </div>
              ) : (
                <input id="campo-quantity" 
                  type="number" 
                  step={unit === 'kg' || unit === 'l' ? '0.1' : '1'}
                  value={quantity}
                  onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                  className="input-field"
                  placeholder="1.5"
                  style={{ textAlign: 'center', fontWeight: 700, height: '48px', width: '100%' }}
                  required
                />
              )}
            </div>

            <div>
              <label htmlFor="campo-unit" style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.unit', 'Unità')}</label>
              <select id="campo-unit" 
                value={unit}
                onChange={(e) => {
                  const newUnit = e.target.value;
                  setUnit(newUnit);
                  if (newUnit === 'pz') setQuantity(Math.round(quantity) || 1);
                  else if (newUnit === 'kg' && quantity === 1) setQuantity(0.5);
                }}
                className="input-field"
                style={{ width: '100%', height: '48px', padding: '0 12px' }}
              >
                <option value="pz" style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}>{t('add_item.unit_pz', 'Pezzi (pz)')}</option>
                <option value="kg" style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}>{t('add_item.unit_kg', 'Chili (kg)')}</option>
                <option value="g" style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}>{t('add_item.unit_g', 'Grammi (g)')}</option>
                <option value="l" style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}>{t('add_item.unit_l', 'Litri (l)')}</option>
              </select>
            </div>
          </div>}

          {inputMode !== 'produce' && <div>
            <label style={{ display: 'block', marginBottom: '12px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('add_item.location', 'Dove lo conservi?')}</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                aria-pressed={location === 'FRIDGE'}
                onClick={() => setLocation('FRIDGE')}
                style={{
                  minHeight: '72px', padding: '12px 8px', borderRadius: 'var(--radius-control)', border: '1px solid', cursor: 'pointer',
                  background: location === 'FRIDGE' ? 'var(--c-accent)' : 'var(--c-surface)',
                  borderColor: location === 'FRIDGE' ? 'var(--c-accent)' : 'var(--c-rule)',
                  color: location === 'FRIDGE' ? 'var(--c-accent-ink)' : 'var(--c-text)',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'background-color var(--dur-micro) ease-out'
                }}
              >
                <Refrigerator size={24} aria-hidden="true" />
                <span style={{ fontSize: '0.8125rem', fontWeight: 700 }}>{t('add_item.loc_fridge', 'Frigo')}</span>
              </button>

              <button
                type="button"
                aria-pressed={location === 'FREEZER'}
                onClick={() => setLocation('FREEZER')}
                style={{
                  minHeight: '72px', padding: '12px 8px', borderRadius: 'var(--radius-control)', border: '1px solid', cursor: 'pointer',
                  background: location === 'FREEZER' ? 'var(--c-accent)' : 'var(--c-surface)',
                  borderColor: location === 'FREEZER' ? 'var(--c-accent)' : 'var(--c-rule)',
                  color: location === 'FREEZER' ? 'var(--c-accent-ink)' : 'var(--c-text)',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'background-color var(--dur-micro) ease-out'
                }}
              >
                <Snowflake size={24} aria-hidden="true" />
                <span style={{ fontSize: '0.8125rem', fontWeight: 700 }}>{t('add_item.loc_freezer', 'Freezer')}</span>
              </button>

              <button
                type="button"
                aria-pressed={location === 'PANTRY'}
                onClick={() => setLocation('PANTRY')}
                style={{
                  minHeight: '72px', padding: '12px 8px', borderRadius: 'var(--radius-control)', border: '1px solid', cursor: 'pointer',
                  background: location === 'PANTRY' ? 'var(--c-accent)' : 'var(--c-surface)',
                  borderColor: location === 'PANTRY' ? 'var(--c-accent)' : 'var(--c-rule)',
                  color: location === 'PANTRY' ? 'var(--c-accent-ink)' : 'var(--c-text)',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'background-color var(--dur-micro) ease-out'
                }}
              >
                <Box size={24} aria-hidden="true" />
                <span style={{ fontSize: '0.8125rem', fontWeight: 700 }}>{t('add_item.loc_pantry', 'Dispensa')}</span>
              </button>
            </div>
          </div>}

          {inputMode !== 'produce' && <button type="submit" className="btn-primary" style={{ marginTop: '10px', width: '100%', fontWeight: 800 }}>
            {t('add_item.save', 'Salva Prodotto')}
          </button>}
        </form>
        </div>
      </div>
      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
