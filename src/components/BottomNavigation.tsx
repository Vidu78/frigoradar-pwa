import { Refrigerator, User, ChefHat, ShoppingCart, CreditCard, Users, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/authStore';
import { nascondiPro, TAB_SOLO_PRO } from '../lib/nativeApp';

export type TabType = 'fridge' | 'shopping' | 'recipes' | 'profile' | 'family' | 'loyalty';

interface BottomNavigationProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onAddClick?: () => void;
}

// Le voci sono una lista sola, tutte della stessa larghezza: la condivisione
// del frigo e' raggiungibile senza passare dal profilo.
const VOCI: { tab: TabType; icona: typeof Refrigerator; etichetta: string }[] = [
  { tab: 'fridge',   icona: Refrigerator, etichetta: 'nav.fridge' },
  { tab: 'shopping', icona: ShoppingCart, etichetta: 'nav.shopping' },
  { tab: 'family',   icona: Users,        etichetta: 'nav.family' },
  { tab: 'recipes',  icona: ChefHat,      etichetta: 'nav.recipes' },
  { tab: 'loyalty',  icona: CreditCard,   etichetta: 'nav.loyalty' },
  { tab: 'profile',  icona: User,         etichetta: 'nav.profile' },
];

// Bancarella: barra piena in fondo, scheda attiva = pillola pesca.
// Etichette a 13 px (prima 9,5 px). Il "+" non sta piu' in mezzo alla barra:
// e' il pulsante Aggiungi galleggiante sopra la barra, a destra.
export default function BottomNavigation({ activeTab, onTabChange, onAddClick }: BottomNavigationProps) {
  const { t } = useTranslation();
  const isPro = useAuthStore((st) => st.isPro);
  // Chef AI e' solo PRO: nelle app degli store (dove il PRO non si compra) chi
  // non e' PRO non vede la scheda. Sul web c'e', con l'invito al PRO.
  const voci = nascondiPro(isPro) ? VOCI.filter((v) => !TAB_SOLO_PRO.includes(v.tab)) : VOCI;

  return (
    <>
      {onAddClick && (
        <button type="button" className="fab" onClick={onAddClick}>
          <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
          {t('dashboard.add_item')}
        </button>
      )}
      <nav
        style={{
          flexShrink: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${voci.length}, minmax(0, 1fr))`,
          height: 'calc(var(--nav-h) + env(safe-area-inset-bottom, 0px))',
          padding: '6px 4px calc(6px + env(safe-area-inset-bottom, 0px))',
          background: 'var(--c-bar)',
          zIndex: 100,
        }}
      >
        {voci.map(({ tab, icona: Icona, etichetta }) => {
          const attiva = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onTabChange(tab)}
              aria-current={attiva ? 'page' : undefined}
              style={{
                minWidth: 0,
                background: 'transparent',
                border: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '3px',
                padding: 0,
                cursor: 'pointer',
                color: attiva ? 'var(--c-text)' : 'var(--c-muted)',
              }}
            >
              <span style={{
                display: 'grid', placeItems: 'center', width: '48px', height: '28px',
                borderRadius: 'var(--radius-pill)',
                background: attiva ? 'var(--c-accent)' : 'transparent',
                color: attiva ? 'var(--c-accent-ink)' : 'inherit',
                transition: 'background-color var(--dur-micro) ease-out',
              }}>
                <Icona size={20} strokeWidth={attiva ? 2.3 : 1.9} aria-hidden="true" />
              </span>
              <span style={{
                fontSize: '13px',
                lineHeight: 1.15,
                fontWeight: attiva ? 700 : 600,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>{t(etichetta)}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
