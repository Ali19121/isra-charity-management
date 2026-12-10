/* api.js - Phase 4. Paste your Apps Script /exec URL below (a public endpoint, not a secret).
   While API_URL is still the placeholder the app runs in DEMO MODE with sample data (no backend, nothing saved).
   POST uses text/plain so the browser sends a "simple request" (no CORS preflight). */
const CONFIG = { API_URL: 'https://script.google.com/macros/s/AKfycbw0XVjENaSq99q-XdP5PZDaNQ7TBugmLXXxgYMaU35Y6CYJbfAL7m8hw2_UM-segUM8ng/exec' };
const DEMO = CONFIG.API_URL.indexOf('PASTE_') === 0;

const API = {
  async call(action, payload = {}) {
    if (DEMO) return DemoData.handle(action, payload);
    const token = sessionStorage.getItem('icms_token') || '';
    const res = await fetch(CONFIG.API_URL, {
      method: 'POST', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload, token, requestId: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())) })
    });
    const json = await res.json();
    if (!json.ok) { const e = new Error(json.error.message); e.code = json.error.code; throw e; }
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
