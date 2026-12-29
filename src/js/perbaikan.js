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
  const targetCount = Math.max(1, openNgOccurrencesFor_(log.section, Number(log.floor), item.id).length);
  document.getElementById("repairSubtitle").textContent = `${log.section} · Lantai ${log.floor} · ${targetCount > 1 ? `${targetCount} laporan dalam 1 temuan` : "1 laporan"}`;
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
  if (!requireOfficerForPhoto("repairOfficer")) { inputEl.value = ""; return; }
  repairUploading = true;
  const photoLabel = document.getElementById("btnRepairPhoto");
  if (photoLabel) photoLabel.classList.add("opacity-50", "pointer-events-none");
  try {
    const base64 = await compressImageToBase64(file, 1000, 0.7, document.getElementById("repairOfficer").value.trim(), [`Perbaikan · ${log.section} · Lantai ${log.floor}`, document.getElementById("repairItemLabel").textContent]);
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
  const logId = repairLogId;
  const itemId = repairItemId;
  const log = data.logs.find(l => l.id === logId);
  if (!log) { toast("Data cek tidak ditemukan.", "rose"); closeRepairForm(); return; }

  const officer = document.getElementById("repairOfficer").value.trim();
  if (!officer) { alert("Isi nama petugas perbaikan dulu."); document.getElementById("repairOfficer").focus(); return; }
  const note = document.getElementById("repairNote").value.trim();
  if (!note) { alert("Isi catatan perbaikan dulu."); document.getElementById("repairNote").focus(); return; }
  const time = wibLocalToIso(document.getElementById("repairTime").value);
  if (!time) { alert("Isi waktu perbaikan dulu."); document.getElementById("repairTime").focus(); return; }

  const refreshAfterRepair = () => {
    renderRiwayat();
    renderAll();
    if (!document.getElementById("view-ng").classList.contains("hidden")) renderNg();
    if (!document.getElementById("view-rekap").classList.contains("hidden")) renderRekap();
  };

  // Satu temuan bisa punya beberapa laporan NG terbuka (beda hari/petugas).
  // Simpan perbaikan yang sama ke semua laporan itu supaya temuan benar-benar tertutup.
  const targets = openNgOccurrencesFor_(log.section, Number(log.floor), itemId);
  if (!targets.length) {
    closeRepairForm();
    toast("Temuan NG ini sudah diperbaiki.", "amber");
    refreshAfterRepair();
    return;
  }

  const btn = document.getElementById("btnRepairSave");
  const label = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "Menyimpan..."; }
  const pin = sessionStorage.getItem("pin_" + log.section) || "";
  let okCount = 0;
  let failCount = 0;
  let lastError = "";
  let pinFailed = false;
  try {
    for (const target of targets) {
      try {
        const res = await gasPost("addRepair", {
          logId: target.logId,
          itemId: target.itemId || itemId,
          time: time,
          officer: officer,
          note: note,
          photo: repairPhoto,
          pin: pin,
        });
        if (res && res.ok) {
          applyRepairLocally_(res.result);
          okCount++;
          continue;
        }
        failCount++;
        lastError = (res && res.error) || "";
        if (/PIN bagian/i.test(lastError)) { pinFailed = true; break; }
      } catch (err) {
        failCount++;
        lastError = "Gagal terhubung ke server. Periksa koneksi internet.";
      }
    }
    if (pinFailed) failCount += Math.max(0, targets.length - okCount - failCount);
    if (okCount) refreshAfterRepair();
    if (pinFailed) {
      sessionStorage.removeItem("unlock_" + log.section);
      sessionStorage.removeItem("pin_" + log.section);
      closeRepairForm();
      toast(okCount ? `${okCount} laporan tersimpan. PIN bagian berubah, masukkan PIN lagi untuk sisanya.` : "PIN bagian berubah. Masukkan PIN lagi.", "amber");
      openRepairForm(logId, itemId);
      return;
    }
    if (!failCount) {
      closeRepairForm();
      toast(okCount > 1 ? `Perbaikan tercatat untuk ${okCount} laporan dalam 1 temuan.` : "Perbaikan tercatat.", "emerald");
      return;
    }
    if (okCount) {
      const remaining = openNgOccurrencesFor_(log.section, Number(log.floor), itemId).length;
      const subtitle = document.getElementById("repairSubtitle");
      if (subtitle) subtitle.textContent = `${log.section} · Lantai ${log.floor} · ${remaining} laporan tersisa`;
      toast(`${okCount} laporan tersimpan, ${failCount} gagal. Tekan Simpan Perbaikan lagi untuk mengulang sisanya.`, "amber");
    } else {
      toast(`Gagal menyimpan perbaikan${lastError ? `: ${lastError}` : "."}`, "rose");
    }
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
  return {
    officer,
    when: `${get("weekday")}, ${get("day")}-${get("month")}-${get("year")} · ${get("hour")}:${get("minute")}:${get("second")} WIB`,
  };
}
function fitStampText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(cut + "…").width > maxWidth) cut = cut.slice(0, -1);
  return cut.trimEnd() + "…";
}
function drawPhotoStamp(ctx, width, height, officerOverride, place) {
  const { officer, when } = photoStampLines(officerOverride);
  const base = Math.max(14, Math.round(Math.min(width / 40, height / 28)));
  const pad = Math.round(base * 0.9);
  const font = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  const rows = [
    { text: officer, size: Math.round(base * 1.25), weight: 700, color: "#ffffff" },
    { text: when, size: base, weight: 600, color: "#f1f5f9" },
    ...(place || []).filter(Boolean).map(text => ({ text, size: Math.round(base * 0.9), weight: 500, color: "#cbd5e1" })),
  ];
  const gap = Math.round(base * 0.3);
  const textH = rows.reduce((sum, row) => sum + row.size * 1.2, 0) + gap * (rows.length - 1);
  const bandH = textH + pad * 2;
  const top = height - bandH;
  const shade = ctx.createLinearGradient(0, top - pad, 0, height);
  shade.addColorStop(0, "rgba(15,23,42,0)");
  shade.addColorStop(0.3, "rgba(15,23,42,0.7)");
  shade.addColorStop(1, "rgba(15,23,42,0.88)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, top - pad, width, bandH + pad);
  const barW = Math.max(4, Math.round(base * 0.28));
  ctx.fillStyle = "#F52800";
  ctx.fillRect(pad, top + pad, barW, textH);
  const x = pad + barW + Math.round(base * 0.6);
  let y = top + pad;
  ctx.textBaseline = "top";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = Math.round(base * 0.25);
  rows.forEach(row => {
    ctx.font = `${row.weight} ${row.size}px ${font}`;
    ctx.fillStyle = row.color;
    ctx.fillText(fitStampText(ctx, row.text, width - x - pad), x, y);
    y += row.size * 1.2 + gap;
  });
  ctx.shadowBlur = 0;
}

// Kompres foto di browser dulu sebelum dikirim (hemat kuota & lebih cepat di sinyal
// gudang yang kadang kurang stabil), sekalian bubuhkan stempel hari/tanggal/jam/nama.
function compressImageToBase64(file, maxWidth, quality, officerOverride, place) {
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

        drawPhotoStamp(ctx, canvas.width, canvas.height, officerOverride, place);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl.split(",")[1]); // buang prefix "data:image/jpeg;base64,"
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

