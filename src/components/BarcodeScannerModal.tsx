import { useEffect, useState, useRef } from 'react';
import { useDialog } from '../lib/useDialog';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Loader2, ScanLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface BarcodeScannerModalProps {
  onClose: () => void;
  onSuccess: (decodedText: string) => void;
}

export default function BarcodeScannerModal({ onClose, onSuccess }: BarcodeScannerModalProps) {
  const dialogo = useDialog(onClose);
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [hasCameraError, setHasCameraError] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    // Usiamo Html5Qrcode (core) invece di Html5QrcodeScanner per avere il 100% del controllo sulla UI
    const scanner = new Html5Qrcode("reader");
    scannerRef.current = scanner;

    scanner.start(
      { facingMode: "environment" }, // Usa la fotocamera posteriore
      {
        fps: 15,
        qrbox: { width: 250, height: 150 },
        aspectRatio: 1.0,
      },
      (decodedText) => {
        if (scannerRef.current) {
          scannerRef.current.stop().then(() => {
            setLoading(true);
            onSuccess(decodedText);
          }).catch(console.error);
        }
      },
      (_error) => {
        // ignora gli errori frame by frame
      }
    ).catch((err) => {
      console.error("Camera start error:", err);
      setHasCameraError(true);
    });

    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, [onSuccess]);

  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby="titolo-scanner" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'var(--c-scrim)', zIndex: 1200,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px'
    }}>
      <div style={{
        background: 'var(--c-bg)',
        width: '100%', maxWidth: '400px',
        borderRadius: 'var(--radius-card)', padding: '0', position: 'relative',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        boxShadow: 'var(--shadow-card)',
        border: '1px solid var(--c-rule)',
        overflow: 'hidden'
      }}>
        <div style={{ padding: '24px', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <button aria-label={t('common.close')} onClick={onClose} className="icon-button" style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 10 }}>
            <X size={20} aria-hidden="true" />
          </button>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
            <ScanLine color="var(--c-accent)" size={24} aria-hidden="true" />
            <h2 id="titolo-scanner" style={{ margin: 0, fontSize: '1.3rem', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--c-text)' }}>{t('scanner.product_title')}</h2>
          </div>
          
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', padding: '60px 0' }}>
              <Loader2 className="animate-spin" size={56} color="var(--c-accent)" aria-hidden="true" />
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: 'var(--c-text)', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.15rem', marginBottom: '4px' }}>{t('scanner.db_search')}</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{t('scanner.db_search_sub')}</div>
              </div>
            </div>
          ) : hasCameraError ? (
             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '40px 0', textAlign: 'center' }}>
                <div style={{ background: 'var(--c-bar)', padding: '16px', borderRadius: '50%' }}>
                  <X size={32} color="var(--c-text)" aria-hidden="true" />
                </div>
                <div style={{ color: 'var(--c-text)', fontWeight: 600 }}>{t('scanner.camera_error')}</div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{t('scanner.camera_error_sub')}</div>
             </div>
          ) : (
            <div style={{ width: '100%', position: 'relative', borderRadius: 'var(--radius-control)', overflow: 'hidden', background: 'var(--c-bar)', border: '1px solid var(--c-rule)', aspectRatio: '1/1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div id="reader" style={{ width: '100%', height: '100%' }}></div>
              
              {/* Premium Overlay Scanner */}
              <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5 }}>
                {/* Velo attorno alla cornice: la camera resta visibile al centro */}
                <div style={{ position: 'absolute', inset: 0, border: '50px solid var(--c-scrim)' }}></div>
                
                {/* Angoli della cornice, pesca senza alone */}
                <div style={{ position: 'absolute', top: '48px', left: '48px', width: '30px', height: '30px', borderTop: '3px solid var(--c-accent)', borderLeft: '3px solid var(--c-accent)', borderRadius: '4px 0 0 0' }}></div>
                <div style={{ position: 'absolute', top: '48px', right: '48px', width: '30px', height: '30px', borderTop: '3px solid var(--c-accent)', borderRight: '3px solid var(--c-accent)', borderRadius: '0 4px 0 0' }}></div>
                <div style={{ position: 'absolute', bottom: '48px', left: '48px', width: '30px', height: '30px', borderBottom: '3px solid var(--c-accent)', borderLeft: '3px solid var(--c-accent)', borderRadius: '0 0 0 4px' }}></div>
                <div style={{ position: 'absolute', bottom: '48px', right: '48px', width: '30px', height: '30px', borderBottom: '3px solid var(--c-accent)', borderRight: '3px solid var(--c-accent)', borderRadius: '0 0 4px 0' }}></div>

                {/* Linea di scansione */}
                <div style={{ position: 'absolute', top: '50px', left: '50px', right: '50px', height: '2px', background: 'var(--c-accent)', animation: 'scan 2s linear infinite' }}></div>
              </div>
            </div>
          )}
          
          {!loading && !hasCameraError && (
             <div style={{ marginTop: '24px', color: 'var(--c-muted)', fontSize: '0.9rem', textAlign: 'center', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }}>
               <ScanLine size={16} aria-hidden="true" /> {t('scanner.frame_hint')}
             </div>
          )}
        </div>
      </div>
      <style>{`
        #reader video { object-fit: cover !important; width: 100% !important; height: 100% !important; border-radius: var(--radius-control) !important; }
        #qr-shaded-region { display: none !important; }
        @keyframes scan {
          0% { transform: translateY(0); opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { transform: translateY(200px); opacity: 0; } 
        }
      `}</style>
    </div>
  );
}
