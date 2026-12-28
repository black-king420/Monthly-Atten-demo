export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const slug = s => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const pct = (p, a) => (p + a) > 0 ? (p / (p + a)) * 100 : 0;
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
export const monthLabel = k => { const [y, m] = k.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" }); };
export const fmtDate = ts => {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
export const naturalSort = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });

const P = {
  home: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10",
  layers: "M12 2 2 7l10 5 10-5-10-5z M2 17l10 5 10-5 M2 12l10 5 10-5",
  users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
  settings: "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
  moon: "M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z",
  bell: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0",
  check: "M20 6L9 17l-5-5",
  alert: "M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01",
  clip: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2 M9 2h6v4H9z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2",
  send: "M22 2L11 13 M22 2l-7 20-4-9-9-4 20-7z",
  trash: "M3 6h18 M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12",
  plus: "M12 5v14 M5 12h14",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  undo: "M3 7v6h6 M3 13a9 9 0 1 0 3-7.7L3 8",
  lock: "M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z M7 11V7a5 5 0 0 1 10 0v4",
  chev: "M6 9l6 6 6-6",
  trend: "M23 6l-9.5 9.5-5-5L1 18 M17 6h6v6",
  school: "M22 10L12 4 2 10l10 6 10-6z M6 12v5c3 2.5 9 2.5 12 0v-5"
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24"><path d="${P[n] || ""}"/></svg>`;

export function toast(msg, type = "info", ms = 3600) {
  let box = $("#toasts"); if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
  const t = document.createElement("div"); t.className = "toast " + type; t.textContent = msg; box.appendChild(t);
  requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, ms);
}

export function modal({ title, html, actions = [], wide = false, onClose }) {
  const back = document.createElement("div"); back.className = "modal-back";
  back.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
    <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Close">✕</button></div>
    <div class="modal-body">${html}</div><div class="modal-foot"></div></div>`;
  document.body.appendChild(back);
  const close = () => { back.classList.add("out"); setTimeout(() => back.remove(), 180); onClose && onClose(); };
  const foot = $(".modal-foot", back);
  actions.forEach(a => {
    const b = document.createElement("button"); b.className = "btn " + (a.cls || ""); b.textContent = a.label;
    b.onclick = async () => {
      if (!a.onClick) return close();
      b.disabled = true;
      try { const r = await a.onClick(back); if (r !== false) close(); } catch (e) { console.error(e); toast(e.message || "Something went wrong", "error"); }
      b.disabled = false;
    };
    foot.appendChild(b);
  });
  back.addEventListener("click", e => { if (e.target === back || e.target.closest("[data-x]")) close(); });
  requestAnimationFrame(() => back.classList.add("in"));
  return { el: back, close };
}

export function confirmBox(message, { ok = "Confirm", danger = false, title = "Please confirm" } = {}) {
  return new Promise(res => {
    let done = false; const settle = v => { if (!done) { done = true; res(v); } };
    modal({ title, html: `<p>${esc(message)}</p>`, onClose: () => settle(false),
      actions: [{ label: "Cancel", cls: "ghost" }, { label: ok, cls: danger ? "danger" : "primary", onClick: () => { settle(true); } }] });
  });
}

export function setLoading(on) {
  let el = $("#loader"); if (!el) { el = document.createElement("div"); el.id = "loader"; el.innerHTML = '<div class="spinner"></div>'; document.body.appendChild(el); }
  el.classList.toggle("on", !!on);
}
export function initTheme() {
  document.documentElement.dataset.theme = localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  initResponsive();
}
/* Adds data-label to every table cell so tables can render as cards on phones. */
function labelTables() {
  document.querySelectorAll("table").forEach(t => {
    const heads = [...t.querySelectorAll("thead th")].map(h => h.textContent.trim()); if (!heads.length) return;
    t.querySelectorAll("tbody tr").forEach(tr => [...tr.children].forEach((td, i) => {
      if (td.tagName === "TD" && !td.hasAttribute("data-label")) td.setAttribute("data-label", td.colSpan > 1 ? "" : (heads[i] || ""));
    }));
  });
}
function initResponsive() {
  if (window.__resp) return; window.__resp = 1; let raf = 0;
  new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; labelTables(); }); }).observe(document.body, { childList: true, subtree: true });
}
export function toggleTheme() {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t; localStorage.setItem("theme", t);
}
export function randomPassword(n = 8) {
  const c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; const a = new Uint32Array(n); crypto.getRandomValues(a);
  return [...a].map(x => c[x % c.length]).join("");
}
export function passwordModal(changePassword) {
  modal({
    title: "Change password",
    html: `<label class="field"><span>Current password</span><input id="cp0" type="password" autocomplete="current-password"></label>
           <label class="field"><span>New password (min 6)</span><input id="cp1" type="password" autocomplete="new-password"></label>`,
    actions: [{ label: "Cancel", cls: "ghost" }, { label: "Update", cls: "primary", onClick: async b => {
      const a = $("#cp0", b).value, n = $("#cp1", b).value;
      if (n.length < 6) { toast("New password must be at least 6 characters", "error"); return false; }
      try { await changePassword(a, n); toast("Password updated", "success"); }
      catch (e) { toast(e.code === "auth/invalid-credential" || e.code === "auth/wrong-password" ? "Current password is wrong" : e.message, "error"); return false; }
    } }]
  });
}

/* Use the school logo (uploaded in Admin → Settings) as the browser-tab icon; the bundled favicon stays as fallback. */
export function setFavicon(url) {
  if (!url) return;
  document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(l => l.remove());
  [["icon", ""], ["apple-touch-icon", ""]].forEach(([rel]) => { const l = document.createElement("link"); l.rel = rel; l.href = url; document.head.appendChild(l); });
}

/* Installable app: registers the service worker and shows an "Install app" button when the browser allows it. */
export function initInstall() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => { });
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return;
  let ev = null;
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua), android = /android/i.test(ua);
  const steps = ios ? ["Open this page in <b>Safari</b>", "Tap the <b>Share</b> button ⬆️", "Choose <b>Add to Home Screen</b>", "Tap <b>Add</b>"]
    : android ? ["Open this page in <b>Chrome</b>", "Tap the <b>⋮ menu</b> (top right)", "Choose <b>Install app</b> or <b>Add to Home screen</b>", "Tap <b>Install</b>"]
      : ["Open this page in <b>Chrome</b> or <b>Edge</b>", "Click the <b>install icon</b> ⊕ at the right of the address bar", "Click <b>Install</b>"];
  const howTo = () => modal({ title: "Download the app", html: `<p class="muted" style="margin-top:0">Add the portal to your ${ios || android ? "phone" : "computer"}. It opens full screen like a real app, with its own icon.</p><ol class="steps">${steps.map(t => `<li>${t}</li>`).join("")}</ol>`, actions: [{ label: "Got it", cls: "primary" }] });
  const go = async () => { if (!ev) return howTo(); ev.prompt(); await ev.userChoice.catch(() => { }); ev = null; };
  document.addEventListener("click", e => { if (e.target.closest("[data-install]")) go(); });
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); ev = e; });
  addEventListener("appinstalled", () => $$("[data-install]").forEach(x => x.remove()));
  if (!document.body.classList.contains("login-body")) {
    const f = document.createElement("button"); f.className = "btn primary install-fab"; f.dataset.install = ""; f.innerHTML = "📲 <span>Download app</span>"; document.body.appendChild(f);
  }
}

/* ---- remove a student: reason (TC / Transfer) + transfer choice + campus name ---- */
export function askRemoval(name) {
  return new Promise(res => {
    modal({ title: `Remove ${name || "student"}`, html: `<form id="rmf" autocomplete="off"><label class="field"><span>Reason</span><select name="reason"><option value="TC">TC (Transfer Certificate)</option><option value="Transfer">Transfer</option></select></label>
      <div id="rmT" hidden><label class="field"><span>Transfer choice</span><select name="type"><option>To another campus of our school</option><option>To another school</option><option>Other</option></select></label>
      <label class="field"><span id="rmL">Campus name</span><input name="campus"></label></div>
      <label class="field"><span>Date</span><input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}"></label></form>`,
      actions: [{ label: "Cancel", cls: "ghost", onClick: () => res(null) }, { label: "Remove student", cls: "danger", onClick: async b => {
        const E = $("#rmf", b).elements, tr = E.reason.value === "Transfer", campus = E.campus.value.trim();
        if (tr && !campus) throw new Error("Please enter the campus / school name");
        res({ reason: E.reason.value, transferType: tr ? E.type.value : "", campus: tr ? campus : "", date: E.date.value }); } }] });
    const F = $("#rmf"), sync = () => { $("#rmT").hidden = F.elements.reason.value !== "Transfer"; const t = F.elements.type.value;
      const l = t.includes("campus") ? "Campus name" : t.includes("another school") ? "School name" : "Campus / school name"; $("#rmL").textContent = l; F.elements.campus.placeholder = "Enter " + l.toLowerCase(); };
    F.elements.reason.onchange = F.elements.type.onchange = sync; sync();
  });
}
export function removedTable(list = []) {
  return list.length ? `<div class="table-wrap"><table><thead><tr><th>Student</th><th>G.R. No</th><th>Reason</th><th>Transferred to</th><th>Date</th></tr></thead><tbody>${[...list].reverse().map(x => `<tr><td class="name">${esc(x.name)}</td><td>${esc(x.gr || "—")}</td><td><span class="badge ${x.reason === "TC" ? "warn" : "muted"}">${esc(x.reason)}</span></td><td>${x.campus ? `${esc(x.campus)}<small class="muted"> · ${esc(x.transferType)}</small>` : "—"}</td><td>${esc(x.date || "")}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No students removed.</div>`;
}

/* ---- motion helpers: count-up numbers, button ripple, tap feedback ---- */
export function fxCount(root = document) {
  $$(".kpi b", root).forEach(b => {
    if (b.children.length || b.dataset.fx) return; b.dataset.fx = 1; const m = b.textContent.trim().match(/^(\d+(?:\.\d+)?)(%?)$/); if (!m) return;
    const to = +m[1], d = m[1].includes(".") ? 1 : 0, t0 = performance.now();
    (function f(t) { const p = Math.min((t - t0) / 800, 1), e = 1 - Math.pow(1 - p, 3); b.textContent = (to * e).toFixed(d) + m[2]; if (p < 1) requestAnimationFrame(f); })(t0);
  });
}
addEventListener("pointerdown", e => {
  const b = e.target.closest?.(".btn,.icon-btn,.side nav a,.qa,.tabs button"); if (!b) return;
  navigator.vibrate?.(8);
  if (!b.matches(".btn")) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), s = document.createElement("span");
  s.className = "ripple"; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s); setTimeout(() => s.remove(), 600);
}, { passive: true });

/* first-load entrance (only for the first seconds, so live updates never flicker) */
document.body.classList.add("boot"); setTimeout(() => document.body.classList.remove("boot"), 2600);

/* ---- theme colour picker (saved per device, works on every page) ---- */
const ACC = [["Teal", "#0d9488", "#4f46e5"], ["Violet", "#6d28d9", "#ec4899"], ["Ocean", "#0284c7", "#4f46e5"], ["Emerald", "#059669", "#0ea5e9"], ["Sunset", "#ea580c", "#db2777"], ["Rose", "#e11d48", "#7c3aed"]];
const applyAccent = i => { const a = ACC[i]; if (!a) return; document.querySelector("meta[name=theme-color]")?.setAttribute("content", a[1]); document.body.style.setProperty("--primary", a[1]); document.body.style.setProperty("--primary2", a[2]); };
let savedAcc = null; try { savedAcc = localStorage.getItem("accent"); } catch { }
if (savedAcc !== null) applyAccent(+savedAcc);
function openAccent() {
  const m = modal({ title: "Theme colour", html: `<div class="swatches">${ACC.map((a, i) => `<button type="button" class="sw ${String(i) === savedAcc ? "on" : ""}" data-i="${i}" title="${a[0]}" style="background:linear-gradient(135deg,${a[1]},${a[2]})"><span>${a[0]}</span></button>`).join("")}</div>`, actions: [{ label: "Done", cls: "primary" }] });
  m.el.addEventListener("click", e => { const s = e.target.closest(".sw"); if (!s) return; savedAcc = s.dataset.i; applyAccent(+savedAcc); try { localStorage.setItem("accent", savedAcc); } catch { } $$(".sw", m.el).forEach(x => x.classList.toggle("on", x === s)); });
}
new MutationObserver(() => { const t = document.getElementById("theme"); if (t && !document.getElementById("accent")) { const b = document.createElement("button"); b.id = "accent"; b.type = "button"; b.className = "icon-btn"; b.title = "Theme colour"; b.textContent = "🎨"; b.onclick = openAccent; t.before(b); } }).observe(document.body, { childList: true, subtree: true });

new MutationObserver(() => { if (document.body.classList.contains("boot")) fxCount(); }).observe(document.body, { childList: true, subtree: true });

/* ---- celebration when a register is published ---- */
export function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cols = ["#f43f5e", "#f59e0b", "#10b981", "#0ea5e9", "#8b5cf6", "#ec4899"], root = document.createElement("div");
  root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden"; document.body.appendChild(root);
  for (let i = 0; i < 70; i++) {
    const p = document.createElement("i"); p.style.cssText = `position:absolute;left:${Math.random() * innerWidth}px;top:-14px;width:${6 + Math.random() * 6}px;height:${10 + Math.random() * 8}px;background:${cols[i % 6]};border-radius:2px`;
    root.appendChild(p);
    p.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 260}px,${innerHeight + 40}px) rotate(${Math.random() * 900}deg)`, opacity: .85 }], { duration: 1800 + Math.random() * 1400, delay: Math.random() * 300, easing: "cubic-bezier(.2,.6,.4,1)" });
  }
  setTimeout(() => root.remove(), 3700);
}
