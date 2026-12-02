const kalenderMonth = {};
const kalenderNames = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const kalenderLabel = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
function kalenderDate(str) { return new Date(str + "T00:00:00Z"); }
function kalenderStr(date) { return date.toISOString().slice(0, 10); }
function kalenderLogDates() {
  const set = new Set();
  data.logs.forEach(l => { const d = l && logDateStr(l.time); if (d) set.add(d); });
  return set;
}
function syncKalender(id) {
  const input = document.getElementById(id);
  const button = document.getElementById(id + "Btn");
  if (!input || !button) return;
  const value = input.value || todayStr();
  button.querySelector("[data-kalender-text]").textContent = value === todayStr() ? `Hari ini · ${kalenderLabel.format(kalenderDate(value))}` : kalenderLabel.format(kalenderDate(value));
}
function toggleKalender(id) {
  const pop = document.getElementById(id + "Pop");
  const open = pop.classList.contains("hidden");
  document.querySelectorAll("[data-kalender-pop]").forEach(el => el.classList.add("hidden"));
  if (!open) return;
  kalenderMonth[id] = (document.getElementById(id).value || todayStr()).slice(0, 7);
  renderKalender(id);
  pop.classList.remove("hidden");
  document.getElementById(id + "Btn").setAttribute("aria-expanded", "true");
}
function closeKalender(id) {
  document.getElementById(id + "Pop").classList.add("hidden");
  document.getElementById(id + "Btn").setAttribute("aria-expanded", "false");
}
function shiftKalender(id, step) {
  const d = kalenderDate(kalenderMonth[id] + "-01");
  d.setUTCMonth(d.getUTCMonth() + step);
  kalenderMonth[id] = kalenderStr(d).slice(0, 7);
  renderKalender(id);
}
function pickKalender(id, value) {
  const input = document.getElementById(id);
  input.value = value;
  closeKalender(id);
  syncKalender(id);
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
function renderKalender(id) {
  const selected = document.getElementById(id).value;
  const today = todayStr();
  const withLogs = kalenderLogDates();
  const first = kalenderDate(kalenderMonth[id] + "-01");
  const start = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 86400000);
  const days = Array.from({ length: 42 }, (_, i) => kalenderStr(new Date(start.getTime() + i * 86400000)));
  const cell = d => {
    const inMonth = d.slice(0, 7) === kalenderMonth[id];
    const future = d > today;
    const tone = d === selected ? "bg-slate-900 text-white font-bold"
      : d === today ? "ring-2 ring-inset ring-amber-400 text-slate-900 font-bold"
      : inMonth ? "text-slate-800 hover:bg-slate-100" : "text-slate-300 hover:bg-slate-50";
    return `
      <button type="button" ${future ? "disabled" : ""} onclick="pickKalender('${id}', '${d}')" aria-label="${esc(kalenderLabel.format(kalenderDate(d)))}${withLogs.has(d) ? ", ada riwayat" : ""}" aria-pressed="${d === selected}"
        class="relative h-10 rounded-lg text-sm tabular-nums disabled:opacity-30 disabled:cursor-not-allowed ${tone}">
        ${Number(d.slice(8))}
        ${withLogs.has(d) ? `<span class="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full ${d === selected ? "bg-white" : "bg-emerald-500"}"></span>` : ""}
      </button>`;
  };
  const canNext = kalenderMonth[id] < today.slice(0, 7);
  document.getElementById(id + "Pop").innerHTML = `
    <div class="flex items-center justify-between mb-2">
      <button type="button" onclick="shiftKalender('${id}', -1)" aria-label="Bulan sebelumnya" class="w-9 h-9 grid place-items-center rounded-lg hover:bg-slate-100 text-slate-700">
        <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <div class="text-sm font-bold text-slate-900 capitalize">${kalenderNames.format(first)}</div>
      <button type="button" onclick="shiftKalender('${id}', 1)" ${canNext ? "" : "disabled"} aria-label="Bulan berikutnya" class="w-9 h-9 grid place-items-center rounded-lg hover:bg-slate-100 text-slate-700 disabled:opacity-30">
        <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    </div>
    <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 mb-1">
      ${["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map(d => `<span>${d}</span>`).join("")}
    </div>
    <div class="grid grid-cols-7 gap-1">${days.map(cell).join("")}</div>
    <div class="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
      <span class="flex items-center gap-1.5 text-[11px] text-slate-500"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Ada riwayat</span>
      <button type="button" onclick="pickKalender('${id}', todayStr())" class="text-xs font-semibold text-blue-700 px-2 py-1 rounded hover:bg-blue-50">Hari ini</button>
    </div>`;
}
document.addEventListener("click", event => {
  document.querySelectorAll("[data-kalender-pop]").forEach(pop => {
    const id = pop.id.replace(/Pop$/, "");
    if (!pop.classList.contains("hidden") && !pop.parentElement.contains(event.target)) closeKalender(id);
  });
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  document.querySelectorAll("[data-kalender-pop]:not(.hidden)").forEach(pop => closeKalender(pop.id.replace(/Pop$/, "")));
});
