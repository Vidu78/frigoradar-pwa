-- FrigoRadar: correzioni dell'audit del 20/12/2026 (vedi SECURITY-AUDIT.md).
-- Da lanciare a mano nell'editor SQL di Supabase. Idempotente: si puo' rilanciare.
-- Ordine col deploy: questo SQL PRIMA del deploy del codice (chiude subito il
-- buco dei crediti). Funziona anche dopo: nel frattempo i rimborsi AI falliscono
-- e finiscono solo nei log, e il tetto di analyzeProduct non e' ancora attivo.
--
-- Nota: su Supabase "revoke ... from public" NON toglie l'execute ad anon e
-- authenticated (lo ricevono in modo diretto): qui si revoca sempre per nome.

-- 1. Rimborso crediti AI: solo dal server ----------------------------------
-- La vecchia refund_ai_credit(kind) era aperta ad authenticated: chiunque la
-- chiamava a mano dopo ogni scansione e aveva AI illimitata senza PRO.

drop function if exists public.refund_ai_credit(text);

create or replace function public.refund_ai_credit_server(p_user uuid, p_family uuid, kind text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  hid       uuid := coalesce(p_family, p_user);
  settimana date := date_trunc('week', now())::date;
  oggi      date := current_date;
begin
  -- stessa household che ha scalato consume_ai_credit, ma solo se ne fa parte
  if not exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = p_user
  ) then
    hid := p_user;
  end if;

  if kind = 'recipe' then
    update public.households
    set ai_recipes_week = case when week_start = settimana
                               then greatest(ai_recipes_week - 1, 0) else ai_recipes_week end,
        ai_recipes_day  = case when ai_day = oggi
                               then greatest(ai_recipes_day - 1, 0) else ai_recipes_day end
    where id = hid;
  else
    update public.households
    set ai_scans_week = case when week_start = settimana
                             then greatest(ai_scans_week - 1, 0) else ai_scans_week end,
        ai_scans_day  = case when ai_day = oggi
                             then greatest(ai_scans_day - 1, 0) else ai_scans_day end
    where id = hid;
  end if;
end;
$fn$;

revoke all on function public.refund_ai_credit_server(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.refund_ai_credit_server(uuid, uuid, text) to service_role;

-- 2. analyzeProduct: tetto di 200 ricerche AI al giorno per utente ----------
-- Non tocca i crediti settimanali; conta sul frigo personale (id = utente).

alter table public.households
  add column if not exists ai_lookups_day  int  not null default 0,
  add column if not exists ai_lookups_date date not null default current_date;

create or replace function public.consume_ai_lookup()
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare ok boolean;
begin
  if auth.uid() is null then return false; end if;
  update public.households
     set ai_lookups_day  = case when ai_lookups_date = current_date then ai_lookups_day + 1 else 1 end,
         ai_lookups_date = current_date
   where id = auth.uid()
     and (ai_lookups_date <> current_date or ai_lookups_day < 200)
  returning true into ok;
  return coalesce(ok, false);
end;
$fn$;

revoke all on function public.consume_ai_lookup() from public, anon;
grant execute on function public.consume_ai_lookup() to authenticated;

-- 3. Segnalazioni tester: massimo 30 l'ora in tutto -------------------------
-- L'insert e' aperto ad anon (pagina pubblica): senza freno uno script riempie il DB.

create index if not exists feedback_tester_created_idx
  on public.feedback_tester (created_at);

create or replace function public.feedback_tester_freno()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if (select count(*) from public.feedback_tester
      where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Troppe segnalazioni, riprova piu'' tardi' using errcode = '54000';
  end if;
  return new;
end;
$fn$;

revoke all on function public.feedback_tester_freno() from public, anon, authenticated;

drop trigger if exists feedback_tester_freno on public.feedback_tester;
create trigger feedback_tester_freno
  before insert on public.feedback_tester
  for each row execute function public.feedback_tester_freno();

-- 4. Carte e sconti fedelta': l'update non puo' spostarli in un'altra famiglia --

drop policy if exists "Household updates cards" on public.loyalty_cards;
create policy "Household updates cards" on public.loyalty_cards
  for update using (user_id = auth.uid() or public.is_household_member(family_id))
  with check ((family_id is null and user_id = auth.uid()) or public.is_household_member(family_id));

drop policy if exists "Household updates discounts" on public.loyalty_discounts;
create policy "Household updates discounts" on public.loyalty_discounts
  for update using (user_id = auth.uid() or public.is_household_member(family_id))
  with check ((family_id is null and user_id = auth.uid()) or public.is_household_member(family_id));

-- 5. RPC: niente execute ad anon (is_household_member resta: la usano le policy) --

revoke execute on function public.join_household(text)    from anon;
revoke execute on function public.leave_household(uuid)   from anon;
revoke execute on function public.consume_ai_credit(text) from anon;

-- 6. FACOLTATIVO, tra 7-10 giorni dal deploy: codici invito solo lunghi -----
-- Il nuovo client crea codici da 10 caratteri. Lanciarlo subito farebbe fallire
-- gli inviti da telefoni ancora sulla versione vecchia (codici da 6).
-- alter table public.family_invites
--   add constraint family_invites_code_lungo check (length(code) >= 10) not valid;

-- 7. Controllo (sola lettura), da guardare a mano ---------------------------
-- Atteso: push_subscriptions solo user_id = auth.uid(); storage per cartella con
-- auth.uid() o is_household_member (mai user_metadata); RLS attiva ovunque.
-- select schemaname, tablename, policyname, cmd, roles, qual, with_check
--   from pg_policies
--  where (schemaname = 'public' and tablename = 'push_subscriptions')
--     or (schemaname = 'storage' and tablename = 'objects')
--  order by 1, 2, 3;
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets;
-- select c.relname, c.relrowsecurity from pg_class c
--   join pg_namespace n on n.oid = c.relnamespace
--  where n.nspname = 'public' and c.relkind = 'r' order by 1;

-- 8. ESEGUITO il 20/12/2026: cartelle dei file solo immagini, max 15 MB ------
update storage.buckets
   set file_size_limit = 15728640,
       allowed_mime_types = array['image/*']
 where id in ('product_images', 'receipts');
