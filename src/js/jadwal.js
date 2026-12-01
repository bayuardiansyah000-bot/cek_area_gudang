let jadwal = null;
let jadwalError = "";
let jadwalEditing = false;
const JADWAL_SECTION = "Pengecekan Bersama";
const JADWAL_MAX_PER_FLOOR = 3;
const JADWAL_RANGE_WEEKS = 12;
const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
const JADWAL_HEAD = "border border-slate-700 bg-slate-800 text-white px-1 sm:px-2 py-2 text-xs font-semibold";
const JADWAL_CELL = "border border-slate-300";
const JADWAL_NO = JADWAL_CELL + " w-7 sm:w-9 bg-slate-100 text-center text-xs text-slate-500 tabular-nums";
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
function weeklySchedule({ people, start }, floors, from, weeks) {
  const monday = weekStart(from);
  const firstWeek = Math.round((monday - weekStart(start)) / WEEK_MS);
  const turns = people.map(() => 0);
  const covers = people.map(() => 0);
  const schedule = [];
  let lastPicked = [];
  for (let week = 0; week < firstWeek + weeks; week++) {
    const rank = people.map((_, i) => hashText(`${start}|${week}|${i}`));
    const picked = people.map((_, i) => i)
      .sort((a, b) => turns[a] - turns[b] || lastPicked.includes(a) - lastPicked.includes(b) || rank[a] - rank[b] || a - b)
      .slice(0, floors.length * JADWAL_MAX_PER_FLOOR);
    picked.forEach(i => turns[i]++);
    lastPicked = picked;
    const hashOf = text => hashText(`${start}|${week}|${text}`);
    const floorOrder = floors.map(floor => ({ floor, members: [] })).sort((a, b) => hashOf("lantai" + a.floor) - hashOf("lantai" + b.floor));
    picked
      .sort((a, b) => Boolean(people[b].sundayOff) - Boolean(people[a].sundayOff) || hashOf("orang" + a) - hashOf("orang" + b))
      .forEach((index, turn) => floorOrder[turn % floorOrder.length].members.push(index));
    const substitutes = [];
    floorOrder.forEach(entry => {
      entry.people = entry.members.map(index => {
        if (!people[index].sundayOff) return { person: people[index] };
        const substitute = people.map((_, i) => i)
          .filter(i => !people[i].sundayOff && !substitutes.includes(i) && !entry.members.includes(i))
          .sort((a, b) => picked.includes(a) - picked.includes(b) || covers[a] - covers[b] || rank[a] - rank[b])[0];
        if (substitute === undefined) return { person: people[index] };
        substitutes.push(substitute);
        covers[substitute]++;
        return { person: people[index], substitute: people[substitute], double: picked.includes(substitute) };
      });
    });
    if (week < firstWeek) continue;
    const weekMonday = monday + (week - firstWeek) * WEEK_MS;
    schedule.push({
      label: weekFormat.formatRange(weekMonday, weekMonday + 6 * DAY_MS),
      floors: floorOrder.sort((a, b) => a.floor - b.floor),
    });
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
  renderJadwalSide();
  if (!jadwalEditing) renderJadwal();
}
function renderJadwalSide() {
  const week = jadwal && jadwal.people.length ? weeklySchedule(jadwal, floorsForSection(JADWAL_SECTION), todayStr(), 1)[0] : null;
  document.getElementById("sideJadwal").innerHTML = week ? `
    <div class="ml-[26px] mt-1 mb-2 pl-3 border-l-2 border-amber-300 space-y-2">
      <div class="text-[11px] font-bold text-amber-800">Bertugas minggu ini<span class="block font-medium text-slate-500 tabular-nums">${esc(week.label)}</span></div>
      ${week.floors.map(({ floor, people }) => `
        <div>
          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-500">Lantai ${floor}</div>
          <ul class="text-xs text-slate-700 space-y-0.5">
            ${people.map(({ person, substitute, double }) => `
              <li><b class="font-semibold text-slate-900">${esc(person.name)}</b> <span class="text-slate-500">${esc(person.part)}</span>${person.sundayOff ? `<span class="block text-[11px] text-rose-700">${substitute ? `Minggu: ${esc(substitute.name)}${double ? " (rangkap)" : ""}` : "Tidak Minggu"}</span>` : ""}</li>`).join("")}
          </ul>
        </div>`).join("")}
    </div>` : "";
}
function renderJadwal() {
  document.getElementById("btnEditJadwal").classList.toggle("hidden", jadwalEditing || !jadwal);
  const form = document.getElementById("jadwalForm");
  if (!jadwal) {
    form.innerHTML = `<p class="p-4 text-sm ${jadwalError ? "text-rose-700" : "text-slate-500"}">${jadwalError ? "Gagal memuat jadwal: " + esc(jadwalError) : "Memuat jadwal..."}</p>`;
    return;
  }
  if (!jadwalEditing) {
    const floors = floorsForSection(JADWAL_SECTION);
    const schedule = jadwal.people.length ? weeklySchedule(jadwal, floors, todayStr(), JADWAL_RANGE_WEEKS) : [];
    form.innerHTML = schedule.length
      ? `<div class="overflow-x-auto sm:p-4">
          <table class="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr class="text-left">
                <th scope="col" class="${JADWAL_HEAD} text-center">No</th>
                <th scope="col" class="${JADWAL_HEAD}">Periode</th>
                ${floors.map(floor => `<th scope="col" class="${JADWAL_HEAD}">Lantai ${floor}</th>`).join("")}
              </tr>
            </thead>
            ${schedule.map((week, i) => {
              const rowCount = Math.max(...week.floors.map(entry => entry.people.length));
              return `
            <tbody data-jadwal-week class="${i === 0 ? "bg-amber-50" : i % 2 ? "bg-white" : "bg-slate-50"}">
              ${Array.from({ length: rowCount }, (_, row) => `
                <tr>
                  ${row ? "" : `
                    <td rowspan="${rowCount}" class="${JADWAL_NO}">${i + 1}</td>
                    <td rowspan="${rowCount}" class="${JADWAL_CELL} px-1 sm:px-2 py-2 text-slate-700 tabular-nums">${esc(week.label)}${i ? "" : `<b class="block text-[11px] text-amber-800">Minggu ini</b>`}</td>`}
                  ${week.floors.map(({ people }) => {
                    const { person, substitute, double } = people[row] || {};
                    return `
                    <td class="${JADWAL_CELL} px-1 sm:px-2 py-1.5 align-top break-words">${person ? `
                      <b class="block text-slate-900">${esc(person.name)}</b>
                      <span class="block text-[11px] text-slate-600">${esc(person.part)}</span>
                      ${person.sundayOff ? `<span class="block text-[11px] font-semibold text-rose-700">${substitute ? `Minggu: ${esc(substitute.name)}${double ? " (rangkap)" : ""}` : "Tidak Minggu"}</span>` : ""}` : ""}</td>`;
                  }).join("")}
                </tr>`).join("")}
            </tbody>`;
            }).join("")}
          </table>
          <p class="px-3 py-2 sm:px-0 text-xs text-slate-500"><b>Minggu: nama</b> = pengganti khusus hari Minggu. <b>Rangkap</b> = pengganti juga bertugas di lantai lain.</p>
        </div>`
      : `<p class="p-4 text-sm text-slate-500">Belum ada petugas. Klik <b>Atur Petugas</b> untuk mengisi nama.</p>`;
    return;
  }
  document.getElementById("jadwalParts").innerHTML = sections()
    .filter(name => name !== JADWAL_SECTION)
    .map(name => `<option value="${esc(name)}"></option>`).join("");
  form.innerHTML = `
    <p class="px-4 py-3 text-xs text-slate-500 border-b border-slate-100">Bisa tempel banyak nama sekaligus di kolom Nama, satu baris per orang. Contoh: <b>Bayu - Outbound</b>.<br>Centang <b>Tidak Minggu</b> untuk petugas yang tidak boleh kena hari Minggu. Sistem menunjuk penggantinya, diutamakan yang tidak bertugas minggu itu.</p>
    <div class="overflow-x-auto sm:p-4">
      <table class="w-full table-fixed sm:table-auto border-collapse text-sm">
        <thead>
          <tr class="text-left">
            <th scope="col" class="${JADWAL_HEAD} w-9 text-center">No</th>
            <th scope="col" class="${JADWAL_HEAD} w-[26%] sm:w-auto">Nama</th>
            <th scope="col" class="${JADWAL_HEAD}">Bagian</th>
            <th scope="col" class="${JADWAL_HEAD} w-[4.25rem] sm:w-28 text-center">Tidak Minggu</th>
            <th scope="col" class="${JADWAL_HEAD} w-10"><span class="sr-only">Hapus</span></th>
          </tr>
        </thead>
        <tbody id="jadwalRows" onpaste="pasteJadwal(event)" class="[counter-reset:petugas]">${(jadwal.people.length ? jadwal.people : [{}]).map(jadwalRow).join("")}</tbody>
      </table>
    </div>
    <div class="p-4 flex flex-wrap gap-2">
      <button type="button" onclick="addJadwalRow()" class="w-full sm:w-auto text-sm px-4 h-10 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold">+ Tambah Petugas</button>
      <button type="button" onclick="cancelJadwal()" class="flex-1 sm:flex-none sm:ml-auto text-sm px-4 h-10 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 font-semibold">Batal</button>
      <button id="btnSaveJadwal" type="submit" class="flex-1 sm:flex-none text-sm px-4 h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">Simpan</button>
    </div>`;
}
function jadwalRow(entry) {
  const inputClass = "w-full min-w-0 h-11 px-2 text-sm bg-transparent focus:bg-blue-50 focus:ring-2 focus:ring-inset focus:ring-blue-500 outline-none";
  return `
    <tr data-jadwal-row class="odd:bg-white even:bg-slate-50">
      <td class="${JADWAL_NO} [counter-increment:petugas] before:content-[counter(petugas)]"></td>
      <td class="${JADWAL_CELL}"><input data-field="name" value="${esc(entry.name)}" maxlength="60" placeholder="Nama" aria-label="Nama petugas" class="${inputClass} font-semibold" /></td>
      <td class="${JADWAL_CELL}"><input data-field="part" value="${esc(entry.part)}" maxlength="60" list="jadwalParts" placeholder="Bagian" aria-label="Bagian" class="${inputClass} [&::-webkit-calendar-picker-indicator]:!hidden" /></td>
      <td class="${JADWAL_CELL}"><label class="h-11 grid place-items-center cursor-pointer"><input data-field="sundayOff" type="checkbox" aria-label="Tidak boleh kena hari Minggu" ${entry.sundayOff ? "checked" : ""} class="w-5 h-5" /></label></td>
      <td class="${JADWAL_CELL}">
        <button type="button" onclick="this.closest('[data-jadwal-row]').remove()" aria-label="Hapus petugas" class="w-full h-11 grid place-items-center text-rose-600 hover:bg-rose-50">
          <svg viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </td>
    </tr>`;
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
    renderJadwalSide();
    renderJadwal();
    toast("Jadwal disimpan.", "emerald");
  } catch (err) {
    toast("Perhatian: gagal terhubung ke server.", "rose");
  } finally {
    btn.disabled = false;
  }
}

