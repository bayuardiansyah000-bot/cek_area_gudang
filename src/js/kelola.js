/* ============ KELOLA ============ */
function itemRukos(item) {
  const numbers = item.label.match(/^ruko\s*([\d\s&,]+)/i)?.[1].match(/\d+/g) || [];
  return numbers.map(Number);
}
function itemFloors(item) {
  return (item.floors && item.floors.length) ? item.floors : [1];
}
/* ============ CETAK LABEL A6 LANDSCAPE ============ */
function printFloorText(item) {
  const floors = (item.floors && item.floors.length) ? [...item.floors].sort((a, b) => a - b) : [1];
  return "Lantai " + floors.join(", ");
}
function fitPrintName() {
  const bodyEl = document.querySelector(".print-label-body");
  const nameEl = document.getElementById("printItemName");
  if (!bodyEl || !nameEl) return;
  let size = 34;
  nameEl.style.fontSize = size + "pt";
  while (size > 14 && (
    nameEl.scrollHeight > bodyEl.clientHeight - 4 ||
    nameEl.scrollWidth > bodyEl.clientWidth
  )) {
    size -= 1;
    nameEl.style.fontSize = size + "pt";
  }
}
function printItemLabel(section, itemId) {
  const item = getItems(section).find(it => String(it.id) === String(itemId));
  if (!item) { toast("Item tidak ditemukan", "rose"); return; }
  const area = document.getElementById("printArea");
  area.innerHTML = `
    <div class="print-label">
      <div class="print-label-head">
        <span>${esc(printFloorText(item))}</span>
        <span>${esc(section)}</span>
      </div>
      <div class="print-label-body">
        <div class="print-label-name" id="printItemName">${esc(item.label)}</div>
      </div>
    </div>`;
  fitPrintName();
  const cleanup = () => {
    area.innerHTML = "";
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}
function kelolaFilterRow(label, values, selected, onclick) {
  return `
    <div role="group" aria-label="Filter ${label}" class="flex flex-wrap gap-1.5">
      ${[0, ...values].map(v => `<button onclick="${onclick}(${v})" aria-pressed="${v === selected}" class="shrink-0 text-sm h-10 px-3 rounded-lg border font-semibold ${v === selected ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}">${v ? `${label} ${v}` : `Semua ${label}`}</button>`).join("")}
    </div>`;
}
function renderKelolaAnimated() {
  renderKelola();
  animateIn(document.getElementById("kelolaItems"));
}
function selectKelolaFloor(floor) { kelolaFloor = floor; renderKelolaAnimated(); }
function selectKelolaRuko(ruko) { kelolaRuko = ruko; renderKelolaAnimated(); }
function renderKelola() {
  document.getElementById("cleanDataInfo").textContent = `${data.logs.length} riwayat tersimpan`;
  syncUncheckedAreasInput();

  const el = document.getElementById("kelolaSections");
  const names = sections();
  if (!kelolaSection && names.length) kelolaSection = names[0];
  if (kelolaSection && !data.checklists[kelolaSection]) kelolaSection = names[0] || null;

  morph(el, names.map(n => {
    const active = n === kelolaSection;
    const count = getItems(n).length;
    const locked = data.pinSections[n] ? LOCK_ICON : '';
    return `
      <button data-sec="${esc(n)}" onclick="selectKelolaSection(this.dataset.sec)"
        class="rounded-xl p-3 text-left border-2 transition ${active ? 'border-blue-600 bg-blue-50 shadow' : 'border-slate-200 bg-white hover:border-blue-300'}">
        <div class="font-bold text-sm flex items-center gap-1 ${active ? 'text-blue-700' : 'text-slate-800'}">${locked}${esc(n)}</div>
        <div class="text-[11px] text-slate-500 mt-1">${count} item</div>
      </button>`;
  }).join(""));

  document.getElementById("btnEditSection").classList.toggle("hidden", !kelolaSection);
  document.getElementById("btnDelSection").classList.toggle("hidden", !kelolaSection);

  // pin settings per section
  const pinsEl = document.getElementById("sectionPins");
  pinsEl.innerHTML = sections().map(name => {
    const hasPin = !!data.pinSections[name];
    return `
      <div class="flex items-center gap-2 text-xs">
        <span class="flex-1 font-medium truncate">${esc(name)}</span>
        <input data-sec="${esc(name)}" type="text" inputmode="numeric" maxlength="8" value=""
          placeholder="${hasPin ? 'Isi PIN baru' : 'Tidak diproteksi'}"
          class="w-32 border border-slate-300 rounded px-2 py-1.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          onchange="saveSectionPin(this.dataset.sec, this.value)"
          onkeydown="if(event.key==='Enter') this.blur()" />
        ${hasPin
          ? `<button data-sec="${esc(name)}" onclick="saveSectionPin(this.dataset.sec, '')" class="text-[10px] text-rose-600 font-semibold shrink-0 hover:underline">Hapus</button>`
          : '<span class="text-slate-400 shrink-0">—</span>'}
      </div>`;
  }).join("");

  const itemsEl = document.getElementById("kelolaItems");
  const titleEl = document.getElementById("kelolaTitle");
  const subEl = document.getElementById("kelolaSub");
  const filtersEl = document.getElementById("kelolaFilters");
  filtersEl.classList.toggle("hidden", !kelolaSection || !getItems(kelolaSection).length);
  if (!kelolaSection) {
    titleEl.textContent = "—";
    subEl.textContent = "Belum ada bagian. Klik '+ Tambah Bagian'.";
    filtersEl.innerHTML = "";
    itemsEl.innerHTML = "";
    return;
  }
  const allItems = getItems(kelolaSection);
  const rukos = [...new Set(allItems.flatMap(itemRukos))].sort((a, b) => a - b);
  if (!rukos.includes(kelolaRuko)) kelolaRuko = 0;
  morph(filtersEl, kelolaFilterRow("Lantai", [1, 2, 3], kelolaFloor, "selectKelolaFloor")
    + (rukos.length ? kelolaFilterRow("Ruko", rukos, kelolaRuko, "selectKelolaRuko") : ""));
  const rukoOrder = item => itemRukos(item)[0] ?? Infinity;
  const items = allItems
    .filter(item => (!kelolaFloor || itemFloors(item).includes(kelolaFloor)) && (!kelolaRuko || itemRukos(item).includes(kelolaRuko)))
    .sort((a, b) => {
      const ra = rukoOrder(a), rb = rukoOrder(b);
      return ra === rb ? Math.min(...itemFloors(a)) - Math.min(...itemFloors(b)) : ra - rb;
    });
  titleEl.textContent = kelolaSection;
  const shownCount = items.length === allItems.length ? items.length : `${items.length} dari ${allItems.length}`;
  subEl.textContent = `${shownCount} item · Item tanpa lantai otomatis Lantai 1`;

  if (allItems.length && items.length === 0) {
    morph(itemsEl, `<div class="text-center text-slate-500 py-8 text-sm">Tidak ada item untuk pilihan ini.</div>`);
    return;
  }
  if (items.length === 0) {
    morph(itemsEl, `<div class="text-center text-slate-500 py-8 text-sm">Belum ada item.<br>Klik <b>+ Tambah Item</b> di atas.</div>`);
    return;
  }
  morph(itemsEl, items.map(item => {
    const floors = itemFloors(item);
    const chips = [1,2,3].map(f => floors.includes(f)
      ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold">L${f}</span>`
      : `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 font-medium">L${f}</span>`
    ).join(" ");
    return `
      <div id="kelola-${esc(item.id)}" class="px-4 py-3 flex items-start justify-between gap-2">
        <div class="flex-1 min-w-0">
          <div class="text-sm text-slate-800">${esc(item.label)}</div>
          <div class="flex gap-1 mt-1">${chips}</div>
        </div>
        <div class="flex gap-1 shrink-0">
          <button data-sec="${esc(kelolaSection)}" data-id="${esc(item.id)}" onclick="printItemLabel(this.dataset.sec, this.dataset.id)"
            class="text-xs bg-slate-50 text-slate-700 border border-slate-200 px-2 py-1 rounded-lg hover:bg-slate-100">Cetak</button>
          <button data-sec="${esc(kelolaSection)}" data-id="${esc(item.id)}" onclick="openItemForm(this.dataset.sec, this.dataset.id)"
            class="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-1 rounded-lg hover:bg-blue-100">Ubah</button>
          <button data-sec="${esc(kelolaSection)}" data-id="${esc(item.id)}" onclick="deleteItem(this.dataset.sec, this.dataset.id)"
            class="text-xs bg-rose-50 text-rose-700 border border-rose-200 px-2 py-1 rounded-lg hover:bg-rose-100">Hapus</button>
        </div>
      </div>`;
  }).join(""));
}
function selectKelolaSection(n) { kelolaSection = n; kelolaFloor = 0; kelolaRuko = 0; renderKelolaAnimated(); }
async function addSection() {
  const name = prompt("Nama bagian baru:");
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;
  if (data.checklists[trimmed]) { alert("Bagian sudah ada."); return; }
  const sortOrder = Object.keys(data.sectionMeta || {}).length + 1;
  const res = await gasPost("saveSection", { name: trimmed, pin: "", sortOrder, isNew: true }, adminPw());
  if (!res.ok) { toast("Gagal menambah bagian: " + (res.error || ""), "rose"); return; }
  kelolaSection = trimmed;
  await loadAll();
  renderAll(); renderKelola();
  toast("Bagian ditambahkan", "emerald");
}
async function renameSection(name) {
  if (!name || !data.checklists[name]) return;
  const newName = prompt("Nama baru untuk bagian ini:", name);
  if (!newName) return;
  const trimmed = newName.trim();
  if (!trimmed || trimmed === name) return;
  if (data.checklists[trimmed]) { alert("Nama itu sudah dipakai bagian lain."); return; }
  const meta = (data.sectionMeta && data.sectionMeta[name]) || { sortOrder: 0 };
  const res = await gasPost("saveSection", { name: trimmed, oldName: name, sortOrder: meta.sortOrder }, adminPw());
  if (!res.ok) { toast("Gagal mengubah nama: " + (res.error || ""), "rose"); return; }

  // Backend memindahkan semua item ke nama baru dalam satu lock.
  if (currentSection === name) currentSection = trimmed;
  if (kelolaSection === name) kelolaSection = trimmed;
  sessionStorage.removeItem("unlock_" + name);
  sessionStorage.removeItem("pin_" + name);
  sessionStorage.removeItem("unlock_" + trimmed);
  sessionStorage.removeItem("pin_" + trimmed);
  await loadAll();
  renderAll(); renderKelola();
  toast("Nama bagian diubah", "emerald");
}
async function deleteSection(name) {
  if (!name || !data.checklists[name]) return;
  if (!confirm(`Hapus bagian "${name}" beserta semua item checklist-nya?\n\nRiwayat lama tidak terhapus.`)) return;
  const res = await gasPost("deleteSection", { name }, adminPw());
  if (!res.ok) { toast("Gagal menghapus bagian: " + (res.error || ""), "rose"); return; }
  sessionStorage.removeItem("unlock_" + name);
  sessionStorage.removeItem("pin_" + name);
  await loadAll();
  if (currentSection === name) currentSection = Object.keys(data.checklists)[0] || "";
  if (kelolaSection === name) kelolaSection = Object.keys(data.checklists)[0] || null;
  renderAll(); renderKelola();
  toast("Bagian dihapus", "amber");
}

/* PIN SAVE */
async function saveAdminPassword() {
  const newEl = document.getElementById("adminPwNew");
  const confirmEl = document.getElementById("adminPwConfirm");
  const newPassword = newEl.value;
  if (newPassword.length < 6) { toast("Password minimal 6 karakter.", "rose"); newEl.focus(); return; }
  if (newPassword !== confirmEl.value) { toast("Ulangi password tidak sama.", "rose"); confirmEl.focus(); return; }
  const btn = document.getElementById("btnAdminPw");
  btn.disabled = true;
  try {
    const res = await gasPost("changeAdminPassword", { newPassword }, adminPw());
    if (!res.ok) { toast("Gagal mengganti password: " + (res.error || ""), "rose"); return; }
    sessionStorage.setItem("adminPw", newPassword);
    newEl.value = "";
    confirmEl.value = "";
    toast("Password admin diganti.", "emerald");
  } catch (err) {
    toast("Perhatian: gagal terhubung ke server.", "rose");
  } finally {
    btn.disabled = false;
  }
}
async function cleanAllLogs() {
  const total = data.logs.length;
  if (!total) { toast("Riwayat sudah kosong.", "amber"); return; }
  const typed = prompt(`Hapus ${total} riwayat cek beserta catatan perbaikan dan fotonya?\n\nKetik HAPUS untuk melanjutkan.`);
  if (typed === null) return;
  if (typed.trim() !== "HAPUS") { toast("Dibatalkan: konfirmasi tidak sesuai.", "amber"); return; }
  const btn = document.getElementById("btnCleanData");
  btn.disabled = true;
  try {
    const res = await gasPost("purgeLogs", { confirm: "HAPUS" }, adminPw());
    if (!res.ok) { toast("Gagal menghapus riwayat: " + (res.error || ""), "rose"); return; }
    expandedLogId = null;
    editingLogId = null;
    await loadAll();
    renderAll(); renderKelola();
    const purged = res.result || {};
    toast(`Terhapus: ${purged.logs || 0} riwayat, ${purged.repairs || 0} perbaikan, ${purged.photos || 0} foto${purged.photosFailed ? `, ${purged.photosFailed} foto gagal` : ""}.`, purged.photosFailed ? "amber" : "emerald");
  } catch (err) {
    toast("Perhatian: gagal terhubung ke server.", "rose");
  } finally {
    btn.disabled = false;
  }
}
async function saveSectionPin(sec, val) {
  const v = String(val || "").trim();
  const hadPin = !!data.pinSections[sec];
  if (!v && !hadPin) { renderKelola(); return; } // tidak ada perubahan
  if (!v && hadPin && !confirm(`Hapus PIN untuk bagian "${sec}"? Bagian ini akan bisa dibuka tanpa PIN.`)) {
    renderKelola();
    return;
  }
  if (v && v.length < 4) { alert("PIN bagian minimal 4 karakter. Dikosongkan = tidak diproteksi."); renderKelola(); return; }
  const meta = (data.sectionMeta && data.sectionMeta[sec]) || { sortOrder: 0 };
  const res = await gasPost("saveSection", { name: sec, pin: v, sortOrder: meta.sortOrder }, adminPw());
  if (!res.ok) { toast("Gagal menyimpan PIN: " + (res.error || ""), "rose"); return; }
  sessionStorage.removeItem("unlock_" + sec);
  sessionStorage.removeItem("pin_" + sec);
  await loadAll();
  renderKelola(); renderSectionTabs();
  toast(v ? `PIN ${sec} disimpan` : `PIN ${sec} dihapus`, "emerald");
}

/* ITEM FORM */
function openItemForm(sec, id) {
  if (!sec) sec = kelolaSection;
  if (!sec) { alert("Pilih bagian dulu."); return; }
  editingItemId = id || null;
  const modal = document.getElementById("itemModal");
  document.getElementById("modalTitle").textContent = id ? "Edit Item" : "Tambah Item";
  if (id) {
    const item = getItems(sec).find(i => i.id === id);
    if (!item) return;
    document.getElementById("modalLabel").value = item.label;
    const f = (item.floors && item.floors.length) ? item.floors : [1];
    document.getElementById("mL1").checked = f.includes(1);
    document.getElementById("mL2").checked = f.includes(2);
    document.getElementById("mL3").checked = f.includes(3);
  } else {
    document.getElementById("modalLabel").value = "";
    document.getElementById("mL1").checked = false;
    document.getElementById("mL2").checked = false;
    document.getElementById("mL3").checked = false;
  }
  modal.dataset.section = sec;
  modal.classList.remove("hidden");
  setTimeout(() => document.getElementById("modalLabel").focus(), 100);
}
function closeItemForm() {
  document.getElementById("itemModal").classList.add("hidden");
  editingItemId = null;
}
async function saveItem() {
  const modal = document.getElementById("itemModal");
  const sec = modal.dataset.section;
  const label = document.getElementById("modalLabel").value.trim();
  if (!label) { alert("Label item wajib diisi."); return; }
  const floors = [];
  if (document.getElementById("mL1").checked) floors.push(1);
  if (document.getElementById("mL2").checked) floors.push(2);
  if (document.getElementById("mL3").checked) floors.push(3);

  const payload = editingItemId
    ? { id: editingItemId, section: sec, label, floors, isNew: false }
    : { id: "it_" + Date.now() + "_" + Math.floor(Math.random() * 1000), section: sec, label, floors, isNew: true };

  const res = await gasPost("saveItem", payload, adminPw());
  if (!res.ok) { toast("Gagal menyimpan item: " + (res.error || ""), "rose"); return; }
  const wasEditing = !!editingItemId; // ambil dulu sebelum closeItemForm() mereset ke null
  closeItemForm();
  await loadAll();
  renderKelola(); renderAll();
  toast(wasEditing ? "Item diperbarui" : "Item ditambahkan", "emerald");
}
async function deleteItem(sec, id) {
  const item = getItems(sec).find(i => i.id === id);
  if (!item) return;
  if (!confirm(`Hapus item:\n"${item.label}"?\n\nRiwayat lama tidak terhapus.`)) return;
  const res = await gasPost("deleteItem", { id }, adminPw());
  if (!res.ok) { toast("Gagal menghapus item: " + (res.error || ""), "rose"); return; }
  await loadAll();
  renderKelola(); renderAll();
  toast("Item dihapus", "amber");
}
document.getElementById("itemModal").addEventListener("click", e => {
  if (e.target.id === "itemModal") closeItemForm();
});

