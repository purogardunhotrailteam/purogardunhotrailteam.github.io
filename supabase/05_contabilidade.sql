-- Puro Gardunho · contabilidade (Supabase)
-- Correr DEPOIS do 04: Supabase > SQL Editor > New query > colar tudo > Run
-- Podes correr mais do que uma vez sem estragar nada. Só os administradores veem e escrevem.

create table if not exists movimentos (
  id bigint generated always as identity primary key,
  data date not null default current_date,
  tipo text not null check (tipo in ('entrada','saida')),
  valor numeric(12,2) not null check (valor > 0),
  descricao text not null default '',
  criado timestamptz not null default now()
);
alter table movimentos enable row level security;
drop policy if exists "admins gerem movimentos" on movimentos;
create policy "admins gerem movimentos" on movimentos for all to authenticated using (pg_admin()) with check (pg_admin());
revoke all on movimentos from anon;
