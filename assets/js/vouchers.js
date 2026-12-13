/* vouchers.js - Phase 8: paid cases awaiting vouchers, voucher upload, verification. Server enforces every rule. */
App.register('vouchers', (() => {
  let tab = 'awaiting', state, data, aw, timer;
  const me = () => Auth.user(), canUp = () => Auth.hasRole('Admin', 'Data Entry', 'Accounts'), canDecide = () => Auth.hasRole('Admin', 'Accounts'), isAdmin = () => Auth.hasRole('Admin');
  const today = () => new Date().toISOString().slice(0, 10), MAX_MB = 5;
  const vcls = s => ({ Verified: 'b-ok', Rejected: 'b-lock', Pending: 'b-warn' }[s] || 'b-off');
  const askText = (title, label, okText, fn) => UI.modal({ title, okText, body: `<label class="fld"><span>${label}</span><textarea id="tx" maxlength="300"></textarea></label>`, onOk: async api => { await fn($('#tx').value.trim(), api); } });

  async function loadAwaiting() {
    aw = await API.call('vouchers.awaiting');
    $('#vBody').innerHTML = aw.rows.map(r => `<tr><td><b>${esc(r.Assistance_ID)}</b></td><td>${esc(r.Beneficiary_Name)}<div class="muted" style="font-size:12px">${esc(r.Category_Name)}</div></td>
      <td>${esc(r.Paid_By_Custodian)}<div class="muted" style="font-size:12px">${esc(r.Payment_Date)}</div></td>
      <td><span class="badge ${r.Days > 30 ? 'b-lock' : r.Days > 14 ? 'b-warn' : 'b-off'}">${r.Days} d</span></td>
      <td class="num">${fmtPKR(r.Paid)}</td><td class="num">${fmtPKR(r.Submitted)}</td><td class="num"><b>${fmtPKR(r.Remaining_To_Submit)}</b></td>
      <td>${canUp() && r.Remaining_To_Submit > 0 ? `<button class="btn btn-primary btn-sm" data-add="${esc(r.Assistance_ID)}" data-rem="${esc(r.Remaining_To_Submit)}" data-by="${esc(r.Paid_By_Custodian)}"><i data-lucide="upload"></i> Add voucher</button>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="8" class="empty">No paid case is waiting for a voucher. A case must be approved and <b>paid</b> (Charity Assistance, Record payment) before a voucher can be attached.</td></tr>';
    $('#vSum').textContent = `${aw.rows.length} case(s) open · PKR ${fmtPKR(aw.totalRemaining)} still without a voucher`;
    icons();
  }
  async function loadList() {
    const b = $('#vBody2'); b.style.opacity = .5;
    try { data = await API.call('vouchers.list', state); drawList(); } catch (e) { App.handleError(e, null); } finally { b.style.opacity = 1; }
  }
  function drawList() {
    const d = data, pages = Math.max(1, Math.ceil(d.total / d.pageSize));
    $('#vTabs2').innerHTML = ['All', 'Pending', 'Verified', 'Rejected'].map(s => `<button class="tab ${(state.status || 'All') === s ? 'active' : ''}" data-s="${s}">${s}<small>${d.counts[s] ?? 0}</small></button>`).join('');
    $('#vBody2').innerHTML = d.rows.map(r => `<tr><td><b>${esc(r.Voucher_ID)}</b></td><td>${esc(r.Voucher_Number)}<div class="muted" style="font-size:12px">${esc(r.Voucher_Date)}</div></td>
      <td>${esc(r.Assistance_ID)}<div class="muted" style="font-size:12px">${esc(r.Beneficiary_Name)}</div></td><td class="num">${fmtPKR(r.Voucher_Amount)}</td><td>${esc(r.Submitted_By)}</td>
      <td><span class="badge ${vcls(r.Verification_Status)}">${esc(r.Verification_Status)}</span></td>
      <td><div class="row-actions"><button class="btn btn-light btn-sm" data-a="view" data-id="${esc(r.Voucher_ID)}"><i data-lucide="file-search"></i> Open</button>
        ${canDecide() && r.Verification_Status === 'Pending' && r.Uploaded_By !== me().User_ID ? `<button class="btn btn-primary btn-sm" data-a="ver" data-id="${esc(r.Voucher_ID)}"><i data-lucide="check"></i> Verify</button><button class="btn btn-danger btn-sm" data-a="rej" data-id="${esc(r.Voucher_ID)}">Reject</button>` : ''}
        ${isAdmin() && r.Verification_Status !== 'Pending' ? `<button class="btn btn-light btn-sm" data-a="reo" data-id="${esc(r.Voucher_ID)}">Reopen</button>` : ''}</div></td></tr>`).join('')
      || '<tr><td colspan="7" class="empty">No vouchers</td></tr>';
    $('#vPager').innerHTML = `<span>${d.total} voucher(s), page ${d.page} of ${pages}</span><span><button class="btn btn-light btn-sm" id="pPrev" ${d.page <= 1 ? 'disabled' : ''}>Previous</button><button class="btn btn-light btn-sm" id="pNext" ${d.page >= pages ? 'disabled' : ''}>Next</button></span>`;
    $('#pPrev').onclick = () => { state.page--; loadList(); }; $('#pNext').onclick = () => { state.page++; loadList(); };
    icons();
  }
  const refresh = async () => { await loadAwaiting(); if (tab === 'list') await loadList(); };

  const pickOpts = rows => rows.map(r => `<option value="${esc(r.Assistance_ID)}" data-rem="${esc(r.Remaining_To_Submit)}" data-by="${esc(r.Paid_By_Custodian)}">${esc(r.Assistance_ID)} · ${esc(r.Beneficiary_Name)} · still PKR ${fmtPKR(r.Remaining_To_Submit)}</option>`).join('');
  /** id given = add to that case. choices given (list of paid cases) = the user picks the case first. */
  function addVoucher(id, rem, by, choices) {
    const pick = !!choices;
    UI.modal({ title: pick ? 'New voucher' : 'Add voucher for ' + id, wide: true, okText: 'Upload voucher', body: `
      ${pick ? `<label class="fld"><span>Paid case *</span><select id="vCase">${pickOpts(choices)}</select></label>` : ''}
      <p style="margin-top:0" class="muted" id="vRemTxt">Still to cover: <b>PKR ${fmtPKR(rem)}</b>. Vouchers can never total more than was paid.</p><div class="grid2">
      <label class="fld"><span>Voucher / receipt number *</span><input id="vNo" maxlength="60"></label>
      <label class="fld"><span>Voucher date</span><input id="vDate" type="date" max="${today()}" value="${today()}"></label>
      <label class="fld"><span>Amount on voucher (PKR) *</span><input id="vAmt" type="number" min="1" max="${esc(rem)}" value="${esc(rem)}"></label>
      <label class="fld"><span>Submitted by *</span><input id="vBy" maxlength="100" value="${esc(by)}"></label>
      <label class="fld full"><span>Attach the voucher: scan / photo (PDF, JPG or PNG, max ${MAX_MB} MB) *</span><input id="vFile" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"></label>
      <label class="fld full"><span>Remarks</span><input id="vRem" maxlength="300"></label></div>`, onOk: async api => {
      const caseId = pick ? $('#vCase').value : id;
      if (!caseId) throw new Error('Choose the paid case.');
      const f = $('#vFile').files[0];
      if (!f) throw new Error('Attach the voucher file first.');
      if (f.size > MAX_MB * 1024 * 1024) throw new Error('File is larger than ' + MAX_MB + ' MB.');
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(f.type)) throw new Error('Only PDF, JPG or PNG allowed.');
      const base64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Could not read the file.')); r.readAsDataURL(f); });
      await API.call('vouchers.create', { Assistance_ID: caseId, Voucher_Number: $('#vNo').value, Voucher_Date: $('#vDate').value, Voucher_Amount: Number($('#vAmt').value), Submitted_By: $('#vBy').value,
        Remarks: $('#vRem').value, fileName: f.name, mimeType: f.type, base64 });
      api.close(); UI.toast('Voucher uploaded (pending verification).', 'ok'); await refresh(); } });
    if (pick) {
      const sel = $('#vCase'), sync = () => { const o = sel.selectedOptions[0]; if (!o) return; $('#vAmt').max = o.dataset.rem; $('#vAmt').value = o.dataset.rem; $('#vBy').value = o.dataset.by;
        $('#vRemTxt').innerHTML = 'Still to cover: <b>PKR ' + fmtPKR(Number(o.dataset.rem)) + '</b>. Vouchers can never total more than was paid.'; };
      sel.onchange = sync; sync();
    }
  }
  /** "New voucher" button: lists every paid case that still needs a voucher, or explains why there is none. */
  async function newVoucher() {
    const r = await API.call('vouchers.awaiting', {}, { cache: false }), rows = r.rows.filter(x => x.Remaining_To_Submit > 0);
    if (!rows.length) {
      UI.modal({ title: 'No paid case is waiting for a voucher', hideFooter: true, body: `<p style="margin-top:0">A voucher can be attached only to a case that has already been <b>paid</b>.</p>
        <ol class="muted" style="font-size:13.5px;line-height:1.7"><li>Charity Assistance: open the case</li><li>Accounts approves it, then presses <b>Record payment</b></li><li>Come back here: the case will be listed and you can attach its voucher</li></ol>` });
      return;
    }
    addVoucher(null, rows[0].Remaining_To_Submit, rows[0].Paid_By_Custodian, rows);
  }
  async function openFile(id) {
    const w = window.open('', '_blank');
    try { const d = await API.call('vouchers.getFile', { Voucher_ID: id }); const bytes = Uint8Array.from(atob(d.base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: d.mimeType })); if (w) w.location = url; else UI.toast('Allow pop-ups to open documents.', 'err');
    } catch (e) { if (w) w.close(); UI.toast(e.message, 'err'); }
  }
  function show() {
    $('#paneA').classList.toggle('d-none', tab !== 'awaiting'); $('#paneB').classList.toggle('d-none', tab !== 'list');
    document.querySelectorAll('#mainTabs .tab').forEach(b => b.classList.toggle('active', b.dataset.t === tab));
    tab === 'awaiting' ? loadAwaiting() : loadList();
  }
  return {
    async render(v) {
      tab = 'awaiting'; state = { q: '', status: '', month: '', page: 1, pageSize: 25 };
      v.innerHTML = `<div class="tabs" id="mainTabs"><button class="tab active" data-t="awaiting">Awaiting voucher</button><button class="tab" data-t="list">All vouchers</button>${canUp() ? '<button class="btn btn-primary btn-sm" id="vNew" style="margin-left:auto"><i data-lucide="paperclip"></i> New voucher</button>' : ''}</div>
        <div id="paneA"><div class="muted" id="vSum" style="margin-bottom:10px;font-size:13px"></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Case</th><th>Beneficiary</th><th>Paid by</th><th>Waiting</th><th class="num">Paid</th><th class="num">Vouchers</th><th class="num">Still needed</th><th></th></tr></thead>
          <tbody id="vBody"><tr><td colspan="8"><div class="skeleton" style="height:80px"></div></td></tr></tbody></table></div></div>
        <div id="paneB" class="d-none"><div class="filters"><div class="searchbar"><i data-lucide="search"></i><input id="fQ" placeholder="Search voucher no, case, name or submitter" autocomplete="off"></div>
          <label class="fld"><span>Month</span><input type="month" id="fMonth"></label></div><div class="tabs" id="vTabs2"></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Voucher</th><th>Case</th><th class="num">Amount</th><th>Submitted by</th><th>Status</th><th></th></tr></thead><tbody id="vBody2"></tbody></table></div><div class="pager" id="vPager"></div></div>`;
      icons();
      if ($('#vNew')) $('#vNew').onclick = () => newVoucher().catch(e => UI.toast(e.message, 'err'));
      $('#mainTabs').onclick = e => { const b = e.target.closest('.tab'); if (b) { tab = b.dataset.t; show(); } };
      const apply = () => { state.q = $('#fQ').value; state.month = $('#fMonth').value; state.page = 1; loadList(); };
      $('#fQ').oninput = () => { clearTimeout(timer); timer = setTimeout(apply, 350); }; $('#fMonth').onchange = apply;
      $('#vTabs2').onclick = e => { const b = e.target.closest('.tab'); if (!b) return; state.status = b.dataset.s === 'All' ? '' : b.dataset.s; state.page = 1; loadList(); };
      $('#vBody').onclick = e => { const b = e.target.closest('button[data-add]'); if (b) addVoucher(b.dataset.add, Number(b.dataset.rem), b.dataset.by); };
      $('#vBody2').onclick = async e => { const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.dataset.id;
        try {
          if (b.dataset.a === 'view') await openFile(id);
          else if (b.dataset.a === 'ver') { if (await UI.confirm('Verify this voucher? Check the document matches the amount first.', 'Verify')) { await API.call('vouchers.verify', { Voucher_ID: id }); UI.toast('Verified.', 'ok'); await refresh(); } }
          else if (b.dataset.a === 'rej') askText('Reject voucher ' + id, 'Reason (required)', 'Reject', async (t, api) => { await API.call('vouchers.reject', { Voucher_ID: id, Remarks: t }); api.close(); UI.toast('Rejected.', 'ok'); await refresh(); });
          else askText('Reopen voucher ' + id, 'Reason (required)', 'Reopen', async (t, api) => { await API.call('vouchers.reopen', { Voucher_ID: id, Remarks: t }); api.close(); UI.toast('Reopened as Pending.', 'ok'); await refresh(); });
        } catch (err) { UI.toast(err.message, 'err'); } };
      await loadAwaiting();
    },
    refresh() { return refresh(); },
    destroy() { clearTimeout(timer); }
  };
})());
