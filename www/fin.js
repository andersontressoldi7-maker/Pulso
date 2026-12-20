(function () {
'use strict';
var P = window.P, h = P.h, S = P.S;
var BLUE = 'var(--blue)', CYAN = 'var(--cyan)', RED = 'var(--red)', AMBER = 'var(--amber)', GREEN = 'var(--green)';

/* ---------- gráfico de colunas com legenda ---------- */
P.columns = function (items, o) {
  o = o || {};
  var W = 320, H = o.height || 150, pl = 6, pb = 18, pt = 14, ns = 'http://www.w3.org/2000/svg';
  var max = o.goal || 0;
  items.forEach(function (it) { it.bars.forEach(function (b) { if (b.v > max) max = b.v; }); });
  max = max || 1; max *= 1.12;
  var n = items.length, gw = (W - pl * 2) / Math.max(1, n), svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
  var el = function (t, a, txt) { var e = document.createElementNS(ns, t); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  var y = function (v) { return pt + (H - pt - pb) * (1 - v / max); };
  el('line', { x1: pl, x2: W - pl, y1: H - pb, y2: H - pb, stroke: 'var(--line)', 'stroke-width': 1 });
  items.forEach(function (it, i) {
    var bw = Math.min(26, gw / (it.bars.length + 0.6)), x0 = pl + gw * i + (gw - bw * it.bars.length - (it.bars.length - 1) * 2) / 2;
    it.bars.forEach(function (b, j) {
      var x = x0 + j * (bw + 2), yy = y(b.v);
      el('rect', { x: x, y: yy, width: bw, height: Math.max(0, H - pb - yy), rx: 3, fill: b.color });
      if (o.values !== false && b.v > 0) el('text', { x: x + bw / 2, y: yy - 3, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--mut)' }, o.fmt ? o.fmt(b.v) : P.n0(b.v));
    });
    el('text', { x: pl + gw * i + gw / 2, y: H - 5, 'text-anchor': 'middle', 'font-size': 9, fill: 'var(--mut)' }, it.label);
  });
  if (o.goal) { el('line', { x1: pl, x2: W - pl, y1: y(o.goal), y2: y(o.goal), stroke: 'var(--red)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }); el('text', { x: W - pl, y: y(o.goal) - 3, 'text-anchor': 'end', 'font-size': 9, fill: 'var(--red)' }, 'Meta: ' + (o.goalLabel || P.n0(o.goal))); }
  return h('div', { class: 'chartwrap' }, svg);
};

/* ---------- cálculos ---------- */
P.range = function (m) {
  var v = P.st.fview || 'mes', cy = S.cycles.find(function (x) { return x.id === v; });
  if (v === 'custom' && P.st.fcustom) return { from: P.st.fcustom.from, to: P.st.fcustom.to, label: 'Período', cycle: null };
  if (cy) {
    var s = Math.min(cy.start_day, P.daysIn(m)), from = m + '-' + P.pad(s), to, nm = P.addMonths(m, 1);
    to = cy.end_day >= cy.start_day ? m + '-' + P.pad(Math.min(cy.end_day, P.daysIn(m))) : nm + '-' + P.pad(Math.min(cy.end_day, P.daysIn(nm)));
    return { from: from, to: to, label: cy.name, cycle: cy };
  }
  return { from: m + '-01', to: m + '-' + P.pad(P.daysIn(m)), label: 'Mês inteiro', cycle: null };
};
P.pendingIn = function (from, to) {
  var pRec = 0, pDesp = 0, mm = P.monthOf(from), last = P.monthOf(to), guard = 0;
  while (mm <= last && guard++ < 14) {
    P.billsFor(mm).forEach(function (i) { var d = mm + '-' + P.pad(i.day); if (!i.paid && d >= from && d <= to) { if (i.bill.kind === 'salario') pRec += i.amount; else pDesp += i.amount; } });
    mm = P.addMonths(mm, 1);
  }
  return { pRec: pRec, pDesp: pDesp };
};
P.fin = function (m, rng) {
  rng = rng || P.range(m);
  var tx = P.txv(), saldo = 0, guardado = 0, rec = 0, desp = 0, aj = 0;
  tx.forEach(function (t) {
    var a = Number(t.amount);
    if (t.type === 'receita') saldo += a; else if (t.type === 'despesa') saldo -= a; else if (t.type === 'ajuste') saldo += a;
    else if (t.type === 'guardar') { saldo -= a; guardado += a; } else if (t.type === 'resgatar') { saldo += a; guardado -= a; }
    if (t.date >= rng.from && t.date <= rng.to) { if (t.type === 'receita') rec += a; else if (t.type === 'despesa') desp += a; else if (t.type === 'ajuste') aj += a; }
  });
  var pe = P.pendingIn(rng.from, rng.to), pRec = pe.pRec, pDesp = pe.pDesp;
  var out = { rng: rng, saldo: saldo, cofrinho: guardado, rec: rec, desp: desp, aj: aj, pRec: pRec, pDesp: pDesp, projDesp: desp + pDesp, projRec: rec + pRec, projRes: rec + pRec - desp - pDesp, projSaldo: saldo + pRec - pDesp };
  if (rng.cycle && rng.cycle.bill_id) {
    var bill = S.bills.find(function (x) { return x.id === rng.cycle.bill_id; });
    if (bill) { var it = P.billsFor(P.monthOf(rng.from)).find(function (x) { return x.bill.id === bill.id; }); out.salary = { name: bill.name, amount: it ? it.amount : Number(bill.amount), paid: it ? it.paid : false }; out.salary.left = out.salary.amount - desp - pDesp; }
  }
  return out;
};
/* resultado de cada ciclo (e do mês) lado a lado */
P.cycleRows = function (m) {
  var rows = [], keep = P.st.fview, build = function (view, label) { P.st.fview = view; var r = P.range(m), f = P.fin(m, r); rows.push({ label: label, r: r, f: f }); };
  S.cycles.slice().sort(function (a, b) { return a.start_day - b.start_day; }).forEach(function (c) { build(c.id, c.name); });
  build('mes', 'Mês inteiro'); P.st.fview = keep;
  return rows;
};
var sign = function (n) { return (n >= 0 ? '+' : '−') + P.brl(Math.abs(n)); };
P.sign = sign;

/* ---------- lançamento ---------- */
P.txForm = function (t, defType) {
  var type = t ? t.type : (defType || 'despesa');
  var f = P.sheet(t ? 'Editar lançamento' : (type === 'receita' ? 'Nova receita' : 'Nova despesa'), [
    { k: 'type', label: 'Tipo', type: 'select', options: [['despesa', 'Despesa'], ['receita', 'Receita']], value: type },
    { k: 'amount', label: 'Valor (R$)', type: 'number', value: t ? String(t.amount).replace('.', ',') : '', req: 1, ph: '0,00' },
    { k: 'date', label: 'Data', type: 'date', value: t ? t.date : P.st.day, req: 1 },
    { k: 'cat', label: 'Categoria', type: 'combo', options: P.catOpts(type, false), value: t && t.category_id ? P.catName(t.category_id) : '', ph: 'Digite ou escolha (ex.: Alimentação → iFood)' },
    { k: 'note', label: 'Descrição (opcional)', value: t ? t.note : '', max: 120 }],
    async function (v) {
      var a = P.num(v.amount);
      if (a <= 0) { P.toast('Informe um valor maior que zero.'); throw new Error('x'); }
      var cid = v.cat_id || null;
      if (!cid && v.cat) { var nm = v.cat.split('→').pop().trim().slice(0, 40), ex = S.cats.find(function (c) { return P.norm(c.name) === P.norm(nm) && c.kind === v.type; }); cid = ex ? ex.id : (await P.add('cats', { name: nm, kind: v.type })).id; }
      var row = { type: v.type, amount: a, date: v.date, category_id: cid, note: v.note };
      if (t) await P.upd('tx', t, row); else await P.add('tx', row);
    }, { extra: t ? P.delBtn('Excluir este lançamento?', function () { return P.del('tx', t); }) : null });
  f.els.type.addEventListener('change', function () {
    var dl = document.getElementById('dl_cat'), ops = P.catOpts(f.els.type.value, false); f.els.cat.opts = ops;
    dl.replaceChildren.apply(dl, ops.map(function (o) { return h('option', { value: o[1] }); }));
  });
};
P.adjustForm = function () {
  var f0 = P.fin(P.st.month);
  P.sheet('Ajuste de saldo', [{ k: 'real', label: 'Saldo real agora (R$)', type: 'number', req: 1, hint: 'Saldo no sistema: ' + P.brl(f0.saldo) + '. A diferença vira um lançamento de verificação, para manter o histórico.' }],
    async function (v) {
      var real = P.num(v.real), diff = Math.round((real - f0.saldo) * 100) / 100;
      if (!diff) { P.toast('O saldo já confere.'); return; }
      await P.add('tx', { date: P.today(), amount: diff, type: 'ajuste', note: 'Verificação de saldo: sistema ' + P.brl(f0.saldo) + ', apurado ' + P.brl(real), origin: 'ajuste' });
      P.toast('Ajuste lançado: ' + sign(diff));
    }, { saveLabel: 'Lançar ajuste' });
};
P.pigForm = function (mode) {
  var f0 = P.fin(P.st.month), res = mode === 'resgatar';
  var f = P.sheet(res ? 'Resgatar do cofrinho' : 'Guardar no cofrinho', [{ k: 'v', label: 'Valor (R$)', type: 'number', req: 1, hint: res ? 'Guardado: ' + P.brl(f0.cofrinho) : 'Sai do saldo livre: ' + P.brl(f0.saldo) }],
    async function (v) {
      var a = P.num(v.v);
      if (a <= 0) { P.toast('Informe um valor maior que zero.'); throw new Error('x'); }
      if (res && a > f0.cofrinho + 0.001) { P.toast('Você só tem ' + P.brl(f0.cofrinho) + ' guardado.'); throw new Error('x'); }
      await P.add('tx', { date: P.today(), amount: a, type: mode, note: res ? 'Resgate do cofrinho' : 'Guardado no cofrinho', origin: 'cofrinho' });
    }, { saveLabel: res ? 'Resgatar' : 'Guardar', extra: res && f0.cofrinho > 0 ? h('button', { class: 'btn tonal', type: 'button', onclick: function () { f.els.v.value = String(f0.cofrinho).replace('.', ','); } }, 'Tudo') : null });
};

/* ---------- lançamento em massa ---------- */
P.bulk = function () {
  var rows = [], date = P.st.day;
  var labels = [];
  S.cats.forEach(function (c) { labels.push(P.catName(c.id)); if (c.parent_id) labels.push(c.name); });
  var resolve = function (txt) {
    var n = P.norm(txt); if (!n) return null;
    var hit = S.cats.find(function (c) { return P.norm(P.catName(c.id)) === n; }) || S.cats.find(function (c) { return c.parent_id && P.norm(c.name) === n; }) || S.cats.find(function (c) { return P.norm(c.name) === n; });
    return hit || null;
  };
  var normType = function (s) { var n = P.norm(s); if (/^r/.test(n)) return 'receita'; if (/^d/.test(n) || /^g/.test(n)) return 'despesa'; return ''; };
  var parseText = function (txt) {
    return txt.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var p = l.split(';').map(function (x) { return x.trim(); });
      return { sel: false, v: p[0] || '', t: normType(p[1] || '') || 'despesa', c: p[2] || '' };
    });
  };
  var ta, box = P.panel('Lançamento em massa', function (paint) {
    var wrap = h('div', {});
    ta = ta || h('textarea', { rows: 4, class: 'mono', placeholder: '50; despesa; mercado;\n120; receita; salário;\n45; despesa; ifood;' });
    var dateIn = h('input', { type: 'date', value: date, onchange: function () { date = dateIn.value || date; } });
    wrap.append(h('p', { class: 'muted' }, 'Digite no formato: valor; tipo; categoria (uma linha por lançamento).'), ta,
      h('div', { class: 'actions row' }, h('button', { class: 'btn tonal', type: 'button', onclick: function () { rows = rows.concat(parseText(ta.value)); ta.value = ''; paint(); } }, 'Ler linhas'),
        h('label', { class: 'inl' }, 'Data', dateIn)));
    var dl = h('datalist', { id: 'dl_bulk' }, labels.map(function (x) { return h('option', { value: x }); }));
    wrap.append(dl);
    wrap.append(h('h4', {}, 'Pré-salvamento (' + rows.length + ')'));
    if (!rows.length) wrap.append(h('p', { class: 'empty' }, 'Nenhuma linha ainda.'));
    var nIn = h('input', { type: 'number', min: 1, value: 1, class: 'nsm' });
    rows.forEach(function (r, i) {
      var vi = h('input', { class: 'bv', inputmode: 'decimal', value: r.v, oninput: function () { r.v = vi.value; } });
      var ti = h('select', { onchange: function () { r.t = ti.value; } }, [['despesa', 'Despesa'], ['receita', 'Receita']].map(function (o) { return h('option', { value: o[0] }, o[1]); })); ti.value = r.t;
      var ci = h('input', { class: 'bc', list: 'dl_bulk', value: r.c, placeholder: 'Categoria', oninput: function () { r.c = ci.value; } });
      wrap.append(h('div', { class: 'bulkrow' + (P.num(r.v) <= 0 ? ' bad' : '') }, h('input', { type: 'checkbox', checked: r.sel ? 'checked' : null, 'aria-label': 'Selecionar linha ' + (i + 1), onchange: function (e) { r.sel = e.target.checked; } }), vi, ti, ci,
        h('button', { class: 'ib', type: 'button', 'aria-label': 'Remover linha', onclick: function () { rows.splice(i, 1); paint(); } }, P.ico('x', 16))));
    });
    if (rows.length) {
      var selRows = function () { return rows.filter(function (r) { return r.sel; }); };
      wrap.append(h('div', { class: 'actions row wrap' },
        h('button', { class: 'btn out sm', type: 'button', onclick: function () { var all = rows.every(function (r) { return r.sel; }); rows.forEach(function (r) { r.sel = !all; }); paint(); } }, 'Marcar todas'),
        h('button', { class: 'btn out sm', type: 'button', onclick: function () { var s = selRows(); if (s.length < 2) { P.toast('Marque a linha de origem e as de destino.'); return; } s.slice(1).forEach(function (r) { r.v = s[0].v; }); paint(); } }, 'Replicar valor nas marcadas'),
        h('span', { class: 'inl' }, h('button', { class: 'btn out sm', type: 'button', onclick: function () { var s = selRows(); if (!s.length) { P.toast('Marque a linha de origem.'); return; } var i0 = rows.indexOf(s[0]), n = Math.max(1, parseInt(nIn.value, 10) || 1); for (var k = 1; k <= n && i0 + k < rows.length; k++) rows[i0 + k].v = s[0].v; paint(); } }, 'Replicar valor nas próximas'), nIn),
        h('button', { class: 'btn bad sm', type: 'button', onclick: function () { var s = selRows(); if (!s.length) { P.toast('Nada marcado.'); return; } if (confirm('Excluir ' + s.length + ' linha(s) do pré-salvamento?')) { rows = rows.filter(function (r) { return !r.sel; }); paint(); } } }, 'Excluir marcadas')));
      wrap.append(h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: async function () {
        var bad = rows.filter(function (r) { return P.num(r.v) <= 0; });
        if (bad.length) { P.toast('Há ' + bad.length + ' linha(s) sem valor válido.'); return; }
        var rec = rows.filter(function (r) { return r.t === 'receita'; }).reduce(function (a, r) { return a + P.num(r.v); }, 0), des = rows.filter(function (r) { return r.t === 'despesa'; }).reduce(function (a, r) { return a + P.num(r.v); }, 0);
        if (!confirm('Salvar ' + rows.length + ' lançamento(s) em ' + date.split('-').reverse().join('/') + '?\nReceitas: ' + P.brl(rec) + '\nDespesas: ' + P.brl(des))) return;
        try {
          var out = [];
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i], cat = resolve(r.c);
            if (!cat && r.c.trim()) cat = await P.add('cats', { name: r.c.trim().slice(0, 40), kind: r.t });
            out.push({ date: date, amount: P.num(r.v), type: r.t, category_id: cat ? cat.id : null, note: '', origin: 'lote' });
          }
          await P.addMany('tx', out); P.toast(out.length + ' lançamentos salvos.'); P.closeTop(); P.renderApp();
        } catch (x) { /* erro já mostrado */ }
      } }, 'Salvar lote')));
    }
    return wrap;
  });
};

/* ---------- tela Financeiro ---------- */
P.views.fin = function () {
  var st = P.st, m = st.month, root = h('div', { class: 'view' });
  if (st.fview && st.fview !== 'mes' && st.fview !== 'custom' && !S.cycles.some(function (x) { return x.id === st.fview; })) st.fview = 'mes';
  var f = P.fin(m), rg = f.rng;
  root.append(P.dnav(P.monthLabel(m).split(' de ')[0], P.monthLabel(m).split(' de ')[1], function () { st.month = P.addMonths(m, -1); P.renderApp(); }, function () { st.month = P.addMonths(m, 1); P.renderApp(); }, function () { st.month = P.monthOf(P.today()); P.renderApp(); }));
  root.append(P.viewChips(m, rg));
  root.append(h('div', { class: 'actrow' }, [['receita', 'plus', 'Receita', function () { P.txForm(null, 'receita'); }], ['despesa', 'wallet', 'Despesa', function () { P.txForm(null, 'despesa'); }], ['lote', 'list', 'Em massa', function () { P.bulk(); }]].map(function (a) { return h('button', { class: 'actbtn ' + a[0], type: 'button', onclick: a[3] }, P.ico(a[1], 20), h('span', {}, a[2])); })));
  root.append(P.acc('r-fin', 'Resultados: ' + rg.label + ' (Expandir)', sign(f.projRes) + ' projetado', function () { return P.finResults(m, f); }));
  var c = P.card('hero');
  c.append(h('small', { class: 'muted' }, 'Resumo · ' + rg.label + (st.fview && st.fview !== 'mes' ? ' (' + rg.from.split('-').reverse().slice(0, 2).join('/') + ' a ' + rg.to.split('-').reverse().slice(0, 2).join('/') + ')' : '')), h('div', { class: 'big' }, P.brl(f.saldo)), h('small', { class: 'muted' }, 'saldo real agora (só o confirmado)'),
    (f.pRec || f.pDesp) ? h('div', { class: 'estbox' }, h('small', { class: 'muted' }, 'Saldo estimado'), h('div', { class: 'estv ' + (f.projSaldo >= 0 ? 'pos' : 'neg') }, P.brl(f.projSaldo)), h('span', { class: 'tag warn' }, 'A confirmar: ' + (f.pRec ? '+' + P.brl(f.pRec) : '') + (f.pRec && f.pDesp ? ' / ' : '') + (f.pDesp ? '−' + P.brl(f.pDesp) : ''))) : null);
  if (f.salary) c.append(P.card('inner', h('div', { class: 'ch' }, h('b', {}, 'Salário: ' + f.salary.name), h('span', { class: 'tag ' + (f.salary.paid ? 'ok' : 'warn') }, f.salary.paid ? 'Recebido' : 'A receber')), h('div', { class: 'grid3' }, P.stat('Salário', P.brl(f.salary.amount)), P.stat('Gasto no ciclo', P.brl(f.desp + f.pDesp)), P.stat('Sobra do salário', sign(f.salary.left), f.salary.left >= 0 ? 'pos' : 'neg')), P.bar(f.salary.amount ? (f.desp + f.pDesp) / f.salary.amount * 100 : 0, f.salary.left < 0 ? 'red' : '')));
  var pct = f.rec ? Math.min(100, f.desp / f.rec * 100) : (f.desp ? 100 : 0);
  c.append(h('div', { class: 'grid3' }, P.stat('Receitas', P.brl(f.rec), 'pos'), P.stat('Despesas', P.brl(f.desp), 'neg'), P.stat('Resultado', sign(f.rec - f.desp), f.rec - f.desp >= 0 ? 'pos' : 'neg')),
    P.bar(pct, pct > 90 ? 'red' : ''), h('small', { class: 'muted' }, f.rec ? Math.round(pct) + '% da receita do mês já gasta' : 'Sem receitas lançadas neste mês'));
  root.append(c);
  var ok = f.projRes >= 0;
  root.append(P.card('', h('div', { class: 'ch' }, h('div', {}, h('b', {}, 'Projeção: ' + rg.label), h('small', { class: 'muted' }, 'Com o que ainda está pendente em contas e salários neste período'))),
    h('div', { class: 'big ' + (ok ? 'pos' : 'neg') }, sign(f.projRes), h('span', { class: 'tag ' + (ok ? 'ok' : 'bad') }, ok ? 'No azul' : 'No vermelho')),
    h('div', { class: 'grid3' }, P.stat('Gasto projetado', P.brl(f.projDesp)), P.stat('Receita projetada', P.brl(f.projRec)), P.stat('Saldo no fim', P.brl(f.projSaldo)))));
  root.append(P.card('', h('div', { class: 'ch' }, h('span', { class: 'lic' }, P.ico('pig', 18)), h('div', { class: 'grow' }, h('b', {}, 'Cofrinho (isolado do saldo)'), h('small', { class: 'muted' }, P.brl(f.cofrinho) + ' guardados'))),
    h('div', { class: 'actions row' }, h('button', { class: 'btn tonal', type: 'button', onclick: function () { P.pigForm('guardar'); } }, 'Guardar'), h('button', { class: 'btn out', type: 'button', onclick: function () { P.pigForm('resgatar'); } }, 'Resgatar'))));
  root.append(P.card('', h('div', { class: 'ch' }, h('div', { class: 'grow' }, h('b', {}, 'Saldo diferente do real?'), h('small', { class: 'muted' }, 'Gera um lançamento de verificação')), h('button', { class: 'btn out sm', type: 'button', onclick: function () { P.adjustForm(); } }, 'Ajustar saldo'))));
  root.append(P.billsCard(m));
  root.append(P.txCard(rg));
  return root;
};

P.viewChips = function (m, rg) {
  var st = P.st, cur = st.fview || 'mes';
  var chip = function (id, label) { return h('button', { class: 'chip' + (cur === id ? ' on' : ''), type: 'button', onclick: function () { st.fview = id; P.renderApp(); } }, label); };
  var w = h('div', { class: 'viewchips' }, chip('mes', 'Mês inteiro'));
  S.cycles.slice().sort(function (a, b) { return a.start_day - b.start_day; }).forEach(function (c) { w.append(chip(c.id, c.name)); });
  w.append(h('button', { class: 'chip' + (cur === 'custom' ? ' on' : ''), type: 'button', onclick: function () { P.customRange(); } }, 'Período…'),
    h('button', { class: 'chip', type: 'button', onclick: function () { P.cyclesModal(); } }, '＋ Ciclos'));
  return w;
};
P.customRange = function () {
  var cu = P.st.fcustom || { from: P.st.month + '-01', to: P.today() };
  P.sheet('Período do relatório', [{ k: 'from', label: 'De', type: 'date', value: cu.from, req: 1 }, { k: 'to', label: 'Até', type: 'date', value: cu.to, req: 1 }],
    async function (v) { if (v.to < v.from) { P.toast('A data final vem depois da inicial.'); throw new Error('x'); } P.st.fcustom = { from: v.from, to: v.to }; P.st.fview = 'custom'; });
};
P.cycleForm = function (c, after) {
  var bills = [['', 'Sem salário vinculado']].concat(S.bills.filter(function (b) { return b.kind === 'salario'; }).map(function (b) { return [b.id, b.name + ' · ' + P.brl(Number(b.amount))]; }));
  P.sheet(c ? 'Editar ciclo' : 'Novo ciclo', [
    { k: 'name', label: 'Nome', value: c ? c.name : '', req: 1, max: 40, ph: '1ª quinzena' },
    { k: 'start', label: 'Começa no dia', type: 'number', value: c ? String(c.start_day) : '5', req: 1 },
    { k: 'end', label: 'Termina no dia', type: 'number', value: c ? String(c.end_day) : '19', req: 1, hint: 'Se terminar num dia menor que o início, o ciclo passa para o mês seguinte (ex.: de 20 a 4).' },
    { k: 'bill', label: 'Salário deste ciclo', type: 'select', options: bills, value: c && c.bill_id ? c.bill_id : '' }],
    async function (v) {
      var row = { name: v.name, start_day: Math.max(1, Math.min(31, parseInt(v.start, 10) || 1)), end_day: Math.max(1, Math.min(31, parseInt(v.end, 10) || 1)), bill_id: v.bill || null };
      if (c) await P.upd('cycles', c, row); else await P.add('cycles', row);
      if (after) after();
    }, { extra: c ? P.delBtn('Excluir o ciclo "' + c.name + '"?', function () { return P.del('cycles', c); }) : null });
};
P.cyclesModal = function () {
  P.panel('Ciclos de salário', function (paint) {
    var list = S.cycles.slice().sort(function (a, b) { return a.start_day - b.start_day; });
    var w = h('div', {}, h('p', { class: 'muted' }, 'Um ciclo é o período em que cada salário precisa durar. Cadastre os seus e escolha qual ver no Financeiro. Nada é fixo.'));
    w.append(list.length ? h('div', { class: 'pkglist' }, list.map(function (c) { var b = c.bill_id && S.bills.find(function (x) { return x.id === c.bill_id; }); return P.row('clock', c.name, 'dia ' + c.start_day + ' ao dia ' + c.end_day + (b ? ' · ' + b.name : ''), function () { P.cycleForm(c, paint); }); })) : h('p', { class: 'empty' }, 'Nenhum ciclo ainda.'));
    var sal = S.bills.filter(function (b) { return b.kind === 'salario' && b.active; }).sort(function (a, b) { return a.day - b.day; });
    w.append(h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: function () { P.cycleForm(null, paint); } }, P.ico('plus', 18), 'Novo ciclo'),
      sal.length && !list.length ? h('button', { class: 'btn tonal', type: 'button', onclick: async function () {
        for (var i = 0; i < sal.length; i++) { var nx = sal[(i + 1) % sal.length], end = nx.day - 1 || P.daysIn(P.st.month); if (sal.length === 1) end = sal[0].day > 1 ? sal[0].day - 1 : 31; await P.add('cycles', { name: sal[i].name, start_day: sal[i].day, end_day: Math.max(1, end), bill_id: sal[i].id }); }
        paint(); P.renderApp(true);
      } }, 'Gerar a partir dos meus salários') : null));
    return w;
  });
};
P.txCard = function (rg) {
  var flt = P.st.txflt || 'todos', c = P.card('');
  var all = P.txv().filter(function (t) { return t.date >= rg.from && t.date <= rg.to; }).sort(function (a, b) { return (b.date + b.created_at).localeCompare(a.date + a.created_at); });
  var list = all.filter(function (t) { return flt === 'todos' || (flt === 'receita' && t.type === 'receita') || (flt === 'despesa' && t.type === 'despesa'); });
  var total = list.reduce(function (a, t) { var v = Number(t.amount); return a + (t.type === 'receita' ? v : t.type === 'despesa' ? -v : 0); }, 0);
  c.append(h('div', { class: 'ch' }, h('div', {}, h('b', {}, 'Lançamentos'), h('small', { class: 'muted' }, rg.label + ' · ' + list.length + ' itens' + (flt !== 'todos' ? ' · ' + P.brl(Math.abs(total)) : '')))),
    h('div', { class: 'viewchips' }, [['todos', 'Todos'], ['receita', 'Receitas'], ['despesa', 'Despesas']].map(function (o) { return h('button', { class: 'chip' + (flt === o[0] ? ' on' : ''), type: 'button', onclick: function () { P.st.txflt = o[0]; P.st.pg['tx-list'] = 0; P.renderApp(true); } }, o[1]); })));
  if (!list.length) c.append(h('p', { class: 'empty' }, flt === 'receita' ? 'Nenhuma receita neste período.' : 'Nenhum lançamento neste período.'));
  else c.append(P.pager('tx-list', list, P.txRow, { size: 8 }));
  return c;
};
P.txRow = function (t) {
  var neg = t.type === 'despesa' || t.type === 'guardar' || (t.type === 'ajuste' && Number(t.amount) < 0);
  var title = t.type === 'ajuste' ? 'Ajuste de saldo' : t.type === 'guardar' ? 'Cofrinho: guardar' : t.type === 'resgatar' ? 'Cofrinho: resgatar' : (t.note || P.catName(t.category_id));
  return h('button', { class: 'lrow', type: 'button', onclick: function () { if (P.itemsOf(t.id).length) P.txItems(t); else if (t.type === 'receita' || t.type === 'despesa') P.txForm(t); else P.toast(t.note); } },
    h('span', { class: 'ltx' }, h('b', {}, title), h('small', { class: 'muted' }, t.date.split('-').reverse().slice(0, 2).join('/') + ' · ' + P.catName(t.category_id) + (t.status === 'revisar' ? ' · revisar' : '') + (P.itemsOf(t.id).length ? ' · ' + P.itemsOf(t.id).length + ' itens' : ''))),
    h('span', { class: 'amt ' + (neg ? 'neg' : 'pos') }, (neg ? '−' : '+') + P.brl(Math.abs(Number(t.amount)))));
};
P.txItems = function (t) {
  P.panel(t.note || P.catName(t.category_id), function () {
    var w = h('div', {}), its = P.itemsOf(t.id).sort(function (a, b) { return Number(b.amount) - Number(a.amount); });
    w.append(h('p', { class: 'muted' }, 'Total ' + P.brl(Number(t.amount)) + ' · ' + its.length + ' itens (já contados no total acima)'));
    its.forEach(function (i) { w.append(h('div', { class: 'lrow' }, h('span', { class: 'ltx' }, h('b', {}, i.note || 'Item'), h('small', { class: 'muted' }, P.catName(i.category_id))), h('span', { class: 'amt ' + (Number(i.amount) < 0 ? 'pos' : 'neg') }, (Number(i.amount) < 0 ? '+' : '') + P.brl(Math.abs(Number(i.amount)))))); });
    w.append(h('div', { class: 'actions' }, h('button', { class: 'btn out', type: 'button', onclick: function () { P.txForm(t); } }, 'Editar lançamento')));
    return w;
  });
};
P.finResults = function (m, f) {
  var w = h('div', {});
  if (S.cycles.length) {
    w.append(h('h4', {}, 'Resultado por salário / ciclo'));
    P.cycleRows(m).forEach(function (r) { w.append(h('div', { class: 'cyrow' }, h('div', { class: 'ch' }, h('b', {}, r.label), h('small', { class: 'muted' }, r.r.from.split('-').reverse().slice(0, 2).join('/') + ' a ' + r.r.to.split('-').reverse().slice(0, 2).join('/'))), h('div', { class: 'grid3' }, P.stat('Receitas', P.brl(r.f.rec + r.f.pRec)), P.stat('Despesas', P.brl(r.f.desp + r.f.pDesp)), P.stat('Sobra', sign(r.f.projRes), r.f.projRes >= 0 ? 'pos' : 'neg')))); });
    w.append(h('small', { class: 'muted' }, 'Inclui o que ainda está pendente em cada período.'));
  }
  var tx = P.txv().filter(function (t) { return t.date >= f.rng.from && t.date <= f.rng.to; });
  var ds = P.expand(tx.filter(function (t) { return t.type === 'despesa'; })), rs = tx.filter(function (t) { return t.type === 'receita'; });
  var today = P.today(), tot = Math.round((P.parse(f.rng.to) - P.parse(f.rng.from)) / 864e5) + 1, elapsed = today < f.rng.from ? 1 : today > f.rng.to ? tot : Math.round((P.parse(today) - P.parse(f.rng.from)) / 864e5) + 1;
  var maxD = ds.reduce(function (a, t) { return Math.max(a, Number(t.amount)); }, 0);
  w.append(h('div', { class: 'grid2' }, P.stat('Fechamento (receitas − despesas)', sign(f.rec - f.desp)), P.stat('Gasto médio por dia', P.brl(f.desp / Math.max(1, elapsed))), P.stat('Maior gasto', P.brl(maxD)),
    P.stat('Comprometido da receita', f.rec ? Math.round(f.desp / f.rec * 100) + '%' : '—'), P.stat('Lançamentos', String(tx.length)), P.stat('Ajustes de saldo', f.aj ? sign(f.aj) : 'Nenhum'),
    P.stat('Contas a pagar', P.brl(f.pDesp)), P.stat('Salários a receber', P.brl(f.pRec))));
  /* últimos 6 meses */
  var items = [];
  for (var i = 5; i >= 0; i--) {
    var mm = P.addMonths(m, -i), a = 0, b = 0;
    P.txv().forEach(function (t) { if (P.monthOf(t.date) === mm) { if (t.type === 'receita') a += Number(t.amount); else if (t.type === 'despesa') b += Number(t.amount); } });
    items.push({ label: P.MESES[Number(mm.slice(5)) - 1].slice(0, 3), bars: [{ v: a, color: BLUE }, { v: b, color: AMBER }] });
  }
  w.append(h('h4', {}, 'Receitas × despesas (6 meses)'), P.columns(items, { fmt: function (v) { return v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 'k' : P.n0(v); } }), P.legend([[BLUE, 'Receitas'], [AMBER, 'Despesas']]));
  /* ranking por categoria */
  var lvl = P.catLevel(), byK = {};
  ds.forEach(function (t) { var k = t.category_id ? P.catPath(t.category_id, lvl) : 'Sem categoria', top = t.category_id ? P.catTop(t.category_id) : null; byK[k] = byK[k] || { name: k, grupo: top ? top.name : '', total: 0, n: 0 }; byK[k].total += Number(t.amount); byK[k].n++; });
  var rank = Object.keys(byK).map(function (k) { return byK[k]; }).sort(function (a, b) { return b.total - a.total; });
  w.append(h('h4', {}, 'Maiores gastos por categoria'), P.catToggle());
  if (!rank.length) w.append(h('p', { class: 'empty' }, 'Sem despesas neste mês.'));
  w.append(P.pager('rank-' + lvl, rank, function (r) {
    return h('div', { class: 'rank' }, h('div', { class: 'ch' }, h('b', {}, r.name), h('span', {}, P.brl(r.total) + ' · ' + Math.round(r.total / f.desp * 100) + '%')), P.bar(r.total / f.desp * 100), h('small', { class: 'muted' }, r.n + (r.n === 1 ? ' lançamento' : ' lançamentos')));
  }, { size: lvl > 1 ? 10 : 6 }));
  w.append(P.legend([[BLUE, 'Participação na despesa total do período']]));
  /* extrato */
  w.append(h('h4', {}, 'Extrato: ' + f.rng.label));
  var all = P.txv().filter(function (t) { return t.date >= f.rng.from && t.date <= f.rng.to; }).sort(function (a, b) { return (b.date + b.created_at).localeCompare(a.date + a.created_at); });
  if (!all.length) w.append(h('p', { class: 'empty' }, 'Nenhum lançamento.'));
  else w.append(P.pager('tx-ext', all, P.txRow, { size: 8 }));
  return w;
};
})();
