/* ============ REMOTE (Apps Script backend) ============ */
async function readJsonResponse(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error("Respons server bukan JSON. Periksa konfigurasi backend.");
  }
}

/* ---------- BACKEND SUPABASE (baca langsung, tulis lewat Edge Function) ---------- */
const REQUEST_TIMEOUT_MS = 60 * 1000;
function requestTimeout() {
  return AbortSignal.timeout ? AbortSignal.timeout(REQUEST_TIMEOUT_MS) : undefined;
}
async function supabaseFetch_(path) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase belum dikonfigurasi. Isi SUPABASE_URL dan SUPABASE_ANON_KEY.");
  }
  const res = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method: "GET",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
    },
    cache: "no-store",
    signal: requestTimeout(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error("Gagal membaca Supabase: " + String(text).slice(0, 200));
  }
  return res.json();
}
async function supabaseReadAll_() {
  const [sections, items, logs] = await Promise.all([
    supabaseFetch_("v_sections?select=*"),
    supabaseFetch_("v_items?select=*"),
    supabaseFetch_("v_log_groups?select=*&order=time.desc"),
  ]);
  return { ok: true, version: 8, backend: "supabase", sections, items, logs };
}
async function supabaseReadMeta_() {
  const rows = await supabaseFetch_("v_meta?select=*");
  return { ok: true, version: 8, backend: "supabase", meta: rows[0] || {} };
}
async function supabasePost_(action, payload, password) {
  if (!SUPABASE_FUNCTION_URL) {
    throw new Error("Supabase Edge Function belum dikonfigurasi. Isi SUPABASE_FUNCTION_URL.");
  }
  const res = await fetch(SUPABASE_FUNCTION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ action, payload, password: password || "" }),
    signal: requestTimeout(),
  });
  return readJsonResponse(res);
}

async function gasGet() {
  if (BACKEND === "supabase") return supabaseReadAll_();
  const res = await fetch(GAS_URL + "?t=" + Date.now(), { method: "GET", cache: "no-store" });
  return readJsonResponse(res);
}
async function gasGetMeta() {
  if (BACKEND === "supabase") return supabaseReadMeta_();
  const res = await fetch(GAS_URL + "?meta=1&t=" + Date.now(), { method: "GET", cache: "no-store" });
  return readJsonResponse(res);
}
const realtimeClient = BACKEND === "supabase" && window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;
const changesChannel = realtimeClient ? realtimeClient.channel("cekarea-changes") : null;
const WRITE_ACTIONS = new Set(["addLog", "updateLog", "addRepair", "saveSection", "deleteSection", "saveItem", "deleteItem", "purgeLogs", "saveRoster", "saveUncheckedAreas"]);
function announceChange() {
  if (!changesChannel) return;
  changesChannel.send({ type: "broadcast", event: "changed", payload: {} }).catch(err => console.warn("Gagal mengirim sinyal realtime:", err));
}
async function gasPost(action, payload, password) {
  if (BACKEND === "supabase") {
    const json = await supabasePost_(action, payload, password);
    if (json && json.ok && WRITE_ACTIONS.has(action)) announceChange();
    return json;
  }
  const res = await fetch(GAS_URL, {
    method: "POST",
    // PENTING: pakai text/plain, bukan application/json — supaya browser tidak kirim
    // preflight OPTIONS request dulu, karena Apps Script Web App tidak menanganinya.
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, payload, password: password || "" }),
  });
  return readJsonResponse(res);
}
async function loadAll(opts = {}) {
  const silent = !!opts.silent;
  let json;
  try {
    json = await gasGet();
  } catch (err) {
    if (!silent) toast("Perhatian: gagal terhubung ke server. Periksa koneksi internet.", "rose");
    return false;
  }
  if (!json.ok) {
    if (!silent) toast("Gagal memuat data: " + (json.error || ""), "rose");
    return false;
  }

  const checklists = {};
  const pinSections = {};
  const sectionMeta = {};
  (json.sections || [])
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
    .forEach(s => {
      checklists[s.name] = [];
      const hasPin = !!(s.hasPin || s.pin);
      sectionMeta[s.name] = { hasPin, sortOrder: s.sortOrder || 0 };
      if (hasPin) pinSections[s.name] = true;
    });
  (json.items || []).forEach(it => {
    if (!checklists[it.section]) checklists[it.section] = [];
    checklists[it.section].push({ id: it.id, label: it.label, floors: it.floors });
  });

  data.checklists = checklists;
  data.pinSections = pinSections;
  data.sectionMeta = sectionMeta;
  data.logs = json.logs || [];
  return true;
}

