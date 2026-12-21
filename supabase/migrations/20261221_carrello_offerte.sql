-- Carrello offerte: la voce della spesa presa da un volantino porta con se'
-- una copia dell'offerta (catena, prezzo, formato, date). Resta anche quando
-- l'offerta scade e sparisce dalla tabella offerte.
-- La tabella esiste gia' con RLS e GRANT: serve solo la colonna.
alter table public.shopping_items
  add column if not exists offerta jsonb
  check (offerta is null or (jsonb_typeof(offerta) = 'object' and length(offerta::text) < 1000));
