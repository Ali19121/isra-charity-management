# Security notes (read this, including the limits)

## What protects the system
- **Roles are enforced on the server.** The browser only hides buttons. Every action has an explicit role list, checked again inside the function. `runRoleMatrixTest` proves it for every action and role.
- **Passwords** are salted, stretched and combined with a server-only secret; they are never stored or logged in readable form. Wrong-password messages are identical for "no such user" and "wrong password". 5 failures lock the account for 15 minutes.
- **Sessions** are random 96-character tokens kept on the server, expire after inactivity (default 60 min), and die when the password changes or the user is deactivated.
- **Admin password change** needs a 6-digit code sent only to the Admin's Gmail (10 minutes, 3 tries).
- **Two-person rule:** whoever creates a case, entry or voucher cannot approve/verify it; the approver of a case cannot record its payment; the person who prepared a reconciliation cannot approve it.
- **Money controls:** no overspending, releases limited to the approved allocation, no double entries, no deletes, month close, reversal instead of correction.
- **Uploads:** only PDF/JPG/PNG, file content checked, 5 MB limit, stored in private Drive folders; Drive IDs/links are never sent to the browser; duplicate files are refused.
- **Input:** all text is cleaned (spreadsheet-formula injection blocked) and every value written to the page is escaped.
- **Audit:** every change is logged (who, what, before, after). Secrets are redacted from the log.
- **Site hardening:** a Content-Security-Policy, pinned CDN files with integrity hashes (a tampered library will not run), no referrer sent, and no search-engine indexing.

## Honest limits
1. **Apps Script cannot see the caller's IP or origin.** Protection relies on the secret token and server-side roles, not on the website address. The "IP" column in the audit log is therefore not filled.
2. **Anyone who can edit the Google Sheet or the Apps Script project can bypass the app.** Keep the owner's Google account protected with 2-step verification and share the sheet with as few people as possible. The self-check lists the editors.
3. **The token lives in the browser tab** (`sessionStorage`, cleared when the tab closes). Do not use the system on shared or untrusted computers.
4. **Password hashing is SHA-256 with extra rounds**, because Apps Script has no bcrypt/argon2. Use long passwords.
5. **Login lock-outs are per email address** (a determined attacker could still lock a user out for 15 minutes; the Admin can unlock).
6. **Backups are copies inside the same Google account.** Download a copy of the latest backup to a different place now and then.
7. GitHub Pages cannot set HTTP security headers, so the policy is a `<meta>` tag; some protections (such as clickjacking prevention) are therefore weaker than on a normal server.
8. The software was tested with the supplied automatic tests and has **not had an independent security review**. Have one done before storing very sensitive data.

## Routine
- Weekly: open **Settings > Security self-check** and **Audit Logs**; look for failed sign-ins and system errors.
- Monthly: reconcile and close the month; download a backup copy.
- When a person leaves: **User Management > Deactivate** the same day.
- When a password may be known to others: Admin sets a new one at once.
