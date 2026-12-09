/* ============ PENGATURAN AREA TIDAK DICEK ============ */
const DEFAULT_UNCHECKED_AREAS = "Kulkas, Modem WiFi, Monitor CCTV, Area Pak Aris";
let uncheckedAreas = DEFAULT_UNCHECKED_AREAS;

function uncheckedAreasText() {
  return uncheckedAreas.trim() || "-";
}
function syncUncheckedAreasInput() {
  const el = document.getElementById("uncheckedAreasInput");
  if (el && document.activeElement !== el) el.value = uncheckedAreas;
}
async function loadUncheckedAreas() {
  if (BACKEND !== "supabase") return;
  try {
    const res = await gasPost("getUncheckedAreas", {});
    if (res.ok && res.result && typeof res.result.value === "string") {
      uncheckedAreas = res.result.value;
      syncUncheckedAreasInput();
    }
  } catch (err) {
    // Diamkan; daftar bawaan tetap dipakai kalau server tidak bisa dihubungi.
  }
}
async function saveUncheckedAreasInput() {
  if (BACKEND !== "supabase") {
    toast("Pengaturan ini hanya tersedia untuk backend Supabase.", "amber");
    return;
  }
  const el = document.getElementById("uncheckedAreasInput");
  const value = el.value.replace(/\s+/g, " ").trim();
  if (value.length > 300) {
    toast("Daftar area maksimal 300 karakter.", "rose");
    el.focus();
    return;
  }
  const btn = document.getElementById("btnSaveUncheckedAreas");
  btn.disabled = true;
  try {
    const res = await gasPost("saveUncheckedAreas", { value }, adminPw());
    if (!res.ok) {
      toast("Gagal menyimpan area: " + (res.error || ""), "rose");
      return;
    }
    uncheckedAreas = res.result.value;
    el.value = uncheckedAreas;
    if (!document.getElementById("view-rekap").classList.contains("hidden")) renderRekap();
    toast("Area tidak dicek disimpan", "emerald");
  } catch (err) {
    toast("Perhatian: gagal terhubung ke server.", "rose");
  } finally {
    btn.disabled = false;
  }
}
