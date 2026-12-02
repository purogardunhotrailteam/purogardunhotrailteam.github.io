-- Puro Gardunho · esquema da base de dados (Supabase)
-- Correr uma vez em: Supabase > SQL Editor > New query > colar tudo > Run

create table if not exists atletas (
  id text primary key, nome text not null, sexo text, escalao text,
  menor boolean not null default false, foto text, ativo boolean not null default true
);
create table if not exists provas (
  id text primary key, data date not null, nome text not null, local text, tipo text, fotos text
);
create table if not exists distancias (
  id bigint generated always as identity primary key,
  prova_id text not null references provas(id) on delete cascade,
  dist text not null, min int not null default 3, col_lugar int, col_total int, ordem int not null default 0,
  unique (prova_id, dist)
);
create table if not exists inscricoes (
  distancia_id bigint not null references distancias(id) on delete cascade,
  atleta_id text not null references atletas(id) on delete cascade,
  estado text not null check (estado in ('inscrito','interessado')),
  primary key (distancia_id, atleta_id)
);
create table if not exists resultados (
  id bigint generated always as identity primary key,
  atleta_id text not null references atletas(id) on delete cascade,
  distancia_id bigint not null references distancias(id) on delete cascade,
  tempo text, ritmo text,
  geral_l int, geral_t int, gen_l int, gen_t int, esc_l int, esc_t int, esc_nome text,
  unique (atleta_id, distancia_id)
);
-- Só administradores (utilizadores com sessão iniciada)
create table if not exists dados_privados (
  atleta_id text primary key references atletas(id) on delete cascade,
  data_nasc date, cc text, nif text, licenca text, contacto text, notas text,
  atualizado timestamptz not null default now()
);
create table if not exists publicacoes (
  id bigint generated always as identity primary key, criado timestamptz not null default now(),
  prova_id text references provas(id) on delete set null,
  rede text, titulo text, legenda text, imagem text
);

-- Segurança (RLS): o público só lê; só quem tem sessão escreve; dados privados e publicações só com sessão.
do $$ declare t text; begin
  foreach t in array array['atletas','provas','distancias','inscricoes','resultados','dados_privados','publicacoes'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  foreach t in array array['atletas','provas','distancias','inscricoes','resultados'] loop
    execute format('drop policy if exists "ler publico" on %I', t);
    execute format('create policy "ler publico" on %I for select to anon, authenticated using (true)', t);
  end loop;
  foreach t in array array['atletas','provas','distancias','inscricoes','resultados','dados_privados','publicacoes'] loop
    execute format('drop policy if exists "admin escreve" on %I', t);
    execute format('create policy "admin escreve" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Dados iniciais da época 2026/27

insert into atletas (id,nome,sexo,escalao,menor) values ('bruno-serra','Bruno Serra','M',null,false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('catarina-palmeiro','Catarina Palmeiro','F',null,false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('edgar-salvado','Edgar Salvado','M','M40',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('helder-correia','Helder Correia','M','M55',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('helder-neves','Helder Neves','M','M40',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('ilda-santos','Ilda Santos','F','F50',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('joao-antunes','João Antunes','M','M Sénior',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('joao-moreira','João Moreira','M','M45',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('joao-roque','João Roque','M',null,false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('luis-afonso','Luís Afonso','M','M45',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('nuno-calvario','Nuno Calvário','M','M40',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('ricardo-goncalves','Ricardo Gonçalves','M','M40',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('ricardo-silva','Ricardo Silva','M','M40',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('tiago-afonso','Tiago Afonso','M','M40',false) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('jovem-n','N.','F','F Sub-12',true) on conflict (id) do nothing;
insert into atletas (id,nome,sexo,escalao,menor) values ('jovem-ia','I. A.','F','F Sub-10',true) on conflict (id) do nothing;
insert into provas (id,data,nome,local,tipo) values ('estrelacor-2026','2026-10-03','Estrelaçor','Penhas da Saúde','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('estrelacor-2026','16K Sprint',3,2,8,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('estrelacor-2026','32K Trail',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('12h-covilha-2026','2026-10-05','12H Ultra Resistência em pista','Covilhã','Pista') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('12h-covilha-2026','400 m (12 horas)',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('adufe-2026','2026-10-17','Trail por Terras do Adufe','Penha Garcia','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('adufe-2026','14K Mini',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('adufe-2026','21K Sprint',3,4,6,1) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('adufe-2026','30K Trail',3,null,null,2) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('estrela-road-2026','2026-10-25','Estrela Road Challenge','Manteigas','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('estrela-road-2026','42 km Relay',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('estrela-road-2026','42 km',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('pero-viseu-2026','2026-10-25','GP Re-Viver Pêro Viseu','Pêro Viseu','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('pero-viseu-2026','10 km',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('cruz-alta-2026','2026-11-01','Sintra Trail Cruz Alta','Sintra','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('cruz-alta-2026','20K',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('benquerencas-2026','2026-11-14','Backyard Benquerenças','Benquerenças','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('benquerencas-2026','Ultra',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('trabulo-2026','2026-11-22','Trail do Trabulo','Sátão','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('trabulo-2026','15K Mini',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('trabulo-2026','25K Trail',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('restauradores-2026','2026-11-30','Corrida dos Restauradores','Fundão','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('restauradores-2026','10 km',3,5,20,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('restauradores-2026','560 m (jovens)',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('gpa-conceicao-2026','2026-12-08','GPA N.S. Conceição','Covilhã','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('gpa-conceicao-2026','10 km',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'edgar-salvado','inscrito' from distancias where prova_id='gpa-conceicao-2026' and dist='10 km' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='gpa-conceicao-2026' and dist='10 km' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-neves','inscrito' from distancias where prova_id='gpa-conceicao-2026' and dist='10 km' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'joao-moreira','inscrito' from distancias where prova_id='gpa-conceicao-2026' and dist='10 km' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'tiago-afonso','inscrito' from distancias where prova_id='gpa-conceicao-2026' and dist='10 km' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('picos-acor-2026','2026-12-13','Desafio Picos do Açor','Arganil','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('picos-acor-2026','18K Sprint',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='picos-acor-2026' and dist='18K Sprint' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'tiago-afonso','interessado' from distancias where prova_id='picos-acor-2026' and dist='18K Sprint' on conflict do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('picos-acor-2026','30K Trail',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'tiago-afonso','interessado' from distancias where prova_id='picos-acor-2026' and dist='30K Trail' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('silvestre-guarda-2026','2026-12-13','III São Silvestre da Guarda','Guarda','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('silvestre-guarda-2026','9 km',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'joao-roque','inscrito' from distancias where prova_id='silvestre-guarda-2026' and dist='9 km' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'ricardo-goncalves','inscrito' from distancias where prova_id='silvestre-guarda-2026' and dist='9 km' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('cherry-2026','2026-12-19','Cherry Winter Run','Paúl, Covilhã','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('cherry-2026','10 km',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'ricardo-goncalves','interessado' from distancias where prova_id='cherry-2026' and dist='10 km' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('vila-madeiro-2026','2026-12-23','S. Silvestre Vila Madeiro','Penamacor','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('vila-madeiro-2026','8 km',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='vila-madeiro-2026' and dist='8 km' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'tiago-afonso','interessado' from distancias where prova_id='vila-madeiro-2026' and dist='8 km' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('silvestre-covilha-2026','2026-12-26','46.ª Corrida de S. Silvestre','Covilhã','Estrada') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('silvestre-covilha-2026','10 km',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'ricardo-goncalves','interessado' from distancias where prova_id='silvestre-covilha-2026' and dist='10 km' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('serra-aire-2027','2027-01-24','Trail Serra d''Aire','Bairro, Ourém','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('serra-aire-2027','14K Mini',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('serra-aire-2027','22K Sprint',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='serra-aire-2027' and dist='22K Sprint' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'nuno-calvario','inscrito' from distancias where prova_id='serra-aire-2027' and dist='22K Sprint' on conflict do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('serra-aire-2027','38K Trail',3,null,null,2) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('foz-coa-2027','2027-02-21','Foz Côa Douro Trail Adventure','Vila Nova de Foz Côa','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('foz-coa-2027','17K Sprint',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='foz-coa-2027' and dist='17K Sprint' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'nuno-calvario','inscrito' from distancias where prova_id='foz-coa-2027' and dist='17K Sprint' on conflict do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-neves','interessado' from distancias where prova_id='foz-coa-2027' and dist='17K Sprint' on conflict do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('foz-coa-2027','30K Trail',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('caramulo-2027','2027-03-21','Caramulo Magic Trail','Caramulo, Tondela','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('caramulo-2027','21K Sprint',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='caramulo-2027' and dist='21K Sprint' on conflict do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('caramulo-2027','32K Longo',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('texugo-2027','2027-04-04','Trail do Texugo','Redondo, Évora','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('texugo-2027','15K Sprint',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='texugo-2027' and dist='15K Sprint' on conflict do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('texugo-2027','30K Longo',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('omd-2027','2027-05-02','OMD by UTMB','Seia','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('omd-2027','22K',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='omd-2027' and dist='22K' on conflict do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('omd-2027','52K',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into provas (id,data,nome,local,tipo) values ('luso-bussaco-2027','2027-05-09','Trilhos Luso-Bussaco','Luso','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('luso-bussaco-2027','12K',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='luso-bussaco-2027' and dist='12K' on conflict do nothing;
insert into provas (id,data,nome,local,tipo) values ('serra-freita-2027','2027-06-23','UT Serra da Freita','Arouca','Trail') on conflict (id) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('serra-freita-2027','21K Sprint',3,null,null,0) on conflict (prova_id,dist) do nothing;
insert into distancias (prova_id,dist,min,col_lugar,col_total,ordem) values ('serra-freita-2027','32K Longo',3,null,null,1) on conflict (prova_id,dist) do nothing;
insert into inscricoes (distancia_id,atleta_id,estado) select id,'helder-correia','inscrito' from distancias where prova_id='serra-freita-2027' and dist='32K Longo' on conflict do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'edgar-salvado',id,'1:20:06','5''00"',5,97,5,62,1,11,'M40' from distancias where prova_id='estrelacor-2026' and dist='16K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'nuno-calvario',id,'1:33:40','5''51"',17,97,16,62,3,11,'M40' from distancias where prova_id='estrelacor-2026' and dist='16K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'luis-afonso',id,'1:34:13','5''53"',22,97,21,62,1,8,'M50' from distancias where prova_id='estrelacor-2026' and dist='16K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'helder-correia',id,'1:49:33','6''51"',36,97,34,62,3,7,'M55' from distancias where prova_id='estrelacor-2026' and dist='16K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'helder-neves',id,'1:49:48','6''52"',37,97,35,62,6,11,'M40' from distancias where prova_id='estrelacor-2026' and dist='16K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'ilda-santos',id,'2:03:01','7''41"',54,97,7,35,2,9,'F50' from distancias where prova_id='estrelacor-2026' and dist='16K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'catarina-palmeiro',id,'60,4 km','11''52"',2,2,2,2,1,1,'F' from distancias where prova_id='12h-covilha-2026' and dist='400 m (12 horas)' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'tiago-afonso',id,'1:15:39','5''24"',11,57,11,37,2,4,'M40' from distancias where prova_id='adufe-2026' and dist='14K Mini' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'nuno-calvario',id,'2:08:02','6''06"',14,48,14,40,4,11,'M40' from distancias where prova_id='adufe-2026' and dist='21K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'luis-afonso',id,'2:09:16','6''09"',15,48,15,40,2,6,'M50' from distancias where prova_id='adufe-2026' and dist='21K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'helder-correia',id,'2:26:55','7''00"',27,48,26,40,2,5,'M55' from distancias where prova_id='adufe-2026' and dist='21K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'ilda-santos',id,'2:34:25','7''21"',36,48,4,8,2,3,'F50' from distancias where prova_id='adufe-2026' and dist='21K Sprint' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'tiago-afonso',id,'3:26:38','4''55"',4,22,4,22,4,22,'M40' from distancias where prova_id='estrela-road-2026' and dist='42 km Relay' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'ricardo-goncalves',id,'3:49:39','5''28"',7,105,7,91,5,30,'M40' from distancias where prova_id='estrela-road-2026' and dist='42 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'joao-moreira',id,'2:00:31','6''02"',65,329,58,299,11,39,'M45' from distancias where prova_id='cruz-alta-2026' and dist='20K' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'tiago-afonso',id,'40:03','4''00"',38,496,38,364,7,62,'M40' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'edgar-salvado',id,'40:07','4''01"',39,496,39,364,8,62,'M40' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'ricardo-goncalves',id,'40:46','4''05"',47,496,47,364,12,62,'M40' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'joao-antunes',id,'40:57','4''06"',51,496,51,364,12,100,'M Sénior' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'ricardo-silva',id,'42:54','4''17"',73,496,73,364,17,62,'M40' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'luis-afonso',id,'44:42','4''28"',92,496,90,364,11,51,'M45' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'ilda-santos',id,'49:51','4''59"',196,496,11,132,3,9,'F50' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'helder-neves',id,'51:32','5''09"',232,496,212,364,37,62,'M40' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'helder-correia',id,'54:21','5''26"',289,496,250,364,7,15,'M55' from distancias where prova_id='restauradores-2026' and dist='10 km' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'jovem-n',id,'2:07','3''47"',14,41,4,21,4,21,'F Sub-12' from distancias where prova_id='restauradores-2026' and dist='560 m (jovens)' on conflict (atleta_id,distancia_id) do nothing;
insert into resultados (atleta_id,distancia_id,tempo,ritmo,geral_l,geral_t,gen_l,gen_t,esc_l,esc_t,esc_nome) select 'jovem-ia',id,'2:37','4''41"',33,51,10,25,10,25,'F Sub-10' from distancias where prova_id='restauradores-2026' and dist='560 m (jovens)' on conflict (atleta_id,distancia_id) do nothing;
