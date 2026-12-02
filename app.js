/* Puro Gardunho Trail Team: site público. Dados em data/epoca.json. */
'use strict';
var DB = null;
var MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
var main = document.getElementById('main');
var state = { calTab: 'prox', calPage: 0 };
/* convite ou recuperação de palavra-passe vindos do email do Supabase */
var AUTH_IN_URL = /access_token=|type=(invite|recovery)/.test(location.hash);

function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function pct(a){ return a[1] > 1 ? Math.round((a[1]-a[0])/(a[1]-1)*100) : 100; }
function dmy(iso){ var d = new Date(iso+'T12:00:00'); return { d: String(d.getDate()).padStart(2,'0'), m: MESES[d.getMonth()] }; }
function today(){ var t = new Date(); t.setHours(0,0,0,0); return t; }
function isPast(p){ return new Date(p.data+'T12:00:00') < today(); }
function atleta(id){ return DB.atletas.find(function(a){ return a.id === id; }); }
function prova(id){ return DB.provas.find(function(p){ return p.id === id; }); }
function iniciais(n){ return n.split(' ').map(function(w){ return w[0]; }).join('').replace(/\./g,'').slice(0,2); }
function photo(a){ return (!a.menor && a.foto) ? '<img src="'+esc(a.foto)+'" alt="Foto de '+esc(a.nome)+'">' : ''; }
function plural(n, s, p){ return n + ' ' + (n === 1 ? s : p); }
function resOf(pid){ return DB.resultados.filter(function(r){ return r.prova === pid; }); }

/* coletiva por distância de uma prova futura */
function distStatus(d){
  var n = d.inscritos.length, falta = n > 0 ? Math.max(d.min - n, 0) : 0;
  return { n: n, i: d.interessados.length, falta: falta, ok: n > 0 && falta === 0, alerta: falta > 0, vazio: n === 0 };
}
function colTxt(c){ return c ? c.lugar + '.º de ' + c.total + ' equipas' : ''; }
function pastSummary(p){
  var cols = p.distancias.filter(function(d){ return d.coletiva; });
  if (cols.length) return cols.map(function(d){ return (p.distancias.length > 1 ? d.dist + ': ' : '') + colTxt(d.coletiva); }).join(' · ');
  return resOf(p.id).length ? 'Sem classificação coletiva' : 'Resultados por importar';
}
function distLines(p){
  return p.distancias.map(function(d){
    var s = distStatus(d);
    var line = '<b>' + esc(d.dist) + ' · ' + plural(s.n,'inscrito','inscritos') + '</b>';
    if (s.ok) line += '<span>classificação coletiva ok</span>';
    if (s.alerta) line += '<span class="warn">' + (s.falta > 1 ? 'Faltam ' : 'Falta ') + s.falta + ' para a classificação coletiva</span>';
    return '<span class="dl">' + line + '</span>';
  }).join('');
}

/* ---------- páginas ---------- */
function pgEntrada(){
  return '<section class="entrada" aria-label="Entrada">' +
    '<img src="assets/serra.png" alt="Serras em camadas, a imagem da Puro Gardunho">' +
    '<span class="logo big"><span class="logo-name">PURO GARDUNHO</span><span class="logo-sub"><i></i>TRAIL TEAM<i></i></span></span>' +
    '<h1 class="claim">Somos da Gardunha.</h1>' +
    '<p>Atletas, provas e resultados da equipa do Fundão.</p>' +
    '<div class="btns"><a class="btn" href="#/epoca">Entrar no site</a></div></section>';
}

function pgEpoca(){
  var past = DB.provas.filter(isPast), fut = DB.provas.filter(function(p){ return !isPast(p); });
  var tl = past.slice(-3).concat(fut.slice(0,7));
  var cards = tl.map(function(p){
    var dm = dmy(p.data), pastP = isPast(p);
    return '<a class="tl'+(pastP?' past':'')+'" href="#/prova/'+p.id+'"><span class="d">'+dm.d+' '+dm.m+'</span><span class="n">'+esc(p.nome)+'</span><span class="s">'+esc(p.distancias.map(function(d){return d.dist;}).join(' · '))+'</span>' +
      '<span class="end">' + (pastP ? '<b>'+esc(pastSummary(p))+'</b>' : distLines(p)) + '</span></a>';
  }).join('');
  var res = DB.resultados;
  var podG = res.filter(function(r){ return r.geral[0] <= 3; });
  var podE = res.filter(function(r){ return r.escalao[0] <= 3; });
  var porProva = {}; podE.forEach(function(r){ var n = prova(r.prova).nome; porProva[n] = (porProva[n]||0)+1; });
  var podESub = Object.keys(porProva).map(function(k){ return k + ' ' + porProva[k]; }).join(' · ');
  var podGSub = podG.map(function(r){ return atleta(r.atleta).nome + ' · ' + prova(r.prova).nome; }).join(' · ') || 'Ainda nenhum';
  var next = fut[0];
  var nextSub = next ? next.distancias.map(function(d){ return d.dist + ' · ' + plural(d.inscritos.length,'inscrito','inscritos'); }).join(' · ') : '';
  var cols = []; past.forEach(function(p){ p.distancias.forEach(function(d){ if (d.coletiva) cols.push({p:p,d:d}); }); });
  var lastCol = cols[cols.length-1];
  var best = cols.slice().sort(function(a,b){ return a.d.coletiva.lugar - b.d.coletiva.lugar; })[0];
  var alertas = fut.filter(function(p){ return p.distancias.some(function(d){ return distStatus(d).alerta; }); }).length;
  var feitas = past.filter(function(p){ return resOf(p.id).length; }).length;
  var tiles =
    '<div class="tile season"><img src="assets/serra.png" alt=""><span class="v">Época '+esc(DB.epoca)+'</span></div>' +
    (next ? '<a class="tile dark" href="#/prova/'+next.id+'"><span class="l">Próxima · '+dmy(next.data).d+' '+dmy(next.data).m+'</span><span class="v">'+esc(next.nome)+'</span><span class="s">'+esc(nextSub)+'</span></a>' : '') +
    (lastCol ? '<a class="tile orange" href="#/prova/'+lastCol.p.id+'"><span class="l">Classificação coletiva · '+esc(lastCol.p.nome)+'</span><span class="v">'+lastCol.d.coletiva.lugar+'.º de '+lastCol.d.coletiva.total+'</span><span class="s">Melhor: '+best.d.coletiva.lugar+'.º de '+best.d.coletiva.total+' · '+esc(best.p.nome)+'</span></a>' : '') +
    '<a class="tile" href="#/atletas"><span class="l">Atletas</span><span class="v">'+DB.atletas.filter(function(a){return !a.menor;}).length+'</span><span class="s">plantel e páginas individuais</span></a>' +
    '<a class="tile" href="#/calendario"><span class="l">Participações</span><span class="v">'+res.length+'</span><span class="s">'+plural(feitas,'prova com resultados','provas com resultados')+'</span></a>' +
    '<div class="tile"><span class="l">Pódios gerais</span><span class="v">'+podG.length+'</span><span class="s">'+esc(podGSub)+'</span></div>' +
    '<div class="tile"><span class="l">Pódios de escalão</span><span class="v">'+podE.length+'</span><span class="s">'+esc(podESub)+'</span></div>' +
    '<a class="tile alert" href="#/calendario"><span class="l">Alerta</span><span class="v">'+plural(alertas,'prova','provas')+' sem classificação coletiva garantida</span><span class="s">ver por distância</span></a>';
  return '<div class="row"><h1>A época, prova a prova</h1><a class="btn ghost small" href="#/calendario">Calendário completo</a></div>' +
    '<div class="timeline">'+cards+'</div><div class="tiles">'+tiles+'</div>';
}

function pgAtletas(){
  var list = DB.atletas.filter(function(a){ return !a.menor; }).map(function(a){
    var n = DB.resultados.filter(function(r){ return r.atleta === a.id; }).length;
    return '<a class="card" href="#/atleta/'+a.id+'"><span class="ph">'+photo(a)+'<span>'+esc(iniciais(a.nome))+'</span></span><span class="tx"><b>'+esc(a.nome)+'</b><span>'+esc(a.escalao || 'Escalão por definir')+'</span><span>'+plural(n,'prova','provas')+'</span></span></a>';
  }).join('');
  return '<div class="row"><h1>Atletas</h1><span class="mute">Clica num atleta para ver a página individual</span></div><div class="cards">'+list+'</div>';
}

function pgAtleta(id){
  var a = atleta(id); if (!a) return pgNotFound();
  var rs = DB.resultados.filter(function(r){ return r.atleta === id; }).sort(function(x,y){ return prova(x.prova).data < prova(y.prova).data ? -1 : 1; });
  var pods = rs.filter(function(r){ return r.escalao[0] <= 3; }).length;
  var best = 0; rs.forEach(function(r){ best = Math.max(best, pct(r.geral), pct(r.genero), pct(r.escalao)); });
  var rows = rs.map(function(r){
    var p = prova(r.prova), dm = dmy(p.data), pg = pct(r.geral), pq = pct(r.genero), pe = pct(r.escalao);
    var escTxt = r.escalao[0] + '.º ' + r.escalao[2];
    return '<tr><td><a href="#/prova/'+p.id+'" class="pn">'+esc(p.nome)+'</a><div class="sub">'+dm.d+' '+dm.m+' · '+esc(r.dist)+'</div></td>' +
      '<td class="bars-td"><div class="bars"><span class="bar g"><i style="width:'+Math.max(pg,2)+'%"></i>P'+pg+'</span><span class="bar q"><i style="width:'+Math.max(pq,2)+'%"></i>P'+pq+'</span><span class="bar e"><i style="width:'+Math.max(pe,2)+'%"></i>P'+pe+'</span></div></td>' +
      '<td class="t">'+esc(r.tempo)+'</td><td class="cell" data-l="Ritmo">'+esc(r.ritmo)+'</td><td class="cell" data-l="Geral">'+r.geral[0]+'.º de '+r.geral[1]+'</td><td class="cell" data-l="Género">'+r.genero[0]+'.º de '+r.genero[1]+'</td>' +
      '<td class="cell" data-l="Escalão">'+(r.escalao[0] <= 3 ? '<span class="pod">'+esc(escTxt)+'</span>' : esc(escTxt))+'</td></tr>';
  }).join('');
  var prox = []; DB.provas.filter(function(p){ return !isPast(p); }).forEach(function(p){ p.distancias.forEach(function(d){
    var i = d.inscritos.indexOf(id) >= 0, j = d.interessados.indexOf(id) >= 0;
    if (i || j) prox.push('<a class="chip" href="#/prova/'+p.id+'">'+dmy(p.data).d+' '+dmy(p.data).m+' · '+esc(p.nome)+' · '+esc(d.dist)+(j?' (interessado)':'')+'</a>');
  }); });
  var head = '<div class="ahead"><span class="avatar">'+photo(a)+'<span>'+esc(iniciais(a.nome))+'</span></span><div class="who"><span class="mute">'+esc(a.escalao || 'Escalão por definir')+' · Época '+esc(DB.epoca)+'</span><h1>'+esc(a.nome)+'</h1></div>' +
    '<div class="stats"><div class="stat"><b>'+rs.length+'</b><span>provas</span></div><div class="stat o"><b>'+pods+'</b><span>pódios de escalão</span></div><div class="stat"><b>'+(best?'P'+best:'-')+'</b><span>melhor percentil</span></div></div></div>';
  var body = rs.length ?
    '<div class="panel"><table class="res"><thead><tr><th>Prova</th><th><span class="legend">Percentil <span><i style="background:var(--ink)"></i>geral</span><span><i style="background:var(--orange)"></i>género</span><span><i style="background:var(--grey)"></i>escalão</span></span></th><th>Tempo</th><th>Ritmo</th><th>Geral</th><th>Género</th><th>Escalão</th></tr></thead><tbody>'+rows+'</tbody></table>' +
    '<div class="chips" style="padding-top:14px"><b>Próximas provas</b>'+(prox.length ? prox.join('') : '<span class="mute">Sem inscrições marcadas.</span>')+'</div></div>'
    : '<div class="panel empty"><b>Ainda sem resultados nesta época</b><span class="mute">Os resultados entram pelo back office.</span>'+(prox.length ? '<div class="chips">'+prox.join('')+'</div>' : '')+'</div>';
  return head + body + '<p class="note">Percentil: 100 = 1.º lugar, 0 = último. Calculado à geral, por género e por escalão.</p>';
}

function pgCalendario(){
  var fut = DB.provas.filter(function(p){ return !isPast(p); }), past = DB.provas.filter(isPast).reverse();
  var per = 6, np = Math.max(1, Math.ceil(fut.length/per)); state.calPage = Math.min(state.calPage, np-1);
  var seg = '<div class="seg" role="group" aria-label="Filtrar provas"><button data-tab="prox" aria-pressed="'+(state.calTab==='prox')+'">Próximas</button><button data-tab="feitas" aria-pressed="'+(state.calTab==='feitas')+'">Realizadas</button></div>';
  var body;
  if (state.calTab === 'prox') {
    body = '<div class="cal">' + fut.slice(state.calPage*per, state.calPage*per+per).map(function(p){
      var dm = dmy(p.data);
      var lines = p.distancias.map(function(d){
        var s = distStatus(d);
        return '<span class="dl"><b>'+esc(d.dist)+'</b><span>'+plural(s.n,'inscrito','inscritos')+(s.i?' + '+plural(s.i,'interessado','interessados'):'')+'</span>' +
          (s.ok ? '<span>Classificação coletiva garantida</span>' : '') + (s.alerta ? '<span class="badge">'+(s.falta>1?'Faltam ':'Falta ')+s.falta+' para a classificação coletiva</span>' : '') + '</span>';
      }).join('');
      return '<a class="ev" href="#/prova/'+p.id+'"><span class="date"><b>'+dm.d+'</b><span>'+dm.m+'</span></span><span><span class="n">'+esc(p.nome)+'</span><br><span class="s">'+esc(p.local)+' · '+esc(p.tipo)+'</span>'+lines+'</span></a>';
    }).join('') + '</div>' +
    '<div class="row"><span class="note">Classificação coletiva: mínimo de 3 atletas por distância, salvo indicação da prova.</span><span class="pager"><button class="btn ghost small" data-pg="-1"'+(state.calPage===0?' disabled':'')+'>Anterior</button>Página '+(state.calPage+1)+' de '+np+'<button class="btn ghost small" data-pg="1"'+(state.calPage>=np-1?' disabled':'')+'>Seguinte</button></span></div>';
  } else {
    body = '<div class="done">' + past.map(function(p){
      var dm = dmy(p.data);
      return '<a href="#/prova/'+p.id+'"><span class="mute" style="font-size:13px">'+dm.d+' '+dm.m+' · '+esc(p.tipo)+'</span><b style="font-size:18px">'+esc(p.nome)+'</b><span class="mute" style="font-size:14px">'+esc(p.local)+'</span><span class="col">'+esc(pastSummary(p))+'</span></a>';
    }).join('') + '</div>';
  }
  return '<div class="row"><h1>Calendário</h1>'+seg+'</div>' + body;
}

function pgProva(id){
  var p = prova(id); if (!p) return pgNotFound();
  var dm = dmy(p.data), pastP = isPast(p), rs = resOf(id);
  var head = '<div class="row"><div><span class="mute">'+dm.d+' '+dm.m+' · '+esc(p.local)+' · '+esc(p.tipo)+'</span><h1>'+esc(p.nome)+'</h1></div><a class="btn ghost small" href="#/calendario">Voltar ao calendário</a></div>';
  var blocks = p.distancias.map(function(d){
    if (pastP) {
      var dr = rs.filter(function(r){ return r.dist === d.dist; }).sort(function(a,b){ return a.geral[0]-b.geral[0]; });
      if (!dr.length && !d.coletiva) return '';
      var rows = dr.map(function(r){ var a = atleta(r.atleta), e = r.escalao[0]+'.º '+r.escalao[2];
        return '<tr><td>'+(a.menor ? '<b>'+esc(a.nome)+'</b>' : '<a class="pn" href="#/atleta/'+a.id+'">'+esc(a.nome)+'</a>')+'</td><td class="t">'+esc(r.tempo)+'</td><td class="cell" data-l="Geral">'+r.geral[0]+'.º</td><td class="cell" data-l="Escalão">'+(r.escalao[0]<=3?'<span class="pod">'+esc(e)+'</span>':esc(e))+'</td></tr>'; }).join('');
      return '<section class="panel"><div class="row"><h2>'+esc(d.dist)+'</h2>'+(d.coletiva?'<span><span class="mute">Coletiva </span><b>'+esc(colTxt(d.coletiva))+'</b></span>':'')+'</div>' +
        (rows ? '<table class="res" style="margin-top:8px"><thead><tr><th>Atleta</th><th>Tempo</th><th>Geral</th><th>Escalão</th></tr></thead><tbody>'+rows+'</tbody></table>' : '') + '</section>';
    }
    var s = distStatus(d);
    var ppl = d.inscritos.map(function(x){ return '<a href="#/atleta/'+x+'">'+esc(atleta(x).nome)+'</a>'; }).concat(d.interessados.map(function(x){ return '<a href="#/atleta/'+x+'">'+esc(atleta(x).nome)+' <span class="mute">(interessado)</span></a>'; })).join('');
    var stat = s.ok ? '<b>Classificação coletiva garantida · '+plural(s.n,'inscrito','inscritos')+'</b>' : s.alerta ? '<span class="badge">'+plural(s.n,'inscrito','inscritos')+' · '+(s.falta>1?'faltam ':'falta ')+s.falta+' para a classificação coletiva</span>' : '<span class="mute">Sem inscritos · sem classificação coletiva</span>';
    return '<section class="panel"><div class="row"><h2>'+esc(d.dist)+'</h2><span class="note">Mínimo '+d.min+' para a classificação coletiva</span></div><p>'+stat+'</p><div class="people">'+(ppl || '<span class="mute">Ainda ninguém nesta distância.</span>')+'</div></section>';
  }).join('');
  if (pastP && !rs.length) blocks = '<div class="panel empty"><b>Resultados por importar</b><span class="mute">Ainda não foram carregados os resultados desta prova.</span></div>';
  var fotos = p.fotos ? '<a class="btn ghost" href="'+esc(p.fotos)+'" target="_blank" rel="noopener">Ver as fotos da prova</a>' : '';
  return head + '<div class="dists">'+blocks+'</div>' + fotos + (pastP && rs.length ? '<p class="note">Clica num nome para ver os percentis na página do atleta.</p>' : '');
}
function pgNotFound(){ return '<div class="empty"><h1>Página não encontrada</h1><a class="btn" href="#/epoca">Voltar à época</a></div>'; }

/* ---------- router ---------- */
function route(){
  if (AUTH_IN_URL && window.PGAdmin) { AUTH_IN_URL = false; return window.PGAdmin.setPassword(); }
  var h = location.hash.replace(/^#\/?/, '').split('/'), page = h[0] || '';
  var html, nav = page;
  if (!page) html = pgEntrada();
  else if (page === 'epoca') html = pgEpoca();
  else if (page === 'atletas') html = pgAtletas();
  else if (page === 'atleta') { html = pgAtleta(h[1]); nav = 'atletas'; }
  else if (page === 'calendario') html = pgCalendario();
  else if (page === 'prova') { html = pgProva(h[1]); nav = 'calendario'; }
  else if (page === 'admin') { return window.PGAdmin ? window.PGAdmin.route(h.slice(1)) : (main.innerHTML = '<div class="empty"><h1>Administração indisponível</h1></div>'); }
  else html = pgNotFound();
  var inside = !!page;
  document.getElementById('top').hidden = !inside;
  document.getElementById('dock').hidden = !inside;
  document.getElementById('adock').hidden = true;
  main.innerHTML = html;
  document.querySelectorAll('.dock a').forEach(function(a){ if (a.dataset.nav === nav) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  var t = { epoca:'Época', atletas:'Atletas', atleta:'Atleta', calendario:'Calendário', prova:'Prova' }[page];
  document.title = (t ? t + ' · ' : '') + 'Puro Gardunho Trail Team';
  window.scrollTo(0,0);
}
main.addEventListener('click', function(e){
  var b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { state.calTab = b.dataset.tab; state.calPage = 0; route(); }
  if (b.dataset.pg) { state.calPage += +b.dataset.pg; route(); }
});
window.addEventListener('hashchange', route);
/* ---------- dados: Supabase se configurado, senão data/epoca.json ---------- */
var SB = null;
function sbClient(){
  var c = window.PG_CONFIG || {};
  if (!SB && c.supabaseUrl && c.supabaseKey && window.supabase) SB = window.supabase.createClient(c.supabaseUrl, c.supabaseKey);
  return SB;
}
function loadData(){
  var sb = sbClient();
  if (!sb) return fetch('data/epoca.json', { cache: 'no-cache' }).then(function(r){ return r.json(); });
  return Promise.all([
    sb.from('atletas').select('*').eq('ativo', true).order('nome'),
    sb.from('provas').select('*').order('data'),
    sb.from('distancias').select('*').order('ordem'),
    sb.from('inscricoes').select('*'),
    sb.from('resultados').select('*')
  ]).then(function(rs){
    rs.forEach(function(r){ if (r.error) throw r.error; });
    var at = rs[0].data, pv = rs[1].data, ds = rs[2].data, ins = rs[3].data, res = rs[4].data;
    var byDist = {};
    ds.forEach(function(d){ byDist[d.id] = d; });
    var provas = pv.map(function(p){
      return { id: p.id, data: p.data, nome: p.nome, local: p.local || '', tipo: p.tipo ? (p.tipo === 'Trail' ? 'Trail' : 'Atletismo') : '', fotos: p.fotos || '',
        distancias: ds.filter(function(d){ return d.prova_id === p.id; }).map(function(d){
          return { _id: d.id, dist: d.dist, min: d.min,
            coletiva: d.col_lugar ? { lugar: d.col_lugar, total: d.col_total } : null,
            inscritos: ins.filter(function(i){ return i.distancia_id === d.id && i.estado === 'inscrito'; }).map(function(i){ return i.atleta_id; }),
            interessados: ins.filter(function(i){ return i.distancia_id === d.id && i.estado === 'interessado'; }).map(function(i){ return i.atleta_id; }) };
        }) };
    });
    var resultados = res.filter(function(r){ return byDist[r.distancia_id]; }).map(function(r){
      var d = byDist[r.distancia_id];
      return { atleta: r.atleta_id, prova: d.prova_id, dist: d.dist, tempo: r.tempo, ritmo: r.ritmo,
        geral: [r.geral_l, r.geral_t], genero: [r.gen_l, r.gen_t], escalao: [r.esc_l, r.esc_t, r.esc_nome || ''] };
    }).filter(function(r){ return r.geral[0] && r.geral[1]; });
    if (!pv.length) throw new Error('base de dados vazia');
    return { epoca: '2026/27', atletas: at, provas: provas, resultados: resultados };
  }).catch(function(err){
    console.warn('Supabase indisponível, a usar data/epoca.json:', err && err.message);
    return fetch('data/epoca.json', { cache: 'no-cache' }).then(function(r){ return r.json(); });
  });
}
function reload(){ return loadData().then(function(d){ DB = d; route(); }); }
reload().catch(function(){
  main.innerHTML = '<div class="empty"><h1>Não foi possível carregar os dados</h1><span class="mute">Tenta recarregar a página.</span></div>';
});
