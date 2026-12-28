/* Lets an admin (any user) or a Vice Principal (teachers of their own wing only) set a new password.
   The browser cannot do this alone: changing another person's password needs the Admin SDK. */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
admin.initializeApp();

exports.setTeacherPassword = onCall(async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Please sign in first");
  const { uid, password } = req.data || {};
  if (typeof uid !== "string" || !uid) throw new HttpsError("invalid-argument", "Missing teacher");
  if (typeof password !== "string" || password.length < 6) throw new HttpsError("invalid-argument", "Password must be at least 6 characters");
  const db = admin.firestore();
  const [meSnap, targetSnap] = await Promise.all([db.doc(`users/${req.auth.uid}`).get(), db.doc(`users/${uid}`).get()]);
  if (!meSnap.exists || !targetSnap.exists) throw new HttpsError("not-found", "User not found");
  const me = meSnap.data(), target = targetSnap.data();
  const allowed = me.active !== false && (me.role === "admin" || (me.role === "vp" && target.role === "teacher" && target.wing === me.wing));
  if (!allowed) throw new HttpsError("permission-denied", "You can only change passwords of teachers in your own wing");
  await admin.auth().updateUser(uid, { password });
  return { ok: true };
});
