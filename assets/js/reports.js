/* reports.js - Phase 9: run, print (PDF) and export (CSV) reports. */
App.register('reports', (() => {
  let last;
  const y = new Date().getFullYear(), today = () => new Date().toISOString().slice(0, 10), monthNow = () => new Date().toISOString().slice(0, 7);
  const TYPES = { monthly_financial: 'Monthly financial statement', custodian_statement: 'Custodian statement (cash book)', assistance_register: 'Assistance register', voucher_status: 'Voucher status',
    beneficiary_summary: 'Beneficiary and assistance summary', yearly_summary: 'Yearly summary' };
  const fmt = (v, t) => v === null || v === undefined || v === '' ? '' : t === 'money' ? fmtPKR(v) : t === 'int' ? String(v) : String(v);

  function params(type) {
    const rng = `<label class="fld"><span>From</span><input id="pFrom" type="date" value="${y}-01-01"></label><label class="fld"><span>To</span><input id="pTo" type="date" value="${today()}"></label>`;
    if (type === 'monthly_financial') return `<label class="fld"><span>Month</span><input id="pMonth" type="month" value="${monthNow()}"></label>`;
    if (type === 'yearly_summary') return `<label class="fld"><span>Year</span><input id="pYear" type="number" min="2000" max="2100" value="${y}"></label>`;
    if (type === 'custodian_statement') return `<label class="fld"><span>Custodian</span><select id="pCust"><option value="acc">Accounts</option><option value="peyar">Peyar Ali</option><option value="dr">Dr. Mehmood Mughal</option></select></label>
      <label class="fld"><span>From</span><input id="pFrom" type="date" value="${monthNow()}-01"></label><label class="fld"><span>To</span><input id="pTo" type="date" value="${today()}"></label>`;
    if (type === 'assistance_register') return rng + `<label class="fld"><span>Status</span><select id="pStatus"><option value="">All</option>${['Draft', 'Submitted', 'Approved', 'Rejected', 'Disbursed', 'Closed'].map(s => `<option>${s}</option>`).join('')}</select></label>`;
    return rng;
  }
  const collect = type => { const g = id => ($('#' + id) || {}).value; return { type, month: g('pMonth'), year: g('pYear'), custodian: g('pCust'), from: g('pFrom'), to: g('pTo'), status: g('pStatus') }; };

  function renderReport(r) {
    last = r;
    const sec = r.sections.map(s => s.kv ? `<div class="sec-title">${esc(s.title)}</div><dl class="kv" style="grid-template-columns:minmax(220px,320px) 1fr">${s.kv.map(([l, v, t]) => `<dt>${esc(l)}</dt><dd><b>${esc(fmt(v, t))}</b></dd>`).join('')}</dl>`
      : `<div class="sec-title">${esc(s.title)}</div><div class="table-wrap" style="box-shadow:none"><table class="tbl"><thead><tr>${s.columns.map(c => `<th class="${c.type !== 'text' ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>
        ${s.rows.map(row => `<tr>${s.columns.map(c => `<td class="${c.type !== 'text' ? 'num' : ''}">${esc(fmt(row[c.key], c.type))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${s.columns.length}" class="empty">No data</td></tr>`}
        ${s.totals ? `<tr style="font-weight:800;background:#f1f5f9">${s.columns.map(c => `<td class="${c.type !== 'text' ? 'num' : ''}">${esc(fmt(s.totals[c.key], c.type))}</td>`).join('')}</tr>` : ''}</tbody></table></div>`).join('');
    $('#rptOut').innerHTML = `<div class="print-head"><img src="assets/images/logo-small.png" alt=""><div><b>ISRA ISLAMIC FOUNDATION</b><br>Charity Management System</div><div style="margin-left:auto;text-align:right"><b>${esc(r.title)}</b><br>${esc(r.subtitle || '')}</div></div>${sec}
      <p class="muted" style="font-size:11.5px;margin-top:18px">Generated ${esc(r.generatedAt)} by ${esc(r.generatedBy)} · Report ${esc(r.reportId)} · Figures are from the system ledger at the time of generation.</p>`;
    $('#rptActions').classList.remove('d-none'); icons();
  }
  function csv() {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', lines = [[last.title], [last.subtitle || ''], ['Generated ' + last.generatedAt], []];
    last.sections.forEach(s => { lines.push([s.title]);
      if (s.kv) s.kv.forEach(([l, v]) => lines.push([l, v]));
      else { lines.push(s.columns.map(c => c.label)); s.rows.forEach(r => lines.push(s.columns.map(c => r[c.key]))); if (s.totals) lines.push(s.columns.map(c => s.totals[c.key] ?? '')); }
      lines.push([]); });
    const blob = new Blob(['\ufeff' + lines.map(l => l.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = last.type + '_' + (last.subtitle || '').replace(/[^\w-]+/g, '_') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }
  async function loadHist() {
    try { const h = await API.call('reports.history');
      $('#rptHist').innerHTML = h.slice(0, 8).map(r => `<div class="doc-row"><span class="nm">${esc(r.Report_Name)} <span class="muted">${esc(r.Date_From)} to ${esc(r.Date_To)}</span></span><span class="muted">${esc(r.Generated_At)}</span></div>`).join('') || '<div class="muted" style="font-size:13px">No reports run yet.</div>';
    } catch (e) { /* not critical */ }
  }
  return {
    async render(v) {
      v.innerHTML = `<div class="card no-print" style="margin-bottom:18px"><div class="filters" style="margin:0"><label class="fld"><span>Report</span><select id="rType">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
        <span id="rParams" style="display:contents"></span><button class="btn btn-primary" id="rRun"><i data-lucide="play"></i> Run report</button>
        <span id="rptActions" class="d-none" style="display:contents"><button class="btn btn-light" id="rPrint"><i data-lucide="printer"></i> Print / Save as PDF</button><button class="btn btn-light" id="rCsv"><i data-lucide="download"></i> Excel (CSV)</button></span></div></div>
        <div class="card" id="rptOut"><div class="empty">Choose a report and press <b>Run report</b>.</div></div>
        <div class="sec-title no-print"><i data-lucide="history"></i> Recently run</div><div id="rptHist" class="no-print"></div>`;
      icons();
      const setP = () => { $('#rParams').innerHTML = params($('#rType').value); }; setP(); $('#rType').onchange = setP;
      $('#rRun').onclick = async () => { const b = $('#rRun'); b.disabled = true; try { renderReport(await API.call('reports.run', collect($('#rType').value))); await loadHist(); } catch (e) { UI.toast(e.message, 'err'); } finally { b.disabled = false; } };
      $('#rPrint').onclick = () => window.print(); $('#rCsv').onclick = csv;
      await loadHist();
    }
  };
})());
