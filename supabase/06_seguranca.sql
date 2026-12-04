-- Puro Gardunho · reforço de segurança (Supabase)
-- Correr DEPOIS do 05: Supabase > SQL Editor > New query > colar tudo > Run
-- Podes correr mais do que uma vez sem estragar nada.
--
-- Problema corrigido: quem acabava de criar conta (ainda sem aprovação) podia escolher o nome de outro atleta
-- e, por esse caminho, LER ou ALTERAR a data de nascimento, CC, NIF, nº FPA e ATRP desse atleta.
-- Agora só contas APROVADAS e LIGADAS a um atleta leem ou alteram os dados desse atleta.
-- (Detetado numa revisão de segurança feita por um colega do Tiago.)

alter table dados_privados drop column if exists dono;

create or replace function pg_meus_dados() returns table (data_nasc date, cc text, nif text, fpa text, atrp text)
language sql stable security definer set search_path = public as $$
  select d.data_nasc, d.cc, d.nif, d.licenca, d.atrp from dados_privados d
  join perfis p on p.user_id = auth.uid() and p.estado = 'ativo' and d.atleta_id = p.atleta_id;
$$;

create or replace function pg_guardar_meus_dados(dn date, c text, n text) returns void
language plpgsql security definer set search_path = public as $$
declare a text;
begin
  select atleta_id into a from perfis where user_id = auth.uid() and estado = 'ativo';
  if a is null then raise exception 'A tua conta ainda não foi aprovada e ligada a um atleta'; end if;
  if n is not null and n !~ '^[0-9]{9}$' then raise exception 'O NIF tem 9 dígitos'; end if;
  insert into dados_privados (atleta_id, data_nasc, cc, nif, atualizado)
  values (a, dn, nullif(trim(c), ''), nullif(trim(n), ''), now())
  on conflict (atleta_id) do update set data_nasc = excluded.data_nasc, cc = excluded.cc, nif = excluded.nif, atualizado = now();
end $$;

create or replace function pg_guardar_licencas(f text, t text) returns void
language plpgsql security definer set search_path = public as $$
declare a text;
begin
  select atleta_id into a from perfis where user_id = auth.uid() and estado = 'ativo';
  if a is null then raise exception 'A tua conta ainda não foi aprovada e ligada a um atleta'; end if;
  insert into dados_privados (atleta_id, licenca, atrp, atualizado) values (a, nullif(trim(f), ''), nullif(trim(t), ''), now())
  on conflict (atleta_id) do update set licenca = excluded.licenca, atrp = excluded.atrp, atualizado = now();
end $$;
