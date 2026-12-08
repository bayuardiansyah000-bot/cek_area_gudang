/* ============ DAFTAR ITEM UNTUK FILE DOWNLOAD ============ */
const UNCHECKED_AREAS = "Kulkas, Modem WiFi, Monitor CCTV, Area Pak Aris";
const SUNDAY_OFF_NOTE = "B2B dan Inbound libur setiap hari Minggu.";
const CHECK_TYPE_GROUPS = [
  { label: "Saklar Lampu", pattern: /^saklar\s*lampu/i, strip: /^saklar\s*lampu\s*/i },
  {
    label: "Stop Kontak Listrik", pattern: /^stop\s*kontak/i, strip: /^stop\s*kontak\s*(listrik\s*)?/i,
    rename: [[/mushola/i, "Mushola"], [/^kipas/i, "Kipas Angin"]],
  },
  {
    label: "Lainnya", pattern: null,
    rename: [
      [/^jendela/i, "Jendela"],
      [/^rolling\s*door/i, "Rolling Door"],
      [/^pintu\s*balkon/i, "Pintu Balkon"],
      [/^lift/i, "Lift"],
      [/^toilet/i, "Toilet"],
      [/^ruang\s*meeting/i, "Ruang Meeting"],
      [/office/i, "Ruang Office"],
    ],
  },
];
function itemName(label) {
  const parts = String(label || "").split("·").map(s => s.trim()).filter(Boolean);
  if (parts.length >= 3) return parts.slice(2).join(" · ");
  return parts[parts.length - 1] || "";
}
function groupCheckedItems(items) {
  const masterLabels = new Map(Object.values(data.checklists).flat().map(it => [it.id, it.label]));
  const groups = CHECK_TYPE_GROUPS.map(g => ({ label: g.label, total: 0, counts: new Map() }));
  items.forEach(it => {
    const name = itemName(masterLabels.get(it.id) || it.label || it.id);
    let index = CHECK_TYPE_GROUPS.findIndex(g => g.pattern && g.pattern.test(name));
    if (index === -1) index = groups.length - 1;
    const group = groups[index];
    group.total++;
    const { strip, rename = [] } = CHECK_TYPE_GROUPS[index];
    const short = strip ? name.replace(strip, "").replace(/^\((.*)\)$/, "$1").trim() : name;
    if (!short) return;
    const rule = rename.find(([match]) => match.test(short));
    const shown = rule ? rule[1] : short.charAt(0).toUpperCase() + short.slice(1);
    group.counts.set(shown, (group.counts.get(shown) || 0) + 1);
  });
  return groups
    .filter(g => g.total)
    .map(g => ({ label: g.label, total: g.total, names: [...g.counts].sort(([a], [b]) => a.localeCompare(b)) }));
}
function fokusHtml(stats, isToday) {
  const rest = stats.sections.flatMap(s => s.floors).filter(f => f.target > f.done);
  return `
    <div class="rounded-xl bg-slate-800 text-slate-200 px-4 py-3 text-xs flex flex-wrap items-center gap-x-4 gap-y-1">
      <span class="font-bold text-white uppercase tracking-wide">${isToday ? "Fokus hari ini" : "Belum selesai"}</span>
      ${rest.length
        ? rest.map(f => `<span>${esc(f.section)} L${f.floor}: ${f.target - f.done} item tersisa</span>`).join("")
        : `<span>Semua lantai selesai${isToday ? " hari ini" : ""}.</span>`}
      <span class="ml-auto text-slate-400">Data per ${fmtTime(new Date())}</span>
    </div>`;
}
function checkedItemsHtml(items, hasSunday) {
  const groups = groupCheckedItems(items);
  const nameTotal = groups.reduce((n, g) => n + g.names.length, 0);
  return `
    <section class="bg-white rounded-2xl border border-slate-200 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-slate-500">Keterangan pengecekan</div>
          <h3 class="text-sm font-bold text-slate-800 mt-0.5">Semua item yang dicek</h3>
        </div>
        <span class="text-xs font-bold px-2 py-1 rounded-md bg-slate-100 text-slate-700">${nameTotal} nama · ${items.length} item</span>
      </div>
      ${groups.length ? groups.map(g => `
        <div class="mt-3" data-check-group>
          <div class="flex items-center gap-2 mb-1.5">
            <span class="text-xs font-bold text-slate-800">${esc(g.label)}</span>
            <span class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">${g.total}</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-1.5">
            ${g.names.map(([name, count]) => `
              <div class="rounded-lg bg-slate-50 px-2 py-1.5 text-[11px] leading-snug text-slate-700 flex items-center justify-between gap-2">
                <span class="min-w-0 break-words">${esc(name)}</span>
                <b class="shrink-0 tabular-nums text-slate-900">${count}</b>
              </div>`).join("")}
          </div>
        </div>`).join("") : `<div class="mt-2 text-xs text-slate-500">Belum ada item yang dicek.</div>`}
      <p class="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-700"><b class="text-slate-800">Area yang tidak dicek:</b> ${UNCHECKED_AREAS}${hasSunday ? `. ${SUNDAY_OFF_NOTE}` : ""}</p>
    </section>`;
}

const HTML2CANVAS_URL = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
const REPORT_WIDTH = 1100;
async function downloadLaporanPng() {
  const btn = document.getElementById("btnDownloadLaporan");
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Menyiapkan...";
  try {
    const html2canvas = await loadLibrary(HTML2CANVAS_URL, "html2canvas");
    renderRekap();
    await document.fonts.ready;
    const canvas = await html2canvas(document.getElementById("rekapReport"), {
      backgroundColor: "#f1f5f9",
      scale: 2,
      useCORS: true,
      logging: false,
      windowWidth: REPORT_WIDTH,
      onclone: (doc, el) => {
        doc.body.replaceChildren(el);
        doc.head.insertAdjacentHTML("beforeend", "<style>* { font-variant-numeric: normal !important; } [data-report-hide] { display: none !important; }</style>");
        el.style.cssText = `width:${REPORT_WIDTH}px;padding:20px;`;
      },
    });
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `laporan-cek-area-${rekapRange().from}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("Laporan berhasil diunduh.", "emerald");
  } catch (err) {
    toast("Gagal membuat PNG: " + (err.message || "unknown error"), "rose");
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

