# Vehicle Diary

Track refuelling, services, expenses, trips and reminders for every car, bike and scooter at home.

- Mileage between full tanks, cost per km, monthly and yearly charts
- Reminders by distance, by date, or whichever comes first
- Imports CSV exports from Drivvo; exports a full backup or a spreadsheet
- Works offline. Records stay in the browser on your device unless you choose to sign in
- Optional Google sign-in: saves records online, brings them back on another phone, and merges changes made on both
- Shared vehicles: invite family, who see everything and change only their own entries; drivers, who log fuel, trips and fares and see only their own; or managers, who can change everything

Plain HTML, CSS and JavaScript with no build step. Open `index.html` through any web server.
`tools/test-logic.js` checks the calculations and `tools/test-app.js` drives the app. Fonts: Barlow (SIL Open Font License).

## Sign-in and sharing

`cloud-config.js` names the Firebase project; `null` there switches both off. To use your own, create a Firebase project with Google sign-in and a Firestore database, publish `firestore.rules` there, add the site to the authorised domains, and put the web app's `firebaseConfig` in `cloud-config.js`. The free plan is enough.

`tools/test-rules.js` checks the rules and `tools/test-cloud.js` runs several phones and people together, both against the Firestore emulator.
