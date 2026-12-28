import { useEffect, useRef, useState } from "react";
import { auth, db, doc, getDoc, signInWithEmailAndPassword, signOut, onAuthStateChanged, toEmail, getLogoUrl, loadSchool } from "../lib/firebase.js";
import { initTheme, toggleTheme, setFavicon, initInstall } from "../lib/ui.js";

const HOME = { admin: "/admin", vp: "/vp", teacher: "/teacher" };
const BAD = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"];

async function route(user) {
  let snap;
  try { snap = await getDoc(doc(db, "users", user.uid)); }
  catch (e) { await signOut(auth); throw new Error(`Could not read your profile (${e.code || e.message}). Check that the Firestore rules are published.`); }
  const p = snap.exists() ? snap.data() : null;
  const role = String(p?.role ?? "").trim().toLowerCase();
  let why = "";
  if (!p) why = `No profile found. In Firestore, create users/${user.uid}`;
  else if (String(p.active).toLowerCase() === "false") why = "This account has been deactivated. Please contact the administrator.";
  else if (!HOME[role]) why = `The profile role must be admin, vp or teacher.`;
  if (why) { await signOut(auth); throw new Error(why); }
  location.replace(HOME[role]);
}

export default function Login() {
  const [form, setForm] = useState({ username: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logo, setLogo] = useState(null);
  const [school, setSchool] = useState("");
  const signingIn = useRef(false);

  useEffect(() => {
    document.body.classList.add("login-body");
    initTheme();
    initInstall();
    getLogoUrl().then(u => { if (u) { setLogo(u); setFavicon(u); } });
    loadSchool().then(s => { setSchool(s.name); document.title = `Sign in — ${s.name}`; });
    return onAuthStateChanged(auth, u => { if (u && !signingIn.current) route(u).catch(e => setError(e.message)); });
  }, []);

  const change = e => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(""); setBusy(true); signingIn.current = true;
    try {
      const c = await signInWithEmailAndPassword(auth, toEmail(form.username), form.password);
      await route(c.user);
    } catch (err) {
      signingIn.current = false; setBusy(false);
      setError(BAD.includes(err.code) ? "Wrong username or password." : err.code === "auth/too-many-requests" ? "Too many attempts. Try again in a few minutes." : err.message);
    }
  }

  return (
    <main className="login">
      <section className="login-hero">
        <div className="orb o1" /><div className="orb o2" />
        <div className="hero-in">
          <div className="hero-logo">{logo ? <img src={logo} alt="School logo" /> : "🎓"}</div>
          <div className="school-chip">{school}</div>
          <h1>Monthly Attendance Portal</h1>
          <p>File your class register, publish it, and let the office see it instantly.</p>
          <ul className="hero-list">
            {["Teacher-friendly register", "One-click publish", "Wing-wise Excel reports", "Vice Principal view for every wing"].map(t => <li key={t}>✔ {t}</li>)}
          </ul>
        </div>
      </section>
      <section className="login-card-wrap">
        <form className="login-card" onSubmit={submit}>
          <h2>Welcome back</h2>
          <p className="muted">Sign in with the username and password given by the admin.</p>
          {error && <div className="alert bad">{error}</div>}
          <label className="field"><span>Username</span>
            <input name="username" autoComplete="username" required value={form.username} onChange={change} placeholder="e.g. sara.khan" /></label>
          <label className="field"><span>Password</span>
            <div className="pw">
              <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required value={form.password} onChange={change} />
              <button type="button" className="icon-btn" aria-label="Show password" onClick={() => setShow(!show)}>👁</button>
            </div></label>
          <button id="go" className="btn primary lg block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <button type="button" className="btn ghost block" data-install="">📲 Download the app</button>
          <button type="button" className="btn ghost sm" onClick={toggleTheme}>Toggle dark mode</button>
        </form>
      </section>
    </main>
  );
}
