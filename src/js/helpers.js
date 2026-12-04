/* ============ HELPERS ============ */
function morph(el, html) {
  Idiomorph.morph(el, html, { morphStyle: "innerHTML" });
}
const libraryPromises = {};
function loadLibrary(url, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  libraryPromises[url] ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.onload = () => resolve(window[globalName]);
    script.onerror = () => { delete libraryPromises[url]; reject(new Error("Library gagal dimuat. Periksa koneksi internet.")); };
    document.head.appendChild(script);
  });
  return libraryPromises[url];
}
function sections() { return Object.keys(data.checklists); }
function getItems(sec) { return data.checklists[sec] || []; }
function dk(sec, fl) { return `${sec}::${fl}`; }
function floorItems(sec, floor) {
  return getItems(sec).filter(item => {
    if (!item.floors || item.floors.length === 0) return floor === 1;
    return item.floors.includes(floor);
  });
}
function floorsForSection(sec) {
  const set = new Set();
  getItems(sec).forEach(item => {
    if (!item.floors || item.floors.length === 0) set.add(1);
    else item.floors.forEach(f => set.add(f));
  });
  return [...set].sort();
}
const APP_TZ = "Asia/Jakarta"; // zona waktu operasional (WIB)
const OPS_DAY_START_HOUR = 3; // hari operasional berganti pukul 03:00 WIB
const dateFormatters = {};

function dateStrInTZ(d = new Date(), tz = APP_TZ) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return "";
  const fmt = dateFormatters[tz] ||= new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit"
  });
  const parts = fmt.formatToParts(d);
  const get = t => (parts.find(p => p.type === t) || {}).value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
// Tanggal hari operasional: pukul 00:00–02:59 WIB masih dihitung hari sebelumnya.
function opsDateStr(d = new Date(), tz = APP_TZ, startHour = OPS_DAY_START_HOUR) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return "";
  return dateStrInTZ(new Date(d.getTime() - startHour * 3600000), tz);
}
function todayStr(d = new Date()) {
  return opsDateStr(d);
}
function logDateStr(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : opsDateStr(d);
}
function fmtDateTime(value) {
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? "-" : d.toLocaleString("id-ID", { timeZone: APP_TZ });
}
function fmtTime(value, opts = {}) {
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? "-" : d.toLocaleTimeString("id-ID", { timeZone: APP_TZ, ...opts });
}
function fmtDateLabel(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}
function esc(s) { return (s || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

