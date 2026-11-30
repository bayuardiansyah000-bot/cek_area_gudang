/* ============ SEED (REFERENSI SAJA) ============
   Catatan: object ini TIDAK LAGI dibaca oleh app — sekarang checklist
   diambil dari Google Sheet via Apps Script (lihat loadAll()).
   Dibiarkan di sini cuma sebagai referensi supaya kamu gampang
   menyalin ulang semua item ke tab "Items" di Sheet kalau perlu. */
const DEFAULT_CHECKLISTS_REFERENSI_SAJA = {
  "Outbond": [
    { id: "kipas",          label: "Stopkontak kipas angin sudah dicabut",                     floors: [1,2,3] },
    { id: "dispenser",      label: "Stopkontak dispenser sudah dicabut",                       floors: [] },
    { id: "komp-val",       label: "Stopkontak komputer validasi sudah dicabut",               floors: [1,2,3] },
    { id: "laptop-log",     label: "Stopkontak laptop & komputer logistik sudah dicabut",      floors: [] },
    { id: "bersih-packing", label: "Area packing sudah dibersihkan",                           floors: [1,2,3] },
    { id: "pintu-l1",       label: "Pintu area packing Lantai 1 sudah terkunci",               floors: [1] },
    { id: "lampu",          label: "Lampu area kerja sudah dimatikan",                         floors: [] },
    { id: "sampah",         label: "Sampah sudah dibuang",                                     floors: [] },
  ],
  "Inbound": [
    { id: "kipas",      label: "Stopkontak kipas angin wajib dicabut",                          floors: [] },
    { id: "dispenser",  label: "Stopkontak dispenser wajib dicabut",                            floors: [] },
    { id: "laptop",     label: "Stopkontak laptop wajib dicabut",                               floors: [] },
    { id: "pdt-simpan", label: "PDT & laptop disimpan pada tempat yang sudah disediakan",       floors: [] },
    { id: "charger",    label: "Charger PDT & laptop pastikan tidak ada yang tersambung ke stopkontak", floors: [] },
    { id: "lampu",      label: "Matikan lampu area kerja",                                      floors: [] },
    { id: "lift",       label: "Pastikan lift berada di lantai 1 setelah selesai bekerja",      floors: [] },
  ],
  "B2B": [
    { id: "kipas",     label: "Stopkontak kipas angin wajib dicabut",                            floors: [] },
    { id: "dispenser", label: "Stopkontak dispenser wajib dicabut",                              floors: [] },
    { id: "laptop",    label: "Stopkontak laptop wajib dicabut",                                 floors: [] },
    { id: "charger",   label: "Charger laptop pastikan tidak ada yang tersambung ke stopkontak", floors: [] },
    { id: "lampu",     label: "Matikan lampu area kerja",                                        floors: [] },
  ],
  "Housekeeping": [
    { id: "kipas",     label: "Stopkontak kipas angin wajib dicabut",                            floors: [] },
    { id: "dispenser", label: "Stopkontak dispenser wajib dicabut",                              floors: [] },
    { id: "laptop",    label: "Stopkontak laptop wajib dicabut",                                 floors: [] },
    { id: "charger",   label: "Charger PDT & laptop pastikan tidak ada yang tersambung ke stopkontak", floors: [] },
    { id: "jendela",   label: "Cek jendela pastikan sudah tertutup",                             floors: [2,3] },
    { id: "lampu",     label: "Matikan lampu area kerja & area rak barang",                      floors: [] },
  ],
};

