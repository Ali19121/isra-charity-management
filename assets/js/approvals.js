/* approvals.js - Phase 8: everything waiting for a decision + the approval history. */
App.register('approvals', (() => {
  let state, data, timer;
  const go = h => { location.hash = '#/' + h; };
  const sCls = s => ({ Approved: 'b-ok', Verified: 'b-ok', Rejected: 'b-lock', Pending: 'b-warn' }[s] || 'b-off');
  const card = (title, ico, n, rows, cols, link) => `<div class="card" style="min-width:0"><h3><i data-lucide="${ico}"></i> ${title} <span class="badge ${n ? 'b-warn' : 'b-ok'}" style="margin-left:auto">${n}</span></h3>
    ${rows.length ? `<table class="tbl"><tbody>${rows.map(r => `<tr>${cols(r)}</tr>`).join('')}</tbody></table>` : '<div class="empty" style="padding:24px 8px">Nothing waiting</div>'}
    <button class="btn btn-light btn-sm" data-go="${link}" style="margin-top:10px">Open ${title.toLowerCase()} <i data-lucide="arrow-right"></i></button></div>`;

  async function loadQueue() {
    const q = await API.call('approvals.queue');
    $('#qGrid').innerHTML =
      card('Cases to approve', 'hand-heart', q.counts.cases, q.cases, r => `<td><b>${esc(r.id)}</b><div class="muted" style="font-size:12px">${esc(r.who)}</div></td><td class="num">${fmtPKR(r.amount)}</td><td><span class="badge b-off">${r.days} d</span></td>`, 'assistance') +
      card('Vouchers to verify', 'receipt', q.counts.vouchers, q.vouchers, r => `<td><b>${esc(r.ref)}</b><div class="muted" style="font-size:12px">${esc(r.who)}</div></td><td class="num">${fmtPKR(r.amount)}</td><td><span class="badge b-off">${r.days} d</span></td>`, 'vouchers') +
      card('Cash entries to verify', 'banknote', q.counts.transactions, q.transactions, r => `<td><b>${esc(r.id)}</b><div class="muted" style="font-size:12px">${esc(r.type)}</div></td><td class="num">${fmtPKR(r.amount)}</td><td><span class="badge b-off">${r.days} d</span></td>`, 'cash');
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
      v.innerHTML = `<div class="chart-grid" id="qGrid" style="margin-bottom:22px"><div class="skeleton span-12" style="height:140px;grid-column:span 12"></div></div>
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
    destroy() { clearTimeout(timer); }
  };
})());
