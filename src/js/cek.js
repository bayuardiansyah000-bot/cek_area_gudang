/* ============ REVISION BANNER ============ */
function renderRevisionBanner() {
  const el = document.getElementById("revisionBanner");
  const btn = document.getElementById("btnSubmit");
  if (!editingLogId) {
    el.classList.add("hidden"); el.innerHTML = "";
    btn.textContent = "Simpan Hasil Pengecekan";
    btn.classList.remove("bg-amber-600","hover:bg-amber-700","shadow-amber-600/30");
    btn.classList.add("bg-blue-600","hover:bg-blue-700","shadow-blue-600/30");
    return;
  }
  const log = data.logs.find(l => l.id === editingLogId);
  if (!log) {
    editingLogId = null;
    el.classList.add("hidden");
    el.innerHTML = "";
    btn.textContent = "Simpan Hasil Pengecekan";
    btn.classList.remove("bg-amber-600","hover:bg-amber-700","shadow-amber-600/30");
    btn.classList.add("bg-blue-600","hover:bg-blue-700","shadow-blue-600/30");
    return;
  }
  el.classList.remove("hidden");
  el.className = "slide-down rounded-xl bg-blue-50 border-2 border-blue-400 p-3";
  morph(el, `
    <div class="flex items-start gap-2.5">
      <div class="w-8 h-8 rounded-full bg-blue-200 grid place-items-center shrink-0"><svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></div>
      <div class="flex-1">
        <div class="font-bold text-sm text-blue-900">Mode Revisi — ${esc(log.section)} · L${log.floor}</div>
        <div class="text-xs text-blue-800 mt-0.5">
          Area: <b>${esc(log.area || '-')}</b><br>
          Sebelumnya: <b>${fmtDateTime(log.time)}</b> oleh <b>${esc(log.officer)}</b>.<br>
          Isi nama dan area Anda sekarang untuk revisi ini.
        </div>
        <button onclick="cancelRevision()" class="mt-2 text-[11px] bg-white border border-blue-400 text-blue-900 font-semibold px-2.5 py-1 rounded-lg hover:bg-blue-100">Batalkan Revisi</button>
      </div>
    </div>`);
  btn.textContent = "Update Hasil Revisi";
  btn.classList.remove("bg-blue-600","hover:bg-blue-700","shadow-blue-600/30");
  btn.classList.add("bg-amber-600","hover:bg-amber-700","shadow-amber-600/30");
}

/* ============ INTERAKSI CEK (dengan guard PIN bagian) ============ */
function doSelectSection(name) {
  if (!data.checklists[name]) return;
  if (editingLogId) {
    const log = data.logs.find(l => l.id === editingLogId);
    if (log && log.section !== name) {
      if (!confirm("Sedang revisi bagian lain. Batalkan revisi?")) return;
      editingLogId = null;
      delete data.drafts[dk(log.section, log.floor)];
      save();
    }
  }
  currentSection = name;
  const floors = floorsForSection(name);
  if (!floors.includes(currentFloor)) currentFloor = floors[0] || 1;
  loadDraft();
  syncAreaToSection(name);
  renderAll();
  animateIn(document.getElementById("itemList"));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function selectSection(name) {
  if (isSectionOff(name, todayStr())) {
    const btn = document.querySelector(`#sectionTabs [data-sec="${CSS.escape(name)}"]`);
    if (btn) { btn.classList.remove("shake"); void btn.offsetWidth; btn.classList.add("shake"); }
    if (navigator.vibrate) navigator.vibrate(200);
    toast(`${name} libur hari Minggu.`, "amber");
    return;
  }
  if (data.pinSections[name] && !isSectionUnlocked(name)) {
    askPin(`Bagian: ${name}`, "Bagian ini diproteksi PIN. Masukkan PIN bagian.", async (input) => {
      if (await verifySectionPin(name, input)) {
        doSelectSection(name);
        return true;
      }
      return false;
    }, { maxLength: 8, inputmode: "numeric" });
    return;
  }
  doSelectSection(name);
}
function selectFloor(f) {
  if (editingLogId) {
    const log = data.logs.find(l => l.id === editingLogId);
    if (log && (log.section !== currentSection || log.floor !== f)) {
      if (!confirm("Sedang revisi di lantai lain. Batalkan revisi?")) return;
      editingLogId = null;
      delete data.drafts[dk(log.section, log.floor)];
      save();
    }
  }
  currentFloor = f;
  loadDraft();
  renderAll();
  animateIn(document.getElementById("itemList"));
}
function jumpTo(section, floor) {
  if (!data.checklists[section]) return;
  if (data.pinSections[section] && !isSectionUnlocked(section)) {
    askPin(`Bagian: ${section}`, "Bagian ini diproteksi PIN. Masukkan PIN bagian.", async (input) => {
      if (await verifySectionPin(section, input)) {
        doJumpTo(section, floor);
        return true;
      }
      return false;
    }, { maxLength: 8, inputmode: "numeric" });
    return;
  }
  doJumpTo(section, floor);
}
function doJumpTo(section, floor) {
  if (editingLogId) {
    const log = data.logs.find(l => l.id === editingLogId);
    if (log && (log.section !== section || log.floor !== floor)) {
      if (!confirm("Sedang revisi di cek lain. Batalkan revisi?")) return;
      editingLogId = null;
      delete data.drafts[dk(log.section, log.floor)];
      save();
    }
  }
  currentSection = section;
  currentFloor = floor;
  loadDraft();
  syncAreaToSection(section);
  doSwitchView("cek");
  renderAll();
}
function loadDraft() {
  const key = dk(currentSection, currentFloor);
  const d = data.drafts[key] || {};
  currentValues = { ...(d.values || {}) };
  currentPhotos = { ...(d.photos || {}) };
  populateAreaOptions();
  document.getElementById("area").value = d.area || currentSection;
  document.getElementById("note").value = d.note || "";
  document.getElementById("officer").value = d.officer || "";
}
function syncAreaToSection(name) {
  document.getElementById("area").value = name;
  persistDraft();
}
function setValue(key, val) {
  if (currentValues[key] === val) delete currentValues[key];
  else currentValues[key] = val;
  persistDraft();
  if (val === "OK" && currentValues[key] === "OK" && !editingLogId) {
    queueAutoSave(key);
    return;
  }
  renderItems(); renderSummary();
}

const autoSavingIds = new Set();
const autoSaveQueue = new Map();
let autoSaveTimer = null;
let autoSaveChain = Promise.resolve();
function autoSaveKey(section, floor, id) {
  return `${dk(section, floor)}|${id}`;
}
async function slideOutRow(id) {
  const row = [...document.querySelectorAll("#itemList [data-item-row]")].find(el => el.dataset.itemRow === String(id));
  if (!row || reduceMotion.matches || !window.Motion) return;
  await Motion.animate(row, { x: [0, -row.offsetWidth], opacity: [1, 0] }, { duration: 0.28, ease: "easeIn" }).finished;
  row.style.overflow = "hidden";
  await Motion.animate(row, { height: [row.offsetHeight, 0], paddingTop: 0, paddingBottom: 0 }, { duration: 0.18, ease: "easeOut" }).finished;
}
async function queueAutoSave(id) {
  const officerEl = document.getElementById("officer");
  const areaEl = document.getElementById("area");
  if (!officerEl.value.trim() || !areaEl.value.trim()) {
    delete currentValues[id];
    persistDraft();
    renderItems(); renderSummary();
    toast("Isi Nama Petugas dan Area Kerja dulu, lalu tekan OK lagi.", "amber");
    (officerEl.value.trim() ? areaEl : officerEl).focus();
    return;
  }
  if (!(currentPhotos[id] && currentPhotos[id].thumb)) {
    renderItems(); renderSummary();
    toast(uploadingPhotoKey === id
      ? "Foto sedang diunggah. Item tersimpan otomatis setelah foto masuk."
      : "Foto wajib. Ambil foto item ini, nanti tersimpan otomatis.", "amber");
    return;
  }
  const group = dk(currentSection, currentFloor);
  if (!autoSaveQueue.has(group)) {
    autoSaveQueue.set(group, { section: currentSection, floor: currentFloor, area: areaEl.value.trim(), officer: officerEl.value.trim(), ids: new Set() });
  }
  autoSaveQueue.get(group).ids.add(String(id));
  autoSavingIds.add(autoSaveKey(currentSection, currentFloor, id));
  clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => { autoSaveChain = autoSaveChain.then(flushAutoSave); }, 500);
  await slideOutRow(id).catch(() => {});
  renderItems(); renderSummary();
}
async function flushAutoSave() {
  const batches = [...autoSaveQueue.values()];
  autoSaveQueue.clear();
  for (const batch of batches) {
    const { section, floor, area, officer, ids } = batch;
    const draft = data.drafts[dk(section, floor)] || { values: {}, photos: {} };
    const time = new Date().toISOString();
    const snapshot = floorItems(section, floor)
      .filter(item => ids.has(String(item.id)))
      .map(item => {
        const photo = (draft.photos || {})[item.id];
        return {
          id: item.id, label: item.label, val: "OK",
          photo: photo ? { thumb: photo.thumb, view: photo.view, fileId: photo.fileId || "" } : null,
          area, officer, note: "", time,
        };
      });
    const release = () => ids.forEach(id => autoSavingIds.delete(autoSaveKey(section, floor, id)));
    if (!snapshot.length) { release(); continue; }
    let res;
    try {
      res = await gasPost("addLog", {
        section, floor, area, officer, note: "", items: snapshot,
        hasIssue: false, ngCount: 0, ngItems: [], pin: sessionStorage.getItem("pin_" + section) || "",
      });
    } catch (err) {
      res = { ok: false, error: "Gagal terhubung ke server. Periksa koneksi internet." };
    }
    if (res.ok) {
      applySavedLogLocally_(res.result, { section, floor, area, officer, note: "" }, snapshot, false);
      ids.forEach(id => {
        delete (draft.values || {})[id];
        delete (draft.photos || {})[id];
        if (section === currentSection && floor === currentFloor) { delete currentValues[id]; delete currentPhotos[id]; }
      });
      save();
    } else {
      toast(`Gagal menyimpan ${snapshot.length} item: ${res.error || ""}`, "rose");
    }
    release();
  }
  renderAll();
}
function persistDraft() {
  const k = dk(currentSection, currentFloor);
  data.drafts[k] = {
    values: currentValues,
    photos: currentPhotos,
    area: document.getElementById("area").value,
    note: document.getElementById("note").value,
    officer: document.getElementById("officer").value,
  };
  save();
  updateResetVisibility();
}
document.getElementById("area").addEventListener("change", persistDraft);
document.getElementById("note").addEventListener("input", persistDraft);
document.getElementById("officer").addEventListener("input", persistDraft);

