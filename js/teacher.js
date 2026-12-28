import { db, storage, doc, getDoc, getDocs, setDoc, updateDoc, collection, query, where, serverTimestamp,
         ref, uploadBytes, getDownloadURL, requireRole, logout, loadSchool, getLogoUrl, changePassword, wingName, wingShift } from "./firebase.js";
import { $, $$, esc, toast, setFavicon, initInstall, modal, confirmBox, setLoading, initTheme, toggleTheme, icon, monthKey, monthLabel, fmtDate, passwordModal, askRemoval, removedTable, confetti } from "./ui.js";
import { sums, isExcluded, STATUSES, buildClassWorkbook, wbBlob, saveWb } from "./excel.js";

initTheme();
const me = await requireRole("teacher");
const school = await loadSchool();
document.title = `${school.name} — Teacher`;
const logo = await getLogoUrl();
setFavicon(logo); initInstall();
const S = { classes: [], cls: null, month: monthKey(), days: school.teachingDays || 20, rows: [], status: "new", rec: null, tab: "attendance", notices: [], history: [], filter: "", dirty: false };
const locked = () => S.status === "published";

/* ---------- data ---------- */
const newRow = s => ({ gr: String(s.gr ?? ""), fee: String(s.fee ?? ""), name: s.name, father: s.father || "", present: null, absent: null, reason: "", status: "" });
const rowKey = r => `${r.gr}|${r.name}`;

async function loadClasses() {
  const q = await getDocs(query(collection(db, "classes"), where("teacherUid", "==", me.uid)));
  S.classes = q.docs.map(d => ({ id: d.id, ...d.data() }));
  S.cls = S.classes.find(c => c.id === S.cls?.id) || S.classes[0] || null;
}
async function loadNotices() {
  const q = await getDocs(query(collection(db, "messages"), where("toUid", "==", me.uid)));
  S.notices = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}
async function loadHistory() {
  const q = await getDocs(query(collection(db, "attendance"), where("teacherUid", "==", me.uid)));
  S.history = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.month.localeCompare(a.month));
}
async function loadMonth() {
  if (!S.cls) return;
  setLoading(true);
  try {
    const snap = await getDoc(doc(db, "attendance", `${S.cls.id}_${S.month}`));
    if (snap.exists()) {
      S.rec = { id: snap.id, ...snap.data() }; S.status = S.rec.status; S.days = S.rec.teachingDays || S.days;
      const feeOf = new Map((S.cls.roster || []).map(s => [`${s.gr ?? ""}|${s.name}`, String(s.fee ?? "")]));
      S.rows = S.rec.rows.map(r => ({ ...r, gr: String(r.gr ?? ""), fee: String(r.fee ?? "") || feeOf.get(rowKey(r)) || "" }));
      if (S.status !== "published") {
        S.rows = S.rows.filter(r => !(S.cls.removed || []).some(x => x.key === rowKey(r) && (x.month || "") <= S.month));
        const have = new Set(S.rows.map(rowKey));
        (S.cls.roster || []).forEach(s => { if (!have.has(`${s.gr ?? ""}|${s.name}`)) S.rows.push(newRow(s)); });
      }
    } else {
      S.rec = null; S.status = "new"; S.days = school.teachingDays || 20; S.rows = (S.cls.roster || []).map(newRow);
    }
    S.dirty = false;
  } catch (e) { console.error(e); toast("Could not load this month: " + e.message, "error"); }
  setLoading(false);
}

function recalc(r) {
  if (isExcluded(r.status)) { r.present = null; r.absent = null; return; }
  if (r.status === "New admission") { if (r.absent == null) r.absent = 0; return; }
  r.absent = r.present == null ? null : Math.max(S.days - r.present, 0);
}
const cleanRow = r => ({ gr: r.gr || "", fee: r.fee || "", name: r.name, father: r.father || "", present: r.present ?? null, absent: r.absent ?? null, reason: (r.reason || "").trim(), status: r.status || "" });
function payload(status) {
  const st = sums(S.rows);
  return { classId: S.cls.id, className: S.cls.name, wing: S.cls.wing, month: S.month, teachingDays: S.days, teacherUid: me.uid, teacherName: me.name,
    pnet: S.cls.pnet || me.pnet || "", shift: S.cls.shift || wingShift(S.cls.wing), rows: S.rows.map(cleanRow), status,
    summary: { present: st.present, absent: st.absent, students: st.students, pct: +st.pct.toFixed(1) }, updatedAt: serverTimestamp() };
}

/* ---------- shell ---------- */
function shell() {
  const unread = S.notices.filter(n => !n.read).length;
  $("#app").innerHTML = `
  <header class="topbar">
    <div class="brand">${logo ? `<img src="${logo}" alt="">` : `<div class="logo-ph">${esc((school.name || "S")[0])}</div>`}<div class="brand-text"><b>${esc(school.name)}</b><small>Teacher Portal</small></div></div>
    <div class="spacer"></div>
    <div class="top-right">
      <button class="icon-btn" id="bell" title="Notices">${icon("bell")}${unread ? `<span style="position:absolute;margin:-24px -22px 0 0;background:var(--bad);color:#fff;border-radius:99px;font-size:10px;padding:0 5px">${unread}</span>` : ""}</button>
      <button class="icon-btn" id="theme" title="Dark mode">${icon("moon")}</button>
      <button class="icon-btn" id="pw" title="Change password">${icon("lock")}</button>
      <button class="icon-btn" id="out" title="Sign out">${icon("logout")}</button>
    </div>
  </header>
  <main class="page narrow stack" id="main"></main>`;
  $("#theme").onclick = toggleTheme; $("#out").onclick = logout; $("#pw").onclick = () => passwordModal(changePassword);
  $("#bell").onclick = () => { S.tab = "notices"; draw(); };
}

function draw() {
  shell();
  const m = $("#main");
  if (!S.cls) { m.innerHTML = `<div class="card empty"><h3>No class assigned yet</h3><p>Hello ${esc(me.name)} — the administrator has not linked a class to your account. Please contact the office.</p></div>`; return; }
  const unread = S.notices.filter(n => !n.read).length;
  m.innerHTML = `
  <section class="card hero">
    <div><small class="muted">👋 Welcome, ${esc(me.name)}</small><h2>${esc(S.cls.name)} <span class="muted" style="font-weight:600">· ${esc(wingName(S.cls.wing))}</span></h2>
      <div class="meta"><span class="badge muted">Shift: ${esc(S.cls.shift || wingShift(S.cls.wing))}</span><span class="badge muted">PNET ${esc(S.cls.pnet || me.pnet || "—")}</span><span class="badge muted">${(S.cls.roster || []).length} students</span></div></div>
    <div class="spacer"></div>${S.tab === "attendance" && S.cls.roster?.length ? `<div class="ring" id="hring" style="--p:${progress()}" title="Register completion"><span>${progress()}%</span></div>` : ""}
    ${S.classes.length > 1 ? `<select id="clsSel" style="width:auto">${S.classes.map(c => `<option value="${esc(c.id)}" ${c.id === S.cls.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` : ""}
  </section>
  <nav class="tabs">
    ${[["attendance", "clip", "Attendance"], ["roster", "users", "Students"], ["history", "clock", "History"], ["notices", "bell", "Notices"]]
      .map(([k, i, l]) => `<button data-tab="${k}" class="${S.tab === k ? "on" : ""}">${icon(i)}<span class="tl">${l}</span>${k === "notices" && unread ? `<span class="cnt">${unread}</span>` : ""}</button>`).join("")}
  </nav>
  <div id="tview"></div>`;
  $$("[data-tab]").forEach(b => b.onclick = async () => { S.tab = b.dataset.tab; if (S.tab === "history") await loadHistory(); draw(); });
  const sel = $("#clsSel"); if (sel) sel.onchange = async () => { S.cls = S.classes.find(c => c.id === sel.value); await loadMonth(); draw(); };
  ({ attendance: viewAttendance, roster: viewRoster, history: viewHistory, notices: viewNotices })[S.tab]();
}

/* ---------- attendance ---------- */
const progress = () => { const n = S.rows.length, d = S.rows.filter(r => isExcluded(r.status) || r.present != null).length; return n ? Math.round(d / n * 100) : 0; };
function ringUpdate() { const r = $("#hring"); if (!r) return; const p = progress(); r.style.setProperty("--p", p); r.firstElementChild.textContent = p + "%"; }
function statsHTML() {
  const s = sums(S.rows), done = S.rows.filter(r => isExcluded(r.status) || r.present != null).length;
  return `<div class="stat"><small>Students</small><b>${s.students}</b></div><div class="stat"><small>Entered</small><b>${done}/${s.students}</b></div>
    <div class="stat"><small>Present</small><b>${s.present}</b></div><div class="stat"><small>Absent</small><b>${s.absent}</b></div>
    <div class="stat"><small>Rate</small><b>${s.pct.toFixed(1)}%</b></div><div class="stat"><small>Absent &gt;3d</small><b>${s.long}</b></div>
    <div class="prog-wrap"><div class="progress"><i style="width:${s.students ? done / s.students * 100 : 0}%"></i></div><small class="muted">${done} of ${s.students} entered</small></div>`;
}
function rowHTML(r, i) {
  const ex = isExcluded(r.status), ro = locked(), long = !ex && (r.absent || 0) > 3;
  const absCell = r.status === "New admission" && !ro
    ? `<input class="num" type="number" inputmode="numeric" min="0" max="${S.days}" value="${r.absent ?? 0}" data-f="absent">` : `<span class="abs">${ex ? "—" : (r.absent ?? "")}</span>`;
  return `<tr data-i="${i}" class="${ex ? "excl" : ""} ${long && !r.reason ? "warnrow" : ""} ${long || r.reason || r.status ? "open" : ""}">
    <td>${i + 1}</td><td data-label="G.R. No">${esc(r.gr)}</td><td data-label="Fee No">${esc(r.fee)}</td><td class="name"><span class="nm">${esc(r.name)}</span><button type="button" class="more-btn" data-more aria-label="Reason and status">${icon("chev")}</button></td>
    <td class="num"><input class="num" type="number" inputmode="numeric" min="0" max="${S.days}" value="${r.present ?? ""}" data-f="present" ${ro || ex ? "disabled" : ""}>${ro || ex ? "" : `<button type="button" class="qp" data-qp aria-label="Present all days" title="Present all days">✓</button>`}</td>
    <td class="num">${absCell}</td>
    <td><input class="reason" value="${esc(r.reason)}" data-f="reason" placeholder="${long ? "Reason required (absent > 3 days)" : ""}" ${ro || ex ? "disabled" : ""}></td>
    <td><select data-f="status" ${ro ? "disabled" : ""}>${STATUSES.map(s => `<option value="${esc(s)}" ${s === r.status ? "selected" : ""}>${s || "Regular"}</option>`).join("")}</select></td></tr>`;
}
function viewAttendance() {
  const v = $("#tview"), ro = locked();
  if (!(S.cls.roster || []).length) { v.innerHTML = `<div class="card empty"><h3>Add your students first</h3><p>Your register is empty. Add the students once and they will appear every month.</p><button class="btn primary" id="toRoster">${icon("users")} Add students</button></div>`; $("#toRoster").onclick = () => { S.tab = "roster"; draw(); }; return; }
  v.innerHTML = `
  ${ro ? `<div class="alert ok" style="margin-bottom:14px">${icon("check")}<div class="grow"><b>Published</b> on ${fmtDate(S.rec?.publishedAt)}. This register is locked — ask the admin to re-open it if you need to correct something.</div>
     <button class="btn sm" id="dl">${icon("download")} Excel</button></div>` : ""}
  <div class="card">
    <div class="row" style="margin-bottom:6px">
      <label class="field" style="margin:0"><span>Month</span><input type="month" id="mon" value="${S.month}" style="width:170px"></label>
      <label class="field" style="margin:0"><span>Teaching days</span><input type="number" id="days" min="1" max="31" value="${S.days}" style="width:110px" ${ro ? "disabled" : ""}></label>
      <label class="field" style="margin:0;flex:1;min-width:180px"><span>Search</span><input id="q" placeholder="Name, G.R. No or Fee No" value="${esc(S.filter)}"></label>
      <div class="spacer"></div>
    </div>
    <div class="stats" id="stats">${statsHTML()}</div>
    <div class="table-wrap"><table class="att"><thead><tr><th>#</th><th>G.R. No</th><th>Fee No</th><th>Student</th><th class="num">Present</th><th class="num">Absent</th><th>Reason (if absent &gt; 3 days)</th><th>Status</th></tr></thead>
    <tbody id="tb">${S.rows.map(rowHTML).join("")}</tbody></table></div>
  </div>
  ${ro ? "" : `<div class="actionbar"><button class="btn" id="allp" title="Mark every student without an entry as fully present">${icon("check")} All present</button><button class="btn" id="save">Save draft</button><button class="btn primary" id="pub">${icon("send")} Publish</button></div>`}`;
  filterRows();
  $("#tb").addEventListener("click", e => { const b = e.target.closest("[data-more]"); if (b) b.closest("tr").classList.toggle("open"); });
  $("#tb").addEventListener("click", e => { const q = e.target.closest("[data-qp]"); if (!q) return; const i = q.closest("tr").querySelector("[data-f=present]"); i.value = S.days; i.dispatchEvent(new Event("input", { bubbles: true })); });
  $("#mon").onchange = async e => { if (S.dirty && !(await confirmBox("You have unsaved changes. Switch month anyway?"))) { e.target.value = S.month; return; } S.month = e.target.value || S.month; await loadMonth(); draw(); };
  $("#q").oninput = e => { S.filter = e.target.value; filterRows(); };
  if (ro) { $("#dl").onclick = () => downloadRec(); return; }
  $("#days").onchange = e => { S.days = Math.min(Math.max(+e.target.value || 20, 1), 31); S.rows.forEach(recalc); S.dirty = true; draw(); };
  $("#allp").onclick = () => { S.rows.forEach(r => { if (!isExcluded(r.status) && r.present == null) { r.present = S.days; recalc(r); } }); S.dirty = true; draw(); };
  $("#save").onclick = () => save(false); $("#pub").onclick = publish;
  $("#tb").addEventListener("input", onCell); $("#tb").addEventListener("change", e => { if (e.target.dataset.f === "status") onCell(e); });
}
function filterRows() {
  const q = S.filter.trim().toLowerCase();
  $$("#tb tr").forEach(tr => { const r = S.rows[+tr.dataset.i]; tr.hidden = !!q && !(`${r.name} ${r.gr} ${r.fee || ""}`.toLowerCase().includes(q)); });
}
function onCell(e) {
  const t = e.target, tr = t.closest("tr"); if (!tr) return; const i = +tr.dataset.i, r = S.rows[i], f = t.dataset.f; S.dirty = true;
  if (f === "present") { r.present = t.value === "" ? null : Math.min(Math.max(+t.value, 0), S.days); recalc(r); }
  else if (f === "absent") r.absent = Math.min(Math.max(+t.value || 0, 0), S.days);
  else if (f === "reason") r.reason = t.value;
  else if (f === "status") { r.status = t.value; recalc(r); tr.outerHTML = rowHTML(r, i); $("#stats").innerHTML = statsHTML(); ringUpdate(); return; }
  if (f === "present") { const a = tr.querySelector(".abs"); if (a) a.textContent = r.absent ?? ""; }
  const long = !isExcluded(r.status) && (r.absent || 0) > 3; tr.classList.toggle("warnrow", long && !r.reason.trim()); if (long) tr.classList.add("open");
  $("#stats").innerHTML = statsHTML(); ringUpdate();
}

async function save(silent) {
  setLoading(true);
  try {
    await setDoc(doc(db, "attendance", `${S.cls.id}_${S.month}`), { ...payload("draft"), createdAt: S.rec?.createdAt ?? serverTimestamp() });
    S.dirty = false; if (!silent) toast("Draft saved", "success");
    const s = await getDoc(doc(db, "attendance", `${S.cls.id}_${S.month}`)); S.rec = { id: s.id, ...s.data() }; S.status = "draft";
  } catch (e) { console.error(e); toast("Could not save: " + e.message, "error"); }
  finally { setLoading(false); }
}

async function publish() {
  const live = S.rows.filter(r => !isExcluded(r.status));
  const missing = live.filter(r => r.present == null);
  if (missing.length) return toast(`${missing.length} student(s) still have no attendance entered`, "error");
  if (live.some(r => r.present > S.days)) return toast("Some students have more present days than teaching days", "error");
  const noReason = live.filter(r => (r.absent || 0) > 3 && !(r.reason || "").trim());
  if (noReason.length && !(await confirmBox(`${noReason.length} student(s) are absent more than 3 days without a reason. Publish anyway?`, { ok: "Publish anyway" }))) return;
  if (!(await confirmBox(`Publish the ${monthLabel(S.month)} attendance for ${S.cls.name}? It will be locked and the admin will see it immediately.`, { ok: "Publish" }))) return;
  setLoading(true);
  try {
    const base = payload("published"), rec = { ...base, publishedAt: new Date() };
    let fileUrl = null, filePath = null;
    try {
      filePath = `registers/${S.month}/${S.cls.id}.xlsx`;
      const blob = await wbBlob(buildClassWorkbook(rec, school.name));
      const r = ref(storage, filePath); await uploadBytes(r, blob, { contentType: blob.type }); fileUrl = await getDownloadURL(r);
    } catch (e) { console.warn("Storage upload failed", e); toast("Published, but the Excel copy could not be stored", "info"); filePath = null; }
    await setDoc(doc(db, "attendance", `${S.cls.id}_${S.month}`), { ...base, fileUrl, filePath, publishedAt: serverTimestamp(), createdAt: S.rec?.createdAt ?? serverTimestamp() });
    toast("Attendance published ✔", "success"); confetti(); S.dirty = false; await loadMonth(); draw();
  } catch (e) { console.error(e); toast("Publish failed: " + e.message, "error"); }
  setLoading(false);
}
async function downloadRec(rec = S.rec) {
  if (rec?.fileUrl) return window.open(rec.fileUrl, "_blank");
  await saveWb(buildClassWorkbook(rec, school.name), `${rec.className}_${rec.month}.xlsx`);
}

/* ---------- roster ---------- */
let roster = [], pendingRemoved = [];
function viewRoster() {
  pendingRemoved = []; roster = (S.cls.roster || []).map(s => ({ gr: String(s.gr ?? ""), fee: String(s.fee ?? ""), name: s.name, father: s.father || "" }));
  const v = $("#tview");
  v.innerHTML = `<div class="card"><div class="card-head"><div><h3>Class students</h3><p class="muted" style="margin:0">Add once — they appear in every month's register.</p></div>
    <div class="row"><button class="btn" id="add">${icon("plus")} Add</button><button class="btn" id="paste">${icon("upload")} Paste list</button><button class="btn primary" id="saveR">Save students</button></div></div>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>G.R. No</th><th>Fee No</th><th>Student name</th><th>Father name (optional)</th><th></th></tr></thead><tbody id="rb"></tbody></table></div></div>
    <div class="card" style="margin-top:16px"><div class="card-head"><div><h3>Removed students</h3><p class="muted" style="margin:0">TC and transfer record of this class</p></div></div>${removedTable(S.cls.removed)}</div>`;
  const paint = () => {
    $("#rb").innerHTML = roster.map((s, i) => `<tr data-i="${i}"><td>${i + 1}</td><td><input data-f="gr" value="${esc(s.gr)}" style="width:110px"></td><td><input data-f="fee" value="${esc(s.fee)}" style="width:110px"></td><td><input data-f="name" value="${esc(s.name)}"></td><td><input data-f="father" value="${esc(s.father)}"></td><td class="right"><button class="icon-btn" data-del title="Remove">${icon("trash")}</button></td></tr>`).join("")
      || `<tr><td colspan="6" class="empty">No students yet.</td></tr>`;
  };
  paint();
  $("#rb").addEventListener("input", e => { const tr = e.target.closest("tr"); if (tr && e.target.dataset.f) roster[+tr.dataset.i][e.target.dataset.f] = e.target.value; });
  $("#rb").addEventListener("click", async e => { const b = e.target.closest("[data-del]"); if (!b) return; const i = +b.closest("tr").dataset.i;
    const s = roster[i]; if (!s.name.trim()) { roster.splice(i, 1); return paint(); }
    const x = await askRemoval(s.name); if (!x) return;
    pendingRemoved.push({ gr: s.gr.trim(), fee: (s.fee || "").trim(), name: s.name.trim(), father: s.father.trim(), key: `${s.gr.trim()}|${s.name.trim()}`, ...x, month: S.month, by: me.name || "Teacher" });
    roster.splice(i, 1); paint(); toast(`${s.name} removed — tap “Save students” to confirm`, "info"); });
  $("#add").onclick = () => { roster.push({ gr: "", fee: "", name: "", father: "" }); paint(); $$("#rb tr:last-child input")[2]?.focus(); };
  $("#paste").onclick = () => modal({ title: "Paste student list", html: `<p class="muted">One student per line: <b>G.R. No</b>, <b>Fee No</b>, <b>Name</b>, <b>Father</b> (optional) — separated by Tab or comma. Copy straight from Excel.</p><textarea id="pt" rows="10" placeholder="5432&#9;1187&#9;Ayesha Khan&#9;Imran Khan"></textarea>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Add to list", cls: "primary", onClick: b => {
      const lines = $("#pt", b).value.split("\n").map(l => l.split(/\t|,/).map(x => x.trim())).filter(p => p.length && p.some(Boolean));
      lines.forEach(p => {
        if (p.length >= 4) roster.push({ gr: p[0], fee: p[1], name: p[2], father: p[3] || "" });
        else if (p.length === 3) roster.push({ gr: p[0], fee: p[1], name: p[2], father: "" });
        else if (p.length === 2) roster.push({ gr: p[0], fee: "", name: p[1], father: "" });
        else roster.push({ gr: "", fee: "", name: p[0], father: "" }); });
      roster = roster.filter(s => s.name); paint(); toast(`${lines.length} student(s) added — remember to save`, "success"); } }] });
  $("#saveR").onclick = async () => {
    const list = roster.filter(s => s.name.trim()).map(s => ({ gr: s.gr.trim(), fee: (s.fee || "").trim(), name: s.name.trim().replace(/\s+/g, " "), father: s.father.trim() }));
    setLoading(true);
    try { const removed = [...(S.cls.removed || []), ...pendingRemoved];
    await updateDoc(doc(db, "classes", S.cls.id), { roster: list, removed, updatedAt: serverTimestamp() }); S.cls.roster = list; S.cls.removed = removed; pendingRemoved = []; toast("Students saved", "success"); await loadMonth(); draw(); }
    catch (e) { toast("Could not save: " + e.message, "error"); }
    setLoading(false);
  };
}

/* ---------- history & notices ---------- */
function viewHistory() {
  const mine = S.history.filter(h => h.classId === S.cls.id);
  $("#tview").innerHTML = `<div class="card"><h3 style="margin-bottom:14px">Past registers</h3>${mine.length ? `<div class="table-wrap"><table><thead><tr><th>Month</th><th>Status</th><th class="num">Present</th><th class="num">Absent</th><th class="num">%</th><th>Published</th><th></th></tr></thead><tbody>
    ${mine.map(h => `<tr><td><b>${monthLabel(h.month)}</b></td><td>${h.status === "published" ? '<span class="badge ok">Published</span>' : '<span class="badge warn">Draft</span>'}</td>
      <td class="num">${h.summary?.present ?? "—"}</td><td class="num">${h.summary?.absent ?? "—"}</td><td class="num">${h.summary?.pct ?? "—"}%</td><td>${fmtDate(h.publishedAt)}</td>
      <td class="actions"><button class="btn sm" data-open="${h.month}">Open</button>${h.status === "published" ? `<button class="btn sm" data-dl="${h.id}">${icon("download")}</button>` : ""}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="empty">Nothing filed yet.</div>`}</div>`;
  $$("[data-open]").forEach(b => b.onclick = async () => { S.month = b.dataset.open; S.tab = "attendance"; await loadMonth(); draw(); });
  $$("[data-dl]").forEach(b => b.onclick = () => downloadRec(S.history.find(h => h.id === b.dataset.dl)));
}
function viewNotices() {
  $("#tview").innerHTML = `<div class="card"><div class="card-head"><h3>Notices from the office</h3>${S.notices.some(n => !n.read) ? `<button class="btn sm" id="readAll">Mark all read</button>` : ""}</div>
    ${S.notices.length ? S.notices.map(n => `<div class="notice ${n.read ? "" : "unread"}"><b>${esc(n.text)}</b><div class="muted" style="font-size:12px;margin-top:4px">${fmtDate(n.createdAt)} · ${esc(n.from || "Admin")}</div></div>`).join("") : `<div class="empty">No notices. You're all caught up 🎉</div>`}</div>`;
  const ra = $("#readAll"); if (ra) ra.onclick = async () => {
    await Promise.all(S.notices.filter(n => !n.read).map(n => updateDoc(doc(db, "messages", n.id), { read: true }))); await loadNotices(); draw(); };
}

window.addEventListener("beforeunload", e => { if (S.dirty) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- boot ---------- */
setLoading(true);
await loadClasses(); await Promise.all([loadNotices(), loadHistory(), loadMonth()]);
setLoading(false);
draw();
if (S.notices.some(n => !n.read)) toast(`You have ${S.notices.filter(n => !n.read).length} new notice(s) from the office`, "info", 5000);
