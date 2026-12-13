# Setup (one time, about 45 minutes)

You need: a Google account that will own the system, a GitHub account, and the project files.

## 1. Create the database
1. Create a **new Google Sheet** (name it `ISRA CHARITY DATABASE`). Keep it **Restricted** (never "anyone with the link").
2. **Extensions > Apps Script**. Rename the project `ISRA CHARITY MANAGEMENT SYSTEM`.
3. **Project Settings (gear) > Time zone** = `(GMT+05:00) Karachi`.

## 2. Add the backend files
Create one script file per file in `final-backend/` and paste each file's code (the file name without `.gs`). The files may be in any order **except** `Permissions` must be above `Code` (put `Code` last). Also add the files in `final-backend/tests/` if you want the self-tests.

Files: Setup, Config, Utilities, Database, AuditLogs, Permissions, Auth, Dashboard, Beneficiaries, Assistance, CashManagement, Funds, Approvals, Vouchers, Reconciliation, Reports, SystemAdmin, GoLive, Code.

## 3. Prepare the database (run each once, from the editor: pick the function, press Run)
1. `initializeDatabase` (creates the 12 sheets, categories, settings)
2. In `Setup.gs` set `APPLY_PROPOSED_CHANGES: true`, then run `migrateSchema`
3. `setupPhase6`, `setupPhase7`, `setupPhase8`, `setupPhase9`, `setupPhase10`
4. Open the `Users` sheet. In row `USR-0001` put the **Admin's Gmail address** in `Email`.
5. `setFirstAdminPassword` (a box asks for the first Admin password: at least 10 characters, letters and numbers)
6. `installDailyBackup` (nightly backup at about 2 AM)

The first runs ask for permission (Sheets, Drive, Gmail send, triggers). Click Review permissions > your account > Advanced > Go to project > Allow.

## 4. Run the tests
Run these and read the log (every line should say PASS): `runPhase1Tests`, `runPhase3Tests`, `runPhase5Tests`, `runPhase6Tests`, `runPhase7Tests`, `runPhase8Tests`, `runPhase9Tests`, `runPhase10Tests`, `runPhase11Tests`, then `runRoleMatrixTest` (press Run again if it says to). `runSpeedTest` prints how fast each screen is on the server. Finally run `runSecurityAudit` and fix every WARN or FAIL.

## 5. Deploy and connect
See `deployment.md`.

## 6. Start clean for real use
The tests leave test records behind. When you are ready to go live, run `goLiveCleanup` once (it takes a backup, shows what will be cleared, and asks you to type `DELETE ALL DATA`). Your real Admin, settings and categories are kept.
