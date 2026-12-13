/* cash.js - Phase 7: custodian balances, advances, returns, adjustments, verification and reversals. */
App.register('cash', (() => {
  let state, data, bal, timer;
  const canWrite = () => Auth.hasRole('Admin', 'Accounts'), isAdmin = () => Auth.hasRole('Admin');
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  const today = () => new Date().toISOString().slice(0, 10);
  const TYPES = ['Fund Release', 'Advance Issued', 'Cash Return', 'Direct Payment', 'Adjustment', 'Reversal'];
  const stCls = s => ({ Verified: 'b-ok', Pending: 'b-warn', Reversed: 'b-off' }[s] || 'b-off');
  const find = k => bal.custodians.find(c => c.key === k);

  async function loadBal() { bal = await API.call('cash.balances'); drawBal(); }
  async function loadAll() {                                   // balances + list in ONE round trip
    const body = $('#cBody'); if (body) body.style.opacity = .5;
    try { const r = await API.batch([['cash.balances', {}], ['cash.list', state]]); bal = r[0]; data = r[1]; drawBal(); drawList(); }
    catch (e) { App.handleError(e, null); } finally { if (body) body.style.opacity = 1; }
  }
  function drawBal() {
    $('#cBal').innerHTML = bal.custodians.map(c => `<div class="card cust"><div class="who">${esc(c.name)}</div>
      <div class="amt ${c.balance < 0 ? 'neg' : ''}"><small>PKR</small> ${fmtPKR(c.balance)}</div><small>${esc(c.note)}</small></div>`).join('')
      + `<div class="card cust"><div class="who">Outstanding advances</div><div class="amt"><small>PKR</small> ${fmtPKR(bal.outstandingAdvances)}</div><small>Advanced to Dr. Mehmood, not yet spent or returned</small></div>`;
  }
  async function loadList() {
    const body = $('#cBody'); body.style.opacity = .5;
    try { data = await API.call('cash.list', state); drawList(); } catch (e) { App.handleError(e, null); } finally { body.style.opacity = 1; }
  }
  function drawList() {
    const d = data, pages = Math.max(1, Math.ceil(d.total / d.pageSize)), me = Auth.user().User_ID;
    $('#cBody').innerHTML = d.rows.map(r => {
      const rev = r.Transaction_Status === 'Reversed';
      return `<tr class="${rev ? 'rev' : ''}"><td><b>${esc(r.Transaction_ID)}</b></td><td>${esc(r.Transaction_Date)}</td><td><span class="badge b-ty">${esc(r.Transaction_Type)}</span></td>
        <td>${esc(r.From_Custodian || '—')} <span class="muted">→</span> ${esc(r.To_Custodian || (r.Transaction_Type === 'Direct Payment' ? 'Beneficiary' : '—'))}</td>
        <td class="num amt">${fmtPKR(r.Amount)}</td><td>${esc(r.Reference_Number)}<div class="muted" style="font-size:12px;max-width:260px;overflow:hidden;text-overflow:ellipsis">${esc(r.Assistance_ID || r.Allocation_ID || r.Description)}</div></td>
        <td><span class="badge ${stCls(r.Transaction_Status)}">${esc(r.Transaction_Status)}</span></td>
        <td><div class="row-actions">
          ${canWrite() && r.Transaction_Status === 'Pending' && r.Entered_By !== me ? `<button class="btn btn-light btn-sm" data-a="ver" data-id="${esc(r.Transaction_ID)}"><i data-lucide="check"></i> Verify</button>` : ''}
          ${isAdmin() && !rev && r.Transaction_Type !== 'Reversal' ? `<button class="btn btn-danger btn-sm" data-a="rev" data-id="${esc(r.Transaction_ID)}">Reverse</button>` : ''}</div></td></tr>`;
    }).join('') || '<tr><td colspan="8" class="empty">No entries</td></tr>';
    $('#cPager').innerHTML = `<span>${d.total} entr${d.total === 1 ? 'y' : 'ies'}, page ${d.page} of ${pages}</span><span><button class="btn btn-light btn-sm" id="pPrev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button>
      <button class="btn btn-light btn-sm" id="pNext" ${d.page >= pages ? 'disabled' : ''}>Next</button></span>`;
    $('#pPrev').onclick = () => { state.page--; loadList(); }; $('#pNext').onclick = () => { state.page++; loadList(); };
    icons();
  }
  const refreshAll = async () => { await loadAll(); };

  function txnModal({ title, intro, extra = '', extraGet = () => ({}), type, okText }) {
    const key = uid();
    UI.modal({ title, okText, wide: true, body: `${intro}${extra}<div class="grid2">
      <label class="fld"><span>Amount (PKR) *</span><input id="tAmt" type="number" min="1"></label>
      <label class="fld"><span>Date</span><input id="tDate" type="date" max="${today()}" value="${today()}"></label>
      <label class="fld"><span>Reference / receipt no.</span><input id="tRef" maxlength="60"></label>
      <label class="fld"><span>Note</span><input id="tDesc" maxlength="300"></label></div>`,
      onOk: async api => { await API.call('cash.create', Object.assign({ Transaction_Type: type, Amount: Number($('#tAmt').value), Transaction_Date: $('#tDate').value,
        Reference_Number: $('#tRef').value, Description: $('#tDesc').value, idemKey: key }, extraGet()));
        api.close(); UI.toast('Saved (pending verification).', 'ok'); await refreshAll(); } });
  }
  const advance = () => txnModal({ title: 'Issue advance', type: 'Advance Issued', okText: 'Issue advance',
    intro: `<p style="margin-top:0">From <b>${esc(find('peyar').name)}</b> to <b>${esc(find('dr').name)}</b>. Cash in hand: <b>PKR ${fmtPKR(find('peyar').balance)}</b>.<br><span class="muted">An advance is not an expense. It becomes expense only when assistance is paid.</span></p>` });
  const ret = () => txnModal({ title: 'Record cash return', type: 'Cash Return', okText: 'Record return',
    intro: '<p style="margin-top:0" class="muted">Unused cash coming back.</p>',
    extra: `<label class="fld"><span>Who is returning *</span><select id="tFrom"><option value="dr">${esc(find('dr').name)} → ${esc(find('peyar').name)} (cash in hand PKR ${fmtPKR(find('dr').balance)})</option>
      <option value="peyar">${esc(find('peyar').name)} → ${esc(find('acc').name)} (cash in hand PKR ${fmtPKR(find('peyar').balance)})</option></select></label>`, extraGet: () => ({ returnFrom: $('#tFrom').value }) });
  const adjust = () => txnModal({ title: 'Adjustment (Admin)', type: 'Adjustment', okText: 'Save adjustment',
    intro: '<p style="margin-top:0" class="muted">For rare corrections that are not a transfer between custodians. A clear reason is mandatory and is audited.</p>',
    extra: `<div class="grid2"><label class="fld"><span>Custodian *</span><select id="tCust">${bal.custodians.map(c => `<option>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>Effect *</span><select id="tDir"><option value="add">Add cash</option><option value="deduct">Deduct cash</option></select></label></div>`,
    extraGet: () => ({ custodian: $('#tCust').value, direction: $('#tDir').value }) });

  return {
    async render(v) {
      state = { q: '', type: '', status: '', month: '', page: 1, pageSize: 25 };
      v.innerHTML = `<div class="cust-grid" id="cBal"></div>
        ${canWrite() ? `<div class="tbtn"><button class="btn btn-primary" id="bAdv"><i data-lucide="arrow-right-left"></i> Issue advance</button>
          <button class="btn btn-light" id="bRet"><i data-lucide="undo-2"></i> Record cash return</button>
          ${isAdmin() ? '<button class="btn btn-light" id="bAdj"><i data-lucide="sliders-horizontal"></i> Adjustment</button>' : ''}</div>` : ''}
        <div class="filters"><div class="searchbar"><i data-lucide="search"></i><input id="fQ" placeholder="Search ID, reference, case or note" autocomplete="off"></div>
          <label class="fld"><span>Type</span><select id="fType"><option value="">All</option>${TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
          <label class="fld"><span>Status</span><select id="fSt"><option value="">All</option><option>Pending</option><option>Verified</option><option>Reversed</option></select></label>
          <label class="fld"><span>Month</span><input type="month" id="fMonth"></label></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Date</th><th>Type</th><th>From → To</th><th class="num">Amount</th><th>Reference</th><th>Status</th><th></th></tr></thead>
        <tbody id="cBody"><tr><td colspan="8"><div class="skeleton" style="height:90px"></div></td></tr></tbody></table></div><div class="pager" id="cPager"></div>`;
      icons();
      const apply = () => { state.q = $('#fQ').value; state.type = $('#fType').value; state.status = $('#fSt').value; state.month = $('#fMonth').value; state.page = 1; loadList(); };
      $('#fQ').oninput = () => { clearTimeout(timer); timer = setTimeout(apply, 350); };
      ['#fType', '#fSt', '#fMonth'].forEach(s => $(s).onchange = apply);
      await loadAll();
      if ($('#bAdv')) { $('#bAdv').onclick = advance; $('#bRet').onclick = ret; }
      if ($('#bAdj')) $('#bAdj').onclick = adjust;
      $('#cBody').onclick = async e => { const b = e.target.closest('button[data-a]'); if (!b) return;
        try {
          if (b.dataset.a === 'ver') { await API.call('cash.verify', { Transaction_ID: b.dataset.id }); UI.toast('Verified.', 'ok'); await refreshAll(); }
          else UI.modal({ title: 'Reverse ' + b.dataset.id, okText: 'Reverse', body: `<p class="muted" style="margin-top:0">The entry is kept and marked Reversed, and a linked reversal entry is added. This cannot be undone.</p>
            <label class="fld"><span>Reason (required)</span><textarea id="tx" maxlength="300"></textarea></label>`, onOk: async api => {
            await API.call('cash.reverse', { Transaction_ID: b.dataset.id, Remarks: $('#tx').value }); api.close(); UI.toast('Reversed.', 'ok'); await refreshAll(); } });
        } catch (err) { UI.toast(err.message, 'err'); } };
    },
    refresh() { return loadAll(); },
    destroy() { clearTimeout(timer); }
  };
})());
