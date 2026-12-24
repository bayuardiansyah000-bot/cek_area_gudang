/* ============ FOTO PER ITEM ============ */
function openPhotoUrl(url) {
  if (!url) return;
  const w = window.open(url, "_blank");
  if (w) w.opener = null;
}

function photoButton(key) {
  const photo = currentPhotos[key];
  const isUploading = uploadingPhotoKey === key;

  if (isUploading) {
    return `<span class="w-10 h-10 grid place-items-center shrink-0" role="status" aria-label="Memproses foto"><span class="w-4 h-4 rounded-full border-2 border-slate-300 border-t-slate-800 animate-spin"></span></span>`;
  }
  if (photo && photo.thumb) {
    return `
      <span class="relative shrink-0">
        <img src="${esc(photo.thumb)}" data-url="${esc(photo.view)}" onclick="openPhotoUrl(this.dataset.url)"
             onerror="this.remove()" alt="Foto item"
             class="w-10 h-10 rounded-lg object-cover border border-emerald-500 cursor-pointer" title="Lihat foto">
        <button data-key="${esc(key)}" onclick="removePhoto(this.dataset.key)" aria-label="Hapus foto"
                class="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-900 text-white grid place-items-center"
                title="Hapus foto"><svg viewBox="0 0 24 24" class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </span>`;
  }
  return `
    <label onclick="return requireOfficerForPhoto('officer')" class="w-10 h-10 rounded-lg border grid place-items-center cursor-pointer shrink-0 ${currentValues[key] ? "border-rose-500 text-rose-600 bg-rose-50 ring-2 ring-rose-300 animate-pulse" : "border-slate-300 text-slate-500 hover:bg-slate-50"}" title="Tambah foto" aria-label="Tambah foto">
      <svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
      <input type="file" accept="image/*" capture="environment" class="hidden"
             onchange="handlePhotoFile('${esc(key)}', this)">
    </label>`;
}

function removePhoto(key) {
  delete currentPhotos[key];
  persistDraft();
  renderItems();
}

function requireOfficerForPhoto(inputId) {
  const el = document.getElementById(inputId);
  if (el && el.value.trim()) return true;
  toast("Isi Nama Petugas dulu sebelum mengambil foto. Nama ikut tercetak di foto.", "amber");
  if (el) el.focus();
  return false;
}

async function handlePhotoFile(key, inputEl) {
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;
  if (!requireOfficerForPhoto("officer")) { inputEl.value = ""; return; }
  const section = currentSection;
  const floor = currentFloor;
  const item = floorItems(section, floor).find(it => String(it.id) === String(key));
  uploadingPhotoKey = key;
  renderItems();
  try {
    const base64 = await compressImageToBase64(file, 1000, 0.7, "", [`${section} · Lantai ${floor}`, item ? item.label : ""]);
    const photoKey = `${dk(section, floor)}|${key}|${Date.now()}`;
    const photo = { thumb: await smallThumb(base64), view: "", fileId: "", pending: photoKey };
    await keepPhoto(photoKey, base64);
    if (section === currentSection && floor === currentFloor) {
      currentPhotos[key] = photo;
      persistDraft();
    } else {
      const draft = data.drafts[dk(section, floor)] ||= { values: {}, photos: {} };
      (draft.photos ||= {})[key] = photo;
      save();
    }
    toast("Foto terlampir", "emerald");
  } catch (err) {
    toast("Foto gagal diproses. Ambil foto lagi.", "rose");
  } finally {
    uploadingPhotoKey = null;
    inputEl.value = "";
    renderItems();
    if (currentValues[key] === "OK" && currentPhotos[key] && !editingLogId) queueAutoSave(key);
  }
}
async function smallThumb(base64) {
  const img = new Image();
  img.src = "data:image/jpeg;base64," + base64;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = Math.round(120 * img.height / img.width);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.6);
}
