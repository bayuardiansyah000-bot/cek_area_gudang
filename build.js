// Build statis untuk Vercel.
// Menggabungkan folder src ke dist dan menyuntikkan konfigurasi dari Environment Variables.
// Service role key TIDAK pernah dipakai di sini.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = __dirname;
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');
const scripts = [
  'seed', 'state', 'remote', 'pengaturan', 'auth', 'helpers', 'kalender', 'pending', 'laporan-item', 'navigasi', 'jadwal',
  'cek-render', 'foto', 'antrean', 'perbaikan', 'cek', 'simpan', 'kelola', 'riwayat', 'laporan', 'ng', 'init',
];

const backend = (process.env.BACKEND || 'supabase').trim();
const values = {
  __BACKEND__: backend,
  __SUPABASE_URL__: process.env.SUPABASE_URL || '',
  __SUPABASE_ANON_KEY__: process.env.SUPABASE_ANON_KEY || '',
  __SUPABASE_FUNCTION_URL__: process.env.SUPABASE_FUNCTION_URL || '',
};

if (!['appscript', 'supabase'].includes(backend)) {
  console.error('BACKEND harus "appscript" atau "supabase".');
  process.exit(1);
}

if (backend === 'supabase') {
  const missing = Object.keys(values).filter(k => k !== '__BACKEND__' && !values[k]);
  if (missing.length) {
    console.error('Environment Variable belum diisi: ' + missing.join(', '));
    console.error('Isi di Vercel → Project Settings → Environment Variables.');
    process.exit(1);
  }
}

const read = file => fs.readFileSync(path.join(src, file), 'utf8').replace(/\r\n/g, '\n');

const html = read('index.html').replace(/\{\{(.+?)\}\}\n/g, (_, file) => read(file));
let js = fs.readFileSync(require.resolve('idiomorph/dist/idiomorph.min.js'), 'utf8') + '\n'
  + scripts.map(name => read(`js/${name}.js`)).join('');
Object.entries(values).forEach(([key, value]) => {
  if (!js.includes(key)) throw new Error('Placeholder tidak ditemukan: ' + key);
  js = js.split(key).join(value);
});

fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(dist, 'app.js'), js, 'utf8');
execFileSync(process.execPath, [
  require.resolve('tailwindcss/lib/cli.js'),
  '-i', path.join(src, 'styles.css'), '-o', path.join(dist, 'app.css'), '--minify',
], { cwd: root, stdio: 'inherit' });
console.log('dist dibuat dengan BACKEND=' + backend);
