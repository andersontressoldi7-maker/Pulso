(function () {
'use strict';
var P = window.P, h = P.h, S = P.S;
var pend = {}, lp = {};
P.st.gview = 'mes'; P.st.gref = P.today();

var rec = function (d) { return S.gym.find(function (g) { return g.date === d; }); };
var weekStart = function (d) { return P.addDays(d, -P.parse(d).getDay()); };

var chain = {};
var queue = function (d, fn) { chain[d] = (chain[d] || Promise.resolve()).then(fn, fn); return chain[d]; };
function setStatus(d, status, obs) {
  var r = rec(d), prev = r ? Object.assign({}, r) : null;
  if (r) { r.status = status; if (obs != null) r.obs = obs; } else { r = { id: 'tmp' + d, date: d, status: status, obs: obs || '', user_id: P.user.id }; S.gym.push(r); }
  P.renderApp(true);
  var row = { date: d, status: r.status, obs: r.obs || '' };
  return queue(d, async function () {
    try { var data = await P.run(P.sb.from('pulso_gym').upsert(row, { onConflict: 'user_id,date' }).select().single()); Object.assign(r, data); P.cacheSave(); }
    catch (e) { if (prev) Object.assign(r, prev); else S.gym = S.gym.filter(function (x) { return x !== r; }); P.renderApp(true); P.refreshTab('gym', true); }
  });
}
function clearDay(d) {
  var r = rec(d); if (!r) return Promise.resolve();
  S.gym = S.gym.filter(function (x) { return x !== r; }); P.renderApp(true);
  return queue(d, async function () {
    try { if (String(r.id).indexOf('tmp') !== 0) await P.run(P.sb.from('pulso_gym').delete().eq('user_id', P.user.id).eq('date', d)); else await P.run(P.sb.from('pulso_gym').delete().eq('user_id', P.user.id).eq('date', d)); P.cacheSave(); }
    catch (e) { S.gym.push(r); P.renderApp(true); P.refreshTab('gym', true); }
  });
}
P.gymObs = function (d) {
  var r = rec(d);
  P.sheet('Treino de ' + d.split('-').reverse().slice(0, 2).join('/'), [
    { k: 'status', label: 'Situação do dia', type: 'select', options: [['anulado', 'Dia anulado (não conta presença nem falta)'], ['presente', 'Treinei']], value: r ? r.status : 'anulado' },
    { k: 'obs', label: 'Observação', type: 'area', rows: 3, value: r ? r.obs : '', ph: 'Ex.: viagem, lesão, feriado…' }],
    async function (v) { await setStatus(d, v.status, v.obs); },
    { extra: r ? P.delBtn('Remover o registro deste dia?', function () { return clearDay(d); }) : null });
};
function cell(d, big) {
  var r = rec(d), cls = 'gc' + (big ? ' big' : '') + (r ? ' ' + r.status : '') + (d === P.today() ? ' today' : '');
  var b = h('button', { class: cls, type: 'button', 'aria-label': d + (r ? ' ' + r.status : '') }, big ? h('small', {}, P.DSH[P.parse(d).getDay()]) : null, h('span', { class: 'gn' }, String(Number(d.slice(8)))), r && r.status === 'presente' ? h('i', { class: 'gk' }, P.ico('check', 10)) : null);
  var longp = false;
  b.addEventListener('pointerdown', function () { longp = false; clearTimeout(lp[d]); lp[d] = setTimeout(function () { longp = true; pend[d] = null; P.gymObs(d); }, 600); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, function () { clearTimeout(lp[d]); }); });
  b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  b.addEventListener('click', function (e) {
    if (longp) { longp = false; e.stopPropagation(); return; }
    if (pend[d]) { clearTimeout(pend[d]); pend[d] = null; clearDay(d); return; }
    pend[d] = setTimeout(function () { pend[d] = null; var r3 = rec(d); if (!r3 || r3.status !== 'presente') setStatus(d, 'presente'); }, 280);
  });
  return b;
}
function countIn(from, to) {
  var c = { presente: 0, anulado: 0 };
  S.gym.forEach(function (g) { if (g.date >= from && g.date <= to) c[g.status]++; });
  return c;
}
P.views.gym = function () {
  var st = P.st, root = h('div', { class: 'view' }), v = st.gview, ref = st.gref, g = S.prefs.gym_goal;
  var from, to, label, sub;
  if (v === 'sem') { from = weekStart(ref); to = P.addDays(from, 6); label = from.split('-').reverse().slice(0, 2).join('/') + ' – ' + to.split('-').reverse().slice(0, 2).join('/'); sub = 'Semana'; }
  else if (v === 'mes') { var m = P.monthOf(ref); from = m + '-01'; to = m + '-' + P.pad(P.daysIn(m)); label = P.monthLabel(m).split(' de ')[0]; sub = m.slice(0, 4); }
  else { from = ref.slice(0, 4) + '-01-01'; to = ref.slice(0, 4) + '-12-31'; label = ref.slice(0, 4); sub = 'Ano'; }
  var step = function (n) { if (v === 'sem') st.gref = P.addDays(ref, 7 * n); else if (v === 'mes') st.gref = P.addMonths(P.monthOf(ref), n) + '-01'; else st.gref = (Number(ref.slice(0, 4)) + n) + '-01-01'; P.renderApp(); };
  var cnt = countIn(from, to), goal = v === 'sem' ? Math.max(1, Math.ceil(g / 4.345)) : v === 'mes' ? g : g * 12;
  root.append(P.dnav(label, sub, function () { step(-1); }, function () { step(1); }, function () { st.gref = P.today(); P.renderApp(); }));
  root.append(h('div', { class: 'seg' }, [['sem', 'Semanal'], ['mes', 'Mensal'], ['ano', 'Anual']].map(function (o) { return h('button', { class: 'segb' + (v === o[0] ? ' on' : ''), type: 'button', onclick: function () { st.gview = o[0]; P.renderApp(); } }, o[1]); })));
  var c = P.card('');
  c.append(h('div', { class: 'ch' }, h('div', {}, h('b', {}, 'Meta: ' + goal + (v === 'sem' ? ' por semana' : v === 'mes' ? ' por mês' : ' no ano')), h('small', { class: 'muted' }, 'Realizadas: ' + cnt.presente + ' de ' + goal + ' (' + Math.round(cnt.presente / goal * 100) + '%)'))), P.bar(cnt.presente / goal * 100));
  if (v === 'sem') { c.append(h('div', { class: 'gweek' }, [0, 1, 2, 3, 4, 5, 6].map(function (i) { return cell(P.addDays(from, i), true); }))); }
  else if (v === 'mes') {
    var first = P.parse(from).getDay(), n = P.daysIn(P.monthOf(ref)), grid = h('div', { class: 'ggrid' }, P.DSH.map(function (d) { return h('small', { class: 'gh' }, d); }));
    for (var i = 0; i < first; i++) grid.append(h('span', { class: 'gc empty' }));
    for (var d = 1; d <= n; d++) grid.append(cell(P.monthOf(ref) + '-' + P.pad(d)));
    c.append(grid);
  } else {
    var yg = h('div', { class: 'gyear' });
    for (var mo = 1; mo <= 12; mo++) {
      (function (mo) {
        var mm = ref.slice(0, 4) + '-' + P.pad(mo), cm = countIn(mm + '-01', mm + '-' + P.pad(P.daysIn(mm))), first2 = P.parse(mm + '-01').getDay();
        var mini = h('div', { class: 'gmini' }); for (var q = 0; q < first2; q++) mini.append(h('i', { class: 'e' }));
        for (var dd = 1; dd <= P.daysIn(mm); dd++) { var r = rec(mm + '-' + P.pad(dd)); mini.append(h('i', { class: r ? r.status : '' })); }
        yg.append(h('button', { class: 'ymonth', type: 'button', onclick: function () { st.gview = 'mes'; st.gref = mm + '-01'; P.renderApp(); } }, h('b', {}, P.cap(P.MESES[mo - 1]).slice(0, 3)), mini, h('small', { class: 'muted' }, cm.presente + ' treinos')));
      })(mo);
    }
    c.append(yg);
  }
  c.append(P.legend([['var(--blue)', 'Treinou'], ['var(--amber)', 'Dia anulado'], ['var(--line2)', 'Sem registro']]), h('small', { class: 'muted hint' }, '1 toque marca presença · 2 toques desmarcam · segure para anular ou anotar'));
  root.append(c);
  root.append(P.acc('r-gym', 'Resultados Expandidos', cnt.presente + ' treinos no período', function () { return P.gymResults(); }));
  return root;
};
P.gymResults = function () {
  var w = h('div', {}), ref = P.st.gref, g = S.prefs.gym_goal, today = P.today();
  var ws = weekStart(ref), ms = P.monthOf(ref), ys = ref.slice(0, 4);
  var cw = countIn(ws, P.addDays(ws, 6)), cm = countIn(ms + '-01', ms + '-' + P.pad(P.daysIn(ms))), cy = countIn(ys + '-01-01', ys + '-12-31');
  var wg = Math.max(1, Math.ceil(g / 4.345));
  w.append(h('div', { class: 'grid3' }, P.stat('Semana', cw.presente + '/' + wg + ' · ' + Math.round(cw.presente / wg * 100) + '%'), P.stat('Mês', cm.presente + '/' + g + ' · ' + Math.round(cm.presente / g * 100) + '%'), P.stat('Ano', cy.presente + '/' + g * 12 + ' · ' + Math.round(cy.presente / (g * 12) * 100) + '%')));
  var monthsData = [];
  for (var i = 1; i <= 12; i++) { var mm = ys + '-' + P.pad(i), c = countIn(mm + '-01', mm + '-' + P.pad(P.daysIn(mm))); monthsData.push({ label: P.MESES[i - 1].slice(0, 3), bars: [{ v: c.presente, color: c.presente >= g ? 'var(--blue)' : 'var(--amber)' }] }); }
  w.append(h('h4', {}, 'Treinos por mês em ' + ys), P.columns(monthsData, { goal: g, goalLabel: String(g) }), P.legend([['var(--blue)', 'Atingiu a meta'], ['var(--amber)', 'Abaixo da meta'], ['var(--red)', 'Linha da meta']]));
  var an = S.gym.filter(function (x) { return x.status === 'anulado'; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
  w.append(h('h4', {}, 'Histórico de dias anulados'));
  if (!an.length) w.append(h('p', { class: 'empty' }, 'Nenhum dia anulado.'));
  if (an.length) w.append(P.pager('anul', an, function (a) { return h('button', { class: 'lrow', type: 'button', onclick: function () { P.gymObs(a.date); } }, h('span', { class: 'ltx' }, h('b', {}, a.date.split('-').reverse().join('/')), h('small', { class: 'muted' }, a.obs || 'Sem observação'))); }, { size: 6 }));
  w.append(h('button', { class: 'btn out wide gap', type: 'button', onclick: function () { P.goalNumbers(); } }, 'Editar metas (treinos por mês)'));
  return w;
};
})();
