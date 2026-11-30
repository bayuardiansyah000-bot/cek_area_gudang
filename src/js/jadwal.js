const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
let jadwal = null;
let jadwalError = "";
let jadwalEditing = false;
const JADWAL_RANGE_DAYS = 14;
function rotateRoster(roster, from, rangeDays) {
  const { people, perDay, days, start } = roster;
  const size = Math.min(perDay, people.length);
  const schedule = [];
  if (!size || !days.length) return schedule;
  const date = new Date(start + "T00:00:00Z");
  const end = new Date(from + "T00:00:00Z");
  end.setUTCDate(end.getUTCDate() + rangeDays);
  for (let turn = 0; date < end; date.setUTCDate(date.getUTCDate() + 1)) {
    if (!days.includes(date.getUTCDay())) continue;
    const dateStr = date.toISOString().slice(0, 10);
    if (dateStr >= from) {
      schedule.push({ date: dateStr, people: Array.from({ length: size }, (_, i) => people[(turn * size + i) % people.length]) });
    }
    turn++;
  }
  return schedule;
}
async function loadJadwal() {
  try {
    const res = await gasPost("getRoster", {});
    if (!res.ok) throw new Error(res.error || "Server menolak permintaan.");
    jadwal = res.result.roster;
    jadwalError = "";
  } catch (err) {
    jadwalError = err.message || "Periksa koneksi internet.";
  }
  if (!jadwalEditing) renderJadwal();
}
function renderJadwal() {
  document.getElementById("btnEditJadwal").classList.toggle("hidden", jadwalEditing || !jadwal);
  const form = document.getElementById("jadwalForm");
  if (!jadwal) {
    form.innerHTML = `<p class="p-4 text-sm ${jadwalError ? "text-rose-700" : "text-slate-500"}">${jadwalError ? "Gagal memuat jadwal: " + esc(jadwalError) : "Memuat jadwal..."}</p>`;
    return;
  }
  if (!jadwalEditing) {
    const today = todayStr();
    const schedule = rotateRoster(jadwal, today, JADWAL_RANGE_DAYS);
    form.innerHTML = schedule.length
      ? schedule.map(({ date, people }) => `
        <div data-jadwal-date="${date}" class="px-4 py-3 border-b border-slate-100 ${date === today ? "bg-blue-50" : ""}">
          <div class="text-xs font-bold ${date === today ? "text-blue-700" : "text-slate-500"}">${esc(fmtDateLabel(date))}${date === today ? " · hari ini" : ""}</div>
          ${people.map(p => `
            <div class="mt-1 flex items-center justify-between gap-3">
              <span class="min-w-0 break-words text-sm font-semibold text-slate-800">${esc(p.name)}</span>
              <span class="min-w-0 break-words text-right text-sm text-slate-600">${esc(p.part) || "-"}</span>
            </div>`).join("")}
        </div>`).join("")
      : `<p class="p-4 text-sm text-slate-500">Belum ada petugas. Klik <b>Atur Petugas</b> untuk mengisi nama.</p>`;
    return;
  }
  document.getElementById("jadwalParts").innerHTML = sections()
    .filter(name => name !== "Pengecekan Bersama")
    .map(name => `<option value="${esc(name)}"></option>`).join("");
  form.innerHTML = `
    <div class="p-4 space-y-3 border-b border-slate-100">
      <label class="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">Petugas per hari
        <input id="jadwalPerDay" type="number" inputmode="numeric" min="1" max="100" required value="${jadwal.perDay}" class="w-20 text-sm border border-slate-300 rounded-lg px-3 h-10 focus:ring-2 focus:ring-blue-500 outline-none" />
      </label>
      <fieldset>
        <legend class="text-sm font-semibold text-slate-700 mb-1.5">Hari pengecekan</legend>
        <div class="flex flex-wrap gap-x-4">
          ${DAY_ORDER.map(d => `<label class="h-10 flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" name="jadwalDay" value="${d}" ${jadwal.days.includes(d) ? "checked" : ""} class="w-4 h-4" />${DAY_NAMES[d]}</label>`).join("")}
        </div>
      </fieldset>
    </div>
    <div id="jadwalRows">${(jadwal.people.length ? jadwal.people : [{}]).map(jadwalRow).join("")}</div>
    <div class="p-4 flex flex-wrap gap-2">
      <button type="button" onclick="addJadwalRow()" class="w-full sm:w-auto text-sm px-4 h-10 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold">+ Tambah Petugas</button>
      <button type="button" onclick="cancelJadwal()" class="flex-1 sm:flex-none sm:ml-auto text-sm px-4 h-10 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 font-semibold">Batal</button>
      <button id="btnSaveJadwal" type="submit" class="flex-1 sm:flex-none text-sm px-4 h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan</button>
    </div>`;
}
function jadwalRow(entry) {
  const inputClass = "w-full min-w-0 text-sm border border-slate-300 rounded-lg px-3 h-10 focus:ring-2 focus:ring-blue-500 outline-none";
  return `
    <div data-jadwal-row class="px-4 py-3 flex items-center gap-2 border-b border-slate-100">
      <input data-field="name" value="${esc(entry.name)}" maxlength="60" placeholder="Nama" aria-label="Nama petugas" class="${inputClass}" />
      <input data-field="part" value="${esc(entry.part)}" maxlength="60" list="jadwalParts" placeholder="Bagian" aria-label="Bagian" class="${inputClass}" />
      <button type="button" onclick="this.closest('[data-jadwal-row]').remove()" aria-label="Hapus petugas" class="w-10 h-10 shrink-0 grid place-items-center rounded-lg text-rose-600 border border-rose-200 hover:bg-rose-50">
        <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>`;
}
function addJadwalRow() {
  const rows = document.getElementById("jadwalRows");
  rows.insertAdjacentHTML("beforeend", jadwalRow({}));
  rows.lastElementChild.querySelector("input").focus();
}
function editJadwal() {
  askAdmin("Atur Petugas", () => { jadwalEditing = true; renderJadwal(); });
}
function cancelJadwal() {
  jadwalEditing = false;
  renderJadwal();
}
async function saveJadwal() {
  const people = [];
  for (const row of document.querySelectorAll("[data-jadwal-row]")) {
    const nameEl = row.querySelector('[data-field="name"]');
    const name = nameEl.value.trim();
    const part = row.querySelector('[data-field="part"]').value.trim();
    if (!name && part) { toast("Nama petugas belum diisi.", "amber"); nameEl.focus(); return; }
    if (name) people.push({ name, part });
  }
  const perDay = Number(document.getElementById("jadwalPerDay").value);
  const days = [...document.querySelectorAll('[name="jadwalDay"]:checked')].map(el => Number(el.value));
  if (!days.length) { toast("Pilih minimal satu hari pengecekan.", "amber"); return; }
  const btn = document.getElementById("btnSaveJadwal");
  btn.disabled = true;
  try {
    const res = await gasPost("saveRoster", { people, perDay, days }, adminPw());
    if (!res.ok) { toast("Gagal menyimpan jadwal: " + (res.error || ""), "rose"); return; }
    jadwal = res.result.roster;
    jadwalEditing = false;
    renderJadwal();
    toast("Jadwal disimpan.", "emerald");
  } catch (err) {
    toast("Perhatian: gagal terhubung ke server.", "rose");
  } finally {
    btn.disabled = false;
  }
}

