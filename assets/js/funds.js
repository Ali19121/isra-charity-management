/* funds.js - Phase 7: President-approved allocations and fund releases (Accounts -> Peyar Ali). */
App.register('funds', (() => {
  let data;
  const canWrite = () => Auth.hasRole('Admin', 'Accounts');
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  const today = () => new Date().toISOString().slice(0, 10);
  const cardHtml = (label, ico, val, tone) => `<div class="card kpi ${tone || ''}"><i class="kpi-corner a"></i><i class="kpi-corner b"></i>
    <div class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-ico"><i data-lucide="${ico}"></i></span></div><div class="kpi-val"><small>PKR</small>${fmtPKR(val)}</div></div>`;

  async function load() {
    data = await API.call('funds.list');
    const s = data.summary;
    $('#fSum').innerHTML = cardHtml('Total approved', 'badge-check', s.approvedTotal, 'gold') + cardHtml('Released to Peyar Ali', 'send', s.releasedTotal) + cardHtml('With Accounts (not yet released)', 'landmark', s.withAccounts, 'gold');
    $('#fBody').innerHTML = data.rows.map(r => {
      const pct = Number(r.Approved_Amount) ? Math.min(100, Math.round(r.Released / r.Approved_Amount * 100)) : 0, ok = r.Approval_Status === 'Approved';
      return `<tr class="${ok ? '' : 'rev'}"><td><b>${esc(r.Financial_Month)}</b><div class="muted" style="font-size:12px">${esc(r.Allocation_ID)}</div></td><td>${esc(r.Allocation_Date)}</td>
        <td class="num">${fmtPKR(r.Approved_Amount)}</td>
        <td><div class="bar"><i style="width:${pct}%"></i></div><div class="muted" style="font-size:12px">${fmtPKR(r.Released)} released (${pct}%)</div></td>
        <td class="num">${fmtPKR(r.Remaining)}</td><td>${esc(r.Approved_By)}<div class="muted" style="font-size:12px">${esc(r.Approval_Reference)}</div></td>
        <td><span class="badge ${ok ? 'b-ok' : 'b-lock'}">${ok ? 'Approved' : 'Voided'}</span></td>
        <td><div class="row-actions">${ok && canWrite() && r.Remaining > 0 ? `<button class="btn btn-primary btn-sm" data-a="rel" data-id="${esc(r.Allocation_ID)}"><i data-lucide="send"></i> Release funds</button>` : ''}
        ${ok && Auth.hasRole('Admin') ? `<button class="btn btn-danger btn-sm" data-a="void" data-id="${esc(r.Allocation_ID)}">Void</button>` : ''}</div></td></tr>`;
    }).join('') || '<tr><td colspan="8" class="empty">No allocations yet</td></tr>';
    icons();
  }

  function newAlloc() {
    const nowM = new Date().toISOString().slice(0, 7);
    UI.modal({ title: 'Record President\'s approval', wide: true, okText: 'Save allocation', body: `<div class="grid2">
      <label class="fld"><span>Financial month *</span><input id="aMonth" type="month" value="${nowM}"></label>
      <label class="fld"><span>Approved amount (PKR) *</span><input id="aAmt" type="number" min="1" value="${esc(data.defaultAmount)}"></label>
      <label class="fld"><span>Approved by *</span><input id="aBy" value="President" maxlength="100"></label>
      <label class="fld"><span>Approval reference / letter no. *</span><input id="aRef" maxlength="100"></label>
      <label class="fld"><span>Approval date</span><input id="aDate" type="date" max="${today()}" value="${today()}"></label>
      <label class="fld"><span>Remarks</span><input id="aRem" maxlength="300"></label>
      <label class="fld full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="aSupp" style="width:auto"><span style="margin:0">Supplementary allocation for a month that already has one (remark required)</span></label></div>`,
      onOk: async api => { await API.call('funds.create', { Financial_Month: $('#aMonth').value, Approved_Amount: Number($('#aAmt').value), Approved_By: $('#aBy').value,
        Approval_Reference: $('#aRef').value, Allocation_Date: $('#aDate').value, Remarks: $('#aRem').value, supplementary: $('#aSupp').checked });
        api.close(); UI.toast('Allocation recorded.', 'ok'); await load(); } });
  }
  function release(r) {
    const key = uid();
    UI.modal({ title: `Release funds: ${r.Financial_Month}`, okText: 'Record release', body: `
      <p style="margin-top:0">From <b>Accounts</b> to <b>Peyar Ali</b>. Remaining to release: <b>PKR ${fmtPKR(r.Remaining)}</b></p>
      <label class="fld"><span>Amount (PKR) *</span><input id="rAmt" type="number" min="1" max="${esc(r.Remaining)}" value="${esc(r.Remaining)}"></label>
      <label class="fld"><span>Date</span><input id="rDate" type="date" max="${today()}" value="${today()}"></label>
      <label class="fld"><span>Voucher / cheque / reference no.</span><input id="rRef" maxlength="60"></label>
      <label class="fld"><span>Note</span><input id="rDesc" maxlength="300"></label>`,
      onOk: async api => { await API.call('cash.create', { Transaction_Type: 'Fund Release', Allocation_ID: r.Allocation_ID, Amount: Number($('#rAmt').value),
        Transaction_Date: $('#rDate').value, Reference_Number: $('#rRef').value, Description: $('#rDesc').value, idemKey: key });
        api.close(); UI.toast('Release recorded (pending verification).', 'ok'); await load(); } });
  }
  function voidIt(r) {
    UI.modal({ title: 'Void allocation ' + r.Allocation_ID, okText: 'Void', body: `<p style="margin-top:0" class="muted">Only possible when nothing has been released from it. The record is kept.</p>
      <label class="fld"><span>Reason (required)</span><textarea id="tx" maxlength="300"></textarea></label>`,
      onOk: async api => { await API.call('funds.void', { Allocation_ID: r.Allocation_ID, Remarks: $('#tx').value }); api.close(); UI.toast('Voided.', 'ok'); await load(); } });
  }

  return {
    async render(v) {
      v.innerHTML = `<div class="kpi-grid" id="fSum"></div>
        <div class="page-head"><div class="muted" style="font-size:13px">Money can only be released from an approved allocation, and never more than approved.</div>
        ${canWrite() ? '<button class="btn btn-primary" id="fNew"><i data-lucide="plus"></i> Record approval</button>' : ''}</div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Month</th><th>Date</th><th class="num">Approved</th><th>Released</th><th class="num">Remaining</th><th>Approved by</th><th>Status</th><th></th></tr></thead>
        <tbody id="fBody"><tr><td colspan="8"><div class="skeleton" style="height:90px"></div></td></tr></tbody></table></div>`;
      icons();
      await load();
      if ($('#fNew')) $('#fNew').onclick = newAlloc;
      $('#fBody').onclick = e => { const b = e.target.closest('button[data-a]'); if (!b) return; const r = data.rows.find(x => x.Allocation_ID === b.dataset.id);
        b.dataset.a === 'rel' ? release(r) : voidIt(r); };
    },
    refresh() { return load(); }
  };
})());
