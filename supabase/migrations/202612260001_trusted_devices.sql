-- Trusted devices for 60-day Email OTP bypass (users manage/revoke via server functions)
create table if not exists public.trusted_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  device_label text not null default 'Web Browser',
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index if not exists idx_trusted_devices_user_active
  on public.trusted_devices (user_id, expires_at)
  where revoked_at is null;

alter table public.trusted_devices enable row level security;

drop policy if exists "Users read own trusted devices" on public.trusted_devices;
create policy "Users read own trusted devices"
  on public.trusted_devices
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke insert, update, delete on public.trusted_devices from anon, authenticated;
grant select on public.trusted_devices to authenticated;
