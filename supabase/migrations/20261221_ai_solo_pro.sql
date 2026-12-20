-- FrigoRadar: AI solo con PRO pagato, prova di 7 giorni per l'app web (decisione del 20/12/2026).
-- Da lanciare a mano nell'editor SQL di Supabase, PRIMA del deploy del codice.
-- Idempotente: si puo' rilanciare (la data della prova e' fissa, rilanciarlo non la allunga).
--
-- 1. consume_ai_credit(kind): foto prodotto, scontrino, ricette e ricerca prodotto
--    ('scan' | 'recipe' | 'lookup') solo se households.plan = 'pro'. Il piano lo
--    scrive solo il webhook Stripe (service role). Niente crediti settimanali,
--    niente AI durante la prova. Restano i tetti giornalieri anti-abuso anche per i PRO.
--    Il PRO della famiglia vale per tutti i membri, come prima.
-- 2. consume_ai_lookup(): la usa il codice vecchio di analyzeProduct; stessa regola,
--    cosi' lo SQL chiude il rubinetto anche prima del deploy.
-- 3. handle_new_user: i nuovi account partono con 7 giorni di prova (come dal 31/08).
-- 4. Prova per chi c'era gia': chi non e' PRO e ha la prova assente, scaduta o
--    piu' corta riceve la prova fino al 28/12/2026 00:00 ora italiana.
--
-- Su Supabase "revoke ... from public" NON toglie l'execute ad anon e
-- authenticated: qui si revoca sempre per nome.

alter table public.households
  add column if not exists trial_until     timestamptz,
  add column if not exists ai_day          date not null default current_date,
  add column if not exists ai_recipes_day  int  not null default 0,
  add column if not exists ai_scans_day    int  not null default 0,
  add column if not exists ai_lookups_day  int  not null default 0,
  add column if not exists ai_lookups_date date not null default current_date;

-- 1. AI solo PRO ---------------------------------------------------------------
create or replace function public.consume_ai_credit(kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  hid   uuid;
  h     public.households%rowtype;
  oggi  date := current_date;
  tetto int;
  usati int;
begin
  if auth.uid() is null then
    return jsonb_build_object('allowed', false, 'reason', 'pro_required');
  end if;
  if kind is null or kind not in ('scan', 'recipe', 'lookup') then
    return jsonb_build_object('allowed', false, 'reason', 'kind');
  end if;

  -- la household "corrente" arriva dal metadata, ma vale solo se ne fai parte
  hid := coalesce((auth.jwt() -> 'user_metadata' ->> 'family_id')::uuid, auth.uid());
  if not exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = auth.uid()
  ) then
    hid := auth.uid();
  end if;

  select * into h from public.households where id = hid for update;
  if not found or h.plan is distinct from 'pro' then
    return jsonb_build_object('allowed', false, 'reason', 'pro_required');
  end if;

  -- Tetto giornaliero: un freno all'abuso, non un piano. Numeri larghi.
  if kind = 'lookup' then
    if h.ai_lookups_date is distinct from oggi then h.ai_lookups_day := 0; end if;
    if h.ai_lookups_day >= 200 then
      return jsonb_build_object('allowed', false, 'reason', 'daily_cap', 'limit', 200, 'resets_at', oggi + 1);
    end if;
    update public.households
       set ai_lookups_day = h.ai_lookups_day + 1, ai_lookups_date = oggi
     where id = hid;
  else
    if h.ai_day is distinct from oggi then
      h.ai_recipes_day := 0;
      h.ai_scans_day := 0;
    end if;
    if kind = 'recipe' then
      tetto := 30;  usati := h.ai_recipes_day;
    else
      tetto := 100; usati := h.ai_scans_day;
    end if;
    if usati >= tetto then
      return jsonb_build_object('allowed', false, 'reason', 'daily_cap', 'limit', tetto, 'resets_at', oggi + 1);
    end if;
    update public.households
       set ai_day         = oggi,
           ai_recipes_day = h.ai_recipes_day + case when kind = 'recipe' then 1 else 0 end,
           ai_scans_day   = h.ai_scans_day   + case when kind = 'scan'   then 1 else 0 end
     where id = hid;
  end if;

  return jsonb_build_object('allowed', true, 'unlimited', true);
end;
$fn$;

revoke all on function public.consume_ai_credit(text) from public, anon;
grant execute on function public.consume_ai_credit(text) to authenticated;

-- 2. Codice vecchio di analyzeProduct: stessa regola --------------------------
create or replace function public.consume_ai_lookup()
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  return coalesce((public.consume_ai_credit('lookup') ->> 'allowed')::boolean, false);
end;
$fn$;

revoke all on function public.consume_ai_lookup() from public, anon;
grant execute on function public.consume_ai_lookup() to authenticated;

-- 3. Nuovi account: 7 giorni di prova --------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.households (id, name, trial_until)
  values (new.id, 'Casa', now() + interval '7 days')
  on conflict (id) do nothing;
  insert into public.household_members (household_id, user_id, role)
  values (new.id, new.id, 'admin')
  on conflict (household_id, user_id) do nothing;
  return new;
end;
$fn$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- 4. Chi c'era gia': prova fino al 28/12/2026 00:00 (ora italiana) --------------
-- Data fissa e non now(): rilanciare lo SQL non regala altri giorni.
update public.households
   set trial_until = timestamptz '2026-12-28 00:00:00+01'
 where plan is distinct from 'pro'
   and (trial_until is null or trial_until < timestamptz '2026-12-28 00:00:00+01');

-- 5. Controllo (sola lettura) -------------------------------------------------
-- select plan, count(*), min(trial_until), max(trial_until) from public.households group by plan;
-- Atteso: consume_ai_credit e consume_ai_lookup eseguibili da authenticated, non da anon.
-- select p.proname, r.rolname, has_function_privilege(r.oid, p.oid, 'execute')
--   from pg_proc p cross join pg_roles r
--  where p.proname in ('consume_ai_credit', 'consume_ai_lookup')
--    and r.rolname in ('anon', 'authenticated');
