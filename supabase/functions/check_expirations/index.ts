import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'https://esm.sh/web-push@3.6.4'

const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') || '';
const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') || '';
const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@frigoradar.com';

webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

serve(async (req) => {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let ruolo = '';
  try {
    ruolo = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role;
  } catch { /* non e' un JWT */ }
  if (ruolo !== 'service_role') {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const supabase = createClient(supabaseUrl, supabaseKey);
    const today = new Date();
    const inTwoDays = new Date();
    inTwoDays.setDate(today.getDate() + 2);
    const dateStr = inTwoDays.toISOString().split('T')[0];
    const oggiStr = today.toISOString().split('T')[0];
    const soglia = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

    const { data: items, error: itemsError } = await supabase
      .from('inventory_items')
      .select('id, user_id, custom_name, expiration_date')
      .gte('expiration_date', oggiStr)
      .lte('expiration_date', dateStr)
      .not('expiration_date', 'is', null)
      .or(`last_notified_at.is.null,last_notified_at.lt.${soglia}`);
    if (itemsError) throw itemsError;
    if (!items || items.length === 0) {
      return new Response(JSON.stringify({ message: "Nessun prodotto in scadenza." }), { headers: { "Content-Type": "application/json" } });
    }

    const itemsByUser: Record<string, any[]> = {};
    for (const item of items) (itemsByUser[item.user_id] ||= []).push(item);
    const userIds = Object.keys(itemsByUser);

    const { data: subscriptions, error: subsError } = await supabase
      .from('push_subscriptions').select('*').in('user_id', userIds);
    if (subsError) throw subsError;
    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ message: "Nessuna sottoscrizione trovata." }), { headers: { "Content-Type": "application/json" } });
    }
    let successCount = 0;
    let failCount = 0;
    const notificati: string[] = [];

    await Promise.all(subscriptions.map(async (sub) => {
      const userItems = itemsByUser[sub.user_id];
      const n = userItems.length;
      const title = "Sta scadendo: cuciniamolo";
      const body = n > 1
        ? `${userItems[0].custom_name} e altri ${n - 1} prodotti stanno per scadere. Tocca per farti dare una ricetta.`
        : `${userItems[0].custom_name} sta per scadere. Tocca per farti dare una ricetta.`;
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title, body, url: '/?tab=recipes' })
        );
        successCount++;
        for (const it of userItems) notificati.push(it.id);
      } catch (err: any) {
        console.error("Errore invio notifica:", err);
        if (err.statusCode === 410 || err.statusCode === 404) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
        }
        failCount++;
      }
    }));

    if (notificati.length > 0) {
      await supabase.from('inventory_items')
        .update({ last_notified_at: new Date().toISOString() }).in('id', notificati);
    }
    return new Response(JSON.stringify({ message: `Notifiche: ${successCount} ok, ${failCount} fallite, ${notificati.length} prodotti segnati.` }), { headers: { "Content-Type": "application/json" } });
  } catch (error: any) {
    console.error("Errore generico:", error);
    return new Response(JSON.stringify({ error: 'Errore interno' }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
