const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
let jadwal = null;
let jadwalError = "";
let jadwalEditing = false;
const JADWAL_RANGE_WEEKS = 12;
const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
const weekFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
function weekStart(dateStr) {
  const date = new Date(dateStr + "T00:00:00Z");
  return date.getTime() - (date.getUTCDay() + 6) % 7 * DAY_MS;
}
function hashText(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
function weeklySchedule({ people, start }, from, weeks) {
  const size = people.length;
  if (!size) return [];
  const firstTurn = Math.round((weekStart(from) - weekStart(start)) / WEEK_MS);
  const turns = [];
  for (let cycle = 0; turns.length < firstTurn + weeks; cycle++) {
    const rank = people.map((_, i) => hashText(`${start}|${cycle}|${i}`));
    const order = people.map((_, i) => i).sort((a, b) => rank[a] - rank[b] || a - b);
    if (size > 1 && order[0] === turns[turns.length - 1]) [order[0], order[size - 1]] = [order[size - 1], order[0]];
    turns.push(...order);
  }
  return turns.slice(firstTurn, firstTurn + weeks).map((index, i) => {
    const monday = weekStart(from) + i * WEEK_MS;
    const person = people[index];
    return {
      label: weekFormat.formatRange(monday, monday + 6 * DAY_MS),
      person,
      offDay: DAY_NAMES[person.sundayOff ? 0 : hashText(`${start}|libur|${firstTurn + i}`) % 7],
    };
  });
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
    const schedule = weeklySchedule(jadwal, todayStr(), JADWAL_RANGE_WEEKS);
    form.innerHTML = schedule.length
      ? schedule.map(({ label, person, offDay }, i) => `
        <div data-jadwal-week class="px-4 py-3 border-b border-slate-100 ${i ? "" : "bg-blue-50"}">
          <div class="text-xs font-bold ${i ? "text-slate-500" : "text-blue-700"}">${esc(label)}${i ? "" : " · minggu ini"}</div>
          <div class="mt-1 flex items-center justify-between gap-3">
            <span class="min-w-0 break-words text-sm font-semibold text-slate-800">${esc(person.name)}</span>
            <span class="min-w-0 break-words text-right text-sm text-slate-600">${esc(person.part) || "-"}</span>
          </div>
          <div class="mt-0.5 text-xs text-slate-500">Libur hari ${offDay}</div>
        </div>`).join("")
      : `<p class="p-4 text-sm text-slate-500">Belum ada petugas. Klik <b>Atur Petugas</b> untuk mengisi nama.</p>`;
    return;
  }
  document.getElementById("jadwalParts").innerHTML = sections()
    .filter(name => name !== "Pengecekan Bersama")
    .map(name => `<option value="${esc(name)}"></option>`).join("");
  form.innerHTML = `
    <p class="px-4 py-3 text-xs text-slate-500 border-b border-slate-100">Bisa tempel banyak nama sekaligus di kolom Nama, satu baris per orang. Contoh: <b>Bayu - Outbound</b>.</p>
    <div id="jadwalRows" onpaste="pasteJadwal(event)">${(jadwal.people.length ? jadwal.people : [{}]).map(jadwalRow).join("")}</div>
    <div class="p-4 flex flex-wrap gap-2">
      <button type="button" onclick="addJadwalRow()" class="w-full sm:w-auto text-sm px-4 h-10 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold">+ Tambah Petugas</button>
      <button type="button" onclick="cancelJadwal()" class="flex-1 sm:flex-none sm:ml-auto text-sm px-4 h-10 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 font-semibold">Batal</button>
      <button id="btnSaveJadwal" type="submit" class="flex-1 sm:flex-none text-sm px-4 h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan</button>
    </div>`;
}
function jadwalRow(entry) {
  const inputClass = "flex-1 min-w-0 text-sm border border-slate-300 rounded-lg px-3 h-10 focus:ring-2 focus:ring-blue-500 outline-none";
  return `
    <div data-jadwal-row class="px-4 py-3 flex flex-wrap sm:flex-nowrap items-center gap-2 border-b border-slate-100">
      <input data-field="name" value="${esc(entry.name)}" maxlength="60" placeholder="Nama" aria-label="Nama petugas" class="${inputClass}" />
      <input data-field="part" value="${esc(entry.part)}" maxlength="60" list="jadwalParts" placeholder="Bagian" aria-label="Bagian" class="${inputClass}" />
      <button type="button" onclick="this.closest('[data-jadwal-row]').remove()" aria-label="Hapus petugas" class="w-10 h-10 shrink-0 grid place-items-center rounded-lg text-rose-600 border border-rose-200 hover:bg-rose-50">
        <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
      <label class="w-full sm:w-auto h-8 sm:h-10 shrink-0 flex items-center gap-1.5 text-sm text-slate-700"><input data-field="sundayOff" type="checkbox" ${entry.sundayOff ? "checked" : ""} class="w-4 h-4" />Libur hari Minggu</label>
    </div>`;
}
function addJadwalRow() {
  const rows = document.getElementById("jadwalRows");
  rows.insertAdjacentHTML("beforeend", jadwalRow({}));
  rows.lastElementChild.querySelector("input").focus();
}
function pasteJadwal(event) {
  const lines = event.clipboardData.getData("text").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (event.target.dataset.field !== "name" || lines.length < 2) return;
  event.preventDefault();
  const rows = document.getElementById("jadwalRows");
  const nameOf = row => row.querySelector('[data-field="name"]').value.trim();
  const names = new Set([...rows.children].map(nameOf).filter(Boolean).map(name => name.toLowerCase()));
  [...rows.children].filter(row => !nameOf(row)).forEach(row => row.remove());
  lines.forEach(line => {
    const [name, part = ""] = line.split(/\s+[-–]\s+|\t/).map(text => text.trim().slice(0, 60));
    if (!name || names.has(name.toLowerCase())) return;
    names.add(name.toLowerCase());
    rows.insertAdjacentHTML("beforeend", jadwalRow({ name, part }));
  });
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
    if (name) people.push({ name, part, sundayOff: row.querySelector('[data-field="sundayOff"]').checked });
  }
  const btn = document.getElementById("btnSaveJadwal");
  btn.disabled = true;
  try {
    const res = await gasPost("saveRoster", { people, perDay: 1, days: [1] }, adminPw());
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

