-- Puro Gardunho · estados Interessado / Inscrito / Ausente (Supabase)
-- Correr DEPOIS do 03: Supabase > SQL Editor > New query > colar tudo > Run
-- Podes correr mais do que uma vez sem estragar nada.

-- 1) A tabela passa a aceitar também "ausente" (inscrito que avisa que não vai)
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.inscricoes'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%estado%' loop
    execute format('alter table inscricoes drop constraint %I', c);
  end loop;
end $$;
alter table inscricoes add constraint inscricoes_estado_check check (estado in ('inscrito','interessado','ausente'));

-- 2) Cada atleta muda o SEU estado numa distância de uma prova futura: interessado, inscrito, ausente ou nenhum (remove)
create or replace function pg_estado(d bigint, novo text) returns void language plpgsql security definer set search_path = public as $$
declare a text;
begin
  a := pg_meu_atleta();
  if a is null then raise exception 'Liga primeiro a tua conta ao teu nome no plantel'; end if;
  if novo not in ('interessado','inscrito','ausente','nenhum') then raise exception 'Estado inválido'; end if;
  if not exists (select 1 from distancias x join provas p on p.id = x.prova_id where x.id = d and p.data >= current_date) then
    raise exception 'Só podes mudar o estado em provas que ainda não aconteceram';
  end if;
  if novo = 'nenhum' then
    delete from inscricoes where distancia_id = d and atleta_id = a;
  else
    insert into inscricoes (distancia_id, atleta_id, estado) values (d, a, novo)
    on conflict (distancia_id, atleta_id) do update set estado = excluded.estado;
  end if;
end $$;
revoke all on function pg_estado(bigint, text) from public, anon;
grant execute on function pg_estado(bigint, text) to authenticated;
