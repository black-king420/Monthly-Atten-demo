# Attendance Portal (React + Vite)

    npm install
    npm run dev                      # local
    npm run build
    firebase deploy --only hosting,firestore:rules

Functions: `cd functions && npm install`, then `firebase deploy --only functions`.

- `src/pages/Login.jsx` is a React component.
- `src/portals/*.js` (admin, VP, teacher) still use the original DOM code, hosted by `src/pages/Portal.jsx`.
# Monthly-Atten-demo
