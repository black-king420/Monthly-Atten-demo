import { naturalSort, monthLabel, pct } from "./ui.js";

export const STATUSES = ["", "New admission", "TC", "Left", "Struck off", "Transferred"];
const EXCLUDED = ["TC", "Left", "Struck off", "Transferred"];
export const isExcluded = s => EXCLUDED.includes(s);

export function sums(rows) {
  let present = 0, absent = 0, counted = 0, excluded = 0, long = 0;
  rows.forEach(r => {
    if (isExcluded(r.status)) { excluded++; return; }
    counted++; present += +r.present || 0; absent += +r.absent || 0; if ((+r.absent || 0) > 3) long++;
  });
  return { students: rows.length, counted, excluded, present, absent, long, pct: pct(present, absent) };
}

/* natural class ordering: Beginner, Prep, Advance, One … then Roman numerals II, III, IV … */
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
const WORDS = ["beginner", "prep", "advance", "one"];
const classKey = n => {
  const m = String(n).trim().match(/^([A-Za-z]+)[\s-]*(.*)$/); if (!m) return [99, String(n)];
  const r = ROMAN[m[1].toUpperCase()]; const w = WORDS.indexOf(m[1].toLowerCase());
  return [r !== undefined ? 100 + r : (w >= 0 ? w : 98), m[2]];
};
export const classSort = (a, b) => { const x = classKey(a), y = classKey(b); return x[0] - y[0] || naturalSort(x[1], y[1]); };

const col = n => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const thin = { style: "thin", color: { argb: "FFBFBFBF" } };
const border = { top: thin, left: thin, bottom: thin, right: thin };
const F = (o = {}) => ({ name: "Arial", size: 10, ...o });
const headStyle = c => { c.font = F({ bold: true, color: { argb: "FFFFFFFF" } }); c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3864" } }; c.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; c.border = border; };
const sheetName = (wb, base) => {
  const n = String(base).replace(/[\\\/?*\[\]:]/g, "-").slice(0, 28) || "Class"; let name = n, i = 2;
  while (wb.getWorksheet(name)) name = `${n.slice(0, 26)}-${i++}`; return name;
};
const toDate = v => v ? (v.toDate ? v.toDate() : new Date(v)) : null;

/** One class register in the original school form. Returns where the figures live (for Summary formulas). */
export function addClassSheet(wb, rec, school) {
  const ws = wb.addWorksheet(sheetName(wb, rec.className), {
    views: [{ state: "frozen", ySplit: 7 }], pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });
  const father = rec.rows.some(r => r.father);
  const cols = ["S.No", "G.R.No", "Fee No", "Name of Student", ...(father ? ["Father Name"] : []), "Number of Days Present", "Number of Days Absent", "Reason if absent more than 03 days"];
  const n = cols.length, pc = father ? 6 : 5, ac = pc + 1;
  ws.mergeCells(1, 1, 1, n); ws.mergeCells(2, 1, 2, n);
  Object.assign(ws.getCell(1, 1), { value: String(school).toUpperCase(), font: F({ bold: true, size: 14 }), alignment: { horizontal: "center" } });
  Object.assign(ws.getCell(2, 1), { value: "Monthly Attendance Record", font: F({ bold: true, size: 11 }), alignment: { horizontal: "center" } });
  ws.mergeCells(4, 1, 4, 4); ws.mergeCells(5, 1, 5, 4); ws.mergeCells(4, 5, 4, 6); ws.mergeCells(5, 5, 5, 6);
  if (n > 7) { ws.mergeCells(4, 7, 4, n); ws.mergeCells(5, 7, 5, n); }
  const put = (r, c, v) => { const x = ws.getCell(r, c); x.value = v; x.font = F({ bold: true }); };
  put(4, 1, `Class/Sec: ${rec.className}`); put(4, 5, `Month: ${monthLabel(rec.month)}`); put(4, 7, `Teacher Name: ${rec.teacherName || ""}`);
  put(5, 1, `Shift: ${rec.shift || ""}`); put(5, 5, `No of Teaching Days: ${rec.teachingDays}`); put(5, 7, `PNET No. ${rec.pnet || ""}`);
  cols.forEach((h, i) => { const c = ws.getCell(7, i + 1); c.value = h; headStyle(c); }); ws.getRow(7).height = 32;
  const r0 = 8;
  rec.rows.forEach((r, i) => {
    const ex = isExcluded(r.status);
    const vals = [i + 1, r.gr || "", r.fee || "", r.name, ...(father ? [r.father || ""] : []), ex ? null : (r.present ?? null), ex ? null : (r.absent ?? null), ex ? r.status : (r.reason || "-")];
    vals.forEach((v, c) => {
      const cell = ws.getCell(r0 + i, c + 1); cell.value = v; cell.font = F(); cell.border = border;
      if (c !== 3 && !(father && c === 4) && c !== cols.length - 1) cell.alignment = { horizontal: "center" };
    });
  });
  const r1 = r0 + Math.max(rec.rows.length, 1) - 1;
  ws.getCell(r1 + 3, n).value = "VP's Signature: ___________";
  const d = toDate(rec.publishedAt);
  ws.getCell(r1 + 4, n).value = `Date Submitted: ${d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "___________"}`;
  [6, 10, 10, 34, ...(father ? [24] : []), 14, 14, 34].forEach((w, i) => ws.getColumn(i + 1).width = w);
  return { name: ws.name, r0, r1, pc, ac };
}

export function buildClassWorkbook(rec, school) {
  const wb = new ExcelJS.Workbook(); wb.creator = school; addClassSheet(wb, rec, school); return wb;
}

/** Wing (or all-wings) workbook: Summary + one sheet per published class + Not Filed list. */
export function buildWorkbook({ school, month, title, classes, records, wingNames, multiWing, draftIds = new Set() }) {
  const wb = new ExcelJS.Workbook(); wb.creator = school; wb.created = new Date();
  const sm = wb.addWorksheet("Summary", { views: [{ state: "frozen", ySplit: 3 }] });
  const recBy = Object.fromEntries(records.map(r => [r.classId, r]));
  const order = Object.keys(wingNames);
  const list = [...classes].sort((a, b) => order.indexOf(a.wing) - order.indexOf(b.wing) || classSort(a.name, b.name));
  const o = multiWing ? 1 : 0;
  const heads = [...(multiWing ? ["Wing"] : []), "Class", "Class Teacher", "PNET No.", "Status", "Students", "Total Present Days", "Total Absent Days", "Attendance %", "Students absent >3 days", "Published on"];
  const n = heads.length;
  sm.mergeCells(1, 1, 1, n);
  Object.assign(sm.getCell(1, 1), { value: `${String(school).toUpperCase()} — ${title} — Attendance Summary, ${monthLabel(month)}`, font: F({ bold: true, size: 13 }), alignment: { horizontal: "center" } });
  heads.forEach((h, i) => { const c = sm.getCell(3, i + 1); c.value = h; headStyle(c); }); sm.getRow(3).height = 32;

  const pendingRows = []; let r = 4; const first = r;
  list.forEach(c => {
    const rec = recBy[c.id];
    const row = [];
    if (multiWing) row.push(wingNames[c.wing] || c.wing);
    row.push(c.name, c.teacherName || "—", c.pnet || "");
    if (rec) {
      const info = addClassSheet(wb, rec, school), q = `'${info.name.replace(/'/g, "''")}'!`;
      const pr = `${q}${col(info.pc)}${info.r0}:${col(info.pc)}${info.r1}`, ar = `${q}${col(info.ac)}${info.r0}:${col(info.ac)}${info.r1}`;
      const s = sums(rec.rows);
      sm.getRow(r).values = [...row, "Published", { formula: `COUNTA(${q}D${info.r0}:D${info.r1})`, result: s.students },
        { formula: `SUM(${pr})`, result: s.present }, { formula: `SUM(${ar})`, result: s.absent },
        { formula: `IF(${col(6 + o)}${r}+${col(7 + o)}${r}=0,0,${col(6 + o)}${r}/(${col(6 + o)}${r}+${col(7 + o)}${r}))`, result: s.pct / 100 },
        { formula: `COUNTIF(${ar},">3")`, result: s.long }, toDate(rec.publishedAt)?.toLocaleDateString("en-GB") || ""];
    } else {
      const status = !c.teacherUid ? "No teacher" : draftIds.has(c.id) ? "Draft" : "NOT FILED";
      sm.getRow(r).values = [...row, status];
      pendingRows.push([...(multiWing ? [wingNames[c.wing] || c.wing] : []), c.name, c.teacherName || "—", c.pnet || "", status]);
    }
    r++;
  });
  const last = r - 1;
  [5, 6, 7, 9].forEach(k => { const L = col(k + o); sm.getCell(r, k + o).value = { formula: `SUM(${L}${first}:${L}${last})` }; });
  sm.getCell(r, 1).value = "TOTAL";
  sm.getCell(r, 8 + o).value = { formula: `IF(${col(6 + o)}${r}+${col(7 + o)}${r}=0,0,${col(6 + o)}${r}/(${col(6 + o)}${r}+${col(7 + o)}${r}))` };
  for (let rr = first; rr <= r; rr++) for (let c = 1; c <= n; c++) {
    const x = sm.getCell(rr, c); x.border = border; x.font = F(); if (c > 3 + o) x.alignment = { horizontal: "center" };
    if (c === 8 + o) x.numFmt = "0.0%";
    if (c === 4 + o && rr < r && /NOT FILED|Draft|No teacher/.test(String(x.value))) x.font = F({ bold: true, color: { argb: "FFC00000" } });
  }
  for (let c = 1; c <= n; c++) { const x = sm.getCell(r, c); x.font = F({ bold: true, color: { argb: "FFFFFFFF" } }); x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3864" } }; }
  [...(multiWing ? [18] : []), 14, 26, 11, 12, 10, 16, 16, 13, 16, 14].forEach((w, i) => sm.getColumn(i + 1).width = w);

  if (pendingRows.length) {
    const ws = wb.addWorksheet("Not Filed");
    const h = [...(multiWing ? ["Wing"] : []), "Class", "Teacher", "PNET No.", "Status"];
    h.forEach((t, i) => { const c = ws.getCell(1, i + 1); c.value = t; headStyle(c); });
    pendingRows.forEach((p, i) => p.forEach((v, c) => { const x = ws.getCell(i + 2, c + 1); x.value = v; x.font = F(); x.border = border; }));
    [...(multiWing ? [18] : []), 14, 28, 12, 14].forEach((w, i) => ws.getColumn(i + 1).width = w);
  }
  return wb;
}

export const wbBlob = async wb => new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
export async function saveWb(wb, filename) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(await wbBlob(wb)); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}


/* ---------- student lists (from the class rosters) ---------- */
export function studentRows(classes, wingNames) {
  const order = Object.keys(wingNames), rows = [];
  [...classes].sort((a, b) => order.indexOf(a.wing) - order.indexOf(b.wing) || classSort(a.name, b.name)).forEach(c =>
    (c.roster || []).forEach(s => rows.push({ wingId: c.wing, wing: wingNames[c.wing] || c.wing, cls: c.name, gr: s.gr || "", fee: s.fee || "", name: s.name, father: s.father || "", teacher: c.teacherName || c.teacherHint || "", pnet: c.pnet || "" })));
  return rows;
}
function listSheet(wb, sheet, title, school, rows, withWing) {
  const ws = wb.addWorksheet(sheet.slice(0, 31), { views: [{ state: "frozen", ySplit: 3 }], pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const heads = ["S.No", ...(withWing ? ["Wing"] : []), "Class / Section", "G.R. No", "Fee No", "Student Name", "Father Name", "Class Teacher", "ID No."];
  const n = heads.length;
  ws.mergeCells(1, 1, 1, n);
  Object.assign(ws.getCell(1, 1), { value: `${String(school).toUpperCase()} — ${title}`, font: F({ bold: true, size: 13 }), alignment: { horizontal: "center" } });
  heads.forEach((h, i) => { const c = ws.getCell(3, i + 1); c.value = h; headStyle(c); }); ws.getRow(3).height = 28;
  rows.forEach((r, i) => {
    const vals = [i + 1, ...(withWing ? [r.wing] : []), r.cls, r.gr, r.fee, r.name, r.father, r.teacher, r.pnet];
    vals.forEach((v, c) => { const x = ws.getCell(4 + i, c + 1); x.value = v; x.font = F(); x.border = border; if (heads[c] === "S.No" || heads[c] === "G.R. No" || heads[c] === "Fee No" || heads[c] === "Class / Section") x.alignment = { horizontal: "center" }; });
  });
  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: n } };
  [7, ...(withWing ? [18] : []), 16, 12, 12, 34, 26, 26, 11].forEach((w, i) => ws.getColumn(i + 1).width = w);
  ws.getCell(rows.length + 5, 1).value = `Total students: ${rows.length}`; ws.getCell(rows.length + 5, 1).font = F({ bold: true });
  return ws;
}
/** ONE sheet with every student: Wing, Class/Section, G.R. No, name … */
export function buildAllStudentsWorkbook({ school, classes, wingNames }) {
  const wb = new ExcelJS.Workbook(); wb.creator = school; wb.created = new Date();
  listSheet(wb, "All Students", "All Students", school, studentRows(classes, wingNames), true);
  return wb;
}
/** Summary + ONE sheet per wing (class/section, G.R. No, name …). */
export function buildWingStudentsWorkbook({ school, classes, wingNames, wingIds }) {
  const wb = new ExcelJS.Workbook(); wb.creator = school; wb.created = new Date();
  const ids = wingIds.filter(id => classes.some(c => c.wing === id));
  const sm = wb.addWorksheet("Summary", { views: [{ state: "frozen", ySplit: 3 }] });
  sm.mergeCells(1, 1, 1, 5);
  Object.assign(sm.getCell(1, 1), { value: `${String(school).toUpperCase()} — Students by Wing`, font: F({ bold: true, size: 13 }), alignment: { horizontal: "center" } });
  ["Wing", "Class / Section", "Class Teacher", "ID No.", "Students"].forEach((h, i) => { const c = sm.getCell(3, i + 1); c.value = h; headStyle(c); });
  let r = 4; const first = r;
  const order = Object.keys(wingNames);
  [...classes].filter(c => ids.includes(c.wing)).sort((a, b) => order.indexOf(a.wing) - order.indexOf(b.wing) || classSort(a.name, b.name)).forEach(c => {
    [wingNames[c.wing] || c.wing, c.name, c.teacherName || c.teacherHint || "—", c.pnet || "", (c.roster || []).length].forEach((v, i) => { const x = sm.getCell(r, i + 1); x.value = v; x.font = F(); x.border = border; if (i > 2) x.alignment = { horizontal: "center" }; });
    r++;
  });
  sm.getCell(r, 1).value = "TOTAL"; sm.getCell(r, 5).value = { formula: `SUM(E${first}:E${r - 1})` };
  for (let c = 1; c <= 5; c++) { const x = sm.getCell(r, c); x.font = F({ bold: true, color: { argb: "FFFFFFFF" } }); x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3864" } }; if (c === 5) x.alignment = { horizontal: "center" }; }
  [20, 18, 28, 12, 12].forEach((w, i) => sm.getColumn(i + 1).width = w);
  ids.forEach(id => listSheet(wb, wingNames[id] || id, `${wingNames[id] || id} Wing — Students`, school, studentRows(classes.filter(c => c.wing === id), wingNames), false));
  return wb;
}
