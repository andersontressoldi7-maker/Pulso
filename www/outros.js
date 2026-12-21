(function () {
'use strict';
var P = window.P, h = P.h, S = P.S;
P.st.gmode = 'pct';

/* ---------- metas ---------- */
var AREAS = { financeira: 'Financeira (guardar no cofrinho)', academia: 'Academia (treinos)', agua: 'Água (dias com meta batida)', alimentacao: 'Alimentação (dias dentro da meta de calorias)' };
P.goalProgress = function (g) {
  var now = P.today(), from, to;
  if (g.period === 'anual') { from = now.slice(0, 4) + '-01-01'; to = now.slice(0, 4) + '-12-31'; } else { var m = P.monthOf(now); from = m + '-01'; to = m + '-' + P.pad(P.daysIn(m)); }
  var v = 0;
  if (g.area === 'financeira') P.txv().forEach(function (t) { if (t.date >= from && t.date <= to) { if (t.type === 'guardar') v += Number(t.amount); else if (t.type === 'resgatar') v -= Number(t.amount); } });
  else if (g.area === 'academia') v = S.gym.filter(function (x) { return x.status === 'presente' && x.date >= from && x.date <= to; }).length;
  else {
    var days = {}; (g.area === 'agua' ? S.water : S.meals).forEach(function (x) { if (x.date >= from && x.date <= to) days[x.date] = (days[x.date] || 0) + (g.area === 'agua' ? x.ml : Number(x.kcal)); });
    Object.keys(days).forEach(function (d) { if (g.area === 'agua' ? days[d] >= S.prefs.water_goal : (days[d] > 0 && days[d] <= S.prefs.kcal_goal)) v++; });
  }
  return { v: Math.max(0, v), pct: Math.round(Math.max(0, v) / g.target * 100) };
};
P.goalForm = function (g) {
  P.sheet(g ? 'Editar meta' : 'Nova meta', [
    { k: 'title', label: 'Nome da meta', value: g ? g.title : '', req: 1, max: 60, ph: 'Ex.: Treinar 24 vezes' },
    { k: 'area', label: 'Tipo', type: 'select', options: Object.keys(AREAS).map(function (k) { return [k, AREAS[k]]; }), value: g ? g.area : 'academia' },
    { k: 'target', label: 'Quanto (R$ ou nº de vezes)', type: 'number', value: g ? String(g.target) : '', req: 1 },
    { k: 'period', label: 'Período', type: 'select', options: [['mensal', 'Mensal'], ['anual', 'Anual']], value: g ? g.period : 'mensal' }],
    async function (v) {
      var t = P.num(v.target); if (t <= 0) { P.toast('Informe um valor maior que zero.'); throw new Error('x'); }
      var row = { title: v.title, area: v.area, target: t, period: v.period };
      if (g) await P.upd('goals', g, row); else await P.add('goals', row);
    }, { extra: g ? P.delBtn('Excluir esta meta?', function () { return P.del('goals', g); }) : null });
};
function goalsCard() {
  var c = P.card('');
  var tg = h('div', { class: 'seg mini' }, [['pct', '%'], ['qtd', 'Qtd']].map(function (o) { return h('button', { class: 'segb' + (P.st.gmode === o[0] ? ' on' : ''), type: 'button', onclick: function () { P.st.gmode = o[0]; P.renderApp(); } }, o[1]); }));
  c.append(h('div', { class: 'ch' }, h('b', {}, 'Metas'), tg));
  if (!S.goals.length) c.append(h('p', { class: 'empty' }, 'Crie metas de dinheiro, treino, água e alimentação.'));
  if (S.goals.length) c.append(P.pager('goals', S.goals, function (g) {
    var p = P.goalProgress(g), money = g.area === 'financeira';
    return (h('button', { class: 'goal', type: 'button', onclick: function () { P.goalForm(g); } }, h('div', { class: 'ch' }, h('b', {}, g.title), h('span', {}, P.st.gmode === 'pct' ? p.pct + '%' : (money ? P.brl(p.v) + ' / ' + P.brl(g.target) : p.v + '/' + g.target + ' vezes'))), P.bar(p.pct, p.pct >= 100 ? 'green' : ''),
      h('small', { class: 'muted' }, (g.period === 'anual' ? 'Meta do ano' : 'Meta do mês') + ' · ' + AREAS[g.area].split(' (')[0])));
  }, { size: 5 }));
  c.append(h('button', { class: 'btn tonal wide', type: 'button', onclick: function () { P.goalForm(null); } }, P.ico('plus', 18), 'Nova meta'));
  return c;
}

/* ---------- rotina (CRUD) ---------- */
P.routineForm = function (r, after) {
  P.sheet(r ? 'Editar atividade' : 'Nova atividade', [
    { k: 'title', label: 'Atividade', value: r ? r.title : '', req: 1, max: 60, ph: 'Musculação' }, { k: 'note', label: 'Detalhe (opcional)', value: r ? r.note : '', max: 60, ph: 'Treino A – Peito e foco' },
    { k: 'time', label: 'Horário', type: 'time', value: r ? r.time : '07:00', req: 1 }, { k: 'days', label: 'Repetir nos dias', type: 'days', value: r ? r.days : [0, 1, 2, 3, 4, 5, 6] }, { k: 'icon', label: 'Ícone', type: 'icon', value: r ? r.icon : 'check' }],
    async function (v) {
      if (!v.days.length) { P.toast('Escolha ao menos um dia.'); throw new Error('x'); }
      var row = { title: v.title, note: v.note, time: v.time, days: v.days, icon: v.icon };
      if (r) await P.upd('routine', r, row); else await P.add('routine', row);
      P.scheduleNotifs && P.scheduleNotifs(true); if (after) after();
    }, { extra: r ? P.delBtn('Excluir "' + r.title + '" e o histórico dela?', function () { return P.del('routine', r); }) : null });
};
P.routineModal = function () {
  P.panel('Configurações > Rotina', function (paint) {
    var list = S.routine.slice().sort(function (a, b) { return a.time.localeCompare(b.time); });
    return h('div', {}, h('p', { class: 'muted' }, 'Atividades que aparecem na sua rotina diária. Aqui você cria, edita e exclui.'),
      list.length ? P.pager('rot-list', list, function (r) {
        return P.row(r.icon || 'check', r.time + ' · ' + r.title, r.days.length === 7 ? 'Todos os dias' : r.days.map(function (d) { return P.DSH[d]; }).join(', '), function () { P.routineForm(r, paint); });
      }, { size: 7 }) : h('p', { class: 'empty' }, 'Nenhuma atividade ainda.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: function () { P.routineForm(null, paint); } }, P.ico('plus', 18), 'Nova atividade')));
  });
};

/* ---------- contas e salários (CRUD) ---------- */
P.billForm = function (b, after) {
  P.sheet(b ? 'Editar' : 'Nova conta ou salário', [
    { k: 'name', label: 'Nome', value: b ? b.name : '', req: 1, max: 60, ph: 'Aluguel, Salário 1ª quinzena…' },
    { k: 'kind', label: 'Tipo', type: 'select', options: [['conta', 'Conta a pagar'], ['salario', 'Salário / recebimento']], value: b ? b.kind : 'conta' },
    { k: 'amount', label: 'Valor padrão (R$)', type: 'number', value: b ? String(b.amount).replace('.', ',') : '', req: 1, hint: 'Dá para mudar o valor e o dia em cada mês, direto no Início.' },
    { k: 'day', label: 'Dia do mês', type: 'number', value: b ? String(b.day) : '5', req: 1 },
    { k: 'cat', label: 'Categoria', type: 'combo', options: P.catOpts(null, false), value: b && b.category_id ? P.catName(b.category_id) : '', ph: 'Digite ou escolha' },
    { k: 'sm', label: 'Primeiro mês (opcional, AAAA-MM)', value: b && b.start_month || '', ph: '2026-12', hint: 'Para parcelas: em branco = sempre existiu.' },
    { k: 'em', label: 'Último mês (opcional, AAAA-MM)', value: b && b.end_month || '', ph: '2028-11', hint: 'Depois deste mês a conta deixa de aparecer.' },
    { k: 'active', label: 'Situação', type: 'select', options: [['1', 'Ativa (aparece todo mês)'], ['0', 'Pausada']], value: b && !b.active ? '0' : '1' }],
    async function (v) {
      var cid = v.cat_id || null;
      if (!cid && v.cat) { var nm = v.cat.split('→').pop().trim().slice(0, 40), ex = S.cats.find(function (c) { return P.norm(c.name) === P.norm(nm); }); cid = ex ? ex.id : (await P.add('cats', { name: nm, kind: v.kind === 'salario' ? 'receita' : 'despesa' })).id; }
      var row = { name: v.name, kind: v.kind, amount: P.num(v.amount), day: Math.max(1, Math.min(31, parseInt(v.day, 10) || 1)), category_id: cid, active: v.active === '1', start_month: /^\d{4}-\d{2}$/.test(v.sm || '') ? v.sm : null, end_month: /^\d{4}-\d{2}$/.test(v.em || '') ? v.em : null };
      if (b) await P.upd('bills', b, row); else await P.add('bills', row);
      if (after) after();
    }, { extra: b ? P.delBtn('Excluir "' + b.name + '"? O histórico de pagamento dela some, mas os lançamentos ficam.', function () { return P.del('bills', b); }) : null });
};
P.billsModal = function () {
  P.panel('Contas e salários', function (paint) {
    var list = S.bills.slice().sort(function (a, b) { return a.day - b.day; });
    return h('div', {}, h('p', { class: 'muted' }, 'Salários (ex.: 2 vezes por mês) e contas fixas. Valor e dia podem mudar em cada mês.'),
      list.length ? P.pager('bills-list', list, function (b) { return P.row(b.kind === 'salario' ? 'coin' : 'wallet', b.name, 'dia ' + b.day + ' · ' + P.brl(Number(b.amount)) + (b.end_month ? ' · até ' + b.end_month : '') + (b.active ? '' : ' · pausada'), function () { P.billForm(b, paint); }); }, { size: 7 }) : h('p', { class: 'empty' }, 'Nenhuma conta ainda.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: function () { P.billForm(null, paint); } }, P.ico('plus', 18), 'Nova conta ou salário')));
  });
};

/* ---------- categorias ---------- */
P.catForm = function (c, parent, after) {
  var tops = [['', 'Categoria principal']].concat(P.catOpts().filter(function (x) { if (!c) return true; var k = P.cat(x[0]), g = 0; while (k && g++ < 8) { if (k.id === c.id) return false; k = k.parent_id && P.cat(k.parent_id); } return true; }).map(function (x) { return [x[0], 'Dentro de: ' + x[1]]; }));
  P.sheet(c ? 'Editar categoria' : 'Nova categoria', [
    { k: 'name', label: 'Nome', value: c ? c.name : '', req: 1, max: 40 }, { k: 'parent', label: 'Posição', type: 'select', options: tops, value: c ? c.parent_id || '' : parent || '' },
    { k: 'kind', label: 'Tipo', type: 'select', options: [['despesa', 'Despesa'], ['receita', 'Receita']], value: c ? c.kind : 'despesa' }],
    async function (v) {
      var row = { name: v.name, parent_id: v.parent || null, kind: v.kind };
      if (c) await P.upd('cats', c, row); else await P.add('cats', row);
      if (after) after();
    }, { extra: c ? P.delBtn('Excluir "' + c.name + '"? Subcategorias também serão excluídas; os lançamentos ficam sem categoria.', function () { return P.del('cats', c); }) : null });
};
P.catsModal = function () {
  P.panel('Categorias', function (paint) {
    var w = h('div', {}), rows = [];
    w.append(h('p', { class: 'muted' }, 'Categorias com subcategorias (ex.: Alimentação → iFood).'));
    (function walk(pid, d) { P.catKids(pid).forEach(function (c) { rows.push({ c: c, top: d === 0, d: d }); if (d < 5) walk(c.id, d + 1); }); })(null, 0);
    w.append(P.pager('cats-list', rows, function (r) {
      if (r.top) return P.row('tag', r.c.name, r.c.kind === 'receita' ? 'Receita' : 'Despesa', function () { P.catForm(r.c, null, paint); }, h('button', { class: 'ib', type: 'button', 'aria-label': 'Nova subcategoria', onclick: function (e) { e.stopPropagation(); P.catForm(null, r.c.id, paint); } }, P.ico('plus', 16)));
      return h('div', { class: 'sub', style: 'margin-left:' + ((r.d - 1) * 14) + 'px' }, P.row('r', r.c.name, '', function () { P.catForm(r.c, null, paint); }, h('button', { class: 'ib', type: 'button', 'aria-label': 'Nova subcategoria', onclick: function (e) { e.stopPropagation(); P.catForm(null, r.c.id, paint); } }, P.ico('plus', 16))));
    }, { size: 9 }));
    w.append(h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: function () { P.catForm(null, null, paint); } }, P.ico('plus', 18), 'Nova categoria')));
    return w;
  });
};

/* ---------- turnos ---------- */
P.shiftsModal = function () {
  var form = function (s, paint) {
    P.sheet(s ? 'Editar turno' : 'Novo turno', [{ k: 'name', label: 'Nome', value: s ? s.name : '', req: 1, max: 30 }, { k: 'icon', label: 'Ícone', type: 'icon', icons: ['sun', 'sunset', 'moon', 'coffee', 'food', 'apple', 'drop', 'flame', 'heart', 'bolt', 'star', 'bed', 'clock'], value: s ? (s.icon || 'clock') : 'clock' }, { k: 'from', label: 'Começa às', type: 'time', value: s ? s.from_time : '12:00', req: 1, hint: 'O turno vale até o próximo começar. É usado para sugerir o turno ao registrar uma refeição.' }],
      async function (v) { var row = { name: v.name, from_time: v.from, icon: v.icon || 'clock' }; if (s) await P.upd('shifts', s, row); else await P.add('shifts', row); if (paint) paint(); },
      { extra: s ? P.delBtn('Excluir o turno "' + s.name + '"?', function () { return P.del('shifts', s); }) : null });
  };
  P.panel('Turnos das refeições', function (paint) {
    var list = S.shifts.slice().sort(function (a, b) { return a.from_time.localeCompare(b.from_time); });
    return h('div', {}, list.length ? h('div', { class: 'pkglist' }, list.map(function (s) { return P.row(s.icon || 'clock', s.name, 'a partir das ' + s.from_time, function () { form(s, paint); }); })) : h('p', { class: 'empty' }, 'Nenhum turno.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn grad', type: 'button', onclick: function () { form(null, paint); } }, P.ico('plus', 18), 'Novo turno')));
  });
};

/* ---------- pendências a confirmar ---------- */
P.pending = function () { return S.tx.filter(function (t) { return t.status !== 'ok'; }); };
P.pendingModal = function () {
  P.panel('Pendências a confirmar', function (paint) {
    var list = P.pending();
    var w = h('div', {}, h('p', { class: 'muted' }, 'Lançamentos para revisar (conflitos, notificações, IA) e pedidos de exclusão. Exclusões pendentes já ficam fora de todos os relatórios.'));
    if (!list.length) w.append(h('p', { class: 'empty' }, 'Nada pendente.'));
    if (list.length) w.append(P.pager('pend', list, function (t) {
      var del = t.status === 'exclusao_pendente';
      return (h('div', { class: 'pend' }, h('div', { class: 'ch' }, h('b', {}, (del ? 'Excluir: ' : 'Revisar: ') + (t.note || P.catName(t.category_id))), h('span', {}, P.brl(Math.abs(Number(t.amount))))),
        h('small', { class: 'muted' }, t.date.split('-').reverse().join('/') + (t.reason ? ' · ' + t.reason : '') + ' · origem: ' + t.origin),
        h('div', { class: 'actions row' },
          h('button', { class: 'btn grad sm', type: 'button', onclick: async function () { try { if (del) await P.del('tx', t); else await P.upd('tx', t, { status: 'ok' }); paint(); P.renderApp(true); } catch (x) { /* erro já mostrado */ } } }, del ? 'Confirmar exclusão' : 'Confirmar'),
          h('button', { class: 'btn out sm', type: 'button', onclick: async function () { try { await P.upd('tx', t, { status: 'ok' }); paint(); P.renderApp(true); } catch (x) { /* erro já mostrado */ } } }, 'Manter'))));
    }, { size: 5 }));
    return w;
  });
};

/* ---------- notificações ---------- */
var LN = function () { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; };
P.notifOn = function () { try { return localStorage.getItem('pulso_notif') === '1'; } catch (e) { return false; } };
P.notifSupported = function () { return !!LN(); };
P.scheduleNotifs = async function (quiet) {
  var ln = LN(); if (!ln || !P.notifOn()) return false;
  try {
    var perm = await ln.requestPermissions(); if (perm.display !== 'granted') { if (!quiet) P.toast('Permita as notificações nas configurações do celular.'); return false; }
    await ln.registerActionTypes({ types: [{ id: 'ROTINA', actions: [{ id: 'sim', title: 'Sim' }, { id: 'nao', title: 'Não' }] }] });
    var pend = await ln.getPending(); if (pend.notifications.length) await ln.cancel({ notifications: pend.notifications });
    var list = [], id = 1000;
    S.routine.forEach(function (r) { (r.days || []).forEach(function (d) { id++; list.push({ id: id, title: 'PULSO · Rotina: ' + r.title + ' (' + r.time + ')', body: 'Você cumpriu?', actionTypeId: 'ROTINA', extra: { routine: r.id }, schedule: { on: { weekday: d + 1, hour: Number(r.time.slice(0, 2)), minute: Number(r.time.slice(3)) }, allowWhileIdle: true } }); }); });
    list.push({ id: 999, title: 'PULSO · Quanto você gastou hoje?', body: 'Toque para lançar o valor.', extra: { gasto: 1 }, schedule: { on: { hour: 20, minute: 0 }, allowWhileIdle: true } });
    await ln.schedule({ notifications: list }); return true;
  } catch (e) { return false; }
};
/* Respostas Sim/Não das notificações: guardadas primeiro e aplicadas só quando a conta e os dados já carregaram.
   (Antes a resposta era aplicada na hora da abertura do app, antes dos dados chegarem, e se perdia.) */
var ACTS = 'pulso_acts';
function actsGet() { try { return JSON.parse(localStorage.getItem(ACTS) || '[]'); } catch (e) { return []; } }
function actsSet(a) { try { localStorage.setItem(ACTS, JSON.stringify(a)); } catch (e) { /* ok */ } }
P.flushActs = async function () {
  if (P._flushing || !P.dataReady || !P.user) return; P._flushing = true;
  try {
    var list = actsGet(), keep = [], did = 0, failed = 0;
    for (var i = 0; i < list.length; i++) {
      var a = list[i], r = S.routine.find(function (q) { return q.id === a.routine; });
      if (!r) continue; // rotina apagada: descarta
      try { await P.setRoutine(r, a.day, a.done); did++; } catch (e) { failed++; if (Date.now() - a.t < 864e5) keep.push(a); }
    }
    actsSet(keep);
    if (did) { try { P.cacheSave(); } catch (e) { /* ok */ } P.toast(did === 1 ? (list[0].done ? 'Marcado como cumprido.' : 'Marcado como não cumprido.') : did + ' respostas das notificações salvas.'); P.renderApp(true); }
    else if (failed) P.toast('Não consegui salvar sua resposta agora. Vou tentar de novo.');
  } finally { P._flushing = false; }
};
P.notifListen = function () {
  var ln = LN(); if (!ln || P._nl) return; P._nl = 1;
  ln.addListener('localNotificationActionPerformed', function (ev) {
    var x = (ev.notification && ev.notification.extra) || {};
    if (x.routine && (ev.actionId === 'sim' || ev.actionId === 'nao')) {
      var l = actsGet(); l.push({ routine: x.routine, done: ev.actionId === 'sim', day: P.today(), t: Date.now() }); actsSet(l);
      P.flushActs();
    } else if (x.gasto) { P.st.tab = 'fin'; P.closeAll(); P.renderApp(); P.txForm(null, 'despesa'); }
  });
};
P.notifModal = function () {
  P.panel('Notificações', function (paint) {
    var on = P.notifOn(), sup = P.notifSupported();
    return h('div', {}, h('p', { class: 'muted' }, 'Lembretes no horário de cada atividade da rotina, com respostas Sim e Não, e um aviso às 20h: “Quanto você gastou hoje?”.'),
      sup ? h('div', {}, h('p', {}, on ? 'Notificações ligadas.' : 'Notificações desligadas.'),
        h('button', { class: 'btn ' + (on ? 'out' : 'grad') + ' wide', type: 'button', onclick: async function () { try { localStorage.setItem('pulso_notif', on ? '0' : '1'); } catch (e) { /* ok */ } if (!on) { var ok = await P.scheduleNotifs(); if (!ok) { try { localStorage.setItem('pulso_notif', '0'); } catch (e) { /* ok */ } } else P.toast('Lembretes agendados.'); } else { var ln = LN(); try { var p = await ln.getPending(); if (p.notifications.length) await ln.cancel({ notifications: p.notifications }); } catch (e) { /* ok */ } } paint(); } }, on ? 'Desligar' : 'Ligar notificações'))
        : h('p', { class: 'empty' }, 'As notificações funcionam no aplicativo Android instalado (APK). No navegador não estão disponíveis.'));
  });
};

/* ---------- conta ---------- */
P.profilePanel = function () {
  P.panel('Meu perfil', function (paint) {
    var nm = h('input', { type: 'text', maxlength: 40, value: S.prefs.name || '', id: 'pf_name', placeholder: 'Seu nome' });
    var err = h('p', { class: 'err', hidden: true });
    var save = h('button', { class: 'btn grad wide', type: 'button' }, 'Salvar nome');
    save.addEventListener('click', async function () {
      var v = nm.value.trim(); err.hidden = true;
      if (!v) { err.textContent = 'Informe seu nome.'; err.hidden = false; return; }
      save.disabled = true;
      try { await P.run(P.sb.from('pulso_prefs').update({ name: v }).eq('user_id', P.user.id)); S.prefs.name = v; P.toast('Nome atualizado.'); P.renderApp(true); paint(); }
      catch (e) { save.disabled = false; }
    });
    return h('div', {},
      P.card('', h('b', { class: 'cap' }, 'Seus dados'), h('label', { class: 'fld' }, h('span', {}, 'Nome'), nm), err, save,
        h('p', { class: 'muted' }, 'E-mail da conta: ' + ((P.user && P.user.email) || '—'))),
      P.card('', h('b', { class: 'cap' }, 'Sobre'),
        h('p', { class: 'muted' }, 'PULSO · versão ' + ((window.PULSO_CONFIG && window.PULSO_CONFIG.version) || '1.0'))),
      P.card('', h('b', { class: 'cap' }, 'Conta'),
        P.row('out', 'Sair', 'Encerrar sessão neste aparelho', async function () { await P.sb.auth.signOut(); location.reload(); }),
        P.row('trash', 'Apagar meus dados do PULSO', 'Remove tudo do aplicativo', function () { P.wipe(); })));
  });
};
P.profileForm = P.profilePanel;
P.wipe = async function () {
  if (!confirm('Apagar TODOS os seus dados do PULSO (lançamentos, rotina, treinos, refeições, metas…)? Isso não pode ser desfeito.')) return;
  if (!confirm('Tem certeza? Esta é a última confirmação.')) return;
  try {
    var keys = Object.keys(P.TBL);
    for (var i = 0; i < keys.length; i++) await P.run(P.sb.from(P.TBL[keys[i]]).delete().eq('user_id', P.user.id));
    await P.run(P.sb.from('pulso_prefs').delete().eq('user_id', P.user.id));
    P.toast('Dados apagados.'); await P.sb.auth.signOut(); location.reload();
  } catch (x) { /* erro já mostrado */ }
};

/* ---------- tela Outros ---------- */
P.views.outros = function () {
  var root = h('div', { class: 'view' }), pn = P.pending().length;
  root.append(h('h2', { class: 'hello' }, 'Outros'), h('p', { class: 'muted' }, 'Configurações, metas e conexões'));
  root.append(goalsCard());
  root.append(P.card('', h('b', { class: 'cap' }, 'Configurações'),
    P.row('clock', 'Configurações > Rotina', S.routine.length + ' atividades', function () { P.routineModal(); }),
    P.row('wallet', 'Contas e salários', S.bills.length + ' cadastrados', function () { P.billsModal(); }),
    P.row('clock', 'Ciclos de salário (relatórios)', S.cycles.length ? S.cycles.length + ' cadastrados' : 'Nenhum ainda', function () { P.cyclesModal(); }),
    P.row('tag', 'Categorias e subcategorias', S.cats.length + ' categorias', function () { P.catsModal(); }),
    P.row('food', 'Turnos das refeições', S.shifts.map(function (s) { return s.name; }).join(', '), function () { P.shiftsModal(); }),
    P.row('target', 'Metas diárias', P.n0(S.prefs.kcal_goal) + ' kcal · ' + P.n0(S.prefs.water_goal) + ' ml · ' + S.prefs.gym_goal + ' treinos/mês', function () { P.goalNumbers(); }),
    P.row('bell', 'Notificações', P.notifOn() ? 'Ligadas' : 'Desligadas', function () { P.notifModal(); })));
  root.append(P.card('', h('b', { class: 'cap' }, 'Fila de revisão'),
    P.row('shield', 'Pendências a confirmar', pn ? pn + ' aguardando' : 'Nada pendente', function () { P.pendingModal(); }, pn ? h('span', { class: 'badge' }, String(pn)) : null),
    P.row('tasks', 'Tarefas de hoje', S.tasks.filter(function (t) { return t.date === P.today() && !t.done; }).length + ' abertas', function () { P.tasksModal(); })));
  root.append(P.card('', h('b', { class: 'cap' }, 'MCP Universal (IA de chat)'),
    h('div', { class: 'mcp' }, h('span', { class: 'lic' }, P.ico('plug', 18)), h('div', {}, h('b', {}, 'Conectar uma IA'), h('p', { class: 'muted' }, 'Cole só o endereço abaixo como conector personalizado na sua IA (Claude, por exemplo); ela abrirá uma tela para você autorizar com a sua conta PULSO. A IA lança dados, refeições, água e academia; exclusões ficam pendentes para você confirmar.'))),
    P.row('plug', 'Conectar uma IA', 'Endereço do conector e token (opcional)', function () { P.mcpModal(); })));
  return root;
};

P.MCP_URL = 'https://pulso.andersontressoldi7.workers.dev/mcp';
P.mcpModal = function () {
  P.panel('MCP Universal', function (paint) {
    var w = h('div', {}), out = h('div', {});
    w.append(h('p', { class: 'muted' }, 'Na sua IA, adicione um conector personalizado com o endereço abaixo e autorize quando a tela do PULSO abrir. O token é só para clientes que aceitam cabeçalho (Authorization: Bearer). Revogar invalida todos os acessos, inclusive os autorizados por OAuth.'),
      h('b', {}, 'Endereço do servidor'),
      h('div', { class: 'codebox' }, P.MCP_URL),
      h('button', { class: 'btn out wide', type: 'button', onclick: function () { try { navigator.clipboard.writeText(P.MCP_URL); P.toast('Endereço copiado.'); } catch (e) { /* sem clipboard */ } } }, 'Copiar endereço'),
      out,
      h('div', { class: 'actions' },
        h('button', { class: 'btn grad', type: 'button', onclick: async function () {
          try { var t = await P.run(P.sb.rpc('pulso_create_token', { p_label: 'MCP' }));
            out.replaceChildren(h('b', {}, 'Seu token (copie agora)'), h('div', { class: 'codebox' }, t), h('button', { class: 'btn tonal wide', type: 'button', onclick: function () { try { navigator.clipboard.writeText(t); P.toast('Token copiado.'); } catch (e) { /* sem clipboard */ } } }, 'Copiar token'));
          } catch (e) { /* erro já mostrado */ } } }, 'Gerar novo token'),
        h('button', { class: 'btn out', type: 'button', onclick: async function () {
          if (!confirm('Revogar todos os tokens? As IAs conectadas deixam de funcionar.')) return;
          try { await P.run(P.sb.rpc('pulso_revoke_tokens')); out.replaceChildren(h('p', { class: 'muted' }, 'Todos os tokens foram revogados.')); } catch (e) { /* erro já mostrado */ } } }, 'Revogar todos')));
    return w;
  });
};
})();
