/* audit.js - Phase 10: Audit Logs (who did what and when) and the system error log. Admin only. */
App.register('audit', (() => {
  let tab = 'audit', state, data, timer;
  const pretty = v => { if (!v) return '(empty)'; try { return JSON.stringify(JSON.parse(v), null, 2); } catch (e) { return String(v); } };
  async function load() {
    const b = $('#aBody'); b.style.opacity = .5;
    try { data = await API.call('audit.list', state); draw(); } catch (e) { App.handleError(e, null); } finally { b.style.opacity = 1; }
  }
  function draw() {
    const d = data, pages = Math.max(1, Math.ceil(d.total / d.pageSize));
    if (!$('#aMod').dataset.f) { $('#aMod').innerHTML = '<option value="">All modules</option>' + d.modules.map(m => `<option>${esc(m)}</option>`).join(''); $('#aAct').innerHTML = '<option value="">All actions</option>' + d.actions.map(m => `<option>${esc(m)}</option>`).join(''); $('#aMod').dataset.f = 1; }
    $('#aBody').innerHTML = d.rows.map((r, i) => `<tr><td>${esc(r.Timestamp)}</td><td>${esc(r.User_ID)}</td><td><span class="badge b-role">${esc(r.Action)}</span></td><td>${esc(r.Module)}</td><td>${esc(r.Record_ID)}</td>
      <td>${r.Old_Value || r.New_Value ? `<button class="btn btn-light btn-sm" data-i="${i}">Details</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No records</td></tr>';
    $('#aPager').innerHTML = `<span>${d.total} record(s), page ${d.page} of ${pages}</span><span><button class="btn btn-light btn-sm" id="pPrev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><button class="btn btn-light btn-sm" id="pNext" ${d.page >= pages ? 'disabled' : ''}>Next</button></span>`;
    $('#pPrev').onclick = () => { state.page--; load(); }; $('#pNext').onclick = () => { state.page++; load(); };
  }
  async function loadErrors() {
    try { const e = await API.call('errors.list');
      $('#eBody').innerHTML = e.map(r => `<tr><td>${esc(r.Timestamp)}</td><td><b>${esc(r.Error_ID)}</b></td><td>${esc(r.Function_Name)}</td><td>${esc(r.User_ID)}</td><td style="white-space:normal;max-width:420px">${esc(r.Error_Message)}</td></tr>`).join('')
        || '<tr><td colspan="5" class="empty"><i data-lucide="check-circle-2"></i> No system errors recorded</td></tr>'; icons();
    } catch (err) { App.handleError(err, null); }
  }
  function show() {
    $('#paneA').classList.toggle('d-none', tab !== 'audit'); $('#paneE').classList.toggle('d-none', tab !== 'err');
    document.querySelectorAll('#tabsA .tab').forEach(b => b.classList.toggle('active', b.dataset.t === tab));
    tab === 'audit' ? load() : loadErrors();
  }
  return {
    async render(v) {
      tab = 'audit'; state = { q: '', module: '', action: '', from: '', to: '', page: 1, pageSize: 50 };
      v.innerHTML = `<div class="tabs" id="tabsA"><button class="tab active" data-t="audit">Audit trail</button><button class="tab" data-t="err">System errors</button></div>
        <div id="paneA"><div class="filters"><div class="searchbar"><i data-lucide="search"></i><input id="aQ" placeholder="Search user, record ID or text" autocomplete="off"></div>
          <label class="fld"><span>Module</span><select id="aMod"><option value="">All modules</option></select></label><label class="fld"><span>Action</span><select id="aAct"><option value="">All actions</option></select></label>
          <label class="fld"><span>From</span><input type="date" id="aFrom"></label><label class="fld"><span>To</span><input type="date" id="aTo"></label></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>When</th><th>User</th><th>Action</th><th>Module</th><th>Record</th><th></th></tr></thead><tbody id="aBody"><tr><td colspan="6"><div class="skeleton" style="height:90px"></div></td></tr></tbody></table></div><div class="pager" id="aPager"></div></div>
        <div id="paneE" class="d-none"><p class="muted" style="font-size:13px">Technical problems are recorded here. Users only ever see a reference number (Error ID).</p>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>When</th><th>Error ID</th><th>Where</th><th>User</th><th>Message</th></tr></thead><tbody id="eBody"></tbody></table></div></div>`;
      icons();
      $('#tabsA').onclick = e => { const b = e.target.closest('.tab'); if (b) { tab = b.dataset.t; show(); } };
      const apply = () => { state.q = $('#aQ').value; state.module = $('#aMod').value; state.action = $('#aAct').value; state.from = $('#aFrom').value; state.to = $('#aTo').value; state.page = 1; load(); };
      $('#aQ').oninput = () => { clearTimeout(timer); timer = setTimeout(apply, 350); }; ['#aMod', '#aAct', '#aFrom', '#aTo'].forEach(s => $(s).onchange = apply);
      $('#aBody').onclick = e => { const b = e.target.closest('button[data-i]'); if (!b) return; const r = data.rows[Number(b.dataset.i)];
        UI.modal({ title: r.Action + ' · ' + r.Record_ID, wide: true, hideFooter: true, body: `<p class="muted" style="margin-top:0">${esc(r.Timestamp)} by ${esc(r.User_ID)}</p><div class="sec-title" style="margin-top:0">Before</div><pre class="json">${esc(pretty(r.Old_Value))}</pre><div class="sec-title">After</div><pre class="json">${esc(pretty(r.New_Value))}</pre><p class="muted" style="font-size:12px">Passwords, hashes and tokens are never stored in the audit log.</p>` }); };
      await load();
    },
    refresh() { return tab === 'audit' ? load() : loadErrors(); },
    destroy() { clearTimeout(timer); }
  };
})());
