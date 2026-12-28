import { db, storage, doc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, onSnapshot, writeBatch, serverTimestamp, deleteField, orderBy, limit,
         ref, uploadBytes, getDownloadURL, deleteObject, requireRole, logout, loadSchool, getLogoUrl, createTeacherAuth, changePassword,
         WINGS, wingName, wingShift } from "./firebase.js";
import { $, $$, esc, slug, setFavicon, initInstall, toast, modal, confirmBox, setLoading, initTheme, toggleTheme, icon, monthKey, monthLabel, pct, fmtDate, randomPassword, passwordModal } from "./ui.js";
import { sums, buildWorkbook, buildClassWorkbook, saveWb, wbBlob, classSort, buildAllStudentsWorkbook, buildWingStudentsWorkbook, studentRows } from "./excel.js";

initTheme();
const me = await requireRole("admin");
let school = await loadSchool();
let logo = await getLogoUrl();
setFavicon(logo); initInstall();

const NAV = [["dashboard", "home", "Dashboard", "Home"], ["wings", "layers", "Wing Records", "Wings"], ["teachers", "users", "Teachers & Classes", "Teachers"], ["export", "download", "Export", "Export"], ["settings", "settings", "Settings", "Settings"]];
const S = { exports: [], month: monthKey(), section: (location.hash || "#dashboard").slice(1), wing: WINGS[0].id, teachers: [], classes: [], att: {}, ready: { u: 0, c: 0, a: 0 }, built: null };
if (!NAV.some(n => n[0] === S.section)) S.section = "dashboard";

/* ---------- helpers ---------- */
const rec = c => S.att[`${c.id}_${S.month}`];
const st = c => !c.teacherUid ? "unassigned" : !rec(c) ? "pending" : rec(c).status === "published" ? "published" : "draft";
const BADGE = { published: '<span class="badge ok">Published</span>', draft: '<span class="badge warn">Draft</span>', pending: '<span class="badge bad">Not filed</span>', unassigned: '<span class="badge muted">No teacher</span>' };
const assigned = () => S.classes.filter(c => c.teacherUid);
const pendingList = () => assigned().filter(c => st(c) !== "published").sort((a, b) => classSort(a.name, b.name));
function wingStats(id) {
  const cs = assigned().filter(c => c.wing === id), pubs = cs.filter(c => st(c) === "published"); let p = 0, a = 0;
  pubs.forEach(c => { const s = sums(rec(c).rows); p += s.present; a += s.absent; });
  return { total: cs.length, pub: pubs.length, pending: cs.length - pubs.length, p, a, pct: pct(p, a) };
}

/* ---------- live data ---------- */
onSnapshot(query(collection(db, "users"), where("role", "==", "teacher")), s => { S.teachers = s.docs.map(d => ({ uid: d.id, ...d.data() })); S.ready.u = 1; render(); }, e => toast(e.message, "error"));
onSnapshot(collection(db, "classes"), s => { S.classes = s.docs.map(d => ({ id: d.id, ...d.data() })); S.ready.c = 1; render(); }, e => toast(e.message, "error"));
S.vps = [];
onSnapshot(query(collection(db, "users"), where("role", "==", "vp")), s => { S.vps = s.docs.map(d => ({ uid: d.id, ...d.data() })); fillVps(); }, () => { });
let offAtt = () => { };
function watchMonth() {
  offAtt(); S.att = {}; S.ready.a = 0;
  offAtt = onSnapshot(query(collection(db, "attendance"), where("month", "==", S.month)), s => {
    S.att = {}; s.docs.forEach(d => S.att[d.id] = { id: d.id, ...d.data() }); S.ready.a = 1; render();
  }, e => toast(e.message, "error"));
}

/* ---------- school name (live) ---------- */
function applySchool() {
  document.title = `Admin — ${school.name}`;
  const b = $("#brandName"); if (b) b.textContent = school.name;
  const l = $(".side .logo-ph"); if (l) l.textContent = (school.name || "S")[0];
}

/* ---------- chrome ---------- */
function chrome() {
  $("#app").innerHTML = `<div class="shell">
  <aside class="side">
    <div class="brand">${logo ? `<img src="${logo}" alt="">` : `<div class="logo-ph">${esc((school.name || "S")[0])}</div>`}<div><b id="brandName">${esc(school.name)}</b><small>Admin Console</small></div></div>
    <nav>${NAV.map(([id, ic, l, sh]) => `<a href="#${id}" data-s="${id}">${icon(ic)}<span class="full">${l}</span><span class="short">${sh}</span></a>`).join("")}</nav>
    <div class="side-foot"><div class="me"><div class="avatar">${esc((me.name || "A")[0])}</div><div><b>${esc(me.name || "Admin")}</b><small>Administrator</small></div></div><button class="btn ghost sm" id="pw">Change password</button><button class="btn ghost sm" id="out">${icon("logout")} Sign out</button></div>
  </aside>
  <div class="main">
    <header class="topbar"><h1 id="ttl"></h1><div class="top-right">
      <label class="monthpick">${icon("clip")}<input type="month" id="month" value="${S.month}"></label>
      <button class="icon-btn" id="theme" title="Dark mode">${icon("moon")}</button><button class="icon-btn only-m" id="pw2" title="Change password">${icon("lock")}</button><button class="icon-btn only-m" id="out2" title="Sign out">${icon("logout")}</button></div></header>
    <div id="view" class="page stack"></div></div></div>`;
  $("#out").onclick = $("#out2").onclick = logout; $("#theme").onclick = toggleTheme; $("#pw").onclick = $("#pw2").onclick = () => passwordModal(changePassword);
  $("#month").onchange = e => { if (!e.target.value) return; S.month = e.target.value; S.built = null; watchMonth(); };
  $("#view").addEventListener("click", onAct); $("#view").addEventListener("change", onChange);
  addEventListener("hashchange", () => { S.section = (location.hash || "#dashboard").slice(1); if (!NAV.some(n => n[0] === S.section)) S.section = "dashboard"; S.built = null; render(); });
}

function render() {
  if (!(S.ready.u && S.ready.c && S.ready.a)) return;
  if (!$("#view")) { chrome(); applySchool(); }
  $$(".side nav a").forEach(a => a.classList.toggle("on", a.dataset.s === S.section));
  $("#ttl").innerHTML = `${esc(NAV.find(n => n[0] === S.section)?.[2])}<span class="hide-m"> · ${monthLabel(S.month)}</span>`;
  const v = $("#view");
  if (S.shown !== S.section) { S.shown = S.section; v.classList.add("enter"); setTimeout(() => v.classList.remove("enter"), 900); }
  switch (S.section) {
    case "dashboard": v.innerHTML = dashboardHTML(); break;
    case "wings": v.innerHTML = wingsHTML(); break;
    case "teachers": if (S.built !== "teachers") { v.innerHTML = teachersSkeleton(); mountTeacherForm(); S.built = "teachers"; } fillTeacherLists(); fillVps(); break;
    case "export": if (S.built !== "export") { v.innerHTML = exportSkeleton(); S.built = "export"; mountExport(); } fillExportInfo(); break;
    case "settings": if (S.built !== "settings") { v.innerHTML = settingsHTML(); S.built = "settings"; mountSettings(); } break;
  }
  if (!["teachers", "export", "settings"].includes(S.section)) S.built = null;
}

/* ---------- dashboard ---------- */
function dashboardHTML() {
  const as = assigned(), pub = as.filter(c => st(c) === "published"), pend = pendingList();
  let p = 0, a = 0; pub.forEach(c => { const s = sums(rec(c).rows); p += s.present; a += s.absent; });
  const unassigned = S.classes.filter(c => !c.teacherUid).length;
  const byWing = WINGS.map(w => ({ w, list: pend.filter(c => c.wing === w.id) })).filter(x => x.list.length);
  const recent = Object.values(S.att).filter(r => r.status === "published").sort((a, b) => (b.publishedAt?.seconds || 0) - (a.publishedAt?.seconds || 0)).slice(0, 5);
  const hr = new Date().getHours(), greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  return `
  <section class="welcome"><small>${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</small><h2>${greet}, ${esc((me.name || "Admin").split(" ")[0])} 👋</h2>
    <p>${pub.length} of ${as.length} registers published for ${monthLabel(S.month)}${pend.length ? ` — ${pend.length} still waiting` : " — everything is in"}.</p><span class="pill">${icon("clip")} ${monthLabel(S.month)}</span></section>
  ${pend.length ? `<div class="alert bad">${icon("alert")}<div class="grow"><b>${pend.length} teacher${pend.length > 1 ? "s have" : " has"} not filed the ${monthLabel(S.month)} attendance</b>
      ${byWing.map(({ w, list }) => `<div class="chips"><span class="badge muted">${esc(w.name)}</span>${list.map(c => `<span class="chip">${esc(c.teacherName || "—")} · ${esc(c.name)}${st(c) === "draft" ? " (draft)" : ""}</span>`).join("")}</div>`).join("")}</div>
      <button class="btn danger sm" data-act="remind-all">${icon("send")} Remind all</button></div>`
    : `<div class="alert ok">${icon("check")}<div><b>All teachers have filed</b> the ${monthLabel(S.month)} attendance 🎉</div></div>`}
  <div class="kpis">
    <div class="kpi" style="--c:#5b4cf0"><i class="ki">${icon("users")}</i><small>Active teachers</small><b>${S.teachers.filter(t => t.active !== false).length}</b></div>
    <div class="kpi" style="--c:#10b981"><i class="ki">${icon("check")}</i><small>Published</small><b>${pub.length}<span class="muted" style="font-size:16px"> / ${as.length}</span></b></div>
    <div class="kpi" style="--c:#ef4444"><i class="ki">${icon("alert")}</i><small>Not filed</small><b>${pend.length}</b></div>
    <div class="kpi" style="--c:#f59e0b"><i class="ki">${icon("trend")}</i><small>Overall attendance</small><b>${pub.length ? pct(p, a).toFixed(1) + "%" : "—"}</b></div>
    ${unassigned ? `<div class="kpi" style="--c:#64748b"><i class="ki">${icon("school")}</i><small>Classes w/o teacher</small><b>${unassigned}</b></div>` : ""}
  </div>
  <div class="wings">${WINGS.map(w => { const s = wingStats(w.id); return `<div class="card wing" style="--c:${w.color}" data-act="goto-wing" data-wing="${w.id}">
    <div class="wing-top"><div><b>${esc(w.name)}</b><div class="muted" style="font-size:12px">${s.pub}/${s.total} filed</div></div><span class="spacer"></span>
      <div class="ring" style="--p:${s.pub ? s.pct.toFixed(1) : 0};--c:${w.color}"><span>${s.pub ? Math.round(s.pct) + "%" : "—"}</span></div></div>
    <div class="progress"><i style="width:${s.total ? s.pub / s.total * 100 : 0}%;background:${w.color}"></i></div>
    <div class="row muted" style="font-size:12px"><span>${s.pub} published</span><span class="spacer"></span><span>${s.pending} pending</span></div></div>`; }).join("")}</div>
  ${recent.length ? `<div class="card"><div class="card-head"><h3>Recently published</h3><span class="muted">Tap a class to open its register</span></div><div class="feed">
    ${recent.map(r => { const s = sums(r.rows); return `<div class="feed-i" data-act="view" data-id="${esc(r.id)}"><span class="avatar sm">${esc((r.className || "?")[0])}</span><div class="grow"><b>${esc(r.className)}</b><small class="muted">${esc(r.teacherName)} · ${esc(wingName(r.wing))}</small></div><div class="right"><b>${s.pct.toFixed(1)}%</b><small class="muted">${fmtDate(r.publishedAt)}</small></div></div>`; }).join("")}</div></div>` : ""}
  ${pend.length ? `<div class="card"><div class="card-head"><h3>Waiting for attendance</h3></div><div class="table-wrap"><table><thead><tr><th>Teacher</th><th>Class</th><th>Wing</th><th>Status</th><th></th></tr></thead><tbody>
    ${pend.map(c => `<tr><td class="name">${esc(c.teacherName)}</td><td>${esc(c.name)}</td><td>${esc(wingName(c.wing))}</td><td>${BADGE[st(c)]}</td><td class="actions"><button class="btn sm" data-act="remind" data-id="${esc(c.id)}">${icon("send")} Remind</button></td></tr>`).join("")}
    </tbody></table></div></div>` : ""}`;
}

/* ---------- wing records ---------- */
function wingsHTML() {
  const cs = S.classes.filter(c => c.wing === S.wing).sort((a, b) => classSort(a.name, b.name));
  return `<div class="tabs">${WINGS.map(w => `<button class="${w.id === S.wing ? "on" : ""}" data-act="wing" data-wing="${w.id}">${esc(w.name)}</button>`).join("")}</div>
  <div class="card"><div class="card-head"><div><h3>${esc(wingName(S.wing))} wing</h3><span class="muted">${monthLabel(S.month)}</span></div>
    <button class="btn primary" data-act="export-wing" data-wing="${S.wing}">${icon("download")} Export wing Excel</button></div>
  ${cs.length ? `<div class="table-wrap"><table><thead><tr><th>Class</th><th>Teacher</th><th class="num">Students</th><th>Status</th><th class="num">Present</th><th class="num">Absent</th><th class="num">%</th><th>Published</th><th></th></tr></thead><tbody>
  ${cs.map(c => { const r = rec(c), s = r ? sums(r.rows) : null, state = st(c); return `<tr>
    <td class="name">${esc(c.name)}</td><td>${esc(c.teacherName || c.teacherHint || "—")}</td><td class="num">${(c.roster || []).length}</td><td>${BADGE[state]}</td>
    <td class="num">${s && state === "published" ? s.present : "—"}</td><td class="num">${s && state === "published" ? s.absent : "—"}</td><td class="num">${s && state === "published" ? s.pct.toFixed(1) + "%" : "—"}</td>
    <td>${state === "published" ? fmtDate(r.publishedAt) : "—"}</td>
    <td class="actions">${state === "published" ? `<button class="btn sm" data-act="view" data-id="${esc(r.id)}">${icon("eye")} View</button><button class="btn sm" data-act="dl" data-id="${esc(r.id)}">${icon("download")}</button><button class="btn sm" data-act="reopen" data-id="${esc(r.id)}">${icon("undo")} Re-open</button>`
      : state !== "unassigned" ? `<button class="btn sm" data-act="remind" data-id="${esc(c.id)}">${icon("send")} Remind</button>` : ""}</td></tr>`; }).join("")}
  </tbody></table></div>` : `<div class="empty"><h3>No classes in this wing</h3><p>Import a wing workbook or add a teacher under <a href="#teachers">Teachers &amp; Classes</a>.</p></div>`}</div>`;
}

function recordModal(r) {
  const s = sums(r.rows);
  modal({ title: `${r.className} — ${monthLabel(r.month)}`, wide: true, html: `
    <div class="meta" style="margin:0 0 12px"><span class="badge muted">Teacher: ${esc(r.teacherName)}</span><span class="badge muted">Teaching days: ${r.teachingDays}</span><span class="badge ok">${s.pct.toFixed(1)}% attendance</span><span class="badge muted">Published ${fmtDate(r.publishedAt)}</span></div>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>G.R.</th><th>Fee No</th><th>Student</th><th class="num">Present</th><th class="num">Absent</th><th>Reason / status</th></tr></thead><tbody>
    ${r.rows.map((x, i) => `<tr class="${(x.absent || 0) > 3 ? "warnrow" : ""}"><td>${i + 1}</td><td>${esc(x.gr)}</td><td>${esc(x.fee)}</td><td class="name">${esc(x.name)}</td><td class="num">${x.present ?? "—"}</td><td class="num">${x.absent ?? "—"}</td><td>${esc(x.status || x.reason || "")}</td></tr>`).join("")}
    </tbody></table></div>`,
    actions: [{ label: "Close", cls: "ghost" }, { label: "Download Excel", cls: "primary", onClick: async () => { await downloadRec(r); return false; } }] });
}
async function downloadRec(r) {
  if (r.fileUrl) return window.open(r.fileUrl, "_blank");
  await saveWb(buildClassWorkbook(r, school.name), `${r.className}_${r.month}.xlsx`);
}

async function remind(classes) {
  const list = classes.filter(c => c && c.teacherUid); if (!list.length) return;
  const b = writeBatch(db);
  list.forEach(c => b.set(doc(collection(db, "messages")), { toUid: c.teacherUid, toName: c.teacherName || "", className: c.name, month: S.month, read: false, from: me.name || "Admin",
    text: `Please file and publish the ${monthLabel(S.month)} attendance for ${c.name}.`, createdAt: serverTimestamp() }));
  await b.commit(); toast(`Reminder sent to ${list.length} teacher${list.length > 1 ? "s" : ""}`, "success");
}

/* ---------- click router ---------- */
async function onAct(e) {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act, id = b.dataset.id;
  try {
    if (a === "goto-wing") { S.wing = b.dataset.wing; location.hash = "#wings"; }
    else if (a === "wing") { S.wing = b.dataset.wing; render(); }
    else if (a === "remind") await remind([S.classes.find(c => c.id === id)]);
    else if (a === "remind-all") { if (await confirmBox(`Send a reminder to all ${pendingList().length} teachers who have not filed?`, { ok: "Send reminders" })) await remind(pendingList()); }
    else if (a === "view") recordModal(S.att[id]);
    else if (a === "dl") await downloadRec(S.att[id]);
    else if (a === "reopen") {
      if (await confirmBox("Re-open this register so the teacher can edit and publish it again?", { ok: "Re-open" })) {
        await updateDoc(doc(db, "attendance", id), { status: "draft", reopenedAt: serverTimestamp(), publishedAt: deleteField() }); toast("Register re-opened", "success"); }
    }
    else if (a === "export-wing") await doExport(b.dataset.wing);
    else if (a === "remove-vp") { const v = S.vps.find(x => x.uid === b.dataset.uid); if (v && await confirmBox(`Remove ${v.name}? Their login stops working.`, { danger: true, ok: "Remove" })) { await deleteDoc(doc(db, "users", v.uid)); toast("VP removed", "success"); } }
    else if (a === "remove-teacher") await removeTeacher(b.dataset.uid);
    else if (a === "edit-teacher") editTeacher(b.dataset.uid);
    else if (a === "edit-class") editClass(id);
    else if (a === "students-all") await exportStudents("all");
    else if (a === "students-wing") await exportStudents($("#stWing").value);
    else if (a === "del-export") await delExport(id);
    else if (a === "del-class") {
      if (await confirmBox("Delete this class and its student list? Past attendance records are kept.", { danger: true, ok: "Delete" })) { await deleteDoc(doc(db, "classes", id)); toast("Class deleted", "success"); } }
    else if (a === "export") await doExport($("#exWing").value);
    else if (a === "export-pending") await exportPending();
  } catch (err) { console.error(err); toast(err.message || "Something went wrong", "error"); }
}
async function onChange(e) {
  const t = e.target;
  if (t.dataset.act === "toggle") {
    try { await updateDoc(doc(db, "users", t.dataset.uid), { active: t.checked }); toast(t.checked ? "Teacher activated" : "Teacher deactivated", "success"); }
    catch (err) { t.checked = !t.checked; toast(err.message, "error"); }
  }
}

/* ---------- teachers & classes ---------- */
function teachersSkeleton() {
  return `<div class="card"><div class="card-head"><div><h3>Add a teacher</h3><span class="muted">Creates the login and links it to a class.</span></div></div>
  <form id="tform" autocomplete="off">
    <div class="grid3">
      <label class="field"><span>Wing</span><select name="wing">${WINGS.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Class / Section</span><select name="classId"></select></label>
      <label class="field" id="ncWrap" hidden><span>New class name</span><input name="newClass" placeholder="e.g. IV-A or Prep B"></label>
      <label class="field"><span>Teacher name</span><input name="tname" required placeholder="e.g. Ms. Sara Khan"></label>
      <label class="field"><span>Username (login)</span><input name="username" required placeholder="sara.khan"></label>
      <label class="field"><span>Password</span><div class="pw"><input name="password" required minlength="6" placeholder="min 6 characters"><button type="button" class="icon-btn" id="gen" title="Generate">🎲</button></div></label>
      <label class="field"><span>ID number (PNET)</span><input name="pnet" placeholder="optional"></label>
      <label class="field"><span>Shift</span><select name="shift"><option>Morning</option><option>Afternoon</option></select></label>
    </div>
    <button class="btn primary" id="tadd">${icon("plus")} Create teacher</button>
  </form></div>
  <div class="card"><div class="card-head"><h3>Teachers</h3></div><div id="tlist"></div></div>
  <div class="card"><div class="card-head"><div><h3>Classes</h3><span class="muted">Student lists live here — teachers can also edit their own.</span></div>
    <div class="row"><select id="impWing" style="width:auto">${WINGS.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select>
    <button class="btn" id="imp">${icon("upload")} Import wing workbook</button><input type="file" id="impFile" accept=".xlsx" hidden></div></div><div id="clist"></div></div>
  <div class="card"><div class="card-head"><div><h3>Vice Principals</h3><span class="muted">Can read and edit all attendance, teachers and students.</span></div><button class="btn primary" id="vpAdd">${icon("plus")} Add VP</button></div><div id="vpList"></div></div>`;
}
function mountTeacherForm() {
  const f = $("#tform"), E = f.elements; let userTouched = false;
  const syncShift = () => { E.shift.value = wingShift(E.wing.value); };
  const syncUser = () => { if (!userTouched) E.username.value = E.tname.value.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, ""); };
  const onCls = () => {
    const isNew = E.classId.value === "__new"; $("#ncWrap").hidden = !isNew; const c = S.classes.find(x => x.id === E.classId.value);
    if (c && !isNew) { if (!E.tname.value) { E.tname.value = c.teacherHint || ""; syncUser(); } if (!E.pnet.value) E.pnet.value = c.pnet || ""; if (c.shift) E.shift.value = c.shift; }
  };
  E.wing.onchange = () => { fillClassOptions(); syncShift(); onCls(); };
  E.classId.onchange = onCls; E.tname.oninput = syncUser; E.username.oninput = () => userTouched = true;
  $("#gen").onclick = () => { E.password.value = randomPassword(); };
  fillClassOptions(); syncShift(); onCls();
  f.onsubmit = async e => { e.preventDefault(); $("#tadd").disabled = true; try { await createTeacher(E); f.reset(); userTouched = false; fillClassOptions(); syncShift(); } catch (err) { console.error(err); toast(err.message, "error"); } $("#tadd").disabled = false; };
  $("#imp").onclick = () => $("#impFile").click(); $("#vpAdd").onclick = addVp;
  $("#impFile").onchange = async e => { const file = e.target.files[0]; e.target.value = ""; if (file) await importWorkbook(file, $("#impWing").value); };
}
function fillClassOptions() {
  const f = $("#tform"); if (!f) return; const E = f.elements, keep = E.classId.value;
  const free = S.classes.filter(c => c.wing === E.wing.value && !c.teacherUid).sort((a, b) => classSort(a.name, b.name));
  E.classId.innerHTML = free.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.teacherHint ? " — " + esc(c.teacherHint) : ""}</option>`).join("") + `<option value="__new">➕ New class…</option>`;
  if ([...E.classId.options].some(o => o.value === keep)) E.classId.value = keep; else E.classId.selectedIndex = 0;
  $("#ncWrap").hidden = E.classId.value !== "__new";
}
function fillTeacherLists() {
  fillClassOptions();
  const ts = [...S.teachers].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  $("#tlist").innerHTML = ts.length ? `<div class="table-wrap"><table><thead><tr><th>Teacher</th><th>ID No.</th><th>Username</th><th>Class / Section</th><th>Wing</th><th>Active</th><th></th></tr></thead><tbody>
    ${ts.map(t => { const c = S.classes.find(x => x.teacherUid === t.uid); return `<tr><td class="name">${esc(t.name)}</td><td>${esc(t.pnet || c?.pnet || "—")}</td><td>${esc(t.username)}</td><td>${esc(c?.name || "—")}</td><td>${esc(wingName(t.wing))}</td>
      <td><label class="switch"><input type="checkbox" data-act="toggle" data-uid="${esc(t.uid)}" ${t.active !== false ? "checked" : ""}><span></span></label></td>
      <td class="actions"><button class="btn sm" data-act="edit-teacher" data-uid="${esc(t.uid)}">${icon("edit")} Edit</button><button class="btn sm danger" data-act="remove-teacher" data-uid="${esc(t.uid)}">${icon("trash")}</button></td></tr>`; }).join("")}</tbody></table></div>`
    : `<div class="empty"><h3>No teachers yet</h3><p>Use the form above to create the first login.</p></div>`;
  const cs = [...S.classes].sort((a, b) => WINGS.findIndex(w => w.id === a.wing) - WINGS.findIndex(w => w.id === b.wing) || classSort(a.name, b.name));
  $("#clist").innerHTML = cs.length ? `<div class="table-wrap"><table><thead><tr><th>Wing</th><th>Class / Section</th><th>Teacher</th><th class="num">Students</th><th>ID No.</th><th></th></tr></thead><tbody>
    ${cs.map(c => `<tr><td>${esc(wingName(c.wing))}</td><td class="name">${esc(c.name)}</td><td>${c.teacherUid ? esc(c.teacherName) : `<span class="badge muted">unassigned${c.teacherHint ? " · " + esc(c.teacherHint) : ""}</span>`}</td><td class="num">${(c.roster || []).length}</td><td>${esc(c.pnet || "—")}</td>
      <td class="actions"><button class="btn sm" data-act="edit-class" data-id="${esc(c.id)}">${icon("edit")}</button>${c.teacherUid ? "" : `<button class="btn sm danger" data-act="del-class" data-id="${esc(c.id)}">${icon("trash")}</button>`}</td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty"><h3>No classes yet</h3><p>Import one of your wing workbooks, or add a teacher with “New class”.</p></div>`;
}

async function createTeacher(E) {
  const wing = E.wing.value, name = E.tname.value.trim(), username = E.username.value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ""), password = E.password.value;
  if (!name || !username) throw new Error("Name and username are required");
  if (password.length < 6) throw new Error("Password must be at least 6 characters");
  if (S.teachers.some(t => t.username === username) || username === "admin") throw new Error("That username is already taken");
  let classId = E.classId.value, isNew = classId === "__new", className;
  if (isNew) {
    className = E.newClass.value.trim(); if (!className) throw new Error("Enter the new class name");
    classId = slug(`${wing}-${className}`); if (S.classes.some(c => c.id === classId)) throw new Error("A class with that name already exists in this wing");
  } else className = S.classes.find(c => c.id === classId).name;
  const taken = S.classes.find(c => c.id === classId); if (taken?.teacherUid) throw new Error("That class already has a teacher");
  setLoading(true);
  try {
    let uid;
    try { uid = await createTeacherAuth(username, password); }
    catch (e) { throw new Error(e.code === "auth/email-already-in-use" ? "That username already has a login. Choose another." : e.code === "auth/weak-password" ? "Password is too weak" : e.message); }
    await setDoc(doc(db, "users", uid), { role: "teacher", name, username, wing, classId, pnet: E.pnet.value.trim(), active: true, createdAt: serverTimestamp() });
    const data = { name: className, wing, shift: E.shift.value, pnet: E.pnet.value.trim(), teacherUid: uid, teacherName: name, updatedAt: serverTimestamp() };
    if (isNew) await setDoc(doc(db, "classes", classId), { ...data, roster: [], createdAt: serverTimestamp() });
    else await updateDoc(doc(db, "classes", classId), { ...data, teacherHint: deleteField() });
    modal({ title: "Teacher created ✔", html: `<p class="muted">Share these details with the teacher:</p><div class="cred">Website: ${esc(location.origin)}<br>Username: <b>${esc(username)}</b><br>Password: <b>${esc(password)}</b><br>Class: ${esc(className)} (${esc(wingName(wing))})</div>`,
      actions: [{ label: "Copy", cls: "primary", onClick: async () => { await navigator.clipboard?.writeText(`Username: ${username}\nPassword: ${password}`); toast("Copied", "success"); return false; } }, { label: "Done", cls: "ghost" }] });
  } finally { setLoading(false); }
}
async function removeTeacher(uid) {
  const t = S.teachers.find(x => x.uid === uid); if (!t) return;
  if (!(await confirmBox(`Remove ${t.name}? Their login stops working and the class becomes unassigned. Past records stay.`, { danger: true, ok: "Remove" }))) return;
  const b = writeBatch(db); b.delete(doc(db, "users", uid));
  S.classes.filter(c => c.teacherUid === uid).forEach(c => b.update(doc(db, "classes", c.id), { teacherUid: null, teacherName: null, teacherHint: t.name, updatedAt: serverTimestamp() }));
  await b.commit(); toast("Teacher removed", "success");
}

/* ---- import a wing workbook produced earlier (one sheet per class) ---- */
const cellText = v => v == null ? "" : typeof v === "object" ? (v.richText ? v.richText.map(t => t.text).join("") : (v.text ?? v.result ?? "")) : String(v);
async function importWorkbook(file, wing) {
  setLoading(true);
  try {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer());
    const found = [];
    wb.eachSheet(ws => {
      if (["summary", "data notes", "not filed"].includes(ws.name.trim().toLowerCase())) return;
      let hr = 0; for (let r = 1; r <= 15 && !hr; r++) if (cellText(ws.getCell(r, 1).value).replace(/[\s.]/g, "").toLowerCase() === "sno") hr = r;
      if (!hr) return;
      const map = {}; for (let c = 1; c <= 10; c++) { const h = cellText(ws.getCell(hr, c).value).toLowerCase();
        if (h.includes("father")) map.father = c; else if (/^g\.?\s?r/.test(h)) map.gr = c; else if (/\bfee\b/.test(h)) map.fee = c; else if (h.includes("name")) map.name = c; }
      if (!map.name) return;
      let teacher = "", pnet = "", shift = "";
      for (let r = 1; r < hr; r++) for (let c = 1; c <= 10; c++) { const t = cellText(ws.getCell(r, c).value);
        let m; if ((m = t.match(/teacher\s*name\s*[:.]?\s*(.*)/i))) teacher = m[1].trim(); if ((m = t.match(/pnet\s*no\.?\s*[:.]?\s*(.*)/i))) pnet = m[1].trim(); if ((m = t.match(/shift\s*[:.]?\s*(.*)/i))) shift = m[1].trim(); }
      const roster = [];
      for (let r = hr + 1; r <= ws.rowCount; r++) { const name = cellText(ws.getCell(r, map.name).value).replace(/\s+/g, " ").trim();
        if (!name || /signature|date submitted/i.test(name)) continue;
        roster.push({ gr: map.gr ? cellText(ws.getCell(r, map.gr).value).trim() : "", fee: map.fee ? cellText(ws.getCell(r, map.fee).value).trim() : "", name, father: map.father ? cellText(ws.getCell(r, map.father).value).trim() : "" }); }
      found.push({ name: ws.name.trim(), teacher, pnet, shift: /after/i.test(shift) ? "Afternoon" : /morn/i.test(shift) ? "Morning" : wingShift(wing), roster });
    });
    if (!found.length) throw new Error("No class sheets found in that workbook");
    if (!(await confirmBox(`Import ${found.length} classes (${found.reduce((s, x) => s + x.roster.length, 0)} students) into ${wingName(wing)}? Existing classes with the same name will have their student list replaced.`, { ok: "Import" }))) return;
    for (let i = 0; i < found.length; i += 400) {
      const b = writeBatch(db);
      found.slice(i, i + 400).forEach(x => { const id = slug(`${wing}-${x.name}`), ex = S.classes.find(c => c.id === id);
        const d = { name: x.name, wing, shift: x.shift, pnet: x.pnet, roster: x.roster, updatedAt: serverTimestamp() };
        if (!ex) { d.teacherUid = null; d.teacherName = null; d.teacherHint = x.teacher; d.createdAt = serverTimestamp(); }
        b.set(doc(db, "classes", id), d, { merge: true }); });
      await b.commit();
    }
    toast(`Imported ${found.length} classes`, "success");
  } catch (e) { console.error(e); toast(e.message, "error"); }
  setLoading(false);
}

/* ---------- vice principals ---------- */
function fillVps() {
  const el = $("#vpList"); if (!el) return;
  el.innerHTML = S.vps.length ? `<div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Wing</th><th>Active</th><th></th></tr></thead><tbody>${S.vps.map(v => `<tr><td class="name">${esc(v.name)}</td><td>${esc(v.username)}</td>
    <td><select data-vpwing="${esc(v.uid)}">${v.wing ? "" : "<option value=\"\" selected>— choose —</option>"}${WINGS.map(w => `<option value="${w.id}" ${w.id === v.wing ? "selected" : ""}>${esc(w.name)}</option>`).join("")}</select></td>
    <td><label class="switch"><input type="checkbox" data-act="toggle" data-uid="${esc(v.uid)}" ${v.active !== false ? "checked" : ""}><span></span></label></td><td class="actions"><button class="btn sm danger" data-act="remove-vp" data-uid="${esc(v.uid)}">${icon("trash")}</button></td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty">No Vice Principal yet. Use “Add VP” to create a login.</div>`;
  el.onchange = async e => { const u = e.target.dataset.vpwing; if (!u || !e.target.value) return; try { await updateDoc(doc(db, "users", u), { wing: e.target.value }); toast("VP wing updated", "success"); } catch (err) { toast(err.message, "error"); } };
}
function addVp() {
  modal({ title: "Add Vice Principal", html: `<form id="vpf" autocomplete="off"><label class="field"><span>Name</span><input name="name" required placeholder="e.g. Mr. Ahmed Ali"></label>
    <label class="field"><span>Wing (VP sees only this wing)</span><select name="wing">${WINGS.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label>
    <label class="field"><span>Username (login)</span><input name="username" required placeholder="ahmed.vp"></label>
    <label class="field"><span>Password</span><div class="pw"><input name="password" required minlength="6" placeholder="min 6 characters"><button type="button" class="icon-btn" id="vpGen">🎲</button></div></label></form>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Create VP", cls: "primary", onClick: async b => {
      const E = $("#vpf", b).elements, name = E.name.value.trim(), username = E.username.value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ""), password = E.password.value;
      if (!name || !username) throw new Error("Name and username are required"); if (password.length < 6) throw new Error("Password must be at least 6 characters");
      if (username === "admin" || S.teachers.some(t => t.username === username) || S.vps.some(v => v.username === username)) throw new Error("That username is already taken");
      setLoading(true);
      try { let uid; try { uid = await createTeacherAuth(username, password); } catch (e) { throw new Error(e.code === "auth/email-already-in-use" ? "That username already has a login. Choose another." : e.message); }
        await setDoc(doc(db, "users", uid), { role: "vp", name, username, wing: E.wing.value, active: true, createdAt: serverTimestamp() }); } finally { setLoading(false); }
      modal({ title: "Vice Principal created ✔", html: `<div class="cred">Website: ${esc(location.origin)}<br>Username: <b>${esc(username)}</b><br>Password: <b>${esc(password)}</b></div>`, actions: [{ label: "Done", cls: "primary" }] }); } }] });
  $("#vpGen").onclick = () => { $("#vpf").elements.password.value = randomPassword(); };
}

/* ---------- edit teacher / class ---------- */
function editTeacher(uid) {
  const t = S.teachers.find(x => x.uid === uid); if (!t) return;
  const cur = S.classes.find(c => c.teacherUid === uid);
  const opts = w => S.classes.filter(c => c.wing === w && (!c.teacherUid || c.teacherUid === uid)).sort((a, b) => classSort(a.name, b.name))
    .map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.teacherUid === uid ? " (current)" : ""}</option>`).join("") + `<option value="__new">➕ New class / section…</option>`;
  const m = modal({ title: `Edit ${t.name}`, html: `<form id="etf"><div class="grid2">
      <label class="field"><span>Teacher name</span><input name="tname" value="${esc(t.name)}" required></label>
      <label class="field"><span>ID number (PNET)</span><input name="pnet" value="${esc(t.pnet || cur?.pnet || "")}"></label>
      <label class="field"><span>Wing</span><select name="wing">${WINGS.map(w => `<option value="${w.id}" ${w.id === (cur?.wing || t.wing) ? "selected" : ""}>${esc(w.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Class / Section</span><select name="classId"></select></label>
      <label class="field" id="etNew" hidden><span>New class / section name</span><input name="newClass" placeholder="e.g. IV-A"></label>
      <label class="field"><span>Shift</span><select name="shift"><option>Morning</option><option>Afternoon</option></select></label></div>
      <p class="muted" style="margin:0">Username <b>${esc(t.username)}</b> cannot be changed.</p></form>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Save changes", cls: "primary", onClick: b => saveTeacher(t, cur, $("#etf", b).elements) }] });
  const E = $("#etf", m.el).elements, nw = $("#etNew", m.el);
  const fill = () => { E.classId.innerHTML = opts(E.wing.value); if (cur && cur.wing === E.wing.value) E.classId.value = cur.id; nw.hidden = E.classId.value !== "__new"; };
  E.wing.onchange = fill; E.classId.onchange = () => { nw.hidden = E.classId.value !== "__new"; };
  E.shift.value = cur?.shift || wingShift(E.wing.value); fill();
}
async function saveTeacher(t, cur, E) {
  const name = E.tname.value.trim(), pnet = E.pnet.value.trim(), wing = E.wing.value, shift = E.shift.value;
  if (!name) throw new Error("Teacher name is required");
  let classId = E.classId.value, isNew = classId === "__new", className;
  if (isNew) {
    className = E.newClass.value.trim(); if (!className) throw new Error("Enter the new class / section name");
    classId = slug(`${wing}-${className}`); if (S.classes.some(c => c.id === classId)) throw new Error("That class / section already exists in this wing — pick it from the list");
  } else {
    const c = S.classes.find(x => x.id === classId); className = c.name;
    if (c.teacherUid && c.teacherUid !== t.uid) throw new Error("That class already has a teacher");
  }
  const b = writeBatch(db);
  b.update(doc(db, "users", t.uid), { name, pnet, wing, classId, updatedAt: serverTimestamp() });
  if (cur && cur.id !== classId) b.update(doc(db, "classes", cur.id), { teacherUid: null, teacherName: null, teacherHint: name, updatedAt: serverTimestamp() });
  const data = { name: className, wing, shift, pnet, teacherUid: t.uid, teacherName: name, updatedAt: serverTimestamp() };
  if (isNew) b.set(doc(db, "classes", classId), { ...data, roster: [], createdAt: serverTimestamp() });
  else b.update(doc(db, "classes", classId), { ...data, teacherHint: deleteField() });
  await b.commit(); toast("Teacher updated", "success");
}
function editClass(id) {
  const c = S.classes.find(x => x.id === id); if (!c) return;
  modal({ title: `Edit ${c.name}`, html: `<form id="ecf"><label class="field"><span>Class / Section name</span><input name="cname" value="${esc(c.name)}" required></label>
      <label class="field"><span>ID number (PNET)</span><input name="pnet" value="${esc(c.pnet || "")}"></label>
      <label class="field"><span>Shift</span><select name="shift"><option ${c.shift === "Morning" ? "selected" : ""}>Morning</option><option ${c.shift === "Afternoon" ? "selected" : ""}>Afternoon</option></select></label>
      <p class="muted" style="margin:0">${(c.roster || []).length} students · ${esc(wingName(c.wing))}${c.teacherUid ? " · teacher " + esc(c.teacherName) : ""}</p></form>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Save", cls: "primary", onClick: async b => {
      const E = $("#ecf", b).elements, name = E.cname.value.trim(); if (!name) throw new Error("Enter a class / section name");
      const batch = writeBatch(db); batch.update(doc(db, "classes", id), { name, pnet: E.pnet.value.trim(), shift: E.shift.value, updatedAt: serverTimestamp() });
      if (c.teacherUid) batch.update(doc(db, "users", c.teacherUid), { pnet: E.pnet.value.trim(), updatedAt: serverTimestamp() });
      await batch.commit(); toast("Class updated", "success"); } }] });
}

/* ---------- export (download + keep a copy in Storage / database) ---------- */
async function deliver(wb, filename, meta) {
  const blob = await wbBlob(wb);
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  try {
    const path = `exports/${meta.type}/${Date.now()}_${filename}`, r = ref(storage, path);
    await uploadBytes(r, blob, { contentType: blob.type }); const url = await getDownloadURL(r);
    await addDoc(collection(db, "exports"), { ...meta, filename, path, url, size: blob.size, by: me.name || "Admin", createdAt: serverTimestamp() });
  } catch (e) { console.warn("Could not archive the export", e); toast("Downloaded (a saved copy could not be stored)", "info"); }
}
const wingNamesMap = () => Object.fromEntries(WINGS.map(w => [w.id, w.name]));
async function exportStudents(mode) {
  const names = wingNamesMap(), stamp = new Date().toISOString().slice(0, 10);
  const classes = mode === "all" ? S.classes : S.classes.filter(c => mode === "wings" || c.wing === mode);
  if (!studentRows(classes, names).length) return toast("No students to export yet — import or add students first", "error");
  setLoading(true);
  try {
    if (mode === "all") await deliver(buildAllStudentsWorkbook({ school: school.name, classes: S.classes, wingNames: names }), `All_Students_${stamp}.xlsx`, { type: "students", label: "All students" });
    else {
      const ids = mode === "wings" ? WINGS.map(w => w.id) : [mode];
      await deliver(buildWingStudentsWorkbook({ school: school.name, classes: S.classes, wingNames: names, wingIds: ids }),
        `${mode === "wings" ? "Wing_Wise" : names[mode].replace(/\s+/g, "_") + "_Wing"}_Students_${stamp}.xlsx`, { type: "students", label: mode === "wings" ? "Wing-wise students" : `${names[mode]} students`, wing: mode });
    }
    toast("Excel downloaded", "success");
  } finally { setLoading(false); }
}
async function delExport(id) {
  const x = S.exports.find(e => e.id === id); if (!x) return;
  if (!(await confirmBox(`Delete the saved copy of ${x.filename}?`, { danger: true, ok: "Delete" }))) return;
  try { if (x.path) await deleteObject(ref(storage, x.path)); } catch { }
  await deleteDoc(doc(db, "exports", id)); toast("Deleted", "success");
}
function fillExportList() {
  const el = $("#exList"); if (!el) return;
  el.innerHTML = S.exports.length ? `<div class="table-wrap"><table><thead><tr><th>File</th><th>Type</th><th>Created</th><th>Size</th><th></th></tr></thead><tbody>
    ${S.exports.map(x => `<tr><td class="name">${esc(x.filename)}</td><td><span class="badge muted">${esc(x.label || x.type)}</span></td><td>${fmtDate(x.createdAt)}</td><td>${x.size ? Math.max(1, Math.round(x.size / 1024)) + " KB" : "—"}</td>
      <td class="actions"><a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">${icon("download")} Open</a><button class="btn sm danger" data-act="del-export" data-id="${esc(x.id)}">${icon("trash")}</button></td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty">Every Excel file you export is saved here too, so you can download it again later.</div>`;
}
function fillStudentInfo() {
  const el = $("#stInfo"); if (!el) return; const names = wingNamesMap();
  const per = WINGS.map(w => ({ w, n: S.classes.filter(c => c.wing === w.id).reduce((t, c) => t + (c.roster || []).length, 0), k: S.classes.filter(c => c.wing === w.id).length }));
  el.innerHTML = `<div class="chips">${per.map(x => `<span class="chip">${esc(x.w.name)} · ${x.k} classes · ${x.n} students</span>`).join("")}<span class="chip"><b>Total ${per.reduce((t, x) => t + x.n, 0)} students</b></span></div>`;
}

/* ---------- export page ---------- */
function exportSkeleton() {
  return `<div class="card"><div class="card-head"><div><h3>Student lists</h3><span class="muted">Class / section, G.R. number, Fee number and student name — taken from the class lists (no month needed).</span></div></div>
    <div class="grid2" style="align-items:stretch">
      <div class="sub-card"><h3>All students</h3><p class="muted">One sheet with every student: wing, class / section, G.R. No, Fee No, name, father and teacher.</p>
        <button class="btn primary" data-act="students-all">${icon("download")} Download all students</button></div>
      <div class="sub-card"><h3>Wing-wise</h3><p class="muted">A summary plus one sheet per wing, with the students grouped by class / section.</p>
        <div class="row"><select id="stWing" style="flex:1;min-width:150px"><option value="wings">All wings (one sheet each)</option>${WINGS.map(w => `<option value="${w.id}">${esc(w.name)} only</option>`).join("")}</select>
        <button class="btn primary" data-act="students-wing">${icon("download")} Download</button></div></div></div>
    <div id="stInfo" style="margin-top:16px"></div></div>
  <div class="card"><div class="card-head"><div><h3>Attendance export</h3><span class="muted">Uses the month selected at the top (<b id="exM"></b>). Only published registers are included.</span></div></div>
    <div class="row"><label class="field" style="margin:0"><span>Wing</span><select id="exWing" style="width:240px"><option value="all">All wings (one file)</option>${WINGS.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label>
    <button class="btn primary" data-act="export" style="align-self:flex-end">${icon("download")} Download Excel</button>
    <button class="btn" data-act="export-pending" style="align-self:flex-end">${icon("alert")} Pending list only</button></div>
    <div id="exInfo" style="margin-top:18px"></div></div>
  <div class="card"><div class="card-head"><div><h3>Saved exports</h3><span class="muted">Copies kept in Firebase Storage</span></div></div><div id="exList"></div></div>`;
}
function mountExport() { $("#exWing").onchange = fillExportInfo; }
function fillExportInfo() {
  fillStudentInfo(); fillExportList();
  $("#exM").textContent = monthLabel(S.month); const w = $("#exWing").value, cs = assigned().filter(c => w === "all" || c.wing === w);
  const pub = cs.filter(c => st(c) === "published").length, pend = cs.filter(c => st(c) !== "published");
  $("#exInfo").innerHTML = `<div class="stats"><div class="stat"><small>Published</small><b>${pub}</b></div><div class="stat"><small>Not filed</small><b>${pend.length}</b></div></div>
    ${pend.length ? `<div class="alert warn">${icon("alert")}<div><b>Not yet filed:</b><div class="chips">${pend.map(c => `<span class="chip">${esc(c.teacherName)} · ${esc(c.name)}</span>`).join("")}</div></div></div>` : ""}`;
}
async function doExport(wid) {
  const ids = wid === "all" ? WINGS.map(w => w.id) : [wid], cs = S.classes.filter(c => ids.includes(c.wing));
  const records = cs.map(rec).filter(r => r && r.status === "published");
  if (!records.length) return toast("No published registers for this selection yet", "error");
  setLoading(true);
  try {
    const wingNames = Object.fromEntries(WINGS.map(w => [w.id, w.name]));
    const wb = buildWorkbook({ school: school.name, month: S.month, title: wid === "all" ? "All Wings" : `${wingNames[wid]} Wing`, classes: cs, records, wingNames, multiWing: wid === "all",
      draftIds: new Set(cs.filter(c => st(c) === "draft").map(c => c.id)) });
    await deliver(wb, `${wid === "all" ? "All_Wings" : wingNames[wid].replace(/\s+/g, "_") + "_Wing"}_Attendance_${S.month}.xlsx`, { type: "attendance", label: `Attendance · ${wid === "all" ? "All wings" : wingNames[wid]}`, month: S.month, wing: wid });
    toast("Excel downloaded", "success");
  } finally { setLoading(false); }
}
async function exportPending() {
  const w = $("#exWing").value, list = pendingList().filter(c => w === "all" || c.wing === w);
  if (!list.length) return toast("Everyone has filed 🎉", "success");
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Not Filed");
  ws.addRow(["Wing", "Class", "Teacher", "PNET No.", "Status"]).font = { bold: true };
  list.forEach(c => ws.addRow([wingName(c.wing), c.name, c.teacherName, c.pnet || "", st(c) === "draft" ? "Draft" : "Not filed"]));
  [18, 14, 28, 12, 12].forEach((x, i) => ws.getColumn(i + 1).width = x);
  await deliver(wb, `Pending_Attendance_${S.month}.xlsx`, { type: "attendance", label: "Pending list", month: S.month });
}

/* ---------- settings ---------- */
function settingsHTML() {
  return `<div class="grid2" style="align-items:start">
  <div class="card"><h3 style="margin-bottom:14px">School details</h3>
    <label class="field"><span>School name (login page, portals and every Excel file)</span><input id="sName" value="${esc(school.name)}"></label>
    <label class="field"><span>Default teaching days per month</span><input id="sDays" type="number" min="1" max="31" value="${school.teachingDays || 20}"></label>
    <button class="btn primary" id="sSave">Save settings</button></div>
  <div class="card"><h3 style="margin-bottom:14px">School logo</h3>
    <div class="row"><div id="logoPrev" style="width:84px;height:84px;border-radius:18px;background:var(--surface2);display:grid;place-items:center;overflow:hidden">${logo ? `<img src="${logo}" style="width:100%;height:100%;object-fit:cover">` : "🎓"}</div>
    <div class="stack" style="gap:8px"><button class="btn" id="lUp">${icon("upload")} Upload logo</button><button class="btn ghost sm" id="lDel">Remove logo</button><input type="file" id="lFile" accept="image/png,image/jpeg,image/webp" hidden></div></div>
    <p class="muted" style="margin-bottom:0">Stored in Firebase Storage. PNG/JPG/WebP, up to 2 MB.</p></div>
  <div class="card"><h3 style="margin-bottom:14px">Account</h3><p class="muted">Signed in as <b>${esc(me.name || "Administrator")}</b></p>
    <div class="row"><button class="btn" id="acPw">${icon("lock")} Change password</button><button class="btn danger" id="acOut">${icon("logout")} Sign out</button></div></div></div>`;
}
function mountSettings() {
  $("#acPw").onclick = () => passwordModal(changePassword); $("#acOut").onclick = logout;
  $("#sSave").onclick = async () => {
    const name = $("#sName").value.trim() || school.name, days = Math.min(Math.max(+$("#sDays").value || 20, 1), 31);
    try { await setDoc(doc(db, "settings", "school"), { name, teachingDays: days }, { merge: true }); school = { ...school, name, teachingDays: days }; applySchool(); toast("Settings saved — the new name is now used everywhere", "success"); }
    catch (e) { toast(e.message, "error"); }
  };
  $("#lUp").onclick = () => $("#lFile").click();
  $("#lFile").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast("Logo must be under 2 MB", "error");
    setLoading(true);
    try { const r = ref(storage, "branding/logo"); await uploadBytes(r, f, { contentType: f.type }); logo = await getDownloadURL(r); setFavicon(logo);
      $("#logoPrev").innerHTML = `<img src="${logo}" style="width:100%;height:100%;object-fit:cover">`; toast("Logo updated", "success"); }
    catch (err) { toast(err.message, "error"); }
    setLoading(false);
  };
  $("#lDel").onclick = async () => {
    if (!(await confirmBox("Remove the school logo?", { danger: true, ok: "Remove" }))) return;
    try { await deleteObject(ref(storage, "branding/logo")); } catch { }
    logo = null; $("#logoPrev").textContent = "🎓"; toast("Logo removed", "success");
  };
}

/* ---------- boot ---------- */
onSnapshot(query(collection(db, "exports"), orderBy("createdAt", "desc"), limit(10)), x => { S.exports = x.docs.map(d => ({ id: d.id, ...d.data() })); fillExportList(); }, () => { });
watchMonth();
