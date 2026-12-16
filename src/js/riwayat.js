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
                        ${l.revisionCount ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold">REV ${l.revisionCount}x · ${esc(l.revisedBy || "System")}</span>` : ''}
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
            <button type="button" data-log="${esc(l.id)}" data-item="${esc(it.id)}" onclick="openReviseItem(this.dataset.log, this.dataset.item)"
              class="mt-1 inline-flex items-center gap-1 h-7 px-2 rounded-md bg-white/80 border border-slate-300 text-[10px] font-bold text-slate-600 hover:bg-white hover:text-blue-700">
              <svg viewBox="0 0 24 24" class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
              Revisi item
            </button>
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
          <span>Direvisi ${l.revisionCount}x oleh <b>${esc(l.revisedBy || "System")}</b></span>
          <span>${fmtDateTime(l.revisedAt)}</span>
        </div>` : ""}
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
  ngResolvePending.clear();
  delete data.drafts[key];
  currentValues = {}; currentPhotos = {};
  document.getElementById("area").value = ""; document.getElementById("note").value = ""; document.getElementById("officer").value = "";
  save(); renderAll(); toast("Revisi dibatalkan", "amber");
}

/* ============ REVISI PER ITEM ============ */
function clonePhoto_(photo) {
  return photo && photo.thumb
    ? { thumb: photo.thumb, view: photo.view || photo.thumb, fileId: photo.fileId || "" }
    : null;
}
function logRevisionItems_(log) {
  if (Array.isArray(log.items) && log.items.length) return log.items.filter(Boolean);
  return Object.entries(log.values || {}).map(([id, val]) => {
    const src = (data.checklists[log.section] || []).find(x => x.id === id);
    return {
      id,
      label: src ? src.label : id,
      val,
      photo: null,
      area: log.area || "",
      officer: log.officer || "",
      note: log.note || "",
      time: log.time || "",
      repairs: [],
      repairStatus: val === "NG" ? "OPEN" : "",
    };
  });
}
function openReviseItem(logId, itemId) {
  const log = data.logs.find(l => l.id === logId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); return; }
  const item = logRevisionItems_(log).find(it => String(it.id) === String(itemId));
  if (!item) { toast("Item tidak ditemukan pada cek ini.", "rose"); return; }
  if (data.pinSections[log.section] && !isSectionUnlocked(log.section)) {
    askPin(`Bagian: ${log.section}`, "Masukkan PIN bagian untuk revisi item.", async (input) => {
      if (await verifySectionPin(log.section, input)) {
        doOpenReviseItem(log, item);
        return true;
      }
      return false;
    }, { maxLength: 8, inputmode: "numeric" });
    return;
  }
  doOpenReviseItem(log, item);
}
function doOpenReviseItem(log, item) {
  reviseLogId = log.id;
  reviseItemId = item.id;
  const currentVal = String(item.val || "").toUpperCase();
  reviseVal = currentVal === "NG" || currentVal.indexOf("TIDAK") === 0 ? "NG" : "OK";
  reviseOriginalPhoto = clonePhoto_(item.photo);
  revisePhoto = clonePhoto_(item.photo);
  reviseUploading = false;
  document.getElementById("reviseItemSubtitle").textContent = `${log.section} · Lantai ${log.floor} · ${log.area || "-"}`;
  document.getElementById("reviseItemLabel").textContent = item.label || item.id;
  document.getElementById("reviseItemOld").textContent = `Hasil saat ini: ${item.val} · ${fmtDateTime(item.time || log.time)} · ${item.officer || log.officer || "-"}`;
  document.getElementById("reviseNote").value = item.note || "";
  document.getElementById("reviseOfficer").value = item.officer || log.officer || "";
  populateReviseAreaOptions(item.area || log.area || "");
  setReviseVal(reviseVal);
  renderRevisePhoto();
  const btn = document.getElementById("btnReviseSave");
  btn.disabled = false;
  btn.textContent = "Simpan Revisi";
  document.getElementById("reviseItemModal").classList.remove("hidden");
  setTimeout(() => document.getElementById("reviseNote").focus(), 100);
}
function populateReviseAreaOptions(selected) {
  const sel = document.getElementById("reviseArea");
  const names = sections();
  const value = String(selected || "").trim();
  const options = names.slice();
  if (value && options.indexOf(value) === -1) options.push(value);
  sel.innerHTML = `<option value="">Pilih area…</option>` + options.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
  sel.value = value;
}
function setReviseVal(val) {
  reviseVal = val === "NG" ? "NG" : "OK";
  const ok = document.getElementById("reviseValOK");
  const ng = document.getElementById("reviseValNG");
  const base = "h-11 rounded-lg border-2 font-bold transition";
  ok.className = `${base} ${reviseVal === "OK" ? "bg-emerald-600 border-emerald-600 text-white shadow" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"}`;
  ng.className = `${base} ${reviseVal === "NG" ? "bg-rose-600 border-rose-600 text-white shadow" : "bg-white border-rose-300 text-rose-700 hover:bg-rose-50"}`;
  document.getElementById("reviseNoteReq").classList.toggle("hidden", reviseVal !== "NG");
}
function renderRevisePhoto() {
  const preview = document.getElementById("revisePhotoPreview");
  const removeBtn = document.getElementById("btnRevisePhotoRemove");
  const restoreBtn = document.getElementById("btnRevisePhotoRestore");
  const label = document.getElementById("revisePhotoBtnText");
  const photoLabel = document.getElementById("btnRevisePhoto");
  if (photoLabel) {
    photoLabel.classList.toggle("opacity-50", reviseUploading);
    photoLabel.classList.toggle("pointer-events-none", reviseUploading);
  }
  if (reviseUploading) {
    preview.innerHTML = `<div class="h-16 rounded-lg border border-slate-200 bg-slate-50 grid place-items-center text-xs text-slate-500">Mengunggah foto…</div>`;
    removeBtn.classList.add("hidden");
    restoreBtn.classList.add("hidden");
    label.textContent = "Ganti Foto";
    return;
  }
  if (revisePhoto && revisePhoto.thumb) {
    preview.innerHTML = `
      <div class="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
        <img src="${esc(revisePhoto.thumb)}" data-url="${esc(revisePhoto.view || revisePhoto.thumb)}" onclick="openPhotoUrl(this.dataset.url)" onerror="this.remove()" class="w-16 h-16 rounded object-cover border border-slate-300 cursor-pointer" alt="Foto item" />
        <div class="min-w-0">
          <div class="text-[11px] font-semibold text-emerald-700">${reviseOriginalPhoto && revisePhoto.thumb === reviseOriginalPhoto.thumb ? "Foto saat ini" : "Foto baru siap disimpan"}</div>
          <button type="button" data-url="${esc(revisePhoto.view || revisePhoto.thumb)}" onclick="openPhotoUrl(this.dataset.url)" class="text-[11px] text-blue-700 font-semibold mt-1">Lihat foto</button>
        </div>
      </div>`;
    removeBtn.classList.remove("hidden");
    restoreBtn.classList.add("hidden");
    label.textContent = reviseOriginalPhoto ? "Ganti Foto" : "Tambah Foto";
    return;
  }
  const hadPhoto = !!(reviseOriginalPhoto && reviseOriginalPhoto.thumb);
  preview.innerHTML = `<div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] ${hadPhoto ? "text-amber-700" : "text-slate-500"}">${hadPhoto ? "Foto lama akan dihapus saat revisi disimpan." : "Belum ada foto."}</div>`;
  removeBtn.classList.add("hidden");
  restoreBtn.classList.toggle("hidden", !hadPhoto);
  label.textContent = "Tambah Foto";
}
function removeRevisePhoto() {
  revisePhoto = null;
  renderRevisePhoto();
}
function restoreRevisePhoto() {
  revisePhoto = clonePhoto_(reviseOriginalPhoto);
  renderRevisePhoto();
}
async function handleRevisePhotoFile(inputEl) {
  const file = inputEl.files && inputEl.files[0];
  if (!file || !reviseLogId) return;
  const log = data.logs.find(l => l.id === reviseLogId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); return; }
  const officerEl = document.getElementById("reviseOfficer");
  if (!officerEl.value.trim()) {
    toast("Isi Nama Petugas dulu sebelum mengambil foto.", "amber");
    officerEl.focus();
    inputEl.value = "";
    return;
  }
  reviseUploading = true;
  renderRevisePhoto();
  try {
    const item = logRevisionItems_(log).find(it => String(it.id) === String(reviseItemId));
    const base64 = await compressImageToBase64(file, 1000, 0.7, officerEl.value.trim(), [`${log.section} · Lantai ${log.floor}`, item ? item.label : "", "Revisi item"]);
    const res = await gasPost("uploadPhoto", {
      filename: `revisi_${reviseItemId}_${Date.now()}.jpg`,
      mimeType: "image/jpeg",
      base64,
      section: log.section,
      pin: sessionStorage.getItem("pin_" + log.section) || "",
    });
    if (!res.ok) {
      const msg = res.error || "";
      if (/PIN bagian/i.test(msg)) {
        sessionStorage.removeItem("unlock_" + log.section);
        sessionStorage.removeItem("pin_" + log.section);
        toast("PIN bagian berubah. Masukkan PIN lagi.", "amber");
        closeReviseItem();
      } else {
        toast("Gagal unggah foto: " + msg, "rose");
      }
      return;
    }
    revisePhoto = { thumb: res.result.thumbUrl, view: res.result.viewUrl, fileId: res.result.fileId };
    toast("Foto revisi terlampir", "emerald");
  } catch (err) {
    toast("Perhatian: gagal mengunggah foto. Periksa koneksi internet.", "rose");
  } finally {
    reviseUploading = false;
    inputEl.value = "";
    renderRevisePhoto();
  }
}
function closeReviseItem() {
  document.getElementById("reviseItemModal").classList.add("hidden");
  reviseLogId = null;
  reviseItemId = null;
  revisePhoto = null;
  reviseOriginalPhoto = null;
  reviseUploading = false;
}
async function saveReviseItem() {
  if (!reviseLogId || !reviseItemId) return;
  if (reviseUploading) { alert("Foto revisi masih diunggah. Tunggu sebentar."); return; }
  const log = data.logs.find(l => l.id === reviseLogId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); closeReviseItem(); return; }
  const allItems = logRevisionItems_(log);
  const oldItem = allItems.find(it => String(it.id) === String(reviseItemId));
  if (!oldItem) { toast("Item tidak ditemukan.", "rose"); closeReviseItem(); return; }
  const officer = document.getElementById("reviseOfficer").value.trim();
  const area = document.getElementById("reviseArea").value.trim();
  const note = document.getElementById("reviseNote").value.trim();
  if (!officer) { alert("Isi nama petugas revisi dulu."); document.getElementById("reviseOfficer").focus(); return; }
  if (!area) { alert("Pilih area kerja dulu."); document.getElementById("reviseArea").focus(); return; }
  if (reviseVal === "NG" && !note) { alert("Item NG wajib punya catatan temuan."); document.getElementById("reviseNote").focus(); return; }
  if (reviseVal === "NG" && !(revisePhoto && revisePhoto.thumb)) { alert("Item NG wajib memakai foto."); return; }

  const updated = {
    id: oldItem.id,
    label: oldItem.label,
    val: reviseVal,
    photo: clonePhoto_(revisePhoto),
    area,
    officer,
    note,
    time: oldItem.time || log.time || new Date().toISOString(),
  };
  const snapshot = allItems.map(it => {
    if (String(it.id) !== String(reviseItemId)) {
      return {
        id: it.id,
        label: it.label,
        val: it.val,
        photo: clonePhoto_(it.photo),
        area: it.area || log.area || "",
        officer: it.officer || log.officer || "",
        note: it.note !== undefined && it.note !== null ? it.note : "",
        time: it.time || log.time || "",
      };
    }
    return updated;
  });
  const ngItems = snapshot.filter(it => it.val === "NG");
  if (!confirm(`Simpan revisi item "${oldItem.label}"? Item lain tidak akan berubah.`)) return;
  const btn = document.getElementById("btnReviseSave");
  btn.disabled = true;
  btn.textContent = "Menyimpan...";
  try {
    const res = await gasPost("updateLog", {
      id: log.id,
      area: log.area || area,
      officer,
      note: log.note || "",
      items: snapshot,
      hasIssue: ngItems.length > 0,
      ngCount: ngItems.length,
      ngItems: ngItems.map(it => it.label),
      pin: sessionStorage.getItem("pin_" + log.section) || "",
    });
    if (!res.ok) {
      const msg = res.error || "";
      if (/PIN bagian/i.test(msg)) {
        sessionStorage.removeItem("unlock_" + log.section);
        sessionStorage.removeItem("pin_" + log.section);
        toast("PIN bagian berubah. Masukkan PIN lagi.", "amber");
      } else {
        toast("Gagal menyimpan revisi: " + msg, "rose");
      }
      return;
    }
    applyItemRevisionLocally_(log, updated, res.result, officer);
    closeReviseItem();
    toast("Revisi item berhasil disimpan", "emerald");
    renderRiwayat();
    renderAll();
    if (!document.getElementById("view-ng").classList.contains("hidden")) renderNg();
    if (!document.getElementById("view-rekap").classList.contains("hidden")) renderRekap();
  } catch (err) {
    toast("Perhatian: gagal menyimpan revisi. Periksa koneksi internet.", "rose");
  } finally {
    btn.disabled = false;
    btn.textContent = "Simpan Revisi";
  }
}
function applyItemRevisionLocally_(log, updatedItem, result, revisedBy) {
  const old = logRevisionItems_(log).find(it => String(it.id) === String(updatedItem.id));
  const next = itemAfterSave_(updatedItem, old);
  log.items = logRevisionItems_(log).map(it => String(it.id) === String(updatedItem.id) ? next : it);
  const first = log.items[0] || {};
  log.area = first.area || log.area;
  log.officer = first.officer || log.officer;
  log.note = first.note || "";
  recomputeLogFlags_(log);
  log.revisedBy = revisedBy;
  log.revisedAt = (result && result.revisedAt) || new Date().toISOString();
  log.revisionCount = (Number(log.revisionCount) || 0) + 1;
  sortLogs_();
}
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !document.getElementById("reviseItemModal").classList.contains("hidden")) closeReviseItem();
});

