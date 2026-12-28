# Monthly Attendance Portal (Firebase)

Plain HTML/CSS/JS — no build step. Uses Firebase Auth, Firestore and Storage (SDK 13.4.0). Analytics is loaded when supported; the Realtime Database is connected but its rules are locked (`database.rules.json`).

## Setup
1. Create a Firebase project. Enable **Authentication → Email/Password**, **Firestore** and **Storage**.
2. `js/firebase.js` already contains the config for project `monthly-attendance-dd391`.
3. In Authentication → Users, add `admin@attendance.portal` with a password you choose.
   (Teachers log in with a *username*; the app turns it into `username@attendance.portal`.)
4. In Firestore, create document `users/<the admin's UID>` with fields:
   `role: "admin"`, `name: "Administrator"`, `username: "admin"`, `active: true`.
5. Deploy: `firebase deploy --only firestore:rules,storage,database,hosting`
   (or run locally with `firebase emulators:start` / any static server — it must be served over http(s), not opened as a file).
6. Sign in at `/index.html` as `admin`.

## First use
- **Teachers & Classes → Import wing workbook**: pick a wing and upload its Excel workbook
  (one sheet per class: S.No / G.R.No / Name…). Classes and student lists are created.
- Add a teacher for each class (name, username, password). Teachers sign in and file the month.
- **Dashboard** shows who has not filed, with a *Remind* button. **Export** downloads wing-wise / month-wise Excel.

## Notes
- Teachers publish → the register locks; admin can **Re-open** it from Wing Records.
- Admin cannot reset a teacher's password from the browser (needs the Admin SDK). Teachers can change their own
  password; otherwise delete the login in the Firebase console and re-add the teacher with a new username.
- Removing a teacher in the app blocks their access but the Auth username stays reserved.

## What the admin can do
- **Settings** – change the school name (used on the login page, every Excel file and the header) and the logo.
- **Teachers & Classes → pencil icon** – edit a teacher's name, ID number (PNET), wing, class / section and shift;
  or edit / rename a class / section. The pencil next to a class also changes its ID number and shift.
- **Export → Student lists** – *All students* (one sheet: wing, class / section, G.R. No, name, father, teacher)
  and *Wing-wise* (summary + one sheet per wing, or a single wing).
- **Export → Attendance** – month-wise / wing-wise attendance workbook. Every export is also saved to
  Firebase Storage (`exports/…`) and listed under **Saved exports**.

## Rules
`firestore.rules` and `storage.rules` must be published (Firebase console → Rules, or
`firebase deploy --only firestore:rules,storage`). Highlights:
- only the admin creates / edits users, classes, settings, reminders and saved exports;
- a teacher can read only their own class, edit only its student list, and write only their own draft register;
- a published register is locked until the admin re-opens it;
- `settings/school` and `branding/*` are public-read so the login page can show the school name and logo.

## Fee No & icons
- Every student now has a **Fee No** next to the G.R. No: in the teacher register, the class student list (add / paste list: `G.R. No, Fee No, Name, Father`),
  the admin register view, the Excel import (a column headed "Fee No" is picked up automatically) and every Excel export.
  Existing students keep working — their Fee No is simply blank until filled in.
- **Favicon**: `img/favicon.svg` (+ PNG / `favicon.ico` fallbacks) is bundled. Once you upload the school logo in
  *Settings → School logo*, the browser tab icon switches to that logo automatically on the login, admin and teacher pages.

## Install as an app
The portal is a PWA (`manifest.webmanifest` + `sw.js`). Served over https (Firebase Hosting), an **Install app** button appears on
Chrome / Edge / Android; on iPhone use Share → Add to Home Screen. It then opens full-screen with its own icon.

## Vice Principal (VP) portal
- Admin → **Teachers & Classes → Vice Principals → Add VP** creates a VP login (role `vp`). The VP signs in on the same login page and lands on `vp.html`.
- Each VP is tied to **one wing** (chosen by the admin; it can be changed in the Vice Principals list) and sees only that wing's classes, teachers, students and attendance. Rules enforce this on the server.
- The VP can **read and edit**: every class's monthly student attendance (present / absent / status / reason, Draft or Published), teacher details (name, ID number, active), **adding and deleting teachers** (own wing), **Excel export of student details** (this class or the whole wing), and all student details (G.R. No, Fee No, name, father, add / remove students). The dashboard lists students absent more than 3 days.
- **Removing a student** (teacher or VP) asks for a reason: TC, or Transfer (choose another campus / another school / other, then enter the campus or school name). The student leaves the class list and future registers, and appears under "Removed students" with the reason and date.
- Works on phones: bottom navigation, tables turn into cards, and edit windows open full-width.
- **Publish the updated rules**: `firebase deploy --only firestore:rules,hosting`.

## Download the app
The portal is an installable app (PWA). On the login page and inside every portal there is a **Download app** button: it installs directly on Android / Chrome / Edge, and on iPhone it shows the steps (Share → Add to Home Screen). It needs the site to be opened over **https** (Firebase Hosting does this).
For a Play Store `.apk`, paste your hosted URL into https://www.pwabuilder.com and download the Android package.

## Changing a teacher's password (VP / admin) — one-time setup
Firebase does not let a browser change someone else's password, so this uses a tiny Cloud Function (`functions/index.js`). A VP can only change passwords of teachers **in their own wing**.
1. Your Firebase project must be on the **Blaze** (pay-as-you-go) plan; usage for a school is normally free.
2. `cd functions && npm install && cd ..`
3. `firebase deploy --only functions`
Until it is deployed, the VP can still change the teacher's name; only the password field will show a "not set up yet" message.
