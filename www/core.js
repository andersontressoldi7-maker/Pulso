(function () {
'use strict';
var P = window.P = {};
var cfg = window.PULSO_CONFIG || {};

/* ---------- utilitários ---------- */
P.$ = function (s, r) { return (r || document).querySelector(s); };
P.h = function h(tag, props) {
  var e = document.createElement(tag), p = props || {};
  Object.keys(p).forEach(function (k) {
    var v = p[k];
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  });
  (function add(a) {
    for (var i = 0; i < a.length; i++) {
      var c = a[i];
      if (Array.isArray(c)) add(c);
      else if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
  })(Array.prototype.slice.call(arguments, 2));
  return e;
};
var h = P.h;
P.num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/\./g, function (m, o, s) { return s.indexOf(',') >= 0 ? '' : m; }).replace(',', '.')); return isFinite(n) ? n : 0; };
P.brl = function (n) { return (n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
P.n0 = function (n) { return Math.round(n || 0).toLocaleString('pt-BR'); };
P.pad = function (n) { return String(n).padStart(2, '0'); };
P.iso = function (d) { return d.getFullYear() + '-' + P.pad(d.getMonth() + 1) + '-' + P.pad(d.getDate()); };
P.parse = function (s) { var a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
P.today = function () { return P.iso(new Date()); };
P.addDays = function (s, n) { var d = P.parse(s); d.setDate(d.getDate() + n); return P.iso(d); };
P.monthOf = function (s) { return s.slice(0, 7); };
P.addMonths = function (m, n) { var a = m.split('-').map(Number), d = new Date(a[0], a[1] - 1 + n, 1); return d.getFullYear() + '-' + P.pad(d.getMonth() + 1); };
P.daysIn = function (m) { var a = m.split('-').map(Number); return new Date(a[0], a[1], 0).getDate(); };
P.DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
P.DSH = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
P.MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
P.cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
P.dayLabel = function (s) { var d = P.parse(s); return P.cap(P.DIAS[d.getDay()]) + ', ' + d.getDate() + ' de ' + P.MESES[d.getMonth()] + ' de ' + d.getFullYear(); };
P.monthLabel = function (m) { var a = m.split('-').map(Number); return P.cap(P.MESES[a[1] - 1]) + ' de ' + a[0]; };
P.hhmm = function (d) { d = d || new Date(); return P.pad(d.getHours()) + ':' + P.pad(d.getMinutes()); };
P.norm = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); };
P.toast = function (m) { var t = P.$('#toast'); t.textContent = m; t.hidden = false; clearTimeout(P.toast.t); P.toast.t = setTimeout(function () { t.hidden = true; }, 3500); };

/* ---------- ícones ---------- */
var I = {
  home: ['M3 11l9-8 9 8', 'M5 10v10h14V10'], wallet: ['M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z', 'M3 7l2-3h12', 'M16 13.5h2'],
  gym: ['M6 6v12', 'M18 6v12', 'M3 9v6', 'M21 9v6', 'M6 12h12'], food: ['M7 3v8', 'M4 3v5a3 3 0 0 0 6 0V3', 'M7 11v10', 'M17 3c-2 2-3 5-3 8h3v10'],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'], bell: ['M6 16V11a6 6 0 0 1 12 0v5l2 2H4z', 'M10 21h4'],
  plus: ['M12 5v14', 'M5 12h14'], check: ['M5 12l5 5L20 7'], trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
  edit: ['M4 20h4L19 9l-4-4L4 16z'], l: ['M15 5l-7 7 7 7'], r: ['M9 5l7 7-7 7'], d: ['M6 9l6 6 6-6'], x: ['M6 6l12 12', 'M18 6L6 18'],
  drop: ['M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z'], pig: ['M5 12a7 6 0 0 1 14 0v3l-2 1v3h-3v-2h-4v2H7v-3l-2-1z', 'M16 10h.01'],
  tasks: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4 6l1 1 2-2', 'M4 12l1 1 2-2', 'M4 18l1 1 2-2'], user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'],
  flame: ['M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z'], book: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z', 'M4 19V5'],
  brief: ['M4 8h16v11H4z', 'M9 8V5h6v3'], moon: ['M20 14a8 8 0 1 1-10-10 6.5 6.5 0 0 0 10 10z'], sun: ['M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2', 'M5 5l1.5 1.5', 'M17.5 17.5L19 19', 'M5 19l1.5-1.5', 'M17.5 6.5L19 5'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'], target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  list: ['M8 6h12', 'M8 12h12', 'M8 18h12', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01'], bolt: ['M13 3L5 14h6l-1 7 8-11h-6z'], chart: ['M4 20V10', 'M10 20V4', 'M16 20v-8', 'M22 20H2'],
  tag: ['M3 12V4h8l10 10-8 8z', 'M7.5 8h.01'], bed: ['M3 18V7', 'M3 14h18v4', 'M21 14v-3a3 3 0 0 0-3-3h-7v6'], cart: ['M3 4h2l2 11h11l2-8H7', 'M9 20h.01', 'M17 20h.01'],
  coin: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5', 'M12 6.5V8', 'M12 16v1.5'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'], plug: ['M9 3v5', 'M15 3v5', 'M6 8h12v3a6 6 0 0 1-12 0z', 'M12 17v4'], out: ['M9 4H5v16h4', 'M16 8l4 4-4 4', 'M20 12H9'],
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'], star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'],
  sunset: ['M7 16a5 5 0 0 1 10 0', 'M2 16h20', 'M12 4v3', 'M4.5 9l1.8 1.8', 'M19.5 9l-1.8 1.8', 'M6 20h12'], coffee: ['M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', 'M16 9h2a2 2 0 0 1 0 4h-2', 'M8 3v2', 'M12 3v2'],
  apple: ['M12 7c-3-2-7 0-7 5 0 4 3 8 5 8 1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-5-4-7-7-5z', 'M12 7c0-2 1-3 3-4'],
  shop: ['M4 9l1-5h14l1 5', 'M5 9v11h14V9', 'M9 20v-6h6v6'], car: ['M5 16V11l2-5h10l2 5v5', 'M3 16h18', 'M7.5 19h.01', 'M16.5 19h.01'], heart: ['M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z']
};
P.ICONS = Object.keys(I);
P.ico = function (n, size) {
  var s = size || 20, ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', s); svg.setAttribute('height', s); svg.setAttribute('class', 'ico'); svg.setAttribute('aria-hidden', 'true');
  (I[n] || I.check).forEach(function (d) { var p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.append(p); });
  return svg;
};

/* ---------- estado e banco ---------- */
var TBL = { cats: 'pulso_categories', bills: 'pulso_bills', bst: 'pulso_bill_status', tx: 'pulso_tx', routine: 'pulso_routine', rlog: 'pulso_routine_log', gym: 'pulso_gym', shifts: 'pulso_shifts', meals: 'pulso_meals', water: 'pulso_water', goals: 'pulso_goals', tasks: 'pulso_tasks', cycles: 'pulso_cycles', items: 'pulso_tx_items' };
P.TBL = TBL;
P.sb = null; P.user = null;
P.S = { prefs: null, cats: [], bills: [], bst: [], tx: [], routine: [], rlog: [], gym: [], shifts: [], meals: [], water: [], goals: [], tasks: [], cycles: [], items: [] };
P.st = { tab: 'inicio', day: P.today(), month: P.monthOf(P.today()), open: {} };
var S = P.S;

P.errText = function (m) {
  if (/duplicate key|unique/i.test(m || '')) return 'Esse registro já existe. Atualizando…';
  m = String(m || '');
  if (/failed to fetch|network/i.test(m)) return 'Sem conexão. Verifique a internet.';
  if (/row-level security|violates/i.test(m)) return 'Não foi possível salvar. Confira os dados.';
  return 'Erro: ' + m;
};
P.run = async function (p) { var r = await p; if (r.error) { P.toast(P.errText(r.error.message)); throw r.error; } return r.data; };
P.add = async function (k, row) { var d = await P.run(P.sb.from(TBL[k]).insert(row).select().single()); S[k].push(d); P.cacheSave(); return d; };
P.addMany = async function (k, rows) { if (!rows.length) return []; var d = await P.run(P.sb.from(TBL[k]).insert(rows).select()); S[k] = S[k].concat(d); P.cacheSave(); return d; };
P.upd = async function (k, obj, patch) { await P.run(P.sb.from(TBL[k]).update(patch).eq('id', obj.id)); Object.assign(obj, patch); P.cacheSave(); };
P.del = async function (k, obj) {
  await P.run(P.sb.from(TBL[k]).delete().eq('id', obj.id));
  S[k] = S[k].filter(function (x) { return x.id !== obj.id; });
  P.cacheSave();
  if (k === 'cats') await P.load();
  if (k === 'bills') { S.bst = S.bst.filter(function (x) { return x.bill_id !== obj.id; }); S.tx.forEach(function (t) { if (t.bill_id === obj.id) t.bill_id = null; }); }
  if (k === 'routine') S.rlog = S.rlog.filter(function (x) { return x.routine_id !== obj.id; });
};
P.load = async function () {
  var keys = Object.keys(TBL);
  var res = await Promise.all(keys.map(function (k) { return P.sb.from(TBL[k]).select('*'); }));
  res.forEach(function (r, i) { if (r.error) throw r.error; S[keys[i]] = r.data; });
  var p = await P.sb.from('pulso_prefs').select('*').eq('user_id', P.user.id).maybeSingle();
  if (p.error) throw p.error;
  S.prefs = p.data;
};
P.cat = function (id) { return S.cats.find(function (c) { return c.id === id; }); };
P.catName = function (id) { var c = P.cat(id); if (!c) return 'Sem categoria'; var n = c.name, g = 0; while (c.parent_id && P.cat(c.parent_id) && g++ < 6) { c = P.cat(c.parent_id); n = c.name + ' → ' + n; } return n; };
P.catTop = function (id) { var c = P.cat(id); while (c && c.parent_id && P.cat(c.parent_id)) c = P.cat(c.parent_id); return c; };
P.catKids = function (pid) { return S.cats.filter(function (c) { return (c.parent_id || null) === pid; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); };
/* nível de detalhe dos gráficos: 1 = grupos, 2 = subgrupos, 9 = detalhado */
/* detalhe de lançamentos (ex.: compras de uma fatura): substitui o lançamento pelos itens, sem mudar os totais */
P.itemsOf = function (id) { return S.items.filter(function (i) { return i.tx_id === id; }); };
P.expand = function (list) {
  var out = [];
  list.forEach(function (t) {
    var its = P.itemsOf(t.id);
    if (!its.length) { out.push(t); return; }
    var sum = 0; its.forEach(function (i) { sum += Number(i.amount); out.push({ id: i.id, date: t.date, amount: i.amount, type: t.type, category_id: i.category_id, note: i.note, status: t.status, created_at: t.created_at, _item: true }); });
    var rest = Math.round((Number(t.amount) - sum) * 100) / 100;
    if (Math.abs(rest) >= 0.01) out.push({ id: t.id + '-r', date: t.date, amount: rest, type: t.type, category_id: t.category_id, note: t.note, status: t.status, created_at: t.created_at, _item: true });
  });
  return out;
};
/* qual saldo conta: real (só confirmado) ou estimado (inclui o que está a confirmar) */
P.balMode = function () { var v = P.st.balmode; if (!v) { try { v = localStorage.getItem('pulso_balmode') || ''; } catch (e) { v = ''; } } return v === 'real' ? 'real' : 'estimado'; };
P.fv = function (f) {
  var est = P.balMode() === 'estimado', rec = est ? f.rec + f.pRec : f.rec, desp = est ? f.desp + f.pDesp : f.desp;
  return { est: est, tag: est ? 'estimado' : 'real', rec: rec, desp: desp, res: rec - desp, saldo: est ? f.projSaldo : f.saldo };
};
P.balToggle = function (f) {
  var cur = P.balMode(), pend = f && (f.pRec || f.pDesp);
  var chip = function (id, label) { return h('button', { class: 'chip' + (cur === id ? ' on' : ''), type: 'button', onclick: function () { P.st.balmode = id; try { localStorage.setItem('pulso_balmode', id); } catch (e) { /* ok */ } P.renderApp(true); } }, label); };
  return h('div', { class: 'balsw' }, h('div', { class: 'chips' }, h('small', { class: 'muted' }, 'Mostrar valores:'), chip('real', 'Real'), chip('estimado', 'Estimado')),
    h('small', { class: 'muted' }, cur === 'real' ? 'Real: só o que já foi pago ou recebido.' : 'Estimado: real + contas e salários ainda a confirmar' + (pend ? ' (' + (f.pRec ? '+' + P.brl(f.pRec) : '') + (f.pRec && f.pDesp ? ' / ' : '') + (f.pDesp ? '−' + P.brl(f.pDesp) : '') + ').' : '.')));
};
P.catLevel = function () { var v = P.st.catlvl; if (!v) { try { v = Number(localStorage.getItem('pulso_catlvl')) || 0; } catch (e) { v = 0; } } return v || 1; };
P.catPath = function (id, lvl) { var c = P.cat(id); if (!c) return 'Sem categoria'; var arr = [], g = 0; while (c && g++ < 8) { arr.unshift(c.name); c = c.parent_id && P.cat(c.parent_id); } return arr.slice(0, lvl).join(' → '); };
P.catToggle = function () {
  var cur = P.catLevel();
  return h('div', { class: 'chips small', style: 'margin:6px 0' }, h('small', { class: 'muted' }, 'Ver por:'), [[1, 'Grupos'], [2, 'Subgrupos'], [9, 'Detalhado']].map(function (o) {
    return h('button', { class: 'chip' + (cur === o[0] ? ' on' : ''), type: 'button', onclick: function () { P.st.catlvl = o[0]; try { localStorage.setItem('pulso_catlvl', String(o[0])); } catch (e) { /* ok */ } P.renderApp(true); } }, o[1]);
  }));
};
/* Ranking completo de gastos: grupos > subgrupos > detalhes, do que mais gasta ao que menos gasta.
   Toque num grupo para abrir os subgrupos (também ordenados). */
P.catRanking = function (list, total) {
  P.st.rkopen = P.st.rkopen || {};
  var root = { kids: {}, key: '' };
  list.forEach(function (t) {
    var path = [], c = t.category_id ? P.cat(t.category_id) : null, g = 0, a = Number(t.amount);
    while (c && g++ < 8) { path.unshift(c.name); c = c.parent_id && P.cat(c.parent_id); }
    if (!path.length) path = ['Sem categoria'];
    var node = root;
    path.forEach(function (nm) { node = node.kids[nm] = node.kids[nm] || { name: nm, kids: {}, total: 0, n: 0, own: 0, key: node.key + '/' + nm }; node.total += a; node.n++; });
    node.own += a;
  });
  var sorted = function (n) { return Object.keys(n.kids).map(function (k) { return n.kids[k]; }).sort(function (a, b) { return b.total - a.total; }); };
  var pct = function (v) { return total > 0 ? v / total * 100 : 0; };
  var fmtPct = function (v) { var p = pct(v); return (p > 0 && p < 1 ? '<1' : Math.round(p)) + '%'; };
  var out = [], allKeys = [];
  function walk(node, depth) {
    sorted(node).forEach(function (n) {
      var nk = Object.keys(n.kids).length, open = !!P.st.rkopen[n.key];
      if (nk) allKeys.push(n.key);
      out.push(h('button', { class: 'rank rk', type: 'button', style: 'padding-left:' + (depth * 14) + 'px;width:100%;text-align:left;background:none;border:0;color:inherit', onclick: nk ? function () { P.st.rkopen[n.key] = !open; P.renderApp(true); } : null },
        h('div', { class: 'ch' }, h('b', {}, (nk ? (open ? '▾ ' : '▸ ') : '') + n.name), h('span', {}, P.brl(n.total) + ' · ' + fmtPct(n.total))),
        P.bar(pct(n.total)),
        h('small', { class: 'muted' }, n.n + (n.n === 1 ? ' lançamento' : ' lançamentos') + (nk ? ' · ' + nk + (nk === 1 ? ' subgrupo' : ' subgrupos') : ''))));
      if (open && nk) {
        if (n.own > 0) out.push(h('div', { class: 'rank', style: 'padding-left:' + ((depth + 1) * 14) + 'px' }, h('div', { class: 'ch' }, h('b', {}, 'Direto em ' + n.name), h('span', {}, P.brl(n.own) + ' · ' + fmtPct(n.own))), P.bar(pct(n.own))));
        walk(n, depth + 1);
      }
    });
  }
  walk(root, 0);
  var w = h('div', {});
  if (!out.length) { w.append(h('p', { class: 'empty' }, 'Sem despesas neste período.')); return w; }
  var anyOpen = Object.keys(P.st.rkopen).some(function (k) { return P.st.rkopen[k]; });
  w.append(h('div', { class: 'chips small', style: 'margin:6px 0' }, h('button', { class: 'chip', type: 'button', onclick: function () { if (anyOpen) P.st.rkopen = {}; else allKeys.forEach(function (k) { P.st.rkopen[k] = true; }); P.renderApp(true); } }, anyOpen ? 'Recolher tudo' : 'Abrir todos os subgrupos')));
  out.forEach(function (e) { w.append(e); });
  return w;
};
P.catOpts = function (kind, withNone) {
  var out = withNone ? [['', 'Sem categoria']] : [];
  function walk(pid, depth) { P.catKids(pid).forEach(function (c) { if (depth === 0 && kind && c.kind !== kind) return; out.push([c.id, P.catName(c.id)]); if (depth < 5) walk(c.id, depth + 1); }); }
  walk(null, 0);
  return out;
};
var DEF_CATS = [
  ['Alimentação', 'despesa', ['iFood', 'Mercado', 'Restaurante']], ['Moradia', 'despesa', ['Aluguel', 'Condomínio', 'Luz', 'Água', 'Internet']],
  ['Transporte', 'despesa', ['Combustível', 'App de transporte']], ['Saúde', 'despesa', ['Farmácia', 'Academia']], ['Lazer', 'despesa', ['Streaming', 'Passeios']],
  ['Educação', 'despesa', []], ['Outros gastos', 'despesa', []], ['Salário', 'receita', []], ['Renda extra', 'receita', []]];
P.seed = async function () {
  var u = P.user, name = (u.user_metadata && u.user_metadata.name) || 'Anderson';
  S.prefs = await P.run(P.sb.from('pulso_prefs').insert({ name: name }).select().single());
  for (var i = 0; i < DEF_CATS.length; i++) {
    var c = DEF_CATS[i], par = await P.add('cats', { name: c[0], kind: c[1] });
    if (c[2].length) await P.addMany('cats', c[2].map(function (n) { return { name: n, kind: c[1], parent_id: par.id }; }));
  }
  await P.addMany('shifts', [{ name: 'Manhã', from_time: '05:00', icon: 'sun' }, { name: 'Tarde', from_time: '12:00', icon: 'sunset' }, { name: 'Noite', from_time: '18:00', icon: 'moon' }]);
};
P.shiftFor = function (hhmm) {
  var arr = S.shifts.slice().sort(function (a, b) { return a.from_time.localeCompare(b.from_time); });
  if (!arr.length) return '';
  var cur = arr[arr.length - 1].name;
  arr.forEach(function (s) { if (hhmm >= s.from_time) cur = s.name; });
  return cur;
};

/* ---------- janelas (sheets) e formulários ---------- */
var stack = [];
function popSheet() { var s = stack.pop(); if (s) s.remove(); }
P.closeAll = function () { while (stack.length) popSheet(); };
window.addEventListener('popstate', function () { if (P.tour) return; if (stack.length) { popSheet(); P.renderApp(); } });
P.openSheet = function (box) {
  var bg = h('div', { class: 'sheet-bg', onclick: function (e) { if (e.target === bg) P.back(); } }, box);
  document.body.append(bg); stack.push(bg);
  try { history.pushState({ pulso: 1 }, ''); } catch (e) { /* sem histórico */ }
  return bg;
};
P.back = function () { if (stack.length) { try { history.back(); } catch (e) { popSheet(); } } };
P.closeTop = function () { popSheet(); try { history.back(); } catch (e) { /* ok */ } };
P.sheetOpen = function () { return stack.length > 0; };

/* campos: {k,label,type,value,options,req,ph,hint,list,step} */
P.sheet = function (title, fields, onSave, o) {
  o = o || {};
  var els = {}, err = h('p', { class: 'err', hidden: true });
  var form = h('div', { class: 'form' });
  fields.forEach(function (f) {
    var el, wrap;
    if (f.type === 'select') {
      el = h('select', { id: 'f_' + f.k }, f.options.map(function (op) { return h('option', { value: op[0] }, op[1]); }));
      el.value = f.value == null ? f.options[0][0] : f.value;
    } else if (f.type === 'area') {
      el = h('textarea', { id: 'f_' + f.k, rows: f.rows || 4, placeholder: f.ph || '' }); el.value = f.value || '';
    } else if (f.type === 'combo') {
      var dlid = 'dl_' + f.k;
      el = h('input', { id: 'f_' + f.k, type: 'text', placeholder: f.ph || 'Digite ou escolha…', list: dlid, autocomplete: 'off', maxlength: f.max || null });
      el.value = f.value || '';
      form.append(h('datalist', { id: dlid }, (f.options || []).map(function (o) { return h('option', { value: o[1] }); })));
      el.opts = f.options || [];
      el.getOpt = function () { var n = P.norm(el.value); return el.opts.find(function (o) { return P.norm(o[1]) === n; }) || null; };
      if (f.on) el.addEventListener('change', function () { f.on(el.getOpt(), els); });
      f.hint = f.hint || 'Escolha da lista ou digite um novo: ele é cadastrado automaticamente.';
    } else if (f.type === 'days') {
      var sel = (f.value || []).slice();
      el = h('div', { class: 'daypick' }, P.DSH.map(function (d, i) {
        var b = h('button', { type: 'button', class: 'chip' + (sel.indexOf(i) >= 0 ? ' on' : ''), onclick: function () { var j = sel.indexOf(i); if (j >= 0) sel.splice(j, 1); else sel.push(i); b.classList.toggle('on'); } }, d);
        return b;
      }));
      el.getValue = function () { return sel.slice().sort(); };
    } else if (f.type === 'icon') {
      var cur = f.value || 'check';
      el = h('div', { class: 'iconpick' }, (f.icons || ['check', 'gym', 'brief', 'book', 'food', 'drop', 'moon', 'sun', 'flame', 'heart', 'car', 'bed', 'bolt', 'star']).map(function (n) {
        var b = h('button', { type: 'button', class: 'ic' + (n === cur ? ' on' : ''), onclick: function () { cur = n; Array.prototype.forEach.call(el.children, function (c) { c.classList.remove('on'); }); b.classList.add('on'); } }, P.ico(n, 20));
        return b;
      }));
      el.getValue = function () { return cur; };
    } else {
      var type = f.type === 'number' ? 'text' : (f.type || 'text');
      el = h('input', { id: 'f_' + f.k, type: type, placeholder: f.ph || '', inputmode: f.type === 'number' ? 'decimal' : null, maxlength: f.max || null, autocomplete: 'off' });
      el.value = f.value == null ? '' : f.value;
      if (f.list) { var dl = h('datalist', { id: 'dl_' + f.k }, f.list.map(function (x) { return h('option', { value: x }); })); el.setAttribute('list', 'dl_' + f.k); form.append(dl); }
    }
    els[f.k] = el;
    wrap = h('label', { class: 'fld' }, h('span', {}, f.label), el, f.hint ? h('small', { class: 'muted' }, f.hint) : null);
    form.append(wrap);
  });
  var saveBtn = h('button', { class: 'btn grad', type: 'button' }, o.saveLabel || 'Salvar');
  var box = h('div', { class: 'sheet' });
  var close = function () { P.back(); };
  saveBtn.addEventListener('click', async function () {
    var v = {};
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i], e = els[f.k];
      v[f.k] = e.getValue ? e.getValue() : e.value.trim ? e.value.trim() : e.value;
      if (e.getOpt) { var op = e.getOpt(); v[f.k + '_id'] = op ? op[0] : ''; }
      if (f.req && (v[f.k] === '' || v[f.k] == null)) { err.textContent = 'Preencha: ' + f.label; err.hidden = false; return; }
    }
    saveBtn.disabled = true;
    try { await onSave(v); P.closeTop(); P.renderApp(); } catch (x) { err.textContent = (x && x.message && x.message !== 'x') ? '' : ''; err.hidden = true; }
    saveBtn.disabled = false;
  });
  box.append(h('div', { class: 'sheet-h' }, h('button', { class: 'back', type: 'button', onclick: close }, P.ico('l', 18), 'Voltar'), h('h3', {}, title)), form, err,
    h('div', { class: 'actions' }, saveBtn, o.extra || null, h('button', { class: 'btn out', type: 'button', onclick: close }, 'Cancelar')));
  var bg = P.openSheet(box);
  var f0 = box.querySelector('input,textarea,select'); if (f0 && !o.noFocus) setTimeout(function () { try { f0.focus(); } catch (e) { /* ok */ } }, 50);
  return { box: box, bg: bg, els: els };
};
P.delBtn = function (label, fn) {
  return h('button', { class: 'btn bad', type: 'button', onclick: async function () {
    if (!confirm(label)) return;
    try { await fn(); P.closeTop(); P.renderApp(); } catch (x) { /* erro já mostrado */ }
  } }, 'Excluir');
};
/* painel genérico (lista + botões), sem formulário */
P.panel = function (title, build) {
  var box = h('div', { class: 'sheet' });
  var bg = P.openSheet(box);
  var paint = function () {
    box.replaceChildren(h('div', { class: 'sheet-h' }, h('button', { class: 'back', type: 'button', onclick: function () { P.back(); } }, P.ico('l', 18), 'Voltar'), h('h3', {}, title)), build(paint));
  };
  paint(); return { box: box, bg: bg, paint: paint };
};
P.confirmSave = function (m) { return confirm(m); };
P.card = function (cls) { return h('section', { class: 'card ' + (cls || '') }, Array.prototype.slice.call(arguments, 1)); };
P.row = function (iconName, title, sub, onclick, right) {
  return h('button', { class: 'lrow', type: 'button', onclick: onclick }, h('span', { class: 'lic' }, P.ico(iconName, 18)), h('span', { class: 'ltx' }, h('b', {}, title), sub ? h('small', { class: 'muted' }, sub) : null), right || P.ico('r', 16));
};
/* acordeão "Resultados" (minimizado por padrão) */
P.acc = function (id, title, sub, build) {
  var open = !!P.st.open[id];
  var body = h('div', { class: 'acc-b', hidden: !open });
  var head = h('button', { class: 'acc-h', type: 'button', onclick: function () { open = !open; P.st.open[id] = open; body.hidden = !open; head.classList.toggle('open', open); if (open && !body.childNodes.length) body.append(build()); } },
    P.ico('chart', 18), h('span', { class: 'ltx' }, h('b', {}, title), sub ? h('small', { class: 'muted' }, sub) : null), P.ico('d', 16));
  if (open) { body.append(build()); head.classList.add('open'); }
  return h('section', { class: 'card acc' }, head, body);
};
P.stat = function (label, value, cls) { return h('div', { class: 'stat' + (cls ? ' ' + cls : '') }, h('small', { class: 'muted' }, label), h('b', {}, value)); };
P.bar = function (pct, cls) { return h('div', { class: 'pbar' }, h('i', { class: cls || '', style: 'width:' + Math.max(0, Math.min(100, pct)) + '%' })); };
P.legend = function (items) { return h('div', { class: 'legend' }, items.map(function (i) { return h('span', {}, h('i', { style: 'background:' + i[0] }), i[1]); })); };
P.dnav = function (label, sub, prev, next, today) {
  return h('div', { class: 'dnav' }, h('button', { class: 'ib', type: 'button', 'aria-label': 'Anterior', onclick: prev }, P.ico('l', 18)),
    h('button', { class: 'dlabel', type: 'button', onclick: today || function () {} }, h('b', {}, label), sub ? h('small', { class: 'muted' }, sub) : null),
    h('button', { class: 'ib', type: 'button', 'aria-label': 'Próximo', onclick: next }, P.ico('r', 18)));
};
P.pulseLogo = function (size, uid, cls) { var d = document.createElement('span'); d.className = 'pl-wrap'; d.style.width = d.style.height = size + 'px'; d.innerHTML = '<svg class="pulselogo" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="gUID" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2563eb"/><stop offset="1" stop-color="#38bdf8"/></linearGradient><filter id="bUID" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><path d="M6 55 L30 55 L38 38 L48 80 L58 18 L68 62 L74 55 L94 55" class="pl-glow" stroke="url(#gUID)" filter="url(#bUID)"/><path d="M6 55 L30 55 L38 38 L48 80 L58 18 L68 62 L74 55 L94 55" class="pl-line" stroke="url(#gUID)"/><path d="M6 55 L30 55 L38 38 L48 80 L58 18 L68 62 L74 55 L94 55" class="pl-spark-glow" pathLength="100" filter="url(#bUID)"/><path d="M6 55 L30 55 L38 38 L48 80 L58 18 L68 62 L74 55 L94 55" class="pl-spark" pathLength="100"/></svg>'.replace(/UID/g, uid || 'x'); return d; };
P.st.pg = {};
P.pager = function (id, items, render, o) {
  o = o || {};
  var size = o.size || 8, pages = Math.max(1, Math.ceil(items.length / size)), pg = Math.min(P.st.pg[id] || 0, pages - 1);
  var scroll = h('div', { class: 'pscroll' }), foot = h('div', { class: 'pfoot' }), wrap = h('div', { class: 'pager' }, scroll, foot);
  var paint = function () {
    P.st.pg[id] = pg;
    scroll.replaceChildren.apply(scroll, items.slice(pg * size, (pg + 1) * size).map(render)); scroll.scrollTop = 0;
    foot.hidden = items.length <= size;
    foot.replaceChildren(h('button', { class: 'pbtn', type: 'button', disabled: pg === 0 ? 'disabled' : null, 'aria-label': 'Página anterior', onclick: function () { pg--; paint(); } }, P.ico('l', 16)),
      h('small', { class: 'muted' }, 'Página ' + (pg + 1) + ' de ' + pages + ' · ' + items.length + ' itens'),
      h('button', { class: 'pbtn', type: 'button', disabled: pg >= pages - 1 ? 'disabled' : null, 'aria-label': 'Próxima página', onclick: function () { pg++; paint(); } }, P.ico('r', 16)));
  };
  paint();
  return wrap;
};
/* cache local (abre na hora) e atualização só do que mudou */
var CK = function () { return 'pulso_cache_' + (P.user ? P.user.id : ''); };
P.cacheSave = function () { clearTimeout(P._ct); P._ct = setTimeout(function () { try { localStorage.setItem(CK(), JSON.stringify(P.S)); } catch (e) { /* cheio */ } }, 600); };
P.cacheLoad = function () { try { var j = JSON.parse(localStorage.getItem(CK()) || 'null'); if (j && j.prefs) { Object.keys(j).forEach(function (k) { P.S[k] = j[k]; }); return true; } } catch (e) { /* ignora */ } return false; };
P.cacheClear = function () { try { localStorage.removeItem(CK()); } catch (e) { /* ok */ } };
var TABKEYS = { inicio: ['tx', 'items', 'bills', 'bst', 'routine', 'rlog', 'tasks', 'gym', 'meals', 'water', 'goals'], fin: ['tx', 'items', 'bills', 'bst', 'cats', 'cycles'], gym: ['gym'], food: ['meals', 'water', 'shifts'], outros: ['goals', 'routine', 'cats', 'bills', 'cycles', 'shifts', 'tasks', 'tx', 'items'] };
var lastRef = {};
P.refreshTab = async function (tab, force) {
  var now = Date.now(); if (!force && lastRef[tab] && now - lastRef[tab] < 30000) return; lastRef[tab] = now;
  var keys = TABKEYS[tab] || []; if (!P.sb || !keys.length) return;
  try {
    var res = await Promise.all(keys.map(function (k) { return P.sb.from(TBL[k]).select('*'); })), changed = false;
    res.forEach(function (r, i) { if (r.error) return; var a = JSON.stringify(S[keys[i]]), b = JSON.stringify(r.data); if (a !== b) { S[keys[i]] = r.data; changed = true; } });
    if (changed && P.st.tab === tab && !stack.length) { P.cacheSave(); P.renderApp(true); }
  } catch (e) { /* sem rede: segue com o cache */ }
};
/* gráficos */
var PAL = ['#2563eb', '#38bdf8', '#f59e0b', '#22c55e', '#a78bfa', '#f472b6', '#14b8a6', '#ef4444'];
P.PAL = PAL;
P.pie = function (items, o) {
  o = o || {}; var ns = 'http://www.w3.org/2000/svg', total = items.reduce(function (a, x) { return a + x.value; }, 0), size = 160, r = 62, ri = o.donut === false ? 0 : 38, cx = 80, cy = 80;
  var svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 160 160'); svg.setAttribute('class', 'pie');
  var mk = function (t, a) { var e = document.createElementNS(ns, t); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); svg.append(e); return e; };
  if (!total) { mk('circle', { cx: cx, cy: cy, r: (r + ri) / 2, fill: 'none', stroke: 'var(--line)', 'stroke-width': r - ri }); }
  else {
    var ang = -Math.PI / 2;
    items.forEach(function (it, i) {
      var f = it.value / total; if (f <= 0) return; var col = it.color || PAL[i % PAL.length];
      if (f >= 0.9999) { mk('circle', { cx: cx, cy: cy, r: (r + ri) / 2, fill: 'none', stroke: col, 'stroke-width': r - ri }); return; }
      var a2 = ang + f * Math.PI * 2, x1 = cx + r * Math.cos(ang), y1 = cy + r * Math.sin(ang), x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2), x3 = cx + ri * Math.cos(a2), y3 = cy + ri * Math.sin(a2), x4 = cx + ri * Math.cos(ang), y4 = cy + ri * Math.sin(ang), big = f > 0.5 ? 1 : 0;
      mk('path', { d: 'M' + x1 + ' ' + y1 + ' A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + x2 + ' ' + y2 + ' L' + x3 + ' ' + y3 + ' A' + ri + ' ' + ri + ' 0 ' + big + ' 0 ' + x4 + ' ' + y4 + ' Z', fill: col, stroke: 'var(--card)', 'stroke-width': 1.5 });
      ang = a2;
    });
  }
  if (ri && o.center) { var t = mk('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: 'var(--txt)' }); t.textContent = o.center; if (o.sub) { var t2 = mk('text', { x: cx, y: cy + 12, 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--mut)' }); t2.textContent = o.sub; } }
  var lg = h('div', { class: 'pielg' }, items.filter(function (x) { return x.value > 0; }).map(function (it, i) { return h('div', { class: 'pli' }, h('i', { style: 'background:' + (it.color || PAL[i % PAL.length]) }), h('span', {}, h('em', {}, it.label), h('b', {}, o.fmt ? o.fmt(it.value) : P.n0(it.value) + (total ? ' · ' + Math.round(it.value / total * 100) + '%' : '')))); }));
  return h('div', { class: 'piewrap' }, svg, lg);
};
P.ring = function (pct, label, sub, color) {
  var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), r = 30, C = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  svg.setAttribute('viewBox', '0 0 80 80'); svg.setAttribute('class', 'ringsvg');
  var mk = function (a) { var e = document.createElementNS(ns, 'circle'); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); svg.append(e); return e; };
  mk({ cx: 40, cy: 40, r: r, fill: 'none', stroke: 'var(--line)', 'stroke-width': 7 });
  mk({ cx: 40, cy: 40, r: r, fill: 'none', stroke: color || 'var(--blue)', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-dasharray': (C * p / 100) + ' ' + C, transform: 'rotate(-90 40 40)', style: 'filter:drop-shadow(0 0 4px ' + (color || '#2563eb') + ')' });
  var t = document.createElementNS(ns, 'text'); t.setAttribute('x', 40); t.setAttribute('y', 45); t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', 15); t.setAttribute('font-weight', 700); t.setAttribute('fill', 'var(--txt)'); t.textContent = Math.round(pct) + '%'; svg.append(t);
  return h('div', { class: 'ring' }, svg, h('b', {}, label), h('small', { class: 'muted' }, sub || ''));
};
P.line = function (points, o) {
  o = o || {}; var ns = 'http://www.w3.org/2000/svg', W = 320, H = o.height || 120, pl = 12, pb = 18, pt = 10, svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'chart');
  var max = Math.max.apply(null, points.map(function (p) { return p.v; }).concat([o.goal || 0, 1])) * 1.12, n = points.length;
  var x = function (i) { return pl + (W - 2 * pl) * (n === 1 ? 0.5 : i / (n - 1)); }, y = function (v) { return pt + (H - pt - pb) * (1 - v / max); };
  var mk = function (t, a, txt) { var e = document.createElementNS(ns, t); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); if (txt != null) e.textContent = txt; svg.append(e); return e; };
  var d = points.map(function (p, i) { return (i ? 'L' : 'M') + x(i) + ' ' + y(p.v); }).join(' ');
  var defs = document.createElementNS(ns, 'defs'); defs.innerHTML = '<linearGradient id="lg' + (o.id || 'a') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity=".45"/><stop offset="1" stop-color="#2563eb" stop-opacity="0"/></linearGradient>'; svg.append(defs);
  mk('path', { d: d + ' L' + x(n - 1) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + ' Z', fill: 'url(#lg' + (o.id || 'a') + ')' });
  mk('path', { d: d, fill: 'none', stroke: 'var(--cyan)', 'stroke-width': 2, 'stroke-linejoin': 'round', style: 'filter:drop-shadow(0 0 4px #38bdf8)' });
  if (o.goal) { mk('line', { x1: pl, x2: W - pl, y1: y(o.goal), y2: y(o.goal), stroke: 'var(--red)', 'stroke-width': 1.3, 'stroke-dasharray': '4 3' }); mk('text', { x: W - pl, y: y(o.goal) - 3, 'text-anchor': 'end', 'font-size': 9, fill: 'var(--red)' }, 'Meta: ' + (o.goalLabel || P.n0(o.goal))); }
  points.forEach(function (p, i) { mk('circle', { cx: x(i), cy: y(p.v), r: 2.6, fill: 'var(--cyan)' }); if (p.label && (n <= 8 || i % 2 === 0 || i === n - 1)) mk('text', { x: x(i), y: H - 5, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--mut)' }, p.label); });
  return h('div', { class: 'chartwrap' }, svg);
};
P.views = {};
P.cfg = cfg;
})();
