import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useInventoryStore } from '../store/inventoryStore';
import { useToastStore } from '../store/toastStore';
import { supabase } from '../lib/supabase';
import { Users, Copy, Check, ArrowRight, Unlink, ShieldCheck, UserCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function FamilySharing() {
  const { t } = useTranslation();
  const { session } = useAuthStore();
  const { fetchItems } = useInventoryStore();
  const { showToast } = useToastStore();

  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const currentFamilyId = session?.user?.user_metadata?.family_id;
  const userId = session?.user?.id;
  const previousFamilyId = session?.user?.user_metadata?.previous_family_id;

  // È in condivisione se ha un family_id diverso dal suo user_id
  const isSharing = Boolean(currentFamilyId && currentFamilyId !== userId);

  // Il proprietario e' "in condivisione" quando qualcuno e' entrato col suo codice
  const [memberCount, setMemberCount] = useState(1);
  useEffect(() => {
    if (!userId || isSharing) return;
    const load = () => supabase.from('household_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('household_id', currentFamilyId || userId)
      .then(({ count }) => setMemberCount(count ?? 1));
    load();
    // il codice si manda da WhatsApp: al ritorno nell'app lo stato va riletto
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [userId, currentFamilyId, isSharing]);
  const sharedOn = isSharing || memberCount > 1;

  // Dissocia il frigorifero (abbandona o disattiva la condivisione)
  const leaveFamily = async () => {
    if (!session?.user) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Prima si revoca l'appartenenza (il metadata da solo non conta piu' nulla)
      if (currentFamilyId && currentFamilyId !== userId) {
        const { error: rpcError } = await supabase.rpc('leave_household', { hid: currentFamilyId });
        if (rpcError) throw rpcError;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          family_id: userId,
          previous_family_id: currentFamilyId !== userId ? currentFamilyId : previousFamilyId,
          family_sharing_enabled: false
        }
      });

      if (updateError) throw updateError;

      // Aggiorna l'inventario per caricare il frigo personale dell'utente
      await fetchItems();
      showToast(t('family.left'), 'success');
      setSuccess(t('family.left_msg'));
    } catch (err: any) {
      console.error(err);
      setError(err.message || t('family.leave_error'));
      showToast(t('family.leave_error'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const generateInvite = async () => {
    setLoading(true);
    setError('');
    try {
      const familyIdToShare = currentFamilyId || userId;
      // 10 caratteri crittografici senza 0/O/1/I: 32^10 ≈ 10^15, non si indovina
      // a tentativi (Math.random a 6 caratteri si poteva forzare).
      const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => ALFA[b % 32]).join('');
      const { error: insertError } = await supabase.from('family_invites').insert([{
        code,
        family_id: familyIdToShare
      }]);
      if (insertError) throw insertError;
      setInviteCode(code);
      showToast(t('family.code_generated'), 'success');
    } catch (err: any) {
      setError(err.message || t('family.invite_error'));
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (inviteCode) {
      navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      showToast(t('family.code_copied'), 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const joinFamily = async () => {
    if (!joinCode) return;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // I codici non sono piu' leggibili da chiunque: l'ingresso passa da una
      // funzione server che valida il codice e scrive l'appartenenza reale.
      const { data: familyId, error: rpcError } = await supabase
        .rpc('join_household', { invite_code: joinCode.toUpperCase() });

      if (rpcError || !familyId) throw new Error(rpcError?.message || t('family.invalid_code'));

      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          family_id: familyId,
          previous_family_id: familyId,
          family_sharing_enabled: true
        }
      });

      if (updateError) throw updateError;
      
      await fetchItems();
      showToast(t('family.joined'), 'success');
      setSuccess(t('family.joined'));
      setJoinCode('');
    } catch (err: any) {
      setError(err.message);
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  // Il frigo condiviso e' legato all'account: l'ospite vede solo l'invito a crearne uno
  if (session?.user?.is_anonymous) {
    return (
      <div style={{ padding: '20px', paddingBottom: '120px', color: '#fff', maxWidth: '600px', margin: '0 auto' }}>
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px', textAlign: 'center' }}>
          <Users color="#00FFAA" size={32} />
          <h2 style={{ margin: '12px 0 8px' }}>{t('auth.account_needed')}</h2>
          <p style={{ color: 'var(--text-muted)', margin: '0 0 16px' }}>{t('auth.account_needed_msg')}</p>
          <Link to="/auth" className="btn-primary" style={{ display: 'block', padding: '12px', textDecoration: 'none' }}>{t('auth.guest_signin')}</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', paddingBottom: '120px', color: '#fff', maxWidth: '600px', margin: '0 auto' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '28px' }}>
        <div style={{ width: '52px', height: '52px', borderRadius: '18px', background: 'linear-gradient(135deg, rgba(0,255,170,0.2) 0%, rgba(0,204,136,0.1) 100%)', border: '1px solid rgba(0,255,170,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Users color="#00FFAA" size={28} />
        </div>
        <div>
          <h1 style={{ fontSize: '24px', margin: 0, fontWeight: 800, letterSpacing: '-0.5px' }}>{t('family.title')}</h1>
          <p style={{ margin: '4px 0 0 0', color: 'rgba(255,255,255,0.6)', fontSize: '13px' }}>
            {t('family.subtitle')}
          </p>
        </div>
      </div>

      {/* STATO CONDIVISIONE (solo indicatore: si accende quando qualcuno entra col codice) */}
      <div style={{
        background: 'linear-gradient(145deg, rgba(30, 32, 36, 0.8) 0%, rgba(18, 20, 24, 0.9) 100%)',
        border: sharedOn ? '1px solid rgba(0, 255, 170, 0.3)' : '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '24px',
        padding: '20px 24px',
        marginBottom: '24px',
        boxShadow: sharedOn ? '0 10px 30px rgba(0, 255, 170, 0.1)' : '0 10px 30px rgba(0,0,0,0.3)',
        display: 'flex',
        alignItems: 'center',
        transition: 'all 0.3s ease'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '14px',
            background: sharedOn ? 'rgba(0, 255, 170, 0.15)' : 'rgba(255, 255, 255, 0.05)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: sharedOn ? '#00FFAA' : 'rgba(255, 255, 255, 0.4)'
          }}>
            {sharedOn ? <UserCheck size={22} /> : <Users size={22} />}
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '16px', color: '#fff' }}>
              {sharedOn ? t('family.sharing_on') : t('family.sharing_off')}
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' }}>
              {sharedOn ? t('family.sharing_on_sub') : t('family.sharing_off_sub')}
            </div>
          </div>
        </div>
      </div>

      {/* SE L'UTENTE È ATTUALMENTE IN UN FRIGO CONDIVISO */}
      {isSharing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{
            background: 'rgba(0, 255, 170, 0.04)',
            border: '1px solid rgba(0, 255, 170, 0.2)',
            borderRadius: '24px',
            padding: '24px',
            textAlign: 'center'
          }}>
            <div style={{ display: 'inline-flex', padding: '12px', borderRadius: '50%', background: 'rgba(0, 255, 170, 0.1)', color: '#00FFAA', marginBottom: '12px' }}>
              <ShieldCheck size={32} />
            </div>
            <h2 style={{ fontSize: '18px', color: '#00FFAA', margin: '0 0 8px 0', fontWeight: 700 }}>{t('family.active_title')}</h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '14px', margin: 0, lineHeight: 1.5 }}>
              {t('family.active_sub')}
            </p>
          </div>

          {/* PULSANTE PER DISSOCIARE IL FRIGORIFERO */}
          <div style={{ background: 'rgba(255,69,58,0.05)', border: '1px solid rgba(255,69,58,0.2)', borderRadius: '24px', padding: '24px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#FF453A', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Unlink size={18} /> {t('family.leave_title')}
            </h3>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '13px', margin: '0 0 18px 0', lineHeight: 1.4 }}>
              {t('family.leave_sub')}
            </p>
            <button
              onClick={leaveFamily}
              disabled={loading}
              style={{
                width: '100%',
                padding: '14px',
                background: 'rgba(255,69,58,0.15)',
                border: '1px solid rgba(255,69,58,0.4)',
                borderRadius: '16px',
                color: '#FF453A',
                fontWeight: 700,
                fontSize: '15px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'all 0.2s'
              }}
            >
              {loading ? t('family.leaving') : t('family.leave_now')}
            </button>
          </div>
        </div>
      ) : (
        /* SE L'UTENTE È NEL SUO FRIGO PERSONALE */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* SEZIONE 1: INVITA QUALCUNO */}
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '24px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700 }}>{t('family.invite_title')}</h3>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '14px', margin: '0 0 20px 0', lineHeight: 1.4 }}>
              {t('family.invite_sub')}
            </p>
            
            {inviteCode ? (
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ flex: 1, background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(0,255,170,0.3)', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', letterSpacing: '2px', fontWeight: 800, color: '#00FFAA' }}>
                  {inviteCode}
                </div>
                <button onClick={copyToClipboard} style={{ width: '52px', background: 'rgba(0,255,170,0.15)', border: '1px solid rgba(0,255,170,0.3)', borderRadius: '14px', color: '#00FFAA', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {copied ? <Check size={22} color="#00FFAA" /> : <Copy size={22} />}
                </button>
              </div>
            ) : (
              <button 
                onClick={generateInvite}
                disabled={loading}
                style={{ width: '100%', padding: '16px', background: 'linear-gradient(135deg, #00FFAA 0%, #00CC88 100%)', border: 'none', borderRadius: '16px', color: '#000', fontWeight: 700, fontSize: '16px', cursor: 'pointer', boxShadow: '0 8px 20px rgba(0,255,170,0.25)' }}
              >
                {t('family.generate_code')}
              </button>
            )}
          </div>

          <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontWeight: 700, fontSize: '12px', letterSpacing: '1px' }}>
            {t('auth.or')}
          </div>

          {/* SEZIONE 2: UNISCITI A UN FRIGO */}
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '24px', padding: '24px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700 }}>{t('family.join_title')}</h3>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '14px', margin: '0 0 20px 0', lineHeight: 1.4 }}>
              {t('family.join_sub')}
            </p>
            
            <div style={{ display: 'flex', gap: '12px' }}>
              <input 
                type="text" 
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                aria-label={t('family.code_placeholder')}
                placeholder={t('family.code_placeholder')}
                maxLength={10}
                style={{ flex: 1, background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '14px', padding: '0 16px', color: '#fff', fontSize: '18px', letterSpacing: '3px', textTransform: 'uppercase', fontWeight: 700 }}
              />
              <button 
                onClick={joinFamily}
                disabled={loading || joinCode.length < 6}
                style={{ width: '52px', height: '52px', background: joinCode.length >= 6 ? '#00FFAA' : 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '14px', color: joinCode.length >= 6 ? '#000' : 'rgba(255,255,255,0.4)', cursor: joinCode.length >= 6 ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
              >
                <ArrowRight size={22} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MESSAGGI DI FEEDBACK */}
      {error && (
        <div style={{ marginTop: '20px', padding: '14px 18px', background: 'rgba(255,69,58,0.15)', border: '1px solid rgba(255,69,58,0.3)', borderRadius: '16px', color: '#FF453A', fontSize: '14px', textAlign: 'center' }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ marginTop: '20px', padding: '14px 18px', background: 'rgba(0,255,170,0.15)', border: '1px solid rgba(0,255,170,0.3)', borderRadius: '16px', color: '#00FFAA', fontSize: '14px', textAlign: 'center' }}>
          {success}
        </div>
      )}
    </div>
  );
}
