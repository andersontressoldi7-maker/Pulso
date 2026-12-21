(function () {
'use strict';
var P = window.P, h = P.h, S = P.S;

/* ---------- contas e salários do mês ---------- */
P.billsFor = function (m) {
  return S.bills.filter(function (b) { return b.active && (!b.start_month || b.start_month <= m) && (!b.end_month || b.end_month >= m); }).map(function (b) {
    var st = S.bst.find(function (x) { return x.bill_id === b.id && x.month === m; }) || null;
    var day = Math.min(P.daysIn(m), (st && st.day) || b.day);
    return { bill: b, st: st, amount: st && st.amount != null ? Number(st.amount) : Number(b.amount), day: day, paid: !!(st && st.status === 'pago') };
  }).sort(function (a, b) { return a.day - b.day; });
};
P.txv = function () { return S.tx.filter(function (t) { return t.status !== 'exclusao_pendente'; }); };
async function upsertSt(it, m, patch) {
  if (it.st) { await P.upd('bst', it.st, patch); }
  else it.st = await P.add('bst', Object.assign({ bill_id: it.bill.id, month: m }, patch));
}
P.togglePaid = async function (it, m) {
  var isSal = it.bill.kind === 'salario';
  if (!it.paid) {
    var date = m === P.monthOf(P.today()) ? P.today() : m + '-' + P.pad(it.day);
    await P.add('tx', { date: date, amount: it.amount, type: isSal ? 'receita' : 'despesa', category_id: it.bill.category_id, note: it.bill.name, origin: 'bill', bill_id: it.bill.id });
    await upsertSt(it, m, { status: 'pago', paid_on: date });
  } else {
    var t = S.tx.find(function (x) { return x.bill_id === it.bill.id && x.origin === 'bill' && P.monthOf(x.date) === m; });
    if (t) await P.del('tx', t);
    await upsertSt(it, m, { status: 'pendente', paid_on: null });
  }
};
P.editBillMonth = function (it, m) {
  P.sheet(it.bill.name + ' · ' + P.monthLabel(m), [
    { k: 'amount', label: 'Valor deste mês (R$)', type: 'number', value: String(it.amount).replace('.', ','), req: 1, hint: 'Só vale para este mês. O valor padrão fica em Outros > Contas e salários.' },
    { k: 'day', label: 'Dia deste mês', type: 'number', value: String(it.day), req: 1 }],
    async function (v) {
      var d = Math.max(1, Math.min(31, parseInt(v.day, 10) || it.day));
      await upsertSt(it, m, { amount: P.num(v.amount), day: d });
    });
};

/* ---------- rotina ---------- */
P.routineFor = function (day) {
  var dow = P.parse(day).getDay();
  return S.routine.filter(function (r) { return (r.days || []).indexOf(dow) >= 0; }).sort(function (a, b) { return a.time.localeCompare(b.time); });
};
P.routineDone = function (r, day) { var l = S.rlog.find(function (x) { return x.routine_id === r.id && x.date === day; }); return !!(l && l.done); };
P.setRoutine = async function (r, day, done) {
  var l = S.rlog.find(function (x) { return x.routine_id === r.id && x.date === day; });
  if (l) await P.upd('rlog', l, { done: done });
  else await P.add('rlog', { routine_id: r.id, date: day, done: done });
};

function greet() { var hh = new Date().getHours(); return hh < 12 ? 'Bom dia' : hh < 18 ? 'Boa tarde' : 'Boa noite'; }
var d2 = function (s) { return s.split('-').reverse().slice(0, 2).join('/'); };

/* ---------- contas e salários (vive no Financeiro) ---------- */
P.billsCard = function (m) {
  var items = P.billsFor(m), prevRec = 0, prevDesp = 0;
  items.forEach(function (i) { if (!i.paid) { if (i.bill.kind === 'salario') prevRec += i.amount; else prevDesp += i.amount; } });
  var c1 = P.card('');
  c1.append(h('div', { class: 'ch' }, h('div', {}, h('b', {}, 'Contas & Salários'), h('small', { class: 'muted' }, (prevRec ? P.brl(prevRec) + ' a receber' : 'Nada a receber') + ' · ' + (prevDesp ? P.brl(prevDesp) + ' a pagar' : 'nada a pagar'))),
    h('button', { class: 'ib', type: 'button', 'aria-label': 'Gerenciar', onclick: function () { P.billsModal(); } }, P.ico('edit', 16))));
  if (!items.length) c1.append(h('p', { class: 'empty' }, 'Cadastre seus salários e contas fixas.'), h('button', { class: 'btn tonal wide', type: 'button', onclick: function () { P.billsModal(); } }, 'Cadastrar contas e salários'));
  else c1.append(P.pager('bills-' + m, items, function (it) {
    var sal = it.bill.kind === 'salario';
    return h('div', { class: 'brow' + (it.paid ? ' done' : ' tbc') },
      h('button', { class: 'chk' + (it.paid ? ' on' : ''), type: 'button', 'aria-label': it.paid ? 'Desfazer' : (sal ? 'Marcar recebido' : 'Marcar pago'), onclick: async function () { try { await P.togglePaid(it, m); P.renderApp(true); } catch (x) { /* erro já mostrado */ } } }, it.paid ? P.ico('check', 14) : null),
      h('button', { class: 'btx', type: 'button', onclick: function () { P.editBillMonth(it, m); } }, h('b', {}, it.bill.name), h('small', { class: 'muted' }, 'dia ' + it.day + ' · ' + P.brl(it.amount))),
      h('span', { class: 'tag ' + (it.paid ? 'ok' : 'warn') }, it.paid ? (sal ? 'Recebido' : 'Pago') : 'A confirmar'));
  }, { size: 6 }));
  return c1;
};

/* ---------- pontos de alerta ---------- */
P.alerts = function () {
  var out = [], today = P.today(), m = P.monthOf(today), now = P.hhmm(), pr = S.prefs;
  var push = function (lvl, text, tab) { out.push({ lvl: lvl, text: text, tab: tab }); };
  P.billsFor(m).forEach(function (i) {
    if (i.paid) return; var date = m + '-' + P.pad(i.day), diff = Math.round((P.parse(date) - P.parse(today)) / 864e5);
    if (i.bill.kind === 'salario') { if (diff < 0) push('warn', i.bill.name + ' ainda não marcado como recebido (dia ' + i.day + ')', 'fin'); }
    else if (diff < 0) push('bad', i.bill.name + ' venceu dia ' + i.day + ' · ' + P.brl(i.amount), 'fin');
    else if (diff <= 3) push('warn', i.bill.name + ' vence ' + (diff === 0 ? 'hoje' : 'em ' + diff + (diff === 1 ? ' dia' : ' dias')) + ' · ' + P.brl(i.amount), 'fin');
  });
  var f = P.fin(m, { from: m + '-01', to: m + '-' + P.pad(P.daysIn(m)), label: 'Mês', cycle: null });
  if (f.projRes < 0) push('bad', 'Mês estimado no vermelho: ' + P.brl(f.projRes), 'fin');
  if (f.rec > 0 && f.desp / f.rec > 0.9) push('warn', Math.round(f.desp / f.rec * 100) + '% da receita do mês já foi gasta', 'fin');
  var kc = S.meals.filter(function (x) { return x.date === today; }).reduce(function (a, x) { return a + Number(x.kcal); }, 0);
  if (kc > pr.kcal_goal) push('warn', 'Calorias de hoje acima da meta (' + P.n0(kc) + ' de ' + P.n0(pr.kcal_goal) + ' kcal)', 'food');
  var wt = S.water.filter(function (x) { return x.date === today; }).reduce(function (a, x) { return a + x.ml; }, 0);
  if (now >= '15:00' && wt < pr.water_goal * 0.5) push('warn', 'Água baixa: ' + P.n0(wt) + ' de ' + P.n0(pr.water_goal) + ' ml', 'food');
  var late = P.routineFor(today).filter(function (r) { return r.time < now && !P.routineDone(r, today); });
  if (late.length) push('warn', late.length + (late.length === 1 ? ' atividade da rotina sem confirmar' : ' atividades da rotina sem confirmar') + ' hoje', 'inicio');
  var lastG = S.gym.filter(function (g) { return g.status === 'presente'; }).map(function (g) { return g.date; }).sort().pop();
  if (S.gym.length && lastG) { var gap = Math.round((P.parse(today) - P.parse(lastG)) / 864e5); if (gap >= 4) push('info', 'Sem treino há ' + gap + ' dias', 'gym'); }
  var frac = Number(today.slice(8)) / P.daysIn(m);
  S.goals.forEach(function (g) { if (g.period !== 'mensal') return; var pg = P.goalProgress(g); if (frac > 0.4 && pg.pct < frac * 100 - 25) push('info', 'Meta "' + g.title + '" abaixo do ritmo (' + pg.pct + '%)', 'outros'); });
  var pn = P.pending().length; if (pn) push('info', pn + (pn === 1 ? ' pendência aguardando' : ' pendências aguardando') + ' confirmação', 'outros');
  var tk = S.tasks.filter(function (t) { return t.date === today && !t.done; }).length; if (tk) push('info', tk + (tk === 1 ? ' tarefa aberta' : ' tarefas abertas') + ' hoje', 'tarefas');
  var rank = { bad: 0, warn: 1, info: 2 }; out.sort(function (a, b) { return rank[a.lvl] - rank[b.lvl]; });
  return out;
};
P.alertsCard = function () {
  var al = P.alerts(), c = P.card('alerts');
  c.append(h('div', { class: 'ch' }, h('b', {}, 'Pontos de atenção'), al.length ? h('span', { class: 'badge' }, String(al.length)) : null));
  if (!al.length) c.append(h('p', { class: 'okline' }, P.ico('check', 16), 'Tudo em dia por aqui.'));
  else c.append(P.pager('alerts', al, function (a) {
    return h('button', { class: 'alert ' + a.lvl, type: 'button', onclick: function () { if (a.tab === 'tarefas') P.tasksModal(); else { P.st.tab = a.tab; P.renderApp(); } } }, h('i', {}), h('span', {}, a.text), P.ico('r', 14));
  }, { size: 5 }));
  return c;
};

P.views.inicio = function () {
  var st = P.st, day = st.day, m = P.monthOf(day), root = h('div', { class: 'view' }), isToday = day === P.today();
  root.append(P.dnav(isToday ? 'Hoje' : P.cap(P.DIAS[P.parse(day).getDay()]), P.dayLabel(day).replace(/^[^,]+, /, ''),
    function () { st.day = P.addDays(day, -1); P.renderApp(); }, function () { st.day = P.addDays(day, 1); P.renderApp(); }, function () { st.day = P.today(); P.renderApp(); }));
  root.append(h('h2', { class: 'hello' }, greet() + ', ' + ((S.prefs && S.prefs.name) || '').split(' ')[0]));
  root.append(P.alertsCard());
  if (st.open['r-inicio'] === undefined) st.open['r-inicio'] = true;
  root.append(P.acc('r-inicio', 'Meus resultados', 'Dia, mês e indicadores', function () { return P.inicioResults(day, m); }));
  var rs = P.routineFor(day), c2 = P.card('');
  c2.append(h('div', { class: 'ch' }, h('div', {}, h('b', {}, 'Minha Rotina'), h('small', { class: 'muted' }, rs.length ? rs.filter(function (r) { return P.routineDone(r, day); }).length + ' de ' + rs.length + ' cumpridas' : 'Nada programado'))));
  if (!rs.length) c2.append(h('p', { class: 'empty' }, 'Monte sua rotina em Outros > Configurações > Rotina.'), h('button', { class: 'btn tonal wide', type: 'button', onclick: function () { P.routineModal(); } }, 'Cadastrar rotina'));
  else c2.append(P.pager('rot-' + day, rs, function (r) {
    var done = P.routineDone(r, day);
    return h('div', { class: 'rrow' + (done ? ' done' : '') }, h('span', { class: 'rt' }, r.time), h('span', { class: 'ric' }, P.ico(r.icon || 'check', 18)),
      h('span', { class: 'ltx' }, h('b', {}, r.title), r.note ? h('small', { class: 'muted' }, r.note) : null),
      h('button', { class: 'chk round' + (done ? ' on' : ''), type: 'button', 'aria-label': 'Confirmar ' + r.title, onclick: async function () { try { await P.setRoutine(r, day, !done); P.renderApp(true); } catch (x) { /* erro já mostrado */ } } }, done ? P.ico('check', 14) : null));
  }, { size: 7 }));
  root.append(c2);
  return root;
};

P.inicioResults = function (day, m) {
  var w = h('div', { class: 'resbox' }), pr = S.prefs;
  var rs = P.routineFor(day), rd = rs.filter(function (r) { return P.routineDone(r, day); }).length, rp = rs.length ? rd / rs.length * 100 : 0;
  var water = S.water.filter(function (x) { return x.date === day; }).reduce(function (a, x) { return a + x.ml; }, 0);
  var kcal = S.meals.filter(function (x) { return x.date === day; }).reduce(function (a, x) { return a + Number(x.kcal); }, 0);
  var gm = S.gym.filter(function (g) { return g.status === 'presente' && P.monthOf(g.date) === m; }).length;
  var f = P.fin(m, { from: m + '-01', to: m + '-' + P.pad(P.daysIn(m)), label: 'Mês', cycle: null });
  w.append(h('div', { class: 'rings' }, P.ring(rp, 'Rotina', rd + '/' + rs.length, '#2563eb'), P.ring(water / pr.water_goal * 100, 'Água', P.n0(water) + ' ml', '#38bdf8'), P.ring(kcal / pr.kcal_goal * 100, 'Calorias', P.n0(kcal) + ' kcal', kcal > pr.kcal_goal ? '#ef4444' : '#22c55e'), P.ring(gm / pr.gym_goal * 100, 'Treinos', gm + '/' + pr.gym_goal, '#a78bfa')));
  w.append(P.balToggle(f), h('div', { class: 'grid2' }, P.stat('Saldo ' + P.fv(f).tag, P.brl(P.fv(f).saldo), P.fv(f).saldo >= 0 ? 'pos' : 'neg'), P.stat('Resultado (' + P.fv(f).tag + ')', (P.fv(f).res >= 0 ? '+' : '−') + P.brl(Math.abs(P.fv(f).res)), P.fv(f).res >= 0 ? 'pos' : 'neg'),
    P.stat('Receitas (' + P.fv(f).tag + ')', P.brl(P.fv(f).rec), 'pos'), P.stat('Despesas (' + P.fv(f).tag + ')', P.brl(P.fv(f).desp), 'neg'), P.stat('Cofrinho', P.brl(f.cofrinho)), P.stat('Contas a pagar', P.brl(f.pDesp))));
  /* pizza: gastos por categoria */
  var by = {}; P.expand(P.txv()).forEach(function (t) { if (t.type === 'despesa' && P.monthOf(t.date) === m) { var k = t.category_id ? P.catPath(t.category_id, P.catLevel()) : 'Sem categoria'; by[k] = (by[k] || 0) + Number(t.amount); } });
  var items = Object.keys(by).map(function (k) { return { label: k, value: by[k] }; }).sort(function (a, b) { return b.value - a.value; });
  var keepN = P.catLevel() > 1 ? 8 : 5;
  if (items.length > keepN + 1) { var rest = items.slice(keepN).reduce(function (a, x) { return a + x.value; }, 0); items = items.slice(0, keepN).concat([{ label: 'Outras', value: rest }]); }
  w.append(h('h4', {}, 'Para onde foi o dinheiro'), P.catToggle(), P.pie(items, { center: P.brl(f.desp), sub: 'gastos', fmt: function (v) { return P.brl(v); } }));
  /* ranking completo (grupos e subgrupos, do maior para o menor) */
  var rkList = P.expand(P.txv()).filter(function (t) { return t.type === 'despesa' && P.monthOf(t.date) === m; });
  w.append(h('h4', {}, 'Ranking de gastos'), h('small', { class: 'muted' }, 'Do que você mais gasta ao que menos gasta. Toque num grupo para ver os subgrupos.'), P.catRanking(rkList, rkList.reduce(function (a, t) { return a + Number(t.amount); }, 0)));
  /* pizza: receita x despesa x sobra */
  w.append(h('h4', {}, 'Receitas, despesas e sobra'), P.pie([{ label: 'Despesas', value: f.desp, color: '#f59e0b' }, { label: 'Sobra', value: Math.max(0, f.rec - f.desp), color: '#22c55e' }, { label: 'Cofrinho do mês', value: P.txv().filter(function (t) { return t.type === 'guardar' && P.monthOf(t.date) === m; }).reduce(function (a, t) { return a + Number(t.amount); }, 0), color: '#a78bfa' }], { center: P.brl(f.rec), sub: 'recebido', fmt: function (v) { return P.brl(v); } }));
  /* linha: gasto diário */
  var pts = []; for (var i = 13; i >= 0; i--) { var dd = P.addDays(P.today(), -i); pts.push({ label: dd.slice(8), v: P.txv().filter(function (t) { return t.type === 'despesa' && t.date === dd; }).reduce(function (a, t) { return a + Number(t.amount); }, 0) }); }
  w.append(h('h4', {}, 'Gasto diário (14 dias)'), P.line(pts, { id: 'ini' }), P.legend([['var(--cyan)', 'Despesas por dia']]));
  /* colunas: treino por semana */
  var wk = []; for (var k = 7; k >= 0; k--) { var s = P.addDays(P.today(), -P.parse(P.today()).getDay() - k * 7), e = P.addDays(s, 6); wk.push({ label: d2(s), bars: [{ v: S.gym.filter(function (g) { return g.status === 'presente' && g.date >= s && g.date <= e; }).length, color: 'var(--blue)' }] }); }
  w.append(h('h4', {}, 'Treinos por semana'), P.columns(wk, { goal: Math.max(1, Math.ceil(pr.gym_goal / 4.345)) }), P.legend([['var(--blue)', 'Treinos'], ['var(--red)', 'Meta semanal']]));
  return w;
};

/* ---------- tarefas de hoje ---------- */
P.tasksModal = function () {
  var day = P.today();
  P.panel('Tarefas de hoje', function (paint) {
    var ts = S.tasks.filter(function (t) { return t.date === day; });
    return h('div', {}, ts.length ? P.pager('tasks', ts, function (t) {
      var g = t.goal_id && S.goals.find(function (x) { return x.id === t.goal_id; });
      return h('div', { class: 'brow' + (t.done ? ' done' : '') },
        h('button', { class: 'chk' + (t.done ? ' on' : ''), type: 'button', onclick: async function () { await P.upd('tasks', t, { done: !t.done }); paint(); P.renderApp(true); } }, t.done ? P.ico('check', 14) : null),
        h('span', { class: 'btx' }, h('b', {}, t.title), g ? h('small', { class: 'muted' }, 'Meta: ' + g.title) : null),
        h('button', { class: 'ib', type: 'button', 'aria-label': 'Excluir', onclick: async function () { if (confirm('Excluir esta tarefa?')) { await P.del('tasks', t); paint(); P.renderApp(true); } } }, P.ico('trash', 16)));
    }, { size: 7 }) : h('p', { class: 'empty' }, 'Nenhuma tarefa para hoje.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: function () { P.taskForm(day, paint); } }, P.ico('plus', 18), 'Nova tarefa')));
  });
};
P.taskForm = function (day, after) {
  var titles = {}; S.tasks.forEach(function (t) { titles[t.title] = 1; });
  var f = P.sheet('Nova tarefa', [
    { k: 'title', label: 'Tarefa', type: 'combo', req: 1, max: 80, options: Object.keys(titles).sort().map(function (t) { return [t, t]; }), ph: 'Digite ou escolha',
      on: function (opt, els) { var old = S.tasks.find(function (t) { return t.title === (opt && opt[1]) && t.goal_id; }); if (old) els.goal.value = old.goal_id; } },
    { k: 'goal', label: 'Vincular a uma meta', type: 'select', options: [['', 'Nenhuma']].concat(S.goals.map(function (g) { return [g.id, g.title]; })), value: '' }],
    async function (v) { await P.add('tasks', { title: v.title, date: day, goal_id: v.goal || null }); if (after) after(); });
};
})();
