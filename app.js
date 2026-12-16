/* Puro Gardunho Trail Team: app privada da equipa. Entrada com conta (email + palavra-passe), dados no Supabase. */
'use strict';
var DB = null;
var MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
var main = document.getElementById('main');
var state = { dwin: null, provasAll: false, calTab: 'prox', calPage: 0, alertOpen: false, menuOpen: false, alertMenu: false };
var ME = null, SESSION = null, ME_PERFIL = null;
/* convite ou recuperação de palavra-passe vindos do email do Supabase */
var AUTH_IN_URL = /access_token=|type=(invite|recovery)/.test(location.hash);

function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function pct(a){ return a[1] > 1 ? Math.round((a[1]-a[0])/(a[1]-1)*100) : 100; }
function dmy(iso){ var d = new Date(iso+'T12:00:00'); return { d: String(d.getDate()).padStart(2,'0'), m: MESES[d.getMonth()], y: d.getFullYear() }; }
function today(){ var t = new Date(); t.setHours(0,0,0,0); return t; }
function isPast(p){ return new Date(p.data+'T12:00:00') < today(); }
function atleta(id){ return DB.atletas.find(function(a){ return a.id === id; }); }
function prova(id){ return DB.provas.find(function(p){ return p.id === id; }); }
function iniciais(n){ return n.split(' ').map(function(w){ return w[0]; }).join('').replace(/\./g,'').slice(0,2); }
function photo(a){ return (!a.menor && a.foto) ? '<img src="'+esc(a.foto)+'" alt="Foto de '+esc(a.nome)+'">' : ''; }
function zoomA(a){ return (!a.menor && a.foto) ? ' data-zoom="'+esc(a.foto)+'" data-nome="'+esc(a.nome)+'" tabindex="0" role="button" aria-label="Ver a foto de '+esc(a.nome)+'"' : ''; }
function P(a){ return 'P' + pct(a); }
function primeiro(n){ return String(n||'').trim().split(' ')[0]; }
function plural(n, s, p){ return n + ' ' + (n === 1 ? s : p); }
function resOf(pid){ return DB.resultados.filter(function(r){ return r.prova === pid; }); }

/* coletiva por distância de uma prova futura */
function distStatus(d){
  var n = d.inscritos.length, falta = Math.max(d.min - n, 0);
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

/* ---------- entrada: login, criar conta, à espera ---------- */
function authShell(inner){
  document.getElementById('top').hidden = true; document.getElementById('dock').hidden = true; document.getElementById('adock').hidden = true;
  document.querySelector('.valores').hidden = false;
  main.innerHTML = '<section class="entrada" aria-label="Entrada">' +
    '<img src="assets/serra.png" alt="" aria-hidden="true">' +
    '<span class="logo big"><span class="logo-name">PURO GARDUNHO</span><span class="logo-sub"><i></i>TRAIL TEAM<i></i></span></span>' + inner + '</section>';
}
function amsg(el, text, ok){ el.innerHTML = '<div class="msg' + (ok ? ' ok' : '') + '" role="status">' + esc(text) + '</div>'; }
function pgEntrar(modo){
  var criar = modo === 'criar';
  authShell('<div class="authbox"><div class="seg" role="group" aria-label="Entrar ou criar conta">' +
    '<button type="button" data-auth="entrar" aria-pressed="'+(!criar)+'">Entrar</button><button type="button" data-auth="criar" aria-pressed="'+criar+'">Criar conta</button></div>' +
    '<form class="form" id="af">' + (criar ? '<label for="an">O teu nome</label><input id="an" autocomplete="name" required>' : '') +
    '<label for="ae">Email</label><input id="ae" type="email" autocomplete="username" required>' +
    '<label for="ap">Palavra-passe' + (criar ? ' (mínimo 8 caracteres)' : '') + '</label><input id="ap" type="password" minlength="'+(criar?8:1)+'" autocomplete="'+(criar?'new-password':'current-password')+'" required>' +
    '<button class="btn" type="submit">' + (criar ? 'Criar conta' : 'Entrar') + '</button><div id="am"></div></form>' +
    (criar ? '<p class="note">Depois de criares a conta, um administrador da equipa aprova o acesso e liga-te ao teu nome no plantel.</p>' : '<button class="btn ghost small" id="afg" type="button">Esqueci-me da palavra-passe</button>') + '</div>');
  var sb = sbClient();
  document.getElementById('af').addEventListener('submit', function(e){
    e.preventDefault();
    var am = document.getElementById('am'), em = document.getElementById('ae').value.trim(), pw = document.getElementById('ap').value;
    if (criar) {
      sb.auth.signUp({ email: em, password: pw, options: { data: { nome: document.getElementById('an').value.trim() }, emailRedirectTo: location.origin + location.pathname } }).then(function(r){
        if (r.error) return amsg(am, /registered|already/i.test(r.error.message) ? 'Este email já tem conta. Usa "Entrar".' : 'Não foi possível criar a conta: ' + r.error.message);
        if (r.data.session) return boot();
        amsg(am, 'Conta criada. Enviámos-te um email para confirmares o endereço; depois entra e aguarda a aprovação.', true);
      });
    } else {
      sb.auth.signInWithPassword({ email: em, password: pw }).then(function(r){
        if (r.error) return amsg(am, 'Email ou palavra-passe errados.');
        boot();
      });
    }
  });
  var fg = document.getElementById('afg');
  if (fg) fg.addEventListener('click', function(){
    var em = document.getElementById('ae').value.trim(), am = document.getElementById('am');
    if (!em) return amsg(am, 'Escreve primeiro o teu email.');
    sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname }).then(function(){ amsg(am, 'Se o email tiver conta, vais receber um link para definir nova palavra-passe.', true); });
  });
}
function pgEspera(estado){
  var rec = estado === 'recusado', sb = sbClient();
  if (rec) {
    authShell('<div class="authbox"><h1 style="font-size:26px">Acesso não aprovado</h1><p>Esta conta não foi aprovada. Fala com a direção da equipa.</p><div class="btns"><button class="btn ghost" id="asair" type="button">Terminar sessão</button></div></div>');
    return document.getElementById('asair').addEventListener('click', sair);
  }
  var ped = ME_PERFIL && ME_PERFIL.atleta_pedido;
  function espera(nome){
    authShell('<div class="authbox"><h1 style="font-size:26px">À espera de aprovação</h1>' +
      '<p>' + (nome ? 'Pediste para ser <b>' + esc(nome) + '</b>. ' : '') + 'Assim que um administrador aprovar, tens acesso aos resultados e ao calendário.</p>' +
      '<p class="mute" style="font-size:13px;margin:0">' + esc(SESSION.user.email) + '</p>' +
      '<div class="btns"><button class="btn" id="aver" type="button">Verificar outra vez</button><button class="btn ghost" id="asair" type="button">Terminar sessão</button></div>' +
      (nome ? '<button class="btn ghost small" id="atroca" type="button">Escolhi o nome errado</button>' : '') + '</div>');
    document.getElementById('aver').addEventListener('click', boot);
    document.getElementById('asair').addEventListener('click', sair);
    var t = document.getElementById('atroca'); if (t) t.addEventListener('click', function(){ escolher(); });
  }
  function escolher(){
    sb.rpc('pg_atletas_livres').then(function(r){
      var lista = (r.data || []);
      authShell('<div class="authbox"><h1 style="font-size:26px">Quem és tu na equipa?</h1><p>Escolhe o teu nome no plantel. Um administrador confirma e abre-te o acesso.</p>' +
        '<form class="form" id="ef"><label for="es">O meu nome</label><select id="es" required><option value="">Escolher…</option>' + lista.map(function(x){ return '<option value="'+esc(x.id)+'">'+esc(x.nome)+'</option>'; }).join('') + '</select>' +
        '<p class="note">Os teus dados pessoais (data de nascimento, CC e NIF) só são pedidos depois de o acesso ser aprovado.</p><button class="btn" type="submit">Pedir acesso</button><div id="em"></div></form>' +
        '<button class="btn ghost small" id="aouro" type="button">Não estou na lista</button></div>');
      document.getElementById('ef').addEventListener('submit', function(e){
        e.preventDefault(); var v = document.getElementById('es').value; if (!v) return;
        sb.rpc('pg_escolher_atleta', { a: v }).then(function(r2){ if (r2.error) return amsg(document.getElementById('em'), 'Não foi possível: ' + r2.error.message); if (ME_PERFIL) ME_PERFIL.atleta_pedido = v;
          espera((lista.find(function(x){ return x.id === v; }) || {}).nome); });
      });
      document.getElementById('aouro').addEventListener('click', function(){ espera(''); });
    });
  }
  if (ped) sb.rpc('pg_atletas_livres').then(function(r){ var x = (r.data || []).find(function(y){ return y.id === ped; }); espera(x ? x.nome : ''); });
  else escolher();
}
function sair(){ sbClient().auth.signOut().then(function(){ ME = null; SESSION = null; DB = null; location.hash = ''; boot(); }); }

function formDados(idp){
  return '<label for="'+idp+'dn">Data de nascimento</label><input id="'+idp+'dn" type="date" required>' +
    '<label for="'+idp+'cc">Cartão de Cidadão (número)</label><input id="'+idp+'cc" autocomplete="off" required>' +
    '<label for="'+idp+'nf">NIF (9 dígitos)</label><input id="'+idp+'nf" inputmode="numeric" pattern="[0-9]{9}" maxlength="9" autocomplete="off" required>' +
    '<p class="note">Usados apenas para inscrições em provas e seguro. Só os administradores da equipa os veem.</p>';
}
function lerDados(idp){ return { dn: document.getElementById(idp+'dn').value || null, c: document.getElementById(idp+'cc').value.trim(), n: document.getElementById(idp+'nf').value.trim() }; }
function guardarDados(idp){ var d = lerDados(idp); return sbClient().rpc('pg_guardar_meus_dados', { dn: d.dn, c: d.c, n: d.n }); }
function pgMeusDados(){
  return '<div class="panel authpanel"><h1 style="font-size:28px">Os meus dados</h1><form class="form" id="mdf" style="margin-top:16px">' + formDados('m') + '<button class="btn save" type="submit">Guardar</button><div id="mdm"></div></form></div>';
}
function wireMeusDados(){
  var sb = sbClient();
  sb.rpc('pg_meus_dados').then(function(r){ var d = (r.data || [])[0]; if (!d) return;
    document.getElementById('mdn').value = d.data_nasc || ''; document.getElementById('mcc').value = d.cc || ''; document.getElementById('mnf').value = d.nif || ''; });
  document.getElementById('mdf').addEventListener('submit', function(e){
    e.preventDefault(); var m = document.getElementById('mdm');
    guardarDados('m').then(function(r){ amsg(m, r.error ? 'Não foi possível guardar: ' + r.error.message : 'Dados guardados.', !r.error); });
  });
}

function pgPalavraPasse(){
  return '<div class="panel authpanel"><h1 style="font-size:28px">Palavra-passe</h1>' +
    '<form class="form" id="sf" style="margin-top:16px"><label for="p1">Nova palavra-passe (mínimo 8 caracteres)</label><input id="p1" type="password" minlength="8" autocomplete="new-password" required>' +
    '<label for="p2">Repetir</label><input id="p2" type="password" minlength="8" autocomplete="new-password" required><button class="btn save" type="submit">Guardar</button><div id="sfm"></div></form></div>';
}
function wirePalavraPasse(){
  document.getElementById('sf').addEventListener('submit', function(e){
    e.preventDefault(); var p1 = document.getElementById('p1').value, sfm = document.getElementById('sfm');
    if (p1 !== document.getElementById('p2').value) return amsg(sfm, 'As palavras-passe não são iguais.');
    sbClient().auth.updateUser({ password: p1 }).then(function(r){ if (r.error) return amsg(sfm, 'Não foi possível guardar: ' + r.error.message); amsg(sfm, 'Palavra-passe guardada.', true); setTimeout(function(){ location.hash = '#/pessoal'; boot(); }, 700); });
  });
}

/* ---------- área pessoal ---------- */
function alertasEquipa(){
  var out = [];
  DB.provas.filter(function(p){ return !isPast(p); }).forEach(function(p){
    var ds = p.distancias.filter(function(d){ return distStatus(d).alerta; });
    if (ds.length) out.push({ p: p, ds: ds });
  });
  return out;
}
function cardAlertas(){
  var al = alertasEquipa(); if (!al.length) return '';
  var n = al.length;
  var txt = n + ' ' + (n === 1 ? 'prova sem classificação coletiva' : 'provas sem classificação coletiva') + ', vê aqui onde podes ajudar a fechar a equipa.';
  var lista = al.map(function(x){
    var dm = dmy(x.p.data);
    return '<a class="al" href="#/prova/'+x.p.id+'"><span class="d">'+dm.d+' '+dm.m+' '+dm.y+'</span><span><b>'+esc(x.p.nome)+'</b>' + x.ds.map(function(d){ var s = distStatus(d); return '<span class="warn">'+esc(d.dist)+' · '+(s.falta>1?'faltam ':'falta ')+s.falta+'</span>'; }).join('') + '</span></a>';
  }).join('');
  return '<details class="alertas" id="alertas"'+(state.alertOpen?' open':'')+'><summary><span class="dot"></span><span>'+esc(txt)+'</span></summary><div class="allist">'+lista+'</div></details>';
}
var SHARE_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>';
function btnRecap(t){ return '<button type="button" class="shr" data-recap="'+t+'" aria-label="'+(t === 'equipa' ? 'Partilhar o recap da equipa' : 'Partilhar o meu recap da época')+'" title="Partilhar recap">'+SHARE_SVG+'</button>'; }
function pgPessoal(){
  var me = ME.atleta, fut = DB.provas.filter(function(p){ return !isPast(p); });
  var ola = '<div class="ola">' + (me && !me.menor ? '<span class="pfoto" id="pfoto">'+fotoBloco()+'</span>' : '') + '<div><span class="mute">Olá,</span><h1>'+esc(primeiro(me ? me.nome : (ME.perfil.nome_pedido || ME.perfil.email)))+'</h1>'+(me ? '<span class="licline" id="licline"></span>' : '')+'</div>'+(me ? btnRecap('atleta') : '')+'</div>';
  var season = '<div class="season"><div class="stop"><span><span class="sl">Época</span><span class="sv">'+esc(DB.epoca)+'</span></span>' + (me ? '<button type="button" class="lic-btn" id="licbtn" aria-expanded="false" aria-controls="licpanel">Licenças</button>' : '') + '</div><img src="assets/serra.png" alt="" aria-hidden="true"></div>' + (me ? '<div class="licpanel" id="licpanel" hidden><div class="licchips" id="licchips"></div><form class="form" id="licf"><label for="lfpa">Nº FPA</label><input id="lfpa" inputmode="numeric" autocomplete="off"><label for="latrp">Nº ATRP</label><input id="latrp" inputmode="numeric" autocomplete="off"><button class="btn save" type="submit">Guardar</button><div id="licm"></div></form></div>' : '');
  var out = ola + season + (me ? '<div id="dadosaviso"></div>' : '') + cardAlertas();
  if (!me) return out + '<div class="panel"><h2>Quem és tu na equipa?</h2><p class="mute" style="margin:6px 0 12px">Liga a tua conta ao teu nome para veres os teus resultados.</p><form class="form" id="lf2"><label for="ls">O meu nome</label><select id="ls" required><option value="">A carregar…</option></select>' + formDados('l') + '<button class="btn" type="submit">Ligar</button><div id="lm2"></div></form></div>';
  var rs = DB.resultados.filter(function(r){ return r.atleta === me.id; }).sort(function(x,y){ return prova(x.prova).data < prova(y.prova).data ? -1 : 1; });
  if (!rs.length) return out + '<div class="panel empty"><b>Ainda sem resultados nesta época</b><span class="mute">Quando as provas forem importadas, aparecem aqui.</span></div>';
  var best = rs.slice().sort(function(a,b){ return pct(b.geral) - pct(a.geral) || a.geral[0] - b.geral[0]; })[0], bp = prova(best.prova);
  out += '<section aria-label="Melhor resultado"><h2 class="sec">O teu melhor resultado</h2><a class="best" href="#/prova/'+bp.id+'"><span class="bl">'+esc(bp.nome)+' · '+esc(best.dist)+'</span>' +
    '<span class="bg"><b>'+best.geral[0]+'.º</b><span>na geral, de '+best.geral[1]+'</span></span>' +
    '<span class="bm"><span><b>'+best.escalao[0]+'.º</b>escalão '+esc(best.escalao[2])+'</span><span><b>'+P(best.geral)+'</b>percentil</span><span><b>'+esc(best.tempo)+'</b>tempo</span></span></a></section>';
  var last = rs.slice(-3).reverse().map(function(r){
    var p = prova(r.prova), dm = dmy(p.data);
    return '<a class="rc" href="#/prova/'+p.id+'"><span class="rh"><span class="mute">'+dm.d+' '+dm.m+' '+dm.y+' · '+esc(r.dist)+'</span><b>'+esc(p.nome)+'</b><span class="rt">'+esc(r.tempo)+'</span></span>' +
      '<span class="r3"><span><i>Geral</i><b>'+r.geral[0]+'.º</b><em>('+P(r.geral)+')</em></span><span><i>Género</i><b>'+r.genero[0]+'.º</b><em>('+P(r.genero)+')</em></span><span><i>Escalão</i><b>'+r.escalao[0]+'.º</b><em>('+P(r.escalao)+')</em></span></span></a>';
  }).join('');
  out += '<section aria-label="Últimas classificações"><div class="row"><h2 class="sec">Últimas classificações</h2><a class="mute" href="#/atleta/'+me.id+'" style="font-size:13px">Ver todas</a></div><div class="rcs">'+last+'</div></section>';
  return out + '<p class="note">P98 = melhor que 98% dos participantes. Calculado à geral, por género e por escalão.</p>';
}

/* ---------- área pessoal: foto, interesse nas provas, nova prova ---------- */
function fotoBloco(){
  var me = ME.atleta;
  return '<span class="pav"><span class="pimg"'+(me.foto ? ' data-zoom="'+esc(me.foto)+'" data-nome="'+esc(me.nome)+'" data-own="1" tabindex="0" role="button" aria-label="Ver a minha foto"' : '')+'>'+(me.foto ? '<img src="'+esc(me.foto)+'" alt="A minha foto">' : '<span>'+esc(iniciais(me.nome))+'</span>')+'</span>' +
    '<label class="pcam" aria-label="Mudar a minha foto" title="Mudar foto"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><input type="file" id="pfile" accept="image/*" hidden></label></span><span id="pmsg" class="plink" role="status"></span>';
}
/* ampliar fotos: toque/clique abre; rato por cima mostra uma pré-visualização */
function abrirFoto(z){
  var el = document.getElementById('fwin');
  if (!el) { el = document.createElement('div'); el.id = 'fwin'; el.className = 'dwin fwin'; document.body.appendChild(el); }
  var own = z.dataset.own;
  el.innerHTML = '<div class="fsheet" role="dialog" aria-modal="true" aria-label="Foto de '+esc(z.dataset.nome)+'"><button type="button" class="dx" data-fx aria-label="Fechar">×</button><img src="'+esc(z.dataset.zoom)+'" alt="Foto de '+esc(z.dataset.nome)+'"><b>'+esc(z.dataset.nome)+'</b>' +
    (own ? '<div class="dact"><button type="button" class="btn" data-fact="mudar">Mudar foto</button><button type="button" class="btn ghost" data-fact="remover">Remover</button></div>' : '') + '</div>';
  el.hidden = false; var c = el.querySelector('[data-fx]'); if (c) c.focus();
}
function fecharFoto(){ var el = document.getElementById('fwin'); if (el) el.hidden = true; }
document.addEventListener('click', function(e){
  var f = document.getElementById('fwin');
  if (f && !f.hidden) {
    if (e.target === f || e.target.closest('[data-fx]')) { fecharFoto(); return; }
    var fa = e.target.closest('[data-fact]');
    if (fa) { if (fa.dataset.fact === 'mudar') { fecharFoto(); var pf = document.getElementById('pfile'); if (pf) pf.click(); } else if (state.fotoRemover) state.fotoRemover(); return; }
    return;
  }
  var z = e.target.closest('[data-zoom]'); if (!z) return;
  e.preventDefault(); e.stopPropagation(); hideTip(); abrirFoto(z);
}, true);
document.addEventListener('keydown', function(e){
  if (e.key === 'Escape') fecharFoto();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-zoom]')) { e.preventDefault(); abrirFoto(e.target); }
});
function hideTip(){ var t = document.getElementById('ftip'); if (t) t.hidden = true; }
if (window.matchMedia && matchMedia('(hover:hover)').matches) {
  document.addEventListener('mouseover', function(e){
    var z = e.target.closest && e.target.closest('[data-zoom]'); if (!z) return;
    var t = document.getElementById('ftip'); if (!t) { t = document.createElement('img'); t.id = 'ftip'; t.className = 'ftip'; t.alt = ''; document.body.appendChild(t); }
    t.src = z.dataset.zoom; var r = z.getBoundingClientRect(), W = 240;
    t.style.left = Math.max(8, Math.min(window.innerWidth - W - 8, r.left + r.width/2 - W/2)) + 'px';
    t.style.top = (r.bottom + 10 + W > window.innerHeight ? Math.max(8, r.top - W - 10) : r.bottom + 10) + 'px';
    t.hidden = false;
  });
  document.addEventListener('mouseout', function(e){ if (e.target.closest && e.target.closest('[data-zoom]')) hideTip(); });
}
function secProvas(){
  var form = '<form class="form panel" id="npf" hidden><label for="npn">Nome da prova</label><input id="npn" required maxlength="120" autocomplete="off">' +
    '<label for="npd">Data</label><input id="npd" type="date" required min="'+new Date().toISOString().slice(0,10)+'">' +
    '<label for="npl">Local</label><input id="npl" maxlength="80" autocomplete="off">' +
    '<label for="npt">Tipo</label><select id="npt"><option>Trail</option><option>Atletismo</option></select>' +
    '<label for="npx">Distâncias (separadas por vírgula)</label><input id="npx" required placeholder="10 km, 21 km" autocomplete="off">' +
    '<label class="chk"><input type="checkbox" id="npe" checked> Tenho interesse nesta prova</label>' +
    '<div class="row2"><button class="btn" type="submit">Acrescentar ao calendário</button><button class="btn ghost" type="button" id="npc">Cancelar</button></div><div id="npm"></div></form>';
  return '<div class="row"><span class="mute" style="font-size:14px">Falta uma prova?</span><button type="button" class="lic-btn" id="npb" aria-expanded="false" aria-controls="npf">+ Nova prova</button></div>' + form +
    '';
}
function wireProvas(){
  var sec = document.getElementById('provas-sec'), sb = sbClient(); if (!sec) return;
  function redo(){ var open = !(document.getElementById('npf') || {}).hidden; sec.innerHTML = secProvas(); if (open) abrirForm(true); }
  function abrirForm(on){ var f = document.getElementById('npf'), b = document.getElementById('npb'); f.hidden = !on; b.setAttribute('aria-expanded', on); if (on) document.getElementById('npn').focus(); }
  sec.addEventListener('click', function(e){
    var t = e.target.closest('button'); if (!t) return;
    if (t.id === 'npb') abrirForm(document.getElementById('npf').hidden);
    if (t.id === 'npc') abrirForm(false);
  });
  sec.addEventListener('submit', function(e){
    if (e.target.id !== 'npf') return; e.preventDefault();
    var ds = document.getElementById('npx').value.split(/[,;]/).map(function(x){ x = x.trim(); return /^\d+([.,]\d+)?$/.test(x) ? x + ' km' : x; }).filter(Boolean), m = document.getElementById('npm');
    sb.rpc('pg_nova_prova', { n: document.getElementById('npn').value, dt: document.getElementById('npd').value, loc: document.getElementById('npl').value, tp: document.getElementById('npt').value, ds: ds, eu: document.getElementById('npe').checked }).then(function(r){
      if (r.error) return amsg(m, r.error.message);
      amsg(m, 'Prova acrescentada ao calendário.', true);
      reload();
    });
  });
}
function reduzirFoto(file){
  return new Promise(function(ok, no){
    var img = new Image(), u = URL.createObjectURL(file);
    img.onload = function(){
      var S = 320, c = document.createElement('canvas'), q = .82, w = img.naturalWidth, h = img.naturalHeight, m = Math.min(w, h);
      c.width = c.height = S; c.getContext('2d').drawImage(img, (w-m)/2, (h-m)/2, m, m, 0, 0, S, S); URL.revokeObjectURL(u);
      var out = c.toDataURL('image/jpeg', q); while (out.length > 100000 && q > .4) { q -= .1; out = c.toDataURL('image/jpeg', q); }
      ok(out);
    };
    img.onerror = function(){ URL.revokeObjectURL(u); no(new Error('Não consegui abrir esta imagem')); };
    img.src = u;
  });
}
function wireFoto(){
  var box = document.getElementById('pfoto'), sb = sbClient(); if (!box) return;
  function guardar(v){
    var msg = document.getElementById('pmsg'); if (msg) msg.textContent = 'A guardar…';
    return sb.rpc('pg_minha_foto', { f: v }).then(function(r){
      if (r.error) { if (msg) msg.textContent = 'Não foi possível: ' + r.error.message; return; }
      ME.atleta.foto = v || null; box.innerHTML = fotoBloco(); fecharFoto();
    });
  }
  box.addEventListener('change', function(e){
    if (e.target.id !== 'pfile' || !e.target.files[0]) return;
    reduzirFoto(e.target.files[0]).then(guardar).catch(function(err){ var m = document.getElementById('pmsg'); if (m) m.textContent = err.message; });
  });
  state.fotoRemover = function(){ guardar(''); };
}

/* ---------- janela da distância: interessado → inscrito → ausente ---------- */
function estadoDe(d, id){ return d.inscritos.indexOf(id) >= 0 ? 'inscrito' : (d.ausentes||[]).indexOf(id) >= 0 ? 'ausente' : d.interessados.indexOf(id) >= 0 ? 'interessado' : ''; }
function distById(did){ var r = null; DB.provas.forEach(function(p){ p.distancias.forEach(function(d){ if (d._id === did) r = { p: p, d: d }; }); }); return r; }
function mudarEstado(did, novo, depois){
  var me = ME.atleta.id;
  sbClient().rpc('pg_estado', { d: did, novo: novo }).then(function(r){
    if (r.error) { window.alert('Não foi possível: ' + r.error.message + '. Confirma que correste o ficheiro 04 no Supabase.'); return; }
    var x = distById(did);
    ['inscritos','interessados','ausentes'].forEach(function(k){ x.d[k] = (x.d[k] || []).filter(function(i){ return i !== me; }); });
    if (novo !== 'nenhum') x.d[{ inscrito: 'inscritos', interessado: 'interessados', ausente: 'ausentes' }[novo]].push(me);
    var y = window.scrollY; route(); window.scrollTo(0, y);
    if (state.dwin) pintarDist();
    if (depois) depois();
  });
}
function abrirDist(did){
  state.dwin = did;
  var el = document.getElementById('dwin');
  if (!el) { el = document.createElement('div'); el.id = 'dwin'; el.className = 'dwin'; document.body.appendChild(el);
    el.addEventListener('click', function(e){
      if (e.target === el || e.target.closest('[data-x]')) return fecharDist();
      var b = e.target.closest('button[data-st]'); if (b) { b.disabled = true; mudarEstado(state.dwin, b.dataset.st); }
    }); }
  pintarDist(); el.hidden = false; var c = el.querySelector('[data-x]'); if (c) c.focus();
}
function fecharDist(){ state.dwin = null; var el = document.getElementById('dwin'); if (el) el.hidden = true; }
function pintarDist(){
  var el = document.getElementById('dwin'), x = distById(state.dwin); if (!el || !x) return;
  var d = x.d, p = x.p, me = ME.atleta.id, s = distStatus(d), dm = dmy(p.data), est = estadoDe(d, me);
  function lista(tit, ids, cls){
    if (!ids.length) return '';
    return '<div class="dgrp"><span class="dt">'+tit+'</span>'+ids.map(function(i){ var a = atleta(i); if (!a) return '';
      return '<div class="drow2"><a href="#/atleta/'+a.id+'">'+esc(i === me ? 'Tu · ' + a.nome : a.nome)+'</a><span class="pill '+cls+'">'+tit.replace(/s$/, '')+'</span></div>'; }).join('')+'</div>';
  }
  var acoes = est === 'interessado' ? '<button type="button" class="btn" data-st="inscrito">Inscrito</button><button type="button" class="btn ghost" data-st="nenhum">Retirar interesse</button>'
    : est === 'inscrito' ? '<button type="button" class="btn amar" data-st="ausente">Ausente</button><button type="button" class="btn ghost" data-st="nenhum">Remover inscrição</button>'
    : est === 'ausente' ? '<button type="button" class="btn" data-st="inscrito">Voltar a inscrito</button><button type="button" class="btn ghost" data-st="nenhum">Remover inscrição</button>'
    : '<button type="button" class="btn" data-st="interessado">Tenho interesse</button>';
  var ajuda = est === 'inscrito' ? 'Ausente: estás inscrito mas avisas que não vais. Deixas de contar para a classificação coletiva e fica no teu registo.' : est === 'ausente' ? 'Deixaste de contar para a classificação coletiva. A ausência fica no teu registo.' : '';
  el.innerHTML = '<div class="dsheet" role="dialog" aria-modal="true" aria-label="'+esc(d.dist)+' · '+esc(p.nome)+'"><div class="drow"><div><b class="dh">'+esc(d.dist)+'</b><span class="mute">'+esc(p.nome)+' · '+dm.d+' '+dm.m+' '+dm.y+'</span></div><button type="button" class="dx" data-x aria-label="Fechar">×</button></div>' +
    '<p class="dst '+(s.ok?'ok':'no')+'">'+(s.ok ? 'Classificação coletiva garantida · '+plural(s.n,'inscrito','inscritos') : plural(s.n,'inscrito','inscritos')+' · '+(s.falta>1?'faltam ':'falta ')+s.falta+' para a classificação coletiva')+'</p>' +
    lista('Inscritos', d.inscritos, 'ins') + lista('Interessados', d.interessados, 'int') + lista('Ausentes', d.ausentes || [], 'aus') +
    '<div class="dact">'+acoes+'</div>' + (ajuda ? '<p class="note">'+ajuda+'</p>' : '') + '</div>';
}
document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && state.dwin) fecharDist(); });

function wireLicencas(){
  var sb = sbClient(), btn = document.getElementById('licbtn'), pn = document.getElementById('licpanel'); if (!btn) return;
  function chips(f, t){ var ll = document.getElementById('licline'); if (ll) ll.innerHTML = (f ? '<span>FPA <b>'+esc(f)+'</b></span>' : '') + (t ? '<span>ATRP <b>'+esc(t)+'</b></span>' : ''); document.getElementById('licchips').innerHTML = (f ? '<span class="chip">FPA '+esc(f)+'</span>' : '') + (t ? '<span class="chip">ATRP '+esc(t)+'</span>' : ''); btn.textContent = (f || t) ? 'Licenças ✓' : 'Licenças'; }
  sb.rpc('pg_meus_dados').then(function(r){ var d = (r.data || [])[0], av = document.getElementById('dadosaviso');
    if (av && (!d || !d.data_nasc || !d.cc || !d.nif)) av.innerHTML = '<a class="panel" href="#/meus-dados" style="display:block;text-decoration:none;color:inherit;border-left:4px solid var(--orange)"><b>Completa os teus dados</b><br><span class="mute">Data de nascimento, CC e NIF para as inscrições em provas e seguro. Só os administradores os veem.</span></a>';
    if (!d) return; document.getElementById('lfpa').value = d.fpa || ''; document.getElementById('latrp').value = d.atrp || ''; chips(d.fpa, d.atrp); });
  btn.addEventListener('click', function(){ pn.hidden = !pn.hidden; btn.setAttribute('aria-expanded', !pn.hidden); if (!pn.hidden) document.getElementById('lfpa').focus(); });
  document.getElementById('licf').addEventListener('submit', function(e){
    e.preventDefault(); var f = document.getElementById('lfpa').value.trim(), t = document.getElementById('latrp').value.trim(), m = document.getElementById('licm');
    sb.rpc('pg_guardar_licencas', { f: f, t: t }).then(function(r){ if (r.error) return amsg(m, 'Não foi possível guardar: ' + r.error.message); chips(f, t); amsg(m, 'Guardado.', true); setTimeout(function(){ pn.hidden = true; btn.setAttribute('aria-expanded', 'false'); m.innerHTML = ''; }, 900); });
  });
}
function wireLigar(){
  var sb = sbClient(), sel = document.getElementById('ls'); if (!sel) return;
  sb.rpc('pg_atletas_livres').then(function(r){
    sel.innerHTML = '<option value="">Escolher…</option>' + (r.data || []).map(function(x){ return '<option value="'+esc(x.id)+'">'+esc(x.nome)+'</option>'; }).join('');
  });
  document.getElementById('lf2').addEventListener('submit', function(e){
    e.preventDefault(); if (!sel.value) return;
    sb.rpc('pg_escolher_atleta', { a: sel.value }).then(function(r){
      if (r.error) return amsg(document.getElementById('lm2'), 'Não foi possível: ' + r.error.message);
      guardarDados('l').then(function(r3){ if (r3.error) return amsg(document.getElementById('lm2'), 'Ligado, mas os dados não ficaram guardados: ' + r3.error.message); boot(); });
    });
  });
}

/* ---------- equipa ---------- */

/* ---------- sala de troféus: só pódios (1.º, 2.º, 3.º), coletiva e individual ---------- */
var TROF_COR = { 1: '#E0A526', 2: '#C3C7CC', 3: '#B87333' };
function trofeuSvg(tipo, lugar){
  var c = TROF_COR[lugar];
  if (tipo === 'col') return '<svg viewBox="0 0 48 56" width="54" height="62" aria-hidden="true" focusable="false"><path d="M12 4h24v14c0 8-5 14-12 14S12 26 12 18z" fill="'+c+'"/><path d="M12 8H6c0 8 3 12 8 13M36 8h6c0 8-3 12-8 13" fill="none" stroke="'+c+'" stroke-width="3" stroke-linecap="round"/><rect x="21" y="32" width="6" height="10" fill="'+c+'"/><rect x="14" y="42" width="20" height="7" rx="2" fill="'+c+'"/><text x="24" y="24" text-anchor="middle" font-family="Poppins,sans-serif" font-weight="800" font-size="16" fill="#2b1a0e">'+lugar+'</text></svg>';
  return '<svg viewBox="0 0 48 56" width="54" height="62" aria-hidden="true" focusable="false"><path d="M15 2l9 20M33 2l-9 20" stroke="#E8701A" stroke-width="6"/><circle cx="24" cy="37" r="15" fill="'+c+'"/><circle cx="24" cy="37" r="11" fill="none" stroke="#2b1a0e" stroke-opacity=".35" stroke-width="1.5"/><text x="24" y="43" text-anchor="middle" font-family="Poppins,sans-serif" font-weight="800" font-size="17" fill="#2b1a0e">'+lugar+'</text></svg>';
}
function trofeus(){
  var it = [];
  DB.provas.filter(isPast).forEach(function(p){ p.distancias.forEach(function(d){
    if (d.coletiva && d.coletiva.lugar >= 1 && d.coletiva.lugar <= 3) it.push({ tipo: 'col', lugar: d.coletiva.lugar, p: p, l1: 'EQUIPA', l2: d.coletiva.lugar + '.º LUGAR · ' + d.dist });
  }); });
  DB.resultados.forEach(function(r){
    var p = prova(r.prova), a = atleta(r.atleta); if (!p || !a) return;
    var nome = a.menor ? iniciais(a.nome) : a.nome;
    if (r.geral[0] >= 1 && r.geral[0] <= 3) it.push({ tipo: 'ind', lugar: r.geral[0], p: p, l1: nome, l2: r.geral[0] + '.º GERAL · ' + r.dist });
    if (r.escalao[0] && r.escalao[0] >= 1 && r.escalao[0] <= 3) it.push({ tipo: 'ind', lugar: r.escalao[0], p: p, l1: nome, l2: r.escalao[0] + '.º ' + (r.escalao[2] || 'ESCALÃO') + ' · ' + r.dist });
  });
  return it.sort(function(x, y){ return x.lugar - y.lugar || (x.tipo === y.tipo ? 0 : x.tipo === 'col' ? -1 : 1) || (x.p.data < y.p.data ? 1 : -1); });
}
function salaTrofeus(){
  var it = trofeus();
  var slot = function(svg, l1, l2, l3, href, vazio){
    var inner = '<span class="tsv">'+svg+'</span><span class="tpl"><b>'+esc(l1)+'</b><span>'+esc(l2)+'</span>'+(l3 ? '<span>'+esc(l3)+'</span>' : '')+'</span><span class="tsh"></span>';
    return href ? '<a class="tslot" href="'+href+'" aria-label="'+esc(l1+', '+l2+', '+l3)+'">'+inner+'</a>' : '<div class="tslot vazio">'+inner+'</div>';
  };
  var corpo = it.length ? it.map(function(x){ return slot(trofeuSvg(x.tipo, x.lugar), x.l1, x.l2, x.p.nome, '#/prova/'+x.p.id); }).join('')
    : [0,1,2].map(function(){ return slot('<svg viewBox="0 0 48 56" width="54" height="62" aria-hidden="true"><path d="M12 4h24v14c0 8-5 14-12 14S12 26 12 18z" fill="#5a3b1f"/><rect x="21" y="32" width="6" height="10" fill="#5a3b1f"/><rect x="14" y="42" width="20" height="7" rx="2" fill="#5a3b1f"/></svg>', 'Por conquistar', 'Pódios aparecem aqui', '', ''); }).join('');
  return '<section class="sala" aria-label="Sala de troféus"><div class="salah"><h2>Sala de troféus</h2><span>' + (it.length ? plural(it.length, 'troféu', 'troféus') : 'só pódios') + '</span></div>' +
    '<div class="tscroll" tabindex="0" aria-label="Troféus, desliza para o lado">' + corpo + '</div><div class="sala-base"></div></section>';
}

function pgEquipa(){
  var past = DB.provas.filter(isPast), fut = DB.provas.filter(function(p){ return !isPast(p); });
  var cols = []; past.forEach(function(p){ p.distancias.forEach(function(d){ if (d.coletiva) cols.push({p:p,d:d}); }); });
  function pc(c){ return c.total > 1 ? (c.total - c.lugar) / (c.total - 1) : 1; }
  var rank = cols.slice().sort(function(a,b){ return pc(b.d.coletiva) - pc(a.d.coletiva) || b.d.coletiva.total - a.d.coletiva.total; }), best = rank[0];
  function mini(x, cls, tit){ return '<a class="pod2 '+cls+'" href="#/prova/'+x.p.id+'"><span class="gl">'+tit+'</span><span class="gv">'+x.d.coletiva.lugar+'.º</span><span class="gt">de '+x.d.coletiva.total+' equipas</span><span class="gs">'+esc(x.p.nome)+' · '+esc(x.d.dist)+'</span></a>'; }
  var podio = rank.length > 1 ? '<div class="podio">' + mini(rank[1], 'prata', '2.º melhor resultado') + (rank[2] ? mini(rank[2], 'bronze', '3.º melhor resultado') : '') + '</div>' : '';
  var gold = best ? '<a class="gold" href="#/prova/'+best.p.id+'"><span class="gl">Melhor resultado da época · classificação coletiva</span><span class="gv">'+best.d.coletiva.lugar+'.º <small>de '+best.d.coletiva.total+' equipas</small></span><span class="gs">'+esc(best.p.nome)+' · '+esc(best.d.dist)+'</span></a>' : '';
  function fimSemana(d){ var t = new Date(d + 'T12:00:00Z'), w = t.getUTCDay(); if (w === 0) t = new Date(t.getTime() - 86400000); return (w === 6 || w === 0) ? t.toISOString().slice(0,10) : d; }
  var chave = fut.length ? fimSemana(fut[0].data) : '';
  var cards = [];
  past.slice(-2).forEach(function(p){ cards.push({ p: p, d: null, pastP: true, prox: false }); });
  fut.slice(0,8).forEach(function(p){ var prox = fimSemana(p.data) === chave; p.distancias.forEach(function(d){ cards.push({ p: p, d: d, pastP: false, prox: prox }); }); });
  var tl = cards.map(function(c){
    var p = c.p, dm = dmy(p.data), falta = c.d ? distStatus(c.d).alerta : false;
    return '<a class="tl'+(c.pastP?' past':'')+(c.prox?' next':'')+'" href="#/prova/'+p.id+'"'+(c.prox?' aria-label="Próxima prova: '+esc(p.nome)+'"':'')+'><span class="d">'+dm.d+' '+dm.m+' '+dm.y+'</span><span class="n">'+esc(p.nome)+'</span>' +
      '<span class="s">'+esc(c.d ? c.d.dist : p.distancias.map(function(x){return x.dist;}).join(' · '))+'</span>' +
      (c.d ? '<span class="tag '+(falta?'no':'ok')+'">Equipa '+(falta?'❌':'✅')+'</span>' : '') + '</a>';
  }).join('');
  var res = DB.resultados, feitas = past.filter(function(p){ return resOf(p.id).length; }).length;
  var podE = res.filter(function(r){ return r.escalao[0] <= 3; }).length, podG = res.filter(function(r){ return r.geral[0] <= 3; }).length;
  var stats = [[DB.atletas.length,'atletas'],[res.length,'participações'],[feitas,'provas com resultados'],[podE,'pódios de escalão'],[podG,'pódios gerais']].map(function(x){ return '<div class="nm"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>'; }).join('');
  return '<div class="row rowshr"><h1>A equipa</h1>'+btnRecap('equipa')+'</div>' + gold + podio + cardAlertas() +
    '<section aria-label="Números"><h2 class="sec">Números da época</h2><div class="nums">'+stats+'</div></section>' +
    '<section aria-label="Provas da equipa"><div class="tlscroll" id="tls">'+tl+'</div></section>' + salaTrofeus();
}

function pgAtletas(){
  var list = DB.atletas.filter(function(a){ return !a.menor; }).map(function(a){
    var n = DB.resultados.filter(function(r){ return r.atleta === a.id; }).length;
    return '<a class="card" href="#/atleta/'+a.id+'"><span class="ph"'+zoomA(a)+'>'+(photo(a) || '<span>'+esc(iniciais(a.nome))+'</span>')+'</span><span class="tx"><b>'+esc(a.nome)+'</b><span>'+esc(a.escalao || 'Escalão por definir')+'</span><span>'+plural(n,'prova','provas')+'</span></span></a>';
  }).join('');
  return '<div class="row"><h1>Atletas</h1><span class="mute">Toca num atleta para ver os resultados dele</span></div><input class="inp" id="busca" type="search" placeholder="Procurar atleta" aria-label="Procurar atleta" autocomplete="off"><div class="cards" id="cards">'+list+'</div>';
}

function pgAtleta(id){
  var a = atleta(id); if (!a) return pgNotFound();
  var rs = DB.resultados.filter(function(r){ return r.atleta === id; }).sort(function(x,y){ return prova(x.prova).data < prova(y.prova).data ? -1 : 1; });
  var pods = rs.filter(function(r){ return r.escalao[0] <= 3; }).length;
  var best = 0; rs.forEach(function(r){ best = Math.max(best, pct(r.geral), pct(r.genero), pct(r.escalao)); });
  var rows = rs.map(function(r){
    var p = prova(r.prova), dm = dmy(p.data), pg = pct(r.geral), pq = pct(r.genero), pe = pct(r.escalao);
    var escTxt = r.escalao[0] + '.º ' + r.escalao[2];
    return '<tr><td><a href="#/prova/'+p.id+'" class="pn">'+esc(p.nome)+'</a><div class="sub">'+dm.d+' '+dm.m+' '+dm.y+' · '+esc(r.dist)+'</div></td>' +
      '<td class="bars-td"><div class="bars"><span class="bar g"><i style="width:'+Math.max(pg,2)+'%"></i>P'+pg+'</span><span class="bar q"><i style="width:'+Math.max(pq,2)+'%"></i>P'+pq+'</span><span class="bar e"><i style="width:'+Math.max(pe,2)+'%"></i>P'+pe+'</span></div></td>' +
      '<td class="t">'+esc(r.tempo)+'</td><td class="cell" data-l="Ritmo">'+esc(r.ritmo)+'</td><td class="cell" data-l="Geral">'+r.geral[0]+'.º de '+r.geral[1]+'</td><td class="cell" data-l="Género">'+r.genero[0]+'.º de '+r.genero[1]+'</td>' +
      '<td class="cell" data-l="Escalão">'+(r.escalao[0] <= 3 ? '<span class="pod">'+esc(escTxt)+'</span>' : esc(escTxt))+'</td></tr>';
  }).join('');
  var prox = []; DB.provas.filter(function(p){ return !isPast(p); }).forEach(function(p){ p.distancias.forEach(function(d){
    var i = d.inscritos.indexOf(id) >= 0, j = d.interessados.indexOf(id) >= 0;
    if (i || j) prox.push('<a class="chip" href="#/prova/'+p.id+'">'+dmy(p.data).d+' '+dmy(p.data).m+' '+dmy(p.data).y+' · '+esc(p.nome)+' · '+esc(d.dist)+(j?' (interessado)':'')+'</a>');
  }); });
  var head = '<div class="ahead"><span class="avatar"'+zoomA(a)+'>'+(photo(a) || '<span>'+esc(iniciais(a.nome))+'</span>')+'</span><div class="who"><span class="mute">'+esc(a.escalao || 'Escalão por definir')+' · Época '+esc(DB.epoca)+'</span><h1>'+esc(a.nome)+'</h1></div>' +
    '<div class="stats"><div class="stat"><b>'+rs.length+'</b><span>provas</span></div><div class="stat o"><b>'+pods+'</b><span>pódios de escalão</span></div><div class="stat"><b>'+(best?'P'+best:'-')+'</b><span>melhor percentil</span></div></div></div>';
  var body = rs.length ?
    '<div class="panel"><table class="res"><thead><tr><th>Prova</th><th><span class="legend">Percentil <span><i style="background:var(--ink)"></i>geral</span><span><i style="background:var(--orange)"></i>género</span><span><i style="background:var(--grey)"></i>escalão</span></span></th><th>Tempo</th><th>Ritmo</th><th>Geral</th><th>Género</th><th>Escalão</th></tr></thead><tbody>'+rows+'</tbody></table>' +
    '<div class="chips" style="padding-top:14px"><b>Próximas provas</b>'+(prox.length ? prox.join('') : '<span class="mute">Sem inscrições marcadas.</span>')+'</div></div>'
    : '<div class="panel empty"><b>Ainda sem resultados nesta época</b><span class="mute">Os resultados entram pelo back office.</span>'+(prox.length ? '<div class="chips">'+prox.join('')+'</div>' : '')+'</div>';
  var aus = []; DB.provas.forEach(function(p){ p.distancias.forEach(function(d){ if ((d.ausentes || []).indexOf(id) >= 0) aus.push('<a class="chip" href="#/prova/'+p.id+'">'+dmy(p.data).d+' '+dmy(p.data).m+' '+dmy(p.data).y+' · '+esc(p.nome)+' · '+esc(d.dist)+'</a>'); }); });
  if (aus.length) body += '<div class="panel" style="margin-top:12px"><div class="chips"><b>Ausências avisadas</b>'+aus.join('')+'</div></div>';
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
      var eu = ME.atleta ? ME.atleta.id : null;
      var lines = p.distancias.map(function(d){
        var s = distStatus(d), bt = '';
        if (eu) {
          var est = estadoDe(d, eu);
          bt = est === 'inscrito' ? '<button type="button" class="dc ins" data-dist="'+d._id+'">Inscrito</button>'
             : est === 'ausente' ? '<button type="button" class="dc aus" data-dist="'+d._id+'">Ausente</button>'
             : est === 'interessado' ? '<button type="button" class="dc sel" data-dist="'+d._id+'">✓ Interessado</button>'
             : '<button type="button" class="dc" data-dist="'+d._id+'" data-novo="1">Interesse</button>';
        }
        var info = plural(s.n,'inscrito','inscritos')+(s.i?' + '+plural(s.i,'interessado','interessados'):'');
        var al = s.ok ? '<span class="okt">✅ Equipa garantida</span>' : '<span class="alr">⚠️ '+(s.falta>1?'Faltam ':'Falta ')+s.falta+' para a coletiva</span>';
        return '<span class="dl"><span class="dl1"><b>'+esc(d.dist)+'</b><span>'+info+'</span></span><span class="dl2">'+al+bt+'</span></span>';
      }).join('');
      return '<div class="ev"><a class="date" href="#/prova/'+p.id+'"><b>'+dm.d+'</b><span>'+dm.m+'</span><span>'+dm.y+'</span></a><span><a class="n" href="#/prova/'+p.id+'">'+esc(p.nome)+'</a><br><span class="s">'+esc(p.local)+' · '+esc(p.tipo)+'</span>'+lines+'</span></div>';
    }).join('') + '</div>' +
    '<div class="row"><span class="note">Classificação coletiva: mínimo de 3 atletas por distância, salvo indicação da prova.</span><span class="pager"><button class="btn ghost small" data-pg="-1"'+(state.calPage===0?' disabled':'')+'>Anterior</button>Página '+(state.calPage+1)+' de '+np+'<button class="btn ghost small" data-pg="1"'+(state.calPage>=np-1?' disabled':'')+'>Seguinte</button></span></div>';
  } else {
    body = '<div class="cal">' + past.map(function(p){
      var dm = dmy(p.data), rs = resOf(p.id);
      var lines = p.distancias.filter(function(d){ return d.coletiva || rs.some(function(r){ return r.dist === d.dist; }); }).map(function(d){
        var dr = rs.filter(function(r){ return r.dist === d.dist; }), best = dr.length ? Math.min.apply(null, dr.map(function(r){ return r.geral[0]; })) : 0;
        var col = d.coletiva ? '<span class="pcol">Coletiva: '+d.coletiva.lugar+'.º de '+d.coletiva.total+' equipas</span>' : '<span class="mute2">Sem classificação coletiva</span>';
        return '<span class="dl"><span class="dl1"><b>'+esc(d.dist)+'</b><span>'+plural(dr.length,'atleta','atletas')+'</span></span><span class="dl2">'+col+(best ? '<span class="mute2">Melhor: '+best+'.º geral</span>' : '')+'</span></span>';
      }).join('') || '<span class="dl"><span class="mute2">Resultados por importar</span></span>';
      return '<div class="ev"><a class="date" href="#/prova/'+p.id+'"><b>'+dm.d+'</b><span>'+dm.m+'</span><span>'+dm.y+'</span></a><span><a class="n" href="#/prova/'+p.id+'">'+esc(p.nome)+'</a><br><span class="s">'+esc(p.local)+' · '+esc(p.tipo)+'</span>'+lines+'</span></div>';
    }).join('') + '</div>';
  }
  var nova = ME.atleta && state.calTab === 'prox' ? '<section id="provas-sec" aria-label="Nova prova">' + secProvas() + '</section>' : '';
  return '<div class="row"><h1>Calendário</h1>'+seg+'</div>' + nova + body;
}

function pgProva(id){
  var p = prova(id); if (!p) return pgNotFound();
  var dm = dmy(p.data), pastP = isPast(p), rs = resOf(id);
  var head = '<div class="row"><div><span class="mute">'+dm.d+' '+dm.m+' '+dm.y+' · '+esc(p.local)+' · '+esc(p.tipo)+'</span><h1>'+esc(p.nome)+'</h1></div><a class="btn ghost small" href="#/calendario">Voltar ao calendário</a></div>';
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
    var stat = s.ok ? '<b>Classificação coletiva garantida · '+plural(s.n,'inscrito','inscritos')+'</b>' : s.alerta ? '<span class="alr">⚠️ '+plural(s.n,'inscrito','inscritos')+' · '+(s.falta>1?'faltam ':'falta ')+s.falta+' para a classificação coletiva</span>' : '<span class="mute">Sem inscritos · sem classificação coletiva</span>';
    return '<section class="panel"><div class="row"><h2>'+esc(d.dist)+'</h2><span class="note">Mínimo '+d.min+' para a classificação coletiva</span></div><p>'+stat+'</p><div class="people">'+(ppl || '<span class="mute">Ainda ninguém nesta distância.</span>')+'</div></section>';
  }).join('');
  if (pastP && !rs.length) blocks = '<div class="panel empty"><b>Resultados por importar</b><span class="mute">Ainda não foram carregados os resultados desta prova.</span></div>';
  var fotos = (p.fotos && /^https?:\/\//i.test(p.fotos)) ? '<a class="btn ghost" href="'+esc(p.fotos)+'" target="_blank" rel="noopener">Ver as fotos da prova</a>' : '';
  return head + '<div class="dists">'+blocks+'</div>' + fotos + (pastP && rs.length ? '<p class="note">Clica num nome para ver os percentis na página do atleta.</p>' : '');
}
function pgNotFound(){ return '<div class="empty"><h1>Página não encontrada</h1><a class="btn" href="#/pessoal">Voltar à época</a></div>'; }

/* ---------- router ---------- */
function alertPanel(n){
  var al = alertasEquipa();
  var corpo = al.length ? '<p class="alt">' + n + ' ' + (n === 1 ? 'prova sem classificação coletiva' : 'provas sem classificação coletiva') + ', vê aqui onde podes ajudar a fechar a equipa.</p><div class="allist">' + al.map(function(x){
    var dm = dmy(x.p.data);
    return '<a class="al" href="#/prova/'+x.p.id+'"><span class="d">'+dm.d+' '+dm.m+' '+dm.y+'</span><span><b>'+esc(x.p.nome)+'</b>' + x.ds.map(function(d){ var s = distStatus(d); return '<span class="warn">'+esc(d.dist)+' · '+(s.falta>1?'faltam ':'falta ')+s.falta+'</span>'; }).join('') + '</span></a>';
  }).join('') + '</div>' : '<p class="alt">Sem alertas. Todas as provas têm a classificação coletiva garantida.</p>';
  return '<div class="alpanel" id="alpanel" role="region" aria-label="Alertas da equipa"' + (state.alertMenu ? '' : ' hidden') + '>' + corpo + '</div>';
}
function toggleAlert(on){
  state.alertMenu = on; if (on) { state.menuOpen = false; var m = document.getElementById('menu'); if (m) m.hidden = true; var av = document.getElementById('avbtn'); if (av) av.setAttribute('aria-expanded', 'false'); }
  var p = document.getElementById('alpanel'), b = document.getElementById('bell');
  if (p) p.hidden = !on; if (b) b.setAttribute('aria-expanded', on);
}
function renderHeader(){
  var sb = ME && ME.atleta ? iniciais(ME.atleta.nome) : (ME ? iniciais(ME.perfil.nome_pedido || ME.perfil.email || '?') : '');
  var n = alertasEquipa().length, adm = ME.perfil.papel === 'admin';
  var hr = document.getElementById('hdr-r');
  var ins = window.PGInstall && PGInstall.ok ? '<button class="ibtn" id="inst" type="button" aria-label="Instalar a app no telemóvel"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/></svg></button>' : '';
  var aj = window.PGInstall && PGInstall.ajuda ? '<div class="ajuda" role="status">'+esc(PGInstall.ajuda)+'</div>' : '';
  hr.innerHTML = ins + '<button class="ibtn" id="bell" type="button" aria-label="Alertas da equipa: '+n+'" aria-haspopup="true" aria-expanded="'+state.alertMenu+'" aria-controls="alpanel"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>' + (n ? '<span class="cnt">'+n+'</span>' : '') + '</button>' +
    '<button class="ibtn av" id="avbtn" type="button" aria-haspopup="true" aria-expanded="'+state.menuOpen+'" aria-label="Conta">'+esc(sb)+'</button>' +
    '<div class="menu" id="menu"'+(state.menuOpen?'':' hidden')+'><span class="mute mi">'+esc(ME.perfil.email || '')+'</span>' + (adm ? '<a href="#/admin">Administração</a>' : '') + '<a href="#/meus-dados">Os meus dados</a><a href="#/palavra-passe">Alterar palavra-passe</a><button type="button" id="msair">Terminar sessão</button></div>' + aj + alertPanel(n);
  if (ins) document.getElementById('inst').addEventListener('click', function(e){ e.stopPropagation(); PGInstall.run(); });
  document.getElementById('bell').addEventListener('click', function(e){ e.stopPropagation(); toggleAlert(!state.alertMenu); });
  document.getElementById('avbtn').addEventListener('click', function(e){ e.stopPropagation(); toggleAlert(false); state.menuOpen = !state.menuOpen; document.getElementById('menu').hidden = !state.menuOpen; this.setAttribute('aria-expanded', state.menuOpen); });
  document.getElementById('msair').addEventListener('click', sair);
}
function route(){
  if (!ME || ME.perfil.estado !== 'ativo' || !DB) return;
  var h = location.hash.replace(/^#\/?/, '').split('/'), page = h[0] || '';
  if (!page) { location.hash = ME.atleta ? '#/pessoal' : '#/equipa'; return; }
  if (page === 'admin') {
    if (ME.perfil.papel !== 'admin') { location.hash = '#/pessoal'; return; }
    document.querySelector('.valores').hidden = false;
    document.getElementById('top').hidden = false; renderHeader();
    return window.PGAdmin ? window.PGAdmin.route(h.slice(1)) : (main.innerHTML = '<div class="empty"><h1>Administração indisponível</h1></div>');
  }
  document.body.classList.remove('is-adm');
  var html, nav = page;
  if (page === 'pessoal') html = pgPessoal();
  else if (page === 'equipa') html = pgEquipa();
  else if (page === 'atletas') html = pgAtletas();
  else if (page === 'atleta') { html = pgAtleta(h[1]); nav = (ME.atleta && ME.atleta.id === h[1]) ? 'pessoal' : 'atletas'; }
  else if (page === 'calendario') html = pgCalendario();
  else if (page === 'prova') { html = pgProva(h[1]); nav = 'calendario'; }
  else if (page === 'palavra-passe') { html = pgPalavraPasse(); nav = ''; }
  else if (page === 'meus-dados') { html = ME.atleta ? pgMeusDados() : pgNotFound(); nav = ''; }
  else html = pgNotFound();
  document.querySelector('.valores').hidden = false;
  document.getElementById('top').hidden = false;
  document.getElementById('dock').hidden = false;
  document.getElementById('adock').hidden = true;
  renderHeader();
  main.innerHTML = html;
  if (page === 'atletas') document.getElementById('busca').addEventListener('input', function(){
    var q = this.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    document.querySelectorAll('#cards .card').forEach(function(c){ c.hidden = q && c.textContent.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(q) < 0; });
  });
  if (page === 'palavra-passe') wirePalavraPasse();
  if (page === 'meus-dados' && ME.atleta) wireMeusDados();
  if (page === 'pessoal' && !ME.atleta) wireLigar();
  if (page === 'pessoal' && ME.atleta) { wireLicencas(); wireFoto(); }
  if (page === 'calendario' && ME.atleta) wireProvas();
  if (page === 'equipa') { var tls = document.getElementById('tls'), nx = tls && tls.querySelector('.tl.next'); if (nx) tls.scrollLeft = Math.max(0, nx.offsetLeft - tls.offsetLeft - (tls.clientWidth - nx.offsetWidth) / 2); }
  document.querySelectorAll('#dock a').forEach(function(a){ if (a.dataset.nav === nav) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  var t = { pessoal:'Pessoal', equipa:'Equipa', atletas:'Atletas', atleta:'Atleta', calendario:'Calendário', prova:'Prova', 'palavra-passe':'Palavra-passe' }[page];
  document.title = (t ? t + ' · ' : '') + 'Puro Gardunho Trail Team';
  if (page !== 'pessoal' && page !== 'equipa') state.alertOpen = false;
  window.scrollTo(0,0);
}
main.addEventListener('click', function(e){
  var b = e.target.closest('button'); if (!b) return;
  if (b.dataset.dist && ME && ME.atleta) {
    var did = +b.dataset.dist;
    if (b.dataset.novo) { b.disabled = true; return mudarEstado(did, 'interessado', function(){ abrirDist(did); }); }
    return abrirDist(did);
  }
  if (b.dataset.tab) { state.calTab = b.dataset.tab; state.calPage = 0; route(); }
  if (b.dataset.pg) { state.calPage += +b.dataset.pg; route(); }
  if (b.dataset.auth) { pgEntrar(b.dataset.auth); }
});
main.addEventListener('toggle', function(e){ if (e.target.id === 'alertas') state.alertOpen = e.target.open; }, true);
document.addEventListener('click', function(e){ if (state.alertMenu && !e.target.closest('#alpanel')) toggleAlert(false);
  if (state.menuOpen && !e.target.closest('#menu') && !e.target.closest('#avbtn')) { state.menuOpen = false; var m = document.getElementById('menu'); if (m) m.hidden = true; } });
document.addEventListener('keydown', function(e){ if (e.key === 'Escape') { if (state.alertMenu) { toggleAlert(false); var b = document.getElementById('bell'); if (b) b.focus(); } if (state.menuOpen) { state.menuOpen = false; var m = document.getElementById('menu'); if (m) m.hidden = true; } } });
window.addEventListener('hashchange', function(){ state.menuOpen = false; state.alertMenu = false; if (window.PGInstall) PGInstall.ajuda = ''; route(); });

/* ---------- dados: Supabase se configurado, senão data/epoca.json ---------- */
var SB = null;
function sbClient(){
  var c = window.PG_CONFIG || {};
  if (!SB && c.supabaseUrl && c.supabaseKey && window.supabase) SB = window.supabase.createClient(c.supabaseUrl, c.supabaseKey);
  return SB;
}
function loadData(){
  var sb = sbClient();
  if (!sb) return Promise.reject(new Error('sem configuração'));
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
            interessados: ins.filter(function(i){ return i.distancia_id === d.id && i.estado === 'interessado'; }).map(function(i){ return i.atleta_id; }),
            ausentes: ins.filter(function(i){ return i.distancia_id === d.id && i.estado === 'ausente'; }).map(function(i){ return i.atleta_id; }) };
        }) };
    });
    var resultados = res.filter(function(r){ return byDist[r.distancia_id]; }).map(function(r){
      var d = byDist[r.distancia_id];
      return { atleta: r.atleta_id, prova: d.prova_id, dist: d.dist, tempo: r.tempo, ritmo: r.ritmo,
        geral: [r.geral_l, r.geral_t], genero: [r.gen_l, r.gen_t], escalao: [r.esc_l, r.esc_t, r.esc_nome || ''] };
    }).filter(function(r){ return r.geral[0] && r.geral[1]; });
    return { epoca: '2026/27', atletas: at, provas: provas, resultados: resultados };
  });
}

function reload(){ return loadData().then(function(d){ DB = d; route(); }); }
window.PGApp = { reload: reload, boot: function(){ return boot(); }, passwordPage: function(){ return boot(); } };
/* arranque: sem sessão → entrada; sem aprovação → espera; aprovado → app */
function boot(){
  var sb = sbClient();
  if (!sb) { authShell('<div class="authbox"><h1 style="font-size:24px">App por configurar</h1><p class="mute">Falta ligar o Supabase em config.js.</p></div>'); return Promise.resolve(); }
  return sb.auth.getSession().then(function(r){
    SESSION = r.data.session;
    if (!SESSION) return pgEntrar('entrar');
    if (AUTH_IN_URL) { AUTH_IN_URL = false; ME = { perfil: { estado: 'ativo', papel: 'atleta', email: SESSION.user.email }, atleta: null }; DB = { epoca: '', atletas: [], provas: [], resultados: [] }; authShell(''); document.getElementById('top').hidden = false; main.innerHTML = pgPalavraPasse(); wirePalavraPasse(); return; }
    return sb.from('perfis').select('*').eq('user_id', SESSION.user.id).maybeSingle().then(function(pr){
      var perfil = pr.data || { estado: 'pendente', papel: 'atleta', email: SESSION.user.email };
      ME_PERFIL = perfil;
      if (perfil.estado !== 'ativo') return pgEspera(perfil.estado);
      return loadData().then(function(d){
        DB = d;
        ME = { perfil: perfil, atleta: perfil.atleta_id ? (d.atletas.find(function(a){ return a.id === perfil.atleta_id; }) || null) : null };
        document.getElementById('top').hidden = false;
        route();
      });
    });
  }).catch(function(err){
    console.warn(err);
    authShell('<div class="authbox"><h1 style="font-size:24px">Não foi possível carregar</h1><p class="mute">Tenta recarregar a página.</p><p class="mute" style="font-size:12px;word-break:break-word">'+esc((err && (err.message || err.details)) || err)+'</p><button class="btn" onclick="location.reload()">Recarregar</button></div>');
  });
}
document.addEventListener("DOMContentLoaded", boot);
