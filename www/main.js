(function () {
'use strict';
var P = window.P, h = P.h, $ = P.$;
var cfg = window.PULSO_CONFIG || {};
var TABS = [['inicio', 'Início', 'home'], ['fin', 'Financeiro', 'wallet'], ['gym', 'Academia', 'gym'], ['food', 'Alimentação', 'food'], ['outros', 'Outros', 'grid']];

P.renderApp = function (keepSheets) {
  if (!P.S.prefs) return;
  var app = $('#app'); app.hidden = false; $('#auth').hidden = true;
  var st = P.st, nav = [], side = [];
  var pn = P.pending().length;
  TABS.forEach(function (t) {
    var on = st.tab === t[0], go = function () { st.tab = t[0]; P.closeAll(); P.renderApp(); window.scrollTo(0, 0); P.refreshTab(t[0]); };
    nav.push(h('button', { class: 'nb' + (on ? ' on' : ''), type: 'button', onclick: go }, P.ico(t[2], 22), h('span', {}, t[1])));
    side.push(h('button', { class: 'sb' + (on ? ' on' : ''), type: 'button', onclick: go }, P.ico(t[2], 20), t[1]));
  });
  var top = h('header', { class: 'top' }, h('div', { class: 'brand' }, P.pulseLogo(28, 'h'), h('b', {}, 'PULSO')),
    h('div', { class: 'tr' }, h('button', { class: 'ib', type: 'button', 'aria-label': 'Pendências', onclick: function () { P.pendingModal(); } }, P.ico('bell', 20), pn ? h('i', { class: 'dot' }) : null),
      h('button', { class: 'avatar', type: 'button', 'aria-label': 'Meu perfil', onclick: function () { P.profilePanel(); } }, ((P.S.prefs.name || '?').charAt(0) || '?').toUpperCase())));
  var main = h('main', { class: 'main' }, P.views[st.tab]());
  var fab = h('button', { class: 'fab', type: 'button', 'aria-label': 'Tarefas de hoje', onclick: function () { P.tasksModal(); } }, P.ico('tasks', 18), h('span', {}, 'Tarefas'));
  var openN = P.S.tasks.filter(function (t) { return t.date === P.today() && !t.done; }).length;
  if (openN) fab.append(h('i', { class: 'fn' }, String(openN)));
  var y = window.scrollY;
  app.replaceChildren(h('aside', { class: 'side' }, h('div', { class: 'brand' }, P.pulseLogo(32, 's'), h('b', {}, 'PULSO')), side, h('div', { class: 'sidefoot muted' }, P.S.prefs.name)),
    h('div', { class: 'col' }, top, main, fab), h('nav', { class: 'bnav' }, nav));
  if (!keepSheets) window.scrollTo(0, y);
};

/* ---------- login ---------- */
function authView() {
  $('#splash').hidden = true; $('#app').hidden = true; var a = $('#auth'); a.hidden = false;
  var mode = 'in', msg = h('p', { class: 'err', hidden: true }), paint = function () {
    var email = h('input', { type: 'email', placeholder: 'seu@email.com', autocomplete: 'email', id: 'a_email' }), pass = h('input', { type: 'password', placeholder: mode === 'in' ? 'Sua senha' : 'Crie uma senha forte', autocomplete: mode === 'in' ? 'current-password' : 'new-password', id: 'a_pass' });
    var name = h('input', { type: 'text', placeholder: 'Seu nome', id: 'a_name', autocomplete: 'name' }), pass2 = h('input', { type: 'password', placeholder: 'Repita a senha', id: 'a_pass2', autocomplete: 'new-password' });
    var agree = h('input', { type: 'checkbox', id: 'a_agree' });
    var go = h('button', { class: 'btn grad wide', type: 'button' }, mode === 'in' ? 'Entrar' : 'Cadastrar');
    go.addEventListener('click', async function () {
      msg.hidden = true; var say = function (t, ok) { msg.textContent = t; msg.className = ok ? 'ok' : 'err'; msg.hidden = false; };
      var em = email.value.trim(), pw = pass.value;
      if (!em || !pw) return say('Preencha e-mail e senha.');
      go.disabled = true;
      try {
        if (mode === 'in') {
          var r = await P.sb.auth.signInWithPassword({ email: em, password: pw });
          if (r.error) return say(/invalid/i.test(r.error.message) ? 'E-mail ou senha incorretos.' : 'Erro: ' + r.error.message);
          await boot();
        } else {
          if (!name.value.trim()) return say('Informe seu nome.');
          if (pw.length < 6) return say('A senha precisa de pelo menos 6 caracteres.');
          if (pw !== pass2.value) return say('As senhas não conferem.');
          if (!agree.checked) return say('Aceite os termos e a política de privacidade.');
          var s = await P.sb.auth.signUp({ email: em, password: pw, options: { data: { name: name.value.trim() } } });
          if (s.error) return say(/registered|already/i.test(s.error.message) ? 'Este e-mail já tem cadastro. Use Entrar.' : 'Erro: ' + s.error.message);
          if (s.data && s.data.session) await boot(); else say('Conta criada! Confirme o e-mail que enviamos e depois entre.', true);
        }
      } catch (e) { say('Sem conexão. Tente de novo.'); } finally { go.disabled = false; }
    });
    var forgot = h('button', { class: 'lnk', type: 'button', onclick: async function () {
      var em = email.value.trim(); if (!em) { msg.textContent = 'Digite seu e-mail acima e toque de novo.'; msg.className = 'err'; msg.hidden = false; return; }
      var r = await P.sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
      msg.textContent = r.error ? 'Erro: ' + r.error.message : 'Enviamos um link para redefinir a senha, se o e-mail existir.'; msg.className = r.error ? 'err' : 'ok'; msg.hidden = false;
    } }, 'Esqueci minha senha');
    a.replaceChildren(h('div', { class: 'authwrap' }, P.pulseLogo(150, 'a', 'big'), h('h1', {}, 'PULSO'), h('p', { class: 'muted' }, 'Gestão para vida pessoal, rotina e finanças'),
      h('h2', {}, mode === 'in' ? 'Entre na sua conta' : 'Crie sua conta'), h('p', { class: 'muted' }, mode === 'in' ? 'Que bom ter você de volta.' : 'Preencha os dados para começar.'),
      h('div', { class: 'card' }, h('div', { class: 'seg' }, h('button', { class: 'segb' + (mode === 'in' ? ' on' : ''), type: 'button', onclick: function () { mode = 'in'; msg.hidden = true; paint(); } }, 'Entrar'), h('button', { class: 'segb' + (mode === 'up' ? ' on' : ''), type: 'button', onclick: function () { mode = 'up'; msg.hidden = true; paint(); } }, 'Criar conta')),
        mode === 'up' ? h('label', { class: 'fld' }, h('span', {}, 'Nome completo'), name) : null, h('label', { class: 'fld' }, h('span', {}, 'E-mail'), email), h('label', { class: 'fld' }, h('span', {}, 'Senha'), pass),
        mode === 'up' ? h('label', { class: 'fld' }, h('span', {}, 'Confirmar senha'), pass2) : null,
        mode === 'up' ? h('label', { class: 'agree' }, agree, h('span', {}, 'Concordo com os termos e a política de privacidade')) : null, msg, go, mode === 'in' ? forgot : null),
      h('p', { class: 'muted small' }, 'Seus dados ficam protegidos e só você acessa.')));
  };
  paint();
}

/* ---------- inicialização ---------- */
async function boot() {
  var s = await P.sb.auth.getSession(); P.user = s.data.session && s.data.session.user;
  if (!P.user) return authView();
  $('#splash').hidden = false;
  try {
    var cached = P.cacheLoad();
    if (cached) { P.notifListen(); $('#splash').hidden = true; P.renderApp(); P.load().then(function () { P.dataReady = true; P.flushActs(); P.cacheSave(); if (!P.st.tab || !document.querySelector('.sheet')) P.renderApp(true); if (P.notifOn()) P.scheduleNotifs(true); }).catch(function () { /* offline: segue com o cache */ }); return; }
    await P.load();
    if (!P.S.prefs) { await P.seed(); await P.load(); }
    P.cacheSave(); P.dataReady = true;
    P.notifListen(); if (P.notifOn()) P.scheduleNotifs(true);
    $('#splash').hidden = true; P.renderApp(); P.flushActs();
  } catch (e) { $('#splash').hidden = true; P.toast(P.errText(e && e.message)); authView(); }
}
function init() {
  if (!window.supabase || !cfg.SUPABASE_URL) { $('#splash').hidden = true; $('#auth').hidden = false; $('#auth').textContent = 'Falta configurar o Supabase em config.js.'; return; }
  P.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  P.sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') { P.cacheClear(); authView(); } });
  boot();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () { /* sem offline */ });
}
window.addEventListener('unhandledrejection', function (e) { var r = e.reason; if (r && r.message && r.message !== 'x') console.warn(r); });
window.addEventListener('error', function (e) { console.warn(e.message); });


/* mede o menu inferior para posicionar o botão flutuante acima dele */
(function () {
  function fit() { var n = document.querySelector('.bnav'); if (!n) return; var r = n.getBoundingClientRect(); var h = Math.max(0, window.innerHeight - r.top); if (h > 20 && h < 240) document.documentElement.style.setProperty('--navh', Math.round(h) + 'px'); }
  window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit);
  setInterval(fit, 1000); document.addEventListener('DOMContentLoaded', function () { setTimeout(fit, 300); });
})();

/* ---------- puxar para atualizar ---------- */
(function () {
  var y0 = null, dy = 0, busy = false, el = null, TH = 70;
  function ind() { if (!el) { el = document.createElement('div'); el.className = 'ptr'; el.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>'; document.body.append(el); } return el; }
  function reset() { var e = ind(); e.style.transition = 'transform .2s,opacity .2s'; e.style.transform = 'translateY(-60px)'; e.style.opacity = '0'; e.classList.remove('spin'); }
  document.addEventListener('touchstart', function (e) {
    if (busy || e.touches.length !== 1 || (window.scrollY || document.documentElement.scrollTop) > 0 || document.querySelector('.sheet-bg')) { y0 = null; return; }
    var t = e.target; while (t && t !== document.body) { if (t.scrollTop > 0) { y0 = null; return; } t = t.parentElement; }
    y0 = e.touches[0].clientY; dy = 0;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (y0 === null || busy) return; dy = e.touches[0].clientY - y0;
    if (dy <= 0) { reset(); return; }
    var e2 = ind(), p = Math.min(dy * 0.5, 90); e2.style.transition = 'none'; e2.style.opacity = String(Math.min(1, p / 40)); e2.style.transform = 'translateY(' + (p - 20) + 'px) rotate(' + (p * 4) + 'deg)';
  }, { passive: true });
  document.addEventListener('touchend', async function () {
    if (y0 === null || busy) return; var go = dy * 0.5 >= TH * 0.6; y0 = null;
    if (!go) { reset(); return; }
    busy = true; var e = ind(); e.style.transition = 'transform .15s'; e.style.transform = 'translateY(60px)'; e.style.opacity = '1'; e.classList.add('spin');
    try { await P.load(); P.cacheSave(); if (!document.querySelector('.sheet-bg')) P.renderApp(true); P.toast('Atualizado.'); }
    catch (x) { P.toast('Sem conexão. Tente de novo.'); }
    busy = false; reset();
  }, { passive: true });
})();
document.addEventListener('DOMContentLoaded', init);
})();
