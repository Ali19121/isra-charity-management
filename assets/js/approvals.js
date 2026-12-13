/* approvals.js - Phase 8: everything waiting for a decision + the approval history. */
App.register('approvals', (() => {
  let state, data, timer;
  const go = h => { location.hash = '#/' + h; };
  const sCls = s => ({ Approved: 'b-ok', Verified: 'b-ok', Rejected: 'b-lock', Pending: 'b-warn' }[s] || 'b-off');
  const age = d => `<span class="badge ${d > 14 ? 'b-lock' : d > 7 ? 'b-warn' : 'b-off'}">${d} day${d === 1 ? '' : 's'}</span>`;
  const card = (title, sub, ico, n, rows, row, link, btn) => `<div class="card qcard ${n ? 'has' : ''}">
    <div class="qcard-h"><span class="ico"><i data-lucide="${ico}"></i></span><span class="t"><b>${title}</b><small>${sub}</small></span><span class="qcount">${n}</span></div>
    <div class="qlist">${rows.length ? rows.map(r => `<div class="qrow">${row(r)}</div>`).join('') + (n > rows.length ? `<div class="muted" style="font-size:12px;padding:8px">and ${n - rows.length} more</div>` : '')
      : '<div class="qempty"><i data-lucide="check-circle-2"></i><b>All clear</b><span>Nothing is waiting here.</span></div>'}</div>
    <button class="btn ${n ? 'btn-primary' : 'btn-light'}" data-go="${link}">${btn} <i data-lucide="arrow-right"></i></button></div>`;

  async function loadQueue() {
    const q = await API.call('approvals.queue');
    $('#qGrid').innerHTML =
      card('Cases to approve', 'Submitted, waiting for Accounts', 'hand-heart', q.counts.cases, q.cases, r => `<span class="who"><b>${esc(r.id)}</b><small>${esc(r.who)}</small></span><span class="amt">${fmtPKR(r.amount)}</span>${age(r.days)}`, 'assistance', 'Review cases') +
      card('Vouchers to verify', 'Uploaded, waiting for a check', 'receipt', q.counts.vouchers, q.vouchers, r => `<span class="who"><b>${esc(r.ref)}</b><small>${esc(r.who)}</small></span><span class="amt">${fmtPKR(r.amount)}</span>${age(r.days)}`, 'vouchers', 'Review vouchers') +
      card('Cash entries to verify', 'Entered, waiting for a second person', 'banknote', q.counts.transactions, q.transactions, r => `<span class="who"><b>${esc(r.id)}</b><small>${esc(r.type)} · ${esc(r.route)}</small></span><span class="amt">${fmtPKR(r.amount)}</span>${age(r.days)}`, 'cash', 'Review cash entries');
    icons();
  }
  async function loadHist() {
    const b = $('#hBody'); b.style.opacity = .5;
    try { data = await API.call('approvals.history', state); const d = data, pages = Math.max(1, Math.ceil(d.total / d.pageSize));
      if (!$('#hType').dataset.f) { $('#hType').innerHTML = '<option value="">All types</option>' + d.types.map(t => `<option>${esc(t)}</option>`).join(''); $('#hType').dataset.f = 1; }
      b.innerHTML = d.rows.map(r => `<tr><td>${esc(r.Created_At)}</td><td>${esc(r.Approval_Type)}</td><td><b>${esc(r.Reference_ID)}</b><div class="muted" style="font-size:12px">${esc(r.Reference_Type)}</div></td>
        <td><span class="badge ${sCls(r.Approval_Status)}">${esc(r.Approval_Status)}</span></td><td>${esc(r.Approved_By)}</td><td>${esc(r.Approval_Reference)}</td><td style="white-space:normal;max-width:280px">${esc(r.Remarks)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No records</td></tr>';
      $('#hPager').innerHTML = `<span>${d.total} record(s), page ${d.page} of ${pages}</span><span><button class="btn btn-light btn-sm" id="pPrev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><button class="btn btn-light btn-sm" id="pNext" ${d.page >= pages ? 'disabled' : ''}>Next</button></span>`;
      $('#pPrev').onclick = () => { state.page--; loadHist(); }; $('#pNext').onclick = () => { state.page++; loadHist(); };
    } catch (e) { App.handleError(e, null); } finally { b.style.opacity = 1; }
  }
  return {
    async render(v) {
      state = { q: '', type: '', status: '', page: 1, pageSize: 25 };
      v.innerHTML = `<div class="sec-title" style="margin-top:0"><i data-lucide="inbox"></i> Waiting for a decision</div>
        <div class="queue-grid" id="qGrid"><div class="skeleton" style="height:230px"></div><div class="skeleton" style="height:230px"></div><div class="skeleton" style="height:230px"></div></div>
        <div class="sec-title"><i data-lucide="history"></i> Approval history</div>
        <div class="filters"><div class="searchbar"><i data-lucide="search"></i><input id="hQ" placeholder="Search reference, approver or remarks" autocomplete="off"></div>
          <label class="fld"><span>Type</span><select id="hType"><option value="">All types</option></select></label>
          <label class="fld"><span>Status</span><select id="hSt"><option value="">All</option><option>Approved</option><option>Rejected</option><option>Pending</option><option>Verified</option></select></label></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>When</th><th>Type</th><th>Record</th><th>Decision</th><th>By</th><th>Reference</th><th>Remarks</th></tr></thead><tbody id="hBody"></tbody></table></div><div class="pager" id="hPager"></div>`;
      icons();
      const apply = () => { state.q = $('#hQ').value; state.type = $('#hType').value; state.status = $('#hSt').value; state.page = 1; loadHist(); };
      $('#hQ').oninput = () => { clearTimeout(timer); timer = setTimeout(apply, 350); }; $('#hType').onchange = apply; $('#hSt').onchange = apply;
      $('#qGrid').onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); };
      await Promise.all([loadQueue(), loadHist()]);
    },
    refresh() { return Promise.all([loadQueue(), loadHist()]); },
    destroy() { clearTimeout(timer); }
  };
})());
