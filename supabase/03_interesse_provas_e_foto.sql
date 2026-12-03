-- Puro Gardunho · interesse em provas, novas provas e foto (Supabase)
-- Correr DEPOIS do 02: Supabase > SQL Editor > New query > colar tudo > Run
-- Podes correr mais do que uma vez sem estragar nada.

-- A pessoa a quem esta conta está ligada (só contas aprovadas)
create or replace function pg_meu_atleta() returns text language sql stable security definer set search_path = public as $$
  select atleta_id from perfis where user_id = auth.uid() and estado = 'ativo';
$$;

-- Marcar / desmarcar "tenho interesse" numa distância (só provas futuras; não mexe em quem já está inscrito)
create or replace function pg_interesse(d bigint, quer boolean) returns void language plpgsql security definer set search_path = public as $$
declare a text;
begin
  a := pg_meu_atleta();
  if a is null then raise exception 'Liga primeiro a tua conta ao teu nome no plantel'; end if;
  if not exists (select 1 from distancias x join provas p on p.id = x.prova_id where x.id = d and p.data >= current_date) then
    raise exception 'Só podes mostrar interesse em provas que ainda não aconteceram';
  end if;
  if quer then
    insert into inscricoes (distancia_id, atleta_id, estado) values (d, a, 'interessado') on conflict (distancia_id, atleta_id) do nothing;
  else
    delete from inscricoes where distancia_id = d and atleta_id = a and estado = 'interessado';
  end if;
end $$;

-- Qualquer atleta aprovado pode acrescentar uma prova ao calendário (os administradores corrigem depois, se for preciso)
create or replace function pg_nova_prova(n text, dt date, loc text, tp text, ds text[], eu boolean) returns text language plpgsql security definer set search_path = public as $$
declare a text; pid text; base text; k int := 1; dd text; i int := 0;
begin
  a := pg_meu_atleta();
  if a is null then raise exception 'Liga primeiro a tua conta ao teu nome no plantel'; end if;
  n := trim(n);
  if n is null or length(n) < 3 or length(n) > 120 then raise exception 'Escreve o nome da prova'; end if;
  if dt is null or dt < current_date then raise exception 'A data tem de ser hoje ou no futuro'; end if;
  if tp is null or tp not in ('Trail', 'Atletismo') then tp := 'Trail'; end if;
  if ds is null or array_length(ds, 1) is null then raise exception 'Indica pelo menos uma distância'; end if;
  if exists (select 1 from provas where data = dt and lower(nome) = lower(n)) then raise exception 'Essa prova já está no calendário'; end if;
  base := regexp_replace(lower(translate(n, 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'aaaaaeeeeiiiiooooouuuucaaaaaeeeeiiiiooooouuuuc')), '[^a-z0-9]+', '-', 'g');
  base := trim(both '-' from base) || '-' || to_char(dt, 'YYYY');
  pid := base;
  while exists (select 1 from provas where id = pid) loop k := k + 1; pid := base || '-' || k; end loop;
  insert into provas (id, data, nome, local, tipo) values (pid, dt, n, nullif(trim(loc), ''), tp);
  foreach dd in array ds loop
    dd := trim(dd);
    if dd <> '' and length(dd) <= 40 and i < 8 then
      insert into distancias (prova_id, dist, min, ordem) values (pid, dd, 3, i) on conflict (prova_id, dist) do nothing;
      i := i + 1;
    end if;
  end loop;
  if i = 0 then delete from provas where id = pid; raise exception 'Indica pelo menos uma distância'; end if;
  if eu then
    insert into inscricoes (distancia_id, atleta_id, estado) select id, a, 'interessado' from distancias where prova_id = pid on conflict do nothing;
  end if;
  return pid;
end $$;

-- A foto de cada atleta (guardada já reduzida, só visível para quem tem conta aprovada; menores nunca têm foto)
create or replace function pg_minha_foto(f text) returns void language plpgsql security definer set search_path = public as $$
declare a text;
begin
  a := pg_meu_atleta();
  if a is null then raise exception 'Liga primeiro a tua conta ao teu nome no plantel'; end if;
  if exists (select 1 from atletas where id = a and menor) then raise exception 'Os menores não têm foto na app'; end if;
  if f is not null and f <> '' and (f !~ '^data:image/jpeg;base64,' or length(f) > 120000) then raise exception 'Imagem inválida ou demasiado grande'; end if;
  update atletas set foto = nullif(f, '') where id = a;
end $$;

revoke all on function pg_meu_atleta() from public, anon;
revoke all on function pg_interesse(bigint, boolean) from public, anon;
revoke all on function pg_nova_prova(text, date, text, text, text[], boolean) from public, anon;
revoke all on function pg_minha_foto(text) from public, anon;
grant execute on function pg_meu_atleta() to authenticated;
grant execute on function pg_interesse(bigint, boolean) to authenticated;
grant execute on function pg_nova_prova(text, date, text, text, text[], boolean) to authenticated;
grant execute on function pg_minha_foto(text) to authenticated;
