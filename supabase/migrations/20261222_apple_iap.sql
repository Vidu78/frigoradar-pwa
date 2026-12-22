-- Abbonamenti PRO comprati nell'app iOS (StoreKit). Le scrive solo il service
-- role da /api/appleVerify e /api/appleNotifications.
alter table public.households
  add column if not exists apple_original_transaction_id text,
  add column if not exists apple_expires_at timestamptz;
