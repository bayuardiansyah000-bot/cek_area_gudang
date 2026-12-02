/* ============ RIWAYAT ============ */
function renderRiwayat() {
  const filterDate = document.getElementById("filterDate").value;
  syncKalender("filterDate");
  renderSide();
  let logs = [...data.logs].sort((a, b) => new Date(b.time) - new Date(a.time));
  const counts = {};
  logs.forEach(l => { const d = logDateStr(l.time); if (d) counts[d] = (counts[d] || 0) + 1; });
  const today = todayStr();
  const yesterday = todayStr(new Date(Date.now() - 86400000));
  const dates = [...new Set([today, yesterday, ...Object.keys(counts)])].sort().reverse().slice(0, 14);
  const dayName = d => d === today ? "Hari ini" : d === yesterday ? "Kemarin" : new Date(d + "T12:00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
  morph(document.getElementById("riwayatDates"), dates.map(d => `
    <button data-date="${d}" onclick="pickRiwayatDate(this.dataset.date)" aria-pressed="${d === filterDate}" class="shrink-0 text-left px-3 py-1.5 rounded-lg border text-xs ${d === filterDate ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"}">
      <span class="block font-semibold whitespace-nowrap">${dayName(d)}</span>
      <span class="block text-[10px] ${d === filterDate ? "text-slate-300" : "text-slate-500"}">${counts[d] ? counts[d] + " cek" : "kosong"}</span>
    </button>`).join(""));
  if (filterDate) logs = logs.filter(l => logDateStr(l.time) === filterDate);

  const el = document.getElementById("riwayatList");
  if (logs.length === 0) {
    morph(el, `<div class="text-xs text-slate-500 text-center py-8 bg-white rounded-xl border border-dashed border-slate-300">
      Belum ada riwayat${filterDate ? ' di tanggal ini' : ''}.
    </div>`);
    return;
  }

  const groups = {};
  logs.forEach(l => { const d = logDateStr(l.time); if (!d) return; (groups[d] = groups[d] || []).push(l); });

  morph(el, Object.entries(groups).map(([date, items]) => {
    const dateLabel = fmtDateLabel(date);
    const ngTotal = items.reduce((s, x) => s + (x.ngCount || 0), 0);
    return `
      <div>
        <div class="flex items-center justify-between mb-1.5 px-1">
          <div class="text-xs font-bold text-slate-700">${dateLabel}</div>
          <div class="text-[10px] text-slate-500">${items.length} cek · ${ngTotal} NG</div>
        </div>
        <div class="space-y-2">
          ${items.map(l => {
            const isOpen = expandedLogId === l.id;
            return `
              <div id="log-${esc(l.id)}" class="bg-white border border-slate-200 rounded-xl overflow-hidden transition ${isOpen ? 'ring-2 ring-blue-300 shadow-md' : ''}">
                <button data-id="${l.id}" onclick="toggleLogDetail(this.dataset.id)" class="w-full text-left p-3 hover:bg-slate-50 transition">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex-1 min-w-0">
                      <div class="font-semibold text-sm flex items-center gap-1.5 flex-wrap">
                        ${esc(l.section)} <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">L${l.floor}</span>
                        ${l.revisionCount ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold">REV ${l.revisionCount}x${l.revisedBy ? ` · ${esc(l.revisedBy)}` : ''}</span>` : ''}
                      </div>
                      <div class="text-xs text-slate-500 mt-0.5">
                        <span class="font-medium text-slate-600">${esc(l.area || '-')}</span> · ${esc([...new Map(logItems(l).map(it => String(it.officer || l.officer || "").trim()).filter(Boolean).map(n => [n.toLowerCase(), n])).values()].join(", ") || l.officer || "-")} ·${fmtTime(l.time, {hour:"2-digit",minute:"2-digit"})}
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      ${l.hasIssue
                        ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold whitespace-nowrap">TEMUAN</span>`
                        : `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold whitespace-nowrap">BERSIH</span>`}
                      <span class="text-slate-400 text-xs transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}">v</span>
                    </div>
                  </div>
                </button>
                ${isOpen ? renderLogDetail(l) : ""}
              </div>`;
          }).join("")}
        </div>
      </div>`;
  }).join(""));
}
function toggleLogDetail(id) {
  expandedLogId = (expandedLogId === id) ? null : id;
  renderRiwayat();
  if (expandedLogId !== null) {
    requestAnimationFrame(() => {
      const btn = [...document.querySelectorAll("#riwayatList button[data-id]")].find(b => b.dataset.id === id);
      if (btn) btn.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }
}
function viewLogById(id) {
  const log = data.logs.find(l => l.id === id);
  if (!log) { toast("Log cek ulang tidak ditemukan.", "rose"); return; }
  expandedLogId = id;
  document.getElementById("filterDate").value = logDateStr(log.time);
  switchView("riwayat");
  renderRiwayat();
  requestAnimationFrame(() => {
    const btn = [...document.querySelectorAll("#riwayatList button[data-id]")].find(b => b.dataset.id === id);
    if (btn) btn.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
function renderLogDetail(l) {
  const list = (l.items && l.items.length)
    ? l.items.map(it => ({
        id: it.id, label: it.label, val: it.val, photo: it.photo || null,
        officer: it.officer || l.officer || "",
        area: it.area || l.area || "",
        note: it.note !== undefined && it.note !== null ? it.note : (l.note || ""),
        time: it.time || l.time || "",
        repairs: Array.isArray(it.repairs) ? it.repairs : [],
        repairStatus: it.repairStatus || (it.val === "NG" ? "OPEN" : "")
      }))
    : Object.entries(l.values || {}).map(([k, v]) => {
        const src = (data.checklists[l.section] || []).find(x => x.id === k);
        return {
          id: k, label: src ? src.label : k, val: v, photo: null,
          officer: l.officer || "", area: l.area || "", note: l.note || "", time: l.time || "",
          repairs: [], repairStatus: v === "NG" ? "OPEN" : ""
        };
      });

  const okCount = list.filter(x => x.val === "OK").length;
  const ngCount = list.filter(x => x.val === "NG").length;
  const naCount = list.filter(x => x.val === "NA").length;
  const metaKeys = list.map(x => `${x.officer || ""}|${x.time || ""}|${x.area || ""}`);
  const showItemMeta = new Set(metaKeys).size > 1;
  const showItemArea = new Set(list.map(x => x.area || "")).size > 1;
  const officerSummary = [...new Set(list.map(x => x.officer).filter(Boolean))].join(", ") || l.officer || "-";

  const map = {
    OK: { bg: "bg-emerald-50", text: "text-emerald-800", badge: "bg-emerald-600" },
    NG: { bg: "bg-rose-50",    text: "text-rose-800",    badge: "bg-rose-600" },
    NA: { bg: "bg-slate-100",  text: "text-slate-600",   badge: "bg-slate-500" },
  };
  const detail = list.map(it => {
    const s = map[it.val] || map.NA;
    const repairs = it.repairs || [];
    const isNg = it.val === "NG";
    const isDone = isNg && it.repairStatus === "SELESAI";
    const repairRows = repairs.map(r => `
      <div class="bg-white/80 border border-slate-200 rounded-lg px-2 py-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="font-semibold text-slate-700">${esc(r.officer || "-")}</div>
            <div class="text-[10px] text-slate-500">${fmtDateTime(r.time)}</div>
          </div>
          ${r.photo && r.photo.thumb ? `<img src="${esc(r.photo.thumb)}" data-url="${esc(r.photo.view || r.photo.thumb)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.remove()" class="w-8 h-8 rounded object-cover border border-slate-300 cursor-pointer shrink-0" title="Lihat foto perbaikan">` : ""}
        </div>
        <div class="text-[11px] text-slate-700 mt-1 leading-snug">${esc(r.note || "")}</div>
        ${r.logOkId ? `<button data-logok="${esc(r.logOkId)}" onclick="viewLogById(this.dataset.logok)" class="mt-1 text-[10px] font-semibold text-blue-700 underline">Lihat cek ulang</button>` : ""}
      </div>`).join("");

    return `
      <div class="rounded ${s.bg} overflow-hidden">
        <div class="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5">
          <div class="flex-1 min-w-0 ${s.text} leading-snug">
            <div>${esc(it.label)}</div>
            ${showItemMeta ? `<div class="text-[10px] opacity-70">${showItemArea ? `${esc(it.area || "-")} · ` : ""}${esc(it.officer || "-")} · ${fmtTime(it.time, {hour:"2-digit", minute:"2-digit"})}</div>` : ""}
            ${it.val === "NG" && it.note ? `<div class="text-[10px] italic opacity-80">"${esc(it.note)}"</div>` : ""}
          </div>
          ${it.photo && it.photo.thumb ? `<img src="${esc(it.photo.thumb)}" data-url="${esc(it.photo.view)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.remove()" class="w-7 h-7 rounded object-cover border border-slate-300 cursor-pointer shrink-0" title="Lihat foto">` : ""}
          ${isNg ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold text-white ${isDone ? "bg-emerald-600" : "bg-amber-500"} shrink-0">${isDone ? "SELESAI" : "BELUM DIPERBAIKI"}</span>` : ""}
          <span class="px-1.5 py-0.5 rounded text-[10px] font-bold text-white ${s.badge} shrink-0">${it.val}</span>
        </div>
        ${isNg ? `
          <div class="px-2.5 pb-2 pt-1.5 border-t border-rose-200/70 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="text-[10px] text-rose-700 font-semibold">${repairs.length ? `${repairs.length} catatan perbaikan` : "Belum ada catatan perbaikan"}</div>
              <button data-log="${esc(l.id)}" data-item="${esc(it.id)}" onclick="openRepairForm(this.dataset.log, this.dataset.item)" class="text-[10px] font-bold text-white bg-rose-600 hover:bg-rose-700 px-2 py-1 rounded-md shadow shrink-0">+ Catat Perbaikan</button>
            </div>
            ${repairRows}
          </div>` : ""}
      </div>`;
  }).join("");

  return `
    <div class="expand border-t border-slate-200 bg-slate-50 px-3 py-3 space-y-2">
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div>
          <div class="text-[10px] font-bold text-slate-500 uppercase">Area Kerja</div>
          <div class="text-sm font-semibold text-slate-800">${esc(l.area || '-')}</div>
        </div>
        <div class="text-right">
          <div class="text-[10px] font-bold text-slate-500 uppercase">Lokasi</div>
          <div class="text-xs text-slate-700 font-semibold">${esc(l.section)} · L${l.floor}</div>
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[10px] font-bold">
        <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">${okCount} OK</span>
        <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-700">${ngCount} NG</span>
        ${naCount > 0 ? `<span class="px-2 py-0.5 rounded bg-slate-200 text-slate-600">${naCount} NA</span>` : ""}
      </div>
      <div class="space-y-1">${detail}</div>
      ${l.note ? `
        <div class="pt-2 border-t border-slate-200">
          <div class="text-[10px] font-bold text-slate-500 uppercase mb-0.5">Catatan</div>
          <div class="text-xs text-slate-700 italic">"${esc(l.note)}"</div>
        </div>` : ""}
      <div class="pt-2 border-t border-slate-200 text-[10px] text-slate-500 flex items-center justify-between gap-2">
        <span>${showItemMeta ? "Petugas" : "Dicek oleh"} <b>${esc(officerSummary)}</b></span>
        <span class="text-right">${fmtDateTime(l.time)}</span>
      </div>
      ${l.revisedAt ? `
        <div class="text-[10px] text-blue-600 flex items-center justify-between">
          <span>Direvisi ${l.revisionCount}x${l.revisedBy ? ` oleh <b>${esc(l.revisedBy)}</b>` : ""}</span>
          <span>${fmtDateTime(l.revisedAt)}</span>
        </div>` : ""}
      <button data-id="${l.id}" onclick="reviseLog(this.dataset.id)" class="mt-1 w-full text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-lg shadow">
        Revisi Hasil Cek
      </button>
    </div>`;
}
function pickRiwayatDate(date) {
  document.getElementById("filterDate").value = date;
  expandedLogId = null;
  renderRiwayat();
}
function clearFilter() {
  document.getElementById("filterDate").value = todayStr();
  expandedLogId = null;
  renderRiwayat();
}

/* ============ REVISI (guard PIN) ============ */
function doReviseLog(id) {
  const log = data.logs.find(l => l.id === id);
  if (!log) { toast("Data tidak ditemukan", "rose"); return; }
  if (!data.checklists[log.section]) { toast("Bagian ini sudah dihapus dari checklist", "rose"); return; }
  const key = dk(log.section, log.floor);
  const existingDraft = data.drafts[key];
  if (existingDraft && Object.keys(existingDraft.values || {}).length > 0) {
    if (!confirm(`Draft ${log.section} L${log.floor} sedang ada. Timpa dengan data revisi?`)) return;
  }
  editingLogId = id;
  currentSection = log.section;
  currentFloor = log.floor;
  const valuesMap = {};
  const photosMap = {};
  (log.items || []).forEach(it => {
    valuesMap[it.id] = it.val;
    if (it.photo && it.photo.thumb) {
      photosMap[it.id] = {
        thumb: it.photo.thumb,
        view: it.photo.view,
        fileId: it.photo.fileId || ""
      };
    }
  });
  data.drafts[key] = {
    values: valuesMap,
    photos: photosMap,
    area: "",
    note: "",
    officer: "",
  };
  save();
  expandedLogId = null;
  doSwitchView('cek');
  loadDraft(); renderAll();
  toast("Mode revisi aktif", "blue");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function reviseLog(id) {
  const log = data.logs.find(l => l.id === id);
  if (!log) { toast("Data tidak ditemukan", "rose"); return; }
  if (!data.checklists[log.section]) { toast("Bagian ini sudah dihapus", "rose"); return; }
  if (data.pinSections[log.section] && !isSectionUnlocked(log.section)) {
    askPin(`Bagian: ${log.section}`, "Untuk revisi, masukkan PIN bagian.", async (input) => {
      if (await verifySectionPin(log.section, input)) {
        doReviseLog(id);
        return true;
      }
      return false;
    }, { maxLength: 8, inputmode: "numeric" });
    return;
  }
  doReviseLog(id);
}
function cancelRevision() {
  if (!confirm("Batalkan revisi? Perubahan belum disimpan akan hilang.")) return;
  const key = dk(currentSection, currentFloor);
  editingLogId = null;
  delete data.drafts[key];
  currentValues = {}; currentPhotos = {};
  document.getElementById("area").value = ""; document.getElementById("note").value = ""; document.getElementById("officer").value = "";
  save(); renderAll(); toast("Revisi dibatalkan", "amber");
}

