import { db, doc, setDoc, updateDoc, deleteDoc, deleteField, createTeacherAuth, setTeacherPassword, wingShift, collection, query, where, onSnapshot, writeBatch, serverTimestamp, requireRole, logout, loadSchool, getLogoUrl, changePassword, WINGS, wingName } from "../lib/firebase.js";
import { $, $$, esc, slug, confirmBox, randomPassword, askRemoval, removedTable, fxCount, setFavicon, initInstall, toast, modal, setLoading, initTheme, toggleTheme, icon, monthKey, monthLabel, pct, passwordModal } from "../lib/ui.js";
import { sums, isExcluded, STATUSES, classSort, buildClassWorkbook, buildWingStudentsWorkbook, saveWb } from "../lib/excel.js";

initTheme(); document.body.classList.add("vp");
const me = await requireRole("vp");
const MY = WINGS.find(w => w.id === me.wing);
if (!MY) { document.body.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center;font-family:system-ui"><div><h2>No wing assigned</h2><p>Ask the admin to choose your wing (Admin → Teachers &amp; Classes → Vice Principals).</p><button onclick="location.reload()">Retry</button> <button id="x">Sign out</button></div></div>`; document.getElementById("x").onclick = logout; throw new Error("VP has no wing"); }
$("#app").innerHTML = `<div style="padding:20px;display:grid;gap:16px;max-width:1100px;margin:auto"><div class="skeleton" style="height:150px;border-radius:26px"></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px"><div class="skeleton" style="height:96px;border-radius:20px"></div><div class="skeleton" style="height:96px;border-radius:20px"></div><div class="skeleton" style="height:96px;border-radius:20px"></div><div class="skeleton" style="height:96px;border-radius:20px"></div></div><div class="skeleton" style="height:260px;border-radius:22px"></div></div>`;
const school = await loadSchool(), logo = await getLogoUrl();
setFavicon(logo); initInstall();

const NAV = [["dashboard", "home", "Dashboard", "Home"], ["attendance", "clip", "Student Attendance", "Attendance"], ["teachers", "users", "Teachers", "Teachers"], ["students", "school", "Students", "Students"]];
const S = { month: monthKey(), sec: (location.hash || "#dashboard").slice(1), wing: MY.id, teachers: [], classes: [], att: {}, ready: { u: 0, c: 0, a: 0 }, built: null };
if (!NAV.some(n => n[0] === S.sec)) S.sec = "dashboard";

const who = (n, sub = "") => `<div class="who"><span class="avatar sm">${esc((n || "?")[0])}</span><div><b>${esc(n || "—")}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;
const bar = p => p == null ? "—" : `<div class="pw-bar"><div class="pbar"><i style="width:${Math.min(p, 100)}%;background:${p >= 90 ? "var(--ok)" : p >= 75 ? "var(--warn)" : "var(--bad)"}"></i></div><b>${p.toFixed(1)}%</b></div>`;
let pendRm = [];
const rec = c => S.att[`${c.id}_${S.month}`];
const st = c => !c.teacherUid ? "unassigned" : !rec(c) ? "pending" : rec(c).status === "published" ? "published" : "draft";
const BADGE = { published: '<span class="badge ok">Published</span>', draft: '<span class="badge warn">Draft</span>', pending: '<span class="badge bad">Not filed</span>', unassigned: '<span class="badge muted">No teacher</span>' };
const sortedClasses = () => [...S.classes].sort((a, b) => classSort(a.name, b.name));
const classPct = c => { const r = rec(c); return r ? sums(r.rows).pct : null; };

/* ---------- live data ---------- */
onSnapshot(query(collection(db, "users"), where("role", "==", "teacher"), where("wing", "==", MY.id)), s => { S.teachers = s.docs.map(d => ({ uid: d.id, ...d.data() })); S.ready.u = 1; render(); }, e => toast(e.message, "error"));
onSnapshot(query(collection(db, "classes"), where("wing", "==", MY.id)), s => { S.classes = s.docs.map(d => ({ id: d.id, ...d.data() })); S.ready.c = 1; render(); }, e => toast(e.message, "error"));
let offAtt = () => { };
function watchMonth() {
  offAtt(); S.att = {}; S.ready.a = 0;
  offAtt = onSnapshot(query(collection(db, "attendance"), where("month", "==", S.month), where("wing", "==", MY.id)), s => { S.att = {}; s.docs.forEach(d => S.att[d.id] = { id: d.id, ...d.data() }); S.ready.a = 1; render(); }, e => toast(e.message, "error"));
}

/* ---------- chrome ---------- */
function chrome() {
  $("#app").innerHTML = `<div class="shell"><aside class="side">
    <div class="brand">${logo ? `<img src="${logo}" alt="">` : `<div class="logo-ph">${esc((school.name || "S")[0])}</div>`}<div><b>${esc(school.name)}</b><small>Vice Principal · ${esc(MY.name)}</small></div></div>
    <nav>${NAV.map(([id, ic, l, sh]) => `<a href="#${id}" data-s="${id}">${icon(ic)}<span class="full">${l}</span><span class="short">${sh}</span></a>`).join("")}</nav>
    <div class="side-foot"><div class="me"><div class="avatar">${esc((me.name || "V")[0])}</div><div><b>${esc(me.name || "Vice Principal")}</b><small>VP · ${esc(MY.name)}</small></div></div><button class="btn ghost sm" id="pw">Change password</button><button class="btn ghost sm" id="out">${icon("logout")} Sign out</button></div></aside>
    <div class="main"><header class="topbar"><h1 id="ttl"></h1><div class="top-right"><label class="monthpick">${icon("clip")}<input type="month" id="month" value="${S.month}"></label>
    <button class="icon-btn" id="theme" title="Dark mode">${icon("moon")}</button><button class="icon-btn only-m" id="pw2" title="Change password">${icon("lock")}</button><button class="icon-btn only-m" id="out2" title="Sign out">${icon("logout")}</button></div></header>
    <div id="view" class="page stack"></div></div></div>`;
  $("#out").onclick = $("#out2").onclick = logout; $("#theme").onclick = toggleTheme; $("#pw").onclick = $("#pw2").onclick = () => passwordModal(changePassword);
  $("#month").onchange = e => { if (e.target.value) { S.month = e.target.value; watchMonth(); } };
  $("#view").addEventListener("click", onAct);
  addEventListener("hashchange", () => { S.sec = (location.hash || "#dashboard").slice(1); if (!NAV.some(n => n[0] === S.sec)) S.sec = "dashboard"; S.built = null; render(); });
}
function render() {
  if (!(S.ready.u && S.ready.c && S.ready.a)) return;
  if (!$("#view")) chrome();
  $$(".side nav a").forEach(a => a.classList.toggle("on", a.dataset.s === S.sec));
  $("#ttl").innerHTML = `${esc(NAV.find(n => n[0] === S.sec)[2])}<span class="hide-m"> · ${monthLabel(S.month)}</span>`;
  const v = $("#view"), k = S.sec + S.month + S.wing;
  if (k !== S.fx) { S.fx = k; v.classList.add("enter"); clearTimeout(S.fxT); S.fxT = setTimeout(() => v.classList.remove("enter"), 900); }
  if (S.sec === "students") { if (S.built !== "students") { v.innerHTML = studentsHTML(); S.built = "students"; mountStudents(); } return; }
  S.built = null;
  v.innerHTML = { dashboard: dashboardHTML, attendance: attendanceHTML, teachers: teachersHTML }[S.sec]();
  if (v.classList.contains("enter")) fxCount(v);
}

/* ---------- dashboard ---------- */
function dashboardHTML() {
  const as = S.classes.filter(c => c.teacherUid), pub = as.filter(c => st(c) === "published"); let p = 0, a = 0;
  pub.forEach(c => { const s = sums(rec(c).rows); p += s.present; a += s.absent; });
  const students = S.classes.reduce((t, c) => t + (c.roster || []).length, 0), lows = [];
  S.classes.forEach(c => (rec(c)?.rows || []).forEach(x => { if (!isExcluded(x.status) && (x.absent || 0) > 3) lows.push({ c, x }); }));
  lows.sort((u, w) => w.x.absent - u.x.absent);
  return `<section class="welcome"><small>${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</small><h2>${(h => h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening")(new Date().getHours())}, ${esc((me.name || "VP").split(" ")[0])} 👋</h2><span class="badge" style="background:rgba(255,255,255,.22);color:#fff">${esc(MY.name)} wing</span><p>${pub.length} of ${as.length} registers published for ${monthLabel(S.month)}.</p>
    <div class="qa-row"><a class="qa" href="#attendance">${icon("clip")} Open registers</a><a class="qa" href="#teachers">${icon("users")} Teachers</a><a class="qa" href="#students">${icon("school")} Students</a></div></section>
  <div class="kpis"><div class="kpi" style="--c:#5b4cf0"><i class="ki">${icon("users")}</i><small>Teachers</small><b>${S.teachers.filter(t => t.active !== false).length}</b></div>
    <div class="kpi" style="--c:#0ea5e9"><i class="ki">${icon("school")}</i><small>Students</small><b>${students}</b></div>
    <div class="kpi" style="--c:#10b981"><i class="ki">${icon("check")}</i><small>Published</small><b>${pub.length}<span class="muted" style="font-size:16px"> / ${as.length}</span></b></div>
    <div class="kpi" style="--c:#f59e0b"><i class="ki">${icon("trend")}</i><small>Attendance</small><b>${pub.length ? pct(p, a).toFixed(1) + "%" : "—"}</b></div></div>
  <div class="wings">${[MY].map(w => { const cs = as.filter(c => c.wing === w.id), n = cs.filter(c => st(c) === "published"); let wp = 0, wa = 0; n.forEach(c => { const s = sums(rec(c).rows); wp += s.present; wa += s.absent; });
    return `<div class="card wing" style="--c:${w.color}" data-act="wing" data-wing="${w.id}"><div class="wing-top"><div><b>${esc(w.name)}</b><div class="muted" style="font-size:12px">${n.length}/${cs.length} filed</div></div><span class="spacer"></span><div class="ring" style="--p:${n.length ? pct(wp, wa).toFixed(1) : 0};--c:${w.color}"><span>${n.length ? Math.round(pct(wp, wa)) + "%" : "—"}</span></div></div><div class="progress"><i style="width:${cs.length ? n.length / cs.length * 100 : 0}%;background:${w.color}"></i></div></div>`; }).join("")}</div>
  <div class="card"><div class="card-head"><h3>Class-wise attendance</h3><span class="muted">${pub.length} published</span></div>${pub.length ? `<div class="cbars">${pub.map(c => ({ c, p: classPct(c) })).sort((x, y) => y.p - x.p).map(({ c, p }) => `<div class="cbar"><span>${esc(c.name)}</span>${bar(p)}</div>`).join("")}</div>` : `<div class="empty">No register published for ${monthLabel(S.month)} yet.</div>`}</div>
  <div class="card"><div class="card-head"><h3>Students absent more than 3 days</h3><span class="muted">${lows.length} this month</span></div>${lows.length ? `<div class="table-wrap"><table><thead><tr><th>Student</th><th>Class</th><th>Teacher</th><th class="num">Absent</th><th>Reason / status</th></tr></thead><tbody>
    ${lows.slice(0, 40).map(({ c, x }) => `<tr class="warnrow"><td class="name">${esc(x.name)}</td><td>${esc(c.name)}</td><td>${esc(c.teacherName || "—")}</td><td class="num">${x.absent}</td><td>${esc(x.reason || x.status || "")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No long absences recorded yet.</div>`}</div>`;
}

/* ---------- student attendance (view + edit) ---------- */
function attendanceHTML() {
  const cs = S.classes.filter(c => c.wing === S.wing).sort((a, b) => classSort(a.name, b.name));
  return `<div class="card"><div class="card-head"><div><h3>${esc(wingName(S.wing))} wing</h3><span class="muted">${monthLabel(S.month)} · tap Open to read or edit a register</span></div></div>
  ${cs.length ? `<div class="table-wrap"><table><thead><tr><th>Class</th><th>Teacher</th><th class="num">Students</th><th>Status</th><th class="num">Present</th><th class="num">Absent</th><th>Attendance</th><th></th></tr></thead><tbody>
  ${cs.map(c => { const r = rec(c), s = r ? sums(r.rows) : null; return `<tr class="s-${st(c)}"><td class="name">${esc(c.name)}</td><td>${who(c.teacherName || c.teacherHint, c.shift)}</td><td class="num">${(c.roster || []).length}</td><td>${BADGE[st(c)]}</td>
    <td class="num">${s ? s.present : "—"}</td><td class="num">${s ? s.absent : "—"}</td><td>${bar(s ? s.pct : null)}</td>
    <td class="actions"><button class="btn sm primary" data-act="open" data-id="${esc(c.id)}">${icon("edit")} Open</button>${r ? `<button class="btn sm" data-act="dl" data-id="${esc(c.id)}">${icon("download")}</button>` : ""}</td></tr>`; }).join("")}</tbody></table></div>` : `<div class="empty"><h3>No classes in this wing</h3></div>`}</div>`;
}
function attModal(c) {
  const r = rec(c), days = r?.teachingDays || school.teachingDays || 20;
  const rows = r ? r.rows : (c.roster || []).map(s => ({ gr: s.gr || "", fee: s.fee || "", name: s.name, father: s.father || "", present: null, absent: null, reason: "", status: "" }));
  if (!rows.length) return toast("This class has no students yet — add them under Students", "error");
  const m = modal({ title: `${c.name} — ${monthLabel(S.month)}`, wide: true, html: `
    <div class="meta" style="margin:0 0 12px"><span class="badge muted">Teacher: ${esc(c.teacherName || "—")}</span><span class="badge muted">Teaching days: ${days}</span><span class="badge ${r?.status === "published" ? "ok" : "warn"}">${r ? (r.status === "published" ? "Published" : "Draft") : "Not filed yet"}</span></div>
    <label class="field"><span>Register status</span><select id="vSt"><option value="draft" ${r?.status !== "published" ? "selected" : ""}>Draft (teacher can still edit)</option><option value="published" ${r?.status === "published" ? "selected" : ""}>Published (locked)</option></select></label>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>G.R.</th><th>Student</th><th class="num">Present</th><th class="num">Absent</th><th>Status</th><th>Reason</th></tr></thead><tbody>
    ${rows.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.gr)}</td><td class="name">${esc(x.name)}</td>
      <td class="num"><input class="num" type="number" inputmode="numeric" min="0" max="${days}" value="${x.present ?? ""}" data-f="present"></td>
      <td class="num"><input class="num" type="number" inputmode="numeric" min="0" max="${days}" value="${x.absent ?? ""}" data-f="absent"></td>
      <td><select data-f="status">${STATUSES.map(s => `<option value="${esc(s)}" ${s === (x.status || "") ? "selected" : ""}>${s || "Regular"}</option>`).join("")}</select></td>
      <td><input data-f="reason" value="${esc(x.reason || "")}" placeholder="optional"></td></tr>`).join("")}</tbody></table></div>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Save changes", cls: "primary", onClick: async b => {
      const out = rows.map((x, i) => { const tr = $$("tbody tr", b)[i], g = f => $(`[data-f=${f}]`, tr), status = g("status").value, ex = isExcluded(status), n = f => g(f).value === "" || ex ? null : Math.min(Math.max(+g(f).value, 0), days);
        return { ...x, present: n("present"), absent: n("absent"), status, reason: g("reason").value.trim() }; });
      const s = sums(out), status = $("#vSt", b).value, d = { classId: c.id, className: c.name, wing: c.wing, month: S.month, teacherUid: c.teacherUid || null, teacherName: c.teacherName || "", teachingDays: days, status, rows: out, pnet: c.pnet || "", shift: c.shift || wingShift(c.wing), fileUrl: null, filePath: null,
        summary: { present: s.present, absent: s.absent, pct: +s.pct.toFixed(1) }, editedBy: me.name || "Vice Principal", editedAt: serverTimestamp(), updatedAt: serverTimestamp() };
      if (status === "published" && r?.status !== "published") d.publishedAt = serverTimestamp();
      await setDoc(doc(db, "attendance", `${c.id}_${S.month}`), d, { merge: true }); toast("Attendance saved", "success"); } }] });
  m.el.addEventListener("input", e => { const t = e.target; if (t.dataset.f !== "present") return; const tr = t.closest("tr"), ab = $("[data-f=absent]", tr);
    if (t.value !== "" && !isExcluded($("[data-f=status]", tr).value)) ab.value = Math.max(days - +t.value, 0); });
}

/* ---------- teachers (details + filing record, editable) ---------- */
function teachersHTML() {
  const ts = [...S.teachers].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  return `<div class="card"><div class="card-head"><div><h3>Teachers</h3><span class="muted">Details and ${monthLabel(S.month)} attendance record of each teacher's class</span></div><button class="btn primary" data-act="add-teacher">${icon("plus")} Add teacher</button></div>
  ${ts.length ? `<div class="table-wrap"><table><thead><tr><th>Teacher</th><th>ID No.</th><th>Username</th><th>Class</th><th>Wing</th><th>Register</th><th>Class attendance</th><th>Active</th><th></th></tr></thead><tbody>
  ${ts.map(t => { const c = S.classes.find(x => x.teacherUid === t.uid), p = c ? classPct(c) : null; return `<tr><td class="name">${who(t.name, t.username)}</td><td>${esc(t.pnet || c?.pnet || "—")}</td><td>${esc(t.username)}</td><td>${esc(c?.name || "—")}</td><td>${esc(wingName(t.wing))}</td>
    <td>${c ? BADGE[st(c)] : "—"}</td><td>${bar(p)}</td><td>${t.active !== false ? '<span class="badge ok">Active</span>' : '<span class="badge muted">Off</span>'}</td>
    <td class="actions"><button class="btn sm" data-act="edit-teacher" data-uid="${esc(t.uid)}">${icon("edit")} Edit</button>${c ? `<button class="btn sm" data-act="open" data-id="${esc(c.id)}">${icon("eye")}</button>` : ""}<button class="btn sm danger" data-act="del-teacher" data-uid="${esc(t.uid)}">${icon("trash")}</button></td></tr>`; }).join("")}</tbody></table></div>` : `<div class="empty"><h3>No teachers yet</h3><p>Use “Add teacher” to create the first login.</p></div>`}</div>`;
}
function editTeacher(uid) {
  const t = S.teachers.find(x => x.uid === uid); if (!t) return; const c = S.classes.find(x => x.teacherUid === uid);
  const m = modal({ title: `Edit ${t.name}`, html: `<form id="vtf"><div class="grid2"><label class="field"><span>Class teacher name</span><input name="name" value="${esc(t.name)}" required></label>
    <label class="field"><span>ID number (PNET)</span><input name="pnet" value="${esc(t.pnet || c?.pnet || "")}"></label>
    <label class="field"><span>Account</span><select name="active"><option value="1" ${t.active !== false ? "selected" : ""}>Active</option><option value="0" ${t.active === false ? "selected" : ""}>Deactivated</option></select></label></div>
    <label class="field"><span>New password <small class="muted">(leave empty to keep the old one)</small></span><div class="pw"><input name="password" minlength="6" autocomplete="new-password" placeholder="min 6 characters"><button type="button" class="icon-btn" id="vtGen">🎲</button></div></label>
    <p class="muted" style="margin:0">Username <b>${esc(t.username)}</b> cannot be changed. Wing and class are managed by the admin.</p></form>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Save", cls: "primary", onClick: async b => {
      const E = $("#vtf", b).elements, name = E.name.value.trim(), pw = E.password.value; if (!name) throw new Error("Name is required");
      if (pw && pw.length < 6) throw new Error("Password must be at least 6 characters");
      if (pw) { setLoading(true); try { await setTeacherPassword(uid, pw); } finally { setLoading(false); } }
      const bt = writeBatch(db); bt.update(doc(db, "users", uid), { name, pnet: E.pnet.value.trim(), active: E.active.value === "1", updatedAt: serverTimestamp() });
      if (c) bt.update(doc(db, "classes", c.id), { teacherName: name, updatedAt: serverTimestamp() });
      await bt.commit();
      if (pw) modal({ title: "Password changed ✔", html: `<p class="muted">Share the new login with the teacher:</p><div class="cred">Website: ${esc(location.origin)}<br>Username: <b>${esc(t.username)}</b><br>Password: <b>${esc(pw)}</b></div>`, actions: [{ label: "Copy", cls: "primary", onClick: async () => { await navigator.clipboard?.writeText(`Username: ${t.username}\nPassword: ${pw}`); toast("Copied", "success"); return false; } }, { label: "Done", cls: "ghost" }] });
      else toast("Teacher updated", "success"); } }] });
  $("#vtGen", m.el).onclick = () => { $("#vtf", m.el).elements.password.value = randomPassword(); };
}

/* ---------- students (all details, editable) ---------- */
const stRow = (x = {}) => `<tr><td class="num"><input data-f="gr" value="${esc(x.gr || "")}"></td><td class="num"><input data-f="fee" value="${esc(x.fee || "")}"></td><td class="name"><input data-f="name" value="${esc(x.name || "")}" placeholder="Student name"></td><td><input data-f="father" value="${esc(x.father || "")}"></td><td class="actions"><button class="btn sm danger" data-act="del-row" type="button">${icon("trash")}</button></td></tr>`;
function studentsHTML() {
  return `<div class="card"><div class="card-head"><div><h3>Student details</h3><span class="muted">Pick a class, edit any detail, then save</span></div></div>
  <div class="row" style="margin-bottom:14px"><select id="vCls" style="flex:1;min-width:200px">${sortedClasses().map(c => `<option value="${esc(c.id)}" ${c.id === S.cls ? "selected" : ""}>${esc(wingName(c.wing))} — ${esc(c.name)} (${(c.roster || []).length})</option>`).join("")}</select>
  <input id="vQ" placeholder="Search name / G.R." style="flex:1;min-width:150px"></div>
  <div class="row" style="margin-bottom:14px"><button class="btn" data-act="exp-class" type="button">${icon("download")} Export this class</button><button class="btn" data-act="exp-wing" type="button">${icon("download")} Export whole ${esc(MY.name)} wing</button></div><div id="vRoster"></div></div>`;
}
function mountStudents() {
  const sel = $("#vCls"); if (!sel) return; if (!S.cls || !S.classes.some(c => c.id === S.cls)) S.cls = sel.value;
  sel.value = S.cls; const draw = () => { S.cls = sel.value; const c = S.classes.find(x => x.id === S.cls); if (!c) return;
    $("#vRoster").innerHTML = `<div class="table-wrap"><table><thead><tr><th>G.R. No</th><th>Fee No</th><th>Student</th><th>Father</th><th></th></tr></thead><tbody id="vBody">${(c.roster || []).map(stRow).join("")}</tbody></table></div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="add-row" type="button">${icon("plus")} Add student</button><button class="btn primary" data-act="save-roster" type="button">Save students</button><span class="muted">${esc(c.teacherName ? "Teacher: " + c.teacherName : "No teacher assigned")}</span></div>
    <div class="card" style="margin:18px 0 0;box-shadow:none"><div class="card-head"><h3>Removed students</h3></div>${removedTable(c.removed)}</div>`; pendRm = []; };
  sel.onchange = draw; draw();
  $("#vQ").oninput = e => { const q = e.target.value.toLowerCase(); $$("#vBody tr").forEach(tr => { tr.hidden = !!q && !$$("input", tr).some(i => i.value.toLowerCase().includes(q)); }); };
}
async function saveRoster() {
  const c = S.classes.find(x => x.id === S.cls); if (!c) return;
  const roster = $$("#vBody tr").map(tr => { const g = f => $(`[data-f=${f}]`, tr).value.trim(); return { gr: g("gr"), fee: g("fee"), name: g("name").replace(/\s+/g, " "), father: g("father") }; }).filter(x => x.name);
  if (roster.length > 300) throw new Error("A class can hold at most 300 students");
  setLoading(true); try { await updateDoc(doc(db, "classes", c.id), { roster, removed: [...(c.removed || []), ...pendRm], updatedAt: serverTimestamp() }); pendRm = []; toast(`Saved ${roster.length} students`, "success"); } finally { setLoading(false); }
}

/* ---------- export students (class-wise / wing-wise) ---------- */
async function exportStudents(mode) {
  const stamp = new Date().toISOString().slice(0, 10), names = { [MY.id]: MY.name };
  const c = S.classes.find(x => x.id === S.cls), classes = mode === "class" ? (c ? [c] : []) : S.classes;
  if (!classes.some(x => (x.roster || []).length)) return toast("No students to export yet", "error");
  setLoading(true);
  try { await saveWb(buildWingStudentsWorkbook({ school: school.name, classes, wingNames: names, wingIds: [MY.id] }), `${(mode === "class" ? c.name : MY.name + "_Wing").replace(/\s+/g, "_")}_Students_${stamp}.xlsx`); }
  finally { setLoading(false); }
}

/* ---------- add / delete teachers (own wing only) ---------- */
function addTeacher() {
  const free = sortedClasses().filter(c => !c.teacherUid);
  modal({ title: `Add teacher — ${MY.name}`, html: `<form id="vtn" autocomplete="off"><div class="grid2">
    <label class="field"><span>Teacher name</span><input name="tname" required placeholder="e.g. Ms. Sana Khan"></label>
    <label class="field"><span>ID number (PNET)</span><input name="pnet"></label>
    <label class="field"><span>Class / Section</span><select name="classId">${free.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}<option value="__new">+ New class…</option></select></label>
    <label class="field" id="vNewWrap" hidden><span>New class name</span><input name="newClass" placeholder="e.g. Class 3-A"></label>
    <label class="field"><span>Username (login)</span><input name="username" required placeholder="sana.khan"></label>
    <label class="field"><span>Password</span><div class="pw"><input name="password" required minlength="6" placeholder="min 6 characters"><button type="button" class="icon-btn" id="vGen">🎲</button></div></label></div></form>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Create teacher", cls: "primary", onClick: async b => {
      const E = $("#vtn", b).elements, name = E.tname.value.trim(), username = E.username.value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ""), password = E.password.value, pnet = E.pnet.value.trim();
      if (!name || !username) throw new Error("Name and username are required"); if (password.length < 6) throw new Error("Password must be at least 6 characters");
      if (username === "admin" || S.teachers.some(t => t.username === username)) throw new Error("That username is already taken");
      let classId = E.classId.value, isNew = classId === "__new", className;
      if (isNew) { className = E.newClass.value.trim(); if (!className) throw new Error("Enter the new class name"); classId = slug(`${MY.id}-${className}`); if (S.classes.some(c => c.id === classId)) throw new Error("A class with that name already exists in this wing"); }
      else { const c = S.classes.find(x => x.id === classId); if (!c) throw new Error("Choose a class"); className = c.name; if (c.teacherUid) throw new Error("That class already has a teacher"); }
      setLoading(true);
      try {
        let uid; try { uid = await createTeacherAuth(username, password); } catch (e) { throw new Error(e.code === "auth/email-already-in-use" ? "That username already has a login. Choose another." : e.code === "auth/weak-password" ? "Password is too weak" : e.message); }
        await setDoc(doc(db, "users", uid), { role: "teacher", name, username, wing: MY.id, classId, pnet, active: true, createdAt: serverTimestamp() });
        const data = { name: className, wing: MY.id, shift: wingShift(MY.id), pnet, teacherUid: uid, teacherName: name, updatedAt: serverTimestamp() };
        if (isNew) await setDoc(doc(db, "classes", classId), { ...data, roster: [], createdAt: serverTimestamp() });
        else await updateDoc(doc(db, "classes", classId), { ...data, teacherHint: deleteField() });
      } finally { setLoading(false); }
      modal({ title: "Teacher created ✔", html: `<p class="muted">Share these details with the teacher:</p><div class="cred">Website: ${esc(location.origin)}<br>Username: <b>${esc(username)}</b><br>Password: <b>${esc(password)}</b><br>Class: ${esc(className)} (${esc(MY.name)})</div>`,
        actions: [{ label: "Copy", cls: "primary", onClick: async () => { await navigator.clipboard?.writeText(`Username: ${username}\nPassword: ${password}`); toast("Copied", "success"); return false; } }, { label: "Done", cls: "ghost" }] }); } }] });
  const F = $("#vtn"); $("#vGen").onclick = () => { F.elements.password.value = randomPassword(); };
  F.elements.classId.onchange = e => { $("#vNewWrap").hidden = e.target.value !== "__new"; }; F.elements.classId.onchange({ target: F.elements.classId });
}
async function removeTeacher(uid) {
  const t = S.teachers.find(x => x.uid === uid); if (!t) return;
  if (!(await confirmBox(`Delete ${t.name}? Their login stops working and the class becomes unassigned. Past attendance records stay.`, { danger: true, ok: "Delete" }))) return;
  const bt = writeBatch(db); bt.delete(doc(db, "users", uid));
  S.classes.filter(c => c.teacherUid === uid).forEach(c => bt.update(doc(db, "classes", c.id), { teacherUid: null, teacherName: null, teacherHint: t.name, updatedAt: serverTimestamp() }));
  await bt.commit(); toast("Teacher deleted", "success");
}

/* ---------- click router ---------- */
async function onAct(e) {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act, id = b.dataset.id;
  try {
    if (a === "wing") { S.wing = b.dataset.wing; if (S.sec !== "attendance") location.hash = "#attendance"; else render(); }
    else if (a === "open") attModal(S.classes.find(c => c.id === id));
    else if (a === "dl") { const c = S.classes.find(x => x.id === id), r = rec(c); if (r) await saveWb(buildClassWorkbook(r, school.name), `${c.name}_${S.month}.xlsx`); }
    else if (a === "edit-teacher") editTeacher(b.dataset.uid);
    else if (a === "add-teacher") addTeacher();
    else if (a === "del-teacher") await removeTeacher(b.dataset.uid);
    else if (a === "exp-class") await exportStudents("class");
    else if (a === "exp-wing") await exportStudents("wing");
    else if (a === "add-row") { $("#vBody").insertAdjacentHTML("beforeend", stRow()); $("#vBody tr:last-child [data-f=name]").focus(); }
    else if (a === "del-row") { const tr = b.closest("tr"), g = f => $(`[data-f=${f}]`, tr).value.trim(), nm = g("name"); if (!nm) return tr.remove();
      const x = await askRemoval(nm); if (!x) return; pendRm.push({ gr: g("gr"), fee: g("fee"), name: nm, father: g("father"), key: `${g("gr")}|${nm}`, ...x, month: S.month, by: me.name || "VP" }); tr.remove(); toast(`${nm} removed — tap “Save students” to confirm`, "info"); }
    else if (a === "save-roster") await saveRoster();
  } catch (err) { console.error(err); toast(err.message || "Something went wrong", "error"); }
}
watchMonth();
