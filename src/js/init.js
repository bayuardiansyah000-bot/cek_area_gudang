/* ============ RENDER ALL ============ */
function renderAll() {
  renderSectionTabs();
  renderFloorTabs();
  renderPending();
  renderSide();
  renderSummary();
  renderOutboxBar();
  renderItems();
  renderRevisionBanner();
  populateAreaOptions();
  sessionStorage.setItem("lastSection", currentSection);
  sessionStorage.setItem("lastFloor", currentFloor);
}
history.scrollRestoration = "manual";

/* ============ INIT & POLLING ============ */
document.getElementById("filterDate").addEventListener("change", () => { expandedLogId = null; renderRiwayat(); });
document.getElementById("filterDate").value = todayStr();
document.getElementById("rekapDate").value = todayStr();

let lastMetaSig = "";
let lastFullRefresh = 0;
let metaSupported = true;
const META_POLL_MS = 20 * 1000;
const FULL_REFRESH_MS = 5 * 60 * 1000;

function metaSignature(meta) {
  if (!meta) return "";
  return [
    meta.logCount, meta.lastLogTime, meta.sectionCount, meta.itemCount,
    meta.repairCount, meta.lastRepairTime, meta.sectionsStamp, meta.itemsStamp
  ].join("|");
}

async function refreshFromServer(opts = {}) {
  const ok = await loadAll(opts);
  if (!ok) return false;
  await loadUncheckedAreas();

  renderPending();
  renderSide();
  if (!document.getElementById("view-cek").classList.contains("hidden")) {
    renderAll();
  }
  if (!document.getElementById("view-riwayat").classList.contains("hidden")) {
    renderRiwayat();
  }
  if (!document.getElementById("view-ng").classList.contains("hidden")) {
    renderNg();
  }
  if (!document.getElementById("view-rekap").classList.contains("hidden")) {
    renderRekap();
  }
  const kelolaView = document.getElementById("view-kelola");
  if (!kelolaView.classList.contains("hidden") && !kelolaView.contains(document.activeElement)) {
    renderKelola();
  }
  loadJadwal();
  lastFullRefresh = Date.now();
  return true;
}

async function primeMeta() {
  try {
    const json = await gasGetMeta();
    if (json && json.ok && json.meta) {
      lastMetaSig = metaSignature(json.meta);
    } else {
      metaSupported = false;
    }
  } catch (err) {
    // diamkan; polling akan mencoba lagi
  }
}

async function pollMeta() {
  if (document.hidden) return;

  // Backend lama tidak punya endpoint meta: cukup full refresh tiap 5 menit.
  if (!metaSupported) {
    if (Date.now() - lastFullRefresh > FULL_REFRESH_MS) {
      await refreshFromServer({ silent: true });
    }
    return;
  }

  try {
    const json = await gasGetMeta();
    if (!json || !json.ok) return;
    scheduleOutbox();

    if (!json.meta) {
      metaSupported = false;
      if (Date.now() - lastFullRefresh > FULL_REFRESH_MS) {
        await refreshFromServer({ silent: true });
      }
      return;
    }

    const sig = metaSignature(json.meta);
    if (sig !== lastMetaSig) {
      lastMetaSig = sig;
      await refreshFromServer({ silent: true });
    } else if (Date.now() - lastFullRefresh > FULL_REFRESH_MS) {
      await refreshFromServer({ silent: true });
    }
  } catch (err) {
    // jangan spam toast saat polling
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) pollMeta();
});

(async function init() {
  loadLocalDrafts();
  loadOutbox();
  cleanUnusedPhotos();
  await loadAll();
  await loadUncheckedAreas();
  lastFullRefresh = Date.now();

  const lastSection = sessionStorage.getItem("lastSection");
  if (data.checklists[lastSection]) {
    currentSection = lastSection;
    currentFloor = Number(sessionStorage.getItem("lastFloor")) || 1;
  }
  if (sections().length && (!data.checklists[currentSection] || isSectionOff(currentSection, todayStr()))) {
    currentSection = sections().find(name => !isSectionOff(name, todayStr())) || sections()[0];
  }
  const ff = floorsForSection(currentSection);
  if (!ff.includes(currentFloor)) currentFloor = ff[0] || 1;
  loadDraft();
  renderAll();
  const lastView = sessionStorage.getItem("lastView");
  if (["riwayat", "ng", "rekap", "kelola", "jadwal", "panduan"].includes(lastView)) switchView(lastView);

  if (!sessionStorage.getItem("welcomed")) {
    sessionStorage.setItem("welcomed", "1");
    setTimeout(() => {
      const pending = getPendingToday();
      if (pending.length > 0) toast(`${pending.length} cek belum selesai hari ini`, "amber");
    }, 800);
  }

  loadJadwal();
  scheduleOutbox();
  await primeMeta();
  setInterval(pollMeta, META_POLL_MS);

  if (changesChannel) {
    let realtimeTimer = null;
    changesChannel
      .on("broadcast", { event: "changed" }, () => {
        clearTimeout(realtimeTimer);
        realtimeTimer = setTimeout(() => refreshFromServer({ silent: true }), 300);
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") pollMeta();
      });
  }
})();
