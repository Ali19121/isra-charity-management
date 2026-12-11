/* settings.js - Phase 10: system settings, backups and the security self-check. Admin only (the server checks too). */
App.register('settings', (() => {
  async function loadSettings() {
    const list = await API.call('settings.list');
    $('#sList').innerHTML = list.map(s => {
      const input = !s.editable ? `<input value="${esc(s.value)}" disabled>` : s.type === 'bool'
        ? `<select data-k="${esc(s.key)}"><option ${String(s.value).toUpperCase() === 'TRUE' ? 'selected' : ''}>TRUE</option><option ${String(s.value).toUpperCase() === 'FALSE' ? 'selected' : ''}>FALSE</option></select>`
        : `<input data-k="${esc(s.key)}" type="number" min="${esc(s.min)}" max="${esc(s.max)}" value="${esc(s.value)}">`;
      return `<div class="set-row"><div class="lab"><b>${esc(s.label)}</b><small>${esc(s.help || s.description || '')}</small></div><div>${input}</div>
        <div>${s.editable ? `<button class="btn btn-primary btn-sm" data-save="${esc(s.key)}">Save</button>` : '<span class="muted" title="Locked"><i data-lucide="lock"></i></span>'}</div></div>`; }).join('');
    icons();
  }
  async function loadBackups() {
    const b = await API.call('backup.list');
    $('#bInfo').innerHTML = b.dailyTrigger === true ? '<span class="badge b-ok">Daily backup is scheduled</span>' : b.dailyTrigger === false ? '<span class="badge b-warn">Daily backup is NOT scheduled. Run installDailyBackup once in the script editor.</span>' : '<span class="badge b-off">Schedule status unknown</span>';
    $('#bList').innerHTML = b.backups.map(x => `<div class="doc-row"><i data-lucide="database-backup"></i><span class="nm">${esc(x.name)}</span><span class="muted">${esc(x.created)}</span><span class="muted">${esc(x.sizeKB)} KB</span></div>`).join('') || '<div class="muted" style="font-size:13px">No backups yet.</div>';
    icons();
  }
  async function runSecurity() {
    const btn = $('#secRun'); btn.disabled = true; $('#secOut').innerHTML = '<div class="skeleton" style="height:120px"></div>';
    try { const r = await API.call('security.run');
      $('#secOut').innerHTML = `<p><span class="lvl PASS">${r.summary.PASS} OK</span> <span class="lvl WARN">${r.summary.WARN} warning</span> <span class="lvl FAIL">${r.summary.FAIL} problem</span></p>`
        + [...r.checks].sort((a, b) => ['FAIL', 'WARN', 'INFO', 'PASS'].indexOf(a.level) - ['FAIL', 'WARN', 'INFO', 'PASS'].indexOf(b.level)).map(c => `<div class="chk"><span class="lvl ${esc(c.level)}">${esc(c.level)}</span><span class="ar">${esc(c.area)}</span><span>${esc(c.text)}</span></div>`).join('');
    } catch (e) { $('#secOut').innerHTML = ''; UI.toast(e.message, 'err'); } finally { btn.disabled = false; }
  }
  return {
    async render(v) {
      v.innerHTML = `<div class="chart-grid">
        <div class="card span-8"><h3><i data-lucide="sliders-horizontal"></i> System settings</h3><div id="sList"><div class="skeleton" style="height:120px"></div></div>
          <p class="muted" style="font-size:12.5px;margin-bottom:0">Custodian names, currency and time zone are locked because old records are matched by them. Every change is written to the audit log.</p></div>
        <div class="card span-4"><h3><i data-lucide="database-backup"></i> Backups</h3><div id="bInfo" style="margin-bottom:10px"></div>
          <button class="btn btn-primary" id="bRun"><i data-lucide="save"></i> Back up now</button><div id="bList" style="margin-top:12px"></div></div>
        <div class="card span-12"><h3><i data-lucide="shield-check"></i> Security self-check</h3><p class="muted" style="margin-top:0;font-size:13px">Checks sharing, folders, accounts, controls, backups and recent errors. Review every warning and problem.</p>
          <button class="btn btn-light" id="secRun"><i data-lucide="play"></i> Run check</button><div id="secOut" style="margin-top:12px"></div></div></div>`;
      icons();
      $('#sList').onclick = async e => { const b = e.target.closest('button[data-save]'); if (!b) return; const k = b.dataset.save, el = document.querySelector(`[data-k="${k}"]`);
        if ((k === 'REQUIRE_SEPARATE_APPROVER' && el.value === 'FALSE') || (k === 'ALLOW_NEGATIVE_CUSTODIAN_BALANCE' && el.value === 'TRUE')) { if (!await UI.confirm('This weakens an important financial control. Are you sure?', 'Yes, change it')) return; }
        try { await API.call('settings.update', { key: k, value: el.value }); UI.toast('Saved.', 'ok'); } catch (err) { UI.toast(err.message, 'err'); } };
      $('#bRun').onclick = async () => { const b = $('#bRun'); b.disabled = true; try { const r = await API.call('backup.run'); UI.toast('Backup created: ' + r.name, 'ok'); await loadBackups(); } catch (e) { UI.toast(e.message, 'err'); } finally { b.disabled = false; } };
      $('#secRun').onclick = runSecurity;
      await Promise.all([loadSettings(), loadBackups()]);
    }
  };
})());
