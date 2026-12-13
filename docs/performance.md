# Speed and live updates

## What you can expect (honest numbers)
- A request to Google Apps Script always has a fixed travel cost (the browser goes to Google, Google starts your script, the answer comes back). Typically **0.4 to 1.2 seconds**, and the first request after the system has been idle can take **1 to 3 seconds** ("cold start"). This cannot be removed from the browser side.
- What this version removes is everything *extra*: repeated sheet reading, repeated waiting, and waiting for things that did not change.
- The small chip at the top (`⚡ 640 ms`) shows the real time of your last request; hover it to see how much of that was the server.

## What was done
1. **Server memory:** every sheet is read from the spreadsheet at most once per request, and kept in Google's shared cache between requests. Each write bumps a version number, so a reader can never see old data after a change made through the app. A hand edit in the spreadsheet is noticed by an automatic `onEdit` trigger. (`clearCache` in the editor forces a full refresh.)
2. **One trip instead of several:** screens that need two things (Cash, Charity Assistance) now ask for both in one request. The extra "am I still signed in?" request on page reload is gone.
3. **Browser memory:** a screen you already opened comes back instantly. Any change you make, or anyone else makes, clears it.
4. **Live updates:** every 8 seconds the browser asks a tiny question, "has anything changed?". If yes, the open screen refreshes by itself (the dot at the top flashes blue). Your own changes show at once. Typed form text and filters are never lost. The check stops while the tab is hidden and does **not** keep a session alive, so the auto sign-out still works.
5. **Warm-up:** after sign-in the screens people open next are loaded quietly in the background.
6. **Smaller writes:** an update that changes several cells is written in one operation.

## About "real time in 1 second"
Google Apps Script has no push connection, so a change made by another person appears on your screen within **about 8 to 10 seconds**, not instantly. Your own changes appear immediately. If you need it faster you can lower the number `8000` in `assets/js/app.js` (`setInterval(App.poll, 8000)`), but each check is a request to Google, so very low values will use up Apps Script's daily running-time allowance when many people are signed in. 5000 is a reasonable lower limit for a small team.

## Measuring
Run `runSpeedTest` in the Apps Script editor to see the server time of each main screen, and `runPhase11Tests` to check that the cache never shows old data.

## If data ever looks old
Reload the page (Ctrl+Shift+R). If the spreadsheet itself was changed in a way the trigger cannot see (for example by another script), run `clearCache` in the editor.
