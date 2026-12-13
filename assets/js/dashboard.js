/* dashboard.js - KPI cards + Chart.js charts from real sheet data. */
App.register('dashboard', (() => {
  let charts = [], state = { month: '', categoryId: '', status: '' }, cats = null;
  const NAVY = '#1E3A8A', GOLD = '#FBBF24', PALETTE = ['#1E3A8A', '#FBBF24', '#3b82f6', '#f59e0b', '#0ea5e9', '#6366f1', '#94a3b8', '#16a34a'];

  const KPIS = [
    ['monthlyAllocation', 'Monthly Approved Allocation', 'badge-check', 'gold', true],
    ['fundsReceived', 'Total Funds Received', 'download', '', true],
    ['expenditure', 'Total Charity Expenditure', 'heart-handshake', 'gold', true],
    ['outstandingAdvances', 'Outstanding Advances', 'clock-alert', 'bad', true],
    ['cashPeyarAli', 'Cash with Peyar Ali', 'wallet', '', true],
    ['cashDrMehmood', 'Cash with Dr. Mehmood Mughal', 'wallet-cards', '', true],
    ['availableBalance', 'Available Fund Balance', 'piggy-bank', 'gold', true],
    ['totalBeneficiaries', 'Total Beneficiaries', 'users', '', false],
    ['totalCases', 'Total Assistance Cases', 'folder-heart', '', false],
    ['pendingVouchers', 'Pending Vouchers', 'file-clock', 'bad', false]
  ];

  function countUp(el, target, money) {
    if (target === null || target === undefined) { el.textContent = '—'; return; }
    const dur = 900, t0 = performance.now();
    (function step(t) { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtPKR(target * e); if (p < 1) requestAnimationFrame(step); else el.textContent = fmtPKR(target); })(t0);
  }
  function mk(id, cfg) { const c = $('#' + id); if (!c) return; charts.push(new Chart(c, cfg)); }
  const noData = a => !a || !a.length || a.every(v => !v);

  function draw(d) {
    charts.forEach(c => c.destroy()); charts = [];
    Chart.defaults.font.family = 'Inter, system-ui, sans-serif'; Chart.defaults.color = '#475569';
    const ch = d.charts, short = m => { const [y, mo] = m.split('-'); return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+mo - 1] + " '" + y.slice(2); };
    const labels = ch.months.map(short), money = { callbacks: { label: c => ' PKR ' + fmtPKR(c.parsed.y ?? c.parsed.x ?? c.parsed) } };
    const common = { responsive: true, maintainAspectRatio: false, animation: { duration: 900 } };

    const set = (id, hasData, build) => { const box = $('#' + id).parentElement;
      if (!hasData) { box.innerHTML = '<div class="empty">No data yet</div>'; return; } build(); };

    set('chAlloc', !noData(ch.allocation) || !noData(ch.expenditure), () => mk('chAlloc', { type: 'bar', data: { labels, datasets: [
      { label: 'Allocation', data: ch.allocation, backgroundColor: NAVY, borderRadius: 6 }, { label: 'Expenditure', data: ch.expenditure, backgroundColor: GOLD, borderRadius: 6 }] },
      options: { ...common, plugins: { tooltip: money }, scales: { y: { ticks: { callback: v => fmtPKR(v / 1000) + 'k' } } } } }));

    set('chCat', ch.categories.some(c => c.cases), () => mk('chCat', { type: 'doughnut', data: { labels: ch.categories.map(c => c.name), datasets: [{ data: ch.categories.map(c => c.cases), backgroundColor: PALETTE, borderWidth: 2, borderColor: '#fff', hoverOffset: 14 }] },
      options: { ...common, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } } } }));

    set('chTrend', !noData(ch.trendCases), () => mk('chTrend', { type: 'line', data: { labels, datasets: [
      { label: 'Cases', data: ch.trendCases, borderColor: NAVY, backgroundColor: 'rgba(30,58,138,.12)', fill: true, tension: .35, pointRadius: 3, yAxisID: 'y' },
      ...(noData(ch.trendAmount) ? [] : [{ label: 'Amount (PKR)', data: ch.trendAmount, borderColor: GOLD, tension: .35, pointRadius: 3, yAxisID: 'y1' }])] },
      options: { ...common, interaction: { mode: 'index', intersect: false }, scales: { y: { beginAtZero: true }, y1: { position: 'right', grid: { drawOnChartArea: false }, display: !noData(ch.trendAmount), ticks: { callback: v => fmtPKR(v / 1000) + 'k' } } } } }));

    set('chBen', ch.provinces.length > 0, () => mk('chBen', { type: 'bar', data: { labels: ch.provinces.map(p => p.name), datasets: [{ label: 'Beneficiaries', data: ch.provinces.map(p => p.count), backgroundColor: NAVY, borderRadius: 6 }] },
      options: { ...common, indexAxis: 'y', plugins: { legend: { display: false } } } }));

    set('chCust', ch.custodians.length > 0, () => mk('chCust', { type: 'bar', data: { labels: ch.custodians.map(c => c.name), datasets: [{ label: 'Balance', data: ch.custodians.map(c => c.balance), backgroundColor: [NAVY, GOLD, '#3b82f6'], borderRadius: 8 }] },
      options: { ...common, plugins: { legend: { display: false }, tooltip: money } } }));
  }

  async function load(silent) {
    const grid = $('#kpiGrid'); if (!silent) grid.style.opacity = .5;
    try {
      const d = await API.call('dashboard.summary', state);
      if (!cats) { cats = d; fillFilters(d); }
      grid.style.opacity = 1;
      KPIS.forEach(([k, , , , isMoney]) => { const el = $('#kv_' + k); if (el) silent ? (el.textContent = d.kpis[k] === null || d.kpis[k] === undefined ? '\u2014' : fmtPKR(d.kpis[k])) : countUp(el, d.kpis[k], isMoney); });
      draw(d);
      $('#asOf').textContent = d.asOf === 'DEMO' ? 'Sample data (demo)' : 'Updated ' + d.asOf;
    } catch (e) { App.handleError(e, null); grid.style.opacity = 1; }
  }

  function fillFilters(d) {
    $('#fCat').innerHTML = '<option value="">All categories</option>' + d.categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    $('#fStatus').innerHTML = '<option value="">All statuses</option>' + d.statuses.map(s => `<option>${esc(s)}</option>`).join('');
  }

  return {
    async render(v) {
      state = { month: '', categoryId: '', status: '' }; cats = null;
      v.innerHTML = `
        <div class="filters">
          <label class="fld"><span>Month</span><input type="month" id="fMonth"></label>
          <label class="fld"><span>Category</span><select id="fCat"><option value="">All categories</option></select></label>
          <label class="fld"><span>Case status</span><select id="fStatus"><option value="">All statuses</option></select></label>
          <button class="btn btn-primary" id="fApply"><i data-lucide="filter"></i> Apply</button>
          <button class="btn btn-light" id="fReset"><i data-lucide="rotate-ccw"></i> Reset</button>
          <span class="muted" id="asOf" style="margin-left:auto;font-size:12px"></span>
        </div>
        <div class="kpi-grid" id="kpiGrid">${KPIS.map(([k, label, ico, tone, money]) => `
          <div class="card kpi ${tone}"><i class="kpi-corner a"></i><i class="kpi-corner b"></i>
            <div class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-ico"><i data-lucide="${ico}"></i></span></div>
            <div class="kpi-val">${money ? '<small>PKR</small>' : ''}<span id="kv_${k}">0</span></div></div>`).join('')}</div>
        <div class="chart-grid">
          <div class="card span-8"><h3><i data-lucide="bar-chart-3"></i> Monthly Allocation vs Expenditure</h3><div class="chart-box"><canvas id="chAlloc"></canvas></div></div>
          <div class="card span-4"><h3><i data-lucide="pie-chart"></i> Category-wise Assistance</h3><div class="chart-box"><canvas id="chCat"></canvas></div></div>
          <div class="card span-8"><h3><i data-lucide="trending-up"></i> Monthly Charity Trends</h3><div class="chart-box"><canvas id="chTrend"></canvas></div></div>
          <div class="card span-4"><h3><i data-lucide="map-pin"></i> Beneficiaries by Province</h3><div class="chart-box"><canvas id="chBen"></canvas></div></div>
          <div class="card span-6"><h3><i data-lucide="landmark"></i> Custodian-wise Cash Balances</h3><div class="chart-box"><canvas id="chCust"></canvas></div></div>
        </div>`;
      icons();
      $('#fApply').onclick = () => { state = { month: $('#fMonth').value, categoryId: $('#fCat').value, status: $('#fStatus').value }; load(); };
      $('#fReset').onclick = () => { $('#fMonth').value = ''; $('#fCat').value = ''; $('#fStatus').value = ''; state = { month: '', categoryId: '', status: '' }; load(); };
      await load();
    },
    refresh() { return load(true); },
    destroy() { charts.forEach(c => c.destroy()); charts = []; }
  };
})());
