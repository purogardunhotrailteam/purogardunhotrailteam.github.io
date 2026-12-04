-- Puro Gardunho · reforço de segurança (Supabase)
-- Correr DEPOIS do 05: Supabase > SQL Editor > New query > colar tudo > Run
-- Podes correr mais do que uma vez sem estragar nada.
--
-- Problema corrigido: quem acabava de criar conta (ainda sem aprovação) podia escolher o nome de outro atleta
-- e, por esse caminho, LER ou SOBRESCREVER a data de nascimento, CC e NIF desse atleta.
-- Agora: só as contas aprovadas e ligadas a um atleta mexem nos dados desse atleta; quem está pendente só vê e
-- só altera os dados que ele próprio escreveu.

alter table dados_privados add column if not exists dono uuid;

create or replace function pg_meus_dados() returns table (data_nasc date, cc text, nif text, fpa text, atrp text) language sql stable security definer set search_path = public as $$
  select d.data_nasc, d.cc, d.nif, d.licenca, d.atrp from dados_privados d
  join perfis p on p.user_id = auth.uid()
   and ((p.atleta_id is not null and d.atleta_id = p.atleta_id)
     or (p.atleta_id is null and d.atleta_id = p.atleta_pedido and d.dono = auth.uid()));
$$;

create or replace function pg_guardar_meus_dados(dn date, c text, n text) returns void language plpgsql security definer set search_path = public as $$
declare pf perfis%rowtype; a text; ex dados_privados%rowtype;
begin
  select * into pf from perfis where user_id = auth.uid();
  a := coalesce(pf.atleta_id, pf.atleta_pedido);
  if a is null then raise exception 'Escolhe primeiro o teu nome no plantel'; end if;
  if n is not null and n !~ '^[0-9]{9}$' then raise exception 'O NIF tem 9 dígitos'; end if;
  if pf.atleta_id is not null then
    insert into dados_privados (atleta_id, data_nasc, cc, nif, atualizado)
    values (a, dn, nullif(trim(c), ''), nullif(trim(n), ''), now())
    on conflict (atleta_id) do update set data_nasc = excluded.data_nasc, cc = excluded.cc, nif = excluded.nif, atualizado = now();
  else
    select * into ex from dados_privados where atleta_id = a;
    if found and ex.dono is distinct from auth.uid() then
      raise exception 'Esses dados já estão registados. Fala com a direção da equipa.';
    end if;
    insert into dados_privados (atleta_id, data_nasc, cc, nif, dono, atualizado)
    values (a, dn, nullif(trim(c), ''), nullif(trim(n), ''), auth.uid(), now())
    on conflict (atleta_id) do update set data_nasc = excluded.data_nasc, cc = excluded.cc, nif = excluded.nif, dono = auth.uid(), atualizado = now();
  end if;
end $$;

create or replace function pg_guardar_licencas(f text, t text) returns void language plpgsql security definer set search_path = public as $$
declare a text;
begin
  select atleta_id into a from perfis where user_id = auth.uid() and estado = 'ativo';
  if a is null then raise exception 'A tua conta ainda não foi aprovada'; end if;
  insert into dados_privados (atleta_id, licenca, atrp, atualizado) values (a, nullif(trim(f), ''), nullif(trim(t), ''), now())
  on conflict (atleta_id) do update set licenca = excluded.licenca, atrp = excluded.atrp, atualizado = now();
end $$;
