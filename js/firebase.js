import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword,
         updatePassword, reauthenticateWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { getStorage, ref, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js";

export {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where,
  onSnapshot, writeBatch, serverTimestamp, deleteField, orderBy, limit
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
export { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";
export { signInWithEmailAndPassword, signOut, onAuthStateChanged };

export const firebaseConfig = {
  apiKey: "AIzaSyArXpoEgAotmEUghUqsCBO8aR2b9faaang",
  authDomain: "monthly-attendance-dd391.firebaseapp.com",
  databaseURL: "https://monthly-attendance-dd391-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "monthly-attendance-dd391",
  storageBucket: "monthly-attendance-dd391.firebasestorage.app",
  messagingSenderId: "636761013311",
  appId: "1:636761013311:web:3cd9d7be6a4a3d3d020c8a",
  measurementId: "G-76B3WD6GXF"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);


export const DEFAULT_SCHOOL = "BAHRIA COLLEGE KHALID CAMPUS";
export const EMAIL_DOMAIN = "attendance.portal";
export const WINGS = [
  { id: "pre-primary",     name: "Pre Primary",     shift: "Morning",   color: "#f59e0b" },
  { id: "primary",         name: "Primary",         shift: "Afternoon", color: "#10b981" },
  { id: "lower-secondary", name: "Lower Secondary", shift: "Afternoon", color: "#6366f1" },
  { id: "secondary",       name: "Secondary",       shift: "Morning",   color: "#ec4899" }
];
export const wingName = id => WINGS.find(w => w.id === id)?.name || id;
export const wingShift = id => WINGS.find(w => w.id === id)?.shift || "Morning";

export const toEmail = u => `${String(u).trim().toLowerCase().replace(/[^a-z0-9._-]/g, "")}@${EMAIL_DOMAIN}`;

export async function logout() { await signOut(auth); location.replace("index.html"); }

/** Guards a page: returns the profile or redirects to login. */
export function requireRole(role) {
  return new Promise(resolve => {
    const off = onAuthStateChanged(auth, async u => {
      off();
      if (!u) return location.replace("index.html");
      const s = await getDoc(doc(db, "users", u.uid));
      const p = s.exists() ? s.data() : null;
      if (!p || String(p.role ?? "").trim().toLowerCase() !== role || p.active === false) { await signOut(auth); return location.replace("index.html"); }
      resolve({ uid: u.uid, ...p });
    });
  });
}

export async function loadSchool() {
  const base = { name: DEFAULT_SCHOOL, teachingDays: 20 };
  try { const s = await getDoc(doc(db, "settings", "school")); return s.exists() ? { ...base, ...s.data() } : base; }
  catch { return base; }
}

export const getLogoUrl = () => getDownloadURL(ref(storage, "branding/logo")).catch(() => null);

/** Creates a teacher login WITHOUT signing the admin out (uses a throw-away second app). */
export async function createTeacherAuth(username, password) {
  const second = initializeApp(firebaseConfig, "second-" + Date.now());
  try {
    const a2 = getAuth(second);
    const cred = await createUserWithEmailAndPassword(a2, toEmail(username), password);
    const uid = cred.user.uid;
    await signOut(a2);
    return uid;
  } finally { await deleteApp(second); }
}

/** Admin / VP: set a teacher's password (runs in the Cloud Function, see functions/index.js). */
export async function setTeacherPassword(uid, password) {
  try { await httpsCallable(getFunctions(app), "setTeacherPassword")({ uid, password }); }
  catch (e) { throw new Error(["functions/not-found", "functions/internal", "functions/unavailable"].includes(e.code) ? "The password service is not set up yet. Deploy the Cloud Function (see README)." : e.message); }
}

export async function changePassword(current, next) {
  const u = auth.currentUser;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
  await updatePassword(u, next);
}
