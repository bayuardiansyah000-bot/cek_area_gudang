/* ============ AREA DROPDOWN ============ */
function populateAreaOptions() {
  const sel = document.getElementById("area");
  const current = sel.value;
  const names = sections();
  sel.innerHTML = `<option value="">Pilih bagian…</option>` +
    names.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  if (names.indexOf(current) !== -1) sel.value = current;
  else sel.value = "";
}

/* ============ CLOCK ============ */
let lastClockSub = "";
let lastOpsDay = todayStr();
function updateClock() {
  document.getElementById("clock").textContent = fmtTime(new Date()) + " WIB";
  const sub = document.getElementById("clockSub");
  if (!sub) return;
  const ops = todayStr();
  const nightShift = ops !== dateStrInTZ();
  const label = nightShift ? `Hari operasional · ${ops.split("-").reverse().join("/")}` : "Waktu setempat";
  if (label !== lastClockSub) {
    lastClockSub = label;
    sub.textContent = label;
    sub.classList.toggle("text-amber-600", nightShift);
    sub.classList.toggle("font-semibold", nightShift);
    sub.classList.toggle("text-slate-500", !nightShift);
  }
  if (ops !== lastOpsDay) {
    const prev = lastOpsDay;
    lastOpsDay = ops;
    const filterDate = document.getElementById("filterDate");
    const rekapDate = document.getElementById("rekapDate");
    if (filterDate && filterDate.value === prev) filterDate.value = ops;
    if (rekapDate && rekapDate.value === prev) rekapDate.value = ops;
    if (typeof refreshFromServer === "function") refreshFromServer({ silent: true });
    else renderAll();
  }
}
setInterval(updateClock, 1000);
updateClock();

/* ============ VIEW SWITCH (dengan guard admin) ============ */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function animateIn(el) {
  if (!el || reduceMotion.matches || !window.Motion) return;
  Motion.animate(el, { opacity: [0, 1], y: [8, 0] }, { duration: 0.22, ease: "easeOut" });
}
function doSwitchView(v) {
  ["cek","riwayat","ng","rekap","kelola","jadwal","panduan"].forEach(n => {
    document.getElementById("view-" + n).classList.toggle("hidden", n !== v);
    if (n === v) animateIn(document.getElementById("view-" + n));
    document.querySelectorAll(`[data-nav="${n}"]`).forEach(btn => {
      btn.classList.toggle("tab-active", n === v);
      btn.classList.toggle("nav-active", n === v);
      btn.classList.toggle("text-slate-500", n !== v);
    });
  });
  if (v === "riwayat") { expandedLogId = null; renderRiwayat(); }
  if (v === "ng") renderNg();
  if (v === "rekap") renderRekap();
  if (v === "kelola") renderKelola();
  if (v === "jadwal") { jadwalEditing = false; renderJadwal(); loadJadwal(); }
  sessionStorage.setItem("lastView", v);
  if (v !== "riwayat") renderSide();
  window.scrollTo({ top: 0 });
}
function askAdmin(title, onUnlocked) {
  if (isAdminUnlocked()) { onUnlocked(); return; }
  askPin(title, "Area admin. Masukkan password admin untuk melanjutkan.", async (input) => {
    let res;
    try {
      res = await gasPost("adminLogin", {}, input);
    } catch (err) {
      toast("Perhatian: gagal terhubung ke server.", "rose");
      return false;
    }
    if (!res.ok) {
      toast(res.error || "Gagal login admin.", "rose");
      return false;
    }
    if (res.result && (res.result.valid || res.result.ok)) {
      sessionStorage.setItem("adminUnlocked", "1");
      sessionStorage.setItem("adminPw", input);
      onUnlocked();
      return true;
    }
    return false;
  }, {
    label: "Password Admin",
    errorText: "Password admin salah, coba lagi.",
    placeholder: "Masukkan password admin",
    maxLength: 64,
    inputmode: "text"
  });
}
function switchView(v) {
  if (v === "kelola") { askAdmin("Kelola Checklist", () => doSwitchView("kelola")); return; }
  doSwitchView(v);
}

