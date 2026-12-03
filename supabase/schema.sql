-- Run this in Supabase: SQL Editor -> New query -> Run

create table if not exists public.users (
  id         bigint generated always as identity primary key,
  name       text        not null,
  email      text        not null unique check (email = lower(email)),
  password   text        not null,
  avatar     text,
  created_at timestamptz not null default now()
);

-- Revoked JWTs (logout / refresh rotation). Shared across all serverless instances.
create table if not exists public.revoked_tokens (
  jti        text primary key,
  expires_at timestamptz not null
);
create index if not exists revoked_tokens_expires_idx on public.revoked_tokens (expires_at);

-- Failed login attempts for throttling.
create table if not exists public.login_attempts (
  id         bigint generated always as identity primary key,
  email      text        not null,
  ip         text        not null,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_email_ip_idx on public.login_attempts (email, ip, created_at);
create index if not exists login_attempts_ip_idx       on public.login_attempts (ip, created_at);

-- Lock the tables down: with RLS on and no policies, the public anon key can read nothing.
-- The server uses the service role key, which bypasses RLS.
alter table public.users          enable row level security;
alter table public.revoked_tokens enable row level security;
alter table public.login_attempts enable row level security;
