/* ============ CATAT PERBAIKAN NG ============ */
function wibInputValue(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  const get = t => (parts.find(p => p.type === t) || {}).value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
function wibLocalToIso(value) {
  if (!value) return "";
  const d = new Date(value + ":00+07:00");
  return isNaN(d.getTime()) ? "" : d.toISOString();
}
function renderRepairPhotoPreview() {
  const el = document.getElementById("repairPhotoPreview");
  if (!el) return;
  if (!repairPhoto || !repairPhoto.thumb) {
    el.innerHTML = `<span class="text-[11px] text-slate-400">Belum ada foto.</span>`;
    return;
  }
  el.innerHTML = `
    <div class="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
      <img src="${esc(repairPhoto.thumb)}" class="w-14 h-14 rounded object-cover border border-slate-300" alt="Foto perbaikan" />
      <div class="flex-1 min-w-0">
        <div class="text-[11px] font-semibold text-emerald-700">Foto siap disimpan</div>
        <button onclick="removeRepairPhoto()" class="text-[11px] text-rose-600 font-semibold mt-1">Hapus foto</button>
      </div>
    </div>`;
}
function openRepairForm(logId, itemId) {
  const log = data.logs.find(l => l.id === logId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); return; }
  const item = (log.items || []).find(it => String(it.id) === String(itemId));
  if (!item || item.val !== "NG") { toast("Catatan perbaikan hanya untuk item NG.", "rose"); return; }
  if (data.pinSections[log.section] && !isSectionUnlocked(log.section)) {
    askPin(`Bagian: ${log.section}`, "Masukkan PIN bagian untuk mencatat perbaikan.", async (input) => {
      if (await verifySectionPin(log.section, input)) {
        doOpenRepairForm(log, item);
        return true;
      }
      return false;
    }, { maxLength: 8, inputmode: "numeric" });
    return;
  }
  doOpenRepairForm(log, item);
}
function doOpenRepairForm(log, item) {
  repairLogId = log.id;
  repairItemId = item.id;
  repairPhoto = null;
  repairUploading = false;
  document.getElementById("repairSubtitle").textContent = `${log.section} · Lantai ${log.floor} · ${log.area || "-"}`;
  document.getElementById("repairItemLabel").textContent = item.label || item.id;
  document.getElementById("repairItemNote").textContent = item.note ? `Catatan temuan: "${item.note}"` : "Tidak ada catatan temuan.";
  document.getElementById("repairOfficer").value = "";
  document.getElementById("repairTime").value = wibInputValue();
  document.getElementById("repairNote").value = "";
  const photoLabel = document.getElementById("btnRepairPhoto");
  if (photoLabel) photoLabel.classList.remove("opacity-50", "pointer-events-none");
  renderRepairPhotoPreview();
  document.getElementById("repairModal").classList.remove("hidden");
  setTimeout(() => document.getElementById("repairOfficer").focus(), 100);
}
function closeRepairForm() {
  document.getElementById("repairModal").classList.add("hidden");
  repairLogId = null;
  repairItemId = null;
  repairPhoto = null;
  repairUploading = false;
}
function removeRepairPhoto() {
  repairPhoto = null;
  renderRepairPhotoPreview();
}
async function handleRepairPhotoFile(inputEl) {
  const file = inputEl.files && inputEl.files[0];
  if (!file || !repairLogId) return;
  const log = data.logs.find(l => l.id === repairLogId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); return; }
  repairUploading = true;
  const photoLabel = document.getElementById("btnRepairPhoto");
  if (photoLabel) photoLabel.classList.add("opacity-50", "pointer-events-none");
  try {
    const base64 = await compressImageToBase64(file, 1000, 0.7, document.getElementById("repairOfficer").value.trim());
    const res = await gasPost("uploadPhoto", {
      filename: `perbaikan_${repairItemId}_${Date.now()}.jpg`,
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
      } else {
        toast("Gagal unggah foto perbaikan: " + msg, "rose");
      }
      return;
    }
    repairPhoto = { thumb: res.result.thumbUrl, view: res.result.viewUrl, fileId: res.result.fileId };
    renderRepairPhotoPreview();
    toast("Foto perbaikan terlampir", "emerald");
  } catch (err) {
    toast("Perhatian: gagal mengunggah foto. Periksa koneksi internet.", "rose");
  } finally {
    repairUploading = false;
    if (photoLabel) photoLabel.classList.remove("opacity-50", "pointer-events-none");
    inputEl.value = "";
  }
}
async function saveRepair() {
  if (!repairLogId || !repairItemId) return;
  if (repairUploading) { alert("Foto perbaikan masih diunggah. Tunggu sebentar."); return; }
  const log = data.logs.find(l => l.id === repairLogId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); closeRepairForm(); return; }

  const officer = document.getElementById("repairOfficer").value.trim();
  if (!officer) { alert("Isi nama petugas perbaikan dulu."); document.getElementById("repairOfficer").focus(); return; }
  const note = document.getElementById("repairNote").value.trim();
  if (!note) { alert("Isi catatan perbaikan dulu."); document.getElementById("repairNote").focus(); return; }
  const time = wibLocalToIso(document.getElementById("repairTime").value);
  if (!time) { alert("Isi waktu perbaikan dulu."); document.getElementById("repairTime").focus(); return; }

  const logId = repairLogId;
  const itemId = repairItemId;
  const btn = document.getElementById("btnRepairSave");
  const label = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "Menyimpan..."; }
  try {
    const res = await gasPost("addRepair", {
      logId: logId,
      itemId: itemId,
      time: time,
      officer: officer,
      note: note,
      photo: repairPhoto,
      pin: sessionStorage.getItem("pin_" + log.section) || "",
    });
    if (!res.ok) {
      const msg = res.error || "";
      if (/PIN bagian/i.test(msg)) {
        sessionStorage.removeItem("unlock_" + log.section);
        sessionStorage.removeItem("pin_" + log.section);
        toast("PIN bagian berubah. Masukkan PIN lagi.", "amber");
        closeRepairForm();
        openRepairForm(logId, itemId);
      } else {
        toast("Gagal menyimpan perbaikan: " + msg, "rose");
      }
      return;
    }
    closeRepairForm();
    applyRepairLocally_(res.result);
    toast("Perbaikan tercatat.", "emerald");
    renderRiwayat();
    renderAll();
    if (!document.getElementById("view-rekap").classList.contains("hidden")) renderRekap();
  } catch (err) {
    toast("Perhatian: gagal menyimpan perbaikan. Periksa koneksi internet.", "rose");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

function photoStampLines(officerOverride) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: APP_TZ, weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(now);
  const get = t => (parts.find(p => p.type === t) || {}).value || "";
  const officer = String(officerOverride || (document.getElementById("officer") || {}).value || "").trim() || "(nama belum diisi)";
  return [
    `${get("weekday")}, ${get("day")}-${get("month")}-${get("year")}  ${get("hour")}:${get("minute")}:${get("second")}`,
    `Oleh: ${officer}`
  ];
}

// Kompres foto di browser dulu sebelum dikirim (hemat kuota & lebih cepat di sinyal
// gudang yang kadang kurang stabil), sekalian bubuhkan stempel hari/tanggal/jam/nama.
function compressImageToBase64(file, maxWidth, quality, officerOverride) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Stempel di pojok kanan bawah
        const lines = photoStampLines(officerOverride);
        const fontSize = Math.max(13, Math.round(canvas.width / 38));
        const lineHeight = fontSize * 14 / 10;
        ctx.font = `bold ${fontSize}px sans-serif`;
        const textWidth = Math.max(...lines.map(l => ctx.measureText(l).width));
        const paddingX = 10, paddingY = 8;
        const boxW = textWidth + paddingX * 2;
        const boxH = lines.length * lineHeight + paddingY * 2;
        const boxX = canvas.width - boxW - 10;
        const boxY = canvas.height - boxH - 10;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.fillStyle = "#ffffff";
        ctx.textBaseline = "top";
        lines.forEach((line, i) => {
          ctx.fillText(line, boxX + paddingX, boxY + paddingY + i * lineHeight);
        });

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl.split(",")[1]); // buang prefix "data:image/jpeg;base64,"
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

