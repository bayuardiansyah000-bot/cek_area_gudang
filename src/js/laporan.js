/* ============ REKAP ============ */
function rekapRange() {
  const input = document.getElementById("rekapDate");
  if (!input.value) input.value = todayStr();
  syncKalender("rekapDate");
  return { from: input.value, to: input.value };
}
function fmtShortDate(dateStr) {
  return dateStr ? dateStr.split("-").reverse().join("/") : "-";
}
function rekapPeriodLabel(from, to) {
  if (!from && !to) return "Semua tanggal";
  if (from === to) return fmtDateLabel(from);
  return `${fmtShortDate(from)} – ${fmtShortDate(to)}`;
}
function logsInRange(from, to) {
  return data.logs.filter(l => {
    const d = l && logDateStr(l.time);
    return d && (!from || d >= from) && (!to || d <= to);
  });
}
function logItems(l) {
  if (Array.isArray(l.items) && l.items.length) return l.items.filter(Boolean);
  return (l.ngItems || []).map(label => ({ label, val: "NG", note: l.note, repairs: [] }));
}
function countDays(from, to) {
  const today = todayStr();
  const end = to && to < today ? to : today;
  const start = from || data.logs.map(l => logDateStr(l.time)).filter(Boolean).sort()[0] || end;
  if (start > end) return 0;
  return Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000) + 1;
}
function pctOf(part, total) {
  return total ? Math.min(100, Math.round(part / total * 100)) : 0;
}
function rekapStats(from, to) {
  const logs = logsInRange(from, to).sort((a, b) => new Date(a.time) - new Date(b.time));
  const days = countDays(from, to);
  const rows = new Map();
  const rowFor = (section, floor) => {
    const key = dk(section, floor);
    if (!rows.has(key)) rows.set(key, { section, floor, target: 0, done: 0, ok: 0, ng: 0 });
    return rows.get(key);
  };
  const dates = datesInRange(from, to);
  getAllCombos().forEach(c => { rowFor(c.section, c.floor).target = floorItems(c.section, c.floor).length * dates.filter(d => !isSectionOff(c.section, d)).length; });

  const seen = new Set();
  const findings = [];
  logs.forEach(l => {
    const row = rowFor(l.section, Number(l.floor));
    const day = logDateStr(l.time);
    logItems(l).forEach(it => {
      if (!it.val) return;
      const key = `${day}|${l.section}|${l.floor}|${it.id || it.label}`;
      if (seen.has(key)) return;
      seen.add(key);
      row.done++;
      const active = floorItems(l.section, Number(l.floor)).some(x => it.id ? x.id === it.id : x.label === it.label);
      if (!active) row.target++;
      if (it.val === "NG") {
        row.ng++;
        const repairs = Array.isArray(it.repairs) ? it.repairs : [];
        findings.push({ log: l, item: it, repaired: it.repairStatus === "SELESAI", lastRepair: repairs[repairs.length - 1] || null });
      } else {
        row.ok++;
      }
    });
  });

  const order = name => (data.sectionMeta[name] ? data.sectionMeta[name].sortOrder : 9999);
  const bySection = new Map();
  [...rows.values()].forEach(r => {
    if (!bySection.has(r.section)) bySection.set(r.section, []);
    bySection.get(r.section).push(r);
  });
  const sum = (list, key) => list.reduce((n, r) => n + r[key], 0);
  const sections = [...bySection.entries()]
    .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
    .map(([section, floors]) => {
      floors.sort((a, b) => a.floor - b.floor);
      return { section, floors, target: sum(floors, "target"), done: sum(floors, "done"), ok: sum(floors, "ok"), ng: sum(floors, "ng") };
    });
  const all = [...rows.values()];
  return {
    logs, days, sections, findings, hasSunday: dates.some(d => isSectionOff("B2B", d)),
    target: sum(all, "target"), done: sum(all, "done"), ok: sum(all, "ok"), ng: sum(all, "ng"),
    open: findings.filter(f => !f.repaired).length,
  };
}
function progressTone(done, target) {
  if (target && done >= target) return "done";
  return done > 0 ? "partial" : "none";
}
function datesInRange(from, to) {
  const today = todayStr();
  const end = to && to < today ? to : today;
  const start = from || data.logs.map(l => logDateStr(l.time)).filter(Boolean).sort()[0] || end;
  if (start > end) return [];
  const out = [];
  for (let t = Date.parse(start + "T00:00:00Z"), last = Date.parse(end + "T00:00:00Z"); t <= last; t += 86400000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}
function uncheckedGroups(from, to) {
  const dates = datesInRange(from, to);
  if (!dates.length) return [];
  const filled = new Set();
  logsInRange(from, to).forEach(l => {
    const day = logDateStr(l.time);
    if (!day) return;
    logItems(l).forEach(it => {
      if (!it || !it.val) return;
      filled.add(`${day}|${l.section}|${Number(l.floor)}|${it.id || it.label}`);
    });
  });
  const order = name => (data.sectionMeta[name] ? data.sectionMeta[name].sortOrder : 9999);
  const groups = [];
  getAllCombos().forEach(c => {
    const items = floorItems(c.section, c.floor);
    if (!items.length) return;
    const missing = [];
    dates.filter(day => !isSectionOff(c.section, day)).forEach(day => items.forEach(it => {
      const key = `${day}|${c.section}|${c.floor}|${it.id || it.label}`;
      if (!filled.has(key)) missing.push(it);
    }));
    if (missing.length) groups.push({ section: c.section, floor: c.floor, items: missing });
  });
  return groups.sort((a, b) => order(a.section) - order(b.section) || a.section.localeCompare(b.section) || a.floor - b.floor);
}
function openUncheckedList() {
  const { from, to } = rekapRange();
  const groups = uncheckedGroups(from, to);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  document.getElementById("uncheckedSubtitle").textContent = `${rekapPeriodLabel(from, to)} · ${total} item belum dicek`;
  const list = document.getElementById("uncheckedList");
  list.innerHTML = groups.length
    ? groups.map(g => `
        <div class="rounded-xl border border-slate-200 overflow-hidden">
          <div class="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 border-b border-slate-200">
            <div class="text-xs font-bold text-slate-800">${esc(g.section)} <span class="font-normal text-slate-500">· Lantai ${g.floor}</span></div>
            <span class="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 tabular-nums">${g.items.length}</span>
          </div>
          <ol class="divide-y divide-slate-100">
            ${g.items.map((it, i) => `
              <li class="flex items-start gap-2 px-3 py-2 text-xs text-slate-700">
                <span class="shrink-0 w-4 text-right tabular-nums text-slate-400">${i + 1}.</span>
                <span class="min-w-0 break-words leading-snug">${esc(it.label || it.id || "-")}</span>
              </li>`).join("")}
          </ol>
        </div>`).join("")
    : `<div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-6 text-center text-sm text-emerald-800 font-semibold">Semua item sudah dicek pada tanggal ini.</div>`;
  document.getElementById("uncheckedModal").classList.remove("hidden");
  document.getElementById("uncheckedTitle").focus({ preventScroll: true });
}
function closeUncheckedList() {
  document.getElementById("uncheckedModal").classList.add("hidden");
}
document.getElementById("uncheckedModal").addEventListener("click", e => {
  if (e.target.id === "uncheckedModal") closeUncheckedList();
});
function openNgList() {
  const { from, to } = rekapRange();
  const stats = rekapStats(from, to);
  const findings = [...stats.findings].sort((a, b) =>
    (a.repaired - b.repaired) || (new Date(b.item.time || b.log.time) - new Date(a.item.time || a.log.time)));
  const order = name => (data.sectionMeta[name] ? data.sectionMeta[name].sortOrder : 9999);
  const groups = new Map();
  findings.forEach(f => {
    const key = `${f.log.section}|${Number(f.log.floor)}`;
    if (!groups.has(key)) groups.set(key, { section: f.log.section, floor: Number(f.log.floor), findings: [] });
    groups.get(key).findings.push(f);
  });
  const grouped = [...groups.values()].sort((a, b) =>
    order(a.section) - order(b.section) || a.section.localeCompare(b.section) || a.floor - b.floor);
  const total = findings.length;
  document.getElementById("ngModalSubtitle").textContent =
    `${rekapPeriodLabel(from, to)} · ${total} temuan NG${stats.open ? ` · ${stats.open} belum diperbaiki` : ""}`;
  document.getElementById("ngModalList").innerHTML = total
    ? grouped.map(g => `
        <div class="rounded-xl border border-slate-200 overflow-hidden">
          <div class="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 border-b border-slate-200">
            <div class="text-xs font-bold text-slate-800">${esc(g.section)} <span class="font-normal text-slate-500">· Lantai ${g.floor}</span></div>
            <span class="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 tabular-nums">${g.findings.length}</span>
          </div>
          <ol class="divide-y divide-slate-100">
            ${g.findings.map((f, i) => {
              const note = f.item.note || f.log.note || "";
              return `
                <li class="flex items-start gap-2 px-3 py-2 text-xs text-slate-700">
                  <span class="shrink-0 w-4 text-right tabular-nums text-slate-400">${i + 1}.</span>
                  <span class="min-w-0 flex-1">
                    <span class="block font-semibold text-slate-900 leading-snug break-words">${esc(f.item.label || f.item.id || "-")}</span>
                    <span class="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${f.repaired ? "bg-emerald-100 text-emerald-700" : "bg-amber-200 text-amber-900"}">${f.repaired ? "Sudah diperbaiki" : "Belum diperbaiki"}</span>
                    ${note ? `<span class="block text-rose-800 mt-1 leading-snug break-words">"${esc(note)}"</span>` : ""}
                  </span>
                </li>`;
            }).join("")}
          </ol>
        </div>`).join("")
    : `<div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-6 text-center text-sm text-emerald-800 font-semibold">Tidak ada temuan NG pada tanggal ini.</div>`;
  document.getElementById("ngModal").classList.remove("hidden");
  document.getElementById("ngModalTitle").focus({ preventScroll: true });
}
function closeNgList() {
  document.getElementById("ngModal").classList.add("hidden");
}
document.getElementById("ngModal").addEventListener("click", e => {
  if (e.target.id === "ngModal") closeNgList();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !document.getElementById("uncheckedModal").classList.contains("hidden")) closeUncheckedList();
  if (e.key === "Escape" && !document.getElementById("ngModal").classList.contains("hidden")) closeNgList();
});

function renderRekap() {
  const { from, to } = rekapRange();
  const stats = rekapStats(from, to);
  const pct = pctOf(stats.done, stats.target);
  const remaining = Math.max(0, stats.target - stats.done);
  const periodLabel = rekapPeriodLabel(from, to);
  const timeLabel = fmtTime(new Date(), { hour: "2-digit", minute: "2-digit" });
  const hostLabel = (typeof location !== "undefined" && location.host) || "Cek Area Kerja";
  const toneText = { done: "text-emerald-700", partial: "text-amber-700", none: "text-rose-700", off: "text-slate-500" };
  const toneBar = { done: "bg-emerald-500", partial: "bg-amber-500", none: "bg-rose-400", off: "bg-slate-300" };
  const chipTone = {
    rose: "bg-rose-50 text-rose-800",
    emerald: "bg-emerald-50 text-emerald-800",
    slate: "bg-slate-50 text-slate-700",
  };
  const chip = (label, value, tone, onclick = "") => {
    const cls = `rekap-chip relative min-w-0 rounded-xl px-2.5 py-2 sm:px-4 sm:py-2.5 flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-1.5 text-left ${chipTone[tone]}`;
    const inner = `
      <span class="rekap-chip-label text-[11px] sm:text-sm font-bold leading-tight">${label}</span>
      <span class="rekap-chip-value text-xl sm:text-2xl font-extrabold leading-none tabular-nums">${value}</span>
      ${onclick ? `<svg data-report-hide viewBox="0 0 24 24" class="absolute right-2 top-2 w-3 h-3 opacity-50" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>` : ""}`;
    return onclick
      ? `<button type="button" onclick="${onclick}" aria-haspopup="dialog" class="${cls} hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">${inner}</button>`
      : `<div class="${cls}">${inner}</div>`;
  };
  const ngPill = (n, small = false) => n
    ? `<span class="rekap-ng-pill ${small ? "is-small" : ""} inline-flex items-center justify-center min-w-[30px] h-6 px-1.5 rounded-full bg-rose-100 text-rose-700 text-[12px] font-extrabold tabular-nums">${n}</span>`
    : `<span class="text-slate-300 text-xs" aria-hidden="true">&ndash;</span>`;
  const floorRow = f => {
    const tone = f.target ? progressTone(f.done, f.target) : "off";
    return `
      <tr class="rekap-floor-row align-middle">
        <td class="py-1 pr-2">
          <div class="rekap-floor-name pl-5 sm:pl-6 text-[13px] sm:text-sm font-semibold text-slate-600">Lantai ${f.floor}</div>
        </td>
        <td class="py-1 pl-2 text-right">
          <div class="rekap-floor-value text-[13px] sm:text-sm font-bold tabular-nums ${toneText[tone]}">${f.done}/${f.target || "-"}</div>
        </td>
        <td class="py-1 pl-2 text-center">${ngPill(f.ng, true)}</td>
      </tr>`;
  };
  const sectionRow = (s, first) => {
    const off = !s.target;
    const tone = off ? "off" : progressTone(s.done, s.target);
    const rowPct = pctOf(s.done, s.target);
    const floorBadge = s.floors.length === 1
      ? `<span class="rekap-section-floor font-semibold text-[12px] sm:text-sm text-slate-400 ml-1.5">Lantai ${s.floors[0].floor}</span>`
      : "";
    return `
      <tr class="rekap-section-row align-middle ${first ? "" : "border-t border-slate-200"}">
        <td class="py-2.5 pr-2">
          <div class="rekap-section-name text-[16px] sm:text-lg font-bold text-slate-900 leading-tight break-words">${esc(s.section)}${floorBadge}</div>
          <div class="rekap-section-bar h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden"><div class="h-full ${toneBar[tone]}" style="width:${rowPct}%"></div></div>
        </td>
        <td class="py-2.5 pl-2 text-right align-middle">
          <div class="rekap-section-value text-[18px] sm:text-xl font-extrabold tabular-nums leading-none ${toneText[tone]}">${s.done}/${s.target || "-"}</div>
          <div class="rekap-section-pct text-[10px] sm:text-[11px] font-semibold text-slate-400 mt-1">${off ? "libur" : `${rowPct}%`}</div>
        </td>
        <td class="py-2.5 pl-2 text-center align-middle">${ngPill(s.ng)}</td>
      </tr>${s.floors.length > 1 ? s.floors.map(floorRow).join("") : ""}`;
  };

  document.getElementById("rekapExportHead").innerHTML = `
    <div class="rekap-export-head" data-report-only>
      <div class="min-w-0">
        <div class="rekap-export-eyebrow">CEK AREA KERJA &middot; LAPORAN</div>
        <div class="rekap-export-title">Rekap Pengecekan</div>
        <div class="rekap-export-date">${esc(periodLabel)} &middot; ${esc(timeLabel)} WIB</div>
      </div>
      <img src="/assets/logo.png" alt="CRA" class="rekap-export-logo">
    </div>`;

  const followUp = stats.open
    ? `<button type="button" onclick="openNgList()" class="rekap-followup mt-2 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-amber-800 hover:underline">${stats.open} temuan belum diperbaiki</button>`
    : "";

  morph(document.getElementById("rekapSummary"), `
    <div class="rekap-hero-card bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
      <div data-report-hide class="text-[11px] uppercase tracking-widest font-bold text-slate-500">${esc(periodLabel)}</div>
      <div class="mt-1 flex items-end justify-between gap-4">
        <div class="min-w-0">
          <div class="rekap-hero-value font-extrabold tracking-tight leading-none text-slate-900">${stats.done}<span class="rekap-hero-total text-[20px] sm:text-2xl text-slate-400 font-bold">/${stats.target}</span></div>
          <div class="rekap-hero-label text-sm sm:text-base text-slate-600 font-medium mt-1.5">item sudah dicek</div>
        </div>
        <div class="text-right shrink-0">
          <div class="rekap-hero-pct text-[32px] sm:text-4xl font-extrabold leading-none ${pct === 100 ? "text-emerald-600" : pct === 0 ? "text-rose-600" : "text-amber-600"}">${pct}%</div>
          <div class="rekap-hero-sub text-[11px] sm:text-xs text-slate-500 font-semibold mt-1">selesai</div>
        </div>
      </div>
      <div class="rekap-hero-bar h-2 sm:h-3 bg-slate-100 rounded-full mt-3 overflow-hidden"><div class="h-full ${pct === 100 ? "bg-emerald-500" : pct === 0 ? "bg-rose-400" : "bg-amber-500"}" style="width:${pct}%"></div></div>
      <div class="rekap-chips grid grid-cols-3 gap-1.5 sm:gap-3 mt-3">
        ${chip("Belum dicek", remaining, remaining ? "rose" : "emerald", remaining ? "openUncheckedList()" : "")}
        ${chip("OK", stats.ok, "emerald")}
        ${chip("NG (temuan)", stats.ng, stats.ng ? "rose" : "slate", stats.ng ? "openNgList()" : "")}
      </div>
      ${followUp}
    </div>`);

  morph(document.getElementById("rekapTable"), stats.sections.length
    ? `<table class="w-full table-fixed border-collapse text-left">
        <colgroup><col><col style="width:27%"><col style="width:15%"></colgroup>
        <thead>
          <tr class="rekap-table-head text-[10px] sm:text-[11px] uppercase tracking-wide text-slate-400">
            <th scope="col" class="font-bold pb-2 pr-2 border-b border-slate-200">Bagian &amp; lantai</th>
            <th scope="col" class="font-bold pb-2 pl-2 text-right border-b border-slate-200">Selesai</th>
            <th scope="col" class="font-bold pb-2 pl-2 text-center border-b border-slate-200">NG</th>
          </tr>
        </thead>
        <tbody>
          ${stats.sections.map((s, i) => sectionRow(s, i === 0)).join("")}
        </tbody>
      </table>`
    : `<div class="text-sm text-slate-500 py-6 text-center">Belum ada checklist dikonfigurasi.</div>`);

  const sunday = document.getElementById("rekapSundayNote");
  sunday.textContent = stats.hasSunday ? SUNDAY_OFF_NOTE : "";
  sunday.classList.toggle("hidden", !stats.hasSunday);

  document.getElementById("rekapFooter").innerHTML = `
    <div class="rekap-export-foot" data-report-only>
      <span>Dibuat <b>${fmtShortDate(todayStr())} &middot; ${esc(timeLabel)} WIB</b></span>
      <span>${esc(hostLabel)}</span>
    </div>`;
}

const EXCELJS_URL = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
const XL = {
  ink: "FF1C1C1A", brand: "FFF52800", white: "FFFFFFFF", border: "FFD6D6D4", muted: "FF55554F",
  okFill: "FFDCFCE7", okText: "FF047857", ngFill: "FFFFE4E6", ngText: "FFBE123C",
  warnFill: "FFFEF3C7", warnText: "FF92400E", zebra: "FFF6F6F5",
};
const xlFill = argb => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const xlBorder = { top: { style: "thin", color: { argb: XL.border } }, left: { style: "thin", color: { argb: XL.border } }, bottom: { style: "thin", color: { argb: XL.border } }, right: { style: "thin", color: { argb: XL.border } } };
function xlTone(tone) {
  return {
    done: { fill: XL.okFill, text: XL.okText },
    partial: { fill: XL.warnFill, text: XL.warnText },
    none: { fill: XL.ngFill, text: XL.ngText },
  }[tone];
}
function xlTitle(sheet, title, subtitle, lastCol) {
  sheet.mergeCells(1, 1, 1, lastCol);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 15, color: { argb: XL.white } };
  titleCell.fill = xlFill(XL.ink);
  titleCell.alignment = { vertical: "middle", indent: 1 };
  sheet.getRow(1).height = 30;
  sheet.mergeCells(2, 1, 2, lastCol);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { color: { argb: XL.muted } };
  subCell.fill = xlFill(XL.zebra);
  subCell.border = { bottom: { style: "medium", color: { argb: XL.brand } } };
  subCell.alignment = { indent: 1 };
}
function xlHeader(row) {
  row.height = 22;
  row.eachCell(cell => {
    cell.font = { bold: true, color: { argb: XL.white } };
    cell.fill = xlFill(XL.ink);
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = xlBorder;
  });
}
function excelDate(iso) {
  const d = logDateStr(iso);
  if (!d) return null;
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}
function photoUrl(photo) {
  return photo ? (photo.view || photo.thumb || "") : "";
}
async function buildExcelWorkbook(ExcelJS, from, to) {
  const stats = rekapStats(from, to);
  const period = rekapPeriodLabel(from, to);
  const subtitle = `Tanggal ${period}  ·  Dibuat ${fmtDateTime(new Date())}`;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CRA Cek Area Kerja";
  workbook.created = new Date();

  const summary = workbook.addWorksheet("Ringkasan", { views: [{ showGridLines: false }] });
  summary.columns = [{ width: 26 }, { width: 10 }, { width: 12 }, { width: 10 }, { width: 13 }, { width: 8 }, { width: 8 }, { width: 12 }];
  xlTitle(summary, "Rekap Cek Area Kerja", subtitle, 8);
  const pct = stats.target ? Math.min(1, stats.done / stats.target) : 0;
  const kpis = [
    ["Item dicek", `${stats.done} / ${stats.target}`, progressTone(stats.done, stats.target)],
    ["Belum dicek", Math.max(0, stats.target - stats.done), stats.target > stats.done ? "none" : "done"],
    ["Progres", pct, progressTone(stats.done, stats.target)],
    ["OK", stats.ok, "done"],
    ["NG (temuan)", stats.ng, stats.ng ? "none" : "done"],
    ["NG belum diperbaiki", stats.open, stats.open ? "partial" : "done"],
  ];
  kpis.forEach(([label, value, tone], i) => {
    const row = summary.getRow(4 + i);
    row.getCell(1).value = label;
    row.getCell(1).font = { bold: true };
    row.getCell(1).fill = xlFill(XL.zebra);
    row.getCell(1).border = xlBorder;
    const cell = row.getCell(2);
    cell.value = value;
    if (label === "Progres") cell.numFmt = "0%";
    const colors = xlTone(tone);
    cell.font = { bold: true, size: 12, color: { argb: colors.text } };
    cell.fill = xlFill(colors.fill);
    cell.alignment = { horizontal: "center" };
    cell.border = xlBorder;
  });

  const tableTop = 4 + kpis.length + 1;
  const note = summary.getCell(tableTop, 1);
  note.value = "Target = jumlah item yang wajib dicek";
  note.font = { italic: true, color: { argb: XL.muted } };
  const head = summary.getRow(tableTop + 1);
  head.values = ["Bagian", "Lantai", "Dicek", "Target", "Belum dicek", "OK", "NG", "Progres"];
  xlHeader(head);
  let r = tableTop + 2;
  stats.sections.forEach(s => s.floors.forEach(f => {
    const row = summary.getRow(r++);
    const left = Math.max(0, f.target - f.done);
    row.values = [s.section, f.floor, f.done, f.target, left, f.ok, f.ng, f.target ? Math.min(1, f.done / f.target) : 0];
    row.eachCell({ includeEmpty: true }, cell => { cell.border = xlBorder; });
    row.getCell(2).alignment = { horizontal: "center" };
    if (left) row.getCell(5).font = { bold: true, color: { argb: XL.ngText } };
    const colors = xlTone(progressTone(f.done, f.target));
    const progress = row.getCell(8);
    progress.numFmt = "0%";
    progress.font = { bold: true, color: { argb: colors.text } };
    progress.fill = xlFill(colors.fill);
    progress.alignment = { horizontal: "center" };
    if (f.ng) row.getCell(7).font = { bold: true, color: { argb: XL.ngText } };
  }));
  const unchecked = summary.getCell(r + 1, 1);
  unchecked.value = "Area yang tidak dicek: " + uncheckedAreasText() + (stats.hasSunday ? ". " + SUNDAY_OFF_NOTE : "");
  unchecked.font = { italic: true, color: { argb: XL.muted } };

  const header = ["No", "Tanggal", "Jam", "Bagian", "Lantai", "Petugas", "Item", "Hasil", "Catatan Temuan",
    "Status Perbaikan", "Diperbaiki Oleh", "Waktu Perbaikan", "Catatan Perbaikan", "Foto Temuan", "Foto Perbaikan"];
  const widths = [5, 12, 7, 20, 7, 16, 44, 8, 32, 18, 16, 18, 32, 13, 14];
  const entries = [];
  stats.logs.forEach(l => logItems(l).forEach(it => {
    if (!it.val) return;
    const time = it.time || l.time;
    const isNg = it.val === "NG";
    const repairs = Array.isArray(it.repairs) ? it.repairs : [];
    const repair = repairs[repairs.length - 1] || null;
    entries.push({
      isNg,
      repaired: it.repairStatus === "SELESAI",
      photo: photoUrl(it.photo),
      repairPhoto: repair ? photoUrl(repair.photo) : "",
      values: [
        excelDate(time), fmtTime(time, { hour: "2-digit", minute: "2-digit" }),
        l.section, Number(l.floor), it.officer || l.officer || "", it.label || it.id || "", isNg ? "NG" : "OK",
        isNg ? (it.note || l.note || "") : "",
        isNg ? (it.repairStatus === "SELESAI" ? "Sudah diperbaiki" : "Belum diperbaiki") : "",
        repair ? repair.officer || "" : "", repair ? fmtDateTime(repair.time) : "", repair ? repair.note || "" : "",
      ],
    });
  }));
  const addDetailSheet = (name, title, list) => {
    const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 3, showGridLines: false }] });
    sheet.columns = widths.map(width => ({ width }));
    xlTitle(sheet, title, subtitle, header.length);
    const headRow = sheet.getRow(3);
    headRow.values = header;
    xlHeader(headRow);
    list.forEach((e, i) => {
      const row = sheet.getRow(4 + i);
      row.values = [i + 1, ...e.values, e.photo ? { text: "Lihat foto", hyperlink: e.photo } : "", e.repairPhoto ? { text: "Lihat foto", hyperlink: e.repairPhoto } : ""];
      row.alignment = { vertical: "top", wrapText: true };
      row.eachCell({ includeEmpty: true }, cell => {
        cell.border = xlBorder;
        if (i % 2) cell.fill = xlFill(XL.zebra);
      });
      row.getCell(2).numFmt = "dd/mm/yyyy";
      [1, 2, 3, 5, 8].forEach(c => { row.getCell(c).alignment = { vertical: "top", horizontal: "center" }; });
      const result = row.getCell(8);
      result.font = { bold: true, color: { argb: e.isNg ? XL.ngText : XL.okText } };
      result.fill = xlFill(e.isNg ? XL.ngFill : XL.okFill);
      if (e.isNg) {
        const status = row.getCell(10);
        status.font = { bold: true, color: { argb: e.repaired ? XL.okText : XL.warnText } };
        status.fill = xlFill(e.repaired ? XL.okFill : XL.warnFill);
      }
      [14, 15].forEach(c => {
        if (row.getCell(c).value) row.getCell(c).font = { color: { argb: "FF1D4ED8" }, underline: true };
      });
    });
    sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + Math.max(list.length, 1), column: header.length } };
  };
  addDetailSheet("Detail Pengecekan", "Detail Pengecekan per Item", entries);
  addDetailSheet("Temuan NG", "Daftar Temuan NG", entries.filter(e => e.isNg));
  return workbook;
}
async function exportExcel() {
  const { from, to } = rekapRange();
  const btn = document.getElementById("btnExport");
  btn.disabled = true;
  btn.classList.add("opacity-60");
  try {
    const ExcelJS = await loadLibrary(EXCELJS_URL, "ExcelJS");
    const workbook = await buildExcelWorkbook(ExcelJS, from, to);
    const buffer = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-cek-area_${from}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast("File Excel diunduh.", "emerald");
  } catch (err) {
    toast("Gagal membuat Excel: " + (err.message || "unknown error"), "rose");
  } finally {
    btn.disabled = false;
    btn.classList.remove("opacity-60");
  }
}

