/* ============ AUTH HELPERS ============ */
function isAdminUnlocked() { return sessionStorage.getItem("adminUnlocked") === "1"; }
function isSectionUnlocked(sec) { return sessionStorage.getItem("unlock_" + sec) === "1"; }

async function verifySectionPin(section, pin) {
  let res;
  try {
    res = await gasPost("verifySectionPin", { section, pin });
  } catch (err) {
    toast("Perhatian: gagal memverifikasi PIN. Periksa koneksi internet.", "rose");
    return false;
  }
  if (!res.ok) {
    toast(res.error || "Gagal memverifikasi PIN.", "rose");
    return false;
  }
  if (res.result && res.result.valid) {
    sessionStorage.setItem("unlock_" + section, "1");
    sessionStorage.setItem("pin_" + section, pin);
    scheduleOutbox();
    return true;
  }
  return false;
}

function askPin(title, subtitle, validator, opts = {}) {
  document.getElementById("pinBadge").textContent = opts.label || "PIN";
  document.getElementById("pinTitle").textContent = title;
  document.getElementById("pinSubtitle").textContent = subtitle;
  document.getElementById("pinError").textContent = opts.errorText || "PIN salah, coba lagi.";
  const input = document.getElementById("pinInput");
  input.maxLength = opts.maxLength || 8;
  input.inputMode = opts.inputmode || "numeric";
  input.placeholder = opts.placeholder || "••••";
  input.value = "";
  document.getElementById("pinError").classList.add("hidden");
  document.getElementById("pinModal").classList.remove("hidden");
  setTimeout(() => input.focus(), 80);
  pinCallback = validator;
}
function closePin() {
  document.getElementById("pinModal").classList.add("hidden");
  document.getElementById("pinInput").value = "";
  document.getElementById("pinError").classList.add("hidden");
  pinCallback = null;
}
let pinBusy = false;
async function submitPin() {
  if (!pinCallback) { closePin(); return; }
  if (pinBusy) return;
  pinBusy = true;
  const inputEl = document.getElementById("pinInput");
  try {
    const ok = await pinCallback(inputEl.value);
    if (ok === false) {
      document.getElementById("pinError").classList.remove("hidden");
      inputEl.value = "";
      inputEl.focus();
      return;
    }
    closePin();
  } catch (err) {
    document.getElementById("pinError").classList.remove("hidden");
  } finally {
    pinBusy = false;
  }
}
document.getElementById("pinModal").addEventListener("click", e => {
  if (e.target.id === "pinModal") closePin();
});

function lockAll() {
  sessionStorage.removeItem("adminUnlocked");
  sessionStorage.removeItem("adminPw");
  jadwalEditing = false;
  Object.keys(data.checklists || {}).forEach(s => {
    sessionStorage.removeItem("unlock_" + s);
    sessionStorage.removeItem("pin_" + s);
  });
  doSwitchView("cek");
  toast("Semua terkunci", "amber");
}

