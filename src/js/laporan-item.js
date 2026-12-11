/* ============ DAFTAR ITEM UNTUK FILE DOWNLOAD ============ */
const SUNDAY_OFF_NOTE = "B2B dan Inbound libur setiap hari Minggu.";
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

