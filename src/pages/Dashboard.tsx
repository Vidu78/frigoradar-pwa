import { useState, useEffect } from 'react';
import { StorageImage } from '../components/StorageImage';
import { authHeaders, invitoPro } from '../lib/api';
import { nienteAcquisto } from '../lib/nativeApp';
import ProTag from '../components/ProTag';
import { useAuthStore } from '../store/authStore';
import { useInventoryStore } from '../store/inventoryStore';
import { LogOut, ScanBarcode, Refrigerator, Search, Plus, Minus, Loader2, AlertCircle, Box, Camera, Receipt, Snowflake, Package, Beef, Carrot, Milk, Fish, Wheat, CookingPot, Cookie, CupSoda } from 'lucide-react';
import BarcodeScannerModal from '../components/BarcodeScannerModal';
import AddItemModal from '../components/AddItemModal';
import ProductDetailModal from '../components/ProductDetailModal';
import BarcodeAssociationModal from '../components/BarcodeAssociationModal';
import { getExpirationStatus } from '../utils/expirationEngine';
import { categoryLabel } from '../utils/labels';
import { Trans } from 'react-i18next';
import { useToastStore } from '../store/toastStore';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { Link } from 'react-router-dom';

// Icone SVG al posto delle emoji delle categorie
const categoryIcons: Record<string, typeof Package> = {
  'Carni e Salumi': Beef,
  'Verdure e Frutta': Carrot,
  'Latticini e Ovuova': Milk,
  'Pesce e Frutti di Mare': Fish,
  'Pane e Pasta': Wheat,
  'Conserve e Sughi': CookingPot,
  'Dolci e Snack': Cookie,
  'Bevande': CupSoda,
  'Altro': Package
};

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const { session, signOut, updateStats, isPro } = useAuthStore();
  const { items, loading, fetchItems, addItem, deleteItem, updateItemQuantity } = useInventoryStore();
  const { showToast } = useToastStore();
  
  const [showScanner, setShowScanner] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isProcessingBarcode, setIsProcessingBarcode] = useState(false);
  
  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [aiProductData, setAiProductData] = useState<any>(null);
  const [initialInputMode, setInitialInputMode] = useState<'manual' | 'photo'>('manual');
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [showAssociationModal, setShowAssociationModal] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState<'FRIDGE' | 'FREEZER' | 'PANTRY'>('FRIDGE');
  const [soloUrgenti, setSoloUrgenti] = useState(false);

  useEffect(() => {
    if (session) {
      fetchItems();
    }
  }, [session, fetchItems]);

  // Consumato o buttato si sceglie nella scheda (niente popup): le statistiche di spreco ora sono vere
  const handleDeleteWithStats = async (id: string, wasted = false) => {
    const price = items.find((i) => i.id === id)?.price;
    try {
      await deleteItem(id);
    } catch {
      showToast(t('common.save_error'), 'error');
      return;
    }
    updateStats(wasted ? 'WASTED' : 'SAVED', price || 2.5);
    showToast(t(wasted ? 'dashboard.wasted' : 'dashboard.consumed'), wasted ? 'info' : 'success');
  };

  const handleScan = async (decodedText: string) => {
    setShowScanner(false);
    setIsProcessingBarcode(true);
    
    const fetchWithTimeout = async (url: string, options: any = {}, timeout = 4000) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeout);
      try {
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(id);
        return response;
      } catch (error) {
        clearTimeout(id);
        throw error;
      }
    };

    let rawName = `Codice ${decodedText}`;
    let imageUrl = null;
    let finalName = rawName;
    let days = 7;
    let category = "Altro";
    let location: 'FRIDGE' | 'FREEZER' | 'PANTRY' = 'FRIDGE';
    let healthScore = "Sconosciuto";
    let brand = null;
    let ingredients = null;
    let nutriscore = null;
    let nutritional_info = null;

    try {
      try {
        const resOFF = await fetchWithTimeout(`https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(decodedText)}.json`, {}, 3000);
        const dataOFF = await resOFF.json();
        if (dataOFF.status === 1 && dataOFF.product) {
          // OpenFoodFacts ha il nome per lingua (product_name_it, product_name_fr...): usiamo quello dell'utente
          const lang = i18n.language.split('-')[0];
          rawName = dataOFF.product[`product_name_${lang}`] || dataOFF.product.product_name || dataOFF.product.generic_name || rawName;
          imageUrl = dataOFF.product.image_front_url || dataOFF.product.image_url;
          brand = dataOFF.product.brands || null;
          ingredients = dataOFF.product.ingredients_text || null;
          nutriscore = dataOFF.product.nutriscore_grade?.toUpperCase() || null;
          if (dataOFF.product.nutriments) {
            nutritional_info = {
              calories_per_100g: dataOFF.product.nutriments['energy-kcal_100g'] || dataOFF.product.nutriments['energy-kcal_value'] || null
            };
          }
          finalName = rawName;
        }
      } catch (e) {
        console.warn("OpenFoodFacts offline o lento:", e);
      }

      // Arricchimento AI (scadenza tipica, categoria) solo per i PRO: per gli
      // altri bastano Open Food Facts e i valori di partenza, senza chiamare il server.
      if (isPro) { try {
        const aiRes = await fetchWithTimeout('/api/analyzeProduct', {
          method: 'POST',
          headers: await authHeaders(),
          body: JSON.stringify({ barcode: decodedText, query: rawName, language: i18n.language })
        }, 4000);
        
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          finalName = aiData.name || rawName;
          days = aiData.default_shelf_life_days || 7;
          category = aiData.category || "Altro";
          location = (aiData.storage_type === 'FREEZER' || aiData.storage_type === 'PANTRY') 
            ? aiData.storage_type 
            : 'FRIDGE';
          healthScore = aiData.health_score || "Sconosciuto";
          
          if (!brand && aiData.brand) brand = aiData.brand;
          if (!ingredients && aiData.ingredients) ingredients = aiData.ingredients;
          if (!nutriscore && aiData.nutriscore) nutriscore = aiData.nutriscore;
          if (!nutritional_info && aiData.nutritional_info) nutritional_info = aiData.nutritional_info;
        }
      } catch (aiError) {
        console.error("Errore Gemini API o timeout:", aiError);
      } }

    } catch (error) {
      console.error("Errore generale durante la scansione:", error);
    } finally {
      const scannedProductObj = {
        name: finalName,
        barcode: decodedText,
        days: days,
        category: category,
        location: location,
        imageUrl: imageUrl,
        health_score: healthScore,
        brand: brand,
        ingredients: ingredients,
        nutriscore: nutriscore,
        nutritional_info: nutritional_info
      };

      setAiProductData(scannedProductObj);
      setIsProcessingBarcode(false);

      const unbarcodedItems = items.filter(i => !i.barcode);
      if (unbarcodedItems.length > 0) {
        setShowAssociationModal(true);
      } else {
        setInitialInputMode('manual');
        setShowAddModal(true);
      }
    }
  };

  const handleSaveItem = async (data: any) => {
    setShowAddModal(false);
    try {
      await addItem({
        custom_name: data.custom_name,
        expiration_date: data.expiration_date,
        purchase_date: data.purchase_date,
        quantity: data.quantity,
        unit: data.unit,
        location: data.location,
        is_frozen: data.is_frozen,
        health_score: data.health_score,
        category: data.category,
        barcode: data.barcode || aiProductData?.barcode || null,
        image_url: data.image_url || aiProductData?.imageUrl || null,
        brand: aiProductData?.brand || null,
        ingredients: aiProductData?.ingredients || null,
        nutriscore: aiProductData?.nutriscore || null,
        nutritional_info: aiProductData?.nutritional_info || null
      });
    } catch (dbError) {
      console.warn("Salvataggio con immagine fallito. Riprovo senza immagine...", dbError);
      try {
        await addItem({
          custom_name: data.custom_name,
          expiration_date: data.expiration_date,
          purchase_date: data.purchase_date,
          quantity: data.quantity,
          unit: data.unit,
          location: data.location,
          is_frozen: data.is_frozen,
          health_score: data.health_score,
          category: data.category,
          barcode: data.barcode || aiProductData?.barcode || null,
          brand: aiProductData?.brand || null,
          ingredients: aiProductData?.ingredients || null,
          nutriscore: aiProductData?.nutriscore || null,
          nutritional_info: aiProductData?.nutritional_info || null
        });
      } catch (retryError: any) {
        console.error("Salvataggio fallito:", retryError);
        showToast(t('common.save_error') + ': ' + (retryError.message || JSON.stringify(retryError)), 'error');
      }
    }
    setAiProductData(null);
  };

  const isUrgente = (item: { expiration_date: string | null }) => {
    const status = getExpirationStatus(item.expiration_date).status;
    return status === 'URGENT' || status === 'EXPIRED';
  };

  const filteredItems = items.filter(item => {
    const matchSearch = (item.custom_name || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchTab = soloUrgenti ? isUrgente(item) : item.location === activeTab;
    return matchSearch && matchTab;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    if (!a.expiration_date) return 1;
    if (!b.expiration_date) return -1;
    return new Date(a.expiration_date).getTime() - new Date(b.expiration_date).getTime();
  });

  const groupedItems = sortedItems.reduce((acc, item) => {
    const cat = item.category || 'Altro';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, typeof items>);

  const urgentCount = items.filter(isUrgente).length;
  
  const counts = {
    FRIDGE: items.filter(i => i.location === 'FRIDGE').length,
    FREEZER: items.filter(i => i.location === 'FREEZER').length,
    PANTRY: items.filter(i => i.location === 'PANTRY').length,
  };

  // Bancarella: data di scadenza in grande come un cartellino del mercato
  const giornoDelMese = (data: string | null) => (data ? new Date(data).getDate() : null);
  const zone = [
    { id: 'FRIDGE' as const, Icona: Refrigerator, etichetta: t('dashboard.fridge') },
    { id: 'FREEZER' as const, Icona: Snowflake, etichetta: t('dashboard.freezer') },
    { id: 'PANTRY' as const, Icona: Box, etichetta: t('dashboard.pantry') },
  ];
  // Foto AI e scontrino sono solo PRO: sul web con l'etichetta PRO e l'invito,
  // nelle app degli store (dove il PRO non si compra) per chi non e' PRO non ci sono.
  const azioni = [
    { Icona: ScanBarcode, etichetta: isProcessingBarcode ? 'Cerco...' : 'Barcode', ai: false, onClick: () => setShowScanner(true) },
    { Icona: Camera, etichetta: t('add_item.mode_photo'), ai: true, onClick: () => { if (!isPro) { void invitoPro(); return; } setAiProductData(null); setInitialInputMode('photo'); setShowAddModal(true); } },
    { Icona: Receipt, etichetta: t('dashboard.receipt'), ai: true, onClick: () => { document.dispatchEvent(new CustomEvent('openReceiptScanner')); } },
  ].filter((a) => isPro || !a.ai || !nienteAcquisto());

  return (
    <div style={{ padding: '16px 16px', paddingBottom: 'var(--fab-space)', maxWidth: '800px', margin: '0 auto', color: 'var(--c-text)' }}>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '20px' }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: '2rem', lineHeight: 1.05, margin: '4px 0 6px 0' }}>{t('dashboard.title')}</h1>
          <p style={{ color: 'var(--c-muted)', margin: 0, fontSize: '0.95rem' }}>
            {session?.user?.is_anonymous
              ? <>{t('auth.guest_name')} · <Link to="/auth" style={{ color: 'var(--c-accent)', fontWeight: 700 }}>{t('auth.guest_signin')}</Link></>
              : session?.user?.user_metadata?.display_name || session?.user?.email?.split('@')[0]}
          </p>
        </div>
        <button onClick={signOut} className="icon-button" aria-label={t('profile.logout')}>
          <LogOut size={20} aria-hidden="true" />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${azioni.length}, 1fr)`, gap: '8px', marginBottom: '16px' }}>
        {azioni.map(({ Icona, etichetta, ai, onClick }, i) => (
          <button key={i} type="button" className="glass-panel" onClick={onClick}
            style={{ padding: '14px 6px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', cursor: 'pointer', border: 'none', font: 'inherit', color: 'var(--c-text)', minHeight: '104px' }}
          >
            <span style={{ display: 'grid', placeItems: 'center', width: '48px', height: '48px', borderRadius: 'var(--radius-pill)', background: 'var(--c-bar)', color: 'var(--c-accent)' }}>
              {i === 0 && isProcessingBarcode ? <Loader2 size={24} className="animate-spin" aria-hidden="true" /> : <Icona size={24} aria-hidden="true" />}
            </span>
            <span style={{ fontWeight: 700, fontSize: '0.875rem', textAlign: 'center', lineHeight: 1.2 }}>{etichetta}{ai && !isPro && <ProTag />}</span>
          </button>
        ))}
      </div>

      {/* Statistiche Urgenti: il rosso e' solo per oggi e scaduto */}
      {(urgentCount > 0 || soloUrgenti) && (
        <button onClick={() => setSoloUrgenti(!soloUrgenti)} aria-pressed={soloUrgenti} style={{ width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', background: 'var(--c-late)', color: 'var(--c-text)', border: 'none', borderRadius: 'var(--radius-control)', padding: '14px 16px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <AlertCircle size={24} style={{ flexShrink: 0 }} aria-hidden="true" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: '1rem' }}>{t('dashboard.expiry_alert')}</div>
            <div style={{ fontSize: '0.875rem', marginTop: '2px' }}>{t('dashboard.expiry_alert_sub', { count: urgentCount })}</div>
          </div>
          <span style={{ fontWeight: 800, fontSize: '0.875rem', whiteSpace: 'nowrap', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{soloUrgenti ? t('dashboard.show_all') : t('dashboard.show_urgent')}</span>
        </button>
      )}

      {/* Search Bar */}
      <div style={{ marginBottom: '16px', position: 'relative' }}>
        <Search size={20} color="var(--c-muted)" aria-hidden="true" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
        <input
          type="text"
          className="input-field"
          aria-label={t('dashboard.search')}
          placeholder={t('dashboard.search')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: '100%', paddingLeft: '48px' }}
        />
      </div>

      {/* Zone Frigo / Freezer / Dispensa */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '16px' }}>
        {zone.map(({ id, Icona, etichetta }) => {
          const attiva = activeTab === id && !soloUrgenti;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={attiva}
              onClick={() => { setActiveTab(id); setSoloUrgenti(false); }}
              style={{
                flex: '1 1 auto', minWidth: 0, height: '44px', padding: '0 12px 0 10px', borderRadius: 'var(--radius-pill)', border: 'none', cursor: 'pointer', font: 'inherit',
                background: attiva ? 'var(--c-accent)' : 'var(--c-surface)',
                color: attiva ? 'var(--c-accent-ink)' : 'var(--c-text)',
                fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                transition: 'background-color var(--dur-micro) ease-out',
              }}
            >
              <Icona size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: '0.875rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{etichetta}</span>
              <span className="num" style={{ fontSize: '0.875rem', fontWeight: 600, color: attiva ? 'var(--c-accent-ink)' : 'var(--c-muted)' }}>{counts[id]}</span>
            </button>
          );
        })}
      </div>

      {/* Inventory List */}
      <div>
        {loading && items.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px', color: 'var(--c-accent)' }}><Loader2 className="animate-spin" /></div>
        ) : filteredItems.length === 0 && items.length > 0 ? (
          // "Il frigo e' vuoto" solo se lo e' davvero: qui e' vuota la zona, il filtro o la ricerca
          <p style={{ textAlign: 'center', color: 'var(--c-muted)', padding: '32px 16px', margin: 0 }}>
            {searchQuery ? t('dashboard.no_results') : soloUrgenti ? t('dashboard.none_urgent') : t('dashboard.zone_empty')}
          </p>
        ) : filteredItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ width: '80px', height: '80px', background: 'var(--c-surface)', borderRadius: 'var(--radius-pill)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px auto', color: 'var(--c-accent)' }}>
              {isPro ? <Receipt size={40} aria-hidden="true" /> : <ScanBarcode size={40} aria-hidden="true" />}
            </div>
            <h3 style={{ fontSize: '1.5rem', margin: '0 0 12px 0', color: 'var(--c-text)' }}>{t('dashboard.empty')}</h3>
            <p style={{ fontSize: '1rem', color: 'var(--c-muted)', margin: '0 0 28px 0', lineHeight: '1.5', maxWidth: '300px' }}>
              <Trans i18nKey={isPro ? 'dashboard.empty_hint' : 'dashboard.empty_hint_free'} components={{ strong: <strong style={{ color: 'var(--c-text)' }} /> }} />
            </p>
            <button
              className="btn-primary"
              onClick={() => {
                if (isPro) document.dispatchEvent(new CustomEvent('openReceiptScanner'));
                else setShowScanner(true);
              }}
              style={{ fontSize: '1.05rem' }}
            >
              {isPro ? <Camera size={22} aria-hidden="true" /> : <ScanBarcode size={22} aria-hidden="true" />}
              {isPro ? t('receipt.title') : t('dashboard.scan_barcode')}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {Object.keys(groupedItems).map(catName => {
              const catItems = groupedItems[catName];
              const IconaCategoria = categoryIcons[catName] || Package;

              return (
                <section key={catName} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* Intestazione della categoria */}
                  <h2 style={{
                    display: 'flex', alignItems: 'center', gap: '8px', margin: 0,
                    fontSize: '1.05rem', color: 'var(--c-text)', letterSpacing: '-0.01em'
                  }}>
                    <IconaCategoria size={18} color="var(--c-muted)" aria-hidden="true" />
                    <span style={{ flex: 1, minWidth: 0 }}>{categoryLabel(catName, t)}</span>
                    <span className="num" style={{ fontSize: '0.95rem', color: 'var(--c-muted)' }}>{catItems.length}</span>
                  </h2>

                  {/* Schede dei prodotti */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px' }}>
                    {catItems.map(item => {
                      const expInfo = getExpirationStatus(item.expiration_date);
                      // cartoncino chiaro per cio' che scade oggi o e' scaduto
                      const oggi = expInfo.status === 'EXPIRED' || (expInfo.status === 'URGENT' && expInfo.days === 0);
                      const giorno = giornoDelMese(item.expiration_date);

                      return (
                        <div key={item.id} className={oggi ? 'card-paper' : 'glass-panel'} onClick={() => setSelectedProduct(item)}
                          // contiene i pulsanti +/-, quindi non puo' essere un <button>: tastiera a mano
                          role="button" tabIndex={0} aria-label={item.custom_name ?? undefined}
                          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setSelectedProduct(item); } }}
                          style={{
                          padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px',
                          cursor: 'pointer', position: 'relative', minWidth: 0
                        }}>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                            <div style={{ minWidth: 0 }}>
                              {giorno !== null && (
                                <div className="cartellino" style={{ fontSize: '2.5rem', color: oggi ? 'var(--c-card-ink)' : expInfo.color }}>{giorno}</div>
                              )}
                              <div style={{ fontSize: '0.8125rem', fontWeight: 700, marginTop: '4px', color: oggi ? 'var(--c-late)' : 'var(--c-muted)' }}>
                                {expInfo.text}
                              </div>
                            </div>
                            {/* Badge Quantità */}
                            <div className="num" style={{ flexShrink: 0, background: oggi ? 'var(--c-card-ink)' : 'var(--c-bar)', color: oggi ? 'var(--c-card)' : 'var(--c-text)', padding: '4px 8px', borderRadius: 'var(--radius-pill)', fontSize: '0.875rem' }}>
                              {item.unit === 'kg' || item.unit === 'l' ? Number(item.quantity).toFixed(1) : item.quantity}
                              <span style={{ fontSize: '0.8125rem', marginLeft: '2px', fontWeight: 600 }}>{item.unit || 'pz'}</span>
                            </div>
                          </div>

                          {item.image_url && (
                            <div style={{ position: 'relative', width: '100%', aspectRatio: '4/3', borderRadius: '14px', overflow: 'hidden', background: 'var(--c-bar)' }}>
                              <StorageImage value={item.image_url} bucket="product_images" alt={item.custom_name || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          )}

                          <h3 style={{ margin: 0, marginTop: 'auto', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '0.95rem', lineHeight: '1.25', letterSpacing: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>
                            {item.custom_name}
                          </h3>

                          {/* Pulsanti +/- rapidi integrati nella card */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', background: oggi ? 'var(--c-card-ink)' : 'var(--c-bar)', color: oggi ? 'var(--c-card)' : 'var(--c-text)', borderRadius: 'var(--radius-control)', padding: '2px' }} onClick={e => e.stopPropagation()}>
                            <button
                              onClick={() => {
                                const step = item.unit === 'kg' || item.unit === 'l' ? 0.1 : 1;
                                const minVal = item.unit === 'kg' || item.unit === 'l' ? 0.1 : 1;
                                updateItemQuantity(item.id, Math.max(minVal, parseFloat((item.quantity - step).toFixed(2))));
                              }}
                              style={{ flex: 1, background: 'none', border: 'none', color: 'inherit', minHeight: '40px', cursor: 'pointer', borderRadius: '14px' }}
                            >
                              <Minus size={18} style={{ margin: '0 auto' }} />
                            </button>
                            <button
                              onClick={() => {
                                const step = item.unit === 'kg' || item.unit === 'l' ? 0.1 : 1;
                                updateItemQuantity(item.id, parseFloat((item.quantity + step).toFixed(2)));
                              }}
                              style={{ flex: 1, background: 'none', border: 'none', color: 'inherit', minHeight: '40px', cursor: 'pointer', borderRadius: '14px' }}
                            >
                              <Plus size={18} style={{ margin: '0 auto' }} />
                            </button>
                          </div>

                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {showScanner && (
        <BarcodeScannerModal 
          onSuccess={handleScan}
          onClose={() => setShowScanner(false)}
        />
      )}

      {showAssociationModal && aiProductData && (
        <BarcodeAssociationModal
          scannedData={aiProductData}
          candidates={items.filter(i => !i.barcode)}
          onClose={() => {
            setShowAssociationModal(false);
            setAiProductData(null);
          }}
          onAddNew={() => {
            setShowAssociationModal(false);
            setInitialInputMode('manual');
            setShowAddModal(true);
          }}
          onAssociate={async (itemId, updates) => {
            try {
              const { error } = await supabase.from('inventory_items').update(updates).eq('id', itemId);
              if (error) throw error;
              showToast(t('dashboard.linked'), 'success');
              setShowAssociationModal(false);
              setAiProductData(null);
              fetchItems();
            } catch (err) {
              console.error(err);
              showToast(t('dashboard.link_error'), 'error');
            }
          }}
        />
      )}

      {showAddModal && (
        <AddItemModal 
          initialData={aiProductData}
          initialInputMode={initialInputMode}
          onSave={handleSaveItem}
          onClose={() => {
            setShowAddModal(false);
            setAiProductData(null);
          }}
        />
      )}

      {selectedProduct && (
        <ProductDetailModal
          item={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onUpdateQuantity={(id, qty) => {
            updateItemQuantity(id, qty);
            setSelectedProduct({ ...selectedProduct, quantity: qty });
          }}
          onUpdateProduct={(updatedItem) => setSelectedProduct(updatedItem)}
          onDelete={(id, _name, wasted) => {
            handleDeleteWithStats(id, wasted);
          }}
          onRefreshItem={fetchItems}
        />
      )}

    </div>
  );
}
