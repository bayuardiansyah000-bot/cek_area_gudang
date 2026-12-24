/* ============ PATCH LOKAL SETELAH SIMPAN ============ */
function itemAfterSave_(it, old) {
  const repairs = old && Array.isArray(old.repairs) ? old.repairs.slice() : [];
  return {
    id: it.id,
    label: it.label,
    val: it.val,
    photo: it.photo || null,
    area: it.area || "",
    officer: it.officer || "",
    note: it.note !== undefined && it.note !== null ? it.note : "",
    time: it.time || "",
    repairs: repairs,
    repairCount: repairs.length,
    lastRepairAt: repairs.length ? repairs[repairs.length - 1].time : "",
    repairStatus: repairs.length ? "SELESAI" : (it.val === "NG" ? "OPEN" : "")
  };
}
function recomputeLogFlags_(log) {
  const items = log.items || [];
  const ng = items.filter(it => it && it.val === "NG");
  log.hasIssue = ng.length > 0;
  log.ngCount = ng.length;
  log.ngItems = ng.map(it => it.label);
}
function sortLogs_() {
  data.logs.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
}
function applySavedLogLocally_(result, payload, snapshot, wasRevision) {
  if (!result || !result.id) return;
  let log = data.logs.find(l => l.id === result.id);
  if (wasRevision) {
    if (!log) return;
    const oldById = {};
    (log.items || []).forEach(it => { oldById[String(it.id)] = it; });
    log.items = snapshot.map(it => itemAfterSave_(it, oldById[String(it.id)]));
    const first = log.items[0] || {};
    log.area = first.area || payload.area;
    log.officer = first.officer || payload.officer;
    log.note = first.note || "";
    log.revisedBy = payload.officer;
    log.revisedAt = result.revisedAt || new Date().toISOString();
    log.revisionCount = (Number(log.revisionCount) || 0) + 1;
  } else {
    if (!log) {
      log = {
        id: result.id,
        section: payload.section,
        floor: Number(payload.floor),
        area: payload.area,
        officer: payload.officer,
        note: payload.note || "",
        items: [],
        time: result.time || new Date().toISOString(),
        revisedAt: null,
        revisionCount: 0
      };
      data.logs.push(log);
    }
    const oldById = {};
    (log.items || []).forEach(it => { oldById[String(it.id)] = it; });
    const order = [];
    (log.items || []).forEach(it => { if (order.indexOf(String(it.id)) === -1) order.push(String(it.id)); });
    snapshot.forEach(it => { if (order.indexOf(String(it.id)) === -1) order.push(String(it.id)); });
    log.items = order.map(id => {
      const snap = snapshot.find(it => String(it.id) === id);
      return snap ? itemAfterSave_(snap, oldById[id]) : oldById[id];
    }).filter(Boolean);
    log.area = payload.area || log.area;
    log.officer = payload.officer || log.officer;
    log.note = payload.note || log.note;
    log.time = result.time || log.time;
  }
  recomputeLogFlags_(log);
  sortLogs_();
}
function applyRepairLocally_(repair) {
  if (!repair) return;
  const log = data.logs.find(l => l.id === repair.logId);
  if (!log) return;
  const item = (log.items || []).find(it => String(it.id) === String(repair.itemId));
  if (!item) return;
  if (!Array.isArray(item.repairs)) item.repairs = [];
  item.repairs.push(repair);
  item.repairCount = item.repairs.length;
  item.lastRepairAt = repair.time || "";
  item.repairStatus = "SELESAI";
  if (!repair.logOkId) {
    const nextOk = data.logs
      .filter(l => l && l.section === log.section && Number(l.floor) === Number(log.floor) && String(l.time) > String(log.time))
      .filter(l => (l.items || []).some(it => String(it.id) === String(item.id) && it.val === "OK"))
      .sort((a, b) => String(a.time).localeCompare(String(b.time)))[0];
    if (nextOk) repair.logOkId = nextOk.id;
  }
}

/* ============ SUBMIT ============ */
async function uploadDraftPhotos(keys) {
  const btn = document.getElementById("btnSubmit");
  const section = currentSection;
  const floor = currentFloor;
  const values = currentValues;
  const photos = currentPhotos;
  let sending = "";
  btn.disabled = true;
  try {
    for (const key of keys) {
      const photo = photos[key];
      if (!photo || !photo.pending) continue;
      sending = key;
      const uploaded = await uploadPendingPhoto(photo, section, key);
      if (currentPhotos !== photos || photos[key] !== photo) {
        toast("Isian berubah saat foto dikirim. Tekan Simpan lagi.", "amber");
        return false;
      }
      photos[key] = uploaded;
      persistDraft();
      await forgetPhoto(photo.pending);
    }
    return currentSection === section && currentFloor === floor && currentValues === values;
  } catch (err) {
    if (err.photoMissing) {
      delete photos[sending];
      if (currentPhotos === photos) persistDraft();
      renderItems();
      toast(err.message, "rose");
    } else if (/PIN bagian/i.test(err.message)) {
      sessionStorage.removeItem("unlock_" + section);
      sessionStorage.removeItem("pin_" + section);
      toast("PIN bagian berubah. Masukkan PIN lagi.", "amber");
      if (currentSection === section) selectSection(section);
    } else {
      toast(err.rejected
        ? "Gagal unggah foto: " + err.message
        : "Belum terkirim karena sinyal. Isian dan foto aman di HP, tekan Simpan lagi nanti.", "rose");
    }
    return false;
  } finally {
    btn.disabled = false;
  }
}
async function submit() {
  const items = floorItems(currentSection, currentFloor);
  if (items.length === 0) { alert("Tidak ada item."); return; }
  const revisingLog = editingLogId ? data.logs.find(l => l.id === editingLogId) : null;
  const revisionIds = revisingLog
    ? new Set((revisingLog.items || []).filter(it => it && it.id).map(it => String(it.id)))
    : new Set();
  const savedIds = editingLogId ? new Set() : todayFilledIds(currentSection, currentFloor);
  const queued = editingLogId ? new Set() : queuedIds(currentSection, currentFloor);
  const pendingItems = items.filter(i => !savedIds.has(String(i.id)) && !queued.has(String(i.id)));
  const activeKeys = editingLogId
    ? items.filter(i => revisionIds.has(String(i.id))).map(i => i.id)
    : pendingItems.filter(i => currentValues[i.id]).map(i => i.id);

  if (editingLogId) {
    const missing = activeKeys.filter(k => !currentValues[k]);
    if (missing.length) { alert(`Masih ada ${missing.length} item belum diisi.`); return; }
  } else {
    if (!pendingItems.length) {
      alert("Semua item sudah tersimpan. Gunakan tab Riwayat → buka detail cek → tombol pensil pada item yang mau diubah.");
      return;
    }
    if (!activeKeys.length) { alert("Isi minimal satu item dulu."); return; }
  }
  const area = document.getElementById("area").value.trim();
  if (!area) { alert("Isi area kerja dulu."); document.getElementById("area").focus(); return; }
  const officer = document.getElementById("officer").value.trim();
  if (!officer) { alert("Isi nama petugas dulu."); document.getElementById("officer").focus(); return; }
  const note = document.getElementById("note").value.trim();
  const ngKeys = activeKeys.filter(k => currentValues[k] === "NG");
  const hasIssue = ngKeys.length > 0;
  if (hasIssue && !note) {
    alert("Ada temuan NG — tolong isi catatan temuan.");
    document.getElementById("note").focus(); return;
  }
  const withoutPhoto = activeKeys.filter(k => !(currentPhotos[k] && currentPhotos[k].thumb) && (currentValues[k] === "NG" || !editingLogId));
  if (withoutPhoto.length) {
    alert(`Ada ${withoutPhoto.length} item yang belum dilampiri foto. Foto wajib untuk setiap item OK dan NG.`);
    return;
  }
  if (uploadingPhotoKey) {
    alert("Masih ada foto yang sedang diproses, tunggu sebentar.");
    return;
  }

  const key = dk(currentSection, currentFloor);

  if (!editingLogId && getDoneToday().has(key)) {
    alert(`${currentSection} Lantai ${currentFloor} sudah dicek hari ini.\n\nGunakan tab Riwayat → buka detail cek → tombol pensil pada item yang mau diubah, bukan mengisi ulang dari nol.`);
    return;
  }

  if (!(await uploadDraftPhotos(activeKeys))) return;

  const snapshotItems = items.filter(i => activeKeys.indexOf(i.id) !== -1);
  const submittedAt = new Date().toISOString();
  const originalItems = editingLogId ? ((data.logs.find(l => l.id === editingLogId) || {}).items || []) : [];
  const snapshot = snapshotItems.map(i => {
    const row = {
      id: i.id, label: i.label, val: currentValues[i.id],
      photo: currentPhotos[i.id] ? {
        thumb: currentPhotos[i.id].thumb,
        view: currentPhotos[i.id].view,
        fileId: currentPhotos[i.id].fileId || ""
      } : null,
    };
    const before = originalItems.find(it => String(it.id) === String(i.id));
    const unchanged = before && before.val === row.val && ((before.photo && before.photo.thumb) || "") === ((row.photo && row.photo.thumb) || "");
    return Object.assign(row, unchanged
      ? { area: before.area, officer: before.officer, note: before.note, time: before.time }
      : { area, officer, note, time: submittedAt });
  });
  const ngItems = snapshot.filter(i => i.val === "NG").map(i => i.label);

  if (editingLogId) {
    const log = data.logs.find(l => l.id === editingLogId);
    if (!log) { editingLogId = null; return; }
    if (!confirm(`Update revisi ${log.section} L${log.floor} — ${area}?`)) return;
  }

  const btn = document.getElementById("btnSubmit");
  const wasRevision = !!editingLogId;
  btn.disabled = true;
  try {
    let res;
    const sectionPin = sessionStorage.getItem("pin_" + currentSection) || "";
    if (wasRevision) {
      res = await gasPost("updateLog", {
        id: editingLogId, area, officer, note, items: snapshot,
        hasIssue, ngCount: ngKeys.length, ngItems, pin: sectionPin
      });
    } else {
      res = await gasPost("addLog", {
        section: currentSection, floor: currentFloor, area, officer, note,
        items: snapshot, hasIssue, ngCount: ngKeys.length, ngItems, pin: sectionPin
      });
    }
    if (!res.ok) {
      const msg = res.error || "";
      if (/PIN bagian/i.test(msg)) {
        sessionStorage.removeItem("unlock_" + currentSection);
        sessionStorage.removeItem("pin_" + currentSection);
        toast("PIN bagian berubah. Masukkan PIN lagi.", "amber");
        selectSection(currentSection);
      } else {
        toast("Gagal menyimpan: " + msg, "rose");
      }
      return;
    }

    editingLogId = null;
    if (wasRevision) {
      currentValues = {}; currentPhotos = {};
    } else {
      activeKeys.forEach(k => { delete currentValues[k]; delete currentPhotos[k]; });
    }
    document.getElementById("area").value = "";
    document.getElementById("note").value = "";
    document.getElementById("officer").value = "";
    if (wasRevision) delete data.drafts[key];
    else persistDraft();
    save();

    // Patch data lokal supaya toast dan daftar item langsung berubah tanpa
    // menunggu round-trip loadAll() ke server. Polling meta akan menyamakan
    // dengan data server beberapa saat kemudian.
    applySavedLogLocally_(
      res.result,
      wasRevision ? { area, officer, note } : { section: currentSection, floor: currentFloor, area, officer, note },
      snapshot,
      wasRevision
    );
    renderAll();

    if (wasRevision) {
      toast("Revisi berhasil disimpan", "emerald");
    } else {
      const remaining = pendingItems.length - activeKeys.length;
      toast(remaining > 0
        ? `${currentSection} L${currentFloor} — ${activeKeys.length} item tersimpan. Sisa ${remaining} item.`
        : `${currentSection} L${currentFloor} selesai.`, "emerald");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    toast("Belum terkirim karena sinyal. Isian dan foto aman di HP, tekan Simpan lagi nanti.", "rose");
  } finally {
    btn.disabled = false;
  }
}
function resetSection() {
  if (editingLogId) {
    if (!confirm("Reset akan membatalkan revisi. Lanjutkan?")) return;
    editingLogId = null;
    ngResolvePending.clear();
    delete data.drafts[dk(currentSection, currentFloor)];
    currentValues = {}; currentPhotos = {};
    document.getElementById("area").value = ""; document.getElementById("note").value = ""; document.getElementById("officer").value = "";
    save(); renderAll(); toast("Revisi dibatalkan", "amber"); return;
  }
  const key = dk(currentSection, currentFloor);
  const d = data.drafts[key];
  const hasDraft = d && (
    Object.keys(d.values || {}).length > 0 ||
    Object.keys(d.photos || {}).length > 0 ||
    d.area || d.note || d.officer
  );
  if (!hasDraft) { toast("Tidak ada isian untuk direset", "amber"); return; }
  if (!confirm(`Reset isian ${currentSection} Lantai ${currentFloor}?`)) return;
  delete data.drafts[key];
  ngResolvePending.clear();
  currentValues = {}; currentPhotos = {};
  document.getElementById("area").value = ""; document.getElementById("note").value = ""; document.getElementById("officer").value = "";
  save(); renderAll(); toast("Isian berhasil direset", "emerald");
}

function toast(msg, color = "emerald") {
  const colors = { emerald: "bg-emerald-600", amber: "bg-amber-500", rose: "bg-rose-600", blue: "bg-blue-600" };
  const t = document.createElement("div");
  t.textContent = msg;
  t.setAttribute("role", "status");
  t.className = `fixed top-20 inset-x-0 mx-auto w-fit ${colors[color]} text-white text-sm px-5 py-2.5 rounded-xl shadow-lg z-[70] max-w-[90%] text-center`;
  document.body.appendChild(t);
  animateIn(t);
  setTimeout(async () => {
    if (!reduceMotion.matches && window.Motion) await Motion.animate(t, { opacity: 0, y: -8 }, { duration: 0.2 }).finished;
    t.remove();
  }, 2600);
}

