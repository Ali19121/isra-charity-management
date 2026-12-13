/* reconcile.js - Phase 9: monthly cash reconciliation and month close. */
App.register('reconcile', (() => {
  let months, cur;
  const canWrite = () => Auth.hasRole('Admin', 'Accounts'), isAdmin = () => Auth.hasRole('Admin');
  const stCls = s => ({ Closed: 'b-ok', Draft: 'b-warn', Open: 'b-off' }[s] || 'b-off');
  const monthName = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  async function loadList() {
    months = await API.call('recon.list');
    $('#rList').innerHTML = months.map(m => `<tr class="${cur === m.month ? 'sel' : ''}"><td><b>${monthName(m.month)}</b></td><td><span class="badge ${stCls(m.state)}">${m.state}</span></td>
      <td class="num">${m.state === 'Open' ? '—' : fmtPKR(m.difference)}</td><td><button class="btn btn-light btn-sm" data-m="${esc(m.month)}">Open</button></td></tr>`).join('');
  }
  async function openMonth(m) {
    cur = m; const g = await API.call('recon.get', { month: m }), editable = canWrite() && g.state !== 'Closed';
    const saved = {}; g.saved.filter(r => r.Status === (g.state === 'Closed' ? 'Approved' : 'Draft')).forEach(r => saved[r.Custodian] = r);
    $('#rDetail').innerHTML = `<div class="card"><h3><i data-lucide="scale"></i> ${monthName(m)} <span class="badge ${stCls(g.state)}" style="margin-left:auto">${g.state}</span></h3>
      ${g.pendingEntries ? `<div class="form-error">${g.pendingEntries} cash entr${g.pendingEntries === 1 ? 'y' : 'ies'} in this month are still <b>Pending</b>. Verify them before closing.</div>` : ''}
      ${!g.lines.every(l => l.consistent) ? '<div class="form-error">The ledger does not add up for this month. Do not close it. Contact the system owner.</div>' : ''}
      <div class="table-wrap" style="box-shadow:none"><table class="tbl"><thead><tr><th>Custodian</th><th class="num">Opening</th><th class="num">Received</th><th class="num">Sent on</th><th class="num">Paid to beneficiaries</th><th class="num">Expected closing</th><th class="num">Counted cash</th><th class="num">Difference</th><th>Note</th></tr></thead><tbody>
      ${g.lines.map(l => { const s = saved[l.name]; return `<tr data-k="${l.key}" data-exp="${esc(l.expected)}"><td><b>${esc(l.name)}</b></td><td class="num">${fmtPKR(l.opening)}</td><td class="num">${fmtPKR(l.receipts)}</td><td class="num">${fmtPKR(l.sentOn)}</td><td class="num">${fmtPKR(l.expenditure)}</td><td class="num"><b>${fmtPKR(l.expected)}</b></td>
        <td class="num">${editable ? `<input class="cnt" type="number" min="0" step="0.01" style="width:120px;text-align:right" value="${s ? s.Counted_Cash : (l.key === 'acc' ? l.expected : '')}">` : fmtPKR(s ? s.Counted_Cash : null)}</td>
        <td class="num diff">${s ? fmtPKR(s.Difference) : ''}</td><td>${editable ? `<input class="nt" maxlength="300" style="width:190px" placeholder="Explain any difference" value="${esc(s ? s.Notes : '')}">` : esc(s ? s.Notes : '')}</td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="muted" style="font-size:12.5px">Opening + received − sent on − paid = expected closing. Count the real cash, enter it, and explain any difference. Accounts holds no physical cash, so its count defaults to the expected figure.
        ${g.pendingVouchers ? `<br>${g.pendingVouchers} voucher(s) are still waiting for verification (this does not block the close).` : ''}</p>
      <div class="act-bar" style="margin-top:8px">
        ${editable ? '<button class="btn btn-light" id="rSave"><i data-lucide="save"></i> Save reconciliation</button>' : ''}
        ${editable && g.state === 'Draft' ? `<button class="btn btn-primary" id="rApprove" ${g.monthEnded ? '' : 'disabled title="A month can be closed only after it has ended"'}><i data-lucide="lock"></i> Approve and close month</button>` : ''}
        ${isAdmin() && g.state === 'Closed' ? '<button class="btn btn-danger" id="rReopen"><i data-lucide="unlock"></i> Reopen month</button>' : ''}</div>
      ${g.state === 'Draft' ? '<p class="muted" style="font-size:12.5px">A different person from the one who prepared it must approve it. Closing locks the month: no money entry can be dated in it.</p>' : ''}</div>`;
    icons();
    const sync = () => document.querySelectorAll('#rDetail tr[data-k]').forEach(tr => { const c = tr.querySelector('.cnt'); if (!c) return; const d = c.value === '' ? null : Math.round((Number(c.value) - Number(tr.dataset.exp)) * 100) / 100; tr.querySelector('.diff').textContent = d === null ? '' : fmtPKR(d); tr.querySelector('.diff').style.color = d ? '#b45309' : ''; });
    document.querySelectorAll('#rDetail .cnt').forEach(i => i.oninput = sync); sync();
    const run = async (fn, ok) => { try { await fn(); UI.toast(ok, 'ok'); await Promise.all([loadList(), openMonth(m)]); } catch (e) { UI.toast(e.message, 'err'); } };
    if ($('#rSave')) $('#rSave').onclick = () => run(async () => {
      const counted = {}, notes = {}; document.querySelectorAll('#rDetail tr[data-k]').forEach(tr => { counted[tr.dataset.k] = tr.querySelector('.cnt').value; notes[tr.dataset.k] = tr.querySelector('.nt').value; });
      await API.call('recon.prepare', { month: m, counted, notes }); }, 'Reconciliation saved.');
    if ($('#rApprove')) $('#rApprove').onclick = async () => { if (await UI.confirm('Approve and CLOSE ' + monthName(m) + '? No money entry can be dated in this month afterwards.', 'Approve and close')) run(() => API.call('recon.approve', { month: m }), 'Month closed.'); };
    if ($('#rReopen')) $('#rReopen').onclick = () => UI.modal({ title: 'Reopen ' + monthName(m), okText: 'Reopen', body: '<label class="fld"><span>Reason (required)</span><textarea id="tx" maxlength="300"></textarea></label>',
      onOk: async api => { await API.call('recon.reopen', { month: m, Remarks: $('#tx').value }); api.close(); UI.toast('Month reopened.', 'ok'); await Promise.all([loadList(), openMonth(m)]); } });
  }
  return {
    async render(v) {
      cur = null;
      v.innerHTML = `<div class="chart-grid"><div class="span-4"><div class="table-wrap"><table class="tbl"><thead><tr><th>Month</th><th>Status</th><th class="num">Difference</th><th></th></tr></thead><tbody id="rList"></tbody></table></div></div>
        <div class="span-8" id="rDetail"><div class="card"><div class="empty">Choose a month on the left.</div></div></div></div>`;
      await loadList();
      $('#rList').onclick = e => { const b = e.target.closest('button[data-m]'); if (b) openMonth(b.dataset.m).then(loadList).catch(err => App.handleError(err, null)); };
      const first = months.find(m => m.state !== 'Closed' && m.month < new Date().toISOString().slice(0, 7)) || months[0];
      if (first) openMonth(first.month).then(loadList).catch(err => App.handleError(err, null));
    },
    refresh() { return loadList(); }          // only the month list: never wipe the cash counts someone is typing
  };
})());
