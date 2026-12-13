# Deployment

## A. Publish the web app (backend)
1. Apps Script: **Deploy > New deployment > Web app**.
2. **Execute as: Me.** **Who has access: Anyone.** ("Anyone" is required so the GitHub page can call it. Every real action still needs a login token and the right role, checked on the server.)
3. Deploy, authorize, copy the **Web app URL** (ends with `/exec`).
4. Later code changes: **Deploy > Manage deployments > pencil > Version: New version > Deploy**. The URL stays the same. Never create a new deployment for a change, or the URL changes.

Test: open `<URL>?action=ping` in a browser. You should see `{"ok":true,...}`.

## B. Publish the site (frontend) on GitHub Pages
1. Create a GitHub repository (for example `isra-charity-management`). A **private** repository with GitHub Pages needs a paid plan; a public one is fine because the site contains no secrets.
2. Open `assets/js/config.js` and paste your `/exec` URL into `API_URL`.
3. Upload `index.html`, `robots.txt`, `README.md`, and the `assets` and `docs` folders to the repository root (Add file > Upload files). Commit.
4. **Settings > Pages > Branch: main, folder: / (root) > Save.** After a minute the site is at `https://<name>.github.io/<repo>/`.
5. Press **Ctrl + Shift + R** after every update to avoid seeing an old copy.

## C. First-day checks
1. Sign in as Admin. Create the other users in **User Management** (give each a strong password and tell them privately).
2. Sign in as each role in a separate browser/profile and confirm they only see what they should.
3. Record the President's approval, release funds, issue an advance, add a beneficiary, a case, approve and pay it, add a voucher, verify it.
4. Open **Settings > Security self-check** and clear every warning.

## D. If something breaks
| Symptom | Likely cause |
|---|---|
| Page has no design | Files uploaded into a sub-folder, or old cache. Check the file paths, then Ctrl+Shift+R. |
| Yellow DEMO MODE bar | `API_URL` still has the placeholder. |
| "Failed to fetch" at login | Wrong URL, or the web app is not set to *Anyone*, or it was never re-deployed after a change. |
| Page blank after editing `index.html` | Check the Content-Security-Policy `<meta>` line and the CDN `integrity` hashes were not altered. |
| "ALL_ROLES is not defined" | `Permissions` file must be above `Code`. |
