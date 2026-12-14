/* theme.js - Islamic theme behaviour (loaded after all screens, before boot.js).
   Adds: hanging lanterns/stars, start-up screen, top progress bar, phone bottom bar, tables-as-cards labels, ripple, in-app file viewer.
   It only decorates: no business rule lives here. */
(() => {
  const q = (s, r = document) => r.querySelector(s), qa = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------------- ornaments ----------------
  function hang(kind, x, w, len, t, d, cls) {
    const el = document.createElement('div');
    el.className = 'hang ' + kind + (cls ? ' ' + cls : '');
    el.style.cssText = `left:${x};--w0:${w}px;--len0:${len}px;--t:${t}s;--d:${d}s`;
    el.innerHTML = '<i class="chain"></i>' + (kind === 'lantern'
      ? '<span class="glow"></span><img src="assets/images/lantern.svg" alt="" draggable="false">'
      : `<img src="assets/images/${kind}-gold.svg" alt="" draggable="false">`);
    return el;
  }
  const LOGIN = [   // kind, left, width, chain, sway seconds, delay, extra class
    ['lantern', '5%', 104, 150, 7.5, -1], ['lantern', '15%', 66, 70, 6.2, -3, 'hide-m'], ['lantern', '95%', 104, 150, 7.5, -2], ['lantern', '85%', 66, 70, 6.2, -4, 'hide-m'],
    ['star', '2%', 16, 110, 4, -1], ['crescent', '9.5%', 22, 60, 5, -2], ['star', '12%', 14, 150, 3.6, -.5], ['star', '24%', 12, 56, 4.4, -2, 'hide-m'],
    ['star', '98%', 16, 110, 4, -2], ['crescent', '90.5%', 22, 60, 5, -1], ['star', '88%', 14, 150, 3.6, -1.5], ['star', '76%', 12, 56, 4.4, -3, 'hide-m']];
  const BAR = [['lantern', '56%', 30, 6, 6, -1], ['star', '62%', 11, 14, 3.4, -.5], ['crescent', '65%', 15, 6, 4.5, -2], ['lantern', '71%', 24, 4, 6.8, -3]];
  const fill = (box, list) => { if (!box || box.dataset.done) return; list.forEach(a => box.appendChild(hang(...a))); box.dataset.done = 1; };
  fill(q('#loginDeco'), LOGIN);

  // ---------------- start-up screen ----------------
  const hideSplash = () => { const s = q('#splash'); if (!s) return; s.classList.add('hide'); setTimeout(() => s.remove(), 800); };
  document.addEventListener('DOMContentLoaded', () => setTimeout(hideSplash, 650));
  setTimeout(hideSplash, 4500);

  // ---------------- speed helpers ----------------
  if ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2) document.body.classList.add('lite');
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('paused', document.hidden));   // nothing animates in a hidden tab

  // top progress bar while the server is working (background "has anything changed?" checks are quiet)
  let busy = 0; const setBusy = d => { busy = Math.max(0, busy + d); document.body.classList.toggle('busy', busy > 0); };
  if (typeof API !== 'undefined') {
    const post = API._post.bind(API);
    API._post = async function (body, quiet) { if (!quiet) setBusy(1); try { return await post(body, quiet); } finally { if (!quiet) setBusy(-1); } };
    if (typeof DEMO !== 'undefined' && DEMO) { const h = DemoData.handle.bind(DemoData); DemoData.handle = async (a, p) => { setBusy(1); try { return await h(a, p); } finally { setBusy(-1); } }; }
  }

  // ---------------- phone bottom bar ----------------
  const PRI = ['dashboard', 'assistance', 'cash', 'vouchers', 'beneficiaries', 'funds', 'approvals', 'reports'];
  const SHORT = { dashboard: 'Home', assistance: 'Cases', cash: 'Cash', vouchers: 'Vouchers', beneficiaries: 'People', funds: 'Funds', approvals: 'Approvals', reports: 'Reports' };
  const curId = () => (location.hash.replace('#/', '') || 'dashboard').split('?')[0];
  function markNav() {
    const id = curId(), links = qa('#bottomNav .bn-item[data-id]'), hit = links.some(a => a.dataset.id === id);
    links.forEach(a => a.classList.toggle('active', a.dataset.id === id));
    const more = q('#bnMore'); if (more) more.classList.toggle('active', !hit);
  }
  function removeBar() { const b = q('#bottomNav'); if (b) b.remove(); }
  function buildBar() {
    removeBar(); const u = Auth.user(); if (!u) return;
    const allowed = NAV.filter(n => n.roles.includes(u.Role)), pick = PRI.map(id => allowed.find(n => n.id === id)).filter(Boolean).slice(0, 4);
    const nav = document.createElement('nav'); nav.id = 'bottomNav'; nav.setAttribute('aria-label', 'Main menu');
    nav.innerHTML = pick.map(n => `<a class="bn-item" href="#/${n.id}" data-id="${n.id}"><i data-lucide="${n.icon}"></i><span>${esc(SHORT[n.id] || n.label)}</span></a>`).join('')
      + '<button class="bn-item" type="button" id="bnMore" aria-label="More"><i data-lucide="layout-grid"></i><span>More</span></button>';
    document.body.appendChild(nav); q('#bnMore').onclick = () => App.toggleMenu(); icons(); markNav();
  }

  // ---------------- tables as cards on phones: give every cell its column name ----------------
  let raf = 0;
  function labelTables() {
    qa('#view table.tbl').forEach(t => {
      const heads = qa('thead th', t).map(th => th.textContent.trim());
      qa('tbody tr', t).forEach(tr => { if (tr.dataset.lab) return; tr.dataset.lab = 1; if (tr.children.length === heads.length) [...tr.children].forEach((td, i) => td.setAttribute('data-label', heads[i])); });
    });
  }
  const view = q('#view'); if (view) new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(labelTables); }).observe(view, { childList: true, subtree: true });

  // ---------------- hook into the app (decoration only) ----------------
  const _enter = App.enter.bind(App), _route = App.route.bind(App), _login = App.showLogin.bind(App);
  App.enter = function () {
    _enter(); document.body.classList.remove('login-mode');
    const tb = q('.topbar'); if (tb && !q('.topbar > .deco')) { const d = document.createElement('div'); d.className = 'deco'; tb.prepend(d); fill(d, BAR); }
    buildBar();
  };
  App.route = async function () { markNav(); const r = await _route(); markNav(); labelTables(); return r; };
  App.showLogin = function (m) { _login(m); removeBar(); document.body.classList.add('login-mode'); };

  // ---------------- touch ripple ----------------
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.btn,.tab,.bn-item,.icon-btn'); if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 1.6, sp = document.createElement('span');
    sp.className = 'ripple'; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.appendChild(sp); setTimeout(() => sp.remove(), 650);
  }, { passive: true });

  // ---------------- open documents INSIDE the app (pop-up windows are blocked on phones and in the APK) ----------------
  UI.viewFile = function (d) {
    const bytes = Uint8Array.from(atob(d.base64), c => c.charCodeAt(0)), url = URL.createObjectURL(new Blob([bytes], { type: d.mimeType }));
    const img = String(d.mimeType).startsWith('image/');
    const m = UI.modal({ title: d.name, wide: true, hideFooter: true, body:
      `<div class="viewer">${img ? `<img src="${url}" alt="">` : `<iframe src="${url}" title="Document"></iframe>`}</div>
       <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px"><a class="btn btn-primary" href="${url}" download="${esc(d.name)}"><i data-lucide="download"></i> Download</a>
       ${img ? '' : '<span class="viewer-note">If the PDF does not show on your phone, use Download.</span>'}</div>` });
    icons(); const old = m.close; m.close = () => { old(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
    m.el.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', () => setTimeout(() => URL.revokeObjectURL(url), 1000)));
    return m;
  };
})();
