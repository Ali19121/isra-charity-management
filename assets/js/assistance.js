/* assistance.js - Phase 6: cases (create, edit, submit, approve, reject, reopen) + category management (Admin). Server enforces all rules. */
App.register('assistance', (() => {
  const STATUSES = ['Draft', 'Submitted', 'Approved', 'Rejected', 'Disbursed', 'Closed'];
  let state, data, cats = [], timer;
  const me = () => Auth.user();
  const isAdmin = () => Auth.hasRole('Admin');
  const canCreate = () => Auth.hasRole('Admin', 'Data Entry');
  const canDecide = () => Auth.hasRole('Admin', 'Accounts');
  const cls = s => ({ Draft: 'b-off', Submitted: 'b-info', Approved: 'b-ok', Rejected: 'b-lock', Disbursed: 'b-ok', Closed: 'b-off' }[s] || 'b-off');
  const vcls = s => ({ Verified: 'b-ok', Rejected: 'b-lock', Pending: 'b-warn' }[s] || 'b-off');
  const badge = (s, f = cls) => `<span class="badge ${f(s)}">${esc(s)}</span>`;
  const catOpts = (sel, onlyActive = true) => cats.filter(c => !onlyActive || c.Status === 'Active').map(c => `<option value="${esc(c.Category_ID)}" ${c.Category_ID === sel ? 'selected' : ''}>${esc(c.Category_Name)}</option>`).join('');
  const today = () => new Date().toISOString().slice(0, 10);

  async function load() {
    const body = $('#astBody'); body.style.opacity = .5;
    try { data = await API.call('assistance.list', state); draw(); } catch (e) { App.handleError(e, null); } finally { body.style.opacity = 1; }
  }
  function draw() {
    const d = data, pages = Math.max(1, Math.ceil(d.total / d.pageSize));
    $('#astTabs').innerHTML = ['All', ...STATUSES].map(s => `<button class="tab ${(state.status || 'All') === s ? 'active' : ''}" data-s="${s}">${s}<small>${d.counts[s] ?? 0}</small></button>`).join('');
    $('#astBody').innerHTML = d.rows.map(r => `<tr>
      <td><b>${esc(r.Assistance_ID)}</b></td><td>${esc(r.Application_Date)}</td>
      <td><b>${esc(r.Beneficiary_Name)}</b><div class="muted" style="font-size:12px">${esc(r.Beneficiary_ID)}</div></td><td>${esc(r.Category_Name)}</td>
      <td class="num">${fmtPKR(r.Requested_Amount)}</td><td class="num">${Number(r.Approved_Amount) ? fmtPKR(r.Approved_Amount) : '—'}</td>
      <td>${badge(r.Case_Status)}</td><td>${badge(r.Verification_Status, vcls)}</td>
      <td><button class="btn btn-light btn-sm" data-id="${esc(r.Assistance_ID)}"><i data-lucide="eye"></i> Open</button></td></tr>`).join('')
      || '<tr><td colspan="9" class="empty">No cases found</td></tr>';
    $('#astPager').innerHTML = `<span>${d.total} case(s), page ${d.page} of ${pages}</span><span><button class="btn btn-light btn-sm" id="pPrev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button>
      <button class="btn btn-light btn-sm" id="pNext" ${d.page >= pages ? 'disabled' : ''}>Next</button></span>`;
    $('#pPrev').onclick = () => { state.page--; load(); }; $('#pNext').onclick = () => { state.page++; load(); };
    icons();
  }

  // ---------- create / edit ----------
  function caseForm(c) {
    const e = !!c;
    return `<div class="grid2">
      <div class="fld full"><span>Beneficiary *</span>${e ? `<div class="chosen"><b>${esc(c.Beneficiary_Name)}</b> (${esc(c.Beneficiary_ID)})</div>` :
        `<div class="picker"><input id="cBenQ" placeholder="Type name, CNIC, phone or ID to search" autocomplete="off"><div id="cBenList" class="picker-list d-none"></div>
         <div id="cBenChosen" class="chosen d-none"></div></div>`}</div>
      <label class="fld"><span>Category *</span><select id="cCat">${catOpts(c?.Category_ID)}</select></label>
      <label class="fld"><span>Application date</span><input id="cDate" type="date" max="${today()}" value="${esc(c?.Application_Date || today())}"></label>
      <label class="fld"><span>Requested amount (PKR) *</span><input id="cAmt" type="number" min="1" step="1" value="${esc(c?.Requested_Amount ?? '')}"></label>
      <label class="fld full"><span>Assistance description *</span><textarea id="cDesc" maxlength="500">${esc(c?.Assistance_Description || '')}</textarea></label>
      <label class="fld full"><span>Remarks</span><textarea id="cRem" maxlength="500">${esc(c?.Remarks || '')}</textarea></label>
      ${e ? '' : '<label class="fld full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="cSubmit" style="width:auto"><span style="margin:0">Submit for approval immediately</span></label>'}</div>`;
  }
  function wirePicker(m) {
    let t, chosen = '';
    const q = $('#cBenQ', m.el), list = $('#cBenList', m.el), ch = $('#cBenChosen', m.el);
    q.addEventListener('input', () => { clearTimeout(t); const v = q.value.trim(); if (v.length < 2) { list.classList.add('d-none'); return; }
      t = setTimeout(async () => { try { const r = await API.call('beneficiaries.list', { q: v, status: 'Active', pageSize: 8 });
        list.innerHTML = r.rows.map(b => `<div class="picker-item" data-id="${esc(b.Beneficiary_ID)}" data-n="${esc(b.Full_Name)}"><b>${esc(b.Full_Name)}</b> <span class="muted">${esc(b.Beneficiary_ID)} · ${esc(b.CNIC)}</span></div>`).join('') || '<div class="picker-item muted">No active beneficiary found</div>';
        list.classList.remove('d-none'); } catch (e) { /* ignore */ } }, 300); });
    list.onclick = e => { const it = e.target.closest('.picker-item[data-id]'); if (!it) return; chosen = it.dataset.id;
      ch.innerHTML = `<b>${esc(it.dataset.n)}</b> (${esc(chosen)}) <button type="button">Change</button>`; ch.classList.remove('d-none'); q.classList.add('d-none'); list.classList.add('d-none');
      ch.querySelector('button').onclick = () => { chosen = ''; ch.classList.add('d-none'); q.classList.remove('d-none'); q.value = ''; q.focus(); }; };
    return () => chosen;
  }
  function newCase() {
    let getBen;
    const m = UI.modal({ title: 'New assistance case', wide: true, okText: 'Save case', body: caseForm(null), onOk: async api => {
      const id = getBen(); if (!id) throw new Error('Select a beneficiary first.');
      await API.call('assistance.create', { Beneficiary_ID: id, Category_ID: $('#cCat').value, Application_Date: $('#cDate').value, Requested_Amount: Number($('#cAmt').value),
        Assistance_Description: $('#cDesc').value, Remarks: $('#cRem').value, submit: $('#cSubmit').checked });
      api.close(); UI.toast('Case saved.', 'ok'); state.page = 1; await load(); } });
    getBen = wirePicker(m);
  }
  function editCase(c) {
    UI.modal({ title: 'Edit ' + c.Assistance_ID, wide: true, body: caseForm(c), onOk: async api => {
      await API.call('assistance.update', { Assistance_ID: c.Assistance_ID, Category_ID: $('#cCat').value, Application_Date: $('#cDate').value, Requested_Amount: Number($('#cAmt').value),
        Assistance_Description: $('#cDesc').value, Remarks: $('#cRem').value });
      api.close(); UI.toast('Saved.', 'ok'); await load(); } });
  }

  // ---------- decisions ----------
  const askText = (title, label, okText, fn, extraHtml = '') => UI.modal({ title, okText, body: `${extraHtml}<label class="fld"><span>${label}</span><textarea id="tx" maxlength="300"></textarea></label>`,
    onOk: async api => { await fn($('#tx').value.trim(), api); } });

  // ---------- detail ----------
  async function open(id) {
    const c = await API.call('assistance.get', { Assistance_ID: id });
    const mine = c.Created_By === me().User_ID, row = (k, v) => `<dt>${k}</dt><dd>${v === '' || v === null || v === undefined ? '—' : esc(v)}</dd>`;
    const editable = canCreate() && ((c.Case_Status === 'Draft' && (isAdmin() || mine)) || (isAdmin() && c.Case_Status === 'Submitted'));
    const acts = [];
    if (editable) acts.push(`<button class="btn btn-light" data-act="edit"><i data-lucide="pencil"></i> Edit</button>`);
    if (canCreate() && c.Case_Status === 'Draft' && (isAdmin() || mine)) acts.push(`<button class="btn btn-primary" data-act="submit"><i data-lucide="send"></i> Submit for approval</button>`);
    if (canDecide() && c.Case_Status === 'Submitted') acts.push(`<button class="btn btn-primary" data-act="approve"><i data-lucide="check-circle"></i> Approve</button><button class="btn btn-danger" data-act="reject"><i data-lucide="x-circle"></i> Reject</button>`);
    if (canDecide() && c.Case_Status === 'Approved') acts.push(`<button class="btn btn-primary" data-act="pay"><i data-lucide="banknote"></i> Record payment</button>`);
    if (isAdmin() && c.Case_Status === 'Disbursed') acts.push(`<button class="btn btn-danger" data-act="revpay"><i data-lucide="undo-2"></i> Reverse payment</button>`);
    if (isAdmin() && ['Approved', 'Rejected'].includes(c.Case_Status) && !Number(c.Disbursed_Amount)) acts.push(`<button class="btn btn-light" data-act="reopen"><i data-lucide="undo-2"></i> Reopen</button>`);
    const m = UI.modal({ title: `${c.Assistance_ID} · ${c.Beneficiary_Name}`, wide: true, hideFooter: true, body: `
      <div style="margin-bottom:12px">${badge(c.Case_Status)} ${badge(c.Verification_Status, vcls)}</div>
      <dl class="kv">${row('Beneficiary', c.Beneficiary_Name + ' (' + c.Beneficiary_ID + ')')}${row('Contact', c.Beneficiary_Contact)}${row('Location', c.Beneficiary_Location)}
        ${row('Category', c.Category_Name)}${row('Application date', c.Application_Date)}${row('Description', c.Assistance_Description)}
        ${row('Requested', 'PKR ' + fmtPKR(c.Requested_Amount))}${row('Approved', Number(c.Approved_Amount) ? 'PKR ' + fmtPKR(c.Approved_Amount) : '')}
        ${row('Paid so far', Number(c.Disbursed_Amount) ? 'PKR ' + fmtPKR(c.Disbursed_Amount) : 'Nothing paid yet')}${row('Paid by', c.Paid_By_Custodian ? c.Paid_By_Custodian + ' · ' + c.Payment_Method + ' · ' + c.Payment_Date : '')}${row('Verified by', c.Verified_By ? c.Verified_By + ' on ' + c.Verified_At : '')}${row('Remarks', c.Remarks)}</dl>
      ${(c.History || []).length ? '<div class="sec-title"><i data-lucide="history"></i> History</div>' + c.History.map(h => `<div class="hist"><b>${esc(h.type)}: ${esc(h.status)}</b> · ${esc(h.by)} · ${esc(h.date)}${h.remarks ? '<br>' + esc(h.remarks) : ''}</div>`).join('') : ''}
      ${acts.length ? `<div class="act-bar">${acts.join('')}</div>` : ''}` });
    icons();
    m.el.querySelector('.act-bar')?.addEventListener('click', async e => {
      const b = e.target.closest('button[data-act]'); if (!b) return; const a = b.dataset.act;
      try {
        if (a === 'edit') { m.close(); editCase(c); }
        else if (a === 'submit') { if (await UI.confirm('Submit this case for approval? You will not be able to edit it afterwards.', 'Submit')) { await API.call('assistance.submit', { Assistance_ID: id }); m.close(); UI.toast('Submitted.', 'ok'); await load(); } }
        else if (a === 'approve') { m.close(); UI.modal({ title: 'Approve ' + id, okText: 'Approve', body: `<label class="fld"><span>Approved amount (PKR) — requested ${fmtPKR(c.Requested_Amount)}</span><input id="apAmt" type="number" min="1" value="${esc(c.Requested_Amount)}"></label>
            <label class="fld"><span>Note (optional)</span><textarea id="tx" maxlength="300"></textarea></label>`, onOk: async api => {
            await API.call('assistance.approve', { Assistance_ID: id, Approved_Amount: Number($('#apAmt').value), Remarks: $('#tx').value }); api.close(); UI.toast('Approved.', 'ok'); await load(); } }); }
        else if (a === 'reject') { m.close(); askText('Reject ' + id, 'Reason (required)', 'Reject', async (t, api) => { await API.call('assistance.reject', { Assistance_ID: id, Remarks: t }); api.close(); UI.toast('Rejected.', 'ok'); await load(); }); }
        else if (a === 'pay') { m.close(); const bal = await API.call('cash.balances');
          UI.modal({ title: 'Record payment ' + id, okText: 'Record payment', body: `<p style="margin-top:0">Amount to pay: <b>PKR ${fmtPKR(c.Approved_Amount)}</b> (the approved amount)</p>
            <label class="fld"><span>Paid by</span><select id="pBy">${bal.custodians.map(x => `<option value="${esc(x.name)}">${esc(x.name)} (PKR ${fmtPKR(x.balance)} available)</option>`).join('')}</select></label>
            <label class="fld"><span>Method</span><select id="pMeth"><option>Cash</option><option>Bank Transfer</option><option>Cheque</option><option>Mobile Wallet</option></select></label>
            <label class="fld"><span>Payment date</span><input id="pDate" type="date" max="${today()}" value="${today()}"></label>`, onOk: async api => {
            await API.call('assistance.pay', { Assistance_ID: id, Paid_By_Custodian: $('#pBy').value, Payment_Method: $('#pMeth').value, Payment_Date: $('#pDate').value });
            api.close(); UI.toast('Payment recorded.', 'ok'); await load(); } }); }
        else if (a === 'revpay') { m.close(); askText('Reverse payment ' + id, 'Reason (required)', 'Reverse payment', async (t, api) => { await API.call('assistance.reversePayment', { Assistance_ID: id, Remarks: t }); api.close(); UI.toast('Payment reversed.', 'ok'); await load(); }); }
        else if (a === 'reopen') { m.close(); askText('Reopen ' + id, 'Reason (required)', 'Reopen', async (t, api) => { await API.call('assistance.reopen', { Assistance_ID: id, Remarks: t }); api.close(); UI.toast('Reopened as Submitted.', 'ok'); await load(); }); }
      } catch (err) { UI.toast(err.message, 'err'); }
    });
  }

  // ---------- categories (Admin) ----------
  async function manageCats() {
    const m = UI.modal({ title: 'Charity categories', wide: true, hideFooter: true, body: `
      <div class="upload-box" style="margin-bottom:14px"><label class="fld"><span>New category name</span><input id="nName" maxlength="80"></label>
        <label class="fld"><span>Description</span><input id="nDesc" maxlength="200"></label><button class="btn btn-primary" id="nAdd"><i data-lucide="plus"></i> Add</button></div>
      <div id="catRows"></div><p class="muted" style="font-size:12px">Categories are never deleted. Deactivating hides a category from new cases; existing cases keep it.</p>` });
    const refresh = async () => { cats = await API.call('categories.list');
      $('#catRows', m.el).innerHTML = cats.map(c => `<div class="doc-row"><span class="nm"><b>${esc(c.Category_Name)}</b> <span class="muted">${esc(c.Description || '')}</span></span>
        ${badge(c.Status, s => s === 'Active' ? 'b-ok' : 'b-off')}<button class="btn btn-light btn-sm" data-r="${esc(c.Category_ID)}">Rename</button>
        <button class="btn btn-light btn-sm" data-t="${esc(c.Category_ID)}">${c.Status === 'Active' ? 'Deactivate' : 'Activate'}</button></div>`).join(''); icons(); };
    $('#nAdd', m.el).onclick = async () => { try { await API.call('categories.create', { Category_Name: $('#nName', m.el).value, Description: $('#nDesc', m.el).value });
      $('#nName', m.el).value = ''; $('#nDesc', m.el).value = ''; UI.toast('Category added.', 'ok'); await refresh(); } catch (e) { UI.toast(e.message, 'err'); } };
    $('#catRows', m.el).onclick = async e => { const b = e.target.closest('button'); if (!b) return;
      try {
        if (b.dataset.t) { const c = cats.find(x => x.Category_ID === b.dataset.t); await API.call('categories.update', { Category_ID: c.Category_ID, Status: c.Status === 'Active' ? 'Inactive' : 'Active' }); await refresh(); }
        else if (b.dataset.r) { const c = cats.find(x => x.Category_ID === b.dataset.r);
          UI.modal({ title: 'Rename category', body: `<label class="fld"><span>Name</span><input id="rn" value="${esc(c.Category_Name)}" maxlength="80"></label>`, onOk: async api => {
            await API.call('categories.update', { Category_ID: c.Category_ID, Category_Name: $('#rn').value }); api.close(); await refresh(); } }); }
      } catch (err) { UI.toast(err.message, 'err'); } };
    await refresh();
  }

  return {
    async render(v) {
      state = { q: '', status: '', categoryId: '', month: '', page: 1, pageSize: 25 };
      const first = await API.batch([['categories.list', {}], ['assistance.list', state]]);     // both in one round trip
      cats = first[0]; data = first[1];
      v.innerHTML = `<div class="filters">
          <div class="searchbar"><i data-lucide="search"></i><input id="fQ" placeholder="Search case ID, beneficiary name or description" autocomplete="off"></div>
          <label class="fld"><span>Category</span><select id="fCat"><option value="">All categories</option>${catOpts('', false)}</select></label>
          <label class="fld"><span>Month</span><input type="month" id="fMonth"></label>
          ${isAdmin() ? '<button class="btn btn-light" id="bCats"><i data-lucide="tags"></i> Categories</button>' : ''}
          ${canCreate() ? '<button class="btn btn-primary" id="bNew"><i data-lucide="plus"></i> New case</button>' : ''}</div>
        <div class="tabs" id="astTabs"></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Case</th><th>Date</th><th>Beneficiary</th><th>Category</th><th class="num">Requested</th><th class="num">Approved</th><th>Status</th><th>Verification</th><th></th></tr></thead>
        <tbody id="astBody"><tr><td colspan="9"><div class="skeleton" style="height:90px"></div></td></tr></tbody></table></div><div class="pager" id="astPager"></div>`;
      icons();
      const apply = () => { state.q = $('#fQ').value; state.categoryId = $('#fCat').value; state.month = $('#fMonth').value; state.page = 1; load(); };
      $('#fQ').oninput = () => { clearTimeout(timer); timer = setTimeout(apply, 350); };
      $('#fCat').onchange = apply; $('#fMonth').onchange = apply;
      if ($('#bNew')) $('#bNew').onclick = newCase;
      if ($('#bCats')) $('#bCats').onclick = async () => { await manageCats(); };
      $('#astTabs').onclick = e => { const b = e.target.closest('.tab'); if (!b) return; state.status = b.dataset.s === 'All' ? '' : b.dataset.s; state.page = 1; load(); };
      $('#astBody').onclick = async e => { const b = e.target.closest('button[data-id]'); if (!b) return; try { await open(b.dataset.id); } catch (err) { App.handleError(err, null); } };
      draw();
    },
    refresh() { return load(); },
    destroy() { clearTimeout(timer); }
  };
})());
