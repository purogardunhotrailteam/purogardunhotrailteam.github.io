-- Puro Gardunho · contas e acessos (Supabase)
-- Correr DEPOIS do 01_esquema_e_dados.sql: Supabase > SQL Editor > New query > colar tudo > Run
-- Podes correr mais do que uma vez sem estragar nada.

-- 1) Perfis: uma linha por conta (atleta ou administrador)
create table if not exists perfis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nome_pedido text,
  atleta_id text references atletas(id) on delete set null,
  papel text not null default 'atleta' check (papel in ('atleta','admin')),
  estado text not null default 'pendente' check (estado in ('pendente','ativo','recusado')),
  criado timestamptz not null default now()
);
create unique index if not exists perfis_atleta_unico on perfis (atleta_id) where atleta_id is not null;
alter table perfis enable row level security;

alter table perfis add column if not exists atleta_pedido text references atletas(id) on delete set null;

-- Atletas ainda sem conta ligada (só nomes, só para quem tem sessão): serve para cada pessoa escolher quem é
create or replace function pg_atletas_livres() returns table (id text, nome text) language sql stable security definer set search_path = public as $$
  select a.id, a.nome from atletas a
  where a.ativo and not coalesce(a.menor, false)
    and not exists (select 1 from perfis p where p.atleta_id = a.id)
  order by a.nome;
$$;
-- A própria pessoa liga a sua conta ao atleta: se já está aprovada, liga logo; se está pendente, fica como pedido para o admin confirmar
create or replace function pg_escolher_atleta(a text) returns void language plpgsql security definer set search_path = public as $$
begin
  if a is not null and not exists (select 1 from atletas x where x.id = a and x.ativo and not coalesce(x.menor, false)) then raise exception 'Atleta inválido'; end if;
  if a is not null and exists (select 1 from perfis p where p.atleta_id = a and p.user_id <> auth.uid()) then raise exception 'Esse atleta já tem conta ligada'; end if;
  update perfis set atleta_pedido = a, atleta_id = case when estado = 'ativo' and atleta_id is null then a else atleta_id end where user_id = auth.uid();
end $$;
revoke all on function pg_atletas_livres() from public, anon;
revoke all on function pg_escolher_atleta(text) from public, anon;
grant execute on function pg_atletas_livres() to authenticated;
grant execute on function pg_escolher_atleta(text) to authenticated;

-- Cada pessoa vê e guarda os SEUS dados (data de nascimento, CC, NIF); só os administradores veem os de todos
alter table dados_privados add column if not exists atrp text;  -- nº FPA fica na coluna 'licenca'
drop function if exists pg_meus_dados();
create or replace function pg_meus_dados() returns table (data_nasc date, cc text, nif text, fpa text, atrp text) language sql stable security definer set search_path = public as $$
  select d.data_nasc, d.cc, d.nif, d.licenca, d.atrp from dados_privados d
  join perfis p on p.user_id = auth.uid() and d.atleta_id = coalesce(p.atleta_id, p.atleta_pedido);
$$;
create or replace function pg_guardar_meus_dados(dn date, c text, n text) returns void language plpgsql security definer set search_path = public as $$
declare a text;
begin
  select coalesce(atleta_id, atleta_pedido) into a from perfis where user_id = auth.uid();
  if a is null then raise exception 'Escolhe primeiro o teu nome no plantel'; end if;
  if n is not null and n !~ '^[0-9]{9}$' then raise exception 'O NIF tem 9 dígitos'; end if;
  insert into dados_privados (atleta_id, data_nasc, cc, nif, atualizado)
  values (a, dn, nullif(trim(c), ''), nullif(trim(n), ''), now())
  on conflict (atleta_id) do update set data_nasc = excluded.data_nasc, cc = excluded.cc, nif = excluded.nif, atualizado = now();
end $$;
create or replace function pg_guardar_licencas(f text, t text) returns void language plpgsql security definer set search_path = public as $$
declare a text;
begin
  select coalesce(atleta_id, atleta_pedido) into a from perfis where user_id = auth.uid();
  if a is null then raise exception 'Escolhe primeiro o teu nome no plantel'; end if;
  insert into dados_privados (atleta_id, licenca, atrp, atualizado) values (a, nullif(trim(f), ''), nullif(trim(t), ''), now())
  on conflict (atleta_id) do update set licenca = excluded.licenca, atrp = excluded.atrp, atualizado = now();
end $$;
revoke all on function pg_guardar_licencas(text, text) from public, anon;
grant execute on function pg_guardar_licencas(text, text) to authenticated;
revoke all on function pg_meus_dados() from public, anon;
revoke all on function pg_guardar_meus_dados(date, text, text) from public, anon;
grant execute on function pg_meus_dados() to authenticated;
grant execute on function pg_guardar_meus_dados(date, text, text) to authenticated;

-- 2) Quem é quem (funções usadas pelas regras)
create or replace function pg_membro() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where user_id = auth.uid() and estado = 'ativo');
$$;
create or replace function pg_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where user_id = auth.uid() and estado = 'ativo' and papel = 'admin');
$$;
revoke all on function pg_membro() from public, anon;
revoke all on function pg_admin() from public, anon;
grant execute on function pg_membro() to authenticated;
grant execute on function pg_admin() to authenticated;

-- 3) Cada conta nova cria o seu perfil como PENDENTE (sem acesso até um administrador aprovar)
create or replace function pg_novo_utilizador() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfis (user_id, email, nome_pedido)
  values (new.id, new.email, nullif(trim(new.raw_user_meta_data->>'nome'), ''))
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists pg_novo_utilizador on auth.users;
create trigger pg_novo_utilizador after insert on auth.users for each row execute function pg_novo_utilizador();

-- 4) Regras de acesso
do $$ declare t text; begin
  -- dados da equipa: só lê quem tem conta aprovada; ninguém sem sessão
  foreach t in array array['atletas','provas','distancias','inscricoes','resultados'] loop
    execute format('drop policy if exists "ler publico" on %I', t);
    execute format('drop policy if exists "membros leem" on %I', t);
    execute format('create policy "membros leem" on %I for select to authenticated using (pg_membro())', t);
    execute format('revoke all on %I from anon', t);
  end loop;
  -- escrever (e dados privados, publicações): só administradores
  foreach t in array array['atletas','provas','distancias','inscricoes','resultados','dados_privados','publicacoes'] loop
    execute format('drop policy if exists "admin escreve" on %I', t);
    execute format('drop policy if exists "admins escrevem" on %I', t);
    execute format('create policy "admins escrevem" on %I for all to authenticated using (pg_admin()) with check (pg_admin())', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;

drop policy if exists "ver proprio ou admin" on perfis;
create policy "ver proprio ou admin" on perfis for select to authenticated using (user_id = auth.uid() or pg_admin());
drop policy if exists "admin altera perfis" on perfis;
create policy "admin altera perfis" on perfis for update to authenticated using (pg_admin()) with check (pg_admin());
revoke all on perfis from anon;

-- 5) As contas que já existem (criadas por convite, antes do registo dos atletas) passam a administradores
-- (só corre se ainda não existir nenhum administrador; assim, voltar a correr este ficheiro nunca promove atletas)
insert into perfis (user_id, email, papel, estado)
select id, email, 'admin', 'ativo' from auth.users
where not exists (select 1 from perfis where papel = 'admin' and estado = 'ativo')
on conflict (user_id) do update set papel = 'admin', estado = 'ativo';

-- Confirma: deve aparecer só a tua conta e a do teu colega
select email, papel, estado from perfis order by criado;
