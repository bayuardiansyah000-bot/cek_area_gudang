/* ============ PENDING ============ */
const SUNDAY_OFF_SECTIONS = ["B2B", "Inbound"];
function isSectionOff(section, day) {
  return SUNDAY_OFF_SECTIONS.includes(section) && new Date(day + "T00:00:00Z").getUTCDay() === 0;
}
function getAllCombos(day) {
  const out = [];
  sections().forEach(sec => {
    if (day && isSectionOff(sec, day)) return;
    floorsForSection(sec).forEach(fl => {
      if (floorItems(sec, fl).length > 0) out.push({ section: sec, floor: fl });
    });
  });
  return out;
}
function todayLogsFor(sec, fl) {
  const today = todayStr();
  return data.logs.filter(l => l && l.section === sec && Number(l.floor) === Number(fl) && logDateStr(l.time) === today);
}
function todayFilledIds(sec, fl) {
  const ids = new Set();
  todayLogsFor(sec, fl).forEach(l => {
    if (Array.isArray(l.items)) {
      l.items.forEach(it => { if (it && it.val && it.id) ids.add(String(it.id)); });
    } else if (l.values && typeof l.values === "object") {
      Object.keys(l.values).forEach(k => { if (l.values[k]) ids.add(String(k)); });
    }
  });
  return ids;
}
function fmtDayMonth(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}
function openNgFindingsFor(section, floor, itemId) {
  const today = todayStr();
  const out = [];
  data.logs.forEach(log => {
    if (!log || log.section !== section || Number(log.floor) !== Number(floor)) return;
    (log.items || []).forEach(it => {
      if (!it || String(it.id) !== String(itemId)) return;
      if (it.val !== "NG" || it.repairStatus === "SELESAI") return;
      if (Array.isArray(it.repairs) && it.repairs.some(Boolean)) return;
      const day = logDateStr(it.time || log.time);
      if (!day || day === today) return;
      out.push({ log, item: it, day });
    });
  });
  out.sort((a, b) => String(a.item.time || a.log.time).localeCompare(String(b.item.time || b.log.time)));
  return out;
}
function getDoneToday() {
  const set = new Set();
  getAllCombos(todayStr()).forEach(c => {
    const items = floorItems(c.section, c.floor);
    if (!items.length) return;
    const filled = todayFilledIds(c.section, c.floor);
    if (items.every(it => filled.has(String(it.id)))) set.add(dk(c.section, c.floor));
  });
  return set;
}
function getPendingToday() {
  const done = getDoneToday();
  return getAllCombos(todayStr()).filter(c => !done.has(dk(c.section, c.floor)));
}
let lastPendingCount = null;
function renderPending() {
  const pending = getPendingToday();
  const total = getAllCombos(todayStr()).length;
  const badge = document.getElementById("navBadge");
  if (pending.length > 0) { badge.textContent = pending.length; badge.classList.remove("hidden"); }
  else badge.classList.add("hidden");

  const banner = document.getElementById("pendingBanner");
  const justFinished = lastPendingCount > 0 && pending.length === 0 && total > 0;
  lastPendingCount = pending.length;
  if (pending.length === 0) {
    if (!total) { banner.classList.add("hidden"); banner.innerHTML = ""; return; }
    const itemTotal = getAllCombos(todayStr()).reduce((n, c) => n + floorItems(c.section, c.floor).length, 0);
    banner.classList.remove("hidden");
    banner.className = "slide-down rounded-xl bg-emerald-50 border border-emerald-300 p-3";
    banner.setAttribute("role", "status");
    morph(banner, `
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-full bg-emerald-600 text-white grid place-items-center shrink-0">
          <svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-bold text-sm text-emerald-900">Semua checklist hari ini sudah selesai</div>
          <div class="text-xs text-emerald-800 mt-0.5">${total} dari ${total} lantai · ${itemTotal} item sudah dicek · ${fmtDateLabel(todayStr())}</div>
        </div>
      </div>`);
    if (justFinished) toast("Semua checklist hari ini sudah selesai!", "emerald");
    return;
  }
  banner.removeAttribute("role");
  banner.classList.remove("hidden");
  banner.className = "slide-down rounded-xl bg-amber-50 border border-amber-300 p-3";
  morph(banner, `
    <div class="flex items-start gap-2.5">
      <div class="hidden sm:grid w-8 h-8 rounded-full bg-amber-200 place-items-center text-lg shrink-0">!</div>
      <div class="flex-1 min-w-0">
        <div class="font-bold text-sm text-amber-900">${pending.length} dari ${total} cek belum selesai hari ini</div>
        <div class="flex sm:flex-wrap gap-1.5 mt-2 overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0">
          ${pending.map(p => `
            <button data-sec="${esc(p.section)}" data-fl="${p.floor}" onclick="jumpTo(this.dataset.sec, Number(this.dataset.fl))" class="shrink-0 whitespace-nowrap text-xs bg-white border border-amber-400 text-amber-900 font-semibold px-3 h-9 rounded-lg hover:bg-amber-100">
              ${esc(p.section)} · L${p.floor} →
            </button>`).join("")}
        </div>
      </div>
    </div>`);
}

/* ============ SIDEBAR KANAN ============ */
function renderSideNg() {
  const box = document.getElementById("sideNg");
  if (!box) return;
  const open = [];
  data.logs.forEach(l => {
    if (!l || !Array.isArray(l.items)) return;
    l.items.forEach(it => {
      if (it && it.val === "NG" && it.repairStatus !== "SELESAI") open.push({ log: l, item: it });
    });
  });
  open.sort((a, b) => String(a.log.time).localeCompare(String(b.log.time)));
  const today = todayStr();
  box.hidden = !open.length;
  morph(box, open.length ? `
    <div class="bg-white rounded-2xl border border-rose-200 shadow-sm p-3">
      <div class="flex items-center justify-between gap-2">
        <div class="text-[10px] font-bold uppercase tracking-widest text-rose-700">NG belum diperbaiki</div>
        <span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-rose-600 text-white tabular-nums">${open.length}</span>
      </div>
      <div class="mt-2 space-y-1.5">
        ${open.map(({ log, item }) => {
          const day = logDateStr(log.time);
          const age = Math.round((new Date(today) - new Date(day)) / 86400000);
          return `
            <button data-log="${esc(log.id)}" data-item="${esc(item.id)}" onclick="openRepairForm(this.dataset.log, this.dataset.item)" class="w-full text-left rounded-lg bg-rose-50 border border-rose-200 p-2 hover:bg-rose-100">
              <span class="block text-xs font-semibold text-rose-900 leading-snug">${esc(item.label || item.id)}</span>
              <span class="block text-[11px] text-slate-600 mt-0.5">${esc(log.section || "-")} · L${Number(log.floor) || "-"} · ${esc(fmtShortDate(day))}${age > 0 ? ` <b class="text-rose-700">(${age} hari)</b>` : ""}</span>
              ${item.note ? `<span class="block text-[11px] italic text-rose-700 mt-0.5">"${esc(item.note)}"</span>` : ""}
              <span class="block text-[11px] font-semibold text-rose-700 mt-1">Catat perbaikan</span>
            </button>`;
        }).join("")}
      </div>
      <button onclick="switchView('ng')" class="mt-2 w-full text-[11px] font-bold text-rose-700 hover:text-rose-800 underline decoration-dotted underline-offset-2">Lihat semua temuan</button>
    </div>` : "");
}
function renderSide() {
  renderSideNg();
  const activity = document.getElementById("sideActivity");
  if (activity) {
    const inRiwayat = !document.getElementById("view-riwayat").classList.contains("hidden");
    const today = (inRiwayat && document.getElementById("filterDate").value) || todayStr();
    const dayTitle = today === todayStr() ? "hari ini" : fmtDateLabel(today);
    const byOfficer = new Map();
    data.logs.filter(l => l && l.time && logDateStr(l.time) === today).forEach(l => {
      logItems(l).forEach(it => {
        const name = String(it.officer || l.officer || "-").trim() || "-";
        const key = name.toLowerCase();
        if (!byOfficer.has(key)) byOfficer.set(key, { name, total: 0, places: new Set(), time: 0, logId: l.id, ngItems: [] });
        const officer = byOfficer.get(key);
        const time = new Date(it.time || l.time).getTime();
        officer.total++;
        officer.places.add(`${l.section || "-"} L${Number(l.floor) || "-"}`);
        if (it.val === "NG") officer.ngItems.push(it);
        if (time > officer.time) { officer.time = time; officer.logId = l.id; }
      });
    });
    const officers = [...byOfficer.values()].sort((a, b) => b.time - a.time);
    const findingsHtml = ngItems => {
      if (!ngItems.length) return "";
      return `
        <div class="mt-1.5 ml-3.5 space-y-1.5">
          ${ngItems.map(it => {
            const repaired = it.repairStatus === "SELESAI";
            return `
              <div class="flex gap-2 rounded-lg bg-rose-50 border border-rose-200 p-2">
                ${it.photo && it.photo.thumb ? `<img src="${esc(it.photo.thumb)}" data-url="${esc(it.photo.view || it.photo.thumb)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.remove()" alt="Foto temuan" class="w-10 h-10 rounded object-cover border border-rose-300 cursor-pointer shrink-0">` : ""}
                <div class="min-w-0 flex-1">
                  <div class="font-semibold text-rose-800 leading-snug">${esc(it.label || "-")}</div>
                  ${it.note ? `<div class="italic text-rose-700 leading-snug mt-0.5">"${esc(it.note)}"</div>` : ""}
                  <span class="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${repaired ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}">${repaired ? "Sudah diperbaiki" : "Belum diperbaiki"}</span>
                </div>
              </div>`;
          }).join("")}
        </div>`;
    };
    morph(activity, `
      <div class="flex items-center justify-between gap-2">
        <div class="text-[11px] uppercase tracking-widest text-slate-500 font-bold">Aktivitas ${esc(dayTitle)}</div>
        ${officers.length ? `<span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">${officers.length} petugas</span>` : ""}
      </div>
      <div class="mt-2 space-y-2.5 text-xs">
        ${officers.length
          ? officers.map(o => `
              <div>
                <button data-id="${esc(o.logId)}" onclick="viewLogById(this.dataset.id)" class="w-full flex gap-2 text-left hover:underline">
                  <span class="inline-block w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${o.ngItems.length ? "bg-rose-500" : "bg-emerald-500"}"></span>
                  <span class="min-w-0">
                    <b class="text-slate-900">${esc(o.name)}</b> · ${o.total} item${o.ngItems.length ? ` · <b class="text-rose-700">${o.ngItems.length} NG</b>` : ""}
                    <span class="block text-slate-500">${esc([...o.places].join(", "))} · terakhir ${fmtTime(new Date(o.time), { hour: "2-digit", minute: "2-digit" })}</span>
                  </span>
                </button>
                ${findingsHtml(o.ngItems)}
              </div>`).join("")
          : `<div class="text-slate-500">Belum ada aktivitas ${esc(dayTitle)}.</div>`}
      </div>`);
  }
}

