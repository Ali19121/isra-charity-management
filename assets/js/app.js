/* app.js - shell, router, UI helpers. */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtPKR = n => (n === null || n === undefined) ? '—' : Number(n).toLocaleString('en-PK', { maximumFractionDigits: 0 });
const icons = () => window.lucide && lucide.createIcons();

const UI = {
  toast(msg, type = 'info') {
    const t = document.createElement('div'); t.className = 'tst ' + (type === 'ok' ? 'ok' : type === 'err' ? 'err' : '');
    t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 4500);
  },
  modal({ title, body, okText = 'Save', cancelText = 'Cancel', onOk, hideFooter = false, wide = false }) {
    const back = document.createElement('div'); back.className = 'modal-back';
    back.innerHTML = `<div class="mdl${wide ? ' wide' : ''}" role="dialog" aria-modal="true"><div class="modal-h"><h3>${esc(title)}</h3>
      <button class="icon-btn" data-x aria-label="Close"><i data-lucide="x"></i></button></div>
      <div class="modal-b">${body}<div class="form-error d-none" data-err></div></div>
      ${hideFooter ? '' : `<div class="modal-f"><button class="btn btn-light" data-x>${esc(cancelText)}</button><button class="btn btn-primary" data-ok>${esc(okText)}</button></div>`}</div>`;
    $('#modalRoot').appendChild(back); icons();
    const api = { el: back, close: () => back.remove(), error(m) { const e = $('[data-err]', back); e.textContent = m; e.classList.remove('d-none'); } };
    back.querySelectorAll('[data-x]').forEach(b => b.onclick = api.close);
    back.addEventListener('mousedown', e => { if (e.target === back) api.close(); });
    const ok = $('[data-ok]', back);
    if (ok && onOk) ok.onclick = async () => {
      ok.disabled = true; $('[data-err]', back).classList.add('d-none');
      try { await onOk(api); } catch (e) { api.error(e.message || 'Error'); } finally { ok.disabled = false; }
    };
    const f = back.querySelector('input,select'); if (f) f.focus();
    return api;
  },
  confirm(message, okText = 'Confirm') {
    return new Promise(res => {
      let done = false;
      const m = UI.modal({ title: 'Please confirm', body: `<p style="margin:0">${esc(message)}</p>`, okText, onOk: a => { done = true; a.close(); res(true); } });
      m.el.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => { if (!done) res(false); }));
    });
  }
};

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', roles: ['Admin', 'Data Entry', 'Accounts', 'Management'], sub: 'Overview of funds and assistance' },
  { id: 'beneficiaries', label: 'Beneficiaries', icon: 'users', roles: ['Admin', 'Data Entry', 'Accounts', 'Management'], sub: 'Registration, records and documents' },
  { id: 'assistance', label: 'Charity Assistance', icon: 'hand-heart', roles: ['Admin', 'Data Entry', 'Accounts', 'Management'], sub: 'Cases, approval and categories' },
  { id: 'funds', label: 'Funds & Allocation', icon: 'wallet', roles: ['Admin', 'Accounts', 'Management'], sub: 'President-approved allocation and fund releases' },
  { id: 'cash', label: 'Cash & Custodians', icon: 'banknote', roles: ['Admin', 'Accounts', 'Management'], sub: 'Custodian balances, advances, returns and reversals' },
  { id: 'vouchers', label: 'Vouchers', icon: 'receipt', roles: ['Admin', 'Data Entry', 'Accounts', 'Management'], sub: 'Supporting vouchers and verification' },
  { id: 'approvals', label: 'Approvals', icon: 'clipboard-check', roles: ['Admin', 'Accounts', 'Management'], sub: 'Pending work and approval history' },
  { id: 'reconcile', label: 'Reconciliation', icon: 'scale', roles: ['Admin', 'Accounts', 'Management'], sub: 'Monthly cash reconciliation and month close' },
  { id: 'reports', label: 'Reports', icon: 'bar-chart-3', roles: ['Admin', 'Accounts', 'Management'], sub: 'Financial and assistance reports' },
  { id: 'users', label: 'User Management', icon: 'user-cog', roles: ['Admin'], sub: 'Create users and manage access' },
  { id: 'audit', label: 'Audit Logs', icon: 'shield-check', roles: ['Admin'], sub: 'Who did what and when, and system errors' },
  { id: 'settings', label: 'Settings', icon: 'settings', roles: ['Admin'], sub: 'System settings, backups and security check' }
];

const App = {
  views: {}, current: null, idleTimer: null,
  register(id, def) { this.views[id] = def; },

  async start() {
    $('#pwToggle').onclick = () => { const i = $('#loginPassword'); i.type = i.type === 'password' ? 'text' : 'password'; };
    $('#loginForm').addEventListener('submit', e => { e.preventDefault(); App.doLogin(); });
    $('#btnLogout').onclick = () => App.logout();
    $('#btnMenu').onclick = () => App.toggleMenu();
    $('#scrim').onclick = () => App.toggleMenu(false);
    $('#btnMyPassword').onclick = () => App.myPassword();
    if (DEMO) $('#demoBanner').classList.remove('d-none');
    const tick = () => { const t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Karachi' });
      $('#hudClock').textContent = 'PKT ' + t; $('#clock').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' }); };
    tick(); setInterval(tick, 30000);
    window.addEventListener('hashchange', () => App.route());
    icons();
    if (Auth.isLoggedIn()) {
      // No separate 'am I still signed in?' round trip: if the session has expired, the first screen request says so and we go to sign-in.
      if (Auth.user()) { App.enter(); return; }
      sessionStorage.clear();
    }
    App.showLogin();
  },

  showLogin(msg) {
    App.stopSync(); API.clear();
    $('#appView').classList.add('d-none'); $('#loginView').classList.remove('d-none');
    if (msg) { const e = $('#loginError'); e.textContent = msg; e.classList.remove('d-none'); }
    clearTimeout(this.idleTimer);
  },

  async doLogin() {
    const email = $('#loginEmail').value.trim(), pw = $('#loginPassword').value, err = $('#loginError'), btn = $('#loginBtn');
    err.classList.add('d-none');
    if (!email || !pw) { err.textContent = 'Please enter email and password.'; err.classList.remove('d-none'); return; }
    btn.disabled = true; $('.btn-label', btn).textContent = 'Signing in'; $('.spinner', btn).classList.remove('d-none');
    try { await Auth.login(email, pw); $('#loginPassword').value = ''; App.enter(); }
    catch (e) { err.textContent = e.message || 'Login failed.'; err.classList.remove('d-none'); }
    finally { btn.disabled = false; $('.btn-label', btn).textContent = 'Sign in'; $('.spinner', btn).classList.add('d-none'); }
  },

  enter() {
    const u = Auth.user();
    $('#loginView').classList.add('d-none'); $('#appView').classList.remove('d-none'); $('#appView').classList.add('focus-in');
    $('#meName').textContent = u.Full_Name; $('#meRole').textContent = u.Role; $('#meAvatar').textContent = (u.Full_Name || '?').trim()[0].toUpperCase();
    $('#btnMyPassword').classList.toggle('d-none', u.Role !== 'Admin');
    $('#nav').innerHTML = NAV.filter(n => n.roles.includes(u.Role)).map(n =>
      `<a class="nav-item" href="#/${n.id}" data-id="${n.id}"><i data-lucide="${n.icon}"></i><span>${esc(n.label)}</span>${n.soon ? `<span class="soon">PHASE ${n.soon}</span>` : ''}</a>`).join('');
    icons(); App.armIdle(); App.startSync();
    ['click', 'keydown', 'mousemove', 'touchstart'].forEach(ev => document.addEventListener(ev, App.armIdle, { passive: true }));
    if (!location.hash) location.hash = '#/dashboard'; else App.route();
  },

  // ---------- live updates: ask the server every few seconds whether anything changed ----------
  lastV: null, lastA: null, syncTimer: null, polling: false,
  startSync() {
    App.stopSync(); API.onTiming = (ms, srv) => { const c = $('#perfChip'); if (c) { c.textContent = '\u26A1 ' + ms + ' ms'; c.title = 'Last request: ' + ms + ' ms in total, ' + (srv ?? '?') + ' ms of that on the server'; } };
    App.syncTimer = setInterval(App.poll, 8000);
    document.addEventListener('visibilitychange', App.onVisible);
    setTimeout(App.prefetch, 1500);
  },
  stopSync() { clearInterval(App.syncTimer); App.syncTimer = null; App.lastV = App.lastA = null; document.removeEventListener('visibilitychange', App.onVisible); },
  onVisible() { if (!document.hidden) App.poll(); },
  async poll() {
    if (!Auth.isLoggedIn() || document.hidden || App.polling) return;
    App.polling = true; const dot = $('#liveDot');
    try {
      const s = await API.version();
      if (App.lastV === null) { App.lastV = s.v; App.lastA = s.a; }
      else if (s.v !== App.lastV) { App.lastV = s.v; App.lastA = s.a; API.clear(); App.refreshView(); if (dot) { dot.classList.add('flash'); setTimeout(() => dot.classList.remove('flash'), 900); } }
      else if (s.a !== App.lastA) { App.lastA = s.a; API.clear('audit.list'); API.clear('errors.list'); if (App.current === 'audit') App.refreshView(); }
      if (dot) dot.className = 'live';
    } catch (e) {
      if (e.code === 'UNAUTHORIZED') App.logout('Your session has expired. Please sign in again.');
      else if (dot) dot.className = 'live off';
    } finally { App.polling = false; }
  },
  refreshView() { const d = App.views[App.current]; if (d && d.refresh) { try { Promise.resolve(d.refresh()).catch(() => {}); } catch (e) { /* ignore */ } } },
  /** Quietly load the screens people open next, so they appear instantly. Same request shapes the screens use. */
  async prefetch() {
    if (DEMO || !Auth.isLoggedIn()) return;
    const u = Auth.user(), money = ['Admin', 'Accounts', 'Management'].includes(u.Role);
    const jobs = [['dashboard.summary', { month: '', categoryId: '', status: '' }], ['beneficiaries.list', { q: '', province: '', district: '', status: '', page: 1, pageSize: 25 }],
      ['categories.list', {}], ['assistance.list', { q: '', status: '', categoryId: '', month: '', page: 1, pageSize: 25 }]];
    if (money) jobs.push(['cash.balances', {}], ['cash.list', { q: '', type: '', status: '', month: '', page: 1, pageSize: 25 }], ['funds.list', {}], ['approvals.queue', {}]);
    jobs.push(['vouchers.awaiting', {}]);
    for (const [a, p] of jobs) { if (!Auth.isLoggedIn()) return; try { await API.call(a, p); } catch (e) { /* not allowed or not needed: ignore */ } }
  },

  armIdle() {
    clearTimeout(App.idleTimer);
    if (!Auth.isLoggedIn()) return;
    App.idleTimer = setTimeout(() => App.logout('Signed out due to inactivity.'), Auth.timeoutMinutes() * 60000);
  },

  async logout(msg) { await Auth.logout(); location.hash = ''; App.showLogin(msg); },

  toggleMenu(force) {
    const s = $('#sidebar'), open = force === undefined ? !s.classList.contains('open') : force;
    s.classList.toggle('open', open); $('#scrim').classList.toggle('show', open);
  },

  async route() {
    if (!Auth.isLoggedIn()) return;
    const id = (location.hash.replace('#/', '') || 'dashboard').split('?')[0];
    const u = Auth.user(), nav = NAV.find(n => n.id === id && n.roles.includes(u.Role)) || NAV[0];
    document.querySelectorAll('.nav-item').forEach(a => a.classList.toggle('active', a.dataset.id === nav.id));
    $('#pageTitle').textContent = nav.label; $('#pageSub').textContent = nav.sub || '';
    App.toggleMenu(false);
    const v = $('#view'); v.classList.remove('focus-in'); void v.offsetWidth; v.classList.add('focus-in');
    if (App.current && App.views[App.current] && App.views[App.current].destroy) App.views[App.current].destroy();
    App.current = nav.id;
    const now = Date.now(); App.rapidUntil = (now - (App.lastNavAt || 0) < 2500) ? now + 4000 : (App.rapidUntil || 0); App.lastNavAt = now;   // tapping through screens quickly?
    const def = App.views[nav.id], my = (App.navSeq = (App.navSeq || 0) + 1);
    if (def) {
      // every visit gets its OWN container: a slow, older screen can no longer paint over the screen you moved to
      const holder = document.createElement('div'); v.replaceChildren(holder);
      try { await def.render(holder); } catch (e) { if (my === App.navSeq) App.handleError(e, holder); }      // errors from a screen you already left are ignored
    }
    else v.innerHTML = `<div class="card soon-card"><div class="big"><i data-lucide="${nav.icon}"></i></div><h3 style="font-size:20px;color:var(--navy)">${esc(nav.label)}</h3>
      <p class="muted">This module is built in <b>Phase ${nav.soon}</b>.</p>${nav.todo ? '<ul>' + nav.todo.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>' : ''}</div>`;
    icons(); window.scrollTo({ top: 0 });
  },

  handleError(e, container) {
    if (e instanceof TypeError && Date.now() < (App.rapidUntil || 0)) { console.warn('Ignored: a screen you already left finished loading.', e.message); return; }
    if (e.code === 'UNAUTHORIZED') { App.logout('Your session has expired. Please sign in again.'); return; }
    if (container) container.innerHTML = `<div class="card"><div class="form-error">${esc(e.message || 'Something went wrong.')}</div></div>`;
    else UI.toast(e.message || 'Something went wrong.', 'err');
  },

  // Admin: change own password with a code sent to the Admin's Gmail
  myPassword() {
    const m = UI.modal({ title: 'Change my password', okText: 'Change password', body: `
      <p class="muted" style="font-size:13px;margin-top:0">A 6-digit code will be sent to your Gmail address.</p>
      <button class="btn btn-light" id="btnSendCode" type="button"><i data-lucide="mail"></i> Send code</button>
      <div id="codeStep" class="d-none" style="margin-top:14px">
        <label class="fld"><span>Code from Gmail</span><input id="pwCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>
        <label class="fld"><span>New password (min 10 characters, letters + numbers)</span><input id="pwNew" type="password" autocomplete="new-password"></label>
      </div>`,
      onOk: async api => {
        if ($('#codeStep').classList.contains('d-none')) throw new Error('Click "Send code" first.');
        await API.call('changeOwnPassword', { code: $('#pwCode').value.trim(), newPassword: $('#pwNew').value });
        api.close(); UI.toast('Password changed. Please sign in again.', 'ok'); App.logout();
      } });
    $('#btnSendCode', m.el).onclick = async e => {
      e.currentTarget.disabled = true;
      try { const r = await API.call('requestPasswordCode'); UI.toast('Code sent to ' + r.sentTo, 'ok'); $('#codeStep', m.el).classList.remove('d-none'); $('#pwCode', m.el).focus(); }
      catch (err) { m.error(err.message); e.currentTarget.disabled = false; }
    };
  }
};
