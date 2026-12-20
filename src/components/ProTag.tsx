// Etichetta accanto alle funzioni AI per chi non e' PRO (solo web: nelle app
// degli store quelle funzioni per i non PRO non si vedono).
export default function ProTag() {
  return (
    <span style={{ marginLeft: '8px', fontSize: '0.6875rem', fontWeight: 800, letterSpacing: '0.04em', padding: '2px 6px', borderRadius: 'var(--radius-pill)', background: 'var(--c-accent)', color: 'var(--c-accent-ink)', verticalAlign: 'middle' }}>PRO</span>
  );
}
