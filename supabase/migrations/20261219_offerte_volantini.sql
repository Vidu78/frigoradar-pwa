-- FrigoRadar: offerte dei volantini dei supermercati.
-- Le scrive solo il cron /api/cronOfferte (service role); gli utenti le leggono.
-- Sono dati pubblici dei volantini, nessun dato personale. Idempotente.

create table if not exists public.offerte (
  id           bigint generated always as identity primary key,
  catena       text not null check (catena ~ '^[a-z0-9-]{2,30}$'),
  nome         text not null check (length(nome) between 2 and 200),
  formato      text not null default '' check (length(formato) <= 80),
  prezzo       numeric(8,2) not null check (prezzo > 0 and prezzo < 10000),
  prezzo_pieno numeric(8,2) check (prezzo_pieno is null or prezzo_pieno > 0),
  valida_dal   date,
  valida_al    date not null,
  fonte        text check (length(fonte) <= 300),
  aggiornata   timestamptz not null default now(),
  unique (catena, nome, formato, valida_al)
);

create index if not exists offerte_catena_al on public.offerte (catena, valida_al);

alter table public.offerte enable row level security;

-- Si leggono solo le offerte ancora valide; scrive solo il service role.
drop policy if exists "offerte valide leggibili" on public.offerte;
create policy "offerte valide leggibili" on public.offerte
  for select to authenticated using (valida_al >= current_date);

revoke all on public.offerte from anon, authenticated;
grant select on public.offerte to authenticated;
grant select, insert, update, delete on public.offerte to service_role;
