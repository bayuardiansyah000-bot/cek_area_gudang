/* ============ DAFTAR ITEM UNTUK FILE DOWNLOAD ============ */
const SUNDAY_OFF_NOTE = "B2B dan Inbound libur setiap hari Minggu.";
const HTML2CANVAS_URL = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
const REPORT_WIDTH = 1080;
const REPORT_MIN_HEIGHT = 1350;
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
      backgroundColor: "#eef1f5",
      scale: 2,
      useCORS: true,
      logging: false,
      windowWidth: REPORT_WIDTH,
      windowHeight: REPORT_MIN_HEIGHT,
      onclone: (doc, el) => {
        doc.body.replaceChildren(el);
        doc.body.style.margin = "0";
        doc.documentElement.style.background = "#eef1f5";
        doc.head.insertAdjacentHTML("beforeend", "<style>* { font-variant-numeric: normal !important; } [data-report-hide] { display: none !important; } [data-report-only] { display: flex !important; }</style>");
        el.classList.add("report-export");
        el.style.cssText = `width:${REPORT_WIDTH}px;min-height:${REPORT_MIN_HEIGHT}px;max-width:none;margin:0;padding:40px;box-sizing:border-box;background:#eef1f5;`;
        const tableWrap = el.querySelector("#rekapTable");
        const table = tableWrap && tableWrap.querySelector("table");
        if (table) {
          const h = tableWrap.getBoundingClientRect().height;
          if (h > 0) table.style.height = `${h}px`;
        }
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

