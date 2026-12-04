/* ============ TEMUAN NG ============ */
let ngStatusFilter = "open"; // "all" | "open" | "done"
let ngDatePreset = "all"; // "all" | "today" | "7" | "30" | "month" | "custom"
let ngFrom = "";
let ngTo = "";
let ngSectionFilter = "";
let ngFloorFilter = 0;
let ngQuery = "";

function ngDayOffset(days) {
  return todayStr(new Date(Date.now() - days * 86400000));
}
function ngWhen(iso) {
  const day = logDateStr(iso);
  if (!day) return "-";
  return `${fmtDateLabel(day)} · ${fmtTime(iso, { hour: "2-digit", minute: "2-digit" })}`;
}
function ngAgeLabel(days) {
  return days <= 0 ? "Hari ini" : `${days} hari`;
}
function ngFindings() {
  const out = [];
  const today = todayStr();
  const todayMs = Date.parse(today + "T00:00:00Z");
  data.logs.forEach(log => {
    if (!log) return;
    logItems(log).forEach(it => {
      if (!it || it.val !== "NG") return;
      const time = it.time || log.time || "";
      const day = logDateStr(time);
      if (!day) return;
      const repairs = Array.isArray(it.repairs) ? it.repairs.filter(Boolean) : [];
      const lastRepair = repairs[repairs.length - 1] || null;
      out.push({
        log,
        item: it,
        logId: log.id,
        itemId: it.id || "",
        section: log.section || "",
        floor: Number(log.floor) || 0,
        label: it.label || it.id || "-",
        area: it.area || log.area || "",
        officer: it.officer || log.officer || "",
        time,
        day,
        note: it.note !== undefined && it.note !== null ? String(it.note) : "",
        photo: it.photo || null,
        repairs,
        lastRepair,
        repaired: it.repairStatus === "SELESAI",
        age: Math.max(0, Math.round((todayMs - Date.parse(day + "T00:00:00Z")) / 86400000)),
      });
    });
  });
  return out;
}
function ngDateRange() {
  const today = todayStr();
  if (ngDatePreset === "today") return { from: today, to: today };
  if (ngDatePreset === "7") return { from: ngDayOffset(6), to: today };
  if (ngDatePreset === "30") return { from: ngDayOffset(29), to: today };
  if (ngDatePreset === "month") return { from: today.slice(0, 7) + "-01", to: today };
  if (ngDatePreset === "custom") {
    const fi = document.getElementById("ngFrom");
    const ti = document.getElementById("ngTo");
    let from = (fi && fi.value) || ngFrom;
    let to = (ti && ti.value) || ngTo;
    if (from && to && from > to) {
      const tmp = from;
      from = to;
      to = tmp;
      if (fi) fi.value = from;
      if (ti) ti.value = to;
    }
    ngFrom = from;
    ngTo = to;
    return { from, to };
  }
  return { from: "", to: "" };
}
function ngMatches(f, range) {
  if (ngSectionFilter && f.section !== ngSectionFilter) return false;
  if (ngFloorFilter && f.floor !== ngFloorFilter) return false;
  const q = ngQuery.trim().toLowerCase();
  if (q) {
    const hay = [
      f.label, f.area, f.section, f.officer, f.note,
      ...f.repairs.map(r => `${r.officer || ""} ${r.note || ""}`),
    ].join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (range && range.from && f.day < range.from) return false;
  if (range && range.to && f.day > range.to) return false;
  return true;
}
function pickNgStatus(value) {
  ngStatusFilter = value;
  renderNg();
}
function pickNgPreset(preset) {
  ngDatePreset = preset;
  if (preset === "custom") {
    if (!ngFrom) ngFrom = ngDayOffset(29);
    if (!ngTo) ngTo = todayStr();
    const fi = document.getElementById("ngFrom");
    const ti = document.getElementById("ngTo");
    if (fi) fi.value = ngFrom;
    if (ti) ti.value = ngTo;
  }
  renderNg();
}
function ngStatTile(label, value, tone) {
  return `
    <div class="rounded-xl px-3 py-2.5 ${tone}">
      <div class="text-[10px] font-semibold opacity-80 leading-tight">${label}</div>
      <div class="text-2xl font-bold leading-tight tabular-nums">${value}</div>
    </div>`;
}
function ngStatusButton(value, label, count) {
  const active = ngStatusFilter === value;
  return `
    <button type="button" onclick="pickNgStatus('${value}')" aria-pressed="${active}"
      class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-semibold ${active ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"}">
      ${label}
      <span class="text-[10px] tabular-nums px-1.5 py-0.5 rounded-full ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}">${count}</span>
    </button>`;
}
function ngPresetButton(value, label) {
  const active = ngDatePreset === value;
  return `
    <button type="button" onclick="pickNgPreset('${value}')" aria-pressed="${active}"
      class="h-8 px-2.5 rounded-lg border text-xs font-semibold ${active ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"}">${label}</button>`;
}
function ngCard(f) {
  const isOpen = !f.repaired;
  const repair = f.lastRepair;
  const repairPhoto = repair && repair.photo && repair.photo.thumb
    ? `<img src="${esc(repair.photo.thumb)}" data-url="${esc(repair.photo.view || repair.photo.thumb)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.remove()" alt="Foto perbaikan" class="w-12 h-12 rounded-lg object-cover border border-emerald-300 cursor-pointer shrink-0">`
    : "";
  const repairBox = f.repaired && repair ? `
    <div class="mt-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-2">
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <div class="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Perbaikan terakhir</div>
          <div class="text-[11px] font-semibold text-emerald-900 leading-snug">${esc(repair.officer || "-")} · ${esc(ngWhen(repair.time))}</div>
          ${repair.note ? `<div class="text-[11px] text-emerald-900 mt-0.5 leading-snug">"${esc(repair.note)}"</div>` : ""}
          ${f.repairs.length > 1 ? `<div class="text-[10px] text-emerald-700 mt-0.5">${f.repairs.length} catatan perbaikan</div>` : ""}
        </div>
        ${repairPhoto}
      </div>
    </div>` : "";
  const photo = f.photo && f.photo.thumb
    ? `<div class="pt-0.5"><img src="${esc(f.photo.thumb)}" data-url="${esc(f.photo.view || f.photo.thumb)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.remove()" alt="Foto temuan" class="w-16 h-16 rounded-lg object-cover border border-rose-300 cursor-pointer"></div>`
    : "";
  const repairButton = isOpen && f.itemId
    ? `<button type="button" data-log="${esc(f.logId)}" data-item="${esc(f.itemId)}" onclick="openRepairForm(this.dataset.log, this.dataset.item)" class="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-sm">
        <svg viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
        Catat Perbaikan
      </button>`
    : "";
  const recheckButton = f.repaired && repair && repair.logOkId
    ? `<button type="button" data-log="${esc(repair.logOkId)}" onclick="viewLogById(this.dataset.log)" class="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm">
        <svg viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
        Lihat cek ulang
      </button>`
    : "";
  return `
    <article class="bg-white rounded-xl border ${isOpen ? "border-rose-200" : "border-slate-200"} overflow-hidden">
      <div class="p-3 space-y-1.5">
        <div class="flex items-center gap-1.5 flex-wrap">
          ${isOpen
            ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">BELUM DIPERBAIKI</span>
               <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 tabular-nums">${ngAgeLabel(f.age)}</span>`
            : `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">SUDAH DIPERBAIKI</span>`}
        </div>
        <div class="font-semibold text-sm text-slate-900 leading-snug">${esc(f.label)}</div>
        <div class="text-[11px] text-slate-500">${esc(f.section)} · Lantai ${f.floor}${f.area ? ` · ${esc(f.area)}` : ""}</div>
        <div class="text-[11px] text-slate-500">Ditemukan ${esc(fmtDateLabel(f.day))} · ${esc(fmtTime(f.time, { hour: "2-digit", minute: "2-digit" }))} · oleh <b class="text-slate-700">${esc(f.officer || "-")}</b></div>
        ${f.note ? `<div class="text-[11px] italic text-slate-600 leading-snug">"${esc(f.note)}"</div>` : ""}
        ${photo}
        ${repairBox}
        <div class="flex flex-wrap gap-1.5 pt-1">
          ${repairButton}
          ${recheckButton}
          <button type="button" data-log="${esc(f.logId)}" onclick="viewLogById(this.dataset.log)" class="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold">
            <svg viewBox="0 0 24 24" class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>
            Lihat cek asal
          </button>
        </div>
      </div>
    </article>`;
}
function renderNg() {
  const statsEl = document.getElementById("ngStats");
  if (!statsEl) return;

  const range = ngDateRange();
  if (ngDatePreset === "custom") {
    const fi = document.getElementById("ngFrom");
    const ti = document.getElementById("ngTo");
    if (fi && fi.value !== ngFrom) fi.value = ngFrom;
    if (ti && ti.value !== ngTo) ti.value = ngTo;
    syncKalender("ngFrom");
    syncKalender("ngTo");
  }
  const rangeEl = document.getElementById("ngCustomRange");
  if (rangeEl) {
    rangeEl.classList.toggle("hidden", ngDatePreset !== "custom");
    rangeEl.classList.toggle("flex", ngDatePreset === "custom");
  }

  const all = ngFindings();
  const base = all.filter(f => ngMatches(f, range));
  const outside = (range.from || range.to) ? all.filter(f => ngMatches(f, {})).length - base.length : 0;
  const open = base.filter(f => !f.repaired);
  const done = base.filter(f => f.repaired);

  morph(statsEl, [
    ngStatTile("Belum diperbaiki", open.length, open.length ? "bg-rose-50 text-rose-800" : "bg-slate-50 text-slate-900"),
    ngStatTile("Sudah diperbaiki", done.length, "bg-emerald-50 text-emerald-800"),
    ngStatTile("Total temuan", base.length, "bg-slate-50 text-slate-900"),
  ].join(""));

  morph(document.getElementById("ngStatus"), `
    <span class="w-full sm:w-auto text-[10px] font-bold uppercase tracking-widest text-slate-400 self-center mr-0.5">Status</span>
    ${ngStatusButton("open", "Belum diperbaiki", open.length)}
    ${ngStatusButton("done", "Sudah diperbaiki", done.length)}
    ${ngStatusButton("all", "Semua", base.length)}`);

  morph(document.getElementById("ngDatePresets"), `
    <span class="w-full sm:w-auto text-[10px] font-bold uppercase tracking-widest text-slate-400 self-center mr-0.5">Tanggal temuan</span>
    ${ngPresetButton("all", "Semua waktu")}
    ${ngPresetButton("today", "Hari ini")}
    ${ngPresetButton("7", "7 hari")}
    ${ngPresetButton("30", "30 hari")}
    ${ngPresetButton("month", "Bulan ini")}
    ${ngPresetButton("custom", "Pilih sendiri")}`);

  const secSel = document.getElementById("ngSection");
  if (secSel) {
    const names = sections();
    const sig = names.join("|");
    if (secSel.dataset.sig !== sig) {
      secSel.innerHTML = `<option value="">Semua bagian</option>` + names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
      secSel.dataset.sig = sig;
    }
    if (secSel.value !== ngSectionFilter) secSel.value = ngSectionFilter;
  }
  const floorSel = document.getElementById("ngFloor");
  if (floorSel && floorSel.value !== String(ngFloorFilter)) floorSel.value = String(ngFloorFilter);

  const note = document.getElementById("ngRangeNote");
  if (note) {
    note.textContent = outside > 0 ? `${outside} temuan lain di luar rentang tanggal.` : "";
    note.classList.toggle("hidden", outside <= 0);
  }

  const openSorted = open.slice().sort((a, b) => a.day.localeCompare(b.day) || String(a.time).localeCompare(String(b.time)));
  const doneSorted = done.slice().sort((a, b) => {
    const at = a.lastRepair ? new Date(a.lastRepair.time).getTime() : 0;
    const bt = b.lastRepair ? new Date(b.lastRepair.time).getTime() : 0;
    return bt - at || String(b.time).localeCompare(String(a.time));
  });
  const list = ngStatusFilter === "open" ? openSorted : ngStatusFilter === "done" ? doneSorted : [...openSorted, ...doneSorted];

  const listEl = document.getElementById("ngList");
  if (!list.length) {
    const hasDate = !!(range.from || range.to);
    let msg;
    if (!all.length) msg = "Belum ada temuan NG.";
    else if (ngStatusFilter === "open") msg = `Tidak ada temuan NG yang belum diperbaiki${hasDate ? " di rentang ini" : ""}.`;
    else if (ngStatusFilter === "done") msg = `Belum ada temuan NG yang sudah diperbaiki${hasDate ? " di rentang ini" : ""}.`;
    else msg = `Tidak ada temuan NG${hasDate ? " di rentang ini" : ""}.`;
    morph(listEl, `<div class="bg-white rounded-xl border border-dashed border-slate-300 px-3 py-8 text-center text-xs text-slate-500">${esc(msg)}</div>`);
    return;
  }
  morph(listEl, list.map(ngCard).join(""));
}
