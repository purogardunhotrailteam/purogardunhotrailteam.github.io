/* Puro Gardunho: back office. Só funciona com o Supabase configurado em config.js. */
'use strict';
(function(){
var A = {};
var session = null;

function shell(active, html){
  document.getElementById('top').hidden = false;
  document.getElementById('dock').hidden = true;
  document.getElementById('adock').hidden = true;
  document.body.classList.add('is-adm');
  var o = [['importar','Importar resultados'],['provas','Provas'],['atletas','Atletas'],['contas','Contas'],['social','Redes']];
  var nav = '<div class="anav"><label for="asel">Administração</label><select id="asel" class="inp">' + o.map(function(x){ return '<option value="'+x[0]+'"'+(x[0]===active?' selected':'')+'>'+x[1]+'</option>'; }).join('') + '<option value="sair">Sair da administração</option></select></div>';
  main.innerHTML = nav + html;
  document.getElementById('asel').addEventListener('change', function(){ location.hash = this.value === 'sair' ? '#/pessoal' : '#/admin/' + this.value; });
  document.title = 'Administração · Puro Gardunho';
  window.scrollTo(0,0);
}
function norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
function driveImg(link){
  if (!link) return '';
  var m = /\/d\/([\w-]{20,})/.exec(link) || /[?&]id=([\w-]{20,})/.exec(link);
  return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200' : link;
}
function slug(s){ return norm(s).replace(/ /g,'-'); }
function msg(el, text, ok){ el.innerHTML = '<div class="msg' + (ok ? ' ok' : '') + '" role="status">' + esc(text) + '</div>'; }
function opts(list, sel){ return list.map(function(o){ return '<option value="'+esc(o[0])+'"'+(o[0]===sel?' selected':'')+'>'+esc(o[1])+'</option>'; }).join(''); }
function after(p){ return p.then(function(r){ if (r && r.error) throw r.error; return r; }); }
var VERT = ['Mini','Sprint','Trail','Ultra','Endurance','Endurance XL','Backyard','Outra'];
function distRow(){
  return '<div class="drow"><input class="inp dkm" placeholder="ex.: 21 km" aria-label="Distância">' +
    '<select class="inp dvt" aria-label="Vertente">' + opts(VERT.map(function(v){ return [v, v]; }), 'Trail') + '</select>' +
    '<button type="button" class="btn ghost small drm" aria-label="Remover esta distância">&times;</button></div>';
}
function distBuilder(id, label){
  return '<div class="dbuild" id="' + id + '"><span class="lbl">' + label + '</span><div class="drows">' + distRow() + '</div>' +
    '<button type="button" class="btn ghost small dadd">+ Mais uma distância</button></div>';
}
function wireBuilder(id){
  var b = document.getElementById(id), rows = b.querySelector('.drows');
  b.querySelector('.dadd').addEventListener('click', function(){ rows.insertAdjacentHTML('beforeend', distRow()); rows.lastElementChild.querySelector('.dkm').focus(); });
  b.addEventListener('click', function(e){ if (e.target.classList.contains('drm')) { var r = e.target.closest('.drow'); if (rows.children.length > 1) r.remove(); else { r.querySelector('.dkm').value = ''; } } });
}
function readBuilder(id){
  return Array.prototype.map.call(document.querySelectorAll('#' + id + ' .drow'), function(r){
    var km = r.querySelector('.dkm').value.trim(), vt = r.querySelector('.dvt').value;
    if (!km) return null;
    if (/^\d+([.,]\d+)?$/.test(km)) km += ' km';
    return vt === 'Outra' ? km : km + ' ' + vt;
  }).filter(Boolean);
}
var TIPOS = [['Trail','Trail'],['Atletismo','Atletismo']];
function distsOf(pid){ var p = prova(pid); return p ? p.distancias : []; }

/* ---------- contas: aprovar atletas e ligar ao plantel ---------- */
function pgContas(){
  var sb = sbClient();
  sb.from('perfis').select('*').order('criado', { ascending: false }).then(function(r){
    if (r.error) return shell('contas', '<div class="panel empty"><b>Não foi possível ler as contas</b><span class="mute">' + esc(r.error.message) + '. Confirma que correste o ficheiro 02_contas_e_acessos.sql.</span></div>');
    var ps = r.data, ligados = ps.filter(function(p){ return p.atleta_id; }).map(function(p){ return p.atleta_id; });
    var pend = ps.filter(function(p){ return p.estado === 'pendente'; }), resto = ps.filter(function(p){ return p.estado !== 'pendente'; });
    function linha(p){
      var alvo = p.atleta_id || p.atleta_pedido; var livres = DB.atletas.filter(function(a){ return ligados.indexOf(a.id) < 0 || a.id === alvo; });
      var optsA = '<option value="">(sem atleta)</option>' + livres.map(function(a){ return '<option value="'+esc(a.id)+'"'+(a.id===alvo?' selected':'')+'>'+esc(a.nome)+'</option>'; }).join('');
      var eu = session && p.user_id === session.user.id;
      return '<div class="conta" data-uid="'+esc(p.user_id)+'"><div class="cinfo"><b>'+esc(p.nome_pedido || p.email)+'</b><span class="mute">'+esc(p.email)+'</span>' + (p.atleta_pedido && !p.atleta_id ? '<span class="warn" style="font-size:12px">pediu ser: ' + esc((DB.atletas.find(function(a){ return a.id === p.atleta_pedido; }) || {}).nome || p.atleta_pedido) + '</span>' : '') + '</div>' +
        '<select class="inp c-at" aria-label="Atleta">'+optsA+'</select>' +
        '<select class="inp c-pa" aria-label="Papel"'+(eu?' disabled':'')+'><option value="atleta"'+(p.papel==='atleta'?' selected':'')+'>Atleta</option><option value="admin"'+(p.papel==='admin'?' selected':'')+'>Administrador</option></select>' +
        '<select class="inp c-es" aria-label="Estado"'+(eu?' disabled':'')+'>' + [['pendente','Pendente'],['ativo','Ativo'],['recusado','Recusado']].map(function(o){ return '<option value="'+o[0]+'"'+(o[0]===p.estado?' selected':'')+'>'+o[1]+'</option>'; }).join('') + '</select>' +
        '<button class="btn small c-ok" type="button">Guardar</button></div>';
    }
    shell('contas', '<div class="row"><h1>Contas</h1><span class="mute">' + pend.length + ' à espera de aprovação</span></div>' +
      '<div class="panel"><h2>À espera de aprovação</h2><div class="contas">' + (pend.length ? pend.map(linha).join('') : '<span class="mute">Nenhuma conta pendente.</span>') + '</div>' +
      '<p class="note">Cada pessoa escolhe o seu nome ao criar a conta. Confirma que é mesmo ela, passa o estado a Ativo e guarda. Só então vê a app.</p></div>' +
      '<div class="panel"><h2>Contas existentes</h2><div class="contas">' + (resto.length ? resto.map(linha).join('') : '<span class="mute">Ainda sem contas aprovadas.</span>') + '</div><div id="cm"></div></div>');
    document.querySelectorAll('.contas').forEach(function(box){ box.addEventListener('click', function(e){
      var b = e.target.closest('.c-ok'); if (!b) return;
      var row = b.closest('.conta'), cm = document.getElementById('cm') || row;
      var estado = row.querySelector('.c-es').value, at = row.querySelector('.c-at').value || null;
      if (estado === 'ativo' && !at && row.querySelector('.c-pa').value !== 'admin') { b.textContent = 'Escolhe o atleta'; setTimeout(function(){ b.textContent = 'Guardar'; }, 1800); return; }
      b.disabled = true;
      sb.from('perfis').update({ atleta_id: at, papel: row.querySelector('.c-pa').value, estado: estado }).eq('user_id', row.dataset.uid).then(function(r2){
        b.disabled = false; b.textContent = r2.error ? 'Erro' : 'Guardado';
        setTimeout(function(){ if (r2.error) b.textContent = 'Guardar'; else pgContas(); }, 900);
      });
    }); });
  });
}

/* ---------- importar resultados ---------- */
function pgImportar(){
  var provasOpts = DB.provas.slice().reverse().map(function(p){ return [p.id, dmy(p.data).d + ' ' + dmy(p.data).m + ' · ' + p.nome]; });
  shell('importar', '<div class="row"><h1>Importar resultados</h1><span style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost small" href="#/admin/pass">Mudar palavra-passe</a><a class="btn ghost small" href="#/admin/sair">Terminar sessão</a></span></div>' +
    '<div class="grid2"><div class="panel form">' +
    '<label for="ip">Prova</label><select id="ip">' + opts(provasOpts, (DB.provas.filter(isPast).slice(-1)[0] || {}).id) + '</select>' +
    '<label for="id">Distância</label><select id="id"></select>' +
    '<div class="ocr"><label for="iimg">Ler de screenshots (podes juntar vários: resultados e classificação coletiva)</label><input id="iimg" type="file" accept="image/*" multiple class="inp">' +
    '<label for="itot">Total de participantes (geral)</label><input id="itot" type="number" min="1" class="inp" placeholder="ex.: 496">' +
    '<div class="grid2" style="gap:10px"><div><label for="itm">Total masculinos</label><input id="itm" type="number" min="1" class="inp" placeholder="ex.: 364"></div><div><label for="itf">Total femininos</label><input id="itf" type="number" min="1" class="inp" placeholder="ex.: 132"></div></div>' +
    '<label for="ite">Total por escalão</label><input id="ite" class="inp" placeholder="ex.: M40=62, M50=48, F35=18" autocomplete="off">' +
    '<p class="note">Com estes totais, nas linhas basta escrever o lugar (ex.: 7) em Género e Escalão; o total é acrescentado sozinho.</p>' +
    '<button class="btn ghost small" id="iocr" type="button">Ler screenshots</button><div id="iom"></div>' +
    '<p class="note">Também podes colar um screenshot com Ctrl+V. A leitura é feita neste computador, sem contas nem custos, e pode errar: confirma sempre os números no texto abaixo antes de gravar.</p></div>' +
    '<label for="it">Resultados (uma linha por atleta)</label>' +
    '<textarea id="it" placeholder="Atleta; Tempo; Ritmo; Geral; Género; Escalão; Nome do escalão&#10;Tiago Afonso; 40:03; 4\'00&quot;; 38/496; 38/364; 7/62; M40"></textarea>' +
    '<p class="note">Cola da folha de cálculo (separado por tabulação ou ponto e vírgula). Os lugares escrevem-se como 38/496 ou só 38 (se preencheste os totais acima).</p>' +
    '<div class="grid2"><div><label for="cl">Classificação coletiva: lugar</label><input id="cl" type="number" min="1" class="inp"></div><div><label for="ct">de quantas equipas</label><input id="ct" type="number" min="1" class="inp"></div></div>' +
    '<label for="if">Pasta de fotos da prova (Google Drive)</label><input id="if" placeholder="https://drive.google.com/drive/folders/..." class="inp">' +
    '<button class="btn" id="ib" type="button">Ver pré-visualização</button></div>' +
    '<div class="panel"><h2>Pré-visualização</h2><div id="iv" style="margin-top:10px"><p class="mute">Cola os resultados e carrega em "Ver pré-visualização".</p></div></div></div>');
  var ip = document.getElementById('ip'), idd = document.getElementById('id');
  function fillD(){ var p = prova(ip.value); idd.innerHTML = opts(distsOf(ip.value).map(function(d){ return [String(d._id), d.dist]; }));
    document.getElementById('if').value = p.fotos || ''; var d = distsOf(ip.value)[0]; showCol(); }
  function showCol(){ var d = distsOf(ip.value).find(function(x){ return String(x._id) === idd.value; }) || {}; var c = d.coletiva || {};
    document.getElementById('cl').value = c.lugar || ''; document.getElementById('ct').value = c.total || ''; }
  ip.addEventListener('change', fillD); idd.addEventListener('change', showCol); fillD();
  /* leitura de screenshots (OCR no browser, Tesseract.js) */
  var imgs = [];
  document.getElementById('iimg').addEventListener('change', function(e){ imgs = imgs.concat(Array.prototype.slice.call(e.target.files)); msg(document.getElementById('iom'), imgs.length + ' imagem(ns) pronta(s).', true); });
  document.addEventListener('paste', function pst(e){
    if (!document.getElementById('iocr')) return document.removeEventListener('paste', pst);
    Array.prototype.forEach.call((e.clipboardData || {}).items || [], function(i){ if (i.type.indexOf('image') === 0) imgs.push(i.getAsFile()); });
    msg(document.getElementById('iom'), imgs.length + ' imagem(ns) pronta(s).', true);
  });
  var ocrTeams = { lugar: 0, max: 0 };
  function ocrLines(text){
    var tot = document.getElementById('itot').value, out = [];
    text.split(/\r?\n/).forEach(function(l){
      var n = norm(l), rk = /^\W*(\d{1,3})\b/.exec(l);
      if (rk && /[a-z]{3}/i.test(l) && !/\d{1,2}:\d{2}/.test(l)) ocrTeams.max = Math.max(ocrTeams.max, +rk[1]);
      if (rk && n.indexOf('gardunho') >= 0) ocrTeams.lugar = +rk[1];
      var hay = ' ' + n + ' ';
      var at = DB.atletas.find(function(a){ var w = norm(a.nome).split(' '); return !a.menor && w.length > 1 && w[0].length > 2 && w[w.length-1].length > 2 && hay.indexOf(' ' + w[0] + ' ') >= 0 && hay.indexOf(' ' + w[w.length-1] + ' ') >= 0; });
      if (!at) return;
      var l2 = l.replace(/(\d)\s*[:;]\s*(\d)/g, '$1:$2').replace(/(\d)\s*h\s*(\d{2})\s*(?:m|')\s*(\d{2})/gi, '$1:$2:$3').replace(/(?<=\d)[Oo](?=\d)/g, '0').replace(/(?<=\d)[lI|](?=\d)/g, '1');
      var ts = l2.match(/\b\d{1,2}:\d{2}:\d{2}\b/) || l2.match(/\b\d{1,2}:\d{2}\b(?!\s*["”″]|\s*\/\s*km)/);
      var t = ts ? [ts[0], ts[0]] : null;
      var r = /\b(\d{1,2})\s*['’′]\s*(\d{2})\s*["”″]?(?:\/km)?/.exec(l2.replace(t ? t[1] : '', ''));
      var semTempos = l2.replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ').replace(/\b\d{1,2}\s*['’′]\s*\d{2}\s*["”″]?/g, ' ');
      var lug = /^\W*(\d{1,4})\b/.exec(l) || /(?:^|\s)(\d{1,4})(?=\s|$)/.exec(semTempos);
      out.push([at.nome, t ? t[1] : '', r ? r[1] + "'" + r[2] + '"' : '', lug ? lug[1] + (tot ? '/' + tot : '') : '', '', '', ''].join('; '));
    });
    return out;
  }
  function loadOcr(){ return window.Tesseract ? Promise.resolve() : new Promise(function(ok, ko){ var sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; sc.onload = ok; sc.onerror = function(){ ko(new Error('Não foi possível carregar o leitor de imagens. Verifica a ligação à internet.')); }; document.head.appendChild(sc); }); }
function cardParse(texts){
  var T = texts.map(function(t){ return String(t || '').replace(/(\d)\s*:\s*(\d)/g, '$1:$2').replace(/\b(\d)\s+(\d{2}):(\d{2})\b/g, '$1:$2:$3'); });
  var all = T.join('\n');
  var tempo = '', main = '';
  for (var i = 0; i < T.length && !tempo; i++) {
    var m = /(?:^|[^\d:])(\d{1,2}):(\d{2}):(\d{2})/.exec(T[i]);
    if (m && +m[1] < 10) { tempo = m[1] + ':' + m[2] + ':' + m[3]; main = m[0]; }
  }
  if (!tempo) { var m2 = /(\d{1,2}):(\d{2}):(\d{2})/.exec(all); if (m2) { var h = +m2[1]; if (h >= 10 && h % 11 === 0) h = h / 11; tempo = h + ':' + m2[2] + ':' + m2[3]; main = m2[0]; } }
  var rest = all.replace(/\d{1,2}:\d{2}:\d{2}/g, ' ');
  var pm = null, re = /(?:^|[^\d:])(\d{1,2}):(\d{2})(?![\d:])/g, x;
  while ((x = re.exec(rest))) { if (+x[1] >= 2 && +x[1] <= 20) { pm = x; break; } }
  var ritmo = pm ? pm[1] + "'" + pm[2] + '"' : '';
  var lug = null;
  for (var k = 0; k < T.length && !lug; k++) {
    var r = /(\d{1,4})\s*[º°]\s+(\d{1,4})\s*[º°]\s+(\d{1,4})/.exec(T[k]);
    if (r) lug = [+r[1], +r[2], +r[3]];
  }
  if (!lug) for (var k2 = 0; k2 < T.length && !lug; k2++) {
    var ix = T[k2].search(/RESULTADOS/i); if (ix < 0) continue;
    var nums = []; T[k2].slice(ix).split(/\r?\n/).forEach(function(l){ var q = /^\s*(\d{1,4})\s*[º°]?\s*$/.exec(l); if (q) nums.push(+q[1]); });
    if (nums.length >= 3) lug = nums.slice(0, 3);
  }
  var em = /\/\s*([MFmf])\s?(\d{2})\s*(?:\/|\n|$)/.exec(all) || /\b([MF])\s?(\d{2})\b/.exec(all);
  return { tempo: tempo, ritmo: ritmo, lug: lug, escn: em ? (em[1] + em[2]).toUpperCase() : '' };
}

  function acharAtleta(text){
    var hay = ' ' + norm(text) + ' ';
    return DB.atletas.find(function(a){ var w = norm(a.nome).split(' '); return !a.menor && w.length > 1 && w[0].length > 2 && w[w.length-1].length > 2 && hay.indexOf(' ' + w[0] + ' ') >= 0 && hay.indexOf(' ' + w[w.length-1] + ' ') >= 0; });
  }
  document.getElementById('iocr').addEventListener('click', function(){
    var om = document.getElementById('iom'), btn = this;
    if (!imgs.length) return msg(om, 'Escolhe ou cola primeiro um screenshot.');
    btn.disabled = true; msg(om, 'A ler… na primeira vez demora um pouco mais.', true);
    var all = [], raw = '', worker = null, cartoes = 0;
    function psm(n){ return worker.setParameters({ tessedit_pageseg_mode: String(n), preserve_interword_spaces: '1' }); }
    loadOcr().then(function(){ return Tesseract.createWorker('por'); }).then(function(w){
      worker = w;
      return imgs.reduce(function(p, f, i){ return p.then(function(){
        msg(om, 'A ler imagem ' + (i + 1) + ' de ' + imgs.length + '…', true);
        return psm(3).then(function(){ return worker.recognize(f); }).then(function(r3){
          var t3 = r3.data.text; raw += '\n--- imagem ' + (i + 1) + ' (leitura 1) ---\n' + t3;
          if (!/FINISHER|RESULTADOS|MASCULINOS|FEMININOS/i.test(t3)) { all = all.concat(ocrLines(t3)); return; }
          return psm(11).then(function(){ return worker.recognize(f); }).then(function(r11){
            var t11 = r11.data.text; raw += '\n--- imagem ' + (i + 1) + ' (leitura 2) ---\n' + t11;
            var at = acharAtleta(t3 + '\n' + t11), c = cardParse([t3, t11]);
            if (!at) return;
            cartoes++;
            var tg = document.getElementById('itot').value;
            all.push([at.nome, c.tempo, c.ritmo, c.lug ? c.lug[0] + (tg ? '/' + tg : '') : '', c.lug ? String(c.lug[1]) : '', c.lug ? String(c.lug[2]) : '', c.escn].join('; '));
            var km = /(\d{1,3})\s*KM/i.exec(t3 + ' ' + t11), sel = document.getElementById('id');
            if (km && sel) Array.prototype.forEach.call(sel.options, function(o){ if (new RegExp('(^|\\D)' + km[1] + '\\s*(k|km)\\b', 'i').test(o.text)) sel.value = o.value; });
          });
        });
      }); }, Promise.resolve());
    }).then(function(){ return worker && worker.terminate(); }).then(function(){
      var tm = '';
      if (ocrTeams.lugar) { document.getElementById('cl').value = ocrTeams.lugar; if (ocrTeams.max >= ocrTeams.lugar) document.getElementById('ct').value = ocrTeams.max; tm = ' Classificação coletiva: ' + ocrTeams.lugar + '.º de ' + (ocrTeams.max >= ocrTeams.lugar ? ocrTeams.max : '?') + ' (confirma).'; }
      ocrTeams = { lugar: 0, max: 0 };
      var ta = document.getElementById('it'); ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + all.join('\n');
      imgs = []; document.getElementById('iimg').value = '';
      msg(om, (all.length ? 'Li ' + all.length + ' atleta(s) da equipa' + (cartoes ? ' (cartões de finisher: ' + cartoes + ')' : '') + '. Confirma os números abaixo e preenche os totais.' : 'Não encontrei nomes de atletas da equipa.') + tm, !!(all.length || tm));
      var old = document.getElementById('ocrraw'); if (old) old.remove();
      om.insertAdjacentHTML('afterend', '<details id="ocrraw" class="note"><summary>Ver o texto que foi lido</summary><pre style="white-space:pre-wrap;font-size:12px">' + esc(raw) + '</pre></details>');
    }).catch(function(err){ msg(om, err.message || String(err)); }).then(function(){ btn.disabled = false; });
  });
  var parsed = [];
  document.getElementById('ib').addEventListener('click', function(){
    var lines = document.getElementById('it').value.split(/\r?\n/).map(function(l){ return l.trim(); }).filter(Boolean);
    parsed = lines.map(function(l){
      var c = l.split(/\t|;/).map(function(x){ return x.trim(); });
      var pair = function(s){ var m = /(\d+)\s*(?:\/|de)\s*(\d+)/.exec(s || ''); return m ? [+m[1], +m[2]] : [null, null]; };
      var n = norm(c[0]);
      var at = DB.atletas.find(function(a){ return norm(a.nome) === n; }) ||
        DB.atletas.find(function(a){ var w = norm(a.nome).split(' '); return w.length > 1 && n.indexOf(w[0]) === 0 && n.indexOf(w[w.length-1]) > 0; });
      var escn = c[6] || (at && at.escalao) || '';
      var tg = +document.getElementById('itot').value || null, tm = +document.getElementById('itm').value || null, tf = +document.getElementById('itf').value || null;
      var tes = {}; document.getElementById('ite').value.split(/[,;]/).forEach(function(x){ var m = /^\s*([^=:]+?)\s*[=:]\s*(\d+)\s*$/.exec(x); if (m) tes[m[1].toUpperCase()] = +m[2]; });
      var pair2 = function(s, tot){ var v = pair(s); if (v[0] == null) { var b = /^\s*(\d+)\s*$/.exec(s || ''); if (b) return [+b[1], tot || null]; } return v; };
      var g = pair2(c[3], tg), q = pair2(c[4], at && at.sexo === 'F' ? tf : tm), e = pair2(c[5], tes[String(escn).toUpperCase()] || null);
      var falta = !c[1] ? 'tempo' : !g[0] ? 'lugar geral' : !g[1] ? 'total geral' : !q[0] ? 'lugar no género' : !q[1] ? 'total do género' : !e[0] ? 'lugar no escalão' : !e[1] ? 'total do escalão' : '';
      return { raw: c[0], at: at, tempo: c[1], ritmo: c[2], g: g, q: q, e: e, escn: escn, falta: falta, ok: !!(at && !falta) };
    });
    var bad = parsed.filter(function(r){ return !r.ok; }).length;
    document.getElementById('iv').innerHTML = '<table class="res"><thead><tr><th>Atleta</th><th>Tempo</th><th>Geral</th><th>Género</th><th>Escalão</th><th>Estado</th></tr></thead><tbody>' +
      parsed.map(function(r){ return '<tr><td><b>' + esc(r.at ? r.at.nome : r.raw) + '</b></td><td class="t">' + esc(r.tempo) + '</td><td>' + (r.g[0] ? r.g[0] + '/' + (r.g[1] || '?') : '?') + '</td><td>' + (r.q[0] ? r.q[0] + '/' + (r.q[1] || '?') : '-') + '</td><td>' + (r.e[0] ? r.e[0] + '/' + (r.e[1] || '?') + ' ' + esc(r.escn) : '-') + '</td><td>' + (r.ok ? 'Pronto' : '<span class="warn">' + (r.at ? 'Falta ' + r.falta : 'Atleta não encontrado') + '</span>') + '</td></tr>'; }).join('') +
      '</tbody></table><div id="im" style="margin:12px 0"></div>' +
      (parsed.length ? '<button class="btn" id="is">Gravar ' + plural(parsed.length - bad, 'resultado', 'resultados') + '</button>' : '') +
      (bad ? '<p class="note">As linhas com aviso não são gravadas. Acrescenta primeiro o atleta em "Atletas" ou corrige o nome.</p>' : '');
    var is = document.getElementById('is');
    if (is) is.addEventListener('click', save);
  });
  function save(){
    var sb = sbClient(), did = +idd.value, im = document.getElementById('im');
    var rows = parsed.filter(function(r){ return r.ok; }).map(function(r){
      return { atleta_id: r.at.id, distancia_id: did, tempo: r.tempo, ritmo: r.ritmo || null, geral_l: r.g[0], geral_t: r.g[1], gen_l: r.q[0], gen_t: r.q[1], esc_l: r.e[0], esc_t: r.e[1], esc_nome: r.escn };
    });
    var cl = +document.getElementById('cl').value || null, ct = +document.getElementById('ct').value || null;
    after(sb.from('resultados').upsert(rows, { onConflict: 'atleta_id,distancia_id' }))
      .then(function(){ return after(sb.from('distancias').update({ col_lugar: cl, col_total: ct }).eq('id', did)); })
      .then(function(){ return after(sb.from('provas').update({ fotos: document.getElementById('if').value.trim() || null }).eq('id', ip.value)); })
      .then(function(){ return loadData(); }).then(function(d){ DB = d; msg(im, plural(rows.length,'resultado gravado','resultados gravados') + '. Já aparecem no site.', true); })
      .catch(function(err){ msg(im, 'Não foi possível gravar: ' + (err.message || err)); });
  }
}

/* ---------- provas e inscrições ---------- */
function pgProvas(sub){
  if (sub) return pgProvaEdit(sub);
  var list = DB.provas.slice().reverse().map(function(p){
    var dm = dmy(p.data);
    return '<a href="#/admin/provas/' + p.id + '"><span><b>' + esc(p.nome) + '</b><br><span class="mute" style="font-size:13px">' + dm.d + ' ' + dm.m + ' · ' + esc(p.local) + ' · ' + esc(p.distancias.map(function(d){ return d.dist; }).join(', ')) + '</span></span><span class="mute">Editar</span></a>';
  }).join('');
  shell('provas', '<div class="row"><h1>Provas</h1><span style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost small" href="#/admin/pass">Mudar palavra-passe</a><a class="btn ghost small" href="#/admin/sair">Terminar sessão</a></span></div><div class="grid2">' +
    '<div class="panel form"><h2>Nova prova</h2><label for="nd">Data</label><input id="nd" type="date"><label for="nn">Nome</label><input id="nn"><label for="nl">Localidade</label><input id="nl">' +
    '<label for="nt">Tipo</label><select id="nt">' + opts(TIPOS) + '</select>' +
    distBuilder('nds', 'Distâncias') + '<button class="btn" id="nb">Criar prova</button><div id="nm"></div></div>' +
    '<div class="panel"><h2>Todas as provas</h2><div class="list" style="max-height:560px;overflow:auto">' + list + '</div></div></div>');
  wireBuilder('nds');
  document.getElementById('nb').addEventListener('click', function(){
    var sb = sbClient(), nm = document.getElementById('nm'), d = document.getElementById('nd').value, n = document.getElementById('nn').value.trim();
    if (!d || !n) return msg(nm, 'Preenche a data e o nome.');
    var id = slug(n) + '-' + d.slice(0,4);
    var dists = readBuilder('nds');
    after(sb.from('provas').insert({ id: id, data: d, nome: n, local: document.getElementById('nl').value.trim(), tipo: document.getElementById('nt').value }))
      .then(function(){ return dists.length ? after(sb.from('distancias').insert(dists.map(function(x, i){ return { prova_id: id, dist: x, ordem: i }; }))) : null; })
      .then(function(){ return loadData(); }).then(function(dd){ DB = dd; location.hash = '#/admin/provas/' + id; })
      .catch(function(err){ msg(nm, 'Não foi possível criar: ' + (err.message || err)); });
  });
}
function pgProvaEdit(id){
  var p = prova(id); if (!p) return shell('provas', '<div class="empty"><h1>Prova não encontrada</h1></div>');
  var ats = DB.atletas.filter(function(a){ return !a.menor; });
  var blocks = p.distancias.map(function(d){
    var rows = ats.map(function(a){
      var st = d.inscritos.indexOf(a.id) >= 0 ? 'inscrito' : d.interessados.indexOf(a.id) >= 0 ? 'interessado' : (d.ausentes || []).indexOf(a.id) >= 0 ? 'ausente' : '';
      return '<div class="insc-row"><span>' + esc(a.nome) + '</span><select class="inp" data-d="' + d._id + '" data-a="' + a.id + '" aria-label="Estado de ' + esc(a.nome) + ' em ' + esc(d.dist) + '">' + opts([['','Não vai'],['inscrito','Inscrito'],['interessado','Interessado'],['ausente','Ausente']], st) + '</select></div>';
    }).join('');
    return '<div class="panel form"><div class="row"><h2>' + esc(d.dist) + '</h2></div>' +
      '<div class="grid3"><div><label>Mínimo para a classificação coletiva</label><input class="inp" type="number" min="1" data-min="' + d._id + '" value="' + d.min + '"></div>' +
      '<div><label>Lugar na classificação coletiva</label><input class="inp" type="number" min="1" data-cl="' + d._id + '" value="' + ((d.coletiva || {}).lugar || '') + '"></div>' +
      '<div><label>Total equipas</label><input class="inp" type="number" min="1" data-ct="' + d._id + '" value="' + ((d.coletiva || {}).total || '') + '"></div></div>' +
      '<div style="max-height:300px;overflow:auto">' + rows + '</div></div>';
  }).join('');
  shell('provas', '<div class="row"><div><span class="mute">' + dmy(p.data).d + ' ' + dmy(p.data).m + ' · ' + esc(p.local) + '</span><h1>' + esc(p.nome) + '</h1></div><a class="btn ghost small" href="#/admin/provas">Voltar</a></div>' +
    '<div class="panel form"><label for="pf">Pasta de fotos (Google Drive)</label><input id="pf" value="' + esc(p.fotos || '') + '" placeholder="https://drive.google.com/drive/folders/...">' +
    '<label for="pt">Tipo</label><select id="pt">' + opts(TIPOS, p.tipo === 'Trail' ? 'Trail' : 'Atletismo') + '</select>' +
    distBuilder('pd', 'Acrescentar distâncias') + '</div>' +
    '<div class="dists">' + blocks + '</div><div id="pm"></div><button class="btn" id="ps">Gravar alterações</button>');
  wireBuilder('pd');
  document.getElementById('ps').addEventListener('click', function(){
    var sb = sbClient(), pm = document.getElementById('pm'), jobs = [];
    jobs.push(after(sb.from('provas').update({ fotos: document.getElementById('pf').value.trim() || null, tipo: document.getElementById('pt').value }).eq('id', id)));
    var nd = readBuilder('pd');
    if (nd.length) jobs.push(after(sb.from('distancias').insert(nd.map(function(x, i){ return { prova_id: id, dist: x, ordem: p.distancias.length + i }; }))));
    p.distancias.forEach(function(d){
      var g = function(attr){ var v = main.querySelector('[' + attr + '="' + d._id + '"]').value; return v ? +v : null; };
      jobs.push(after(sb.from('distancias').update({ min: g('data-min') || 3, col_lugar: g('data-cl'), col_total: g('data-ct') }).eq('id', d._id)));
    });
    var ins = [], del = [];
    main.querySelectorAll('select[data-d]').forEach(function(s){
      if (s.value) ins.push({ distancia_id: +s.dataset.d, atleta_id: s.dataset.a, estado: s.value });
      else del.push(s);
    });
    var dids = p.distancias.map(function(d){ return d._id; });
    Promise.all(jobs)
      .then(function(){ return dids.length ? after(sb.from('inscricoes').delete().in('distancia_id', dids)) : null; })
      .then(function(){ return ins.length ? after(sb.from('inscricoes').insert(ins)) : null; })
      .then(function(){ return loadData(); }).then(function(dd){ DB = dd; pgProvaEdit(id); msg(document.getElementById('pm'), 'Alterações gravadas.', true); })
      .catch(function(err){ msg(pm, 'Não foi possível gravar: ' + (err.message || err)); });
  });
}

/* ---------- atletas e dados privados ---------- */
function pgAtletasAdm(sub){
  if (sub === 'ficha') return pgFicha();
  if (sub) return pgAtletaEdit(sub);
  var list = DB.atletas.map(function(a){ return '<a href="#/admin/atletas/' + a.id + '"><span><b>' + esc(a.nome) + '</b> <span class="mute">' + esc(a.escalao || '') + (a.menor ? ' · menor (iniciais)' : '') + '</span></span><span class="mute">Editar</span></a>'; }).join('');
  shell('atletas', '<div class="row"><h1>Atletas</h1><span style="display:flex;gap:8px"><a class="btn small" href="#/admin/atletas/ficha">Ficha da equipa (DN, CC, NIF)</a><a class="btn ghost small" href="#/admin/pass">Mudar palavra-passe</a><a class="btn ghost small" href="#/admin/sair">Terminar sessão</a></span></div><div class="grid2">' +
    '<div class="panel form"><h2>Novo atleta</h2><label for="an">Nome (menores: só iniciais)</label><input id="an"><label for="as">Sexo</label><select id="as">' + opts([['M','Masculino'],['F','Feminino']]) + '</select>' +
    '<label for="ae">Escalão</label><input id="ae" placeholder="M40"><label><input type="checkbox" id="am" style="min-height:0;width:auto"> Menor de idade</label>' +
    '<p class="note">Dados privados (só administradores, não aparecem no site)</p><label for="adn">Data de nascimento</label><input id="adn" type="date"><label for="acc">Cartão de Cidadão</label><input id="acc"><label for="anf">NIF</label><input id="anf" inputmode="numeric">' +
    '<button class="btn" id="ab">Acrescentar</button><div id="amsg"></div></div>' +
    '<div class="panel"><h2>Plantel</h2><div class="list" style="max-height:560px;overflow:auto">' + list + '</div></div></div>');
  document.getElementById('ab').addEventListener('click', function(){
    var n = document.getElementById('an').value.trim(), am = document.getElementById('amsg'); if (!n) return msg(am, 'Escreve o nome.');
    var pv = function(x){ return document.getElementById(x).value.trim() || null; };
    after(sbClient().from('atletas').insert({ id: slug(n), nome: n, sexo: document.getElementById('as').value, escalao: document.getElementById('ae').value.trim(), menor: document.getElementById('am').checked }))
      .then(function(){ return (pv('adn') || pv('acc') || pv('anf')) ? after(sbClient().from('dados_privados').upsert({ atleta_id: slug(n), data_nasc: pv('adn'), cc: pv('acc'), nif: pv('anf'), atualizado: new Date().toISOString() })) : null; })
      .then(function(){ return loadData(); }).then(function(d){ DB = d; location.hash = '#/admin/atletas/' + slug(n); })
      .catch(function(err){ msg(am, 'Não foi possível acrescentar: ' + (err.message || err)); });
  });
}
function pgAtletaEdit(id){
  var a = atleta(id); if (!a) return shell('atletas', '<div class="empty"><h1>Atleta não encontrado</h1></div>');
  var sb = sbClient();
  shell('atletas', '<div class="row"><h1>' + esc(a.nome) + '</h1><a class="btn ghost small" href="#/admin/atletas">Voltar</a></div><div class="grid2">' +
    '<div class="panel form"><h2>Dados públicos</h2><label for="en">Nome</label><input id="en" value="' + esc(a.nome) + '"><label for="ee">Escalão</label><input id="ee" value="' + esc(a.escalao || '') + '">' +
    '<label for="ef">Foto (link do ficheiro no Google Drive)</label><input id="ef" value="' + esc(a.foto || '') + '"><div id="efp"></div></div>' +
    '<div class="panel form"><div class="row"><h2>Dados privados</h2><button class="btn ghost small" id="tog" type="button">Mostrar</button></div><p class="note">Só administradores. Não aparecem no site.</p>' +
    '<label for="dn">Data de nascimento</label><input id="dn" type="password" class="masked"><label for="cc">Cartão de Cidadão</label><input id="cc" type="password" class="masked">' +
    '<label for="nf">NIF</label><input id="nf" type="password" class="masked"><label for="lc">Licença FPA</label><input id="lc" type="password" class="masked"><label for="ct2">Contacto</label><input id="ct2" type="password" class="masked"></div></div>' +
    '<div id="em2"></div><button class="btn" id="es">Gravar</button>');
  var prev = function(){ var u = driveImg(document.getElementById('ef').value.trim()); document.getElementById('efp').innerHTML = u ? '<img src="' + esc(u) + '" alt="Pré-visualização da foto" style="width:140px;height:140px;object-fit:cover;border-radius:50%">' : ''; };
  document.getElementById('ef').addEventListener('change', prev); prev();
  var F = ['dn','cc','nf','lc','ct2'];
  document.getElementById('tog').addEventListener('click', function(e){ var show = e.target.textContent === 'Mostrar'; F.forEach(function(f){ document.getElementById(f).type = show ? (f === 'dn' ? 'date' : 'text') : 'password'; }); e.target.textContent = show ? 'Esconder' : 'Mostrar'; });
  sb.from('dados_privados').select('*').eq('atleta_id', id).maybeSingle().then(function(r){
    var d = r.data || {}; document.getElementById('dn').value = d.data_nasc || ''; document.getElementById('cc').value = d.cc || ''; document.getElementById('nf').value = d.nif || ''; document.getElementById('lc').value = d.licenca || ''; document.getElementById('ct2').value = d.contacto || '';
  });
  document.getElementById('es').addEventListener('click', function(){
    var em = document.getElementById('em2'), v = function(x){ return document.getElementById(x).value.trim() || null; };
    after(sb.from('atletas').update({ nome: v('en'), escalao: v('ee'), foto: driveImg(v('ef')) || null }).eq('id', id))
      .then(function(){ return after(sb.from('dados_privados').upsert({ atleta_id: id, data_nasc: v('dn'), cc: v('cc'), nif: v('nf'), licenca: v('lc'), contacto: v('ct2'), atualizado: new Date().toISOString() })); })
      .then(function(){ return loadData(); }).then(function(d){ DB = d; msg(em, 'Gravado.', true); })
      .catch(function(err){ msg(em, 'Não foi possível gravar: ' + (err.message || err)); });
  });
}

function pgFicha(){
  shell('atletas', '<div class="row"><h1>Ficha da equipa</h1><span style="display:flex;gap:8px"><button class="btn small" id="fg" type="button">Gravar alterações</button><button class="btn ghost small" id="fx" type="button">Exportar (CSV)</button><a class="btn ghost small" href="#/admin/atletas">Voltar</a></span></div>' +
    '<p class="note">Escreve diretamente nas células e carrega em Gravar alterações. Só administradores com sessão iniciada veem esta página.</p><div id="fm"></div><div class="panel" style="overflow:auto"><div id="ft">A carregar…</div></div>');
  var H = ['Atleta','Escalão','Data de nascimento','Cartão de Cidadão','NIF','Nº FPA','Nº ATRP','Contacto'];
  var K = ['data_nasc','cc','nif','licenca','atrp','contacto'];
  sbClient().from('dados_privados').select('*').then(function(r){
    if (r.error) { document.getElementById('ft').textContent = 'Não foi possível ler: ' + r.error.message; return; }
    var by = {}; (r.data || []).forEach(function(d){ by[d.atleta_id] = d; });
    document.getElementById('ft').innerHTML = '<table class="ficha"><thead><tr>' + H.map(function(h){ return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      DB.atletas.map(function(a){ var d = by[a.id] || {};
        return '<tr data-a="' + esc(a.id) + '"><td><a href="#/admin/atletas/' + esc(a.id) + '">' + esc(a.nome) + '</a></td><td><input class="inp" data-k="escalao" value="' + esc(a.escalao || '') + '" aria-label="Escalão de ' + esc(a.nome) + '"></td>' +
          K.map(function(k, i){ return '<td><input class="inp' + (d[k] ? '' : ' vazio') + '" data-k="' + k + '"' + (k === 'data_nasc' ? ' type="date"' : '') + ' value="' + esc(d[k] || '') + '" aria-label="' + H[i + 2] + ' de ' + esc(a.nome) + '"></td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
    var ft = document.getElementById('ft');
    ft.addEventListener('input', function(e){ if (e.target.dataset.k) { e.target.closest('tr').dataset.mud = '1'; e.target.classList.toggle('vazio', !e.target.value); } });
    function linhas(){ return Array.prototype.map.call(ft.querySelectorAll('tbody tr'), function(tr){ var o = { id: tr.dataset.a, mud: tr.dataset.mud }; tr.querySelectorAll('[data-k]').forEach(function(i){ o[i.dataset.k] = i.value.trim() || null; }); return o; }); }
    document.getElementById('fg').onclick = function(){
      var fm = document.getElementById('fm'), sb = sbClient(), mud = linhas().filter(function(l){ return l.mud; });
      if (!mud.length) return msg(fm, 'Não há alterações para gravar.');
      Promise.all(mud.map(function(l){
        return after(sb.from('atletas').update({ escalao: l.escalao }).eq('id', l.id))
          .then(function(){ return after(sb.from('dados_privados').upsert({ atleta_id: l.id, data_nasc: l.data_nasc, cc: l.cc, nif: l.nif, licenca: l.licenca, atrp: l.atrp, contacto: l.contacto, atualizado: new Date().toISOString() })); });
      })).then(function(){ return loadData(); }).then(function(d){ DB = d; ft.querySelectorAll('tr[data-mud]').forEach(function(tr){ delete tr.dataset.mud; }); msg(fm, mud.length + (mud.length === 1 ? ' atleta atualizado.' : ' atletas atualizados.'), true); })
        .catch(function(err){ msg(fm, 'Não foi possível gravar: ' + (err.message || err)); });
    };
    document.getElementById('fx').onclick = function(){
      var q = function(v){ return '"' + String(v == null ? '' : v).replace(/"/g,'""') + '"'; };
      var nomes = {}; DB.atletas.forEach(function(a){ nomes[a.id] = a.nome; });
      var csv = '﻿' + [H].concat(linhas().map(function(l){ return [nomes[l.id], l.escalao, l.data_nasc, l.cc, l.nif, l.licenca, l.atrp, l.contacto]; })).map(function(x){ return x.map(q).join(';'); }).join('\r\n');
      var u = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      var l = document.createElement('a'); l.href = u; l.download = 'ficha-puro-gardunho.csv'; l.click(); URL.revokeObjectURL(u);
    };
  });
}

/* ---------- redes sociais ---------- */
function pgSocial(){
  var sb = sbClient();
  var provasOpts = [['','(sem prova)']].concat(DB.provas.slice().reverse().map(function(p){ return [p.id, p.nome]; }));
  shell('social', '<div class="row"><h1>Redes sociais</h1><span style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn ghost small" href="#/admin/pass">Mudar palavra-passe</a><a class="btn ghost small" href="#/admin/sair">Terminar sessão</a></span></div>' +
    '<div style="display:grid;grid-template-columns:minmax(280px,360px) minmax(0,1fr);gap:16px" class="soc">' +
    '<div class="panel form"><h2>Nova publicação</h2><label for="sp">Prova</label><select id="sp">' + opts(provasOpts) + '</select>' +
    '<label for="sr">Onde</label><select id="sr">' + opts([['Instagram e Facebook','Instagram e Facebook'],['Instagram · story','Instagram · story'],['Facebook','Facebook']]) + '</select>' +
    '<label for="sti">Título</label><input id="sti"><label for="si">Imagem (link do ficheiro no Google Drive)</label><input id="si" placeholder="https://drive.google.com/file/d/..."><div id="sip"></div>' +
    '<label for="sl">Legenda</label><textarea id="sl" style="font-family:inherit;font-size:14px"></textarea><button class="btn" id="sb">Guardar cartão</button><div id="sm"></div></div>' +
    '<div><h2 style="margin-bottom:10px">Publicações preparadas</h2><div class="grid3" id="sposts"><p class="mute">A carregar…</p></div></div></div>');
  var si = document.getElementById('si');
  si.addEventListener('change', function(){ var u = driveImg(si.value.trim()); document.getElementById('sip').innerHTML = u ? '<img src="' + esc(u) + '" alt="Pré-visualização da imagem" style="width:100%;height:120px;object-fit:cover;border-radius:10px">' : ''; });
  function load(){
    sb.from('publicacoes').select('*').order('criado', { ascending: false }).limit(9).then(function(r){
      var el = document.getElementById('sposts'); if (!el) return;
      if (r.error) return msg(el, 'Não foi possível carregar.');
      el.innerHTML = r.data.length ? r.data.map(function(x){
        return '<div class="post">' + (x.imagem ? '<img src="' + esc(x.imagem) + '" alt="' + esc(x.titulo || 'Imagem da publicação') + '">' : '<div class="noimg">Sem imagem</div>') +
          '<div class="bd"><span class="note">' + esc(x.rede || '') + '</span><b>' + esc(x.titulo || '') + '</b><span class="cap">' + esc(x.legenda || '') + '</span>' +
          '<div class="chips" style="margin-top:auto"><button class="btn small" data-copy="' + x.id + '">Copiar legenda</button><button class="btn ghost small" data-del="' + x.id + '">Apagar</button></div></div></div>';
      }).join('') : '<p class="mute">Ainda não há publicações.</p>';
      el.querySelectorAll('[data-copy]').forEach(function(b){ b.addEventListener('click', function(){ var x = r.data.find(function(y){ return String(y.id) === b.dataset.copy; }); navigator.clipboard.writeText(x.legenda || '').then(function(){ b.textContent = 'Copiada'; }); }); });
      el.querySelectorAll('[data-del]').forEach(function(b){ b.addEventListener('click', function(){ if (confirm('Apagar esta publicação?')) sb.from('publicacoes').delete().eq('id', +b.dataset.del).then(load); }); });
    });
  }
  document.getElementById('sb').addEventListener('click', function(){
    var sm = document.getElementById('sm');
    after(sb.from('publicacoes').insert({ prova_id: document.getElementById('sp').value || null, rede: document.getElementById('sr').value, titulo: document.getElementById('sti').value.trim(), legenda: document.getElementById('sl').value, imagem: driveImg(si.value.trim()) || null }))
      .then(function(){ msg(sm, 'Cartão guardado.', true); load(); }).catch(function(err){ msg(sm, 'Não foi possível guardar: ' + (err.message || err)); });
  });
  load();
}

/* ---------- definir palavra-passe (convite ou recuperação) ---------- */
A.route = function(parts){
  session = SESSION;
  var page = parts[0] || '';
  if (page === 'sair') return sair();
  if (page === 'pass') { location.hash = '#/palavra-passe'; return; }
  if (page === 'provas') return pgProvas(parts[1]);
  if (page === 'atletas') return pgAtletasAdm(parts[1]);
  if (page === 'contas') return pgContas();
  if (page === 'social') return pgSocial();
  return pgImportar();
};
window.PGAdmin = A;
})();
