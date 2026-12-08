const LOCK_ICON = `<svg viewBox="0 0 24 24" class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Diproteksi PIN"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
/* ============ RENDER CEK ============ */
function renderSectionTabs() {
  const el = document.getElementById("sectionTabs");
  const done = getDoneToday();
  morph(el, sections().map(name => {
    const active = name === currentSection;
    const floors = floorsForSection(name);
    const off = isSectionOff(name, todayStr());
    const badges = off ? `<span class="text-[9px] px-1.5 py-0.5 rounded font-bold bg-slate-100 text-slate-500">LIBUR MINGGU</span>` : floors.map(f => {
      const isDone = done.has(dk(name, f));
      return `<span class="text-[9px] px-1.5 py-0.5 rounded font-bold ${isDone ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">L${f} ${isDone ? 'S' : 'P'}</span>`;
    }).join("");
    const pendingFloors = floors.filter(f => !done.has(dk(name, f))).length;
    const locked = off || (data.pinSections[name] && !isSectionUnlocked(name));
    return `
      <button data-sec="${esc(name)}" onclick="selectSection(this.dataset.sec)"
        ${off ? 'aria-disabled="true"' : ""} class="rounded-xl p-3 text-left border-2 transition relative ${off ? 'border-slate-200 bg-slate-50 opacity-70' : active ? 'border-blue-600 bg-blue-50 shadow' : 'border-slate-200 bg-white hover:border-blue-300'}">
        ${pendingFloors > 0 && !locked && !off ? `<span class="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 pulse-dot"></span>` : ""}
        <div class="font-bold text-sm flex items-center gap-1 ${active ? 'text-blue-700' : 'text-slate-800'}">
          ${locked ? LOCK_ICON : ''}${esc(name)}
        </div>
        <div class="flex flex-wrap gap-1 mt-1.5">${badges}</div>
      </button>`;
  }).join(""));
}
function renderFloorTabs() {
  const el = document.getElementById("floorTabs");
  const floors = floorsForSection(currentSection);
  const done = getDoneToday();
  el.className = `grid gap-2 ${floors.length === 1 ? 'grid-cols-1' : floors.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`;
  morph(el, floors.map(f => {
    const active = f === currentFloor;
    const isDone = done.has(dk(currentSection, f));
    const itemCount = floorItems(currentSection, f).length;
    return `
      <button data-fl="${f}" onclick="selectFloor(Number(this.dataset.fl))"
        class="rounded-xl p-3 text-left border-2 transition ${active ? 'border-blue-600 bg-blue-50 shadow' : 'border-slate-200 bg-white hover:border-blue-300'}">
        <div class="flex items-center justify-between">
          <div class="font-bold text-sm ${active ? 'text-blue-700' : 'text-slate-800'}">Lantai ${f}</div>
          ${isDone ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold">SELESAI</span>` : `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">PROGRES</span>`}
        </div>
        <div class="text-[11px] text-slate-500 mt-1">${itemCount} item</div>
      </button>`;
  }).join(""));
}
function renderSummary() {
  const bar = document.getElementById("summaryBar");
  const items = floorItems(currentSection, currentFloor);
  const total = items.length;
  const key = dk(currentSection, currentFloor);
  const draft = data.drafts[key] || {};
  const savedIds = editingLogId ? new Set() : todayFilledIds(currentSection, currentFloor);
  const draftIds = Object.keys(draft.values || {}).filter(k => draft.values[k]);
  const filled = new Set([...savedIds, ...draftIds]).size;

  if (total === 0) {
    morph(bar, `<div class="rounded-xl p-3 border border-dashed border-slate-300 bg-white text-center text-xs text-slate-500">
      Belum ada item untuk ${esc(currentSection)} Lantai ${currentFloor}.<br>
      <button onclick="switchView('kelola')" class="text-blue-600 underline mt-1">+ Tambah item di tab Kelola</button>
    </div>`);
    return;
  }

  const pct = total ? Math.round(filled / total * 100) : 0;
  morph(bar, `
    <div class="bg-white border border-slate-200 rounded-xl p-3">
      <div class="flex items-center justify-between mb-1.5">
        <div class="text-xs text-slate-600 font-medium">Progress — ${esc(currentSection)} L${currentFloor}</div>
        <div class="text-xs font-bold text-slate-700">${filled}/${total} (${pct}%)</div>
      </div>
      <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div class="h-full ${editingLogId ? 'bg-amber-500' : 'bg-blue-500'} transition-all" style="width:${pct}%"></div>
      </div>
    </div>`);
}
function renderItems() {
  const list = document.getElementById("itemList");
  const items = floorItems(currentSection, currentFloor);
  document.getElementById("secTitle").textContent = `${currentSection} · Lantai ${currentFloor}`;

  if (items.length === 0) {
    morph(list, `<div class="text-center text-slate-500 py-12 text-sm">
      Belum ada item untuk bagian ini di Lantai ${currentFloor}.<br>
      <button onclick="switchView('kelola')" class="text-blue-600 underline mt-2">Buka tab Kelola →</button>
    </div>`);
    updateResetVisibility();
    return;
  }

  let hiddenIds;
  if (editingLogId) {
    const log = data.logs.find(l => l.id === editingLogId);
    const loggedIds = log ? (log.items || []).filter(it => it && it.id).map(it => String(it.id)) : [];
    hiddenIds = new Set(items.filter(item => loggedIds.indexOf(String(item.id)) === -1).map(item => String(item.id)));
  } else {
    hiddenIds = todayFilledIds(currentSection, currentFloor);
  }
  const pendingItems = items.filter(item =>
    !hiddenIds.has(String(item.id)) && (editingLogId || !autoSavingIds.has(autoSaveKey(currentSection, currentFloor, item.id))));

  if (pendingItems.length === 0) {
    morph(list, `<div class="text-center text-slate-500 py-12 text-sm">
      Semua item sudah tersimpan.<br>
      Untuk mengubah hasil, buka tab <b>Riwayat</b> → detail cek → tombol Revisi.
    </div>`);
    updateResetVisibility();
    return;
  }

  morph(list, pendingItems.map(item => {
    const val = currentValues[item.id] || "";
    const number = items.indexOf(item) + 1;
    return `
      <div id="row-${esc(item.id)}" data-item-row="${esc(item.id)}" class="px-4 py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 ${val ? 'row-' + val.toLowerCase() : ''}">
        <div class="flex-1 flex gap-2 text-sm text-slate-800">
          <span class="w-6 shrink-0 text-right tabular-nums font-semibold text-slate-400">${number}.</span>
          <span class="min-w-0">${esc(item.label)}${val && !(currentPhotos[item.id] && currentPhotos[item.id].thumb) && uploadingPhotoKey !== item.id ? `<span class="block mt-0.5 text-xs font-semibold text-rose-600">Foto belum ada. Ambil foto dulu supaya bisa tersimpan.</span>` : ""}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0 w-full sm:w-auto pl-8 sm:pl-0">${photoButton(item.id)}${buttons(item.id, val)}</div>
      </div>`;
  }).join(""));

  updateResetVisibility();
}
function updateResetVisibility() {
  const hasContent = Object.keys(currentValues).length > 0
    || Object.keys(currentPhotos).length > 0
    || (document.getElementById("area").value && document.getElementById("area").value !== currentSection)
    || document.getElementById("note").value
    || document.getElementById("officer").value
    || editingLogId;
  document.getElementById("btnReset").classList.toggle("hidden", !hasContent);
}
function buttons(key, val) {
  const base = "flex-1 sm:flex-none text-sm min-w-[3rem] h-10 px-3 rounded-lg border font-semibold transition select-none";
  const style = {
    OK: val === "OK" ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50",
    NG: val === "NG" ? "bg-rose-600 text-white border-rose-600"       : "bg-white text-rose-700 border-rose-300 hover:bg-rose-50",
  };
  return ["OK","NG"].map(v =>
    `<button data-key="${esc(key)}" data-val="${v}" onclick="setValue(this.dataset.key, this.dataset.val)" class="${base} ${style[v]}">${v}</button>`
  ).join("");
}

