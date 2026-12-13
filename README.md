# ISRA CHARITY MANAGEMENT SYSTEM

Charity fund management for Isra Islamic Foundation: monthly allocation, fund release, cash custody, advances, beneficiaries, assistance cases, vouchers, reconciliation, reports and a full audit trail.

**Architecture:** GitHub Pages (this site) -> Google Apps Script web app (all logic and security) -> Google Sheets (database) and Google Drive (private documents).

```
index.html            the app (sign-in + all screens)
assets/css/           style.css, responsive.css
assets/js/            app.js, config.js (your URL), api.js, auth.js, boot.js and one file per module
assets/images/        logo
docs/                 setup.md, database.md, deployment.md, security.md, user-guide.md, performance.md
```

The Apps Script backend lives separately (`final-backend/`, pasted into the Google Sheet's Apps Script project). It is not part of this site.

**Start here:** `docs/setup.md`, then `docs/deployment.md`. Read `docs/security.md` before going live.

No secrets are stored in this repository. `assets/js/config.js` holds only the public web-app URL; the spreadsheet ID, Drive folder IDs and the password secret exist only inside Apps Script.
