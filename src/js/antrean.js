/* ============ ANTREAN KIRIM ============ */
const OUTBOX_KEY = "cekarea_antrean_v1";
const pendingPhotoData = new Map();
let outbox = {};
let outboxChain = Promise.resolve();
let outboxTimer = null;

let photoDbPromise = null;
function photoDb() {
  photoDbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open("cekarea", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("foto");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return photoDbPromise;
}
async function photoStore(mode, run) {
  const db = await photoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("foto", mode);
    const req = run(tx.objectStore("foto"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
async function keepPhoto(photoKey, base64) {
  pendingPhotoData.set(photoKey, base64);
  await photoStore("readwrite", store => store.put(base64, photoKey))
    .catch(err => console.warn("Foto hanya tersimpan di memori:", err));
}
async function readPhoto(photoKey) {
  return pendingPhotoData.get(photoKey) || photoStore("readonly", store => store.get(photoKey)).catch(() => undefined);
}
async function forgetPhoto(photoKey) {
  pendingPhotoData.delete(photoKey);
  await photoStore("readwrite", store => store.delete(photoKey)).catch(() => {});
}
async function cleanUnusedPhotos() {
  const used = new Set([
    ...Object.values(data.drafts).flatMap(d => Object.values((d && d.photos) || {})),
    ...Object.values(outbox).map(entry => entry.photo),
  ].map(photo => photo && photo.pending).filter(Boolean));
  const keys = await photoStore("readonly", store => store.getAllKeys()).catch(() => []);
  for (const photoKey of keys) {
    if (!used.has(photoKey) && !pendingPhotoData.has(photoKey)) await forgetPhoto(photoKey);
  }
}
async function uploadPendingPhoto(photo, section, itemId) {
  if (!photo || !photo.pending) return photo;
  const base64 = await readPhoto(photo.pending);
  if (!base64) throw Object.assign(new Error("Foto tidak ditemukan di HP. Ambil foto lagi."), { photoMissing: true });
  const res = await gasPost("uploadPhoto", {
    filename: `item_${itemId}_${Date.now()}.jpg`,
    mimeType: "image/jpeg",
    base64,
    section,
    pin: sessionStorage.getItem("pin_" + section) || "",
  });
  if (!res.ok) throw Object.assign(new Error(res.error || "Gagal mengunggah foto."), { rejected: true });
  return { thumb: res.result.thumbUrl, view: res.result.viewUrl, fileId: res.result.fileId };
}

function loadOutbox() {
  try {
    outbox = JSON.parse(localStorage.getItem(OUTBOX_KEY)) || {};
  } catch (err) {
    console.warn("Antrean lokal rusak, diabaikan:", err);
    outbox = {};
  }
  Object.values(outbox).forEach(entry => { entry.tried = true; });
}
function saveOutbox() {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
  } catch (err) {
    console.warn("Gagal menyimpan antrean lokal:", err);
  }
}
function outboxKey(section, floor, day, id) {
  return `${dk(section, floor)}|${day}|${id}`;
}
function queuedIds(section, floor) {
  const today = todayStr();
  return new Set(Object.values(outbox)
    .filter(entry => entry.section === section && entry.floor === floor && entry.day === today)
    .map(entry => String(entry.id)));
}
function scheduleOutbox(delay = 0) {
  if (!Object.keys(outbox).length) return;
  clearTimeout(outboxTimer);
  outboxTimer = setTimeout(() => {
    outboxChain = outboxChain.then(flushOutbox).catch(err => console.error("Antrean gagal diproses:", err));
  }, delay);
}
function holdEntries(entries, reason) {
  entries.forEach(entry => { entry.tried = true; entry.reason = reason; });
  saveOutbox();
}
function dropEntries(entries) {
  entries.forEach(entry => { delete outbox[outboxKey(entry.section, entry.floor, entry.day, entry.id)]; });
  saveOutbox();
}
async function settleSavedEntries(entries) {
  let byOthers = 0;
  for (const entry of entries) {
    const log = data.logs.find(l => l && l.section === entry.section && Number(l.floor) === entry.floor
      && logDateStr(l.time) === entry.day && (l.items || []).some(it => it && String(it.id) === entry.id && it.val));
    if (!log) continue;
    const item = log.items.find(it => it && String(it.id) === entry.id);
    dropEntries([entry]);
    if (item.officer !== entry.officer) byOthers++;
    if (entry.resolveNg && item.val === "OK") {
      await resolveOldNgAfterSave_(entry.section, entry.floor, [item], log.id, entry.officer, sessionStorage.getItem("pin_" + entry.section) || "");
    }
  }
  if (byOthers) toast(`${byOthers} item di antrean sudah dicek petugas lain, hasil mereka yang dipakai.`, "amber");
}
function returnToDraft(entry) {
  dropEntries([entry]);
  const key = dk(entry.section, entry.floor);
  if (entry.day === todayStr()) {
    if (entry.section === currentSection && entry.floor === currentFloor && !editingLogId) {
      currentValues[entry.id] = "OK";
      if (entry.resolveNg) ngResolvePending.add(entry.id);
      persistDraft();
    } else {
      const draft = data.drafts[key] ||= { values: {}, photos: {} };
      (draft.values ||= {})[entry.id] = "OK";
      save();
    }
  }
  toast(`Foto "${entry.label}" tidak ditemukan di HP. Ambil foto lagi.`, "rose");
}
async function sendBatch(entries) {
  const { section, floor, area, officer } = entries[0];
  const pin = sessionStorage.getItem("pin_" + section) || "";
  const ready = [];
  try {
    for (const entry of entries) {
      const photoKey = entry.photo.pending;
      try {
        entry.photo = await uploadPendingPhoto(entry.photo, section, entry.id);
      } catch (err) {
        if (!err.photoMissing) throw err;
        returnToDraft(entry);
        continue;
      }
      saveOutbox();
      if (photoKey) await forgetPhoto(photoKey);
      ready.push(entry);
    }
    if (!ready.length) return;
    const snapshot = ready.map(entry => ({
      id: entry.id, label: entry.label, val: "OK", photo: entry.photo,
      area: entry.area, officer: entry.officer, note: "", time: entry.time,
    }));
    const res = await gasPost("addLog", {
      section, floor, area, officer, note: "", items: snapshot,
      hasIssue: false, ngCount: 0, ngItems: [], pin,
    });
    if (!res.ok) throw Object.assign(new Error(res.error || "Server menolak data."), { rejected: true });
    applySavedLogLocally_(res.result, { section, floor, area, officer, note: "" }, snapshot, false);
    const wasHeld = ready.some(entry => entry.tried);
    dropEntries(ready);
    if (wasHeld) toast(`${ready.length} item di antrean berhasil terkirim.`, "emerald");
    const toResolve = snapshot.filter((item, i) => ready[i].resolveNg);
    if (toResolve.length) await resolveOldNgAfterSave_(section, floor, toResolve, res.result.id, officer, pin);
  } catch (err) {
    const waiting = entries.filter(entry => outbox[outboxKey(entry.section, entry.floor, entry.day, entry.id)]);
    if (err.rejected && /sudah dicek hari ini/i.test(err.message) && waiting.every(entry => entry.tried)) {
      dropEntries(waiting);
      toast(`${section} L${floor} sudah lengkap dicek, ${waiting.length} item antrean tidak dikirim.`, "amber");
      return;
    }
    const firstFailure = waiting.some(entry => !entry.tried);
    if (/PIN bagian/i.test(err.message)) {
      sessionStorage.removeItem("unlock_" + section);
      sessionStorage.removeItem("pin_" + section);
      holdEntries(waiting, `Buka bagian ${section} dengan PIN untuk mengirim.`);
    } else {
      holdEntries(waiting, err.rejected ? err.message : "");
    }
    if (firstFailure) toast(`${waiting.length} item belum terkirim, tetapi aman di HP ini.`, "amber");
  }
}
function needsPin(entry) {
  return !!data.pinSections[entry.section] && !sessionStorage.getItem("pin_" + entry.section);
}
async function flushOutbox() {
  const locked = Object.values(outbox).filter(needsPin);
  locked.forEach(entry => holdEntries([entry], `Buka bagian ${entry.section} dengan PIN untuk mengirim.`));
  if (locked.length === Object.keys(outbox).length) { renderOutboxBar(); return; }
  const held = Object.values(outbox).filter(entry => entry.tried && !needsPin(entry));
  if (held.length) {
    if (!(await loadAll({ silent: true }))) {
      holdEntries(Object.values(outbox).filter(entry => !needsPin(entry)), "");
      renderOutboxBar();
      return;
    }
    await settleSavedEntries(held);
  }
  const batches = new Map();
  Object.values(outbox).filter(entry => !needsPin(entry)).forEach(entry => {
    const group = `${dk(entry.section, entry.floor)}|${entry.day}`;
    if (!batches.has(group)) batches.set(group, []);
    batches.get(group).push(entry);
  });
  for (const entries of batches.values()) await sendBatch(entries);
  renderAll();
  if (!document.getElementById("view-riwayat").classList.contains("hidden")) renderRiwayat();
  if (!document.getElementById("view-ng").classList.contains("hidden")) renderNg();
  if (!document.getElementById("view-rekap").classList.contains("hidden")) renderRekap();
}
function renderOutboxBar() {
  const el = document.getElementById("outboxBar");
  const held = Object.values(outbox).filter(entry => entry.tried);
  el.hidden = !held.length;
  if (!held.length) { morph(el, ""); return; }
  const reasons = [...new Set(held.map(entry => entry.reason).filter(Boolean))];
  morph(el, `
    <div class="bg-amber-50 border border-amber-300 rounded-xl p-3 flex items-center gap-3">
      <div class="flex-1 min-w-0">
        <div class="text-sm font-bold text-amber-900">${held.length} item tersimpan di HP, belum terkirim</div>
        <div class="text-xs text-amber-800 mt-0.5">${reasons.length ? reasons.map(esc).join("<br>") : "Dikirim otomatis saat sinyal kembali. Jangan hapus data browser."}</div>
      </div>
      <button type="button" onclick="scheduleOutbox()" class="shrink-0 h-10 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">Kirim sekarang</button>
    </div>`);
}
window.addEventListener("online", () => scheduleOutbox());
