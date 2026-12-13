/* api.js - talks to the Apps Script web app (URL comes from config.js). Do not edit. */

/* Reads that are safe to remember in the browser. Any write clears the memory. A change by someone else clears it too
   (the app asks the server every few seconds "has anything changed?"), so remembered data is never shown for long. */
const READ_ACTIONS = new Set(['dashboard.summary', 'beneficiaries.list', 'beneficiaries.get', 'categories.list', 'assistance.list', 'assistance.get', 'funds.list',
  'cash.balances', 'cash.list', 'vouchers.list', 'vouchers.awaiting', 'approvals.queue', 'approvals.history', 'recon.list', 'recon.get', 'reports.history',
  'users.list', 'settings.list', 'backup.list', 'audit.list', 'errors.list', 'beneficiaries.listDocuments']);
const NOT_WRITES = new Set(['sync.version', 'reports.run', 'security.run', 'beneficiaries.checkCnic', 'beneficiaries.getDocument', 'vouchers.getFile', 'requestPasswordCode', 'me']);

const API = {
  cache: new Map(), inflight: new Map(), onTiming: null,
  key(action, payload) { return action + '|' + JSON.stringify(payload || {}); },
  clear(prefix) { if (!prefix) { this.cache.clear(); return; } for (const k of [...this.cache.keys()]) if (k.startsWith(prefix)) this.cache.delete(k); },
  _put(k, data) { this.cache.set(k, JSON.stringify(data)); if (this.cache.size > 80) this.cache.delete(this.cache.keys().next().value); },
  _err(e) { const x = new Error(e.message); x.code = e.code; return x; },
  async _post(body, quiet) {
    const t0 = performance.now();
    const res = await fetch(CONFIG.API_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ token: sessionStorage.getItem('icms_token') || '', requestId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())) }, body)) });
    const json = await res.json();
    if (!quiet && this.onTiming) this.onTiming(Math.round(performance.now() - t0), json.ms);
    return json;
  },
  /** One request. Reads are served from memory when nothing has changed. */
  async call(action, payload = {}, opts = {}) {
    const cacheable = READ_ACTIONS.has(action) && opts.cache !== false, k = cacheable ? this.key(action, payload) : null;
    if (k && this.cache.has(k)) return JSON.parse(this.cache.get(k));
    if (k && this.inflight.has(k)) return JSON.parse(await this.inflight.get(k));         // same read already on its way: share it
    const run = (async () => {
      if (DEMO) return JSON.stringify(await DemoData.handle(action, payload));
      const json = await this._post({ action, payload });
      if (!json.ok) throw this._err(json.error);
      return JSON.stringify(json.data);
    })();
    if (k) this.inflight.set(k, run);
    try {
      const str = await run, data = JSON.parse(str);
      if (k) this._put(k, data); else if (!NOT_WRITES.has(action)) this.clear();         // a write happened: forget remembered reads
      return data;
    } finally { if (k) this.inflight.delete(k); }
  },
  /** Several READS in one round trip: api.batch([['cash.balances'], ['cash.list', {page:1}]]) -> [balances, list]. */
  async batch(calls) {
    const keys = calls.map(([a, p]) => READ_ACTIONS.has(a) ? this.key(a, p) : null);
    if (keys.every(k => k && this.cache.has(k))) return keys.map(k => JSON.parse(this.cache.get(k)));
    if (DEMO) return Promise.all(calls.map(([a, p]) => this.call(a, p || {})));
    const json = await this._post({ action: 'batch', calls: calls.map(([a, p]) => ({ action: a, payload: p || {} })) });
    if (!json.ok) throw this._err(json.error);
    return json.data.map((r, i) => { if (!r.ok) throw this._err(r.error); if (keys[i]) this._put(keys[i], r.data); return r.data; });
  },
  /** "Has anything changed?" Tiny request; does not count as activity (so it cannot keep a session alive). */
  async version() {
    if (DEMO) return { v: 'demo', a: 'demo' };
    const json = await this._post({ action: 'sync.version' }, true);
    if (!json.ok) throw this._err(json.error);
    return json.data;
  }
};

/* ---- sample data used ONLY in demo mode ---- */
const DemoData = {
  users: [
    { User_ID: 'USR-0001', Full_Name: 'System Administrator', Email: 'admin@gmail.com', Role: 'Admin', Status: 'Active', Last_Login_At: '2026-12-10 09:00:00' },
    { User_ID: 'USR-0002', Full_Name: 'Accounts Officer', Email: 'accounts@example.com', Role: 'Accounts', Status: 'Active', Last_Login_At: '' },
    { User_ID: 'USR-0003', Full_Name: 'Data Operator', Email: 'data@example.com', Role: 'Data Entry', Status: 'Active', Last_Login_At: '' }
  ],
  async handle(action, p) {
    await new Promise(r => setTimeout(r, 450));
    if (action === 'login') return { token: 'demo', expiresInMinutes: 60, user: this.users[0] };
    if (action === 'logout') return { loggedOut: true };
    if (action === 'me') return this.users[0];
    if (action === 'users.list') return this.users;
    if (action === 'dashboard.summary') return this.dashboard();
    if (action === 'beneficiaries.list') { const rows = [
      { Beneficiary_ID: 'BEN-000001', Full_Name: 'Muhammad Aslam', Father_Husband_Name: 'Abdul Karim', CNIC: '41301-1234567-1', Contact_Number: '03001234567', Province: 'Sindh', District: 'Hyderabad', City: 'Qasimabad', Address: 'Street 4', Family_Size: 6, Occupation: 'Labour', Monthly_Income: 18000, Registration_Date: '2026-11-02', Registration_Source: 'Office', Status: 'Active', Remarks: '', Has_Documents: true },
      { Beneficiary_ID: 'BEN-000002', Full_Name: 'Bibi Fatima', Father_Husband_Name: 'Noor Muhammad', CNIC: '41302-7654321-2', Contact_Number: '03111234567', Province: 'Sindh', District: 'Matiari', City: 'Hala', Address: 'Near school', Family_Size: 4, Occupation: 'Housewife', Monthly_Income: 0, Registration_Date: '2026-11-15', Registration_Source: 'Referral', Status: 'Active', Remarks: '', Has_Documents: false }];
      return { total: 2, page: 1, pageSize: 25, districts: ['Hyderabad', 'Matiari'], rows }; }
    if (action === 'beneficiaries.get') return (await this.handle('beneficiaries.list')).rows[0];
    if (action === 'beneficiaries.listDocuments') return [{ id: 'demo1', name: 'CNIC Copy - 20261102 - cnic.png', mimeType: 'image/png', size: 120000, created: '2026-11-02 10:00' }];
    if (action === 'beneficiaries.checkCnic') return { valid: true, exists: false };
    if (action === 'categories.list') return [{ Category_ID: 'CAT-001', Category_Name: 'Ration Assistance', Status: 'Active', Description: '' }, { Category_ID: 'CAT-005', Category_Name: 'Medical Assistance', Status: 'Active', Description: '' }];
    if (action === 'assistance.list') { const rows = [
      { Assistance_ID: 'AST-000001', Application_Date: '2026-12-01', Beneficiary_ID: 'BEN-000001', Beneficiary_Name: 'Muhammad Aslam', Category_ID: 'CAT-001', Category_Name: 'Ration Assistance', Assistance_Description: 'Monthly ration', Requested_Amount: 8000, Approved_Amount: 8000, Disbursed_Amount: 0, Case_Status: 'Approved', Verification_Status: 'Verified', Created_By: 'USR-0003', Remarks: '' },
      { Assistance_ID: 'AST-000002', Application_Date: '2026-12-05', Beneficiary_ID: 'BEN-000002', Beneficiary_Name: 'Bibi Fatima', Category_ID: 'CAT-005', Category_Name: 'Medical Assistance', Assistance_Description: 'Eye operation support', Requested_Amount: 25000, Approved_Amount: 0, Disbursed_Amount: 0, Case_Status: 'Submitted', Verification_Status: 'Pending', Created_By: 'USR-0003', Remarks: '' }];
      return { total: 2, page: 1, pageSize: 25, counts: { All: 2, Draft: 0, Submitted: 1, Approved: 1, Rejected: 0, Disbursed: 0, Closed: 0 }, rows }; }
    if (action === 'assistance.get') return Object.assign((await this.handle('assistance.list')).rows[1], { Beneficiary_Contact: '03111234567', Beneficiary_Location: 'Hala, Matiari', History: [] });
    if (action === 'funds.list') return { defaultAmount: 800000, summary: { approvedTotal: 800000, releasedTotal: 600000, withAccounts: 200000 }, rows: [
      { Allocation_ID: 'ALC-000001', Financial_Month: '2026-12', Allocation_Date: '2026-12-01', Approved_Amount: 800000, Approved_By: 'President', Approval_Reference: 'PRES/2026/114', Approval_Status: 'Approved', Released: 600000, Remaining: 200000, Remarks: '' }] };
    if (action === 'cash.balances') return { custodians: [{ key: 'acc', name: 'Accounts', balance: 200000, note: 'Approved allocations not yet released' }, { key: 'peyar', name: 'Peyar Ali', balance: 420000, note: 'Cash in hand' }, { key: 'dr', name: 'Dr. Mehmood Mughal', balance: 180000, note: 'Cash in hand (advance)' }], outstandingAdvances: 180000, approvedTotal: 800000, releasedTotal: 600000, spentTotal: 0 };
    if (action === 'cash.list') return { total: 2, page: 1, pageSize: 25, rows: [
      { Transaction_ID: 'TXN-000002', Transaction_Date: '2026-12-03', Transaction_Type: 'Advance Issued', From_Custodian: 'Peyar Ali', To_Custodian: 'Dr. Mehmood Mughal', Amount: 180000, Reference_Number: 'ADV-1', Description: '', Transaction_Status: 'Pending', Entered_By: 'USR-0002' },
      { Transaction_ID: 'TXN-000001', Transaction_Date: '2026-12-02', Transaction_Type: 'Fund Release', From_Custodian: 'Accounts', To_Custodian: 'Peyar Ali', Amount: 600000, Reference_Number: 'REL-1', Description: '', Transaction_Status: 'Verified', Entered_By: 'USR-0002' }] };
    if (action === 'vouchers.awaiting') return { rows: [{ Assistance_ID: 'AST-000001', Beneficiary_Name: 'Muhammad Aslam', Category_Name: 'Ration Assistance', Paid: 8000, Paid_By_Custodian: 'Dr. Mehmood Mughal', Payment_Date: '2026-12-02', Days: 9, Submitted: 0, Verified: 0, Remaining_To_Submit: 8000 }], totalPaid: 8000, totalRemaining: 8000 };
    if (action === 'vouchers.list') return { total: 0, page: 1, pageSize: 25, counts: { All: 0, Pending: 0, Verified: 0, Rejected: 0 }, rows: [] };
    if (action === 'approvals.queue') return { counts: { cases: 1, vouchers: 0, transactions: 1 }, cases: [{ id: 'AST-000002', who: 'Bibi Fatima', amount: 25000, days: 3 }], vouchers: [], transactions: [{ id: 'TXN-000002', type: 'Advance Issued', amount: 180000, days: 1 }] };
    if (action === 'approvals.history') return { total: 1, page: 1, pageSize: 25, types: ['Assistance Approval'], rows: [{ Created_At: '2026-12-02 10:00:00', Approval_Type: 'Assistance Approval', Reference_ID: 'AST-000001', Reference_Type: 'Assistance_Records', Approval_Status: 'Approved', Approved_By: 'USR-0002', Approval_Reference: '', Remarks: '' }] };
    if (action === 'recon.list') return [{ month: '2026-12', state: 'Open', difference: 0 }, { month: '2026-11', state: 'Closed', difference: 0 }];
    if (action === 'recon.get') return { month: '2026-11', state: 'Open', monthEnded: true, pendingEntries: 0, pendingVouchers: 0, saved: [], lines: [{ key: 'acc', name: 'Accounts', opening: 0, receipts: 800000, sentOn: 600000, expenditure: 0, expected: 200000, consistent: true }, { key: 'peyar', name: 'Peyar Ali', opening: 0, receipts: 600000, sentOn: 180000, expenditure: 0, expected: 420000, consistent: true }, { key: 'dr', name: 'Dr. Mehmood Mughal', opening: 0, receipts: 180000, sentOn: 0, expenditure: 8000, expected: 172000, consistent: true }] };
    if (action === 'reports.history') return [];
    if (action === 'reports.run') return { title: 'Demo report', subtitle: 'sample', generatedAt: 'DEMO', generatedBy: 'demo', reportId: 'RPT-DEMO', type: 'demo', sections: [{ title: 'Summary', kv: [['Sample figure', 800000, 'money']] }] };
    if (action === 'audit.list') return { total: 1, page: 1, pageSize: 50, modules: ['Auth'], actions: ['LOGIN'], rows: [{ Log_ID: 'LOG-000001', Timestamp: '2026-12-11 09:00:00', User_ID: 'USR-0001', Action: 'LOGIN', Module: 'Auth', Record_ID: 'USR-0001', Old_Value: '', New_Value: '' }] };
    if (action === 'errors.list') return [];
    if (action === 'settings.list') return [{ key: 'SESSION_TIMEOUT_MINUTES', value: 60, editable: true, label: 'Auto sign-out after (minutes of inactivity)', type: 'int', min: 5, max: 480, help: '60 or less is recommended.' }, { key: 'CURRENCY', value: 'PKR', editable: false, label: 'CURRENCY', help: 'Fixed' }];
    if (action === 'backup.list') return { backups: [{ name: 'ICMS-backup-2026-12-11_0200', created: '2026-12-11 02:00', sizeKB: 240 }], count: 1, dailyTrigger: true };
    if (action === 'security.run') return { summary: { PASS: 2, WARN: 1, FAIL: 0 }, checks: [{ level: 'PASS', area: 'Database', text: 'Spreadsheet sharing: PRIVATE' }, { level: 'WARN', area: 'Users', text: 'Demo data only' }, { level: 'PASS', area: 'Controls', text: 'Two-person rule is ON' }] };
    if (action === 'requestPasswordCode') return { sentTo: 'ad***@gmail.com', expiresInMinutes: 10 };
    return { demo: true };
  },
  dashboard() {
    const months = []; const d = new Date();
    for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); months.push(x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2)); }
    const exp = [610, 720, 690, 780, 640, 800, 750, 700, 790, 760, 730, 520].map(v => v * 1000);
    return {
      asOf: 'DEMO', filters: {},
      kpis: { monthlyAllocation: 800000, fundsReceived: 800000, expenditure: 520000, outstandingAdvances: 180000, cashPeyarAli: 100000, cashDrMehmood: 180000, availableBalance: 280000, totalBeneficiaries: 412, totalCases: 138, pendingVouchers: 9 },
      charts: {
        months, allocation: months.map(() => 800000), expenditure: exp,
        trendCases: [41, 52, 47, 60, 44, 66, 58, 51, 63, 59, 55, 38], trendAmount: exp,
        categories: [['Ration Assistance', 52, 180000], ['Marriage Assistance', 11, 150000], ['Hand Pump Installation', 9, 90000], ['House / Roof Repair', 14, 70000], ['Medical Assistance', 33, 200000], ['Education Assistance', 12, 40000], ['Other Charity', 7, 20000]].map(c => ({ name: c[0], cases: c[1], amount: c[2] })),
        provinces: [{ name: 'Sindh', count: 330 }, { name: 'Punjab', count: 48 }, { name: 'Balochistan', count: 22 }, { name: 'Khyber Pakhtunkhwa', count: 12 }],
        custodians: [{ name: 'Accounts', balance: 0 }, { name: 'Peyar Ali', balance: 100000 }, { name: 'Dr. Mehmood Mughal', balance: 180000 }]
      },
      categories: [], statuses: ['Draft', 'Submitted', 'Approved', 'Disbursed', 'Rejected', 'Closed']
    };
  }
};
