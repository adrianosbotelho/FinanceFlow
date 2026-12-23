-- Chaves de acesso (passkeys/WebAuthn) do login do mobile com Face ID. Guarda só a parte pública; a
-- privada fica no aparelho. Usado pelo login do financeflow-web-mobile; revogar = preencher revoked_at.
create table if not exists public.passkeys (
  id text primary key,                        -- credential ID (base64url)
  public_key text not null,                   -- chave pública COSE (base64url)
  counter bigint not null default 0,          -- contador de assinaturas (0 nas chaves sincronizadas)
  transports text[] not null default '{}',
  label text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

alter table public.passkeys enable row level security;
revoke all on table public.passkeys from anon, authenticated;
