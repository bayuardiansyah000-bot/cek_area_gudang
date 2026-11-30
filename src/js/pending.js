/* ============ PENDING ============ */
function getAllCombos() {
  const out = [];
  sections().forEach(sec => {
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
function getDoneToday() {
  const set = new Set();
  getAllCombos().forEach(c => {
    const items = floorItems(c.section, c.floor);
    if (!items.length) return;
    const filled = todayFilledIds(c.section, c.floor);
    if (items.every(it => filled.has(String(it.id)))) set.add(dk(c.section, c.floor));
  });
  return set;
}
function getPendingToday() {
  const done = getDoneToday();
  return getAllCombos().filter(c => !done.has(dk(c.section, c.floor)));
}
let lastPendingCount = null;
function renderPending() {
  const pending = getPendingToday();
  const total = getAllCombos().length;
  const badge = document.getElementById("navBadge");
  if (pending.length > 0) { badge.textContent = pending.length; badge.classList.remove("hidden"); }
  else badge.classList.add("hidden");

  const banner = document.getElementById("pendingBanner");
  const justFinished = lastPendingCount > 0 && pending.length === 0 && total > 0;
  lastPendingCount = pending.length;
  if (pending.length === 0) {
    if (!total) { banner.classList.add("hidden"); banner.innerHTML = ""; return; }
    const itemTotal = getAllCombos().reduce((n, c) => n + floorItems(c.section, c.floor).length, 0);
    banner.classList.remove("hidden");
    banner.className = "slide-down rounded-xl bg-emerald-50 border border-emerald-300 p-3";
    banner.setAttribute("role", "status");
    banner.innerHTML = `
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-full bg-emerald-600 text-white grid place-items-center shrink-0">
          <svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-bold text-sm text-emerald-900">Semua checklist hari ini sudah selesai</div>
          <div class="text-xs text-emerald-800 mt-0.5">${total} dari ${total} lantai · ${itemTotal} item sudah dicek · ${fmtDateLabel(todayStr())}</div>
        </div>
      </div>`;
    if (justFinished) toast("Semua checklist hari ini sudah selesai!", "emerald");
    return;
  }
  banner.removeAttribute("role");
  banner.classList.remove("hidden");
  banner.className = "slide-down rounded-xl bg-amber-50 border border-amber-300 p-3";
  banner.innerHTML = `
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
    </div>`;
}

/* ============ SIDEBAR KANAN ============ */
function renderSide() {
  const activity = document.getElementById("sideActivity");
  if (activity) {
    const today = todayStr();
    const recent = [...data.logs]
      .filter(l => l && l.time && logDateStr(l.time) === today)
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, 5);
    const findingsHtml = l => {
      const ngItems = Array.isArray(l.items) && l.items.length
        ? l.items.filter(it => it && it.val === "NG")
        : (l.ngItems || []).map(label => ({ label, note: l.note }));
      if (!ngItems.length) return "";
      return `
        <div class="mt-1.5 ml-3.5 space-y-1.5">
          ${ngItems.map(it => {
            const repaired = it.repairStatus === "SELESAI";
            return `
              <div class="flex gap-2 rounded-lg bg-rose-50 border border-rose-200 p-2">
                ${it.photo && it.photo.thumb ? `<img src="${esc(it.photo.thumb)}" data-url="${esc(it.photo.view || it.photo.thumb)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.style.display='none'" alt="Foto temuan" class="w-10 h-10 rounded object-cover border border-rose-300 cursor-pointer shrink-0">` : ""}
                <div class="min-w-0 flex-1">
                  <div class="font-semibold text-rose-800 leading-snug">${esc(it.label || "-")}</div>
                  ${it.note ? `<div class="italic text-rose-700 leading-snug mt-0.5">"${esc(it.note)}"</div>` : ""}
                  <span class="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${repaired ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}">${repaired ? "Sudah diperbaiki" : "Belum diperbaiki"}</span>
                </div>
              </div>`;
          }).join("")}
        </div>`;
    };
    activity.innerHTML = `
      <div class="text-[11px] uppercase tracking-widest text-slate-500 font-bold">Aktivitas</div>
      <div class="mt-2 space-y-2.5 text-xs">
        ${recent.length
          ? recent.map(l => `
              <div>
                <button data-id="${esc(l.id)}" onclick="viewLogById(this.dataset.id)" class="w-full flex gap-2 text-left hover:underline">
                  <span class="inline-block w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${l.hasIssue ? "bg-rose-500" : "bg-emerald-500"}"></span>
                  <span>${esc(l.officer || "-")} · ${esc(l.section || "-")} L${Number(l.floor) || "-"} · ${fmtTime(l.time, { hour: "2-digit", minute: "2-digit" })}${l.hasIssue ? ` · <b class="text-rose-700">${Number(l.ngCount) || 0} NG</b>` : ""}</span>
                </button>
                ${findingsHtml(l)}
              </div>`).join("")
          : `<div class="text-slate-500">Belum ada aktivitas hari ini.</div>`}
      </div>`;
  }
}

