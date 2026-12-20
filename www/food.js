(function () {
'use strict';
var P = window.P, h = P.h, S = P.S;

var dayMeals = function (d) { return S.meals.filter(function (x) { return x.date === d; }); };
var dayWater = function (d) { return S.water.filter(function (x) { return x.date === d; }).reduce(function (a, x) { return a + x.ml; }, 0); };
var sum = function (arr, k) { return arr.reduce(function (a, x) { return a + Number(x[k]); }, 0); };

P.mealForm = function (m, shiftName) {
  var shifts = S.shifts.slice().sort(function (a, b) { return a.from_time.localeCompare(b.from_time); }).map(function (s) { return [s.name, s.name]; });
  var cur = m ? m.shift : (shiftName || P.shiftFor(P.hhmm()));
  var known = {}; S.meals.slice().sort(function (a, b) { return a.created_at.localeCompare(b.created_at); }).forEach(function (x) { if (x.descr) known[x.descr] = x; });
  P.sheet(m ? 'Editar refeição' : 'Nova refeição', [
    { k: 'shift', label: 'Turno', type: 'combo', options: shifts, value: cur || '', ph: 'Manhã, Tarde, Noite…' },
    { k: 'descr', label: 'O que comeu', type: 'combo', value: m ? m.descr : '', max: 150, options: Object.keys(known).sort().map(function (k) { return [k, k]; }), ph: 'Digite ou escolha uma refeição já usada',
      on: function (opt, els) { if (opt && known[opt[1]]) { els.kcal.value = String(known[opt[1]].kcal); els.protein.value = String(known[opt[1]].protein); } }, hint: 'Escolher uma refeição já usada preenche as calorias e proteínas. Se for nova, ela é cadastrada ao salvar.' },
    { k: 'kcal', label: 'Calorias (kcal)', type: 'number', value: m ? String(m.kcal) : '', req: 1 },
    { k: 'protein', label: 'Proteínas (g)', type: 'number', value: m ? String(m.protein) : '' }],
    async function (v) {
      var sh = v.shift || P.shiftFor(P.hhmm()) || 'Refeição';
      if (v.shift && !v.shift_id && !S.shifts.some(function (s) { return P.norm(s.name) === P.norm(v.shift); })) await P.add('shifts', { name: v.shift.slice(0, 30), from_time: P.hhmm() });
      var row = { shift: sh, descr: v.descr, kcal: P.num(v.kcal), protein: P.num(v.protein) };
      if (m) await P.upd('meals', m, row); else await P.add('meals', Object.assign({ date: P.st.day }, row));
    }, { extra: m ? P.delBtn('Excluir esta refeição?', function () { return P.del('meals', m); }) : null });
};
P.addWater = async function (ml) { if (ml > 0) await P.add('water', { date: P.st.day, ml: Math.round(ml) }); };

P.views.food = function () {
  var st = P.st, day = st.day, root = h('div', { class: 'view' }), pr = S.prefs;
  root.append(P.dnav(day === P.today() ? 'Hoje' : P.cap(P.DIAS[P.parse(day).getDay()]), P.dayLabel(day).replace(/^[^,]+, /, ''), function () { st.day = P.addDays(day, -1); P.renderApp(); }, function () { st.day = P.addDays(day, 1); P.renderApp(); }, function () { st.day = P.today(); P.renderApp(); }));
  var ms = dayMeals(day), kc = sum(ms, 'kcal'), pt = sum(ms, 'protein');
  root.append(P.card('', h('div', { class: 'ch' }, h('b', {}, 'Resumo do dia')),
    h('div', { class: 'grid3' }, P.stat('Calorias', P.n0(kc) + ' / ' + P.n0(pr.kcal_goal)), P.stat('Proteínas', P.n0(pt) + ' / ' + P.n0(pr.protein_goal) + ' g'), P.stat('Água', P.n0(dayWater(day)) + ' / ' + P.n0(pr.water_goal) + ' ml')),
    P.bar(kc / pr.kcal_goal * 100, kc > pr.kcal_goal ? 'red' : 'green'), h('small', { class: 'muted' }, kc > pr.kcal_goal ? 'Meta de calorias ultrapassada em ' + P.n0(kc - pr.kcal_goal) + ' kcal' : 'Faltam ' + P.n0(pr.kcal_goal - kc) + ' kcal para a meta')));
  var shifts = S.shifts.slice().sort(function (a, b) { return a.from_time.localeCompare(b.from_time); }), names = shifts.map(function (s) { return s.name; });
  ms.forEach(function (x) { if (x.shift && names.indexOf(x.shift) < 0) names.push(x.shift); });
  var meta = {}; shifts.forEach(function (s, i) { meta[s.name] = { icon: s.icon || 'clock', from: s.from_time, next: (shifts[i + 1] || {}).from_time }; });
  names.forEach(function (n) {
    var arr = ms.filter(function (x) { return x.shift === n; }), m = meta[n] || { icon: 'food' };
    var c = P.card('shcard', h('div', { class: 'shhead' },
      h('span', { class: 'shic sh-' + (m.icon || 'clock') }, P.ico(m.icon || 'clock', 22)),
      h('div', { class: 'grow' }, h('b', { class: 'shname' }, n), h('small', { class: 'muted' }, m.from ? (m.next ? m.from + ' – ' + m.next : 'a partir das ' + m.from) : 'Outras refeições')),
      h('button', { class: 'ib', type: 'button', 'aria-label': 'Adicionar em ' + n, onclick: function () { P.mealForm(null, n); } }, P.ico('plus', 18))),
      h('div', { class: 'shpills' }, h('span', { class: 'pill kc' }, P.n0(sum(arr, 'kcal')) + ' kcal'), h('span', { class: 'pill pt' }, P.n0(sum(arr, 'protein')) + ' g proteína')));
    if (!arr.length) c.append(h('p', { class: 'empty small' }, 'Nada registrado neste período.'));
    arr.forEach(function (x) { c.append(h('button', { class: 'mrow', type: 'button', onclick: function () { P.mealForm(x); } }, h('span', { class: 'mtx' }, h('b', {}, x.descr || 'Refeição'), h('small', { class: 'muted' }, P.n0(x.protein) + ' g proteína')), h('span', { class: 'mkc' }, P.n0(x.kcal), h('small', {}, 'kcal')))); });
    root.append(c);
  });
  root.append(h('div', { class: 'actions' }, h('button', { class: 'btn grad wide', type: 'button', onclick: function () { P.mealForm(null); } }, P.ico('plus', 18), 'Registrar refeição')));
  /* água */
  var w = dayWater(day), wp = w / pr.water_goal * 100, ws = S.water.filter(function (x) { return x.date === day; });
  var inp = h('input', { class: 'nsm', inputmode: 'numeric', placeholder: 'ml', 'aria-label': 'Quantidade em ml' });
  var wc = P.card('', h('div', { class: 'ch' }, h('span', { class: 'lic' }, P.ico('drop', 18)), h('div', { class: 'grow' }, h('b', {}, 'Água'), h('small', { class: 'muted' }, P.n0(w) + ' de ' + P.n0(pr.water_goal) + ' ml (' + Math.round(wp) + '%)'))), P.bar(wp, wp >= 100 ? 'green' : ''),
    h('div', { class: 'chips' }, [250, 500, 1000].map(function (ml) { return h('button', { class: 'chip', type: 'button', onclick: async function () { try { await P.addWater(ml); P.renderApp(); } catch (x) { /* erro já mostrado */ } } }, '+ ' + (ml === 1000 ? '1 L' : ml + ' ml')); }),
      h('span', { class: 'inl' }, inp, h('button', { class: 'chip on', type: 'button', onclick: async function () { var v = P.num(inp.value); if (v <= 0) { P.toast('Informe os ml.'); return; } try { await P.addWater(v); P.renderApp(); } catch (x) { /* erro já mostrado */ } } }, 'Adicionar'))));
  if (ws.length) wc.append(h('div', { class: 'chips small' }, ws.map(function (x) { return h('button', { class: 'chip', type: 'button', title: 'Toque para excluir', onclick: async function () { if (confirm('Excluir ' + x.ml + ' ml?')) { await P.del('water', x); P.renderApp(); } } }, x.ml + ' ml ×'); })));
  root.append(wc);
  root.append(P.acc('r-food', 'Resultados e Metas', 'Meta × realizado dos últimos 7 dias', function () { return P.foodResults(day); }));
  return root;
};
P.foodResults = function (day) {
  var pr = S.prefs, wrap = h('div', { class: 'resbox' });
  var days = []; for (var i = 6; i >= 0; i--) days.push(P.addDays(day, -i));
  var ms = dayMeals(day), kc = sum(ms, 'kcal'), pt = sum(ms, 'protein'), w = dayWater(day);
  wrap.append(h('div', { class: 'rings' }, P.ring(kc / pr.kcal_goal * 100, 'Calorias', P.n0(kc) + ' kcal', kc > pr.kcal_goal ? '#ef4444' : '#22c55e'), P.ring(pt / pr.protein_goal * 100, 'Proteínas', P.n0(pt) + ' g', '#a78bfa'), P.ring(w / pr.water_goal * 100, 'Água', P.n0(w) + ' ml', '#38bdf8')));
  var byShift = {}; ms.forEach(function (x) { byShift[x.shift || 'Outras'] = (byShift[x.shift || 'Outras'] || 0) + Number(x.kcal); });
  wrap.append(h('h4', {}, 'Calorias por turno (dia)'), P.pie(Object.keys(byShift).map(function (k) { return { label: k, value: byShift[k] }; }), { center: P.n0(kc), sub: 'kcal', fmt: function (v) { return P.n0(v) + ' kcal'; } }));
  wrap.append(h('h4', {}, 'Calorias: meta × realizado (7 dias)'), P.columns(days.map(function (d) { var v = sum(dayMeals(d), 'kcal'); return { label: P.DSH[P.parse(d).getDay()], bars: [{ v: v, color: v > pr.kcal_goal ? 'var(--red)' : 'var(--green)' }] }; }), { goal: pr.kcal_goal, goalLabel: P.n0(pr.kcal_goal) + ' kcal' }),
    P.legend([['var(--blue)', 'Atingiu a meta'], ['var(--amber)', 'Abaixo da meta'], ['var(--red)', 'Linha da meta']]));
  var pts = []; for (var k = 13; k >= 0; k--) { var dd = P.addDays(day, -k); pts.push({ label: dd.slice(8), v: sum(S.meals.filter(function (x) { return x.date === dd; }), 'protein') }); }
  wrap.append(h('h4', {}, 'Proteínas por dia (14 dias)'), P.line(pts, { id: 'prot', goal: pr.protein_goal, goalLabel: P.n0(pr.protein_goal) + ' g' }), P.legend([['var(--cyan)', 'Proteínas'], ['var(--red)', 'Meta']]));
  var wsum = days.map(function (d) { return { label: P.DSH[P.parse(d).getDay()], v: dayWater(d) }; });
  wrap.append(h('h4', {}, 'Água: meta × realizado (7 dias)'), P.columns(wsum.map(function (x) { return { label: x.label, bars: [{ v: x.v, color: x.v >= pr.water_goal ? 'var(--cyan)' : 'var(--amber)' }] }; }), { goal: pr.water_goal, goalLabel: P.n0(pr.water_goal) + ' ml' }),
    P.legend([['var(--cyan)', 'Atingiu a meta'], ['var(--amber)', 'Abaixo da meta'], ['var(--red)', 'Linha da meta']]));
  var avg = function (get) { return days.reduce(function (a, d) { return a + get(d); }, 0) / 7; };
  wrap.append(h('div', { class: 'grid3' }, P.stat('Média de calorias', P.n0(avg(function (d) { return sum(dayMeals(d), 'kcal'); })) + ' kcal'), P.stat('Média de proteínas', P.n0(avg(function (d) { return sum(dayMeals(d), 'protein'); })) + ' g'), P.stat('Média de água', P.n0(avg(dayWater)) + ' ml')),
    h('button', { class: 'btn out wide gap', type: 'button', onclick: function () { P.goalNumbers(); } }, 'Editar metas diárias'));
  return wrap;
};
P.goalNumbers = function () {
  var pr = S.prefs;
  P.sheet('Metas diárias', [
    { k: 'kcal', label: 'Calorias por dia (kcal)', type: 'number', value: String(pr.kcal_goal), req: 1 }, { k: 'protein', label: 'Proteínas por dia (g)', type: 'number', value: String(pr.protein_goal), req: 1 },
    { k: 'water', label: 'Água por dia (ml)', type: 'number', value: String(pr.water_goal), req: 1 }, { k: 'gym', label: 'Treinos por mês', type: 'number', value: String(pr.gym_goal), req: 1 }],
    async function (v) {
      var patch = { kcal_goal: Math.max(1, Math.round(P.num(v.kcal))), protein_goal: Math.max(1, Math.round(P.num(v.protein))), water_goal: Math.max(1, Math.round(P.num(v.water))), gym_goal: Math.max(1, Math.round(P.num(v.gym))) };
      await P.run(P.sb.from('pulso_prefs').update(patch).eq('user_id', P.user.id)); Object.assign(S.prefs, patch);
    });
};
})();
