/* Recap da época: 3 cartões em imagem (1080x1920) para partilhar. Desenhados em canvas, sem servidor. */
(function(){
  var FF = '"Poppins", system-ui, sans-serif', S = 4.5, W = 1080, H = 1920;
  var ORANGE = '#EE7518', INK = '#2B2B2B';
  var RIDGES = [
    { y: [18,6,14,0,12,2,10,4,14,8], f: '#C9C7C2', c: '#8F8D89', b: 322 },
    { y: [16,4,12,0,10,2,12,4,10,6], f: '#9A9894', c: '#6B6966', b: 340 },
    { y: [14,2,10,0,8,4,10,2,8,4],   f: '#6B6966', c: '#4A4846', b: 356 },
    { y: [12,2,10,0,8,2,10,4,8,2],   f: ORANGE,   c: '#B9500B', b: 370 },
    { y: [10,2,8,0,6,2,8,0,6,2],     f: '#1B1B1B', c: ORANGE,   b: 386 }
  ];
  var VALORES = ['PERTENÇA', 'DESCOBERTA', 'RESPEITO', 'GARRA', 'AMIZADE'];

  /* ---------- dados ---------- */
  function kmOf(dist){
    var s = String(dist || ''), m = s.match(/(\d+(?:[.,]\d+)?)\s*k(?:m)?\b/i);
    if (m) return parseFloat(m[1].replace(',', '.'));
    if (/meia/i.test(s)) return 21.1;
    if (/maratona/i.test(s)) return 42.2;
    return 0;
  }
  function fmt(n){
    var r = Math.round(n * 10) / 10;
    return (r % 1 === 0 ? String(r) : String(r).replace('.', ',')).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  function participantes(p, d){
    var ids = (d.inscritos || []).slice();
    DB.resultados.forEach(function(r){ if (r.prova === p.id && r.dist === d.dist && ids.indexOf(r.atleta) < 0) ids.push(r.atleta); });
    return ids;
  }
  function dadosEquipa(){
    var provas = 0, part = 0, km = 0, atl = {};
    DB.provas.filter(isPast).forEach(function(p){
      var teve = false;
      p.distancias.forEach(function(d){ var ids = participantes(p, d); if (!ids.length) return; teve = true; part += ids.length; km += kmOf(d.dist) * ids.length; ids.forEach(function(a){ atl[a] = 1; }); });
      if (teve) provas++;
    });
    return { provas: provas, atletas: Object.keys(atl).length, part: part, km: km };
  }
  function dadosAtleta(id){
    var provas = {}, km = 0, maior = 0;
    DB.provas.filter(isPast).forEach(function(p){
      p.distancias.forEach(function(d){ if (participantes(p, d).indexOf(id) < 0) return; provas[p.id] = 1; var k = kmOf(d.dist); km += k; if (k > maior) maior = k; });
    });
    return { provas: Object.keys(provas).length, km: km, maior: maior };
  }
  function top3Atleta(id){
    return DB.resultados.filter(function(r){ return r.atleta === id; })
      .sort(function(a, b){ return pct(b.geral) - pct(a.geral) || a.geral[0] - b.geral[0]; }).slice(0, 3)
      .map(function(r){ var p = prova(r.prova), dm = dmy(p.data); return { rank: r.geral[0] + '.º', nome: p.nome, sub: r.dist + ' · ' + dm.m + ' ' + p.data.slice(0, 4) + ' · de ' + r.geral[1] }; });
  }
  function top3Equipa(){
    var cols = [];
    DB.provas.filter(isPast).forEach(function(p){ p.distancias.forEach(function(d){ if (d.coletiva) cols.push({ p: p, d: d }); }); });
    function pc(c){ return c.total > 1 ? (c.total - c.lugar) / (c.total - 1) : 1; }
    return cols.sort(function(a, b){ return pc(b.d.coletiva) - pc(a.d.coletiva) || b.d.coletiva.total - a.d.coletiva.total; }).slice(0, 3)
      .map(function(x){ var dm = dmy(x.p.data); return { rank: x.d.coletiva.lugar + '.º', nome: x.p.nome, sub: x.d.dist + ' · ' + dm.m + ' ' + x.p.data.slice(0, 4) + ' · de ' + x.d.coletiva.total + ' equipas' }; });
  }

  /* ---------- desenho ---------- */
  function tw(c, s, o){
    c.font = (o.w || 400) + ' ' + o.s + 'px ' + FF;
    var ls = o.ls || 0, a = Array.from(s), t = 0;
    if (!ls) return c.measureText(s).width;
    a.forEach(function(ch){ t += c.measureText(ch).width; });
    return t + ls * (a.length - 1);
  }
  function tx(c, s, x, y, o){
    var ls = o.ls || 0, al = o.a || 'left', t = tw(c, s, o);
    c.font = (o.w || 400) + ' ' + o.s + 'px ' + FF; c.fillStyle = o.c; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    var sx = al === 'center' ? x - t / 2 : (al === 'right' ? x - t : x);
    if (!ls) { c.fillText(s, sx, y); return { x: sx, w: t }; }
    var cx = sx; Array.from(s).forEach(function(ch){ c.fillText(ch, cx, y); cx += c.measureText(ch).width + ls; });
    return { x: sx, w: t };
  }
  function fit(c, s, o, max){ var z = { s: o.s, w: o.w, ls: o.ls }; while (z.s > 10 && tw(c, s, z) > max) z.s -= 2; return z.s; }
  function cut(c, s, o, max){ if (tw(c, s, o) <= max) return s; while (s.length > 1 && tw(c, s + '…', o) > max) s = s.slice(0, -1); return s + '…'; }
  function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ridges(c){
    RIDGES.forEach(function(l, i){
      var n = l.y.length, pts = l.y.map(function(v, k){ return [k * 240 / (n - 1), l.b + v]; });
      c.beginPath(); pts.forEach(function(p, k){ if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
      c.lineTo(240, 430); c.lineTo(0, 430); c.closePath(); c.fillStyle = l.f; c.fill();
      c.strokeStyle = l.c; c.lineWidth = 0.6; c.globalAlpha = i === 4 ? 0.55 : 0.45;
      for (var j = 1; j <= 3; j++) { c.beginPath(); pts.forEach(function(p, k){ if (k) c.lineTo(p[0], p[1] + j * 5); else c.moveTo(p[0], p[1] + j * 5); }); c.stroke(); }
      c.globalAlpha = 1;
    });
  }
  function moldura(c){
    c.fillStyle = '#2B2B2B'; c.fillRect(0, 0, 240, 430);
    c.fillStyle = '#fff'; c.fillRect(0, 0, 240, 70);
    tx(c, 'PURO GARDUNHO', 120, 36, { s: 17, w: 800, c: INK, ls: 0.34, a: 'center' });
    var sub = tx(c, 'TRAIL TEAM', 120, 52, { s: 6.8, w: 500, c: ORANGE, ls: 2.2, a: 'center' });
    c.fillStyle = ORANGE; c.fillRect(sub.x - 4.5 - 12.5, 49, 12.5, 1.7); c.fillRect(sub.x + sub.w + 4.5, 49, 12.5, 1.7);
  }
  function rodape(c){
    var o = { s: 5.6, w: 400, c: '#fff', ls: 0.6 }, items = [], gap = 2.4, tot = 0;
    VALORES.forEach(function(v, i){ if (i) items.push('•'); items.push(v); });
    var ws = items.map(function(s){ return tw(c, s, o); });
    ws.forEach(function(w){ tot += w; }); tot += gap * (items.length - 1) * 2;
    var x = 120 - tot / 2;
    items.forEach(function(s, i){ var oo = { s: o.s, w: o.w, ls: o.ls, c: s === '•' ? ORANGE : '#fff' }; tx(c, s, x, 412, oo); x += ws[i] + gap * 2; });
  }
  function colunas(c, y, a){ a.forEach(function(k){ tx(c, k[1], k[0], y, { s: 20, w: 700, c: '#fff' }); tx(c, k[2], k[0], y + 13, { s: 8, c: '#9A9A9A' }); }); }
  function corpoEquipa(c, d){
    tx(c, 'EQUIPA · ' + DB.epoca, 20, 116, { s: 10, c: '#9A9A9A', ls: 2 });
    var n = fmt(d.km), s = fit(c, n, { s: 84, w: 700 }, 205);
    tx(c, n, 18, 198, { s: s, w: 700, c: ORANGE });
    tx(c, 'km juntos', 20, 226, { s: 22, w: 600, c: '#fff' });
    colunas(c, 262, [[20, fmt(d.provas), d.provas === 1 ? 'prova' : 'provas'], [78, fmt(d.atletas), d.atletas === 1 ? 'atleta' : 'atletas'], [138, fmt(d.part), d.part === 1 ? 'participação' : 'participações']]);
    tx(c, 'Todos a contar, em cada prova.', 20, 304, { s: 10, c: '#CFCFCF' });
  }
  function corpoAtleta(c, a, d){
    var ws = String(a.nome || '').trim().split(/\s+/), nome = ws[0] || '', ap = ws.length > 1 ? ws[ws.length - 1] : '';
    tx(c, 'ATLETA · ' + DB.epoca, 20, 112, { s: 10, c: '#9A9A9A', ls: 2 });
    tx(c, nome, 20, 146, { s: fit(c, nome, { s: 28, w: 700 }, 200), w: 700, c: '#fff' });
    if (ap) tx(c, ap, 20, 176, { s: fit(c, ap, { s: 28, w: 700 }, 200), w: 700, c: ORANGE });
    var n = fmt(d.km), s = fit(c, n, { s: 58, w: 700 }, 205);
    tx(c, n, 18, 232, { s: s, w: 700, c: ORANGE });
    tx(c, 'km percorridos', 20, 252, { s: 16, w: 600, c: '#fff' });
    var cols = [[20, fmt(d.provas), d.provas === 1 ? 'prova' : 'provas']];
    if (d.maior) cols.push([78, fmt(d.maior), 'km, a maior']);
    colunas(c, 280, cols);
  }
  function corpoTop(c, titulo, rows){
    tx(c, titulo, 20, 108, { s: 10, c: '#9A9A9A', ls: 2 });
    var cores = ['#D4AF37', '#B8B8B8', '#C77B3B'];
    rows.forEach(function(r, i){
      var y = 124 + i * 60;
      c.fillStyle = cores[i]; c.beginPath(); c.arc(38, y + 22, 18, 0, Math.PI * 2); c.fill();
      tx(c, r.rank, 38, y + 26, { s: fit(c, r.rank, { s: 11, w: 700 }, 29), w: 700, c: INK, a: 'center' });
      tx(c, cut(c, r.nome, { s: 13, w: 700 }, 158), 66, y + 19, { s: 13, w: 700, c: '#fff' });
      tx(c, cut(c, r.sub, { s: 9 }, 158), 66, y + 35, { s: 9, c: '#9A9A9A' });
    });
  }
  function cartao(corpo){
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var c = cv.getContext('2d'); c.scale(S, S);
    c.save(); rr(c, 0, 0, 240, H / S, 0); c.clip();
    moldura(c); corpo(c); ridges(c); rodape(c); c.restore();
    return new Promise(function(ok){ cv.toBlob(function(b){ ok(b); }, 'image/png'); });
  }
  function fontes(){
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([400, 500, 600, 700, 800].map(function(w){ return document.fonts.load(w + ' 20px Poppins'); })).catch(function(){});
  }
  function gerar(tipo){
    var eq = dadosEquipa(), jobs = [function(){ return cartao(function(c){ corpoEquipa(c, eq); }); }];
    if (tipo === 'atleta' && ME && ME.atleta) {
      var a = ME.atleta, da = dadosAtleta(a.id), t = top3Atleta(a.id);
      jobs.push(function(){ return cartao(function(c){ corpoAtleta(c, a, da); }); });
      if (t.length) jobs.push(function(){ return cartao(function(c){ corpoTop(c, 'OS MEUS 3 MELHORES', t); }); });
    } else {
      var te = top3Equipa();
      if (te.length) jobs.push(function(){ return cartao(function(c){ corpoTop(c, 'OS 3 MELHORES DA EQUIPA', te); }); });
    }
    return fontes().then(function(){ return Promise.all(jobs.map(function(j){ return j(); })); });
  }

  /* ---------- janela de partilha ---------- */
  var blobs = [], urls = [];
  function nomeF(i){ return 'puro-gardunho-recap-' + (i + 1) + '.png'; }
  function ficheiros(){ return blobs.map(function(b, i){ return new File([b], nomeF(i), { type: 'image/png' }); }); }
  function podePartilhar(){ try { return !!(navigator.canShare && navigator.canShare({ files: ficheiros() })); } catch (e) { return false; } }
  function guardar(){
    blobs.forEach(function(b, i){ setTimeout(function(){ var a = document.createElement('a'); a.href = urls[i]; a.download = nomeF(i); document.body.appendChild(a); a.click(); a.remove(); }, i * 350); });
  }
  function partilhar(msg){
    if (!podePartilhar()) { guardar(); return; }
    navigator.share({ files: ficheiros(), title: 'Puro Gardunho Trail Team', text: 'Época ' + DB.epoca + ' · Puro Gardunho Trail Team' })
      .catch(function(e){ if (e && e.name !== 'AbortError') { msg.textContent = 'Não foi possível abrir a partilha. Guarda as imagens e partilha a partir da galeria.'; } });
  }
  function janela(){
    var el = document.getElementById('rwin');
    if (!el) {
      el = document.createElement('div'); el.id = 'rwin'; el.className = 'dwin rwin'; el.hidden = true; document.body.appendChild(el);
      el.addEventListener('click', function(e){ if (e.target === el || e.target.closest('[data-rx]')) { el.hidden = true; return; } });
      document.addEventListener('keydown', function(e){ if (e.key === 'Escape') el.hidden = true; });
    }
    return el;
  }
  var SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>';
  function abrir(tipo){
    var el = janela();
    el.innerHTML = '<div class="dsheet" role="dialog" aria-modal="true" aria-label="Recap da época"><div class="drow"><div><b style="font-size:18px">Recap da época</b><span class="mute">' + (tipo === 'atleta' ? 'A tua época e a da equipa' : 'A época da equipa') + '</span></div><button type="button" class="dx" data-rx aria-label="Fechar">×</button></div><div class="rload" role="status">A preparar os cartões…</div></div>';
    el.hidden = false;
    gerar(tipo).then(function(bs){
      urls.forEach(function(u){ URL.revokeObjectURL(u); });
      blobs = bs; urls = bs.map(function(b){ return URL.createObjectURL(b); });
      var sh = el.querySelector('.dsheet'), ld = el.querySelector('.rload');
      var can = podePartilhar();
      ld.outerHTML = '<div class="rstrip" tabindex="0" aria-label="Cartões do recap">' + urls.map(function(u, i){ return '<img src="' + u + '" alt="Cartão ' + (i + 1) + ' de ' + urls.length + '">'; }).join('') + '</div>' +
        '<div class="dact"><button type="button" class="btn save" data-rshare>' + SVG + ' ' + (can ? 'Partilhar' : 'Guardar imagens') + '</button>' + (can ? '<button type="button" class="btn ghost" data-rsave>Guardar imagens</button>' : '') + '</div><div class="note" id="rmsg" role="status"></div>';
      sh.querySelector('[data-rshare]').onclick = function(){ partilhar(document.getElementById('rmsg')); };
      var sv = sh.querySelector('[data-rsave]'); if (sv) sv.onclick = guardar;
    }).catch(function(err){
      console.warn(err);
      var ld = el.querySelector('.rload'); if (ld) ld.textContent = 'Não foi possível gerar as imagens. Tenta outra vez.';
    });
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('[data-recap]'); if (!b) return;
    e.preventDefault(); abrir(b.dataset.recap);
  });
  window.PGRecap = { gerar: gerar, dadosEquipa: dadosEquipa, dadosAtleta: dadosAtleta, top3Atleta: top3Atleta, top3Equipa: top3Equipa };
})();
