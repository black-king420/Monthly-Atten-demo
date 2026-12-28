import { auth, db, doc, getDoc, signInWithEmailAndPassword, signOut, onAuthStateChanged, toEmail, getLogoUrl, loadSchool } from "./firebase.js";
import { $, initTheme, toggleTheme, setFavicon, initInstall } from "./ui.js";

initTheme();
initInstall();
getLogoUrl().then(u => { if (u) { $("#logo").innerHTML = `<img src="${u}" alt="School logo">`; setFavicon(u); } });
loadSchool().then(sc => { $("#schoolName").textContent = sc.name; document.title = `Sign in — ${sc.name}`; });
$("#theme").onclick = toggleTheme;
$("#eye").onclick = () => { const p = $("#p"); p.type = p.type === "password" ? "text" : "password"; };

let busy = false;
const showErr = m => { const e = $("#err"); e.textContent = m; e.hidden = !m; };

async function route(user) {
  let s;
  try { s = await getDoc(doc(db, "users", user.uid)); }
  catch (e) { await signOut(auth); throw new Error("Could not read your profile (" + (e.code || e.message) + "). Check that the Firestore rules are published and the Firestore database exists."); }
  const p = s.exists() ? s.data() : null;
  const role = String(p?.role ?? "").trim().toLowerCase();
  let why = "";
  if (!p) why = `No profile found. In Firestore → collection "users", create a document whose ID is exactly: ${user.uid}`;
  else if (p.active === false || String(p.active).toLowerCase() === "false") why = "This account has been deactivated. Please contact the administrator.";
  else if (!["admin", "vp", "teacher"].includes(role)) why = `The profile has role "${p.role ?? ""}". It must be exactly admin, vp or teacher (a string field named role).`;
  if (why) { await signOut(auth); throw new Error(why); }
  location.replace(role === "admin" ? "admin.html" : role === "vp" ? "vp.html" : "teacher.html");
}

onAuthStateChanged(auth, u => { if (u && !busy) route(u).catch(e => showErr(e.message)); });

$("#f").addEventListener("submit", async e => {
  e.preventDefault(); showErr(""); busy = true; $("#go").disabled = true; $("#go").textContent = "Signing in…";
  try {
    const c = await signInWithEmailAndPassword(auth, toEmail($("#u").value), $("#p").value);
    await route(c.user);
  } catch (err) {
    busy = false; $("#go").disabled = false; $("#go").textContent = "Sign in";
    const bad = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"];
    showErr(bad.includes(err.code) ? "Wrong username or password." : err.code === "auth/too-many-requests" ? "Too many attempts. Try again in a few minutes." : err.message);
  }
});
