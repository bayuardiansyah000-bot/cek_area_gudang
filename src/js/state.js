/* ============ STATE ============ */
// GANTI dengan Web App URL hasil deploy Apps Script kamu (Langkah 3)
const GAS_URL = "https://script.google.com/macros/s/AKfycbyZgbDlER4S2LUCioPzGL4Qz1KHQnwDakFCsn5kuqM3AKfgvCD_tDY5x4mjznk8ZiH26w/exec";

// Backend bisa dibalik ke Apps Script kapan saja selama migrasi.
// Isi tiga konstanta Supabase di bawah ini hanya jika BACKEND = "supabase".
const BACKEND = "__BACKEND__"; // "appscript" | "supabase"
const SUPABASE_URL = "__SUPABASE_URL__";
const SUPABASE_ANON_KEY = "__SUPABASE_ANON_KEY__";
const SUPABASE_FUNCTION_URL = "__SUPABASE_FUNCTION_URL__";

const DRAFTS_KEY = "cekarea_drafts_v1"; // draft tetap lokal per device, tidak perlu disinkronkan

let data = { checklists: {}, logs: [], drafts: {}, pinSections: {}, sectionMeta: {} };

let currentSection = "";
let currentFloor = 1;
let currentValues = {};
let currentPhotos = {}; // { itemId: { thumb, view, fileId } }
let uploadingPhotoKey = null; // id item yang sedang proses upload foto (biar tombolnya nunjukin loading)
let expandedLogId = null;
let editingLogId = null;
let kelolaSection = null;
let kelolaFloor = 0;
let kelolaRuko = 0;
let editingItemId = null;
let pinCallback = null;
let repairLogId = null;
let repairItemId = null;
let repairPhoto = null;
let repairUploading = false;
let reviseLogId = null;
let reviseItemId = null;
let reviseVal = "OK";
let revisePhoto = null;
let reviseOriginalPhoto = null;
let reviseUploading = false;
let ngResolveItemKey = null;
let ngResolveFindings = [];
const ngResolvePending = new Set();

function loadLocalDrafts() {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    data.drafts = (parsed && typeof parsed === "object" && !Array.isArray(parsed)) ? parsed : {};
  } catch (err) {
    console.warn("Draft lokal rusak, diabaikan:", err);
    data.drafts = {};
    try { localStorage.removeItem(DRAFTS_KEY); } catch (e) {}
  }
}
function save() {
  // sekarang hanya draft yang disimpan lokal; checklist & log disimpan di Google Sheet
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(data.drafts));
  } catch (err) {
    // localStorage bisa penuh / diblokir (mode privat). Jangan sampai UI ikut error.
    console.warn("Gagal menyimpan draft lokal:", err);
  }
}
function adminPw() { return sessionStorage.getItem("adminPw") || ""; }

